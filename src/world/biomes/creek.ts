// A mountain creek: the house on a bench in a high valley, the water coming down past it over boulders and round its front, a rocky peak up the valley.
// Channel, stones and flow are baked (assets-src/water): the shapes here only have to be read.
import * as THREE from 'three';
import { settings } from '../../engine/quality';
import { clamp, fbm, mix, noise, smooth } from '../noise';
import { loadBackdrop } from '../mountains';
import { bankView, before, shades, type Found, type P3 } from '../bank-view';
import { drift, grown, trodden, worn } from '../bench';
import { flipList, flipRows, loadPack } from '../pack';
import { sprayMesh } from '../spray';
import { Stones } from '../stones';
import { shared } from '../../engine/lighting';
import { Around, Grab, openWater, waterMesh } from '../water-surface';
import type { BiomeDef, BuildEnv } from './types';
import type { Home } from '../../house/home';
import type { Place } from '../scatter';
import { Way, type Plot } from '../plot';
import { groundColor, SNOWY } from './util';

const NONE = -Infinity;
/** `mirrored`: turned east to west, for homes whose best view looks north-east (side.ts). The shape is turned, not the light, the stones or the textures. */
export async function creek(mirrored = false): Promise<BiomeDef> {
  const fl = mirrored ? -1 : 1;
  const P = await loadPack('creek/near.bin.gz'); const n: number = P.n, d: number = P.d, z0: number = P.z0, S = n * d, gn = n / 2, gd = d * 2, x0: number = mirrored ? -P.x0 - S + d : P.x0, gx0 = mirrored ? x0 + d : x0; const G: Uint16Array = mirrored ? flipRows(P.ground, gn) : P.ground.slice(), W: Uint16Array = mirrored ? flipRows(P.water, n) : P.water, F: Uint8Array = mirrored ? flipRows(P.flow, n, 4) : P.flow, path: Float32Array = mirrored ? flipList(P.path, 4) : P.path, rocks: Float32Array = mirrored ? flipList(P.rocks, 8, 6) : P.rocks.slice(); if (mirrored) for (let i = 0; i < F.length; i += 4) F[i] = 255 - F[i]; const dec = (v: number) => P.ylo + v * P.yk;
  const inside = (x: number, z: number) => x >= x0 && z >= z0 && x < x0 + S - 0.5 && z < z0 + S - 0.5;
  const ground = (x: number, z: number) => { const u = clamp((x - gx0) / gd, 0, gn - 1.001), v = clamp((z - z0) / gd, 0, gn - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * gn + i; return dec((G[o] * (1 - a) + G[o + 1] * a) * (1 - b) + (G[o + gn] * (1 - a) + G[o + gn + 1] * a) * b); };
  const waterAt = (x: number, z: number) => { if (!inside(x, z)) return NONE; const i = Math.round((x - x0) / d), j = Math.round((z - z0) / d), w = W[j * n + i]; if (!w) return NONE; const y = dec(w); return y > ground(x, z) - 0.02 ? y : NONE; };
  const toPath = (x: number, z: number, out?: number[]) => { let b = 1e9, k = 0, t = 0; for (let i = 0; i < path.length - 4; i += 4) { const ax = path[i], az = path[i + 1], bx = path[i + 4] - ax, bz = path[i + 5] - az; const s = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)); const e = (x - ax - bx * s) ** 2 + (z - az - bz * s) ** 2; if (e < b) { b = e; k = i; t = s; } } const r = Math.sqrt(b); if (out) { const bx = path[k + 4] - path[k], bz = path[k + 5] - path[k + 1]; out[0] = k / 4 + t; out[1] = r * Math.sign(bx * (z - path[k + 1]) - bz * (x - path[k])); } return r; };

  // The bank behind the bench is eased in its steepest corner, where snow would not lie and the rock showed as a smear.
  { const R = 14, cut = (u: number, z: number) => smooth(0, 10, u) * smooth(42, 34, u) * smooth(-37, -31, z) * smooth(-9, -13, z); let a = Float32Array.from(G, dec);
    const i0 = Math.max(R, Math.floor(((mirrored ? -43 : -1) - gx0) / gd)), i1 = Math.min(gn - R - 1, i0 + 44 / gd), j0 = Math.max(R, Math.floor((-38 - z0) / gd)), j1 = j0 + 30 / gd;
    for (let n2 = 0; n2 < 2; n2++) for (const st of [1, gn]) { const b = a.slice(); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { let q = 0; const o = j * gn + i; for (let k = -R; k <= R; k++) q += a[o + k * st]; b[o] = q / (2 * R + 1); } a = b; }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const o = j * gn + i, m = cut((gx0 + i * gd) * fl, z0 + j * gd); if (m > 0) G[o] = Math.round((mix(dec(G[o]), a[o], m) - P.ylo) / P.yk); } }
  // The drive comes up the valley along the foot of the bank, level across.
  const drive: [number, number, number][] = [[160, 40], [134, 34], [110, 27], [92, 22], [78, 17], [64, 12.5], [52, 9], [40, 7.4], [28, 7], [18, 6.9], [10, 6.6]].map(([x, z]) => [x * fl, z, 1.4]);
  { const line = new Way(drive).s, zc: number[] = [], hc: number[] = []; for (let i = 0; i < gn; i++) { const u = (gx0 + i * gd) * fl; let c = NaN; if (u > 20 && u < 56) for (let k = 0; k < line.length - 3; k += 3) { const a = line[k] * fl, b = line[k + 3] * fl; if (u <= a && u > b) c = mix(line[k + 1], line[k + 4], (a - u) / (a - b)); } zc.push(c); hc.push(c === c ? ground(gx0 + i * gd, c) : 0); }
    for (let i = 0; i < gn; i++) { if (zc[i] !== zc[i]) continue; let q = 0, c = 0; for (let k = -14; k <= 14; k++) if (zc[i + k] === zc[i + k] && i + k >= 0 && i + k < gn) { q += hc[i + k]; c++; } const u = (gx0 + i * gd) * fl, h = q / c; for (let j = Math.floor((zc[i] - 5.5 - z0) / gd); j <= (zc[i] + 5.5 - z0) / gd; j++) { const o = j * gn + i, m = smooth(5.2, 1.8, Math.abs(z0 + j * gd - zc[i])) * smooth(20, 26, u); G[o] = Math.round((mix(dec(G[o]), h, m) - P.ylo) / P.yk); } } }

  // In front of the home the creek has laid down a low gravel bar: one gentle slope from the bench to the water, open to the view from the rooms; left and right of it the bank is steep. (G and rocks are copies: the pack is kept and used again.)
  const at0 = [0, 0]; toPath(0, 0, at0); const ours = Math.sign(at0[1]);
  /** 1 on the open strip between the home and the creek, 0 beside it and on the far bank. */
  const open = (x: number, z: number) => { if (z < -4 || z > 21) return 0; const u = x * fl + 1.1 * noise(z / 3.1, 7), m = smooth(-11.5, -7.5, u) * smooth(16, 10, u) * smooth(-4, -1, z); if (!m) return 0; const at = [0, 0]; toPath(x, z, at); return Math.sign(at[1]) === ours ? m : 0; };
  const barLevel = new Float32Array(gn * gn); { const was = new Float32Array(rocks.length / 8); for (let i = 0; i < rocks.length; i += 8) was[i / 8] = ground(rocks[i], rocks[i + 2]); const at = [0, 0];
    for (let j = 0; j < gn; j++) { const z = z0 + j * gd; if (z < 5 || z > 21) continue; for (let i = 0; i < gn; i++) { const x = gx0 + i * gd; if (x * fl < -14 || x * fl > 18) continue; const c = toPath(x, z, at); if (Math.sign(at[1]) !== ours) continue; const k = Math.min(path.length / 4 - 2, Math.floor(at[0])) * 4, t = at[0] - k / 4, y = mix(path[k + 2], path[k + 6], t), e = Math.max(0, c - mix(path[k + 3], path[k + 7], t)), o = j * gn + i, old = dec(G[o]);
      const bar = y + 0.24 + 0.07 * e + 0.17 * Math.max(0, e - 1.8) + 0.05 * noise(x * fl / 2.3, z / 2.3) * smooth(0.2, 1.2, e), h = mix(old, Math.min(old, bar), open(x, z) * smooth(8.4, 11.5, z)); if (old - h > 0.004) G[o] = Math.round((h - P.ylo) / P.yk); if (e < 9 && h - y < 1.3) barLevel[o] = y; } }
    for (let i = 0; i < rocks.length; i += 8) rocks[i + 1] -= was[i / 8] - ground(rocks[i], rocks[i + 2]); }

  // the water's level, a little way beyond its edge and over the bar: for wet margins, bed and snow
  const LN = 512, lvl = new Uint16Array(LN * LN * 4), H = THREE.DataUtils.toHalfFloat; for (let j = 0; j < LN; j++) for (let i = 0; i < LN; i++) { let s = 0, c = 0; for (const o of [0, 1, n, n + 1]) { const w = W[(j * 2) * n + i * 2 + o]; if (w) { s += dec(w); c++; } } const o4 = (j * LN + i) * 4; if (c) { lvl[o4] = H(s / c); lvl[o4 + 1] = H(1); lvl[o4 + 2] = H(dec(G[j * gn + i]) - s / c); } else { const y = barLevel[j * gn + i]; if (y) { lvl[o4] = H(y); lvl[o4 + 1] = H(1); lvl[o4 + 2] = H(dec(G[j * gn + i]) - y); } } }
  const level = new THREE.DataTexture(lvl, LN, LN, THREE.RGBAFormat, THREE.HalfFloatType); level.magFilter = level.minFilter = THREE.LinearFilter; level.needsUpdate = true; const rect = new THREE.Vector4(x0 - d / 2, z0 - d / 2, 1 / S, 0);
  const flow = new THREE.DataTexture(F, n, n); flow.magFilter = THREE.LinearFilter; flow.minFilter = THREE.LinearMipmapLinearFilter; flow.generateMipmaps = true; flow.needsUpdate = true; const LV = /* glsl */`uniform sampler2D tLevel; uniform vec4 uLevel;
/** height over the creek's surface; large where there is no creek */ float overWater(vec3 p){ vec2 q = (p.xz - uLevel.xy) * uLevel.z; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return 99.; vec2 e = textureLod(tLevel, q, 0.).rg; return e.y > .5 ? p.y - e.x / e.y : 99.; }`;

  // blocks of 4 m along the channel, outside the shared mesh's finest ring, that get a fine mesh of their own
  const B = 4, HALF = 24, blocks = new Set<string>(); for (let bz = Math.floor(z0 / B); bz < (z0 + S) / B; bz++) for (let bx = Math.floor(x0 / B); bx < (x0 + S) / B; bx++) { const cx = (bx + 0.5) * B, cz = (bz + 0.5) * B; if (Math.max(Math.abs(cx), Math.abs(cz)) < HALF || bx * B < x0 + 2 || bz * B < z0 + 2 || (bx + 1) * B > x0 + S - 2 || (bz + 1) * B > z0 + S - 2) continue; if (toPath(cx, cz) < 7.5) blocks.add(`${bx},${bz}`); }
  const isHole = (x: number, z: number) => blocks.has(`${Math.floor(x / B)},${Math.floor(z / B)}`); const cellAt = (m: number) => m <= 24.01 ? 0.25 : m <= 48.01 ? 0.5 : m <= 96.01 ? 1 : 2;

  const def: BiomeDef = {
    id: 'creek', radius: 1200, snowDepth: 0.2, blend: 24, canopy: [0.55, 16], reliefs: ['creek/land.rlf.gz'],
    height: (x, z, r) => r[0].at(fl * x, z),
    carve(x, z, h) { if (!inside(x, z)) return h; const e = Math.min(x - x0, z - z0, x0 + S - 0.5 - x, z0 + S - 0.5 - z); return mix(h, ground(x, z), smooth(0, 10, e)); },
    hole: (ax, az, bx, bz) => isHole((ax + bx) / 2, (az + bz) / 2),
    layers: ['ground_grass', 'ground_pebbles', 'ground_moss', 'ground_forest', 'ground_rock', 'ground_gravel', 'ground_dry_grass'],
    look: [{ tint: [0.95, 1, 0.85] }, { size: 0.8 }, { tint: [0.8, 0.9, 0.7] }, {}, {}, { tint: [0.8, 0.78, 0.74] }, { tint: [0.52, 0.58, 0.38] }],
    uniforms: { tLevel: { value: level }, uLevel: { value: rect } }, snowCut: `${LV}\nfloat bankAt(vec3 p){ return 1. - smoothstep(.3, 1.4, overWater(p)); }\nfloat snowCut(vec2 xz){ vec2 q = (xz - uLevel.xy) * uLevel.z; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return 1.; vec4 e = textureLod(tLevel, q, 0.); return e.y > .02 ? mix(1., smoothstep(-.03, .16, e.z / e.y), smoothstep(.0, .5, e.y)) : 1.; }`,
    splat: /* glsl */`
      float ow = overWater(s.p), bank = 1. - smoothstep(.12, .75, ow + (s.fine.y - .5) * .7); float way = smoothstep(.15, -.2, s.path + (s.fine.y - .5) * .5);
      w[0] = 1.1 * smoothstep(.25, .6, s.wide.w + (s.mid.x - .5) * .5) * (1. - bank); w[1] = bank * 2.6; w[2] = smoothstep(.45, .72, s.mid.y * .6 + s.fine.x * .45) * (1. - bank * .8); w[3] = 1.2 * smoothstep(.85, .35, s.wide.w) * (1. - bank); float steep = s.slope + (s.fine.x - .5) * .16 + (s.mid.w - .5) * .22 + (s.tiny.x - .5) * .06; w[4] = smoothstep(.27, .46, steep) * 2.4 * (1. - bank); w[6] = w[0] * smoothstep(.4, .74, s.mid.z * .42 + s.big.x * .28 + s.fine.w * .3) * 1.25; w[5] = way * 2.8 + bank * smoothstep(.5, .7, s.fine.z) * 2.2;
      float bare = smoothstep(.3, .75, s.near.z + (s.fine.y - .5) * .6 + (s.fine.w - .5) * .3) * (1. - way); w[0] *= 1. - bare; w[2] *= 1. - bare; w[3] += bare * 1.5; w[6] = w[6] * (1. - bare) + max(bare * .8, s.near.y * .35 * smoothstep(.4, .62, s.fine.x)); float thin = smoothstep(.44, .62, s.mid.x * .6 + s.fine.y * .4 + .30 * smoothstep(1.1, .55, ow)) * smoothstep(1.3, .95, ow) * (1. - way); w[0] *= 1. - .75 * thin; w[2] *= 1. - .8 * thin; w[1] += thin * .8 * smoothstep(.35, .6, s.fine.z); w[6] += thin * .35; // the bar's old gravel shows through the turf
      w[5] += thin * 1.3 + bare * smoothstep(.5, .7, s.fine.z) * 1.6 + .9 * smoothstep(.2, .3, steep) * smoothstep(.42, .3, steep) * smoothstep(.4, .6, s.tiny.z) * (1. - bank);`,
    paintNear(x, z, out, at) { out[1] = 1 - tall(x, z, at); out[2] = Math.max(worn(x, z, at.house), trail(x, z, at.plot)); out[3] = at.path < 0.4 ? 0.7 : out[2] * 0.6; },
    tweak: /* glsl */`
      { // from afar a mountain meadow is tussocks, herbs and low bushes, each with a sunny and a dark side; seen flat it looks like felt
        float far = smoothstep(24., 55., s.dist) * (1. - smoothstep(500., 900., s.dist)) * smoothstep(.34, .2, s.slope) * smoothstep(.02, .5, s.path) * (1. - bankAt(s.p));
        if (far > .01) {
          vec2 a1 = mat2(.8, .6, -.6, .8) * q / 13.7 + .23; vec4 t1 = texture2D(uGNoise, a1), tx = texture2D(uGNoise, a1 + vec2(.012, 0.)), tz = texture2D(uGNoise, a1 + vec2(0., .012));
          float bush = smoothstep(.57, .66, t1.x + (s.mid.w - .5) * .22), herb = smoothstep(.42, .62, t1.z * .55 + s.tiny.z * .45);
          vec2 gr = vec2(t1.x - tx.x, t1.x - tz.x) * 5. * bush + (vec2(t1.w - tx.w, t1.w - tz.w)) * 2.6;
          vec3 c = g.albedo * mix(.72, 1.16, herb); c = mix(c, c * vec3(1.12, 1., .72), smoothstep(.5, .68, t1.y)); c = mix(c, vec3(.030, .052, .018) * (.7 + .8 * s.tiny.x), bush * .85);
          g.albedo = mix(g.albedo, c, far * (1. - .8 * g.snow)); g.n = normalize(g.n + vec3(gr.x, 0., gr.y) * far * (1. - .5 * g.snow)); g.ao *= 1. - .3 * far * bush; g.snow *= 1. - .45 * far * bush * smoothstep(.4, .7, s.tiny.y);
        }
      }
      if (ow2 < 50.) { float n1 = (s.fine.x - .5) * .16; float wb = smoothstep(.17, .03, ow2 + n1), un = smoothstep(.015, -.03, ow2); vec3 bc, bo; vec2 bn; if (un > 0.) { gLayer(1, s, dx, dy, bc, bn, bo); bc *= mix(vec3(1.), vec3(.95, .9, .62), smoothstep(.35, .7, s.fine.w)); g.albedo = mix(g.albedo, bc, un); g.n = normalize(mix(g.n, n + vec3(bn.x, 0., bn.y) * 1.3, un)); g.snow *= 1. - un; g.ao = mix(g.ao, bo.r, un); } g.albedo *= mix(1., .48, wb * (1. - g.snow)); g.rough = mix(g.rough, .32, wb * (1. - g.snow)); g.puddle *= 1. - un; }`.replace(/ow2/g, 'overWater(s.p)'),
    way: () => drive, footpath: 0.6,
    scatter: [
      { plants: ['fir_a', 'fir_b', 'fir_c', 'fir_d', 'pine_d'], share: [1, 1, 1, 0.8, 0.35], spacing: 5.2, to: 150, from: 14, house: 8, path: 2.6, scale: [0.62, 1.1], lean: 2, solid: 0.3, crown: true, slope: 1, density: (x, z, p) => airy(x, z) * trees(x, z, p.r) * free(x, z, 2.8) * (1 - 0.85 * aspens(x, z)) },
      { plants: ['aspen_a', 'aspen_b', 'aspen_c'], share: [1, 1, 0.8], spacing: 3.6, to: 120, from: 13, house: 7, path: 2, scale: [0.6, 1.05], lean: 3, solid: 0.2, crown: true, slope: 0.8, density: (x, z, p) => 0.8 * airy(x, z) * (1 - open(x, z)) * aspens(x, z) * smooth(2.6, 4.2, toPath(x, z)) * free(x, z, 2.3) * (1 - 0.8 * corridor(x, z)) },
      { plants: ['fir_a', 'fir_b', 'fir_c', 'pine_a'], share: [1, 1, 1, 0.3], spacing: 8, from: 150, to: 620, scale: [0.7, 1.15], crown: true, slope: 1.3, density: (x, z) => 0.88 * (1 - corridor(x, z)) },
      // the open ground up the valley: junipers and small groups of low firs, so that it is a clearing and not a lawn
      { plants: ['juniper_c', 'juniper_b', 'fir_d'], share: [1, 0.5, 0.5], spacing: 6.5, from: 34, to: 330, house: 16, path: 2.5, scale: [0.4, 0.95], lean: 6, slope: 1.2, solid: 0.5, density: (x, z, p) => 0.75 * smooth(-0.02, 0.3, noise(x / 23 - 8, z / 23 + 2)) * (1 - trees(x, z, p.r)) * smooth(3.5, 6, toPath(x, z)) * free(x, z, 2) },
      // the steep bank behind the bench: rocks and bushes hold it
      { plants: ['rock_a', 'rock_b', 'rock_c', 'boulder_d'], share: [1, 1, 1, 1.6], spacing: 1.7, from: 12, to: 85, house: 3, path: 0.8, scale: [0.4, 1.25], lean: 24, sink: 0.35, slope: 2.4, solid: 0.6, density: (x, z, p) => 0.55 * (1 - open(x, z)) * smooth(0.5, 0.8, p.slope) * smooth(-0.1, 0.25, noise(x / 7, z / 7 + 4)) * smooth(2.8, 4, toPath(x, z)) },
      { plants: ['shrub_berry_b', 'shrub_manzanita', 'juniper_c'], share: [1, 0.7, 0.35], spacing: 1.9, from: 12, to: 85, house: 3, path: 1, scale: [0.45, 0.95], slope: 2.2, density: (x, z, p) => 0.6 * (1 - open(x, z)) * smooth(0.45, 0.7, p.slope) * smooth(-0.1, 0.3, noise(x / 6 + 9, z / 6)) * smooth(2.8, 4, toPath(x, z)) * free(x, z, 1.3) },
      { plants: ['fir_a', 'fir_b', 'fir_c', 'fir_d'], spacing: 6.5, from: 58, to: 420, path: 3, scale: [0.3, 0.72], crown: true, slope: 1.3, solid: 0.4, density: (x, z) => 0.8 * smooth(0.16, 0.34, noise(x / 31 + 5, z / 31 - 9)) * smooth(0.25, 0.7, corridor(x, z)) * smooth(4, 7, toPath(x, z)) * free(x, z, 2) },
      { plants: ['fir_a', 'fir_b', 'fir_c'], spacing: 11, from: 620, to: 1190, scale: [0.8, 1.2], slope: 1.3, shadow: false, density: () => 0.8 },
      { plants: ['fir_d', 'sapling_a', 'sapling_b', 'sapling_c', 'sapling_d'], spacing: 4.4, to: 170, house: 4, path: 1.6, scale: [0.5, 1.1], density: (x, z, p) => 0.34 * airy(x, z) * (1 - open(x, z)) * smooth(0, 0.35, noise(x / 11 + 3, z / 11)) * smooth(2.6, 4, toPath(x, z)) * free(x, z, 1.4) },
      { plants: ['deadwood_log_a', 'deadwood_log_b'], spacing: 8, to: 60, house: 4.5, path: 1.6, scale: [0.8, 1.25], sink: 0.05, solid: 0.5, density: (x, z, p) => (1 - open(x, z)) * (0.08 + 0.4 * trees(x, z, p.r)) * smooth(2.4, 3.4, toPath(x, z)) * (1 - 0.7 * p.view) },
      { plants: ['stump_a', 'stump_b'], spacing: 11, to: 60, house: 4, path: 1, scale: [0.8, 1.2], sink: 0.03, solid: 0.35, density: (x, z, p) => 0.3 * trees(x, z, p.r) },
      { plants: ['boulder_d'], spacing: 7, to: 200, house: 4, path: 1.2, scale: [0.5, 2], lean: 12, sink: 0.24, solid: 0.7, density: (x, z, p) => { const c = toPath(x, z); return (0.1 + 0.34 * smooth(9, 4, c)) * smooth(2.8, 3.6, c) * (1 - 0.6 * p.view) * (1 - open(x, z)); } },
      { plants: ['river_stone_a', 'river_stone_b', 'river_stone_d', 'rock_a', 'rock_c'], share: [1, 1, 0.7, 0.4, 0.3], spacing: 0.62, to: 46, house: 3, scale: [0.6, 1.5], lean: 14, sink: 0.05, cover: true, density: (x, z, p) => { const c = toPath(x, z); if (c > 5.5 && !open(x, z)) return 0; const w = over(x, z, p.h); return w < 0.02 || w > 1.15 ? 0 : 0.42 * smooth(0.75, 0.3, w) + 0.11 * open(x, z) * smooth(1.15, 0.8, w) * smooth(-0.1, 0.3, noise(x / 2.4 + 6, z / 2.4)); } },
      { plants: ['fern_a', 'fern_b', 'fern_c'], share: [1, 1, 0.8], spacing: 1, to: 46, house: 1, path: 0.4, scale: [0.6, 1.2], lean: 6, cover: true, density: (x, z, p) => (1 - open(x, z)) * dry(x, z, p.h, 0.35) * smooth(0.05, 0.3, noise(x / 6.5, z / 6.5) - 0.1 + 0.3 * trees(x, z, p.r)) * 0.75 },
      { plants: ['shrub_berry_a', 'shrub_berry_b'], spacing: 1.8, to: 110, house: 1.2, path: 0.6, scale: [0.6, 1.2], density: (x, z, p) => (1 - open(x, z)) * off(x, z) * dry(x, z, p.h, 0.3) * 0.5 * smooth(0.12, 0.36, noise(x / 8 - 5, z / 8 + 3)) * (1 - 0.6 * p.view) },
      { plants: ['grass_green_a', 'grass_green_b', 'grass_green_c'], share: [1, 1.2, 0.9], spacing: 0.4, to: 42, house: 0.25, path: 0.05, scale: [0.55, 1.1], lean: 5, cover: true, shadow: false, size: (x, z, p) => 0.5 + 0.55 * tall(x, z, p) - 0.12 * open(x, z), density: (x, z, p) => kept(x, z, p) * (0.35 + 0.65 * tall(x, z, p)) * sward(x, z, p.h) * clamp(1.05 - 0.75 * trees(x, z, p.r) + 0.25 * noise(x / 4, z / 4)) },
      { plants: ['grass_tall_a', 'grass_tall_b'], spacing: 0.75, to: 70, house: 1.6, path: 0.4, scale: [0.5, 0.95], lean: 6, cover: true, density: (x, z, p) => { const w = over(x, z, p.h); return dry(x, z, p.h, 0.1) * (0.55 * smooth(1.1, 0.25, w) + 0.6 * drift(x, z, 20) * tall(x, z, p)) * kept(x, z, p) * off(x, z) * (1 - 0.7 * p.view) * (1 - open(x, z)); } },
      { plants: ['grass_short_a', 'grass_short_b', 'grass_green_b'], share: [1, 1, 0.3], spacing: 0.33, to: 26, house: 0.12, path: 0.02, scale: [0.5, 0.95], lean: 6, cover: true, shadow: false, density: (x, z, p) => 0.85 * (1 - tall(x, z, p)) * kept(x, z, p) * sward(x, z, p.h) },
      { plants: ['rock_a', 'rock_b', 'rock_c', 'boulder_d'], share: [1, 1, 1, 0.7], spacing: 1.9, to: 48, house: 1.3, path: 0.4, scale: [0.28, 0.8], lean: 16, sink: 0.3, density: (x, z, p) => (1 - open(x, z)) * dry(x, z, p.h, 0.3) * kept(x, z, p) * 0.3 * drift(x, z, 55) },
      { plants: ['flowers_lupine', 'flowers_daisy', 'flowers_yellow'], share: [1.1, 1, 0.8], spacing: 0.62, to: 42, house: 0.6, path: 0.2, scale: [0.65, 1.15], cover: true, shadow: false, density: (x, z, p) => (1 - 0.8 * open(x, z)) * dry(x, z, p.h, 0.25) * kept(x, z, p) * (0.07 + 0.62 * drift(x, z, 0)) * (0.25 + 0.75 * tall(x, z, p)) * (1 - trees(x, z, p.r)) },
      { plants: ['moss_clump', 'pine_litter', 'leaf_litter_aspen'], share: [1, 0.6, 0.6], spacing: 1.2, to: 32, house: 0.2, path: 0.5, scale: [0.7, 1.2], cover: true, shadow: false, density: (x, z, p) => dry(x, z, p.h, 0.12) * (0.15 + 0.5 * trees(x, z, p.r)) },
    ],
    ground: s => s === 'winter' ? SNOWY.clone() : groundColor(['ground_grass', 2], ['ground_moss', 1], ['ground_forest', 1]), horizon: s => s === 'winter' ? new THREE.Color(0.75, 0.78, 0.84) : new THREE.Color(0.62, 0.7, 0.64),
    sunAzimuth: h => ({ morning: 118, noon: NOON * 180 / Math.PI, golden: 240, dusk: 255, night: 150 })[h], build,
  };
  /** Height over the creek's surface nearby; large away from it. */
  function over(x: number, z: number, h: number) { const at = [0, 0]; const c = Math.abs(toPath(x, z, at)); if (c > 12 || !inside(x, z)) return 9; const k = Math.min(path.length / 4 - 1, Math.round(at[0])) * 4; return c > path[k + 3] + (open(x, z) ? 9 : 1.6) ? 9 : h - path[k + 2]; }
  const dry = (x: number, z: number, h: number, by: number) => smooth(by, by + 0.18, over(x, z, h));
  /** How tall the grass may grow: short on the open strip, so that the water stays in view from the rooms. */
  const tall = (x: number, z: number, p: { house: number; path: number }) => grown(x, z, p.house, p.path) * (1 - open(x, z));
  /** Where grass stands near the water: to the edge on the steep bank, thinning out in patches over the gravel of the bar. */
  const sward = (x: number, z: number, h: number) => dry(x, z, h, 0.14) * mix(1, smooth(0.3, 0.75, over(x, z, h) + 0.4 * noise(x / 1.6, z / 1.6)), open(x, z));
  /** The hero view from the far bank, and the home it was found for. */
  let seen: { id: string; v: Found | null; out: { eye: P3; look: P3; fov: number } | null; lo: P3; hi: P3 } | null = null;
  const NOON = 165 * Math.PI / 180;
  /** 0 where something tall would stand between that view and the home, or put its foreground into the shade at noon. */
  const free = (x: number, z: number, crown: number) => seen?.v && (before(seen.v, seen.lo, seen.hi, x, z, crown) || crown > 1.8 && shades(seen.v, [Math.sin(NOON), -Math.cos(NOON)], 13, x, z, crown)) ? 0 : 1;
  /** Where a home's tour flies past: no tree within reach of its branches. World coordinates; found with a check of every tour, to be repeated when a tour or this planting changes. */
  const flown: Record<string, [number, number][]> = { 'c3-20-court': [[11.4, 9.1]], 'c4-20-hamlet': [[15.9, 2.6], [11.5, -14.3]], 'c5-20-retreat': [[16.6, -11.5], [0.2, -16.7], [11.6, -15.8], [4.2, -19.9]] };
  const airy = (x: number, z: number) => seen && flown[seen.id]?.some(([a, b]) => Math.hypot(x - a, z - b) < 1.6) ? 0 : 1;
  /** 0 right in front of the lens. */
  const off = (x: number, z: number) => seen?.v ? smooth(2.2, 3.6, Math.hypot(x - seen.v.eye[0], z - seen.v.eye[2])) : 1;
  function hero(home: Home) {
    const d = home.design; if (seen?.id !== d.id) { const lo = [...home.info.lo] as P3, hi = [...home.info.hi] as P3, v = d.hero ? bankView({ eye: d.hero.eye as P3, look: d.hero.look as P3, lo, hi, ground, water: waterAt }) : null; seen = { id: d.id, lo, hi, v, out: v && { eye: v.eye, look: v.look, fov: v.fov } }; }
    return seen!.out;
  }
  /** The way people walk to the water, in front of the house. */
  const trail = (x: number, z: number, plot: Plot) => trodden(x, z, [plot.door.x, plot.door.z], [-4 * fl, 15]);
  /** 0 where feet keep the ground bare. */
  const kept = (x: number, z: number, p: Place) => (1 - trail(x, z, p.plot)) * (1 - 0.85 * worn(x, z, p.house));
  /** Aspens stand in groups on the damp ground near the water. */
  const aspens = (x: number, z: number) => smooth(0.12, 0.3, noise(x / 27 + 11, z / 27 - 4) + 0.12 * smooth(26, 8, toPath(x, z)));
  /** Open ground up the valley, towards the peak: 0 closed forest, 1 open. */
  function corridor(x: number, z: number) { x *= fl; const r = Math.hypot(x, z); if (x > 0 || z > 0) return 0; const b = Math.atan2(-x, -z) * 180 / Math.PI; return smooth(26, 14, Math.abs(b - 43 + 7 * noise(r / 60, 3))) * smooth(520, 200, r); }
  function trees(x: number, z: number, r: number) { const c = toPath(x, z); const open = Math.max(corridor(x, z), smooth(6.5, 4, c), smooth(34, 22, r + 9 * noise(x / 13, z / 13)) * (z > 4 ? 1 : 0.8)); return clamp(0.8 * (1 - open) * (0.8 + 0.9 * noise(x / 21, z / 21)), 0, 1); }

  function meshLand(e: BuildEnv) { // finer ground along the channel
    const k = 16, w = k + 1, c = B / k; const h = (x: number, z: number) => e.terrain.height(x, z);
    const g = new THREE.BufferGeometry(); const pos: number[] = [], nor: number[] = [], idx: number[] = [];
    for (const key of blocks) { const [bx, bz] = key.split(',').map(Number), ax = bx * B, az = bz * B, base = pos.length / 3; const near = Math.max(Math.abs(ax + B / 2), Math.abs(az + B / 2)); void near; const edge = (nx: number, nz: number) => blocks.has(`${bx + nx},${bz + nz}`) ? 0 : cellAt(Math.max(Math.abs(ax + B / 2 + nx * B / 2), Math.abs(az + B / 2 + nz * B / 2)) + 0.02); const eW = edge(-1, 0), eE = edge(1, 0), eN = edge(0, -1), eS = edge(0, 1);
      const Y = (i: number, j: number) => { const x = ax + i * c, z = az + j * c; const along = (cell: number, horiz: boolean) => { const v = horiz ? x : z, a = Math.floor(v / cell + 1e-6) * cell, t = (v - a) / cell; return horiz ? mix(h(a, z), h(a + cell, z), t) : mix(h(x, a), h(x, a + cell), t); }; if (i === 0 && eW > c) return along(eW, false); if (i === k && eE > c) return along(eE, false); if (j === 0 && eN > c) return along(eN, true); if (j === k && eS > c) return along(eS, true); return h(x, z); };
      for (let j = 0; j <= k; j++) for (let i = 0; i <= k; i++) { const x = ax + i * c, z = az + j * c; pos.push(x, Y(i, j), z); const nx = (h(x - c, z) - h(x + c, z)) / (2 * c), nz = (h(x, z - c) - h(x, z + c)) / (2 * c), q = 1 / Math.hypot(nx, 1, nz); nor.push(nx * q, q, nz * q); } for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const a = base + j * w + i; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); g.computeBoundingSphere(); const m = new THREE.Mesh(g, e.terrain.material); m.receiveShadow = true; m.castShadow = false; m.userData = { cat: 'land' }; m.name = 'land:creek'; return m;
  }
  function meshWater(mat: THREE.Material, grab: Grab) { // 0.25 m cells wherever the flow reached, in pieces of 16 m
    const out = new THREE.Group(); out.name = 'creek'; const st = 2, C = 128, uv = [0, 0]; const y = (i: number, j: number) => { const w = W[Math.min(n - 1, j) * n + Math.min(n - 1, i)]; return w ? dec(w) : NaN; };
    for (let cj = 0; cj < n; cj += C) for (let ci = 0; ci < n; ci += C) {
      const id = new Map<number, number>(), pos: number[] = [], nor: number[] = [], pa: number[] = [], idx: number[] = []; const at = (i: number, j: number) => { const key = j * n + i; let v = id.get(key); if (v !== undefined) return v; v = pos.length / 3; id.set(key, v); const x = x0 + i * d, z = z0 + j * d, h = y(i, j); pos.push(x, h, z); const s = (a: number) => Number.isNaN(a) ? h : a; const nx = (s(y(i - 2, j)) - s(y(i + 2, j))) / (4 * d), nz = (s(y(i, j - 2)) - s(y(i, j + 2))) / (4 * d), q = 1 / Math.hypot(nx, 1, nz); nor.push(nx * q, q, nz * q); toPath(x, z, uv); pa.push(uv[0], uv[1]); return v; };
      for (let j = cj; j < Math.min(cj + C, n - st); j += st) for (let i = ci; i < Math.min(ci + C, n - st); i += st) { const a = W[j * n + i], b = W[j * n + i + st], c = W[(j + st) * n + i], e = W[(j + st) * n + i + st]; if (!a || !b || !c || !e) continue; const A = at(i, j), Bq = at(i + st, j), Cq = at(i, j + st), E = at(i + st, j + st); idx.push(A, Cq, Bq, Bq, Cq, E); }
      if (!idx.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('along', new THREE.Float32BufferAttribute(pa, 2)); g.setIndex(idx); g.computeBoundingSphere(); out.add(waterMesh(g, mat, grab));
    } return out;
  }
  function breaks() { // where the water falls or hits a stone: white, fast, and lower just downstream
    const o: number[] = []; for (let j = 6; j < n - 6; j += 3) for (let i = 6; i < n - 6; i += 3) { const k = j * n + i; if (!W[k]) continue; const f = F[k * 4 + 2] / 255; if (f < 0.42) continue; const vx = (F[k * 4] / 255 - 0.5) * 8, vz = (F[k * 4 + 1] / 255 - 0.5) * 8, sp = Math.hypot(vx, vz); const a = Math.round(i - vx / (sp + 0.01) * 4), b = Math.round(j - vz / (sp + 0.01) * 4), up = W[b * n + a]; if (!up) continue; const drop = (up - W[k]) * P.yk; const s = clamp((drop - 0.05) * 3.2) * clamp(f * 1.3) + clamp(sp - 1.6, 0, 1) * 0.15; const x = x0 + i * d, z = z0 + j * d; if (s < 0.16 || Math.hypot(x, z) > 62) continue; o.push(x, dec(W[k]), z, vx, vz, clamp(s)); } return o;
  }
  async function build(e: BuildEnv) {
    const { ctx, group } = e; const r = ctx.renderer; const grab = new Grab(() => settings(ctx).mirror > 0), around = new Around(256); around.at(new THREE.Vector3(-8 * fl, 0.4, 14.5));
    const mat = openWater({ key: 'creek', grab, around, absorb: new THREE.Vector3(0.42, 0.16, 0.22), scatter: new THREE.Vector3(0.012, 0.030, 0.024), uniforms: { tFlow: { value: flow }, uLevel: { value: rect } }, vertexPars: 'attribute vec2 along; varying vec2 vAlong;', vertex: 'vAlong = along;',
      pars: 'uniform sampler2D tFlow; uniform vec4 uLevel; varying vec2 vAlong;', surf: /* glsl */`
        vec2 fq = ( p - uLevel.xy ) * uLevel.z; vec4 f = textureLod( tFlow, fq, 0. ); vec2 v0 = ( f.rg - .5 ) * 8., v = mix( ( textureLod( tFlow, fq, 3.6 ).rg - .5 ) * 8., v0, .08 ); float sp = length( v0 ), sv = min( 1.6, length( v ) ), fo = f.b; w.depth = f.a * 1.5 - .3; w.speed = sp; float nz = texture2D( uRipple, p * .13 ).w * .18; float t = uTime;
        // two copies of the pattern ride with the current and take turns, so that it moves without stretching away; carried by the smooth part of the current, or eddies would comb the foam into hair
        float T = mix( 1.2, .4, clamp( length( v ) / 1.3, 0., 1. ) ), q0 = fract( t / T + nz ), q1 = fract( t / T + nz + .5 ), a0 = 1. - abs( 2. * q0 - 1. ), a1 = 1. - a0; vec2 p0 = p - v * ( q0 - .5 ) * T, p1 = p - v * ( q1 - .5 ) * T + vec2( 3.7, 1.9 ); float nn = inversesqrt( a0 * a0 + a1 * a1 );
        float amp = .018 + .15 * smoothstep( .1, 1.7, sp ) + .16 * fo; vec4 r0 = texture2D( uRipple, p0 * .55 ), r1 = texture2D( uRipple, p1 * .55 ); vec4 s0 = texture2D( uRipple, p0 * 1.7 + .2 ), s1 = texture2D( uRipple, p1 * 1.7 + .2 ); vec4 b = ( r0 * a0 + r1 * a1 ) * nn, c = ( s0 * a0 + s1 * a1 ) * nn;
        w.slope = ( b.xy * .75 + c.xy * .55 ) * amp + rippleAt( p, uWaterWind * .3, t, .8, .012 ).xy; w.var = max( 0., b.z + c.z - dot( b.xy, b.xy ) - dot( c.xy, c.xy ) ) * amp * amp * .4;
        // white water
        vec4 fa = texture2D( uFoam, p0 * .8 ), fb = texture2D( uFoam, p1 * .8 ), fc = texture2D( uFoam, p0 * 2.3 ), fd = texture2D( uFoam, p1 * 2.3 ); float clump = ( fa.r * a0 + fb.r * a1 ), fine = ( fc.g * a0 + fd.g * a1 ); vec2 sa = vec2( vAlong.y * .55, vAlong.x * .55 ); float streak = texture2D( uFoam, sa - vec2( 0., sv * ( q0 - .5 ) * T * .55 ) ).b * a0 + texture2D( uFoam, sa - vec2( 0., sv * ( q1 - .5 ) * T * .55 ) + .43 ).b * a1;
        float pat = mix( clump * .75 + fine * .35, streak * .75 + fine * .35, smoothstep( 1.3, 2.4, sp ) * .6 ) + b.w * .05; float edge = smoothstep( .10, .01, w.depth ) * smoothstep( .25, .9, sp ) * .35; float cov = clamp( fo * 1.15 + edge, 0., 1. ); w.foam = smoothstep( 0., .5, pat * ( .8 + .4 * texture2D( uFoam, p0 * .27 + .1 ).r ) + ( fc.r * a0 + fd.r * a1 - .4 ) * .22 - ( 1. - cov * 1.45 ) * .82 ) * smoothstep( .02, .12, cov );
        w.slope += waterRings( p, t, uRain ) * .3 * ( 1. - w.foam );
        if ( uSnow > .02 ) { // shelves of ice from the banks and round the stones, snow on them
          float e = w.depth + sp * .30 + texture2D( uRipple, p * .22 ).w * .035 + texture2D( uRipple, p * .9 + .3 ).w * .012; float lim = .30 * uSnow; w.ice = smoothstep( lim, lim - .02, e ); if ( w.ice > 0. ) { float rim = smoothstep( lim - .13, lim - .02, e + texture2D( uRipple, p * 1.3 ).w * .012 ); w.iceCol = mix( vec3( .85, .88, .93 ), vec3( .34, .43, .47 ), rim * .85 ); w.slope = mix( w.slope, b.xy * .03 - vec2( 0. ), w.ice ); w.foam *= 1. - w.ice; } }` });
    const waters = meshWater(mat, grab), land = meshLand(e), stones = await Stones.make({ v: P.stones, ico: [P.ico1, P.ico2, P.ico3, P.ico4] }, rocks, { level: { tex: level, rect }, moss: 0.42 }); const far = await loadBackdrop('creek', { mirrored }); const spray = sprayMesh(breaks()); group.add(land, waters, stones.group, far.group, spray);
    const last = new THREE.Vector3(), lastC = new THREE.Color(); let wait = 0, first = true;
    const big: number[] = []; for (let i = 0; i < rocks.length; i += 8) { const r = Math.max(rocks[i + 3], rocks[i + 5]), h = rocks[i + 1] + rocks[i + 4] - ground(rocks[i], rocks[i + 2]); if (r > 0.35 && h > 0.3) big.push(rocks[i], rocks[i + 2], r * 0.9, h); }
    return {
      hero, obstacles: () => big,
      waterAt, setHome(p: any) { void p; stones.setHome(ctx.home()); around.request(); first = true; },
      update(dt: number, c: any) { far.update(r, c); wait -= dt; const moved = last.distanceToSquared(c.sunDir) > 1e-5 || Math.abs(lastC.r - c.sun.r) + Math.abs(lastC.b - c.sun.b) + Math.abs((lastC as any).s - c.snow) > 0.02; if (moved && !around.pending && wait <= 0) { last.copy(c.sunDir); lastC.copy(c.sun); (lastC as any).s = c.snow; around.request(); wait = 0.4; } around.step(r, ctx.scene, [waters, spray], first ? 6 : 1); if (!around.pending) first = false; },
      dispose() { far.dispose(); stones.dispose(); land.geometry.dispose(); waters.children.forEach(m => (m as THREE.Mesh).geometry.dispose()); mat.dispose(); spray.geometry.dispose(); (spray.material as THREE.Material).dispose(); grab.dispose(); around.dispose(); level.dispose(); flow.dispose(); },
    };
  }
  void fbm; void shared; return def;
}
