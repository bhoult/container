//! Things that must hold for any arrangement of containers: every file in designs/ and in crates/core/tests/designs/ is built and looked over with rays.
//! Uses its own small library, so that it does not depend on which models are finished. Set HOUSE=part-of-a-name to try one, VERBOSE=1 to see where rays go astray.
use container_core::{bvh::Bvh, gi::Rng, house::*, mesh::*, spec::*};
use glam::{Mat4, Vec3};
use std::{collections::BTreeMap, fs, path::Path};

fn library() -> Library { Library::parse(include_str!("textures.json"), include_str!("models.json")).unwrap() }
/// All designs that parse; an author's half-written file is the checker's business, not this test's.
fn designs() -> Vec<(String, Design)> {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")); let only = std::env::var("HOUSE").unwrap_or_default(); let mut out = vec![];
    for dir in [root.join("tests/designs"), root.join("../../designs")] { let Ok(es) = fs::read_dir(dir) else { continue }; let mut es: Vec<_> = es.filter_map(|e| Some(e.ok()?.path())).filter(|p| p.extension().is_some_and(|x| x == "json") && p.file_stem().is_some_and(|s| s != "index" && s.to_string_lossy().contains(&only))).collect(); es.sort();
        for p in es { let n = p.file_stem().unwrap().to_string_lossy().to_string(); match fs::read_to_string(&p).map_err(|e| e.to_string()).and_then(|t| Design::parse(&t)) { Ok(d) => out.push((n, d)), Err(e) => { assert!(!n.starts_with("t-"), "{n}: {e}"); println!("{n}: {e}"); } } } }
    assert!(!out.is_empty()); out
}
#[test] fn odd_sidecars_do_no_harm() { let l = Library::parse("{}", r#"{"curtain":{"anchor":"wall","opening":1.6,"flue":"yes","treads":3,"top":[1]}}"#).unwrap(); let m = &l.models["curtain"]; assert!(m.opening.is_none() && m.flue.is_none() && m.treads.is_empty() && m.anchor == "wall"); }
fn verbose() -> bool { std::env::var("VERBOSE").is_ok() }

#[test] fn geometry_is_sound() {
    let lib = library(); let mut bad = vec![];
    for (n, d) in designs() { let h = build(&d, &lib); let mut tris = 0; let mut by: BTreeMap<&str, usize> = BTreeMap::new();
        for (k, b) in &h.b.parts { let v = b.pos.len() / 3; tris += b.idx.len() / 3; *by.entry(k.cat).or_default() += b.idx.len() / 3; if b.pos.iter().chain(&b.nrm).chain(&b.uv).chain(&b.uv2).any(|x| !x.is_finite()) { bad.push(format!("{n}: numbers that are not finite in {k:?}")); } if b.nrm.len() != v * 3 || b.uv.len() != v * 2 || b.uv2.len() != v * 2 || b.idx.iter().any(|&i| i as usize >= v) { bad.push(format!("{n}: broken buffers in {k:?}")); }
            if b.nrm.chunks(3).any(|c| { let l = Vec3::from_slice(c).length(); l > 1.02 || l < if k.cat == "shell" { 0.49 } else { 0.98 } /* shorter in the grooves of the steel */ }) { bad.push(format!("{n}: normals that are not unit length in {k:?}")); } if b.uv2.iter().any(|x| *x < -1e-3 || *x > 1.001) { bad.push(format!("{n}: lightmap coordinates outside the atlas in {k:?}")); } if k.light == LIGHT_AO && b.uv2.iter().all(|x| *x == 0.0) { bad.push(format!("{n}: outside surface without a chart: {k:?}")); } }
        if verbose() { println!("{n}: {tris} triangles, {} parts, atlas {:?}, {by:?}", h.b.parts.len(), h.atlas); } if tris > 250_000 { bad.push(format!("{n}: {tris} triangles: {by:?}")); } if h.b.occ.iter().any(|o| o.p.iter().any(|p| !p.is_finite())) { bad.push(format!("{n}: light-baking triangles that are not finite")); } if h.items.iter().any(|i| i.mat.iter().any(|x| !x.is_finite())) { bad.push(format!("{n}: a model with a broken matrix")); }
        for c in &h.b.charts { for q in &c.cells { if q[2] - q[0] < 0.012 || q[3] - q[1] < 0.012 { bad.push(format!("{n}: a sliver of {:.0} x {:.0} mm in the lightmap at {:.2}", (q[2] - q[0]) * 1000.0, (q[3] - q[1]) * 1000.0, c.at(q[0], q[1]))); } } } }
    assert!(bad.is_empty(), "\n{}", bad.join("\n"));
}

/// A flat window onto the world: rays may leave through it.
struct Gate { a: Vec3, b: Vec3, n: Vec3 }
impl Gate { fn hit(&self, o: Vec3, d: Vec3) -> Option<f32> { let k = d.dot(self.n); if k.abs() < 1e-6 { return None; } let t = (self.a - o).dot(self.n) / k; let p = o + d * t; let (lo, hi) = (self.a.min(self.b) - 0.004, self.a.max(self.b) + 0.004); let q = p.clamp(lo, hi) - p; (t > 0.0 && (q - self.n * q.dot(self.n)).length() < 1e-4).then_some(t) } }
fn gates(d: &Design, h: &House) -> Vec<Gate> {
    let mut g: Vec<Gate> = h.panes.iter().map(|p| { let mut b = Vec3::from(p.b); if let Some(t) = p.top { b.y = t[0].max(t[1]); } Gate { a: p.a.into(), b, n: p.n.into() } }).collect(); // a sloping pane counts as high as its higher end
    for o in d.openings.iter().filter(|o| o.kind == OpeningKind::Open) { let Some(ci) = d.containers.iter().position(|c| c.id == o.c) else { continue }; let c = &d.containers[ci]; let f = Frame::of(c, o.side); let y = c.floor(); let free = cut1([o.span[0].min(o.span[1]), o.span[0].max(o.span[1])], &neighbours(d, ci, o.side).iter().filter(|n| !d.containers[n.0].open_air).map(|n| [n.1, n.2]).collect::<Vec<_>>()); for r in free { g.push(Gate { a: f.at(r[0], y - 0.02, 0.05), b: f.at(r[1], y + o.head, 0.05), n: f.n }); } } g
}
/// Points in every room, clear of walls and partitions.
fn eyes(h: &House) -> Vec<(usize, Vec3)> {
    let d = &h.design; let mut out = vec![]; for (i, r) in d.rooms.iter().enumerate() { let Some(c) = d.container(&r.c) else { continue }; if r.outdoor != c.open_air { continue; } let e = [r.rect[0] + 0.25, r.rect[1] + 0.25, r.rect[2] - 0.25, r.rect[3] - 0.25]; if e[2] <= e[0] || e[3] <= e[1] { continue; } let (nx, nz) = (((e[2] - e[0]) / 1.1) as i32 + 1, ((e[3] - e[1]) / 1.1) as i32 + 1);
        for x in 0..=nx { for z in 0..=nz { for y in [0.25, 1.3, 2.3] { let p = Vec3::new(e[0] + (e[2] - e[0]) * x as f32 / nx as f32, c.floor() + y, e[1] + (e[3] - e[1]) * z as f32 / nz as f32);
            let inside = d.containers.iter().any(|k| { let q = k.inner(); (k.y - c.y).abs() < 0.1 && p.x > q[0] + 0.05 && p.x < q[2] - 0.05 && p.z > q[1] + 0.05 && p.z < q[3] - 0.05 }); let part = d.partitions.iter().any(|q| { let t = part_t(q) / 2.0 + 0.06; p.x > q.from[0].min(q.to[0]) - t && p.x < q.from[0].max(q.to[0]) + t && p.z > q.from[1].min(q.to[1]) - t && p.z < q.from[1].max(q.to[1]) + t }); if inside && !part { out.push((i, p)); } } } } } out
}
/// Looks round every room. Nothing may be missing, seen from behind, or belong to the outside, unless one looks out through an opening.
fn look(n: &str, h: &House, tris: &[[Vec3; 3]], what: &dyn Fn(u32) -> (String, bool, bool), bad: &mut Vec<String>) { // what: a name for messages, "belongs to the outside", "may be seen from behind"
    let bvh = Bvh::build(tris); let gates = gates(&h.design, h); let mut rng = Rng::new(7); let mut count: BTreeMap<String, (usize, String)> = BTreeMap::new(); let mut all = 0usize;
    for (ri, o) in eyes(h) { for _ in 0..1500 { let y = rng.f() * 2.0 - 1.0; let a = rng.f() * std::f32::consts::TAU; let s = (1.0 - y * y).sqrt(); let d = Vec3::new(s * a.cos(), y, s * a.sin()); all += 1; let hit = bvh.closest(o, d, 200.0); let t = hit.map_or(200.0, |h| h.t); if gates.iter().any(|g| g.hit(o, d).is_some_and(|k| k < t + 0.09)) { continue; }
        let open = h.design.container(&h.design.rooms[ri].c).is_some_and(|c| c.open_air); let fault = match hit { None => "sees nothing at all".to_string(), Some(h) => { let (name, out, two) = what(h.tri); if out && !open { format!("sees the outside of {name}") } else if h.back && !two { format!("sees the back of {name}") } else { continue } } }; let e = count.entry(format!("{} {fault}", h.design.rooms[ri].id)).or_insert((0, String::new())); e.0 += 1; if e.0 <= 4 { e.1 += &format!("\n      from {o:.2} at {:.3}", o + d * t); } } }
    for (k, (c, at)) in count { let share = c as f32 / all as f32; if verbose() || share > 4e-5 /* the light baker does not know the 11 mm edges of wall panels: a ray in 40 000 finds that slit */ { bad.push(format!("{n}: {k}: {c} of {all} rays{at}")); } }
}
#[test] fn rooms_are_closed_to_the_eye() {
    let lib = library(); let mut bad = vec![]; for (n, d) in designs() { let h = build(&d, &lib); let mut tris = vec![]; let mut of = vec![]; for (i, (k, b)) in h.b.parts.iter().enumerate() { if k.mat.contains("glass") { continue; } for t in b.idx.chunks(3) { tris.push([0, 1, 2].map(|j| Vec3::from_slice(&b.pos[t[j] as usize * 3..]))); of.push(i); } }
        look(&n, &h, &tris, &|t| { let k = &h.b.parts[of[t as usize]].0; (format!("{} {} (room {})", k.cat, k.mat, k.room), k.light == LIGHT_AO && matches!(k.cat, "shell" | "roof" | "clad" | "ground"), false) }, &mut bad); }
    assert!(bad.is_empty(), "\n{}", bad.join("\n"));
}
#[test] fn rooms_are_closed_to_light() {
    let lib = library(); let mut bad = vec![]; for (n, d) in designs() { let h = build(&d, &lib); let tris: Vec<[Vec3; 3]> = h.b.occ.iter().map(|o| o.p).collect();
        look(&n, &h, &tris, &|t| { let o = &h.b.occ[t as usize]; let c = (o.chart >= 0).then(|| &h.b.charts[o.chart as usize]); (c.map_or("a plain surface".into(), |c| format!("a chart of room {}", c.room)), c.is_some_and(|c| c.outside), c.is_none()) }, &mut bad); }
    assert!(bad.is_empty(), "\n{}", bad.join("\n"));
}
/// Rain that falls on a container lands on its roof, also where two of them meet.
#[test] fn roofs_have_no_holes() {
    let lib = library(); let mut bad = vec![]; let mut rng = Rng::new(3);
    for (n, d) in designs() { let h = build(&d, &lib); let mut tris = vec![]; for (_, b) in &h.b.parts { for t in b.idx.chunks(3) { tris.push([0, 1, 2].map(|j| Vec3::from_slice(&b.pos[t[j] as usize * 3..]))); } } let bvh = Bvh::build(&tris);
        for (ci, c) in d.containers.iter().enumerate().filter(|(_, c)| c.link.is_none()) { let y1 = c.y + H; let e = |s: Side| if neighbours(&d, ci, s).iter().any(|n| d.containers[n.0].link.is_none()) { 0.02 } else { -0.02 }; let (x0, x1, z0, z1) = (c.x - e(Side::West), c.x1() + e(Side::East), c.z - e(Side::North), c.z1() + e(Side::South)); let mut holes = 0; let mut at = Vec3::ZERO; let mut all = 0;
            for i in 0..6000 { let (mut x, mut z) = (x0 + (x1 - x0) * rng.f(), z0 + (z1 - z0) * rng.f()); match i % 6 { 0 => x = x0 + 0.09 * rng.f(), 1 => x = x1 - 0.09 * rng.f(), 2 => z = z0 + 0.09 * rng.f(), 3 => z = z1 - 0.09 * rng.f(), _ => {} } // more of them along the edges
                let near = |k: &Container, m: f32| x > k.x - m && x < k.x1() + m && z > k.z - m && z < k.z1() + m; if d.containers.iter().any(|k| (k.y - y1).abs() < 0.1 && near(k, 0.05)) { continue; } if d.containers.iter().any(|k| (k.y - c.y).abs() < 0.1 && [k.x, k.x1()].iter().any(|q| (q - x).abs() < 0.24) && [k.z, k.z1()].iter().any(|q| (q - z).abs() < 0.24)) { continue; } if [(Side::West, x - c.x), (Side::East, c.x1() - x), (Side::North, z - c.z), (Side::South, c.z1() - z)].iter().any(|(s, q)| *q < 0.32 && (c.doors == Some(*s) || d.containers.iter().any(|k| (k.y - c.y).abs() < 0.1 && near(k, 0.0) && k.doors.is_some_and(|s| (match s { Side::West => x - k.x, Side::East => k.x1() - x, Side::North => z - k.z, Side::South => k.z1() - z }) < 0.32)))) { continue; } // corner fittings and door frames are models
                if !near(c, -0.008) && !(near(c, 0.02) && SIDES.iter().any(|s| neighbours(&d, ci, *s).iter().any(|n| d.containers[n.0].link.is_none() && near(&d.containers[n.0], 0.02)))) { continue; } // on this roof, or in the joint with the next
                all += 1; let o = Vec3::new(x, y1 + 0.003, z); if bvh.closest(o, -Vec3::Y, 50.0).is_none_or(|h| h.t > 0.10) { holes += 1; at = o; } }
            if holes > all / 1000 { bad.push(format!("{n}: {holes} of {all} drops fall through the roof of {}, one at {at:.3}", c.id)); } } }
    assert!(bad.is_empty(), "\n{}", bad.join("\n"));
}
#[test] fn no_lamp_hangs_in_a_stair_well() {
    let lib = library(); let mut bad = vec![]; let mut seen = 0;
    for (n, d) in designs() { let h = build(&d, &lib); for w in container_core::outside::wells(&d, &lib) { seen += 1; for it in h.items.iter().filter(|i| i.m == "downlight" && i.room >= 0) { let p = Mat4::from_cols_array(&it.mat).w_axis.truncate(); let Some(c) = d.container(&d.rooms[it.room as usize].c) else { continue }; if d.items.iter().any(|i| i.m == "downlight" && (i.p[0] - p.x).abs() < 0.01 && (i.p[2] - p.z).abs() < 0.01) { continue; } // placed by the author: the checker's business
        if (c.y - w.low).abs() < 0.1 && p.x > w.r[0] && p.x < w.r[2] && p.z > w.r[1] && p.z < w.r[3] { bad.push(format!("{n}: a downlight at {p:.2}")); } } } }
    assert!(seen > 3, "no stair wells found"); assert!(bad.is_empty(), "\n{}", bad.join("\n"));
}
#[test] fn a_low_strip_lies_under_every_inside_door() {
    let mut n = 0; for (name, d) in designs() { let h = build(&d, &library()); for p in &d.partitions { let Some(c) = d.container(&p.c) else { continue }; let along_x = (p.from[1] - p.to[1]).abs() < 0.01; let q = p.from[if along_x { 1 } else { 0 }];
        for o in p.openings.iter().filter(|o| o.sill < 0.01 && matches!(o.kind, PartKind::Door | PartKind::Pocket | PartKind::Barn | PartKind::Glass)) { let s = [o.span[0].min(o.span[1]), o.span[0].max(o.span[1])]; if s[1] - s[0] < 0.1 { continue; } let (mut wide, mut high) = ([f32::MAX, f32::MIN], 0.0f32); // reach across the line and height of what lies fixed in the doorway
            for (k, b) in &h.b.parts { if k.mover >= 0 || k.cat != "trim" { continue; } for v in b.pos.chunks_exact(3) { let (a, e) = if along_x { (v[0], v[2] - q) } else { (v[2], v[0] - q) }; let y = v[1] - c.floor(); let ends = (a - s[0]).abs() < 0.001 || (a - s[1]).abs() < 0.001; if (ends || a > s[0] + 0.05 && a < s[1] - 0.05) /* the edge of a stair well may touch the door post */ && e.abs() < 0.03 && y > -0.001 && y < 0.1 && k.tint.as_deref() != Some("#ece8e0") { wide = [wide[0].min(e), wide[1].max(e)]; high = high.max(y); } } }
            n += 1; assert!(wide[1] - wide[0] > 0.039 && wide[1] - wide[0] < 0.061 && high > 0.002 && high < 0.006, "{name}: {:?} at {s:?} in the wall at {q}: {wide:?} wide, {high} high", o.kind); } } }
    assert!(n > 40, "only {n} doors seen");
}
#[test] fn the_longest_name_colours_a_model() {
    let mut d = designs().into_iter().find(|(n, _)| n == "t-stairs").unwrap().1; let t = |c: &str| BTreeMap::from([("a".to_string(), c.to_string())]); d.palette.item_tints = BTreeMap::from([("stair_".into(), t("#111111")), ("stair_spiral".into(), t("#222222"))]); let h = build(&d, &library());
    let of = |p: &str| h.items.iter().find(|i| i.m.starts_with(p)).unwrap().tint["a"].clone(); assert_eq!((of("stair_straight"), of("stair_spiral")), ("#111111".to_string(), "#222222".to_string()));
}
#[test] fn openings_have_glass_and_frames() {
    let lib = library(); let mut bad = vec![];
    for (n, d) in designs() { let h = build(&d, &lib); let near = |lo: Vec3, hi: Vec3, f: &dyn Fn(&Key) -> bool| h.b.parts.iter().filter(|(k, _)| f(k)).map(|(_, b)| b.idx.chunks(3).filter(|t| { let c = t.iter().map(|&i| Vec3::from_slice(&b.pos[i as usize * 3..])).sum::<Vec3>() / 3.0; c.cmpge(lo).all() && c.cmple(hi).all() }).count()).sum::<usize>();
        for o in d.openings.iter().filter(|o| o.kind != OpeningKind::Open) { let Some(ci) = d.containers.iter().position(|c| c.id == o.c) else { continue }; let c = &d.containers[ci]; if c.open_air { continue; } let inner = joint(&d, ci, o.side, o.span).is_some(); let f = Frame::of(c, o.side); let y = c.floor(); let (lo, hi) = f.cuboid(o.span[0].min(o.span[1]) - 0.06, o.span[0].max(o.span[1]) + 0.06, y + o.sill - 0.06, y + o.head + 0.06, -0.16, 0.12); let what = format!("{n}: {:?} on the {:?} side of {} at {:.2}", o.kind, o.side, o.c, o.span[0]);
            let glazed = o.kind != OpeningKind::Door || o.style.as_deref().is_some_and(|s| s.contains("glass") || !inner && s.contains("half")); if glazed && near(lo, hi, &|k| k.mat.contains("glass")) == 0 { bad.push(format!("{what} has no glass")); } if near(lo, hi, &|k| matches!(k.cat, "door" | "window" | "trim")) < 40 { bad.push(format!("{what} has no frame")); }
            if inner { continue; } let m = f.at((o.span[0] + o.span[1]) / 2.0, y + (o.sill + o.head) / 2.0, 0.05); if !h.panes.iter().any(|p| { let (a, b) = (Vec3::from(p.a), Vec3::from(p.b)); m.cmpge(a.min(b) - 0.2).all() && m.cmple(a.max(b) + 0.2).all() }) { bad.push(format!("{what} is not in the list of panes")); } } }
    assert!(bad.is_empty(), "\n{}", bad.join("\n"));
}
#[test] fn kit_models_stay_in_their_container() {
    let lib = library(); let mut bad = vec![];
    for (n, d) in designs() { let h = build(&d, &lib); let base = d.containers.iter().map(|c| c.y).fold(f32::MAX, f32::min); let mut corners: Vec<Vec3> = vec![];
        for it in h.items.iter().filter(|i| i.m.starts_with("iso_") || i.m.starts_with("pier_")) { let m = &lib.models[&it.m]; let mat = Mat4::from_cols_array(&it.mat); let (a, b) = (mat.transform_point3(m.min.into()), mat.transform_point3(m.max.into())); let (lo, hi) = (a.min(b), a.max(b)); if it.m.starts_with("pier_") { if hi.y > base + 0.13 || lo.y < -0.6 { bad.push(format!("{n}: {} reaches from {:.2} to {:.2}", it.m, lo.y, hi.y)); } continue; }
            let slack = if it.m == "iso_doors_open" { 0.25 } else if it.m == "iso_doors_hc" { 0.06 } else { 0.02 }; if !d.containers.iter().any(|c| { let (p, q) = (Vec3::new(c.x, c.y, c.z) - slack, Vec3::new(c.x1(), c.y + H, c.z1()) + slack); lo.cmpge(p).all() && hi.cmple(q).all() }) { bad.push(format!("{n}: {} at {lo:.2} to {hi:.2} is outside every container", it.m)); }
            if it.m == "iso_corner" { let p = (lo + hi) / 2.0; if corners.iter().any(|q| (*q - p).length() < 0.05) { bad.push(format!("{n}: two corner fittings at {p:.2}")); } corners.push(p); } }
        for c in d.containers.iter().filter(|c| c.link.is_none()) { let k = h.items.iter().filter(|i| i.m == "iso_corner" && { let p = Mat4::from_cols_array(&i.mat).w_axis.truncate(); (p.x - c.x).abs().min((p.x - c.x1()).abs()) < 0.01 && (p.z - c.z).abs().min((p.z - c.z1()).abs()) < 0.01 && (p.y - c.y).abs().min((p.y - c.y - H).abs()) < 0.01 }).count(); let want = if c.doors.is_some() { 4 } else { 8 }; if k < want { bad.push(format!("{n}: container {} has {k} corner fittings, not {want}", c.id)); } } }
    assert!(bad.is_empty(), "\n{}", bad.join("\n"));
}
/// A tool, not a test: HOUSE=c2-40-wide RAY="x y z x y z" cargo test --release -p container-core --test house probe -- --ignored --nocapture lists everything between two points.
#[test] #[ignore] fn probe() {
    let lib = library(); let v: Vec<f32> = std::env::var("RAY").unwrap().split_whitespace().map(|s| s.parse().unwrap()).collect(); let (a, b) = (Vec3::from_slice(&v), Vec3::from_slice(&v[3..])); let dir = (b - a).normalize(); let cross = |t: [Vec3; 3]| { let b = Bvh::build(&[t]); b.closest(a, dir, 60.0).map(|h| (h.t, h.back)) };
    for (n, d) in designs() { let h = build(&d, &lib); println!("{n}: containers {:?}", d.containers.iter().map(|c| (c.id.clone(), c.x, c.z, c.y, c.dir, c.size)).collect::<Vec<_>>()); let mut hits = vec![]; for (k, b) in &h.b.parts { for t in b.idx.chunks(3) { if let Some((t, back)) = cross([0, 1, 2].map(|j| Vec3::from_slice(&b.pos[t[j] as usize * 3..]))) { hits.push((t, back, format!("{} {} room {} light {}", k.cat, k.mat, k.room, k.light))); } } } for o in &h.b.occ { if let Some((t, back)) = cross(o.p) { hits.push((t, back, format!("   (light) chart {}", o.chart))); } }
        hits.sort_by(|a, b| a.0.total_cmp(&b.0)); for (t, back, s) in hits { println!("  {t:7.3} {:.3} {}{s}", a + dir * t, if back { "BACK " } else { "" }); } }
}
