// Entry. URL options for tests: ?design=&biome=&season=&weather=&hour=&mode=  Without a design the gallery opens.
import { App } from './app';
import { startUi } from './ui/ui';
import { DEFAULTS, type State } from './state';
const canvas = document.createElement('canvas'); canvas.id = 'view'; document.body.prepend(canvas); const app = new App(canvas); await app.start(); const q = new URLSearchParams(location.search); const s: Partial<State> = {}; for (const k of Object.keys(DEFAULTS) as (keyof State)[]) if (q.has(k)) (s as any)[k] = k === 'wire' ? q.get(k) === '1' : q.get(k);
(window as any).__app = { app, set: (st: any) => app.set(st, true), scene: app.scene, cam: app.camera, r: app.renderer, home: () => app.home }; if (!q.has('noui')) startUi(app); if (s.design) await app.set({ mode: 'tour', ...s }, false); (window as any).__ready = true;
