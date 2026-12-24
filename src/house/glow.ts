// Everything that glows: lamp shades, bulbs, light strips, embers, screens. How bright a shade looks follows from its lamp's lumens and its own area,
// in the same units as the baked light, so that lamps sit right in their rooms at any exposure.
import * as THREE from 'three';
import { lit, type RoomLight } from '../engine/lighting';
import type { LampInfo } from './types';

export const LUX = 1 / 15000; // 1 unit of irradiance = 15 000 lux, as in crates/core/src/gi.rs
/** Colour of a lamp, luminance 1, as a camera balanced for 3100 K sees it. The same as kelvin() in crates/core/src/gi.rs. */
export function kelvin(t: number, out = new THREE.Color()) {
  t = Math.min(9000, Math.max(1700, t)); const i = 1000 / t, x = t <= 4000 ? -0.2661239 * i ** 3 - 0.2343589 * i ** 2 + 0.8776956 * i + 0.17991 : -3.0258469 * i ** 3 + 2.1070379 * i ** 2 + 0.2226347 * i + 0.24039;
  const y = t <= 2222 ? ((-1.1063814 * x - 1.3481102) * x + 2.18555832) * x - 0.20219683 : t <= 4000 ? ((-0.9549476 * x - 1.37418593) * x + 2.09137015) * x - 0.16748867 : ((3.081758 * x - 5.8733867) * x + 3.75112997) * x - 0.37001483;
  const X = x / y, Z = (1 - x - y) / y, f = (a: number, b: number, c: number) => Math.max(0.02, a * X + b + c * Z), r = f(2.9352, -1.9311, -0.4982), g = f(-1.0496, 2.1215, 0.0034), b = f(0.1365, -0.3354, 2.8341), l = 0.2126 * r + 0.7152 * g + 0.0722 * b; return out.setRGB(r / l, g / l, b / l);
}
/** What a kind of glowing part lets out, as a share of its lamp's light, and the brightest it may look (radiance): no camera shows a bare bulb a hundred times brighter than its shade. */
const KINDS: Record<string, { share: number; cap: number; through?: number }> = { shade: { share: 0.55, cap: 0.05, through: 0.7 }, paper: { share: 0.6, cap: 0.05, through: 0.7 }, bulb: { share: 0.4, cap: 0.22 }, led: { share: 0.8, cap: 0.1 }, warm: { share: 0.7, cap: 0.12 } };
export type Level = { value: number };
interface Part { m: THREE.MeshStandardMaterial; room: Level | null; base: number; kind: string }

export class Glow {
  parts: Part[] = []; private made = new Map<string, THREE.Material>();
  constructor(private outside: Level) {}
  /** The material for a glowing mesh of an item. `area` is its surface in m², `lamps` the lights of the item. */
  material(src: THREE.MeshStandardMaterial, item: string, area: number, lamps: LampInfo[], room: RoomLight | undefined, roomIndex: number): THREE.Material {
    const name = src.name, kind = name.split('_')[1] ?? '', key = `${item}|${name}|${roomIndex}`; const old = this.made.get(key); if (old) return old;
    const isScreen = name.startsWith('screen'), ember = kind === 'embers', cloth = kind === 'shade' || kind === 'paper', k = KINDS[kind] ?? KINDS.warm; const real = lamps.filter(l => !l.fire), lm = real.reduce((s, l) => s + l.lm, 0), col = kelvin(real[0]?.k || 2700);
    const base = isScreen ? 0.02 : ember ? 0.05 : lm > 0 ? Math.min(k.cap, lm * k.share * LUX / (Math.PI * Math.max(area, 1e-4))) : 0.012; // without lumens of its own it is a small signal light
    const b = new THREE.MeshPhysicalMaterial({ name, color: isScreen ? 0x040405 : ember ? 0x15100d : cloth ? src.color : 0xd8d4cc, roughness: isScreen ? 0.16 : cloth ? 0.9 : 0.5, metalness: 0, emissive: ember || lm <= 0 && !isScreen ? src.emissive : isScreen ? 0xffffff : col, emissiveMap: isScreen ? screenPicture(kind) : src.emissiveMap });
    if (k.through) b.userData.through = k.through; const m = lit(b, room ? 2 : 3, room); m.emissiveIntensity = 0; this.parts.push({ m, room: room?.lamp ?? null, base, kind: isScreen ? 'screen' : lm > 0 || ember ? kind : 'signal' }); this.made.set(key, m); return m;
  }
  /** Follow the lamps; embers follow the fire and its flicker. */
  update(fire: number, flicker: number) {
    for (const p of this.parts) { const l = (p.room ?? this.outside).value; p.m.emissiveIntensity = p.kind === 'embers' ? p.base * fire * (0.6 + 0.4 * flicker) : p.kind === 'signal' ? p.base : p.kind === 'screen' ? p.base * Math.min(1, Math.max(0, l - 0.5) * 2) : p.base * l; }
  }
  dispose() { this.parts.length = 0; this.made.clear(); }
}
/** World area of a mesh. */
export function area(mesh: THREE.Mesh, toWorld: THREE.Matrix4) {
  const p = mesh.geometry.attributes.position, ix = mesh.geometry.index, [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()); let s = 0;
  for (let i = 0, n = ix ? ix.count : p.count; i < n; i += 3) { const at = (k: number) => ix ? ix.getX(i + k) : i + k; a.fromBufferAttribute(p, at(0)).applyMatrix4(toWorld); b.fromBufferAttribute(p, at(1)).applyMatrix4(toWorld); c.fromBufferAttribute(p, at(2)).applyMatrix4(toWorld); s += b.sub(a).cross(c.sub(a)).length() / 2; } return s;
}

const pictures = new Map<string, THREE.Texture>();
/** A calm picture for a television (hills in evening mist), a page of text for a laptop. */
function screenPicture(kind: string) {
  const id = kind === 'tv' ? 'tv' : 'page'; let t = pictures.get(id); if (t) return t; const c = document.createElement('canvas'); c.width = 512; c.height = 288; const g = c.getContext('2d')!;
  if (id === 'tv') {
    const sky = g.createLinearGradient(0, 0, 0, 200); sky.addColorStop(0, '#31465c'); sky.addColorStop(0.7, '#c98d6b'); sky.addColorStop(1, '#e8c59a'); g.fillStyle = sky; g.fillRect(0, 0, 512, 288); g.fillStyle = '#f6e3c0'; g.beginPath(); g.arc(340, 150, 13, 0, 7); g.fill();
    ['#8d7f86', '#66687a', '#454f63', '#29364a', '#141d2b'].forEach((col, k) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, 288); for (let x = 0; x <= 512; x += 4) g.lineTo(x, 158 + k * 25 - Math.abs(Math.sin(x * 0.009 * (1 + k * 0.3) + k * 2.1)) * (44 - k * 6) - Math.sin(x * 0.05 + k * 5) * 3); g.lineTo(512, 288); g.fill(); });
  } else {
    g.fillStyle = '#eceae4'; g.fillRect(0, 0, 512, 288); g.fillStyle = '#2f3a44'; g.fillRect(0, 0, 512, 16); g.fillStyle = '#ffffff'; g.fillRect(120, 34, 272, 254); g.fillStyle = '#3a4148'; g.fillRect(148, 58, 130, 9); g.fillStyle = '#9aa0a4'; for (let y = 84; y < 280; y += 12) g.fillRect(148, y, (y / 12 | 0) % 6 === 5 ? 90 : 196 + (y * 7) % 20, 4);
  }
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; pictures.set(id, t); return t;
}
