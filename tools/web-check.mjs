// Visits the program at an address the way a person's browser does and counts what is downloaded. Fails on errors, missing files and requests for pieces of files.
//   tools/run.sh chrome 6G node tools/web-check.mjs --url https://container.hoult.co/ [--designs a,b] [--shots shots/web] [--size 1440x900] [--stay 12] [--ranges] [--at 104.21.9.67]
// --at: the address to use for the host, while this network still remembers an older one
import puppeteer from 'puppeteer-core'; import { mkdtempSync, rmSync, mkdirSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const a = {}, av = process.argv.slice(2); for (let i = 0; i < av.length; i++) if (av[i].startsWith('--')) a[av[i].slice(2)] = av[i + 1] && !av[i + 1].startsWith('--') ? av[++i] : true;
const [width, height] = String(a.size || '1440x900').split('x').map(Number), prof = mkdtempSync(join(tmpdir(), 'container-chrome-')), wait = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, userDataDir: prof, protocolTimeout: 300000, args: ['--enable-gpu', '--use-angle=gl', '--ignore-gpu-blocklist', '--mute-audio', '--disable-audio-output', '--no-first-run', '--hide-scrollbars', ...(a.at ? [`--host-resolver-rules=MAP ${new URL(a.url).hostname} ${a.at}`] : [])] });
const bad = []; let n = 0, bytes = 0, ranges = 0, cached = 0;
try {
  const page = await browser.newPage(), cdp = await page.createCDPSession(); await cdp.send('Browser.setDownloadBehavior', { behavior: 'deny' }).catch(() => {}); await cdp.send('Network.enable'); await page.setViewport({ width, height });
  await page.evaluateOnNewDocument(() => Object.defineProperty(navigator, 'webdriver', { get: () => false })); // else the program loads everything at full size, as for pictures
  cdp.on('Network.requestWillBeSent', e => { if (e.request.url.startsWith('http')) { n++; if (e.request.headers.Range) ranges++; } }); cdp.on('Network.loadingFinished', e => { bytes += e.encodedDataLength; }); cdp.on('Network.requestServedFromCache', () => cached++);
  cdp.on('Network.responseReceived', e => { if (e.response.status >= 400) bad.push(`${e.response.status} ${e.response.url}`); }); page.on('pageerror', e => bad.push(`error: ${e.message}`)); page.on('console', m => { if (['error', 'warn'].includes(m.type())) bad.push(`${m.type()}: ${m.text().slice(0, 200)}`); });
  let was = [0, 0]; const tell = (what, ms) => { console.log(`${what}: ${(ms / 1000).toFixed(1)} s, ${n - was[0]} requests, ${((bytes - was[1]) / 1e6).toFixed(1)} MB`); was = [n, bytes]; };
  let t = Date.now(); await page.goto(a.url, { timeout: 60000 }); await page.waitForSelector('a.pic', { timeout: 60000 }); await page.waitForFunction('window.__ready === true', { timeout: 60000 }); const first = Date.now() - t; await wait(4000); tell('gallery', first); if (a.shots) { mkdirSync(a.shots, { recursive: true }); await page.screenshot({ path: `${a.shots}/gallery.jpg`, type: 'jpeg', quality: 80 }); }
  for (const id of String(a.designs || 'c1-20-nook,c4-40-family').split(',')) {
    t = Date.now(); await page.evaluate(id => [...document.querySelectorAll('a.pic')].find(x => x.href.includes(`design=${id}`)).click(), id); await page.waitForFunction("document.body.dataset.live === ''", { timeout: 180000, polling: 50 }); const ms = Date.now() - t; if (a.shots) { await wait(2500); await page.screenshot({ path: `${a.shots}/${id}-start.jpg`, type: 'jpeg', quality: 80 }); }
    await wait(Number(a.stay || 12) * 1000); if (a.shots) await page.screenshot({ path: `${a.shots}/${id}-later.jpg`, type: 'jpeg', quality: 80 }); tell(id, ms); const s = await page.evaluate(() => window.__stream?.()); if (s) { console.log('  textures', JSON.stringify(s)); if (s.failed) bad.push(`${s.failed} textures failed`); }
    await page.evaluate(() => history.back()); await page.waitForFunction("document.body.dataset.view === 'gallery'", { timeout: 30000 }); await wait(1500);
  }
} catch (e) { bad.push(`stopped: ${e.message}`); } finally { await browser.close().catch(() => {}); rmSync(prof, { recursive: true, force: true }); }
console.log(`all: ${n} requests (${ranges} for pieces of files, ${cached} from memory), ${(bytes / 1e6).toFixed(1)} MB`); if (ranges && !a.ranges) bad.push(`${ranges} range requests`);
console.log(bad.length ? `${bad.length} PROBLEMS\n${[...new Set(bad)].slice(0, 30).join('\n')}` : 'no problems'); process.exit(bad.length ? 1 : 0);
