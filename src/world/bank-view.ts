// The hero view from the far bank of the creek: the design's own view, stepped back over the water with a longer lens.
// The home stays the subject (about half the picture's width), the creek fills the foreground. The same home always gets the same view.
export type P3 = [number, number, number];
export interface View { eye: P3; look: P3; fov: number }
export interface Bank { /** the design's hero */ eye: P3; look: P3; /** the home's box, metres */ lo: P3; hi: P3; ground(x: number, z: number): number; /** the water's surface, -Infinity where dry */ water(x: number, z: number): number }
const D = Math.PI / 180, ASPECT = 16 / 10, /* as in camera/track.ts and the gallery */ AZ = 44, FAR = 46;
export interface Found extends View { /** shares of the picture: the home's width, the water's area */ home: number; wet: number; turned: number; score: number }
export function bankView(o: Bank): Found | null {
  const cx = (o.lo[0] + o.hi[0]) / 2, cz = (o.lo[2] + o.hi[2]) / 2; const own = Math.atan2(o.eye[0] - o.look[0], o.eye[2] - o.look[2]); let best: Found | null = null;
  const top = new Float32Array(AZ), seg: number[][] = Array.from({ length: AZ }, () => []);
  for (const turn of [0, -5, 5, -10, 10, -16, 16, -22, 22, -30, 30]) {
    const a = own + turn * D, dx = Math.sin(a), dz = Math.cos(a); let crossed = false, since = 0;
    for (let s = 8; s < 58; s += 0.5) {
      const x = cx + dx * s, z = cz + dz * s, wet = o.water(x, z) > -99; if (wet) { crossed = true; since = 0; continue; } if (!crossed) continue; since += 0.5; if (since > 19) break; if (since < 1.5 || since % 1.5) continue;
      const g = o.ground(x, z); if (!Number.isFinite(g)) break; let near = false; for (let q = 0; q < 8; q++) if (o.water(x + 1.2 * Math.cos(q * 0.785), z + 1.2 * Math.sin(q * 0.785)) > -99) near = true; if (near) continue;
      // the home's outline as seen from here
      const toHome = Math.atan2(cx - x, cz - z); let l = 9, r = -9; for (const px of [o.lo[0], o.hi[0]]) for (const pz of [o.lo[2], o.hi[2]]) { let q = Math.atan2(px - x, pz - z) - toHome; q = Math.atan2(Math.sin(q), Math.cos(q)); l = Math.min(l, q); r = Math.max(r, q); } const mid = (l + r) / 2, half = Math.tan((r - l) / 2), dist = Math.hypot(cx - x, cz - z);
      for (const up of [1.5, 1.9, 2.3, 2.8, 3.4, 4]) {
        const ey = g + up; if (ey < 0.5) continue;
        for (let i = 0; i < AZ; i++) { // along each bearing: which parts of the view, from below, are water
          const b = toHome + mid + ((i + 0.5) / AZ - 0.5) * 62 * D, sx = Math.sin(b), sz = Math.cos(b); let m = -1.5; const list = seg[i]; list.length = 0;
          for (let d = 0.8; d < FAR; d += 0.25 + d * 0.012) { const px = x + sx * d, pz = z + sz * d; const w = o.water(px, pz), isWet = w > -99; const h = isWet ? w : o.ground(px, pz) + 0.12; const e = (h - ey) / d; if (e > m) { if (isWet) list.push(m, e); m = e; } } top[i] = m;
        }
        for (const share of [0.52, 0.47, 0.57]) {
          const T = Math.min(Math.tan(17 * D), Math.max(Math.tan(11 * D), half / share / ASPECT)), home = half / (T * ASPECT); if (home < 0.44 || home > 0.6) continue;
          for (const at of [0.05, 0.18, 0.31, 0.44, 0.56]) { // where the middle of the home sits above the picture's middle, in half heights
            const pitch = (o.lo[1] * 0.5 + o.hi[1] * 0.5 - ey) / dist - at * T; const roof = ((o.hi[1] - ey) / (dist - 4) - pitch) / T; if (roof > 0.8) continue;
            let area = 0; for (let i = 0; i < AZ; i++) { const q = Math.tan(((i + 0.5) / AZ - 0.5) * 62 * D) / (T * ASPECT); if (Math.abs(q) > 1) continue; const dq = 62 * D / AZ / (T * ASPECT) / 2; for (let k = 0; k < seg[i].length; k += 2) { const lo = Math.max(-1, (seg[i][k] - pitch) / T), hi = Math.min(1, (seg[i][k + 1] - pitch) / T); if (hi > lo) area += (hi - lo) / 2 * dq; } }
            const short = Math.max(0, 0.105 - area) + Math.max(0, area - 0.18); const score = short * 14 + Math.abs(turn) * 0.022 + Math.abs(home - 0.52) * 3 + Math.max(0, up - 2.3) * 0.22 + Math.max(0, at - 0.12) * 1.6 + dist * 0.004 + Math.max(0, 0.23 - T) * 12; // a very long lens flattens the place
            if (!best || score < best.score) { const b = toHome + mid, R = dist; best = { eye: [x, ey, z], look: [x + Math.sin(b) * R, ey + pitch * R, z + Math.cos(b) * R], fov: 2 * Math.atan(T) / D, home, wet: area, turned: turn, score }; }
          }
        }
      }
    }
  }
  return best;
}
/** 1 where something tall at a point would stand before the home or fill the picture's edge from close by; `r` is the radius of its crown. */
export function before(v: View, lo: P3, hi: P3, x: number, z: number, r: number) {
  const dx = x - v.eye[0], dz = z - v.eye[2], d = Math.hypot(dx, dz); if (d < r + 2.5) return 1; const aim = Math.atan2(v.look[0] - v.eye[0], v.look[2] - v.eye[2]); const rel = (px: number, pz: number) => { const q = Math.atan2(px - v.eye[0], pz - v.eye[2]) - aim; return Math.atan2(Math.sin(q), Math.cos(q)); };
  const a = rel(x, z), w = Math.asin(Math.min(1, r / d)); if (d < 19 && Math.abs(a) < Math.atan(Math.tan(v.fov / 2 * D) * ASPECT) + w) return 1; let l = 9, h = -9, far = 0; for (const px of [lo[0], hi[0]]) for (const pz of [lo[2], hi[2]]) { const q = rel(px, pz); l = Math.min(l, q); h = Math.max(h, q); far = Math.max(far, Math.hypot(px - v.eye[0], pz - v.eye[2])); }
  if (d < far && Math.abs(a) < 1.2 && d * Math.abs(Math.sin(a)) < r + 2) return 1; // the flight comes in along this line
  return d < far && a > l - w - 0.03 && a < h + w + 0.03 ? 1 : 0;
}
/** 1 where a tree would throw its shadow on the foreground of the view. `to`: level direction to the sun (x, z), `reach`: length of a shadow. */
export function shades(v: { eye: P3; look: P3 }, to: [number, number], reach: number, x: number, z: number, r: number): number {
  const L = Math.hypot(v.look[0] - v.eye[0], v.look[2] - v.eye[2]) || 1, fx = (v.look[0] - v.eye[0]) / L, fz = (v.look[2] - v.eye[2]) / L;
  for (let k = 0; k <= reach; k += 1.5) { const dx = x - to[0] * k - v.eye[0], dz = z - to[1] * k - v.eye[2], d = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx); if (d > 1 && d < 11 && side < d * 0.5 + r * 0.8) return 1; }
  return 0;
}
