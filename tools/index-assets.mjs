// Collect the per-asset sidecars into assets/textures/index.json, assets/models/index.json and assets/sky/index.json. Run after adding assets.
// Several people run this at once on the same shared folders: files may vanish or be half written, then the entry of the last index is kept.
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync, renameSync, lstatSync } from 'node:fs'; import { join } from 'node:path';
const A = 'public/assets'; if (lstatSync(`${A}/models`, { throwIfNoEntry: false })?.isSymbolicLink()) { console.log('a worktree: the assets are the main checkout\'s own, left alone'); process.exit(); }
 const rd = p => JSON.parse(readFileSync(p, 'utf8')); const put = (f, o) => { const t = `${f}.${process.pid}.tmp`; writeFileSync(t, JSON.stringify(o, null, 1)); renameSync(t, f); };
const dirs = d => existsSync(d) ? readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort() : [];
const last = f => { try { return rd(f); } catch { return {}; } }; const old = { tex: last(`${A}/textures/index.json`), mod: last(`${A}/models/index.json`), sky: last(`${A}/sky/index.json`) };
const one = (kind, into, n, make) => { try { const v = make(); if (v) into[n] = v; } catch (e) { if (old[kind][n]) into[n] = old[kind][n]; console.error(`${n}: ${e.code || e.message}${old[kind][n] ? ', kept as it was' : ', left out'}`); } };
const tex = {}; for (const n of dirs(`${A}/textures`)) one('tex', tex, n, () => { const f = `${A}/textures/${n}/set.json`; if (!existsSync(f)) { console.log('no set.json:', n); return null; } const s = rd(f); s.name = n; s.maps = Object.fromEntries(['color', 'normal', 'orm', 'height'].map(k => [k, existsSync(`${A}/textures/${n}/${k}.ktx2`)])); return s; });
put(`${A}/textures/index.json`, tex);
const mod = {}; if (existsSync(`${A}/models`)) for (const f of readdirSync(`${A}/models`).filter(f => f.endsWith('.json') && f !== 'index.json' && !f.startsWith('_')).sort()) { const n = f.slice(0, -5); one('mod', mod, n, () => { if (!existsSync(`${A}/models/${n}.glb`)) { console.log('no glb:', n); return null; } const m = rd(`${A}/models/${f}`); m.name = n; m.kb = Math.round(statSync(`${A}/models/${n}.glb`).size / 1024); return m; }); }
put(`${A}/models/index.json`, mod);
const sky = {}; for (const n of dirs(`${A}/sky`)) if (existsSync(`${A}/sky/${n}/meta.json`)) one('sky', sky, n, () => rd(`${A}/sky/${n}/meta.json`)); put(`${A}/sky/index.json`, sky);
const lib = new Set(); for (const m of Object.values(mod)) for (const x of m.materials || []) if (x.startsWith('lib_')) lib.add(x.replace(/\.\d+$/, '').split('@')[0].slice(4)); const miss = [...lib].filter(x => !tex[x]);
console.log(`${Object.keys(tex).length} texture sets, ${Object.keys(mod).length} models, ${Object.keys(sky).length} skies${miss.length ? '; models name missing sets: ' + miss.join(', ') : ''}`);
