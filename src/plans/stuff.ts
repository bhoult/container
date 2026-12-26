// Materials for the inside by quantity: the areas are the estimate's own counts (src/ui/cost.ts), so list and money agree; pieces follow from them.
import { h } from '../ui/dom.ts';
import { estimate, type Counts } from '../ui/cost.ts';
import { vast, INSET } from '../ui/summary.ts';
import { flow, ft, FT, head, inch, list, para, table } from './base.ts';
import { units } from './glass.ts';
import { BOARD, walls } from './inner.ts';
import { MEMBER, room, RULE as z } from './warm.ts';
import { TILE_UP } from './layers.ts';
import { slides } from './slide.ts';
import type { PlanCtx, Sheet } from './types.ts';

const F2 = 1 / FT / FT, IN = 0.0254, STEP = 16 * IN, HIGH = 2.5; // the estimate counts walls 2.5 m high
export const NAME: Record<string, string> = { plaster: 'Paint', osb: 'OSB board, clear finish', corrugated: 'Corrugated steel', plywood_birch: 'Birch plywood', pine_boards: 'Pine boards', shiplap: 'Shiplap boards', cedar_clad: 'Cedar boards', oak_light: 'Oak boards', walnut: 'Walnut boards', wood_black: 'Black stained boards', tile_subway: 'Subway tile', tile_zellige: 'Handmade tile', tile_large: 'Large tile', brick_white: 'White brick slips', stone_stack: 'Stacked stone', marble_white: 'White marble', corten: 'Rusted steel sheet', steel_black: 'Black steel sheet', copper: 'Copper sheet', floor_oak: 'Vinyl plank that looks like oak, 3/16 in, glued', floor_walnut: 'Vinyl plank that looks like walnut, 3/16 in, glued', floor_cork: 'Cork tile, 3/16 in, glued', floor_concrete: 'Thin cement coating, 1/8 in', floor_slate: 'Slate tile', floor_hex: 'Hexagon tile', floor_terrazzo: 'Terrazzo tile', wood_deck: 'Deck boards' };
const TILE = /^(tile|floor_hex|floor_slate|floor_terrazzo|stone|brick|marble)/;
/** What to buy. All areas in ft², lengths in ft. `parts` is the area of one side of the inside walls. */
export function needs(k: Counts, o: { casing: number; doors: number }) {
  const f = (m2: number) => m2 * F2, on = (w: string, t: (s: string, wet: boolean) => boolean) => k.finish.filter(q => q.on === w && t(q.set, q.wet)).reduce((s, q) => s + q.m2, 0), run = k.lined / HIGH, inner = k.parts / HIGH, wetTile = on('wall', (s, wet) => wet && TILE.test(s)), covered = on('wall', s => s !== 'plaster'), boarded = on('ceiling', s => s !== 'plaster');
  const all = k.lined + 2 * k.parts, paint = Math.max(0, all - covered) + Math.max(0, k.lids - boarded), pcs = (l: number) => Math.ceil(l / STEP * 1.15); // corners, sides of holes, waste
  return {
    foam: Math.round(f(k.goods.foam)), board: Math.ceil(f(k.goods.clad) * 1.1), studs: pcs(run), studsIn: Math.ceil(inner / STEP * 1.15) + 2 * o.doors, plates: Math.ceil(run * 2 / FT * 1.1), platesIn: Math.ceil(inner * 2 / FT * 1.1), joists: pcs(k.lids / (2.438 - 2 * INSET)),
    drywall: Math.ceil(f(Math.max(0, all - wetTile) + k.lids) * 1.1 / 32), backer: Math.ceil(f(wetTile) * 1.1 / 15), paint: Math.round(f(paint)), primer: Math.ceil(f(paint) / 300), coats: Math.ceil(f(paint) * 2 / 375), base: Math.ceil((run + 2 * inner) / FT * 1.1), casing: Math.ceil(o.casing / FT * 1.1),
  };
}
const n0 = (v: number) => Math.round(v).toLocaleString('en-US'), sq = (m2: number) => `${n0(m2 * F2)} ft²`;
export function stuff(c: PlanCtx, from: number): Sheet[] {
  if (!c.core.boxes.length) return []; const k = estimate(c.d).counts, W = walls(c), leaves = W.flatMap(w => w.leaves), U = units(c), round = (w: number, hh: number, door: boolean) => door ? 2 * hh + w : 2 * (w + hh), casing = leaves.reduce((s, l) => s + 2 * round(l.w, l.h, true), 0) + U.reduce((s, u) => s + round(u.w, u.h, u.sill < 0.05), 0), q = needs(k, { casing, doors: leaves.length }), m = room(), drawn = W.reduce((s, w) => s + Math.max(0, (w.p.b - w.p.a) * (w.p.y1 - w.p.y0) - w.p.gaps.reduce((t, g) => t + (g.b - g.a) * (g.head - g.sill), 0)), 0);
  type Laid = { floor?: { set?: string } }; const tiled = c.d.rooms.filter(r => !r.outdoor && TILE.test((r as Laid).floor?.set ?? (c.d.palette as Laid).floor?.set ?? '')).map(r => r.name), G = slides(c), waste = (set: string) => TILE.test(set) ? 1.15 : 1.1, fin = k.finish.filter(f => f.set !== 'plaster').sort((a, b) => ['floor', 'wall', 'ceiling'].indexOf(a.on) - ['floor', 'wall', 'ceiling'].indexOf(b.on) || b.m2 - a.m2);
  return [{ no: `A${from}`, title: 'Materials for the inside', body: flow(
    para(h('b', null, 'Counted from the areas in the estimate, '), 'so this list and the money agree. Windows, doors and frames to order stand on the sheets before this one', vast(c.d) ? '.' : ', steel on the C and S sheets.'),
    table(['What', 'For', 'Area counted', 'To buy, with waste'], [
      ['Closed-cell spray foam', `walls full, ${n0(k.goods.walls * F2)} board feet; floor ${inch(MEMBER + z.under * IN)}, ${n0(k.goods.floor * F2)}; roof ${inch(z.foam * IN)}, ${n0(k.goods.roof * F2)}`, `${n0(k.goods.foam * F2)} ft² × 1 in`, `${n0(q.foam)} board feet, sprayed by a firm`],
      ...(k.goods.clad > 0.5 ? [['Mineral wool board, stiff', `outside behind the cladding, ${inch(z.out * IN)}`, sq(k.goods.clad), `${n0(q.board)} ft², and screws ${inch(z.out * IN)} longer`]] : []),
      ['2×2 studs, 8 ft', 'on the outside walls, 16 in apart', sq(k.lined), `${n0(q.studs)}, and ${n0(q.plates)} ft of 2×2 for plates`],
      ['2×3 studs, 8 ft', 'inside walls, 16 in apart', sq(k.parts), k.parts ? `${n0(q.studsIn)}, and ${n0(q.platesIn)} ft of 2×3 for plates` : 'none'],
      ['2×4 joists, 8 ft', 'ceilings, 16 in apart', sq(k.lids), n0(q.joists)],
      ['Drywall, 1/2 in, 4 × 8 ft', 'walls, both sides of inside walls, ceilings', sq(k.lined + 2 * k.parts + k.lids), `${n0(q.drywall)} sheets`],
      ['Tile backer board, 3 × 5 ft', 'walls with tile in bathrooms', sq(k.finish.filter(f => f.on === 'wall' && f.wet && TILE.test(f.set)).reduce((s, f) => s + f.m2, 0)), q.backer ? `${n0(q.backer)} boards, and a waterproof coat over them` : 'none'],
      ['Primer and paint', 'what no board or tile covers', `${n0(q.paint)} ft²`, `${q.primer} gal primer, ${q.coats} gal paint for two coats`],
      ['Base boards', 'along all walls', '', `${n0(q.base)} ft`], ['Casing', 'round windows and doors, both sides of inside doors', '', `${n0(q.casing)} ft`],
      ['Inside doors', `on hinges${G.length ? '; sliding in inside walls; sliding between two boxes' : '; sliding'}`, '', `${k.swing}; ${k.glide - G.length}${G.length ? `; ${G.length} (${G.map(g => g.u.tags[0]).join(', ')})` : ''}`],
    ].map(r => [h('b', null, r[0]), ...r.slice(1)]), { cls: 'stuff' }),
    head('Finishes, by room surface'),
    table(['Finish', 'On', 'Area counted', 'To buy, with waste'], fin.map(f => [h('b', null, NAME[f.set] ?? f.set.replace(/_/g, ' ')), `${f.on}${f.wet ? ', bathroom' : ''}`, sq(f.m2), `${n0(f.m2 * F2 * waste(f.set))} ft²`]), { cls: 'fins' }),
    list([
`Foam in the walls is counted at ${inch(m.mean, 8)}, the average over ribs and grooves of a long wall. A board foot is one square foot, 1 in thick. All of it is for climate zone 3; sheet A${from - 2} says what the others take, and the estimate counts that for a colder region.`,
      tiled.length ? `Floors: the heights of these sheets leave 3/16 in for the finish. ${tiled.join(', ')} ${tiled.length === 1 ? 'has' : 'have'} tile, with mat and glue 9/16 in, and ${tiled.length === 1 ? 'lies' : 'lie'} ${inch(TILE_UP)} higher: a metal strip in each doorway, and that much off the foot of the door. The hole of ${inch(2.1)} still takes an 80 in door with its frame when the frame stands beside the tile, not on it.` : 'Floors: the heights of these sheets leave 3/16 in for the finish, and all of these fit.',
      ...fin.some(f => /^floor_(oak|walnut)$/.test(f.set)) ? ['Real wood instead of vinyl plank: thin planks of 5/16 in, glued, lift the floor by 1/8 in and still fit under the doors. Planks of 3/4 in do not. Count about $5 a square foot more.'] : [],
      `The rooms are ${ft(2.506)} high. Two sheets of drywall lying on top of each other leave ${inch(2.506 - 8 * FT, 8)} at the floor, which the base board hides.`,
      `The estimate counts inside walls by their design length, up to the outside of the boxes: ${sq(k.parts)}. The walls on the sheets before measure ${sq(drawn)}.`,
      `Foam must stay behind ${inch(BOARD)} of drywall: boards are laid over it, and behind tile on an outside wall goes a backer board that is listed to cover foam, or drywall under the backer.`,
    ])), foot: 'Quantities for asking prices, not for the last order: measure the finished frames first.' }];
}
