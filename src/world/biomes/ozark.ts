// Arkansas Ozarks: a clearing on the crest of a long level ridge, tall oaks and hickories round it, a limestone ledge with cedars at its west side.
// The land falls away in front and behind, so that the next ridges, all of one height and wooded to the top, stand behind the house and before the porch, each bluer than the last.
import * as THREE from 'three';
import { siteNoise } from '../ground';
import { clamp, fbm, mix, noise, smooth } from '../noise';
import { Way } from '../plot';
import type { Place } from '../scatter';
import { veg } from '../veg-material';
import { bedding, face, type Post } from './bluff';
import type { BiomeDef, BuildEnv } from './types';
import { groundColor } from './util';

const N = siteNoise, D = Math.PI / 180;
/** The ledge: a step in the beds, nearly 3 m high, that the clearing ends at. West of it the ridge goes on a little higher. */
const ledge = new Way([[-39, -46, 0], [-33, -31, 0], [-31, -18, 0], [-34.5, -6, 0], [-33, 6, 0], [-38, 17, 0], [-47, 26, 0]], 2);
const WEST = (x: number, z: number) => { const q = [0, 0, 0]; const d = ledge.dist(x, z, 60, q); return d >= 60 ? (x < -35 ? 60 : -60) : Math.abs(d) * Math.sign(-q[0]) || 0; };
/** Bearings (degrees from north) at which the brow is open, with half widths: behind the house to both sides, and in front. */
const OPEN: [number, number][] = [[-42, 28], [38, 27], [180, 32], [136, 10]];
function window_(x: number, z: number) { const b = Math.atan2(x, -z) / D; let k = 0; for (const [c, w] of OPEN) { const d = Math.abs(((b - c + 540) % 360) - 180) + 5 * noise(x / 19, z / 19); k = Math.max(k, smooth(w + 6, w - 5, d)); } return k; }
/** The line from the air to the house stays free for the picture in the gallery; and before the ledge the trees stand apart, so that one sees it. */
const clear = (x: number, z: number) => { const t = clamp(((x + 22) * 26 + (26 - z) * 46) / (26 * 26 + 46 * 46), 0, 0.7), w = Math.hypot(x, z) < 90 ? WEST(x, z) : -60; return smooth(7, 12, Math.hypot(x + 22 - 26 * t, z - 26 + 46 * t)) * (1 - 0.8 * smooth(-13, -8, w) * smooth(0.5, -0.5, w)); };
/** How closed the wood is, 0..1. */
function closed(x: number, z: number, p: Place) {
  const a = Math.atan2(x, -z), south = clamp(-Math.cos(a)), side = Math.abs(Math.sin(a)); const wob = 3 * noise(x / 8, z / 8) + 3.5 * noise(x / 21 + 4, z / 21); const edge = mix(mix(9, 11, side), 21, south) + wob;
  return smooth(edge, edge + mix(4, 10, south), p.house);
}
/** Where a tall tree may stand: anywhere in the wood, and in the open bearings only so far down the slope that one looks over its top. */
const tall = (x: number, z: number, p: Place, H = 21) => { const w = window_(x, z); return w < 0.02 ? 1 : mix(1, smooth(1.5, -4, p.h + H - 0.5 + p.r * 0.012) + 0.06, w); };
const sunny = (x: number, z: number) => smooth(0.36, 0.6, N.mid(x, z, 1) * 0.55 + N.fine(x, z, 0) * 0.45);
export const ozark: BiomeDef = {
  id: 'ozark', snowDepth: 0.05, snowPatchy: 0.62, blend: 26, canopy: [0.62, 19], crownFrom: 0.42,
  reliefs: ['ozark.rlf'], far: true, shade: 'ozark_shade.ktx2',
  height(x, z, [r]) {
    const d = Math.hypot(x, z), near = 1 - smooth(300, 700, d); const w = d < 90 ? WEST(x, z) : 0;
    const step = d < 90 ? smooth(-0.5, 0.7, w + 0.35 * noise(x / 1.7, z / 1.7)) * 2.8 * smooth(80, 45, d) : 0;
    return r.at(x, z) + step + near * smooth(8, 60, d) * (fbm(x / 34 + 5, z / 34, 4) * 1.1 + 0.18 * noise(x / 5, z / 5));
  },
  layers: ['ground_autumn', 'ground_grass', 'ground_moss', 'ground_gravel', 'ground_rock'],
  look: [{ tint: [0.8, 0.72, 0.62] }, { tint: [1.0, 1.04, 0.86] }, { tint: [0.85, 0.9, 0.75] }, { tint: [0.92, 0.82, 0.68] }, { tint: [1.05, 1.0, 0.92] }],
  splat: /* glsl */`
    float edge = s.path + (s.fine.y - .5) * .5 + (s.tiny.x - .5) * .9 + (s.tiny.z - .5) * .4, way = smoothstep(.16, -.16, edge); float sun = smoothstep(.36, .6, s.mid.y * .55 + s.fine.x * .45), open = smoothstep(.45, .85, s.wide.w + (s.fine.y - .5) * .3 + (s.mid.x - .5) * .25);
    w[0] = (1.35 - .5 * open) * (.6 + .8 * s.fine.z); w[1] = open * (.5 + .9 * sun) * 1.3; w[2] = smoothstep(.52, .72, s.mid.w * .5 + s.fine.y * .5) * .8 + smoothstep(.2, .34, s.slope) * .5 * s.fine.x; w[0] += .4 * s.mid.z * (1. - open * .6) + smoothstep(1.2, .1, edge) * .4;
    w[0] += uSnow * .5; w[1] *= 1. - .45 * uSnow; for (int i = 0; i < 5; i++) w[i] *= 1. - way; w[3] = way * 3. * smoothstep(.05, .35, s.fine.z + .3); w[0] += way * .4; w[4] = smoothstep(.24, .42, s.slope + (s.fine.x - .5) * .16 + (s.tiny.x - .5) * .08) * 2.6 * smoothstep(300., 120., length(s.p.xz));`,
  pars: /* glsl */`
    /** Woods from afar, as gWoods, but in winter bare grey-brown crowns with only a little white between the trunks. */
    void hills(inout Ground g, Site s, float k){
      if (k <= 0.) return; float sn = uSnow; vec3 dark = mix(vec3(.030, .046, .018), vec3(.105, .088, .076), sn); gWoods(g, s, k * .999, dark); if (sn <= 0.) return;
      vec2 c = s.p.xz + vec2(.8, .6) * s.p.y; float h = texture2D(uGNoise, c / 97.).x * .4 + texture2D(uGNoise, c / 34. + .3).y * .6, lie = texture2D(uGNoise, c / 23.).z; vec3 bare = mix(vec3(.088, .074, .064), vec3(.165, .142, .125), h) * (.75 + .5 * s.big.y); bare = mix(bare, vec3(.030, .040, .020), smoothstep(.66, .74, texture2D(uGNoise, c / 61. + .6).w)); bare = mix(bare, vec3(.52, .55, .60), .30 * smoothstep(.45, .75, lie) * smoothstep(.75, .2, s.rise));
      g.albedo = mix(g.albedo, bare, k * sn); }`,
  tweak: /* glsl */`{ float l = dot(g.albedo, vec3(.3, .6, .1)); g.albedo = mix(g.albedo, l * vec3(1.45, 1.15, .72), uSnow * .85 * smoothstep(.0, .025, g.albedo.g - g.albedo.r) * (1. - g.snow)); /* the grass is straw in winter */ hills(g, s, smoothstep(330., 560., length(p.xz))); }`,
  distant: [
    { from: 520, to: 5200, spacing: 14, round: true, height: [13, 22], color: [0.036, 0.055, 0.020], density: (_x, _z, _h, slope) => slope > 1.1 ? 0.4 : 0.92 },
    { from: 520, to: 3600, spacing: 34, height: [12, 21], color: [0.022, 0.034, 0.017], density: (x, z) => smooth(-0.15, 0.3, noise(x / 420, z / 420)) * 0.8 },
  ],
  paintNear(_x, _z, out, at) { out[3] = at.path < 0.6 ? 0.75 : 0.12; },
  way: () => [[430, 74, 1.4], [300, 40, 1.4], [196, 34, 1.4], [120, 41, 1.4], [70, 42, 1.4], [42, 34, 1.4], [24, 23, 1.5], [12, 15.5, 1.6], [5, 12, 1.5]], footpath: 0.6,
  scatter: [
    // the wood: oaks and hickories, high crowns, room to see between the trunks
    { plants: ['hardwood_a', 'hardwood_b', 'hardwood_c'], share: [1, 1.1, 0.9], spacing: 6.2, to: 150, house: 6, path: 2.6, scale: [0.82, 1.12], lean: 2, solid: 0.3, crown: true, slope: 1, density: (x, z, p) => 0.85 * clear(x, z) * closed(x, z, p) * tall(x, z, p) * (1 - p.view) * (0.85 + 0.6 * noise(x / 17, z / 17)) },
    { plants: ['pine_a'], spacing: 11, from: 20, to: 150, house: 9, path: 3, scale: [0.8, 1.05], lean: 1.6, solid: 0.32, crown: true, slope: 1, density: (x, z, p) => 0.9 * smooth(0.12, 0.3, noise(x / 48 + 3, z / 48)) * clear(x, z) * closed(x, z, p) * tall(x, z, p) * (1 - p.view) },
    { plants: ['hardwood_a', 'hardwood_b', 'hardwood_c', 'pine_a'], share: [1, 1, 0.8, 0.22], spacing: 8.2, from: 150, to: 560, scale: [0.82, 1.12], crown: true, slope: 1.3, density: () => 0.9 },
    // below them: dogwoods and young trees in tiers of light green; cedars where rock and sun are
    { plants: ['dogwood_a'], spacing: 6.8, to: 110, house: 4.5, path: 1.6, scale: [0.6, 1.1], lean: 5, solid: 0.09, density: (x, z, p) => 0.55 * clear(x, z) * smooth(0.05, 0.6, closed(x, z, p)) * tall(x, z, p, 7) * (1 - p.view) * smooth(-0.2, 0.25, noise(x / 14 + 9, z / 14)) },
    { plants: ['hardwood_c', 'hardwood_b'], spacing: 5.4, to: 100, house: 4, path: 1.4, scale: [0.2, 0.42], lean: 4, density: (x, z, p) => 0.34 * clear(x, z) * smooth(0.02, 0.5, closed(x, z, p)) * tall(x, z, p, 8) * (1 - p.view) * smooth(-0.1, 0.35, noise(x / 11 + 2, z / 11)) },
    { plants: ['redcedar_a', 'redcedar_b'], share: [1, 1.2], spacing: 5.6, to: 170, house: 5.5, path: 1.8, scale: [0.45, 1.08], lean: 3, solid: 0.35, slope: 1.6, density: (x, z, p) => (1 - p.view) * (0.10 * closed(x, z, p) + 0.5 * smooth(5, 1.5, Math.abs(WEST(x, z) - 3.5)) + 0.42 * window_(x, z) * smooth(22, 32, p.r) * smooth(0, 0.3, noise(x / 12 - 4, z / 12)) * smooth(4.5, 0, p.h + 8)) },
    // stone: the ledge itself is set in build(); blocks fallen from it, and beds that show in the grass
    { plants: ['boulder_a', 'boulder_b', 'boulder_c'], spacing: 3.6, to: 90, house: 5, path: 1.4, scale: [0.35, 1.15], lean: 14, sink: 0.24, solid: 0.7, slope: 2, density: (x, z, p) => (0.05 + 0.5 * smooth(7, 2, Math.abs(WEST(x, z) + 3)) + 0.32 * window_(x, z) * smooth(20, 27, p.r) * smooth(44, 32, p.r) * smooth(-0.05, 0.25, noise(x / 9, z / 9))) * (1 - 0.8 * p.view) },
    { plants: ['boulder_c'], spacing: 1.7, to: 60, house: 2, path: 0.4, scale: [0.1, 0.5], lean: 18, sink: 0.3, density: (x, z, p) => (0.04 + 0.4 * smooth(6, 1, Math.abs(WEST(x, z) + 2))) * (1 - 0.6 * p.view) },
    { plants: ['deadwood_log_b'], spacing: 9, to: 70, house: 5, path: 1.6, scale: [0.8, 1.2], sink: 0.05, solid: 0.5, density: (x, z, p) => 0.26 * closed(x, z, p) * (1 - 0.7 * p.view) },
    { plants: ['stump_b'], spacing: 11, to: 60, house: 4, path: 1, scale: [0.7, 1.1], sink: 0.03, solid: 0.35, density: () => 0.16 },
    { plants: ['fern_a', 'fern_b', 'fern_c'], share: [1, 1, 0.8], spacing: 0.95, to: 46, house: 0.9, path: 0.4, scale: [0.5, 0.95], lean: 6, cover: true, size: (x, z) => 0.6 + 0.6 * smooth(-0.1, 0.3, noise(x / 6.5, z / 6.5)), density: (x, z, p) => 0.8 * smooth(0.02, 0.28, noise(x / 6.5, z / 6.5) + 0.28 * closed(x, z, p) - 0.16 + 0.2 * smooth(5, 1, Math.abs(WEST(x, z) + 1))) },
    { plants: ['shrub_ozark_a', 'shrub_ozark_b'], spacing: 1.7, to: 85, house: 1, path: 0.5, scale: [0.7, 1.35], density: (x, z, p) => 0.5 * smooth(0.08, 0.34, noise(x / 8 - 5, z / 8 + 3) + 0.12 * window_(x, z) * smooth(20, 26, p.r)) * (1 - 0.75 * p.view) },
    { plants: ['grass_ozark_a', 'grass_ozark_b', 'grass_ozark_c'], share: [1, 1.4, 0.9], spacing: 0.42, to: 46, house: 0.25, path: 0.05, scale: [0.6, 1.1], lean: 5, cover: true, shadow: false, size: (x, z, p) => (0.5 + 0.5 * sunny(x, z)) * mix(0.75, 1.1, smooth(1.5, 7, p.house)), density: (x, z, p) => clamp((0.62 + 0.45 * sunny(x, z)) * (1 - 0.8 * closed(x, z, p))) },
    { plants: ['grass_tall_a', 'grass_tall_b'], share: [1, 0.35], spacing: 0.7, to: 60, house: 3, path: 0.6, scale: [0.5, 0.9], lean: 6, cover: true, shadow: false, density: (x, z, p) => 0.42 * smooth(0.0, 0.3, noise(x / 9 + 3, z / 9) + 0.25 * window_(x, z) * smooth(19, 25, p.r)) * (1 - closed(x, z, p) * 0.9) * (1 - 0.8 * p.view) },
    { plants: ['flowers_daisy', 'flowers_yellow'], spacing: 0.9, to: 38, house: 0.9, path: 0.2, scale: [0.7, 1.15], cover: true, shadow: false, density: (x, z, p) => 0.45 * sunny(x, z) * smooth(0.0, 0.3, noise(x / 5, z / 5 + 7)) * (1 - closed(x, z, p)) },
    { plants: ['leaf_litter'], spacing: 1.0, to: 36, house: 0.3, path: 0.4, scale: [0.7, 1.25], cover: true, shadow: false, density: (x, z, p) => 0.12 + 0.7 * closed(x, z, p) },
  ],
  ground: s => s === 'winter' ? new THREE.Color(0.36, 0.34, 0.33) : groundColor(['ground_grass', 1.6, [1, 1.04, 0.86]], ['ground_autumn', 1, [0.8, 0.72, 0.62]], ['ground_moss', 0.6]),
  horizon: s => s === 'winter' ? new THREE.Color(0.5, 0.48, 0.47) : new THREE.Color(0.42, 0.5, 0.36),
  sunAzimuth: h => ({ morning: 118, noon: 166, golden: 240, dusk: 252, night: 150 })[h],
  async build({ terrain, group }: BuildEnv) {
    // the bed that crops out: thin layers of limestone, broken by joints and here and there fallen in
    const s = ledge.s, P: Post[] = []; let run = 0, px = 0, pz = 0;
    for (let i = 1; i < ledge.n - 2; i++) for (let f = 0; f < 1; f += 0.125) { const j = i * 3, x = mix(s[j], s[j + 3], f), z = mix(s[j + 1], s[j + 4], f); const tx = s[j + 3] - s[j - 3], tz = s[j + 4] - s[j - 2], l = Math.hypot(tx, tz) || 1; let nx = tz / l, nz = -tx / l; if (nx < 0) { nx = -nx; nz = -nz; } // it looks east, to the house
      const wx = x + nx * 0.95, wz = z + nz * 0.95, y = terrain.heightAt(wx + nx * 0.9, wz + nz * 0.9), h = terrain.heightAt(x - nx * 1.7, z - nz * 1.7) - y + 0.06 + 0.22 * noise(i * 0.23, 8); if (P.length) run += Math.hypot(wx - px, wz - pz); px = wx; pz = wz; if (h < 0.45 || noise(run / 7.5, 2.7) < -0.36) continue; P.push({ x: wx, z: wz, nx, nz, s: run, y, h }); }
    const bed = bedding(17, 4, 0.16); const wall = await face(P, { rows: 38, back: [[1.1, -0.04], [2.6, -0.3]], size: 0.22, streaks: 0.45, dry: 0.35, moss: 1, out(s, y, h) { const jo = Math.abs(noise(s / 3.1, 4 + y / 9)), jo2 = Math.abs(noise(s / 1.3 + 9, y / 5)); return bed(s, y + 0.12 * noise(s / 6, 2.2)) * 2.7 + 0.55 * noise(s / 5.5, 3) + 0.22 * noise(s / 1.6, y / 1.2) + 0.05 * noise(s / 0.4, y / 0.3) - 0.45 * smooth(0.09, 0, jo) - 0.32 * smooth(0.09, 0, jo2) - 0.5 * smooth(h - 0.45, h + 0.1, y) - 0.1 * y; } }); wall.mesh.castShadow = true; group.add(wall.mesh);
    // the woods far off lose their leaves but carry no snow
    group.traverse(o => { const t = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; if (t?.name !== 'treeline' || t.userData.ozark) return; t.userData.ozark = 1; const f = t.onBeforeCompile; t.onBeforeCompile = (sh, r) => { f.call(t, sh, r); sh.uniforms.uSnow = season; sh.fragmentShader = sh.fragmentShader.replace('mix(.7, .35, step(.9, vTree.w))', 'mix(.16, .05, step(.9, vTree.w))'); }; t.needsUpdate = true; });
    return { update(_dt, c) { season.value = c.snow; veg.uSnow.value = c.snow * 0.18; }, dispose() { wall.free(); } }; // Arkansas gets a few inches: dust on the twigs, not a load
  },
};
const season = { value: 0 };
