// See tools/thumbs.sh. Renders through tools/shot.mjs, a few homes per browser, and writes each picture as soon as its batch is done.
// The screenshot is taken 2 s after the settled frame, with the view running: nothing the driver dropped at first is missing, and the fades between detail levels of the trees are over.
// Prints for each picture its mean brightness and the level its brightest twentieth reaches (0 to 255), for judging the set as a whole.
import { spawnSync } from 'node:child_process'; import { createHash } from 'node:crypto'; import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'; import sharp from 'sharp';
const T = 'public/assets/thumbs', S = 'shots/thumbs'; mkdirSync(T, { recursive: true }); mkdirSync(S, { recursive: true }); const av = process.argv.slice(2), force = av.includes('--force'), places = av.includes('--places'), every = av.includes('--everywhere'), only = av.filter(a => !a.startsWith('--'));
const table = JSON.parse(readFileSync('tools/thumb-settings.json', 'utf8')); const parse = s => { const [biome, season, weather, hour] = s.split(' '); return { biome, season, weather, hour }; };
const ids = readdirSync('designs').filter(f => f.endsWith('.json') && f !== 'index.json').map(f => f.slice(0, -5)).sort(); const setting = id => parse(table.homes[id] ?? table.cycle[ids.indexOf(id) % table.cycle.length]);
// A picture is out of date when the design or its setting changed. Changes to models or the engine need --force.
const key = j => createHash('sha1').update(readFileSync(`designs/${j.state.design}.json`)).update(JSON.stringify(j.set)).digest('hex').slice(0, 10); const fresh = j => { try { return JSON.parse(readFileSync(`${T}/${j.name}.json`, 'utf8')).key === key(j) && existsSync(`${T}/${j.name}.webp`); } catch { return false; } };
const hero = `const a=window.__app.app, p=a.director.heroPose(a.home), r=v=>v.toArray().map(x=>+x.toFixed(4)), c={eye:r(p.eye),look:r(p.look),fov:+p.fov.toFixed(3)}; await window.__app.set(c); return c;`;
const job = (name, design, set) => ({ name, set, state: { design, ...set }, js: hero, wait: 2000 }); const wanted = j => only.length ? only.includes(j.state.design) : force || !fresh(j);
const far = { eye: [-22, 7, 26], look: [4, 3, -20], fov: 50 }, home = only[0] ?? (ids.includes('c1-40-longhouse') ? 'c1-40-longhouse' : ids[0]); // the land fills the tile, with one small home in it for scale
const jobs = places ? ['forest', 'desert', 'creek', 'meadow', 'lake'].flatMap(b => ['summer', 'winter'].map(s => { const j = job(`place-${b}-${s}`, home, { biome: b, season: s, weather: 'sun', hour: 'morning' }); return { ...j, state: { ...j.state, ...far }, js: 'return {}' }; }))
  : every ? Object.entries(table.everywhere).flatMap(([at, how]) => ids.map(id => job(`${id}@${at}`, id, parse(`${at.replace('-', ' ')} ${how}`)))).filter(wanted) : ids.map(id => job(id, id, setting(id))).filter(wanted);
let bad = 0; const per = every ? 15 : 6; for (let i = 0; i < jobs.length; i += per) {
  const part = jobs.slice(i, i + per); writeFileSync(`${S}/states.json`, JSON.stringify(part)); const r = spawnSync('tools/shot.sh', ['--states', `${S}/states.json`, '--out', `${S}/t`, '--size', places || every ? '1920x1200' : '2560x1600'], { encoding: 'utf8', env: { ...process.env, NOPREP: '1', SHOT_TIMEOUT: '900' }, maxBuffer: 1 << 26 }); const said = (r.stdout ?? '') + (r.stderr ?? '');
  for (const j of part) {
    const png = `${S}/t-${j.name}.png`, m = said.match(new RegExp(`^${j.name} js: (\\{.*\\})$`, 'm')); if (!m || !existsSync(png)) { bad++; console.log(`${j.name}: no picture`); continue; }
    if (places) { await sharp(png).resize(480, 384, { fit: 'cover' }).webp({ quality: 80 }).toFile(`${T}/${j.name}.webp`); rmSync(png); console.log(j.name); continue; }
    const big = sharp(png), web = (w, quality, to) => (w ? big.clone().resize(w, w / 1.6, { kernel: 'lanczos3' }) : big.clone()).webp({ quality, effort: 5 }).toFile(`${T}/${j.name}${to}.webp`);
    if (every) { await web(0, 76, ''); await web(800, 78, '-s'); } else { await web(0, 84, '-l'); await web(1280, 84, ''); await web(640, 80, '-s'); }
    const L = readFileSync(`${T}/${j.name}${every ? '' : '-l'}.webp`); writeFileSync(`${T}/${j.name}.json`, JSON.stringify({ setting: j.set, cam: JSON.parse(m[1]), v: createHash('sha1').update(L).digest('hex').slice(0, 8), key: key(j) })); const px = await big.clone().resize(320, 200).greyscale().raw().toBuffer(); px.sort(); rmSync(png); console.log(`${j.name}: ${Object.values(j.set).join(' ')}, ${Math.round(L.length / 1024)} kB, mean ${Math.round(px.reduce((a, b) => a + b, 0) / px.length)}, bright ${px[Math.floor(px.length * 0.95)]}`);
  }
  const err = said.split('\n').filter(l => /^\[(pageerror|error|shot failed)/.test(l)); if (err.length) { console.log(err.slice(0, 6).join('\n')); if (part.every(j => !existsSync(`${T}/${j.name}.webp`))) break; }
}
const live = new Set(ids); for (const f of readdirSync(T)) { const id = f.replace(/(@[a-z]+-[a-z]+)?(-s|-l)?\.(webp|json)$/, ''); if (!id.startsWith('place-') && !live.has(id)) rmSync(`${T}/${f}`); }
spawnSync('node', ['tools/design-index.mjs'], { stdio: 'inherit' }); process.exit(bad ? 1 : 0);
