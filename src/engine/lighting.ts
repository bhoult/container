// Ambient light for the house and everything in it. Patches three's physical material so that its indirect light comes from:
//   mode 0  a baked lightmap (walls, floors, ceilings inside)          mode 1  the sky times the baked open-sky ratio (outside faces, ground)
//   mode 2  the room's light volume (furniture, trims, window frames)   mode 3  the plain environment    mode 4  the ground: sky times the baked patch round the house
// Reflections inside a room come from that room's own probe, corrected for the room's box. Direct sun stays three's shadow-mapped light.
import * as THREE from 'three';

export interface RoomLight { lo: THREE.Vector3; hi: THREE.Vector3; probePos: THREE.Vector3; /** the space that reflections are corrected for: the room, or all rooms that are one open space */ boxLo: THREE.Vector3; boxHi: THREE.Vector3; /** these rooms, the first of them carries the picture */ peers: RoomLight[]; vol: { value: THREE.Data3DTexture | null }[]; volLo: THREE.Vector3; volSize: THREE.Vector3; volGrid: THREE.Vector3; env: THREE.Texture | null; /** mean irradiance in the room now, and when its reflection picture was taken */ probeLum: { value: number }; /** the same before `bounce` */ probeRaw: { value: number }; /** what other colours than the design's do to the light in the room (house/finishes.ts) */ bounce: { value: THREE.Color }; probeAt: { value: number }; mats: Set<THREE.MeshPhysicalMaterial>; outdoor: boolean;
  /** how bright the lamps of this room are, 0 to 1 */ lamp: { value: number };
  /** the room's nearest lamps and fires, for highlights on glossy things (their diffuse light is baked): position and radius, direction and cone cosine (or -2), intensity */ spotP: { value: THREE.Vector4[] }; spotD: { value: THREE.Vector4[] }; spotI: { value: THREE.Vector3[] }; fireN: { value: number } }
/** Highlights per room. The first `fireN` of them are fires and flicker. */
export const SPOTS = 6;
export const shared = {
  lm: { value: null as THREE.Texture | null }, lmFire: { value: null as THREE.Texture | null }, flicker: { value: 1 }, time: { value: 0 },
  wet: { value: 0 }, snow: { value: 0 },
  /** 1 while the camera is inside a room (smooth) */ indoor: { value: 0 }, /** the outside environment, for the outer faces of panes */ sky: { value: null as THREE.Texture | null },
};
type Shader = THREE.WebGLProgramParametersWithUniforms;
/** Weather's hook into every surface that stands outside (modes 1, 3, 4, furniture of outdoor rooms, window and door frames). Set once, before anything loads: `apply` runs last in the
 *  shader patch, `key` goes into the program key. `openSky()` tells how much of the sky a point sees. Materials with userData.noWeather are left alone. */
export const surface = { key: '', apply: null as null | ((s: Shader, mode: number, m: THREE.Material) => void) };
/** Strings of small lights outside (src/extras/xmas.ts), as lines that shine: every surface in the open gets their light. With uStrN = 0 it costs one comparison per point, and switching them on compiles nothing.
 *  A: start and length; B: direction and the distance between bulbs (0: no single bulbs to be seen in the light); O: which way it faces in plan (x, z), how far behind it the wall stands, light per metre. */
export const STRINGS = 20;
export const strings = { uStrN: { value: 0 }, uStrA: { value: new Float32Array(STRINGS * 4) }, uStrB: { value: new Float32Array(STRINGS * 4) }, uStrO: { value: new Float32Array(STRINGS * 4) }, uStrLo: { value: new THREE.Vector3() }, uStrHi: { value: new THREE.Vector3() }, /** mean colour of the bulbs times how far they are on */ uStrMean: { value: new THREE.Vector3() }, /** the colours that follow each other along a string, the same times */ uStrPal: { value: new Float32Array(12) } };
/** For judging the light: 1 shows only the ambient light on white, 2 only the reflections. */
let view = 0;
export function lightView(v: 0 | 1 | 2) { view = v; for (const m of cache.values()) m.needsUpdate = true; }
const pars = /* glsl */`
varying vec3 vWp; varying vec2 vLm; varying vec3 vWn;
#if LIGHT_MODE == 1
varying float vGroove;
#endif
uniform sampler2D uLm, uLmFire; uniform float uFlicker, uProbeLum, uProbeAt; uniform vec3 uBounce;
uniform highp sampler3D uVolR, uVolG, uVolB; uniform vec3 uVolLo, uVolSize, uVolGrid, uBoxLo, uBoxHi, uProbePos;
#if LIGHT_MODE == 0 || LIGHT_MODE == 2
uniform vec4 uSpotP[ SPOTS ], uSpotD[ SPOTS ]; uniform vec3 uSpotI[ SPOTS ]; uniform float uFireN;
#endif
#if LIGHT_MODE == 4
uniform vec4 gRect, gAtlas;
/** Light on the ground round the house: rgb from its lamps, a the open share of the sky. */
vec4 houseGround( vec2 p ) { if ( gRect.z <= gRect.x ) return vec4( 0.0, 0.0, 0.0, 1.0 ); vec2 t = ( p - gRect.xy ) / ( gRect.zw - gRect.xy ); vec4 v = texture2D( uLm, gAtlas.xy + clamp( vec2( t.x, 1.0 - t.y ), 0.0, 1.0 ) * gAtlas.zw ); vec2 e = min( t, 1.0 - t ) * 8.0; return mix( vec4( 0.0, 0.0, 0.0, 1.0 ), v, clamp( min( e.x, e.y ), 0.0, 1.0 ) ); }
#endif
vec3 volumeLight( vec3 p, vec3 n ) {
  vec3 t = clamp( ( p + n * 0.45 * uVolSize / max( uVolGrid - 1.0, 1.0 ) - uVolLo ) / uVolSize, 0.0, 1.0 ); // half a cell off the surface, so that probes behind it hardly count
  t = ( t * ( uVolGrid - 1.0 ) + 0.5 ) / uVolGrid;
  // mean and main direction of the light, turned into light on a surface without ever going negative (Geomerics' non-linear form): what looks away from a sunny window keeps some light
  vec4 R = texture( uVolR, t ), G = texture( uVolG, t ), B = texture( uVolB, t ); vec3 e0 = max( 0.886227 * vec3( R.x, G.x, B.x ), 1e-7 ), l = vec3( length( R.yzw ), length( G.yzw ), length( B.yzw ) );
  vec3 q = max( 0.5 + 0.5 * vec3( dot( R.yzw, n ), dot( G.yzw, n ), dot( B.yzw, n ) ) / max( l, 1e-7 ), 0.0 ), r = min( 0.511664 * l / e0, 1.0 ), a = ( 1.0 - r ) / ( 1.0 + r );
  return e0 * ( a + ( 1.0 - a ) * ( 2.0 + 2.0 * r ) * pow( q, 1.0 + 2.0 * r ) );
}
#ifdef USE_ENVMAP
#define SKY_E( N ) getIBLIrradiance( N )
#else
#define SKY_E( N ) vec3( 0.3 )
#endif
float lumOf( vec3 c ) { return dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); }
#ifdef STRINGS
uniform int uStrN; uniform vec4 uStrA[ STRINGS ], uStrB[ STRINGS ], uStrO[ STRINGS ]; uniform vec3 uStrLo, uStrHi, uStrMean, uStrPal[ 4 ];
/** Light of the strings on a surface: the exact integral over the part of each line that the surface faces. Close to a string its bulbs count one by one, so that they draw pools of light in their colours. */
vec3 stringLight( vec3 p, vec3 n ) {
  vec3 e = vec3( 0.0 ); if ( any( lessThan( p, uStrLo ) ) || any( greaterThan( p, uStrHi ) ) ) return e;
  for ( int i = 0; i < uStrN; i ++ ) {
    vec4 A = uStrA[ i ], B = uStrB[ i ], O = uStrO[ i ]; vec3 q = A.xyz - p; float s0 = dot( q, B.xyz ), t0 = s0, t1 = s0 + A.w; vec3 h = q - B.xyz * s0; float h2 = dot( h, h ), past = max( 0.0, max( s0, - t1 ) ), far = 1.0 - ( h2 + past * past ) / 40.0; if ( far <= 0.0 ) continue; h2 += 0.0025; // too far from the nearest point of the string
    float open = smoothstep( - O.z - 0.25, - O.z - 0.06, - dot( q.xz, O.xy ) ); if ( open <= 0.0 ) continue; // behind the wall that the string hangs on
    float nd = dot( n, B.xyz ), nh = dot( n, h ); if ( nd > 1e-4 ) t0 = max( t0, - nh / nd ); else if ( nd < - 1e-4 ) t1 = min( t1, - nh / nd ); else if ( nh <= 0.0 ) continue; if ( t1 <= t0 ) continue;
    float a = inversesqrt( h2 + t0 * t0 ), b = inversesqrt( h2 + t1 * t1 ); vec3 c = uStrMean * ( nh / h2 * ( t1 * b - t0 * a ) + nd * ( a - b ) );
    if ( B.w > 0.0 && h2 < 0.36 ) {
      float k = floor( - s0 / B.w ), n1 = A.w / B.w - 0.5, u0 = clamp( ( k - 1.0 ) * B.w + s0, t0, t1 ), u1 = clamp( ( k + 2.0 ) * B.w + s0, t0, t1 ), v0 = inversesqrt( h2 + u0 * u0 ), v1 = inversesqrt( h2 + u1 * u1 ); vec3 f = - uStrMean * ( nh / h2 * ( u1 * v1 - u0 * v0 ) + nd * ( v0 - v1 ) );
      for ( float j = k - 1.0; j < k + 1.5; j ++ ) if ( j > - 0.5 && j < n1 ) { float t = ( j + 0.5 ) * B.w + s0, r = inversesqrt( h2 + t * t ); f += uStrPal[ int( mod( j, 4.0 ) ) ] * ( max( nh + nd * t, 0.0 ) * r * r * r * B.w ); }
      c += f * smoothstep( 0.36, 0.09, h2 );
    }
    e += max( c, 0.0 ) * ( O.w * open * far * far );
  }
  return e;
}
#endif
`;
const maps = /* glsl */`
#if defined( RE_IndirectDiffuse )
  vec3 wN = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix ); vec3 ambientE; float specOcc = 1.0;
  #if LIGHT_MODE == 0
    ambientE = texture2D( uLm, vLm ).rgb + uFlicker * texture2D( uLmFire, vLm ).rgb;
    #ifdef USE_NORMALMAP
      vec3 gN = normalize( vWn ); if ( ! gl_FrontFacing ) gN = - gN; ambientE *= clamp( ( volumeLight( vWp, wN ) + 1e-5 ) / ( volumeLight( vWp, gN ) + 1e-5 ), 0.55, 1.6 );
    #endif
    ambientE *= uBounce; specOcc = clamp( lumOf( ambientE ) / uProbeLum, 0.0, 1.6 );
  #elif LIGHT_MODE == 1
    vec4 lmT = texture2D( uLm, vLm ); lmT *= vGroove; ambientE = SKY_E( geometryNormal ) * lmT.a + lmT.rgb; specOcc = lmT.a;
  #elif LIGHT_MODE == 4
    vec4 lmT = houseGround( vWp.xz ); ambientE = SKY_E( geometryNormal ) * lmT.a + lmT.rgb; specOcc = lmT.a;
  #elif LIGHT_MODE == 2
    ambientE = volumeLight( vWp, wN );
    for ( int i = 0; i < int( uFireN ); i ++ ) { vec3 d = uSpotP[ i ].xyz - vWp; ambientE += uSpotI[ i ] * ( uFlicker - 1.0 ) * max( dot( d, wN ), 0.0 ) / pow( dot( d, d ) + 0.05, 1.5 ); } // the volume holds the fire's mean light; this is the flicker
    #ifdef THROUGH
      ambientE = mix( ambientE, volumeLight( vWp, - wN ), THROUGH * 0.5 ); // thin cloth and shades: light from behind comes through
      #if NUM_DIR_LIGHTS > 0 || NUM_SUN_LIGHTS > 0
        reflectedLight.directDiffuse += saturate( - dot( geometryNormal, directLight.direction ) ) * directLight.color * THROUGH * BRDF_Lambert( material.diffuseContribution );
      #endif
    #endif
    ambientE *= uBounce; specOcc = clamp( lumOf( ambientE ) / uProbeLum, 0.0, 1.6 );
  #else
    ambientE = SKY_E( geometryNormal );
  #endif
  #ifdef STRINGS
    if ( uStrN > 0 ) ambientE += stringLight( vWp, wN );
  #endif
  iblIrradiance += ambientE;
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
  #if LIGHT_MODE == 0 || ( LIGHT_MODE == 2 && ! defined( ROOM_OPEN ) )
    #define ROOM_RADIANCE( N, R ) roomRadiance( geometryViewDir, N, R )
  #else
    #define ROOM_RADIANCE( N, R ) getIBLRadiance( geometryViewDir, N, R )
  #endif
  specOcc = mix( 1.0, specOcc, smoothstep( 0.1, 0.5, material.roughness ) ); // a sharp reflection does not care how much light falls here
  #ifdef PANE
    { vec3 oN = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix ); vec3 rO = transformDirectionByInverseViewMatrix( reflect( - geometryViewDir, geometryNormal ), viewMatrix ); vec3 mid = ( uBoxLo + uBoxHi ) * 0.5; vec3 toMid = ( mid - vWp ) / ( uBoxHi - uBoxLo ), depth = min( vWp - uBoxLo, uBoxHi - vWp ); // a glass door that stands open inside the room has the room on both sides
      radiance += dot( oN * abs( oN ), toMid ) < 0.0 && min( depth.x, depth.z ) < 0.12 ? textureLod( uSkyEnv, rO, 0.0 ).rgb : ROOM_RADIANCE( geometryNormal, material.roughness ); }
  #else
  radiance += ROOM_RADIANCE( geometryNormal, material.roughness ) * specOcc;
  #endif
  #ifdef USE_CLEARCOAT
    clearcoatRadiance += ROOM_RADIANCE( geometryClearcoatNormal, material.clearcoatRoughness );
  #endif
#endif
#if ( LIGHT_MODE == 0 || LIGHT_MODE == 2 ) && defined( RE_IndirectSpecular )
  if ( material.roughness < 0.8 ) for ( int i = 0; i < SPOTS; i ++ ) { // lamps as glowing balls (nearest point of the ball to the mirror ray)
    vec3 I = uSpotI[ i ]; if ( I.x <= 0.0 ) continue; if ( i < int( uFireN ) ) I *= uFlicker;
    vec3 L = ( viewMatrix * vec4( uSpotP[ i ].xyz, 1.0 ) ).xyz - geometryPosition; float d2 = max( dot( L, L ), 0.01 ); float NoL0 = dot( geometryNormal, L ); if ( NoL0 <= 0.0 ) continue;
    if ( uSpotD[ i ].w > -1.5 ) { float a = dot( normalize( vWp - uSpotP[ i ].xyz ), uSpotD[ i ].xyz ); I *= smoothstep( uSpotD[ i ].w, mix( uSpotD[ i ].w, 1.0, 0.3 ), a ); }
    float rad = abs( uSpotP[ i ].w ); if ( uSpotP[ i ].w < 0.0 ) I *= smoothstep( 0.12, 0.4, material.roughness ); /* shades and flames are in the room's reflection picture already */ vec3 R = reflect( - geometryViewDir, geometryNormal ); vec3 c = dot( L, R ) * R - L; vec3 l = normalize( L + c * saturate( rad / max( length( c ), 1e-4 ) ) );
    I *= mix( min( 1.0, 0.69 * rad * rad / max( lumOf( I ), 1e-6 ) ), 1.0, smoothstep( 0.08, 0.3, material.roughness ) ); /* a mirror image of a lamp is no brighter than the lamp looks (glow.ts) */ float al = pow2( max( material.roughness, 0.045 ) ), al2 = saturate( al + rad * 0.5 / sqrt( d2 ) ); vec3 E = I / d2 * saturate( dot( geometryNormal, l ) ) * min( specOcc, 1.0 );
    reflectedLight.directSpecular += E * BRDF_GGX( l, geometryViewDir, geometryNormal, material ) * pow2( al / al2 );
    #ifdef USE_CLEARCOAT
      float ac = pow2( max( material.clearcoatRoughness, 0.045 ) ); clearcoatSpecularDirect += E * BRDF_GGX_Clearcoat( l, geometryViewDir, geometryClearcoatNormal, material ) * pow2( ac / saturate( ac + rad * 0.5 / sqrt( d2 ) ) );
    #endif
  }
#endif
`;
const roomRadiance = /* glsl */`
/** Share of the sky that this point sees, 0 to 1. */
float openSky() {
  #if LIGHT_MODE == 1
    return texture2D( uLm, vLm ).a;
  #elif LIGHT_MODE == 4
    return houseGround( vWp.xz ).a;
  #elif LIGHT_MODE == 2
    return clamp( lumOf( volumeLight( vWp, vec3( 0.0, 1.0, 0.0 ) ) ) / max( lumOf( SKY_E( normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) ), 1e-5 ), 0.0, 1.0 );
  #else
    return 1.0;
  #endif
}
#ifdef USE_ENVMAP
vec3 roomRadiance( vec3 viewDir, vec3 normal, float roughness ) {
  vec3 r = reflect( - viewDir, normal ); r = normalize( mix( r, normal, pow4( roughness ) ) ); r = transformDirectionByInverseViewMatrix( r, viewMatrix );
  vec3 k = max( ( uBoxHi - vWp ) / r, ( uBoxLo - vWp ) / r ); float d = min( min( k.x, k.y ), k.z ); vec3 q = vWp + r * max( d, 0.0 ) - uProbePos; q = normalize( mix( q, r, roughness * roughness ) );
  return textureLod( envMap, envMapRotation * q, roughnessToMip( roughness ) ).rgb * envMapIntensity * clamp( uProbeLum / uProbeAt, 0.02, 50.0 );
}
#endif
`;
const none = { P: { value: Array.from({ length: SPOTS }, () => new THREE.Vector4()) }, D: { value: Array.from({ length: SPOTS }, () => new THREE.Vector4(0, -1, 0, -2)) }, I: { value: Array.from({ length: SPOTS }, () => new THREE.Vector3()) } };
const cache = new Map<string, THREE.MeshPhysicalMaterial>();
let blank3: THREE.Data3DTexture | null = null;
const blank = () => { if (!blank3) { blank3 = new THREE.Data3DTexture(new Uint16Array(4), 1, 1, 1); blank3.type = THREE.HalfFloatType; blank3.unpackAlignment = 1; blank3.needsUpdate = true; } return blank3; };
export interface LitOptions { /** this part of a room also stands in the rain (window and door frames) */ weather?: boolean; /** thin cloth: share of the light that comes through from behind */ through?: number; /** colour is multiplied by this */ darken?: number; /** more shader changes, with a name for them; what follows a # in the name only tells copies apart, not shaders */ extra?: (s: Shader) => void; key?: string }
/** Give a material this ambient light. Copies are shared per (material, room, mode, options). */
export function lit(base: THREE.Material, mode: 0 | 1 | 2 | 3, room?: RoomLight, o: LitOptions = {}): THREE.MeshPhysicalMaterial {
  if (!(base instanceof THREE.MeshStandardMaterial)) return base as THREE.MeshPhysicalMaterial;
  if (mode === 2 && !room) mode = 3; const weather = o.weather || mode === 1 || mode === 3 || !!room?.outdoor; const key = `${base.uuid}|${mode}|${room ? room.volLo.toArray().join() : ''}|${weather}|${o.key ?? ''}|${o.through ?? ''}|${o.darken ?? ''}`; const old = cache.get(key); if (old) { owner?.add(key); return old; } owner?.add(key);
  const m = base.clone() as THREE.MeshPhysicalMaterial; m.userData = { ...base.userData, base }; if (o.through) m.userData.through = o.through; if (o.darken) m.color.multiplyScalar(o.darken); Object.assign(m.defines ??= {}, base.defines); m.shadowSide = THREE.DoubleSide; cache.set(key, m); const inRoom = mode === 0 || mode === 2;
  if (room && inRoom) { room.mats.add(m); m.envMap = room.env; }
  patch(m, mode, inRoom ? room : undefined, o.extra, o.key, weather); late.set(m, base as THREE.MeshPhysicalMaterial); return m;
}
/** Textures of library materials arrive later; copies follow their original. */
const late = new Map<THREE.MeshPhysicalMaterial, THREE.MeshPhysicalMaterial>();
export function refreshMaterials() { for (const [m, b] of late) { let ch = false; for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap'] as const) if (m[k] !== b[k]) { m[k] = b[k]; ch = true; } if (ch) m.needsUpdate = true; } }
/** Turn a copy that nobody else uses into another library material, in place. Its colour stays for the caller to change (finishes.ts fades it). True when it is another set of textures. The program stays, unless one of the two has no colour picture. */
export function redress(m: THREE.MeshPhysicalMaterial, base: THREE.MeshPhysicalMaterial): boolean {
  if (late.get(m) === base) return false; const other = m.name !== base.name; late.set(m, base); m.userData.base = base; m.name = base.name; m.roughness = base.roughness; m.metalness = base.metalness; if (base.normalScale) m.normalScale.copy(base.normalScale); if (base.sheen !== undefined) { m.sheen = base.sheen; m.sheenRoughness = base.sheenRoughness; m.clearcoat = base.clearcoat; m.clearcoatRoughness = base.clearcoatRoughness; } return other;
}
/** How many copies there are, for tools. */ export const copies = () => cache.size;
/** Each home keeps a list of the copies it uses; a copy is freed when its last home goes. */
export type Owner = Set<string>; const owners = new Set<Owner>(); let owner: Owner | null = null;
/** Until the next call, copies made by `lit` belong to `o`. Call again after every await while loading. */
export function own(o: Owner | null) { owner = o; if (o) owners.add(o); }
export function forgetMaterials(o: Owner) { owners.delete(o); if (owner === o) owner = null; for (const k of o) { if ([...owners].some(q => q.has(k))) continue; const m = cache.get(k); if (m) { m.dispose(); late.delete(m); cache.delete(k); } } o.clear(); }

export function patch(m: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial, mode: number, room?: RoomLight, extra?: (s: Shader) => void, extraKey = '', weather = mode === 1 || mode >= 3) {
  const through = mode === 2 ? m.userData.through as number | undefined : 0, pane = mode === 2 && !!m.userData.pane && !room?.outdoor;
  const wx = weather && surface.apply && !m.userData.noWeather, open = mode === 1 || mode >= 3 || mode === 2 && (!!room?.outdoor || !!wx); // the program key below tells these apart already
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uLm: shared.lm, uLmFire: shared.lmFire, uFlicker: shared.flicker, uTime: shared.time, uWet: shared.wet, uSnow: shared.snow, uProbeLum: room?.probeLum ?? { value: 1 }, uProbeAt: room?.probeAt ?? { value: 1 }, uBounce: room?.bounce ?? { value: new THREE.Color(1, 1, 1) }, uVolR: room?.vol[0] ?? { value: blank() }, uVolG: room?.vol[1] ?? { value: blank() }, uVolB: room?.vol[2] ?? { value: blank() }, uVolLo: { value: room?.volLo ?? new THREE.Vector3() }, uVolSize: { value: room?.volSize ?? new THREE.Vector3(1, 1, 1) }, uVolGrid: { value: room?.volGrid ?? new THREE.Vector3(1, 1, 1) }, uBoxLo: { value: room?.boxLo ?? new THREE.Vector3() }, uBoxHi: { value: room?.boxHi ?? new THREE.Vector3() }, uProbePos: { value: room?.probePos ?? new THREE.Vector3() }, uSkyEnv: shared.sky, uSpotP: room?.spotP ?? none.P, uSpotD: room?.spotD ?? none.D, uSpotI: room?.spotI ?? none.I, uFireN: room?.fireN ?? { value: 0 } });
    if (open) Object.assign(s.uniforms, strings); const d = `#define LIGHT_MODE ${mode}\n#define SPOTS ${SPOTS}\n${open ? `#define STRINGS ${STRINGS}\n` : ''}${room?.outdoor ? '#define ROOM_OPEN\n' : ''}${through ? `#define THROUGH ${through.toFixed(2)}\n` : ''}${pane ? '#define PANE\nuniform samplerCube uSkyEnv;\n' : ''}`;
    s.vertexShader = d + s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec2 vLm; varying vec3 vWn;\n#if LIGHT_MODE < 2\nattribute vec2 lmuv;\n#endif\n#if LIGHT_MODE == 1\nvarying float vGroove;\n#endif')
      .replace('#include <fog_vertex>', /* glsl */`#include <fog_vertex>
        vec4 wp4 = vec4( transformed, 1.0 ); vec3 wn3 = objectNormal;
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4; wn3 = mat3( instanceMatrix ) * wn3;
        #endif
        vWp = ( modelMatrix * wp4 ).xyz; vWn = mat3( modelMatrix ) * wn3;
        #if LIGHT_MODE < 2
          vLm = lmuv;
        #endif
        #if LIGHT_MODE == 1
          vGroove = length( normal ); vGroove = vGroove < 0.1 ? 1.0 : min( vGroove, 1.0 ); // the steel's normals are shorter in its grooves (shell.rs): less sky there
        #endif`);
    s.fragmentShader = d + s.fragmentShader.replace('#include <common>', '#include <common>\n' + pars).replace('#include <envmap_physical_pars_fragment>', '#include <envmap_physical_pars_fragment>\n' + roomRadiance).replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = min( diffuseColor.rgb, vec3( 0.9 ) );').replace('#include <lights_fragment_maps>', maps);
    extra?.(s); if (wx) surface.apply!(s, mode, m);
    if (view) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight = ${view === 1 ? 'iblIrradiance * RECIPROCAL_PI * 0.8' : 'reflectedLight.indirectSpecular'};\n#include <opaque_fragment>`);
  };
  const pk = `lit${mode}${room?.outdoor ? 'o' : ''}${pane ? 'p' : ''}${through || ''}${extraKey.split('#')[0]}${wx ? '|' + surface.key : ''}`; m.customProgramCacheKey = () => pk + (view || '');
}

/** Material for the ground: a library set, with the house's contact shadow and lamplight from the baked ground patch. Terrain may extend it through `extra`. */
export function groundMaterial(base: THREE.MeshPhysicalMaterial, extra?: (s: Shader) => void, key = '') {
  const m = base.clone() as THREE.MeshPhysicalMaterial & { setHome(h: { info: { ground: { rect: number[]; atlas: number[] }; atlas: number[] } } | null): void }; const rect = { value: new THREE.Vector4(0, 0, 0, 0) }, at = { value: new THREE.Vector4() };
  m.setHome = h => { if (!h) { rect.value.set(0, 0, 0, 0); return; } const [W, H] = h.info.atlas, [ax, ay, tw, th] = h.info.ground.atlas; rect.value.fromArray(h.info.ground.rect); at.value.set((ax + 0.5) / W, (ay + 0.5) / H, (tw - 1) / W, (th - 1) / H); };
  patch(m, 4, undefined, s => { s.uniforms.gRect = rect; s.uniforms.gAtlas = at; extra?.(s); }, 'ground' + key); return m;
}
