//! Collects generated geometry: render parts grouped by material and room, flat lightmap charts, and simple triangles for light baking.
use glam::{Mat4, Vec2, Vec3};
use serde::Serialize;
use std::collections::HashMap;

/// How a part gets its ambient light. Must match src/engine/lighting.ts.
pub const LIGHT_MAP: u8 = 0; // flat inside surface: baked lightmap
pub const LIGHT_AO: u8 = 1; // outside surface: sky light times the baked open-sky ratio
pub const LIGHT_VOLUME: u8 = 2; // small things and furniture inside: the room's light volume
pub const LIGHT_ENV: u8 = 3; // plain environment light

#[derive(Clone, Debug, PartialEq, Eq, Hash)]
pub struct Key { pub mat: String, pub tint: Option<String>, pub room: i32, pub light: u8, pub mover: i32, pub cat: &'static str }
#[derive(Default)]
pub struct Buf { pub pos: Vec<f32>, pub nrm: Vec<f32>, pub uv: Vec<f32>, pub uv2: Vec<f32>, pub idx: Vec<u32>, chart: Vec<i32> }

/// A flat rectangle that owns a piece of the lightmap. `cells` are the parts of it that exist, as [u0, v0, u1, v1] in metres.
#[derive(Clone, Debug)]
pub struct Chart { pub o: Vec3, pub u: Vec3, pub v: Vec3, pub w: f32, pub h: f32, pub room: i32, pub outside: bool, pub cells: Vec<[f32; 4]>, pub texel: f32, pub tw: u32, pub th: u32, pub ax: u32, pub ay: u32, pub albedo: Vec3 }
impl Chart {
    pub fn n(&self) -> Vec3 { self.u.cross(self.v) }
    pub fn at(&self, u: f32, v: f32) -> Vec3 { self.o + self.u * u + self.v * v }
    pub fn uv_of(&self, p: Vec3) -> Vec2 { let d = p - self.o; Vec2::new(d.dot(self.u), d.dot(self.v)) }
    /// Atlas coordinate in texels: texel centres sit on the chart's edges, so no bleeding and no padding needed.
    pub fn atlas(&self, u: f32, v: f32) -> Vec2 { Vec2::new(self.ax as f32 + 0.5 + (u / self.w).clamp(0.0, 1.0) * (self.tw - 1) as f32, self.ay as f32 + 0.5 + (v / self.h).clamp(0.0, 1.0) * (self.th - 1) as f32) }
    pub fn covers(&self, u: f32, v: f32, m: f32) -> bool { self.cells.iter().any(|c| u >= c[0] - m && u <= c[2] + m && v >= c[1] - m && v <= c[3] + m) }
}
#[derive(Clone, Copy)]
pub struct Occ { pub p: [Vec3; 3], pub albedo: Vec3, pub chart: i32, pub kind: u8 } // kind 0 surface, 2 glowing

#[derive(Serialize, Clone, Debug)]
pub struct Mover { pub kind: &'static str, pub origin: [f32; 3], pub axis: [f32; 3], pub amount: f32, pub rest: f32, pub center: [f32; 3], pub auto: bool }

/// How a texture lies on a block: which axis the grain follows (the longest, unless given), an offset in metres, and for boards the row of the texture (centre and scale across) that shows one whole plank.
#[derive(Clone, Copy, Default)]
pub struct Uv { pub along: Option<usize>, pub off: Vec2, pub row: Option<(f32, f32)> }
#[derive(Default)]
pub struct Builder { pub parts: Vec<(Key, Buf)>, lookup: HashMap<Key, usize>, pub charts: Vec<Chart>, pub occ: Vec<Occ>, pub movers: Vec<Mover> }

impl Builder {
    pub fn buf(&mut self, k: &Key) -> &mut Buf { let i = match self.lookup.get(k) { Some(&i) => i, None => { self.parts.push((k.clone(), Buf::default())); self.lookup.insert(k.clone(), self.parts.len() - 1); self.parts.len() - 1 } }; &mut self.parts[i].1 }
    /// A quad a-b-c-d, anticlockwise seen from its front. `uv` in metres. With a chart, the lightmap position is the projection onto the chart.
    pub fn quad(&mut self, k: &Key, p: [Vec3; 4], uv: [Vec2; 4], chart: Option<usize>) {
        let n = (p[1] - p[0]).cross(p[3] - p[0]).normalize_or(Vec3::Y); let lm: [Vec2; 4] = match chart { Some(c) => { let ch = &self.charts[c]; p.map(|q| { let t = ch.uv_of(q); Vec2::new(t.x, t.y) }) } None => [Vec2::ZERO; 4] };
        let b = self.buf(k); let base = (b.pos.len() / 3) as u32;
        for i in 0..4 { b.pos.extend_from_slice(&p[i].to_array()); b.nrm.extend_from_slice(&n.to_array()); b.uv.extend_from_slice(&uv[i].to_array()); b.uv2.extend_from_slice(&[lm[i].x, lm[i].y]); b.chart.push(chart.map_or(-1, |c| c as i32)); }
        b.idx.extend_from_slice(&[base, base + 1, base + 2, base, base + 2, base + 3]);
    }
    /// A flat panel lying in a chart: draws its cells and adds them to the light-baking scene.
    pub fn panel(&mut self, k: &Key, chart: Chart, albedo: Vec3, swap_uv: bool) -> usize {
        let id = self.charts.len(); let mut chart = chart; chart.albedo = albedo; let cells = chart.cells.clone(); self.charts.push(chart.clone());
        for c in &cells { let p = [chart.at(c[0], c[1]), chart.at(c[2], c[1]), chart.at(c[2], c[3]), chart.at(c[0], c[3])]; let up = |d: Vec3| if d.max_element() >= -d.min_element() { d } else { -d }; let world = |q: Vec3| { let a = q.dot(up(chart.u)); let b = q.dot(up(chart.v)); if swap_uv { Vec2::new(b, a) } else { Vec2::new(a, b) } }; self.quad(k, p, p.map(world), Some(id)); self.occ_quad(p, albedo, id as i32); }
        id
    }
    pub fn occ_quad(&mut self, p: [Vec3; 4], albedo: Vec3, chart: i32) { self.occ.push(Occ { p: [p[0], p[1], p[2]], albedo, chart, kind: 0 }); self.occ.push(Occ { p: [p[0], p[2], p[3]], albedo, chart, kind: 0 }); }
    /// An axis-aligned box. Grain (texture U) runs along the longest side. `occlude` also puts it in the light-baking scene.
    pub fn cuboid(&mut self, k: &Key, lo: Vec3, hi: Vec3, chart: Option<usize>, occlude: Option<Vec3>) {
        if (hi - lo).min_element() <= 1e-5 { return; } let e = hi - lo; let long = if e.x >= e.y && e.x >= e.z { 0 } else if e.y >= e.z { 1 } else { 2 }; let v = |x: bool, y: bool, z: bool| Vec3::new(if x { hi.x } else { lo.x }, if y { hi.y } else { lo.y }, if z { hi.z } else { lo.z });
        let faces = [([v(false, false, true), v(true, false, true), v(true, true, true), v(false, true, true)], 0, 1), ([v(true, false, false), v(false, false, false), v(false, true, false), v(true, true, false)], 0, 1), ([v(true, false, true), v(true, false, false), v(true, true, false), v(true, true, true)], 2, 1), ([v(false, false, false), v(false, false, true), v(false, true, true), v(false, true, false)], 2, 1), ([v(false, true, true), v(true, true, true), v(true, true, false), v(false, true, false)], 0, 2), ([v(false, false, false), v(true, false, false), v(true, false, true), v(false, false, true)], 0, 2)];
        for (p, a, b) in faces { let (a, b) = if b == long { (b, a) } else { (a, b) }; self.quad(k, p, p.map(|q| Vec2::new(q[a], q[b])), chart); if let Some(c) = occlude { self.occ_quad(p, c, -1); } }
    }
    /// A quad with a normal per corner; turned round if it faces away from `out`.
    pub fn quad_n(&mut self, k: &Key, p: [Vec3; 4], n: [Vec3; 4], uv: [Vec2; 4], out: Vec3, chart: Option<usize>) {
        let o = if (p[1] - p[0]).cross(p[2] - p[0]).dot(out) + (p[2] - p[0]).cross(p[3] - p[0]).dot(out) < 0.0 { if p[2] == p[3] { [0, 2, 1, 1] } else { [0, 3, 2, 1] } } else { [0, 1, 2, 3] };
        let lm = o.map(|i| chart.map_or(Vec2::ZERO, |c| self.charts[c].uv_of(p[i]))); let b = self.buf(k); let base = (b.pos.len() / 3) as u32;
        for (j, i) in o.into_iter().enumerate() { b.pos.extend(p[i].to_array()); b.nrm.extend(n[i].to_array()); b.uv.extend(uv[i].to_array()); b.uv2.extend(lm[j].to_array()); b.chart.push(chart.map_or(-1, |c| c as i32)); }
        b.idx.extend([base, base + 1, base + 2]); if (p[o[2]] - p[o[3]]).length_squared() > 1e-10 { b.idx.extend([base, base + 2, base + 3]); }
    }
    /// A box with softened edges (`r` = chamfer, shaded as if round), `lo`..`hi` in the space of `m`.
    pub fn block_m(&mut self, k: &Key, m: &Mat4, lo: Vec3, hi: Vec3, r: f32, uv: Uv, chart: Option<usize>, occlude: Option<Vec3>) {
        let (c, h) = ((lo + hi) / 2.0, (hi - lo) / 2.0); if h.min_element() <= 1e-5 { return; } let r = r.min(h.min_element() * 0.45); let q = h - Vec3::splat(r);
        let long = uv.along.unwrap_or(if h.x >= h.y && h.x >= h.z { 0 } else if h.y >= h.z { 1 } else { 2 });
        let tex = |p: Vec3, skip: usize| { let (a, b) = match skip { 0 => (1, 2), 1 => (0, 2), _ => (0, 1) }; let (a, b) = if b == long { (b, a) } else { (a, b) }; let w = p + c; Vec2::new(w[a] + uv.off.x, uv.row.map_or(w[b] + uv.off.y, |(v, s)| v + p[b] * s)) };
        let e = [Vec3::X, Vec3::Y, Vec3::Z]; let sg = [-1.0f32, 1.0];
        for a in 0..3 { let (b, d) = ((a + 1) % 3, (a + 2) % 3); for s in sg {
            let n = e[a] * s; let v = |x: f32, y: f32| e[a] * s * h[a] + e[b] * x * q[b] + e[d] * y * q[d]; let p = [v(-1.0, -1.0), v(1.0, -1.0), v(1.0, 1.0), v(-1.0, 1.0)]; let w = p.map(|p| m.transform_point3(p + c)); self.quad_n(k, w, [m.transform_vector3(n); 4], p.map(|p| tex(p, a)), m.transform_vector3(n), chart);
            if let Some(al) = occlude { let o = if (w[1] - w[0]).cross(w[2] - w[0]).dot(m.transform_vector3(n)) < 0.0 { [w[0], w[3], w[2], w[1]] } else { w }; self.occ_quad(o, al, -1); }
            if r > 1e-5 { for t in sg { // the edge between the faces a and b, along d
                let (na, nb) = (e[a] * s, e[b] * t); let fa = na * h[a] + nb * q[b]; let fb = na * q[a] + nb * h[b]; let dd = e[d] * q[d]; let p = [fa - dd, fb - dd, fb + dd, fa + dd]; self.quad_n(k, p.map(|p| m.transform_point3(p + c)), [na, nb, nb, na].map(|n| m.transform_vector3(n)), p.map(|p| tex(p, if d == long { a } else { b })), m.transform_vector3(na + nb), chart);
            } } } }
        if r > 1e-5 { for x in sg { for y in sg { for z in sg { let s = Vec3::new(x, y, z); let p = [Vec3::new(h.x, q.y, q.z) * s, Vec3::new(q.x, h.y, q.z) * s, Vec3::new(q.x, q.y, h.z) * s]; let n = [e[0] * x, e[1] * y, e[2] * z].map(|n| m.transform_vector3(n)); let w = p.map(|p| m.transform_point3(p + c)); self.quad_n(k, [w[0], w[1], w[2], w[2]], [n[0], n[1], n[2], n[2]], [tex(p[0], 0); 4], m.transform_vector3(s), chart); } } } }
    }
    pub fn block(&mut self, k: &Key, lo: Vec3, hi: Vec3, r: f32, chart: Option<usize>) { self.block_m(k, &Mat4::IDENTITY, lo, hi, r, Uv::default(), chart, None); }
    /// A round bar.
    pub fn rod(&mut self, k: &Key, a: Vec3, b: Vec3, r: f32, seg: u32, caps: bool, chart: Option<usize>) {
        let d = b - a; let l = d.length(); if l < 1e-5 { return; } let d = d / l; let x = d.any_orthonormal_vector(); let y = d.cross(x); let at = |i: u32| { let (s, c) = (i as f32 / seg as f32 * std::f32::consts::TAU).sin_cos(); x * c + y * s };
        for i in 0..seg { let (n0, n1) = (at(i), at(i + 1)); let (v0, v1) = (i as f32 * r * 6.283 / seg as f32, (i + 1) as f32 * r * 6.283 / seg as f32); self.quad_n(k, [a + n0 * r, a + n1 * r, b + n1 * r, b + n0 * r], [n0, n1, n1, n0], [Vec2::new(0.0, v0), Vec2::new(0.0, v1), Vec2::new(l, v1), Vec2::new(l, v0)], n0 + n1, chart); if caps { for (c, n) in [(a, -d), (b, d)] { self.quad_n(k, [c, c + n0 * r, c + n1 * r, c + n1 * r], [n; 4], [Vec2::ZERO; 4], n, chart); } } }
    }
    /// Pack the charts into an atlas and finish the lightmap coordinates. Returns the atlas size.
    pub fn pack(&mut self) -> (u32, u32) {
        let mut size = |k: f32| { for c in &mut self.charts { c.texel *= k; c.tw = ((c.w / c.texel).round() as u32 + 1).clamp(2, 1000); c.th = ((c.h / c.texel).round() as u32 + 1).clamp(2, 1000); } self.charts.iter().map(|c| c.tw * c.th).sum::<u32>() };
        let all = size(1.0); if all > 1_000_000 { size((all as f32 / 850_000.0).sqrt()); } // a home of very many boxes gets a coarser map, or it would take too long to fetch and to make
        let total: u32 = self.charts.iter().map(|c| c.tw * c.th).sum(); let width = if total > 480_000 { 1024 } else if total > 110_000 { 768 } else { 512 }; let width = width.max(self.charts.iter().map(|c| c.tw).max().unwrap_or(1).next_multiple_of(256));
        let mut order: Vec<usize> = (0..self.charts.len()).collect(); order.sort_by_key(|&i| (std::cmp::Reverse(self.charts[i].th), i)); let (mut x, mut y, mut row) = (0, 0, 0);
        for i in order { let c = &mut self.charts[i]; if x + c.tw > width { x = 0; y += row; row = 0; } c.ax = x; c.ay = y; x += c.tw; row = row.max(c.th); } let height = (y + row).next_multiple_of(4).max(4);
        for (_, b) in &mut self.parts { for (t, &c) in b.uv2.chunks_exact_mut(2).zip(&b.chart) { if c >= 0 { let p = self.charts[c as usize].atlas(t[0], t[1]); t[0] = p.x / width as f32; t[1] = p.y / height as f32; } } }
        (width, height)
    }
}
/// Rectangle a minus the rectangles in `holes`, as a grid of rectangles without T-junctions, merged along rows.
pub fn cut(a: [f32; 4], holes: &[[f32; 4]]) -> Vec<[f32; 4]> {
    if a[2] - a[0] < 1e-4 || a[3] - a[1] < 1e-4 { return vec![]; } let holes: Vec<[f32; 4]> = holes.iter().map(|h| [h[0].max(a[0]), h[1].max(a[1]), h[2].min(a[2]), h[3].min(a[3])]).filter(|h| h[2] - h[0] > 1e-4 && h[3] - h[1] > 1e-4).collect();
    if holes.is_empty() { return vec![a]; } let edges = |i: usize, j: usize| { let mut e = vec![a[i], a[j]]; for h in &holes { e.push(h[i]); e.push(h[j]); } e.sort_by(f32::total_cmp); e.dedup_by(|p, q| (*p - *q).abs() < 1e-4); e }; let (us, vs) = (edges(0, 2), edges(1, 3)); let mut out: Vec<[f32; 4]> = vec![];
    for v in vs.windows(2) { let cv = (v[0] + v[1]) / 2.0; for u in us.windows(2) { let cu = (u[0] + u[1]) / 2.0; if !holes.iter().any(|h| cu > h[0] && cu < h[2] && cv > h[1] && cv < h[3]) { out.push([u[0], v[0], u[1], v[1]]); } } } out
}
/// The union of some rectangles minus holes, on one common grid so that no seams open up.
pub fn region(src: &[[f32; 4]], holes: &[[f32; 4]]) -> Vec<[f32; 4]> {
    let edges = |i: usize| { let mut e: Vec<f32> = src.iter().chain(holes).flat_map(|r| [r[i], r[i + 2]]).collect(); e.sort_by(f32::total_cmp); e.dedup_by(|a, b| (*a - *b).abs() < 1e-3); e }; let (us, vs) = (edges(0), edges(1)); let inside = |r: &[f32; 4], u: f32, v: f32| u > r[0] && u < r[2] && v > r[1] && v < r[3]; let mut out = vec![];
    for v in vs.windows(2) { let cv = (v[0] + v[1]) / 2.0; for u in us.windows(2) { let cu = (u[0] + u[1]) / 2.0; if src.iter().any(|r| inside(r, cu, cv)) && !holes.iter().any(|r| inside(r, cu, cv)) { out.push([u[0], v[0], u[1], v[1]]); } } } out
}
/// 1D range minus intervals.
pub fn cut1(a: [f32; 2], holes: &[[f32; 2]]) -> Vec<[f32; 2]> { cut([a[0], 0.0, a[1], 1.0], &holes.iter().map(|h| [h[0], -1.0, h[1], 2.0]).collect::<Vec<_>>()).iter().map(|c| [c[0], c[2]]).collect() }
