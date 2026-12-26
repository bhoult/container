// The four sides from outside with their heights. The pictures are those of the print sheet (src/house/sides.ts), drawn from the home itself; heights and numbers lie over them in the same metres.
import { EDGE, type Side as View } from '../house/sides.ts';
import { cd, cw, vast, type Side } from '../ui/summary.ts';
import { beside, both, Draw, fit, flow, ft, pxPerM, SCALES, scaleText, type Scale } from './base.ts';
import { spotOf, units } from './glass.ts';
import type { PlanCtx, Sheet } from './types.ts';

const LEFT = 186, RIGHT = 8, HEAD = 20, FOOT = 34, ROOM = [950, 572], BOX_H = 2.896;
export const FACES: { name: string; side: Side; along: (x: number, z: number) => number }[] = [{ name: 'South', side: 'south', along: x => x }, { name: 'North', side: 'north', along: x => -x }, { name: 'East', side: 'east', along: (_, z) => -z }, { name: 'West', side: 'west', along: (_, z) => z }];
/** Heights worth a mark, from the ground up: metres and words. What lies closer than an inch is one mark. */
export function heights(c: Pick<PlanCtx, 'd' | 'core'>, top: number) {
  const B = c.core.boxes, R = (c.d as { roofs?: { type: string; y: number; rise?: number }[] }).roofs ?? [], all: [number, string][] = [[0, 'ground'], ...B.map(b => [b.y, 'underside of boxes'] as [number, string]), ...B.map(b => [b.y + b.floor, 'finished floor'] as [number, string]), ...B.map(b => [b.y + b.h, 'top of boxes'] as [number, string]), ...R.flatMap(r => (r.type === 'hat' ? [[r.y, 'brim of the hat']] : r.rise ? [[r.y, `${r.type === 'gable' ? 'pitched' : 'sloping'} roof, low edge`], [r.y + r.rise, r.type === 'gable' ? 'pitched roof, ridge' : 'sloping roof, high edge']] : [[r.y, r.type === 'canopy' ? 'thin roof' : r.type === 'green' ? 'green roof' : 'flat roof']]) as [number, string][]), [top, 'highest point']];
  const out: { v: number; say: string }[] = []; for (const [v, say] of all.sort((a, b) => a[0] - b[0])) { const o = out.at(-1); if (o && v - o.v < 0.025 && (o.say.includes(say) || o.say.length + say.length < 34)) { if (!o.say.includes(say)) o.say += `, ${say}`; } else out.push({ v, say }); } return out;
}
/** Numbers of the holes that one sees on a side: nothing of the home stands before them. */
export function seen(c: PlanCtx, side: Side) {
  return units(c).filter(u => u.from !== 'wall' && u.side === side).filter(u => { const [x, z] = spotOf(u, (u.a + u.b) / 2, 0.15), y = u.y + u.sill + u.h / 2; return !c.d.containers.some(k => y > k.y && y < k.y + BOX_H && (side === 'south' || side === 'north' ? x > k.x && x < k.x + cw(k) && (side === 'south' ? k.z + cd(k) > z : k.z < z) : z > k.z && z < k.z + cd(k) && (side === 'east' ? k.x + cw(k) > x : k.x < x))); }).map(u => { const [x, z] = spotOf(u, (u.a + u.b) / 2); return { tag: u.tags.join(', '), x, z, y: u.y + u.sill + u.h / 2 }; });
}
function face(c: PlanCtx, v: View, f: typeof FACES[number], s: Scale): Draw {
  const k = pxPerM(s), g = new Draw(LEFT + v.w * k + RIGHT, HEAD + v.h * k + FOOT, k, LEFT + v.w / 2 * k, HEAD + (v.h - EDGE) * k), at = (x: number, z: number) => f.along(x, z) - f.along(v.mid, v.mid), B = c.core.boxes.flatMap(b => { const d = b.dir === 'x' ? [b.l, b.w] : [b.w, b.l]; return [at(b.x, b.z), at(b.x + d[0], b.z + d[1])]; }), lo = Math.min(...B), hi = Math.max(...B);
  g.raw(`<image href="${v.url}" x="${LEFT}" y="${HEAD}" width="${v.w * k}" height="${v.h * k}" preserveAspectRatio="none"/>`); g.text(LEFT, 12, `From the ${v.name.toLowerCase()}`, { size: 10, at: 'start', bold: true });
  const H = heights(c, v.h - 2 * EDGE); for (const { v: y } of H) if (y) g.l(-v.w / 2, y, v.w / 2, y, 'far'); g.runY(H.map(o => ({ v: o.v, say: `${o.say}  ${o.v ? `${ft(o.v)} (${Math.round(o.v * 1000)})` : '0'}` })), LEFT, LEFT - 16, { size: 8, lo: 8 }); g.dimX([lo, hi], HEAD + v.h * k + 14, { out: 1, size: 8.5 });
  if (vast(c.d)) return g; /* no cutting sheets, no numbers of holes */ const put: [number, number, number][] = []; for (const o of seen(c, f.side).sort((a, b) => at(a.x, a.z) - at(b.x, b.z))) { const x = g.X(at(o.x, o.z)), half = Math.max(8, o.tag.length * 3 + 4); let y = g.Y(o.y); while (put.some(([a, b, w]) => Math.abs(a - x) < w + half + 1 && Math.abs(b - y) < 17)) y += 17; put.push([x, y, half]); g.tag(x, y, o.tag); } return g;
}
/** Two sheets: the long sides, the ends. Only where the home itself stands on view. */
export function elevations(c: PlanCtx, from: number): Sheet[] {
  if (!c.sides?.length || !c.core.boxes.length) return []; const V = FACES.map(f => ({ f, v: c.sides!.find(v => v.name === f.name)! })), top = V[0].v.h - 2 * EDGE;
  /** Both pictures of a sheet to one scale: the largest at which they stand on one page, or on a page each when that would be under 1/8 in to the foot. */
  const scale = (L: typeof V) => { const w = Math.max(...L.map(o => o.v.w)), hh = Math.max(...L.map(o => o.v.h)), pick = (n: number) => { for (const s of [48, 64, 96, 128, 192]) { const t = fit(0, 0, ROOM, s), k = pxPerM(t); if (LEFT + RIGHT + w * k <= ROOM[0] && n * (hh * k + HEAD + FOOT) + (n - 1) * 8 <= ROOM[1]) return t; } return fit(w + 5, 2 * hh + 3, ROOM); }, two = pick(2); return two.k > 96 ? vast(c.d) ? SCALES.find(q => L.reduce((n, o) => n + LEFT + RIGHT + o.v.w * pxPerM(q), 14) <= ROOM[0] && hh * pxPerM(q) + HEAD + FOOT <= ROOM[1]) ?? pick(1) : pick(1) : two; };
  const sheet = (no: number, title: string, L: typeof V): Sheet => { const s = scale(L), D = L.map(o => face(c, o.v, o.f, s)), N = D.map((g, i) => g.node(`The home from the ${L[i].v.name.toLowerCase()}`)); return { no: `A${no}`, title, scale: scaleText(s), body: flow(...(D[0].w + D[1].w + 14 <= ROOM[0] ? [beside('1fr 1fr', ...N)] : N)), foot: `Heights are over the level ground the model stands on${c.ground ? '; on this slope the ground falls away under the home' + (vast(c.d) ? '' : ', see the F sheets') : ''}. The highest point is ${both(top)}. Roofs are measured to their underside.${vast(c.d) ? '' : ' Numbers as on the C sheets.'} Without furniture, plants and land.` }; };
  return [sheet(from, 'From outside: south and north', V.slice(0, 2)), sheet(from + 1, 'From outside: east and west', V.slice(2))];
}
