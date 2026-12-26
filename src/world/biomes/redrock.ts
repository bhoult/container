// The Front Range foothills: slabs and fins of red sandstone tilted out of dry golden grass, ponderosa pines standing apart, thickets of scrub oak, and a blue forested mountain front behind them under one broad summit with the last snow on it.
// Land and mountains: assets-src/world/rockies.rs, slabs: assets-src/world/fins.rs and fins.in.
import * as THREE from 'three';
import { settings } from '../../engine/quality';
import { loadFins } from '../fins';
import { siteNoise } from '../ground';
import { clamp, fbm, noise, smooth } from '../noise';
import { loadPanorama } from '../panorama';
import type { BiomeDef, BuildEnv } from './types';
import { groundColor } from './util';

const N = siteNoise;
/** The drive, up from the south-west. */
const WAY: [number, number, number][] = [[-520, 390, 1.5], [-370, 262, 1.5], [-236, 158, 1.5], [-140, 96, 1.5], [-84, 62, 1.5], [-50, 41, 1.5], [-28, 28, 1.5], [-13, 18.5, 1.5], [-5.5, 12.6, 1.5]];
/** The slabs, as in assets-src/world/fins.in: bearing, distance, direction, half length, half thickness, height. */
const SLABS = [[-54, 285, 122, 62, 11, 58], [-41, 400, 125, 105, 14, 84], [-31, 300, 121, 34, 8, 36], [-70, 215, 126, 40, 8, 34], [-15, 560, 124, 66, 10, 36], [4, 640, 121, 95, 12, 46], [19, 380, 126, 48, 10, 50], [33, 300, 123, 82, 12, 64], [50, 390, 121, 115, 15, 82], [66, 240, 126, 44, 9, 40], [92, 350, 123, 80, 12, 52], [-100, 380, 125, 96, 13, 60], [145, 470, 124, 85, 12, 48], [-140, 520, 122, 70, 11, 42], [-47, 118, 124, 15, 3.2, 8.5], [43, 112, 122, 11, 2.6, 6], [80, 96, 126, 8, 2.2, 4.5], [-20, 170, 123, 13, 3, 7]]
  .map(([b, d, run, l, t, h]) => { const q = b * Math.PI / 180, r = run * Math.PI / 180; return { x: Math.sin(q) * d, z: -Math.cos(q) * d, s: Math.sin(r), c: Math.cos(r), l, t, h }; });
/** Metres to the nearest slab's foot, and that slab's height. */
function slab(x: number, z: number): [number, number] { let m = 1e9, h = 0; for (const f of SLABS) { const dx = x - f.x, dz = z - f.z, u = Math.abs(dx * f.s - dz * f.c), w = Math.abs(dx * f.c + dz * f.s), d = Math.hypot(Math.max(0, u - f.l), Math.max(0, w - f.t)); if (d < m) { m = d; h = f.h; } } return [m, h]; }
const clear = (x: number, z: number, room: number) => smooth(room, room + 3, slab(x, z)[0]);
/** Pine woods on the hills behind; the shader uses the same numbers. */
const pines = (x: number, z: number, h: number, rise: number) => smooth(0.52, 0.64, N.big(x, z, 1) * 0.5 + N.big(x * 0.23, z * 0.23, 2) * 0.4 + Math.min(rise, 0.7) * 0.6 + h * 0.0012 - 0.02);
/** Scrub oak: closed thickets with clean edges, in the hollows and round the feet of the rocks. */
const oak = (x: number, z: number, foot: number) => smooth(0.10, 0.22, noise(x / 27 + 3.1, z / 27 - 6) + 0.35 * noise(x / 9, z / 9) + 0.22 * smooth(26, 6, foot) - 0.05);
const tall = (x: number, z: number, house: number, path: number) => smooth(2.2, 5, house + 1.8 * noise(x / 4.5, z / 4.5)) * smooth(0.4, 1.6, path + 0.6 * noise(x / 2, z / 2));
const SOIL: [number, number, number] = [0.98, 0.70, 0.66], GRASS: [number, number, number] = [1.12, 0.98, 0.72], ROCK: [number, number, number] = [1.75, 0.92, 0.66];
export const redrock: BiomeDef = {
  id: 'redrock', snowDepth: 0.15, snowPatchy: 0.38, blend: 34, canopy: [0.3, 14], crownFrom: 0.3, radius: 4200,
  reliefs: ['redrock.rlf'], far: true, shade: 'redrock_shade.ktx2',
  height(x, z, [r]) { const d = Math.hypot(x, z), near = 1 - smooth(350, 720, d); return r.at(x, z) + near * smooth(14, 110, d) * (fbm(x / 95 + 5, z / 95, 3, 0.45) * 2.6 + fbm(x / 21, z / 21, 3) * 0.4) + near * smooth(8, 30, d) * 0.09 * noise(x / 4, z / 4); },
  layers: ['ground_dry_grass', 'ground_desert', 'ground_gravel', 'ground_rock', 'ground_forest'], look: [{ tint: GRASS }, { tint: SOIL }, { tint: [1.05, 0.72, 0.6] }, { tint: ROCK, size: 1.3 }, { tint: [1.05, 0.88, 0.76] }],
  splat: /* glsl */`float edge = s.path + (s.fine.y - .5) * .5 + (s.tiny.x - .5) * .7; float way = smoothstep(.2, -.2, edge), foot = s.near.z, under = smoothstep(.86, .60, s.wide.w) * (1. - way); float bare = smoothstep(.60, .78, s.mid.y * .45 + s.fine.x * .35 + s.big.x * .25 + foot * .4);
    w[0] = (1. - way) * (1. - .85 * bare); w[1] = bare * 1.2 + way * 1.3; w[2] = way * 1.1 + foot * .7 * s.fine.y + bare * smoothstep(.55, .75, s.fine.w) * .6; w[3] = smoothstep(.45, .8, s.rise + (s.fine.z - .5) * .3) + foot * smoothstep(.62, .75, s.fine.w); w[4] = under * (.3 + .9 * s.fine.z);`,
  tweak: /* glsl */`
    { float r = length(p.xz), out_ = smoothstep(300., 560., r), low = 1. - g.snow; float foot = s.near.z;
      float pi = smoothstep(.52, .64, s.big.y * .5 + texture2D(uGNoise, p.xz * .23 / 410.).z * .4 + min(s.rise, .7) * .6 + p.y * .0012 - .02) * out_; float ok = smoothstep(.54, .62, s.mid.z * .6 + s.big.w * .4) * smoothstep(170., 330., r) * (1. - pi);
      // grass from afar: pale gold, combed by the wind, with the red ground showing through where it is thin
      float gone = smoothstep(14., 48., s.dist); vec4 ta = texture2D(uGNoise, mat2(.79, .61, -.61, .79) * p.xz / 31.), tb = texture2D(uGNoise, mat2(.93, -.36, .36, .93) * p.xz / 11.7); float streak = texture2D(uGNoise, mat2(.7, .71, -.71, .7) * p.xz * vec2(1. / 8., 1. / 37.)).z;
      vec3 hay = mix(vec3(.265, .205, .098), vec3(.200, .178, .078), smoothstep(.45, .7, s.mid.x * .6 + s.big.y * .4)); hay = mix(hay, vec3(.300, .150, .092), smoothstep(.60, .78, s.mid.y * .45 + ta.x * .35 + s.big.x * .25 + foot * .4) * .75); vec4 tc = texture2D(uGNoise, mat2(.6, .8, -.8, .6) * p.xz / 3.1); hay = mix(hay, vec3(.345, .275, .140), smoothstep(.52, .68, tc.x * .55 + tb.z * .45) * .6); hay = mix(hay, vec3(.105, .088, .038), smoothstep(.48, .34, tc.z * .55 + ta.z * .45) * .5); hay *= .82 + .22 * streak + .5 * (ta.w - .5) + .5 * (tb.y - .5);
      g.albedo = mix(g.albedo, hay, gone * low * smoothstep(-.1, 1.1, s.path) * (1. - smoothstep(.5, .9, s.rise) * .7)); g.albedo = mix(g.albedo, g.albedo * vec3(1.18, .86, .76), foot * .5 * low);
      { float in_ = smoothstep(.25, -.25, s.path + (s.fine.y - .5) * .5 + (s.tiny.x - .5) * .7), rut = smoothstep(.5, .12, abs(s.path + .72 + (s.fine.x - .5) * .3)); g.albedo = mix(g.albedo, vec3(.42, .235, .160) * (.85 + .3 * s.tiny.y), in_ * (.25 + .5 * rut) * low); }
      gWoods(g, s, pi * .82, vec3(.028, .036, .019)); gWoods(g, s, ok * .75, mix(vec3(.066, .078, .030), vec3(.115, .095, .078), uSnow)); }`,
  distant: [
    { from: 420, to: 4150, spacing: 15, height: [12, 24], color: [0.030, 0.039, 0.020], density: (x, z, h, s) => (0.10 + 0.72 * pines(x, z, h, s)) * clear(x, z, 4) },
    { from: 150, to: 1500, spacing: 5.4, round: true, height: [1.8, 5.05], color: [0.070, 0.082, 0.031], density: (x, z, h, s) => 0.8 * oak(x, z, 60) * clear(x, z, 3) * (1 - 0.8 * pines(x, z, h, s)) },
  ],
  paintStill(x, z, out) { const [d, h] = slab(x, z); out[2] = smooth(0.30 * h + 5, 0, d + 4 * noise(x / 9, z / 9)); },
  paintNear(x, z, out, at) { out[1] = tall(x, z, at.house, at.path); out[3] = at.path < 0.4 ? 0.6 : 0; },
  way: () => WAY, footpath: 0.6,
  scatter: [
    { plants: ['ponderosa_a', 'ponderosa_b', 'ponderosa_c'], share: [1, 1.1, 0.6], spacing: 10.5, from: 15, to: 460, house: 12, path: 3, scale: [0.62, 1.05], solid: 0.42, crown: true, slope: 1.1, density: (x, z, p) => clamp(0.12 + 0.75 * noise(x / 48 + 1.7, z / 48 + 8) + 0.5 * pines(x, z, p.h, p.slope) * smooth(200, 400, p.r)) * (1 - p.view) * clear(x, z, 4) },
    { plants: ['juniper_a', 'juniper_b', 'juniper_c'], spacing: 9.5, from: 11, to: 300, house: 7, path: 2, scale: [0.6, 1.1], solid: 0.6, crown: true, slope: 1, density: (x, z, p) => clamp(0.10 + 0.5 * noise(x / 33 - 7, z / 33) + 0.3 * smooth(30, 5, slab(x, z)[0])) * (1 - p.view) * clear(x, z, 1.5) },
    { plants: ['scruboak_a', 'scruboak_b'], share: [1, 1.1], spacing: 2.3, from: 12, to: 175, house: 9, path: 2, scale: [0.6, 1.15], lean: 4, solid: 0.5, crown: true, density: (x, z, p) => 0.9 * oak(x, z, slab(x, z)[0]) * (1 - p.view) * clear(x, z, 1) },
    { plants: ['grass_dry_a', 'grass_dry_b', 'grass_dry_c'], share: [1, 1, 0.8], spacing: 0.44, to: 46, house: 0.9, path: 0.2, scale: [0.6, 1.15], lean: 7, cover: true, shadow: false, slope: 0.8, size: (x, z, p) => 0.5 + 0.5 * tall(x, z, p.house, p.path), density: (x, z, p) => (0.25 + 0.7 * tall(x, z, p.house, p.path)) * (0.5 + 0.5 * smooth(-0.25, 0.2, noise(x / 8, z / 8))) * (1 - 0.35 * p.view * smooth(9, 3, p.house)) },
    { plants: ['grass_far_a'], spacing: 1.05, from: 20, to: 165, house: 7, path: 0.5, scale: [1.1, 1.9], lean: 5, cover: true, shadow: false, slope: 0.8, density: (x, z, p) => 0.75 * smooth(5, 40, p.r) * smooth(-0.5, 0.05, noise(x / 8, z / 8)) * clear(x, z, 0) }, // the same, simply made
    { plants: ['grass_short_a', 'grass_tall_b'], share: [1, 0.35], spacing: 0.7, to: 26, house: 0.3, path: 0.05, scale: [0.4, 0.75], lean: 6, cover: true, shadow: false, density: (x, z) => 0.4 * smooth(-0.1, 0.3, noise(x / 6 + 9, z / 6)) },
    { plants: ['shrub_sage_a', 'shrub_sage_b', 'shrub_manzanita'], share: [1, 1, 0.35], spacing: 2.8, to: 95, house: 2.4, path: 0.8, scale: [0.45, 0.95], slope: 0.9, density: (x, z, p) => 0.30 * smooth(0.40, 0.62, N.mid(x, z, 0) * 0.55 + N.fine(x, z, 1) * 0.45) * (1 - 0.6 * p.view) * clear(x, z, 0) },
    { plants: ['flowers_yellow', 'flowers_daisy'], share: [1, 0.25], spacing: 1.1, to: 34, house: 1.2, path: 0.2, scale: [0.6, 1], cover: true, shadow: false, density: (x, z, p) => 0.34 * smooth(0.12, 0.4, noise(x / 9 + 20, z / 9)) * tall(x, z, p.house, p.path) },
    { plants: ['cactus_prickly_a'], spacing: 6, to: 42, house: 2, path: 1, scale: [0.35, 0.6], slope: 0.7, density: (x, z, p) => 0.10 * (1 - p.view) * smooth(0, 0.3, noise(x / 14, z / 14 + 3)) },
    { plants: ['rock_desert_a', 'rock_desert_c'], spacing: 7, from: 9, to: 330, house: 4, path: 1.4, scale: [0.5, 2.1], lean: 14, sink: 0.18, solid: 0.9, slope: 1.2, density: (x, z, p) => { const [d, h] = slab(x, z); return (0.05 + 0.75 * smooth(0.35 * h + 5, 1, d)) * (1 - p.view); } },
    { plants: ['rock_desert_d'], spacing: 1.7, to: 45, house: 0.5, path: 0.2, scale: [0.4, 1.2], lean: 20, cover: true, density: (x, z) => 0.08 + 0.2 * smooth(0.1, 0.4, noise(x / 11, z / 11)) },
  ],
  ground: s => { const c = groundColor(['ground_dry_grass', 2, GRASS], ['ground_desert', 1.2, SOIL]); return s === 'winter' ? c.lerp(new THREE.Color(0.78, 0.8, 0.85), 0.55) : c; },
  horizon: s => s === 'winter' ? new THREE.Color(0.72, 0.74, 0.78) : new THREE.Color(0.62, 0.56, 0.46),
  sunAzimuth: h => ({ morning: 114, noon: 168, golden: 236, dusk: 250, night: 150 })[h],
  async build({ ctx, group }: BuildEnv) {
    const [far, fins] = await Promise.all([loadPanorama('redrock', ctx.renderer, settings(ctx).msaa > 0), loadFins('redrock/fins.bin.gz')]); group.add(far.mesh, fins.group);
    return { update(_dt, c) { far.update(c); fins.update(c); }, dispose() { far.dispose(); fins.dispose(); } };
  },
};
