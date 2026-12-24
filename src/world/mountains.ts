// The far land: mountains worn by simulated rivers (assets-src/water), seen from 1.1 to 5 km. Only what shows from near the house is in the mesh.
//   const b = await loadBackdrop('creek'); group.add(b.group); each frame: b.update(renderer, conditions)
// Rock, scree, meadow, forest and snow come from height, steepness and maps; the far slopes carry their trees one by one; mountains shade each other from the sun.
import * as THREE from 'three';
import { asset, loadKTX2 } from '../engine-assets';
import { patch } from '../engine/lighting';
import type { Conditions } from '../state';
import { noiseTile } from './ground';
import { rng } from './noise';
import { loadPack } from './pack';
import { impostorMaterial, vegIndex } from './veg-material';

const SIZE = 10240;
async function picture(url: string) { const r = await fetch(asset(url)); if (!r.ok) throw new Error(`${url}: ${r.status}`); const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); const t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; }
export interface BackdropOpts { /** turned east to west */ mirrored?: boolean; /** height of the summer snow, m above the house */ snowLine?: number; /** trees one by one */ trees?: boolean; /** kinds of far trees */ kinds?: string[] }
export interface Backdrop { group: THREE.Group; update(r: THREE.WebGLRenderer, c: Conditions): void; dispose(): void }
/** A mirrored mesh needs its triangles the other way round. A copy: the file stays in the cache. */
const turnFaces = (idx: Uint32Array) => { const a = idx.slice(); for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } return a; };
export async function loadBackdrop(place: string, o: BackdropOpts = {}): Promise<Backdrop> {
  const [P, shape, cover, rock, rockN] = await Promise.all([loadPack(`${place}/far.bin.gz`), picture(`world/${place}/shape.webp`), picture(`world/${place}/cover.webp`), loadKTX2('textures/ground_rock/color.ktx2'), loadKTX2('textures/ground_rock/normal.ktx2')]);
  const fl = o.mirrored ? -1 : 1; const group = new THREE.Group(); group.name = `mountains:${place}`; const q = P.pos as Uint16Array, n = q.length / 3, pos = new Float32Array(q.length); for (let i = 0; i < n; i++) { pos[i * 3] = (q[i * 3] / 65535 * SIZE - SIZE / 2) * fl; pos[i * 3 + 1] = P.ylo + q[i * 3 + 1] * P.yk; pos[i * 3 + 2] = q[i * 3 + 2] / 65535 * SIZE - SIZE / 2; }

  // which slopes the sun reaches: a picture seen from above, drawn again when the sun has moved
  const hn = Math.sqrt(P.h.length), hd = new Uint16Array(P.h.length); for (let i = 0; i < hd.length; i++) hd[i] = THREE.DataUtils.toHalfFloat(P.ylo + P.h[i] * P.yk); const hTex = new THREE.DataTexture(hd, hn, hn, THREE.RedFormat, THREE.HalfFloatType); hTex.magFilter = hTex.minFilter = THREE.LinearFilter; hTex.needsUpdate = true;
  const mask = new THREE.WebGLRenderTarget(1024, 1024, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); const uSunMask = { value: mask.texture };
  const cast = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { h: { value: hTex }, s: { value: new THREE.Vector3(0, 1, 0) } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: /* glsl */`varying vec2 u; uniform sampler2D h; uniform vec3 s; void main(){ float y = texture2D(h, u).r + 6., k = 1.; vec2 d = s.xz / ${SIZE}.; float t = 40.; for (int i = 0; i < 56; i++) { float g = y + s.y * t - texture2D(h, u + d * t).r; k = min(k, .5 + g / (t * .035 + 8.)); t += 14. + t * .055; } gl_FragColor = vec4(clamp(k, 0., 1.)); }` });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), cast); quad.frustumCulled = false; const qs = new THREE.Scene().add(quad), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const last = new THREE.Vector3();

  const base = new THREE.MeshStandardMaterial({ name: `mountains_${place}${fl}`, roughness: 0.95, metalness: 0 }); base.userData.noWeather = true;
  const u = { tShape: { value: shape }, tCover: { value: cover }, tRock: { value: rock }, tRockN: { value: rockN }, tNoise: { value: noiseTile() }, uSunMask, uSnowLine: { value: o.snowLine ?? 900 } };
  patch(base, 3, undefined, s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D tShape, tCover, tRock, tRockN, tNoise, uSunMask; uniform float uSnow, uSnowLine; float mSnow, mOpen, mSun; vec3 mN;\nvec2 mH(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }`)
      .replace('#include <map_fragment>', /* glsl */`
        vec2 mu = vWp.xz * vec2(${fl}., 1.) / ${SIZE}. + .5; vec3 sh = texture2D(tShape, mu).rgb, cv = texture2D(tCover, mu).rgb; mN.xz = (sh.xy * 2. - 1.) * vec2(${fl}., 1.); mN.y = sqrt(max(.04, 1. - dot(mN.xz, mN.xz))); mOpen = sh.z; mSun = texture2D(uSunMask, mu).r; float dist = length(vViewPosition), foot = dist * .0011;
        vec4 na = texture2D(tNoise, vWp.xz / 2900.), nb = texture2D(tNoise, vWp.xz / 610. + .3), nc = texture2D(tNoise, vWp.xz / 130. + .6); float slope = 1. - mN.y, y = vWp.y;
        // rock: two scales of the same picture, on the side it is seen from, with faint beds
        vec3 aw = pow(abs(mN), vec3(3.)); aw /= aw.x + aw.y + aw.z; vec3 sp = vWp / 46.; vec3 r1 = texture2D(tRock, sp.zy).rgb * aw.x + texture2D(tRock, sp.xz).rgb * aw.y + texture2D(tRock, sp.xy).rgb * aw.z; sp = vWp / 171. + .4; vec3 r2 = texture2D(tRock, sp.zy).rgb * aw.x + texture2D(tRock, sp.xz).rgb * aw.y + texture2D(tRock, sp.xy).rgb * aw.z;
        float lr = dot(r1, vec3(.33)) * 3.2, l2 = dot(r2, vec3(.33)) * 3.2; float bed = texture2D(tNoise, vec2(y / 210. + nb.x * .22, .31)).x; sp = vWp / 13.; float r0 = dot(texture2D(tRock, sp.zy).rgb * aw.x + texture2D(tRock, sp.xz).rgb * aw.y + texture2D(tRock, sp.xy).rgb * aw.z, vec3(.33)) * 3.2; float side = dot(vWp.xz, normalize(vec2(-mN.z, mN.x) + 1e-4)); float gully = texture2D(tNoise, vec2(side / 240., y / 1500. + nb.x * .1)).y, fine = texture2D(tNoise, vec2(side / 61., y / 520.)).z, ledge = texture2D(tNoise, vec2(y / 62. + nc.x * .1, side / 1900.)).z; float dark = smoothstep(.62, .35, gully) * .45 + smoothstep(.55, .3, fine) * .3;
        vec3 rockC = vec3(.262, .246, .226) * mix(.55, 1.35, bed) * mix(1., lr, .85) * mix(1., l2, .9) * mix(1., r0, .5 * smoothstep(5., 1.5, foot)) * mix(.8, 1.2, ledge) * (1. - dark); rockC = mix(rockC, rockC * vec3(1.12, .98, .84), na.z);
        vec3 screeC = vec3(.27, .255, .235) * mix(.8, 1.15, nc.x) * mix(1., lr, .4), grassC = mix(vec3(.095, .105, .038), vec3(.17, .15, .075), smoothstep(.35, .7, nb.y + (y - 300.) / 900.)) * mix(.8, 1.2, nc.y);
        float steep = slope + (nc.z - .5) * .12 + (l2 - 1.) * .06; vec3 c = mix(grassC, screeC, smoothstep(uSnowLine * .42, uSnowLine * .8, y + (nb.z - .5) * 420. + slope * 500.)); c = mix(c, screeC, smoothstep(.55, .72, cv.g + (nb.w - .5) * .1) * smoothstep(.12, .25, slope)); float rk = smoothstep(.2, .34, steep); c = mix(c, rockC, rk);
        vec2 rn = (texture2D(tRockN, vWp.xz / 46.).xy * 2. - 1.) * aw.y + (texture2D(tRockN, vWp.xy / 46.).xy * 2. - 1.) * aw.z + (texture2D(tRockN, vWp.zy / 46.).xy * 2. - 1.) * aw.x; vec3 tN = normalize(mN + vec3(rn.x, 0., rn.y) * .95 * (.35 + rk) + vec3(nc.x - .5, 0., nc.w - .5) * .6 + vec3(0., (ledge - .5) * 1.1, 0.) * rk + vec3(-mN.z, 0., mN.x) * ((gully - .5) * 1.1 + (fine - .5) * .8) * rk);
        // snow that lasts through the summer in hollows and shade, or covers all but steep rock
        float sm = smoothstep(uSnowLine - 130., uSnowLine + 170., y + (.72 - mOpen) * 900. + (cv.g - .4) * 500. + (nb.x - .5) * 420. - slope * 420. - mN.z * 130. + (dark - .3) * 420. * rk + (ledge - .5) * 160. * rk); float wn = smoothstep(.62, .38, steep + (nb.y - .5) * .16 + (l2 - 1.) * .05 - (ledge - .5) * .22 - (dark - .25) * .2) * smoothstep(-60., 40., y + 160.); mSnow = max(sm * smoothstep(.66, .42, steep - (dark - .2) * .2), wn * uSnow); c = mix(c, vec3(.80, .83, .88), mSnow);
        // forest: every tree a small dark cone as long as the picture can show it
        float f = smoothstep(.22, .5, cv.r + (nc.y - .5) * .5); if (f > 0.) { vec2 g = vWp.xz / 7.5, i = floor(g); float best = 9.; vec2 bd = vec2(0.); float hv = 0.; for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 e = i + vec2(a, b), h = mH(e); vec2 d = e + .15 + h * .7 - g; float q = dot(d, d) * (1.5 - h.x * .6); if (q < best) { best = q; bd = d; hv = h.y; } } float show = smoothstep(3.6, 1., foot); vec3 fc = mix(vec3(.017, .030, .014), vec3(.036, .052, .021), hv * show + .5 * (1. - show)) * mix(.8, 1.25, nb.z); fc *= mix(1., mix(.45, 1.25, smoothstep(.55, .05, best)), show); fc = mix(fc, vec3(.42, .46, .52), uSnow * .42 * mix(1., smoothstep(.6, .1, best), show));
          c = mix(c, fc, f); tN = normalize(mix(tN, normalize(mN + vec3(-bd.x, 0., -bd.y) * 1.6 * show), f)); mSnow *= 1. - f; mOpen *= mix(1., .72, f); }
        mN = tN; diffuseColor.rgb = c;`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(mN, 0.)).xyz);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.96, .65, mSnow);')
      .replace('#include <aomap_fragment>', 'float ao = mix(.25, 1., mOpen * mOpen); reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * .4; reflectedLight.directDiffuse *= mSun; reflectedLight.directSpecular *= mSun * .4;');
  }, `mountains${place}${fl}`);
  const all = o.mirrored ? turnFaces(P.idx) : P.idx as Uint32Array, bl = P.blocks as Uint32Array, attr = new THREE.BufferAttribute(pos, 3), nor = new THREE.BufferAttribute(new Int8Array(n * 3).map((_, i) => i % 3 === 1 ? 127 : 0), 3, true); // the true normals are in the map
  const by = new Map<string, number[]>(); for (let i = 0; i < bl.length; i += 4) { const a = Math.atan2(bl[i + 3] * 160 - SIZE / 2 + 80, bl[i + 2] * 160 - SIZE / 2 + 80); const k = `${Math.floor(a / (Math.PI / 5))}`; let v = by.get(k); if (!v) by.set(k, v = []); v.push(i); } // sectors, so that what is behind the viewer is skipped
  for (const v of by.values()) { let len = 0; for (const i of v) len += bl[i + 1]; const ix = new Uint32Array(len); let w = 0; for (const i of v) { ix.set(all.subarray(bl[i], bl[i] + bl[i + 1]), w); w += bl[i + 1]; } const g = new THREE.BufferGeometry(); g.setAttribute('position', attr); g.setAttribute('normal', nor); g.setIndex(new THREE.BufferAttribute(ix, 1)); const box = new THREE.Box3(), p = new THREE.Vector3(); for (let i = 0; i < ix.length; i += 3) box.expandByPoint(p.fromArray(pos, ix[i] * 3)); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(g, base); m.name = 'mountains'; m.userData = { cat: 'land' }; m.matrixAutoUpdate = false; group.add(m); }

  const mats: THREE.Material[] = []; if (o.trees !== false && P.trees) {
    const idx = await vegIndex(); const kinds = (o.kinds ?? ['fir_a', 'fir_b', 'pine_a', 'fir_c']).filter(k => idx[k]?.imp); const t = P.trees as Uint16Array, N = t.length / 4, r = rng(3);
    if (kinds.length) { const lists: number[][] = kinds.map(() => []); const m = new THREE.Matrix4(), qa = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(); for (let i = 0; i < N; i++) { const k = Math.floor(r() * kinds.length), s = t[i * 4 + 3] / 20000 * 19 / idx[kinds[k]].height; m.compose(a.set((t[i * 4] / 65535 * SIZE - SIZE / 2) * fl, P.ylo + t[i * 4 + 1] * P.yk, t[i * 4 + 2] / 65535 * SIZE - SIZE / 2), qa.setFromAxisAngle(up, r() * 6.283), b.setScalar(s)); const l = lists[k]; for (let c = 0; c < 16; c++) l.push(m.elements[c]); }
      const geo = new THREE.PlaneGeometry(1, 1); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(16).fill(1), 4));
      await Promise.all(kinds.map(async (k, i) => { const [c, r2] = await Promise.all([loadKTX2(`veg/tex/imp_${k}_color.ktx2`), loadKTX2(`veg/tex/imp_${k}_nrm.ktx2`)]); const mat = impostorMaterial(c, r2, idx[k].imp!, {}); const f = mat.onBeforeCompile, key = mat.customProgramCacheKey(); mat.onBeforeCompile = (s, rr) => { f.call(mat, s, rr); s.uniforms.uSunMask = uSunMask; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uSunMask;').replace('#include <opaque_fragment>', `float mk = texture2D(uSunMask, vVegW.xz * vec2(${fl}., 1.) / ${SIZE}. + .5).r; outgoingLight -= (reflectedLight.directDiffuse + reflectedLight.directSpecular) * (1. - mk);\n#include <opaque_fragment>`); }; mat.customProgramCacheKey = () => key + 'far' + fl; mats.push(mat);
        const l = new Float32Array(lists[i]), im = new THREE.InstancedMesh(geo, mat, l.length / 16); im.instanceMatrix.array.set(l); im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; im.name = 'far trees'; im.userData = { cat: 'tree', wire: false }; im.matrixAutoUpdate = false; group.add(im); })); }
  }
  return {
    group,
    update(r, c) { if (last.distanceToSquared(c.sunDir) < 1e-5) return; last.copy(c.sunDir); cast.uniforms.s.value.set(c.sunDir.x * fl, Math.max(0.02, c.sunDir.y), c.sunDir.z); const t = r.getRenderTarget(); r.setRenderTarget(mask); r.render(qs, qc); r.setRenderTarget(t); },
    dispose() { for (const m of group.children as THREE.Mesh[]) m.geometry.dispose(); base.dispose(); mats.forEach(m => m.dispose()); shape.dispose(); cover.dispose(); hTex.dispose(); mask.dispose(); quad.geometry.dispose(); cast.dispose(); },
  };
}
