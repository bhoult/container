// Shade of the trees beyond the sun's shadow maps: every crown and trunk drawn once as a soft blot where its shadow falls on the ground, seen from above.
// Redrawn only when the sun or the trees have moved. The ground shader (ground.ts) hands over to it where the shadow maps end.
import * as THREE from 'three';
import { noiseTile } from './ground';
export const SHADE = 384; // edge length, m
export class TreeShade {
  target = new THREE.WebGLRenderTarget(1024, 1024, { format: THREE.RedFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); uniforms = { uGSun: { value: this.target.texture } };
  private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-SHADE / 2, SHADE / 2, SHADE / 2, -SHADE / 2, -1, 1); private geo = new THREE.InstancedBufferGeometry(); private sun = new THREE.Vector3(); private dirty = true;
  private u = { uSunCot: { value: new THREE.Vector2() }, uGNoise: { value: noiseTile() }, uCrown: { value: 0.35 } };
  constructor() {
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); this.geo.setIndex([0, 1, 2, 0, 2, 3]); const mat = (trunk: boolean) => new THREE.ShaderMaterial({
      uniforms: this.u, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendEquation: THREE.AddEquation,
      vertexShader: /* glsl */`attribute vec4 tree; uniform vec2 uSunCot; uniform float uCrown; varying vec2 vQ; varying vec2 vP; void main(){ float L = max(length(uSunCot), 1e-3); vec2 d = -uSunCot / L, s = vec2(-d.y, d.x); vQ = position.xy; vec2 p;
        ${trunk ? 'p = tree.xy + d * (position.x * .5 + .5) * tree.z * .8 * L + s * position.y * .28;' : 'float c = tree.z * mix(uCrown, 1., .5), h = tree.z * (1. - uCrown) * .5; p = tree.xy + d * (c * L + position.x * sqrt(tree.w * tree.w + h * h * L * L)) + s * position.y * tree.w * 1.05;'}
        vP = p; gl_Position = projectionMatrix * vec4(p, 0., 1.); /* row 0 of the map is the far north, as the ground reads it */ }`,
      fragmentShader: /* glsl */`uniform sampler2D uGNoise; varying vec2 vQ, vP; void main(){ ${trunk ? 'float a = (1. - abs(vQ.y)) * .8 * smoothstep(1., .7, abs(vQ.x));' : 'float n = texture2D(uGNoise, vP / 11.).x * .6 + texture2D(uGNoise, vP / 31.).y * .4; float a = smoothstep(1., .45, length(vQ) + (n - .5) * 1.1) * .86;'} gl_FragColor = vec4(1. - a); }`,
    });
    for (const t of [false, true]) { const m = new THREE.Mesh(this.geo, mat(t)); m.frustumCulled = false; this.scene.add(m); }
  }
  /** x, z, height, crown radius, base height for each tree. */
  setTrees(c: number[], crownFrom = 0.35) { const o: number[] = []; for (let i = 0; i < c.length; i += 5) if (Math.max(Math.abs(c[i]), Math.abs(c[i + 1])) < SHADE) o.push(c[i], c[i + 1], c[i + 2], c[i + 3]); this.geo.setAttribute('tree', new THREE.InstancedBufferAttribute(new Float32Array(o.length ? o : [1e5, 0, 0, 0]), 4)); this.geo.instanceCount = Math.max(1, o.length / 4); this.u.uCrown.value = crownFrom; this.dirty = true; }
  update(r: THREE.WebGLRenderer, sun: THREE.Vector3) {
    if (!this.dirty && sun.angleTo(this.sun) < 0.012) return; this.dirty = false; this.sun.copy(sun); const y = Math.max(sun.y, 0.05); this.u.uSunCot.value.set(sun.x / y, sun.z / y); const old = r.getRenderTarget(), c = new THREE.Color(), a = r.getClearAlpha(), auto = r.autoClear; r.getClearColor(c); r.setClearColor(0xffffff, 1); r.setRenderTarget(this.target); r.autoClear = true; r.clear(); r.render(this.scene, this.cam); r.setRenderTarget(old); r.setClearColor(c, a); r.autoClear = auto;
  }
  dispose() { this.target.dispose(); this.geo.dispose(); for (const m of this.scene.children as THREE.Mesh[]) (m.material as THREE.Material).dispose(); }
}
