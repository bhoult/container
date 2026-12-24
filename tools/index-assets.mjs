// Collect the per-asset sidecars into assets/textures/index.json, assets/models/index.json and assets/sky/index.json. Run after adding assets.
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync, renameSync } from 'node:fs'; import { join } from 'node:path';
const A = 'public/assets'; const rd = p => JSON.parse(readFileSync(p, 'utf8')); const put = (f, o) => { const t = `${f}.${process.pid}.tmp`; writeFileSync(t, JSON.stringify(o, null, 1)); renameSync(t, f); };
const dirs = d => existsSync(d) ? readdirSync(d).filter(n => statSync(join(d, n)).isDirectory()).sort() : [];
const tex = {}; for (const n of dirs(`${A}/textures`)) { const f = `${A}/textures/${n}/set.json`; if (!existsSync(f)) { console.log('no set.json:', n); continue; } const s = rd(f); s.name = n; s.maps = Object.fromEntries(['color', 'normal', 'orm', 'height'].map(k => [k, existsSync(`${A}/textures/${n}/${k}.ktx2`)])); tex[n] = s; }
put(`${A}/textures/index.json`, tex);
const mod = {}; if (existsSync(`${A}/models`)) for (const f of readdirSync(`${A}/models`).filter(f => f.endsWith('.json') && f !== 'index.json' && !f.startsWith('_')).sort()) { const m = rd(`${A}/models/${f}`); const n = f.slice(0, -5); if (!existsSync(`${A}/models/${n}.glb`)) { console.log('no glb:', n); continue; } m.name = n; m.kb = Math.round(statSync(`${A}/models/${n}.glb`).size / 1024); mod[n] = m; }
put(`${A}/models/index.json`, mod);
const sky = {}; for (const n of dirs(`${A}/sky`)) if (existsSync(`${A}/sky/${n}/meta.json`)) sky[n] = rd(`${A}/sky/${n}/meta.json`); put(`${A}/sky/index.json`, sky);
const lib = new Set(); for (const m of Object.values(mod)) for (const x of m.materials || []) if (x.startsWith('lib_')) lib.add(x.replace(/\.\d+$/, '').split('@')[0].slice(4)); const miss = [...lib].filter(x => !tex[x]);
console.log(`${Object.keys(tex).length} texture sets, ${Object.keys(mod).length} models, ${Object.keys(sky).length} skies${miss.length ? '; models name missing sets: ' + miss.join(', ') : ''}`);
