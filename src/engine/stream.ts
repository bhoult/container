// Textures that appear at once and get sharp afterwards. A .ktx2 file holds its smallest sizes first, so its first 50 to 90 KB are a complete picture of 256 or 512 pixels.
// Only those are fetched for a new scene (HTTP range request). From the distance of everything that uses a texture we know how sharp it has to be: what the first view needs is loaded before
// it is shown, the rest follows, nearest first, so that the next rooms are ready before the camera gets there. A size that arrives while its texture is on the screen is faded in.
// All sizes together stay within a memory budget; what has not been drawn for some time goes back to its first size when room is needed.
// A server that knows no ranges sends the whole file: then everything is there at once.
// The published site (tools/web.mjs) has every size as a file of its own instead, because Cloudflare's static hosting knows no ranges: <file>.head is the first piece, <file>.0 the largest size.
import * as THREE from 'three';
import type { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';

const HEAD = 88 * 1024, HEAD_SMALL = 56 * 1024; // first piece: colour (reaches 512 pixels), normals and the rest (256)
const PIECES = import.meta.env.VITE_PIECES === '1';
const FADE = 0.8; // seconds
interface Info { w: number; h: number; levels: number; scheme: number; /** level 0 is this level of the file */ first: number; off: number[]; len: number[]; global: number; meta: number }
interface Part { url: string; meta: Uint8Array; i: Info; /** compressed sizes that are here, by level */ data: Map<number, Uint8Array>; /** smallest number in `data` */ have: number; fmt: number }
interface Item { id: WebGLTexture; target: number; layers: number; parts: (Part | null)[]; t: StreamTexture; url: string; /** sharpest level on the GPU; level of the first piece */ level: number; base: number; busy: boolean; failed: boolean; used: number; want: number; /** the level that would do for looking at it from close by */ soon: number; near: number; fade: number; set: string }

let gl: WebGL2RenderingContext, renderer: THREE.WebGLRenderer, ktx: KTX2Loader, clock = 0; const all: Item[] = [];
const opt = { max: 2048, anisotropy: 8, budget: 300, all: false, alone: true };
const CLOSE = 1.1; // metres: as near as the tour and people walking about usually come to a wall or a piece of furniture
/** `max`: largest edge, for textures asked for from now on. `anisotropy`: for all. `budget`: MB on the GPU. `all`: full size at once, for tests and pictures. `alone`: a page without the program's frame loop, so nobody will ask for larger sizes. */
export function streamSetup(o: Partial<typeof opt>, r?: THREE.WebGLRenderer, k?: KTX2Loader) { if (r) { renderer = r; gl = r.getContext() as WebGL2RenderingContext; } if (k) ktx = k; Object.assign(opt, o); for (const it of all) params(it); }

/** Drawn by three like any other texture; the memory behind it is ours, and reading it tells us that it is being drawn. */
class StreamTexture extends THREE.Texture {
  isExternalTexture = true; item!: Item;
  get sourceTexture() { this.item.used = clock; return this.item.id; }
  override copy(s: this) { super.copy(s); this.item = s.item; return this; }
}

// ---- files
const u32 = (d: DataView, o: number) => d.getUint32(o, true), u64 = (d: DataView, o: number) => Number(d.getBigUint64(o, true));
function info(b: Uint8Array): Info | null {
  if (b.length < 200 || b[1] !== 0x4b || b[5] !== 0x32) return null; const d = new DataView(b.buffer, b.byteOffset, b.length), levels = u32(d, 40), scheme = u32(d, 44); if (u32(d, 32) > 1 || u32(d, 36) !== 1 || !levels || scheme > 2 || b.length < 80 + levels * 24) return null;
  const off: number[] = [], len: number[] = []; for (let i = 0; i < levels; i++) { off.push(u64(d, 80 + i * 24)); len.push(u64(d, 88 + i * 24)); if (i && off[i] >= off[i - 1]) return null; } return { w: u32(d, 20), h: u32(d, 24), levels, scheme, first: 0, off, len, global: u64(d, 64), meta: off[levels - 1] };
}
/** The same file without its n largest levels. */
const trim = (i: Info, n: number): Info => ({ ...i, w: Math.max(1, i.w >> n), h: Math.max(1, i.h >> n), levels: i.levels - n, first: i.first + n, off: i.off.slice(n), len: i.len.slice(n) });
/** A valid file with the levels from `from` down to the smallest. */
function pack(p: Part, from: number): ArrayBuffer {
  const { i, meta } = p, n = i.levels - from, drop = i.first + from, pad = (x: number) => i.scheme ? x : x + 15 & ~15; let size = pad(meta.length); for (let l = i.levels - 1; l >= from; l--) size += pad(i.len[l]); const o = new Uint8Array(size), d = new DataView(o.buffer), m = new DataView(meta.buffer, meta.byteOffset, meta.length); o.set(meta);
  d.setUint32(20, Math.max(1, i.w >> from), true); d.setUint32(24, Math.max(1, i.h >> from), true); d.setUint32(40, n, true); let at = pad(meta.length);
  for (let l = i.levels - 1; l >= from; l--) { const e = 80 + (l - from) * 24; d.setBigUint64(e, BigInt(at), true); d.setBigUint64(e + 8, BigInt(i.len[l]), true); d.setBigUint64(e + 16, m.getBigUint64(80 + (i.first + l) * 24 + 16, true), true); o.set(p.data.get(l)!, at); at += pad(i.len[l]); }
  if (i.scheme === 1 && drop) { const s = i.global, to = s + 20 * drop; o.set(meta.slice(s, s + 20), to); /* the list of slices for the levels we keep stands in its place already */ d.setBigUint64(64, BigInt(to), true); d.setBigUint64(72, BigInt(u64(m, 72) - 20 * drop), true); } return o.buffer;
}
const parse = (b: ArrayBuffer) => new Promise<THREE.CompressedTexture>((ok, no) => ktx.parse(b, ok as any, no as any));
async function bytes(url: string, from: number, to?: number, priority: RequestPriority = 'auto'): Promise<{ b: Uint8Array; part: boolean }> {
  const get = async (cache: RequestCache) => { const r = await fetch(url, { headers: from || to ? { Range: `bytes=${from}-${to ? to - 1 : ''}` } : {}, priority, cache } as RequestInit); return { r, b: r.ok ? new Uint8Array(await r.arrayBuffer()) : null! }; };
  const { r, b } = await get('default').catch(() => get('no-store')); /* the browser's cache now and then fails to read a file that came in pieces: then past the cache */ if (!r.ok) throw new Error(String(r.status)); return { b, part: r.status === 206 };
}
function keep(p: Part, b: Uint8Array, start: number) { for (let l = p.have - 1; l >= 0; l--) { const a = p.i.off[l] - start; if (a < 0 || a + p.i.len[l] > b.length) break; p.data.set(l, b.slice(a, a + p.i.len[l])); p.have = l; } }

/** three's constants for compressed formats are the GL ones for linear data; these are the sRGB twins. */
const SRGB: Record<number, number> = { 0x8e8c: 0x8e8d, 0x83f0: 0x8c4c, 0x83f1: 0x8c4d, 0x83f2: 0x8c4e, 0x83f3: 0x8c4f, 0x9274: 0x9275, 0x9278: 0x9279, 0x93b0: 0x93d0 };
const PLAIN = new Set([0x8dbd, 0x9272, 0x9270]), HALF = new Set([0x83f0, 0x83f1, 0x8c4c, 0x8c4d, 0x9274, 0x9275, 0x9270]);
interface Opened { p: Part; tex: THREE.CompressedTexture }
/** First piece of a file. null: a kind of file that this path does not know (use the ordinary loader). */
async function open(url: string, fine: boolean): Promise<Opened | null> {
  let { b, part } = await (PIECES && !opt.all ? bytes(`${url}.head`, 0) : bytes(url, 0, opt.all ? undefined : fine ? HEAD : HEAD_SMALL)); let i = info(b); if (!i) return null; if (PIECES) part = i.off[0] + i.len[0] > b.length; if (part && (i.off[i.levels - 1] + i.len[i.levels - 1] > b.length || i.levels < 3)) { b = (await bytes(url, 0)).b; part = false; }
  let n = 0; while (Math.max(i.w, i.h) >> n > opt.max && n < i.levels - 1) n++; if (n) i = trim(i, n); const p: Part = { url, meta: b.slice(0, i.meta), i, data: new Map(), have: i.levels, fmt: 0 }; keep(p, b, 0); if (p.have === i.levels) return null;
  const tex = await parse(pack(p, p.have)), f = tex.format as number; p.fmt = tex.colorSpace === THREE.SRGBColorSpace ? SRGB[f] : SRGB[f] || PLAIN.has(f) ? f : 0; return p.fmt && tex.isCompressedTexture ? { p, tex } : null;
}

// ---- memory
const bind = (it: Item, id = it.id) => renderer.state.bindTexture(it.target, id);
function params(it: Item) {
  const t = it.t, an = Math.max(1, Math.min(t.anisotropy === 8 ? opt.anisotropy : t.anisotropy, opt.anisotropy)), lod = Math.max(0, it.fade), key = `${t.wrapS} ${t.wrapT} ${an} ${lod}`; if (it.set === key) return; it.set = key; const T = it.target, w = (x: number) => x === THREE.ClampToEdgeWrapping ? gl.CLAMP_TO_EDGE : x === THREE.MirroredRepeatWrapping ? gl.MIRRORED_REPEAT : gl.REPEAT;
  bind(it); gl.texParameteri(T, gl.TEXTURE_WRAP_S, w(t.wrapS)); gl.texParameteri(T, gl.TEXTURE_WRAP_T, w(t.wrapT)); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameterf(T, gl.TEXTURE_MIN_LOD, lod); const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(T, x.TEXTURE_MAX_ANISOTROPY_EXT, an);
}
const ref = (it: Item) => it.parts.find(p => p)!;
/** New GL memory for the levels from `from` down to the smallest. */
function storage(it: Item, from: number) { const id = gl.createTexture()!, p = ref(it), n = p.i.levels - from, w = Math.max(1, p.i.w >> from), h = Math.max(1, p.i.h >> from); bind(it, id); if (it.layers) gl.texStorage3D(it.target, n, p.fmt, w, h, it.layers); else gl.texStorage2D(it.target, n, p.fmt, w, h); return id; }
function put(it: Item, id: WebGLTexture, l: number, z: number, m: THREE.CompressedTextureMipmap) { bind(it, id); const d = m.data as Uint8Array<ArrayBuffer>, f = ref(it).fmt; if (it.layers) gl.compressedTexSubImage3D(it.target, l, 0, 0, z, m.width, m.height, 1, f, d); else gl.compressedTexSubImage2D(it.target, l, 0, 0, m.width, m.height, f, d); }
/** MB with the levels from l on: these formats take a fixed number of bytes for 4 x 4 pixels. */
const size = (it: Item, l: number) => { const p = ref(it); return (p.i.w >> l) * (p.i.h >> l) * (HALF.has(p.fmt) ? 0.5 : 1) * 4 / 3 * (it.layers || 1) / 1e6; };
function make(list: (Opened | null)[], layers: number, url: string): StreamTexture {
  const good = list.filter(o => o) as Opened[], { p, tex } = good[0], t = new StreamTexture(), level = Math.max(...good.map(o => o.p.have)); const it: Item = { id: null as any, target: layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, layers, parts: list.map(o => o && o.p), t, url, level, base: level, busy: false, failed: false, used: -1, want: 0, soon: 0, near: 1e3, fade: 0, set: '' }; t.item = it;
  t.format = tex.format as any; t.type = tex.type; t.colorSpace = tex.colorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.generateMipmaps = false; (t as any).source.data = { width: p.i.w, height: p.i.h, depth: layers || 1 }; if (layers) (t as any).isDataArrayTexture = true;
  it.id = storage(it, level); list.forEach((o, z) => o?.tex.mipmaps!.forEach((m, k) => { const l = o.p.have + k - level; if (l >= 0) put(it, it.id, l, z, m as THREE.CompressedTextureMipmap); })); params(it); if (level === 0) for (const o of good) o.p.data.clear(); all.push(it); if (!timer) timer = window.setTimeout(alone, 3000); return t;
}

const cache = new Map<string, Promise<THREE.Texture | null>>();
/** One texture. Resolves as soon as it can be drawn. null: not a file for this path. `fine`: a larger first piece (colour). */
export function streamTexture(url: string, fine: boolean): Promise<THREE.Texture | null> { let p = cache.get(url); if (!p) { cache.set(url, p = open(url, fine).then(o => o && make([o], 0, url))); p.catch(() => { cache.delete(url); }); /* the next one tries again */ } return p; }
/** Files of the same encoding as the layers of one array texture; larger ones are cut to the size of the smallest. `ok` tells which layers have a picture. null: none has. */
export async function streamArray(urls: (string | null)[], fine: boolean): Promise<{ tex: THREE.Texture; ok: boolean[] } | null> {
  const list = await Promise.all(urls.map(u => u ? open(u, fine).catch(() => null) : null)), good = list.filter(o => o) as Opened[]; if (!good.length) return null; const w = Math.min(...good.map(o => o.p.i.w)), r = good[0].p;
  const fit = list.map(o => { if (!o || o.p.fmt !== r.fmt || o.p.i.w !== o.p.i.h) return null; const n = Math.log2(o.p.i.w / w); if (n % 1) return null; if (n) { const p = o.p; p.i = trim(p.i, n); const have = Math.max(0, p.have - n), cutAway = n - (p.have - have); p.data = new Map([...p.data].filter(([l]) => l >= n).map(([l, b]) => [l - n, b])); p.have = have; o.tex.mipmaps!.splice(0, Math.max(0, cutAway)); } return o; }); const levels = fit.find(o => o)!.p.i.levels; const ok = fit.map(o => !!o && o.p.i.levels === levels);
  return { tex: make(fit.map((o, k) => ok[k] ? o : null), urls.length, urls.find(u => u)!), ok };
}

// ---- which size is needed
const lists = new WeakMap<THREE.Material, { v: number; t: StreamTexture[] }>(); const eye = new THREE.Vector3(), inv = new THREE.Matrix4(), frustum = new THREE.Frustum();
function texturesOf(m: THREE.Material) { let e = lists.get(m); if (!e || e.v !== m.version) { const s = m as THREE.MeshStandardMaterial; e = { v: m.version, t: [s.map, s.normalMap, s.roughnessMap].filter(t => t instanceof StreamTexture) as StreamTexture[] }; lists.set(m, e); } return e.t; }
/** Boxes round the parts of a large mesh, about a metre each: all walls of one paint are a single mesh, and whoever stands in the home is inside its box. Six numbers each, in the mesh's own space. */
const parts = new WeakMap<THREE.BufferGeometry, Float32Array>(), box = new THREE.Box3();
function split(g: THREE.BufferGeometry, cell: number): Float32Array {
  const old = parts.get(g); if (old) return old; const P = g.getAttribute('position'), ix = g.index, n = ix ? ix.count : P.count, map = new Map<number, number[]>(), lo = g.boundingBox!.min, v = [0, 0, 0];
  for (let i = 0; i + 2 < n; i += 3) {
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let k = 0; k < 3; k++) { const j = ix ? ix.getX(i + k) : i + k; v[0] = P.getX(j); v[1] = P.getY(j); v[2] = P.getZ(j); if (v[0] < x0) x0 = v[0]; if (v[0] > x1) x1 = v[0]; if (v[1] < y0) y0 = v[1]; if (v[1] > y1) y1 = v[1]; if (v[2] < z0) z0 = v[2]; if (v[2] > z1) z1 = v[2]; }
    /* thin and long triangles get boxes of their own direction, else two walls that meet in a corner would share one that fills the room */
    const wide = (x1 - x0 > cell ? 1 : 0) + (y1 - y0 > cell ? 2 : 0) + (z1 - z0 > cell ? 4 : 0), c = (a: number, o: number) => Math.floor((a - o) / cell) & 255, key = (c((x0 + x1) / 2, lo.x) + 256 * (c((y0 + y1) / 2, lo.y) + 256 * c((z0 + z1) / 2, lo.z))) * 8 + wide, b = map.get(key);
    if (!b) map.set(key, [x0, y0, z0, x1, y1, z1]); else { if (x0 < b[0]) b[0] = x0; if (y0 < b[1]) b[1] = y0; if (z0 < b[2]) b[2] = z0; if (x1 > b[3]) b[3] = x1; if (y1 > b[4]) b[4] = y1; if (z1 > b[5]) b[5] = z1; }
  }
  const out = new Float32Array([...map.values()].flat()); parts.set(g, out); return out;
}
/** Metres from `pos` to the nearest part of a mesh. */
function distance(o: THREE.Mesh, pos: THREE.Vector3) {
  const g = o.geometry as THREE.BufferGeometry; if (!g.boundingBox) g.computeBoundingBox(); const s = o.matrixWorld.getMaxScaleOnAxis(), e = eye.copy(pos).applyMatrix4(inv.copy(o.matrixWorld).invert()), d = g.boundingBox!.distanceToPoint(e) * s; if (d > 1 || box.copy(g.boundingBox!).getSize(inside).length() * s < 2.5) return d;
  const b = split(g, 1 / s); let m = 1e18; for (let i = 0; i < b.length; i += 6) { const x = Math.max(b[i] - e.x, 0, e.x - b[i + 3]), y = Math.max(b[i + 1] - e.y, 0, e.y - b[i + 4]), z = Math.max(b[i + 2] - e.z, 0, e.z - b[i + 5]), q = x * x + y * y + z * z; if (q < m) m = q; } return Math.sqrt(m) * s;
}
const inside = new THREE.Vector3();
/** For every texture: distance of the nearest thing that has it, and the level that this distance needs if it is on the screen now. `height`: of the picture in pixels. */
function look(scene: THREE.Object3D, camera: THREE.PerspectiveCamera, height: number, since: number, guess = false) {
  const f = height * camera.projectionMatrix.elements[5] / 2; /* pixels per metre at 1 m */ const pos = eye.setFromMatrixPosition(camera.matrixWorld).clone();
  if (guess) { frustum.setFromProjectionMatrix(inv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); for (const it of all) if (it.layers) it.used = since; scene.traverseVisible(o => { if (!(o instanceof THREE.Mesh)) return; const ts = (Array.isArray(o.material) ? o.material : [o.material]).flatMap(texturesOf); if (ts.length && (!o.frustumCulled || frustum.intersectsObject(o))) for (const t of ts) t.item.used = since; }); }
  for (const it of all) { it.near = 1e3; const drawn = it.used >= since; if (it.layers) { it.near = 2; const at = (y: number) => Math.log2(ref(it).i.w / 2.5 * Math.max(1.2, y * 1.3) / f); it.want = drawn ? at(pos.y) : 99; it.soon = at(Math.min(pos.y, 1.6)); } else { const own = !/\/textures\//.test(it.url), l = /\/imp_/.test(it.url) ? 0 : 1; it.want = drawn && own ? l : 99; it.soon = own ? l : 99; } if (it.want < 99 && !it.layers) it.near = 5; }
  scene.traverseVisible(o => { if (!(o instanceof THREE.Mesh)) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; let d = -1; for (const m of ms) for (const t of texturesOf(m)) {
    if (d < 0) d = o instanceof THREE.InstancedMesh ? 3 : Math.max(0.35, distance(o, pos));
    const it = t.item; if (!/\/textures\//.test(it.url)) continue; it.near = Math.min(it.near, d); const at = (d: number) => Math.log2(ref(it).i.w * Math.abs(t.repeat.x) * d / f) + (t.colorSpace === THREE.SRGBColorSpace ? 0 : 0.35); it.soon = Math.min(it.soon, at(Math.min(d, CLOSE))); if (it.used >= since) it.want = Math.min(it.want, at(d)); } });
}
/** the size that would do for where it is seen, whatever it has now */ const enough = (it: Item) => Math.max(0, Math.min(it.base, Math.floor(it.want + 0.3)));
const goal = (it: Item) => Math.max(0, Math.min(it.level, Math.floor(it.want + 0.3))), later = (it: Item) => Math.max(0, Math.min(it.level, Math.floor(it.soon + 0.3)));

// ---- loading the larger sizes
const uploads: { f: () => void; b: number }[] = []; let running = 0, driven = false, timer = 0, stamp = 0, tall = 1080; const fading = new Set<Item>();
const resident = () => { let n = 0; for (const it of all) n += size(it, it.level); return n; };
/** Call once per drawn frame. */
export function streamTick(now: number, scene: THREE.Object3D, camera: THREE.PerspectiveCamera, height: number) {
  driven = true; tall = height; const dt = Math.min(0.1, now - clock); clock = now; for (let left = Math.max(5e6, dt * 2e8); uploads.length && left > 0;) { const u = uploads.shift()!; u.f(); left -= u.b; if (uploads.length && uploads[0].b > left) break; } for (const it of fading) { it.fade -= dt * it.want0! / FADE; if (it.fade <= 0) { it.fade = 0; fading.delete(it); } params(it); }
  if (!all.length || now - stamp < 0.3) return; stamp = now; for (const it of all) params(it); look(scene, camera, height, now - 1); choose(6, true);
}
interface Item { /** levels to fade over */ want0?: number }
/** Start the most urgent ones. `ahead`: also what the present view does not need, as sharp as it has to be from close by. */
function choose(parallel: number, ahead: boolean) {
  const room = opt.budget * (tall > 1500 ? 1.2 : 1); // a 4K picture needs larger ones
  let have = resident(); for (const it of all) if (it.busy) have += size(it, 0) - size(it, it.level);
  while (running < parallel) {
    let best: Item | null = null, r = 0; for (const it of all) if (!it.busy && !it.failed && it.level > 0) { const g = goal(it), q = g < it.level ? 10 + it.level - it.want : ahead && later(it) < it.level ? 1 / (1 + it.near) : 0; if (q > r) { r = q; best = it; } } if (!best) return; const to = r > 5 ? goal(best) : later(best), more = size(best, to) - size(best, best.level);
    if (r < 5 && have + more > room * 0.9) return; // loading ahead leaves some room, so that it does not take turns with what is needed
    if (have + more > room) { // make room: first what has not been on the screen for a while, then what is sharper than its place asks for
      let old: Item | null = null, to = 0; for (const it of all) if (!it.busy && it.level < it.base && clock - it.used > 6 && (!old || it.near > old.near)) { old = it; to = it.base; }
      if (!old) { let gain = 0; for (const it of all) if (!it.busy && it !== best && enough(it) > it.level) { const g = size(it, it.level) - size(it, enough(it)); if (g > gain) { gain = g; old = it; to = enough(it); } } } if (!old) return; have -= size(old, old.level) - size(old, to); void raise(old, to); continue; }
    have += more; void raise(best, to);
  }
}
async function raise(it: Item, to: number) {
  it.busy = true; running++; try {
    const got = await Promise.all(it.parts.map(async p => { if (!p) return null; if (PIECES && p.have > to) { const need = Array.from({ length: p.have - to }, (_, k) => to + k); const r = await Promise.all(need.map(l => bytes(`${p.url}.${p.i.first + l}`, 0, undefined, it.want < it.level ? 'auto' : 'low'))); need.forEach((l, k) => { if (r[k].b.length !== p.i.len[l]) throw new Error('short'); p.data.set(l, r[k].b); }); p.have = to; }
      else if (p.have > to) { const a = p.i.off[p.have - 1]; const r = await bytes(p.url, a, p.i.off[to] + p.i.len[to], it.want < it.level ? 'auto' : 'low'); keep(p, r.b, r.part ? a : 0); if (p.have > to) throw new Error('short'); } return (await parse(pack(p, to))).mipmaps as THREE.CompressedTextureMipmap[]; }));
    await new Promise<void>((ok, no) => { let id: WebGLTexture; const step = (b: number, f: () => void) => { const g = () => { try { f(); } catch (e) { no(e); } }; if (driven) uploads.push({ f: g, b }); else g(); }; const n = ref(it).i.levels - to;
      step(1e5, () => { id = storage(it, to); for (let l = n - 1; l >= Math.min(2, n - 1); l--) got.forEach((m, z) => m && put(it, id, l, z, m[l])); }); for (let l = Math.min(1, n - 2); l >= 0; l--) got.forEach((m, z) => { if (m) step((m[l].data as Uint8Array).byteLength, () => put(it, id, l, z, m[l])); });
      step(0, () => { const old = it.id, up = it.level - to; it.id = id; it.level = to; it.set = ''; it.fade = 0; if (up > 0 && it.used >= clock - 0.5 && !hurry) { it.fade = it.want0 = up; fading.add(it); } else fading.delete(it); params(it); gl.deleteTexture(old); ok(); }); });
    for (const p of it.parts) if (p) { for (const l of p.data.keys()) if (l < it.base && (to === 0 || to === it.base)) p.data.delete(l); p.have = Math.min(...p.data.keys()); }
  } catch { it.failed = true; /* it stays at the size that it has */ } finally { it.busy = false; running--; }
}
let hurry = false;
/** Nothing has been drawn yet, but the camera stands: start loading what lies in its view (while the shaders compile). */
export function streamAhead(scene: THREE.Object3D, camera: THREE.PerspectiveCamera, height: number) { if (!all.length || opt.all) return; driven = true; clock = performance.now() / 1000; camera.updateMatrixWorld(); look(scene, camera, height, clock, true); choose(8, false); }
/** Load what the present view needs, at most `ms`. `draw` draws one frame (it shows which textures are on the screen). Used before a new home is shown and before a picture is saved. */
export async function streamSharp(ms: number, scene: THREE.Object3D, camera: THREE.PerspectiveCamera, height: number, draw: () => void): Promise<boolean> {
  if (!all.length || opt.all) return true; driven = true; const end = performance.now() + ms; clock = performance.now() / 1000; const t = clock; draw(); hurry = true; try {
    for (;;) { look(scene, camera, height, t); const todo = all.filter(it => !it.failed && goal(it) < it.level); if (!todo.length) return true; if (performance.now() > end) return false; choose(12, false); await new Promise(r => setTimeout(r, 8)); const u = performance.now(); while (uploads.length && performance.now() - u < 12) uploads.shift()!.f(); }
  } finally { hurry = false; stamp = 0; }
}
/** A page without a frame loop of ours (tools): everything to full size. */
function alone() { if (opt.alone && !driven && !opt.all) for (const it of all) if (it.level > 0 && !it.busy) void raise(it, 0); }
/** Every texture with its distance and levels, for tools. */ export const streamList = () => all.map(i => ({ url: i.url.replace(/.*assets\//, ''), near: +i.near.toFixed(2), level: i.level, want: +i.want.toFixed(2), soon: +i.soon.toFixed(2), MB: +size(i, i.level).toFixed(1) }));
export const streamInfo = () => ({ textures: all.length, full: all.filter(i => i.level === 0).length, first: all.filter(i => i.level === i.base && i.base > 0).length, busy: running, uploads: uploads.length, failed: all.filter(i => i.failed).length, MB: Math.round(resident()), /** on the screen in the last second: how many are less sharp than they should be, and what they all need */ short: seen().filter(i => goal(i) < i.level && !i.failed).length, view: Math.round(seen().reduce((n, i) => n + size(i, enough(i)), 0)) });
const seen = () => all.filter(i => i.used >= clock - 1);
