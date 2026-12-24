// Asset preview: model.html?m=a,b,c  (names under assets/models, or paths ending .glb under assets/)  &node=LOD1 &wire=1 &tint=a:335544,b:ddccbb
// One model: four views. Several: one 3/4 view each. A 1 m checker floor gives scale; the front of a model (+Z) faces the camera.
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { initLoaders, loadGLB, asset } from '../engine-assets';
import { loadLibrary, libraryReady, applyLibrary } from '../engine/library';
const q = new URLSearchParams(location.search); const names = (q.get('m') || '_test').split(',');
const r = new THREE.WebGLRenderer({ antialias: true }); r.setSize(innerWidth, innerHeight); r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.25; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; document.body.append(r.domElement);
initLoaders(r); await loadLibrary(); const tints = Object.fromEntries((q.get('tint') || '').split(',').filter(Boolean).map(x => { const [k, v] = x.split(':'); return [k, '#' + v]; })); const label = document.getElementById('t')!;
const env = await new HDRLoader().loadAsync(asset('sky/_studio.hdr')); env.mapping = THREE.EquirectangularReflectionMapping;
type V = { s: THREE.Scene; c: THREE.PerspectiveCamera }; const views: V[] = [];
const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d')!; g.fillStyle = '#9a9a98'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#7f7f7d'; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32);
const chk = new THREE.CanvasTexture(cv); chk.colorSpace = THREE.SRGBColorSpace; chk.wrapS = chk.wrapT = THREE.RepeatWrapping; chk.repeat.set(20, 20); chk.anisotropy = 8;
const text: string[] = [];
for (const n of names) {
  const path = n.endsWith('.glb') ? n : `models/${n}.glb`; const src = (await loadGLB(path)).scene; const s = new THREE.Scene(); s.environment = env; s.background = new THREE.Color('#b9bbbc'); s.environmentIntensity = 0.8;
  const pick = q.get('node'); const o = (pick && src.getObjectByName(pick)) || src;
  o.traverse(m => { if (m instanceof THREE.Mesh) { m.castShadow = m.receiveShadow = true; if (q.has('wire')) m.material = new THREE.MeshBasicMaterial({ wireframe: true, color: 0x224466 }); } });
  if (!q.has('wire')) applyLibrary(o, tints); await libraryReady(); s.add(o); const b = new THREE.Box3().setFromObject(o); const size = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), R = size.length() / 2;
  const f = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: chk, roughness: 0.9 })); f.rotation.x = -Math.PI / 2; f.position.y = Math.min(0, b.min.y) - 0.001; f.receiveShadow = true; s.add(f);
  const l = new THREE.DirectionalLight(0xfff2e0, 2.6); l.position.copy(c).add(new THREE.Vector3(1.4, 2.2, 1.6).multiplyScalar(R + 0.5)); l.target.position.copy(c); s.add(l, l.target); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.01; const k = l.shadow.camera; k.left = k.bottom = -R * 1.3; k.right = k.top = R * 1.3; k.far = R * 8 + 4;
  let t = 0; o.traverse(m => { if (m instanceof THREE.Mesh) t += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; }); text.push(`${n}  ${size.x.toFixed(2)} x ${size.y.toFixed(2)} x ${size.z.toFixed(2)} m  ${t} tris`);
  const dirs = names.length === 1 ? [[0.8, 0.45, 1], [0, 0.12, 1], [1, 0.12, 0.02], [-0.7, 0.9, -1]] : [[0.7, 0.45, 1]];
  for (const d of dirs) { const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 200); cam.position.copy(c).addScaledVector(new THREE.Vector3(...d).normalize(), R / Math.sin(15 * Math.PI / 180) * 1.02); cam.lookAt(c); views.push({ s, c: cam }); }
}
label.textContent = text.join('\n'); const cols = Math.ceil(Math.sqrt(views.length * innerWidth / innerHeight / 1.2)), rows = Math.ceil(views.length / cols); r.setScissorTest(true); const W = innerWidth / cols, H = innerHeight / rows;
// Twice, a moment apart: the graphics driver sometimes drops draws of a new material, without an error; repeating at once is not enough (BRIEF.md, "Found on the way").
for (let pass = 0; pass < 2; pass++) { if (pass) await new Promise(f => setTimeout(() => requestAnimationFrame(f), 100)); views.forEach((v, i) => { const x = (i % cols) * W, y = innerHeight - (Math.floor(i / cols) + 1) * H; r.setViewport(x, y, W, H); r.setScissor(x, y, W, H); v.c.aspect = W / H; if (v.c.aspect < 1) v.c.fov = 2 * Math.atan(Math.tan(15 * Math.PI / 180) / v.c.aspect) * 180 / Math.PI; v.c.updateProjectionMatrix(); r.render(v.s, v.c); }); }
(window as any).__ready = true;
