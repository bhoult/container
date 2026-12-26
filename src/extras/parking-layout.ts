// Where the cars stand: finds the place for a gravel pad, a carport or a garage beside any home in any landscape. Pure arithmetic: no three.js, no loading, the same answer every time.
//   layoutParking(site, kind) -> ParkingLayout | null     what is really built, where, with its roof edge, cars, link to the way, walk to the door, quantities and a sentence for the visitor
//   Parked                    the same as the land sees it: distances for painting, planting and snow
// Local coordinates of a place: x to the right, z towards the side the cars come in from; `turn` is the angle about y as in three.js.
import type { ParkingKind } from '../state';
import { clamp, rectDist, smooth } from '../world/noise';
import { type Plot, type Rect, Way } from '../world/plot';

export type Built = Exclude<ParkingKind, 'none'>;
export type P3 = [number, number, number];
/** x, z of the middle, turn, half sizes, bottom and top. */
export interface Block { x: number; z: number; turn: number; hx: number; hz: number; y0: number; y1: number }
export interface CarSpot { x: number; z: number; turn: number }
export interface ParkingLayout {
  /** what was asked for, and what there is room or reason for */ asked: Built; kind: Built;
  /** the rectangle: middle, turn, width and depth in metres, height of what stands on it */ x: number; z: number; turn: number; w: number; d: number; h: number;
  /** gravel from the way to the mouth: x, z, half width */ link: [number, number, number][]; /** trodden line towards the front door */ walk: [number, number, number][];
  /** cars, nose towards local +z of `turn` */ cars: CarSpot[]; /** what one bumps into (cars included) */ blocks: Block[];
  /** roof edge in world coordinates, a closed line: front left, front right, back right, back left (empty for a pad) */ edge: P3[]; /** underside of the roof at its lowest */ under: number;
  /** world rectangle round it all */ bounds: Rect;
  amounts: Amounts; /** for the panel, '' when it is simply what was asked for */ note: string;
}
/** Approximate quantities, metres and square metres. */
export interface Amounts { gravel: number; roof: number; posts: number; containers20: number; doors: number; edging: number; slab: number; lamps: number }
export interface Site {
  plot: Plot; /** the design file, and the box round the home */ design: any; lo: number[]; hi: number[];
  /** the whole way with the footpath to the door: x, z, half width */ way: [number, number, number][]; /** the ground made level round the home (BiomeDef.pad); outside it the land may rise or fall */ level?: Rect;
  height(x: number, z: number): number; water(x: number, z: number): number; /** x, z, radius, height of stones that the place itself has put there */ rocks: ArrayLike<number>;
  /** sizes of models, for garden things: width and depth */ size?(m: string): [number, number] | null;
}

/** Outer sizes: gravel for a pad, roof for a carport, two 20 ft containers and the bay for a garage. */
export const SIZE: Record<Built, { w: number; d: number; h: number }> = { pad: { w: 6.4, d: 6.0, h: 1.9 }, carport: { w: 6.0, d: 5.8, h: 3.15 }, garage: { w: 10.676, d: 6.058, h: 3.75 } };
export const BAY = 5.8, BOX_W = 2.438, BOX_L = 6.058;
/** Roof of each kind: overhang beyond the rectangle at the sides, front and back, height of the sheet at the front and at the back. */
export const ROOF = { carport: { side: 0, front: 0, back: 0, yf: 3.05, yb: 2.62 }, garage: { side: 0.18, front: 0.75, back: 0.2, yf: 3.72, yb: 3.24 } };
const R = 5.4; // turning circle of a family car, middle of the lane
const LANE = 1.45, MOUTH = 2.65;

export const toWorld = (p: { x: number; z: number; turn: number }, x: number, z: number): [number, number] => { const c = Math.cos(p.turn), s = Math.sin(p.turn); return [p.x + x * c + z * s, p.z - x * s + z * c]; };
export const toLocal = (p: { x: number; z: number; turn: number }, x: number, z: number): [number, number] => { const c = Math.cos(p.turn), s = Math.sin(p.turn), a = x - p.x, b = z - p.z; return [a * c - b * s, a * s + b * c]; };
/** Distance to a turned rectangle, negative inside. */
export const blockDist = (b: { x: number; z: number; turn: number; hx: number; hz: number }, x: number, z: number) => { const [u, v] = toLocal(b, x, z); return rectDist(u, v, [-b.hx, -b.hz, b.hx, b.hz]); };

const boxRect = (c: any): Rect => { const L = c.stand ? 2.896 : c.size === 20 ? BOX_L : 12.192; return c.dir === 'x' ? [c.x, c.z, c.x + L, c.z + BOX_W] : [c.x, c.z, c.x + BOX_W, c.z + L]; };
const has = (r: ArrayLike<number>, x: number, z: number) => x > r[0] && x < r[2] && z > r[1] && z < r[3];
const isCar = (m: string) => /^car_/.test(m);
/** A home whose design has a roof, or a floor above, over a car of its own. */
export function coveredByDesign(d: any): boolean { return (d.items ?? []).some((i: any) => isCar(i.m) && ((d.roofs ?? []).some((r: any) => has(r.rect, i.p[0], i.p[2])) || d.containers.some((c: any) => c.y > 1.8 && has(boxRect(c), i.p[0], i.p[2])))); }
/** Index in design.items of a car that only stands on the ground beside the home: it goes when the visitor chooses a place for the cars. */
export function looseCars(d: any): number[] { return coveredByDesign(d) ? [] : (d.items ?? []).flatMap((i: any, k: number) => isCar(i.m) ? [k] : []); }

interface Pane { x: number; z: number; nx: number; nz: number; half: number; low: boolean; glass: number }
const NORMAL: Record<string, [number, number]> = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
/** What the home itself takes up on the ground or over it. `roomy`: walls, roofs and decks, which want distance; `small`: garden things, steps, posts. */
export function taken(s: Pick<Site, 'design' | 'size'>): { roomy: Rect[]; small: Rect[]; panes: Pane[] } {
  const d = s.design, roomy: Rect[] = d.containers.map(boxRect), small: Rect[] = [], panes: Pane[] = [], loose = looseCars(d);
  for (const r of d.roofs ?? []) { roomy.push([...r.rect] as Rect); for (const p of r.posts ?? []) small.push([p[0] - 0.1, p[1] - 0.1, p[0] + 0.1, p[1] + 0.1]); }
  for (const k of d.decks ?? []) { roomy.push([...k.rect] as Rect); const n = Math.max(0, Math.ceil((k.y ?? 0) / 0.17) - 1) * 0.3 + 0.35, [a, b, c, e] = k.rect; if (k.y < 1.8) for (const q of k.steps ?? []) small.push(q === 'south' ? [a, e, c, e + n] : q === 'north' ? [a, b - n, c, b] : q === 'east' ? [c, b, c + n, e] : [a - n, b, a, e]); }
  for (const t of d.steel ?? []) for (const p of [t.from, t.to]) if (p[1] < 1.5) small.push([p[0] - 0.2, p[2] - 0.2, p[0] + 0.2, p[2] + 0.2]);
  (d.items ?? []).forEach((i: any, k: number) => { if (i.on !== 'ground' && !isCar(i.m) || loose.includes(k)) return; const [w, e] = s.size?.(i.m) ?? [1.6, 1.6], a = (i.r ?? 0) * Math.PI / 180, c = Math.abs(Math.cos(a)), q = Math.abs(Math.sin(a)), kx = i.s?.[0] ?? 1, kz = i.s?.[2] ?? 1, hx = (w * kx * c + e * kz * q) / 2, hz = (w * kx * q + e * kz * c) / 2; small.push([i.p[0] - hx, i.p[2] - hz, i.p[0] + hx, i.p[2] + hz]); });
  for (const o of d.openings ?? []) { if (o.type === 'open') continue; const c = d.containers.find((q: any) => q.id === o.c); if (!c) continue; const b = boxRect(c), [nx, nz] = NORMAL[o.side], m = (o.span[0] + o.span[1]) / 2, x = nx > 0 ? b[2] : nx < 0 ? b[0] : m, z = nz > 0 ? b[3] : nz < 0 ? b[1] : m; if (d.containers.some((q: any) => q !== c && Math.abs(q.y - c.y) < 1 && has(boxRect(q), x + nx * 0.3, z + nz * 0.3))) continue; const w = Math.abs(o.span[1] - o.span[0]); panes.push({ x, z, nx, nz, half: w / 2, low: c.y < 1.8, glass: o.type === 'door' && !/glass/.test(o.style ?? '') ? 0.4 : w * (o.frosted || /frosted/.test(o.style ?? '') ? 0.15 : 1) }); }
  return { roomy, small, panes };
}

/** Shortest way of a car from one pose to another with one turning circle (Dubins). Angles from +x towards +z. Points every half metre. */
export function drive(x0: number, z0: number, a0: number, x1: number, z1: number, a1: number, r = R): { len: number; bend: number; pts(): [number, number][] } | null {
  const T = Math.PI * 2, m = (v: number) => ((v % T) + T) % T, dx = (x1 - x0) / r, dz = (z1 - z0) / r, D = Math.hypot(dx, dz), th = Math.atan2(dz, dx), a = m(a0 - th), b = m(a1 - th); const sa = Math.sin(a), sb = Math.sin(b), ca = Math.cos(a), cb = Math.cos(b), cab = Math.cos(a - b);
  let best: [number, number, number, number, number] | null = null, len = 1e9; const put = (t: number, p: number, q: number, k0: number, k1: number) => { const l = t + p + q; if (l < len) { len = l; best = [t, p, q, k0, k1]; } };
  { const s = 2 + D * D - 2 * cab + 2 * D * (sa - sb); if (s >= 0) { const e = Math.atan2(cb - ca, D + sa - sb); put(m(-a + e), Math.sqrt(s), m(b - e), 1, 1); } }
  { const s = 2 + D * D - 2 * cab + 2 * D * (sb - sa); if (s >= 0) { const e = Math.atan2(ca - cb, D - sa + sb); put(m(a - e), Math.sqrt(s), m(-b + e), -1, -1); } }
  { const s = -2 + D * D + 2 * cab + 2 * D * (sa + sb); if (s >= 0) { const p = Math.sqrt(s), e = Math.atan2(-ca - cb, D + sa + sb) - Math.atan2(-2, p); put(m(-a + e), p, m(-m(b) + e), 1, -1); } }
  { const s = -2 + D * D + 2 * cab - 2 * D * (sa + sb); if (s >= 0) { const p = Math.sqrt(s), e = Math.atan2(ca + cb, D - sa - sb) - Math.atan2(2, p); put(m(a - e), p, m(b - e), -1, 1); } }
  if (!best) return null; const [t, p, q, k0, k1] = best as [number, number, number, number, number]; const points = () => { const pts: [number, number][] = []; let x = x0, z = z0, h = a0;
  const go = (l: number, k: number) => { const n = Math.max(1, Math.ceil(l * r / 0.5)), s = l * r / n; if (l < 1e-6) return; for (let i = 0; i < n; i++) { h += k * s / r / 2; x += Math.cos(h) * s; z += Math.sin(h) * s; h += k * s / r / 2; pts.push([x, z]); } };
  pts.push([x, z]); go(t, k0); go(p, 0); go(q, k1); return pts; }; return { len: len * r, bend: t + q, pts: points };
}

/** Strips that a place keeps free for people: the way from the home to the lake's jetty and to the creek. x, z, half width; x counts towards the side the drive comes from. */
const KEEP: Record<string, [number, number, number][]> = { lake: [[1.5, 5, 1.2], [-1, 14, 1.2], [-5.5, 27, 1.8]], creek: [[0, 5, 1.2], [-4, 15, 1.6]] };

export function layoutParking(s: Site, asked: ParkingKind, biome = ''): ParkingLayout | null {
  if (asked === 'none') return null; const own = coveredByDesign(s.design); const kinds: Built[] = own ? ['pad'] : asked === 'garage' ? ['garage', 'carport', 'pad'] : asked === 'carport' ? ['carport', 'pad'] : ['pad'];
  const land = survey(s, biome); for (const k of kinds) { const l = search(s, land, k); if (l) { l.asked = asked; l.note = say(asked, k, own); return l; } } return null;
}
function say(asked: Built, got: Built, own: boolean): string {
  if (own) return asked === 'pad' ? 'This home has a covered place for its own car, so this one is for guests.' : 'This home already has a covered place for the car. A second roof would only take light and ground, so here is an open place for guests.';
  if (got === asked) return ''; const why = asked === 'garage' ? 'There is no room for a garage beside this home here' : 'There is no room for a carport beside this home here'; return `${why}, so it is ${got === 'carport' ? 'a carport' : 'an open gravel place'} instead.`;
}
/** For the panel when nothing at all fits. */
export const NO_ROOM = 'There is no level, dry ground for cars beside this home here.';

interface Land { half: number; n: number; /** metres to walls, roofs, decks */ roomy: Float32Array; /** metres to steps, garden things, stones */ small: Float32Array; /** 1 where level and dry */ good: Uint8Array; /** 1 where a car can still drive */ pass: Uint8Array; /** metres to the way and to strips kept free */ lane: Float32Array; /** metres on foot to the front door, round the walls and the water */ foot: Float32Array; panes: Pane[]; way: Way; door: { x: number; z: number; dx: number; dz: number }; views: P3[] }
const CELL = 0.5;
function survey(s: Site, biome: string): Land {
  const half = 38, n = Math.round(2 * half / CELL) + 1, { roomy, small, panes } = taken(s); const A = new Float32Array(n * n).fill(99), B = new Float32Array(n * n).fill(99), good = new Uint8Array(n * n), pass = new Uint8Array(n * n), lane = new Float32Array(n * n); for (let i = 0; i + 3 < s.rocks.length; i += 4) { const [x, z, r] = [s.rocks[i], s.rocks[i + 1], s.rocks[i + 2]]; if (Math.abs(x) < half && Math.abs(z) < half && s.rocks[i + 3] > 0.12) small.push([x - r, z - r, x + r, z + r]); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * CELL - half, z = j * CELL - half, o = j * n + i; let a = 99, b = 99; for (const r of roomy) a = Math.min(a, rectDist(x, z, r)); for (const r of small) b = Math.min(b, rectDist(x, z, r)); A[o] = a; B[o] = b; const h = s.height(x, z), dry = s.water(x, z) < h - 0.05; good[o] = dry && Math.abs(h) < 0.07 && (!s.level || rectDist(x, z, s.level) <= 0) ? 1 : 0; pass[o] = dry && Math.abs(h) < 0.6 ? 1 : 0; }
  const views: P3[] = []; for (const c of s.design.containers) { const [a, b, e, f] = boxRect(c), y0 = c.y + 0.4, y1 = c.y + 2.7; for (const x of [a, (a + e) / 2, e]) for (const z of [b, (b + f) / 2, f]) if (x === a || x === e || z === b || z === f) for (const y of [y0, y1]) views.push([x, y, z]); }
  const side = s.way.length && s.way[Math.max(0, s.way.length - 4)][0] < 0 ? -1 : 1; const way = new Way(s.way), keep = new Way((KEEP[biome] ?? []).map(([x, z, w]) => [x * side, z, w])); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (good[j * n + i]) { const x = i * CELL - half, z = j * CELL - half; lane[j * n + i] = Math.min(way.dist(x, z, 3), keep.dist(x, z, 3) + 0.15); }
  const foot = new Float32Array(n * n).fill(1e3), D = s.plot.door, shut = s.design.containers.filter((c: any) => c.y < 1.8).map(boxRect) as Rect[], wall = new Uint8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * n + i; wall[o] = !pass[o] || shut.some(r => rectDist(i * CELL - half, j * CELL - half, r) < 0.2) ? 1 : 0; }
  { const i = Math.round((D.x + D.dx * 0.8 + half) / CELL), j = Math.round((D.z + D.dz * 0.8 + half) / CELL); foot[j * n + i] = 0; const q = CELL * Math.SQRT2; // distances swept over the grid from its four corners until nothing changes
    for (let k = 0, more = true; more && k < 24; k++) { more = false; const a = k & 1 ? -1 : 1, b = k & 2 ? -1 : 1; for (let v = 1; v < n - 1; v++) for (let u = 1; u < n - 1; u++) { const x = a > 0 ? u : n - 1 - u, z = b > 0 ? v : n - 1 - v, o = z * n + x; if (wall[o]) continue; const m = Math.min(foot[o - a] + CELL, foot[o - b * n] + CELL, foot[o - a - b * n] + q, foot[o + a - b * n] + q); if (m < foot[o] - 1e-3) { foot[o] = m; more = true; } } if (k < 4) more = true; } }
  return { half, n, roomy: A, small: B, good, pass, lane, foot, panes, way, door: s.plot.door, views };
}
const at = (L: Land, A: ArrayLike<number>, x: number, z: number) => { const i = Math.round((x + L.half) / CELL), j = Math.round((z + L.half) / CELL); return i < 0 || j < 0 || i >= L.n || j >= L.n ? 0 : A[j * L.n + i]; };

interface Spot { x: number; z: number; turn: number; cost: number }
/** The four ways a place may face: cos and sin of its turn. */ const FACE = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/** Every metre and every quarter turn is looked at, cheap questions first; then the best ones are tried with a drive from the way, and the winner is moved by half metres. */
function search(s: Site, L: Land, kind: Built): ParkingLayout | null {
  const { w, d, h } = SIZE[kind], solid = kind !== 'pad', hw = w / 2, hd = d / 2, front = kind === 'garage' ? 1.6 : 0.8, farWall = kind === 'garage' ? 3 : solid ? 2.4 : 1.6; const [ex, ey, ez] = s.plot.hero.eye, [lx, , lz] = s.plot.hero.look, vl = Math.hypot(lx - ex, lz - ez) || 1, vx = (lx - ex) / vl, vz = (lz - ez) / vl, WIDE = 0.62; // tangent of the picture's half width
  const D = L.door, stand = { x: D.x + D.dx * 1.5, z: D.z + D.dz * 1.5 }, low = s.design.containers.filter((c: any) => c.y < 1.8).map(boxRect) as Rect[];
  const net = (nx: number, nz: number, m: number) => { const o: [number, number][] = []; for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) o.push([(2 * i / nx - 1) * (hw + m), (2 * j / nz - 1) * (hd + m)]); return o; }, rough = net(2, 2, 0.3), fine = net(Math.ceil(w), Math.ceil(d), 0.3);
  const free = (cx: number, cz: number, c: number, q: number, pts: [number, number][]) => { for (const [u, v] of pts) { const x = cx + u * c + v * q, z = cz - u * q + v * c; if (at(L, L.roomy, x, z) < farWall || at(L, L.small, x, z) < 0.7 || at(L, L.lane, x, z) < 0.5) return false; } return true; };
  const judge = (cx: number, cz: number, f: number): Spot | null => {
    const room = at(L, L.roomy, cx, cz); if (room < Math.min(hw, hd) + farWall || room > 26) return null; const [c, q] = FACE[f]; if (!free(cx, cz, c, q, rough)) return null; const p = { x: cx, z: cz, turn: f * Math.PI / 2 }, X = q ? hd : hw, Z = q ? hw : hd, box: Rect = [cx - X, cz - Z, cx + X, cz + Z]; if (rectDist(ex, ez, box) < 3) return null; const walk = rectDist(stand.x, stand.z, box); if (walk < 0.9) return null; const [ux, uz] = toWorld(p, 0, hd + 0.8), feet = at(L, L.foot, ux, uz) - (solid ? 0 : hd); if (feet > 32) return null; let cost = 0;
    const P = rough.map(([u, v]) => [cx + u * c + v * q, cz - u * q + v * c]);
    // the views out of the home
    for (const o of L.panes) { const t0 = (cx - o.x) * o.nx + (cz - o.z) * o.nz; if (t0 < -hw || t0 > 40) continue; let near = 99, cover = 0; for (const [x, z] of P) { const t = (x - o.x) * o.nx + (z - o.z) * o.nz, l = Math.abs((x - o.x) * o.nz - (z - o.z) * o.nx); if (t > 0.1 && l < o.half + 0.4 + t * 0.55) { near = Math.min(near, t); cover++; } } if (near > 40) continue; if (o.low && o.glass > 0.8 && near < (solid ? 6 : 4.2)) return null; cost += o.glass * (o.low ? 1 : 0.35) * (solid ? 7 : 4) * smooth(20, 4, near) * Math.min(1, cover / 9 * 1.6); }
    if (!free(cx, cz, c, q, fine)) return null;
    // the picture of the home: nothing of it hidden, the cars' place at its edge
    let hid = 0; for (const v of L.views) if (cuts(box, ex, ez, v[0], v[2]) && crosses({ ...p, hx: hw, hz: hd }, h, [ex, ey, ez], v)) hid++; if (hid / L.views.length > 0.04) return null; cost += 60 * hid / L.views.length;
    let seen = 0, near = 99; for (const [x, z] of P) { const px = x - ex, pz = z - ez, a = px * vx + pz * vz, b = Math.abs(px * vz - pz * vx); if (a > 0 && b < a * WIDE && !low.some(r => cuts(r, ex, ez, x, z))) seen++; near = Math.min(near, Math.hypot(px, pz)); } seen /= 9; cost += 7 * (1 - seen) + (seen > 0 ? 9 * smooth(9, 4, near) * seen : 0);
    let gap = 99; for (const [x, z] of P) gap = Math.min(gap, at(L, L.roomy, x, z)); cost += 0.45 * Math.max(0, feet - 8) + 0.5 * Math.max(0, gap - 5) + 0.012 * feet * feet; return { ...p, cost };
  };
  const W = L.way.s, from: number[] = []; for (let i = 0; i < W.length / 3 - 1; i++) if (W[i * 3 + 2] > 1.3 && Math.max(Math.abs(W[i * 3]), Math.abs(W[i * 3 + 1])) < 36) from.push(i);
  let best: { p: Spot; path: [number, number][]; total: number } | null = null; const reachable = (p: Spot) => {
    const [gx, gz] = toWorld(p, 0, hd + front), mouth = toWorld(p, 0, hd), ga = Math.atan2(-Math.cos(p.turn), -Math.sin(p.turn)), b = { ...p, hx: hw + 0.35, hz: hd - 0.05 };
    for (const i of from) {
      const x = W[i * 3], z = W[i * 3 + 1], a = Math.atan2(W[i * 3 + 4] - z, W[i * 3 + 3] - x), straight = Math.hypot(gx - x, gz - z); if (straight > 34 || best && p.cost + 0.5 * straight > best.total) continue; const r = drive(x, z, a, gx, gz, ga); if (!r || r.bend > 4.4 || r.len > 32) continue; const total = p.cost + 0.5 * r.len + 1.4 * r.bend; if (best && total >= best.total) continue;
      const pts = [...r.pts(), mouth]; let ok = true; for (let k = pts.length - 1; k >= 0 && ok; k--) { const [u, v] = pts[k], half = laneAt(pts.length - 1 - k); if (at(L, L.roomy, u, v) < half + 0.9 || at(L, L.small, u, v) < half + 0.25 || !at(L, L.pass, u, v) || k < pts.length - 7 && blockDist(b, u, v) < LANE) ok = false; else for (const [du, dv] of [[half, 0], [-half, 0], [0, half], [0, -half]]) if (!at(L, L.pass, u + du, v + dv)) ok = false; }
      if (ok) best = { p, path: pts, total };
    }
  };
  const spots: Spot[] = []; for (let cz = -32; cz <= 32; cz++) for (let cx = -32; cx <= 32; cx++) if (at(L, L.good, cx, cz)) for (let f = 0; f < 4; f++) { const p = judge(cx, cz, f); if (p) spots.push(p); } spots.sort((a, b) => a.cost - b.cost);
  const top = () => (best as { total: number } | null)?.total ?? 1e9; let tries = 0; for (const p of spots) { if (p.cost > top() - 1.2 || tries++ > 900) break; reachable(p); } if (!best) return null;
  { const { p } = best as { p: Spot }, f = Math.round(p.turn / Math.PI * 2); for (const dx of [-0.5, 0, 0.5]) for (const dz of [-0.5, 0, 0.5]) { if (!dx && !dz) continue; const q = judge(p.x + dx, p.z + dz, f); if (q) reachable(q); } }
  const { p, path } = best as { p: Spot; path: [number, number][] }; return finish(s, L, kind, p, path);
}
/** Half width of the link, counted in half metres back from the mouth: it opens out in front of the two cars. */
const laneAt = (back: number) => LANE + (MOUTH - LANE) * smooth(9, 1, back);
function cuts(r: ArrayLike<number>, x0: number, z0: number, x1: number, z1: number) { let a = 0, b = 1; for (const [o, d, l, h] of [[x0, x1 - x0, r[0], r[2]], [z0, z1 - z0, r[1], r[3]]]) { if (Math.abs(d) < 1e-9) { if (o < l || o > h) return false; continue; } const u = (l - o) / d, v = (h - o) / d; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); } return b > a; }
/** Does the line between two points pass through the block (from the ground to height h)? */
export function crosses(b: { x: number; z: number; turn: number; hx: number; hz: number }, h: number, p: ArrayLike<number>, q: ArrayLike<number>) {
  const [u0, v0] = toLocal(b, p[0], p[2]), [u1, v1] = toLocal(b, q[0], q[2]); let a = 0, e = 1; for (const [o, d, l, t] of [[u0, u1 - u0, -b.hx, b.hx], [v0, v1 - v0, -b.hz, b.hz], [p[1], q[1] - p[1], -1, h]]) { if (Math.abs(d) < 1e-9) { if (o < l || o > t) return false; continue; } const m = (l - o) / d, n = (t - o) / d; a = Math.max(a, Math.min(m, n)); e = Math.min(e, Math.max(m, n)); } return e > a;
}

function finish(s: Site, L: Land, kind: Built, p: Spot, path: [number, number][]): ParkingLayout {
  const { w, d, h } = SIZE[kind], hw = w / 2, hd = d / 2, link: [number, number, number][] = []; const last = path.length - 1; for (let i = 0; i <= last; i += 2) link.push([...path[i], laneAt(last - i)]); if (last % 2) link.push([...path[last], MOUTH]); { const [x, z] = toWorld(p, 0, hd - 0.4); link.push([x, z, MOUTH]); }
  // two cars side by side, one nose in, one nose out
  const cars: CarSpot[] = [-1, 1].map(k => { const [x, z] = toWorld(p, k * 1.45, kind === 'garage' ? -0.1 : k * 0.08); return { x, z, turn: p.turn + (k < 0 || kind === 'garage' ? Math.PI : 0) }; });
  const blocks: Block[] = []; const put = (x: number, z: number, hx: number, hz: number, y0: number, y1: number) => { const [a, b] = toWorld(p, x, z); blocks.push({ x: a, z: b, turn: p.turn, hx, hz, y0, y1 }); };
  if (kind === 'garage') put(0, 0, hw, hd, 0, h); else for (const k of [-1, 1]) put(k * 1.45, k * 0.08, 0.98, 2.68, 0, 1.85); if (kind === 'carport') for (const x of [-1, 1]) for (const z of POSTS_Z) put(x * POST_X, z, 0.07, 0.07, 0, 2.7);
  // the walk: from an open side to the nearest point of the footpath, if that saves a detour
  const walk: [number, number, number][] = []; { const W = L.way.s, n = W.length / 3, rest = new Float32Array(n); for (let i = n - 2; i >= 0; i--) rest[i] = rest[i + 1] + Math.hypot(W[i * 3 + 3] - W[i * 3], W[i * 3 + 4] - W[i * 3 + 1]); const own = L.way.dist(...toWorld(p, 0, hd + 1), 40); let best = 1e9, q: number[] | null = null; const starts: [number, number][] = kind === 'garage' ? [[-hw, hd + 0.6], [hw, hd + 0.6], [0, hd + 0.8]] : [[-hw, 0], [hw, 0], [-hw, hd], [hw, hd], [0, hd + 0.5]];
    for (const [u, v] of starts) { const [x, z] = toWorld(p, u, v); for (let i = 0; i < n; i++) { const a = W[i * 3], b = W[i * 3 + 1], l = Math.hypot(a - x, b - z); if (l > 24) continue; const c = l + rest[i]; if (c >= best) continue; let ok = true; for (let t = 0.4; t < l && ok; t += 0.4) { const u1 = x + (a - x) * t / l, v1 = z + (b - z) * t / l; if (at(L, L.roomy, u1, v1) < 0.5 || at(L, L.small, u1, v1) < 0.45 || !at(L, L.good, u1, v1) || kind === 'garage' && blockDist({ ...p, hx: hw, hz: hd }, u1, v1) < 0.3) ok = false; } if (ok) { best = c; q = [x, z, a, b]; } } }
    void own; if (q && Math.hypot(q[2] - q[0], q[3] - q[1]) > 1.2) { const [x, z, a, b] = q, l = Math.hypot(a - x, b - z), bow = Math.min(0.5, l * 0.06); walk.push([x, z, 0.5], [(x + a) / 2 + (b - z) / l * bow, (z + b) / 2 - (a - x) / l * bow, 0.5], [a, b, 0.5]); } }
  const edge: P3[] = []; if (kind !== 'pad') { const o = ROOF[kind]; for (const [x, z, y] of [[-hw - o.side, hd + o.front, o.yf], [hw + o.side, hd + o.front, o.yf], [hw + o.side, -hd - o.back, o.yb], [-hw - o.side, -hd - o.back, o.yb]]) { const [a, b] = toWorld(p, x, z); edge.push([a, y, b]); } }
  const bounds: Rect = [1e9, 1e9, -1e9, -1e9], grow = (x: number, z: number, r = 0) => { bounds[0] = Math.min(bounds[0], x - r); bounds[1] = Math.min(bounds[1], z - r); bounds[2] = Math.max(bounds[2], x + r); bounds[3] = Math.max(bounds[3], z + r); }; for (const [a, b] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) grow(...toWorld(p, a, b), 0.8); for (const [x, z, r] of [...link, ...walk]) grow(x, z, r);
  const lane = link.reduce((q, v, i) => i ? q + Math.hypot(v[0] - link[i - 1][0], v[1] - link[i - 1][1]) * (v[2] + link[i - 1][2]) : 0, 0), over = kind === 'pad' ? null : ROOF[kind], roof = over ? (w + 2 * over.side) * Math.hypot(d + over.front + over.back, over.yf - over.yb) : 0;
  return { asked: kind, kind, x: p.x, z: p.z, turn: p.turn, w, d, h, link, walk, cars, blocks, edge, under: over ? over.yb - 0.25 : 0, bounds, note: '', amounts: { gravel: Math.round(lane + (kind === 'garage' ? 0 : w * d)), roof: Math.round(roof), posts: kind === 'carport' ? 4 : kind === 'garage' ? 8 : 0, containers20: kind === 'garage' ? 2 : 0, doors: kind === 'garage' ? 2 : 0, edging: kind === 'garage' ? 0 : Math.round(w + 2 * d), slab: kind === 'garage' ? Math.round(BAY * d) : 0, lamps: kind === 'pad' ? 0 : 2 } };
}
/** Posts of the carport, from its middle. */ export const POST_X = 2.86, POSTS_Z = [-2.45, 2.2];

/** The place as the land sees it. */
export class Parked {
  private link: Way; private walk: Way; private all: Rect; private box: { x: number; z: number; turn: number; hx: number; hz: number }; /** the gravel right in front of the two cars */ private apron: { x: number; z: number; turn: number; hx: number; hz: number };
  constructor(public layout: ParkingLayout) { const l = layout; this.link = new Way(l.link, 0.6); this.walk = new Way(l.walk, 0.6); this.box = { x: l.x, z: l.z, turn: l.turn, hx: l.w / 2, hz: l.d / 2 }; const [ax, az] = toWorld(l, 0, l.d / 2 + 1); this.apron = { x: ax, z: az, turn: l.turn, hx: 2.7, hz: 1.4 }; this.all = l.bounds; }
  private far(x: number, z: number, m: number) { return rectDist(x, z, this.all) > m; }
  /** Metres from the edge of gravel or trodden ground, negative on it, at most `far`. */
  dist(x: number, z: number, far = 8) { if (this.far(x, z, far)) return far; return Math.min(far, blockDist(this.box, x, z), blockDist(this.apron, x, z) + 0.25, this.link.dist(x, z, far), this.walk.dist(x, z, far)); }
  /** The link alone, for wheel marks. */ lane(x: number, z: number, far: number, out: number[]) { return this.far(x, z, far) ? far : this.link.dist(x, z, far, out); }
  /** What plants must keep off: things count as further than they are, because nobody clears a wood for a car. */
  clear(x: number, z: number) { if (this.far(x, z, 12)) return 99; const e = blockDist(this.box, x, z); return e < 0 ? e : Math.min(e * 1.7, Math.max(0, blockDist(this.apron, x, z) - 1.4) * 1.7); }
  /** Share of a full snow cover that is left at a point: driven and swept on the place, next to nothing under roof and cars. */
  snow(x: number, z: number, rough: number) {
    if (this.far(x, z, 2)) return 1; const l = this.layout, e = blockDist(this.box, x, z); let k = 1; if (l.kind === 'pad') k = 1 - 0.62 * smooth(0.25, -0.5, e + 0.3 * rough); else k = 0.03 + 0.97 * smooth(-0.9, 0.35, e + 0.25 * rough);
    for (const b of l.blocks) if (b.y1 < 2.2) k *= smooth(-0.35, 0.15, blockDist(b, x, z) + 0.15 * rough); return k;
  }
  /** 0..1 in the wedge between the picture's camera and the cars' place, so that it is seen. */
  inView(x: number, z: number, eye: ArrayLike<number>) { const l = this.layout, vx = l.x - eye[0], vz = l.z - eye[2], D = Math.hypot(vx, vz) || 1, px = x - eye[0], pz = z - eye[2], a = (px * vx + pz * vz) / D, b = Math.abs(px * -vz + pz * vx) / D; return a < 0 || a > D ? 0 : clamp(1 - (b - (0.8 + (l.w * 0.42) * a / D)) / 1.2); }
  /** The roof for whoever flies: a thin sheet, which upright cylinders cannot be. Moves the point back to the side it came from (steps of 12 cm at most). */
  lid(p: { x: number; y: number; z: number }, r = 0.3) {
    const l = this.layout; if (l.kind === 'pad') return; const R = ROOF[l.kind], [u, v] = toLocal(l, p.x, p.z), hd = l.d / 2; if (Math.abs(u) > l.w / 2 + R.side + r || v < -hd - R.back - r || v > hd + R.front + r) return;
    const y = R.yb + (R.yf - R.yb) * (v + hd + R.back) / (l.d + R.front + R.back) - 0.08, d = p.y - y; if (Math.abs(d) < r) p.y = y + (d < 0 ? -r : r);
  }
  /** Things to bump into as upright cylinders: x, z, radius, height, four numbers each. */
  obstacles(): number[] {
    const o: number[] = []; for (const b of this.layout.blocks) {
      if (b.hx < 0.2 && b.hz < 0.2) { o.push(b.x, b.z, Math.max(b.hx, b.hz) + 0.03, b.y1); continue; }
      const r = Math.min(0.4, Math.max(0.15, Math.min(b.hx, b.hz))), hx = Math.max(0, b.hx - r + 0.05), hz = Math.max(0, b.hz - r + 0.05), nx = Math.ceil(2 * hx / r), nz = Math.ceil(2 * hz / r); // close together along the edge, so that nobody leans into the wall between two of them
      for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) { if (i && k && i < nx && k < nz) continue; const [x, z] = toWorld(b, nx ? -hx + 2 * hx * i / nx : 0, nz ? -hz + 2 * hz * k / nz : 0); o.push(x, z, r, b.y1); }
    } return o;
  }
}
