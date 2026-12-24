// Reads the files of the place bakers (assets-src/water/common.rs, Pack): a JSON head and typed arrays, gzipped.
import { asset } from '../engine-assets';
const cache = new Map<string, Promise<any>>();
export function loadPack(name: string): Promise<any> {
  let p = cache.get(name); if (p) return p;
  p = (async () => {
    const r = await fetch(asset(`world/${name}`)); if (!r.ok) throw new Error(`${name}: ${r.status}`); const raw = new Uint8Array(await r.arrayBuffer()); const b = raw[0] === 0x1f && raw[1] === 0x8b ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : raw;
    const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true), j = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), at = b.byteOffset + 4 + n; const T: any = { u8: Uint8Array, u16: Uint16Array, u32: Uint32Array, f32: Float32Array };
    for (const k in j) if (j[k]?.t) j[k] = new T[j[k].t](b.buffer, at + j[k].o, j[k].n); return j;
  })(); cache.set(name, p); return p;
}
