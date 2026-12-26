// Colorado, about 2,700 m up: a flowery meadow between groves of quaking aspen, dark spruce on the hills behind and a wall of grey peaks with the last snow in their gullies.
// Land and peaks come out of one simulation (assets-src/world/rockies.rs): the app's own ground to 4.2 km, a relit picture of the horizon beyond (panorama.ts).
import * as THREE from 'three';
import { settings } from '../../engine/quality';
import { siteNoise } from '../ground';
import { fbm, noise, smooth } from '../noise';
import { loadPanorama } from '../panorama';
import { buckFence, fenceLine } from '../fence';
import type { BiomeDef, BuildEnv } from './types';
import { groundColor, SNOWY } from './util';

const N = siteNoise;
/** The drive, up from the south-west. */
const WAY: [number, number, number][] = [[-560, 420, 1.45], [-400, 268, 1.45], [-262, 172, 1.45], [-150, 100, 1.45], [-88, 62, 1.45], [-52, 40, 1.45], [-30, 28, 1.45], [-14, 18.5, 1.45], [-6, 12.8, 1.5]];
/** Spruce and fir on the hills; the shader below uses the same numbers. */
const spruce = (x: number, z: number, h: number, rise: number) => smooth(0.5, 0.6, N.big(x, z, 1) * 0.5 + N.big(x * 0.23, z * 0.23, 2) * 0.55 + Math.min(rise, 1) * 0.45 + h * 0.0007 - 0.05);
/** Stands of aspen between them, lighter green. */
const stands = (x: number, z: number, h: number) => smooth(0.53, 0.59, N.big(x * 0.6, z * 0.6, 0) * 0.65 + N.mid(x, z, 1) * 0.35) * smooth(330, 230, h);
/** The groves round the house, 0..1: close on the east and west, open to the peaks in the north and down the meadow in the south, with gaps for the morning and the evening sun. */
function grove(x: number, z: number, house: number) {
  const a = Math.atan2(x, -z) * 180 / Math.PI, b = Math.abs(a), r = Math.hypot(x, z); const wob = 5 * noise(x / 11, z / 11) + 7 * noise(x / 31 + 4, z / 31);
  const open = smooth(56, 30, b); const edge = 11 + 95 * open + 62 * smooth(112, 150, b) + wob * (1 + open) + 46 * open * noise(x / 52 + 7, z / 80); let k = smooth(edge, edge + 3.5, house);
  const gap = (deg: number, w: number) => { const q = deg * Math.PI / 180, along = x * Math.sin(q) - z * Math.cos(q), off = Math.abs(x * Math.cos(q) + z * Math.sin(q)); return along > 0 ? smooth(w * 1.4, w * 0.7, off + 0.7 * wob * 0.3) * smooth(150, 100, along) : 0; };
  k *= (1 - gap(118, 13)) * (1 - gap(238, 14)); // clones: each a closed patch with a clean edge, meadow between
  return k * smooth(-0.16, -0.06, noise(x / 46 + 2.3, z / 46 - 1.1) + 0.25 * noise(x / 15, z / 15) + 0.22 * smooth(60, 25, r));
}
/** Every clone has its own height. */
const clone = (x: number, z: number) => 0.84 + 0.42 * noise(x / 34 - 5, z / 34 + 9);
/** Long grass and flowers: none by the house and on the drive. */
const tall = (x: number, z: number, house: number, path: number) => smooth(2.6, 5.5, house + 1.8 * noise(x / 4.5, z / 4.5)) * smooth(0.4, 1.7, path + 0.6 * noise(x / 2, z / 2));
/** Flowers stand in drifts, each kind in its own. */
const drift = (x: number, z: number, k: number) => smooth(0.02, 0.32, noise(x / 8 + k, z / 8 + 7) + 0.4 * noise(x / 2.6, z / 2.6 + k));
const fence = fenceLine([[-120, 58], [-84, 61], [-46, 55], [-14, 47], [18, 45], [52, 51], [88, 60], [126, 58]]);
const box = { value: new THREE.Vector4(-6, -4, 6, 4) };
export const aspen: BiomeDef = {
  id: 'aspen', snowDepth: 0.55, blend: 40, canopy: [0.5, 16], crownFrom: 0.5, radius: 4200,
  reliefs: ['aspen.rlf'], far: true, shade: 'aspen_shade.ktx2',
  height(x, z, [r]) { const d = Math.hypot(x, z), near = 1 - smooth(350, 720, d); return r.at(x, z) + near * smooth(14, 120, d) * (fbm(x / 120 + 1.3, z / 120 + 0.4, 3, 0.4) * 4.2 + fbm(x / 31, z / 31, 3) * 0.8) + near * smooth(8, 30, d) * 0.12 * noise(x / 5, z / 5); },
  layers: ['ground_grass', 'ground_dry_grass', 'ground_gravel', 'ground_forest'], look: [{ tint: [1.0, 1.02, 1.0] }, { tint: [0.7, 0.82, 0.62] }, { tint: [0.86, 0.79, 0.70] }, { tint: [0.95, 0.95, 0.85] }],
  // half a metre and more in the open, less where the house breaks the wind and people walk
  uniforms: { uHomeBox: box }, snowCut: 'uniform vec4 uHomeBox; float snowCut(vec2 xz){ vec2 d = max(uHomeBox.xy - xz, xz - uHomeBox.zw); return mix(.46, 1., smoothstep(3., 15., length(max(d, 0.)))); }',
  splat: /* glsl */`float edge = s.path + (s.fine.y - .5) * .6 + (s.tiny.x - .5) * .9 + (s.tiny.z - .5) * .5; float way = smoothstep(.2, -.2, edge), mane = smoothstep(.55, .1, abs(s.path + 1.45)) * .75; way *= 1. - mane; float under = smoothstep(.80, .55, s.wide.w) * (1. - way);
    w[0] = 1. - way; w[1] = smoothstep(.42, .8, s.mid.x * .5 + s.big.y * .35 + s.fine.z * .2) * 1.1 * (1. - way); w[2] = way * 2.4 + smoothstep(.5, 0., edge) * .3 * s.tiny.y; w[3] = under * (.35 + .9 * s.fine.x);`,
  tweak: /* glsl */`
    { float r = length(p.xz), out_ = smoothstep(260., 520., r), low = 1. - g.snow; float t = s.near.y * low;
      float sp = smoothstep(.5, .6, s.big.y * .5 + texture2D(uGNoise, p.xz * .23 / 410.).z * .55 + min(s.rise, 1.) * .45 + p.y * .0007 - .05) * smoothstep(330., 560., r);
      float st = smoothstep(.53, .59, texture2D(uGNoise, p.xz * .6 / 410.).x * .65 + s.mid.y * .35) * smoothstep(330., 230., p.y) * smoothstep(300., 520., r) * (1. - sp);
      // the meadow from afar: fresh green with paler seed heads, darker in the damp hollows, and a breath of colour where flowers are thick
      float gone = smoothstep(16., 46., s.dist); vec3 hay = mix(vec3(.082, .118, .032), vec3(.165, .160, .062), smoothstep(.42, .72, s.mid.x * .5 + s.big.y * .35 + s.fine.z * .2)); float streak = texture2D(uGNoise, mat2(.8, .6, -.6, .8) * p.xz * vec2(1. / 9., 1. / 41.)).z; hay *= .84 + .2 * streak + .34 * (s.fine.y - .5) + .3 * (s.mid.w - .5); hay = mix(hay, hay * vec3(1.25, 1.02, 1.5) + vec3(.012, .004, .022), smoothstep(.56, .7, s.fine.w * .5 + s.mid.z * .5) * .5);
      float grain = clamp(dot(g.albedo, vec3(.33)) / .1, .45, 1.8); vec4 tc = texture2D(uGNoise, mat2(.6, .8, -.8, .6) * p.xz / 3.1), td = texture2D(uGNoise, mat2(.95, .31, -.31, .95) * p.xz / 7.9);
      hay = mix(hay, vec3(.235, .205, .090), smoothstep(.50, .62, tc.x * .55 + td.y * .45) * .6); hay = mix(hay, vec3(.034, .056, .017), smoothstep(.50, .38, tc.z * .55 + td.w * .45) * .6); hay = mix(hay, vec3(.17, .13, .24), smoothstep(.56, .70, tc.w * .6 + s.fine.w * .4) * .30); // tussocks: seed heads, the dark gaps, lupine vec4 ta = texture2D(uGNoise, mat2(.79, .61, -.61, .79) * p.xz / 31.), tb = texture2D(uGNoise, mat2(.93, -.36, .36, .93) * p.xz / 11.7); hay *= mix(1., pow(grain, 1.4), .7) * (1. + (ta.w - .5) * .6 + (tb.x - .5) * (ta.y - .1) * 1.1);
      float far = max(t, smoothstep(58., 63., max(abs(p.x), abs(p.z)))) * low * smoothstep(-.1, 1.2, s.path); g.albedo = mix(g.albedo * mix(1., .55, t), hay, far * gone); g.ao *= mix(1., .6, t * (1. - gone)); g.rough = mix(g.rough, 1., far);
      gWoods(g, s, sp, vec3(.021, .032, .016)); gWoods(g, s, st, mix(vec3(.062, .092, .024), vec3(.10, .09, .08), uSnow)); }`,
  distant: [
    { from: 520, to: 4150, spacing: 13, height: [13, 25], color: [0.021, 0.032, 0.016], density: (x, z, h, s) => 0.93 * spruce(x, z, h, s) },
    { from: 520, to: 3300, spacing: 13, round: true, height: [11, 17], color: [0.066, 0.098, 0.026], density: (x, z, h, s) => 0.85 * stands(x, z, h) * (1 - spruce(x, z, h, s)) },
  ],
  paintNear(x, z, out, at) { out[1] = tall(x, z, at.house, at.path); out[3] = at.path < 0.4 ? 0.8 : 0; },
  way: () => WAY, footpath: 0.6,
  scatter: [
    { plants: ['aspen_d', 'aspen_e', 'aspen_f'], share: [1.5, 1.6, 0.8], spacing: 2.5, to: 135, house: 5.5, path: 1.9, scale: [0.86, 1.14], lean: 2.2, size: clone, solid: 0.17, crown: true, density: (x, z, p) => 0.86 * grove(x, z, p.house) * (1 - p.view) },
    { plants: ['aspen_f'], spacing: 3.4, to: 170, house: 5, path: 1.8, scale: [0.28, 0.7], lean: 4, solid: 0.1, crown: true, density: (x, z, p) => { const g = grove(x, z, p.house); return (0.8 * smooth(0.02, 0.4, g) * smooth(1, 0.7, g) + 0.1 * g) * (1 - p.view); } },
    { plants: ['aspen_d', 'aspen_e'], spacing: 4.6, from: 135, to: 620, scale: [0.86, 1.14], size: clone, crown: true, density: (x, z, p) => 0.9 * Math.max(stands(x, z, p.h), p.r < 330 ? grove(x, z, p.house) : 0) * (1 - spruce(x, z, p.h, p.slope) * smooth(330, 480, p.r)) },
    { plants: ['fir_b', 'fir_d'], share: [1.2, 1], spacing: 7, from: 34, to: 620, house: 24, path: 4, scale: [0.6, 1.2], solid: 0.35, crown: true, slope: 1.3, density: (x, z, p) => Math.max(0.92 * spruce(x, z, p.h, p.slope) * smooth(260, 420, p.r), (0.05 + 0.30 * grove(x, z, p.house)) * smooth(0.02, 0.35, noise(x / 40 + 9, z / 40)) * (1 - p.view) * (Math.abs(x) > 30 || z < -80 ? 1 : 0)) },
    { plants: ['grass_tall_a', 'grass_green_c', 'grass_green_a'], share: [0.42, 1.15, 1], spacing: 0.48, to: 46, house: 1.2, path: 0.2, scale: [0.5, 0.88], lean: 7, cover: true, shadow: false, size: (x, z, p) => 0.5 + 0.5 * tall(x, z, p.house, p.path), density: (x, z, p) => (0.35 + 0.65 * tall(x, z, p.house, p.path)) * (1 - 0.45 * p.view * smooth(9, 3, p.house)) },
    { plants: ['grass_far_b', 'grass_far_c'], share: [0.55, 1], spacing: 1.1, from: 20, to: 150, house: 7, path: 0.6, scale: [0.75, 1.25], lean: 5, cover: true, shadow: false, density: (x, z, p) => 0.72 * smooth(5, 40, p.r) * smooth(-0.45, 0.1, noise(x / 9, z / 9)) * (1 - 0.8 * grove(x, z, 99)) }, // the same, simply made
    { plants: ['grass_short_a', 'grass_short_b', 'grass_green_b'], share: [1, 1, 0.5], spacing: 0.34, to: 26, house: 0.15, path: 0.02, scale: [0.5, 0.95], lean: 6, cover: true, shadow: false, density: (x, z, p) => 0.85 * (1 - tall(x, z, p.house, p.path)) },
    { plants: ['flowers_lupine'], spacing: 0.52, to: 42, house: 1.1, path: 0.2, scale: [0.6, 1.05], cover: true, shadow: false, density: (x, z, p) => (0.05 + 0.85 * drift(x, z, 0)) * smooth(0.05, 0.5, tall(x, z, p.house, p.path)) },
    { plants: ['flowers_daisy', 'flowers_yellow'], share: [1, 1.1], spacing: 0.52, to: 40, house: 0.8, path: 0.1, scale: [0.75, 1.3], cover: true, shadow: false, density: (x, z, p) => (0.08 + 0.75 * drift(x, z, 31)) * smooth(0.02, 0.4, tall(x, z, p.house, p.path) + 0.1) },
    { plants: ['fern_b', 'fern_a'], spacing: 1.5, to: 44, house: 2, path: 0.6, scale: [0.5, 0.9], lean: 6, cover: true, density: (x, z, p) => 0.42 * grove(x, z, p.house) * smooth(-0.1, 0.25, noise(x / 7, z / 7)) },
    { plants: ['shrub_berry_b', 'shrub_berry_a'], spacing: 3, from: 12, to: 150, house: 4, path: 1.2, scale: [0.6, 1.35], density: (x, z, p) => { const g = grove(x, z, p.house); return (0.34 * smooth(0.10, 0.36, noise(x / 22, z / 22 + 5)) + 0.18 * g + 0.6 * smooth(0, 0.3, g) * smooth(0.95, 0.5, g)) * (1 - p.view); } },
    { plants: ['deadwood_log_b'], spacing: 9, to: 70, house: 5, path: 1.6, scale: [0.7, 1.1], sink: 0.05, solid: 0.4, density: (x, z, p) => 0.3 * grove(x, z, p.house) * (1 - p.view) },
    { plants: ['boulder_b', 'boulder_c'], spacing: 15, from: 12, to: 170, house: 5, path: 1.5, scale: [0.3, 0.9], lean: 10, sink: 0.28, solid: 0.7, density: (x, z, p) => 0.22 * (1 - 0.7 * p.view) * smooth(-0.1, 0.3, noise(x / 40 + 6, z / 40)) },
  ],
  ground: s => s === 'winter' ? SNOWY.clone() : groundColor(['ground_grass', 2, [1.0, 1.02, 1.0]], ['ground_dry_grass', 1.2, [0.7, 0.82, 0.62]]),
  horizon: s => s === 'winter' ? new THREE.Color(0.72, 0.77, 0.85) : new THREE.Color(0.5, 0.56, 0.52),
  sunAzimuth: h => ({ morning: 118, noon: 168, golden: 238, dusk: 252, night: 150 })[h],
  async build({ ctx, terrain, group }: BuildEnv) {
    const far = await loadPanorama('aspen', ctx.renderer, settings(ctx).msaa > 0), rails = buckFence(fence, terrain); group.add(far.mesh, ...rails.meshes);
    return { setHome(p) { box.value.set(p.lo.x, p.lo.z, p.hi.x, p.hi.z); rails.place(); }, update(_dt, c) { far.update(c); }, dispose() { far.dispose(); rails.dispose(); } };
  },
};
