// Textures that appear at once and get sharp afterwards. A .ktx2 file holds its smallest sizes first, so its first 50 to 90 KB are a complete picture of 256 or 512 pixels.
// Only those are fetched for a new scene (HTTP range request), about 12 MB for a home with its place instead of 90. The large sizes follow while the scene is on the screen:
// first for what is being drawn, then for the rest, one level per frame, until the memory budget is full; what has not been drawn for longest goes back to its small size.
// A server that knows no ranges sends the whole file: then everything is there at once.
import * as THREE from 'three';
import type { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';

const HEAD = 88 * 1024, HEAD_SMALL = 56 * 1024; // colour (reaches 512 pixels); normals and the rest (256)
interface Info { w: number; h: number; levels: number; scheme: number; end: number[] }
interface Part { url: string; b: Uint8Array; whole: boolean; i: Info; from: number; top: number; mips: THREE.CompressedTextureMipmap[]; fmt: number; tex: THREE.CompressedTexture }
interface Item { id: WebGLTexture; target: number; layers: number; parts: (Part | null)[]; from: number; full: boolean; busy: boolean; used: number; bytes: number; t: StreamTexture; set: string; failed: boolean }

let gl: WebGL2RenderingContext, renderer: THREE.WebGLRenderer, ktx: KTX2Loader, clock = 0; const all: Item[] = [];
const opt = { max: 4096, anisotropy: 8, budget: 500, all: false };
export type StreamOptions = Partial<typeof opt>;
/** `max`: largest edge to load, for textures asked for from now on. `anisotropy`: for all. `budget`: MB for the large sizes. `all`: no second step, for tests and pictures. */
export function streamSetup(o: StreamOptions, r?: THREE.WebGLRenderer, k?: KTX2Loader) { if (r) { renderer = r; gl = r.getContext() as WebGL2RenderingContext; } if (k) ktx = k; Object.assign(opt, o); for (const it of all) params(it); }

/** Drawn by three like any other texture; the memory behind it is ours, and reading it tells us that it is being drawn. */
class StreamTexture extends THREE.Texture {
  isExternalTexture = true; item!: Item;
  get sourceTexture() { this.item.used = clock; return this.item.id; }
  override copy(s: this) { super.copy(s); this.item = s.item; return this; }
}

const u32 = (d: DataView, o: number) => d.getUint32(o, true), u64 = (d: DataView, o: number) => Number(d.getBigUint64(o, true));
function info(b: Uint8Array): Info | null {
  if (b.length < 200 || b[1] !== 0x4b || b[5] !== 0x32) return null; const d = new DataView(b.buffer, b.byteOffset, b.length), levels = u32(d, 40), scheme = u32(d, 44); if (u32(d, 32) > 1 || u32(d, 36) !== 1 || !levels || scheme > 2 || b.length < 80 + levels * 24) return null;
  const global = u64(d, 64) + u64(d, 72); return { w: u32(d, 20), h: u32(d, 24), levels, scheme, end: Array.from({ length: levels }, (_, i) => Math.max(global, u64(d, 80 + i * 24) + u64(d, 88 + i * 24))) };
}
/** A valid file with the levels from..to-1 of the given one. The data stay where they are; only the header, the level index and (for Basis LZ) the list of slices change. */
function cut(b: Uint8Array, i: Info, from: number, to: number): ArrayBuffer {
  const o = b.slice(0, Math.max(...i.end.slice(from, to))), d = new DataView(o.buffer), n = to - from, drop = i.levels - n; d.setUint32(20, Math.max(1, i.w >> from), true); d.setUint32(24, Math.max(1, i.h >> from), true); d.setUint32(40, n, true); o.set(b.slice(80 + from * 24, 80 + to * 24), 80);
  if (i.scheme === 1 && drop) { const s = u64(d, 64), at = s + 20 * drop, head = b.slice(s, s + 20), list = b.slice(s + 20 + from * 20, s + 20 + to * 20); d.setBigUint64(72, BigInt(u64(d, 72) - 20 * drop), true); d.setBigUint64(64, BigInt(at), true); o.set(head, at); o.set(list, at + 20); }
  return o.buffer as ArrayBuffer;
}
const parse = (b: ArrayBuffer) => new Promise<THREE.CompressedTexture>((ok, no) => ktx.parse(b, ok as any, no as any));
async function bytes(url: string, from: number, to?: number, priority: RequestPriority = 'auto'): Promise<{ b: Uint8Array; part: boolean }> { const r = await fetch(url, { headers: from || to ? { Range: `bytes=${from}-${to ? to - 1 : ''}` } : {}, priority } as RequestInit); if (!r.ok) throw new Error(`${url}: ${r.status}`); return { b: new Uint8Array(await r.arrayBuffer()), part: r.status === 206 }; }

/** three's constants for compressed formats are the GL ones for linear data; these are the sRGB twins. */
const SRGB: Record<number, number> = { 0x8e8c: 0x8e8d, 0x83f0: 0x8c4c, 0x83f1: 0x8c4d, 0x83f2: 0x8c4e, 0x83f3: 0x8c4f, 0x9274: 0x9275, 0x9278: 0x9279, 0x93b0: 0x93d0 };
const PLAIN = new Set([0x8dbd, 0x9272, 0x9270]);
/** Header and all levels that fit into the first bytes. null: a kind of file that this path does not know (use the ordinary loader). */
async function open(url: string, small: boolean): Promise<Part | null> {
  let { b, part } = await bytes(url, 0, opt.all ? undefined : small ? HEAD_SMALL : HEAD); const i = info(b); if (!i) return null; const edge = Math.max(i.w, i.h); let top = 0; while (edge >> top > opt.max && top < i.levels - 1) top++;
  let from = top; if (part) { while (from < i.levels - 1 && i.end[from] > b.length) from++; if (i.end[from] > b.length || edge >> from < 64) { b = (await bytes(url, 0)).b; part = false; from = top; } }
  const tex = await parse(cut(b, i, from, i.levels)), f = tex.format as number; const fmt = tex.colorSpace === THREE.SRGBColorSpace ? SRGB[f] : SRGB[f] || PLAIN.has(f) ? f : 0; if (!fmt || !tex.isCompressedTexture) return null;
  return { url, b, whole: !part, i, from, top, mips: tex.mipmaps as THREE.CompressedTextureMipmap[], fmt, tex };
}

const bind = (it: Item, id = it.id) => renderer.state.bindTexture(it.target, id);
function params(it: Item) {
  const t = it.t, key = `${t.wrapS} ${t.wrapT} ${Math.min(t.anisotropy === 8 ? opt.anisotropy : t.anisotropy, opt.anisotropy)}`; if (it.set === key) return; it.set = key; const T = it.target, w = (x: number) => x === THREE.ClampToEdgeWrapping ? gl.CLAMP_TO_EDGE : x === THREE.MirroredRepeatWrapping ? gl.MIRRORED_REPEAT : gl.REPEAT;
  bind(it); gl.texParameteri(T, gl.TEXTURE_WRAP_S, w(t.wrapS)); gl.texParameteri(T, gl.TEXTURE_WRAP_T, w(t.wrapT)); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(T, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.max(1, Number(key.split(' ')[2])));
}
/** New GL memory for the levels from `from` down to the smallest. */
function storage(it: Item, p: Part, from: number) { const id = gl.createTexture()!; bind(it, id); const n = p.i.levels - from, w = Math.max(1, p.i.w >> from), h = Math.max(1, p.i.h >> from); if (it.layers) gl.texStorage3D(it.target, n, p.fmt, w, h, it.layers); else gl.texStorage2D(it.target, n, p.fmt, w, h); return id; }
function put(it: Item, id: WebGLTexture, base: number, p: Part, z: number, level: number, m: THREE.CompressedTextureMipmap) { bind(it, id); const d = m.data as Uint8Array<ArrayBuffer>; if (it.layers) gl.compressedTexSubImage3D(it.target, level - base, 0, 0, z, m.width, m.height, 1, p.fmt, d); else gl.compressedTexSubImage2D(it.target, level - base, 0, 0, m.width, m.height, p.fmt, d); }
/** The small version (also what a texture returns to when memory is short). */
function small(it: Item) { const ref = it.parts.find(p => p)!; const id = storage(it, ref, it.from); it.parts.forEach((p, z) => p?.mips.forEach((m, k) => { const l = p.from + k; if (l >= it.from) put(it, id, it.from, p, z, l, m); })); const old = it.id; it.id = id; it.set = ''; params(it); if (old) gl.deleteTexture(old); }
function make(parts: (Part | null)[], layers: number): StreamTexture {
  const list = parts.filter(p => p) as Part[], ref = list[0], t = new StreamTexture(); const it: Item = { id: null as any, target: layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, layers, parts, from: Math.max(...list.map(p => p.from)), full: false, busy: false, used: -1, bytes: 0, t, set: '', failed: false }; t.item = it; it.full = list.every(p => p.from === p.top);
  t.format = ref.tex.format as any; t.type = ref.tex.type; t.colorSpace = ref.tex.colorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.generateMipmaps = false; (t as any).source.data = { width: ref.i.w >> ref.top, height: ref.i.h >> ref.top, depth: layers || 1 }; if (layers) (t as any).isDataArrayTexture = true;
  small(it); if (it.full) for (const p of list) p.mips = []; for (const m of ref.mips) it.bytes += (m.data as Uint8Array).byteLength; it.bytes = size(it); all.push(it); return t;
}
/** Bytes on the GPU with all levels: these formats take a fixed number of bytes for 4 x 4 pixels. */
function size(it: Item) { const p = it.parts.find(p => p)!, per = [0x83f0, 0x83f1, 0x8c4c, 0x8c4d, 0x9274, 0x9275, 0x9270].includes(p.fmt) ? 0.5 : 1; return (p.i.w >> p.top) * (p.i.h >> p.top) * per * 4 / 3 * (it.layers || 1); }

const cache = new Map<string, Promise<THREE.Texture | null>>();
/** One texture. Resolves as soon as it can be drawn. null: not a file for this path. `fine` marks files whose first piece should be larger (colour). */
export function streamTexture(url: string, fine: boolean): Promise<THREE.Texture | null> { let p = cache.get(url); if (!p) cache.set(url, p = open(url, !fine).then(h => h && make([h], 0))); return p; }
/** Files of the same size and encoding as the layers of one array texture. `ok` tells which layers have a picture. null: none has. */
export async function streamArray(urls: (string | null)[], fine: boolean): Promise<{ tex: THREE.Texture; ok: boolean[] } | null> {
  const hs = await Promise.all(urls.map(u => u ? open(u, !fine).catch(() => null) : null)), good = hs.filter(h => h) as Part[]; if (!good.length) return null; const w = Math.min(...good.map(h => h.i.w >> h.top)); for (const h of good) while (h.i.w >> h.top > w) h.top++;
  const ref = good[0]; const parts = hs.map(h => h && h.fmt === ref.fmt && h.i.w === ref.i.w && h.i.h === ref.i.h && h.i.levels === ref.i.levels ? h : null); return { tex: make(parts, urls.length), ok: parts.map(p => !!p) };
}

// ---- the large sizes
const uploads: (() => void)[] = []; let running = 0, driven = false; const waiting: (() => void)[] = [];
const resident = () => { let n = 0; for (const it of all) if (it.full || it.busy) n += it.bytes; return n / 1e6; };
/** Call once per drawn frame. */
export function streamTick(now: number) {
  driven = true; const last = clock; clock = now; uploads.shift()?.(); if (!all.length || Math.floor(now * 4) === Math.floor(last * 4)) return; // the rest four times a second
  for (const it of all) params(it); let have = resident();
  while (running < 3) {
    let best: Item | null = null, r = -1; for (const it of all) if (!it.full && !it.busy && !it.failed) { const q = it.used < 0 ? 0 : now - it.used < 1 ? 3 + (it.layers ? 1 : 0) : 1; if (q > r) { r = q; best = it; } } if (!best || (!uploads.length && !best)) break;
    if (have + best.bytes / 1e6 > opt.budget) { if (r < 3) break; let old: Item | null = null; for (const it of all) if (it.full && !it.busy && it.from > (it.parts.find(p => p)!.top) && now - it.used > 6 && (!old || it.used < old.used)) old = it; if (!old) break; small(old); old.full = false; have -= old.bytes / 1e6; continue; }
    have += best.bytes / 1e6; void full(best);
  }
}
async function full(it: Item) {
  it.busy = true; running++; try {
    const ref = it.parts.find(p => p)!, base = ref.top; const got = await Promise.all(it.parts.map(async p => { if (!p) return null; let b = p.b; if (!p.whole) { const r = await bytes(p.url, b.length, undefined, 'low'); if (r.part) { b = new Uint8Array(p.b.length + r.b.length); b.set(p.b); b.set(r.b, p.b.length); } else b = r.b; } return p.from > p.top ? (await parse(cut(b, p.i, p.top, p.from))).mipmaps as THREE.CompressedTextureMipmap[] : []; }));
    await new Promise<void>((ok, no) => { let id: WebGLTexture; const step = (f: () => void) => uploads.push(() => { try { f(); } catch (e) { no(e); } });
      step(() => { id = storage(it, ref, base); it.parts.forEach((p, z) => p?.mips.forEach((m, k) => put(it, id, base, p, z, p.from + k, m))); });
      for (let l = ref.i.levels; l >= base; l--) it.parts.forEach((p, z) => { const m = got[z]?.[l - (p?.top ?? 0)]; if (p && m && l < p.from) step(() => put(it, id, base, p, z, l, m)); });
      step(() => { const old = it.id; it.id = id; it.set = ''; params(it); gl.deleteTexture(old); it.full = true; ok(); }); if (!driven) drive(); });
  } catch (e) { it.failed = true; } finally { it.busy = false; running--; if (!left()) waiting.splice(0).forEach(f => f()); }
}
function drive() { const f = () => { if (driven) return; uploads.shift()?.(); if (uploads.length) requestAnimationFrame(f); }; requestAnimationFrame(f); }
/** How many textures still wait for their large sizes (those that fit in the budget). */
export const left = () => running + uploads.length;
export const streamInfo = () => ({ textures: all.length, full: all.filter(i => i.full).length, busy: running, uploads: uploads.length, MB: Math.round(resident()) });
