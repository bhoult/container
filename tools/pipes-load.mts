// The homes with their cut lists, for Node: the wasm core gives the same numbers as in the page. Used by tools/pipes.mts.
import { readdirSync, readFileSync } from 'node:fs';
import type { Core } from '../src/plans/types.ts';
import type { Models } from '../src/ui/plan.ts';
import { ready, summary, type Design } from '../src/ui/summary.ts';
const wasm = await import('../src/wasm/core.js') as unknown as { initSync(o: { module: BufferSource }): void; plan(d: string, m: string): string }; wasm.initSync({ module: readFileSync(new URL('../src/wasm/core_bg.wasm', import.meta.url)) });
export const models = JSON.parse(readFileSync('public/assets/models/index.json', 'utf8')) as Models;
export const homes = readdirSync('designs').filter(f => f.endsWith('.json') && f !== 'index.json').map(f => f.slice(0, -5)).filter(id => JSON.parse(readFileSync(`designs/${id}.json`, 'utf8')).containers.length <= 12 /* larger ones get no such sheets */).sort();
export function home(id: string) { const text = readFileSync(`designs/${id}.json`, 'utf8'), d = ready(JSON.parse(text) as Design), core = JSON.parse(wasm.plan(text, JSON.stringify(models))) as Core; return { d, core, models, L: [], s: summary(d), ui: { extras: { get: () => ({ xmas: 'off', xmasLevel: 'low', parking: 'none', ambient: 0 }) }, nowSetting: () => ({ biome: 'forest', season: 'summer', weather: 'clear', hour: 'noon' }) } } as unknown as import('../src/plans/types.ts').PlanCtx; }
