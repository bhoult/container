// Runs in the page: where does the tour's camera come within `reach` metres of a tree or bush? Looks at the points of the real models, so a pine may stand close as long as its lowest branches are higher.
// Used by tools/sweep.mjs, and by hand as the `js` of a state:  const A=window.__app.app;await A.director.ready;return JSON.stringify((NEAR)(A,0.7))
export function nearTrees(A, reach) {
  const d = A.director, T = d.tour, found = []; if (!T) return found; const fields = []; A.ctx.scene.traverse(o => { if (o.name === 'veg' && o.e) fields.push(o); }); if (!fields.length) return ['no plants found in the scene'];
  const eyes = []; for (let s = 0; s <= T.duration; s += 0.15) { const p = T.at(s, {}); eyes.push([p.x ?? p.p?.x, p.y ?? p.p?.y, p.z ?? p.p?.z, s]); } if (!Number.isFinite(eyes[0][0])) return ['cannot read the tour'];
  for (const f of fields) { const off = f.matrixWorld.elements; for (const e of f.e) { const meta = e.plant.meta; if (meta.height < 0.9) continue; const lod = e.plant.lods[Math.min(1, e.plant.lods.length - 1)];
    for (let i = 0; i < e.m.length; i += 16) { const m = e.m.subarray(i, i + 16), k = Math.hypot(m[0], m[1], m[2]), x = m[12] + off[12], y = m[13] + off[13], z = m[14] + off[14], R = meta.radius * k + reach; if (meta.height * k < 0.9) continue;
      const near = eyes.filter(p => Math.abs(p[0] - x) < R && Math.abs(p[2] - z) < R && p[1] < y + meta.height * k + reach && p[1] > y - 1); if (!near.length) continue; let best = 1e9, at = 0;
      for (const part of lod) { const g = part.geometry.attributes.position; for (let v = 0; v < g.count; v += 2) { const a = g.getX(v), b = g.getY(v), c = g.getZ(v), X = m[0] * a + m[4] * b + m[8] * c + x, Y = m[1] * a + m[5] * b + m[9] * c + y, Z = m[2] * a + m[6] * b + m[10] * c + z; for (const p of near) { const q = (p[0] - X) ** 2 + (p[1] - Y) ** 2 + (p[2] - Z) ** 2; if (q < best) { best = q; at = p[3]; } } } }
      if (best < reach * reach) found.push(`${meta.name} at [${x.toFixed(1)}, ${z.toFixed(1)}] ${Math.sqrt(best).toFixed(2)} m from the camera at ${at.toFixed(0)} s`); } } }
  return found;
}
