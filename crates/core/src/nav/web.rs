//! What the browser sees: `Planner` (in a worker) and `Walker` (main thread). Poses are [x, y, z, yaw, pitch, fov].
use super::{path::{Ground, Move, Pose}, solid::*, tour::{Nav, Tour}};
use crate::{gi::Proxy, house, spec::Design};
use glam::Vec3;
use serde_json::json;
use std::collections::HashMap;
use wasm_bindgen::prelude::*;

fn pose(v: &[f32]) -> Pose { Pose { p: Vec3::new(v[0], v[1], v[2]), yaw: v[3], pitch: v[4], fov: v[5] } }
fn flat(p: &Pose) -> Vec<f32> { vec![p.p.x, p.p.y, p.p.z, p.yaw, p.pitch, p.fov] }
fn keys(m: &Move) -> Vec<f32> { m.k.iter().flatten().copied().collect() }

#[wasm_bindgen]
pub struct Planner { house: Option<house::House>, treads: Treads, proxies: HashMap<String, Proxy>, nav: Option<Nav>, tour: Tour }
#[wasm_bindgen]
impl Planner {
    #[wasm_bindgen(constructor)]
    pub fn new(design: &str, sets: &str, models: &str) -> Result<Planner, JsError> { let d = Design::parse(design).map_err(|e| JsError::new(&e))?; let lib = house::Library::parse(sets, models).map_err(|e| JsError::new(&e))?; Ok(Planner { house: Some(house::build(&d, &lib)), treads: treads(models), proxies: HashMap::new(), nav: None, tour: Tour::default() }) }
    pub fn add_proxy(&mut self, name: &str, bytes: &[u8]) { if let Some(p) = Proxy::parse(bytes) { self.proxies.insert(name.into(), p); } }
    /// Work out what is solid and where one can walk. Call once, after the proxies.
    pub fn build(&mut self) { if let Some(h) = self.house.take() { let (t, k, o) = collect(&h, &self.proxies, &self.treads); self.proxies.clear(); self.nav = Some(Nav::new(h, Solid::new(t, k, o))); } }
    /// The land: heights of ground or water on an n x n grid over -half..half, and what stands on it (x, z, radius, height each).
    pub fn land(&mut self, half: f32, heights: &[f32], things: &[f32]) { if let Some(n) = &mut self.nav { let k = (heights.len() as f32).sqrt() as usize; n.g = Ground { half, n: k, h: heights.to_vec() }; n.s.posts = posts(things); } }
    /// Triangles (9 numbers each) and their kinds, for `Walker`.
    pub fn solid(&self) -> Vec<f32> { self.nav.as_ref().map_or(vec![], |n| n.s.tris.iter().flatten().flat_map(|p| p.to_array()).collect()) }
    pub fn kinds(&self) -> Vec<u8> { self.nav.as_ref().map_or(vec![], |n| n.s.kind.clone()) }
    /// Hinged doors as JSON: mover, hinge, free edge when shut, turn.
    pub fn leaves(&self) -> String { self.nav.as_ref().map_or("[]".into(), |n| json!(n.leaves.iter().map(|l| json!({"mover": l.mover, "hinge": l.hinge.to_array(), "edge": l.edge.to_array(), "turn": l.turn, "free": l.free})).collect::<Vec<_>>()).to_string()) }
    /// Where the tour starts and ends: eye, look, field of view (upright, for a 16:10 picture).
    pub fn hero(&mut self, v: &[f32]) { if let Some(n) = &mut self.nav { n.view = (v.len() == 7).then(|| (Vec3::from_slice(v), Vec3::from_slice(&v[3..]), v[6])); } }
    /// Plan the tour; returns the control values (7 per step: pose and how far indoors), 0.1 s apart. See `Move`.
    pub fn tour(&mut self) -> Vec<f32> { if let Some(n) = &self.nav { self.tour = n.tour(); } keys(&self.tour.mv) }
    /// Only for tests: a crash like the ones that must not happen. It leaves this wasm instance unusable, as they do.
    pub fn crash(&mut self) { panic!("a crash on request"); }
    pub fn tour_info(&self) -> String { json!({"stops": self.tour.stops.iter().map(|s| json!({"label": s.label, "room": s.room, "time": s.time, "from": s.from, "again": s.again})).collect::<Vec<_>>(), "doors": self.tour.doors, "notes": self.tour.notes, "clear": self.tour.clear}).to_string() }
    /// A trip from one pose to another through doors and round the house.
    pub fn route(&self, from: &[f32], to: &[f32], hurry: f32) -> Vec<f32> { self.nav.as_ref().map_or(vec![], |n| keys(&n.route(pose(from), pose(to), hurry))) }
    pub fn room(&self, id: &str) -> Vec<f32> { self.nav.as_ref().and_then(|n| n.room_pose(id)).map_or(vec![], |p| flat(&p)) }
    /// The nearest place to stand near a point on the floor, as an eye position; empty when there is none.
    pub fn stand(&self, x: f32, y: f32, z: f32, reach: f32) -> Vec<f32> { self.nav.as_ref().and_then(|n| n.m.find(Vec3::new(x, y, z), reach, 0.3).map(|i| n.m.at(i) + Vec3::Y * EYE)).map_or(vec![], |p| p.to_array().to_vec()) }
}

#[wasm_bindgen]
pub struct Walker { s: Solid }
#[wasm_bindgen]
impl Walker {
    #[wasm_bindgen(constructor)]
    pub fn new(tris: &[f32], kinds: &[u8]) -> Walker { let t: Vec<[Vec3; 3]> = tris.chunks_exact(9).map(|c| [Vec3::new(c[0], c[1], c[2]), Vec3::new(c[3], c[4], c[5]), Vec3::new(c[6], c[7], c[8])]).collect(); let n = t.len(); Walker { s: Solid::new(t, kinds.to_vec(), vec![-1; n]) } }
    pub fn things(&mut self, v: &[f32]) { self.s.posts = posts(v); }
    /// Move a person standing at (x, y, z) sideways by (dx, dz), sliding along walls and up steps. Returns [x, y, z, floor under them], looking down as far as `drop`.
    pub fn walk(&self, x: f32, y: f32, z: f32, dx: f32, dz: f32, ground: f32, drop: f32) -> Vec<f32> { let mut p = Vec3::new(x, y, z); let f = self.s.walk(&mut p, dx, dz, ground, drop); vec![p.x, p.y, p.z, f] }
    /// Push a ball out of whatever it overlaps.
    pub fn push(&self, x: f32, y: f32, z: f32, r: f32) -> Vec<f32> { let mut p = Vec3::new(x, y, z); self.s.push(&mut p, r); p.to_array().to_vec() }
    /// Distance to the nearest surface, at most r.
    pub fn near(&self, x: f32, y: f32, z: f32, r: f32) -> f32 { self.s.near(Vec3::new(x, y, z), r, true).map_or(r, |n| n.0) }
    /// Distance along a line of sight (through glass), at most `far`.
    pub fn look(&self, x: f32, y: f32, z: f32, dx: f32, dy: f32, dz: f32, far: f32) -> f32 { self.s.look(Vec3::new(x, y, z), Vec3::new(dx, dy, dz), far).t }
    /// Height of the highest floor at (x, z) between lo and hi; NaN when there is none.
    pub fn floor(&self, x: f32, z: f32, lo: f32, hi: f32) -> f32 { self.s.floor(x, z, lo, hi).unwrap_or(f32::NAN) }
}
