// What the picture costs at each quality level: one table for sky, shadows and the post chain. The speed control (quality.ts) spreads it into its own table.
import * as THREE from 'three';
import type { Quality } from '../state';
export interface LookSettings {
  /** samples of the scene target; the rest of the antialiasing is temporal at every level (compared in motion: 2 samples + temporal beat 4 samples + SMAA) */ msaa: 0 | 2 | 4;
  ao: 'off' | 'half' | 'full'; aoSamples: number; /** levels of the glow pyramid, 0 = none */ bloom: number; /** brighten dark and hold bright areas separately */ local: boolean;
  /** edge of the house's shadow map, and of the land's relative to it */ shadowMap: number; shadowLand: number; /** samples: search for what casts, and filter */ shadowSearch: number; shadowFilter: number;
  /** steps of the light shafts, 0 = none */ shafts: number; /** depth of field may be used */ dof: boolean;
}
export const LOOK: Record<Quality, LookSettings> = {
  low: { msaa: 0, ao: 'off', aoSamples: 0, bloom: 4, local: true, shadowMap: 1536, shadowLand: 0.75, shadowSearch: 0, shadowFilter: 5, shafts: 0, dof: false },
  medium: { msaa: 2, ao: 'half', aoSamples: 8, bloom: 5, local: true, shadowMap: 2048, shadowLand: 0.75, shadowSearch: 6, shadowFilter: 8, shafts: 0, dof: false },
  high: { msaa: 2, ao: 'full', aoSamples: 16, bloom: 6, local: true, shadowMap: 4096, shadowLand: 0.75, shadowSearch: 10, shadowFilter: 12, shafts: 16, dof: true },
  ultra: { msaa: 4, ao: 'full', aoSamples: 32, bloom: 6, local: true, shadowMap: 4096, shadowLand: 1, shadowSearch: 16, shadowFilter: 20, shafts: 24, dof: true },
};

/** For what moves by itself and thinly: rain, snowflakes, flames, sparks, smoke. The antialiasing averages pictures over time and would wipe them away; this makes their pixels
 *  count as new. Call it once on their (transparent) material. It uses the picture's alpha: 1 = still. */
export function moves(m: THREE.Material) {
  const add = m.blending === THREE.AdditiveBlending, pre = m.premultipliedAlpha; if (m.blending !== THREE.CustomBlending) { m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = pre ? THREE.OneFactor : THREE.SrcAlphaFactor; m.blendDst = add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor; }
  m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor; m.blendEquationAlpha = THREE.AddEquation;
}
