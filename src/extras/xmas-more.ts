// What medium and high add to the Christmas lights of xmas.ts: icicles under the eaves, frames round doors and windows, and in the yard lights along the path, trees made of nothing but
// light, and deer of bent wire. Only shapes and places are worked out here, as bulbs on wires; xmas.ts makes them shine.
import * as THREE from 'three';
import type { World } from '../world/world';
import type { Home } from '../house/home';
import { under, type Plan, type Run } from './xmas-route';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), DOWN = V(0, -1, 0), UP = V(0, 1, 0);
const hash = (i: number) => { const s = Math.sin(i * 91.7 + 3.1) * 43758.5453; return s - Math.floor(s); };
/** A bulb: socket, direction, and which of the four colours. */
export interface Dot { p: THREE.Vector3; d: THREE.Vector3; k: number }
/** Bulbs with their wires (thin), and the rods that carry them. */
export class Shape {
  dots: Dot[] = []; wires: THREE.Vector3[][] = []; rods: THREE.Vector3[][] = [];
  /** Bulbs every `step` metres along a wire or rod. `d`: where they point. */
  along(pts: THREE.Vector3[], step: number, k: (i: number) => number, d: (p: THREE.Vector3, i: number) => THREE.Vector3, rod = false) {
    (rod ? this.rods : this.wires).push(pts); let rest = step / 2, i = 0; for (let j = 0; j + 1 < pts.length; j++) { const a = pts[j], b = pts[j + 1], n = a.distanceTo(b); for (; rest < n; rest += step) { const p = a.clone().lerp(b, rest / n); this.dots.push({ p, d: d(p, i), k: k(i) }); i++; } rest -= n; } return this;
  }
  /** Set down at a place, turned about the vertical. */
  put(s: Shape, at: THREE.Vector3, turn = 0, size = 1) { const f = (p: THREE.Vector3) => p.clone().multiplyScalar(size).applyAxisAngle(UP, turn).add(at); for (const q of s.dots) this.dots.push({ p: f(q.p), d: q.d.clone().applyAxisAngle(UP, turn), k: q.k }); this.wires.push(...s.wires.map(w => w.map(f))); this.rods.push(...s.rods.map(w => w.map(f))); }
}

/** Strands of unequal length under a string at a roof's edge. They end above heads, roofs, decks, and hardly come down before a wall. Returns how many bulbs hang there. */
export function icicles(out: Shape, plan: Plan, r: Run): number {
  const LONG = [0.30, 0.52, 0.38, 0.66, 0.24, 0.48, 0.34, 0.58], len = r.a.distanceTo(r.b), n = Math.floor(len / 0.135), most = r.kind === 'box' || r.back < 0.25 ? 0.27 : 0.66, before = out.dots.length; const q = V(0, 0, 0);
  const hits = (p: THREE.Vector3) => plan.solid(p, 0.02) || plan.roofs.some(o => p.x > o.rect[0] && p.x < o.rect[2] && p.z > o.rect[1] && p.z < o.rect[3] && p.y > under(o, p.x, p.z) - 0.02 && p.y < under(o, p.x, p.z) + 0.3 && !(r.kind !== 'box' && p.y > r.a.y - 0.12 && Math.abs(under(o, p.x, p.z) - p.y) < 0.35 && Math.abs(r.a.y - under(o, p.x, p.z)) < 0.35));
  for (let i = 0; i < n; i++) { const o = r.a.clone().lerp(r.b, (i + 0.5) / n); r.lay?.(o); const p = o.clone().addScaledVector(r.out, r.kind === 'box' ? 0.006 : 0.06); /* clear of the gutter's belly */ if (r.kind !== 'box') p.y -= 0.02; let l = Math.min(most, LONG[i % LONG.length] * (0.9 + 0.2 * hash(i + p.x))); l = Math.min(l, p.y - plan.floor(p.x, p.z, p.y - 0.5) - 2.05); for (let s = 0.1; s < l + 0.08; s += 0.05) if (hits(q.copy(p).setY(p.y - s))) { l = s - 0.12; break; } if (l < 0.1) continue; out.along([o, p, p.clone().setY(p.y - l)], 0.095, () => i, (_, j) => V(0.35 * (hash(i * 7 + j) - 0.5), -1, 0.35 * (hash(i * 5 + j) - 0.5)).addScaledVector(r.out, 0.12).normalize()); }
  return out.dots.length - before;
}

/** An outline to hang round a door or window: its corners, which way it faces, and whether anybody at the front sees it. */
export interface Frame { pts: THREE.Vector3[]; out: THREE.Vector3; front: boolean }
/** Round every door and window in an outside wall of a container, on its casing. Round and pointed ones are left as they are. */
export function frames(plan: Plan, home: Home): Frame[] {
  const res: Frame[] = [], M = 0.075, d = home.design as any; const N: Record<string, [number, number]> = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
  for (const o of d.openings ?? []) {
    if (o.type === 'open' || o.type === 'garage' || /arched|round|clerestory|barn/.test(o.style ?? '')) continue; const b = plan.boxes.find(q => q.id === o.c), n = N[o.side]; if (!b || b.link || b.c.stand || !n || b.c.doors === o.side) continue;
    const x = n[0] === 0, face = n[1] > 0 ? b.z1 : n[1] < 0 ? b.z : n[0] > 0 ? b.x1 : b.x, u0 = Math.min(...(o.span as number[])) - M, u1 = Math.max(...(o.span as number[])) + M, floor = b.y + 0.17, y0 = floor + (o.sill !== undefined ? o.sill - M : 0.02), y1 = floor + (o.head ?? 2.1) + M, m = (u0 + u1) / 2, out = V(n[0], 0, n[1]);
    const clad = (b.c.clad ?? []).some((k: any) => k.side === o.side && (!k.span || Math.min(...k.span) < u1 && Math.max(...k.span) > u0)), f = (u: number, y: number) => V(x ? u : face, y, x ? face : u).addScaledVector(out, clad ? 0.062 : 0.022), mid = f(m, (y0 + y1) / 2); if (plan.solid(mid.clone().addScaledVector(out, 0.3)) || plan.solid(mid.clone().addScaledVector(out, 0.9))) continue;
    const pts = [f(u0, y0), f(u0, y1), f(u1, y1), f(u1, y0)]; if (o.sill !== undefined) pts.push(f(u0, y0)); res.push({ pts, out, front: !!o.entry || out.dot(plan.hero.clone().sub(mid).setY(0).normalize()) > 0.35 });
  } return res;
}

/** A cone of strands from a pole, with a star on it. */
export function cone(h: number, r: number, n: number): Shape {
  const s = new Shape(), top = V(0, h, 0); s.rods.push([V(0, 0, 0), top]); const ring: THREE.Vector3[] = []; for (let i = 0; i <= 24; i++) ring.push(V(Math.cos(i / 12 * Math.PI) * r, 0.06, Math.sin(i / 12 * Math.PI) * r)); s.rods.push(ring);
  for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, o = V(Math.cos(a), 0.25, Math.sin(a)).normalize(); s.along([V(Math.cos(a) * r, 0.06, Math.sin(a) * r), top.clone().add(V(Math.cos(a) * 0.02, -0.04, Math.sin(a) * 0.02))], 0.105, j => i + Math.floor(j / 3), () => o); }
  const star: THREE.Vector3[] = []; for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + i / 5 * Math.PI, q = i % 2 ? 0.075 : 0.18; star.push(V(Math.cos(a) * q, h + 0.17 + Math.sin(a) * q, 0)); } for (const z of [-0.012, 0.012]) s.along(star.map(p => p.clone().setZ(z)), 0.05, () => 3, p => V(p.x, p.y - h - 0.17, z * 30).normalize(), true); return s;
}
/** A deer of bent wire, life size, looking about or with its head down. It stands along x, nose towards +x. */
export function deer(graze: boolean): Shape {
  const s = new Shape(), P = (x: number, y: number, z = 0) => V(x, y, z), warm = () => 3, out = (p: THREE.Vector3) => V(p.x * 0.3, p.y - 0.7, p.z * 6).normalize(), wire = (...p: THREE.Vector3[]) => s.along(new THREE.CatmullRomCurve3(p).getPoints(p.length * 4), 0.062, warm, out, true), both = (f: (z: number) => THREE.Vector3[]) => { wire(...f(1)); wire(...f(-1)); };
  // the body: two outlines and five hoops round it
  both(z => [P(0.36, 0.72, 0.05 * z), P(0.26, 0.90, 0.07 * z), P(0.02, 0.86, 0.10 * z), P(-0.30, 0.89, 0.10 * z), P(-0.45, 0.78, 0.06 * z)]); both(z => [P(0.36, 0.72, 0.05 * z), P(0.22, 0.57, 0.09 * z), P(-0.04, 0.55, 0.12 * z), P(-0.28, 0.61, 0.10 * z), P(-0.45, 0.78, 0.06 * z)]);
  for (const [x, lo, hi, w] of [[0.24, 0.575, 0.895, 0.115], [0.08, 0.55, 0.868, 0.14], [-0.09, 0.553, 0.865, 0.145], [-0.27, 0.605, 0.885, 0.135]]) { const p: THREE.Vector3[] = []; for (let i = 0; i <= 16; i++) { const a = i / 8 * Math.PI; p.push(P(x, (lo + hi) / 2 + Math.sin(a) * (hi - lo) / 2, Math.cos(a) * w)); } s.along(p, 0.062, warm, out, true); }
  both(z => [P(0.27, 0.62, 0.09 * z), P(0.29 + 0.03 * z, 0.36, 0.09 * z), P(0.27 + 0.07 * z, 0.0, 0.09 * z)]); both(z => [P(-0.32, 0.68, 0.10 * z), P(-0.33, 0.50, 0.10 * z), P(-0.45 + 0.04 * z, 0.34, 0.09 * z), P(-0.41 + 0.07 * z, 0.0, 0.09 * z)]); wire(P(-0.45, 0.79), P(-0.52, 0.76), P(-0.53, 0.66));
  // neck and head, bent down as one for the one that grazes
  const base = P(0.30, 0.80), c = Math.cos(-1.75), q = Math.sin(-1.75), g = (x: number, y: number, z = 0) => { if (!graze) return P(x, y, z); const u = (x - base.x) * 1.25, v = (y - base.y) * 1.25; return P(base.x + 0.06 + u * c - v * q, base.y + u * q + v * c, z); }; const head = (...p: number[][]) => wire(...p.map(k => g(k[0], k[1], k[2] ?? 0)));
  for (const z of [1, -1]) { head([0.36, 0.72, 0.05 * z], [0.47, 0.94, 0.045 * z], [0.52, 1.06, 0.04 * z], [0.66, 1.03, 0.028 * z], [0.70, 1.07, 0]); head([0.24, 0.895, 0.05 * z], [0.35, 1.04, 0.045 * z], [0.43, 1.19, 0.04 * z], [0.54, 1.185, 0.035 * z], [0.70, 1.07, 0]); head([0.43, 1.19, 0.04 * z], [0.35, 1.25, 0.12 * z], [0.39, 1.20, 0.10 * z]); }
  if (!graze) for (const z of [1, -1]) { head([0.46, 1.20, 0.03 * z], [0.36, 1.33, 0.13 * z], [0.33, 1.49, 0.22 * z], [0.42, 1.63, 0.25 * z]); head([0.37, 1.32, 0.12 * z], [0.47, 1.40, 0.14 * z], [0.50, 1.50, 0.15 * z]); head([0.33, 1.49, 0.22 * z], [0.44, 1.52, 0.24 * z], [0.50, 1.60, 0.27 * z]); }
  return s;
}

/** Where things may stand in the yard: level, dry, off the way and out of the camera's, clear of what grows and stands there; in the picture of the home, but not before its door. */
export class Yard {
  private spots: { x: number; z: number; y: number; free: number; cost: number }[] = []; private used: number[][] = [];
  constructor(private plan: Plan, private world: World, way: number[][], taken: number[][]) {
    const T = world.terrain, plot = T.plot, eye = plot.hero.eye, look = plot.hero.look, l = Math.hypot(look[0] - eye[0], look[2] - eye[2]) || 1, dx = (look[0] - eye[0]) / l, dz = (look[2] - eye[2]) / l, door = plot.door, el = Math.hypot(door.x - eye[0], door.z - eye[2]) || 1, q = V(0, 0, 0);
    const things: number[][] = [...taken]; { const o = world.obstacles(); for (let i = 0; i + 3 < o.length; i += 4) if (o[i + 3] > 0.15) things.push([o[i], o[i + 1], o[i + 2]]); const c = world.scatter.crowns; for (let i = 0; i + 4 < c.length; i += 5) things.push([c[i], c[i + 1], c[i + 2] > 5 ? 0.5 : c[i + 3] * 0.8]); const b = world.scatter.bushes; for (let i = 0; i + 2 < b.length; i += 3) things.push([b[i], b[i + 1], b[i + 2] * 0.7]); } const near = things.filter(t => plot.dist(t[0], t[1]) < 14), low = way.filter(w => w[1] < 3.2);
    for (let z = plot.lo.z - 8; z <= plot.hi.z + 9; z += 0.4) for (let x = plot.lo.x - 8; x <= plot.hi.x + 8; x += 0.4) {
      let free = Math.min(plot.clear(x, z) - 0.55, T.pathDist(x, z, 4) - 0.25, 2.4); if (free < 0.7) continue; const y = world.heightAt(x, z); if (world.waterAt(x, z) > y - 0.08) continue; for (const t of near) free = Math.min(free, Math.hypot(x - t[0], z - t[1]) - t[2] - 0.15); if (free < 0.7) continue; for (const w of low) free = Math.min(free, Math.hypot(x - w[0], z - w[2]) - 0.75); if (free < 0.7) continue;
      let steep = 0; for (let a = 0; a < 8; a++) steep = Math.max(steep, Math.abs(world.heightAt(x + Math.cos(a * Math.PI / 4), z + Math.sin(a * Math.PI / 4)) - y)); if (steep > 0.16) continue;
      const px = x - eye[0], pz = z - eye[2], a = px * dx + pz * dz, b = Math.abs(px * dz - pz * dx), seen = a > 5 && b < a * 0.5; let hid = false; if (seen) for (let i = 1; i < 16 && !hid; i++) hid = plan.solid(q.set(eye[0] + px * i / 16, eye[1] + (y + 0.7 - eye[1]) * i / 16, eye[2] + pz * i / 16));
      const t = (px * (door.x - eye[0]) + pz * (door.z - eye[2])) / el, off = Math.abs(px * (door.z - eye[2]) - pz * (door.x - eye[0])) / el, before = t > 0 && t < el + 1 ? Math.max(0, 1.9 - off) : 0; let cost = 0.32 * Math.max(0, plot.dist(x, z) - 2) + (seen ? 0 : 4) + (hid ? 6.5 : 0) + before * 3 + (a > 0 ? 6 * Math.max(0, 1 - a / Math.max(6.5, l * 0.45)) : 0) + 0.12 * Math.hypot(x - door.x, z - door.z); if (seen) cost += 12 * Math.max(0, b / a - 0.3);
      this.spots.push({ x, z, y, free, cost });
    }
  }
  /** The best free place for something of radius r; what comes later keeps its distance from it. */
  place(r: number, apart = 3): THREE.Vector3 | null {
    let best: { x: number; z: number; y: number } | null = null, least = 9; for (const s of this.spots) { if (s.free < r || s.cost >= least) continue; let c = s.cost, no = false; for (const u of this.used) { const d = Math.hypot(s.x - u[0], s.z - u[1]) - u[2] - r; if (d < 0.5) { no = true; break; } c += Math.max(0, apart - d) * 0.5; } if (!no && c < least) { least = c; best = s; } } if (!best) return null; this.used.push([best.x, best.z, r]); return V(best.x, best.y, best.z);
  }
  /** Small lights on stakes along both sides of the way to the door. Returns their feet, side by side. */
  path(far = 10.5, step = 0.95): THREE.Vector3[][] {
    const s = this.world.terrain.way.s, T = this.world.terrain, plot = T.plot, res: THREE.Vector3[][] = []; let rest = 0.35, gone = 0; for (let i = s.length / 3 - 1; i > 0 && gone < far; i--) { const x = s[i * 3], z = s[i * 3 + 1], ex = s[i * 3 - 3] - x, ez = s[i * 3 - 2] - z, n = Math.hypot(ex, ez); if (n < 1e-4) continue; for (; rest < n && gone + rest < far; rest += step) { const w = Math.min(s[i * 3 + 2] + (s[i * 3 - 1] - s[i * 3 + 2]) * rest / n, 1.6) + 0.16, pair: THREE.Vector3[] = []; for (const k of [1, -1]) { const u = x + ex * rest / n - ez / n * w * k, v = z + ez * rest / n + ex / n * w * k, y = this.world.heightAt(u, v); if (plot.clear(u, v) < 0.12 || T.pathDist(u, v, 3) < 0.05 || this.world.waterAt(u, v) > y - 0.03) continue; pair.push(V(u, y, v)); this.used.push([u, v, 0.1]); } if (pair.length) res.push(pair); } rest -= n; gone += n; } return res;
  }
}
