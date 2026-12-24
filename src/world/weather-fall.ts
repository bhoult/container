// Things in the air: rain streaks, snow flakes, splashes where drops land, and drips from the eaves. All positions are worked out on the graphics chip from
// a seed and the time, in boxes that travel with the viewer; the shelter map removes whatever would fall through a roof.
// Brightness is physical: a drop shows a small wide-angle picture of the sky, a flake scatters the light that falls on it, both weighted by the share of
// the pixel and of the exposure that they fill. So rain vanishes against a bright sky and shows against dark trees and near lamps, as in a photo.
import * as THREE from 'three';
import { shelter, SHELTER_GLSL, WX_NOISE } from '../engine/surface-weather';
import { WX_LAYER } from './weather-shelter';

export const MAX_LAMPS = 12, MAX_ROOMS = 32;
/** Shared by everything that falls. Lamps: windows of lit rooms (area light: position + area, outward normal) and lamps outside (normal 0). */
export const air = {
  uTime: { value: 0 }, uSky: { value: Array.from({ length: 6 }, () => new THREE.Color()) }, uPx: { value: 0.001 }, uAhead: { value: new THREE.Vector3() }, uCamVel: { value: new THREE.Vector3() }, uGround: { value: 0 },
  /** boxes of the rooms, least and greatest corner: nothing falls in there, whatever the map from above says */ uRoomN: { value: 0 }, uRoomA: { value: Array.from({ length: MAX_ROOMS }, () => new THREE.Vector3()) }, uRoomB: { value: Array.from({ length: MAX_ROOMS }, () => new THREE.Vector3()) },
  uLampN: { value: 0 }, uLampP: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Vector4()) }, uLampD: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Vector3()) }, uLampC: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Color()) },
};
const COMMON = /* glsl */`
uniform float uTime, uPx, uGround; uniform vec3 uSky[6]; uniform vec3 uAhead, uCamVel; uniform int uLampN; uniform vec4 uLampP[${MAX_LAMPS}]; uniform vec3 uLampD[${MAX_LAMPS}], uLampC[${MAX_LAMPS}];
${SHELTER_GLSL}${WX_NOISE}
float coverH( vec2 q ) { vec2 t = ( q - uCoverRect.xy ) * uCoverRect.zw; return t.x <= 0.0 || t.y <= 0.0 || t.x >= 1.0 || t.y >= 1.0 ? -1000.0 : textureLod( uCover, t, 0.0 ).r; }
float fallH( vec2 q ) { vec2 t = ( q - uFallRect.xy ) * uFallRect.zw; return t.x <= 0.0 || t.y <= 0.0 || t.x >= 1.0 || t.y >= 1.0 ? -1000.0 : textureLod( uFall, t, 0.0 ).r; }
bool reached( vec3 p ) { return fallH( p.xz + uFallSlope * p.y ) < p.y + 0.03; }
uniform int uRoomN; uniform vec3 uRoomA[${MAX_ROOMS}], uRoomB[${MAX_ROOMS}];
/** Inside a room, or closer than m to one? */
bool inRoom( vec3 p, vec3 m ) { for ( int i = 0; i < ${MAX_ROOMS}; i ++ ) { if ( i >= uRoomN ) break; if ( all( greaterThan( p, uRoomA[ i ] - m ) ) && all( lessThan( p, uRoomB[ i ] + m ) ) ) return true; } return false; }
/** Radiance of the sky low down in direction d. */
vec3 horizon( vec3 d ) { vec2 h = d.xz * d.xz / max( dot( d.xz, d.xz ), 1e-6 ); return ( d.x > 0.0 ? uSky[ 2 ] : uSky[ 4 ] ) * h.x + ( d.z > 0.0 ? uSky[ 3 ] : uSky[ 1 ] ) * h.y; }
/** Light from windows and lamps at p; v is the direction from the eye to p. fwd: how strongly it prefers to go straight on. */
vec3 lampLight( vec3 p, vec3 v, float fwd ) { vec3 s = vec3( 0.0 ); for ( int i = 0; i < ${MAX_LAMPS}; i ++ ) { if ( i >= uLampN ) break; vec3 d = p - uLampP[ i ].xyz; float r2 = dot( d, d ), a = uLampP[ i ].w; d *= inversesqrt( max( r2, 1e-6 ) ); float c = a > 0.0 ? max( dot( d, uLampD[ i ] ), 0.0 ) * a / ( r2 + a * 0.32 ) : 1.0 / ( r2 + 0.02 ); float f = max( - dot( d, v ), 0.0 ); f *= f; s += uLampC[ i ] * c * ( 1.0 + fwd * f * f ); } return s; }
`;
const FALL_VS = /* glsl */`
attribute vec4 seed; uniform vec3 uBox, uVel, uOff; uniform float uSize, uGain, uShut, uAmount; varying vec2 vQ; varying vec4 vC;
#include <common>
${COMMON}
void main() {
  vQ = position.xy; vC = vec4( 0.0 ); gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 ); float w = seed.w, k = 0.82 + 0.36 * w; vec3 mid = cameraPosition + uAhead * uBox * 0.36; vec3 q = seed.xyz * uBox + uOff * k;
  #ifdef FLAKE
    float a1 = uTime * ( 0.9 + w ) + w * 70.0, a2 = uTime * ( 0.6 + 0.7 * seed.x ) + seed.y * 50.0; q += vec3( sin( a1 ) + 0.6 * sin( a2 * 1.7 ), 0.35 * sin( a2 * 2.1 ), cos( a1 * 0.9 + 1.0 ) + 0.6 * cos( a2 * 1.4 ) ) * ( 0.05 + 0.07 * seed.z );
  #endif
  vec3 rel = mod( q - mid, uBox ) - 0.5 * uBox, p = mid + rel; if ( p.y < uGround || ! reached( p ) || inRoom( p, vec3( 0.12, 0.05, 0.12 ) ) ) return; /* the margin is the wall: no streak may reach through a pane */
  vec3 e = p - cameraPosition; float dist = length( e ); vec3 v = e / dist; float px = uPx * dist; vec3 ab = 1.0 - smoothstep( 0.40, 0.5, abs( rel / uBox ) ); float fade = ab.x * ab.y * ab.z;
  #ifdef FLAKE
    float D = uSize * ( 0.45 + 1.1 * w * w ), blur = 0.007 * dist * abs( 1.0 / dist - 0.16 ), d = max( D + blur, px * 1.25 ); vec3 mv = ( uVel - uCamVel ) * uShut; vec3 up = vec3( viewMatrix[ 0 ].y, viewMatrix[ 1 ].y, viewMatrix[ 2 ].y ), rt = vec3( viewMatrix[ 0 ].x, viewMatrix[ 1 ].x, viewMatrix[ 2 ].x );
    vec2 m2 = vec2( dot( mv, rt ), dot( mv, up ) ); float ml = length( m2 ) + 1e-6; vec2 md = m2 / ml; vec3 A = rt * md.x + up * md.y, B = rt * - md.y + up * md.x; float al = D * D / ( d * d ) * d / ( d + ml ); vec3 o = A * vQ.x * 0.5 * ( d + ml ) + B * vQ.y * 0.5 * d; vec4 c = projectionMatrix * viewMatrix * vec4( p + o, 1.0 );
    vec3 L = 0.24 * uSky[ 0 ] + 0.30 * horizon( v ) + 0.13 * ( uSky[ 1 ] + uSky[ 2 ] + uSky[ 3 ] + uSky[ 4 ] ) * 0.5 + 0.22 * uSky[ 5 ] + lampLight( p, v, 1.5 ) * 0.3; vC = vec4( L, min( al * uGain, 0.95 ) * fade * smoothstep( 0.12, 0.35, dist ) );
  #else
    float D = uSize * ( 0.5 + 0.9 * w * w ); vec3 vel = uVel * k - uCamVel; float len = length( vel ) * uShut * ( 0.8 + 0.4 * seed.x ); vec3 dir = normalize( vel ); vec3 sd = cross( dir, v ); float sl = length( sd ); sd /= max( sl, 1e-4 ); float blur = 0.0022 * dist * abs( 1.0 / dist - 0.25 ), d = max( D + blur, px * 1.1 ); vec4 c = projectionMatrix * viewMatrix * vec4( p + dir * vQ.y * 0.5 * len * max( sl, 0.05 ) + sd * vQ.x * 0.5 * d, 1.0 );
    vec3 L = 0.22 * uSky[ 0 ] + 0.62 * horizon( v ) + 0.1 * uSky[ 5 ] + lampLight( p, v, 5.0 ) * 0.20; vC = vec4( L, min( D / d * uGain, 0.8 ) * fade * smoothstep( 0.25, 0.8, dist ) );
  #endif
  vC.a *= smoothstep( 0.0, 0.12, uAmount - 0.88 * seed.y * ( 1.0 - 0.0 ) + 0.0 ); if ( vC.a < 0.0015 ) return; gl_Position = c;
}`;
const FALL_FS = /* glsl */`
varying vec2 vQ; varying vec4 vC;
void main() {
  #ifdef FLAKE
    float r = dot( vQ, vQ ); float a = vC.a * ( 1.0 - r ) * ( 1.0 - 0.6 * r ) * 1.7 * step( r, 1.0 );
  #else
    float a = vC.a * ( 1.0 - vQ.x * vQ.x ) * smoothstep( 1.0, 0.55, abs( vQ.y ) ) * 1.5;
  #endif
  a = min( a, 1.0 ); gl_FragColor = vec4( vC.rgb * a, a );
}`;
/** Alpha is blended so that it marks these pixels as moving: the antialiasing averages pictures over time and would wipe thin fast things away (see moves() in look-settings.ts). */
function blended(o: THREE.ShaderMaterialParameters) { return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, blendEquationAlpha: THREE.AddEquation, side: THREE.DoubleSide, toneMapped: false, ...o }); }
/** Many small cards that differ only by four random numbers. */
function cards(n: number, seedOf?: (i: number, a: Float32Array) => void) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 4); let s = 12345; for (let i = 0; i < n * 4; i++) { s = (s * 1664525 + 1013904223) >>> 0; a[i] = s / 4294967296; } if (seedOf) for (let i = 0; i < n; i++) seedOf(i, a); g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; return g;
}
export function sky(m: THREE.Mesh, order: number) { m.frustumCulled = false; m.layers.set(WX_LAYER); m.renderOrder = order; m.castShadow = m.receiveShadow = false; m.userData = { wire: false, treatAsOpaque: true, weather: true }; m.visible = false; return m; }

interface Layer { mesh: THREE.Mesh; n: number; off: THREE.Vector3; u: Record<string, THREE.IUniform>; flake: boolean }
export class Falling {
  group = new THREE.Group(); private layers: Layer[] = []; private splash: THREE.Mesh; private su: Record<string, THREE.IUniform>; drips?: THREE.Mesh; private last = new THREE.Vector3(); share = 1;
  constructor() {
    this.group.name = 'weather'; const add = (flake: boolean, n: number, box: [number, number, number], size: number, gain: number, shut: number) => { const u: Record<string, THREE.IUniform> = { ...air, ...shelter, uBox: { value: new THREE.Vector3(...box) }, uVel: { value: new THREE.Vector3() }, uOff: { value: new THREE.Vector3() }, uSize: { value: size }, uGain: { value: gain }, uShut: { value: shut }, uAmount: { value: 0 } }; const mesh = sky(new THREE.Mesh(cards(n), blended({ uniforms: u, vertexShader: FALL_VS, fragmentShader: FALL_FS, defines: flake ? { FLAKE: '' } : {} })), 4); mesh.name = flake ? 'snowfall' : 'rainfall'; this.group.add(mesh); this.layers.push({ mesh, n, off: u.uOff.value, u, flake }); };
    add(false, 1300, [6, 5, 6], 0.0018, 0.14, 1 / 55); add(false, 7000, [17, 11, 17], 0.0026, 0.24, 1 / 40); add(false, 15000, [52, 18, 52], 0.0034, 0.42, 1 / 32);
    add(true, 1100, [5, 4, 5], 0.0055, 0.8, 1 / 90); add(true, 13000, [14, 9, 14], 0.0095, 0.95, 1 / 90); add(true, 42000, [42, 17, 42], 0.017, 1.1, 1 / 90);
    this.su = { ...air, ...shelter, uAmount: { value: 0 }, uR: { value: 9 } }; this.splash = sky(new THREE.Mesh(cards(2600), blended({ uniforms: this.su, vertexShader: SPLASH_VS, fragmentShader: SPLASH_FS })), 4); this.splash.name = 'splashes'; this.group.add(this.splash);
  }
  /** Rain and snow in 0..1, wind in m/s. */
  update(dt: number, cam: THREE.PerspectiveCamera, rain: number, snow: number, wx: number, wz: number, on: boolean) {
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion); air.uAhead.value.copy(f); const v = air.uCamVel.value.copy(cam.position).sub(this.last).divideScalar(Math.max(dt, 1e-3)); if (v.length() > 12) v.set(0, 0, 0); this.last.copy(cam.position);
    for (const l of this.layers) { const a = l.flake ? snow : rain; l.mesh.visible = on && a > 0.004; const vel = l.u.uVel.value as THREE.Vector3; if (l.flake) vel.set(wx * 0.55, -0.95, wz * 0.55); else vel.set(wx, -7.5, wz); l.off.addScaledVector(vel, dt); if (l.off.length() > 4000) l.off.set(0, 0, 0); if (!l.mesh.visible) continue; l.u.uAmount.value = a; (l.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.round(l.n * Math.min(1, this.share) * Math.min(1, 0.12 + a)); }
    this.splash.visible = on && rain > 0.02; this.su.uAmount.value = rain; (this.splash.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.round(2600 * Math.min(1, this.share)); if (this.drips) { this.drips.visible = on && rain > 0.02; ((this.drips.material as THREE.ShaderMaterial).uniforms.uAmount as THREE.IUniform).value = rain; }
  }
  /** Points along the eaves where water lets go: x, y, z, how much comes (0..1) and the height where it lands (5 each). */
  setEaves(pts: Float32Array | null) {
    if (this.drips) { this.group.remove(this.drips); this.drips.geometry.dispose(); (this.drips.material as THREE.Material).dispose(); this.drips = undefined; } const n = pts ? pts.length / 5 : 0; if (!n) return; const g = cards(n * 2); const e = new Float32Array(n * 2 * 4), land = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const q = pts!.subarray(i * 5, i * 5 + 4); e.set(q, i * 4); e.set(q, (n + i) * 4); e[(n + i) * 4 + 3] *= -1; land[i] = land[n + i] = pts![i * 5 + 4]; } g.setAttribute('eave', new THREE.InstancedBufferAttribute(e, 4)); g.setAttribute('land', new THREE.InstancedBufferAttribute(land, 1)); this.drips = sky(new THREE.Mesh(g, blended({ uniforms: { ...air, ...shelter, uAmount: { value: 0 } }, vertexShader: DRIP_VS, fragmentShader: DRIP_FS })), 4); this.drips.name = 'drips'; this.group.add(this.drips);
  }
}
// A splash lives 0.2 s: a low crown of droplets that spreads, drawn as a small card standing up, on whatever is topmost at that spot.
const SPLASH_VS = /* glsl */`
attribute vec4 seed; uniform float uAmount, uR; varying vec2 vQ; varying vec4 vC; varying vec2 vS;
#include <common>
${COMMON}
void main() {
  vQ = position.xy; vC = vec4( 0.0 ); gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 ); float k = uTime / ( 0.20 + 0.12 * seed.w ) + seed.w * 9.0, i = floor( k ), f = fract( k ); if ( wxHash( vec2( i * 0.37, seed.x * 91.0 ) ) > 0.75 * uAmount ) return;
  vec2 h = wxHash2( seed.xy * 517.0 + mod( i, 512.0 ) ); float R = uR * ( seed.z < 0.45 ? 0.42 : 1.0 ); vec2 mid = cameraPosition.xz + uAhead.xz * R * 0.75; vec2 q = mod( h * 2.0 * R - mid, 2.0 * R ) - R + mid; float y = coverH( q ); if ( y < uGround ) y = uGround; vec3 p = vec3( q.x, y, q.y ); if ( p.y > cameraPosition.y + 0.5 || ! reached( p + vec3( 0.0, 0.02, 0.0 ) ) || inRoom( p, vec3( 0.03 ) ) ) return;
  vec3 e = p - cameraPosition; float dist = length( e ); vec3 v = e / dist; vec3 rt = normalize( vec3( - v.z, 0.0, v.x ) ); float g = 0.6 + 0.8 * seed.w, w = ( 0.006 + 0.030 * sqrt( f ) ) * g, hh = ( 0.004 + 0.055 * f * ( 1.15 - f ) ) * g; if ( w < uPx * dist * 0.5 ) return;
  vec4 c = projectionMatrix * viewMatrix * vec4( p + rt * vQ.x * w + vec3( 0.0, ( vQ.y * 0.5 + 0.5 ) * hh * 1.2 + 0.001, 0.0 ), 1.0 ); vS = vec2( f, seed.w * 50.0 + i );
  vC = vec4( 0.35 * uSky[ 0 ] + 0.5 * horizon( v ) + lampLight( p, v, 4.0 ) * 0.14, ( 1.0 - f ) * 0.5 * smoothstep( R, R * 0.6, distance( q, mid ) ) * smoothstep( 0.2, 0.6, dist ) ); gl_Position = c;
}`;
const SPLASH_FS = /* glsl */`
varying vec2 vQ; varying vec4 vC; varying vec2 vS; float h1( float n ) { return fract( sin( n * 91.7 ) * 4375.5 ); }
void main() {
  float a = 0.0; vec2 q = vec2( vQ.x, vQ.y * 0.5 + 0.5 ); for ( int i = 0; i < 7; i ++ ) { float n = vS.y + float( i ), x = ( float( i ) / 6.0 - 0.5 ) * 1.7 + ( h1( n ) - 0.5 ) * 0.25, y = ( 0.35 + 0.6 * h1( n + 9.0 ) ) * ( 1.0 - 0.45 * x * x ), r = 0.05 + 0.07 * h1( n + 5.0 ); vec2 d = ( q - vec2( x, y ) ) * vec2( 1.0, 0.8 ); a += smoothstep( r, r * 0.4, length( d ) ); }
  float ring = abs( length( vec2( vQ.x, ( q.y - 0.10 ) * 3.0 ) ) - 0.8 ); a += 0.45 * smoothstep( 0.16, 0.0, ring ) * step( q.y, 0.35 ); a = min( a, 1.0 ) * vC.a; if ( a < 0.004 ) discard; gl_FragColor = vec4( vC.rgb * a, a );
}`;
// Drips: water gathers at the edge, lets go, falls freely and splashes (the second half of the instances).
const DRIP_VS = /* glsl */`
attribute vec4 seed, eave; attribute float land; uniform float uAmount; varying vec2 vQ; varying vec4 vC; varying vec2 vS;
#include <common>
${COMMON}
void main() {
  vQ = position.xy; vC = vec4( 0.0 ); vS = vec2( 0.0 ); gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 ); float flow = abs( eave.w ), sd = fract( seed.x * 7.0 + eave.x * 13.7 + eave.z * 5.1 ), per = mix( 2.6, 0.35, flow * uAmount ) * ( 0.7 + 0.6 * sd ), t = mod( uTime + sd * 37.0, per ); vec3 p = eave.xyz; float g = 0.03; vec2 q = p.xz; float below = max( land, uGround );
  float H = p.y - below, tf = sqrt( 2.0 * H / 9.81 ), hang = max( per - tf - 0.25, 0.05 ); vec3 e = p - cameraPosition; float dist = length( e ); if ( dist > 28.0 ) return; vec3 v = e / dist; vec3 rt = normalize( vec3( - v.z, 0.0, v.x ) ); float px = uPx * dist, D = 0.0036, d = max( D, px * 1.1 ); vec3 o; float al;
  if ( eave.w > 0.0 ) { float u = t - hang; if ( u < 0.0 ) { float s = smoothstep( -0.6, 0.0, u ); o = vec3( 0.0, - 0.004 * s - 0.002, 0.0 ) + rt * vQ.x * 0.5 * d * ( 0.4 + 0.6 * s ) + vec3( 0.0, vQ.y * 0.5 * d * ( 0.5 + 0.8 * s ), 0.0 ); al = 0.8 * s; } else { float y = 4.905 * u * u; if ( y > H ) return; float len = max( 9.81 * u / 50.0, d ); o = vec3( 0.0, - y, 0.0 ) + rt * vQ.x * 0.5 * d + vec3( 0.0, vQ.y * 0.5 * len, 0.0 ); al = min( 0.7, 0.20 + 0.012 / len ); } }
  else { float u = t - hang - tf; if ( u < 0.0 || u > 0.22 || H < 0.4 ) return; float f = u / 0.22, w = 0.012 + 0.05 * sqrt( f ); o = vec3( 0.0, - H + 0.002, 0.0 ) + rt * vQ.x * w + vec3( 0.0, ( vQ.y * 0.5 + 0.5 ) * ( 0.01 + 0.10 * f * ( 1.1 - f ) ), 0.0 ); al = 0.4 * ( 1.0 - f ); D = d; vS = vec2( 1.0, sd * 50.0 + floor( uTime / per ) ); if ( w < px ) return; }
  vec3 wp = p + o; if ( inRoom( wp, vec3( 0.0 ) ) ) return; vC = vec4( 0.25 * uSky[ 0 ] + 0.6 * horizon( v ) + 0.1 * uSky[ 5 ] + lampLight( wp, v, 6.0 ) * 0.12, al * D / d * smoothstep( 0.0, 0.15, uAmount ) ); gl_Position = projectionMatrix * viewMatrix * vec4( wp, 1.0 );
}`;
const DRIP_FS = SPLASH_FS.replace('void main() {', 'void main() { if ( vS.x < 0.5 ) { float r = dot( vQ, vQ ); if ( r > 1.0 ) discard; float b = vC.a * ( 1.0 - r * r ); gl_FragColor = vec4( vC.rgb * b, b ); return; }');
