// The home on paper: a page with its picture and facts, then every floor at a scale that a ruler can read. The browser's own print dialog also saves it as a PDF.
import type { Ui } from './ui';
import { outside, roomSize } from './compare';
import { h, svg } from './dom';
import { plate } from './facts';
import { askAbout, highText, LIVING, RULES_NOTE } from './living';
import { noteLines } from './picks';
import { drawPlan, levels, type Plan } from './plan';
import { inWords } from '../house/finishes';
import { EDGE, fourSides, type Side } from '../house/sides';
import { bedsText, clear, COST_NOTE, costText, ft2, ftin, m2, makeup, rectArea, type Summary } from './summary';

const IN = 96, SCALES: [number, string][] = [[48, '¼″ = 1′'], [64, '3⁄16″ = 1′'], [96, '⅛″ = 1′'], [128, '3⁄32″ = 1′'], [192, '1⁄16″ = 1′']];
/** Room for a drawing on Letter and on A4: on its side, and upright for homes that are longer than wide. */
const FLAT = [9.9 * IN, 6.3 * IN], TALL = [7.2 * IN, 8.8 * IN];

export async function printSheet(ui: Ui, s: Summary) {
  const [d, models] = await Promise.all([ui.design(s.id), ui.models()]), L = levels(d), p = plate(s, ui.pick), words = [s.description, ...(LIVING[s.id] ?? [])].join('').length, img = p && h('img', { src: p.large, alt: '', style: words > 880 ? `aspect-ratio:${words > 1080 ? 2.2 : 1.9}` : undefined });
  const notes = noteLines(ui, s.id), page = (sub: string, right: string, up: boolean, ...kids: (Node | null)[]) => h('section', { class: up ? 'up' : '' }, h('header', null, h('h1', null, s.name), h('p', null, sub), h('p', null, right)), ...kids);
  const at = (scale: number) => L.map((_, i) => drawPlan(d, models, L, i, { w: 0, h: 0, pxPerM: IN / 0.0254 / scale, font: 11, bar: true, dims: true, sizes: true })), fits = (l: Plan[], [w, h]: number[]) => l.every(x => x.w <= w && x.h <= h);
  const best = (box: number[]) => { const i = SCALES.findIndex(([k]) => fits(at(k), box)); return i < 0 ? SCALES.length - 1 : i; }, tall = best(TALL) < best(FLAT), pick = SCALES[best(tall ? TALL : FLAT)], plans = at(pick[0]); /* one scale for all floors, so that they can be laid over each other */
  const facts: [string, string][] = [['Built from', makeup(s)], ['Floor area', `${ft2(s.area)}, ${m2(s.area)}`], ['Bedrooms', `${bedsText(s)}${s.sleeps ? `, sleeps ${s.sleeps}` : ''}`], ['Bathrooms', String(s.baths)], ['Outside', `${outside(s)}, ${highText(s.size[2])}`], ...(s.outdoor ? [['Decks', `${ft2(s.outdoor)}, ${m2(s.outdoor)}`] as [string, string]] : []), ['Rough cost', costText(s.cost)]]; const worn = inWords(ui.wears(s.id));
  const row = (r: (typeof d.rooms)[number]) => h('tr', null, h('td', null, r.name), h('td', null, roomSize(d, r)), h('td', null, ft2(rectArea(clear(d, r))))), rooms = d.rooms.filter(r => !r.outdoor), out = d.rooms.filter(r => r.outdoor);
  const el = h('div', { class: 'printout' },
    page(s.tagline, '', false, h('div', { class: 'two' }, h('div', null, img, h('p', null, s.description), LIVING[s.id]?.map((t, i) => h('p', { class: 'more' }, h('b', null, i ? 'What you would mind. ' : 'Living in it. '), t)) ?? []), h('div', null, h('table', null, h('tbody', null, facts.map(([k, v]) => h('tr', null, h('th', { scope: 'row' }, k), h('td', null, v))))), h('h2', null, 'Rooms, measured between the walls'), h('table', { class: d.rooms.length > 19 ? 'rooms many most' : d.rooms.length > 17 ? 'rooms many' : 'rooms' }, h('tbody', null, rooms.map(row), out.map(row))))), h('footer', null, `A sketch to talk about, not a construction drawing: no engineer or building office has checked it. ${s.cost ? `Rough cost: ${COST_NOTE[0].toLowerCase()}${COST_NOTE.slice(1)}` : ''}`)),
    page('Questions for your builder', '', false, h('ul', { class: 'asks' }, askAbout(d, models).map(t => h('li', null, t))), notes.length ? h('div', { class: 'more' }, h('h2', null, 'Your notes'), notes) : null, worn.length ? h('div', { class: 'more' }, h('h2', null, 'Your colours and materials'), h('p', null, worn.map(([k, v]) => `${k}: ${v.toLowerCase()}`).join('. ') + '. Everything else as designed. The first page and the plans show the home as designed.')) : null, h('footer', null, RULES_NOTE)),
    L.map((l, i) => page(l.name, pick[1] + ` (1:${pick[0]}) when printed at 100%`, tall, h('div', { class: 'draw' }, svg(plans[i].svg)), h('footer', null, 'Room sizes are measured between the walls. The numbers along the edges are the outside of the containers. North is up, and the sun of the pictures keeps to it: at noon it stands below the drawing.'))));
  /* The four sides need the home itself, so they come when it is on view. North and south stand on the left, the ends beside them, all to one scale. */
  const home = ui.app.home, S = home?.design.id === s.id ? await fourSides(ui.app.renderer, home, models, () => ui.app.home === home).catch(e => { console.warn(e); return []; /* the other pages are worth having without them */ }) : []; if (S.length) {
    const wide = Math.max(S[0].w, S[2].w) + Math.max(S[1].w, S[3].w), high = 2 * S[0].h, to = SCALES.find(([k]) => { const m = IN / 0.0254 / k; return wide * m <= 9.6 * IN && high * m <= 5.7 * IN; }) ?? SCALES.at(-1)!, m = IN / 0.0254 / to[0], says: Record<string, string> = { South: 'From the south', East: 'From the east', North: 'From the north', West: 'From the west' };
    el.append(page('From its four sides', `${to[1]} (1:${to[0]}) when printed at 100%`, false, h('div', { class: 'sides' }, S.map((v: Side) => h('figure', null, h('img', { src: v.url, alt: '', style: `width:${(v.w * m).toFixed(1)}px;height:${(v.h * m).toFixed(1)}px` }), h('figcaption', null, says[v.name])))), h('footer', null, `Without furniture and land. The highest point is ${ftin(S[0].h - 2 * EDGE)} above the ground.`)));
  }
  document.querySelector('.printout')?.remove(); document.body.append(el); await Promise.all([...el.querySelectorAll('img')].map(i => i.decode().catch(() => i.remove()))); await document.fonts.ready;
  document.body.classList.add('printing'); const done = () => { document.body.classList.remove('printing'); el.remove(); }; window.print();
  /* phones report the end of printing too early, so the sheet goes with the next touch or key */ setTimeout(() => { for (const e of ['pointerdown', 'keydown']) addEventListener(e, done, { once: true, capture: true }); }, 300);
}
