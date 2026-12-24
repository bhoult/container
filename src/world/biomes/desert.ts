// High desert: red-brown sand and slickrock ledges, sage and juniper, a dry wash behind the house, sandstone towers on the horizon.
import * as THREE from 'three';
import { siteNoise } from '../ground';
import { clamp, fbm, mix, noise, smooth } from '../noise';
import { Way } from '../plot';
import type { BiomeDef } from './types';
import { groundColor } from './util';

/** The dry stream bed: winds past the back of the house from the north-east to the south-west. */
const wash = new Way([[190, -150, 5], [120, -92, 4.5], [70, -62, 4], [36, -45, 3.6], [6, -38, 3.8], [-24, -41, 4.2], [-48, -30, 4], [-66, -4, 4.4], [-92, 22, 5], [-140, 40, 5.5], [-230, 70, 7]], 2);
/** Low ledges of bedrock, stepped like the mesas; height in metres. */
function ledge(x: number, z: number) {
  const d = Math.hypot(x, z); if (d < 26 || d > 900) return 0; const m = smooth(0.12, 0.42, fbm(x / 95 + 2.7, z / 95 - 4.4, 3) + 0.16 * fbm(x / 23, z / 23, 3)) * smooth(26, 55, d) * smooth(3, 14, wash.dist(x, z, 16)); if (m <= 0) return 0;
  const h = m * (3.2 + 2.4 * noise(x / 120 + 9, z / 120)), s = 0.62, k = h / s, f = k - Math.floor(k); return (Math.floor(k) + smooth(0.62, 0.98, f)) * s + 0.1 * f;
}
type V3 = [number, number, number]; const SAND: V3 = [0.8, 0.78, 0.98], ROCK: V3 = [1.5, 1.0, 0.8], GRIT: V3 = [1.2, 0.92, 0.75], BED: V3 = [1.25, 1.02, 0.88];
export const desert: BiomeDef = {
  id: 'desert', snowDepth: 0.05, snowPatchy: 0.8, blend: 26, crownFrom: 0.15, canopy: [0.3, 4],
  reliefs: ['desert.rlf'], far: true, shade: 'desert_shade.ktx2',
  height(x, z, [r]) { const d = Math.hypot(x, z), near = 1 - smooth(350, 720, d); return r.at(x, z) + near * smooth(12, 80, d) * (fbm(x / 110, z / 110, 4) * 3.2 + fbm(x / 17, z / 17, 2) * 0.4 + ledge(x, z)); },
  carve(x, z, h) {
    if (Math.abs(x) > 260 || Math.abs(z) > 200) return h; const e = wash.dist(x, z, 14); if (e >= 14) return h; const w = e + 1.1 * noise(x / 6, z / 6) + 0.5 * noise(x / 2.3, z / 2.3);
    const cut = smooth(2.6 + 1.6 * noise(x / 19, z / 19), -1.2, w), bed = h * 0.35 - 1.35 + 0.16 * fbm(x / 5, z / 5, 3) + 0.12 * smooth(-0.5, -3.5, w); return mix(h, Math.min(h, bed), cut);
  },
  layers: ['ground_desert', 'ground_rock', 'ground_gravel', 'ground_mud', 'ground_pebbles'], look: [{ tint: SAND }, { tint: ROCK, size: 1.4 }, { tint: GRIT }, { tint: [1.9, 1.5, 1.25] }, { tint: BED }],
  pars: /* glsl */`
    /** Beds of sandstone: colour by height, dipping a little, thin dark and pale bands in thick ones. */
    vec3 strata(vec3 p, float wob){ float y = p.y + wob * 5. + p.x * .004; float a = texture2D(uGNoise, vec2(y / 190., .31)).x, b = texture2D(uGNoise, vec2(y / 31., .77)).y; vec3 c = mix(vec3(.37, .165, .095), vec3(.47, .255, .155), smoothstep(.3, .7, a)); c = mix(c, vec3(.27, .115, .07), smoothstep(.55, .75, b) * .6); return mix(c, vec3(.55, .36, .25), smoothstep(.35, .2, b) * .5); }`,
  splat: /* glsl */`
    float way = smoothstep(.2, -.2, s.path + (s.fine.y - .5) * .6); float wash = s.near.y; float rk = smoothstep(.16, .5, s.rise + (s.fine.x - .5) * .25) + s.near.z * .9 * smoothstep(.35, .6, s.fine.y * .5 + s.mid.x * .5);
    w[0] = 1. - .8 * wash; w[1] = rk * 1.6 * (1. - wash * .7); w[2] = (smoothstep(.5, .7, s.mid.y * .5 + s.fine.x * .5) * .9 + way * .5) * (1. - wash); w[3] = way * .6; w[4] = wash * 1.6 * smoothstep(.35, .7, s.fine.z * .6 + s.mid.w * .4);`,
  tweak: /* glsl */`
    { float r = length(p.xz), far = smoothstep(500., 1100., r) * step(.00001, uGShadeK), steep = smoothstep(.28, .75, s.rise); vec3 st = strata(p, s.mid.x - .5 + (s.fine.y - .5) * .3); vec4 fl = texture2D(uGNoise, vec2((p.x + p.z) / 260., p.y / 900.)), f2 = texture2D(uGNoise, vec2((p.x - p.z) / 90., p.y / 500.));
      vec3 scree = mix(vec3(.40, .215, .135), st, .35), cliff = st * (.62 + .76 * mix(fl.x, f2.y, .45)); float wall = smoothstep(.95, 1.7, s.rise + (fl.y - .5) * .4); vec3 c = mix(scree * (.85 + .3 * s.mid.y), cliff, wall);
      g.albedo = mix(g.albedo, mix(g.albedo, c, steep), far * (1. - g.snow)); float grain = dot(g.albedo, vec3(.33)) / .27; // near ledges: the photographed rock's grain in the beds' colours
      g.albedo = mix(g.albedo, strata(p * vec3(1., 40., 1.), s.fine.x - .5) * clamp(grain, .4, 1.7), smoothstep(.3, .9, s.rise) * .75 * (1. - far) * (1. - s.near.y) * (1. - g.snow));
      // the drive: fine dust pressed pale by wheels, a darker loose crown between them
      { float in_ = smoothstep(.25, -.25, s.path + (s.fine.y - .5) * .5 + (s.tiny.x - .5) * .7), rut = smoothstep(.5, .12, abs(s.path + .72 + (s.fine.x - .5) * .3)); g.albedo = mix(g.albedo, vec3(.50, .335, .225) * (.85 + .3 * s.tiny.y), in_ * (.22 + .5 * rut) * (1. - g.snow)); }
      // sage and grass seen from far: a grey-green bloom over the flats
      float scrub = smoothstep(.4, .75, s.mid.x * .5 + s.fine.y * .35 + s.big.y * .3) * smoothstep(70., 260., s.dist) * (1. - steep) * (1. - s.near.y); g.albedo = mix(g.albedo, vec3(.17, .165, .095), scrub * .42 * (1. - g.snow)); }`,
  distant: [{ from: 95, to: 1500, spacing: 5.2, round: true, height: [0.45, 1.5], color: [0.115, 0.125, 0.07], density: (x, z, _h, s) => s > 0.5 ? 0 : 0.75 * smooth(0.36, 0.62, siteNoise.mid(x, z, 0) * 0.5 + siteNoise.big(x, z, 1) * 0.5) * smooth(0, 3, wash.dist(x, z, 5)) }],
  paintStill(x, z, out) { const e = wash.dist(x, z, 6); out[1] = smooth(1.2, -0.6, e + noise(x / 4, z / 4)); out[2] = clamp(ledge(x, z) * 1.5); },
  paintNear(_x, _z, out, at) { out[3] = at.path < 0.4 ? 0.6 : out[1] * 0.75; },
  way: () => [[-330, 250, 1.5], [-210, 196, 1.5], [-112, 120, 1.5], [-58, 66, 1.5], [-40, 41, 1.5], [-21, 24, 1.5], [-10, 15.5, 1.5], [-4.5, 12.2, 1.5]], footpath: 0.6,
  scatter: [
    { plants: ['juniper_a', 'juniper_b', 'juniper_c'], spacing: 13, from: 12, to: 420, house: 8, path: 2, scale: [0.7, 1.2], solid: 0.7, crown: true, slope: 0.9, density: (x, z, p) => clamp(0.24 + 0.9 * noise(x / 55 + 3, z / 55)) * (1 - p.view) * smooth(1, 3, wash.dist(x, z, 4)) },
    { plants: ['joshua_a', 'joshua_b', 'joshua_c'], spacing: 17, from: 12, to: 320, house: 8, path: 2, scale: [0.8, 1.15], solid: 0.35, crown: true, slope: 0.6, density: (x, z, p) => clamp(0.3 + noise(x / 70 - 8, z / 70 + 2)) * (1 - p.view) * smooth(1, 3, wash.dist(x, z, 4)) },
    { plants: ['cliff_b'], spacing: 24, from: 44, to: 300, scale: [0.3, 0.75], lean: 4, sink: 1.6, solid: 3.5, density: (x, z, p) => 0.5 * smooth(0.9, 2.2, ledge(x, z)) * (1 - p.view) },
    { plants: ['rock_desert_a', 'rock_desert_b', 'rock_desert_c'], spacing: 11, from: 9, to: 260, house: 5, path: 1.5, scale: [0.5, 1.7], lean: 12, sink: 0.12, solid: 0.9, density: (x, z, p) => (0.12 + 0.6 * smooth(0.1, 0.5, ledge(x, z) / 3)) * (1 - p.view) },
    { plants: ['shrub_sage_a', 'shrub_sage_b', 'shrub_creosote', 'shrub_manzanita'], share: [1, 1, 0.45, 0.2], spacing: 2.3, to: 100, house: 1.4, path: 0.7, scale: [0.6, 1.25], slope: 0.6, density: (x, z, p) => 0.55 * smooth(0.36, 0.6, siteNoise.mid(x, z, 0) * 0.55 + siteNoise.fine(x, z, 1) * 0.45) * (1 - 0.7 * p.view) * smooth(0, 2, wash.dist(x, z, 4)) },
    { plants: ['grass_dry_a', 'grass_dry_b', 'grass_dry_c'], share: [1, 1, 0.8], spacing: 1.15, to: 44, house: 0.7, path: 0.3, scale: [0.4, 0.75], cover: true, slope: 0.6, density: (x, z) => 0.42 * smooth(-0.1, 0.35, noise(x / 7, z / 7)) },
    { plants: ['cactus_prickly_a', 'cactus_prickly_b', 'cactus_barrel', 'cactus_barrel_b'], share: [1, 1, 0.3, 0.3], spacing: 5, to: 60, house: 1.8, path: 0.9, scale: [0.7, 1.2], slope: 0.6, density: (x, z, p) => 0.16 * (1 - 0.7 * p.view) * smooth(0, 2, wash.dist(x, z, 4)) },
    { plants: ['rock_desert_d', 'rock_desert_e'], spacing: 1.6, to: 45, house: 0.5, path: 0.2, scale: [0.5, 1.5], lean: 20, cover: true, density: (x, z) => 0.16 + 0.5 * smooth(1, -0.5, wash.dist(x, z, 3)) },
  ],
  ground: s => { const c = groundColor(['ground_desert', 3, SAND], ['ground_gravel', 1, GRIT]); return s === 'winter' ? c.lerp(new THREE.Color(0.78, 0.8, 0.85), 0.35) : c; },
  horizon: () => new THREE.Color(1, 0.97, 0.94),
  sunAzimuth: h => ({ morning: 112, noon: 170, golden: 246, dusk: 258, night: 150 })[h],
};
