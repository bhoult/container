// Light at the cars' place. The home's light is baked and knows nothing of it, and real lamps of three.js would make every shader of the program anew: so the roof's shade, the shade under the cars and the
// lamps under the roof are worked out in the shader here, for the ground (world/ground.ts) and for what stands on the place (parking.ts).
import * as THREE from 'three';
import { shared } from '../engine/lighting';
import { kelvin, LUX } from '../house/glow';
import { type ParkingLayout, ROOF, toLocal } from './parking-layout';

const v4 = () => new THREE.Vector4();
/** uPk: middle x, z, cosine and sine of the turn. uPkD: half width, half depth, height, kind (0 nothing, 1 pad, 2 carport, 3 garage). uPkR: roof from x -x to x, back z, front z, height. uPkC: cars, x and z, 1 for there. uPkL: lamps, place and strength. */
export const PARK = { uPk: { value: v4() }, uPkD: { value: v4() }, uPkR: { value: v4() }, uPkC: { value: [v4(), v4()] }, uPkL: { value: [v4(), v4()] }, uPkI: { value: new THREE.Color(0, 0, 0) } };
const WARM = kelvin(2700);
export const LAMP_AREA = 1.2 * 0.064; /** Radiance of the lamp's glass by its lumens, no brighter than a camera shows it (house/glow.ts). */
export const lampGlow = (lm: number) => Math.min(0.12, lm * LUX / (Math.PI * LAMP_AREA));
export function aimPark(l: ParkingLayout | null, lamps: { p: number[]; lm: number }[]) {
  PARK.uPkD.value.set(0, 0, 0, 0); if (!l) return; PARK.uPk.value.set(l.x, l.z, Math.cos(l.turn), Math.sin(l.turn)); PARK.uPkD.value.set(l.w / 2, l.d / 2, l.h, l.kind === 'pad' ? 1 : l.kind === 'carport' ? 2 : 3);
  if (l.kind !== 'pad') { const r = ROOF[l.kind]; PARK.uPkR.value.set(l.w / 2 + r.side, -l.d / 2 - r.back, l.d / 2 + r.front, (r.yf + r.yb) / 2 - 0.05); } PARK.uPkC.value.forEach((v, i) => { const c = l.cars[i]; if (c) { const [x, z] = toLocal(l, c.x, c.z); v.set(x, z, 1, 0); } else v.set(0, 0, 0, 0); }); PARK.uPkL.value.forEach((v, i) => { const q = lamps[i]; if (q) v.set(q.p[0], q.p[1], q.p[2], q.lm / 900); else v.set(0, 3, 0, 0); });
}
/** How far the lamps are up, 0 to 1. */
export function dimPark(k: number) { PARK.uPkI.value.copy(WARM).multiplyScalar(k * 900 * LUX / Math.PI); }

export const PARK_GLSL = /* glsl */`
uniform vec4 uPk, uPkD, uPkR, uPkC[ 2 ], uPkL[ 2 ]; uniform vec3 uPkI;
vec3 pkTurn( vec3 d ) { return vec3( d.x * uPk.z - d.z * uPk.w, d.y, d.x * uPk.w + d.z * uPk.z ); }
vec3 pkTo( vec3 p ) { return pkTurn( vec3( p.x - uPk.x, p.y, p.z - uPk.y ) ); }
vec3 pkEdge( vec3 a, vec3 b ) { float x = dot( a, b ), y = abs( x ), v = ( .8543985 + ( .4965155 + .0145206 * y ) * y ) / ( 3.4175940 + ( 4.1616724 + y ) * y ); return cross( a, b ) * ( x > 0. ? v : .5 * inversesqrt( max( 1. - x * x, 1e-7 ) ) - v ); }
/** Share of the hemisphere over n that a rectangle fills, weighted as light is: middle m, half sides u and v. */
float pkQuad( vec3 p, vec3 n, vec3 m, vec3 u, vec3 v ) { vec3 q = m - p, a = normalize( q - u - v ), b = normalize( q + u - v ), c = normalize( q + u + v ), d = normalize( q - u + v ); vec3 F = pkEdge( a, b ) + pkEdge( b, c ) + pkEdge( c, d ) + pkEdge( d, a ); if ( dot( F, q ) < 0. ) F = - F; float l = length( F ); return clamp( ( l * l + dot( F, n ) ) / ( l + 1. ), 0., 1. ); }
float pkRoof( vec3 p, vec3 n ) { return uPkD.w < 1.5 || p.y > uPkR.w - .02 ? 0. : pkQuad( p, n, vec3( 0., uPkR.w, ( uPkR.y + uPkR.z ) * .5 ), vec3( uPkR.x, 0., 0. ), vec3( 0., 0., ( uPkR.z - uPkR.y ) * .5 ) ); }
/** Light of the lamps under the roof, all round. */
vec3 pkLamps( vec3 p, vec3 n ) { float s = 0.; for ( int i = 0; i < 2; i ++ ) { if ( uPkL[ i ].w <= 0. ) continue; vec3 L = uPkL[ i ].xyz - p; float d2 = dot( L, L ) + .02, k = 1. / sqrt( d2 ); s += uPkL[ i ].w * max( dot( n, L ) * k, 0. ) * max( L.y * k, 0. ) / d2; } return uPkI * s; }
/** What comes in through the glazed doors of the garage. */
float pkDoors( vec3 p, vec3 n ) { return pkQuad( p, n, vec3( 0., 1.95, uPkD.y - .1 ), vec3( 2.7, 0., 0. ), vec3( 0., 1.25, 0. ) ); }
/** The ground: rgb light of the lamps, a the share of the sky that is left. */
vec4 pkGround( vec3 w, vec3 nw ) {
  if ( uPkD.w < .5 ) return vec4( 0., 0., 0., 1. ); vec3 p = pkTo( w ), n = pkTurn( nw ); vec2 o = abs( p.xz ) - uPkD.xy; float far = max( o.x, o.y ); if ( far > 9. ) return vec4( 0., 0., 0., 1. ); p.y = max( p.y, 0. );
  float s = 1., c = 1.; vec3 e = vec3( 0. );
  if ( uPkD.w > 2.5 ) { float H = uPkD.z * .5; if ( o.x > 0. ) s -= pkQuad( p, n, vec3( sign( p.x ) * uPkD.x, H, 0. ), vec3( 0., 0., uPkD.y ), vec3( 0., H, 0. ) ); if ( o.y > 0. ) { s -= pkQuad( p, n, vec3( 0., H, sign( p.z ) * uPkD.y ), vec3( uPkD.x, 0., 0. ), vec3( 0., H, 0. ) ); if ( p.z > 0. ) e += uPkI * 1.1 * pkDoors( p, n ); } }
  else { s -= .95 * pkRoof( p, n ); for ( int i = 0; i < 2; i ++ ) if ( uPkC[ i ].z > 0. ) { float f = pkQuad( p, n, vec3( uPkC[ i ].x, .34, uPkC[ i ].y ), vec3( .86, 0., 0. ), vec3( 0., 0., 2.2 ) ); c *= 1. - .97 * f; } if ( uPkD.w > 1.5 ) e = pkLamps( p, n ) * c * c; }
  return mix( vec4( e, max( s, .02 ) * c ), vec4( 0., 0., 0., 1. ), smoothstep( 6., 9., far ) );
}`;
/** For what stands on the place. 'in': ambient light and reflections come from the picture taken at `uPkP`, and are led from there to the place of the point; 'out': the open sky without what the roof hides. */
export const parkSurface = (zone: 'in' | 'out', probe: THREE.IUniform) => (s: THREE.WebGLProgramParametersWithUniforms) => {
  Object.assign(s.uniforms, PARK, { uPkP: probe }); const was = 'ambientE = SKY_E( geometryNormal );\n  #endif'; if (!s.fragmentShader.includes(was)) console.error('parking: the light of a surface has changed (engine/lighting.ts)');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uPkP;\n${PARK_GLSL}`).replace(was, zone === 'out' ? /* glsl */`{ vec3 pq = pkTo( vWp ), pn = pkTurn( wN ); float open = 1. - .92 * pkRoof( pq, pn ); ambientE = SKY_E( geometryNormal ) * open; if ( uPkD.w < 2.5 ) ambientE += pkLamps( pq, pn ); specOcc = open; }
  #endif` : /* glsl */`{ vec3 pq = pkTo( vWp ), pn = pkTurn( wN ); float here, there; if ( uPkD.w > 2.5 ) { here = pkDoors( pq, pn ) + .05; there = pkDoors( uPkP, pn ) + .05; } else { here = 1.1 - pkRoof( pq, pn ); there = 1.1 - pkRoof( uPkP, pn ); }
    ambientE = SKY_E( geometryNormal ) * clamp( here / there, .35, 2.2 ); if ( uPkD.w > 1.5 ) ambientE = max( ambientE + pkLamps( pq, pn ) - pkLamps( uPkP, pn ) * .8, ambientE * .15 ); }
  #endif`);
};

/** Road dust on a car: thick on the sills and tyres, thin on what lies flat. After parkSurface, on materials of its own (the key must say so). */
export const roadDust = (s: THREE.WebGLProgramParametersWithUniforms) => {
  s.uniforms.uRdWet = shared.wet; // the weather's own patch comes later and brings its own names
  s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
uniform float uRdWet;
float rdHash( vec3 p ) { p = fract( p * .3183 + .1 ); p *= 17.; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float rdNoise( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3. - 2. * f ); return mix( mix( mix( rdHash( i ), rdHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( rdHash( i + vec3( 0, 1, 0 ) ), rdHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( rdHash( i + vec3( 0, 0, 1 ) ), rdHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( rdHash( i + vec3( 0, 1, 1 ) ), rdHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`)
    .replace('#include <roughnessmap_fragment>', /* glsl */`#include <roughnessmap_fragment>
float dust = .6 * rdNoise( vWp * vec3( 5., 3., 5. ) ) + .4 * rdNoise( vWp * 23. ); dust = clamp( ( .40 * smoothstep( .85, .15, vWp.y ) + .10 * smoothstep( .6, .95, normalize( vWn ).y ) ) * ( .35 + 1.1 * dust ), 0., .5 ) * ( 1. - .7 * uRdWet ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .25, .21, .165 ), dust * .55 ); roughnessFactor = mix( roughnessFactor, .92, dust );`)
    .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1. - dust; material.clearcoatRoughness = min( 1., material.clearcoatRoughness + .35 * dust );\n#endif');
};
