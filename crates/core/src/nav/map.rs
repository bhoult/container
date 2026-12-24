//! Where a person can walk: a layered height map (5 cm cells) of every floor, deck, stair and the ground round the house, linked by steps.
use super::solid::{LIGHT, SOFT, Solid};
use crate::house::House;
use glam::Vec3;
use std::{cmp::Reverse, collections::{BinaryHeap, VecDeque}};

pub const CELL: f32 = 0.05;
pub const NONE: u32 = u32::MAX;
const HEAD: f32 = 1.72; // headroom needed: eyes at 1.55 and a little above
const RISE: f32 = 0.235; // the highest riser
const HOP: f32 = 0.75; // a threshold without steps: possible, at a price
const HOP_PRICE: f32 = 6.0; // metres of walking that a hop is worth
const MARGIN: f32 = 4.5; // of ground mapped round the house
pub const SLIM: f32 = 0.13; // narrower than this on either side is closed, even turning sideways
const FAR: f32 = 0.9; // clearance is only measured up to here
const DIR: [(i32, i32); 4] = [(1, 0), (0, 1), (-1, 0), (0, -1)];

/// Places to stand ("nodes"), stored column by column.
pub struct Map { pub x0: f32, pub z0: f32, pub nx: i32, pub nz: i32, start: Vec<u32>, col: Vec<u32>, pub floor: Vec<f32>, link: Vec<[u32; 4]>, hop: Vec<[u32; 4]>, pub clear: Vec<f32>, src: Vec<[f32; 2]>, pub room: Vec<i16>, pub ok: Vec<bool>, pub extra: Vec<f32> } // extra: added to the price of a place
struct Cut { col: u32, lo: f32, hi: f32, loose: bool, light: bool }
/// Walking distances from one place to everywhere, and the way back.
pub struct Flow { pub dist: Vec<f32>, prev: Vec<u32> }

/// The parts of a polygon on either side of a plane across axis `ax` (0 x, 2 z).
fn split(p: &[Vec3], ax: usize, at: f32, below: &mut Vec<Vec3>, above: &mut Vec<Vec3>) {
    below.clear(); above.clear();
    for i in 0..p.len() { let (a, b) = (p[i], p[(i + 1) % p.len()]); let (da, db) = (a[ax] - at, b[ax] - at); if da <= 0.0 { below.push(a); } if da >= 0.0 { above.push(a); } if (da < 0.0 && db > 0.0) || (da > 0.0 && db < 0.0) { let q = a.lerp(b, da / (da - db)); below.push(q); above.push(q); } }
}
impl Map {
    pub fn new(h: &House, s: &Solid) -> Map {
        let (x0, z0) = (h.lo.x - MARGIN, h.lo.z - MARGIN); let (nx, nz) = (((h.hi.x + MARGIN - x0) / CELL).ceil() as i32, ((h.hi.z + MARGIN - z0) / CELL).ceil() as i32); let cols = (nx * nz) as u32;
        // 1. cut every solid triangle into the columns it stands in
        let mut cut: Vec<Cut> = vec![]; let (mut poly, mut row, mut rest, mut one) = (vec![], vec![], vec![], vec![]);
        for (i, t) in s.tris.iter().enumerate() {
            if s.kind[i] == SOFT { continue; } let loose = s.owner[i] >= 0 && { let m = &h.items[s.owner[i] as usize].m; !(m.starts_with("stair_") || m.starts_with("steps_") || m.starts_with("hearth")) };
            let (lo, hi) = (t[0].min(t[1]).min(t[2]), t[0].max(t[1]).max(t[2])); if hi.x < x0 || hi.z < z0 { continue; } let (a, b) = ((((lo.z - z0) / CELL).floor() as i32).max(0), (((hi.z - z0) / CELL).floor() as i32).min(nz - 1)); poly.clear(); poly.extend_from_slice(t);
            if lo.z < z0 { split(&poly, 2, z0, &mut row, &mut rest); std::mem::swap(&mut poly, &mut rest); }
            for z in a..=b { split(&poly, 2, z0 + (z + 1) as f32 * CELL, &mut row, &mut rest); std::mem::swap(&mut poly, &mut rest); if row.is_empty() { continue; }
                let (l, r) = row.iter().fold((f32::MAX, f32::MIN), |m, p: &Vec3| (m.0.min(p.x), m.1.max(p.x))); if r < x0 { continue; } if l < x0 { split(&row, 0, x0, &mut one, &mut rest); std::mem::swap(&mut row, &mut rest); }
                for x in (((l - x0) / CELL).floor() as i32).max(0)..=(((r - x0) / CELL).floor() as i32).min(nx - 1) { split(&row, 0, x0 + (x + 1) as f32 * CELL, &mut one, &mut rest); std::mem::swap(&mut row, &mut rest); if one.is_empty() { continue; } let (l, h) = one.iter().fold((f32::MAX, f32::MIN), |m, p: &Vec3| (m.0.min(p.y), m.1.max(p.y))); cut.push(Cut { col: (z * nx + x) as u32, lo: l, hi: h, loose, light: s.kind[i] == LIGHT }); } }
        }
        let low: std::collections::HashMap<u32, f32> = { let mut m = std::collections::HashMap::new(); for c in cut.iter().filter(|c| c.light) { let h = m.entry(c.col).or_insert(c.hi); *h = h.max(c.hi); } m }; cut.retain(|c| !c.light);
        cut.sort_unstable_by(|a, b| a.col.cmp(&b.col).then(a.lo.total_cmp(&b.lo)));
        // 2. pile them up: what is left open and tall enough is a place to stand, unless its floor is a piece of furniture
        let (mut start, mut col, mut floor, mut ceil) = (vec![], vec![], vec![], vec![]); let mut k = 0;
        for c in 0..cols { start.push(floor.len() as u32); let (mut top, mut firm) = (0f32, 0f32); // of the pile so far; `firm` leaves furniture out
            loop { let q = cut.get(k).filter(|q| q.col == c); let up = q.map_or(1e9, |q| q.lo);
                if up - top > 0.08 { if up - top >= HEAD && top - firm < 0.07 { col.push(c); floor.push(top); ceil.push(up); } firm = -1e9; }
                let Some(q) = q else { break }; top = if up - top > 0.08 { q.hi } else { top.max(q.hi) }; if !q.loose { firm = firm.max(q.hi); } k += 1; } }
        start.push(floor.len() as u32); let n = floor.len();
        // 3. link neighbours that differ by no more than a step
        let mut m = Map { x0, z0, nx, nz, start, col, floor, link: vec![[NONE; 4]; n], hop: vec![[NONE; 4]; n], clear: vec![FAR; n], src: vec![[1e9; 2]; n], room: vec![-1; n], ok: vec![false; n], extra: vec![0.0; n] }; for i in 0..n { if low.get(&m.col[i]).is_some_and(|&h| h > m.floor[i] && h < m.floor[i] + 1.4) { m.extra[i] = 4.0; } }
        for i in 0..n { let (x, z) = m.xz(i as u32); for (d, (dx, dz)) in DIR.iter().enumerate() { let (a, b) = (x + dx, z + dz); if a < 0 || b < 0 || a >= nx || b >= nz { continue; } let c = (b * nx + a) as usize; for j in m.start[c]..m.start[c + 1] { let (u, v) = (m.floor[i], m.floor[j as usize]); if ceil[i].min(ceil[j as usize]) - u.max(v) < HEAD - 0.05 { continue; } let e = (u - v).abs(); if e <= RISE { m.link[i][d] = j; } else if e <= HOP && m.hop[i][d] == NONE { m.hop[i][d] = j; } } if m.link[i][d] != NONE { m.hop[i][d] = NONE; } } }
        // 4. how far is the nearest wall, piece of furniture or high edge
        let mut heap = BinaryHeap::new(); for i in 0..n { let (x, z) = m.xz(i as u32); let p = m.at(i as u32); for (d, (dx, dz)) in DIR.iter().enumerate() { let (a, b) = (x + dx, z + dz); if m.link[i][d] == NONE && m.hop[i][d] == NONE && a >= 0 && b >= 0 && a < nx && b < nz { m.clear[i] = CELL / 2.0; m.src[i] = [p.x + *dx as f32 * CELL / 2.0, p.z + *dz as f32 * CELL / 2.0]; } } if m.clear[i] < FAR { heap.push((Reverse((m.clear[i] * 1e4) as u32), i as u32)); } }
        while let Some((Reverse(c), i)) = heap.pop() { if c > (m.clear[i as usize] * 1e4) as u32 { continue; } let s = m.src[i as usize]; for d in 0..4 { let j = m.next(i, d); if j == NONE { continue; } let p = m.at(j); let e = (p.x - s[0]).hypot(p.z - s[1]); if e + 1e-4 < m.clear[j as usize] { m.clear[j as usize] = e; m.src[j as usize] = s; heap.push((Reverse((e * 1e4) as u32), j)); } } }
        // 5. which room, and can one get there from the open ground
        for i in 0..n { let p = m.at(i as u32); m.room[i] = h.rooms.iter().position(|r| !r.outdoor && p.x > r.lo[0] - 0.05 && p.x < r.hi[0] + 0.05 && p.z > r.lo[2] - 0.05 && p.z < r.hi[2] + 0.05 && (p.y - r.lo[1]).abs() < 0.3).map_or(-1, |r| r as i16); }
        let mut todo: VecDeque<u32> = [0, nx - 1, (nz - 1) * nx, nx * nz - 1].iter().map(|&c| m.start[c as usize]).collect(); for &i in &todo { m.ok[i as usize] = true; } while let Some(i) = todo.pop_front() { for d in 0..4 { let j = m.next(i, d); if j != NONE && !m.ok[j as usize] && m.clear[j as usize] >= SLIM { m.ok[j as usize] = true; todo.push_back(j); } } } m
    }
    fn next(&self, i: u32, d: usize) -> u32 { let l = self.link[i as usize][d]; if l != NONE { l } else { self.hop[i as usize][d] } }
    pub fn len(&self) -> usize { self.floor.len() }
    pub fn is_empty(&self) -> bool { self.floor.is_empty() }
    fn xz(&self, i: u32) -> (i32, i32) { let c = self.col[i as usize] as i32; (c % self.nx, c / self.nx) }
    /// The spot on the floor.
    pub fn at(&self, i: u32) -> Vec3 { let (x, z) = self.xz(i); Vec3::new(self.x0 + (x as f32 + 0.5) * CELL, self.floor[i as usize], self.z0 + (z as f32 + 0.5) * CELL) }
    /// The nearest reachable place to stand round a point (feet height), with at least `clear` room to every side if there is one.
    pub fn find(&self, p: Vec3, reach: f32, clear: f32) -> Option<u32> {
        let (cx, cz) = (((p.x - self.x0) / CELL).floor() as i32, ((p.z - self.z0) / CELL).floor() as i32); let r = (reach / CELL) as i32; let mut best = (f32::MAX, None);
        for z in (cz - r).max(0)..=(cz + r).min(self.nz - 1) { for x in (cx - r).max(0)..=(cx + r).min(self.nx - 1) { let c = (z * self.nx + x) as usize; for i in self.start[c]..self.start[c + 1] { if !self.ok[i as usize] { continue; } let q = self.at(i); let dy = (q.y - p.y).abs(); if dy > 0.9 { continue; } let e = (q.x - p.x).hypot(q.z - p.z) + dy + (clear - self.clear[i as usize]).max(0.0) * 3.0; if e < best.0 && (q.x - p.x).hypot(q.z - p.z) <= reach { best = (e, Some(i)); } } } } best.1
    }
    /// The node right under a point, if any.
    pub fn under(&self, p: Vec3) -> Option<u32> { let (x, z) = (((p.x - self.x0) / CELL).floor() as i32, ((p.z - self.z0) / CELL).floor() as i32); if x < 0 || z < 0 || x >= self.nx || z >= self.nz { return None; } let c = (z * self.nx + x) as usize; (self.start[c]..self.start[c + 1]).min_by(|&a, &b| (self.floor[a as usize] - p.y).abs().total_cmp(&(self.floor[b as usize] - p.y).abs())).filter(|&i| (self.floor[i as usize] - p.y).abs() < 0.4) }
    /// Room to the nearest obstacle, and the direction away from it.
    pub fn room_for(&self, p: Vec3) -> Option<(f32, Vec3)> { let i = self.under(p)? as usize; let d = Vec3::new(p.x - self.src[i][0], 0.0, p.z - self.src[i][1]); if self.clear[i] >= FAR { return Some((FAR, Vec3::ZERO)); } Some((d.length(), d.normalize_or_zero())) }
    fn price(&self, i: u32) -> f32 { let c = self.clear[i as usize]; let a = ((0.55 - c) / 0.55).max(0.0); let b = ((0.27 - c) / 0.14).max(0.0); 1.0 + 1.6 * a * a + 7.0 * b * b + if self.room[i as usize] < 0 { 0.7 } else { 0.0 } + self.extra[i as usize] }
    /// Dijkstra over the places to stand, keeping to the middle of rooms and doors. Stops once all `goals` are reached.
    pub fn flow(&self, from: u32, goals: &[u32]) -> Flow {
        let n = self.len(); let mut f = Flow { dist: vec![f32::MAX; n], prev: vec![NONE; n] }; let mut left = 0; let mut goal = vec![false; if goals.is_empty() { 0 } else { n }]; for &g in goals { if g != from && !goal[g as usize] { goal[g as usize] = true; left += 1; } }
        let mut heap = BinaryHeap::new(); f.dist[from as usize] = 0.0; heap.push((Reverse(0u32), from));
        while let Some((Reverse(c), i)) = heap.pop() { let at = f.dist[i as usize]; if c > (at * 1e3) as u32 { continue; } if !goals.is_empty() && goal[i as usize] && i != from { goal[i as usize] = false; left -= 1; if left == 0 { break; } } else if !goals.is_empty() && left == 0 { break; } let pi = self.price(i);
            for d in 0..4 { let j = self.next(i, d); if j == NONE || !self.ok[j as usize] { continue; } let hop = if self.link[i as usize][d] == NONE { HOP_PRICE } else { 0.0 }; let mut go = |j: u32, l: f32| { let e = at + l * (pi + self.price(j)) * 0.5 + hop; if e < f.dist[j as usize] { f.dist[j as usize] = e; f.prev[j as usize] = i; heap.push((Reverse((e * 1e3) as u32), j)); } }; go(j, CELL);
                if hop == 0.0 { let (a, k) = (self.link[j as usize][(d + 1) % 4], self.link[i as usize][(d + 1) % 4]); if a != NONE && k != NONE && self.ok[a as usize] && self.link[k as usize][d] == a { go(a, CELL * std::f32::consts::SQRT_2); } } } }
        f
    }
    /// The walk from the flow's start to a node, as spots on the floor.
    pub fn way(&self, f: &Flow, to: u32) -> Vec<Vec3> { if f.dist[to as usize] == f32::MAX { return vec![]; } let mut v = vec![self.at(to)]; let mut i = to; while f.prev[i as usize] != NONE { i = f.prev[i as usize]; v.push(self.at(i)); } v.reverse(); v }
    /// Reachable nodes of a room, thinned to about one per `gap` metres.
    pub fn spots(&self, room: usize, gap: f32, clear: f32) -> Vec<u32> { let g = (gap / CELL).round().max(1.0) as i32; (0..self.len() as u32).filter(|&i| self.room[i as usize] == room as i16 && self.ok[i as usize] && self.clear[i as usize] >= clear && { let (x, z) = self.xz(i); x % g == 0 && z % g == 0 }).collect() }
}
