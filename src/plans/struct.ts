// The steel round every cut: which section, how long, how many, in which order; what the piers carry; joists of a terrace. Numbers only, no drawing and no page, so that tools/plans.mts can check them over all homes and the estimate (src/ui/cost.ts) can count them.
// STARTING SIZES for the engineer, not a design: simple spans, plain loads, no earthquake, no uplift. The reasoning and the sources stand in docs/PLANS.md, and `tools/plans.mts --sections` writes the tables there from the ones below.
import type { DContainer, Design, Rect, Side } from '../ui/summary.ts';
import { onRail, sumOf } from './bearing.ts';
import type { BoxFace, BoxPlan, Core, Cut, Face, PlanCtx } from './types.ts';

const FT = 0.3048, IN = 0.0254;
/** Rectangular tube, inches: `d` deep in the direction it bends, `b` = face towards the hole or through the wall. Weight lb/ft, moment of inertia and section modulus about both axes, area, smaller radius of gyration. */
export interface Section { name: string; d: number; b: number; t: string; lb: number; I: number; S: number; Iy: number; Sy: number; A: number; r: number }
const S = (d: number, b: number, t: string, lb: number, I: number, Sx: number, Iy: number, A: number, r: number): Section => ({ name: `HSS ${d}×${b}×${t}`, d, b, t, lb, I, S: Sx, Iy, Sy: Iy * 2 / b, A, r });
/** The frame round every hole: 3 in through the wall, 2 in wide as one sees it, the same as the model's. */
export const FRAME = S(3, 2, '3⁄16', 5.59, 1.86, 1.24, 0.98, 1.65, 0.771);
/** Over wide holes, on edge, 3 in through the wall. */
export const HEADERS = [S(4, 3, '3⁄16', 8.15, 5.24, 2.62, 3.35, 2.4, 1.18), S(6, 3, '3⁄16', 10.7, 14.3, 4.77, 4.84, 3.15, 1.24), S(8, 3, '1⁄4', 17.32, 37.6, 9.4, 7.9, 5.09, 1.25), S(10, 3, '1⁄4', 20.72, 67.4, 13.5, 9.79, 6.09, 1.27), S(10, 3, '3⁄8', 30.03, 92.8, 18.6, 13, 8.83, 1.21), S(12, 3, '5⁄16', 29.7, 132, 22, 13.8, 8.73, 1.26)];
/** Round holes in the floor and the roof, on edge, 2 in wide. */
export const TRIMMERS = [FRAME, S(4, 2, '3⁄16', 6.87, 3.88, 1.94, 1.29, 2.02, 0.799), S(6, 2, '3⁄16', 9.42, 11.1, 3.7, 1.91, 2.78, 0.829)];
/** Between two holes that nearly touch, as thick as the frame both ways. */
export const SHARED = S(3, 3, '3⁄16', 6.87, 2.61, 1.74, 2.61, 2.02, 1.14);
export const SECTIONS = [FRAME, SHARED, TRIMMERS[1], TRIMMERS[2], ...HEADERS];
/** The table gives tube of full wall; ordinary A500 tube counts with 0.93 of it. */ export const THIN = 0.93;
/** psi: 0.6 x 50,000, and stiffness of steel */ export const FB = 30000, E = 29e6; /** sag under full load: span / 360 */ export const SAG = 360;
/** Loads, lb per square foot, walls lb per foot of their length. `roof`: a roof of its own with ceiling, insulation, panels; `lid`: the roof of a box that lies under another roof or box. */
export const LOAD = { snow: 30, roof: 15, plants: 20, lid: 5, room: 40, floor: 15, patio: 60, deck: 10, wall: 95 };
/** Weight of an empty high cube, lb. */ export const TARE = { 20: 5300, 40: 8700 };
/** What the ground may carry until somebody has looked at it, lb per square foot. */ export const SOIL = 1500;
/** Wider than this, the frame goes in before the wall comes out. */ export const WIDE = 1.3;

export interface Piece { sec: Section; len: number; n: number; role: 'header' | 'post' | 'sill' | 'trimmer' | 'cross piece' | 'stiffener'; at: string }
export interface Frame {
  box: BoxPlan; face: BoxFace; cut: Cut; /** number on the box's sheet, in the order of work */ n: number; /** A-3 */ tag: string; what: string; room: string; /** the line to cut: the core's, and higher where the header is deeper than the frame */ line: Cut['line'];
  wide: boolean; header: Section | null; /** the header lies flat, as the rest of the frame */ flat: boolean; pieces: Piece[]; /** which sides have a tube of their own: elsewhere a corner post or a rail is the edge */ sides: { left: boolean; right: boolean; bottom: boolean; top: boolean }; /** the post between this hole and the next is one for both */ shared?: 'left' | 'right' | 'both';
  /** lb per foot on the header, bending lb ft, sag m, use of the section 0..1 (the larger of strength and stiffness), end load lb */ w: number; M: number; sag: number; use: number; R: number; span: number;
}
export interface Beam { sec: Section; flat: boolean; M: number; sag: number; use: number }

/** The lightest section that carries `w` lb/ft over `span` metres (and a load `P` lb in the middle) and fits into `room` metres. */
export function beam(w: number, span: number, from: Section[], room = 9, P = 0): Beam {
  const L = span / FT, M = w * L * L / 8 + P * L / 4, test = (s: Section, flat: boolean): Beam => { const I = (flat ? s.Iy : s.I) * THIN, Z = (flat ? s.Sy : s.S) * THIN, sag = (5 * (w / 12) * (L * 12) ** 4 / 384 + P * (L * 12) ** 3 / 48) / (E * I); return { sec: s, flat, M, sag: sag * IN, use: Math.max(M * 12 / Z / FB, sag / (L * 12 / SAG)) }; };
  const all = [test(FRAME, true), ...from.filter(s => s !== FRAME || from === TRIMMERS).map(s => test(s, false))].filter(b => (b.flat ? b.sec.b : b.sec.d) * IN <= room + 1e-6); return all.find(b => b.use <= 1) ?? all.at(-1)!;
}
export const over = (a: [number, number, number, number], b: [number, number, number, number]) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
export const area = (b: BoxPlan): [number, number, number, number] => b.dir === 'x' ? [b.x, b.z, b.x + b.l, b.z + b.w] : [b.x, b.z, b.x + b.w, b.z + b.l];
type Deck = { rect: [number, number, number, number]; y: number; on_roof?: boolean };
/** Boxes standing on this one, lowest first. */
export function above(c: Core, b: BoxPlan): BoxPlan[] { const on = c.boxes.filter(o => Math.abs(o.y - b.y - b.h) < 0.3 && over(area(o), area(b)) > 0.3); return [...on, ...on.flatMap(o => above(c, o))].filter((o, i, a) => a.indexOf(o) === i); }
export const storeysAbove = (c: Core, b: BoxPlan): number => { const on = c.boxes.filter(o => Math.abs(o.y - b.y - b.h) < 0.3 && over(area(o), area(b)) > 0.3); return on.length ? 1 + Math.max(...on.map(o => storeysAbove(c, o))) : 0; };
/** Is there a terrace on this roof? */
export const patio = (d: Design, b: BoxPlan) => (d.decks as Deck[] ?? []).some(k => k.on_roof && Math.abs(k.y - b.y - b.h) < 0.6 && over(k.rect, area(b)) > 0.3);
/** Side of a box opposite this one. */ const ACROSS: Record<Side, Side> = { north: 'south', south: 'north', east: 'west', west: 'east' };
/** lb per foot on top of this wall between two places along it (x or z of the design): what roofs, snow and terraces put on its rail there (bearing.ts), and every storey above with its floor and its wall. A long wall carries half the box, 4 ft of floor; an end wall 2 ft of floor and roof. */
export function lineLoad(d: Design, core: Core, b: BoxPlan, s: Side, a: number, e: number) {
  const c = { d, core }, along = (k: BoxPlan) => (k.dir === 'x') === (s === 'north' || s === 'south'), trib = along(b) ? 4 : 2; if (b.storey) return trib * (LOAD.room + LOAD.floor) + LOAD.wall; /* on end: posts in the corners carry what is higher up, a header only the next floor */
  const roof = (k: BoxPlan) => { const own = onRail(c, k, s, a, e), all = sumOf(c, k); return own.dead + own.live + (along(k) ? 0 : 2 * (all.dead + all.live) / (k.l * k.w / FT / FT)); }, up = above(core, b); return roof(b) + up.reduce((t, k) => t + roof(k), 0) + storeysAbove(core, b) * (trib * (LOAD.room + LOAD.floor) + LOAD.wall);
}

export const SIDE: Record<Side, string> = { south: 'South', north: 'North', east: 'East', west: 'West' };
export const faceName = (f: Face) => f === 'roof' ? 'Roof' : f === 'floor' ? 'Floor' : `${SIDE[f]} wall`;
/** World to the face's own u and v, as crates/core/src/plan.rs has them. */
export function where(b: BoxPlan, f: Face, x: number, y: number, z: number): [number, number] { const [x0, z0, x1, z1] = area(b); return f === 'south' ? [x - x0, y - b.y] : f === 'north' ? [x1 - x, y - b.y] : f === 'east' ? [z1 - z, y - b.y] : f === 'west' ? [z - z0, y - b.y] : b.dir === 'x' ? [x - x0, z1 - z] : [z - z0, x - x0]; }
/** Back to the plan: x and z of a point `u` along a face, `v` up it (roof and floor), or `out` metres in front of a wall. */
export function world(b: BoxPlan, f: Face, u: number, v = 0, out = 0): [number, number] { const [x0, z0, x1, z1] = area(b); return f === 'south' ? [x0 + u, z1 + out] : f === 'north' ? [x1 - u, z0 - out] : f === 'east' ? [x1 + out, z1 - u] : f === 'west' ? [x0 - out, z0 + u] : b.dir === 'x' ? [x0 + u, z1 - v] : [x0 + v, z0 + u]; }
/** Names of the left and the right end of a face as it is drawn. */
export const ends = (b: BoxPlan, f: Face): [string, string] => f === 'south' ? ['west', 'east'] : f === 'north' ? ['east', 'west'] : f === 'east' ? ['south', 'north'] : f === 'west' ? ['north', 'south'] : b.dir === 'x' ? ['west', 'east'] : ['north', 'south'];
export const long = (b: BoxPlan, f: Face) => f === 'roof' || f === 'floor' || (b.dir === 'x') === (f === 'south' || f === 'north');

const KIND: Record<Cut['kind'], string> = { window: 'Window', glass: 'Fixed glass', slider: 'Sliding glass door', door: 'Door', garage: 'Garage door', open: 'Way through', stair: 'Stair well', flue: 'Flue' };
function roomAt(d: Design, b: BoxPlan, x: number, z: number) { const id = new Set(d.containers.filter(k => Math.abs(k.y - b.y) < 0.2).map(k => k.id)), near = (r: Design['rooms'][number]) => Math.max(r.rect[0] - x, x - r.rect[2], r.rect[1] - z, z - r.rect[3], 0); return d.rooms.filter(r => !r.outdoor && id.has(r.c)).map(r => [near(r), r.name] as const).sort((p, q) => p[0] - q[0]).find(p => p[0] < 0.5)?.[1] ?? ''; }
/** The one post between two holes that nearly touch, for the room between their clear edges: 2 in, or 3 in wide as one sees it, never wider than the room. */
export const postFor = (room: number) => room > 0.077 ? SHARED : FRAME;
export const ORDER: Face[] = ['south', 'east', 'north', 'west', 'roof', 'floor'], memo = new WeakMap<Core, Map<string, Frame[]>>();

/** All frames of a home, box by box, in the order of work: small holes in the walls first, then roof and floor, wide ones last; what stands in the cargo door frame needs no cut and comes at the end. */
export function frames(c: Pick<PlanCtx, 'd' | 'core'>): Map<string, Frame[]> {
  const had = memo.get(c.core); if (had) return had; const { d, core } = c, out = new Map<string, Frame[]>(), tube = FRAME.b * IN, fit = core.fit;
  for (const b of core.boxes) {
    const all: Frame[] = [];
    for (const face of b.faces) for (const cut of face.cuts) {
      const [u0, v0, u1, v1] = cut.clear, w = u1 - u0, flat = face.face === 'roof' || face.face === 'floor'; if (b.storey && flat) continue; /* floors built in, with their well left open */ const own = (at: number, stop: number, edge: number) => Math.abs(edge - stop) > 1e-3 || Math.abs(at - edge) > 0.045, sides = { left: own(u0, face.keep[0], cut.line[0]), right: own(u1, face.l - face.keep[1], cut.line[2]), bottom: !cut.low && own(v0, face.keep[2], cut.line[1]), top: own(v1, face.h - face.keep[3], cut.line[3]) }; let shared: Frame['shared'];
      const twin = (e: 2 | 0) => face.cuts.find(o => o !== cut && Math.abs(o.line[2 - e] - cut.line[e]) < 1e-3 && Math.min(o.clear[3], v1) > Math.max(o.clear[1], v0)); if (!flat) { if (twin(0)) { sides.left = false; shared = 'left'; } if (twin(2)) shared = shared ? 'both' : 'right'; }
      const mid = world(b, face.face, (u0 + u1) / 2, (v0 + v1) / 2), room = roomAt(d, b, mid[0], mid[1]), to = cut.to ? d.containers.find(k => k.id === cut.to) : undefined; let what = KIND[cut.kind]; if (cut.kind === 'open' && !to) what = 'Open, no door'; if (to) what = cut.kind === 'open' ? `Way through to ${to.id}` : `${what} to ${to.id}`;
      const line = [...cut.line] as Cut['line'], f: Frame = { box: b, face, cut, n: 0, tag: '', what, room, line, wide: !flat && !cut.inDoors && w > WIDE, header: null, flat: true, pieces: [], sides, shared, w: 0, M: 0, sag: 0, use: 0, R: 0, span: w };
      if (!flat) {
        const o = cut.to ? core.boxes.find(k => k.id === cut.to) : undefined, side = face.face as Side, I = side === 'north' || side === 'south' ? 0 : 1, [p0, p1] = [world(b, side, u0)[I], world(b, side, u1)[I]], plf = Math.max(lineLoad(d, core, b, side, p0, p1), o ? lineLoad(d, core, o, ACROSS[side], p0, p1) : 0) /* both walls of a joint get the same steel */, q = beam(plf, w + tube, HEADERS, face.h - face.keep[3] - v1 - fit), deep = q.flat ? tube : q.sec.d * IN, L = line[2] - line[0] - fit * (+(Math.abs(line[0] - face.keep[0]) > 1e-3 && shared !== 'left' && shared !== 'both') + +(Math.abs(line[2] - face.l + face.keep[1]) > 1e-3 && shared !== 'right' && shared !== 'both'));
        Object.assign(f, { header: q.sec, flat: q.flat, w: plf, M: q.M, sag: q.sag, use: q.use, R: plf * (w + tube) / FT / 2 }); if (sides.top) line[3] = Math.min(v1 + deep + fit, face.h - face.keep[3]); const foot = sides.bottom ? v0 - tube : cut.low ? face.keep[2] : v0;
        if (sides.top) f.pieces.push({ sec: q.sec, len: L, n: 1, role: 'header', at: '' }); const next = twin(2), both = next ? postFor(next.clear[0] - u1) : FRAME, posts = +sides.left + +(sides.right && both === FRAME); if (posts) f.pieces.push({ sec: FRAME, len: v1 - foot, n: posts, role: 'post', at: '' }); if (sides.right && both !== FRAME) f.pieces.push({ sec: both, len: v1 - foot, n: 1, role: 'post', at: '' }); if (sides.bottom) f.pieces.push({ sec: FRAME, len: w, n: 1, role: 'sill', at: '' });
      } else if (cut.kind === 'flue') f.pieces.push({ sec: FRAME, len: w + 2 * tube, n: 2, role: 'trimmer', at: '' }, { sec: FRAME, len: v1 - v0, n: 2, role: 'cross piece', at: '' });
      else { // trimmers along the box carry the cut roof or floor, cross pieces from rail to rail carry the trimmers
        const floor = face.face === 'floor', psf = floor ? LOAD.room + LOAD.floor : LOAD.snow + LOAD.roof, rail = face.keep[2], left = Math.max(v0 - rail, face.h - rail - v1), inn = face.h - 2 * rail, t = beam(psf * left / FT / 2 + 10, w, TRIMMERS), R = (psf * left / FT / 2 + 10) * w / FT / 2 + (floor ? LOAD.room * (w / FT) * ((v1 - v0) / FT) / 4 : 0), x = beam(20, inn, TRIMMERS, 9, R);
        Object.assign(f, { header: t.sec, flat: t.flat, w: psf * left / FT / 2 + 10, M: t.M, sag: t.sag, use: Math.max(t.use, x.use), R }); f.pieces.push({ sec: t.sec, len: w, n: +sides.bottom + +sides.top, role: 'trimmer', at: '' }, { sec: x.sec, len: inn, n: +sides.left + +sides.right, role: 'cross piece', at: '' });
      }
      f.pieces = f.pieces.filter(p => p.n); all.push(f);
    }
    const rank = (f: Frame) => f.cut.inDoors ? 9 : f.wide ? 5 : f.face.face === 'floor' ? 3 : f.face.face === 'roof' ? 2 : 1; all.sort((p, q) => rank(p) - rank(q) || ORDER.indexOf(p.face.face) - ORDER.indexOf(q.face.face) || p.line[0] - q.line[0]);
    const first = b.storey ? core.boxes.reduce((s, o) => s + (o.storey?.of === b.storey!.of && o.storey.n < b.storey!.n ? out.get(o.id)!.length : 0), 0) : 0; /* one sheet for a box on end, its holes numbered from below */ all.forEach((f, i) => { f.n = first + i + 1; f.tag = `${b.storey?.of ?? b.id}-${f.n}`; for (const p of f.pieces) p.at = f.tag; }); out.set(b.id, all);
  }
  memo.set(core, out); return out;
}

/** A corner of an upper box that does not stand on a corner of the box below: it needs a post in that wall, or a beam. */
export interface Perch { box: BoxPlan; under: BoxPlan | null; x: number; z: number; /** face and place along it in the lower box */ face?: Side; u?: number; P: number; /** a post of the design stands there */ held: boolean; piece?: Piece }
/** Weight of a box with what rests on it, lb: itself, its floor and roof. */
export function weight(d: Design, core: Core, b: BoxPlan) { const A = b.l * b.w / FT / FT, on = sumOf({ d, core }, b); return { dead: TARE[b.size] + A * LOAD.floor + on.dead, live: A * LOAD.room + on.live }; }
export const total = (d: Design, core: Core, b: BoxPlan) => { const w = weight(d, core, b); return w.dead + w.live; };
const corners = (b: BoxPlan): [number, number][] => { const [x0, z0, x1, z1] = area(b); return [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]; };
export function perches(c: Pick<PlanCtx, 'd' | 'core'>): Perch[] {
  const { d, core } = c, low = Math.min(...core.boxes.map(b => b.y)), out: Perch[] = [], steel = (d as unknown as { steel?: { from: number[]; to: number[]; size?: number }[] }).steel ?? [];
  for (const b of core.boxes) { if (b.y < low + 1) continue; const P = [b, ...above(core, b)].reduce((s, o) => s + total(d, core, o), 0) / 4;
    for (const [x, z] of corners(b)) { const down = core.boxes.filter(o => Math.abs(o.y + o.h - b.y) < 0.3 && x > area(o)[0] - 0.08 && x < area(o)[2] + 0.08 && z > area(o)[1] - 0.08 && z < area(o)[3] + 0.08); if (down.some(o => corners(o).some(([p, q]) => Math.hypot(p - x, q - z) < 0.3))) continue;
      const held = steel.some(s => Math.hypot(s.from[0] - s.to[0], s.from[2] - s.to[2]) < 0.1 && Math.hypot(s.from[0] - x, s.from[2] - z) < 0.6 && Math.abs(Math.max(s.from[1], s.to[1]) - b.y) < 0.6), u = down[0] ?? null; let best: { face: Side; u: number; e: number } | undefined;
      if (u) for (const f of u.faces) if (f.face !== 'roof' && f.face !== 'floor') { const [a] = where(u, f.face, x, u.y, z), [p, q] = world(u, f.face, a), e = Math.hypot(p - x, q - z); if (!best || e < best.e) best = { face: f.face, u: a, e }; }
      out.push({ box: b, under: u, x, z, P, held, ...(best && best.e < 0.2 ? { face: best.face, u: best.u, piece: { sec: HEADERS[0], len: u!.h - 0.155 - 0.066, n: 1, role: 'stiffener' as const, at: `${u!.id}, ${faceName(best.face).toLowerCase()}` } } : {}) }); } }
  return out;
}

/** Metres to cut round these holes: nothing in the frame of the cargo doors, nothing where two holes share their post and make one hole in the sheet. `all`: the frames among which the neighbour may be. */
export const cutLen = (l: Frame[], all = l) => l.reduce((s, f) => { if (f.cut.inDoors) return s; const [a, b, c, e] = f.line, twin = (i: 0 | 2) => all.reduce((m, o) => o !== f && o.face === f.face && Math.abs(o.cut.line[2 - i] - f.cut.line[i]) < 1e-3 ? Math.max(m, Math.min(o.line[3], e) - Math.max(o.line[1], b)) : m, 0); return s + 2 * (c - a + e - b) - twin(0) - twin(2); }, 0);
export const pounds = (l: Piece[]) => l.reduce((s, p) => s + p.n * p.len / FT * p.sec.lb, 0);
/** The design as its file has it, for the core: `ready` lists the glass links among the containers, and the core does not know them there. */
export const asFile = (d: Design) => JSON.stringify({ ...d, containers: d.containers.filter(k => !k.link && !k.cell?.n).map(k => k.cell ? { ...k, id: k.cell.box, y: k.cell.foot, cell: undefined } : k) }); // a box on end is one container again

/** Everything to buy, one line for each section, with its pieces. */
export function steelList(c: Pick<PlanCtx, 'd' | 'core'>) {
  const all = [...[...frames(c).values()].flat().flatMap(f => f.pieces), ...perches(c).flatMap(p => p.piece ? [p.piece] : [])], by = SECTIONS.map(sec => { const pieces = all.filter(p => p.sec === sec).sort((a, b) => b.len - a.len), len = pieces.reduce((s, p) => s + p.len * p.n, 0); return { sec, pieces, count: pieces.reduce((s, p) => s + p.n, 0), len, lb: len / FT * sec.lb, sticks: sticks(pieces.flatMap(p => Array(p.n).fill(p.len) as number[])) }; }).filter(r => r.count);
  return { rows: by, count: by.reduce((s, r) => s + r.count, 0), len: by.reduce((s, r) => s + r.len, 0), lb: by.reduce((s, r) => s + r.lb, 0) };
}
/** How many lengths of 20 or 24 ft to buy: the longest piece first, each into the first stick with room, 1/8 in lost with every cut. */
export function sticks(len: number[]) { const kerf = IN / 8, stock = len.some(l => l > 20 * FT) ? (len.some(l => l > 24 * FT) ? 40 : 24) : 20, left: number[] = []; for (const l of [...len].sort((a, b) => b - a)) { const i = left.findIndex(r => r >= l); if (i < 0) left.push(stock * FT - l - kerf); else left[i] -= l + kerf; } return { stock, n: left.length }; }

/** Share of each long and short wall that stays: what holds the home square against wind. */
export function standing(b: BoxPlan) { return b.faces.filter(f => f.face !== 'roof' && f.face !== 'floor').map(f => { const cut = f.cuts.filter(k => !k.inDoors).map(k => [k.line[0], k.line[2]]).sort((p, q) => p[0] - q[0]); let gone = 0, end = 0; for (const [p, q] of cut) { gone += Math.max(0, q - Math.max(p, end)); end = Math.max(end, q); } return { face: f.face as Side, left: f.l - gone, share: 1 - gone / f.l, doors: f.doors }; }); }

export const container = (d: Design, id: string): DContainer => d.containers.find(k => k.id === id)!;

/** Joists of a terrace on a roof: 16 in apart, under boards of 1 1/8 in, on blocks not thinner than `PAD`. */
const STEP = 16 * IN, BOARD = 1.125 * IN; export const PAD = 0.25 * IN;
export interface Terrace { /** number of the deck in the design */ i: number; box: BoxPlan; rect: Rect; /** joists: how many, how long */ n: number; len: number; sec: Section; use: number; sag: number; /** room in the model between the roof and the top of the boards, and what it takes */ free: number; need: number }
/** Joists across the box from top rail to top rail, for every part of a roof deck that lies on a box. */
export function terraces(c: Pick<PlanCtx, 'd' | 'core'>): Terrace[] {
  const out: Terrace[] = []; for (const [i, k] of ((c.d.decks ?? []) as { rect: Rect; y: number; on_roof?: boolean }[]).entries()) if (k.on_roof) for (const b of c.core.boxes) { const a = area(b), r: Rect = [Math.max(a[0], k.rect[0]), Math.max(a[1], k.rect[1]), Math.min(a[2], k.rect[2]), Math.min(a[3], k.rect[3])], free = k.y - b.y - b.h; if (free < -0.1 || free > 0.9 || r[2] - r[0] < 0.3 || r[3] - r[1] < 0.3) continue;
    const along = b.dir === 'x' ? r[2] - r[0] : r[3] - r[1], span = b.w - 0.066, w = (LOAD.patio + LOAD.deck) * STEP / FT, I = FRAME.I * 0.93, M = w * (span / FT) ** 2 / 8, sag = 5 * (w / 12) * (span / IN) ** 4 / 384 / 29e6 / I; out.push({ i, box: b, rect: r, n: Math.ceil(along / STEP - 1e-6) + 1, len: b.w - 0.02, sec: FRAME, use: Math.max(M * 12 / (FRAME.S * 0.93) / 30000, sag / (span / IN / 360)), sag: sag * IN, free, need: FRAME.d * IN + BOARD + PAD }); } return out;
}
