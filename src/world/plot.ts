// The house as the land sees it: footprint, front door, the way to it, the view of it.
import type { Home } from '../house/home';
import type { Parked } from '../extras/parking-layout';
import { clamp, rectDist } from './noise';
export type Rect = [number, number, number, number]; // x0 z0 x1 z1

/** A way over the ground: a smooth line of points, each with a half width. */
export class Way {
  s = new Float32Array(0); n = 0; private box: Rect = [0, 0, 0, 0]; private runs = new Float32Array(0); // a box round every 8 pieces, widest half width included
  /** pts: x, z, half width. Smoothed with a Catmull-Rom curve. */
  constructor(pts: [number, number, number][], step = 1.2) {
    if (pts.length < 2) return; const o: number[] = []; const at = (i: number) => pts[clamp(i, 0, pts.length - 1)];
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; const m = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
      const f = (j: 0 | 1, t: number) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      for (let k = 0; k < m; k++) { const t = k / m; o.push(f(0, t), f(1, t), b[2] + (c[2] - b[2]) * t); }
    }
    o.push(...pts[pts.length - 1]); this.s = new Float32Array(o); this.n = o.length / 3; this.box = [1e9, 1e9, -1e9, -1e9];
    for (let i = 0; i < this.n; i++) { this.box[0] = Math.min(this.box[0], o[i * 3]); this.box[1] = Math.min(this.box[1], o[i * 3 + 1]); this.box[2] = Math.max(this.box[2], o[i * 3]); this.box[3] = Math.max(this.box[3], o[i * 3 + 1]); }
    const R = Math.ceil((this.n - 1) / 8); this.runs = new Float32Array(R * 4); for (let r = 0; r < R; r++) { const b = [1e9, 1e9, -1e9, -1e9]; for (let i = r * 8; i <= Math.min(this.n - 1, r * 8 + 8); i++) { const [x, z, w] = o.slice(i * 3, i * 3 + 3); b[0] = Math.min(b[0], x - w); b[1] = Math.min(b[1], z - w); b[2] = Math.max(b[2], x + w); b[3] = Math.max(b[3], z + w); } this.runs.set(b, r * 4); }
  }
  /** Distance outside the way's edge (negative on it), at most `far`. `out` receives [signed distance from the middle line, metres along it, half width there]; it means something only where the distance is less than `far`. */
  dist(x: number, z: number, far = 8, out?: number[]) {
    if (!this.n || rectDist(x, z, this.box) > far + 3) return far; let best = 1e9, bd = 0, bi = 0, bt = 0; const s = this.s, q = this.runs;
    for (let i = 0; i < this.n - 1; i++) {
      if ((i & 7) === 0) { const k = i >> 1, dx = Math.max(q[k] - x, x - q[k + 2], 0), dz = Math.max(q[k + 1] - z, z - q[k + 3], 0), m = Math.max(0, Math.min(best, far)); if (dx * dx + dz * dz > m * m) { i += 7; continue; } }
      const j = i * 3, ax = s[j], az = s[j + 1], bx = s[j + 3] - ax, bz = s[j + 4] - az; const t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz + 1e-9)); const d = Math.hypot(x - ax - bx * t, z - az - bz * t), e = d - (s[j + 2] + (s[j + 5] - s[j + 2]) * t);
      if (e < best) { best = e; bd = (x - ax) * bz - (z - az) * bx < 0 ? -d : d; bi = i; bt = t; }
    }
    if (out) { out[0] = bd; out[1] = (bi + bt) * 1.2; out[2] = s[bi * 3 + 2]; } return Math.min(best, far);
  }
}

const N: Record<string, [number, number]> = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
/** Where a home's tour flies past, by home and place: no tall plant is set within 1.6 m of these points (x, z). Found by tools/sweep.mjs ("tour close to ..."), to be repeated when a tour or the planting changes. */
export const FLOWN: Record<string, Record<string, [number, number][]>> = {
  'c3-20-court': { creek: [[11.4, 9.1]] }, 'c3-40-bridge': { forest: [[-4.0, -13.6]], hillside: [[7.8, -16.8], [18.3, 3.0], [16.2, 6.5]] }, 'c3-40-20-stilts': { hillside: [[16.2, 6.5]] }, 'c5-court': { hillside: [[-19.7, -4.4]], creek: [[-4.4, 22.4], [-9.5, 20.0]] }, 'c1-40-gallery': { creek: [[15.9, 2.6]] }, 'c3-40-pinwheel': { ozark: [[3.7, -9.3]], buffalo: [[-10.1, -6.7]] }, 'c4-20-hamlet': { creek: [[15.9, 2.6], [11.5, -14.3]], ozark: [[-1.4, 9.2]] }, 'c4-40-barn': { desert: [[15.7, 10.5]] },
  'c1-40-pause': { redrock: [[4.7, 6.9]] }, 'c5-40-20-tower': { redrock: [[16.5, 19.5]] }, 'c5-20-retreat': { redrock: [[2.8, -17.5]], hillside: [[0.2, -19.2], [24.9, 6.7]], creek: [[16.6, -11.5], [0.2, -16.7], [11.6, -15.8], [4.2, -19.9], [23.0, -7.7], [5.2, -10.3]], lake: [[0.2, -16], [5.8, -10.7], [0.8, -18.1]], forest: [[0.1, -15.7], [-2.4, -15.2]] },
};
/** What stands on the plot. Without a home: one 40 ft container's worth of space. */
export class Plot {
  /** the home's design */ id = '';
  /** footprints at ground level */ solid: Rect[] = [[-6.1, -1.22, 6.1, 1.22]]; decks: Rect[] = []; /** one slab under the whole home */ slab: Rect | null = null; /** garden furniture */ stuff: Rect[] = [];
  lo = { x: -6.1, z: -1.3 }; hi = { x: 6.1, z: 4 };
  /** the place for the cars that a visitor has added (extras/parking.ts) */ park: Parked | null = null;
  /** where the way to the front door ends, and the direction it comes from */ door = { x: 0.3, z: 4.8, dx: 0, dz: 1 }; hero = { eye: [9.5, 2.1, 10.5], look: [0.5, 1.6, 0] }; /** so tall that one looks at it from far off */ high = false; /** where its tour begins and ends, for a tall home */ from: [number, number] | null = null;
  constructor(home: Home | null) {
    if (!home) return; const d = home.design; this.id = d.id; const box = (c: any): Rect => { const L = c.stand ? 2.896 : c.size === 20 ? 6.058 : 12.192; return c.dir === 'x' ? [c.x, c.z, c.x + L, c.z + 2.438] : [c.x, c.z, c.x + 2.438, c.z + L]; };
    this.solid = d.containers.filter((c: any) => c.y < 1.8).map(box); const decks = (d.decks ?? []).filter((k: any) => k.y < 1.8 && !k.on_roof); this.decks = decks.map((k: any) => [...k.rect] as Rect); this.slab = d.foundation ? [...d.foundation.rect] as Rect : null;
    this.lo = { x: home.info.lo[0], z: home.info.lo[2] }; this.high = home.info.hi[1] > 24; this.from = d.hero && this.high ? [d.hero.eye[0], d.hero.eye[2]] : null; this.hi = { x: home.info.hi[0], z: home.info.hi[2] }; if (d.hero) this.hero = { eye: d.hero.eye, look: d.hero.look };
    for (const it of d.items ?? []) if (it.on === 'ground') this.stuff.push([it.p[0] - 0.8, it.p[2] - 0.8, it.p[0] + 0.8, it.p[2] + 0.8]);
    const inside = [...this.solid, ...(d.links ?? []).map((k: any) => [k.x, k.z, k.x + k.size[0], k.z + k.size[1]] as Rect)], within = (x: number, z: number) => inside.some(r => rectDist(x, z, r) < -0.02);
    const out = (q: any) => { const c = d.containers.find((e: any) => e.id === q.c); if (!c) return null; const b = box(c), m = (q.span[0] + q.span[1]) / 2, [dx, dz] = N[q.side]; return { dx, dz, x: dx > 0 ? b[2] : dx < 0 ? b[0] : m, z: dz > 0 ? b[3] : dz < 0 ? b[1] : m }; }, open = (q: any) => { const e = out(q); return !!e && !within(e.x + e.dx * 0.3, e.z + e.dz * 0.3); }, all: any[] = d.openings ?? [];
    // a door named as the entry; or an open porch with steps; or the first door that leads outside
    const o = all.find(q => q.entry) ?? all.find(q => q.type === 'open' && open(q) && decks.some((k: any) => { const e = out(q)!; return k.steps?.length && rectDist(e.x + e.dx * 0.15, e.z + e.dz * 0.15, k.rect) < 0.05; })) ?? all.find(q => q.type === 'door' && open(q)), e = o && out(o); if (!e) return; let { x, z, dx, dz } = e;
    for (let guard = 0; guard < 4; guard++) { // over the deck in front of the door, down its steps
      let k = decks.find((q: any) => rectDist(x + dx * 0.15, z + dz * 0.15, q.rect) < 0.05); if (!k) break;
      if (!k.steps?.length) { const r = k.rect, u = dx ? (dx > 0 ? r[2] : r[0]) + dx * 0.4 : x, v = dz ? (dz > 0 ? r[3] : r[1]) + dz * 0.4 : z; if (within(u, v)) k = decks.find((q: any) => q !== k && q.steps?.length && rectDist(clamp(q.rect[0], r[0], r[2]), clamp(q.rect[1], r[1], r[3]), q.rect) < 0.05) ?? k; } // a wall across the deck: on over the next one that has steps
      const side = (k.steps ?? [])[0]; const r = k.rect;
      if (side) { [dx, dz] = N[side]; if (dx) { x = dx > 0 ? r[2] : r[0]; z = clamp(z, r[1] + 0.8, r[3] - 0.8); } else { z = dz > 0 ? r[3] : r[1]; x = clamp(x, r[0] + 0.8, r[2] - 0.8); } x += dx * 0.75; z += dz * 0.75; break; }
      if (dx) x = dx > 0 ? r[2] : r[0]; else z = dz > 0 ? r[3] : r[1]; x += dx * 0.2; z += dz * 0.2;
    }
    this.door = { x: x + dx * 0.3, z: z + dz * 0.3, dx, dz };
  }
  /** Distance to the nearest container or deck at ground level; negative inside. */
  dist(x: number, z: number) { let d = 1e9; for (const r of this.solid) d = Math.min(d, rectDist(x, z, r)); for (const r of this.decks) d = Math.min(d, rectDist(x, z, r)); if (this.slab) d = Math.min(d, rectDist(x, z, this.slab) + 0.1); return d; }
  /** The same including garden furniture: what a plant must keep off. */
  clear(x: number, z: number) { let d = this.dist(x, z); for (const r of this.stuff) d = Math.min(d, rectDist(x, z, r)); return this.park ? Math.min(d, this.park.clear(x, z)) : d; }
  /** 0..1: how much a point lies in the picture between the hero camera and the house (a wedge). */
  inView(x: number, z: number) { const v = this.before(x, z); return this.park && v < 1 ? Math.max(v, this.park.inView(x, z, this.hero.eye)) : v; }
  private before(x: number, z: number) {
    const [ex, , ez] = this.hero.eye, [lx, , lz] = this.hero.look; const vx = lx - ex, vz = lz - ez, L = Math.hypot(vx, vz) || 1, px = x - ex, pz = z - ez; const a = (px * vx + pz * vz) / L, b = Math.abs(px * -vz + pz * vx) / L;
    if (a < (this.high ? -8 : -1.5) || a > L + 2) return 0; /* seen from far off, trees at the edge of the picture lean into it as well */ return clamp(1 - (b - ((this.high ? 7 : 1.2) + Math.max(0, a) * (this.high ? 0.6 : 0.42))) / 1.5);
  }
}
/** A place's way together with the footpath from its end to the front door. */
export function wayHome(way: [number, number, number][], d: Plot['door'], foot = 0.6, reach = 4): [number, number, number][] {
  const far = [...way]; if (far.length) { const e = far[far.length - 1], L = Math.hypot(e[0] - d.x, e[1] - d.z); if (L > 1.5) { const k = Math.min(L * 0.4, reach); far.push([d.x + d.dx * k, d.z + d.dz * k, foot], [d.x, d.z, foot]); } } return far;
}
