//! The tour: what each room looks best from, in which order to see them, and one smooth way from the hero view through the front door,
//! through every room and out again. Also shorter trips: back onto the tour from wherever the viewer is, or straight to a room.
use super::{map::{Flow, Map}, path::*, solid::{BACK, EYE, LIGHT, Leaf, SOLID, Seen, Solid}};
use crate::{house::{Frame, House}, spec::*};
use glam::Vec3;
use std::f32::consts::{PI, TAU};

const AZ: usize = 60; // directions of a look round, 6 degrees apart
const EL: [f32; 6] = [-40.0, -26.0, -14.0, -4.0, 6.0, 18.0];
const IN_FOV: f32 = 62.0;
const OUT_FOV: f32 = 42.0;
const REF: f32 = 1.6; // the picture's shape that design fields of view are meant for
const D: f32 = PI / 180.0;

/// A door that opens to the outside, and the places to stand on either side of it.
#[derive(Clone, Debug)]
pub struct Gate { pub mid: Vec3, pub n: Vec3, pub out: u32, pub inn: u32, pub entry: bool, pub slider: bool, pub deck: bool }
/// A place that shows a room well.
#[derive(Clone, Copy, Debug)]
pub struct Spot { pub room: usize, pub node: u32, pub yaw: f32, pub pitch: f32, pub fov: f32, pub score: f32, pub hold: f32 }
#[derive(Clone, Debug)]
pub struct StopAt { pub label: String, pub room: Option<String>, pub time: f32 }
#[derive(Clone, Default)]
pub struct Tour { pub mv: Move, pub stops: Vec<StopAt>, pub doors: Vec<(usize, f32, f32, f32)>, pub notes: Vec<String>, pub clear: f32 } // doors: which leaf stands open from when to when, and to which side

pub struct Nav { pub h: House, pub s: Solid, pub m: Map, pub g: Ground, pub gates: Vec<Gate>, pub spots: Vec<Vec<Spot>>, pub leaves: Vec<Leaf>, worth: Vec<f32>, pub view: Option<(Vec3, Vec3, f32)>, eased: bool } // view: the hero view (eye, look, field of view) of the place, instead of the design's
type Pano = Vec<[Seen; EL.len()]>;

/// How much a thing deserves to be seen.
/// What a picture of a room has to show, and how much it matters: the washing machine of a laundry, the whole bed of a bedroom.
fn must(kind: &str, m: &str) -> f32 {
    let is = |l: &[&str]| l.iter().any(|p| m.starts_with(p)); match kind {
        "laundry" | "utility" => if is(&["washer", "dryer", "k_base_washer"]) { 1.8 } else if is(&["utility_sink", "laundry_c"]) { 1.2 } else if is(&["vanity", "basin"]) { 1.0 } else if is(&["toilet", "mudroom", "shoe_bench", "coat_hooks"]) { 0.5 } else { 0.0 },
        "bath" => if is(&["vanity", "basin"]) { 1.6 } else if is(&["shower_1", "shower_8", "shower_9", "bath_170", "bath_free"]) { 1.4 } else if is(&["toilet_w", "composting", "mirror_"]) { 0.6 } else { 0.0 },
        "bedroom" | "kids" => if is(&["bed_", "bunk", "murphy", "daybed"]) { 2.0 } else if is(&["desk", "bath_free"]) { 0.8 } else if is(&["nightstand", "window_seat"]) { 0.4 } else { 0.0 },
        "kitchen" => if is(&["k_base_sink", "k_base_oven", "k_compact"]) { 1.5 } else if is(&["k_island"]) { 1.0 } else if is(&["k_hood", "k_base", "k_fridge", "dining_table"]) { 0.4 } else { 0.0 },
        "living" | "studio" => if is(&["fireplace", "stove_"]) { 1.8 } else if is(&["sofa_1", "sofa_2", "sofa_l"]) { 1.6 } else if is(&["bed_", "murphy", "daybed", "window_seat"]) { 1.2 } else if is(&["k_base_sink", "k_base_oven", "k_compact", "k_island", "dining_table", "coffee_table"]) { 0.5 } else { 0.0 },
        "dining" => if is(&["dining_table", "table_fold"]) { 2.0 } else if is(&["dining_chair", "pendant"]) { 0.3 } else { 0.0 },
        "office" => if is(&["desk"]) { 2.0 } else if is(&["bookshelf", "office_chair", "daybed", "sofa_"]) { 0.6 } else { 0.0 },
        "sauna" => if is(&["sauna_bench"]) { 1.5 } else if is(&["sauna_heater"]) { 1.2 } else { 0.0 },
        "entry" => if is(&["coat_hooks", "mudroom", "shoe_bench", "console", "bench"]) { 1.2 } else if is(&["mirror_", "shoe_rack"]) { 0.5 } else { 0.0 }, _ => 0.0 }
}
const SWING: f32 = 3.2; // how fast home.ts moves a leaf, per second
fn worth(m: &str) -> f32 {
    let t: [(&[&str], f32); 9] = [(&["bed_", "bunk", "murphy", "daybed"], 3.0), (&["stove_", "fireplace"], 3.0), (&["sofa_", "bath_170", "bath_free", "shower_8", "shower_1", "shower_9", "k_island", "sauna_b", "desk_setup"], 2.2), (&["dining_table", "vanity", "desk_", "bookshelf", "window_seat", "stair_", "washer"], 1.6), (&["k_", "armchair", "lounge", "wardrobe", "toilet", "console", "tv_", "crib", "art_", "mirror"], 1.0), (&["plant", "dining_chair", "coffee", "rug", "pendant", "guitar", "record", "firepit", "hot_tub"], 0.7), (&["downlight", "iso_", "pier", "vent", "flue", "led_"], 0.0), (&["c_", "books", "vase", "throw", "cushion"], 0.4), (&[""], 0.5)];
    t.iter().find(|(p, _)| p.iter().any(|p| m.starts_with(p))).map_or(0.5, |t| t.1)
}
/// Whether a point, given from the eye, lies in the picture, with a little margin.
fn framed(v: Vec3, yaw: f32, pitch: f32, fov: f32) -> bool { let (s, c) = yaw.sin_cos(); let (x, z) = (v.x * c - v.z * s, -(v.x * s + v.z * c)); let (sp, cp) = pitch.sin_cos(); let (y, z) = (v.y * cp - z * sp, z * cp + v.y * sp); let h = (fov * 0.5 * D).tan(); z > 0.05 && y.abs() < z * h * 0.98 && x.abs() < z * h * REF * 0.97 }
fn near01(d: f32, a: f32, b: f32) -> f32 { ((d - a) / (b - a)).clamp(0.0, 1.0) }

impl Nav {
    pub fn new(h: House, s: Solid) -> Nav {
        let m = Map::new(&h, &s); let worth = h.items.iter().map(|i| worth(&i.m)).collect(); let mut n = Nav { h, s, m, g: Ground::default(), gates: vec![], spots: vec![], leaves: vec![], worth, view: None, eased: false }; n.lay();
        // rooms cut off by furniture: the lens passes well above a coffee table or the arm of a sofa, so let it, if that opens them
        let bad = n.shut(); if bad > 0 { let old = n.s.kind.clone(); let mut top = vec![f32::MIN; n.h.items.len()]; for (t, o) in n.s.tris.iter().zip(&n.s.owner) { if *o >= 0 { let y = t[0].y.max(t[1].y).max(t[2].y); let q = &mut top[*o as usize]; *q = q.max(y); } }
            let fixed = ["k_", "bed_", "bunk", "murphy", "bath", "shower", "vanity", "toilet", "basin", "stair", "steps", "stove", "fireplace", "washer", "dryer", "sauna", "rail", "utility", "laundry"]; let low: Vec<bool> = n.h.items.iter().zip(&top).map(|(it, y)| it.room >= 0 && !n.h.rooms[it.room as usize].outdoor && y - n.h.rooms[it.room as usize].lo[1] < 0.95 && !fixed.iter().any(|f| it.m.starts_with(f))).collect();
            for (k, o) in n.s.kind.iter_mut().zip(&n.s.owner) { if *o >= 0 && *k == SOLID && low[*o as usize] { *k = LIGHT; } } n.lay(); if n.shut() < bad { n.eased = true; } else { n.s.kind = old; n.lay(); } }
        n.spots = (0..n.h.rooms.len()).map(|r| if n.h.rooms[r].outdoor && n.h.rooms[r].lo[1] < 2.4 { vec![] } else { n.best_spots(r) }).collect(); n
    }
    fn shut(&self) -> usize { let c = self.check(); if c.len() == 1 && self.gates.iter().all(|g| !g.entry) { 99 } else { c.len() } }
    /// Work out where one can walk, the open doors, and the ways out.
    fn lay(&mut self) {
        let n = self; n.m = Map::new(&n.h, &n.s); n.leaves = Leaf::hung(&n.h, &n.s); for i in 0..n.m.len() as u32 { let p = n.m.at(i) + Vec3::Y; let g = n.leaves.iter().map(|l| l.gap(p, l.ways()[0])).fold(9.0, f32::min); if g < 0.27 { n.m.extra[i as usize] += if g < 0.06 { 60.0 } else { 2.5 }; } } // rather walk round an open door than through its leaf
        n.gates = n.find_gates();
    }
    /// Doors to the outside: in the walls of containers, and in the glazing between a room and a porch.
    fn find_gates(&self) -> Vec<Gate> {
        let d = &self.h.design; let mut v = vec![]; let mut add = |at: &dyn Fn(f32) -> Vec3, n: Vec3, span: [f32; 2], entry: bool, slider: bool| {
            // the free part of the opening: the widest place to walk through it
            let mut best: Option<(f32, f32)> = None; let mut a = span[0].min(span[1]) + 0.1; while a < span[0].max(span[1]) - 0.05 { if let Some(i) = self.m.under(at(a)) && self.m.ok[i as usize] { let w = self.m.clear[i as usize]; if best.is_none_or(|b| w > b.0 + 0.001) { best = Some((w, a)); } } a += 0.05; }
            let Some((_, a)) = best else { return }; let mid = at(a); let step = |d: f32| [d, d * 0.7, d * 1.4, d * 0.45].iter().find_map(|&d| self.m.find(mid + n * d, 0.5, 0.3)); let (Some(out), Some(inn)) = (step(1.35), step(-0.95)) else { return };
            if self.m.room[inn as usize] < 0 { return; } v.push(Gate { mid, n, out, inn, entry, slider, deck: self.m.at(out).y > 0.15 }); };
        for o in &d.openings { if o.sill > 0.05 || !matches!(o.kind, OpeningKind::Door | OpeningKind::Slider | OpeningKind::Garage) { continue; } let Some(c) = d.container(&o.c) else { continue }; let f = Frame::of(c, o.side); add(&|a| f.at(a, c.floor(), 0.05), f.n, o.span, o.entry, o.kind != OpeningKind::Door); }
        for p in &d.partitions { let Some(c) = d.container(&p.c) else { continue }; let along_x = (p.from[1] - p.to[1]).abs() < 0.01; let q = p.from[along_x as usize]; let at = |a: f32| if along_x { Vec3::new(a, c.floor(), q) } else { Vec3::new(q, c.floor(), a) }; let n = if along_x { Vec3::Z } else { Vec3::X };
            for o in &p.openings { if o.sill > 0.05 || matches!(o.kind, PartKind::Window | PartKind::Fixed) { continue; } let m = at((o.span[0] + o.span[1]) * 0.5); let inside = |s: f32| { let p = m + n * s + Vec3::Y; d.room_at(p.x, p.y, p.z).is_some_and(|r| !d.rooms[r].outdoor && d.rooms[r].kind != "porch") }; let (a, b) = (inside(0.4), inside(-0.4)); if a == b { continue; } add(&at, if a { -n } else { n }, o.span, o.entry, o.kind == PartKind::Slider); } }
        if !v.iter().any(|g| g.entry) && let Some(g) = v.iter_mut().max_by_key(|g| (!g.slider, g.n.z > 0.5)) { g.entry = true; } v
    }
    fn pano(&self, eye: Vec3) -> Pano { (0..AZ).map(|a| std::array::from_fn(|e| self.s.look(eye, forward(a as f32 / AZ as f32 * TAU, EL[e] * D), 30.0))).collect() }
    /// How pleasant one line of sight is.
    fn worth_of(&self, q: &Seen) -> f32 {
        if q.sky || (q.glass && q.t > 6.0) { return if q.glass { 0.8 } else { 0.35 }; }
        let close = -1.6 * (1.0 - near01(q.t, 0.35, 0.95)); let far = 1.0 - 0.6 * near01(q.t, 4.5, 11.0); close + near01(q.t, 0.7, 1.7) * far * if q.owner >= 0 { 0.25 + 0.4 * self.worth[q.owner as usize] } else { 0.14 + 0.05 * q.t.min(5.0) }
    }
    /// Value of looking each way from a point, and the height the eye is drawn to.
    fn outlook(&self, p: &Pano) -> (Vec<f32>, Vec<f32>) {
        let one: Vec<(f32, f32)> = p.iter().map(|c| { let (mut v, mut e, mut w) = (0.0, 0.0, 0.0); for (i, q) in c.iter().enumerate() { let x = self.worth_of(q); v += x * [0.15, 1.0, 1.2, 1.2, 1.0, 0.6][i]; let k = x.max(0.0) + 0.05; e += k * EL[i]; w += k; } (v / 5.15, e / w) }).collect();
        let r = 7i32; let (mut v, mut t) = (vec![], vec![]); for a in 0..AZ as i32 { let (mut x, mut e, mut w) = (0.0, 0.0, 0.0); for j in -r..=r { let k = (j as f32 / r as f32 * 1.25).cos(); let q = one[(a + j).rem_euclid(AZ as i32) as usize]; x += k * q.0; e += k * q.1; w += k; } v.push(x / w); t.push((e / w * 0.8).clamp(-15.0, 2.0) * D); } (v, t)
    }
    /// How far the view goes each way, 0 to 1: the way to look in a passage. A window counts as far.
    fn far(&self, p: &Pano) -> Vec<f32> { (0..AZ as i32).map(|a| { let (mut x, mut w) = (0.0, 0.0); for j in -3i32..=3 { let k = 1.0 - 0.2 * j.abs() as f32; for e in 2..=4 { let q = &p[(a + j).rem_euclid(AZ as i32) as usize][e]; x += k * if q.glass || q.sky { 1.0 } else { near01(q.t, 1.0, 8.0) }; w += k; } } x / w }).collect() }
    fn passage(&self, room: usize) -> bool { matches!(self.h.rooms[room].kind.as_str(), "hall" | "closet") }
    /// Pieces that a picture of the room has to show, each with its weight and points spread over it.
    fn pieces(&self, room: usize) -> Vec<(usize, f32, Vec<Vec3>)> {
        let kind = self.h.rooms[room].kind.as_str(); let mut out = vec![]; for (i, it) in self.h.items.iter().enumerate() { if it.room != room as i32 { continue; } let w = must(kind, &it.m); if w == 0.0 { continue; }
            let all: Vec<Vec3> = self.s.owner.iter().zip(&self.s.tris).filter(|(o, _)| **o == i as i32).flat_map(|(_, t)| [t[0], t[1], t[2], (t[0] + t[1] + t[2]) / 3.0]).collect(); if all.is_empty() { continue; } let all: Vec<Vec3> = all.iter().copied().step_by(all.len().div_ceil(500)).collect();
            let mut pts = vec![all[0]]; let mut d: Vec<f32> = all.iter().map(|p| p.distance_squared(all[0])).collect(); while pts.len() < 26 { let (k, m) = d.iter().enumerate().max_by(|a, b| a.1.total_cmp(b.1)).map(|(k, m)| (k, *m)).unwrap(); if m < 0.0016 { break; } pts.push(all[k]); for (d, p) in d.iter_mut().zip(&all) { *d = d.min(p.distance_squared(all[k])); } } out.push((i, w, pts)); } out
    }
    /// Which points of a piece can be seen from here, as seen from the eye. Doors nearby stand open, to the side that hides less, as `doors` will have them.
    fn clear_points(&self, eye: Vec3, item: usize, pts: &[Vec3]) -> Vec<Vec3> {
        let cut = |a: Vec3, b: Vec3, c: Vec3, d: Vec3| { let o = |p: Vec3, q: Vec3, r: Vec3| (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x); o(a, b, c) * o(a, b, d) < 0.0 && o(c, d, a) * o(c, d, b) < 0.0 };
        let mut pts: Vec<Vec3> = pts.iter().copied().filter(|&p| { let v = p - eye; let l = v.length(); if l < 0.05 { return false; } let q = self.s.look(eye, v / l, l + 0.02); q.owner == item as i32 || q.t > l - 0.06 }).collect();
        for l in self.leaves.iter().filter(|l| l.hinge.distance(eye) < 1.7) { let ways = l.ways(); let free = |w: f32| -> Vec<Vec3> { let e = l.hinge + glam::Quat::from_rotation_y(l.turn * w) * (l.edge - l.hinge); pts.iter().copied().filter(|&p| !cut(eye, p, l.hinge, e)).collect() }; let best = ways.iter().filter(|w| w.abs() <= 1.0 && l.gap(eye, **w) > 0.25).map(|&w| free(w)).max_by_key(|v| v.len()).unwrap_or_else(|| free(ways[0])); pts = best; }
        pts.into_iter().map(|p| p - eye).collect()
    }
    /// How much of each piece a picture shows, 0 to 1.
    pub fn shown(&self, room: usize, p: &Pose) -> Vec<(String, f32, f32)> { self.pieces(room).iter().map(|(i, w, pts)| { let v = self.clear_points(p.p, *i, pts); (self.h.items[*i].m.clone(), *w, v.iter().filter(|v| framed(**v, p.yaw, p.pitch, p.fov)).count() as f32 / pts.len() as f32) }).collect() }
    /// One or two places that show a room best: much of it, its main pieces, light from a window, nothing in front of the lens.
    fn best_spots(&self, room: usize) -> Vec<Spot> {
        let r = &self.h.rooms[room]; let (w, l) = (r.hi[0] - r.lo[0], r.hi[2] - r.lo[2]); let area = w * l;
        if r.outdoor { let mut c: Vec<u32> = (0..self.m.len() as u32).filter(|&i| { let p = self.m.at(i); self.m.ok[i as usize] && self.m.clear[i as usize] > 0.26 && p.x > r.lo[0] && p.x < r.hi[0] && p.z > r.lo[2] && p.z < r.hi[2] && (p.y - r.lo[1]).abs() < 0.3 }).collect(); let step = c.len().div_ceil(70).max(1); c = c.into_iter().step_by(step).collect(); if c.is_empty() { return vec![]; } return self.pick(room, c, false); }
        let mut c = self.m.spots(room, 0.25, 0.24); if c.len() < 6 { c = self.m.spots(room, 0.10, 0.17); } if c.is_empty() { c = self.m.spots(room, 0.05, super::map::SLIM); }
        let small = c.is_empty() || area < 1.8; if small { let e = 1.1; c.extend((0..self.m.len() as u32).step_by(7).filter(|&i| { let p = self.m.at(i); self.m.ok[i as usize] && self.m.clear[i as usize] > 0.2 && self.m.room[i as usize] >= 0 && p.x > r.lo[0] - e && p.x < r.hi[0] + e && p.z > r.lo[2] - e && p.z < r.hi[2] + e && (p.y - r.lo[1]).abs() < 0.3 })); }
        // the doorway and a step back from it, for rooms too small to stand off from things
        if !small && area < 9.0 && !self.passage(room) { let e = 1.25; let ring: Vec<u32> = (0..self.m.len() as u32).filter(|&i| { let p = self.m.at(i); let (dx, dz) = ((r.lo[0] - p.x).max(p.x - r.hi[0]), (r.lo[2] - p.z).max(p.z - r.hi[2])); let d = dx.max(dz); self.m.ok[i as usize] && self.m.clear[i as usize] > 0.2 && d > -0.05 && d < e && (p.y - r.lo[1]).abs() < 0.3 && indoors(&self.h, p + Vec3::Y * EYE, 0.0) }).collect(); let step = ring.len().div_ceil(50).max(1); let n = c.len().div_ceil(70).max(1); c = c.into_iter().step_by(n).chain(ring.into_iter().step_by(step)).collect(); }
        self.pick(room, c, small)
    }
    fn pick(&self, room: usize, c: Vec<u32>, small: bool) -> Vec<Spot> {
        let r = &self.h.rooms[room]; let area = (r.hi[0] - r.lo[0]) * (r.hi[2] - r.lo[2]); let mid = Vec3::new((r.lo[0] + r.hi[0]) / 2.0, r.lo[1], (r.lo[2] + r.hi[2]) / 2.0);
        let mut seen: Vec<(u32, Pano)> = vec![]; let step = if small || r.outdoor { c.len().div_ceil(70).max(1) } else { c.len().div_ceil(130).max(1) }; for &i in c.iter().step_by(step) { seen.push((i, self.pano(self.m.at(i) + Vec3::Y * EYE))); }
        let pieces = if r.outdoor { vec![] } else { self.pieces(room) }; let all: f32 = pieces.iter().map(|p| p.1).sum::<f32>().max(0.1); let mut had = vec![0f32; pieces.len()];
        let views: Vec<Vec<Vec<Vec3>>> = seen.iter().map(|s| { let eye = self.m.at(s.0) + Vec3::Y * EYE; pieces.iter().map(|(i, _, pts)| self.clear_points(eye, *i, pts)).collect() }).collect(); let tilts: &[f32] = if area < 9.0 && !pieces.is_empty() { &[0.0, -4.0, -7.0] } else { &[0.0] };
        let long: Vec<Vec<f32>> = if self.passage(room) { seen.iter().map(|s| self.far(&s.1)).collect() } else { vec![] }; let mut got = vec![0f32; self.h.items.len()]; let mut out: Vec<Spot> = vec![]; let inside = |p: Vec3| p.x > r.lo[0] - 0.12 && p.x < r.hi[0] + 0.12 && p.z > r.lo[2] - 0.12 && p.z < r.hi[2] + 0.12;
        // nobody looks at a bathroom from inside the shower
        let wet: Vec<(Vec3, Vec3)> = pieces.iter().filter(|(i, _, _)| self.h.items[*i].m.starts_with("shower_")).map(|(_, _, pts)| (pts.iter().copied().fold(Vec3::MAX, Vec3::min), pts.iter().copied().fold(Vec3::MIN, Vec3::max))).collect();
        for round in 0..2 { let mut best: Option<Spot> = None; let mut kept = vec![]; let mut show = vec![];
            for (n, (node, pano)) in seen.iter().enumerate() { let p = self.m.at(*node); let eye = p + Vec3::Y * EYE; if round == 1 && out[0].node != *node && p.distance(self.m.at(out[0].node)) < 1.3 { continue; } let edge = 0.5 * (0.35 - self.m.clear[*node as usize]).max(0.0) * 4.0 + if small { 0.0 } else { let d = (p.x - r.lo[0]).min(r.hi[0] - p.x).min(p.z - r.lo[2]).min(r.hi[2] - p.z); if pieces.is_empty() { (0.3 - d).max(0.0) * 6.0 } else { (-d).max(0.0) * 0.3 } } + if self.leaves.iter().any(|l| l.gap(eye, l.stand(eye)) < 0.4) { 2.0 } else { 0.0 } + if wet.iter().any(|(a, b)| p.x > a.x && p.x < b.x && p.z > a.z && p.z < b.z) { 3.0 } else { 0.0 };
                for y in 0..AZ / 2 { let a = y as i32 * 2; let mut hits: Vec<(i32, f32)> = vec![]; let (mut depth, mut win, mut close, mut sum) = (0.0, 0.0, 0.0, 0.0);
                    for j in -7i32..=7 { let az = (a + j).rem_euclid(AZ as i32) as usize; let k = 1.0 - 0.5 * (j as f32 / 7.0).abs(); for (e, q) in pano[az].iter().enumerate() { let k = k * [0.15, 1.0, 1.0, 1.0, 1.0, 0.8][e]; sum += k; if q.t < 0.75 { close += k * (1.0 - q.t / 0.75).sqrt(); continue; } let end = eye + forward(az as f32 / AZ as f32 * TAU, EL[e] * D) * q.t.min(30.0); if q.glass { win += k; } if !q.glass && inside(end) { depth += k * q.t.min(5.0); }
                        if q.owner >= 0 { let it = &self.h.items[q.owner as usize]; let k = if it.room == room as i32 { k } else { 0.2 * k }; match hits.iter_mut().find(|h| h.0 == q.owner) { Some(h) => h.1 += k, None => hits.push((q.owner, k)) } } } }
                    let mut score = 1.1 * depth / sum + 2.4 * (win / sum).min(0.4) - 7.0 * close / sum - edge; for &(i, k) in &hits { let full = self.worth[i as usize] * (1.0 - (-k / 3.0).exp()); score += (full - got[i as usize] * 0.95).max(0.0) * if round == 0 { 1.0 } else { 1.0 }; }
                    if let Some(l) = long.get(n) { score = 0.4 * score + 3.0 * l[a as usize]; }
                    if small { let q = Vec3::new(mid.x - p.x, 0.0, mid.z - p.z); let off = wrap(angles(q).0 - a as f32 / AZ as f32 * TAU).abs(); score += 3.0 * off.cos() - 0.5 * q.length(); }
                    // the pieces that make the room what it is count most, and whole ones more than halves
                    let yaw = a as f32 / AZ as f32 * TAU; let base = if pieces.is_empty() { score } else { 0.5 * score }; for &tilt in tilts { let part: Vec<f32> = pieces.iter().zip(&views[n]).map(|((_, _, pts), v)| (v.iter().filter(|v| framed(**v, yaw, tilt * D, IN_FOV)).count() as f32 / pts.len() as f32).powf(1.5)).collect(); let gain: f32 = part.iter().zip(&had).zip(&pieces).map(|((f, h), p)| p.1 * (f - h).max(0.0)).sum::<f32>() / all; let score = base + 7.0 * gain + 0.11 * tilt;
                        if best.is_none_or(|b| score > b.score) { best = Some(Spot { room, node: *node, yaw, pitch: tilt * D, fov: IN_FOV, score, hold: 0.0 }); kept = hits.clone(); show = part; } } } }
            let Some(mut b) = best else { break }; if round == 1 && (b.score < 1.7 || b.score < 0.42 * out[0].score) { break; } for (h, f) in had.iter_mut().zip(&show) { *h = h.max(*f); } for (i, k) in kept { got[i as usize] = got[i as usize].max(self.worth[i as usize] * (1.0 - (-k / 3.0).exp())); }
            let pano = &seen.iter().find(|s| s.0 == b.node).unwrap().1; // level, so that walls and window frames stand upright; only where one cannot step back far enough to see the floor a little down
            if pieces.is_empty() { b.pitch = if area < 5.0 { self.outlook(pano).1[(b.yaw / TAU * AZ as f32).round() as usize % AZ].clamp(-4.0 * D, 0.0) } else { 0.0 }; } out.push(b); if area < 7.0 || small || r.outdoor { break; } }
        // the author's own viewpoints come first
        let own: Vec<Spot> = self.h.design.tour.inside.iter().filter(|t| t.room.as_deref() == Some(&r.id)).filter_map(|t| { let f = Vec3::new(t.eye[0], r.lo[1], t.eye[2]); let node = self.m.find(f, 0.6, 0.2)?; let q = Pose::look(f + Vec3::Y * EYE, Vec3::new(t.look[0], r.lo[1] + t.look[1], t.look[2]), 0.0); Some(Spot { room, node, yaw: q.yaw, pitch: q.pitch.clamp(-0.4, 0.3), fov: t.fov.unwrap_or(IN_FOV), score: 99.0, hold: t.hold }) }).collect();
        if own.is_empty() { out } else { own }
    }
    pub fn hero(&self) -> Pose { if let Some((e, l, f)) = self.view { return Pose::look(e, l, f); } match &self.h.design.hero { Some(q) => Pose::look(q.eye.into(), q.look.into(), q.fov.unwrap_or(OUT_FOV)), None => { let c = (self.h.lo + self.h.hi) * 0.5; let r = (self.h.hi - self.h.lo).length() * 0.5; Pose::look(c + Vec3::new(r * 0.75 + 4.0, 2.4 - c.y, r * 0.75 + 5.5), Vec3::new(c.x, 1.6, c.z), OUT_FOV) } } }
    fn hero_look(&self) -> Vec3 { if let Some(v) = self.view { return v.1; } self.h.design.hero.as_ref().map_or_else(|| { let c = (self.h.lo + self.h.hi) * 0.5; Vec3::new(c.x, 1.6, c.z) }, |q| q.look.into()) }

    /// The walk from a gate out to the open: places to stand from the gate outwards, towards the side that is quickest to reach from `eye`.
    fn walk_out(&self, gate: &Gate, eye: Vec3) -> Vec<Vec3> {
        let f = self.m.flow(gate.out, &[]); let (lo, hi) = (self.h.lo - 3.6, self.h.hi + 3.6); let mut best = (f32::MAX, None);
        for i in 0..240 { let t = i as f32 / 60.0; let (x, z) = match i / 60 { 0 => (lo.x + (hi.x - lo.x) * t.fract(), lo.z), 1 => (hi.x, lo.z + (hi.z - lo.z) * t.fract()), 2 => (hi.x - (hi.x - lo.x) * t.fract(), hi.z), _ => (lo.x, hi.z - (hi.z - lo.z) * t.fract()) }; let Some(k) = self.m.under(Vec3::new(x, 0.0, z)) else { continue }; let d = f.dist[k as usize]; if d == f32::MAX { continue; } let p = self.m.at(k); let c = d + 0.3 * (p.x - eye.x).hypot(p.z - eye.z) + if self.g.at(p.x, p.z) > 0.4 || self.g.at(p.x, p.z) < -0.4 { 6.0 } else { 0.0 }; if c < best.0 { best = (c, Some(k)); } }
        best.1.map_or(vec![self.m.at(gate.out)], |k| self.m.way(&f, k))
    }
    /// The order of the rooms: the shortest walk from the front door through all of them to a way out, living spaces a little earlier.
    fn order(&self, start: u32, rooms: &[usize], single: bool) -> (Vec<Spot>, Option<usize>, Vec<Flow>) {
        let mut all: Vec<Spot> = vec![]; let mut of: Vec<Vec<usize>> = vec![]; for &r in rooms { let mut v = vec![]; for s in &self.spots[r] { v.push(all.len()); all.push(*s); } of.push(v); }
        let ends: Vec<(usize, u32, f32)> = self.gates.iter().enumerate().map(|(i, g)| (i, g.inn, if g.entry { 4.0 } else { 0.0 } + if g.slider { 0.0 } else { 2.0 } + if g.deck { 0.0 } else { 1.5 } + if self.m.at(g.inn).y > 2.0 { 60.0 } else { 0.0 })).collect();
        let mut goals: Vec<u32> = all.iter().map(|s| s.node).collect(); goals.extend(ends.iter().map(|e| e.1)); let mut flows = vec![self.m.flow(start, &goals)]; for s in &all { flows.push(self.m.flow(s.node, &goals)); }
        // the front door still stands open behind a visitor: ways that lead through its leaf come later
        let leaf = self.leaves.iter().copied().filter(|l| { let c = (l.hinge + l.edge) * 0.5; let g = self.m.at(start); (c.x - g.x).hypot(c.z - g.z) < 1.4 && (c.y - g.y).abs() < 1.4 }).collect::<Vec<_>>();
        let jam: Vec<f32> = all.iter().map(|s| { let w = self.m.way(&flows[0], s.node); if w.iter().take(50).any(|p| leaf.iter().any(|l| l.gap(*p + Vec3::Y * 1.0, 1.0) < 0.2)) { 7.0 } else { 0.0 } }).collect();
        let far = |f: usize, n: u32| { let d = flows[f].dist[n as usize]; if d == f32::MAX { 500.0 } else { d } }; let k = rooms.len();
        // a room is entered at one of its viewpoints and left at the other: state = (set of rooms seen, spot left from)
        let early = |r: usize| match self.h.rooms[rooms[r]].kind.as_str() { "entry" => 1.2, "living" => 0.9, "kitchen" | "dining" => 0.6, "closet" | "utility" | "laundry" => -0.4, _ => 0.0 };
        let inner = |a: usize, b: usize| { if a == b { return 0.0; } let r = of.iter().find(|v| v.contains(&a)).unwrap(); let (i, j) = (r.iter().position(|x| *x == a).unwrap(), r.iter().position(|x| *x == b).unwrap()); if i < j { (i..j).map(|q| far(r[q] + 1, all[r[q + 1]].node)).sum() } else { (j..i).map(|q| far(r[q + 1] + 1, all[r[q]].node)).sum::<f32>() } };
        // a second viewpoint of its own accord is not worth a long way round
        let legs = |r: usize| -> Vec<(usize, usize)> { let v = &of[r]; let (a, z) = match v.len() { 0 => return vec![], 1 => return vec![(v[0], v[0])], n => (v[0], v[n - 1]) }; if (single || inner(a, z) > 5.5) && all[a].score < 90.0 { vec![(a, a)] } else { vec![(a, z), (z, a)] } };
        let seq: Vec<(usize, usize)>;
        if k <= 13 { let n = all.len(); let mut best = vec![f32::MAX; (1 << k) * n]; let mut from = vec![(u32::MAX, 0u32); (1 << k) * n];
            for r in 0..k { for (a, b) in legs(r) { best[(1 << r) * n + b] = far(0, all[a].node) + jam[a] + inner(a, b); from[(1 << r) * n + b] = (u32::MAX, a as u32); } }
            for set in 1..1usize << k { for b in 0..n { let c = best[set * n + b]; if c == f32::MAX { continue; } let pos = set.count_ones() as f32; for r in 0..k { if set >> r & 1 == 1 { continue; } for (a, e) in legs(r) { let t = c + far(b + 1, all[a].node) + inner(a, e) + early(r) * pos; let i = (set | 1 << r) * n + e; if t < best[i] { best[i] = t; from[i] = (b as u32, a as u32); } } } } }
            let full = (1usize << k) - 1; let last = (0..n).filter(|&b| best[full * n + b] < f32::MAX).min_by(|&a, &b| { let e = |x: usize| best[full * n + x] + ends.iter().map(|g| far(x + 1, g.1) + g.2).fold(500.0, f32::min); e(a).total_cmp(&e(b)) }); let mut v = vec![]; let mut set = full; let mut b = last; while let Some(e) = b { let (p, a) = from[set * n + e]; v.push((a as usize, e)); let r = of.iter().position(|v| v.contains(&e)).unwrap(); set &= !(1 << r); b = (p != u32::MAX).then_some(p as usize); } v.reverse(); seq = v; }
        else { let mut left: Vec<usize> = (0..k).collect(); let mut at = 0; let mut v = vec![]; while !left.is_empty() { let (i, a, e, _) = left.iter().enumerate().flat_map(|(i, &r)| legs(r).into_iter().map(move |(a, e)| (i, a, e, r))).min_by(|x, y| (far(at, all[x.1].node) - early(x.3) * 2.0).total_cmp(&(far(at, all[y.1].node) - early(y.3) * 2.0))).unwrap(); left.remove(i); v.push((a, e)); at = e + 1; } seq = v; }
        let mut out = vec![]; for (a, e) in &seq { let r = of.iter().find(|v| v.contains(a)).unwrap(); if a == e { out.push(*a); } else if a < e { out.extend(r.iter().copied()); } else { out.extend(r.iter().rev().copied()); } }
        let last = out.last().map_or(0, |i| i + 1); let exit = ends.iter().filter(|g| flows[last].dist[g.1 as usize] < f32::MAX).min_by(|a, b| (far(last, a.1) + a.2).total_cmp(&(far(last, b.1) + b.2))).map(|g| g.0); let mut fl: Vec<Option<Flow>> = flows.into_iter().map(Some).collect(); let mut fs = vec![fl[0].take().unwrap()]; for &i in &out { fs.push(fl[i + 1].take().unwrap()); }
        (out.iter().map(|&i| all[i]).collect(), exit, fs)
    }

    /// Where a flight from a far hero view (across a creek) joins the arc round the house: straight ahead, ten metres off. A near one is on the arc already.
    fn join(&self, from: Vec3) -> Vec3 {
        let (mut lo, mut hi) = (Vec3::MAX, Vec3::MIN); for c in &self.h.design.containers { lo = lo.min(Vec3::new(c.x, c.y, c.z)); hi = hi.max(Vec3::new(c.x1(), c.y + H, c.z1())); } let q = Vec3::new(from.x.clamp(lo.x, hi.x), from.y, from.z.clamp(lo.z, hi.z)); let d = q.distance(from); if d < 14.0 { return from; }
        let mid = (lo + hi) * 0.5; let to = Vec3::new(mid.x - from.x, 0.0, mid.z - from.z).normalize_or(Vec3::NEG_Z); let mut p = from; let off = |p: Vec3| Vec3::new(p.x.clamp(lo.x, hi.x) - p.x, 0.0, p.z.clamp(lo.z, hi.z) - p.z).length(); while off(p) > 10.0 && p.distance(from) < 60.0 { p += to * 0.25; } p.y = from.y.max(2.4).max(self.g.at(p.x, p.z) + 1.6); p
    }
    /// The drone's arc: from the hero view along an oval round the house, past the sides with most glass, ending in front of the door.
    fn arc(&self, from: Vec3, gate: &Gate, side: Vec3) -> Vec<Vec3> {
        let d = &self.h.design; let (mut lo, mut hi) = (Vec3::MAX, Vec3::MIN); for c in &d.containers { lo = lo.min(Vec3::new(c.x, c.y, c.z)); hi = hi.max(Vec3::new(c.x1(), c.y + H, c.z1())); } let c = (lo + hi) * 0.5; let e = (hi - lo) * 0.5;
        // the oval through the hero point: half axes e + r
        let rel = from - c; let mut r = 7.0; for _ in 0..40 { let q = (rel.x / (e.x + r)).hypot(rel.z / (e.z + r)); r = ((e.x + r).min(e.z + r) * q - e.x.min(e.z)).clamp(2.0, 40.0); } let t0 = (rel.x / (e.x + r)).atan2(rel.z / (e.z + r));
        let at = |t: f32, k: f32| c + Vec3::new((e.x + r * k) * t.sin(), 0.0, (e.z + r * k) * t.cos());
        let good = |t: f32| { let p = at(t, 1.0); 1.0 + self.h.panes.iter().map(|q| { let (a, b) = (Vec3::from(q.a), Vec3::from(q.b)); let m = (a + b) * 0.5; let area = (b.x - a.x).abs().max((b.z - a.z).abs()) * (b.y - a.y).abs(); area * Vec3::from(q.n).dot((p - m).normalize()).max(0.0) }).sum::<f32>() * 0.35 };
        let tg = { let q = side - c; (q.x / (e.x + r)).atan2(q.z / (e.z + r)) }; let near = wrap(tg - t0); let near = if near.abs() < 0.02 { 0.02 } else { near }; let mut best = (f32::MIN, near);
        for sweep in [near, near + near.signum() * 25.0 * D, near + near.signum() * 50.0 * D, near + near.signum() * 75.0 * D, near - near.signum() * TAU] { let len = sweep.abs() * (e.x.min(e.z) + r + 1.0); if len > 48.0 { continue; } let mean = (0..=16).map(|i| good(t0 + sweep * i as f32 / 16.0)).sum::<f32>() / 17.0; let back = (sweep - near).abs().min(TAU - 0.01) * 2.0; let v = mean * near01(len, 2.0, 16.0) - 0.05 * (len - 26.0).max(0.0) - 0.1 * back; if v > best.0 { best = (v, sweep); } }
        let sweep = best.1; let n = ((sweep.abs() * (r + 4.0)) / 1.2).ceil().max(3.0) as usize; let tall = (hi.y - 0.45) / H; let peak = (1.3 + 1.7 * tall).max(from.y * 0.9); let end_y = gate.mid.y + 2.0;
        // choose distance and height at every step so that trees and roofs stay clear, smoothly
        let ks = [1.0f32, 0.88, 0.76, 0.64, 1.12, 1.25]; let ys = [0.0f32, 0.7, 1.5, -0.7, 2.6]; let opt: Vec<(f32, f32)> = ks.iter().flat_map(|&k| ys.iter().map(move |&y| (k, y))).collect(); let point = |i: usize, o: (f32, f32)| { let u = i as f32 / n as f32; let base = if u < 0.45 { from.y + (peak - from.y) * smooth01(u / 0.45) } else { peak + (end_y - peak) * smooth01((u - 0.45) / 0.55) }; let mut p = at(t0 + sweep * u, o.0 * (1.0 - 0.22 * smooth01(u))); p.y = (base + o.1).max(self.g.at(p.x, p.z) + 1.2); p };
        let hidden = |p: Vec3| { let a = c - p; let l = a.x.hypot(a.z); let u = Vec3::new(a.x / l, 0.0, a.z / l); self.s.posts.iter().filter(|q| { let w = Vec3::new(q.x - p.x, 0.0, q.z - p.z); let t = w.dot(u); t > 0.0 && t < l - 2.0 && (w - u * t).length() < q.r + 0.25 && q.h > 1.2 }).count() as f32 };
        let m = opt.len(); let mut cost = vec![vec![f32::MAX; m]; n + 1]; let mut prev = vec![vec![0usize; m]; n + 1]; cost[0][0] = 0.0;
        for i in 1..=n { for (j, &o) in opt.iter().enumerate() { let p = point(i, o); let own = 0.5 * (o.0 - 1.0).abs() * 2.0 + 0.12 * o.1.abs() + if self.s.near(p, 0.8, true).is_some() || indoors(&self.h, p, 0.8) { 60.0 } else { 0.0 } + 0.8 * hidden(p); for (q, &w) in opt.iter().enumerate() { if cost[i - 1][q] == f32::MAX { continue; } let mut t = cost[i - 1][q] + own + 60.0 * (o.0 - w.0).powi(2) + 1.2 * (o.1 - w.1).powi(2); if t < cost[i][j] && !self.s.open_way(point(i - 1, w), p, 0.35) { t += 40.0; } if t < cost[i][j] { cost[i][j] = t; prev[i][j] = q; } } } }
        let mut j = (0..m).min_by(|&a, &b| cost[n][a].total_cmp(&cost[n][b])).unwrap(); let mut v = vec![]; for i in (0..=n).rev() { v.push(if i == 0 { from } else { point(i, opt[j]) }); j = prev[i][j]; } v.reverse(); v
    }

    /// Where to look along a walk: a second dynamic programme over directions, weighing what there is to see against turning and looking away from where one goes.
    /// `keep`: directions to hold at some points (index, yaw, pitch). Returns yaw (unwrapped) and pitch for every point.
    fn gaze(&self, pts: &[Pt], keep: &[(usize, f32, f32)], first: f32, last: Option<f32>) -> Vec<(f32, f32)> {
        // a viewpoint's direction holds for 42 cm to either side, less when the next viewpoint is near: then one turns on the spot
        let reach: Vec<f32> = keep.iter().enumerate().map(|(i, h)| keep.iter().enumerate().filter(|(j, o)| *j != i && o.0 != h.0).map(|(_, o)| (o.0 as f32 - h.0 as f32).abs() * 0.05 * 0.45).fold(0.42, f32::min).max(0.05)).collect();
        let mut idx: Vec<usize> = (0..pts.len()).step_by(5).chain([pts.len() - 1]).chain(keep.iter().map(|h| h.0)).chain(keep.iter().zip(&reach).filter(|(_, r)| **r < 0.4).flat_map(|(h, _)| (h.0.saturating_sub(6)..=h.0 + 6).filter(|i| *i < pts.len()))).collect(); idx.sort(); idx.dedup(); let n = idx.len(); let q = AZ; let mut own = vec![vec![0f32; q]; n]; let mut tilt = vec![vec![0f32; q]; n]; let mut dts = vec![0.25f32; n];
        for (k, &i) in idx.iter().enumerate() { let p = pts[i].p; let pano = self.pano(p); let (mut v, _) = self.outlook(&pano); if self.m.find(Vec3::new(p.x, pts[i].y, p.z), 0.4, 0.0).map(|c| self.m.room[c as usize]).is_some_and(|r| r >= 0 && self.passage(r as usize)) { for (v, f) in v.iter_mut().zip(self.far(&pano)) { *v = 0.3 * *v + 0.6 * f; } } let ahead = pts[(i + 26).min(pts.len() - 1)].p; let mut dir = ahead - p; if dir.length() < 0.5 && i + 26 >= pts.len() { dir = p - pts[i.saturating_sub(20)].p; } let slope = (dir.y / dir.x.hypot(dir.z).max(0.3)).clamp(-0.9, 0.9); let go = angles(dir).0; let tight = 1.0 - near01(self.m.room_for(Vec3::new(p.x, pts[i].y, p.z)).map_or(0.9, |r| r.0), 0.36, 0.5); let hold = keep.iter().map(|h| (1.0 - (h.0 as f32 - i as f32).abs() * 0.05 / 0.55).max(0.0)).fold(0.0, f32::max); let step = (idx[(k + 1).min(n - 1)] - idx[k.saturating_sub(1)]) as f32 * 0.025; let dt = step.max(0.025) / (0.8 - 0.5 * hold); dts[k] = dt;
            for a in 0..q { let yaw = a as f32 / q as f32 * TAU; let off = wrap(yaw - go).abs(); let away = near01(off, 0.5, PI).powf(1.3); own[k][a] = dt * (-3.0 * v[a] + (1.1 + 2.2 * tight) * away * (1.0 - 0.75 * hold)); tilt[k][a] = slope.atan() * 0.55 * (1.0 - near01(off, 0.6, 2.2) * 2.0); } }
        for (h, reach) in keep.iter().zip(&reach) { for (k, &i) in idx.iter().enumerate() { let near = (h.0 as f32 - i as f32).abs() * 0.05; if near < *reach { let w = 1.0 - near / reach; for a in 0..q { let off = wrap(a as f32 / q as f32 * TAU - h.1) / (22.0 * D); own[k][a] += (dts[k] * 2.2 * w + if i == h.0 { 4.0 } else { 0.0 }) * (off * off).min(20.0); tilt[k][a] += (h.2 - tilt[k][a]) * smooth01(w * 1.5); } } } }
        let bin = |y: f32| (y.rem_euclid(TAU) / TAU * q as f32).round() as usize % q; let step = TAU / q as f32; let mut cost = vec![vec![f32::MAX; q]; n]; let mut prev = vec![vec![0i32; q]; n]; cost[0][bin(first)] = 0.0;
        let spin: Vec<bool> = idx.iter().map(|&i| keep.iter().zip(&reach).any(|(h, r)| *r < 0.4 && (h.0 as f32 - i as f32).abs() * 0.05 < r / 0.45 + 0.1)).collect(); // where one may turn on the spot
        for k in 1..n { let dt = (dts[k] + dts[k - 1]) * 0.5; let most = if spin[k] { 30 } else { 7i32 }; for a in 0..q { for d in -most..=most { let f = (a as i32 - d).rem_euclid(q as i32) as usize; if cost[k - 1][f] == f32::MAX { continue; } let turn = d as f32 * step; let t = cost[k - 1][f] + own[k][a] + 1.5 * turn * turn / if spin[k] { dt.max(turn.abs() / 0.55) } else { dt }; if t < cost[k][a] { cost[k][a] = t; prev[k][a] = d; } } } }
        let mut a = match last { Some(y) => (0..q).min_by(|&i, &j| { let c = |i: usize| cost[n - 1][i] + 3.0 * wrap(i as f32 * step - y).powi(2); c(i).total_cmp(&c(j)) }).unwrap(), None => (0..q).min_by(|&i, &j| cost[n - 1][i].total_cmp(&cost[n - 1][j])).unwrap() }; let mut ys = vec![(0i32, 0f32); n]; for k in (0..n).rev() { ys[k] = (prev[k][a], tilt[k][a]); a = (a as i32 - prev[k][a]).rem_euclid(q as i32) as usize; }
        let mut yaw = first; let mut at = vec![]; for (k, y) in ys.iter().enumerate() { if k > 0 { yaw += y.0 as f32 * step; } at.push((yaw, y.1.clamp(-24.0 * D, 14.0 * D))); }
        let mut out = vec![(0.0, 0.0); pts.len()]; for k in 0..n - 1 { let (i, j) = (idx[k], idx[k + 1]); for (z, o) in out[i..=j].iter_mut().enumerate() { let t = z as f32 / (j - i) as f32; *o = (at[k].0 + (at[k + 1].0 - at[k].0) * t, at[k].1 + (at[k + 1].1 - at[k].1) * t); } } if n == 1 { out[0] = at[0]; }
        for (h, reach) in keep.iter().zip(&reach) { let have = out[h.0].0; let miss = wrap(h.1 - have).clamp(-0.5, 0.5); let r = ((24.0 * reach / 0.42) as usize).max(1); for i in h.0.saturating_sub(r)..(h.0 + r + 1).min(out.len()) { let w = smooth01(1.0 - (i as f32 - h.0 as f32).abs() / (r as f32 + 0.01)); out[i].0 += miss * w; } } out
    }

    pub fn tour(&self) -> Tour {
        let mut notes = self.check(); if self.eased { notes.push("furniture leaves no way on foot into some room: the camera passes over the low pieces".into()); } let hero = self.hero(); let look = self.hero_look(); let plain = |notes: Vec<String>| { let e = [hero.p.x, hero.p.y, hero.p.z, hero.yaw, hero.pitch, hero.fov, 0.0]; Tour { mv: Move { k: vec![e; 4] }, stops: vec![StopAt { label: "Outside".into(), room: None, time: 0.0 }], doors: vec![], notes, clear: 0.0 } };
        let Some(gate) = self.gates.iter().find(|g| g.entry).cloned() else { notes.push("no way in: the tour stays outside".into()); return plain(notes); };
        let rooms: Vec<usize> = (0..self.h.rooms.len()).filter(|&r| !self.spots[r].is_empty() && self.m.room[gate.out as usize] != r as i16).collect(); if rooms.is_empty() { return plain(notes); }
        // halls and closets are seen on the way through, unless the way does not lead there
        let mut pass: Vec<usize> = rooms.iter().copied().filter(|&r| self.passage(r) && self.spots[r][0].score < 90.0).collect(); let stay = |pass: &[usize]| -> Vec<usize> { rooms.iter().copied().filter(|r| !pass.contains(r)).collect() }; if stay(&pass).is_empty() { pass.clear(); }
        let missed = |t: &Tour, pass: &[usize]| -> Vec<usize> { pass.iter().copied().filter(|&r| self.first_in(&t.mv, r).is_none()).collect() };
        let mut plan = self.order(gate.inn, &stay(&pass), false); for _ in 0..2 { let m = missed(&self.compose(&hero, look, &gate, &plan, 1.0, false, 1.0, &notes), &pass); if m.is_empty() { break; } pass.retain(|r| !m.contains(r)); plan = self.order(gate.inn, &stay(&pass), false); }
        let mut quick = 1.0; let mut thin = false; let mut fast = 1.0f32; let mut best: Option<Tour> = None;
        // too short: slower. Too long: quicker, then one viewpoint a room and shorter halts, then faster outside, where there is room
        for _ in 0..8 { let t = self.compose(&hero, look, &gate, &plan, quick, thin, fast, &notes); let d = t.mv.duration(); if best.as_ref().is_none_or(|b| d < b.mv.duration() || d < 60.0) { best = Some(t); }
            if d < 60.0 { if quick < 0.65 { break; } quick *= (d / 62.0).max(0.7); } else if d <= 150.0 || fast > 1.55 { break; } else if thin && quick >= 1.19 { fast *= 1.17; } else if quick < 1.19 { quick = (quick * (d / 143.0)).clamp(1.0, 1.2); } else { thin = true; plan = self.order(gate.inn, &stay(&pass), true); } } let mut t = best.unwrap(); for r in pass { if let Some(s) = self.first_in(&t.mv, r).map(|s| self.best_in(&t.mv, r, s)) { let q = &self.h.rooms[r]; t.stops.push(StopAt { label: q.name.clone(), room: Some(q.id.clone()), time: s }); } } t.stops.sort_by(|a, b| a.time.total_cmp(&b.time)); t
    }
    /// The moment of a pass through a room, begun at `t0`, that looks farthest.
    fn best_in(&self, m: &Move, room: usize, t0: f32) -> f32 { let r = &self.h.rooms[room]; let (mut best, mut at, mut t) = (-1.0, t0, t0); while t < m.duration() && t < t0 + 9.0 { let v = m.at(t); let p = Vec3::new(v[0], v[1], v[2]); if p.x < r.lo[0] || p.x > r.hi[0] || p.z < r.lo[2] || p.z > r.hi[2] || p.y < r.lo[1] || p.y > r.hi[1] { break; } let f: f32 = (-3..=3).map(|j| { let q = self.s.look(p, forward(v[3] + j as f32 * 8.0 * D, v[4]), 30.0); (if q.glass || q.sky { 1.0 } else { near01(q.t, 1.0, 8.0) }) - if q.t < 0.8 { 0.5 } else { 0.0 } }).sum(); if f > best + 0.05 { best = f; at = t; } t += 0.2; } at }
    /// When a move first is well inside a room.
    fn first_in(&self, m: &Move, room: usize) -> Option<f32> { let r = &self.h.rooms[room]; let g = 0.3f32.min((r.hi[0] - r.lo[0]) * 0.3).min((r.hi[2] - r.lo[2]) * 0.3); let mut t = 0.0; while t < m.duration() { let p = m.eye(t); if p.x > r.lo[0] + g && p.x < r.hi[0] - g && p.z > r.lo[2] + g && p.z < r.hi[2] - g && p.y > r.lo[1] && p.y < r.hi[1] { return Some(t); } t += 0.1; } None }
    fn compose(&self, hero: &Pose, look: Vec3, gate: &Gate, plan: &(Vec<Spot>, Option<usize>, Vec<Flow>), quick: f32, thin: bool, fast: f32, notes: &[String]) -> Tour {
        let (mut spots, exit, flows) = (plan.0.clone(), plan.1, &plan.2); let gone: Vec<usize> = vec![];
        // ---- the way: air, floor, air
        let mut v: Vec<Pt> = vec![]; let steps = self.walk_out(gate, hero.p); let far = steps.iter().position(|p| p.distance(gate.mid) > 5.5).unwrap_or(steps.len() - 1);
        let mut arc = if self.h.design.tour.approach.is_empty() { let j = self.join(hero.p); let mut v = self.arc(j, gate, steps[far]); if j != hero.p { v.insert(0, hero.p); } v } else { std::iter::once(hero.p).chain(self.h.design.tour.approach.iter().map(|s| Vec3::from(s.eye))).collect() }; let eye = |p: Vec3| p + Vec3::Y * EYE;
        // come down to where one would walk up: as near to the door as the air is open
        let land = |from: Vec3, w: &[Vec3]| (0..w.len()).step_by(4).find(|&i| w[i].distance(w[0]) > 2.2 && !indoors(&self.h, eye(w[i]), 0.2) && self.s.open_way(eye(w[i]) + Vec3::Y * 0.1, from, 0.4)).unwrap_or(w.len() - 1);
        while arc.len() > 2 && arc.last().unwrap().distance(eye(steps[0])) < 5.0 { arc.pop(); } let fly = |v: &mut Vec<Pt>, a: Vec3, b: Vec3, pin: f32| { if let Some(r) = air(&self.h, &self.s, &self.g, a, b) { for p in &r[1..r.len() - 1] { v.push(Pt::air(*p, 0.02)); } } v.push(Pt::air(b, pin)); };
        v.push(Pt::air(arc[0], 0.0)); for w in arc.windows(2) { fly(&mut v, w[0], w[1], 0.05); } let end = *arc.last().unwrap(); let k = land(end, &steps); fly(&mut v, end, eye(steps[k]), 0.02); for p in steps[..k].iter().rev() { v.push(Pt::floor(*p)); }
        let n_in = 1000i16; let start = v.len(); let mut walk: Vec<Pt> = vec![]; let mut leg = |f: &Flow, to: u32, tag: i16, pin: f32| { for p in self.m.way(f, to) { walk.push(Pt::floor(p)); } if let Some(l) = walk.last_mut() { l.tag = tag; l.pin = pin; } };
        leg(&self.m.flow(gate.out, &[gate.inn]), gate.inn, -1, 0.0); for (i, s) in spots.iter().enumerate() { let r = &self.h.rooms[s.room]; let p = self.m.at(s.node); let tight = (r.hi[0] - r.lo[0]) * (r.hi[2] - r.lo[2]) < 9.0 || p.x < r.lo[0] || p.x > r.hi[0] || p.z < r.lo[2] || p.z > r.hi[2]; leg(&flows[i], s.node, i as i16, if tight { 2.0 } else { 0.12 }); } let last = flows.last().unwrap(); let gate_out = exit.map(|e| self.gates[e].clone()); if let Some(g) = &gate_out { leg(last, g.inn, -1, 0.0); leg(&self.m.flow(g.inn, &[g.out]), g.out, n_in + 1, 0.0); }
        // a room that one leaves the way one came: go right up to the viewpoint and back
        for i in 0..walk.len() { if walk[i].tag >= 0 && walk[i].tag < n_in { let (a, b) = (walk[i.saturating_sub(16)].p, walk[(i + 17).min(walk.len() - 1)].p); if a.distance(b) < 0.7 { walk[i].pin = 2.0; } } } v.extend(walk); v[start].tag = n_in;
        if let Some(g) = &gate_out { let steps = self.walk_out(g, hero.p); let k = land(hero.p, &steps); for p in &steps[..=k] { v.push(Pt::floor(*p)); } let a = eye(steps[k]); let up = a.lerp(hero.p, 0.5) + Vec3::Y * 0.9; let mut via = vec![]; if self.h.design.tour.finale.is_empty() { let j = self.join(hero.p); if j != hero.p { via.push(j); } else if a.distance(hero.p) > 5.0 && self.s.free(up, 0.8) && !indoors(&self.h, up, 0.6) { via.push(up); } } else { via.extend(self.h.design.tour.finale.iter().map(|s| Vec3::from(s.eye))); } via.push(hero.p); let mut a = a; for q in via { fly(&mut v, a, q, 0.02); a = q; } }
        let raw = spaced(&v, 0.12); let mut v = raw.clone(); band(&mut v, &self.s, &self.m, &self.g, &[], 140);
        // a viewpoint that smoothing would pull out of its room, or far off, stays where it was chosen
        let mut firm = raw; let mut again = false; for (q, w) in firm.iter_mut().zip(&v) { if q.tag >= 0 && q.tag < n_in && q.pin < 1.0 { let r = &self.h.rooms[spots[q.tag as usize].room]; if w.p.distance(w.home) > 0.55 || w.p.x < r.lo[0] + 0.12 || w.p.x > r.hi[0] - 0.12 || w.p.z < r.lo[2] + 0.12 || w.p.z > r.hi[2] - 0.12 { q.pin = 2.0; again = true; } } } if again { v = firm; band(&mut v, &self.s, &self.m, &self.g, &[], 140); }
        let ajar = self.ajar(&v); band(&mut v, &self.s, &self.m, &self.g, &ajar, 160); let mut v = spaced(&v, 0.05); duck(&mut v, &self.s); 
        // where the walk through the house begins and ends: a metre outside the doors (points slide along the band, so by place, not by number)
        let by = |g: &Gate, p: Vec3| { let d = p - g.mid - Vec3::Y * EYE; d.dot(g.n) < 1.0 && d.dot(g.n) > -0.6 && (d - g.n * d.dot(g.n)).length() < 1.3 }; let v0 = v.iter().position(|q| by(gate, q.p)).or_else(|| v.iter().position(|p| p.tag == n_in)).unwrap_or(0); let v1 = gate_out.as_ref().map_or(v.len() - 1, |g| v.iter().rposition(|q| by(g, q.p)).or_else(|| v.iter().position(|p| p.tag == n_in + 1)).unwrap_or(v.len() - 1)).max(v0 + 1);
        // ---- where to look
        let at: Vec<usize> = (0..spots.len()).map(|i| v.iter().position(|p| p.tag == i as i16).unwrap_or(v0)).collect(); let inn = angles(-gate.n).0; let out_yaw = gate_out.as_ref().map(|g| angles(g.n).0); let keep: Vec<(usize, f32, f32)> = spots.iter().zip(&at).enumerate().filter(|(i, _)| !gone.contains(i)).map(|(_, (s, &i))| (i.clamp(v0, v1) - v0, s.yaw, s.pitch)).collect();
        let door = gate.mid + Vec3::Y * (EYE - 0.05); let mid = { let c = (self.h.lo + self.h.hi) * 0.5; Vec3::new(c.x * 0.8 + look.x * 0.2, look.y, c.z * 0.5 + look.z * 0.5) }; let mut b: Vec<Beat> = vec![]; let mut yaw = hero.yaw; let own = &self.h.design.tour.approach; let top = if thin { 3.1 } else { (v0 as f32 * 0.05 / 18.0).clamp(2.4, 3.1) };
        for (i, q) in v[..v0].iter().enumerate() { let u = i as f32 / v0 as f32; let mut aim = look.lerp(mid, smooth01(u / 0.4)); if !own.is_empty() { let w = u * own.len() as f32; let k = (w as usize).min(own.len() - 1); let a: Vec3 = if k == 0 { look } else { own[k - 1].look.into() }; aim = a.lerp(own[k].look.into(), smooth01(w.fract())); } aim = aim.lerp(door, smooth01((u - 0.5) / 0.38)); let (y, p) = angles(aim - q.p); yaw += wrap(y - yaw); let near = (v0 - i) as f32 * 0.05; b.push(Beat { p: q.p, yaw, pitch: p, fov: hero.fov + (OUT_FOV + 4.0 - hero.fov) * smooth01(u / 0.5) + (IN_FOV - OUT_FOV - 4.0) * smooth01(1.0 - near / 3.2), inside: 0.0, v: ((0.9 + near * 0.32 * fast).min(top * fast) * quick).min(3.1 * fast) }); }
        let first = yaw + wrap(inn - yaw); let g = self.gaze(&v[v0..=v1], &keep, first, out_yaw); let stairs = |i: usize| { let (a, c) = (i.saturating_sub(5), (i + 5).min(v.len() - 1)); (v[c].p.y - v[a].p.y).abs() / v[a].p.distance(v[c].p).max(0.05) };
        for i in v0..=v1 { let near = at.iter().enumerate().filter(|(k, _)| !gone.contains(k)).map(|(k, &j)| ((i as f32 - j as f32).abs() * 0.05, k)).min_by(|a, b| a.0.total_cmp(&b.0)).unwrap_or((9.0, 0)); let s = &spots[near.1.min(spots.len() - 1)]; let slow = if s.hold > 0.0 { (0.7 / s.hold).clamp(0.12, 0.6) } else if thin { 0.55 } else { 0.32 }; let mut sp = 0.92; if stairs(i) > 0.25 { sp = 0.6; } sp = slow + (sp - slow) * smooth01((near.0 - 0.1) / 0.8); let c = self.m.room_for(Vec3::new(v[i].p.x, v[i].y, v[i].p.z)).map_or(0.5, |r| r.0); sp *= 0.75 + 0.25 * near01(c, 0.2, 0.4); let e = (i - v0) as f32 * 0.05; let l = (v1 - i) as f32 * 0.05; let gz = g[i - v0]; let fov = IN_FOV + (s.fov - IN_FOV) * smooth01(1.0 - near.0 / 1.5); b.push(Beat { p: v[i].p, yaw: gz.0, pitch: gz.1, fov, inside: smooth01(e / 1.5).min(if gate_out.is_some() { smooth01(l / 1.5) } else { 1.0 }), v: sp * quick }); }
        let tail = v.len() - 1 - v1; let back = gate_out.as_ref().map_or(0.0, |g| angles(g.n).0); let y1 = b.last().unwrap().yaw; let p1 = b.last().unwrap().pitch; let mut home = None; let fin = &self.h.design.tour.finale;
        // stepping out one looks at the land; then the house comes back into view and falls away
        for i in v1 + 1..v.len() { let s = (i - v1) as f32 * 0.05; let l = tail as f32 * 0.05; let w = smooth01((s - 0.5) / (l * 0.3).clamp(1.5, 4.0)); let aim = if fin.is_empty() { mid.lerp(look, smooth01((s / l - 0.4) / 0.5)) } else { let w = s / l * fin.len() as f32; let k = (w as usize).min(fin.len() - 1); let nx: Vec3 = fin.get(k + 1).map_or(look, |f| f.look.into()); Vec3::from(fin[k].look).lerp(nx, smooth01(w.fract())) }; let (ay, ap) = angles(aim - v[i].p); let ap = ap.clamp(-14.0 * D, 10.0 * D); let base = y1 + wrap(back - y1); let target = match home { None => { let q = base + wrap(ay - base); home = Some(q); q } Some(h) => { let q: f32 = h + wrap(ay - h); home = Some(q); q } }; b.push(Beat { p: v[i].p, yaw: y1 + (base - y1) * smooth01(s / 1.5) * (1.0 - w) + (target - y1) * w, pitch: p1 * (1.0 - w) + ap * w, fov: IN_FOV + (hero.fov - IN_FOV) * smooth01((s - 0.5) / (l * 0.6)), inside: 0.0, v: (0.9 + s * fast * if thin { 0.45 } else { 0.3 }).min(2.6 * fast) * quick }); }
        if gate_out.is_some() { let e = b.last_mut().unwrap(); e.p = hero.p; e.yaw += wrap(hero.yaw - e.yaw); e.pitch = hero.pitch; e.fov = hero.fov; }
        let (mut mv, t) = timed(&b, &Limits { turn: if thin { 39.0 } else { 34.0 } * D, tilt: 18.0 * D, accel: 0.55 * fast.sqrt(), bend: 0.7 }); let (clear, _) = repair(&mut mv, &self.s, &self.g, 40);
        // ---- the list of stops
        let nodes: Vec<(usize, u32)> = spots.iter().map(|s| (s.room, s.node)).collect(); let lone = |r: usize| !nodes.iter().any(|n| n.0 == r && n.1 == self.spots[r][0].node); // a chapter stops at the best viewpoint of its room
        let mut stops = vec![StopAt { label: "Outside".into(), room: None, time: 0.0 }]; let mut had = std::collections::HashSet::new(); spots.iter_mut().zip(&at).enumerate().for_each(|(k, (s, &i))| { if !gone.contains(&k) && (s.node == self.spots[s.room][0].node || lone(s.room)) && had.insert(s.room) { let r = &self.h.rooms[s.room]; stops.push(StopAt { label: r.name.clone(), room: Some(r.id.clone()), time: t[i] }); } });
        if gate_out.is_some() { let p = v[v1].p; let name = self.h.rooms.iter().find(|r| r.outdoor && p.x > r.lo[0] - 0.3 && p.x < r.hi[0] + 0.3 && p.z > r.lo[2] - 0.3 && p.z < r.hi[2] + 0.3 && (p.y - EYE - r.lo[1]).abs() < 0.5); stops.push(StopAt { label: name.map_or("Back outside".into(), |r| r.name.clone()), room: name.map(|r| r.id.clone()), time: {
            // where the house is in view again and three metres off
            let from = (v1 + ((0.4 + (tail as f32 * 0.05 * 0.3).clamp(1.5, 4.0)) / 0.05) as usize).min(t.len() - 1); let off = |p: Vec3| self.h.design.containers.iter().map(|c| Vec3::new(p.x.clamp(c.x, c.x1()) - p.x, 0.0, p.z.clamp(c.z, c.z1()) - p.z).length()).fold(99.0, f32::min); t[(from..t.len()).find(|&i| off(v[i].p) > 3.0).unwrap_or((v1 + tail * 6 / 10).max(from).min(t.len() - 1))] } }); }
        let views: Vec<f32> = at.iter().map(|&i| t[i]).chain(stops.iter().skip(1).map(|s| s.time)).collect(); let doors = self.doors(&mv, &ajar, &views); Tour { mv, stops, doors, notes: notes.to_vec(), clear }
    }
    /// Which door leaves stand open along a way, and to which side: normally as built, the other way if the leaf would stand in front of the lens.
    fn ajar(&self, v: &[Pt]) -> Vec<Ajar> {
        let mut out: Vec<Ajar> = vec![]; for l in self.leaves.iter().copied() { let mut at: Vec<(usize, usize)> = vec![]; for i in 1..v.len() { if l.crossed(v[i - 1].p, v[i].p) { let near = |k: usize| Vec3::new(v[k].p.x - l.hinge.x, 0.0, v[k].p.z - l.hinge.z).length() < l.wide() + 0.3; let (mut a, mut b) = (i, i); while a > 0 && near(a - 1) { a -= 1; } while b + 1 < v.len() && near(b + 1) { b += 1; } at.push((a, b)); } }
            if at.is_empty() { continue; } let room = |side: f32| at.iter().flat_map(|&(a, b)| a..=b).map(|k| l.gap(v[k].p, side)).fold(9.0, f32::min) - if l.blocked(&self.s, side) { 0.2 } else { 0.0 }; let ways = l.ways(); let (mut side, mut best) = (ways[0], room(ways[0]).min(0.26)); for q in ways[1..].iter().copied() { let r = room(q).min(0.3) - 0.03; if r > best { best = r; side = q; } } out.extend(at.iter().map(|&(a, b)| Ajar { leaf: l, side, first: a, last: b })); } out
    }
    /// When each hinged door opens for a move and closes behind it: early enough to be out of the way, shut again as soon as nobody is in its sweep.
    pub fn doors(&self, m: &Move, ajar: &[Ajar], views: &[f32]) -> Vec<(usize, f32, f32, f32)> {
        // what one looks at from each viewpoint: a fan of lines, each as far as it goes with all doors open
        let fans: Vec<(f32, Vec3, Vec<Vec3>)> = views.iter().map(|&t| { let v = m.at(t); let p = m.eye(t); (t, p, (-4..=4).map(|j| { let d = forward(v[3] + j as f32 * 9.0 * D, 0.0); p + d * (self.s.look(p, d, 9.0).t.min(9.0) - 0.05) }).collect()) }).collect(); let veil = |l: &Leaf, side: f32, t: f32| -> f32 { let e = l.hinge + glam::Quat::from_rotation_y(l.turn * side) * (l.edge - l.hinge); let l = Leaf { edge: e, ..*l }; fans.iter().filter(|f| f.0 == t).flat_map(|f| f.2.iter().map(move |q| (f.1, *q))).filter(|(a, b)| l.crossed(*a, *b)).count() as f32 / 9.0 };
        let mut out: Vec<(usize, f32, f32, f32)> = vec![]; let end = m.duration(); for l in self.leaves.iter().copied() {
            let clear = |t: f32| { let p = m.eye(t); Vec3::new(p.x - l.hinge.x, 0.0, p.z - l.hinge.z).length() > l.wide() + 0.3 }; let mut own: Vec<(f32, f32)> = vec![]; let mut t = 0.0; let mut a = m.eye(0.0);
            while t < end { let b = m.eye(t + 0.05); if l.crossed(a, b) || (l.gap(b, 0.0) < 0.2 && own.last().is_none_or(|o| t > o.1)) { let mut t0 = t - 1.9; while t0 > 0.0 && t0 > t - 9.0 && !clear(t0) { t0 -= 0.1; } let mut t1 = t + 0.3; while t1 < end && t1 < t + 12.0 && !clear(t1) { t1 += 0.1; } match own.last_mut() { Some(o) if t0 < o.1 + 2.5 => o.1 = t1, _ => own.push((t0.max(0.0), t1)) } } a = b; t += 0.05; }
            // a door that would be in the picture of a viewpoint stands open before one gets there
            let seen: Vec<f32> = views.iter().copied().filter(|&t| veil(&l, 0.0, t) > 0.2).collect(); own.extend(seen.iter().map(|t| ((t - 3.5).max(0.0), (t + 1.2).min(end)))); own.sort_by(|a, b| a.0.total_cmp(&b.0)); let mut one: Vec<(f32, f32)> = vec![]; for w in own { match one.last_mut() { Some(o) if w.0 < o.1 + 2.5 => o.1 = o.1.max(w.1), _ => one.push(w) } } let own = one;
            // to the side planned, unless the way as it turned out has more room with the leaf on the other side or folded right back against the wall
            // and early enough for the moving leaf not to brush past the lens
            let want = ajar.iter().find(|a| a.leaf.mover == l.mover).map_or(1.0, |a| a.side); let mut free = 0.0; for (t0, t1) in own {
                let room = |side: f32, a: f32, b: f32| { let (mut r, mut w, mut t) = (0.32f32, 0f32, a); while t < b + 2.5 { w += (if t < b { side } else { 0.0 } - w) * (1.0 - (-0.04f32 * SWING).exp()); r = r.min(l.gap(m.eye(t), w)); t += 0.04; } r };
                let mut pick = (t0, t1, want); let mut best = -9.0; for side in l.ways().into_iter().chain([1.0, -1.0, BACK, -BACK]) { let less = if side == want { 0.0 } else { 0.02 } + if side.abs() > 1.0 { 0.04 } else { 0.1 * (1.0 - side.abs()) } + if l.jams(side) { 0.24 } else if l.blocked(&self.s, side) { 0.12 } else { 0.0 } + 0.25 * seen.iter().filter(|t| **t >= t0 && **t <= t1).map(|&t| veil(&l, side, t)).fold(0.0, f32::max); for (i, a) in [t0, t0 - 1.5, t0 - 3.0, t0 - 5.0].iter().enumerate() { for (j, b) in [t1, t1 + 1.5, t1 + 3.0].iter().enumerate() { let a = a.max(free); let r = room(side, a, *b); let r = r - less - 0.01 * (i + j) as f32 - if r < 0.17 { 0.3 } else { 0.0 }; // a leaf in front of the lens is worse than one that meets a coat
                    if r > best { best = r; pick = (a, *b, side); } } } }
                free = pick.1 + 1.0; out.push((l.mover, pick.0, pick.1, pick.2)); } } out
    }
    /// What a visitor could not do in this home. Empty when all is well.
    pub fn check(&self) -> Vec<String> {
        let mut v = vec![]; let Some(g) = self.gates.iter().find(|g| g.entry) else { return vec!["no outside door that one can walk through".into()] }; let f = self.m.flow(g.out, &[]);
        for (i, r) in self.h.rooms.iter().enumerate() { if r.outdoor { continue; } let mut near = f32::MAX; let mut wide = 0f32; let mut area = 0f32; for k in 0..self.m.len() { if self.m.room[k] == i as i16 && f.dist[k] < f32::MAX { near = near.min(f.dist[k]); wide = wide.max(self.m.clear[k]); area += super::map::CELL * super::map::CELL; } } if near == f32::MAX { v.push(format!("{}: no way in on foot", r.id)); } else if area < 0.3 && (r.hi[0] - r.lo[0]) * (r.hi[2] - r.lo[2]) > 2.0 { v.push(format!("{}: hardly any floor to stand on ({area:.1} m2)", r.id)); } else if wide < 0.25 { v.push(format!("{}: only {:.0} cm wide at its widest", r.id, wide * 200.0)); } } v
    }

    // ---- trips from anywhere
    /// The place on the floor that belongs to an eye position, if someone could stand there.
    fn standing(&self, p: Vec3) -> Option<u32> { let i = self.m.find(p - Vec3::Y * EYE, 0.45, 0.15)?; let q = self.m.at(i) + Vec3::Y * EYE; ((q.y - p.y).abs() < 0.8 && self.s.open_way(p, q, 0.05)).then_some(i) }
    /// From one pose to another through doors and round the house. `hurry` scales the speed.
    pub fn route(&self, a: Pose, b: Pose, hurry: f32) -> Move {
        let (ia, ib) = (indoors(&self.h, a.p, 0.0), indoors(&self.h, b.p, 0.0)); let (na, nb) = (self.standing(a.p), self.standing(b.p)); let mut v = vec![Pt::air(a.p, 0.0)]; let floor = |v: &mut Vec<Pt>, w: Vec<Vec3>| for p in w { v.push(Pt::floor(p)); };
        let fly = |v: &mut Vec<Pt>, p: Vec3, q: Vec3| { match air(&self.h, &self.s, &self.g, p, q) { Some(r) => for p in &r[1..] { v.push(Pt::air(*p, 0.02)); }, None => v.push(Pt::air(q, 0.0)) } };
        let eye0 = |p: Vec3| p + Vec3::Y * EYE; let eye = |i: u32| self.m.at(i) + Vec3::Y * EYE; let best = |f: &Flow, q: Vec3| self.gates.iter().filter(|g| f.dist[g.out as usize] < f32::MAX).min_by(|x, y| { let c = |g: &Gate| f.dist[g.out as usize] + eye(g.out).distance(q); c(x).total_cmp(&c(y)) });
        // from a door on foot to where the sky is free (off a porch, from under a roof), and on through the air
        let leave = |v: &mut Vec<Pt>, g: &Gate, q: Vec3| { let w = self.walk_out(g, q); let open = |i: usize| { let e = eye0(w[i]); !indoors(&self.h, e, 0.4) && self.s.free(e, 0.34) }; let mut best: Option<Vec<Vec3>> = None; let mut k = 0; for from in (0..w.len()).step_by(6).chain([w.len() - 1]).filter(|&i| open(i)).take(5) { if let Some(r) = air(&self.h, &self.s, &self.g, eye0(w[from]), q) { best = Some(r); k = from; break; } } match best { Some(r) => { floor(v, w[..=k].to_vec()); for p in &r[1..] { v.push(Pt::air(*p, 0.02)); } } None => { floor(v, w); v.push(Pt::air(q, 0.0)); } } };
        if a.p.distance(b.p) < 6.0 && self.s.open_way(a.p, b.p, 0.2) && (ia == ib || a.p.distance(b.p) < 1.5) { v.push(Pt::air(b.p, 0.0)); }
        else { match (na, nb, ia, ib) {
            (Some(x), Some(y), _, _) if ia || ib || a.p.distance(b.p) < 12.0 => { let f = self.m.flow(x, &[y]); let w = self.m.way(&f, y); if w.is_empty() { fly(&mut v, a.p, b.p); } else { floor(&mut v, w); v.push(Pt::air(b.p, 0.0)); } }
            (Some(x), _, true, false) => { let f = self.m.flow(x, &self.gates.iter().map(|g| g.out).collect::<Vec<_>>()); match best(&f, b.p) { Some(g) => { floor(&mut v, self.m.way(&f, g.out)); leave(&mut v, g, b.p); } None => fly(&mut v, a.p, b.p) } }
            (_, Some(y), false, true) => { let f = self.m.flow(y, &self.gates.iter().map(|g| g.out).collect::<Vec<_>>()); match best(&f, a.p) { Some(g) => { let mut w = vec![]; leave(&mut w, g, a.p); w.reverse(); v.extend(w); let mut w = self.m.way(&f, g.out); w.reverse(); floor(&mut v, w); v.push(Pt::air(b.p, 0.0)); } None => fly(&mut v, a.p, b.p) } }
            _ => fly(&mut v, a.p, b.p) } }
        let len: f32 = v.windows(2).map(|w| w[0].p.distance(w[1].p)).sum(); if len < 0.02 { v = vec![v[0], Pt::air(b.p, 0.0)]; } let mut v = spaced(&v, 0.12); band(&mut v, &self.s, &self.m, &self.g, &[], 200); let mut v = spaced(&v, 0.05); duck(&mut v, &self.s); let n = v.len(); let total = n as f32 * 0.05; let dy = wrap(b.yaw - a.yaw); let mut yaw = a.yaw; let mut out: Vec<Beat> = vec![];
        for (i, q) in v.iter().enumerate() { let s = i as f32 * 0.05; let e = total - s; let u = i as f32 / (n - 1).max(1) as f32; let (y, p) = if total < 2.0 { (a.yaw + dy * smooth01(u), a.pitch + (b.pitch - a.pitch) * smooth01(u)) } else { let d = v[(i + 28).min(n - 1)].p - v[i.saturating_sub(4)].p; let (gy, gp) = angles(d); let go = yaw + wrap(gy - yaw); let w0 = smooth01(s / 1.6f32.min(total * 0.4)); let w1 = smooth01(1.0 - (e - 0.1) / 1.9f32.min(total * 0.45)); let y = a.yaw + (go - a.yaw) * w0; let y = y + (y + wrap(b.yaw - y) - y) * w1; let p = a.pitch + (gp.clamp(-0.5, 0.35) * 0.7 - 0.05 - a.pitch) * w0; (y, p + (b.pitch - p) * w1) }; yaw = y; let ins = indoors(&self.h, q.p, 0.0); let sp = if ins || q.walk { (total / 6.0).clamp(1.2, 1.9) } else { (total / 5.0).clamp(1.6, 11.0) }; out.push(Beat { p: q.p, yaw: y, pitch: p, fov: a.fov + (b.fov - a.fov) * smooth01(u), inside: ins as i32 as f32, v: sp * hurry }); }
        // no sudden change of speed where the air meets the door
        for i in 1..n { out[i].v = out[i].v.min(out[i - 1].v + 0.12); } for i in (0..n - 1).rev() { out[i].v = out[i].v.min(out[i + 1].v + 0.12); } let l = out.len() - 1; out[l].yaw = out[l].yaw + wrap(b.yaw - out[l].yaw); out[l].pitch = b.pitch; out[l].p = b.p; out[l].fov = b.fov;
        let (mut m, _) = timed(&out, &Limits { turn: 68.0 * D, tilt: 45.0 * D, accel: 1.5, bend: 1.6 }); repair(&mut m, &self.s, &self.g, 40); m
    }
    pub fn room_pose(&self, id: &str) -> Option<Pose> { let r = self.h.rooms.iter().position(|r| r.id == id)?; if let Some(s) = self.spots[r].first() { return Some(Pose { p: self.m.at(s.node) + Vec3::Y * EYE, yaw: s.yaw, pitch: s.pitch, fov: s.fov }); } let q = &self.h.rooms[r]; let c = Vec3::new((q.lo[0] + q.hi[0]) / 2.0, q.lo[1], (q.lo[2] + q.hi[2]) / 2.0); let i = self.m.find(c, 2.5, 0.35)?; let p = self.m.at(i) + Vec3::Y * EYE; let v = self.outlook(&self.pano(p)).0; let a = (0..AZ).max_by(|&a, &b| v[a].total_cmp(&v[b]))?; Some(Pose { p, yaw: a as f32 / AZ as f32 * TAU, pitch: 0.0, fov: IN_FOV }) }
}
pub fn reference() -> f32 { REF }
