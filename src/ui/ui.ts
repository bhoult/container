// The interface: gallery, the move into a home, controls over the view, addresses that can be shared. Plain DOM; nothing here draws in 3D.
import { type ParkingLayout, parkingOf } from '../extras/parking';
import '../style.css';
import type { App } from '../app';
import { asset, BASE, loadGLB, loadKTX2, VERSIONS } from '../engine-assets';
import { libSet } from '../engine/library';
import { AMBIENT, DEFAULTS, known, type Mode, type State } from '../state';
import { calm, frames, kept } from './dom';
import { Compare } from './compare';
import { coverFov, Stage } from './stage';
import { Gallery } from './gallery';
import { plate } from './facts';
import { isDark, PLAIN, type Extras } from './setting';
import type { Models } from './plan';
import { ready, type Cam, type Design, type Setting, type Summary } from './summary';
import { takePicks } from './picks';
import { Viewer } from './viewer';

/** Extras as kept from an earlier visit: what is new since then as it comes, and the light as the hour gives it, or a dark evening's choice would greet the next noon. */
const settled = (k: { get(): Extras; set(e: Extras): void }) => { k.set({ ...PLAIN, ...k.get(), ambient: 0 }); return k; };
type What = 'likes' | 'notes' | 'compare' | 'pick' | 'open'; const KEYS: (keyof Setting)[] = ['biome', 'season', 'weather', 'hour'];
export interface OpenOpts { from?: Element | null; push?: boolean; setting?: Partial<Setting>; mode?: Mode; wire?: boolean; /** colours and materials from an address; absent: what was chosen here before */ finish?: string | null; extras?: Partial<Extras>; at?: Cam | null; /** go on at this part of the tour, 0 to 1 */ tour?: number; /** and stand still there */ still?: boolean }

export class Ui {
  list: Summary[] = []; stage = new Stage(); gallery!: Gallery; compare!: Compare; viewer!: Viewer; pick: Setting | null = null; current: Summary | null = null; modelsNow: Models | null = null; names = kept<[string, string]>('names', ['', '']); private liked = kept<Record<string, [boolean, boolean]>>('likes', {}); private noted = kept<Record<string, [string, string]>>('notes', {}); private finishes = kept<Record<string, string>>('finishes', {}); /** Christmas lights and parking: chosen once, they hold for every home opened after it */ extras = settled(kept<Extras>('extras', PLAIN)); /** colours and materials of the home on view */ private worn = ''; private subs = new Map<What, Set<() => void>>(); private files = new Map<string, Promise<Design>>(); private modelsP?: Promise<Models>; quiet = false; turn = 0; private fetched = new Set<string>();
  constructor(public app: App) {}
  on(w: What, f: () => void) { let s = this.subs.get(w); if (!s) this.subs.set(w, s = new Set()); s.add(f); return () => s!.delete(f); }
  emit(w: What) { this.subs.get(w)?.forEach(f => f()); }
  find(id: string) { return this.list.find(s => s.id === id) ?? null; }
  design(id: string) { let p = this.files.get(id); if (!p) this.files.set(id, p = fetch(`${BASE}designs/${id}.json`).then(r => { if (!r.ok) throw new Error(`${id}: ${r.status}`); return r.json(); }).then(ready).catch(e => { this.files.delete(id); throw e; })); return p; }
  models(): Promise<Models> { return this.modelsP ??= fetch(asset('models/index.json')).then(r => r.ok ? r.json() : {}).then((m: Models) => this.modelsNow = m); }
  likes(id: string): [boolean, boolean] { return this.liked.get()[id] ?? [false, false]; }
  like(id: string, i: number) { const l = [...this.likes(id)] as [boolean, boolean]; l[i] = !l[i]; this.liked.set({ ...this.liked.get(), [id]: l }); this.emit('likes'); }
  /** What each of the two has written about a home. */
  notes(id: string): [string, string] { return this.noted.get()[id] ?? ['', '']; }
  note(id: string, i: number, text: string) { const n = [...this.notes(id)] as [string, string]; n[i] = text.trim(); this.noted.set({ ...this.noted.get(), [id]: n }); this.emit('notes'); }
  /** All that one of the two likes and has noted, to send and to take back. */
  half(i: number) { const notes: Record<string, string> = {}; for (const s of this.list) if (this.notes(s.id)[i]) notes[s.id] = this.notes(s.id)[i]; return { likes: this.list.filter(s => this.likes(s.id)[i]).map(s => s.id), notes }; }
  setHalf(i: number, o: { likes: string[]; notes: Record<string, string> }) { const l = { ...this.liked.get() }, n = { ...this.noted.get() }; for (const { id } of this.list) { const a = [...this.likes(id)] as [boolean, boolean], b = [...this.notes(id)] as [string, string]; a[i] = o.likes.includes(id); b[i] = o.notes[id] ?? ''; l[id] = a; n[id] = b; } this.liked.set(l); this.noted.set(n); this.emit('likes'); this.emit('notes'); }
  /** The address brought somebody's picks: put them in, show the favourites, and leave a clean address behind. */
  private picks() { const r = takePicks(this, location.hash); if (!r) return; history.replaceState(null, '', location.pathname + location.search); this.gallery.favourites(r); }
  who(i: number) { return this.names.get()[i] || (i ? 'Your partner' : 'You'); }

  /** The setting to begin from in a picker when nothing has been chosen. */
  nowSetting(): Setting { const s = this.current ? this.app.state : DEFAULTS; return { biome: s.biome, season: s.season, weather: s.weather, hour: s.hour }; }
  /** A place, season, weather or hour chosen by hand holds for every home opened after it. Null: each home as pictured. */
  choose(c: Partial<Setting> | null) { this.pick = c ? { ...(this.current ? this.nowSetting() : this.pick ?? this.nowSetting()), ...c } : null; this.paper(); this.emit('pick'); if (this.current && c) void this.change(c as Partial<State>); else if (!this.current) this.replace(); }
  /** What a link brought along holds for the home it opens, the visitor's own choice for all others. */ private lent: Partial<Extras> = {};
  adds(): Extras { return { ...this.extras.get(), ...this.lent }; }
  /** What is really built besides the home on view, for the estimate: a garage may have become a gravel place, or found no room. */
  built(id = this.current?.id): Extras & { place: string; lot?: ParkingLayout['amounts'] } { const e = this.adds(), a = this.app, on = e.parking !== 'none' && a.home?.design.id === id && a.state.parking === e.parking && a.state.biome === a.world?.biome, l = on ? parkingOf(a.world) : null; return { ...e, place: this.nowSetting().biome, ...(l ? { parking: l.kind, lot: l.amounts } : on ? { parking: 'none' as const } : {}) }; }
  /** The graphics card has dropped all it held. */ spent = false;
  /** Christmas lights and parking chosen by hand. */
  extra(c: Partial<Extras>) { this.extras.set({ ...this.extras.get(), ...c }); for (const k of Object.keys(c) as (keyof Extras)[]) delete this.lent[k]; if (this.current) void this.change(c); }
  /** Colours and materials of a home as last chosen here or as on view. */
  wears(id: string) { return this.current?.id === id ? this.worn : this.finishes.get()[id] ?? ''; }
  finish(text: string) { const id = this.current?.id; if (!id) return; const all = { ...this.finishes.get() }; if (text) all[id] = text; else delete all[id]; this.finishes.set(all); this.worn = text; void this.change({ finish: text }); }
  /** The page's own light follows the hour. */
  paper(cut = false) { const hour = this.current ? this.app.state.hour : this.pick?.hour ?? 'noon'; const root = document.documentElement, to = isDark(hour) ? 'night' : 'day'; if (root.dataset.paper !== to) { root.classList.toggle('cut', cut); root.dataset.paper = to; if (cut) { void getComputedStyle(root).color; requestAnimationFrame(() => root.classList.remove('cut')); } } TINT.content = to === 'night' ? '#0f1c1a' : '#f1f4f3'; }
  /** Places on their way: several quick clicks share one still. */ private loads = 0;
  /** Change the state of the home on view. What needs loading happens behind a still of the last frame. */
  async change(c: Partial<State>) { const place = c.biome && c.biome !== this.app.state.biome, load = place || c.parking && c.parking !== this.app.state.parking; const turn = this.turn; if (load) { if (!this.loads++) this.stage.freeze(this.app.canvas, () => this.app.frame(0)); this.stage.progress(this.current, place ? 'Changing the place' : 'Making room for the cars', c.biome ?? this.app.state.biome); this.app.paused = true; } try { await this.app.set(c); } finally { if (load && !--this.loads) { this.app.paused = false; if (turn === this.turn) await this.stage.lift(700); } } this.paper(); this.replace(); }

  /** The light a home opens in: that of its picture, if the picture shows the wanted place and season. */
  private first(s: Summary, set: Setting): Setting { const was = plate(s, set)?.shot.setting; return was && was.biome === set.biome && was.season === set.season ? was : set; }
  /** From a picture into the home. The live view starts at the picture's own camera, place and light. */
  async open(id: string, o: OpenOpts = {}) {
    const s = this.find(id); if (!s) return; this.lent = { ...o.extras }; const turn = ++this.turn, app = this.app; this.shown = null; void this.renew(); const set: Setting = { ...(this.pick ?? s.shot?.setting ?? this.nowSetting()), ...o.setting } as Setting; this.current = s; this.worn = o.finish ?? this.finishes.get()[id] ?? ''; this.viewer.hide(); const pl = plate(s, set); const seen = (o.from?.querySelector('img') as HTMLImageElement | null)?.currentSrc; const moved = this.stage.show(pl && (seen && pl.set.includes(seen.split('/').pop()!) ? seen : pl.src), pl?.large ?? null, o.from ?? null);
    /* The first live frame has the light of the picture. Another weather or hour comes over it afterwards. */ const first = o.at ? set : this.first(s, set); this.stage.progress(s, `Opening ${s.name}`, first.biome); const off = app.ctx.on('loading', f => this.stage.at(f)); document.title = `${s.name}, container`; document.body.dataset.view = 'home'; if (o.push !== false) this.push(this.query(set, o.mode ?? 'tour')); if (this.spent) { /* the graphics card dropped everything while the gallery stood here: begin afresh with this home */ location.reload(); return; }
    try {
      const cam = o.at ?? pl?.shot.cam ?? null; const pose = cam ? { eye: cam.eye, look: cam.look, fov: o.at ? cam.fov : coverFov(cam) } : {}; await frames(1); const loaded = app.set({ design: id, ...first, mode: 'tour', wire: false, lamps: 'auto', fire: 'auto', finish: this.worn, ...this.adds(), ...pose } as any, 'view'); await moved; if (turn !== this.turn) return; app.paused = true; await loaded; if (turn !== this.turn) return; this.worn = app.state.finish;
      if (!cam && app.home) { const p = app.director.heroPose(app.home); await app.set({ eye: p.eye.toArray(), look: p.look.toArray(), fov: p.fov } as any, 'view'); }
      if (o.tour) { await Promise.race([app.director.ready, new Promise(f => setTimeout(f, 8000))]); if (turn !== this.turn) return; app.director.seek(o.tour); if (o.still) app.director.pause(); }
      off(); this.gallery.el.inert = true; this.paper(true); app.paused = false; document.body.dataset.live = ''; this.shown = id; this.viewer.show(s); if (calm()) app.director.pause(); const up = this.stage.lift(500); await frames(2); if (turn !== this.turn) return; // the first frames stand exactly in the picture; the tour sets off gently while it fades
      await app.set({ weather: set.weather, hour: set.hour, ...(app.state.mode === 'tour' ? { mode: o.mode ?? 'tour' } : {}) /* else the visitor has taken the camera already */, ...(o.wire ? { wire: true } : {}) } as Partial<State>); if (turn !== this.turn) return; await up; if (turn !== this.turn) return; this.paper(); this.replace(); this.emit('open');
    } catch (e) { off(); if (turn !== this.turn) return; console.error(e); await this.renew(true); if (turn !== this.turn) return; app.state.design = app.home?.design.id ?? null; this.viewer.trouble(`${s.name} could not be opened.`); }
  }
  /** Back into the picture, and the picture back into its place in the gallery. */
  async close(push = true) {
    const s = this.current; if (!s) return; const turn = ++this.turn; this.shown = null; this.viewer.hide(); if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}); const pl = plate(s, this.pick); await this.stage.show(pl?.large ?? null, null, null); if (turn !== this.turn) return; this.app.paused = true; delete document.body.dataset.live; this.current = null; document.title = 'container'; document.body.dataset.view = 'gallery'; this.gallery.el.inert = false; this.quiet = true; this.paper(true); this.emit('open'); if (push) this.push({}); await frames(1); const to = this.gallery.target(s.id); void this.app.set({ mode: 'gallery', wire: false }); await this.stage.shrink(to); if (turn === this.turn) (to as HTMLElement | null)?.focus({ preventScroll: true });
  }
  /** The home that is really on view, not one that is loading. */ private shown: string | null = null;
  private asked = Date.now();
  /** A new version was published while this page stood open: its files do not fit the old program. Loading the page again brings both, and the address names the home. Asked at most once a minute, or when something failed. */
  private async renew(now = false) { const mine = VERSIONS.build; if (!mine || !now && Date.now() - this.asked < 60000) return; this.asked = Date.now(); try { const r = await fetch(`${BASE}build.txt`, { cache: 'no-store' }), it = r.ok ? (await r.text()).trim() : mine; if (it === mine || sessionStorage.getItem('container.renewed') === it) return; sessionStorage.setItem('container.renewed', it); location.reload(); await new Promise(() => {}); } catch { /* offline: go on with what is here */ } }
  /** The home before or after this one, in the gallery's order. */
  step(d: number) { const L = this.gallery.order.length ? this.gallery.order : this.list; const i = L.findIndex(s => s.id === this.current?.id); if (L.length > 1) void this.open(L[(i + d + L.length) % L.length].id); }
  /** Fetch and unpack a home's files while the pointer rests on its picture, so that opening it is quick. */
  prefetch(id: string) {
    const s = this.find(id); if (s && !(navigator as any).connection?.saveData) this.app.expect({ design: id, ...this.first(s, this.pick ?? s.shot?.setting ?? this.nowSetting()) } as Parameters<App['expect']>[0]);
    if (this.fetched.has(id) || (navigator as any).connection?.saveData) return; this.fetched.add(id); const l = plate(this.find(id)!, this.pick)?.large; if (l) new Image().src = l; const low = { priority: 'low' } as RequestInit;
    void Promise.all([this.design(id), this.models()]).then(async ([d, m]) => {
      const names = [...new Set((d.items ?? []).map(i => i.m))].filter(n => m[n]); const sets = new Set(['steel_painted', 'paint_satin', 'plaster', 'steel_black']); const walk = (v: unknown) => { if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if ((k === 'set' || k === 'soffit' || k === 'skirt') && typeof x === 'string') sets.add(x); else walk(x); } }; walk({ ...d, items: null }); for (const n of names) for (const x of m[n].materials ?? []) if (x.startsWith('lib_')) sets.add(x.slice(4).split(/[@.]/)[0]); if (d.decks?.length) sets.add('wood_deck');
      const jobs: (() => Promise<unknown>)[] = [() => fetch(asset(`bake/${id}.gib.gz`), low), ...names.flatMap(n => [() => loadGLB(`models/${n}.glb`), () => fetch(asset(`models/${n}.prx`), low)]), ...[...sets].flatMap(n => (['color', 'normal', 'orm'] as const).filter(k => libSet(n)?.maps[k]).map(k => () => loadKTX2(`textures/${n}/${k}.ktx2`)))]; const next = async (): Promise<void> => { if (this.current && this.current.id !== id) return; const j = jobs.shift(); if (!j) return; await j().catch(() => {}); return next(); }; await Promise.all(Array.from({ length: 6 }, next));
    }).catch(() => {});
  }

  // Addresses: ?design=&biome=&season=&weather=&hour=&mode=&finish= for a home, ?compare=a,b for two, and the setting alone for the gallery.
  query(set: Setting = this.nowSetting(), mode: string = this.app.state.mode): Record<string, string> { return this.current ? { design: this.current.id, ...set, mode, ...(this.app.state.wire ? { wire: '1' } : {}), ...(this.worn ? { finish: this.worn } : this.finishes.get()[this.current.id] ? { finish: 'designed' } : {}), ...this.added() } : this.pick ? { ...this.pick } : {}; }
  private added(): Record<string, string> { const e = this.adds(), own = this.extras.get(); return { ...(e.xmas !== 'off' || own.xmas !== 'off' ? { xmas: e.xmas } : {}), ...(e.xmas !== 'off' && (e.xmasLevel !== 'low' || own.xmasLevel !== 'low') ? { xmasLevel: e.xmasLevel } : {}), ...(e.ambient || own.ambient ? { ambient: String(e.ambient) } : {}), ...(e.parking !== 'none' || own.parking !== 'none' ? { parking: e.parking } : {}) }; }
  private url(q: Record<string, string>) { const p = new URLSearchParams(q); if (new URLSearchParams(location.search).has('ui')) p.set('ui', ''); const s = p.toString().replace(/=(&|$)/g, '$1').replace(/%2C/g, ','); return s ? `?${s}` : location.pathname; }
  href(id: string) { return this.url({ design: id }); }
  push(q: Record<string, string>) { const u = this.url(Object.keys(q).length ? q : this.query()); if (u !== location.search) history.pushState(null, '', u); }
  replace() { history.replaceState(null, '', this.url(this.query())); }
  private read() { const q = new URLSearchParams(location.search); const set: Partial<Setting> = {}; /* an address can come from anywhere: only what the program knows is taken */ for (const k of KEYS) { const v = q.get(k); if (known(k, v)) set[k] = v; } const extras: Partial<Extras> = {}; for (const k of ['xmas', 'xmasLevel', 'parking'] as const) { const v = q.get(k); if (known(k, v)) (extras as Record<string, string>)[k] = v; } const m = q.get('mode') as Mode | null, lim = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)); if (extras.xmas) extras.xmasLevel ??= 'low'; /* links from before there were levels */ const amb = parseFloat(q.get('ambient') ?? ''); if (Number.isFinite(amb)) extras.ambient = lim(amb, -AMBIENT, AMBIENT); const at = q.get('at')?.split(',').map(Number); const cam = at?.length === 7 && at.every(Number.isFinite) ? { eye: at.slice(0, 3).map(v => lim(v, -300, 300)), look: at.slice(3, 6).map(v => lim(v, -400, 400)), fov: lim(at[6], 15, 100) } as Cam : null; return { id: q.get('design'), set, mode: known('mode', m) ? m as Mode : 'tour' as Mode, wire: q.get('wire') === '1', finish: q.get('finish'), extras, compare: q.get('compare')?.split(',') ?? null, at: cam }; }
  /** A link that opens on exactly this view. */
  link() { const c = this.app.camera, d = c.getWorldDirection(c.position.clone()).multiplyScalar(5).add(c.position); const f = (v: number) => v.toFixed(2); const q = this.query(); return new URL(this.url({ ...q, finish: this.worn || 'designed' /* whoever opens it may have chosen others for this home */, mode: q.mode === 'tour' ? 'walk' : q.mode, ...this.adds() /* the same for them */, ambient: String(this.adds().ambient), at: [...c.position.toArray(), ...d.toArray(), c.fov].map(f).join(',') }), location.href).href; }
  private pop() { const r = this.read(); if (r.id) { this.compare.close(false); if (this.current?.id !== r.id) void this.open(r.id, { push: false, setting: r.set, mode: r.mode, wire: r.wire, finish: r.finish, extras: r.extras, from: this.current ? null : this.gallery.target(r.id) }); else { this.worn = r.finish ?? this.finishes.get()[r.id] ?? ''; void this.change({ ...r.set, mode: r.mode, finish: this.worn } as Partial<State>); } } else { if (this.current) void this.close(false); if (r.compare) void this.compare.open(false, r.compare.filter(i => this.find(i))); else this.compare.close(false); } }

  /** Loading the page again goes on where one was: the same spot, and the same moment of the tour. Kept for this tab only. */
  private leave() { const c = this.app.camera, d = this.app.director, id = this.current?.id; try { if (!id || this.shown !== id) { /* still loading: what was kept for it holds */ if (!id || !sessionStorage.getItem('container.where')?.includes(`"${id}"`)) sessionStorage.removeItem('container.where'); return; } const to = c.getWorldDirection(c.position.clone()).multiplyScalar(5).add(c.position); sessionStorage.setItem('container.where', JSON.stringify({ id, mode: this.app.state.mode, tour: d.progress, still: !d.playing, at: { eye: c.position.toArray(), look: to.toArray(), fov: c.fov } })); } catch { /* storage is off */ } }
  private where(id: string | null, mode: Mode): OpenOpts { if (!id || (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type !== 'reload') return {}; try { const w = JSON.parse(sessionStorage.getItem('container.where') ?? 'null'); return !w || w.id !== id || w.mode !== mode ? {} : mode === 'tour' ? (w.tour > 0.01 ? { at: w.at, tour: w.tour, still: w.still } : {}) : { at: w.at }; } catch { return {}; } }

  async start() {
    document.body.dataset.view = 'gallery'; this.app.paused = true; const r = this.read(); if (!r.id && Object.keys(r.set).length) this.pick = { ...this.nowSetting(), ...r.set }; this.list = await index(); this.compare = new Compare(this); this.viewer = new Viewer(this); this.gallery = new Gallery(this); this.compare.show(); this.paper(true); addEventListener('popstate', () => this.pop()); addEventListener('pointermove', (e: PointerEvent) => { if (e.movementX || e.movementY) this.quiet = false; }, true); addEventListener('keydown', () => { this.quiet = false; }, true);
    this.picks(); addEventListener('hashchange', () => this.picks()); addEventListener('pagehide', () => this.leave()); addEventListener('vite:preloadError', () => void this.renew(true));
    if (r.id && this.find(r.id)) void this.open(r.id, { push: false, setting: r.set, mode: r.mode, wire: r.wire, finish: r.finish, extras: r.extras, at: r.at, ...(r.at ? {} : this.where(r.id, r.mode)) }); else if (r.compare) void this.compare.open(false, r.compare.filter(i => this.find(i)));
  }
}
async function index(): Promise<Summary[]> {
  try { const r = await fetch(`${BASE}designs/index.json`, { cache: 'no-cache' }); if (r.ok) return await r.json(); } catch { /* below */ }
  if (import.meta.env.DEV) { const { summary } = await import('./summary'); return Object.values(import.meta.glob('/designs/c*.json', { eager: false, import: 'default' })).length ? (await Promise.all(Object.values(import.meta.glob('/designs/c*.json', { import: 'default' })).map(f => f()))).map(d => summary(d as Design)).sort((a, b) => a.n - b.n || a.order - b.order) : []; } return [];
}
/** The screenshot tool draws bare pictures: no interface there unless the address asks for it with ?ui. */
/** The browser's own bar takes the colour of the paper; the tab shows two stacked containers. */
const TINT = document.createElement('meta'); TINT.name = 'theme-color';
const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#dd6a08" d="M8 5h20v10H8z"/><path fill="#12312b" d="M4 17h20v10H4z"/><path stroke="#fff" stroke-opacity=".55" stroke-width="1.500" d="M12 7v6m4-6v6m4-6v6m4-6v6M8 19v6m4-6v6m4-6v6m4-6v6"/></svg>`;
export function startUi(app: App) { if (navigator.webdriver && !new URLSearchParams(location.search).has('ui')) return; const ui = new Ui(app); const link = document.querySelector<HTMLLinkElement>('link[rel=icon]') ?? document.head.appendChild(document.createElement('link')); link.rel = 'icon'; link.type = 'image/svg+xml'; link.href = `data:image/svg+xml,${encodeURIComponent(ICON)}`; document.head.append(TINT); (window as any).__ui = ui; void ui.start(); }
