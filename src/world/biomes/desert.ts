// High desert: red-brown sand and rock, mesas on the horizon, boulders, juniper and sage, a dry wash.
import * as THREE from 'three';
import { clamp, fbm, noise, smooth } from '../noise';
import type { BiomeDef } from './types';
import { groundColor } from './util';
export const desert: BiomeDef = {
  id: 'desert', snowDepth: 0.05, snowPatchy: 0.8, blend: 30,
  height(x, z) { const r = Math.hypot(x, z); const flat = fbm(x / 140, z / 140, 4) * 5 * smooth(15, 120, r) + fbm(x / 21, z / 21, 3) * 0.5; const m = fbm(x / 2100 + 3.1, z / 2100 + 8.2, 5); const mesa = smooth(0.12, 0.17, m) * 170 + smooth(0.02, 0.12, m) * 60 + smooth(0.3, 0.33, m) * 90; return flat + mesa * smooth(1300, 2200, r); },
  layers: ['ground_desert', 'ground_rock', 'ground_gravel', 'ground_mud'], look: [{ tint: [0.86, 0.72, 0.62] }, { tint: [1.35, 0.92, 0.7] }, { tint: [1.25, 0.95, 0.75] }, { tint: [1.8, 1.4, 1.15] }],
  splat: /* glsl */`float way = smoothstep(.2, -.2, s.path + (s.fine.y - .5) * .6); w[0] = 1.; w[1] = smoothstep(.12, .3, s.slope + (s.fine.x - .5) * .1) * 2.; w[2] = smoothstep(.55, .75, s.mid.y * .5 + s.fine.x * .5) * .9 + way * .8; w[3] = way * .5;`,
  paintNear(_x, _z, out, at) { out[3] = at.path < 0.4 ? 0.6 : 0.1; },
  way: () => [[-52, 52, 1.5], [-33, 34, 1.5], [-18, 20, 1.5], [-6, 12.5, 1.6]], footpath: 0.6,
  scatter: [{ plants: ['juniper_a', 'joshua_a', 'saguaro_a'], spacing: 16, from: 14, to: 400, house: 7, path: 2, density: (x, z, p) => clamp(0.4 + noise(x / 60, z / 60)) * (1 - p.view) }],
  ground: s => { const c = groundColor(['ground_desert', 3, [0.86, 0.72, 0.62]], ['ground_gravel', 1, [1.25, 0.95, 0.75]]); return s === 'winter' ? c.lerp(new THREE.Color(0.78, 0.8, 0.85), 0.35) : c; },
  horizon: () => new THREE.Color(1, 0.96, 0.92),
  sunAzimuth: h => ({ morning: 112, noon: 170, golden: 246, dusk: 258, night: 150 })[h],
};
