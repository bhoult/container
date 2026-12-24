// The air between the eye and everything else: clear-air distance haze (blue far away) and ground mist, coloured by the sky behind.
// It replaces three's fog chunks for ALL materials: anything with `fog = true` (the default) takes it, as long as scene.fog is set (atmosphere.ts sets it).
//   Built-in materials: nothing to do; keep `#include <fog_vertex>` and `#include <fog_fragment>` when patching shaders.
//   ShaderMaterial: { fog: true, uniforms: UniformsUtils.merge([UniformsLib.fog, own]) } and the four fog includes; the vertex shader needs `mvPosition`.
//   Or by hand: uniforms from `hazeUniforms` (by reference), GLSL from `HAZE_GLSL`: c = hazed(c, worldPoint - eye, eye).
// Premultiplied glass: define AIR_PREMULTIPLIED on the material, so that the haze in front of it is not added twice.
import * as THREE from 'three';

const N = 7;
/** 0: clear air extinction per metre rgb, 1/height   1: mist per metre, 1/height, base height, sky share of its light   2: sun direction, forward scattering g
 *  3: sunlight scattered by mist rgb   4, 5: box without mist (the house) lo, hi; 4.w = 1 when there is one   6: colour of the mist rgb */
export const air = new Float32Array(N * 4);
export const LOW_W = 64, LOW_H = 16;
/** The sky, very small and smooth: 64 bearings x 16 heights from the horizon (row 0) to the zenith. Filled by atmosphere.ts. */
export const skyLow = new THREE.DataTexture(new Uint16Array(LOW_W * LOW_H * 4), LOW_W, LOW_H, THREE.RGBAFormat, THREE.HalfFloatType);
skyLow.minFilter = skyLow.magFilter = THREE.LinearFilter; skyLow.wrapS = THREE.RepeatWrapping; skyLow.colorSpace = THREE.NoColorSpace; skyLow.needsUpdate = true;
skyLow.clone = function () { return this; }; // three clones the uniforms of every material; this one must stay shared (typed arrays are passed by reference anyway)
export const hazeUniforms = { uAir: { value: air }, uSkyLow: { value: skyLow } };

export const HAZE_PARS = /* glsl */`
#ifndef HAZE_PARS
#define HAZE_PARS
uniform vec4 uAir[ ${N} ]; uniform sampler2D uSkyLow;
/** Colour of the sky low in direction v (unit, world). */
vec3 hazeSky( vec3 v ) { return textureLod( uSkyLow, vec2( atan( v.z, v.x ) * 0.15915494 + 0.5, max( asin( clamp( v.y, 0.0, 1.0 ) ) * 0.63661977, 0.045 ) ), 0.0 ).rgb; }
/** Mist passed between distances a and b along v from height y. */
float mistPath( float y, float vy, float a, float b ) { float k = uAir[ 1 ].y, s = vy * k; float e = exp( - max( ( y - uAir[ 1 ].z + vy * a ) * k, - 1.0 ) ), l = b - a, x = s * l; return e * ( abs( x ) < 1e-3 ? l : ( 1.0 - exp( - clamp( x, - 6.0, 60.0 ) ) ) / s ); }
/** Share of light that comes through the mist over d metres along v from the eye; the air inside the house is clear. */
float mistThrough( vec3 v, float d, vec3 eye ) {
  float mist = mistPath( eye.y, v.y, 0.0, d );
  if ( uAir[ 4 ].w > 0.5 ) { vec3 iv = 1.0 / ( v + vec3( 1e-6 ) ), a = ( uAir[ 4 ].xyz - eye ) * iv, b = ( uAir[ 5 ].xyz - eye ) * iv, lo = min( a, b ), hi = max( a, b ); float n = max( max( lo.x, max( lo.y, lo.z ) ), 0.0 ), f = min( min( hi.x, min( hi.y, hi.z ) ), d ); if ( f > n ) mist -= mistPath( eye.y, v.y, n, f ); }
  return exp( - uAir[ 1 ].x * max( mist, 0.0 ) );
}
vec3 mistColour( vec3 v, vec3 sky ) { float g = uAir[ 2 ].w, q = 1.0 + g * g - 2.0 * g * dot( v, uAir[ 2 ].xyz ); return mix( uAir[ 6 ].rgb, sky, uAir[ 1 ].w ) + uAir[ 3 ].rgb * ( 1.0 - g * g ) / ( 12.5664 * q * sqrt( q ) ); }
/** What the air does over the ray r (from eye to point): light = light * through + added. */
void hazeAlong( vec3 r, vec3 eye, out vec3 through, out vec3 added ) {
  float d = length( r ); vec3 v = r / max( d, 1e-4 ); float m = mistThrough( v, d, eye ), lift = max( 0.0, v.y * d ); vec3 t = exp( - uAir[ 0 ].rgb * d * exp( - 0.5 * lift * uAir[ 0 ].w ) ), sky = hazeSky( v );
  through = t * m; added = sky * ( 1.0 - t ) * m + mistColour( v, sky ) * ( 1.0 - m );
}
vec3 hazed( vec3 c, vec3 r, vec3 eye ) { vec3 t, a; hazeAlong( r, eye, t, a ); return c * t + a; }
#endif
`;
export const HAZE_GLSL = HAZE_PARS;

const C = THREE.ShaderChunk as Record<string, string>;
C.fog_pars_vertex = /* glsl */`
#ifdef USE_FOG
	varying float vFogDepth; varying vec3 vFogRay;
#endif
`;
C.fog_vertex = /* glsl */`
#ifdef USE_FOG
	vFogDepth = - mvPosition.z; vFogRay = mvPosition.xyz * mat3( viewMatrix ); // from the eye to this point, in world axes
#endif
`;
C.fog_pars_fragment = /* glsl */`
#ifdef USE_FOG
	varying float vFogDepth; varying vec3 vFogRay;
	${HAZE_PARS}
#endif
`;
C.fog_fragment = /* glsl */`
#ifdef USE_FOG
	{ vec3 airT, airA; hazeAlong( vFogRay, cameraPosition, airT, airA );
	#if defined( PREMULTIPLIED_ALPHA ) || defined( AIR_PREMULTIPLIED )
		airA *= gl_FragColor.a;
	#endif
	gl_FragColor.rgb = gl_FragColor.rgb * airT + airA; }
#endif
`;
Object.assign(THREE.UniformsLib.fog, hazeUniforms);
for (const s of Object.values(THREE.ShaderLib)) if ('fogColor' in s.uniforms) Object.assign(s.uniforms, hazeUniforms);
