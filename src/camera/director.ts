// Stub: circles the house. The real one flies the tour and hands the camera over.
import * as THREE from 'three';
import type { Home } from '../house/home';
import type { Ctx, DirectorLike, Mode, TourStop, WorldLike } from '../state';
export class Director implements DirectorLike {
  stops: TourStop[] = []; progress = 0; duration = 60; playing = true; speed = 1; private hero = { eye: new THREE.Vector3(9, 2, 10), look: new THREE.Vector3(0, 1.5, 0), fov: 50 };
  constructor(private ctx: Ctx) {}
  heroPose(h: Home) { const q = h.design.hero; return q ? { eye: new THREE.Vector3(...(q.eye as [number, number, number])), look: new THREE.Vector3(...(q.look as [number, number, number])), fov: q.fov ?? 50 } : this.hero; }
  setHome(h: Home | null, _w: WorldLike | null) { if (h) this.hero = this.heroPose(h); this.progress = 0; } play() { this.playing = true; } pause() { this.playing = false; } seek(t: number) { this.progress = t; } goRoom(_id: string) {} setMode(_m: Mode) {}
  update(dt: number) { if (this.playing) this.progress = (this.progress + dt * this.speed / this.duration) % 1; const c = this.ctx.camera, a = this.progress * Math.PI * 2; c.position.copy(this.hero.eye).sub(this.hero.look).applyAxisAngle(new THREE.Vector3(0, 1, 0), a).add(this.hero.look); c.lookAt(this.hero.look); if (c.fov !== this.hero.fov) { c.fov = this.hero.fov; c.updateProjectionMatrix(); } }
}
