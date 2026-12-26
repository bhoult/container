// A clear river in the Arkansas Ozarks: it swings round the house in a wide bend, a pale gravel bar on the near side, on the far side a painted bluff of limestone with cedars on its ledges.
// The river's course is a line (the same points as in assets-src/world/terra, which cuts the valley); bar, pool, banks and bluff follow from the distance to it. The bluff is a wall mesh of its own, made here.
import * as THREE from 'three';
import { settings } from '../../engine/quality';
import { drift, grown, worn } from '../bench';
import { siteNoise } from '../ground';
import { clamp, fbm, mix, noise, pace, smooth } from '../noise';
import { Way } from '../plot';
import type { Place } from '../scatter';
import { veg } from '../veg-material';
import { Around, Grab, Mirror, MIRROR_GLSL, openWater, waterMesh } from '../water-surface';
import { bedding, face, onLedges, type Face, type Post } from './bluff';
import type { BiomeDef, BuildEnv } from './types';
import type { Conditions } from '../../state';
import { groundColor } from './util';

/** Height of the water, metres: the pad is at 0. */ const L = -3.4;
const STEP = 1.5, D = Math.PI / 180, N = siteNoise;
/** x, z, half width of the water */
const COURSE: [number, number, number][] = [[1150, -2000, 13], [1200, -1500, 13], [900, -1150, 13], [560, -1000, 13], [380, -760, 13], [420, -520, 13], [300, -330, 13], [160, -215, 13], [60, -158, 13], [-30, -128, 13], [-78, -88, 14], [-104, -36, 15], [-98, 14, 15], [-66, 50, 14], [-14, 62, 13.5], [40, 58, 13], [92, 66, 12.5], [138, 98, 12], [176, 160, 13], [184, 250, 13], [160, 370, 13], [260, 520, 13], [480, 620, 13], [640, 840, 13], [560, 1150, 13], [760, 1500, 13], [1200, 1700, 13]];

/** `mirrored`: turned east to west, for homes whose best view looks north-east (side.ts). */
export async function buffalo(mirrored = false): Promise<BiomeDef> {
  const fl = mirrored ? -1 : 1; const river = new Way(COURSE.map(([x, z, w]) => [x * fl, z, w]), STEP);
  /** Bearing from the house, degrees, as if not mirrored: -90 is where the bluff is highest. */
  const bearing = (x: number, z: number) => Math.atan2(x * fl, -z) / D;
  /** Height of the bluff over the water in that direction; 0 where the bank is low. */
  const bluff = (x: number, z: number) => { let b = bearing(x, z); if (b > 90) b -= 360; const k = smooth(-137, -112, b) * smooth(54, 14, b) * (1 - 0.22 * smooth(-40, 10, b)); return k <= 0.02 ? 0 : k * (37 + 5 * noise(b / 13, 3) + 2.5 * noise(b / 4.3, 8)); };
  const wob = (x: number, z: number) => 1.5 * noise(x * fl / 17, z / 17) + 0.5 * noise(x * fl / 5, z / 5);
  const q = [0, 0, 0];
  /** Metres from the water's edge (negative in the river, at most `far`) and, in `side`, 1 on the house's side of the middle line. */
  let side = 1, across = 0; const shore = (x: number, z: number, far = 140) => { const e = river.dist(x, z, far, q); if (e >= far) { side = 1; across = 0; return far; } side = q[0] * fl > 0 ? 1 : -1; const s = side > 0 ? e + wob(x, z) : e + 0.4 * wob(x, z); across = side > 0 ? -s : 2 * q[2] + s; return s; };
  /** Width of the open gravel on the inner side: a wide bar where the bend is, a narrow beach before the house. */
  const barWidth = (x: number, z: number) => 12 + 18 * smooth(-16, -52, x * fl) * smooth(-62, -14, z);
  /** 1 on the ground of the homes (all of them together), 0 from 13 m round it. */ const lawn = (x: number, z: number) => { const u = x * fl; return 1 - smooth(4, 13, Math.hypot(Math.max(-14 - u, u - 17, 0), Math.max(-11 - z, z - 14.5, 0))); };
  const bed = (hw2: number) => L - 0.1 - 2.3 * smooth(-0.5, hw2 * 0.72, across) * smooth(hw2 + 0.4, hw2 - 3, across);
  function carve(x: number, z: number, h: number) {
    const s = shore(x, z); if (s >= 140) return h; const hw2 = 2 * q[2];
    if (side > 0) { // house side: water, gravel, a grassy bank up to the terrace
      const u = x * fl, dip = 1.5 * smooth(17, 29, z) * smooth(-40, -26, u) * smooth(26, 10, u); const a = barWidth(x, z), up = Math.max(smooth(a - 1, a + 11, s), lawn(x, z)); const bar = L + 0.02 + 0.045 * s + 0.35 * smooth(0, 4, s) + 0.10 * noise(x / 4, z / 4) + 0.25 * smooth(0.1, 0.4, noise(x / 23, z / 11)) * smooth(2, 6, s);
      return s < 0 ? bed(hw2) : mix(bar, h - dip, up);
    }
    if (s < 0) return bed(hw2); const B = bluff(x, z); const foot = L + 0.25 + 0.5 * smooth(0, 2, s);
    const low = mix(foot + 2.4 * smooth(1, 10, s), h, smooth(12, 60, s)); if (B < 1) return low;
    const top = L + B + 0.24 * (s - 5) + 1.4 * noise(x / 21, z / 21) * smooth(8, 16, s); return mix(low, s < 7.2 ? foot : Math.max(mix(foot, top, smooth(7.2, 9, s)), low), smooth(1, 4, B)) * smooth(140, 60, s) + h * smooth(60, 140, s);
  }

  // distance from the water for the shaders: 1024 points over 384 m
  const SN = 640, SW = 384, sd = new Uint16Array(SN * SN * 2), H = THREE.DataUtils.toHalfFloat, pc = pace(); for (let j = 0; j < SN; j++) { for (let i = 0; i < SN; i++) { const x = ((i + 0.5) / SN - 0.5) * SW, z = ((j + 0.5) / SN - 0.5) * SW, s = shore(x, z, 40); sd[(j * SN + i) * 2] = H(s); sd[(j * SN + i) * 2 + 1] = H(side); } if (pc.late()) await pc.rest(); }
  const tShore = new THREE.DataTexture(sd, SN, SN, THREE.RGFormat, THREE.HalfFloatType); tShore.magFilter = tShore.minFilter = THREE.LinearFilter; tShore.needsUpdate = true;
  const SG = /* glsl */`uniform sampler2D tShore;
/** metres from the water's edge, negative in the river; out of the map a value from the height */ float shoreAt(vec3 p){ vec2 q = p.xz / ${SW}. + .5; vec2 e = smoothstep(vec2(0.), vec2(.03), q) * smoothstep(vec2(0.), vec2(.03), 1. - q); return mix((p.y - ${L.toFixed(2)}) * 7., textureLod(tShore, clamp(q, 0., 1.), 0.).r, e.x * e.y); }
/** 1 on bare gravel */ float barAt(vec3 p, float soft){ float y = p.y - ${L.toFixed(2)}; return smoothstep(1.75, .95, y + soft) * step(shoreAt(p), 38.); }`;

  /** Bare gravel, 0..1, for the plants. */
  const gravel = (h: number, s: number) => s < 38 ? smooth(1.75, 0.95, h - L) : 0;
  const s0 = (x: number, z: number, p: Place) => p.r < 400 ? shore(x, z, 40) : 40;
  /** Distance of the river from the house by bearing, one value a degree; the meadow lies this side of it. */
  const reach = new Float32Array(360).fill(1e9); for (let i = 0; i < river.n; i++) { const x = river.s[i * 3], z = river.s[i * 3 + 1], r = Math.hypot(x, z); if (r < 420) for (let k = -1; k < 2; k++) { const b = (Math.round(bearing(x, z)) + k + 720) % 360; reach[b] = Math.min(reach[b], r); } }
  /** 1 in the open meadow between the house and the bluff. */ const meadow = (x: number, z: number, r: number) => { const b = bearing(x, z); return smooth(-95, -80, b) * smooth(60, 46, b) * (r < reach[(Math.round(b) + 720) % 360] ? 1 : 0); };
  /** The line from the air to the house stays free for the picture in the gallery. */
  const clear = (x: number, z: number) => { const t = clamp(((x + 22) * 26 + (26 - z) * 46) / (26 * 26 + 46 * 46), 0, 0.7); return smooth(7, 12, Math.hypot(x + 22 - 26 * t, z - 26 + 46 * t)); };
  /** How closed the wood is on the house's side: a grove on the terrace to the east and along the drive, single trees before the bluff; open towards the river. */
  const trees = (x: number, z: number, p: Place) => { const b = bearing(x, z); const grove = Math.max(smooth(44, 62, b) * smooth(152, 128, b), 0.2 * smooth(-62, -40, b) * smooth(62, 40, b) * smooth(40, 54, p.r)); return grove * clear(x, z) * smooth(9, 15, p.house + 5 * noise(x / 13, z / 13)) * (0.75 + 0.6 * noise(x / 21, z / 21)); };
  const def: BiomeDef = {
    id: 'buffalo', snowDepth: 0.05, snowPatchy: 0.55, blend: 22, canopy: [0.55, 19], crownFrom: 0.42,
    reliefs: [mirrored ? 'buffalo_m.rlf' : 'buffalo.rlf'], far: true, shade: mirrored ? 'buffalo_m_shade.ktx2' : 'buffalo_shade.ktx2',
    height(x, z, [r]) { const d = Math.hypot(x, z), near = 1 - smooth(300, 700, d); return r.at(x, z) + near * smooth(20, 60, d) * (fbm(x / 41 + 5, z / 41, 3) * 0.7 + 0.12 * noise(x / 5, z / 5)); },
    carve,
    layers: ['ground_grass', 'ground_pebbles', 'ground_gravel', 'ground_autumn', 'ground_rock'],
    look: [{ tint: [1.0, 1.04, 0.86] }, { tint: [1.5, 1.42, 1.26], size: 0.8 }, { tint: [1.45, 1.35, 1.16] }, { tint: [0.8, 0.72, 0.62] }, { tint: [1.1, 1.06, 0.98] }],
    uniforms: { tShore: { value: tShore } }, snowCut: `${SG}\nfloat snowCut(vec2 xz){ return smoothstep(-.3, .6, shoreAt(vec3(xz.x, 0., xz.y))); }`,
    splat: /* glsl */`
      float edge = s.path + (s.fine.y - .5) * .5 + (s.tiny.x - .5) * .9, way = smoothstep(.16, -.16, edge); float bar = barAt(s.p, (s.fine.y - .5) * .9 + (s.mid.x - .5) * .8 + (s.tiny.x - .5) * .25), open = smoothstep(.4, .8, s.wide.w + (s.fine.y - .5) * .3);
      w[0] = 1.3 * open * (1. - bar); w[3] = (1.2 - .95 * open) * (1. - bar); w[1] = bar * (.9 + smoothstep(.35, .65, s.fine.z) * 1.6); w[2] = bar * (.7 + smoothstep(.4, .7, s.mid.w * .6 + s.fine.x * .4) * 2.2);
      w[0] += bar * .3 * smoothstep(.72, .84, s.fine.w * .6 + s.tiny.y * .4) * smoothstep(.7, 1.3, s.p.y - (${L.toFixed(2)})); for (int i = 0; i < 5; i++) w[i] *= 1. - way; w[2] += way * 3.; w[4] = smoothstep(.26, .42, s.slope + (s.fine.x - .5) * .14) * 3. * smoothstep(300., 120., length(s.p.xz));`,
    pars: /* glsl */`
      void hills(inout Ground g, Site s, float k){
        if (k <= 0.) return; float sn = uSnow; vec3 dark = mix(vec3(.030, .046, .018), vec3(.105, .088, .076), sn); gWoods(g, s, k * .999, dark); if (sn <= 0.) return;
        vec2 c = s.p.xz + vec2(.8, .6) * s.p.y; float h = texture2D(uGNoise, c / 97.).x * .4 + texture2D(uGNoise, c / 34. + .3).y * .6, lie = texture2D(uGNoise, c / 23.).z; vec3 bare = mix(vec3(.088, .074, .064), vec3(.165, .142, .125), h) * (.75 + .5 * s.big.y); bare = mix(bare, vec3(.030, .040, .020), smoothstep(.66, .74, texture2D(uGNoise, c / 61. + .6).w)); bare = mix(bare, vec3(.52, .55, .60), .30 * smoothstep(.45, .75, lie) * smoothstep(.75, .2, s.rise));
        g.albedo = mix(g.albedo, bare, k * sn); }`,
    tweak: /* glsl */`{ float sh = shoreAt(s.p) + sin(uTime * .8 + s.p.x * .7) * .04 + (s.fine.x - .5) * .3, over = s.p.y - (${L.toFixed(2)}); float wb = smoothstep(.7, .05, sh) * step(over, .5), un = smoothstep(.03, -.03, over) * step(sh, 4.);
      g.albedo *= mix(1., .5, wb * (1. - g.snow)); g.albedo = mix(g.albedo, g.albedo * vec3(.95, 1., .72), un); g.rough = mix(g.rough, .3, wb * (1. - g.snow)); { float l = dot(g.albedo, vec3(.3, .6, .1)); g.albedo = mix(g.albedo, l * vec3(1.45, 1.15, .72), uSnow * .85 * smoothstep(.0, .025, g.albedo.g - g.albedo.r) * (1. - g.snow)); } /* the grass is straw in winter */ g.puddle *= 1. - max(wb, un); g.snow *= 1. - un; hills(g, s, smoothstep(360., 560., length(p.xz)) * smoothstep(4., 14., over) ); }`,
    distant: [
      { from: 460, to: 5200, spacing: 14, round: true, height: [13, 22], color: [0.036, 0.055, 0.020], density: (x, z, h, slope) => h < L + 4 ? 0 : slope > 1.1 ? 0.4 : 0.92 },
      { from: 460, to: 3600, spacing: 34, height: [12, 21], color: [0.022, 0.034, 0.017], density: (x, z, h) => h < L + 4 ? 0 : smooth(-0.15, 0.3, noise(x / 420, z / 420)) * 0.8 },
    ],
    paintNear(x, z, out, at) { out[1] = worn(x, z, at.house); out[3] = at.path < 0.6 ? 0.7 : 0.1; },
    way: () => ([[620, -210, 1.4], [420, -120, 1.4], [270, -40, 1.4], [170, -8, 1.4], [108, 4, 1.4], [70, 13, 1.4], [44, 18, 1.4], [26, 18.5, 1.5], [14, 15, 1.5], [6, 12, 1.5]] as [number, number, number][]).map(([x, z, w]) => [x * fl, z, w]), footpath: 0.6,
    scatter: [
      { plants: ['hardwood_a', 'hardwood_b', 'hardwood_c'], share: [1, 1.1, 0.9], spacing: 6.6, to: 150, house: 8, path: 2.8, scale: [0.82, 1.12], lean: 2, solid: 0.3, crown: true, slope: 1, density: (x, z, p) => { const s = s0(x, z, p); if (s < 2) return 0; if (side < 0) return s < 3 ? 0 : bluff(x, z) > 3 ? 0.85 * smooth(10, 15, s) : 0.9 * smooth(3, 9, s); return 0.95 * trees(x, z, p) * smooth(16, 26, s) * (1 - p.view); } },
      { plants: ['hardwood_a', 'hardwood_b', 'hardwood_c', 'redcedar_a'], share: [1, 1, 0.8, 0.14], spacing: 8.2, from: 150, to: 520, scale: [0.82, 1.12], crown: true, slope: 1.3, density: (x, z, p) => { const s = shore(x, z, 40); return s < 5 || (side < 0 && bluff(x, z) > 3 && s < 11) ? 0 : p.h < L + 1.5 ? 0 : 0.9 * (1 - 0.95 * meadow(x, z, p.r)); } },
      // sycamores and willows of the bank: low, light green, leaning to the water
      { plants: ['dogwood_a', 'hardwood_c'], share: [1, 0.5], spacing: 5.2, to: 190, house: 7, path: 2, scale: [0.45, 0.85], lean: 9, solid: 0.1, crown: true, density: (x, z, p) => { const s = shore(x, z, 40); if (s < 1.5 || s > 39) return 0; if (side < 0) return bluff(x, z) > 3 ? (s < 3.4 ? 0.5 * smooth(0.05, 0.3, noise(x / 17, z / 17 + 5)) : 0.4 * smooth(10, 12, s)) : 0.75 * smooth(1.5, 4, s); return 0.5 * trees(x, z, p) * smooth(12, 18, s) * (1 - p.view); } },
      { plants: ['redcedar_a', 'redcedar_b'], share: [1, 1.3], spacing: 4.6, to: 210, house: 7, path: 2, scale: [0.45, 1], lean: 4, solid: 0.35, slope: 1.5, density: (x, z, p) => { const s = shore(x, z, 40); if (side < 0 && bluff(x, z) > 3) return s < 10 ? 0 : 0.75 * smooth(24, 12, s); return s < 6 ? 0 : (0.10 * trees(x, z, p) + (side < 0 ? 0.08 : 0)) * (1 - p.view); } },
      { plants: ['boulder_a', 'boulder_b', 'boulder_c'], spacing: 3.1, to: 210, house: 8, path: 2, scale: [0.4, 1.7], lean: 18, sink: 0.25, solid: 0.7, slope: 9, density: (x, z, p) => { const s = shore(x, z, 40); if (side < 0) return s > -2.5 && s < 4 && bluff(x, z) > 2 ? 0.7 : s < 4 && s > 0 ? 0.1 : 0; return s < -3 || s > 30 ? 0 : 0.012; } },
      { plants: ['river_stone_c'], spacing: 0.62, to: 70, house: 6, scale: [0.9, 2.8], lean: 14, sink: 0.05, cover: true, density: (x, z, p) => { const s = s0(x, z, p); if (side < 0 || s < -1.5) return 0; return gravel(p.h, s) * (0.08 + 0.4 * smooth(3.5, 0.5, Math.abs(s - 0.6)) + 0.3 * smooth(0.1, 0.35, noise(x / 6, z / 6))); } },
      { plants: ['boulder_c'], spacing: 1.3, to: 90, house: 6, scale: [0.14, 0.5], lean: 14, sink: 0.05, cover: true, density: (x, z, p) => { const s = s0(x, z, p); if (side < 0 || s < -1.5) return 0; return gravel(p.h, s) * (0.08 + 0.4 * smooth(3.5, 0.5, Math.abs(s - 0.6)) + 0.3 * smooth(0.1, 0.35, noise(x / 6, z / 6))); } },
      { plants: ['deadwood_log_b', 'deadwood_branch'], share: [1, 1.2], spacing: 7, to: 90, house: 8, path: 2, scale: [0.8, 1.4], sink: 0.05, solid: 0.4, density: (x, z, p) => { const s = s0(x, z, p); return side < 0 || s < 1 ? 0 : 0.2 * gravel(p.h, s) + 0.14 * trees(x, z, p); } },
      { plants: ['shrub_ozark_a', 'shrub_ozark_b'], spacing: 1.7, to: 90, house: 1.5, path: 0.6, scale: [0.7, 1.35], density: (x, z, p) => { const s = s0(x, z, p); return s < 6 && side > 0 ? 0 : (1 - gravel(p.h, s)) * (1 - 0.75 * p.view) * (0.55 * smooth(0.1, 0.34, noise(x / 8 - 5, z / 8 + 3)) + 0.4 * smooth(1.6, 0.6, Math.abs(p.h - L - 2.2)) * (z > 15 && Math.abs(x) < 26 ? 0.1 : 1)); } },
      { plants: ['reeds_a', 'grass_tall_a', 'grass_tall_b'], share: [0.5, 1, 0.5], spacing: 0.8, to: 90, house: 3, path: 0.6, scale: [0.5, 0.95], lean: 6, cover: true, shadow: false, density: (x, z, p) => { const s = s0(x, z, p); return side < 0 || s < 2 ? 0 : (0.45 * smooth(0.9, 0.3, Math.abs(p.h - L - 1.7)) * smooth(-0.1, 0.25, noise(x / 7, z / 7)) + 0.3 * drift(x, z, 20) * grown(x, z, p.house, p.path) * (1 - gravel(p.h, s))) * (1 - 0.8 * p.view); } },
      { plants: ['fern_a', 'fern_b', 'fern_c'], spacing: 1, to: 46, house: 1.2, path: 0.4, scale: [0.5, 1], lean: 6, cover: true, density: (x, z, p) => 0.8 * smooth(0.05, 0.3, noise(x / 6.5, z / 6.5) + 0.35 * trees(x, z, p) - 0.2) * (1 - gravel(p.h, s0(x, z, p))) },
      { plants: ['grass_ozark_a', 'grass_ozark_b', 'grass_ozark_c'], share: [1, 1.4, 0.9], spacing: 0.42, to: 46, house: 0.25, path: 0.05, scale: [0.55, 1.1], lean: 5, cover: true, shadow: false, size: (x, z, p) => 0.5 + 0.5 * grown(x, z, p.house, p.path), density: (x, z, p) => (1 - gravel(p.h, s0(x, z, p))) * (0.8 + 0.3 * N.fine(x, z, 0)) * (1 - 0.8 * trees(x, z, p)) * (1 - 0.7 * worn(x, z, p.house)) },
      { plants: ['flowers_yellow', 'flowers_daisy'], spacing: 0.8, to: 42, house: 0.9, path: 0.2, scale: [0.7, 1.2], cover: true, shadow: false, density: (x, z, p) => (1 - gravel(p.h, s0(x, z, p))) * (0.05 + 0.5 * drift(x, z, 0)) * grown(x, z, p.house, p.path) * (1 - trees(x, z, p)) },
      { plants: ['leaf_litter'], spacing: 1.1, to: 34, house: 0.3, path: 0.4, scale: [0.7, 1.25], cover: true, shadow: false, density: (x, z, p) => (0.08 + 0.7 * trees(x, z, p)) * (1 - gravel(p.h, s0(x, z, p))) },
    ],
    ground: s => s === 'winter' ? new THREE.Color(0.4, 0.38, 0.37) : groundColor(['ground_grass', 1.6, [1, 1.04, 0.86]], ['ground_pebbles', 0.8], ['ground_autumn', 0.5]),
    horizon: s => s === 'winter' ? new THREE.Color(0.5, 0.48, 0.47) : new THREE.Color(0.46, 0.5, 0.4),
    sunAzimuth: h => (mirrored ? { morning: 152, noon: 188, golden: 248, dusk: 254, night: 196 } : { morning: 114, noon: 174, golden: 212, dusk: 230, night: 164 })[h], build, // along the face of the bluff, so that its beds stand out
  };
  const waterAt = (x: number, z: number) => shore(x, z, 40) < -0.1 ? L : -Infinity;

  /** The water: a flat strip along the course, a little wider than the river; the ground cuts its edge. */
  function sheet() {
    const s = river.s, pos: number[] = [], nor: number[] = [], idx: number[] = [], K = 8; const step = (i: number) => Math.hypot(s[i * 3], s[i * 3 + 1]) < 420 ? 2 : 6; let rows = 0;
    for (let i = 1; i < river.n - 1; i += step(i)) { const tx = s[i * 3 + 3] - s[i * 3 - 3], tz = s[i * 3 + 4] - s[i * 3 - 2], l = Math.hypot(tx, tz) || 1; for (let k = 0; k <= K; k++) { const o = (k / K * 2 - 1) * (s[i * 3 + 2] + 3); pos.push(s[i * 3] - tz / l * o, L, s[i * 3 + 1] + tx / l * o); nor.push(0, 1, 0); } if (rows++) for (let k = 0; k < K; k++) { const a = (rows - 2) * (K + 1) + k, b = a + K + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); g.computeBoundingSphere(); return g;
  }
  /** The bluff: beds of different hardness, buttresses and hollows, joints; deeply undercut a few metres above the river. */
  function posts() {
    const s = river.s, P: Post[] = []; let run = 0, px = 0, pz = 0;
    for (let i = 1; i < river.n - 1; i++) for (const f of [0, 0.5]) { const j = i * 3, x = mix(s[j], s[j + 3], f), z = mix(s[j + 1], s[j + 4], f); if (Math.hypot(x, z) > 330) continue; const tx = s[j + 3] - s[j - 3], tz = s[j + 4] - s[j - 2], l = Math.hypot(tx, tz) || 1; const nx = tz / l * fl, nz = -tx / l * fl; /* towards the house */ const o = s[j + 2] + 2.6; const wx = x - nx * o, wz = z - nz * o; const B = bluff(wx - nx * 4, wz - nz * 4); if (B < 1.5) continue; if (P.length) run += Math.hypot(wx - px, wz - pz); px = wx; pz = wz; P.push({ x: wx, z: wz, nx, nz, s: run, y: L, h: B + 0.2 + 1.3 * noise(run / 7, 5) - 0.9 * smooth(0.12, 0.3, noise(run / 2.6, 9)) }); }
    return P;
  }
  const bed0 = bedding(41, 60, 1);
  const rock: Face = { rows: 92, back: [[5.6, 0.1], [10.5, -1.2]], size: 1, streaks: 1, dry: 1, moss: 0, out(s, y, B) {
    let d = bed0(s, y + 0.9 * noise(s / 47, 2.2) + 0.25 * noise(s / 9, y / 9)); d += 2.6 * fbm(s / 34, y / 90, 3) + 0.9 * noise(s / 8.5, y / 22) + 0.28 * noise(s / 2.6, y / 3.4); const joint = Math.abs(noise(s / 11 + 0.25 * noise(y / 9, 4), y / 140)); d -= 1.3 * smooth(0.07, 0, joint); const joint2 = Math.abs(noise(s / 4.3 + 9, y / 60)); d -= 0.35 * smooth(0.06, 0, joint2);
    const cave = smooth(0, 0.25, noise(s / 30, 6)); d -= (1.1 + 1.6 * cave) * smooth(3.2, 5.2, y) * smooth(11, 6.4, y); d += 0.8 * smooth(3.4, 2.2, y); // the pale foot that floods polish, and the hollow above it
    return d - 2.4 * smooth(B - 4, B + 1, y) - 0.02 * y; } };
  async function build(e: BuildEnv) {
    const { ctx, group, scatter } = e, r = ctx.renderer; const grab = new Grab(() => settings(ctx).mirror > 0), around = new Around(256); around.at(new THREE.Vector3(-8 * fl, L + 1.5, 62));
    const P = posts(), wall = await face(P, rock), cedars = onLedges(P, wall.geo, 0.10); group.add(wall.mesh); if (cedars.length) scatter.fixed.push({ plant: 'redcedar_b', matrices: new Float32Array(cedars), solid: 0.3 });
    const season = { value: 0 }; group.traverse(o => { const t = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; if (t?.name !== 'treeline' || t.userData.ozark) return; t.userData.ozark = 1; const f = t.onBeforeCompile; t.onBeforeCompile = (sh, rr) => { f.call(t, sh, rr); sh.uniforms.uSnow = season; sh.fragmentShader = sh.fragmentShader.replace('mix(.7, .35, step(.9, vTree.w))', 'mix(.16, .05, step(.9, vTree.w))'); }; t.needsUpdate = true; });
    const cam = new THREE.Vector3(); // as at the lake: the house is drawn twice only for a viewer out on the river
    const mirror = new Mirror(L, () => settings(ctx).mirror, () => { const h: THREE.Object3D[] = [water, scatter.near.group]; ctx.camera.getWorldPosition(cam); const home = ctx.home()?.group; if (home && waterAt(cam.x, cam.z) === -Infinity && shore(cam.x, cam.z, 40) > 6) h.push(home); for (const o of ctx.scene.children) if (o.name === 'weather') h.push(o); return h; });
    const mat = openWater({ key: 'buffalo', grab, around, absorb: new THREE.Vector3(0.5, 0.12, 0.25), scatter: new THREE.Vector3(0.012, 0.042, 0.023), uniforms: { tShore: { value: tShore }, ...mirror.uniforms() }, mirror: MIRROR_GLSL, pars: SG,
      surf: /* glsl */`
        float t = uTime, sd = shoreAt( vec3( p.x, ${(L - 4).toFixed(1)}, p.y ) ), far = length( vViewPosition ); w.depth = max( 0., - sd * .16 ); float calm = smoothstep( 0., -7., sd ); vec2 wd = uWaterWind; float ws = length( wd );
        // a slow pool: long swirls that the current draws, cat's paws where the wind comes down
        float patchy = texture2D( uRipple, p * .0091 - wd * t * .004 ).w * .6 + texture2D( uRipple, p * .021 + vec2( .3, .7 ) - wd * t * .009 ).w * .4; float amp = mix( .008, .042, smoothstep( -.3, 1.4, patchy ) ) * mix( .5, 1.6, clamp( ws, 0., 1. ) ) * mix( .5, 1., calm ) * ( 1. + uRain * .4 );
        vec3 a = rippleAt( p, wd * .7 + vec2( .05, .10 ), t, .16, amp ), b = rippleAt( p + 5., wd * .4 - vec2( .04, .12 ), t, .53, amp * .7 ), c = rippleAt( p, vec2( .10, .14 ), t, .037, amp * .6 ); w.slope = a.xy + b.xy + c.xy; w.var = a.z + b.z + c.z;
        w.slope += waterRings( p, t, uRain ) * .3 * smoothstep( 40., 12., far ); w.var += uRain * .0012;
        float lap = sd + sin( t * .8 + p.x * .7 ) * .05; w.foam = smoothstep( -.12, .0, lap ) * .10 * texture2D( uFoam, p * 2.7 ).r;` });
    const water = waterMesh(sheet(), mat, grab, mirror); water.name = 'river'; group.add(water);
    const last = new THREE.Vector3(), lastC = new THREE.Color(); let snow = -1, wait = 0, first = true;
    return {
      waterAt, setHome() { around.request(); first = true; },
      update(dt: number, c: Conditions) { season.value = c.snow; veg.uSnow.value = c.snow * 0.18; mirror.next(); wait -= dt; const moved = last.distanceToSquared(c.sunDir) > 1e-5 || Math.abs(lastC.r - c.sun.r) + Math.abs(lastC.b - c.sun.b) + Math.abs(snow - c.snow) > 0.02; if (moved && !around.pending && wait <= 0) { last.copy(c.sunDir); lastC.copy(c.sun); snow = c.snow; around.request(); wait = 0.4; } around.step(r, ctx.scene, [water], first ? 6 : 1); if (!around.pending) first = false; },
      dispose() { wall.free(); water.geometry.dispose(); mat.dispose(); grab.dispose(); around.dispose(); mirror.dispose(); tShore.dispose(); },
    };
  }
  return def;
}
