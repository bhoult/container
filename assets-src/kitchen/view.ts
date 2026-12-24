// The test rooms of run.py with the packed models and the real shared materials.
//   assets-src/kitchen/view.html?set=a&cam=.35,1.5,3.7&look=-.15,1.12,0&fov=50   (needs assets-src/cache/raw/kitchen/run-a.json, written by build.py --run)
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { initLoaders, loadGLB } from '../../src/engine-assets';
import { loadLibrary, libraryReady, applyLibrary, libMaterial } from '../../src/engine/library';
const q = new URLSearchParams(location.search), v3 = (k: string, d: string) => new THREE.Vector3(...((q.get(k) || d).split(',').map(Number) as [number, number, number]));
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.35; r.shadowMap.enabled = true; document.body.append(r.domElement); initLoaders(r); await loadLibrary();
const s = new THREE.Scene(), env = await new HDRLoader().loadAsync('/assets/sky/_studio.hdr'); env.mapping = THREE.EquirectangularReflectionMapping; s.environment = env; s.environmentIntensity = .55;
const run = await fetch(`/assets-src/cache/raw/kitchen/run-${q.get('set') || 'a'}.json`).then(x => x.json());
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.receiveShadow = true; s.add(o); };
const wall = new THREE.MeshStandardMaterial({ color: '#e4dfd5', roughness: .9 }); box(-2.6, 3, -.05, 0, -.1, 6, new THREE.MeshStandardMaterial({ color: '#a98a66', roughness: .5 })); box(-2.6, 3, 0, 2.5, -.1, 0, wall); box(-2.7, -2.12, 0, 2.5, -.1, 6, wall); void libMaterial;
const glass = new THREE.MeshPhysicalMaterial({ name: 'glass', color: 0x0a0d0c, roughness: .02, transparent: true, opacity: .06, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: false });   // as src/house/home.ts makes it
let tris = 0; const bad: string[] = [];
for (const [name, x, y, z, deg] of run.items) {
  const o = (await loadGLB(`models/${name}.glb`)).scene.clone(true); applyLibrary(o, run.tints); o.position.set(x, y, z); o.rotation.y = deg * Math.PI / 180; s.add(o);
  if (q.has('flat')) o.traverse(m => { if (m instanceof THREE.Mesh && /steel_brushed/.test((m.material as THREE.Material).name)) m.material = new THREE.MeshStandardMaterial({ color: '#b9b9b7', metalness: 1, roughness: .3 }); });
  o.traverse(m => { if (m instanceof THREE.Mesh) { const n = (m.material as THREE.Material).name; if (n.startsWith('glass')) m.material = glass; m.castShadow = !/^(glass|emit)/.test(n); m.receiveShadow = true; tris += (m.geometry.index?.count ?? 0) / 3; if (!m.geometry.attributes.uv) bad.push(`${name}:${n}`); } });
}
const l = new THREE.DirectionalLight(0xfff0dc, 2.6); l.position.set(3.2, 3.4, 5); l.target.position.set(-.5, .8, 0); l.castShadow = true; l.shadow.mapSize.set(4096, 4096); l.shadow.radius = 3; l.shadow.normalBias = .01; l.shadow.bias = -.0002; Object.assign(l.shadow.camera, { left: -4, right: 4, top: 3, bottom: -3, far: 14 }); s.add(l, l.target);
const c = new THREE.PerspectiveCamera(+(q.get('fov') || 42), innerWidth / innerHeight, .02, 60); c.position.copy(v3('cam', '.35,1.5,3.7')); c.lookAt(v3('look', '-.15,1.12,0')); await libraryReady(); for (let i = 0; i < 6; i++) { r.render(s, c); await new Promise(z => setTimeout(z, 60)); }
console.info(`${run.items.length} items, ${tris} triangles, ${r.info.render.calls} calls`, bad.join(' ')); (window as any).__ready = true;
