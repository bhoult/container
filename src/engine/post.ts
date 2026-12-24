// The picture after the scene, like a camera: contact shadows and light shafts, lens blur, antialiasing, exposure (eye.ts), dodge and burn, glow, tone curve.
// Steps, in order: scene, ao, air, dof, taa, meter, bloom, develop, upscale. What each quality level uses: look-settings.ts.
import * as THREE from 'three';
import { N8AOPostPass } from 'n8ao';
import type { Ctx } from '../state';
import { LOOK, type LookSettings } from './look-settings';
import { BALANCE, Eye, ROOM, ROOMS } from './eye';
import { UpscalePass } from './upscale';
import { HAZE_PARS, air, hazeUniforms } from '../world/haze';
import { SUN_GLSL, setSunNoise, sunUniforms } from '../world/sun';

type RT = THREE.WebGLRenderTarget; type U = Record<string, THREE.IUniform>;
const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
const target = (o: THREE.RenderTargetOptions = {}): RT => new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
/** Small floats without alpha, for glow only: in dark rooms their steps would show on the walls. */
const SMALL: THREE.RenderTargetOptions = { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat };
/** Ten bits per colour, for the finished picture stored as square roots. (three passes the names of WebGL constants on.) */
const TEN: THREE.RenderTargetOptions = { type: 'UNSIGNED_INT_2_10_10_10_REV' as unknown as THREE.TextureDataType, format: THREE.RGBAFormat, internalFormat: 'RGB10_A2' as THREE.PixelFormatGPU };
const shader = (name: string, uniforms: U, fragmentShader: string) => new THREE.ShaderMaterial({ name, uniforms, vertexShader: VS, fragmentShader: `varying vec2 vUv;\n${fragmentShader}`, depthTest: false, depthWrite: false, toneMapped: false });
const v2 = () => ({ value: new THREE.Vector2() }), tex = () => ({ value: null as THREE.Texture | null }), num = (x = 0) => ({ value: x });
/** Exposure as every step sees it: the incident reading from eye.ts, nudged a little by what the picture itself holds. */
const EV = /* glsl */`uniform sampler2D tMeter; uniform float ev; float evNow() { vec4 m = texelFetch( tMeter, ivec2( 0 ), 0 ); return ev + m.b + clamp( - 0.22 * m.r, - 0.35, 0.5 ); } float lum( vec3 c ) { return dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); }`;
const DEPTH = /* glsl */`uniform sampler2D tDepth; uniform mat4 unproject; uniform vec3 eyePos; vec3 worldAt( vec2 uv, float z ) { vec4 p = unproject * vec4( vec3( uv, z ) * 2.0 - 1.0, 1.0 ); return p.xyz / p.w; }`;
const IGN = 'float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }';
/** Brightness in stops from mid grey, as the dodge and burn step stores it (without the picture's own nudge). */
const STOPS = 'float stops( vec3 c, float e ) { return clamp( log2( max( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ), 1e-7 ) ) + e + 2.474, - 9.0, 9.0 ); }';

export class Post {
  /** What older code asks of a composer: no passes to time (see mark), and the target the scene is drawn into. */ get composer() { return { passes: [] as unknown[], inputBuffer: this.scene }; }
  /** Called before each step with its name, for timing. */ mark: (step: string) => void = () => {};
  /** Lens focus for close-ups: distance in metres (null: everything sharp) and f-number of a 35 mm lens. */ focus: { distance: number | null; stop: number } = { distance: null, stop: 2.8 };
  /** Exposure correction in stops, by hand. */ bias = 0;
  upscale = new UpscalePass(); eye: Eye; look!: LookSettings; private over: Partial<LookSettings> = {};
  scene!: RT; private aoT = target({ type: THREE.UnsignedByteType }); private shaftT = target(); private a = target(); private b = target(); private hist = [target(), target()]; private ldr = target(TEN);
  private lumT = target({ format: THREE.RGFormat }); private g1 = target({ format: THREE.RGFormat }); private g2 = target({ format: THREE.RGFormat }); private small = target({ generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); private seen = target({ generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); private meters = [0, 1].map(() => target({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })); private down: RT[] = []; private up: RT[] = [];
  private w = 0; private h = 0; private level = ''; private frame = 0; private last = 0; private jump = 4; private fresh = true; private vp = new THREE.Matrix4(); private vpOld = new THREE.Matrix4(); private inv = new THREE.Matrix4(); private eyePos = new THREE.Vector3(); private px = new THREE.Vector2();
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private sc = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private ao: any;

  constructor(private ctx: Ctx) {
    const { renderer: r, scene, camera } = ctx; this.eye = new Eye(ctx); this.quad.frustumCulled = false; this.sc.add(this.quad); this.small.setSize(64, 64); this.meters.forEach(m => m.setSize(2, 1)); this.seen.setSize(32, 32);
    this.ao = new N8AOPostPass(scene, camera, 4, 4); this.ao.autoDetectTransparency = false; // left on, it draws all glass twice more
    Object.assign(this.ao.configuration, { aoRadius: 0.55, distanceFalloff: 0.5, intensity: 1.7, denoiseRadius: 10, gammaCorrection: false, colorMultiply: false, renderMode: 1, color: new THREE.Color(0, 0, 0) });
    this.upscale.grain = 0.006; this.upscale.sharp = 0.5; this.upscale.rooted = true; this.apply();
  }
  private apply() {
    const l = this.ctx.quality(); if (l === this.level) return; this.level = l; const q = this.look = { ...LOOK[l], ...this.over }, c = this.ao.configuration, w = Math.max(2, this.w), h = Math.max(2, this.h); if (q.ao !== 'off') { c.halfRes = q.ao === 'half'; c.aoSamples = q.aoSamples; c.denoiseSamples = l === 'ultra' ? 12 : 6; }
    this.scene?.depthTexture?.dispose(); this.scene?.dispose(); this.scene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: q.msaa }); const d = this.scene.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter;
    for (const t of [...this.down, ...this.up]) t.dispose(); this.down = Array.from({ length: q.bloom }, () => target(SMALL)); this.up = Array.from({ length: Math.max(0, q.bloom - 1) }, () => target(SMALL)); if (this.w) this.size(this.w, this.h);
  }
  /** Change single settings, for comparisons. */
  tune(o: Partial<LookSettings>) { this.over = o; this.level = ''; }
  /** Size the picture is worked out at; the last step enlarges it to the canvas. */
  size(w: number, h: number) {
    this.w = w; this.h = h; const q = this.look; this.scene.samples = w * h > 5.5e6 ? Math.min(2, q.msaa) : q.msaa; for (const t of [this.scene, this.a, this.b, ...this.hist, this.ldr]) t.setSize(w, h); this.aoT.setSize(q.ao === 'off' ? 2 : w, q.ao === 'off' ? 2 : h); this.shaftT.setSize(w >> 1, h >> 1); const lw = Math.max(8, Math.round(w / 8)), lh = Math.max(8, Math.round(h / 8)); for (const t of [this.lumT, this.g1, this.g2]) t.setSize(lw, lh);
    for (const l of [this.down, this.up]) l.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); this.ao.setSize(w, h); this.fresh = true;
  }
  /** Let the exposure jump to the right value at once. */
  snap() { this.jump = 4; this.fresh = true; this.eye.snap(); this.ctx.home()?.snap(); }
  private draw(m: THREE.ShaderMaterial, to: RT | null) { this.quad.material = m; const r = this.ctx.renderer; r.setRenderTarget(to); r.render(this.sc, this.cam); }

  // ------------------------------------------------------------ the steps' shaders
  /** Puts in contact shadows and the shade in glowing mist. */
  private mAir = shader('air', { tIn: tex(), tAo: tex(), tShaft: tex(), useAo: num(), useShaft: num(), behind: num(1), px: { value: this.px }, tMeter: tex(), ev: num(), tDepth: tex(), unproject: { value: this.inv }, eyePos: { value: this.eyePos } }, /* glsl */`uniform sampler2D tIn, tAo, tShaft; uniform float useAo, useShaft, behind; uniform vec2 px; ${EV} ${DEPTH}
    void main() { ivec2 p = ivec2( gl_FragCoord.xy ); vec4 raw = texelFetch( tIn, p, 0 ); vec3 c = raw.rgb;
      if ( useAo > 0.5 ) { float ao = texelFetch( tAo, p, 0 ).r, X = exp2( evNow() ); vec3 e = clamp( c * X, 0.0, 0.8 ); ao = mix( ao, 1.0, 0.65 * smoothstep( 0.5, 2.5, lum( c ) * X ) ); // what is in the sun or glows by itself needs no contact shadow
        vec3 a = 2.0404 * e - 0.3324, b = - 4.7951 * e + 0.6417, d = 2.7552 * e + 0.6903; c *= max( vec3( ao ), ( ( ao * a + b ) * ao + d ) * ao ); } // light bounces between pale things: their corners stay lighter
      if ( useShaft > 0.5 ) { float k = length( worldAt( vUv, texelFetch( tDepth, p, 0 ).r ) - eyePos ); vec4 s = vec4( 0.0 ); for ( int y = - 1; y <= 1; y ++ ) for ( int x = - 1; x <= 1; x ++ ) { vec4 t = textureLod( tShaft, vUv + vec2( x, y ) * px * 2.0, 0.0 ); float w = 1.0 / ( 0.02 + abs( min( t.a, 80.0 ) - min( k, 80.0 ) ) / max( min( k, 80.0 ), 1.0 ) ); s += vec4( t.rgb, 1.0 ) * w; } vec3 g = s.rgb / s.a * behind, q = - g / max( c, 1e-6 ); float take = max( max( q.r, max( q.g, q.b ) ), 0.0 ) / 0.85; take *= take; c = max( c + g / sqrt( sqrt( 1.0 + take * take ) ), 0.0 ); } // never more than 85 %, and all colours alike: shade may come out too dark, but never in another hue
      gl_FragColor = vec4( c, raw.a ); }`);
  /** The haze chunk adds sunlight scattered by mist as if nothing stood in its way; this works out what the shadow maps take away again. */
  private mShaft = shader('shafts', { ...hazeUniforms, ...sunUniforms, tDepth: tex(), unproject: { value: this.inv }, eyePos: { value: this.eyePos }, steps: num(12), seed: num() }, /* glsl */`${HAZE_PARS} ${SUN_GLSL} uniform sampler2D uSunRaw; uniform float steps, seed; ${DEPTH} ${IGN}
    float open( vec3 p ) { vec4 q = vec4( p, 1.0 ); for ( int c = 0; c < 2; c ++ ) { vec4 B = uSun[ 10 + c ]; vec2 u = vec2( dot( uSun[ c * 3 ], q ), dot( uSun[ c * 3 + 1 ], q ) ); if ( all( greaterThan( u, B.xy ) ) && all( lessThan( u, B.zw ) ) ) return step( dot( uSun[ c * 3 + 2 ], q ), 1.0004 - textureLod( uSunRaw, u, 0.0 ).r ); } return 1.0; }
    void main() { vec3 r = worldAt( vUv, textureLod( tDepth, vUv, 0.0 ).r ) - eyePos; float d = length( r ); vec3 v = r / d; float far = min( d, 64.0 ), n = floor( steps ), j = ign( gl_FragCoord.xy + 5.588238 * seed ), a = 0.0, before = 1.0, g = uAir[ 2 ].w, q = 1.0 + g * g - 2.0 * g * dot( v, uAir[ 2 ].xyz );
      for ( float i = 1.0; i <= n; i ++ ) { float t1 = far * pow( i / n, 1.6 ), t0 = far * pow( ( i - 1.0 ) / n, 1.6 ), after = mistThrough( v, t1, eyePos ); a += ( open( eyePos + v * mix( t0, t1, j ) ) - 1.0 ) * ( before - after ); before = after; }
      gl_FragColor = vec4( a * uAir[ 3 ].rgb * ( 1.0 - g * g ) / ( 12.5664 * q * sqrt( q ) ), d ); }`);
  private mDof = shader('dof', { tIn: tex(), tDepth: tex(), px: { value: this.px }, nf: v2(), focus: num(1), scale: num(), seed: num() }, /* glsl */`uniform sampler2D tIn, tDepth; uniform vec2 px, nf; uniform float focus, scale, seed; ${IGN}
    float dist( vec2 uv ) { float z = textureLod( tDepth, uv, 0.0 ).r * 2.0 - 1.0; return 2.0 * nf.x * nf.y / ( nf.y + nf.x - z * ( nf.y - nf.x ) ); } float coc( float d ) { return min( abs( scale * ( 1.0 / focus - 1.0 / d ) ), 18.0 ); }
    void main() { float d0 = dist( vUv ), c0 = coc( d0 ), ph = ign( gl_FragCoord.xy + 5.588238 * seed ) * 6.2831853; vec4 s = vec4( texture2D( tIn, vUv ).rgb, 1.0 );
      for ( int i = 0; i < 40; i ++ ) { float r = sqrt( ( float( i ) + 0.5 ) / 40.0 ) * 18.0, a = float( i ) * 2.399963 + ph; vec2 uv = vUv + vec2( cos( a ), sin( a ) ) * r * px; float d = dist( uv ), c = coc( d ); if ( d > d0 ) c = min( c, c0 ); s += vec4( textureLod( tIn, uv, 0.0 ).rgb, 1.0 ) * smoothstep( r - 1.0, r + 1.0, c ) * min( max( c0 * c0, 1.0 ) / max( c * c, 1.0 ), 4.0 ); }
      gl_FragColor = vec4( s.rgb / s.a, texture2D( tIn, vUv ).a ); }`);
  /** Temporal antialiasing: this frame, a little shifted, joins the ones before it where they still show the same thing. */
  private mTaa = shader('taa', { tIn: tex(), tOld: tex(), tDepth: tex(), px: { value: this.px }, toOld: { value: new THREE.Matrix4() }, reset: num(1), tMeter: tex(), ev: num() }, /* glsl */`uniform sampler2D tIn, tOld, tDepth; uniform vec2 px; uniform mat4 toOld; uniform float reset; ${EV}
    float X; vec3 enc( vec3 c ) { c = max( c, 0.0 ) * X; c /= 1.0 + lum( c ); return vec3( dot( c, vec3( 0.25, 0.5, 0.25 ) ), 0.5 * ( c.r - c.b ), dot( c, vec3( - 0.25, 0.5, - 0.25 ) ) ); } vec3 dec( vec3 y ) { float t = y.x - y.z; vec3 c = max( vec3( t + y.y, y.x + y.z, t - y.y ), 0.0 ); return c / max( 1.0 - lum( c ), 1e-3 ) / X; }
    vec4 before( vec2 uv ) { vec2 n = 1.0 / px, p = uv * n, c = floor( p - 0.5 ) + 0.5, f = p - c, w0 = f * ( - 0.5 + f * ( 1.0 - 0.5 * f ) ), w1 = 1.0 + f * f * ( - 2.5 + 1.5 * f ), w2 = f * ( 0.5 + f * ( 2.0 - 1.5 * f ) ), w3 = f * f * ( - 0.5 + 0.5 * f ), w = w1 + w2, a = ( c - 1.0 ) * px, m = ( c + w2 / w ) * px, b = ( c + 2.0 ) * px;
      vec4 s = textureLod( tOld, vec2( m.x, a.y ), 0.0 ) * w.x * w0.y + textureLod( tOld, vec2( a.x, m.y ), 0.0 ) * w0.x * w.y + textureLod( tOld, m, 0.0 ) * w.x * w.y + textureLod( tOld, vec2( b.x, m.y ), 0.0 ) * w3.x * w.y + textureLod( tOld, vec2( m.x, b.y ), 0.0 ) * w.x * w3.y; return s / ( w.x * w0.y + w0.x * w.y + w.x * w.y + w3.x * w.y + w.x * w3.y ); }
    void main() { X = exp2( evNow() ); ivec2 p = ivec2( gl_FragCoord.xy ), hi = textureSize( tIn, 0 ) - 1, at = p; vec3 m = vec3( 0.0 ), q = vec3( 0.0 ), c0; float z = 1.0, still = 1.0; for ( int y = - 1; y <= 1; y ++ ) for ( int x = - 1; x <= 1; x ++ ) { ivec2 o = clamp( p + ivec2( x, y ), ivec2( 0 ), hi ); vec4 t = texelFetch( tIn, o, 0 ); still = min( still, t.a ); vec3 c = enc( t.rgb ); m += c; q += c * c; if ( x == 0 && y == 0 ) c0 = c; float d = texelFetch( tDepth, o, 0 ).r; if ( d < z ) { z = d; at = o; } }
      vec2 uz = ( vec2( at ) + 0.5 ) * px; vec4 w = toOld * vec4( vec3( uz, z ) * 2.0 - 1.0, 1.0 ); vec2 old = vUv + ( w.xy / w.w * 0.5 + 0.5 - uz ); float speed = length( ( old - vUv ) / px );
      if ( reset > 0.5 || any( lessThan( old, vec2( 0.0 ) ) ) || any( greaterThan( old, vec2( 1.0 ) ) ) ) { gl_FragColor = vec4( dec( c0 ), 1.0 ); return; }
      m /= 9.0; vec3 sd = sqrt( max( q / 9.0 - m * m, 0.0 ) ) * mix( 1.4, 0.9, min( speed * 0.25, 1.0 ) ); float rest = 0.8 * max( 0.0, 1.0 - speed * 8.0 ); /* a camera at rest keeps lines thinner than a pixel, which only some frames hit */ vec4 h = before( old ); vec3 e = enc( h.rgb ), dv = e - m, k = abs( dv / max( sd, vec3( 1e-4 ) ) ); float o = max( k.x, max( k.y, k.z ) ); if ( o > 1.0 ) e = mix( m + dv / o, e, rest );
      float n = min( max( h.a, 1.0 ) + 1.0, mix( 12.0, 7.0, min( speed, 1.0 ) ) ); if ( o > 1.0 ) n = mix( max( n / o, 3.0 ), n, rest ); n = mix( 1.0, n, clamp( still, 0.0, 1.0 ) ); gl_FragColor = vec4( dec( mix( e, c0, 1.0 / n ) ), n ); }`);
  private mLum = shader('lum', { tIn: tex(), px: { value: this.px }, ev: num() }, /* glsl */`uniform sampler2D tIn; uniform vec2 px; uniform float ev; ${STOPS} void main() { vec2 s = vec2( 0.0 ); for ( int y = 0; y < 4; y ++ ) for ( int x = 0; x < 4; x ++ ) { float l = stops( textureLod( tIn, vUv + ( vec2( x, y ) - 1.5 ) * 2.0 * px, 0.0 ).rgb, ev ); s += vec2( l, l * l ); } gl_FragColor = vec4( s / 16.0, 0.0, 1.0 ); }`);
  /** Wide blur; with fit = 1 the second one also turns mean and mean square into the line of a guided filter. */
  private mBlur = shader('blur', { tIn: tex(), dir: v2(), fit: num() }, /* glsl */`uniform sampler2D tIn; uniform vec2 dir; uniform float fit; void main() { vec3 s = vec3( texture2D( tIn, vUv ).rg, 1.0 ); for ( float i = 1.0; i <= 11.0; i += 2.0 ) { float w = 2.0 * exp( - ( i + 0.5 ) * ( i + 0.5 ) / 60.0 ); s += w * ( vec3( texture2D( tIn, vUv + dir * ( i + 0.5 ) ).rg, 1.0 ) + vec3( texture2D( tIn, vUv - dir * ( i + 0.5 ) ).rg, 1.0 ) ); } vec2 r = s.xy / s.z; if ( fit > 0.5 ) { float v = max( r.y - r.x * r.x, 0.0 ), a = v / ( v + 0.6 ); r = vec2( a, r.x * ( 1.0 - a ) ); } gl_FragColor = vec4( r, 0.0, 1.0 ); }`);
  private mWeigh = shader('weigh', { tIn: tex() }, /* glsl */`uniform sampler2D tIn; void main() { vec2 q = vUv - vec2( 0.5, 0.45 ); float w = exp( - dot( q, q ) * 5.0 ); gl_FragColor = vec4( texture2D( tIn, vUv ).r * w, w, 0.0, 1.0 ); }`);
  /** Which room each of 32 x 32 parts of the picture shows, and the light there: colour times strength, and the weight, more in the middle. Whatever is outdoors counts for nothing. */
  private mSeen = shader('seen', { tDepth: tex(), unproject: { value: this.inv }, eyePos: { value: this.eyePos }, jit: v2(), lo: { value: [] as THREE.Vector4[] }, hi: { value: [] as THREE.Vector4[] }, lit: { value: [] as THREE.Vector4[] }, count: num() }, /* glsl */`uniform vec4 lo[ ${ROOMS} ], hi[ ${ROOMS} ], lit[ ${ROOMS} ]; uniform float count; uniform vec2 jit; ${DEPTH}
    void main() { vec2 uv = ( floor( gl_FragCoord.xy ) + jit ) / 32.0, q = vUv - vec2( 0.5, 0.45 ); vec3 p = worldAt( uv, textureLod( tDepth, uv, 0.0 ).r ), v = p - eyePos; p -= v * min( 0.08 / max( length( v ), 1e-4 ), 0.5 ); vec4 s = vec4( 0.0 );
      for ( int i = 0; i < ${ROOMS}; i ++ ) { if ( float( i ) >= count ) break; if ( all( greaterThan( p, lo[ i ].xyz ) ) && all( lessThan( p, hi[ i ].xyz ) ) ) { s = vec4( lit[ i ].rgb * lit[ i ].a, 1.0 ); break; } } gl_FragColor = s * exp( - dot( q, q ) * 9.0 ); }`);
  /** Two points that the eye remembers. First: mean brightness of the picture; stops for the rooms in view; what of that the eye has followed so far, nothing outdoors. Second: colour of the light in those rooms. */
  private mMeter = shader('meter', { tIn: tex(), tSeen: tex(), old: tex(), k: num(1), close: num(1), open: num(1), own: { value: new THREE.Vector4() }, peak: num(1), follow: num(1), inside: num() }, /* glsl */`uniform sampler2D tIn, tSeen, old; uniform float k, close, open, peak, follow, inside; uniform vec4 own;
    void main() { vec4 a = texelFetch( old, ivec2( 0 ), 0 ), b = texelFetch( old, ivec2( 1, 0 ), 0 ), s = textureLod( tSeen, vec2( 0.5 ), 5.0 ) + own; float l = dot( s.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
      if ( s.a > 1e-4 && l > 0.0 ) { float gap = log2( ${ROOM} / ( peak * l / s.a ) ); a.g = gap * ( gap < 0.0 ? 1.0 : follow ); b.rgb = mix( b.rgb, s.rgb / l, open ); }
      vec2 m = textureLod( tIn, vec2( 0.5 ), 6.0 ).rg; float to = a.g * inside; a.b = mix( a.b, to, to < a.b ? close : open ); a.r = mix( a.r, m.x / max( m.y, 1e-4 ) + a.b, k ); gl_FragColor = gl_FragCoord.x < 1.0 ? a : b; }`);
  /** Only what is far brighter than white paper glows: the sun, its glints, lamps, fire. */
  private mBright = shader('bright', { tIn: tex(), px: { value: this.px }, tMeter: tex(), ev: num() }, /* glsl */`uniform sampler2D tIn; uniform vec2 px; ${EV} void main() { float X = exp2( evNow() ); vec4 s = vec4( 0.0 ); for ( int y = 0; y < 2; y ++ ) for ( int x = 0; x < 2; x ++ ) { vec3 c = min( texture2D( tIn, vUv + ( vec2( x, y ) - 0.5 ) * 2.0 * px ).rgb * X, vec3( 400.0 ) ); float l = lum( c ), b = max( l - 7.0, 0.0 ); s += vec4( c * b / max( l, 1e-4 ), 1.0 ) / ( 1.0 + 0.05 * b ); } gl_FragColor = vec4( s.rgb / s.a, 1.0 ); }`);
  private mDown = shader('down', { tIn: tex(), px: v2() }, /* glsl */`uniform sampler2D tIn; uniform vec2 px; vec3 t( float x, float y ) { return texture2D( tIn, vUv + vec2( x, y ) * px ).rgb; } void main() { gl_FragColor = vec4( ( t( 0.0, 0.0 ) + t( - 1.0, - 1.0 ) + t( 1.0, - 1.0 ) + t( - 1.0, 1.0 ) + t( 1.0, 1.0 ) ) * 0.125 + ( t( - 2.0, 0.0 ) + t( 2.0, 0.0 ) + t( 0.0, - 2.0 ) + t( 0.0, 2.0 ) ) * 0.0625 + ( t( - 2.0, - 2.0 ) + t( 2.0, - 2.0 ) + t( - 2.0, 2.0 ) + t( 2.0, 2.0 ) ) * 0.03125, 1.0 ); }`);
  private mUp = shader('up', { tIn: tex(), tAdd: tex(), px: v2(), k: num(0.72) }, /* glsl */`uniform sampler2D tIn, tAdd; uniform vec2 px; uniform float k; vec3 t( float x, float y ) { return texture2D( tAdd, vUv + vec2( x, y ) * px ).rgb; } void main() { vec3 b = ( t( 0.0, 0.0 ) * 4.0 + ( t( 1.0, 0.0 ) + t( - 1.0, 0.0 ) + t( 0.0, 1.0 ) + t( 0.0, - 1.0 ) ) * 2.0 + t( 1.0, 1.0 ) + t( - 1.0, 1.0 ) + t( 1.0, - 1.0 ) + t( - 1.0, - 1.0 ) ) / 16.0; gl_FragColor = vec4( mix( texture2D( tIn, vUv ).rgb, b, k ), 1.0 ); }`);
  private mDevelop = shader('develop', { tIn: tex(), tBloom: tex(), tBase: tex(), glow: num(0.09), local: num(1), hue: { value: new THREE.Color() }, tint: num(), inside: num(), vignette: num(0.15), rods: num(), tMeter: tex(), ev: num() }, /* glsl */`uniform sampler2D tIn, tBloom, tBase; uniform vec3 hue; uniform float glow, local, vignette, rods, tint, inside; ${EV} ${STOPS} ${BALANCE}
    /** A camera's curve: each channel through one S, colours narrowed a little first, so that bright colours run out to white as on a sensor; a third keeps the hue. */
    vec3 photo( vec3 c ) { const float P = 1.42, T = 0.0876 * 4.45; float l = lum( c ); c = max( mix( c, vec3( l ), 0.05 ), 0.0 ); vec3 p = pow( c, vec3( P ) ), y = p / ( p + T ); float q = pow( l, P ); q = q / ( q + T ); vec3 h = c * ( q / max( l, 1e-5 ) ); h = mix( h, vec3( q ), smoothstep( 0.55, 1.3, max( h.r, max( h.g, h.b ) ) ) ); y = mix( y, h, 0.35 ); return clamp( mix( vec3( lum( y ) ), y, 1.06 ), 0.0, 1.0 ); }
    void main() { vec3 c = max( texelFetch( tIn, ivec2( gl_FragCoord.xy ), 0 ).rgb, 0.0 ); float e = evNow();
      if ( rods > 0.0 ) { float l = lum( c ); c = mix( c, l * vec3( 0.62, 0.98, 1.75 ), rods * 0.75 * ( 1.0 - smoothstep( 0.00012, 0.0008, l ) ) ); } // by moonlight eyes see blue-grey; what lamps light keeps its colour
      if ( local > 0.0 ) { vec2 ab = texture2D( tBase, vUv ).rg; float d = ab.x * stops( c, ev ) + ab.y + e - ev, t = d > 1.1 ? 1.1 + ( d - 1.1 ) * 0.62 : d < - 1.6 ? - 1.6 + ( d + 1.6 ) * 0.8 : d; e += ( t - d ) * local; } // holds bright windows and opens deep shade, as a printer does by hand; edges stay clean
      c = balance( c * exp2( e ) + texture2D( tBloom, vUv ).rgb * glow, mix( hue, mix( vec3( 1.0 ), texelFetch( tMeter, ivec2( 1, 0 ), 0 ).rgb, tint ), inside ) ); vec2 q = ( vUv - 0.5 ) * vec2( 1.0, 0.8 ); c = max( c * ( 1.0 - vignette * smoothstep( 0.15, 0.75, dot( q, q ) * 2.0 ) ), 0.0 );
      c = photo( c ); gl_FragColor = vec4( sqrt( c ), 1.0 ); }`);

  // ------------------------------------------------------------ the frame
  render(dt: number) {
    const { renderer: r, scene, camera: cam } = this.ctx, now = performance.now(); this.apply(); if (now - this.last > 300) this.fresh = true; this.last = now; const q = this.look, seed = this.frame = (this.frame + 1) % 16; this.px.set(1 / this.w, 1 / this.h);
    this.eye.update(dt); const ev = this.eye.ev + this.bias; this.vpOld.copy(this.vp); this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); cam.setViewOffset(this.w, this.h, halton(seed + 1, 2) - 0.5, halton(seed + 1, 3) - 0.5, this.w, this.h); setSunNoise(seed);
    this.mark('scene'); r.setRenderTarget(this.scene); r.render(scene, cam); let img = this.scene; const other = () => img === this.a ? this.b : this.a; this.inv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); this.eyePos.setFromMatrixPosition(cam.matrixWorld); const meter = this.meters[0].texture, depth = this.scene.depthTexture;
    const ao = q.ao !== 'off', shafts = q.shafts > 0 && air[4] > 2e-4 && air[12] + air[13] > 0.02; if (ao) { this.mark('ao'); this.ao.setDepthTexture(depth); this.ao.render(r, this.scene, this.aoT); } if (ao || shafts) this.mark('air');
    if (shafts) { const u = this.mShaft.uniforms; u.tDepth.value = depth; u.steps.value = q.shafts; u.seed.value = seed; this.draw(this.mShaft, this.shaftT); }
    if (ao || shafts) { const u = this.mAir.uniforms, t = other(); u.tIn.value = img.texture; u.tAo.value = this.aoT.texture; u.tShaft.value = this.shaftT.texture; u.useAo.value = +ao; u.useShaft.value = +shafts; u.behind.value = this.veiled(); u.tMeter.value = meter; u.ev.value = ev; u.tDepth.value = depth; this.draw(this.mAir, t); img = t; }
    if (q.dof && this.focus.distance) { this.mark('dof'); const u = this.mDof.uniforms, t = other(); u.tIn.value = img.texture; u.tDepth.value = depth; u.nf.value.set(cam.near, cam.far); u.focus.value = this.focus.distance; u.scale.value = 0.5 * 0.035 / this.focus.stop * 0.035 / 0.024 * this.h; u.seed.value = seed; this.draw(this.mDof, t); img = t; }
    { cam.clearViewOffset(); this.mark('taa'); const u = this.mTaa.uniforms; u.tIn.value = img.texture; u.tOld.value = this.hist[0].texture; u.tDepth.value = depth; u.toOld.value.copy(this.vp).invert().premultiply(this.vpOld); u.reset.value = +this.fresh; u.tMeter.value = meter; u.ev.value = ev; this.draw(this.mTaa, this.hist[1]); this.hist.reverse(); img = this.hist[0]; this.fresh = false; }
    this.mark('meter'); this.measure(img, ev, dt); const m2 = this.meters[0].texture; if (q.bloom) { this.mark('bloom'); this.shine(img, ev, m2); }
    this.mark('develop'); const u = this.mDevelop.uniforms; u.tIn.value = img.texture; u.tBloom.value = q.bloom ? this.up[0].texture : null; u.glow.value = q.bloom ? 0.09 : 0; u.tBase.value = this.g2.texture; u.local.value = q.local ? 0.5 + 0.25 * this.eye.inside : 0; u.hue.value.copy(this.eye.hue); u.tint.value = this.eye.tint; u.inside.value = this.eye.inside; u.rods.value = this.eye.rods; u.tMeter.value = m2; u.ev.value = ev; this.draw(this.mDevelop, this.ldr);
    this.mark('upscale'); this.upscale.renderToScreen = true; this.upscale.render(r, this.ldr, null, dt); r.setRenderTarget(null);
  }
  /** Seen from a room, the view through every opening is dimmed (Veil in house/glass.ts), and the mist in it too: the shade in the mist has to be dimmed as much. */
  private veiled() { const v = (this.ctx.home() as unknown as { veil?: { mesh: THREE.Mesh; keep: { value: number } } } | null)?.veil; return v?.mesh.visible ? 1 + (v.keep.value - 1) * this.eye.inside : 1; }
  /** Mean brightness of the picture (slowly following), and a soft map of light and dark areas for dodge and burn. */
  private measure(img: RT, ev: number, dt: number) {
    let u = this.mLum.uniforms; u.tIn.value = img.texture; u.ev.value = ev; this.draw(this.mLum, this.lumT); this.mWeigh.uniforms.tIn.value = this.lumT.texture; this.draw(this.mWeigh, this.small); const eye = this.eye; u = this.mSeen.uniforms; u.tDepth.value = this.scene.depthTexture; u.lo.value = eye.lo; u.hi.value = eye.hi; u.lit.value = eye.lit; u.count.value = eye.count; u.jit.value.set(halton(this.frame + 1, 2), halton(this.frame + 1, 3)); this.draw(this.mSeen, this.seen);
    u = this.mMeter.uniforms; u.tSeen.value = this.seen.texture; u.close.value = this.jump > 0 ? 1 : eye.close; u.open.value = this.jump > 0 ? 1 : eye.open; u.own.value = eye.own; u.peak.value = eye.peak; u.follow.value = eye.follow; u.inside.value = eye.inside; u.tIn.value = this.small.texture; u.old.value = this.meters[0].texture; u.k.value = this.jump > 0 ? 1 : 1 - Math.exp(-dt * 1.4); if (this.jump > 0) this.jump--; this.draw(this.mMeter, this.meters[1]); this.meters.reverse();
    if (!this.look.local) return; u = this.mBlur.uniforms; const x = 1 / this.lumT.width, y = 1 / this.lumT.height, go = (from: RT, to: RT, dx: number, dy: number, fit: number) => { u.tIn.value = from.texture; u.dir.value.set(dx, dy); u.fit.value = fit; this.draw(this.mBlur, to); }; go(this.lumT, this.g1, x, 0, 0); go(this.g1, this.g2, 0, y, 1); go(this.g2, this.g1, x, 0, 0); go(this.g1, this.g2, 0, y, 0);
  }
  private shine(img: RT, ev: number, meter: THREE.Texture) {
    let u = this.mBright.uniforms; u.tIn.value = img.texture; u.tMeter.value = meter; u.ev.value = ev; this.draw(this.mBright, this.down[0]); u = this.mDown.uniforms; for (let i = 1; i < this.down.length; i++) { const f = this.down[i - 1]; u.tIn.value = f.texture; u.px.value.set(1 / f.width, 1 / f.height); this.draw(this.mDown, this.down[i]); }
    u = this.mUp.uniforms; let below = this.down[this.down.length - 1]; for (let i = this.down.length - 2; i >= 0; i--) { u.tIn.value = this.down[i].texture; u.tAdd.value = below.texture; u.px.value.set(1 / below.width, 1 / below.height); this.draw(this.mUp, this.up[i]); below = this.up[i]; }
  }
}
function halton(i: number, b: number) { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }
