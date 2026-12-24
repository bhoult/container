//! A small bounding-volume hierarchy for ray casts against triangles (binned SAH, two children per node).
use glam::Vec3;

#[derive(Clone, Copy, Default)]
#[repr(C)]
struct Node { lo: [f32; 3], first: u32, hi: [f32; 3], count: u32 } // count 0: inner node, children at first and first + 1
#[derive(Clone, Copy)]
struct Tri { a: Vec3, e1: Vec3, e2: Vec3 }

pub struct Bvh { nodes: Vec<Node>, tris: Vec<Tri>, pub ids: Vec<u32> }
#[derive(Clone, Copy, Debug)]
pub struct Hit { pub t: f32, pub tri: u32, pub back: bool } // tri indexes the input list

struct Prim { lo: Vec3, hi: Vec3, c: Vec3, id: u32 }

impl Bvh {
    pub fn build(tris: &[[Vec3; 3]]) -> Bvh {
        let mut prims: Vec<Prim> = tris.iter().enumerate().map(|(i, t)| { let lo = t[0].min(t[1]).min(t[2]); let hi = t[0].max(t[1]).max(t[2]); Prim { lo, hi, c: (lo + hi) * 0.5, id: i as u32 } }).collect();
        let mut nodes = vec![Node::default()]; let n = prims.len();
        if n > 0 { split(&mut nodes, 0, &mut prims, 0, n, 0); }
        let ids: Vec<u32> = prims.iter().map(|p| p.id).collect();
        let packed = ids.iter().map(|&i| { let t = tris[i as usize]; Tri { a: t[0], e1: t[1] - t[0], e2: t[2] - t[0] } }).collect();
        Bvh { nodes, tris: packed, ids }
    }
    pub fn closest(&self, o: Vec3, d: Vec3, tmax: f32) -> Option<Hit> {
        let mut best = tmax; let mut hit = None; if self.tris.is_empty() { return None; }
        let inv = d.recip(); let mut stack = [0u32; 48]; let mut sp = 1; stack[0] = 0;
        while sp > 0 { sp -= 1; let node = &self.nodes[stack[sp] as usize];
            if node.count > 0 { for k in node.first..node.first + node.count { if let Some((t, back)) = isect(&self.tris[k as usize], o, d, best) { best = t; hit = Some((k, back)); } } }
            else { let (l, r) = (node.first, node.first + 1); let tl = slab(&self.nodes[l as usize], o, inv, best); let tr = slab(&self.nodes[r as usize], o, inv, best);
                match (tl < f32::MAX, tr < f32::MAX) { (true, true) => { let (near, far) = if tl <= tr { (l, r) } else { (r, l) }; stack[sp] = far; stack[sp + 1] = near; sp += 2; } (true, false) => { stack[sp] = l; sp += 1; } (false, true) => { stack[sp] = r; sp += 1; } _ => {} } } }
        hit.map(|(k, back)| Hit { t: best, tri: self.ids[k as usize], back })
    }
    pub fn blocked(&self, o: Vec3, d: Vec3, tmax: f32) -> bool {
        if self.tris.is_empty() { return false; }
        let inv = d.recip(); let mut stack = [0u32; 48]; let mut sp = 1; stack[0] = 0;
        while sp > 0 { sp -= 1; let node = &self.nodes[stack[sp] as usize]; if slab(node, o, inv, tmax) == f32::MAX { continue; }
            if node.count > 0 { for k in node.first..node.first + node.count { if isect(&self.tris[k as usize], o, d, tmax).is_some() { return true; } } }
            else { stack[sp] = node.first; stack[sp + 1] = node.first + 1; sp += 2; } }
        false
    }
}
#[inline(always)]
fn slab(n: &Node, o: Vec3, inv: Vec3, tmax: f32) -> f32 {
    let a = (Vec3::from(n.lo) - o) * inv; let b = (Vec3::from(n.hi) - o) * inv; let lo = a.min(b).max_element().max(0.0); let hi = a.max(b).min_element();
    if lo <= hi * 1.00001 && lo < tmax { lo } else { f32::MAX }
}
#[inline(always)]
fn isect(t: &Tri, o: Vec3, d: Vec3, tmax: f32) -> Option<(f32, bool)> {
    let p = d.cross(t.e2); let det = t.e1.dot(p); if det.abs() < 1e-12 { return None; } let inv = 1.0 / det; let s = o - t.a; let u = s.dot(p) * inv; if !(-1e-6..=1.000001).contains(&u) { return None; }
    let q = s.cross(t.e1); let v = d.dot(q) * inv; if v < -1e-6 || u + v > 1.000001 { return None; } let k = t.e2.dot(q) * inv; if k > 1e-5 && k < tmax { Some((k, det < 0.0)) } else { None }
}
fn area(lo: Vec3, hi: Vec3) -> f32 { let e = (hi - lo).max(Vec3::ZERO); e.x * e.y + e.y * e.z + e.z * e.x }
fn split(nodes: &mut Vec<Node>, at: usize, p: &mut [Prim], first: usize, n: usize, depth: u32) {
    let (mut lo, mut hi, mut cl, mut ch) = (Vec3::MAX, Vec3::MIN, Vec3::MAX, Vec3::MIN); let s = &p[first..first + n];
    for q in s { lo = lo.min(q.lo); hi = hi.max(q.hi); cl = cl.min(q.c); ch = ch.max(q.c); }
    nodes[at] = Node { lo: lo.into(), hi: hi.into(), first: first as u32, count: n as u32 }; if n <= 2 || depth > 40 { return; }
    const B: usize = 12; let ext = ch - cl; let mut best = (f32::MAX, 0usize, 0usize);
    for ax in 0..3 { if ext[ax] < 1e-6 { continue; } let k = B as f32 / ext[ax] * 0.9999; let mut bins = [(Vec3::MAX, Vec3::MIN, 0u32); B];
        for q in &p[first..first + n] { let b = ((q.c[ax] - cl[ax]) * k) as usize; let b = &mut bins[b.min(B - 1)]; b.0 = b.0.min(q.lo); b.1 = b.1.max(q.hi); b.2 += 1; }
        let mut right = [0f32; B]; let (mut l, mut h, mut c) = (Vec3::MAX, Vec3::MIN, 0u32); for i in (1..B).rev() { l = l.min(bins[i].0); h = h.max(bins[i].1); c += bins[i].2; right[i] = if c > 0 { area(l, h) * c as f32 } else { 0.0 }; }
        let (mut l, mut h, mut c) = (Vec3::MAX, Vec3::MIN, 0u32); for i in 0..B - 1 { l = l.min(bins[i].0); h = h.max(bins[i].1); c += bins[i].2; if c == 0 || c == n as u32 { continue; } let cost = area(l, h) * c as f32 + right[i + 1]; if cost < best.0 { best = (cost, ax, i); } } }
    if best.0 == f32::MAX || (n <= 4 && best.0 >= area(lo, hi) * n as f32) { if n <= 8 { return; } }
    let mid = if best.0 == f32::MAX { n / 2 } else { let (_, ax, bin) = best; let k = B as f32 / ext[ax] * 0.9999; let s = &mut p[first..first + n]; let mut i = 0; for j in 0..n { if (((s[j].c[ax] - cl[ax]) * k) as usize).min(B - 1) <= bin { s.swap(i, j); i += 1; } } i };
    let l = nodes.len(); nodes.push(Node::default()); nodes.push(Node::default()); nodes[at].first = l as u32; nodes[at].count = 0;
    split(nodes, l, p, first, mid, depth + 1); split(nodes, l + 1, p, first + mid, n - mid, depth + 1);
}
#[cfg(test)]
mod tests { use super::*;
    #[test] fn finds_the_nearest_of_many() { let mut t = vec![]; for i in 0..500 { let z = 1.0 + (i * 37 % 500) as f32 * 0.1; let x = (i % 7) as f32 * 0.01; t.push([Vec3::new(-1.0 + x, -1.0, z), Vec3::new(1.0, -1.0, z), Vec3::new(0.0, 2.0, z)]); }
        let b = Bvh::build(&t); let h = b.closest(Vec3::ZERO, Vec3::Z, 1e9).unwrap(); assert!((h.t - 1.0).abs() < 1e-4 && h.tri == 0); assert!(b.blocked(Vec3::ZERO, Vec3::Z, 2.0)); assert!(!b.blocked(Vec3::ZERO, Vec3::Z, 0.5)); assert!(b.closest(Vec3::ZERO, -Vec3::Z, 1e9).is_none()); }
}
