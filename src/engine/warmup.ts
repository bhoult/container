// Behind the gallery: while people look at the pictures, a home and its place are loaded and their shaders compiled, so that the first click opens as quickly as later ones.
import type { State } from '../state';
import type { App } from '../app';

export type Wish = Pick<State, 'design' | 'biome'> & Partial<Pick<State, 'season' | 'weather' | 'hour'>>;
const wait = (ms = 0) => new Promise<void>(f => setTimeout(f, ms)), CALM = 700;

export class Warmup {
  /** a phone: battery, memory and data count for more than the first seconds */ private touch = matchMedia('(pointer: coarse)').matches; private touched = performance.now(); private turn = 0; done = ''; private wish: Wish = { design: 'c2-20-ell', biome: 'forest', season: 'summer', weather: 'sun', hour: 'noon' };
  constructor(private app: App) { for (const e of ['pointerdown', 'wheel', 'scroll', 'touchmove', 'keydown', 'resize']) addEventListener(e, () => { this.touched = performance.now(); }, { passive: true, capture: true }); void this.run(); }
  /** Not on test pages that measure something else, or where data are dear. */
  static wanted() { const q = new URLSearchParams(location.search); return q.has('warm') || !(navigator.webdriver || q.has('ui') || q.has('noui') || (navigator as any).connection?.saveData); }
  private get gallery() { return this.app.paused && document.body.dataset.view === 'gallery'; }
  /** The home under the pointer. */
  expect(w: Wish) { this.wish = w; }
  /** Somebody opens or changes something: end at the next step. */
  stop() { this.turn++; }
  private async run() {
    while (document.readyState !== 'complete') await wait(200); this.touched = performance.now();
    for (;;) { await wait(400); if (!this.gallery || (this.touch && this.app.quality.level === 'low') || JSON.stringify(this.wish) === this.done) continue; const turn = this.turn, wish = { ...this.wish };
      /* between any two steps: a breath for the page, and a rest for as long as somebody scrolls or the page is hidden */
      const go = async () => { await wait(); while (turn === this.turn && (document.hidden || performance.now() - this.touched < CALM)) await wait(60); return turn === this.turn; };
      if (!(await go())) continue; try { if (await this.app.prepare(wish, go)) this.done = JSON.stringify(wish); } catch { this.done = JSON.stringify(wish); /* the same trouble is told when the home is opened */ } }
  }
}
