// What rain and snow do to surfaces outside, and the shelter map that says where they reach.
//   shelter        uniform objects: add them to any shader (Object.assign(s.uniforms, shelter)) together with SHELTER_GLSL. src/world/weather-shelter.ts keeps them current.
//   openAbove(p)   1 under open sky, 0 under a roof, deck or table; soft edge. For lying snow.
//   rainReach(p)   the same along the slanted path of the falling rain (or snow), so that it blows in under a porch.
//   rainRings(xz,t) normal offset of the rings that drops make in standing water (in WX_NOISE).
// Both maps hold the height of whatever is on top, seen from above, over a rectangle round the house; outside it they say "open".
import * as THREE from 'three';
import * as lighting from './lighting';

const far = () => { const t = new THREE.DataTexture(new Float32Array([-1000, 0, 0, 1]), 1, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
export const shelter = {
  uCover: { value: far() as THREE.Texture }, uFall: { value: far() as THREE.Texture },
  uCoverRect: { value: new THREE.Vector4(0, 0, 1, 1) },   // least x, least z, 1 / width, 1 / depth
  uFallRect: { value: new THREE.Vector4(0, 0, 1, 1) },
  uFallSlope: { value: new THREE.Vector2(0, 0) },          // metres that the rain drifts in x and z per metre of fall
};
export const SHELTER_GLSL = /* glsl */`
#ifndef WX_SHELTER
#define WX_SHELTER
uniform highp sampler2D uCover, uFall; uniform vec4 uCoverRect, uFallRect; uniform vec2 uFallSlope;
float wxOver( highp sampler2D m, vec4 r, vec2 q, float y ) {
  vec2 t = ( q - r.xy ) * r.zw; if ( t.x <= 0.0 || t.y <= 0.0 || t.x >= 1.0 || t.y >= 1.0 ) return 1.0; vec2 d = r.zw * 0.05;
  vec4 h = vec4( textureLod( m, t + d * vec2( 1.0, 0.4 ), 0.0 ).r, textureLod( m, t + d * vec2( -0.4, 1.0 ), 0.0 ).r, textureLod( m, t + d * vec2( -1.0, -0.4 ), 0.0 ).r, textureLod( m, t + d * vec2( 0.4, -1.0 ), 0.0 ).r );
  return dot( 1.0 - smoothstep( 0.05, 0.12, h - y ), vec4( 0.25 ) );
}
float openAbove( vec3 p ) { return wxOver( uCover, uCoverRect, p.xz, p.y ); }
float rainReach( vec3 p ) { return wxOver( uFall, uFallRect, p.xz + uFallSlope * p.y, p.y ); }
#endif
`;
export const WX_NOISE = /* glsl */`
#ifndef WX_NOISE
#define WX_NOISE
float wxHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
vec2 wxHash2( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * vec3( 0.1031, 0.1030, 0.0973 ) ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.xx + q.yz ) * q.zy ); }
float wxNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( wxHash( i ), wxHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( wxHash( i + vec2( 0.0, 1.0 ) ), wxHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
/** the slope of wxNoise */
vec2 wxSlope( vec2 p ) { vec2 i = floor( p ), f = p - i, u = f * f * ( 3.0 - 2.0 * f ), du = 6.0 * f * ( 1.0 - f ); float a = wxHash( i ), b = wxHash( i + vec2( 1.0, 0.0 ) ), c = wxHash( i + vec2( 0.0, 1.0 ) ), d = wxHash( i + 1.0 ); return du * vec2( mix( b - a, d - c, u.y ), mix( c - a, d - b, u.x ) ); }
vec2 wxRing( vec2 p, float t, float cell, float seed ) {
  vec2 g = p / cell, b = floor( g ); float h = wxHash( b + seed ), per = 0.55 + 0.5 * h, k = t / per + h * 7.0, i = floor( k ), f = fract( k );
  vec2 d = g - b - 0.5 - ( wxHash2( b + mod( i, 97.0 ) * 1.7 + seed ) - 0.5 ) * 0.5; float r = length( d ) * cell, x = ( r - f * per * 0.2 ) / 0.007;
  return d / max( length( d ), 1e-3 ) * exp( -0.35 * x * x ) * sin( x * 1.9 ) * ( 1.0 - f ) * ( 1.0 - f ) * smoothstep( 0.5, 0.34, length( d ) );
}
vec2 rainRings( vec2 p, float t ) { return wxRing( p, t, 0.17, 0.0 ) + wxRing( p.yx + 3.7, t + 0.31, 0.23, 11.0 ).yx + wxRing( p + 9.1, t + 0.17, 0.31, 23.0 ); }
#endif
`;

/** How a surface takes weather, by the name of its texture set: x soaks and darkens, y beads and runs (paint, metal), z stands in puddles, w how much snow holds on it. */
const habits = new Map<string, THREE.Vector4>(); const habit = (name: string) => { let v = habits.get(name); if (!v) habits.set(name, v = habitOf(name)); return v; };
function habitOf(name: string): THREE.Vector4 {
  const n = name.replace(/^lib_/, '');
  if (/^(glass|mirror|emit|screen|fire|water)/.test(n)) return new THREE.Vector4(0, 0, 0, 0);
  if (/^(leaf_|grass_blade|stem|bark|flower|ph_potted)/.test(n)) return new THREE.Vector4(0.1, 0.3, 0, 0.45); // frost and a dusting, no sheet
  if (/^(wood|oak|walnut|ply|pine|cedar|butcher|osb|floor_oak|floor_walnut|wicker|jute)/.test(n)) return new THREE.Vector4(1, 0.1, 1, 1);
  if (/^(linen|boucle|cotton|velvet|knit|rug|towel|curtain)/.test(n)) return new THREE.Vector4(0.9, 0, 0, 1);
  if (/^(corten|concrete|floor_concrete|brick|stone|plaster|ground|tile|floor)/.test(n)) return new THREE.Vector4(0.75, 0.1, 1, 1);
  return new THREE.Vector4(0.22, 1, 0.8, 1);
}
const BODY = /* glsl */`
float wxGloss = 0.0;
if ( uWet + uSnow > 0.001 && uHabit.w > 0.0 ) {
  vec3 wxN = normalize( vWn ); if ( ! gl_FrontFacing ) wxN = - wxN; float wxUp = wxN.y, wxFlat = smoothstep( 0.80, 0.97, wxUp );
  vec3 wxQ = vWp + wxN * vec3( 0.09, 0.02, 0.09 ); vec2 wxT = wxFlat > 0.5 ? vWp.xz : abs( wxN.x ) > abs( wxN.z ) ? vWp.zy : vWp.xy; float wxPx = length( fwidth( vWp ) );
  if ( uWet > 0.001 ) {
    vec2 wob = ( vec2( wxNoise( vWp.xz * 5.0 + vWp.y * 3.0 ), wxNoise( vWp.zx * 5.0 + 9.0 - vWp.y * 3.0 ) ) - 0.5 ) * 0.22; wob += ( wxHash2( floor( vWp.xz * 230.0 ) ) - 0.5 ) * 0.03 * smoothstep( 0.009, 0.003, wxPx ); /* the edge of the wet is made of single drops */ vec3 q = wxQ + vec3( wob.x, 0.0, wob.y ) * wxFlat;
    float reach = max( rainReach( q ), 0.65 * openAbove( q ) ) * smoothstep( -0.75, -0.1, wxUp ); float soak = clamp( uWet * 1.6 * reach - 0.6 * ( 1.0 - uWet ) * wxNoise( vWp.xz * 2.3 + vWp.y * 2.0 ), 0.0, 1.0 );
    float pud = 0.0; if ( wxFlat > 0.0 && uHabit.z > 0.0 ) { float low = wxNoise( vWp.xz * 1.15 + 4.0 ) * 0.62 + wxNoise( vWp.xz * 3.1 ) * 0.28 + wxNoise( vWp.xz * 11.0 ) * 0.10; pud = smoothstep( 0.50, 0.60, low - 0.35 * ( 1.0 - uWet ) ) * wxFlat * uHabit.z * soak; }
    wxGloss = soak; diffuseColor.rgb *= mix( vec3( 1.0 ), mix( vec3( 0.93 ), vec3( 0.50, 0.47, 0.45 ), uHabit.x ), soak ) * mix( 1.0, 0.72, pud );
    float film = soak * mix( 0.75, 0.55 + 0.45 * wxFlat, uHabit.x ); roughnessFactor = mix( roughnessFactor, mix( 0.13, 0.32, uHabit.x * ( 1.0 - 0.62 * wxFlat ) ), film ); roughnessFactor = mix( roughnessFactor, 0.035, pud ); metalnessFactor *= 1.0 - 0.5 * pud;
    vec3 flatV = normalize( ( viewMatrix * vec4( wxN, 0.0 ) ).xyz );
    if ( wxFlat > 0.0 && soak > 0.05 ) { float nearK = smoothstep( 0.012, 0.003, wxPx ); vec2 rg = rainRings( vWp.xz, uTime ) * uRain * nearK * soak * wxFlat; normal = normalize( mix( normal, flatV, max( pud, 0.55 * soak * wxFlat ) ) + ( viewMatrix * vec4( rg.x, 0.0, rg.y, 0.0 ) ).xyz * mix( 0.12, 0.5, pud ) ); }
    // beads and runs on paint and metal: only where a pixel is small enough to show them
    float bd = uHabit.y * soak * ( 1.0 - wxFlat ) * smoothstep( 0.0035, 0.0009, wxPx ); if ( bd > 0.0 ) {
      vec3 ax = abs( wxN.x ) > abs( wxN.z ) ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 ); vec2 g2 = vec2( 0.0 ); float cov = 0.0;
      for ( int k = 0; k < 2; k ++ ) { float cs = k == 0 ? 0.0065 : 0.015; vec2 g = ( k == 0 ? vec2( wxT.x * 0.83 - wxT.y * 0.56, wxT.x * 0.56 + wxT.y * 0.83 ) : vec2( wxT.x * 0.42 + wxT.y * 0.91, wxT.y * 0.42 - wxT.x * 0.91 ) ) / cs + float( k ) * 17.0; g += 0.5 * vec2( sin( g.y * 0.9 ), sin( g.x * 1.1 ) ); vec2 b = floor( g ), h = wxHash2( b ); vec2 d = g - b - 0.25 - 0.5 * h; float q1 = wxHash( b + 5.0 ), r = 0.07 + 0.19 * q1 * q1, z = length( d ); d = k == 0 ? vec2( d.x * 0.83 + d.y * 0.56, d.y * 0.83 - d.x * 0.56 ) : vec2( d.x * 0.42 - d.y * 0.91, d.x * 0.91 + d.y * 0.42 ); if ( wxHash( b + 9.0 ) < 0.5 ) { float in1 = smoothstep( r, r * 0.75, z ); g2 += d / r * in1; cov = max( cov, in1 ); } }
      float col = floor( wxT.x / 0.055 ), ch = wxHash( vec2( col, 3.0 ) ), sp = 0.10 + 0.22 * ch, yy = wxT.y + uTime * sp * uRain + ch * 9.0, seg = floor( yy / 0.9 ), f = fract( yy / 0.9 ) * 0.9; float wx0 = ( wxT.x / 0.055 - col - 0.3 - 0.4 * wxHash( vec2( col, seg ) ) ) * 0.055 + 0.004 * sin( wxT.y * 23.0 + ch * 40.0 ) + 0.002 * sin( wxT.y * 61.0 );
      float run = smoothstep( 0.0028, 0.0012, abs( wx0 ) ) * smoothstep( 0.0, 0.01, f ) * smoothstep( 0.75, 0.05, f ) * step( 0.35, wxHash( vec2( col, seg + 7.0 ) ) ); g2 = mix( g2, vec2( wx0 / 0.0022, 0.0 ), run ); cov = max( cov, run );
      normal = normalize( normal + ( ( viewMatrix * vec4( ax, 0.0 ) ).xyz * g2.x + ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz * g2.y ) * 0.75 * bd ); roughnessFactor = mix( roughnessFactor, 0.05, cov * bd );
    }
  }
  if ( uSnow > 0.001 && wxUp > -0.3 ) {
    float wxS = uSnow * ( 1.0 - 0.9 * wxBare( vWp ) );
    vec3 nW = normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz ); float n1 = wxNoise( vWp.xz * 4.3 + vWp.y * 2.1 ), n2 = wxNoise( vWp.xz * 19.0 - vWp.y * 13.0 ), n3 = wxNoise( wxT * 61.0 );
    float op = openAbove( wxQ + vec3( n1 - 0.5, 0.0, n2 - 0.5 ) * 0.2 * wxFlat ); float rag = mix( 0.3, 1.0, smoothstep( 0.80, 0.95, wxUp ) ); /* on narrow slopes (ribs of a steel door) an even line, not crumbs */ float a = max( wxUp, 0.0 ) * 0.72 + max( nW.y, 0.0 ) * 0.28 + ( n1 - 0.5 ) * 0.30 * rag + ( ( n2 - 0.5 ) * 0.22 + ( n3 - 0.5 ) * 0.12 ) * ( rag - 0.3 ) * 1.43;
    float lie = smoothstep( 1.02 - 0.56 * wxS, 1.10 - 0.50 * wxS, a ) * op; float dust = smoothstep( 0.30, 1.05, n1 * 0.6 + n2 * 0.4 + 0.35 * dot( wxN.xz, - normalize( uFallSlope + 1e-4 ) ) ) * mix( 0.012, 0.35, smoothstep( 0.05, 0.5, wxUp ) ) * op * wxS * step( -0.2, wxUp ); /* blown against the wall: a thin breath, or dark paint looks like camouflage */
    float sn = clamp( max( lie, dust ), 0.0, 1.0 ) * min( 1.0, wxS * 3.0 ) * uHabit.w * wxCold( vWp ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.84, 0.87, 0.92 ), sn ); roughnessFactor = mix( roughnessFactor, 0.88, sn ); metalnessFactor *= 1.0 - sn;
    normal = normalize( mix( normal, normalize( ( viewMatrix * vec4( normalize( mix( wxN, vec3( 0.0, 1.0, 0.0 ), 0.3 ) + vec3( n2 - 0.5, 0.0, n3 - 0.5 ) * 0.35 ), 0.0 ) ).xyz ), sn * 0.85 ) );
  }
}
`;
/** Fires in the open keep the snow away: x, z, radius, how hot (0..1). */
export const melt = { uMelt: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0.1, 0)) }, /** how deep the place's snow lies (1 = a snowy forest) and the share of ground that it leaves bare */ uLay: { value: new THREE.Vector2(1, 0) } };
export const MELT_GLSL = 'uniform vec2 uLay; float wxBare( vec3 p ) { if ( uLay.y < 0.01 ) return 0.0; float t = mix( 1.15, 0.27, uLay.y ); return smoothstep( t - 0.05, t + 0.05, 0.6 * wxNoise( p.xz * 0.8 + p.y ) + 0.28 * wxNoise( p.xz * 2.9 ) + 0.12 * wxNoise( p.xz * 11.0 ) ); }\n' +
  'uniform vec4 uMelt[ 3 ]; float wxCold( vec3 p ) { float k = 1.0; for ( int i = 0; i < 3; i ++ ) k *= 1.0 - uMelt[ i ].w * smoothstep( uMelt[ i ].z * 1.25, uMelt[ i ].z * 0.75, distance( p.xz, uMelt[ i ].xy ) ); return k; }\n';
/** What wet surfaces mirror low down is not sky but trees and hills: sine of the height up to which the place is closed in, and how bright that is. */
export const around = { uAround: { value: new THREE.Vector2(0.5, 0.25) } };
const MIRROR = /* glsl */`
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
if ( wxGloss > 0.0 ) { vec3 r = normalize( ( vec4( reflect( - geometryViewDir, geometryNormal ), 0.0 ) * viewMatrix ).xyz ); float az = atan( r.z, r.x ) * 9.0; float line = uAround.x * ( 0.75 + 0.35 * wxNoise( vec2( az, 1.0 ) ) + 0.3 * wxNoise( vec2( az * 4.3, 7.0 ) ) ), s = 0.03 + material.roughness * 0.7; radiance *= mix( 1.0, mix( uAround.y, 1.0, smoothstep( line - s, line + s, r.y ) ), wxGloss ); }
#endif
`;
/** How hard it rains right now (0..1), for moving water. Lying water is lighting.shared.wet. */
export const falling = { uRain: { value: 0 } };
/** Add weather to a patched physical shader. `mode` is the light mode of lighting.ts; the ground (4) looks after itself. */
export function applySurface(s: THREE.WebGLProgramParametersWithUniforms, mode: number, m: THREE.Material) {
  if (mode === 0 || mode === 4 || m.transparent || m.userData.noWeather) return; Object.assign(s.uniforms, shelter, falling, around, melt, { uTime: lighting.shared.time, uWet: lighting.shared.wet, uSnow: lighting.shared.snow, uHabit: { get value() { return habit(m.name); } } /* a surface can become another one: finishes.ts */ });
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uTime, uWet, uSnow, uRain; uniform vec4 uHabit; uniform vec2 uAround;\n${WX_NOISE}${SHELTER_GLSL}${MELT_GLSL}`).replace('#include <emissivemap_fragment>', `${BODY}\n#include <emissivemap_fragment>`).replace('#include <lights_fragment_end>', `${MIRROR}\n#include <lights_fragment_end>`);
}
lighting.surface.key = 'wx'; lighting.surface.apply = applySurface;
