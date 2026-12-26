// Plants, rocks and litter over the land: seeded placement by rules, on top of VegField (levels of detail, culling, wind, snow).
// Two fields: a far one that never changes, and a near one (within NEAR_R of the house) that is planted again for each home.
import * as THREE from 'three';
import type { BiomeDef } from './biomes/types';
import { MAP_N, WIDE } from './ground';
import { clamp, hash2, rng, pace } from './noise';
import { FLOWN, type Plot } from './plot';
import type { Terrain } from './terrain';
import { loadPlant, vegIndex, VegField, type Plant } from './veg-material';

export const NEAR_R = 56;
/** What a rule's density function may look at. */
export interface Place { h: number; /** rise over run */ slope: number; /** metres from house, decks and garden things */ house: number; /** metres from the way's edge, negative on it */ path: number; /** metres from the origin */ r: number; /** 0..1 in the hero picture's foreground */ view: number; plot: Plot; terrain: Terrain }
export interface Rule {
  /** plant names (assets/veg); the first that exist are used, at random */ plants: string[]; /** relative frequency of each */ share?: number[];
  /** metres between candidates (a jittered grid) */ spacing: number; /** planted between these distances from the house's origin */ from?: number; to: number;
  /** chance 0..1 that a candidate becomes a plant */ density?(x: number, z: number, p: Place): number;
  /** size factor range; `lean` in degrees; `sink` metres below ground */ scale?: [number, number]; lean?: number; sink?: number; /** further size factor by place, so that growth thins out in height too */ size?(x: number, z: number, p: Place): number;
  /** metres kept free round house and decks, and beside the way */ house?: number; path?: number; /** steepest slope it grows on */ slope?: number;
  /** small things: thinned with the quality level */ cover?: boolean; /** throws shadows (default: taller than 0.5 m) */ shadow?: boolean;
  /** trunk radius at scale 1: what the camera and walkers bump into */ solid?: number; /** crown: counts for the shade under trees */ crown?: boolean;
  /** centre of the area (default the house) */ at?: [number, number];
}
export interface Fixed { plant: string; matrices: Float32Array; solid?: number }

/** Plants of one region: those that look alike all year, and trees that lose their leaves, once with and once without. */
class Region {
  group = new THREE.Group(); private f: [VegField, VegField | null, VegField | null]; private bare = false;
  constructor(private make: () => VegField) { this.f = [make(), null, null]; this.group.add(this.f[0]); }
  add(p: Plant, m: Float32Array, shadow: boolean, bare?: Plant) {
    if (!bare) { this.f[0].addPlants(p, m, { shadow }); return; } for (const i of [1, 2] as const) if (!this.f[i]) { const q = this.f[i] = this.make(); q.visible = (i === 2) === this.bare; this.group.add(q); }
    this.f[1]!.addPlants(p, m, { shadow }); const k = p.meta.height / bare.meta.height; let b = m; if (Math.abs(k - 1) > 0.03) { b = m.slice(); for (let i = 0; i < b.length; i += 16) for (let c = 0; c < 11; c++) b[i + c] *= k; } this.f[2]!.addPlants(bare, b, { shadow });
  }
  each(g: (f: VegField) => void) { for (const f of this.f) if (f) g(f); }
  update(cam: THREE.PerspectiveCamera, snow: number) { const b = snow > 0.5, turn = b !== this.bare; this.bare = b; this.f[0].update(cam); const [, leaf, none] = this.f; if (leaf && none) { leaf.visible = !b; none.visible = b; (b ? none : leaf).update(cam, turn); } }
  dispose() { this.each(f => f.dispose()); this.group.clear(); }
}

export class Scatter {
  group = new THREE.Group(); far: Region; near: Region; /** trees with a crown: x, z, height, crown radius, base height */ crowns: number[] = []; /** bushes and tall tufts near the home, x, z, radius: nothing stops a visitor there, but nothing should stand in them either */ bushes: number[] = []; private farCrowns: number[] = []; private solids: number[] = []; private farSolids: number[] = []; private plants = new Map<string, Plant>(); private version = 0; fixed: Fixed[] = [];
  constructor(private def: BiomeDef, private terrain: Terrain, public opts: { lod: number; shadow: number; cover: number }) { this.group.name = 'plants'; this.far = this.region(); this.near = this.region(); this.group.add(this.far.group, this.near.group); }
  private region() { return new Region(() => new VegField({ lodScale: this.opts.lod, shadow: this.opts.shadow })); }
  private bare = new Map<string, Plant>();
  /** Load every plant the rules name. Names that do not exist yet are left out quietly. */
  async load(rules: Rule[], more: string[] = []) { const have = await vegIndex(); const names = new Set([...rules.flatMap(r => r.plants), ...more].filter(n => have[n])); await Promise.all([...names].map(async n => { this.plants.set(n, await loadPlant(n)); const b = have[`${n}_bare`] ? `${n}_bare` : n.replace(/_[a-z]$/, '_a_bare'); if (have[b]) this.bare.set(n, await loadPlant(b)); })); }
  /** Matrices of one rule, by plant, between two radii. */
  private place(rule: Rule, seed: number, r0: number, r1: number, plot: Plot, sink: (name: string, m: number[]) => void, crowns: number[], solids: number[]) {
    const names = rule.plants.filter(n => this.plants.has(n)); if (!names.length) return; const share = names.map(n => rule.share?.[rule.plants.indexOf(n)] ?? 1), tot = share.reduce((a, b) => a + b, 0); const cx = rule.at?.[0] ?? 0, cz = rule.at?.[1] ?? 0; const from = Math.max(rule.from ?? 0, r0), to = Math.min(rule.to, r1); if (from >= to) return;
    const s = rule.spacing / Math.sqrt(rule.cover ? Math.max(0.1, this.opts.cover) : 1), T = this.terrain; const [sa, sb] = rule.scale ?? [0.85, 1.15]; /* a tall home is looked at from farther away */ const seenTo = plot.high ? Math.hypot(plot.hero.eye[0], plot.hero.eye[2]) + 6 : 40; const pl: Place = { h: 0, slope: 0, house: 0, path: 0, r: 0, view: 0, plot, terrain: T }; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), k = new THREE.Vector3();
    const gone = FLOWN[plot.id]?.[this.def.id];
    const G = 4, near = new Map<string, number[]>(); if (!rule.solid) for (let i = 0; i < solids.length; i += 4) { const [x, z, r] = solids.slice(i, i + 3); if (r < 0.25) continue; for (let a = Math.floor((x - r) / G); a <= Math.floor((x + r) / G); a++) for (let b = Math.floor((z - r) / G); b <= Math.floor((z + r) / G); b++) { const k = `${a},${b}`; let l = near.get(k); if (!l) near.set(k, l = []); l.push(x, z, r); } } // nothing grows through a rock or a trunk
    const i0 = Math.floor((cx - to) / s), i1 = Math.ceil((cx + to) / s), j0 = Math.floor((cz - to) / s), j1 = Math.ceil((cz + to) / s); const byName = new Map(names.map(n => [n, [] as number[]]));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = (i + 0.5 + (hash2(i, j, seed) - 0.5) * 0.95) * s, z = (j + 0.5 + (hash2(i, j, seed + 1) - 0.5) * 0.95) * s; const r = Math.hypot(x - cx, z - cz); if (r < from || r >= to) continue;
      pl.r = Math.hypot(x, z); pl.house = pl.r < 60 ? plot.clear(x, z) : pl.r - 12; if (pl.house < (rule.house ?? 0.6)) continue; if (rule.spacing > 2.4 && plot.from && Math.hypot(x - plot.from[0], z - plot.from[1]) < 5) continue; pl.path = T.pathDist(x, z, 12); if (pl.path < (rule.path ?? 0.3)) continue; pl.slope = T.slopeAt(x, z); if (pl.slope > (rule.slope ?? 1.2)) continue; pl.h = T.heightAt(x, z); pl.view = pl.r < seenTo ? plot.inView(x, z) : 0;
      if (rule.density && hash2(i, j, seed + 2) >= rule.density(x, z, pl)) continue; let t = hash2(i, j, seed + 3) * tot, n = 0; if (near.size) { const l = near.get(`${Math.floor(x / G)},${Math.floor(z / G)}`); let hit = false; if (l) for (let c = 0; c < l.length; c += 3) if (Math.hypot(x - l[c], z - l[c + 1]) < l[c + 2]) { hit = true; break; } if (hit) continue; } while (n < names.length - 1 && t >= share[n]) t -= share[n++];
      const name = names[n], sc = (sa + (sb - sa) * hash2(i, j, seed + 4) ** 1.3) * (rule.size?.(x, z, pl) ?? 1); if (gone?.some(g => Math.hypot(x - g[0], z - g[1]) < 1.6) && this.plants.get(name)!.meta.height * sc > 0.9) continue; const lean = (rule.lean ?? 0) * Math.PI / 180; e.set((hash2(i, j, seed + 6) - 0.5) * 2 * lean, hash2(i, j, seed + 5) * Math.PI * 2, (hash2(i, j, seed + 7) - 0.5) * 2 * lean, 'YXZ'); m.compose(v.set(x, pl.h - (rule.sink ?? 0) * sc, z), q.setFromEuler(e), k.setScalar(sc)); const a = byName.get(name)!; for (let c = 0; c < 16; c++) a.push(m.elements[c]);
      const meta = this.plants.get(name)!.meta; if (rule.crown) crowns.push(x, z, meta.height * sc, meta.radius * sc, pl.h); if (!rule.crown && pl.r < 45 && meta.height * sc > 0.55) this.bushes.push(x, z, meta.radius * sc); if (rule.solid && pl.r < 130) solids.push(x, z, rule.solid * sc, meta.height * sc);
    }
    for (const [n, a] of byName) if (a.length) sink(n, a);
  }
  private rules(plot: Plot) { return typeof this.def.scatter === 'function' ? this.def.scatter(plot) : this.def.scatter; }
  private plant(f: Region, r0: number, r1: number, plot: Plot, crowns: number[], solids: number[]) { for (const _ of this.planting(f, r0, r1, plot, crowns, solids)); }
  private *planting(f: Region, r0: number, r1: number, plot: Plot, crowns: number[], solids: number[]) { let i = 0; for (const r of this.rules(plot)) { this.place(r, 1000 + i++ * 37, r0, r1, plot, (n, a) => { const p = this.plants.get(n)!; f.add(p, new Float32Array(a), r.shadow ?? p.meta.height > 0.5, this.bare.get(n)); }, crowns, solids); yield; } }
  async prepare(plot: Plot) { await this.load(this.rules(plot), this.fixed.map(f => f.plant)); const pc = pace(); for (const _ of this.planting(this.far, NEAR_R, 1e9, plot, this.farCrowns, this.farSolids)) if (pc.late()) await pc.rest(); for (const f of this.fixed) { const p = this.plants.get(f.plant); if (p) { this.far.add(p, f.matrices, true, this.bare.get(f.plant)); for (let i = 0; i < f.matrices.length; i += 16) { const m = f.matrices, s = Math.hypot(m[i], m[i + 1], m[i + 2]); this.farSolids.push(m[i + 12], m[i + 14], (f.solid ?? p.meta.radius * 0.8) * s, p.meta.height * s); } } } }
  setHome(plot: Plot) {
    this.version++; this.group.remove(this.near.group); this.near.dispose(); this.near = this.region(); this.group.add(this.near.group); this.bushes = []; this.crowns = [...this.farCrowns]; this.solids = [...this.farSolids]; this.plant(this.near, 0, NEAR_R, plot, this.crowns, this.solids);
    const dents: number[] = []; for (let i = 0; i < this.crowns.length; i += 5) { const [x, z, , r] = this.crowns.slice(i, i + 4); if (Math.abs(x) < 34 && Math.abs(z) < 34) dents.push(x, z, Math.max(0.7, r * 0.5), 0.55); } for (let i = 0; i < this.solids.length; i += 4) { const [x, z, r, h] = this.solids.slice(i, i + 4); if (r < 1.2 && Math.abs(x) < 32 && Math.abs(z) < 32) dents.push(x, z, 0.3 + r * 0.9, h > 2.6 ? 0.12 : 0.75); /* a well round a trunk, hardly one round a stone */ } // broad under the crown, deep round the trunk
    this.terrain.dentSnow(new Float32Array(dents)); this.terrain.setOpen(this.openSky());
  }
  /** Share of open sky at ground level under and between the crowns, on the wide map. */
  private openSky() {
    const N = MAP_N, cell = WIDE / N, o = new Float32Array(N * N), c = this.crowns; const strength = this.def.canopy?.[0] ?? 0.6;
    for (let k = 0; k < c.length; k += 5) { const x = c[k] / cell + N / 2, z = c[k + 1] / cell + N / 2, R = Math.max(1.6, (c[k + 3] * 1.7 + 1.5) / cell); for (let j = Math.max(0, Math.floor(z - R)); j <= Math.min(N - 1, z + R); j++) for (let i = Math.max(0, Math.floor(x - R)); i <= Math.min(N - 1, x + R); i++) { const d = Math.hypot(i + 0.5 - x, j + 0.5 - z) / R; if (d < 1) o[j * N + i] += (1 - d * d) * 0.85; } }
    const min = 1 - strength * 0.85; for (let i = 0; i < N * N; i++) o[i] = min + (1 - min) * Math.exp(-o[i]); return o;
  }
  /** x, z, radius, height of everything solid within 45 m of the house. */
  obstacles() { const o: number[] = [], p = this.terrain.plot; for (let i = 0; i < this.solids.length; i += 4) if (p.dist(this.solids[i], this.solids[i + 1]) < 45) o.push(...this.solids.slice(i, i + 4)); return new Float32Array(o); }
  setQuality(o: { lod: number; shadow: number; cover: number }) { this.opts = { ...o }; for (const r of [this.far, this.near]) r.each(f => { f.setLodScale(o.lod); f.setShadowDistance(o.shadow); }); }
  private turn = 0; private was = new THREE.Vector3(1e9, 0, 0); private wasQ = new THREE.Quaternion();
  /** The two fields refill their buffers in turn, so that no frame pays for both; after a jump of the camera at once. */
  update(cam: THREE.PerspectiveCamera, snow = 0) { const jump = cam.position.distanceTo(this.was) > 2 || cam.quaternion.angleTo(this.wasQ) > 0.06; this.was.copy(cam.position); this.wasQ.copy(cam.quaternion); this.turn ^= 1; if (jump || this.turn) this.far.update(cam, snow); if (jump || !this.turn) this.near.update(cam, snow); }
  dispose() { this.far.dispose(); this.near.dispose(); this.group.clear(); }
}
export { clamp, rng };
