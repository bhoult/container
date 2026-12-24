// Drops thrown up where the water falls, and the fine mist over it. Everything moves in the vertex shader; lit like any surface, so shade and haze fit.
import * as THREE from 'three';
import { patch } from '../engine/lighting';
import { rng } from './noise';
/** at: x, y, z, flow x, flow z, strength 0..1 of each place where water breaks */
export function sprayMesh(at: number[], drops = 7, key = 'spray') {
  const n = at.length / 6, r = rng(11), src: number[] = [], vel: number[] = [], kind: number[] = [];
  for (let i = 0; i < n; i++) { const o = i * 6, s = at[o + 5]; const put = (mist: number) => { src.push(at[o] + (r() - 0.5) * 0.35, at[o + 1], at[o + 2] + (r() - 0.5) * 0.35, r()); vel.push(at[o + 3], at[o + 4], s, mist); }; for (let k = 0; k < drops; k++) put(0); if (r() < s * 0.8) put(1); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); void kind;
  g.setAttribute('src', new THREE.InstancedBufferAttribute(new Float32Array(src), 4)); g.setAttribute('vel', new THREE.InstancedBufferAttribute(new Float32Array(vel), 4)); g.instanceCount = src.length / 4;
  const b = new THREE.Box3(), p = new THREE.Vector3(); for (let i = 0; i < n; i++) b.expandByPoint(p.fromArray(at, i * 6)); g.boundingBox = b.expandByScalar(1); g.boundingSphere = b.getBoundingSphere(new THREE.Sphere());
  const m = new THREE.MeshStandardMaterial({ name: key, transparent: true, depthWrite: false, roughness: 1, color: 0xe8eef2 }); m.userData.noWeather = true;
  patch(m, 3, undefined, s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 src, vel; uniform float uTime; varying vec4 vDrop;\nvec3 sH(float n){ return fract(sin(vec3(n, n + 1.7, n + 3.1)) * vec3(43758.5, 22578.1, 19642.3)); }')
      .replace('#include <begin_vertex>', /* glsl */`
        float life = vel.w > .5 ? 1.6 : .34 + .3 * src.w, q = uTime / life + src.w * 7., k = floor(q), t = (q - k) * life; vec3 h = sH(k * 1.31 + src.w * 91.); vec3 P = src.xyz; float sz, al;
        if (vel.w > .5) { P += vec3(vel.x * .25, .16 + .12 * h.y, vel.y * .25) * t + vec3(h.x - .5, 0., h.z - .5) * .3; sz = .14 + .22 * t; al = .085 * vel.z * sin(3.14159 * t / life); }
        else { vec2 d = vel.xy * .45 + (h.xz - .5) * 1.3; float up = (.5 + 1.25 * h.y) * (.45 + .75 * vel.z); P += vec3(d.x, up, d.y) * t; P.y -= 4.9 * t * t; sz = .0035 + .0075 * h.x * h.z; al = .85 * step(.25, h.x + vel.z * .5); }
        vec3 rt = vec3(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x), upv = vec3(viewMatrix[0].y, viewMatrix[1].y, viewMatrix[2].y); float dist = distance(P, cameraPosition), px = dist * .0011; if (vel.w < .5) { al *= min(1., sz * sz / (px * px)); sz = max(sz, px); al *= smoothstep(45., 25., dist); }
        vDrop = vec4(position.xy, al, vel.w); vec3 transformed = P + rt * position.x * sz + upv * position.y * sz * (vel.w > .5 ? 1. : 1.5); if (al < .004) transformed = vec3(0., -1e4, 0.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vDrop;').replace('#include <map_fragment>', '{ float d = dot(vDrop.xy, vDrop.xy); if (d > 1.) discard; diffuseColor.a = vDrop.z * (vDrop.w > .5 ? (1. - d) * (1. - d) : 1. - d * d); }');
  }, key);
  const mesh = new THREE.Mesh(g, m); mesh.name = 'spray'; mesh.renderOrder = 61; mesh.userData = { cat: 'water', wire: false }; mesh.matrixAutoUpdate = false; return mesh;
}
