// Where cables and pipes may go from box to box, and where there is room for what the design does not show: water heater, panel, meter. Shared by wiring and plumbing so that they never want the same place.
import { cd, cw, clear, type DContainer, type DRoom, type Rect, type Side } from '../ui/summary.ts';
import { CEIL, FLOOR, LOOSE, OPP, OVER, SIDES, cool, floorSpot, free, geo, heat, lap, minus, nearest, ns, out, outer, plane, pt, span, wallSpots, within, sees, type Geo, type Put, type V2, type Wall } from './rooms.ts';

/** Boxes that touch, stand on each other or are joined by a passage: one building for the law. */
export interface House { n: number; ids: Set<string>; boxes: DContainer[]; /** m² of finished floor */ area: number; rooms: DRoom[]; main: boolean }
/** Where cables go from one box to the next: through the joint above the ceiling, up into the box above, or under the floor to a glazed passage. */
export interface Pass { i: number; kind: 'side' | 'up' | 'under'; a: string; b: string; side?: Side; x: number; z: number; /** place on each box's own steel */ at: Record<string, V2> }
export type Spot = { c: string; x: number; z: number };
export interface Kit { g: Geo; houses: House[]; of: Map<string, House>; pass: Pass[]; heaters: Heater[]; panels: Panel[]; lost: string[] }
export interface Heater { house: House; lv: number; room: DRoom | null; c: string; rect: Rect; x: number; z: number; /** into the room */ n: V2; gal: number; outside: boolean; moved: string[]; wall?: Wall }
export interface Panel { house: House; lv: number; room: DRoom | null; c: string; x: number; z: number; n: V2; amp: number; outside: boolean; wall?: Wall; moved: string[] }

const memo = new WeakMap<Geo, Kit>();
export const level = (g: Geo, c: string) => g.L.findIndex(l => l.containers.some(k => k.id === c));
export const cont = (g: Geo, c: string) => g.d.containers.find(k => k.id === c)!;
export const boxAt = (g: Geo, lv: number, x: number, z: number, e = 0.02) => g.L[lv]?.containers.filter(c => !c.open_air).find(c => within(outer(c), x, z, e));
/** The box a wall belongs to: partitions may run through several. */
export const wallBox = (g: Geo, w: Wall, v: number) => { const [x, z] = pt(w, v), m = 0.15 * w.n; return (boxAt(g, w.lv, w.x ? x : x + m, w.x ? z + m : z) ?? cont(g, w.c)).id; };

export function neighbours(g: Geo, c: DContainer, s: Side) { return g.d.containers.filter(e => e !== c && !e.open_air && Math.abs(e.y - c.y) < 0.4 && Math.abs(plane(e, OPP[s]) - plane(c, s)) < 0.17 && Math.min(span(c, s)[1], span(e, OPP[s])[1]) - Math.max(span(c, s)[0], span(e, OPP[s])[0]) > 0.4); }
/** Free places for a hole on the open air side of a storey's boxes, `h` over their underside. */
export interface Outs { c: string; side: Side; q: number; n: 1 | -1; a: number; b: number }
export function outsides(g: Geo, lv: number, h: number, r: number, ids?: Set<string>): Outs[] {
  const o: Outs[] = []; for (const c of g.L[lv].containers) { const b = g.box.get(c.id); if (!b || c.open_air || ids && !ids.has(c.id)) continue; for (const s of SIDES) { const hid = g.d.containers.filter(e => e !== c && !e.open_air && Math.abs(e.y - c.y) < 1.2 && (out(s) > 0 ? plane(e, OPP[s]) > plane(c, s) - 0.2 && plane(e, OPP[s]) < plane(c, s) + 0.9 : plane(e, OPP[s]) < plane(c, s) + 0.2 && plane(e, OPP[s]) > plane(c, s) - 0.9)).map(e => [span(e, OPP[s])[0] - 0.1, span(e, OPP[s])[1] + 0.1] as V2); for (const [a, e] of wallSpots(b, s, h, r).flatMap(([p, q]) => minus(p, q, [...hid, ...heat(g, lv, ns(s), plane(c, s), r)]))) if (e - a > 0.02) o.push({ c: c.id, side: s, q: plane(c, s), n: out(s), a, b: e }); } } return o;
}
export const outAt = (o: Outs, v: number): V2 => ns(o.side) ? [v, o.q] : [o.q, v];
export interface OutSpot { x: number; z: number; o: Outs; k: number }
/** The place on the outside with the least cost. */
export function outBest(l: Outs[], cost: (x: number, z: number, o: Outs) => number, step = 0.1): OutSpot | null { let best: OutSpot | null = null; for (const o of l) for (let v = o.a; ; v = Math.min(v + step, o.b)) { const [x, z] = outAt(o, v), k = cost(x, z, o); if (k < 1e6 && (!best || k < best.k)) best = { x, z, o, k }; if (v >= o.b) break; } return best; }

/** What a person moves through: before doorways, under the swing of doors. */
export function clearways(g: Geo, lv: number, deep = 0.7): Rect[] { return g.ways.filter(w => w.lv === lv && !w.border).flatMap(w => { const sw = w.swing ? w.b - w.a + 0.05 : 0, r = (n: number): Rect => { const d = Math.max(deep, w.swing === n ? sw : 0) + w.t / 2, p = w.q + n * w.t / 2 * 0.9, e = w.q + n * d; return w.x ? [w.a, Math.min(p, e), w.b, Math.max(p, e)] : [Math.min(p, e), w.a, Math.max(p, e), w.b]; }; return [r(-1), r(1)]; }); }
/** A rectangle `w` wide and `d` deep against a wall. */
export const against = (l: Wall, v: number, w: number, d: number, from = 0): Rect => { const p = l.q + l.n * from, e = l.q + l.n * (from + d); return l.x ? [v - w / 2, Math.min(p, e), v + w / 2, Math.max(p, e)] : [Math.min(p, e), v - w / 2, Math.max(p, e), v + w / 2]; };
/** The same on an outside wall. */
export const before = (o: Outs, x: number, z: number, w: number, d: number): Rect => ns(o.side) ? [x - w / 2, Math.min(z, z + o.n * d), x + w / 2, Math.max(z, z + o.n * d)] : [Math.min(x, x + o.n * d), z - w / 2, Math.max(x, x + o.n * d), z + w / 2];
export const cross = (a: Rect, b: Rect, e = 0.01) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > e && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > e;
export interface Stand { wall: Wall; v: number; rect: Rect; moved: Put[]; k: number }
/** Room for a thing against a wall: `w` wide, `d` deep, up to `top`, with `front` metres free before it. Loose things may be moved, and are named. */
export function standing(g: Geo, lv: number, rooms: DRoom[], w: number, d: number, top: number, front: number, taken: Rect[], cost: (x: number, z: number, wall: Wall) => number, o: { sill?: number; flat?: boolean } = {}): Stand | null {
  let best: Stand | null = null; const doors = clearways(g, lv, o.flat ? 0.6 : 0.9); for (const wall of g.walls) {
    if (wall.lv !== lv || !rooms.includes(wall.room) || wall.kind === 'glass' || wall.b - wall.a < w - 0.02) continue; const I = clear(g.d, wall.room), here = g.puts.filter(p => p.lv === lv && p.room && !p.room.outdoor && p.info.anchor !== 'ceiling' && p.h0 < top - 0.05 && !/^(rug_|bath_mat|doormat|curtain)/.test(p.m));
    for (let v = wall.a + w / 2 + 0.01; v <= wall.b - w / 2 + 0.001; v += 0.05) {
      if (wall.win.some(([a, b, sill]) => v + w / 2 > a - 0.05 && v - w / 2 < b + 0.05 && sill < (o.sill ?? top))) continue; if (o.flat && wall.no.some(([a, b]) => v + w / 2 > a && v - w / 2 < b)) continue;
      const rect = against(wall, v, w, d); if (g.hot.some(q => q.lv === lv && Math.hypot(Math.max(q.rect[0] - rect[2], 0, rect[0] - q.rect[2]), Math.max(q.rect[1] - rect[3], 0, rect[1] - q.rect[3])) < q.need * (sees(g, wall.room, q, (rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2) ? 1 : 0.5))) continue; const all = against(wall, v, Math.max(w, 0.66), d + front); if (all[0] < I[0] - 0.06 || all[1] < I[1] - 0.06 || all[2] > I[2] + 0.06 || all[3] > I[3] + 0.06) continue; if (taken.some(t => cross(t, all)) || doors.some(t => cross(t, rect))) continue;
      const hit = here.filter(p => cross(p.rect, p.h0 > 0.9 && !o.flat ? rect : all, 0.03)); if (hit.some(p => !LOOSE.test(p.m))) continue; const [x, z] = pt(wall, v), moved = hit.filter(p => cross(p.rect, rect, 0.03)), k = cost(x, z, wall) + moved.length * 0.6 + hit.length * 0.1 + Math.min(v - w / 2 - wall.a, wall.b - v - w / 2) * 0.15; if (k < 1e6 && (!best || k < best.k)) best = { wall, v, rect, moved, k };
    } } return best;
}
export const words = (m: string) => m.replace(/^c_/, '').replace(/_(\d+(x\d+)*|[a-d]|wood|panel)(?=_|$)/g, '').replace(/_/g, ' ');
/** Things that use hot water, and all that drain. */
export const HOT = /^(shower_(\d|fittings)|bath_(170|free)|vanity|basin|k_base_sink|k_compact|utility_sink|washer|laundry_c|k_base_washer|k_base_dish)/;

export function kit(c: Parameters<typeof geo>[0]): Kit {
  const g = geo(c), had = memo.get(g); if (had) return had; const k: Kit = { g, houses: [], of: new Map(), pass: [], heaters: [], panels: [], lost: [] }; memo.set(g, k); if (!g.ready) return k; houses(k); heaters(k); panels(k); passes(k); return k;
}
function houses(k: Kit) {
  const { g } = k, left = new Set(g.d.containers.filter(c => !c.open_air)); while (left.size) { const first = left.values().next().value!; left.delete(first); const set = [first]; for (let i = 0; i < set.length; i++) for (const e of [...left]) { const c = set[i]; if (SIDES.some(s => neighbours(g, c, s).includes(e)) || Math.abs(Math.abs(e.y - c.y) - 2.896) < 0.4 && lap(outer(c), outer(e)) > 0.5) { left.delete(e); set.push(e); } } if (!set.some(c => !c.link)) continue;
    const ids = new Set(set.map(c => c.id)), rooms = g.d.rooms.filter(r => !r.outdoor && ids.has(r.c ?? '')); k.houses.push({ n: 0, ids, boxes: set, rooms, main: false, area: rooms.reduce((a, r) => { const q = clear(g.d, r); return a + (q[2] - q[0]) * (q[3] - q[1]); }, 0) }); }
  const kitchen = (h: House) => g.puts.some(p => h.ids.has(p.c) && /^k_(base_sink|compact)/.test(p.m)) ? 1 : 0; k.houses.sort((a, b) => kitchen(b) - kitchen(a) || b.area - a.area); k.houses.forEach((h, i) => { h.n = i + 1; h.main = !i; for (const id of h.ids) k.of.set(id, h); });
}
export const middle = (p: { rect: Rect }): V2 => [(p.rect[0] + p.rect[2]) / 2, (p.rect[1] + p.rect[3]) / 2]; const apart = (p: Put, q: Put) => { const [a, b] = [middle(p), middle(q)]; return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(p.lv - q.lv) * 4; };
/** One heater for each building with hot water, two where there are two kitchens or more than two baths. */
function heaters(k: Kit) {
  const { g } = k; for (const h of k.houses) {
    const hot = g.puts.filter(p => h.ids.has(p.c) && HOT.test(p.m) && p.room && !p.room.outdoor); if (!hot.length) continue; const mid = (l: Put[]): V2 => [l.reduce((a, p) => a + middle(p)[0], 0) / l.length, l.reduce((a, p) => a + middle(p)[1], 0) / l.length];
    const sinks = hot.filter(p => /^k_(base_sink|compact)/.test(p.m)), bathsOf = (l: Put[]) => new Set(l.filter(p => /^(shower|bath_)/.test(p.m)).map(p => p.room!.id)).size, beds = h.rooms.filter(r => /bedroom|kids|studio/.test(r.type)).length; let groups = [hot];
    if (sinks.length > 1 || bathsOf(hot) > 2) { const [a, b] = sinks.length > 1 ? sinks : hot.flatMap(p => hot.map(q => [p, q] as const)).sort((p, q) => apart(...q) - apart(...p))[0], first = hot.filter(p => apart(p, a) <= apart(p, b)), two = [first, hot.filter(p => !first.includes(p))]; if (two.every(t => t.length > 1)) groups = two; }
    for (const grp of groups) { const n = bathsOf(grp), small = n <= 1 && beds <= 1 && h.area < 28, gal = small ? 30 : n <= 2 && beds <= 4 ? 50 : 80, [w, tall] = small ? [0.52, 0.8] : gal === 50 ? [0.6, 1.55] : [0.66, 1.7]; heater(k, h, grp, mid(grp), w, tall, gal); }
  }
}
const LIKE: Record<string, number> = { utility: 0, laundry: 0.6, closet: 2.5, hall: 4, entry: 4.5, bath: 3.5, office: 6 };
export const AWAY: Record<Side, number> = { north: 0, east: 1, west: 1, south: 4 };
function heater(k: Kit, h: House, grp: Put[], m: V2, w: number, tall: number, gal: number) {
  const { g } = k, lvs = [...new Set(grp.map(p => p.lv))].sort(), taken = k.heaters.map(q => q.rect); let best: { s: Stand; lv: number; k: number } | undefined; for (const lv of lvs) { const s = standing(g, lv, h.rooms.filter(r => r.type in LIKE && g.L[lv].rooms.includes(r)), w, w, tall + 0.35, 0.45, taken, (x, z, wall) => LIKE[wall.room.type] + (Math.abs(x - m[0]) + Math.abs(z - m[1])) * 0.35); if (s && (!best || s.k + lv * 0.5 < best.k)) best = { s, lv, k: s.k + lv * 0.5 }; }
  if (best && best.k < 9) { const { s, lv } = best, [x, z] = pt(s.wall, s.v), n: V2 = s.wall.x ? [0, s.wall.n] : [s.wall.n, 0]; k.heaters.push({ house: h, lv, room: s.wall.room, c: wallBox(g, s.wall, s.v), rect: s.rect, x: x + n[0] * w / 2, z: z + n[1] * w / 2, n, gal, outside: false, moved: s.moved.map(p => words(p.m)), wall: s.wall }); /* from now on it stands there like the furniture */ g.puts.push({ m: 'water_heater', info: { size: [w, tall, w], min: [-w / 2, 0, -w / 2], max: [w / 2, tall, w / 2], anchor: 'floor' }, it: { m: 'water_heater', p: [0, 0, 0] } as Put['it'], lv, y: 0, h0: 0, h1: tall, room: s.wall.room, c: wallBox(g, s.wall, s.v), rect: s.rect, r: 0, at: (a, b) => [x + n[0] * w / 2 + a, z + n[1] * w / 2 + b], front: n }); return; }
  // no room inside: an insulated cabinet outside, away from the front
  const items = g.puts.filter(p => p.lv === 0 && (!p.room || p.room.outdoor)), W = 0.8, o = outBest(outsides(g, 0, 1.2, 0.05, h.ids), (x, z, o) => { const r = before(o, x, z, W, W), v = ns(o.side) ? x : z, [e0, e1] = span(cont(g, o.c), o.side); if (v - W / 2 < e0 || v + W / 2 > e1 || items.some(p => cross(p.rect, r)) || taken.some(t => cross(t, r)) || g.ways.some(q => q.lv === 0 && q.outside && q.x === ns(o.side) && Math.abs(q.q - o.q) < 0.3 && q.a < v + 0.9 && q.b > v - 0.9) || g.walls.some(q => q.side === o.side && q.c === o.c && q.win.some(([a, b]) => a < v + 0.45 && b > v - 0.45))) return 1e9; return Math.abs(x - m[0]) + Math.abs(z - m[1]) + AWAY[o.side] + ((g.d.decks ?? []).some(q => within(q.rect, x, z, 0.3)) ? 3 : 0); });
  if (!o) { if (!k.heaters.some(q => q.house === h)) k.lost.push('water heater'); return; } const n: V2 = ns(o.o.side) ? [0, o.o.n] : [o.o.n, 0]; k.heaters.push({ house: h, lv: 0, room: null, c: o.o.c, rect: before(o.o, o.x, o.z, W, W), x: o.x + n[0] * W / 2, z: o.z + n[1] * W / 2, n, gal: Math.min(gal, 50), outside: true, moved: [] });
}
const WANT: Record<string, number> = { utility: 0, laundry: 0.5, hall: 1.2, entry: 1.5, office: 2.5, living: 3.5, dining: 3.5, bedroom: 4.5, kitchen: 4.5, kids: 6, studio: 4 };
/** Panels: never in a bath or a clothes closet (240.24), 30 in wide and 36 in deep free before them (110.26). */
function panels(k: Kit) {
  const { g } = k; for (const h of k.houses) {
    const heavy = g.puts.find(p => h.ids.has(p.c) && /^(k_base_oven|k_tall_oven|k_compact|washer|laundry|sauna_h)/.test(p.m)), m = middle(heavy ?? { rect: outer(h.boxes[0]) }), taken = k.heaters.map(q => q.rect); let best: { s: Stand; lv: number; k: number } | undefined;
    g.L.forEach((l, lv) => { const s = standing(g, lv, l.rooms.filter(r => h.rooms.includes(r) && r.type in WANT), 0.4, 0.1, 2.0, 0.92, taken, (x, z, wall) => WANT[wall.room.type] + (Math.abs(x - m[0]) + Math.abs(z - m[1])) * 0.12 + (wall.kind === 'part' ? 0 : 0.3), { flat: true }); if (s && (!best || s.k + lv < best.k)) best = { s, lv, k: s.k + lv }; });
    if (best) { const { s, lv } = best, [x, z] = pt(s.wall, s.v); k.panels.push({ house: h, lv, room: s.wall.room, c: wallBox(g, s.wall, s.v), x, z, n: s.wall.x ? [0, s.wall.n] : [s.wall.n, 0], amp: h.main ? 200 : 100, outside: false, wall: s.wall, moved: s.moved.map(p => words(p.m)) }); continue; }
    const items = g.puts.filter(p => p.lv === 0 && (!p.room || p.room.outdoor)), o = outBest(outsides(g, 0, 1.4, 0.05, h.ids), (x, z, o) => { const r = before(o, x, z, 0.8, 1); return items.some(p => cross(p.rect, r)) || taken.some(t => cross(t, r)) ? 1e9 : Math.abs(x - m[0]) + Math.abs(z - m[1]) + AWAY[o.side]; }); if (!o) { k.lost.push('panel'); continue; }
    k.panels.push({ house: h, lv: 0, room: null, c: o.o.c, x: o.x, z: o.z, n: ns(o.o.side) ? [0, o.o.n] : [o.o.n, 0], amp: h.main ? 200 : 100, outside: true, moved: [] });
  }
}
/** Hole for a short piece of 1 1/4 in conduit with a bushing on each end: 1 3/4 in. */
export const HOLE = 0.0445;
function passes(k: Kit) {
  const { g } = k; for (const h of k.houses) { const p = k.panels.find(q => q.house === h); if (!p) continue; const add = (q: Omit<Pass, 'i'>) => k.pass.push({ i: k.pass.length + 1, ...q });
    for (const a of h.boxes) for (const s of ['south', 'east'] as Side[]) for (const b of neighbours(g, a, s)) { const x = ns(s), [A, B] = [span(a, s), span(b, OPP[s])], lo = Math.max(A[0], B[0]), hi = Math.min(A[1], B[1]), want = x ? p.x : p.z;
      if (a.link || b.link) { const [box, other, side] = a.link ? [b, a, OPP[s]] : [a, b, s]; if (box.link) { add({ kind: 'under', a: a.id, b: b.id, side: s, x: x ? (lo + hi) / 2 : plane(a, s), z: x ? plane(a, s) : (lo + hi) / 2, at: {} }); continue; } const q = plane(box, side) - out(side) * 0.16, v = Math.min(Math.max(want, lo + 0.25), hi - 0.25), f = floorSpot(g.box.get(box.id)!, g.core, x ? v : q, x ? q : v, HOLE / 2); add({ kind: 'under', a: box.id, b: other.id, side, x: f.x, z: f.z, at: { [box.id]: [f.x, f.z] } }); continue; }
      const [sa, sb] = [wallSpots(g.box.get(a.id)!, s, OVER, HOLE / 2), wallSpots(g.box.get(b.id)!, OPP[s], OVER, HOLE / 2)], both = sa.flatMap(([p, q]) => sb.map(([r, t]) => [Math.max(p, r, lo + 0.2), Math.min(q, t, hi - 0.2)] as V2)).filter(([p, q]) => q - p > 0.12), warm = heat(g, level(g, a.id), x, plane(a, s), HOLE), far = both.flatMap(([p, q]) => minus(p, q, warm)).filter(([p, q]) => q - p > 0.12), v = nearest((far.length ? far : both).map(([p, q]) => [p + 0.05, q - 0.05] as V2), want); if (v === null) { /* wide open from end to end: under the floor, or on the way over other boxes */ if (level(g, a.id)) continue; const at = (c: DContainer, side: Side): V2 => { const q = plane(c, side) - out(side) * 0.16, w = lo + 0.3, f = floorSpot(g.box.get(c.id)!, g.core, x ? w : q, x ? q : w, HOLE / 2); return [f.x, f.z]; }, [pa, pb] = [at(a, s), at(b, OPP[s])]; add({ kind: 'under', a: a.id, b: b.id, side: s, x: (pa[0] + pb[0]) / 2, z: (pa[1] + pb[1]) / 2, at: { [a.id]: pa, [b.id]: pb } }); continue; }
      const [qa, qb] = [plane(a, s), plane(b, OPP[s])], P = (q: number): V2 => x ? [v, q] : [q, v], [mx, mz] = P((qa + qb) / 2); add({ kind: 'side', a: a.id, b: b.id, side: s, x: mx, z: mz, at: { [a.id]: P(qa), [b.id]: P(qb) } }); }
    const wells = stairsAt(g); for (const a of h.boxes) for (const b of h.boxes) if (!a.link && !b.link && Math.abs(b.y - a.y - 2.896) < 0.4 && lap(outer(a), outer(b)) > 0.5) { const lv = level(g, b.id), A = outer(a), B = g.box.get(b.id)!; let best: { x: number; z: number; k: number } | null = null;
      for (const tight of [true, false]) { if (best) break; for (const w of g.walls) { if (w.lv !== lv || w.kind === 'glass') continue; for (let v = w.a + 0.1; v < w.b - 0.1; v += 0.1) { const [x0, z0] = pt(w, v), e = w.kind === 'part' ? -0.045 : -0.012, px = w.x ? x0 : x0 + w.n * e, pz = w.x ? z0 + w.n * e : z0; if (wallBox(g, w, v) !== b.id || !within(A, px, pz, -0.03) || tight && !free(g, w, v, 0.3, 0.05)) continue; const f = floorSpot(B, g.core, px, pz, HOLE / 2); if (f.moved > 0.16 || !within(A, f.x, f.z, -0.064 - HOLE / 2) || wells.some(q => within(q, f.x, f.z, 0.15))) continue; const c = Math.abs(f.x - p.x) + Math.abs(f.z - p.z) + (w.kind === 'part' ? 0 : 0.5) + f.moved * 4 + (cool(g, lv, px, pz) && cool(g, level(g, a.id), px, pz) ? 0 : 6) + ({ closet: 0, utility: 0, laundry: 0, hall: 0.3 }[w.room.type as string] ?? 1.2); if (!best || c < best.k) best = { x: f.x, z: f.z, k: c }; } } }
      if (best) add({ kind: 'up', a: a.id, b: b.id, x: best.x, z: best.z, at: { [a.id]: [best.x, best.z], [b.id]: [best.x, best.z] } }); }
    /* a glass room on top of a box: up beside the post in its corner */ for (const b of h.boxes) if (b.link && level(g, b.id)) { const C = h.boxes.filter(a => !a.link && Math.abs(b.y - a.y - 2.896) < 0.5 && lap(outer(a), outer(b)) > 0.5).flatMap(a => { const A = outer(a), B = outer(b), e = 0.22, X = [Math.max(A[0], B[0]) + e, Math.min(A[2], B[2]) - e], Z = [Math.max(A[1], B[1]) + e, Math.min(A[3], B[3]) - e]; return X.flatMap(x => Z.map(z => ({ a, x, z, k: Math.abs(x - p.x) + Math.abs(z - p.z) + (wells.some(q => within(q, x, z, 0.15)) ? 9 : 0) }))); }).sort((q, r) => q.k - r.k)[0]; if (C) add({ kind: 'up', a: C.a.id, b: b.id, x: C.x, z: C.z, at: { [C.a.id]: [C.x, C.z], [b.id]: [C.x, C.z] } }); }
    const seen = new Set([p.c]); for (let n = 0; n < seen.size;) { n = seen.size; for (const q of k.pass) if (seen.has(q.a) || seen.has(q.b)) { seen.add(q.a); seen.add(q.b); } } for (const b of h.boxes) if (!seen.has(b.id)) k.lost.push(`way for cables to ${b.id}`);
  }
}
/** Holes in floors for stairs, with what stands in them. */
export const stairsAt = (g: Geo): Rect[] => g.puts.filter(p => /^stair_(?!outside)/.test(p.m)).map(p => p.rect);

/** The way of a cable from box to box: which passes, how many metres, with what goes up and down at the passes. */
export function way(k: Kit, a: Spot, b: Spot): { len: number; pass: Pass[] } {
  const M = (p: { x: number; z: number }, q: { x: number; z: number }) => Math.abs(p.x - q.x) + Math.abs(p.z - q.z), extra = (p: Pass) => p.kind === 'side' ? 0.3 : 2.9; if (a.c === b.c) return { len: M(a, b), pass: [] };
  const D = new Map<Pass, number>(), from = new Map<Pass, Pass | null>(), done = new Set<Pass>(); for (const p of k.pass) if (p.a === a.c || p.b === a.c) { D.set(p, M(a, p) + extra(p)); from.set(p, null); }
  while (true) { const p = [...D.keys()].filter(q => !done.has(q)).sort((q, r) => D.get(q)! - D.get(r)!)[0]; if (!p) break; done.add(p); for (const q of k.pass) if (q !== p && !done.has(q) && [q.a, q.b].some(c => c === p.a || c === p.b)) { const d = D.get(p)! + M(p, q) + extra(q); if (d < (D.get(q) ?? 1e9)) { D.set(q, d); from.set(q, p); } } }
  const end = [...D.keys()].filter(p => p.a === b.c || p.b === b.c).sort((p, q) => D.get(p)! + M(p, b) - D.get(q)! - M(q, b))[0]; if (!end) return { len: M(a, b), pass: [] }; const pass: Pass[] = []; for (let p: Pass | null = end; p; p = from.get(p) ?? null) pass.unshift(p); return { len: D.get(end)! + M(end, b), pass };
}
export { CEIL, FLOOR };
export const size = (c: DContainer) => [cw(c), cd(c)] as const;
