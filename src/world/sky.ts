// What the sky gives: the visible dome (two photographic skies blended, clouds that drift, a sun), the environment map for reflections and outdoor light,
// and the six-part summary the house's light solver needs. Images and their decoding: sky-decode.ts. Timing and choice: atmosphere.ts.
import * as THREE from 'three';
import type { Sky } from './sky-decode';
import { HAZE_PARS, LOW_H, LOW_W, hazeUniforms } from './haze';
/** The light outside, as the house light solver wants it. sky: radiance of zenith, north, east, south, west, ground. */
export interface SkyLight { sky: THREE.Color[]; sunDir: THREE.Vector3; sun: THREE.Color; /** 0 to 1, a floor for all rooms */ lamps: number; fire: number; /** the lamps are left to themselves: dark rooms may switch theirs on by day */ auto?: boolean; /** stops by which a visitor has made the light of the sky and the sun brighter or darker; it is in `sky` and `sun` already */ ambient?: number }
/** Share of such a change that the eye leaves in the picture instead of opening or closing for it. */ export const KEEPS = 0.65;
/** The light outside right now, for whoever has no Conditions at hand (the exposure). */
export const outside: { now: { light: SkyLight; night: number; snow: number } | null } = { now: null };

/** Bearing of a direction, radians clockwise from north (-Z). */
export const bearing = (x: number, z: number) => Math.atan2(x, -z);
export const fromBearing = (az: number, el: number, out = new THREE.Vector3()) => out.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
/** Turn (about Y) that brings a sky's own sun to a bearing. */
export const turnTo = (s: Sky, az: number) => bearing(s.meta.sun.dir[0], s.meta.sun.dir[2]) - az;

// ---------------------------------------------------------------- grading
type RGB = [number, number, number];
/** Colour of a photographed sky as we want it: multipliers near the horizon, overhead, and (on top) towards the sun; and the sun's own colour and strength where the photo's is too tame.
 *  Applied where a sky is read, so that the picture, reflections, haze and the light on the house all agree. */
export const GRADE: Record<string, { low: RGB; top: RGB; near: RGB; sun?: RGB; lux?: number }> = {
  clear_morning: { low: [1.1, 1.02, 0.92], top: [0.94, 1, 1.1], near: [1.18, 1.04, 0.86], sun: [1, 0.84, 0.64], lux: 3.3 },
  clear_golden: { low: [1.2, 0.93, 0.74], top: [0.8, 0.94, 1.32], near: [1.38, 0.99, 0.68], sun: [1, 0.58, 0.29], lux: 1.9 },
  clear_dusk: { low: [1.1, 0.96, 0.92], top: [0.8, 0.88, 1.06], near: [1.25, 1, 0.8] },
  overcast_day: { low: [0.9, 0.9, 0.91], top: [0.9, 0.9, 0.9], near: [1.6, 1.56, 1.5] }, // the cloud is brighter where the sun stands behind it: without that, steel walls look like plaster
  clear_night: { low: [0.29, 0.35, 0.43], top: [0.17, 0.22, 0.35], near: [1, 1, 1] },
  overcast_night: { low: [0.35, 0.39, 0.49], top: [0.31, 0.38, 0.52], near: [1, 1, 1] },
  winter_noon: { low: [1.03, 1, 0.96], top: [0.8, 0.92, 1.1], near: [1.08, 1.02, 0.92], sun: [1, 0.88, 0.7], lux: 2.7 },
};
const PLAIN = { low: [1, 1, 1] as RGB, top: [1, 1, 1] as RGB, near: [1, 1, 1] as RGB };
/** The same as three columns for the shader. */
export const gradeOf = (s: Sky, m = new THREE.Matrix3()) => { const g = GRADE[s.meta.name] ?? PLAIN; return m.set(g.low[0], g.top[0], g.near[0], g.low[1], g.top[1], g.near[1], g.low[2], g.top[2], g.near[2]); };
/** Colour and strength of the sun or moon of a sky. */
export const sunOf = (s: Sky) => { const g = GRADE[s.meta.name] as { sun?: RGB; lux?: number } | undefined; return new THREE.Color(...(g?.sun ?? s.meta.sun.color)).multiplyScalar(g?.lux ?? s.meta.sun.lux_rel); };

// ---------------------------------------------------------------- small copies on the CPU
const lows = new Map<string, Float32Array>();
/** The upper half of a sky as 64 x 16 mean colours, row 0 at the horizon, in the sky's own bearing. */
export function lowSky(s: Sky): Float32Array {
  let a = lows.get(s.meta.name); if (a) return a; a = new Float32Array(LOW_W * LOW_H * 3); const { data, width: w, height: h } = s.env.image as unknown as { data: Uint16Array | Float32Array; width: number; height: number }; const ch = data.length / (w * h), half = data instanceof Uint16Array; const bx = w / LOW_W, by = h / 2 / LOW_H, f = THREE.DataUtils.fromHalfFloat;
  for (let y = 0; y < h / 2; y++) for (let x = 0; x < w; x++) { const o = ((LOW_H - 1 - Math.floor(y / by)) * LOW_W + Math.floor(x / bx)) * 3, i = (y * w + x) * ch; for (let c = 0; c < 3; c++) a[o + c] += (half ? f(data[i + c]) : data[i + c]) / (bx * by); } const g = GRADE[s.meta.name] ?? PLAIN, sd = s.meta.sun.dir; for (let y = 0; y < LOW_H; y++) for (let x = 0; x < LOW_W; x++) { const el = (y + 0.5) / LOW_H * Math.PI / 2, ph = ((x + 0.5) / LOW_W - 0.5) * 2 * Math.PI, dy = Math.sin(el), t0 = Math.min(1, dy / 0.55), t = t0 * t0 * (3 - 2 * t0), n = (0.5 + 0.5 * (Math.cos(ph) * Math.cos(el) * sd[0] + dy * sd[1] + Math.sin(ph) * Math.cos(el) * sd[2])) ** 4; for (let c = 0; c < 3; c++) a[(y * LOW_W + x) * 3 + c] *= s.meta.bg_scale * (g.low[c] + (g.top[c] - g.low[c]) * t) * (1 + (g.near[c] - 1) * n); }
  lows.set(s.meta.name, a); return a;
}
/** Colour of a small sky, turned by `rot`, at column x (0..64) and row y. */
export function lowAt(a: Float32Array, rot: number, x: number, y: number, out: number[]) { let u = x + rot / (2 * Math.PI) * LOW_W; u = ((u % LOW_W) + LOW_W) % LOW_W; const i = Math.floor(u), f = u - i, o = (y * LOW_W + i) * 3, p = (y * LOW_W + (i + 1) % LOW_W) * 3; for (let c = 0; c < 3; c++) out[c] = a[o + c] * (1 - f) + a[p + c] * f; return out; }
/** How far up the surroundings (trees, hills) cover the sky, and in what colour: 0 above, 1 at the horizon. Shared with the shader below. */
const cover = (y: number, tint: THREE.Color) => { const top = 0.3 + 0.35 * (1 - Math.min(1, tint.r * 0.21 + tint.g * 0.72 + tint.b * 0.07)); const t = Math.min(1, Math.max(0, y / top)); return 1 - t * t * (3 - 2 * t); };
const weights = (x: number, y: number, z: number) => { let t = Math.min(1, Math.max(0, (y - 0.15) / 0.7)); t = t * t * (3 - 2 * t); const h = Math.max(1e-9, x * x + z * z), x2 = x * x / h * (1 - t), z2 = z * z / h * (1 - t); return [t, z < 0 ? z2 : 0, x > 0 ? x2 : 0, z >= 0 ? z2 : 0, x <= 0 ? x2 : 0]; };
/** Mean radiance of zenith, four sides and ground under a sky turned by `rot`, with the horizon's tint and the ground lit by sky and sun. */
export function summarise(s: Sky, rot: number, ground: THREE.Color, tint: THREE.Color, sun: THREE.Color, sunY: number): THREE.Color[] {
  const a = lowSky(s), sums = Array.from({ length: 5 }, () => [0, 0, 0, 0]), up = [0, 0, 0], c = [0, 0, 0];
  for (let y = 0; y < LOW_H; y++) { const el = (y + 0.5) / LOW_H * Math.PI / 2, sy = Math.sin(el), cy = Math.cos(el), sa = cy * (Math.PI / 2 / LOW_H) * (2 * Math.PI / LOW_W), g = cover(sy, tint), t = [1 + (tint.r - 1) * g, 1 + (tint.g - 1) * g, 1 + (tint.b - 1) * g]; for (let x = 0; x < LOW_W; x++) { const ph = ((x + 0.5) / LOW_W - 0.5) * 2 * Math.PI; lowAt(a, rot, x, y, c); const k = weights(Math.cos(ph) * cy, sy, Math.sin(ph) * cy); for (let j = 0; j < 3; j++) { c[j] *= t[j]; up[j] += c[j] * sy * sa; } for (let q = 0; q < 5; q++) if (k[q] > 0) { const m = k[q] * sa, S = sums[q]; S[0] += c[0] * m; S[1] += c[1] * m; S[2] += c[2] * m; S[3] += m; } } }
  const out = sums.map(q => new THREE.Color(q[0] / (q[3] || 1), q[1] / (q[3] || 1), q[2] / (q[3] || 1))); const e = new THREE.Color(up[0], up[1], up[2]).add(sun.clone().multiplyScalar(0.22 + 0.78 * Math.max(0, sunY))); /* things that stand upright catch a low sun */ out.push(e.multiply(ground).multiplyScalar(1 / Math.PI)); return out;
}

// ---------------------------------------------------------------- the dome
const SKY = /* glsl */`
vec2 skyUV( vec3 d, float rot ) { float c = cos( rot ), s = sin( rot ); d = vec3( c * d.x - s * d.z, d.y, s * d.x + c * d.z ); return vec2( atan( d.z, d.x ) * 0.15915494 + 0.5, asin( clamp( d.y, - 1.0, 1.0 ) ) * 0.31830989 + 0.5 ); }
/** The smooth part, through a cubic B-spline: no steps in clear gradients. */
vec3 skyBase( sampler2D env, vec2 uv ) { vec2 n = vec2( textureSize( env, 0 ) ), x = uv * n - 0.5, i = floor( x ), t = x - i, t2 = t * t, t3 = t2 * t;
  vec2 w0 = ( 1.0 - t ) * ( 1.0 - t ) * ( 1.0 - t ) / 6.0, w1 = ( 3.0 * t3 - 6.0 * t2 + 4.0 ) / 6.0, w3 = t3 / 6.0, w2 = 1.0 - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3, a = ( i - 0.5 + w1 / g0 ) / n, b = ( i + 1.5 + w3 / g1 ) / n;
  return g0.y * ( g0.x * textureLod( env, a, 0.0 ).rgb + g1.x * textureLod( env, vec2( b.x, a.y ), 0.0 ).rgb ) + g1.y * ( g0.x * textureLod( env, vec2( a.x, b.y ), 0.0 ).rgb + g1.x * textureLod( env, b, 0.0 ).rgb ); }
vec3 skyFine( sampler2D bg, vec3 d, float rot ) { vec2 uv = skyUV( d, rot ); return textureLod( bg, vec2( uv.x, max( uv.y * 2.0 - 1.0, 0.0006 ) ), 0.0 ).rgb; }
/** G: colours at the horizon, overhead, towards the sun. */
vec3 skyGrade( mat3 G, vec3 d, vec3 sun ) { return mix( G[ 0 ], G[ 1 ], smoothstep( 0.0, 0.55, d.y ) ) * mix( vec3( 1.0 ), G[ 2 ], pow( clamp( 0.5 + 0.5 * dot( d, sun ), 0.0, 1.0 ), 4.0 ) ); }
/** p: turn, range of the fine part, scale, 1 = the clouds drift. sun: where this sky's own sun stands in the world. */
vec3 skyAt( sampler2D env, sampler2D bg, vec4 p, mat3 G, vec3 d, vec3 sun, float time ) {
  d.y = max( d.y, 0.0 ); vec3 c = skyBase( env, skyUV( d, p.x ) ), f;
  if ( p.w > 0.5 ) { // clouds move along a plane overhead; two copies half a period apart take turns, so that nothing ever jumps
    const float T = 48.0; vec2 wind = vec2( 0.0013, 0.0006 ) * T * ( 1.0 - smoothstep( 0.93, 0.995, dot( d, sun ) ) ); float h = d.y + 0.07, a = fract( time / T ), b = fract( time / T + 0.5 ), w = 1.0 - abs( 2.0 * a - 1.0 ); vec2 q = d.xz / h;
    f = mix( skyFine( bg, normalize( vec3( ( q + wind * ( b - 0.5 ) ) * h, d.y ).xzy ), p.x ), skyFine( bg, normalize( vec3( ( q + wind * ( a - 0.5 ) ) * h, d.y ).xzy ), p.x ), w );
  } else f = skyFine( bg, d, p.x );
  return c * exp2( ( f * 255.0 - 128.0 ) * ( p.y / 127.0 ) ) * p.z * skyGrade( G, d, sun ); }
`;
type U = Record<string, { value: any }>;
const slot = () => ({ env: null as THREE.Texture | null, bg: null as THREE.Texture | null, p: new THREE.Vector4(0, 1, 1, 1), g: new THREE.Matrix3(), sun: new THREE.Vector3(0, 1, 0) });
export class Dome extends THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  a = slot(); b = slot(); u: U;
  constructor() {
    const a = slot(), b = slot(); const u: U = { envA: { value: null }, bgA: { value: null }, envB: { value: null }, bgB: { value: null }, pA: { value: a.p }, pB: { value: b.p }, gA: { value: a.g }, gB: { value: b.g }, sA: { value: a.sun }, sB: { value: b.sun }, k: { value: 1 }, time: { value: 0 }, disc: { value: new THREE.Color(0, 0, 0) }, discDir: { value: new THREE.Vector3(0, 1, 0) }, lift: { value: new THREE.Vector2(1, 1) }, level: { value: 1 }, ...hazeUniforms };
    super(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({ name: 'sky', uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 ); gl_Position = vec4( p.xy, p.w * 0.9999999, p.w ); }',
      fragmentShader: /* glsl */`varying vec3 vDir; uniform sampler2D envA, bgA, envB, bgB; uniform vec4 pA, pB; uniform mat3 gA, gB; uniform vec3 sA, sB, disc, discDir; uniform vec2 lift; uniform float k, time, level; ${HAZE_PARS} ${SKY}
        void main() { vec3 d = normalize( vDir ), c = vec3( 0.0 ); if ( k < 1.0 ) c += ( 1.0 - k ) * lift.x * skyAt( envA, bgA, pA, gA, d, sA, time ); if ( k > 0.0 ) c += k * lift.y * skyAt( envB, bgB, pB, gB, d, sB, time );
          c *= level; float s = dot( d, discDir ), w = max( fwidth( s ), 1e-7 ); c += disc * smoothstep( 0.999989 - w, 0.999989 + w, s ) * step( 0.0, d.y ) + disc * 0.03 * exp( - sqrt( max( 2.0 - 2.0 * s, 0.0 ) ) / 0.007 ); float m = mistThrough( d, 3e4, cameraPosition ); gl_FragColor = vec4( c * m + mistColour( d, hazeSky( d ) ) * ( 1.0 - m ), 1.0 ); }` }));
    this.a = a; this.b = b; this.u = u; this.frustumCulled = false; this.renderOrder = 50; this.name = 'sky'; this.castShadow = this.receiveShadow = false; this.raycast = () => {};
  }
  put(which: 'a' | 'b', s: Sky) { const t = this[which], K = which.toUpperCase(); t.env = s.env; t.bg = s.bg; gradeOf(s, t.g); t.p.y = s.meta.bg_range; t.p.z = s.meta.bg_scale; t.p.w = /night/.test(s.meta.name) ? 0 : 1; this.u.lift.value[which === 'a' ? 'x' : 'y'] = /noon/.test(s.meta.name) ? 1.35 : /clear_(morning|golden)/.test(s.meta.name) ? 1.2 : 1; /* a sky at noon is remembered brighter than it measures next to sunlit ground */ this.u['env' + K].value = s.env; this.u['bg' + K].value = s.bg; }
}

// ---------------------------------------------------------------- the environment map
/** Builds environment maps from skies and blends two of them cheaply, face by face and level by level. */
export class EnvMaker {
  private pm: THREE.PMREMGenerator; private flat = new THREE.WebGLRenderTarget(1024, 512, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping }); private q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private sc = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private dress = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { env: { value: null }, bg: { value: null }, p: { value: new THREE.Vector4() }, G: { value: new THREE.Matrix3() }, sun: { value: new THREE.Vector3() }, tint: { value: new THREE.Color() }, ground: { value: new THREE.Color() } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: /* glsl */`varying vec2 vUv; uniform sampler2D env, bg; uniform vec4 p; uniform mat3 G; uniform vec3 sun, tint, ground; ${SKY}
      void main() { float ph = ( vUv.x - 0.5 ) * 6.2831853, th = ( vUv.y - 0.5 ) * 3.14159265; vec3 d = vec3( cos( th ) * cos( ph ), sin( th ), cos( th ) * sin( ph ) ); vec3 u = vec3( d.x, abs( d.y ), d.z ); vec3 c = skyAt( env, bg, vec4( p.xyz, 0.0 ), G, u, sun, 0.0 ), s = skyBase( env, skyUV( u, p.x ) ) * p.z * skyGrade( G, u, sun ); c = mix( c, min( c, s * 1.15 ), smoothstep( 0.985, 0.998, dot( d, sun ) ) ); // the sun itself is a light, not part of the map
        float top = 0.3 + 0.35 * ( 1.0 - min( 1.0, dot( tint, vec3( 0.21, 0.72, 0.07 ) ) ) ); c *= mix( vec3( 1.0 ), tint, 1.0 - smoothstep( 0.0, top, u.y ) ); gl_FragColor = vec4( mix( ground, c, smoothstep( - 0.02, 0.02, d.y ) ), 1.0 ); }` });
  private mix = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: null }, b: { value: null }, k: { value: 0 }, level: { value: 1 }, face: { value: 0 }, lod: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: /* glsl */`varying vec2 vUv; uniform samplerCube a, b; uniform float k, level, lod; uniform int face; void main() { float s = vUv.x, t = vUv.y; vec3 d = face == 0 ? vec3( 1.0, - t, - s ) : face == 1 ? vec3( - 1.0, - t, s ) : face == 2 ? vec3( s, 1.0, t ) : face == 3 ? vec3( s, - 1.0, - t ) : face == 4 ? vec3( s, - t, 1.0 ) : vec3( - s, - t, - 1.0 ); gl_FragColor = level * mix( textureLod( a, d, lod ), textureLod( b, d, lod ), k ); }` });
  constructor(private r: THREE.WebGLRenderer) { this.pm = new THREE.PMREMGenerator(r); this.flat.texture.mapping = THREE.EquirectangularReflectionMapping; this.q.frustumCulled = false; this.sc.add(this.q); }
  private draw(m: THREE.Material) { this.q.material = m; this.r.render(this.sc, this.cam); }
  /** A sky turned by `rot` as an environment map, with the ground's light in its lower half. */
  make(s: Sky, rot: number, sun: THREE.Vector3, tint: THREE.Color, ground: THREE.Color, into: THREE.WebGLCubeRenderTarget | null): THREE.WebGLCubeRenderTarget {
    const u = this.dress.uniforms; u.env.value = s.env; u.bg.value = s.bg; u.p.value.set(rot, s.meta.bg_range, s.meta.bg_scale, 0); gradeOf(s, u.G.value); u.sun.value.copy(sun); u.tint.value.copy(tint); u.ground.value.copy(ground); const old = this.r.getRenderTarget(); this.r.setRenderTarget(this.flat); this.draw(this.dress); this.r.setRenderTarget(old);
    return this.pm.fromEquirectangular(this.flat.texture, into as any) as unknown as THREE.WebGLCubeRenderTarget;
  }
  /** into = (a * (1 - k) + b * k) * level */
  blend(a: THREE.Texture, b: THREE.Texture, k: number, into: THREE.WebGLCubeRenderTarget, level = 1) {
    const u = this.mix.uniforms, r = this.r, old = r.getRenderTarget(), n = into.texture.mipmaps.length; u.a.value = a; u.b.value = b; u.k.value = k; u.level.value = level; for (let l = 0; l < n; l++) { const s = into.width >> l; into.viewport.set(0, 0, s, s); u.lod.value = l; for (let f = 0; f < 6; f++) { u.face.value = f; r.setRenderTarget(into, f, l); this.draw(this.mix); } } into.viewport.set(0, 0, into.width, into.height); r.setRenderTarget(old);
  }
}
