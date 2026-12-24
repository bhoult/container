// Sanity check of the packed models: library parts must have UVs, sidecars must have an anchor, budgets are flagged. usage: node tools/check-models.mjs [name-prefix...]
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer'; import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }); const d = 'public/assets/models/', pre = process.argv.slice(2); let bad = 0, n = 0;
for (const f of readdirSync(d).filter(f => f.endsWith('.glb') && !f.startsWith('_') && (!pre.length || pre.some(p => f.startsWith(p))))) {
  const doc = await io.read(d + f), say = []; let lib = 0, no = 0, mats = doc.getRoot().listMaterials().length; n++;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) if ((p.getMaterial()?.getName() || '').startsWith('lib_')) { lib++; if (!p.getAttribute('TEXCOORD_0')) no++; }
  if (no) say.push(`${no} of ${lib} library parts have no UVs`); const s = d + f.replace('.glb', '.json'); const j = existsSync(s) ? JSON.parse(readFileSync(s)) : {}; if (!j.anchor) say.push('no anchor in the sidecar'); if (!existsSync(d + f.replace('.glb', '.prx'))) say.push('no proxy'); if (j.tris > 30000) say.push(`${j.tris} triangles`); if (mats > 9) say.push(`${mats} materials`); if (statSync(d + f).size > 4e6) say.push(`${(statSync(d + f).size / 1e6).toFixed(1)} MB`);
  if (say.length) { bad++; console.log(f, '-', say.join('; ')); }
} console.log(`${n} models, ${bad} with remarks`);
