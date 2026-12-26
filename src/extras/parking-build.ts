// What is built for the cars, as triangles by material: edging, the carport's steel frame and standing-seam roof, the garage of two containers with a bay between them.
// Local coordinates of parking-layout.ts: x to the right, z towards the side the cars come in from, y up from the ground. UVs are in metres with the grain along U.
import * as THREE from 'three';
import { BAY, BOX_L, BOX_W, type ParkingLayout, POST_X, POSTS_Z, ROOF } from './parking-layout';

type V = [number, number, number];
/** `in`: lit and mirrored by the picture taken under the roof; `out`: by the sky. */
export type Zone = 'in' | 'out';
export interface Piece { mat: string; zone: Zone; geo: THREE.BufferGeometry }
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export class Shop {
  private m = new Map<string, { p: number[]; n: number[]; u: number[] }>(); zone: Zone = 'out';
  private to(mat: string) { const k = `${this.zone}|${mat}`; let q = this.m.get(k); if (!q) this.m.set(k, q = { p: [], n: [], u: [] }); return q; }
  /** Four corners against the clock, seen from outside; normals per corner or flat. U runs along a to b unless `turn`. */
  quad(mat: string, a: V, b: V, c: V, d: V, n?: V[], turn = false, off: [number, number] = [0, 0]) {
    const q = this.to(mat), f = unit(cross(sub(b, a), sub(d, a))), e = unit(sub(b, a)), g = cross(f, e), N = n ?? [f, f, f, f], P = [a, b, c, d]; for (const i of [0, 1, 2, 0, 2, 3]) { q.p.push(...P[i]); q.n.push(...N[i]); const r = sub(P[i], a), u = dot(r, e) + off[0], v = dot(r, g) + off[1]; q.u.push(turn ? v : u, turn ? u : v); }
  }
  /** A bar from one point to another, w wide and h high (h along `up`), its long edges and ends broken by `b`. */
  bar(mat: string, from: V, to: V, w: number, h: number, b = 0.004, up: V = [0, 1, 0]) {
    const z = unit(sub(to, from)), x = unit(cross(up, z)), y = cross(z, x), L = Math.hypot(...sub(to, from)), o = Math.abs(from[0] * 3.7 + from[2] * 5.1 + from[1] * 1.3) % 3; const at = (u: number, v: number, t: number): V => add(add(add(from, x, u), y, v), z, t), dir = (u: number, v: number, t: number): V => add(add([x[0] * u, x[1] * u, x[2] * u], y, v), z, t);
    const A = w / 2, B = h / 2, a = A - b, c = B - b, ring: [number, number, V][] = [[A, -c, [1, 0, 0]], [A, c, [1, 0, 0]], [a, B, [0, 1, 0]], [-a, B, [0, 1, 0]], [-A, c, [-1, 0, 0]], [-A, -c, [-1, 0, 0]], [-a, -B, [0, -1, 0]], [a, -B, [0, -1, 0]]];
    for (let i = 0; i < 8; i++) { const [u0, v0, n0] = ring[i], [u1, v1, n1] = ring[(i + 1) % 8], m0 = dir(...n0), m1 = dir(...n1); this.quad(mat, at(u0, v0, b), at(u1, v1, b), at(u1, v1, L - b), at(u0, v0, L - b), [m0, m1, m1, m0], true, [i * 0.21, o]); }
    for (const [t, s] of [[0, -1], [L, 1]]) { const e = dir(0, 0, s), k = t + (s < 0 ? b : -b), P: V[] = [at(-a, -c, t), at(a, -c, t), at(a, c, t), at(-a, c, t)]; if (s > 0) this.quad(mat, P[0], P[1], P[2], P[3], [e, e, e, e]); else this.quad(mat, P[1], P[0], P[3], P[2], [e, e, e, e]);
      const S: [V, V, V][] = [[at(a, -c, t), at(a, c, t), dir(1, 0, 0)], [at(a, c, t), at(-a, c, t), dir(0, 1, 0)], [at(-a, c, t), at(-a, -c, t), dir(-1, 0, 0)], [at(-a, -c, t), at(a, -c, t), dir(0, -1, 0)]], O: [V, V][] = [[at(A, -c, k), at(A, c, k)], [at(a, B, k), at(-a, B, k)], [at(-A, c, k), at(-A, -c, k)], [at(-a, -B, k), at(a, -B, k)]]; S.forEach(([p, q, n], i) => { const [r, w2] = O[i]; if (s > 0) this.quad(mat, r, w2, q, p, [n, n, e, e]); else this.quad(mat, w2, r, p, q, [n, n, e, e]); }); }
  }
  /** A box by its corners. The long side is the grain. */
  box(mat: string, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, b = 0.004) { const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2; b = Math.min(b, dx / 3, dy / 3, dz / 3); if (dx >= dy && dx >= dz) this.bar(mat, [x0, cy, cz], [x1, cy, cz], dz, dy, b); else if (dz >= dy) this.bar(mat, [cx, cy, z0], [cx, cy, z1], dx, dy, b); else this.bar(mat, [cx, y0, cz], [cx, y1, cz], dz, dx, b, [1, 0, 0]); }
  /** A sheet: a cross-section of points (x along `ax`, height along `n`), drawn out along `L`. The outer side looks along n. */
  sheet(mat: string, prof: [number, number][], at: V, ax: V, n: V, L: V, thick = 0, under = mat) {
    const len = Math.hypot(...L), P = prof.map(([a, h]) => add(add(at, ax, a), n, h)), side = dot(cross(ax, unit(L)), n) > 0; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], c = add(b, L), d = add(a, L), w = Math.hypot(...sub(b, a)); if (w < 1e-6) continue; if (side) this.quad(mat, a, b, c, d, undefined, true, [prof[i][0], 0]); else this.quad(mat, b, a, d, c, undefined, true, [prof[i][0], 0]); if (thick) { const t = (p: V) => add(p, n, -thick); if (side) this.quad(under, t(b), t(a), t(d), t(c), undefined, true, [prof[i][0], 0]); else this.quad(under, t(a), t(b), t(c), t(d), undefined, true, [prof[i][0], 0]); } } void len;
  }
  /** A round pipe. */
  pipe(mat: string, pts: V[], r: number, seg = 10) { for (let k = 0; k < pts.length - 1; k++) { const a = pts[k], b = pts[k + 1], z = unit(sub(b, a)), x = unit(cross(Math.abs(z[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], z)), y = cross(z, x); const at = (i: number, p: V): [V, V] => { const t = i / seg * 2 * Math.PI, d: V = add([x[0] * Math.cos(t), x[1] * Math.cos(t), x[2] * Math.cos(t)], y, Math.sin(t)); return [add(p, d, r), d]; }; for (let i = 0; i < seg; i++) { const [p, n] = at(i, a), [q, m] = at(i + 1, a), [s] = at(i + 1, b), [t] = at(i, b); this.quad(mat, p, q, s, t, [n, m, m, n], true); } } }
  done(): Piece[] { return [...this.m].map(([k, q]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q.u, 2)); g.computeBoundingBox(); g.computeBoundingSphere(); const [zone, mat] = k.split('|'); return { mat, zone: zone as Zone, geo: g }; }); }
}
const wob = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7 + 1.3) * 43758.5453; return s - Math.floor(s); };

/** Boards or stones that hold the gravel, on the two sides and at the back. */
function edging(s: Shop, l: ParkingLayout, stone: boolean) {
  const hw = l.w / 2 + 0.06, hd = l.d / 2, runs: [V, V][] = [[[-hw, 0, hd], [-hw, 0, -hd - 0.1]], [[-hw + 0.09, 0, -hd - 0.02], [hw - 0.09, 0, -hd - 0.02]], [[hw, 0, -hd - 0.1], [hw, 0, hd]]];
  runs.forEach(([a, b], r) => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), e = unit(sub(b, a)); let t = 0, i = 0; while (t < L - 0.05) { const len = Math.min(L - t, stone ? 0.32 + 0.34 * wob(i, r) : 2.35), end = Math.min(L, L - (t + len) < 0.25 ? L : t + len), gap = stone ? 0.018 : 0.006, y = (stone ? 0.085 : 0.07) + 0.02 * (wob(i, r + 5) - 0.5), j = (wob(i, r + 9) - 0.5) * (stone ? 0.03 : 0.012), side: V = [-e[2] * j, 0, e[0] * j]; const p = add(add(a, e, t + gap), side), q = add(add(a, e, end - gap), side); s.bar(stone ? 'kerb' : 'sleeper', [p[0], y - 0.09, p[2]], [q[0], y - 0.09 + (wob(i, r + 3) - 0.5) * 0.012, q[2]], stone ? 0.15 + 0.05 * wob(i, r + 7) : 0.16, 0.2, stone ? 0.022 : 0.009); t = end; i++; } });
}
/** Roof of steel pans with standing seams: y is the sheet's upper face at the front and at the back. */
function seamRoof(s: Shop, x0: number, x1: number, zf: number, zb: number, yf: number, yb: number, mat: string, trim: string) {
  const L: V = [0, yb - yf, zb - zf], n = unit(cross([1, 0, 0], [0, yf - yb, zf - zb])) as V, up: V = n[1] < 0 ? [-n[0], -n[1], -n[2]] : n, w = x1 - x0, k = Math.round(w / 0.42), p = w / k, prof: [number, number][] = [[0, 0]]; for (let i = 1; i < k; i++) { const x = i * p; prof.push([x - 0.006, 0], [x - 0.005, 0.034], [x - 0.009, 0.038], [x + 0.009, 0.038], [x + 0.005, 0.034], [x + 0.006, 0]); } prof.push([w, 0]);
  s.zone = 'out'; s.sheet(mat, prof, [x0, yf, zf], [1, 0, 0], up, L); s.zone = 'in'; { // seen from below: flat ribbed sheet
    const q: [number, number][] = []; for (let x = 0, i = 0; x < w - 1e-6; x += 0.1, i++) { const a = x, b = Math.min(w, x + 0.1); q.push([a, 0], [Math.min(b, a + 0.052), 0], [Math.min(b, a + 0.060), 0.022], [Math.min(b, a + 0.092), 0.022]); } q.push([w, 0]); const at: V = add([x0, yf, zf], up, -0.045), D: V = [-up[0], -up[1], -up[2]]; s.sheet('backer', q.map(([a, h]) => [a, h] as [number, number]), at, [1, 0, 0], D, L); }
  s.zone = 'out'; const f = (a: V, b: V, h = 0.15) => s.bar(trim, add(a, up, -h / 2 + 0.03), add(b, up, -h / 2 + 0.03), 0.018, h, 0.003, up); const e = 0.009; f([x0 - e, yf, zf], [x0 - e, yb, zb]); f([x1 + e, yf, zf], [x1 + e, yb, zb]); f([x0 - 2 * e, yf, zf + e], [x1 + 2 * e, yf, zf + e]);
  // gutter along the low edge and its pipe
  const g = 0.062, c: [number, number] = [yb - 0.045, zb - g - 0.012], seg = 7; for (const r of [g, g - 0.004]) for (let i = 0; i < seg; i++) { const A = (i / seg - 1) * Math.PI, B = ((i + 1) / seg - 1) * Math.PI, P = (t: number, x: number): V => [x, c[0] + Math.sin(t) * r, c[1] + Math.cos(t) * r], N = (t: number): V => [0, Math.sin(t), Math.cos(t)], M = (t: number): V => [0, -Math.sin(t), -Math.cos(t)]; if (r === g) s.quad('steel_galvanized', P(A, x1), P(B, x1), P(B, x0), P(A, x0), [N(A), N(B), N(B), N(A)], true); else s.quad('steel_galvanized', P(B, x1), P(A, x1), P(A, x0), P(B, x0), [M(B), M(A), M(A), M(B)], true); }
  for (const x of [x0, x1]) for (let i = 0; i < seg; i++) { const A = (i / seg - 1) * Math.PI, B = ((i + 1) / seg - 1) * Math.PI, P = (t: number): V => [x, c[0] + Math.sin(t) * g, c[1] + Math.cos(t) * g], m: V = [x, c[0], c[1]]; for (const o of [0, 1]) { const a = P(o ? A : B), b = P(o ? B : A); s.quad('steel_galvanized', m, a, b, m, (x === x0) === !o ? undefined : undefined); } }
  s.pipe('steel_galvanized', [[x0 + 0.22, c[0] - g + 0.01, c[1]], [x0 + 0.22, c[0] - g - 0.12, c[1]], [x0 + 0.22, c[0] - g - 0.30, c[1] + 0.12], [x0 + 0.22, 0.22, c[1] + 0.12], [x0 + 0.22, 0.10, c[1] - 0.02]], 0.036, 12);
}

export interface Built { pieces: Piece[]; /** lamps: place, lumens */ lamps: { p: V; lm: number }[]; /** cargo doors: x of the middle of the box, z of the end */ doors: { x: number; z: number; back: boolean }[] }
export function build(l: ParkingLayout, stone: boolean): Built {
  const s = new Shop(), hw = l.w / 2, hd = l.d / 2, lamps: Built['lamps'] = [], doors: Built['doors'] = [];
  if (l.kind === 'pad') { edging(s, l, stone); return { pieces: s.done(), lamps, doors }; }
  if (l.kind === 'carport') {
    edging(s, l, stone); const { yf, yb } = ROOF.carport, yAt = (z: number) => yb + (yf - yb) * (z + hd) / l.d; seamRoof(s, -hw, hw, hd, -hd, yf, yb, 'roof', 'roof'); s.zone = 'in';
    const PUR = 0.10, BEAM = 0.18, under = (z: number) => yAt(z) - 0.07;
    for (const x of [-POST_X, POST_X]) { for (const z of POSTS_Z) { const top = under(z) - PUR - BEAM; s.bar('frame', [x, 0.015, z], [x, top + 0.01, z], 0.1, 0.1, 0.006, [1, 0, 0]); s.box('frame', x - 0.11, 0.045, z - 0.11, x + 0.11, 0.057, z + 0.11, 0.002); s.box('concrete_smooth', x - 0.17, -0.3, z - 0.17, x + 0.17, 0.045, z + 0.17, 0.012); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.pipe('steel_galvanized', [[x + a * 0.08, 0.05, z + b * 0.08], [x + a * 0.08, 0.078, z + b * 0.08]], 0.011, 6);
        const k = z > 0 ? -1 : 1; s.bar('frame', [x, top - 0.55, z + k * 0.04], [x, under(z + k * 0.6) - PUR - BEAM + 0.02, z + k * 0.6], 0.05, 0.05, 0.004); }
      // I-beam along the slope
      const a = -hd + 0.06, b = hd - 0.08, h = (z: number) => under(z) - PUR; for (const [o, w, t] of [[-0.006, 0.09, 0.012], [-BEAM / 2, 0.008, BEAM - 0.02], [-BEAM + 0.006, 0.09, 0.012]] as const) s.bar('frame', [x, h(a) + o, a], [x, h(b) + o, b], w, t, 0.002); }
    for (let i = 0; i < 6; i++) { const z = -hd + 0.12 + i * (l.d - 0.26) / 5, y = under(z); s.bar('frame', [-hw + 0.03, y - PUR / 2, z], [hw - 0.03, y - PUR / 2, z], 0.012, PUR, 0.002); s.bar('frame', [-hw + 0.03, y - 0.005, z + 0.022], [hw - 0.03, y - 0.005, z + 0.022], 0.045, 0.008, 0.002); s.bar('frame', [-hw + 0.03, y - PUR + 0.004, z + 0.022], [hw - 0.03, y - PUR + 0.004, z + 0.022], 0.045, 0.008, 0.002); }
    for (const x of [-1.45, 1.45]) { const z = 0.35, y = under(z) - PUR; s.box('frame', x - 0.62, y - 0.045, z - 0.045, x + 0.62, y, z + 0.045, 0.006); s.box('emit_strip', x - 0.6, y - 0.058, z - 0.032, x + 0.6, y - 0.045, z + 0.032, 0.004); lamps.push({ p: [x, y - 0.07, z], lm: 1500 }); }
    return { pieces: s.done(), lamps, doors };
  }
  // ---- the garage
  const y0 = 0.06, H = 2.896, cx = BAY / 2 + BOX_W / 2; const { side, front, back, yf, yb } = ROOF.garage;
  for (const m of [-1, 1]) {
    const x0 = m * cx - BOX_W / 2, x1 = m * cx + BOX_W / 2, zf = hd - 0.178, zb = -hd; doors.push({ x: m * cx, z: hd, back: false });
    // corrugated walls between rails and posts, facing out and into the bay; the back wall
    const wall = (a: V, ax: V, n: V, L: number, zone: Zone) => { s.zone = zone; const P = 0.278, prof: [number, number][] = [], q = Math.floor(L / P), r = (L - q * P) / 2; prof.push([0, -0.036]); for (let i = 0; i < q; i++) { const o = r + i * P; prof.push([o, -0.036], [o + 0.068, 0], [o + 0.140, 0], [o + 0.208, -0.036]); } prof.push([L, -0.036]); s.sheet('shell', prof, a, ax, n, [0, H - 0.16 - 0.06, 0]); };
    const lo = y0 + 0.16; for (const o of [-1, 1]) { const x = o < 0 ? x0 : x1, zone: Zone = o === -m ? 'in' : 'out'; wall([x - o * 0.012, lo, zb + 0.05], [0, 0, 1], [o, 0, 0], zf - zb - 0.05, zone); s.zone = zone; s.box('shell', x - 0.06 * (o > 0 ? 1 : 0), y0 + H - 0.06, zb + 0.1, x + 0.06 * (o < 0 ? 1 : 0), y0 + H, zf, 0.006); s.box('shell', x - 0.05 * (o > 0 ? 1 : 0), y0, zb + 0.1, x + 0.05 * (o < 0 ? 1 : 0), y0 + 0.16, zf, 0.006); }
    s.zone = 'out'; wall([x1 - 0.12, lo, zb + 0.014], [-1, 0, 0], [0, 0, -1], BOX_W - 0.24, 'out'); for (const x of [x0, x1 - 0.13]) s.box('shell', x, y0, zb, x + 0.13, y0 + H, zb + 0.12, 0.012); s.box('shell', x0 + 0.13, y0 + H - 0.1, zb, x1 - 0.13, y0 + H, zb + 0.08, 0.006); s.box('shell', x0 + 0.13, y0, zb, x1 - 0.13, y0 + 0.14, zb + 0.08, 0.006);
    for (const x of [x0 - 0.002, x1 - 0.176]) for (const y of [y0, y0 + H - 0.118]) s.box('shell', x, y, zb - 0.004, x + 0.178, y + 0.118, zb + 0.16, 0.012); // corner fittings
    s.quad('shell', [x0, y0 + H - 0.012, hd - 0.1], [x1, y0 + H - 0.012, hd - 0.1], [x1, y0 + H - 0.012, zb + 0.05], [x0, y0 + H - 0.012, zb + 0.05]); for (const z of [zb + 0.35, 0, hd - 0.45]) s.box('concrete_smooth', x0 + 0.05, -0.25, z - 0.2, x1 - 0.05, y0, z + 0.2, 0.012);
    // short posts that carry the roof over the box
    const yAt = (z: number) => yb + (yf - yb) * (z + hd + back) / (l.d + front + back) - 0.07 - 0.14; for (const x of [x0 + 0.09, x1 - 0.09]) for (const z of [hd - 0.1, -hd + 0.09]) s.bar('frame', [x, y0 + H - 0.005, z], [x, yAt(z) + 0.01, z], 0.09, 0.09, 0.005, [1, 0, 0]);
  }
  seamRoof(s, -hw - side, hw + side, hd + front, -hd - back, yf, yb, 'roof', 'roof'); const slope = (yf - yb) / (l.d + front + back), yAt = (z: number) => yb + slope * (z + hd + back) - 0.07; s.zone = 'in';
  for (const x of [-hw + 0.09, -BAY / 2 - 0.09, BAY / 2 + 0.09, hw - 0.09]) s.bar('frame', [x, yAt(-hd - back + 0.05) - 0.07, -hd - back + 0.05], [x, yAt(hd + front - 0.06) - 0.07, hd + front - 0.06], 0.08, 0.14, 0.004);
  for (let i = 0; i < 7; i++) { const z = -hd - back + 0.1 + i * (l.d + front + back - 0.22) / 6; s.bar('frame', [-hw - side + 0.04, yAt(z) - 0.035, z], [hw + side - 0.04, yAt(z) - 0.035, z], 0.05, 0.07, 0.003); }
  // the bay: slab, back wall, front with two sectional doors
  const B = BAY / 2; s.box('floor_concrete', -B, -0.2, -hd, B, 0.05, hd + 0.12, 0.012); const zw = -hd + 0.03, top = yAt(zw) - 0.1; for (const [z, zone, n] of [[zw - 0.03, 'out', -1], [zw + 0.03, 'in', 1]] as const) { s.zone = zone; const a: V = [-B, 0.06, z], b: V = [B, 0.06, z], c: V = [B, top, z], d: V = [-B, top, z]; if (n > 0) s.quad('plywood_birch', a, b, c, d); else s.quad('clad', b, a, d, c); }
  const zd = hd - 0.14, P = 0.1, head = 2.36, top2 = yAt(zd) - 0.1; s.zone = 'out'; for (const x of [-B + P / 2, 0, B - P / 2]) s.box('frame', x - P / 2, 0.05, zd - 0.06, x + P / 2, top2 + 0.05, zd + 0.06, 0.006); s.box('frame', -B, head, zd - 0.06, B, head + 0.12, zd + 0.06, 0.006); s.box('frame', -B, top2, zd - 0.05, B, top2 + 0.08, zd + 0.05, 0.004);
  for (const m of [-1, 1]) { // glass over the doors, so that daylight falls in under the roof
    const a = m < 0 ? -B + P : P / 2, b = m < 0 ? -P / 2 : B - P; s.quad('glass_clear', [a, head + 0.12, zd], [b, head + 0.12, zd], [b, top2, zd], [a, top2, zd]); for (let i = 1; i < 3; i++) { const x = a + (b - a) * i / 3; s.box('frame', x - 0.018, head + 0.12, zd - 0.025, x + 0.018, top2, zd + 0.025, 0.003); }
    // four sections: frames of aluminium, the lowest closed, the others glazed in four lights
    const h = (head - 0.055) / 4, z = zd - 0.02; for (let r = 0; r < 4; r++) { const y = 0.055 + r * h, g = 0.004, T = 0.045; s.box('door', a + 0.004, y + g, z - T / 2, b - 0.004, y + 0.062, z + T / 2, 0.004); s.box('door', a + 0.004, y + h - 0.058, z - T / 2, b - 0.004, y + h - g, z + T / 2, 0.004); const n = 4; for (let i = 0; i <= n; i++) { const w = i % n ? 0.045 : 0.075, x = a + 0.004 + (b - a - 0.008 - w) * i / n; s.box('door', x, y + 0.06, z - T / 2 + 0.002, x + w, y + h - 0.056, z + T / 2 - 0.002, 0.003); }
      if (r) s.quad('glass_clear', [a + 0.05, y + 0.06, z], [b - 0.05, y + 0.06, z], [b - 0.05, y + h - 0.056, z], [a + 0.05, y + h - 0.056, z]); else s.box('door', a + 0.05, y + 0.058, z - 0.012, b - 0.05, y + h - 0.054, z + 0.012, 0.002); }
    s.box('rubber_black', a, 0.045, z - 0.025, b, 0.06, z + 0.025, 0.003); s.box('frame', (a + b) / 2 - 0.09, 0.055 + 0.03, z + 0.022, (a + b) / 2 + 0.09, 0.055 + 0.045, z + 0.05, 0.003); }
  for (const m of [-1, 1]) { const x = m * (B + BOX_W / 2), y = 3.12, z = hd + 0.06; s.box('frame', x - 0.05, y - 0.06, z - 0.07, x + 0.05, y + 0.06, z, 0.006); void y; }
  s.zone = 'in'; for (const x of [-1.45, 1.45]) { const y = yAt(0.2) - 0.09; s.box('frame', x - 0.62, y - 0.045, 0.155, x + 0.62, y, 0.245, 0.006); s.box('emit_strip', x - 0.6, y - 0.058, 0.168, x + 0.6, y - 0.045, 0.232, 0.004); lamps.push({ p: [x, y - 0.07, 0.2], lm: 2000 }); }
  return { pieces: s.done(), lamps, doors };
}
export { BOX_L };
