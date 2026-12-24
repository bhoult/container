// A lake among mountains: the house on a low point with pines behind it, water in front and on the west side, peaks across.
// Shore, stones and mountains are baked (assets-src/water).
import * as THREE from 'three';
import { loadGLB } from '../../engine-assets';
import { lit } from '../../engine/lighting';
import { settings } from '../../engine/quality';
import { loadBackdrop } from '../mountains';
import { clamp, mix, noise, smooth } from '../noise';
import { drift, grown, worn } from '../bench';
import { flipList, flipRows, loadPack } from '../pack';
import { Stones } from '../stones';
import { Around, Grab, Mirror, MIRROR_GLSL, openWater, waterMesh } from '../water-surface';
import type { BiomeDef, BuildEnv } from './types';
import type { Place } from '../scatter';
import { groundColor, SNOWY } from './util';

/** 0 where the Retreat's tour flies past: no tree within reach of its branches. Found with a check of every tour, to be repeated when that tour or this planting changes. */
const airy = (x: number, z: number, p: Place) => p.plot.id === 'c5-20-retreat' && Math.hypot(x - 0.2, z + 16) < 1.6 ? 0 : 1;
/** `mirrored`: turned east to west, for homes whose best view looks north-east (side.ts). */
export async function lake(mirrored = false): Promise<BiomeDef> {
  const fl = mirrored ? -1 : 1;
  const P = await loadPack('lake/near.bin.gz'); const n: number = P.n, d: number = P.d, z0: number = P.z0, S = (n - 1) * d, L: number = P.level, x0: number = mirrored ? -P.x0 - S : P.x0; const G: Uint16Array = mirrored ? flipRows(P.ground, n) : P.ground, SH: Uint16Array = mirrored ? flipRows(P.shore, n) : P.shore;
  const inside = (x: number, z: number, m = 0) => x >= x0 + m && z >= z0 + m && x < x0 + S - m && z < z0 + S - m;
  const lin = (A: Uint16Array, x: number, z: number) => { const u = clamp((x - x0) / d, 0, n - 1.001), v = clamp((z - z0) / d, 0, n - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * n + i; return (A[o] * (1 - a) + A[o + 1] * a) * (1 - b) + (A[o + n] * (1 - a) + A[o + n + 1] * a) * b; };
  const ground = (x: number, z: number) => P.ylo + lin(G, x, z) * P.yk; /** metres from the water's edge, negative in the lake (up to 32) */ const shore = (x: number, z: number) => inside(x, z) ? (lin(SH, x, z) - 32768) / 1000 : reliefs[0] ? clamp((reliefs[0].at(fl * x, z) - L) * 3, -32, 32) : 32; // beyond the map: by height, or trees stand in the lake
  const half = new Uint16Array(n * n); for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat((SH[i] - 32768) / 1000); const tShore = new THREE.DataTexture(half, n, n, THREE.RedFormat, THREE.HalfFloatType); tShore.magFilter = tShore.minFilter = THREE.LinearFilter; tShore.needsUpdate = true; const rect = new THREE.Vector4(x0 - d / 2, z0 - d / 2, 1 / (n * d), L);
  const SG = /* glsl */`uniform sampler2D tShore; uniform vec4 uShore;
/** metres from the water's edge, negative in the lake; out of the map a value from the height */ float shoreAt(vec3 p){ vec2 q = (p.xz - uShore.xy) * uShore.z; vec2 e = smoothstep(vec2(0.), vec2(.04), q) * smoothstep(vec2(0.), vec2(.04), 1. - q); return mix((p.y - uShore.w) * 9., textureLod(tShore, clamp(q, 0., 1.), 0.).r, e.x * e.y); }`;
  const JETTY = { x: -5.5 * fl, z: 27, turn: 0.12 * fl };

  /** How closed the wood is: open round the house and towards the water, closed behind and on the far sides. */
  function trees(x: number, z: number, house: number) { const s = shore(x, z); const a = Math.atan2(x, -z), south = clamp(-Math.cos(a)), west = clamp(-Math.sin(a) * fl); const edge = 6 + 22 * Math.max(south, west * 0.75) + 4 * noise(x / 12, z / 12); return smooth(edge, edge + 6, house) * smooth(2.5, 6, s) * (0.8 + 0.5 * noise(x / 24, z / 24)); }
  const at = (w: number, by = 0.4) => smooth(by, by + 1, w);
  const def: BiomeDef = {
    id: 'lake', radius: 640, snowDepth: 0.2, blend: 22, canopy: [0.6, 17], reliefs: ['lake/land.rlf.gz'],
    height: (x, z, r) => r[0].at(fl * x, z),
    carve(x, z, h) { if (!inside(x, z)) return h; const e = Math.min(x - x0, z - z0, x0 + S - x, z0 + S - z); const s = shore(x, z); return mix(h, ground(x, z), smooth(0, 12, e) * smooth(15, 5, s)); },
    layers: ['ground_forest', 'ground_pebbles', 'ground_grass', 'ground_moss', 'ground_gravel', 'ground_mud', 'ground_dry_grass'],
    look: [{}, { size: 0.7 }, { tint: [0.95, 1, 0.85] }, { tint: [0.85, 0.9, 0.75] }, { tint: [0.85, 0.82, 0.76] }, { tint: [1.5, 1.4, 1.2] }, { tint: [0.9, 0.95, 0.75] }],
    uniforms: { tShore: { value: tShore }, uShore: { value: rect } }, snowCut: `${SG}\nfloat snowCut(vec2 xz){ return smoothstep(-.5, .5, shoreAt(vec3(xz.x, 0., xz.y))); }`,
    splat: /* glsl */`
      float sh = shoreAt(s.p), beach = 1. - smoothstep(2.2, 4.6, sh + (s.fine.y - .5) * 3. + (s.mid.x - .5) * 3.); float way = smoothstep(.15, -.2, s.path + (s.fine.y - .5) * .5), sunny = smoothstep(.35, .7, s.wide.w + (s.mid.x - .5) * .5) * (1. - beach);
      w[0] = 1.1 * (1. - beach); w[2] = sunny * 1.5; w[6] = sunny * smoothstep(.45, .7, s.mid.z * .5 + s.big.x * .35 + s.fine.w * .15) * 1.8; w[3] = smoothstep(.5, .74, s.mid.y * .6 + s.fine.x * .45) * (1. - beach) * .9;
      float trail = 1. - smoothstep(.35, .8, s.near.y * 4. + (s.fine.y - .5) * .5); way = max(way, trail * (1. - beach)); w[1] = beach * 2.2; w[4] = beach * smoothstep(.35, .7, s.fine.z * .7 + s.mid.w * .4) * 3. + way * 2.6; float bare = smoothstep(.3, .75, s.near.z + (s.fine.y - .5) * .6 + (s.fine.w - .5) * .3) * (1. - way); w[2] *= 1. - bare; w[3] *= 1. - bare; w[0] += bare * .8; w[6] = w[6] * (1. - bare) + bare * .8; w[4] += bare * smoothstep(.5, .7, s.fine.z) * 1.6; w[5] = beach * smoothstep(-2., -7., sh) * 4.;`,
    tweak: /* glsl */`{ float sh = shoreAt(s.p) + sin(uTime * .8 + s.p.x * .7) * .09 + (s.fine.x - .5) * .35; float over = s.p.y - uShore.w; float wb = smoothstep(.55, .1, sh) * step(over, .4), un = smoothstep(.02, -.02, over); g.albedo *= mix(1., .5, wb * (1. - g.snow)); g.albedo = mix(g.albedo, g.albedo * vec3(1.35, 1.25, .85), un); g.rough = mix(g.rough, .3, wb * (1. - g.snow)); g.puddle *= 1. - wb; g.snow *= 1. - un; }`,
    paintNear(x, z, out, at) { const t = clamp((z - 5) / (JETTY.z - 5)), px = mix(1.5, JETTY.x, smooth(0, 1, t)) + 0.5 * Math.sin(t * 7); out[1] = z > 4 && z < JETTY.z + 1 ? clamp(Math.abs(x - px) / 4) : 1; if (at) { out[2] = worn(x, z, at.house); out[3] = at.path < 0.4 ? 0.7 : out[2] * 0.6; } },
    way: () => [[60 * fl, -46, 1.4], [42 * fl, -30, 1.4], [28 * fl, -10, 1.4], [18 * fl, 4, 1.5], [11 * fl, 8.5, 1.4]], footpath: 0.6,
    scatter: [
      { plants: ['pine_a', 'pine_b', 'pine_c', 'pine_d', 'fir_a', 'fir_b'], share: [1, 1, 1, 0.8, 0.4, 0.4], spacing: 5, to: 150, from: 12, house: 7, path: 2.4, scale: [0.7, 1.1], lean: 2, solid: 0.32, crown: true, slope: 1, density: (x, z, p) => airy(x, z, p) * 0.9 * trees(x, z, p.house) * (1 - p.view) },
      { plants: ['pine_a', 'pine_b', 'fir_a', 'fir_b', 'fir_c'], spacing: 7.5, from: 150, to: 560, scale: [0.75, 1.15], crown: true, slope: 1.3, density: (_x, _z, p) => p.h > L + 0.7 ? 0.9 : 0 },
      { plants: ['fir_d', 'sapling_a', 'sapling_b', 'sapling_c', 'sapling_d'], spacing: 4.6, to: 80, house: 4.5, path: 1.6, scale: [0.5, 1.1], density: (x, z, p) => 0.34 * smooth(0, 0.35, noise(x / 11 + 3, z / 11)) * at(shore(x, z), 3) * (1 - p.view) },
      { plants: ['deadwood_log_a', 'deadwood_log_b', 'deadwood_branch'], share: [1, 1, 1.5], spacing: 6, to: 80, house: 4.5, path: 1.4, scale: [0.8, 1.3], sink: 0.05, solid: 0.4, density: (x, z, p) => { const s = shore(x, z); return s < 0.6 ? 0 : (0.2 * trees(x, z, p.house) + 0.22 * smooth(4, 2, s)) * (Math.hypot(x - JETTY.x, z - JETTY.z) < 5 ? 0 : 1); } },
      { plants: ['stump_a', 'stump_b'], spacing: 10, to: 60, house: 4, path: 1, scale: [0.8, 1.2], sink: 0.03, solid: 0.35, density: (x, z, p) => 0.24 * trees(x, z, p.house) },
      { plants: ['boulder_a', 'boulder_b', 'boulder_c', 'boulder_d'], spacing: 9, to: 110, house: 4, path: 1.2, scale: [0.35, 1.1], lean: 12, sink: 0.24, solid: 0.7, density: (x, z, p) => 0.22 * at(shore(x, z), 4) * (1 - 0.6 * p.view) * smooth(-0.1, 0.3, noise(x / 24, z / 24)) },
      { plants: ['river_stone_a', 'river_stone_b', 'river_stone_c', 'rock_a', 'rock_d'], spacing: 0.7, to: 55, house: 3, scale: [0.5, 1.3], lean: 14, sink: 0.04, cover: true, density: (x, z) => { const s = shore(x, z); return s < -1.5 || s > 4 ? 0 : 0.3 * smooth(-0.1, 0.35, noise(x / 5, z / 5)); } },
      { plants: ['reeds_a', 'reeds_b'], spacing: 0.6, to: 75, house: 6, scale: [0.75, 1.15], lean: 4, sink: 0.1, density: (x, z) => { const s = shore(x, z); if (s < -5 || s > 0.6 || Math.hypot(x - JETTY.x, z - JETTY.z - 5) < 8) return 0; return 0.95 * smooth(0.16, 0.34, noise(x / 13 + 40, z / 13 + 4)) * smooth(-5, -3, s) * smooth(0.6, -0.2, s); } },
      { plants: ['fern_a', 'fern_b', 'fern_c'], share: [1, 1, 0.8], spacing: 1, to: 46, house: 1, path: 0.4, scale: [0.6, 1.2], lean: 6, cover: true, density: (x, z, p) => at(shore(x, z), 4) * smooth(0.05, 0.3, noise(x / 6.5, z / 6.5) - 0.14 + 0.3 * trees(x, z, p.house)) * 0.75 },
      { plants: ['shrub_berry_a', 'shrub_berry_b'], spacing: 1.8, to: 80, house: 1.2, path: 0.6, scale: [0.6, 1.2], density: (x, z, p) => at(shore(x, z), 3) * 0.5 * smooth(0.12, 0.36, noise(x / 8 - 5, z / 8 + 3)) * (1 - 0.6 * p.view) },
      { plants: ['grass_green_a', 'grass_green_b', 'grass_green_c'], share: [1, 1.2, 0.9], spacing: 0.4, to: 42, house: 0.25, path: 0.05, scale: [0.55, 1.1], lean: 5, cover: true, shadow: false, size: (x, z, p) => 0.5 + 0.55 * grown(x, z, p.house, p.path), density: (x, z, p) => kept(x, z, p) * (0.35 + 0.65 * grown(x, z, p.house, p.path)) * at(shore(x, z), 2.6) * clamp(0.85 - 0.85 * trees(x, z, p.house) + 0.5 * noise(x / 4, z / 4)) },
      { plants: ['grass_tall_a', 'grass_tall_b'], spacing: 0.8, to: 60, house: 1.8, path: 0.4, scale: [0.5, 0.95], lean: 6, cover: true, density: (x, z, p) => { const s = shore(x, z); return kept(x, z, p) * at(s, 1.8) * (0.4 * smooth(6, 3, s) + 0.6 * drift(x, z, 20) * grown(x, z, p.house, p.path)) * (1 - 0.7 * p.view); } },
      { plants: ['grass_short_a', 'grass_short_b', 'grass_green_b'], share: [1, 1, 0.3], spacing: 0.33, to: 26, house: 0.12, path: 0.02, scale: [0.5, 0.95], lean: 6, cover: true, shadow: false, density: (x, z, p) => 0.85 * (1 - grown(x, z, p.house, p.path)) * kept(x, z, p) * at(shore(x, z), 2.6) * (1 - 0.7 * trees(x, z, p.house)) },
      { plants: ['rock_a', 'rock_b', 'rock_c', 'boulder_b', 'boulder_d'], share: [1, 1, 1, 0.35, 0.35], spacing: 1.9, to: 48, house: 1.3, path: 0.4, scale: [0.28, 0.8], lean: 16, sink: 0.3, density: (x, z, p) => at(shore(x, z), 3.5) * kept(x, z, p) * 0.3 * drift(x, z, 55) },
      { plants: ['flowers_daisy', 'flowers_yellow', 'flowers_lupine'], share: [1, 0.8, 0.5], spacing: 0.62, to: 42, house: 0.6, path: 0.2, scale: [0.65, 1.15], cover: true, shadow: false, density: (x, z, p) => kept(x, z, p) * at(shore(x, z), 3) * (0.06 + 0.6 * drift(x, z, 0)) * (0.25 + 0.75 * grown(x, z, p.house, p.path)) * (1 - trees(x, z, p.house)) },
      { plants: ['pine_litter', 'pine_litter_b', 'moss_clump'], share: [1, 1, 0.5], spacing: 1.15, to: 34, house: 0.2, path: 0.4, scale: [0.7, 1.2], cover: true, shadow: false, density: (x, z, p) => at(shore(x, z), 3) * (0.1 + 0.6 * trees(x, z, p.house)) },
    ],
    ground: s => s === 'winter' ? SNOWY.clone() : groundColor(['ground_forest', 2], ['ground_grass', 1]), horizon: s => s === 'winter' ? new THREE.Color(0.75, 0.78, 0.84) : new THREE.Color(0.6, 0.68, 0.7),
    sunAzimuth: h => ({ morning: 122, noon: 168, golden: 246, dusk: 262, night: 200 })[h], build,
  };
  const trail = (x: number, z: number) => { const o = new Float32Array(4); o[1] = 1; def.paintNear!(x, z, o, null as any); return smooth(0.13, 0.24, o[1]); };
  /** 0 where feet keep the ground bare. */
  const kept = (x: number, z: number, p: Place) => trail(x, z) * (1 - 0.85 * worn(x, z, p.house));
  const waterAt = (x: number, z: number) => inside(x, z) ? (ground(x, z) < L && shore(x, z) < 0.2 ? L : -Infinity) : def.height(x, z, reliefs) < L ? L : -Infinity; let reliefs: any[] = [];

  function meshWater() {
    const Q: Float32Array = P.quads, id = new Map<string, number>(), pos: number[] = [], idx: number[] = []; const v = (x: number, z: number) => { const k = `${x},${z}`; let i = id.get(k); if (i === undefined) { i = pos.length / 3; id.set(k, i); pos.push(x, L, z); } return i; };
    for (let i = 0; i < Q.length; i += 3) { const s = Q[i + 2], x = mirrored ? -Q[i] - s : Q[i], z = Q[i + 1]; const a = v(x, z), b = v(x + s, z), c = v(x, z + s), e = v(x + s, z + s); idx.push(a, c, b, b, c, e); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx); g.computeBoundingSphere(); return g;
  }
  /** The jetty: two modules of six metres, the second turned round, its boards 0.55 m above the water. */
  async function jetty() {
    const src = (await loadGLB('models/jetty.glb')).scene; src.updateMatrixWorld(true); const g = new THREE.Group(); g.name = 'jetty'; const box = new THREE.Box3().setFromObject(src);
    for (let k = 0; k < 2; k++) src.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; const q = new THREE.Mesh(m.geometry, lit(m.material as THREE.Material, 3)); q.castShadow = q.receiveShadow = true; q.userData = { cat: 'garden' }; const l = new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, 0, -(box.min.z + box.max.z) / 2).multiply(m.matrixWorld); if (k) l.premultiply(new THREE.Matrix4().makeRotationY(Math.PI)); l.premultiply(new THREE.Matrix4().makeTranslation(0, 0, 3 + k * 5.7)); l.decompose(q.position, q.quaternion, q.scale); g.add(q); });
    g.position.set(JETTY.x, L + 0.55 - 2.62, JETTY.z); g.rotation.y = JETTY.turn; g.updateMatrixWorld(true); return g;
  }
  async function build(e: BuildEnv) {
    const { ctx, group } = e; reliefs = e.reliefs; const r = ctx.renderer; const grab = new Grab(() => settings(ctx).mirror > 0), around = new Around(256); around.at(new THREE.Vector3(-4 * fl, L + 1.6, 44));
    const plain = flat(), far = await loadBackdrop('lake', { mirrored, snowLine: 1000, kinds: ['pine_a', 'fir_a', 'fir_b', 'pine_c'] }), stones = await Stones.make({ v: P.stones, ico: [P.ico1, P.ico2, P.ico3, P.ico4] }, mirrored ? flipList(P.rocks, 8, 6) : P.rocks, { level: { tex: plain, rect: new THREE.Vector4(-4096, -4096, 1 / 8192, 0) }, moss: 0.3 });
    const cam = new THREE.Vector3(); // the house is dear to draw twice and its image falls on the lawn, except for a viewer out on the lake
    const mirror = new Mirror(L, () => settings(ctx).mirror, () => { const h: THREE.Object3D[] = [sheet, stones.group, e.scatter.near.group]; ctx.camera.getWorldPosition(cam); const home = ctx.home()?.group; if (home && waterAt(cam.x, cam.z) === -Infinity) h.push(home); for (const o of ctx.scene.children) if (o.name === 'weather') h.push(o); return h; });
    const mat = openWater({ key: 'lake', grab, around, absorb: new THREE.Vector3(0.40, 0.13, 0.15), scatter: new THREE.Vector3(0.006, 0.020, 0.023), uniforms: { tShore: { value: tShore }, uShore: { value: rect }, ...mirror.uniforms() }, mirror: MIRROR_GLSL, pars: SG,
      vertexPars: 'uniform float uTime, uSnow;', vertex: 'transformed.y += ( .014 * sin( uTime * .8 + position.x * .7 ) + .009 * sin( uTime * 1.37 + position.z * .5 + 2. ) ) * smoothstep( 220., 120., length( position.xz ) ) * ( 1. - uSnow );',
      surf: /* glsl */`
        float t = uTime, sd = shoreAt( vec3( p.x, uShore.w - 4., p.y ) ), far = length( vViewPosition ); w.depth = max( 0., - sd * .1 ); float calm = smoothstep( 0., -14., sd ); vec2 wd = uWaterWind; float ws = length( wd );
        // cat's paws: patches of ruffled water that wander with the wind
        float patchy = texture2D( uRipple, p * .0061 - wd * t * .004 ).w * .6 + texture2D( uRipple, p * .0143 + vec2( .3, .7 ) - wd * t * .009 ).w * .4; float amp = mix( .012, .062, smoothstep( -.5, 1.3, patchy ) ) * mix( .5, 1.6, clamp( ws, 0., 1. ) ) * mix( .35, 1., calm ) * ( 1. + uRain * .4 );
        vec3 a = rippleAt( p, wd * .9 + .08, t, .16, amp ), b = rippleAt( p + 5., wd * .5 - .05, t, .53, amp * .7 ), c = rippleAt( p, vec2( .16, .1 ), t, .037, amp * .5 ); w.slope = a.xy + b.xy + c.xy; w.var = a.z + b.z + c.z;
        w.slope += waterRings( p, t, uRain ) * .3 * smoothstep( 40., 12., far ); w.var += uRain * .0012;
        // the edge: a thin line of bubbles that comes and goes
        float lap = sd + sin( t * .8 + p.x * .7 ) * .1 + sin( t * .53 - p.y * .9 + p.x * .3 ) * .06; float torn = smoothstep( .08, .46, texture2D( uFoam, p * .11 + t * .002 ).r * .6 + texture2D( uRipple, p * .21 ).w * .4 ); vec4 fo = texture2D( uFoam, p * 2.7 + vec2( sin( t * .3 ) * .1, t * .02 ) ); float crest = smoothstep( -.2, -.05, lap ); w.foam = ( crest * ( .22 + .5 * fo.r ) * mix( .25, 1., torn ) + .16 * smoothstep( -.75, -.2, lap ) * torn * smoothstep( .45, .8, fo.g ) ) * smoothstep( .1, .6, ws + .15 );
        if ( uSnow > .02 ) { // frozen: wind-packed snow in patches, clear dark ice between, cracks, a wet seam at the shore
          float fz = smoothstep( .15, .6, uSnow ); float dr = texture2D( uRipple, p * vec2( .021, .034 ) ).w * .5 + texture2D( uRipple, p * vec2( .09, .15 ) + .3 ).w * .22 + texture2D( uRipple, p * .0071 + .1 ).w * .55; float sn = smoothstep( -.25, .3, dr + ( uSnow - .6 ) * .9 + smoothstep( -9., -1., sd ) * .7 );
          vec4 k1 = texture2D( uFoam, p * .021 + texture2D( uRipple, p * .11 ).xy * .004 ), k2 = texture2D( uFoam, p * .067 + .4 ); float crack = smoothstep( .47, .56, k1.r ) * .55 + smoothstep( .72, .85, k2.r ) * .25; float bub = smoothstep( .55, .8, texture2D( uFoam, p * .8 ).g ) * smoothstep( .2, .9, texture2D( uRipple, p * .16 + .6 ).w ) * .35;
          vec2 bump = texture2D( uRipple, p * .3 ).xy * .004; vec2 drift = ( texture2D( uRipple, p * vec2( .09, .15 ) + .3 ).xy * .10 + texture2D( uRipple, p * .5 ).xy * .05 ) * sn; w.slope = mix( w.slope, bump + drift, fz ); w.var = mix( w.var, .0006, fz ); w.foam *= 1. - fz; w.ice = fz * max( sn, max( crack, bub ) ); w.iceCol = mix( vec3( .55, .64, .68 ), vec3( .84, .87, .92 ), sn ); }` });
    const sheet = waterMesh(meshWater(), mat, grab, mirror); sheet.name = 'lake'; sheet.frustumCulled = true; const pier = await jetty(); group.add(sheet, far.group, stones.group, pier);
    const last = new THREE.Vector3(), lastC = new THREE.Color(); let snow = -1, wait = 0, first = true;
    return {
      waterAt, setHome() { stones.setHome(ctx.home()); around.request(); first = true; },
      update(dt: number, c: any) { mirror.next(); far.update(r, c); wait -= dt; const moved = last.distanceToSquared(c.sunDir) > 1e-5 || Math.abs(lastC.r - c.sun.r) + Math.abs(lastC.b - c.sun.b) + Math.abs(snow - c.snow) > 0.02; if (moved && !around.pending && wait <= 0) { last.copy(c.sunDir); lastC.copy(c.sun); snow = c.snow; around.request(); wait = 0.4; } around.step(r, ctx.scene, [sheet], first ? 6 : 1); if (!around.pending) first = false; },
      dispose() { far.dispose(); stones.dispose(); sheet.geometry.dispose(); mat.dispose(); grab.dispose(); around.dispose(); mirror.dispose(); tShore.dispose(); plain.dispose(); },
    };
    function flat() { const t = new THREE.DataTexture(new Uint16Array([THREE.DataUtils.toHalfFloat(L), THREE.DataUtils.toHalfFloat(1), 0, 0]), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType); t.needsUpdate = true; return t; }
  }
  return def;
}
