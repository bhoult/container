// Shared loaders: GLB with meshopt geometry and KTX2 textures (Basis transcoder is wasm).
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export const BASE = new URL('./', document.baseURI).href;
export const asset = (p: string) => `${BASE}assets/${p}`;
let ktx: KTX2Loader | undefined, gltf: GLTFLoader | undefined;

export function initLoaders(renderer: THREE.WebGLRenderer) {
  ktx = new KTX2Loader().setTranscoderPath(`${BASE}lib/basis/`).setWorkerLimit(4).detectSupport(renderer);
  gltf = new GLTFLoader().setKTX2Loader(ktx).setMeshoptDecoder(MeshoptDecoder);
}
const glbCache = new Map<string, Promise<GLTF>>();
/** Load a .glb once; callers clone what they need. Path is relative to public/assets. */
export function loadGLB(path: string): Promise<GLTF> {
  let p = glbCache.get(path); if (!p) glbCache.set(path, p = gltf!.loadAsync(asset(path))); return p;
}
const texCache = new Map<string, Promise<THREE.Texture>>();
/** Load a .ktx2 texture once, repeating, with anisotropy. */
export function loadKTX2(path: string): Promise<THREE.Texture> {
  let p = texCache.get(path);
  if (!p) texCache.set(path, p = ktx!.loadAsync(asset(path)).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; }));
  return p;
}
