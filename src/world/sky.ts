// A photographic sky: background, image-based light (with the ground's colour in its lower half), the sun, and the six-part summary the light solver needs.
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { asset } from '../engine-assets';
/** The light outside, as the house light solver wants it. sky: radiance of zenith, north, east, south, west, ground. */
export interface SkyLight { sky: THREE.Color[]; sunDir: THREE.Vector3; sun: THREE.Color; lamps: number; fire: number }
export interface SkyMeta { name: string; sun: { dir: [number, number, number]; elevation_deg: number; azimuth_deg: number; color: [number, number, number]; lux_rel: number }; exposure_hint?: number; bg_scale?: number }
export interface SkyData { meta: SkyMeta; w: number; h: number; px: Float32Array }
const cache = new Map<string, Promise<SkyData>>();
export function loadSky(name: string): Promise<SkyData> {
  let p = cache.get(name); if (p) return p; p = (async () => { const [meta, t] = await Promise.all([fetch(asset(`sky/${name}/meta.json`)).then(r => r.json()), new HDRLoader().setDataType(THREE.FloatType).loadAsync(asset(`sky/${name}/env.hdr`))]); return { meta, w: t.image.width, h: t.image.height, px: t.image.data as unknown as Float32Array }; })(); cache.set(name, p); return p;
}
/** Direction of pixel (x, y) of an equirectangular image in three's convention, row 0 at the top. */
export function pixelDir(x: number, y: number, w: number, h: number, out = new THREE.Vector3()) { const v = 1 - (y + 0.5) / h, u = (x + 0.5) / w; const phi = (u - 0.5) * 2 * Math.PI, th = (v - 0.5) * Math.PI; return out.set(Math.cos(th) * Math.cos(phi), Math.sin(th), Math.cos(th) * Math.sin(phi)); }
const weights = (d: THREE.Vector3) => { if (d.y < 0) return [0, 0, 0, 0, 0, 1]; let t = Math.min(1, Math.max(0, (d.y - 0.15) / 0.7)); t = t * t * (3 - 2 * t); const h = Math.max(1e-9, d.x * d.x + d.z * d.z), x2 = d.x * d.x / h * (1 - t), z2 = d.z * d.z / h * (1 - t); return [t, d.z < 0 ? z2 : 0, d.x > 0 ? x2 : 0, d.z >= 0 ? z2 : 0, d.x <= 0 ? x2 : 0, 0]; };
/** Turn the sky so that its sun stands at `azimuth` (degrees clockwise from north, -Z), give the ground its colour, and work out the summary. */
export function dressSky(s: SkyData, azimuth: number, ground: THREE.Color, horizon = new THREE.Color(1, 1, 1)) {
  const { w, h, px } = s; const src = new THREE.Vector3(...s.meta.sun.dir); const a0 = Math.atan2(src.z, src.x), el = Math.asin(src.y), az = azimuth * Math.PI / 180; const want = new THREE.Vector3(Math.sin(az), 0, -Math.cos(az)); const a1 = Math.atan2(want.z, want.x); const shift = Math.round((a1 - a0) / (2 * Math.PI) * w); const sunDir = new THREE.Vector3(Math.cos(el) * Math.cos(a1), Math.sin(el), Math.cos(el) * Math.sin(a1));
  const sun = new THREE.Color(...s.meta.sun.color).multiplyScalar(s.meta.sun.lux_rel); const out = new Float32Array(w * h * 4); const sums = Array.from({ length: 6 }, () => [0, 0, 0, 0]); const d = new THREE.Vector3(); const up = [0, 0, 0]; const ch = s.px.length / (w * h);
  for (let y = 0; y < h / 2; y++) { const sa = Math.cos((0.5 - (y + 0.5) / h) * Math.PI) * (Math.PI / h) * (2 * Math.PI / w); for (let x = 0; x < w; x++) { const i = (y * w + ((x - shift) % w + w) % w) * ch, o = (y * w + x) * 4; pixelDir(x, y, w, h, d); const g = 1 - Math.min(1, d.y / 0.25); const c = [px[i] * (1 + (horizon.r - 1) * g), px[i + 1] * (1 + (horizon.g - 1) * g), px[i + 2] * (1 + (horizon.b - 1) * g)]; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = 1; const k = weights(d); for (let j = 0; j < 5; j++) if (k[j] > 0) { const q = sums[j], m = k[j] * sa; q[0] += c[0] * m; q[1] += c[1] * m; q[2] += c[2] * m; q[3] += m; } for (let j = 0; j < 3; j++) up[j] += px[i + j] * d.y * sa; } }
  const sky = sums.map(q => new THREE.Color(q[0] / (q[3] || 1), q[1] / (q[3] || 1), q[2] / (q[3] || 1))); const e = new THREE.Color(up[0], up[1], up[2]).add(sun.clone().multiplyScalar(Math.max(0, sunDir.y))); const gl = ground.clone().multiply(e).multiplyScalar(1 / Math.PI); sky[5] = gl;
  for (let y = h / 2; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; out[o] = gl.r; out[o + 1] = gl.g; out[o + 2] = gl.b; out[o + 3] = 1; }
  const tex = new THREE.DataTexture(out, w, h, THREE.RGBAFormat, THREE.FloatType); tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.LinearSRGBColorSpace; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.wrapS = THREE.RepeatWrapping; tex.flipY = true; tex.needsUpdate = true; return { tex, sky, sun, sunDir, ground: gl, shift: shift / w };
}
