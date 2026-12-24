// Heightfields made offline (assets-src/world/): mountains, mesas and hills shaped by simulated erosion.
// File: gzip of  'RLF1', n (u32), cell size m (f32), lowest m (f32), metres per step (f32), number of extra planes (u32), then n*n heights u16 as row differences (all low bytes, all high bytes), then the extra planes u8 as row differences.
import { asset } from '../engine-assets';
export class Relief {
  constructor(public n: number, public cell: number, public h: Float32Array, public extra: Uint8Array[]) {}
  /** Half the edge length. */ get half() { return (this.n - 1) * this.cell / 2; }
  /** Height at a point, metres (smooth cubic). Held at the edge value outside. */
  at(x: number, z: number) {
    const n = this.n, f = this.half; let u = (x + f) / this.cell, v = (z + f) / this.cell; u = Math.min(n - 1.001, Math.max(0, u)); v = Math.min(n - 1.001, Math.max(0, v)); const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; const h = this.h;
    // cubic B-spline: no overshoot, no facets
    const w = (t: number) => [(1 - t) ** 3 / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6, t * t * t / 6]; const wx = w(a), wz = w(b); let s = 0;
    for (let q = 0; q < 4; q++) { const y = Math.min(n - 1, Math.max(0, j + q - 1)) * n; let r = 0; for (let p = 0; p < 4; p++) r += wx[p] * h[y + Math.min(n - 1, Math.max(0, i + p - 1))]; s += wz[q] * r; } return s;
  }
  /** Height on the straight lines between neighbouring points, for meshes that must meet the raw grid. One of x, z must lie on a grid line. */
  edge(x: number, z: number) { const n = this.n, u = (x + this.half) / this.cell, v = (z + this.half) / this.cell, i = Math.floor(u + 1e-6), j = Math.floor(v + 1e-6), a = Math.max(0, u - i), b = Math.max(0, v - j), h = this.h, o = j * n + i; return a > b ? h[o] + (h[o + 1] - h[o]) * a : b > 0 ? h[o] + (h[o + n] - h[o]) * b : h[o]; }
  /** Extra plane k at a point, 0..1. */
  ex(k: number, x: number, z: number) { const n = this.n, f = this.half, p = this.extra[k]; if (!p) return 0; const u = Math.min(n - 1.001, Math.max(0, (x + f) / this.cell)), v = Math.min(n - 1.001, Math.max(0, (z + f) / this.cell)); const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * n + i; return ((p[o] * (1 - a) + p[o + 1] * a) * (1 - b) + (p[o + n] * (1 - a) + p[o + n + 1] * a) * b) / 255; }
}
const cache = new Map<string, Promise<Relief>>();
export function loadRelief(name: string): Promise<Relief> {
  let p = cache.get(name); if (p) return p;
  p = (async () => {
    const r = await fetch(asset(`world/${name}`)); if (!r.ok) throw new Error(`relief ${name}: ${r.status}`); const raw = new Uint8Array(await r.arrayBuffer());
    const b = raw[0] === 0x1f && raw[1] === 0x8b ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : raw; // some servers unpack .gz themselves
    const d = new DataView(b.buffer, b.byteOffset); if (d.getUint32(0, true) !== 0x31464c52) throw new Error(`relief ${name}: not a relief file`); const n = d.getUint32(4, true), cell = d.getFloat32(8, true), lo = d.getFloat32(12, true), step = d.getFloat32(16, true), ne = d.getUint32(20, true), N = n * n; let o = 24; const h = new Float32Array(N);
    for (let j = 0; j < n; j++) { let v = 0; for (let i = 0; i < n; i++) { const k = j * n + i; v = v + (b[o + k] | b[o + N + k] << 8) & 65535; h[k] = lo + v * step; } } o += 2 * N;
    const extra: Uint8Array[] = []; for (let e = 0; e < ne; e++) { const q = new Uint8Array(N); for (let j = 0; j < n; j++) { let v = 0; for (let i = 0; i < n; i++) { const k = j * n + i; v = v + b[o + k] & 255; q[k] = v; } } extra.push(q); o += N; } const q = new Relief(n, cell, h, extra); const c = q.at(0, 0); for (let i = 0; i < N; i++) h[i] -= c; return q; // the house stands at 0
  })(); cache.set(name, p); return p;
}
