//! Light. Two halves share one ray-traced scene:
//!  - the *bake* (native, offline): for every lightmap texel and volume probe, how much light arrives from each of six parts of the sky and
//!    ground, from the lamps, and from fires, through any number of bounces. Independent of weather and hour, so one file serves them all;
//!  - the *relight* (wasm, in a worker): mixes those layers for the current sky and solves the bounced sunlight live, for any sun direction.
//! Units: sky irradiance of a clear noon = 1 (about 15 000 lux). Radiance L = 1 from the whole sky gives irradiance pi.
use crate::{bvh::Bvh, house::*, mesh::Chart};
use glam::Vec3;
use std::f32::consts::PI;

/// Raise when the baker's results change, so that old light files are made again.
pub const VERSION: u32 = 2;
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
fn kelvin(k: f32) -> Vec3 { let t = (k / 100.0).clamp(10.0, 100.0); let r = if t <= 66.0 { 1.0 } else { (329.7 * (t - 60.0).powf(-0.1332) / 255.0).min(1.0) }; let g = if t <= 66.0 { (99.47 * t.ln() - 161.12) / 255.0 } else { 288.12 * (t - 60.0).powf(-0.0755) / 255.0 }; let b = if t >= 66.0 { 1.0 } else if t <= 19.0 { 0.0 } else { (138.52 * (t - 10.0).ln() - 305.04) / 255.0 }; let c = Vec3::new(r, g.clamp(0.0, 1.0), b.clamp(0.0, 1.0)); let c = Vec3::new(c.x.powf(2.2), c.y.powf(2.2), c.z.powf(2.2)); let c = c.lerp(Vec3::splat(c.dot(LUMA)), 0.25); c / c.dot(LUMA) } // the eye adapts to lamplight: a little of its colour is taken out
pub const LUMA: Vec3 = Vec3::new(0.2126, 0.7152, 0.0722);

struct Light { p: Vec3, dir: Vec3, i: Vec3, cone: f32, fire: bool, r: f32, stop: f32 }
pub struct TriData { pub n: Vec3, pub albedo: Vec3, pub chart: i32 }
pub struct Scene { pub bvh: Bvh, pub tris: Vec<TriData>, pub geo: Vec<[Vec3; 3]>, lights: Vec<Light>, pub arch: usize }

/// A coarse coloured model, from the .prx files the packer writes.
pub struct Proxy { pub v: Vec<Vec3>, pub t: Vec<[u32; 3]>, pub c: Vec<[u8; 4]> }
impl Proxy { pub fn parse(b: &[u8]) -> Option<Proxy> { let u = |i: usize| b.get(i..i + 4).map(|s| u32::from_le_bytes(s.try_into().unwrap())); let f = |i: usize| f32::from_bits(u(i).unwrap_or(0)); if u(0)? != 0x31585250 { return None; } let (nv, nt) = (u(4)? as usize, u(8)? as usize); if b.len() < 12 + nv * 12 + nt * 16 { return None; } let ti = 12 + nv * 12; let ci = ti + nt * 12; Some(Proxy { v: (0..nv).map(|i| Vec3::new(f(12 + i * 12), f(16 + i * 12), f(20 + i * 12))).collect(), t: (0..nt).map(|i| [u(ti + i * 12).unwrap(), u(ti + i * 12 + 4).unwrap(), u(ti + i * 12 + 8).unwrap()]).collect(), c: (0..nt).map(|i| b[ci + i * 4..ci + i * 4 + 4].try_into().unwrap()).collect() }) } }

impl Scene {
    pub fn new(h: &House, proxies: &std::collections::HashMap<String, Proxy>) -> Scene {
        let mut geo = vec![]; let mut tris = vec![]; let mut add = |p: [Vec3; 3], albedo: Vec3, chart: i32| { let n = (p[1] - p[0]).cross(p[2] - p[0]); if n.length_squared() > 1e-14 { geo.push(p); tris.push(TriData { n: n.normalize(), albedo, chart }); } };
        for o in &h.b.occ { if o.chart >= -1 { add(o.p, o.albedo, o.chart); } else if h.b.movers[(-2 - o.chart) as usize].rest < 0.5 { add(o.p, o.albedo, -1); } } let arch = h.b.occ.len();
        for it in &h.items { let Some(px) = proxies.get(&it.m) else { continue }; let m = glam::Mat4::from_cols_array(&it.mat); let flip = m.determinant() < 0.0; let v: Vec<Vec3> = px.v.iter().map(|&p| m.transform_point3(p)).collect(); for (t, c) in px.t.iter().zip(&px.c) { if c[3] == 2 { continue; } let g = |i: usize| (c[i] as f32 / 255.0).powf(2.2); let p = [v[t[0] as usize], v[t[1] as usize], v[t[2] as usize]]; add(if flip { [p[0], p[2], p[1]] } else { p }, Vec3::new(g(0), g(1), g(2)).min(Vec3::splat(0.85)), -1); } }
        let lights = h.lamps.iter().map(|l| { let c = kelvin(l.k); let half = l.cone.to_radians(); let solid = if l.cone > 0.0 { 2.0 * PI * (1.0 - half.cos()) * 1.25 } else { 4.0 * PI }; Light { p: l.p.into(), dir: Vec3::from(l.dir), i: c * l.lm * LUX / solid, cone: half, fire: l.fire, r: if l.fire { 0.16 } else { 0.05 }, stop: if l.fire { 0.4 } else { 0.1 } } }).collect();
        Scene { bvh: Bvh::build(&geo), tris, geo, lights, arch }
    }
    /// Unshadowed irradiance of a light at a point; None below the horizon.
    fn light_at(&self, l: &Light, p: Vec3, n: Option<Vec3>, at: Vec3) -> Option<(Vec3, Vec3, f32)> { let d = at - p; let r2 = d.length_squared().max(0.01); let r = r2.sqrt(); let d = d / r; let c = n.map_or(1.0, |n| n.dot(d)); if c <= 0.0 { return None; } let s = if l.cone > 0.0 { let a = (-d).dot(l.dir); let (o, i) = (l.cone.cos(), (l.cone * 0.7).cos()); let t = ((a - o) / (i - o).max(1e-4)).clamp(0.0, 1.0); t * t * (3.0 - 2.0 * t) * 1.0 + 0.012 } else { 1.0 }; Some((l.i * (s * c / r2), d, r)) }
    /// One light chosen by its likely contribution: [lamps, fire].
    fn one_light(&self, p: Vec3, n: Vec3, rng: &mut Rng) -> [Vec3; 2] {
        let mut out = [Vec3::ZERO; 2]; let mut sum = 0.0; let mut pick = None; for l in &self.lights { if let Some((e, _, _)) = self.light_at(l, p, Some(n), l.p) { let w = e.dot(LUMA); sum += w; if rng.f() * sum < w { pick = Some((l, w)); } } }
        if let Some((l, w)) = pick { let at = l.p + sphere(rng.f(), rng.f()) * l.r; if let Some((e, d, r)) = self.light_at(l, p, Some(n), at) && !self.bvh.blocked(p, d, r - l.stop) { out[l.fire as usize] = e * (sum / w); } } out
    }
    /// Follow a ray through the scene. Returns sky[6] (luminance), sky colour sum, lamps, fire: radiance arriving along it.
    fn trace(&self, mut o: Vec3, mut d: Vec3, rng: &mut Rng, back: &mut u32) -> ([f32; 6], Vec3, Vec3, Vec3) {
        let mut thr = Vec3::ONE; let (mut sky, mut col, mut lamp, mut fire) = ([0f32; 6], Vec3::ZERO, Vec3::ZERO, Vec3::ZERO);
        for depth in 0..7 {
            let hit = self.bvh.closest(o, d, 1e4); let tg = if d.y < -1e-4 { -o.y / d.y } else { f32::MAX }; let tg = if tg < 0.0 { f32::MAX } else { tg };
            match hit { Some(h) if h.t < tg => { let t = &self.tris[h.tri as usize]; let facing = t.n.dot(d) < 0.0; if !facing && t.chart >= 0 { if depth == 0 { *back += 1; } break; } let n = if facing { t.n } else { -t.n }; if !facing && depth == 0 { *back += 1; } let p = o + d * h.t + n * 0.002; thr *= t.albedo; let l = self.one_light(p, n, rng); lamp += thr * l[0] / PI; fire += thr * l[1] / PI; if depth > 1 { let q = thr.max_element().min(0.95); if rng.f() > q { break; } thr /= q; } o = p; d = cosine(n, rng.f(), rng.f()); }
                _ => { let l = thr.dot(LUMA); if d.y >= 0.0 { let w = sky_weights(d); for i in 0..5 { sky[i] += w[i] * l; } col += thr; } else { let p = o + d * tg; let up = cosine(Vec3::Y, rng.f(), rng.f()); let near = p.y.abs() < 0.1 && self.bvh.blocked(p + Vec3::Y * 0.01, up, 30.0); if !near { sky[5] += l; col += thr; } let g = self.one_light(p + Vec3::Y * 0.01, Vec3::Y, rng); lamp += thr * 0.2 * g[0] / PI; } break; } }
        } (sky, col, lamp, fire)
    }
    pub fn texel(&self, p: Vec3, n: Vec3, spp: u32, seed: u64) -> [f32; TEXEL] {
        let mut rng = Rng::new(seed + 1); let mut out = [0f32; TEXEL]; let p = p + n * 0.003; let (r0, r1) = (rng.f(), rng.f()); let mut back = 0; let mut col = Vec3::ZERO; let (mut lamp, mut fire) = (Vec3::ZERO, Vec3::ZERO);
        for i in 0..spp { let u = (r0 + i as f32 * 0.754_877_7).fract(); let v = (r1 + i as f32 * 0.569_840_3).fract(); let (s, c, l, f) = self.trace(p, cosine(n, u, v), &mut rng, &mut back); for k in 0..6 { out[k] += s[k]; } col += c; lamp += l; fire += f; }
        let k = PI / spp as f32; for v in &mut out[..6] { *v *= k; } lamp *= k; fire *= k; let tot: f32 = out[..6].iter().sum(); let c = if tot > 1e-6 { col * k / tot } else { Vec3::ONE };
        for l in &self.lights { let m = 12; for _ in 0..m { let at = l.p + sphere(rng.f(), rng.f()) * l.r; if let Some((e, d, r)) = self.light_at(l, p, Some(n), at) { if e.dot(LUMA) < 1e-7 { break; } if !self.bvh.blocked(p, d, r - l.stop) { if l.fire { fire += e / m as f32 } else { lamp += e / m as f32 } } } } }
        out[6..9].copy_from_slice(&c.to_array()); out[9..12].copy_from_slice(&lamp.to_array()); out[12..15].copy_from_slice(&fire.to_array()); if back * 2 > spp { out = [f32::NAN; TEXEL]; } out
    }
    /// First-order spherical harmonics of the light around a point, per layer. NaN first when the point sits inside something.
    pub fn probe(&self, p: Vec3, spp: u32, seed: u64) -> [f32; PROBE] {
        let mut rng = Rng::new(seed + 77); let mut o = [0f32; PROBE]; let (r0, r1) = (rng.f(), rng.f()); let mut back = 0; let mut col = Vec3::ZERO; let mut tot = 0.0; let k = 4.0 * PI / spp as f32;
        for i in 0..spp { let d = sphere((r0 + i as f32 * 0.754_877_7).fract(), (r1 + i as f32 * 0.569_840_3).fract()); let y = sh(d); let (s, c, l, f) = self.trace(p, d, &mut rng, &mut back); for (j, y) in y.iter().enumerate() { for b in 0..6 { o[b * 4 + j] += s[b] * y * k; } for a in 0..3 { o[27 + a * 4 + j] += l[a] * y * k; o[39 + a * 4 + j] += f[a] * y * k; } } col += c; tot += s.iter().sum::<f32>(); }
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
pub fn sample_point(c: &Chart, u: f32, v: f32) -> Vec3 { let e = 0.006; let best = c.cells.iter().map(|q| (u.clamp((q[0] + e).min(q[2]), (q[2] - e).max(q[0])), v.clamp((q[1] + e).min(q[3]), (q[3] - e).max(q[1])))).min_by(|a, b| ((a.0 - u).powi(2) + (a.1 - v).powi(2)).total_cmp(&((b.0 - u).powi(2) + (b.1 - v).powi(2)))); let (u, v) = best.unwrap_or((u, v)); c.at(u, v) }
pub fn probes(h: &House) -> Vec<Vec3> { let mut v = vec![]; for r in &h.rooms { let (lo, hi) = (Vec3::from(r.lo) + 0.06, Vec3::from(r.hi) - 0.06); for z in 0..r.grid[2] { for y in 0..r.grid[1] { for x in 0..r.grid[0] { let t = Vec3::new(x as f32 / (r.grid[0] - 1) as f32, y as f32 / (r.grid[1] - 1) as f32, z as f32 / (r.grid[2] - 1) as f32); v.push(lo + (hi - lo) * t); } } } } v }

/// Smooth noise inside charts, then spread values into the texels just outside each surface.
pub fn clean(h: &House, data: &mut [f32], t: &Texels) {
    let w = h.atlas.0 as usize; let mut own = vec![-1i32; w * h.atlas.1 as usize]; for (a, c) in t.at.iter().zip(&t.chart) { own[*a as usize] = if data[*a as usize * TEXEL].is_nan() { -1 } else { *c as i32 }; } let hgt = h.atlas.1 as usize;
    for step in [1i32, 2] { let src = data.to_vec(); for &a in &t.at { let a = a as usize; if own[a] < 0 { continue; } let (x, y) = ((a % w) as i32, (a / w) as i32); let me = &src[a * TEXEL..(a + 1) * TEXEL]; let lum = [me[..6].iter().sum::<f32>(), me[9] + me[10] + me[11], me[12] + me[13] + me[14]]; let mut acc = [0f32; TEXEL]; let mut ws = [0f32; 3]; for dy in -2..=2 { for dx in -2..=2 { let (qx, qy) = (x + dx * step, y + dy * step); if qx < 0 || qy < 0 || qx >= w as i32 || qy >= hgt as i32 { continue; } let b = qy as usize * w + qx as usize; if own[b] != own[a] { continue; } let q = &src[b * TEXEL..(b + 1) * TEXEL]; let ql = [q[..6].iter().sum::<f32>(), q[9] + q[10] + q[11], q[12] + q[13] + q[14]]; let g = [1.0f32, 0.66, 0.16][dx.unsigned_abs() as usize] * [1.0f32, 0.66, 0.16][dy.unsigned_abs() as usize]; for k in 0..3 { let rel = (ql[k] - lum[k]).abs() / (lum[k] + ql[k] + 1e-6); let wt = g * (-(rel * 9.0).powi(2)).exp(); ws[k] += wt; for i in [0..9, 9..12, 12..15][k].clone() { acc[i] += q[i] * wt; } } } } for k in 0..3 { for i in [0..9, 9..12, 12..15][k].clone() { data[a * TEXEL + i] = acc[i] / ws[k].max(1e-9); } } } }
    for c in &h.b.charts { for _ in 0..3 { let mut fill = vec![]; for y in 0..c.th as i32 { for x in 0..c.tw as i32 { let a = (c.ay as usize + y as usize) * w + c.ax as usize + x as usize; if own[a] >= 0 { continue; } let mut s = [0f32; TEXEL]; let mut n = 0.0; for (dx, dy) in [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, 1), (-1, 1), (1, -1)] { let (qx, qy) = (x + dx, y + dy); if qx < 0 || qy < 0 || qx >= c.tw as i32 || qy >= c.th as i32 { continue; } let b = (c.ay as usize + qy as usize) * w + c.ax as usize + qx as usize; if own[b] >= 0 { for i in 0..TEXEL { s[i] += data[b * TEXEL + i]; } n += 1.0; } } if n > 0.0 { fill.push((a, s.map(|v| v / n))); } } } if fill.is_empty() { break; } for (a, s) in fill { data[a * TEXEL..(a + 1) * TEXEL].copy_from_slice(&s); own[a] = 1; } } }
    for v in data.iter_mut() { if !v.is_finite() { *v = 0.0; } }
}
/// Give probes that sit inside furniture or walls the average of their good neighbours.
pub fn clean_probes(h: &House, d: &mut [f32]) { let mut base = 0; for r in &h.rooms { let g = r.grid.map(|v| v as i32); let id = |x: i32, y: i32, z: i32| base + ((z * g[1] + y) * g[0] + x) as usize; for _ in 0..6 { let mut fill = vec![]; for z in 0..g[2] { for y in 0..g[1] { for x in 0..g[0] { let a = id(x, y, z); if !d[a * PROBE].is_nan() { continue; } let mut s = [0f32; PROBE]; let mut n = 0.0; for (dx, dy, dz) in [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)] { let (p, q, t) = (x + dx, y + dy, z + dz); if p < 0 || q < 0 || t < 0 || p >= g[0] || q >= g[1] || t >= g[2] { continue; } let b = id(p, q, t); if !d[b * PROBE].is_nan() { let w = if dy == 1 { 3.0 } else { 1.0 }; for i in 0..PROBE { s[i] += d[b * PROBE + i] * w; } n += w; } } if n > 0.0 { fill.push((a, s.map(|v| v / n))); } } } } if fill.is_empty() { break; } for (a, s) in fill { d[a * PROBE..(a + 1) * PROBE].copy_from_slice(&s); } } base += (g[0] * g[1] * g[2]) as usize; } for v in d.iter_mut() { if !v.is_finite() { *v = 0.0; } } }

// ---- file: "GIB1", atlas w, h, probe count, key, then half floats in planes
pub fn half(v: f32) -> u16 { let b = v.to_bits(); let s = (b >> 16 & 0x8000) as u16; let e = (b >> 23 & 255) as i32 - 112; let m = b >> 13 & 0x3ff; if e <= 0 { if e < -10 { return s; } let m = (b & 0x7fffff | 0x800000) >> (14 - e); return s | m as u16; } if e >= 31 { return s | 0x7bff; } s | (e as u16) << 10 | m as u16 }
pub fn unhalf(h: u16) -> f32 { let s = ((h & 0x8000) as u32) << 16; let e = (h >> 10 & 31) as u32; let m = (h & 0x3ff) as u32; if e == 0 { let v = m as f32 * 5.960_464_5e-8; return f32::from_bits(v.to_bits() | s); } f32::from_bits(s | (e + 112) << 23 | m << 13) }
/// A fingerprint of the geometry, to refuse a bake made for an older version of the design.
pub fn key(h: &House) -> u32 { let mut k = 2166136261u32; let mut f = |v: u32| { k = (k ^ v).wrapping_mul(16777619); }; f(h.atlas.0); f(h.atlas.1); for c in &h.b.charts { for v in [c.o.x, c.o.y, c.o.z, c.w, c.h] { f((v * 500.0).round() as i32 as u32); } } for r in &h.rooms { for g in r.grid { f(g); } } k }
pub fn save(h: &House, tex: &[f32], prb: &[f32]) -> Vec<u8> { let mut o = b"GIB1".to_vec(); let (nt, np) = (tex.len() / TEXEL, prb.len() / PROBE); for v in [h.atlas.0, h.atlas.1, np as u32, key(h)] { o.extend(v.to_le_bytes()); } for (d, n, c) in [(tex, nt, TEXEL), (prb, np, PROBE)] { for k in 0..c { for i in 0..n { let v = d[i * c + k]; o.extend((half(v) & 0xfff8).to_le_bytes()); } } } o } // three low mantissa bits dropped: invisible, and the file packs much better
pub struct Baked { pub tex: Vec<f32>, pub prb: Vec<f32> }
pub fn load(h: &House, b: &[u8]) -> Result<Baked, String> { let u = |i: usize| b.get(i..i + 4).map_or(0, |s| u32::from_le_bytes(s.try_into().unwrap())); if b.get(..4) != Some(b"GIB1") { return Err("not a light file".into()); } if (u(4), u(8)) != h.atlas || u(16) != key(h) { return Err("the light file was baked for another version of this design".into()); } let (nt, np) = ((h.atlas.0 * h.atlas.1) as usize, u(12) as usize); if b.len() < 20 + (nt * TEXEL + np * PROBE) * 2 { return Err("light file cut short".into()); } let mut at = 20; let mut plane = |n: usize, c: usize| { let mut d = vec![0f32; n * c]; for k in 0..c { for i in 0..n { d[i * c + k] = unhalf(u16::from_le_bytes([b[at], b[at + 1]])); at += 2; } } d }; Ok(Baked { tex: plane(nt, TEXEL), prb: plane(np, PROBE) }) }

// ---- live part
/// The state of the light outside: radiance of the six sky parts, sun direction (towards it) and irradiance, and how bright lamps and fires are.
#[derive(Clone, Debug)]
pub struct Sky { pub c: [Vec3; 6], pub sun_dir: Vec3, pub sun: Vec3, pub lamps: f32, pub fire: f32 }
struct Patch { chart: u32, base: u32, nx: u32, ny: u32 }
pub struct Relight { scene: Scene, baked: Baked, patches: Vec<Patch>, pos: Vec<Vec3>, nrm: Vec<Vec3>, alb: Vec<Vec3>, ok: Vec<bool>, recv: Vec<u32>, links: Vec<u32>, probe_links: Vec<u32>, probe_dirs: Vec<[f32; 4]>, open: [[f32; 6]; 6], pub map: Vec<u16>, pub fire_map: Vec<u16>, pub vol: Vec<u16>, tris0: u32 }
const LINKS: usize = 56; const PLINKS: usize = 64; const NONE: u32 = u32::MAX;
fn axis_of(n: Vec3) -> usize { let a = n.abs(); if a.y > 0.7 { if n.y > 0.0 { 0 } else { 5 } } else if a.z > a.x { if n.z < 0.0 { 1 } else { 3 } } else if n.x > 0.0 { 2 } else { 4 } }
impl Relight {
    pub fn new(h: &House, scene: Scene, baked: Baked) -> Relight {
        let (mut patches, mut pos, mut nrm, mut alb, mut ok) = (vec![], vec![], vec![], vec![], vec![]); let mut recv = vec![];
        for (i, c) in h.b.charts.iter().enumerate() { let base = pos.len() as u32; let s = if c.outside { 0.6 } else { 0.28 }; let (nx, ny) = (((c.w / s).ceil() as u32).max(1), ((c.h / s).ceil() as u32).max(1)); for y in 0..ny { for x in 0..nx { let (u, v) = ((x as f32 + 0.5) / nx as f32 * c.w, (y as f32 + 0.5) / ny as f32 * c.h); let good = c.covers(u, v, s * 0.5); if good && !c.outside { recv.push(pos.len() as u32); } pos.push(sample_point(c, u, v) + c.n() * 0.004); nrm.push(c.n()); alb.push(c.albedo); ok.push(good); } } patches.push(Patch { chart: i as u32, base, nx, ny }); }
        let tris0 = pos.len() as u32; for (t, g) in scene.tris.iter().zip(&scene.geo) { pos.push((g[0] + g[1] + g[2]) / 3.0 + t.n * 0.004); nrm.push(t.n); alb.push(t.albedo); ok.push(t.chart < 0); }
        let mut rl = Relight { scene, baked, patches, pos, nrm, alb, ok, recv, links: vec![], probe_links: vec![], probe_dirs: vec![], open: [[0.0; 6]; 6], map: vec![0; (h.atlas.0 * h.atlas.1 * 4) as usize], fire_map: vec![0; (h.atlas.0 * h.atlas.1 * 4) as usize], vol: vec![], tris0 };
        let mut rng = Rng::new(5); for i in 0..rl.recv.len() { let r = rl.recv[i] as usize; let (r0, r1) = (rng.f(), rng.f()); for k in 0..LINKS { let d = cosine(rl.nrm[r], (r0 + k as f32 * 0.754_877_7).fract(), (r1 + k as f32 * 0.569_840_3).fract()); let l = rl.link(h, rl.pos[r], d); rl.links.push(l); } }
        for k in 0..PLINKS { rl.probe_dirs.push(sh(sphere((k as f32 + 0.5) / PLINKS as f32, (k as f32 * 0.618_034).fract()))); } for p in probes(h) { for k in 0..PLINKS { let l = rl.link(h, p, sphere((k as f32 + 0.5) / PLINKS as f32, (k as f32 * 0.618_034).fract())); rl.probe_links.push(l); } }
        for (a, n) in [Vec3::Y, -Vec3::Z, Vec3::X, Vec3::Z, -Vec3::X, -Vec3::Y].into_iter().enumerate() { let m = 4096; for i in 0..m { let w = sky_weights(cosine(n, (i as f32 + 0.5) / m as f32, (i as f32 * 0.618_034).fract())); for k in 0..6 { rl.open[a][k] += w[k] * PI / m as f32; } } }
        rl.vol = vec![0; rl.probe_links.len() / PLINKS * 12]; rl
    }
    fn link(&self, h: &House, p: Vec3, d: Vec3) -> u32 { let Some(hit) = self.scene.bvh.closest(p, d, 60.0) else { return NONE }; if d.y < 0.0 && -p.y / d.y < hit.t && p.y > 0.0 { return NONE; } let t = &self.scene.tris[hit.tri as usize]; if t.chart < 0 { return self.tris0 + hit.tri; } if t.n.dot(d) >= 0.0 { return NONE; } let q = &self.patches[t.chart as usize]; let c = &h.b.charts[q.chart as usize]; let uv = c.uv_of(p + d * hit.t); q.base + ((uv.y / c.h * q.ny as f32) as u32).min(q.ny - 1) * q.nx + ((uv.x / c.w * q.nx as f32) as u32).min(q.nx - 1) }
    /// Work out the lightmaps and volumes for a sky. Results are in `map` (rgb light, a open-sky ratio), `fire_map` and `vol`, as half floats.
    pub fn solve(&mut self, h: &House, s: &Sky) {
        let n = self.pos.len(); let mut direct = vec![Vec3::ZERO; n]; let sun_on = s.sun.max_element() > 1e-5 && s.sun_dir.y > 0.0; let mut bounce = vec![Vec3::ZERO; n];
        if sun_on { for i in 0..n { if !self.ok[i] { continue; } let mut nn = self.nrm[i]; let mut c = nn.dot(s.sun_dir); if i as u32 >= self.tris0 && c < 0.0 { nn = -nn; c = -c; } if c > 0.0 && !self.scene.bvh.blocked(self.pos[i] + nn * 0.004, s.sun_dir, 200.0) { direct[i] = s.sun * c * 0.85; } }
            for _ in 0..3 { let out: Vec<Vec3> = (0..n).map(|i| self.alb[i] * (direct[i] + bounce[i]) / PI).collect(); for (j, &r) in self.recv.iter().enumerate() { let mut e = Vec3::ZERO; for &l in &self.links[j * LINKS..(j + 1) * LINKS] { if l != NONE { e += out[l as usize]; } } bounce[r as usize] = e * (PI / LINKS as f32); } } }
        let out: Vec<Vec3> = (0..n).map(|i| self.alb[i] * (direct[i] + bounce[i]) / PI).collect(); let w = h.atlas.0 as usize; let sm = self.smooth(&bounce);
        for q in &self.patches { let c = &h.b.charts[q.chart as usize]; let open = &self.open[axis_of(c.n())]; let eo: f32 = (0..6).map(|k| open[k] * s.c[k].dot(LUMA)).sum::<f32>().max(1e-9);
            for y in 0..c.th { for x in 0..c.tw { let a = (c.ay + y) as usize * w + (c.ax + x) as usize; let t = &self.baked.tex[a * TEXEL..(a + 1) * TEXEL]; let mut e = Vec3::ZERO; for k in 0..6 { e += s.c[k] * t[k]; } let lamp = Vec3::new(t[9], t[10], t[11]) * s.lamps; let mut alpha = 1.0; let v = if c.outside { alpha = (e.dot(LUMA) / eo).clamp(0.0, 1.0); lamp + Vec3::new(t[12], t[13], t[14]) * s.fire * 0.8 } else { let mut v = e * Vec3::new(t[6], t[7], t[8]) + lamp; if sun_on { let (fx, fy) = (x as f32 / (c.tw - 1) as f32 * q.nx as f32 - 0.5, y as f32 / (c.th - 1) as f32 * q.ny as f32 - 0.5); let (x0, y0) = (fx.floor(), fy.floor()); let (tx, ty) = (fx - x0, fy - y0); let g = |i: f32, j: f32| sm[(q.base + (j.clamp(0.0, (q.ny - 1) as f32) as u32) * q.nx + i.clamp(0.0, (q.nx - 1) as f32) as u32) as usize]; v += g(x0, y0).lerp(g(x0 + 1.0, y0), tx).lerp(g(x0, y0 + 1.0).lerp(g(x0 + 1.0, y0 + 1.0), tx), ty); } v };
                let o = &mut self.map[a * 4..a * 4 + 4]; o[0] = half(v.x); o[1] = half(v.y); o[2] = half(v.z); o[3] = half(alpha); if !c.outside { let f = &mut self.fire_map[a * 4..a * 4 + 4]; f[0] = half(t[12] * s.fire); f[1] = half(t[13] * s.fire); f[2] = half(t[14] * s.fire); f[3] = 0x3c00; } } } }
        for p in 0..self.vol.len() / 12 { let b = &self.baked.prb[p * PROBE..(p + 1) * PROBE]; let mut o = [0f32; 12]; for j in 0..4 { let mut e = Vec3::ZERO; for k in 0..6 { e += s.c[k] * b[k * 4 + j]; } for a in 0..3 { o[a * 4 + j] = e[a] * b[24 + a] + b[27 + a * 4 + j] * s.lamps + b[39 + a * 4 + j] * s.fire; } }
            if sun_on { let k = 4.0 * PI / PLINKS as f32; for i in 0..PLINKS { let l = self.probe_links[p * PLINKS + i]; if l != NONE { let c = out[l as usize]; if c.max_element() > 0.0 { let y = self.probe_dirs[i]; for a in 0..3 { for j in 0..4 { o[a * 4 + j] += c[a] * y[j] * k; } } } } } } for i in 0..12 { self.vol[p * 12 + i] = half(o[i]); } }
    }
    /// Blur the coarse bounce inside each chart: it hides the noise of the few links per point.
    fn smooth(&self, b: &[Vec3]) -> Vec<Vec3> { let mut o = b.to_vec(); for _ in 0..2 { let src = o.clone(); for q in &self.patches { if q.nx * q.ny < 2 { continue; } for y in 0..q.ny as i32 { for x in 0..q.nx as i32 { let mut s = Vec3::ZERO; let mut w = 0.0; for dy in -1..=1 { for dx in -1..=1 { let (a, c) = (x + dx, y + dy); if a < 0 || c < 0 || a >= q.nx as i32 || c >= q.ny as i32 { continue; } let i = (q.base + c as u32 * q.nx + a as u32) as usize; if !self.ok[i] { continue; } let g = if dx == 0 { 2.0 } else { 1.0 } * if dy == 0 { 2.0 } else { 1.0 }; s += src[i] * g; w += g; } } if w > 0.0 { o[(q.base + y as u32 * q.nx + x as u32) as usize] = s / w; } } } } } o }
}
