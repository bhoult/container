// Poses and planned moves. A move is a uniform cubic B-spline in time, computed in Rust (crates/core/src/nav/path.rs): position, direction and
// field of view all change with continuous acceleration.
import * as THREE from 'three';
export const DT = 0.1, COLS = 7;
/** Yaw 0 looks to -Z, positive turns left; pitch up is positive (three's Euler order YXZ). `fov` is vertical at the reference shape 16:10. `inside`: 0 outdoors, 1 indoors. */
export interface Pose { x: number; y: number; z: number; yaw: number; pitch: number; fov: number; inside: number }
export const pose = (): Pose => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, fov: 50, inside: 0 });
export const wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
export const smooth = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
export const flat = (p: Pose) => new Float32Array([p.x, p.y, p.z, p.yaw, p.pitch, p.fov]);
export class Track {
  duration: number;
  constructor(private k: Float32Array) { this.duration = Math.max(0, k.length / COLS - 3) * DT; }
  at(t: number, out: Pose): Pose {
    const n = this.k.length / COLS, u = Math.min(Math.max(t / DT, 0), n - 3 - 1e-6), i = Math.floor(u), f = u - i, g = 1 - f, k = this.k; const w0 = g * g * g / 6, w1 = (3 * f * f * f - 6 * f * f + 4) / 6, w2 = (-3 * f * f * f + 3 * f * f + 3 * f + 1) / 6, w3 = f * f * f / 6; const c = (j: number) => { const a = i * COLS + j; return w0 * k[a] + w1 * k[a + COLS] + w2 * k[a + 2 * COLS] + w3 * k[a + 3 * COLS]; };
    out.x = c(0); out.y = c(1); out.z = c(2); out.yaw = c(3); out.pitch = c(4); out.fov = c(5); out.inside = c(6); return out;
  }
}
const REF = 1.6, D = Math.PI / 180;
/** Vertical field of view for a window: as designed at 16:10 and wider; narrower windows keep the width of the picture. `ease` (0..1) allows less than the full width where that would need a fisheye. */
export function fitFov(fov: number, aspect: number, ease = 0) { if (aspect >= REF) return fov; const full = 2 * Math.atan(Math.tan(fov * D / 2) * REF / aspect) / D; return full + (Math.min(full, Math.max(fov, 80)) - full) * ease; }
export function look(eye: THREE.Vector3Like, at: THREE.Vector3Like, fov: number): Pose { const x = at.x - eye.x, y = at.y - eye.y, z = at.z - eye.z; return { x: eye.x, y: eye.y, z: eye.z, yaw: Math.atan2(-x, -z), pitch: Math.atan2(y, Math.hypot(x, z)), fov, inside: 0 }; }
