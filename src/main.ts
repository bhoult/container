// Entry. URL options for tests: ?design=&biome=&season=&weather=&hour=&mode=  Without a design the gallery opens.
import { App } from './app';
import { startUi } from './ui/ui';
import { DEFAULTS, known, type State } from './state';
/** A browser without WebGL 2, or one that has switched the graphics card off. */
function sorry() { const p = document.createElement('p'); p.style.cssText = 'position:fixed;inset:0;margin:auto;height:max-content;max-width:32rem;padding:2rem;font:1.1rem/1.5 system-ui,sans-serif;color:#22302d'; p.textContent = 'This browser cannot show the homes: it needs WebGL 2 and a graphics card. A current Chrome, Edge, Firefox or Safari with hardware acceleration switched on should do.'; document.body.append(p); }
const canvas = document.createElement('canvas'); canvas.id = 'view'; document.body.prepend(canvas); let app: App; try { app = new App(canvas); } catch (e) { sorry(); throw e; } await app.start(); const q = new URLSearchParams(location.search); const s: Partial<State> = {}; for (const k of Object.keys(DEFAULTS) as (keyof State)[]) if (known(k, q.get(k))) (s as any)[k] = k === 'wire' ? q.get(k) === '1' : q.get(k);
(window as any).__app = { app, set: (st: any) => app.set(st, true), scene: app.scene, cam: app.camera, r: app.renderer, home: () => app.home }; if (!q.has('noui')) startUi(app); if (s.design) await app.set({ mode: 'tour', ...s }, false); (window as any).__ready = true;
