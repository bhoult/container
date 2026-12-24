// Puts the modules together and runs the frame. Owned by the integrator: ask before changing.
import * as THREE from 'three';
import { initLoaders } from './engine-assets';
import { loadLibrary } from './engine/library';
import { shared } from './engine/lighting';
import { Post } from './engine/post';
import { RoomProbes } from './engine/probes';
import { Wire } from './engine/wireframe';
import { compileScene } from './engine/compile';
import { streamAhead, streamSharp } from './engine/stream';
import { QualityControl } from './engine/quality';
import { Home } from './house/home';
import { Atmosphere } from './world/atmosphere';
import { Precipitation } from './world/weather';
import { loadWorld } from './world/world';
import { Director } from './camera/director';
import { DEFAULTS, type Ctx, type Pin, type PrecipitationLike, type State, type WireLike, type WorldLike } from './state';

export class App {
  state: State = { ...DEFAULTS }; renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(50, 1, 0.05, 6000);
  post: Post; probes: RoomProbes; home: Home | null = null; world: WorldLike | null = null; air: Atmosphere; falling: PrecipitationLike; director: Director; wire: Wire; quality: QualityControl; ctx: Ctx; pinned = false; paused = false; frames = 0; lightAge = 1e9;
  private subs = new Map<string, Set<(v?: any) => void>>(); private last = 0; private relit = false; private probeWait = 0; private busy: Promise<unknown> = Promise.resolve();
  constructor(public canvas: HTMLCanvasElement) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false; r.debug.checkShaderErrors = import.meta.env.DEV; /* asking the driver for errors makes the page wait for it */ initLoaders(r);
    this.ctx = { renderer: r, scene: this.scene, camera: this.camera, canvas, state: this.state, home: () => this.home, world: () => this.world, quality: () => this.quality.level, on: (w, f) => { let s = this.subs.get(w); if (!s) this.subs.set(w, s = new Set()); s.add(f); return () => s!.delete(f); }, emit: (w, v) => this.subs.get(w)?.forEach(f => f(v)) };
    this.quality = new QualityControl(this.ctx); this.post = new Post(this.ctx); this.probes = new RoomProbes(r, this.ctx); this.air = new Atmosphere(this.ctx); this.falling = new Precipitation(this.ctx); this.director = new Director(this.ctx); this.director.onCut = () => this.post.snap(); this.wire = new Wire(this.ctx, this.post); this.resize(); addEventListener('resize', () => this.resize());
  }
  async start() { await loadLibrary(); const f = (t: number) => { requestAnimationFrame(f); if (this.paused || this.holding) { this.last = t; return; } if (!this.quality.wants(t)) return; /* the time of a skipped frame counts in the next one */ this.frame(Math.min(0.1, Math.max(0.001, (t - this.last) / 1000))); this.last = t; }; requestAnimationFrame(f); }
  /** A new home or place is in the scene but its shaders are not ready: nothing is drawn, and the canvas keeps its last picture. Drawing would compile every shader one after the other and block the page for seconds. */
  private holding = false; private resized = false;
  private release() { if (!this.holding) return; this.holding = false; if (this.resized) { this.resized = false; this.resize(); } }
  resize() { if (this.holding) { this.resized = true; return; } /* a new size would empty the canvas */ const w = innerWidth, h = innerHeight; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.quality.resize(w, h, this.post); }
  /** Change any part of the state. Resolves when everything it needs has loaded. `snap` skips all crossfades and settles light and exposure (tests, thumbnails). */
  set(change: Partial<State> & Pin = {}, snap = false): Promise<void> { const run = this.busy.then(() => this.apply(change, snap)).finally(() => this.release()); this.busy = run.catch(e => { console.error(e); }); return run; }
  private async apply(change: Partial<State> & Pin, snap: boolean) {
    const { eye, look, fov, ...rest } = change; const before = { ...this.state }; Object.assign(this.state, rest); const s = this.state; const newWorld = !this.world || this.world.biome !== s.biome || !(await (this.world.suits?.(s.design) ?? true)), newHome = s.design !== before.design || (!!s.design && !this.home);
    if (s.design && newHome) { this.ctx.emit('loading', 0); const [home, world] = await Promise.all([Home.load(s.design, f => this.ctx.emit('loading', f * 0.8), this.ctx), newWorld ? loadWorld(this.ctx, s.biome, s.design) : this.world]); this.holding = true; if (this.home) { this.scene.remove(this.home.group); this.home.dispose(); } this.home = home; this.scene.add(home.group); if (newWorld) this.swapWorld(world); this.world?.setHome(home); this.falling.setHome(home); this.director.setHome(home, this.world); this.ctx.emit('home', home); }
    else if (newWorld && (s.design || this.home)) { const world = await loadWorld(this.ctx, s.biome, s.design ?? this.home?.design.id ?? null); this.holding = true; this.swapWorld(world); this.world!.setHome(this.home); this.director.setHome(this.home, this.world); }
    if (s.mode !== before.mode) { this.director.setMode(s.mode); this.ctx.emit('mode', s.mode); } if (s.wire !== before.wire) this.wire.set(s.wire, snap); if (newHome || newWorld) this.wire.refresh();
    // solving the light takes 40 to 95 ms: only when something changed that gives light
    const light = snap || newHome || newWorld || (['season', 'weather', 'hour', 'lamps', 'fire'] as const).some(k => s[k] !== before[k]);
    if (this.world && light) { await this.air.target(s, this.world, snap || newHome || newWorld); if (this.home) await this.home.relight(this.air.conditions.light); this.relit = true; } this.quality.apply(this.post);
    if (eye) { this.pinned = true; this.camera.position.set(...eye); this.camera.lookAt(...(look ?? [0, 1.5, 0])); this.camera.fov = fov ?? 50; this.camera.updateProjectionMatrix(); } else if (rest.mode) this.pinned = false;
    if (snap || newHome || (newWorld && this.world)) { await this.falling.prepare?.(); if (snap && s.wire) await (this.wire as WireLike).ready?.(); await this.settle(snap); } this.ctx.emit('loading', 1); this.ctx.emit('state', this.state);
  }
  private swapWorld(w: WorldLike | null) { if (this.world) { this.scene.remove(this.world.group); this.world.dispose(); } this.world = w; if (w) this.scene.add(w.group); }
  /** Bring reflections, exposure and moving things to rest. The graphics driver sometimes drops draws of a new material without an error; only a repeat a moment later is safe
   *  (BRIEF.md, "Found on the way"), so the reflections are taken again: at once for pictures (`snap`), else little by little while the program runs. */
  private async settle(snap: boolean) {
    if (snap) await this.home?.settled(); // the sun's bounce in its final quality
    // all shaders first and in the background, where the driver compiles them side by side; whatever draws before that compiles its own one after the other
    streamAhead(this.scene, this.camera, this.quality.height); await compileScene(this.renderer, this.scene, this.camera, this.post.composer.inputBuffer, f => this.ctx.emit('loading', 0.8 + 0.15 * f));
    this.air.update(0); this.world?.update(0.016, this.air.conditions); this.home?.update(0.016, this.camera, this.air.conditions);
    const rest = () => new Promise<void>(f => setTimeout(f)); // lets the page answer between two heavy steps; the canvas keeps the old picture meanwhile
    const reflect = async () => { if (!this.home) return; this.probes.request(this.home.rooms, this.camera.position); while (this.probes.pending) { this.probes.step(this.scene); await rest(); } };
    await reflect(); if (snap) { await new Promise(f => setTimeout(f, 120)); await reflect(); } else { this.relit = true; this.probeWait = 0; }
    // textures as sharp as this view needs them, drawn beside the canvas; the rest comes while the program runs
    if (!this.state.wire) await streamSharp(snap ? 2500 : 1500, this.scene, this.camera, this.quality.height, () => { const r = this.renderer; this.camera.updateMatrixWorld(); r.setRenderTarget(this.post.composer.inputBuffer); r.render(this.scene, this.camera); r.setRenderTarget(null); });
    await rest(); this.post.snap(); for (let i = 0; i < (snap ? 12 : 5); i++) this.frame(0.016); // in one go: nobody sees exposure and antialiasing settle
  }
  frame(dt: number) {
    this.frames++; this.renderer.info.reset(); shared.time.value += dt; this.quality.tick(dt, this.post); if (!this.pinned) this.director.update(dt); this.camera.updateMatrixWorld(); const moving = this.air.update(dt), c = this.air.conditions;
    if (moving && this.home) { void this.home.relight(c.light); this.relit = true; this.probeWait = 0; } if (this.relit && !moving && this.home && ++this.probeWait > 3) { this.probes.request(this.home.rooms, this.camera.position); this.relit = false; }
    shared.wet.value = c.wet; shared.snow.value = c.snow; this.world?.update(dt, c); this.falling.update(dt, c); this.home?.update(dt, this.camera, c); if (this.probes.pending && this.frames % 3 === 0 && !this.state.wire) this.probes.step(this.scene); this.wire.update(dt); if (!this.wire.render(dt)) this.post.render(dt);
  }
}
