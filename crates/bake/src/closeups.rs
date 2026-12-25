//! `bake --tour-check [--trace] [--near metres] [design-id or path.json...]`: does the automatic tour ever bring the lens so close to something that it fills much of the picture?
//! Every fifth of a second along the tour a grid of rays goes through the real field of view of a 16:10 window, and doors stand as the tour's plan has them.
//! Known gaps: furniture is its coarse stand-in (glass in it is left out), and trees, plants on the land and boulders are not in the data at all.
use container_core::{bvh::Bvh, gi::Proxy, house::{self, House}, nav::{path::Pose, solid::*, tour::*}, spec::Design};
use glam::{Mat4, Quat, Vec3};
use std::{collections::{HashMap, HashSet}, fs};

pub const NX: usize = 24;
pub const NY: usize = 15;
const STEP: f32 = 0.2;
const NEAR: f32 = 0.6; // closer than this is close, in metres, unless `--near` says otherwise (up to FAR)
const FILLS: f32 = 0.3; // the share of the picture from which it counts (see `filled`)
const LONG: f32 = 0.7; // seconds; shorter is a doorway passed
const FAR: f32 = 1.0; // how far the rays go

/// What a triangle belongs to: a kind of building part, or one piece of furniture.
#[derive(Clone, PartialEq, Debug)]
struct Tag { name: String, item: i32 }
/// The triangles of one door leaf, shut.
struct Door { mover: usize, o: Vec3, turn: f32, bvh: Bvh, tag: Vec<u32> }
struct World { bvh: Bvh, tag: Vec<u32>, tags: Vec<Tag>, doors: Vec<Door> }
#[derive(Clone, Copy)]
struct Ray { t: f32, tag: u32, p: Vec3 } // t: distance to what stops the look; FAR when nothing does; p: where

fn see_through(mat: &str) -> bool { mat.starts_with("glass") && !mat.starts_with("glassfrost") }
impl World {
    fn new(h: &House, px: &HashMap<String, Proxy>) -> World {
        let mut tags: Vec<Tag> = vec![]; let (mut tris, mut tag) = (vec![], vec![]); let mut doors: Vec<Door> = vec![]; let mut named = |name: String, item: i32| { let t = Tag { name, item }; tags.iter().position(|q| *q == t).unwrap_or_else(|| { tags.push(t); tags.len() - 1 }) as u32 };
        let mut leaves: HashMap<usize, (Vec<[Vec3; 3]>, Vec<u32>)> = HashMap::new(); let mut known: HashSet<[i32; 9]> = HashSet::new(); let key = |t: &[Vec3; 3]| -> [i32; 9] { std::array::from_fn(|i| (t[i / 3][i % 3] * 500.0).round() as i32) };
        for (k, b) in &h.b.parts {
            if k.cat == "shell" || see_through(&k.mat) { continue; } // of the corrugated sheet the flat stand-in follows below
            let m = (k.mover >= 0).then(|| &h.b.movers[k.mover as usize]); let hung = m.is_some_and(|m| m.kind == "hinge" && m.auto); let id = named(format!("{} ({})", if hung { "door leaf" } else { k.cat }, k.mat.trim_start_matches("lib_")), -1);
            let at = m.filter(|_| !hung).map_or(Mat4::IDENTITY, |m| { let t = if m.auto { 1.0 } else { m.rest }; let o = Vec3::from(m.origin); if m.kind == "hinge" { Mat4::from_translation(o) * Mat4::from_rotation_y(m.amount * t) * Mat4::from_translation(-o) } else { Mat4::from_translation(Vec3::from(m.axis) * m.amount * t) } });
            let p = |i: u32| { let i = i as usize * 3; at.transform_point3(Vec3::new(b.pos[i], b.pos[i + 1], b.pos[i + 2])) }; let (to, of) = if hung { let e = leaves.entry(k.mover as usize).or_default(); (&mut e.0, &mut e.1) } else { (&mut tris, &mut tag) };
            for t in b.idx.chunks_exact(3) { let t = [p(t[0]), p(t[1]), p(t[2])]; if !hung { known.insert(key(&t)); } to.push(t); of.push(id); }
        }
        let shell = named("wall".into(), -1); for o in &h.b.occ { if o.chart >= -1 && !known.contains(&key(&o.p)) { // panels are listed twice: to draw and to light
            tris.push(o.p); tag.push(shell); } }
        for (i, it) in h.items.iter().enumerate() { if it.m.starts_with("downlight") { continue; } let Some(q) = px.get(&it.m) else { continue }; let m = Mat4::from_cols_array(&it.mat); let id = named(it.m.clone(), i as i32); let v: Vec<Vec3> = q.v.iter().map(|p| m.transform_point3(*p)).collect(); for t in &q.t { tris.push(t.map(|i| v[i as usize])); tag.push(id); } }
        for (mover, (t, tag)) in leaves { let m = &h.b.movers[mover]; doors.push(Door { mover, o: m.origin.into(), turn: m.amount, bvh: Bvh::build(&t), tag }); }
        World { bvh: Bvh::build(&tris), tag, tags, doors }
    }
    /// The picture of a pose as rays, row by row from the top left. `open`: how far each mover stands open.
    fn picture(&self, v: &[f32; 7], open: &[f32]) -> Vec<Ray> {
        let e = Vec3::new(v[0], v[1], v[2]); let h = (v[5] * 0.5).to_radians().tan(); let turn = Quat::from_rotation_y(v[3]) * Quat::from_rotation_x(v[4]);
        (0..NX * NY).map(|k| { let (i, j) = (k % NX, k / NX); let d = (turn * Vec3::new((2.0 * (i as f32 + 0.5) / NX as f32 - 1.0) * h * reference(), (1.0 - 2.0 * (j as f32 + 0.5) / NY as f32) * h, -1.0)).normalize();
            let mut r = Ray { t: FAR, tag: u32::MAX, p: e }; if let Some(q) = self.bvh.closest(e, d, r.t) { r.t = q.t; r.tag = self.tag[q.tri as usize]; }
            for l in &self.doors { if (l.o.x - e.x).hypot(l.o.z - e.z) > 3.0 { continue; } let back = Quat::from_rotation_y(-l.turn * open[l.mover]); if let Some(q) = l.bvh.closest(l.o + back * (e - l.o), back * d, r.t) { r.t = q.t; r.tag = l.tag[q.tri as usize]; } } r.p = e + d * r.t; r }).collect()
    }
}

pub fn load(json: &str) -> Result<(Nav, HashMap<String, Proxy>), String> {
    let d = Design::parse(json)?; let a = "public/assets"; let read = |p: &str| fs::read_to_string(format!("{a}/{p}")).map_err(|e| format!("{a}/{p}: {e}")); let models = read("models/index.json")?; let lib = house::Library::parse(&read("textures/index.json")?, &models)?; let h = house::build(&d, &lib);
    let mut px = HashMap::new(); for i in &h.items { if !px.contains_key(&i.m) && let Some(p) = fs::read(format!("{a}/models/{}.prx", i.m)).ok().and_then(|b| Proxy::parse(&b)) { px.insert(i.m.clone(), p); } }
    let (t, k, o) = collect(&h, &px, &treads(&models)); Ok((Nav::new(h, Solid::new(t, k, o)), px))
}

/// How much of a picture is close, 0 to 1: the middle half counts three times as much as the edges, because the sides of a doorway and of a narrow hall are where they belong.
fn filled(p: &[Ray], near: f32) -> f32 { p.iter().enumerate().map(|(k, r)| if r.t >= near { 0.0 } else if (NX / 4..NX * 3 / 4).contains(&(k % NX)) { 1.5 } else { 0.5 }).sum::<f32>() / p.len() as f32 }
/// A stretch of the tour during which something close fills the picture.
struct Episode { id: String, t0: f32, t1: f32, sum: f32, peak: f32, share: f32, at: [f32; 7], time: f32, room: String, stop: String, what: String }

fn episodes(id: &str, n: &Nav, px: &HashMap<String, Proxy>, t: &Tour, near: f32, trace: bool) -> Vec<Episode> {
    let w = World::new(&n.h, px); let on = n.rooms_on(&t.mv); let mut open = vec![0f32; n.h.b.movers.len()]; let (mut s, mut next) = (0.0f32, 0.0f32); let dt = 0.02; let mut out: Vec<Episode> = vec![];
    while s < t.mv.duration() {
        for l in &w.doors { let want = t.doors.iter().find(|d| d.0 == l.mover && s >= d.1 && s <= d.2).map_or(0.0, |d| d.3); open[l.mover] += (want - open[l.mover]) * (1.0 - (-dt * 3.2f32).exp()); } // as home.ts moves them
        if s + 1e-3 >= next { next += STEP; let v = t.mv.at(s); let p = w.picture(&v, &open); let f = filled(&p, near); let share = p.iter().filter(|r| r.t < near).count() as f32 / p.len() as f32;
            let what = || { let mut by: Vec<(u32, f32, Vec3)> = vec![]; for r in p.iter().filter(|r| r.t < near) { match by.iter_mut().find(|b| b.0 == r.tag) { Some(b) => { b.1 += 1.0; b.2 += r.p; } None => by.push((r.tag, 1.0, r.p)) } } by.sort_by(|a, b| b.1.total_cmp(&a.1)); by.iter().filter(|b| b.1 >= 0.15 * by[0].1).take(3).map(|b| { let g = &w.tags[b.0 as usize]; let q = b.2 / b.1; format!("{} {:.0} % at {:.1} {:.1} {:.1}{}", g.name, b.1 / p.len() as f32 * 100.0, q.x, q.y, q.z, if g.item >= 0 { format!(" (item {})", g.item) } else { String::new() }) }).collect::<Vec<_>>().join(", ") };
            let r = on[((s / 0.1) as usize).min(on.len() - 1)]; let room = if r < 0 { "outside" } else { &n.h.rooms[r as usize].id };
            if trace && share > 0.1 { println!("  {s:6.1} s  {:6.2} {:5.2} {:6.2} yaw {:5.0}  close {:3.0} %, counted {:3.0} %  {room}: {}", v[0], v[1], v[2], v[3].to_degrees(), share * 100.0, f * 100.0, what()); }
            if f >= FILLS { let e = match out.last_mut() { Some(e) if s - e.t1 < 2.5 * STEP => e, _ => { out.push(Episode { id: id.into(), t0: s, t1: s, sum: 0.0, peak: 0.0, share: 0.0, at: v, time: s, room: String::new(), stop: String::new(), what: String::new() }); out.last_mut().unwrap() } }; e.t1 = s + STEP; e.sum += f * STEP; if f > e.peak { e.peak = f; e.share = share; e.at = v; e.time = s; e.room = room.into(); e.what = what(); e.stop = t.stops.iter().rfind(|q| q.from <= s + 0.01).map_or(String::new(), |q| q.label.clone()); } } }
        s += dt;
    } out.retain(|e| e.t1 - e.t0 > LONG); out
}

pub fn run() {
    let mut args: Vec<String> = std::env::args().skip(1).collect(); let near = args.iter().position(|a| a == "--near").map_or(NEAR, |i| { args.remove(i); if i < args.len() { args.remove(i).parse().unwrap_or(NEAR) } else { NEAR } }).min(FAR); let trace = args.iter().any(|a| a == "--trace"); let mut ids: Vec<String> = args.into_iter().filter(|a| !a.starts_with("--")).collect(); if ids.is_empty() { ids = fs::read_dir("designs").unwrap().filter_map(|e| e.ok()?.file_name().into_string().ok()?.strip_suffix(".json").map(String::from)).filter(|n| n != "index").collect(); ids.sort(); }
    let mut all: Vec<Episode> = vec![]; let mut bad = false; for id in ids {
        let path = if id.ends_with(".json") { id.clone() } else { format!("designs/{id}.json") }; let (n, px) = match fs::read_to_string(&path).map_err(|e| e.to_string()).and_then(|t| load(&t)) { Ok(n) => n, Err(e) => { println!("{id}: {e}"); bad = true; continue; } }; let t = n.tour();
        // how much of what matters in each room (the bed, the stove) its stop shows: a fix must not lose that
        let shown: Vec<f32> = t.stops.iter().filter_map(|q| { let i = n.h.rooms.iter().position(|r| q.room.as_ref() == Some(&r.id))?; let v = t.mv.at(q.time); let v = n.shown(i, &Pose { p: t.mv.eye(q.time), yaw: v[3], pitch: v[4], fov: v[5] }); (!v.is_empty()).then(|| v.iter().map(|v| v.1 * v.2).sum::<f32>() / v.iter().map(|v| v.1).sum::<f32>()) }).collect();
        println!("{id}: {:.1} s, {} rooms, stops show {:.0} % (least {:.0} %); {}", t.mv.duration(), t.stops.iter().filter_map(|s| s.room.as_ref()).collect::<HashSet<_>>().len(), shown.iter().sum::<f32>() / shown.len().max(1) as f32 * 100.0, shown.iter().fold(1.0f32, |a, b| a.min(*b)) * 100.0, t.stops.iter().map(|s| format!("{}{} {:.0}", s.label, if s.again { "*" } else { "" }, s.time)).collect::<Vec<_>>().join(", ")); for m in &t.notes { println!("  note: {m}"); }
        for q in &n.h.design.tour.inside { let Some(r) = q.room.as_deref() else { continue }; let there = n.h.rooms.iter().find(|k| k.id == r).is_some_and(|k| n.m.find(Vec3::new(q.eye[0], k.lo[1], q.eye[2]), 0.6, 0.2).is_some()); if !there { println!("  note: nobody can stand at the viewpoint this design gives for {r}, so the tour chooses its own"); } }
        all.extend(episodes(id.rsplit('/').next().unwrap().trim_end_matches(".json"), &n, &px, &t, near, trace));
    }
    all.sort_by(|a, b| b.sum.total_cmp(&a.sum)); println!("{} episodes, worst first (closer than {near} m, for more than {LONG} s):", all.len());
    for e in &all { println!("  {:16} {:6.1} s  for {:.1} s  peak {:2.0} % of the picture ({:2.0} % counted), {} ({}): {}; lens {:.2} {:.2} {:.2} yaw {:.0} at {:.1} s", e.id, e.t0, e.t1 - e.t0, e.share * 100.0, e.peak * 100.0, e.room, e.stop, e.what, e.at[0], e.at[1], e.at[2], e.at[3].to_degrees(), e.time); }
    if bad || !all.is_empty() { std::process::exit(1); }
}

/// Made-up camera moves in a real home, so that the planner may change without these tests.
#[cfg(test)]
mod tests {
    use super::*;
    use container_core::nav::path::Move;
    /// Through these poses (seconds, x, z, yaw in degrees) at eye height in the Family Tee.
    fn found(way: &[[f32; 4]]) -> Vec<Episode> {
        std::env::set_current_dir(concat!(env!("CARGO_MANIFEST_DIR"), "/../..")).unwrap(); let (n, px) = load(&fs::read_to_string("designs/c3-40-tee.json").unwrap()).unwrap();
        let end = way.last().unwrap()[0]; let k = (0..=(end / 0.1) as usize + 3).map(|i| { let t = (i as f32 * 0.1).min(end); let j = way.iter().rposition(|w| w[0] <= t).unwrap().min(way.len() - 2); let (a, b) = (way[j], way[j + 1]); let f = (t - a[0]) / (b[0] - a[0]); let l = |c: usize| a[c] + (b[c] - a[c]) * f; [l(1), 2.04, l(2), l(3).to_radians(), 0.0, 62.0, 1.0] }).collect();
        episodes("tee", &n, &px, &Tour { mv: Move { k }, ..Tour::default() }, NEAR, false)
    }
    #[test] fn a_post_in_front_of_the_lens_is_found() { let e = found(&[[0.0, 0.23, 0.03, -95.0], [2.0, 0.23, 0.03, -95.0]]); assert!(e.len() == 1 && e[0].share > 0.4 && e[0].what.starts_with("steel"), "{:?}", e.iter().map(|e| &e.what).collect::<Vec<_>>()); }
    #[test] fn a_glance_at_it_is_not() { assert!(found(&[[0.0, 0.23, 0.03, 90.0], [1.0, 0.23, 0.03, 90.0], [1.01, 0.23, 0.03, -95.0], [1.4, 0.23, 0.03, -95.0], [1.41, 0.23, 0.03, 90.0], [3.0, 0.23, 0.03, 90.0]]).is_empty()); }
    #[test] fn nor_is_walking_through_a_door() { assert!(found(&[[0.0, 5.4, 1.2, 180.0], [3.0, 5.4, 3.9, 180.0]]).is_empty()); }
}
