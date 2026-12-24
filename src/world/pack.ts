// Reads the files of the place bakers (assets-src/water/common.rs, Pack): a JSON head and typed arrays, gzipped.
import { asset } from '../engine-assets';
/** A map turned east to west: rows of `n` points, `k` values each. */
export function flipRows<T extends Uint8Array | Uint16Array>(a: T, n: number, k = 1): T { const o = a.slice() as T; for (let i = 0; i < a.length / k; i++) { const j = i - i % n + n - 1 - i % n; for (let q = 0; q < k; q++) o[i * k + q] = a[j * k + q]; } return o; }
/** A list with x first and, at `turn`, an angle about y. */
export function flipList(a: Float32Array, k: number, turn = -1) { const o = a.slice(); for (let i = 0; i < o.length; i += k) { o[i] = -o[i]; if (turn >= 0) o[i + turn] = -o[i + turn]; } return o; }
const cache = new Map<string, Promise<any>>();
export function loadPack(name: string): Promise<any> {
  let p = cache.get(name); if (p) return p;
  p = (async () => {
    const r = await fetch(asset(`world/${name}`)); if (!r.ok) throw new Error(`${name}: ${r.status}`); const raw = new Uint8Array(await r.arrayBuffer()); const b = raw[0] === 0x1f && raw[1] === 0x8b ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : raw;
    const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true), j = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), at = b.byteOffset + 4 + n; const T: any = { u8: Uint8Array, u16: Uint16Array, u32: Uint32Array, f32: Float32Array };
    for (const k in j) if (j[k]?.t) j[k] = new T[j[k].t](b.buffer, at + j[k].o, j[k].n); return j;
  })(); cache.set(name, p); return p;
}
