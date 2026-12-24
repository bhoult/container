// Last step of the picture: takes the finished image at the internal size and draws it on the canvas at the screen's size, keeping edges sharp.
// The upscale follows the edges of the image (after AMD's FidelityFX Super Resolution 1, MIT licence); at full size only the light sharpening is left.
// Input: linear display colour (0..1), or its square roots with `rooted`. Output: sRGB. Film grain is added here, at the screen's own pixel size.
import * as THREE from 'three';
import { Pass } from 'postprocessing';

const frag = /* glsl */`
uniform sampler2D tIn; uniform vec2 inSize, outSize; uniform float sharp, grain, time;
ivec2 hi;
#ifdef ROOTED
vec3 T(ivec2 p){ return texelFetch(tIn, clamp(p, ivec2(0), hi), 0).rgb; }
#else
vec3 T(ivec2 p){ return sqrt(clamp(texelFetch(tIn, clamp(p, ivec2(0), hi), 0).rgb, 0., 1.)); }
#endif
float L(vec3 c){ return c.g + .5 * (c.r + c.b); }
void corner(inout vec2 dir, inout float len, float w, float a, float b, float c, float d, float e){
  vec2 m = max(max(abs(vec2(d - c, e - c)), abs(vec2(c - b, c - a))), 1e-5), s = vec2(d - b, e - a); dir += s * w; vec2 l = clamp(abs(s) / m, 0., 1.); len += dot(l * l, vec2(w));
}
void tap(inout vec4 acc, vec2 o, vec2 dir, vec2 len, float lob, float clp, vec3 c){
  vec2 v = vec2(dot(o, dir), dot(o, vec2(-dir.y, dir.x))) * len; float d2 = min(dot(v, v), clp); float b = .4 * d2 - 1., a = lob * d2 - 1.; b *= b; a *= a; b = 1.5625 * b - .5625; acc += vec4(c, 1.) * (a * b);
}
vec3 enlarge(vec2 at){
  vec2 p = at * inSize / outSize - .5, fl = floor(p); p -= fl; ivec2 q = ivec2(fl);
  vec3 b = T(q + ivec2(0, -1)), c = T(q + ivec2(1, -1)), e = T(q + ivec2(-1, 0)), f = T(q), g = T(q + ivec2(1, 0)), h = T(q + ivec2(2, 0)), i = T(q + ivec2(-1, 1)), j = T(q + ivec2(0, 1)), k = T(q + ivec2(1, 1)), l = T(q + ivec2(2, 1)), n = T(q + ivec2(0, 2)), o = T(q + ivec2(1, 2));
  float bL = L(b), cL = L(c), eL = L(e), fL = L(f), gL = L(g), hL = L(h), iL = L(i), jL = L(j), kL = L(k), lL = L(l), nL = L(n), oL = L(o);
  vec2 dir = vec2(0.); float len = 0.;
  corner(dir, len, (1. - p.x) * (1. - p.y), bL, eL, fL, gL, jL); corner(dir, len, p.x * (1. - p.y), cL, fL, gL, hL, kL); corner(dir, len, (1. - p.x) * p.y, fL, iL, jL, kL, nL); corner(dir, len, p.x * p.y, gL, jL, kL, lL, oL);
  float r = dot(dir, dir); dir = r < 3e-5 ? vec2(1., 0.) : dir * inversesqrt(r); len *= .5; len *= len; float st = 1. / max(abs(dir.x), abs(dir.y)); vec2 l2 = vec2(1. + (st - 1.) * len, 1. - .5 * len); float lob = .5 - .29 * len, clp = 1. / lob; vec4 A = vec4(0.);
  tap(A, vec2(0., -1.) - p, dir, l2, lob, clp, b); tap(A, vec2(1., -1.) - p, dir, l2, lob, clp, c); tap(A, vec2(-1., 1.) - p, dir, l2, lob, clp, i); tap(A, vec2(0., 1.) - p, dir, l2, lob, clp, j); tap(A, -p, dir, l2, lob, clp, f); tap(A, vec2(-1., 0.) - p, dir, l2, lob, clp, e);
  tap(A, vec2(1., 1.) - p, dir, l2, lob, clp, k); tap(A, vec2(2., 1.) - p, dir, l2, lob, clp, l); tap(A, vec2(2., 0.) - p, dir, l2, lob, clp, h); tap(A, vec2(1., 0.) - p, dir, l2, lob, clp, g); tap(A, vec2(1., 2.) - p, dir, l2, lob, clp, o); tap(A, vec2(0., 2.) - p, dir, l2, lob, clp, n);
  vec3 mn = min(min(f, g), min(j, k)), mx = max(max(f, g), max(j, k)), x = A.rgb / A.a; vec3 soft = (b + c + e + h + i + l + n + o) * .0625 + (f + g + j + k) * .125; // a wider mean to push away from
  return clamp(x + (x - soft) * sharp, mn, mx);
}
vec3 crisp(ivec2 q){ vec3 e = T(q), b = T(q + ivec2(0, -1)), d = T(q + ivec2(-1, 0)), f = T(q + ivec2(1, 0)), h = T(q + ivec2(0, 1)); vec3 mn = min(min(b, d), min(f, h)), mx = max(max(b, d), max(f, h));
  vec3 lo = mn / max(4. * mx, 1e-4), up = (1. - mx) / min(4. * mn - 4., -1e-4); vec3 l3 = max(-lo, up); float lobe = max(-.1875, min(max(l3.r, max(l3.g, l3.b)), 0.)) * sharp * .55; return (lobe * (b + d + f + h) + e) / (4. * lobe + 1.); }
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){
  hi = ivec2(inSize) - 1; vec3 c = inSize == outSize ? crisp(ivec2(gl_FragCoord.xy)) : enlarge(gl_FragCoord.xy); c *= c; // back to linear
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, c)); float g = hash(gl_FragCoord.xy + fract(time) * 517.) + hash(gl_FragCoord.yx * 1.31 + fract(time * 1.7) * 311.) - 1.;
  gl_FragColor = vec4(c + g * (grain * (1. - .6 * c) + 1. / 510.), 1.); // the grain also dithers the 8-bit steps of a clear sky
}`;

export class UpscalePass extends Pass {
  /** 0 to 1. */ sharp = 0.5; /** strength of the film grain, about 0.006 */ grain = 0;
  /** The input holds square roots of the colour (fits 10 bits, and saves taking 12 roots per pixel). */
  get rooted() { return 'ROOTED' in (this.fullscreenMaterial as THREE.ShaderMaterial).defines; } set rooted(v: boolean) { const m = this.fullscreenMaterial as THREE.ShaderMaterial; if (v === this.rooted) return; if (v) m.defines.ROOTED = ''; else delete m.defines.ROOTED; m.needsUpdate = true; }
  constructor() {
    super('Upscale'); this.needsSwap = false;
    this.fullscreenMaterial = new THREE.ShaderMaterial({ name: 'Upscale', defines: {}, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tIn: { value: null }, inSize: { value: new THREE.Vector2() }, outSize: { value: new THREE.Vector2() }, sharp: { value: 0.5 }, grain: { value: 0 }, time: { value: 0 } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: frag });
  }
  override render(r: THREE.WebGLRenderer, input: THREE.WebGLRenderTarget | null, output: THREE.WebGLRenderTarget | null, dt = 0.016) {
    const u = (this.fullscreenMaterial as THREE.ShaderMaterial).uniforms; u.tIn.value = input!.texture; u.inSize.value.set(input!.width, input!.height); const canvas = this.renderToScreen || !output; canvas ? r.getDrawingBufferSize(u.outSize.value) : u.outSize.value.set(output!.width, output!.height); u.sharp.value = this.sharp; u.grain.value = this.grain; u.time.value = (u.time.value + dt) % 97;
    r.setRenderTarget(canvas ? null : output); r.render(this.scene, this.camera);
  }
}
