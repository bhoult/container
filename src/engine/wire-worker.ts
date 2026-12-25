// Finds the edges of meshes for the wireframe, off the main thread. Triangles are welded by position; each edge keeps what the line shader needs to decide how strongly to
// draw it: both face normals (outlines), how far the next line is on either side (density), how sharp the fold is, and the size of the loose piece it belongs to.
// An edge is 12 numbers of 16 bits (three texels of an RGBA16UI texture):   a.xyz n1 | b.xyz n2 | spacing1,spacing2  fold,size  windA (or kind)  windB
export interface GeoJob { t: 'geo'; id: string; pos: Float32Array | Int16Array | Uint16Array | Int8Array | Uint8Array; stride: number; off: number; scale: number; n: number; index: Uint32Array | Uint16Array | null; veg: Uint8Array | null }
export interface Placed { id: string; m: number[]; kind: number; fill: boolean; /** place of the surface's colour in `uTint`; absent: that of its kind */ tone?: number }
export interface BakeJob { t: 'bake'; token: number; key: string; parts: Placed[] }
export interface BakeOut { token: number; key: string; edges: Uint16Array; n: number; lo: number[]; size: number[]; fill: Uint16Array; fillIndex: Uint32Array; ms: number }

interface Mesh { verts: Float32Array; tri: Uint32Array; ea: Uint32Array; eb: Uint32Array; n1: Float32Array; n2: Float32Array; h: Float32Array; fold: Uint8Array; piece: Float32Array; wind: Uint16Array | null; ne: number }
const meshes = new Map<string, Mesh>();
const NONE = 255; // fold of an edge with a face on one side only

function build(j: GeoJob): Mesh {
  const { pos, stride, off, scale, n } = j; const p = new Float32Array(n * 3), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { const v = p[i * 3 + c] = pos[off + i * stride + c] * scale; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; }
  // weld by position, on a grid of a 30 000th of the size
  const g = 30000 / Math.max(1e-6, hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]); let cap = 16; while (cap < n * 2) cap *= 2; const mask = cap - 1, slot = new Int32Array(cap).fill(-1), id = new Uint32Array(n), rep = new Uint32Array(n), kx = new Int32Array(n * 3); let nv = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.round((p[i * 3] - lo[0]) * g), b = Math.round((p[i * 3 + 1] - lo[1]) * g), c = Math.round((p[i * 3 + 2] - lo[2]) * g); let k = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & mask;
    for (;;) { const s = slot[k]; if (s < 0) { slot[k] = nv; kx[nv * 3] = a; kx[nv * 3 + 1] = b; kx[nv * 3 + 2] = c; rep[nv] = i; id[i] = nv++; break; } if (kx[s * 3] === a && kx[s * 3 + 1] === b && kx[s * 3 + 2] === c) { id[i] = s; break; } k = (k + 1) & mask; }
  }
  const verts = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) verts[i * 3 + c] = p[rep[i] * 3 + c];
  const ix = j.index, nt = Math.floor((ix ? ix.length : n) / 3), at = ix ? (i: number) => id[ix[i]] : (i: number) => id[i]; const tri = new Uint32Array(nt * 3); let t = 0;
  let ecap = 16; while (ecap < nt * 6) ecap *= 2; const em = ecap - 1, es = new Int32Array(ecap).fill(-1); const mx = nt * 3; const ea = new Uint32Array(mx), eb = new Uint32Array(mx), n1 = new Float32Array(mx * 3), n2 = new Float32Array(mx * 3), h = new Float32Array(mx * 2), fold = new Uint8Array(mx).fill(NONE); let ne = 0;
  const up = new Uint32Array(nv); for (let i = 0; i < nv; i++) up[i] = i; const root = (i: number) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  for (let i = 0; i < nt; i++) {
    const a = at(i * 3), b = at(i * 3 + 1), c = at(i * 3 + 2); if (a === b || b === c || a === c) continue; const ax = verts[a * 3], ay = verts[a * 3 + 1], az = verts[a * 3 + 2]; const ux = verts[b * 3] - ax, uy = verts[b * 3 + 1] - ay, uz = verts[b * 3 + 2] - az, vx = verts[c * 3] - ax, vy = verts[c * 3 + 1] - ay, vz = verts[c * 3 + 2] - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const A = Math.hypot(nx, ny, nz); if (A < 1e-12) continue; nx /= A; ny /= A; nz /= A; tri[t++] = a; tri[t++] = b; tri[t++] = c; const ra = root(a); up[root(b)] = ra; up[root(c)] = ra;
    for (let e = 0; e < 3; e++) {
      const s = e === 0 ? a : e === 1 ? b : c, q = e === 0 ? b : e === 1 ? c : a; const l = s < q ? s : q, u = s < q ? q : s; let k = (Math.imul(l, 0x9e3779b1) ^ Math.imul(u, 0x85ebca6b)) >>> 7 & em; const H = A / Math.max(1e-9, Math.hypot(verts[s * 3] - verts[q * 3], verts[s * 3 + 1] - verts[q * 3 + 1], verts[s * 3 + 2] - verts[q * 3 + 2]));
      for (;;) {
        const w = es[k]; if (w < 0) { es[k] = ne; ea[ne] = l; eb[ne] = u; n1[ne * 3] = nx; n1[ne * 3 + 1] = ny; n1[ne * 3 + 2] = nz; h[ne * 2] = H; ne++; break; }
        if (ea[w] === l && eb[w] === u) { if (fold[w] === NONE) { const d = n1[w * 3] * nx + n1[w * 3 + 1] * ny + n1[w * 3 + 2] * nz; if (d > -0.9999) { n2[w * 3] = nx; n2[w * 3 + 1] = ny; n2[w * 3 + 2] = nz; h[w * 2 + 1] = H; fold[w] = Math.min(254, Math.round(Math.acos(Math.min(1, d)) / 0.5236 * 200)); } /* else the back of a two-sided sheet */ } break; } k = (k + 1) & em;
      }
    }
  }
  // size of each loose piece: half the diagonal of its box
  const box = new Float32Array(nv * 6); for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) { box[i * 6 + c] = Infinity; box[i * 6 + 3 + c] = -Infinity; } for (let i = 0; i < nv; i++) { const r = root(i) * 6; for (let c = 0; c < 3; c++) { const v = verts[i * 3 + c]; if (v < box[r + c]) box[r + c] = v; if (v > box[r + 3 + c]) box[r + 3 + c] = v; } }
  const piece = new Float32Array(ne); for (let e = 0; e < ne; e++) { const r = root(ea[e]) * 6; piece[e] = Math.hypot(box[r + 3] - box[r], box[r + 4] - box[r + 1], box[r + 5] - box[r + 2]) / 2; }
  let wind: Uint16Array | null = null; if (j.veg) { wind = new Uint16Array(nv); for (let i = 0; i < nv; i++) wind[i] = j.veg[rep[i] * 2] | j.veg[rep[i] * 2 + 1] << 8; }
  return { verts, tri: tri.slice(0, t), ea: ea.slice(0, ne), eb: eb.slice(0, ne), n1: n1.slice(0, ne * 3), n2: n2.slice(0, ne * 3), h: h.slice(0, ne * 2), fold: fold.slice(0, ne), piece, wind, ne };
}
const log8 = (v: number) => v <= 0 ? 0 : Math.max(1, Math.min(255, Math.round((Math.log2(v) + 12) * 14))); // 0.24 mm to 73 m; 0 = nothing on that side
function oct(x: number, y: number, z: number) { const s = 1 / (Math.abs(x) + Math.abs(y) + Math.abs(z) || 1); x *= s; y *= s; z *= s; if (z < 0) { const a = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1), b = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = a; y = b; } return Math.round((x * 0.5 + 0.5) * 255) | Math.round((y * 0.5 + 0.5) * 255) << 8; }

function bake(j: BakeJob): BakeOut {
  const t0 = performance.now(); const list = j.parts.filter(p => meshes.has(p.id)); let ne = 0, nv = 0, ni = 0; const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; const moved: Float32Array[] = [];
  for (const p of list) { const m = meshes.get(p.id)!, e = p.m, v = m.verts; const o = new Float32Array(v.length); for (let i = 0; i < v.length; i += 3) { const x = v[i], y = v[i + 1], z = v[i + 2]; for (let c = 0; c < 3; c++) { const q = o[i + c] = e[c] * x + e[4 + c] * y + e[8 + c] * z + e[12 + c]; if (q < lo[c]) lo[c] = q; if (q > hi[c]) hi[c] = q; } } moved.push(o); ne += m.ne; if (p.fill) { nv += v.length / 3; ni += m.tri.length; } }
  if (!ne) { lo.fill(0); hi.fill(1); } const size = hi.map((v, c) => Math.max(1e-4, v - lo[c])); const W = 1024, rows = Math.max(1, Math.ceil(ne / W)); const edges = new Uint16Array(W * 3 * rows * 4), fill = new Uint16Array(nv * 4), fillIndex = new Uint32Array(ni); let w = 0, fv = 0, fi = 0;
  list.forEach((p, k) => {
    const m = meshes.get(p.id)!, v = moved[k], e = p.m; const q = new Uint16Array(v.length); for (let i = 0; i < v.length; i++) q[i] = Math.round((v[i] - lo[i % 3]) / size[i % 3] * 65535);
    const det = e[0] * (e[5] * e[10] - e[6] * e[9]) - e[4] * (e[1] * e[10] - e[2] * e[9]) + e[8] * (e[1] * e[6] - e[2] * e[5]); const sc = Math.cbrt(Math.abs(det)) || 1, flip = det < 0 ? -1 : 1;
    const c0 = Math.hypot(e[0], e[1], e[2]) ** 2 || 1, c1 = Math.hypot(e[4], e[5], e[6]) ** 2 || 1, c2 = Math.hypot(e[8], e[9], e[10]) ** 2 || 1; const nrm = (a: Float32Array, i: number) => { const x = a[i] / c0, y = a[i + 1] / c1, z = a[i + 2] / c2; return oct(flip * (e[0] * x + e[4] * y + e[8] * z), flip * (e[1] * x + e[5] * y + e[9] * z), flip * (e[2] * x + e[6] * y + e[10] * z)); };
    for (let i = 0; i < m.ne; i++, w += 12) {
      const a = m.ea[i], b = m.eb[i]; edges[w] = q[a * 3]; edges[w + 1] = q[a * 3 + 1]; edges[w + 2] = q[a * 3 + 2]; edges[w + 3] = nrm(m.n1, i * 3); edges[w + 4] = q[b * 3]; edges[w + 5] = q[b * 3 + 1]; edges[w + 6] = q[b * 3 + 2]; edges[w + 7] = m.fold[i] === NONE ? edges[w + 3] : nrm(m.n2, i * 3);
      edges[w + 8] = log8(m.h[i * 2] * sc) | log8(m.h[i * 2 + 1] * sc) << 8; edges[w + 9] = m.fold[i] | log8(m.piece[i] * sc) << 8; edges[w + 10] = m.wind ? m.wind[a] : p.kind; edges[w + 11] = m.wind ? m.wind[b] : 0;
    }
    if (p.fill) { const n = v.length / 3; for (let i = 0; i < n; i++) { fill[(fv + i) * 4] = q[i * 3]; fill[(fv + i) * 4 + 1] = q[i * 3 + 1]; fill[(fv + i) * 4 + 2] = q[i * 3 + 2]; fill[(fv + i) * 4 + 3] = p.tone ?? p.kind; } for (let i = 0; i < m.tri.length; i++) fillIndex[fi++] = m.tri[i] + fv; fv += n; }
  });
  return { token: j.token, key: j.key, edges, n: ne, lo, size, fill, fillIndex, ms: performance.now() - t0 };
}
self.onmessage = (e: MessageEvent<GeoJob | BakeJob | { t: 'drop'; keep: string[] }>) => {
  const j = e.data; if (j.t === 'geo') { if (!meshes.has(j.id)) meshes.set(j.id, build(j)); } else if (j.t === 'drop') { const k = new Set(j.keep); for (const id of [...meshes.keys()]) if (!k.has(id)) meshes.delete(id); }
  else { const o = bake(j); (self as any).postMessage(o, [o.edges.buffer, o.fill.buffer, o.fillIndex.buffer]); }
};
