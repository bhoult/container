// Doors that slide between two boxes. The model draws them as pocket doors, but there is no wall to slide into: two steel sheets with foam on them. So the leaf hangs on a rail before the lining, on the side and in the direction where the wall is free.
import { units, type Unit } from './glass.ts';
import { indoors, walls } from './inner.ts';
import type { Rect, Side } from '../ui/summary.ts';
import type { PlanCtx } from './types.ts';

/** How far leaf and rail stand into the room, metres. */ export const PROUD = 2.25 * 0.0254;
export interface Slide { u: Unit; /** it hangs in this room and opens this way */ room: string; to: Side; /** what stands or hangs on that stretch of wall now: base cupboards may stay, a little further out */ clear: string[]; behind: boolean; /** no side is free: the wall there comes forward for a pocket */ boxed: boolean }
/** Things that neither move nor leave a gap behind them. */ const STUCK = /^(k_(fridge|tall|oven|hood|wall|compact|sink)|k_base_oven|toilet|composting|shower|bath_\d|tub|vanity|basin|stair|bunk|murphy|closet|wardrobe|water_heater|fireplace|stove|laundry|washer|stack)/, BASE = /^k_base/;
const WORD: [RegExp, string][] = [[BASE, 'base cupboards'], [/^mudroom/, 'the bench with its hooks'], [/^pantry|shelf/, 'the shelves'], [/^towel/, 'the towel hooks'], [/^mirror/, 'the mirror'], [/^art/, 'the picture']];
const memo = new WeakMap<PlanCtx['core'], Slide[]>();
export function slides(c: Pick<PlanCtx, 'd' | 'core' | 'models' | 'ground'>): Slide[] {
  const had = memo.get(c.core); if (had) return had; const U = units(c), I = indoors(c), out = U.filter(u => u.opens === 'door' && u.from === 'steel' && u.to && /pocket|barn/.test(c.d.openings?.[u.op]?.style ?? '')).map((u): Slide => {
    const X = u.side === 'north' || u.side === 'south', w = u.b - u.a, B = c.core.boxes.filter(b => b.inner && u.tags.some(t => t.startsWith(`${b.id}-`))), L: { room: string; to: Side; hard: number; items: string[] }[] = [];
    for (const b of B) { const n = b.inner!, faces = X ? [n[1], n[3]] : [n[0], n[2]], at = Math.abs(faces[0] - u.at) < Math.abs(faces[1] - u.at) ? faces[0] : faces[1], e = at === faces[0] ? 1 : -1, ends = X ? [n[0], n[2]] : [n[1], n[3]];
      for (const [p, q, to] of [[u.a - w - 0.05, u.a, X ? 'west' : 'north'], [u.b, u.b + w + 0.05, X ? 'east' : 'south']] as [number, number, Side][]) {
        const d0 = Math.min(at, at + e * 0.09), d1 = Math.max(at, at + e * 0.09), zone: Rect = X ? [p, d0, q, d1] : [d0, p, d1, q], hit = (r: Rect, s = 0.01) => Math.min(r[2], zone[2]) - Math.max(r[0], zone[0]) > s && Math.min(r[3], zone[3]) - Math.max(r[1], zone[1]) > s, room = c.d.rooms.find(r => { const m = (u.a + u.b) / 2, [x, z] = X ? [m, at + e * 0.4] : [at + e * 0.4, m]; return !r.outdoor && r.c === b.id && x > r.rect[0] && x < r.rect[2] && z > r.rect[1] && z < r.rect[3]; }); if (!room) continue;
        let hard = 0; if (p < ends[0] - 0.02 || q > ends[1] + 0.02) hard++; if (walls(c).some(v => v.boxes.includes(b.id) && Math.abs(v.p.y0 - u.y) < 0.1 && hit(v.rect))) hard++;
        /* another hole in the same wall */ if (b.faces.some(f => f.face !== 'roof' && f.face !== 'floor' && (f.face === 'north' || f.face === 'south') === X && Math.abs((f.face === 'north' ? b.z : f.face === 'south' ? b.z + (b.dir === 'x' ? b.w : b.l) : f.face === 'west' ? b.x : b.x + (b.dir === 'x' ? b.l : b.w)) - u.at) < 0.4 && f.cuts.some(k => { const lo = f.face === 'south' ? b.x + k.clear[0] : f.face === 'north' ? b.x + f.l - k.clear[2] : f.face === 'east' ? b.z + f.l - k.clear[2] : b.z + k.clear[0], hi = lo + k.clear[2] - k.clear[0]; return Math.min(hi, q) - Math.max(lo, p) > 0.03 && Math.abs(lo - u.a) > 0.05; }))) hard++;
        L.push({ room: room.name, to, hard, items: [] as string[] }); const M = L.at(-1)!, inWay = I.filter(i => Math.abs(i.y0 - u.y) < 0.1 && hit(i.r) && i.it.p[1] + i.m.min[1] < 2.1 && !/^rug/.test(i.it.m)).map(i => i.it.m); if (inWay.some(m => STUCK.test(m))) M.hard++; M.items = [...new Set(inWay.map(m => WORD.find(w => w[0].test(m))?.[1] ?? 'what stands there'))]; } }
    const best = L.sort((p, q) => p.hard - q.hard || p.items.length - q.items.length)[0]; return best ? { u, room: best.room, to: best.to, clear: best.items, behind: best.items.includes('base cupboards'), boxed: best.hard > 0 } : { u, room: u.room, to: X ? 'east' : 'south', clear: [], behind: false, boxed: true };
  }); memo.set(c.core, out); return out;
}
/** For the lists: how this door opens. */
export const says = (s: Slide) => s.boxed ? 'no free wall to slide along: take a door on hinges' : `slides ${s.to} along the wall in ${s.room}${s.behind ? ', behind the cupboards' : ''}`;
