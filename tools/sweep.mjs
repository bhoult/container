// The overall test: every home in every place, with season, weather and hour changing along the way, seen from outside and from one room each time.
//   node tools/sweep.mjs [--homes c1-20-nook,c2-40-wide] [--out shots/sweep] [--size 800x500] [--jobs 2] [--turn 0]     --read yes evaluates the pictures and logs of an earlier run again     --turn shifts the seasons, weathers and hours to other combinations
// Prints every console error, page error and missing file with the state it came from, homes without a planned tour, trees within 0.7 m of a tour's camera, pictures that are nearly black or white, and what the last state holds in memory. Contact sheets: <out>/sheet-<place>.png
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import sharp from 'sharp';
import { PLACES as EVERY } from './places.mjs';
import { nearTrees } from './near-trees.mjs';
const a = {}; const av = process.argv.slice(2); for (let i = 0; i < av.length; i += 2) a[av[i].slice(2)] = av[i + 1];
const out = a.out || 'shots/sweep', size = a.size || '800x500', turn = +(a.turn || 0); mkdirSync(out, { recursive: true });
const all = readdirSync('designs').filter(f => /^c.*\.json$/.test(f)).map(f => f.slice(0, -5)).sort(), ids = a.homes ? a.homes.split(',') : all; // a home gets the same seasons and hours whether it is tested alone or with all
const first = ['forest', 'creek', 'desert', 'meadow', 'lake'], order = [...first, ...EVERY.filter(p => !first.includes(p))] /* a home keeps its seasons and hours when places are added */, some = a.places ? a.places.split(',') : order, SEASONS = ['summer', 'winter'], WEATHERS = ['sun', 'rain', 'cloud'], HOURS = ['morning', 'noon', 'golden', 'dusk', 'night'];
const look = k => `const A=window.__app.app,d=A.director;await Promise.race([d.ready,new Promise(r=>setTimeout(r,60000))]);d.pause();const R=d.stops.filter(s=>s.room),s=${k} < 0 ? null : R[${k} % Math.max(1, R.length)];d.seek(s ? s.t : 0);const i=A.ctx.renderer.info;const trees=${k} < 0 ? (${nearTrees})(A,0.7) : [];return JSON.stringify({trees,stop:s&&s.label,stops:d.stops.length,secs:Math.round(d.duration),notes:d.notes,programs:i.programs.length,textures:i.memory.textures,geometries:i.memory.geometries})`;
const parts = []; for (let i = 0; i < ids.length; i += 2) parts.push(ids.slice(i, i + 2)); const info = {}, bad = []; let n = 0;
async function run(part) {
  const states = []; for (const id of part) { const h = all.indexOf(id) + turn; order.forEach((biome, p) => { if (!some.includes(biome)) return; const s = { biome, season: SEASONS[(h + p) % 2], weather: WEATHERS[(h + 2 * p) % 3], hour: HOURS[(2 * h + p) % 5] }; states.push({ name: `${id}@${biome}-out`, state: { design: id, ...s, mode: 'tour' }, js: look(-1), wait: 1500 }, { name: `${id}@${biome}-in`, state: null, js: look(h + 2 * p), wait: 1500 }); info[`${id}@${biome}`] = Object.values(s).slice(1).join(' '); }); }
  const f = `${out}/states-${part[0]}.json`; writeFileSync(f, JSON.stringify(states));
  const text = a.read ? readFileSync(`${out}/log-${part[0]}.txt`, 'utf8') : await new Promise(ok => { const c = spawn('tools/shot.sh', ['--states', f, '--out', `${out}/s.jpg`, '--size', size], { env: { ...process.env, SHOT_TIMEOUT: '900' } }); let t = ''; c.stdout.on('data', d => t += d); c.stderr.on('data', d => t += d); c.on('close', code => ok(`${t}\nexit ${code}`)); });
  writeFileSync(`${out}/log-${part[0]}.txt`, text); n++;
  for (const l of text.split('\n')) if (/error|warn|failed|\[http|exception|exit [1-9]/i.test(l) && !/js: /.test(l)) bad.push(`${part[0]}..: ${l.slice(0, 260)}`);
  for (const m of text.matchAll(/^(\S+) js: (.*)$/gm)) { let v; try { v = JSON.parse(m[2]); if (typeof v === 'string') v = JSON.parse(v); } catch { bad.push(`${m[1]}: ${m[2].slice(0, 200)}`); continue; } if (v.trees?.length) bad.push(`${m[1]}: tour close to ${v.trees.join('; ').slice(0, 600)}`); if (v.stops < 4 || v.secs < 40) bad.push(`${m[1]}: tour of ${v.stops} stops, ${v.secs} s`); const notes = (v.notes || []).filter(t => !/no way in on foot|left out on purpose/.test(t)); if (notes.length) bad.push(`${m[1]}: ${notes.join('; ').slice(0, 240)}`); info[m[1]] = v; }
  const last = info[`${part.at(-1)}@${some.at(-1)}-in`]; console.log(`${n}/${parts.length} ${part.join(' ')}`, last ? `programs ${last.programs}, textures ${last.textures}, geometries ${last.geometries}` : 'incomplete');
}
let k = 0; await Promise.all(Array.from({ length: +(a.jobs || 2) }, async () => { while (k < parts.length) await run(parts[k++]); }));
for (const p of order.filter(q => some.includes(q))) for (const w of ['out', 'in']) {
  const files = ids.map(id => `${out}/s-${id}@${p}-${w}.jpg`).filter(f => existsSync(f) || (bad.push(`missing ${f}`), false)); if (!files.length) continue;
  for (const f of files) { const m = (await sharp(f).stats()).channels.slice(0, 3).reduce((x, c) => x + c.mean / 3, 0); if (m < 14 || m > 225) bad.push(`${f}: mean brightness ${Math.round(m)}`); }
  spawnSync('node', ['tools/sheet.mjs', `${out}/sheet-${p}-${w}.png`, ...files, '--w', '480', '--cols', '4']);
}
console.log(bad.length ? `${bad.length} findings\n${[...new Set(bad)].join('\n')}` : 'no findings'); writeFileSync(`${out}/info.json`, JSON.stringify(info, null, 1));
