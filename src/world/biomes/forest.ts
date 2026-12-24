// Thick pine forest: a small clearing on a hillside bench, tall trunks close behind the house, the land falling away in front to wooded ridges.
import * as THREE from 'three';
import { clamp, fbm, noise, ridged, smooth } from '../noise';
import type { BiomeDef } from './types';
import { groundColor, SNOWY } from './util';

/** How far trees stand back, by direction: close behind (north), an opening to the south-south-east and south-west where the low sun comes in. */
export const forest: BiomeDef = {
  id: 'forest', snowDepth: 0.17, blend: 34, canopy: [0.75, 17],
  height(x, z) {
    const r = Math.hypot(x, z); const bench = -z * 0.085 + fbm(x / 150, z / 150, 4) * 9 * smooth(20, 180, r) + fbm(x / 26 + 5, z / 26, 3) * 0.7; const down = -26 * smooth(30, 420, z) + 34 * smooth(-30, -420, z); const far = smooth(500, 2600, r); return bench * (1 - far) + down + far * (ridged(x / 3100 + 4.2, z / 3100 - 1.7, 6) * 620 - 90);
  },
  layers: ['ground_forest', 'ground_moss', 'ground_autumn', 'ground_gravel', 'ground_mud'],
  look: [{}, { tint: [0.85, 0.9, 0.8] }, { tint: [0.6, 0.62, 0.7] }, { tint: [0.72, 0.7, 0.66] }, {}],
  splat: /* glsl */`
    float edge = s.path + (s.fine.y - .5) * .5 + (s.fine.w - .5) * .3; float way = smoothstep(.12, -.25, edge);
    w[0] = 1.; w[1] = smoothstep(.52, .72, s.mid.y * .6 + s.fine.x * .5) * 1.1 * (1. - way); w[2] = smoothstep(.5, .75, s.mid.x * .5 + s.fine.y * .55) * .9; w[3] = way * 3. * smoothstep(.2, .5, s.fine.z + .35); w[4] = way * .7 + smoothstep(.9, .1, edge) * .5 * s.fine.y;`,
  paintNear(_x, _z, out, at) { out[3] = at.path < 0.6 ? 0.75 : 0.15; },
  way: () => [[-34, 62, 1.5], [-27, 40, 1.5], [-19, 25, 1.5], [-11, 15.5, 1.6], [-5, 12, 1.5]], footpath: 0.6,
  scatter: [
    { plants: ['pine_a', 'pine_b', 'pine_c', 'fir_a'], share: [1, 1, 1, 0.5], spacing: 5.2, to: 150, from: 13, house: 7.5, path: 2.6, scale: [0.72, 1.1], lean: 1.5, solid: 0.35, crown: true, slope: 0.9, density: (x, z, p) => { const south = clamp(z / (p.r + 1)); const open = smooth(26 + 14 * south, 13 + 9 * south, p.r + 5 * noise(x / 9, z / 9)); return 0.9 * (1 - open) * (1 - p.view) * (0.75 + 0.6 * noise(x / 17, z / 17)); } },
    { plants: ['fir_a', 'pine_a'], share: [1, 0.6], spacing: 9, from: 150, to: 620, scale: [0.8, 1.15], crown: true, slope: 1.2, density: () => 0.85 },
  ],
  ground: s => s === 'winter' ? SNOWY.clone() : groundColor(['ground_forest', 3], ['ground_moss', 1], ['ground_autumn', 1, [0.6, 0.62, 0.7]]),
  horizon: s => s === 'winter' ? new THREE.Color(0.55, 0.58, 0.62) : new THREE.Color(0.35, 0.42, 0.32),
  sunAzimuth: h => ({ morning: 128, noon: 165, golden: 232, dusk: 244, night: 150 })[h],
};
