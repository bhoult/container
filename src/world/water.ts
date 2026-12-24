// Water. The small surfaces (bath, hot tub, puddles) are at the top: poolMaterial(). Creek and lake surfaces are in water-surface.ts.
//   water.uRain and water.uWind are shared by every water surface: the weather module sets them once per frame (setWaterWeather).
import * as THREE from 'three';
import { patch, type RoomLight } from '../engine/lighting';
import { shelter, SHELTER_GLSL } from '../engine/surface-weather';

export const water = { uRain: { value: 0 }, uWind: { value: new THREE.Vector2(0.3, 0.12) } };
/** Rain on open water (0..1) and the wind over it (direction times strength, 0.3 = breeze). Call once per frame from whoever knows the weather. */
export function setWaterWeather(rain: number, wx = 0.3, wz = 0.12) { water.uRain.value = rain; water.uWind.value.set(wx, wz); }

/** Tileable small waves: slope x, slope z, squared slope (its difference from the mean's square after mipmapping is the roughness lost with distance), height. */
let ripple: THREE.DataTexture | undefined;
export function rippleTexture(): THREE.DataTexture {
  if (ripple) return ripple; const N = 256, WAVES = 72; const h = new Float32Array(N * N), sx = new Float32Array(N * N), sy = new Float32Array(N * N); let seed = 7; const rnd = () => { seed = Math.imul(seed ^ seed >>> 15, 1 | seed) + 0x6D2B79F5 | 0; return ((seed ^ seed >>> 14) >>> 0) / 4294967296; };
  for (let i = 0; i < WAVES; i++) {
    const k = 2.5 * Math.pow(18, rnd()), a = rnd() * 2 * Math.PI; const kx = Math.round(k * Math.cos(a)), ky = Math.round(k * Math.sin(a)); const kk = Math.hypot(kx, ky); if (kk < 1.5) continue; const amp = Math.pow(kk, -1.35), p = rnd() * 6.283;
    const cx = new Float32Array(N), sn = new Float32Array(N); for (let x = 0; x < N; x++) { const t = 2 * Math.PI * kx * x / N + p; cx[x] = Math.cos(t); sn[x] = Math.sin(t); }
    for (let y = 0; y < N; y++) { const t = 2 * Math.PI * ky * y / N, c = Math.cos(t), s = Math.sin(t); for (let x = 0; x < N; x++) { const o = y * N + x, C = cx[x] * c - sn[x] * s, S = sn[x] * c + cx[x] * s; h[o] += amp * C; sx[o] -= amp * kx * S; sy[o] -= amp * ky * S; } }
  }
  let v = 0, vh = 0; for (let i = 0; i < N * N; i++) { v += sx[i] * sx[i] + sy[i] * sy[i]; vh += h[i] * h[i]; } const g = 1 / Math.sqrt(v / (N * N)), gh = 1 / Math.sqrt(vh / (N * N)); // unit rms slope
  const d = new Uint16Array(N * N * 4), H = THREE.DataUtils.toHalfFloat; for (let i = 0; i < N * N; i++) { const a = sx[i] * g, b = sy[i] * g; d[i * 4] = H(a); d[i * 4 + 1] = H(b); d[i * 4 + 2] = H(a * a + b * b); d[i * 4 + 3] = H(h[i] * gh); }
  ripple = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.HalfFloatType); ripple.wrapS = ripple.wrapT = THREE.RepeatWrapping; ripple.minFilter = THREE.LinearMipmapLinearFilter; ripple.magFilter = THREE.LinearFilter; ripple.generateMipmaps = true; ripple.anisotropy = 8; ripple.needsUpdate = true; return ripple;
}

/** Shared shader functions: small waves from the tile, and the rings that raindrops draw. */
export const WATER_FN = /* glsl */`
uniform sampler2D uRipple; uniform float uRain; uniform vec2 uWaterWind;
vec3 wHash3( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * vec3( .1031, .1030, .0973 ) ); q += dot( q, q.yxz + 33.33 ); return fract( ( q.xxy + q.yzz ) * q.zyx ); }
/** slope xy of expanding rings, one drop per cell and period; layers at two scales so that no grid shows */
vec2 waterRings( vec2 p, float t, float amount ) {
  vec2 s = vec2( 0. ); if ( amount < .01 ) return s;
  for ( int l = 0; l < 3; l ++ ) { float cs = l == 0 ? .16 : l == 1 ? .23 : .31; vec2 q = p / cs + float( l ) * 7.31; vec2 c = floor( q );
    for ( int j = -1; j <= 1; j ++ ) for ( int i = -1; i <= 1; i ++ ) { vec2 cc = c + vec2( i, j ); vec3 h0 = wHash3( cc + float( l ) * 41. ); float T = t * ( .9 + h0.z * .5 ) + h0.x * 9.; float n = floor( T ); vec3 h = wHash3( cc * 1.7 + n * 3.1 + float( l ) * 11. ); if ( h.z > amount * .8 ) continue;
      vec2 d = ( q - cc - h.xy ) * cs; float r = length( d ) + 1e-4, a = T - n, R = a * .17; float w = ( r - R ) / .011; s += d / r * sin( w * 1.9 ) * exp( - w * w * .55 ) * ( 1. - a ) * ( 1. - a ) * smoothstep( 0., .06, a ) * .75; } }
  return s;
}
/** slope xy and lost variance z of a wind-ruffled surface; k = waves per metre of the tile, amp = rms slope */
vec3 rippleAt( vec2 p, vec2 v, float t, float k, float amp ) { vec4 a = texture2D( uRipple, ( p - v * t ) * k ); vec4 b = texture2D( uRipple, ( mat2( .8, .6, -.6, .8 ) * p + v.yx * t * .7 ) * k * 1.37 + .37 ); vec2 s2 = b.xy * mat2( .8, .6, -.6, .8 ); return vec3( ( a.xy + s2 ) * amp * .7, max( 0., a.z + b.z - dot( a.xy, a.xy ) - dot( b.xy, b.xy ) ) * amp * amp * .5 ); }
`;
export const waterUniforms = () => ({ uRipple: { value: rippleTexture() }, uRain: water.uRain, uWaterWind: water.uWind });

export interface PoolOpts { /** bath: still, clear. tub: jets, turquoise. puddle: a film over the ground */ kind?: 'bath' | 'tub' | 'puddle'; /** open to the sky: rain draws rings */ outdoor?: boolean; mode?: 0 | 1 | 2 | 3; room?: RoomLight }
/**
 * Material for a small water surface (a flat mesh; what lies under it stays visible). It is complete: do NOT pass it through lit().
 *   mesh.material = poolMaterial({ kind: 'tub', outdoor: true, mode: 2, room }); mesh.renderOrder = 4; mesh.castShadow = false;
 * It sorts with the opaque meshes on purpose (transparent = false with its own blending): ambient occlusion then draws it once, and glass still goes on top.
 */
export function poolMaterial(o: PoolOpts = {}): THREE.MeshPhysicalMaterial {
  const kind = o.kind ?? 'bath', out = !!o.outdoor; const tint = kind === 'tub' ? 0x2f6f74 : kind === 'bath' ? 0x5f7f80 : 0x0a0b0a;
  const m = new THREE.MeshPhysicalMaterial({ name: `water_${kind}`, color: tint, roughness: 0.03, metalness: 0, ior: 1.33, opacity: kind === 'puddle' ? 0.35 : kind === 'tub' ? 0.42 : 0.2, transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.userData.noWeather = true; const u = { ...waterUniforms(), ...(out ? shelter : {}), uStir: { value: kind === 'tub' ? 1 : 0 } };
  patch(m, o.mode ?? (out ? 3 : 2), o.room, s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uTime;\n${WATER_FN}\n${out ? SHELTER_GLSL : ''}\nuniform float uStir; float poolFroth = 0.;`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        vec2 pp = vWp.xz; float pt = uTime; vec3 pr = rippleAt( pp, vec2( .03, .02 ), pt, 1.4, .012 ); ${out ? 'pr += rippleAt( pp, uWaterWind * .25, pt, 1.1, .05 * length( uWaterWind ) ); pr.xy += waterRings( pp, pt, uRain * rainReach( vWp + vec3( 0., .05, 0. ) ) ) * .5;' : ''}
        #if ${kind === 'tub' ? 1 : 0}
          { vec3 j = rippleAt( pp, vec2( .4, -.3 ), pt, .55, .07 ) + rippleAt( pp + 3.3, vec2( -.45, .35 ), pt, 1.1, .05 ); pr += j * uStir; vec2 w = texture2D( uRipple, pp * .6 + vec2( sin( pt * .3 ), cos( pt * .23 ) ) * .05 ).xy * .05; float f = texture2D( uRipple, pp * 2.3 + w + vec2( pt * .11, - pt * .07 ) ).w * .6 + texture2D( uRipple, pp * 6.1 - w * 3. - vec2( pt * .16, pt * .12 ) ).w * .5; poolFroth = smoothstep( .7, 2.4, f ) * .4 * uStir; }
        #endif
        diffuseColor.rgb = mix( diffuseColor.rgb * opacity, vec3( .85, .9, .9 ), poolFroth );`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( sqrt( sqrt( roughness * roughness * roughness * roughness + pr.z ) ), roughness, .6 ); roughnessFactor = mix( roughnessFactor, .5, poolFroth );')
      .replace('#include <normal_fragment_maps>', 'if ( abs( vWn.y ) > .5 ) normal = normalize( ( viewMatrix * vec4( normalize( vec3( - pr.x, 1., - pr.y ) ), 0. ) ).xyz );')
      .replace('#include <opaque_fragment>', 'float poolF = .02 + .98 * pow( 1. - saturate( dot( normal, geometryViewDir ) ), 5. ); gl_FragColor = vec4( outgoingLight, mix( mix( opacity, 1., poolF ), 1., poolFroth ) );');
  }, `pool${kind}${out ? 'o' : 'i'}`);
  return m;
}
