// Slabs of tilted red sandstone, made by assets-src/world/fins.rs: a solid mesh with the open sky and the shade of each hour's sun per point; beds, desert varnish, lichen and grain are drawn here.
import * as THREE from 'three';
import { loadKTX2 } from '../engine-assets';
import { libSet } from '../engine/library';
import { patch } from '../engine/lighting';
import type { Conditions } from '../state';
import { noiseTile } from './ground';
import { loadPack } from './pack';

const SUNS = [[114, 16.2], [168, 47.9], [236, 7.3], [168, 19.1]]; // as in fins.rs: morning, noon, evening, a winter noon
export async function loadFins(name: string) {
  const [P, col, nrm] = await Promise.all([loadPack(name), loadKTX2('textures/ground_rock/color.ktx2'), loadKTX2('textures/ground_rock/normal.ktx2')]);
  const n = P.pos.length / 3, pos = new Float32Array(n * 3), bed = new Float32Array(n), lo: number[] = P.lo, hi: number[] = P.hi; for (let i = 0; i < n * 3; i++) pos[i] = lo[i % 3] + (hi[i % 3] - lo[i % 3]) * P.pos[i] / 65535; for (let i = 0; i < n; i++) bed[i] = P.bed[i] / 256 - 128;
  const at = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(new Int8Array(P.nor.buffer, P.nor.byteOffset, n * 4), 4, true), bed: new THREE.BufferAttribute(bed, 1), lit: new THREE.InterleavedBuffer(P.lit, 8) };
  const m = new THREE.MeshStandardMaterial({ name: 'red_slabs', roughness: 0.9, metalness: 0 }), pick = { value: new THREE.Vector4(1, 0, 0, 0) }; m.userData.noWeather = true; const avg = new THREE.Vector3(...(libSet('ground_rock')?.avg ?? [0.2, 0.18, 0.15]));
  patch(m, 3, undefined, s => {
    Object.assign(s.uniforms, { fCol: { value: col }, fNrm: { value: nrm }, fNoise: { value: noiseTile() }, fPick: pick, fAvg: { value: avg.dot(new THREE.Vector3(1, 1, 1)) / 3 } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float bed; attribute float open; attribute vec4 shade; varying float fBed, fOpen; varying vec4 fShade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfBed = bed; fOpen = open; fShade = shade;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
      varying float fBed, fOpen; varying vec4 fShade; uniform sampler2D fCol, fNrm, fNoise; uniform vec4 fPick; uniform float fAvg, uSnow, uWet; vec3 fN; float fSnow;
      vec4 fn(vec2 q){ return texture2D(fNoise, q); }`)
      .replace('#include <map_fragment>', /* glsl */`{
        vec3 n0 = normalize(vWn), k = pow(abs(n0), vec3(4.)); k /= k.x + k.y + k.z; vec3 p = vWp; float dist = length(p - cameraPosition), near = smoothstep(420., 90., dist);
        vec3 g = texture2D(fCol, p.zy / 4.6).rgb * k.x + texture2D(fCol, p.xz / 4.6).rgb * k.y + texture2D(fCol, p.xy / 4.6).rgb * k.z; vec3 g2 = texture2D(fCol, p.zy / 19.).rgb * k.x + texture2D(fCol, p.xz / 19.).rgb * k.y + texture2D(fCol, p.xy / 19.).rgb * k.z; float grain = clamp(dot(g, vec3(.333)) / fAvg, .35, 2.), gr2 = clamp(dot(g2, vec3(.333)) / fAvg, .4, 1.9);
        vec2 a = (texture2D(fNrm, p.zy / 4.6).xy * 2. - 1.) * k.x, b = (texture2D(fNrm, p.xz / 4.6).xy * 2. - 1.) * k.y, c = (texture2D(fNrm, p.xy / 4.6).xy * 2. - 1.) * k.z; vec2 a2 = (texture2D(fNrm, p.zy / 19.).xy * 2. - 1.) * k.x, c2 = (texture2D(fNrm, p.xy / 19.).xy * 2. - 1.) * k.z;
        fN = normalize(n0 + (vec3(0., a.y, a.x) + vec3(b.x, 0., b.y) + vec3(c.x, c.y, 0.)) * 1.1 + (vec3(0., a2.y, a2.x) + vec3(c2.x, c2.y, 0.)) * 1.1);
        // beds: thick ones of brick and salmon, thin pale and dark seams; run-off has drawn dark streaks down the walls, the weather side carries grey-green lichen
        vec4 w1 = fn(p.xz / 61.), w2 = fn(vec2(p.x + p.z, p.y * .35) / 23.), st = fn(vec2((p.x - p.z) / 14., p.y / 130.)); float y = fBed + (w1.x - .5) * 2.4 + (w2.y - .5) * .8; float A = fn(vec2(y / 47., .37)).x, B = fn(vec2(y / 11., .71)).y, C = fn(vec2(y / 3.1, .13)).z;
        vec3 q = mix(vec3(.425, .152, .066), vec3(.515, .236, .114), smoothstep(.3, .7, A)); q = mix(q, vec3(.300, .094, .047), smoothstep(.56, .74, B) * .6); q = mix(q, vec3(.60, .375, .225), smoothstep(.36, .22, B) * .55); q *= .86 + .32 * C;
        float wall = smoothstep(.55, .15, n0.y); q = mix(q, vec3(.19, .082, .058), smoothstep(.56, .8, st.x * .6 + st.y * .4) * wall * .55); q = mix(q, vec3(.27, .245, .165), smoothstep(.62, .78, w2.z * .6 + w1.w * .4) * smoothstep(-.1, .5, -n0.z + n0.y * .6) * .38);
        q *= mix(1., pow(grain, 1.4), .45 + .45 * near) * mix(1., gr2, .7); float led = smoothstep(.60, .82, fN.y) * smoothstep(.35, .7, w2.w + w1.y * .3); q = mix(q, vec3(.27, .16, .095) * (.7 + .5 * grain), led * .5); q *= mix(1., .62, uWet * .8);
        fSnow = uSnow * smoothstep(.42, .72, fN.y + (w2.x - .5) * .5 + (grain - 1.) * .10 + .12 * fOpen); q = mix(q, vec3(.80, .83, .88), fSnow); diffuseColor.rgb = q; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.92, .55, uWet * .8), .8, fSnow);')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize((viewMatrix * vec4(fN, 0.)).xyz); vec3 nonPerturbedNormal = normalize(vNormal);').replace('#include <normal_fragment_maps>', '')
      .replace('#include <aomap_fragment>', 'float fSun = dot(fShade, fPick); reflectedLight.indirectDiffuse *= mix(.16, 1., fOpen); reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.40, .17, .10) * (1. - fOpen) * .10 * directionalLights[0].color * RECIPROCAL_PI; reflectedLight.indirectSpecular *= fOpen * fOpen; reflectedLight.directDiffuse *= fSun; reflectedLight.directSpecular *= fSun;');
  }, 'fins');
  const group = new THREE.Group(); group.name = 'slabs'; const geos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < P.parts.length; i += 2) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', at.position); g.setAttribute('normal', at.normal); g.setAttribute('bed', at.bed); g.setAttribute('open', new THREE.InterleavedBufferAttribute(at.lit, 1, 0, true)); g.setAttribute('shade', new THREE.InterleavedBufferAttribute(at.lit, 4, 1, true));
    const idx: Uint32Array = P.idx.subarray(P.parts[i], P.parts[i] + P.parts[i + 1]); g.setIndex(new THREE.BufferAttribute(idx, 1)); const box = new THREE.Box3(), v = new THREE.Vector3(); for (let k = 0; k < idx.length; k += 7) box.expandByPoint(v.fromArray(pos, idx[k] * 3)); g.boundingBox = box.expandByScalar(3); g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); geos.push(g);
    const o = new THREE.Mesh(g, m); o.userData.cat = 'land'; o.matrixAutoUpdate = false; o.castShadow = false; o.receiveShadow = true; o.name = 'slab'; group.add(o);
  }
  const dirs = SUNS.map(([a, e]) => { const r = Math.PI / 180; return new THREE.Vector3(Math.sin(a * r) * Math.cos(e * r), Math.sin(e * r), -Math.cos(a * r) * Math.cos(e * r)); });
  return { group, fins: P.fins as Float32Array, update(c: Conditions) { const w = dirs.map((d, i) => [d.angleTo(c.sunDir), i]).sort((a, b) => a[0] - b[0]), k = w[0][0] < 0.02 ? 0 : w[0][0] / (w[0][0] + w[1][0]); pick.value.set(0, 0, 0, 0).setComponent(w[0][1], 1 - k).setComponent(w[1][1], k); }, dispose() { for (const g of geos) g.dispose(); m.dispose(); } };
}
