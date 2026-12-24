// The lake's shore round the house.
//   shore lake <work dir>      reads lake.grid; writes near.bin (ground and distance to the shore, 128 m each way at 0.5 m; stones; the water's quads) and land.rlf (700 m each way at 2.5 m)
mod common; mod places; mod stone; use common::*; use stone::*;
const N: usize = 512; const D: f32 = 0.5; const X0: f32 = -128.; const L: f32 = -1.05;
fn main() {
    let place = std::env::args().nth(1).unwrap(); let work = std::env::args().nth(2).unwrap(); let out = arg("--out").unwrap_or("public/assets/world".into()); std::fs::create_dir_all(format!("{out}/{place}")).unwrap(); let mut g = load_grid(&format!("{work}/{place}.grid")); for q in 0..26 { let o = g.clone(); let n = g.n as i32; let c = n / 2; let e = 190 - q * 4; for j in c - e..c + e { for i in c - e..c + e { let mut a = 0.; for q in -1..=1 { for p in -1..=1 { a += o.at(i + p, j + q); } } g.v[(j * n + i) as usize] = a / 9.; } } } let g = g;
    let raw = places::lake_shore; let shore = |x: f32, z: f32| { let s = raw(x, z); let e = 0.6; let q = (((raw(x + e, z) - raw(x - e, z)).powi(2) + (raw(x, z + e) - raw(x, z - e)).powi(2)).sqrt() / (2. * e)).clamp(0.45, 2.5); s / mix(1., q, smooth(12., 5., s.abs())) };
    let ground = |x: f32, z: f32| -> f32 {
        let s = shore(x, z); let r = (x * x + z * z).sqrt(); let wide = 1. + 0.55 * gnoise(x / 17., z / 17., 5); let bw = 3. * wide;
        if s <= 0. { let d = -s; return L - (0.10 * d + 0.20 * (d - 7. * wide).max(0.) - 0.1 * (d - 40.).max(0.)).min(24.) + (0.07 * fbm(x / 1.6, z / 1.6, 3, 6) + 0.25 * fbm(x / 9., z / 9., 3, 7) * smooth(3., 12., d)) * smooth(0., 1.5, d); }
        let beach = L + 0.085 * s.min(bw) + 0.34 * smooth(bw, bw + 1.5, s) + 0.36 * smooth(bw + 1., bw + 11., s) + 0.012 * (s - 8.).max(0.) + (0.05 * fbm(x / 1.6, z / 1.6, 3, 8) + 0.5 * fbm(x / 14., z / 14., 4, 9) * smooth(2., 9., s)) * smooth(0., 1.5, s);
        mix(beach, g.cub(x, z).max(L + 0.3 + 0.02 * s), smooth(14., 90., s) * smooth(60., 170., r))
    };
    save_relief(&format!("{out}/{place}/land.rlf"), 561, 2.5, |i, j| ground(-700. + i as f32 * 2.5, -700. + j as f32 * 2.5));
    // stones, in groups along the water's edge
    let (ball, tris) = ico(4); let st = stones(&ball, &tris[4]); let mut rng = Rng(77); let mut rocks: Vec<Rock> = vec![]; let mut tries = 0;
    while rocks.len() < 760 && tries < 900000 { tries += 1; let (x, z) = (rng.r(-95., 95.), rng.r(-100., 95.)); let s = shore(x, z); if s < -4.5 || s > 6. { continue; } let grp = smooth(-0.05, 0.4, gnoise(x / 15., z / 15., 31) + 0.35 * gnoise(x / 5., z / 5., 32)); if rng.f() > 0.05 + 0.95 * grp { continue; }
        let r = 0.09 + (0.3 + 0.75 * grp) * rng.f().powf(3.4); if s > 3.5 && r < 0.3 { continue; } if !rocks.iter().all(|o| ((o.x - x).powi(2) + (o.z - z).powi(2)).sqrt() > (o.r[0].max(o.r[2]) + r) * 0.75) { continue; } if (x + 5.5).abs() < 2.2 && z > 20. && z < 48. { continue; }
        let ry = r * rng.r(0.5, 0.85); rocks.push(Rock { x, z, y: ground(x, z) - ry * 0.15, r: [r * rng.r(1., 1.4), ry, r * rng.r(0.75, 1.05)], a: rng.f() * TAU, tilt: 0., kind: (rng.f() * 7.99) as u8, seed: 0 }); }
    // the water's surface in quads: 8 m near the house, 32 m beyond
    let mut quads: Vec<f32> = vec![]; for (cell, lo, hi, skip) in [(8f32, -256f32, 256f32, 0f32), (32., -4096., 1024. + 768., 256.)] { let k = ((hi - lo) / cell) as i32; for j in 0..k { for i in 0..k { let (x, z) = (lo + i as f32 * cell, lo + j as f32 * cell); if skip > 0. && x >= -skip && x < skip && z >= -skip && z < skip { continue; } let mut s = 1e9f32; for (a, b) in [(0., 0.), (1., 0.), (0., 1.), (1., 1.), (0.5, 0.5)] { s = s.min(raw(x + a * cell, z + b * cell)); } if s < cell * 0.7 { quads.extend([x, z, cell]); } } } }
    let mut p = Pack::new(); p.meta("n", N.to_string()); p.meta("d", D.to_string()); p.meta("x0", X0.to_string()); p.meta("z0", X0.to_string()); p.meta("ylo", "-30".into()); p.meta("yk", "0.001".into()); p.meta("level", L.to_string());
    let pt = |q: usize| (X0 + (q % N) as f32 * D, X0 + (q / N) as f32 * D); p.u16s("ground", &(0..N * N).map(|q| { let (x, z) = pt(q); ((ground(x, z) + 30.) * 1000.).clamp(0., 65535.) as u16 }).collect::<Vec<_>>()); p.u16s("shore", &(0..N * N).map(|q| { let (x, z) = pt(q); (shore(x, z).clamp(-32., 32.) * 1000. + 32768.) as u16 }).collect::<Vec<_>>());
    p.f32s("rocks", &rocks.iter().flat_map(|r| [r.x, r.y, r.z, r.r[0], r.r[1], r.r[2], r.a, r.kind as f32]).collect::<Vec<_>>()); p.f32s("stones", &st.iter().flat_map(|s| s.v.iter().flatten().cloned().collect::<Vec<_>>()).collect::<Vec<_>>()); for l in 1..5 { p.u16s(&format!("ico{l}"), &tris[l].iter().flatten().cloned().collect::<Vec<_>>()); } p.f32s("quads", &quads); p.save(&format!("{out}/{place}/near.bin"));
    println!("{} stones, {} water quads", rocks.len(), quads.len() / 3); let mut look = Grid::new(N, X0, X0, D); for q in 0..N * N { let (x, z) = pt(q); look.v[q] = ground(x, z).max(L); } shade(&look, &format!("{work}/shore.pgm"));
}
