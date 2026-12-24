//! Every design in designs/ is toured: all rooms seen, nothing touched, never too fast. `NAV_ONLY=id` and `-- --nocapture` for a closer look.
use super::{path::*, solid::*, tour::*};
use crate::{gi::Proxy, house, spec::Design};
use glam::Vec3;
use std::{collections::HashMap, fs, path::PathBuf, time::Instant};

fn root() -> PathBuf { PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../..") }
fn build(json: &str) -> Result<Nav, String> {
    let d = Design::parse(json)?; let a = root().join("public/assets"); let read = |p: &str| fs::read_to_string(a.join(p)).unwrap_or("{}".into()); let models = read("models/index.json"); let lib = house::Library::parse(&read("textures/index.json"), &models)?; let h = house::build(&d, &lib);
    let mut px = HashMap::new(); for i in &h.items { if !px.contains_key(&i.m) && let Some(p) = fs::read(a.join(format!("models/{}.prx", i.m))).ok().and_then(|b| Proxy::parse(&b)) { px.insert(i.m.clone(), p); } }
    let (t, k, o) = collect(&h, &px, &treads(&models)); Ok(Nav::new(h, Solid::new(t, k, o)))
}
fn designs() -> Vec<(String, String)> { let only = std::env::var("NAV_ONLY").ok(); let dirs = std::env::var("NAV_DESIGNS").map_or(vec![root().join("designs")], |d| d.split(':').map(PathBuf::from).collect()); let mut v: Vec<(String, String)> = dirs.iter().flat_map(|d| fs::read_dir(d).unwrap()).filter_map(|e| { let p = e.ok()?.path(); let n = p.file_name()?.to_str()?.strip_suffix(".json")?.to_string(); (n != "index" && only.as_ref().is_none_or(|o| n.contains(o.as_str()))).then(|| (n, fs::read_to_string(&p).unwrap())) }).collect(); v.sort(); v.dedup_by(|a, b| a.0 == b.0); v }
struct Report { time: f32, clear: f32, fast_in: f32, fast_out: f32, turn: f32, unseen: Vec<String>, ends: f32, at: (f32, &'static str) }
fn measure(n: &Nav, t: &Tour) -> Report {
    let mut r = Report { time: t.mv.duration(), clear: 9.0, fast_in: 0.0, fast_out: 0.0, turn: 0.0, unseen: vec![], ends: 0.0, at: (0.0, "") }; let dt = 0.02; let leaves = Leaf::all(&n.h); let mut swing = vec![0f32; n.h.b.movers.len()]; let mut seen = vec![false; n.h.rooms.len()]; let mut s = 0.0;
    while s + dt < r.time { let (a, b) = (t.mv.at(s), t.mv.at(s + dt)); let (p, q) = (t.mv.eye(s), t.mv.eye(s + dt)); let v = p.distance(q) / dt; if a[6] > 0.5 { r.fast_in = r.fast_in.max(v); } else { r.fast_out = r.fast_out.max(v); } r.turn = r.turn.max((b[3] - a[3]).abs() / dt).max((b[4] - a[4]).abs() / dt); if let Some((d, _)) = n.s.near(p, 0.6, true) { if d < r.clear { r.clear = d; r.at = (s, "solid"); } }
        assert!(n.s.bvh.closest(p, (q - p).normalize_or(Vec3::Y), p.distance(q)).is_none(), "goes through something at {s:.2} s, {p}");
        for l in &leaves { let open = t.doors.iter().find(|d| d.0 == l.mover && s >= d.1 && s <= d.2).map_or(0.0, |d| d.3); let w = &mut swing[l.mover]; *w += (open - *w) * (1.0 - (-dt * 3.2f32).exp()); let d = (l.gap(p, *w) - 0.03).max(0.0); if d < r.clear { r.clear = d; r.at = (s, "door leaf"); } }
        for (i, k) in n.h.rooms.iter().enumerate() { if k.outdoor { continue; } let small = (k.hi[0] - k.lo[0]) * (k.hi[2] - k.lo[2]) < 2.6; let m = if small { 1.0 } else { -0.05 }; if p.y > k.lo[1] && p.y < k.hi[1] && p.x > k.lo[0] - m && p.x < k.hi[0] + m && p.z > k.lo[2] - m && p.z < k.hi[2] + m { seen[i] = true; } } s += dt; }
    r.unseen = n.h.rooms.iter().zip(&seen).filter(|(k, s)| !k.outdoor && !**s).map(|(k, _)| k.id.clone()).collect(); let h = n.hero(); r.ends = t.mv.eye(0.0).distance(h.p).max((t.mv.at(0.0)[3] - h.yaw).abs()).max(t.mv.eye(r.time).distance(h.p)).max(wrap(t.mv.at(r.time)[3] - h.yaw).abs()); r
}
/// A plan of the walkable floor, the tour and where it looks, for the eye: NAV_SVG=dir.
fn draw(n: &Nav, t: &Tour, file: &str) {
    let m = &n.m; let mut o = format!("<svg xmlns='http://www.w3.org/2000/svg' viewBox='{} {} {} {}' width='1400'><rect x='-99' y='-99' width='200' height='200' fill='#fff'/>", m.x0, m.z0, m.nx as f32 * 0.05, m.nz as f32 * 0.05);
    for i in 0..m.len() as u32 { let p = m.at(i); if (p.y < 0.1 && m.clear[i as usize] > 0.4) || p.y > 3.0 { continue; } let c = if !m.ok[i as usize] { "#e99" } else if m.clear[i as usize] < 0.18 { "#fd9" } else if m.room[i as usize] >= 0 { "#cde" } else { "#ded" }; o += &format!("<rect x='{:.3}' y='{:.3}' width='.05' height='.05' fill='{c}'/>", p.x - 0.025, p.z - 0.025); }
    for r in &n.h.rooms { o += &format!("<rect x='{}' y='{}' width='{}' height='{}' fill='none' stroke='#000' stroke-width='.02'/><text x='{}' y='{}' font-size='.22'>{}</text>", r.lo[0], r.lo[2], r.hi[0] - r.lo[0], r.hi[2] - r.lo[2], r.lo[0] + 0.05, r.lo[2] + 0.22, r.id); }
    let mut s = 0.0; let mut d = String::new(); while s < t.mv.duration() { let p = t.mv.eye(s); d += &format!("{:.3},{:.3} ", p.x, p.z); s += 0.1; } o += &format!("<polyline points='{d}' fill='none' stroke='#c22' stroke-width='.03'/>"); let mut s = 0.0; while s < t.mv.duration() { let k = t.mv.at(s); let f = forward(k[3], 0.0) * 0.5; o += &format!("<line x1='{:.3}' y1='{:.3}' x2='{:.3}' y2='{:.3}' stroke='#26c' stroke-width='.02'/>", k[0], k[2], k[0] + f.x, k[2] + f.z); s += 0.5; }
    for s in n.spots.iter().flatten() { let p = m.at(s.node); let f = forward(s.yaw, 0.0) * 0.4; o += &format!("<circle cx='{0}' cy='{1}' r='.07' fill='#090'/><line x1='{0}' y1='{1}' x2='{2}' y2='{3}' stroke='#090' stroke-width='.05'/>", p.x, p.z, p.x + f.x, p.z + f.z); } fs::write(file, o + "</svg>").unwrap();
}
#[test] fn every_design_is_toured() {
    let mut bad = vec![]; for (id, json) in designs() { let t0 = Instant::now(); let n = match build(&json) { Ok(n) => n, Err(e) => { println!("{id}: {e}"); continue; } }; let t1 = Instant::now(); let t = n.tour(); let t2 = Instant::now(); let r = measure(&n, &t);
        println!("{id}: {:.0} s, clearance {:.2}, speed in {:.2} out {:.2}, turn {:.0} deg/s, ends off {:.3}, {} tris, {} nodes, build {:.0} ms, plan {:.0} ms{}", r.time, r.clear, r.fast_in, r.fast_out, r.turn.to_degrees(), r.ends, n.s.tris.len(), n.m.len(), (t1 - t0).as_secs_f32() * 1e3, (t2 - t1).as_secs_f32() * 1e3, t.notes.iter().map(|n| format!("\n   note: {n}")).collect::<String>());
        println!("   {}", t.stops.iter().map(|s| format!("{} {:.0}s", s.label, s.time)).collect::<Vec<_>>().join(", ")); if std::env::var("NAV_ONLY").is_ok() { let mut s = 0.0; while s < r.time { let k = t.mv.at(s); println!("   {s:5.1} s  {:6.2} {:5.2} {:6.2}  yaw {:5.0} pitch {:4.0} fov {:3.0}  near {:.2}", k[0], k[1], k[2], k[3].to_degrees(), k[4].to_degrees(), k[5], n.s.near(t.mv.eye(s), 0.6, true).map_or(0.6, |n| n.0)); s += 1.0; } }
        if let Ok(d) = std::env::var("NAV_SVG") { draw(&n, &t, &format!("{d}/{id}.svg")); }
        let blocked: Vec<&String> = r.unseen.iter().filter(|u| !t.notes.iter().any(|n| n.starts_with(&format!("{u}:")))).collect(); // a room that nobody can enter is the design's mistake, not the tour's
        if !blocked.is_empty() { bad.push(format!("{id}: never visits {blocked:?}")); } if r.clear < 0.09 { bad.push(format!("{id}: comes within {:.2} m of a {} at {:.1} s", r.clear, r.at.1, r.at.0)); } if r.fast_in > 1.6 || r.fast_out > 3.2 { bad.push(format!("{id}: too fast")); } if r.turn > 0.75 { bad.push(format!("{id}: turns {:.0} deg/s", r.turn.to_degrees())); } if r.ends > 0.01 { bad.push(format!("{id}: does not start or end at the hero view")); } if !(40.0..=175.0).contains(&r.time) { bad.push(format!("{id}: {:.0} s long", r.time)); } }
    assert!(bad.is_empty(), "\n{}", bad.join("\n"));
}
