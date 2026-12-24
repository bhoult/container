// One home in the scene: generated structure, furniture, light. Geometry comes from the wasm module; light from the worker.
import * as THREE from 'three';
import init, { Home as Core } from '../wasm/core.js';
import wasmUrl from '../wasm/core_bg.wasm?url';
import { asset, loadGLB } from '../engine-assets';
import { applyLibrary, libMaterial, libraryReady } from '../engine/library';
import { lit, refreshMaterials, forgetMaterials, shared, type RoomLight } from '../engine/lighting';
import type { HomeInfo, ItemInfo } from './types';
import type { SkyLight } from '../world/sky';
import type { Conditions } from '../state';

let wasm: Promise<unknown> | undefined; const text = new Map<string, Promise<string>>(); const getText = (p: string) => { let t = text.get(p); if (!t) text.set(p, t = fetch(p).then(r => { if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.text(); })); return t; };
/** The wasm module on the main thread, initialised once. */
export const wasmReady = () => wasm ??= init({ module_or_path: wasmUrl });
export const designUrl = (id: string) => `${new URL('./', document.baseURI).href}designs/${id}.json`;

export class Home {
  group = new THREE.Group(); info!: HomeInfo; design!: any; rooms: RoomLight[] = []; movers: { node: THREE.Group; t: number; target: number }[] = []; emitters: THREE.MeshStandardMaterial[] = []; fires: { p: THREE.Vector3; mesh?: THREE.Object3D }[] = [];
  private worker!: Worker; private waiting?: (v: any) => void; private lmTex!: THREE.DataTexture; private fireTex!: THREE.DataTexture; hasLight = false; lampLevel = { value: 0 }; missing: string[] = []; lightMs = 0;

  /** Exactly what went into the generator, for other wasm instances (collision). */
  source!: { design: string; sets: string; models: string };
  private prx?: Promise<[string, ArrayBuffer][]>;
  /** The coarse models (.prx) of everything in this home, fetched once. Copy the buffers before transferring them. */
  proxies() { const have = JSON.parse(this.source.models); return this.prx ??= Promise.all([...new Set(this.info.items.map(i => i.m))].filter(n => have[n]).map(async n => { const r = await fetch(asset(`models/${n}.prx`)); return r.ok ? [[n, await r.arrayBuffer()] as [string, ArrayBuffer]] : []; })).then(v => v.flat()); }
  private held = new Map<number, number>();
  /** Keep door `i` this far open (0 to 1), whoever stands near; null lets it go again. */
  hold(i: number, v: number | null) { if (v === null) this.held.delete(i); else this.held.set(i, v); }

  static async load(id: string, progress: (f: number) => void = () => {}): Promise<Home> {
    const h = new Home(); await wasmReady(); const [design, sets, models] = await Promise.all([getText(designUrl(id)), getText(asset('textures/index.json')), getText(asset('models/index.json'))]); h.design = JSON.parse(design); h.source = { design, sets, models }; const core = new Core(design, sets, models); h.info = JSON.parse(core.info()); progress(0.1);
    h.makeRooms(); h.structure(core.vertices(), core.indices()); core.free(); const names = [...new Set(h.info.items.map(i => i.m))]; const have = JSON.parse(models); h.missing = names.filter(n => !have[n]); if (h.missing.length) console.warn(`no model yet: ${h.missing.join(', ')}`); let done = 0; const good = names.filter(n => have[n]);
    const light = h.startWorker(id, design, sets, models); await Promise.all(good.map(async n => { try { await loadGLB(`models/${n}.glb`); } catch (e) { console.warn(`model ${n}: ${e}`); } progress(0.1 + 0.6 * ++done / good.length); })); for (const it of h.info.items) if (have[it.m]) await h.place(it); await libraryReady(); refreshMaterials(); progress(0.85); await light; progress(1); return h;
  }
  private makeRooms() {
    for (const r of this.info.rooms) { const lo = new THREE.Vector3(...r.lo), hi = new THREE.Vector3(...r.hi); const c = lo.clone().add(hi).multiplyScalar(0.5); c.y = lo.y + 1.35; this.rooms.push({ lo, hi, probePos: c, vol: [0, 1, 2].map(() => ({ value: null })), volLo: lo.clone().addScalar(0.06), volSize: hi.clone().sub(lo).subScalar(0.12), volGrid: new THREE.Vector3(...r.grid), env: null, probeLum: { value: 1 }, mats: new Set(), outdoor: r.outdoor }); }
  }
  private special(name: string, tint?: string | null): THREE.Material | undefined {
    if (name.startsWith('glass')) { const frost = name.startsWith('glassfrost'); return new THREE.MeshPhysicalMaterial({ name, color: 0x0a0d0c, roughness: frost ? 0.45 : 0.02, metalness: 0, transparent: true, opacity: frost ? 0.55 : 0.06, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: false, ior: 1.5, ...(frost ? { color: 0xcfd6d4 } : {}) }); }
    if (name.startsWith('mirror')) return new THREE.MeshPhysicalMaterial({ name, color: 0xf2f4f4, roughness: 0.02, metalness: 1 });
    void tint; return undefined;
  }
  private specials = new Map<string, THREE.Material>();
  material(name: string, tint: string | null, mode: 0 | 1 | 2 | 3, room: number, weather = false) { let base: THREE.Material | undefined = this.specials.get(name); if (!base) { base = this.special(name, tint); if (base) this.specials.set(name, base); } return lit(base ?? libMaterial(name.replace(/^lib_/, ''), tint ?? undefined), mode, this.rooms[room], weather); }
  private structure(v: Float32Array, idx: Uint32Array) {
    const ib = new THREE.InterleavedBuffer(v, 10); const attr = { position: new THREE.InterleavedBufferAttribute(ib, 3, 0), normal: new THREE.InterleavedBufferAttribute(ib, 3, 3), uv: new THREE.InterleavedBufferAttribute(ib, 2, 6), lmuv: new THREE.InterleavedBufferAttribute(ib, 2, 8) };
    for (const m of this.info.movers) { const node = new THREE.Group(); node.name = `mover_${m.kind}`; if (m.kind === 'hinge') node.position.set(...m.origin); this.group.add(node); this.movers.push({ node, t: m.rest, target: m.rest }); }
    for (const p of this.info.parts) {
      const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(attr)) g.setAttribute(k, a); const ix = idx.slice(p.i, p.i + p.ni); for (let i = 0; i < ix.length; i++) ix[i] += p.v; g.setIndex(new THREE.BufferAttribute(ix, 1)); const box = new THREE.Box3(), q = new THREE.Vector3(); for (let i = p.v; i < p.v + p.nv; i++) box.expandByPoint(q.set(v[i * 10], v[i * 10 + 1], v[i * 10 + 2])); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const m = new THREE.Mesh(g, this.material(p.mat, p.tint, p.light, p.room, p.cat === 'window' && !p.mat.startsWith('glass'))); m.name = `${p.cat}:${p.mat}`; m.userData = { cat: p.cat, room: p.room }; const glass = p.mat.startsWith('glass'); m.castShadow = !glass; m.receiveShadow = !glass; if (glass) m.renderOrder = 5;
      if (p.mover >= 0) { const mv = this.info.movers[p.mover]; if (mv.kind === 'hinge') m.position.set(-mv.origin[0], -mv.origin[1], -mv.origin[2]); this.movers[p.mover].node.add(m); } else this.group.add(m);
    } this.poseMovers();
  }
  /** Every frame: doors open for whoever comes near, lamps and fires follow the light. */
  update(dt: number, camera: THREE.Camera, c: Conditions) {
    const p = camera.position; let moved = false; this.info.movers.forEach((m, i) => { const v = this.movers[i]; const d = Math.hypot(p.x - m.center[0], p.z - m.center[2]); v.target = this.held.get(i) ?? (m.auto && Math.abs(p.y - m.center[1]) < 1.6 && d < 1.9 ? 1 : m.rest); if (Math.abs(v.t - v.target) > 0.001) { v.t += (v.target - v.t) * (1 - Math.exp(-dt * 3.2)); moved = true; } }); if (moved) this.poseMovers();
    for (const e of this.emitters) e.emissiveIntensity = 0.01 + c.light.lamps * 0.25; const t = performance.now() / 1000; shared.flicker.value = c.light.fire > 0 ? 1 + 0.12 * Math.sin(t * 7.3) * Math.sin(t * 3.1) + 0.06 * Math.sin(t * 17.7) : 0;
  }
  poseMovers() { this.info.movers.forEach((m, i) => { const { node, t } = this.movers[i]; if (m.kind === 'hinge') node.rotation.y = m.amount * t; else node.position.set(m.axis[0], m.axis[1], m.axis[2]).multiplyScalar(m.amount * t); }); }
  private async place(it: ItemInfo) {
    let gltf; try { gltf = await loadGLB(`models/${it.m}.glb`); } catch { return; } const o = gltf.scene.clone(true); applyLibrary(o, it.tint); const holder = new THREE.Group(); holder.name = it.m; holder.matrixAutoUpdate = false; holder.matrix.fromArray(it.mat); holder.add(o); holder.userData = { item: it }; const room = this.rooms[it.room]; const mode = room ? 2 : 3;
    o.traverse(n => { if (!(n instanceof THREE.Mesh)) return; const one = (m: THREE.Material) => { const nm = m.name || ''; if (/^(emit|screen)/.test(nm)) { const e = new THREE.MeshStandardMaterial({ name: nm, color: 0x111111, emissive: (m as THREE.MeshStandardMaterial).emissive?.getHex() ? (m as THREE.MeshStandardMaterial).emissive : new THREE.Color(1, 0.78, 0.52), emissiveMap: (m as THREE.MeshStandardMaterial).emissiveMap }); e.userData.kind = nm.split('_')[1] ?? ''; this.emitters.push(e); return e; } if (nm.startsWith('fire')) { n.visible = false; const p = new THREE.Vector3(); n.geometry.computeBoundingBox(); n.geometry.boundingBox!.getCenter(p); this.fires.push({ p: p.applyMatrix4(n.matrix).applyMatrix4(holder.matrix), mesh: n }); return m; } return lit(this.special(nm) ?? m, mode as 2 | 3, room); };
      n.material = Array.isArray(n.material) ? n.material.map(one) : one(n.material); const glass = /^glass/.test((Array.isArray(n.material) ? n.material[0] : n.material).name); n.castShadow = !glass; n.receiveShadow = true; if (glass) n.renderOrder = 6; });
    holder.updateMatrixWorld(true); this.group.add(holder);
  }
  private async startWorker(id: string, design: string, sets: string, models: string) {
    const [w, h] = this.info.atlas; const tex = () => { const t = new THREE.DataTexture(new Uint16Array(w * h * 4), w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; }; this.lmTex = tex(); this.fireTex = tex(); shared.lm.value = this.lmTex; shared.lmFire.value = this.fireTex; (this.lmTex.image.data as Uint16Array).fill(0x3800);
    const res = await fetch(asset(`bake/${id}.gib.gz`)); if (!res.ok) { console.warn(`no baked light for ${id}`); return; } const baked = await res.arrayBuffer(); const proxies = await this.proxies();
    this.worker = new Worker(new URL('./light-worker.ts', import.meta.url), { type: 'module' }); this.worker.onmessage = e => { if (e.data.type === 'error') console.warn('light:', e.data.message); this.waiting?.(e.data); this.waiting = undefined; }; const r = await this.ask({ type: 'load', design, sets, models, baked, proxies }); this.hasLight = r.type === 'loaded';
  }
  private ask(m: any): Promise<any> { return new Promise(res => { this.waiting = res; this.worker.postMessage(m); }); }
  private busy = false; private next?: SkyLight;
  /** Solve the light for this sky and upload it. Calls that arrive while busy collapse into the last one. */
  async relight(s: SkyLight) {
    this.lampLevel.value = s.lamps; if (!this.hasLight) return; if (this.busy) { this.next = s; return; } this.busy = true; const a = new Float32Array(26); s.sky.forEach((c, i) => a.set([c.r, c.g, c.b], i * 3)); a.set(s.sunDir.toArray(), 18); a.set([s.sun.r, s.sun.g, s.sun.b], 21); a[24] = s.lamps; a[25] = s.fire; const r = await this.ask({ type: 'light', sky: a }); this.busy = false;
    if (r.type === 'light') { this.lightMs = r.ms; (this.lmTex.image as any).data = r.map; this.lmTex.needsUpdate = true; (this.fireTex.image as any).data = r.fire; this.fireTex.needsUpdate = true; this.volumes(r.vol); } if (this.next) { const n = this.next; this.next = undefined; await this.relight(n); }
  }
  private volumes(v: Uint16Array) {
    let base = 0; this.info.rooms.forEach((r, i) => { const n = r.grid[0] * r.grid[1] * r.grid[2]; const room = this.rooms[i]; for (let c = 0; c < 3; c++) { let t = room.vol[c].value; if (!t) { t = room.vol[c].value = new THREE.Data3DTexture(new Uint16Array(n * 4), ...r.grid); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; } const d = t.image.data as unknown as Uint16Array; for (let p = 0; p < n; p++) for (let j = 0; j < 4; j++) d[p * 4 + j] = v[(base + p) * 12 + c * 4 + j]; t.needsUpdate = true; }
      const f = THREE.DataUtils.fromHalfFloat; let s = 0; for (let p = 0; p < n; p++) s += 0.2126 * f(v[(base + p) * 12]) + 0.7152 * f(v[(base + p) * 12 + 4]) + 0.0722 * f(v[(base + p) * 12 + 8]); room.probeLum.value = Math.max(1e-5, s / n * 0.886); base += n; });
  }
  dispose() { this.worker?.terminate(); this.group.traverse(o => { if (o instanceof THREE.Mesh && o.name.includes(':')) o.geometry.dispose(); }); for (const r of this.rooms) { r.vol.forEach(v => v.value?.dispose()); r.env?.dispose(); } this.lmTex?.dispose(); this.fireTex?.dispose(); forgetMaterials(); }
}
