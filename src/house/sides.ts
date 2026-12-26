// The home from its four sides as line drawings, the way an architect shows them: no perspective, to scale, without furniture and land. Drawn from the real geometry on the graphics card.
import * as THREE from 'three';
import type { Home } from './home';

export interface Side { name: string; /** picture, and its size in metres */ url: string; w: number; h: number; /** x or z of the design in the middle of the picture; `h` begins EDGE below the ground */ mid: number }
const BUILT = new Set(['container', 'stairs', 'foundation', 'structure', 'service']), VIEWS: [string, number, number][] = [['South', 0, 1], ['East', 1, 0], ['North', 0, -1], ['West', -1, 0]];
export const EDGE = 0.35; const SHARP = 150, LARGEST = 6000; // margin in metres; pixels per metre of the finished picture (300 dpi at 1:80); width of the big one it is made from

/** First pass: where every point faces, what it is and how far away it lies. */
const look = (kind: number) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying vec3 vN; varying float vD; void main() { vec4 p = vec4(position, 1.); vec3 n = normal;\n#ifdef USE_INSTANCING\np = instanceMatrix * p; n = mat3(instanceMatrix) * n;\n#endif\np = modelViewMatrix * p; vN = normalMatrix * n; vD = -p.z; gl_Position = projectionMatrix * p; }', fragmentShader: `varying vec3 vN; varying float vD; void main() { vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; gl_FragColor = vec4(n.xy, ${kind.toFixed(1)}, vD); }` });
/** Second pass: a line wherever the surface breaks, strong at the outline and between things far apart, thin on folds; glass and sides in shade get a tone. */
const draw = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, one: { value: 1 }, ground: { value: 0 } }, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: /* glsl */`
varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float one, ground;
vec3 full(vec4 a) { return vec3(a.xy, sqrt(max(0., 1. - dot(a.xy, a.xy)))); }
float line(vec4 c, vec2 d) { vec4 a = texture2D(t, v + d * px), b = texture2D(t, v - d * px); if (a.z < -.5 && b.z < -.5) return 0.; float far = max(a.w, b.w) - min(a.w, b.w); if (a.z < -.5 || b.z < -.5) return 1.; float bend = abs(a.w + b.w - 2. * c.w); float turn = 1. - dot(full(a), full(b)); return max(max(smoothstep(.25, .6, far * step(.02, bend)), .62 * smoothstep(.012, .05, bend)), max(.42 * smoothstep(.06, .3, turn), a.z != b.z ? .6 : 0.)); }
void main() {
  vec3 ink = vec3(.07, .19, .17), paper = vec3(1.); float y = v.y / px.y; if (y < ground - one * 2.5) { gl_FragColor = vec4(paper, 1.); return; } if (y < ground) { gl_FragColor = vec4(ink, 1.); return; }
  vec4 c = texture2D(t, v); float e = 0.; for (int i = 0; i < 4; i++) { float a = float(i) * .7853982; vec2 d = vec2(cos(a), sin(a)); e = max(e, line(c, d * one * .5)); } float o = 0.; for (int i = 0; i < 8; i++) { float a = float(i) * .7853982; o = max(o, step(texture2D(t, v + vec2(cos(a), sin(a)) * one * 1.2 * px).z, -.5)); }
  vec3 col = paper; if (c.z > -.5) { vec3 n = full(c); float l = dot(n, normalize(vec3(-.45, .7, .55))); col = mix(vec3(.80, .84, .83), vec3(.975, .98, .978), smoothstep(-.1, .75, l)); if (c.z > .5) col = mix(vec3(.70, .78, .80), vec3(.80, .87, .88), smoothstep(.2, .8, fract((v.x / px.x + y) / one / 90.))); e = max(e, o); }
  gl_FragColor = vec4(mix(col, ink, e), 1.); }` });

export async function fourSides(r: THREE.WebGLRenderer, home: Home, models: Record<string, { category?: string }>, here = () => true): Promise<Side[]> {
  const solid = look(0), glass = look(1), scene = new THREE.Scene(), box = new THREE.Box3(), b = new THREE.Box3(); scene.matrixWorldAutoUpdate = false; home.group.updateMatrixWorld(true);
  const walk = (o: THREE.Object3D, item: { m: string } | null) => {
    if (!o.visible || o.userData.wire === false) return; item = o.userData.item ?? item; if (item && !BUILT.has(models[item.m]?.category ?? '') && item.m !== 'tree_star' /* it is the top of that home */) return;
    const m = o as THREE.InstancedMesh; if (m.isMesh && m.geometry.attributes.position && m.geometry.attributes.normal) { const mt = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.Material, name = mt.name.replace(/^lib_/, ''); if (!/^(flames|sparks|smoke|fire|water|shadow)/.test(name) && !/^(veil|flames)/.test(m.name)) { const see = /^glass/.test(name) || mt.transparent, k = m.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, see ? glass : solid, 0) : new THREE.Mesh(m.geometry, see ? glass : solid); if (m.isInstancedMesh) { (k as THREE.InstancedMesh).instanceMatrix = m.instanceMatrix; (k as THREE.InstancedMesh).count = m.count; } k.matrixAutoUpdate = k.matrixWorldAutoUpdate = false; k.matrixWorld.copy(m.matrixWorld); k.frustumCulled = false; scene.add(k); if (!m.isInstancedMesh) { m.geometry.boundingBox ?? m.geometry.computeBoundingBox(); box.union(b.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld)); } } }
    for (const c of o.children) walk(c, item);
  }; walk(home.group, null);
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), out: Side[] = [], quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), draw); quad.frustumCulled = false; const largest = Math.min(LARGEST, r.capabilities.maxTextureSize);
  try {
  for (const [name, dx, dz] of VIEWS) {
    const w = (dx ? s.z : s.x) + 2 * EDGE, low = -EDGE, h = box.max.y + 2 * EDGE, deep = (dx ? s.x : s.z) + 2, k = Math.min(2, largest / (w * SHARP)), W = Math.round(w * SHARP * k), H = Math.round(h * SHARP * k); const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h + low, low, 0, deep); cam.position.set(c.x + dx * deep / 2, 0, c.z + dz * deep / 2); cam.lookAt(c.x, 0, c.z); cam.updateMatrixWorld(true);
    const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, a = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, ...near }), z = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
    /* the program draws its own pictures in the pauses between the sides, so its settings are put back after each */ const was = r.getRenderTarget(), auto = r.autoClear, colour = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(), px = new Uint8ClampedArray(W * H * 4);
    try { r.autoClear = true; r.setClearColor(new THREE.Color(0, 0, -1), 0); (r as any).setRenderTarget(a); r.getContext().clearColor(0, 0, -1, 0); r.clear(); r.autoClear = false; r.render(scene, cam); draw.uniforms.t.value = a.texture; draw.uniforms.px.value.set(1 / W, 1 / H); draw.uniforms.one.value = k * 1.4; draw.uniforms.ground.value = -low * SHARP * k; r.setRenderTarget(z); r.render(quad, cam); r.readRenderTargetPixels(z, 0, 0, W, H, px); } finally { r.setRenderTarget(was); r.autoClear = auto; r.setClearColor(colour, alpha); a.dispose(); z.dispose(); }
    const big = document.createElement('canvas'); big.width = W; big.height = H; big.getContext('2d')!.putImageData(new ImageData(px, W, H), 0, 0); const small = document.createElement('canvas'); small.width = Math.round(w * SHARP); small.height = Math.round(h * SHARP); const g = small.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.translate(0, small.height); g.scale(1, -1); g.drawImage(big, 0, 0, small.width, small.height);
    out.push({ name, url: small.toDataURL('image/png'), w, h, mid: dx ? c.z : c.x }); await new Promise(f => setTimeout(f)); if (!here()) return [];
  }
  } finally { solid.dispose(); glass.dispose(); quad.geometry.dispose(); draw.uniforms.t.value = null; } return out;
}
