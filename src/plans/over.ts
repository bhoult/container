// A pale floor plan, cut close round the home and as large as the paper allows, to draw wires and pipes over; signs, room names that keep out of their way, small drawing helpers. For the wiring and the plumbing sheets.
import { h, svg, type Kid } from '../ui/dom.ts';
import { drawPlan } from '../ui/plan.ts';
import { cd, cw, type Rect } from '../ui/summary.ts';
import { beside, Draw, esc, FT, legend, pxPerM, ROOM, SCALES, wide, type Scale } from './base.ts';
import type { PlanCtx } from './types.ts';

/** What the drawing must show of a storey, metres. */
export type Crop = [x0: number, z0: number, x1: number, z1: number];
const PAD = 8, SIDE = 138;
/** The boxes of the whole home with `more` round them, so that all storeys sit at the same place on their sheets. */
export const crop = (c: PlanCtx, more: Rect[] = [], e = 0.35): Crop => { const B: Rect[] = [...c.d.containers.map(b => [b.x, b.z, b.x + cw(b), b.z + cd(b)] as Rect), ...more]; return [Math.min(...B.map(b => b[0])) - e, Math.min(...B.map(b => b[1])) - e, Math.max(...B.map(b => b[2])) + e, Math.max(...B.map(b => b[3])) + e]; };
export interface Lay { scale: Scale; up: boolean; /** legend beside the drawing */ side: boolean }
/** Largest scale at which that fits the paper: lying with the signs below or beside it, or upright; `foot` px are left below. */
export function scaleOf(q: Crop, foot = 44, from = 48): Lay { const w = q[2] - q[0], z = q[3] - q[1], best = (r: readonly number[], sx: number, sy: number) => { const i = SCALES.findIndex(s => s.k >= from && w * pxPerM(s) + 2 * PAD <= r[0] - sx && z * pxPerM(s) + 2 * PAD + 14 <= r[1] - sy); return i < 0 ? SCALES.length - 1 : i; }, f = best(ROOM.flat, 0, foot), b = best(ROOM.flat, SIDE + 14, 0), u = best(ROOM.up, 0, foot + 30), n = Math.min(f, b, u); return { scale: SCALES[n], up: f > n && b > n, side: f > n && b === n }; }
/** The drawing with its signs, below or beside it. */
export const laid = (l: Lay, o: Over, key: [(d: Draw) => void, string][], ...under: Kid[]): Kid[] => l.side ? [h('div', { class: 'sided' }, beside(`1fr ${SIDE}px`, o.node(), legend(key))), ...under] : [o.node(), legend(key), ...under];

type Box4 = [number, number, number, number];
/** A drawing whose labels keep out of each other's way. */
export class Paper extends Draw {
  protected taken: Box4[] = []; protected walls: Box4[] = []; protected view: Box4 = [0, 0, this.w, this.h];
  /** Keeps names and labels away from here, px. */
  keep(x0: number, y0: number, x1: number, y1: number) { this.taken.push([Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)]); return this; }
  protected clash(b: Box4) { let s = 0; for (const [l, f] of [[this.taken, 1], [this.walls, 0.4]] as const) for (const t of l) s += f * Math.max(0, Math.min(b[2], t[2]) - Math.max(b[0], t[0])) * Math.max(0, Math.min(b[3], t[3]) - Math.max(b[1], t[1])); const [vx, vy, vw, vh] = this.view; if (b[0] < vx + 2 || b[1] < vy + 2 || b[2] > vx + vw - 2 || b[3] > vy + vh - 2) s += 4000; return s; }
  /** A short label near a point, where it covers least; `at` = the places to try, px from the point; with a thin line when it had to go far. */
  label(x: number, y: number, t: string, at: [number, number][], o: { size?: number; bold?: boolean; cls?: string; lead?: boolean } = {}) {
    const z = o.size ?? 8, w = wide(t, z) + 1; let best: { x: number; y: number; k: number; i: number } | null = null; at.forEach(([dx, dy], i) => { const [vx, vy, vw, vh] = this.view, cx = Math.min(Math.max(x + dx + Math.sign(dx) * w / 2, vx + 3 + w / 2), vx + vw - 3 - w / 2), cy = Math.min(Math.max(y + dy, vy + 3 + z / 2), vy + vh - 3 - z / 2), b: [number, number, number, number] = [cx - w / 2, cy - z * 0.5, cx + w / 2, cy + z * 0.5], k = this.clash(b) + i * 0.8; if (!best || k < best.k) best = { x: cx, y: cy, k, i }; }); const b = best as { x: number; y: number; k: number; i: number } | null; if (!b) return this;
    if (o.lead && Math.hypot(b.x - x, b.y - y) > w / 2 + 12) this.line(x, y, b.x + (b.x > x ? -w / 2 : b.x < x - 1 ? w / 2 : 0), b.y, 'dim'); this.text(b.x, b.y + z * 0.36, t, { size: z, bold: o.bold, cls: o.cls }); return this.keep(b.x - w / 2, b.y - z * 0.5, b.x + w / 2, b.y + z * 0.5);
  }
}
export class Over extends Paper {
  private plan: string;
  constructor(public c: PlanCtx, public li: number, q: Crop, public scale: Scale, private name: string, o: { furn?: boolean } = {}) {
    const p = drawPlan(c.d, c.models, c.L, li, { w: 0, h: 0, pxPerM: pxPerM(scale), font: 9, labels: false, bar: false, dims: false }); super(p.w, p.h, p.k, p.x0, p.z0, -1); this.view = [p.x0 + q[0] * p.k - PAD, p.z0 + q[1] * p.k - PAD, (q[2] - q[0]) * p.k + 2 * PAD, (q[3] - q[1]) * p.k + 2 * PAD + 14]; this.plan = o.furn === false ? p.svg.replace(/<g class="furn">.*?<\/g>(?=<g class="(glass|thin|wall|over)")/s, '') : p.svg; const e = 0.09; for (const b of c.d.containers) if (!b.open_air && !b.link && Math.abs(b.y - c.L[li].y) < 1) { const [x0, z0, x1, z1] = [b.x, b.z, b.x + cw(b), b.z + cd(b)]; for (const q of [[x0, z0, x1, z0 + e], [x0, z1 - e, x1, z1], [x0, z0, x0 + e, z1], [x1 - e, z0, x1, z1]]) this.walls.push([this.X(q[0]), this.Y(q[1]), this.X(q[2]), this.Y(q[3])]); }
  }
  /** Names of the rooms where they cover the fewest signs; call it after everything else. */
  rooms(size = 8.5) {
    for (const r of [...this.c.L[this.li].rooms].filter(r => !r.outdoor)) { const [x0, y0, x1, y1] = [this.X(r.rect[0]) + 7, this.Y(r.rect[1]) + 7, this.X(r.rect[2]) - 7, this.Y(r.rect[3]) - 7], words = r.name.split(' '); let best: { x: number; y: number; k: number; l: string[]; z: number } | null = null;
      for (const z of [size, size * 0.86]) for (let n = 1; n <= Math.min(3, words.length); n++) { const l = lines(words, n), w = Math.max(...l.map(t => wide(t, z))), e = l.length * z * 1.12; if (w > x1 - x0 + 6 && n < Math.min(3, words.length)) continue; for (let i = 0; i <= 12; i++) for (let j = 0; j <= 10; j++) { const cx = (x0 + x1) / 2 + (i / 12 - 0.5) * Math.max(0, x1 - x0 - w), cy = (y0 + y1) / 2 + (j / 10 - 0.5) * Math.max(0, y1 - y0 - e), k = this.clash([cx - w / 2 - 1, cy - e / 2, cx + w / 2 + 1, cy + e / 2]) + Math.max(0, w - (x1 - x0)) * 6 + (size - z) * 14 + n * 3 + Math.hypot(cx - (x0 + x1) / 2, cy - (y0 + y1) / 2) * 0.05; if (!best || k < best.k) best = { x: cx, y: cy, k, l, z }; } }
      if (best) { const { x, y, l, z } = best, e = l.length * z * 1.12; l.forEach((t, i) => this.text(x, y - e / 2 + z * (0.86 + i * 1.12), t, { size: z, cls: 'soft' })); const w = Math.max(...l.map(t => wide(t, z))); this.keep(x - w / 2, y - e / 2, x + w / 2, y + e / 2); } } return this;
  }
  node() {
    const [x, y, w, z] = this.view, feet = w > 420 ? 10 : 5; this.bar(x + PAD - 6, y + z - 3, feet); this.north(x + w - 18, y + z - 8, 5);
    const t = h('div', { class: 'dr', tabindex: 0 }, svg(this.plan)), s = t.querySelector('svg')!; if (!s) return t; s.setAttribute('viewBox', [x, y, w, z].map(v => v.toFixed(1)).join(' ')); s.setAttribute('width', w.toFixed(1)); s.setAttribute('height', z.toFixed(1)); s.classList.add('under'); s.append(...svg(`<svg><g class="draw">${this.inner()}</g></svg>`).childNodes); s.setAttribute('aria-label', esc(this.name)); return t;
  }
}
const lines = (words: string[], n: number) => { if (n === 1) return [words.join(' ')]; const all = words.join(' ').length, o: string[] = []; let cur = ''; for (const w of words) { if (cur && cur.length + w.length / 2 > all / n && o.length < n - 1) { o.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w; } o.push(cur); return o; };
export const feet = (m: number) => Math.round(m / FT);
/** Up to the next `to` feet, for shopping lists. */ export const upTo = (m: number, to: number) => Math.ceil(m / FT / to) * to;
export const thousands = (v: number) => Math.round(v).toLocaleString('en-US');
/** "1 socket", "3 sockets". */ export const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
