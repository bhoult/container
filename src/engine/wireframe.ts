// The wireframe: every edge of the real geometry as a line of constant width, like a drawing on dark blueprint paper.
//   1. A worker (wire-worker.ts) finds the edges ahead of time, room by room, and packs them into textures. Lines need no vertex data: the shader looks its edge up by gl_VertexID.
//   2. "fill" pass: the surfaces themselves, almost as dark as the paper, for depth. 3. "lines" pass: one thin rectangle per edge, brightest colour wins (blend MAX), so dense places
//      never pile up into a white blob. Lines behind a surface are dimmed. Outlines and sharp folds are bright, the triangulation is faint, and lines closer together than a few
//      pixels fade. 4. The sheet is laid over the canvas; while switching, a front runs from the viewer outwards and the photo turns into lines behind it.
import * as THREE from 'three';
import type { Ctx, WireLike } from '../state';
import type { Post } from './post';
import { asset } from '../engine-assets';
import { SLOTS, type Finishes } from '../house/finishes';
import { holdQuality } from './quality';
import { veg, VEG_WIND, type VegTag } from '../world/veg-material';
import type { BakeOut, GeoJob, Placed } from './wire-worker';

const KIND = { structure: 0, opening: 1, furniture: 2, plant: 3, land: 4, water: 5, lamp: 6, rock: 7 };
const INK = ['#d3e8ff', '#ffc877', '#ff9d86', '#7fdca4', '#5b93c8', '#45c8ea', '#ffe9a8', '#8fa9c4']; // line colour by kind of thing
const TINT = ['#22405f', '#4a4030', '#4a3140', '#1d4437', '#10243a', '#0d3a50', '#5c5230', '#223346']; // the same for surfaces, added faintly to the paper
/** Things whose colour people can change (house/finishes.ts) have places of their own after those of the kinds: a chosen colour lies on them as a thin wash. */
const SLOT = new Map(SLOTS.map((s, i) => [s.id as string, TINT.length + i])), TINTS = TINT.length + SLOTS.length, INDOORS = new Set(['fronts', 'top', 'linen', 'accent']);
const BUILT = new Set(['container', 'stairs', 'foundation', 'structure', 'service', 'path']); // models that are part of the building
const SECONDS = 0.85;

const vertex = /* glsl */`
precision highp usampler2D;
uniform highp usampler2D tE; uniform vec3 uLo, uSz, uCam; uniform vec2 uRes; uniform float uPx, uNear; uniform vec3 uInk[8]; uniform int uKind; uniform vec4 uBand; uniform float uLeafy;
varying float vS, vA, vH; flat varying vec2 vQ; varying vec3 vC; flat varying float vHid;
#ifdef VEG
uniform float uTime; uniform vec3 uWind, uVegCam;
${VEG_WIND.replace('uniform float uTime; uniform vec3 uWind;', '')}
#endif
float dec(uint v){ return v == 0u ? 0. : exp2(float(v) / 14. - 12.); }
vec3 oct(uint v){ vec2 e = vec2(float(v & 255u), float(v >> 8)) / 255. * 2. - 1.; vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x < 0. ? -1. : 1., n.y < 0. ? -1. : 1.); return normalize(n); }
mat4 VP;
float gap(vec3 p, vec3 v, vec2 sp, vec2 q){ vec4 c = VP * vec4(p + v, 1.); return c.w < uNear ? 500. : abs(dot(c.xy / c.w * .5 * uRes - sp, q)); } // pixels to the next line on that side
void main(){
  gl_Position = vec4(3., 3., 3., 1.); vS = vA = vH = 0.; vQ = vec2(0.); vC = vec3(0.); vHid = 0.;
  int e = gl_VertexID / 6, c = gl_VertexID - e * 6; ivec2 t = ivec2((e & 1023) * 3, e >> 10); uvec4 A = texelFetch(tE, t, 0), B = texelFetch(tE, t + ivec2(1, 0), 0), C = texelFetch(tE, t + ivec2(2, 0), 0);
  mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
    M = M * instanceMatrix;
  #endif
  float sc = length(M[1].xyz); VP = projectionMatrix * viewMatrix; vec3 a = (M * vec4(vec3(A.xyz) / 65535. * uSz + uLo, 1.)).xyz, b = (M * vec4(vec3(B.xyz) / 65535. * uSz + uLo, 1.)).xyz; float fade = 1.;
  #ifdef VEG
    vec3 O = M[3].xyz; a += vegWind(O, a, a.y - O.y, float(C.z & 255u) / 255., float(C.z >> 8) / 255.); b += vegWind(O, b, b.y - O.y, float(C.w & 255u) / 255., float(C.w >> 8) / 255.);
    float vd = distance(O, uVegCam); if (uBand.y > uBand.x) fade *= smoothstep(uBand.x, uBand.y, vd); if (uBand.w > uBand.z) fade *= 1. - smoothstep(uBand.z, uBand.w, vd); if (fade < .01) return;
  #endif
  vec4 ca = VP * vec4(a, 1.), cb = VP * vec4(b, 1.); float n = uNear * 1.02; if (ca.w < n && cb.w < n) return;
  if (ca.w < n) { float k = (n - ca.w) / (cb.w - ca.w); ca = mix(ca, cb, k); a = mix(a, b, k); } else if (cb.w < n) { float k = (n - cb.w) / (ca.w - cb.w); cb = mix(cb, ca, k); b = mix(b, a, k); }
  vec2 sa = ca.xy / ca.w * .5 * uRes, sb = cb.xy / cb.w * .5 * uRes, d = sb - sa; float L = length(d); d = L > 1e-3 ? d / L : vec2(1., 0.); vec2 q = vec2(-d.y, d.x);
  if (max(sa.x, sb.x) < -.5 * uRes.x - 4. || min(sa.x, sb.x) > .5 * uRes.x + 4. || max(sa.y, sb.y) < -.5 * uRes.y - 4. || min(sa.y, sb.y) > .5 * uRes.y + 4.) return;
  bool end = c == 2 || c == 3 || c == 5; float side = c == 1 || c == 4 || c == 5 ? 1. : -1.; vec3 p = end ? b : a; vec4 cp = end ? cb : ca; vec2 sp = end ? sb : sa; vec3 eye = uCam - p; float dist = length(eye);
  mat3 R = mat3(M) / sc; vec3 n1 = R * oct(A.w), n2 = R * oct(B.w), ab = normalize(b - a + 1e-7); uint fo = C.y & 255u; bool open = fo == 255u; float fold = open ? 1. : min(1., float(fo) / 200.);
  float g = 0.; float h1 = dec(C.x & 255u) * sc, h2 = dec(C.x >> 8) * sc; if (h1 > 0.) g = gap(p, cross(n1, ab) * h1, sp, q); if (h2 > 0.) g = max(g, gap(p, cross(n2, ab) * h2, sp, q)); g /= uPx;
  float s1 = dot(n1, eye), s2 = dot(n2, eye); bool outline = !open && s1 * s2 < 0.; float piece = dec(C.y >> 8) * sc / dist * uRes.y * projectionMatrix[1][1] * .5 / uPx; // radius of the loose piece in pixels
  int kind = uKind < 0 ? int(C.z) : uKind; bool grows = kind == ${KIND.plant}, land = kind == ${KIND.land} || kind == ${KIND.water};
  float mesh = mix(.24, .46, fold) * smoothstep(2.5, 14., g), sharp = (open || fold >= 1.) ? .92 * smoothstep(.8, 5., g) : 0., al = max(mesh, sharp); if (outline) al = max(al, .85);
  al *= smoothstep(.8, 7., piece); if (grows) al = (uLeafy > 0. ? .5 : outline ? .8 : .45) * smoothstep(.7, 7., g) * mix(1., .42, smoothstep(8., 55., dist)); if (land) al = mix(.62, .4, fold) * smoothstep(1.5, 13., g);
  al *= fade * mix(1., .4, smoothstep(25., 260., dist)); if (al < .012) return;
  float w = (sharp > .3 || outline ? mix(1.05, 1.5, smoothstep(40., 4., dist)) : .95) * uPx; float hw = w * .5, ext = hw + 1.;
  vec2 s = sp + q * side * ext + d * (end ? .4 : -.4) * w; gl_Position = vec4(s / (.5 * uRes), cp.z / cp.w, 1.); // already divided: everything is then linear on the screen
  vS = side * ext; vH = hw; vQ = q; vA = al; vC = uInk[kind]; vHid = kind == ${KIND.structure} || kind == ${KIND.opening} ? .2 : kind == ${KIND.furniture} || kind == ${KIND.lamp} ? .2 : land ? .0 : .22;
}`;
const LIN = /* glsl */`uniform vec2 uZ; float lin(float z){ return uZ.x * uZ.y / (uZ.y - z * (uZ.y - uZ.x)); }`; // depth buffer value to distance along the view; uZ = near, far
const fragment = /* glsl */`
uniform sampler2D tZ; ${LIN}
varying float vS, vA, vH; flat varying vec2 vQ; varying vec3 vC; flat varying float vHid;
void main(){
  float cov = clamp(vH + .5 - abs(vS), 0., 1.) * min(1., vH * 2.); if (cov <= 0.) discard;
  float z = lin(gl_FragCoord.z), s = lin(texelFetch(tZ, ivec2(gl_FragCoord.xy - vS * vQ), 0).r); float tol = .004 + z * .0025 + z * z * 3e-6; float a = vA * cov * mix(1., vHid, smoothstep(tol, tol * 2.5, z - s)); // tested on the line's own axis
  gl_FragColor = vec4(vC * a, a);
}`;
const fillV = /* glsl */`
attribute vec4 fp; uniform vec3 uLo, uSz; uniform vec4 uTint[${TINTS}]; varying vec3 vP; flat varying vec4 vT;
void main(){ vec4 w = vec4(fp.xyz / 65535. * uSz + uLo, 1.);
  #ifdef USE_INSTANCING
    w = instanceMatrix * w;
  #endif
  w = modelMatrix * w; vP = w.xyz; vT = uTint[int(fp.w + .5)]; gl_Position = projectionMatrix * viewMatrix * w; }`;
const fillF = /* glsl */`
uniform vec3 uCam, uPaper; varying vec3 vP; flat varying vec4 vT;
void main(){ vec3 n = normalize(cross(dFdx(vP), dFdy(vP))), v = normalize(uCam - vP); float f = abs(dot(n, v)); gl_FragColor = vec4(uPaper + vT.rgb * (.05 + .30 * f * f) * (.75 + .25 * n.y * n.y), vT.a); }`; // a: 1, or 0.5 where people chose the colour
const sheetF = /* glsl */`
uniform sampler2D tF, tL, tZ; uniform float uP; uniform vec2 uRes; uniform vec3 uPaper, uSkyLow; uniform mat4 uInv; uniform float uLight, uFar; ${LIN}
void main(){
  ivec2 q = ivec2(gl_FragCoord.xy); vec4 l = texelFetch(tL, q, 0); float z = texelFetch(tZ, q, 0).r; vec2 uv = gl_FragCoord.xy / uRes * 2. - 1.; vec4 r4 = uInv * vec4(uv, 1., 1.); vec3 r = normalize(r4.xyz / r4.w);
  bool sky = z >= 1.; float dist = sky ? 1e4 : lin(z) * length(vec2(1.)); vec4 f = texelFetch(tF, q, 0); vec3 paper = sky ? mix(uSkyLow, uPaper, smoothstep(-.02, .35, r.y)) : mix(f.rgb, uSkyLow, smoothstep(30., 500., dist));
  paper *= 1. - .35 * smoothstep(.4, 1.7, dot(uv * vec2(.9, .8), uv)); float k = 1., glow = 0.;
  if (uP < 1.) { float far = 1. - exp(-dist * .8 / uFar); k = clamp((uP - far * .5) / .5, 0., 1.); glow = k > 0. ? exp(-pow((k - .3) / .16, 2.)) : 0.; }
  float ink = smoothstep(.02, .4, k), sheet = smoothstep(.3, .95, k); float a = min(1., l.a * ink * (1. + glow)); vec3 c = min(l.rgb * ink * (1. + 1.2 * glow), 1.); c = paper * sheet * (1. - a) + c; // l.rgb is already multiplied by its strength
  if (uLight > 0.) { vec3 lp = mix(vec3(.945, .93, .89), vec3(.80, .83, .84), clamp((sky ? .25 * smoothstep(.3, -.02, r.y) : .12 + 2.2 * dot(paper - uPaper, vec3(.4))), 0., 1.)); if (!sky && f.a < .75) lp = vec3(.945, .93, .89) * (.45 + .55 * clamp((f.rgb - uPaper) / .3, 0., 1.)); lp *= 1. - .10 * smoothstep(.4, 1.7, dot(uv * vec2(.9, .8), uv)); // drawn with coloured ink on light paper
    vec3 ik = l.a > 0. ? l.rgb / l.a : vec3(0.); ik = pow(ik, vec3(2.6)) * .42; float la = min(1., pow(l.a, .8)) * ink; c = lp * sheet * (1. - la) + ik * la; a = la; }
  gl_FragColor = vec4(c + vec3(.10, .22, .34) * glow * .35 * (1. - a) * (1. - uLight), max(sheet, a));
}`;

interface Chunk { key: string; anchor?: THREE.Object3D; source?: THREE.InstancedMesh; veg?: { tag: VegTag; mat: any }; kind: number; leafy?: boolean; parts: Placed[] }
interface Drawn { lines: THREE.Mesh; fill?: THREE.Mesh; tex: THREE.DataTexture; mat: THREE.ShaderMaterial[]; chunk: Chunk; edges: number }
/** rows of 24 KB in one go */ const ROWS = 64;
const frame = () => new Promise<void>(r => { let done = false; const f = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 50); });
const idle = () => new Promise<void>(r => { const f = (globalThis as any).requestIdleCallback; f ? f(() => r(), { timeout: 60 }) : setTimeout(r, 8); });
const ONE = new THREE.Matrix4();

export class Wire implements WireLike {
  on = false; /** 0 photo, 1 lines */ phase = 0; edges = 0; buildMs = 0; busy = false;
  private lineScene = new THREE.Scene(); private fillScene = new THREE.Scene(); private drawn: Drawn[] = []; private worker?: Worker; private waiting = new Map<string, (o: BakeOut) => void>(); private token = 0; private a?: THREE.WebGLRenderTarget; private b?: THREE.WebGLRenderTarget; private offFor = 0; private sent = new Set<string>(); private job: Promise<void> = Promise.resolve(); private wanted = false; private models: Record<string, { category?: string }> = {}; private size = new THREE.Vector2();
  private u = { uRes: { value: new THREE.Vector2(1, 1) }, uPx: { value: 1 }, uNear: { value: 0.05 }, uCam: { value: new THREE.Vector3() }, uZ: { value: new THREE.Vector2(0.05, 6000) }, uInk: { value: INK.map(srgb) }, uTint: { value: tints(null) }, uPaper: { value: srgb('#0a1524') }, uSkyLow: { value: srgb('#12263c') }, tZ: { value: null as THREE.Texture | null }, tF: { value: null as THREE.Texture | null }, tL: { value: null as THREE.Texture | null }, uP: { value: 1 }, uLight: { value: 0 }, uFar: { value: 10 }, uInv: { value: new THREE.Matrix4() } };
  private sheet: THREE.Mesh; private sheetScene = new THREE.Scene(); private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private lineProto: THREE.ShaderMaterial; private vegProto: THREE.ShaderMaterial; private fillProto: THREE.ShaderMaterial;
  constructor(private ctx: Ctx, private post: Post) {
    const max = { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, toneMapped: false } as const;
    this.lineProto = new THREE.ShaderMaterial({ name: 'wire lines', vertexShader: vertex, fragmentShader: fragment, ...max }); this.vegProto = new THREE.ShaderMaterial({ name: 'wire plants', vertexShader: vertex, fragmentShader: fragment, defines: { VEG: '' }, ...max });
    this.fillProto = new THREE.ShaderMaterial({ name: 'wire fill', vertexShader: fillV, fragmentShader: fillF, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 4, toneMapped: false });
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ name: 'wire sheet', vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: sheetF, uniforms: this.u, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false, toneMapped: false })); this.sheet.frustumCulled = false; this.sheetScene.add(this.sheet);
    for (const s of [this.lineScene, this.fillScene, this.warmScene]) s.matrixWorldAutoUpdate = false;
  }
  set(on: boolean, snap: boolean) { this.on = on; this.wanted = true; if (snap) this.phase = on ? 1 : 0; else holdQuality(SECONDS + 0.2); }
  /** The home or the land has changed: find the edges again, in quiet moments. */
  refresh() { const t = ++this.token; this.job = this.job.then(() => this.build(t)).catch(e => { if (t === this.token) console.warn('wireframe:', e); }); }
  /** Dark blueprint, or coloured ink on light paper. */
  get light() { return this.u.uLight.value > 0; } set light(v: boolean) { this.u.uLight.value = v ? 1 : 0; }
  /** Resolves when all lines are there. */
  ready() { this.wanted = true; return this.job; }

  // ---- gathering
  private gather(): { chunks: Chunk[]; geos: Map<string, THREE.Mesh> } {
    const chunks = new Map<string, Chunk>(), geos = new Map<string, THREE.Mesh>(); const home = this.ctx.home(), world = this.ctx.world(); const put = (key: string, init: Partial<Chunk>, m: THREE.Mesh, mat: THREE.Matrix4, kind: number, fill: boolean, geo = m.geometry, tone?: number) => { let c = chunks.get(key); if (!c) chunks.set(key, c = { key, kind: -1, parts: [], ...init }); if (geo === m.geometry) geos.set(geo.uuid, m); c.parts.push({ id: geo.uuid, m: mat.toArray(), kind, fill, tone }); };
    const names = (m: THREE.Mesh) => (Array.isArray(m.material) ? m.material[0] : m.material); const clear = (mt: THREE.Material) => mt.transparent || /^(glass|water|fire|curtain_sheer)/.test(mt.name.replace(/^lib_/, ''));
    if (home) {
      home.group.updateMatrixWorld(true); const inv = new THREE.Matrix4(); const walk = (o: THREE.Object3D, mover: THREE.Object3D | null, item: any) => {
        if (o.userData.wire === false || !o.visible) return; if (/^mover_/.test(o.name)) { mover = o; inv.copy(o.matrixWorld).invert(); } if (o.userData.item) item = o.userData.item;
        if (o instanceof THREE.Mesh && !(o as any).isInstancedMesh && o.geometry.attributes.position && !/^(flames|sparks|smoke)$/.test(names(o).name)) {
          const mt = names(o), cat = String(o.userData.cat ?? ''); const kind = /^emit/.test(mt.name) ? KIND.lamp : item ? (/^(plant|cactus)|green_wall/.test(item.m) ? KIND.plant : BUILT.has(this.models[item.m]?.category ?? '') ? KIND.structure : KIND.furniture) : /window|door|glass|opening|frame/.test(cat) || clear(mt) ? KIND.opening : KIND.structure; const room = o.userData.room ?? item?.room ?? -1;
          const key = mover ? `m:${mover.uuid}` : `r:${room}`; put(key, { anchor: mover ?? undefined }, o, mover ? inv.clone().multiply(o.matrixWorld) : o.matrixWorld, kind, !clear(mt), o.geometry, SLOT.get(mt.userData.slot));
        } for (const c of o.children) walk(c, mover, item);
      }; walk(home.group, null, null); const park = this.ctx.scene.getObjectByName('parking'); if (park?.children.length) { park.updateMatrixWorld(true); walk(park, null, null); }
    }
    if (world) {
      world.group.updateMatrixWorld(true); const batches = new Set<THREE.InstancedBufferAttribute>(); const walk = (o: THREE.Object3D, cat: string) => {
        if (o.userData.wire === false || !o.visible && !o.userData.veg) return; cat = o.userData.cat ?? cat;
        if (o instanceof THREE.InstancedMesh) {
          const tag = o.userData.veg as VegTag | undefined;
          if (tag) { if (tag.shadow || batches.has(o.instanceMatrix)) return; batches.add(o.instanceMatrix); const pl = tag.plant, last = pl.lods.length - 1, rock = !/tree|bush|shrub|grass|fern|plant|flower|cover|reed|cactus|deadwood/.test(pl.meta.kind) && /rock|stone|boulder|pebble/.test(pl.meta.kind); for (const [i, p] of pl.lods[Math.min(last, tag.level + (rock ? 0 : 1))].entries()) { const key = `v:${o.uuid}:${i}`; const holder = { geometry: p.geometry } as THREE.Mesh; geos.set(p.geometry.uuid, holder); chunks.set(key, { key, source: o, veg: { tag, mat: o.material }, kind: rock ? KIND.rock : KIND.plant, leafy: /leaf|grass|needle/.test(p.material.name), parts: [{ id: p.geometry.uuid, m: ONE.toArray(), kind: rock ? KIND.rock : KIND.plant, fill: rock }] }); } }
          else if (o.geometry.attributes.position && !clear(names(o))) { const kind = cat === 'plant' ? KIND.plant : cat === 'land' ? KIND.land : KIND.rock; put(`i:${o.uuid}`, { source: o, kind }, o, ONE, kind, kind !== KIND.plant); }
        } else if (o instanceof THREE.Mesh && o.geometry.attributes.position && !(o.geometry as any).isInstancedBufferGeometry) { const mt = names(o); const kind = cat === 'water' || /water/.test(mt.name) ? KIND.water : cat === 'plant' ? KIND.plant : cat === 'rock' ? KIND.rock : KIND.land; const big = o.geometry.attributes.position.count > 30000; put(big ? `w:${o.uuid}` : `w:${kind}`, {}, o, o.matrixWorld, kind, kind !== KIND.water && kind !== KIND.plant && !clear(mt)); }
        for (const c of o.children) walk(c, cat);
      }; walk(world.group, 'land');
    } return { chunks: [...chunks.values()], geos };
  }
  private async build(t: number) {
    if (t !== this.token) return; this.busy = true; const t0 = performance.now(); if (!this.on && !this.wanted) for (let i = 0; i < 25 && !this.wanted && t === this.token; i++) await new Promise(r => setTimeout(r, 60)); if (t !== this.token) return; // the start of the tour comes first
    if (!this.worker) { this.worker = new Worker(new URL('./wire-worker.ts', import.meta.url), { type: 'module' }); this.worker.onmessage = e => { const o = e.data as BakeOut; this.waiting.get(`${o.token}|${o.key}`)?.(o); this.waiting.delete(`${o.token}|${o.key}`); }; this.worker.onerror = e => console.warn('wireframe worker:', e.message); }
    if (!Object.keys(this.models).length) this.models = await fetch(asset('models/index.json')).then(r => r.json()).catch(() => ({})); const { chunks, geos } = this.gather(); this.worker.postMessage({ t: 'drop', keep: [...geos.keys()] }); for (const id of [...this.sent]) if (!geos.has(id)) this.sent.delete(id); let since = performance.now(); const rest = async () => { if (performance.now() - since > 3) { await idle(); since = performance.now(); } return t === this.token; };
    for (const [id, m] of geos) { if (this.sent.has(id)) continue; const j = geometryJob(id, m.geometry); if (j) { const bufs = [j.pos.buffer, ...(j.index ? [j.index.buffer] : []), ...(j.veg ? [j.veg.buffer] : [])]; this.worker.postMessage(j, bufs as ArrayBuffer[]); } this.sent.add(id); if (!await rest()) return; }
    const old = this.drawn; const fresh: Drawn[] = []; this.edges = 0; let first = true; const eye = this.ctx.camera.position; void eye;
    for (const c of chunks) { const o = await new Promise<BakeOut>(res => { this.waiting.set(`${t}|${c.key}`, res); this.worker!.postMessage({ t: 'bake', token: t, key: c.key, parts: c.parts }); }); if (t !== this.token) { fresh.forEach(d => this.drop(d)); return; } if (first) { old.forEach(d => this.drop(d)); this.drawn = fresh; first = false; } if (!o.n) continue; const d = this.make(c, o); await this.fill(d.tex, o.edges, rest); await this.warm(d); fresh.push(d); this.edges += o.n; if (!await rest()) { fresh.forEach(d => this.drop(d)); this.drawn = []; return; } }
    if (first) { old.forEach(d => this.drop(d)); this.drawn = fresh; } this.buildMs = performance.now() - t0; this.busy = false;
  }
  /** The numbers of the lines go to the graphics card a few rows at a time: the land alone has 23 MB, which in one piece would hold up a frame. */
  private async fill(tex: THREE.Texture, data: Uint16Array, rest: () => Promise<boolean>) {
    const r = this.ctx.renderer, gl = r.getContext() as WebGL2RenderingContext, st = r.state as any, row = 3072 * 4, h = data.length / row; for (let y = 0; y < h; y += ROWS) {
      st.bindTexture(gl.TEXTURE_2D, (r.properties.get(tex) as any).__webglTexture); st.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); st.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); st.pixelStorei(gl.UNPACK_ALIGNMENT, 2); const n = Math.min(ROWS, h - y); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, 3072, n, gl.RGBA_INTEGER, gl.UNSIGNED_SHORT, data, y * row); if (y + n < h) { await frame(); if (!await rest()) return; } } st.unbindTexture();
  }
  private make(c: Chunk, o: BakeOut): Drawn {
    const { renderer } = this.ctx; const h = o.edges.length / 12 / 1024; const tex = new THREE.DataTexture(o.edges, 3072, h, THREE.RGBAIntegerFormat, THREE.UnsignedShortType); tex.internalFormat = 'RGBA16UI'; tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.unpackAlignment = 2; tex.needsUpdate = true; tex.source.dataReady = false; // only the memory: see fill()
    const own = { uLo: { value: new THREE.Vector3(...o.lo) }, uSz: { value: new THREE.Vector3(...o.size) } }; const sphere = new THREE.Sphere(new THREE.Vector3(...o.lo).addScaledVector(own.uSz.value, 0.5), own.uSz.value.length() / 2);
    const make = (proto: THREE.ShaderMaterial, uniforms: any, g: THREE.BufferGeometry) => {
      g.boundingSphere = sphere; const m = proto.clone(); m.uniforms = { ...this.u, ...own, ...uniforms }; m.customProgramCacheKey = () => proto.name; const src = c.source; let mesh: THREE.Mesh;
      if (src) { const im = new THREE.InstancedMesh(g, m, 0); im.instanceMatrix = src.instanceMatrix; im.count = src.count; im.frustumCulled = false; mesh = im; } else mesh = new THREE.Mesh(g, m); mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false; if (c.anchor) mesh.matrixWorld = c.anchor.matrixWorld; else if (src) mesh.matrixWorld = src.matrixWorld; this.warmScene.add(mesh); return mesh;
    };
    const lg = new THREE.BufferGeometry(); lg.setDrawRange(0, o.n * 6); const isVeg = !!c.veg && c.kind === KIND.plant; const lines = make(isVeg ? this.vegProto : this.lineProto, { tE: { value: tex }, uKind: { value: c.kind }, uLeafy: { value: c.leafy ? 1 : 0 }, ...(isVeg ? { uTime: veg.uTime, uWind: veg.uWind, uVegCam: veg.uVegCam, uBand: { value: c.veg!.mat.fade ?? new THREE.Vector4() } } : {}) }, lg); let fill: THREE.Mesh | undefined;
    if (o.fillIndex.length) { const g = new THREE.BufferGeometry(); g.setAttribute('fp', new THREE.BufferAttribute(o.fill, 4).onUpload(freeArray)); g.setIndex(new THREE.BufferAttribute(o.fillIndex, 1).onUpload(freeArray)); fill = make(this.fillProto, {}, g); }
    renderer.initTexture(tex); (tex as any).image = { data: null, width: 3072, height: h }; return { lines, fill, tex, mat: [lines.material as THREE.ShaderMaterial, ...(fill ? [fill.material as THREE.ShaderMaterial] : [])], chunk: c, edges: o.n };
  }
  /** Send a chunk to the graphics card and make sure its shaders are ready, with a drawing nobody sees, so that the switch itself never waits. */
  private async warm(d: Drawn) {
    const { renderer: r, camera } = this.ctx; const list = [d.lines, d.fill].filter(Boolean) as THREE.Mesh[]; if (!this.compiled) { this.compiled = true; await r.compileAsync(this.warmScene, camera).catch(() => {}); }
    if (!this.on) await idle(); for (const m of list) { const im = m as THREE.InstancedMesh; m.frustumCulled = false; if (im.isInstancedMesh) im.count = 1; this.warmScene.clear(); this.warmScene.add(m); const was = r.getRenderTarget(); r.setRenderTarget(this.tiny); r.render(this.warmScene, camera); r.setRenderTarget(was); this.warmScene.clear(); m.frustumCulled = !im.isInstancedMesh; }
    this.lineScene.add(d.lines); if (d.fill) this.fillScene.add(d.fill); this.sheetCold = 2;
  }
  private worn: Finishes | null = null; private wornAt?: number; private warmScene = new THREE.Scene(); private tiny = new THREE.WebGLRenderTarget(4, 4); private compiled = false; private sheetCold = 0;
  private drop(d: Drawn) { this.lineScene.remove(d.lines); d.lines.geometry.dispose(); if (d.fill) { this.fillScene.remove(d.fill); d.fill.geometry.dispose(); } d.mat.forEach(m => m.dispose()); d.tex.dispose(); }

  // ---- drawing
  update(dt: number) {
    const to = this.on ? 1 : 0; if (this.phase !== to) this.phase = to > this.phase ? Math.min(1, this.phase + dt / SECONDS) : Math.max(0, this.phase - dt / SECONDS);
    if (this.phase === 0) { this.offFor += dt; if (this.offFor > 6 && this.a) { this.a.depthTexture?.dispose(); this.a.dispose(); this.b!.dispose(); this.a = this.b = undefined; this.u.tZ.value = this.u.tF.value = this.u.tL.value = null; /* a shader that still points at a released depth picture would make it anew, and nobody would release that one */ } } else this.offFor = 0;
  }
  private targets() {
    const s = this.ctx.renderer.getDrawingBufferSize(this.size); if (!this.a) { const o = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false } as const; const d = new THREE.DepthTexture(s.x, s.y, THREE.UnsignedIntType); this.a = new THREE.WebGLRenderTarget(s.x, s.y, { ...o, depthTexture: d }); this.b = new THREE.WebGLRenderTarget(s.x, s.y, { ...o, depthBuffer: false }); } if (this.a.width !== s.x || this.a.height !== s.y) { this.a.setSize(s.x, s.y); this.b!.setSize(s.x, s.y); }
    return s;
  }
  render(dt: number): boolean {
    if (this.phase === 0) { if (!this.sheetCold || this.busy) return false; this.sheetCold--; } // twice after loading: a full pass that leaves the picture as it is
    const { renderer: r, camera } = this.ctx; const u = this.u, worn = this.ctx.home()?.finishes ?? null; if (worn !== this.worn || worn?.version !== this.wornAt) { this.worn = worn; this.wornAt = worn?.version; u.uTint.value = tints(worn); } if (this.phase < 1) this.post.render(dt); const s = this.targets(); const css = innerHeight || s.y; const dens = s.y / css; u.uRes.value.copy(s); u.uPx.value = dens * Math.max(1, Math.min(1.5, css / 1080)); u.uNear.value = camera.near; u.uZ.value.set(camera.near, camera.far); u.uCam.value.setFromMatrixPosition(camera.matrixWorld);
    u.tZ.value = this.a!.depthTexture; u.tF.value = this.a!.texture; u.tL.value = this.b!.texture; const x = this.phase; u.uP.value = x >= 1 ? 1 : 1 - (1 - x) ** 1.6; if (x < 1) { const i = this.ctx.home()?.info; u.uFar.value = i ? Math.max(4, Math.min(45, u.uCam.value.distanceTo(new THREE.Vector3((i.lo[0] + i.hi[0]) / 2, 1.5, (i.lo[2] + i.hi[2]) / 2)))) : 10; } u.uInv.value.copy(camera.matrixWorld).setPosition(0, 0, 0).multiply(camera.projectionMatrixInverse);
    for (const d of this.drawn) { const src = d.chunk.source; if (src) { (d.lines as THREE.InstancedMesh).count = src.count; d.lines.visible = src.count > 0; if (d.fill) { (d.fill as THREE.InstancedMesh).count = src.count; d.fill.visible = src.count > 0; } } }
    const auto = r.autoClear, cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(); r.autoClear = true; r.setClearColor(0, 0); r.setRenderTarget(this.a!); r.render(this.fillScene, camera); r.setRenderTarget(this.b!); r.render(this.lineScene, camera); r.autoClear = false; r.setRenderTarget(null); r.render(this.sheetScene, this.flat); r.autoClear = auto; r.setClearColor(cc, ca); return true;
  }
}
function srgb(h: string) { const c = new THREE.Color(); c.setStyle(h, THREE.LinearSRGBColorSpace); return new THREE.Vector3(c.r, c.g, c.b); } // the numbers as written: these passes write screen values themselves
/** The colours of the surfaces: by kind, then by slot. The fourth number is 1, or 0.5 where people chose the colour. */
function tints(f: Finishes | null) { const kind = TINT.map(t => { const v = srgb(t); return new THREE.Vector4(v.x, v.y, v.z, 1); }); return [...kind, ...SLOTS.map(s => { const c = f?.wash(s.id); return c ? new THREE.Vector4(c.r, c.g, c.b, 0.5) : kind[INDOORS.has(s.id) ? KIND.furniture : KIND.structure].clone(); })]; }
function freeArray(this: any) { this.array = null; }
/** Copy what the worker needs from a geometry: positions (only the range its triangles use), index, and for plants how much each point moves in the wind. */
function geometryJob(id: string, g: THREE.BufferGeometry): GeoJob | null {
  const p = g.attributes.position as any; const src = p.isInterleavedBufferAttribute ? p.data.array : p.array; if (!src || !p.count) return null; const stride: number = p.isInterleavedBufferAttribute ? p.data.stride : p.itemSize, off: number = p.isInterleavedBufferAttribute ? p.offset : 0; const A = src.constructor; const scale = p.normalized ? 1 / (A === Int16Array ? 32767 : A === Uint16Array ? 65535 : A === Int8Array ? 127 : 255) : 1;
  let index: Uint32Array | Uint16Array | null = null, lo = 0, hi = p.count - 1; if (g.index) { const ia = g.index.array as Uint32Array; if (!ia) return null; const n = Math.min(ia.length, g.drawRange.count === Infinity ? ia.length : g.drawRange.start + g.drawRange.count); index = ia.slice(g.drawRange.start, n); if (p.count > index.length * 1.2 + 64) { lo = Infinity; hi = 0; for (let i = 0; i < index.length; i++) { const v = index[i]; if (v < lo) lo = v; if (v > hi) hi = v; } if (lo) for (let i = 0; i < index.length; i++) index[i] -= lo; } } if (hi < lo) return null;
  const col = g.attributes.color as any; let vg: Uint8Array | null = null; if (col && col.itemSize === 4 && (col.isInterleavedBufferAttribute ? col.data.array : col.array)) { vg = new Uint8Array((hi - lo + 1) * 2); for (let i = lo; i <= hi; i++) { vg[(i - lo) * 2] = Math.round(col.getY(i) * 255); vg[(i - lo) * 2 + 1] = Math.round(col.getZ(i) * 255); } }
  return { t: 'geo', id, pos: src.slice(lo * stride, (hi + 1) * stride), stride, off, scale, n: hi - lo + 1, index, veg: vg };
}
