// Everything that glows: lamp shades, bulbs, light strips, embers, screens. How bright a shade looks follows from its lamp's lumens and its own area,
// in the same units as the baked light, so that lamps sit right in their rooms at any exposure.
import * as THREE from 'three';
import { lit, type RoomLight } from '../engine/lighting';
import type { LampInfo } from './types';

export const LUX = 1 / 15000; // 1 unit of irradiance = 15 000 lux, as in crates/core/src/gi.rs
/** Colour of a lamp, luminance 1. Must match kelvin() in gi.rs: half of the colour is taken out, as a camera's white balance would. */
export function kelvin(k: number, out = new THREE.Color()) {
  const t = Math.min(100, Math.max(10, k / 100)), c = (v: number) => Math.pow(Math.min(1, Math.max(0, v / 255)), 2.2);
  const r = t <= 66 ? 1 : c(329.7 * Math.pow(t - 60, -0.1332)), g = c(t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755)), b = t >= 66 ? 1 : t <= 19 ? 0 : c(138.52 * Math.log(t - 10) - 305.04);
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b; return out.setRGB((r + l) / 2 / l, (g + l) / 2 / l, (b + l) / 2 / l);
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
    for (const p of this.parts) { const l = (p.room ?? this.outside).value; p.m.emissiveIntensity = p.kind === 'embers' ? p.base * fire * (0.6 + 0.4 * flicker) : p.kind === 'signal' ? p.base : p.kind === 'screen' ? p.base * Math.max(0, l - 0.5) * 2 : p.base * l; }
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
