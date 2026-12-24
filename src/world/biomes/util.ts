import * as THREE from 'three';
import { libSet } from '../../engine/library';
/** Mean albedo (linear) of a mixture of ground sets: [name, share, tint?]. */
export function groundColor(...mix: [string, number, [number, number, number]?][]) { const c = new THREE.Color(0, 0, 0); let n = 0; for (const [s, w, t] of mix) { const a = libSet(s)?.avg ?? [0.2, 0.18, 0.14]; c.r += a[0] * w * (t?.[0] ?? 1); c.g += a[1] * w * (t?.[1] ?? 1); c.b += a[2] * w * (t?.[2] ?? 1); n += w; } return c.multiplyScalar(1 / n); }
export const SNOWY = new THREE.Color(0.78, 0.81, 0.86);
