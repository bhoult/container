// Small pictures of the texture sets for the panel "Colours and materials": src/ui/chips/<set>.webp, 96 pixels square. Only needed again when a set changes or a choice is added (house/finishes.ts).
//   tools/run.sh chrome 5G timeout -k 5 280 node tools/chips.mjs
import { mkdirSync, writeFileSync } from 'node:fs'; import { session } from './ui-session.mjs';
/** Set, and how many metres of it the picture shows. */
const SETS = { corten: 0.9, cedar_clad: 0.4, wood_black: 0.4, shiplap: 0.44, pine_boards: 0.44, plywood_birch: 0.6, floor_oak: 0.6, floor_walnut: 0.6, floor_cork: 0.4, floor_concrete: 1.6, floor_terrazzo: 0.35, floor_slate: 0.9, oak_light: 0.6, walnut: 0.6, quartz_white: 0.5, marble_white: 0.9, granite_dark: 0.25, soapstone: 0.8, concrete_smooth: 0.8, butcher_block: 0.3 };
const s = await session({ w: 400, h: 300, page: 'index.html?noui', ready: false }); mkdirSync('src/ui/chips', { recursive: true });
await s.p.waitForFunction('window.__ready === true', { timeout: 120000 });
const out = await s.p.evaluate(async sets => {
  const T = await import('/node_modules/three/build/three.module.js'), lib = await import('/src/engine/library.ts'); const r = window.__app.r; window.__app.app.paused = true; const res = {};
  const mats = Object.keys(sets).map(n => [n, lib.libMaterial(n)]); await lib.libraryReady(); await new Promise(f => setTimeout(f, 300));
  for (const [n, m] of mats) {
    const t = m.map.clone(); const k = t.repeat.x * sets[n]; t.repeat.set(k, k); const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2); cam.position.z = 1; const g = new T.PlaneGeometry(2, 2); const b = new T.MeshBasicMaterial({ map: t }); const a = lib.libSet(n); if (a.tintable) b.color.setRGB(1 / a.avg[0], 1 / a.avg[1], 1 / a.avg[2]); if (/cedar|black|shiplap|pine_b|floor_oak|floor_wal|oak_l|walnut/.test(n)) { t.rotation = Math.PI / 2; } scene.add(new T.Mesh(g, b));
    const rt = new T.WebGLRenderTarget(192, 192, { colorSpace: T.SRGBColorSpace }); r.setRenderTarget(rt); r.render(scene, cam); r.render(scene, cam); const px = new Uint8Array(192 * 192 * 4); r.readRenderTargetPixels(rt, 0, 0, 192, 192, px); r.setRenderTarget(null);
    const c = document.createElement('canvas'); c.width = c.height = 192; const x = c.getContext('2d'), im = x.createImageData(192, 192); im.data.set(px); x.putImageData(im, 0, 0); const d = document.createElement('canvas'); d.width = d.height = 96; const y = d.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, 96, 96); res[n] = d.toDataURL('image/webp', 0.82).split(',')[1];
  } return res;
}, SETS);
for (const [n, b] of Object.entries(out)) writeFileSync(`src/ui/chips/${n}.webp`, Buffer.from(b, 'base64')); console.log(Object.entries(out).map(([n, b]) => `${n} ${Math.round(b.length * 0.75)}`).join(', ')); console.log(s.errors.join('\n')); await s.end();
