// The shared material library. Models and generated house geometry name their materials; this file turns names into real PBR materials.
//   lib_<set>[@slot]   tileable set in assets/textures/<set>/ (UVs are in metres); @a, @b, @c take a tint from the placement or the design's palette
//   emit_* glass_* mirror_* fire_* screen_* water_*   special behaviour, see BRIEF.md; anything else keeps the model's own material (also @slot tintable)
import * as THREE from 'three';
import { asset, loadKTX2 } from '../engine-assets';

export interface TexSet { name: string; size_m: number; tintable?: boolean; avg: [number, number, number]; rough: number; metal: number; normalScale?: number; maps: { color?: boolean; normal?: boolean; orm?: boolean }; sheen?: number; clearcoat?: number; color?: string }
export type Tints = Record<string, string>;
let index: Record<string, TexSet> = {};
export async function loadLibrary() { index = await fetch(asset('textures/index.json')).then(r => r.ok ? r.json() : {}).catch(() => ({})); return index; }
export const libSet = (n: string): TexSet | undefined => index[n];

const cache = new Map<string, THREE.MeshPhysicalMaterial>(); const missing = new Set<string>();
export function parseMatName(name: string) { const [kind, slot] = name.replace(/\.\d+$/, '').split('@'); return { kind, slot }; }

/** Mean colour of a surface of this set, linear: how much light it throws back. */
export function albedo(set: string, tint?: string): THREE.Color { const s = index[set], c = new THREE.Color(1, 1, 1); if (tint) c.set(tint); if (s && !(tint && s.tintable)) { if (s.maps.color) c.multiply(new THREE.Color(...s.avg)); else if (!tint) c.setRGB(...s.avg); } return c.setRGB(Math.min(c.r, 0.85), Math.min(c.g, 0.85), Math.min(c.b, 0.85)); }
/** A material of the library by set name, with a tint (sRGB hex). Shared: do not modify the result, clone it. `k`: the picture is drawn this much smaller. */
export function libMaterial(set: string, tint?: string, k = 1): THREE.MeshPhysicalMaterial {
  const key = `${set}|${tint || ''}${k === 1 ? '' : `|${k}`}`; let m = cache.get(key); if (m) return m;
  const s = index[set]; m = new THREE.MeshPhysicalMaterial({ name: `lib_${set}`, roughness: 0.7, metalness: 0 }); cache.set(key, m);
  if (!s) { if (!missing.has(set)) { missing.add(set); console.warn(`library: no texture set "${set}"`); } m.color.set(tint || '#b0a898'); return m; }
  const col = tint ? new THREE.Color(tint) : s.color ? new THREE.Color(s.color) : new THREE.Color(1, 1, 1);
  if (!s.maps.color && !tint && !s.color) col.setRGB(...s.avg); m.color.copy(col);
  if (tint && s.tintable && s.maps.color) { const [r, g, b] = s.avg; m.color.setRGB(col.r / Math.max(r, 0.05), col.g / Math.max(g, 0.05), col.b / Math.max(b, 0.05)); } // the map only varies the tint: on average the surface has exactly the design's colour (may exceed 1; lighting.ts caps the product)
  m.roughness = s.maps.orm ? 1 : s.rough; m.metalness = s.maps.orm ? 1 : s.metal; if (s.normalScale) m.normalScale.setScalar(s.normalScale);
  if (s.sheen) { m.sheen = s.sheen; m.sheenRoughness = 0.6; m.sheenColor.copy(col).lerp(new THREE.Color(1, 1, 1), 0.5); } if (s.clearcoat) { m.clearcoat = s.clearcoat; m.clearcoatRoughness = 0.15; }
  const mat = m; const put = (file: string, f: (t: THREE.Texture) => void) => { const p = loadKTX2(`textures/${set}/${file}.ktx2`).then(t0 => { if (t0.userData.standIn) cache.delete(key); /* the next home tries again */ let t = t0; if (s.size_m !== k) { t = t0.clone(); t.repeat.setScalar(k / s.size_m); t.needsUpdate = true; } f(t); mat.needsUpdate = true; }); pending.add(p); void p.catch(() => {}).then(() => pending.delete(p)); };
  if (s.maps.color) put('color', t => { mat.map = t; }); if (s.maps.normal) put('normal', t => { mat.normalMap = t; });
  if (s.maps.orm) put('orm', t => { mat.roughnessMap = mat.metalnessMap = t; });
  return m;
}
const pending = new Set<Promise<unknown>>();
/** Resolves when every texture asked for so far has arrived. */
/* A picture leaves the list only once it is there: a home and its place wait at the same time, and both need all of them. */
export async function libraryReady() { while (pending.size) await Promise.all(pending); }

/** Models' own materials in other colours, shared by all copies of the model. */
const tinted = new Map<string, THREE.MeshStandardMaterial>();
/** Swap the named materials of a loaded model for library ones, applying tints per slot. Works in place on a clone of the model. */
export function applyLibrary(root: THREE.Object3D, tints: Tints = {}) {
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return; const one = (m0: THREE.Material) => {
      const { kind, slot } = parseMatName(m0.name); const tint = slot ? tints[slot] : undefined;
      if (kind.startsWith('lib_')) return libMaterial(kind.slice(4), tint);
      if (tint) { const key = `${m0.uuid}|${tint}`; let c = tinted.get(key); if (!c) { c = m0.clone() as THREE.MeshStandardMaterial; c.color?.set(tint); tinted.set(key, c); } return c; } return m0;
    }; o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
  });
}
