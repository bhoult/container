// Repeatable random numbers and noise for the land. Same results on every machine.
export const clamp = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** For long work in short pieces, so that the page keeps moving: `if (p.late()) await p.rest();` */
export function pace(ms = 14) { let t = performance.now(); return { late: () => performance.now() - t > ms, rest: async () => { await new Promise(f => setTimeout(f)); t = performance.now(); } }; }
/** Seeded random numbers in [0, 1). */
export function rng(seed: number) { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/** Random number in [0, 1) from two whole numbers and a seed. */
export function hash2(x: number, y: number, s = 0) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 16, 2246822519); return ((h ^ h >>> 15) >>> 0) / 4294967296; }
const P = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
{ const r = rng(7331); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; for (let i = 0; i < 256; i++) { const a = r() * Math.PI * 2; GX[i] = Math.cos(a); GY[i] = Math.sin(a); } }
/** Gradient noise, about -0.7 to 0.7, one bump per unit. */
export function noise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, X = xi & 255, Y = yi & 255; const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = P[P[X] + Y], b = P[P[X + 1] + Y], c = P[P[X] + Y + 1], d = P[P[X + 1] + Y + 1]; const n0 = GX[a] * fx + GY[a] * fy, n1 = GX[b] * (fx - 1) + GY[b] * fy, n2 = GX[c] * fx + GY[c] * (fy - 1), n3 = GX[d] * (fx - 1) + GY[d] * (fy - 1);
  const p = n0 + (n1 - n0) * u, q = n2 + (n3 - n2) * u; return p + (q - p) * v;
}
/** Sum of `oct` noises, each twice as fine and half as strong; about -1 to 1. */
export function fbm(x: number, y: number, oct = 4, gain = 0.5) { let s = 0, a = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * noise(x, y); n += a; a *= gain; const t = x * 1.6 - y * 1.2 + 17.3; y = x * 1.2 + y * 1.6 - 9.1; x = t; } return s / n * 1.5; }
/** Noise with sharp crests, 0 to 1. */
export function ridged(x: number, y: number, oct = 4, gain = 0.5) { let s = 0, a = 1, n = 0, w = 1; for (let i = 0; i < oct; i++) { let v = 1 - Math.abs(noise(x, y)) * 1.8; v = clamp(v) ** 2; s += a * v * w; n += a; w = clamp(v * 1.6); a *= gain; const t = x * 1.6 - y * 1.2 + 5.7; y = x * 1.2 + y * 1.6 + 3.9; x = t; } return s / n; }
/** Signed distance to an axis-parallel rectangle [x0, z0, x1, z1]; negative inside. */
export function rectDist(x: number, z: number, r: ArrayLike<number>) { const dx = Math.max(r[0] - x, x - r[2]), dz = Math.max(r[1] - z, z - r[3]); return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz); }
