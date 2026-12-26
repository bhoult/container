//! The steel box: corner posts, rails with fork pockets, corrugated sheet, tube frames round cut openings, roof, floor members, cladding, skirts; and the slim frame of glazed links.
use crate::{house::*, mesh::*, spec::*};
use glam::{Vec2, Vec3};
use std::f32::consts::FRAC_PI_2;

pub const POST_L: f32 = 0.17; // corner post along the length
pub const POST_W: f32 = 0.12; // and across the width
pub const RAIL_LONG: (f32, f32) = (0.155, 0.066); // of a long side: top edge of the bottom rail over the underside, depth of the top rail
pub const RAIL_END: (f32, f32) = (0.150, 0.110); // the same of an end
pub const RAIL_IN: f32 = 0.064; // how far the rails reach in from the outside
pub const CROSS: f32 = 0.305; // pitch of the floor's cross members
pub const CROSS_W: f32 = 0.045; // width of their flanges
/// Where the cross members of a floor `l` long begin, from the box's west or north end.
pub fn cross(l: f32) -> impl Iterator<Item = f32> { let n = ((l - 0.4) / CROSS).round() as i32; (0..=n).map(move |i| 0.2 + (l - 0.4) * i as f32 / n as f32) }
/// The frame that holds the cargo doors: its posts, sill and head, as the wall set into it leaves them.
pub const DOOR_POST: f32 = 0.05;
pub const DOOR_SILL: f32 = 0.14;
pub const DOOR_HEAD: f32 = 2.755;
const DOOR_END: f32 = 0.178; // depth of the end frame that comes with the cargo door models
pub const TUBE: f32 = 0.05; // face width of the steel tube welded round an opening
pub const CLAD: f32 = 0.045; // battens and boards in front of the steel

/// Rows of a board texture that show one whole plank each: (centre, half width) in metres, for board `j`. None for textures without planks.
pub fn plank(set: &str, j: usize) -> Option<(f32, f32)> {
    match set {
        "cedar_clad" | "wood_black" => Some(((j % 16) as f32 * 0.128 + 0.064, 0.060)), "shiplap" => Some(((j % 8) as f32 * 0.144 + 0.072, 0.0700)), "pine_boards" => Some(((j % 13) as f32 * 0.14538 + 0.0727, 0.0690)),
        "wood_deck" => { const G: [f32; 16] = [0.0, 0.074, 0.141, 0.203, 0.275, 0.344, 0.412, 0.48, 0.531, 0.6, 0.667, 0.735, 0.797, 0.87, 0.931, 1.0]; let j = j % 15; Some((G[j] + G[j + 1], (G[j + 1] - G[j]) - 0.022)) } // half width: the gaps are about 2 cm
        _ => None,
    }
}
/// Wavy sheet: points (along, depth, normal along) of a trapezoid profile with rounded bends between a0 and a1. `prof` = outer flat, slope, inner flat, slope.
pub fn wave(a0: f32, a1: f32, pitch: f32, prof: [f32; 4], depth: f32, bend: f32) -> Vec<(f32, f32, Vec2)> {
    let n = ((a1 - a0) / pitch).floor(); let mut x = a0 + ((a1 - a0) - n * pitch) / 2.0; let mut k = vec![(a0, 0.0)];
    for _ in 0..n as i32 { let mut t = x + prof[0] / 2.0; k.push((t, 0.0)); t += prof[1]; k.push((t, depth)); t += prof[2]; k.push((t, depth)); t += prof[3]; k.push((t, 0.0)); x += pitch; } k.push((a1, 0.0));
    let nrm = |p: (f32, f32), q: (f32, f32)| Vec2::new(q.1 - p.1, q.0 - p.0).normalize_or(Vec2::Y); // (along, outwards): the sheet's normal in the plane of the profile
    let mut out = vec![(k[0].0, k[0].1, nrm(k[0], k[1]))];
    for w in k.windows(3) { let (n0, n1) = (nrm(w[0], w[1]), nrm(w[1], w[2])); let cut = |p: (f32, f32), q: (f32, f32)| { let d = Vec2::new(q.0 - p.0, q.1 - p.1); let l = d.length(); let d = d * (bend.min(l * 0.4) / l.max(1e-6)); (p.0 + d.x, p.1 + d.y) }; let (a, b) = (cut(w[1], w[0]), cut(w[1], w[2])); out.push((a.0, a.1, n0)); out.push((b.0, b.1, n1)); }
    let m = k.len(); out.push((k[m - 1].0, k[m - 1].1, nrm(k[m - 2], k[m - 1]))); out
}
/// How open each point of a profile lies to the sky, 1 on the crests, less on the slopes and in the grooves: the share of light from all sides that the sheet itself does not keep away, counted twice, because the
/// dust of years sits in the grooves too. `sg` = -1 for the sheet seen from behind.
pub fn open(pts: &[(f32, f32, Vec2)], sg: f32) -> Vec<f32> {
    pts.iter().enumerate().map(|(i, &(x, d, n))| { let t = (n.x * sg).atan2(n.y); let (mut a, mut b) = (t - FRAC_PI_2, t + FRAC_PI_2);
        for &(x1, d1, _) in &pts[i.saturating_sub(12)..(i + 13).min(pts.len())] { let dx = x1 - x; if dx.abs() < 1e-5 { continue; } let e = dx.atan2((d - d1) * sg); if dx > 0.0 { b = b.min(e); } else { a = a.max(e); } }
        (((b - t).sin() - (a - t).sin()) / 2.0).powi(2).clamp(0.5, 1.0) }).collect()
}
/// Where the outer faces of a side wall's corrugation have their middle.
pub fn crests(r0: f32, r1: f32) -> Vec<f32> { let (a0, a1) = (r0 + POST_L, r1 - POST_L); let n = ((a1 - a0) / 0.278).floor(); let s = a0 + ((a1 - a0) - n * 0.278) / 2.0; (0..=n as i32).map(|i| s + i as f32 * 0.278).collect() }
pub fn long_side(c: &Container, s: Side) -> bool { matches!((c.dir, s), (Dir::X, Side::North | Side::South) | (Dir::Z, Side::East | Side::West)) }

impl Gen<'_> {
    pub fn paint(&self, c: &Container) -> String { c.color.clone().unwrap_or(self.d.palette.shell.clone()) }
    /// How far the outside face of a wall stands in front of the steel at an opening: cladding, or nothing.
    pub fn proud(&self, ci: usize, s: Side, a: [f32; 2]) -> f32 { if self.d.containers[ci].clad.iter().any(|k| k.side == s && k.span.is_none_or(|q| q[0].min(q[1]) < a[1] && q[0].max(q[1]) > a[0])) { CLAD } else { 0.0 } }
    pub fn shell(&mut self, ci: usize) {
        let c = self.d.containers[ci].clone(); if c.link.is_some() { return self.link(ci); } if c.cell.is_some() { return self.upright(ci); }
        let steel = Finish { set: "steel_painted".into(), tint: Some(self.paint(&c)) }; let al = self.lib.albedo(&steel); let k = self.key(&steel, -1, LIGHT_AO, "shell"); let (y0, y1) = (c.y, c.y + H);
        for s in SIDES {
            let f = Frame::of(&c, s); let (r0, r1) = c.range(s); let hs = holes(self.d, ci, s); let long = long_side(&c, s); let is_doors = c.doors == Some(s); let nb: Vec<_> = neighbours(self.d, ci, s).into_iter().filter(|n| c.open_air || !self.d.containers[n.0].open_air).collect(); // a wall towards an open-air box stays visible
            let hidden: Vec<[f32; 4]> = nb.iter().map(|n| [n.1, y0 - 1.0, n.2, y1 + 1.0]).collect(); let hid: Vec<[f32; 2]> = nb.iter().map(|n| [n.1, n.2]).collect(); let mut hr: Vec<[f32; 4]> = hs.iter().map(|h| [h.a[0], h.y[0], h.a[1], h.y[1]]).collect(); hr.extend(&hidden);
            // the chart: one flat rectangle for the whole side, which everything on it borrows its light from
            let mut ch = f.chart(r0, r1, y0, y1, 0.0, true, -1, 0.12); for r in cut([r0, y0, r1, y1], &hr) { let q = cell(&ch, &f, r[0], r[2], r[1], r[3]); ch.cells.push(q); } if ch.cells.is_empty() { continue; } ch.albedo = al; let id = self.b.charts.len(); self.b.charts.push(ch.clone()); self.outer.insert((ci, s), id);
            for q in ch.cells.clone() { self.b.occ_quad([ch.at(q[0], q[1]), ch.at(q[2], q[1]), ch.at(q[2], q[3]), ch.at(q[0], q[3])], al, id as i32); }
            for h in &hs { if !hid.iter().any(|q| h.a[0] < q[1] - 0.02 && h.a[1] > q[0] + 0.02) { let q = cell(&ch, &f, h.a[0], h.a[1], h.y[0], h.y[1]); self.b.charts[id].cells.push(q); } } // doors and frames in the holes get light of their own
            self.flash(&c, &f, &nb, &k, id);
            // the end of the box next to a door frame starts behind it
            let ends = if long { let (a, b) = if c.dir == Dir::X { (Side::West, Side::East) } else { (Side::North, Side::South) }; [if c.doors == Some(a) { DOOR_END } else { POST_L }, if c.doors == Some(b) { DOOR_END } else { POST_L }] } else { [POST_W; 2] }; let (a0, a1) = (r0 + ends[0], r1 - ends[1]);
            if is_doors { if c.doors_open { self.infill(&c, &f, s, &hs, [r0 + DOOR_POST, r1 - DOOR_POST], &k, id); } continue; }
            let bar = |g: &mut Self, a: [f32; 2], h: [f32; 2], d: [f32; 2], gaps: &[[f32; 2]]| for r in cut1(a, gaps) { let (lo, hi) = f.cuboid(r[0], r[1], h[0], h[1], d[0], d[1]); g.b.block(&k, lo, hi, 0.006, Some(id)); };
            let (bot, top) = if long { RAIL_LONG } else { RAIL_END }; bar(self, [a0, a1], [y1 - top, y1 - 0.006], [0.004, RAIL_IN], &hid);
            // bottom rail; 20 ft boxes have pockets for a fork-lift
            let mut gaps = hid.clone(); let mid = (r0 + r1) / 2.0; let forks: Vec<[f32; 2]> = if long && c.size == 20 { [-1.03f32, 1.03].iter().map(|o| [mid + o - 0.18, mid + o + 0.18]).collect() } else { vec![] }; let forks: Vec<[f32; 2]> = forks.into_iter().filter(|p| !hid.iter().any(|h| p[0] < h[1] && p[1] > h[0])).filter(|p| { let (lo, hi) = f.cuboid(p[0], p[1], 0.0, 0.0, 0.0, 0.32); !self.wells.iter().any(|w| (w.up - c.y).abs() < 0.1 && lo.x < w.r[2] && hi.x > w.r[0] && lo.z < w.r[3] && hi.z > w.r[1]) }).collect(); gaps.extend(&forks); bar(self, [a0, a1], [y0 + 0.012, y0 + bot], [0.004, RAIL_IN], &gaps);
            for p in &forks { bar(self, *p, [y0 + 0.012, y0 + 0.024], [0.004, 0.3], &[]); bar(self, *p, [y0 + 0.139, y0 + bot], [0.004, 0.3], &[]); let dark = self.mat("lib_steel_black", None, -1, LIGHT_AO, "shell"); let (lo, hi) = f.cuboid(p[0], p[1], y0 + 0.024, y0 + 0.139, 0.29, 0.30); self.b.block(&dark, lo, hi, 0.0, Some(id)); for (x0, x1) in [(p[0] - 0.006, p[0]), (p[1], p[1] + 0.006)] { let (lo, hi) = f.cuboid(x0, x1, y0 + 0.024, y0 + 0.139, 0.02, 0.29); self.b.block(&k, lo, hi, 0.0, Some(id)); } }
            // tube frames round the cuts, with a weld where they meet the sheet
            let out = |a: [f32; 2]| self.proud(ci, s, a); let tubes: Vec<([f32; 4], f32)> = hs.iter().filter(|h| !hid.iter().any(|q| h.a[0] < q[1] - 0.02 && h.a[1] > q[0] + 0.02)).map(|h| ([h.a[0], h.y[0], h.a[1], h.y[1]], out(h.a))).collect();
            let floor = c.floor(); for (h, o) in &tubes { self.tube(&f, *h, -o - 0.012, &k, id, h[1] < floor + 0.02); }
            // corrugated sheet, unless boards hide all of it
            if c.clad.iter().any(|cl| cl.side == s && cl.span.is_none()) { continue; }
            hr.extend(c.clad.iter().filter(|cl| cl.side == s).filter_map(|cl| cl.span).map(|q| [q[0].min(q[1]) + 0.01, y0 - 1.0, q[0].max(q[1]) - 0.01, y1 + 1.0]));
            let pts = if long { wave(a0, a1, 0.278, [0.072, 0.068, 0.070, 0.068], 0.036, 0.007) } else { wave(a0, a1, 0.250, [0.110, 0.018, 0.104, 0.018], 0.045, 0.006) }; self.sheet(&f, &k, id, &pts, [y0 + bot - 0.01, y1 - top + 0.01], 0.010, &hr, true);
            if c.open_air && !c.store { self.bare_wall(&f, &k, &pts, [r0, r1], [c.floor(), y1 - 0.06], &hr, al); }
        }
        // corner posts, except where the door frame brings its own
        for (ei, end) in (if c.dir == Dir::X { [Side::West, Side::East] } else { [Side::North, Side::South] }).into_iter().enumerate() { if c.doors == Some(end) { continue; }
            for (si, side) in (if c.dir == Dir::X { [Side::North, Side::South] } else { [Side::West, Side::East] }).into_iter().enumerate() { let Some(&id) = self.outer.get(&(ci, end)).or(self.outer.get(&(ci, side))) else { continue }; let l = if ei == 0 { [0.004, POST_L] } else { [c.len() - POST_L, c.len() - 0.004] }; let w = if si == 0 { [0.004, POST_W] } else { [W - POST_W, W - 0.004] };
                let thin = |r: [f32; 2], low: bool| if c.open_air { r } else if low { [r[0], r[0] + INSET - 0.010] } else { [r[1] - INSET + 0.010, r[1]] };
                for (l, w) in if c.open_air { vec![(l, w)] } else { vec![(l, thin(w, si == 0)), (thin(l, ei == 0), w)] } { let (lo, hi) = if c.dir == Dir::X { (Vec3::new(c.x + l[0], y0 + 0.116, c.z + w[0]), Vec3::new(c.x + l[1], y1 - 0.116, c.z + w[1])) } else { (Vec3::new(c.x + w[0], y0 + 0.116, c.z + l[0]), Vec3::new(c.x + w[1], y1 - 0.116, c.z + l[1])) }; self.b.block(&k, lo, hi, 0.012, Some(id)); } } }
        self.roof_sheet(ci, &k, al); self.underside(ci); if c.open_air && !c.store { self.bare_box(ci, &k, al); }
    }
    /// A corrugated sheet on a side, cut round `holes`; `d0` = depth of its outer face. Seen from outside, or from the room (`out` = false). Its normals are shorter in the grooves: their length is the share of sky light (engine/lighting.ts).
    pub fn sheet(&mut self, f: &Frame, k: &Key, id: usize, pts: &[(f32, f32, Vec2)], y: [f32; 2], d0: f32, holes: &[[f32; 4]], out: bool) {
        let mut len = 0.0f32; let sg = if out { 1.0 } else { -1.0 }; let sky = open(pts, sg);
        for (w, o) in pts.windows(2).zip(sky.windows(2)) { let ((p, dp, np), (q, dq, nq)) = (w[0], w[1]); if q - p < 1e-5 { continue; } let dl = ((q - p).powi(2) + (dq - dp).powi(2)).sqrt(); let n = |v: Vec2| (f.a * v.x + f.n * v.y) * sg;
            for r in cut([p, y[0], q, y[1]], holes) { let (ta, tb) = ((r[0] - p) / (q - p), (r[2] - p) / (q - p)); let at = |t: f32, x: f32, h: f32| f.at(x, h, d0 + dp + (dq - dp) * t); let (na, nb) = (n(np.lerp(nq, ta)).normalize() * (o[0] + (o[1] - o[0]) * ta), n(np.lerp(nq, tb)).normalize() * (o[0] + (o[1] - o[0]) * tb)); let (ua, ub) = (len + dl * ta, len + dl * tb);
                self.b.quad_n(k, [at(ta, r[0], r[1]), at(tb, r[2], r[1]), at(tb, r[2], r[3]), at(ta, r[0], r[3])], [na, nb, nb, na], [Vec2::new(ua, r[1]), Vec2::new(ub, r[1]), Vec2::new(ub, r[3]), Vec2::new(ua, r[3])], na + nb, Some(id)); } len += dl; }
    }
    /// The inside of an open-air box's wall: the same sheet seen from the other side.
    fn bare_wall(&mut self, f: &Frame, k: &Key, pts: &[(f32, f32, Vec2)], r: [f32; 2], y: [f32; 2], holes: &[[f32; 4]], al: Vec3) {
        let mut ch = f.chart(r[0], r[1], y[0], y[1], 0.056, false, -1, 0.12); ch.outside = true; ch.albedo = al; for q in cut([r[0], y[0], r[1], y[1]], holes) { if (q[2] - q[0]).min(q[3] - q[1]) > 0.02 { let c = cell(&ch, f, q[0], q[2], q[1], q[3]); ch.cells.push(c); } } if ch.cells.is_empty() { return; }
        let id = self.b.charts.len(); self.b.charts.push(ch.clone()); for q in &ch.cells { self.b.occ_quad([ch.at(q[0], q[1]), ch.at(q[2], q[1]), ch.at(q[2], q[3]), ch.at(q[0], q[3])], al, id as i32); } self.sheet(f, k, id, pts, y, 0.013, holes, false);
        // the wall is as thick as its corrugation: close it round the holes for the light
        for h in holes { let q = [h[0].max(r[0]), h[1].max(y[0]), h[2].min(r[1]), h[3].min(y[1])]; if q[2] - q[0] < 0.02 || q[3] - q[1] < 0.02 { continue; } let mut e = |a: (f32, f32), b: (f32, f32)| self.b.occ_quad([f.at(a.0, a.1, 0.0), f.at(b.0, b.1, 0.0), f.at(b.0, b.1, 0.056), f.at(a.0, a.1, 0.056)], al, -1);
            if h[0] > r[0] { e((q[0], q[1]), (q[0], q[3])); } if h[2] < r[1] { e((q[2], q[1]), (q[2], q[3])); } if h[1] > y[0] { e((q[0], q[1]), (q[2], q[1])); } if h[3] < y[1] { e((q[0], q[3]), (q[2], q[3])); } }
        // a strip behind each end of the sheet, where it is welded to the post
        for a in [pts[0].0, pts[pts.len() - 1].0] { for g in cut([a - 0.03, y[0], a + 0.03, y[1]], holes) { let (lo, hi) = f.cuboid(g[0], g[2], g[1], g[3], 0.014, 0.022); self.b.block(k, lo, hi, 0.0, Some(id)); } }
        // the backs of the rails and posts
        let (a, b) = (r[0] + 0.05, r[1] - 0.05); for h in [[y[0], y[0] + 0.004], [y[1] - 0.112, y[1]]] { for g in cut([a, h[0], b, h[1]], holes) { let (lo, hi) = f.cuboid(g[0], g[2], g[1], g[3], 0.056, 0.066); self.b.block(k, lo, hi, 0.0, Some(id)); } }
        let long = r[1] - r[0] > 3.0; let (l, d) = if long { (POST_L + 0.004, POST_W + 0.004) } else { (POST_W + 0.002, POST_L + 0.002) }; for g in [[r[0] + 0.02, r[0] + l], [r[1] - l, r[1] - 0.02]] { for g in cut([g[0], y[0], g[1], y[1]], holes) { let (lo, hi) = f.cuboid(g[0], g[2], g[1], g[3], 0.02, d); self.b.block(k, lo, hi, 0.0, Some(id)); } }
    }
    /// Floor and ceiling of an open-air box: decking (or what its outdoor room asks for) and the painted roof from below.
    fn bare_box(&mut self, ci: usize, k: &Key, al: Vec3) {
        let c = &self.d.containers[ci].clone();
        let mid = [(c.x + c.x1()) / 2.0, (c.z + c.z1()) / 2.0]; let fin = self.d.rooms.iter().find(|r| r.c == c.id && mid[0] > r.rect[0] && mid[0] < r.rect[2] && mid[1] > r.rect[1] && mid[1] < r.rect[3]).and_then(|r| r.floor.clone()).unwrap_or(Finish { set: "wood_deck".into(), tint: None });
        let e = |s: Side| if neighbours(self.d, ci, s).is_empty() { 0.012 } else { -0.005 }; let (n, s, ea, we) = (e(Side::North), e(Side::South), e(Side::East), e(Side::West)); // up to the wall it touches
        let (w, h) = (c.dx() - ea - we, c.dz() - n - s); let ch = |y: f32, up: bool, al: Vec3| Chart { o: Vec3::new(c.x + we, y, if up { c.z1() - s } else { c.z + n }), u: Vec3::X, v: if up { -Vec3::Z } else { Vec3::Z }, w, h, room: -1, outside: true, cells: vec![[0.0, 0.0, w, h]], texel: 0.15, tw: 0, th: 0, ax: 0, ay: 0, albedo: al };
        let kf = self.key(&fin, -1, LIGHT_AO, "deck"); let fa = self.lib.albedo(&fin); self.b.panel(&kf, ch(c.floor(), true, fa), fa, c.dir == Dir::Z); self.b.panel(k, ch(c.y + H - 0.07, false, al), al, false);
    }
    /// Steel tube welded into a cut in the sheet: `h` = [a0, y0, a1, y1], outer face at depth `d0`.
    pub fn tube(&mut self, f: &Frame, h: [f32; 4], d0: f32, k: &Key, id: usize, no_sill: bool) {
        let t = TUBE; let y0 = if no_sill { h[1] - 0.012 } else { h[1] - t }; let mut b = vec![[h[0] - t, y0, h[0], h[3] + t], [h[2], y0, h[2] + t, h[3] + t], [h[0], h[3], h[2], h[3] + t]]; if !no_sill { b.push([h[0], h[1] - t, h[2], h[1]]); }
        for r in b { let (lo, hi) = f.cuboid(r[0], r[2], r[1], r[3], d0, 0.05); self.b.block(k, lo, hi, 0.004, Some(id)); }
        if d0 > -0.02 { let w = 0.007; for r in [[h[0] - t - w, y0, h[0] - t, h[3] + t + w], [h[2] + t, y0, h[2] + t + w, h[3] + t + w], [h[0] - t, h[3] + t, h[2] + t, h[3] + t + w]] { let (lo, hi) = f.cuboid(r[0], r[2], r[1], r[3], 0.004, 0.05); self.b.block(k, lo, hi, 0.0035, Some(id)); } }
    }
    /// Cover strips over the gap between two containers that do not quite touch.
    fn flash(&mut self, c: &Container, f: &Frame, nb: &[(usize, f32, f32, f32)], k: &Key, id: usize) {
        for &(j, a, b, gap) in nb { if gap < 0.004 || !(f.n.x + f.n.z > 0.5) || self.d.containers[j].link.is_some() { continue; } let (y0, y1) = (c.y, c.y + H); let covered = self.d.containers.iter().any(|o| (o.y - y1).abs() < 0.1 && { let p = f.at((a + b) / 2.0, 0.0, -gap / 2.0); p.x > o.x && p.x < o.x1() && p.z > o.z && p.z < o.z1() });
            for a in [a + 0.012, b - 0.018] { let (lo, hi) = f.cuboid(a, a + 0.006, y0 + 0.02, y1 - 0.02, -gap - 0.003, 0.003); self.b.block(k, lo, hi, 0.0, Some(id)); self.b.occ_quad([Vec3::new(lo.x, lo.y, lo.z), Vec3::new(hi.x, lo.y, hi.z), Vec3::new(hi.x, hi.y, hi.z), Vec3::new(lo.x, hi.y, lo.z)], Vec3::splat(0.2), -1); }
            for (y, on) in [(y1 - 0.004, !covered), (y0 + 0.13, true)] { let (lo, hi) = f.cuboid(a, b, y, y + 0.004, -gap - 0.05, 0.05); if on { self.b.block(k, lo, hi, 0.001, Some(id)); } self.b.occ_quad([Vec3::new(lo.x, lo.y, lo.z), Vec3::new(lo.x, lo.y, hi.z), Vec3::new(hi.x, lo.y, hi.z), Vec3::new(hi.x, lo.y, lo.z)], Vec3::splat(0.2), -1); } }
    }
    /// The wall set into the door frame when the cargo doors stand open: boards if the side is clad, else flat steel.
    fn infill(&mut self, c: &Container, f: &Frame, s: Side, hs: &[Hole], a: [f32; 2], k: &Key, id: usize) {
        let hr: Vec<[f32; 4]> = hs.iter().map(|h| [h.a[0], h.y[0], h.a[1], h.y[1]]).collect(); let y = [c.y + DOOR_SILL, c.y + DOOR_HEAD];
        if let Some(cl) = c.clad.iter().find(|k| k.side == s) { let cl = cl.clone(); self.boards(f, &cl, a, y, 0.052, &hr, id); } else { for r in cut([a[0], y[0], a[1], y[1]], &hr) { let (lo, hi) = f.cuboid(r[0], r[2], r[1], r[3], 0.060, 0.066); self.b.block(k, lo, hi, 0.0, Some(id)); } }
        for h in &hr { self.tube(f, *h, 0.035, k, id, h[1] < c.floor() + 0.02); }
    }
    /// Where another box or a passage touches: the top rail goes on, and a strip welded over the joint keeps the rain out.
    fn roof_joints(&mut self, ci: usize, k: &Key, id: usize) {
        let c = self.d.containers[ci].clone(); let y1 = c.y + H;
        for s in SIDES { if c.doors == Some(s) { continue; } let f = Frame::of(&c, s); let (r0, r1) = c.range(s); let long = long_side(&c, s); let (e, top) = if long { (POST_L, RAIL_LONG.1) } else { (POST_W, RAIL_END.1) };
            for (j, a, b, gap) in neighbours(self.d, ci, s) { let o = &self.d.containers[j]; if o.open_air && !c.open_air { continue; } let link = o.link.is_some(); let (a, b) = (a.max(r0 + e), b.min(r1 - e)); if b - a < 0.01 { continue; }
                let (lo, hi) = f.cuboid(a, b, if link { y1 - 0.13 } else { y1 - top }, y1 - 0.006, 0.004, 0.064); self.b.block(k, lo, hi, 0.004, Some(id));
                if !link && f.n.x + f.n.z > 0.5 { let (lo, hi) = f.cuboid(a, b, y1 - 0.007, y1 - 0.002, -gap - 0.055, 0.055); self.b.block(k, lo, hi, 0.002, Some(id)); } } }
    }
    fn roof_sheet(&mut self, ci: usize, k: &Key, al: Vec3) {
        let c = self.d.containers[ci].clone(); let y1 = c.y + H; let full = [0.0, 0.0, c.dx(), c.dz()]; let holes: Vec<[f32; 4]> = self.wells.iter().filter(|w| (w.low - c.y).abs() < 0.1).map(|w| [w.r[0] - c.x, c.z1() - w.r[3], w.r[2] - c.x, c.z1() - w.r[1]]).collect(); let cells = cut(full, &holes); if cells.is_empty() { return; }
        let ch = Chart { o: Vec3::new(c.x, y1 - 0.01, c.z1()), u: Vec3::X, v: -Vec3::Z, w: c.dx(), h: c.dz(), room: -1, outside: true, cells: cells.clone(), texel: 0.2, tw: 0, th: 0, ax: 0, ay: 0, albedo: al }; let id = self.b.charts.len(); self.b.charts.push(ch.clone()); self.tops.insert(ci, id); for q in &cells { self.b.occ_quad([ch.at(q[0], q[1]), ch.at(q[2], q[1]), ch.at(q[2], q[3]), ch.at(q[0], q[3])], al, id as i32); }
        if self.d.containers.iter().any(|o| (o.y - y1).abs() < 0.1 && o.x <= c.x + 0.05 && o.x1() >= c.x1() - 0.05 && o.z <= c.z + 0.05 && o.z1() >= c.z1() - 0.05) { return; }
        self.roof_joints(ci, k, id);
        // shallow ribs across the width
        let l = c.len(); let ends = if c.dir == Dir::X { [Side::West, Side::East] } else { [Side::North, Side::South] }; let e = |s: Side| if c.doors == Some(s) { DOOR_END - 0.01 } else { 0.05 }; let pts = wave(e(ends[0]), l - e(ends[1]), 0.209, [0.105, 0.022, 0.060, 0.022], -0.020, 0.006); let y = y1 - 0.042;
        for w in pts.windows(2) { let ((s0, h0, n0), (s1, h1, n1)) = (w[0], w[1]); if s1 - s0 < 1e-5 { continue; } let q = if c.dir == Dir::X { [c.x + s0, c.z + 0.05, c.x + s1, c.z1() - 0.05] } else { [c.x + 0.05, c.z + s0, c.x1() - 0.05, c.z + s1] }; let wh: Vec<[f32; 4]> = self.wells.iter().filter(|w| (w.low - c.y).abs() < 0.1).map(|w| w.r).collect();
            for r in cut(q, &wh) { let x = c.dir == Dir::X; let hh = |x0: f32, z0: f32| { let s = if x { x0 - c.x } else { z0 - c.z }; let t = ((s - s0) / (s1 - s0)).clamp(0.0, 1.0); (y - (h0 + (h1 - h0) * t), n0.lerp(n1, t)) }; let p = [(r[0], r[3]), (r[2], r[3]), (r[2], r[1]), (r[0], r[1])].map(|(a, b)| { let (h, n) = hh(a, b); (Vec3::new(a, h, b), if x { Vec3::new(n.x, n.y, 0.0) } else { Vec3::new(0.0, n.y, n.x) }.normalize()) }); self.b.quad_n(k, p.map(|p| p.0), p.map(|p| p.1), p.map(|p| Vec2::new(p.0.z, p.0.x)), Vec3::Y, Some(id)); } }
    }
    /// What one sees from below: C-shaped cross members under a dark floor.
    fn underside(&mut self, ci: usize) {
        let c = self.d.containers[ci].clone(); let (y0, l) = (c.y, c.len()); let dark = self.mat("lib_steel_black", None, -1, LIGHT_ENV, "shell"); let wells: Vec<[f32; 4]> = self.wells.iter().filter(|w| (w.up - c.y).abs() < 0.1).map(|w| [w.r[0] - 0.012, w.r[1] - 0.012, w.r[2] + 0.012, w.r[3] + 0.012]).collect();
        for r in cut([c.x + 0.05, c.z + 0.05, c.x1() - 0.05, c.z1() - 0.05], &wells) { self.b.cuboid(&dark, Vec3::new(r[0], y0 + 0.138, r[1]), Vec3::new(r[2], y0 + 0.150, r[3]), None, Some(Vec3::splat(0.05))); }
        if y0 > 1.2 { let (x0, z0, x1, z1) = (c.x, c.z, c.x1(), c.z1()); for e in [[x0, z0, x1, z0 + 0.05], [x0, z1 - 0.05, x1, z1], [x0, z0 + 0.05, x0 + 0.05, z1 - 0.05], [x1 - 0.05, z0 + 0.05, x1, z1 - 0.05]] { for r in cut(e, &wells) { self.b.cuboid(&dark, Vec3::new(r[0], y0 + 0.139, r[1]), Vec3::new(r[2], y0 + 0.149, r[3]), None, None); } } } // seen from below no light may come through the seam to the next box
        if self.d.containers.iter().any(|o| (o.y + H - y0).abs() < 0.1 && o.x <= c.x + 0.05 && o.x1() >= c.x1() - 0.05 && o.z <= c.z + 0.05 && o.z1() >= c.z1() - 0.05) { return; }
        for s in cross(l) { for (s0, s1, h0, h1) in [(s, s + 0.005, 0.018, 0.138), (s, s + CROSS_W, 0.018, 0.0225), (s, s + CROSS_W, 0.1335, 0.138)] { let q = if c.dir == Dir::X { [c.x + s0, c.z + RAIL_IN, c.x + s1, c.z1() - RAIL_IN] } else { [c.x + RAIL_IN, c.z + s0, c.x1() - RAIL_IN, c.z + s1] }; for r in cut(q, &wells) { self.b.cuboid(&dark, Vec3::new(r[0], y0 + h0, r[1]), Vec3::new(r[2], y0 + h1, r[3]), None, None); } } }
    }
    /// Boards (or a smooth sheet) over the steel, with real gaps between them.
    pub fn cladding(&mut self) {
        for (ci, c) in self.d.containers.clone().iter().enumerate() { for cl in &c.clad { if c.doors == Some(cl.side) { continue; } let f = Frame::of(c, cl.side); let (r0, r1) = c.range(cl.side); let (a0, a1) = cl.span.map_or((r0, r1), |s| (s[0].min(s[1]).max(r0), s[0].max(s[1]).min(r1))); let mut hr: Vec<[f32; 4]> = holes(self.d, ci, cl.side).iter().map(|h| [h.a[0], h.y[0], h.a[1], h.y[1]]).collect(); hr.extend(neighbours(self.d, ci, cl.side).iter().filter(|n| !self.d.containers[n.0].open_air).map(|n| [n.1, c.y - 1.0, n.2, c.y + H + 1.0]));
            // round a corner the boards of the south and north sides cover the edge of the others
            let turn = |s: Side| c.clad.iter().any(|k| k.side == s && k.span.is_none()); let ns = matches!(cl.side, Side::North | Side::South); let grow = |s: Side, e: f32, at: f32| if (e - at).abs() < 0.01 && ns && turn(s) { CLAD } else { 0.0 }; let (a0, a1) = (a0 - grow(Side::West, a0, r0), a1 + grow(Side::East, a1, r1));
            let id = match self.outer.get(&(ci, cl.side)) { Some(i) => *i, None => continue }; let al = self.lib.albedo(&Finish { set: cl.set.clone(), tint: cl.tint.clone() }); if cl.span.is_none() { self.b.charts[id].albedo = al; for o in &mut self.b.occ { if o.chart == id as i32 { o.albedo = al; } } }
            let cl = cl.clone(); let tubes: Vec<[f32; 4]> = hr.iter().map(|h| [h[0] - 0.006, h[1] - 0.006, h[2] + 0.006, h[3] + 0.006]).collect(); let ys = match c.cell { Some(k) => [if k.n == 0 { k.y0 + 0.02 } else { k.y0 }, if k.n + 1 == k.of { k.y1 + 0.01 } else { k.y1 }], None => [c.y + 0.02, c.y + H + 0.01] }; self.boards(&f, &cl, [a0, a1], ys, -CLAD, &tubes, id); } }
    }
    /// Boards over a rectangle of a side; `d` = depth of their outer face.
    pub fn boards(&mut self, f: &Frame, cl: &Cladding, a: [f32; 2], y: [f32; 2], d: f32, holes: &[[f32; 4]], id: usize) {
        let k = self.key(&Finish { set: cl.set.clone(), tint: cl.tint.clone() }, -1, LIGHT_AO, "cladding"); let style = cl.boards.as_deref().unwrap_or(if plank(&cl.set, 0).is_some() { "vertical" } else { "flat" }); let t = 0.020;
        if style == "flat" || plank(&cl.set, 0).is_none() { for r in cut([a[0], y[0], a[1], y[1]], holes) { let (lo, hi) = f.cuboid(r[0], r[2], r[1], r[3], d, d + t); self.b.block(&k, lo, hi, 0.0, Some(id)); } return; }
        let back = self.mat("lib_rubber_black", None, -1, LIGHT_AO, "cladding"); for r in cut([a[0] + 0.004, y[0] + 0.01, a[1] - 0.004, y[1] - 0.01], holes) { let (lo, hi) = f.cuboid(r[0], r[2], r[1], r[3], d + t + 0.001, d + t + 0.004); self.b.block(&back, lo, hi, 0.0, Some(id)); }
        let vert = style != "horizontal"; let half = plank(&cl.set, 0).map_or(0.06, |p| p.1); let pitch = 2.0 * half + 0.007; let (p0, p1) = if vert { (a[0], a[1]) } else { (y[0], y[1]) }; let n = ((p1 - p0) / pitch).round().max(1.0); let w = (p1 - p0) / n;
        for j in 0..n as usize { let p = p0 + w * j as f32; let full = if vert { [p + 0.0035, y[0], p + w - 0.0035, y[1]] } else { [a[0], p + 0.0035, a[1], p + w - 0.0035] }; let row = (j * 7 + j / 5) % 16; let (c, h) = plank(&cl.set, row).unwrap_or((0.0, half)); let off = ((j * 37) % 23) as f32 * 0.31; let mid = p + w / 2.0;
            for r in cut(full, holes) { let (lo, hi) = f.cuboid(r[0], r[2], r[1], r[3], d, d + t); let along = if vert { 1 } else if f.a.x > 0.5 { 0 } else { 2 }; let here = if vert { (r[0] + r[2]) / 2.0 } else { (r[1] + r[3]) / 2.0 }; let sc = h * 2.0 / (w - 0.007); self.b.block_m(&k, &glam::Mat4::IDENTITY, lo, hi, 0.0025, Uv { along: Some(along), off: Vec2::new(off, 0.0), row: Some((c + (here - mid) * sc, sc)) }, Some(id), None); } }
    }
    /// Closes the space under a container: slats or a sheet.
    pub fn skirts(&mut self) {
        for (ci, c) in self.d.containers.clone().iter().enumerate() { let Some(set) = c.skirt.clone() else { continue }; if c.y < 0.1 || c.y > 1.3 { continue; }
            for s in SIDES { let Some(&id) = self.outer.get(&(ci, s)) else { continue }; let f = Frame::of(c, s); let (r0, r1) = c.range(s); let mut gaps: Vec<[f32; 2]> = neighbours(self.d, ci, s).iter().map(|n| [n.1, n.2]).collect(); for k in &self.d.decks { if k.on_roof { continue; } let (lo, hi, near) = if f.a.x > 0.5 { (k.rect[0], k.rect[2], (k.rect[1] - f.plane).abs().min((k.rect[3] - f.plane).abs())) } else { (k.rect[1], k.rect[3], (k.rect[0] - f.plane).abs().min((k.rect[2] - f.plane).abs())) }; if near < 0.15 { gaps.push([lo, hi]); } }
                for r in cut1([r0 + 0.02, r1 - 0.02], &gaps) { if set == "slats" { let k = self.mat("lib_cedar_clad", None, -1, LIGHT_AO, "shell"); let n = ((c.y - 0.04) / 0.075).floor().max(1.0); for i in 0..n as usize { let y = 0.04 + (c.y - 0.04) * i as f32 / n; let (lo, hi) = f.cuboid(r[0], r[1], y, y + 0.055, 0.03, 0.05); let (cn, _) = plank("cedar_clad", i * 5 + ci).unwrap_or((0.0, 0.0)); self.b.block_m(&k, &glam::Mat4::IDENTITY, lo, hi, 0.003, Uv { along: None, off: Vec2::new(i as f32 * 0.7, 0.0), row: Some((cn, 1.0)) }, Some(id), None); } }
                    else { let k = self.key(&Finish { set: set.clone(), tint: None }, -1, LIGHT_AO, "shell"); let (lo, hi) = f.cuboid(r[0], r[1], 0.0, c.y + 0.012, 0.03, 0.05); self.b.block(&k, lo, hi, 0.002, Some(id)); } let q = [f.at(r[0], 0.0, 0.04), f.at(r[1], 0.0, 0.04), f.at(r[1], c.y, 0.04), f.at(r[0], c.y, 0.04)]; self.b.occ_quad(q, Vec3::splat(0.2), -1); } } }
    }
    /// A glazed link: slim steel posts and edge beams, flat panels where it is not glass, a thin roof.
    fn link(&mut self, ci: usize) {
        let c = self.d.containers[ci].clone(); if c.crown { return; } let trim = self.trim(); let steel = Finish { set: "steel_painted".into(), tint: Some(trim) }; let al = self.lib.albedo(&steel); let k = self.key(&steel, -1, LIGHT_AO, "shell"); let (y0, y1) = (c.y, c.y + if c.tall { H } else { CEIL + 0.12 });
        for s in SIDES { let f = Frame::of(&c, s); let (r0, r1) = c.range(s); let nb = neighbours(self.d, ci, s); let hid: Vec<[f32; 2]> = nb.iter().map(|n| [n.1, n.2]).collect(); let mut hr: Vec<[f32; 4]> = holes(self.d, ci, s).iter().map(|h| [h.a[0], h.y[0], h.a[1], h.y[1]]).collect(); let glazed = hr.clone(); hr.extend(hid.iter().map(|h| [h[0], y0 - 1.0, h[1], y1 + 1.0]));
            let mut ch = f.chart(r0, r1, y0, y1, 0.0, true, -1, 0.12); for r in cut([r0, y0, r1, y1], &hr) { let q = cell(&ch, &f, r[0], r[2], r[1], r[3]); ch.cells.push(q); } if ch.cells.is_empty() { continue; } let id = self.b.panel(&k, ch, al, false); self.outer.insert((ci, s), id);
            for h in glazed { if !hid.iter().any(|q| h[0] < q[1] && h[2] > q[0]) { self.tube(&f, h, -0.006, &k, id, h[1] < c.floor() + 0.02); } }
            for (h0, h1, d) in [(y0, y0 + FLOOR - 0.01, -0.012), (y1 - 0.13, y1 + 0.03, -0.05)] { for r in cut1([r0, r1], &hid) { let (lo, hi) = f.cuboid(r[0] - if d < -0.02 { 0.05 } else { 0.0 }, r[1] + if d < -0.02 { 0.05 } else { 0.0 }, h0, h1, d, 0.03); self.b.block(&k, lo, hi, 0.004, Some(id)); } } }
        if c.tall { self.tall(ci); } else { let ch = Chart { o: Vec3::new(c.x, y1, c.z1()), u: Vec3::X, v: -Vec3::Z, w: c.dx(), h: c.dz(), room: -1, outside: true, cells: cut([0.0, 0.0, c.dx(), c.dz()], &self.wells.iter().filter(|w| (w.low - c.y).abs() < 0.1).map(|w| [w.r[0] - c.x, c.z1() - w.r[3], w.r[2] - c.x, c.z1() - w.r[1]]).collect::<Vec<_>>()), texel: 0.2, tw: 0, th: 0, ax: 0, ay: 0, albedo: al }; let id = self.b.panel(&k, ch, al, false); self.tops.insert(ci, id); }
        let dark = self.mat("lib_steel_black", None, -1, LIGHT_ENV, "shell"); let wells: Vec<[f32; 4]> = self.wells.iter().filter(|w| (w.up - c.y).abs() < 0.1).map(|w| [w.r[0] - 0.012, w.r[1] - 0.012, w.r[2] + 0.012, w.r[3] + 0.012]).collect(); for r in cut([c.x + 0.01, c.z + 0.01, c.x1() - 0.01, c.z1() - 0.01], &wells) { self.b.cuboid(&dark, Vec3::new(r[0], y0, r[1]), Vec3::new(r[2], y0 + 0.03, r[3]), None, Some(Vec3::splat(0.05))); }
        if y0 > 1.2 { let (x0, z0, x1, z1) = (c.x, c.z, c.x1(), c.z1()); for e in [[x0, z0, x1, z0 + 0.012], [x0, z1 - 0.012, x1, z1], [x0, z0, x0 + 0.012, z1], [x1 - 0.012, z0, x1, z1]] { self.b.cuboid(&dark, Vec3::new(e[0], y0, e[1]), Vec3::new(e[2], y0 + 0.149, e[3]), None, None); } }
    }
}
