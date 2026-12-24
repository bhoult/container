// Shared bits of the land bakers: noise, splines, grids, file output. Std only; build with build.sh.
use std::io::Write;
pub const TAU: f32 = std::f32::consts::TAU;
pub fn smooth(a: f32, b: f32, x: f32) -> f32 { let t = ((x - a) / (b - a)).clamp(0., 1.); t * t * (3. - 2. * t) }
pub fn mix(a: f32, b: f32, t: f32) -> f32 { a + (b - a) * t }
pub fn hash(x: i32, y: i32, s: u32) -> f32 { let mut h = (x as u32).wrapping_mul(0x9E3779B1) ^ (y as u32).wrapping_mul(0x85EBCA77) ^ s.wrapping_mul(0xC2B2AE3D); h ^= h >> 15; h = h.wrapping_mul(0x2C1B3C6D); h ^= h >> 12; h = h.wrapping_mul(0x297A2D39); h ^= h >> 15; h as f32 / 4294967296. }
/** gradient noise, about -1..1 */
pub fn gnoise(x: f32, y: f32, s: u32) -> f32 {
    let (ix, iy) = (x.floor(), y.floor()); let (fx, fy) = (x - ix, y - iy); let (ix, iy) = (ix as i32, iy as i32);
    let g = |i: i32, j: i32| { let a = hash(ix + i, iy + j, s) * TAU; a.cos() * (fx - i as f32) + a.sin() * (fy - j as f32) };
    let u = fx * fx * fx * (fx * (fx * 6. - 15.) + 10.); let v = fy * fy * fy * (fy * (fy * 6. - 15.) + 10.); mix(mix(g(0, 0), g(1, 0), u), mix(g(0, 1), g(1, 1), u), v) * 1.5
}
pub fn fbm(x: f32, y: f32, oct: u32, s: u32) -> f32 { let (mut a, mut f, mut r) = (0.5, 1., 0.); for i in 0..oct { r += a * gnoise(x * f + i as f32 * 17.3, y * f - i as f32 * 9.1, s + i); a *= 0.5; f *= 2.03; } r }
pub fn ridged(x: f32, y: f32, oct: u32, s: u32) -> f32 { let (mut a, mut f, mut r, mut w) = (0.5, 1., 0., 1.); for i in 0..oct { let n = 1. - gnoise(x * f + i as f32 * 11.7, y * f + i as f32 * 5.3, s + i).abs(); let n = n * n * w; w = (n * 1.6).clamp(0., 1.); r += a * n; a *= 0.5; f *= 2.1; } r }
pub struct Rng(pub u32); impl Rng { pub fn f(&mut self) -> f32 { self.0 = self.0.wrapping_add(0x6D2B79F5); let mut t = self.0; t = (t ^ (t >> 15)).wrapping_mul(t | 1); t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61)); (t ^ (t >> 14)) as f32 / 4294967296. } pub fn r(&mut self, a: f32, b: f32) -> f32 { a + (b - a) * self.f() } }

/** A path through control points (x, z, water level, half width), sampled every `ds` metres (centripetal enough for our spacing). */
pub struct Path { pub p: Vec<[f32; 2]>, pub t: Vec<[f32; 2]>, pub y: Vec<f32>, pub w: Vec<f32>, pub s: Vec<f32>, pub ds: f32, cell: f32, index: std::collections::HashMap<(i32, i32), Vec<u32>> }
impl Path {
    pub fn new(c: &[[f32; 4]], ds: f32) -> Path {
        let n = c.len(); let mut raw: Vec<[f32; 4]> = vec![]; let at = |i: i32| c[i.clamp(0, n as i32 - 1) as usize];
        for i in 0..n - 1 { let (a, b, d, e) = (at(i as i32 - 1), at(i as i32), at(i as i32 + 1), at(i as i32 + 2)); let l = ((d[0] - b[0]).powi(2) + (d[1] - b[1]).powi(2)).sqrt(); let m = (l / ds * 3.).ceil() as usize; let l0 = ((b[0] - a[0]).powi(2) + (b[1] - a[1]).powi(2)).sqrt().max(1e-3); let l2 = ((e[0] - d[0]).powi(2) + (e[1] - d[1]).powi(2)).sqrt().max(1e-3);
            for k in 0..m { let t = k as f32 / m as f32; let mut o = [0f32; 4]; for q in 0..4 { let m0 = if i == 0 { d[q] - b[q] } else { ((b[q] - a[q]) / l0 + (d[q] - b[q]) / l) * 0.5 * l }; let m1 = if i == n - 2 { d[q] - b[q] } else { ((d[q] - b[q]) / l + (e[q] - d[q]) / l2) * 0.5 * l }; let (t2, t3) = (t * t, t * t * t); o[q] = (2. * t3 - 3. * t2 + 1.) * b[q] + (t3 - 2. * t2 + t) * m0 + (3. * t2 - 2. * t3) * d[q] + (t3 - t2) * m1; } raw.push(o); } }
        raw.push(c[n - 1]); let mut out = Path { p: vec![], t: vec![], y: vec![], w: vec![], s: vec![], ds, cell: 8., index: Default::default() }; let mut acc = 0.; let mut next = 0.;
        for i in 0..raw.len() - 1 { let (a, b) = (raw[i], raw[i + 1]); let l = ((b[0] - a[0]).powi(2) + (b[1] - a[1]).powi(2)).sqrt(); while next <= acc + l { let t = if l > 0. { (next - acc) / l } else { 0. }; out.p.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); out.y.push(mix(a[2], b[2], t)); out.w.push(mix(a[3], b[3], t)); out.s.push(next); next += ds; } acc += l; }
        out.reindex(); out
    }
    /** after moving points: tangents and the lookup */
    pub fn reindex(&mut self) {
        let out = self; out.t.clear(); out.index.clear(); let m = out.p.len(); for i in 0..m { let (a, b) = (out.p[i.saturating_sub(1)], out.p[(i + 1).min(m - 1)]); let l = ((b[0] - a[0]).powi(2) + (b[1] - a[1]).powi(2)).sqrt().max(1e-6); out.t.push([(b[0] - a[0]) / l, (b[1] - a[1]) / l]); }
        for (i, p) in out.p.iter().enumerate() { out.index.entry(((p[0] / 8.).floor() as i32, (p[1] / 8.).floor() as i32)).or_default().push(i as u32); }
    }
    /** nearest sample within `reach` metres: (index, signed distance: positive to the left of the current... seen from above with z down) */
    pub fn near(&self, x: f32, z: f32, reach: f32) -> Option<(usize, f32)> {
        let r = (reach / self.cell).ceil() as i32; let (cx, cz) = ((x / self.cell).floor() as i32, (z / self.cell).floor() as i32); let mut best = (0usize, reach * reach); let mut hit = false;
        for k in 0..=r { if hit && ((k - 1).max(0) as f32 * self.cell).powi(2) > best.1 { break; } for j in -k..=k { for i in -k..=k { if i.abs().max(j.abs()) != k { continue; } if let Some(v) = self.index.get(&(cx + i, cz + j)) { for &q in v { let p = self.p[q as usize]; let d = (p[0] - x).powi(2) + (p[1] - z).powi(2); if d < best.1 { best = (q as usize, d); hit = true; } } } } } }
        if !hit { return None; } let i = best.0; let (p, t) = (self.p[i], self.t[i]); let c = t[0] * (z - p[1]) - t[1] * (x - p[0]); Some((i, best.1.sqrt() * if c < 0. { -1. } else { 1. }))
    }
}
/** A square grid of floats over [x0, x0 + n * d) with bicubic lookup. */
#[derive(Clone)] pub struct Grid { pub n: usize, pub x0: f32, pub z0: f32, pub d: f32, pub v: Vec<f32> }
impl Grid {
    pub fn new(n: usize, x0: f32, z0: f32, d: f32) -> Grid { Grid { n, x0, z0, d, v: vec![0.; n * n] } }
    pub fn at(&self, i: i32, j: i32) -> f32 { let m = self.n as i32 - 1; self.v[j.clamp(0, m) as usize * self.n + i.clamp(0, m) as usize] }
    pub fn lin(&self, x: f32, z: f32) -> f32 { let (fx, fz) = ((x - self.x0) / self.d, (z - self.z0) / self.d); let (i, j) = (fx.floor(), fz.floor()); let (u, v) = (fx - i, fz - j); let (i, j) = (i as i32, j as i32); mix(mix(self.at(i, j), self.at(i + 1, j), u), mix(self.at(i, j + 1), self.at(i + 1, j + 1), u), v) }
    pub fn cub(&self, x: f32, z: f32) -> f32 { let (fx, fz) = ((x - self.x0) / self.d, (z - self.z0) / self.d); let (i, j) = (fx.floor(), fz.floor()); let (u, v) = (fx - i, fz - j); let (i, j) = (i as i32, j as i32); let w = |t: f32| { let (t2, t3) = (t * t, t * t * t); [(1. - 3. * t + 3. * t2 - t3) / 6., (4. - 6. * t2 + 3. * t3) / 6., (1. + 3. * t + 3. * t2 - 3. * t3) / 6., t3 / 6.] }; let (a, b) = (w(u), w(v)); let mut r = 0.; for q in 0..4 { for p in 0..4 { r += a[p] * b[q] * self.at(i + p as i32 - 1, j + q as i32 - 1); } } r }
}
/** Files for the browser: u32 length of the JSON, JSON (names, types, offsets), padding, data. Gzip is applied by build.sh. */
pub struct Pack { json: Vec<String>, data: Vec<u8> }
impl Pack {
    pub fn new() -> Pack { Pack { json: vec![], data: vec![] } }
    pub fn meta(&mut self, k: &str, v: String) { self.json.push(format!("\"{k}\":{v}")); }
    fn put(&mut self, k: &str, ty: &str, len: usize, b: &[u8]) { while self.data.len() % 4 != 0 { self.data.push(0); } self.json.push(format!("\"{k}\":{{\"t\":\"{ty}\",\"o\":{},\"n\":{len}}}", self.data.len())); self.data.extend_from_slice(b); }
    pub fn u8s(&mut self, k: &str, v: &[u8]) { self.put(k, "u8", v.len(), v); }
    pub fn u16s(&mut self, k: &str, v: &[u16]) { let b: Vec<u8> = v.iter().flat_map(|x| x.to_le_bytes()).collect(); self.put(k, "u16", v.len(), &b); }
    pub fn u32s(&mut self, k: &str, v: &[u32]) { let b: Vec<u8> = v.iter().flat_map(|x| x.to_le_bytes()).collect(); self.put(k, "u32", v.len(), &b); }
    pub fn f32s(&mut self, k: &str, v: &[f32]) { let b: Vec<u8> = v.iter().flat_map(|x| x.to_le_bytes()).collect(); self.put(k, "f32", v.len(), &b); }
    pub fn save(&self, path: &str) { let mut j = format!("{{{}}}", self.json.join(",")).into_bytes(); while (j.len() + 4) % 4 != 0 { j.push(b' '); } let mut f = std::fs::File::create(path).unwrap(); f.write_all(&(j.len() as u32).to_le_bytes()).unwrap(); f.write_all(&j).unwrap(); f.write_all(&self.data).unwrap(); println!("{path}: {:.1} MB", self.data.len() as f32 / 1e6); }
}
/** Raw float grid on disk between the bakers. */
pub fn save_grid(g: &Grid, path: &str) { let mut b: Vec<u8> = vec![]; b.extend((g.n as u32).to_le_bytes()); for q in [g.x0, g.z0, g.d] { b.extend(q.to_le_bytes()); } for q in &g.v { b.extend(q.to_le_bytes()); } std::fs::write(path, b).unwrap(); }
pub fn load_grid(path: &str) -> Grid { let b = std::fs::read(path).expect(path); let f = |i: usize| f32::from_le_bytes(b[i..i + 4].try_into().unwrap()); let n = u32::from_le_bytes(b[0..4].try_into().unwrap()) as usize; Grid { n, x0: f(4), z0: f(8), d: f(12), v: (0..n * n).map(|i| f(16 + i * 4)).collect() } }
/** Grey picture for looking at a grid (PGM). */
pub fn pgm(path: &str, n: usize, f: impl Fn(usize, usize) -> f32) { let mut b = format!("P5\n{n} {n}\n255\n").into_bytes(); for j in 0..n { for i in 0..n { b.push((f(i, j).clamp(0., 1.) * 255.) as u8); } } std::fs::write(path, b).unwrap(); }
/** Hill-shaded look at a height grid. */
pub fn shade(g: &Grid, path: &str) { pgm(path, g.n, |i, j| { let (i, j) = (i as i32, j as i32); let dx = (g.at(i + 1, j) - g.at(i - 1, j)) / (2. * g.d); let dz = (g.at(i, j + 1) - g.at(i, j - 1)) / (2. * g.d); let l = 1. / (1. + dx * dx + dz * dz).sqrt(); ((-dx * -0.6 + -dz * -0.45 + 0.66) * l).max(0.) * 0.95 + 0.03 }); }
pub fn arg(k: &str) -> Option<String> { let a: Vec<String> = std::env::args().collect(); a.iter().position(|x| x == k).and_then(|i| a.get(i + 1).cloned()) }
/** Relief file for the app's land (format: src/world/relief.ts), before gzip. */
pub fn save_relief(path: &str, n: usize, cell: f32, f: impl Fn(usize, usize) -> f32) { let h: Vec<f32> = (0..n * n).map(|q| f(q % n, q / n)).collect(); let lo = h.iter().cloned().fold(1e9, f32::min); let hi = h.iter().cloned().fold(-1e9, f32::max); let step = ((hi - lo) / 65000.).max(1e-4); let mut b: Vec<u8> = b"RLF1".to_vec(); b.extend((n as u32).to_le_bytes()); for q in [cell, lo, step] { b.extend(q.to_le_bytes()); } b.extend(0u32.to_le_bytes()); let (mut a, mut c) = (vec![], vec![]); for j in 0..n { let mut v = 0u16; for i in 0..n { let q = ((h[j * n + i] - lo) / step).round() as u16; let d = q.wrapping_sub(v); v = q; a.push((d & 255) as u8); c.push((d >> 8) as u8); } } b.extend(a); b.extend(c); std::fs::write(path, b).unwrap(); }
