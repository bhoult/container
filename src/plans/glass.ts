// Windows and doors in numbers: what fills every hole, what to order, which panes have to be safety glass, and by which way one gets out of every bedroom. No drawing and no page: tools/plans.mts checks it over all homes.
// The rules are those of the IRC as building offices print them (docs/PLANS.md names the pages): R310 for escape, R308.4 for glass, R312.2 for falls. The local office has the last word.
import type { ModelInfo } from '../ui/plan.ts';
import { itemRoom } from '../ui/plan.ts';
import { cd, cw, type DOpening, type DRoom, type Rect, type Side } from '../ui/summary.ts';
import { frames } from './struct.ts';
import { roomAt, spot, walls, type Leaf } from './inner.ts';
import type { PlanCtx } from './types.ts';

const IN = 0.0254, FT2 = 0.3048 ** 2;
/** Windows and doors are ordered this much smaller than the clear hole, both ways. */ export const LESS = 0.5 * IN;
/** What a casement keeps of its frame's size when its sash stands open: width with ordinary hinges and with hinges made for escape, height, and how far the clear opening begins above the lower edge of the frame. A maker's list of sizes (docs/PLANS.md): others differ by an inch or two. */
export const KEEP = { hinge: 8.06 * IN, escape: 5.48 * IN, high: 3.61 * IN, foot: 2.36 * IN, /** taller than this they get other hinges */ tall: 71.125 * IN, tallHinge: 7.15 * IN, /** two sashes that close on each other, without a post: taken off the whole frame, and off frames under 48 in */ pair: 13.1 * IN, pairSmall: 15.2 * IN, /** the tallest that this maker lists */ pairTall: 72 * IN };
/** The escape opening of R310: net area, width, height, height of its lower edge over the floor. */ export const ESCAPE = { area: 5.7 * FT2, w: 20 * IN, h: 24 * IN, sill: 44 * IN };

export interface Pane { a: number; b: number; lo: number; hi: number }
export type Opens = 'casement' | 'awning' | 'louvre' | 'fixed' | 'slide' | 'fold' | 'door' | 'garage';
export interface Unit { /** how much of its height, at the top, is a fixed arch: only what is below it opens (gothic.rs) */ arch?: number;
  /** as on the cutting sheets; both numbers where a hole goes through two boxes */ tags: string[]; /** number of the opening in the design, or the door in an inside wall */ op: number; leaf?: Leaf; /** in a steel wall, in the frame of a glass room, in an inside wall */ from: 'steel' | 'link' | 'wall';
  room: string; /** the room behind it, '' = outside */ to: string; w: number; h: number; sill: number; opens: Opens; what: string; entry: boolean;
  /** place: compass side it faces, its plane, the finished floor's height; panes along it, heights over that floor */ side: Side; at: number; y: number; a: number; b: number; panes: Pane[]; /** a door of any kind: one walks through it */ walk: boolean;
  /** why it has to be safety glass; empty = need not */ safe: string[]; /** a window that opens low over a drop */ falls: number }
const OUT: Record<Side, [number, number]> = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }, n = (v: number, one: string, more = `${one}s`) => `${['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][v] ?? v} ${v === 1 ? one : more}`;
export const spotOf = (u: Pick<Unit, 'side' | 'at'>, t: number, out = 0): [number, number] => { const [x, z] = OUT[u.side]; return x ? [u.at + x * out, t] : [t, u.at + z * out]; };

/** The lights of a unit, by the same rules as the model's joinery (crates/core/src/joinery.rs, unit). */
export function lights(kind: string, w: number, panes: number | null | undefined, style: string): { n: number; pw: number; f: number; lap: number } {
  if (kind === 'slider') { const lap = 0.05, f = 0.04, k = style.includes('bifold') ? Math.min(Math.max(panes ?? Math.max(Math.round(w / 0.85), 3), 2), 10) : Math.min(Math.max(panes ?? Math.max(Math.round(w / 1.3), 2), 2), 12); return style.includes('bifold') ? { n: k, pw: (w - 0.098) / k, f: 0.045, lap: 0 } : { n: k, pw: (w - 2 * f + lap * (k - 1)) / k, f, lap }; }
  const k = Math.min(Math.max(panes ?? Math.ceil(w / (kind === 'glass' || kind === 'fixed' ? 1.4 : 1.3)), 1), 24), f = 0.042; return { n: k, pw: (w - 2 * f) / k, f, lap: 0 };
}
/** Round heads, round windows and colored glass, as said behind the kind. */ const shape = (s: string) => `${/arched/.test(s) ? ', arch of fixed glass at the top' : /\bround\b/.test(s) ? ', a circle in a square hole' : ''}${/stained/.test(s) ? ', stained glass' : /leaded/.test(s) ? ', leaded' : ''}`;
function words(kind: string, style: string, k: number, o: Opens): string {
  const timber = style.includes('timber') ? ', oak frame' : '', frost = style.includes('frosted') || style.includes('louvre') ? ', frosted' : '';
  return o === 'casement' ? `Casement, ${k > 2 ? `${n(k, 'light')}, the outer two open` : n(k, 'sash', 'sashes')}${timber}${frost}` : o === 'awning' ? `Awning, ${n(Math.min(k, 2), 'sash', 'sashes')} hinged at the top${k > 2 ? `, ${n(k - 2, 'fixed light')}` : ''}${timber}${frost}` : o === 'louvre' ? 'Glass louvres, frosted' : o === 'slide' ? `Sliding glass door, ${n(k, 'panel')}` : o === 'fold' ? `Folding glass door, ${n(k, 'leaf', 'leaves')}` : o === 'garage' ? 'Garage door' : o === 'door' ? `${kind === 'glass' ? 'Glass door' : 'Door'}${style && kind !== 'glass' ? `, ${style.replace(/\b(arched|leaded|stained|round|rose) ?/g, '').trim().replace('glass', 'glazed').replace('half', 'glass in the upper half')}` : ''}` : `Fixed glass, ${n(k, 'pane')}${timber}${frost}`;
}

const memo = new WeakMap<object, { ground: PlanCtx['ground']; list: Unit[] }>(); // how far one falls out of a window hangs on the land too
/** Everything with glass or a leaf in the walls of the boxes, of the glass rooms, and the glass walls inside. Ways through without a door are not in it. */
export function units(c: Pick<PlanCtx, 'd' | 'core' | 'models' | 'ground'>): Unit[] {
  const had = memo.get(c.core); if (had && had.ground === c.ground) return had.list; const { d, core } = c, F = [...frames(c).values()].flat(), out: Unit[] = [], many = new Map<string, number>();
  (d.openings ?? []).forEach((o: DOpening, op) => {
    if (o.type === 'open') return; const k = d.containers.find(q => q.id === o.c)!, ns = o.side === 'north' || o.side === 'south', y = k.y + 0.17, at = o.side === 'north' ? k.z : o.side === 'south' ? k.z + cd(k) : o.side === 'west' ? k.x : k.x + cw(k), style = o.style ?? '';
    const f = F.filter(q => q.cut.op === op), own = f.find(q => q.box.id === k.id) ?? f[0]; if (!f.length && k.size) return; /* the same hole written down a second time for the box behind it */ const w = own ? own.cut.clear[2] - own.cut.clear[0] : Math.abs(o.span[1] - o.span[0]), sill = own ? Math.max(0, own.cut.clear[1] - own.box.floor) : o.sill ?? 0, h = own ? own.cut.clear[3] - own.box.floor - sill : Math.min(o.head, 2.506) - sill, a = Math.min(...o.span), b = a + w;
    const opens: Opens = o.type === 'slider' ? style.includes('bifold') ? 'fold' : 'slide' : o.type === 'door' ? 'door' : o.type === 'garage' ? 'garage' : style.includes('louvre') ? 'louvre' : o.type === 'window' && style.includes('casement') ? 'casement' : o.type === 'window' && style.includes('awning') ? 'awning' : 'fixed';
    if (!own) many.set(k.id, (many.get(k.id) ?? 0) + 1); out.push(make(own ? [own, ...f.filter(q => q !== own)].map(q => q.tag) : [`${k.id}-g${many.get(k.id)}`], op, own ? 'steel' : 'link', o.type, style, o.panes, opens, { side: o.side, at, y, a, b, w, h, sill, ns }, !!o.entry)); });
  for (const w of walls(c)) for (const l of w.leaves) { if (!['slider', 'fixed', 'glass'].includes(l.g.kind)) continue; const X = w.p.along === 'x', lo = w.rooms[0], hi = w.rooms[1], outer = l.g.kind === 'glass' ? l.g.swing > 0 ? l.from : l.into : lo, side: Side = X ? outer === lo ? 'north' : 'south' : outer === lo ? 'west' : 'east';
    const u = make([l.tag], -1, 'wall', l.g.kind, l.g.style ?? '', l.g.panes, l.g.kind === 'slider' ? 'slide' : l.g.kind === 'glass' ? 'door' : 'fixed', { side, at: w.p.q, y: w.p.y0, a: l.g.a, b: l.g.b, w: l.w, h: l.h, sill: l.g.sill, ns: X }, false); u.leaf = l; out.push(u); }
  function make(tags: string[], op: number, from: Unit['from'], kind: string, style: string, panes: number | null | undefined, opens: Opens, p: { side: Side; at: number; y: number; a: number; b: number; w: number; h: number; sill: number; ns: boolean }, entry: boolean): Unit {
    const u = { side: p.side, at: p.at }, mid = (p.a + p.b) / 2, inn = roomAt(d, p.y, ...spotOf(u, mid, -0.35)), far = roomAt(d, p.y, ...spotOf(u, mid, 0.35)), q = lights(kind, p.w, panes, style), glass = opens !== 'door' && opens !== 'garage' || /glass|half/.test(style) || kind === 'glass';
    /* the inside of the pair is the room, also for a glass wall towards a porch */ const [a, b] = inn && !inn.outdoor ? [inn, far] : far && !far.outdoor ? [far, inn] : [inn, far];
    const P: Pane[] = !glass ? [] : opens === 'door' ? [{ a: p.a + 0.1, b: p.b - 0.1, lo: p.sill + (style.includes('half') ? 1.1 : 0.17), hi: p.sill + p.h - 0.13 }] : Array.from({ length: q.n }, (_, i) => { const x = p.a + q.f + (q.pw - q.lap) * i; return { a: x, b: x + q.pw, lo: p.sill + q.f, hi: p.sill + p.h - q.f }; });
    return { arch: /arched/.test(style) && kind === 'window' ? Math.min(0.8 * p.w, 0.45 * p.h) - 0.021 : 0, tags, op, from, room: a?.name ?? '', to: b && !b.outdoor ? b.name : '', w: p.w, h: p.h, sill: p.sill, opens, what: from === 'steel' && b && !b.outdoor && opens === 'door' && /pocket|barn/.test(style) ? 'Sliding door' : words(kind, style, q.n, opens) + shape(style), entry, side: p.side, at: p.at, y: p.y, a: p.a, b: p.b, panes: P, walk: opens === 'door' || opens === 'slide' || opens === 'fold' || opens === 'garage', safe: [], falls: 0 };
  }
  // doors in inside walls stand beside glass too
  const ways = [...out.filter(u => u.walk).map(u => ({ name: u.tags[0], y: u.y, ns: u.side === 'north' || u.side === 'south', at: u.at, a: u.a, b: u.b, u: u as Unit | null })), ...walls(c).flatMap(w => w.leaves.filter(l => l.g.kind === 'door').map(l => ({ name: l.tag, y: w.p.y0, ns: w.p.along === 'x', at: w.p.q, a: l.g.a, b: l.g.b, u: null })))];
  for (const u of out) { u.safe = reasons(c, u, ways); u.falls = drop(c, u); }
  const order = (u: Unit) => [d.containers.findIndex(k => k.id === u.tags[0].split('-')[0]), Number(u.tags[0].replace(/^.*?(\d+)$/, '$1'))]; out.sort((p, q) => +(p.from === 'wall') - +(q.from === 'wall') || order(p)[0] - order(q)[0] || order(p)[1] - order(q)[1]); memo.set(core, { ground: c.ground, list: out }); return out;
}
interface Way { name: string; y: number; ns: boolean; at: number; a: number; b: number; u: Unit | null }
const YARD = 24 * IN, HIGH = 60 * IN, REACH = 36 * IN, away = (r: Rect, x: number, z: number) => Math.hypot(Math.max(r[0] - x, x - r[2], 0), Math.max(r[1] - z, z - r[3], 0)), WET = /^(shower_\d|shower_fittings|bath_\d|bath_free|hot_tub|sauna_bench|outdoor_shower)/;
/** R308.4, taken on the safe side: a pane near either edge of a door counts whatever way the door swings. */
function reasons(c: Pick<PlanCtx, 'd' | 'models'>, u: Unit, ways: Way[]): string[] {
  const why = new Set<string>(); if (!u.panes.length) return []; if (u.walk) return ['door']; const near = (p: Pane, r: Rect) => { const [x0, z0] = spotOf(u, p.a), [x1, z1] = spotOf(u, p.b); return Math.hypot(Math.max(r[0] - Math.max(x0, x1), Math.min(x0, x1) - r[2], 0), Math.max(r[1] - Math.max(z0, z1), Math.min(z0, z1) - r[3], 0)); };
  for (const p of u.panes) {
    if ((p.b - p.a) * (p.hi - p.lo) > 9 * FT2 && p.lo < 18 * IN && p.hi > REACH) why.add('large pane near the floor');
    for (const w of ways) { if (Math.abs(w.y - u.y) > 0.1 || p.lo > HIGH) continue; const d = Math.min(...[w.a, w.b].map(e => near(p, w.ns ? [e, w.at, e, w.at] : [w.at, e, w.at, e]))); if (d < YARD) why.add('near a door'); }
    for (const it of c.d.items ?? []) { const m = c.models[it.m] as ModelInfo | undefined; if (!m) continue; const wet = WET.test(it.m), stair = !!m.treads && !/^steps_/.test(it.m); if (!wet && !stair) continue; const r = itemRoom(c.d, it), base = (r ? c.d.containers.find(k => k.id === r.c)!.y + 0.17 : 0) + it.p[1], mine = r ? r.name === u.room || r.name === u.to || !!r.outdoor && !u.to : !u.to; if (!mine) continue;
      if (wet) { if (Math.abs(base - u.y) < 1 && u.y + p.lo - base < HIGH && near(p, spot(it, m).r) < HIGH) why.add(/hot_tub/.test(it.m) ? 'near the hot tub' : /sauna/.test(it.m) ? 'near the sauna bench' : 'near a shower or tub'); continue; }
      const a = (it.r ?? 0) * Math.PI / 180; m.treads!.forEach((t, i) => { const xs: number[] = [], zs: number[] = []; for (let j = 1; j < t.length; j += 2) { xs.push(it.p[0] + t[j] * Math.cos(a) + t[j + 1] * Math.sin(a)); zs.push(it.p[2] - t[j] * Math.sin(a) + t[j + 1] * Math.cos(a)); } const q: Rect = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], y = base + t[0], lo = u.y + p.lo, hi = u.y + p.hi, g = near(p, q); if (g < REACH && lo - y < REACH && hi > y || i === 0 && g < HIGH && lo - base < REACH && hi > base) why.add('beside the stair'); }); }
  }
  return [...why];
}
/** How far one would fall out of a window that opens lower than 24 in over the floor; 0 when it is higher or fixed, or the drop is under 6 ft. */
function drop(c: Pick<PlanCtx, 'd' | 'ground'>, u: Unit): number {
  if (!['casement', 'awning', 'louvre'].includes(u.opens) || u.to || u.sill + LESS / 2 + (u.opens === 'casement' ? KEEP.foot : 0) >= 24 * IN) return 0; const [x, z] = spotOf(u, (u.a + u.b) / 2, 0.5), under = [c.ground ? Math.min(0, c.ground(x, z)) : 0, ...(c.d.decks ?? []).filter(k => k.y < u.y + 0.1 && away(k.rect, x, z) < 0.01).map(k => k.y), ...c.d.containers.filter(k => k.y + 2.9 < u.y + 0.2 && x > k.x && x < k.x + cw(k) && z > k.z && z < k.z + cd(k)).map(k => k.y + 2.9)], fall = u.y + u.sill - Math.max(...under); return fall > 72 * IN ? fall : 0;
}

/** 'door': straight outside; 'any': with every hinge; 'hinge': only with hinges made for escape; 'pair': only as two sashes without a post between them; 'no'. */
export type Verdict = 'door' | 'any' | 'hinge' | 'pair' | 'no'; const RANK: Verdict[] = ['door', 'any', 'hinge', 'pair', 'no'];
export interface Try { u: Unit; v: Verdict; w: number; h: number; sill: number; /** what is missing, in words */ lacks: string }
/** What of a unit stays open for a person to climb or walk through. */
export function clearOf(u: Unit, how: 'any' | 'hinge' | 'pair'): { w: number; h: number; sill: number } {
  const W = u.w - LESS, H = u.h - LESS, q = u.panes.length; if (u.opens === 'slide') { const l = u.panes[0], one = l.b - l.a - 0.05 - 0.012; return { w: q === 4 ? 2 * one : one, h: H - 4 * IN, sill: 0 }; } if (u.opens === 'fold') return { w: W - 0.35, h: H - 4 * IN, sill: 0 }; if (u.opens === 'door' || u.opens === 'garage') return { w: (u.w > 1.25 ? W / 2 : W) - 4 * IN, h: H - 2 * IN, sill: 0 };
  const sill = u.sill + LESS / 2 + KEEP.foot, tall = H > KEEP.tall, S = H - (u.arch ?? 0); if (how === 'pair') return { w: q === 2 && H <= KEEP.pairTall ? W - (W < 48 * IN ? KEEP.pairSmall : KEEP.pair) : 0, h: S - 6.1 * IN, sill }; const light = W / q; return { w: light - (tall ? KEEP.tallHinge : how === 'any' ? KEEP.hinge : KEEP.escape), h: S - KEEP.high, sill };
}
const lacking = (o: { w: number; h: number; sill: number }) => [o.w < ESCAPE.w - 1e-4 ? 'too narrow' : '', o.h < ESCAPE.h - 1e-4 ? 'too low' : '', o.w >= ESCAPE.w && o.h >= ESCAPE.h && o.w * o.h < ESCAPE.area ? 'too small' : '', o.sill > ESCAPE.sill + 1e-4 ? 'sill too high' : ''].filter(Boolean).join(', ');
export function tryOut(c: Pick<PlanCtx, 'd'>, u: Unit): Try {
  const [x, z] = spotOf(u, (u.a + u.b) / 2, 0.45), shut = c.d.containers.some(k => Math.abs(k.y - u.y + 0.17) < 0.1 && !k.open_air && x > k.x && x < k.x + cw(k) && z > k.z && z < k.z + cd(k)); if (u.to || shut) return { u, v: 'no', ...clearOf(u, 'any'), lacks: 'does not lead outside' };
  if (u.walk) { const o = clearOf(u, 'any'), l = lacking(o); return { u, v: l ? 'no' : 'door', ...o, lacks: l }; } if (u.opens !== 'casement') return { u, v: 'no', ...clearOf(u, 'any'), lacks: u.opens === 'fixed' ? 'does not open' : u.opens === 'awning' ? 'the open sash hangs in the way' : 'louvres' };
  for (const how of ['any', 'hinge', 'pair'] as const) { const o = clearOf(u, how), l = lacking(o); if (!l) return { u, v: how, ...o, lacks: '' }; } const o = clearOf(u, 'hinge'); return { u, v: 'no', ...o, lacks: lacking(o) };
}
export interface Sleep { room: DRoom; /** a bedroom by its name, or another room with a bed in it */ bedroom: boolean; best: Try | null; all: Try[] }
const BED = /^(bed_|bunk|murphy|daybed|cot|crib)/;
/** Every room that somebody sleeps in, with its best way out. */
export function sleepers(c: Pick<PlanCtx, 'd' | 'core' | 'models' | 'ground'>): Sleep[] {
  const beds = new Set((c.d.items ?? []).filter(i => BED.test(i.m)).map(i => itemRoom(c.d, i)?.id)), U = units(c); return c.d.rooms.filter(r => !r.outdoor && (/^(bedroom|kids)$/.test(r.type) || beds.has(r.id))).map(room => { const y = c.d.containers.find(k => k.id === room.c)!.y + 0.17, all = U.filter(u => u.room === room.name && Math.abs(u.y - y) < 0.1).map(u => tryOut(c, u)).sort((p, q) => RANK.indexOf(p.v) - RANK.indexOf(q.v) || q.w * q.h - p.w * p.h); return { room, bedroom: /^(bedroom|kids)$/.test(room.type), all, best: all[0] ?? null }; });
}
