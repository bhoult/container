// The building plans: puts the set together, lays it out on paper-sized sheets, shows them on the screen and prints them.
import './plans.css';
import type { Ui } from '../ui/ui';
import { h, icon } from '../ui/dom';
import { fourSides } from '../house/sides';
import { levels } from '../ui/plan';
import { vast, type Summary } from '../ui/summary';
import { flow, WARNING } from './base';
import { loadCore } from './core';
import { boxes, cover, floors } from './cover';
import { cutting } from './cutting';
import { electrical } from './electrical';
import { elevations } from './elevations';
import { footings } from './footings';
import { interior } from './interior';
import { landOf } from './land';
import { openPoints } from './open';
import { layers } from './layers';
import { plumbing } from './plumbing';
import { schedule } from './schedule';
import { steel } from './steel';
import { stuff } from './stuff';
import type { PlanCtx, Sheet } from './types';

/** All sheets in their order: cover, floor plans, the four sides, inside walls, windows, insulation, materials, footings, cutting, steel, wiring, plumbing. */
export function planSet(c: PlanCtx): Sheet[] { const A = floors(c); A.push(...elevations(c, A.length + 1)); A.push(...interior(c, A.length + 1)); A.push(...schedule(c, A.length + 1)); A.push(...layers(c, A.length + 1)); A.push(...stuff(c, A.length + 1)); if (vast(c.d)) { const G = [boxes(c), ...A]; return [cover(c, G), ...G]; } const all = [...A, ...footings(c), ...cutting(c), ...steel(c), ...electrical(c), ...plumbing(c)]; all.unshift(...openPoints(c)); return [cover(c, all), ...all]; }

function page(c: PlanCtx, s: Sheet): HTMLElement {
  return h('section', { class: `ps${s.up ? ' up' : ''}`, 'data-no': s.no, 'aria-label': `${s.no} ${s.title}` }, h('header', null, h('b', { class: 'no' }, s.no), h('h2', null, s.title), h('p', { class: 'of' }), h('p', null, s.scale ? `${s.scale} printed at 100 %` : ''), h('p', null, c.d.name)), s.body.nodeType === 1 && (s.body as Element).classList.contains('flow') ? s.body : flow(s.body as HTMLElement), h('footer', null, h('p', null, s.foot), h('p', { class: 'warn' }, WARNING)));
}
/** What stands below the edge of the paper goes on to a new sheet: tables and lists by rows, else whole blocks. Works on the paper layout only. */
function carry(p: HTMLElement): HTMLElement | null {
  const F = p.querySelector<HTMLElement>(':scope > .flow')!, end = F.getBoundingClientRect().bottom + 0.5, kids = [...F.children] as HTMLElement[], low = (e: Element) => e.getBoundingClientRect().bottom > end; let i = kids.findIndex(low); if (i < 0) return null;
  const k = kids[i], rows = [...k.querySelectorAll<HTMLElement>(k.matches('.tb') ? ':scope > table > tbody > tr' : k.matches('ol, ul:not(.key)') ? ':scope > li' : ':not(*)')], foot = k.querySelector('tfoot')?.getBoundingClientRect().height ?? 0, j = rows.findIndex((r, n) => r.getBoundingClientRect().bottom > end - (n === rows.length - 1 ? foot : 0)), rest = flow();
  if (rows.length > 3 && (j < 0 || j > 1)) { const cutAt = Math.min(j < 0 ? rows.length - 1 : j, rows.length - 2), more = k.cloneNode(false) as HTMLElement; if (k.matches('.tb')) { const t = k.firstElementChild as HTMLTableElement, u = t.cloneNode(false) as HTMLTableElement; if (t.tHead) u.append(t.tHead.cloneNode(true)); u.append(h('tbody', null, rows.slice(cutAt))); if (t.tFoot) u.append(t.tFoot); more.append(u); } else { if (k.matches('ol')) more.setAttribute('start', String(Number(k.getAttribute('start') ?? 1) + cutAt)); more.append(...rows.slice(cutAt)); } rest.append(more); i++; }
  else { while (i > 0 && kids[i - 1].matches('h3')) i--; if (!i) { p.dataset.over = ''; console.warn(`plans: sheet ${p.dataset.no} does not fit its paper`); if (kids.length < 2) return null; i = 1; } }
  rest.append(...kids.slice(i)); if (!rest.childNodes.length) return null; const q = p.cloneNode(false) as HTMLElement; delete q.dataset.over; q.append(p.querySelector(':scope > header')!.cloneNode(true), rest, p.querySelector(':scope > footer')!.cloneNode(true)); p.after(q); return q;
}
/** The set laid out in `host`, which must be in the document. */
export async function layOut(host: HTMLElement, c: PlanCtx) {
  const S = planSet(c).map(s => page(c, s)); host.replaceChildren(...S); await document.fonts.ready; const was = host.classList.contains('paper'); host.classList.add('paper');
  const run = (p: HTMLElement) => { const l = [p]; for (let q: HTMLElement | null = p; q && l.length < 40;) if (q = carry(q)) l.push(q); return l; }, full = (p: HTMLElement) => { const F = p.querySelector<HTMLElement>(':scope > .flow')!, r = F.getBoundingClientRect(); return (F.lastElementChild!.getBoundingClientRect().bottom - r.top) / r.height; };
  for (const p of S) { const fresh = p.cloneNode(true) as HTMLElement, l = run(p); if (l.length < 2 || full(l.at(-1)!) > 0.3) continue; /* a few last rows alone on a page: with rows a little closer they often fit on the one before */ fresh.classList.add('snug'); p.before(fresh); const m = run(fresh); for (const q of m.length < l.length ? l : m) q.remove(); }
  for (const e of host.querySelectorAll<HTMLElement>('.tb, .dr')) if (e.scrollWidth > e.clientWidth + 1) { const p = e.closest<HTMLElement>('.ps')!; p.dataset.over = ''; console.warn(`plans: sheet ${p.dataset.no}: ${e.matches('.tb') ? 'a table' : 'a drawing'} is ${e.scrollWidth - e.clientWidth} px wider than its place`); }
  if (!was) host.classList.remove('paper');
  const all = [...host.querySelectorAll<HTMLElement>('.ps')], by = new Map<string, HTMLElement[]>(); all.forEach(p => { const n = p.dataset.no!; by.set(n, [...by.get(n) ?? [], p]); }); for (const [n, l] of by) l.forEach((p, i) => { p.id = `sheet-${n}${i ? `-${i + 1}` : ''}`; if (l.length > 1) p.querySelector('.of')!.textContent = `page ${i + 1} of ${l.length}`; }); return by;
}

export async function context(ui: Ui, s: Summary): Promise<PlanCtx> { const [d, models] = await Promise.all([ui.design(s.id), ui.models()]); const [core, land] = await Promise.all([loadCore(d, models), landOf(d, ui.nowSetting().biome).catch(e => { console.warn('plans: no heights of the land', e); return {}; })]); const home = ui.app.home, sides = home?.design.id === s.id ? await fourSides(ui.app.renderer, home, models, () => ui.app.home === home).catch(e => { console.warn('plans: no pictures of the four sides', e); return []; }) : [];
  return { d, models, L: levels(d), s, ui, core, sides, ...land }; }

/** The sheets over the whole window, with a list of them. Closes with Escape, and by itself when the home below goes; the view rests meanwhile. */
export async function openPlans(ui: Ui, s: Summary) {
  const turn = ui.turn, here = () => ui.turn === turn && ui.current?.id === s.id, c = await context(ui, s); if (!here()) return; /* they went on while the sheets were being prepared */
  const back = document.activeElement as HTMLElement | null, sheets = h('div', { class: 'sheets' }), nav = h('nav', { 'aria-label': 'Sheets' }), wideQ = matchMedia('(min-width: 1040px)'), ends = ['pointerdown', 'keydown', 'wheel'] as const; let see: IntersectionObserver | null = null, onPaper = false;
  /* On paper until the next touch, key or turn of the wheel: phones report the end of printing too early or not at all. The sheet of paper is also narrower than the screen, and the query says so in the middle of printing. */
  const fitted = () => { if (!onPaper) sheets.classList.toggle('paper', wideQ.matches); }, after = () => { for (const e of ends) removeEventListener(e, after, true); onPaper = false; fitted(); }, before = () => { onPaper = true; sheets.classList.add('paper'); setTimeout(() => { if (onPaper && el.isConnected) for (const e of ends) addEventListener(e, after, { capture: true, passive: true }); }, 300); };
  const el = h('div', { class: 'plans', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Building plans of ${s.name}`, tabindex: -1, onkeydown: (e: KeyboardEvent) => e.stopPropagation() }, h('header', { class: 'top' }, h('button', { type: 'button', class: 'tool', onclick: () => shut() }, icon('back'), 'Back'), h('p', null, s.name, h('span', null, 'Building plans, a draft')), h('button', { type: 'button', class: 'primary', onclick: () => { before(); print(); } }, 'Print')), nav, sheets);
  /* nothing beneath can be reached while the sheets lie over it */ const under = ([...document.body.children] as HTMLElement[]).filter(e => !e.inert);
  /* every key belongs to the sheets, wherever the focus is, and Tab goes round among them */ const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); shut(); return; } const at = document.activeElement, F = [...el.querySelectorAll<HTMLElement>('button, a[href]')], lost = !el.contains(at) || at === el;
    if (e.key === 'Tab' && (e.shiftKey ? lost || at === F[0] : lost || at === F.at(-1))) { e.preventDefault(); (e.shiftKey ? F.at(-1) : F[0])?.focus(); } if (!el.contains(e.target as Node)) e.stopPropagation(); };
  const off = ui.on('open', () => { if (!here()) shut(); }), shut = () => { off(); removeEventListener('keydown', keys, true); removeEventListener('beforeprint', before); after(); wideQ.removeEventListener('change', fitted); see?.disconnect(); el.remove(); for (const e of under) e.inert = false; document.body.classList.remove('plans-open'); ui.app.rests.delete('plans'); if (here()) back?.focus({ preventScroll: true }); };
  ui.app.rests.add('plans'); addEventListener('keydown', keys, true); for (const e of under) e.inert = true; document.body.append(el); document.body.classList.add('plans-open'); addEventListener('beforeprint', before); wideQ.addEventListener('change', fitted); fitted(); el.focus();
  try {
    const by = await layOut(sheets, c); if (!el.isConnected) return;
    const links = new Map([...by].map(([n, l]) => [n, h('a', { href: `#${l[0].id}`, onclick: (e: Event) => { e.preventDefault(); l[0].scrollIntoView({ block: 'start' }); } }, h('b', null, n), h('span', null, l[0].querySelector('h2')!.textContent))])); nav.append(...links.values());
    const seen = new Set<Element>(); see = new IntersectionObserver(E => { for (const e of E) if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); const p = [...sheets.children].find(q => seen.has(q)) as HTMLElement | undefined; for (const [n, a] of links) { const on = n === p?.dataset.no; if (on && a.getAttribute('aria-current') !== 'true') nav.scrollTo({ left: a.offsetLeft - 60, top: a.offsetTop - 120 }); a.setAttribute('aria-current', String(on)); } }, { root: el, rootMargin: '-15% 0px -60% 0px' }); for (const p of sheets.children) see.observe(p);
  } catch (e) { shut(); throw e; }
}
