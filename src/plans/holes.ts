// Small holes for pipes and cables, put on the faces of the boxes. Apart from struct.ts, because the estimate reads that one and needs neither pipes nor wires.
import { wireHoles } from './electrical.ts';
import { airHoles } from './flue.ts';
import { pipeHoles } from './plumbing.ts';
import { ORDER, where } from './struct.ts';
import type { BoxPlan, Hole, PlanCtx } from './types.ts';

const memo = new WeakMap<PlanCtx, Hole[]>(); const all = (c: PlanCtx) => { let l = memo.get(c); if (!l) { l = [...pipeHoles(c), ...wireHoles(c)]; l.push(...airHoles(c, l)); memo.set(c, l); } return l; };
/** Holes that pipes, cables and fires ask for, on their faces. Numbered a, b, c on the box's sheet. */
export function pierced(c: PlanCtx, b: BoxPlan) { return all(c).filter(q => q.c === b.id && !(b.storey && (q.face === 'floor' || q.face === 'roof')) /* floors of a box on end are built in new */).map((q: Hole) => { const [u, v] = where(b, q.face, q.x, q.y ?? b.y, q.z); return { ...q, u, v }; }).sort((p, q) => ORDER.indexOf(p.face) - ORDER.indexOf(q.face) || p.u - q.u).map((q, i) => ({ ...q, tag: String.fromCharCode(97 + i % 26) + (i > 25 ? String(Math.floor(i / 26)) : '') })); }
export type Pierced = ReturnType<typeof pierced>[number];
