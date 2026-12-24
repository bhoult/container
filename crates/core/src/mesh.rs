//! Collects generated geometry: render parts grouped by material and room, flat lightmap charts, and simple triangles for light baking.
use glam::{Vec2, Vec3};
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
        for c in &cells { let p = [chart.at(c[0], c[1]), chart.at(c[2], c[1]), chart.at(c[2], c[3]), chart.at(c[0], c[3])]; let world = |q: Vec3| { let a = q.dot(chart.u.abs()); let b = q.dot(chart.v.abs()); if swap_uv { Vec2::new(b, a) } else { Vec2::new(a, b) } }; self.quad(k, p, p.map(world), Some(id)); self.occ_quad(p, albedo, id as i32); }
        id
    }
    pub fn occ_quad(&mut self, p: [Vec3; 4], albedo: Vec3, chart: i32) { self.occ.push(Occ { p: [p[0], p[1], p[2]], albedo, chart, kind: 0 }); self.occ.push(Occ { p: [p[0], p[2], p[3]], albedo, chart, kind: 0 }); }
    /// An axis-aligned box. Grain (texture U) runs along the longest side. `occlude` also puts it in the light-baking scene.
    pub fn cuboid(&mut self, k: &Key, lo: Vec3, hi: Vec3, chart: Option<usize>, occlude: Option<Vec3>) {
        if (hi - lo).min_element() <= 1e-5 { return; } let e = hi - lo; let long = if e.x >= e.y && e.x >= e.z { 0 } else if e.y >= e.z { 1 } else { 2 }; let v = |x: bool, y: bool, z: bool| Vec3::new(if x { hi.x } else { lo.x }, if y { hi.y } else { lo.y }, if z { hi.z } else { lo.z });
        let faces = [([v(false, false, true), v(true, false, true), v(true, true, true), v(false, true, true)], 0, 1), ([v(true, false, false), v(false, false, false), v(false, true, false), v(true, true, false)], 0, 1), ([v(true, false, true), v(true, false, false), v(true, true, false), v(true, true, true)], 2, 1), ([v(false, false, false), v(false, false, true), v(false, true, true), v(false, true, false)], 2, 1), ([v(false, true, true), v(true, true, true), v(true, true, false), v(false, true, false)], 0, 2), ([v(false, false, false), v(true, false, false), v(true, false, true), v(false, false, true)], 0, 2)];
        for (p, a, b) in faces { let (a, b) = if b == long { (b, a) } else { (a, b) }; self.quad(k, p, p.map(|q| Vec2::new(q[a], q[b])), chart); if let Some(c) = occlude { self.occ_quad(p, c, -1); } }
    }
    /// Pack the charts into an atlas and finish the lightmap coordinates. Returns the atlas size.
    pub fn pack(&mut self) -> (u32, u32) {
        for c in &mut self.charts { c.tw = ((c.w / c.texel).round() as u32 + 1).clamp(2, 1000); c.th = ((c.h / c.texel).round() as u32 + 1).clamp(2, 1000); }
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
/// 1D range minus intervals.
pub fn cut1(a: [f32; 2], holes: &[[f32; 2]]) -> Vec<[f32; 2]> { cut([a[0], 0.0, a[1], 1.0], &holes.iter().map(|h| [h[0], -1.0, h[1], 2.0]).collect::<Vec<_>>()).iter().map(|c| [c[0], c[2]]).collect() }
