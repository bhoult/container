// Pieces that show one home's facts: split hearts, the floor plan with its level switch, the picture.
import { asset } from '../engine-assets';
import type { Ui } from './ui';
import { h, svg, type Kid } from './dom';
import { axo } from './axo';
import { drawPlan, levels, type Plan, type PlanOpts } from './plan';
import { type Design, type Shot, type Summary } from './summary';

const HALF = 'M12 20.600C6.800 16.200 3.200 12.900 3.200 8.900A4.700 4.700 0 0 1 7.900 4.200C9.700 4.200 11.200 5.200 12 6.700z';
/** One heart, half for each of the two people. It closes when both like the home. `keep` gets the function that ends its listening, for hearts that are thrown away. */
export function hearts(ui: Ui, s: Summary, keep?: (stop: () => void) => void) {
  const b = [0, 1].map(i => h('button', { type: 'button', class: `half h${i}`, onclick: () => ui.like(s.id, i) }, svg(`<svg viewBox="${i ? '12 2 12 21' : '0 2 12 21'}" aria-hidden="true"><path d="${HALF}"${i ? ' transform="matrix(-1 0 0 1 24 0)"' : ''}/></svg>`))); const el = h('div', { class: 'hearts', role: 'group', 'aria-label': `Who likes ${s.name}` }, b);
  const show = () => { const l = ui.likes(s.id); b.forEach((e, i) => { e.setAttribute('aria-pressed', String(l[i])); e.title = l[i] ? `${ui.who(i)} liked this` : `${ui.who(i)}: like this`; e.setAttribute('aria-label', `${ui.who(i)} likes ${s.name}`); }); el.classList.toggle('both', l[0] && l[1]); }; show(); const stop = ui.on('likes', show); keep?.(stop); return el;
}
export const thumb = (s: Summary, size: '' | '-s' | '-l' = '') => s.shot ? `${asset(`thumbs/${s.id}${size}.webp`)}?v=${s.shot.v}` : null;
export interface Plate { src: string; large: string; set: string; shot: Shot }
/** The picture that stands for a home, in the chosen place and season where that has been taken, with the camera, weather and hour it was taken in. */
export function plate(s: Summary, p: { biome: string; season: string } | null): Plate | null {
  const k = p && `${p.biome}-${p.season}`, e = k ? s.every?.[k] : undefined, main = s.shot; const own = main && p && main.setting.biome === p.biome && main.setting.season === p.season;
  if (e && !own) { const f = (x: string) => `${asset(`thumbs/${s.id}@${k}${x}.webp`)}?v=${e.v}`; return { src: f('-s'), large: f(''), set: `${f('-s')} 800w, ${f('')} 1920w`, shot: e }; }
  return main ? { src: thumb(s)!, large: thumb(s, '-l')!, set: `${thumb(s, '-s')} 640w, ${thumb(s)} 1280w, ${thumb(s, '-l')} 2560w`, shot: main } : null;
}
/** Follows the place chosen in the gallery. Loaded only when it comes into view. */
export function picture(ui: Ui, s: Summary, sizes: string, eager = false): HTMLElement {
  if (!s.shot) return h('span', { class: 'nopic' }, svg(axo(s, 0.95, 'rem'))); const img = h('img', { alt: `${s.name} seen from outside`, loading: eager ? 'eager' : 'lazy', decoding: 'async', draggable: 'false', sizes });
  const show = () => { const p = plate(s, ui.pick)!; if (img.srcset === p.set) return; img.srcset = p.set; img.src = p.src; }; show(); ui.on('pick', show); return img;
}

/** A floor plan that fits its box, with a switch between floors where there is more than one. */
export class PlanView {
  el: HTMLElement; box = h('div', { class: 'planbox' }); private tabs = h('div', { class: 'floors', role: 'group', 'aria-label': 'Floor' }); d: Design | null = null; L: ReturnType<typeof levels> = []; level = 0; plan: Plan | null = null; onlevel?: () => void; ondraw?: () => void; private ro = new ResizeObserver(() => this.draw());
  constructor(private ui: Ui, private opts: Partial<PlanOpts> = {}, ...more: Kid[]) { this.el = h('div', { class: 'planview' }, this.box, this.tabs, more); this.ro.observe(this.box); }
  async load(id: string) { const [d] = await Promise.all([this.ui.design(id), this.ui.models()]); this.d = d; this.L = levels(d); this.level = 0; this.tabs.replaceChildren(...(this.L.length > 1 ? this.L.map((l, i) => h('button', { type: 'button', 'aria-pressed': String(i === 0), onclick: (e: Event) => { e.preventDefault(); e.stopPropagation(); this.go(i); this.onlevel?.(); }, 'aria-label': l.name, title: l.name }, this.L.length > 5 ? String(i + 1) : this.L.length > 3 ? l.name.replace(/ floor$/, '') : l.name)) : [])); this.draw(); }
  go(i: number) { if (i === this.level || !this.L[i]) return; this.level = i; [...this.tabs.children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); this.draw(); }
  set(o: Partial<PlanOpts>) { Object.assign(this.opts, o); this.draw(); }
  draw() { const m = this.ui.modelsNow; if (!this.d || !m) return; const w = this.box.clientWidth, hh = this.box.clientHeight; if (!w || (!hh && !this.opts.pxPerM)) return; const rem = parseFloat(getComputedStyle(document.documentElement).fontSize); this.plan = drawPlan(this.d, m, this.L, this.level, { w, h: hh, font: rem * 0.72, ...this.opts }); this.box.innerHTML = this.plan.svg; this.ondraw?.(); }
}
