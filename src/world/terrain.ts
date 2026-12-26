// The land's shape: a mesh of nested square rings round the house, cells doubling in size outwards (0.25 m near the house, 64 m at the horizon), from one height function.
// heightAt() reads the same grids the mesh is made of, with the same triangles, so things stand exactly on the visible ground.
import * as THREE from 'three';
import type { Home } from '../house/home';
import type { BiomeDef, Spot } from './biomes/types';
import { farMesh } from './far';
import { groundShared, makeGround, MAP_N, NEAR, SNOW, WIDE, type GroundMat, type GroundShared } from './ground';
import { clamp, fbm, mix, noise, pace, rectDist, smooth } from './noise';
import { layoutParking, Parked } from '../extras/parking-layout';
import type { ParkingKind } from '../state';
import { Plot, Way, wayHome, type Rect } from './plot';
import type { Relief } from './relief';

/** What the land needs to know besides the home: the place's own picture of it, its water and stones, and what the visitor wants for the cars. */
export interface Around { parking?: ParkingKind; hero?(): { eye: number[]; look: number[] } | null | undefined; water?(x: number, z: number): number; rocks?(): ArrayLike<number> }
const sizeOf = new Map<string, Record<string, { size?: number[] }>>();
/** Width and depth of the models, from the list that came with the home. */
function sizes(h: Home) { const t = h.source?.models; if (!t) return undefined; let m = sizeOf.get(t); if (!m) { sizeOf.clear(); sizeOf.set(t, m = JSON.parse(t)); } return (n: string): [number, number] | null => { const q = m![n]?.size; return q ? [q[0], q[2]] : null; }; }
interface Level { cell: number; n: number; half: number; h: Float32Array; inner: number }
const FAR_IN = 768; // half edge of the ringed part when an offline relief carries on from there
const PAD = 23; // the ground is flat this far from the origin: 15 m round footprints up to 16 x 16 m
let drift: Float32Array | null = null; // waves in open snow, the same for every place: one row of MAP_N after the other
export class Terrain {
  group = new THREE.Group(); material: GroundMat; levels: Level[] = []; plot = new Plot(null); way = new Way([]); radius: number; private pad: Rect = [-PAD, -PAD, PAD, PAD]; /** the land moved towards the front, metres, so that a slope begins where the house ends */ private moved = 0; private all: Float32Array; private made: GroundMat[] = [];
  private constructor(public def: BiomeDef, public shared: GroundShared, public reliefs: Relief[]) {
    if (def.pad) this.pad = [-6.1 - def.pad.side, -1.3 - def.pad.back, 6.1 + def.pad.side, 3.5 + def.pad.front]; this.group.name = 'land'; this.radius = def.radius ?? 5700; this.all = new Float32Array(MAP_N * MAP_N * 4 * 3); this.material = this.makeMaterial({ displace: true });
  }
  /** Builds in short pieces, so that the page keeps moving. */
  static async create(def: BiomeDef, reliefs: Relief[]) {
    const t = new Terrain(def, await groundShared(def, reliefs[0]), reliefs), p = pace(); if (def.far && reliefs[0]) t.farGeo = await farMesh(reliefs[0], FAR_IN, t.radius, 0.0008);
    for (const _ of t.shaping()) if (p.late()) await p.rest(); if (!drift) { const N = MAP_N, w = new Float32Array(N * N); for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) w[j * N + i] = 1 + 0.35 * fbm(((i + 0.5) / N - 0.5) * SNOW * 0.16 + 3, ((j + 0.5) / N - 0.5) * SNOW * 0.16, 3); if (p.late()) await p.rest(); } drift = w; }
    if (def.paintStill) { const N = MAP_N, w = t.still = new Float32Array(N * N * 4); for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { const o = (j * N + i) * 4; def.paintStill(((i + 0.5) / N - 0.5) * NEAR, ((j + 0.5) / N - 0.5) * NEAR, w.subarray(o, o + 4)); } if (p.late()) await p.rest(); } } return t;
  }
  /** A ground material for a mesh of the biome's own, looking exactly like the shared land. */
  makeMaterial(o: Parameters<typeof makeGround>[2] = {}) { const m = makeGround(this.def, this.shared, o); this.made.push(m); return m; }
  /** The height function itself: natural land, flat pad, then the biome's carving. */
  height(x: number, z: number) {
    const d = this.def, away = this.moved && smooth(480, 90, Math.hypot(x, z)); let h = d.height(x, z - this.moved * away, this.reliefs); const e = rectDist(x, z, this.pad); if (e <= 0) h = 0; else if (d.bank) { if (e < 40) { const q = Math.sqrt(e * e + 1) - 1, m = d.bank * q + 1e-4, a = Math.abs(h) + 1e-4; h = Math.sign(h) / Math.pow(a ** -4 + m ** -4, 0.25); } } // earthworks: a bank from the pad to where it meets the hill
    else { const b = d.blend ?? 30; if (e < b) h *= smooth(0, b, e * (1 + 0.5 * fbm(x * 0.03, z * 0.03, 2))); } return d.carve ? d.carve(x, z, h) : h;
  }
  private level(x: number, z: number) { const m = Math.max(Math.abs(x), Math.abs(z)); for (const l of this.levels) if (m < l.half) return l; return null; }
  /** Ground height, metres: exactly the visible surface (without snow). */
  heightAt(x: number, z: number) {
    const l = this.level(x, z); if (!l) return this.height(x, z); const u = (x + l.half) / l.cell, v = (z + l.half) / l.cell, i = Math.min(l.n - 1, Math.floor(u)), j = Math.min(l.n - 1, Math.floor(v)), a = u - i, b = v - j, w = l.n + 1, o = j * w + i, h = l.h;
    return a + b < 1 ? h[o] + (h[o + 1] - h[o]) * a + (h[o + w] - h[o]) * b : h[o + w + 1] + (h[o + w] - h[o + w + 1]) * (1 - a) + (h[o + 1] - h[o + w + 1]) * (1 - b);
  }
  /** Steepness (rise over run) and the direction downhill are often needed for planting. */
  slopeAt(x: number, z: number) { const e = Math.max(0.5, Math.max(Math.abs(x), Math.abs(z)) * 0.01); return Math.hypot(this.heightAt(x + e, z) - this.heightAt(x - e, z), this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e); }
  private *shaping() {
    for (const c of [...this.group.children]) { if (c.name !== 'land:far') (c as THREE.Mesh).geometry.dispose(); this.group.remove(c); } this.levels = []; let cell = 0.25, half = 24, inner = 0;
    const R0 = this.def.far ? this.reliefs[0] : null; const last = R0 ? FAR_IN : this.radius * 0.675; while (half < last * 2) {
      const n = Math.round(2 * half / cell), w = n + 1; const h = new Float32Array(w * w); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = -half + i * cell, z = -half + j * cell; if (Math.max(Math.abs(x), Math.abs(z)) < inner - cell * 1.5) continue; h[j * w + i] = this.height(x, z); if (i === n) yield; }
      // the outer edge must follow the coarser neighbour's straight edges
      if (half < last) { for (let i = 1; i < n; i += 2) for (const o of [i, n * w + i]) h[o] = (h[o - 1] + h[o + 1]) / 2; for (let j = 1; j < n; j += 2) for (const o of [j * w, j * w + n]) h[o] = (h[o - w] + h[o + w]) / 2; }
      else if (R0) for (let i = 0; i <= n; i++) { const t = -half + i * cell; h[i] = R0.edge(t, -half); h[n * w + i] = R0.edge(t, half); h[i * w] = R0.edge(-half, t); h[i * w + n] = R0.edge(half, t); } // meets the far mesh
      this.levels.push({ cell, n, half, h, inner }); inner = half; half *= 2; cell *= 2;
    }
    for (const l of this.levels) yield* this.mesh(l); for (const g of this.farGeo) this.add(g, 'far');
  }
  private *mesh(l: Level) {
    const { n, cell, half, h, inner } = l, w = n + 1, R = this.radius; const B = inner ? 2 : 2; // four quarters, each a piece the camera can leave out
    for (let bj = 0; bj < B; bj++) for (let bi = 0; bi < B; bi++) {
      const m = n / B, i0 = bi * m, j0 = bj * m; const id = new Int32Array((m + 1) * (m + 1)).fill(-1); const pos: number[] = [], nor: number[] = [], idx: number[] = [];
      const at = (i: number, j: number) => {
        const k = (j - j0) * (m + 1) + i - i0; if (id[k] >= 0) return id[k]; const x = -half + i * cell, z = -half + j * cell, o = j * w + i; id[k] = pos.length / 3; pos.push(x, h[o], z);
        const edge = i === 0 || j === 0 || i === n || j === n || Math.max(Math.abs(x), Math.abs(z)) <= inner; const hx = edge ? this.height(x + cell, z) - this.height(x - cell, z) : h[o + 1] - h[o - 1], hz = edge ? this.height(x, z + cell) - this.height(x, z - cell) : h[o + w] - h[o - w]; const nx = -hx / (2 * cell), nz = -hz / (2 * cell), q = 1 / Math.hypot(nx, 1, nz); nor.push(nx * q, q, nz * q); return id[k];
      };
      for (let j = j0; j < j0 + m; j++) for (let i = i0; i < i0 + m; i++) {
        if (i === i0) yield; const x = -half + i * cell, z = -half + j * cell; if (inner && x >= -inner && x + cell <= inner && z >= -inner && z + cell <= inner) continue; if (Math.hypot(x + cell / 2, z + cell / 2) > R) continue; if (this.def.hole?.(x, z, x + cell, z + cell)) continue;
        const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); idx.push(a, c, b, b, c, d);
      }
      if (!idx.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); g.boundingSphere!.radius += 1;
      this.add(g, String(cell));
    }
  }
  private farGeo: THREE.BufferGeometry[] = []; private still: Float32Array | null = null;
  private add(g: THREE.BufferGeometry, name: string) { const q = new THREE.Mesh(g, this.material); q.name = `land:${name}`; q.receiveShadow = name !== 'far'; q.userData = { cat: 'land' }; q.matrixAutoUpdate = false; this.group.add(q); }
  /** Fit pad, way, painted maps and snow to a home and to the cars' place beside it. */
  setHome(home: Home | null, o: Around = {}) { for (const m of this.made) m.setHome(home); this.fit(home, o); this.paint(); }
  /** The first half of setHome: shape of the land, the way, and where the cars stand. */
  fit(home: Home | null, o: Around = {}) {
    const p = this.plot = new Plot(home); const P = this.def.pad, S = p.stuff; const moved = P ? p.hi.z - 3.5 : 0; const need: Rect = P ? [Math.min(p.lo.x, ...S.map(r => r[0])) - P.side, p.lo.z - P.back, Math.max(p.hi.x, ...S.map(r => r[2])) + P.side, Math.max(p.hi.z, ...S.map(r => r[3])) + P.front] : [Math.min(-PAD, p.lo.x - 15), Math.min(-PAD, p.lo.z - 15), Math.max(PAD, p.hi.x + 15), Math.max(PAD, p.hi.z + 15)];
    if (Math.abs(moved - this.moved) > 0.01 || need.some((v, i) => Math.abs(v - this.pad[i]) > 0.01)) { this.pad = need; this.moved = moved; for (const _ of this.shaping()); }
    const v = o.hero?.(); if (v) p.hero = { eye: v.eye, look: v.look }; const way = wayHome(this.def.way(p), p.door, this.def.footpath, P ? 1.4 : 4); this.way = new Way(way);
    if (home && o.parking && o.parking !== 'none') { const l = layoutParking({ plot: p, design: home.design, lo: home.info.lo, hi: home.info.hi, way, level: need, height: (x, z) => this.heightAt(x, z), water: o.water ?? (() => -Infinity), rocks: o.rocks?.() ?? [], size: sizes(home) }, o.parking, this.def.id); if (l) p.park = new Parked(l); }
  }
  /** Metres from the edge of the way, or of the cars' place if that is nearer. */
  pathDist(x: number, z: number, far = 8) { const d = this.way.dist(x, z, far), p = this.plot.park; return p ? Math.min(d, p.dist(x, z, far)) : d; }
  private paint() {
    const N = MAP_N, a = this.all, d = this.def, p = this.plot, out = new Float32Array(4); const spot: Spot = { h: 0, plot: p, way: this.way, house: 0, path: 0 };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (j * N + i) * 4; const x = ((i + 0.5) / N - 0.5) * NEAR, z = ((j + 0.5) / N - 0.5) * NEAR; if (this.still) for (let k = 0; k < 4; k++) out[k] = this.still[o + k]; else out.fill(0); spot.path = this.pathDist(x, z); spot.house = p.dist(x, z); out[0] = spot.path; if (d.paintNear) { spot.h = this.heightAt(x, z); d.paintNear(x, z, out, spot); } a.set(out, o); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (N * N + j * N + i) * 4; const x = ((i + 0.5) / N - 0.5) * WIDE, z = ((j + 0.5) / N - 0.5) * WIDE; const open = a[o + 3]; out.fill(0); d.paintWide?.(x, z, out, this); out[2] = this.pathDist(x, z, 12); out[3] = open || 1; a.set(out, o); }
    this.paintSnow();
  }
  /** Snow: undisturbed cover, none under floors, drifts along the walls, a trodden way to the door. Depths are shares of the biome's snow depth. */
  private paintSnow() {
    const N = MAP_N, a = this.all, p = this.plot, q = [0, 0, 0], q2 = [0, 0, 0];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const o = (2 * N * N + j * N + i) * 4; const x = ((i + 0.5) / N - 0.5) * SNOW, z = ((j + 0.5) / N - 0.5) * SNOW; let house = 1e9, deck = 1e9; for (const r of p.solid) house = Math.min(house, rectDist(x, z, r)); for (const r of p.decks) deck = Math.min(deck, rectDist(x, z, r)); const d = Math.min(house, deck);
      let s = drift![j * N + i]; if (d < 0.25) s *= smooth(-0.55, 0.12, d + 0.12 * noise(x * 1.3, z * 1.3)); // blown a little way under the floor
      if (d < 1.7) { const lee = 0.55 + 0.45 * fbm(x * 0.12 - 7, z * 0.12 + 2, 2) + (z < p.lo.z ? 0.25 : 0); s += clamp(lee) * 0.9 * smooth(1.7, 0.25, d) * smooth(-0.25, 0.1, d); } // drift against the walls
      let tread = 0; let path = this.way.dist(x, z, 4, q); if (p.park) { const e = p.park.lane(x, z, 4, q2); if (e < path) { path = e; q[0] = q2[0]; q[1] = q2[1]; q[2] = q2[2]; } } if (path < 3.5) { const w = q[2]; if (w > 1) { const c = Math.abs(Math.abs(q[0]) - 0.78), rut = smooth(0.24, 0.12, c + 0.05 * noise(x * 0.9, z * 0.9)); s *= 1 - 0.8 * rut; tread = rut; s += 0.22 * smooth(0.12, 0, Math.abs(c - 0.3)); } else { const e = path + 0.16 * noise(x * 2.2, z * 2.2), t = smooth(0.1, -0.2, e); s = mix(s, 0.32 + 0.16 * noise(x * 3.7, z * 3.7) + 0.12 * noise(x * 9, z * 9), t); tread = t; s += 0.25 * smooth(0.3, 0, Math.abs(e - 0.14)); } }
      if (p.park) { const k = p.park.snow(x, z, noise(x * 1.7, z * 1.7)); if (k < 1) { s *= k; tread = Math.max(tread, 0.6 * (1 - k)); } }
      a[o] = Math.max(0, s); a[o + 1] = tread; a[o + 2] = 0; a[o + 3] = 0;
    }
  }
  /** Tree wells and stones: let the plants press the snow down (or raise it). `f(x, z)` returns a factor. Called by the scatter. */
  dentSnow(spots: Float32Array) { const N = MAP_N, a = this.all; for (let k = 0; k < spots.length; k += 4) { const [x, z, r, f] = spots.subarray(k, k + 4); const R = r * 2.2, c = N / SNOW; const i0 = Math.max(0, Math.floor((x - R + SNOW / 2) * c)), i1 = Math.min(N - 1, Math.ceil((x + R + SNOW / 2) * c)), j0 = Math.max(0, Math.floor((z - R + SNOW / 2) * c)), j1 = Math.min(N - 1, Math.ceil((z + R + SNOW / 2) * c)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot((i + 0.5) / c - SNOW / 2 - x, (j + 0.5) / c - SNOW / 2 - z); a[(2 * N * N + j * N + i) * 4] *= mix(f, 1, smooth(r * 0.6, R, d)); } } }
  /** Open share of the sky under the trees, on the wide map (MAP_N points over WIDE metres). */
  setOpen(open: Float32Array) { const N = MAP_N, a = this.all; for (let i = 0; i < N * N; i++) a[(N * N + i) * 4 + 3] = open[i]; }
  upload() { const d = this.shared.maps.image.data as unknown as Uint16Array; for (let i = 0; i < this.all.length; i++) d[i] = this.all[i] ? THREE.DataUtils.toHalfFloat(this.all[i]) : 0; this.shared.maps.needsUpdate = true; }
  dispose() { for (const c of this.group.children) (c as THREE.Mesh).geometry.dispose(); for (const m of this.made) m.dispose(); this.shared.maps.dispose(); this.group.clear(); }
}
