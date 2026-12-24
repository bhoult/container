// Everything that has to be ready before a home is shown, without blocking the page: its shaders, and which rooms one sees into at the start (their reflections are taken first).
// Holding back furniture that is out of sight was tried: it saves 1 of 80 shaders, because what is in sight uses the same ones.
import * as THREE from 'three';
import type { RoomLight } from './lighting';

type Drawn = THREE.Mesh & { isPoints?: boolean; isLine?: boolean; isSprite?: boolean };
type Program = { program: WebGLProgram; isReady(): boolean; getUniforms(): unknown; usedTimes: number; type: string };
export interface View { x: number; y: number; z: number; yaw: number; pitch: number; fov: number }

/** A step is over: true to go on (perhaps after a rest), false to end. */
export type Go = () => Promise<boolean>;

const pause = (ms = 0) => new Promise<void>(f => setTimeout(f, ms)), drawn = (o: any): o is Drawn => !!(o.isMesh || o.isPoints || o.isLine || o.isSprite) && !!o.material, list = (m: THREE.Material | THREE.Material[]) => (Array.isArray(m) ? m : [m]);
/** Only some objects, for renderer.compile(), which asks for a scene. */
const some = (l: THREE.Object3D[]) => ({ traverse: (f: (o: THREE.Object3D) => void) => l.forEach(f), traverseVisible() { /* the lights come from the whole scene */ } }) as unknown as THREE.Scene;
const roomOf = (o: THREE.Object3D): number => { for (let q: THREE.Object3D | null = o; q; q = q.parent) { if (q.userData.item) return q.userData.item.room ?? -1; if (typeof q.userData.room === 'number') return q.userData.room; } return -1; };

const W = 320, H = 180, SIDE = 4, WARM = 29, FEW = 4, /** about so many shaders does a home with its place need, for the progress sign */ USUAL = 70;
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
  private into<T>(target: THREE.WebGLRenderTarget, f: () => T) { const r = this.r, was = r.getRenderTarget(); r.setRenderTarget(target); const x = f(); r.setRenderTarget(was); return x; }
  /** Ask for the shaders of these objects; those they have after that. */
  private some(l: Drawn[], target: THREE.WebGLRenderTarget) { this.into(target, () => this.r.compile(some(l), this.camera, this.scene)); return [...new Set(l.flatMap(o => list(o.material)))].map(m => (this.r as any).properties.get(m).currentProgram as Program).filter(Boolean); }
  /** Programs outlive the home or place that needed them, so that coming back compiles nothing. Not those of ShaderMaterials: three gives each new one another name, so they would never be found again. */
  private keep(p: Program) { this.used.add(p); if (this.programs.length < 400 && !this.kept.has(p) && !/ShaderMaterial$/.test(p.type)) { this.kept.add(p); p.usedTimes++; } }
  /** Until the graphics process has worked off everything sent so far. A fence can be looked at without waiting; any other question, also whether a program is ready, stands in line behind the compiler and blocks the page. */
  private async drained() { const gl = this.r.getContext() as WebGL2RenderingContext, s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); if (!s) return; do await pause(4); while (gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED && !gl.isContextLost()); gl.deleteSync(s); }
  /** Even a program that is ready is finished by the driver only when it is first used or asked about: use it, wait for the fence, then ask. */
  private async finish(p: Program) { this.r.state.useProgram(p.program); await this.drained(); p.getUniforms(); this.keep(p); }
  /** Ask for the shaders of all these, one after the other with room for the page in between, at most `most` in the making at a time. The driver still has to finish each program when it is used for the first time: that is done here too. */
  private async order(l: Drawn[], target: THREE.WebGLRenderTarget, most: number, go: Go, step?: (f: number) => void): Promise<boolean> {
    let open: Program[] = [], t = performance.now(), n = 0, asked = 0, done = 0; const tell = () => step?.(Math.min(0.97, (asked + done) / 2 / USUAL));
    const finish = async (left: number) => { for (;;) { const p = open.find(p => p.isReady()); if (p) { open = open.filter(q => q !== p); await this.finish(p); done++; tell(); } if (!p || performance.now() - t > 6) { if (!p && open.length > left) await pause(10); if (!(await go())) return false; t = performance.now(); } if (!p && open.length <= left) return true; } };
    // One call goes through the whole scene for its lights, so objects whose shaders are there are asked about in growing groups; as soon as one is missing, one by one again
    for (let many = 1; n < l.length;) { const part = l.slice(n, n + many); n += part.length; const cold = this.some(part, target).filter(p => !this.used.has(p) && !open.includes(p)); many = cold.length ? 1 : Math.min(64, many * 2); if (cold.length) { open.push(...cold); asked += cold.length; await this.drained(); tell(); if (!(await finish(most))) return false; } else if (performance.now() - t > 6) { if (!(await go())) return false; t = performance.now(); } }
    if (!(await finish(0))) return false; step?.(1); return true;
  }
  /** Compile what the scene shows, and what is switched off at the moment (rain, snow, other states of doors): at once if `off`, else later in tick(). Things on layers that the camera does not draw are left out.
   *  `target` must be of the kind that the scene is drawn into (its format is part of a shader). */
  async compile(target: THREE.WebGLRenderTarget, off: boolean, step?: (f: number) => void) {
    this.drop(); this.scene.updateMatrixWorld(); const on: Drawn[] = [], not: Drawn[] = []; const walk = (o: THREE.Object3D, v: boolean) => { v &&= o.visible; if (drawn(o) && o.layers.test(this.camera.layers)) (v ? on : not).push(o); for (const c of o.children) walk(c, v); }; walk(this.scene, true);
    await this.order(off ? [...on, ...not] : on, target, 1e3, async () => { await pause(); return true; }, step); if (off) return; this.queue = not; this.small(target);
  }
  private small(target: THREE.WebGLRenderTarget) { if (target.samples !== this.tiny?.samples) { this.tiny?.dispose(); this.tiny = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: target.samples, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); } }
  /** The shaders of these, also of things that are not in the scene yet, a few at a time. Null when `go` ended it. */
  async ahead(roots: THREE.Object3D[], target: THREE.WebGLRenderTarget, go: Go): Promise<Drawn[] | null> {
    this.drop(); this.small(target); const all: Drawn[] = []; for (const x of roots) { x.updateMatrixWorld(); x.traverse(o => { if (drawn(o) && o.layers.test(this.camera.layers)) all.push(o); }); } return (await this.order(all, target, FEW, go)) ? all : null;
  }
  /** The same behind the gallery, for all that is in the scene: a few shaders at a time, so that a click finds the driver free, then everything drawn once on a few points, which puts its shapes and pictures into graphics memory. */
  async gently(target: THREE.WebGLRenderTarget, go: Go): Promise<boolean> { const all = await this.ahead([this.scene], target, go); if (!all) return false; let t = performance.now();
    for (let i = 0; i < all.length;) { const n = Math.min(all.length, i + 4); this.warm(all.slice(i, n)); i = n; if (performance.now() - t > 6) { await this.drained(); if (!(await go())) return false; t = performance.now(); } } return true;
  }
  private pm: THREE.PMREMGenerator | null = null;
  /** Compile what `f` would draw, without drawing: three's compile() stands in for render(). Also the shaders that make reflections out of pictures of the surroundings: they are found by their text, so a generator of our own will do. */
  async rehearse(f: () => void, go: Go): Promise<boolean> {
    const r = this.r, real = r.render, before = new Set(this.programs), was = r.getRenderTarget(); r.render = (s: THREE.Object3D, c: THREE.Camera) => { r.compile(s, c); };
    try { f(); const pm = this.pm ??= new THREE.PMREMGenerator(r), flat = new THREE.WebGLRenderTarget(1024, 512, { type: THREE.HalfFloatType, depthBuffer: false }), cube = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }); flat.texture.mapping = THREE.EquirectangularReflectionMapping; pm.fromEquirectangular(flat.texture).dispose(); pm.fromCubemap(cube.texture).dispose(); flat.dispose(); cube.dispose(); } finally { r.render = real; r.setRenderTarget(was); }
    await this.drained(); for (const p of this.programs.filter(p => !before.has(p))) { while (!p.isReady()) { await pause(15); if (!(await go())) return false; } await this.finish(p); if (!(await go())) return false; } return true;
  }
  /** Once per frame, after drawing: the shaders of things that are switched off, each used once on a tiny target. */
  tick(target: THREE.WebGLRenderTarget) {
    const end = performance.now() + 2; let warm = 1; this.waiting = this.waiting.filter(w => { if (!w.programs.every(p => p.isReady())) return true; const cold = w.programs.filter(p => !this.used.has(p)); if (!cold.length) return false; if (warm-- > 0) { this.warm([w.o]); for (const p of cold) this.keep(p); return false; } return true; });
    while (this.queue.length && this.waiting.length < 3 && performance.now() < end) { const o = this.queue.shift()!, programs = this.some([o], target); if (programs.some(p => !this.used.has(p))) this.waiting.push({ o, programs }); }
  }
  /** Draw a few objects on 4 by 4 points, with all the lights of the scene. */
  private warm(l: Drawn[]) {
    l = l.filter(o => o.onBeforeRender === THREE.Object3D.prototype.onBeforeRender); if (!l.length) return; // mirrors and the like draw pictures of their own first
    const r = this.r, s = this.scene, sh = r.shadowMap.autoUpdate, up = s.matrixWorldAutoUpdate, off: THREE.Object3D[] = [], had = l.map(o => ({ o, m: o.layers.mask, c: o.frustumCulled })); s.traverse(x => { if ((x as THREE.Light).isLight) x.layers.enable(WARM); });
    for (const o of l) { for (let q: THREE.Object3D | null = o; q; q = q.parent) if (!q.visible) { q.visible = true; off.push(q); } o.layers.set(WARM); o.frustumCulled = false; }
    r.shadowMap.autoUpdate = s.matrixWorldAutoUpdate = false; try { this.into(this.tiny!, () => r.render(s, this.eye)); } finally { for (const { o, m, c } of had) { o.layers.mask = m; o.frustumCulled = c; } r.shadowMap.autoUpdate = sh; s.matrixWorldAutoUpdate = up; for (const q of off) q.visible = false; }
  }
}

/** Lists of numbers that a shader already has are not sent again. three.js keeps track of this for single values but not for lists, and most of ours (the air, the sun, the lamps of a room) stay the same from one object to the next: a sixth of all calls in a frame. */
export function thrift(gl: WebGL2RenderingContext) {
  for (const k of ['uniform4fv', 'uniform3fv'] as const) { const send = gl[k].bind(gl) as (l: WebGLUniformLocation, v: Float32List, ...part: number[]) => void, had = new WeakMap<WebGLUniformLocation, Float32Array>();
    (gl as any)[k] = (l: WebGLUniformLocation | null, v: Float32List, ...part: number[]) => { if (!l) return; if (part.length) { had.delete(l); return send(l, v, ...part); } const old = had.get(l), n = v.length; if (old && old.length === n) { let i = 0; while (i < n && old[i] === v[i]) i++; if (i === n) return; old.set(v); } else had.set(l, Float32Array.from(v)); send(l, v); }; }
}
