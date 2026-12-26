//! What a builder has to know about the steel: every hole in every box, measured from the box's own ends, and what must stay whole; the piers and the flues. The building plans (src/plans) are drawn from this.
//! It asks the same functions that shell.rs cuts the mesh with, and tests/house.rs shoots rays at the finished mesh to prove that both agree.
//! A face is a plain rectangle with holes (`u` along it, `v` up it), so that a box standing on end only needs another way from the world to its six faces.
use crate::{house::*, outside::{flues, legs, wells}, shell::*, spec::*};
use glam::Vec3;
use serde::Serialize;

pub const FIT: f32 = 0.004; // gap on each side to slip a frame into its cut and weld it: with the tube 54 mm, 2 1/8 in

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Cut { pub clear: [f64; 4], pub line: [f64; 4], pub kind: String, pub op: i32, pub to: Option<String>, pub low: bool, pub in_doors: bool }
#[derive(Clone, Debug, Serialize)]
pub struct Beside { pub id: String, pub u: [f64; 2], pub gap: f64 }
/// keep: widths that must stay whole at the left and right end, below and above.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Face { pub face: String, pub l: f64, pub h: f64, pub keep: [f64; 4], pub doors: bool, pub doors_open: bool, pub cuts: Vec<Cut>, pub beside: Vec<Beside> }
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BoxPlan { pub id: String, pub size: u32, pub x: f64, pub y: f64, pub z: f64, pub dir: Dir, pub l: f64, pub w: f64, pub h: f64, pub floor: f64, pub ceil: f64, pub open_air: bool, pub inner: [f64; 4], pub members: Vec<f64>, pub faces: Vec<Face>, #[serde(skip_serializing_if = "Option::is_none")] pub storey: Option<Storey> }
/// A storey of a box that stands on end: which box, the how manieth of how many from below, and the side its old floor is on. Its floor and ceiling are built in, no old roof or floor is cut there.
#[derive(Clone, Debug, Serialize)]
pub struct Storey { pub of: String, pub size: u32, pub n: u32, pub all: u32, pub stand: Side }
#[derive(Clone, Debug, Serialize)]
pub struct Flue { pub p: [f64; 3], pub top: f64 }
/// A post of a deck: its foot, the deck's top, and the number of the deck.
#[derive(Clone, Debug, Serialize)]
pub struct Post { pub p: [f64; 3], pub top: f64, pub deck: usize }
/// An opening in an inside wall. `a` and `b` along the wall in world metres, sill and head over the finished floor; `hinge` at a or b (a pocket or barn door slides that way), `swing` to the side of growing (1) or falling (-1) z or x.
#[derive(Clone, Debug, Serialize)]
pub struct Gap { pub kind: String, pub a: f64, pub b: f64, pub sill: f64, pub head: f64, pub hinge: char, pub swing: i32, pub style: Option<String>, pub panes: Option<u32> }
/// An inside wall as it is built: `q` = its centre line (z if it runs along x, else x), from `a` to `b`, `t` thick over all; `low`: it stops short of the ceiling.
#[derive(Clone, Debug, Serialize)]
pub struct Part { pub n: usize, pub c: String, pub along: Dir, pub q: f64, pub a: f64, pub b: f64, pub t: f64, pub y0: f64, pub y1: f64, pub low: bool, pub gaps: Vec<Gap> }
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Plan { pub parts: Vec<Part>, pub posts: Vec<Post>, pub boxes: Vec<BoxPlan>, pub piers: Vec<[f64; 3]>, pub flues: Vec<Flue>, pub pier: f64, pub tube: f64, pub fit: f64, pub cross: f64, pub cross_w: f64 }

/// To a tenth of a millimetre: the design's own numbers without the noise of f32.
fn r(v: f32) -> f64 { (v as f64 * 1e4).round() / 1e4 }
fn r4(v: [f32; 4]) -> [f64; 4] { v.map(r) }
fn name(s: Side) -> String { format!("{s:?}").to_lowercase() }

/// Seen from outside, does a wall run against the world's axis? The north and east walls do.
pub fn mirrored(s: Side) -> bool { matches!(s, Side::North | Side::East) }
/// From the world to a wall's `u` and back (the same both ways): distance from the left end as one stands in front of it.
pub fn along(c: &Container, s: Side, a: f32) -> f32 { let (r0, r1) = c.range(s); if mirrored(s) { r1 - a } else { a - r0 } }
/// A rectangle of the plan (x0 z0 x1 z1) on the roof or the floor, seen from above with the box lying along the sheet: u from the west end and v from the south side, or, for a box that runs north and south, u from the north end and v from the west side.
pub fn flat(c: &Container, q: [f32; 4]) -> [f32; 4] { if c.dir == Dir::X { [q[0] - c.x, c.z1() - q[3], q[2] - c.x, c.z1() - q[1]] } else { [q[1] - c.z, q[0] - c.x, q[3] - c.z, q[2] - c.x] } }
/// The line to cut round a clear hole: room for the tube frame and a gap to weld it, on every side. Close to a post or a rail the cut ends there, and the post or rail is the frame of that side.
fn line(q: [f32; 4], low: bool, k: [f32; 4], l: f32, h: f32) -> [f32; 4] { let e = TUBE + FIT; let near = |v: f32, stop: f32| if v - e < stop && v >= stop - 0.0005 { stop } else { v - e }; [near(q[0], k[0]), if low { k[2] } else { near(q[1], k[2]) }, l - near(l - q[2], k[1]), h - near(h - q[3], k[3])] }
/// A face's cuts from its clear holes: a hole written down for both boxes counts once, and two holes with only a post between them meet in the middle of it.
fn tidy(mut v: Vec<(Cut, [f32; 4])>, k: [f32; 4], l: f32, h: f32) -> Vec<Cut> {
    v.sort_by(|a, b| a.1[0].total_cmp(&b.1[0])); let mut out: Vec<(Cut, [f32; 4], [f32; 4])> = vec![];
    for (c, q) in v { let holds = |a: &[f32; 4], b: &[f32; 4]| a[0] < b[0] + 0.006 && a[1] < b[1] + 0.006 && a[2] > b[2] - 0.006 && a[3] > b[3] - 0.006; if let Some(o) = out.iter_mut().find(|o| holds(&o.1, &q) || holds(&q, &o.1)) { if !holds(&o.1, &q) { let to = o.0.to.take(); *o = (c, q, line(q, false, k, l, h)); if o.0.to.is_none() { o.0.to = to; } } continue; } out.push((c, q, [0.0; 4])); }
    for o in &mut out { o.2 = line(o.1, o.0.low, k, l, h); }
    for i in 0..out.len() { for j in 0..out.len() { let (a, b) = (out[i].1, out[j].1); if i != j && b[0] >= a[2] && out[i].2[2] > out[j].2[0] && a[1] < b[3] && b[1] < a[3] { let m = (a[2] + b[0]) / 2.0; out[i].2[2] = m; out[j].2[0] = m; } } }
    out.into_iter().map(|(mut c, q, e)| { c.clear = r4(q); c.line = r4(e); c }).collect()
}

/// The inside walls, clipped to the finished outside walls as the mesh has them (inside.rs, partitions).
fn parts(d: &Design) -> Vec<Part> {
    let mut own = d.clone(); clip_partitions(&mut own); own.partitions.iter().enumerate().filter_map(|(n, p)| { let c = own.container(&p.c)?; let along = if (p.from[1] - p.to[1]).abs() < 0.01 { Dir::X } else { Dir::Z }; let i = if along == Dir::X { 0 } else { 1 }; let (a, b) = (p.from[i].min(p.to[i]), p.from[i].max(p.to[i])); if b - a < 0.02 { return None; } let top = p.h.map_or(c.ceil(), |h| (c.floor() + h).min(c.ceil()));
        let gaps = p.openings.iter().map(|o| Gap { kind: format!("{:?}", o.kind).to_lowercase(), a: r(o.span[0].min(o.span[1])), b: r(o.span[0].max(o.span[1])), sill: r(o.sill), head: r(o.head), hinge: if o.hinge.as_deref() == Some("b") { 'b' } else { 'a' }, swing: if o.swing.unwrap_or(1) >= 0 { 1 } else { -1 }, style: o.style.clone(), panes: o.panes }).collect();
        Some(Part { n, c: p.c.clone(), along, q: r(p.from[1 - i]), a: r(a), b: r(b), t: r(part_t(p)), y0: r(c.floor()), y1: r(top), low: top < c.ceil() - 0.05, gaps }) }).collect()
}

pub fn plan(d: &Design, lib: &Library) -> Plan {
    let (ws, fs) = (wells(d, lib), flues(d, lib)); let pipe = lib.models.get("flue_1m").map_or(0.154, |m| m.max[0] - m.min[0]); let mut boxes = vec![];
    for (ci, c) in d.containers.iter().enumerate() { if c.link.is_some() { continue; } let mut faces = vec![];
        for s in SIDES { let (r0, r1) = c.range(s); let long = long_side(c, s); let is_doors = c.doors == Some(s); let (bot, top) = if long { RAIL_LONG } else { RAIL_END }; let post = if long { POST_L } else { POST_W }; let nb = neighbours(d, ci, s);
            let keep = if let Some(q) = &c.cell { /* on end: the rails that are its corners now, and the floor built in below; no rail over a storey */ let sole = d.towers[q.tower].stand.unwrap(); let [a, b] = if s == sole { [0.050; 2] } else if s == opposite(sole) { [crate::upright::TOP_RAIL; 2] } else if mirrored(s) == matches!(sole, Side::East | Side::South) { [crate::upright::SOLE_RAIL, crate::upright::TOP_RAIL] } else { [crate::upright::TOP_RAIL, crate::upright::SOLE_RAIL] }; [a, b, 0.152, 0.0] } else if is_doors { [DOOR_POST, DOOR_POST, DOOR_SILL, H - DOOR_HEAD] } else { [post, post, bot, top] }; let mut cuts = vec![];
            for h in holes(d, ci, s) { let (a, b) = (along(c, s, h.a[0]), along(c, s, h.a[1])); let q = [a.min(b), h.y[0] - c.y, a.max(b), h.y[1] - c.y]; let low = h.y[0] < c.floor() + 0.02; let o = &d.openings[h.idx];
                let to = nb.iter().map(|n| (n.0, h.a[1].min(n.2) - h.a[0].max(n.1))).filter(|n| n.1 > 0.02).max_by(|p, q| p.1.total_cmp(&q.1)).map(|n| d.containers[n.0].id.clone());
                cuts.push((Cut { clear: [0.0; 4], line: [0.0; 4], kind: format!("{:?}", o.kind).to_lowercase(), op: h.idx as i32, to, low, in_doors: is_doors }, q)); }
            faces.push(Face { face: name(s), l: r(r1 - r0), h: r(H), keep: r4(keep), doors: is_doors, doors_open: is_doors && c.doors_open, cuts: tidy(cuts, keep, r1 - r0, H), beside: nb.iter().map(|n| { let (a, b) = (along(c, s, n.1), along(c, s, n.2)); Beside { id: d.containers[n.0].id.clone(), u: [r(a.min(b)), r(a.max(b))], gap: r(n.3) } }).collect() }); }
        for roof in [true, false] { let mut cuts = vec![]; let y = if roof { c.y + H } else { c.y };
            for w in ws.iter().filter(|w| ((if roof { w.low } else { w.up }) - c.y).abs() < 0.1) { let q = [w.r[0].max(c.x), w.r[1].max(c.z), w.r[2].min(c.x1()), w.r[3].min(c.z1())]; if q[2] - q[0] < 0.02 || q[3] - q[1] < 0.02 { continue; } let q = flat(c, q); cuts.push((Cut { clear: [0.0; 4], line: [0.0; 4], kind: "stair".into(), op: -1, to: None, low: false, in_doors: false }, q)); }
            for (p, top) in &fs { if p.x < c.x || p.x > c.x1() || p.z < c.z || p.z > c.z1() || p.y > y || *top < y - 0.05 { continue; } let e = pipe / 2.0 + CLEAR; let q = flat(c, [p.x - e, p.z - e, p.x + e, p.z + e]); cuts.push((Cut { clear: [0.0; 4], line: [0.0; 4], kind: "flue".into(), op: -1, to: None, low: false, in_doors: false }, q)); }
            let mut cuts = tidy(cuts, [RAIL_IN; 4], c.len(), c.wid()); if c.cell.is_some() { for q in &mut cuts { if q.kind == "stair" { q.line = q.clear; } } } // a hole left open in a floor that is built there
            faces.push(Face { face: if roof { "roof" } else { "floor" }.into(), l: r(c.len()), h: r(c.wid()), keep: [r(RAIL_IN); 4], doors: false, doors_open: false, cuts, beside: vec![] }); }
        boxes.push(BoxPlan { id: c.id.clone(), size: if c.size == 20 { 20 } else { 40 }, x: r(c.x), y: r(c.y), z: r(c.z), dir: c.dir, l: r(c.len()), w: r(c.wid()), h: r(H), floor: r(FLOOR), ceil: r(CEIL), open_air: c.open_air, inner: r4(c.inner()), members: if c.cell.is_some() { vec![] } else { cross(c.len()).map(r).collect() }, faces, storey: c.cell.as_ref().map(|q| { let t = &d.towers[q.tower]; Storey { of: t.id.clone(), size: t.size, n: q.n + 1, all: q.of, stand: t.stand.unwrap() } }) }); }
    let v = |p: Vec3| [r(p.x), r(p.y), r(p.z)];
    Plan { parts: parts(d), posts: d.decks.iter().enumerate().flat_map(|(i, k)| legs(d, k).into_iter().map(move |(p, _)| Post { p: v(p), top: r(k.y), deck: i })).collect(), boxes, piers: piers(d).into_iter().map(v).collect(), flues: fs.iter().map(|(p, t)| Flue { p: v(*p), top: r(*t) }).collect(), pier: r(PIER), tube: r(TUBE), fit: r(FIT), cross: r(CROSS), cross_w: r(CROSS_W) }
}
pub const CLEAR: f32 = 0.051; // two inches of air round an insulated flue, by the usual listing
