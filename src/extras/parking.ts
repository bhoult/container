// A place for the cars that a visitor adds to a home: gravel, a carport, or a garage of two containers. Where it stands: parking-layout.ts (the land has already made room, world/terrain.ts); its triangles: parking-build.ts; its light: parking-light.ts.
//   parkingOf(world)       what stands there now, or null: rectangle, kind, roof edge in world metres (for things that hang on it), blocks, cars, quantities, a sentence for the visitor
//   layoutParking(site)    the same as a pure function, for any home and place
import * as THREE from 'three';
import { loadGLB } from '../engine-assets';
import { applyLibrary, libMaterial, libraryReady } from '../engine/library';
import { forgetMaterials, lit, own, type Owner, refreshMaterials, type RoomLight } from '../engine/lighting';
import { RoomProbes } from '../engine/probes';
import { glassMaterial } from '../house/glass';
import { kelvin } from '../house/glow';
import type { Home } from '../house/home';
import type { Conditions, Ctx, ExtraLike, State, WorldLike } from '../state';
import { build, type Zone } from './parking-build';
import { coveredByDesign, looseCars, NO_ROOM, type ParkingLayout, toWorld } from './parking-layout';
import { aimPark, dimPark, lampGlow, parkSurface, roadDust } from './parking-light';

export { type Amounts, layoutParking, NO_ROOM, type ParkingLayout, SIZE } from './parking-layout';
export const parkingOf = (w: WorldLike | null): ParkingLayout | null => (w as { terrain?: { plot?: { park?: { layout: ParkingLayout } | null } } } | null)?.terrain?.plot?.park?.layout ?? null;
/** What to tell the visitor about his choice; '' when he simply gets it. */
export const parkingNote = (s: State, w: WorldLike | null) => { if (s.parking === 'none' || !s.design) return ''; const l = parkingOf(w); return l ? l.note : NO_ROOM; };

/** Colours of the two cars, by home, so that not every house has the same. */
const PAINTS = [['#5d6a70', '#8d8f8c'], ['#7c2f24', '#d9d7cf'], ['#26394a', '#6f7466'], ['#c9c5b8', '#2f4338'], ['#3b3f42', '#a8693a']];
/** The car nearest to the footpath, which people pass closely, and the other one. A family's: one under its cloth and the pickup, which holds up from about four metres. Guests do not cover theirs; the wagon is good from about eight. */
export const CARS = { own: ['car_covered', 'car_pickup'], guests: ['car_pickup', 'car_wagon'] };
const STONE = new Set(['desert', 'redrock', 'buffalo']);
const dark = (hex: string | undefined, or: string) => { if (!hex) return or; const c = new THREE.Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b < 0.12 ? hex : or; };

/** Car paint under clear lacquer. */
const lacquer = (m: THREE.MeshStandardMaterial) => new THREE.MeshPhysicalMaterial({ name: 'car_paint', color: m.color, metalness: 0.25, roughness: 0.45, clearcoat: 1, clearcoatRoughness: 0.045 });
/** Glass of a car: the windscreen a little green, the back dark, lamp covers clear. */
const pane = (name: string) => { const m = glassMaterial('glass_clear', false)!; m.name = name; if (name !== 'glass_lamp') { m.opacity = name === 'glass_tint' ? 0.74 : 0.24; m.color.set(name === 'glass_tint' ? 0x040506 : 0x070b0a); } return m; };

export class Parking implements ExtraLike {
  group = new THREE.Group(); private home: Home | null = null; private world: WorldLike | null = null; private made: ParkingLayout | null = null; private owner: Owner = new Set(); private geos: THREE.BufferGeometry[] = []; private cars = new THREE.Group(); private hidden: { undo: () => void }[] = [];
  private probes: RoomProbes; private at = { value: new THREE.Vector3(0, 1.3, 0) }; private spot: RoomLight; private glow: THREE.MeshPhysicalMaterial | null = null; private glowOn = 0; private light = ''; private still = 0; private haste = 0; private turn = 0; private wanted = false;
  constructor(private ctx: Ctx) {
    this.group.name = 'parking'; this.group.matrixAutoUpdate = false; this.cars.name = 'cars'; this.probes = new RoomProbes(ctx.renderer, ctx); for (const c of (this.probes as unknown as { cam: THREE.CubeCamera }).cam.children as THREE.PerspectiveCamera[]) { c.far = 3000; c.updateProjectionMatrix(); }
    const one = new THREE.Vector3(); this.spot = { probePos: new THREE.Vector3(), lo: one, hi: one, boxLo: one, boxHi: one, vol: [], volLo: one, volSize: one, volGrid: one, env: null, probeLum: { value: 1 }, probeRaw: { value: 1 }, bounce: { value: new THREE.Color(1, 1, 1) }, probeAt: { value: 1 }, mats: new Set(), outdoor: false, lamp: { value: 0 }, spotP: { value: [] }, spotD: { value: [] }, spotI: { value: [] }, fireN: { value: 0 }, peers: [] } as unknown as RoomLight; this.spot.peers.push(this.spot);
  }
  setHome(home: Home | null, world: WorldLike | null) { if (home !== this.home) this.hidden.length = 0; this.home = home; this.world = world; }
  private clear() {
    this.turn++; this.group.clear(); this.cars.clear(); for (const g of this.geos) g.dispose(); this.geos.length = 0; this.spot.mats.clear(); forgetMaterials(this.owner); this.owner = new Set(); this.glow = null; this.made = null; this.group.userData = { version: this.turn }; (this.spot.env?.userData as { rt?: { dispose(): void } } | undefined)?.rt?.dispose(); this.spot.env = null; this.light = ''; aimPark(null, []);
  }
  async show(state: State, _snap: boolean) {
    const l = state.parking === 'none' ? null : parkingOf(this.world), home = this.home; if (l && l === this.made) return; this.clear(); this.looseCar(!!l); if (!l || !home) return; const turn = this.turn, b = build(l, STONE.has(state.biome)); this.made = l; const pal = home.design.palette, f = home.finishes, shell: string = pal.shell ?? '#7a7d7c', frame = dark(pal.trim, '#2a2c2e'), roof = dark(pal.trim, '#484c4e'), steel = (t: string) => libMaterial('steel_painted', t);
    own(this.owner); const make = (mat: string, zone: Zone): THREE.Material => {
      if (mat === 'emit_strip') { const m = new THREE.MeshPhysicalMaterial({ name: 'emit_strip', color: 0xd8d4cc, roughness: 0.5, emissive: kelvin(2700) }); this.glow = lit(m, 3, undefined, { key: 'park' }); this.glowOn = lampGlow(b.lamps[0]?.lm ?? 1500); this.glow.emissiveIntensity = 0; return this.glow; }
      if (mat.startsWith('glass')) return lit(glassMaterial('glass_clear', true)!, 3, undefined, { key: 'parkglass' });
      return this.dress(mat === 'shell' ? steel(shell) : mat === 'frame' || mat === 'door' ? steel(frame) : mat === 'roof' ? steel(roof) : mat === 'backer' ? steel('#aeada7') /* the pale back of painted roof sheet */ : mat === 'kerb' ? libMaterial('concrete_smooth', '#a88f76') /* sandstone */ : mat === 'sleeper' ? libMaterial('oak_light', '#a5927a') : mat === 'clad' ? libMaterial('cedar_clad') : libMaterial(mat), zone, mat === 'shell' ? shell : '');
    };
    for (const p of b.pieces) { const m = new THREE.Mesh(p.geo, make(p.mat, p.zone)), glass = p.mat.startsWith('glass'), see = glass || p.mat.startsWith('emit'); this.geos.push(p.geo); m.name = `parking ${p.mat}`; m.castShadow = m.receiveShadow = !see; m.userData.cat = glass ? 'glass' : 'parking'; if (glass) m.renderOrder = 2; this.group.add(m); }
    this.group.matrix.makeRotationY(l.turn).setPosition(l.x, 0, l.z); this.at.value.set(0, l.kind === 'pad' ? 1.1 : 1.75, l.kind === 'garage' ? 1.9 : 1.6); const [px, pz] = toWorld(l, this.at.value.x, this.at.value.z); this.spot.probePos.set(px, this.at.value.y, pz);
    // cargo doors of the garage's containers, and the cars
    const n = [...(home.design.id as string)].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7), paint = PAINTS[n % PAINTS.length], order = n >> 3 & 1;
    const put = async (file: string, tints: Record<string, string>, zone: Zone, own_: boolean, into: THREE.Object3D, place: (o: THREE.Object3D) => void) => {
      const g = await loadGLB(`models/${file}.glb`).catch(e => { console.warn('parking: a car or door is missing', e); return null; }); if (!g || turn !== this.turn) return; const o = g.scene.clone(true); applyLibrary(o, tints); own(this.owner);
      o.traverse(q => { if (!(q instanceof THREE.Mesh)) return; const src = (Array.isArray(q.material) ? q.material[0] : q.material) as THREE.Material, glass = /^glass/.test(src.name); q.userData.cat = 'parking'; if (glass) { const m = lit(pane(src.name), 3, undefined, { key: `parkcar${zone}#${turn}`, extra: parkSurface(zone, this.at) }); this.spot.mats.add(m); q.material = m; q.renderOrder = 2; } else if (/^car_/.test(src.name) && src.name !== 'car_cover') q.material = this.dress(/^car_paint/.test(src.name) ? lacquer(src as THREE.MeshStandardMaterial) : src, zone, '', true); else q.material = this.dress(src, zone, own_ && /steel_painted/.test(src.name) ? shell : ''); q.castShadow = q.receiveShadow = !glass; });
      own(null); place(o); into.add(o);
    }; own(null); const jobs: Promise<void>[] = [];
    for (const d of b.doors) jobs.push(put('iso_doors_hc', { a: shell }, 'out', true, this.group, o => { o.position.set(d.x, 0.06, d.z); }));
    const files = coveredByDesign(home.design) ? CARS.guests : CARS.own, end = l.walk[l.walk.length - 1] ?? [l.x, l.z], away = l.cars.map(c => Math.hypot(c.x - end[0], c.z - end[1])), near = away.indexOf(Math.min(...away)); l.cars.forEach((c, i) => { const k = i === near ? 0 : 1; jobs.push(put(files[k], { a: paint[(k + order) % 2] }, 'in', false, this.cars, o => { const s = Math.sin(l.turn), q = Math.cos(l.turn), dx = c.x - l.x, dz = c.z - l.z; o.position.set(dx * q - dz * s, l.kind === 'garage' ? 0.05 : 0.004, dx * s + dz * q); o.rotation.y = c.turn - l.turn; })); });
    this.group.add(this.cars); await Promise.all(jobs); await libraryReady(); if (turn !== this.turn) return; refreshMaterials(); this.group.traverse(o => { if (o === this.group) return; o.updateMatrix(); o.matrixAutoUpdate = false; }); this.group.updateMatrixWorld(true);
    aimPark(l, b.lamps); this.group.userData = { version: turn, box: new THREE.Box3().setFromObject(this.group), layout: l }; this.light = ''; this.still = 9; this.haste = 3;
  }
  private dress(base: THREE.Material, zone: Zone, shell: string, car = false): THREE.Material {
    const f = this.home!.finishes, m = lit(base, 3, undefined, { key: `park${car ? 'car' : ''}${zone}#${this.turn}${shell ? f.key('steel') : ''}`, extra: car ? s => { parkSurface(zone, this.at)(s); roadDust(s); } : parkSurface(zone, this.at) }); if (zone === 'in') this.spot.mats.add(m); if (shell) f.add('steel', m, base, 'lib_steel_painted', shell); return m;
  }
  /** A design's own car on the open ground goes when there is a better place: its meshes, and its part in the meshes that house/batch.ts has joined. */
  private looseCar(away: boolean) {
    for (const h of this.hidden) h.undo(); this.hidden.length = 0; const home = this.home; if (!away || !home) return; home.group.updateMatrixWorld(true);
    for (const k of looseCars(home.design)) {
      const it = home.design.items[k], boxes: THREE.Box3[] = []; home.group.traverse(o => { const q = o.userData.item; if (q && q.m === it.m && Math.hypot(q.mat[12] - it.p[0], q.mat[14] - it.p[2]) < 0.05) { boxes.push(new THREE.Box3().setFromObject(o).expandByScalar(0.01)); o.visible = false; this.hidden.push({ undo: () => { o.visible = true; } }); } }); const box = boxes[0]; if (!box) continue; const v = new THREE.Vector3();
      home.group.traverse(o => { if (!(o instanceof THREE.Mesh) || !(o.userData.wire === false || /^(batch|shadow)/.test(o.name))) return; const p = o.geometry.attributes.position as THREE.BufferAttribute; if (!p || p.count < 3) return; const old: number[] = []; for (let i = 0; i < p.count; i++) if (box.containsPoint(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld))) old.push(i, p.getX(i), p.getY(i), p.getZ(i)); if (!old.length) return;
        for (let i = 0; i < old.length; i += 4) p.setXYZ(old[i], box.min.x, -3, box.min.z); p.needsUpdate = true; this.hidden.push({ undo: () => { for (let i = 0; i < old.length; i += 4) p.setXYZ(old[i], old[i + 1], old[i + 2], old[i + 3]); p.needsUpdate = true; } }); });
    }
  }
  update(_dt: number, c: Conditions) {
    if (!this.made) return; const lamps = c.light.lamps; dimPark(lamps); if (this.glow) this.glow.emissiveIntensity = this.glowOn * lamps;
    // the picture of what is around, taken anew when the light has come to rest: at once after a change of the place, else a face at a time
    const now = [c.sunDir.x, c.sunDir.y, c.sunDir.z, c.sun.r, c.sun.b, lamps, c.snow, c.wet, c.night, this.home?.finishes.version ?? 0].map(x => x.toFixed(2)).join(); if (now !== this.light) { this.light = now; this.still = 0; this.wanted = true; } else this.still++; if (this.ctx.state.wire) return;
    const rush = this.haste > 0; if (rush || this.wanted && this.still > 3) { if (!this.still || !rush || !this.probes.pending) { if (rush) this.haste--; this.wanted = false; this.probes.request([this.spot], this.ctx.camera.position); } } if (!this.probes.pending) return;
    const on = this.cars.visible; this.cars.visible = false; this.probes.step(this.ctx.scene, rush ? 6 : 1); this.cars.visible = on;
  }
}
