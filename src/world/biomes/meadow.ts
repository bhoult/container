// Rolling hills: tall grass and flowers round a mown patch, broad oaks standing apart, a rail fence, blue hills far away.
import * as THREE from 'three';
import { libMaterial } from '../../engine/library';
import { siteNoise } from '../ground';
import { fbm, hash2, noise, smooth } from '../noise';
import { Way } from '../plot';
import type { BiomeDef, BuildEnv } from './types';
import { groundColor, SNOWY } from './util';
const N = siteNoise;
/** Share of woodland at a point; the shader below uses the same numbers. */
const woods = (x: number, z: number, h: number, rise: number) => smooth(0.5, 0.62, N.big(x, z, 1) * 0.55 + N.big(x * 0.23, z * 0.23, 2) * 0.5 + Math.min(rise, 1) * 0.35 + h * 0.0007 - 0.06);
/** Long grass: 0 near the house and the drive, 1 out in the meadow. */
const tall = (x: number, z: number, house: number, path: number) => smooth(3.4, 6.5, house + 1.8 * noise(x / 4.5, z / 4.5)) * smooth(0.5, 1.8, path + 0.6 * noise(x / 2, z / 2));
/** Where the grass has gone to seed: the same numbers as `hay` in the shader. */
const gold = (x: number, z: number) => smooth(0.42, 0.66, N.mid(x, z, 0) * 0.5 + N.big(x, z, 1) * 0.35 + N.fine(x, z, 2) * 0.2);
/** Old rail fence across the slope in front, with a gap for the drive. */
const fence = new Way([[-96, 30, 0], [-62, 33.5, 0], [-30, 38, 0], [4, 40, 0], [33, 35.5, 0], [60, 24, 0], [88, 4, 0]], 2.6);
export const meadow: BiomeDef = {
  id: 'meadow', snowDepth: 0.14, blend: 42, canopy: [0.55, 10], crownFrom: 0.2,
  reliefs: ['meadow.rlf'], far: true, shade: 'meadow_shade.ktx2',
  height(x, z, [r]) { const d = Math.hypot(x, z), near = 1 - smooth(350, 720, d); return r.at(x, z) + near * smooth(14, 150, d) * (fbm(x / 210 + 1.3, z / 210 + 0.4, 2, 0.35) * 11 - 3 * smooth(30, 160, z) + fbm(x / 45, z / 45, 3) * 1.1) + near * smooth(8, 30, d) * 0.1 * noise(x / 5, z / 5); },
  layers: ['ground_grass', 'ground_dry_grass', 'ground_gravel', 'ground_mud', 'ground_forest'], look: [{ tint: [1.15, 1.05, 0.95] }, { tint: [0.72, 0.8, 0.66] }, { tint: [0.85, 0.8, 0.72] }, {}, {}],
  splat: /* glsl */`float edge = s.path + (s.fine.y - .5) * .6 + (s.tiny.x - .5) * .9 + (s.tiny.z - .5) * .5; float way = smoothstep(.2, -.2, edge); w[0] = 1. - way; w[1] = smoothstep(.3, .8, s.mid.x * .5 + s.big.y * .35 + s.fine.z * .2) * 1.1 * (1. - way); w[2] = way * 2.2 * smoothstep(.25, .5, s.fine.w + .1); w[3] = way * .7 + smoothstep(.6, 0., edge) * .3; w[4] = smoothstep(.75, .45, s.wide.w) * 1.3 * (1. - way);`,
  tweak: /* glsl */`
    { float r = length(p.xz); float wd = smoothstep(.5, .62, s.big.y * .55 + texture2D(uGNoise, p.xz * .23 / 410.).z * .5 + min(s.rise, 1.) * .35 + p.y * .0007 - .06) * smoothstep(420., 700., r); float t = s.near.y * (1. - g.snow);
      // under and between the long grass it is dark; seen from afar the grass itself is the ground, with paler seed heads and wind-laid streaks
      float gone = smoothstep(16., 46., s.dist); vec3 hay = mix(vec3(.115, .138, .040), vec3(.255, .205, .085), smoothstep(.42, .66, s.mid.x * .5 + s.big.y * .35 + s.fine.z * .2)); float streak = texture2D(uGNoise, mat2(.8, .6, -.6, .8) * p.xz * vec2(1. / 9., 1. / 41.)).z; hay *= .82 + .18 * streak + .36 * (s.fine.y - .5) + .3 * (s.mid.w - .5);
      float grain = clamp(dot(g.albedo, vec3(.33)) / .115, .45, 1.8); vec4 ta = texture2D(uGNoise, mat2(.79, .61, -.61, .79) * p.xz / 31.), tb = texture2D(uGNoise, mat2(.93, -.36, .36, .93) * p.xz / 11.7); hay *= mix(1., pow(grain, 1.6), .8) * (1. + (ta.w - .5) * .6 + (tb.x - .5) * (ta.y - .1) * 1.1);
      float far = max(t, smoothstep(58., 63., max(abs(p.x), abs(p.z)))) * (1. - g.snow) * smoothstep(-.1, 1.2, s.path); g.albedo = mix(g.albedo * mix(1., .5, t), hay, far * gone); g.ao *= mix(1., .55, t * (1. - gone)); g.rough = mix(g.rough, 1., far);
      gWoods(g, s, wd, vec3(.045, .062, .024)); }`,
  distant: [{ from: 420, to: 5200, spacing: 17, round: true, height: [9, 17], color: [0.045, 0.062, 0.024], density: (x, z, h, s) => Math.max(0.012, woods(x, z, h, s)) }],
  paintNear(x, z, out, at) { out[1] = tall(x, z, at.house, at.path); out[3] = at.path < 0.4 ? 0.8 : 0; },
  way: () => [[215, 420, 1.4], [150, 300, 1.4], [92, 178, 1.4], [58, 96, 1.4], [41, 58, 1.4], [27, 35, 1.4], [15, 20, 1.4], [6.5, 13, 1.5]], footpath: 0.6,
  scatter: [
    { plants: ['oak_a', 'oak_b', 'oak_c'], spacing: 30, from: 24, to: 700, house: 15, path: 5, scale: [0.8, 1.2], solid: 0.45, crown: true, density: (x, z, p) => (1 - p.view) * (0.16 + 0.8 * smooth(0.0, 0.35, noise(x / 150, z / 150))) * (z > 12 && Math.abs(x) < 32 ? 0.25 : 1) },
    { plants: ['grass_tall_b', 'grass_tall_a'], share: [1, 0.3], spacing: 0.52, to: 46, house: 1.4, path: 0.25, scale: [0.55, 0.95], lean: 6, cover: true, shadow: false, size: (x, z, p) => 0.5 + 0.55 * tall(x, z, p.house, p.path), density: (x, z, p) => gold(x, z) * tall(x, z, p.house, p.path) * (1 - 0.45 * p.view * smooth(9, 3, p.house)) },
    { plants: ['grass_tall_a', 'grass_green_c'], share: [1, 0.6], spacing: 0.5, to: 46, house: 1.4, path: 0.25, scale: [0.55, 0.95], lean: 6, cover: true, shadow: false, size: (x, z, p) => 0.5 + 0.55 * tall(x, z, p.house, p.path), density: (x, z, p) => (1 - 0.8 * gold(x, z)) * tall(x, z, p.house, p.path) * (1 - 0.45 * p.view * smooth(9, 3, p.house)) },
    { plants: ['grass_short_a', 'grass_short_b', 'grass_green_b'], share: [1, 1, 0.5], spacing: 0.34, to: 26, house: 0.15, path: 0.02, scale: [0.5, 0.95], lean: 6, cover: true, shadow: false, density: (x, z, p) => 0.85 * (1 - tall(x, z, p.house, p.path)) },
    { plants: ['flowers_daisy', 'flowers_yellow', 'flowers_lupine'], share: [1.2, 1, 0.8], spacing: 0.62, to: 34, house: 1.2, path: 0.15, scale: [0.8, 1.3], cover: true, shadow: false, density: (x, z, p) => (0.08 + 0.6 * smooth(0.0, 0.3, noise(x / 7, z / 7 + 3))) * smooth(0.02, 0.4, tall(x, z, p.house, p.path) + 0.12) },
    { plants: ['boulder_a', 'boulder_b', 'boulder_c'], spacing: 19, from: 14, to: 160, house: 7, path: 1.5, scale: [0.35, 0.9], lean: 10, sink: 0.25, solid: 0.7, density: (_x, _z, p) => 0.16 * (1 - p.view) },
    { plants: ['shrub_berry_b', 'shrub_berry_a'], spacing: 6, from: 14, to: 88, house: 6, path: 1.2, scale: [0.7, 1.3], density: (x, z, p) => 0.3 * smooth(0.1, 0.4, noise(x / 30, z / 30 + 5)) * (1 - p.view) + 0.3 * smooth(2.5, 0.5, Math.abs(fence.dist(x, z, 5))) },
  ],
  ground: s => s === 'winter' ? SNOWY.clone() : groundColor(['ground_grass', 2, [1.15, 1.05, 0.95]], ['ground_dry_grass', 1.4, [0.72, 0.8, 0.66]]),
  horizon: s => s === 'winter' ? new THREE.Color(0.95, 0.96, 0.98) : new THREE.Color(0.86, 0.9, 0.84),
  sunAzimuth: h => ({ morning: 118, noon: 165, golden: 240, dusk: 255, night: 150 })[h],
  async build({ terrain, group }: BuildEnv) {
    // split rails between rough posts, grey with age; the wood's own grain from the library
    const wood = libMaterial('wood_deck', '#8d857a').clone(); wood.name = 'fence'; const s = fence.s;
    const post = new THREE.CylinderGeometry(0.055, 0.075, 1.5, 7, 3), rail = new THREE.CylinderGeometry(0.042, 0.05, 1, 6, 5).rotateZ(Math.PI / 2);
    for (const [g, a] of [[post, 0.012], [rail, 0.014]] as const) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x + a * noise(x * 9 + 3, y * 5 + z * 9), y + a * noise(x * 6, z * 9 + 7), z + a * noise(x * 7 + 1, y * 5)); } g.computeVertexNormals(); }
    const n = fence.n, posts = new THREE.InstancedMesh(post, wood, n), rails = new THREE.InstancedMesh(rail, wood, n * 3); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), k = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), d = new THREE.Vector3(); for (const o of [posts, rails]) { o.castShadow = o.receiveShadow = true; o.userData = { cat: 'plant' }; group.add(o); }
    const place = () => { let np = 0, nr = 0; const P: number[] = []; for (let i = 0; i < n; i++) { const x = s[i * 3], z = s[i * 3 + 1]; if (terrain.way.dist(x, z, 6) > 1.6) P.push(x, z); else P.push(NaN, NaN); }
    for (let i = 0; i < n; i++) {
      const x = P[i * 2], z = P[i * 2 + 1]; if (isNaN(x)) continue; const h = terrain.heightAt(x, z), r = (j: number) => hash2(i, j, 77) - 0.5; q.setFromEuler(new THREE.Euler(r(1) * 0.12, r(2) * 6, r(3) * 0.12)); posts.setMatrixAt(np++, m.compose(v.set(x, h + 0.52, z), q, k.set(1, 0.95 + 0.2 * r(4), 1)));
      const x2 = P[i * 2 + 2], z2 = P[i * 2 + 3]; if (i === n - 1 || isNaN(x2)) continue; const h2 = terrain.heightAt(x2, z2); for (let j = 0; j < 3; j++) { if (hash2(i, j, 81) < 0.05) continue; const y = 0.32 + j * 0.36; d.set(x2 - x, h2 - h + r(5 + j) * 0.07, z2 - z); const L = d.length(); q.setFromUnitVectors(X, d.normalize()); rails.setMatrixAt(nr++, m.compose(v.set((x + x2) / 2, (h + h2) / 2 + y + r(9 + j) * 0.05, (z + z2) / 2), q, k.set(L + 0.24, 1, 1))); }
    }
    posts.count = np; rails.count = nr; for (const o of [posts, rails]) { o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere(); } };
    return { setHome: place, dispose() { post.dispose(); rail.dispose(); wood.dispose(); posts.dispose(); rails.dispose(); } };
  },
};
