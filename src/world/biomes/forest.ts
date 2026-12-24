// Thick pine forest: a small clearing on a hillside, tall trunks close behind the house, ferns and needles, the land falling away in front to wooded ridges.
import * as THREE from 'three';
import { siteNoise } from '../ground';
import { clamp, fbm, mix, noise, smooth } from '../noise';
import type { Place } from '../scatter';
import type { BiomeDef } from './types';
import { groundColor, SNOWY } from './util';

const N = siteNoise;
/** How closed the forest is at a point, 0..1: nothing on the lawn, close behind the house, wider at the sides, a gap to the south-east and south-west for the low sun. */
function closed(x: number, z: number, p: Place) {
  const a = Math.atan2(x, -z); const south = clamp(-Math.cos(a)), side = Math.abs(Math.sin(a)); const wob = 2.6 * noise(x / 8, z / 8) + 3 * noise(x / 21 + 4, z / 21);
  const edge = mix(mix(5.6, 10.5, side), 19, south) + wob; const k = smooth(edge, edge + mix(3, 14, south), p.house);
  const gap = (deg: number, w: number) => { const b = deg * Math.PI / 180, along = x * Math.sin(b) - z * Math.cos(b), off = Math.abs(x * Math.cos(b) + z * Math.sin(b)); return along > 0 ? smooth(w * 1.5, w * 0.5, off) * smooth(95, 60, along) : 0; };
  return k * (1 - 0.86 * gap(133, 11)) * (1 - 0.8 * gap(228, 10));
}
/** Sunny patches with grass, by the same noise as the ground's green. */
const green = (x: number, z: number) => smooth(0.5, 0.62, N.mid(x, z, 1) * 0.55 + N.fine(x, z, 0) * 0.45);
export const forest: BiomeDef = {
  id: 'forest', snowDepth: 0.17, blend: 34, canopy: [0.75, 17], crownFrom: 0.4,
  reliefs: ['forest.rlf'], far: true, shade: 'forest_shade.ktx2',
  height(x, z, [r]) { const d = Math.hypot(x, z), near = 1 - smooth(300, 700, d); return r.at(x, z) + near * smooth(8, 60, d) * (fbm(x / 34 + 5, z / 34, 4) * 1.5 + 0.25 * noise(x / 5, z / 5)); },
  layers: ['ground_forest', 'ground_moss', 'ground_autumn', 'ground_gravel', 'ground_mud', 'ground_grass'],
  look: [{ tint: [1.05, 1.08, 1.05] }, { tint: [0.8, 0.85, 0.75] }, { tint: [0.62, 0.66, 0.72] }, { tint: [0.72, 0.7, 0.66] }, {}, { tint: [0.95, 0.95, 0.9] }],
  splat: /* glsl */`
    float edge = s.path + (s.fine.y - .5) * .5 + (s.tiny.x - .5) * .9 + (s.tiny.z - .5) * .4; float way = smoothstep(.16, -.16, edge); float gr = smoothstep(.5, .62, s.mid.y * .55 + s.fine.x * .45);
    w[0] = 1.; w[1] = smoothstep(.5, .7, s.mid.w * .5 + s.fine.y * .5) * .9; w[5] = gr * 1.15 * smoothstep(.25, .7, s.wide.w); w[2] = smoothstep(.5, .75, s.mid.x * .5 + s.fine.y * .55) * .8; w[4] = way * .7 + smoothstep(.9, .1, edge) * .5 * s.fine.y; for (int i = 0; i < 3; i++) w[i] *= 1. - way; w[5] *= 1. - way; w[3] = way * 3. * smoothstep(.2, .5, s.fine.z + .35);`,
  tweak: 'gWoods(g, s, smoothstep(330., 560., length(p.xz)) * smoothstep(2.4, 1.5, s.rise), vec3(.030, .045, .022));',
  distant: [{ from: 560, to: 5200, spacing: 15, height: [14, 26], color: [0.030, 0.045, 0.022], density: (_x, _z, _h, slope) => slope > 1.1 ? 0.2 : 0.9 }],
  paintNear(_x, _z, out, at) { out[3] = at.path < 0.6 ? 0.75 : 0.15; },
  way: () => [[-34, 62, 1.5], [-27, 40, 1.5], [-19, 25, 1.5], [-11, 15.5, 1.6], [-5, 12, 1.5]], footpath: 0.6,
  scatter: [
    { plants: ['pine_a', 'pine_b', 'pine_c', 'pine_d', 'fir_a'], share: [1, 1, 0.8, 1.4, 0.5], spacing: 4.9, to: 150, house: 5, path: 2.4, scale: [0.8, 1.12], lean: 1.6, solid: 0.32, crown: true, slope: 1, density: (x, z, p) => 0.9 * closed(x, z, p) * (1 - p.view) * (0.8 + 0.5 * noise(x / 17, z / 17)) },
    { plants: ['fir_b', 'fir_c', 'fir_d', 'sapling_a', 'sapling_b'], share: [0.5, 0.8, 1, 1.2, 1], spacing: 5.5, to: 110, house: 5, path: 1.8, scale: [0.7, 1.15], solid: 0.5, crown: true, density: (x, z, p) => 0.42 * smooth(0.15, 0.7, closed(x, z, p)) * (1 - p.view) * smooth(-0.15, 0.3, noise(x / 13 + 9, z / 13)) * 2 },
    { plants: ['pine_a', 'pine_b', 'pine_c', 'fir_a', 'fir_b'], spacing: 8, from: 150, to: 600, scale: [0.8, 1.15], crown: true, slope: 1.3, density: () => 0.88 },
    { plants: ['sapling_c', 'sapling_d', 'sapling_b'], spacing: 3.2, to: 95, house: 2.2, path: 0.8, scale: [0.6, 1.15], density: (x, z, p) => 0.3 * smooth(-0.1, 0.35, noise(x / 9 + 2, z / 9)) * (1 - 0.9 * p.view) },
    { plants: ['deadwood_log_a', 'deadwood_log_b'], spacing: 8.5, to: 60, house: 4.5, path: 1.6, scale: [0.8, 1.2], sink: 0.05, solid: 0.5, density: (x, z, p) => 0.24 * smooth(0.1, 0.5, closed(x, z, p) + 0.2) * (1 - 0.6 * p.view) },
    { plants: ['stump_a', 'stump_b'], spacing: 9, to: 60, house: 3.5, path: 1, scale: [0.8, 1.25], sink: 0.03, solid: 0.35, density: () => 0.2 },
    { plants: ['cliff_a'], spacing: 38, from: 26, to: 150, house: 14, path: 6, scale: [0.35, 0.7], lean: 5, sink: 1.8, solid: 3.5, density: (x, z, p) => 0.2 * closed(x, z, p) * (1 - p.view) },
    { plants: ['boulder_a', 'boulder_b', 'boulder_c', 'boulder_d'], spacing: 9.5, to: 90, house: 3.6, path: 1.2, scale: [0.4, 1.1], lean: 10, sink: 0.22, solid: 0.7, density: (x, z, p) => (0.12 + 0.3 * smooth(0.1, 0.4, noise(x / 24 + 6, z / 24))) * (1 - 0.7 * p.view) },
    { plants: ['fern_a', 'fern_b', 'fern_c'], share: [1, 1, 0.8], spacing: 0.95, to: 46, house: 0.7, path: 0.35, scale: [0.5, 1.0], lean: 6, cover: true, size: (x, z) => 0.55 + 0.6 * smooth(-0.1, 0.3, noise(x / 6.5, z / 6.5)), density: (x, z, p) => smooth(0.0, 0.26, noise(x / 6.5, z / 6.5) + 0.2 * closed(x, z, p) - 0.1 + 0.3 * noise(x / 2, z / 2)) * 0.85 },
    { plants: ['shrub_berry_a', 'shrub_berry_b'], spacing: 1.7, to: 85, house: 0.9, path: 0.5, scale: [0.6, 1.15], density: (x, z, p) => 0.55 * smooth(0.1, 0.35, noise(x / 8 - 5, z / 8 + 3)) * (1 - 0.6 * p.view) },
    { plants: ['grass_green_a', 'grass_green_b', 'grass_green_c'], share: [1, 1.4, 0.7], spacing: 0.42, to: 42, house: 0.25, path: 0.05, scale: [0.55, 1.05], lean: 5, cover: true, shadow: false, size: (x, z) => 0.5 + 0.55 * green(x, z), density: (x, z, p) => clamp(green(x, z) * (1 - 0.6 * closed(x, z, p)) * 1.05 + 0.035) },
    { plants: ['pine_litter', 'pine_litter_b', 'moss_clump', 'moss_clump_b'], share: [1, 1, 0.16, 0.16], spacing: 1.05, to: 34, house: 0.1, path: 0.5, scale: [0.5, 1.5], cover: true, shadow: false, density: (x, z, p) => 0.3 * (1 - green(x, z)) * (0.35 + 0.65 * closed(x, z, p)) },
    { plants: ['flowers_daisy', 'flowers_yellow'], spacing: 1.1, to: 32, house: 0.6, path: 0.2, scale: [0.6, 1], cover: true, shadow: false, density: (x, z) => 0.3 * green(x, z) * smooth(0.05, 0.3, noise(x / 5, z / 5 + 7)) },
  ],
  ground: s => s === 'winter' ? SNOWY.clone() : groundColor(['ground_forest', 3], ['ground_moss', 1], ['ground_grass', 1.5]),
  horizon: s => s === 'winter' ? new THREE.Color(0.55, 0.58, 0.62) : new THREE.Color(0.35, 0.42, 0.32),
  sunAzimuth: h => ({ morning: 133, noon: 165, golden: 228, dusk: 244, night: 150 })[h],
};
