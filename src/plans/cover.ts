// The first sheet: which box is which, the list of sheets, how to read them. Then the floor plans with their sizes.
import { EDGE } from '../house/sides.ts';
import { h } from '../ui/dom.ts';
import { cd, cw, makeup, type DContainer } from '../ui/summary.ts';
import { beside, Draw, fit, floor, floorSheet, flow, ft, head, list, para, pxPerM, scaleText, table } from './base.ts';
import { chimneys } from './flue.ts';
import { sheet } from './numbers.ts';
import type { PlanCtx, Sheet } from './types.ts';

/** Boxes by their letters, storey by storey, small. */
export function keyPlan(c: PlanCtx, room: readonly number[], mark?: string): Draw {
  const all = c.d.containers, x0 = Math.min(...all.map(b => b.x)), z0 = Math.min(...all.map(b => b.z)), x1 = Math.max(...all.map(b => b.x + cw(b))), z1 = Math.max(...all.map(b => b.z + cd(b))), L = c.L.filter(l => l.containers.length), side = (x1 - x0) * L.length > (z1 - z0) * 1.4 * L.length ? false : true, n = L.length, s = fit((side ? n : 1) * (x1 - x0 + 1), (side ? 1 : n) * (z1 - z0 + 1.6), room, 48), k = pxPerM(s), W = (x1 - x0) * k + 8, H = (z1 - z0) * k + 24, g = new Draw(side ? W * n + 12 * (n - 1) : W, side ? H : H * n, k, 0, 0, -1);
  L.forEach((l, i) => { g.x0 = (side ? i * (W + 12) : 0) + 4 - x0 * k; g.y0 = (side ? 0 : i * H) + 16 - z0 * k; if (n > 1) g.text((side ? i * (W + 12) : 0) + 4, (side ? 0 : i * H) + 9, l.name, { at: 'start', size: 8.5 }); for (const b of l.containers as DContainer[]) { const w = cw(b), d = cd(b); g.r(b.x, b.z, b.x + w, b.z + d, `main ${b.id === mark ? 'grey' : b.link ? 'far' : 'white'}`); g.t(b.x + w / 2, b.z + d / 2, b.id, { size: b.link ? 8 : 11, bold: b.id === mark }); } });
  return g;
}
export function cover(c: PlanCtx, all: Sheet[]): Sheet {
  const tall = Math.max(0, ...chimneys(c).map(q => q.need));
  const half = (l: [string, { t: string }][]) => h('div', null, head('Sheets'), table(['No.', 'What it shows'], l.map(([n, v]) => [n, v.t])));
  const names = new Map<string, { t: string; n: number }>(); for (const s of all) { const e = names.get(s.no); if (e) e.n++; else names.set(s.no, { t: s.title, n: 1 }); }
  /* a long list would not fit beside the notice: storeys and boxes get one line together */ if (names.size > 44) { const l = [...names]; names.clear(); for (const [no, v] of l) { const box = /^(Inside walls in|Cutting) box /.test(v.t), t = box ? v.t.startsWith('C') ? 'Cutting, box by box' : 'Inside walls, box by box' : no.includes('.') ? `${v.t.split(':')[0]}, by storeys` : v.t, last = [...names].at(-1); if (last && last[1].t === t && (box || no.includes('.'))) { names.delete(last[0]); names.set(`${last[0].split(' ')[0]} to ${no}`, last[1]); } else names.set(no, { t, n: v.n }); } }
  return { no: 'G0', title: 'Building plans', body: flow(h('div', { class: 'draft' }, h('p', null, h('b', null, 'A draft to talk about, not for building. '), 'A program drew these sheets from the model on the screen. No engineer and no building office has checked them. They are made so that you can take them to an engineer, to licensed electricians and plumbers and to your building office, who turn them into plans that may be built.'), c.ground ? h('p', null, h('b', null, 'Drawn for the Hillside landscape. '), 'The heights of the piers and the slope on these sheets are those of that one piece of land. For any other land choose another place in the view, which gives level ground, and have your own land measured.') : null), beside('1.1fr 1fr 1fr', h('div', null, para(h('b', null, c.d.name), '. ', makeup(c.s), ', ', ft(c.s.size[0], 1), ' by ', ft(c.s.size[1], 1), ' outside, the boxes ', ft(c.s.size[2], 1), ' high', c.sides?.length ? h('span', null, ', the highest point ', ft(c.sides[0].h - 2 * EDGE, 1), c.ground ? ' above level 0' : ' above the ground', tall > c.sides[0].h - 2 * EDGE + 0.02 ? `, with the chimney as high as ${sheet(c, 'flue')} asks ${ft(tall, 1)}` : '') : null, '.'), head('Which box is which'), keyPlan(c, [330, c.ground ? 120 : 170]).node('The containers with their letters', { fit: true }),
    head('How to read these sheets'), list([
      'Feet and inches come first, millimetres stand beside them in brackets or on the other side of the line. Where they differ by a hair, the millimetres are right.',
      'Print at 100 % (no "fit to page"). Lay a ruler on the scale bar before you measure anything on paper. Written sizes go before measured ones.',
      c.ground ? 'North is up on every plan, but it is only the north of these drawings. On the hillside their south is the front of the home, downhill, towards the view.' : 'North is up on every plan. It is the north of these drawings: turn the home as the land asks.',
      'All sizes come from the model on the screen. Your own boxes differ by a finger here and there: measure them before you cut.',
    ])), half([...names].slice(0, Math.ceil(names.size / 2))), half([...names].slice(Math.ceil(names.size / 2))))), foot: 'The set goes with the model as designed. Whatever you change on site, change on paper first.' };
}
export function floors(c: PlanCtx): Sheet[] { return c.L.map((l, i) => { const Q = chimneys(c).filter(q => q.need > l.y + 0.3 && q.from < (c.L[i + 1]?.y ?? 99)), f = floor(c, i, { sizes: true, keep: Q.map(q => [q.x - 0.18, q.z - 0.18, q.x + 0.18, q.z + 0.18]) }); f.ink = true; /* the pipe, and round it what must stay free */ for (const q of Q) { const [x, y] = [f.X(q.x), f.Y(q.z)], r = 4 * 0.0254 * f.k; f.ring(x, y, Math.max(r, 3), 'main white').line(x - r, y - r, x + r, y + r, 'thin').line(x - r, y + r, x + r, y - r, 'thin').ring(x, y, Math.max(r, 3) + 0.0508 * f.k, 'hid'); }
  return floorSheet(`A${i + 1}`, l.name, f, `Room sizes are measured between the finished walls. The numbers along the edges are the outside of the containers.${Q.length ? ` Ring with a cross: chimney${Q.some(q => q.tag) ? `, hole ${Q.map(q => q.tag).filter(Boolean).join(', ')}` : ''}, its place and height on ${sheet(c, 'flue')}.` : ''}`); }); }
export { scaleText };
