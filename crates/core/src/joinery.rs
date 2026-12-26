//! Windows, sliders, folding and garage doors, entrance doors, inside doors. All built from bars with softened edges; what shows outside is lit by the sky, what shows inside by the room.
use crate::{house::*, mesh::*, spec::*};
use glam::{Mat4, Vec2, Vec3};

/// One glazed or solid unit filling a hole in a wall. Depths are measured inwards from the wall's outside plane.
#[derive(Clone)]
pub struct Unit { pub f: Frame, pub a: [f32; 2], pub y: [f32; 2], pub wall: f32, pub proud: f32, pub room: i32, pub outer: Light, pub kind: OpeningKind, pub style: String, pub panes: Option<u32>, pub bars: u32, pub open: f32, pub entry: bool, pub alone: bool } // alone: in an outside wall (sills, threshold); false in a partition
/// Where the outer half of something gets its light: a chart outside, or another room.
#[derive(Clone, Copy)]
pub struct Light { pub room: i32, pub chart: Option<usize> }
impl Light { pub fn key(&self, set: &str, tint: Option<&str>, cat: &'static str) -> Key { Key { mat: set.into(), tint: tint.map(Into::into), room: self.room, light: if self.room >= 0 { LIGHT_VOLUME } else if self.chart.is_some() { LIGHT_AO } else { LIGHT_ENV }, mover: -1, cat } } }
/// Materials of a unit: outside part, inside part, and which mover they ride on.
#[derive(Clone)]
pub(crate) struct Mats { pub o: Key, pub i: Key, pub chart: Option<usize>, pub split: f32 }
impl Mats { fn on(&self, id: i32) -> Mats { let mut m = self.clone(); m.o.mover = id; m.i.mover = id; m } fn at(&self, split: f32) -> Mats { Mats { split, ..self.clone() } } }

const GLASS_T: f32 = 0.024; // double glazing

impl Gen<'_> {
    /// A bar across the wall's thickness, split where the glass is so that each half gets the right light.
    pub(crate) fn bar(&mut self, m: &Mats, f: &Frame, a: [f32; 2], y: [f32; 2], d: [f32; 2], r: f32) {
        if a[1] - a[0] < 1e-4 || y[1] - y[0] < 1e-4 { return; }
        if d[0] < m.split - 0.002 { let (lo, hi) = f.cuboid(a[0], a[1], y[0], y[1], d[0], d[1].min(m.split)); self.b.block(&m.o, lo, hi, r, m.chart); } if d[1] > m.split + 0.002 { let (lo, hi) = f.cuboid(a[0], a[1], y[0], y[1], d[0].max(m.split), d[1]); self.b.block(&m.i, lo, hi, r, None); }
    }
    /// Four bars round a rectangle; `w` = widths at start, end, bottom, top.
    fn ring(&mut self, m: &Mats, f: &Frame, a: [f32; 2], y: [f32; 2], w: [f32; 4], d: [f32; 2], r: f32) {
        self.bar(m, f, [a[0], a[0] + w[0]], y, d, r); self.bar(m, f, [a[1] - w[1], a[1]], y, d, r); self.bar(m, f, [a[0] + w[0], a[1] - w[1]], [y[0], y[0] + w[2]], d, r); self.bar(m, f, [a[0] + w[0], a[1] - w[1]], [y[1] - w[3], y[1]], d, r);
    }
    /// Glass with its beads; `dm` = depth of the middle of the pane.
    fn pane(&mut self, m: &Mats, f: &Frame, a: [f32; 2], y: [f32; 2], dm: f32, frosted: bool) {
        let g = 0.011; for d in [[dm - GLASS_T / 2.0 - 0.010, dm - GLASS_T / 2.0], [dm + GLASS_T / 2.0, dm + GLASS_T / 2.0 + 0.010]] { let mm = m.at(dm); self.ring(&mm, f, a, y, [g; 4], d, 0.003); }
        let mut k = m.i.clone(); k.mat = if frosted { "glassfrost_window".into() } else { "glass_clear".into() }; k.tint = None; k.cat = "glass"; k.light = if k.room < 0 { LIGHT_ENV } else { LIGHT_VOLUME }; let (lo, hi) = f.cuboid(a[0] + 0.004, a[1] - 0.004, y[0] + 0.004, y[1] - 0.004, dm - 0.003, dm + 0.003); self.b.cuboid(&k, lo, hi, None, None);
        // the black seal round the edge of the double glass
        let seal = |k: &Key| Key { mat: "lib_rubber_black".into(), tint: None, ..k.clone() }; let ms = Mats { o: seal(&m.o), i: seal(&m.i), ..m.at(dm) }; self.ring(&ms, f, [a[0] + g, a[1] - g], [y[0] + g, y[1] - g], [0.004; 4], [dm - 0.010, dm + 0.010], 0.0);
    }
    /// A framed pane with glazing bars (`bars` = columns, rows); `w` = widths at start, end, bottom, top.
    fn sash(&mut self, m: &Mats, f: &Frame, a: [f32; 2], y: [f32; 2], w: [f32; 4], d: [f32; 2], bars: [u32; 2], frosted: bool) {
        let dm = (d[0] + d[1]) / 2.0; let m = m.at(dm); self.ring(&m, f, a, y, w, d, 0.003); let (ia, iy) = ([a[0] + w[0], a[1] - w[1]], [y[0] + w[2], y[1] - w[3]]); self.pane(&m, f, ia, iy, dm, frosted);
        let t = 0.011; for d in [[d[0] + 0.004, dm - 0.013], [dm + 0.013, d[1] - 0.004]] { for j in 1..bars[1] { let h = iy[0] + (iy[1] - iy[0]) * j as f32 / bars[1] as f32; self.bar(&m, f, ia, [h - t, h + t], d, 0.003); } for j in 1..bars[0] { let x = ia[0] + (ia[1] - ia[0]) * j as f32 / bars[0] as f32; self.bar(&m, f, [x - t, x + t], iy, d, 0.003); } }
    }
    fn metal(m: &Mats, set: &str) -> Mats { let mut n = m.clone(); for k in [&mut n.o, &mut n.i] { k.mat = set.into(); k.tint = None; } n }
    /// Lever handle on a rose, both sides of a leaf between depths d0 and d1. `to` = direction the lever points.
    fn lever(&mut self, m: &Mats, f: &Frame, x: f32, y: f32, d: [f32; 2], to: f32) {
        let m = Self::metal(m, "lib_steel_black"); for (s, d, k, c) in [(-1.0f32, d[0], &m.o, m.chart), (1.0, d[1], &m.i, None)] { let p = |o: f32| f.at(x, y, d + s * o); self.b.rod(k, p(0.0), p(0.007), 0.026, 16, true, c); self.b.rod(k, p(0.007), p(0.045), 0.009, 10, false, c); let q = p(0.045); self.b.rod(k, q - f.a * to * 0.009, q + f.a * to * 0.125, 0.0095, 10, true, c); self.b.rod(k, f.at(x, y - 0.075, d), f.at(x, y - 0.075, d + s * 0.006), 0.017, 14, true, c); }
    }
    /// Long pull bar on both sides.
    fn pull(&mut self, m: &Mats, f: &Frame, x: f32, y: [f32; 2], d: [f32; 2]) {
        let m = Self::metal(m, "lib_steel_black"); for (s, d, k, c) in [(-1.0f32, d[0], &m.o, m.chart), (1.0, d[1], &m.i, None)] { self.b.rod(k, f.at(x, y[0], d + s * 0.042), f.at(x, y[1], d + s * 0.042), 0.011, 12, true, c); for h in [y[0] + 0.05, y[1] - 0.05] { self.b.rod(k, f.at(x, h, d), f.at(x, h, d + s * 0.042), 0.007, 8, false, c); } }
    }
    fn hinge(&mut self, k: &Key, f: &Frame, x: f32, y: [f32; 2], d: f32, c: Option<usize>) { let k = Key { mat: "lib_steel_black".into(), tint: None, ..k.clone() }; let n = if y[1] - y[0] > 1.5 { 3 } else { 2 }; for i in 0..n { let h = y[0] + 0.2 + (y[1] - y[0] - 0.4) * i as f32 / (n - 1) as f32; self.b.rod(&k, f.at(x, h - 0.045, d), f.at(x, h + 0.045, d), 0.008, 8, true, c); } }
    fn mover(&mut self, m: Mover) -> i32 { self.b.movers.push(m); self.b.movers.len() as i32 - 1 }
    /// Hinge at `x`; `leaf` = +1 when the leaf runs towards +a from it; opens inwards by `ang`.
    fn swing(&mut self, f: &Frame, x: f32, d: f32, leaf: f32, ang: f32, mid: Vec3, rest: f32) -> i32 { let turn = f.a.cross(Vec3::Y).dot(-f.n).signum(); let p = f.at(x, 0.0, d); self.mover(Mover { kind: "hinge", origin: [p.x, 0.0, p.z], axis: [0.0, 1.0, 0.0], amount: -ang * turn * leaf, rest, center: mid.into(), auto: true }) }
    /// A solid leaf also blocks light while it is shut.
    fn leaf_occ(&mut self, f: &Frame, a: [f32; 2], y: [f32; 2], d: f32, id: i32, al: Vec3) { self.b.occ_quad([f.at(a[0], y[0], d), f.at(a[1], y[0], d), f.at(a[1], y[1], d), f.at(a[0], y[1], d)], al, -2 - id); }

    /// A solid door leaf: plank, flush, steel, half (glazed top) or, as a rule, framed panels.
    fn door_leaf(&mut self, m: &Mats, f: &Frame, a: [f32; 2], y: [f32; 2], d: [f32; 2], style: &str) {
        let m = m.at((d[0] + d[1]) / 2.0); let has = |w: &str| style.contains(w); let w = 0.105; let inn = [d[0] + 0.012, d[1] - 0.012]; let (x0, x1) = (a[0] + w, a[1] - w);
        if has("plank") { let n = ((a[1] - a[0]) / 0.125).round().max(3.0); let w = (a[1] - a[0]) / n; for i in 0..n as usize { let x = a[0] + w * i as f32; for (k, dd, c) in [(&m.o, [d[0], m.split], m.chart), (&m.i, [m.split, d[1]], None)] { let (lo, hi) = f.cuboid(x + 0.0015, x + w - 0.0015, y[0], y[1], dd[0], dd[1]); self.b.block_m(k, &Mat4::IDENTITY, lo, hi, 0.003, Uv { along: Some(1), off: Vec2::new(i as f32 * 0.43, i as f32 * 0.31), row: None }, c, None); } } return; }
        if (has("flush") || has("steel")) && !has("half") { self.bar(&m, f, a, y, d, 0.003); return; } // "half steel": painted, with glass in its upper half
        if has("half") { let mid = y[0] + 0.98; self.ring(&m, f, a, y, [w, w, 0.20, w], d, 0.003); self.bar(&m, f, [x0, x1], [mid, mid + 0.12], d, 0.003); self.bar(&m, f, [x0 - 0.005, x1 + 0.005], [y[0] + 0.195, mid + 0.005], inn, 0.0); let gy = [mid + 0.12, y[1] - w]; self.pane(&m, f, [x0, x1], gy, m.split, false); let x = (x0 + x1) / 2.0; self.bar(&m, f, [x - 0.011, x + 0.011], gy, [d[0] + 0.006, d[1] - 0.006], 0.003); return; }
        let mid = y[0] + 0.92; self.ring(&m, f, a, y, [w, w, 0.19, w], d, 0.003); self.bar(&m, f, [x0, x1], [mid, mid + 0.12], d, 0.003); for yy in [[y[0] + 0.185, mid + 0.005], [mid + 0.115, y[1] - w + 0.005]] { self.bar(&m, f, [x0 - 0.005, x1 + 0.005], yy, inn, 0.0); }
    }

    pub fn unit(&mut self, u: &Unit) {
        if u.style.contains("arched") && matches!(u.kind, OpeningKind::Window | OpeningKind::Glass | OpeningKind::Door) { return self.arched(u); } if u.kind == OpeningKind::Window && u.style.contains("round") { return self.round_window(u); }
        let f = &u.f; let trim = self.trim(); let has = |w: &str| u.style.contains(w); let (set, tint) = if has("timber") { ("lib_oak_light", None) } else { ("lib_paint_satin", Some(trim.as_str())) }; let g = 0.052;
        let inner = Light { room: u.room, chart: None }; let mats = |set: &str, tint: Option<&str>| Mats { o: u.outer.key(set, tint, "window"), i: inner.key(set, tint, "window"), chart: u.outer.chart, split: g }; let m = mats(set, tint); let (a, y) = (u.a, u.y); let w = a[1] - a[0]; let door = matches!(u.kind, OpeningKind::Slider | OpeningKind::Door | OpeningKind::Garage); let mid = f.at((a[0] + a[1]) / 2.0, y[0] + 1.0, g);
        self.panes.push(Pane { a: f.at(a[0], y[0], g).into(), b: f.at(a[1], y[1], g).into(), n: f.n.into(), room: u.room, kind: format!("{:?}", u.kind).to_lowercase(), entry: u.entry, top: None });
        // threshold; or a drip sill outside and a board inside
        if door { let by = if u.room >= 0 { inner.key("lib_paint_matte", Some(&trim), "window") } else { u.outer.key("lib_paint_matte", Some(&trim), "window") }; let alu = Mats { o: by.clone(), i: by, chart: if u.room >= 0 { None } else { u.outer.chart }, split: g }; // in the frame's colour, and lit by the room: as an outside surface it would see the evening sky but none of the lamps, and turn blue
             self.bar(&alu, f, [a[0], a[1]], [y[0] - if u.alone { 0.030 } else { 0.004 }, y[0] + 0.012], [if u.alone { -u.proud - 0.045 } else { 0.0 }, 0.078], 0.003); if u.kind == OpeningKind::Slider { for d in [0.029, 0.071] { self.bar(&alu, f, [a[0] + 0.03, a[1] - 0.03], [y[0] + 0.010, y[0] + 0.019], [d - 0.0015, d + 0.0015], 0.0); } } }
        else if u.alone { let o = u.proud + 0.045; let x = [a[0] - 0.035, a[1] + 0.035]; let k = m.o.clone(); let (p, q) = (y[0] + 0.004, y[0] - 0.010); let top = [f.at(x[0], p, 0.02), f.at(x[1], p, 0.02), f.at(x[1], q, -o), f.at(x[0], q, -o)]; let up = (f.n * 0.2 + Vec3::Y).normalize(); self.b.quad_n(&k, top, [up; 4], [Vec2::ZERO, Vec2::new(w, 0.0), Vec2::new(w, 0.1), Vec2::new(0.0, 0.1)], up, m.chart); let (lo, hi) = f.cuboid(x[0], x[1], y[0] - 0.038, q, -o, -o + 0.004); self.b.block(&k, lo, hi, 0.001, m.chart); for e in [x[0], x[1] - 0.004] { let (lo, hi) = f.cuboid(e, e + 0.004, y[0] - 0.038, q, -o, -u.proud - 0.012); self.b.block(&k, lo, hi, 0.0, m.chart); }
            if u.kind != OpeningKind::Glass && u.room >= 0 { let k = inner.key("lib_oak_light", None, "window"); let (lo, hi) = f.cuboid(a[0] - 0.02, a[1] + 0.02, y[0] - 0.012, y[0] + 0.010, u.wall, u.wall + 0.030); self.b.block(&k, lo, hi, 0.004, None); let (lo, hi) = f.cuboid(a[0], a[1], y[0] - 0.012, y[0] + 0.010, 0.080, u.wall); self.b.block(&k, lo, hi, 0.0, None); } }
        let fd = [0.012, 0.082];
        match u.kind {
            OpeningKind::Window | OpeningKind::Glass | OpeningKind::Open => {
                if has("louvre") { return self.louvre(u, &m); }
                let n = u.panes.unwrap_or((w / if u.kind == OpeningKind::Glass { 1.4 } else { 1.3 }).ceil() as u32).clamp(1, 24); let fw = 0.042; self.ring(&m, f, a, y, [fw; 4], fd, 0.003); let pw = (w - 2.0 * fw) / n as f32; let opens = has("casement") || has("awning"); let frost = has("frosted"); let yy = [y[0] + fw, y[1] - fw];
                for i in 0..n { let q = a[0] + fw + pw * i as f32; let x = [q + if i > 0 { 0.022 } else { 0.0 }, q + pw - if i + 1 < n { 0.022 } else { 0.0 }]; if i > 0 { self.bar(&m, f, [q - 0.022, q + 0.022], yy, fd, 0.003); }
                    // of several lights the outer ones open and the middle ones are fixed
                    if opens && (n < 3 || i == 0 || i == n - 1) { self.sash(&m, f, [x[0] - 0.008, x[1] + 0.008], [yy[0] - 0.008, yy[1] + 0.008], [0.052; 4], [0.026, 0.092], [1, u.bars], frost); if has("awning") { self.latch(&m.i, f, (x[0] + x[1]) / 2.0, yy[0] + 0.018, 0.092, false); } else { let left = i == 0; self.latch(&m.i, f, if left { x[1] - 0.018 } else { x[0] + 0.018 }, (yy[0] + (yy[1] - yy[0]) * 0.42).max(yy[0] + 0.15), 0.092, true); self.hinge(&m.i, f, if left { x[0] - 0.006 } else { x[1] + 0.006 }, yy, 0.094, None); } }
                    else { self.pane(&m, f, x, yy, g, frost); if !has("leaded") { for j in 1..u.bars { let h = yy[0] + (yy[1] - yy[0]) * j as f32 / u.bars as f32; for d in [[0.022, g - 0.013], [g + 0.013, 0.076]] { self.bar(&m, f, x, [h - 0.011, h + 0.011], d, 0.003); } } } }
                    if has("leaded") { let e = if opens && (n < 3 || i == 0 || i == n - 1) { 0.044 } else { 0.0 }; let (x, z) = ([x[0] + e, x[1] - e], [yy[0] + e, yy[1] - e]); self.leaded(&m, f, &[Vec2::new(x[0], z[0]), Vec2::new(x[1], z[0]), Vec2::new(x[1], z[1]), Vec2::new(x[0], z[1])], if e > 0.0 { 0.059 } else { g }, has("stained")); } }
            }
            OpeningKind::Slider if has("bifold") => self.bifold(u, &m),
            OpeningKind::Slider => {
                let n = u.panes.unwrap_or(((w / 1.3).round() as u32).max(2)).clamp(2, 12); let fw = 0.040; self.ring(&m, f, a, y, [fw, fw, 0.0, 0.048], [0.004, 0.094], 0.003); let lap = 0.05; let pw = (w - 2.0 * fw + lap * (n - 1) as f32) / n as f32;
                for i in 0..n { let x0 = a[0] + fw + (pw - lap) * i as f32; let x = [x0, x0 + pw]; let (slide, dir) = if n == 4 { (i == 1 || i == 2, if i == 1 { -1.0 } else { 1.0 }) } else { (i % 2 == 1, -1.0) }; let d = if slide { [0.052, 0.090] } else { [0.010, 0.048] }; let mut mm = m.clone();
                    if slide { let c = f.at((x[0] + x[1]) / 2.0, y[0] + 1.0, g); let id = self.mover(Mover { kind: "slide", origin: [0.0; 3], axis: f.a.into(), amount: dir * (pw - lap - 0.012), rest: u.open, center: c.into(), auto: true }); mm = m.on(id); }
                    self.sash(&mm, f, x, [y[0] + 0.014, y[1] - 0.030], [lap; 4], d, [1, u.bars], false); if slide { self.pull(&mm, f, if dir < 0.0 { x[1] - 0.025 } else { x[0] + 0.025 }, [y[0] + 0.85, y[0] + 1.25], d); } }
            }
            OpeningKind::Garage => self.garage(u, &m),
            OpeningKind::Door => {
                let fw = 0.045; self.ring(&m, f, a, y, [fw, fw, 0.0, fw], fd, 0.003); let (x0, x1) = (a[0] + fw + 0.004, a[1] - fw - 0.004); let glass = has("glass"); let d = [0.040, 0.088]; let yy = [y[0] + 0.016, y[1] - fw - 0.004]; let c = (x0 + x1) / 2.0; let leaves = if w > 1.25 { vec![([x0, c - 0.002], 1.0f32), ([c + 0.002, x1], -1.0)] } else { vec![([x0, x1], 1.0)] };
                let ms = if glass { m.clone() } else if has("steel") || has("flush") { mats("lib_paint_satin", Some(&trim)) } else { mats(if has("walnut") { "lib_walnut" } else { "lib_oak_light" }, None) }; let style = if has("half") || has("panel") || has("flush") || has("steel") { u.style.as_str() } else { "plank" };
                for (x, s) in leaves { let hx = if s > 0.0 { x[0] } else { x[1] }; let id = self.swing(f, hx, d[1], s, 1.5, mid, u.open); let mm = ms.on(id).at(0.064); if glass { self.sash(&mm, f, x, yy, [0.085, 0.085, 0.15, 0.085], d, [1, u.bars], false); } else { self.door_leaf(&mm, f, x, yy, d, style); self.leaf_occ(f, x, yy, 0.06, id, Vec3::new(0.4, 0.28, 0.16)); }
                    self.lever(&mm, f, if s > 0.0 { x[1] - 0.050 } else { x[0] + 0.050 }, y[0] + 1.02, d, -s); self.hinge(&m.i, f, hx, yy, d[1] + 0.004, None); }
            }
        }
    }
    /// Small window handle on the inside.
    fn latch(&mut self, k: &Key, f: &Frame, x: f32, y: f32, d: f32, down: bool) { let k = Key { mat: "lib_steel_black".into(), tint: None, ..k.clone() }; let (lo, hi) = f.cuboid(x - 0.013, x + 0.013, y - 0.032, y + 0.032, d, d + 0.010); self.b.block(&k, lo, hi, 0.003, None); let p = f.at(x, y, d + 0.030); self.b.rod(&k, f.at(x, y, d + 0.008), p, 0.007, 8, false, None); self.b.rod(&k, p, if down { p - Vec3::Y * 0.115 } else { p + f.a * 0.115 }, 0.0075, 8, true, None); }
    /// Frosted glass blades that tilt, for bathrooms.
    fn louvre(&mut self, u: &Unit, m: &Mats) {
        let f = &u.f; let (a, y) = (u.a, u.y); self.ring(m, f, a, y, [0.045, 0.045, 0.03, 0.03], [0.012, 0.088], 0.003); let n = (((y[1] - y[0] - 0.06) / 0.092).round() as i32).max(2); let p = (y[1] - y[0] - 0.06) / n as f32; let kg = Key { mat: "glassfrost_window".into(), tint: None, cat: "glass", light: if m.i.room < 0 { LIGHT_ENV } else { LIGHT_VOLUME }, ..m.i.clone() }; let kc = Self::metal(m, "lib_steel_brushed").i;
        for i in 0..n { let c = f.at((a[0] + a[1]) / 2.0, y[0] + 0.03 + p * (i as f32 + 0.5), 0.050); let (s, co) = 0.42f32.sin_cos(); let up = Vec3::Y * co - f.n * s; let out = f.a.cross(up); let t = |c: Vec3| Mat4::from_cols(f.a.extend(0.0), up.extend(0.0), out.extend(0.0), c.extend(1.0)); let h = Vec3::new((a[1] - a[0]) / 2.0 - 0.052, p * 0.56, 0.003); self.b.block_m(&kg, &t(c), -h, h, 0.001, Uv::default(), None, None); for e in [-1.0f32, 1.0] { let h2 = Vec3::new(0.006, p * 0.5, 0.007); self.b.block_m(&kc, &t(c + f.a * e * (h.x + 0.001)), -h2, h2, 0.001, Uv::default(), None, None); } }
    }
    /// Folding doors: the first leaf is an everyday door and the rest stay shut; with `open` they all stand folded at the far side.
    fn bifold(&mut self, u: &Unit, m: &Mats) {
        let f = &u.f; let (a, y) = (u.a, u.y); let w = a[1] - a[0]; let fw = 0.045; self.ring(m, f, a, y, [fw, fw, 0.0, 0.055], [0.004, 0.090], 0.003); let n = u.panes.unwrap_or(((w / 0.85).round() as u32).max(3)).clamp(2, 10); let pw = (w - 2.0 * fw - 0.008) / n as f32; let yy = [y[0] + 0.016, y[1] - 0.060]; let sw = [0.058, 0.058, 0.09, 0.058];
        if u.open < 0.5 { for i in 0..n { let e = a[0] + fw + 0.004 + pw * i as f32; let x = [e + 0.0015, e + pw - 0.0015]; let d = [0.022, 0.078]; let mut mm = m.clone(); if i == 0 { let mid = f.at((x[0] + x[1]) / 2.0, y[0] + 1.0, 0.05); let id = self.swing(f, x[0], d[1], 1.0, 1.5, mid, 0.0); mm = m.on(id); } self.sash(&mm, f, x, yy, sw, d, [1, u.bars], false); if i == 0 { self.lever(&mm, f, x[1] - 0.030, y[0] + 1.02, d, -1.0); } else if i + 1 < n { if i % 2 == 1 { self.hinge(&m.i, f, x[1], yy, d[1] + 0.003, None); } else { self.hinge(&m.o, f, x[1], yy, d[0] - 0.003, m.chart); } } } return; }
        // stacked: each leaf square to the wall, outside, lit from the outside chart on both faces
        let across = f.n.abs(); for i in 0..n { let c = a[1] - fw - 0.006 - 0.062 * i as f32; let g = Frame { n: f.a, a: across, plane: c, flip: across.cross(Vec3::Y).dot(f.a) < 0.0 }; let p = f.at(0.0, 0.0, 0.05).dot(across); let q = p + f.n.dot(across) * pw; let x = [p.min(q), p.max(q)]; let mm = Mats { i: m.o.clone(), ..m.clone() }; for r in [[x[0], yy[0], x[0] + sw[0], yy[1]], [x[1] - sw[1], yy[0], x[1], yy[1]], [x[0] + sw[0], yy[0], x[1] - sw[1], yy[0] + sw[2]], [x[0] + sw[0], yy[1] - sw[3], x[1] - sw[1], yy[1]]] { let (lo, hi) = g.cuboid(r[0], r[2], r[1], r[3], 0.0, 0.054); self.b.block(&mm.o, lo, hi, 0.003, m.chart); }
            let k = Key { mat: "glass_clear".into(), tint: None, room: -1, light: LIGHT_ENV, mover: -1, cat: "glass" }; let (lo, hi) = g.cuboid(x[0] + sw[0], x[1] - sw[1], yy[0] + sw[2], yy[1] - sw[3], 0.024, 0.030); self.b.cuboid(&k, lo, hi, None, None); }
    }
    /// Sectional door with glazed panels; open, it lies on its tracks under the ceiling.
    fn garage(&mut self, u: &Unit, m: &Mats) {
        let f = &u.f; let (a, y) = (u.a, u.y); let (w, h) = (a[1] - a[0], y[1] - y[0]); let rows = u.bars.max(((h / 0.55).round() as u32).max(3)); let cols = u.panes.unwrap_or(((w / 0.9).round() as u32).max(2)).clamp(1, 12); self.ring(m, f, a, y, [0.03, 0.03, 0.0, 0.03], [0.004, 0.050], 0.003); let steel = Self::metal(m, "lib_steel_galvanized"); let ph = (h - 0.03) / rows as f32; let top = y[1] + 0.03; let cw = (w - 0.06) / cols as f32; let mm = m.at(0.074); let d = [0.054, 0.094];
        for x in [a[0] - 0.015, a[1] - 0.030] { self.bar(&steel, f, [x, x + 0.045], [y[0], top], [0.102, 0.132], 0.002); let (lo, hi) = f.cuboid(x, x + 0.045, top, top + 0.03, 0.102, h + 0.15); self.b.block(&steel.i, lo, hi, 0.002, None); } self.b.rod(&steel.i, f.at(a[0], top + 0.03, 0.16), f.at(a[1], top + 0.03, 0.16), 0.022, 12, true, None);
        for r in 0..rows { if u.open < 0.5 { let e = y[0] + 0.014 + ph * r as f32; let yy = [e, e + ph - 0.004]; let x = [a[0] + 0.03, a[1] - 0.03]; self.bar(&mm, f, x, [yy[0], yy[0] + 0.05], d, 0.003); self.bar(&mm, f, x, [yy[1] - 0.05, yy[1]], d, 0.003); for c in 0..=cols { let q = x[0] + cw * c as f32; self.bar(&mm, f, [(q - 0.03).max(x[0]), (q + 0.03).min(x[1])], [yy[0] + 0.05, yy[1] - 0.05], d, 0.003); if c < cols { self.pane(&mm, f, [(q + 0.03).max(x[0] + 0.03), (q + cw - 0.03).min(x[1] - 0.03)], [yy[0] + 0.05, yy[1] - 0.05], 0.074, false); } } }
            else { let e = 0.18 + ph * r as f32; let dd = [e, e + ph - 0.004]; for q in [[dd[0], dd[0] + 0.05], [dd[1] - 0.05, dd[1]]] { let (lo, hi) = f.cuboid(a[0] + 0.03, a[1] - 0.03, top - 0.01, top + 0.03, q[0], q[1]); self.b.block(&m.i, lo, hi, 0.003, None); } for c in 0..=cols { let x = a[0] + 0.03 + cw * c as f32; let (lo, hi) = f.cuboid((x - 0.03).max(a[0] + 0.03), (x + 0.03).min(a[1] - 0.03), top - 0.01, top + 0.03, dd[0] + 0.05, dd[1] - 0.05); self.b.block(&m.i, lo, hi, 0.003, None); } } }
    }
    /// All units in the outside walls.
    pub fn windows(&mut self) {
        for o in self.d.openings.clone() { if o.kind == OpeningKind::Open { continue; } let Some(ci) = self.d.containers.iter().position(|c| c.id == o.c) else { continue }; let c = self.d.containers[ci].clone(); let f = Frame::of(&c, o.side); let (r0, r1) = c.range(o.side); let a = [o.span[0].min(o.span[1]).max(r0 + 0.02), o.span[0].max(o.span[1]).min(r1 - 0.02)]; let y = [c.floor() + o.sill, (c.floor() + o.head).min(c.ceil())]; if a[1] - a[0] < 0.15 || y[1] - y[0] < 0.15 { continue; }
            if let Some(gap) = joint(self.d, ci, o.side, a) { self.between(&f, a, &o, c.floor(), gap); continue; }
            let at = |d: f32| { let p = f.at((a[0] + a[1]) / 2.0, c.floor() + 1.0, d); self.d.room_at(p.x, p.y, p.z) }; let room = at(c.wall(o.side) + 0.1).map_or(-1, |r| r as i32); let beyond = at(-0.3).filter(|r| !self.d.rooms[*r].outdoor); let outer = Light { room: beyond.map_or(-1, |r| r as i32), chart: if beyond.is_some() { None } else { self.outer.get(&(ci, o.side)).copied() } };
            let recess = if c.doors == Some(o.side) { 0.04 } else { 0.0 }; let f = Frame { plane: f.plane - (f.n.x + f.n.z) * recess, ..f }; let u = Unit { f, a, y, wall: c.wall(o.side) - recess, proud: self.proud(ci, o.side, a) - recess, room, outer, kind: o.kind, style: o.style.clone().unwrap_or_default(), panes: o.panes, bars: o.bars.unwrap_or(1).clamp(1, 12), open: o.open, entry: o.entry, alone: true }; self.unit(&u); if o.canopy { self.canopy(&f, a, y[1], c.y + H - 0.02, u.proud, outer); } }
    }
    /// A door or window in the wall between two containers that touch: an inside door in a deep lining.
    fn between(&mut self, f: &Frame, a: [f32; 2], o: &Opening, fy: f32, gap: f32) {
        let st = o.style.clone().unwrap_or_default(); let kind = match o.kind { OpeningKind::Door if st.contains("barn") => PartKind::Barn, OpeningKind::Door if st.contains("pocket") => PartKind::Pocket, OpeningKind::Door if st.contains("glass") => PartKind::Glass, OpeningKind::Door => PartKind::Door, OpeningKind::Slider => PartKind::Slider, _ => PartKind::Fixed };
        let q = f.plane + (f.n.x + f.n.z) * gap / 2.0; let t = self.d.container(&o.c).map_or(INSET, |c| c.wall(o.side)) + gap / 2.0; let along_x = f.a.x > 0.5; let m = (a[0] + a[1]) / 2.0; let on = |d: f32| { let p = if along_x { Vec3::new(m, fy + 1.0, q + d) } else { Vec3::new(q + d, fy + 1.0, m) }; self.d.room_at(p.x, p.y, p.z).map_or(-1, |r| r as i32) }; let rooms = [on(-t - 0.12), on(t + 0.12)];
        self.part_opening(along_x, q, t, &PartOpening { kind, span: a, sill: o.sill, head: o.head, hinge: o.hinge.clone(), swing: o.swing, style: o.style.clone().filter(|_| kind == PartKind::Door), panes: o.panes, open: o.open, entry: false }, fy, rooms);
    }
    /// A thin steel canopy on two rods.
    fn canopy(&mut self, f: &Frame, a: [f32; 2], head: f32, top: f32, proud: f32, l: Light) {
        let trim = self.trim(); let k = l.key("lib_steel_painted", Some(&trim), "roof"); let x = [a[0] - 0.22, a[1] + 0.22]; let y = head + 0.16; let up = (y + 0.60).min(top) - 0.05; let out = 0.95; let (lo, hi) = f.cuboid(x[0], x[1], y, y + 0.045, -out, -proud - 0.002); self.b.block(&k, lo, hi, 0.004, l.chart); let ks = l.key("lib_cedar_clad", None, "roof"); let (lo, hi) = f.cuboid(x[0] + 0.03, x[1] - 0.03, y - 0.012, y, -out + 0.03, -proud - 0.004); self.b.block(&ks, lo, hi, 0.0, l.chart); self.b.occ_quad([f.at(x[0], y, -proud), f.at(x[1], y, -proud), f.at(x[1], y, -out), f.at(x[0], y, -out)], Vec3::splat(0.25), -1);
        for e in [x[0] + 0.08, x[1] - 0.08] { self.b.rod(&k, f.at(e, y + 0.04, -out + 0.10), f.at(e, up, -proud - 0.004), 0.006, 8, false, l.chart); let (lo, hi) = f.cuboid(e - 0.03, e + 0.03, up - 0.05, up + 0.05, -proud - 0.012, -proud); self.b.block(&k, lo, hi, 0.002, l.chart); }
    }
    /// The lining, leaf and hardware of an opening in a partition with its middle at `q`. Depths run from the low side (-z or -x, 0) to the high side (2t); `rooms` = the rooms on those two sides.
    pub fn part_opening(&mut self, along_x: bool, q: f32, t: f32, o: &PartOpening, fy: f32, rooms: [i32; 2]) {
        let (n, a) = if along_x { (-Vec3::Z, Vec3::X) } else { (-Vec3::X, Vec3::Z) }; let f = Frame { n, a, plane: q - t, flip: a.cross(Vec3::Y).dot(n) < 0.0 }; let s = [o.span[0].min(o.span[1]), o.span[0].max(o.span[1])]; let y = [fy + o.sill, fy + o.head]; let w = s[1] - s[0]; if w < 0.1 || y[1] - y[0] < 0.2 { return; }
        if matches!(o.kind, PartKind::Slider | PartKind::Fixed) { // outside-grade glazing: the porch is outside
            let porch = |r: i32| r < 0 || self.d.rooms.get(r as usize).is_some_and(|r| r.outdoor || r.kind == "porch" || r.kind == "deck"); let turn = porch(rooms[1]) && !porch(rooms[0]); let (f, out, inn) = if turn { (Frame { n: -n, a, plane: q + t, flip: !f.flip }, rooms[1], rooms[0]) } else { (f, rooms[0], rooms[1]) };
            let half = |r: i32| Light { room: r, chart: None }; let m = Mats { o: half(out).key("lib_paint_satin", Some("#ece8e0"), "trim"), i: half(inn).key("lib_paint_satin", Some("#ece8e0"), "trim"), chart: None, split: 0.05 }; for x in [[s[0] - 0.001, s[0] + 0.002], [s[1] - 0.002, s[1] + 0.001]] { self.bar(&m, &f, x, y, [0.0, 2.0 * t], 0.0); } self.bar(&m, &f, [s[0], s[1]], [y[1] - 0.002, y[1] + 0.001], [0.0, 2.0 * t], 0.0); if o.sill > 0.01 { self.bar(&m, &f, [s[0] - 0.015, s[1] + 0.015], [y[0] - 0.012, y[0] + 0.004], [-0.018, 2.0 * t + 0.018], 0.003); }
            return self.unit(&Unit { f, a: s, y, wall: 2.0 * t, proud: 0.0, room: inn, outer: Light { room: out, chart: None }, kind: if o.kind == PartKind::Slider { OpeningKind::Slider } else { OpeningKind::Glass }, style: o.style.clone().unwrap_or_default(), panes: o.panes, bars: 1, open: o.open, entry: o.entry, alone: false }); }
        let paint = Some("#ece8e0"); let half = |r: i32| Light { room: r, chart: None }; let m = Mats { o: half(rooms[0]).key("lib_paint_satin", paint, "trim"), i: half(rooms[1]).key("lib_paint_satin", paint, "trim"), chart: None, split: t }; let l = 0.020; let arch = 0.050; let floor = o.sill < 0.01; let low = if floor { y[0] } else { y[0] - arch };
        // lining and flat architrave
        for x in [[s[0], s[0] + l], [s[1] - l, s[1]]] { self.bar(&m, &f, x, y, [0.0, 2.0 * t], 0.0); } self.bar(&m, &f, [s[0] + l, s[1] - l], [y[1] - l, y[1]], [0.0, 2.0 * t], 0.0); if !floor { self.bar(&m, &f, [s[0] + l, s[1] - l], [y[0], y[0] + l], [0.0, 2.0 * t], 0.0); }
        for d in [[-0.010, 0.001], [2.0 * t - 0.001, 2.0 * t + 0.010]] { let e = 0.008; for x in [[s[0] + e - arch, s[0] + e], [s[1] - e, s[1] - e + arch]] { self.bar(&m, &f, x, [low, y[1] + arch - e], d, 0.003); } self.bar(&m, &f, [s[0] + e, s[1] - e], [y[1] - e, y[1] - e + arch], d, 0.003); if !floor { self.bar(&m, &f, [s[0] + e, s[1] - e], [low, y[0] + e], d, 0.003); } }
        if matches!(o.kind, PartKind::Open | PartKind::Window) { return; }
        let hb = o.hinge.as_deref() == Some("b"); let sw = if o.swing.unwrap_or(1) >= 0 { 1.0f32 } else { -1.0 }; let style = o.style.clone().unwrap_or(if o.kind == PartKind::Barn { "plank" } else { "panel" }.into()); let framed = o.kind == PartKind::Glass; let glass = framed || style.contains("glazed"); let mid: [f32; 3] = f.at((s[0] + s[1]) / 2.0, fy + 1.0, t).into(); let yy = [y[0] + 0.007, y[1] - l - 0.003]; let al = Vec3::splat(0.6); let dir = if hb { 1.0f32 } else { -1.0 };
        let (set, tint) = if framed { ("lib_steel_black", None) } else if style.contains("walnut") { ("lib_walnut", None) } else if style.contains("plank") { ("lib_oak_light", None) } else { ("lib_paint_satin", paint) }; let mats = |id: i32, split: f32| Mats { o: half(rooms[0]).key(set, tint, "door"), i: half(rooms[1]).key(set, tint, "door"), chart: None, split }.on(id);
        let fill = |g: &mut Self, m: &Mats, x: [f32; 2], yy: [f32; 2], d: [f32; 2]| if glass { let w = if framed { 0.040 } else { 0.095 }; g.sash(m, &f, x, yy, [w, w, w * 1.8, w], d, if framed { [1, 4] } else { [2, 1] }, false); } else { g.door_leaf(m, &f, x, yy, d, &style); };
        let slide = |g: &mut Self, amount: f32| g.mover(Mover { kind: "slide", origin: [0.0; 3], axis: a.into(), amount: amount * dir, rest: 0.0, center: mid, auto: true });
        // the floors meet under the leaf or beside it: the strip there is lit from the side that sees it while the door is shut
        if floor { let lit = if o.kind == PartKind::Pocket { rooms } else { [rooms[if sw > 0.0 { 0 } else { 1 }]; 2] }; self.saddle(along_x, q, s, fy, rooms, lit); }
        match o.kind {
            PartKind::Barn => { // hangs on the swing side, on a rail with rollers
                let d = if sw > 0.0 { [2.0 * t + 0.022, 2.0 * t + 0.058] } else { [-0.058, -0.022] }; let c = (d[0] + d[1]) / 2.0; let x = [s[0] - 0.035, s[1] + 0.035]; let yy = [y[0] + 0.012, y[1] + 0.030]; let run = x[1] - x[0] - 0.02; let id = slide(self, run); let mm = mats(id, c); fill(self, &mm, x, yy, d); if !glass { self.leaf_occ(&f, x, yy, c, id, al); }
                let own = if sw > 0.0 { rooms[1] } else { rooms[0] }; let k = half(own).key("lib_steel_black", None, "door"); let km = Key { mover: id, ..k.clone() }; let (face, wall) = if sw > 0.0 { (d[1], 2.0 * t) } else { (d[0], 0.0) }; let r = yy[1] + 0.075; let ends = if hb { [x[0] - 0.03, x[1] + run + 0.03] } else { [x[0] - run - 0.03, x[1] + 0.03] };
                let (lo, hi) = f.cuboid(ends[0], ends[1], r - 0.020, r + 0.020, c - 0.004, c + 0.004); self.b.block(&k, lo, hi, 0.002, None); let mut e = ends[0] + 0.10; while e < ends[1] - 0.05 { self.b.rod(&k, f.at(e, r, wall), f.at(e, r, c), 0.010, 10, false, None); e += 0.40; } for e in ends { let (lo, hi) = f.cuboid(e - 0.012, e + 0.012, r - 0.03, r + 0.045, c - 0.02, c + 0.02); self.b.block(&k, lo, hi, 0.004, None); }
                for e in [x[0] + 0.12, x[1] - 0.12] { let g = face + sw * 0.006; let (lo, hi) = f.cuboid(e - 0.020, e + 0.020, yy[1] - 0.20, r + 0.070, face.min(g), face.max(g)); self.b.block(&km, lo, hi, 0.001, None); let h = r + 0.055; self.b.rod(&km, f.at(e, h, c - 0.012), f.at(e, h, c + 0.012), 0.036, 18, true, None); self.b.rod(&km, f.at(e, h, c), f.at(e, h, face + sw * 0.012), 0.008, 8, true, None); }
                self.pull(&mm, &f, if hb { x[0] + 0.055 } else { x[1] - 0.055 }, [y[0] + 0.85, y[0] + 1.25], if sw > 0.0 { [d[0] + 0.03, d[1]] } else { [d[0], d[1] - 0.03] }); }
            PartKind::Pocket => { let d = [t - 0.018, t + 0.018]; let id = slide(self, w - 0.07); let mm = mats(id, t); let x = [s[0] + 0.001, s[1] - 0.001]; fill(self, &mm, x, yy, d); if !glass { self.leaf_occ(&f, x, yy, t, id, al); } let hx = if hb { x[0] + 0.065 } else { x[1] - 0.065 }; let k = Self::metal(&mm, "lib_steel_black"); self.bar(&k, &f, [hx - 0.018, hx + 0.018], [y[0] + 0.95, y[0] + 1.09], [d[0] - 0.002, d[1] + 0.002], 0.001);
                for d in [[0.0, t - 0.021], [t + 0.021, 2.0 * t]] { for e in [[s[0] + l, s[0] + l + 0.010], [s[1] - l - 0.010, s[1] - l]] { self.bar(&m, &f, e, yy, d, 0.002); } } } // stops that hide the slot
            _ => { let d = if sw > 0.0 { [2.0 * t - 0.040, 2.0 * t - 0.002] } else { [0.002, 0.040] }; let edge = if sw > 0.0 { d[1] } else { d[0] }; let x = [s[0] + l + 0.003, s[1] - l - 0.003]; let hx = if hb { x[1] } else { x[0] }; let turn = a.cross(Vec3::Y).dot(-n).signum(); let p = f.at(hx, 0.0, edge); let id = self.mover(Mover { kind: "hinge", origin: [p.x, 0.0, p.z], axis: [0.0, 1.0, 0.0], amount: 1.45 * sw * dir * turn, rest: 0.0, center: mid, auto: true }); let mm = mats(id, (d[0] + d[1]) / 2.0); fill(self, &mm, x, yy, d); if !glass { self.leaf_occ(&f, x, yy, mm.split, id, al); }
                self.lever(&mm, &f, if hb { x[0] + 0.055 } else { x[1] - 0.055 }, y[0] + 1.02, d, dir); let side = if sw > 0.0 { m.i.clone() } else { m.o.clone() }; self.hinge(&side, &f, hx, yy, edge + sw * 0.004, None); let stop = if sw > 0.0 { [d[0] - 0.014, d[0] - 0.002] } else { [d[1] + 0.002, d[1] + 0.014] }; for e in [[s[0] + l, s[0] + l + 0.012], [s[1] - l - 0.012, s[1] - l]] { self.bar(&m, &f, e, yy, stop, 0.002); } self.bar(&m, &f, [s[0] + l, s[1] - l], [y[1] - l - 0.012, y[1] - l], stop, 0.002); }
        }
    }
}
