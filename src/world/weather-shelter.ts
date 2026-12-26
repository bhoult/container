// Looks at the house from above and writes down how high the topmost thing is at every spot: once straight down (where snow lies), once along the
// slant of the falling rain (where it reaches). Also reads a fine copy back for the snow layer, with the place of each spot in the light atlas.
import * as THREE from 'three';
import { shelter } from '../engine/surface-weather';

/** Camera layer for everything the weather draws: the main camera sees it; room reflections and the shelter camera do not. */
export const WX_LAYER = 7;
/** The house from above, row 0 at the least z. top: height of the uppermost surface (-1000: none), under: the next one below it, lu, lv: place in the light atlas (-1: none). The leaves of plants are looked through: leaf is 1 where some hang above. */
export interface Scan { x0: number; z0: number; step: number; nx: number; nz: number; top: Float32Array; under: Float32Array; lu: Float32Array; lv: Float32Array; leaf: Uint8Array }

/** Leaves, blades and stems hold no sheet of snow: the snow layer looks past them, and they get frost (surface-weather.ts). */
export const PLANT = /^(leaf_|grass_blade|stem|bark|flower|ph_potted)/;

const VS = /* glsl */`varying float vY; varying vec2 vL;
#ifdef LMUV
attribute vec2 lmuv;
#endif
void main() { vec4 p = vec4( position, 1.0 );
#ifdef USE_INSTANCING
p = instanceMatrix * p;
#endif
p = modelMatrix * p; vY = p.y; vL = vec2( -1.0 );
#ifdef LMUV
vL = lmuv;
#endif
gl_Position = projectionMatrix * viewMatrix * p; }`;
const FS = /* glsl */`varying float vY; varying vec2 vL; uniform highp sampler2D uTop; uniform float uPeel; void main() { if ( uPeel > 0.0 && vY > texelFetch( uTop, ivec2( gl_FragCoord.xy ), 0 ).r - uPeel ) discard; gl_FragColor = vec4( vY, vL, 1.0 ); }`;

export class Shelter {
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private scene = new THREE.Scene(); private cover?: THREE.WebGLRenderTarget; private fall?: THREE.WebGLRenderTarget; private group: THREE.Object3D | null = null; private more: THREE.Object3D[] = []; box = new THREE.Box3(); private slope = new THREE.Vector2(1e9, 0);
  private uni = { uTop: { value: null as THREE.Texture | null }, uPeel: { value: 0 } }; private mat = this.material({}); private matLm = this.material({ LMUV: '' });
  /** `rules` false: only for scans, it does not say where the rain falls. */ constructor(private r: THREE.WebGLRenderer, private rules = true) { this.scene.matrixWorldAutoUpdate = false; this.cam.matrixAutoUpdate = this.cam.matrixWorldAutoUpdate = false; }
  private material(defines: Record<string, string>) { return new THREE.ShaderMaterial({ defines, vertexShader: VS, fragmentShader: FS, uniforms: this.uni, side: THREE.DoubleSide, blending: THREE.NoBlending }); }
  /** Look at a new home (its group must be placed) and at what else stands there. null: open sky everywhere. */
  set(group: THREE.Object3D | null, more: THREE.Object3D[] = []) {
    this.group = group; this.more = more; if (!this.rules && !group) return; this.slope.x = 1e9; if (!group) { shelter.uCoverRect.value.set(1e6, 1e6, 1, 1); shelter.uFallRect.value.set(1e6, 1e6, 1, 1); return; }
    this.box.makeEmpty(); const b = new THREE.Box3(); for (const g of [group, ...more]) { g.updateMatrixWorld(true); g.traverse(o => { if (!(o instanceof THREE.Mesh) || !o.layers.isEnabled(0)) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); if (!g.boundingBox || g.boundingBox.isEmpty()) return; this.box.union(b.copy(g.boundingBox).applyMatrix4(o.matrixWorld)); }); } if (this.box.isEmpty()) { this.set(null); return; } this.box.min.y = Math.min(this.box.min.y, 0);
    if (!this.rules) return; this.look(); this.again = 0.15;
  }
  private look() { this.cover = this.shoot(this.cover, 0, 0, THREE.HalfFloatType, 0.018, this.more.length ? 2048 : 1536, shelter.uCoverRect.value); shelter.uCover.value = this.cover.texture; this.setSlope(shelter.uFallSlope.value.x, shelter.uFallSlope.value.y, true); }
  /** The graphics driver sometimes drops the very first draw of a new material, and a map drawn once would keep the hole: so look again a little later. */
  private again = 0; update(dt: number) { if (this.again > 0 && (this.again -= dt) <= 0 && this.group) this.look(); }
  /** Tell how the rain slants; looks again when that changed enough to matter. */
  setSlope(x: number, z: number, force = false) { if (!this.group || (!force && Math.hypot(x - this.slope.x, z - this.slope.y) < 0.03)) return; this.slope.set(x, z); this.fall = this.shoot(this.fall, x, z, THREE.HalfFloatType, 0.025, 1024, shelter.uFallRect.value); shelter.uFall.value = this.fall.texture; shelter.uFallSlope.value.set(x, z); }
  /** One picture from above: `step` metres per pixel, at most `cap` pixels; `rect` receives least x, least z, 1 / width, 1 / depth. */
  private shoot(rt: THREE.WebGLRenderTarget | undefined, sx: number, sz: number, type: THREE.TextureDataType, step: number, cap: number, rect: THREE.Vector4, mat = this.mat): THREE.WebGLRenderTarget {
    const b = this.box, pad = 0.4, y = b.max.y; const ax = b.min.x - pad + Math.min(0, sx * y), bx = b.max.x + pad + Math.max(0, sx * y), az = b.min.z - pad + Math.min(0, sz * y), bz = b.max.z + pad + Math.max(0, sz * y); const s = Math.max(step, Math.max(bx - ax, bz - az) / cap), w = Math.max(4, Math.ceil((bx - ax) / s)), h = Math.max(4, Math.ceil((bz - az) / s));
    if (!rt || rt.width !== w || rt.height !== h) { rt?.dispose(); const f = type === THREE.FloatType ? THREE.NearestFilter : THREE.LinearFilter; rt = new THREE.WebGLRenderTarget(w, h, { type, format: THREE.RGBAFormat, minFilter: f, magFilter: f, generateMipmaps: false }); } rect.set(ax, az, 1 / (w * s), 1 / (h * s));
    // view: slide every point along the slant down to y = 0, then look straight down, with the picture's rows running along +z
    const c = this.cam, top = y + 1, bot = b.min.y - 1; c.matrixWorldInverse.set(1, sx, 0, 0, 0, sz, 1, 0, 0, 1, 0, -top, 0, 0, 0, 1); c.matrixWorld.copy(c.matrixWorldInverse).invert(); c.left = ax; c.right = ax + w * s; c.bottom = az; c.top = az + h * s; c.near = 0; c.far = top - bot; c.updateProjectionMatrix(); this.draw(rt, mat); return rt;
  }
  private draw(rt: THREE.WebGLRenderTarget, mat: THREE.Material) {
    const r = this.r, old = r.getRenderTarget(), cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(), au = r.autoClear, sh = r.shadowMap.autoUpdate, s = this.scene; r.shadowMap.autoUpdate = false; r.autoClear = false; s.children.length = 0; s.children.push(this.group!, ...this.more); s.overrideMaterial = mat;
    r.setRenderTarget(rt); r.setClearColor(new THREE.Color(-1000, -1, -1), 1); r.clear(); r.render(s, this.cam); s.children.length = 0; r.setClearColor(cc, ca); r.autoClear = au; r.shadowMap.autoUpdate = sh; r.setRenderTarget(old);
  }
  /** Read the house back from above, `step` metres per sample. null when the home changed meanwhile. */
  async scan(step: number, cap = 2400): Promise<Scan | null> {
    const g = this.group; if (!g) return null; const rect = new THREE.Vector4(), tmp = new THREE.Vector4(), F = THREE.FloatType; const rest: THREE.Object3D[] = [], plants: THREE.Object3D[] = []; g.traverse(o => { if (!(o instanceof THREE.Mesh) || !o.visible) return; if (!Array.isArray(o.material) && PLANT.test(o.material.name)) plants.push(o); else if (!o.geometry.attributes.lmuv) rest.push(o); });
    let a!: THREE.WebGLRenderTarget, b!: THREE.WebGLRenderTarget, c!: THREE.WebGLRenderTarget, e!: THREE.WebGLRenderTarget; const all = () => { this.uni.uTop.value = null; e = this.shoot(e, 0, 0, F, step, cap, tmp); plants.forEach(o => o.visible = false); a = this.shoot(a, 0, 0, F, step, cap, rect); this.uni.uTop.value = a.texture; this.uni.uPeel.value = 0.25; b = this.shoot(b, 0, 0, F, step, cap, tmp); this.uni.uPeel.value = 0; rest.forEach(o => o.visible = false); c = this.shoot(c, 0, 0, F, step, cap, tmp, this.matLm); rest.forEach(o => o.visible = true); plants.forEach(o => o.visible = true); };
    all(); await new Promise(f => setTimeout(f, 130)); if (this.group === g) all(); /* see update() */ const nx = a.width, nz = a.height, n = nx * nz;
    const one = new Float32Array(n * 4), two = new Float32Array(n * 4), lm = new Float32Array(n * 4), full = new Float32Array(n * 4); await Promise.all(([[a, one], [b, two], [c, lm], [e, full]] as const).map(([t, d]) => this.r.readRenderTargetPixelsAsync(t, 0, 0, nx, nz, d))); a.dispose(); b.dispose(); c.dispose(); e.dispose(); this.uni.uTop.value = null; if (this.group !== g) return null;
    const s: Scan = { x0: rect.x, z0: rect.y, step: 1 / rect.z / nx, nx, nz, top: new Float32Array(n), under: new Float32Array(n), lu: new Float32Array(n), lv: new Float32Array(n), leaf: new Uint8Array(n) }; for (let i = 0; i < n; i++) { s.leaf[i] = full[i * 4] > one[i * 4] + 0.03 ? 1 : 0; s.top[i] = one[i * 4]; s.under[i] = two[i * 4]; const ok = Math.abs(lm[i * 4] - one[i * 4]) < 0.004 && lm[i * 4 + 1] + lm[i * 4 + 2] > 1e-4; s.lu[i] = ok ? lm[i * 4 + 1] : -1; s.lv[i] = ok ? lm[i * 4 + 2] : -1; } return s;
  }
}
