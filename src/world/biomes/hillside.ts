// Hillside: a real piece of land from measured heights (assets-src/world/survey.py). The house stands where a level clearing ends and a wooded hill falls 80 m to a valley of pastures and woods.
// The front, +z, looks out over the treetops; a gravel track comes along the edge of the clearing from the right and ends behind the house.
import * as THREE from 'three';
import { siteNoise } from '../ground';
import { fbm, mix, noise, smooth } from '../noise';
import type { Relief } from '../relief';
import type { Place } from '../scatter';
import { farm } from '../farm';
import type { Plot } from '../plot';
import type { BiomeDef } from './types';
import { groundColor } from './util';

const N = siteNoise, D = Math.PI / 180; let land: Relief[] = [];
/** What grows there by the aerial photographs, 0 open .. 1 closed wood; water counts as open. */
function wood(x: number, z: number) { const [far, near] = land; if (!near) return 0; const v = Math.max(Math.abs(x), Math.abs(z)) < 760 ? near.ex(0, x, z) : far.ex(0, x, z); return v > 0.6 ? 0 : smooth(0.14, 0.36, v); }
/** The owners keep the view open: before the house nothing tall stands until its top is below the line of sight. 1 = in that opening. */
function opening(x: number, z: number, p: Plot) { const dz = z - p.hi.z + 6; if (dz < 0) return 0; const b = Math.abs(Math.atan2(x - (p.lo.x + p.hi.x) / 2, dz)) / D + 7 * noise(x / 23, z / 23); return smooth(50, 38, b); }
function seen(x: number, z: number, p: Place, H: number) { const w = opening(x, z, p.plot); return w < 0.02 ? 1 : mix(1, smooth(1.6, -2.5, p.h + H - 1 + p.r * 0.035) + 0.02, w); }
/** The wood as it is with the house there: gone from the yard and from the opening before it. */
const left = (x: number, z: number, h: number, house: number, p: Plot) => wood(x, z) * smooth(4, 11, house + 3 * noise(x / 9, z / 9)) * (1 - opening(x, z, p) * smooth(-24, -16, h + 3 * noise(x / 12, z / 12)));
/** Woods round the house: as in the photographs, but the yard is kept clear. */
const closed = (x: number, z: number, p: Place) => wood(x, z) * (1 - cane(x, z, 1.35)) * smooth(6, 12, p.house + 3 * noise(x / 9, z / 9));
/** The stand of bamboo beside the track, `g` times its size. */
const CANE: [number, number] = [90, 2], cane = (x: number, z: number, g = 1) => smooth(1.08, 0.9, Math.hypot((x - CANE[0]) / 9.5, (z - CANE[1]) / 5.5) / g + 0.16 * noise(x / 3.4, z / 3.4));
/** The opening view, from the brow in front of the home's right corner: as near as the whole home fits, set a little to the right so that the slope and the wood have the rest. */
function fromTheBrow(lo: ArrayLike<number>, hi: ArrayLike<number>) {
  const V = Math.tan(26 * Math.PI / 180), H = V * 1.5, part = (k: number) => Math.atan(k * H); const high = hi[1] > 15; let eye: [number, number, number] = [0, 0, 0], yaw = 0, pitch = 0, off = 10;
  for (let d = 8.5; d <= (high ? 48 : 24); d += 0.5) { if (high) off = d; /* how far the view is kept free of trees */
    eye = [hi[0] + d * 0.62, 2.4 + (hi[1] - 2.9) * 0.16, hi[2] + d * 0.78]; const a = [[lo[0], lo[2]], [lo[0], hi[2]], [hi[0], lo[2]], [hi[0], hi[2]]].map(([x, z]) => Math.atan2(x - eye[0], eye[2] - z)), l = Math.min(...a), r = Math.max(...a);
    yaw = Math.max(r - part(0.86), (l + r) / 2 - part(0.2)); const down = Math.atan((hi[1] - eye[1]) / d) - Math.atan(0.84 * V), up = Math.atan((-0.5 - eye[1]) / d) + Math.atan(0.96 * V); /* the pitch that shows the roof, and the one that shows the piers */ pitch = Math.max(Math.min(-0.05, up), down); if (l - yaw > -part(0.93) && down <= up) break;
  }
  return { eye, look: [eye[0] + Math.sin(yaw) * off, eye[1] + Math.tan(pitch) * off, eye[2] - Math.cos(yaw) * off] as [number, number, number], fov: 52 };
}

/** Along the pasture's side of the track. */ const FENCE: [number, number][] = [[196, -274], [181, -222], [166.5, -173], [152.5, -135], [131.5, -101.5], [119, -86], [106, -65], [96, -46], [101, -26], [106, -4]];
export const POLES: [number, number][] = [[180, -262], [152, -180], [117, -108], [72, -42], [33, -23]];
/** The old field: long grass, bare towards the house and the track. */
const field = (x: number, z: number, house: number, path: number, w: number) => (1 - 0.92 * w) * smooth(3, 7.5, house + 2.2 * noise(x / 4.5, z / 4.5)) * smooth(0.4, 1.9, path + 0.7 * noise(x / 2, z / 2));
/** Where the rust-red broomsedge has taken over. */
const rust = (x: number, z: number) => smooth(0.44, 0.6, N.mid(x, z, 0) * 0.45 + N.fine(x, z, 2) * 0.35 + N.big(x, z, 1) * 0.2);
export const hillside: BiomeDef = {
  id: 'hillside', snowDepth: 0.075, snowPatchy: 0.3, canopy: [0.6, 18], crownFrom: 0.4, pad: { side: 9, back: 14, front: 3 }, bank: 0.55,
  reliefs: ['hillside.rlf', 'hillside_near.rlf'], far: true, shade: 'hillside_shade.ktx2',
  height(x, z, r) { land = r; const d = Math.max(Math.abs(x), Math.abs(z)), k = smooth(560, 730, d), e = Math.hypot(x, z); return (k < 1 ? r[1].at(x, z) * (1 - k) : 0) + (k > 0 ? r[0].at(x, z) * k : 0) + smooth(12, 40, e) * (1 - smooth(300, 600, e)) * (0.16 * noise(x / 4.6, z / 4.6) + 0.3 * fbm(x / 17 + 5, z / 17, 3)); },
  layers: ['ground_grass', 'ground_dry_grass', 'ground_gravel', 'ground_mud', 'ground_autumn', 'ground_forest'],
  look: [{ tint: [1.0, 0.98, 0.84] }, { tint: [0.86, 0.74, 0.56] }, { tint: [0.86, 0.82, 0.78] }, { tint: [1.05, 0.78, 0.6] }, { tint: [0.70, 0.68, 0.66] }, { tint: [0.92, 0.9, 0.86] }],
  splat: /* glsl */`
    float edge = s.path + (s.fine.y - .5) * .5 + (s.tiny.x - .5) * .9 + (s.tiny.z - .5) * .4, way = smoothstep(.18, -.18, edge); float cv = mix(s.wide.x, s.near.y, smoothstep(62., 54., max(abs(s.p.x), abs(s.p.z)))), shut = clamp(max(cv, smoothstep(.8, .4, s.wide.w) * .8) + (s.fine.y - .5) * .35, 0., 1.);
    float ru = smoothstep(.44, .6, s.mid.x * .45 + s.fine.z * .35 + s.big.y * .2);
    w[0] = (1. - shut) * (1. - .6 * ru); w[1] = (1. - shut) * (.25 + ru); w[4] = shut * (.6 + .8 * s.fine.z); w[5] = shut * .7 * s.mid.z + smoothstep(.9, .1, edge) * .3; w[3] = smoothstep(.22, .4, s.slope) * (1. - shut) * 1.1 * s.fine.x + smoothstep(.74, .84, s.fine.w * .6 + s.mid.y * .4) * (1. - shut) * .8;
    // the track: two wheel ruts of gravel, grass and mud between them
    float mid_ = s.near.z; for (int i = 0; i < 6; i++) w[i] *= 1. - way * (1. - .75 * mid_); w[2] = way * (1. - .8 * mid_) * 3. * smoothstep(.0, .3, s.fine.z + .25); w[3] += way * .55;`,
  pars: /* glsl */`
    /** Woods from afar; in winter bare grey-brown crowns, dark cedars and pines between them, a little white below. */
    void hills(inout Ground g, Site s, float k){
      if (k <= 0.) return; float sn = uSnow; gWoods(g, s, k * .999, mix(vec3(.032, .048, .018), vec3(.105, .088, .076), sn)); if (sn <= 0.) return;
      vec2 c = s.p.xz + vec2(.8, .6) * s.p.y; float h = texture2D(uGNoise, c / 97.).x * .4 + texture2D(uGNoise, c / 34. + .3).y * .6, lie = texture2D(uGNoise, c / 23.).z; vec3 bare = mix(vec3(.088, .074, .064), vec3(.165, .142, .125), h) * (.75 + .5 * s.big.y); bare = mix(bare, vec3(.030, .040, .020), smoothstep(.60, .70, texture2D(uGNoise, c / 61. + .6).w)); bare = mix(bare, vec3(.52, .55, .60), .30 * smoothstep(.45, .75, lie) * smoothstep(.75, .2, s.rise));
      g.albedo = mix(g.albedo, bare, k * sn); }`,
  tweak: /* glsl */`
    { float r = length(p.xz), cv = s.far.w, sea = smoothstep(.70, .84, cv) * smoothstep(500., 700., r); float away = smoothstep(60., 200., r);
      // pastures: mown, grazed or gone to seed, each field its own green
      float f1 = texture2D(uGNoise, floor(p.xz / vec2(210., 160.) + .3) * .137).x, f2 = s.big.x; vec3 past = mix(vec3(.095, .145, .042), vec3(.200, .195, .080), clamp(f1 * .7 + f2 * .6 - .25, 0., 1.)) * (.86 + .28 * s.mid.w); g.albedo = mix(g.albedo, past, away * .8 * (1. - g.snow));
      hills(g, s, smoothstep(.13, .3, cv) * (1. - sea) * smoothstep(330., 560., r));
      if (sea > 0.) { g.albedo = mix(g.albedo, vec3(.028, .045, .048), sea); g.rough = mix(g.rough, .07, sea); g.n = normalize(mix(g.n, vec3(0., 1., 0.), sea)); g.snow *= 1. - sea; g.ao = mix(g.ao, 1., sea); } }`,
  distant: [
    { from: 520, to: 5200, spacing: 13, round: true, height: [11, 19], color: [0.034, 0.052, 0.019], density: (x, z) => wood(x, z) * 0.95 },
    { from: 520, to: 3600, spacing: 30, height: [10, 19], color: [0.022, 0.034, 0.017], density: (x, z) => wood(x, z) * smooth(-0.1, 0.3, noise(x / 420, z / 420)) * 0.7 },
  ],
    paintNear(x, z, out, at) { out[1] = left(x, z, at.h, at.house, at.plot); const q = [0, 0, 0]; const d = at.path < 0.3 ? at.way.dist(x, z, 3, q) : 9; out[2] = d < 0.3 && q[2] > 1 ? smooth(0.42, 0.2, Math.abs(q[0]) + 0.12 * noise(x * 1.3, z * 1.3)) : 0; out[3] = at.path < 0.5 ? 0.85 * (1 - out[2]) : 0.12; },
  paintWide(x, z, out, t) { out[0] = left(x, z, t.heightAt(x, z), t.plot.dist(x, z), t.plot); },
  /** The track of the real place, then on foot to the door, round the house's right side if the door is in front. */
  way(p) {
    const b = p.lo.z - 7, d = p.door, e = p.hi.x; const far: [number, number, number][] = [[188, -271, 1.35], [174, -222, 1.35], [160, -173, 1.35], [146, -134, 1.35], [125, -102, 1.35], [113, -88, 1.35], [100, -67, 1.35], [86, -41, 1.35], [75, -28, 1.35], [63, -20, 1.35], [48, Math.min(-16.4, b - 1.5), 1.35], [34, Math.min(-14, b - 0.6), 1.4]];
    if (d.dz < 0) return [...far, [Math.max(d.x + 7, 12), b, 1.5], [d.x + 2.5, b + 0.8, 1.5]]; if (d.dx > 0) return [...far, [Math.max(e + 7, 14), b + 0.5, 1.5], [e + 4.5, Math.min(b + 3, d.z - 3), 1.5]];
    if (d.dx < 0) return [...far, [Math.max(e, 9), b, 1.5], [p.lo.x + 3, b + 0.3, 1.5], [p.lo.x - 2.4, p.lo.z - 2, 0.6]]; return [...far, [Math.max(e + 7, 14), b, 1.5], [e + 3.6, p.lo.z - 2.5, 1.5], [e + 2.4, (p.lo.z + p.hi.z) / 2, 0.6], [Math.min(e + 1.6, d.x + 7), Math.max(d.z, p.hi.z) + 0.9, 0.6]];
  },
  footpath: 0.6,
  scatter: [
    // the wood on the hill: oaks, hickories and gums with shortleaf pines among them, open below
    { plants: ['hardwood_a', 'hardwood_b', 'hardwood_c'], share: [1, 1.1, 0.9], spacing: 6.0, to: 170, house: 7, path: 2.8, scale: [0.72, 1.0], lean: 2.5, solid: 0.3, crown: true, slope: 1.2, density: (x, z, p) => 0.85 * closed(x, z, p) * seen(x, z, p, 19) * (1 - p.view) * (0.85 + 0.6 * noise(x / 17, z / 17)) },
    { plants: ['pine_a', 'pine_c'], spacing: 9, from: 12, to: 170, house: 9, path: 3, scale: [0.62, 0.9], lean: 1.6, solid: 0.32, crown: true, slope: 1.2, density: (x, z, p) => 0.8 * smooth(-0.05, 0.25, noise(x / 48 + 3, z / 48)) * closed(x, z, p) * seen(x, z, p, 21) * (1 - p.view) },
    { plants: ['hardwood_a', 'hardwood_b', 'hardwood_c', 'pine_a'], share: [1, 1, 0.8, 0.5], spacing: 8, from: 170, to: 560, scale: [0.75, 1.02], crown: true, slope: 1.4, density: (x, z) => 0.92 * wood(x, z) },
    { plants: ['dogwood_a', 'sapling_a', 'sapling_c'], share: [1, 0.7, 0.7], spacing: 5.6, to: 110, house: 5, path: 1.6, scale: [0.6, 1.1], lean: 5, solid: 0.09, density: (x, z, p) => 0.5 * closed(x, z, p) * seen(x, z, p, 5) * (1 - p.view) * smooth(-0.2, 0.25, noise(x / 14 + 9, z / 14)) },
    // red cedars: singly in the old field, thick where wood and field meet
    { plants: ['redcedar_a', 'redcedar_b'], spacing: 8.5, to: 260, house: 8, path: 2.2, scale: [0.55, 1.15], lean: 2, solid: 0.3, crown: true, slope: 0.8, density: (x, z, p) => { const w = wood(x, z); return (0.05 + 0.75 * smooth(0.02, 0.3, w) * smooth(0.95, 0.5, w) + 0.12 * w) * seen(x, z, p, 9) * (1 - p.view) * smooth(-0.25, 0.2, noise(x / 26, z / 26)) * 1.3; } },
    // the two old oaks beside the track
    { plants: ['oak_a', 'oak_b'], spacing: 13, at: [119, -66], to: 12, scale: [1.0, 1.15], solid: 0.6, crown: true, path: 4 },
    { plants: ['bamboo_a', 'bamboo_b', 'bamboo_c'], share: [1, 0.8, 0.5], spacing: 1.7, at: CANE, to: 16, scale: [0.8, 1.1], lean: 3, solid: 0.5, slope: 1.2, size: (x, z) => 0.6 + 0.45 * cane(x, z, 0.75), density: (x, z) => cane(x, z) },
    { plants: ['broomsedge_a', 'grass_tall_a', 'broomsedge_c', 'broomsedge_b', 'grass_green_c'], share: [1, 0.9, 0.6, 0.8, 0.5], spacing: 0.5, to: 48, house: 1.6, path: 0.2, scale: [0.6, 1.1], lean: 7, cover: true, shadow: false, slope: 1.2, size: (x, z, p) => 0.5 + 0.6 * field(x, z, p.house, p.path, left(x, z, p.h, p.house, p.plot)), density: (x, z, p) => rust(x, z) * field(x, z, p.house, p.path, left(x, z, p.h, p.house, p.plot)) * 0.95 * (1 - 0.35 * p.view) },
    // the same along the last stretch of the track
    { plants: ['broomsedge_a', 'grass_tall_a', 'broomsedge_b', 'grass_tall_b'], share: [1, 1, 0.7, 0.5], spacing: 0.72, at: [98, -58], to: 58, path: 0.25, scale: [0.65, 1.1], lean: 7, cover: true, shadow: false, slope: 1.2, density: (x, z, p) => p.r < 47 ? 0 : (0.75 * smooth(7, 1, p.path) + 0.5) * (1 - 0.8 * wood(x, z)) * smooth(-0.35, 0.2, noise(x / 5, z / 5)) },
    { plants: ['grass_tall_a', 'grass_green_c'], share: [1, 0.7], spacing: 0.5, to: 46, house: 1.4, path: 0.2, scale: [0.5, 0.9], lean: 6, cover: true, shadow: false, slope: 1.2, size: (x, z, p) => 0.5 + 0.55 * field(x, z, p.house, p.path, left(x, z, p.h, p.house, p.plot)), density: (x, z, p) => (1 - 0.85 * rust(x, z)) * field(x, z, p.house, p.path, left(x, z, p.h, p.house, p.plot)) * 0.85 * (1 - 0.35 * p.view) },
    { plants: ['grass_short_a', 'grass_short_b', 'grass_green_b'], share: [1, 1, 0.5], spacing: 0.36, to: 28, house: 0.15, path: 0.02, scale: [0.5, 0.95], lean: 6, cover: true, shadow: false, slope: 1.2, density: (x, z, p) => 0.8 * (1 - field(x, z, p.house, p.path, left(x, z, p.h, p.house, p.plot))) * (1 - 0.95 * left(x, z, p.h, p.house, p.plot)) },
    { plants: ['flowers_daisy', 'flowers_yellow'], spacing: 0.8, to: 32, house: 1.2, path: 0.15, scale: [0.7, 1.2], cover: true, shadow: false, density: (x, z, p) => 0.35 * smooth(0.05, 0.3, noise(x / 7, z / 7 + 3)) * smooth(0.02, 0.4, field(x, z, p.house, p.path, left(x, z, p.h, p.house, p.plot)) + 0.1) },
    { plants: ['shrub_berry_b', 'shrub_berry_a'], spacing: 2.6, to: 85, house: 3.4, path: 1, scale: [0.6, 1.25], density: (x, z, p) => { const w = left(x, z, p.h, p.house, p.plot); return (0.1 + 0.3 * opening(x, z, p.plot) + 0.7 * smooth(0.05, 0.4, w) * smooth(1, 0.55, w) + 0.12 * w) * smooth(0, 0.3, noise(x / 11 - 5, z / 11 + 3)) * (1 - 0.7 * p.view); } },
    { plants: ['leaf_litter', 'bark_bits'], share: [1, 0.35], spacing: 1.0, to: 40, house: 1.2, path: 0.3, scale: [0.7, 1.2], cover: true, shadow: false, slope: 1.2, density: (x, z, p) => 0.7 * closed(x, z, p) },
    { plants: ['deadwood_log_a', 'deadwood_branch'], share: [1, 1.4], spacing: 8.5, to: 70, house: 6, path: 1.8, scale: [0.7, 1.15], sink: 0.05, solid: 0.4, density: (x, z, p) => 0.3 * closed(x, z, p) * (1 - 0.7 * p.view) },
    { plants: ['boulder_a', 'boulder_c', 'rock_a', 'rock_b'], share: [0.7, 0.7, 1, 1], spacing: 7, to: 95, house: 4.2, path: 1.4, scale: [0.4, 1.0], lean: 12, sink: 0.2, solid: 0.5, density: (x, z, p) => (0.04 + 0.42 * smooth(0.18, 0.4, p.slope)) * (1 - 0.6 * p.view) },
  ],
  ground: s => s === 'winter' ? new THREE.Color(0.62, 0.62, 0.64) : groundColor(['ground_grass', 2, [1.0, 0.98, 0.84]], ['ground_dry_grass', 1.4, [0.86, 0.74, 0.56]], ['ground_autumn', 1, [0.70, 0.68, 0.66]]),
  horizon: s => s === 'winter' ? new THREE.Color(0.52, 0.52, 0.54) : new THREE.Color(0.3, 0.36, 0.24),
  /** Morning sun on the front, evenings behind the house. */ sunAzimuth: h => ({ morning: 215, noon: 250, golden: 43, dusk: 52, night: 150 })[h],
  /** Seen from the brow beside the house: the front along the edge on the right, the valley falling away on the left. */
  async build({ terrain, group }) { const f = farm(terrain, { fence: FENCE, gate: 22, poles: POLES }); group.add(...f.meshes); return { setHome() { f.place(); }, obstacles: () => f.obstacles(), dispose() { f.dispose(); }, hero: home => fromTheBrow(home.info.lo, home.info.hi)  }; },
};
