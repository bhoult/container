// Everything that has to be ready before a home is shown, without blocking the page: its shaders, and which rooms one sees into at the start (their reflections are taken first).
// Holding back furniture that is out of sight was tried: it saves 1 of 80 shaders, because what is in sight uses the same ones.
import * as THREE from 'three';
import type { RoomLight } from './lighting';

type Drawn = THREE.Mesh & { isPoints?: boolean; isLine?: boolean; isSprite?: boolean };
type Program = { isReady(): boolean; getUniforms(): unknown; usedTimes: number; type: string };
export interface View { x: number; y: number; z: number; yaw: number; pitch: number; fov: number }

const pause = () => new Promise<void>(f => setTimeout(f)), drawn = (o: any): o is Drawn => !!(o.isMesh || o.isPoints || o.isLine || o.isSprite) && !!o.material, list = (m: THREE.Material | THREE.Material[]) => (Array.isArray(m) ? m : [m]);
/** Only some objects, for renderer.compile(), which asks for a scene. */
const some = (l: THREE.Object3D[]) => ({ traverse: (f: (o: THREE.Object3D) => void) => l.forEach(f), traverseVisible() { /* the lights come from the whole scene */ } }) as unknown as THREE.Scene;
const roomOf = (o: THREE.Object3D): number => { for (let q: THREE.Object3D | null = o; q; q = q.parent) { if (q.userData.item) return q.userData.item.room ?? -1; if (typeof q.userData.room === 'number') return q.userData.room; } return -1; };

const W = 320, H = 180, SIDE = 4, WARM = 29;
const number = new THREE.ShaderMaterial({ name: 'number', side: THREE.DoubleSide, toneMapped: false, uniforms: { id: { value: 0 } }, vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'uniform float id; void main(){ gl_FragColor = vec4( id, 0.0, 0.0, 1.0 ); }' });
/** The rooms that show from these views, through glass too: a small picture for each view, with the number of the room at each point. */
export async function roomsSeen(r: THREE.WebGLRenderer, group: THREE.Group, camera: THREE.PerspectiveCamera, views: View[]): Promise<Set<number>> {
  const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = false; const walk = (o: THREE.Object3D) => { if (!o.visible) return; if (drawn(o) && o.layers.isEnabled(0) && !list(o.material).some(m => m.transparent || m.alphaTest > 0 || !m.colorWrite)) {
    const id = roomOf(o) + 1, m = new THREE.Mesh(o.geometry, number); m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.matrixWorld.copy(o.matrixWorld); m.frustumCulled = o.frustumCulled; m.onBeforeRender = () => { number.uniforms.id.value = id / 255; number.uniformsNeedUpdate = true; }; scene.add(m); } for (const c of o.children) walk(c); }; walk(group);
  const rt = new THREE.WebGLRenderTarget(W * SIDE, H * SIDE, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }), cam = new THREE.PerspectiveCamera(50, camera.aspect, camera.near, camera.far), use = views.slice(0, SIDE * SIDE); let t = performance.now();
  for (const [i, v] of use.entries()) {
    cam.fov = Math.min(110, v.fov * 1.12); cam.updateProjectionMatrix(); cam.position.set(v.x, v.y, v.z); cam.rotation.set(v.pitch, v.yaw, 0, 'YXZ'); cam.updateMatrixWorld(true); const was = r.getRenderTarget(), auto = r.autoClear, sh = r.shadowMap.autoUpdate, cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(); r.autoClear = r.shadowMap.autoUpdate = false;
    rt.viewport.set(i % SIDE * W, (i / SIDE | 0) * H, W, H); r.setRenderTarget(rt); if (!i) { r.setClearColor(0, 0); r.clear(); } r.render(scene, cam); r.setRenderTarget(was); r.autoClear = auto; r.shadowMap.autoUpdate = sh; r.setClearColor(cc, ca); if (performance.now() - t > 12) { await pause(); t = performance.now(); }
  }
  const px = new Uint8Array(W * SIDE * H * SIDE * 4); await r.readRenderTargetPixelsAsync(rt, 0, 0, W * SIDE, H * SIDE, px); rt.dispose(); const count = new Uint32Array(256 * SIDE * SIDE); for (let i = 0, n = W * SIDE * H * SIDE; i < n; i++) { const id = px[i * 4]; if (id) count[((i % (W * SIDE) / W | 0) + (i / (W * SIDE) / H | 0) * SIDE) * 256 + id]++; }
  const rooms = new Set<number>(); count.forEach((n, i) => { if (n > W * H / 1000) rooms.add(i % 256 - 1); }); return rooms;
}

export class Staging {
  private kept = new WeakSet<object>(); private used = new WeakSet<object>(); private queue: Drawn[] = []; private waiting: { o: Drawn; programs: Program[] }[] = []; private tiny: THREE.WebGLRenderTarget | null = null; private eye = new THREE.PerspectiveCamera(50, 1, 0.1, 10);
  constructor(private r: THREE.WebGLRenderer, private scene: THREE.Scene, private camera: THREE.PerspectiveCamera) { this.eye.layers.set(WARM); }
  get left() { return this.queue.length + this.waiting.length; }
  drop() { this.queue.length = this.waiting.length = 0; }

  private get programs() { return (this.r.info.programs ?? []) as unknown as Program[]; }
  private ask(l: Drawn[], target: THREE.WebGLRenderTarget) { const r = this.r, was = r.getRenderTarget(); r.setRenderTarget(target); const p = r.compileAsync(some(l), this.camera, this.scene); r.setRenderTarget(was); return p; }
  /** Programs outlive the home or place that needed them, so that coming back compiles nothing. Not those of ShaderMaterials: three gives each new one another name, so they would never be found again. */
  private keep(p: Program) { this.used.add(p); if (this.programs.length < 400 && !this.kept.has(p) && !/ShaderMaterial$/.test(p.type)) { this.kept.add(p); p.usedTimes++; } }
  /** Compile what the scene shows, and what is switched off at the moment (rain, snow, other states of doors): at once if `off`, else later in tick(). Things on layers that the camera does not draw are left out.
   *  `target` must be of the kind that the scene is drawn into (its format is part of a shader). */
  async compile(target: THREE.WebGLRenderTarget, off: boolean, step?: (f: number) => void, mark?: (n: string) => void, stop?: () => boolean) {
    this.drop(); this.scene.updateMatrixWorld(); const on: Drawn[] = [], not: Drawn[] = []; const walk = (o: THREE.Object3D, v: boolean) => { v &&= o.visible; if (drawn(o) && o.layers.test(this.camera.layers)) (v ? on : not).push(o); for (const c of o.children) walk(c, v); }; walk(this.scene, true);
    const ready = this.ask(off ? [...on, ...not] : on, target); mark?.('asked'); await ready; if (stop?.()) return; mark?.('compiled');
    // the driver still has to finish each program when it is used for the first time: one by one here, with room for the page in between
    const l = [...this.programs]; let t = performance.now(); for (const [i, p] of l.entries()) { p.getUniforms(); this.keep(p); if (performance.now() - t > 20) { step?.((i + 1) / l.length); await pause(); if (stop?.()) return; t = performance.now(); } }
    if (off) return; this.queue = not; if (target.samples !== this.tiny?.samples) { this.tiny?.dispose(); this.tiny = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: target.samples, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); }
  }
  /** Once per frame, after drawing: the shaders of things that are switched off, each used once on a tiny target. */
  tick(target: THREE.WebGLRenderTarget) {
    const end = performance.now() + 2; let warm = 1; this.waiting = this.waiting.filter(w => { if (!w.programs.every(p => p.isReady())) return true; const cold = w.programs.filter(p => !this.used.has(p)); if (!cold.length) return false; if (warm-- > 0) { this.warm(w.o); for (const p of cold) this.keep(p); return false; } return true; });
    while (this.queue.length && this.waiting.length < 3 && performance.now() < end) { const o = this.queue.shift()!; void this.ask([o], target); const programs = list(o.material).map(m => (this.r as any).properties.get(m).currentProgram as Program).filter(Boolean); if (programs.some(p => !this.used.has(p))) this.waiting.push({ o, programs }); }
  }
  /** Draw one object on 4 by 4 points, with all the lights of the scene. */
  private warm(o: Drawn) {
    if (o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return; // mirrors and the like draw pictures of their own first
    const r = this.r, s = this.scene, m = o.layers.mask, cull = o.frustumCulled, was = r.getRenderTarget(), sh = r.shadowMap.autoUpdate, up = s.matrixWorldAutoUpdate, off: THREE.Object3D[] = []; s.traverse(l => { if ((l as THREE.Light).isLight) l.layers.enable(WARM); }); for (let q: THREE.Object3D | null = o; q; q = q.parent) if (!q.visible) { q.visible = true; off.push(q); }
    o.layers.set(WARM); o.frustumCulled = false; r.shadowMap.autoUpdate = s.matrixWorldAutoUpdate = false; r.setRenderTarget(this.tiny); try { r.render(s, this.eye); } finally { o.layers.mask = m; o.frustumCulled = cull; r.shadowMap.autoUpdate = sh; s.matrixWorldAutoUpdate = up; r.setRenderTarget(was); for (const q of off) q.visible = false; }
  }
}
