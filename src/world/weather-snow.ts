// Snow that lies on the home as a real layer (roofs, decks, steps, rails, furniture, window ledges), and icicles at the eaves. The shape comes from snow-build.ts in a worker.
import * as THREE from 'three';
import type { Home } from '../house/home';
import { patch, shared } from '../engine/lighting';
import { MELT_GLSL, melt, WX_NOISE } from '../engine/surface-weather';
import type { SnowMesh, SnowOpts } from './snow-build';
import { buildSills } from './snow-sills';
import { PLANT, type Shelter } from './weather-shelter';

/** The ground's place in the light atlas, as groundMaterial has it. */
function groundLight(h: Home) { const [W, H] = h.info.atlas, [ax, ay, tw, th] = h.info.ground.atlas; return [...h.info.ground.rect, (ax + 0.5) / W, (ay + 0.5) / H, (tw - 1) / W, (th - 1) / H]; }
/** Planters: where their box is and how high its rim (see SnowOpts.tubs). */
function tubs(h: Home): number[][] {
  const out: number[][] = [], b = new THREE.Box3(), M = new THREE.Matrix4(); h.group.traverse(t => { if (!/^planter_/.test(t.name)) return; t.updateWorldMatrix(true, true); const inv = t.matrixWorld.clone().invert(), box = new THREE.Box3(); t.traverse(o => { if (!(o instanceof THREE.Mesh) || Array.isArray(o.material) || PLANT.test(o.material.name) || /soil|plywood/.test(o.material.name)) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(b.copy(o.geometry.boundingBox!).applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld))); }); if (box.isEmpty()) return; const e = inv.elements, y = box.max.clone().applyMatrix4(t.matrixWorld).y; out.push([e[0], e[8], e[12], e[2], e[10], e[14], box.min.x, box.max.x, box.min.z, box.max.z, y]); }); return out;
}
const HEAPS: Record<string, number> = { firepit: 0.6, firepit_stone: 0.78 }; // what gets one smooth cap: radius
const WALL = 0.10; // from the finished inside face to the outside of a wall, and a little less than the frames stand out
export const DEPTH = 0.15; // metres on an open roof when it is full winter
const plain = (m: THREE.Mesh, name: string) => { m.name = name; m.userData = { wire: false, treatAsOpaque: true, weather: true }; m.visible = false; return m; };
const join = (a: Float32Array, b: ArrayLike<number>) => { const o = new Float32Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
/** Add the drifts on the window ledges to the big mesh, lit by the half of the sky that a wall sees. */
function addSills(m: SnowMesh, s: { pos: number[]; base: number[]; idx: number[] }) {
  const n0 = m.pos.length / 3, n = s.pos.length / 3; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3)); g.setIndex(s.idx); g.computeVertexNormals(); m.nor = join(m.nor, g.attributes.normal.array); g.dispose(); m.pos = join(m.pos, s.pos); m.base = join(m.base, s.base); m.lm = join(m.lm, new Float32Array(n * 2)); m.ao = join(m.ao, Array.from({ length: n * 2 }, (_, i) => i & 1 ? 0 : 0.45)); const idx = new Uint32Array(m.idx.length + s.idx.length); idx.set(m.idx); s.idx.forEach((v, i) => { idx[m.idx.length + i] = v + n0; }); m.idx = idx;
}
export class SnowLayer {
  group = new THREE.Group(); eaves: Float32Array | null = null; private made: Home | null = null; private busy: Promise<void> | null = null; private mesh?: THREE.Mesh; private ice?: THREE.InstancedMesh; ms = 0; tris = 0; private grow = { value: 0 };
  private mat: THREE.MeshStandardMaterial; private iceMat: THREE.MeshPhysicalMaterial; /** called when the eaves are known */ onEaves?: (e: Float32Array) => void;
  constructor(private shelter: Shelter) {
    this.group.name = 'lying snow'; const m = this.mat = new THREE.MeshStandardMaterial({ name: 'snow', roughness: 0.75, metalness: 0 }); m.color.setRGB(0.86, 0.885, 0.93); m.shadowSide = THREE.DoubleSide;
    patch(m, 1, undefined, s => {
      s.uniforms.uSnow = shared.snow; Object.assign(s.uniforms, melt); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 base; attribute vec2 ao; varying vec2 vSo; varying float vGrow; uniform float uSnow;\n' + WX_NOISE + MELT_GLSL).replace('#include <begin_vertex>', 'float grow = uLay.x * clamp( uSnow * 1.35 - 0.6 * ( 0.65 * wxNoise( position.xz * 2.3 ) + 0.35 * wxNoise( position.xz * 7.1 ) ) * ( 1.0 - uSnow ) - 1.4 * ( 1.0 - wxCold( position ) ) - 1.4 * wxBare( position ), 0.0, 1.0 ); vec3 rise = position - base; vec3 transformed = base + rise * min( grow, 1.0 ) + normal * min( length( rise ), 0.15 ) * max( grow - 1.0, 0.0 ); vSo = ao; vGrow = grow;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vSo; varying float vGrow;\n${WX_NOISE}`).replace('#include <map_fragment>', 'if ( vGrow < 0.015 ) discard; /* melted: nothing may stick out of steep things */\n#include <map_fragment>').replace(/vec4 lmT = texture2D\( uLm, vLm \);/g, 'vec4 lmT = texture2D( uLm, vLm ) * vSo.x; lmT = vec4( lmT.rgb * smoothstep( 0.3, 0.5, vSo.y ), mix( vSo.x, lmT.a, smoothstep( 0.9, 1.0, vSo.y ) ) ); /* on furniture (0.5): the lamplight of the deck beside it, and the sky as the shape lets it in */')
        .replace('#include <normal_fragment_maps>', /* glsl */`{ vec2 p = vWp.xz + vWp.y * vec2( 0.7, 0.3 ); float d = length( vViewPosition ); float a = 1.0, f = 2.3; vec2 g = vec2( 0.0 ); for ( int i = 0; i < 4; i ++ ) { float k = smoothstep( 90.0 / f, 25.0 / f, d ); if ( k > 0.0 ) g += a * k * min( 0.02 * f, 0.45 ) * wxSlope( p * f ); a *= 0.36; f *= 3.7; } normal = normalize( normal - ( viewMatrix * vec4( g.x, 0.0, g.y, 0.0 ) ).xyz * 2.2 ); }`)
        .replace('#include <aomap_fragment>', /* glsl */`#if NUM_DIR_LIGHTS > 0
          { float d = length( vViewPosition ); if ( d < 14.0 ) { vec3 g3 = vWp * 230.0, c = floor( g3 ), r = fract( sin( vec3( dot( c, vec3( 12.99, 78.23, 37.71 ) ), dot( c, vec3( 39.35, 11.13, 83.15 ) ), dot( c, vec3( 73.16, 52.24, 9.37 ) ) ) ) * 43758.5 ); float dot3 = smoothstep( 0.5, 0.1, length( g3 - c - 0.25 - 0.5 * r.yzx ) ); vec3 fn = normalize( normal + ( r - 0.5 ) * 1.3 ); float k = pow( saturate( dot( fn, normalize( directionalLights[ 0 ].direction + normalize( vViewPosition ) ) ) ), 500.0 ); reflectedLight.directSpecular += reflectedLight.directDiffuse * k * dot3 * 30.0 * smoothstep( 14.0, 5.0, d ); } }
          #endif`);
    }, 'snowlayer', false);
    this.iceMat = new THREE.MeshPhysicalMaterial({ name: 'ice', color: 0xc9dbe6, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.42, ior: 1.31, clearcoat: 1, clearcoatRoughness: 0.05 }); const grow = this.grow; patch(this.iceMat, 3, undefined, s => { s.uniforms.uGrow = grow; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uGrow;').replace('#include <begin_vertex>', 'vec3 transformed = position * vec3( min( 1.0, uGrow * 1.5 ), uGrow, min( 1.0, uGrow * 1.5 ) );'); }, 'ice', false);
  }
  setHome(h: Home | null) { if (h !== this.made) { this.clear(); this.made = null; this.busy = null; this.eaves = null; } }
  private clear() { if (this.mesh) { this.group.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh = undefined; } if (this.ice) { this.group.remove(this.ice); this.ice.geometry.dispose(); this.ice.dispose(); this.ice = undefined; } }
  /** Shape the snow for this home, once. `fine` false: a coarser layer for slower computers. */
  build(h: Home, fine: boolean): Promise<void> { if (this.made === h && this.busy) return this.busy; this.made = h; return this.busy = this.make(h, fine).catch(e => { console.warn('snow layer:', e); }); }
  private async make(h: Home, fine: boolean) {
    const b = this.shelter.box, area = (b.max.x - b.min.x) * (b.max.z - b.min.z), step = area > 260 ? 0.0125 : 0.01; const scan = await this.shelter.scan(step); if (!scan || this.made !== h) return;
    const sill = await buildSills(h, scan); if (this.made !== h) return;
    const paths = h.info.panes.filter(p => p.entry || p.kind === 'slider').map(p => { const cx = (p.a[0] + p.b[0]) / 2, cz = (p.a[2] + p.b[2]) / 2, L = p.entry ? 7 : 0.5; return [cx, cz, cx + p.n[0] * L, cz + p.n[2] * L, p.entry ? 0.42 : 0.35, Math.min(p.a[1], p.b[1])]; }); const opts: SnowOpts = { k: fine ? 2 : 4, depth: DEPTH, paths, heaps: h.info.items.filter(q => HEAPS[q.m]).map(q => [q.mat[12], q.mat[14], HEAPS[q.m]]), tubs: tubs(h), ground: groundLight(h), rooms: h.info.rooms.filter(q => !q.outdoor).map(q => [q.lo[0] - WALL, q.lo[2] - WALL, q.hi[0] + WALL, q.hi[2] + WALL, q.lo[1] - 0.2, q.hi[1]]) };
    const w = new Worker(new URL('./snow-worker.ts', import.meta.url), { type: 'module' }); const m = await new Promise<SnowMesh>((ok, no) => { w.onmessage = e => e.data.error ? no(new Error(e.data.error)) : ok(e.data); w.onerror = e => no(new Error(e.message)); w.postMessage({ scan, opts }, [scan.top, scan.under, scan.lu, scan.lv].map(a => a.buffer)); }).finally(() => w.terminate()); if (this.made !== h) return;
    this.clear(); const g = new THREE.BufferGeometry(); if (sill.idx.length) addSills(m, sill); for (const [k, a, n] of [['position', m.pos, 3], ['base', m.base, 3], ['normal', m.nor, 3], ['lmuv', m.lm, 2], ['ao', m.ao, 2]] as const) g.setAttribute(k, new THREE.BufferAttribute(a, n)); g.setIndex(new THREE.BufferAttribute(m.idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); this.mesh = plain(new THREE.Mesh(g, this.mat), 'snow'); this.mesh.receiveShadow = true; this.mesh.renderOrder = -1; /* first, so that the wood under it is not worked out in vain */ this.group.add(this.mesh); this.ms = m.ms; this.tris = m.idx.length / 3; this.eaves = m.eaves; this.onEaves?.(m.eaves); this.icicles(m.eaves);
  }
  private icicles(e: Float32Array) {
    const at: THREE.Matrix4[] = []; const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); const n1 = (x: number) => { const i = Math.floor(x), f = x - i, h = (k: number) => { const s = Math.sin(k * 127.1 + 3.7) * 43758.5; return s - Math.floor(s); }; return h(i) + (h(i + 1) - h(i)) * f * f * (3 - 2 * f); };
    for (let i = 0; i < e.length; i += 7) { const [x, y, z, ox, oz, fall, t] = e.subarray(i, i + 7); if (fall < 1.2 || t < 0.12) continue; const s = Math.abs(ox) > Math.abs(oz) ? z : x, side = Math.abs(ox) > Math.abs(oz) ? ox * 31 : oz * 57; const band = n1(s * 0.9 + side), r = n1(s * 211.3 + side * 1.7); if (r > 0.10 + 0.42 * Math.max(0, band - 0.35)) continue; const v = n1(s * 97.7 + side * 3.1), len = 0.03 + (0.08 + 0.34 * band * band) * v * v, rad = 0.0045 + len * 0.028; at.push(new THREE.Matrix4().compose(new THREE.Vector3(x + ox * 0.004, y - 0.004, z + oz * 0.004), q.setFromAxisAngle(up, v * 40), new THREE.Vector3(rad, len, rad))); }
    if (!at.length) return; const c = new THREE.LatheGeometry([[0, -1], [0.10, -0.97], [0.24, -0.78], [0.42, -0.5], [0.62, -0.24], [0.9, -0.05], [1.15, 0.02]].map(([a, b]) => new THREE.Vector2(a, b)), 7); const m = this.ice = new THREE.InstancedMesh(c, this.iceMat, at.length); at.forEach((a, i) => m.setMatrixAt(i, a)); m.computeBoundingSphere(); plain(m, 'icicles'); m.renderOrder = 3; this.group.add(m);
  }
  update(snow: number, on: boolean) { if (this.mesh) this.mesh.visible = on && snow > 0.01; this.grow.value = Math.min(1, Math.max(0, snow * 2 - 1)) * Math.min(1, melt.uLay.value.x * 1.2 - 0.2); if (this.ice) this.ice.visible = on && this.grow.value > 0.02; }
}
