// Close-up viewer for the exterior kit, outdoor light, framed tighter than model.html.
//   assets-src/exterior/view.html?m=a,b,c[&az=35][&el=15][&zoom=1][&at=x,y,z][&tint=a:335544][&cols=n][&prx=1][&v=az:el:zoom:x:y:z;...]
// a+b shows two models at the same origin. at (or x:y:z in v) aims at a point given in model metres; zoom 1 frames the whole model. v gives several views of each model.
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { initLoaders, loadGLB, asset } from '../../src/engine-assets';
import { loadLibrary, libraryReady, applyLibrary } from '../../src/engine/library';
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
const r = new THREE.WebGLRenderer({ antialias: true }); r.setSize(innerWidth, innerHeight); r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.35; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; document.body.append(r.domElement);
initLoaders(r); await loadLibrary(); const env = await new HDRLoader().loadAsync(asset('sky/_studio.hdr')); env.mapping = THREE.EquirectangularReflectionMapping;
const tints = Object.fromEntries((q.get('tint') || '').split(',').filter(Boolean).map(x => { const [k, v] = x.split(':'); return [k, '#' + v]; })), names = q.get('m')!.split(',');
const list = q.get('v')?.split(';').map(v => v.split(':').map(Number)) ?? [[num('az', 35), num('el', 15), num('zoom', 1), ...(q.get('at')?.split(',').map(Number) ?? [])]];
const views: [THREE.Scene, THREE.PerspectiveCamera, string][] = [];
for (const n of names) {
  const parts = n.split('+'), o = new THREE.Group(), s = new THREE.Scene(); for (const p of parts) o.add((await loadGLB(`models/${p}.glb`)).scene.clone()); s.environment = env; s.environmentIntensity = 0.45; s.background = new THREE.Color('#aeb9c2'); let t = 0;
  o.traverse(m => { if (m instanceof THREE.Mesh) { m.castShadow = m.receiveShadow = true; t += (m.geometry.index?.count ?? 0) / 3; } }); const side = { tints: {} as Record<string, string> }; for (const p of parts) Object.assign(side.tints, (await fetch(asset(`models/${p}.json`)).then(x => x.json())).tints); applyLibrary(o, { a: '#47606b', ...side.tints, ...tints }); await libraryReady(); s.add(o);
  if (q.has('prx')) for (const p of parts) {   // draw the baker's proxy in place of the model
    const u = await fetch(asset(`models/${p}.prx`)).then(x => x.arrayBuffer()), [, nv, nt] = new Uint32Array(u, 0, 3), g = new THREE.BufferGeometry(), C = new Uint8Array(u, 12 + nv * 12 + nt * 12), col = new Float32Array(nt * 9); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(u, 12, nv * 3), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(u, 12 + nv * 12, nt * 3), 1));
    const e = g.toNonIndexed(); for (let i = 0; i < nt; i++) for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) col[i * 9 + k * 3 + c] = (C[i * 4 + c] / 255) ** 2.2; e.setAttribute('color', new THREE.BufferAttribute(col, 3)); e.computeVertexNormals(); const M = new THREE.Mesh(e, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide })); M.castShadow = M.receiveShadow = true; o.clear(); o.add(M);
  }
  const b = new THREE.Box3().setFromObject(o), c0 = b.getCenter(new THREE.Vector3()), R = b.getSize(new THREE.Vector3()).length() / 2;
  const f = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: '#8d897f', roughness: 0.95 })); f.rotation.x = -Math.PI / 2; f.position.y = Math.min(0, b.min.y) - 0.001; f.receiveShadow = true; s.add(f);
  const l = new THREE.DirectionalLight(0xfff0dc, 4.2); l.position.copy(c0).add(new THREE.Vector3(1.5, 1.9, 1.5).multiplyScalar(R + 0.5)); l.target.position.copy(c0); l.castShadow = true; l.shadow.mapSize.set(4096, 4096); l.shadow.bias = -0.0003; l.shadow.normalBias = 0.004; const k = l.shadow.camera; k.left = k.bottom = -R * 1.2; k.right = k.top = R * 1.2; k.far = R * 9 + 4; s.add(l, l.target);
  for (const [az, el, zoom = 1, x, y, z] of list) {
    const c = x === undefined ? c0 : new THREE.Vector3(x, y, z), a = az * Math.PI / 180, e = el * Math.PI / 180, cam = new THREE.PerspectiveCamera(28, 1, 0.01, 200);
    cam.position.copy(c).addScaledVector(new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), R / Math.sin(14 * Math.PI / 180) * 0.92 / zoom); cam.lookAt(c); views.push([s, cam, `${n} ${b.getSize(new THREE.Vector3()).toArray().map(v => v.toFixed(2)).join('x')} ${t}t`]);
  }
}
const cols = num('cols', Math.min(views.length, Math.ceil(Math.sqrt(views.length * innerWidth / innerHeight / 1.3)))), rows = Math.ceil(views.length / cols), W = innerWidth / cols, H = innerHeight / rows; r.setScissorTest(true);
const draw = () => views.forEach(([s, c, name], i) => { const x = (i % cols) * W, y = innerHeight - (Math.floor(i / cols) + 1) * H; r.setViewport(x, y, W, H); r.setScissor(x, y, W, H); c.aspect = W / H; if (c.aspect < 1) c.fov = 2 * Math.atan(Math.tan(14 * Math.PI / 180) / c.aspect) * 180 / Math.PI; c.updateProjectionMatrix(); r.render(s, c); const d = document.createElement('div'); d.textContent = name; d.style.left = x + 6 + 'px'; d.style.top = innerHeight - y - H + 4 + 'px'; document.getElementById('t')!.append(d); });
draw(); await new Promise(f => setTimeout(f, 400)); document.getElementById('t')!.replaceChildren(); draw();   // a first frame can miss textures still being uploaded
(window as any).__ready = true;
