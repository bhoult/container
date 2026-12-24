// A reflection picture per room, taken from its middle whenever the light has changed. Shared by everything in the room.
import * as THREE from 'three';
import type { Ctx } from '../state';
import { settings } from './quality';
import { shared, type RoomLight } from './lighting';

/** Things that must not show in reflection pictures: bare bulbs (they are added as highlights in the shader). */
export const notInProbes = new Set<THREE.Object3D>();
const FACES = 2; // cube faces drawn per step while the program runs
export class RoomProbes {
  private pmrem: THREE.PMREMGenerator; private rt: THREE.WebGLCubeRenderTarget; private cam: THREE.CubeCamera; private queue: RoomLight[] = []; private now: { room: RoomLight; face: number; fresh: boolean } | null = null; private shaders = -1; private again: { room: RoomLight; at: number }[] = [];
  constructor(private renderer: THREE.WebGLRenderer, private ctx?: Ctx) { this.pmrem = new THREE.PMREMGenerator(renderer); this.rt = this.target(256); this.cam = new THREE.CubeCamera(0.06, 80, this.rt); }
  private target(size: number) { return new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false }); }
  private fit() { const size = this.ctx ? settings(this.ctx).probe : 256; if (size !== this.rt.width) { this.rt.dispose(); this.rt = this.target(size); this.cam.renderTarget = this.rt; } }
  /** Pictures that no room uses at present. They are kept and used again, also by the next home: the first use of a new one can hold up the graphics card for a tenth of a second and more when other programs are busy on it. */
  private spare: THREE.WebGLCubeRenderTarget[] = [];
  private filtered() { const size = this.rt.width; for (const s of this.spare.filter(s => s.width !== size)) s.dispose(); this.spare = this.spare.filter(s => s.width === size); const t = this.pmrem.fromCubemap(this.rt.texture, this.spare.pop() ?? null); t.texture.userData = { rt: { dispose: () => { if (!this.spare.includes(t)) this.spare.push(t); } } }; return t; }
  /** Behind the gallery: have pictures ready for a home with this many rooms. */
  async stock(rooms: number, go: () => Promise<boolean>): Promise<boolean> { this.fit(); const made: THREE.WebGLCubeRenderTarget[] = []; try { while (this.spare.length + made.length < rooms) { const s = this.spare; this.spare = []; made.push(this.filtered()); this.spare = s; if (!(await go())) return false; } return true; } finally { this.spare.push(...made); } }
  /** Queue the rooms. */
  request(rooms: RoomLight[], eye: THREE.Vector3) { this.eye.copy(eye); this.now = null; this.again = this.again.filter(a => rooms.includes(a.room)); this.queue = rooms.filter(r => !r.outdoor && r.peers[0] === r); }
  private eye = new THREE.Vector3();
  /** Chosen when its turn comes, because people walk: first rooms that have no picture at all (they show the sky's reflections until then), then the nearest. */
  private next() { const e = this.ctx?.camera.position ?? this.eye, far = (r: RoomLight) => r.probePos.distanceToSquared(e) + (r.env ? 1e6 : 0); let best = 0; this.queue.forEach((r, i) => { if (far(r) < far(this.queue[best])) best = i; }); return this.queue.splice(best, 1)[0] as RoomLight | undefined; }
  /** Rooms still to do now. The driver sometimes drops the first draw of a new material, and drawing twice at once does not help: rooms whose picture met new shaders come round again after a while. */
  get pending() { if (this.again.length && !this.queue.length && !this.now) { const t = performance.now(); this.queue = this.again.filter(a => a.at < t).map(a => a.room); this.again = this.again.filter(a => a.at >= t); } return this.queue.length + (this.now ? 1 : 0); }
  /** Work on the next room's picture: a part of it per call. */
  step(scene: THREE.Scene, faces = FACES) {
    const r = this.renderer; if (!this.now) {
      const room = this.next(); if (!room) return false; this.fit();
      this.cam.position.copy(room.probePos); this.cam.updateMatrixWorld(true); if (this.cam.coordinateSystem !== r.coordinateSystem) { this.cam.coordinateSystem = r.coordinateSystem; this.cam.updateCoordinateSystem(); this.cam.updateMatrixWorld(true); } const n = r.info.programs?.length ?? 0; this.now = { room, face: 0, fresh: n !== this.shaders || !room.env }; this.shaders = n;
    }
    const { room } = this.now, target = r.getRenderTarget(), tm = r.toneMapping, sh = r.shadowMap.autoUpdate, ind = shared.indoor.value; r.toneMapping = THREE.NoToneMapping; r.shadowMap.autoUpdate = false; shared.indoor.value = 1; const hid = [...notInProbes].filter(o => o.visible); for (const o of hid) o.visible = false;
    for (let i = 0; i < faces && this.now.face < 6; i++, this.now.face++) { r.setRenderTarget(this.rt, this.now.face); r.clear(); r.render(scene, this.cam.children[this.now.face] as THREE.PerspectiveCamera); }
    for (const o of hid) o.visible = true; shared.indoor.value = ind; r.toneMapping = tm; r.shadowMap.autoUpdate = sh; r.setRenderTarget(target); if (this.now.face < 6) return true; const n = r.info.programs?.length ?? 0; if ((this.now.fresh || n !== this.shaders) && !this.again.some(a => a.room === room)) this.again.push({ room, at: performance.now() + 150 }); this.shaders = n; this.now = null;
    const t = this.filtered(); const old = room.env; for (const p of room.peers) p.env = t.texture; room.probeAt.value = room.probeLum.value; for (const m of room.mats) { if (!m.envMap) m.needsUpdate = true; m.envMap = t.texture; } (old?.userData as any)?.rt?.dispose(); return true;
  }
}
