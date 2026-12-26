// The two Colorado places: one big land worn down by water, ice and rockfall. Its middle becomes the app's relief (true scale, to 4.2 km), and all beyond it
// a picture round the horizon that can still be lit: what a viewer at the house sees, with its surface direction, open sky, colours of both seasons, the shade of each sun, and distance.
//   rockies <aspen|redrock> <work dir> land                 simulates (minutes)    -> <place>.land
//   rockies <aspen|redrock> <work dir> cut                  chooses the spot       -> <place>_{h,f,o,a,s}.f32 for pack.py
//   rockies <aspen|redrock> <work dir> pano [--half]        draws the horizon      -> <place>-*.raw for pano.mjs
// Metres, x east, z south, y up.
#[path = "../water/common.rs"] mod common; use common::*;
use std::{cmp::Ordering, collections::BinaryHeap};

// ------------------------------------------------------------------ numbers of the two places
pub struct Cfg { size: f32, n0: usize, /** where the picture round the horizon takes over from the app's land */ from: f32, to: f32, treeline: f32, snowline: f32, top: f32, /** tangent of the elevation at the lower and upper edge of the picture */ v0: f32, v1: f32, suns: [[f32; 2]; 5] }
fn cfg(p: &str) -> Cfg { match p {
    "aspen" => Cfg { size: 28672., n0: 512, from: 4000., to: 13800., treeline: 760., snowline: 1010., top: 1420., v0: -0.035, v1: 0.265, suns: [[118., 16.2], [168., 47.9], [238., 7.3], [168., 19.1], [150., 17.]] },
    _ => Cfg { size: 40960., n0: 512, from: 4000., to: 20000., treeline: 1340., snowline: 1530., top: 2000., v0: -0.03, v1: 0.17, suns: [[114., 16.2], [168., 47.9], [236., 7.3], [168., 19.1], [150., 17.]] },
} }

// ------------------------------------------------------------------ the land under water, ice and falling rock
#[derive(PartialEq)] struct Q(f32, u32); impl Eq for Q {} impl PartialOrd for Q { fn partial_cmp(&self, o: &Self) -> Option<Ordering> { Some(self.cmp(o)) } } impl Ord for Q { fn cmp(&self, o: &Self) -> Ordering { o.0.total_cmp(&self.0).then(o.1.cmp(&self.1)) } }
const NB: [(i32, i32, f32); 8] = [(1, 0, 1.), (-1, 0, 1.), (0, 1, 1.), (0, -1, 1.), (1, 1, 1.41421), (-1, 1, 1.41421), (1, -1, 1.41421), (-1, -1, 1.41421)];
const THREADS: usize = 6;
fn rows<T: Send>(v: &mut [T], n: usize, f: impl Fn(usize, &mut [T]) + Sync) { let c = (n / 48).max(1); let q = std::sync::Mutex::new(v.chunks_mut(n * c).enumerate()); std::thread::scope(|s| { for _ in 0..THREADS { s.spawn(|| loop { let Some((t, r)) = q.lock().unwrap().next() else { break }; for (k, row) in r.chunks_mut(n).enumerate() { f(t * c + k, row); } }); } }); }
struct Land { g: Grid, sed: Vec<f32>, area: Vec<f32>, base: Vec<bool>, it: i32 }
impl Land {
    fn xz(&self, q: usize) -> (f32, f32) { (self.g.x0 + (q % self.g.n) as f32 * self.g.d, self.g.z0 + (q / self.g.n) as f32 * self.g.d) }
    fn finer(&self) -> Land { let n = self.g.n * 2; let mut g = Grid::new(n, self.g.x0, self.g.z0, self.g.d / 2.); let o = &self.g; let d = g.d; let (x0, z0) = (g.x0, g.z0); rows(&mut g.v, n, |j, r| for i in 0..n { r[i] = o.cub(x0 + i as f32 * d, z0 + j as f32 * d); }); let up = |v: &Vec<f32>| -> Vec<f32> { let m = self.g.n; (0..n * n).map(|q| v[(q / n / 2) * m + (q % n) / 2]).collect() }; Land { sed: up(&self.sed), area: up(&self.area), base: (0..n * n).map(|q| self.base[(q / n / 2) * self.g.n + (q % n) / 2]).collect(), g, it: self.it } }
    /// Cells from the outlets upstream, each with the neighbour it drains to; hollows drain over their lowest rim. A little chance keeps the grid's eight directions from showing.
    fn drain(&self) -> (Vec<u32>, Vec<u32>) {
        let (n, h) = (self.g.n, &self.g.v); let mut fill = vec![f32::MAX; n * n]; let mut recv: Vec<u32> = (0..(n * n) as u32).collect(); let mut order = Vec::with_capacity(n * n); let mut done = vec![false; n * n]; let mut q = BinaryHeap::new();
        for k in 0..n * n { if self.base[k] { fill[k] = h[k]; done[k] = true; q.push(Q(h[k], k as u32)); } }
        while let Some(Q(f, k)) = q.pop() { order.push(k); let (i, j) = ((k as usize % n) as i32, (k as usize / n) as i32); for (dx, dz, _) in NB { let (a, b) = (i + dx, j + dz); if a < 0 || b < 0 || a >= n as i32 || b >= n as i32 { continue; } let m = b as usize * n + a as usize; if done[m] { continue; } done[m] = true; fill[m] = h[m].max(f + 1e-4 + 4e-3 * hash(m as i32, self.it, 11)); recv[m] = k; q.push(Q(fill[m], m as u32)); } }
        let it = self.it; let (f, b) = (&fill, &self.base); rows(&mut recv, n, |j, r| for i in 0..n { let k = j * n + i; if b[k] || f[k] > h[k] { continue; } let mut best = 0.; for (e, (dx, dz, l)) in NB.iter().enumerate() { let (a, c) = (i as i32 + dx, j as i32 + dz); if a < 0 || c < 0 || a >= n as i32 || c >= n as i32 { continue; } let m = c as usize * n + a as usize; let s = (f[k] - f[m]) / l * (0.35 + 1.3 * hash(m as i32, it * 8 + e as i32, 12)); if s > best { best = s; r[i] = m as u32; } } }); (order, recv)
    }
    /// `least`: the area (m2) that must drain through a spot before water cuts; above it slopes are left to falling rock, which makes whole faces instead of crumpled ground.
    fn rivers(&mut self, m: f32, up: &[f32], k: &[f32], dt: f32, least: f32) {
        self.it += 1; let (order, recv) = self.drain(); let (n, d) = (self.g.n, self.g.d); self.area.iter_mut().for_each(|a| *a = d * d); for &c in order.iter().rev() { let r = recv[c as usize]; if r != c { self.area[r as usize] += self.area[c as usize]; } }
        for &c in &order { let c = c as usize; let r = recv[c] as usize; if self.base[c] || r == c { continue; } let l = d * if c % n != r % n && c / n != r / n { 1.41421 } else { 1. }; let h0 = self.g.v[c] + up[c] * dt; let f = k[c] * dt * self.area[c].powf(m) / l * smooth(least * 0.4, least * 2.2, self.area[c]); let hr = self.g.v[r]; let h1 = if h0 > hr { (h0 + f * hr) / (1. + f) } else { hr + 1e-3 }; self.sed[c] = (self.sed[c] - (h0 - h1).max(0.)).max(0.); self.g.v[c] = h1; }
    }
    /// What stands steeper than it can hold slides down and piles up as scree. `hold(cell, height)` = tangent for sound rock; loose stuff holds `loose`.
    fn slides(&mut self, times: usize, rate: f32, loose: f32, hold: impl Fn(usize, f32) -> f32 + Sync) {
        let n = self.g.n; let d = self.g.d; let mut out = vec![[0f32; 2]; n * n]; let mut dh = vec![0f32; n * n];
        for _ in 0..times {
            { let (h, sed) = (&self.g.v, &self.sed); let ex = |c: usize, e: usize, t: f32| -> f32 { let (dx, dz, l) = NB[e]; let m = (c as i32 + dz * n as i32 + dx) as usize; (h[c] - h[m] - t * l * d).max(0.) }; let lim = |c: usize| if sed[c] > 0.5 { loose } else { hold(c, h[c]) };
            rows(&mut out, n, |j, r| for i in 0..n { r[i] = [0.; 2]; if i == 0 || j == 0 || i == n - 1 || j == n - 1 { continue; } let c = j * n + i; let t = lim(c); let (mut s, mut top) = (0., 0f32); for e in 0..8 { let v = ex(c, e, t); s += v; top = top.max(v); } if s > 0. { r[i] = [top * 0.5 * rate, s]; } });
            let o = &out; rows(&mut dh, n, |j, r| for i in 0..n { r[i] = 0.; if i == 0 || j == 0 || i == n - 1 || j == n - 1 { continue; } let c = j * n + i; let mut v = -o[c][0]; for e in 0..8 { let (dx, dz, l) = NB[e]; let m = (c as i32 + dz * n as i32 + dx) as usize; if o[m][1] > 0. { let q = (h[m] - h[c] - lim(m) * l * d).max(0.); v += o[m][0] * q / o[m][1]; } } r[i] = v; }); }
            for c in 0..n * n { if self.base[c] { continue; } self.g.v[c] += dh[c]; self.sed[c] = (self.sed[c] + dh[c]).max(0.); }
        }
    }
    fn creep(&mut self, times: usize, a: impl Fn(usize) -> f32 + Sync) { let n = self.g.n; for _ in 0..times { let o = self.g.v.clone(); let b = &self.base; rows(&mut self.g.v, n, |j, r| if j > 0 && j < n - 1 { for i in 1..n - 1 { let c = j * n + i; if b[c] { continue; } let l = (o[c - 1] + o[c + 1] + o[c - n] + o[c + n]) * 0.2 + (o[c - n - 1] + o[c - n + 1] + o[c + n - 1] + o[c + n + 1]) * 0.05 - o[c]; r[i] = o[c] + l * a(c); } }); } }
    /// Ice: valleys that gather enough snow above `line` are ground out to troughs with steep walls; where they begin, a bowl is left under the crest.
    fn ice(&mut self, line: f32, a0: f32, w0: f32, k: f32) {
        let n = self.g.n; let d = self.g.d; let h = self.g.v.clone(); let mut v = h.clone();
        for c in 0..n * n { let a = self.area[c]; if a < a0 || h[c] < line || self.base[c] { continue; } let w = (w0 * (a / a0).powf(0.27)).min(520.) * smooth(line, line + 130., h[c]).max(0.2); let r = (w * 1.5 / d).ceil() as i32; let (i, j) = ((c % n) as i32, (c / n) as i32); for y in -r..=r { for x in -r..=r { let (a, b) = (i + x, j + y); if a < 1 || b < 1 || a >= n as i32 - 1 || b >= n as i32 - 1 { continue; } let q = ((x * x + y * y) as f32).sqrt() * d / w; if q > 1.5 { continue; } let m = b as usize * n + a as usize; let t = h[c] + w * k * q * q * q; if t < v[m] { v[m] = t; } } } } self.g.v = v;
    }
}
fn bump(x: f32, z: f32, cx: f32, cz: f32, a: f32, rl: f32, rs: f32) -> f32 { let (dx, dz) = (x - cx, z - cz); let (s, c) = a.to_radians().sin_cos(); let (u, v) = ((dx * c + dz * s) / rl, (-dx * s + dz * c) / rs); (-(u * u + v * v)).exp() }
/// How fast the ground rises, 0 to about 1: high where the peaks should stand.
fn uplift(p: &str, x: f32, z: f32) -> f32 {
    let (wx, wz) = (x + 900. * fbm(x / 3600., z / 3600., 4, 3), z + 900. * fbm(x / 3600. + 9., z / 3600., 4, 5));
    if p == "aspen" {
        // a long crest across the north with separate massifs, a lower one far in the south, hills between
        // summits (east, north of the crest line, height, breadth) and the spurs they send towards the house; low saddles between
        let crest = |x: f32| -7000. + 420. * (x / 3100.).sin() + 300. * (x / 1300. + 1.).sin(); let e = (wz - crest(wx)) / if wz > crest(wx) { 1700. } else { 2300. }; let mut wall = 0.30 * (-(e * e)).exp();
        for (px, dz, h, w) in [(-13200., 300., 0.6, 1100.), (-10900., -200., 0.72, 1000.), (-8900., 250., 0.62, 900.), (-7000., -100., 0.78, 1000.), (-5100., 200., 0.66, 850.), (-3700., -250., 0.92, 950.), (-2150., 150., 0.70, 700.), (-900., -100., 1.02, 900.), (650., 250., 0.80, 720.), (2050., -150., 1.0, 900.), (3700., 200., 0.70, 800.), (5300., -200., 0.92, 1000.), (7300., 100., 0.66, 900.), (9300., -200., 0.80, 1000.), (11800., 100., 0.7, 1100.)] {
            wall += h * (0.62 * bump(wx, wz, px, crest(px) + dz, 0., w, w * 1.15) + 0.34 * bump(wx, wz, px + 0.22 * w, crest(px) + dz + 1700., 80., 1500., 430.)); }
        let s = (wz - 9800. - 700. * (wx / 4100.).sin()) / 2300.; let south = 0.34 * (-(s * s)).exp() * (0.8 + 0.5 * gnoise(wx / 2100., 0.7, 21)); let sides = 0.42 * bump(wx, wz, -11500., -1500., 80., 3800., 1700.) + 0.38 * bump(wx, wz, 11800., -800., 95., 4200., 1800.);
        let hills = 0.105 * smooth(-1300., -3600., wz) + 0.05; (wall + south + sides).min(1.2) + hills
    } else {
        let front = smooth(-3200., -7000., wz + 0.12 * wx) * (0.36 + 0.24 * gnoise(wx / 2600., wz / 3400., 21)) * smooth(-19500., -14000., wz); let peak = 1.06 * bump(wx, wz, -2600., -13200., 12., 4500., 2700.) + 0.12 * bump(wx, wz, -2300., -12900., 0., 2700., 1900.); let side = 0.22 * bump(wx, wz, 9500., -11000., 20., 5200., 2200.) + 0.25 * bump(wx, wz, -13500., -9000., 60., 4200., 2300.);
        front + peak + side + 0.012 + 0.03 * smooth(-1500., -3500., wz)
    }
}
/// A pattern of streaks or ribs that run down the slope: noise drawn out along the two axes and the two diagonals, each where it fits the fall.
fn down(gx: f32, gz: f32, x: f32, z: f32, wide: f32, long: f32, f: impl Fn(f32, f32) -> f32) -> f32 {
    let l = gx.hypot(gz).max(1e-3); let (mut s, mut w) = (0., 0.); for (i, (dx, dz)) in [(0f32, 1f32), (0.7071, 0.7071), (1., 0.), (0.7071, -0.7071)].iter().enumerate() { let a = ((gx * dx + gz * dz) / l).abs(); let k = smooth(0.80, 0.97, a); if k <= 0. { continue; } s += k * f((x * dz - z * dx) / wide + i as f32 * 31., (x * dx + z * dz) / long); w += k; } s / w.max(1e-3)
}
fn strata(p: &str, x: f32, y: f32, z: f32) -> f32 { // hardness of the beds, 0 to 1: thin and thick ones, dipping gently
    if p != "aspen" { return 0.5 + 0.5 * gnoise(x / 300., z / 300., 34); } let w = y + 0.09 * x - 0.05 * z + 26. * gnoise(x / 700., z / 700., 31); smooth(-0.25, 0.3, gnoise(w / 58., 0.37, 32) + 0.55 * gnoise(w / 21., 3.7, 33))
}
fn simulate(p: &str, c: &Cfg) -> Land {
    let t0 = std::time::Instant::now(); let n = c.n0; let d = c.size / n as f32; let mut g = Grid::new(n, -c.size / 2., -c.size / 2., d); for q in 0..n * n { g.v[q] = 30. + 25. * fbm((q % n) as f32 * 0.05, (q / n) as f32 * 0.05, 5, 1); }
    let mut l = Land { sed: vec![0.; n * n], area: vec![d * d; n * n], base: vec![false; n * n], g, it: 0 };
    // water leaves by a river that runs west along the valley in front of the house, and over the edges
    let river = |x: f32| -> (f32, f32) { if p == "aspen" { (1900. + 500. * (x / 2600.).sin() + 220. * (x / 900.).sin(), 0.011 * (x + c.size / 2.)) } else { (3200. + 700. * (x / 4000.).sin(), 0.004 * (x + c.size / 2.)) } };
    let setup = |l: &mut Land| -> (Vec<f32>, Vec<f32>) { let n = l.g.n; let d = l.g.d; let (x0, z0) = (l.g.x0, l.g.z0); for i in 0..n { let x = x0 + i as f32 * d; let (z, y) = river(x); let j = ((z - z0) / d).round() as usize; for q in [j * n + i, (j + 1) * n + i] { l.base[q] = true; l.g.v[q] = y; } } for k in 0..n { for q in [k, (n - 1) * n + k, k * n, k * n + n - 1] { if !l.base[q] { l.base[q] = true; l.g.v[q] = l.g.v[q].min(if p == "aspen" { 150. } else { 60. }); } } }
        let mut u = vec![0f32; n * n]; rows(&mut u, n, |j, r| for i in 0..n { r[i] = uplift(p, x0 + i as f32 * d, z0 + j as f32 * d); }); let mut k = vec![0f32; n * n]; rows(&mut k, n, |j, r| for i in 0..n { let (x, z) = (x0 + i as f32 * d, z0 + j as f32 * d); r[i] = (1. + 0.75 * fbm(x / 1500., z / 1500., 4, 8)).max(0.3); }); (u, k) };
    let hold = |x: f32, y: f32, z: f32| -> f32 { let s = strata(p, x, y, z); let k = (0.95 + 0.75 * fbm(x / 800., z / 800., 3, 40).max(-0.45) + 1.0 * s * smooth(300., 650., y)).max(0.72); if p == "aspen" { k } else { mix(0.72, 0.66, smooth(1100., 1500., y)) * k } };
    let (rise, kf) = if p == "aspen" { (10., 0.29) } else { (8.2, 0.30) }; let last = arg("--level").map_or(3, |v| v.parse().unwrap());
    for (level, its, dt, least) in [(0, 120, 1.2, 5e4), (1, 34, 0.4, 2.4e4), (2, 14, 0.13, 7e3), (3, 6, 0.06, 1.2e3)] {
        if level > last { break; } if level > 0 { l = l.finer(); let d = l.g.d; let n = l.g.n; let (x0, z0) = (l.g.x0, l.g.z0); rows(&mut l.g.v, n, |j, r| for i in 0..n { let (x, z) = (x0 + i as f32 * d, z0 + j as f32 * d); r[i] += (fbm(x / (d * 9.), z / (d * 9.), 4, 60 + level as u32) + 0.5 * gnoise(x / (d * 2.3), z / (d * 2.3), 66)) * d * 0.45; }); }
        let (u, k) = setup(&mut l); let u: Vec<f32> = u.iter().map(|v| v * rise).collect(); let k: Vec<f32> = k.iter().map(|v| v * kf).collect(); let (x0, z0, d, n) = (l.g.x0, l.g.z0, l.g.d, l.g.n); let hd = |c: usize, h: f32| hold(x0 + (c % n) as f32 * d, h, z0 + (c / n) as f32 * d);
        for it in 0..its { l.rivers(0.45, &u, &k, dt, least); l.slides(if level > 1 { 3 } else { 2 }, 0.5, 0.68, hd); if level < 2 { let u = &u; let round = if p == "aspen" { 0. } else { 0.16 }; let (x0, z0, d, n) = (l.g.x0, l.g.z0, l.g.d, l.g.n); l.creep(1, |c| 0.05 + 0.14 * smooth(rise * 0.35, rise * 0.12, u[c]) + round * bump(x0 + (c % n) as f32 * d, z0 + (c / n) as f32 * d, -2500., -13100., 0., 3000., 1900.)); } }
        if level == 1 && p == "aspen" { l.ice(430., 1.6e5, 170., 1.1); l.slides(16, 0.5, 0.68, hd); } if level == 2 { if p == "aspen" { l.ice(560., 1.2e5, 110., 1.25); } l.slides(26, 0.5, 0.68, hd); } if level == 3 { l.slides(10, 0.5, 0.68, hd); }
        println!("level {level}: {n} cells of {d:.0} m, top {:.0} m, {:.0} s", l.g.v.iter().cloned().fold(0., f32::max), t0.elapsed().as_secs_f32());
    } l
}
fn store(l: &Land, path: &str) { save_grid(&l.g, path); for (k, v) in [("sed", &l.sed), ("area", &l.area)] { let mut g = Grid::new(l.g.n, l.g.x0, l.g.z0, l.g.d); g.v = v.clone(); save_grid(&g, &format!("{path}.{k}")); } }
fn load(path: &str) -> Land { let g = load_grid(path); let n = g.n; Land { sed: load_grid(&format!("{path}.sed")).v, area: load_grid(&format!("{path}.area")).v, base: vec![false; n * n], g, it: 0 } }

// ------------------------------------------------------------------ the spot for the house
fn spot(p: &str, l: &Land) -> (f32, f32) {
    let g = &l.g; let mut best = (-1e9f32, 0., 0.); let hor = |x: f32, z: f32, h0: f32, b: f32, r0: f32, r1: f32| -> f32 { let (s, c) = b.to_radians().sin_cos(); let mut m = -1f32; let mut r = r0; while r < r1 { m = m.max((g.lin(x + s * r, z - c * r) - h0) / r); r *= 1.06; } m };
    let (zr, near_max) = if p == "aspen" { ((-1500., 1100.), 0.075) } else { ((-1500., 2200.), 0.03) }; let mut z = zr.0; while z <= zr.1 { let mut x = -2600.; while x <= 2600. {
        let h0 = g.lin(x, z); let (gx, gz) = (g.lin(x + 70., z) - g.lin(x - 70., z), g.lin(x, z + 70.) - g.lin(x, z - 70.)); let slope = gx.hypot(gz) / 140.; let mut rough = 0.; for a in 0..12 { let (s, c) = (a as f32 * TAU / 12.).sin_cos(); for r in [40., 90., 180., 300.] { rough += (g.lin(x + c * r, z + s * r) - h0 - (gx / 140. * c + gz / 140. * s) * r).abs() / r; } } rough /= 48.;
        let (mut near, mut far, mut low) = (0f32, 0f32, 1f32); for k in -7..=7 { let b = k as f32 * 9.; let a = hor(x, z, h0, b, 150., 3800.); let f = hor(x, z, h0, b, 4200., 12000.); near += (a - near_max).max(0.); far += f; low = low.min(f - a); } far /= 15.; near /= 15.; let south = hor(x, z, h0, 180., 100., 3000.).max(hor(x, z, h0, 135., 100., 3000.)).max(hor(x, z, h0, 225., 100., 3000.));
        let score = -(slope - 0.05).abs() * 14. - rough * 30. - near * 90. + far * 22. + low.min(0.05) * 20. - (south - 0.05).max(0.) * 40.; if score > best.0 { best = (score, x, z); } x += 50.; } z += 50.; }
    let (_, x, z) = best; let h0 = g.lin(x, z); println!("spot {x:.0}, {z:.0} at {h0:.0} m, score {:.2}", best.0); for k in -9..=9 { let b = k as f32 * 20.; print!("{b:.0}:{:.1}/{:.1} ", hor(x, z, h0, b, 150., 3800.).atan().to_degrees(), hor(x, z, h0, b, 4200., 13000.).atan().to_degrees()); } println!(" (bearing: near horizon / far horizon, degrees)"); (x, z)
}
/// The middle of the land for the app: heights at 12 m, and at 6 m with open sky, drained area and scree for the shading map.
fn cut(p: &str, l: &Land, work: &str) {
    let (cx, cz) = spot(p, l); std::fs::write(format!("{work}/{p}.spot"), format!("{cx} {cz}")).unwrap(); let g = &l.g; let w = |s: &str, v: &[f32]| std::fs::write(format!("{work}/{p}_{s}.f32"), v.iter().flat_map(|x| x.to_le_bytes()).collect::<Vec<u8>>()).unwrap();
    // the red slabs of fins.in stand in skirts of their own rubble
    let fins: Vec<Vec<f32>> = if p == "redrock" { std::fs::read_to_string("assets-src/world/fins.in").unwrap().lines().filter(|l| !l.trim().is_empty() && !l.starts_with('#')).map(|l| l.split_whitespace().map(|x| x.parse().unwrap()).collect()).collect() } else { vec![] };
    let skirt = |x: f32, z: f32| -> f32 { let mut m = 0f32; for f in &fins { let b = f[0].to_radians(); let (dx, dz) = (x - b.sin() * f[1], z + b.cos() * f[1]); if dx.abs().max(dz.abs()) > f[3] + f[5] * 1.6 { continue; } let (s, c) = f[2].to_radians().sin_cos(); let (u, w) = (dx * s - dz * c, dx * c + dz * s); let o = (u.abs() - f[3] * 0.86).max(0.).hypot((w.abs() - f[4] * 0.8).max(0.)); let k = o / (f[5] * (0.95 + 0.4 * gnoise(x / 60., z / 60., 88))); if k < 1. { m = m.max(f[5] * 0.21 * (1. - k) * (1. - k) * (1. + 0.4 * gnoise(x / 33., z / 33., 89)) * smooth(1.25, 0.6, u.abs() / (f[3] + f[5] * 0.5))); } } m };
    let field = |n: usize, d: f32| { let c = (n - 1) as f32 / 2.; let mut v = vec![0f32; n * n]; rows(&mut v, n, |j, r| for i in 0..n { let (x, z) = ((i as f32 - c) * d, (j as f32 - c) * d); let q = (x * x + z * z).sqrt(); r[i] = g.cub(cx + x, cz + z) + skirt(x, z) - 900. * smooth(4700., 6000., q); }); v }; w("h", &field(1025, 12.)); let n = 2049; let f = field(n, 6.);
    let mut o = vec![0f32; n * n]; rows(&mut o, n, |j, r| for i in 0..n { let h = f[j * n + i]; for a in 0..12 { let (s, c) = (a as f32 * TAU / 12.).sin_cos(); let mut m = 0f32; let mut q = 1.; while q < 90. { let (x, y) = ((i as f32 + c * q).round(), (j as f32 + s * q).round()); if x < 0. || y < 0. || x >= n as f32 || y >= n as f32 { break; } m = m.max((f[y as usize * n + x as usize] - h) / (q * 6.)); q *= 1.45; } r[i] += (1. - m / (1. + m * m).sqrt()) / 12.; } });
    let pick = |v: &Vec<f32>, f: &dyn Fn(f32) -> f32| -> Vec<f32> { (0..n * n).map(|q| { let (x, z) = (((q % n) as f32 - 1024.) * 6. + cx, ((q / n) as f32 - 1024.) * 6. + cz); let (i, j) = (((x - g.x0) / g.d) as usize, ((z - g.z0) / g.d) as usize); f(v[j.min(g.n - 1) * g.n + i.min(g.n - 1)]) }).collect() }; w("f", &f); w("o", &o); w("a", &pick(&l.area, &|a| (a / 36.).ln())); w("s", &pick(&l.sed, &|s| s));
}

// ------------------------------------------------------------------ the picture round the horizon
/// Column to bearing (radians, 0 north, clockwise): the north, where the peaks are, gets twice the detail of the south.
const WIDE: usize = 8192; const HALF_N: f32 = 110.; const SHARE_N: f32 = 0.76;
fn bearing(u: f32) -> f32 { let k = SHARE_N / 2.; let d = u - 0.5; let a = if d.abs() < k { d / k * HALF_N } else { d.signum() * (HALF_N + (d.abs() - k) / (0.5 - k) * (180. - HALF_N)) }; a.to_radians() }
#[derive(Clone, Copy, Default)] struct Px { s: [f32; 3], w: [f32; 3], n: [f32; 3], ao: f32, sun: [f32; 5], d: f32, k: f32 }
struct View<'a> { p: &'a str, c: &'a Cfg, l: &'a Land, cx: f32, cz: f32, h0: f32, ao: Grid, warm: Grid, suns: Vec<Grid>, /** pixels per unit of tangent */ res: f32 }
struct Tree { up: f32, y: f32, n: [f32; 3], leaf: bool, v: f32 }
fn m3(a: [f32; 3], b: [f32; 3], t: f32) -> [f32; 3] { [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)] }
fn mul(a: [f32; 3], k: f32) -> [f32; 3] { [a[0] * k, a[1] * k, a[2] * k] }
fn unit(a: [f32; 3]) -> [f32; 3] { let l = (a[0] * a[0] + a[1] * a[1] + a[2] * a[2]).sqrt().max(1e-9); mul(a, 1. / l) }
impl<'a> View<'a> {
    fn sed(&self, x: f32, z: f32) -> f32 { let g = &self.l.g; let (i, j) = (((x - g.x0) / g.d + 0.5) as usize, ((z - g.z0) / g.d + 0.5) as usize); self.l.sed[j.min(g.n - 1) * g.n + i.min(g.n - 1)] }
    fn drained(&self, x: f32, z: f32) -> f32 { let g = &self.l.g; let (i, j) = (((x - g.x0) / g.d + 0.5) as usize, ((z - g.z0) / g.d + 0.5) as usize); self.l.area[j.min(g.n - 1) * g.n + i.min(g.n - 1)] }
    fn grad(&self, x: f32, z: f32, e: f32) -> (f32, f32) { let g = &self.l.g; ((g.lin(x + e, z) - g.lin(x - e, z)) / (2. * e), (g.lin(x, z + e) - g.lin(x, z - e)) / (2. * e)) }
    /// Bare rock at a point, 0..1, by steepness and loose cover.
    fn rocky(&self, sl: f32, sed: f32) -> f32 { smooth(0.72, 1.0, sl) * smooth(5., 1., sed) }
    /// Broken ribs and ledges that the land's grid is too coarse for.
    fn crag(&self, x: f32, z: f32, y: f32, k: f32) -> f32 { if k <= 0. { return 0.; } let (a, b) = (x + 14. * gnoise(x / 47., z / 47., 5), z + 14. * gnoise(x / 47. + 7., z / 47., 5)); let r = ridged(a / 74., b / 74., 4, 61) - 0.5; let s = strata(self.p, x, y, z); let (gx, gz) = self.grad(x, z, 40.); let (wx, wz) = (x + 60. * gnoise(x / 330., z / 330., 64), z + 60. * gnoise(x / 330., z / 330., 67)); let rib = down(gx, gz, wx, wz, 190., 900., |a, b| ridged(a, b, 4, 65)) - 0.5; k * (r * 20. + rib * 84. + (s - 0.5) * 7. + 2.2 * gnoise(x / 11., z / 11., 63)) }
    fn wood(&self, x: f32, z: f32, y: f32, sl: f32) -> (f32, bool) {
        let h = y; let c = self.c; let line = c.treeline + 90. * fbm(x / 900., z / 900., 4, 51) + 40. * gnoise(x / 130., z / 130., 52); let n1 = fbm(x / 420., z / 420., 4, 53); let a = self.drained(x, z); let chute = smooth(5000., 24000., a) * smooth(0.34, 0.55, sl) * smooth(line - 420., line - 200., h);
        let open = if self.p == "aspen" { smooth(0.22, 0.34, n1) * smooth(0.5, 0.2, sl) } else { smooth(0.16, 0.30, n1) * 0.7 }; let k = smooth(line + 70., line - 60., h) * smooth(1.12, 0.78, sl) * (1. - 0.93 * chute) * (1. - open) * smooth(9., 2., (self.sed(x, z) - 3.) * smooth(0.5, 0.7, sl));
        let leaf = self.p == "aspen" && h < 420. + 160. * gnoise(x / 700., z / 700., 57) && gnoise(x / 330., z / 330., 55) + 0.5 * gnoise(x / 95., z / 95., 56) > 0.14; (k, leaf)
    }
    /// The tallest tree over a point: spires on a jittered grid.
    fn tree(&self, x: f32, z: f32, far: f32) -> Option<Tree> {
        let s = 7.; let (gx, gz) = ((x / s).floor(), (z / s).floor()); let mut t = Tree { up: 0., y: 0., n: [0., 1., 0.], leaf: false, v: 0. }; let g = &self.l.g;
        for b in -1..=1 { for a in -1..=1 { let (i, j) = (gx as i32 + a, gz as i32 + b); let (px, pz) = ((i as f32 + 0.1 + 0.8 * hash(i, j, 1)) * s, (j as f32 + 0.1 + 0.8 * hash(i, j, 2)) * s); let y = g.lin(px, pz) - self.h0; let (q, r) = self.grad(px, pz, 10.); let (k, leaf) = self.wood(px, pz, y, q.hypot(r)); if hash(i, j, 3) > k { continue; }
            let v = hash(i, j, 4); let hi = smooth(self.c.treeline + 60., self.c.treeline - 260., y); let h = (if leaf { 13. + 5. * v } else { 13. + 12. * v }) * mix(0.35, 1., hi); let rad = (if leaf { 4.3 } else { 2.7 + 1.1 * v }) * mix(0.6, 1., hi) + far * 0.6; let (dx, dz) = (x - px, z - pz); let d = dx.hypot(dz) / rad; if d >= 1. { continue; }
            let top = if leaf { h * (1. - 0.55 * d * d * d) } else { h * (1. - d).powf(0.85) }; if top > t.up { let o = if leaf { d } else { 0.8 }; t = Tree { up: top, y: top / h, n: unit([dx / rad * o * 1.1, 0.75, dz / rad * o * 1.1]), leaf, v: hash(i, j, 6) }; } } } if t.up > 0. { Some(t) } else { None }
    }
    /// Colours of both seasons, surface direction, at a point on the bare ground or on a tree.
    fn shade(&self, x: f32, z: f32, y: f32, foot: f32, tree: Option<&Tree>) -> Px {
        let g = &self.l.g; let e = foot.max(5.); let (gx, gz) = self.grad(x, z, e); let sl = self.grad(x, z, 14.); let slw = sl.0.hypot(sl.1); let sed = self.sed(x, z); let rk = self.rocky(slw, sed); let aspen = self.p == "aspen";
        let f = |x: f32, z: f32| self.crag(x, z, y, rk); let q = foot.max(3.); let (cx, cz) = if rk > 0. { ((f(x + q, z) - f(x - q, z)) / (2. * q), (f(x, z + q) - f(x, z - q)) / (2. * q)) } else { (0., 0.) }; let grit = 0.10 * (1. - rk) + 0.32 * rk; let (jx, jz) = (gnoise(x / 9., z / 9. + y / 9., 91) * grit, gnoise(x / 9. + 5., z / 9. + y / 9., 92) * grit); let mut n = unit([-(gx + cx * 0.9 + jx), 1., -(gz + cz * 0.9 + jz)]);
        let ao = self.ao.lin(x, z); let warm = self.warm.lin(x, z); let conc = (g.lin(x + 24., z) + g.lin(x - 24., z) + g.lin(x, z + 24.) + g.lin(x, z - 24.)) / 4. - g.lin(x, z); let area = self.drained(x, z);
        let (nb, nc, nd) = (fbm(x / 610., z / 610., 4, 71), gnoise(x / 130., (z + y) / 130., 72), gnoise(x / 28., (z + y) / 28., 73)); let st = strata(self.p, x, y, z); let band = gnoise((y + 0.09 * x - 0.05 * z) / 170., 0.4, 74);
        // rock: grey, warmer and darker beds, black streaks down the walls, paler where it broke lately
        let streak = down(gx, gz, x, z, 17., 210., |a, b| gnoise(a, b, 75) * 0.6 + gnoise(a * 2.4, b * 2.4, 76) * 0.4); let mut rock = if aspen { m3([0.168, 0.162, 0.156], [0.128, 0.112, 0.104], smooth(-0.1, 0.5, band)) } else { [0.196, 0.166, 0.150] }; rock = m3(rock, [0.245, 0.236, 0.224], smooth(0.1, 0.6, nc) * 0.45); rock = mul(rock, (1. + 0.30 * (st - 0.5) + 0.30 * nd + 0.34 * streak).clamp(0.45, 1.7));
        let scree = mul(m3(if aspen { [0.205, 0.193, 0.178] } else { [0.215, 0.186, 0.165] }, [0.160, 0.146, 0.130], smooth(-0.3, 0.4, nb)), 1. + 0.16 * nd + 0.16 * down(gx, gz, x, z, 26., 420., |a, b| gnoise(a, b, 78)));
        let turf = mul(m3([0.078, 0.092, 0.030], [0.150, 0.135, 0.062], smooth(self.c.treeline - 250., self.c.treeline + 260., y + 160. * nb)), 1. + 0.22 * nd + 0.15 * nc);
        let bare = smooth(self.c.treeline + 40., self.c.treeline + 420., y + 230. * nb + 420. * (slw - 0.5)); let loose = smooth(1.5, 5., sed + 1.2 * nd) * smooth(0.42, 0.58, slw); let mut s = m3(turf, scree, bare.max(loose)); s = m3(s, rock, rk);
        // snow that lasts: gullies, bowls, the foot of walls, the sides turned from the sun; more with height
        let hold = smooth(1.42, 0.95, slw + 0.12 * nd); let lie = (y - self.c.snowline) / 330. + if aspen { 0. } else { 0.30 } + conc.clamp(-9., 16.) * 0.085 + 0.20 * smooth(4e3, 6e4, area) * smooth(0.35, 0.6, slw) + (0.80 - ao) * 1.5 + (0.52 - warm) * 1.5 + 0.38 * nb + 0.12 * nc - 0.38 + 1.15 * smooth(-0.02, -0.4, self.crag(x, z, y, rk) / 56.) * rk; let mut snow = smooth(-0.05, 0.13, lie) * hold * smooth(self.c.snowline - 420., self.c.snowline - 250., y);
        if !aspen { snow *= 0.9; } s = m3(s, [0.74, 0.76, 0.79], snow);
        // winter: all but the steepest rock is covered, crests are blown bare in places
        let ws = smooth(1.55, 1.02, slw + 0.30 * (streak * 0.6 + nd * 0.5) + 0.25 * (st - 0.5) - conc.clamp(-8., 8.) * 0.05) * (1. - 0.55 * smooth(3., 9., -conc) * smooth(0.0, 0.5, nc + nd * 0.6)); let cover = if aspen { 1. } else { smooth(500., 1000., y + 200. * nb + (0.55 - warm) * 900.) * 0.95 + 0.25 * smooth(0.5, 0.35, warm) }; let ws = (ws * cover).clamp(0., 1.); let mut w = m3(mul(m3(s, rock, rk * 0.5), 0.8), [0.83, 0.855, 0.90], ws.max(snow)); n = unit(m3(n, unit([-gx, 1., -gz]), 0.55 * ws.max(snow) * 0.5)); let mut open = ao;
        let wood = self.wood(x, z, y, slw); if tree.is_none() && wood.0 > 0. { let k = wood.0; s = m3(s, [0.022, 0.028, 0.013], k * 0.85); w = m3(w, [0.30, 0.33, 0.39], k * 0.5); open *= 1. - 0.6 * k; }
        if let Some(t) = tree { let lit = mix(0.42, 1.15, t.y); if t.leaf { s = mul(m3([0.060, 0.098, 0.022], [0.098, 0.128, 0.034], t.v), lit); w = mul(m3([0.17, 0.150, 0.135], [0.25, 0.235, 0.225], t.v), mix(0.7, 1.05, t.y)); } else { s = mul(m3([0.016, 0.028, 0.014], [0.034, 0.047, 0.021], t.v), lit); if !aspen { s = m3(s, [0.040, 0.050, 0.026], 0.6); } let load = if aspen { 0.42 } else { 0.22 }; w = m3(mul(s, 0.9), [0.62, 0.66, 0.73], load * smooth(0.15, 0.9, t.y) * (0.55 + 0.9 * t.v) * 0.8); } n = unit(m3(unit([-gx, 1., -gz]), t.n, 0.72)); open = ao * mix(0.42, 1., t.y); }
        let mut sun = [0f32; 5]; for k in 0..5 { sun[k] = self.suns[k].lin(x, z); } Px { s, w, n, ao: open, sun, d: 0., k: 1. }
    }
    fn draw(&self, w: usize, h: usize, sx: usize, sy: usize) -> Vec<Px> {
        let c = self.c; let g = &self.l.g; let mut cols = vec![Px::default(); w * h]; // column after column
        rows(&mut cols, h, |i, col| for a in 0..sx {
            let b = bearing((i as f32 + (a as f32 + 0.5) / sx as f32) / w as f32); let (dx, dz) = (b.sin(), -b.cos()); let eye = 2.5; let sub = h * sy; let row = |t: f32| (t - c.v0) / (c.v1 - c.v0) * sub as f32; let mut done = 0i32; let mut top = -1e9f32; let mut last = (0f32, 0f32, false); let mut r = c.from - 150.; let base = |r: f32| g.cub(self.cx + dx * r, self.cz + dz * r) - self.h0 - r * r / 1.49e7; // the earth is round
            while r < c.to { let foot = r / self.res; let (x, z) = (self.cx + dx * r, self.cz + dz * r); let y0 = base(r); let reach = 34.; if (y0 + reach - eye) / r <= top { last = (r, y0, false); r += (foot * 1.4).clamp(3., 9.) * if (y0 + 150. - eye) / r <= top { 2.5 } else { 1. }; continue; }
                let (gx, gz) = self.grad(x, z, 14.); let sl = gx.hypot(gz); let rk = self.rocky(sl, self.sed(x, z)); let y1 = y0 + self.crag(x, z, y0, rk); let woody = y0 < c.treeline + 170. && sl < 1.15; let t = if woody { self.tree(x, z, foot * 0.25) } else { None }; let y = y1 + t.as_ref().map_or(0., |t| t.up); let e = (y - eye) / r;
                if e > top { let to = row(e).floor().min(sub as f32 - 1.) as i32; let from = done; if to >= from { // the piece of slope between the last step and this one, or the side of a tree
                        for k in from..=to { let q = c.v0 + (k as f32 + 0.5) / sub as f32 * (c.v1 - c.v0); let (yy, rr) = if last.2 || t.is_some() || (y - last.1).abs() < 1e-3 { (q * r + eye, r) } else { let f = (((q * r + eye) - last.1) / (y - last.1)).clamp(0., 1.); (q * r + eye, mix(last.0, r, f)) }; let (x, z) = (self.cx + dx * rr, self.cz + dz * rr);
                            let mut o = if let Some(t) = &t { let low = ((yy - y1) / (t.up / t.y.max(0.05))).clamp(0., 1.); self.shade(x, z, y0, foot, Some(&Tree { up: t.up, y: low.min(t.y.max(low)), n: t.n, leaf: t.leaf, v: t.v })) } else { self.shade(x, z, yy, foot, None) }; o.d = rr;
                            let p = &mut col[(k as usize) / sy]; for m in 0..3 { p.s[m] += o.s[m]; p.w[m] += o.w[m]; p.n[m] += o.n[m]; } p.ao += o.ao; for m in 0..5 { p.sun[m] += o.sun[m]; } p.d += o.d; p.k += 1.; } done = to + 1; } top = e; }
                last = (r, y1, t.is_some()); r += (foot * 0.8).clamp(1.8, 5.); } }); cols
    }
}
fn pano(p: &str, c: &Cfg, l: &Land, work: &str) {
    let t0 = std::time::Instant::now(); let s = std::fs::read_to_string(format!("{work}/{p}.spot")).unwrap(); let v: Vec<f32> = s.split(' ').map(|x| x.parse().unwrap()).collect(); let (cx, cz) = (v[0], v[1]); let h0 = l.g.lin(cx, cz); let g = &l.g; let m = g.n / 2; let d = g.d * 2.; let half = Grid { n: m, x0: g.x0, z0: g.z0, d, v: (0..m * m).map(|q| g.v[(q / m) * 2 * g.n + (q % m) * 2]).collect() };
    let field = |f: &(dyn Fn(f32, f32, f32) -> f32 + Sync)| -> Grid { let mut o = Grid::new(m, g.x0, g.z0, d); let h = &half; rows(&mut o.v, m, |j, r| for i in 0..m { r[i] = f(g.x0 + i as f32 * d, g.z0 + j as f32 * d, h.v[j * m + i]); }); o };
    let away = |x: f32, z: f32| { let r = (x - cx).hypot(z - cz); r < c.from - 300. || r > c.to + 200. };
    let ao = field(&|x, z, h| { if away(x, z) { return 1.; } let mut s = 0.; for a in 0..14 { let (e, k) = (a as f32 * TAU / 14.).sin_cos(); let mut t = 0f32; let mut r = d; while r < 1300. { t = t.max((half.lin(x + k * r, z + e * r) - h) / r); r *= 1.5; } s += 1. / (1. + t * t); } s / 14. });
    // how much sun a slope gets over the day, 0..1: decides where snow lasts
    let warm = field(&|x, z, _| { if away(x, z) { return 0.5; } let (gx, gz) = ((half.lin(x + d, z) - half.lin(x - d, z)) / (2. * d), (half.lin(x, z + d) - half.lin(x, z - d)) / (2. * d)); let n = unit([-gx, 1., -gz]); let mut s = 0.; for (az, el) in [(100f32, 25f32), (140., 48.), (180., 58.), (225., 45.), (262., 22.)] { let (a, e) = (az.to_radians(), el.to_radians()); s += (n[0] * a.sin() * e.cos() + n[1] * e.sin() - n[2] * a.cos() * e.cos()).max(0.); } s / 5. });
    let suns: Vec<Grid> = c.suns.iter().map(|q| { let (a, e) = (q[0].to_radians(), q[1].to_radians()); let (sx, sz, t) = (a.sin(), -a.cos(), e.tan()); field(&|x, z, h| { if away(x, z) { return 1.; } let mut k = 1f32; let mut r = d; while r < 9000. { let gap = h + 3. + t * r - half.lin(x + sx * r, z + sz * r); k = k.min(0.5 + gap / (r * 0.018 + 5.)); if k <= 0. { return 0.; } if h + t * r > c.top + 700. { break; } r += d * 0.75 + r * 0.02; } k.clamp(0., 1.) }) }).collect();
    println!("fields {:.0} s", t0.elapsed().as_secs_f32()); let small = std::env::args().any(|a| a == "--half"); let w = if small { WIDE / 2 } else { WIDE }; let res = SHARE_N * w as f32 / (2. * HALF_N).to_radians(); let h = ((c.v1 - c.v0) * res / 16.).round() as usize * 16;
    let view = View { p, c, l, cx, cz, h0, ao, warm, suns, res }; let (sx, sy) = if small { (2, 2) } else { (3, 3) }; let px = view.draw(w, h, sx, sy); println!("{w} x {h} in {:.0} s", t0.elapsed().as_secs_f32());
    // rows from the top; the first band above the skyline takes the colours below it, so that filtering does not bleed
    let full = (sx * sy) as f32; let mut out: Vec<Vec<u8>> = vec![vec![0; w * h * 3]; 4]; let mut sun = vec![vec![0u8; w * h]; 5]; let b = |v: f32| (v.clamp(0., 1.) * 255. + 0.5) as u8; let srgb = |v: f32| b(if v < 0.0031308 { v * 12.92 } else { 1.055 * v.powf(1. / 2.4) - 0.055 }); let mut sky = vec![0f32; w]; let mut dist = vec![0f32; w * h];
    for i in 0..w { let a = bearing((i as f32 + 0.5) / w as f32); let (rt, to) = ([a.cos(), 0., a.sin()], [-a.sin(), 0., a.cos()]); let mut keep = Px::default(); for k in 0..h { let q = px[i * h + k]; let cov = q.k / full; if q.k > 0. { let v = 1. / q.k; keep = Px { s: mul(q.s, v), w: mul(q.w, v), n: unit(q.n), ao: q.ao * v, sun: q.sun.map(|s| s * v), d: q.d * v, k: 1. }; if cov > 0.5 { sky[i] = c.v0 + (k + 1) as f32 / h as f32 * (c.v1 - c.v0); } } let o = (h - 1 - k) * w + i; let o3 = o * 3; dist[o] = keep.d;
        for m in 0..3 { out[0][o3 + m] = srgb(keep.s[m]); out[1][o3 + m] = srgb(keep.w[m]); } let n = keep.n; let (nr, nu) = (n[0] * rt[0] + n[2] * rt[2], n[1]); let _ = to; out[2][o3] = b(nr * 0.5 + 0.5); out[2][o3 + 1] = b(nu * 0.5 + 0.5); out[2][o3 + 2] = b(keep.ao); out[3][o3] = b(cov); out[3][o3 + 1] = b((keep.d / 3000.).max(1.).ln() / (7f32).ln()); for m in 0..5 { sun[m][o] = b(keep.sun[m]); } } }
    for (k, v) in [("summer", &out[0]), ("winter", &out[1]), ("shape", &out[2]), ("air", &out[3])] { std::fs::write(format!("{work}/{p}-{k}.raw"), v).unwrap(); } std::fs::write(format!("{work}/{p}-sun.raw"), sun.concat()).unwrap();
    // a coarse net for the mesh: skyline and distances
    let (nu, nv) = (384usize, 14usize); let mut f = Pack::new(); f.meta("w", w.to_string()); f.meta("h", h.to_string()); f.meta("v0", c.v0.to_string()); f.meta("v1", c.v1.to_string()); f.meta("halfNorth", HALF_N.to_string()); f.meta("shareNorth", SHARE_N.to_string()); f.meta("suns", format!("{:?}", c.suns)); f.meta("nu", nu.to_string()); f.meta("nv", nv.to_string());
    let line: Vec<f32> = (0..=nu).map(|q| { let i = q * w / nu; let r = w / nu; (0..2 * r + 1).map(|k| sky[(i + w + k - r) % w]).fold(-1., f32::max) }).collect(); let mut dd = vec![]; for q in 0..=nu { let i = (q * w / nu) % w; for k in 0..=nv { let t = mix(c.v0, line[q], k as f32 / nv as f32); let y = ((c.v1 - t) / (c.v1 - c.v0) * h as f32).clamp(0., h as f32 - 1.) as usize; dd.push(dist[y * w + i]); } } f.f32s("line", &line); f.f32s("dist", &dd); f.save(&format!("{work}/{p}-net.bin")); println!("skyline, degrees by bearing: {}", (-8..=9).map(|k| { let b = k as f32 * 20.; let u = if b.abs() < HALF_N { 0.5 + b / HALF_N * SHARE_N / 2. } else { 0.5 + b.signum() * (SHARE_N / 2. + (b.abs() - HALF_N) / (180. - HALF_N) * (0.5 - SHARE_N / 2.)) }; format!("{b:.0}:{:.1}", line[(u * nu as f32) as usize % nu].atan().to_degrees()) }).collect::<Vec<_>>().join(" "));
}
fn main() {
    let a: Vec<String> = std::env::args().collect(); let (p, work, job) = (a[1].as_str(), a[2].as_str(), a[3].as_str()); let c = cfg(p); let path = format!("{work}/{p}.land"); if job == "land" { let l = simulate(p, &c); store(&l, &path); shade(&l.g, &format!("{work}/{p}.pgm")); return; }
    let l = load(&path); if job == "cut" { cut(p, &l, work); } else { pano(p, &c, &l, work); }
}
