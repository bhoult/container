// The one order of work. S3 prints it, and A11, F1, the C sheets and P7 take their words from here, so that no sheet can say something else.
import { ft, inch } from './base.ts';
import { sheet } from './numbers.ts';
import { slab } from './piers.ts';
import { frames } from './struct.ts';
import type { PlanCtx } from './types.ts';
import { RULE } from './warm.ts';

const FT = 0.3048, IN = 0.0254;
/** How high a box stands on its timbers while people work below it. */ export const CRIB = 3 * FT;
/** The first layer of foam under the roof sheet, measured below its lowest ribs: thin enough for a vent of 2 in between it and the ceiling joists. */ export const FIRST = 1 * IN;
/** The rule behind the order. */ export const NOFIRE = 'Once a box has foam, nothing is welded, ground or burnt in it, on it or under it.';
/** Foam that hangs open under the house: what the code wants (R316.5.4, R316.6). */ export const BARRIER = 'Foam over an open crawl space may not stay bare: cover it with something the code takes as an ignition barrier, such as 1/4 in plywood or sheet steel of 0.016 in, or buy a foam that was tested without one and show the office its report.';
export type Key = 'stand' | 'steel' | 'holes' | 'under' | 'crane' | 'wide' | 'close' | 'roof' | 'inside' | 'foam' | 'boards';
export interface Stage { key: Key; title: string; text: string }

/** All steps for this home, first to last. */
export function order(c: Pick<PlanCtx, 'd' | 'core'>): Stage[] {
  const all = [...frames(c).values()].flat(), low = Math.min(...c.core.boxes.map(b => b.y)), wide = all.some(f => f.wide), joint = c.core.boxes.some(b => b.faces.some(f => f.beside.some(o => c.core.boxes.some(k => k.id === o.id && k.y < low + 1)))), upper = c.core.boxes.some(b => b.y > low + 1 && !b.storey), pitched = ((c.d as unknown as { roofs?: { rect: number[]; y: number }[] }).roofs ?? []).length > 0, links = c.d.containers.some(k => k.link), flue = c.core.flues.length > 0, S = !!slab(c.d);
  const inside: Stage[] = [
    { key: 'inside', title: 'Pipes and cables inside', text: 'Plates, studs and ceiling joists first. Then vents and drains in the walls, water pipes, cables: across a box between the joists, along it on top of them. Tests, then the first inspections of both trades. Take a photo of every wall with a tape in it.' },
    { key: 'foam', title: 'Foam in walls and roof', text: 'Everything that lies in it is tested and seen by now. Nobody else is in the house while it is sprayed and for a day after.' },
    { key: 'boards', title: 'Boards', text: 'Drywall over the foam at once: bare foam burns, and nobody works beside it for long. Then floors, tiles, inside doors, cupboards.' }];
  if (S) return [
    { key: 'steel', title: 'Steel, lying down', text: 'Posts, stiffeners and marks go on while each box lies on timbers. The sheet "The frame that carries the tower" has the order for these boxes.' },
    { key: 'crane', title: 'Crane and the last weld', text: 'Turn the boxes up, bolt them to the slab, weld them to each other, add hoops and struts. Then cut the holes from below, each with its frame, and build the floors. Primer and paint.' },
    { key: 'close', title: 'Close the outside', text: `Roof, windows, flashings, sealant. ${NOFIRE} So look round once more: no lug, no bracket, no railing foot may be missing.` }, ...inside];
  return [
    { key: 'stand', title: 'On timbers', text: `On your own land, not in a workshop far away: after step 4 the box has foam and pipes under it and no longer goes on a truck. Set it on crossed 6 × 6 timbers under its four corners, ${ft(CRIB)} high, on firm level ground. Level it within 1/4 in both ways and check both diagonals of the floor: a twisted box gets twisted holes. Nobody goes under a box that hangs from a crane or rests on jacks.` },
    { key: 'steel', title: 'All welding and grinding', text: `Every frame, every stiffener, the feet for ${['terraces', pitched ? 'roofs' : '', 'stairs', flue ? 'the chimney' : ''].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1')}, the lugs for bars, braces${links ? ', glass links' : ''} and panels, the bolt holes for the plates and for the next box. How to do it stands on ${sheet(c, 'hand')}.${wide ? ' The sheet in the wide holes stays in: it keeps the box stiff on the crane.' : ''} Then primer and paint, inside of the cuts too.` },
    { key: 'holes', title: 'Small holes, drains below', text: 'Drill the holes for pipes and cables from the C sheets. Hang the drains under the floor with their fall, on straps from the lips of the cross members, ends capped inside the rails. Fill them with water, 10 ft high, for 15 minutes. The inspector sees them now.' },
    { key: 'under', title: 'Foam below', text: `Spray the underside: the bays full and ${inch(RULE.under * IN)} over the members, close round straps and pipes.${upper ? ' Upper boxes need it only along their outside walls.' : ''} On the same visit ${inch(FIRST)} under the roof sheet, measured below its ribs. ${NOFIRE} ${BARRIER}` },
    { key: 'crane', title: 'Crane day: bolts, no welds', text: `From its timbers straight onto its piers: the drains hang lower than the box, so it is never set down in between. Each lower corner casting is bolted to the plate on its pier.${joint ? ` The boxes are clamped together at their corners${wide ? ', and the frames of paired holes bolted to each other every 2 ft' : ''}.` : ''}${upper ? ' Upper boxes lock into the corners below with twist locks.' : ''} Level all of them within 1/8 in before the bolts are tight.` },
    ...(wide ? [{ key: 'wide' as const, title: 'Open the wide holes, cold', text: 'Now the sheet under the wide headers comes out, in strips of 3 to 4 ft from the middle to the posts. Cut it with a nibbler, shears or a saw, never with a disc or a torch: there is foam under this floor. File and paint the edge the same day and sweep up every chip, they rust.' }] : []),
    { key: 'close', title: 'Close the outside', text: `Couple the drains ${joint ? 'from box to box and ' : ''}to the sewer, test again, close the foam there by hand from cans.${joint ? ' Over the joint between two boxes goes a cap of bent sheet metal, screwed and bedded in butyl tape, on the walls a foam cord and sealant.' : ''}${links ? ' Glass links come after that.' : ''} Windows, doors, flashings. A skirt or mesh round the open space below, with openings for air.` },
    ...(pitched ? [{ key: 'roof' as const, title: 'Roofs of wood', text: 'Short walls, rafters, boards and roofing over the boxes, porch roofs. They stand on feet that were welded on in step 2.' }] : []),
    ...inside];
}
/** Number of a step in the list of this home, as the sheets quote it. */
export const at = (c: Pick<PlanCtx, 'd' | 'core'>, key: Key) => order(c).findIndex(s => s.key === key) + 1;
/** When the engineer wants a weld on site after all. */ export const WELD = 'If the engineer wants a weld after crane day all the same: 3 ft round that place stay free of foam, below and inside, until the steel is cold, and are filled by hand then.';
