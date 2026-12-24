// A reflection picture per room, taken from its middle whenever the light has changed. Shared by everything in the room.
import * as THREE from 'three';
import type { RoomLight } from './lighting';
export class RoomProbes {
  private pmrem: THREE.PMREMGenerator; private rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false }); private cam = new THREE.CubeCamera(0.06, 400, this.rt); private queue: RoomLight[] = [];
  constructor(private renderer: THREE.WebGLRenderer) { this.pmrem = new THREE.PMREMGenerator(renderer); }
  /** Queue the rooms, nearest to the eye first. */
  request(rooms: RoomLight[], eye: THREE.Vector3) { this.queue = rooms.filter(r => !r.outdoor).sort((a, b) => a.probePos.distanceToSquared(eye) - b.probePos.distanceToSquared(eye)); }
  get pending() { return this.queue.length; }
  /** Take one room's picture. Call once per frame. */
  step(scene: THREE.Scene) { const r = this.queue.shift(); if (!r) return false; const tm = this.renderer.toneMapping, sh = this.renderer.shadowMap.autoUpdate; this.renderer.toneMapping = THREE.NoToneMapping; this.renderer.shadowMap.autoUpdate = false; this.cam.position.copy(r.probePos); this.cam.update(this.renderer, scene); const t = this.pmrem.fromCubemap(this.rt.texture); const old = r.env; r.env = t.texture; (t.texture as any).userData = { rt: t }; for (const m of r.mats) { if (!m.envMap) m.needsUpdate = true; m.envMap = t.texture; } (old as any)?.userData?.rt?.dispose(); this.renderer.toneMapping = tm; this.renderer.shadowMap.autoUpdate = sh; return true; }
}
