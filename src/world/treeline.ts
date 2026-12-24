// Woods in the distance: one upright triangle or a small round clump per tree, turned to the house once and for all (the camera never goes far), so that slopes and ridges get
// a tree-topped outline. Beyond the reach of the real plants (scatter.ts). Lit like everything else, a hundred thousand cost next to nothing.
import * as THREE from 'three';
import { noiseTile } from './ground';
import { hash2, pace } from './noise';
import type { Terrain } from './terrain';
import { veg } from './veg-material';
export interface Distant { from: number; to: number; /** metres between trees at `from`; grows with distance */ spacing: number; round?: boolean; height: [number, number]; /** linear albedo */ color: [number, number, number]; density(x: number, z: number, h: number, slope: number): number }
export async function treeline(T: Terrain, D: Distant, soft = true) {
  const pc = pace();
  const S = 8, out = Array.from({ length: S }, () => ({ p: [] as number[], n: [] as number[], c: [] as number[], t: [] as number[], i: [] as number[] })); const eye = 40;
  // what the nearer land hides: steepest view so far, by direction and distance, from 40 m above the house
  const A = 720, R = 80, step = (D.to * 1.02) / R, hid = new Float32Array(A * (R + 1)).fill(-9); for (let a = 0; a < A; a++) { const s = Math.sin(a / A * Math.PI * 2), c = Math.cos(a / A * Math.PI * 2); let m = -9; for (let r = 1; r <= R; r++) { hid[a * (R + 1) + r] = m; const d = r * step; m = Math.max(m, (T.heightAt(c * d, s * d) - eye) / d); } }
  let r0 = D.from; for (let ring = 0; r0 < D.to; ring++) {
    const r1 = Math.min(D.to, r0 * 1.6), g = D.spacing * (0.55 + 0.45 * r0 / D.from), N = Math.ceil(r1 / g);
    for (let j = -N; j <= N; j++) for (let i = -N; i <= N; i++) {
      if (i === -N && pc.late()) await pc.rest();
      const x = (i + hash2(i, j, 60 + ring) * 0.95) * g, z = (j + hash2(i, j, 61 + ring) * 0.95) * g, d = Math.hypot(x, z); if (d < r0 || d >= r1) continue; const h = T.heightAt(x, z); const H = D.height[0] + (D.height[1] - D.height[0]) * hash2(i, j, 62 + ring);
      const ai = Math.floor(((Math.atan2(z, x) / Math.PI / 2 + 1) % 1) * A), ri = Math.floor(d / step); if ((h + H - eye) / d < hid[ai * (R + 1) + ri] - 0.002) continue; const e = Math.max(8, d * 0.008), sx = (T.heightAt(x + e, z) - T.heightAt(x - e, z)) / (2 * e), sz = (T.heightAt(x, z + e) - T.heightAt(x, z - e)) / (2 * e); if (hash2(i, j, 63 + ring) >= D.density(x, z, h, Math.hypot(sx, sz))) continue;
      const o = out[Math.floor((Math.atan2(z, x) / Math.PI + 1) * S / 2) % S], k = o.p.length / 3; const tx = z / d, tz = -x / d; const fx = -x / d, fz = -z / d; const v = 0.75 + 0.5 * hash2(i, j, 64 + ring), nl = 1 / Math.hypot(sx, sz, 1); // ground normal gives each slope its light
      const seed = hash2(i, j, 65 + ring); const put = (a: number, y: number, side: number, up: number, shade: number, u: number, w: number) => { o.t.push(u, w, seed, D.round ? (D.height[1] > 5 ? 1 : 0.7) : 0); o.p.push(x + tx * a, h + y, z + tz * a); const nx = -sx * nl * 0.7 + tx * side + fx * 0.45, ny = nl * 0.7 + up, nz = -sz * nl * 0.7 + tz * side + fz * 0.45, q = 1 / Math.hypot(nx, ny, nz); o.n.push(nx * q, ny * q, nz * q); o.c.push(D.color[0] * v * shade, D.color[1] * v * shade, D.color[2] * v * shade); };
      const wide = D.spacing > g * 0.8 ? 1 : Math.min(1.7, g / D.spacing * 0.8);
      if (D.round) { const w = H * 0.72 * wide, lo = -H * 0.1; put(-w, lo, -0.6, -0.1, 1, -1, 0); put(w, lo, 0.6, -0.1, 1, 1, 0); put(w, H, 0.6, 0.75, 1, 1, 1); put(-w, H, -0.6, 0.75, 1, -1, 1); o.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
      else { const w = H * 0.19 * wide; put(-w * 1.25, -H * 0.12, -0.6, 0, 0.55, -1.25, 0); put(w * 1.25, -H * 0.12, 0.6, 0, 0.55, 1.25, 0); put(0, H, 0, 0.5, 1.2, 0, 1); o.i.push(k, k + 1, k + 2); }
    } r0 = r1;
  }
  const m = new THREE.MeshStandardMaterial({ name: 'treeline', vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: soft });
  if (soft) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; } // the coverage must not end up in the picture's alpha, where the time filter reads "this moves"
  // the outline of each crown is cut from its card: lobes of leaves for broad trees, tiers of branches for conifers; below a few pixels only the plain shape is left
  m.onBeforeCompile = s => {
    s.uniforms.uSnow = veg.uSnow; s.uniforms.uGNoise = { value: noiseTile() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tree; varying vec4 vTree;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTree = tree;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSnow; uniform sampler2D uGNoise; varying vec4 vTree;').replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      float upw = (vec4(normalize(vNormal), 0.) * viewMatrix).y; { vec2 q = vTree.xy; float px = fwidth(q.y), fine = smoothstep(.22, .06, px); vec2 at = vec2(vTree.z * 7.31, vTree.z * 3.17); float edge, lit;
      if (vTree.w > .5) { vec4 a = texture2D(uGNoise, at + q * vec2(.11, .09)), b = texture2D(uGNoise, at.yx + q * vec2(.42, .36)); float lobes = (a.x - .5) * 1.1 + (b.y - .5) * .7 * fine; vec2 e = vec2(q.x * .98, (q.y - .5) * 1.92); edge = 1. - length(e) * (q.y < .5 ? .9 : 1.) - .2 + lobes * .55; lit = .42 + .75 * q.y + (b.y - .5) * 1.5 * fine + (a.x - .5) * .9; upw = e.y * .8 + (b.y - .5) * 1.4; }
      else { float t = texture2D(uGNoise, at + vec2(q.x > 0. ? .37 : 0., q.y * .33)).y, w = max(1. - q.y, .0); edge = w * (.8 + (t - .5) * 1.5 * fine) - abs(q.x) + .04; lit = 1. + (t - .5) * 1.2 * fine; }
      float leafless = step(.9, vTree.w) * uSnow; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.15, .125, .105), leafless) * clamp(lit, .25, 1.7); diffuseColor.a = clamp(.5 + edge / max(fwidth(edge), 1e-3) * .5, 0., 1.); }
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.7, .73, .78), uSnow * smoothstep(.2, .95, upw) * mix(.7, .35, step(.9, vTree.w)));`).replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  const g = new THREE.Group(); g.name = 'treeline'; let n = 0; for (const o of out) if (o.i.length) { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3)); b.setAttribute('tree', new THREE.Float32BufferAttribute(o.t, 4)); b.setIndex(o.i); const q = new THREE.Mesh(b, m); q.matrixAutoUpdate = false; q.userData = { cat: 'plant', wire: false }; g.add(q); n += o.i.length / 3; } g.userData.tris = n; return g;
}
