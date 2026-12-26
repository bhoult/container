// Finds ways for pipes on a grid: short, with few bends, round what is in the way, joining what is there already.
import type { Rect } from '../ui/summary.ts';
import type { V2 } from './rooms.ts';

export const STEP = 0.1;
/** Cells of 10 cm over a field; `ok` says where a pipe may lie. */
export class Grid {
  nx: number; nz: number; free: Uint8Array; /** for each cell with a pipe in it the next one downstream, -1: none, -2: the end */ next: Int32Array; /** what lies there: number of the pipe tree */ own: Int16Array;
  constructor(public r: Rect, ok: (x: number, z: number) => boolean) { this.nx = Math.round((r[2] - r[0]) / STEP) + 1; this.nz = Math.round((r[3] - r[1]) / STEP) + 1; const n = this.nx * this.nz; this.free = new Uint8Array(n); this.next = new Int32Array(n).fill(-1); this.own = new Int16Array(n).fill(-1); for (let i = 0; i < n; i++) { const [x, z] = this.at(i); this.free[i] = ok(x, z) ? 1 : 0; } }
  at(i: number): V2 { return [this.r[0] + (i % this.nx) * STEP, this.r[1] + Math.floor(i / this.nx) * STEP]; }
  cell(x: number, z: number) { const a = Math.min(Math.max(Math.round((x - this.r[0]) / STEP), 0), this.nx - 1), b = Math.min(Math.max(Math.round((z - this.r[1]) / STEP), 0), this.nz - 1); return b * this.nx + a; }
  /** The nearest cell where a pipe may lie and none does. */
  near(x: number, z: number, max = 0.6): number { let best = -1, d = max; const c = this.cell(x, z), a = c % this.nx, b = Math.floor(c / this.nx), m = Math.ceil(max / STEP); for (let j = Math.max(0, b - m); j <= Math.min(this.nz - 1, b + m); j++) for (let i = Math.max(0, a - m); i <= Math.min(this.nx - 1, a + m); i++) { const q = j * this.nx + i; if (!this.free[q] || this.next[q] !== -1) continue; const [p, r] = this.at(q), e = Math.hypot(p - x, r - z); if (e < d) { d = e; best = q; } } return best; }
  /** Cheapest way from a cell to any cell for which `goal` holds; it never runs over another pipe. The cells from the start to the goal. */
  route(from: number, goal: (i: number) => boolean, o: { turn?: number; max?: number; cost?: (i: number) => number } = {}): number[] | null {
    if (from < 0) return null; const { nx, nz } = this, turn = o.turn ?? 4, max = (o.max ?? 60) / STEP, dirs = [1, nx, -1, -nx], best = new Map<number, number>(), prev = new Map<number, number>(), H: [number, number][] = []; const push = (k: number, s: number) => { H.push([k, s]); let i = H.length - 1; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, pop = () => { const t = H[0], e = H.pop()!; if (H.length) { H[0] = e; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[i][0] <= H[c][0]) break; [H[c], H[i]] = [H[i], H[c]]; i = c; } } return t; };
    for (let d = 0; d < 4; d++) { best.set(from * 4 + d, 0); push(0, from * 4 + d); } if (goal(from)) return [from];
    while (H.length) { const [k, s] = pop(); if (k > (best.get(s) ?? 1e9)) continue; const i = s >> 2, d = s & 3; if (i !== from && goal(i)) { const out = [i]; let q = s; while (prev.has(q)) { q = prev.get(q)!; if (out.at(-1) !== q >> 2) out.push(q >> 2); } return out.reverse(); } if (i !== from && this.next[i] !== -1) continue;
      for (let e = 0; e < 4; e++) { if (e === ((d + 2) & 3) && i !== from) continue; const a = i % nx, b = Math.floor(i / nx); if (e === 0 && a === nx - 1 || e === 2 && a === 0 || e === 1 && b === nz - 1 || e === 3 && b === 0) continue; const j = i + dirs[e]; if (!this.free[j] && !goal(j)) continue; if (this.next[j] !== -1 && !goal(j)) continue; const c = k + 1 + (e !== d && i !== from ? turn : 0) + (o.cost?.(j) ?? 0); if (c > max) continue; const t = j * 4 + e; if (c < (best.get(t) ?? 1e9)) { best.set(t, c); prev.set(t, s); push(c, t); } } }
    return null;
  }
  /** Lays a pipe along these cells; the last one is the end or belongs to the pipe it joins. */
  lay(l: number[], own: number, end = false) { for (let i = 0; i + 1 < l.length; i++) { this.next[l[i]] = l[i + 1]; this.own[l[i]] = own; } if (end) { this.next[l.at(-1)!] = -2; this.own[l.at(-1)!] = own; } }
  /** From a cell down to the end. */
  *down(i: number): Generator<number> { let n = 0; while (i >= 0 && n++ < 9999) { yield i; i = this.next[i]; } }
  copy(): Grid { const g = Object.create(Grid.prototype) as Grid; Object.assign(g, this); g.next = this.next.slice(); g.own = this.own.slice(); return g; }
}
/** Corners only. */
export function corners(p: V2[]): V2[] { return p.filter((q, i) => !i || i === p.length - 1 || Math.abs((q[0] - p[i - 1][0]) * (p[i + 1][1] - q[1]) - (q[1] - p[i - 1][1]) * (p[i + 1][0] - q[0])) > 1e-9); }
export const lengthOf = (p: number[][]) => p.reduce((a, q, i) => i ? a + Math.hypot(...q.map((v, j) => v - p[i - 1][j])) : 0, 0);
