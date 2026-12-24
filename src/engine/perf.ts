// Measures time on the GPU without waiting for it. One query runs at a time (a WebGL2 limit), so a frame is either timed as a whole or cut into named, consecutive parts.
import type * as THREE from 'three';
const TIME = 0x88bf, DISJOINT = 0x8fbb;
export class GpuTimer {
  ok: boolean; private gl: WebGL2RenderingContext; private free: WebGLQuery[] = []; private open: { q: WebGLQuery; name: string; frame: number } | null = null; private sent: { q: WebGLQuery; name: string; frame: number }[] = []; private frame = 0;
  constructor(r: THREE.WebGLRenderer) { this.gl = r.getContext() as WebGL2RenderingContext; this.ok = !!this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); }
  /** Start timing `name`; ends what was being timed. */
  begin(name: string) { if (!this.ok) return; this.end(); if (this.sent.length > 400) return; const q = this.free.pop() ?? this.gl.createQuery(); if (!q) return; this.gl.beginQuery(TIME, q); this.open = { q, name, frame: this.frame }; }
  end() { if (!this.open) return; this.gl.endQuery(TIME); this.sent.push(this.open); this.open = null; }
  next() { this.frame++; }
  /** Results that have arrived since the last call, in order. */
  poll(): { name: string; frame: number; ms: number }[] {
    const out: { name: string; frame: number; ms: number }[] = []; if (!this.sent.length) return out; const gl = this.gl; const bad = gl.getParameter(DISJOINT);
    while (this.sent.length && gl.getQueryParameter(this.sent[0].q, gl.QUERY_RESULT_AVAILABLE)) { const s = this.sent.shift()!; if (!bad) out.push({ name: s.name, frame: s.frame, ms: gl.getQueryParameter(s.q, gl.QUERY_RESULT) / 1e6 }); this.free.push(s.q); } return out;
  }
}
/** Times every pass of the picture for `frames` frames: { pass: ms }, each the limit of its best tenth, and `usual`: the middle one of the totals. For tools/perf.mjs and curiosity (window.__perf(app)). */
export async function profile(app: any, frames = 60): Promise<Record<string, number>> {
  const t: GpuTimer = app.quality.timer, r = app.renderer as THREE.WebGLRenderer, passes = (app.post.composer?.passes ?? []) as any[]; if (!t.ok) return {}; app.quality.manual = true; t.end();
  const undo: (() => void)[] = []; const wrap = (o: any, k: string, before: () => void, after?: () => void) => { const own = Object.prototype.hasOwnProperty.call(o, k), f = o[k]; o[k] = function (...a: any[]) { before(); const v = f.apply(this, a); after?.(); return v; }; undo.push(() => { if (own) o[k] = f; else delete o[k]; }); };
  let cur = ''; const go = (n: string) => { cur = n; t.begin(n); }; wrap(app, 'frame', () => { t.next(); go('update'); }, () => t.end()); for (const p of passes) wrap(p, 'render', () => go(p.name || 'pass')); if (app.post.mark) { const f = app.post.mark; app.post.mark = (n: string) => go(n); undo.push(() => { app.post.mark = f; }); } wrap(r.shadowMap, 'render', () => { (r.shadowMap as any).__was = cur; t.begin('shadow'); }, () => t.begin((r.shadowMap as any).__was)); if (app.wire?.render) wrap(app.wire, 'render', () => go(app.state.wire ? 'wire' : cur));
  const sum = new Map<number, Record<string, number>>(); const take = () => { for (const x of t.poll()) { let s = sum.get(x.frame); if (!s) sum.set(x.frame, s = {}); s[x.name] = (s[x.name] ?? 0) + x.ms; } }; for (let i = 0; i < frames; i++) { await new Promise(requestAnimationFrame); take(); } undo.reverse().forEach(f => f()); for (let i = 0; i < 6; i++) { await new Promise(requestAnimationFrame); take(); } app.quality.manual = false;
  const out: Record<string, number> = {}; const one = [...sum.values()].slice(3, -1), all: Record<string, number>[] = []; for (let i = 0; i + 1 < one.length; i++) { const p: Record<string, number> = {}; for (const f of [one[i], one[i + 1]]) for (const k in f) p[k] = (p[k] ?? 0) + f[k] / 2; all.push(p); } // pairs, because the two sun shadow maps take turns
  const names = new Set(all.flatMap(s => Object.keys(s))); const at = (a: number[], q: number) => a.sort((x, y) => x - y)[Math.floor(a.length * q)] ?? 0; // the best tenth: other programs on the same card only ever add time
  for (const n of names) out[n] = +at(all.map(s => s[n] ?? 0), 0.1).toFixed(3); const sums = all.map(s => Object.values(s).reduce((x, y) => x + y, 0)); out.total = +at(sums, 0.1).toFixed(3); out.usual = +at(sums, 0.5).toFixed(3); return out;
}
