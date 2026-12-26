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
        if verbose() { println!("{n}: {tris} triangles, {} parts, atlas {:?}, {by:?}", h.b.parts.len(), h.atlas); } if tris > if d.containers.len() > 20 { 400_000 } else { 250_000 } { bad.push(format!("{n}: {tris} triangles: {by:?}")); } if h.b.occ.iter().any(|o| o.p.iter().any(|p| !p.is_finite())) { bad.push(format!("{n}: light-baking triangles that are not finite")); } if h.items.iter().any(|i| i.mat.iter().any(|x| !x.is_finite())) { bad.push(format!("{n}: a model with a broken matrix")); }
        for c in &h.b.charts { for q in &c.cells { if q[2] - q[0] < 0.012 || q[3] - q[1] < 0.012 { bad.push(format!("{n}: a sliver of {:.0} x {:.0} mm in the lightmap at {:.2}", (q[2] - q[0]) * 1000.0, (q[3] - q[1]) * 1000.0, c.at(q[0], q[1]))); } } } }
    assert!(bad.is_empty(), "\n{}", bad.join("\n"));
}

/// A flat window onto the world: rays may leave through it.
struct Gate { a: Vec3, b: Vec3, n: Vec3 }
impl Gate { fn hit(&self, o: Vec3, d: Vec3) -> Option<f32> { let k = d.dot(self.n); if k.abs() < 1e-6 { return None; } let t = (self.a - o).dot(self.n) / k; let p = o + d * t; let (lo, hi) = (self.a.min(self.b) - 0.004, self.a.max(self.b) + 0.004); let q = p.clamp(lo, hi) - p; (t > 0.0 && (q - self.n * q.dot(self.n)).length() < 1e-4).then_some(t) } }
fn gates(d: &Design, h: &House) -> Vec<Gate> {
    let mut g: Vec<Gate> = h.panes.iter().map(|p| { let mut b = Vec3::from(p.b); if let Some(t) = p.top { b.y = t[0].max(t[1]); } Gate { a: p.a.into(), b, n: p.n.into() } }).collect(); // a sloping pane counts as high as its higher end
    for (g, p) in g.iter_mut().zip(&h.panes) { if d.rooms.get(p.room as usize).and_then(|r| d.container(&r.c)).is_some_and(|c| c.crown) { let u = (g.b - g.a).normalize() * 0.05; g.a -= u; g.b += u; } } // so is that of a round window in a hat
    for o in d.openings.iter().filter(|o| ["arched", "round"].iter().any(|k| o.style.as_deref().unwrap_or("").contains(k))) { let Some(c) = d.container(&o.c) else { continue }; let f = Frame::of(c, o.side); let y = c.floor(); g.push(Gate { a: f.at(o.span[0].min(o.span[1]), y + o.sill, 0.052), b: f.at(o.span[0].max(o.span[1]), y + o.head, 0.052), n: f.n }); } // their panes are smaller, for the light
    for o in d.openings.iter().filter(|o| o.kind == OpeningKind::Open) { let Some(ci) = d.containers.iter().position(|c| c.id == o.c) else { continue }; let c = &d.containers[ci]; let f = Frame::of(c, o.side); let y = c.floor(); let free = cut1([o.span[0].min(o.span[1]), o.span[0].max(o.span[1])], &neighbours(d, ci, o.side).iter().filter(|n| !d.containers[n.0].open_air).map(|n| [n.1, n.2]).collect::<Vec<_>>()); for r in free { g.push(Gate { a: f.at(r[0], y - 0.02, 0.05), b: f.at(r[1], y + o.head, 0.05), n: f.n }); } } g
}
/// Points in every room, clear of walls and partitions.
fn eyes(h: &House) -> Vec<(usize, Vec3)> {
    let d = &h.design; let mut out = vec![]; for (i, r) in d.rooms.iter().enumerate() { let Some(c) = d.container(&r.c) else { continue }; if r.outdoor != c.open_air { continue; } let e = [r.rect[0] + 0.25, r.rect[1] + 0.25, r.rect[2] - 0.25, r.rect[3] - 0.25]; if e[2] <= e[0] || e[3] <= e[1] { continue; } let (nx, nz) = (((e[2] - e[0]) / 1.1) as i32 + 1, ((e[3] - e[1]) / 1.1) as i32 + 1);
        for x in 0..=nx { for z in 0..=nz { for y in [0.25, 1.3, 2.3] { let p = Vec3::new(e[0] + (e[2] - e[0]) * x as f32 / nx as f32, c.floor() + y, e[1] + (e[3] - e[1]) * z as f32 / nz as f32);
            let inside = d.containers.iter().any(|k| { let q = k.inner(); (k.y - c.y).abs() < 0.1 && p.x > q[0] + 0.05 && p.x < q[2] - 0.05 && p.z > q[1] + 0.05 && p.z < q[3] - 0.05 }); let inside = inside && (!c.crown || d.ceil_at(c, p.x, p.z) > p.y + 0.15 && [[0.12, 0.0], [-0.12, 0.0], [0.0, 0.12], [0.0, -0.12]].iter().all(|o| d.ceil_at(c, p.x + o[0], p.z + o[1]) > p.y)); let part = d.partitions.iter().any(|q| { let t = part_t(q) / 2.0 + 0.06; p.x > q.from[0].min(q.to[0]) - t && p.x < q.from[0].max(q.to[0]) + t && p.z > q.from[1].min(q.to[1]) - t && p.z < q.from[1].max(q.to[1]) + t }); if inside && !part { out.push((i, p)); } } } } } out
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
            for (k, b) in &h.b.parts { if k.mover >= 0 || k.cat != "trim" { continue; } for v in b.pos.chunks_exact(3) { let (a, e) = if along_x { (v[0], v[2] - q) } else { (v[2], v[0] - q) }; let y = v[1] - c.floor(); let ends = (a - s[0]).abs() < 0.001 || (a - s[1]).abs() < 0.001; if (ends || a > s[0] + 0.06 && a < s[1] - 0.06) /* the edge of a stair well may touch the door post */ && e.abs() < 0.03 && y > -0.001 && y < 0.1 && k.tint.as_deref() != Some("#ece8e0") { wide = [wide[0].min(e), wide[1].max(e)]; high = high.max(y); } } }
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
            let slack = if it.m == "iso_doors_open" { 0.25 } else if it.m == "iso_doors_hc" { 0.06 } else { 0.02 }; if !d.boxes().any(|c| { let (p, q) = (Vec3::new(c.x, c.y, c.z) - slack, Vec3::new(c.x1(), c.y + c.tall_m(), c.z1()) + slack); lo.cmpge(p).all() && hi.cmple(q).all() }) { bad.push(format!("{n}: {} at {lo:.2} to {hi:.2} is outside every container", it.m)); }
            if it.m == "iso_corner" { let p = (lo + hi) / 2.0; if corners.iter().any(|q| (*q - p).length() < 0.05) { bad.push(format!("{n}: two corner fittings at {p:.2}")); } corners.push(p); } }
        for c in d.boxes() { let k = h.items.iter().filter(|i| i.m == "iso_corner" && { let p = Mat4::from_cols_array(&i.mat).w_axis.truncate(); (p.x - c.x).abs().min((p.x - c.x1()).abs()) < 0.01 && (p.z - c.z).abs().min((p.z - c.z1()).abs()) < 0.01 && (p.y - c.y).abs().min((p.y - c.y - c.tall_m()).abs()) < 0.01 }).count(); let want = if c.doors.is_some() { 4 } else { 8 }; if k < want { bad.push(format!("{n}: container {} has {k} corner fittings, not {want}", c.id)); } } }
    assert!(bad.is_empty(), "\n{}", bad.join("\n"));
}
/// A tool, not a test: HOUSE=c2-40-wide RAY="x y z x y z" cargo test --release -p container-core --test house probe -- --ignored --nocapture lists everything between two points.
#[test] #[ignore] fn probe() {
    let lib = library(); let v: Vec<f32> = std::env::var("RAY").unwrap().split_whitespace().map(|s| s.parse().unwrap()).collect(); let (a, b) = (Vec3::from_slice(&v), Vec3::from_slice(&v[3..])); let dir = (b - a).normalize(); let cross = |t: [Vec3; 3]| { let b = Bvh::build(&[t]); b.closest(a, dir, 60.0).map(|h| (h.t, h.back)) };
    for (n, d) in designs() { let h = build(&d, &lib); println!("{n}: containers {:?}", d.containers.iter().map(|c| (c.id.clone(), c.x, c.z, c.y, c.dir, c.size)).collect::<Vec<_>>()); let mut hits = vec![]; for (k, b) in &h.b.parts { for t in b.idx.chunks(3) { if let Some((t, back)) = cross([0, 1, 2].map(|j| Vec3::from_slice(&b.pos[t[j] as usize * 3..]))) { hits.push((t, back, format!("{} {} room {} light {}", k.cat, k.mat, k.room, k.light))); } } } for o in &h.b.occ { if let Some((t, back)) = cross(o.p) { hits.push((t, back, format!("   (light) chart {}", o.chart))); } }
        hits.sort_by(|a, b| a.0.total_cmp(&b.0)); for (t, back, s) in hits { println!("  {t:7.3} {:.3} {}{s}", a + dir * t, if back { "BACK " } else { "" }); } }
}
/// The cut list of the building plans (plan.rs) against the finished mesh: rays go through walls, ceilings and floors exactly where a cut is listed, and nowhere else. Edges are tried to half a centimetre.
#[test] fn the_cut_list_is_the_mesh() {
    let lib = library(); let mut bad = vec![]; let (mut through, mut shut, mut cuts) = (0, 0, 0);
    for (n, d) in designs() { let h = build(&d, &lib); let p = container_core::plan::plan(&d, &lib);
        let of = |cats: &[&str]| { let mut t = vec![]; for (k, b) in &h.b.parts { if k.mover < 0 && cats.contains(&k.cat) { for q in b.idx.chunks(3) { t.push([0, 1, 2].map(|j| Vec3::from_slice(&b.pos[q[j] as usize * 3..]))); } } } Bvh::build(&t) }; let (skin, wall, lid, base) = (of(&["shell", "cladding"]), of(&["wall"]), of(&["ceiling"]), of(&["floor"]));
        let hit = |b: &Bvh, a: Vec3, to: Vec3| b.closest(a, (to - a).normalize(), (to - a).length()).is_some(); let in_part = |c: &Container, q: Vec3| d.partitions.iter().any(|w| d.container(&w.c).is_some_and(|k| (k.y - c.y).abs() < 0.1) && { let t = part_t(w) / 2.0 + 0.02; q.x > w.from[0].min(w.to[0]) - t && q.x < w.from[0].max(w.to[0]) + t && q.z > w.from[1].min(w.to[1]) - t && q.z < w.from[1].max(w.to[1]) + t });
        for b in &p.boxes { let c = d.container(&b.id).unwrap(); for fc in &b.faces { cuts += fc.cuts.len(); let holes: Vec<_> = fc.cuts.iter().filter(|q| q.kind != "flue").map(|q| q.clear.map(|v| v as f32)).collect(); let (l, hi) = (fc.l as f32, fc.h as f32);
            // where to look: a grid, and close to every edge on both sides
            let mut at: Vec<(f32, f32)> = vec![]; for i in 0..60 { for j in 0..14 { at.push((l * (i as f32 + 0.5) / 60.0, hi * (j as f32 + 0.5) / 14.0)); } } for q in &holes { for t in [0.08, 0.31, 0.5, 0.73, 0.94] { let (u, v) = (q[0] + (q[2] - q[0]) * t, q[1] + (q[3] - q[1]) * t); for e in [0.005f32, -0.012] { at.extend([(q[0] + e, v), (q[2] - e, v), (u, q[1] + e), (u, q[3] - e)]); } } }
            for (u, v) in at { let edge = holes.iter().map(|q| (u - q[0]).min(q[2] - u).min(v - q[1]).min(q[3] - v)).fold(f32::MIN, f32::max); if edge > -0.011 && edge < 0.004 { continue; } let want = edge > 0.0;
                let (got, w) = if let Some(s) = SIDES.into_iter().find(|s| format!("{s:?}").to_lowercase() == fc.face) {
                    // stand in front of the wall: the right hand is up x outwards, and the left end is the corner furthest from it
                    let f = Frame::of(c, s); let right = Vec3::Y.cross(f.n); let ends = c.range(s); let left = if f.at(ends.0, 0.0, 0.0).dot(right) < f.at(ends.1, 0.0, 0.0).dot(right) { f.at(ends.0, c.y, 0.0) } else { f.at(ends.1, c.y, 0.0) }; let q = left + right * u + Vec3::Y * v; let a = q.dot(f.a); let touch = neighbours(&d, ci(&d, c), s).iter().any(|n| a > n.1 - 0.02 && a < n.2 + 0.02);
                    if touch { if c.open_air || v < FLOOR + 0.02 || v > CEIL - 0.02 || u < 0.25 || u > l - 0.25 || in_part(c, q - f.n * 0.2) || in_part(c, q) { continue; } (!hit(&wall, q - f.n * 0.25, q - f.n * 0.02), q) }
                    else { if fc.doors && !c.doors_open || u < 0.19 || u > l - 0.19 || v < 0.17 || v > 2.74 { continue; } let deep = if c.cell.as_ref().is_some_and(|k| d.towers[k.tower].stand == Some(s)) { 0.17 } else { 0.08 }; (!hit(&skin, q + f.n * 0.25, q - f.n * deep), q) /* the old floor of a box on end lies behind its cross members */ }
                } else { if c.open_air || u < 0.25 || v < 0.25 || u > l - 0.25 || v > hi - 0.25 { continue; }
                    // from above, with the box along the sheet: to the right is east or south, up the sheet is north or east
                    let q = if c.dir == Dir::X { Vec3::new(c.x + u, 0.0, c.z1() - v) } else { Vec3::new(c.x + v, 0.0, c.z + u) }; if in_part(c, q) { continue; } let up = fc.face == "roof"; let y = if up { c.ceil() } else { c.floor() }; (!hit(if up { &lid } else { &base }, q + Vec3::Y * (y - 0.05), q + Vec3::Y * (y + 0.05)), Vec3::new(q.x, y, q.z)) };
                if got { through += 1; } else { shut += 1; } if got != want { bad.push(format!("{n}: {} {} at u {u:.3} v {v:.3} ({w:.3}): {}", b.id, fc.face, if got { "open, but not on the list" } else { "listed, but closed" })); } } } }
        // every pipe that goes through a roof or a floor has its hole, right in the middle
        for it in h.items.iter().filter(|i| i.m == "flue_1m") { let m = Mat4::from_cols_array(&it.mat); let (a, z) = (m.transform_point3(Vec3::ZERO), m.transform_point3(Vec3::Y)); for c in d.containers.iter().filter(|c| c.link.is_none() && a.x > c.x && a.x < c.x1() && a.z > c.z && a.z < c.z1()) { let b = p.boxes.iter().find(|b| b.id == c.id).unwrap(); for (name, y) in [("roof", c.y + H - 0.03), ("floor", c.y + 0.02)] { if y < a.y || y > z.y + 0.001 { continue; } let (u, v) = if c.dir == Dir::X { (a.x - c.x, c.z1() - a.z) } else { (a.z - c.z, a.x - c.x) }; if !b.faces.iter().find(|f| f.face == name).unwrap().cuts.iter().any(|q| q.kind == "flue" && ((q.clear[0] + q.clear[2]) as f32 / 2.0 - u).abs() < 0.002 && ((q.clear[1] + q.clear[3]) as f32 / 2.0 - v).abs() < 0.002) { bad.push(format!("{n}: a flue through the {name} of {} without a hole", b.id)); } } } } }
    assert!(through > 3000 && shut > 20000 && cuts > 300, "{through} {shut} {cuts}"); let k = bad.len(); bad.truncate(40); assert!(bad.is_empty(), "{k}\n{}", bad.join("\n"));
}
fn ci(d: &Design, c: &Container) -> usize { d.containers.iter().position(|k| k.id == c.id).unwrap() }
/// No line to cut runs through a corner post or a rail, and cuts in one wall stay apart. Where a design's own opening stands in a post, the home is named here until its design is put right.
#[test] fn cuts_leave_posts_and_rails() {
    let lib = library(); let mut bad = vec![];
    for (n, d) in designs() { for b in container_core::plan::plan(&d, &lib).boxes { for f in &b.faces { for (i, q) in f.cuts.iter().enumerate() { let (l, k) = (q.line, f.keep); let who = format!("{n}: {} {} {} at {:.3} to {:.3}, {:.3} to {:.3}", b.id, f.face, q.kind, l[0], l[2], l[1], l[3]); if l[0] < k[0] - 1e-4 || l[2] > f.l - k[1] + 1e-4 { bad.push(format!("{who}: into a post")); } if l[1] < k[2] - 1e-4 || l[3] > f.h - k[3] + 1e-4 { bad.push(format!("{who}: into a rail")); }
        for e in 0..4 { let out = if e < 2 { q.clear[e] - l[e] } else { l[e] - q.clear[e] }; if out < -1e-4 { bad.push(format!("{who}: the line runs inside the hole")); } }
        for p in &f.cuts[i + 1..] { if l[0] < p.line[2] - 1e-4 && p.line[0] < l[2] - 1e-4 && l[1] < p.line[3] - 1e-4 && p.line[1] < l[3] - 1e-4 { bad.push(format!("{who}: runs into the next cut, {} at {:.3} to {:.3}", p.kind, p.line[0], p.line[2])); } } } } } }
    assert!(bad.is_empty(), "\n{}", bad.join("\n"));
}
/// The inside walls of the building plans against the finished mesh: a listed wall has its two faces where the list says and is open at its doors, and a ray across any room meets no wall that is not on the list.
#[test] fn the_wall_list_is_the_mesh() {
    let lib = library(); let mut bad = vec![]; let (mut solid, mut open, mut across) = (0, 0, 0);
    for (n, d) in designs() { let h = build(&d, &lib); let p = container_core::plan::plan(&d, &lib); let mut t = vec![]; for (k, b) in &h.b.parts { if k.mover < 0 && k.cat == "wall" { for q in b.idx.chunks(3) { t.push([0, 1, 2].map(|j| Vec3::from_slice(&b.pos[q[j] as usize * 3..]))); } } } let wall = Bvh::build(&t);
        let at = |w: &container_core::plan::Part, a: f32, q: f32, y: f32| if w.along == Dir::X { Vec3::new(a, y, q) } else { Vec3::new(q, y, a) }; let same = |y0: f64, y: f64| (y0 - y).abs() < 0.1;
        for w in &p.parts { let (a, b, q, t) = (w.a as f32, w.b as f32, w.q as f32, w.t as f32 / 2.0);
            let mut us: Vec<f32> = (0..40).map(|i| a + (b - a) * (i as f32 + 0.5) / 40.0).collect(); for g in &w.gaps { for e in [0.012f32, -0.012] { us.extend([g.a as f32 + e, g.b as f32 - e]); } } let mut vs: Vec<f32> = (0..9).map(|i| w.y0 as f32 + (w.y1 - w.y0) as f32 * (i as f32 + 0.5) / 9.0).collect(); for g in &w.gaps { for e in [0.012f32, -0.012] { vs.extend([(w.y0 + g.head) as f32 - e, (w.y0 + g.sill) as f32 + e]); } }
            for &u in &us { if u < a + 0.02 || u > b - 0.02 { continue; } for &y in &vs { if y < w.y0 as f32 + 0.02 || y > w.y1 as f32 - 0.02 { continue; } let (uu, v) = (u as f64, y as f64 - w.y0); if w.gaps.iter().any(|g| [uu - g.a, uu - g.b].iter().any(|e| e.abs() < 0.006) || [v - g.sill, v - g.head].iter().any(|e| e.abs() < 0.006)) { continue; } let gap = w.gaps.iter().any(|g| uu > g.a && uu < g.b && v > g.sill && v < g.head);
                let hit = |s: f32| wall.closest(at(w, u, q + s * (t + 0.035), y), (at(w, u, q, y) - at(w, u, q + s, y)).normalize(), 0.04 + 0.031).map(|h| t + 0.035 - h.t); let (p1, m1) = (hit(1.0), hit(-1.0)); let on = |h: Option<f32>| h.is_some_and(|d| d > t - 0.003 && d < t + 0.032);
                // where another wall stands against it one of the faces is hidden
                if gap { open += 1; if on(p1) && on(m1) { bad.push(format!("{n}: wall {} at {u:.3} {v:.3}: a door on the list, but closed", w.n)); } } else { solid += 1; let joined = p.parts.iter().any(|o| o.along != w.along && same(o.y0, w.y0) && (o.q as f32 - u).abs() < o.t as f32 / 2.0 + 0.01 && (o.a - w.q).abs().min((o.b - w.q).abs()) < 0.2 || o.along != w.along && same(o.y0, w.y0) && (o.q as f32 - u).abs() < o.t as f32 / 2.0 + 0.01 && o.a < w.q && o.b > w.q); if !(on(p1) && on(m1)) && !joined { bad.push(format!("{n}: wall {} at {u:.3} {v:.3}: on the list, but {p1:?} {m1:?} instead of {t:.3}", w.n)); } } } } }
        for r in d.rooms.iter().filter(|r| !r.outdoor) { let Some(c) = d.container(&r.c) else { continue }; if c.crown { continue; } let y = c.floor() as f64 + 1.02; for i in 0..7 { for (dx, k) in [(true, 0), (false, 1)] { let f = (i as f32 + 0.5) / 7.0; let o = if dx { Vec3::new((r.rect[0] + r.rect[2]) / 2.0, y as f32, r.rect[1] + (r.rect[3] - r.rect[1]) * f) } else { Vec3::new(r.rect[0] + (r.rect[2] - r.rect[0]) * f, y as f32, (r.rect[1] + r.rect[3]) / 2.0) };
            // room outlines run to the outside of the box: begin only where a person can stand
            if !d.containers.iter().any(|b| (b.y - c.y).abs() < 0.1 && { let q = b.inner(); o.x > q[0] + 0.02 && o.x < q[2] - 0.02 && o.z > q[1] + 0.02 && o.z < q[3] - 0.02 }) { continue; }
            for s in [1.0f32, -1.0] { let dir = if dx { Vec3::X * s } else { Vec3::Z * s }; let Some(m) = wall.closest(o, dir, 30.0) else { continue }; let e = o + dir * m.t; let (v, u) = if dx { (e.x as f64, e.z as f64) } else { (e.z as f64, e.x as f64) }; let near = |x: f64| (v - x).abs() < 0.036; let i = 1 - k; if m.t > 13.0 || !d.containers.iter().any(|b| (b.y - c.y).abs() < 0.1 && { let q = b.inner(); u > q[i] as f64 && u < q[i + 2] as f64 && v > q[k] as f64 - 0.12 && v < q[k + 2] as f64 + 0.12 }) { continue; } across += 1;
                let known = p.parts.iter().any(|w| same(w.y0, c.floor() as f64) && if (w.along == Dir::X) != dx { u > w.a - 0.01 && u < w.b + 0.01 && (near(w.q - w.t / 2.0) || near(w.q + w.t / 2.0)) } else { (u - w.q).abs() < w.t / 2.0 + 0.036 }) || d.containers.iter().any(|b| (b.y - c.y).abs() < 0.1 && { let q = b.inner(); let o = [b.x, b.z, b.x1(), b.z1()]; near(q[k] as f64) || near(q[k + 2] as f64) || (v > o[k] as f64 - 0.1 && v < q[k] as f64) || (v < o[k + 2] as f64 + 0.1 && v > q[k + 2] as f64) }); if !known { bad.push(format!("{n}: in {} a wall at {e:.3} is not on the list", r.name)); } } } } } }
    assert!(solid > 20000 && open > 2000 && across > 2000, "{solid} {open} {across}"); let k = bad.len(); bad.truncate(40); assert!(bad.is_empty(), "{k}\n{}", bad.join("\n"));
}
/// Writes the cut lists of all homes for the checks of the drawings (tools/plans.mts): PLANS=folder cargo test ... --test house cut_lists -- --ignored
#[test] #[ignore] fn cut_lists() { let models = fs::read_to_string(Path::new(env!("CARGO_MANIFEST_DIR")).join("../../public/assets/models/index.json")).unwrap(); let lib = Library::parse("{}", &models).unwrap(); let dir = std::env::var("PLANS").unwrap(); fs::create_dir_all(&dir).unwrap(); for (n, d) in designs() { if !n.starts_with("t-") { fs::write(format!("{dir}/{n}.json"), serde_json::to_string(&container_core::plan::plan(&d, &lib)).unwrap()).unwrap(); } } }
