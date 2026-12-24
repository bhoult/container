// Ambient light for the house and everything in it. Patches three's physical material so that its indirect light comes from:
//   mode 0  a baked lightmap (walls, floors, ceilings inside)          mode 1  the sky times the baked open-sky ratio (outside faces, ground)
//   mode 2  the room's light volume (furniture, trims, window frames)   mode 3  the plain environment    mode 4  the ground: sky times the baked patch round the house
// Reflections inside a room come from that room's own probe, corrected for the room's box. Direct sun stays three's shadow-mapped light.
import * as THREE from 'three';

export interface RoomLight { lo: THREE.Vector3; hi: THREE.Vector3; probePos: THREE.Vector3; vol: { value: THREE.Data3DTexture | null }[]; volLo: THREE.Vector3; volSize: THREE.Vector3; volGrid: THREE.Vector3; env: THREE.Texture | null; probeLum: { value: number }; mats: Set<THREE.MeshPhysicalMaterial>; outdoor: boolean }
export const shared = {
  lm: { value: null as THREE.Texture | null }, lmFire: { value: null as THREE.Texture | null }, flicker: { value: 1 }, time: { value: 0 },
  wet: { value: 0 }, snow: { value: 0 },
};
type Shader = THREE.WebGLProgramParametersWithUniforms;
/** Weather's hook into every surface that stands outside (modes 1, 3, 4, furniture of outdoor rooms, window and door frames). Set once, before anything loads: `apply` runs last in the
 *  shader patch, `key` goes into the program key. `openSky()` tells how much of the sky a point sees. Materials with userData.noWeather are left alone. */
export const surface = { key: '', apply: null as null | ((s: Shader, mode: number, m: THREE.Material) => void) };
/** For judging the light: 1 shows only the ambient light on white, 2 only the reflections. */
let view = 0;
export function lightView(v: 0 | 1 | 2) { view = v; for (const m of cache.values()) m.needsUpdate = true; }
const pars = /* glsl */`
varying vec3 vWp; varying vec2 vLm; varying vec3 vWn;
uniform sampler2D uLm, uLmFire; uniform float uFlicker, uProbeLum;
uniform highp sampler3D uVolR, uVolG, uVolB; uniform vec3 uVolLo, uVolSize, uVolGrid, uBoxLo, uBoxHi, uProbePos;
#if LIGHT_MODE == 4
uniform vec4 gRect, gAtlas;
/** Light on the ground round the house: rgb from its lamps, a the open share of the sky. */
vec4 houseGround( vec2 p ) { if ( gRect.z <= gRect.x ) return vec4( 0.0, 0.0, 0.0, 1.0 ); vec2 t = ( p - gRect.xy ) / ( gRect.zw - gRect.xy ); vec4 v = texture2D( uLm, gAtlas.xy + clamp( vec2( t.x, 1.0 - t.y ), 0.0, 1.0 ) * gAtlas.zw ); vec2 e = min( t, 1.0 - t ) * 8.0; return mix( vec4( 0.0, 0.0, 0.0, 1.0 ), v, clamp( min( e.x, e.y ), 0.0, 1.0 ) ); }
#endif
vec3 volumeLight( vec3 p, vec3 n ) {
  vec3 t = clamp( ( p + n * 0.45 * uVolSize / max( uVolGrid - 1.0, 1.0 ) - uVolLo ) / uVolSize, 0.0, 1.0 ); // half a cell off the surface, so that probes behind it hardly count
  t = ( t * ( uVolGrid - 1.0 ) + 0.5 ) / uVolGrid;
  vec4 b = vec4( 0.886227, 1.023328 * n ); // cosine lobe over the constant and linear terms
  return max( vec3( dot( texture( uVolR, t ), b ), dot( texture( uVolG, t ), b ), dot( texture( uVolB, t ), b ) ), vec3( 0.0 ) );
}
#ifdef USE_ENVMAP
#define SKY_E( N ) getIBLIrradiance( N )
#else
#define SKY_E( N ) vec3( 0.3 )
#endif
float lumOf( vec3 c ) { return dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); }
`;
const maps = /* glsl */`
#if defined( RE_IndirectDiffuse )
  vec3 wN = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix ); vec3 ambientE; float specOcc = 1.0;
  #if LIGHT_MODE == 0
    ambientE = texture2D( uLm, vLm ).rgb + uFlicker * texture2D( uLmFire, vLm ).rgb;
    #ifdef USE_NORMALMAP
      vec3 gN = normalize( vWn ); if ( ! gl_FrontFacing ) gN = - gN; ambientE *= clamp( ( volumeLight( vWp, wN ) + 1e-5 ) / ( volumeLight( vWp, gN ) + 1e-5 ), 0.55, 1.6 );
    #endif
    specOcc = clamp( lumOf( ambientE ) / uProbeLum, 0.0, 1.6 );
  #elif LIGHT_MODE == 1
    vec4 lmT = texture2D( uLm, vLm ); ambientE = SKY_E( geometryNormal ) * lmT.a + lmT.rgb; specOcc = lmT.a;
  #elif LIGHT_MODE == 4
    vec4 lmT = houseGround( vWp.xz ); ambientE = SKY_E( geometryNormal ) * lmT.a + lmT.rgb; specOcc = lmT.a;
  #elif LIGHT_MODE == 2
    ambientE = volumeLight( vWp, wN ); specOcc = clamp( lumOf( ambientE ) / uProbeLum, 0.0, 1.6 );
  #else
    ambientE = SKY_E( geometryNormal );
  #endif
  iblIrradiance += ambientE;
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
  #if LIGHT_MODE == 0 || ( LIGHT_MODE == 2 && ! defined( ROOM_OPEN ) )
    #define ROOM_RADIANCE( N, R ) roomRadiance( geometryViewDir, N, R )
  #else
    #define ROOM_RADIANCE( N, R ) getIBLRadiance( geometryViewDir, N, R )
  #endif
  radiance += ROOM_RADIANCE( geometryNormal, material.roughness ) * specOcc;
  #ifdef USE_CLEARCOAT
    clearcoatRadiance += ROOM_RADIANCE( geometryClearcoatNormal, material.clearcoatRoughness ) * specOcc;
  #endif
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
  return textureLod( envMap, envMapRotation * q, roughnessToMip( roughness ) ).rgb * envMapIntensity;
}
#endif
`;
const cache = new Map<string, THREE.MeshPhysicalMaterial>();
let blank3: THREE.Data3DTexture | null = null;
const blank = () => { if (!blank3) { blank3 = new THREE.Data3DTexture(new Uint16Array(4), 1, 1, 1); blank3.type = THREE.HalfFloatType; blank3.unpackAlignment = 1; blank3.needsUpdate = true; } return blank3; };
/** Give a material this ambient light. Copies are shared per (material, room, mode). `weather`: this part of a room also stands in the rain (window and door frames). */
export function lit(base: THREE.Material, mode: 0 | 1 | 2 | 3, room?: RoomLight, weather = false): THREE.MeshPhysicalMaterial {
  if (!(base instanceof THREE.MeshStandardMaterial)) return base as THREE.MeshPhysicalMaterial;
  if (mode === 2 && !room) mode = 3; weather ||= mode === 1 || mode === 3 || !!room?.outdoor; const key = `${base.uuid}|${mode}|${room ? room.probePos.toArray().join() : ''}|${weather}`; const old = cache.get(key); if (old) return old;
  const m = base.clone() as THREE.MeshPhysicalMaterial; m.userData = { base }; m.shadowSide = THREE.DoubleSide; cache.set(key, m); const inRoom = mode === 0 || mode === 2;
  if (room && inRoom) { room.mats.add(m); m.envMap = room.env; }
  patch(m, mode, inRoom ? room : undefined, undefined, '', weather); syncMaps(m, base as THREE.MeshPhysicalMaterial); return m;
}
/** Textures of library materials arrive later; copies follow their original. */
function syncMaps(m: THREE.MeshPhysicalMaterial, base: THREE.MeshPhysicalMaterial) { late.push([m, base]); }
const late: [THREE.MeshPhysicalMaterial, THREE.MeshPhysicalMaterial][] = [];
export function refreshMaterials() { for (const [m, b] of late) { let ch = false; for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap'] as const) if (m[k] !== b[k]) { m[k] = b[k]; ch = true; } if (ch) m.needsUpdate = true; } }
export function forgetMaterials() { for (const m of cache.values()) m.dispose(); cache.clear(); late.length = 0; }

export function patch(m: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial, mode: number, room?: RoomLight, extra?: (s: Shader) => void, extraKey = '', weather = mode === 1 || mode >= 3) {
  const wx = weather && surface.apply && !m.userData.noWeather;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uLm: shared.lm, uLmFire: shared.lmFire, uFlicker: shared.flicker, uTime: shared.time, uWet: shared.wet, uSnow: shared.snow, uProbeLum: room?.probeLum ?? { value: 1 }, uVolR: room?.vol[0] ?? { value: blank() }, uVolG: room?.vol[1] ?? { value: blank() }, uVolB: room?.vol[2] ?? { value: blank() }, uVolLo: { value: room?.volLo ?? new THREE.Vector3() }, uVolSize: { value: room?.volSize ?? new THREE.Vector3(1, 1, 1) }, uVolGrid: { value: room?.volGrid ?? new THREE.Vector3(1, 1, 1) }, uBoxLo: { value: room?.lo ?? new THREE.Vector3() }, uBoxHi: { value: room?.hi ?? new THREE.Vector3() }, uProbePos: { value: room?.probePos ?? new THREE.Vector3() } });
    const d = `#define LIGHT_MODE ${mode}\n${room?.outdoor ? '#define ROOM_OPEN\n' : ''}`;
    s.vertexShader = d + s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec2 vLm; varying vec3 vWn;\n#if LIGHT_MODE < 2\nattribute vec2 lmuv;\n#endif')
      .replace('#include <fog_vertex>', /* glsl */`#include <fog_vertex>
        vec4 wp4 = vec4( transformed, 1.0 ); vec3 wn3 = objectNormal;
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4; wn3 = mat3( instanceMatrix ) * wn3;
        #endif
        vWp = ( modelMatrix * wp4 ).xyz; vWn = mat3( modelMatrix ) * wn3;
        #if LIGHT_MODE < 2
          vLm = lmuv;
        #endif`);
    s.fragmentShader = d + s.fragmentShader.replace('#include <common>', '#include <common>\n' + pars).replace('#include <envmap_physical_pars_fragment>', '#include <envmap_physical_pars_fragment>\n' + roomRadiance).replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = min( diffuseColor.rgb, vec3( 0.9 ) );').replace('#include <lights_fragment_maps>', maps);
    extra?.(s); if (wx) surface.apply!(s, mode, m);
    if (view) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight = ${view === 1 ? 'iblIrradiance * RECIPROCAL_PI * 0.8' : 'reflectedLight.indirectSpecular'};\n#include <opaque_fragment>`);
  };
  const pk = `lit${mode}${room?.outdoor ? 'o' : ''}${extraKey}${wx ? '|' + surface.key : ''}`; m.customProgramCacheKey = () => pk + (view || '');
}

/** Material for the ground: a library set, with the house's contact shadow and lamplight from the baked ground patch. Terrain may extend it through `extra`. */
export function groundMaterial(base: THREE.MeshPhysicalMaterial, extra?: (s: Shader) => void, key = '') {
  const m = base.clone() as THREE.MeshPhysicalMaterial & { setHome(h: { info: { ground: { rect: number[]; atlas: number[] }; atlas: number[] } } | null): void }; const rect = { value: new THREE.Vector4(0, 0, 0, 0) }, at = { value: new THREE.Vector4() };
  m.setHome = h => { if (!h) { rect.value.set(0, 0, 0, 0); return; } const [W, H] = h.info.atlas, [ax, ay, tw, th] = h.info.ground.atlas; rect.value.fromArray(h.info.ground.rect); at.value.set((ax + 0.5) / W, (ay + 0.5) / H, (tw - 1) / W, (th - 1) / H); };
  patch(m, 4, undefined, s => { s.uniforms.gRect = rect; s.uniforms.gAtlas = at; extra?.(s); }, 'ground' + key); return m;
}
