//! Windows and doors with a pointed or round head, round windows, leaded and stained glass. The hole in the steel stays a rectangle; a plate on both sides fills its corners, and a brass rim runs round the glass.
use crate::{house::*, joinery::{Light, Mats, Unit}, mesh::*, spec::*};
use glam::{Vec2, Vec3};
use std::f32::consts::{PI, TAU};

const HUES: [&str; 5] = ["glass_red", "glass_blue", "glass_gold", "glass_green", "glass_violet"];
/// The curve of a head from its left foot over the top to its right foot: pointed where it is higher than half its width, else a flat arch.
fn head(a: [f32; 2], y: [f32; 2], n: usize) -> Vec<Vec2> {
    let (m, w, h) = ((a[0] + a[1]) / 2.0, (a[1] - a[0]) / 2.0, y[1] - y[0]); let r = (w * w + h * h) / (2.0 * w); let end = h.atan2(r - w);
    let left = |i: usize| { let t = i as f32 / n as f32; if h > w * 1.02 { let e = end * t; Vec2::new(m - w + r - r * e.cos(), y[0] + r * e.sin()) } else { let e = PI / 2.0 * t; Vec2::new(m - w * e.cos(), y[0] + h * e.sin()) } };
    let mut p: Vec<Vec2> = (0..=n).map(left).collect(); for i in (0..n).rev() { let q = p[i]; p.push(Vec2::new(2.0 * m - q.x, q.y)); } p
}
fn round(a: [f32; 2], y: [f32; 2], n: usize) -> Vec<Vec2> { let (c, r) = (Vec2::new(a[0] + a[1], y[0] + y[1]) / 2.0, Vec2::new(a[1] - a[0], y[1] - y[0]) / 2.0); (0..n).map(|i| { let (s, k) = (PI + i as f32 / n as f32 * TAU).sin_cos(); c + Vec2::new(k, -s) * r }).collect() }
/// The part of a convex shape on the side of the line that `n` points to.
fn half(p: &[Vec2], o: Vec2, n: Vec2) -> Vec<Vec2> { let mut out = vec![]; for i in 0..p.len() { let (a, b) = (p[i], p[(i + 1) % p.len()]); let (da, db) = ((a - o).dot(n), (b - o).dot(n)); if da >= 0.0 { out.push(a); } if da * db < 0.0 { out.push(a + (b - a) * (da / (da - db))); } } out }
/// Points moved sideways by `d`, to the right hand of the way they run (a head from left to right: inwards).
fn shift(p: &[Vec2], closed: bool, d: f32) -> Vec<Vec2> { let n = p.len(); let dir = |a: usize, b: usize| (p[b] - p[a]).normalize_or_zero(); (0..n).map(|i| { let (d0, d1) = (if i > 0 { dir(i - 1, i) } else if closed { dir(n - 1, 0) } else { Vec2::Y }, if i + 1 < n { dir(i, i + 1) } else if closed { dir(n - 1, 0) } else { -Vec2::Y }); let m = (d0 + d1).normalize_or(d0); p[i] + Vec2::new(m.y, -m.x) * d / m.dot(d0).max(0.5) }).collect() }

impl Gen<'_> {
    /// A band between two curves that run side by side, from depth d0 to d1: its two faces and its two edges.
    fn band(&mut self, m: &Mats, f: &Frame, p: &[Vec2], q: &[Vec2], closed: bool, d: [f32; 2]) {
        let n = p.len(); let mut s = 0.0; let c = if closed { p.iter().sum::<Vec2>() / n as f32 } else { Vec2::new((p[0].x + p[n - 1].x) / 2.0, p[0].y) }; let v3 = |v: Vec2| f.a * v.x + Vec3::Y * v.y;
        for i in 0..if closed { n } else { n - 1 } { let j = (i + 1) % n; let l = (p[j] - p[i]).length(); let uv = [Vec2::new(s, 0.0), Vec2::new(s + l, 0.0), Vec2::new(s + l, 0.03), Vec2::new(s, 0.03)]; s += l;
            for (k, dd, out, chart) in [(&m.o, d[0], f.n, m.chart), (&m.i, d[1], -f.n, None)] { let w = [p[i], p[j], q[j], q[i]].map(|v| f.at(v.x, v.y, dd)); self.b.quad_n(k, w, [out; 4], uv, out, chart); }
            for (r, sg) in [(p, 1.0), (q, -1.0)] { let (n0, n1) = (v3((r[i] - c).normalize_or_zero()) * sg, v3((r[j] - c).normalize_or_zero()) * sg); for (k, dd, chart) in [(&m.o, [d[0], d[1].min(m.split)], m.chart), (&m.i, [d[0].max(m.split), d[1]], None)] { if dd[1] - dd[0] < 1e-4 { continue; } let w = [f.at(r[i].x, r[i].y, dd[0]), f.at(r[j].x, r[j].y, dd[0]), f.at(r[j].x, r[j].y, dd[1]), f.at(r[i].x, r[i].y, dd[1])]; self.b.quad_n(k, w, [n0, n1, n1, n0], uv, n0 + n1, chart); } } }
    }
    /// The plate between a curve and the straight edge above or below it, seen from both sides; it also keeps the light out.
    fn corner_plate(&mut self, m: &Mats, f: &Frame, p: &[Vec2], edge: f32, d: [f32; 2], room: i32) {
        for w in p.windows(2) { if (w[1].x - w[0].x).abs() < 1e-5 { continue; } let q = [w[0], w[1], Vec2::new(w[1].x, edge), Vec2::new(w[0].x, edge)]; let uv = q; for (k, dd, out, chart) in [(&m.o, d[0], f.n, m.chart), (&m.i, d[1], -f.n, None)] { self.b.quad_n(k, q.map(|v| f.at(v.x, v.y, dd)), [out; 4], uv, out, chart); } if room >= -1 { self.b.occ_quad(q.map(|v| f.at(v.x, v.y, 0.047)), Vec3::splat(0.12), -1); } }
    }
    /// Lead lines in a net of diamonds over one light of glass, with a few coloured pieces.
    pub(crate) fn leaded(&mut self, m: &Mats, f: &Frame, shape: &[Vec2], dm: f32, stained: bool) {
        let (lo, hi) = shape.iter().fold((Vec2::MAX, Vec2::MIN), |(l, h), p| (l.min(*p), h.max(*p))); let mid = (lo + hi) / 2.0; let pitch = 0.125f32; let ns = [Vec2::new(0.86, 0.51), Vec2::new(-0.86, 0.51)]; let reach = ((hi - lo).length() / pitch / 2.0).ceil() as i32 + 1; let lead = |k: &Key| Key { mat: "lib_steel_black".into(), tint: None, ..k.clone() }; let (ko, ki) = (lead(&m.o), lead(&m.i)); let t = 0.0035;
        for n in ns { for i in -reach..=reach { let o = mid + n * (i as f32 * pitch); let s = half(&half(shape, o - n * t, n), o + n * t, -n); if s.len() < 3 { continue; } self.fan(&ko, f, &s, dm - 0.0135, true, m.chart); self.fan(&ki, f, &s, dm + 0.0135, false, None); } }
        if !stained { return; } let base = m.i.clone(); for i in -reach..reach { for j in -reach..reach { let h = ((i * 7 + j * 13).rem_euclid(17) * 5 + (i * i + 3 * j).rem_euclid(11)) % 23; if h > 6 { continue; } let mut s = shape.to_vec(); for (n, q) in [(ns[0], i), (ns[1], j)] { s = half(&s, mid + n * (q as f32 * pitch), n); if s.len() > 2 { s = half(&s, mid + n * ((q + 1) as f32 * pitch), -n); } } if s.len() > 2 { self.pieces(&base, f, &s, dm, h as usize); } } }
    }
    fn pieces(&mut self, base: &Key, f: &Frame, s: &[Vec2], dm: f32, hue: usize) { let k = Key { mat: HUES[hue % 5].into(), tint: None, cat: "glass", light: if base.room < 0 { LIGHT_ENV } else { LIGHT_VOLUME }, ..base.clone() }; self.fan(&k, f, s, dm + 0.006, false, None); self.fan(&k, f, s, dm + 0.006, true, None); }
    /// A flat convex shape facing out or in.
    fn fan(&mut self, k: &Key, f: &Frame, s: &[Vec2], d: f32, out: bool, chart: Option<usize>) { let n = if out { f.n } else { -f.n }; let mut i = 1; while i + 1 < s.len() { let e = (i + 2).min(s.len() - 1); let q = [s[0], s[i], s[i + 1], s[e]]; self.b.quad_n(k, q.map(|v| f.at(v.x, v.y, d)), [n; 4], q, n, chart); i += 2; } }
    /// Petals of coloured glass round a clear eye, `n` of them between two angles seen from `c`.
    fn petals(&mut self, m: &Mats, f: &Frame, curve: &[Vec2], closed: bool, c: Vec2, n: usize, dm: f32, stained: bool) {
        let len = if closed { curve.len() } else { curve.len() - 1 }; let lead = |k: &Key| Key { mat: "lib_steel_black".into(), tint: None, ..k.clone() }; let (ko, ki) = (lead(&m.o), lead(&m.i)); let at = |i: usize| curve[i % curve.len()]; let eye = 0.42;
        for (k, d, out, chart) in [(&ko, dm - 0.014, true, m.chart), (&ki, dm + 0.014, false, None)] {
            for i in 0..len { let (p, q) = (c + (at(i) - c) * eye, c + (at(i + 1) - c) * eye); let g = |v: Vec2| v + (v - c).normalize_or_zero() * 0.009; self.fan(k, f, &[p, q, g(q), g(p)], d, out, chart); }
            for j in 0..n + usize::from(!closed) { let p = at(j * len / n); let v = (p - c).normalize_or_zero(); let s = Vec2::new(-v.y, v.x) * 0.005; let e = c + (p - c) * eye; self.fan(k, f, &[e - s, p - s, p + s, e + s], d, out, chart); } }
        if stained { let base = m.i.clone(); for i in 0..len { let j = i * n / len; let (p, q) = (at(i), at(i + 1)); let (a, b) = (c + (p - c) * eye, c + (q - c) * eye); self.pieces(&base, f, &[a, p, q, b], dm, if j % 2 == 0 { 0 } else { 1 } + if j % 4 > 1 { 3 } else { 0 }); self.pieces(&base, f, &[c + (p - c) * 0.24, a, b, c + (q - c) * 0.24], dm, 2); } }
    }
    fn mats_of(&self, u: &Unit, set: &str, tint: Option<&str>) -> Mats { let inner = Light { room: u.room, chart: None }; Mats { o: u.outer.key(set, tint, "window"), i: inner.key(set, tint, "window"), chart: u.outer.chart, split: 0.052 } }
    /// Inside, the arch is built up to the face of the wall and plastered like it; in a shed or a passage without walls it stays steel.
    fn plastered(&self, u: &Unit, m: &Mats) -> (Mats, f32) { let d = u.wall + 0.002; if u.room < 0 || d < 0.092 { return (m.clone(), 0.086); } let n = u.f.n; let side = if n.x > 0.5 { Side::East } else if n.x < -0.5 { Side::West } else if n.z > 0.5 { Side::South } else { Side::North }; let fin = self.room_finish(Some(u.room as usize), 1, Some(side)); let k = self.key(&fin, u.room, LIGHT_VOLUME, "window"); (Mats { i: k, split: 0.086, ..m.clone() }, d) }
    /// The plaster round an arch: its face, a finger wider than the hole so that no edge of the wall shows, and the inside of the arch.
    fn plaster(&mut self, m: &Mats, f: &Frame, c: &[Vec2], edge: f32, d: f32) { let al = self.lib.albedo(&Finish { set: m.i.mat.trim_start_matches("lib_").into(), tint: m.i.tint.clone() });
        let e = 0.013; let (p, q) = (c[0], c[c.len() - 1]); let up = (edge - p.y).signum(); let x = (q.x - p.x).signum() * e; let mut w = vec![Vec2::new(p.x - x, p.y)]; w.extend_from_slice(c); w.push(Vec2::new(q.x + x, q.y)); let top = edge + if up > 0.0 { e } else { 0.0 }; let x = [p.x.min(q.x) - e, p.x.max(q.x) + e]; let y = [top.min(p.y), top.max(p.y)]; let mut ch = f.chart(x[0], x[1], y[0], y[1], d, false, m.i.room, 0.05); ch.cells.push([0.0, 0.0, ch.w, ch.h]); ch.albedo = al; let id = self.b.charts.len(); self.b.charts.push(ch); let face = Key { light: LIGHT_MAP, ..m.i.clone() }; // lit like the wall it lies in
        for w in w.windows(2) { if (w[1].x - w[0].x).abs() < 1e-5 { continue; } let q = [w[0], w[1], Vec2::new(w[1].x, top), Vec2::new(w[0].x, top)]; self.b.quad_n(&face, q.map(|v| f.at(v.x, v.y, d)), [-f.n; 4], q, -f.n, Some(id)); }
        let mid = Vec2::new((p.x + q.x) / 2.0, p.y); let n = |v: Vec2| { let r = (mid - v).normalize_or_zero(); f.a * r.x + Vec3::Y * r.y }; for w in c.windows(2) { let (n0, n1) = (n(w[0]), n(w[1])); let l = (w[1] - w[0]).length(); self.b.quad_n(&m.i, [f.at(w[0].x, w[0].y, 0.084), f.at(w[1].x, w[1].y, 0.084), f.at(w[1].x, w[1].y, d), f.at(w[0].x, w[0].y, d)], [n0, n1, n1, n0], [Vec2::ZERO, Vec2::new(l, 0.0), Vec2::new(l, 0.02), Vec2::new(0.0, 0.02)], n0 + n1, None); }
    }
    /// `arched`: a window, glass or door with straight sides up to the spring and a pointed or flat arch over them.
    pub(crate) fn arched(&mut self, u: &Unit) {
        let (a, y) = (u.a, u.y); let w = a[1] - a[0]; let h = y[1] - y[0]; let door = u.kind == OpeningKind::Door; let rise = if door { (h - 2.05).max(0.25) } else { (w * 0.80).min(h * 0.45) }; let spring = y[1] - rise; let style = u.style.replace("arched", ""); let n0 = self.panes.len(); self.unit(&Unit { y: [y[0], spring + 0.021], style, ..u.clone() }); for p in &mut self.panes[n0..] { p.b[1] = y[1] - rise * 0.2; } // for the light: the whole window, less its corners
        let trim = self.trim(); let m = self.mats_of(u, "lib_paint_satin", Some(&trim)); let brass = self.mats_of(u, "lib_brass", None); let c = head(a, [spring, y[1]], 12); let f = &u.f; let (mw, dw) = self.plastered(u, &m); self.corner_plate(&m, f, &c, y[1], [0.012, 0.086], u.room); if dw > 0.09 { self.plaster(&mw, f, &c, y[1], dw); } let i1 = shift(&c, false, 0.040); self.band(&m, f, &c, &i1, false, [0.008, 0.090]); let e = [shift(&c, false, -0.004), shift(&c, false, 0.022)]; self.band(&brass, f, &e[0], &e[1], false, [-0.010, 0.020]); let glass: Vec<Vec2> = i1.iter().map(|p| p.max(Vec2::new(f32::MIN, spring))).collect(); self.round_glass(&m, f, &glass); let mid = Vec2::new((a[0] + a[1]) / 2.0, spring + 0.02);
        if u.style.contains("stained") || u.style.contains("leaded") { self.petals(&m, f, &glass, false, mid, 6, 0.052, u.style.contains("stained")); }
    }
    /// `round`: a round window in a square hole. `rose`: with petals of glass; else a cross of bars.
    pub(crate) fn round_window(&mut self, u: &Unit) {
        let (a, y) = (u.a, u.y); let trim = self.trim(); let m = self.mats_of(u, "lib_paint_satin", Some(&trim)); let brass = self.mats_of(u, "lib_brass", None); let f = &u.f; let c = round(a, y, 40); let r = Vec2::new(a[1] - a[0], y[1] - y[0]) / 2.0; let cc = Vec2::new(a[0] + a[1], y[0] + y[1]) / 2.0; let k = 0.06; self.panes.push(Pane { a: f.at(a[0] + r.x * k, y[0] + r.y * k, 0.052).into(), b: f.at(a[1] - r.x * k, y[1] - r.y * k, 0.052).into(), n: f.n.into(), room: u.room, kind: "window".into(), entry: false, top: None });
        let mut up = c[0..=20].to_vec(); let mut low = c[20..].to_vec(); low.push(c[0]); if up[10].y < cc.y { std::mem::swap(&mut up, &mut low); } let (mw, dw) = self.plastered(u, &m); for (p, e) in [(&up, y[1]), (&low, y[0])] { self.corner_plate(&m, f, p, e, [0.012, 0.086], u.room); if dw > 0.09 { self.plaster(&mw, f, p, e, dw); } }
        let s = |d: f32| c.iter().map(|p| cc + (*p - cc) * (1.0 - d / r.min_element())).collect::<Vec<_>>(); let i1 = s(0.045); self.band(&m, f, &c, &i1, true, [0.008, 0.090]); self.band(&brass, f, &s(-0.004), &s(0.028), true, [-0.014, 0.020]); if dw > 0.09 { self.band(&brass, f, &s(-0.012), &s(0.004), true, [dw - 0.006, dw + 0.006]); } else { self.band(&brass, f, &s(0.004), &s(0.024), true, [0.080, 0.098]); } self.round_glass(&m, f, &i1);
        if u.style.contains("rose") { self.petals(&m, f, &i1, true, cc, 8, 0.052, u.style.contains("stained")); } else if u.style.contains("leaded") { self.leaded(&m, f, &i1, 0.052, u.style.contains("stained")); } else { for d in [[0.026, 0.040], [0.064, 0.078]] { let q = r - Vec2::splat(0.04); self.bar(&m, f, [cc.x - 0.011, cc.x + 0.011], [cc.y - q.y, cc.y + q.y], d, 0.003); self.bar(&m, f, [cc.x - q.x, cc.x + q.x], [cc.y - 0.011, cc.y + 0.011], d, 0.003); } }
        if u.alone && u.room >= 0 { let k = Light { room: u.room, chart: None }.key("lib_oak_light", None, "window"); let (lo, hi) = f.cuboid(a[0], a[1], y[0] - 0.012, y[0] + 0.010, 0.086, u.wall - 0.002); self.b.block(&k, lo, hi, 0.003, None); }
    }
    fn round_glass(&mut self, m: &Mats, f: &Frame, s: &[Vec2]) { let k = Key { mat: "glass_clear".into(), tint: None, cat: "glass", light: if m.i.room < 0 { LIGHT_ENV } else { LIGHT_VOLUME }, ..m.i.clone() }; self.fan(&k, f, s, 0.049, true, None); self.fan(&k, f, s, 0.055, false, None); }
}
