// Textures that appear at once and get sharp afterwards. A .ktx2 file holds its smallest sizes first, so the first 50 to 90 KB are a complete picture of 256 or 512 pixels.
// Those are fetched first (HTTP range request); the scene is shown with them, and the large sizes follow in the background and go into the same texture, one per frame.
// A home and its place need about 10 MB this way instead of 100 before the tour can start. A server that knows no ranges sends the whole file: then everything is there at once.
import * as THREE from 'three';
import type { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';

const HEAD = 88 * 1024, HEAD_SMALL = 56 * 1024; // colour (reaches 512 pixels); normals and the rest (256)
interface Job { url: string; at: number; head: Uint8Array; from: number; keep: number; put: (level: number, m: THREE.CompressedTextureMipmap) => void; done: () => void; rank: number }
let gl: WebGL2RenderingContext, renderer: THREE.WebGLRenderer, ktx: KTX2Loader, maxSize = 4096, aniso = 8, whole = false;
/** Largest edge to load (saves memory on small devices) and anisotropy, for textures asked for from now on. `all` = no second step: for tests and pictures. */
export function streamSetup(r: THREE.WebGLRenderer, k: KTX2Loader, o: { max?: number; anisotropy?: number; all?: boolean } = {}) { renderer = r; ktx = k; gl = r.getContext() as WebGL2RenderingContext; maxSize = o.max ?? maxSize; aniso = Math.min(o.anisotropy ?? aniso, r.capabilities.getMaxAnisotropy()); whole = o.all ?? whole; }

const u32 = (d: DataView, o: number) => d.getUint32(o, true), u64 = (d: DataView, o: number) => Number(d.getBigUint64(o, true));
interface Info { w: number; h: number; levels: number; scheme: number; end: number[] }
function info(b: Uint8Array): Info | null { if (b.length < 200 || b[1] !== 0x4b || b[5] !== 0x32) return null; const d = new DataView(b.buffer, b.byteOffset, b.length), levels = u32(d, 40); if (u32(d, 32) > 1 || u32(d, 36) !== 1 || !levels || b.length < 80 + levels * 24) return null; const sgd = u64(d, 64) + u64(d, 72); return { w: u32(d, 20), h: u32(d, 24), levels, scheme: u32(d, 44), end: Array.from({ length: levels }, (_, i) => Math.max(sgd, u64(d, 80 + i * 24) + u64(d, 88 + i * 24))) }; }
/** A valid KTX2 file with levels from..to-1 of the given one. Bytes stay where they are, only the header, the level index and (for Basis LZ) the list of slices change. */
function cut(b: Uint8Array, i: Info, from: number, to: number): ArrayBuffer {
  const o = b.slice(0, Math.max(...i.end.slice(from, to))), d = new DataView(o.buffer), n = to - from, drop = i.levels - n; d.setUint32(20, Math.max(1, i.w >> from), true); d.setUint32(24, Math.max(1, i.h >> from), true); d.setUint32(40, n, true); o.set(b.slice(80 + from * 24, 80 + to * 24), 80);
  if (i.scheme === 1 && drop) { const s = u64(d, 64), at = s + 20 * drop; const head = b.slice(s, s + 20), list = b.slice(s + 20 + from * 20, s + 20 + to * 20); o.set(head, at); o.set(list, at + 20); d.setBigUint64(64, BigInt(at), true); d.setBigUint64(72, BigInt(u64(d, 72) - 20 * drop), true); } return o.buffer as ArrayBuffer;
}
const parse = (b: ArrayBuffer) => new Promise<THREE.CompressedTexture>((ok, no) => ktx.parse(b, ok as any, no as any));
async function bytes(url: string, from: number, to?: number, priority: RequestPriority = 'auto'): Promise<{ b: Uint8Array; part: boolean }> { const r = await fetch(url, { headers: from || to ? { Range: `bytes=${from}-${to ? to - 1 : ''}` } : {}, priority } as RequestInit); if (!r.ok) throw new Error(`${url}: ${r.status}`); return { b: new Uint8Array(await r.arrayBuffer()), part: r.status === 206 }; }

/** three's constants for compressed formats are the GL ones for linear data; these are the sRGB twins. */
const SRGB: Record<number, number> = { 0x8e8c: 0x8e8d, 0x83f0: 0x8c4c, 0x83f1: 0x8c4d, 0x83f2: 0x8c4e, 0x83f3: 0x8c4f, 0x9274: 0x9275, 0x9278: 0x9279, 0x93b0: 0x93d0 };
const plain = new Set([0x8dbd, 0x9272, 0x9270]);
interface Head { b: Uint8Array; i: Info; tex: THREE.CompressedTexture; from: number; top: number; fmt: number; all: boolean }
/** First step of a file: header and all levels that fit into the first bytes. null: not a file for this path (use the ordinary loader). */
async function head(url: string, small: boolean): Promise<Head | null> {
  const { b, part } = await bytes(url, 0, whole ? undefined : small ? HEAD_SMALL : HEAD); const i = info(b); if (!i || (i.scheme !== 1 && i.scheme !== 2 && i.scheme !== 0)) return null; let top = 0; while (Math.max(i.w, i.h) >> top > maxSize && top < i.levels - 1) top++;
  let from = top; if (part) { while (from < i.levels - 1 && i.end[from] > b.length) from++; if (i.end[from] > b.length || Math.max(i.w, i.h) >> from < 64) { const n = await bytes(url, 0); return build(n.b, i, top, top, true); } } return build(b, i, from, top, from === top);
}
async function build(b: Uint8Array, i: Info, from: number, top: number, all: boolean): Promise<Head | null> { const tex = await parse(cut(b, i, from, i.levels)); const f = tex.format as number, srgb = tex.colorSpace === THREE.SRGBColorSpace; const fmt = srgb ? SRGB[f] : SRGB[f] || plain.has(f) ? f : 0; return fmt && tex.isCompressedTexture ? { b, i, tex, from, top, fmt, all } : null; }

function params(t: THREE.Texture, target: number) { const w = (x: THREE.Wrapping) => x === THREE.ClampToEdgeWrapping ? gl.CLAMP_TO_EDGE : x === THREE.MirroredRepeatWrapping ? gl.MIRRORED_REPEAT : gl.REPEAT; gl.texParameteri(target, gl.TEXTURE_WRAP_S, w(t.wrapS)); gl.texParameteri(target, gl.TEXTURE_WRAP_T, w(t.wrapT)); gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(target, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(t.anisotropy, aniso)); }
/** three draws it like any other texture; the memory behind it is ours. */
function shell(h: Head, target: number, layers: number) {
  const { i, top, fmt } = h, levels = i.levels - top, id = gl.createTexture()!; renderer.state.bindTexture(target, id); const w = Math.max(1, i.w >> top), hh = Math.max(1, i.h >> top); if (layers) gl.texStorage3D(target, levels, fmt, w, hh, layers); else gl.texStorage2D(target, levels, fmt, w, hh); gl.texParameteri(target, gl.TEXTURE_BASE_LEVEL, h.from - top); gl.texParameteri(target, gl.TEXTURE_MAX_LEVEL, levels - 1);
  const t = new THREE.ExternalTexture(id as any) as THREE.ExternalTexture & { stream: any }; t.format = h.tex.format as any; t.type = h.tex.type; t.colorSpace = h.tex.colorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.generateMipmaps = false; (t as any).source.data = { width: w, height: hh, depth: layers || 1 };
  if (layers) (t as any).isDataArrayTexture = true; params(t, target); setTimeout(() => { renderer.state.bindTexture(target, id); params(t, target); }); return { t, id }; // again when the caller has set wrapping and so on
}
const cache = new Map<string, Promise<THREE.Texture | null>>();
/** Load one texture in two steps. Resolves with the first; null when the file is of a kind this path does not know. */
export function streamTexture(url: string, small: boolean, rank = 1): Promise<THREE.Texture | null> {
  let p = cache.get(url); if (p) return p; p = (async () => {
    const h = await head(url, small); if (!h) return null; const T = gl.TEXTURE_2D; const { t, id } = shell(h, T, 0); const put = (l: number, m: THREE.CompressedTextureMipmap) => { renderer.state.bindTexture(T, id); gl.compressedTexSubImage2D(T, l - h.top, 0, 0, m.width, m.height, h.fmt, m.data as Uint8Array<ArrayBuffer>); };
    h.tex.mipmaps!.forEach((m, k) => put(h.from + k, m as THREE.CompressedTextureMipmap)); if (!h.all) push({ url, at: h.b.length, head: h.b, from: h.top, keep: h.from, rank, put, done: () => { renderer.state.bindTexture(T, id); gl.texParameteri(T, gl.TEXTURE_BASE_LEVEL, 0); } }, h.i); return t;
  })(); cache.set(url, p); return p;
}
/** Several files of the same size and encoding as the layers of one array texture; null or unusable files leave their layer grey (`ok` tells). */
export async function streamArray(urls: (string | null)[], small: boolean, rank = 0): Promise<{ tex: THREE.Texture; ok: boolean[] } | null> {
  const hs = await Promise.all(urls.map(u => u ? head(u, small).catch(() => null) : null)); const good = hs.filter(h => h) as Head[]; if (!good.length) return null; const w = Math.min(...good.map(h => h.i.w >> h.top)); for (const h of good) while (h.i.w >> h.top > w) h.top++; const ref = good[0], ok = hs.map(h => !!h && h.fmt === ref.fmt && h.i.w >> h.top === w && h.i.w === h.i.h && h.i.levels - h.top === ref.i.levels - ref.top); const list = hs.filter((_, k) => ok[k]) as Head[];
  const T = gl.TEXTURE_2D_ARRAY, start = Math.max(...list.map(h => Math.max(h.from, h.top) - h.top)); const { t, id } = shell({ ...ref, from: ref.top + start }, T, urls.length); let left = 0; hs.forEach((h, z) => { if (!h || !ok[z]) return;
    const put = (l: number, m: THREE.CompressedTextureMipmap) => { renderer.state.bindTexture(T, id); gl.compressedTexSubImage3D(T, l - h.top, 0, 0, z, m.width, m.height, 1, h.fmt, m.data as Uint8Array<ArrayBuffer>); }; h.tex.mipmaps!.forEach((m, k) => { if (h.from + k >= h.top) put(h.from + k, m as THREE.CompressedTextureMipmap); });
    if (!h.all && h.from > h.top) { left++; push({ url: urls[z]!, at: h.b.length, head: h.b, from: h.top, keep: h.from, rank, put, done: () => { if (--left === 0) { renderer.state.bindTexture(T, id); gl.texParameteri(T, gl.TEXTURE_BASE_LEVEL, 0); } } }, h.i); } }); return { tex: t, ok };
}

// ---- second step
const jobs: { j: Job; i: Info }[] = []; let running = 0, open = false, timer = 0; const uploads: (() => void)[] = []; let pumping = false; const waiting: (() => void)[] = [];
function push(j: Job, i: Info) { jobs.push({ j, i }); if (open) next(); else { clearTimeout(timer); timer = window.setTimeout(streamGo, 6000); } } // nobody called streamGo: go on by itself
/** The scene is on the screen: fetch the large sizes now. */
export function streamGo() { open = true; next(); }
/** Something new is loading: its first step comes before the large sizes of what is there already. */
export function streamHold() { open = false; clearTimeout(timer); timer = window.setTimeout(streamGo, 30000); }
/** Resolves when everything asked for so far has its full size. */
export function streamDone(): Promise<void> { if (!jobs.length && !running && !uploads.length) return Promise.resolve(); streamGo(); return new Promise(r => waiting.push(r)); }
export const streamLeft = () => jobs.length + running + uploads.length;
function next() {
  while (open && running < 3 && jobs.length) { let k = 0; for (let n = 1; n < jobs.length; n++) if (jobs[n].j.rank < jobs[k].j.rank) k = n; const { j, i } = jobs.splice(k, 1)[0]; running++; void full(j, i).catch(() => {}).finally(() => { running--; next(); idle(); }); }
}
async function full(j: Job, i: Info) {
  const { b, part } = await bytes(j.url, j.at, undefined, 'low'); let all = b; if (part) { all = new Uint8Array(j.at + b.length); all.set(j.head); all.set(b, j.at); } const t = await parse(cut(all, i, j.from, j.keep)); const m = t.mipmaps as THREE.CompressedTextureMipmap[]; await new Promise<void>(ok => { for (let k = m.length - 1; k >= 0; k--) uploads.push(() => { j.put(j.from + k, m[k]); if (k === 0) { j.done(); ok(); } }); pump(); });
}
function pump() { if (pumping) return; pumping = true; const f = () => { const t = performance.now(); do uploads.shift()?.(); while (uploads.length && performance.now() - t < 1); if (uploads.length) requestAnimationFrame(f); else { pumping = false; idle(); } }; requestAnimationFrame(f); }
function idle() { if (!jobs.length && !running && !uploads.length) waiting.splice(0).forEach(f => f()); }
