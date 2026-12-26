// Writes designs/index.json: one short entry per home (facts, boxes, how its picture was taken) for the gallery. Quick; run by tools/prep.sh and tools/thumbs.sh.
import { readdirSync, readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs';
import { summary } from '../src/ui/summary.ts';
import { ranges } from '../src/ui/cost.ts';
const T = 'public/assets/thumbs'; const list = []; const have = existsSync(T) ? readdirSync(T) : [];
for (const f of readdirSync('designs').filter(f => f.endsWith('.json') && f !== 'index.json').sort()) {
  try { const d = JSON.parse(readFileSync(`designs/${f}`, 'utf8')); if (d.id !== f.slice(0, -5)) throw new Error(`id "${d.id}" is not the file's name`); const t = `${T}/${d.id}.json`; const shot = f => { const { key: _, ...q } = JSON.parse(readFileSync(f, 'utf8')); return q; }; const every = {}; for (const g of have) if (g.startsWith(`${d.id}@`) && g.endsWith('.json')) every[g.slice(d.id.length + 1, -5)] = shot(`${T}/${g}`); list.push(Object.assign(summary(d, existsSync(t) && existsSync(`${T}/${d.id}.webp`) ? shot(t) : null), { est: ranges(d), every })); }
  catch (e) { console.error(`designs/${f}: left out of the gallery: ${e.message}`); }
}
list.sort((a, b) => a.n - b.n || a.order - b.order || a.id.localeCompare(b.id));
const tmp = `designs/index.json.${process.pid}.tmp`; writeFileSync(tmp, `[\n${list.map(s => JSON.stringify(s)).join(',\n')}\n]\n`); renameSync(tmp, 'designs/index.json');
console.log(`${list.length} homes, ${list.filter(s => s.shot).length} with pictures`);
