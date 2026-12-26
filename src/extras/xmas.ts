// Christmas lights: strings along the eaves and the deck, a wreath on the front door, a small tree beside it. Where they hang: xmas-route.ts. The light they throw on walls, boards and snow:
// `strings` in engine/lighting.ts. That is "low"; "medium" and "high" add to it, never change it: xmas-more.ts. Everything is made when the lights are first switched on for a home, and freed when the home goes.
import * as THREE from 'three';
import type { Home } from '../house/home';
import { kelvin, LUX } from '../house/glow';
import { forgetMaterials, lit, own, refreshMaterials, strings, STRINGS, type Owner } from '../engine/lighting';
import type { Conditions, Ctx, ExtraLike, State, WorldLike, Xmas, XmasLevel } from '../state';
import type { World } from '../world/world';
import { asset, loadGLB } from '../engine-assets';
import { applyLibrary, libraryReady } from '../engine/library';
import { KEEPS } from '../world/sky';
import { Places, Plan, type Door, type Post, type Run } from './xmas-route';
import { cone, deer, frames, icicles, Shape, Yard, type Frame } from './xmas-more';

/** Bulbs: the big ones of the eaves (as C7: 25 mm thick) and the small ones of rails, posts, wreath and tree. Lumens each, metres apart. */
const BIG = { lm: 30, step: 0.28, size: 1 }, MINI = { lm: 3, step: 0.115, size: 0.36 }, POST = { lm: 3, step: 0.10, size: 0.36 }, /** icicles, frames, figures in the yard */ TINY = { lm: 1.6, size: 0.34 }, R = 0.0125;
/** How bright a bulb looks (radiance), before the exposure of the picture is taken into account: see expose(). */ const GLARE = 0.16;
const warm = kelvin(2350), WARM = [warm, warm, warm, warm];
/** Red, green, blue, gold, each with a little of the others in it. */
const COLOURS = [[2.3, 0.17, 0.09], [0.17, 1.1, 0.25], [0.24, 0.46, 2.5], [1.9, 0.92, 0.17]].map(c => new THREE.Color(...(c as [number, number, number])));
const mix = (p: THREE.Color[]) => p.reduce((s, c) => s.add(c), new THREE.Color(0, 0, 0)).multiplyScalar(1 / p.length);
const hash = (i: number) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
/** A bulb in the list: where its socket is, where it points, which kind, its place in the string's order of colours. */
interface Bulb { p: THREE.Vector3; d: THREE.Vector3; size: number; lm: number; k: number }
interface Line { a: THREE.Vector3; b: THREE.Vector3; out: THREE.Vector3 | null; back: number; step: number; lm: number /* per metre */; /** stands in the dark, where its light is seen most */ yard?: boolean }

/** What we need of the camera's director. */
interface Way { ready: Promise<unknown>; tour?: unknown }
/** Pictures wait for all of it, visitors do not (as in app.ts). */
const PATIENCE = (q => q.has('noui') && !q.has('stream'))(new URLSearchParams(location.search)) ? 30000 : 30;
/** The places that the tour's camera passes. */
function path(w: Way): number[][] {
  const t = w.tour as { duration: number; at(s: number, p: object): { x: number; y: number; z: number } } | undefined, out: number[][] = []; if (t) for (let s = 0; s < t.duration; s += 0.2) { const p = t.at(s, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, fov: 50, inside: 0 }); out.push([p.x, p.y, p.z]); } return out;
}

export class Christmas implements ExtraLike {
  group = new THREE.Group(); private home: Home | null = null; private made: Kit | null = null; private way: Way | null; private level = 0; private aim = 0; private look: Xmas = 'off'; private next: Xmas = 'off'; private world: World | null = null; private turn = 0;
  /** `way`: the director, so that no tree is put where the tour goes. */
  constructor(private ctx: Ctx, way?: Way) { this.group.name = 'xmas'; this.group.visible = false; this.way = way ?? null; }
  setHome(home: Home | null, world: WorldLike | null) { this.world = world as World | null; if (home === this.home && (!this.made || this.made.much === 'low')) return; /* what stands in the yard belongs to the place and to the cars' place too */ this.home = home; this.clear(); }
  private clear() { this.turn++; this.made?.dispose(); this.made = null; this.group.clear(); this.level = 0; this.put(0); }
  async show(state: State, snap: boolean) {
    const want = state.xmas, much = state.xmasLevel, h = this.home, turn = ++this.turn; this.next = want; this.aim = want === 'off' ? 0 : 1; if (want === 'off' || !h) { if (snap) { this.level = 0; this.put(0); } return; }
    if (this.made?.much !== much) { const kit = new Kit(h, much, this.world), way = this.way; await kit.load(); // the tour is planned in the background: when a home has just been opened the trees come a moment after the strings
      const planned = !way || await Promise.race([way.ready.then(() => true), new Promise<boolean>(f => setTimeout(() => f(false), PATIENCE))]); if (this.turn === turn && planned) kit.plant(way ? path(way) : []); if (this.turn === turn && !snap) await kit.compile(this.ctx); if (this.turn !== turn) { kit.dispose(); return; } /* something else has been chosen meanwhile */ this.made?.dispose(); this.made = kit; h.shadowVersion++; this.group.add(kit.group); if (planned) kit.reveal();
      else void way!.ready.then(async () => { if (this.made !== kit) return; kit.plant(path(way!)); await kit.compile(this.ctx); if (this.made !== kit) return; kit.reveal(); h.shadowVersion++; }); kit.paint(this.look); }
    if (snap || this.level === 0) { this.look = this.next === 'off' ? want : this.next; this.made.paint(this.look); } if (snap) this.level = this.aim; this.put(Math.max(this.level, 1e-3));
  }
  update(dt: number, c: Conditions) {
    if (!this.made || this.level === 0 && this.aim === 0) return; const other = this.aim === 1 && this.next !== this.look; // warm to coloured: down, and up again in the new colours
    const to = other ? 0 : this.aim, step = dt / (other ? 0.5 : 1.3); this.level = this.level < to ? Math.min(to, this.level + step) : Math.max(to, this.level - step); if (other && this.level === 0) { this.look = this.next; this.made.paint(this.look); this.level = 1e-3; }
    const L = c.light, lum = (q: THREE.Color) => 0.2126 * q.r + 0.7152 * q.g + 0.0722 * q.b, day = L.sky.reduce((s, q) => s + lum(q), 0) / L.sky.length + lum(L.sun) * Math.max(0, L.sunDir.y); this.put(this.level, day); if (this.group.visible) { this.made.size(this.ctx); this.made.expose(c); }
  }
  /** Set how bright they are. By day their light on other things is not worth working out. */
  private put(level: number, day = 0) {
    const on = level > 0 && !!this.made, f = level * level * (3 - 2 * level); if (this.group.visible !== on && this.home) this.home.shadowVersion++; this.group.visible = on; this.made?.visible(on); if (!on) { strings.uStrN.value = 0; return; } const k = f * THREE.MathUtils.clamp((0.5 - day) / 0.3, 0, 1); this.made!.on.value = f; this.made!.near(f); strings.uStrN.value = k > 0.002 ? this.made!.lines.length : 0; this.made!.shine(k);
  }
  /** For tests: what hangs where. */
  get kit() { return this.made; }
}

/** All that belongs to one home. */
export class Kit {
  group = new THREE.Group(); runs: Run[]; posts: Post[]; frames: Frame[] = []; plan: Plan; bulbs: Bulb[] = []; /** strings as sources of light: all of them, and those that light other things */ all: Line[] = []; lines: Line[] = []; private lineOf = new Map<Run, Line>(); on = { value: 0 }; private px = { value: 0.001 }; private mats: Owner = new Set(); private free: { dispose(): void }[] = []; private lamps: { m: THREE.InstancedMesh; list: Bulb[] }[] = []; private away: THREE.Object3D[] = []; private pal = WARM;
  constructor(public home: Home, public much: XmasLevel = 'low', private world: World | null = null) {
    const plan = this.plan = new Plan(home); this.runs = plan.runs().slice(0, 12); this.posts = plan.posts(5); const wires: THREE.Vector3[][] = [];
    for (const r of this.runs) wires.push(this.string(r)); for (const p of this.posts) wires.push(this.wrap(p)); if (much !== 'low') this.more(wires);
    this.trees.visible = false; own(this.mats); const base = new THREE.MeshStandardMaterial({ name: 'cable', color: 0x141a15, roughness: 0.7, metalness: 0 }), g = tubes(wires.filter(w => w.length > 1), 0.0026); const cable = new THREE.Mesh(g, lit(base, 3)); cable.castShadow = false; cable.receiveShadow = true; cable.name = 'cable'; this.free.push(g, base); this.group.add(cable); own(null);
    if (this.bulbs.length) this.group.add(this.main = this.lamp(this.bulbs)); this.paint('warm');
  }
  /** Medium and high: strings on the other sides, more posts, icicles, frames. */
  private more(wires: THREE.Vector3[][]) {
    const high = this.much === 'high', plan = this.plan, more = plan.rest(this.runs, high ? 190 : 110, high), front = new Set(this.runs); for (const r of more) wires.push(this.string(r)); this.runs = [...this.runs, ...more];
    const s = new Shape(); this.runs.forEach(r => { if (r.kind === 'rail' || r.kind === 'ridge' || !high && !(front.has(r) && r.score > 1.6)) return; const l = this.lineOf.get(r)!, n = icicles(s, plan, r); l.lm += n * TINY.lm / l.a.distanceTo(l.b); });
    const seen = this.posts, posts = plan.posts(high ? 28 : 14, true).filter(p => !seen.some(q => q.a.distanceTo(p.a) < 0.1)); for (const p of posts) wires.push(this.wrap(p)); this.posts = [...seen, ...posts];
    this.frames = frames(plan, this.home).filter(f => high || f.front); for (const f of this.frames) { const n = s.dots.length, side = new THREE.Vector3(f.out.z, 0, -f.out.x); s.along(f.pts, 0.105, i => i, (_, i) => f.out.clone().addScaledVector(side, 0.9 * (hash(i + f.pts[0].x) - 0.5)).setY(0.9 * (hash(i * 3.7) - 0.5)).normalize()); this.all.push({ a: f.pts[1].clone(), b: f.pts[2].clone(), out: f.out, back: 0.03, step: 0, lm: (s.dots.length - n) * TINY.lm / f.pts[1].distanceTo(f.pts[2]) }); }
    this.set(s, this.group);
  }
  /** Small bulbs with their wires and rods into one of our groups. */
  private set(s: Shape, into: THREE.Group) {
    this.hung.push(...s.wires);    if (s.dots.length) into.add(this.lamp(s.dots.map(q => ({ p: q.p, d: q.d, size: TINY.size, lm: TINY.lm, k: q.k })), true)); own(this.mats); const base = new THREE.MeshStandardMaterial({ name: 'cable', color: 0x141a15, roughness: 0.7, metalness: 0 }), rod = new THREE.MeshStandardMaterial({ name: 'rod', color: 0xb9b6ac, roughness: 0.45, metalness: 0 }); this.free.push(base, rod);
    for (const [l, r, m] of [[s.wires, 0.0016, base], [s.rods, 0.0042, rod]] as const) if (l.length) { const g = tubes(l, r), o = new THREE.Mesh(g, lit(m, 3)); o.castShadow = false; o.receiveShadow = true; o.name = 'cable'; this.free.push(g); into.add(o); } own(null);
  }
  /** For tests: every thin wire with small bulbs. */ hung: THREE.Vector3[][] = [];
  /** For tests: what stands in the yard, and how wide. */ yard: { what: string; p: THREE.Vector3; r: number }[] = [];
  /** Lights along the way, trees of light, deer. */
  private garden(way: number[][]) {
    const taken = [this.treeAt].filter(p => !!p).map(p => [p!.x, p!.z, 0.45]), y = new Yard(this.plan, this.world!, way, taken), s = new Shape(), line = (a: THREE.Vector3, b: THREE.Vector3, lm: number) => this.all.push({ a, b, out: null, back: 99, step: 0, lm: 2.5 * lm / a.distanceTo(b) /* the ground there gets no other light: a little more than such bulbs give, so that one sees it */, yard: true }), up = (v: THREE.Vector3, h: number) => v.clone().setY(v.y + h), stakes = y.path(), hero = this.plan.hero;
    stakes.flat().forEach((p, i) => { s.rods.push([p.clone().setY(p.y - 0.05), up(p, 0.36)]); this.onTrees.push({ p: up(p, 0.36), d: new THREE.Vector3(0, 1, 0), size: 1.5, lm: BIG.lm, k: i }); this.yard.push({ what: 'stake', p, r: 0.05 }); }); if (stakes.length > 2) { const mid = stakes.map(q => q.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(q.length)); for (let i = 0; i + 1 < mid.length; i += 5) { const e = Math.min(mid.length - 1, i + 5); line(up(mid[i], 0.38), up(mid[e], 0.38), stakes.slice(i, e).flat().length * BIG.lm); } }
    const grove = (at: THREE.Vector3, l: [number, number, number, number][]) => { for (const [x, z, h, r] of l) { const n = s.dots.length, p = at.clone().add(new THREE.Vector3(x, 0, z)); p.y = this.world!.heightAt(p.x, p.z); s.put(cone(h, r, Math.round(r * 18)), p, Math.atan2(hero.x - p.x, hero.z - p.z)); this.yard.push({ what: 'cone', p, r }); line(up(p, 0.3), up(p, h * 0.8), (s.dots.length - n) * TINY.lm); } };
    const big = y.place(1.75); if (big) { const t = Math.atan2(hero.x - big.x, hero.z - big.z), c = Math.cos(t), q = Math.sin(t), f = (x: number, z: number, h: number, r: number): [number, number, number, number] => [x * c + z * q, -x * q + z * c, h, r]; grove(big, [f(-0.1, -0.75, 2.7, 0.78), f(-0.95, 0.5, 1.9, 0.58), f(0.85, 0.62, 1.45, 0.46)]); } else { const p = y.place(0.85); if (p) grove(p, [[0, 0, 2.3, 0.72]]); }
    const herd = (at: THREE.Vector3, l: [boolean, number, number, number][]) => { for (const [graze, x, z, turn] of l) { const n = s.dots.length, p = at.clone().add(new THREE.Vector3(x, 0, z)); p.y = this.world!.heightAt(p.x, p.z); s.put(deer(graze), p, turn); this.yard.push({ what: 'deer', p, r: 0.6 }); const e = new THREE.Vector3(Math.cos(turn), 0, -Math.sin(turn)).multiplyScalar(0.35); line(up(p, 0.72).sub(e), up(p, 0.72).add(e), (s.dots.length - n) * TINY.lm); } };
    const two = y.place(1.45); if (two) { const t = Math.atan2(hero.x - two.x, hero.z - two.z), c = Math.cos(t), q = Math.sin(t); /* side on to who looks, one behind the other */ herd(two, [[false, -0.6 * q - 0.25 * c, -0.6 * c + 0.25 * q, t + 0.35], [true, 0.62 * q + 0.35 * c, 0.62 * c - 0.35 * q, t + Math.PI - 0.5]]); } else { const p = y.place(0.8); if (p) herd(p, [[false, 0, 0, Math.atan2(hero.x - p.x, hero.z - p.z) + 0.3]]); }
    this.set(s, this.trees);
  }
  /** Tree and wreaths, where there are models and room for them. */
  trees = new THREE.Group(); private main: THREE.InstancedMesh | null = null; private onTrees: Bulb[] = []; treeAt: THREE.Vector3 | null = null; insideAt: THREE.Vector3 | null = null; doors: Door[] = []; wreaths = 0; private green: { o: THREE.Mesh; list: Bulb[] }[] = [];
  async load() {
    const have = JSON.parse(this.home.source.models), names = ['xmas_tree', 'xmas_wreath', 'xmas_tree_in']; const [tree, wreath, inner] = await Promise.all(names.map(async n => { if (!have[n]) return null; const [g, m] = await Promise.all([loadGLB(`models/${n}.glb`), fetch(asset(`models/${n}.json`)).then(r => { if (!r.ok) throw new Error(`${n}: ${r.status}`); return r.json(); })]).catch(e => { console.warn('lights: a tree or wreath is missing', e); return []; }); if (!g) return null; return { o: g.scene, bulbs: m.bulbs as number[][], hang: m.hang as number }; }));
    const doors = this.doors = new Places(this.plan, this.home).doors(); if (wreath) for (const d of doors.slice(0, 2)) this.hang(d, wreath.o, wreath.bulbs, wreath.hang);
    this.models = { tree, inner }; await libraryReady(); refreshMaterials(); this.paint(this.look);
  }
  private models: Record<'tree' | 'inner', { o: THREE.Object3D; bulbs: number[][] } | null> = { tree: null, inner: null };
  /** Put the trees where there is room, clear of the tour's way. They stay hidden until the caller shows them. */
  plant(way: number[][]) {
    const { tree, inner } = this.models, doors = this.doors, places = new Places(this.plan, this.home); places.way = way; this.trees.visible = false; this.group.add(this.trees);
    if (tree) { let best: { p: THREE.Vector3; cost: number; s: number } | null = null; for (const s of [1.05, 0.9, 0.74]) for (const d of doors) { const q = places.outside(d, 0.42 * s, 1.5 * s); if (q && (!best || q.cost + (1.05 - s) * 2 < best.cost)) best = { ...q, cost: q.cost + (1.05 - s) * 2, s }; }
      if (best) { const o = this.dress(tree.o, tree.bulbs, best.p, best.s); this.stand(o, tree.bulbs, best.p, best.s, best.p.x * 3 + best.p.z); this.treeAt = best.p; this.all.push({ a: best.p.clone().setY(best.p.y + 0.45 * best.s), b: best.p.clone().setY(best.p.y + 1.25 * best.s), out: null, back: 99, step: 0, lm: tree.bulbs.length * MINI.lm / (0.8 * best.s) }); } }
    if (inner) for (const s of [0.95, 0.85, 0.74]) { const q = places.inside(0.40 * s, 1.88 * s); if (!q) continue; const o = this.dress(inner.o, inner.bulbs, q.p, s); this.stand(o, inner.bulbs, q.p, s, q.p.x); this.insideAt = q.p; break; }
    if (this.much === 'high' && this.world) this.garden(way);
    refreshMaterials(); this.paint(this.look);
  }
  /** Set a tree down. Its bulbs join those of the strings, so that all are one draw. */
  private stand(o: THREE.Object3D, bulbs: number[][], p: THREE.Vector3, s: number, turn: number) {
    o.position.copy(p); o.scale.setScalar(s); o.rotation.y = turn; o.updateMatrixWorld(true); this.trees.add(o); bulbs.forEach(([x, y, z], i) => this.onTrees.push({ p: new THREE.Vector3(x, y, z).applyMatrix4(o.matrixWorld), d: new THREE.Vector3(Math.cos(i * 2.1), 0.5, Math.sin(i * 2.1)).normalize().applyQuaternion(o.quaternion), size: MINI.size * s, lm: MINI.lm, k: i }));
  }
  /** Show the trees, with their bulbs. */
  reveal() {
    this.trees.visible = true; if (!this.onTrees.length) return; const old = this.main; this.bulbs.push(...this.onTrees); this.onTrees = []; this.main = this.lamp(this.bulbs); this.group.add(this.main); if (old) { old.removeFromParent(); old.geometry.dispose(); (old.children[0] as THREE.Mesh).geometry.dispose(); old.dispose(); this.lamps = this.lamps.filter(l => l.m !== old); this.free = this.free.filter(f => f !== old && f !== old.geometry && f !== (old.children[0] as THREE.Mesh).geometry); } this.paint(this.look);
  }
  /** A copy of a model with its string of bulbs, lit like whatever stands at `at`. */
  private dress(model: THREE.Object3D, bulbs: number[][], at: THREE.Vector3, scale: number, hangs = false) {
    const h = this.home, p = at.clone().setY(at.y + 0.8 * scale), k = h.roomAt(p), room = h.rooms[k] ?? h.rooms.find(r => r.outdoor && p.x > r.lo.x && p.x < r.hi.x && p.z > r.lo.z && p.z < r.hi.z && p.y > r.lo.y - 0.3 && p.y < r.hi.y + 0.3), o = model.clone(true); applyLibrary(o, {}); own(this.mats); const list = bulbs.map(([x, y, z], i): Bulb => ({ p: new THREE.Vector3(x, y, z), d: new THREE.Vector3(Math.cos(i * 2.1), 0.5, Math.sin(i * 2.1)).normalize(), size: MINI.size, lm: MINI.lm, k: i }));
    o.updateMatrixWorld(true); o.traverse(n => { if (!(n instanceof THREE.Mesh)) return; n.castShadow = n.receiveShadow = true; n.matrixAutoUpdate = true; const leaf = /leaf_spruce|ribbon|berry|ball/.test((n.material as THREE.Material).name); if (leaf) { n.geometry = this.glowing(n, list); const m = n.material as THREE.MeshStandardMaterial; if (m.name === 'leaf_spruce') { m.alphaTest = 0.38; m.side = THREE.FrontSide; } this.green.push({ o: n, list }); } n.material = lit(n.material as THREE.Material, room ? 2 : 3, room, leaf ? { key: 'xmas-green', extra: this.leafy } : { key: 'xmas-pot' }); });
    own(null); if (hangs) o.add(this.lamp(list)); o.userData.wire = false; return o;
  }
  /** The bulbs' light on the needles round them, per bulb colour group, worked out once for every corner of the model. */
  private glowing(n: THREE.Mesh, list: Bulb[]) {
    const g = n.geometry.clone(), P = g.attributes.position, c = P.count, w = new Float32Array(c * 4), v = new THREE.Vector3(), N = g.attributes.normal, m = new THREE.Vector3(); for (let i = 0; i < c; i++) { v.fromBufferAttribute(P, i).applyMatrix4(n.matrixWorld); m.fromBufferAttribute(N, i).transformDirection(n.matrixWorld); list.forEach((b, k) => { const x = b.p.x - v.x, y = b.p.y - v.y, z = b.p.z - v.z, d2 = x * x + y * y + z * z + 0.0006; if (d2 < 0.09) w[i * 4 + k % 4] += (0.35 + 0.65 * Math.max(0, (x * m.x + y * m.y + z * m.z) / Math.sqrt(d2))) * (1 - d2 / 0.09) / d2; }); }
    for (let i = 0; i < w.length; i++) w[i] *= MINI.lm / (4 * Math.PI) * LUX; g.setAttribute('near', new THREE.BufferAttribute(w, 4)); this.free.push(g); return g;
  }
  private uPal = { value: new Float32Array(12) };
  private leafy = (s: THREE.WebGLProgramParametersWithUniforms) => { s.uniforms.uNear = this.uPal; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 near; varying vec3 vNear; uniform vec3 uNear[ 4 ];').replace('#include <begin_vertex>', '#include <begin_vertex>\nvNear = uNear[ 0 ] * near.x + uNear[ 1 ] * near.y + uNear[ 2 ] * near.z + uNear[ 3 ] * near.w;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNear;').replace('iblIrradiance += ambientE;', 'iblIrradiance += ambientE + vNear;'); };
  /** Have the shaders made in the background, so that switching on does not stop the picture. The format of the target is part of a shader: it is the one that the scene is drawn into. */
  async compile(ctx: Ctx) { const r = ctx.renderer, t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), was = r.getRenderTarget(); r.setRenderTarget(t); const jobs = [this.group, ...this.away].map(o => { o.updateMatrixWorld(true); return r.compileAsync(o, ctx.camera, ctx.scene); }); r.setRenderTarget(was); await Promise.all(jobs); t.dispose(); }
  /** On the leaf of the door, so that it turns with it. The place is found by looking at the closed door from outside. */
  private hang(d: Door, model: THREE.Object3D, bulbs: number[][], cy: number) {
    const mv = this.home.movers[d.mover]; if (!mv) return; const node = mv.node, m = this.home.info.movers[d.mover], turn = node.rotation.y; node.rotation.y = 0; node.updateMatrixWorld(true); const eye = new THREE.Vector3(m.center[0], d.p.y + 1.50, m.center[2]).addScaledVector(d.n, 0.8), ray = new THREE.Raycaster(eye, d.n.clone().negate(), 0, 1.4), hit = ray.intersectObject(node, true)[0];
    if (hit) { const at = hit.point.clone().setY(hit.point.y - cy).addScaledVector(d.n, 0.004), o = this.dress(model, bulbs, at.clone().addScaledVector(d.n, 0.25).setY(at.y - 0.3), 1, true); o.position.copy(node.worldToLocal(at.clone())); o.rotation.y = Math.atan2(d.n.x, d.n.z); node.add(o); this.away.push(o); this.wreaths++; const c = at.clone().setY(at.y + cy).addScaledVector(d.n, 0.20), u = new THREE.Vector3(d.n.z, 0, -d.n.x); this.all.push({ a: c.clone().addScaledVector(u, -0.17), b: c.clone().addScaledVector(u, 0.17), out: d.n.clone(), back: 0.1, step: 0, lm: 0.4 * bulbs.length * MINI.lm / 0.34 /* most of it goes into the room and the twigs */ }); }
    node.rotation.y = turn; node.updateMatrixWorld(true);
  }
  /** For the tests. */ owns(o: THREE.Object3D) { for (let q: THREE.Object3D | null = o; q; q = q.parent) if (q === this.group || this.away.includes(q)) return true; return false; }
  private look: Xmas = 'warm';
  /** Bulbs along a run, clipped on one by one at the eaves and hanging in bows from a rail. */
  private string(r: Run) {
    const d = r.b.clone().sub(r.a), len = d.length(), u = d.clone().divideScalar(len), kind = r.kind === 'rail' ? MINI : BIG, n = Math.max(1, Math.round(len / kind.step)), step = len / n, wire: THREE.Vector3[] = []; const down = new THREE.Vector3(0, r.kind === 'ridge' ? 1 : -1, 0), seed = r.a.x * 7.1 + r.a.z * 3.3;
    const at = (s: number) => { const p = r.a.clone().addScaledVector(u, s); r.lay?.(p); const c = r.clip || step, f = r.clip ? (s / c) % 1 : ((s / c + 0.5) % 1); p.y -= 4 * r.sag * f * (1 - f); return p; };
    for (let i = 0; i < n; i++) { const p = at((i + 0.5) * step), t = seed + i, dir = down.clone().addScaledVector(r.out, 0.35 + 0.25 * (hash(t) - 0.5)).addScaledVector(u, 0.22 * (hash(t + 0.37) - 0.5)); if (r.kind === 'rail') dir.addScaledVector(u, 1.2 * (hash(t + 0.71) - 0.5)).addScaledVector(r.out, 0.8 * hash(t + 0.13)); this.bulbs.push({ p, d: dir.normalize(), size: kind.size, lm: kind.lm, k: i }); }
    const m = r.clip ? Math.ceil(len / 0.10) : n * 4; for (let i = 0; i <= m; i++) wire.push(at(len * i / m)); const line: Line = { a: r.a.clone().addScaledVector(down, r.kind === 'rail' ? r.sag * 0.66 : 0.03).addScaledVector(r.out, 0.012), b: r.b.clone().addScaledVector(down, r.kind === 'rail' ? r.sag * 0.66 : 0.03).addScaledVector(r.out, 0.012), out: r.out, back: r.back, step, lm: kind.lm / step }; this.all.push(line); this.lineOf.set(r, line); return wire;
  }
  /** Round and round a post. */
  private wrap(p: Post) {
    const h = p.b.y - p.a.y, c = p.r + 0.004, rad = (a: number) => { const x = Math.abs(Math.cos(a)), y = Math.abs(Math.sin(a)); return Math.min(c / Math.max(x, y), c * 1.32); }, turns = Math.max(3, Math.round(h / 0.17)), around = turns * 2 * Math.PI, per = 2 * Math.PI * c * 1.15, len = Math.hypot(turns * per, h), n = Math.round(len / POST.step), wire: THREE.Vector3[] = [];
    const at = (t: number) => { const a = t * around, q = rad(a); return new THREE.Vector3(p.a.x + Math.cos(a) * q, p.a.y + h * t, p.a.z + Math.sin(a) * q); }; for (let i = 0; i <= turns * 12; i++) wire.push(at(i / (turns * 12)));
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, a = t * around; this.bulbs.push({ p: at(t), d: new THREE.Vector3(Math.cos(a), 0.7 * (hash(i + p.a.x) - 0.4), Math.sin(a)).normalize(), size: POST.size, lm: POST.lm, k: i }); }
    this.all.push({ a: p.a.clone(), b: p.b.clone(), out: null, back: 99, step: 0, lm: n * POST.lm / h }); return wire;
  }
  /** One draw for many bulbs. A bulb smaller than a pixel is drawn as big as one and dimmer by as much, so that it neither flickers nor gets lost. */
  private lamp(list: Bulb[], tiny = false) {
    const g = bulbShape(tiny), m = new THREE.InstancedMesh(g, this.bulbMaterial(), list.length), q = new THREE.Quaternion(), down = new THREE.Vector3(0, -1, 0); g.setAttribute('glow', new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4), 4));
    list.forEach((b, i) => m.setMatrixAt(i, new THREE.Matrix4().compose(b.p, q.setFromUnitVectors(down, b.d), new THREE.Vector3(b.size, b.size, b.size)))); m.computeBoundingSphere(); m.castShadow = m.receiveShadow = false; m.name = 'bulbs'; m.userData = { wire: false }; this.lamps.push({ m, list }); this.free.push(g, m);
    const f = new THREE.InstancedBufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); f.setIndex([0, 1, 2, 0, 2, 3]); f.setAttribute('glow', g.attributes.glow); f.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(b => [...b.p.clone().addScaledVector(b.d, 0.034 * b.size).toArray(), b.size])), 4)); f.instanceCount = list.length; f.boundingSphere = m.boundingSphere;
    const h = new THREE.Mesh(f, this.haloMaterial()); h.renderOrder = 7; h.name = 'halos'; h.userData = { wire: false }; h.castShadow = false; m.add(h); this.free.push(f); return m;
  }
  private halo?: THREE.ShaderMaterial; private uHalo = { value: 0 }; private uGlare = { value: 0 };
  /** The soft shine round a bulb, as the eye and the lens make it: a small picture that faces the camera. */
  private haloMaterial() {
    if (this.halo) return this.halo; this.halo = new THREE.ShaderMaterial({ name: 'halo', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uHalo: this.uHalo, uPx: this.px },
      vertexShader: /* glsl */`attribute vec4 glow, at; uniform float uHalo, uPx; varying vec2 vQ; varying vec3 vC; void main() { vec4 v = modelViewMatrix * vec4( at.xyz, 1.0 ); float r = 0.030 + 0.075 * at.w, z = max( - v.z, 0.01 ), m = 3.2 * uPx * z, k = max( r, m ); vQ = position.xy; vC = glow.rgb * glow.rgb / max( glow.r, max( glow.g, glow.b ) ) * uHalo * mix( 1.0, r / k, 0.6 ) * smoothstep( 0.15, 0.6, z ); v.xy += position.xy * k; v.xyz *= 1.0 - min( 0.05, 0.3 * z ) / z; gl_Position = projectionMatrix * v; }`,
      fragmentShader: /* glsl */`varying vec2 vQ; varying vec3 vC; void main() { float d = dot( vQ, vQ ); if ( d > 1.0 ) discard; float f = 1.0 - d; gl_FragColor = vec4( vC * ( f * f * 0.22 + 0.78 * f * f * exp( - 9.0 * d ) ), 1.0 ); }` }); this.free.push(this.halo); return this.halo;
  }
  /** A camera that is open for the night shows bare bulbs as white holes. They are held at a little over white, so that their colour stays, and the halo gets its share of the same exposure (the outdoor reading of engine/eye.ts, roughly). */
  expose(c: Conditions) {
    const L = c.light, lum = (q: THREE.Color) => 0.2126 * q.r + 0.7152 * q.g + 0.0722 * q.b, E = Math.max(1e-4, Math.PI * (0.45 * lum(L.sky[0]) + 0.14 * (lum(L.sky[1]) + lum(L.sky[2]) + lum(L.sky[3]) + lum(L.sky[4]))) + lum(L.sun) * (0.3 + 0.35 * L.sunDir.y)), dark = Math.max(0, Math.log2(3.4 / E)), e = 2 ** (Math.log2(Math.PI / E) - 0.09 * Math.min(dark, 3) - 0.25 * Math.max(0, dark - 3) + KEEPS * (L.ambient ?? 0)), f = this.on.value, colour = this.pal !== WARM;
    this.uGlare.value = f * Math.min(GLARE, (colour ? 1.7 : 2.6) / e); this.uHalo.value = f * Math.min(GLARE * 0.10, (colour ? 0.62 : 0.5) / e);
  }
  private bulb?: THREE.Material;
  private bulbMaterial() {
    if (this.bulb) return this.bulb; const base = new THREE.MeshStandardMaterial({ name: 'bulb', roughness: 0.2, metalness: 0 }); base.userData.noWeather = true; this.free.push(base); own(this.mats);
    this.bulb = lit(base, 3, undefined, { key: 'xmas-bulb#' + this.home.design.id, extra: s => {
      s.uniforms.uGlare = this.uGlare; s.uniforms.uPx = this.px;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 glow; attribute float glass; varying vec3 vGlow; varying float vGlass; uniform float uGlare, uPx, uTime;').replace('#include <begin_vertex>', /* glsl */`
        float size = ${R.toFixed(4)} * length( instanceMatrix[ 1 ].xyz ), k = max( 1.0, 0.62 * uPx * - ( modelViewMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).z / size ); const vec3 mid = vec3( 0.0, -0.034, 0.0 );
        vec3 transformed = mid + ( position - mid ) * k; vGlass = glass; vGlow = glow.rgb * uGlare / ( k * k ) * ( 1.0 + 0.05 * sin( uTime * ( 0.35 + 0.25 * fract( glow.a * 7.3 ) ) + glow.a * 6.283 ) );`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGlow; varying float vGlass;').replace('#include <color_fragment>', '#include <color_fragment>\n{ float top = max( vGlow.r, max( vGlow.g, vGlow.b ) ); diffuseColor.rgb = mix( vec3( 0.02, 0.035, 0.025 ), top > 0.0 ? mix( vec3( 0.55 ), vGlow / top, 0.75 ) * 0.7 : vec3( 0.5 ), vGlass ); }')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float f = abs( dot( normalize( normal ), normalize( vViewPosition ) ) ); totalEmissiveRadiance += vGlow * vGlass * ( 0.55 + 0.75 * f * f ); }');
    } }); own(null); return this.bulb;
  }
  /** Put the colours in. */
  paint(look: Xmas) {
    this.look = look; this.pal = look === 'colour' ? COLOURS : WARM; for (const { m, list } of this.lamps) { const a = m.geometry.attributes.glow as THREE.InstancedBufferAttribute; list.forEach((b, i) => { const c = this.pal[b.k % 4], l = 0.92 + 0.16 * hash(i * 1.3); a.setXYZW(i, c.r * l, c.g * l, c.b * l, hash(i * 3.1)); }); a.needsUpdate = true; }
    const A = strings.uStrA.value, B = strings.uStrB.value, O = strings.uStrO.value, box = new THREE.Box3(); this.lines = (this.much === 'low' ? this.all : [...this.all].sort((p, q) => worth(q) - worth(p))).slice(0, STRINGS); this.lines.forEach((l, i) => { const d = l.b.clone().sub(l.a), n = d.length(); d.divideScalar(n); A.set([l.a.x, l.a.y, l.a.z, n], i * 4); B.set([d.x, d.y, d.z, l.step], i * 4); O.set([l.out?.x ?? 0, l.out?.z ?? 0, l.back, l.lm * LUX / (4 * Math.PI)], i * 4); box.expandByPoint(l.a).expandByPoint(l.b); }); if (!box.isEmpty()) box.expandByScalar(7); strings.uStrLo.value.copy(box.min); strings.uStrHi.value.copy(box.max);
  }
  /** The light on everything round about, 0 to 1. */
  shine(k: number) { const m = mix(this.pal); strings.uStrMean.value.set(m.r, m.g, m.b).multiplyScalar(k); this.pal.forEach((c, i) => strings.uStrPal.value.set([c.r * k, c.g * k, c.b * k], i * 3)); }
  /** The light on the tree's own needles; it shows at any hour. */
  near(f: number) { this.pal.forEach((c, i) => this.uPal.value.set([c.r * f, c.g * f, c.b * f], i * 3)); }
  size(ctx: Ctx) { this.px.value = 2 * Math.tan(ctx.camera.fov * Math.PI / 360) / Math.max(1, ctx.renderer.getDrawingBufferSize(size).y); }
  /** What hangs on moving parts of the home is not in our group. */
  visible(v: boolean) { for (const o of this.away) o.visible = v; }
  dispose() { for (const o of this.away) o.removeFromParent(); for (const f of this.free) f.dispose(); forgetMaterials(this.mats); this.group.removeFromParent(); }
}
const size = new THREE.Vector2();
/** More strings than can light other things: those that give most do. */
const worth = (l: Line) => l.lm * l.a.distanceTo(l.b) * (l.yard ? 3 : l.out && l.out.z < -0.5 ? 0.6 : 1);
/** A bulb hanging from the origin: a dark socket and the glass, both turned. */
function bulbShape(tiny = false) {
  const ring = (p: number[][], glass: number) => ({ p, glass }), S = tiny ? 4 : 6, pos: number[] = [], nor: number[] = [], part: number[] = [], idx: number[] = [];
  for (const { p, glass } of [ring([[0, 0.004], [0.0085, 0.002], [0.0088, -0.016], [0.0070, -0.018]], 0), ring([[0.0070, -0.016], [0.0118, -0.024], [R, -0.032], [0.0098, -0.042], [0.0052, -0.050], [0, -0.054]].filter((_, i) => !tiny || i % 2 < 1 || i === 5), 1)].slice(tiny ? 1 : 0)) {
    const base = pos.length / 3; p.forEach(([r, y], i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], nx = -(b[1] - a[1]), ny = b[0] - a[0], l = Math.hypot(nx, ny); for (let s = 0; s <= S; s++) { const t = s / S * 2 * Math.PI, c = Math.cos(t), z = Math.sin(t); pos.push(r * c, y, r * z); nor.push(nx / l * c, ny / l, nx / l * z); part.push(glass); } });
    for (let i = 0; i + 1 < p.length; i++) for (let s = 0; s < S; s++) { const a = base + i * (S + 1) + s, b = a + S + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('glass', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(idx); return g;
}
/** Thin cables along these lines, four-sided, in one mesh. */
function tubes(lines: THREE.Vector3[][], r: number) {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(1, 0, 0);
  for (const l of lines) l.forEach((p, i) => { t.copy(l[Math.min(l.length - 1, i + 1)]).sub(l[Math.max(0, i - 1)]).normalize(); a.crossVectors(t, Math.abs(t.y) > 0.95 ? side : up).normalize(); b.crossVectors(t, a); const n = pos.length / 3; for (let k = 0; k < 4; k++) { const c = Math.cos(k * Math.PI / 2), s = Math.sin(k * Math.PI / 2), x = a.x * c + b.x * s, y = a.y * c + b.y * s, z = a.z * c + b.z * s; pos.push(p.x + x * r, p.y + y * r, p.z + z * r); nor.push(x, y, z); if (i) { const m = (k + 1) % 4; idx.push(n - 4 + k, n - 4 + m, n + k, n - 4 + m, n + m, n + k); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
