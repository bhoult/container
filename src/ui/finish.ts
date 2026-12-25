// Colours and materials of the open home: a row of chips for each thing that can be changed (house/finishes.ts). The first chip of a row is the design's own.
import type { Home } from '../house/home';
import { format, parse, type Choice, type Offer, type SlotId } from '../house/finishes';
import { h, radios } from './dom';

/** Small pictures of the texture sets, taken from the textures themselves (tools/chips.mjs). */
const CHIPS = Object.fromEntries(Object.entries(import.meta.glob<string>('./chips/*.webp', { eager: true, query: '?url', import: 'default' })).map(([k, v]) => [k.replace(/.*\/|\.webp/g, ''), v]));
/** The colour or the picture of a surface, as a CSS background. */
const paint = (c: { set?: string; tint?: string }) => [c.tint && `linear-gradient(${c.tint},${c.tint})`, c.set && CHIPS[c.set] && `url("${CHIPS[c.set]}")`].filter(Boolean).join();
const chip = (of: { set?: string; tint?: string }[]) => h('span', { class: 'chip' }, of.slice(0, 3).map(c => h('i', { style: `background-image:${paint(c)}` })));

export interface FinishPicker { el: HTMLElement; show(home: Home | null, text: string): void }
export function finishPicker(set: (text: string) => void): FinishPicker {
  const rows = h('div', { class: 'finishes' }), all = h('button', { type: 'button', class: 'text', onclick: () => pick(new Map()) }, 'Everything as designed'); const el = h('div', null, rows, all, h('p', { class: 'note' }, 'The first colour in each row is the design’s own. The gallery and the comparison always show the homes as designed.'));
  let of: Home | null = null, now = new Map<SlotId, string>(); const fields = new Map<SlotId, { f: HTMLFieldSetElement & { value: string }; name: HTMLElement; o: Offer }>();
  const mark = () => { for (const [id, r] of fields) { const v = now.get(id) ?? ''; if (r.f.value !== v) r.f.value = v; r.name.textContent = r.o.choices.find(c => c.id === v)?.name ?? 'As designed'; } all.disabled = !now.size; };
  const pick = (m: Map<SlotId, string>) => { now = m; mark(); set(format(m)); };
  const row = (o: Offer) => {
    const f = radios<string>(o.id, o.name, [{ v: '', label: 'As designed', look: chip(o.designed), cls: 'own' }, ...o.choices.map((c: Choice) => ({ v: c.id, label: c.name, look: chip([c]) }))], '', v => { const m = new Map(now); if (v) m.set(o.id, v); else m.delete(o.id); pick(m); }, 'chips');
    const name = h('b'); f.querySelector('legend')!.append(name); const ahead = (e: Event) => { const v = (e.target as Element).closest('label')?.querySelector('input')?.value; if (v) of?.finishes.fetch(o.id, v); }; for (const e of ['pointerover', 'focusin']) f.addEventListener(e, ahead); fields.set(o.id, { f, name, o }); return f;
  };
  return { el, show(home, text) { if (home !== of) { of = home; fields.clear(); rows.replaceChildren(...(home?.finishes.offers().map(row) ?? [])); } now = parse(text); mark(); } };
}
