// The move from picture to place. A picture lies over the 3D view; it grows from its card, waits for the home, then gives way to a live view taken from the same spot.
import { calm, frames, h, svg } from './dom';
import { axo } from './axo';
import type { Cam, Summary } from './summary';

export const ASPECT = 1.6; type R = { x: number; y: number; w: number; h: number };
const ease = (t: number) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const cover = (w: number, h: number) => Math.max(w, h * ASPECT);
/** Vertical field of view that shows in the window just what the picture shows when it covers the window. */
export function coverFov(c: Cam) { const a = innerWidth / innerHeight; return a <= ASPECT ? c.fov : 2 * Math.atan(Math.tan(c.fov * Math.PI / 360) * ASPECT / a) * 180 / Math.PI; }

export class Stage {
  private img = h('img', { alt: '', draggable: 'false' /* a drag on it takes the camera */ }); private clip = h('div', { class: 'clip' }, this.img); private sign = h('div', { class: 'loading', role: 'status' }); private still = h('canvas'); el = h('div', { class: 'stage', hidden: true }, this.clip, this.still, this.sign); private timer = 0;
  constructor() { this.still.hidden = true; document.body.append(this.el); }
  get up() { return !this.el.hidden; }
  private src(small: string | null, large: string | null) { this.img.removeAttribute('src'); this.clip.classList.toggle('blank', !small); if (!small) return; this.img.src = small; if (large) { const i = new Image(); i.src = large; void i.decode().then(() => { if (this.img.src === new URL(small, document.baseURI).href) this.img.src = large; }).catch(() => {}); } }
  private lay() { const W = innerWidth, H = innerHeight, c = cover(W, H); Object.assign(this.img.style, { width: `${c}px`, height: `${c / ASPECT}px` }); return this.pose({ x: 0, y: 0, w: W, h: H }); }
  /** Transforms only, so that the move stays smooth while the home is being built on the main thread. */
  private pose(r: R): [string, string] { const W = innerWidth, H = innerHeight, sx = r.w / W, sy = r.h / H, c = cover(r.w, r.h), s = c / cover(W, H); return [`translate(${r.x}px,${r.y}px) scale(${sx},${sy})`, `translate(${(r.w - c) / 2 / sx}px,${(r.h - c / ASPECT) / 2 / sy}px) scale(${s / sx},${s / sy})`]; }
  private async run(a: R, b: R, ms: number) {
    const N = 40, k = Array.from({ length: N + 1 }, (_, i) => { const t = ease(i / N); return this.pose({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), w: mix(a.w, b.w, t), h: mix(a.h, b.h, t) }); }); const o = { duration: ms, fill: 'both' as const };
    const p = [this.clip.animate(k.map(v => ({ transform: v[0] })), o), this.img.animate(k.map(v => ({ transform: v[1] })), o)]; await Promise.all(p.map(x => x.finished)).catch(() => {}); return p;
  }
  private rect(e: Element): R { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }
  /** Show a home's picture over everything, growing out of `from` if given. */
  async show(small: string | null, large: string | null, from: Element | null) {
    this.el.getAnimations({ subtree: true }).forEach(a => a.cancel()); this.src(small, large); this.still.hidden = true; this.clip.style.visibility = ''; this.el.classList.remove('under'); this.el.hidden = false; const [c, i] = this.lay(); this.clip.style.transform = c; this.img.style.transform = i;
    if (from && !calm()) { const p = await this.run(this.rect(from), { x: 0, y: 0, w: innerWidth, h: innerHeight }, 720); p.forEach(a => a.cancel()); } else await this.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: calm() ? 150 : 420, easing: 'ease' }).finished.catch(() => {});
  }
  /** Shrink back into the card. */
  async shrink(to: Element | null) { this.quiet(); if (to && !calm()) (await this.run({ x: 0, y: 0, w: innerWidth, h: innerHeight }, this.rect(to), 620)).forEach(a => { this.el.hidden = true; a.cancel(); }); else { await this.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 }).finished.catch(() => {}); this.el.hidden = true; } }
  /** Lay the current frame over the view, so that a change that needs loading is never seen half done. `draw` must draw a frame. */
  freeze(view: HTMLCanvasElement, draw: () => void) { draw(); const k = Math.min(1, 1920 / view.width); this.still.width = view.width * k; this.still.height = view.height * k; this.still.getContext('2d')!.drawImage(view, 0, 0, this.still.width, this.still.height); this.still.hidden = false; this.clip.style.visibility = 'hidden'; this.el.classList.add('under'); this.el.hidden = false; }
  /** Give way to the live view. */
  async lift(ms = 900) { this.quiet(); await frames(2); await this.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calm() ? 200 : ms, easing: 'cubic-bezier(.4,0,.3,1)' }).finished.catch(() => {}); this.el.hidden = true; this.still.hidden = true; this.clip.style.visibility = ''; this.el.classList.remove('under'); }
  /** Quiet sign of progress: the home's containers fill in one after the other, a line runs along the foot, and a few words say what is happening. It shows only when loading takes a moment. */
  progress(s: Summary | null, label: string, place: string) { this.quiet(); this.f = 0; this.place = place; this.word.textContent = this.now(); this.timer = window.setTimeout(() => { this.sign.replaceChildren(...(s ? [svg(axo(s, 0.42, 'rem', 'fillup'))] : []), h('p', null, h('b', null, label), this.word), h('i', { class: 'line', 'aria-hidden': 'true' })); this.sign.classList.add('on'); }, 850); this.at(0); }
  private f = 0; private place = ''; private word = h('span');
  private now() { return this.f < 0.18 ? 'Fetching walls and furniture' : this.f < 0.86 ? `Preparing the ${this.place}` : 'Setting the light'; }
  /** Never backwards. The line's own slow transition carries it over the moments in which nothing is reported. */
  at(f: number) { this.f = Math.max(this.f, f); this.sign.style.setProperty('--f', this.f.toFixed(3)); const w = this.now(); if (this.word.textContent !== w) this.word.textContent = w; }
  quiet() { clearTimeout(this.timer); this.sign.classList.remove('on'); }
}
