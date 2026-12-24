// Sun and moon shadows. One DirectionalLight, one atlas with two maps: a dense one fitted to the house, and one of LAND metres round the camera.
// Shadows are sharp where the thing that casts them is near and soft far behind it, as the real sun (half a degree wide) makes them.
// All materials with three's light chunks get this. For own shaders: uniforms from `sunUniforms`, GLSL from SUN_GLSL:
//   float sunCover( vec3 worldPos )   1 inside the maps, falling to 0 at the outer edge: whoever draws shade beyond them uses ( 1 - sunCover )
import * as THREE from 'three';

/** Radius of the map round the camera, metres; shadows fade out over its last 10 m. */
export const LAND = 70;
const N = 13, UP = new THREE.Vector3(0, 1, 0);
/** 0-2, 3-5: rows world -> atlas u, v, depth of the two maps   6, 7: metres to atlas u and v, metres to depth, texel in metres   8: sun direction, tan of its radius
 *  9: search taps, filter taps, noise offset, light on (0, 1)   10, 11: atlas rectangle of each map   12: centre and radius of the land map */
export const sunData = new Float32Array(N * 4);

export class SunShadow extends THREE.LightShadow<THREE.OrthographicCamera> {
  private cams = [0, 1].map(() => new THREE.OrthographicCamera()); private mats = [new THREE.Matrix4(), new THREE.Matrix4()]; private fr = [new THREE.Frustum(), new THREE.Frustum()]; private rects = [new THREE.Vector4(0, 0, 1, 1), new THREE.Vector4(1, 0, 0.75, 0.75)]; private active: number[] = [0, 1]; private turn = 0;
  readonly raw: THREE.Texture; private size = 0; readonly dir = new THREE.Vector3(0, 1, 0); private box = new THREE.Box3(); private eye = new THREE.Vector3(); /** draw both maps every frame (while the sun moves) */ both = true;
  constructor(size: number, land = 0.75) {
    super(new THREE.OrthographicCamera()); this.autoUpdate = false; const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    const d = t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedShortType); d.format = THREE.DepthFormat; d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; d.name = 'sun';
    // The colour side receives 1 - depth from three's own depth material: the blocker search reads it, the filter uses the depth side with hardware comparison.
    this.map = t; this.raw = t.texture; this.raw.name = 'sunRaw'; (this.raw as any).isRenderTargetTexture = false; this.raw.clone = function () { return this; }; this.resize(size, land);
  }
  /** Edge of the house map in pixels, and of the land map relative to it. */
  resize(size: number, land = 0.75) { if (size === this.size && this.rects[1].z === land) return; this.size = size; this.mapSize.set(size, size); (this as any)._frameExtents.set(1 + land, 1); this.rects[1].set(1, 0, land, land); this.map!.setSize(Math.round(size * (1 + land)), size); this.both = true; }
  override getViewportCount() { return this.active.length; }
  override getViewport(i: number) { return this.rects[this.active[i]]; }
  override getFrustum(i = 0) { return this.fr[this.active[i]]; }
  override getCamera(i = 0) { return this.cams[this.active[i]]; }
  /** Once per frame, before drawing. */
  aim(dir: THREE.Vector3, box: THREE.Box3, eye: THREE.Vector3, on: boolean, moving: boolean) {
    this.dir.copy(dir); this.box.copy(box); this.eye.copy(eye); const all = this.both || moving; this.both = false; this.turn ^= 1; this.active = all ? [0, 1] : [this.turn]; const t = this.map!, r = this.rects[this.turn]; t.scissorTest = !all; if (!all) t.scissor.set(r.x * this.size, r.y * this.size, r.z * this.size, r.w * this.size); else t.scissor.set(0, 0, t.width, t.height);
    for (const i of this.active) this.fit(i); /* a map's matrix changes only when it is drawn anew */ sunData.set([dir.x, dir.y, dir.z, 0.0047], 32); sunData[39] = on ? 1 : 0; this.needsUpdate = on;
  }
  private fit(i: number) {
    const c = this.cams[i], L = this.dir, v = new THREE.Vector3(); const long = this.box.getSize(new THREE.Vector3()); const along = i ? UP : (long.x > long.z ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1)); // the house map lies along the house
    const U = i ? new THREE.Vector3().crossVectors(UP, L) : along.clone().addScaledVector(L, -along.dot(L)); if (U.lengthSq() < 1e-4) U.set(1, 0, 0).addScaledVector(L, -L.x); U.normalize(); const V = new THREE.Vector3().crossVectors(L, U);
    // and its pixels stand upright too: rows run along the house, columns along posts and window frames. An edge that crosses the pixels at a small angle would show their steps, drawn out into teeth where the sun grazes a wall
    if (!i) { v.crossVectors(UP, L); if (v.lengthSq() > 1e-4) { v.normalize(); if (v.dot(U) < 0) v.negate(); const k = Math.max(-0.8, Math.min(0.8, v.dot(V))); U.multiplyScalar(Math.sqrt(1 - k * k)).addScaledVector(V, k); } } // with the sun along the house, posts and long edges fall on one line in the map: then the axes keep 37 degrees apart
    let cu: number, cv: number, cl: number, hu: number, hv: number, near: number, far: number;
    if (!i) { let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9, l0 = 1e9, l1 = -1e9; for (let k = 0; k < 8; k++) { v.set(k & 1 ? this.box.max.x : this.box.min.x, k & 2 ? this.box.max.y : this.box.min.y, k & 4 ? this.box.max.z : this.box.min.z); const a = v.dot(U), b = v.dot(V), l = v.dot(L); u0 = Math.min(u0, a); u1 = Math.max(u1, a); v0 = Math.min(v0, b); v1 = Math.max(v1, b); l0 = Math.min(l0, l); l1 = Math.max(l1, l); } cu = (u0 + u1) / 2; cv = (v0 + v1) / 2; hu = (u1 - u0) / 2; hv = (v1 - v0) / 2; cl = l1 + 110; near = 0; far = 110 + (l1 - l0) + 70; }
    else { const s = Math.max(0.1, L.y); hu = LAND; hv = Math.min(LAND, LAND * s + 24 * Math.sqrt(1 - s * s)); v.copy(this.eye).setY(8); cu = v.dot(U); cv = v.dot(V); cl = v.dot(L) + 170; near = 0; far = 340; const S = this.size * this.rects[1].z, tu = 2 * hu / S, tv = 2 * hv / S; cu = Math.round(cu / tu) * tu; cv = Math.round(cv / tv) * tv; sunData.set([this.eye.x, 0, this.eye.z, LAND], 48); }
    c.left = -hu; c.right = hu; c.bottom = -hv; c.top = hv; c.near = near; c.far = far; c.updateProjectionMatrix(); c.matrixAutoUpdate = false; c.matrixWorldInverse.set(U.x, U.y, U.z, -cu, V.x, V.y, V.z, -cv, L.x, L.y, L.z, -cl, 0, 0, 0, 1); c.matrixWorld.copy(c.matrixWorldInverse).invert(); c.matrix.copy(c.matrixWorld); c.position.setFromMatrixPosition(c.matrix);
    (this as any)._updateMatrix(c, this.mats[i], this.fr[i], this.rects[i]); const e = this.mats[i].elements; for (let r = 0; r < 3; r++) sunData.set([e[r], e[4 + r], e[8 + r], e[12 + r]], (i * 3 + r) * 4); const w = this.map!.width, h = this.map!.height, q = this.rects[i], S = this.size * q.z; sunData.set([S / w / (2 * hu), S / h / (2 * hv), 1 / (far - near), Math.max(2 * hu, 2 * hv) / S], (6 + i) * 4); const x0 = q.x * this.size / w, x1 = (q.x + q.z) * this.size / w, y1 = q.w * this.size / h; sunData.set([x0, 0, x1, y1], (10 + i) * 4);
  }
  /** Matrices are set by aim(); three calls this before drawing. */
  override updateMatrices() {}
}
/** Search and filter samples per pixel, and how the noise pattern moves (0: stands still). */
export function setSunTaps(search: number, filter: number) { sunData[36] = search; sunData[37] = filter; }
export function setSunNoise(offset: number) { sunData[38] = offset; }

const blank = new THREE.Texture(); blank.clone = function () { return this; };
export const sunUniforms = { uSun: { value: sunData }, uSunRaw: { value: blank as THREE.Texture } };
/** Must run before the first material is built. */
export function useSunMap(t: THREE.Texture) { sunUniforms.uSunRaw.value = t; for (const s of [THREE.UniformsLib.lights, ...Object.values(THREE.ShaderLib).filter(s => 'directionalLights' in s.uniforms).map(s => s.uniforms)]) Object.assign(s, sunUniforms); }

export const SUN_GLSL = /* glsl */`
#ifndef SUN_PARS
#define SUN_PARS
uniform vec4 uSun[ ${N} ];
/** 1 inside the shadow maps, 0 beyond them. */
float sunCover( vec3 p ) { return 1.0 - smoothstep( uSun[ 12 ].w - 10.0, uSun[ 12 ].w - 1.0, length( p.xz - uSun[ 12 ].xz ) ); }
#endif
`;
const PARS = /* glsl */`
${SUN_GLSL}
#if defined( FLAT_SHADED ) || defined( USE_ALPHATEST ) || defined( ALPHA_TO_COVERAGE )
#define SUN_TURN 1.0
#else
#define SUN_TURN sunTurn( vNormal * faceDirection, vViewPosition, directLight.direction )
#endif
uniform sampler2D uSunRaw;
float sunNoise( vec2 p ) { p += 5.588238 * uSun[ 9 ].z; return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
vec3 sunProject( int c, vec3 p ) { vec4 q = vec4( p, 1.0 ); return vec3( dot( uSun[ c * 3 ], q ), dot( uSun[ c * 3 + 1 ], q ), dot( uSun[ c * 3 + 2 ], q ) ); }
/** Share of the sun's disc seen from p. n: normal of the surface (not of its texture), turned to the sun. */
float sunMap( sampler2DShadow map, int c, vec3 p, vec3 n, float nl, float phi ) {
  vec4 S = uSun[ 6 + c ], B = uSun[ 10 + c ]; float tx = S.w, width = uSun[ 8 ].w; vec3 q = sunProject( c, p + n * tx * ( 0.6 + 1.4 * ( 1.0 - nl ) ) + uSun[ 8 ].xyz * tx * 0.5 ); vec2 pad = vec2( 1.5 ) * tx * S.xy; B += vec4( pad, - pad );
  vec2 lean = vec2( dot( uSun[ c * 3 ].xyz, uSun[ c * 3 + 1 ].xyz ) / ( S.x * S.y ), 0.0 ); lean.y = sqrt( 1.0 - lean.x * lean.x ); // the map's two axes need not stand square to each other
  // depth of the surface itself at an offset in the map: a wide filter on a slanted wall then does not shade itself
  vec2 tilt = vec2( dot( n, uSun[ c * 3 ].xyz ) / S.x, ( dot( n, uSun[ c * 3 + 1 ].xyz ) / S.y - lean.x * dot( n, uSun[ c * 3 ].xyz ) / S.x ) / lean.y ) / max( nl, 0.08 ); tilt *= S.z * min( 1.0, 4.0 / max( length( tilt ), 1e-4 ) );
  float radius = 1.5 * tx; // never sharper than the map can show: grooves of a few millimetres would turn into rows of dots
  #if ! defined( USE_ALPHATEST ) && ! defined( ALPHA_TO_COVERAGE )
  float reach = c == 0 ? 0.32 : 0.4, sum = 0.0, cnt = 0.0; int nb = int( uSun[ 9 ].x );
  for ( int i = 0; i < 16; i ++ ) { if ( i >= nb ) break; float r = ( float( i ) + 0.5 ) / float( nb ); r *= r * reach; float a = float( i ) * 2.399963 + phi; vec2 o = vec2( cos( a ), sin( a ) ) * r; float z = 1.0 - textureLod( uSunRaw, clamp( q.xy + vec2( o.x, dot( lean, o ) ) * S.xy, B.xy, B.zw ), 0.0 ).r; float gap = ( q.z + dot( o, tilt ) - z ) / S.z;
    if ( z > 0.001 && gap > 0.05 && r <= gap * width * 1.4 + tx * 2.0 ) { sum += gap; cnt += 1.0; } }
  if ( cnt > 0.0 ) radius = clamp( sum / cnt * width, radius, reach );
  int nf = int( uSun[ 9 ].y );
  #else
  radius = max( radius, 0.03 ); int nf = 4;
  #endif
  float lit = 0.0; for ( int i = 0; i < 24; i ++ ) { if ( i >= nf ) break; float r = sqrt( ( float( i ) + 0.5 ) / float( nf ) ) * radius, a = float( i ) * 2.399963 + phi; vec2 o = vec2( cos( a ), sin( a ) ) * r; lit += texture( map, vec3( clamp( q.xy + vec2( o.x, dot( lean, o ) ) * S.xy, B.xy, B.zw ), min( q.z + dot( o, tilt ), 0.9999 ) ) ); }
  return lit / float( nf );
}
/** On round things made of flat facets the sun has to fade out before the first facet turns its back to it, or the shade ends in steps. N, P, L: smooth normal, position and light in view space. */
float sunTurn( vec3 N, vec3 P, vec3 L ) { float bend = clamp( length( fwidth( N ) ) / max( length( fwidth( P ) ), 1e-6 ) * 0.3 - 0.1, 0.0, 1.0 ); return mix( 1.0, smoothstep( 0.02, 0.22, dot( normalize( N ), L ) ), bend ); }
float getSunlight( sampler2DShadow map, vec3 p ) {
  vec3 dx = dFdx( p ), dy = dFdy( p ); if ( uSun[ 9 ].w < 0.5 ) return 1.0; vec3 n = cross( dx, dy ); float ln = length( n ); n = ln > 1e-12 ? n / ln : uSun[ 8 ].xyz; float nl = dot( n, uSun[ 8 ].xyz ); if ( nl < 0.0 ) { n = - n; nl = - nl; }
  float phi = sunNoise( gl_FragCoord.xy ) * 6.2831853; vec2 a = sunProject( 0, p ).xy; vec4 B = uSun[ 10 ]; vec2 e = min( a - B.xy, B.zw - a ) / uSun[ 6 ].xy; float house = smoothstep( 0.05, 0.6, min( e.x, e.y ) ); float s = 1.0;
  if ( house > 0.0 ) s = sunMap( map, 0, p, n, nl, phi );
  if ( house < 1.0 ) { float f = sunCover( p ); float l = f > 0.0 ? mix( 1.0, sunMap( map, 1, p, n, nl, phi ), f ) : 1.0; s = mix( l, s, house ); }
  return s;
}
`;
const C = THREE.ShaderChunk as Record<string, string>; const swap = (k: string, a: RegExp, b: string) => { const s = C[k].replace(a, () => b); if (s === C[k]) throw new Error(`three changed: ${k}`); C[k] = s; };
swap('shadowmap_pars_fragment', /uniform DirectionalLightShadow directionalLightShadows\[ NUM_DIR_LIGHT_SHADOWS \];/, `uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];\n${PARS}`);
swap('shadowmap_vertex', /shadowWorldPosition = worldPosition \+ vec4\( shadowWorldNormal \* directionalLightShadows\[ i \]\.shadowNormalBias, 0 \);\s*vDirectionalShadowCoord\[ i \] = directionalShadowMatrix\[ i \] \* shadowWorldPosition;/, 'vDirectionalShadowCoord[ i ] = vec4( worldPosition.xyz, 1.0 );');
swap('lights_fragment_begin', /getShadow\( directionalShadowMap\[ i \][^)]*vDirectionalShadowCoord\[ i \] \)/, 'getSunlight( directionalShadowMap[ i ], vDirectionalShadowCoord[ i ].xyz ) * SUN_TURN');
swap('shadowmask_pars_fragment', /getShadow\( directionalShadowMap\[ i \][^)]*vDirectionalShadowCoord\[ i \] \)/, 'getSunlight( directionalShadowMap[ i ], vDirectionalShadowCoord[ i ].xyz )');
