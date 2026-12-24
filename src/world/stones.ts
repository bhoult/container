// Water-worn stones of the creek and the lake shore: shapes made by the baker (the flow was worked out round exactly these), drawn with triplanar rock, moss on top, a dark wet
// line at the water, snow caps in winter.
import * as THREE from 'three';
import { libMaterial, libraryReady } from '../engine/library';
import { groundMaterial } from '../engine/lighting';
import type { Home } from '../house/home';

export interface StoneShapes { /** 8 shapes of 2562 points, unit size; the first points of each are the coarser balls */ v: Float32Array; ico: Uint16Array[] }
/** list: x, y, z, rx, ry, rz, turn, kind for each stone */
export interface StoneOpts { /** height of the water, dilated beyond the banks: r = metres (-999 = none) */ level?: { tex: THREE.Texture; rect: THREE.Vector4 }; moss?: number; tint?: [number, number, number] }
export class Stones {
  group = new THREE.Group(); material!: ReturnType<typeof groundMaterial>;
  static async make(shapes: StoneShapes, list: Float32Array, o: StoneOpts = {}) { const s = new Stones(); s.group.name = 'stones'; await s.build(shapes, list, o); return s; }
  private async build(sh: StoneShapes, list: Float32Array, o: StoneOpts) {
    const rock = libMaterial('ground_rock'), moss = libMaterial('ground_moss'); await libraryReady(); const base = new THREE.MeshPhysicalMaterial({ name: 'stone', roughness: 0.85 }); base.userData.noWeather = true;
    const u = { tRock: { value: rock.map }, tRockN: { value: rock.normalMap }, tMoss: { value: moss.map }, tLevel: { value: o.level?.tex ?? null }, uLevel: { value: o.level?.rect ?? new THREE.Vector4(0, 0, 0, 0) }, uMoss: { value: o.moss ?? 0.5 }, uStone: { value: new THREE.Vector3(...(o.tint ?? [1, 1, 1])) } };
    this.material = groundMaterial(base, s => {
      Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 look; varying vec4 vLook; varying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLook = look; vObj = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
varying vec4 vLook; varying vec3 vObj; uniform sampler2D tRock, tRockN, tMoss, tLevel; uniform vec4 uLevel; uniform float uMoss, uWet, uSnow, uTime; uniform vec3 uStone; float sRough = .85, sSnow = 0., sAO = 1.; vec3 sN;
float sH( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * .1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); } float sNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( sH( i ), sH( i + vec2( 1, 0 ) ), f.x ), mix( sH( i + vec2( 0, 1 ) ), sH( i + vec2( 1, 1 ) ), f.x ), f.y ); }`)
        .replace('#include <map_fragment>', /* glsl */`
          vec3 gN = normalize( vWn ), w3 = pow( abs( gN ), vec3( 5. ) ); w3 /= w3.x + w3.y + w3.z; float sc = .55; vec3 sp = ( vWp + vLook.w * 37. ) * sc; vec2 ax = sp.zy, ay = sp.xz, az = sp.xy;
          vec3 rc = texture2D( tRock, ax ).rgb * w3.x + texture2D( tRock, ay ).rgb * w3.y + texture2D( tRock, az ).rgb * w3.z; vec3 r2 = texture2D( tRock, ay * .23 + .3 ).rgb; rc *= mix( vec3( 1. ), r2 * 2.6, .5 );
          vec2 nx = texture2D( tRockN, ax ).xy * 2. - 1., ny = texture2D( tRockN, ay ).xy * 2. - 1., nz = texture2D( tRockN, az ).xy * 2. - 1.; sN = normalize( gN + ( vec3( 0., nx.y, nx.x ) * w3.x + vec3( ny.x, 0., ny.y ) * w3.y + vec3( nz.x, nz.y, 0. ) * w3.z ) * .75 );
          float lum = dot( rc, vec3( .3, .5, .2 ) ); vec3 stone = mix( vec3( lum ), rc, .45 ) * uStone * vLook.rgb; float n1 = sNoise( vWp.xz * 2.3 + vWp.y * 3.1 + vLook.w * 9. ), n2 = sNoise( vWp.xz * 9. - vWp.y * 7. );
          float mossy = smoothstep( .45, .8, gN.y * .75 + ( n1 - .5 ) * .9 + ( n2 - .5 ) * .3 + ( uMoss - .5 ) + ( vLook.w - .5 ) * .7 ); float lvl = -999.; if ( uLevel.z > 0. ) { vec2 q = ( vWp.xz - uLevel.xy ) * uLevel.z; if ( q.x > 0. && q.y > 0. && q.x < 1. && q.y < 1. ) { vec2 e = texture2D( tLevel, q ).rg; if ( e.y > .5 ) lvl = e.x / e.y; } } float above = vWp.y - lvl;
          float nearW = lvl > - 900. ? 1. : 0.; mossy *= mix( 1., smoothstep( .10, .34, above + ( n1 - .5 ) * .14 ), nearW ); vec3 mc = texture2D( tMoss, vWp.xz * .7 ).rgb * vec3( .85, 1., .7 ); diffuseColor.rgb = mix( stone, mc, mossy ); sRough = mix( .8, .95, mossy ); sN = normalize( mix( sN, gN, mossy * .3 ) );
          // the wet band at the water, algae below it
          float wetB = nearW * smoothstep( .15, .03, above + ( n1 - .5 ) * .13 + ( n2 - .5 ) * .05 ); float under = nearW * smoothstep( .01, -.05, above ); float wet = max( wetB, uWet * ( 1. - mossy * .4 ) ) * ( 1. - .72 * under ); diffuseColor.rgb *= mix( 1., .42, wet ); diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 1.5, 1.35, .8 ), under * .8 ); sRough = mix( mix( sRough, .22, wet * .85 ), .95, under ); /* a film of water in air darkens and shines; under water a stone does neither */
          if ( uSnow > 0. ) { float a = gN.y * .9 + ( n1 - .5 ) * .35 + ( n2 - .5 ) * .12; sSnow = smoothstep( .62 - uSnow * .3, .74 - uSnow * .28, a ) * uSnow * mix( 1., smoothstep( .06, .2, above + ( n1 - .5 ) * .1 ), nearW ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .86, .885, .93 ), sSnow ); sN = normalize( mix( sN, gN, sSnow * .85 ) ); sRough = mix( sRough, .7, sSnow ); }
          sAO = smoothstep( -1.05, .15, vObj.y ) * .75 + .25;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sRough;').replace('#include <normal_fragment_maps>', 'normal = normalize( ( viewMatrix * vec4( sN, 0. ) ).xyz );').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= sAO; reflectedLight.indirectSpecular *= sAO;');
    }, 'stone');
    // geometries: 8 kinds x 4 levels, sharing points
    const nv = 2562, geo: THREE.BufferGeometry[][] = []; for (let k = 0; k < 8; k++) { const p = sh.v.slice(k * nv * 3, (k + 1) * nv * 3); const full = new THREE.BufferGeometry(); full.setAttribute('position', new THREE.BufferAttribute(p, 3)); full.setIndex(new THREE.BufferAttribute(sh.ico[3], 1)); full.computeVertexNormals(); geo.push([3, 2, 1, 0].map(l => { const g = new THREE.BufferGeometry(); g.setAttribute('position', full.attributes.position); g.setAttribute('normal', full.attributes.normal); g.setIndex(new THREE.BufferAttribute(sh.ico[l], 1)); return g; })); }
    // instances by kind, level of detail (by size and distance from the house) and place, so that what is out of view is skipped
    const N = list.length / 8, cell = 24; const by = new Map<string, number[]>(); for (let i = 0; i < N; i++) { const o8 = i * 8, r = Math.max(list[o8 + 3], list[o8 + 5]); const away = Math.hypot(list[o8], list[o8 + 2]); const lod = Math.min(3, (r > 0.62 ? 0 : r > 0.3 ? 1 : 2) + (away > 80 ? 2 : away > 42 ? 1 : 0)); const key = `${list[o8 + 7]}|${lod}|${Math.floor(list[o8] / cell)}|${Math.floor(list[o8 + 2] / cell)}`; let a = by.get(key); if (!a) by.set(key, a = []); a.push(i); }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3(); const h = (i: number, k: number) => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
    for (const [key, ids] of by) { const [k, lod] = key.split('|').map(Number); const g = geo[k][lod].clone(); const look = new Float32Array(ids.length * 4); const im = new THREE.InstancedMesh(g, this.material, ids.length); ids.forEach((i, n) => { const o8 = i * 8; m.compose(p.set(list[o8], list[o8 + 1], list[o8 + 2]), q.setFromAxisAngle(up, -list[o8 + 6]), sc.set(list[o8 + 3], list[o8 + 4], list[o8 + 5])); im.setMatrixAt(n, m); const v = 0.75 + 0.6 * h(i, 1), w = h(i, 2); look.set(w < 0.2 ? [v * 1.12, v * 0.98, v * 0.86] : w < 0.35 ? [v * 0.8, v * 0.86, v * 0.92] : [v, v, v * 0.98], n * 4); look[n * 4 + 3] = h(i, 3); }); g.setAttribute('look', new THREE.InstancedBufferAttribute(look, 4)); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); im.userData = { cat: 'rock' }; im.matrixAutoUpdate = false; this.group.add(im); }
  }
  setHome(h: Home | null) { this.material.setHome(h as any); }
  dispose() { for (const c of this.group.children as THREE.InstancedMesh[]) { c.geometry.dispose(); c.dispose(); } this.material.dispose(); }
}
