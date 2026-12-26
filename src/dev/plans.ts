// The building plans of one home without the 3D view, for pictures and checks: plans.html?d=c3-40-simple [&no=C1,S1: only these sheets] [&print: as from the printer] [&night] [&place=hillside]
import '../style.css';
import { context, layOut } from '../plans/index';
import { ready, summary, type Design } from '../ui/summary';
const q = new URLSearchParams(location.search), models = await (await fetch('/assets/models/index.json')).json(), only = q.get('no')?.split(',');
if (q.has('night')) document.documentElement.dataset.paper = 'night'; document.body.style.overflow = 'auto'; const el = document.createElement('div'); el.className = 'plans'; el.style.cssText = 'position:static;display:block'; const sheets = document.createElement('div'); sheets.className = `sheets${innerWidth >= 1040 || q.has('print') ? ' paper' : ''}`; el.append(sheets); document.body.append(el); document.body.classList.add('plans-open');
/** Another home on the same page: for a row of pictures. */
async function show(id: string, nos = only) {
  const d = ready(await (await fetch(`/designs/${id}.json`)).json()) as Design, ui = { design: async () => d, models: async () => models, extras: { get: () => ({ xmas: 'off', xmasLevel: 'low', parking: 'none', ambient: 0 }) }, nowSetting: () => ({ biome: q.get('place') ?? 'forest', season: 'summer', weather: 'clear', hour: 'noon' }), app: {} };
  const c = await context(ui as never, summary(d)), by = await layOut(sheets, c); if (nos) for (const p of [...sheets.children] as HTMLElement[]) if (!nos.includes(p.dataset.no!)) p.remove();
  return { id, sheets: [...by].map(([n, l]) => l.length > 1 ? `${n} x${l.length}` : n).join(' '), over: [...document.querySelectorAll<HTMLElement>('[data-over]')].map(p => p.id) };
}
(window as any).__plans = { show, first: await show(q.get('d') ?? 'c3-40-simple') }; (window as any).__ready = true;
