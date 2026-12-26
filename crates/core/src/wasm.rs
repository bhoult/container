//! What the browser sees.
use crate::{gi, house, mesh, spec::Design};
use glam::Vec3;
use serde_json::json;
use std::collections::HashMap;
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct Home { h: house::House, proxies: HashMap<String, gi::Proxy>, light: Option<gi::Relight>, out: Vec<f32>, idx: Vec<u32>, info: String }
#[wasm_bindgen]
impl Home {
    /// Build a home from its design file and the asset indexes. Throws a readable message if the design is malformed.
    #[wasm_bindgen(constructor)]
    pub fn new(design: &str, sets: &str, models: &str) -> Result<Home, JsError> {
        let d = Design::parse(design).map_err(|e| JsError::new(&e))?; let lib = house::Library::parse(sets, models).map_err(|e| JsError::new(&e))?; let h = house::build(&d, &lib); let (mut out, mut idx, mut parts) = (vec![], vec![], vec![]);
        for (k, b) in &h.b.parts { parts.push(json!({"mat": k.mat, "tint": k.tint, "room": k.room, "light": k.light, "mover": k.mover, "cat": k.cat, "v": out.len() / 10, "nv": b.pos.len() / 3, "i": idx.len(), "ni": b.idx.len()})); for i in 0..b.pos.len() / 3 { out.extend_from_slice(&b.pos[i * 3..i * 3 + 3]); out.extend_from_slice(&b.nrm[i * 3..i * 3 + 3]); out.extend_from_slice(&b.uv[i * 2..i * 2 + 2]); out.extend_from_slice(&b.uv2[i * 2..i * 2 + 2]); } idx.extend_from_slice(&b.idx); }
        let g = &h.b.charts[h.ground]; let info = json!({"parts": parts, "atlas": [h.atlas.0, h.atlas.1], "rooms": h.rooms, "views": gi::groups(&h).1, "items": h.items, "lamps": h.lamps, "movers": h.b.movers, "panes": h.panes, "lo": h.lo.to_array(), "hi": h.hi.to_array(), "ground": {"rect": [g.o.x, g.o.z - g.h, g.o.x + g.w, g.o.z], "atlas": [g.ax, g.ay, g.tw, g.th]}}).to_string(); Ok(Home { h, proxies: HashMap::new(), light: None, out, idx, info })
    }
    /// JSON: parts, rooms, items, lamps, movers, panes, bounds. See src/house/types.ts.
    pub fn info(&self) -> String { self.info.clone() }
    /// Vertices, 10 floats each: position, normal, uv in metres, lightmap uv.
    pub fn vertices(&self) -> Vec<f32> { self.out.clone() }
    pub fn indices(&self) -> Vec<u32> { self.idx.clone() }
    pub fn add_proxy(&mut self, name: &str, bytes: &[u8]) -> bool { match gi::Proxy::parse(bytes) { Some(p) => { self.proxies.insert(name.into(), p); true } None => false } }
    /// Get ready to light the home: `baked` is the unpacked light file.
    pub fn load_light(&mut self, baked: &[u8]) -> Result<(), JsError> { let b = gi::load(&self.h, baked).map_err(|e| JsError::new(&e))?; let s = gi::Scene::new(&self.h, &self.proxies); self.light = Some(gi::Relight::new(&self.h, s, b)); Ok(()) }
    /// `s`: six sky radiances (18 floats: zenith, north, east, south, west, ground), direction to the sun (3), sun irradiance (3), lamps, fire, and 1 if dark rooms may light their own lamps.
    pub fn relight(&mut self, s: &[f32]) -> bool { let v = |i: usize| Vec3::new(s[i], s[i + 1], s[i + 2]); let sky = gi::Sky { c: std::array::from_fn(|i| v(i * 3)), sun_dir: v(18).normalize_or(Vec3::Y), sun: v(21), lamps: s[24], fire: s[25], auto: s.get(26).is_some_and(|v| *v > 0.5) }; match &mut self.light { Some(l) => { l.solve(&self.h, &sky); true } None => false } }
    /// Go on with the finer links for about `rays` rays; true when they are complete and `relight` will use them.
    pub fn refine(&mut self, rays: usize) -> bool { self.light.as_mut().is_none_or(|l| l.refine(&self.h, rays)) }
    pub fn map(&self) -> Vec<u16> { self.light.as_ref().map_or(vec![], |l| l.map.clone()) }
    pub fn fire_map(&self) -> Vec<u16> { self.light.as_ref().map_or(vec![], |l| l.fire_map.clone()) }
    /// Per room: how bright its lamps are (0 to 1, more at dusk), then its fire, then how much daylight there is (mean irradiance).
    pub fn rooms(&self) -> Vec<f32> { self.light.as_ref().map_or(vec![], |l| l.room_lamps.iter().chain(&l.room_fire).chain(&l.room_day).copied().collect()) }
    /// Light volumes of all rooms in a row: 12 half floats per probe (r, g, b, each with 4 SH terms).
    pub fn volumes(&self) -> Vec<u16> { self.light.as_ref().map_or(vec![], |l| l.vol.clone()) }
}
/// JSON for the building plans: every cut, pier and flue of a design (plan.rs). Cheap: nothing is built.
#[wasm_bindgen]
pub fn plan(design: &str, models: &str) -> Result<String, JsError> { let d = Design::parse(design).map_err(|e| JsError::new(&e))?; let lib = house::Library::parse("{}", models).map_err(|e| JsError::new(&e))?; Ok(json!(crate::plan::plan(&d, &lib)).to_string()) }
#[wasm_bindgen]
pub fn light_modes() -> Vec<u8> { vec![mesh::LIGHT_MAP, mesh::LIGHT_AO, mesh::LIGHT_VOLUME, mesh::LIGHT_ENV] }
