// A tape measure over the live view. A tap on a surface shows how far it is to what lies opposite (wall to wall, floor to ceiling); a second tap measures between the two points.
// Lines that run almost along the house are set exactly along it, so that a width is a width. What was measured stays until it is cleared or the tape is put away.
import * as THREE from 'three';
import type { App } from '../app';
import { h, icon } from './dom';
import { ftin } from './summary';

interface Line { a: THREE.Vector3; b: THREE.Vector3; kind: 'done' | 'across' | 'live' }
const SKIP = /^(veil|flames|smoke|sparks|embers|shadow)/, FAR = 60, MOST = 8;
const metres = (m: number) => `${m.toFixed(2)} m`;

export class Tape {
  on = false; /** Called when it is switched on or off. */ onchange: (() => void) | null = null;
  private art = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); private text = h('p', { role: 'status' }); private clearB = h('button', { type: 'button', class: 'text', onclick: () => this.clear() }, 'Clear');
  el = h('section', { class: 'tape', 'aria-label': 'Tape measure', hidden: true }, this.text, this.clearB, h('button', { type: 'button', class: 'round', title: 'Put the tape away (T)', 'aria-label': 'Put the tape away', onclick: () => this.set(false) }, icon('close')));
  private lines: Line[] = []; private from: THREE.Vector3 | null = null; private at: { x: number; y: number } | null = null; private drawn = '';
  constructor(private app: App) {
    this.art.setAttribute('class', 'tapeart'); this.art.setAttribute('aria-hidden', 'true');
    app.canvas.addEventListener('pointermove', e => { this.at = this.on && this.from && e.pointerType === 'mouse' && !e.buttons ? { x: e.offsetX, y: e.offsetY } : null; }); app.canvas.addEventListener('pointerleave', () => { this.at = null; });
  }
  get layer() { return this.art; }
  set(on: boolean) {
    if (on === this.on) return; this.on = on; this.clear(); this.el.hidden = !on; this.app.canvas.classList.toggle('taping', on); this.app.director.controls.onTap = on ? (x, y) => this.tap(x, y) : null; if (on && this.app.state.mode === 'tour') this.app.director.pause(); this.onchange?.();
  }
  clear() { this.lines = []; this.from = null; this.at = null; this.say(); this.draw(); }
  /** Takes back the last point or line. False when there was nothing. */
  undo() { if (this.from) { this.from = null; this.lines = this.lines.filter(l => l.kind === 'done'); } else if (!this.lines.pop()) return false; this.say(); return true; }

  // ---- finding points
  /** The first thing of the home in that direction, else the land. */
  private hit(o: THREE.Vector3, d: THREE.Vector3): { p: THREE.Vector3; n: THREE.Vector3 | null } | null {
    const home = this.app.home, wire = this.app.state.wire; let best: { p: THREE.Vector3; n: THREE.Vector3 | null; t: number } | null = null;
    if (home) {
      const ray = new THREE.Raycaster(o, d, 0.02, FAR), list: THREE.Object3D[] = []; /* the wireframe hides the solid things it is drawn from */
      const seen = (x: THREE.Object3D) => { if (!x.visible && !wire) return; const m = (x as THREE.Mesh).material as THREE.Material | undefined; if ((x as THREE.Mesh).isMesh && !SKIP.test(x.name) && !SKIP.test(x.userData.cat ?? '') && !(Array.isArray(m) ? m[0] : m)?.name.match(/^(shadow|fire_)/) && (Array.isArray(m) || m!.colorWrite)) list.push(x); x.children.forEach(seen); }; seen(home.group);
      const f = ray.intersectObjects(list, false)[0]; if (f) { const n = f.face ? f.face.normal.clone() : null; if (n) { if (f.instanceId !== undefined && (f.object as THREE.InstancedMesh).isInstancedMesh) { const m = new THREE.Matrix4(); (f.object as THREE.InstancedMesh).getMatrixAt(f.instanceId, m); n.transformDirection(m); } n.transformDirection(f.object.matrixWorld); if (n.dot(d) > 0) n.negate(); } best = { p: f.point.clone(), n, t: f.distance }; }
    }
    const w = this.app.world; if (w) for (let t = 0.1, q = 0; t < (best?.t ?? FAR); q = t, t += 0.25) if (o.y + d.y * t < w.heightAt(o.x + d.x * t, o.z + d.z * t)) { let a = q, b = t; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (o.y + d.y * m < w.heightAt(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } return { p: o.clone().addScaledVector(d, b), n: new THREE.Vector3(0, 1, 0) }; }
    return best;
  }
  private under(x: number, y: number) { const c = this.app.canvas, cam = this.app.camera; cam.updateMatrixWorld(); return this.hit(cam.position, new THREE.Vector3(x / c.clientWidth * 2 - 1, 1 - y / c.clientHeight * 2, 0.5).unproject(cam).sub(cam.position).normalize()); }
  /** Set exactly along the house when it is nearly so. */
  private along(a: THREE.Vector3, b: THREE.Vector3) { const d = b.clone().sub(a), l = d.length(); for (const k of ['x', 'y', 'z'] as const) if (Math.sqrt(Math.max(0, l * l - d[k] * d[k])) < l * 0.07) { const r = a.clone(); r[k] = b[k]; return r; } return b; }
  private tap(x: number, y: number) {
    const f = this.under(x, y); if (!f) { this.text.textContent = 'Nothing there to measure to. Try a wall, the floor or a piece of furniture.'; return; } this.lines = this.lines.filter(l => l.kind === 'done');
    if (this.from) { const b = this.along(this.from, f.p); if (b.distanceTo(this.from) > 0.005) this.lines.push({ a: this.from, b, kind: 'done' }); this.from = null; this.at = null; while (this.lines.length > MOST) this.lines.shift(); this.say(); return; }
    this.from = f.p; const n = f.n; if (n) { const k = (['x', 'y', 'z'] as const).find(k => Math.abs(n[k]) > 0.94); if (k) { const v = new THREE.Vector3(); v[k] = Math.sign(n[k]); const o = this.hit(f.p.clone().addScaledVector(v, 0.004), v); if (o && o.p.distanceTo(f.p) < 30) this.lines.push({ a: f.p, b: o.p, kind: 'across' }); } } this.say();
  }

  // ---- showing them
  private say() {
    const last = this.lines.at(-1), size = last ? last.a.distanceTo(last.b) : 0; this.clearB.hidden = !this.lines.length && !this.from;
    this.text.textContent = this.from ? (last?.kind === 'across' ? `${ftin(size)} (${metres(size)}) ${Math.abs(last.a.y - last.b.y) > size * 0.9 ? 'straight up or down' : 'straight across'}. A second point measures between the two.` : 'Now the second point.') : last ? `${ftin(size)} (${metres(size)}). Choose a point to measure again.` : 'Choose a wall, the floor or a piece of furniture.';
  }
  /** Once per frame while the home is shown. */
  draw() {
    if (!this.on) { if (this.drawn) { this.art.replaceChildren(); this.drawn = ''; } return; }
    const list = [...this.lines]; if (this.from && this.at) { const f = this.under2(this.at.x, this.at.y); if (f) { const b = this.along(this.from, f); if (b.distanceTo(this.from) > 0.03) list.push({ a: this.from, b, kind: 'live' }); } }
    const cam = this.app.camera, W = this.app.canvas.clientWidth, H = this.app.canvas.clientHeight, key = `${W} ${H} ${cam.fov} ${cam.matrixWorld.elements.map(v => v.toFixed(4)).join()} ${this.from?.toArray()} ${list.map(l => l.kind + l.a.toArray() + l.b.toArray()).join()}`; if (key === this.drawn) return; this.drawn = key; const out: string[] = [], tags: [[number, number, number, number], string, string][] = [];
    const flat = (v: THREE.Vector3) => { const p = v.clone().applyMatrix4(cam.projectionMatrix); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H] as const; }, dot = (x: number, y: number, c = '') => `<circle class="${c}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5"/>`;
    for (const l of list) {
      const a = l.a.clone().applyMatrix4(cam.matrixWorldInverse), b = l.b.clone().applyMatrix4(cam.matrixWorldInverse), near = -0.06; if (a.z > near && b.z > near) continue; const cut = (p: THREE.Vector3, q: THREE.Vector3) => p.z > near ? p.lerp(q, (p.z - near) / (p.z - q.z)) : p; const seenA = a.z <= near, seenB = b.z <= near; cut(a, b); cut(b, a);
      const [x0, y0] = flat(a), [x1, y1] = flat(b); out.push(`<path class="halo" d="M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}"/><path class="${l.kind}" d="M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}"/>`, seenA ? dot(x0, y0, l.kind) : '', seenB ? dot(x1, y1, l.kind) : '');
      const box = clip(x0, y0, x1, y1, W, H); if (!box) continue; const s = l.a.distanceTo(l.b); tags.push([box, ftin(s), metres(s)]);
    }
    if (this.from && !list.length) { const a = this.from.clone().applyMatrix4(cam.matrixWorldInverse); if (a.z < -0.06) { const [x, y] = flat(a); out.push(dot(x, y, 'live')); } }
    const put: [number, number][] = []; for (const [b, ft, m] of tags) { /* in the middle of its line, or further along where another one is in the way */ let x = 0, y = 0; for (const k of [0.5, 0.36, 0.64, 0.22, 0.78, 0.5]) { x = Math.max(70, Math.min(W - 70, b[0] + (b[2] - b[0]) * k)); y = Math.max(130, Math.min(H - 130, b[1] + (b[3] - b[1]) * k)); if (!put.some(p => Math.abs(p[0] - x) < 128 && Math.abs(p[1] - y) < 32)) break; } put.push([x, y]); out.push(`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><rect x="-62" y="-15" width="124" height="30" rx="3"/><text y="5"><tspan class="ft">${ft}</tspan><tspan dx="7">${m}</tspan></text></g>`); }
    this.art.innerHTML = out.join('');
  }
  private hoverAt = ''; private hoverCam = ''; private hoverHit: THREE.Vector3 | null = null;
  /** Under the resting pointer; looked up only when it or the camera has moved, and with the rough forms of things while the camera moves (an exact look takes some milliseconds). */
  private under2(x: number, y: number) { const c = this.app.camera.matrixWorld.elements.map(v => v.toFixed(3)).join(), still = c === this.hoverCam, k = `${x} ${y} ${c} ${still}`; this.hoverCam = c; if (k !== this.hoverAt) { this.hoverAt = k; this.hoverHit = still ? this.under(x, y)?.p ?? null : this.app.director.probe(x, y); } return this.hoverHit; }
}
/** The part of a line inside the picture (Liang and Barsky), or null. */
function clip(x0: number, y0: number, x1: number, y1: number, W: number, H: number): [number, number, number, number] | null {
  let a = 0, b = 1; const dx = x1 - x0, dy = y1 - y0; for (const [p, q] of [[-dx, x0], [dx, W - x0], [-dy, y0], [dy, H - y0]]) { if (!p) { if (q < 0) return null; continue; } const r = q / p; if (p < 0) a = Math.max(a, r); else b = Math.min(b, r); } return a > b ? null : [x0 + a * dx, y0 + a * dy, x0 + b * dx, y0 + b * dy];
}
