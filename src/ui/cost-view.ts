// The estimate on screen and on paper: the price on a card, the block in "About this home", the rows of the comparison, the pages for a builder. The numbers come from cost.ts.
import type { Extras } from './setting';
import { h, kept, type Kid } from './dom';
import { about, EST_NOTE, estimate, HOW, NOT_SELF, PRICED, REGION, REGIONS, span, usd, type Estimate, type Line, type Lot, type Region } from './cost';
/** What was chosen besides the home: parking, lights, and the landscape, which may be a slope. */
export type Chosen = Extras & { place?: string; lot?: Lot | null };
import { ft2, type Design, type Summary } from './summary';

/* where it would be built: one choice for the whole program, kept in the browser */ const store = kept<Region>('region', 'us'), heard = new Set<() => void>();
export const region = (): Region => REGIONS.includes(store.get()) ? store.get() : 'us';
/** Calls f whenever another region is chosen; the answer ends it. */
export const onRegion = (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; };
/** The choice of a region. All of them on the page say the same. */
export function regionPicker() { const s = h('select', { class: 'tool', 'aria-label': 'Prices for', onchange: () => { store.set(s.value as Region); heard.forEach(f => f()); } }, REGIONS.map(r => h('option', { value: r }, REGION[r]))); const show = () => { s.value = region(); }; show(); return { el: s, show }; }

export const priceOf = (s: Summary): [number, number] | null => s.est?.[region()] ?? null;
export const priceText = (s: Summary) => { const p = priceOf(s); return p ? span(p) : ''; };
export const priceTitle = () => `An estimate, not a quote. Prices for: ${REGION[region()]}`;
/** Budgets of the gallery: up to so many dollars, by the middle of the range. */
export const BUDGETS = [125000, 200000, 300000, 400000];
export const within = (s: Summary, budget: number) => { const p = priceOf(s); return !budget || !!p && (p[0] + p[1]) / 2 <= budget; };

const total = (e: { low: number; high: number }): [number, number] => [about(e.low), about(e.high)], perFt = (e: Estimate) => `${usd(e.perFt2[0])} to ${usd(e.perFt2[1])} for each square foot`;
const hoursOf = (e: Estimate) => `${e.self.hours[0].toLocaleString('en-US')} to ${e.self.hours[1].toLocaleString('en-US')} hours`, selfText = (e: Estimate) => `The price counts on you for a good part of the work: ${e.self.jobs}. That is very roughly ${hoursOf(e)}, more for beginners. Hiring it out as well would add about ${span(e.self)}. ${NOT_SELF}`;

/** The block in "About this home". */
export function costBlock(d: Design, extras: Chosen) {
  const body = h('div'), pick = regionPicker(), open = new Set<string>(); let now = extras;
  const lines = (L: Line[]) => h('ul', null, L.map(l => h('li', null, h('span', null, l.label), h('span', null, span(l)), h('small', null, l.detail)))), fold = (id: string, label: string, right: Kid, ...kids: Kid[]) => h('details', { open: open.has(id), ontoggle: (e: Event) => { (e.target as HTMLDetailsElement).open ? open.add(id) : open.delete(id); } }, h('summary', null, h('span', null, label), h('span', null, right)), kids);
  const draw = () => {
    const e = estimate(d, { region: region(), ...now }); body.replaceChildren(h('p', { class: 'total' }, span(total(e))), h('p', { class: 'note' }, `${perFt(e)}, with part of the work done by yourselves. ${EST_NOTE}`), h('div', { class: 'folds' }, e.groups.map(g => fold(g.id, g.label, span(g), lines(g.lines)))),
      ...(e.extras.length ? [h('p', { class: 'also' }, 'Also chosen'), h('div', { class: 'cost-extras' }, lines(e.extras)), h('p', { class: 'with' }, h('span', null, 'Together'), h('span', null, span(total({ low: e.all[0], high: e.all[1] }))))] : []),
      ...(e.choices.length ? [h('p', { class: 'also' }, 'You could also'), h('div', { class: 'cost-extras' }, lines(e.choices))] : []), h('p', { class: 'say' }, selfText(e)), h('div', { class: 'folds' }, fold('outside', 'What comes on top', '', h('p', { class: 'note' }, 'Not in the price above. Usual ranges, not worked out from this plan.'), lines(e.outside)), fold('how', 'How we worked this out', '', h('p', { class: 'say' }, HOW))));
  };
  draw(); const el = h('section', { class: 'cost', 'aria-label': 'What it might cost' }, h('h3', null, 'What it might cost'), h('label', { class: 'where' }, h('span', null, 'Prices for'), pick.el), body);
  /* Space opens a fold; the viewer would take it for the tour */ el.addEventListener('keydown', e => { if (e.key === ' ' && (e.target as HTMLElement).closest('summary')) e.stopPropagation(); });
  const off = onRegion(() => { pick.show(); draw(); }); return { el, off, show(x: Chosen) { if (x.parking === now.parking && x.xmas === now.xmas && x.xmasLevel === now.xmasLevel && x.place === now.place && JSON.stringify(x.lot) === JSON.stringify(now.lot)) return; now = { ...x }; draw(); } };
}

type Row = (label: string, x: string, y: string) => HTMLElement;
/** The rows of the comparison: total, per square foot, and the three groups in which the two differ most. */
export function costRows(D: Design[], row: Row) {
  const pick = regionPicker(), rows = h('div', { role: 'rowgroup' }), draw = () => {
    const [a, b] = D.map(d => estimate(d, { region: region() })), far = a.groups.map((g, i) => ({ a: g, b: b.groups[i], by: Math.abs(g.low + g.high - b.groups[i].low - b.groups[i].high) })).filter(g => g.a.id !== 'contractor' /* a share of the others */).sort((x, y) => y.by - x.by).slice(0, 3);
    rows.replaceChildren(row('What it might cost', span(total(a)), span(total(b))), row('Per square foot', `${usd(a.perFt2[0])} to ${usd(a.perFt2[1])}`, `${usd(b.perFt2[0])} to ${usd(b.perFt2[1])}`), h('div', { class: 'row note', role: 'row' }, h('span', { role: 'cell', 'aria-colspan': '3' }, `${EST_NOTE} They differ most in`)), ...far.map(g => row(g.a.id === 'bath' ? 'Bathrooms and laundry' : g.a.label, span(g.a), span(g.b))));
  }; draw(); const off = onRegion(() => { pick.show(); draw(); });
  return { el: h('div', { class: 'costs', role: 'presentation' }, h('label', { class: 'where' }, h('span', null, 'Prices for'), pick.el), rows), off };
}

/** Pages to take to a builder: every line with its quantity and an empty column for the bid. */
export function costPages(d: Design, s: Summary, extras: Chosen, page: (sub: string, right: string, up: boolean, ...kids: (Node | null)[]) => HTMLElement): HTMLElement[] {
  const e = estimate(d, { region: region(), ...extras }), right = `${REGION[e.region]}, ${PRICED}`, ROOM = 38; /* lines of small print on an upright page, A4 too */ const pages: HTMLElement[][] = [[]]; let used = 0;
  const cells = (l: Line, bid = true) => h('tr', null, h('td', null, l.label, h('small', null, l.detail)), h('td', null, span(l)), bid ? h('td') : null), high = (l: Line) => l.label.length + l.detail.length * 0.86 > 66 ? 1.75 : 1, table = (kids: HTMLElement[], bid = true) => h('table', { class: 'bids' }, bid ? h('thead', null, h('tr', null, h('th', null, 'Work'), h('th', null, 'With your own work'), h('th', null, 'A bid'))) : null, kids);
  const put = (rows: number, el: HTMLElement) => { if (used + rows > ROOM) { pages.push([]); used = 0; } pages.at(-1)!.push(el); used += rows; };
  for (const g of e.groups) put(1.5 + g.lines.reduce((n, l) => n + high(l), 0), h('tbody', null, h('tr', { class: 'g' }, h('th', { scope: 'rowgroup' }, g.label), h('td', null, span(g)), h('td')), g.lines.map(l => cells(l))));
  put(1.6, h('tbody', null, h('tr', { class: 'g sum' }, h('th', null, `The home, ${ft2(s.area)}`), h('td', null, span(e)), h('td')))); if (e.extras.length) put(2 + e.extras.length * 1.75, h('tbody', null, e.extras.map(l => cells(l)), h('tr', { class: 'g sum' }, h('th', null, 'With these'), h('td', null, span([e.all[0], e.all[1]])), h('td'))));
  const out = pages.map((k, i) => page(pages.length > 1 ? `What it might cost, ${i + 1} of ${pages.length}` : 'What it might cost', right, true, table(k), h('footer', null, `${EST_NOTE} Your own work is left out, so a bid will be higher. Quantities are measured in the plan.`)));
  out.push(page('What it might cost: what else to know', right, true, h('h2', null, 'All in all'), h('p', null, `${span(total(e))}, or ${perFt(e)}, with part of the work done by yourselves. With all of it hired out ${span([about(e.low + e.self.low), about(e.high + e.self.high)])}: compare a builder’s bid for the whole home with that.`), h('h2', null, 'What comes on top'), h('p', null, 'Not in the price above. Usual ranges, not worked out from this plan.'), table([h('tbody', null, e.outside.map(l => cells(l, false)))], false), ...(e.choices.length ? [h('h2', null, 'You could also'), table([h('tbody', null, e.choices.map(l => cells(l, false)))], false)] : []), h('h2', null, 'What you do yourselves'), h('p', null, selfText(e)), h('h2', null, 'How we worked this out'), h('p', null, HOW), h('footer', null, EST_NOTE))); return out;
}
