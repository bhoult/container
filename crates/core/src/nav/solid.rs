//! What is solid: the triangles of the built house with its doors standing open, and the coarse proxies of the furniture.
//! Answers "how near is the nearest surface", "what is under my feet" and "what does this ray hit", fast enough for every frame.
use crate::{bvh::Bvh, gi::Proxy, house::House};
use glam::{Mat4, Vec3};
use std::collections::{HashMap, HashSet};

pub const SOLID: u8 = 0;
pub const GLASS: u8 = 1; // solid, but one sees through it
pub const SOFT: u8 = 2; // seen, not bumped into: rugs, curtains, things out of reach
pub const LIGHT: u8 = 3; // chairs and other low things that people move out of their way: one can pass, but would rather not
pub const EYE: f32 = 1.42; // of the tour: a level lens at the middle of a container's height keeps walls upright and shows floor and ceiling alike
pub const BODY: f32 = 0.22; // half the width of a person, a little slim so that doors feel wide
pub const STEP: f32 = 0.26; // the highest step taken without jumping (stairs are at most 0.21)

/// Something round standing outside: a trunk, a boulder.
#[derive(Clone, Copy, Debug)]
pub struct Post { pub x: f32, pub z: f32, pub r: f32, pub h: f32 }
pub fn posts(v: &[f32]) -> Vec<Post> { v.chunks_exact(4).map(|c| Post { x: c[0], z: c[1], r: c[2], h: c[3] }).collect() }

/// Exact tops of the steps of stair models, from their sidecars: [height, x, z, x, z, ...] in model space.
pub type Treads = HashMap<String, Vec<Vec<f32>>>;
pub fn treads(models: &str) -> Treads {
    let Ok(serde_json::Value::Object(m)) = serde_json::from_str(models) else { return HashMap::new() };
    m.iter().filter(|(n, _)| !n.starts_with("ladder")).filter_map(|(n, v)| Some((n.clone(), v.get("treads")?.as_array()?.iter().map(|t| t.as_array().map_or(vec![], |t| t.iter().filter_map(|x| Some(x.as_f64()? as f32)).collect())).filter(|t: &Vec<f32>| t.len() >= 7).collect()))).collect()
}

/// The checker's list (check.rs): never in the way for good.
fn light(m: &str) -> bool { ["dining_chair", "bar_stool", "office_chair", "kid_chair", "pouf", "toy", "boots", "pet_bed", "bath_stool"].iter().any(|p| m.starts_with(p)) }

/// A hinged door leaf, seen from above: hinge, free edge when shut, how far it turns.
#[derive(Clone, Copy, Debug)]
pub struct Leaf { pub mover: usize, pub hinge: Vec3, pub edge: Vec3, pub turn: f32, /** how far it can open before it meets a thing, turning as built and the other way: 1 is fully open, 1.9 folded right back */ pub free: [f32; 2], /** the items it would meet (-1: none) */ pub by: [i32; 2] }
/// A leaf folded back against the wall beside its doorway, as a multiple of its normal opening.
pub const BACK: f32 = 1.9;
/// A door that opens less than this does not count as open.
pub const AJAR: f32 = 0.65;
impl Leaf {
    pub fn all(h: &House) -> Vec<Leaf> { h.b.movers.iter().enumerate().filter(|(_, m)| m.kind == "hinge" && m.auto).map(|(i, m)| { let c = Vec3::from(m.center); let o = Vec3::new(m.origin[0], c.y, m.origin[2]); Leaf { mover: i, hinge: o, edge: o + (c - o) * 2.0, turn: m.amount, free: [BACK; 2], by: [-1; 2] } }).collect() }
    /// The leaves with how far they can open before they meet a thing: also through coats and towels, which nobody bumps into and which `blocked` leaves out. Things less than 5 cm deep do not count.
    pub fn hung(h: &House, s: &Solid) -> Vec<Leaf> {
        let mut out = Leaf::all(h); for l in &mut out { let e = l.edge - l.hinge; let r = l.wide(); let (e, n) = (e / r, Vec3::new(e.z, 0.0, -e.x) / r); let most = l.turn.abs() * BACK;
            // how far the leaf gets, each way, before the thing stops it
            let mut far = [most + 1.0; 2]; let mut flat: HashMap<i32, bool> = HashMap::new();
            for (i, t) in s.tris.iter().enumerate() { let o = s.owner[i]; if o < 0 { continue; } let (lo, hi) = (t[0].min(t[1]).min(t[2]), t[0].max(t[1]).max(t[2])); let y = [l.hinge.y - 0.92, l.hinge.y + 0.92];
                if hi.y < y[0] || lo.y > y[1] || lo.x > l.hinge.x + r || hi.x < l.hinge.x - r || lo.z > l.hinge.z + r || hi.z < l.hinge.z - r { continue; } if *flat.entry(o).or_insert_with(|| s.depth(h, o) < 0.05) { continue; }
                let k = (((hi - lo).max_element() / 0.03).ceil() as usize).clamp(1, 80); for a in 0..=k { for b in 0..=k - a { let p = t[0] + (t[1] - t[0]) * (a as f32 / k as f32) + (t[2] - t[0]) * (b as f32 / k as f32); if p.y < y[0] || p.y > y[1] { continue; }
                    let w = p - l.hinge; let (x, z) = (w.dot(e), w.dot(n)); if x * x + z * z > (r - 0.02) * (r - 0.02) || (x > 0.0 && z.abs() < 0.05) { continue; } let g = z.atan2(x); let way = usize::from(g < 0.0); if g.abs() < far[way] { far[way] = g.abs(); l.by[usize::from((g < 0.0) != (l.turn < 0.0))] = o; } } } }
            for (k, f) in l.free.iter_mut().enumerate() { *f = ((far[usize::from((k == 1) != (l.turn < 0.0))] - 0.03) / l.turn.abs()).clamp(0.0, BACK); } } out
    }
    /// To which side it will stand open for someone at `eye`: as built, unless it would be close to them and the other side leaves more room.
    pub fn stand(&self, eye: Vec3) -> f32 { let w = self.ways(); let far = |s: f32| self.gap(eye, s).min(0.5); w.iter().copied().filter(|s| s.abs() <= 1.0).fold(w[0], |b, s| if far(s) > far(b) + 0.05 { s } else { b }) }
    pub fn jams(&self, side: f32) -> bool { side.abs() > self.free[usize::from(side < 0.0)] + 0.01 }
    /// The openings to choose from, the usual one first: fully open or up to the thing in the way, and folded back as far as it goes. With no room anywhere it opens as it was built.
    pub fn ways(&self) -> Vec<f32> { let mut v = vec![]; for (s, f) in [(1.0, self.free[0]), (-1.0, self.free[1])] { if f >= AJAR { v.push(s * f.min(1.0)); } } for (s, f) in [(1.0, self.free[0]), (-1.0, self.free[1])] { if f > 1.15 { v.push(s * f); } } if v.is_empty() { v.push(1.0); } v }
    pub fn wide(&self) -> f32 { self.hinge.distance(self.edge) }
    /// Distance in plan from a point to the leaf when it is open by `t` (0..1, or negative for swinging the other way), and the direction away from it. Large on other storeys.
    pub fn from(&self, p: Vec3, t: f32) -> (f32, Vec3) { if (p.y - self.hinge.y).abs() > 1.3 { return (9.0, Vec3::ZERO); } let e = glam::Quat::from_rotation_y(self.turn * t) * (self.edge - self.hinge); let w = Vec3::new(p.x - self.hinge.x, 0.0, p.z - self.hinge.z); let u = (w.dot(e) / e.length_squared()).clamp(0.0, 1.0); let d = w - e * u; (d.length(), d.normalize_or_zero()) }
    pub fn gap(&self, p: Vec3, t: f32) -> f32 { self.from(p, t).0 }
    /// Does anything stand in the way of the leaf when fully open to one side?
    pub fn blocked(&self, s: &Solid, side: f32) -> bool { let e = glam::Quat::from_rotation_y(self.turn * side) * (self.edge - self.hinge); [0.45, 0.7, 0.95].iter().any(|&u| [-0.6, 0.0, 0.6].iter().any(|&y| s.near(self.hinge + e * u + Vec3::Y * y, 0.05, false).is_some())) }
    /// Does the step from a to b go through the doorway?
    pub fn crossed(&self, a: Vec3, b: Vec3) -> bool { if (a.y - self.hinge.y).abs() > 1.3 { return false; } let e = self.edge - self.hinge; let n = Vec3::new(-e.z, 0.0, e.x); let (da, db) = ((a - self.hinge).dot(n), (b - self.hinge).dot(n)); if (da > 0.0) == (db > 0.0) { return false; } let u = (a.lerp(b, da / (da - db)) - self.hinge).dot(e) / e.length_squared(); (0.0..=1.0).contains(&u) }
}

pub struct Solid { pub tris: Vec<[Vec3; 3]>, pub kind: Vec<u8>, pub owner: Vec<i32>, pub bvh: Bvh, pub posts: Vec<Post>, lo: Vec3, n: [i32; 3], start: Vec<u32>, ids: Vec<u32> }
const G: f32 = 0.4; // cell of the lookup grid

#[derive(Clone, Copy, Debug)]
pub struct Seen { pub t: f32, pub owner: i32, pub glass: bool, pub sky: bool } // what a look in some direction ends on; `glass`: seen through a window

/// A door in its open position.
fn opened(h: &House, mover: i32) -> Mat4 {
    if mover < 0 { return Mat4::IDENTITY; }
    let m = &h.b.movers[mover as usize]; let t = if m.auto { 1.0 } else { m.rest }; let o = Vec3::from(m.origin);
    if m.kind == "hinge" { Mat4::from_translation(o) * Mat4::from_rotation_y(m.amount * t) * Mat4::from_translation(-o) } else { Mat4::from_translation(Vec3::from(m.axis) * (m.amount * t)) }
}
/// Is a point of the plan inside a convex polygon [h, x, z, x, z, ...], with a margin?
fn in_poly(t: &[f32], x: f32, z: f32, m: f32) -> bool {
    let p = &t[1..]; let n = p.len() / 2; let (mut pos, mut neg) = (false, false);
    for i in 0..n { let (ax, az, bx, bz) = (p[i * 2], p[i * 2 + 1], p[(i + 1) % n * 2], p[(i + 1) % n * 2 + 1]); let l = (bx - ax).hypot(bz - az); if l < 1e-4 { continue; } let s = ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / l; if s > m { pos = true; } if s < -m { neg = true; } } !(pos && neg)
}
/// Every triangle that matters, with its kind and the item it belongs to (-1: the house).
pub fn collect(h: &House, proxies: &HashMap<String, Proxy>, treads: &Treads) -> (Vec<[Vec3; 3]>, Vec<u8>, Vec<i32>) {
    let (mut tris, mut kind, mut owner) = (vec![], vec![], vec![]); let mut known: HashSet<[i32; 9]> = HashSet::new();
    let mut add = |t: [Vec3; 3], k: u8, o: i32, once: bool| {
        if (t[1] - t[0]).cross(t[2] - t[0]).length_squared() < 1e-12 { return; }
        if once { let mut q = [0i32; 9]; for i in 0..9 { q[i] = (t[i / 3][i % 3] * 500.0).round() as i32; } if !known.insert(q) { return; } } // panels are listed twice: to draw and to light
        tris.push(t); kind.push(k); owner.push(o);
    };
    for (k, b) in &h.b.parts {
        if k.cat == "shell" { continue; } // the corrugated sheet: its flat stand-in follows below
        if k.mover >= 0 && h.b.movers[k.mover as usize].auto && h.b.movers[k.mover as usize].kind == "hinge" { continue; } // leaves swing out of one's way and close again: see `Leaf`
        let m = opened(h, k.mover); let p = |i: u32| { let i = i as usize * 3; m.transform_point3(Vec3::new(b.pos[i], b.pos[i + 1], b.pos[i + 2])) }; let kd = if k.mat.starts_with("glass") { GLASS } else { SOLID };
        for t in b.idx.chunks_exact(3) { add([p(t[0]), p(t[1]), p(t[2])], kd, -1, k.mover < 0); }
    }
    for o in &h.b.occ { if o.chart >= -1 { add(o.p, SOLID, -1, true); } }
    for (i, it) in h.items.iter().enumerate() {
        if it.m.starts_with("downlight") { continue; } // flush with a ceiling, which is solid itself
        let m = Mat4::from_cols_array(&it.mat); let steps = treads.get(&it.m); let k = if light(&it.m) { LIGHT } else if it.collide || steps.is_some() || it.m.starts_with("iso_doors") { SOLID } else { SOFT };
        for t in steps.into_iter().flatten() { let v: Vec<Vec3> = t[1..].chunks_exact(2).map(|q| m.transform_point3(Vec3::new(q[0], t[0], q[1]))).collect(); for j in 1..v.len() - 1 { add([v[0], v[j], v[j + 1]], SOLID, i as i32, false); } }
        let Some(px) = proxies.get(&it.m) else { continue }; let v: Vec<Vec3> = px.v.iter().map(|&p| m.transform_point3(p)).collect();
        for t in &px.t {
            // the coarse steps of the proxy would stick out of the exact ones
            if let Some(s) = steps { let q = t.map(|i| px.v[i as usize]); let (c, top) = ((q[0] + q[1] + q[2]) / 3.0, q[0].y.max(q[1].y).max(q[2].y)); if s.iter().any(|s| top < s[0] + 0.07 && in_poly(s, c.x, c.z, 0.03)) { continue; } }
            add([v[t[0] as usize], v[t[1] as usize], v[t[2] as usize]], k, i as i32, false);
        }
    }
    (tris, kind, owner)
}
impl Solid {
    pub fn new(tris: Vec<[Vec3; 3]>, kind: Vec<u8>, owner: Vec<i32>) -> Solid {
        let (mut lo, mut hi) = (Vec3::MAX, Vec3::MIN); for t in &tris { for p in t { lo = lo.min(*p); hi = hi.max(*p); } } if tris.is_empty() { lo = Vec3::ZERO; hi = Vec3::ONE; }
        let n = ((hi - lo) / G).floor().as_ivec3().to_array().map(|v| v + 1); let cells = (n[0] * n[1] * n[2]) as usize; let bvh = Bvh::build(&tris);
        let mut s = Solid { tris, kind, owner, bvh, posts: vec![], lo, n, start: vec![0; cells + 1], ids: vec![] };
        let mut pairs: Vec<(u32, u32)> = vec![]; for (i, t) in s.tris.iter().enumerate() {
            let (a, b) = (s.cell(t[0].min(t[1]).min(t[2])), s.cell(t[0].max(t[1]).max(t[2]))); let nn = (t[1] - t[0]).cross(t[2] - t[0]).normalize_or(Vec3::Y); let reach = nn.abs().dot(Vec3::splat(G * 0.5)) + 1e-3; let big = (b[0] - a[0]) + (b[1] - a[1]) + (b[2] - a[2]) > 2;
            for z in a[2]..=b[2] { for y in a[1]..=b[1] { for x in a[0]..=b[0] { let c = s.lo + (Vec3::new(x as f32, y as f32, z as f32) + 0.5) * G; if big && (c - t[0]).dot(nn).abs() > reach { continue; } pairs.push((s.at(x, y, z), i as u32)); } } }
        }
        for p in &pairs { s.start[p.0 as usize + 1] += 1; } for i in 0..cells { s.start[i + 1] += s.start[i]; } let mut at = s.start.clone(); s.ids = vec![0; pairs.len()]; for p in &pairs { s.ids[at[p.0 as usize] as usize] = p.1; at[p.0 as usize] += 1; } s
    }
    fn cell(&self, p: Vec3) -> [i32; 3] { let q = ((p - self.lo) / G).floor().as_ivec3(); [q.x.clamp(0, self.n[0] - 1), q.y.clamp(0, self.n[1] - 1), q.z.clamp(0, self.n[2] - 1)] }
    fn at(&self, x: i32, y: i32, z: i32) -> u32 { ((z * self.n[1] + y) * self.n[0] + x) as u32 }
    /// How deep a piece is, seen from above and along its own sides: the lesser of the two.
    fn depth(&self, h: &House, o: i32) -> f32 { let m = Mat4::from_cols_array(&h.items[o as usize].mat).inverse(); let k = Mat4::from_cols_array(&h.items[o as usize].mat); let (mut lo, mut hi) = (Vec3::splat(9e9), Vec3::splat(-9e9)); for (i, t) in self.tris.iter().enumerate() { if self.owner[i] == o { for p in t { let q = m.transform_point3(*p); lo = lo.min(q); hi = hi.max(q); } } } let d = hi - lo; (d.x * k.x_axis.truncate().length()).min(d.z * k.z_axis.truncate().length()) }
    /// Nearest surface within `r` of a point: distance and the point on it. Trunks and boulders count too.
    pub fn near(&self, p: Vec3, r: f32, soft: bool) -> Option<(f32, Vec3)> {
        let mut best = r * r; let mut at = None; let hi = self.lo + Vec3::new(self.n[0] as f32, self.n[1] as f32, self.n[2] as f32) * G;
        if (p + r).cmpge(self.lo).all() && (p - r).cmple(hi).all() {
            let (a, b) = (self.cell(p - r), self.cell(p + r));
            for z in a[2]..=b[2] { for y in a[1]..=b[1] { for x in a[0]..=b[0] { let c = self.at(x, y, z) as usize; for &i in &self.ids[self.start[c] as usize..self.start[c + 1] as usize] { if !soft && self.kind[i as usize] >= SOFT { continue; } let q = on_tri(p, &self.tris[i as usize]); let d = q.distance_squared(p); if d < best { best = d; at = Some(q); } } } } }
        }
        for t in &self.posts { let d = Vec3::new(p.x - t.x, 0.0, p.z - t.z); let l = d.length(); if p.y > t.h + r { continue; } let e = (l - t.r).max(0.0); let up = (p.y - t.h).max(0.0); if e * e + up * up < best { best = e * e + up * up; at = Some(Vec3::new(t.x, p.y.min(t.h), t.z) + d.normalize_or(Vec3::X) * t.r.min(l)); } }
        at.map(|q| (best.sqrt(), q))
    }
    pub fn free(&self, p: Vec3, r: f32) -> bool { self.near(p, r, true).is_none() }
    /// Can a ball of radius r go straight from a to b?
    pub fn open_way(&self, a: Vec3, b: Vec3, r: f32) -> bool { let n = (a.distance(b) / (r * 0.7)).ceil().max(1.0); (0..=n as i32).all(|i| self.free(a.lerp(b, i as f32 / n), r)) }
    /// Highest solid surface at (x, z) with a height in lo..hi.
    pub fn floor(&self, x: f32, z: f32, lo: f32, hi: f32) -> Option<f32> {
        let p = Vec3::new(x, hi, z); let top = self.lo + Vec3::new(self.n[0] as f32, 0.0, self.n[2] as f32) * G; if x < self.lo.x || z < self.lo.z || x > top.x || z > top.z || hi < self.lo.y { return None; }
        let (a, b) = (self.cell(p), self.cell(Vec3::new(x, lo, z))); let mut best = None;
        for y in (b[1]..=a[1]).rev() { let c = self.at(a[0], y, a[2]) as usize; for &i in &self.ids[self.start[c] as usize..self.start[c + 1] as usize] { if self.kind[i as usize] >= SOFT { continue; } if let Some(h) = height(&self.tris[i as usize], x, z) && h <= hi && h >= lo && best.is_none_or(|b| h > b) { best = Some(h); } } if best.is_some() { break; } } best
    }
    /// Follow a look. Glass is seen through once noted.
    pub fn look(&self, o: Vec3, d: Vec3, tmax: f32) -> Seen {
        let mut t0 = 0.0; let mut glass = false; for _ in 0..12 { match self.bvh.closest(o + d * t0, d, tmax - t0) { Some(h) => { let i = h.tri as usize; t0 += h.t; if self.kind[i] == GLASS { glass = true; t0 += 0.004; continue; } return Seen { t: t0, owner: self.owner[i], glass, sky: false }; } None => break } }
        Seen { t: tmax, owner: -1, glass, sky: true }
    }
    /// Move a standing person: slide along what is in the way. Returns the height of the floor under them, looking down as far as `drop`.
    pub fn walk(&self, feet: &mut Vec3, dx: f32, dz: f32, ground: f32, drop: f32) -> f32 {
        let n = (dx.hypot(dz) / 0.04).ceil().clamp(1.0, 60.0) as i32; for _ in 0..n { feet.x += dx / n as f32; feet.z += dz / n as f32; self.shove(feet, BODY); let f = self.under(*feet, ground, 0.0); if f > feet.y { feet.y = f; } }
        self.under(*feet, ground, drop)
    }
    /// Floor under a person: the highest surface that a step can reach, felt at five points under the feet.
    pub fn under(&self, feet: Vec3, ground: f32, drop: f32) -> f32 {
        let mut y = ground.min(feet.y + STEP); for (x, z) in [(0.0, 0.0), (0.1, 0.0), (-0.1, 0.0), (0.0, 0.1), (0.0, -0.1)] { if let Some(f) = self.floor(feet.x + x, feet.z + z, feet.y - drop - 0.02, feet.y + STEP) { y = y.max(f); } } y
    }
    /// Push a person out of whatever they overlap, sideways only.
    pub fn shove(&self, feet: &mut Vec3, r: f32) {
        for _ in 0..5 { let mut done = true; for h in [STEP + 0.02 + r * 0.8, 0.68, 0.92, 1.16, 1.40, 1.60] { let c = *feet + Vec3::Y * h; if let Some((_, q)) = self.near(c, r, false) { let (dy, flat) = (c.y - q.y, Vec3::new(c.x - q.x, 0.0, c.z - q.z)); let l = flat.length(); let need = (r * r - dy * dy).max(0.0).sqrt() - l; if l > 1e-4 && need > 1e-4 { *feet += flat / l * (need + 1e-4); done = false; } } } if done { break; } }
    }
    /// Push a ball out of whatever it overlaps.
    pub fn push(&self, p: &mut Vec3, r: f32) { for _ in 0..5 { match self.near(*p, r, false) { Some((d, q)) if d > 1e-4 => *p += (*p - q) / d * (r - d + 1e-4), _ => break } } }
}
/// Height of a triangle at (x, z), None beside it or when it stands upright.
fn height(t: &[Vec3; 3], x: f32, z: f32) -> Option<f32> {
    let (a, b, c) = (t[0], t[1], t[2]); let d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z); if d.abs() < 1e-9 { return None; }
    let u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d; let v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d; let w = 1.0 - u - v; (u >= -1e-4 && v >= -1e-4 && w >= -1e-4).then_some(u * a.y + v * b.y + w * c.y)
}
/// Nearest point of a triangle (Ericson, Real-Time Collision Detection).
pub fn on_tri(p: Vec3, t: &[Vec3; 3]) -> Vec3 {
    let (a, b, c) = (t[0], t[1], t[2]); let (ab, ac, ap) = (b - a, c - a, p - a); let (d1, d2) = (ab.dot(ap), ac.dot(ap)); if d1 <= 0.0 && d2 <= 0.0 { return a; }
    let bp = p - b; let (d3, d4) = (ab.dot(bp), ac.dot(bp)); if d3 >= 0.0 && d4 <= d3 { return b; } let vc = d1 * d4 - d3 * d2; if vc <= 0.0 && d1 >= 0.0 && d3 <= 0.0 { return a + ab * (d1 / (d1 - d3)); }
    let cp = p - c; let (d5, d6) = (ab.dot(cp), ac.dot(cp)); if d6 >= 0.0 && d5 <= d6 { return c; } let vb = d5 * d2 - d1 * d6; if vb <= 0.0 && d2 >= 0.0 && d6 <= 0.0 { return a + ac * (d2 / (d2 - d6)); }
    let va = d3 * d6 - d5 * d4; if va <= 0.0 && d4 - d3 >= 0.0 && d5 - d6 >= 0.0 { return b + (c - b) * ((d4 - d3) / ((d4 - d3) + (d5 - d6))); } let k = 1.0 / (va + vb + vc); a + ab * (vb * k) + ac * (vc * k)
}
