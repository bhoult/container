// Faces of layered limestone: a wall mesh along a line, with beds that stand out by different amounts, joints, hollows and a shader for streaked, weathered rock. The painted bluff of the river place and the ledge of the Ozark clearing.
import * as THREE from 'three';
import { loadKTX2 } from '../../engine-assets';
import { patch } from '../../engine/lighting';
import { noiseTile } from '../ground';
import { clamp, hash2, mix, noise, rng, smooth } from '../noise';

/** One upright line of the wall: where it stands, the direction it faces, metres along the wall, height of its foot and of its top edge above that. */
export interface Post { x: number; z: number; nx: number; nz: number; s: number; y: number; h: number }
export interface Face { /** rows of vertices from foot to top */ rows: number; /** how far the rock stands out (m) at `s` along the wall and `y` over the foot */ out(s: number, y: number, h: number): number; /** the edge runs back into the ground: metres back, height over the top edge */ back: [number, number][];
  /** 1 for a wall of 40 m; smaller for a low ledge: size of everything painted on it */ size: number; /** black streaks, dry rust, moss: 0..1 */ streaks: number; dry: number; moss: number }

/** Beds of rock from below 0 up to `top`: height, how far each stands out, how soft its upper edge is. */
export function bedding(seed: number, top: number, k: number) { const beds: { y: number; o: number; soft: number }[] = []; let y = -3 * k; const r = rng(seed); while (y < top) { const t = (r() < 0.35 ? 0.5 + r() * 0.8 : 1.6 + r() * 3.6) * k; beds.push({ y, o: (r() - 0.5) * (t < 1.4 * k ? 1.7 : 1.0) * k, soft: (0.12 + 0.3 * r()) * k }); y += t; }
  return (s: number, y: number) => { let i = 0; while (i < beds.length - 2 && beds[i + 1].y <= y) i++; const b = beds[i], c = beds[i + 1]; const ledge = (n: number) => beds[n].o * (0.55 + 0.9 * noise(s / (23 * k) + n * 7.7, n * 1.9)) + 0.5 * k * noise(s / (7 * k) + n * 3.1, n * 5.3); return mix(ledge(i), ledge(i + 1), smooth(c.y - b.soft, c.y, y)); }; }

export function faceGeometry(P: Post[], o: Face) {
  const nx = P.length, ny = o.rows, w = ny + o.back.length, dn = new Float32Array(nx * ny), Y = new Float32Array(nx * ny); const pos: number[] = [], at: number[] = [], idx: number[] = [], sink = Math.min(1, 0.4 + o.size);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const y = -sink + (P[i].h + sink) * j / (ny - 1); Y[i * ny + j] = y; dn[i * ny + j] = o.out(P[i].s, y, P[i].h); }
  for (let i = 0; i < nx; i++) { const p = P[i];
    for (let j = 0; j < ny; j++) { const k = i * ny + j, d = dn[k]; pos.push(p.x + p.nx * d, p.y + Y[k], p.z + p.nz * d);
      let up = 0, wide = 0; for (let r = 1; r < 14; r++) { const m = Math.min(ny - 1, j + r); up = Math.max(up, (dn[i * ny + m] - d) / Math.max(0.3 * o.size, Y[i * ny + m] - Y[k])); } for (const r of [-7, -4, -2, 2, 4, 7]) { const m = clamp(i + r, 0, nx - 1); if (m !== i) wide = Math.max(wide, (dn[m * ny + j] - d) / Math.max(0.05, Math.abs(P[m].s - p.s))); }
      at.push(p.s, Y[k], clamp(1 / (1 + 1.5 * Math.max(0, up) + 0.9 * wide)), clamp(up * 0.9)); }
    for (const [back, dy] of o.back) { pos.push(p.x - p.nx * back, p.y + p.h + dy, p.z - p.nz * back); at.push(p.s, p.h, 1, 0); }
    if (i && P[i].s - P[i - 1].s < 4 * o.size + 0.6) for (let j = 0; j < w - 1; j++) { const a = (i - 1) * w + j, b = a + w; idx.push(a, b, a + 1, a + 1, b, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('wall', new THREE.Float32BufferAttribute(at, 4)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; let sum = 0; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) sum += n.getX(i * w + j) * P[i].nx + n.getZ(i * w + j) * P[i].nz; if (sum < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  g.computeBoundingSphere(); return { g, dn, Y, nx, ny };
}
/** Places for small trees on the ledges, as matrices, wherever a bed stands out below another. */
export function onLedges(P: Post[], f: ReturnType<typeof faceGeometry>, share: number) {
  const { dn, Y, nx, ny } = f, out: number[] = [], m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), v = new THREE.Vector3(), k3 = new THREE.Vector3();
  for (let i = 3; i < nx - 3; i++) for (let j = 12; j < ny - 8; j++) { const k = i * ny + j, step = dn[k] - dn[k + 3]; if (step < 0.55 || hash2(i, j, 5) > share * (1 + smooth(0.8, 1.6, step))) continue; const p = P[i], d = dn[k] - 0.35, sc = 0.28 + 0.62 * hash2(i, j, 6) ** 1.6; e.set((hash2(i, j, 7) - 0.5) * 0.3, hash2(i, j, 8) * 6.28, (hash2(i, j, 9) - 0.5) * 0.3); out.push(...m.compose(v.set(p.x + p.nx * d, p.y + Y[k] - 0.1, p.z + p.nz * d), q.setFromEuler(e), k3.set(sc, sc, sc)).elements); }
  return out;
}
/** The rock's material. `free` gives its textures back. */
export async function faceMaterial(o: Face) {
  const [tRock, tRockN] = await Promise.all([loadKTX2('textures/ground_rock/color.ktx2'), loadKTX2('textures/ground_rock/normal.ktx2')]); for (const t of [tRock, tRockN]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  const m = new THREE.MeshStandardMaterial({ name: 'bluff', roughness: 0.95, metalness: 0, side: THREE.DoubleSide }); m.userData.noWeather = true; const f = (x: number) => x.toFixed(4);
  patch(m, 3, undefined, s => {
    Object.assign(s.uniforms, { tRock: { value: tRock }, tRockN: { value: tRockN }, tNoise: { value: noiseTile() } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 wall; varying vec4 vWall;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = wall;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tRock, tRockN, tNoise; uniform float uSnow, uWet; varying vec4 vWall; vec3 bN; float bAo, bRough;')
      .replace('#include <map_fragment>', /* glsl */`
        vec2 q = vWall.xy, w = q / ${f(o.size)}; vec3 gn = normalize(vWn); vec4 n1 = texture2D(tNoise, w / vec2(83., 41.)), n2 = texture2D(tNoise, w / vec2(19., 27.) + .37), n3 = texture2D(tNoise, q / vec2(5.3, 6.1) + .11);
        vec3 a = texture2D(tRock, q / 3.3).rgb, b = texture2D(tRock, q.yx / 9.7 + .4).rgb; float grain = dot(a, vec3(.333)) / .2, big = dot(b, vec3(.333)) / .2;
        // long streaks that run down from the ledges: each has its own beginning
        vec4 st = texture2D(tNoise, vec2(w.x / 23., w.y / 230. + .2)), st2 = texture2D(tNoise, vec2(w.x / 5.3 + .5, w.y / 110.)); float streak = smoothstep(.53, .70, st.x * .6 + st2.y * .4 + (n1.z - .5) * .55), pale = smoothstep(.60, .74, st.w * .55 + st2.z * .45);
        float bedY = w.y + (n1.w - .5) * 3. + (n2.y - .5) * .5; float lines = texture2D(tNoise, vec2(w.x / 900., bedY / 7.)).y, thin = texture2D(tNoise, vec2(w.x / 210., bedY / 1.9)).x;
        vec3 c = mix(vec3(.265, .245, .205), vec3(.40, .370, .310), n1.x * .6 + n2.x * .4); c = mix(c, vec3(.215, .212, .205), smoothstep(.42, .75, n1.y) * .7); // cream to grey
        float dry = clamp(vWall.w * .7 + smoothstep(.55, .72, n1.z * .6 + n2.z * .4) * .8, 0., 1.) * ${f(o.dry)}; c = mix(c, mix(vec3(.42, .285, .145), vec3(.36, .185, .080), smoothstep(.4, .75, n2.w)), dry * .8); // where rain never comes: buff and rust
        c = mix(c, vec3(.42, .40, .355), smoothstep(6., 1., w.y + (n2.x - .5) * 2.) * .5 * ${f(o.streaks)}); // polished by floods
        c = mix(c, vec3(.050, .050, .052), streak * ${f(0.85 * o.streaks)} * (1. - dry * .5) * smoothstep(1.5, 9., w.y)); c = mix(c, vec3(.47, .45, .41), pale * .35 * (1. - streak));
        c *= mix(.72, 1.12, smoothstep(.3, .62, lines)) * mix(.84, 1.08, smoothstep(.32, .5, thin)); c *= mix(1., grain, .6) * mix(1., big, .4) * (.88 + .24 * n3.x);
        float lay = smoothstep(.45, .85, gn.y + (n3.y - .5) * .3), mo = clamp(lay * .85 + (.3 + .5 * ${f(o.moss)}) * smoothstep(.62 - .14 * ${f(o.moss)}, .8 - .1 * ${f(o.moss)}, n2.y * .6 + n3.z * .4) * (1. - dry), 0., 1.); c = mix(c, mix(vec3(.060, .078, .030), vec3(.15, .115, .07), n3.z * (1. - .6 * ${f(o.moss)})), mo); // moss, dirt and leaves on every shelf
        float sn = uSnow * smoothstep(.5, .8, gn.y + (n3.y - .5) * .4) * .8; c = mix(c, vec3(.80, .83, .88), sn); c *= mix(1., .62, uWet * (1. - dry * .8));
        bAo = vWall.z; bRough = mix(.95, .55, uWet * (1. - dry * .8)); diffuseColor.rgb = c;
        vec3 T = normalize(vec3(-gn.z, 0., gn.x) + 1e-5), U = cross(gn, T); U *= sign(U.y + 1e-4); vec2 d1 = texture2D(tRockN, q / 3.3).xy * 2. - 1., d2 = texture2D(tRockN, q.yx / 9.7 + .4).yx * 2. - 1.; bN = normalize(gn + T * (d1.x * .8 + d2.x * .9) + U * (d1.y * .8 + d2.y * .9 + (thin - .5) * .9));`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(bN, 0.)).xyz);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = bRough;')
      .replace('#include <aomap_fragment>', 'float ao = mix(.18, 1., bAo); reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * .5; reflectedLight.directDiffuse *= smoothstep(.05, .45, bAo + .1);');
  }, `bluff${o.size}`); return { m, free() { tRock.dispose(); tRockN.dispose(); m.dispose(); } };
}
/** Mesh, ready to add. */
export async function face(P: Post[], o: Face) { const { m, free } = await faceMaterial(o), geo = faceGeometry(P, o), mesh = new THREE.Mesh(geo.g, m); mesh.name = 'bluff'; mesh.receiveShadow = true; mesh.userData = { cat: 'land' }; mesh.matrixAutoUpdate = false; return { mesh, geo, free() { free(); geo.g.dispose(); } }; }
