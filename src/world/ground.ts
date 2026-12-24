// The ground's material: up to eight library sets blended by a biome's rule, without visible repeats, plus snow, wetness, puddles and the shade of the trees.
// Everything is mapped by world position, so any mesh lying on the land can use it. Built on groundMaterial (engine/lighting.ts), which adds the house's contact shadow and lamplight.
import * as THREE from 'three';
import { loadKTX2 } from '../engine-assets';
import { groundMaterial } from '../engine/lighting';
import { libSet } from '../engine/library';
import type { BiomeDef } from './biomes/types';
import { clamp, rng } from './noise';

/** Edge lengths (m) of the three painted maps: near, wide, snow; each MAP_N points square, centred on the house. */
export const NEAR = 128, WIDE = 1024, SNOW = 64, MAP_N = 512;
interface Arrays { col: THREE.Texture; nrm: THREE.Texture; orm: THREE.Texture; lay: THREE.Vector4[]; avg: THREE.Vector3[] }
const cache = new Map<string, Promise<Arrays>>();
/** Packs library sets into texture arrays (they share size and encoding). A set without maps shows its average colour. */
function arrays(names: string[]): Promise<Arrays> {
  const key = names.join(); let p = cache.get(key); if (p) return p;
  p = (async () => {
    const sets = names.map(n => libSet(n)); const pack = async (file: string, on: (i: number) => boolean, srgb: boolean) => {
      const t = await Promise.all(names.map((n, i) => on(i) ? loadKTX2(`textures/${n}/${file}.ktx2`).then(x => x as THREE.CompressedTexture, () => null) : null)); const w = Math.min(...t.map(x => x ? x.mipmaps![0].width : 1e9)), ref = t.find(x => x);
      if (!ref) { const d = new THREE.DataArrayTexture(new Uint8Array(4 * names.length).fill(128), 1, 1, names.length); d.needsUpdate = true; return { tex: d as THREE.Texture, ok: names.map(() => false) }; }
      const chain = (x: THREE.CompressedTexture) => (x.mipmaps as THREE.CompressedTextureMipmap[]).slice(Math.max(0, x.mipmaps!.findIndex(m => m.width === w))); const lv = chain(ref); const ok = t.map(x => !!x && x.format === ref.format && x.mipmaps!.some(m => m.width === w)); const mips: THREE.CompressedTextureMipmap[] = [];
      for (let l = 0; l < lv.length; l++) { const size = (lv[l].data as Uint8Array).byteLength, d = new Uint8Array(size * names.length); t.forEach((x, i) => { if (ok[i]) { const m = chain(x!)[l]; if (m) { const q = m.data as Uint8Array; d.set(new Uint8Array(q.buffer, q.byteOffset, q.byteLength), i * size); } } }); mips.push({ data: d, width: lv[l].width, height: lv[l].height }); }
      const a = new THREE.CompressedArrayTexture(mips, w, w, names.length, ref.format as THREE.CompressedPixelFormat, ref.type); a.wrapS = a.wrapT = THREE.RepeatWrapping; a.minFilter = lv.length > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; a.magFilter = THREE.LinearFilter; a.anisotropy = 8; a.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; a.needsUpdate = true; return { tex: a as THREE.Texture, ok };
    };
    const [c, n, o] = await Promise.all([pack('color', i => !!sets[i]?.maps.color, true), pack('normal', i => !!sets[i]?.maps.normal, false), pack('orm', i => !!sets[i]?.maps.orm, false)]);
    return { col: c.tex, nrm: n.tex, orm: o.tex, lay: sets.map((s, i) => new THREE.Vector4(1 / (s?.size_m ?? 2), 1, c.ok[i] && n.ok[i] && o.ok[i] ? 1 : 0, s?.rough ?? 0.9)), avg: sets.map(s => new THREE.Vector3(...(s?.avg ?? [0.2, 0.18, 0.14]))) };
  })(); cache.set(key, p); return p;
}
let noiseTex: THREE.DataTexture | null = null;
/** 256 x 256 tile with four independent soft noises, mean 0.5. */
export function noiseTile() {
  if (noiseTex) return noiseTex; const N = 256, d = new Uint8Array(N * N * 4);
  for (let c = 0; c < 4; c++) { const f = new Float32Array(N * N); for (let o = 0; o < 6; o++) { const m = 4 << o, r = rng(91 + c * 17 + o), g = Float32Array.from({ length: m * m }, () => r()); const s = N / m, a = 0.55 ** o; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / s, v = y / s, i = Math.floor(u), j = Math.floor(v); let p = u - i, q = v - j; p = p * p * (3 - 2 * p); q = q * q * (3 - 2 * q); const i1 = (i + 1) % m, j1 = (j + 1) % m; f[y * N + x] += a * ((g[j * m + i] * (1 - p) + g[j * m + i1] * p) * (1 - q) + (g[j1 * m + i] * (1 - p) + g[j1 * m + i1] * p) * q); } } let lo = 1e9, hi = -1e9; for (const v of f) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < N * N; i++) d[i * 4 + c] = Math.round(clamp((f[i] - lo) / (hi - lo)) * 255); }
  noiseTex = new THREE.DataTexture(d, N, N); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.magFilter = THREE.LinearFilter; noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.generateMipmaps = true; noiseTex.needsUpdate = true; return noiseTex;
}

const COMMON = (d: BiomeDef) => /* glsl */`
${d.snowCut ?? 'float snowCut(vec2 xz){ return 1.; }'}
uniform highp sampler2DArray uGMap; uniform vec4 uGSnow; // depth m, patchiness, -, -
/** Painted maps: 0 near, 1 wide, 2 snow. */
vec4 gMap(vec2 xz, float size, float layer){ return textureLod(uGMap, vec3(xz / size + .5, layer), 0.); }
float gIn(vec2 xz, float half_){ vec2 a = abs(xz); return max(a.x, a.y) < half_ ? 1. : 0.; }
/** Snow lying at a point, metres, and in y how trodden it is. */
vec2 gSnowDepth(vec2 xz){ if (uSnow <= 0.) return vec2(0.); vec2 a = abs(xz); float e = smoothstep(${(SNOW / 2 - 1).toFixed(1)}, ${(SNOW / 2 - 4).toFixed(1)}, max(a.x, a.y)); vec2 m = e > 0. ? gMap(xz, ${SNOW}., 2.).xy : vec2(1., 0.); return vec2(mix(1., m.x, e) * uGSnow.x * uSnow * snowCut(xz), m.y * e); }`;
const PARS = (nl: number, d: BiomeDef) => /* glsl */`
#define NL ${nl}
precision mediump sampler2DArray;
uniform sampler2DArray uGCol, uGNrm, uGOrm; uniform sampler2D uGNoise; uniform vec4 uGLay[${nl + 1}]; uniform vec3 uGAvg[${nl + 1}], uGTint[${nl + 1}]; uniform float uTime, uWet, uSnow; uniform vec2 uGCanopy;
${COMMON(d)}
/** p world position, n its smooth normal, slope 0 flat .. 1 upright, near/wide the painted maps, dist to the viewer, big/mid/fine noises with bumps of about 100, 25 and 5 m (0..1, mean .5), path metres from the way's edge */
struct Site { vec3 p; vec3 n; float slope; vec4 near; vec4 wide; float dist; vec4 big; vec4 mid; vec4 fine; float path; };
struct Ground { vec3 albedo; vec3 n; float rough; float ao; float snow; float wet; float puddle; float open; };
vec2 gHash(float i){ return fract(sin(vec2(i * 127.1 + 3.7, i * 311.7 + 1.3)) * 43758.5453); }
void gTile(float layer, vec4 L, vec2 xz, vec2 dx, vec2 dy, float idx, bool full, out vec3 col, out vec2 nrm, out vec3 orm){
  float a = gHash(idx + layer * 7.).x * 6.283; vec2 o = gHash(idx * 3. + layer + 11.); float c = cos(a), s = sin(a); mat2 R = mat2(c, s, -s, c); vec2 uv = R * xz * L.x + o, ux = R * dx * L.x, uy = R * dy * L.x;
  col = textureGrad(uGCol, vec3(uv, layer), ux, uy).rgb; if (full) { nrm = (textureGrad(uGNrm, vec3(uv, layer), ux, uy).xy * 2. - 1.) * R; orm = textureGrad(uGOrm, vec3(uv, layer), ux, uy).rgb; } else { nrm = vec2(0.); orm = vec3(.85, L.w, 0.); }
}
/** One ground set at a point, in patches turned and shifted against each other so that no repeat shows. */
void gLayer(int l, Site s, vec2 dx, vec2 dy, out vec3 col, out vec2 nrm, out vec3 orm){
  vec4 L = uGLay[l]; float fl = float(l); if (L.z < .5) { col = uGAvg[l] * uGTint[l] * (.75 + .5 * s.fine.x); nrm = vec2(0.); orm = vec3(1., L.w, 0.); return; }
  float k = (s.mid.y * .7 + s.fine.z * .3) * 9.; float i = floor(k), f = smoothstep(.36, .64, k - i); bool full = s.dist < 45.; vec3 c2, o2; vec2 n2;
  if (f < .999) gTile(fl, L, s.p.xz, dx, dy, i, full, col, nrm, orm); if (f > .001) { gTile(fl, L, s.p.xz, dx, dy, i + 1., full, c2, n2, o2); if (f >= .999) { col = c2; nrm = n2; orm = o2; } else { float q = clamp(f + (dot(c2, vec3(1.)) - dot(col, vec3(1.))) * 1.5 * f * (1. - f) * 4., 0., 1.); col = mix(col, c2, q); nrm = mix(nrm, n2, q); orm = mix(orm, o2, q); } }
  col *= uGTint[l]; orm.g *= L.y;
}
${d.pars ?? ''}
void splat(Site s, inout float w[NL]) { ${d.splat} }
Ground gOut;
Ground groundAt(vec3 p, vec3 n){
  Site s; s.p = p; s.n = n; s.slope = 1. - n.y; s.dist = distance(p, cameraPosition); vec2 q = p.xz; float inN = gIn(q, ${NEAR / 2 - 0.3}), inW = gIn(q, ${WIDE / 2 - 2}.); s.wide = inW > 0. ? gMap(q, ${WIDE}., 1.) : vec4(0., 0., 8., 1. - uGCanopy.x * .7); s.near = inN > 0. ? gMap(q, ${NEAR}., 0.) : vec4(s.wide.z, 0., 0., 0.); s.path = s.near.x;
  s.big = texture2D(uGNoise, q / 410.); s.mid = texture2D(uGNoise, q / 97. + .37); s.fine = texture2D(uGNoise, q / 19. + .71);
  float w[NL]; for (int i = 0; i < NL; i++) w[i] = 0.; splat(s, w); int a = 0, b = 0, c = 0; float wa = -1., wb = 0., wc = 0.;
  for (int i = 0; i < NL; i++) { if (w[i] > wa) { c = b; wc = wb; b = a; wb = max(wa, 0.); a = i; wa = w[i]; } else if (w[i] > wb) { c = b; wc = wb; b = i; wb = w[i]; } else if (w[i] > wc) { c = i; wc = w[i]; } }
  vec2 dx = dFdx(q), dy = dFdy(q); vec3 ca, cb, cc, oa, ob, oc; vec2 na, nb, nc; float sum = wa + wb + wc; wa /= sum; wb /= sum; wc /= sum; gLayer(a, s, dx, dy, ca, na, oa); Ground g; vec2 dn = na;
  g.albedo = ca; vec3 orm = oa;
  if (wb > .02) { // the higher spots of a layer (its lighter grains) stay visible longest
    gLayer(b, s, dx, dy, cb, nb, ob); if (wc > .02) gLayer(c, s, dx, dy, cc, nc, oc); else { cc = cb; nc = nb; oc = ob; wc = 0.; }
    vec3 lum = vec3(dot(ca, vec3(.33)) / dot(uGAvg[a] * uGTint[a], vec3(.33)), dot(cb, vec3(.33)) / dot(uGAvg[b] * uGTint[b], vec3(.33)), dot(cc, vec3(.33)) / dot(uGAvg[c] * uGTint[c], vec3(.33))); vec3 h = vec3(wa, wb, wc) + clamp(lum - 1., -.6, .8) * .35 * min(vec3(1.), vec3(wa, wb, wc) * 6.); float m = max(h.x, max(h.y, h.z)) - .22; h = max(h - m, 0.); h /= h.x + h.y + h.z;
    g.albedo = ca * h.x + cb * h.y + cc * h.z; dn = na * h.x + nb * h.y + nc * h.z; orm = oa * h.x + ob * h.y + oc * h.z;
  }
  g.albedo *= mix(.82, 1.18, s.mid.z) * mix(.88, 1.12, s.big.x); g.rough = orm.g; g.ao = mix(1., orm.r, .8); g.open = s.wide.w;
  dn *= smoothstep(45., 20., s.dist); g.n = normalize(n + vec3(dn.x, 0., dn.y) * 1.1);
  g.snow = 0.; g.wet = uWet * smoothstep(.75, .3, s.slope); g.puddle = 0.;
  if (uSnow > 0.) {
    vec2 sd = gSnowDepth(q); float bump = dot(ca, vec3(.33)) / dot(uGAvg[a] * uGTint[a], vec3(.33)); float need = .006 + .018 * clamp(bump, 0., 2.) + uGSnow.y * uGSnow.x * (.25 + 1.5 * mix(s.fine.y, s.mid.x, .4)) + smoothstep(.22, .5, s.slope + (s.fine.x - .5) * .25) * uGSnow.x * 1.3;
    g.snow = smoothstep(need * .7, need * 1.25 + .004, sd.x);
    if (g.snow > 0.) {
      vec3 sn = vec3(0., 1., 0.); vec2 grad = vec2(0.); if (gIn(q, ${SNOW / 2 - 1}.) > 0. && s.dist < 60.) { const float e = .125; grad = vec2(gSnowDepth(q + vec2(e, 0.)).x - gSnowDepth(q - vec2(e, 0.)).x, gSnowDepth(q + vec2(0., e)).x - gSnowDepth(q - vec2(0., e)).x) / (2. * e); }
      float t = float(NL); vec4 L = uGLay[NL]; vec2 fn = vec2(0.); vec3 sc = vec3(.86, .885, .93); if (L.z > .5 && s.dist < 45.) { fn = (texture(uGNrm, vec3(q * L.x, t)).xy * 2. - 1.) * smoothstep(45., 10., s.dist); }
      vec2 soft = vec2(texture2D(uGNoise, q / 6.3 + vec2(.004, 0.)).x - texture2D(uGNoise, q / 6.3 - vec2(.004, 0.)).x, texture2D(uGNoise, q / 6.3 + vec2(0., .004)).x - texture2D(uGNoise, q / 6.3 - vec2(0., .004)).x) * .9;
      sn = normalize(n - vec3(grad.x, 0., grad.y) + vec3(fn.x, 0., fn.y) * (.55 + sd.y) - vec3(soft.x, 0., soft.y)); sc *= mix(1., .93, sd.y) * (.97 + .06 * s.fine.w);
      g.albedo = mix(g.albedo * mix(1., .6, uSnow), sc, g.snow); g.n = normalize(mix(g.n, sn, g.snow)); g.rough = mix(g.rough, .72, g.snow); g.ao = mix(g.ao, 1., g.snow); g.wet *= 1. - g.snow;
    }
  }
  if (g.wet > 0.) {
    float lie = clamp(s.near.w * 1.25 - .55 + (s.fine.w - .5) * 1.1 + (.5 - orm.r) * .15, 0., 1.); g.puddle = smoothstep(.10, .2, lie) * smoothstep(.35, .9, g.wet) * smoothstep(.02, .005, s.slope);
    float por = clamp(g.rough * 1.2 - .1, 0., 1.); g.albedo *= mix(1., mix(.75, .5, por), g.wet); g.albedo = mix(g.albedo, g.albedo * vec3(.55, .5, .45), g.puddle); g.rough = mix(g.rough, mix(g.rough * .62, .05, g.puddle), g.wet); g.n = normalize(mix(g.n, n, g.puddle));
  }
  ${d.tweak ?? ''}
  return g;
}
`;
export type GroundMat = ReturnType<typeof groundMaterial>;
export interface GroundShared { uniforms: Record<string, THREE.IUniform>; maps: THREE.DataArrayTexture }
/** Everything the shaders share, for one place. */
export async function groundShared(d: BiomeDef): Promise<GroundShared> {
  const A = await arrays([...d.layers, 'ground_snow']); const lay = A.lay.map((v, i) => { const q = v.clone(), k = d.look?.[i]; if (k) { q.x /= k.size ?? 1; q.y = k.rough ?? 1; } return q; }); const tint = A.lay.map((_, i) => new THREE.Vector3(...(d.look?.[i]?.tint ?? [1, 1, 1])));
  const maps = new THREE.DataArrayTexture(new Uint16Array(MAP_N * MAP_N * 4 * 3), MAP_N, MAP_N, 3); maps.format = THREE.RGBAFormat; maps.type = THREE.HalfFloatType; maps.magFilter = maps.minFilter = THREE.LinearFilter; maps.wrapS = maps.wrapT = THREE.ClampToEdgeWrapping; maps.generateMipmaps = false;
  return { maps, uniforms: { uGCol: { value: A.col }, uGNrm: { value: A.nrm }, uGOrm: { value: A.orm }, uGNoise: { value: noiseTile() }, uGLay: { value: lay }, uGAvg: { value: A.avg }, uGTint: { value: tint }, uGMap: { value: maps }, uGSnow: { value: new THREE.Vector4(d.snowDepth, d.snowPatchy ?? 0, 0, 0) }, uGCanopy: { value: new THREE.Vector2(...(d.canopy ?? [0, 18])) }, ...d.uniforms } };
}
/** The ground's material for one place. `displace` raises the mesh by the snow that lies on it. */
export function makeGround(d: BiomeDef, sh: GroundShared, o: { displace?: boolean; extra?: (s: THREE.WebGLProgramParametersWithUniforms) => void; key?: string } = {}): GroundMat {
  const base = new THREE.MeshPhysicalMaterial({ name: `land_${d.id}`, roughness: 1, metalness: 0 }); const nl = d.layers.length;
  const m = groundMaterial(base, s => {
    Object.assign(s.uniforms, sh.uniforms);
    if (o.displace !== false) s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nprecision highp sampler2DArray; uniform float uSnow;\n${COMMON(d)}`).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += gSnowDepth((modelMatrix * vec4(transformed, 1.)).xz).x;');
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${PARS(nl, d)}`)
      .replace('#include <map_fragment>', 'Ground g = groundAt(vWp, normalize(vWn)); diffuseColor.rgb = g.albedo;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = g.rough;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize((viewMatrix * vec4(g.n, 0.)).xyz); vec3 nonPerturbedNormal = normalize(vNormal);').replace('#include <normal_fragment_maps>', '')
      .replace('#include <aomap_fragment>', /* glsl */`
        { float ao = g.ao * g.open; reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao; reflectedLight.directDiffuse *= mix(1., g.ao, .4); reflectedLight.directSpecular *= g.ao;
          #if NUM_DIR_LIGHTS > 0
          if (g.snow > .2) { float d = length(vViewPosition); if (d < 14.) { vec2 c = floor(vWp.xz * 260.); vec3 r = fract(sin(vec3(dot(c, vec2(12.99, 78.23)), dot(c, vec2(39.35, 11.13)), dot(c, vec2(73.16, 52.24)))) * 43758.5); vec3 fn = normalize(normal + (r - .5) * 1.3); float k = pow(saturate(dot(fn, normalize(directionalLights[0].direction + normalize(vViewPosition)))), 500.); reflectedLight.directSpecular += reflectedLight.directDiffuse * k * 30. * smoothstep(14., 5., d) * g.snow; } }
          #endif
        }`);
    o.extra?.(s);
  }, `${d.id}${nl}${o.displace !== false}${o.key ?? ''}`); return m;
}
