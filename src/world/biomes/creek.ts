// Stub: the water owner replaces this file.
import * as THREE from 'three';
import { fbm, ridged, smooth } from '../noise';
import type { BiomeDef } from './types';
import { groundColor, SNOWY } from './util';
export const creek: BiomeDef = {
  id: 'creek', snowDepth: 0.2,
  height(x, z) { const r = Math.hypot(x, z); return fbm(x / 120, z / 120, 4) * 8 * smooth(15, 120, r) + smooth(500, 2500, r) * ridged(x / 2600, z / 2600, 6) * 900; },
  layers: ['ground_grass', 'ground_pebbles', 'ground_rock', 'ground_moss', 'ground_gravel'],
  splat: `float way = smoothstep(.2, -.2, s.path + (s.fine.y - .5) * .5); w[0] = 1.; w[1] = smoothstep(.5, .7, s.mid.x); w[2] = smoothstep(.15, .35, s.slope) * 2.; w[3] = smoothstep(.5, .7, s.mid.y); w[4] = way * 2.;`,
  way: () => [[-40, 60, 1.4], [-24, 34, 1.4], [-9, 13, 1.5]],
  scatter: [{ plants: ['fir_a', 'pine_a'], spacing: 11, from: 24, to: 500, house: 10, path: 3, crown: true, solid: 0.35, density: (_x, _z, p) => 0.5 * (1 - p.view) }],
  ground: s => s === 'winter' ? SNOWY.clone() : groundColor(['ground_grass', 2], ['ground_pebbles', 1]), horizon: () => new THREE.Color(0.9, 0.95, 1),
  sunAzimuth: h => ({ morning: 118, noon: 165, golden: 240, dusk: 255, night: 150 })[h],
};
