// Plants and rocks: materials (wind, snow, wetness, light through leaves, impostors), loading, and VegField, which draws thousands of them with
// levels of detail. Everything outdoors that should follow the weather shares the uniforms in `veg`.
//   const pine = await loadPlant('pine_a');  const f = new VegField({ sun }); f.addPlants(pine, matrices); scene.add(f);  each frame: setVegTime(t); f.update(camera)
// Vertex colour of the plant files: R ambient occlusion, G flex (wind travel, 1 = 0.5 m), B phase of the branch, A how open the point is to the sky (snow).
import * as THREE from 'three';
import { asset, loadGLB, loadKTX2 } from '../engine-assets';

export const veg = {
  uTime: { value: 0 },                                   // seconds
  uWind: { value: new THREE.Vector3(0.35, 0.15, 0.6) },  // xz: direction times strength (0 still, 0.3 breeze, 1 storm); z: gustiness 0..1
  uSnow: { value: 0 }, uWet: { value: 0 },               // 0..1
  uCanopy: { value: new THREE.Vector4(0, 18, 0, 0) },    // x: how closed the forest is (0..1), y: its height; darkens sky light under the trees
  uVegCam: { value: new THREE.Vector3() },               // viewer position for the cross-fades (VegField.update sets it)
};
export const setVegTime = (t: number) => { veg.uTime.value = t; };

const NOISE = /* glsl */`
float vHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(vHash(i), vHash(i + vec2(1,0)), f.x), mix(vHash(i + vec2(0,1)), vHash(i + vec2(1,1)), f.x), f.y); }
float vIGN(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }`;
const WIND = /* glsl */`
uniform float uTime; uniform vec3 uWind;
// displacement in metres (world axes) of a point y metres above the foot of a plant standing at o
vec3 vegWind(vec3 o, vec3 p, float y, float flex, float phase){
  float S = length(uWind.xy); if (S < .001) return vec3(0.); vec2 d = uWind.xy / S; float a = dot(o.xz, d), h = fract(sin(dot(o.xz, vec2(12.99, 78.23))) * 43758.5) * 6.283, t = uTime;
  float gust = .5 + .5 * sin(t * .55 - a * .045 + sin(t * .23 + o.x * .02) * 1.7) * (.6 + .4 * sin(t * 1.27 - a * .11)); gust = mix(.6, gust, uWind.z);
  float tr = S * pow(max(y, 0.) / 25., 1.7) * (.35 + .75 * gust + .22 * sin(t * 1.15 + h) + .1 * sin(t * 2.3 + h * 2.)); float cr = S * pow(max(y, 0.) / 25., 1.7) * .22 * sin(t * .9 + h * 1.7);
  float ph = phase * 6.283 + h, f = flex * .5 * min(S * 1.3, 1.4); float b = f * (.55 * sin(t * (1.6 + phase) + ph) + .7 * gust), w = f * .8 * sin(t * (2.1 + phase * .7) + ph * 1.7);
  float fl = flex * .11 * S * (.4 + gust) * sin(t * (7. + 3. * phase) + dot(p, vec3(5.1, 6.3, 4.7)) + ph);
  return vec3(d.x, 0., d.y) * (tr + b * .8 + fl) + vec3(-d.y, 0., d.x) * (cr + w * .35) + vec3(0., w * .5 + fl - .25 * b, 0.);
}`;
/** The wind function for other shaders that draw plants (wireframe): needs uniforms uTime and uWind from `veg`; vegWind(foot, point, height above foot, flex, phase) in world metres. */
export const VEG_WIND = WIND;
/** What each InstancedMesh of a VegField is (mesh.userData.veg): level = index in the view list (the impostor is lods.length), part = index in that level's parts, shadow = drawn in shadow passes only. */
export interface VegTag { plant: Plant; level: number; part: number; shadow: boolean }
const WPARS = /* glsl */`
#ifdef VEG_WINTER
uniform vec2 uWinter; uniform float uSnow; // share of the height lost under snow, how far green turns to straw
#endif`;
const VPARS = /* glsl */`
#include <common>
${WIND}
attribute vec4 color; uniform vec4 uFade; uniform vec3 uVegCam;
${WPARS}
varying vec4 vVeg; varying vec3 vVegW; varying vec4 vVegI; // I: hash, height above foot, fade out, fade in`;
// wind goes in after begin_vertex, turned back into the instance's own axes, so that every later chunk (shadows, fog, light probes) sees the moved point
const VMOVE = /* glsl */`
#include <begin_vertex>
#ifdef USE_INSTANCING
mat4 vim = modelMatrix * instanceMatrix;
#else
mat4 vim = modelMatrix;
#endif
vec3 vO = vim[3].xyz, vP = (vim * vec4(transformed, 1.)).xyz; float vY = vP.y - vO.y, vS2 = dot(vim[0].xyz, vim[0].xyz);
#ifdef VEG_MOVES
vec3 vD = vegWind(vO, vP, vY, color.g, color.b); vP += vD; transformed += (vD * mat3(vim)) / vS2;
#endif
#ifdef VEG_WINTER
float vW = fract(sin(dot(vO.xz, vec2(17.1, 91.7))) * 24634.6) * .25 + .15; vW = 1. - uWinter.x * smoothstep(vW, vW + .25, uSnow); transformed *= vW; vP = mix(vO, vP, vW); // snow buries low plants
#endif`;
const VOUT = /* glsl */`
vVeg = color; vVegW = vP; { float d = distance(vO, uVegCam); vVegI = vec4(fract(sin(dot(vO.xz, vec2(41.3, 289.1))) * 45758.5), vY, uFade.z >= uFade.w ? 0. : smoothstep(uFade.z, uFade.w, d), uFade.x >= uFade.y ? 1. : smoothstep(uFade.x, uFade.y, d)); }`;
const FPARS = /* glsl */`
#include <common>
${NOISE}
uniform float uSnow, uWet; uniform vec4 uCanopy; uniform sampler2D uNrm; uniform vec4 uTint; uniform vec4 uLeaf; // leaf: transmission, normal strength, roughness, gloss of the wet leaf
varying vec4 vVeg; varying vec3 vVegW; varying vec4 vVegI; float vegAO = 1., vegTrans = 0., vegSnow = 0., vegSelf = 1.; vec3 vegThrough = vec3(0.);
float vegCanopy(float y){ return mix(1., mix(.42, 1., smoothstep(0., 1.05, y / uCanopy.y)), uCanopy.x); }`;
/** Cross-fade between levels; must come after every texture lookup that needs derivatives. Goes behind the shadow chunk: with the app's sun (world/sun.ts) that brings a
 *  frame counter, which moves the noise so that the picture chain's averaging leaves no standing pattern. */
const FADE = /* glsl */`
#include <shadowmap_pars_fragment>
#ifdef SUN_PARS
#define VEG_DITHER (5.588238 * uSun[9].z)
#else
#define VEG_DITHER 0.
#endif
void vegFade(){ float g = vIGN(gl_FragCoord.xy + VEG_DITHER); if (g < vVegI.z || g >= vVegI.w) discard; }`;
// light coming through leaves, and soft wrap: added to three's own direct term (directLight.color already holds the shadow)
const FLIGHT = /* glsl */`
#include <lights_physical_pars_fragment>
void RE_Direct_Veg(const in IncidentLight dl0, const in vec3 gp, const in vec3 gn, const in vec3 gv, const in vec3 gc, const in PhysicalMaterial m, inout ReflectedLight rl){
  IncidentLight dl = dl0; dl.color *= vegSelf; RE_Direct_Physical(dl, gp, gn, gv, gc, m, rl);
  float nl = dot(gn, dl.direction), wrap = saturate((.55 - nl) / 1.55); float fwd = pow(saturate(dot(gv, -dl.direction)), 5.);
  rl.directDiffuse += dl.color * vegThrough * RECIPROCAL_PI * (wrap * .75 + fwd * 1.5);
}
#undef RE_Direct
#define RE_Direct RE_Direct_Veg`;
const FAO = /* glsl */`
{ float ao = vegAO * vegCanopy(vVegI.y); reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ao; reflectedLight.directDiffuse *= mix(1., vegAO, .35); reflectedLight.directSpecular *= vegAO; }`;
// snow: m = how much of this spot is white, from the upward tilt, openness to the sky and noise
const SNOW = /* glsl */`
float vegSnowAt(vec3 wn, float sky, float bias){ if (uSnow <= .001) return 0.; float n = vNoise(vVegW.xz * 3.1 + vVegW.y * 1.7) * .6 + vNoise(vVegW.xz * 11. - vVegW.y * 7.) * .4; float a = wn.y * .75 + (sky - .5) * .45 + (n - .5) * .55 + bias; float lo = 1.02 - uSnow * .64; return smoothstep(lo, lo + .20, a); }`;

// alpha to coverage. Cards: edges one pixel wide around the cut (a plain share of cover would let the background through, because every layer covers the same samples; the mips keep cover instead).
// Impostors are one layer, so they do use the plain share, which keeps far crowns soft.
const ACUT = (raw: string) => /* glsl */`
#ifdef ALPHA_TO_COVERAGE
{ float fa = max(fwidth(diffuseColor.a), 1e-3), soft = ${raw}; diffuseColor.a = mix(clamp((diffuseColor.a - alphaTest) / fa + .5, 0., 1.), clamp((diffuseColor.a - .1) * 1.5, 0., 1.), soft); if (diffuseColor.a < .06) discard; }
#else
if (diffuseColor.a < alphaTest) discard;
#endif
vegFade();`;

/** With alpha to coverage the shader's alpha is the cover; keep it out of the picture's own alpha channel, or the page (or a later pass) shines through at every edge. */
const useA2C = (m: THREE.Material, on: boolean) => { m.alphaToCoverage = on; if (on) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; } };
type Uni = Record<string, { value: unknown }>;
interface VegMat extends THREE.MeshStandardMaterial { depth?: THREE.Material; fade: THREE.Vector4 }
const chain = (m: THREE.Material, key: string, f: (s: THREE.WebGLProgramParametersWithUniforms) => void) => { m.onBeforeCompile = f; m.customProgramCacheKey = () => key; };
/** The depth material a caster needs so that its shadow moves and is cut out like itself. */
function depthFor(map: THREE.Texture | null, cut: number, moves: boolean, side: THREE.Side, winter?: THREE.Vector2) {
  const d = new THREE.MeshDepthMaterial({ map, alphaTest: map ? cut : 0, side }); d.defines = { ...(moves ? { VEG_MOVES: '' } : {}), ...(winter ? { VEG_WINTER: '' } : {}) };
  chain(d, `vegdepth${moves}${!!map}${!!winter}`, s => { Object.assign(s.uniforms, { uTime: veg.uTime, uWind: veg.uWind, uSnow: veg.uSnow, uWinter: { value: winter ?? null } }); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${WIND}\n${WPARS}\nattribute vec4 color;`).replace('#include <begin_vertex>', VMOVE); });
  return d;
}
export interface LeafOpts { cut?: number; trans?: number; /** far picture: sunlight left on the side of the crown turned away from the sun */ shade?: number; normal?: number; rough?: number; tint?: THREE.Vector4; a2c?: boolean; moves?: boolean; /** cards closer to edge-on than this (cosine) fade out */ edge?: number; /** under snow: share of the height that disappears, share of the green that turns to straw */ winter?: THREE.Vector2 }
/** Foliage cards: `map` = colour + alpha, `nrm` = normal xy + ambient occlusion. Vertex normals are bent outwards, so both faces use them as they are. */
export function leafMaterial(map: THREE.Texture, nrm: THREE.Texture, o: LeafOpts = {}): VegMat {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0, side: THREE.DoubleSide, alphaTest: o.cut ?? 0.38 }) as VegMat; useA2C(m, o.a2c ?? true); m.fade = new THREE.Vector4(0, 0, 0, 0); m.name = 'veg_leaf'; if (o.moves !== false) m.defines = { ...m.defines, VEG_MOVES: '' }; if (o.winter) m.defines = { ...m.defines, VEG_WINTER: '' };
  const u: Uni = { ...veg, uFade: { value: m.fade }, uEdge: { value: o.edge ?? 0.3 }, uWinter: { value: o.winter ?? null }, uNrm: { value: nrm }, uTint: { value: o.tint ?? new THREE.Vector4(1, 1, 1, 0.22) }, uLeaf: { value: new THREE.Vector4(o.trans ?? 0.55, o.normal ?? 0.9, o.rough ?? 0.62, 0.3) } };
  chain(m, `vegleaf${o.moves !== false}${!!o.winter}`, s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', VPARS).replace('#include <begin_vertex>', VMOVE).replace('#include <fog_vertex>', `#include <fog_vertex>\n${VOUT}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', 'uniform float uEdge;\n#ifdef VEG_WINTER\nuniform vec2 uWinter;\n#endif\n' + FPARS + SNOW).replace('#include <shadowmap_pars_fragment>', FADE).replace('#include <lights_physical_pars_fragment>', FLIGHT)
      .replace('#include <map_fragment>', /* glsl */`
        vec4 tx = texture2D(map, vMapUv, -1.); vec3 nx = texture2D(uNrm, vMapUv, -.5).xyz; float hv = vVegI.x, h2 = fract(hv * 7.31 + vVeg.b * .35);
        vec3 leafC = tx.rgb * uTint.rgb * mix(1. - uTint.w, 1. + uTint.w, hv) * mix(vec3(.90, 1.02, .94), vec3(1.14, 1., .88), h2);
        #ifdef VEG_WINTER
        leafC = mix(leafC, dot(leafC, vec3(.3, .6, .1)) * vec3(1.75, 1.32, .72), uWinter.y * smoothstep(.12, .5, uSnow));
        #endif
        diffuseColor = vec4(leafC, tx.a);
        vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vMapUv), s1 = dFdy(vMapUv); vec3 N0 = normalize(vNormal), gN = normalize(cross(q0, q1)); vec3 Tv = q0 * s1.y - q1 * s0.y, Bv = q1 * s0.x - q0 * s1.x; float tl = inversesqrt(max(max(dot(Tv, Tv), dot(Bv, Bv)), 1e-20)) * sign(s0.x * s1.y - s1.x * s0.y);
        vec2 nd = (nx.xy * 2. - 1.) * uLeaf.y; vec3 vegN = normalize(N0 * sqrt(max(1. - dot(nd, nd), .1)) + (Tv * nd.x + Bv * nd.y) * tl);
        vec3 wN = inverseTransformDirection(vegN, viewMatrix), wG = inverseTransformDirection(gN, viewMatrix); vegAO = vVeg.r * mix(.55, 1., nx.z); 
        vegSnow = vegSnowAt(normalize(wN + vec3(0., .35, 0.)), vVeg.a, (nx.z - .5) * .5) * smoothstep(-.35, .15, wG.y); diffuseColor.a = min(1., diffuseColor.a * (1. + vegSnow * .8)) * smoothstep(uEdge * .2, uEdge, abs(dot(gN, normalize(vViewPosition)))); // cards seen edge-on fade out instead of drawing a line`)
      .replace('#include <color_fragment>', /* glsl */`
        diffuseColor.rgb *= mix(1., .72, uWet); vegThrough = diffuseColor.rgb * vec3(1.25, 1.35, .55) * uLeaf.x * (1. - vegSnow); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80, .84, .90), vegSnow); vegThrough += vec3(.35, .40, .48) * vegSnow * .5;`)
      .replace('#include <alphatest_fragment>', ACUT('0.'))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(uLeaf.z, uLeaf.w, uWet), .75, vegSnow);')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(mix(vegN, normalize(vegN + (viewMatrix * vec4(0., 1., 0., 0.)).xyz * .6), vegSnow)); vec3 nonPerturbedNormal = normal;').replace('#include <normal_fragment_maps>', '')
      .replace('#include <aomap_fragment>', FAO);
  });
  m.depth = depthFor(map, 0.35, o.moves !== false, THREE.DoubleSide, o.winter); return m;
}
export interface SolidOpts { winter?: THREE.Vector2; rough?: number; tint?: THREE.Vector4; moves?: boolean; normal?: number; snowBias?: number; rock?: boolean; trans?: number; vertexColor?: boolean }
/** Bark, wood, rock and stone: opaque, own texture pair (`nrm` = normal xy + ambient occlusion). */
export function solidMaterial(map: THREE.Texture | null, nrm: THREE.Texture | null, o: SolidOpts = {}): VegMat {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0 }) as VegMat; m.fade = new THREE.Vector4(0, 0, 0, 0); m.name = 'veg_solid'; if (o.moves) m.defines = { ...m.defines, VEG_MOVES: '' }; if (o.winter) m.defines = { ...m.defines, VEG_WINTER: '' };
  const u: Uni = { ...veg, uFade: { value: m.fade }, uNrm: { value: nrm }, uTint: { value: o.tint ?? new THREE.Vector4(1, 1, 1, 0.15) }, uWinter: { value: o.winter ?? null }, uLeaf: { value: new THREE.Vector4(0, o.normal ?? 1, o.rough ?? 0.9, o.snowBias ?? 0) } };
  chain(m, `vegsolid${!!o.moves}${!!o.winter}`, s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', VPARS).replace('#include <begin_vertex>', VMOVE).replace('#include <fog_vertex>', `#include <fog_vertex>\n${VOUT}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', FPARS + SNOW).replace('#include <shadowmap_pars_fragment>', FADE)
      .replace('#include <map_fragment>', /* glsl */`
        vec4 tx = texture2D(map, vMapUv); vec3 nx = texture2D(uNrm, vMapUv).xyz; diffuseColor.rgb = tx.rgb * uTint.rgb * mix(1. - uTint.w, 1. + uTint.w, vVegI.x);
        vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vMapUv), s1 = dFdy(vMapUv); vec3 N0 = normalize(vNormal); vec3 q1p = cross(q1, N0), q0p = cross(N0, q0); vec3 Tv = q1p * s0.x + q0p * s1.x, Bv = q1p * s0.y + q0p * s1.y; float tl = inversesqrt(max(max(dot(Tv, Tv), dot(Bv, Bv)), 1e-20));
        vec2 nd = (nx.xy * 2. - 1.) * uLeaf.y; vec3 vegN = normalize(N0 * sqrt(max(1. - dot(nd, nd), .05)) + (Tv * nd.x + Bv * nd.y) * tl); vec3 wN = inverseTransformDirection(vegN, viewMatrix); vegAO = vVeg.r * nx.z;
        vegSnow = vegSnowAt(wN, vVeg.a, uLeaf.w + (nx.z - .8) * .3); vegFade();`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= mix(1., .55, uWet); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80, .84, .90), vegSnow);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(uLeaf.z, .38, uWet), .75, vegSnow);')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(mix(vegN, N0, vegSnow * .7)); vec3 nonPerturbedNormal = normal;').replace('#include <normal_fragment_maps>', '')
      .replace('#include <aomap_fragment>', FAO);
  });
  m.depth = depthFor(null, 0, !!o.moves, THREE.FrontSide, o.winter); return m;
}
export interface ImpMeta { w: number; h: number; y: number; az: number; el: number[] }
/** Far trees: one quad that shows the two nearest of the photographed views, lit with their stored normals. color = albedo + alpha, nrm = object normal + ambient occlusion. */
export function impostorMaterial(map: THREE.Texture, nrm: THREE.Texture, I: ImpMeta, o: LeafOpts = {}): VegMat {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.4 }) as VegMat; useA2C(m, o.a2c ?? true); m.fade = new THREE.Vector4(0, 0, 0, 0); m.name = 'veg_imp'; m.defines = { ...m.defines, ROWS: I.el.length, AZ: I.az.toFixed(1) };
  const u: Uni = { ...veg, uFade: { value: m.fade }, uNrm: { value: nrm }, uTint: { value: o.tint ?? new THREE.Vector4(1, 1, 1, 0.22) }, uLeaf: { value: new THREE.Vector4(o.trans ?? 0.55, 1, o.rough ?? 0.62, 0.3) }, uImp: { value: new THREE.Vector3(I.w, I.h, I.y) }, uImpS: { value: o.shade ?? .27 }, uRows: { value: I.el.map(e => e * Math.PI / 180) } };
  const V = /* glsl */`
    #ifdef USE_INSTANCING
    mat4 vim = modelMatrix * instanceMatrix;
    #else
    mat4 vim = modelMatrix;
    #endif
    vec3 vO = vim[3].xyz; float vS = length(vim[0].xyz); vec3 cc = vO + vec3(0., uImp.z * length(vim[1].xyz), 0.); vec3 dv = isOrthographic ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : normalize(cameraPosition - cc);
    vec3 rt = normalize(vec3(dv.z, 0., -dv.x) + vec3(1e-5, 0., 0.)), up2 = cross(dv, rt); vec2 q = position.xy * uImp.xy; vec3 vP = cc + (rt * q.x * vS + up2 * q.y * length(vim[1].xyz)); float vY = max(0., vP.y - vO.y); vP += vegWind(vO, vP, vY, 0., 0.);
    vec3 ld = dv * mat3(vim) / vS; float az = atan(ld.x, ld.z) / 6.28318530718 * AZ; float i0 = floor(az), f = az - i0; vImpF.x = smoothstep(.2, .8, f); vec2 c2 = position.xy + .5; float e = asin(clamp(ld.y, -1., 1.)); float row = 0.; for (int i = 1; i < ROWS; i++) row += clamp((e - uRows[i - 1]) / (uRows[i] - uRows[i - 1]), 0., 1.); vImpF.y = row; vImpC = position.xy * vec2(2.15, uImp.y / uImp.z);
    vImpUv = vec4((mod(i0, AZ) + c2.x) / AZ, c2.y, (mod(i0 + 1., AZ) + c2.x) / AZ, 0.); vImpR = mat3(normalize(vim[0].xyz), normalize(vim[1].xyz), normalize(vim[2].xyz));`;
  const HEAD = `uniform vec3 uImp; uniform float uImpS; uniform float uRows[ROWS]; varying vec4 vImpUv; varying vec2 vImpF, vImpC; varying mat3 vImpR;`;
  chain(m, `vegimp${I.el.length}`, s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `${VPARS}\n${HEAD}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${V}`)
      .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(vP, 1.); gl_Position = projectionMatrix * mvPosition;').replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(vP, 1.);').replace('#include <fog_vertex>', `#include <fog_vertex>\n${VOUT}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `${FPARS}${SNOW}\n${HEAD}`).replace('#include <shadowmap_pars_fragment>', FADE).replace('#include <lights_physical_pars_fragment>', FLIGHT)
      .replace('#include <map_fragment>', /* glsl */`
        float rw = floor(min(vImpF.y, float(ROWS) - 1.001) + step(vIGN(gl_FragCoord.yx + 17. + VEG_DITHER), smoothstep(.15, .85, fract(min(vImpF.y, float(ROWS) - 1.001))))); vec2 ua = vec2(vImpUv.x, (rw + vImpUv.y) / float(ROWS)), ub = vec2(vImpUv.z, ua.y); vec2 gx = dFdx(vec2(vImpUv.x, vImpUv.y / float(ROWS))), gy = dFdy(vec2(vImpUv.x, vImpUv.y / float(ROWS)));
        vec4 ta = textureGrad(map, ua, gx, gy), tb = textureGrad(map, ub, gx, gy), na = textureGrad(uNrm, ua, gx, gy), nb = textureGrad(uNrm, ub, gx, gy); float wb = vImpF.x, wa = 1. - wb; vec4 tx = vec4((ta.rgb * ta.a * wa + tb.rgb * tb.a * wb) / max(ta.a * wa + tb.a * wb, 1e-3), mix(ta.a, tb.a, wb)); vec4 nn = mix(na, nb, clamp(tb.a * wb / max(ta.a * wa + tb.a * wb, 1e-3), 0., 1.));
        float hv = vVegI.x, h2 = fract(hv * 7.31 + .17); diffuseColor = vec4(tx.rgb * uTint.rgb * mix(1. - uTint.w, 1. + uTint.w, hv) * mix(vec3(.90, 1.02, .94), vec3(1.14, 1., .88), h2), tx.a);
        vec3 wN = normalize(vImpR * (nn.xyz * 2. - 1.)); vegAO = nn.a; float hs = smoothstep(.45, 1., uSnow); vegSnow = vegSnowAt(normalize(wN + vec3(0., mix(.35, .23, hs), 0.)), nn.a, -.13 * hs); /* deep snow: the sides of the crown stay dark, or far woods vanish on a white slope */`)
      .replace('#include <color_fragment>', /* glsl */`
        // one picture holds leaves and wood: only what is greener than it is red lets light through. No shadow map reaches this far, so the crown shades itself here, as a rounded body: dark on the side turned away from the sun, bright at the rim.
        float lf = smoothstep(.96, 1.12, tx.g / max(tx.r, 1e-3));
        #if NUM_DIR_LIGHTS > 0
        { vec3 cv = normalize(vViewPosition), cx = normalize(cross((viewMatrix * vec4(0., 1., 0., 0.)).xyz, cv) + vec3(1e-5, 0., 0.)), cy = cross(cv, cx); vec3 nc = vec3(vImpC, sqrt(max(.04, 1. - dot(vImpC, vImpC)))); nc = normalize(cx * nc.x + cy * nc.y + cv * nc.z);
          vegSelf = mix(uImpS, 1., smoothstep(-.75, .35, dot(nc, directionalLights[0].direction))); }
        #endif
        diffuseColor.rgb *= mix(1., .72, uWet); vegThrough = diffuseColor.rgb * vec3(1.25, 1.35, .55) * uLeaf.x * lf * (1. - vegSnow); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80, .84, .90), vegSnow); vegThrough += vec3(.35, .40, .48) * vegSnow * .5 * lf;`)
      .replace('#include <alphatest_fragment>', ACUT('1.'))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(uLeaf.z, uLeaf.w, uWet), .75, vegSnow);')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize((viewMatrix * vec4(wN, 0.)).xyz); vec3 nonPerturbedNormal = normal;').replace('#include <normal_fragment_maps>', '')
      .replace('#include <aomap_fragment>', FAO);
  });
  return m;
}

// ---------------------------------------------------------------- loading
export interface PlantMeta { name: string; kind: string; lod: [number, number, number]; far: number; height: number; radius: number; biomes: string[]; tris?: number[]; materials?: string[]; imp?: ImpMeta; winter?: [number, number]; mat?: Record<string, LeafOpts & SolidOpts & { rgb?: number[] }> }
export interface PlantPart { geometry: THREE.BufferGeometry; material: VegMat; depth: THREE.Material | null }
export interface Plant { name: string; meta: PlantMeta; lods: PlantPart[][]; imp: PlantPart[] | null }
let index: Promise<Record<string, PlantMeta>> | undefined; const plants = new Map<string, Promise<Plant>>(); let a2c = true;
/** Names and sidecars of every plant and rock. */
export const vegIndex = () => index ??= fetch(asset('veg/index.json')).then(r => r.json());
/** Call before loading when the scene is rendered without MSAA: edges are then cut hard instead of using alpha to coverage. */
export const setVegAlphaToCoverage = (on: boolean) => { a2c = on; };
const quad = (() => { let g: THREE.BufferGeometry | undefined; return () => { if (!g) { g = new THREE.PlaneGeometry(1, 1); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(16).fill(1), 4)); } return g; }; })();
const WINTER: Record<string, [number, number]> = { fern: [1, .5], flower: [1, .5], litter: [1, 0], grass: [.4, .85] };
// far levels keep fewer shadows inside the crown, so they are drawn a little darker to match
const GAIN = [1, 1, .86, .82];
async function matFor(name: string, meta: PlantMeta, level: number): Promise<VegMat> {
  const n = name.replace(/\.\d+$/, ''); const base = n.replace(/^veg_(leaf_)?/, ''); const o = { ...(meta.mat?.[n] || {}) } as LeafOpts & SolidOpts & { rgb?: number[] }; if (o.rgb) o.tint = new THREE.Vector4(o.rgb[0], o.rgb[1], o.rgb[2], o.rgb[3] ?? 0.2); const w = meta.winter ?? WINTER[meta.kind]; if (w && (w[0] || w[1])) o.winter = new THREE.Vector2(w[0], w[1]); const g = meta.kind === 'tree' || meta.kind === 'sapling' ? GAIN[level] : 1; if (g !== 1 && n.startsWith('veg_leaf_')) { o.tint = (o.tint ?? new THREE.Vector4(1, 1, 1, .22)).clone(); o.tint.x *= g; o.tint.y *= g; o.tint.z *= g; o.trans = (o.trans ?? .55) * .5; /* fewer leaves shade each other less: without this it glows against the sun */ }
  const [c, r] = await Promise.all([loadKTX2(`veg/tex/${base}_color.ktx2`), loadKTX2(`veg/tex/${base}_nrm.ktx2`)]);
  if (n.startsWith('veg_leaf_')) return leafMaterial(c, r, { a2c, ...o }); return solidMaterial(c, r, { moves: n.startsWith('veg_bark_'), ...o });
}
/** Load a plant or rock: geometry and ready materials per level of detail. Materials belong to the plant (each level has its own, for its fade distances). */
export function loadPlant(name: string): Promise<Plant> {
  let p = plants.get(name); if (p) return p;
  p = (async () => {
    const meta = (await vegIndex())[name]; if (!meta) throw new Error(`no plant "${name}"`); const g = await loadGLB(`veg/${name}.glb`); g.scene.updateMatrixWorld(true); const lods: PlantPart[][] = [];
    for (let k = 0; k < 4; k++) {
      const parts: THREE.Mesh[] = []; g.scene.traverse(o => { if (o instanceof THREE.Mesh) { let q: THREE.Object3D | null = o; while (q && !/^LOD\d/.test(q.name)) q = q.parent; if (q?.name.startsWith(`LOD${k}`)) parts.push(o); } }); if (!parts.length) break;
      lods.push(await Promise.all(parts.map(async o => { const material = await matFor((o.material as THREE.Material).name, meta, k); return { geometry: o.geometry as THREE.BufferGeometry, material, depth: material.depth ?? null }; })));
    }
    let imp: PlantPart[] | null = null; if (meta.imp) { const [c, r] = await Promise.all([loadKTX2(`veg/tex/imp_${name}_color.ktx2`), loadKTX2(`veg/tex/imp_${name}_nrm.ktx2`)]); for (const t of [c, r]) { t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 2; } imp = [{ geometry: quad(), material: impostorMaterial(c, r, meta.imp, { a2c, tint: new THREE.Vector4(GAIN[3], GAIN[3], GAIN[3], .22), trans: (Object.values(meta.mat ?? {}) as LeafOpts[]).find(x => x.trans !== undefined)?.trans, shade: (Object.values(meta.mat ?? {}) as LeafOpts[]).find(x => x.shade !== undefined)?.shade }), depth: null }]; }
    const pl: Plant = { name, meta, lods, imp }; setLodRanges(pl, 1); return pl;
  })(); plants.set(name, p); return p;
}
const BAND = 0.12; // the cross-fade between two levels covers this share of the switching distance
/** Switching distances of a plant's levels, times `scale` (quality setting). Returns [from, to] per level, the impostor last. */
export function setLodRanges(p: Plant, scale: number): [number, number][] {
  const n = p.lods.length + (p.imp ? 1 : 0); const ends = [...p.meta.lod.slice(0, p.lods.length).map(d => d * scale)]; if (!p.imp) ends[p.lods.length - 1] = p.meta.far * scale; else ends.push(p.meta.far * Math.max(1, scale)); const out: [number, number][] = [];
  for (let i = 0; i < n; i++) { const a = i ? ends[i - 1] : 0, b = ends[i]; out.push([a, b * (1 + BAND)]); for (const part of i < p.lods.length ? p.lods[i] : p.imp!) part.material.fade.set(a, i ? a * (1 + BAND) : 0, b, b * (1 + BAND)); } return out;
}

// ---------------------------------------------------------------- many plants
interface Cell { from: number; n: number; x: number; y: number; z: number; r: number; d: number }
interface Batch { meshes: THREE.InstancedMesh[]; attr: THREE.InstancedBufferAttribute; n: number; range: [number, number] }
interface Entry { plant: Plant; m: Float32Array; cells: Cell[]; view: Batch[]; shadow: Batch | null; ranges: [number, number][]; top: number }
export interface VegFieldOpts { /** cell size in metres */ cell?: number; /** level distances times this */ lodScale?: number; /** plants within this distance of the camera throw shadows (0 = none) */ shadow?: number; /** level used for shadows (counted from LOD0) */ shadowLod?: number }
/** Draws any number of plants: picks levels by distance per grid cell, culls to the view, fills instance buffers only when the camera has moved. */
export class VegField extends THREE.Group {
  private e: Entry[] = []; private last = new THREE.Vector3(1e9, 0, 0); private lastQ = new THREE.Quaternion(); private lastFov = 0; private fr = new THREE.Frustum(); private pm = new THREE.Matrix4(); private cam2 = new THREE.PerspectiveCamera(); private sph = new THREE.Sphere(); stats = { drawn: 0, tris: 0, shadowTris: 0 };
  constructor(public opts: VegFieldOpts = {}) { super(); this.name = 'veg'; this.matrixAutoUpdate = false; }
  /** Add plants of one kind; `matrices` holds 16 numbers each (upright, uniform scale). `shadow: false` for things too small to matter. */
  addPlants(plant: Plant, matrices: Float32Array, o: { shadow?: boolean } = {}) {
    const cs = this.opts.cell ?? (plant.meta.height > 3 ? 20 : 9); const N = matrices.length / 16; if (!N) return; const by = new Map<string, number[]>();
    for (let i = 0; i < N; i++) { const k = `${Math.floor(matrices[i * 16 + 12] / cs)},${Math.floor(matrices[i * 16 + 14] / cs)}`; let a = by.get(k); if (!a) by.set(k, a = []); a.push(i); }
    const m = new Float32Array(N * 16); const cells: Cell[] = []; let w = 0; const top = plant.meta.height;
    for (const a of by.values()) {
      const c: Cell = { from: w, n: a.length, x: 0, y: 0, z: 0, r: 0, d: 0 }; let sm = 0; for (const i of a) { m.set(matrices.subarray(i * 16, i * 16 + 16), w * 16); w++; const s = Math.hypot(matrices[i * 16], matrices[i * 16 + 1], matrices[i * 16 + 2]); sm = Math.max(sm, s); c.x += matrices[i * 16 + 12]; c.y += matrices[i * 16 + 13] + top * s / 2; c.z += matrices[i * 16 + 14]; }
      c.x /= a.length; c.y /= a.length; c.z /= a.length; for (const i of a) c.r = Math.max(c.r, Math.hypot(matrices[i * 16 + 12] - c.x, matrices[i * 16 + 13] + top * sm / 2 - c.y, matrices[i * 16 + 14] - c.z)); c.r += Math.hypot(top / 2, plant.meta.radius) * sm; cells.push(c);
    }
    const mk = (parts: PlantPart[], cap: number, range: [number, number], level: number, isShadow = false): Batch => { const attr = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16); attr.setUsage(THREE.DynamicDrawUsage); const meshes = parts.map((p, part) => { const q = new THREE.InstancedMesh(p.geometry, p.material, 0); q.userData.veg = { plant, level, part, shadow: isShadow } satisfies VegTag; q.instanceMatrix = attr; q.count = 0; q.frustumCulled = false; q.receiveShadow = true; q.castShadow = false; q.matrixAutoUpdate = false; if (p.depth) q.customDepthMaterial = p.depth; this.add(q); return q; }); return { meshes, attr, n: 0, range }; };
    const ranges = setLodRanges(plant, this.opts.lodScale ?? 1); const lv = [...plant.lods, ...(plant.imp ? [plant.imp] : [])]; const view = lv.map((p, i) => mk(p, N, ranges[i], i)); let shadow: Batch | null = null;
    if ((this.opts.shadow ?? 75) > 0 && o.shadow !== false) { // separate casters: they must not follow the view's culling, and may be coarser. Drawn only in shadow passes.
      const sl = Math.min(plant.lods.length - 1, this.opts.shadowLod ?? 1); shadow = mk(plant.lods[sl], N, [0, this.opts.shadow ?? 75], sl, true); const b = shadow; for (const q of b.meshes) { q.castShadow = true; q.receiveShadow = false; q.onBeforeShadow = () => { q.count = b.n; }; q.onAfterShadow = () => { q.count = 0; }; q.onBeforeRender = () => { q.count = 0; }; }
    }
    this.e.push({ plant, m, cells, view, shadow, ranges, top }); this.last.x = 1e9;
  }
  /** Change quality at run time. */
  setLodScale(s: number) { this.opts.lodScale = s; for (const e of this.e) { e.ranges = setLodRanges(e.plant, s); e.view.forEach((b, i) => b.range = e.ranges[i]); } this.last.x = 1e9; }
  /** Shadow distance at run time (0 = none; casters exist only if the field was made with a distance above 0). */
  setShadowDistance(d: number) { this.opts.shadow = d; for (const e of this.e) if (e.shadow) e.shadow.range[1] = d; this.last.x = 1e9; }
  /** Call every frame before rendering. Refills the buffers after the camera moved 0.6 m or turned 3 degrees (the culling frustum is a little wider than the view). */
  update(camera: THREE.PerspectiveCamera, force = false) {
    camera.updateMatrixWorld(); const cp = veg.uVegCam.value.setFromMatrixPosition(camera.matrixWorld); const q = camera.getWorldQuaternion(new THREE.Quaternion()); if (!force && cp.distanceTo(this.last) < 0.6 && q.angleTo(this.lastQ) < 0.052 && camera.fov === this.lastFov) return; this.last.copy(cp); this.lastQ.copy(q); this.lastFov = camera.fov;
    const c2 = this.cam2; c2.fov = Math.min(170, camera.fov + 8); c2.aspect = camera.aspect * 1.06; c2.near = 0.01; c2.far = camera.far; c2.updateProjectionMatrix(); this.pm.multiplyMatrices(c2.projectionMatrix, camera.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.pm); this.stats.drawn = this.stats.tris = this.stats.shadowTris = 0;
    for (const e of this.e) {
      for (const b of e.view) b.n = 0; if (e.shadow) e.shadow.n = 0; const src = e.m; const vis: Cell[] = [];
      for (const c of e.cells) {
        const d = Math.hypot(c.x - cp.x, c.y - cp.y, c.z - cp.z); c.d = d; if (e.shadow && e.shadow.range[1] > 0 && d - c.r < e.shadow.range[1]) { (e.shadow.attr.array as Float32Array).set(src.subarray(c.from * 16, (c.from + c.n) * 16), e.shadow.n * 16); e.shadow.n += c.n; }
        this.sph.center.set(c.x, c.y, c.z); this.sph.radius = c.r + 0.7; if (this.fr.intersectsSphere(this.sph)) vis.push(c);
      }
      vis.sort((a, b) => a.d - b.d);
      for (const c of vis) for (const b of e.view) {
        const [lo, hi] = b.range; const a = b.attr.array as Float32Array; const m1 = c.d + c.r + 0.7, m0 = c.d - c.r - 0.7; if (m1 < lo || m0 > hi) continue;
        if (m0 >= lo && m1 <= hi) { a.set(src.subarray(c.from * 16, (c.from + c.n) * 16), b.n * 16); b.n += c.n; continue; }
        for (let i = c.from; i < c.from + c.n; i++) { const o = i * 16; const d = Math.hypot(src[o + 12] - cp.x, src[o + 13] - cp.y, src[o + 14] - cp.z); if (d < lo - 0.7 || d > hi + 0.7) continue; const t = b.n * 16; for (let k = 0; k < 16; k++) a[t + k] = src[o + k]; b.n++; }
      }
      for (const b of e.shadow ? [...e.view, e.shadow] : e.view) { const s = b === e.shadow; for (const q of b.meshes) { if (!s) q.count = b.n; q.visible = b.n > 0; const t = (q.geometry.index!.count / 3) * b.n; if (s) this.stats.shadowTris += t; else this.stats.tris += t; } if (b.n) { b.attr.clearUpdateRanges(); b.attr.addUpdateRange(0, b.n * 16); b.attr.needsUpdate = true; } if (!s) this.stats.drawn += b.n; }
    }
  }
  dispose() { for (const e of this.e) for (const b of e.shadow ? [...e.view, e.shadow] : e.view) for (const q of b.meshes) q.dispose(); this.e = []; this.clear(); }
}
