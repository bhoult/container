// The steel to buy, what it was sized for, the order of work, tools and safety.
import { h, type Kid } from '../ui/dom.ts';
import { beside, flow, ft, head, inch, list, mm, para, steps, table } from './base.ts';
import { bearing } from './bearing.ts';
import { area, cutLen, faceName, FRAME, frames, HEADERS, lineLoad, LOAD, perches, SAG, standing, steelList, WIDE, type Frame, type Piece } from './struct.ts';
import { roofs } from './roof.ts';
import { hasSheet, sheet, type Key } from './numbers.ts';
import { NOFIRE, order, WELD } from './order.ts';
import { flue } from './flue.ts';
import { stair } from './stair.ts';
import { wood } from './timber.ts';
import { towerSheet } from './upright.ts';
import type { PlanCtx, Sheet } from './types.ts';

const n0 = (v: number) => Math.round(v).toLocaleString('en-US'), FT = 0.3048;
/** Pieces of the same section and length together, with the holes they are for. */
export function cutList(pieces: Piece[]) { const out: { len: number; n: number; role: string; at: string[] }[] = []; for (const p of pieces) { const e = out.find(q => q.role === p.role && Math.abs(q.len - p.len) < 0.0008); if (e) { e.n += p.n; if (!e.at.includes(p.at)) e.at.push(p.at); } else out.push({ len: p.len, n: p.n, role: p.role, at: [p.at] }); } return out.sort((a, b) => b.len - a.len); }

function buy(c: PlanCtx): Sheet {
  const l = steelList(c), cut = cutLen([...frames(c).values()].flat()), rows = l.rows.map(r => [r.sec.name, `${r.sec.d} × ${r.sec.b} in, wall ${r.sec.t} in`, String(r.count), `${n0(r.len / FT)} ft`, r.sec.lb.toFixed(2), n0(r.lb), `${r.sticks.n} of ${r.sticks.stock} ft`]);
  return { no: 'S1', title: 'Steel to buy and to cut to length', body: flow(
    table(['Section', 'Rectangular tube, ASTM A500 grade C', 'Pieces', 'Together', 'lb per ft', 'Weight, lb', 'Sticks to buy'], rows, { num: [2, 3, 4, 5, 6], foot: ['All', '', String(l.count), `${n0(l.len / FT)} ft`, '', n0(l.lb), ''] }),
    para(`To cut in walls, roofs and floors: ${n0(cut / FT)} ft in all. Sticks are counted with 1/8 in lost at every saw cut and the longest pieces first. Buy one more of the first section for mistakes. Also: 1/8 in flat bar 2 in wide to close the ribs at the frames, zinc-rich primer, paint of the box's color, polyurethane sealant, backer rod.`),
    ...l.rows.flatMap(r => [head(`${r.sec.name}, ${r.count} ${r.count === 1 ? 'piece' : 'pieces'}`), table(['Length', 'mm', 'Pieces', 'As', 'For hole'], cutList(r.pieces).map(p => [ft(p.len), mm(p.len), String(p.n), p.role, p.at.join(', ')]), { num: [1, 2] })])),
    foot: 'A-3 means box A, hole 3 on its sheet. Cut the steel only when the box has been measured: a post must stand hard between rail and header.' };
}

function loads(c: PlanCtx): Sheet {
  const all = [...frames(c).values()].flat(), over = all.filter(f => f.header && (f.span > WIDE || !f.flat) && !f.cut.inDoors && f.cut.kind !== 'flue').sort((a, b) => b.span - a.span), perch = perches(c), boxes = c.core.boxes, flat = Math.max(0, ...all.filter(f => f.header && f.flat && !f.cut.inDoors && f.cut.kind !== 'flue').map(f => f.span)), seen = new Map<string, Frame[]>(); for (const f of over) { const k = [f.header!.name, f.flat, f.span.toFixed(2), Math.round(f.w)].join(); seen.set(k, [...seen.get(k) ?? [], f]); }
  const hard = all.filter(f => f.use > 1), hang = perch.filter(p => !p.held && !p.under), on = perch.filter(p => p.piece);
  return { no: 'S2', title: 'What the steel was sized for', body: flow(
    beside('1fr 1fr', h2('Loads taken', table(['Load', 'lb per sq ft'], [['Snow on the roof, or people working there', String(LOAD.snow)], ['Roof itself, insulation, ceiling, solar panels', String(LOAD.roof)], ['Terrace on a roof: people and furniture', String(LOAD.patio)], ['Its boards and joists', String(LOAD.deck)], ['People and furniture in the rooms', String(LOAD.room)], ['Floor itself with its finish, thin walls', String(LOAD.floor)]], { num: [1] }), para(`Roofs of wood come down on the lines of ${hasSheet(c, 'wood') ? sheet(c, 'wood') : 'their posts'}, terraces and the box's own roof on the two long walls. Every storey above adds half its floor, 4 ft, and ${LOAD.wall} lb per foot of wall; on an end wall 2 ft.`.replace('Roofs of wood come down on the lines of their posts, terraces', 'Terraces'))),
      h2('How a header was chosen', list([`The whole load lies on it, from post to post. The wall sheet above it, which helps, is not counted.`, `Stress stays under 30,000 lb per sq in (0.6 of 50,000), sag under 1/${SAG} of the span.`, `The frame tube itself, lying flat, is taken wherever that is enough${flat ? `, here up to ${ft(flat, 1)}` : ''}. The others get tube on edge: ${HEADERS.map(s => s.name.replace('HSS ', '')).join(', ')} in.`, `Posts are ${FRAME.name}: they carry over 10,000 lb at this height, more than any here brings.`, 'Wind, earthquake, uplift and welds are not in it. The engineer adds them, with the snow and wind of your county.']))),
    ...boxes.some(b => b.storey) ? [] : [head('What comes down on each wall'), table(['Box', 'South', 'East', 'North', 'West'], boxes.map(b => { const [x0, z0, x1, z1] = area(b); return [b.id, ...(['south', 'east', 'north', 'west'] as const).map(s => n0(lineLoad(c.d, c.core, b, s, ...(s === 'north' || s === 'south' ? [x0, x1] : [z0, z1]) as [number, number])))]; }), { num: [1, 2, 3, 4], cls: 'walls2' }), para('lb per foot on the top rail with snow and people, on the average over the wall. A header is sized for what lies right above it, which can be more: the table below has that.')],
    head('Headers and trimmers'), table(['Holes', 'Where', 'Span', 'Load, lb per ft', 'Bending, lb ft', 'Sag', 'Section', 'Used', 'Each end, lb'], [...seen.values()].map(l => { const f = l[0]; return [l.map(q => q.tag).join(', '), [...new Set(l.map(q => faceName(q.face.face).replace(' wall', '')))].join(', '), ft(f.span, 2), n0(f.w), n0(f.M), inch(f.sag), `${f.header!.name}${f.flat ? ', flat' : ''}`, `${Math.round(f.use * 100)} %`, n0(f.R)]; }), { num: [2, 3, 4, 5, 7, 8] }),
    hard.length ? para(`Too much for the sections here: ${hard.map(f => f.tag).join(', ')}. The engineer has to find a stronger way, for example a post in the middle.`) : null,
    on.length || hang.length ? h2('Where an upper box does not stand on corners', list([...on.map(p => `Box ${p.box.id}, corner over the ${faceName(p.face!).toLowerCase()} of box ${p.under!.id}, ${ft(p.u!)} from its left end: about ${n0(p.P)} lb. Weld a post ${p.piece!.sec.name}, ${ft(p.piece!.len)} long, between the rails of box ${p.under!.id} on the inside of the wall, and put a pier under it.`), ...[...new Set(hang.map(p => p.box.id))].map(id => `Box ${id} reaches out beyond what stands under it. Its side walls work as beams there. The engineer decides on extra steel along its rails, and no hole near that end may grow.`)])) : null,
    head('Wall that is left to stand against wind'), table(['Box', 'South', 'East', 'North', 'West'], boxes.map(b => { const w = standing(b), t = (s: string): Kid => { const e = w.find(q => q.face === s)!; return e.doors ? 'cargo doors' : `${ft(e.left, 1)}, ${Math.round(e.share * 100)} %`; }; return [b.id, t('south'), t('east'), t('north'), t('west')]; })),
    para('The ribbed walls hold a box square. Where less than about a third of a long wall is left, ask the engineer about stiff corners at the frame or a brace.')),
    foot: 'Starting sizes for the talk with the engineer, by simple sums anybody can follow. They are not a structural design. Sums: beam on two supports, a load spread evenly. Steel: ASTM A500 grade C, 50,000 lb per sq in, 0.93 of the wall counted, as the AISC manual does. Loads: rooms 40 lb as in table R301.5 of the house code (IRC), terrace 1.5 times that as in table 1607.1 of the building code (IBC). Snow: 30 lb is a middling value; your county has its own.' };
}
const h2 = (t: string, ...kids: Kid[]) => h('div', null, head(t), ...kids);

function work(c: PlanCtx): Sheet {
  const O = order(c);
  return { no: 'S3', title: 'Order of work', body: flow(
    para('One order for all trades. The sheets about insulation, footings, cutting and plumbing send you here.'), steps(O.map(o => [h('b', null, `${o.title}. `), o.text])),
    c.core.boxes.some(b => b.storey) ? null : beside('1fr 1fr', h2('Why the welding comes first', list([NOFIRE, 'Sprayed foam gives off thick poisonous smoke when it burns, and it can glow for hours behind a sheet before anybody sees it. That is why the boxes are bolted on crane day and why the wide holes are opened with a nibbler.', WELD])),
      h2('Why the drains hang early', list(['A pipe strapped to a cross member that already lies in foam cannot be tested, seen or moved. So drains and straps come first and the foam goes round them.', `A box with drains below it may only be set down on its piers, or on timbers higher than its lowest pipe.`, 'The inspector has to see drains before they are covered. Ask for that visit when you ask for the permit.'])))),
    foot: `How to cut and weld, tools and safety: ${sheet(c, 'hand')}.` };
}
function hand(c: PlanCtx): Sheet {
  const all = [...frames(c).values()].flat(), wide = all.some(f => f.wide), roof = all.some(f => f.face.face === 'roof'), S = c.core.boxes.some(b => b.storey);
  return { no: sheet(c, 'hand'), title: 'How to cut and weld, tools, safety', body: flow(
    head('For every box, while it stands on its timbers'), steps([
      'Take out the plywood along the walls you cut, or cover it with wet fire blankets. Move everything that burns 35 ft away. There must be no foam anywhere in the box.',
      'Mark every hole from the C sheets: along from the left end, up from the rail. Check the chain of sizes and both diagonals. Mark the clear hole too, so that a second person can check it from inside.',
      'Cut all frame tube to length, grind the paint off 1 in around every weld line, and prime what will be hidden.',
      'Drill a 1/4 in hole in each corner of the cut. Outside, check them against the marks, then cut from hole to hole.',
      'Up to about 4 ft wide: cut the hole, fit the frame the same day. Cut the bottom first, the sides next, the top last. Long lines in runs of about 12 in, jumping from one side of the hole to the other, so that no place gets hot and the sheet does not warp. Leave three tabs of 1 in and cut them when somebody holds the piece.',
      ...(wide ? [`Wider holes, steel first: a) cut two slots for the posts, 2 1/8 in wide, just inside the heavy line of the drawing, stand the posts on the bottom rail, weld them to the rail and to the sheet beside them. b) Cut the slot for the header from post to post, 1/8 in higher than the header is deep, push the header in on top of the posts, weld it to them and to the sheet above. c) Leave the wall below it in place, whole: it stiffens the box on the crane.${S ? '' : ' It is opened after crane day, without a flame or a disc, see the order of work.'}`] : []),
      'Weld in short runs, 1 in long, 6 in apart, each far from the one before. Go round again until the outside is closed. Let the sheet cool to the touch between rounds. Inside, 1 in every 6 in is enough.',
      'Close the ribs that end at the frame with flat bar. Grind, brush, wipe with solvent. Prime the same day, before the evening dew. Paint inside of the cut too.',
      ...(roof ? ['Holes in the roof last, on a dry day, with the cover or the flashing at hand. Frame in from below, a rim at least 4 in high above the roof ribs.'] : []),
      'Seal outside with polyurethane: under the flashings and at every weld that is not closed. Foam sticks only to clean primed steel.',
    ]),
    beside('1fr 1fr', h('div', null, head('Tools'), list([
      'Two 4 1/2 in or 6 in grinders with 1/16 in (1.6 mm) cutting discs for steel, flap discs, wire cup. Buy discs by the box of 25.', 'A plasma cutter is quicker and warps less, but it needs a compressor and 230 volts and throws sparks far inside.', ...(wide && !S ? ['For the wide holes after crane day: a nibbler or double-cut shears for steel of 14 gauge, with spare punches, and a file.'] : []), 'MIG welder of 140 amps or more with 0.030 in wire; stick 6011 or 7018 for the tube to the rails. The welder should have done tube on thin sheet before.', 'Tape of 40 ft, 4 ft level, laser line, framing square, chalk and masking tape, center punch, step drill.', 'Clamps, two props of 10 ft, a chain hoist or two strong people: the heaviest piece is about ' + n0(Math.max(...all.flatMap(f => f.pieces).map(p => p.len / FT * p.sec.lb), 0)) + ' lb.'])),
    h('div', null, head('Safety'), list([
      'Never cut alone. Face shield over glasses, ear plugs, leather gloves, boots, cotton or leather clothes.', 'Old paint of boxes can hold lead and chromate. Test it with a lead kit before the first cut. Whatever it says, wear a half mask with P100 and organic vapor cartridges when you grind, cut or weld on it, work with all doors open and a fan blowing out, and change clothes before you eat.', 'The plywood is treated against insects: the plate on the door names the product. Do not sand or burn it. Seal it with epoxy or take it out.', 'Fire: a charged hose or two extinguishers, one person who only watches, and that person stays at least half an hour after the last spark. Look at the other side of the sheet.', 'A cut wall can spring when the last tab goes, and a piece 3 by 7 ft weighs 60 lb. Prop it, stand beside it, never under it.', 'The roof of a box is 9 1/2 ft above its floor, more on timbers: a scaffold beside the box, a rail or a harness on top. Never cut a box that hangs on a crane or stands on a truck.', 'Lift boxes only at all four top corners with a spreader or slings the crane firm has worked out. Tell the firm that long walls have been cut. Nobody inside or under it.'])))),
    foot: 'The order of work for the whole home stands on S3.' };
}
/** All S sheets. Their numbers come from numbers.ts, and tools/plans.mts checks that they agree. */
export function steel(c: PlanCtx): Sheet[] { if (!c.core.boxes.length) return []; const no = (k: Key) => sheet(c, k), S = c.core.boxes.some(b => b.storey); return [buy(c), loads(c), work(c), hand(c), ...roofs(c), ...S ? towerSheet(c, no('tower')) : [], ...hasSheet(c, 'wood') ? wood(c, no('wood')) : [], ...hasSheet(c, 'stair') ? stair(c, no('stair')) : [], ...hasSheet(c, 'flue') ? flue(c, no('flue')) : []]; }
