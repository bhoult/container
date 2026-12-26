// Where a family would hang its Christmas lights on a home, worked out from the design file: along eaves and gables, the top edge of boxes that have no roof over them, the rails of
// decks and the posts of a porch. The front first, then what the hero view sees. The shapes follow crates/core/src/outside.rs and shell.rs (roof_h, roof_t, gutter, rail, steel).
import * as THREE from 'three';
import type { Home } from '../house/home';

const H = 2.896, W = 2.438, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** A straight string. `out` is the way it faces (level), `back` how far behind it a wall stands (99: none), `sag` how deep it hangs between two clips, `clip` the distance of the clips. */
export interface Run { a: THREE.Vector3; b: THREE.Vector3; out: THREE.Vector3; kind: 'eave' | 'rake' | 'box' | 'rail' | 'ridge'; back: number; sag: number; clip: number; score: number; /** set back by this much once its place is found */ tuck?: number; /** the edge is no straight line: moves a point of the line from a to b onto it */ lay?: (p: THREE.Vector3) => THREE.Vector3 }
/** A post to wrap: its middle at both ends of the wrapping, and half its thickness. */
export interface Post { a: THREE.Vector3; b: THREE.Vector3; r: number }
export interface Box { x: number; z: number; x1: number; z1: number; y: number; id: string; tall: boolean; link: boolean; c: any }
type Side = 'north' | 'south' | 'east' | 'west'; const SIDES: Side[] = ['south', 'east', 'west', 'north'];
const OUT: Record<Side, THREE.Vector3> = { north: V(0, 0, -1), south: V(0, 0, 1), east: V(1, 0, 0), west: V(-1, 0, 0) };
const thick = (r: any) => r.type === 'canopy' ? 0.07 : r.type === 'green' ? 0.20 : r.type === 'flat' ? 0.16 : 0.12;
/** Height of the underside of a roof over a point. */
export function under(r: any, x: number, z: number) {
  const q = r.rect, c = (v: number) => Math.min(1, Math.max(0, v)), fx = c((x - q[0]) / (q[2] - q[0])), fz = c((z - q[1]) / (q[3] - q[1])), up = r.high ?? 'north', ns = up === 'north' || up === 'south'; let k = 0;
  if (r.type === 'shed') k = up === 'north' ? 1 - fz : up === 'south' ? fz : up === 'east' ? fx : 1 - fx; else if (r.type === 'gable') k = 1 - Math.abs(2 * (ns ? fx : fz) - 1); else if (r.type === 'butterfly') k = Math.abs(2 * (ns ? fx : fz) - 1); return r.y + (r.rise ?? 0) * k;
}
const within = (q: number[], x: number, z: number, e = 0) => x > q[0] - e && x < q[2] + e && z > q[1] - e && z < q[3] + e;
/** What stands in the way: boxes with everything between them and the roof over them. */
export class Plan {
  boxes: Box[]; roofs: any[]; decks: any[]; hero: THREE.Vector3;
  constructor(public home: Home) {
    const d = home.design; this.roofs = (d.roofs ?? []).filter((r: any) => r.rect[2] - r.rect[0] > 0.2 && r.rect[3] - r.rect[1] > 0.2); this.decks = d.decks ?? []; this.hero = V(...((d.hero?.eye ?? [9, 2, 10]) as [number, number, number]));
    this.boxes = [...d.containers.map((c: any) => { const l = c.stand ? H : (c.size ?? 40) === 20 ? 6.058 : 12.192, x = c.dir === 'x'; return { x: c.x, z: c.z, x1: c.x + (x ? l : W), z1: c.z + (x ? W : l), y: c.y, id: c.id, tall: false, link: false, c }; }), ...(d.links ?? []).map((l: any) => ({ x: l.x, z: l.z, x1: l.x + l.size[0], z1: l.z + l.size[1], y: l.y, id: l.id, tall: !!l.tall, link: true, c: l }))];
  }
  private rect(b: Box) { return [b.x, b.z, b.x1, b.z1]; }
  /** The top of a box over a point: its own, or the roof that sits on it (gables have walls up to the roof, high glass rooms go up to it). */
  private top(b: Box, x: number, z: number) { const t = b.y + H; let up = t; for (const r of this.roofs) if (within(r.rect, x, z) && (b.tall || r.type === 'gable' && r.walls !== false)) { const h = under(r, x, z); if (h > t - 0.3 && h < t + 5 && !this.boxes.some(o => o !== b && o.y > b.y + 1 && within(this.rect(o), x, z))) up = Math.max(up, h); } return up; }
  solid(p: THREE.Vector3, e = 0) { return this.boxes.some(b => within(this.rect(b), p.x, p.z, e) && p.y > b.y - e && p.y < this.top(b, p.x, p.z) + e); }
  /** The floor of a deck under a point, or the ground. */
  floor(x: number, z: number, below: number) { let y = 0; for (const d of this.decks) if (within(d.rect, x, z) && d.y <= below) y = Math.max(y, d.y); return y; }

  /** No string here: it would lie in a wall or roof, face one, run under another storey, or hang before glass. */
  private blocked(p: THREE.Vector3, out: THREE.Vector3, own: any, rails: Run[], under1 = false) {
    const q = V(0, 0, 0); if (this.solid(p) || this.solid(q.copy(p).addScaledVector(out, 0.12)) || this.solid(q.copy(p).addScaledVector(out, 0.35))) return true;
    if (this.solid(q.copy(p).addScaledVector(out, -0.12).setY(p.y + 0.35))) return true; // another storey stands flush on it
    for (const r of this.roofs) { if (r === own) continue; for (const k of [0, 0.2]) { q.copy(p).addScaledVector(out, k); if (within(r.rect, q.x, q.z, 0.02)) { const h = under(r, q.x, q.z), t = h + thick(r); if (p.y > h - 0.35 && p.y < t + 0.6) return true; } } }
    if (under1) for (const r of this.roofs) if (r !== own && within(r.rect, p.x, p.z, -0.05)) { const h = under(r, p.x, p.z); if (h > p.y && h < p.y + 2.6) return true; } // the high edge of a lean-to under the main roof: nobody sees it
    if (own?.c) { q.copy(p).addScaledVector(out, -0.08); for (const r of this.roofs) if (within(r.rect, q.x, q.z)) { const h = under(r, q.x, q.z); if (h > p.y - 0.2 && h < p.y + 1.7) return true; } } // a box under a roof: the roof has the lights
    for (const d of this.decks) if (d.y > 1.2 && within(d.rect, p.x, p.z, 0.01) && d.y > p.y - 0.2 && d.y < p.y + 0.6) return true;
    for (const r of rails) { const l = q.copy(r.b).sub(r.a), n = l.length(); l.divideScalar(n); const s = p.clone().sub(r.a), t = s.dot(l); if (t > -0.05 && t < n + 0.05 && r.a.y > p.y + 0.3 && r.a.y < p.y + 1.6 && Math.hypot(s.x - l.x * t, s.z - l.z * t) < 0.4) return true; }
    for (const w of this.home.info.panes) { const n = w.n[0] !== 0 ? 0 : 2, t = 2 - n, c = p.toArray(); if (Math.abs(c[n] - (w.a[n] + w.b[n]) / 2) < 0.3 && c[t] > Math.min(w.a[t], w.b[t]) - 0.02 && c[t] < Math.max(w.a[t], w.b[t]) + 0.02 && p.y - 0.07 < Math.max(w.b[1], w.a[1], ...(w.top ?? [])) + 0.02 && p.y > Math.min(w.a[1], w.b[1])) return true; }
    return false;
  }
  /** The parts of a line where a string can hang. */
  private clear(l: Omit<Run, 'back' | 'score'>, own: any, rails: Run[], least: number): Run[] {
    const high = l.kind === 'eave' && own?.type === 'shed' && l.out.dot(OUT[(own.high ?? 'north') as Side]) > 0.9;
    const d = l.b.clone().sub(l.a), n = Math.max(2, Math.ceil(d.length() / 0.04)), out: Run[] = []; let from = -1; const at = (i: number) => l.a.clone().addScaledVector(d, i / n);
    for (let i = 0; i <= n + 1; i++) { const ok = i <= n && !this.blocked(at(i), l.out, own, rails, high); if (ok && from < 0) from = i; if (!ok && from >= 0) { const a = at(from), b = at(i - 1), u = d.clone().normalize(), q = V(0, 0, 0), stop = (p: THREE.Vector3, s: number) => this.solid(q.copy(p).addScaledVector(u, 0.12 * s)); /* an end that was cut off, or that meets a wall, stays a hand's breadth clear of it */ if (from > 0 || stop(a, -1)) a.addScaledVector(u, 0.09); if (i <= n || stop(b, 1)) b.addScaledVector(u, -0.09); if (a.distanceTo(b) >= least && b.clone().sub(a).dot(u) > 0) out.push({ ...l, a, b, back: 99, score: 0 }); from = -1; } } return out;
  }
  /** How far behind a line, and lower, a wall stands. */
  private behind(r: Run) { const m = r.a.clone().lerp(r.b, 0.5), p = V(0, 0, 0); let far = 99; for (const f of [0.2, 0.5, 0.8]) for (let k = 0; k <= 80; k++) { p.copy(r.a).lerp(r.b, f).addScaledVector(r.out, -0.05 * k); p.y = Math.min(p.y, m.y) - 0.5; if (this.solid(p)) { far = Math.min(far, 0.05 * k); break; } } return far; }

  private roofLines(r: any): { l: Omit<Run, 'back' | 'score'>; own: any }[] {
    const q = r.rect, t = thick(r), up: Side = r.high ?? 'north', ns = up === 'north' || up === 'south', pitched = (r.rise ?? 0) > 0.01 && ['gable', 'shed', 'butterfly'].includes(r.type), res: { l: Omit<Run, 'back' | 'score'>; own: any }[] = [], e = 0.030;
    const line = (s: Side, kind: Run['kind'], a: THREE.Vector3, b: THREE.Vector3) => { res.push({ l: { a, b, out: OUT[s], kind, sag: 0.010, clip: 0 }, own: r }); };
    /** the edge on a side from u0 to u1 along it, `drop` under the upper face of the roof, `o` outside its plan */
    const edge = (s: Side, kind: Run['kind'], u0: number, u1: number, drop: number, o: number) => { const f = (u: number) => { const x = s === 'east' ? q[2] : s === 'west' ? q[0] : u, z = s === 'south' ? q[3] : s === 'north' ? q[1] : u; return V(x, under(r, x, z) + t - drop, z).addScaledVector(OUT[s], o); }; line(s, kind, f(u0), f(u1)); };
    const span = (s: Side) => s === 'east' || s === 'west' ? [q[1], q[3]] : [q[0], q[2]];
    if (r.type === 'hat') { // its brim is round at the corners and waves (upright.rs, `brim`): each side takes the edge as far as the middle of the corners
      const [cx, cz, hx, hz] = [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2, (q[2] - q[0]) / 2, (q[3] - q[1]) / 2], N = 3.6, U = 0.5 ** (1 / N), y = r.y + 0.10;
      for (const s of SIDES) { const x = s === 'north' || s === 'south', o = OUT[s], f = (u: number) => V(cx + (x ? u * hx : o.x * (hx + e)), y - 0.02, cz + (x ? o.z * (hz + e) : u * hz)); const lay = (p: THREE.Vector3) => { const u = Math.min(1, Math.abs(x ? (p.x - cx) / hx : (p.z - cz) / hz)), w = (1 - u ** N) ** (1 / N), c = Math.sign(p.x - cx) * (x ? u : w) ** (N / 2), k = Math.sign(p.z - cz) * (x ? w : u) ** (N / 2); if (x) p.z = cz + o.z * (hz * w + e); else p.x = cx + o.x * (hx * w + e); p.y += 0.055 * Math.sin(Math.atan2(k, c) * 3 + 0.6); return p; };
        res.push({ l: { a: f(-U), b: f(U), out: o, kind: 'eave', sag: 0.010, clip: 0, lay }, own: r }); } return res; }
    if (!pitched) { for (const s of SIDES) { const [a, b] = span(s); edge(s, 'eave', a, b, t * 0.62, e); } return res; }
    // the sides where the roof runs level, and the sloping ones
    const level: Side[] = r.type === 'shed' ? [up, ({ north: 'south', south: 'north', east: 'west', west: 'east' } as const)[up]] : ns ? ['east', 'west'] : ['south', 'north'], ends = SIDES.filter(s => !level.includes(s));
    for (const s of level) { const [a, b] = span(s), low = r.type !== 'shed' || s !== up, pipe = low && r.type !== 'butterfly' && r.gutter !== false; edge(s, 'eave', a, b, pipe ? 0.062 : t * 0.62, pipe ? 0.155 : e); }
    for (const s of ends) { const [a, b] = span(s); if (r.type === 'shed') edge(s, 'rake', a, b, t * 0.62, e); else { const m = (a + b) / 2; edge(s, 'rake', a, m, t * 0.62, e); edge(s, 'rake', m, b, t * 0.62, e); } } return res;
  }
  /** Rails as decks() in outside.rs builds them. */
  private railLines(): { l: Omit<Run, 'back' | 'score'>; own: any }[] {
    const res: { l: Omit<Run, 'back' | 'score'>; own: any }[] = [];
    for (const d of this.decks) for (const s of (d.rail ?? []) as Side[]) {
      const r = d.rect, x = s === 'north' || s === 'south', n = OUT[s], plane = s === 'north' ? r[1] : s === 'south' ? r[3] : s === 'west' ? r[0] : r[2], [a0, a1] = x ? [r[0], r[2]] : [r[1], r[3]]; if ((d.steps ?? []).includes(s)) continue;
      const near = (g: number[]) => Math.min(Math.abs(g[1] - r[1]), Math.abs(g[1] - r[3]), Math.abs(g[0] - r[0]), Math.abs(g[0] - r[2])); // a gap belongs to the side it is nearest to, as in Deck::gaps
      const gaps: number[][] = (d.rail_gaps ?? []).filter((g: number[]) => { const o = Math.abs((x ? g[1] : g[0]) - plane); return o < 0.5 && o <= near(g) + 1e-6; }).map((g: number[]) => { const m = x ? g[0] : g[1]; return [m - g[2] / 2, m + g[2] / 2]; });
      for (const k of this.boxes) { const [p0, p1, q0, q1] = x ? [k.x, k.x1, k.z, k.z1] : [k.z, k.z1, k.x, k.x1], o = plane + (n.x + n.z) * 0.12; if (o > q0 && o < q1 && k.y < d.y + 0.6 && k.y + H > d.y + 0.6) gaps.push([p0 - 0.02, p1 + 0.02]); }
      let parts = [[a0 + 0.045, a1 - 0.045]]; for (const g of gaps) parts = parts.flatMap(([a, b]) => [[a, Math.min(b, g[0])], [Math.max(a, g[1]), b]].filter(([a, b]) => b - a > 1.0));
      const style = d.rail_style ?? 'steel', w = ({ glass: 0.020, cable: 0.045, timber: 0.060 } as Record<string, number>)[style] ?? 0.025, step = ({ glass: 1.3, cable: 1.25, timber: 1.6 } as Record<string, number>)[style] ?? 1.5;
      for (const [a, b] of parts) { const f = (u: number) => V(x ? u : plane, d.y + 0.985, x ? plane : u).addScaledVector(n, w - 0.045 + 0.012), c = Math.max(1, Math.ceil((b - a) / step)); res.push({ l: { a: f(a), b: f(b), out: n, kind: 'rail', sag: 0.09, clip: (b - a) / c }, own: d }); }
    } return res;
  }
  private pool?: { runs: Run[]; rails: Run[]; others: Run[]; ridges: Run[] };
  /** Every line where a string could hang, each with its worth; `others` are rails that nobody sees from the front. */
  private every() {
    if (this.pool) return this.pool; const eye = this.hero, seen = (r: Run) => { const m = r.a.clone().lerp(r.b, 0.5); return r.out.dot(eye.clone().sub(m).setY(0).normalize()); };
    const score = (r: Run) => (r.out.z > 0.5 ? 3 : r.out.z < -0.5 ? -1.2 : 0.6) + (r.kind === 'rake' ? 0.6 : 0) + 2 * Math.max(0, seen(r)) + (r.kind === 'rail' ? -0.3 : 0);
    const others: Run[] = [], rails = this.railLines().flatMap(({ l, own }) => { const r: Run = { ...l, back: 99, score: 0 }; r.score = score(r); if (!(r.score > 0.9) && !this.solid(r.a.clone().lerp(r.b, 0.5)) && own) others.push(r); return r.score > 0.9 && !this.solid(r.a.clone().lerp(r.b, 0.5)) && own ? [r] : []; });
    const small = (r: any) => this.roofs.some(o => o !== r && o.y < r.y + 0.4 && within(o.rect, r.rect[0], r.rect[1], 0.05) && within(o.rect, r.rect[2], r.rect[3], 0.05) && r.y < under(o, (r.rect[0] + r.rect[2]) / 2, (r.rect[1] + r.rect[3]) / 2) + 1.6); // a lantern or a second skin on a roof
    const lines = this.roofs.filter(r => !small(r) && Math.min(r.rect[2] - r.rect[0], r.rect[3] - r.rect[1]) > 0.9).flatMap(r => this.roofLines(r));
    for (const b of this.boxes) { if (b.tall) continue; for (const s of SIDES) { const x = s === 'north' || s === 'south', p = s === 'north' ? b.z : s === 'south' ? b.z1 : s === 'west' ? b.x : b.x1, [a, c] = x ? [b.x, b.x1] : [b.z, b.z1]; const add = (u0: number, u1: number, o: number, tuck = 0) => { if (u1 - u0 < 0.3) return; const f = (u: number) => V(x ? u : p, b.y + H - 0.030, x ? p : u).addScaledVector(OUT[s], o); lines.push({ l: { a: f(u0 + 0.01), b: f(u1 - 0.01), out: OUT[s], kind: 'box', sag: 0.010, clip: 0, tuck }, own: b }); };
      if (b.c.doors === s) { add(a + 0.20, c - 0.20, 0.012, 0.066); continue; } /* the header over cargo doors lies back between the corner fittings (iso_doors_*) */ let u = a; const panels = (b.c.clad ?? []).filter((k: any) => k.side === s).map((k: any) => k.span ? [Math.max(a, Math.min(...k.span as number[])), Math.min(c, Math.max(...k.span as number[]))] : [a, c]).sort((q: number[], r: number[]) => q[0] - r[0]); for (const [q, r] of panels) { add(u, q, 0.012); add(q, r, 0.057); u = Math.max(u, r); } /* boards stand 45 mm out */ add(u, c, 0.012); } }
    let runs = lines.flatMap(({ l, own }) => this.clear(l, own, rails, l.kind === 'rake' ? 0.6 : 0.9)); for (const r of runs) if (r.tuck) { r.a.addScaledVector(r.out, -r.tuck); r.b.addScaledVector(r.out, -r.tuck); } runs = join(runs); for (const r of runs) { r.score = score(r); r.back = this.behind(r); }
    const ridges = this.roofs.filter(r => r.type === 'gable' && (r.rise ?? 0) > 0.15 && !small(r)).flatMap(r => { const q = r.rect, ns = r.high === 'north' || r.high === 'south' || !r.high, x = (q[0] + q[2]) / 2, z = (q[1] + q[3]) / 2, y = r.y + r.rise + thick(r) + 0.015, l = ns ? { a: V(x, y, q[1] + 0.06), b: V(x, y, q[3] - 0.06) } : { a: V(q[0] + 0.06, y, z), b: V(q[2] - 0.06, y, z) }, out = ns ? V(eye.x > x ? 1 : -1, 0, 0) : V(0, 0, eye.z > z ? 1 : -1); return this.clear({ ...l, out, kind: 'ridge', sag: 0, clip: 0 }, r, rails, 0.9).map(k => ({ ...k, score: 1 })); });
    return this.pool = { runs, rails, others, ridges };
  }
  /** What medium and high hang besides `runs`: the other sides, the lesser roofs and rails, and at last the ridges. */
  rest(used: Run[], most: number, ridges: boolean): Run[] {
    const { runs, rails, others, ridges: top } = this.every(), out: Run[] = []; let sum = 0; for (const r of [...(ridges ? top : []), ...[...runs, ...rails, ...others].filter(r => !used.includes(r) && !this.roofs.some(o => o.type === 'hat' && within(o.rect, r.a.x, r.a.z, 0.3) && Math.abs(r.a.y - o.y) < 0.5)).sort((a, b) => b.score - a.score)]) { const n = r.a.distanceTo(r.b); if (sum + n > most) continue; sum += n; out.push(r); } return out;
  }
  /** The strings of a modest display, best first, not more than `most` metres. */
  runs(most = 85): Run[] {
    const { runs, rails } = this.every(), all = [...runs.filter(r => r.score > 0.55), ...rails].sort((a, b) => b.score - a.score), out: Run[] = []; let sum = 0; for (const r of all) { const n = r.a.distanceTo(r.b); if (sum + n > most && sum > most * 0.6) continue; sum += n; out.push(r); if (out.length >= 14) break; } return out;
  }
  /** The posts of the porch that stand in front, at most `most` of them; with `round` those of all sides and storeys. */
  posts(most = 6, round = false): Post[] {
    const all: Post[] = []; const add = (x: number, z: number, y0: number, y1: number, r: number) => { const a = V(x, Math.max(y0, this.floor(x, z, y1 - 1.2)) + 0.32, z), b = V(x, y1 - 0.22, z); if (b.y - a.y > 1.2 && !all.some(p => Math.hypot(p.a.x - x, p.a.z - z) < 0.3 && Math.abs(p.a.y - a.y) < 1) && !this.solid(a.clone().lerp(b, 0.5), 0.09)) all.push({ a, b, r }); };
    for (const r of this.roofs) for (const p of r.posts ?? []) add(p[0], p[1], p[2], under(r, p[0], p[1]) - 0.14, 0.045);
    for (const s of this.home.design.steel ?? []) { const [a, b] = [s.from, s.to], w = s.size ?? 0.15; if (Math.hypot(a[0] - b[0], a[2] - b[2]) < 0.05 && Math.abs(a[1] - b[1]) > 1.9 && w <= 0.2 && w >= 0.06 && s.shape !== 'i') add(a[0], a[2], Math.min(a[1], b[1]), Math.max(a[1], b[1]), w / 2); }
    const lone = all.filter(p => all.filter(o => o !== p && Math.hypot(o.a.x - p.a.x, o.a.z - p.a.z) < 0.75).length < 1); /* else battens, a screen, a frame */ const front = Math.max(-1e9, ...lone.map(p => p.a.z)); return lone.filter(p => round || p.a.z > front - 0.8 && p.a.z > 0 && p.a.y < 2).sort((a, b) => a.a.distanceTo(this.hero) - b.a.distanceTo(this.hero)).slice(0, most);
  }
}
/** A front door: the middle of its threshold on the outside, the way out, half its width. */
export interface Door { p: THREE.Vector3; n: THREE.Vector3; half: number; mover: number }
/** Things that stand somewhere, as boxes in their own frame. */
interface Thing { inv: THREE.Matrix4; lo: number[]; hi: number[]; y0: number; y1: number }
export class Places {
  things: Thing[] = []; /** where the tour's camera passes: x, y, z */ way: number[][] = [];
  constructor(private plan: Plan, private home: Home) {
    const index = JSON.parse(home.source.models); for (const it of home.info.items) { const m = index[it.m]; if (!m?.min) continue; const M = new THREE.Matrix4().fromArray(it.mat), y = it.mat[13]; if (m.max[1] - m.min[1] < 0.05) continue; /* mats and rugs */ this.things.push({ inv: M.clone().invert(), lo: m.min, hi: m.max, y0: y + m.min[1], y1: y + m.max[1] }); }
  }
  doors(): Door[] {
    const d = this.home.design, out: Door[] = [], put = (p: THREE.Vector3, n: THREE.Vector3, half: number) => { let mover = -1, near = 0.7; this.home.info.movers.forEach((m, i) => { const q = Math.hypot(m.center[0] - p.x, m.center[2] - p.z); if (m.kind === 'hinge' && q < near && Math.abs(m.center[1] - p.y - 1.05) < 0.8) { near = q; mover = i; } }); out.push({ p, n, half, mover }); };
    for (const o of d.openings ?? []) { if (!o.entry) continue; const b = this.plan.boxes.find(b => b.id === o.c); if (!b) continue; const m = (o.span[0] + o.span[1]) / 2, s = o.side as Side; put(V(s === 'east' ? b.x1 : s === 'west' ? b.x : m, b.y + 0.17, s === 'south' ? b.z1 : s === 'north' ? b.z : m), OUT[s].clone(), Math.abs(o.span[1] - o.span[0]) / 2); }
    for (const q of d.partitions ?? []) for (const o of q.openings ?? []) if (o.entry) { const b = this.plan.boxes.find(b => b.id === q.c); if (!b) continue; const m = (o.span[0] + o.span[1]) / 2, x = Math.abs(q.from[0] - q.to[0]) > Math.abs(q.from[1] - q.to[1]), p = x ? V(m, b.y + 0.17, q.from[1]) : V(q.from[0], b.y + 0.17, m), n = x ? V(0, 0, 1) : V(1, 0, 0), porch = (k: number) => this.home.info.rooms.some(r => (r.outdoor || r.kind === 'porch') && within([r.lo[0], r.lo[2], r.hi[0], r.hi[2]], p.x + n.x * k, p.z + n.z * k)); if (!porch(0.5) && porch(-0.5)) n.negate(); put(p, n, Math.abs(o.span[1] - o.span[0]) / 2); }
    return out;
  }
  /** Distance from a point to the nearest thing between two heights; what hangs above or lies below does not count. */
  gap(x: number, z: number, y0: number, y1: number) { let near = 9; const q = V(0, 0, 0); for (const t of this.things) { if (t.y0 > y1 || t.y1 < y0 + 0.04) continue; q.set(x, 0, z).applyMatrix4(t.inv); near = Math.min(near, Math.hypot(Math.max(t.lo[0] - q.x, 0, q.x - t.hi[0]), Math.max(t.lo[2] - q.z, 0, q.z - t.hi[2]))); } return near; }
  private walked(p: THREE.Vector3, r: number) { return this.way.some(w => Math.abs(w[1] - p.y - 1.4) < 1.1 && Math.hypot(w[0] - p.x, w[2] - p.z) < r + 0.36); }
  /** Would something that stands at p be in the way of a door leaf, or before a way through? */
  private doorway(p: THREE.Vector3, r: number) {
    for (const m of this.home.info.movers) { if (Math.abs(m.center[1] - p.y - 1) > 1.4) continue; const cx = m.center[0], cz = m.center[2]; if (m.kind === 'hinge') { const arm = Math.hypot(cx - m.origin[0], cz - m.origin[2]) * 2; for (const f of [0, 0.25, 0.5, 0.75, 1]) { const a = m.amount * f, dx = (cx - m.origin[0]) * 2, dz = (cz - m.origin[2]) * 2, ex = m.origin[0] + dx * Math.cos(a) + dz * Math.sin(a), ez = m.origin[2] - dx * Math.sin(a) + dz * Math.cos(a); for (const k of [0.33, 0.66, 1]) if (Math.hypot(p.x - m.origin[0] - (ex - m.origin[0]) * k, p.z - m.origin[2] - (ez - m.origin[2]) * k) < r + 0.08) return true; } if (Math.hypot(p.x - cx, p.z - cz) < arm * 0.5 + r + 0.25) return true; } else if (Math.hypot(p.x - cx, p.z - cz) < 0.75 + r) return true; }
    for (const w of this.home.info.panes) { if (w.kind !== 'slider' && !w.entry || p.y < w.a[1] - 0.6 || p.y > w.b[1] && p.y > w.a[1]) continue; const n = w.n[0] !== 0 ? 0 : 2, t = 2 - n, c = p.toArray(); if (Math.abs(c[n] - (w.a[n] + w.b[n]) / 2) < 0.75 + r && c[t] > Math.min(w.a[t], w.b[t]) - r - 0.1 && c[t] < Math.max(w.a[t], w.b[t]) + r + 0.1) return true; }
    return false;
  }
  /** A free corner of a living room for a tree of radius r and height h: clear of furniture, doors, fires and what has fronts to open, and nobody loses a way through the room. */
  inside(r: number, h: number): { p: THREE.Vector3; cost: number; room: number } | null {
    const S = 0.08, WAY = 0.34, d = this.home.design; let best: { p: THREE.Vector3; cost: number; room: number } | null = null; const names = this.home.info.items.map(i => ({ m: i.m, x: i.mat[12], y: i.mat[13], z: i.mat[14] }));
    this.home.info.rooms.forEach((q, k) => {
      if (q.outdoor || !/living|lounge/.test(q.kind) || q.hi[1] - q.lo[1] < h + 0.2) return; const [x0, y, z0] = q.lo, [x1, , z1] = q.hi, nx = Math.floor((x1 - x0) / S), nz = Math.floor((z1 - z0) / S), near = new Float32Array(nx * nz), X = (i: number) => x0 + (i + 0.5) * S, Z = (j: number) => z0 + (j + 0.5) * S;
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) near[j * nx + i] = Math.min(this.gap(X(i), Z(j), y + 0.02, y + 1.7), Math.min(X(i) - x0, x1 - X(i), Z(j) - z0, z1 - Z(j)) + 0.14);
      const parts = (skip: (i: number) => boolean) => { const id = new Int32Array(nx * nz).fill(-1), sizes: number[] = []; for (let s = 0; s < id.length; s++) { if (id[s] >= 0 || near[s] < WAY || skip(s)) continue; const st = [s]; id[s] = sizes.length; let n = 0; while (st.length) { const c = st.pop()!; n++; const i = c % nx, j = (c - i) / nx; for (const [a, b] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) { if (a < 0 || b < 0 || a >= nx || b >= nz) continue; const m = b * nx + a; if (id[m] < 0 && near[m] >= WAY && !skip(m)) { id[m] = sizes.length; st.push(m); } } } sizes.push(n); } return sizes.filter(n => n > 6); };
      const ways: number[][] = []; for (const w of d.partitions ?? []) for (const o of w.openings ?? []) { const x = Math.abs(w.from[0] - w.to[0]) > Math.abs(w.from[1] - w.to[1]), a = Math.min(...o.span), b = Math.max(...o.span); ways.push(x ? [a, w.from[1], b, w.from[1]] : [w.from[0], a, w.from[0], b]); }
      for (const o of d.openings ?? []) if (o.type === 'open' || o.type === 'door' || o.type === 'slider' || o.type === 'garage') { const b = this.plan.boxes.find(b => b.id === o.c); if (!b || Math.abs(b.y + 0.17 - y) > 0.6) continue; const a = Math.min(...(o.span as number[])), c = Math.max(...(o.span as number[])), u = o.side === 'south' ? b.z1 : o.side === 'north' ? b.z : o.side === 'east' ? b.x1 : b.x; ways.push(o.side === 'south' || o.side === 'north' ? [a, u, c, u] : [u, a, u, c]); }
      const before = parts(() => false).length; for (let z = z0 + r * 0.92; z <= z1 - r * 0.92; z += 0.06) for (let x = x0 + r * 0.92; x <= x1 - r * 0.92; x += 0.06) {
        if (this.gap(x, z, y + 0.02, y + h) < r * 0.93 + 0.03) continue; const p = V(x, y, z); if (this.doorway(p, r) || this.walked(p, r)) continue; if (ways.some(w => Math.hypot(Math.max(w[0] - x, 0, x - w[2]), Math.max(w[1] - z, 0, z - w[3])) < r + (Math.max(w[2] - w[0], w[3] - w[1]) > 2.2 ? 0.35 : 0.75))) continue;
        if (names.some(n => Math.abs(n.y - y) < 1.6 && Math.hypot(n.x - x, n.z - z) < r + (/stove|fire/.test(n.m) ? 1.0 : /^(k_|kitchen|wardrobe|closet|pantry|desk|fridge)/.test(n.m) ? 0.95 : 0))) continue;
        const wx = Math.min(x - x0, x1 - x), wz = Math.min(z - z0, z1 - z); if (Math.min(wx, wz) > r + 0.25) continue; const after = parts(i => Math.hypot(X(i % nx) - x, Z((i - i % nx) / nx) - z) < r + WAY); if (after.length > before || !after.length) continue;
        const cost = wx + wz + (Math.max(wx, wz) > r + 0.5 ? 0.4 : 0); if (!best || cost < best.cost) best = { p, cost, room: k };
      }
    }); return best;
  }
  private posts: number[][] | null = null;
  /** A free place outside for a tree of radius r and height h near a front door, and how good it is (small is good). */
  outside(d: Door, r: number, h: number): { p: THREE.Vector3; cost: number } | null {
    const plan = this.plan, eye = plan.hero, side = V(d.n.z, 0, -d.n.x), panes = this.home.info.panes; let best: { p: THREE.Vector3; cost: number } | null = null; const dg = this.home.design;
    this.posts ??= [...plan.roofs.flatMap(q => (q.posts ?? []).map((p: number[]) => [p[0], p[1], 0.05])), ...(dg.steel ?? []).flatMap((s: any) => Math.min(s.from[1], s.to[1]) > d.p.y + 1.7 || Math.max(s.from[1], s.to[1]) < d.p.y ? [] : Array.from({ length: 9 }, (_, i) => [s.from[0] + (s.to[0] - s.from[0]) * i / 8, s.from[2] + (s.to[2] - s.from[2]) * i / 8, (s.size ?? 0.15) / 2, s.from[1] + (s.to[1] - s.from[1]) * i / 8]).filter(q => q[3] < d.p.y + 1.7))];
    for (let f = 0.25; f < 4.2; f += 0.1) for (let l = -3.6; l <= 3.6; l += 0.1) {
      if (Math.abs(l) < 0.42 + r * 0.95 && f < 3.4) continue; const p = d.p.clone().addScaledVector(d.n, f).addScaledVector(side, l); p.y = 0; let deck: any = null; for (const k of plan.decks) if (within(k.rect, p.x, p.z) && k.y < d.p.y + 0.3 && k.y > p.y) { p.y = k.y; deck = k; } if (Math.abs(p.y - d.p.y) > 0.75) continue;
      if (deck ? !plan.decks.some(k => k.y === deck.y && within(k.rect, p.x, p.z, -0.24)) : plan.decks.some(k => k.y < 1.2 && within(k.rect, p.x, p.z, r * 0.8))) continue;
      const porch = this.home.info.rooms.find(q => q.kind === 'porch' && !q.outdoor && within([q.lo[0], q.lo[2], q.hi[0], q.hi[2]], p.x, p.z) && Math.abs(q.lo[1] - d.p.y) < 0.5); if (porch) { if (!within([porch.lo[0], porch.lo[2], porch.hi[0], porch.hi[2]], p.x, p.z, -r * 0.85)) continue; p.y = porch.lo[1]; } else { let hit = false; for (let a = 0; a < 12 && !hit; a++) for (const y of [0.5, h * 0.6]) if (plan.solid(V(p.x + Math.cos(a / 6 * Math.PI) * r * 0.95, p.y + y, p.z + Math.sin(a / 6 * Math.PI) * r * 0.95), 0.04)) { hit = true; break; } if (hit) continue; }
      if (plan.roofs.some(q => within(q.rect, p.x, p.z) && under(q, p.x, p.z) > p.y + 0.5 && under(q, p.x, p.z) < p.y + h + 0.12) || this.gap(p.x, p.z, p.y, p.y + h * 0.9) < r * 0.92 + 0.04 || this.posts.some(q => Math.hypot(p.x - q[0], p.z - q[1]) < r * 0.85 + q[2]) || this.doorway(p, r * 0.9) || this.walked(p, r)) continue;
      if (deck) { const [x0, z0, x1, z1] = deck.rect, st: Side[] = deck.steps ?? []; if (st.includes('south') && z1 - p.z < 0.45 && Math.abs(l) < 1.4 || st.includes('west') && p.x - x0 < 0.45 || st.includes('east') && x1 - p.x < 0.45 || st.includes('north') && p.z - z0 < 0.45 || (deck.rail_gaps ?? []).some((g: number[]) => Math.hypot(p.x - g[0], p.z - g[1]) < g[2] / 2 + r + 0.3)) continue; }
      let cost = Math.hypot(Math.max(0, Math.abs(l) - 1), f * 0.9) + (deck || porch ? 0 : 1.1); let wall = false; for (let a = 0; a < 8 && !wall; a++) wall = plan.solid(V(p.x + Math.cos(a / 4 * Math.PI) * (r + 0.3), p.y + 1, p.z + Math.sin(a / 4 * Math.PI) * (r + 0.3))); if (!wall) cost += 0.9; const view = eye.clone().sub(d.p).setY(0).normalize(); cost -= 0.5 * Math.sign(l) * side.dot(view); if (!plan.solid(p.clone().addScaledVector(view, 1.2).setY(p.y + 1)) && !plan.solid(p.clone().addScaledVector(view, 2.4).setY(p.y + 1))) cost -= 0.4;
      for (const w of panes) { const n = w.n[0] !== 0 ? 0 : 2, t = 2 - n, c = p.toArray(); if (Math.abs(c[n] - (w.a[n] + w.b[n]) / 2) < 1.5 && c[t] > Math.min(w.a[t], w.b[t]) - r * 0.5 && c[t] < Math.max(w.a[t], w.b[t]) + r * 0.5 && Math.min(w.a[1], w.b[1]) < p.y + h * 0.8 && Math.max(w.a[1], w.b[1]) > p.y) { cost += 0.9; break; } }
      const ex = eye.x - d.p.x, ez = eye.z - d.p.z, el = Math.hypot(ex, ez); if (Math.abs((p.x - d.p.x) * ez - (p.z - d.p.z) * ex) / el < r + 0.30 && (p.x - d.p.x) * ex + (p.z - d.p.z) * ez > 0) cost += 1.3; // it would hide the wreath
      if (!best || cost < best.cost) best = { p, cost };
    } return best;
  }
}
/** Runs that go on from one box or roof to the next become one. */
function join(runs: Run[]): Run[] {
  const l = [...runs]; for (let i = 0; i < l.length; i++) for (let j = 0; j < l.length; j++) { if (i === j) continue; const p = l[i], q = l[j]; if (p.kind !== q.kind || p.out.dot(q.out) < 0.99 || p.b.distanceTo(q.a) > 0.14) continue; const u = p.b.clone().sub(p.a).normalize(), v = q.b.clone().sub(q.a).normalize(), w = q.b.clone().sub(p.a).normalize(); if (u.dot(v) < 0.9999 || u.dot(w) < 0.9999 || q.a.clone().sub(p.b).addScaledVector(u, -q.a.clone().sub(p.b).dot(u)).length() > 0.02) continue; l[i] = { ...p, b: q.b }; l.splice(j, 1); i = -1; break; } return l;
}
