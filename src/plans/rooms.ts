// What wiring and plumbing need to know about a home: where every piece of furniture stands in the world, every stretch of finished wall with what is cut into it and what stands before it, the steel that no hole may touch, and the ways from box to box.
// Numbers only, no drawing, from the same design file that the model is built from. World metres as in the design: x east, z south, y up.
import { itemRoom, levels, type Level, type ModelInfo, type Models } from '../ui/plan.ts';
import { cd, cw, inset, type DContainer, type DItem, type DOpening, type DPartition, type DRoom, type Design, type Rect, type Side } from '../ui/summary.ts';
import type { BoxPlan, Core, Face } from './types.ts';

export type V2 = [number, number];
export const FLOOR = 0.17, CEIL = 2.676, /** middle of the space between ceiling and top rail, over the underside of the box: cables and water pipes go from box to box here */ OVER = 2.755, SIDES: Side[] = ['north', 'south', 'east', 'west'], OPP: Record<Side, Side> = { north: 'south', south: 'north', east: 'west', west: 'east' };
export const plane = (c: DContainer, s: Side) => s === 'north' ? c.z : s === 'south' ? c.z + cd(c) : s === 'east' ? c.x + cw(c) : c.x;
export const ns = (s: Side) => s === 'north' || s === 'south', out = (s: Side): 1 | -1 => s === 'south' || s === 'east' ? 1 : -1;
/** From one end to the other of a side, outside. */ export const span = (c: DContainer, s: Side): V2 => ns(s) ? [c.x, c.x + cw(c)] : [c.z, c.z + cd(c)];
export const within = (r: Rect, x: number, z: number, e = 0) => x > r[0] - e && x < r[2] + e && z > r[1] - e && z < r[3] + e;
export const lap = (a: Rect, b: Rect) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
export const inner = (c: DContainer): Rect => [c.x + inset(c, 'west'), c.z + inset(c, 'north'), c.x + cw(c) - inset(c, 'east'), c.z + cd(c) - inset(c, 'south')];
export const outer = (c: DContainer): Rect => [c.x, c.z, c.x + cw(c), c.z + cd(c)];

/** One piece of furniture where it stands. */
export interface Put { m: string; info: ModelInfo; it: DItem; lv: number; /** floor it stands on, world */ y: number; /** its own underside and top over that floor */ h0: number; h1: number; room: DRoom | null; c: string; rect: Rect; /** degrees */ r: number; /** from its own metres to the world */ at(x: number, z: number): V2; /** the way its front looks */ front: V2 }
/** A stretch of finished wall inside, one room on its side, no doorway in it. `v` runs along x or z, `q` is the wall's face, `n` points into the room. */
export interface Wall { lv: number; x: boolean; q: number; n: 1 | -1; a: number; b: number; room: DRoom; c: string; side: Side | null; kind: 'outer' | 'joint' | 'part' | 'glass'; /** windows and holes in it: from, to, sill, head over the floor */ win: [number, number, number, number][]; /** stretches with a pocket door inside or a sliding leaf before them */ no: V2[]; /** its ends are steel posts of an opening */ ends: [boolean, boolean] }
/** A doorway or a wide way through, with the rooms on both sides. */
export interface Way { lv: number; x: boolean; q: number; a: number; b: number; rooms: [DRoom | null, DRoom | null]; /** thickness of what it goes through */ t: number; hinge: 'a' | 'b'; /** side it swings to */ swing: 1 | -1 | 0; kind: string; entry: boolean; outside: boolean; border?: boolean }
export const pt = (w: Pick<Wall, 'x' | 'q'>, v: number): V2 => w.x ? [v, w.q] : [w.q, v];
export const LIVE = /^(living|kitchen|dining|bedroom|kids|office|studio|loft|sunroom)$/, SLEEP = /^(bedroom|kids|studio)$/;
/** Built in: a wall behind it is no wall for a socket. */
export const FIXED = /^(water_heater|closet_|wardrobe_|mudroom|murphy|bunk_built|bed_built|pantry_(?!door)|k_(?!wall|hood|end)|laundry_c|washer|dryer$|fireplace_(?!hang)|shower_\d|bath_170|toilet|composting|vanity|basin|utility_sink|sauna_b|stair_)/;
/** Can be put elsewhere for a while without spoiling the home. */
export const LOOSE = /^(rug_|bath_mat|doormat|cushion|throw|pillow|curtain|blind|towel|art_|mirror|clock|candles|c_|books_|bowl|vase|tray|toys|toy_|plant_|cactus|basket|laundry_basket|ironing|drying|boots|umbrella_s|backpack|guitar|globe|easel|pouf|kid_chair|dining_chair|office_chair|bar_stool|side_table|bath_stool|fire_tools|log_b|magazines|table_lamp|floor_lamp|lantern|laptop|desk_setup|speaker|record|toilet_(brush|roll)|led_|picture|sconce|pet_bed|shoe_rack|hearth|coat_|shelf_wall|xmas|k_end|k_wall|k_hood|k_wall_open)/;

export interface Geo { d: Design; models: Models; L: Level[]; puts: Put[]; walls: Wall[]; ways: Way[]; core: Core; box: Map<string, BoxPlan>; /** stoves and open fires, and their pipes on every storey they pass */ hot: Hot[]; ready: boolean }
export interface Hot { m: string; lv: number; room: DRoom | null; rect: Rect; /** the pipe, not the stove */ pipe: boolean; /** metres that wood, plastic and cables keep away */ need: number }
/** 36 in from a stove or its bare pipe to anything that burns (NFPA 211), 18 in where the pipe goes on through the storeys above as an insulated chimney, boxed in. */ export const COOL = 0.92;
/** The ceiling: 2×4 joists on edge from side wall to side wall, nobody drills them. What runs across the box lies between two of them, its middle at OVER; what runs along it lies on top of them, below the first inch of foam. */ export const JOIST = [CEIL + 0.0127, CEIL + 0.1016] as const, ON = JOIST[1] + 0.026;
/** Middles of the grooves in the steel of a side, where a pipe finds most room behind the drywall (crates/core/src/shell.rs, crests and wave). None where no steel sheet stands behind the wall, an empty list where the ribs lie across. */
export function grooves(c: DContainer, s: Side): number[] | null { if (c.link || c.doors === s) return null; if (c.cell || c.stand) return []; const long = (c.dir === 'x') === ns(s), [r0, r1] = span(c, s), [e, p] = long ? [0.17, 0.278] : [0.12, 0.25], [a, b]: Side[] = c.dir === 'x' ? ['west', 'east'] : ['north', 'south'], a0 = r0 + (long && c.doors === a ? 0.178 : e), a1 = r1 - (long && c.doors === b ? 0.178 : e), n = Math.floor((a1 - a0) / p); return Array.from({ length: n + 1 }, (_, i) => a0 + (a1 - a0 - n * p) / 2 + i * p); }
const memo = new WeakMap<Core, Map<Models, Geo>>();
/** Everything about a home once: the sheets, the holes and the checks ask for it many times. */
export function geo(c: { d: Design; models: Models; core: Core }): Geo {
  let by = memo.get(c.core); if (!by) memo.set(c.core, by = new Map()); const had = by.get(c.models); if (had) return had;
  const L = levels(c.d), g: Geo = { d: c.d, models: c.models, L, puts: [], walls: [], ways: [], core: c.core, box: new Map(c.core.boxes.map(b => [b.id, b])), hot: [], ready: Object.keys(c.models).length > 0 && c.core.boxes.length > 0 };
  g.puts = places(c.d, c.models, L); for (const p of g.puts) if (/^(stove|fireplace)_/.test(p.m) && p.room && !p.room.outdoor) g.hot.push({ m: p.m, lv: p.lv, room: p.room, rect: p.rect, pipe: false, need: COOL }); for (const f of c.core.flues) { const [x, y, z] = f.p, r = 0.077, from = L.findLastIndex(l => l.containers.length > 0 && l.y < y + 0.1); L.forEach((l, lv) => { if (lv >= Math.max(0, from) && l.y < f.top && l.containers.some(b => within(outer(b), x, z))) g.hot.push({ m: 'flue', lv, room: l.rooms.find(q => !q.outdoor && within(q.rect, x, z)) ?? null, rect: [x - r, z - r, x + r, z + r], pipe: true, need: lv > from ? COOL / 2 : COOL }); }); } L.forEach((_, i) => { if (L[i].containers.length) shellOf(g, i); }); by.set(c.models, g); return g;
}

function places(d: Design, models: Models, L: Level[]): Put[] {
  const o: Put[] = []; for (const it of d.items ?? []) {
    const info = models[it.m]; if (!info?.min || !info.max) continue; const room = itemRoom(d, it), c = room && d.containers.find(k => k.id === room.c), a = (it.r ?? 0) * Math.PI / 180, [sx, sy, sz] = it.s ?? [1, 1, 1], cos = Math.cos(a), sin = Math.sin(a), at = (x: number, z: number): V2 => [it.p[0] + x * sx * cos + z * sz * sin, it.p[2] - x * sx * sin + z * sz * cos];
    let y = 0, lv = 0; if (room) { lv = Math.max(0, L.findIndex(l => l.rooms.includes(room))); if (!room.outdoor) y = (c?.y ?? 0) + FLOOR; else { const cx = (room.rect[0] + room.rect[2]) / 2, cz = (room.rect[1] + room.rect[3]) / 2; y = Math.max(0, ...(d.decks ?? []).filter(k => within(k.rect, cx, cz, 0.01) && (Math.abs(k.y - (c?.y ?? 0)) < 1.6 || room.type === 'roofdeck')).map(k => k.y)); } }
    const X: number[] = [], Z: number[] = []; for (const x of [info.min[0], info.max[0]]) for (const z of [info.min[2], info.max[2]]) { const p = at(x, z); X.push(p[0]); Z.push(p[1]); } const hang = info.anchor === 'ceiling', base = hang && room && !room.outdoor ? CEIL - FLOOR : it.p[1];
    o.push({ m: it.m, info, it, lv, y, h0: base + info.min[1] * sy, h1: base + info.max[1] * sy, room, c: room?.c ?? '', rect: [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)], r: it.r ?? 0, at, front: [sin, cos] });
  } return o;
}

type Cutout = { a: number; b: number; sill: number; head: number; type: string; hinge: 'a' | 'b'; swing: 1 | -1 | 0; style: string; entry: boolean };
const minus = (a: number, b: number, holes: V2[]): V2[] => holes.reduce<V2[]>((l, [p, q]) => l.flatMap(([x, y]) => q <= x || p >= y ? [[x, y] as V2] : [[x, p] as V2, [q, y] as V2].filter(([s, t]) => t - s > 0.004)), [[a, b]]);
export { minus };
const opening = (o: DOpening): Cutout => ({ a: Math.min(...o.span), b: Math.max(...o.span), sill: o.sill ?? 0, head: o.head, type: o.type, hinge: o.hinge ?? 'a', swing: o.type === 'door' && !/pocket|barn/.test(o.style ?? '') ? (o.swing === -1 ? -1 : 1) : 0, style: o.style ?? '', entry: !!o.entry });
/** Down to the floor and one can walk through. */ const walk = (o: Cutout) => /^(open|door|slider|garage|pocket|barn)$/.test(o.type) || o.type === 'glass' && o.style === 'part';
/** Down to the floor, but it stands. */ const pane = (o: Cutout) => !walk(o) && o.sill < 0.35;

function shellOf(g: Geo, lv: number) {
  const { d } = g, boxes = g.L[lv].containers.filter(c => !c.open_air), ids = new Set(boxes.map(c => c.id)), rooms = g.L[lv].rooms.filter(r => !r.outdoor), parts = (d.partitions ?? []).filter(p => ids.has(p.c) && (p.h ?? 3) > 1.9), roomAt = (x: number, z: number) => rooms.find(r => within(r.rect, x, z)) ?? null;
  const line = (p: DPartition) => { const x = Math.abs(p.to[0] - p.from[0]) > Math.abs(p.to[1] - p.from[1]), q = x ? p.from[1] : p.from[0], [a, b] = (x ? [p.from[0], p.to[0]] : [p.from[1], p.to[1]]).sort((m, n) => m - n); return { p, x, q, a, b, t: p.t ?? 0.09 }; }, P = parts.map(line);
  /** Lines along the other axis that end at or go through this face. */ const across = (x: boolean, q: number, n: number): V2[] => P.filter(u => u.x !== x && u.a < q + (n > 0 ? 0.15 : -0.02) && u.b > q - (n > 0 ? -0.02 : 0.15)).map(u => [u.q - u.t / 2, u.q + u.t / 2]);
  const edges = (x: boolean) => rooms.flatMap(r => x ? [r.rect[0], r.rect[2]] : [r.rect[1], r.rect[3]]);
  const add = (x: boolean, q: number, n: 1 | -1, lo: number, hi: number, cuts: Cutout[], c: string, side: Side | null, kind: (v: number) => Wall['kind'], no: V2[]) => {
    const gone = [...cuts.filter(walk).map(o => [o.a, o.b] as V2), ...across(x, q, n)], panes = cuts.filter(pane), stop = [...new Set([...edges(x), ...panes.flatMap(o => [o.a, o.b])])];
    for (const [a0, b0] of minus(lo, hi, gone)) { const at = [a0, ...stop.filter(v => v > a0 + 0.02 && v < b0 - 0.02).sort((p, q) => p - q), b0]; for (let i = 0; i + 1 < at.length; i++) {
      const [a, b] = [at[i], at[i + 1]], m = (a + b) / 2, r = x ? roomAt(m, q + n * 0.12) : roomAt(q + n * 0.12, m); if (!r) continue; const post = (v: number) => cuts.some(o => Math.abs(o.a - v) < 0.01 || Math.abs(o.b - v) < 0.01);
      const w: Wall = { lv, x, q, n, a, b, room: r, c, side, kind: panes.some(o => m > o.a && m < o.b) ? 'glass' : kind(m), win: cuts.filter(o => !walk(o) && !pane(o) && o.b > a && o.a < b).map(o => [o.a, o.b, o.sill, o.head]), no: no.filter(([p, q]) => q > a && p < b), ends: [post(a), post(b)] };
      const last = g.walls.at(-1); if (last && last.lv === lv && last.x === x && last.q === q && last.n === n && last.room === r && last.kind === w.kind && Math.abs(last.b - a) < 0.003 && last.c === c) { last.b = b; last.ends[1] = w.ends[1]; last.win = [...new Map([...last.win, ...w.win].map(k => [k.join(), k])).values()]; last.no = [...new Map([...last.no, ...w.no].map(k => [k.join(), k])).values()]; } else g.walls.push(w); } }
  };
  const slide = (o: Cutout): V2[] => /pocket|barn/.test(o.type + o.style) ? [o.hinge === 'b' ? [o.b, o.b + (o.b - o.a) + 0.06] : [o.a - (o.b - o.a) - 0.06, o.a]] : [];
  const way = (o: Cutout, x: boolean, q: number, t: number) => { if (!walk(o)) return; const m = (o.a + o.b) / 2, see = (e: number) => x ? roomAt(m, q + e) : roomAt(q + e, m), rs: Way['rooms'] = [see(-t / 2 - 0.15), see(t / 2 + 0.15)]; if (g.ways.some(w => w.lv === lv && w.x === x && Math.abs(w.q - q) < 0.16 && Math.abs(w.a - o.a) < 0.05 && Math.abs(w.b - o.b) < 0.05)) return; g.ways.push({ lv, x, q, a: o.a, b: o.b, rooms: rs, t, hinge: o.hinge, swing: o.swing, kind: /pocket|barn/.exec(o.type + o.style)?.[0] ?? o.type, entry: o.entry, outside: !rs[0] || !rs[1] }); };
  for (const c of boxes) for (const s of SIDES) {
    const x = ns(s), p = plane(c, s), I = inner(c), [r0, r1] = span(c, s), beside = boxes.filter(e => e !== c && Math.abs(plane(e, OPP[s]) - p) < 0.17 && Math.min(r1, span(e, OPP[s])[1]) - Math.max(r0, span(e, OPP[s])[0]) > 0.05), own = (d.openings ?? []).filter(o => o.c === c.id && o.side === s), theirs = (d.openings ?? []).filter(o => o.side === OPP[s] && beside.some(e => e.id === o.c));
    const cuts = [...own, ...theirs].map(opening).filter(o => o.b > r0 && o.a < r1), gapTo = beside.length ? plane(beside[0], OPP[s]) : p; add(x, p - out(s) * inset(c, s), -out(s) as 1 | -1, x ? I[0] : I[1], x ? I[2] : I[3], cuts, c.id, s, v => c.link ? 'glass' : beside.some(e => { const [e0, e1] = span(e, OPP[s]); return v > e0 && v < e1; }) ? 'joint' : 'outer', cuts.flatMap(slide));
    for (const o of own.map(opening)) way({ ...o, swing: o.swing && !beside.length ? -out(s) as 1 | -1 : o.swing }, x, (p + gapTo) / 2, beside.length ? 0.2 + Math.abs(gapTo - p) : 0.1);
  }
  for (const u of P) { const cuts: Cutout[] = (u.p.openings ?? []).map(o => { const e = o as typeof o & { sill?: number; head?: number; style?: string }; return { a: Math.min(...e.span), b: Math.max(...e.span), sill: e.sill ?? 0, head: e.head ?? 2.05, type: e.type, hinge: e.hinge ?? 'a', swing: e.type === 'door' ? (e.swing === -1 ? -1 : 1) : 0, style: e.type === 'glass' ? 'part' : e.style ?? '', entry: !!e.entry }; });
    let [lo, hi] = [u.a, u.b]; for (const c of boxes) { const I = inner(c), O = outer(c), [i0, i1, o0, o1, p0, p1] = u.x ? [I[0], I[2], O[0], O[2], O[1], O[3]] : [I[1], I[3], O[1], O[3], O[0], O[2]]; if (u.q < p0 || u.q > p1) continue; if (lo > o0 - 0.02 && lo < i0) lo = i0; if (hi < o1 + 0.02 && hi > i1) hi = i1; }
    for (const n of [-1, 1] as const) { let [a, b] = [lo, hi]; for (const w of P) if (w !== u && w.x !== u.x && w.a < u.q + 0.06 && w.b > u.q - 0.06) { if (Math.abs(w.q - a) < 0.06) a = w.q + w.t / 2; if (Math.abs(w.q - b) < 0.06) b = w.q - w.t / 2; } add(u.x, u.q + n * u.t / 2, n, a, b, cuts, u.p.c, null, () => 'part', cuts.flatMap(slide)); }
    for (const o of cuts) way(o, u.x, u.q, u.t); }
  // where two rooms meet without a wall
  for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) for (const x of [true, false]) { const [A, B] = [rooms[i].rect, rooms[j].rect], k = x ? 1 : 0, l = 1 - k; for (const [p, q, first, second] of [[A[k + 2], B[k], rooms[i], rooms[j]], [B[k + 2], A[k], rooms[j], rooms[i]]] as [number, number, DRoom, DRoom][]) { if (Math.abs(p - q) > 0.03) continue; const lo = Math.max(A[l], B[l]), hi = Math.min(A[l + 2], B[l + 2]); if (hi - lo < 0.5) continue;
    const shut: V2[] = [...P.filter(u => u.x === x && Math.abs(u.q - p) < 0.08).map(u => [u.a, u.b] as V2), ...boxes.flatMap(c => SIDES.filter(s => ns(s) === x && Math.abs(plane(c, s) - p) < 0.12).map(s => span(c, s)))]; for (const [a, b] of minus(lo, hi, shut)) if (b - a > 0.6) g.ways.push({ lv, x, q: p, a: Math.max(a, lo + 0.1), b: Math.min(b, hi - 0.1), rooms: [first, second], t: 0, hinge: 'a', swing: 0, kind: 'open', entry: false, outside: false, border: true }); } }
}

/** Is this place far enough from every stove and its pipe? `half` = half its width; `part` 0.5: the 18 in that a single-wall pipe asks for at the least, and what is left behind an inside wall. */
export const cool = (g: Geo, lv: number, x: number, z: number, half = 0, part = 1, room: DRoom | null = null) => g.hot.every(q => q.lv !== lv || gapOf(q.rect, x, z) >= q.need * (sees(g, room, q, x, z) ? part : Math.min(part, 0.5)) + half);
const gapOf = (r: Rect, x: number, z: number) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3]));
/** No wall between a place in `room` and a stove: the same room, or the straight line to it passes an opening without a door. */
export const sees = (g: Geo, room: DRoom | null, h: Hot, x: number, z: number) => !room || !h.room || room === h.room || g.ways.some(w => { if (w.lv !== h.lv || !w.border && w.kind !== 'open' || !w.rooms.includes(room) || !w.rooms.includes(h.room)) return false; const u = Math.min(Math.max(x, h.rect[0]), h.rect[2]), v = Math.min(Math.max(z, h.rect[1]), h.rect[3]), [p, q, a, b] = w.x ? [z, v, x, u] : [x, u, z, v], at = p === q ? a : a + (b - a) * Math.min(1, Math.max(0, (w.q - p) / (q - p))); return at > w.a - 0.1 && at < w.b + 0.1; });
/** No wall, or an opening over 4 ft without a door. */ export const wideOpen = (w: Way) => (!!w.border || w.kind === 'open') && w.b - w.a > 1.2;
/** The stretches of a line along x or z that lie too near to a stove or its pipe for a hole of radius `r`. */
export const heat = (g: Geo, lv: number, x: boolean, q: number, r = 0, part = 1, room: DRoom | null = null): V2[] => g.hot.flatMap(h => { const [a, b, p0, p1] = x ? [h.rect[0], h.rect[2], h.rect[1], h.rect[3]] : [h.rect[1], h.rect[3], h.rect[0], h.rect[2]], d = Math.max(p0 - q, 0, q - p1), reach = (n: number): V2[] => { if (d >= n) return []; const e = Math.sqrt(n * n - d * d) + 0.005; return [[a - e, b + e]]; }; if (h.lv !== lv) return []; const all = reach(h.need * part + r); if (!room || !h.room || room === h.room) return all; /* another room: behind the wall half is enough */ return [...reach(h.need * Math.min(part, 0.5) + r), ...all.flatMap(([a, b]) => { const n = Math.ceil((b - a) / 0.05); return Array.from({ length: n }, (_, i) => a + (b - a) * (i + 0.5) / n).filter(t => x ? sees(g, room, h, t, q) : sees(g, room, h, q, t)).map(t => [t - 0.03, t + 0.03] as V2); })]; });
/** May a box, a switch or a pipe of half width `e` sit in this wall at `v`, `h` over the floor? Clear of ends, windows, pocket doors and of what is built in before it. */
export function free(g: Geo, w: Wall, v: number, h: number, e = 0.06, o: { behind?: RegExp; ok?: RegExp; top?: number; all?: boolean } = {}): boolean {
  const s = [w.ends[0] ? 0.075 : 0.02, w.ends[1] ? 0.075 : 0.02]; if (w.kind === 'glass' || v - e < w.a + s[0] || v + e > w.b - s[1] || !cool(g, w.lv, ...pt(w, v), e, 1, w.room)) return false; const top = o.top ?? h;
  if (w.win.some(([a, b, sill, head]) => v + e > a - 0.075 && v - e < b + 0.075 && top + e > sill - 0.075 && h - e < head + 0.075) || w.no.some(([a, b]) => v + e > a && v - e < b)) return false; return !before(g, w, v, h, e, o.top, o.all).some(p => (o.behind ?? FIXED).test(p.m) && !o.ok?.test(p.m));
}
/** What stands against the wall there, up to that height. */
export function before(g: Geo, w: Wall, v: number, h: number, e = 0.06, top = h, all = false): Put[] { return g.puts.filter(p => p.lv === w.lv && p.room && !p.room.outdoor && p.info.anchor !== 'ceiling' && (all ? !/^(rug_|bath_mat|doormat)/.test(p.m) : !LOOSE.test(p.m)) && p.h1 > h - e && p.h0 < top + e && (w.x ? p.rect[0] < v + e && p.rect[2] > v - e && (w.n > 0 ? p.rect[1] < w.q + 0.14 && p.rect[3] > w.q + 0.03 : p.rect[3] > w.q - 0.14 && p.rect[1] < w.q - 0.03) : p.rect[1] < v + e && p.rect[3] > v - e && (w.n > 0 ? p.rect[0] < w.q + 0.14 && p.rect[2] > w.q + 0.03 : p.rect[2] > w.q - 0.14 && p.rect[0] < w.q - 0.03))); }

/** Is a straight pipe or a hole at (x, z) through the floor of a box clear of its cross members and rails? If not, how far along the box is the nearest free spot? */
export function floorSpot(b: BoxPlan, core: Core, x: number, z: number, r: number): { x: number; z: number; moved: number } {
  const X = b.dir === 'x', u = X ? x - b.x : z - b.z, v = X ? z - b.z : x - b.x, W = b.w, lo = 0.066 + r, vv = Math.min(Math.max(v, lo), W - lo), hit = (q: number) => q - r < 0.19 || q + r > b.l - 0.19 || b.members.some(m => m < q + r && m + core.crossW > q - r); let best = u, d = 1e9; for (let s = 0; s <= 0.3; s += 0.005) { for (const q of [u + s, u - s]) if (!hit(q) && s < d) { best = q; d = s; } if (d < 1e9) break; }
  const [nx, nz] = X ? [b.x + best, b.z + vv] : [b.x + vv, b.z + best]; return { x: nx, z: nz, moved: d === 1e9 ? 9 : Math.hypot(nx - x, nz - z) };
}
/** Does a hole of radius `r` in the floor or the roof run into a stair well or the hole of a flue, with their steel? */
export function inCut(b: BoxPlan | undefined, face: 'floor' | 'roof', x: number, z: number, r: number): boolean { const f = b?.faces.find(q => q.face === face); if (!b || !f?.cuts.length) return false; const [u, v] = b.dir === 'x' ? [x - b.x, b.z + b.w - z] : [z - b.z, x - b.x], e = r + 0.055; return f.cuts.some(q => u > q.line[0] - e && u < q.line[2] + e && v > q.line[1] - e && v < q.line[3] + e); }
/** Places on one side of a box where a hole of radius `r` at height `y` over the underside keeps clear of posts, rails and every cut with its header: stretches of the world's x or z. */
export function wallSpots(b: BoxPlan, s: Side, y: number, r: number, e = 0.03): V2[] {
  const f = b.faces.find(k => k.face === s); if (!f || f.doors) return []; const [L, R, B, T] = f.keep, m = r + e; if (y - m < B || y + m > f.h - T + e) return []; const mirror = s === 'north' || s === 'east', x0 = ns(s) ? b.x : b.z, len = f.l; // above a wide hole the header is up to 10 in deep
  const stops = f.cuts.filter(c => { const head = c.clear[2] - c.clear[0] > 1.3 ? 0.265 : 0.06; return y + m > c.line[1] - 0.05 && y - m < Math.max(c.line[3], c.clear[3] + head); }).map(c => [c.line[0] - m - 0.05, c.line[2] + m + 0.05] as V2); return minus(L + m, len - R - m, stops).map(([p, q]) => mirror ? [x0 + len - q, x0 + len - p] as V2 : [x0 + p, x0 + q] as V2).sort((p, q) => p[0] - q[0]);
}
export const nearest = (l: V2[], v: number): number | null => { let best: number | null = null; for (const [a, b] of l) { const q = Math.min(Math.max(v, a), b); if (best === null || Math.abs(q - v) < Math.abs(best - v)) best = q; } return best; };
export type { Face };
