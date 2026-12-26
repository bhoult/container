//! From a rough way to camera motion: routes through the air, an elastic band that rounds and centres the way, timing with limits on speed and
//! turning, and a uniform cubic B-spline in time, so that position, direction and field of view all have continuous acceleration.
use super::{map::Map, solid::{EYE, Leaf, Solid}};
use crate::{house::House, spec::H};
use glam::Vec3;
use std::{cmp::Reverse, collections::BinaryHeap, f32::consts::{PI, TAU}};

pub const DT: f32 = 0.1; // seconds between the spline's control values
pub const LENS: f32 = 0.13; // the lens never comes nearer to anything (the near plane's corner is 0.08 out)

/// Height of land or water round the house, on a square grid.
#[derive(Default, Clone)]
pub struct Ground { pub half: f32, pub n: usize, pub h: Vec<f32> }
impl Ground { pub fn at(&self, x: f32, z: f32) -> f32 { if self.n < 2 { return 0.0; } let f = |v: f32| ((v + self.half) / (2.0 * self.half) * (self.n - 1) as f32).clamp(0.0, self.n as f32 - 1.001); let (u, v) = (f(x), f(z)); let (i, j) = (u as usize, v as usize); let (a, b) = (u.fract(), v.fract()); let g = |i: usize, j: usize| self.h[j * self.n + i]; g(i, j) * (1.0 - a) * (1.0 - b) + g(i + 1, j) * a * (1.0 - b) + g(i, j + 1) * (1.0 - a) * b + g(i + 1, j + 1) * a * b } }

/// Where the camera is and looks. Yaw and pitch as in three.js (order YXZ): yaw 0 looks to -Z, positive turns left.
#[derive(Clone, Copy, Debug)]
pub struct Pose { pub p: Vec3, pub yaw: f32, pub pitch: f32, pub fov: f32 }
impl Pose {
    pub fn look(eye: Vec3, at: Vec3, fov: f32) -> Pose { let (yaw, pitch) = angles(at - eye); Pose { p: eye, yaw, pitch, fov } }
}
pub fn angles(d: Vec3) -> (f32, f32) { ((-d.x).atan2(-d.z), d.y.atan2(d.x.hypot(d.z))) }
pub fn forward(yaw: f32, pitch: f32) -> Vec3 { let (s, c) = yaw.sin_cos(); let (sp, cp) = pitch.sin_cos(); Vec3::new(-s * cp, sp, -c * cp) }
pub fn wrap(a: f32) -> f32 { (a + PI).rem_euclid(TAU) - PI }
pub fn smooth01(t: f32) -> f32 { let t = t.clamp(0.0, 1.0); t * t * (3.0 - 2.0 * t) }

/// A point of the way before timing. `walk`: stands on the floor `y`; otherwise free in the air.
#[derive(Clone, Copy, Debug)]
pub struct Pt { pub p: Vec3, pub y: f32, pub walk: bool, pub pin: f32, pub home: Vec3, pub tag: i16 } // tag: a place to find again after smoothing
impl Pt {
    pub fn floor(f: Vec3) -> Pt { let p = f + Vec3::Y * EYE; Pt { p, y: f.y, walk: true, pin: 0.0, home: p, tag: -1 } }
    pub fn air(p: Vec3, pin: f32) -> Pt { Pt { p, y: 0.0, walk: false, pin, home: p, tag: -1 } }
}
/// Even spacing along a way.
pub fn spaced(v: &[Pt], gap: f32) -> Vec<Pt> {
    if v.len() < 2 { return v.to_vec(); } let len: f32 = v.windows(2).map(|w| w[0].p.distance(w[1].p)).sum(); let n = (len / gap).ceil().max(1.0) as usize; let step = len / n as f32; let mut out = vec![v[0]]; let (mut i, mut s0) = (0, 0.0);
    for k in 1..n { let s = k as f32 * step; loop { let l = v[i].p.distance(v[i + 1].p); if s0 + l >= s || i + 2 >= v.len() { let t = if l > 1e-6 { ((s - s0) / l).clamp(0.0, 1.0) } else { 0.0 }; let (a, b) = (v[i], v[i + 1]); let near = if t < 0.5 { a } else { b }; let p = a.p.lerp(b.p, t); out.push(Pt { p, y: a.y + (b.y - a.y) * t, walk: near.walk, pin: a.pin + (b.pin - a.pin) * t, home: a.home.lerp(b.home, t), tag: -1 }); break; } s0 += l; i += 1; } } out.push(*v.last().unwrap());
    let last = out.len() - 1; let mut s = 0.0; out[0].tag = v[0].tag; for i in 1..v.len() { s += v[i].p.distance(v[i - 1].p); if v[i].tag >= 0 { let mut k = ((s / step).round() as usize).min(last); while out[k].tag >= 0 && k < last { k += 1; } let keep = out[k]; out[k] = Pt { y: keep.y, ..v[i] }; } } out
}
/// A door leaf standing open (`side` 1 or -1) while the points first..=last pass it.
#[derive(Clone, Copy)]
pub struct Ajar { pub leaf: Leaf, pub side: f32, pub first: usize, pub last: usize }
/// Pull the way taut and keep it away from everything: ends stay, pinned points resist.
pub fn band(v: &mut [Pt], s: &Solid, m: &Map, g: &Ground, ajar: &[Ajar], rounds: usize) {
    let n = v.len(); if n < 3 { return; }
    for _ in 0..rounds { for i in 1..n - 1 {
        let q = v[i]; if q.pin > 1.0 { continue; } let mut d = ((v[i - 1].p + v[i + 1].p) * 0.5 - q.p) * 0.9; d += (q.home - q.p) * q.pin; for a in ajar { if i >= a.first && i <= a.last { let (c, away) = a.leaf.from(q.p, a.side); if c < 0.34 { d += away * (0.34 - c) * 0.5; } } }
        if q.walk { d.y = 0.0; let feet = Vec3::new(q.p.x, q.y, q.p.z); if let Some((c, away)) = m.room_for(feet) && c < 0.42 { d += away * (0.42 - c) * 0.3; } let mut to = feet + d.clamp_length_max(0.05); to.y = q.y; if let Some(k) = m.under(to) && m.ok[k as usize] && m.clear[k as usize] > super::map::SLIM { let f = m.floor[k as usize]; v[i].p = Vec3::new(to.x, f + EYE, to.z); v[i].y = f; } }
        else { if let Some((c, at)) = s.near(q.p, 0.8, true) && c > 1e-4 { d += (q.p - at) / c * (0.8 - c) * 0.4; } let mut p = q.p + d.clamp_length_max(0.12); p.y = p.y.max(g.at(p.x, p.z) + 0.9); v[i].p = p; } } }
    // the push of walls leaves small wiggles: average them out where there is room
    for _ in 0..4 { let c: Vec<Vec3> = v.iter().map(|q| q.p).collect(); for i in 1..n - 1 { let r = 4.min(i).min(n - 1 - i); if !v[i].walk || (i - r..=i + r).any(|k| v[k].pin > 1.0) { continue; } let a = c[i - r..=i + r].iter().sum::<Vec3>() / (2 * r + 1) as f32; if m.under(Vec3::new(a.x, v[i].y, a.z)).is_some_and(|k| m.ok[k as usize] && m.clear[k as usize] > 0.24 && (m.floor[k as usize] - v[i].y).abs() < 0.12) { v[i].p.x = a.x; v[i].p.z = a.z; } } }
    // stairs become a slope, the last step before a deck a gentle rise
    let y: Vec<f32> = v.iter().map(|q| q.p.y).collect(); let mut h = y.clone(); let w = 6; for _ in 0..3 { let c = h.clone(); for i in 1..n - 1 { let r = w.min(i).min(n - 1 - i); h[i] = c[i - r..=i + r].iter().sum::<f32>() / (2 * r + 1) as f32; } } for i in 0..n { v[i].p.y = h[i]; }
}
/// Is a point inside one of the closed containers (or within `m` of it)?
pub fn indoors(h: &House, p: Vec3, m: f32) -> bool { h.design.containers.iter().any(|c| !c.open_air && p.x > c.x - m && p.x < c.x1() + m && p.z > c.z - m && p.z < c.z1() + m && p.y > c.y - m && p.y < if c.tall || c.crown { h.design.ceil_at(c, p.x, p.z) } else { c.y + H } + m) }

/// A way through the open air round the house, not through it. Coarse A*, then shortened.
pub fn air(h: &House, s: &Solid, g: &Ground, a: Vec3, b: Vec3) -> Option<Vec<Vec3>> {
    let r = 0.32; let clear = |p: Vec3| !indoors(h, p, 0.25) && s.free(p, r) && p.y > g.at(p.x, p.z) + 0.8;
    let direct = |a: Vec3, b: Vec3, r: f32| { let n = (a.distance(b) / 0.2).ceil().max(1.0) as i32; (1..n).all(|i| { let p = a.lerp(b, i as f32 / n as f32); !indoors(h, p, 0.05) && s.free(p, r) && p.y > g.at(p.x, p.z) + 0.5 }) };
    if direct(a, b, 0.25) { return Some(vec![a, b]); }
    const V: f32 = 0.45; let lo = (h.lo - 3.0).min(a.min(b) - 1.5); let hi = (h.hi + 3.0).max(a.max(b) + 1.5); let lo = lo.max(Vec3::new(-60.0, -6.0, -60.0)); let hi = hi.min(Vec3::new(60.0, 40.0, 60.0)); let n = ((hi - lo) / V).ceil().as_ivec3() + 1; let id = |x: i32, y: i32, z: i32| ((z * n.y + y) * n.x + x) as usize; let at = |i: usize| { let i = i as i32; lo + Vec3::new((i % n.x) as f32, (i / n.x % n.y) as f32, (i / (n.x * n.y)) as f32) * V };
    let total = (n.x * n.y * n.z) as usize; if total > 6_000_000 { return None; } let mut known = vec![0u8; total]; let mut dist = vec![f32::MAX; total]; let mut prev = vec![u32::MAX; total]; let mut heap = BinaryHeap::new();
    let near = |p: Vec3| ((p - lo) / V).round().as_ivec3(); let (ca, cb) = (near(a), near(b)); let est = |p: Vec3| p.distance(b);
    for z in -2..=2 { for y in -2..=2 { for x in -2..=2 { let c = ca + glam::IVec3::new(x, y, z); if c.min_element() < 0 || c.x >= n.x || c.y >= n.y || c.z >= n.z { continue; } let i = id(c.x, c.y, c.z); let p = at(i); if clear(p) && direct(a, p, LENS) { known[i] = 1; dist[i] = a.distance(p); heap.push((Reverse(((dist[i] + est(p)) * 1e3) as u32), i as u32)); } } } }
    let mut end = None; while let Some((Reverse(_), i)) = heap.pop() { let i = i as usize; if known[i] == 3 { continue; } known[i] = 3; let p = at(i); if (near(p) - cb).abs().max_element() <= 2 && direct(p, b, LENS) { end = Some(i); break; } let c = near(p);
        for z in -1..=1 { for y in -1..=1 { for x in -1..=1 { if x == 0 && y == 0 && z == 0 { continue; } let q = c + glam::IVec3::new(x, y, z); if q.min_element() < 0 || q.x >= n.x || q.y >= n.y || q.z >= n.z { continue; } let j = id(q.x, q.y, q.z); if known[j] == 0 { known[j] = if clear(at(j)) { 1 } else { 2 }; } if known[j] != 1 { continue; } let e = dist[i] + p.distance(at(j)); if e < dist[j] { dist[j] = e; prev[j] = i as u32; heap.push((Reverse(((e + est(at(j))) * 1e3) as u32), j as u32)); } } } } }
    let mut v = vec![b]; let mut i = end?; loop { v.push(at(i)); if prev[i] == u32::MAX { break; } i = prev[i] as usize; } v.push(a); v.reverse();
    let mut out = vec![v[0]]; let mut i = 0; while i + 1 < v.len() { let mut j = v.len() - 1; while j > i + 1 && !direct(v[i], v[j], 0.3) { j -= 1; } out.push(v[j]); i = j; } Some(out)
}

/// A finished camera move: control values every DT seconds of a uniform cubic B-spline. Columns: x, y, z, yaw, pitch, fov, how far indoors (0..1).
#[derive(Clone, Default)]
pub struct Move { pub k: Vec<[f32; 7]> }
impl Move {
    pub fn duration(&self) -> f32 { self.k.len().saturating_sub(3) as f32 * DT }
    pub fn at(&self, t: f32) -> [f32; 7] {
        let n = self.k.len(); if n < 4 { return self.k.first().copied().unwrap_or([0.0; 7]); } let u = (t / DT).clamp(0.0, (n - 3) as f32 - 1e-4); let i = (u as usize).min(n - 4); let f = u - i as f32; let g = 1.0 - f; let w = [g * g * g / 6.0, (3.0 * f * f * f - 6.0 * f * f + 4.0) / 6.0, (-3.0 * f * f * f + 3.0 * f * f + 3.0 * f + 1.0) / 6.0, f * f * f / 6.0]; std::array::from_fn(|c| (0..4).map(|j| w[j] * self.k[i + j][c]).sum())
    }
    pub fn eye(&self, t: f32) -> Vec3 { let v = self.at(t); Vec3::new(v[0], v[1], v[2]) }
}
/// What timing needs to know at each point of a finely spaced way.
#[derive(Clone, Copy, Debug)]
pub struct Beat { pub p: Vec3, pub yaw: f32, pub pitch: f32, pub fov: f32, pub inside: f32, pub v: f32 }
pub struct Limits { pub turn: f32, pub tilt: f32, pub accel: f32, pub bend: f32 } // rad/s, rad/s, m/s2 along the way, m/s2 across it
/// Give the way its timing. Returns the move and the time at which each point is passed.
pub fn timed(b: &[Beat], lim: &Limits) -> (Move, Vec<f32>) {
    let n = b.len(); if n < 2 { let v = b.first().map_or([0.0; 7], |b| [b.p.x, b.p.y, b.p.z, b.yaw, b.pitch, b.fov, b.inside]); return (Move { k: vec![v; 4] }, vec![0.0; n]); }
    let ds: Vec<f32> = b.windows(2).map(|w| w[0].p.distance(w[1].p).max(1e-4)).collect(); let mut v: Vec<f32> = b.iter().map(|b| b.v).collect();
    for i in 1..n - 1 { let r = 4.min(i).min(n - 1 - i); let (a, c) = ((b[i].p - b[i - r].p), (b[i + r].p - b[i].p)); let bend = a.angle_between(c) / (a.length() + c.length()).max(1e-3) * 2.0; if bend.is_finite() { v[i] = v[i].min((lim.bend / bend.max(1e-3)).sqrt().max(0.10)); } }
    let turn = |i: usize| ((b[i + 1].yaw - b[i].yaw).abs() / lim.turn).max((b[i + 1].pitch - b[i].pitch).abs() / lim.tilt); for i in 0..n - 1 { let t = turn(i); if t > 1e-6 { let c = ds[i] / t; v[i] = v[i].min(c); v[i + 1] = v[i + 1].min(c); } }
    v[0] = 0.0; v[n - 1] = 0.0; for i in 0..n - 1 { v[i + 1] = v[i + 1].min((v[i] * v[i] + 2.0 * lim.accel * ds[i]).sqrt()); } for i in (0..n - 1).rev() { v[i] = v[i].min((v[i + 1] * v[i + 1] + 2.0 * lim.accel * ds[i]).sqrt()); }
    let mut t = vec![0.0f32; n]; for i in 0..n - 1 { t[i + 1] = t[i] + (2.0 * ds[i] / (v[i] + v[i + 1]).max(1e-3)).max(turn(i)); }
    let total = t[n - 1]; let m = (total / DT).ceil() as usize; let mut k = vec![]; let mut i = 0; for j in 0..=m { let s = (j as f32 * DT).min(total); while i + 2 < n && t[i + 1] < s { i += 1; } let f = ((s - t[i]) / (t[i + 1] - t[i]).max(1e-6)).clamp(0.0, 1.0); let l = |a: f32, b: f32| a + (b - a) * f; let (p, q) = (&b[i], &b[i + 1]); let w = p.p.lerp(q.p, f); k.push([w.x, w.y, w.z, l(p.yaw, q.yaw), l(p.pitch, q.pitch), l(p.fov, q.fov), l(p.inside, q.inside)]); }
    let pad = 12; let (a, z) = (k[0], *k.last().unwrap()); let mut e = vec![a; pad]; e.extend(k); e.extend(vec![z; pad]); // rest at both ends, so that smoothing leaves them exactly where they are
    blur(&mut e, &[0, 1, 2], 0.3); blur(&mut e, &[3, 4], 0.42); blur(&mut e, &[5, 6], 0.7); let cut = pad - 9; let e = e[cut..e.len() - cut].to_vec(); let mv = Move { k: { let mut e = e; let l = e.len(); for i in 0..3 { e[i] = a; e[l - 1 - i] = z; } e } }; let shift = (pad - cut - 1) as f32 * DT; for t in &mut t { *t += shift; } (mv, t)
}
fn blur(k: &mut [[f32; 7]], cols: &[usize], sigma: f32) { let s = sigma / DT; let r = (s * 2.6).ceil() as i32; let w: Vec<f32> = (-r..=r).map(|i| (-(i * i) as f32 / (2.0 * s * s)).exp()).collect(); let sum: f32 = w.iter().sum(); let n = k.len() as i32; for &c in cols { let src: Vec<f32> = k.iter().map(|k| k[c]).collect(); for i in 0..n { k[i as usize][c] = (-r..=r).map(|j| w[(j + r) as usize] * src[(i + j).clamp(0, n - 1) as usize]).sum::<f32>() / sum; } } }

/// Lower the head in good time under beams and the edges of stairwells (or raise it over things), before the move gets its timing. Points 5 cm apart.
pub fn duck(v: &mut [Pt], s: &Solid) {
    let want = LENS + 0.08; let n = v.len(); for _ in 0..24 { let mut fix = vec![0f32; n]; let mut any = false; for i in 2..n.saturating_sub(2) { if !v[i].walk { continue; } let p = v[i].p; let Some((d, q)) = s.near(p, want, true) else { continue }; let y = (p.y - q.y) / d.max(1e-3); if d >= want || y.abs() < 0.25 { continue; }
            any = true; let push = y.signum() * (want - d + 0.004); for j in i.saturating_sub(24).max(1)..(i + 25).min(n - 1) { let e = j as f32 - i as f32; let f = push * (-e * e / 90.0).exp(); if f.abs() > fix[j].abs() { fix[j] = f; } } } if !any { break; } for (p, f) in v.iter_mut().zip(&fix) { p.p.y += f; } }
}
/// Check a move every 5 cm and push it away from anything it comes too near to. Returns the smallest clearance left (capped at 0.6) and where.
pub fn repair(m: &mut Move, s: &Solid, g: &Ground, rounds: usize) -> (f32, f32) {
    let mut worst = (0.6, 0.0); let want = LENS + 0.05;
    for round in 0..=rounds { worst = (0.6, 0.0); let mut fix = vec![Vec3::ZERO; m.k.len()]; let mut any = false; let n = m.k.len(); let end = m.duration(); let mut t = 0.0;
        while t <= end { let p = m.eye(t); let i = (t / DT) as usize + 1; if let Some((d, q)) = s.near(p, 0.6, true) { if d < worst.0 { worst = (d, t); } if d < want && i > 2 && i + 4 < n { let push = (p - q) / d.max(1e-3) * (want - d + 0.01); // sideways at once, for doorways; up and down slowly, as one ducks under a beam
                for j in i.saturating_sub(22).max(3)..(i + 23).min(n - 3) { let e = j as f32 - i as f32; let (side, tall) = ((-e * e / 9.0).exp(), (-e * e / 64.0).exp()); let f = Vec3::new(push.x * side, push.y * tall, push.z * side); let o = &mut fix[j]; if f.x.hypot(f.z) > o.x.hypot(o.z) { o.x = f.x; o.z = f.z; } if f.y.abs() > o.y.abs() { o.y = f.y; } } any = true; } } let low = g.at(p.x, p.z) + 0.35 - p.y; if low > 0.0 && i > 2 && i + 4 < n { fix[i].y += low; any = true; }
            let v = m.eye(t + 0.02).distance(p) / 0.02; t += (0.05 / v.max(0.05)).clamp(0.01, 0.1); }
        if !any || round == rounds { break; } for (k, f) in m.k.iter_mut().zip(&fix) { k[0] += f.x; k[1] += f.y; k[2] += f.z; } } worst
}
