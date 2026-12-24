// Open water of the creek and the lake: refraction, reflection, foam, ice.
//   Grab      copies the half-finished picture (colour and depth) just before the water is drawn: what lies under the water, and what stands near it to be mirrored
//   Around    a cube picture of the surroundings taken at the water, for everything the picture itself cannot mirror
//   openWater the material. Water meshes are drawn last among the opaque ones (renderOrder 60, not `transparent`), write depth, and cost ambient occlusion nothing.
import * as THREE from 'three';
import { patch } from '../engine/lighting';
import { water, waterUniforms, WATER_FN } from './water';

/** Copies the current target's colour and depth. Works with any multisampling; leaves cube pictures (room probes) and mirrors alone. */
export class Grab {
  rt: THREE.WebGLRenderTarget | null = null; private frame = -1; private failed = false; on = { value: 0 }; col = { value: null as THREE.Texture | null }; dep = { value: null as THREE.Texture | null }; proj = { value: new THREE.Matrix4() }; res = { value: new THREE.Vector2(1, 1) };
  constructor(public allow: () => boolean) {}
  uniforms() { return { uGrab: this.on, tCol: this.col, tDep: this.dep, uProj: this.proj, uRes: this.res }; }
  /** Call from onBeforeRender of every water mesh; copies once per picture. */
  take(r: THREE.WebGLRenderer, cam: THREE.Camera, m: THREE.Material) {
    const f = r.info.render.frame; const t = r.getRenderTarget(); if (f !== this.frame) { this.frame = f; this.on.value = 0; this.proj.value.copy(cam.projectionMatrix); if (t && !this.failed && this.allow() && !(t as THREE.WebGLCubeRenderTarget).isWebGLCubeRenderTarget && t.texture.type === THREE.HalfFloatType && !(t as any).noGrab) this.copy(r, t); } (m as THREE.ShaderMaterial).uniformsNeedUpdate = true;
  }
  private copy(r: THREE.WebGLRenderer, t: THREE.WebGLRenderTarget) {
    const gl = r.getContext() as WebGL2RenderingContext, props = r.properties as any, st = r.state as any; const p = props.get(t); const src = t.samples > 0 ? p.__webglMultisampledFramebuffer : p.__webglFramebuffer; if (!src || Array.isArray(src)) return;
    const dt = t.depthTexture?.type ?? THREE.UnsignedIntType, w = t.width, h = t.height; let o = this.rt; if (!o || o.width !== w || o.height !== h || o.depthTexture!.type !== dt || o.stencilBuffer !== t.stencilBuffer || o.texture.format !== t.texture.format) {
      o?.depthTexture?.dispose(); o?.dispose(); const d = new THREE.DepthTexture(w, h, dt); if (t.stencilBuffer) d.format = THREE.DepthStencilFormat; o = this.rt = new THREE.WebGLRenderTarget(w, h, { type: t.texture.type, format: t.texture.format as THREE.PixelFormat, depthTexture: d, stencilBuffer: t.stencilBuffer, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); o.texture.colorSpace = t.texture.colorSpace; r.initRenderTarget(o); while (gl.getError());
      this.blit(gl, st, src, props.get(o).__webglFramebuffer, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (gl.getError()) { this.failed = true; console.warn('water: cannot copy the picture; drawing simpler water'); st.bindFramebuffer(gl.FRAMEBUFFER, src); return; }
    } else this.blit(gl, st, src, props.get(o).__webglFramebuffer, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    st.bindFramebuffer(gl.FRAMEBUFFER, src); this.col.value = o.texture; this.dep.value = o.depthTexture; this.res.value.set(w, h); this.on.value = 1;
  }
  private blit(gl: WebGL2RenderingContext, st: any, src: WebGLFramebuffer, dst: WebGLFramebuffer, w: number, h: number, mask: number) { st.bindFramebuffer(gl.READ_FRAMEBUFFER, src); st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, mask, gl.NEAREST); }
  dispose() { this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.rt = null; }
}

/** A cube picture from one point, renewed one face per frame. */
export class Around {
  rt: THREE.WebGLCubeRenderTarget; tex: { value: THREE.CubeTexture }; private cam = Around.shared ??= new THREE.CubeCamera(0.3, 6000, null as any); private where = new THREE.Vector3(); private left = 0;
  /** One for all places: three.js keeps a picture for glass per camera and never lets go of it. */ private static shared?: THREE.CubeCamera;
  constructor(size = 256) { this.rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.tex = { value: this.rt.texture as THREE.CubeTexture }; }
  at(p: THREE.Vector3) { this.where.copy(p); }
  request() { this.left = 6; } get pending() { return this.left > 0; }
  step(r: THREE.WebGLRenderer, scene: THREE.Scene, hide: THREE.Object3D[], faces = 1) {
    if (!this.left) return; this.cam.position.copy(this.where); this.cam.updateMatrixWorld(true); const c = this.cam as any; if (c.coordinateSystem !== r.coordinateSystem) { c.coordinateSystem = r.coordinateSystem; c.updateCoordinateSystem(); } const old = r.getRenderTarget(), sh = r.shadowMap.autoUpdate, vis = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; }); r.shadowMap.autoUpdate = false;
    for (let k = 0; k < faces && this.left; k++) { const i = 6 - this.left; const cam = this.cam.children[i] as THREE.PerspectiveCamera; cam.updateMatrixWorld(true); this.left--; this.rt.texture.generateMipmaps = this.left === 0; r.setRenderTarget(this.rt, i); r.clear(); r.render(scene, cam); this.rt.texture.generateMipmaps = true; } r.setRenderTarget(old); r.shadowMap.autoUpdate = sh; hide.forEach((o, i) => { o.visible = vis[i]; });
  }
  dispose() { this.rt.dispose(); }
}

/** The flat mirror of a lake: the scene once more from below the surface, at reduced size, in the frames in which the water is seen. */
export class Mirror {
  rt: THREE.WebGLRenderTarget | null = null; tex = { value: null as THREE.Texture | null }; mat = { value: new THREE.Matrix4() }; on = { value: 0 }; private cam = new THREE.PerspectiveCamera(); private due = false; private v = new THREE.Vector3(); private plane = new THREE.Plane(); private q = new THREE.Vector4(); private clip = new THREE.Vector4();
  constructor(public level: number, public size: () => number, public hide: () => THREE.Object3D[]) {}
  uniforms() { return { tMirror: this.tex, uMirror: this.mat, uMirrorOn: this.on }; }
  /** Once per frame, before the picture is drawn. */
  next() { this.due = true; }
  /** From onBeforeRender of the water. */
  draw(r: THREE.WebGLRenderer, scene: THREE.Scene, c: THREE.Camera) {
    const cam = c as THREE.PerspectiveCamera, t = r.getRenderTarget(); if (!this.due || !cam.isPerspectiveCamera || (t as any)?.isWebGLCubeRenderTarget) return; this.due = false; const k = this.size(); const eye = this.v.setFromMatrixPosition(cam.matrixWorld); if (k <= 0 || eye.y < this.level + 0.05) { this.on.value = 0; return; }
    const w = Math.max(64, Math.round((t?.width ?? r.domElement.width) * k)), h = Math.max(64, Math.round((t?.height ?? r.domElement.height) * k)); if (!this.rt || this.rt.width !== w || this.rt.height !== h) { this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8 }); (this.rt as any).noGrab = true; this.tex.value = this.rt.texture; }
    const m = this.cam, e = cam.matrixWorld.elements, L = this.level; m.position.set(eye.x, 2 * L - eye.y, eye.z); m.up.set(e[4], -e[5], e[6]); m.lookAt(eye.x - e[8], 2 * L - (eye.y - e[9]), eye.z - e[10]); m.near = cam.near; m.far = cam.far; m.updateMatrixWorld(); m.projectionMatrix.copy(cam.projectionMatrix); // the picture comes out mirrored left to right; the matrix below takes care of it
    this.mat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    // near plane laid into the water (Lengyel), so that nothing below it shows
    this.plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, L - 0.03, 0)).applyMatrix4(m.matrixWorldInverse); const p = m.projectionMatrix.elements, cl = this.clip.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant), q = this.q; q.set((Math.sign(cl.x) + p[8]) / p[0], (Math.sign(cl.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); cl.multiplyScalar(2 / cl.dot(q)); p[2] = cl.x; p[6] = cl.y; p[10] = cl.z + 1; p[14] = cl.w; m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    const hide = this.hide(), vis = hide.map(o => o.visible), sh = r.shadowMap.autoUpdate; hide.forEach(o => { o.visible = false; }); r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.clear(); r.render(scene, m); r.setRenderTarget(t); r.shadowMap.autoUpdate = sh; hide.forEach((o, i) => { o.visible = vis[i]; }); this.on.value = 1;
  }
  dispose() { this.rt?.dispose(); this.rt = null; }
}
/** GLSL for openWater's `mirror`: along the bent ray, smeared as far as the waves too small to see would smear it. */
export const MIRROR_GLSL = /* glsl */`uniform sampler2D tMirror; uniform mat4 uMirror; uniform float uMirrorOn;
vec4 mirror( vec3 at, vec3 n, float var ) {
  if ( uMirrorOn < .5 ) return vec4( 0. ); vec3 v = normalize( at - cameraPosition ); vec3 r = reflect( v, n ); r.y = max( abs( r.y ), .002 ); vec4 c = uMirror * vec4( at + normalize( r ) * 140., 1. ); if ( c.w <= 0. ) return vec4( 0. ); vec2 uv = c.xy / c.w; vec2 e = smoothstep( vec2( -.04 ), vec2( .0 ), uv ) * smoothstep( vec2( -.04 ), vec2( .0 ), 1. - uv ); uv = clamp( uv, .002, .998 );
  float a = sqrt( var ); vec2 g = vec2( a * .5, a * 2.2 ) + 1. / vec2( textureSize( tMirror, 0 ) ) * .6; return vec4( min( textureGrad( tMirror, uv, vec2( g.x, 0. ), vec2( 0., g.y ) ).rgb, vec3( 60. ) ), e.x * e.y );
}`;

/** Foam: r clumps of bubbles, g fine bubbles, b long streaks; a tile. */
let foam: THREE.DataTexture | undefined;
export function foamTexture() {
  if (foam) return foam; const N = 256, d = new Uint8Array(N * N * 4); let s = 77; const rnd = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const cells = (m: number, sx = 1) => { const mx = m, my = Math.max(1, Math.round(m * sx)); const px = new Float32Array(mx * my * 2); for (let i = 0; i < px.length; i++) px[i] = rnd(); const o = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * mx, v = y / N * my, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const k = (((j + q) % my + my) % my * mx + ((i + p) % mx + mx) % mx) * 2; const dx = i + p + px[k] - u, dy = j + q + px[k + 1] - v; const e = dx * dx + dy * dy; if (e < a) { b = a; a = e; } else if (e < b) b = e; } o[y * N + x] = Math.min(1, Math.sqrt(b) - Math.sqrt(a)); } return o; }; // thin walls between cells are near 0
  const A = cells(9), B = cells(21), C = cells(46), D = cells(80), S1 = cells(26, 0.2), S2 = cells(58, 0.2);
  for (let i = 0; i < N * N; i++) { const wall = (v: number, w: number) => Math.max(0, 1 - v / w); const f1 = wall(A[i], 0.5) * 0.55 + wall(B[i], 0.45) * 0.4 + wall(C[i], 0.5) * 0.25, f2 = wall(C[i], 0.45) * 0.55 + wall(D[i], 0.5) * 0.5, f3 = wall(S1[i], 0.5) * 0.6 + wall(S2[i], 0.55) * 0.45; d[i * 4] = Math.min(255, f1 * 255); d[i * 4 + 1] = Math.min(255, f2 * 255); d[i * 4 + 2] = Math.min(255, f3 * 255); d[i * 4 + 3] = 255; }
  foam = new THREE.DataTexture(d, N, N); foam.wrapS = foam.wrapT = THREE.RepeatWrapping; foam.magFilter = THREE.LinearFilter; foam.minFilter = THREE.LinearMipmapLinearFilter; foam.generateMipmaps = true; foam.anisotropy = 8; foam.needsUpdate = true; return foam;
}

export interface OpenWater {
  grab: Grab; around: Around; /** light swallowed per metre of water, and the colour it sends back */ absorb: THREE.Vector3; scatter: THREE.Vector3;
  /** GLSL: `void surf(vec2 p, inout Surf w)` sets slope, foam, depth, ice at a point */ surf: string; pars?: string; uniforms?: Record<string, THREE.IUniform>; key: string; /** steps of the near mirror */ steps?: number;
  /** GLSL giving `vec4 mirror(vec3 at, vec3 n, float var)`: colour and share, instead of the near mirror (the lake's flat mirror) */ mirror?: string; vertex?: string; vertexPars?: string;
}
export function openWater(o: OpenWater): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ name: `water_${o.key}`, color: 0xffffff, roughness: 0.06, metalness: 0, ior: 1.33, transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.userData.noWeather = true; const u = { ...waterUniforms(), ...o.grab.uniforms(), tAround: o.around.tex, uFoam: { value: foamTexture() }, uAbs: { value: o.absorb }, uScat: { value: o.scatter }, ...o.uniforms };
  patch(m, 3, undefined, s => {
    Object.assign(s.uniforms, u); if (o.vertex) s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${o.vertexPars ?? ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vertex}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
uniform float uTime, uSnow, uGrab; ${WATER_FN}
uniform sampler2D tCol, tDep, uFoam; uniform samplerCube tAround; uniform mat4 uProj; uniform vec2 uRes; uniform vec3 uAbs, uScat;
/** slope and lost slope variance of the surface, foam 0..1 with its colour, depth of water (m), ice 0..1, snow on the ice */
struct Surf { vec2 slope; float var; float foam; float depth; float ice; vec3 iceCol; float speed; };
float viewZ( float d ) { return - uProj[ 3 ][ 2 ] / ( d * 2. - 1. + uProj[ 2 ][ 2 ] ); }
float sceneZ( vec2 uv ) { return viewZ( textureLod( tDep, uv, 0. ).r ); }
vec2 toUv( vec3 v ) { vec4 c = uProj * vec4( v, 1. ); return c.xy / c.w * .5 + .5; }
float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( .06711056, .00583715 ) ) ) ); }
/** What the picture itself shows along a mirrored ray: colour, share found. */
vec4 nearMirror( vec3 p, vec3 r, float jit ) {
  float far = min( 60., r.z > 0. ? ( - .1 - p.z ) / r.z : 60. ); vec4 h0 = uProj * vec4( p, 1. ), h1 = uProj * vec4( p + r * far, 1. ); float k0 = 1. / h0.w, k1 = 1. / h1.w; vec2 a = h0.xy * k0 * .5 + .5, b = h1.xy * k1 * .5 + .5; vec2 d = b - a; vec2 lim = ( step( 0., d ) - a ) / ( abs( d ) + 1e-6 ) * sign( d + 1e-9 ); float cut = min( 1., min( lim.x, lim.y ) ); 
  const int N = ${o.steps ?? 22}; float prev = 0., z0 = p.z * k0, z1 = ( p.z + r.z * far ) * k1; float s0 = 0.;
  for ( int i = 0; i < N; i ++ ) { float s = ( float( i ) + jit + .35 ) / float( N ); s = s * s * cut; vec2 uv = a + d * s; float k = mix( k0, k1, s ), z = mix( z0, z1, s ) / k; float sz = sceneZ( uv ); float kp = mix( k0, k1, s0 ), zp = mix( z0, z1, s0 ) / kp; float gap = max( .35, abs( z - zp ) * 1.6 );
    if ( z < sz - .02 && z > sz - gap && sz > - 400. ) { float lo = s0, hi = s; for ( int j = 0; j < 4; j ++ ) { float q = ( lo + hi ) * .5; vec2 u2 = a + d * q; float zq = mix( z0, z1, q ) / mix( k0, k1, q ); if ( zq < sceneZ( u2 ) ) hi = q; else lo = q; } uv = a + d * hi; vec2 e = smoothstep( vec2( 0. ), vec2( .06 ), uv ) * smoothstep( vec2( 0. ), vec2( .06 ), 1. - uv ); return vec4( min( textureLod( tCol, uv, 0. ).rgb, vec3( 40. ) ), e.x * e.y ); } s0 = s; }
  return vec4( 0. );
}
${o.pars ?? ''}
void surf( vec2 p, inout Surf w ) { ${o.surf} }
${o.mirror ?? ''}
Surf wS; vec3 wNw;`)
      .replace('#include <map_fragment>', /* glsl */`
        wS.slope = vec2( 0. ); wS.var = 0.; wS.foam = 0.; wS.depth = 1.; wS.ice = 0.; wS.iceCol = vec3( .8 ); wS.speed = 0.; surf( vWp.xz, wS ); { vec3 g = normalize( vWn ); wNw = normalize( vec3( g.x / g.y - wS.slope.x, 1., g.z / g.y - wS.slope.y ) ); }
        diffuseColor.rgb = mix( vec3( .82, .86, .87 ), wS.iceCol, wS.ice );`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( clamp( sqrt( .0036 + wS.var ), .06, .5 ), .55, max( wS.foam * .7, wS.ice * .8 ) );')
      .replace('#include <normal_fragment_maps>', 'vec3 flatN = normalize( ( viewMatrix * vec4( normalize( vWn ), 0. ) ).xyz ); normal = normalize( ( viewMatrix * vec4( wNw, 0. ) ).xyz );')
      .replace('#include <opaque_fragment>', /* glsl */`
        vec3 vP = - vViewPosition, V = geometryViewDir; float dist = length( vP ); vec3 up = vec3( 0., 1., 0. ); float nv = max( dot( normal, V ), .02 ); float F = .02 + .98 * pow( 1. - nv, 5. ); F = mix( F, F * .75, smoothstep( .0, .05, wS.var ) );
        // light inside the water: sky and sun from above, for the colour of deep water
        vec3 down = SKY_E( ( viewMatrix * vec4( up, 0. ) ).xyz ) * .32; float lit = 0.;
        #if NUM_DIR_LIGHTS > 0
          vec3 sunC = directionalLights[ 0 ].color; float sunUp = saturate( dot( directionalLights[ 0 ].direction, ( viewMatrix * vec4( up, 0. ) ).xyz ) ); lit = saturate( dot( reflectedLight.directDiffuse, vec3( 1. ) ) / max( 1e-4, dot( sunC * diffuseColor.rgb, vec3( 1. ) ) * RECIPROCAL_PI * max( .05, dot( normal, directionalLights[ 0 ].direction ) ) ) ); down += sunC * sunUp * .32 * lit;
        #endif
        vec3 body; float alpha = 1.; vec2 uv0 = gl_FragCoord.xy / uRes; vec3 toEye = normalize( cameraPosition - vWp );
        if ( uGrab > .5 ) { // what lies below, bent by the surface
          float z0 = sceneZ( uv0 ); float L0 = max( 0., dist * ( z0 / vP.z - 1. ) ); vec2 bend = ( normal.xy - flatN.xy ) * min( L0, .8 ) * .55 / max( .3, - vP.z ) * vec2( uProj[ 0 ][ 0 ], uProj[ 1 ][ 1 ] ) * .5; vec2 uv1 = uv0 + bend; float z1 = sceneZ( uv1 ); if ( z1 > vP.z - .01 ) { uv1 = uv0; z1 = z0; } float L = max( 0., dist * ( z1 / vP.z - 1. ) ); vec3 bed = min( textureLod( tCol, uv1, 0. ).rgb, vec3( 40. ) );
          float deep = L * toEye.y; vec3 bp = vWp - toEye * L; // sunlight gathered into bright lines on the bed
          if ( lit > .01 && L > .01 ) { vec2 q = bp.xz; float t = uTime; vec2 w = texture2D( uRipple, q * .31 + t * .021 ).xy * .035; float c1 = texture2D( uRipple, q * .62 + w - vec2( t * .06, t * .035 ) ).w, c2 = texture2D( uRipple, q * .55 - w + vec2( t * .045, - t * .065 ) + .4 ).w; float c = 1. / ( 1. + 5. * abs( c1 + c2 * .8 ) ); float k = smoothstep( .02, .25, deep ) * exp( - deep * .7 ) * lit; bed *= mix( 1., .62 + 1.9 * c * c, k * .75 ); }
          vec3 T = exp( - uAbs * ( L + deep * .6 ) ); body = bed * T + uScat * down * ( 1. - exp( - ( L * .9 ) * vec3( 1.1, .9, .8 ) ) );
        } else { float L = max( wS.depth, 0. ) / max( .35, toEye.y ); vec3 T = exp( - uAbs * L * 1.6 ); alpha = 1. - dot( T, vec3( .3, .5, .2 ) ) * ( 1. - F ); body = uScat * down * ( 1. - exp( - L * .9 ) ) / max( .02, 1. - F ); }
        // what it mirrors
        vec3 rv = reflect( - V, normal ); vec3 rw = normalize( ( vec4( rv, 0. ) * viewMatrix ).xyz ); rw.y = max( rw.y, .015 ); float lod = clamp( log2( 1. + 60. * sqrt( wS.var ) ), 0., 5. ); vec3 refl = textureLod( tAround, rw, lod ).rgb;
        ${o.mirror ? 'vec4 near = mirror( vWp, wNw, wS.var ); refl = mix( refl, near.rgb, near.a );' : 'if ( uGrab > .5 && F > .025 ) { rv = normalize( ( viewMatrix * vec4( rw, 0. ) ).xyz ); vec4 near = nearMirror( vP, rv, ign( gl_FragCoord.xy ) ); refl = mix( refl, near.rgb, near.a ); }'}
        vec3 wet = body * ( 1. - F ) + refl * F + reflectedLight.directSpecular; float cover = max( wS.foam, wS.ice ); vec3 dry = totalDiffuse + reflectedLight.directSpecular * .3; gl_FragColor = vec4( mix( wet, dry, cover ), mix( alpha, 1., cover ) );`);
  }, `open${o.key}${o.steps ?? 22}`);
  return m;
}
/** Set up a mesh that carries open water. */
export function waterMesh(g: THREE.BufferGeometry, m: THREE.Material, grab: Grab, mirror?: Mirror) { const q = new THREE.Mesh(g, m); q.renderOrder = 60; q.receiveShadow = true; q.castShadow = false; q.userData = { cat: 'water', treatAsOpaque: true }; q.onBeforeRender = (r, s, c) => { mirror?.draw(r as THREE.WebGLRenderer, s, c); grab.take(r as THREE.WebGLRenderer, c, m); }; return q; }
void water;
