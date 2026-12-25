// Shared loaders: GLB with meshopt geometry and KTX2 textures (Basis transcoder is wasm).
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { streamSetup, streamTexture } from './engine/stream';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export const BASE = new URL('./', document.baseURI).href;
/** On the published site the page carries the version of every file (tools/web.mjs). It goes into the address, so that a browser may keep files for long and still never mixes old ones with new ones. */
export const VERSIONS: Record<string, string> = JSON.parse(document.getElementById('versions')?.textContent ?? '{}');
export const asset = (p: string) => VERSIONS[p] ? `${BASE}assets/${p}?v=${VERSIONS[p]}` : `${BASE}assets/${p}`;
let ktx: KTX2Loader | undefined, gltf: GLTFLoader | undefined;

/** `program`: the program itself, whose frame loop asks for sharper textures when they are needed; else a test page, which gets them all by and by. */
export function initLoaders(renderer: THREE.WebGLRenderer, program = false) {
  ktx = new KTX2Loader().setTranscoderPath(`${BASE}lib/basis/`).setWorkerLimit(4).detectSupport(renderer);
  streamSetup({ all: navigator.webdriver && !new URLSearchParams(location.search).has('stream'), alone: !program }, renderer, ktx); // pictures and tests wait for the large sizes
  gltf = new GLTFLoader().setKTX2Loader(ktx).setMeshoptDecoder(MeshoptDecoder);
}
/** How many downloads have failed so far. Failures are never kept: whoever asks again tries again, and a home that saw one while it loaded is loaded afresh when it is opened again (Home.whole). */
export let faults = 0;
export const fault = () => { faults++; };
const glbCache = new Map<string, Promise<GLTF>>();
/** Glass with `transmission` in a model makes three.js draw the whole scene twice, as long as the thing is in view (reading glasses on a pile of books did that in nine homes). Small glass is a thin clear film instead. */
function plainGlass(g: GLTF) { g.scene.traverse(o => { const l = (o as THREE.Mesh).material; for (const m of l ? (Array.isArray(l) ? l : [l]) : []) { const p = m as THREE.MeshPhysicalMaterial; if (!(p.transmission > 0)) continue; p.transmission = 0; p.thickness = 0; p.transparent = true; p.opacity = 0.16; p.depthWrite = false; p.side = THREE.FrontSide; p.needsUpdate = true; } }); return g; }
/** Load a .glb once; callers clone what they need. Path is relative to public/assets. */
export function loadGLB(path: string): Promise<GLTF> {
  let p = glbCache.get(path); if (!p) { glbCache.set(path, p = gltf!.loadAsync(asset(path)).then(plainGlass)); p.catch(() => { fault(); glbCache.delete(path); }); } return p;
}
const texCache = new Map<string, Promise<THREE.Texture>>();
/** Load a .ktx2 texture once, repeating, with anisotropy. It resolves with the small sizes; the large ones follow while it is drawn (engine/stream.ts). A file that does not arrive gives plain grey (userData.standIn) until somebody asks for it again. */
export function loadKTX2(path: string): Promise<THREE.Texture> {
  let p = texCache.get(path); if (p) return p; const url = asset(path), color = /color/.test(path);
  p = streamTexture(url, color).then(s => s ?? ktx!.loadAsync(url).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t as THREE.Texture; })).catch(e => {
    fault(); texCache.delete(path); if (!/^(textures|veg)\//.test(path)) throw e;
    console.warn(`texture ${path}: ${e?.message ?? e}`); const t = new THREE.DataTexture(new Uint8Array(color ? [150, 145, 138, 255] : /normal|nrm/.test(path) ? [128, 128, 255, 255] : [255, 200, 0, 255]), 1, 1); if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; t.userData.standIn = true; return t;
  }); texCache.set(path, p); return p;
}
