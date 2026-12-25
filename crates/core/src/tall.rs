//! A glazed room as high as the roof over it (`"tall": true` on a link): glass from the wall heads up to the slope, a ceiling along the slope, and no lid of its own.
use crate::{house::*, joinery::Light, mesh::*, outside::{roof_h, roof_sag}, spec::*};
use glam::{Mat4, Vec2, Vec3};

const D: [f32; 2] = [0.012, 0.082]; // depth of the frames, as in the windows below
const MID: f32 = 0.047;

impl Gen<'_> {
    pub fn tall(&mut self, ci: usize) {
        let c = self.d.containers[ci].clone(); let (cx, cz) = ((c.x + c.x1()) / 2.0, (c.z + c.z1()) / 2.0); let Some(r) = self.d.roof_over(&c, cx, cz).cloned() else { return }; let room = self.d.room_at(cx, c.floor() + 1.0, cz); let ri = room.map_or(-1, |r| r as i32); let trim = self.trim(); let sag = roof_sag(&r);
        let (ko, ki) = (Light { room: -1, chart: None }.key("lib_paint_satin", Some(&trim), "window"), Light { room: ri, chart: None }.key("lib_paint_satin", Some(&trim), "window")); let kg = Key { mat: "glass_clear".into(), tint: None, room: ri, light: if ri < 0 { LIGHT_ENV } else { LIGHT_VOLUME }, mover: -1, cat: "glass" };
        let ridge_z = matches!(r.high, Some(Side::North | Side::South) | None); let folded = matches!(r.kind.as_str(), "gable" | "butterfly"); let fold = if ridge_z { (r.rect[0] + r.rect[2]) / 2.0 } else { (r.rect[1] + r.rect[3]) / 2.0 }; let y0 = c.y + H - 0.01;
        for s in SIDES { let f = Frame::of(&c, s); let ns = f.a.x > 0.5; let (r0, r1) = c.range(s); let (e0, e1) = if ns { (r0 + D[0], r1 - D[0]) } else { (r0 + D[1], r1 - D[1]) }; // the ends with a gable turned towards them own the corner posts
            let top = |x: f32| { let p = f.at(x, 0.0, MID); roof_h(&r, p.x, p.z) - sag - 0.012 };
            let mut ends = vec![e0]; if folded && ns == ridge_z && fold > e0 + 0.3 && fold < e1 - 0.3 { ends.push(fold); } ends.push(e1);
            // where the roof comes down to less than a pane's height over the wall, the rest is closed with a board
            let low = y0 + 0.12; let mut runs: Vec<(f32, f32, bool)> = vec![]; for sp in ends.windows(2) { let (a, b) = (sp[0], sp[1]); let (ta, tb) = (top(a), top(b)); if ta.min(tb) >= low { runs.push((a, b, true)); } else if ta.max(tb) < low + 0.10 { runs.push((a, b, false)); } else { let m = a + (b - a) * (low - ta) / (tb - ta); runs.extend(if ta < tb { [(a, m, false), (m, b, true)] } else { [(a, m, true), (m, b, false)] }); } }
            for (i, &(a, b, glass)) in runs.iter().enumerate() { let (first, last) = (i == 0 || !runs[i - 1].2, i + 1 == runs.len()); let end = last || !runs[i + 1].2;
                if !glass { // up to the boards of the ceiling; nothing where the roof lies on the wall
                    let h = |x: f32| (top(x) + 0.012).max(y0); let mut at = vec![a, b]; let (ta, tb) = (top(a) + 0.012 - y0, top(b) + 0.012 - y0); if ta * tb < 0.0 { at.insert(1, a + (b - a) * ta / (ta - tb)); }
                    for q in at.windows(2) { let (a, b) = (q[0], q[1]); if h(a).max(h(b)) < y0 + 0.003 || b - a < 0.003 { continue; } for (k, d, n) in [(&ko, D[0], f.n), (&ki, D[1], -f.n)] { let p = [f.at(a, y0, d), f.at(b, y0, d), f.at(b, h(b), d), f.at(a, h(a), d)]; self.b.quad_n(k, p, [n; 4], p.map(|v| Vec2::new(if ns { v.x } else { v.z }, v.y)), n, None); } self.b.occ_quad([f.at(a, y0, MID), f.at(b, y0, MID), f.at(b, h(b), MID), f.at(a, h(a), MID)], Vec3::splat(0.5), -1); } continue; }
                let n = ((b - a) / 1.35).ceil().max(1.0); self.panes.push(Pane { a: f.at(a, y0, MID).into(), b: f.at(b, top(a).min(top(b)), MID).into(), n: f.n.into(), room: ri, kind: "glass".into(), entry: false, top: Some([top(a), top(b)]) });
                let halves = |g: &mut Self, m: &Mat4, lo: [f32; 2], hi: [f32; 2], solid: bool| for (k, d) in [(&ko, [D[0], MID]), (&ki, [MID, D[1]])] { g.b.block_m(k, m, Vec3::new(lo[0], lo[1], d[0]), Vec3::new(hi[0], hi[1], d[1]), 0.003, Uv::default(), None, solid.then_some(Vec3::splat(0.05))); }; // the corner posts keep light out as well
                // the frame's own axes: along the wall, up, and inwards
                let sg = f.a.cross(Vec3::Y).dot(-f.n).signum(); let axes = |o: Vec3, u: Vec3, v: Vec3| Mat4::from_cols((u * sg).extend(0.0), v.extend(0.0), (-f.n).extend(0.0), o.extend(1.0)); let flat = axes(f.at(0.0, 0.0, 0.0), f.a, Vec3::Y); let x = |p: f32, q: f32| if sg > 0.0 { (p, q) } else { (-q, -p) };
                let (p, q) = x(a, b); halves(self, &flat, [p, y0], [q, y0 + 0.070], false);
                let (ta, tb) = (Vec3::Y * top(a) + f.at(a, 0.0, 0.0), Vec3::Y * top(b) + f.at(b, 0.0, 0.0)); let u = (tb - ta).normalize(); let up = Vec3::Y - u * u.y; let (p, q) = x(0.0, (tb - ta).length()); halves(self, &axes(ta, u, up.normalize()), [p, -0.060], [q, 0.012], false);
                for i in 0..=n as i32 { if i == 0 && !first { continue; } let m = a + (b - a) * i as f32 / n; let h = if i == 0 || i == n as i32 && end { 0.035 } else { 0.022 }; let m = m.clamp(a + if first { h } else { 0.0 }, b - if end { h } else { 0.0 }); let (p, q) = x(m - h, m + h); halves(self, &flat, [p, y0 + 0.070], [q, (top(m - h).min(top(m + h)) - 0.03).max(y0 + 0.071)], h > 0.03); }
                for i in 0..n as i32 { let e = |j: i32| a + (b - a) * j as f32 / n; let (g0, g1) = (e(i) + 0.015, e(i + 1) - 0.015); for (d, out) in [(MID - 0.003, f.n), (MID + 0.003, -f.n)] { let p = [f.at(g0, y0 + 0.06, d), f.at(g1, y0 + 0.06, d), f.at(g1, top(g1) - 0.05, d), f.at(g0, top(g0) - 0.05, d)]; self.b.quad_n(&kg, p, [out; 4], [Vec2::new(g0, p[0].y), Vec2::new(g1, p[1].y), Vec2::new(g1, p[2].y), Vec2::new(g0, p[3].y)], out, None); } } }
            // the ring beam's inner face, from the wall below to the glass above
            let (lo, hi) = f.cuboid(r0 + 0.06, r1 - 0.06, y0 - 0.150, y0 + 0.020, D[1] - 0.004, INSET + 0.014); self.b.block(&ki, lo, hi, 0.003, None); }
        // lamps that hang lower than the slope get a longer cord
        for it in self.d.items.clone() { let (q, y) = item_spot(self.d, self.lib, &it); if q != room || it.p[1] == 0.0 || self.lib.models.get(&it.m).is_none_or(|m| m.anchor != "ceiling") { continue; } let p = Vec3::new(it.p[0], y, it.p[2]); let up = self.d.ceil_at(&c, p.x, p.z); if up - y < 0.05 { continue; } let kc = Light { room: ri, chart: None }.key("lib_steel_black", None, "steel"); let q = Vec3::new(p.x, up, p.z); self.b.rod(&kc, p - Vec3::Y * 0.02, q, 0.0035, 6, false, None); self.b.rod(&kc, q - Vec3::Y * 0.035, q + Vec3::Y * 0.03, 0.055, 20, true, None); }
        // the ceiling, a plane or two along the slope
        let q = [c.x + MID, c.z + MID, c.x1() - MID, c.z1() - MID]; let mut parts = vec![q]; if folded { let i = if ridge_z { 0 } else { 1 }; if fold > q[i] + 0.1 && fold < q[i + 2] - 0.1 { let (mut l, mut h) = (q, q); l[i + 2] = fold; h[i] = fold; parts = vec![l, h]; } }
        let fin = room.and_then(|i| self.d.rooms[i].ceiling.clone()).unwrap_or(Finish { set: r.soffit.clone().filter(|s| s != "none").unwrap_or("cedar_clad".into()), tint: r.soffit_tint.clone() }); let al = self.lib.albedo(&fin); let k = self.key(&fin, ri, if ri < 0 { LIGHT_ENV } else { LIGHT_MAP }, "ceiling");
        for q in parts { let at = |x: f32, z: f32| { let e = 0.001; Vec3::new(x, roof_h(&r, x.clamp(q[0] + e, q[2] - e), z.clamp(q[1] + e, q[3] - e)) - sag - 0.010, z) }; let o = at(q[0], q[1]); let (u, v) = (at(q[2], q[1]) - o, at(q[0], q[3]) - o); let ch = Chart { o, u: u.normalize(), v: v.normalize(), w: u.length(), h: v.length(), room: ri, outside: false, cells: vec![[0.0, 0.0, u.length(), v.length()]], texel: 0.06, tw: 0, th: 0, ax: 0, ay: 0, albedo: al }; self.b.panel(&k, ch, al, !ridge_z); }
    }
}
