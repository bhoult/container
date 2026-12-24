// Who holds the camera: the tour, a trip somewhere, or the viewer. The viewer can take it at any moment by just dragging, scrolling or pressing a
// key; it then stays exactly where it is and becomes theirs. `play()` flies it back onto the tour through doors, not walls.
// Planning (tour, trips) happens in nav-worker.ts; collision on this thread in wasm (`Walker`).
import * as THREE from 'three';
import { wasmReady, type Home } from '../house/home';
import type { Ctx, DirectorLike, Mode, TourStop, WorldLike } from '../state';
import { Walker } from '../wasm/core.js';
import { Controls, type Wish } from './controls';
import { circle, fitFov, flat, look, pose, smooth, Track, wrap, type Pose } from './track';

const EYE = 1.55, D = Math.PI / 180, IN_FOV = 62, OUT_FOV = 50, OUT = 42, FAR = 110, HIGH = 45, CLEAR = 0.35;
/** A chapter of the tour. `t`: the camera comes into the room; `view`: the moment that shows it best (both 0..1). `again`: another walk through a room with a chapter of its own; it has no `room`. */
export interface Chapter extends TourStop { view: number; again?: boolean }
/** The same chapter in another plan of the same home: the same room, or the same walk back through it; else the nearest in order. */
function matching(a: TourStop[], i: number, b: TourStop[]): number {
  const like = (s: TourStop) => s.label === a[i].label && s.room === a[i].room; const nth = a.slice(0, i).filter(like).length; const all = b.map((s, k) => like(s) ? k : -1).filter(k => k >= 0);
  return all.length ? all[Math.min(nth, all.length - 1)] : i === a.length - 1 ? b.length - 1 : Math.min(i, b.length - 1);
}
interface Leaf { mover: number; hinge: [number, number, number]; edge: [number, number, number]; turn: number; /** how far it can open before it meets a thing, as built and the other way: 1 is fully open */ free: [number, number]; side: number }
interface World extends WorldLike { waterAt?(x: number, z: number): number; obstacles?(): Float32Array }
type Free = 'walk' | 'orbit' | 'fly';

export class Director implements DirectorLike {
  stops: TourStop[] = []; duration = 0; playing = true; speed = 1; controls: Controls; /** Metres to what is looked at, for depth of field. */ focus = 6; /** Resolves when the tour of the present home is planned. */ ready: Promise<void> = Promise.resolve(); notes: string[] = []; /** Called when the picture jumps (seeking): set it to `() => post.snap()`. */ onCut: (() => void) | null = null;
  private time = 0; private rate = 0; /** After a jump to a chapter the camera looks at the room for a moment before it goes on. */ private linger = 0; private stopAt = -1; private tour?: Track; private doors: [number, number, number, number][] = []; private leaves: Leaf[] = []; private home: Home | null = null; private land: World | null = null; private walker?: Walker; private worker?: Worker; private calls = new Map<number, (m: any) => void>(); private n = 0; private gen = 0; private held: Home | null = null; /** Only for tests: so many of the next plans crash the planner. */ breakPlans = 0;
  private who: 'tour' | 'trip' | 'free' = 'tour'; private free: Free = 'walk'; private trip?: { track: Track; t: number; then: 'tour' | Free; wait?: boolean }; private asked = 0; private peek = false;
  private now = pose(); private tmp = pose(); private hero = look({ x: 9, y: 2, z: 10 }, { x: 0, y: 1.5, z: 0 }, 50);
  /** A leftover difference to where the camera was, let go smoothly, so that nothing ever jumps. */ private rest = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, fov: 0, k: 0 };
  private vel = new THREE.Vector3(); private feet = 0; private fall = 0; private stand = EYE; /** Height the eye rests at: where the viewer took over, then his own height as he walks. */ private tall = EYE; private aim = { yaw: 0, pitch: 0 }; private pivot = new THREE.Vector3(); private far = 12; private farTo = 12; private zoomAt = new THREE.Vector3(); private zoomLeft = 0;

  constructor(private ctx: Ctx) { this.controls = new Controls(ctx.canvas); this.controls.onGo = (x, y) => void this.goPoint(x, y); }

  // ---- the contract
  get progress() { return this.duration ? this.time / this.duration : 0; }
  set progress(p: number) { this.seek(p); }
  /** The camera of the thumbnail and of the tour's first frame, for the window as it is. */
  /** The view a home is shown from: the place's own, else the design's. `fov` is upright for a 16:10 picture. */
  private view(home: Home) { const q = (this.land as { hero?(h: Home): { eye: number[]; look: number[]; fov?: number } | null } | null)?.hero?.(home) ?? home.design.hero, c = home.info; const V = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]); return q ? { eye: V(q.eye), look: V(q.look), fov: q.fov ?? OUT } : { eye: new THREE.Vector3(c.hi[0] + 5, 2.4, c.hi[2] + 7), look: new THREE.Vector3((c.lo[0] + c.hi[0]) / 2, 1.6, (c.lo[2] + c.hi[2]) / 2), fov: OUT }; }
  heroPose(home: Home) { const v = this.view(home); return { ...v, fov: fitFov(v.fov, this.ctx.camera.aspect) }; }
  setHome(home: Home | null, world: WorldLike | null) {
    const same = home === this.home && !!home; this.home = home; this.land = world as World | null; const gen = ++this.gen; if (!home) { this.tour = undefined; this.stops = []; this.duration = 0; this.ready = Promise.resolve(); return; }
    const h = this.view(home); this.hero = look(h.eye, h.look, h.fov); // the place may have a view of its own
    if (!same) { this.tour = undefined; this.stops = []; this.doors = []; this.leaves = []; this.duration = 0; this.time = 0; this.rate = 0; this.stopAt = -1; this.trip = undefined; this.walker?.free(); this.walker = undefined; if (this.ctx.state.mode === 'tour' || this.ctx.state.mode === 'gallery') { this.who = 'tour'; this.playing = true; } else this.who = 'tour'; this.rest.k = 0; }
    this.ready = this.plan(home, gen).catch(e => { console.error('camera:', e); }).then(() => gen === this.gen ? undefined : this.ready); // another home came meanwhile: wait for that one
  }
  play() { if (this.who === 'free') { this.back(); return; } this.playing = true; if (this.trip && this.trip.then !== 'tour') this.back(); this.tell('tour'); }
  pause() { this.playing = false; }
  /** Jump to a place in the tour. Given exactly the `t` of a chapter it goes to the moment that shows that room best. */
  seek(p: number) { const q = this.stops.find(s => s.t === p && p > 0) as Chapter | undefined; if (q?.view) p = q.view; this.linger = q ? 2.5 : 0; this.time = Math.min(1, Math.max(0, p)) * this.duration; if (this.who !== 'tour') { this.who = 'tour'; this.trip = undefined; this.playing = false; this.tell('tour'); } this.rest.k = 0; this.stopAt = -1; if (this.tour) { const a = this.tour.at(this.time, this.tmp), c = this.ctx.camera.position; if (Math.hypot(a.x - c.x, a.y - c.y, a.z - c.z) > 0.6) this.onCut?.(); } }
  /** The first `seconds` of the tour as `n` poses, the first being the hero view, with the vertical field of view for this window. Moves nothing. Empty while no tour is planned: wait for `ready`. */
  preview(seconds: number, n: number): Pose[] { const t = this.tour; if (!t) return []; return Array.from({ length: n }, (_, i) => { const s = Math.min(t.duration, n > 1 ? seconds * i / (n - 1) : 0), p = t.at(s, pose()); p.fov = fitFov(p.fov, this.ctx.camera.aspect, smooth(Math.min(s, t.duration - s) / 5)); return p; }); }
  goRoom(id: string) { void this.travel({ room: id }, 'walk'); }
  setMode(m: Mode) {
    if (m === 'tour') { this.play(); return; } if (m === 'gallery') { this.playing = false; return; } const was = this.who; if (was !== 'free') this.take(m); else this.free = m; const c = this.now;
    if (m === 'walk') { if (!this.footing()) void this.travel({ spot: [c.x, Math.max(c.y - EYE, 0), c.z], reach: 60 }, 'walk'); } else if (m === 'orbit') { if (this.indoors(c)) void this.travel({ to: this.hero }, 'orbit'); else this.orbitFrom(); }
  }

  // ---- planning
  /** Ask the planner. Always answers; after an error the worker is thrown away with everything it held, and the next question starts a new one. */
  private call(m: any, move: Transferable[] = []): Promise<any> {
    if (!this.worker) { const w = this.worker = new Worker(new URL('./nav-worker.ts', import.meta.url), { type: 'module' }); w.onmessage = e => { if (w !== this.worker) return; const f = this.calls.get(e.data.id); this.calls.delete(e.data.id); f?.(e.data); if (e.data.error) this.scrap(String(e.data.error)); }; w.onerror = e => { if (w === this.worker) this.scrap(e.message || 'the worker did not start'); }; }
    const id = ++this.n; return new Promise(r => { const late = setTimeout(() => { if (this.calls.has(id)) this.scrap('no answer for a minute'); }, 60000); this.calls.set(id, v => { clearTimeout(late); r(v); }); this.worker!.postMessage({ ...m, id }, move); });
  }
  private scrap(why: string) { console.warn('camera: planner started again after:', why); this.worker?.terminate(); this.worker = undefined; this.held = null; const all = [...this.calls.values()]; this.calls.clear(); for (const f of all) f({ error: why }); }
  /** See to it that the worker holds this home; false if that failed. */
  private async hold(home: Home): Promise<boolean> { if (this.held === home) return true; const proxies = await home.proxies(); if (this.home !== home) return false; const r = await this.call({ type: 'load', ...home.source, proxies }); if (r.error || this.home !== home) return false; this.held = home; if (!this.walker) { await wasmReady(); if (this.home !== home) return false; this.walker = new Walker(r.tris, r.kinds); this.leaves = r.leaves.map((l: Leaf) => ({ ...l, side: 0 })); for (const l of this.leaves) home.hold(l.mover, 0); } return true; }
  private async plan(home: Home, gen: number) {
    const things = this.land?.obstacles?.() ?? new Float32Array(0), half = 60, n = 121, v = this.view(home); let r: any = null;
    // a second try with a fresh worker; if that fails too there is still a turn round the house
    for (let k = 0; k < 2 && !r; k++) { if (!await this.hold(home)) { if (gen !== this.gen) return; continue; } if (gen !== this.gen) return; const heights = new Float32Array(n * n); if (this.land) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) heights[j * n + i] = this.low((i / (n - 1) * 2 - 1) * half, (j / (n - 1) * 2 - 1) * half); const crash = this.breakPlans > 0; if (crash) this.breakPlans--; const q = await this.call({ type: 'tour', half, heights, things: things.slice(), hero: new Float32Array([...v.eye.toArray(), ...v.look.toArray(), v.fov]), crash }, [heights.buffer]); if (gen !== this.gen) return; if (!q.error && q.keys?.length) r = q; }
    this.walker?.things(things); let track: Track; const before = this.stops, dur = this.duration; let stops: TourStop[];
    if (r) { track = new Track(r.keys); stops = r.info.stops.map((s: any) => ({ label: s.label, t: track.duration ? s.from / track.duration : 0, view: track.duration ? s.time / track.duration : 0, ...(s.room ? { room: s.room } : {}), ...(s.again ? { again: true } : {}) })); this.notes = r.info.notes; this.doors = r.info.doors; }
    else { track = circle(this.hero, v.look, home.info.lo, home.info.hi, (x, z) => this.low(x, z)); stops = [{ label: 'Outside', t: 0 }]; this.doors = []; this.notes = ['planning failed: only a turn round the house']; }
    for (const w of this.notes) console.info('tour:', w);
    // the setting changed under a running tour: stay at the same place in it
    if (this.tour && dur && this.time > 0) { const p = this.time / dur; let i = 0; while (i + 1 < before.length && before[i + 1].t <= p) i++; const at = matching(before, i, stops); const a = before[i].t, b = before[i + 1]?.t ?? 1, c = stops[at].t, d = stops[at + 1]?.t ?? 1; if (this.who === 'tour') this.keep(); this.time = (c + (d - c) * (p - a) / Math.max(1e-6, b - a)) * track.duration; }
    this.tour = track; this.duration = track.duration; this.stops = stops; this.stopAt = -1; this.ctx.emit('stop', stops[0]);
  }
  /** Ground or water, whichever is higher. */
  private low(x: number, z: number) { const g = this.land?.heightAt(x, z) ?? 0; return Math.max(g, this.land?.waterAt?.(x, z) ?? -Infinity); }
  private indoors(p: { x: number; y: number; z: number }) { return !!this.home?.info.rooms.some(r => !r.outdoor && p.x > r.lo[0] - 0.05 && p.x < r.hi[0] + 0.05 && p.z > r.lo[2] - 0.05 && p.z < r.hi[2] + 0.05 && p.y > r.lo[1] && p.y < r.hi[1]); }

  // ---- handing over
  private tell(m: Mode) { if (this.ctx.state.mode === m) return; this.ctx.state.mode = m; this.ctx.emit('mode', m); }
  /** Take over from the camera itself, wherever it was put. */
  private grab() { const c = this.ctx.camera, e = new THREE.Euler().setFromQuaternion(c.quaternion, 'YXZ'); Object.assign(this.now, { x: c.position.x, y: c.position.y, z: c.position.z, yaw: this.now.yaw + wrap(e.y - this.now.yaw), pitch: e.x }); this.aim.yaw = this.now.yaw; this.aim.pitch = this.now.pitch; }
  private take(m: Free) { this.grab(); this.who = 'free'; this.trip = undefined; this.asked++; this.playing = false; this.free = m; this.vel.set(0, 0, 0); this.fall = 0; this.zoomLeft = 0; this.rest.k = 0; this.fovWas(); if (m === 'orbit') this.orbitFrom(); if (m === 'walk') this.footing(); }
  private fovWas() { const c = this.ctx.camera; this.now.inside = this.indoors(this.now) ? 1 : 0; const want = fitFov(this.now.fov, c.aspect, 1); this.rest = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, fov: c.fov - want, k: Math.abs(c.fov - want) > 0.01 ? 1 : 0 }; }
  /** Remember the present view, so that what follows starts from it. Call before changing the source of the pose. */
  private keep() { const c = this.now; this.rest = { x: c.x, y: c.y, z: c.z, yaw: c.yaw, pitch: c.pitch, fov: this.ctx.camera.fov, k: -1 }; }
  /** Feet under the camera, if it is where a standing person's eyes would be. */
  private footing() { const p = this.now; const g = this.low(p.x, p.z); let f = this.walker?.floor(p.x, p.z, p.y - 2.3, p.y - 0.9) ?? NaN; if (Number.isNaN(f)) f = -Infinity; if (g > p.y - 2.3) f = Math.max(f, g); if (f === -Infinity || p.y - f < 0.9) return false; this.feet = f; this.stand = p.y - f; this.tall = Math.min(EYE, Math.max(1.3, this.stand)); this.fall = 0; return true; }
  private orbitFrom() { const p = this.now, c = this.home?.info; const f = this.ahead(p); const mid = c ? new THREE.Vector3((c.lo[0] + c.hi[0]) / 2, Math.min(1.6, c.hi[1] / 2), (c.lo[2] + c.hi[2]) / 2) : new THREE.Vector3(); this.far = this.farTo = Math.min(60, Math.max(2.5, mid.sub(new THREE.Vector3(p.x, p.y, p.z)).dot(f))); this.pivot.set(p.x, p.y, p.z).addScaledVector(f, this.far); }
  private ahead(p: Pose, v = new THREE.Vector3()) { const c = Math.cos(p.pitch); return v.set(-Math.sin(p.yaw) * c, Math.sin(p.pitch), -Math.cos(p.yaw) * c); }
  /** Fly from here to a room, a spot on the floor or a pose, then go on as `then`. */
  private async travel(to: { room?: string; spot?: number[]; reach?: number; to?: Pose; yaw?: number; pitch?: number }, then: 'tour' | Free, hurry = 1) {
    if (!this.home) return; const ask = ++this.asked; this.peek = !!to.room; if (this.who !== 'free') { const paused = !this.playing; this.grab(); this.fovWas(); if (!paused && then !== 'tour') this.playing = false; } const from = flat(this.now); this.vel.set(0, 0, 0); const home = this.home; await this.ready; if (ask !== this.asked || home !== this.home) return;
    if (!await this.hold(home) || ask !== this.asked) { if (then === 'tour' && ask === this.asked) { this.keep(); this.arrive('tour'); } return; } const r = await this.call({ type: 'route', from, room: to.room, spot: to.spot, reach: to.reach, yaw: to.yaw, pitch: to.pitch, to: to.to && flat(to.to), hurry }); if (ask !== this.asked || home !== this.home) return; if (!r.keys?.length) { if (then !== 'tour') return; this.keep(); this.arrive('tour'); return; }
    this.keep(); this.trip = { track: new Track(r.keys), t: 0, then }; this.who = 'trip';
  }
  private back() { if (!this.tour) { this.who = 'tour'; this.playing = true; this.tell('tour'); return; } this.playing = true; this.rate = 0; const at = this.tour.at(this.time, pose()); this.tell('tour'); const c = this.now; if (Math.hypot(at.x - c.x, at.y - c.y, at.z - c.z) < 0.05 && Math.abs(wrap(at.yaw - c.yaw)) < 0.05) { this.keep(); this.arrive('tour'); return; } void this.travel({ to: at }, 'tour', 1.15); }
  private arrive(then: 'tour' | Free) { this.trip = undefined; this.controls.clear(); if (then === 'tour') { this.who = 'tour'; this.rate = 0; this.stopAt = -1; return; } this.who = 'free'; this.free = then; this.aim.yaw = this.now.yaw; this.aim.pitch = this.now.pitch; this.vel.set(0, 0, 0); if (then === 'walk' && !this.footing()) this.free = 'fly'; if (then === 'orbit') this.orbitFrom(); this.tell(this.free); }
  /** Double-click: walk to that place on the floor. */
  private async goPoint(x: number, y: number) { if (!this.walker || !this.home) return; const o = this.ctx.camera.position, d = this.ray(x, y); let t = this.walker.look(o.x, o.y, o.z, d.x, d.y, d.z, 60); if (d.y < -0.01) t = Math.min(t, (o.y - this.low(o.x, o.z)) / -d.y); if (t > 40) return; const p = o.clone().addScaledVector(d, t - 0.05); const f = this.walker.floor(p.x, p.z, p.y - 3, p.y + 0.3); const yaw = Math.atan2(-d.x, -d.z); if (this.who !== 'free') this.take(this.free); await this.travel({ spot: [p.x, Number.isNaN(f) ? this.low(p.x, p.z) : f, p.z], reach: 1.5, yaw, pitch: -0.08 }, 'walk'); }
  private ray(x: number, y: number) { const c = this.ctx.camera, e = this.ctx.canvas; return new THREE.Vector3(x / e.clientWidth * 2 - 1, 1 - y / e.clientHeight * 2, 0.5).unproject(c).sub(c.position).normalize(); }

  // ---- every frame
  /** Never lets an error out: the picture must go on. If the collision code itself fails, the camera moves without it. */
  update(dt: number) { try { this.advance(dt); } catch (e) { if (!this.walker) throw e; console.warn('camera: goes on without collision after:', e); this.walker = undefined; } }
  private advance(dt: number) {
    const w = this.controls.read(dt), c = this.now; if (this.ctx.state.mode === 'gallery' && this.who === 'free') this.who = 'tour';
    if (this.who !== 'free' && w.kind && this.home && this.ctx.state.mode !== 'gallery') { this.grab(); const on = this.footing() && this.stand > 1.2 && this.stand < 1.95; const i = this.home.info, close = c.x > i.lo[0] - 1.5 && c.x < i.hi[0] + 1.5 && c.z > i.lo[2] - 1.5 && c.z < i.hi[2] + 1.5; const m: Free = on && (close || w.kind === 'key') ? 'walk' : w.kind === 'key' ? 'fly' : 'orbit'; this.take(m); this.tell(m); }
    let relax = 1;
    if (this.who === 'tour') {
      if (this.tour) { const a = this.time; if (this.playing && this.linger > 0) this.linger -= dt; this.rate += ((this.playing && this.linger <= 0 ? 1 : 0) - this.rate) * (1 - Math.exp(-dt * 3)); if (this.playing && this.linger <= 0 || this.rate > 0.004) this.time += dt * this.rate * this.speed; else this.rate = 0; if (this.time >= this.duration) this.time %= this.duration; if (this.time < 0) this.time = 0; this.tour.at(this.time, c); this.float(Math.min(this.time, this.duration - this.time)); this.pass(a); relax = smooth(Math.min(this.time, this.duration - this.time) / 5); }
      else { Object.assign(c, this.hero); relax = 0; }
    } else if (this.who === 'trip' && this.trip) { const t = this.trip; t.t = Math.min(t.track.duration, t.t + dt); t.track.at(t.t, c); relax = t.then === 'tour' ? 1 - smooth((t.t - t.track.duration + 2) / 2) * (1 - smooth(Math.min(this.time, this.duration - this.time) / 5)) : 1; if (t.t >= t.track.duration) { this.show(dt, relax); this.arrive(t.then); return; } }
    else { if (this.free === 'walk') this.walk(dt, w); else if (this.free === 'fly') this.fly(dt, w); else this.orbit(dt, w); const inside = this.indoors(c) ? 1 : 0; c.inside += (inside - c.inside) * (1 - Math.exp(-dt * 1.6)); const want = OUT_FOV + (IN_FOV - OUT_FOV) * c.inside; c.fov += (want - c.fov) * (1 - Math.exp(-dt * 0.9)); }
    this.show(dt, relax);
  }
  /** A camera held by a person is never quite still. Nothing at the very start, so that the first frame is the thumbnail. */
  private float(t: number) { const k = smooth(t / 4), s = this.time, c = this.now; c.x += k * 0.006 * Math.sin(s * 1.13); c.y += k * (0.007 * Math.sin(s * 1.71 + 1) + 0.004 * c.inside * Math.sin(s * 5.3)); c.z += k * 0.006 * Math.sin(s * 0.97 + 2); c.yaw += k * 0.0022 * (Math.sin(s * 0.83) + 0.5 * Math.sin(s * 1.9 + 1)); c.pitch += k * 0.0016 * Math.sin(s * 1.27 + 3); }
  private pass(before: number) { let i = this.stops.length - 1; const p = this.progress + 1e-4; while (i > 0 && this.stops[i].t > p) i--; if (i !== this.stopAt && this.stops[i]) { this.stopAt = i; this.ctx.emit('stop', this.stops[i]); } void before; }
  private show(dt: number, relax: number) {
    const c = this.now, cam = this.ctx.camera, r = this.rest; let { x, y, z, yaw, pitch } = c, fov = fitFov(c.fov, cam.aspect, relax);
    if (r.k < 0) { r.x -= x; r.y -= y; r.z -= z; r.yaw = wrap(r.yaw - yaw); r.pitch -= pitch; r.fov -= fov; r.k = 1; } // first frame of the new source: from here on `rest` holds differences
    else if (r.k > 0) { r.k = Math.max(0, r.k - dt / 1.6); }
    if (this.who === 'tour' && this.time < 0.3 && r.k === 0 && Math.abs(cam.fov - fov) > 0.05 && Math.hypot(cam.position.x - x, cam.position.y - y, cam.position.z - z) < 0.05) { r.x = r.y = r.z = r.yaw = r.pitch = 0; r.fov = cam.fov - fov; r.k = 1; } // the ui starts wide windows on a tighter picture
    if (r.k > 0) { const k = smooth(r.k); x += r.x * k; y += r.y * k; z += r.z * k; yaw += r.yaw * k; pitch += r.pitch * k; fov += r.fov * k; }
    cam.position.set(x, y, z); cam.rotation.set(pitch, yaw, 0, 'YXZ'); if (Math.abs(cam.fov - fov) > 1e-4) { cam.fov = fov; cam.updateProjectionMatrix(); }
    if (this.walker) { const f = this.ahead(c); let t = this.walker.look(x, y, z, f.x, f.y, f.z, 60); if (f.y < -0.02) t = Math.min(t, (y - this.low(x, z)) / -f.y); this.focus *= Math.exp((Math.log(Math.max(0.4, t)) - Math.log(this.focus)) * (1 - Math.exp(-dt * 3))); }
    this.swing(x, y, z);
  }
  /** How far a leaf opens for someone on side `v` of it: away from them, but only up to the coats on the wall; towards them if there is no room behind; as built if there is none at all. */
  private away(l: Leaf, v: number) { const s = (v > 0 ? 1 : -1) * (l.turn > 0 ? 1 : -1); for (const q of [s, -s]) { const f = l.free[q > 0 ? 0 : 1]; if (f >= 0.65) return q * Math.min(1, f); } return 1; }
  /** Hinged doors: on the tour by its plan; otherwise they open away from whoever walks up to them. */
  private swing(x: number, y: number, z: number) {
    if (!this.home) return; for (const l of this.leaves) { let side = 0;
      if (this.who === 'tour') { for (const d of this.doors) if (d[0] === l.mover && this.time >= d[1] && this.time <= d[2]) side = d[3]; }
      else if (Math.abs(y - l.hinge[1]) < 1.3) { const ex = l.edge[0] - l.hinge[0], ez = l.edge[2] - l.hinge[2], w = Math.hypot(ex, ez), px = x - l.hinge[0], pz = z - l.hinge[2]; const u = (px * ex + pz * ez) / w, v = (px * -ez + pz * ex) / w; const m = l.side ? 0.4 : 0.08; if (u > -m && u < w + m && Math.abs(v) < (l.side ? 1.9 : 1.55)) side = l.side || this.away(l, v);
        // shown a room from outside its door: that door stands open until one walks on
        else if (this.peek && Math.abs(v) < 2.2 && (!this.trip || this.trip.track.duration - this.trip.t < 3)) { const f = this.ahead(this.trip ? this.trip.track.at(this.trip.track.duration, this.tmp) : this.now), dv = (f.x * -ez + f.z * ex) / w, du = (f.x * ex + f.z * ez) / w, s = -v / dv; if (s > 0 && s < 2.6 && u + du * s > -0.3 && u + du * s < w + 0.3) side = l.side || this.away(l, v); } }
      if (side !== l.side) { l.side = side; this.home.hold(l.mover, side); } }
  }
  // ---- the viewer's own ways of moving
  private turn(w: Wish, dt: number) { const f = this.ctx.camera.fov * D; const k = this.free === 'orbit' ? 2.6 : 1; this.aim.yaw += w.turnX * f * k - w.stickX * dt * 2.2; this.aim.pitch = Math.max(-1.45, Math.min(1.45, this.aim.pitch + w.turnY * f * k - w.stickY * dt * 1.5)); const e = 1 - Math.exp(-dt * 28); this.now.yaw += (this.aim.yaw - this.now.yaw) * e; this.now.pitch += (this.aim.pitch - this.now.pitch) * e; }
  private walk(dt: number, w: Wish) {
    this.turn(w, dt); if (Math.hypot(this.vel.x, this.vel.z) > 0.2) this.peek = false; const c = this.now, sp = (this.indoors(c) ? 1.5 : 2) * (w.hurry ? 2.1 : 1); const s = Math.sin(c.yaw), k = Math.cos(c.yaw); const ahead = w.ahead * sp, right = w.right * sp; const e = 1 - Math.exp(-dt * 9); this.vel.x += (-s * ahead + k * right - this.vel.x) * e; this.vel.z += (-k * ahead - s * right - this.vel.z) * e;
    // wheel and two fingers push a little; the push dies away like the rest
    const g = w.zoom * 5 + w.panY * 9, h = -w.panX * 6; this.vel.x += -s * g + k * h; this.vel.z += -k * g - s * h; const v = Math.hypot(this.vel.x, this.vel.z), top = 5; if (v > top) { this.vel.x *= top / v; this.vel.z *= top / v; }
    let left = dt; while (left > 1e-5) { const q = Math.min(left, 0.03); left -= q; const dx = this.vel.x * q, dz = this.vel.z * q; if (!this.walker) { c.x += dx; c.z += dz; this.feet = this.low(c.x, c.z); continue; } const r = this.walker.walk(c.x, this.feet, c.z, dx, dz, this.low(c.x + dx, c.z + dz), 3.5); const wet = (this.land?.waterAt?.(r[0], r[2]) ?? -Infinity) - (this.land?.heightAt(r[0], r[2]) ?? 0) > 0.4 && r[3] <= this.low(r[0], r[2]) + 0.01; if (wet || Math.hypot(r[0], r[2]) > FAR) { this.vel.x = this.vel.z = 0; break; } const mx = (r[0] - c.x) / q, mz = (r[2] - c.z) / q; c.x = r[0]; c.z = r[2]; if (Math.hypot(mx, mz) < v) { this.vel.x += (mx - this.vel.x) * 0.3; this.vel.z += (mz - this.vel.z) * 0.3; }
      const was = this.feet; this.feet = r[1]; const drop = this.feet - r[3]; if (drop > 0.27) { this.fall += 9.8 * q; this.feet = Math.max(r[3], this.feet - this.fall * q); } else { this.feet = r[3]; this.fall = 0; } this.stand -= this.feet - was; } // the eye does not jump with the feet: it catches up
    this.tall += (EYE - this.tall) * (1 - Math.exp(-dt * Math.hypot(this.vel.x, this.vel.z) * 0.8)); this.stand += (this.tall - this.stand) * (1 - Math.exp(-dt * (Math.abs(this.tall - this.stand) > 0.5 ? 6 : 11))); c.y = this.feet + this.stand;
  }
  private bounds(c: Pose) { const r = Math.hypot(c.x, c.z); if (r > FAR) { c.x *= FAR / r; c.z *= FAR / r; } c.y = Math.min(HIGH, Math.max(this.low(c.x, c.z) + CLEAR, c.y)); }
  private fly(dt: number, w: Wish) {
    this.turn(w, dt); const c = this.now, sp = (this.indoors(c) ? 1.6 : 4.5) * (w.hurry ? 3 : 1); const f = this.ahead(c), k = Math.cos(c.yaw), s = Math.sin(c.yaw); const e = 1 - Math.exp(-dt * 4.5); const go = new THREE.Vector3(f.x * w.ahead + k * w.right, f.y * w.ahead + w.up, f.z * w.ahead - s * w.right).multiplyScalar(sp); this.vel.lerp(go, e); const g = w.zoom * 9 + 0; this.vel.addScaledVector(f, g); this.vel.x += (-k * w.panX) * 14; this.vel.z += s * w.panX * 14; this.vel.y += w.panY * 14; this.vel.clampLength(0, 22);
    let left = dt * this.vel.length(); const d = this.vel.clone().normalize(); while (left > 1e-5) { const q = Math.min(left, 0.12); left -= q; c.x += d.x * q; c.y += d.y * q; c.z += d.z * q; if (!w.ghost && this.walker) { const r = this.walker.push(c.x, c.y, c.z, 0.2); c.x = r[0]; c.y = r[1]; c.z = r[2]; } } this.bounds(c);
  }
  private orbit(dt: number, w: Wish) {
    const c = this.now; this.turn(w, dt); const s = Math.sin(c.yaw), k = Math.cos(c.yaw), wide = 2 * this.far * Math.tan(this.ctx.camera.fov * D / 2); const px = -w.panX * wide + w.right * dt * this.far * 0.6, pz = w.panY * wide + w.ahead * dt * this.far * 0.6; this.pivot.x += k * px - s * pz; this.pivot.z += -s * px - k * pz; this.pivot.y += w.up * dt * this.far * 0.4; this.pivot.y = Math.min(12, Math.max(0.2, this.pivot.y)); const away = Math.hypot(this.pivot.x, this.pivot.z); if (away > 45) { this.pivot.x *= 45 / away; this.pivot.z *= 45 / away; }
    // zoom: everything moves towards what is under the pointer
    if (w.zoom) { const o = this.ctx.camera.position, d = this.ray(w.atX, w.atY); let t = this.walker ? this.walker.look(o.x, o.y, o.z, d.x, d.y, d.z, 80) : 80; if (d.y < -0.01) t = Math.min(t, (o.y - this.low(o.x, o.z)) / -d.y); if (t > 79) t = this.far; this.zoomAt.copy(o).addScaledVector(d, t); this.zoomLeft += w.zoom; }
    if (this.zoomLeft) { const q = this.zoomLeft * (1 - Math.exp(-dt * 12)); this.zoomLeft = Math.abs(this.zoomLeft) < 1e-4 ? 0 : this.zoomLeft - q; let m = Math.exp(-q); const far = Math.min(80, Math.max(1.6, this.far * m)); m = far / this.far; this.pivot.sub(this.zoomAt).multiplyScalar(m).add(this.zoomAt); this.far = far; }
    // never below the ground: the view tips up no further than that
    const low = Math.max(this.low(this.pivot.x, this.pivot.z), 0) + CLEAR; const top = Math.asin(Math.max(-1, Math.min(1, (this.pivot.y - low) / this.far))); if (this.aim.pitch > top) this.aim.pitch = top; if (c.pitch > top) c.pitch = top; this.aim.pitch = Math.max(-1.5, this.aim.pitch); const f = this.ahead(c); c.x = this.pivot.x - f.x * this.far; c.y = this.pivot.y - f.y * this.far; c.z = this.pivot.z - f.z * this.far;
    const y = c.y; this.bounds(c); if (c.y > y + 0.01) c.pitch = Math.atan2(this.pivot.y - c.y, Math.hypot(this.pivot.x - c.x, this.pivot.z - c.z)); if (this.walker && !w.ghost) { const r = this.walker.push(c.x, c.y, c.z, 0.3); if (Math.hypot(r[0] - c.x, r[1] - c.y, r[2] - c.z) > 1e-3) { c.x = r[0]; c.y = r[1]; c.z = r[2]; } }
  }
}
