// The big land: ridges and valleys worn down by running water (implicit stream-power law), then rock-slope limits, then finer passes.
//   mountains <creek|lake> <out dir>    writes <place>.grid (for the near baker) and <place>-far.bin (mesh and texture for the app)
mod common; mod places; use common::*;
const NB: [(i32, i32, f32); 8] = [(-1, 0, 1.), (1, 0, 1.), (0, -1, 1.), (0, 1, 1.), (-1, -1, 1.41421), (1, -1, 1.41421), (-1, 1, 1.41421), (1, 1, 1.41421)];
/** One implicit step of erosion with uplift (Braun and Willett 2013). `fixed` cells are where water leaves. Returns the drained area. */
fn erode(h: &mut [f32], n: usize, d: f32, up: &[f32], k: &[f32], dt: f32, m: f32, fixed: &[bool]) -> Vec<f32> {
    let nn = n * n; let mut rec = vec![0u32; nn]; let mut len = vec![0f32; nn]; let mut cnt = vec![0u32; nn + 1];
    for j in 0..n { for i in 0..n { let q = j * n + i; rec[q] = q as u32; if fixed[q] { continue; } let mut best = 0.; for &(a, b, l) in &NB { let (x, y) = (i as i32 + a, j as i32 + b); if x < 0 || y < 0 || x >= n as i32 || y >= n as i32 { continue; } let r = y as usize * n + x as usize; let s = (h[q] - h[r]) / l; if s > best { best = s; rec[q] = r as u32; len[q] = l * d; } } } }
    for q in 0..nn { if rec[q] as usize != q { cnt[rec[q] as usize + 1] += 1; } } for q in 0..nn { cnt[q + 1] += cnt[q]; } let mut don = vec![0u32; nn]; let mut w = cnt.clone(); for q in 0..nn { let r = rec[q] as usize; if r != q { don[w[r] as usize] = q as u32; w[r] += 1; } }
    let mut order: Vec<u32> = Vec::with_capacity(nn); for q in 0..nn { if rec[q] as usize == q { let s = order.len(); order.push(q as u32); let mut i = s; while i < order.len() { let c = order[i] as usize; for t in cnt[c]..cnt[c + 1] { order.push(don[t as usize]); } i += 1; } } }
    let mut a = vec![d * d; nn]; for &q in order.iter().rev() { let q = q as usize; let r = rec[q] as usize; if r != q { a[r] += a[q]; } }
    for &q in &order { let q = q as usize; if fixed[q] { continue; } let r = rec[q] as usize; if r == q { h[q] += up[q] * dt; continue; } let f = k[q] * dt * a[q].powf(m) / len[q]; h[q] = (h[q] + up[q] * dt + f * h[r]) / (1. + f); } a
}
/** Slopes steeper than `lim` (rise over run) slide. */
fn slide(h: &mut [f32], n: usize, d: f32, lim: &[f32], fixed: &[bool], times: usize) { for t in 0..times { for jj in 1..n - 1 { let j = if t % 2 == 0 { jj } else { n - 1 - jj }; for i in 1..n - 1 { let q = j * n + i; for &(a, b, l) in &NB { let r = (j as i32 + b) as usize * n + (i as i32 + a) as usize; let e = h[q] - h[r] - lim[q] * l * d; if e > 0. { let m = e * 0.25; if !fixed[q] { h[q] -= m; } if !fixed[r] { h[r] += m; } } } } } } }
fn up2(g: &Grid) -> Grid { let n = g.n * 2; let mut o = Grid::new(n, g.x0, g.z0, g.d / 2.); for j in 0..n { for i in 0..n { o.v[j * n + i] = g.cub(g.x0 + i as f32 * o.d, g.z0 + j as f32 * o.d); } } o }
fn main() {
    let place = std::env::args().nth(1).unwrap(); let dir = std::env::args().nth(2).unwrap(); let creek = place == "creek"; let size = 10240f32; let n0 = 512; let path = places::creek_path(); let t0 = std::time::Instant::now();
    // how fast the ground rises: high where the peaks should stand
    let bump = |x: f32, z: f32, cx: f32, cz: f32, a: f32, rl: f32, rs: f32| { let (dx, dz) = (x - cx, z - cz); let (c, s) = (a.cos(), a.sin()); let (u, v) = ((dx * c + dz * s) / rl, (-dx * s + dz * c) / rs); (-(u * u + v * v)).exp() };
    let lake = |x: f32, z: f32| places::lake_shore(x, z);
    let uplift = |x: f32, z: f32| -> f32 { let nx = fbm(x / 1900., z / 1900., 4, 3) * 520.; let nz = fbm(x / 1900. + 9., z / 1900., 4, 5) * 520.; let (x, z) = (x + nx, z + nz); let v = if creek {
            0.11 + 0.78 * bump(x, z, -2650., -2750., 0.75, 1150., 760.) + 0.36 * bump(x, z, -3300., -1000., 1.2, 1500., 700.) + 0.36 * bump(x, z, -800., -3300., -0.3, 1700., 800.) + 0.30 * bump(x, z, 300., 1150., 0.3, 2600., 520.) + 0.30 * bump(x, z, 1150., -1250., 0.6, 1900., 520.) + 0.3 * bump(x, z, -2000., 900., 0.4, 1300., 600.)
        } else { 0.14 + 1.15 * bump(x, z, -3000., -1500., 1.1, 1300., 750.) + 0.95 * bump(x, z, -2300., 1900., 0.2, 1500., 650.) + 0.7 * bump(x, z, -200., 3500., 0., 2200., 600.) + 0.5 * bump(x, z, 2600., 2600., -0.6, 1600., 600.) + 0.4 * bump(x, z, 1500., -2400., 0.5, 1900., 700.) + 0.5 * bump(x, z, -4400., 200., 1.57, 1800., 700.) }; v * (0.75 + 0.6 * fbm(x / 700., z / 700., 4, 21).abs() * 2.) };
    let mut g = Grid::new(n0, -size / 2., -size / 2., size / n0 as f32); for (q, v) in g.v.iter_mut().enumerate() { *v = 8. + 6. * fbm((q % n0) as f32 * 0.07, (q / n0) as f32 * 0.07, 5, 1); }
    let setup = |g: &mut Grid| -> (Vec<bool>, Vec<f32>, Vec<f32>, Vec<f32>) {
        let n = g.n; let mut fixed = vec![false; n * n]; let mut up = vec![0f32; n * n]; let mut k = vec![0f32; n * n]; let mut lim = vec![0f32; n * n];
        for j in 0..n { for i in 0..n { let q = j * n + i; let (x, z) = (g.x0 + i as f32 * g.d, g.z0 + j as f32 * g.d); up[q] = uplift(x, z); let strata = fbm(x / 420., z / 420., 4, 33); k[q] = 1. + 0.9 * strata; lim[q] = 0.9 + 0.75 * fbm(x / 260., z / 260., 3, 40).max(-0.3) + 0.25 * gnoise(x / 60., z / 60., 44);
            if creek { if i == 0 || j == 0 || i == n - 1 || j == n - 1 { fixed[q] = true; g.v[q] = g.v[q].min(60.); } } else { if lake(x, z) < 0. { fixed[q] = true; g.v[q] = -1.; up[q] = 0.; } if i == 0 || j == 0 || i == n - 1 || j == n - 1 { fixed[q] = true; g.v[q] = 20.; } } } }
        if creek { for i in 0..path.p.len() { let p = path.p[i]; let (a, b) = (((p[0] - g.x0) / g.d).round(), ((p[1] - g.z0) / g.d).round()); if a >= 0. && b >= 0. && (a as usize) < n && (b as usize) < n { let q = b as usize * n + a as usize; if p[0] > -1500. { fixed[q] = true; g.v[q] = path.y[i]; } } } } (fixed, up, k, lim)
    };
    let kf = if creek { 0.0135 } else { 0.0145 }; let mut area = vec![];
    for (level, its) in [(0usize, 260usize), (1, 60), (2, 24)] { if level > 0 { g = up2(&g); let n = g.n; for j in 0..n { for i in 0..n { let (x, z) = (g.x0 + i as f32 * g.d, g.z0 + j as f32 * g.d); g.v[j * n + i] += fbm(x / (g.d * 7.), z / (g.d * 7.), 3, 60 + level as u32) * g.d * 0.22; } } }
        let (fixed, up, k, lim) = setup(&mut g); let k: Vec<f32> = k.iter().map(|x| x * kf).collect(); let dt = if level == 0 { 14. } else if level == 1 { 5. } else { 2.2 }; let scale = 1.;
        for it in 0..its { let up: Vec<f32> = up.iter().map(|u| u * scale).collect(); let n = g.n; let d = g.d; area = erode(&mut g.v, n, d, &up, &k, dt, 0.45, &fixed); if it % 2 == 0 || level > 0 { slide(&mut g.v, n, d, &lim, &fixed, 1); } }
        let mx = g.v.iter().cloned().fold(0., f32::max); println!("level {level}: {} cells, top {mx:.0} m, {:.1} s", g.n, t0.elapsed().as_secs_f32()); }
    save_grid(&g, &format!("{dir}/{place}.grid")); shade(&g, &format!("{dir}/{place}.pgm")); let mut a = Grid::new(g.n, g.x0, g.z0, g.d); a.v = area; save_grid(&a, &format!("{dir}/{place}-area.grid"));
}
