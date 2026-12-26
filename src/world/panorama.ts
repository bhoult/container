// Mountains 4 to 20 km away, as a picture round the horizon that is still lit live: assets-src/world/rockies.rs draws what is seen from the house - surface direction, open sky, colours of summer and
// winter, the shade of each hour's sun, distance - and here sun, sky and air are added as for everything else. The viewer never goes far, so nobody can see that it is not solid.
//   const p = await loadPanorama('aspen'); group.add(p.mesh); each frame: p.update(conditions)
// The far plane of the camera is 6 km: the picture hangs at 4.6 to 5.6 km, nearer things nearer, and the haze is given the true distance.
import * as THREE from 'three';
import { asset } from '../engine-assets';
import { patch } from '../engine/lighting';
import type { Conditions } from '../state';
import { loadPack } from './pack';

const EYE = 2.5;
async function picture(url: string, max: number, format: THREE.PixelFormat, srgb = false) {
  const r = await fetch(asset(url)); if (!r.ok) throw new Error(`${url}: ${r.status}`); const o = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' } as ImageBitmapOptions, blob = await r.blob(); let b = await createImageBitmap(blob, o); if (b.width > max) { const h = Math.round(b.height * max / b.width); b.close(); b = await createImageBitmap(blob, { ...o, resizeWidth: max, resizeHeight: h, resizeQuality: 'high' }); }
  const t = new THREE.Texture(b); t.format = format; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t;
}
export interface Panorama { mesh: THREE.Mesh; update(c: Conditions): void; dispose(): void }
export async function loadPanorama(place: string, renderer: THREE.WebGLRenderer, soft = true): Promise<Panorama> {
  const max = renderer.capabilities.maxTextureSize, at = `world/${place}`; const [N, summer, winter, shape, air, sun] = await Promise.all([loadPack(`${place}/net.bin.gz`), picture(`${at}/summer.webp`, max, THREE.RGBAFormat, true), picture(`${at}/winter.webp`, max, THREE.RGBAFormat, true), picture(`${at}/shape.webp`, max, THREE.RGBAFormat), picture(`${at}/air.webp`, max, THREE.RGFormat), picture(`${at}/sun.webp`, max, THREE.RedFormat)]); sun.wrapT = THREE.ClampToEdgeWrapping;
  const bearing = (u: number) => { const k = N.shareNorth / 2, d = u - 0.5; return (Math.abs(d) < k ? d / k * N.halfNorth : Math.sign(d) * (N.halfNorth + (Math.abs(d) - k) / (0.5 - k) * (180 - N.halfNorth))) * Math.PI / 180; };
  // the net: from below the horizon to just over the skyline, each point as far off as the land there, in the order of distances
  const nu: number = N.nu, nv: number = N.nv, pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = []; const pad = 2.5 * (N.v1 - N.v0) / N.h;
  for (let i = 0; i <= nu; i++) { const a = bearing(i / nu), s = Math.sin(a), c = -Math.cos(a), top = Math.min(N.v1, N.line[i] + pad); for (let k = 0; k <= nv; k++) { const t = N.v0 + (top - N.v0) * k / nv, d = N.dist[i * (nv + 1) + k], R = 4600 + 1000 * Math.min(1, Math.max(0, (Math.log(d) - Math.log(4000)) / Math.log(4))); pos.push(s * R, EYE + t * R, c * R); nor.push(-s, 0, -c); uv.push(i / nu, (N.v1 - t) / (N.v1 - N.v0)); if (i < nu && k < nv) { const q = i * (nv + 1) + k; idx.push(q, q + nv + 1, q + 1, q + 1, q + nv + 1, q + nv + 2); } } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeBoundingSphere();
  const m = new THREE.MeshStandardMaterial({ name: `panorama_${place}`, roughness: 0.95, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: soft }); m.userData.noWeather = true;
  if (soft) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; } // as in treeline.ts: coverage must not end up in the picture's alpha
  const pick = { value: new THREE.Vector3(0, 0, 0) }, u = { pSummer: { value: summer }, pWinter: { value: winter }, pShape: { value: shape }, pAir: { value: air }, pSun: { value: sun }, pPick: pick };
  patch(m, 3, undefined, s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPan;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPan = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPan; uniform sampler2D pSummer, pWinter, pShape, pAir, pSun; uniform vec3 pPick; uniform float uSnow; vec3 pN; float pOpen, pLit, pDist;\nfloat pMask(float k){ return texture2D(pSun, vec2(vPan.x, (k + clamp(vPan.y, .004, .996)) / 5.)).r; }')
      .replace('#include <map_fragment>', /* glsl */`
        vec2 pa = texture2D(pAir, vPan).rg; pDist = 3000. * exp(pa.g * 1.94591); diffuseColor.a = clamp(.5 + (pa.r - .5) / max(fwidth(pa.r) * 1.5, .35), 0., 1.);
        vec3 ps = texture2D(pShape, vPan).rgb; vec2 q = ps.xy * 2. - 1., d = normalize(vWp.xz); pN = normalize(vec3(-d.y, 0., d.x) * q.x + vec3(0., q.y, 0.) + vec3(-d.x, 0., -d.y) * sqrt(max(.01, 1. - dot(q, q)))); pOpen = ps.z; pLit = mix(pMask(pPick.x), pMask(pPick.y), pPick.z);
        diffuseColor.rgb = mix(texture2D(pSummer, vPan).rgb, texture2D(pWinter, vPan).rgb, uSnow);`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize((viewMatrix * vec4(pN, 0.)).xyz); vec3 nonPerturbedNormal = normal;').replace('#include <normal_fragment_maps>', '')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= mix(.2, 1., pOpen); reflectedLight.indirectSpecular *= 0.; reflectedLight.directDiffuse *= pLit; reflectedLight.directSpecular *= 0.;')
      .replace('#include <fog_fragment>', '#ifdef USE_FOG\n{ vec3 airT, airA; hazeAlong(normalize(vFogRay) * pDist, cameraPosition, airT, airA); gl_FragColor.rgb = gl_FragColor.rgb * airT + airA; }\n#endif');
  }, `panorama${place}`);
  const mesh = new THREE.Mesh(geo, m); mesh.name = 'mountains'; mesh.userData = { cat: 'land' }; mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = false; mesh.renderOrder = 40; // last before the sky
  const dirs = (N.suns as [number, number][]).map(([a, e]) => { const r = Math.PI / 180; return new THREE.Vector3(Math.sin(a * r) * Math.cos(e * r), Math.sin(e * r), -Math.cos(a * r) * Math.cos(e * r)); });
  return {
    mesh,
    update(c) { const w = dirs.map((d, i) => [d.angleTo(c.sunDir), i]).sort((a, b) => a[0] - b[0]), [a, b] = w; pick.value.set(a[1], b[1], a[0] / Math.max(1e-6, a[0] + b[0])); if (a[0] < 0.02) pick.value.z = 0; },
    dispose() { geo.dispose(); m.dispose(); for (const t of [summer, winter, shape, air, sun]) { (t.image as ImageBitmap).close?.(); t.dispose(); } },
  };
}
