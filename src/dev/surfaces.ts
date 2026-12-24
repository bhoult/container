// Preview of the shared texture sets: surfaces.html?s=oak_light,plaster (default: all)  &cols=6  &tint=8a3b2a (tintable sets)  &view=plane|both|rake|flip
//   both: a 2 x 2 m wall and floor and a 1 m sphere, UVs in metres; plane: 2 x 2 m seen square on; near: 0.6 m from close by; rake: 6 x 6 m floor at a low angle (shows repeats)
//   wall: a container's side, 12 x 2.9 m, from 9 m, or with &low along it
//   &m=k_fridge_60:0,1.3,.69:.15,1.45,1.17;...  a set on a real model instead: name : point looked at : camera, in metres
//   flip: left half normal, right half with V running down as in a .glb; relief must look lit from above in both
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { initLoaders, loadGLB, asset } from '../engine-assets';
import { loadLibrary, libraryReady, libMaterial, applyLibrary } from '../engine/library';
const q = new URLSearchParams(location.search); const r = new THREE.WebGLRenderer({ antialias: true }); r.setPixelRatio(devicePixelRatio); r.setSize(innerWidth, innerHeight); r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = Number(q.get('exp') || 0.8); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; document.body.append(r.domElement);
initLoaders(r); const idx = await loadLibrary(); const names = q.has('m') ? [] : q.get('s') ? q.get('s')!.split(',') : Object.keys(idx); const view = q.get('view') || 'both';
const env = await new HDRLoader().loadAsync(asset('sky/_studio.hdr')); env.mapping = THREE.EquirectangularReflectionMapping;
const metres = (g: THREE.BufferGeometry, u: number, v: number) => { const a = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v); return g; };
const views = names.map(n => {
  const s = new THREE.Scene(); s.environment = env; s.environmentIntensity = 0.75; s.background = new THREE.Color('#b4b6b7'); const m = libMaterial(n, idx[n]?.tintable ? '#' + (q.get('tint') || 'ffffff') : undefined); const c = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
  const add = (g: THREE.BufferGeometry, f: (o: THREE.Mesh) => void = () => {}) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; f(o); s.add(o); return o; };
  const l = new THREE.DirectionalLight(0xfff4e6, 2.4); l.position.set(-2.2, 3.2, 2.2); s.add(l); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.normalBias = 0.01; l.shadow.bias = -0.0005; const k = l.shadow.camera; k.left = k.bottom = -3; k.right = k.top = 3;
  if (view === 'both') { add(metres(new THREE.PlaneGeometry(2, 2), 2, 2), o => o.position.y = 1); add(metres(new THREE.PlaneGeometry(2, 2), 2, 2), o => { o.rotation.x = -Math.PI / 2; o.position.z = 1; }); add(metres(new THREE.SphereGeometry(0.5, 64, 48), Math.PI, Math.PI / 2), o => o.position.set(0.35, 0.5, 0.75)); c.position.set(-0.7, 1.5, 5.6); c.lookAt(0, 0.82, 0.4); }
  else if (view === 'rake') { add(metres(new THREE.PlaneGeometry(8, 12), 8, 12), o => { o.rotation.x = -Math.PI / 2; }); c.fov = 45; c.position.set(0, 1.6, 6.5); c.lookAt(0, 0, 1.5); }
  else if (view === 'wall') { add(metres(new THREE.PlaneGeometry(12, 2.9), 12, 2.9), o => o.position.y = 1.45); c.fov = 40; if (q.has('low')) { c.position.set(-7.5, 1.6, 2.2); c.lookAt(0, 1.2, 0); } else { c.position.set(0, 1.6, 9); c.lookAt(0, 1.45, 0); } }
  else if (view === 'flip') { add(metres(new THREE.PlaneGeometry(1, 1), 1, 1), o => o.position.x = -0.51); add(metres(new THREE.PlaneGeometry(1, 1), 1, -1), o => o.position.x = 0.51); l.position.set(0, 3, 1); s.environmentIntensity = 0.3; c.position.z = 3; }
  else { const w = view === 'near' ? 0.6 : 2; add(metres(new THREE.PlaneGeometry(w, w), w, w)); c.position.z = w * 1.9; }
  return { s, c, n };
});
for (const e of q.get('m')?.split(';') ?? []) {
  const [n, at, from] = e.split(':'); const s = new THREE.Scene(); s.environment = env; s.environmentIntensity = 0.75; s.background = new THREE.Color('#b4b6b7'); const o = (await loadGLB(`models/${n}.glb`)).scene.clone(); applyLibrary(o, {}); s.add(o);
  const l = new THREE.DirectionalLight(0xfff4e6, 2.4); l.position.set(-2.2, 3.2, 2.2); s.add(l); const c = new THREE.PerspectiveCamera(40, 1, 0.01, 100); c.position.set(...from.split(',').map(Number) as [number, number, number]); c.lookAt(...at.split(',').map(Number) as [number, number, number]); views.push({ s, c, n });
}
await libraryReady();
const cols = Number(q.get('cols')) || Math.ceil(Math.sqrt(views.length * innerWidth / innerHeight)), rows = Math.ceil(views.length / cols), W = innerWidth / cols, H = innerHeight / rows; r.setScissorTest(true);
for (const pass of [0, 1]) views.forEach((v, i) => { const x = (i % cols) * W, y = Math.floor(i / cols) * H; r.setViewport(x, innerHeight - y - H, W - 2, H - 2); r.setScissor(x, innerHeight - y - H, W - 2, H - 2); v.c.aspect = W / H; v.c.updateProjectionMatrix(); r.render(v.s, v.c); if (!pass) return; /* drawn twice: the driver may drop the first draw of a material */ const d = document.createElement('div'); d.className = 't'; d.style.left = x + 'px'; d.style.top = y + 'px'; d.textContent = idx[v.n] ? `${v.n} ${idx[v.n].size_m} m` : v.n; document.body.append(d); });
(window as any).__ready = true;
