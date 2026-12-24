// The distance as real geometry: a right-triangulated mesh over an offline relief, fine where the land is broken and seen from near, coarse elsewhere.
// Error-driven (after Evans et al., "RTIN"): every vertex carries the largest error it would leave out, measured in the size it has seen from the house.
import * as THREE from 'three';
import { pace } from './noise';
import type { Relief } from './relief';
/** `inner`: half edge of the square in the middle that is left out (a multiple of 64 cells); `radius`: beyond it nothing is drawn; `eps`: allowed error as an angle seen from the house. */
export async function farMesh(r: Relief, inner: number, radius: number, eps: number) {
  const p = pace();
  const n = r.n, T = n - 1, h = r.h, half = r.half, cell = r.cell; const err = new Float32Array(n * n); const nt = T * T * 2 - 2, np = nt - T * T; const I = Math.round(inner / cell), C = T / 2;
  for (let i = nt - 1; i >= 0; i--) {
    if ((i & 4095) === 0 && p.late()) await p.rest();
    let id = i + 2, ax = 0, ay = 0, bx = 0, by = 0, cx = 0, cy = 0; if (id & 1) bx = by = cx = T; else ax = ay = cy = T;
    while ((id >>= 1) > 1) { const mx = ax + bx >> 1, my = ay + by >> 1; if (id & 1) { bx = ax; by = ay; ax = cx; ay = cy; } else { ax = bx; ay = by; bx = cx; by = cy; } cx = mx; cy = my; }
    const mx = ax + bx >> 1, my = ay + by >> 1, k = my * n + mx; const dx = Math.abs(mx - C), dy = Math.abs(my - C), d = Math.hypot(dx, dy) * cell; let e = Math.abs((h[ay * n + ax] + h[by * n + bx]) / 2 - h[k]) / (Math.max(d, inner) * eps);
    if (d > radius * 1.1) e *= 0.05; if (Math.max(dx, dy) === I) e = 1e9; // the inner edge keeps every point, to meet the near mesh
    if (i < np) { cx = mx + my - ay; cy = my + ax - mx; e = Math.max(e, err[(ay + cy >> 1) * n + (ax + cx >> 1)], err[(by + cy >> 1) * n + (bx + cx >> 1)]); } if (e > err[k]) err[k] = e;
  }
  const S = 8, out = Array.from({ length: S }, () => ({ id: new Map<number, number>(), pos: [] as number[], nor: [] as number[], idx: [] as number[] }));
  const vert = (o: (typeof out)[0], x: number, y: number) => { const k = y * n + x; let v = o.id.get(k); if (v !== undefined) return v; v = o.pos.length / 3; o.id.set(k, v); o.pos.push(x * cell - half, h[k], y * cell - half); const gx = (h[y * n + Math.min(T, x + 1)] - h[y * n + Math.max(0, x - 1)]) / (2 * cell), gz = (h[Math.min(T, y + 1) * n + x] - h[Math.max(0, y - 1) * n + x]) / (2 * cell), q = 1 / Math.hypot(gx, 1, gz); o.nor.push(-gx * q, q, -gz * q); return v; };
  const todo = [T, T, 0, 0, 0, T, 0, 0, T, T, T, 0]; // triangles still to look at, last first
  for (let k = 0; todo.length; k++) {
    if ((k & 2047) === 2047 && p.late()) await p.rest();
    const cy = todo.pop()!, cx = todo.pop()!, by = todo.pop()!, bx = todo.pop()!, ay = todo.pop()!, ax = todo.pop()!; const mx = ax + bx >> 1, my = ay + by >> 1; if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && err[my * n + mx] > 1) { todo.push(bx, by, cx, cy, mx, my, cx, cy, ax, ay, mx, my); continue; }
    const x = (ax + bx + cx) / 3 - C, y = (ay + by + cy) / 3 - C; if (Math.max(Math.abs(x), Math.abs(y)) < I || Math.hypot(x, y) * cell > radius) continue; const o = out[Math.floor((Math.atan2(y, x) / Math.PI + 1) * S / 2) % S]; o.idx.push(vert(o, ax, ay), vert(o, bx, by), vert(o, cx, cy));
  }
  const geos: THREE.BufferGeometry[] = []; for (const o of out) { if (!o.idx.length) continue; if (p.late()) await p.rest(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.nor, 3)); g.setIndex(o.idx); g.computeBoundingSphere(); g.computeBoundingBox(); geos.push(g); } return geos;
}
