// See tools/thumbs.sh. Renders through tools/shot.mjs, a few homes per browser, and writes each picture as soon as its batch is done.
import { spawnSync } from 'node:child_process'; import { createHash } from 'node:crypto'; import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'; import sharp from 'sharp';
const T = 'public/assets/thumbs', S = 'shots/thumbs'; mkdirSync(T, { recursive: true }); mkdirSync(S, { recursive: true }); const av = process.argv.slice(2), force = av.includes('--force'), places = av.includes('--places'), only = av.filter(a => !a.startsWith('--'));
const table = JSON.parse(readFileSync('tools/thumb-settings.json', 'utf8')); const parse = s => { const [biome, season, weather, hour] = s.split(' '); return { biome, season, weather, hour }; };
const ids = readdirSync('designs').filter(f => f.endsWith('.json') && f !== 'index.json').map(f => f.slice(0, -5)).sort(); const setting = id => parse(table.homes[id] ?? table.cycle[ids.indexOf(id) % table.cycle.length]);
// Out of date when the design or its setting changed. Changes to models or the engine need --force.
const key = id => createHash('sha1').update(readFileSync(`designs/${id}.json`)).update(JSON.stringify(setting(id))).digest('hex').slice(0, 10); const old = id => { try { return JSON.parse(readFileSync(`${T}/${id}.json`, 'utf8')).key; } catch { return ''; } };
const hero = `const a=window.__app.app, p=a.director.heroPose(a.home), r=v=>v.toArray().map(x=>+x.toFixed(4)), c={eye:r(p.eye),look:r(p.look),fov:+p.fov.toFixed(3)}; await window.__app.set(c); return c;`;
const jobs = places ? ['forest', 'desert', 'creek', 'meadow', 'lake'].flatMap(b => ['summer', 'winter'].map(s => ({ name: `place-${b}-${s}`, state: { design: only[0] ?? ids[0], biome: b, season: s, weather: 'sun', hour: 'morning' }, js: hero }))) : ids.filter(id => only.length ? only.includes(id) : force || old(id) !== key(id) || !existsSync(`${T}/${id}-l.webp`)).map(id => ({ name: id, state: { design: id, ...setting(id) }, js: hero }));
let bad = 0; const per = 6; for (let i = 0; i < jobs.length; i += per) {
  const part = jobs.slice(i, i + per); writeFileSync(`${S}/states.json`, JSON.stringify(part)); const r = spawnSync('tools/shot.sh', ['--states', `${S}/states.json`, '--out', `${S}/t`, '--size', places ? '1280x800' : '2560x1600'], { encoding: 'utf8', env: { ...process.env, NOPREP: '1', SHOT_TIMEOUT: '900' }, maxBuffer: 1 << 26 }); const said = (r.stdout ?? '') + (r.stderr ?? '');
  for (const j of part) {
    const png = `${S}/t-${j.name}.png`, m = said.match(new RegExp(`^${j.name} js: (\\{.*\\})$`, 'm')); if (!m || !existsSync(png)) { bad++; console.log(`${j.name}: no picture`); continue; }
    if (places) { await sharp(png).resize(480, 384, { fit: 'cover' }).webp({ quality: 80 }).toFile(`${T}/${j.name}.webp`); rmSync(png); console.log(j.name); continue; }
    const big = sharp(png), L = await big.clone().webp({ quality: 84, effort: 5 }).toBuffer(); writeFileSync(`${T}/${j.name}-l.webp`, L); await big.clone().resize(1280, 800, { kernel: 'lanczos3' }).webp({ quality: 84, effort: 5 }).toFile(`${T}/${j.name}.webp`); await big.clone().resize(640, 400, { kernel: 'lanczos3' }).webp({ quality: 80, effort: 5 }).toFile(`${T}/${j.name}-s.webp`);
    const { design: _d, ...set } = j.state; writeFileSync(`${T}/${j.name}.json`, JSON.stringify({ setting: set, cam: JSON.parse(m[1]), v: createHash('sha1').update(L).digest('hex').slice(0, 8), key: key(j.name) })); rmSync(png); console.log(`${j.name}: ${Object.values(set).join(' ')}, ${Math.round(L.length / 1024)} kB`);
  }
  const err = said.split('\n').filter(l => /^\[(pageerror|error|shot failed)/.test(l)); if (err.length) { console.log(err.slice(0, 6).join('\n')); if (part.every(j => !existsSync(`${T}/${j.name}${places ? '' : '-l'}.webp`))) break; }
}
const live = new Set(ids); for (const f of readdirSync(T)) { const id = f.replace(/(-s|-l)?\.(webp|json)$/, ''); if (!id.startsWith('place-') && !live.has(id)) rmSync(`${T}/${f}`); }
spawnSync('node', ['tools/design-index.mjs'], { stdio: 'inherit' }); process.exit(bad ? 1 : 0);
