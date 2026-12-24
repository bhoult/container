//! Landscapes for the distance: rivers cut uplifted rock (stream power law, solved implicitly over the drainage tree), slopes that are too steep slide,
//! soil creeps, hard and soft layers stand at different angles. Writes raw f32 heights and a detail pass; pack.py turns them into web files.
//!   terra <desert|meadow|forest> <outdir> [seed]
use std::{cmp::Ordering, collections::BinaryHeap, env, fs};

// ---------- noise
fn hash(x: i32, y: i32, s: u32) -> u32 { let mut h = (x as u32).wrapping_mul(374761393).wrapping_add((y as u32).wrapping_mul(668265263)).wrapping_add(s.wrapping_mul(1274126177)); h = (h ^ (h >> 13)).wrapping_mul(1274126177); h = (h ^ (h >> 16)).wrapping_mul(2246822519); h ^ (h >> 15) }
fn rnd(x: i32, y: i32, s: u32) -> f32 { hash(x, y, s) as f32 / 4294967296.0 }
fn noise(x: f32, y: f32, s: u32) -> f32 {
    let (xi, yi) = (x.floor(), y.floor()); let (fx, fy) = (x - xi, y - yi); let (i, j) = (xi as i32, yi as i32); let g = |a: i32, b: i32, dx: f32, dy: f32| { let t = rnd(a, b, s) * std::f32::consts::TAU; t.cos() * dx + t.sin() * dy };
    let u = fx * fx * fx * (fx * (fx * 6.0 - 15.0) + 10.0); let v = fy * fy * fy * (fy * (fy * 6.0 - 15.0) + 10.0); let a = g(i, j, fx, fy); let b = g(i + 1, j, fx - 1.0, fy); let c = g(i, j + 1, fx, fy - 1.0); let d = g(i + 1, j + 1, fx - 1.0, fy - 1.0); let p = a + (b - a) * u; let q = c + (d - c) * u; p + (q - p) * v
}
fn fbm(mut x: f32, mut y: f32, oct: u32, gain: f32, s: u32) -> f32 { let (mut t, mut a, mut n) = (0.0, 1.0, 0.0); for o in 0..oct { t += a * noise(x, y, s + o); n += a; a *= gain; let q = x * 1.6 - y * 1.2; y = x * 1.2 + y * 1.6; x = q; } t / n * 1.5 }
fn smooth(a: f32, b: f32, x: f32) -> f32 { let t = ((x - a) / (b - a)).clamp(0.0, 1.0); t * t * (3.0 - 2.0 * t) }

// ---------- erosion
#[derive(PartialEq)] struct Q(f32, u32); impl Eq for Q {} impl PartialOrd for Q { fn partial_cmp(&self, o: &Self) -> Option<Ordering> { Some(self.cmp(o)) } } impl Ord for Q { fn cmp(&self, o: &Self) -> Ordering { o.0.total_cmp(&self.0).then(o.1.cmp(&self.1)) } }
const NB: [(i32, i32); 8] = [(1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, 1), (1, -1), (-1, -1)];
struct Land { it: i32, n: usize, cell: f32, h: Vec<f32>, sed: Vec<f32>, area: Vec<f32>, base: Vec<bool> }
impl Land {
    fn new(n: usize, cell: f32, f: impl Fn(f32, f32) -> f32) -> Land { let c = (n - 1) as f32 / 2.0; let h: Vec<f32> = (0..n * n).map(|k| f(((k % n) as f32 - c) * cell, ((k / n) as f32 - c) * cell)).collect(); let base = (0..n * n).map(|k| { let (i, j) = (k % n, k / n); i == 0 || j == 0 || i == n - 1 || j == n - 1 }).collect(); Land { it: 0, n, cell, h, sed: vec![0.0; n * n], area: vec![0.0; n * n], base } }
    fn xz(&self, k: usize) -> (f32, f32) { let c = (self.n - 1) as f32 / 2.0; (((k % self.n) as f32 - c) * self.cell, ((k / self.n) as f32 - c) * self.cell) }
    /// Cells from the outlets upstream, each with the neighbour it drains to. Hollows drain over their lowest rim.  A little chance keeps the grid's eight directions from showing.
    fn drain(&self) -> (Vec<u32>, Vec<u32>, Vec<f32>) {
        let (n, h) = (self.n, &self.h); let mut fill = vec![f32::MAX; n * n]; let mut recv: Vec<u32> = (0..n as u32 * n as u32).collect(); let mut order = Vec::with_capacity(n * n); let mut done = vec![false; n * n]; let mut q = BinaryHeap::new();
        for k in 0..n * n { if self.base[k] { fill[k] = h[k]; done[k] = true; q.push(Q(h[k], k as u32)); } }
        while let Some(Q(f, k)) = q.pop() { order.push(k); let (i, j) = ((k as usize % n) as i32, (k as usize / n) as i32); for (dx, dz) in NB { let (a, b) = (i + dx, j + dz); if a < 0 || b < 0 || a >= n as i32 || b >= n as i32 { continue; } let m = b as usize * n + a as usize; if done[m] { continue; } done[m] = true; fill[m] = h[m].max(f + 1e-4 + 4e-3 * rnd(m as i32, self.it, 11)); recv[m] = k; q.push(Q(fill[m], m as u32)); } }
        for k in 0..n * n { if self.base[k] || fill[k] > h[k] { continue; } let (i, j) = ((k % n) as i32, (k / n) as i32); let mut best = 0.0; for (e, (dx, dz)) in NB.iter().enumerate() { let (a, b) = (i + dx, j + dz); if a < 0 || b < 0 || a >= n as i32 || b >= n as i32 { continue; } let m = b as usize * n + a as usize; let s = (fill[k] - fill[m]) / if e < 4 { 1.0 } else { 1.41421 } * (0.35 + 1.3 * rnd(m as i32, self.it * 8 + e as i32, 12)); if s > best { best = s; recv[k] = m as u32; } } }
        (order, recv, fill)
    }
    /// One step of `dt` years: uplift, rivers, then the steepest slope each spot can hold.
    fn rivers(&mut self, dt: f32, m: f32, up: impl Fn(usize) -> f32, k: impl Fn(usize, f32) -> f32) {
        self.it += 1; let (order, recv, _) = self.drain(); let n = self.n; self.area.iter_mut().for_each(|a| *a = self.cell * self.cell); for &c in order.iter().rev() { let r = recv[c as usize]; if r != c { self.area[r as usize] += self.area[c as usize]; } }
        for &c in &order { let c = c as usize; let r = recv[c] as usize; if self.base[c] || r == c { continue; } let d = self.cell * if (c % n != r % n) && (c / n != r / n) { 1.41421 } else { 1.0 }; let h0 = self.h[c] + up(c) * dt; let f = k(c, h0) * dt * self.area[c].powf(m) / d; let hr = self.h[r]; let h1 = if h0 > hr { (h0 + f * hr) / (1.0 + f) } else { hr + 1e-3 }; self.sed[c] = (self.sed[c] - (h0 - h1).max(0.0)).max(0.0); self.h[c] = h1; }
    }
    /// Material on slopes steeper than the ground can hold slides down and piles up as scree. `hold(cell, height, loose)` = tangent of the angle.
    fn slides(&mut self, times: usize, rate: f32, hold: impl Fn(usize, f32, bool) -> f32) {
        let n = self.n; let mut d = vec![0f32; n * n];
        for _ in 0..times {
            d.fill(0.0);
            for j in 1..n - 1 { for i in 1..n - 1 { let c = j * n + i; let h = self.h[c]; let t = hold(c, h, self.sed[c] > 0.3); let (mut sum, mut top) = (0.0, 0.0f32); let mut ex = [0f32; 8]; for (e, (dx, dz)) in NB.iter().enumerate() { let m = (c as i32 + dz * n as i32 + dx) as usize; let l = self.cell * if e < 4 { 1.0 } else { 1.41421 }; let v = h - self.h[m] - t * l; if v > 0.0 { ex[e] = v; sum += v; top = top.max(v); } } if sum > 0.0 { let mv = top * 0.5 * rate; for (e, (dx, dz)) in NB.iter().enumerate() { if ex[e] > 0.0 { let m = (c as i32 + dz * n as i32 + dx) as usize; d[m] += mv * ex[e] / sum; } } d[c] -= mv; } } }
            for c in 0..n * n { if self.base[c] { continue; } self.h[c] += d[c]; self.sed[c] = (self.sed[c] + d[c]).max(0.0); }
        }
    }
    /// Soil creep: rounds crests and fills hollows. `a` in cells squared, below 0.24 per pass.
    fn creep(&mut self, times: usize, a: impl Fn(usize) -> f32) { let n = self.n; for _ in 0..times { let o = self.h.clone(); for j in 1..n - 1 { for i in 1..n - 1 { let c = j * n + i; if self.base[c] { continue; } let l = (o[c - 1] + o[c + 1] + o[c - n] + o[c + n]) * 0.2 + (o[c - n - 1] + o[c - n + 1] + o[c + n - 1] + o[c + n + 1]) * 0.05 - o[c]; self.h[c] = o[c] + l * a(c); } } } }
    fn at(&self, x: f32, z: f32) -> f32 { sample(&self.h, self.n, self.cell, x, z) }
    /// Same land on a grid of another size, centred at (cx, cz) and turned by `rot`.
    fn cut(&self, n: usize, cell: f32, cx: f32, cz: f32, rot: f32) -> Land { let (s, c) = rot.sin_cos(); let mut l = Land::new(n, cell, |x, z| self.at(cx + x * c - z * s, cz + x * s + z * c)); let sed = Land::new(n, cell, |x, z| sample(&self.sed, self.n, self.cell, cx + x * c - z * s, cz + x * s + z * c)); l.sed = sed.h; l }
}
fn sample(h: &[f32], n: usize, cell: f32, x: f32, z: f32) -> f32 { // cubic (Catmull-Rom)
    let f = (n - 1) as f32 / 2.0; let u = (x / cell + f).clamp(0.0, n as f32 - 1.001); let v = (z / cell + f).clamp(0.0, n as f32 - 1.001); let (i, j) = (u as i32, v as i32); let (a, b) = (u - i as f32, v - j as f32); let w = |t: f32| [(-t + 2.0 * t * t - t * t * t) * 0.5, (2.0 - 5.0 * t * t + 3.0 * t * t * t) * 0.5, (t + 4.0 * t * t - 3.0 * t * t * t) * 0.5, (-t * t + t * t * t) * 0.5]; let (wx, wz) = (w(a), w(b)); let c = |k: i32| k.clamp(0, n as i32 - 1) as usize; let mut s = 0.0; for q in 0..4 { let mut r = 0.0; for p in 0..4 { r += wx[p] * h[c(j + q as i32 - 1) * n + c(i + p as i32 - 1)]; } s += wz[q] * r; } s
}
/// Share of the sky each cell sees (darkens gullies and the foot of cliffs).
fn openness(l: &Land) -> Vec<f32> { let n = l.n as i32; let mut o = vec![0f32; l.h.len()]; let dirs = 12; for d in 0..dirs { let t = d as f32 / dirs as f32 * std::f32::consts::TAU; let (dx, dz) = (t.cos(), t.sin()); for j in 0..n { for i in 0..n { let h = l.h[(j * n + i) as usize]; let mut m = 0f32; let mut r = 1.0; while r < 90.0 { let (a, b) = ((i as f32 + dx * r).round() as i32, (j as f32 + dz * r).round() as i32); if a < 0 || b < 0 || a >= n || b >= n { break; } m = m.max((l.h[(b * n + a) as usize] - h) / (r * l.cell)); r *= 1.45; } o[(j * n + i) as usize] += 1.0 - m / (1.0 + m * m).sqrt(); } } } o.iter_mut().for_each(|v| *v /= dirs as f32); o }
fn write(p: &str, v: &[f32]) { let b: Vec<u8> = v.iter().flat_map(|x| x.to_le_bytes()).collect(); fs::write(p, b).unwrap(); }

// ---------- places
/// Sandstone towers and tablelands over a wide valley floor. Placed by hand for the views from the house, shaped by erosion of hard and soft beds.
fn desert(seed: u32) -> Land {
    let (n, cell) = (1025, 12.0); // [bearing from north clockwise, distance, half length, half width, turn of its long axis, height]
    let blocks: &[[f32; 6]] = &[[314.0, 2700.0, 560.0, 250.0, 20.0, 262.0], [334.0, 2150.0, 150.0, 95.0, 25.0, 232.0], [347.0, 3500.0, 330.0, 170.0, -30.0, 275.0], [6.0, 2450.0, 88.0, 70.0, 0.0, 246.0], [12.5, 2600.0, 30.0, 26.0, 0.0, 205.0], [24.0, 3700.0, 760.0, 330.0, 75.0, 290.0], [55.0, 2900.0, 300.0, 170.0, 30.0, 245.0], [84.0, 3900.0, 800.0, 400.0, 100.0, 300.0], [118.0, 3300.0, 190.0, 120.0, 0.0, 235.0], [142.0, 4100.0, 850.0, 330.0, 50.0, 260.0], [172.0, 2800.0, 260.0, 130.0, 80.0, 240.0], [186.0, 3100.0, 95.0, 72.0, 0.0, 225.0], [206.0, 4000.0, 900.0, 360.0, 120.0, 280.0], [238.0, 3000.0, 340.0, 200.0, 140.0, 240.0], [264.0, 4000.0, 850.0, 400.0, 85.0, 300.0], [290.0, 3700.0, 420.0, 200.0, 40.0, 265.0], [333.0, 4300.0, 1100.0, 360.0, 68.0, 330.0]];
    let floor = |x: f32, z: f32| { let r = x.hypot(z); 9.0 * fbm(x / 900.0, z / 900.0, 4, 0.5, seed + 9) * smooth(150.0, 1500.0, r) + 0.006 * r };
    let table = |x: f32, z: f32| { let wx = x + 170.0 * fbm(x / 640.0, z / 640.0, 5, 0.55, seed + 20); let wz = z + 170.0 * fbm(x / 640.0, z / 640.0, 5, 0.55, seed + 30); let mut t = 0f32; for b in blocks { let a = b[0].to_radians(); let (cx, cz) = (a.sin() * b[1], -a.cos() * b[1]); let q = b[4].to_radians(); let (s, c) = q.sin_cos(); let (dx, dz) = (wx - cx, wz - cz); let (u, v) = ((dx * c + dz * s) / b[2], (-dx * s + dz * c) / b[3]); let d = (u.abs().powf(2.6) + v.abs().powf(2.6)).powf(1.0 / 2.6); let e = (d - 1.0) * b[3].min(b[2]) + 16.0 * fbm(x / 75.0, z / 75.0, 3, 0.5, seed + 71); let top = b[5] * (1.0 - 0.07 * smooth(-0.3, 0.5, fbm(x / 260.0, z / 260.0, 3, 0.5, seed + 77))); t = t.max(if e < 0.0 { top } else if e < 14.0 { top + (92.0 - top) * e / 14.0 } else { (92.0 - (e - 14.0) * 0.56).max(0.0) }); } t };
    let mut l = Land::new(n, cell, |x, z| floor(x, z) + table(x, z)); let nn = n; for k in 0..nn * nn { let (x, z) = l.xz(k); if table(x, z) < 1.0 && fbm(x / 600.0, z / 600.0, 3, 0.5, seed + 41).abs() < 0.03 { l.base[k] = true; } if x.hypot(z) < 900.0 { l.base[k] = true; } }
    // beds, by height above the floor: soft slope-forming shale with thin ledges, then a massive cliff, then a stepped cap
    let bed = move |h: f32, x: f32, z: f32| -> f32 { let y = h - 0.006 * x.hypot(z) + 7.0 * noise(x / 700.0, z / 700.0, seed + 5); if y < 92.0 { if (y * 0.055 + 0.2).fract() < 0.16 { 0.55 } else { 0.1 } } else if y < 205.0 { 1.0 } else if y < 222.0 { 0.25 } else { 0.8 } };
    for it in 0..34 {
        let xy: Vec<(f32, f32)> = (0..n * n).map(|k| l.xz(k)).collect(); l.rivers(2.0e3, 0.42, |_| 0.0, |k, h| { let (x, z) = xy[k]; let b = bed(h, x, z); 0.6e-4 * (1.08 - b) * (0.6 + 0.9 * rnd(k as i32, it, 5)) });
        l.slides(6, 0.6, |k, h, loose| { let (x, z) = xy[k]; let b = bed(h, x, z); if loose { 0.62 } else { 0.55 + 9.0 * b * b * (0.75 + 0.5 * noise(x / 46.0, z / 46.0, 8 + seed)) } });
    } l.creep(1, |_| 0.12); l
}
/// Rolling country rising to long blue ridges.
fn meadow(seed: u32) -> Land {
    let (n, cell) = (1024 + 1, 24.0); let mut l = Land::new(n, cell, |x, z| 60.0 + 25.0 * fbm(x / 2500.0, z / 2500.0, 5, 0.5, seed)); let up: Vec<f32> = (0..n * n).map(|k| { let (x, z) = l.xz(k); 0.18 + 1.3 * smooth(-0.05, 0.55, fbm(x / 5200.0, z / 3400.0, 4, 0.45, seed + 3)) }).collect(); let kv: Vec<f32> = (0..n * n).map(|k| { let (x, z) = l.xz(k); 0.7 + 0.6 * fbm(x / 1800.0, z / 1800.0, 3, 0.5, seed + 8) }).collect();
    for _ in 0..160 { l.rivers(2.5e4, 0.42, |k| up[k] * 1.7e-4, |k, _| 1.4e-5 * kv[k].max(0.2)); l.slides(1, 0.5, |_, _, _| 0.45); l.creep(6, |_| 0.22); } l
}
/// Wooded mountains with a few hundred metres between valley and ridge.
fn forest(seed: u32) -> Land {
    let (n, cell) = (1024 + 1, 24.0); let mut l = Land::new(n, cell, |x, z| 100.0 + 90.0 * fbm(x / 3000.0, z / 3000.0, 5, 0.5, seed)); let up: Vec<f32> = (0..n * n).map(|k| { let (x, z) = l.xz(k); 0.55 + 0.8 * smooth(-0.4, 0.6, fbm(x / 6000.0, z / 6000.0, 4, 0.5, seed + 3)) }).collect(); let kv: Vec<f32> = (0..n * n).map(|k| { let (x, z) = l.xz(k); (0.9 + 0.8 * fbm(x / 1500.0, z / 1500.0, 4, 0.5, seed + 8)).max(0.25) }).collect();
    for _ in 0..150 { l.rivers(2.5e4, 0.45, |k| up[k] * 3.2e-4, |k, _| 9.0e-6 * kv[k]); l.slides(2, 0.5, |_, _, _| 0.7); l.creep(2, |_| 0.15); } l
}
/// Find the best spot for a house and how to turn the land: gentle, falling to the south, ridges at a good distance.
fn spot(l: &Land, want: [f32; 5]) -> (f32, f32, f32) {
    // want: slope near, rise of horizon south (tangent), rise north, height of the far crest over the house, weight of flatness
    let half = (l.n - 1) as f32 * l.cell / 2.0 - 7000.0; let mut best = (f32::MIN, 0.0, 0.0, 0.0); let mut z = -half; while z <= half { let mut x = -half; while x <= half {
        let h0 = l.at(x, z); let (gx, gz) = (l.at(x + 90.0, z) - l.at(x - 90.0, z), l.at(x, z + 90.0) - l.at(x, z - 90.0)); let g = gx.hypot(gz) / 180.0; let (dx, dz) = (-gx / (gx.hypot(gz) + 1e-6), -gz / (gx.hypot(gz) + 1e-6)); // downhill
        let hor = |ax: f32, az: f32| { let mut m = -1f32; let mut top = -1e9f32; let mut r = 200.0; while r < 5600.0 { let h = l.at(x + ax * r, z + az * r) - h0; m = m.max(h / r); top = top.max(h); r *= 1.12; } (m, top) };
        let (s, st) = hor(dx, dz); let (nn, _) = hor(-dx, -dz); let (e, _) = hor(-dz, dx); let (w, _) = hor(dz, -dx); let mut rough = 0.0; for a in 0..12 { let t = a as f32 / 12.0 * std::f32::consts::TAU; for r in [60.0, 160.0, 320.0] { let q = l.at(x + t.cos() * r, z + t.sin() * r) - h0 - (gx / 180.0 * t.cos() + gz / 180.0 * t.sin()) * r; rough += q.abs() / r; } }
        let score = -(g - want[0]).abs() * 30.0 - (s - want[1]).abs() * 25.0 - (nn - want[2]).abs() * 12.0 - (e - want[1]).abs() * 6.0 - (w - want[1]).abs() * 6.0 - (st - want[3]).abs() / 90.0 - rough / 36.0 * want[4]; if score > best.0 { best = (score, x, z, dx.atan2(dz)); } x += 96.0; } z += 96.0; }
    // turning by `rot` maps local +z to downhill
    println!("spot score {:.2} at {:.0}, {:.0} turn {:.0} deg", best.0, best.1, best.2, best.3.to_degrees()); (best.1, best.2, -best.3)
}
fn main() {
    let a: Vec<String> = env::args().collect(); let (kind, out) = (a[1].as_str(), a[2].as_str()); let seed: u32 = a.get(3).and_then(|s| s.parse().ok()).unwrap_or(1); fs::create_dir_all(out).unwrap(); let t = std::time::Instant::now();
    let l = match kind {
        "desert" => desert(seed),
        "meadow" => { let l = meadow(seed); let (x, z, r) = spot(&l, [0.05, 0.075, 0.05, 280.0, 60.0]); l.cut(1025, 12.0, x, z, r) }
        "forest" => { let l = forest(seed); let (x, z, r) = spot(&l, [0.13, 0.15, 0.2, 430.0, 40.0]); l.cut(1025, 12.0, x, z, r) }
        k => panic!("unknown place {k}"),
    }; println!("{kind}: shaped in {:.0} s", t.elapsed().as_secs_f32());
    // the land ends 5.7 km from the house: it sinks away behind the last crests, so that no cut edge shows
    let rim = |l: &mut Land| for k in 0..l.h.len() { let (x, z) = l.xz(k); let r = x.hypot(z); if r > 4700.0 { l.h[k] -= 900.0 * smooth(4700.0 + 350.0 * noise(x / 900.0, z / 900.0, 3), 6000.0, r) } }; let mut l = l;
    // the same land twice as fine: small gullies and ledges for the shading map
    let mut f = l.cut(2049, 6.0, 0.0, 0.0, 0.0); f.base.iter_mut().zip(0..).for_each(|(b, k): (&mut bool, usize)| { if k % 97 == 0 && f.sed[k] < 0.0 { *b = true; } });
    let amp = match kind { "desert" => 5.0, "meadow" => 1.2, _ => 9.0 }; for k in 0..f.h.len() { let (x, z) = f.xz(k); let s = ((l.at(x + 12.0, z) - l.at(x - 12.0, z)).hypot(l.at(x, z + 12.0) - l.at(x, z - 12.0)) / 24.0).min(1.5); f.h[k] += amp * (0.12 + s) * fbm(x / 95.0, z / 95.0, 5, 0.6, seed + 50); }
    let (dt, kk, th) = match kind { "desert" => (2.0e3, 7.0e-5, 3.5), "meadow" => (1.5e4, 8.0e-6, 0.6), _ => (2.0e4, 8.0e-6, 0.85) }; for _ in 0..12 { f.rivers(dt, 0.42, |_| 0.0, |_, _| kk); f.slides(3, 0.5, |_, _, loose| if loose { 0.65 } else { th }); if kind == "meadow" { f.creep(2, |_| 0.2); } }
    rim(&mut l); let o = openness(&f); rim(&mut f); let area: Vec<f32> = f.area.iter().map(|a| (a / 36.0).ln()).collect(); write(&format!("{out}/{kind}_h.f32"), &l.h); write(&format!("{out}/{kind}_f.f32"), &f.h); write(&format!("{out}/{kind}_o.f32"), &o); write(&format!("{out}/{kind}_a.f32"), &area); write(&format!("{out}/{kind}_s.f32"), &f.sed);
    let (lo, hi) = l.h.iter().fold((f32::MAX, f32::MIN), |(a, b), &v| (a.min(v), b.max(v))); println!("{kind}: {:.0}..{:.0} m, house at {:.1} m, {:.0} s", lo, hi, l.at(0.0, 0.0), t.elapsed().as_secs_f32());
}
