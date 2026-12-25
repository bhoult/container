// Photographic skies made by tools/make-sky.py: public/assets/sky/<name>/{env.hdr, bg.webp, meta.json}.
//   env.hdr  512 x 256 radiance without the sun disc: image-based lighting, and the smooth part of the visible sky
//   bg.webp  6144 x 1536, upper half of the sky only: log2 of (picture / smooth part), 8 bits, mid grey = no difference. Clear gradients come from the
//            floating-point env.hdr through a cubic B-spline, so they do not band; clouds, stars, the horizon and the sun disc come from here.
// All skies share one scale: noon sky irradiance 1.0, sun illuminance 4.5, the unit of THREE.DirectionalLight.intensity (no division by pi anywhere).
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { asset } from '../engine-assets';

export interface SkyMeta {
  name: string; sun: { dir: [number, number, number]; elevation_deg: number; azimuth_deg: number; color: [number, number, number]; lux_rel: number };
  sky_sh: [number, number, number][]; irr: Record<'up' | 'north' | 'east' | 'south' | 'west' | 'down', [number, number, number]>; horizon: [number, number, number]; exposure_hint: number; bg_scale: number; bg_range: number;
}
export interface Sky { meta: SkyMeta; env: THREE.DataTexture; bg: THREE.Texture; uniforms: ReturnType<typeof uniformsOf> }
const uniformsOf = (env: THREE.Texture, bg: THREE.Texture, m: SkyMeta) => ({ skyEnv: { value: env }, skyBg: { value: bg }, skyRange: { value: m.bg_range }, skyScale: { value: m.bg_scale }, skyRot: { value: 0 } });

/** GLSL for any shader that needs the sky: `vec3 skyColor(vec3 dir)` radiance in direction dir (world), `vec3 skySmooth(vec3 dir)` the same without clouds and sun. */
export const SKY_GLSL = /* glsl */`
uniform sampler2D skyEnv, skyBg; uniform float skyRange, skyScale, skyRot;
vec2 skyUV(vec3 d) { float c = cos(skyRot), s = sin(skyRot); d = normalize(vec3(c * d.x - s * d.z, d.y, s * d.x + c * d.z)); return vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5); }
vec3 skyBase(vec2 uv) { vec2 n = vec2(512.0, 256.0), x = uv * n - 0.5, i = floor(x), t = x - i, t2 = t * t, t3 = t2 * t;
  vec2 w0 = (1.0 - t) * (1.0 - t) * (1.0 - t) / 6.0, w1 = (3.0 * t3 - 6.0 * t2 + 4.0) / 6.0, w3 = t3 / 6.0, w2 = 1.0 - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3, a = (i - 0.5 + w1 / g0) / n, b = (i + 1.5 + w3 / g1) / n;
  return g0.y * (g0.x * textureLod(skyEnv, a, 0.0).rgb + g1.x * textureLod(skyEnv, vec2(b.x, a.y), 0.0).rgb) + g1.y * (g0.x * textureLod(skyEnv, vec2(a.x, b.y), 0.0).rgb + g1.x * textureLod(skyEnv, b, 0.0).rgb); }
vec3 skySmooth(vec3 dir) { return skyBase(skyUV(dir)) * skyScale; }
vec3 skyColor(vec3 dir) { vec2 uv = skyUV(dir); vec3 c = skyBase(uv); if (uv.y > 0.5) c *= exp2((textureLod(skyBg, vec2(uv.x, uv.y * 2.0 - 1.0), 0.0).rgb * 255.0 - 128.0) * (skyRange / 127.0)); return c * skyScale; }
`;
const cache = new Map<string, Promise<Sky>>();
export function loadSky(name: string): Promise<Sky> {
  let p = cache.get(name); if (p) return p;
  p = (async () => {
    const at = (f: string) => asset(`sky/${name}/${f}`); const bl = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const [meta, env, bmp] = await Promise.all([fetch(at('meta.json')).then(r => r.json() as Promise<SkyMeta>), new HDRLoader().loadAsync(at('env.hdr')), bl.loadAsync(at('bg.webp'))]);
    env.mapping = THREE.EquirectangularReflectionMapping; env.wrapS = THREE.RepeatWrapping; env.minFilter = env.magFilter = THREE.LinearFilter; env.generateMipmaps = false; env.needsUpdate = true;
    const bg = new THREE.Texture(bmp as unknown as HTMLImageElement); bg.flipY = false; bg.colorSpace = THREE.NoColorSpace; bg.wrapS = THREE.RepeatWrapping; bg.minFilter = bg.magFilter = THREE.LinearFilter; bg.generateMipmaps = false; bg.needsUpdate = true;
    return { meta, env, bg, uniforms: uniformsOf(env, bg, meta) };
  })(); cache.set(name, p); return p;
}
/** Direction towards the sun after turning the sky by rot radians about Y (same sense as scene.environmentRotation.y = rot and uniforms.skyRot = rot). */
export const sunDir = (m: SkyMeta, rot = 0) => new THREE.Vector3(...m.sun.dir).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
/** A background mesh drawn behind everything (depth = far). Add to the scene; shares sky.uniforms. */
export function skyMesh(sky: Sky): THREE.Mesh {
  const m = new THREE.ShaderMaterial({ name: 'sky', uniforms: sky.uniforms as any, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, dithering: true,
    vertexShader: 'varying vec3 vDir; void main() { vDir = mat3(modelMatrix) * position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(vDir, 1.0); gl_Position = vec4(p.xy, p.w * 0.999999, p.w); }',
    fragmentShader: `#include <common>\n#include <dithering_pars_fragment>\nvarying vec3 vDir;\n${SKY_GLSL}\nvoid main() { gl_FragColor = vec4(skyColor(vDir), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <dithering_fragment>\n}` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), m); o.frustumCulled = false; o.renderOrder = -1; o.name = 'sky'; return o;
}
