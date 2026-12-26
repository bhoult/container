// One home in the scene: generated structure, furniture, light and what moves. Geometry comes from the wasm module, light from the worker.
// Public and stable for other modules: group, info, design, source, rooms, movers (same order as info.movers), fires, hold(), proxies(); mesh.userData.cat, holder.userData.item.
import * as THREE from 'three';
import init, { Home as Core } from '../wasm/core.js';
import wasmUrl from '../wasm/core_bg.wasm?url';
import { asset, fault, faults, loadGLB } from '../engine-assets';
import { applyLibrary, libMaterial, libraryReady } from '../engine/library';
import { lit, refreshMaterials, forgetMaterials, own, shared, SPOTS, type Owner, type RoomLight } from '../engine/lighting';
import { notInProbes } from '../engine/probes';
import { settings } from '../engine/quality';
import { poolMaterial } from '../world/water';
import { Finishes, type SlotId } from './finishes';
import { flames, flicker, smoke, sparks, type FireLevel } from './fire';
import { batch, shadowMesh, type Piece } from './batch';
import { Glow, area, kelvin, LUX } from './glow';
import { drops, glassMaterial, Veil } from './glass'; import { storeys } from '../ui/summary';
import { Mirrors } from './mirror';
import type { HomeInfo, ItemInfo } from './types';
import type { SkyLight } from '../world/sky';
import type { Conditions, Ctx } from '../state';

let wasm: Promise<unknown> | undefined; const text = new Map<string, Promise<string>>();
const getText = (p: string) => { let t = text.get(p); if (!t) { text.set(p, t = fetch(p).then(r => { if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.text(); })); t.catch(() => { text.delete(p); }); } return t; };
/** The wasm module on the main thread, initialised once. */
export const wasmReady = () => wasm ??= init({ module_or_path: wasmUrl }).catch(e => { wasm = undefined; throw e; });
export const designUrl = (id: string) => `${new URL('./', document.baseURI).href}designs/${id}.json`;
type Mode = 0 | 1 | 2 | 3;

export class Home {
  group = new THREE.Group(); info!: HomeInfo; design!: any; rooms: RoomLight[] = []; movers: { node: THREE.Group; t: number; target: number }[] = []; fires: { p: THREE.Vector3; mesh?: THREE.Object3D; outdoor: boolean }[] = []; missing: string[] = []; /** false: something did not arrive while it loaded, so opening it again loads it afresh */ whole = true; hasLight = false; lightMs = 0; /** its colours and materials, which people can change */ finishes!: Finishes;
  /** Exactly what went into the generator, for other wasm instances (collision). */
  source!: { design: string; sets: string; models: string };
  private ctx?: Ctx; private mats: Owner = new Set(); private lampsOut = { value: 0 }; private glow = new Glow(this.lampsOut); private mirrors = new Mirrors(); private veil!: Veil; private disposables: { dispose(): void }[] = [];
  private fire: FireLevel = { on: { value: 0 }, glow: { value: 0.3 }, time: shared.time, flicker: shared.flicker }; private fireAim = 0; private smokeLight = { value: new THREE.Color(0.3, 0.3, 0.3) }; private wind = { value: new THREE.Vector2(0.4, 0.15) }; private spinners: { o: THREE.Object3D; v: number; room: number }[] = [];

  static async load(id: string, progress: (f: number) => void = () => {}, ctx?: Ctx): Promise<Home> {
    const h = new Home(), before = faults; try { await h.fill(id, progress, ctx); } catch (e) { h.dispose(); throw e; } h.whole = faults === before; return h;
  }
  private async fill(id: string, progress: (f: number) => void, ctx?: Ctx) {
    const h = this; h.ctx = ctx; await wasmReady(); const [design, sets, models] = await Promise.all([getText(designUrl(id)), getText(asset('textures/index.json')), getText(asset('models/index.json'))]);
    h.design = storeys(JSON.parse(design)); h.source = { design, sets, models }; const core = new Core(design, sets, models); h.info = JSON.parse(core.info()); progress(0.1);
    h.relate(JSON.parse(models)); own(h.mats); h.makeRooms(); h.finishes = new Finishes(h.design, h.info, h.rooms); h.structure(core.vertices(), core.indices()); core.free(); h.veil = new Veil(h.info.panes, shared.indoor); h.group.add(h.veil.mesh);
    const have = JSON.parse(models), names = [...new Set(h.info.items.map(i => i.m))], good = names.filter(n => have[n]); h.missing = names.filter(n => !have[n]); if (h.missing.length) console.warn(`no model yet: ${h.missing.join(', ')}`);
    const light = h.startWorker(id, design, sets, models); light.catch(() => {}); /* it is waited for further down */ let done = 0; const loaded = new Map<string, THREE.Object3D>(); await Promise.all(good.map(async n => { try { loaded.set(n, (await loadGLB(`models/${n}.glb`)).scene); } catch (e) { console.warn(`model ${n}: ${e}`); } progress(0.1 + 0.6 * ++done / good.length); }));
    own(h.mats); h.info.items.forEach((it, i) => { const o = loaded.get(it.m); if (o) h.place(it, i, o, have[it.m]); }); own(null); await h.join(); await libraryReady(); refreshMaterials(); progress(0.85); await light; progress(1);
  }
  /** Which lamp belongs to which item (the generator lists them item by item), which doors lead outside. */
  private relate(models: any) {
    let k = 0; this.info.items.forEach((it, i) => { if ((models[it.m]?.materials as string[] | undefined)?.some(m => /^emit_(shade|paper)/.test(m))) this.shaded.add(i); }); this.info.items.forEach((it, i) => { for (let n = models[it.m]?.lights?.length ?? 0; n > 0; n--) if (this.info.lamps[k]) this.info.lamps[k++].item = i; });
    for (const m of this.info.movers) m.outside = this.info.panes.some(p => { const n = p.n[0] !== 0 ? 0 : 2, t = 2 - n; return Math.abs((p.a[n] + p.b[n]) / 2 - m.center[n]) < 0.4 && m.center[t] > Math.min(p.a[t], p.b[t]) - 0.3 && m.center[t] < Math.max(p.a[t], p.b[t]) + 0.3 && m.center[1] > p.a[1] - 0.5 && m.center[1] < p.b[1] + 0.5; });
  }
  private prx?: Promise<[string, ArrayBuffer][]>;
  /** The coarse models (.prx) of everything in this home, fetched once. Copy the buffers before transferring them. */
  proxies() { const have = JSON.parse(this.source.models); return this.prx ??= Promise.all([...new Set(this.info.items.map(i => i.m))].filter(n => have[n]).map(async n => { try { const r = await fetch(asset(`models/${n}.prx`)); if (r.ok) return [[n, await r.arrayBuffer()] as [string, ArrayBuffer]]; if (r.status !== 404) throw new Error(String(r.status)); } catch (e) { console.warn(`coarse model ${n}: ${e}`); fault(); } return []; })).then(v => v.flat()); }
  private held = new Map<number, number>();
  /** Keep door `i` this far open (0 to 1), whoever stands near; null lets it go again. */
  hold(i: number, v: number | null) { if (v === null) this.held.delete(i); else this.held.set(i, v); }

  private makeRooms() {
    this.info.rooms.forEach((r, i) => {
      const lead = this.rooms[this.info.views[i]], of = this.info.rooms.filter((_, k) => this.info.views[k] === this.info.views[i]); const lo = new THREE.Vector3(...r.lo), hi = new THREE.Vector3(...r.hi), boxLo = lo.clone(), boxHi = hi.clone(); for (const q of of) { boxLo.min(new THREE.Vector3(...q.lo)); boxHi.max(new THREE.Vector3(...q.hi)); } const c = boxLo.clone().add(boxHi).multiplyScalar(0.5); c.y = boxLo.y + 1.35; const cell = hi.clone().sub(lo).subScalar(0.12);
      // highlights: this room's fires first, then the lamps that can matter most
      const lamps = this.info.lamps.filter(l => l.room === i || (l.room >= 0 && this.info.views[l.room] === this.info.views[i])).sort((a, b) => +b.fire - +a.fire || b.lm - a.lm).slice(0, SPOTS); const V4 = (f: (l: (typeof lamps)[0]) => THREE.Vector4, d: THREE.Vector4) => ({ value: Array.from({ length: SPOTS }, (_, k) => lamps[k] ? f(lamps[k]) : d.clone()) });
      const light: RoomLight = { lo, hi, boxLo, boxHi, peers: lead?.peers ?? [], probePos: c, vol: [0, 1, 2].map(() => ({ value: null })), volLo: lo.clone().addScalar(0.06), volSize: cell, volGrid: new THREE.Vector3(...r.grid), env: null, probeLum: lead?.probeLum ?? { value: 1 }, probeRaw: lead?.probeRaw ?? { value: 1 }, bounce: lead?.bounce ?? { value: new THREE.Color(1, 1, 1) }, probeAt: lead?.probeAt ?? { value: 1 }, mats: lead?.mats ?? new Set(), outdoor: r.outdoor, lamp: { value: 0 },
        spotP: V4(l => new THREE.Vector4(...l.p, l.fire ? -0.12 : this.shaded.has(l.item ?? -1) ? -0.14 : 0.04), new THREE.Vector4()), spotD: V4(l => new THREE.Vector4(...l.dir, l.cone > 0 ? Math.cos(l.cone * Math.PI / 180) : -2), new THREE.Vector4(0, -1, 0, -2)), spotI: { value: Array.from({ length: SPOTS }, () => new THREE.Vector3()) }, fireN: { value: lamps.filter(l => l.fire).length } }; light.peers.push(light); this.rooms.push(light);
      this.spots.push(lamps.map(l => { const half = l.cone * Math.PI / 180, solid = l.cone > 0 ? 2 * Math.PI * (1 - Math.cos(half)) * 1.25 : 4 * Math.PI, k = kelvin(l.k); return new THREE.Vector3(k.r, k.g, k.b).multiplyScalar(l.lm * LUX / solid); }));
    });
  }
  private spots: THREE.Vector3[][] = []; /** per room: how much the fire's light is raised to balance the last daylight at dusk (gi.rs) */ private hearth: number[] = []; private shaded = new Set<number>();
  private bases = new Map<string, THREE.Material>();
  /** Library or glass material by name for the generated structure. */
  private material(name: string, tint: string | null, mode: Mode, room: number, weather: boolean, slot: SlotId | null = null) { let base = this.bases.get(name); if (!base) { const g = glassMaterial(name, true); if (g) this.bases.set(name, base = g); } base ??= libMaterial(name.replace(/^lib_/, ''), tint ?? undefined); const m = lit(base, mode, this.rooms[room], { weather, key: this.finishes.key(slot) }); this.finishes.add(slot, m, base, name, tint); return m; }
  private structure(v: Float32Array, idx: Uint32Array) {
    const ib = new THREE.InterleavedBuffer(v, 10); const attr = { position: new THREE.InterleavedBufferAttribute(ib, 3, 0), normal: new THREE.InterleavedBufferAttribute(ib, 3, 3), uv: new THREE.InterleavedBufferAttribute(ib, 2, 6), lmuv: new THREE.InterleavedBufferAttribute(ib, 2, 8) };
    for (const m of this.info.movers) { const node = new THREE.Group(); node.name = `mover_${m.kind}`; if (m.kind === 'hinge') node.position.set(...m.origin); this.group.add(node); this.movers.push({ node, t: m.rest, target: m.rest }); }
    for (const p of this.info.parts) {
      const g = new THREE.BufferGeometry(); this.disposables.push(g); for (const [k, a] of Object.entries(attr)) g.setAttribute(k, a); const ix = idx.slice(p.i, p.i + p.ni); for (let i = 0; i < ix.length; i++) ix[i] += p.v; g.setIndex(new THREE.BufferAttribute(ix, 1));
      const box = new THREE.Box3(), q = new THREE.Vector3(); for (let i = p.v; i < p.v + p.nv; i++) box.expandByPoint(q.set(v[i * 10], v[i * 10 + 1], v[i * 10 + 2])); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const glass = p.mat.startsWith('glass'), slot = this.finishes.part(p); if (p.light === 0 || glass) this.finishes.surface(p.room, size(v, ix) / (glass ? 2 : 1), slot, glass ? 'glass' : p.mat, p.tint); const more = p.light === 2 && !glass && p.cat !== 'window' ? this.byRoom(p, g, v) : []; const m = new THREE.Mesh(g, this.material(p.mat, p.tint, p.light, p.room, p.cat === 'window' && !glass, slot)); m.name = `${p.cat}:${p.mat}`; m.userData = { cat: p.cat, room: p.room }; m.castShadow = !glass; m.receiveShadow = !glass; if (glass) m.renderOrder = 5;
      if (p.mover >= 0) { const mv = this.info.movers[p.mover]; if (mv.kind === 'hinge') m.position.set(-mv.origin[0], -mv.origin[1], -mv.origin[2]); this.movers[p.mover].node.add(m);
        if (mv.kind === 'hinge' && p.light === 1 && !glass) { // the outer face of a door that opens into a room is lit by that room while it stands open
          const c = box.getCenter(new THREE.Vector3()).sub(q.set(...mv.origin)).applyAxisAngle(new THREE.Vector3(0, 1, 0), mv.amount).add(q), r = this.roomAt(c); if (r >= 0) { const open = m.clone(); open.material = this.material(p.mat, p.tint, 2, r, false, slot); open.visible = false; m.parent!.add(open); this.turned.push({ i: p.mover, out: m, in: open }); } } } else { this.group.add(m); if (!glass) this.walls.push(m); }
      for (const q of more) { const b = m.clone(); b.geometry = q.g; b.material = this.material(p.mat, p.tint, 2, q.room, false, slot); b.userData = { cat: p.cat, room: q.room }; m.parent!.add(b); this.disposables.push(q.g); if (p.mover < 0) this.walls.push(b); }
    } this.poseMovers();
  }
  /** Doors and their frames stand between two rooms: faces that look from one room into another are split off, so that each side is lit by the room it faces. Edges and ledges, with the same room before and behind them, stay with the part's own room. */
  private byRoom(p: HomeInfo['parts'][0], g: THREE.BufferGeometry, v: Float32Array) {
    const ix = g.index!.array as Uint32Array, by = new Map<number, number[]>(), c = new THREE.Vector3(), n = new THREE.Vector3(); for (let i = 0; i < ix.length; i += 3) { c.set(0, 0, 0); n.set(0, 0, 0); for (let k = 0; k < 3; k++) { const o = ix[i + k] * 10; c.x += v[o] / 3; c.y += v[o + 1] / 3; c.z += v[o + 2] / 3; n.x += v[o + 3] / 3; n.y += v[o + 4] / 3; n.z += v[o + 5] / 3; }
      const front = this.roomAt(c.addScaledVector(n, 0.12)), back = this.roomAt(c.addScaledVector(n, -0.24)), r = front >= 0 && (front !== back || p.room < 0) ? front : p.room; let l = by.get(r); if (!l) by.set(r, l = []); l.push(ix[i], ix[i + 1], ix[i + 2]); }
    if (by.size < 2) return []; const own = by.get(p.room) ?? []; by.delete(p.room); g.setIndex(new THREE.BufferAttribute(new Uint32Array(own), 1)); return [...by].map(([room, l]) => { const f = new THREE.BufferGeometry(); for (const n in g.attributes) f.setAttribute(n, g.attributes[n]); f.setIndex(new THREE.BufferAttribute(new Uint32Array(l), 1)); f.boundingBox = g.boundingBox; f.boundingSphere = g.boundingSphere; return { g: f, room }; });
  }
  private place(it: ItemInfo, index: number, model: THREE.Object3D, meta: any) {
    const o = model.clone(true), slots = new Map<THREE.Object3D, [SlotId | null, string | undefined][]>(); o.traverse(n => { if (n instanceof THREE.Mesh) slots.set(n, (Array.isArray(n.material) ? n.material : [n.material]).map((m: THREE.Material) => [this.finishes.item(it, m.name), it.tint[m.name.split('@')[1]?.replace(/\.\d+$/, '')]])); }); applyLibrary(o, it.tint); /* after this the names no longer tell */ const holder = new THREE.Group(); holder.name = it.m; holder.add(o); holder.updateMatrixWorld(true); // still at the origin: the meshes' world matrices are relative to the holder
    const M = new THREE.Matrix4().fromArray(it.mat), room = this.rooms[it.room] as RoomLight | undefined, mode: Mode = room ? 2 : 3, W = new THREE.Matrix4(); const lamps = this.info.lamps.filter(l => l.item === index); const extra: THREE.Object3D[] = [], cloth = meta.category === 'curtain';
    o.traverse(n => {
      if (!(n instanceof THREE.Mesh)) return; W.multiplyMatrices(M, n.matrixWorld); n.castShadow = n.receiveShadow = true;
      const one = (m: THREE.Material, i = 0): THREE.Material => {
        const [slot, tint] = slots.get(n)?.[i] ?? [null], own = this.finishes.key(slot), kept = (g: THREE.Material) => { this.finishes.add(slot, g, m, m.name, tint); return g; };
        const nm = m.name || ''; if (/^(emit|screen)_/.test(nm)) { const g = this.glow.material(m as THREE.MeshStandardMaterial, it.m, area(n, W), lamps, room, it.room); if (/^emit_(bulb|led|warm|strip|hood)/.test(nm) && lamps.length) { notInProbes.add(n); this.bare.add(g.uuid); } return g; }
        if (nm.startsWith('fire_')) { n.visible = false; this.lightFire(n, holder, M, !room || room.outdoor, extra); return m; }
        if (nm.startsWith('water_')) { n.renderOrder = 4; n.castShadow = false; const w = poolMaterial({ kind: nm.includes('tub') || it.m.includes('tub') ? 'tub' : 'bath', outdoor: !room || room.outdoor, mode, room }); if (room && !room.outdoor) { room.mats.add(w); w.envMap = room.env; } this.disposables.push(w); return w; }
        const key = `item ${nm}`; let g = this.bases.get(key) as THREE.MeshPhysicalMaterial | undefined; if (!g && (g = glassMaterial(nm, false))) this.bases.set(key, g);
        if (g?.userData.mirror) { const use = { value: 0 }; const mm = lit(g, mode, room, { extra: this.mirrors.shader(use), key: `mirror#${this.mirrors.list.length}` }); this.mirrors.add(n, W.clone(), use); return mm; }
        if (g) { n.castShadow = false; n.renderOrder = 6; return lit(g, mode, room, /^shower/.test(it.m) && nm === 'glass_clear' ? { extra: drops, key: 'drops' } : {}); }
        if (cloth && /linen|cotton|sheer|voile|curtain/.test(nm)) { still = false; const sheer = /sheer/.test(it.m); if (sheer) n.castShadow = false; return kept(lit(m, mode, room, { through: sheer ? 0.9 : 0.35, key: 'sway' + own, extra: this.sway })); }
        return kept(lit(m, mode, room, nm === 'firebox' ? { darken: 0.35 } : { key: own }));
      };
      const plain = !Array.isArray(n.material); let still = true; n.material = Array.isArray(n.material) ? n.material.map(one) : one(n.material); still &&= plain && n.visible && !(n.material as THREE.Material).userData.mirror; for (let q: THREE.Object3D | null = n; q && still; q = q.parent) if (q.name === 'hinge_blades') still = false; if (still) this.still.push({ mesh: n, world: W.clone(), room: it.room });
    });
    for (const e of extra) holder.add(e); holder.matrixAutoUpdate = false; holder.matrix.copy(M); holder.userData = { item: it }; holder.updateMatrixWorld(true); if (!meta.hinges?.hinge_blades) holder.traverse(q => { q.matrixAutoUpdate = q.matrixWorldAutoUpdate = false; }); this.group.add(holder);
    if (meta.hinges?.hinge_blades) { const b = holder.getObjectByName('hinge_blades'); if (b) this.spinners.push({ o: b, v: 0, room: it.room }); }
    if (it.m === 'flue_cowl') { const at = new THREE.Vector3(0, meta.max?.[1] ?? 0.3, 0).applyMatrix4(M); const s = smoke(at, this.fire, this.smokeLight, this.wind); s.renderOrder = 3; this.group.add(s); this.disposables.push(s.geometry, s.material as THREE.Material); }
  }
  /** Fewer draws: see batch.ts. */
  private async join() {
    const made = await batch(this.still, this.group); for (const b of made) { this.disposables.push(b.geometry); if (this.bare.has((b.material as THREE.Material).uuid)) notInProbes.add(b); }
    const s = await shadowMesh([...this.still, ...this.walls.map(mesh => ({ mesh, world: mesh.matrix }))], made, this.group); if (s) this.disposables.push(s.geometry, s.material as THREE.Material); this.still = []; this.walls = [];
  }
  /** Goes up when something that casts a shadow has moved. */
  shadowVersion = 0; private walls: THREE.Mesh[] = [];
  private still: Piece[] = []; private bare = new Set<string>();
  /** Curtains stir while a door to the outside is open: more towards the hem, in slow folds. */
  private breeze = { value: 0 };
  private sway = (s: THREE.WebGLProgramParametersWithUniforms) => { s.uniforms.uBreeze = this.breeze; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uBreeze, uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float hem = clamp( - position.y / 2.2, 0.0, 1.0 ); hem *= hem; float t = uTime; transformed.z += uBreeze * hem * ( 0.10 + 0.07 * sin( t * 1.1 + position.x * 1.7 ) + 0.035 * sin( t * 2.3 - position.x * 4.1 + position.y * 1.3 ) ); transformed.x += uBreeze * hem * 0.03 * sin( t * 1.7 + position.x * 2.0 ); }'); };
  private lightFire(n: THREE.Mesh, holder: THREE.Object3D, M: THREE.Matrix4, outdoor: boolean, extra: THREE.Object3D[]) {
    n.geometry.computeBoundingBox(); const b = n.geometry.boundingBox!.clone().applyMatrix4(n.matrixWorld), f = flames(b.min, b.max, this.fire, this.fires.length + 1); if (outdoor) f.renderOrder = 3; extra.push(f); this.disposables.push(f.material as THREE.Material); const c = b.getCenter(new THREE.Vector3());
    if (/^firepit/.test(holder.name)) { const s = sparks(new THREE.Vector3(c.x, b.min.y + 0.1, c.z), (b.max.x - b.min.x) / 2, this.fire); s.renderOrder = 3; extra.push(s); this.disposables.push(s.geometry, s.material as THREE.Material); } this.fires.push({ p: c.applyMatrix4(M), mesh: f, outdoor });
  }

  /** The room a point is in, -1 outside. */
  roomAt(p: THREE.Vector3, margin = 0) { return this.rooms.findIndex(r => !r.outdoor && p.x > r.lo.x - margin && p.x < r.hi.x + margin && p.z > r.lo.z - margin && p.z < r.hi.z + margin && p.y > r.lo.y - 0.3 && p.y < r.hi.y + 0.3); }
  /** The room somebody stands in, -1 outside. The boxes of the rooms end at the inner faces of the walls, so an opening between two rooms belongs to neither: whoever stands there is in the nearer one, not outdoors. */
  private standing(p: THREE.Vector3) {
    const high = (r: RoomLight) => p.y > r.lo.y - 0.3 && p.y < r.hi.y + 0.3, off = (r: RoomLight) => Math.max(r.lo.x - p.x, p.x - r.hi.x, r.lo.z - p.z, p.z - r.hi.z); let at = this.roomAt(p), near = 0.15; if (at >= 0 || this.rooms.some(r => r.outdoor && high(r) && off(r) < 0)) return at;
    this.rooms.forEach((r, i) => { const d = off(r); if (!r.outdoor && high(r) && d < near) { near = d; at = i; } }); return at;
  }
  /** The camera has jumped: nobody walked there, so whatever follows the room slowly is there at once. */
  snap() { this.fresh = true; }
  /** Every frame: doors open for whoever comes near, lamps and fires follow the light, the view through the windows is balanced with the room. */
  update(dt: number, camera: THREE.Camera, c: Conditions) {
    const p = camera.position; let moved = false, breeze = 0;
    this.info.movers.forEach((m, i) => { const v = this.movers[i]; const d = Math.hypot(p.x - m.center[0], p.z - m.center[2]); v.target = this.held.get(i) ?? (m.auto && Math.abs(p.y - m.center[1]) < 1.6 && d < 1.9 ? 1 : m.rest); if (Math.abs(v.t - v.target) > 0.001) { v.t += (v.target - v.t) * (1 - Math.exp(-dt * 3.2)); moved = true; } if (m.outside) breeze = Math.max(breeze, v.t); }); if (moved) { this.poseMovers(); this.shadowVersion++; }
    // inside or out
    const at = this.standing(p), ease = 1 - Math.exp(-dt * 2.5); shared.indoor.value += ((at >= 0 ? 1 : 0) - shared.indoor.value) * (this.fresh ? 1 : ease); shared.sky.value = this.ctx?.scene.environment ?? shared.sky.value;
    const L = c.light, lum = (q: THREE.Color) => 0.2126 * q.r + 0.7152 * q.g + 0.0722 * q.b; const view = (lum(L.sky[1]) + lum(L.sky[2]) + lum(L.sky[3]) + lum(L.sky[4])) / 8 + lum(L.sky[5]) / 2, room = at >= 0 ? this.rooms[at].probeLum.value * 0.6 / Math.PI : view; this.veil.update(room, view, shared.indoor.value, this.fresh ? 1 : 1 - Math.exp(-dt * 1.4)); { const lit = this.rooms.filter(r => !r.outdoor), mean = lit.reduce((q, r) => q + r.probeLum.value, 0) / Math.max(1, lit.length) * 0.6 / Math.PI, t = Math.min(1, Math.max(0, (c.light.lamps - 0.6) / 0.4)); this.veil.shine(mean, view, t, shared.indoor.value); }
    // fire: burns up slowly; flames are as bright as a camera set for the room would like them
    this.fireAim = L.fire; this.fire.on.value += (this.fireAim - this.fire.on.value) * (this.fresh ? 1 : 1 - Math.exp(-dt * 0.9)); shared.flicker.value = flicker(shared.time.value); const g = Math.min(1.2, Math.max(0.03, room * 9)); this.fire.glow.value += (g - this.fire.glow.value) * (this.fresh ? 1 : ease); for (const f of this.fires) if (f.mesh) f.mesh.visible = this.fire.on.value > 0.004;
    this.smokeLight.value.copy(L.sky[0]).add(L.sky[3]).multiplyScalar(0.4).add(this.sunTint.copy(L.sun).multiplyScalar(0.06)); this.wind.value.set(0.25 + 0.9 * c.wind, 0.12 + 0.3 * c.wind);
    this.glow.update(this.fire.on.value, shared.flicker.value); this.rooms.forEach((r, i) => this.spots[i].forEach((s, k) => r.spotI.value[k].copy(s).multiplyScalar(k < r.fireN.value ? this.fire.on.value * (this.hearth[i] ?? 1) : r.lamp.value)));
    for (const s of this.spinners) { const run = c.snow < 0.5 && c.night < 0.9 ? 2.6 : 0; s.v += (run - s.v) * (1 - Math.exp(-dt * 0.6)); s.o.rotation.y -= s.v * dt; } this.breeze.value += (breeze * (0.35 + 1.2 * c.wind) - this.breeze.value) * (1 - Math.exp(-dt * 0.8));
    if (this.ctx) this.mirrors.scale = this.ctx.state.wire ? 0 : settings(this.ctx).mirror; this.mirrors.update(camera); this.fresh = false;
  }
  private fresh = true; private sunTint = new THREE.Color();
  private turned: { i: number; out: THREE.Mesh; in: THREE.Mesh }[] = [];
  poseMovers() { for (const d of this.turned) { d.in.visible = this.movers[d.i].t > 0.35; d.out.visible = !d.in.visible; } this.info.movers.forEach((m, i) => { const { node, t } = this.movers[i]; if (m.kind === 'hinge') node.rotation.y = m.amount * t; else node.position.set(m.axis[0], m.axis[1], m.axis[2]).multiplyScalar(m.amount * t); }); }

  private worker!: Worker; private waiting?: (v: any) => void; private lmTex!: THREE.DataTexture; private fireTex!: THREE.DataTexture;
  private async startWorker(id: string, design: string, sets: string, models: string) {
    const [w, h] = this.info.atlas; const tex = () => { const t = new THREE.DataTexture(new Uint16Array(w * h * 4), w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; }; this.lmTex = tex(); this.fireTex = tex(); (this.lmTex.image.data as Uint16Array).fill(0x3800);
    const res = await fetch(asset(`bake/${id}.gib.gz`)); if (!res.ok) { if (res.status !== 404) throw new Error(`light of ${id}: ${res.status}`); console.warn(`no baked light for ${id}`); this.finer(); return; } const baked = await res.arrayBuffer(); const proxies = await this.proxies();
    this.worker = new Worker(new URL('./light-worker.ts', import.meta.url), { type: 'module' }); this.worker.onmessage = e => { if (e.data.type === 'finer') { if (e.data.message) console.warn('light:', e.data.message); this.finer(); return; } if (e.data.type === 'error') console.warn('light:', e.data.message); this.waiting?.(e.data); this.waiting = undefined; }; this.worker.onerror = e => { this.waiting?.({ type: 'error', message: e.message }); this.waiting = undefined; }; const r = await this.ask({ type: 'load', design, sets, models, baked, proxies }); this.hasLight = r.type === 'loaded'; if (!this.hasLight) { fault(); this.finer(); }
  }
  private ask(m: any): Promise<any> { return new Promise(res => { this.waiting = res; this.worker.postMessage(m); }); }
  private busy = false; private next?: SkyLight; private last?: SkyLight; private work: Promise<void> = Promise.resolve();
  /** The worker has its finer table for the sun's bounce: solve the last sky again. A question that is under way already uses it. */
  private finer = () => {}; private fine = new Promise<void>(f => { this.finer = () => { f(); if (this.last && !this.busy) this.work = this.relight(this.last); }; });
  /** Resolves when the light has its final quality, a few seconds after loading. Pictures wait for it. */
  async settled() { await this.fine; await this.work; }
  /** Solve the light for this sky and upload it. Calls that arrive while busy collapse into the last one. */
  async relight(s: SkyLight): Promise<void> {
    this.lampsOut.value = s.lamps; shared.lm.value = this.lmTex; shared.lmFire.value = this.fireTex; if (!this.hasLight) return; this.last = s; if (this.busy) { this.next = s; return; } this.busy = true;
    const a = new Float32Array(27); s.sky.forEach((c, i) => a.set([c.r, c.g, c.b], i * 3)); a.set(s.sunDir.toArray(), 18); a.set([s.sun.r, s.sun.g, s.sun.b], 21); a[24] = s.lamps; a[25] = s.fire; a[26] = s.auto ? 1 : 0; const r = await this.ask({ type: 'light', sky: a }); this.busy = false;
    if (r.type === 'light') { this.lightMs = r.ms; (this.lmTex.image as any).data = r.map; this.lmTex.needsUpdate = true; (this.fireTex.image as any).data = r.fire; this.fireTex.needsUpdate = true; this.rooms.forEach((q, i) => { q.lamp.value = r.rooms[i]; this.hearth[i] = s.fire > 0.01 ? r.rooms[this.rooms.length + i] / s.fire : 1; }); this.volumes(r.vol); } if (this.next) { const n = this.next; this.next = undefined; await this.relight(n); }
  }
  private volumes(v: Uint16Array) {
    let base = 0; const f = THREE.DataUtils.fromHalfFloat, mean = new Map<RoomLight, [number, number]>();
    this.info.rooms.forEach((r, i) => {
      const n = r.grid[0] * r.grid[1] * r.grid[2], room = this.rooms[i]; for (let c = 0; c < 3; c++) { let t = room.vol[c].value; if (!t) { t = room.vol[c].value = new THREE.Data3DTexture(new Uint16Array(n * 4), ...r.grid); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; } const d = t.image.data as unknown as Uint16Array; for (let p = 0; p < n; p++) for (let j = 0; j < 4; j++) d[p * 4 + j] = v[(base + p) * 12 + c * 4 + j]; t.needsUpdate = true; }
      let s = 0; for (let p = 0; p < n; p++) s += 0.2126 * f(v[(base + p) * 12]) + 0.7152 * f(v[(base + p) * 12 + 4]) + 0.0722 * f(v[(base + p) * 12 + 8]); const q = mean.get(room.peers[0]) ?? [0, 0], size = (r.hi[0] - r.lo[0]) * (r.hi[1] - r.lo[1]) * (r.hi[2] - r.lo[2]); mean.set(room.peers[0], [q[0] + s / n * size, q[1] + size]); base += n;
    });
    for (const [r, q] of mean) { r.probeRaw.value = Math.max(1e-5, q[0] / q[1] * 0.886); const b = r.bounce.value; r.probeLum.value = r.probeRaw.value * (0.2126 * b.r + 0.7152 * b.g + 0.0722 * b.b); }
  }
  dispose() {
    this.last = undefined; this.finer(); this.worker?.terminate(); for (const d of this.disposables) d.dispose(); this.veil?.dispose(); this.mirrors.dispose(); this.glow.dispose(); this.group.traverse(o => notInProbes.delete(o));
    for (const r of this.rooms) { r.vol.forEach(v => v.value?.dispose()); (r.env?.userData as any)?.rt?.dispose(); } this.lmTex?.dispose(); this.fireTex?.dispose(); forgetMaterials(this.mats);
  }
}
/** Square metres of the triangles `ix` of the structure. */
function size(v: Float32Array, ix: Uint32Array) { const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let s = 0; for (let i = 0; i < ix.length; i += 3) { a.fromArray(v, ix[i] * 10); b.fromArray(v, ix[i + 1] * 10).sub(a); c.fromArray(v, ix[i + 2] * 10).sub(a); s += b.cross(c).length() / 2; } return s; }
