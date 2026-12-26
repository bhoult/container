// Boxes that stand on end: one cutting sheet for each, drawn lying as it is when one marks it; the slab with its plates; the steel frame that carries the tower.
import { h, type Kid } from '../ui/dom.ts';
import { beside, both, Draw, fit, flow, FT, ft, head, IN, list, mm, para, pxPerM, scaleText, steps, table } from './base.ts';
import { faceDrawing, lies } from './cutting.ts';
import { pierced, type Pierced } from './holes.ts';
import { faceName, frames, SIDE, type Frame } from './struct.ts';
import { NOFIRE } from './order.ts';
import { OPP } from './quick.ts';
import type { BoxFace, BoxPlan, Cut, PlanCtx, Sheet } from './types.ts';
import type { Side } from '../ui/summary.ts';

type V3 = [number, number, number]; type Bar = { from: V3; to: V3; size?: number }; type Extra = { steel?: Bar[]; foundation?: { rect: [number, number, number, number]; thick: number; anchors?: number } };
const two = (m: number) => [ft(m), h('small', null, ` ${mm(m)}`)], L = { 20: 6.058, 40: 12.192 } as Record<number, number>, SIDES: Side[] = ['north', 'east', 'south', 'west'], n0 = (v: number) => Math.round(v).toLocaleString('en-US');
/** The storeys of every box on end, lowest first. */
export const stacks = (c: Pick<PlanCtx, 'core'>) => c.core.boxes.filter(b => b.storey?.n === 1).map(b => c.core.boxes.filter(o => o.storey?.of === b.storey!.of).sort((p, q) => p.y - q.y));
const footOf = (c: PlanCtx, G: BoxPlan[]) => c.d.containers.find(k => k.id === G[0].id)!.cell!.foot;

export function uprightSheet(c: PlanCtx, G: BoxPlan[], i: number): Sheet {
  const { of, size, stand, all } = G[0].storey!, y0 = footOf(c, G), long = L[size], F = frames(c), s = fit(long, 2.9, [9.9 * IN - 184, 2.4 * IN]), whole: string[] = [], blocks: Node[] = []; let lb = 0, count = 0; const through = (c.d.items ?? []).some(t => /^stair_tower/.test(t.m) && c.d.rooms.find(r => r.id === t.on)?.c === G.at(-1)!.id);
  for (const side of SIDES) {
    const cuts: Frame[] = [], small: Pierced[] = [], face0 = G[0].faces.find(f => f.face === side)!, w = face0.l;
    // the wall turned so that its foot is at the left: what was the left edge is up
    for (const b of G) { const up = b.y - y0, turn = (q: Cut['line']): Cut['line'] => [up + q[1], w - q[2], up + q[3], w - q[0]]; for (const q of F.get(b.id)!) if (q.face.face === side) { cuts.push({ ...q, line: turn(q.line), cut: { ...q.cut, clear: turn(q.cut.clear) }, room: `${q.room ? `${q.room}, ` : ''}storey ${b.storey!.n}` }); lb += q.pieces.reduce((t, p) => t + p.sec.lb * p.n * p.len / FT, 0); count++; } for (const p of pierced(c, b)) if (p.face === side) small.push({ ...p, u: up + p.v, v: w - p.u, tag: `${b.storey!.n}${p.tag}` }); }
    const old = side === stand ? 'the old floor' : side === OPP[stand] ? 'the old roof' : 'an old side wall', near = [...new Set(G.flatMap(b => b.faces.find(f => f.face === side)!.beside.map(n => c.core.boxes.find(o => o.id === n.id)?.storey?.of ?? n.id)))]; if (!cuts.length && !small.length) { whole.push(`${SIDE[side]} side (${old})`); continue; }
    const f: BoxFace = { ...face0, face: 'roof', l: long, h: w, keep: [0.178, 0.178, face0.keep[1], face0.keep[0]], cuts: [], beside: [] };
    blocks.push(h('div', { class: 'face' }, head(`${SIDE[side]} side of box ${of}, ${old}, seen from outside${near.length ? `, against box ${near.join(' and ')}` : ''}`), faceDrawing(c, G[0], f, cuts, small, s, 0, ['Foot, stands on the slab', 'Top']).node(`${SIDE[side]} side of box ${of}`),
      cuts.length ? table(['No.', 'What', 'From the foot', 'to', 'From the lower edge', 'to', 'Clear hole, height × width', 'Over it'], cuts.map(q => { const [u0, v0, u1, v1] = q.line, [a0, b0, a1, b1] = q.cut.clear; return [String(q.n), `${q.what}, ${q.room}`, two(u0), two(u1), two(v0), two(v1), [ft(a1 - a0), ' × ', ft(b1 - b0), h('small', null, ` ${mm(a1 - a0)} × ${mm(b1 - b0)}`)], q.header ? lies(q.header, q.flat) : '']; }), { cls: 'cuts' }) : null));
    /* apart, so that it may run on to the next page */ if (small.length) blocks.push(table(['', 'Small hole', 'From the foot', 'From the lower edge', 'Across', 'Sheet'], small.map(p => [p.tag, p.what, two(p.u), two(p.v), ft(p.d), p.from])));
  }
  const stiff = G.map(b => `storey ${b.storey!.n}: ${b.faces.filter(f => f.face !== 'roof' && f.face !== 'floor' && !f.cuts.length).map(f => SIDE[f.face as Side].toLowerCase()).join(', ') || 'none'}`), sole = G.flatMap(b => F.get(b.id)!.filter(q => q.face.face === stand).map(q => q.n));
  return { no: `C${i}`, title: `Cutting box ${of}, which stands on end`, scale: scaleText(s), body: flow(
    para(`Box ${of}: ${size} ft high cube, ${both(long)} high as it stands, ${both(G[0].faces.find(f => f.face === 'south')!.l)} from west to east and ${both(G[0].faces.find(f => f.face === 'east')!.l)} from north to south. Its closed front end is down, its cargo doors are up${through ? ' and come off: the stair goes out there, and the posts and the hoop keep the top square' : ' and stay shut'}. Its old floor looks ${stand}, its old roof ${OPP[stand]}. It holds ${all} ${all === 1 ? 'storey' : 'storeys'}; on the other sheets ${G[0].id} is its lowest one. ${count} holes, about ${n0(lb)} lb of frame steel (S1).`),
    list([
      'Every side is drawn as the box lies before it is turned up: foot at the left. Turn the sheet a quarter to the left to see it as it stands. Measure along from the outer face of the castings at the foot, and up from the lower edge of the drawing.',
      'The grey strips are the four long rails. Lying, they were its top and bottom rails; standing, they are its corners. Never cut, notch or drill them. The posts of the tower (see the sheet on its frame) are welded to them inside.',
      'Marks and small test holes while it lies. Cut the holes only when the boxes stand, are welded to each other and the hoops are on: until then the whole walls are the brace. One storey after the other from below, and never two walls of a storey on one day.',
      'The ribs lie flat now and carry no weight. Every hole gets its full frame before the next one is begun.',
      whole.length ? `Nothing to cut in the ${whole.join(', ')}.` : null, `Walls that stay whole, at least one in every storey: ${stiff.join('; ')}.`,
      sole.length ? `No. ${sole.join(', ')} ${sole.length === 1 ? 'goes' : 'go'} through the old floor: plywood first, then the cross members, their ends welded to the frame.` : null,
    ].filter(Boolean) as Kid[]), ...blocks), foot: 'The heavy line is the cut, the thin one the clear hole inside the frame. Grey stays whole. Allowances as on C0; "bottom rail" there means the edge named here. Floors, ceilings and stair wells are built in new, nothing is cut for them.' };
}

/** The slab from above: where the boxes and the plates under their corners stand. */
export function slabPlan(c: PlanCtx): Kid[] {
  const S = (c.d as Extra).foundation, G = stacks(c); if (!S || !G.length) return []; const [x0, z0, x1, z1] = S.rect, s = fit(x1 - x0, z1 - z0, [5.2 * IN - 90, 4.6 * IN - 60]), k = pxPerM(s), g = new Draw((x1 - x0) * k + 90, (z1 - z0) * k + 60, k, 60 - x0 * k, 34 - z0 * k, -1), all = G.map(q => q[0]), R = (b: BoxPlan) => [b.x, b.z, b.x + (b.dir === 'x' ? b.l : b.w), b.z + (b.dir === 'x' ? b.w : b.l)] as const;
  g.r(x0, z0, x1, z1, 'cut white'); const low = c.core.boxes.filter(b => !b.storey && b.y < 1.2); for (const b of low) { const q = R(b); g.r(q[0], q[1], q[2], q[3], 'hid').t((q[0] + q[2]) / 2, (q[1] + q[3]) / 2, `${b.id}, lying`, { size: 9 }); }
  for (const b of all) { const q = R(b); g.r(q[0], q[1], q[2], q[3], 'main'); for (const [x, a] of [[q[0], 1], [q[2], -1]]) for (const [z, e] of [[q[1], 1], [q[3], -1]]) g.r(x, z, x + a * 0.3, z + e * 0.3, 'thin grey').r(x + a * 0.08, z + e * 0.08, x + a * 0.182, z + e * 0.182, 'solid'); g.t((q[0] + q[2]) / 2, (q[1] + q[3]) / 2, b.storey!.of, { size: 13, bold: true }); }
  for (const b of ((c.d as Extra).steel ?? []).filter(b => b.from[1] !== b.to[1] && Math.hypot(b.from[0] - b.to[0], b.from[2] - b.to[2]) > 0.3)) { const f = b.from[1] < b.to[1] ? b.from : b.to; g.r(f[0] - 0.15, f[2] - 0.15, f[0] + 0.15, f[2] + 0.15, 'thin grey').t(f[0], f[2] - 0.22, 'strut', { size: 8 }); }
  const X = [...new Set([x0, ...all.flatMap(b => [R(b)[0], R(b)[2]]), x1])].sort((a, b) => a - b), Z = [...new Set([z0, ...all.flatMap(b => [R(b)[1], R(b)[3]]), z1])].sort((a, b) => a - b); g.dimX(X, 22, { out: -1, size: 8 }).dimY(Z, 48, { out: -1, size: 8 }); g.north(g.X(x1) + 16, 40);
  return [head(`The slab from above, ${scaleText(s)}`), g.node('Slab with the boxes, their base plates and posts')];
}

/** Worked out by tools/tower-sums.py and told in docs/TOWER.md: what, load, what it holds. */
const SUMS: Record<string, [string, string, string][]> = { 'c5-40-20-tower': [
  ['Everything above the slab', '115,600 lb, with people 154,700', ''], ['Wind from north or south, 115 mph, open country, strength level', '34,200 lb; 1,070,000 lb ft at the foot', ''], ['Wind from east or west', '24,000 lb; 670,000 lb ft', ''], ['Tipping over, with the slab', '669,000 lb ft', '2,913,000 lb ft, 4.4 times'], ['Tipping over, without the slab', '642,000 lb ft', 'only 0.66 of it: the slab is needed'], ['Sliding', '20,500 lb', '68,800 lb'], ['Pressure on the ground', '440 lb per sq ft', '1,500'],
  ['Pull in one post, wind on a corner', '17,100 lb', '162,500 the steel, 95,300 its four bolts'], ['Weight on one post, with wind', '31,700 lb', '108,600 between two floors'], ['Whole walls of the first storey, as shear plates', '2,200 lb per ft', 'more than 4,100, welded all round'], ['Floor beam, 8 ft 10 long', '3,500 lb ft; sags 1/8 in', '23,600 lb ft; 5/16 in is allowed']] };
const TUBE = { post: ['HSS 4×4×1⁄4', 12.21], hoop: ['HSS 4×4×1⁄4', 12.21], 'floor beam': ['HSS 4×4×3⁄16', 9.42], strut: ['HSS 4 1⁄2×4 1⁄2×1⁄4', 13.91] } as const;

/** The frame that carries the tower: what stands where, the pieces, the sums and the order of building. */
export function towerSheet(c: PlanCtx, no: string): Sheet[] {
  const G = stacks(c), bars = (c.d as Extra).steel ?? []; if (!G.length || !bars.length) return []; const out = Math.min(...G.map(q => q[0].x)), kind = (b: Bar): keyof typeof TUBE => { const f = Math.hypot(b.from[0] - b.to[0], b.from[2] - b.to[2]), v = Math.abs(b.from[1] - b.to[1]); if (f < 0.05) return 'post'; if (v > 0.1) return 'strut'; const x = (b.from[0] + b.to[0]) / 2, z = (b.from[2] + b.to[2]) / 2; return G.some(q => { const a = q[0], w = a.dir === 'x' ? a.l : a.w, d = a.dir === 'x' ? a.w : a.l; return x > a.x && x < a.x + w && z > a.z && z < a.z + d; }) ? 'floor beam' : 'hoop'; };
  const rows = new Map<string, { k: keyof typeof TUBE; len: number; n: number }>(); let lbs = 0; for (const b of bars) { const k = kind(b), len = Math.hypot(...b.from.map((v, i) => v - b.to[i])), e = `${k} ${len.toFixed(2)}`; lbs += len / FT * TUBE[k][1]; const o = rows.get(e); if (o) o.n++; else rows.set(e, { k, len, n: 1 }); }
  const top = Math.max(...G.map(q => footOf(c, q) + L[q[0].storey!.size])), s = fit(9, top, [3.6 * IN - 40, 5.2 * IN - 40]), k = pxPerM(s), view = (name: string, h0: 0 | 2, flip: 1 | -1) => { const U = (p: V3) => p[h0] * flip, lo = Math.min(...bars.flatMap(b => [U(b.from), U(b.to)])), hi = Math.max(...bars.flatMap(b => [U(b.from), U(b.to)])), g = new Draw((hi - lo) * k + 60, top * k + 40, k, 44 - lo * k, top * k + 18);
    for (const q of G) { const a = q[0], w = h0 === 0 ? (a.dir === 'x' ? a.l : a.w) : a.dir === 'x' ? a.w : a.l, u = h0 === 0 ? a.x : a.z, y = footOf(c, q); g.r(Math.min(u * flip, (u + w) * flip), y, Math.max(u * flip, (u + w) * flip), y + L[a.storey!.size], 'thin'); } g.l(lo - 0.4, 0.05, hi + 0.4, 0.05, 'cut'); for (const b of bars) g.l(U(b.from), b.from[1], U(b.to), b.to[1], kind(b) === 'post' ? 'cut' : 'main'); g.dimY([0.05, ...new Set(G.find(q => q.length === Math.max(...G.map(o => o.length)))!.map(b => b.y + b.floor)), top], 30, { out: -1, size: 8 }); g.text((hi - lo) * k / 2 + 44, g.h - 6, name, { size: 9, bold: true }); return g.node(name); };
  const sums = SUMS[c.d.id]; return [{ no, title: 'The frame that carries the tower', scale: scaleText(s), body: flow(
    beside('1fr 1fr', view('Seen from the south', 0, 1), view('Seen from the west', 2, 1)),
    para('A box on end is weak: its corner posts lie flat, its ribs carry no weight. So a tube stands in every inner corner of every box and runs from the base plate to the top; a hoop ties the boxes together at every floor; and the slab is the ballast that keeps the wind from tipping it all.'),
    table(['Piece', 'Section', 'Length', 'Pieces', 'Weight, lb'], [...rows.values()].sort((p, q) => p.k.localeCompare(q.k) || q.len - p.len).map(r => [r.k, TUBE[r.k][0], two(r.len), String(r.n), n0(r.n * r.len / FT * TUBE[r.k][1])]), { num: [3, 4], foot: ['All', '', '', String(bars.length), n0(lbs)] }),
    para('Lengths are from floor to floor, as in the model. The posts are bought in full length and run through: no joint at a floor. This steel is not in the list on S1.'),
    ...(sums ? [head('Sums behind it'), table(['What', 'Load', 'Holds'], sums), para('Not looked at: earthquake, swaying in gusts, uneven settling, turning the boxes up with the crane.')] : [para('No sums are kept for this tower: the engineer sizes every piece.')]),
    head('In this order'), steps(['Pour the slab with the bolts cast in, set with a steel template of every base plate.', 'Lay each box on timbers. Weld the posts to its rails inside, and stiffen the corners it will be lifted by.', 'Turn it up on its closed end with two hooks and set it on its plates. The crane holds it until every bolt is tight. The crane firm works out the lift.', 'Tall boxes that stand side by side first, then the others. Weld rail to rail at every floor and in between. Keep each box braced until its neighbor is welded to it.', 'Hoops, then struts. Only now the holes, from below, each with its frame.', 'Floor beams, joists and boards, storey by storey, with the stair: they are the way up for the work above.', 'The lying boxes, the lookout and the roof last.', `Foam and boards only after the last weld, storey by storey. ${NOFIRE}`])),
    foot: 'A planning check, not a design. A tower of this height needs its own structural engineer, sprinklers, and an official who allows it.' }];
}
