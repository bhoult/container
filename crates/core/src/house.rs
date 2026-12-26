//! Turns a design into geometry. This file holds the common ground (frames, holes, rooms), placing the models, and `build`; the parts are made in
//! shell.rs (steel), inside.rs (finished rooms), joinery.rs (windows and doors) and outside.rs (decks, rails, roofs, stairs, flues).
use crate::{mesh::*, outside::{self, Well}, shell::{POST_L, crests}, spec::*};
use glam::{Mat4, Vec3, Vec4};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashMap};

#[derive(Clone, Debug, Deserialize, Serialize, Default)]
#[serde(default)]
pub struct LightSrc { pub p: [f32; 3], pub lm: f32, pub k: f32, #[serde(rename = "type")] pub kind: String, pub dir: Option<[f32; 3]>, pub cone: Option<f32>, pub fire: bool }
/// Sidecars are written by many hands: a value of another shape under the same name counts as absent.
fn loose<'a, D: serde::Deserializer<'a>, T: Default + serde::de::DeserializeOwned>(d: D) -> Result<T, D::Error> { Ok(serde_json::from_value(serde_json::Value::deserialize(d)?).unwrap_or_default()) }
#[derive(Clone, Debug, Deserialize, Default)]
#[serde(default)]
pub struct ModelInfo { pub category: String, pub anchor: String, pub min: [f32; 3], pub max: [f32; 3], pub lights: Vec<LightSrc>, pub tags: Vec<String>, #[serde(deserialize_with = "loose")] pub opening: Option<[f32; 4]>, #[serde(deserialize_with = "loose")] pub landing: Option<[f32; 4]>, #[serde(deserialize_with = "loose")] pub arrive: Option<[f32; 2]>, #[serde(deserialize_with = "loose")] pub flue: Option<[f32; 3]>, #[serde(deserialize_with = "loose")] pub top: Option<f32>, #[serde(deserialize_with = "loose")] pub treads: Vec<Vec<f32>> } // treads: of a stair, [y, x, z, x, z ...]; opening: hole a stair needs in the floor above [x0, z0, x1, z1]; landing: the corner of that hole which stays floor, on every storey, and arrive: the way it looks (x, z) towards the flight that comes up to it; flue: where a stove's pipe starts
#[derive(Clone, Debug, Deserialize, Default)]
#[serde(default)]
pub struct SetInfo { pub avg: [f32; 3], pub tintable: bool }
/// What the generator needs to know about the asset library (textures/index.json and models/index.json).
#[derive(Default)]
pub struct Library { pub sets: HashMap<String, SetInfo>, pub models: HashMap<String, ModelInfo>, pub planned: std::collections::HashSet<String> } // planned: model names that are promised (docs/MODELS.md), for the checker
impl Library {
    pub fn parse(sets: &str, models: &str) -> Result<Library, String> { Ok(Library { sets: serde_json::from_str(sets).map_err(|e| format!("textures index: {e}"))?, models: serde_json::from_str(models).map_err(|e| format!("models index: {e}"))?, ..Default::default() }) }
    /// Average diffuse colour (linear). A tinted surface averages exactly the design's tint, as in src/engine/library.ts.
    pub fn albedo(&self, f: &Finish) -> Vec3 { let set = self.sets.get(&f.set); let base = set.map_or(Vec3::splat(0.55), |s| Vec3::from(s.avg)); match &f.tint { Some(t) if set.is_none_or(|s| s.tintable) => hex(t), Some(t) => base * hex(t), None => base }.min(Vec3::splat(0.85)) }
}
pub fn hex(h: &str) -> Vec3 { let v = u32::from_str_radix(h.trim_start_matches('#'), 16).unwrap_or(0x999999); let f = |s: u32| { let c = (v >> s & 255) as f32 / 255.0; if c <= 0.04045 { c / 12.92 } else { ((c + 0.055) / 1.055).powf(2.4) } }; Vec3::new(f(16), f(8), f(0)) }
/// The way back: a linear colour as a design writes it.
pub fn to_hex(c: Vec3) -> String { let f = |v: f32| { let v = v.clamp(0.0, 1.0); ((if v <= 0.003_130_8 { v * 12.92 } else { 1.055 * v.powf(1.0 / 2.4) - 0.055 }) * 255.0).round() as u8 }; format!("#{:02x}{:02x}{:02x}", f(c.x), f(c.y), f(c.z)) }

#[derive(Serialize, Clone, Debug)]
pub struct Placed { pub m: String, pub mat: [f32; 16], pub room: i32, pub tint: BTreeMap<String, String>, pub collide: bool }
#[derive(Serialize, Clone, Debug)]
pub struct Lamp { pub p: [f32; 3], pub dir: [f32; 3], pub lm: f32, pub k: f32, pub cone: f32, pub fire: bool, pub room: i32 } // cone: half angle in degrees, 0 for a bare bulb
#[derive(Serialize, Clone, Debug)]
pub struct RoomInfo { pub id: String, pub name: String, pub kind: String, pub outdoor: bool, pub lo: [f32; 3], pub hi: [f32; 3], pub grid: [u32; 3] } // the light volume's grid spans lo..hi, inset by 6 cm
#[derive(Serialize, Clone, Debug)]
pub struct Pane { pub a: [f32; 3], pub b: [f32; 3], pub n: [f32; 3], pub room: i32, pub kind: String, pub entry: bool, #[serde(skip_serializing_if = "Option::is_none")] pub top: Option<[f32; 2]> } // top: heights of a sloping upper edge at a and at b; a pane or doorway in an outside wall: opposite corners, outward normal

pub struct House { pub design: Design, pub lib: Library, pub b: Builder, pub atlas: (u32, u32), pub rooms: Vec<RoomInfo>, pub items: Vec<Placed>, pub lamps: Vec<Lamp>, pub panes: Vec<Pane>, pub ground: usize, pub lo: Vec3, pub hi: Vec3 }

/// Local frame of a container side: `a` runs along world +X or +Z, outward normal `n`, outside plane at `plane`.
#[derive(Clone, Copy)]
pub struct Frame { pub n: Vec3, pub a: Vec3, pub plane: f32, pub flip: bool }
impl Frame {
    pub fn of(c: &Container, s: Side) -> Frame { let (n, a) = match s { Side::North => (-Vec3::Z, Vec3::X), Side::South => (Vec3::Z, Vec3::X), Side::East => (Vec3::X, Vec3::Z), Side::West => (-Vec3::X, Vec3::Z) }; Frame { n, a, plane: c.plane(s), flip: a.cross(Vec3::Y).dot(n) < 0.0 } }
    /// World point: `along` in world coordinates, height, and depth inwards from the outside plane.
    pub fn at(&self, along: f32, y: f32, inward: f32) -> Vec3 { self.a * along + Vec3::Y * y + self.n.abs() * self.plane - self.n * inward }
    /// A chart on this side spanning along a0..a1 and heights y0..y1, facing out (or in), `inward` behind the outside plane.
    pub fn chart(&self, a0: f32, a1: f32, y0: f32, y1: f32, inward: f32, face_out: bool, room: i32, texel: f32) -> Chart {
        let rev = self.flip == face_out; let (o, u) = if rev { (self.at(a1, y0, inward), -self.a) } else { (self.at(a0, y0, inward), self.a) };
        Chart { o, u, v: Vec3::Y, w: a1 - a0, h: y1 - y0, room, outside: face_out, cells: vec![], texel, tw: 0, th: 0, ax: 0, ay: 0, albedo: Vec3::ZERO }
    }
    /// Box from along a0..a1, y0..y1, depth d0..d1 (inwards).
    pub fn cuboid(&self, a0: f32, a1: f32, y0: f32, y1: f32, d0: f32, d1: f32) -> (Vec3, Vec3) { let p = self.at(a0, y0, d0); let q = self.at(a1, y1, d1); (p.min(q), p.max(q)) }
}
/// Rectangle in chart coordinates for a world range along the side.
pub fn cell(ch: &Chart, f: &Frame, a0: f32, a1: f32, y0: f32, y1: f32) -> [f32; 4] { let p = ch.uv_of(f.at(a0, y0, 0.0)); let q = ch.uv_of(f.at(a1, y1, 0.0)); [p.x.min(q.x), p.y.min(q.y), p.x.max(q.x), p.y.max(q.y)] }

pub fn opposite(s: Side) -> Side { match s { Side::North => Side::South, Side::South => Side::North, Side::East => Side::West, Side::West => Side::East } }
pub const SIDES: [Side; 4] = [Side::North, Side::South, Side::East, Side::West];
#[derive(Clone, Copy, Debug)]
pub struct Hole { pub a: [f32; 2], pub y: [f32; 2], pub open: bool, pub idx: usize, pub own: bool }

/// Containers whose wall lies against side `s` of container `ci`, with the shared range.
pub fn neighbours(d: &Design, ci: usize, s: Side) -> Vec<(usize, f32, f32, f32)> {
    let c = &d.containers[ci]; let (r0, r1) = c.range(s); let mut v = vec![];
    for (j, o) in d.containers.iter().enumerate() { if j == ci || (o.y - c.y).abs() > 0.1 { continue; } let gap = match s { Side::North => c.z - o.z1(), Side::South => o.z - c.z1(), Side::East => o.x - c.x1(), Side::West => c.x - o.x1() }; if gap.abs() > 0.15 { continue; } let (q0, q1) = o.range(s); let (a, b) = (r0.max(q0), r1.min(q1)); if b - a > 0.05 { v.push((j, a, b, gap)); } } v
}
/// All holes in one side of a container: its own openings and those of a neighbour's wall against it.
pub fn holes(d: &Design, ci: usize, s: Side) -> Vec<Hole> {
    let c = &d.containers[ci]; let mut v = vec![]; let (r0, r1) = c.range(s); let mut add = |i: usize, o: &Opening, lo: f32, hi: f32, own: bool| { let a = [o.span[0].min(o.span[1]).max(lo), o.span[0].max(o.span[1]).min(hi)]; if a[1] - a[0] > 0.02 { v.push(Hole { a, y: [c.floor() + o.sill, (c.floor() + o.head).min(c.ceil())], open: o.kind == OpeningKind::Open, idx: i, own }); } };
    for (i, o) in d.openings.iter().enumerate() { if o.c == c.id && o.side == s { add(i, o, r0 + 0.02, r1 - 0.02, true); } } for (j, a, b, _) in neighbours(d, ci, s) { let n = &d.containers[j]; for (i, o) in d.openings.iter().enumerate() { if o.c == n.id && o.side == opposite(s) { add(i, o, a, b, false); } } } v
}
/// The gap between the two boxes when most of a stretch of wall lies against another finished container: doors and windows there are inside ones.
pub fn joint(d: &Design, ci: usize, s: Side, a: [f32; 2]) -> Option<f32> { neighbours(d, ci, s).into_iter().find(|n| !d.containers[n.0].open_air && !d.containers[ci].open_air && a[1].min(n.2) - a[0].max(n.1) > 0.6 * (a[1] - a[0])).map(|n| n.3.max(0.0)) }
pub fn part_t(p: &Partition) -> f32 { p.t.unwrap_or(PART_T) }

/// Height of whatever an item stands on.
pub fn item_floor(d: &Design, it: &Item) -> f32 { match it.on.as_deref() { Some("ground") => 0.0, Some(id) => d.rooms.iter().find(|r| r.id == id).map_or(0.0, |r| d.room_floor(r)), None => d.rooms.iter().filter(|r| !r.outdoor).chain(d.rooms.iter().filter(|r| r.outdoor)).find(|r| it.p[0] >= r.rect[0] && it.p[0] <= r.rect[2] && it.p[2] >= r.rect[1] && it.p[2] <= r.rect[3]).map_or_else(|| d.decks.iter().find(|k| it.p[0] >= k.rect[0] && it.p[0] <= k.rect[2] && it.p[2] >= k.rect[1] && it.p[2] <= k.rect[3] && !k.on_roof).map_or(0.0, |k| k.y), |r| d.room_floor(r)) } }/// The room an item belongs to and the height of its origin.
pub fn item_spot(d: &Design, lib: &Library, it: &Item) -> (Option<usize>, f32) {
    let floor = item_floor(d, it); let anchor = lib.models.get(&it.m).map_or("floor", |i| i.anchor.as_str()); let ground = it.on.as_deref() == Some("ground"); let mut room = if ground { None } else { match &it.on { Some(id) => d.rooms.iter().position(|r| &r.id == id), None => d.room_at(it.p[0], floor + 1.0, it.p[2]) } }; if room.is_none() && !ground { room = d.rooms.iter().position(|r| !r.outdoor && it.p[0] >= r.rect[0] - 0.02 && it.p[0] <= r.rect[2] + 0.02 && it.p[2] >= r.rect[1] - 0.02 && it.p[2] <= r.rect[3] + 0.02 && (d.room_floor(r) - floor).abs() < 0.1); }
    (room, if anchor == "ceiling" && it.p[1] == 0.0 { room.map_or(floor + 2.5, |r| if d.rooms[r].outdoor { floor + 2.5 } else { d.room_ceil_at(&d.rooms[r], it.p[0], it.p[2]).unwrap_or(floor + 2.5) }) } else { floor + it.p[1] })
}

/// The generator at work. `outer` and `tops`: the lightmap charts of the containers' outside walls and roofs, from which small things on them take their light.
pub struct Gen<'a> { pub d: &'a Design, pub lib: &'a Library, pub b: Builder, pub rooms: Vec<RoomInfo>, pub panes: Vec<Pane>, pub outer: HashMap<(usize, Side), usize>, pub tops: HashMap<usize, usize>, pub wells: Vec<Well>, pub flues: Vec<(Vec3, f32)>, pub soffits: Vec<([f32; 4], Roof, usize)> } // soffits: the undersides of the roofs, plane by plane, with their charts
impl Gen<'_> {
    pub fn key(&self, f: &Finish, room: i32, light: u8, cat: &'static str) -> Key { Key { mat: format!("lib_{}", f.set), tint: f.tint.clone(), room, light, mover: -1, cat } }
    pub fn mat(&self, set: &str, tint: Option<&str>, room: i32, light: u8, cat: &'static str) -> Key { Key { mat: set.into(), tint: tint.map(Into::into), room, light, mover: -1, cat } }
    pub fn trim(&self) -> String { self.d.palette.trim.clone().unwrap_or("#1d1f20".into()) }
    pub fn room_finish(&self, r: Option<usize>, what: u8, side: Option<Side>) -> Finish {
        let p = &self.d.palette; let or = |f: &Finish, set: &str, tint: Option<&str>| if f.set.is_empty() { Finish { set: set.into(), tint: tint.map(Into::into) } } else { f.clone() }; let room = r.map(|r| &self.d.rooms[r]);
        match what { 0 => room.and_then(|r| r.floor.clone()).unwrap_or_else(|| or(&p.floor, "floor_oak", None)), 1 => room.and_then(|r| side.and_then(|s| r.accent.get(&s).cloned()).or(r.wall.clone())).unwrap_or_else(|| or(&p.wall, "plaster", Some("#efece6"))), _ => room.and_then(|r| r.ceiling.clone()).unwrap_or_else(|| or(&p.ceiling, "plaster", Some("#f4f2ee"))) }
    }
    /// Split a range along an axis by the rooms that a line of probe points falls in.
    pub fn by_room(&self, a: [f32; 2], y: f32, at: impl Fn(f32) -> Vec3) -> Vec<([f32; 2], Option<usize>)> {
        let mut cuts = vec![a[0], a[1]]; let ax = (at(1.0) - at(0.0)).abs(); for r in &self.d.rooms { if r.outdoor { continue; } let (p, q) = if ax.x > 0.5 { (r.rect[0], r.rect[2]) } else { (r.rect[1], r.rect[3]) }; for e in [p, q] { if e > a[0] + 0.01 && e < a[1] - 0.01 { cuts.push(e); } } } cuts.sort_by(f32::total_cmp); cuts.dedup_by(|p, q| (*p - *q).abs() < 0.01);
        let mut out: Vec<([f32; 2], Option<usize>)> = vec![]; for w in cuts.windows(2) { let p = at((w[0] + w[1]) / 2.0); let r = self.d.room_at(p.x, y, p.z); match out.last_mut() { Some(l) if l.1 == r => l.0[1] = w[1], _ => out.push(([w[0], w[1]], r)) } } out
    }
    /// Solid stretches of the partitions of a level, as plan rectangles: at the floor (0); at the ceiling (2), where doorways are closed and low walls missing; or (1) without both, where a wall behind them is hidden from top to bottom.
    pub fn part_rects(&self, y: f32, at: u8) -> Vec<[f32; 4]> {
        let mut v = vec![]; for p in &self.d.partitions { let Some(c) = self.d.container(&p.c) else { continue }; if (c.y - y).abs() > 0.1 || at > 0 && p.h.is_some_and(|h| h < CEIL - FLOOR - 0.05) { continue; } let t = part_t(p) / 2.0; let along_x = (p.from[1] - p.to[1]).abs() < 0.01; let i = if along_x { 0 } else { 1 }; let r = [p.from[i].min(p.to[i]), p.from[i].max(p.to[i])]; let gaps: Vec<[f32; 2]> = if at == 2 { vec![] } else { p.openings.iter().filter(|o| o.sill < 0.01).map(|o| [o.span[0].min(o.span[1]), o.span[0].max(o.span[1])]).collect() };
            for s in cut1(r, &gaps) { let q = p.from[1 - i]; v.push(if along_x { [s[0], q - t, s[1], q + t] } else { [q - t, s[0], q + t, s[1]] }); } } v
    }
    /// Undersides of the storeys, lowest first.
    pub fn levels(&self) -> Vec<f32> { let mut v: Vec<f32> = self.d.containers.iter().map(|c| c.y).collect(); v.sort_by(f32::total_cmp); v.dedup_by(|a, b| (*a - *b).abs() < 0.1); v }
    fn ground(&mut self, lo: Vec3, hi: Vec3) -> usize { let m = 6.0; let (x0, z0, x1, z1) = (lo.x - m, lo.z - m, hi.x + m, hi.z + m); self.b.charts.push(Chart { o: Vec3::new(x0, 0.0, z1), u: Vec3::X, v: -Vec3::Z, w: x1 - x0, h: z1 - z0, room: -1, outside: true, cells: vec![[0.0, 0.0, x1 - x0, z1 - z0]], texel: 0.16, tw: 0, th: 0, ax: 0, ay: 0, albedo: Vec3::splat(0.2) }); self.b.charts.len() - 1 }
}

/// Let partitions end at the finished wall face instead of running through the outside wall.
pub fn clip_partitions(d: &mut Design) {
    let cs = d.containers.clone(); for p in &mut d.partitions { let Some(lv) = cs.iter().find(|c| c.id == p.c).map(|c| c.y) else { continue }; let i = if (p.from[1] - p.to[1]).abs() < 0.01 { 0 } else { 1 }; let q = p.from[1 - i];
        let mut iv: Vec<[f32; 2]> = cs.iter().filter(|c| (c.y - lv).abs() < 0.1).filter_map(|c| { let e = c.inner(); (q > e[1 - i] - 0.03 && q < e[3 - i] + 0.03).then_some([e[i], e[i + 2]]) }).collect(); iv.sort_by(|a, b| a[0].total_cmp(&b[0])); let mut m: Vec<[f32; 2]> = vec![]; for v in iv { match m.last_mut() { Some(l) if v[0] - l[1] < 0.4 => l[1] = l[1].max(v[1]), _ => m.push(v) } }
        let mid = (p.from[i] + p.to[i]) / 2.0; if let Some(v) = m.iter().find(|v| mid > v[0] && mid < v[1]) { p.from[i] = p.from[i].clamp(v[0], v[1]); p.to[i] = p.to[i].clamp(v[0], v[1]); } }
}
pub fn build(design: &Design, lib: &Library) -> House {
    let mut own = design.clone(); clip_partitions(&mut own); let design = &own;
    let mut g = Gen { d: design, lib, b: Builder::default(), rooms: vec![], panes: vec![], outer: HashMap::new(), tops: HashMap::new(), wells: outside::wells(design, lib), flues: outside::flues(design, lib), soffits: vec![] };
    for (i, r) in design.rooms.iter().enumerate() { let (f, c) = (design.room_floor(r), if r.outdoor { design.room_floor(r) + 2.5 } else { design.room_ceil(r) }); let mut q = r.rect; if !r.outdoor { let lv = design.container(&r.c).map_or(0.0, |c| c.y); let mut bb = [f32::MAX, f32::MAX, f32::MIN, f32::MIN]; for k in design.containers.iter().filter(|k| (k.y - lv).abs() < 0.1) { let e = k.inner(); let a = [q[0].max(e[0]), q[1].max(e[1]), q[2].min(e[2]), q[3].min(e[3])]; if a[2] > a[0] && a[3] > a[1] { bb = [bb[0].min(a[0]), bb[1].min(a[1]), bb[2].max(a[2]), bb[3].max(a[3])]; } } if bb[0] < bb[2] { q = bb; } } let n = |a: f32, b: f32, s: f32| (((b - a - 0.12) / s).ceil() as u32 + 1).clamp(2, 24); let s = if r.outdoor { 0.8 } else { 0.45 }; let _ = i; g.rooms.push(RoomInfo { id: r.id.clone(), name: r.name.clone(), kind: r.kind.clone(), outdoor: r.outdoor, lo: [q[0], f, q[1]], hi: [q[2], c, q[3]], grid: [n(q[0], q[2], s), n(f, c, 0.6), n(q[1], q[3], s)] }); }
    g.foundation(); for i in 0..design.containers.len() { g.shell(i); } g.cladding(); for i in 0..design.containers.len() { g.insides(i); } g.floors(); g.partitions(); g.wells_lined(); g.windows(); g.decks(); g.skirts(); g.roofs(); g.steel(); g.collars();
    let (mut lo, mut hi) = (Vec3::MAX, Vec3::MIN); for c in &design.containers { lo = lo.min(Vec3::new(c.x, 0.0, c.z)); hi = hi.max(Vec3::new(c.x1(), c.y + H, c.z1())); } for d in &design.decks { lo = lo.min(Vec3::new(d.rect[0], 0.0, d.rect[1])); hi = hi.max(Vec3::new(d.rect[2], d.y, d.rect[3])); } for r in &design.roofs { lo = lo.min(Vec3::new(r.rect[0], 0.0, r.rect[1])); hi = hi.max(Vec3::new(r.rect[2], r.y + r.rise + outside::roof_t(r), r.rect[3])); } if let Some(f) = &design.foundation { lo = lo.min(Vec3::new(f.rect[0], 0.0, f.rect[1])); hi = hi.max(Vec3::new(f.rect[2], 0.0, f.rect[3])); } let ground = g.ground(lo, hi);
    let (items, lamps) = place(&g); let atlas = g.b.pack(); House { design: design.clone(), lib: Library { sets: lib.sets.clone(), ..Default::default() }, atlas, rooms: g.rooms, panes: g.panes, b: g.b, items, lamps, ground, lo, hi }
}
/// World matrices for the items, the generated hardware, and the lamps they carry.
fn place(g: &Gen) -> (Vec<Placed>, Vec<Lamp>) {
    let d = g.d; let mut out: Vec<Placed> = vec![]; let mut lamps = vec![]; let mut lit = vec![false; d.rooms.len()];
    let mut put = |m: &str, mat: Mat4, room: i32, tint: BTreeMap<String, String>, collide: bool, lamps: &mut Vec<Lamp>| { if let Some(info) = g.lib.models.get(m) { for l in &info.lights { let dir = l.dir.map_or(-Vec3::Y, Vec3::from); lamps.push(Lamp { p: mat.transform_point3(l.p.into()).into(), dir: mat.transform_vector3(dir).normalize().into(), lm: l.lm, k: if l.k > 0.0 { l.k } else { 2700.0 }, cone: if l.kind == "spot" { l.cone.unwrap_or(60.0) / 2.0 } else { 0.0 }, fire: l.fire, room }); } } out.push(Placed { m: m.into(), mat: mat.to_cols_array(), room, tint, collide }); };
    let mut by_name: Vec<_> = d.palette.item_tints.iter().collect(); by_name.sort_by_key(|(p, _)| std::cmp::Reverse(p.len())); // the longest prefix that fits says most about a model
    for it in &d.items { let (room, y) = item_spot(d, g.lib, it); if g.lib.models.get(&it.m).is_some_and(|i| i.anchor == "ceiling") && let Some(r) = room { lit[r] = true; }
        let mat = Mat4::from_translation(Vec3::new(it.p[0], y, it.p[2])) * Mat4::from_rotation_y(it.r.to_radians()) * Mat4::from_scale(it.s.map_or(Vec3::ONE, Vec3::from)); let mut tint = it.tint.clone(); for (pre, t) in &by_name { if it.m.starts_with(pre.as_str()) { for (k, v) in t.iter() { tint.entry(k.clone()).or_insert(v.clone()); } } } for (k, v) in &d.palette.tints { tint.entry(k.clone()).or_insert(v.clone()); }
        put(&it.m, mat, room.map_or(-1, |r| r as i32), tint, it.collide, &mut lamps); }
    for (i, r) in d.rooms.iter().enumerate() { if lit[i] || r.outdoor || r.kind == "porch" { continue; } let q = &g.rooms[i]; let (w, h) = (q.hi[0] - q.lo[0], q.hi[2] - q.lo[2]);
        // no lamp hangs in the hole of a stair well: it moves to the nearest ceiling beside it, or is left out
        let holes: Vec<[f32; 4]> = d.container(&r.c).map_or(vec![], |c| g.wells.iter().filter(|w| (w.low - c.y).abs() < 0.1).map(|w| w.r).collect()); let free = |p: Vec3| !holes.iter().any(|h| p.x > h[0] - 0.12 && p.x < h[2] + 0.12 && p.z > h[1] - 0.12 && p.z < h[3] + 0.12); let mut set: Vec<Vec3> = vec![];
        let whole = |p: Vec3| if free(p) { Some(p) } else { let mut near: Vec<Vec3> = holes.iter().flat_map(|h| [Vec3::new(h[0] - 0.3, p.y, p.z), Vec3::new(h[2] + 0.3, p.y, p.z), Vec3::new(p.x, p.y, h[1] - 0.3), Vec3::new(p.x, p.y, h[3] + 0.3)]).filter(|c| free(*c) && c.x > q.lo[0] + 0.15 && c.x < q.hi[0] - 0.15 && c.z > q.lo[2] + 0.15 && c.z < q.hi[2] - 0.15).collect(); near.sort_by(|a, b| (*a - p).length().total_cmp(&(*b - p).length())); near.first().copied() };
        let (nx, nz) = ((w / 1.7).round().max(1.0), (h / 1.7).round().max(1.0)); for a in 0..nx as i32 { for b in 0..nz as i32 { let p = Vec3::new(q.lo[0] + w * (a as f32 + 0.5) / nx, q.hi[1], q.lo[2] + h * (b as f32 + 0.5) / nz); let Some(p) = whole(p) else { continue }; if set.iter().any(|q| (*q - p).length() < 0.7) { continue; } set.push(p); let p = Vec3::new(p.x, d.room_ceil_at(r, p.x, p.z).unwrap_or(p.y), p.z); put("downlight", Mat4::from_translation(p), i as i32, BTreeMap::new(), false, &mut lamps); } } }
    for (p, top) in &g.flues { let n = (top - p.y).ceil().max(1.0); let l = (top - p.y) / n; for i in 0..n as i32 { let y = p.y + l * i as f32; let r = d.room_at(p.x, y + 0.02, p.z).map_or(-1, |r| r as i32); put("flue_1m", Mat4::from_translation(Vec3::new(p.x, y, p.z)) * Mat4::from_scale(Vec3::new(1.0, l, 1.0)), r, BTreeMap::new(), true, &mut lamps); } if crate::outside::flue_deck(d, *p, *top).is_none() { put("flue_cowl", Mat4::from_translation(Vec3::new(p.x, *top, p.z)), -1, BTreeMap::new(), false, &mut lamps); } }
    for r in &d.roofs { for m in crate::outside::solar(r).into_iter().flat_map(|f| f.panels) { put("solar_panel", m, -1, BTreeMap::new(), false, &mut lamps); } }
    for (ci, c) in d.containers.iter().enumerate() { if c.link.is_some() || c.cell.is_some() { continue; } let paint = c.color.clone().unwrap_or(d.palette.shell.clone()); let pale = hex(&paint).dot(Vec3::new(0.21, 0.72, 0.07)) > 0.45; let tint = BTreeMap::from([("a".to_string(), paint), ("text".to_string(), if pale { "#1c1e20" } else { "#e9e9e6" }.to_string())]); let x_long = c.dir == Dir::X; let ends = if x_long { [Side::West, Side::East] } else { [Side::North, Side::South] };
        if let Some(s) = c.doors { let f = Frame::of(c, s); let (a, b) = c.range(s); let m = Mat4::from_translation(f.at((a + b) / 2.0, c.y, 0.0)) * Mat4::from_rotation_y(f.n.x.atan2(f.n.z)); put(if c.doors_open { "iso_doors_open" } else { "iso_doors_hc" }, m, -1, tint.clone(), false, &mut lamps); if !c.doors_open { put("iso_decals", m, -1, tint.clone(), false, &mut lamps); } }
        // corner fittings: modelled with x across the width, z out along the length. The door models bring their own four.
        for end in ends { if c.doors == Some(end) { continue; } let (out, _) = outside::side_axes(end); let across = if x_long { Vec3::Z } else { Vec3::X }; for w in [1.0f32, -1.0] { for up in [1.0f32, -1.0] { let side = if w > 0.0 { 0.0 } else { W }; let y = if up > 0.0 { c.y } else { c.y + H }; let p = if x_long { Vec3::new(c.plane(end), y, c.z + side) } else { Vec3::new(c.x + side, y, c.plane(end)) }; put("iso_corner", Mat4::from_cols((across * w).extend(0.0), (Vec3::Y * up).extend(0.0), out.extend(0.0), Vec4::new(p.x, p.y, p.z, 1.0)), -1, tint.clone(), false, &mut lamps); } } }
        // a vent high at each end of a long side, and the number once
        let mut numbered = false; for s in if x_long { [Side::South, Side::North] } else { [Side::East, Side::West] } { if c.clad.iter().any(|k| k.side == s) { continue; } let f = Frame::of(c, s); let (r0, r1) = c.range(s); let hs = holes(d, ci, s); let nb = neighbours(d, ci, s); let turn = Mat4::from_rotation_y(f.n.x.atan2(f.n.z)); let cr = crests(r0, r1);
            let free = |x: f32, w: f32, y0: f32, y1: f32| !nb.iter().any(|n| x + w > n.1 && x - w < n.2) && !hs.iter().any(|h| x + w > h.a[0] - 0.06 && x - w < h.a[1] + 0.06 && y1 > h.y[0] - 0.06 && y0 < h.y[1] + 0.06) && !(c.doors_open && (c.doors == Some(ends[0]) && x < r0 + 1.4 || c.doors == Some(ends[1]) && x > r1 - 1.4));
            for x in [r0 + POST_L + 0.32, r1 - POST_L - 0.32] { if free(x, 0.13, c.y + 2.6, c.y + 2.75) { put("iso_vent", Mat4::from_translation(f.at(x, c.y + H - 0.24, 0.010)) * turn, -1, tint.clone(), false, &mut lamps); } }
            if !numbered && cr.len() > 6 { let x = cr[cr.len() - 5]; if free(x, 0.05, c.y + 1.5, c.y + 2.5) { put("iso_decals_side", Mat4::from_translation(f.at(x, c.y + 1.62, 0.010)) * turn, -1, tint.clone(), false, &mut lamps); numbered = true; } } }
    }
    for (m, mat, t) in crate::upright::hardware(d) { let paint = d.towers[t].color.clone().unwrap_or(d.palette.shell.clone()); let pale = hex(&paint).dot(Vec3::new(0.21, 0.72, 0.07)) > 0.45; put(m, mat, -1, BTreeMap::from([("a".to_string(), paint), ("text".to_string(), if pale { "#1c1e20" } else { "#e9e9e6" }.to_string())]), false, &mut lamps); }
    for p in piers(d) { let (m, h) = if p.y < 0.375 { ("pier_30", 0.30) } else { ("pier_45", 0.45) }; put(m, Mat4::from_translation(Vec3::new(p.x, 0.0, p.z)) * Mat4::from_scale(Vec3::new(1.0, p.y / h, 1.0)), -1, BTreeMap::new(), false, &mut lamps); }
    (out, lamps)
}
/// Where the piers of the lowest storey stand, at the height of the boxes' undersides: four along each side of a 40 ft box, two along a 20 ft one, flush with its corners so that the corner castings stand wholly on them. Boxes side by side share theirs, as long as each corner still finds its whole casting on the pier.
pub fn piers(d: &Design) -> Vec<Vec3> {
    let mut piers: Vec<(Vec3, Vec<(Vec3, Vec3)>)> = vec![]; let base = d.containers.iter().map(|c| c.y).fold(f32::MAX, f32::min); let e = PIER / 2.0; // with the corners it carries: where each would stand alone, and the way out from its box
    let whole = |p: Vec3, l: &[(Vec3, Vec3)]| l.iter().all(|(q, out)| { let s = (p - *q) * *out; s.x > -0.002 && s.x < 0.177 && s.z > -0.002 && s.z < 0.177 });
    for c in d.containers.iter().filter(|c| c.link.is_none() && c.cell.is_none() && c.y > 0.12 && c.y < base + 0.12 && c.y < 1.4) { let n = if c.size == 40 { 4 } else { 2 }; for i in 0..n { let t = e + (c.len() - 2.0 * e) * i as f32 / (n - 1) as f32; for w in [e, W - e] { let p = if c.dir == Dir::X { Vec3::new(c.x + t, c.y, c.z + w) } else { Vec3::new(c.x + w, c.y, c.z + t) };
        let mine = if i == 0 || i == n - 1 { vec![(p, Vec3::new((p.x - c.x - c.dx() / 2.0).signum(), 0.0, (p.z - c.z - c.dz() / 2.0).signum()))] } else { vec![] };
        let join = piers.iter().enumerate().filter(|(_, q)| (q.0 - p).length() < 0.46).find_map(|(j, q)| { let all: Vec<_> = q.1.iter().chain(&mine).cloned().collect(); [(q.0 + p) / 2.0, q.0, p].into_iter().find(|m| whole(*m, &all)).map(|m| (j, m, all)) }); match join { Some((j, m, all)) => piers[j] = (m, all), None => piers.push((p, mine)) } } } }
    piers.into_iter().map(|p| p.0).collect()
}
pub const PIER: f32 = 0.35; // side of the head of a pier (models pier_30 and pier_45)
