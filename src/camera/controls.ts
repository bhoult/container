// Everything the viewer does with mouse, wheel, touch, keys, gamepad or the on-screen stick, gathered between frames and handed to the director.
// Nothing here moves the camera. Works by the clock, not by the frame, so it feels the same at 30 and at 240 frames a second.
/** What was asked for since the last frame. Angles in units of picture heights (the director knows the field of view), moves -1..1. */
export interface Wish { turnX: number; turnY: number; panX: number; panY: number; zoom: number; atX: number; atY: number; right: number; ahead: number; up: number; hurry: boolean; ghost: boolean; stickX: number; stickY: number; kind: '' | 'drag' | 'wheel' | 'key' }
interface Finger { x: number; y: number; x0: number; y0: number; button: number; live: boolean; type: string }
const MOVE = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyQ', 'KeyE', 'KeyC']);
const typing = (e: Event) => !!(e.target as HTMLElement | null)?.closest?.('input,textarea,select,[contenteditable=true]');

export class Controls {
  /** Set by the ui: double-click or double-tap, in canvas pixels. */
  onGo: ((x: number, y: number) => void) | null = null; /** While set, a click or tap (not a drag) goes here instead, in canvas pixels. */ onTap: ((x: number, y: number) => void) | null = null; /** The key of the orbit (3) was pressed. */ onWhole: (() => void) | null = null; enabled = true; private last = 0;
  private keys = new Set<string>(); private fingers = new Map<number, Finger>(); private w = { turnX: 0, turnY: 0, panX: 0, panY: 0, zoom: 0, drag: false, wheel: false, tap: false }; private at = { x: 0, y: 0 }; private sx = 0; private sy = 0; private spinX = 0; private spinY = 0; private lastMove = 0; private tap = { t: 0, x: 0, y: 0 }; private pad = false; private off: (() => void)[] = [];
  constructor(private el: HTMLElement) {
    const on = (t: EventTarget, n: string, f: (e: any) => void, o?: AddEventListenerOptions) => { t.addEventListener(n, f, o); this.off.push(() => t.removeEventListener(n, f, o)); }; el.style.touchAction = 'none';
    on(el, 'pointerdown', e => this.down(e)); on(el, 'pointermove', e => this.move(e)); on(el, 'pointerup', e => this.up(e)); on(el, 'pointercancel', e => this.up(e)); on(el, 'lostpointercapture', e => this.up(e)); on(el, 'contextmenu', e => e.preventDefault()); on(el, 'wheel', e => this.wheel(e), { passive: false }); on(el, 'dblclick', e => { if (this.enabled && e.button === 0 && !this.onTap) this.onGo?.(e.offsetX, e.offsetY); });
    // while a home opens its picture lies over the canvas: a drag, the wheel or a key counts all the same, and the pointer goes on with the canvas underneath
    const over = (e: Event) => document.body.dataset.view === 'home' && !!(e.target as HTMLElement | null)?.closest?.('.stage'); on(window, 'pointerdown', e => { if (over(e)) this.down(e); }); on(window, 'wheel', e => { if (over(e)) this.wheel(e); }, { passive: false }); on(window, 'keydown', e => { if (MOVE.has(e.code) && !typing(e) && !e.ctrlKey && !e.metaKey && !e.altKey && document.querySelector('body[data-view=home] .stage:not([hidden])')) this.w.tap = true; if (e.key === '3' && !e.repeat && !typing(e) && !e.ctrlKey && !e.metaKey && !e.altKey) this.onWhole?.(); });
    on(window, 'keydown', e => { if (!this.enabled || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return; if (MOVE.has(e.code) || e.code.startsWith('Shift') || e.code === 'KeyG') { this.keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); } }); on(window, 'keyup', e => this.keys.delete(e.code)); on(window, 'blur', () => { this.keys.clear(); this.fingers.clear(); this.sx = this.sy = 0; }); on(document, 'visibilitychange', () => this.keys.clear()); on(window, 'gamepadconnected', () => { this.pad = true; });
  }
  dispose() { this.off.forEach(f => f()); }
  /** On-screen stick: each -1..1, y forward; (0, 0) when let go. */
  stick(x: number, y: number) { this.sx = Math.max(-1, Math.min(1, x)); this.sy = Math.max(-1, Math.min(1, y)); }
  /** Optional: hide the pointer and look round without holding a button. Esc releases it (the browser's rule). */
  lock(on = true) { if (on) void (this.el.requestPointerLock?.() as unknown as Promise<void> | undefined)?.catch?.(() => {}); else if (document.pointerLockElement === this.el) document.exitPointerLock(); }
  get locked() { return document.pointerLockElement === this.el; }
  private down(e: PointerEvent) { if (!this.enabled || (e.pointerType === 'mouse' && e.button > 2)) return; try { this.el.setPointerCapture(e.pointerId); } catch { /* the pointer is gone already */ } (document.activeElement as HTMLElement | null)?.blur?.(); this.spinX = this.spinY = 0; this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, button: e.button, live: false, type: e.pointerType }); }
  private move(e: PointerEvent) {
    const h = this.el.clientHeight || 1; if (this.locked) { this.w.turnX -= e.movementX / h; this.w.turnY -= e.movementY / h; this.w.drag = true; return; } this.at.x = e.offsetX; this.at.y = e.offsetY; const f = this.fingers.get(e.pointerId); if (!f) return;
    const dx = (e.clientX - f.x) / h, dy = (e.clientY - f.y) / h; if (!f.live) { if (Math.hypot(e.clientX - f.x0, e.clientY - f.y0) < (f.type === 'mouse' ? 3 : 8)) return; f.live = true; f.x = e.clientX; f.y = e.clientY; return; } // a click is not a drag; and no jump when it becomes one
    if (this.fingers.size >= 2) { const o = [...this.fingers.values()].find(q => q !== f)!; const before = Math.hypot(f.x - o.x, f.y - o.y), after = Math.hypot(e.clientX - o.x, e.clientY - o.y); this.w.panX += dx / 2; this.w.panY += dy / 2; this.w.zoom += (after - before) / h * 2.2; this.at.x = (e.clientX + o.x) / 2 - this.el.getBoundingClientRect().left; this.at.y = (e.clientY + o.y) / 2 - this.el.getBoundingClientRect().top; }
    else if (f.button === 0 && !e.shiftKey) { this.w.turnX += dx; this.w.turnY += dy; const now = performance.now(), dt = Math.max(4, now - this.lastMove) / 1000; const k = Math.min(1, dt * 30); this.spinX += (dx / dt - this.spinX) * k; this.spinY += (dy / dt - this.spinY) * k; this.lastMove = now; } else { this.w.panX += dx; this.w.panY += dy; }
    f.x = e.clientX; f.y = e.clientY; this.w.drag = true;
  }
  private up(e: PointerEvent) {
    const f = this.fingers.get(e.pointerId); if (!f) return; this.fingers.delete(e.pointerId); if (performance.now() - this.lastMove > 60) this.spinX = this.spinY = 0; // held still before letting go: no after-swing
    if (!f.live && this.onTap && e.type === 'pointerup' && f.button === 0) { const r = this.el.getBoundingClientRect(); this.onTap(f.x - r.left, f.y - r.top); return; }
    if (!f.live && f.type === 'touch') { const t = performance.now(); if (t - this.tap.t < 320 && Math.hypot(f.x - this.tap.x, f.y - this.tap.y) < 30) { const r = this.el.getBoundingClientRect(); this.onGo?.(f.x - r.left, f.y - r.top); this.tap.t = 0; } else this.tap = { t, x: f.x, y: f.y }; }
  }
  private wheel(e: WheelEvent) { if (!this.enabled) return; e.preventDefault(); const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1; const d = Math.max(-240, Math.min(240, e.deltaY * unit)); this.w.zoom -= d / (e.ctrlKey ? 90 : 420); this.at.x = e.offsetX; this.at.y = e.offsetY; this.w.wheel = true; } // ctrlKey: a pinch on a trackpad
  /** Collect and reset. `dt` in seconds. */
  read(dt: number): Wish {
    const k = (c: string) => this.keys.has(c) ? 1 : 0; let right = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), ahead = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown'), up = k('KeyE') - k('KeyQ') - k('KeyC'); let hurry = !!(k('ShiftLeft') + k('ShiftRight')); let { turnX, turnY } = this.w; let { panX, panY, zoom } = this.w; const { drag, wheel, tap } = this.w; let kind: Wish['kind'] = drag ? 'drag' : wheel ? 'wheel' : tap ? 'key' : ''; const t = performance.now(); if (t - this.last > 400) turnX = turnY = panX = panY = zoom = 0; this.last = t; /* nobody has listened for a while: that something was asked for counts, not how far */ let sx = 0, sy = 0;
    if (!this.fingers.size && (this.spinX || this.spinY)) { const f = Math.exp(-dt * 9); turnX += this.spinX * dt; turnY += this.spinY * dt; this.spinX *= f; this.spinY *= f; if (Math.hypot(this.spinX, this.spinY) < 0.004) this.spinX = this.spinY = 0; }
    if (this.pad) for (const g of navigator.getGamepads?.() ?? []) { if (!g || g.mapping !== 'standard') continue; const z = (v: number) => Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86; right += z(g.axes[0]); ahead -= z(g.axes[1]); const lx = z(g.axes[2]), ly = z(g.axes[3]); if (lx || ly) { sx = lx; sy = ly; } up += g.buttons[7].value - g.buttons[6].value; if (g.buttons[10].pressed || g.buttons[0].pressed) hurry = true; }
    right += this.sx; ahead += this.sy; const l = Math.max(1, Math.hypot(right, ahead)); right /= l; ahead /= l; if (!kind && (Math.abs(right) + Math.abs(ahead) + Math.abs(up) + Math.abs(sx) + Math.abs(sy) > 0.02)) kind = 'key';
    this.w = { turnX: 0, turnY: 0, panX: 0, panY: 0, zoom: 0, drag: false, wheel: false, tap: false }; return { turnX, turnY, panX, panY, zoom, atX: this.at.x, atY: this.at.y, right, ahead, up: Math.max(-1, Math.min(1, up)), hurry, ghost: !!k('KeyG'), stickX: sx, stickY: sy, kind };
  }
  /** Forget what is pending (after the camera was put somewhere else). */
  clear() { this.w = { turnX: 0, turnY: 0, panX: 0, panY: 0, zoom: 0, drag: false, wheel: false, tap: false }; this.spinX = this.spinY = 0; }
}
