// Pictures of the rooms of every home, by day and in the evening, on one page to look through.
//   node tools/rooms.mjs [--homes c1-20-nook,c2-40-wide] [--out shots/interiors] [--size 1600x1000]     then open <out>/index.html
// Every picture is a stop of the home's own fly-through. Homes are taken three at a time, so that one failure does not lose the rest.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const a = {}; const av = process.argv.slice(2); for (let i = 0; i < av.length; i += 2) a[av[i].slice(2)] = av[i + 1];
const out = a.out || 'shots/interiors', size = a.size || '1600x1000'; mkdirSync(out, { recursive: true });
const ids = a.homes ? a.homes.split(',') : readdirSync('designs').filter(f => /^c.*\.json$/.test(f)).map(f => f.slice(0, -5)).sort();
const DAY = [['forest', 'summer', 'sun', 'morning'], ['desert', 'summer', 'sun', 'golden'], ['creek', 'summer', 'sun', 'noon'], ['meadow', 'summer', 'sun', 'noon'], ['forest', 'winter', 'sun', 'noon'], ['lake', 'summer', 'sun', 'golden']];
const EVE = [['forest', 'winter', 'rain', 'dusk'], ['creek', 'summer', 'rain', 'dusk'], ['meadow', 'winter', 'sun', 'dusk'], ['desert', 'summer', 'sun', 'dusk'], ['lake', 'winter', 'rain', 'dusk'], ['forest', 'summer', 'rain', 'dusk']];
const set = ([biome, season, weather, hour]) => ({ biome, season, weather, hour });
const words = ([b, s, w, h]) => `${{ forest: 'Pine forest', desert: 'Desert', creek: 'Mountain creek', meadow: 'Meadow', lake: 'Lake' }[b]}, ${s}, ${w === 'sun' ? 'clear' : s === 'winter' ? 'snowfall' : 'rain'}, ${{ golden: 'golden hour', dusk: 'dusk', noon: 'noon', morning: 'morning' }[h]}`;
const first = (d, ...types) => d.rooms.filter(r => types.includes(r.type)).map(r => r.id);
const homes = ids.map((id, i) => {
  const d = JSON.parse(readFileSync(`designs/${id}.json`, 'utf8')); const beds = first(d, 'bedroom').sort((x, y) => (y === 'bed' || y === 'bed1') - (x === 'bed' || x === 'bed1'));
  const day = [first(d, 'living', 'studio')[0], first(d, 'kitchen')[0], first(d, 'dining')[0], beds[0], first(d, 'bath').sort((x, y) => (y === 'ensuite') - (x === 'ensuite'))[0], first(d, 'kids')[0] || beds[1], first(d, 'office', 'sauna')[0], first(d, 'laundry')[0]].filter(Boolean);
  return { id, d, day: DAY[i % 6], eve: EVE[i % 6], shots: [...day.map(r => [r, 0]), [day[0], 1], ...(beds[0] ? [[beds[0], 1]] : [])] };
});
const seek = room => `const d=window.__app.app.director;await Promise.race([d.ready,new Promise(r=>setTimeout(r,60000))]);d.pause();const s=d.stops.find(s=>s.room===${JSON.stringify(room)});if(!s)return null;d.seek(s.t);return s.label`;
const label = {};
for (let i = 0; i < homes.length; i += 3) {
  const part = homes.slice(i, i + 3), states = [];
  for (const h of part) { let last = -1; for (const [room, eve] of h.shots) { states.push({ name: `${h.id}-${room}-${eve ? 'evening' : 'day'}`, state: last !== eve ? { design: h.id, ...set(eve ? h.eve : h.day), mode: 'tour' } : null, js: seek(room), wait: last !== eve ? 3500 : 2500 }); last = eve; } }
  writeFileSync(`${out}/states.json`, JSON.stringify(states));
  const r = spawnSync('tools/shot.sh', ['--states', `${out}/states.json`, '--out', `${out}/r.jpg`, '--size', size], { env: { ...process.env, SHOT_TIMEOUT: '900' }, encoding: 'utf8', maxBuffer: 1 << 26 });
  for (const m of (r.stdout || '').matchAll(/^(\S+) js: (.*)$/gm)) label[m[1]] = JSON.parse(m[2]);
  console.log(part.map(h => h.id).join(' '), 'exit', r.status, (r.stdout || '').split('\n').filter(l => /error|warn|failed|requestfailed|\[http/.test(l)).join('\n').slice(0, 1200));
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); let n = 0; const missing = [];
const body = homes.map(h => {
  const size = h.d.containers.reduce((o, c) => { o[c.size] = (o[c.size] || 0) + 1; return o; }, {});
  const cards = h.shots.map(([room, eve]) => { const k = `${h.id}-${room}-${eve ? 'evening' : 'day'}`, f = `r-${k}.jpg`; if (!label[k] || !existsSync(`${out}/${f}`)) { missing.push(k); return ''; } n++; return `<figure><a href="${f}"><img loading="lazy" src="${f}?${Math.round(statSync(`${out}/${f}`).mtimeMs)}" alt="${esc(label[k])}"></a><figcaption>${esc(label[k])}${eve ? ', evening' : ''}</figcaption></figure>`; }).join('');
  return cards && `<section id="${h.id}"><h2>${esc(h.d.name)}</h2><p>${esc(h.d.tagline)}. ${Object.entries(size).map(([s, c]) => `${c} × ${s} ft`).join(', ')}.</p><p class="when">By day: ${words(h.day)}. Evening: ${words(h.eve)}.</p><div class="grid">${cards}</div></section>`;
}).join('\n');
writeFileSync(`${out}/index.html`, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>container: the rooms</title><style>
:root{color-scheme:light}body{margin:0;background:#f1f4f3;color:#1c2422;font:16px/1.5 system-ui,sans-serif}header,section{max-width:1500px;margin:0 auto;padding:28px 24px 8px}h1{font-size:32px;margin:0}h2{font-size:24px;margin:16px 0 0}p{margin:4px 0;max-width:70ch}.when{color:#55625e;font-size:14px}nav{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:12px}a{color:#1f5b4b}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(440px,100%),1fr));gap:18px;margin-top:14px}figure{margin:0}img{display:block;width:100%;aspect-ratio:8/5;object-fit:cover;background:#d9dfdc;border-radius:4px}figcaption{padding:6px 2px;font-size:14px}
dialog{border:0;padding:0;background:#111;max-width:100vw;max-height:100vh;width:100vw;height:100vh}dialog img{width:100%;height:100%;object-fit:contain;border-radius:0;background:#111}dialog p{position:absolute;left:0;right:0;bottom:0;margin:0;padding:10px 20px;max-width:none;color:#fff;background:#000a}</style></head><body>
<header><h1>The rooms</h1><p>${n} pictures from the fly-throughs of ${homes.length} homes. Click one to see it large; the arrow keys move on, Escape closes.</p><nav>${homes.map(h => `<a href="#${h.id}">${esc(h.d.name)}</a>`).join('')}</nav></header>
${body}
<dialog><img alt=""><p></p></dialog><script>const L=[...document.querySelectorAll('figure')],D=document.querySelector('dialog');let i=0;const show=k=>{i=(k+L.length)%L.length;D.querySelector('img').src=L[i].querySelector('a').href;D.querySelector('p').textContent=L[i].closest('section').querySelector('h2').textContent+': '+L[i].querySelector('figcaption').textContent;D.open||D.showModal()};L.forEach((f,k)=>f.querySelector('a').onclick=e=>{e.preventDefault();show(k)});D.onclick=()=>D.close();addEventListener('keydown',e=>{if(D.open&&(e.key==='ArrowRight'||e.key==='ArrowLeft'))show(i+(e.key==='ArrowRight'?1:-1))})</script></body></html>`);
console.log(`${n} pictures in ${out}/index.html${missing.length ? `; not taken: ${missing.join(' ')}` : ''}`);
