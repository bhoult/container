// The inside walls in numbers: which stand in which box and where, their doors, and what hangs on walls and wants wood behind it. No drawing and no page, so that tools/plans.mts can check it over all homes.
import { BOARD } from './warm.ts';
import type { ModelInfo } from '../ui/plan.ts';
import { itemRoom } from '../ui/plan.ts';
import { cd, cw, type Design, type DItem, type Rect, type Side } from '../ui/summary.ts';
import { area } from './struct.ts';
import type { BoxPlan, Gap, Part, PlanCtx } from './types.ts';

const IN = 0.0254;
export { BOARD };
/** A door, a way through or a pane in an inside wall. */
export interface Leaf { tag: string; wall: Wall; g: Gap; /** the hole between the studs */ w: number; h: number; /** compass side of its hinges, or of the pocket it slides into */ hinge: Side; /** opens into this room, or hangs on its side */ into: string; from: string; /** widest door leaf to be bought for it, inches; 0 = none */ leaf: number; /** pocket: length of closed wall it slides into */ pocket: number }
export interface Wall { tag: string; p: Part; /** the rooms on its two sides: towards falling and growing z (a wall along x) or x */ rooms: [string, string]; leaves: Leaf[]; /** boxes it stands in */ boxes: string[]; rect: Rect }
/** Something heavy or pulled at, on a wall. `on` = the wall's tag, or the side of the box; a to b along it, heights over the finished floor. */
export interface Hang { what: string; need: string; on: string; box: string; side: Side; room: string; a: number; b: number; lo: number; hi: number }
/** A stove or fireplace and the walls nearer than a yard: how far, and what they are. */
export interface Hot { what: string; room: string; box: string; near: { side: Side; on: string; d: number }[] }

export const partRect = (p: Part): Rect => p.along === 'x' ? [p.a, p.q - p.t / 2, p.b, p.q + p.t / 2] : [p.q - p.t / 2, p.a, p.q + p.t / 2, p.b];
const meet = (a: Rect, b: Rect) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0.02 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.02, level = (b: { y: number }, y0: number) => Math.abs(b.y + 0.17 - y0) < 0.1;
/** The room at a point, `y` = height of the finished floor. */
export function roomAt(d: Design, y: number, x: number, z: number) { const id = new Set(d.containers.filter(k => level(k, y)).map(k => k.id)); return d.rooms.filter(r => id.has(r.c) && x > r.rect[0] - 0.01 && x < r.rect[2] + 0.01 && z > r.rect[1] - 0.01 && z < r.rect[3] + 0.01).sort((p, q) => +!!p.outdoor - +!!q.outdoor)[0]; }
/** Door leaves as they are sold, inches. */ const LEAVES = [36, 34, 32, 30, 28, 26, 24, 22, 20, 18];

const memo = new WeakMap<object, Wall[]>();
/** All inside walls, numbered storey by storey and box by box, from the end where the tape of the cutting sheets begins. */
export function walls(c: Pick<PlanCtx, 'd' | 'core'>): Wall[] {
  const had = memo.get(c.core); if (had) return had; const { d, core } = c, order = (p: Part) => { const b = core.boxes.find(k => k.id === p.c), i = d.containers.findIndex(k => k.id === p.c), k = d.containers[i]; return [p.y0, i, (b ?? k).dir === p.along ? 1 : 0, p.q, p.a]; };
  const all = [...core.parts ?? []].map(p => ({ p, o: order(p) })).sort((s, t) => { for (let i = 0; i < 5; i++) if (Math.abs(s.o[i] - t.o[i]) > 0.01) return s.o[i] - t.o[i]; return 0; }); let n = 0;
  const out = all.map(({ p }, i): Wall => {
    const X = p.along === 'x', rect = partRect(p), at = (u: number, e: number) => X ? roomAt(d, p.y0, u, p.q + e) : roomAt(d, p.y0, p.q + e, u), side = (u: number) => [at(u, -p.t / 2 - 0.15)?.name ?? 'outside', at(u, p.t / 2 + 0.15)?.name ?? 'outside'] as [string, string];
    const w: Wall = { tag: `W${i + 1}`, p, rect, leaves: [], rooms: side(p.gaps[0] ? (p.gaps[0].a + p.gaps[0].b) / 2 : (p.a + p.b) / 2), boxes: d.containers.filter(b => level(b, p.y0) && meet(rect, [b.x, b.z, b.x + cw(b), b.z + cd(b)])).map(b => b.id) };
    for (const g of [...p.gaps].sort((s, t) => s.a - t.a)) { const [lo, hi] = side((g.a + g.b) / 2), wide = g.b - g.a, into = g.swing > 0 ? hi : lo, slides = g.kind === 'pocket' || g.kind === 'barn', leaf = g.kind === 'door' || slides ? LEAVES.find(l => l + 2 <= wide / IN + 0.05) ?? 0 : 0;
      const ends = [p.a, p.b, ...p.gaps.filter(o => o !== g).flatMap(o => [o.a, o.b])], pocket = g.hinge === 'a' ? g.a - Math.max(...ends.filter(e => e <= g.a + 1e-6)) : Math.min(...ends.filter(e => e >= g.b - 1e-6)) - g.b; w.leaves.push({ tag: `D${++n}`, wall: w, g, w: wide, h: g.head - g.sill, hinge: X ? g.hinge === 'a' ? 'west' : 'east' : g.hinge === 'a' ? 'north' : 'south', into, from: into === hi ? lo : hi, leaf, pocket }); }
    return w; });
  memo.set(c.core, out); return out;
}
/** The walls that stand in one box or link. */
export const inBox = (c: Pick<PlanCtx, 'd' | 'core'>, id: string) => walls(c).filter(w => w.boxes.includes(id));

// What hangs on walls. Kinds by the names of the models; places and heights from the models themselves.
type Rule = [RegExp, string, string, ((m: ModelInfo, y: number) => [number, number])?];
const top = (m: ModelInfo, y: number): [number, number] => [y + m.max[1] - 0.2, y + m.max[1]], fix = (a: number, b: number) => (): [number, number] => [a * IN, b * IN], whole = (m: ModelInfo, y: number): [number, number] => [y + Math.max(0, m.min[1]), y + m.max[1]];
const RULES: Rule[] = [
  [/^k_wall/, 'Kitchen wall cupboards', '3/4 in plywood over the whole height', whole], [/^k_hood/, 'Cooker hood', '3/4 in plywood; keep the duct free', whole],
  [/^murphy/, 'Folding bed', '3/4 in plywood from the floor up; its frame is bolted through', whole], [/^bunk_built/, 'Bunks built in', '3/4 in plywood from the floor up', whole], [/^bunk_bed/, 'Bunk bed', '2×6 flat, for its screws', (m, y) => [y + m.max[1] - 0.5, y + m.max[1] - 0.35]],
  [/^toilet_wall/, 'Toilet with its cistern', '2×8 flat on both sides, for grab bars', fix(32, 39)], [/^composting/, 'Toilet', '2×8 flat on both sides, for grab bars', fix(32, 39)], [/^(shower_\d|shower_fittings|bath_\d|tub)/, 'Shower or tub', '2×8 flat all round it, for grab bars, screen and taps', fix(32, 39)], [/^(vanity|basin)/, 'Washbasin', '2×10 flat', fix(22, 32)],
  [/^tv_/, 'Television', '3/4 in plywood behind it', whole], [/^(shelf_wall|bath_plant_shelf|nightstand_wall|mirror_cabinet|drying_rack)/, 'Wall shelf or cabinet', '2×6 flat', top], [/^(desk_wall|dressing_table)/, 'Wall desk', '2×8 flat at the height of its top', fix(24, 31)], [/^table_foldown/, 'Folding table', '2×8 flat', top],
  [/^(coat_hooks|towel_rail|towel_hooks)/, 'Hooks and rails', '1×6', top], [/^mudroom/, 'Bench with coat hooks', '2×6 flat', fix(60, 66)], [/^(closet|wardrobe|bookshelf|pantry|k_tall|k_fridge|laundry_cabinet)/, 'Tall cupboards', '2×4 flat, against tipping', top], [/^mini_split/, 'Heat pump head', '3/4 in plywood behind it', whole], [/^battery/, 'House battery', '3/4 in plywood, cement board over it', whole], [/^(curtain|blind)/, 'Curtains and blinds', '1×6 over the window', (_, y) => [y - 0.05, y + 0.09]],
];
const HOT = /^(stove_|fireplace_|sauna_heater)/, SIDES: Side[] = ['north', 'south', 'west', 'east'];
interface Face { on: string; box: string; side: Side; /** the plane, and the stretch along it */ at: number; a: number; b: number }
/** Every finished wall face of a storey: `side` = where the wall is as one stands in the room. */
function faces(c: Pick<PlanCtx, 'd' | 'core'>, y0: number): Face[] {
  const out: Face[] = []; for (const w of walls(c)) if (Math.abs(w.p.y0 - y0) < 0.1) { const [x0, z0, x1, z1] = w.rect; if (w.p.along === 'x') out.push({ on: w.tag, box: w.boxes[0], side: 'south', at: z0, a: x0, b: x1 }, { on: w.tag, box: w.boxes[0], side: 'north', at: z1, a: x0, b: x1 }); else out.push({ on: w.tag, box: w.boxes[0], side: 'east', at: x0, a: z0, b: z1 }, { on: w.tag, box: w.boxes[0], side: 'west', at: x1, a: z0, b: z1 }); }
  for (const b of c.core.boxes) if (level(b, y0) && b.inner && !b.openAir) { const [x0, z0, x1, z1] = b.inner, o = (s: Side) => `${s} wall of ${b.id}`; out.push({ on: o('north'), box: b.id, side: 'north', at: z0, a: x0, b: x1 }, { on: o('south'), box: b.id, side: 'south', at: z1, a: x0, b: x1 }, { on: o('west'), box: b.id, side: 'west', at: x0, a: z0, b: z1 }, { on: o('east'), box: b.id, side: 'east', at: x1, a: z0, b: z1 }); }
  return out;
}
/** What an item covers in plan, and the way it faces. */
export function spot(it: DItem, m: ModelInfo): { r: Rect; back: Side } {
  const a = (it.r ?? 0) * Math.PI / 180, sx = it.s?.[0] ?? 1, sz = it.s?.[2] ?? 1, X: number[] = [], Z: number[] = []; for (const px of [m.min[0], m.max[0]]) for (const pz of [m.min[2], m.max[2]]) { X.push(it.p[0] + px * sx * Math.cos(a) + pz * sz * Math.sin(a)); Z.push(it.p[2] - px * sx * Math.sin(a) + pz * sz * Math.cos(a)); }
  const n = [-Math.sin(a), -Math.cos(a)]; return { r: [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)], back: Math.abs(n[0]) > Math.abs(n[1]) ? n[0] > 0 ? 'east' : 'west' : n[1] > 0 ? 'south' : 'north' };
}
const edge = (r: Rect, s: Side) => s === 'north' ? r[1] : s === 'south' ? r[3] : s === 'west' ? r[0] : r[2], run = (r: Rect, s: Side): [number, number] => s === 'north' || s === 'south' ? [r[0], r[2]] : [r[1], r[3]], away = (s: Side) => s === 'north' || s === 'west' ? 1 : -1;
/** How far a face lies from the edge of an item on that side; null when it is not across from it. */
const gapTo = (f: Face, r: Rect, s: Side): number | null => { if (f.side !== s) return null; const [a, b] = run(r, s), o = Math.min(b, f.b) - Math.max(a, f.a); return o < Math.min(0.1, (b - a) / 2) ? null : (edge(r, s) - f.at) * away(s); };
interface Placed { it: DItem; m: ModelInfo; r: Rect; back: Side; y0: number; room: string }
export function indoors(c: Pick<PlanCtx, 'd' | 'models'>): Placed[] { const D = c.d; return (D.items ?? []).flatMap(it => { const m = c.models[it.m], r = itemRoom(D, it); if (!m || !r || r.outdoor) return []; const b = D.containers.find(k => k.id === r.c)!; return [{ it, m, ...spot(it, m), y0: b.y + 0.17, room: r.name }]; }); }

export function hangs(c: Pick<PlanCtx, 'd' | 'core' | 'models'>): Hang[] {
  const out: Hang[] = []; for (const { it, m, r, back, y0, room } of indoors(c)) {
    const rule = RULES.find(q => q[0].test(it.m)); if (!rule) continue; const [, what, need, high] = rule, all = /all round|both sides/.test(need), F = faces(c, y0);
    for (const s of SIDES) { if (s !== back && !(all && s !== OPP[back])) continue; const f = F.map(f => ({ f, d: gapTo(f, r, s) })).filter(q => q.d !== null && q.d > -0.13 && q.d < 0.16).sort((p, q) => Math.abs(p.d!) - Math.abs(q.d!))[0]?.f; if (!f) continue;
      const [a, b] = run(r, s), [lo, hi] = high!(m, it.p[1]), h: Hang = { what, need, on: f.on, box: f.box, side: s, room, a: Math.max(f.a, a - (all ? 0.15 : 0)), b: Math.min(f.b, b + (all ? 0.15 : 0)), lo: Math.max(0, lo), hi };
      const same = out.find(o => o.what === what && o.on === h.on && o.side === s && Math.abs(o.lo - h.lo) < 0.25 && Math.abs(o.hi - h.hi) < 0.25 && o.a < h.b + 0.45 && o.b > h.a - 0.45); if (same) { same.a = Math.min(same.a, h.a); same.b = Math.max(same.b, h.b); same.lo = Math.min(same.lo, h.lo); same.hi = Math.max(same.hi, h.hi); } else out.push(h); }
  } return out.sort((p, q) => p.room.localeCompare(q.room) || p.on.localeCompare(q.on) || p.a - q.a);
}
const OPP: Record<Side, Side> = { north: 'south', south: 'north', east: 'west', west: 'east' };
/** Without a maker's own figure a stove stands 36 in from anything that burns. */ export const CLEAR_HOT = 36 * IN;
export function hots(c: Pick<PlanCtx, 'd' | 'core' | 'models'>): Hot[] {
  return indoors(c).filter(p => HOT.test(p.it.m)).map(({ it, r, y0, room }) => { const F = faces(c, y0), near = SIDES.flatMap(s => { const f = F.map(f => ({ f, d: gapTo(f, r, s) })).filter(q => q.d !== null && q.d > -0.13 && q.d < CLEAR_HOT).sort((p, q) => p.d! - q.d!)[0]; return f ? [{ side: s, on: f.f.on, d: Math.max(0, f.d!) }] : []; }); return { what: it.m.startsWith('sauna') ? 'Sauna heater' : it.m.startsWith('stove') ? 'Wood stove' : it.m.includes('linear') ? 'Gas fireplace' : 'Fireplace', room, near, box: c.core.boxes.find(b => level(b, y0) && meet(area(b), r))?.id ?? '' }; });
}

/** From the world to a box lying along its sheet, as on the cutting sheets' floor: u from the west (or north) end, v from the south (or west) side. */
export const lay = (b: Pick<BoxPlan, 'x' | 'z' | 'l' | 'w' | 'dir'>, r: Rect): Rect => b.dir === 'x' ? [r[0] - b.x, b.z + b.w - r[3], r[2] - b.x, b.z + b.w - r[1]] : [r[1] - b.z, r[0] - b.x, r[3] - b.z, r[2] - b.x];
