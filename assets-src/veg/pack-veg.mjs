// Raw plant .glb (LOD0.. nodes, quantised by veglib.py) -> public/assets/veg/<name>.glb with meshopt compression, plus the sidecar and veg/index.json.
//   node assets-src/veg/pack-veg.mjs pine_a ... | all       materials stay names: veg_leaf_<atlas>, veg_bark_<set>, veg_rock_<name>, veg_imp_<name>; src/world/veg-material.ts supplies the textures of assets/veg/tex/
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'; import { reorder } from '@gltf-transform/functions'; import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { readFileSync, writeFileSync, existsSync, readdirSync, renameSync, statSync, mkdirSync } from 'node:fs';
const RAW = 'assets-src/cache/veg/raw', OUT = 'public/assets/veg'; mkdirSync(OUT, { recursive: true }); await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
let names = process.argv.slice(2); if (names[0] === 'all') names = readdirSync(RAW).filter(f => f.endsWith('.glb')).map(f => f.slice(0, -4));
// switching distances by kind: LOD0 to d0, LOD1 to d1, LOD2 to d2, beyond that the impostor (or nothing: `far` is where the plant is no longer drawn)
const KIND = { tree: { lod: [22, 56, 80], far: 900 }, cactus: { lod: [18, 50, 100], far: 600 }, sapling: { lod: [12, 32, 60], far: 160 }, shrub: { lod: [10, 26, 55], far: 90 }, fern: { lod: [7, 18, 40], far: 60 }, grass: { lod: [7, 20, 45], far: 45 }, flower: { lod: [6, 16, 35], far: 35 }, litter: { lod: [8, 20, 40], far: 40 }, dead: { lod: [12, 35, 80], far: 160 }, boulder: { lod: [16, 50, 120], far: 400 }, rock: { lod: [8, 24, 60], far: 90 }, cliff: { lod: [40, 110, 260], far: 1500 } };
const put = (f, data) => { const t = `${OUT}/.${process.pid}-${f}`; writeFileSync(t, data); renameSync(t, `${OUT}/${f}`); };   // others read this folder while we write
for (const n of names) {
  const doc = await io.read(`${RAW}/${n}.glb`); await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE }); put(`${n}.glb`, await io.writeBinary(doc));
  const m = JSON.parse(readFileSync(`${RAW}/${n}.json`, 'utf8')); const old = existsSync(`${OUT}/${n}.json`) ? JSON.parse(readFileSync(`${OUT}/${n}.json`, 'utf8')) : {}; const k = { ...(KIND[m.kind] || KIND.shrub), ...(n.startsWith('oak') ? { lod: [24, 72, 86] } : {}) }; // oaks stand alone, so they keep the better mesh for longer
 
  const side = { name: n, lod: k.lod, far: k.far, ...m, materials: doc.getRoot().listMaterials().map(x => x.getName()), kb: Math.round(statSync(`${OUT}/${n}.glb`).size / 1024) }; if (old.imp) side.imp = old.imp; put(`${n}.json`, JSON.stringify(side) + '\n'); console.log(n, side.kb + ' KB', side.tris?.join('/'));
}
const idx = {}; for (const f of readdirSync(OUT).filter(f => /^[^.].*\.json$/.test(f) && f !== 'index.json').sort()) idx[f.slice(0, -5)] = JSON.parse(readFileSync(`${OUT}/${f}`, 'utf8')); put('index.json', JSON.stringify(idx)); console.log(Object.keys(idx).length, 'plants in veg/index.json');
