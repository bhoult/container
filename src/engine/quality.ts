// Picks how much to draw. A level (low to ultra) sets the effects; within it the picture is drawn at 50 to 100 % of the screen's pixels and enlarged sharply (upscale.ts).
// With `auto` the level is guessed from the graphics chip, remembered per device, and corrected by measuring; the resolution follows the measured GPU time.
import type { Ctx, Quality } from '../state';
import type { Post } from './post';
import { LOOK, type LookSettings } from './look-settings';
import { streamInfo, streamList, streamSetup, streamTick } from './stream';
import { GpuTimer, profile } from './perf';

/** What each level means: the look's own table (sky, shadows, picture) plus the rest. Modules read `settings(ctx)` when they build things and again when the state event fires with another level. */
export interface QualitySettings extends LookSettings {
  /** most pixels the canvas gets, in millions */ maxPixels: number; /** plants throw shadows up to this distance, m */ vegShadow: number; /** distances at which plants get simpler, times this */ vegLod: number; /** share of grass and ground cover planted */ groundCover: number;
  /** room reflection cube edge */ probe: number; /** water mirror size relative to the picture; 0 = sky only */ mirror: number; /** share of rain drops and snow flakes */ drops: number; anisotropy: number;
  /** other expensive refinements, where a module has them */ extras: boolean;
}
export const QUALITY: Record<Quality, QualitySettings> = {
  low: { ...LOOK.low, maxPixels: 2.1, vegShadow: 0, vegLod: 0.4, groundCover: 0.25, probe: 128, mirror: 0, drops: 0.35, anisotropy: 2, extras: false },
  medium: { ...LOOK.medium, maxPixels: 3.7, vegShadow: 35, vegLod: 0.65, groundCover: 0.55, probe: 128, mirror: 0.35, drops: 0.65, anisotropy: 4, extras: false },
  high: { ...LOOK.high, maxPixels: 9, vegShadow: 60, vegLod: 1, groundCover: 1, probe: 256, mirror: 0.5, drops: 1, anisotropy: 8, extras: true },
  ultra: { ...LOOK.ultra, maxPixels: 34, vegShadow: 100, vegLod: 1.6, groundCover: 1.4, probe: 256, mirror: 0.75, drops: 1.3, anisotropy: 16, extras: true },
};
/** Textures: largest edge and MB of video memory for the large sizes. */
const TEX: Record<Quality, { max: number; budget: number }> = { low: { max: 1024, budget: 160 }, medium: { max: 1024, budget: 260 }, high: { max: 2048, budget: 290 }, ultra: { max: 4096, budget: 900 } };
export const settings = (ctx: Ctx) => QUALITY[ctx.quality()];
let holdFor = 0;
/** Keep the resolution as it is for a while (the switch to lines draws two pictures at once). */
export const holdQuality = (seconds: number) => { holdFor = Math.max(holdFor, seconds); };
const ORDER: Quality[] = ['low', 'medium', 'high', 'ultra'];
const STEPS = [1, 0.92, 0.84, 0.77, 0.7, 0.64, 0.58, 0.53, 0.5]; // neighbours differ by about 17 % in cost: too little to see a change of sharpness
const KEY = 'container.quality';
/** Under test (headless Chrome) `auto` means a steady `high`, so that pictures do not depend on what else the machine is doing; `?auto` in the address turns it on. */
const TEST = navigator.webdriver && !new URLSearchParams(location.search).has('auto');

/** First guess from the name of the graphics chip. */
export function guess(name: string, touch: boolean): Quality {
  const n = name.toLowerCase(); if (/swiftshader|llvmpipe|software/.test(n)) return 'low'; if (touch || /mali|adreno|powervr|videocore/.test(n)) return /apple (m|gpu)/.test(n) ? 'medium' : 'low';
  if (/rtx|radeon (rx|pro)|geforce gtx 1[06]|arc.*[ab][57]\d0|apple m\d+ (pro|max|ultra)/.test(n)) return 'high'; if (/apple|iris|arc|geforce|radeon/.test(n)) return 'medium'; return /intel|uhd|hd graphics/.test(n) ? 'low' : 'medium';
}

export class QualityControl {
  level: Quality = 'high'; /** share of the canvas width that is really drawn */ scale = 1; timer: GpuTimer; /** the profiler has the timer */ manual = false; gpu = 0; chip = '';
  /** Longest a frame may take on the GPU, ms. 60 pictures a second with room for the browser and the CPU. */ budget = 12.5;
  private w = 1; private h = 1; private W = 1; private H = 1; private dpr = 1; private post?: Post; private step = 0; private hist: number[] = []; private cool = 0; private calm = 0; private banned = new Map<number, number>(); private raised = 0; private bans = 0; private hold = 0; private t = 0; private lastRaf = 0; private refresh = 16.7; private gaps: number[] = []; private before = 0; private slow = 0;
  constructor(private ctx: Ctx) {
    this.timer = new GpuTimer(ctx.renderer); (window as any).__profile = profile; (window as any).__stream = streamInfo; (window as any).__streamList = streamList; // for tools/perf.mjs, also in the built program
    const gl = ctx.renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); this.chip = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER)); let saved: Quality | null = null; try { saved = localStorage.getItem(KEY) as Quality; } catch { /* private window */ }
    this.level = saved && ORDER.includes(saved) ? saved : guess(this.chip, matchMedia('(pointer: coarse)').matches); if (this.level === 'ultra' || TEST) this.level = 'high'; this.textures();
  }
  /** Size of the canvas on the page, in CSS pixels. */
  resize(w: number, h: number, post: Post) { this.w = w; this.h = h; this.post = post; this.size(); }
  private size() {
    if (!this.post) return; this.dpr = devicePixelRatio || 1; const max = QUALITY[this.level].maxPixels * 1e6; const k = Math.min(1, Math.sqrt(max / (this.w * this.h * this.dpr * this.dpr))) * this.dpr; const W = Math.max(1, Math.round(this.w * k)), H = Math.max(1, Math.round(this.h * k)); const r = this.ctx.renderer;
    this.W = W; this.H = H; if (r.domElement.width !== W || r.domElement.height !== H) { r.setPixelRatio(1); r.setSize(W, H, false); } // asks the canvas itself: saving a picture changes its size for a moment
    this.post.size(Math.max(2, Math.round(W * this.scale)), Math.max(2, Math.round(H * this.scale)));
  }
  /** Pixels per CSS pixel on the canvas: for line widths and other things measured on the screen. */
  get density() { return this.W / this.w; }
  /** Height of the picture that is drawn, before it is enlarged, in pixels. */
  get height() { return Math.max(2, Math.round(this.H * this.scale)); }
  /** After a change of the state. */
  apply(post: Post) {
    this.post = post; const q = this.ctx.state.quality; if (q !== 'auto') { if (q !== this.level) this.setLevel(q, 0); else if (this.step) this.setStep(0); } this.hold = this.t + 0.7; this.hist.length = 0; // loading and crossfades say nothing about the steady cost
  }
  private textures() { streamSetup({ ...TEX[this.level], anisotropy: QUALITY[this.level].anisotropy }); }
  private setLevel(l: Quality, step = this.step) { this.level = l; this.textures(); this.step = step; this.scale = STEPS[step]; this.banned.clear(); this.tried = null; this.vain = 0; this.hist.length = 0; this.hold = this.t + 1.5; this.size(); if (this.ctx.state.quality === 'auto') { try { localStorage.setItem(KEY, l); } catch { /* private window */ } this.ctx.emit('state', this.ctx.state); } }
  private setStep(s: number) { this.step = s; this.scale = STEPS[s]; this.hist.length = 0; this.gaps.length = 0; this.hold = this.t + 0.25; this.size(); }
  /** Time from picture to picture without the latest tenth, ms. */
  private pace() { const g = [...this.gaps].sort((a, b) => a - b).slice(0, Math.ceil(this.gaps.length * 0.9)); return g.reduce((a, b) => a + b, 0) / g.length; }
  private tried: { gap: number; step: number } | null = null; private vain = 0; private lateFor = 0;
  /** Another program may be busy on the same card: then our own pictures are quick and still come late. Draw fewer points until about 35 to 40 a second arrive. Where that does not help, something else is slow (the processor): back to the old size, and no new attempt for two minutes. True: no reason to draw more points. */
  private crowded(): boolean {
    if (this.gaps.length < 24 || (this.still > 1500 && !document.hasFocus())) return this.tried !== null; const gap = this.pace();
    if (this.tried) { const { gap: was, step } = this.tried; this.tried = null; if (gap > was * 0.93) { this.vain = this.t + 120; this.setStep(step); return true; } }
    if (gap > 29 && this.t > this.vain && this.step < STEPS.length - 1) { if (++this.lateFor < 2) return true; this.lateFor = 0; let s = this.step; const c = STEPS[s] ** 2; while (s < STEPS.length - 1 && s < this.step + 3 && gap * (0.25 + 0.75 * STEPS[s] ** 2 / c) > 25) s++; if (this.raised && this.t - this.raised < 20) { this.banned.set(this.step, this.t + 30 * 2 ** Math.min(4, this.bans++)); this.raised = 0; } this.tried = { gap, step: this.step }; this.setStep(s); return true; }
    this.lateFor = 0; return gap > 22;
  }
  /** Start of every frame. */
  tick(dt: number, post: Post) {
    this.t += dt; this.post = post; streamTick(performance.now() / 1000, this.ctx.scene, this.ctx.camera, this.height); if (holdFor > 0) { this.hold = Math.max(this.hold, this.t + holdFor); this.hist.length = 0; holdFor = 0; } if ((devicePixelRatio || 1) !== this.dpr) this.size(); const now = performance.now(), gap = now - this.lastRaf; this.lastRaf = now; if (gap > 1 && gap < 200) { this.gaps.push(gap); if (this.gaps.length > 40) this.gaps.shift(); }
    if (this.manual) return; if (this.timer.ok) { for (const x of this.timer.poll()) if (x.ms > 0 && x.ms < 500) this.sample(x.ms); this.timer.next(); this.timer.begin('frame'); queueMicrotask(() => { if (!this.manual) this.timer.end(); }); } else if (gap > 1 && gap < 200) this.sample(gap);
  }
  private sample(ms: number) {
    this.gpu += (ms - this.gpu) * 0.1; if (TEST || this.ctx.state.quality !== 'auto' || this.t < this.hold || this.ctx.state.wire) return; const h = this.hist; h.push(ms); if (h.length < 24) return; const g = [...h].sort((a, b) => a - b), m = g[12]; h.splice(0, 12); this.timer.ok ? this.steer(Math.min(m, g[4] * 1.3)) : this.steerByGaps(m); /* on a card that other programs use, too, most of the time measured is waiting; the quick frames show what the picture costs */
  }
  /** GPU time of the last frames: follow it. */
  private steer(ms: number) {
    const b = this.budget; if (ms > b) { this.calm = 0; if (ms < b * 1.6 && this.gaps.length >= 24 && this.pace() < 17.6) { this.cool = 0; return; } /* 60 a second arrive: fewer points would gain nothing */ if (++this.cool < 2 && ms < b * 1.6) return; this.cool = 0; if (this.raised && this.t - this.raised < 20) { this.banned.set(this.step, this.t + 30 * 2 ** Math.min(4, this.bans++)); this.raised = 0; }
      let s = this.step; const c = STEPS[s] ** 2; while (s < STEPS.length - 1 && ms * (0.25 + 0.75 * STEPS[s] ** 2 / c) > b * 0.9) s++; if (s > this.step) this.setStep(s); else if (++this.slow >= 3 && this.level !== 'low') { this.slow = 0; this.setLevel(ORDER[ORDER.indexOf(this.level) - 1], 2); } return; }
    this.cool = 0; this.slow = 0; if (this.crowded()) { this.calm = 0; return; } if (this.step > 0) { const fits = (s: number) => s >= 0 && ms * (STEPS[s] / STEPS[this.step]) ** 2 < b * 0.82 && (this.banned.get(s) ?? 0) < this.t; let s = this.step; while (fits(s - 1)) s--; /* at once as far as it goes: every step makes all pictures anew, and that is a pause */ if (s < this.step) { if (++this.calm >= 5) { this.calm = 0; this.raised = this.t; this.setStep(s); } } else this.calm = 0; return; }
    if (ms < b * 0.3 && ORDER.indexOf(this.level) < 2) { if (++this.calm >= 8) { this.calm = 0; this.setLevel(ORDER[ORDER.indexOf(this.level) + 1], 2); } } else this.calm = 0; // a much stronger chip than its name promised
  }
  /** Without a GPU timer only missed frames can be seen: lower when they pile up, and try a step up now and then, less and less often when it fails. */
  private steerByGaps(ms: number) {
    this.refresh = Math.max(6, Math.min(this.refresh, ms)); const late = ms > Math.max(18.5, this.refresh * 1.3);
    if (late) { this.calm = 0; if (this.raised && this.t - this.raised < 8) { this.banned.set(this.step, this.t + 45 * 2 ** Math.min(4, this.bans++)); this.raised = 0; } if (this.before && ms > this.before * 0.93 && this.slow++ >= 2) { this.slow = 0; if (this.level !== 'low') this.setLevel(ORDER[ORDER.indexOf(this.level) - 1]); return; } this.before = ms; if (this.step < STEPS.length - 1) this.setStep(Math.min(STEPS.length - 1, this.step + 2)); else if (this.level !== 'low') this.setLevel(ORDER[ORDER.indexOf(this.level) - 1], 3); return; }
    this.before = 0; this.slow = 0; if (this.step > 0 && ++this.calm > 20 && (this.banned.get(this.step - 1) ?? 0) < this.t) { this.calm = 0; this.raised = this.t; this.setStep(this.step - 1); }
  }
  /** Median time between frames, ms. */
  get interval() { const g = [...this.gaps].sort((a, b) => a - b); return g[g.length >> 1] ?? 0; }

  private still = 0; private pose = new Float64Array(17); private lastDraw = 0;
  /** Whether to draw at all now. Nothing is drawn on a hidden page; at 30 a second when the window is not in use and the camera rests; otherwise always, because wind, water, rain and fire move all the time. The gallery stops drawing by itself (app.paused). */
  wants(now: number): boolean {
    if (document.hidden) return false; const c = this.ctx.camera, e = c.matrixWorld.elements; let same = this.pose[16] === c.fov; for (let i = 0; i < 16; i++) if (Math.abs(this.pose[i] - e[i]) > 1e-5) { same = false; break; } if (same) this.still += now - this.lastSeen; else { this.still = 0; this.pose.set(e); this.pose[16] = c.fov; } this.lastSeen = now;
    if (this.still > 2000 && !document.hasFocus() && now - this.lastDraw < 31) return false; this.lastDraw = now; return true;
  }
  private lastSeen = 0;
}
