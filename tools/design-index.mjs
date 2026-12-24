// Writes designs/index.json: one short entry per home (facts, boxes, how its picture was taken) for the gallery. Quick; run by tools/prep.sh and tools/thumbs.sh.
import { readdirSync, readFileSync, writeFileSync, existsSync, renameSync, statSync } from 'node:fs';
import { summary } from '../src/ui/summary.ts';
const T = 'public/assets/thumbs'; const list = []; const have = existsSync(T) ? readdirSync(T) : [];
for (const f of readdirSync('designs').filter(f => f.endsWith('.json') && f !== 'index.json').sort()) {
  try { const d = JSON.parse(readFileSync(`designs/${f}`, 'utf8')); if (d.id !== f.slice(0, -5)) throw new Error(`id "${d.id}" is not the file's name`); const t = `${T}/${d.id}.json`; const every = {}; for (const g of have) if (g.startsWith(`${d.id}@`)) every[g.slice(d.id.length + 1, -5)] = Math.round(statSync(`${T}/${g}`).mtimeMs / 1000).toString(36); list.push(Object.assign(summary(d, existsSync(t) && existsSync(`${T}/${d.id}.webp`) ? JSON.parse(readFileSync(t, 'utf8')) : null), { every })); }
  catch (e) { console.error(`designs/${f}: left out of the gallery: ${e.message}`); }
}
list.sort((a, b) => a.n - b.n || a.order - b.order || a.id.localeCompare(b.id));
const tmp = `designs/index.json.${process.pid}.tmp`; writeFileSync(tmp, JSON.stringify(list, null, 1)); renameSync(tmp, 'designs/index.json');
console.log(`${list.length} homes, ${list.filter(s => s.shot).length} with pictures`);
