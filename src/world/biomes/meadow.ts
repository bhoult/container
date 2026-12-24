// Rolling hills: tall grass and flowers, broad oaks standing apart, blue hills far away.
import * as THREE from 'three';
import { fbm, noise, smooth } from '../noise';
import type { BiomeDef } from './types';
import { groundColor, SNOWY } from './util';
export const meadow: BiomeDef = {
  id: 'meadow', snowDepth: 0.14, blend: 40, canopy: [0.5, 10],
  height(x, z) { const r = Math.hypot(x, z); const roll = fbm(x / 230 + 1.3, z / 230 + 4.1, 3, 0.4) * 22 - z * 0.03; const far = smooth(900, 4200, r); return roll * smooth(12, 160, r) + fbm(x / 1100, z / 1100, 4) * 60 * smooth(200, 1200, r) + far * (120 + 260 * (0.5 + fbm(x / 2300 + 7, z / 2300, 5))); },
  layers: ['ground_grass', 'ground_dry_grass', 'ground_gravel', 'ground_mud', 'ground_forest'],
  splat: /* glsl */`float edge = s.path + (s.fine.y - .5) * .6; float way = smoothstep(.15, -.2, edge); w[0] = 1.; w[1] = smoothstep(.4, .7, s.mid.x * .6 + s.big.y * .5) * 1.2; w[2] = way * 2.5; w[3] = way * .5 + smoothstep(.6, 0., edge) * .3;`,
  paintNear(_x, _z, out, at) { out[3] = at.path < 0.4 ? 0.8 : 0; },
  way: () => [[48, 60, 1.4], [30, 36, 1.4], [17, 22, 1.4], [8, 13.5, 1.5]], footpath: 0.6,
  scatter: [
    { plants: ['oak_a', 'oak_b', 'oak_c', 'fir_a'], share: [1, 1, 1, 0.01], spacing: 34, from: 26, to: 700, house: 16, path: 5, scale: [0.8, 1.2], solid: 0.4, crown: true, density: (x, z, p) => (1 - p.view) * smooth(-0.05, 0.35, noise(x / 160, z / 160)) },
  ],
  ground: s => s === 'winter' ? SNOWY.clone() : groundColor(['ground_grass', 2], ['ground_dry_grass', 1]),
  horizon: s => s === 'winter' ? new THREE.Color(0.9, 0.92, 0.95) : new THREE.Color(0.8, 0.86, 0.8),
  sunAzimuth: h => ({ morning: 118, noon: 165, golden: 240, dusk: 255, night: 150 })[h],
};
