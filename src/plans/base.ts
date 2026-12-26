// What all sheets share: sizes in feet and inches, scales, drawing with dimension lines, the faint floor plan to draw over, tables and notes. Drawings are made in CSS pixels, 96 to the inch of paper, so that a ruler can read them.
import { h, svg, type Kid } from '../ui/dom.ts';
import { drawPlan, type Plan } from '../ui/plan.ts';
import type { Rect } from '../ui/summary.ts';
import type { PlanCtx, Sheet } from './types.ts';

export const IN = 96, FT = 0.3048, INCH = 0.0254;
export const WARNING = 'Planning drawing, not checked by any engineer or building office. Cuts, frames and footings must be designed and stamped by an engineer, wiring and plumbing done by licensed trades to the local code, permits first.';
/** The paper that Letter and A4 have in common, and what the title and the foot leave of it for the body, px. */
export const PAPER = { flat: [9.9 * IN, 7.2 * IN], up: [7.2 * IN, 9.7 * IN] } as const, ROOM = { flat: [9.9 * IN, 6.05 * IN], up: [7.2 * IN, 8.5 * IN] } as const;

// Sizes in words
const FRAC = ['', '1⁄16', '1⁄8', '3⁄16', '1⁄4', '5⁄16', '3⁄8', '7⁄16', '1⁄2', '9⁄16', '5⁄8', '11⁄16', '3⁄4', '13⁄16', '7⁄8', '15⁄16'];
/** Feet, inches and sixteenths: 7′ 5 3⁄8″, 7′ 0 3⁄8″, 3⁄8″. `to` = parts of an inch to round to (16, 8, 4, 2, 1). */
export function ft(m: number, to = 16): string { const s = m < -1e-9 ? '−' : '', n = Math.round(Math.abs(m) / INCH * to) * (16 / to), f = Math.floor(n / 192), i = Math.floor((n - f * 192) / 16), q = FRAC[n % 16]; return `${n ? s : ''}${f ? `${f}′\u00a0` : ''}${f || i || !q ? i : ''}${(f || i) && q ? '\u00a0' : ''}${q}″`; }
/** Inches only, for sections and small parts: 2 1⁄8″ */
export function inch(m: number, to = 16): string { const n = Math.round(Math.abs(m) / INCH * to) * (16 / to), i = Math.floor(n / 16), q = FRAC[n % 16]; return `${m < -1e-9 ? '−' : ''}${i || !q ? i : ''}${i && q ? '\u00a0' : ''}${q}″`; }
export const mm = (m: number) => String(Math.round(m * 1000));
/** Both, feet first: 7′ 5 3⁄8″ (2270) */
export const both = (m: number, to = 16) => `${ft(m, to)} (${mm(m)})`;
export const lb = (v: number) => `${Math.round(v).toLocaleString('en-US')} lb`;

// Scales
export interface Scale { k: number; /** as an American ruler has it */ us: string }
export const SCALES: Scale[] = [[4, '3″ = 1′'], [8, '1 1⁄2″ = 1′'], [12, '1″ = 1′'], [16, '3⁄4″ = 1′'], [24, '1⁄2″ = 1′'], [32, '3⁄8″ = 1′'], [48, '1⁄4″ = 1′'], [64, '3⁄16″ = 1′'], [96, '1⁄8″ = 1′'], [128, '3⁄32″ = 1′'], [192, '1⁄16″ = 1′'], [240, '1″ = 20′'], [360, '1″ = 30′'], [480, '1″ = 40′']].map(([k, us]) => ({ k: k as number, us: us as string }));
export const pxPerM = (s: Scale) => IN / INCH / s.k;
/** The largest scale at which w x h metres fit into a room of px. */
export const fit = (w: number, H: number, room: readonly number[], from = 8) => SCALES.find(s => s.k >= from && w * pxPerM(s) <= room[0] && H * pxPerM(s) <= room[1]) ?? SCALES.at(-1)!;
export const scaleText = (s: Scale) => `${s.us} (1:${s.k})`;

// Drawing
export const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const r2 = (v: number) => String(Math.round(v * 100) / 100);
/** About how wide a text comes out, px. */
export const wide = (s: string, size = 9) => [...s].reduce((a, c) => a + (/[ .,:;′″'|il1⁄()]/.test(c) ? 0.33 : /[MWmw]/.test(c) ? 0.86 : /[A-Z]/.test(c) ? 0.68 : 0.56), 0) * size;
/** Moves values apart to at least `gap`, as little as can be, in their order, inside lo..hi. */
export function spread(at: number[], gap: number, lo = -1e9, hi = 1e9): number[] {
  const o = at.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]), g: { sum: number; n: number; first: number }[] = [];
  o.forEach(([v], j) => { g.push({ sum: v - j * gap, n: 1, first: j }); while (g.length > 1 && g.at(-2)!.sum / g.at(-2)!.n > g.at(-1)!.sum / g.at(-1)!.n) { const b = g.pop()!, a = g.at(-1)!; a.sum += b.sum; a.n += b.n; } });
  const out = new Array<number>(at.length); g.forEach((q, i) => { const end = g[i + 1]?.first ?? o.length, base = Math.min(Math.max(q.sum / q.n, lo), hi - (o.length - 1) * gap); for (let j = q.first; j < end; j++) out[o[j][1]] = base + j * gap; }); return out;
}
/** Line weights: 'cut' the heaviest, 'main' edges of things, 'thin' the rest, 'hid' dashed, 'far' faint. More in plans.css. */
export type Ink = 'cut' | 'main' | 'thin' | 'hid' | 'far' | string;
export interface TextOpts { size?: number; at?: 'start' | 'middle' | 'end'; cls?: string; /** degrees, anticlockwise */ turn?: number; bold?: boolean }

/** A drawing on paper. `X` and `Y` turn metres into px; `rise` = 1 when metres grow upwards (walls), -1 when they grow downwards (plans with z). */
export class Draw {
  private s: string[] = []; /** drawn last, over everything */ private top: string[] = [];
  constructor(public w: number, public h: number, public k = 1, public x0 = 0, public y0 = 0, public rise: 1 | -1 = 1) {}
  X(v: number) { return this.x0 + v * this.k; }
  Y(v: number) { return this.y0 - this.rise * v * this.k; }
  raw(s: string, over = false) { (over ? this.top : this.s).push(s); return this; }
  // in px
  line(x0: number, y0: number, x1: number, y1: number, c: Ink = 'thin') { return this.raw(`<path class="${c}" d="M${r2(x0)} ${r2(y0)}L${r2(x1)} ${r2(y1)}"/>`); }
  path(d: string, c: Ink = 'thin') { return this.raw(`<path class="${c}" d="${d}"/>`); }
  poly(p: number[][], c: Ink = 'thin', close = false) { return this.raw(`<path class="${c}" d="M${p.map(q => q.map(r2).join(' ')).join('L')}${close ? 'z' : ''}"/>`); }
  box(x0: number, y0: number, x1: number, y1: number, c: Ink = 'thin') { return this.raw(`<rect class="${c}" x="${r2(Math.min(x0, x1))}" y="${r2(Math.min(y0, y1))}" width="${r2(Math.abs(x1 - x0))}" height="${r2(Math.abs(y1 - y0))}"/>`); }
  ring(x: number, y: number, r: number, c: Ink = 'thin') { return this.raw(`<circle class="${c}" cx="${r2(x)}" cy="${r2(y)}" r="${r2(r)}"/>`); }
  text(x: number, y: number, t: string, o: TextOpts = {}) { const z = o.size ?? 9; return this.raw(`<text class="${o.cls ?? ''}${o.bold ? ' b' : ''}" x="${r2(x)}" y="${r2(y)}" font-size="${z}" style="text-anchor:${o.at ?? 'middle'}"${o.turn ? ` transform="rotate(${-o.turn} ${r2(x)} ${r2(y)})"` : ''}>${esc(t)}</text>`, true); }
  /** A number in a circle, as in the lists. */
  tag(x: number, y: number, t: string, r = 8) { return this.raw(`<g class="tag"><rect x="${r2(x - Math.max(r, wide(t, 9) / 2 + 4))}" y="${r2(y - r)}" width="${r2(2 * Math.max(r, wide(t, 9) / 2 + 4))}" height="${2 * r}" rx="${r}"/><text x="${r2(x)}" y="${r2(y + 3.2)}" font-size="9" style="text-anchor:middle">${esc(t)}</text></g>`, true); }
  // in metres
  l(x0: number, y0: number, x1: number, y1: number, c: Ink = 'thin') { return this.line(this.X(x0), this.Y(y0), this.X(x1), this.Y(y1), c); }
  r(x0: number, y0: number, x1: number, y1: number, c: Ink = 'thin') { return this.box(this.X(x0), this.Y(y0), this.X(x1), this.Y(y1), c); }
  t(x: number, y: number, t: string, o: TextOpts = {}) { return this.text(this.X(x), this.Y(y), t, o); }
  /** A dimension string along x at paper height `y`: stops in metres. Each stretch says its size in feet, and in mm on the other side of the line. Sizes too long for their stretch step outwards. `out` = -1 when there is room above the line, 1 below. */
  dimX(stops: number[], y: number, o: { out?: 1 | -1; to?: number; size?: number; say?: (v: number, i: number) => string; from?: number } = {}) { this.dim(stops.map(v => this.X(v)), stops, y, false, o); return this; }
  /** The same along y at paper position `x`; `out` = -1: room to the left. */
  dimY(stops: number[], x: number, o: { out?: 1 | -1; to?: number; size?: number; say?: (v: number, i: number) => string; from?: number } = {}) { this.dim(stops.map(v => this.Y(v)), stops, x, true, o); return this; }
  private dim(px: number[], m: number[], q: number, turn: boolean, o: { out?: 1 | -1; to?: number; size?: number; say?: (v: number, i: number) => string; from?: number }) {
    const out = o.out ?? -1, z = o.size ?? 8.5, P = (a: number, b: number) => turn ? [b, a] : [a, b], ln = (a0: number, b0: number, a1: number, b1: number) => { const [p, r] = P(a0, b0), [s, t] = P(a1, b1); this.line(p, r, s, t, 'dim'); };
    const lo = Math.min(...px), hi = Math.max(...px); ln(lo - 4, q, hi + 4, q); for (const a of px) { const [x, y] = P(a, q); this.line(x - 3, y + 3, x + 3, y - 3, 'tick'); if (o.from !== undefined) ln(a, o.from, a, q + out * 4); }
    const rows: [number, number][][] = []; for (let i = 0; i + 1 < px.length; i++) {
      const v = Math.abs(m[i + 1] - m[i]); if (v < 0.004) continue; const a = (px[i] + px[i + 1]) / 2, say = o.say ? o.say(v, i) : ft(v, o.to ?? 16), m2 = o.say ? '' : mm(v), len = Math.max(wide(say, z), wide(m2, z * 0.85)) + 5, room = Math.abs(px[i + 1] - px[i]);
      let t = 0; if (len > room) for (t = 1; (rows[t] ??= []).some(([p, r]) => a - len / 2 < r && a + len / 2 > p); t++); (rows[t] ??= []).push([a - len / 2, a + len / 2]); const d = q + out * (t ? 4 + t * (2 * z + 3) - z : 3.5);
      const put = (s: string, off: number, size: number, cls: string) => { const [x, y] = P(a, off); this.text(x, y, s, { size, cls, turn: turn ? 90 : 0 }); };
      /* text stands on its baseline: outwards of the line for feet, on the other side (or one row further) for mm */ const base = (e: number, size: number) => turn ? e + (out < 0 ? -1 : size * 0.8) : e + (out < 0 ? -1 : size * 0.8);
      if (!t) { put(say, base(d, z), z, 'dm'); if (m2) put(m2, turn ? q - out * 3.5 + (out < 0 ? z * 0.72 : -1) : q - out * 3.5 + (out < 0 ? z * 0.72 : -1), z * 0.85, 'dm soft'); }
      else { ln(a, q, a, d); put(say, base(d + out * (out < 0 ? z * 0.95 : 0), z), z, 'dm'); if (m2) put(m2, base(d + out * (out < 0 ? 0 : z * 0.95), z), z * 0.85, 'dm soft'); }
    }
  }
  /** Distances from one point along x: a mark at each stop and its distance written upright below (or above) it, moved apart where they stand close. Errors do not add up this way. `y0` = where the marks begin, `y` = where the figures begin. */
  runX(stops: { v: number; say: string; strong?: boolean }[], y0: number, y: number, o: { size?: number; lo?: number; hi?: number } = {}) {
    const z = o.size ?? 8.5, down = y > y0, at = spread(stops.map(s => this.X(s.v)), z + 1.5, o.lo, o.hi); stops.forEach((s, i) => { const a = this.X(s.v), b = at[i], e = down ? -1 : 1; this.poly([[a, y0], [a, y + e * 9], [b, y + e * 3], [b, y]], 'dim'); this.text(b + z * 0.33, y - e * 3, s.say, { size: z, turn: 90, at: down ? 'end' : 'start', cls: 'dm', bold: s.strong }); }); return this;
  }
  /** The same along y: figures to the right of `x` when x > x0, else to the left. */
  runY(stops: { v: number; say: string; strong?: boolean }[], x0: number, x: number, o: { size?: number; lo?: number; hi?: number } = {}) {
    const z = o.size ?? 8.5, right = x > x0, e = right ? -1 : 1, at = spread(stops.map(s => this.Y(s.v)), z + 1.5, o.lo, o.hi); stops.forEach((s, i) => { const a = this.Y(s.v), b = at[i]; this.poly([[x0, a], [x + e * 9, a], [x + e * 3, b], [x, b]], 'dim'); this.text(x - e * 3, b + z * 0.33, s.say, { size: z, at: right ? 'start' : 'end', cls: 'dm', bold: s.strong }); }); return this;
  }
  /** A ruler of the drawing's scale at the lower left, `ft` feet long. */
  bar(x: number, y: number, feet = 10) { const s = feet * FT * this.k; for (let i = 0; i < 2; i++) this.box(x + i * s / 2, y - 4, x + (i + 1) * s / 2, y, i ? 'thin' : 'solid'); return this.text(x, y - 7, '0', { size: 8, at: 'start' }).text(x + s, y - 7, `${feet} ft`, { size: 8 }); }
  north(x: number, y: number, r = 7) { return this.raw(`<g class="solid"><path d="M${r2(x)} ${r2(y - r * 1.5)}L${r2(x + r * 0.75)} ${r2(y + r * 0.7)}L${r2(x)} ${r2(y + r * 0.2)}L${r2(x - r * 0.75)} ${r2(y + r * 0.7)}z"/></g>`).text(x, y - r * 1.5 - 3, 'N', { size: 9 }); }
  inner() { return this.s.join('') + this.top.join(''); }
  /** As a figure for a sheet; on a narrow screen it keeps its size and moves sideways under the finger. */
  node(label: string, o: { fit?: boolean } = {}) { return h('div', { class: `dr${o.fit ? ' small' : ''}`, tabindex: this.w > 340 ? 0 : undefined }, svg(`<svg class="draw" viewBox="0 0 ${r2(this.w)} ${r2(this.h)}" width="${r2(this.w)}" height="${r2(this.h)}" role="img" aria-label="${esc(label)}">${this.inner()}</svg>`)); }
}

/** The faint floor plan of one storey at a true scale, to draw over with the methods of Draw in the design's own metres (x to the right, z down the sheet). */
export class Floor extends Draw {
  /** the plan in full strength although something is drawn on it */ ink = false;
  constructor(private plan: Plan, public scale: Scale, public up: boolean, private name: string) { super(plan.w, plan.h, plan.k, plan.x0, plan.z0, -1); }
  node() { const t = h('div', { class: 'dr', tabindex: 0 }, svg(this.plan.svg)), s = t.querySelector('svg')!; if (this.inner() && !this.ink) s.classList.add('under'); /* pale under wires and pipes, full strength alone */ s.append(...svg(`<svg><g class="draw">${this.inner()}</g></svg>`).childNodes); s.setAttribute('aria-label', this.name); return t; }
}
/** One scale and one way to lay the paper for all storeys, so that sheets can be held over each other. `room` = px the drawing may take on flat and on upright paper. */
export function floorScale(c: PlanCtx, room: { flat: readonly number[]; up: readonly number[] } = ROOM): { scale: Scale; up: boolean } {
  const at = (s: Scale) => c.L.map((_, i) => drawPlan(c.d, c.models, c.L, i, { w: 0, h: 0, pxPerM: pxPerM(s), font: 9, bar: true, dims: true })), best = (r: readonly number[]) => { const i = SCALES.findIndex(s => s.k >= 32 && at(s).every(p => p.w <= r[0] && p.h <= r[1])); return i < 0 ? SCALES.length - 1 : i; };
  const f = best(room.flat), u = best(room.up); return { scale: SCALES[Math.min(f, u)], up: u < f };
}
/** The plan of storey `li` to draw over. `names`: with the names of the rooms. */
export function floor(c: PlanCtx, li: number, o: { names?: boolean; dims?: boolean; sizes?: boolean; keep?: Rect[]; room?: Parameters<typeof floorScale>[1] } = {}): Floor {
  const { scale, up } = floorScale(c, o.room); return new Floor(drawPlan(c.d, c.models, c.L, li, { w: 0, h: 0, pxPerM: pxPerM(scale), font: 9, bar: true, dims: o.dims ?? true, labels: o.names ?? true, sizes: o.sizes, keep: o.keep }), scale, up, `${c.L[li].name} of ${c.d.name}`);
}

// Blocks of a body. A body is a column of them (`flow`); what does not fit on the page goes on to a continuation sheet: tables and lists by rows, everything else whole.
export const flow = (...kids: Kid[]) => h('div', { class: 'flow' }, kids);
/** Blocks side by side; they stay together. `cols` as in CSS. */
export const beside = (cols: string, ...kids: Kid[]) => h('div', { class: 'beside', style: `--cols:${cols}` }, kids);
export const head = (t: string) => h('h3', null, t);
export const para = (...t: Kid[]) => h('p', null, t);
/** `num`: columns with figures, set to the right. */
export function table(cols: string[], rows: Kid[][], o: { cls?: string; num?: number[]; foot?: Kid[] } = {}) { const c = (i: number) => o.num?.includes(i) ? 'n' : undefined; return h('div', { class: 'tb', tabindex: cols.length > 4 ? 0 : undefined }, h('table', { class: o.cls }, h('thead', null, h('tr', null, cols.map((t, i) => h('th', { scope: 'col', class: c(i) }, t)))), h('tbody', null, rows.map(r => h('tr', null, r.map((t, i) => h('td', { class: c(i) }, t))))), o.foot ? h('tfoot', null, h('tr', null, o.foot.map((t, i) => h('td', { class: c(i) }, t)))) : null)); }
export const steps = (items: Kid[], from = 1) => h('ol', { class: 'steps', start: from }, items.map(t => h('li', null, t)));
export const list = (items: Kid[]) => h('ul', { class: 'dots' }, items.map(t => h('li', null, t)));
/** What the signs of a drawing mean: a piece of drawing and its name. `draw` gets a field of 26 x 14 px. */
export const legend = (items: [(d: Draw) => void, string][]) => h('ul', { class: 'key' }, items.map(([f, t]) => { const d = new Draw(26, 14); f(d); return h('li', null, svg(`<svg class="draw" viewBox="0 0 26 14" width="26" height="14" aria-hidden="true">${d.inner()}</svg>`), t); }));
/** The floor plan sheets carry their scale so. */
export const floorSheet = (no: string, title: string, f: Floor, foot: string, ...more: Kid[]): Sheet => ({ no, title, scale: scaleText(f.scale), up: f.up, foot, body: flow(f.node(), ...more) });
