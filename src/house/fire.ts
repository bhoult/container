// Fire: flames marched through the volume each fireplace marks (`fire_*` meshes), sparks over open pits, smoke from chimney cowls.
import * as THREE from 'three';
import { moves } from '../engine/look-settings';

let noise: THREE.Data3DTexture | undefined;
/** Soft tiling noise in two channels, 32³. */
function noise3() {
  if (noise) return noise; const N = 32, d = new Uint8Array(N * N * N * 2); let s = 1234567; const rnd = () => { s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6D2B79F5 | 0; return (s >>> 8 & 0xffff) / 65535; };
  const mix = (p: number, q: number, t: number) => p + (q - p) * t, ease = (t: number) => t * t * (3 - 2 * t);
  const grid = (n: number) => {
    const g = new Float32Array(n * n * n).map(rnd), v = (p: number, q: number, w: number) => g[(w % n) * n * n + (q % n) * n + p % n];
    return (x: number, y: number, z: number) => { const X = x * n / N, Y = y * n / N, Z = z * n / N, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z), a = ease(X - i), b = ease(Y - j); const layer = (w: number) => mix(mix(v(i, j, w), v(i + 1, j, w), a), mix(v(i, j + 1, w), v(i + 1, j + 1, w), a), b); return mix(layer(k), layer(k + 1), ease(Z - k)); };
  };
  const ch = [0, 1].map(() => [grid(4), grid(8), grid(16)]); for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const c of ch) d[o++] = 255 * (c[0](x, y, z) * 0.55 + c[1](x, y, z) * 0.3 + c[2](x, y, z) * 0.15);
  noise = new THREE.Data3DTexture(d, N, N, N); noise.format = THREE.RGFormat; noise.minFilter = noise.magFilter = THREE.LinearFilter; noise.wrapS = noise.wrapT = noise.wrapR = THREE.RepeatWrapping; noise.unpackAlignment = 1; noise.needsUpdate = true; return noise;
}
const box = new THREE.BoxGeometry(1, 1, 1);
export interface FireLevel { /** 0 to 1 */ on: { value: number }; /** radiance of a bright flame, set to suit the room's light */ glow: { value: number }; time: { value: number }; flicker: { value: number } }

/** Flames filling the box `lo`..`hi` (metres, in the parent's frame). */
export function flames(lo: THREE.Vector3, hi: THREE.Vector3, u: FireLevel, seed: number): THREE.Mesh {
  const size = hi.clone().sub(lo), wide = Math.max(size.x, size.z) / size.y, grow = new THREE.Vector3(size.x * 1.04, size.y * 1.12, size.z * 1.04);
  const m = new THREE.RawShaderMaterial({
    name: 'flames', transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, glslVersion: THREE.GLSL3,
    uniforms: { uNoise: { value: noise3() }, uSize: { value: grow }, uT: u.time, uOn: u.on, uGlow: u.glow, uFlick: u.flicker, uSeed: { value: seed * 7.31 }, uWide: { value: wide } },
    vertexShader: /* glsl */`precision highp float; uniform mat4 modelMatrix, modelViewMatrix, projectionMatrix; uniform vec3 cameraPosition, uSize; in vec3 position; out vec3 vP; out vec3 vE;
      void main() { vP = position * uSize; vE = ( inverse( modelMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz * uSize; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
    fragmentShader: /* glsl */`
      precision highp float; precision highp sampler3D; uniform sampler3D uNoise; uniform vec3 uSize; uniform float uT, uOn, uGlow, uFlick, uSeed, uWide; in vec3 vP; in vec3 vE; layout( location = 0 ) out vec4 o;
      /** Density of flame at a point: tongues that rise, thin out and tear off. p.y counts from the bottom; h comes back as the height within the local tongue. */
      float heat( vec3 p, out float h ) {
        float H = uSize.y, y = p.y / H, f = 0.62 / H; vec2 w = texture( uNoise, vec3( p.x, p.y * 0.5, p.z ) * f * 0.55 + uSeed - vec3( 0.0, uT * 0.30, uT * 0.05 ) ).rg - 0.5; vec2 e = p.xz + w * H * ( 0.10 + 0.95 * y );
        float tall = mix( 0.42, 1.25, texture( uNoise, vec3( e.x * f * 1.2, uT * 0.15, e.y * f * 1.2 ) + uSeed ).g ) * ( 0.84 + 0.16 * uFlick ) * uOn; h = y / max( tall, 0.01 ); if ( h > 1.0 ) return 0.0;
        float n = texture( uNoise, vec3( e.x, p.y * 0.38, e.y ) * f * 1.7 + uSeed - vec3( 0.0, uT * 0.60, 0.0 ) ).g * 0.58 + texture( uNoise, vec3( e.x, p.y * 0.36, e.y ) * f * 4.6 - vec3( 0.0, uT * 1.30, uT * 0.1 ) ).r * 0.42;
        vec2 r = abs( e ) / ( uSize.xz * 0.5 ); float out0 = length( pow( r, vec2( 1.0 + min( uWide, 3.0 ) * 0.5 ) ) ); float th = mix( 0.27, 0.66, pow( h, 0.75 ) ) + 0.40 * smoothstep( 0.35, 1.0, out0 );
        return smoothstep( th, th + 0.15, n ) * smoothstep( 0.0, 0.04, y );
      }
      void main() {
        vec3 d = normalize( vP - vE ), i = 1.0 / d, a = ( - uSize * 0.5 - vE ) * i, b = ( uSize * 0.5 - vE ) * i, n = min( a, b ), x = max( a, b ); float t0 = max( max( max( n.x, n.y ), n.z ), 0.0 ), t1 = min( min( x.x, x.y ), x.z ); if ( t1 <= t0 || uOn < 0.004 ) discard;
        const int N = 32; float dt = ( t1 - t0 ) / float( N ), j = fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) + uT ) * 43758.5453 ), thick = 0.0; vec3 c = vec3( 0.0 );
        for ( int k = 0; k < N; k ++ ) {
          vec3 p = vE + d * ( t0 + ( float( k ) + j ) * dt ); p.y += uSize.y * 0.5; float h, v = heat( p, h ); if ( v < 0.004 ) continue; float T = clamp( v * 1.1 - h * 0.75 + 0.15, 0.0, 1.0 );
          c += mix( vec3( 0.85, 0.13, 0.014 ), vec3( 1.0, 0.46, 0.13 ), T ) * v * ( 0.35 + T ) * dt; thick += v * dt;
        }
        float s = 1.0 / ( uSize.y * 0.14 ); c = 1.0 - exp( - c * s * 1.7 ); o = vec4( c * uGlow, min( 0.9, max( thick * s * 0.7, 0.6 * max( c.r, max( c.g, c.b ) ) ) ) ); // thick flame grows yellow and hides what is behind it
      }`,
  });
  moves(m); const mesh = new THREE.Mesh(box, m); mesh.name = 'flames'; mesh.scale.copy(grow); mesh.position.copy(lo).add(hi).multiplyScalar(0.5); mesh.position.y = lo.y + grow.y / 2; mesh.renderOrder = 7; mesh.castShadow = mesh.receiveShadow = false; mesh.userData.cat = 'fire'; return mesh;
}

const quad = new THREE.PlaneGeometry(1, 1);
const billboards = (n: number) => { const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv); const a = new Float32Array(n * 4).map((_, i) => Math.abs(Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1); g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; return g; };
const sprite = (name: string, n: number, m: THREE.ShaderMaterial, at: THREE.Vector3) => { moves(m); const mesh = new THREE.Mesh(billboards(n), m); mesh.position.copy(at); mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.name = name; mesh.userData.cat = 'fire'; return mesh; };
/** Sparks rising from an open fire at `at` (radius r). */
export function sparks(at: THREE.Vector3, r: number, u: FireLevel): THREE.Mesh {
  return sprite('sparks', 26, new THREE.ShaderMaterial({
    name: 'sparks', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: u.time, uOn: u.on, uGlow: u.glow, uR: { value: r } },
    vertexShader: /* glsl */`uniform float uT, uR, uOn; attribute vec4 seed; varying float vA; varying vec2 vQ;
      void main() {
        float per = 1.6 + seed.x * 2.2, c = uT / per + seed.y * 7.0, a = fract( c ), n = floor( c ); vec2 h = fract( sin( vec2( n * 12.9 + seed.z * 78.2, n * 39.3 + seed.w * 11.1 ) ) * 43758.5 ); float ang = h.y * 6.283;
        vec3 p = vec3( cos( ang ), 0.0, sin( ang ) ) * uR * ( 0.2 + 0.6 * seed.w ); p.y = a * ( 0.9 + seed.z * 1.2 ); p.xz += vec2( sin( a * 9.0 + seed.x * 6.0 ), cos( a * 7.0 + seed.y * 6.0 ) ) * 0.10 * a + vec2( 0.15, 0.05 ) * a * a;
        vA = step( h.x, 0.55 ) * uOn * ( 1.0 - a ) * smoothstep( 0.0, 0.08, a ); vQ = uv * 2.0 - 1.0; vec4 v = modelViewMatrix * vec4( p, 1.0 ); v.xy += position.xy * mix( 0.011, 0.004, a ); gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: /* glsl */`uniform float uGlow; varying float vA; varying vec2 vQ; void main() { gl_FragColor = vec4( vec3( 1.0, 0.42, 0.10 ) * uGlow * 3.0 * vA * ( 1.0 - smoothstep( 0.2, 1.0, length( vQ ) ) ), 1.0 ); }`,
  }), at);
}
/** Smoke from a chimney top at `at`. `light` is the light around it (radiance), `wind` its drift. */
export function smoke(at: THREE.Vector3, u: FireLevel, light: { value: THREE.Color }, wind: { value: THREE.Vector2 }): THREE.Mesh {
  return sprite('smoke', 34, new THREE.ShaderMaterial({
    name: 'smoke', transparent: true, depthWrite: false, uniforms: { uT: u.time, uOn: u.on, uL: light, uWind: wind, uNoise: { value: noise3() } },
    vertexShader: /* glsl */`uniform float uT, uOn; uniform vec2 uWind; attribute vec4 seed; varying float vA, vS; varying vec2 vQ;
      void main() {
        float a = fract( uT / 9.0 + seed.x ); vec3 p = vec3( 0.0, 2.6 * a + 0.5 * sqrt( a ), 0.0 ); p.xz += uWind * ( 3.2 * a * a + 0.5 * a ) + ( seed.yz - 0.5 ) * 0.7 * a; float s = 0.10 + 1.25 * a, r = seed.w * 6.28 + a * ( seed.y - 0.5 ) * 3.0;
        vA = uOn * smoothstep( 0.0, 0.05, a ) * pow( 1.0 - a, 1.6 ) * 0.17; vQ = uv * 2.0 - 1.0; vS = seed.w; vec4 v = modelViewMatrix * vec4( p, 1.0 ); v.xy += mat2( cos( r ), sin( r ), - sin( r ), cos( r ) ) * position.xy * s; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: /* glsl */`precision highp sampler3D; uniform sampler3D uNoise; uniform vec3 uL; uniform float uT; varying float vA, vS; varying vec2 vQ;
      void main() { float n = texture( uNoise, vec3( vQ * 0.42 + vS * 3.0, uT * 0.025 + vS ) ).r; float d = ( 1.0 - smoothstep( 0.15, 1.0, length( vQ ) ) ) * smoothstep( 0.28, 0.68, n ); if ( vA * d < 0.002 ) discard; gl_FragColor = vec4( uL, vA * d ); }`,
  }), at);
}
/** A lively, never repeating flicker around 1. */
export const flicker = (t: number) => 1 + 0.10 * Math.sin(t * 5.1 + 1.7 * Math.sin(t * 1.3)) + 0.07 * Math.sin(t * 11.3 + 2.1 * Math.sin(t * 2.9)) + 0.04 * Math.sin(t * 23.9 + Math.sin(t * 7.1)) - 0.05 * Math.max(0, Math.sin(t * 0.83)) * Math.sin(t * 17);
