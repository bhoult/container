// Puts the modules together and runs the frame. Owned by the integrator: ask before changing.
import * as THREE from 'three';
import { initLoaders } from './engine-assets';
import { loadLibrary } from './engine/library';
import { shared } from './engine/lighting';
import { Post } from './engine/post';
import { RoomProbes } from './engine/probes';
import { Wire } from './engine/wireframe';
import { type Go, roomsSeen, Staging, thrift, type View } from './engine/staging';
import { Warmup, type Wish } from './engine/warmup';
import { streamAhead, streamSharp } from './engine/stream';
import { holdQuality, QualityControl } from './engine/quality';
import { Home } from './house/home';
import { Atmosphere } from './world/atmosphere';
import { Precipitation } from './world/weather';
import { loadWorld } from './world/world';
import { Director } from './camera/director';
import { Christmas } from './extras/xmas';
import { Parking } from './extras/parking';
import { DEFAULTS, type Ctx, type ExtraLike, type Pin, type PrecipitationLike, type State, type WireLike, type WorldLike } from './state';

/** How a change arrives. false: with crossfades. true: everything settled and complete, for pictures and tests. 'view': settled as far as the present view and the first seconds of the tour show it; the rest follows. 'ahead': only loaded and lit, by prepare(). */
export type Snap = boolean | 'view' | 'ahead';
/** Opened by the picture and measuring tools (`?noui`), not by a visitor. */
const PICTURES = (q => q.has('noui') && !q.has('stream'))(new URLSearchParams(location.search));
export class App {
  state: State = { ...DEFAULTS }; renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(50, 1, 0.05, 6000);
  post: Post; probes: RoomProbes; staging: Staging; home: Home | null = null; world: WorldLike | null = null; air: Atmosphere; falling: PrecipitationLike; director: Director; wire: Wire; quality: QualityControl; ctx: Ctx; /** what a visitor adds to a home: the cars' place first, since lights may hang on it */ extras: ExtraLike[]; pinned = false; paused = false; /** who keeps the view still for a while besides `paused`, which opening and loading switch: the building plans, a picture being saved */ rests = new Set<string>(); frames = 0; lightAge = 1e9;
  private subs = new Map<string, Set<(v?: any) => void>>(); private last = 0; private relit = false; private probeWait = 0; private busy: Promise<unknown> = Promise.resolve();
  constructor(public canvas: HTMLCanvasElement) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false; r.debug.checkShaderErrors = import.meta.env.DEV; /* asking the driver for errors makes the page wait for it */ thrift(r.getContext() as WebGL2RenderingContext); initLoaders(r, true);
    this.ctx = { renderer: r, scene: this.scene, camera: this.camera, canvas, state: this.state, home: () => this.home, world: () => this.world, quality: () => this.quality.level, on: (w, f) => { let s = this.subs.get(w); if (!s) this.subs.set(w, s = new Set()); s.add(f); return () => s!.delete(f); }, emit: (w, v) => this.subs.get(w)?.forEach(f => f(v)) };
    this.quality = new QualityControl(this.ctx); this.post = new Post(this.ctx); this.probes = new RoomProbes(r, this.ctx); this.staging = new Staging(r, this.scene, this.camera); this.air = new Atmosphere(this.ctx); this.falling = new Precipitation(this.ctx); this.director = new Director(this.ctx); this.director.onCut = () => this.post.snap(); this.wire = new Wire(this.ctx, this.post); this.extras = [new Parking(this.ctx), new Christmas(this.ctx, this.director as never)]; for (const e of this.extras) this.scene.add(e.group); this.resize(); addEventListener('resize', () => this.resize());
  }
  async start() { await loadLibrary(); const f = (t: number) => { requestAnimationFrame(f); if (this.paused || this.holding || this.rests.size) { this.last = t; return; } if (!this.quality.wants(t)) return; /* the time of a skipped frame counts in the next one */ this.frame(Math.min(0.1, Math.max(0.001, (t - this.last) / 1000))); this.last = t; }; requestAnimationFrame(f); if (Warmup.wanted()) this.warmup = new Warmup(this); }
  /** A new home or place is in the scene but its shaders are not ready: nothing is drawn, and the canvas keeps its last picture. Drawing would compile every shader one after the other and block the page for seconds. */
  private holding = false; private resized = false;
  private release() { if (!this.holding) return; this.holding = false; if (this.resized) { this.resized = false; this.resize(); } }
  resize() { if (this.holding) { this.resized = true; return; } /* a new size would empty the canvas */ const w = innerWidth, h = innerHeight; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.quality.resize(w, h, this.post); }
  /** Change any part of the state. Resolves when everything it needs has loaded. `snap` skips all crossfades and settles light and exposure (tests, thumbnails). */
  set(change: Partial<State> & Pin = {}, snap: Snap = false): Promise<void> {
    this.warmup?.stop(); const w = this.waiting; if (w && !snap && !change.eye) { Object.assign(w.change, change); return w.run; } // quick clicks: what has not begun yet goes straight to the last wish
    const job = { change: { ...change }, run: null as unknown as Promise<void> }; job.run = this.busy.then(() => { if (this.waiting === job) this.waiting = null; return this.apply(job.change, snap); }).finally(() => this.release()); this.waiting = snap || change.eye ? null : job; this.busy = job.run.catch(e => { console.error(e); }); return job.run;
  }
  /** While the slider for the ambient light moves: at once, without the work of a change. */
  dim(stops: number) { this.state.ambient = stops; this.air.ambient(stops); }
  private waiting: { change: Partial<State> & Pin; run: Promise<void> } | null = null;
  /** This will probably be opened next: it is loaded quietly while the gallery shows. */
  expect(w: Wish) { this.warmup?.expect(w); }
  warmup: Warmup | null = null; private early: { w: Wish; home: Promise<Home>; world: Promise<WorldLike> | null } | null = null; /** The home in the scene has never been shown and is not settled. */ private raw = false; /** The shaders of a whole home and place are there. */ private ripe = false;
  /** Behind the gallery (engine/warmup.ts), in small steps with `go` asked between them: first the shaders, with this home and place; after that only the loading. What is there by the time it ends serves set(). True when there is nothing left to do. */
  prepare(w: Wish, go: Go): Promise<boolean> {
    const run = this.busy.then(async () => {
      if (!this.ripe) {
        if (!this.home) { this.quality.apply(this.post); if (!(await this.staging.rehearse(() => this.post.render(0), go))) return false; this.post.snap(); if (!(await this.begin(w, go))) return false; await this.apply({ ...w, mode: 'gallery' }, 'ahead'); if (!(await go())) return false; }
        if (!(await this.staging.gently(this.post.composer.inputBuffer, go))) return false; const c = this.air.conditions; // shadows and moving things have shaders of their own
        for (const f of [() => this.air.update(0), () => this.world?.update(0.016, c), () => this.home?.update(0.016, this.camera, c)]) { f(); if (!(await go())) return false; } if (!(await this.probes.stock(16, go))) return false; this.ripe = true;
      }
      if (this.state.design === w.design && this.world?.biome === w.biome) return true; if (!(await this.begin(w, go))) return false; const e = this.early!, h = await e.home, land = await e.world; return !!(await this.staging.ahead([h.group, ...(land ? [land.group] : [])], this.post.composer.inputBuffer, go));
    }).finally(() => this.release()); this.busy = run.catch(() => {}); return run;
  }
  /** Start loading and wait as long as `go` allows; it goes on by itself after that. */
  private async begin(w: Wish, go: Go) {
    const e = this.early; if (e?.w.design !== w.design || e?.w.biome !== w.biome) { this.early = null; this.drop(e); this.early = { w, home: Home.load(w.design!, f => this.loaded(w.design!, f), this.ctx), world: this.world?.biome === w.biome ? null : loadWorld(this.ctx, w.biome, w.design) }; }
    let there = false, bad: unknown; void Promise.all([this.early!.home, this.early!.world]).catch(x => { bad = x; }).finally(() => { there = true; }); while (!there) { await new Promise(f => setTimeout(f, 30)); if (!(await go())) return false; } if (bad) { this.early = null; throw bad; } return true;
  }
  private drop(e: App['early'], home = true, world = true) { if (home) e?.home.then(x => x.dispose(), () => {}); if (world) e?.world?.then(x => x.dispose(), () => {}); }
  private loaded(design: string, f: number) { if (this.state.design === design) this.along(0, f); }
  /** How far opening has come, for the sign in the interface: files, light, shaders, reflections. Shares of the time as measured: on the first visit the shaders take most of it. */
  private along(part: 0 | 1 | 2 | 3, f: number) { const to = this.ripe ? [0.4, 0.55, 0.65, 1] : [0.15, 0.22, 0.86, 1], from = part ? to[part - 1] : 0; this.ctx.emit('loading', from + (to[part] - from) * Math.min(1, f)); }
  /** A home, a place or both: those that prepare() has begun, if they are the right ones. */
  private fetch(s: State, home: boolean, world: boolean): Promise<[Home | null, WorldLike | null]> {
    const e = this.early, design = s.design, mine = home && e?.w.design === design, here = world && !!e?.world && e.w.biome === s.biome; this.early = null; this.drop(e, !mine, !here); const fresh = () => loadWorld(this.ctx, s.biome, design ?? this.home?.design.id ?? null);
    const load = () => Home.load(design!, f => this.loaded(design!, f), this.ctx);
    return Promise.all([mine ? e!.home.then(h => { if ((h as { whole?: boolean }).whole !== false) return h; h.dispose(); return load(); }) /* some of its files did not arrive */ : home ? load() : null, here ? e!.world!.then(async w => { if ((await w.suits?.(design)) ?? true) return w; w.dispose(); return fresh(); }) : world ? fresh() : null]);
  }
  private async apply(change: Partial<State> & Pin, snap: Snap) {
    const { eye, look, fov, ...rest } = change; const before = { ...this.state }; if (rest.design !== undefined && rest.design !== before.design) rest.finish ??= ''; Object.assign(this.state, rest); const s = this.state; const newWorld = !this.world || this.world.biome !== s.biome || !(await (this.world.suits?.(s.design) ?? true)), newHome = s.design !== before.design || (!!s.design && (this.home?.design.id !== s.design || (!!rest.design && !this.home.whole))); // also after a failed or incomplete download
    const mark = (n: string) => performance.mark('open:' + n); /* tools/perf.mjs load prints these */ mark('start');
    if (s.design && newHome) { this.ctx.emit('loading', 0); const [home, world] = await this.fetch(s, true, newWorld); if (!home) return; s.finish = await home.finishes.wear(s.finish, true); mark('loaded'); this.along(1, 0); this.holding = true; if (this.home) { this.scene.remove(this.home.group); this.home.dispose(); } this.home = home; this.scene.add(home.group); if (newWorld) this.swapWorld(world); this.fit(); this.ctx.emit('home', home); }
    else if (newWorld && (s.design || this.home)) { const [, world] = await this.fetch(s, false, true); this.holding = true; this.swapWorld(world); this.fit(false); }
    const parked = !newHome && !newWorld && !!this.home && !!this.world && s.parking !== before.parking; if (parked) { this.holding = true; this.fit(); }
    if (this.home && !newHome && s.finish !== before.finish) { s.finish = await this.home.finishes.wear(s.finish, !!snap); this.relit = true; this.probeWait = 0; }
    if (s.mode !== before.mode) { this.director.setMode(s.mode); this.ctx.emit('mode', s.mode); } if (s.wire !== before.wire) this.wire.set(s.wire, !!snap); const fresh = !!this.world && (newHome || newWorld || parked || this.raw); if (fresh || s.xmas !== before.xmas || s.xmasLevel !== before.xmasLevel) { /* a home opens without its lights or cars when a file of theirs does not arrive */ await Promise.all(this.extras.map(e => e.show(s, !!snap || fresh).catch(x => { console.warn('extras', x); this.ctx.emit('missing', null); }))); this.relit = true; this.probeWait = 0; } if (fresh && snap !== 'ahead') this.wire.refresh();
    this.air.ambient(s.ambient, !!snap || fresh);
    // solving the light takes 40 to 95 ms: only when something changed that gives light
    const light = snap === true || fresh || (['season', 'weather', 'hour', 'lamps', 'fire'] as const).some(k => s[k] !== before[k]);
    if (this.world && light) { await this.air.target(s, this.world, !!snap || fresh); if (this.home) await this.home.relight(this.air.conditions.light); this.relit = true; } this.quality.apply(this.post); mark('light');
    if (eye) { this.pinned = true; this.camera.position.set(...eye); this.camera.lookAt(...(look ?? [0, 1.5, 0])); this.camera.fov = fov ?? 50; this.camera.updateProjectionMatrix(); } else if (snap === 'view' && (newHome || this.raw) && this.home) { const p = this.director.heroPose(this.home); this.pinned = true; this.camera.position.copy(p.eye); this.camera.lookAt(p.look); this.camera.fov = p.fov; this.camera.updateProjectionMatrix(); } else if (rest.mode) this.pinned = false;
    this.raw = snap === 'ahead'; if (this.raw) return;
    if (snap || fresh) { await this.falling.prepare?.(); mark('snow'); if (snap && s.wire) await (this.wire as WireLike).ready?.(); if (snap === 'view' && !fresh) { this.post.snap(); for (let i = 0; i < 5; i++) this.frame(0.016); } else await this.settle(snap, mark); if (this.home) this.ripe = true; mark('settled'); } this.ctx.emit('loading', 1); this.ctx.emit('state', this.state);
  }
  /** The land makes room for the home and what was added to it, and the tour is planned round both. */
  private fit(rain = true) { const h = this.home, w = this.world; w?.setHome(h); for (const e of this.extras) e.setHome(h, w); if (rain) this.falling.setHome(h); this.director.setHome(h, w); }
  private swapWorld(w: WorldLike | null) { if (this.world) { this.scene.remove(this.world.group); this.world.dispose(); } this.world = w; if (w) this.scene.add(w.group); }
  /** Bring reflections, exposure and moving things to rest. The graphics driver sometimes drops draws of a new material without an error; only a repeat a moment later is safe
   *  (BRIEF.md, "Found on the way"), so the reflections are taken again: at once for pictures (`snap`), else little by little while the program runs. */
  private async settle(snap: Snap, mark: (n: string) => void) {
    if (snap === true && PICTURES) await this.home?.settled(); // the sun's bounce in its final quality; visitors do not wait for it, it comes by itself a few seconds later
    // all shaders first and in the background, where the driver compiles them side by side; whatever draws before that compiles its own one after the other
    const target = this.post.composer.inputBuffer, home = this.home, step = (f: number) => this.along(2, f), rest = () => new Promise<void>(f => setTimeout(f)); // lets the page answer between two heavy steps; the canvas keeps the old picture meanwhile
    streamAhead(this.scene, this.camera, this.quality.height); let rooms = home?.rooms ?? [];
    const ready = this.staging.compile(target, snap !== 'view', step);
    if (snap === 'view' && home) { // reflections first for the rooms one sees into now and in the first seconds of the tour, if that is planned in time
      const into = await roomsSeen(this.renderer, home.group, this.camera, this.views()), plan = await Promise.race([this.director.ready.then(() => (this.state.mode === 'tour' ? this.director.preview(10, 15) : [])), ready.then(() => [] as View[])]);
      if (plan.length) for (const k of await roomsSeen(this.renderer, home.group, this.camera, plan)) into.add(k); const lead = new Set([...into].map(k => home.rooms[k]?.peers[0])); rooms = home.rooms.filter(r => lead.has(r)); }
    await ready; mark('programs');
    this.air.update(0); this.world?.update(0.016, this.air.conditions); home?.update(0.016, this.camera, this.air.conditions);
    const reflect = async () => { if (!home) return; this.probes.request(rooms, this.camera.position); const n = this.probes.pending; while (this.probes.pending) { this.probes.step(this.scene, 2); this.along(3, 0.7 * (1 - this.probes.pending / n)); await rest(); } };
    mark('updated'); await reflect(); mark('reflections'); if (snap === true) { await new Promise(f => setTimeout(f, 120)); await reflect(); } else { this.relit = true; this.probeWait = 0; }
    // textures as sharp as this view needs them, drawn beside the canvas; the rest comes while the program runs
    if (!this.state.wire) await streamSharp(snap === true ? 2500 : 1500, this.scene, this.camera, this.quality.height, () => { const r = this.renderer; this.camera.updateMatrixWorld(); r.setRenderTarget(this.post.composer.inputBuffer); r.render(this.scene, this.camera); r.setRenderTarget(null); });
    mark('sharp'); await rest(); this.post.snap(); for (let i = 0; i < (snap ? 12 : 5); i++) this.frame(0.016); // in one go: nobody sees exposure and antialiasing settle
  }
  /** Where the viewer may look at once: ahead on the tour, all round when he holds the camera or stands in a room. */
  private views(): View[] { const c = this.camera, e = new THREE.Euler().setFromQuaternion(c.quaternion, 'YXZ'), p = c.position, all = this.state.mode !== 'tour' || !!this.home?.rooms.some(r => p.x > r.lo.x && p.x < r.hi.x && p.y > r.lo.y && p.y < r.hi.y && p.z > r.lo.z && p.z < r.hi.z); return Array.from({ length: all ? 6 : 1 }, (_, i) => ({ x: p.x, y: p.y, z: p.z, yaw: e.y + i * Math.PI / 3, pitch: i ? 0 : e.x, fov: i ? 60 : c.fov })); }
  frame(dt: number) {
    this.frames++; this.renderer.info.reset(); shared.time.value += dt; this.quality.tick(dt, this.post); if (!this.pinned) this.director.update(dt); this.camera.updateMatrixWorld(); const moving = this.air.update(dt), c = this.air.conditions;
    if (moving && this.home) { void this.home.relight(c.light); this.relit = true; this.probeWait = 0; } if (this.home?.finishes.update(dt)) { this.relit = true; this.probeWait = 0; } if (this.relit && !moving && this.home && ++this.probeWait > 3) { this.probes.request(this.home.rooms, this.camera.position); this.relit = false; }
    shared.wet.value = c.wet; shared.snow.value = c.snow; this.world?.update(dt, c); this.falling.update(dt, c); this.home?.update(dt, this.camera, c); for (const e of this.extras) e.update(dt, c); if (this.probes.pending || this.staging.left) holdQuality(0.5); /* one-time work after opening says nothing about the card */ if (this.probes.pending && this.frames % 2 === 0 && !this.state.wire) this.probes.step(this.scene, 1); this.wire.update(dt); if (!this.wire.render(dt)) this.post.render(dt); if (this.staging.left) this.staging.tick(this.post.composer.inputBuffer);
  }
}
