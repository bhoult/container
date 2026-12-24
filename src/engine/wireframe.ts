// Stub: swaps every material for plain wire lines.
import * as THREE from 'three';
import type { Ctx, WireLike } from '../state';
import type { Post } from './post';
export class Wire implements WireLike {
  on = false; private m = new THREE.MeshBasicMaterial({ color: 0x9fd0ff, wireframe: true });
  constructor(private ctx: Ctx, _post: Post) {}
  set(on: boolean, _snap: boolean) { this.on = on; } refresh() {} update(_dt: number) {}
  render(_dt: number) { if (!this.on) return false; const { scene, renderer, camera } = this.ctx; const b = scene.background; scene.background = new THREE.Color(0x0b1420); scene.overrideMaterial = this.m; renderer.setRenderTarget(null); renderer.render(scene, camera); scene.overrideMaterial = null; scene.background = b; return true; }
}
