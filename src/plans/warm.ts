// Insulation in numbers: the build-up that the plans draw in each climate zone, what it is worth, how much of it a home takes, and the whole home's loss of heat against what the energy code allows. No drawing and no page: the sheets (layers.ts, stuff.ts), the estimate (src/ui/cost.ts) and the checks all count with this.
// Parts with steel in them were worked out as sums in two dimensions (tools/heat.mts) and stand here as plain formulas; that tool holds both against each other. Sources: docs/PLANS.md.
import { cd, cw, INSET, type DContainer } from '../ui/summary.ts';
import { area, frames, over, world } from './struct.ts';
import type { BoxPlan, PlanCtx } from './types.ts';

const IN = 0.0254, FT = 0.3048;
/** Drywall, metres. */ export const BOARD = 0.5 * IN;
/** The steel: ribs of a long wall and of an end (crates/core/src/shell.rs), thickness of the sheet, height of the cross members under the plywood. tools/plans.mts holds the ribs against the shell's own numbers. */
export const RIB = { pitch: 0.278, flat: 0.072, slope: 0.068, deep: 0.036, end: 0.045, sheet: 0.0016 }, PLY = 0.028, MEMBER = 0.12, ROOF_SHEET = 0.02, JOIST = 3.5 * IN;
/** R per inch: closed-cell foam as it has aged, wood across the grain, mineral wool. R of the films of air inside and out, of 1/2 in drywall, of 1 1/8 in plywood, of a gap behind a board. */
export const R = { foam: 6.5, wood: 1.25, wool: 4, out: 0.17, wall: 0.68, up: 0.61, down: 0.92, board: 0.45, ply: 1.4, gap: 0.9 };

export const deep = (x: number) => { const t = ((x % RIB.pitch) + RIB.pitch) % RIB.pitch, a = RIB.flat / 2; return t < a ? 0 : t < a + RIB.slope ? (t - a) / RIB.slope : t < RIB.pitch - a - RIB.slope ? 1 : t < RIB.pitch - a ? (RIB.pitch - a - t) / RIB.slope : 0; };
/** Room between the steel sheet and the back of the drywall, metres: over a rib, in a groove, on the average. `lining` = outside of the box to the finished wall. */
export function room(lining = INSET, rib = RIB.deep) { const all = lining - BOARD - RIB.sheet; let s = 0; for (let i = 0; i < 400; i++) s += deep((i + 0.5) / 400 * RIB.pitch); return { least: all - rib, most: all, mean: all - rib * s / 400 }; }

/** Steel sheet `t` inches thick between two layers of insulation carries heat along itself to the rail that it is welded to, which stands in the cold: Btu per hour, °F and foot of that edge. `inner` and `outer` = R from the sheet to the room and to the air outside. */
export function edge(t: number, inner: number, outer: number) { const steel = 26 * t / 12, a = 1 / inner, all = a + 1 / outer; return a * a / all * Math.sqrt(steel / all); }
/** U of a wall foamed full behind 2×2 studs, 15 % wood: a long wall, and an end with its deeper ribs. `out` = inches of mineral wool board outside, with the edges of the sheet at both rails, 8 1/2 ft apart; `more` = inches that the lining is deeper. */
export function wallU(o: { end?: boolean; out?: number; more?: number } = {}) { const r = (o.end ? 12.5 : 14.6) + (o.more ?? 0) * 6.9, wool = (o.out ?? 0) * R.wool; return 1 / (r + wool) + (wool ? 2 * edge(RIB.sheet / IN, r - R.out, wool + R.out) / 8.5 : 0); }
/** U of the floor over open ground or air: foam fills the bays between the cross members and goes on `under` inches below their flanges, one inch at least. */
export const floorU = (under: number, cut = 0) => 1 / (13.7 + 7 * under + cut);
/** U of the roof: foam under the ribs of its sheet, inches. Deep foam closes in the ceiling joists: a tenth of the area, but heat gathers in them, so they count as a sixth. `wool` = inches on top of the sheet, with its cold edges: 3 ft for every 10 ft². */
export function roofU(foam: number, wool = 0) { const films = R.out + R.board + R.up, high = (ATTIC - JOIST) / IN, plain = films + R.gap + foam * R.foam + wool * R.wool; return (foam <= high ? 1 / plain : 0.83 / plain + 0.17 / (films + high * R.foam + JOIST / IN * R.wood + wool * R.wool)) + (wool ? 0.3 * edge(0.079, plain - wool * R.wool - R.out, wool * R.wool + R.out) : 0); }
/** Clear height over the drywall of the ceiling, up to the lowest ribs of the roof. */ export const ATTIC = 2.896 - 0.006 - ROOF_SHEET - 2.676 - BOARD;
/** What the steel round a hole adds, Btu per hour, °F and foot, by the width of the tube in the wall, inches: 3 in deep, foam over its inner face. */
export const TUBE: Record<number, number> = { 2: 0.04, 3: 0.055, 4: 0.069, 6: 0.097, 8: 0.124, 10: 0.15 };
/** What each end of a cross member adds, Btu per hour and °F: it is welded to the side rail, which is as cold as the air outside. `CUT` = the same with 3/8 in of hard foam between member and plywood, and the R that this adds to the floor. */
export const END = 0.135, CUT = { end: 0.08, floor: 4 };
/** Between two storeys the cross members of the upper box and the roof sheet of the lower one run from the cold rails into a warm floor. With foam above and below the sheet, `STRIP` metres wide along every outside wall, this much is left, Btu per hour, °F and foot of outside wall. */
export const JOINT = 0.27, STRIP = 0.6096, UNDER = 3;
/** The energy code's U for windows and outside doors, the same in all these zones. */ export const GLASS = 0.3;

/** The energy code's tables of 2021, U of walls, floors and roofs, and what the plans draw there, inches: wool board behind the cladding, foam under the flanges of the cross members, foam under the roof sheet. */
export const ZONES = [
  { zone: '3', where: 'most of Arkansas', wall: 0.06, floor: 0.047, roof: 0.026, out: 1.5, under: 2.5, foam: 6 }, { zone: '4', where: 'the north of Arkansas', wall: 0.045, floor: 0.047, roof: 0.024, out: 3, under: 2.5, foam: 6.75 },
  { zone: '5', where: 'Colorado, plains, Front Range', wall: 0.045, floor: 0.033, roof: 0.024, out: 3, under: 2.5, foam: 6.75 }, { zone: '6', where: 'Colorado, lower mountains', wall: 0.045, floor: 0.033, roof: 0.024, out: 3, under: 2.5, foam: 6.75 }, { zone: '7', where: 'Colorado, high mountains', wall: 0.045, floor: 0.028, roof: 0.024, out: 3, under: 3.25, foam: 6.75 }];
export type Zone = typeof ZONES[number];
export const zone = (n: string): Zone => ZONES.find(z => z.zone === n)!; /** The zone that the sheets are drawn for. */ export const RULE = zone('3');
/** The code that Arkansas enforces, of 2009, zone 3. */ export const OLD = { wall: 0.082, floor: 0.047, roof: 0.035, glass: 0.5 };
/** The skin of the heated boxes, m²: walls towards the open air without their holes, bare and clad, floors over ground or air, roofs. `tubes` Btu per hour and °F of the steel round the holes, `members` ends of cross members over ground or air, `joint` metres of outside wall where one heated box stands on another. Glass rooms between boxes are not in it. */
export interface Skin { long: number; end: number; cladLong: number; cladEnd: number; floor: number; roof: number; glass: number; tubes: number; members: number; joint: number }
export function skin(c: Pick<PlanCtx, 'd' | 'core'>): Skin {
  const s: Skin = { long: 0, end: 0, cladLong: 0, cladEnd: 0, floor: 0, roof: 0, glass: 0, tubes: 0, members: 0, joint: 0 }, F = frames(c), warm = c.core.boxes.filter(b => !b.openAir), shut = c.d.containers.filter(k => !k.open_air), porch = new Set(c.d.containers.filter(k => k.open_air).map(k => k.id));
  for (const b of warm) { const A = area(b), all = b.l * b.w, on = (at: (o: BoxPlan) => number) => Math.min(all, warm.filter(o => o !== b && Math.abs(at(o)) < 0.3).reduce((t, o) => t + over(area(o), A), 0)), floor = all - on(o => o.y + o.h - b.y), roof = all - on(o => o.y - b.y - b.h);
    s.floor += floor; s.roof += roof; if (!b.storey) /* the floors of a box on end are built in new, its cross members stand in a wall */ s.members += 2 * (b.members.length || Math.round(b.l / 0.305)) * floor / all; const tall = b.h - b.floor * floor / all; /* between two storeys the lower rail wants foam as well */ const k = c.d.containers.find(q => q.id === b.id)! as DContainer & { clad?: { side: string; span?: [number, number] | null }[] };
    for (const f of b.faces) { if (f.face === 'roof' || f.face === 'floor') continue; const ns = f.face === 'north' || f.face === 'south', at = f.face === 'north' ? A[1] : f.face === 'south' ? A[3] : f.face === 'west' ? A[0] : A[2], [p, q] = ns ? [A[0], A[2]] : [A[1], A[3]];
      const near = shut.filter(o => o.id !== b.id && Math.abs(o.y - b.y) < 0.6 && Math.abs((f.face === 'north' ? o.z + cd(o) : f.face === 'south' ? o.z : f.face === 'west' ? o.x + cw(o) : o.x) - at) < 0.15).map(o => ns ? [o.x, o.x + cw(o)] : [o.z, o.z + cd(o)]), free = (from: number, to: number) => Math.max(0, to - from - near.reduce((t, n) => t + Math.max(0, Math.min(to, n[1]) - Math.max(from, n[0])), 0));
      const l = free(p, q); if (l < 0.05) continue; s.joint += warm.filter(o => Math.abs(o.y + o.h - b.y) < 0.3).reduce((t, o) => { const O = area(o), i = ns ? 1 : 0, q0 = at + (at > A[i] ? -0.1 : 0.1); return q0 > O[i] && q0 < O[i + 2] ? t + free(Math.max(p, O[1 - i]), Math.min(q, O[3 - i])) : t; }, 0); const strip = (from: number, to: number) => (k.clad ?? []).filter(q => q.side === f.face).reduce((t, v) => t + (v.span ? free(Math.max(from, Math.min(...v.span)), Math.min(to, Math.max(...v.span))) : free(from, to)), 0); let hole = 0, behind = 0; for (const h of F.get(b.id) ?? []) if (h.face.face === f.face && (!h.cut.to || porch.has(h.cut.to))) { const [u0, v0, u1, v1] = h.cut.clear, tall = v1 - Math.max(b.floor, v0), a = (u1 - u0) * tall, e0 = world(b, f.face, u0)[ns ? 0 : 1], e1 = world(b, f.face, u1)[ns ? 0 : 1]; hole += a; behind += Math.min(a, strip(Math.min(e0, e1), Math.max(e0, e1)) * tall); if (h.cut.op >= 0 && c.d.openings![h.cut.op].type !== 'open') s.glass += a; for (const g of h.pieces) if (g.role !== 'stiffener') s.tubes += g.n * g.len / FT * TUBE[g.role === 'header' && !h.flat ? g.sec.d : g.sec.b === 3 ? 3 : 2]; }
      const clad = Math.max(0, Math.min(l, strip(p, q)) * tall - behind), end = f.l < 3; s[end ? 'end' : 'long'] += Math.max(0, l * tall - hole - clad); s[end ? 'cladEnd' : 'cladLong'] += clad; } }
  return s;
}

/** What the build-up of a zone takes, m² times inches: foam in walls, floor (with the strips between two storeys) and roof, wool board behind the cladding; `clad` = m² of clad wall. */
export interface Goods { walls: number; floor: number; roof: number; foam: number; board: number; clad: number }
export function goods(s: Skin, z: Zone): Goods {
  const walls = (s.long + s.cladLong) * room().mean / IN + (s.end + s.cladEnd) * room(INSET, RIB.end).mean / IN, floor = s.floor * (MEMBER / IN + z.under) + s.joint * STRIP * (MEMBER / IN + UNDER), roof = s.roof * (z.foam + ROOF_SHEET / 2 / IN), clad = s.cladLong + s.cladEnd; return { walls, floor, roof, foam: walls + floor + roof, board: clad * z.out, clad };
}

/** One part of the sum: how much (ft², feet, pieces), its U, what it loses, and what the code lets it lose, Btu per hour and °F. */
export interface Loss { what: string; n: number; unit: 'ft²' | 'ends' | 'ft' | ''; u: number | null; has: number; may: number }
export interface Sum { rows: Loss[]; has: number; may: number; /** U of windows and doors with which the sum works out, everything else as drawn */ glass: number }
/** The whole home against the code's table, "total UA": the same areas with the plans' U values and with the table's. `ask` = another table than the zone's. */
export function whole(s: Skin, z: Zone, ask: { wall: number; floor: number; roof: number; glass?: number } = z): Sum {
  const F2 = 1 / FT / FT, rows: Loss[] = [], put = (what: string, m2: number, u: number, may: number) => { if (m2 * F2 > 0.5) rows.push({ what, n: m2 * F2, unit: 'ft²', u, has: m2 * F2 * u, may: m2 * F2 * may }); };
  put('Long walls, bare steel', s.long, wallU(), ask.wall); put('Ends, bare steel', s.end, wallU({ end: true }), ask.wall); put('Long walls behind cladding', s.cladLong, wallU({ out: z.out }), ask.wall); put('Ends behind cladding', s.cladEnd, wallU({ end: true, out: z.out }), ask.wall); rows.push({ what: 'Steel tubes round windows and doors', n: 0, unit: '', u: null, has: s.tubes, may: 0 });
  put('Floor', s.floor, floorU(z.under), ask.floor); rows.push({ what: 'Ends of the cross members at the cold rails', n: s.members, unit: 'ends', u: null, has: s.members * END, may: 0 }); if (s.joint > 0.1) rows.push({ what: 'Rails between two storeys', n: s.joint / FT, unit: 'ft', u: null, has: s.joint / FT * JOINT, may: 0 }); put('Roof', s.roof, roofU(z.foam), ask.roof); put('Windows and outside doors', s.glass, GLASS, ask.glass ?? GLASS);
  const has = rows.reduce((t, r) => t + r.has, 0), may = rows.reduce((t, r) => t + r.may, 0); return { rows, has, may, glass: GLASS - (has - may) / Math.max(1e-6, s.glass * F2) };
}
/** What would close the gap, Btu per hour and °F saved in this order: a cut in the way through the floor, wool and boards on the walls that are bare now, better windows. */
export function cures(s: Skin, z: Zone, better = 0.25): { cut: number; clad: number; glass: number } {
  const F2 = 1 / FT / FT; return { cut: s.members * (END - CUT.end) + s.floor * F2 * (floorU(z.under) - floorU(z.under, CUT.floor)), clad: F2 * (s.long * (wallU() - wallU({ out: z.out })) + s.end * (wallU({ end: true }) - wallU({ end: true, out: z.out }))), glass: s.glass * F2 * (GLASS - better) };
}
