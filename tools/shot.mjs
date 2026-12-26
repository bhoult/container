// Screenshot tool: starts its own Vite server and headless Chrome (real GPU, no sound, no downloads), then closes both.
//   tools/shot.sh --page 'model.html?m=sofa_a' --out shots/sofa.png [--size 1600x900]
//   tools/shot.sh --page 'index.html' --states states.json --out shots/run    -> shots/run-<name>.png per state (--out shots/run.jpg: JPEG, a tenth of the size)
//       states.json: [{ "name":"a", "state":{...passed to window.__app.set()} , "js":"optional code", "wait":ms }]
//       with "pdf":"letter" or "a4" in a state: as the printer gets it, <name>.pdf (then: pdftoppm -r 100 -png file.pdf prefix)
//   --js '<code>' runs in the page after ready (its value is printed); --fps lifts the frame cap and prints frame times over 3 s; --url uses a running server
// A page signals readiness with window.__ready = true, and after __app.set() resolves.
import puppeteer from 'puppeteer-core';
import { createServer } from 'vite';
import { readFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
const a = {}; const av = process.argv.slice(2);
for (let i = 0; i < av.length; i++) if (av[i].startsWith('--')) a[av[i].slice(2)] = av[i + 1] && !av[i + 1].startsWith('--') ? av[++i] : true;
const [w, h] = (a.size || '1600x900').split('x').map(Number);
const out = a.out || 'shots/shot.png'; mkdirSync(dirname(out), { recursive: true });
let server, base = a.url;
if (!base) { server = await createServer({ logLevel: 'silent', server: { forwardConsole: false, port: 0, hmr: false, watch: null } }); await server.listen(); base = `http://127.0.0.1:${server.httpServer.address().port}/`; }
const prof = mkdtempSync(join(tmpdir(), 'container-chrome-'));
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: true, userDataDir: prof, protocolTimeout: 280000,
  args: ['--enable-gpu', '--use-angle=gl', '--ignore-gpu-blocklist', '--mute-audio', '--disable-audio-output', '--no-first-run', '--hide-scrollbars', `--window-size=${w},${h}`, '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--force-color-profile=srgb', ...(a.fps ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [])],
});
let bad = 0; const said = new Map(); const say = t => { const k = t.slice(0, 160).replace(/\d+/g, '#'); const n = (said.get(k) || 0) + 1; said.set(k, n); if (n === 1 && said.size <= 25) console.log(t.length > 900 && !a.verbose ? t.slice(0, 900) + ' ...' : t); };
try {
  const cdp = await browser.target().createCDPSession(); await cdp.send('Browser.setDownloadBehavior', { behavior: 'deny' });
  const page = await browser.newPage(); await page.setViewport({ width: w, height: h, deviceScaleFactor: Number(a.dpr || 1), hasTouch: !!a.touch, isMobile: !!a.touch });
  page.on('console', m => { const t = m.type(); if (t === 'error' || t === 'warn' || a.verbose) { say(`[${t}] ${m.text()}`); if (t === 'error') bad++; } });
  page.on('pageerror', e => { say('[pageerror] ' + (e.stack || e.message)); bad++; });
  page.on('requestfailed', r => console.log('[requestfailed]', r.url(), r.failure()?.errorText));
  page.on('response', r => { if (r.status() >= 400) { console.log('[http', r.status() + ']', r.url()); } });
  await page.goto(new URL(a.page || 'index.html', base).href, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction('window.__ready === true', { timeout: Number(a.timeout || 120000), polling: 100 });
  if (a.js) console.log('js:', JSON.stringify(await page.evaluate(`(async()=>{${a.js}})()`), null, 1));
  const settle = ms => new Promise(r => setTimeout(r, ms));
  const fps = async () => page.evaluate(() => new Promise(res => { const t = []; let p = performance.now(); const end = p + 3000; const f = n => { t.push(n - p); p = n; n < end ? requestAnimationFrame(f) : (t.sort((x, y) => x - y), res({ frames: t.length, median_ms: +t[t.length >> 1].toFixed(2), p95_ms: +t[Math.floor(t.length * .95)].toFixed(2) })); }; requestAnimationFrame(f); }));
  if (a.states) {
    for (const s of JSON.parse(readFileSync(a.states, 'utf8'))) {
      const t0 = Date.now();
      if (s.state) await page.evaluate(st => window.__app.set(st), s.state);
      if (s.js) console.log(`${s.name} js:`, JSON.stringify(await page.evaluate(`(async()=>{${s.js}})()`)));
      await settle(s.wait ?? 600);
      if (s.pdf) { const f = `${out.replace(/\.\w+$/, '')}-${s.name}.pdf`; await page.pdf({ path: f, format: s.pdf, preferCSSPageSize: true, printBackground: true }); console.log(f, `${Date.now() - t0} ms`); continue; }
      const jpg = out.endsWith('.jpg'), f = `${out.replace(/\.(png|jpg)$/, '')}-${s.name}.${jpg ? 'jpg' : 'png'}`; await page.screenshot(jpg ? { path: f, type: 'jpeg', quality: 90 } : { path: f });
      console.log(f, `${Date.now() - t0} ms`, a.fps ? JSON.stringify(await fps()) : '');
    }
  } else { await settle(Number(a.wait || 500)); await page.screenshot({ path: out }); console.log(out, a.fps ? JSON.stringify(await fps()) : ''); }
} catch (e) { console.log('[shot failed]', e.message); bad++; process.exitCode = 1; }
finally { await browser.close().catch(() => {}); rmSync(prof, { recursive: true, force: true }); await server?.close(); }
for (const [k, n] of said) if (n > 1) console.log(`(x${n}) ${k.slice(0, 90)}`);
if (bad) { console.log(`${bad} error(s) on the page`); process.exitCode = 1; }
process.exit();
