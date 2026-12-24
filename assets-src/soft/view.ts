// Closer look at soft furnishings than model.html gives: raking window light, a wall and floor, ambient occlusion.
//   tools/shot.sh --page 'assets-src/soft/view.html?m=bed_queen&cam=35,18,3.2;0,60,2' ...   cam = azimuth (0 = front), elevation, distance[, target height[, target x, z]]; several with ;
//   several models: one view each. &wall=0 hides the wall, &l=az,el turns the light, &fov=, &wire
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { initLoaders, loadGLB, asset } from '../../src/engine-assets';
import { loadLibrary, libraryReady, applyLibrary } from '../../src/engine/library';
const q = new URLSearchParams(location.search); const names = q.get('m')!.split(','); const cams = (q.get('cam') || '35,20,0').split(';').map(s => s.split(',').map(Number));
const jobs = names.length > 1 ? names.map((n, i) => [n, cams[i % cams.length]] as const) : cams.map(c => [names[0], c] as const);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.5; initLoaders(r); await loadLibrary();
const env = await new HDRLoader().loadAsync(asset('sky/_studio.hdr')); env.mapping = THREE.EquirectangularReflectionMapping; const index = await fetch(asset('models/index.json')).then(x => x.json()).catch(() => ({}));
const cols = Number(q.get('cols')) || Math.ceil(Math.sqrt(jobs.length * innerWidth / innerHeight / 1.3)), rows = Math.ceil(jobs.length / cols), W = Math.floor(innerWidth / cols), H = Math.floor(innerHeight / rows); r.setSize(W, H);
const c2 = document.createElement('canvas'); c2.width = innerWidth; c2.height = innerHeight; const g = c2.getContext('2d', { willReadFrequently: true })!; document.body.append(c2); g.font = '12px monospace'; const [laz, lel] = (q.get('l') || '-58,32').split(',').map(x => Number(x) * Math.PI / 180);
for (let i = 0; i < jobs.length; i++) {
  const [n, cam] = jobs[i]; const gl = await loadGLB(/gltf$/.test(n) ? `../${n}` : `models/${n}.glb`); const side = await fetch(asset(`models/${n}.json`)).then(x => x.json()).catch(() => ({})); const o = gl.scene.clone(true); const s = new THREE.Scene(); s.environment = env; s.environmentIntensity = Number(q.get('env') || .42); s.background = new THREE.Color('#c9c6c0');
  const tints = { ...(side.tints || {}) }; for (const x of (q.get('tint') || '').split(',').filter(Boolean)) { const [k, v] = x.split(':'); tints[k] = '#' + v; } applyLibrary(o, tints); await libraryReady(); s.add(o); let t = 0;
  o.traverse(m => { if (m instanceof THREE.Mesh) { m.castShadow = m.receiveShadow = true; t += m.geometry.index!.count / 3; if (q.has('wire')) m.material = new THREE.MeshBasicMaterial({ wireframe: true, color: 0x224466 }); } });
  const b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3()), ce = b.getCenter(new THREE.Vector3()); const R = sz.length() / 2; const fl = side.anchor === 'wall' ? b.min.y - .02 : 0;
  const plane = (c: string) => new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ color: c, roughness: .85 })); const f = plane('#a58f76'); f.rotation.x = -Math.PI / 2; f.position.y = fl - .001; f.receiveShadow = true; s.add(f);
  if (q.get('wall') !== '0') { const w = plane('#cfcac2'); w.position.set(0, 7 + fl, b.min.z - (side.anchor === 'wall' ? .001 : .03)); w.receiveShadow = true; s.add(w); }
  const l = new THREE.DirectionalLight(0xfff1de, 3.1); l.position.copy(ce).add(new THREE.Vector3(Math.sin(laz) * Math.cos(lel), Math.sin(lel), Math.cos(laz) * Math.cos(lel)).multiplyScalar(R + 3)); l.target.position.copy(ce); l.castShadow = true; l.shadow.mapSize.set(4096, 4096); l.shadow.radius = 3; l.shadow.bias = -.0002; l.shadow.normalBias = .006; const k = l.shadow.camera; k.left = k.bottom = -R * 1.25; k.right = k.top = R * 1.25; k.far = R * 3 + 6; s.add(l, l.target);
  const fov = Number(q.get('fov') || 32); const [az, el, d0, ty, tx, tz] = cam; const d = d0 || R / Math.sin(Math.min(fov, fov * W / H) * Math.PI / 360) * .98; const c = new THREE.PerspectiveCamera(fov, W / H, .02, 60); const a = az * Math.PI / 180, e = el * Math.PI / 180; const tg = new THREE.Vector3(tx ?? ce.x, ty ?? ce.y, tz ?? ce.z); c.position.copy(tg).add(new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(d)); c.lookAt(tg);
  const comp = new EffectComposer(r, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 })); comp.addPass(new RenderPass(s, c)); if (!q.has('wire') && q.get('ao') !== '0') { const ao = new GTAOPass(s, c, W, H); ao.updateGtaoMaterial({ radius: .18, distanceExponent: 1.5, thickness: 1, scale: 1.2, samples: 24 }); ao.blendIntensity = 1; comp.addPass(ao); } comp.addPass(new OutputPass()); const x = (i % cols) * W, y = Math.floor(i / cols) * H; for (let k = 0; k < 4; k++) { comp.render(); g.drawImage(r.domElement, x, y, W, H); if (g.getImageData(x + W - 4, y + 4, 1, 1).data[0] > 8) break; if (k === 3) console.warn('black tile', n); await new Promise(q => setTimeout(q, 200)); } /* a tile now and then comes out black on a busy GPU */ g.fillStyle = '#111'; if (names.length > 1 || i === 0) g.fillText(`${n.split("/").pop()} ${sz.x.toFixed(2)}x${sz.y.toFixed(2)}x${sz.z.toFixed(2)} ${Math.round(t)}t`, x + 6, y + 14); comp.dispose();
}
(window as any).__ready = true;
