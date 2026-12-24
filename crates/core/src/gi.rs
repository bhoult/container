//! Light. Two halves share one ray-traced scene:
//!  - the *bake* (native, offline): for every lightmap texel and volume probe, how much light arrives from each of six parts of the sky and
//!    ground, from the lamps, and from fires, through any number of bounces. Independent of weather and hour, so one file serves them all;
//!  - the *relight* (wasm, in a worker): mixes those layers for the current sky and solves the bounced sunlight live, for any sun direction.
//! Units: sky irradiance of a clear noon = 1 (about 15 000 lux). Radiance L = 1 from the whole sky gives irradiance pi.
use crate::{bvh::Bvh, house::*, mesh::Chart};
use glam::Vec3;
use std::f32::consts::PI;

/// Raise when the baker's results change, so that old light files are made again.
pub const VERSION: u32 = 11;
pub const TEXEL: usize = 15; // sky[6], sky colour[3], lamps[3], fire[3]
pub const PROBE: usize = 51; // sky[6] x sh[4], sky colour[3], lamps rgb x sh[4], fire rgb x sh[4]
const LUX: f32 = 1.0 / 15000.0;

pub struct Rng(u64);
impl Rng { pub fn new(s: u64) -> Rng { Rng(s.wrapping_mul(0x9E3779B97F4A7C15) ^ 0xD1B54A32D192ED03) } pub fn f(&mut self) -> f32 { self.0 ^= self.0 << 13; self.0 ^= self.0 >> 7; self.0 ^= self.0 << 17; ((self.0.wrapping_mul(0x2545F4914F6CDD1D) >> 40) as f32) / 16777216.0 } }
fn basis(n: Vec3) -> (Vec3, Vec3) { let s = if n.z >= 0.0 { 1.0 } else { -1.0 }; let a = -1.0 / (s + n.z); let b = n.x * n.y * a; (Vec3::new(1.0 + s * n.x * n.x * a, s * b, -s * n.x), Vec3::new(b, s + n.y * n.y * a, -n.y)) }
fn cosine(n: Vec3, u: f32, v: f32) -> Vec3 { let r = u.sqrt(); let (s, c) = (2.0 * PI * v).sin_cos(); let (a, b) = basis(n); (a * (r * c) + b * (r * s) + n * (1.0 - u).max(0.0).sqrt()).normalize() }
fn sphere(u: f32, v: f32) -> Vec3 { let z = 1.0 - 2.0 * u; let r = (1.0 - z * z).max(0.0).sqrt(); let (s, c) = (2.0 * PI * v).sin_cos(); Vec3::new(r * c, z, r * s) }
/// Weights of a sky direction over [zenith, north, east, south, west]; they add up to 1. Index 5 is the ground.
pub fn sky_weights(d: Vec3) -> [f32; 6] { if d.y < 0.0 { return [0.0, 0.0, 0.0, 0.0, 0.0, 1.0]; } let t = ((d.y - 0.15) / 0.7).clamp(0.0, 1.0); let t = t * t * (3.0 - 2.0 * t); let h = (d.x * d.x + d.z * d.z).max(1e-9); let (x2, z2) = (d.x * d.x / h * (1.0 - t), d.z * d.z / h * (1.0 - t)); [t, if d.z < 0.0 { z2 } else { 0.0 }, if d.x > 0.0 { x2 } else { 0.0 }, if d.z >= 0.0 { z2 } else { 0.0 }, if d.x <= 0.0 { x2 } else { 0.0 }, 0.0] }
/// Colour of a lamp, luminance 1, as a camera balanced for 3100 K sees it (Planckian locus, Bradford adaptation). The same as kelvin() in src/house/glow.ts.
fn kelvin(t: f32) -> Vec3 {
    let t = t.clamp(1700.0, 9000.0) as f64; let i = 1000.0 / t; let x = if t <= 4000.0 { -0.2661239 * i * i * i - 0.2343589 * i * i + 0.8776956 * i + 0.179910 } else { -3.0258469 * i * i * i + 2.1070379 * i * i + 0.2226347 * i + 0.24039 };
    let y = if t <= 2222.0 { ((-1.1063814 * x - 1.3481102) * x + 2.18555832) * x - 0.20219683 } else if t <= 4000.0 { ((-0.9549476 * x - 1.37418593) * x + 2.09137015) * x - 0.16748867 } else { ((3.081758 * x - 5.8733867) * x + 3.75112997) * x - 0.37001483 };
    let c = [x / y, 1.0, (1.0 - x - y) / y]; const K: [[f64; 3]; 3] = [[2.9352, -1.9311, -0.4982], [-1.0496, 2.1215, 0.0034], [0.1365, -0.3354, 2.8341]]; let c = Vec3::from_array(std::array::from_fn(|r| (K[r][0] * c[0] + K[r][1] * c[1] + K[r][2] * c[2]).max(0.02) as f32)); c / c.dot(LUMA)
}
pub const LUMA: Vec3 = Vec3::new(0.2126, 0.7152, 0.0722);

/// A window or outside doorway. Skylight gets in only here, so rays are aimed at them on purpose; `n` points out.
struct Portal { o: Vec3, u: Vec3, v: Vec3, n: Vec3, area: f32, mid: Vec3 }
const MAXP: usize = 32;
/// The brightest spots of a room at night are the surfaces right beside its lamps: small, so that plain rays find them by luck only. Rays are aimed at balls around the lamps too.
struct Hot { n: usize, dir: [Vec3; 8], cos: [f32; 8], w: [f32; 8] }
impl Hot {
    fn pdf(&self, d: Vec3) -> f32 { (0..self.n).map(|i| if d.dot(self.dir[i]) >= self.cos[i] { self.w[i] / (2.0 * PI * (1.0 - self.cos[i])) } else { 0.0 }).sum() }
    fn pick(&self, mut r: f32, u: f32, v: f32) -> Vec3 { let mut i = 0; while i + 1 < self.n && r >= self.w[i] { r -= self.w[i]; i += 1; } let z = 1.0 - u * (1.0 - self.cos[i]); let q = (1.0 - z * z).max(0.0).sqrt(); let (s, c) = (2.0 * PI * v).sin_cos(); let (a, b) = basis(self.dir[i]); (a * (q * c) + b * (q * s) + self.dir[i] * z).normalize() }
}
/// Chances of picking each window from one point.
#[derive(Clone, Copy)]
struct Aim { p: Vec3, w: [f32; MAXP], sum: f32 }
/// Light gathered along paths: six sky parts (luminance), their colour, lamps, fires.
#[derive(Clone, Copy, Default)]
struct Acc { sky: [f32; 6], col: Vec3, lamp: Vec3, fire: Vec3 }
impl Acc {
    fn add(&mut self, o: &Acc) { for i in 0..6 { self.sky[i] += o.sky[i]; } self.col += o.col; self.lamp += o.lamp; self.fire += o.fire; }
    fn lums(&self) -> [f32; 3] { [self.sky.iter().sum(), self.lamp.dot(LUMA), self.fire.dot(LUMA)] }
}
/// Split a triangle until its edges are shorter than `max`: sunlight is worked out once per triangle.
fn cut(p: [Vec3; 3], max: f32, f: &mut dyn FnMut([Vec3; 3])) {
    let e = [p[0].distance(p[1]), p[1].distance(p[2]), p[2].distance(p[0])]; let k = if e[0] >= e[1] && e[0] >= e[2] { 0 } else if e[1] >= e[2] { 1 } else { 2 }; let (a, b, c) = (p[k], p[(k + 1) % 3], p[(k + 2) % 3]);
    if e[k] <= max || (b - a).cross(c - a).length() < 0.02 { f(p); return; } let m = (a + b) / 2.0; cut([a, m, c], max, f); cut([m, b, c], max, f);
}
struct Light { p: Vec3, dir: Vec3, i: Vec3, cone: f32, fire: bool, r: f32, stop: f32 }
pub struct TriData { pub n: Vec3, pub albedo: Vec3, pub chart: i32 }
/// The lightmap of a first, coarse pass. In the second pass a ray that lands on a wall reads the light there instead of wandering on: far less noise and shorter paths.
pub struct Known { pub tex: Vec<f32>, pub w: usize, pub charts: Vec<Chart> }
pub struct Scene { pub known: Option<Known>, pub bvh: Bvh, pub tris: Vec<TriData>, pub geo: Vec<[Vec3; 3]>, lights: Vec<Light>, portals: Vec<Portal>, pub arch: usize }

/// A coarse coloured model, from the .prx files the packer writes: vertices, triangles, their colour and kind, and (newer files) the name of each one's material.
pub struct Proxy { pub v: Vec<Vec3>, pub t: Vec<[u32; 3]>, pub c: Vec<[u8; 4]>, pub names: Vec<String>, pub mat: Vec<u8> }
impl Proxy {
    pub fn empty() -> Proxy { Proxy { v: vec![], t: vec![], c: vec![], names: vec![], mat: vec![] } }
    pub fn parse(b: &[u8]) -> Option<Proxy> {
        let u = |i: usize| b.get(i..i + 4).map(|s| u32::from_le_bytes(s.try_into().unwrap())); let f = |i: usize| f32::from_bits(u(i).unwrap_or(0)); if u(0)? != 0x31585250 { return None; } let (nv, nt) = (u(4)? as usize, u(8)? as usize); if b.len() < 12 + nv * 12 + nt * 16 { return None; } let ti = 12 + nv * 12; let ci = ti + nt * 12; let mi = ci + nt * 4;
        let (names, mat) = (|| { if u(mi)? != 0x5354_414d { return None; } let n = u(mi + 4)? as usize; let names: Vec<String> = serde_json::from_slice(b.get(mi + 8..mi + 8 + n)?).ok()?; Some((names, b.get(mi + 8 + n..mi + 8 + n + nt)?.to_vec())) })().unwrap_or_default();
        Some(Proxy { v: (0..nv).map(|i| Vec3::new(f(12 + i * 12), f(16 + i * 12), f(20 + i * 12))).collect(), t: (0..nt).map(|i| [u(ti + i * 12).unwrap(), u(ti + i * 12 + 4).unwrap(), u(ti + i * 12 + 8).unwrap()]).collect(), c: (0..nt).map(|i| b[ci + i * 4..ci + i * 4 + 4].try_into().unwrap()).collect(), names, mat })
    }
    /// The colour each material has on an item with these tints; None where the file's own triangle colours count.
    fn colours(&self, lib: &Library, tint: &std::collections::BTreeMap<String, String>) -> Vec<Option<Vec3>> {
        self.names.iter().map(|n| { let (kind, slot) = n.split_once('@').map_or((n.as_str(), None), |(k, s)| (k, Some(s.split('.').next().unwrap_or(s)))); let t = slot.and_then(|s| tint.get(s)).cloned(); match kind.strip_prefix("lib_") { Some(set) => { let set = set.split('.').next().unwrap_or(set); lib.sets.contains_key(set).then(|| lib.albedo(&crate::spec::Finish { set: set.into(), tint: t })) } None => t.map(|t| hex(&t).min(Vec3::splat(0.85))) } }).collect()
    }
}

impl Scene {
    pub fn new(h: &House, proxies: &std::collections::HashMap<String, Proxy>) -> Scene {
        let mut geo = vec![]; let mut tris = vec![]; let mut add = |p: [Vec3; 3], albedo: Vec3, chart: i32| { let n = (p[1] - p[0]).cross(p[2] - p[0]); if n.length_squared() > 1e-14 { geo.push(p); tris.push(TriData { n: n.normalize(), albedo, chart }); } };
        for o in &h.b.occ { if o.chart >= -1 { add(o.p, o.albedo, o.chart); } else if h.b.movers[(-2 - o.chart) as usize].rest < 0.5 { let n = (o.p[1] - o.p[0]).cross(o.p[2] - o.p[0]).normalize_or_zero() * 0.001; cut(o.p, 0.4, &mut |p| { add(p.map(|v| v + n), o.albedo, -1); add([p[0] - n, p[2] - n, p[1] - n], o.albedo, -1); }); } } let arch = h.b.occ.len();
        for it in &h.items {
            let Some(px) = proxies.get(&it.m) else { continue }; let m = glam::Mat4::from_cols_array(&it.mat); let flip = m.determinant() < 0.0; let v: Vec<Vec3> = px.v.iter().map(|&p| m.transform_point3(p)).collect(); let cols = px.colours(&h.lib, &it.tint);
            for (i, (t, c)) in px.t.iter().zip(&px.c).enumerate() { if c[3] == 2 { continue; } let g = |i: usize| (c[i] as f32 / 255.0).powf(2.2); let al = px.mat.get(i).and_then(|k| cols.get(*k as usize).copied().flatten()).unwrap_or(Vec3::new(g(0), g(1), g(2))); let p = [v[t[0] as usize], v[t[1] as usize], v[t[2] as usize]]; cut(if flip { [p[0], p[2], p[1]] } else { p }, 0.5, &mut |p| add(p, al.min(Vec3::splat(0.85)), -1)); }
        }
        let lights = h.lamps.iter().map(|l| { let c = kelvin(l.k); let half = l.cone.to_radians(); let solid = if l.cone > 0.0 { 2.0 * PI * (1.0 - half.cos()) * 1.25 } else { 4.0 * PI }; Light { p: l.p.into(), dir: Vec3::from(l.dir), i: c * l.lm * LUX / solid, cone: half, fire: l.fire, r: if l.fire { 0.16 } else { 0.05 }, stop: if l.fire { 0.4 } else { 0.1 } } }).collect();
        let portals = h.panes.iter().take(MAXP).filter_map(|p| { let (a, b) = (Vec3::from(p.a), Vec3::from(p.b)); let v = Vec3::Y * (b.y - a.y); let u = b - a - v; let area = u.length() * v.length(); (area > 1e-3).then(|| Portal { o: a, u, v, n: p.n.into(), area, mid: (a + b) / 2.0 }) }).collect();
        Scene { known: None, bvh: Bvh::build(&geo), tris, geo, lights, portals, arch }
    }
    fn seen(&self, t: &TriData, p: Vec3) -> Option<&[f32]> { let k = self.known.as_ref()?; let c = k.charts.get(usize::try_from(t.chart).ok()?)?; let q = c.uv_of(p); let a = c.atlas(q.x, q.y); let i = (a.y as usize * k.w + a.x as usize) * TEXEL; k.tex.get(i..i + TEXEL) }
    /// Unshadowed irradiance of a light at a point; None below the horizon.
    fn light_at(&self, l: &Light, p: Vec3, n: Option<Vec3>, at: Vec3) -> Option<(Vec3, Vec3, f32)> { let d = at - p; let r2 = d.length_squared().max(0.01); let r = r2.sqrt(); let d = d / r; let c = n.map_or(1.0, |n| n.dot(d)); if c <= 0.0 { return None; } let s = if l.cone > 0.0 { let a = (-d).dot(l.dir); let (o, i) = (l.cone.cos(), (l.cone * 0.7).cos()); let t = ((a - o) / (i - o).max(1e-4)).clamp(0.0, 1.0); t * t * (3.0 - 2.0 * t) * 1.0 + 0.012 } else { 1.0 }; Some((l.i * (s * c / r2), d, r)) }
    /// One light chosen by its likely contribution: [lamps, fire].
    fn one_light(&self, p: Vec3, n: Vec3, near: f32, rng: &mut Rng) -> [Vec3; 2] {
        let mut out = [Vec3::ZERO; 2]; let mut sum = 0.0; let mut pick = None; for l in &self.lights { if let Some((e, _, _)) = self.light_at(l, p, Some(n), l.p) { let w = e.dot(LUMA); sum += w; if rng.f() * sum < w { pick = Some((l, w)); } } }
        if let Some((l, w)) = pick { let at = l.p + sphere(rng.f(), rng.f()) * l.r; if let Some((e, d, r)) = self.light_at(l, p, Some(n), at) && !self.bvh.blocked(p, d, r - l.stop) { out[l.fire as usize] = e * (sum / w * (r * r / (near * near)).min(1.0)); } } out
    }
    fn hot(&self, p: Vec3, n: Option<Vec3>) -> Option<Hot> {
        const R: f32 = 0.35; let mut h = Hot { n: 0, dir: [Vec3::Y; 8], cos: [0.0; 8], w: [0.0; 8] };
        for l in &self.lights { let d = l.p - p; let r = d.length().max(1e-3); if r > 9.0 { continue; } let sin = (R / r).min(1.0); if n.is_some_and(|n| n.dot(d) / r + sin < 0.02) { continue; } let w = l.i.dot(LUMA) / (r * r + 0.3); let mut k = h.n; if k == 8 { k = (0..8).min_by(|a, b| h.w[*a].total_cmp(&h.w[*b])).unwrap(); if h.w[k] >= w { continue; } } else { h.n += 1; } h.dir[k] = d / r; h.cos[k] = if r <= R { -1.0 } else { (1.0 - sin * sin).sqrt() }; h.w[k] = w; }
        let s: f32 = h.w[..h.n].iter().sum(); if s <= 0.0 { return None; } for w in &mut h.w[..h.n] { *w /= s; } Some(h)
    }
    /// Lamplight and firelight reflected by the first surface in a direction aimed at a lamp's surroundings; `pb` as in `window`.
    fn beside(&self, h: &Hot, p: Vec3, r: [f32; 3], pb: impl Fn(Vec3) -> f32, rng: &mut Rng, a: &mut Acc) -> Option<Vec3> {
        let d = h.pick(r[0], r[1], r[2]); let b = pb(d); if b <= 0.0 { return None; } let hit = self.bvh.closest(p, d, Self::to_ground(p, d).min(50.0))?; let t = &self.tris[hit.tri as usize]; let facing = t.n.dot(d) < 0.0; if !facing && t.chart >= 0 { return None; }
        let n = if facing { t.n } else { -t.n }; let l = if let Some(e) = self.seen(t, p + d * hit.t) { [Vec3::from_slice(&e[9..12]), Vec3::from_slice(&e[12..15])] } else { self.one_light(p + d * hit.t + n * 0.002, n, 0.08, rng) }; let k = t.albedo * (b / (b + h.pdf(d)) / PI); a.lamp += k * l[0]; a.fire += k * l[1]; Some(d)
    }
    fn aim(&self, p: Vec3, n: Option<Vec3>) -> Option<Aim> {
        let mut a = Aim { p, w: [0.0; MAXP], sum: 0.0 };
        for (i, q) in self.portals.iter().enumerate() {
            let d = q.mid - p; if (q.o - p).dot(q.n) < 1e-3 { continue; } let r2 = d.length_squared(); let c = n.map_or(1.0, |n| ((n.dot(d) + q.area.sqrt() * 0.5) / r2.sqrt()).clamp(0.0, 1.0)); if c <= 0.0 { continue; }
            let w = q.area * (d.dot(q.n) / r2.sqrt()).max(0.05) * c / (r2 + q.area); a.w[i] = w; a.sum += w;
        }
        (a.sum > 0.0).then_some(a)
    }
    /// Density with which `aimed` picks this direction, over all windows it passes through.
    fn aim_pdf(&self, a: &Aim, d: Vec3) -> f32 {
        let mut s = 0.0;
        for (q, w) in self.portals.iter().zip(&a.w) {
            if *w <= 0.0 { continue; } let c = d.dot(q.n); if c < 1e-5 { continue; } let t = (q.o - a.p).dot(q.n) / c; let h = a.p + d * t - q.o; let (x, y) = (h.dot(q.u) / q.u.length_squared(), h.dot(q.v) / q.v.length_squared());
            if (0.0..=1.0).contains(&x) && (0.0..=1.0).contains(&y) { s += w * t * t / (q.area * c); }
        } s / a.sum
    }
    fn aimed(&self, a: &Aim, r: f32, u: f32, v: f32) -> Vec3 { let mut k = r * a.sum; let mut at = 0; for (i, w) in a.w.iter().enumerate() { if *w > 0.0 { at = i; if k < *w { break; } k -= w; } } let q = &self.portals[at]; (q.o + q.u * u + q.v * v - a.p).normalize() }
    fn to_ground(o: Vec3, d: Vec3) -> f32 { if d.y < -1e-4 && o.y > 0.0 { -o.y / d.y } else { f32::MAX } }
    /// A ray that leaves the house: sky, or the ground out there.
    fn leave(&self, o: Vec3, d: Vec3, thr: Vec3, rng: &mut Rng, a: &mut Acc) {
        let l = thr.dot(LUMA); if d.y >= 0.0 { let w = sky_weights(d); for i in 0..5 { a.sky[i] += w[i] * l; } a.col += thr; return; }
        let p = o + d * Self::to_ground(o, d).min(1e4); let up = cosine(Vec3::Y, rng.f(), rng.f()); if !(p.y.abs() < 0.1 && self.bvh.blocked(p + Vec3::Y * 0.01, up, 30.0)) { a.sky[5] += l; a.col += thr; }
        let g = self.one_light(p + Vec3::Y * 0.01, Vec3::Y, 0.3, rng); a.lamp += thr * 0.2 * g[0] / PI;
    }
    /// Skylight straight through a window, by aiming at one. `pb` is the density with which a plain ray finds the same direction; the two ways share the work (balance heuristic).
    fn window(&self, aim: &Aim, thr: Vec3, r: [f32; 3], pb: impl Fn(Vec3) -> f32, rng: &mut Rng, a: &mut Acc) -> Option<Vec3> {
        let d = self.aimed(aim, r[0], r[1], r[2]); let b = pb(d); if b <= 0.0 { return None; } let k = b / (b + self.aim_pdf(aim, d));
        if self.bvh.blocked(aim.p, d, Self::to_ground(aim.p, d).min(300.0)) { return None; } self.leave(aim.p, d, thr * k, rng, a); Some(d)
    }
    /// Follow a ray through the scene and add up the radiance arriving along it. `pb` and `aim` tell how the ray was chosen.
    fn trace(&self, mut o: Vec3, mut d: Vec3, mut pb: f32, mut aim: Option<Aim>, hot: Option<&Hot>, rng: &mut Rng, back: &mut u32) -> Acc {
        let mut thr = Vec3::ONE; let mut a = Acc::default();
        for depth in 0..9 {
            let tg = Self::to_ground(o, d); let Some(h) = self.bvh.closest(o, d, tg.min(1e4)) else { let k = aim.as_ref().map_or(1.0, |m| pb / (pb + self.aim_pdf(m, d))); self.leave(o, d, thr * k, rng, &mut a); break };
            let t = &self.tris[h.tri as usize]; let facing = t.n.dot(d) < 0.0; if !facing && depth == 0 { *back += 1; } if !facing && t.chart >= 0 { break; }
            let n = if facing { t.n } else { -t.n }; let p = o + d * h.t + n * 0.002; thr *= t.albedo; let k = if depth == 0 { hot.map_or(1.0, |h| pb / (pb + h.pdf(d))) } else { 1.0 } / PI;
            if let Some(e) = self.seen(t, p) { let q = thr * Vec3::from_slice(&e[6..9]) / PI; let l = q.dot(LUMA); let mut sum = 0.0; for i in 0..6 { a.sky[i] += l * e[i]; sum += e[i]; } a.col += q * sum; a.lamp += thr * Vec3::from_slice(&e[9..12]) * k; a.fire += thr * Vec3::from_slice(&e[12..15]) * k; break; }
            let l = self.one_light(p, n, if depth == 0 { 0.08 } else { 0.4 }, rng); a.lamp += thr * l[0] * k; a.fire += thr * l[1] * k;
            aim = self.aim(p, Some(n)); if let Some(m) = &aim { let r = [rng.f(), rng.f(), rng.f()]; self.window(m, thr, r, |d| d.dot(n) / PI, rng, &mut a); }
            if depth > 1 { let q = thr.max_element().min(0.95); if rng.f() > q { break; } thr /= q; } o = p; d = cosine(n, rng.f(), rng.f()); pb = (d.dot(n) / PI).max(1e-6);
        } a
    }
    /// Irradiance at a lightmap texel (chart coordinates of its centre), and how unsure its sky, lamp and fire parts are (variance).
    pub fn texel(&self, c: &Chart, u: f32, v: f32, spp: u32, seed: u64) -> ([f32; TEXEL], [f32; 3]) {
        let mut rng = Rng::new(seed + 1); let n = c.n(); let mut half = [Acc::default(); 2]; let mut back = 0; let r: [f32; 10] = std::array::from_fn(|_| rng.f()); let g = |i: u32, k: usize, a: f32| (r[k] + i as f32 * a).fract();
        let at = |i: u32| { let (x, y) = (u + (g(i, 5, 0.618_034) - 0.5) * c.texel, v + (g(i, 6, 0.754_877_7) - 0.5) * c.texel); (if c.covers(x, y, -0.004) { c.at(x, y) } else { sample_point(c, u, v) }) + n * 0.003 };
        for i in 0..spp {
            let p = at(i); let h = &mut half[(i & 1) as usize]; let aim = if c.outside { None } else { self.aim(p, Some(n)) }; let hot = if c.outside { None } else { self.hot(p, Some(n)) }; let d = cosine(n, g(i, 0, 0.754_877_7), g(i, 1, 0.569_840_3)); h.add(&self.trace(p, d, (d.dot(n) / PI).max(1e-6), aim, hot.as_ref(), &mut rng, &mut back)); if let Some(b) = &hot { self.beside(b, p, [g(i, 7, 0.819_172_5), g(i, 8, 0.671_043_6), g(i, 9, 0.549_700_5)], |d| d.dot(n) / PI, &mut rng, h); }
            if let Some(m) = &aim { self.window(m, Vec3::ONE, [g(i, 2, 0.819_172_5), g(i, 3, 0.671_043_6), g(i, 4, 0.549_700_5)], |d| d.dot(n) / PI, &mut rng, h); }
            if i % 8 < 2 { for l in &self.lights { let q = l.p + sphere(rng.f(), rng.f()) * l.r; if let Some((e, d, r)) = self.light_at(l, p, Some(n), q) && e.dot(LUMA) > 1e-7 && !self.bvh.blocked(p, d, r - l.stop) { let e = e * (4.0 / PI); if l.fire { h.fire += e } else { h.lamp += e } } } }
        }
        let k = PI / spp as f32; let (la, lb) = (half[0].lums(), half[1].lums()); let var = std::array::from_fn(|j| ((la[j] - lb[j]) * k).powi(2)); let mut a = half[0]; a.add(&half[1]); let mut out = [0f32; TEXEL]; for j in 0..6 { out[j] = a.sky[j] * k; }
        let tot: f32 = a.sky.iter().sum(); let col = if tot > 1e-6 { a.col / tot } else { Vec3::ONE }; out[6..9].copy_from_slice(&col.to_array()); out[9..12].copy_from_slice(&(a.lamp * k).to_array()); out[12..15].copy_from_slice(&(a.fire * k).to_array());
        if back * 2 > spp { out = [f32::NAN; TEXEL]; } (out, var)
    }
    /// First-order spherical harmonics of the light around a point, per layer. NaN first when the point sits inside something.
    pub fn probe(&self, p: Vec3, spp: u32, seed: u64) -> [f32; PROBE] {
        let mut rng = Rng::new(seed + 77); let mut o = [0f32; PROBE]; let r: [f32; 8] = std::array::from_fn(|_| rng.f()); let g = |i: u32, k: usize, a: f32| (r[k] + i as f32 * a).fract(); let mut back = 0; let mut col = Vec3::ZERO; let mut tot = 0.0; let k = 4.0 * PI / spp as f32; let pb = 1.0 / (4.0 * PI); let aim = self.aim(p, None); let hot = self.hot(p, None);
        let mut put = |a: &Acc, d: Vec3| { let y = sh(d); for (j, y) in y.iter().enumerate() { for b in 0..6 { o[b * 4 + j] += a.sky[b] * y * k; } for c in 0..3 { o[27 + c * 4 + j] += a.lamp[c] * y * k; o[39 + c * 4 + j] += a.fire[c] * y * k; } } col += a.col; tot += a.sky.iter().sum::<f32>(); };
        for i in 0..spp { let d = sphere(g(i, 0, 0.754_877_7), g(i, 1, 0.569_840_3)); put(&self.trace(p, d, pb, aim, hot.as_ref(), &mut rng, &mut back), d); if let Some(b) = &hot { let mut a = Acc::default(); if let Some(d) = self.beside(b, p, [g(i, 5, 0.819_172_5), g(i, 6, 0.671_043_6), g(i, 7, 0.549_700_5)], |_| pb, &mut rng, &mut a) { put(&a, d); } } if let Some(m) = &aim { let mut a = Acc::default(); if let Some(d) = self.window(m, Vec3::ONE, [g(i, 2, 0.819_172_5), g(i, 3, 0.671_043_6), g(i, 4, 0.549_700_5)], |_| pb, &mut rng, &mut a) { put(&a, d); } } }
        for l in &self.lights { let m = 6; for _ in 0..m { let at = l.p + sphere(rng.f(), rng.f()) * l.r; if let Some((e, d, r)) = self.light_at(l, p, None, at) && !self.bvh.blocked(p, d, r - l.stop) { let y = sh(d); let b = if l.fire { 39 } else { 27 }; for a in 0..3 { for j in 0..4 { o[b + a * 4 + j] += e[a] * y[j] / m as f32; } } } } }
        let c = if tot > 1e-6 { col / tot } else { Vec3::ONE }; o[24..27].copy_from_slice(&c.to_array()); if back * 4 > spp { o[0] = f32::NAN; } o
    }
}
/// Real SH basis up to order 1: constant, x, y, z.
pub fn sh(d: Vec3) -> [f32; 4] { [0.282_095, 0.488_603 * d.x, 0.488_603 * d.y, 0.488_603 * d.z] }

// ---- where the samples are
pub struct Texels { pub at: Vec<u32>, pub chart: Vec<u32> } // atlas index and chart of every texel that belongs to a surface
pub fn texels(h: &House) -> Texels { let mut t = Texels { at: vec![], chart: vec![] }; for (ci, c) in h.b.charts.iter().enumerate() { for y in 0..c.th { for x in 0..c.tw { let (u, v) = chart_pos(c, x, y); if c.covers(u, v, c.texel * 0.75) { t.at.push((c.ay + y) * h.atlas.0 + c.ax + x); t.chart.push(ci as u32); } } } } t }
pub fn chart_pos(c: &Chart, x: u32, y: u32) -> (f32, f32) { let e = 0.004; ((x as f32 / (c.tw - 1) as f32 * c.w).clamp(e, (c.w - e).max(e)), (y as f32 / (c.th - 1) as f32 * c.h).clamp(e, (c.h - e).max(e))) }
/// The sample point: pulled inside the nearest existing cell, so that edge texels do not start inside a wall.
pub fn sample_point(c: &Chart, u: f32, v: f32) -> Vec3 { let e = 0.006; let inside = |x: f32, a: f32, b: f32| if b - a < 2.0 * e { (a + b) / 2.0 } else { x.clamp(a + e, b - e) }; let best = c.cells.iter().map(|q| (inside(u, q[0], q[2]), inside(v, q[1], q[3]))).min_by(|a, b| ((a.0 - u).powi(2) + (a.1 - v).powi(2)).total_cmp(&((b.0 - u).powi(2) + (b.1 - v).powi(2)))); let (u, v) = best.unwrap_or((u, v)); c.at(u, v) }
pub fn probes(h: &House) -> Vec<Vec3> { let mut v = vec![]; for r in &h.rooms { let (lo, hi) = (Vec3::from(r.lo) + 0.06, Vec3::from(r.hi) - 0.06); for z in 0..r.grid[2] { for y in 0..r.grid[1] { for x in 0..r.grid[0] { let t = Vec3::new(x as f32 / (r.grid[0] - 1) as f32, y as f32 / (r.grid[1] - 1) as f32, z as f32 / (r.grid[2] - 1) as f32); v.push(lo + (hi - lo) * t); } } } } v }

/// Take the noise out inside charts, as far as each texel's measured uncertainty allows, then spread values into the texels just outside each surface.
pub fn clean(h: &House, data: &mut [f32], var: &[[f32; 3]], t: &Texels) {
    let w = h.atlas.0 as usize; let hgt = h.atlas.1 as usize; let mut own = vec![-1i32; w * hgt]; let mut vr = vec![[0f32; 3]; w * hgt]; for ((a, c), v) in t.at.iter().zip(&t.chart).zip(var) { let a = *a as usize; own[a] = if data[a * TEXEL].is_nan() { -1 } else { *c as i32 }; vr[a] = *v; }
    let near = |own: &[i32], a: usize, step: i32, r: i32, f: &mut dyn FnMut(usize, usize, usize)| { let (x, y) = ((a % w) as i32, (a / w) as i32); for dy in -r..=r { for dx in -r..=r { let (qx, qy) = (x + dx * step, y + dy * step); if qx < 0 || qy < 0 || qx >= w as i32 || qy >= hgt as i32 { continue; } let b = qy as usize * w + qx as usize; if own[b] == own[a] { f(b, dx.unsigned_abs() as usize, dy.unsigned_abs() as usize); } } } };
    let live: Vec<usize> = t.at.iter().map(|&a| a as usize).filter(|&a| own[a] >= 0).collect(); let lums = |q: &[f32]| [q[..6].iter().sum::<f32>(), Vec3::new(q[9], q[10], q[11]).dot(LUMA), Vec3::new(q[12], q[13], q[14]).dot(LUMA)]; const G: [f32; 3] = [1.0, 0.66, 0.16]; const PARTS: [std::ops::Range<usize>; 3] = [0..9, 9..12, 12..15];
    let src = vr.clone(); for &a in &live { let mut s = [0f32; 3]; let mut n = 0.0; near(&own, a, 1, 3, &mut |b, _, _| { for k in 0..3 { s[k] += src[b][k]; } n += 1.0; }); vr[a] = s.map(|v| v / n); } // the variance of one texel, from two halves, is itself a poor guess: pool it
    // single texels far brighter than all around them are luck, not light
    { let src = data.to_vec(); for &a in &live { let l = lums(&src[a * TEXEL..(a + 1) * TEXEL]); let mut top = [[0f32; 2]; 3]; let mut n = 0; near(&own, a, 1, 1, &mut |b, _, _| { if b != a { n += 1; let q = lums(&src[b * TEXEL..(b + 1) * TEXEL]); for k in 0..3 { if q[k] > top[k][0] { top[k] = [q[k], top[k][0]]; } else if q[k] > top[k][1] { top[k][1] = q[k]; } } } }); if n < 4 { continue; } for k in 0..3 { let most = top[k][1] * 1.15; if l[k] > most && l[k] > 1e-9 { let f = most / l[k]; for i in PARTS[k].clone() { if k > 0 || i < 6 { data[a * TEXEL + i] *= f; } } vr[a][k] = vr[a][k].min((l[k] * 0.2).powi(2)); } } } }
    for step in [1i32, 2, 4] {
        let src = data.to_vec(); let vs = vr.clone(); let ls: Vec<[f32; 3]> = (0..own.len()).map(|a| if own[a] >= 0 { lums(&src[a * TEXEL..(a + 1) * TEXEL]) } else { [0.0; 3] }).collect(); let st = step as f32;
        for &a in &live {
            // the slope of the light here, so that a wall that grows darker towards a corner is not taken for a row of edges
            let lum = ls[a]; let ax = (a % w) as f32; let ay = (a / w) as f32; let mut slope = [[0f32; 2]; 3];
            for _ in 0..2 { let mut m = [[0f32; 9]; 3];
                near(&own, a, step, 3, &mut |b, _, _| { let (x, y) = ((b % w) as f32 - ax, (b / w) as f32 - ay); for k in 0..3 { let q = ls[b][k]; let d = q - lum[k] - slope[k][0] * x - slope[k][1] * y; let g = (-d * d / (8.0 * (vs[a][k] + vs[b][k]) + (0.1 * (lum[k] + q)).powi(2) + 1e-14)).exp(); for (m, v) in m[k].iter_mut().zip([1.0, x, y, x * x, x * y, y * y, q, q * x, q * y]) { *m += g * v; } } });
                for k in 0..3 { let q = m[k].map(|v| v / m[k][0].max(1e-9)); let (a, b, c) = (q[3] - q[1] * q[1] + 0.3 * st * st, q[4] - q[1] * q[2], q[5] - q[2] * q[2] + 0.3 * st * st); let (p, r) = (q[7] - q[1] * q[6], q[8] - q[2] * q[6]); let d = (a * c - b * b).max(1e-9); slope[k] = [(c * p - b * r) / d, (a * r - b * p) / d]; } }
            let mut acc = [0f32; TEXEL]; let mut ws = [0f32; 3]; let mut v2 = [0f32; 3]; let mut to = [0f32; 3];
            near(&own, a, step, 2, &mut |b, dx, dy| { let q = &src[b * TEXEL..(b + 1) * TEXEL]; let (x, y) = ((b % w) as f32 - ax, (b / w) as f32 - ay); let g = G[dx] * G[dy]; for k in 0..3 { let l = ls[b][k] - slope[k][0] * x - slope[k][1] * y; let d = l - lum[k]; let wt = g * (-d * d / (8.0 * (vs[a][k] + vs[b][k]) + (0.02 * (lum[k] + ls[b][k])).powi(2) + 1e-14)).exp(); ws[k] += wt; to[k] += l * wt; v2[k] += wt * wt * vs[b][k]; for i in PARTS[k].clone() { acc[i] += q[i] * wt; } } });
            for k in 0..3 { let q = ws[k].max(1e-9); let mean = if k == 0 { acc[..6].iter().sum::<f32>() } else { Vec3::from_slice(&acc[PARTS[k].clone()]).dot(LUMA) } / q; let f = if mean > 1e-12 { (to[k] / q / mean).clamp(0.5, 2.0) } else { 1.0 }; for i in PARTS[k].clone() { data[a * TEXEL + i] = acc[i] / q * if k == 0 && i >= 6 { 1.0 } else { f }; } vr[a][k] = v2[k] / (ws[k] * ws[k]).max(1e-18); }
        }
    }
    for c in &h.b.charts { for _ in 0..60 { let mut fill = vec![]; for y in 0..c.th as i32 { for x in 0..c.tw as i32 { let a = (c.ay as usize + y as usize) * w + c.ax as usize + x as usize; if own[a] >= 0 { continue; } let mut s = [0f32; TEXEL]; let mut n = 0.0; for (dx, dy) in [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, 1), (-1, 1), (1, -1)] { let (qx, qy) = (x + dx, y + dy); if qx < 0 || qy < 0 || qx >= c.tw as i32 || qy >= c.th as i32 { continue; } let b = (c.ay as usize + qy as usize) * w + c.ax as usize + qx as usize; if own[b] >= 0 { for i in 0..TEXEL { s[i] += data[b * TEXEL + i]; } n += 1.0; } } if n > 0.0 { fill.push((a, s.map(|v| v / n))); } } } if fill.is_empty() { break; } for (a, s) in fill { data[a * TEXEL..(a + 1) * TEXEL].copy_from_slice(&s); own[a] = 1; } } }
    for v in data.iter_mut() { if !v.is_finite() { *v = 0.0; } }
}
/// Give probes that sit inside furniture or walls the average of their good neighbours.
pub fn clean_probes(h: &House, d: &mut [f32]) { let mut base = 0; for r in &h.rooms { let g = r.grid.map(|v| v as i32); let id = |x: i32, y: i32, z: i32| base + ((z * g[1] + y) * g[0] + x) as usize; for _ in 0..6 { let mut fill = vec![]; for z in 0..g[2] { for y in 0..g[1] { for x in 0..g[0] { let a = id(x, y, z); if !d[a * PROBE].is_nan() { continue; } let mut s = [0f32; PROBE]; let mut n = 0.0; for (dx, dy, dz) in [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)] { let (p, q, t) = (x + dx, y + dy, z + dz); if p < 0 || q < 0 || t < 0 || p >= g[0] || q >= g[1] || t >= g[2] { continue; } let b = id(p, q, t); if !d[b * PROBE].is_nan() { let w = if dy == 1 { 3.0 } else { 1.0 }; for i in 0..PROBE { s[i] += d[b * PROBE + i] * w; } n += w; } } if n > 0.0 { fill.push((a, s.map(|v| v / n))); } } } } if fill.is_empty() { break; } for (a, s) in fill { d[a * PROBE..(a + 1) * PROBE].copy_from_slice(&s); } } base += (g[0] * g[1] * g[2]) as usize; } for v in d.iter_mut() { if !v.is_finite() { *v = 0.0; } } }

// ---- file: "GIB2", atlas w, h, probe count, key; then per chart and layer a scale (f32) and the texels as square roots in 10 bits; then the probes as half floats.
// Everything is stored as differences from the neighbours, small ones as small numbers, high and low bytes apart: that packs to a third of plain half floats.
pub fn half(v: f32) -> u16 { let b = v.to_bits(); let s = (b >> 16 & 0x8000) as u16; let e = (b >> 23 & 255) as i32 - 112; let m = b >> 13 & 0x3ff; if e <= 0 { if e < -10 { return s; } let m = (b & 0x7fffff | 0x800000) >> (14 - e); return s | m as u16; } if e >= 31 { return s | 0x7bff; } s | (e as u16) << 10 | m as u16 }
pub fn unhalf(h: u16) -> f32 { let s = ((h & 0x8000) as u32) << 16; let e = (h >> 10 & 31) as u32; let m = (h & 0x3ff) as u32; if e == 0 { let v = m as f32 * 5.960_464_5e-8; return f32::from_bits(v.to_bits() | s); } f32::from_bits(s | (e + 112) << 23 | m << 13) }
/// A fingerprint of the geometry, to refuse a bake made for an older version of the design.
pub fn key(h: &House) -> u32 { let mut k = 2166136261u32; let mut f = |v: u32| { k = (k ^ v).wrapping_mul(16777619); }; f(h.atlas.0); f(h.atlas.1); for c in &h.b.charts { for v in [c.o.x, c.o.y, c.o.z, c.w, c.h] { f((v * 500.0).round() as i32 as u32); } for q in &c.cells { for v in q { f((v * 500.0).round() as i32 as u32); } } } for r in &h.rooms { for g in r.grid { f(g); } } k }
/// Steps per texel value: outside only lamplight and the share of open sky count, and they do not need to be fine.
/// Undersides out of doors live on light from below, whose colour depends on what lies there (deck, ground), so they keep it like a room does.
fn soffit(c: &Chart) -> bool { c.outside && c.n().y < -0.5 }
fn steps(c: &Chart) -> f32 { if c.outside { 255.0 } else { 1023.0 } }
/// Second and third colour layers are stored as differences from the first: they share its pattern, noise included.
const fn follows(k: usize) -> bool { k > 6 && k % 3 != 0 }
/// What the neighbours to the left and above suggest for a texel: a flat slope, or the nearer one at an edge.
fn guess(v: &[i32], i: usize, w: usize) -> i32 { match (i % w > 0, i >= w) { (true, true) => { let (l, u, c) = (v[i - 1], v[i - w], v[i - w - 1]); if c >= l.max(u) { l.min(u) } else if c <= l.min(u) { l.max(u) } else { l + u - c } } (true, false) => v[i - 1], (false, true) => v[i - w], _ => 0 } }
/// Store a w-wide picture of whole numbers as differences from those guesses, and back.
fn pack(v: &[i32], w: usize, out: &mut Vec<u16>) { for i in 0..v.len() { let d = v[i] - guess(v, i, w); out.push(((d << 1) ^ (d >> 31)) as u16); } }
fn unpack(src: &[u8], at: usize, total: usize, n: usize, w: usize) -> Vec<i32> { let mut v = vec![0i32; n]; for i in 0..n { let z = ((src[at + i] as u32) << 8 | src[total + at + i] as u32) as i32; v[i] = ((z >> 1) ^ -(z & 1)) + guess(&v, i, w); } v }
fn planar(o: &mut Vec<u8>, v: &[u16]) { o.extend(v.iter().map(|x| (x >> 8) as u8)); o.extend(v.iter().map(|x| *x as u8)); }
pub fn save(h: &House, tex: &[f32], prb: &[f32]) -> Vec<u8> {
    let mut o = b"GIB2".to_vec(); let np = prb.len() / PROBE; let w = h.atlas.0 as usize; for v in [h.atlas.0, h.atlas.1, np as u32, key(h)] { o.extend(v.to_le_bytes()); } let mut q = vec![]; let mut lead: Vec<Vec<i32>> = vec![vec![]; h.b.charts.len()];
    for k in 0..TEXEL { for (ci, c) in h.b.charts.iter().enumerate() { let (tw, th) = (c.tw as usize, c.th as usize); let v: Vec<f32> = (0..tw * th).map(|i| tex[((c.ay as usize + i / tw) * w + c.ax as usize + i % tw) * TEXEL + k].max(0.0) * if c.outside && !soffit(c) && (6..9).contains(&k) { 0.0 } else { 1.0 }).collect(); let m = v.iter().fold(1e-9f32, |a, b| a.max(*b)); o.extend(m.to_le_bytes()); let v: Vec<i32> = v.iter().map(|x| ((x / m).sqrt() * steps(c)).round() as i32).collect(); if follows(k) { pack(&v.iter().zip(&lead[ci]).map(|(a, b)| a - b).collect::<Vec<_>>(), tw, &mut q); } else { pack(&v, tw, &mut q); lead[ci] = v; } } } planar(&mut o, &q);
    let mut q = vec![]; for k in 0..PROBE { pack(&(0..np).map(|i| (half(prb[i * PROBE + k]) >> 3) as i32).collect::<Vec<_>>(), np, &mut q); } planar(&mut o, &q); o
}
pub struct Baked { pub tex: Vec<f32>, pub prb: Vec<f32> }
pub fn load(h: &House, b: &[u8]) -> Result<Baked, String> {
    let u = |i: usize| b.get(i..i + 4).map_or(0, |s| u32::from_le_bytes(s.try_into().unwrap())); if b.get(..4) != Some(b"GIB2") { return Err("not a light file of this version".into()); } if (u(4), u(8)) != h.atlas || u(16) != key(h) { return Err("the light file was baked for another version of this design".into()); }
    let np = u(12) as usize; let w = h.atlas.0 as usize; let area: usize = h.b.charts.iter().map(|c| (c.tw * c.th) as usize).sum(); let nc = h.b.charts.len(); let s0 = 20; let t0 = s0 + nc * TEXEL * 4; let p0 = t0 + area * TEXEL * 2; if b.len() < p0 + np * PROBE * 2 { return Err("light file cut short".into()); }
    let mut tex = vec![0f32; w * h.atlas.1 as usize * TEXEL]; let mut prb = vec![0f32; np * PROBE]; let mut at = 0; let mut lead: Vec<Vec<i32>> = vec![vec![]; nc];
    for k in 0..TEXEL { for (ci, c) in h.b.charts.iter().enumerate() { let m = f32::from_bits(u(s0 + (k * nc + ci) * 4)); let (tw, n) = (c.tw as usize, (c.tw * c.th) as usize); let mut v = unpack(&b[t0..], at, area * TEXEL, n, tw); if follows(k) { for (a, b) in v.iter_mut().zip(&lead[ci]) { *a += b; } } else { lead[ci] = v.clone(); } for (i, v) in v.into_iter().enumerate() { let r = v as f32 / steps(c); tex[((c.ay as usize + i / tw) * w + c.ax as usize + i % tw) * TEXEL + k] = r * r * m; } at += n; } }
    for k in 0..PROBE { for (i, v) in unpack(&b[p0..], k * np, np * PROBE, np, np).into_iter().enumerate() { prb[i * PROBE + k] = unhalf((v as u16) << 3); } } Ok(Baked { tex, prb })
}

// ---- live part
/// The state of the light outside: radiance of the six sky parts, sun direction (towards it) and irradiance, and how bright lamps and fires are. With `auto`, rooms that daylight leaves dark have their lamps on.
#[derive(Clone, Debug)]
pub struct Sky { pub c: [Vec3; 6], pub sun_dir: Vec3, pub sun: Vec3, pub lamps: f32, pub fire: f32, pub auto: bool, /** take the time to aim at the sunlit patches (half a second); without it the bounce comes from the links alone, quick and a little cloudy */ pub fine: bool }
/// A sunlit patch as a light: place, the side it shines to, radiance times area, area.
struct Sunlit { p: Vec3, n: Vec3, e: Vec3, a: f32, /** things that are not walls glow on their far side too, as curtains do; solid ones stand in their own way */ both: bool }
struct Patch { chart: u32, base: u32, nx: u32, ny: u32, /** the grid with PAD more squares on each side, for walls and ceilings that go on in the next room; else empty */ pad: Vec<u32> }
const PAD: i32 = 4;
impl Patch {
    /// The point at a square of the grid, also beyond its edge where the surface goes on there.
    fn at(&self, x: i32, y: i32) -> Option<usize> { let (nx, ny) = (self.nx as i32, self.ny as i32); if x >= 0 && y >= 0 && x < nx && y < ny { return Some((self.base as i32 + y * nx + x) as usize); } if self.pad.is_empty() || x < -PAD || y < -PAD || x >= nx + PAD || y >= ny + PAD { return None; } let k = self.pad[((y + PAD) * (nx + 2 * PAD) + x + PAD) as usize]; (k != NONE).then_some(k as usize) }
}
/// Rooms that lie open to each other, found by short rays across the border they share. First: for each room the first room of its group of rooms joined by an open passage
/// (a closed door parts them); their lamps come up together at dusk. Second: the same for rooms so open that they are one space of about box shape; these share one reflection picture.
pub fn groups(h: &House) -> (Vec<u32>, Vec<u32>) {
    let tris: Vec<[Vec3; 3]> = h.b.occ.iter().filter(|o| o.chart >= -1 || h.b.movers[(-2 - o.chart) as usize].rest < 0.5).map(|o| o.p).collect(); let bvh = Bvh::build(&tris); let n = h.rooms.len(); let mut open: Vec<(f32, f32, usize, usize)> = vec![];
    for i in 0..n { for j in i + 1..n { let (p, q) = (&h.rooms[i], &h.rooms[j]); if p.outdoor || q.outdoor { continue; } let lo: [f32; 3] = std::array::from_fn(|k| p.lo[k].max(q.lo[k])); let hi: [f32; 3] = std::array::from_fn(|k| p.hi[k].min(q.hi[k]));
        for a in 0..3 { let (b, c) = ((a + 1) % 3, (a + 2) % 3); let gap = lo[a] - hi[a]; if !(-0.12..0.5).contains(&gap) || hi[b] - lo[b] < 0.3 || hi[c] - lo[c] < 0.3 { continue; }
            let (nb, nc) = (((hi[b] - lo[b]) / 0.13).ceil() as u32, ((hi[c] - lo[c]) / 0.13).ceil() as u32); let mut free = 0; let mut o = Vec3::ZERO; let mut d = Vec3::ZERO; d[a] = 1.0; o[a] = hi[a].min(lo[a]) - 0.15; let far = gap.abs() + 0.3;
            for y in 0..nb { for x in 0..nc { o[b] = lo[b] + (y as f32 + 0.5) / nb as f32 * (hi[b] - lo[b]); o[c] = lo[c] + (x as f32 + 0.5) / nc as f32 * (hi[c] - lo[c]); if !bvh.blocked(o, d, far) { free += 1; } } }
            let part = free as f32 / (nb * nc) as f32; open.push((part * (hi[b] - lo[b]) * (hi[c] - lo[c]), part, i, j)); } } }
    open.sort_by(|x, y| y.0.total_cmp(&x.0)); let (mut lamps, mut view): (Vec<u32>, Vec<u32>) = ((0..n as u32).collect(), (0..n as u32).collect()); let join = |g: &mut Vec<u32>, i: usize, j: usize| { let (a, b) = (g[i].min(g[j]), g[i].max(g[j])); for v in g.iter_mut() { if *v == b { *v = a; } } };
    let size = |lo: Vec3, hi: Vec3| (hi - lo).x * (hi - lo).y * (hi - lo).z;
    for &(area, part, i, j) in &open { if area > 1.2 { join(&mut lamps, i, j); }
        if area > 2.5 && part > 0.5 && view[i] != view[j] { let (mut lo, mut hi, mut sum) = (Vec3::MAX, Vec3::MIN, 0.0); for (k, r) in h.rooms.iter().enumerate() { if view[k] == view[i] || view[k] == view[j] { let (a, b) = (Vec3::from(r.lo), Vec3::from(r.hi)); lo = lo.min(a); hi = hi.max(b); sum += size(a, b); } } if size(lo, hi) < sum * 1.3 { join(&mut view, i, j); } } }
    (lamps, view)
}
pub struct Relight { joined: Vec<u32>, nl: usize, np: usize, scene: Scene, baked: Baked, patches: Vec<Patch>, pos: Vec<Vec3>, nrm: Vec<Vec3>, alb: Vec<Vec3>, ok: Vec<bool>, recv: Vec<u32>, links: Vec<u32>, probe_links: Vec<u32>, probe_dirs: Vec<[f32; 4]>, open: [[f32; 6]; 6], pub map: Vec<u16>, pub fire_map: Vec<u16>, pub vol: Vec<u16>, /* per room */ pub room_lamps: Vec<f32>, pub room_fire: Vec<f32>, pub room_day: Vec<f32>, tris0: u32, area: Vec<f32>, room: Vec<i16> }
const LINKS: usize = 112; const PLINKS: usize = 88; const NONE: u32 = u32::MAX;
fn axis_of(n: Vec3) -> usize { let a = n.abs(); if a.y > 0.7 { if n.y > 0.0 { 0 } else { 5 } } else if a.z > a.x { if n.z < 0.0 { 1 } else { 3 } } else if n.x > 0.0 { 2 } else { 4 } }
/// Find where a surface goes on in the room next to it (same plane, nothing between), so that the sun's bounce runs smoothly across the border.
fn go_on(h: &House, bvh: &Bvh, patches: &mut [Patch]) {
    let within = |c: &Chart, p: Vec3| { let q = c.uv_of(p); (q.x >= 0.0 && q.y >= 0.0 && q.x < c.w && q.y < c.h).then_some(q) };
    for i in 0..patches.len() { let c = &h.b.charts[patches[i].chart as usize]; if c.outside { continue; } let (nx, ny) = (patches[i].nx as i32, patches[i].ny as i32); let n = c.n();
        let near: Vec<usize> = (0..patches.len()).filter(|&j| { let d = &h.b.charts[patches[j].chart as usize]; j != i && !d.outside && d.n().dot(n) > 0.999 && (d.o - c.o).dot(n).abs() < 0.02 }).collect(); if near.is_empty() { continue; }
        let mut pad = vec![NONE; ((nx + 2 * PAD) * (ny + 2 * PAD)) as usize]; let mut any = false; let place = |x: i32, y: i32| c.at((x as f32 + 0.5) / nx as f32 * c.w, (y as f32 + 0.5) / ny as f32 * c.h) + n * 0.03;
        for y in -PAD..ny + PAD { for x in -PAD..nx + PAD { if x >= 0 && y >= 0 && x < nx && y < ny { continue; } let p = place(x, y); let Some((j, q)) = near.iter().find_map(|&j| within(&h.b.charts[patches[j].chart as usize], p).map(|q| (j, q))) else { continue }; let from = place(x.clamp(0, nx - 1), y.clamp(0, ny - 1)); let d = p - from; let r = d.length(); if bvh.blocked(from, d / r, r) { continue; }
            let (t, e) = (&patches[j], &h.b.charts[patches[j].chart as usize]); pad[((y + PAD) * (nx + 2 * PAD) + x + PAD) as usize] = t.base + ((q.y / e.h * t.ny as f32) as u32).min(t.ny - 1) * t.nx + ((q.x / e.w * t.nx as f32) as u32).min(t.nx - 1); any = true; } }
        if any { patches[i].pad = pad; } }
}
impl Relight {
    pub fn new(h: &House, scene: Scene, baked: Baked) -> Relight { Self::with_links(h, scene, baked, LINKS, PLINKS) }
    /// `nl` rays from every patch and `np` from every probe find what throws the sun's light there.
    pub fn with_links(h: &House, scene: Scene, baked: Baked, nl: usize, np: usize) -> Relight {
        let (mut patches, mut pos, mut nrm, mut alb, mut ok) = (vec![], vec![], vec![], vec![], vec![]); let mut recv = vec![];
        for (i, c) in h.b.charts.iter().enumerate() { let base = pos.len() as u32; let s = if c.outside { 0.6 } else { 0.28 }; let (nx, ny) = (((c.w / s).ceil() as u32).max(1), ((c.h / s).ceil() as u32).max(1)); for y in 0..ny { for x in 0..nx { let (u, v) = ((x as f32 + 0.5) / nx as f32 * c.w, (y as f32 + 0.5) / ny as f32 * c.h); let good = c.covers(u, v, s * 0.5); if good { recv.push(pos.len() as u32); } pos.push(sample_point(c, u, v) + c.n() * 0.004); nrm.push(c.n()); alb.push(c.albedo); ok.push(good); } } patches.push(Patch { chart: i as u32, base, nx, ny, pad: vec![] }); }
        go_on(h, &scene.bvh, &mut patches);
        let tris0 = pos.len() as u32; for (t, g) in scene.tris.iter().zip(&scene.geo) { pos.push((g[0] + g[1] + g[2]) / 3.0 + t.n * 0.004); nrm.push(t.n); alb.push(t.albedo); ok.push(t.chart < 0); }
        let inside = |p: Vec3| h.rooms.iter().position(|r| !r.outdoor && (0..3).all(|k| p[k] > r.lo[k] - 0.05 && p[k] < r.hi[k] + 0.05)).map_or(-1, |i| i as i16); let mut area = vec![0f32; pos.len()]; let mut room = vec![-1i16; pos.len()];
        for q in &patches { let c = &h.b.charts[q.chart as usize]; for i in q.base..q.base + q.nx * q.ny { area[i as usize] = c.w * c.h / (q.nx * q.ny) as f32; room[i as usize] = if c.outside { -1 } else { c.room as i16 }; } } for (i, g) in scene.geo.iter().enumerate() { area[tris0 as usize + i] = (g[1] - g[0]).cross(g[2] - g[0]).length() / 2.0; room[tris0 as usize + i] = inside(pos[tris0 as usize + i]); }
        let mut rl = Relight { joined: groups(h).0, nl, np, area, room, scene, baked, patches, pos, nrm, alb, ok, recv, links: vec![], probe_links: vec![], probe_dirs: vec![], open: [[0.0; 6]; 6], map: vec![0; (h.atlas.0 * h.atlas.1 * 4) as usize], fire_map: vec![0; (h.atlas.0 * h.atlas.1 * 4) as usize], vol: vec![], room_lamps: vec![], room_fire: vec![], room_day: vec![], tris0 };
        let mut rng = Rng::new(5); let all = std::mem::take(&mut rl.recv); let mut outside = vec![false; rl.pos.len()]; for q in &rl.patches { if h.b.charts[q.chart as usize].outside { for i in q.base..q.base + q.nx * q.ny { outside[i as usize] = true; } } }
        for r in all { let i = r as usize; let (r0, r1) = (rng.f(), rng.f()); let at = rl.links.len(); // out of doors most places face open land and get no light from the house
            for k in 0..nl { if k == 16 && outside[i] && rl.links[at..].iter().all(|l| *l == NONE) { break; } let d = cosine(rl.nrm[i], (r0 + k as f32 * 0.754_877_7).fract(), (r1 + k as f32 * 0.569_840_3).fract()); let l = rl.link(h, rl.pos[i], d); rl.links.push(l); }
            if rl.links.len() - at < nl { rl.links.truncate(at); } else { rl.recv.push(r); } }
        for k in 0..np { rl.probe_dirs.push(sh(sphere((k as f32 + 0.5) / np as f32, (k as f32 * 0.618_034).fract()))); } for p in probes(h) { for k in 0..np { let l = rl.link(h, p, sphere((k as f32 + 0.5) / np as f32, (k as f32 * 0.618_034).fract())); rl.probe_links.push(l); } }
        for (a, n) in [Vec3::Y, -Vec3::Z, Vec3::X, Vec3::Z, -Vec3::X, -Vec3::Y].into_iter().enumerate() { let m = 4096; for i in 0..m { let w = sky_weights(cosine(n, (i as f32 + 0.5) / m as f32, (i as f32 * 0.618_034).fract())); for k in 0..6 { rl.open[a][k] += w[k] * PI / m as f32; } } }
        rl.vol = vec![0; rl.probe_links.len() / np * 12]; rl
    }
    fn link(&self, h: &House, p: Vec3, d: Vec3) -> u32 { let Some(hit) = self.scene.bvh.closest(p, d, 60.0) else { return NONE }; if d.y < 0.0 && -p.y / d.y < hit.t && p.y > 0.0 { return NONE; } let t = &self.scene.tris[hit.tri as usize]; if t.chart < 0 { return self.tris0 + hit.tri; } if t.n.dot(d) >= 0.0 { return NONE; } let q = &self.patches[t.chart as usize]; let c = &h.b.charts[q.chart as usize]; let uv = c.uv_of(p + d * hit.t); q.base + ((uv.y / c.h * q.ny as f32) as u32).min(q.ny - 1) * q.nx + ((uv.x / c.w * q.nx as f32) as u32).min(q.nx - 1) }
    /// Work out the lightmaps and volumes for a sky. Results are in `map` (rgb light, a open-sky ratio), `fire_map` and `vol`, as half floats.
    pub fn solve(&mut self, h: &House, s: &Sky) {
        // indoors the camera is balanced for the room: grass and blue sky tint it less than they would a grey card
        let mut s = s.clone(); for (k, c) in s.c.iter_mut().enumerate() { *c = c.lerp(Vec3::splat(c.dot(LUMA)), if k == 5 { 0.2 } else { 0.3 }); } let s = &s;
        let n = self.pos.len(); let mut direct = vec![Vec3::ZERO; n]; let sun_on = s.sun.max_element() > 1e-5 && s.sun_dir.y > 0.0; let mut bounce = vec![Vec3::ZERO; n]; let mut lit: Vec<Vec<Sunlit>> = vec![];
        if sun_on { for i in 0..n { if !self.ok[i] { continue; } let mut nn = self.nrm[i]; let mut c = nn.dot(s.sun_dir); if i as u32 >= self.tris0 && c < 0.0 { nn = -nn; c = -c; } if c > 0.0 && !self.scene.bvh.blocked(self.pos[i] + nn * 0.004, s.sun_dir, 200.0) { direct[i] = s.sun * c * 0.85; } }
            if s.fine {
                // each room's own sunlit patches are aimed at; what lies outside it shines in through windows and doorways only and is left to the links
                lit = self.sunlit(h, s, &direct); let gather = |j: usize, f: &dyn Fn(usize) -> Vec3| { let mut e = Vec3::ZERO; for &l in &self.links[j * self.nl..(j + 1) * self.nl] { if l != NONE { e += f(l as usize); } } e * (PI / self.nl as f32) };
                let first: Vec<Vec3> = self.recv.iter().enumerate().map(|(j, &r)| { let i = r as usize; let own = self.room[i]; let far = gather(j, &|l| if own >= 0 && self.room[l] == own { Vec3::ZERO } else { self.alb[l] * direct[l] / PI }); if own < 0 { far } else { far + self.shine(&lit[own as usize], self.pos[i], Some(self.nrm[i]), |_, _| {}) } }).collect();
                for (j, &r) in self.recv.iter().enumerate() { bounce[r as usize] = first[j]; }
                for _ in 0..2 { let out: Vec<Vec3> = (0..n).map(|i| self.alb[i] * bounce[i] / PI).collect(); for (j, &r) in self.recv.iter().enumerate() { bounce[r as usize] = first[j] + gather(j, &|l| out[l]); } }
            } else { for _ in 0..3 { let out: Vec<Vec3> = (0..n).map(|i| self.alb[i] * (direct[i] + bounce[i]) / PI).collect(); for (j, &r) in self.recv.iter().enumerate() { let mut e = Vec3::ZERO; for &l in &self.links[j * self.nl..(j + 1) * self.nl] { if l != NONE { e += out[l as usize]; } } bounce[r as usize] = e * (PI / self.nl as f32); } } } }
        let from = |l: usize, room: i16| self.alb[l] * (bounce[l] + if s.fine && room >= 0 && self.room[l] == room { Vec3::ZERO } else { direct[l] }) / PI; let w = h.atlas.0 as usize; let sm = self.smooth(&bounce, &from);
        // volumes: daylight first, because it decides about the lamps of each room
        let np = self.vol.len() / 12; let mut day = vec![[0f32; 12]; np]; let at = if s.fine && sun_on { probes(h) } else { vec![] }; let whose: Vec<usize> = h.rooms.iter().enumerate().flat_map(|(i, r)| std::iter::repeat_n(i, (r.grid[0] * r.grid[1] * r.grid[2]) as usize)).collect();
        for (p, o) in day.iter_mut().enumerate() {
            let b = &self.baked.prb[p * PROBE..(p + 1) * PROBE]; for j in 0..4 { let mut e = Vec3::ZERO; for k in 0..6 { e += s.c[k] * b[k * 4 + j]; } for a in 0..3 { o[a * 4 + j] = e[a] * b[24 + a]; } }
            if let Some(q) = at.get(p) { self.shine(&lit[whose[p]], *q, None, |d, e| { let y = sh(d); for a in 0..3 { for j in 0..4 { o[a * 4 + j] += e[a] * y[j]; } } }); }
            if sun_on { let k = 4.0 * PI / self.np as f32; for i in 0..self.np { let l = self.probe_links[p * self.np + i]; if l != NONE { let c = from(l as usize, if s.fine { whose[p] as i16 } else { -1 }); if c.max_element() > 0.0 { let y = self.probe_dirs[i]; for a in 0..3 { for j in 0..4 { o[a * 4 + j] += c[a] * y[j] * k; } } } } } }
        }
        self.room_lamps.clear(); self.room_fire.clear(); self.room_day.clear(); let evening = if s.auto { ((s.lamps - 0.6) / 0.4).clamp(0.0, 1.0) } else { 0.0 }; let mut base = 0;
        // daylight, lamplight and firelight there is on average, over all rooms that lie open to each other: a border without a wall must not show
        let count = |r: &crate::house::RoomInfo| (r.grid[0] * r.grid[1] * r.grid[2]) as usize; let mut have = vec![[0f32; 4]; h.rooms.len()];
        for (r, &g) in h.rooms.iter().zip(&self.joined) { let n = count(r); let v = (r.hi[0] - r.lo[0]) * (r.hi[1] - r.lo[1]) * (r.hi[2] - r.lo[2]) / n as f32; let mean = |at: usize| (base..base + n).map(|p| { let b = &self.baked.prb[p * PROBE + at..]; Vec3::new(b[0], b[4], b[8]).dot(LUMA) }).sum::<f32>() * 0.886 * v;
            let e = day[base..base + n].iter().map(|o| Vec3::new(o[0], o[4], o[8]).dot(LUMA)).sum::<f32>() * 0.886 * v; self.room_day.push(e / (v * n as f32)); let q = &mut have[g as usize]; q[0] += e; q[1] += mean(27); q[2] += mean(39); q[3] += v * n as f32; base += n; }
        base = 0; for (r, &g) in h.rooms.iter().zip(&self.joined) { let n = count(r); let q = have[g as usize].map(|v| v / have[g as usize][3]); let e = q[0]; let t = ((e - 0.012) / 0.025).clamp(0.0, 1.0); let dark = if s.auto && !r.outdoor { 1.0 - t * t * (3.0 - 2.0 * t) } else { 0.0 };
            // at dusk a photographer waits until lamps and the last daylight balance; here the lamps come up to meet it
            let lift = |have: f32, want: f32| if have > 1e-6 && !r.outdoor { 1.0 + ((want * e / have).clamp(1.0, 3.5) - 1.0) * evening } else { 1.0 };
            let level = s.lamps.max(dark) * lift(q[1], 1.8); let fire = s.fire * lift(q[2], 0.7); self.room_lamps.push(level); self.room_fire.push(fire);
            for p in base..base + n { let b = &self.baked.prb[p * PROBE..(p + 1) * PROBE]; for a in 0..3 { for j in 0..4 { let i = a * 4 + j; self.vol[p * 12 + i] = half(day[p][i] + b[27 + i] * level + b[39 + i] * fire); } } } base += n; }
        for q in &self.patches { let c = &h.b.charts[q.chart as usize]; let lamps = if c.room >= 0 { self.room_lamps[c.room as usize] } else { s.lamps }; let fire = if c.room >= 0 { self.room_fire[c.room as usize] } else { s.fire }; let under = soffit(c); let open = &self.open[axis_of(c.n())]; let eo: f32 = (0..6).map(|k| open[k] * s.c[k].dot(LUMA)).sum::<f32>().max(1e-9);
            for y in 0..c.th { for x in 0..c.tw { let a = (c.ay + y) as usize * w + (c.ax + x) as usize; let t = &self.baked.tex[a * TEXEL..(a + 1) * TEXEL]; let mut e = Vec3::ZERO; for k in 0..6 { e += s.c[k] * t[k]; } let lamp = Vec3::new(t[9], t[10], t[11]) * lamps; let mut alpha = 1.0; let mut v = if !c.outside { e * Vec3::new(t[6], t[7], t[8]) + lamp } else { alpha = if under { 0.0 } else { (e.dot(LUMA) / eo).clamp(0.0, 1.0) }; lamp + Vec3::new(t[12], t[13], t[14]) * fire * 0.8 + if under { e * Vec3::new(t[6], t[7], t[8]) } else { Vec3::ZERO } }; if sun_on { let (fx, fy) = (x as f32 / (c.tw - 1) as f32 * q.nx as f32 - 0.5, y as f32 / (c.th - 1) as f32 * q.ny as f32 - 0.5); let (x0, y0) = (fx.floor(), fy.floor()); let (tx, ty) = (fx - x0, fy - y0); let g = |i: f32, j: f32| { let (i, j) = (i as i32, j as i32); let k = q.at(i, j).filter(|&k| self.ok[k]).unwrap_or_else(|| (q.base as i32 + j.clamp(0, q.ny as i32 - 1) * q.nx as i32 + i.clamp(0, q.nx as i32 - 1)) as usize); sm[k] }; v += g(x0, y0).lerp(g(x0 + 1.0, y0), tx).lerp(g(x0, y0 + 1.0).lerp(g(x0 + 1.0, y0 + 1.0), tx), ty); }
                let o = &mut self.map[a * 4..a * 4 + 4]; o[0] = half(v.x); o[1] = half(v.y); o[2] = half(v.z); o[3] = half(alpha); if !c.outside { let f = &mut self.fire_map[a * 4..a * 4 + 4]; f[0] = half(t[12] * fire); f[1] = half(t[13] * fire); f[2] = half(t[14] * fire); f[3] = 0x3c00; } } } }
    }
    /// What the sun lights in each room. Many patches are stood for by a few, picked evenly along their total power.
    fn sunlit(&self, h: &House, s: &Sky, direct: &[Vec3]) -> Vec<Vec<Sunlit>> {
        let all: Vec<(usize, f32)> = (0..direct.len()).filter_map(|i| { let w = (self.alb[i] * direct[i]).dot(LUMA) * self.area[i]; (w > 1e-7).then_some((i, w)) }).collect();
        (0..h.rooms.len()).map(|r| { let mut out = vec![];
            let set: Vec<(usize, f32)> = all.iter().copied().filter(|(i, _)| self.room[*i] == r as i16).collect(); let total: f32 = set.iter().map(|v| v.1).sum(); const MOST: usize = 96;
            let mut put = |i: usize, k: f32| { let nn = if self.nrm[i].dot(s.sun_dir) < 0.0 { -self.nrm[i] } else { self.nrm[i] }; out.push(Sunlit { both: i as u32 >= self.tris0, p: self.pos[i], n: nn, e: self.alb[i] * direct[i] * (self.area[i] * k / PI), a: self.area[i] * k }); };
            if set.len() <= MOST { for (i, _) in &set { put(*i, 1.0); } } else { let step = total / MOST as f32; let mut sum = 0.0; let mut next = step * 0.5; for (i, w) in &set { sum += w; let mut m = 0; while next < sum { m += 1; next += step; } if m > 0 { put(*i, m as f32 * step / w); } } }
            out }).collect()
    }
    /// Light from sunlit patches at a point: irradiance with a normal; without one, `f` gets the direction and strength of each.
    fn shine(&self, lit: &[Sunlit], p: Vec3, n: Option<Vec3>, mut f: impl FnMut(Vec3, Vec3)) -> Vec3 {
        let mut sum = Vec3::ZERO; for q in lit { let d = q.p - p; let r2 = d.length_squared(); let r = r2.sqrt().max(1e-4); let d = d / r; let ci = -d.dot(q.n); let ci = if q.both { ci.abs() } else { ci }; if ci <= 0.0 { continue; } let c = n.map_or(1.0, |n| n.dot(d)); if c <= 0.0 { continue; } let e = q.e * (ci * c / (r2 + q.a / PI)); if e.max_element() < 2e-6 { continue; } if r > 0.05 && self.scene.bvh.blocked(p, d, r - 0.012) { continue; } sum += e; f(d, e); } sum
    }
    /// Take the noise of the few links per point out of the sun's bounce: a blur inside each chart, as far as each point's own uncertainty allows.
    fn smooth(&self, b: &[Vec3], from: &dyn Fn(usize, i16) -> Vec3) -> Vec<Vec3> {
        let mut o = b.to_vec(); let mut var = vec![0f32; b.len()]; let mut top = 0f32;
        for (j, &r) in self.recv.iter().enumerate() { let (mut s, mut q) = (0f32, 0f32); for &l in &self.links[j * self.nl..(j + 1) * self.nl] { if l != NONE { let v = from(l as usize, self.room[r as usize]).dot(LUMA); s += v; q += v * v; } } let n = self.nl as f32; let m = s / n; var[r as usize] = (q / n - m * m).max(0.0) / n * PI * PI; top = top.max(m); }
        if top <= 0.0 { return o; }
        for step in [1i32, 2, 4] { let src = o.clone(); let vs = var.clone(); for q in &self.patches { if q.nx * q.ny < 2 { continue; } for y in 0..q.ny as i32 { for x in 0..q.nx as i32 {
            let i = q.at(x, y).unwrap(); let known = self.ok[i]; let li = src[i].dot(LUMA); let (mut s, mut w, mut v) = (Vec3::ZERO, 0f32, 0f32);
            for dy in -1..=1 { for dx in -1..=1 { let (a, c) = (x + dx * step, y + dy * step); let Some(k) = q.at(a, c) else { continue }; if !self.ok[k] { continue; } let lk = src[k].dot(LUMA); let mut g = if dx == 0 { 2.0 } else { 1.0 } * if dy == 0 { 2.0 } else { 1.0 }; if known { g *= (-(lk - li).powi(2) / (3.0 * (vs[i] + vs[k]) + (0.06 * (li + lk)).powi(2) + 1e-14)).exp(); } s += src[k] * g; w += g; v += g * g * vs[k]; } }
            if w > 0.0 { o[i] = s / w; var[i] = v / (w * w); }
        } } } } o
    }
}
#[cfg(test)]
mod tests { use super::*;
    #[test] fn differences_come_back() { let v: Vec<i32> = (0..35).map(|i| (i * 7919) % 2048).collect(); let mut q = vec![]; pack(&v, 7, &mut q); let mut b = vec![]; planar(&mut b, &q); assert_eq!(unpack(&b, 0, 35, 35, 7), v); }
    #[test] fn halves() { for v in [0.0f32, 1.0, -0.37, 3e-5, 900.0] { assert!((unhalf(half(v)) - v).abs() <= v.abs() * 0.001 + 1e-7); } }
}
