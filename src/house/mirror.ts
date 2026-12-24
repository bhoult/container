// Real reflections for the nearest mirror in view: the scene is drawn once more from behind the glass, only the part that shows in the mirror. Other mirrors use the room's probe.
import * as THREE from 'three';

interface Mirror { mesh: THREE.Mesh; p: THREE.Vector3; n: THREE.Vector3; r: number; use: { value: number }; frame: THREE.Vector3[] }
const MAX = 1024;
export class Mirrors {
  list: Mirror[] = []; /** size of the reflection relative to the picture, 0 = none */ scale = 0.75;
  private rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); private cam = new THREE.PerspectiveCamera(); private active: Mirror | null = null; private eye: THREE.Camera | null = null; private drawn = false; private inside = false;
  private rect = { value: new THREE.Vector4() }; private tex = { value: this.rt.texture as THREE.Texture }; private plane = new THREE.Plane(); private clip = new THREE.Vector4(); private q = new THREE.Vector4();
  /** Take over a flat mirror mesh (material already lit; its shader is extended by `shader`). */
  add(mesh: THREE.Mesh, toWorld: THREE.Matrix4, use: { value: number }) {
    const g = mesh.geometry; g.computeBoundingBox(); if (!g.attributes.normal) return; const nm = new THREE.Matrix3().getNormalMatrix(toWorld), sum = new THREE.Vector3(), v = new THREE.Vector3(); for (let i = 0; i < g.attributes.normal.count; i++) sum.add(v.fromBufferAttribute(g.attributes.normal, i)); if (sum.length() < g.attributes.normal.count * 0.5) return; // not flat
    const n = sum.applyMatrix3(nm).normalize(), pts: THREE.Vector3[] = [], box = new THREE.Box3(); for (let i = 0; i < g.attributes.position.count; i++) box.expandByPoint(v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(toWorld)); for (let i = 0; i < 8; i++) pts.push(new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z));
    const m: Mirror = { mesh, p: box.getCenter(new THREE.Vector3()), n, r: box.getSize(v).length() / 2, use, frame: pts }; const at = v.fromBufferAttribute(g.attributes.position, 0).applyMatrix4(toWorld).clone(); m.p.addScaledVector(n, at.sub(m.p).dot(n)); this.list.push(m);
    mesh.onBeforeRender = (r, s, c) => { if (m === this.active && c === this.eye && !this.inside && !this.drawn) this.draw(r, s, c as THREE.PerspectiveCamera, m); };
  }
  /** Uniforms and shader lines for a mirror's material: `use` 1 shows the drawn reflection. */
  shader = (use: { value: number }) => (s: THREE.WebGLProgramParametersWithUniforms) => { Object.assign(s.uniforms, { uMirror: this.tex, uMirrorRect: this.rect, uMirrorUse: use }); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMirror; uniform vec4 uMirrorRect; uniform float uMirrorUse;').replace('#include <opaque_fragment>', 'if ( uMirrorUse > 0.5 ) { vec2 mUv = ( gl_FragCoord.xy - uMirrorRect.xy ) / uMirrorRect.zw; outgoingLight = texture2D( uMirror, vec2( 1.0 - mUv.x, mUv.y ) ).rgb * diffuseColor.rgb; }\n#include <opaque_fragment>'); };
  /** Choose the mirror for this frame. */
  update(camera: THREE.Camera) {
    this.eye = camera; this.drawn = false; let best: Mirror | null = null, d0 = 9; if (this.scale > 0) for (const m of this.list) { const d = camera.position.distanceTo(m.p); if (d < d0 && m.n.dot(this.t.copy(camera.position).sub(m.p)) > 0.02) { d0 = d; best = m; } }
    if (best !== this.active) { for (const m of this.list) m.use.value = 0; this.active = best; }
  }
  private t = new THREE.Vector3(); private size = new THREE.Vector2();
  private draw(r: THREE.WebGLRenderer, scene: THREE.Scene, eye: THREE.PerspectiveCamera, m: Mirror) {
    this.drawn = true; const target = r.getRenderTarget(); if (target) this.size.set(target.width, target.height); else r.getDrawingBufferSize(this.size); const W = this.size.x, H = this.size.y;
    // where the mirror is on the screen, in pixels
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of m.frame) { const q = this.q.set(p.x, p.y, p.z, 1).applyMatrix4(eye.matrixWorldInverse).applyMatrix4(eye.projectionMatrix); if (q.w < 0.02) { x0 = y0 = -1e9; x1 = y1 = 1e9; break; } const x = (q.x / q.w + 1) / 2 * W, y = (q.y / q.w + 1) / 2 * H; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    x0 = Math.max(0, Math.floor(x0) - 2); y0 = Math.max(0, Math.floor(y0) - 2); x1 = Math.min(W, Math.ceil(x1) + 2); y1 = Math.min(H, Math.ceil(y1) + 2); const w = x1 - x0, h = y1 - y0; if (w < 2 || h < 2) return;
    const k = Math.min(this.scale, MAX / w, MAX / h), tw = Math.max(2, Math.round(w * k)), th = Math.max(2, Math.round(h * k)); if (this.rt.width < tw || this.rt.height < th || this.rt.width > tw * 2.5 || this.rt.height > th * 2.5) this.rt.setSize(Math.min(MAX, Math.ceil(tw / 64 + 1) * 64), Math.min(MAX, Math.ceil(th / 64 + 1) * 64));
    // the eye mirrored at the glass; a mirrored view is left-handed, so the picture is taken flipped left to right and turned back in the shader
    const c = this.cam; c.copy(eye, false); const e = eye.matrixWorld.elements, flip = (v: THREE.Vector3) => v.addScaledVector(m.n, -2 * v.dot(m.n)); const pos = new THREE.Vector3().setFromMatrixPosition(eye.matrixWorld), d = pos.clone().sub(m.p).dot(m.n); pos.addScaledVector(m.n, -2 * d);
    const X = flip(new THREE.Vector3(e[0], e[1], e[2])).negate(), Y = flip(new THREE.Vector3(e[4], e[5], e[6])), Z = flip(new THREE.Vector3(e[8], e[9], e[10])); c.matrixAutoUpdate = false; c.matrix.makeBasis(X, Y, Z).setPosition(pos); c.matrixWorldAutoUpdate = false; c.matrixWorld.copy(c.matrix); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    // only the mirror's part of the picture (flipped in x)
    c.projectionMatrix.copy(eye.projectionMatrix); const P = c.projectionMatrix.elements, sx = W / w, sy = H / h, cx = -((x0 + x1) / W - 1), cy = (y0 + y1) / H - 1; for (let i = 0; i < 4; i++) { P[i * 4] = sx * (P[i * 4] - cx * P[i * 4 + 3]); P[i * 4 + 1] = sy * (P[i * 4 + 1] - cy * P[i * 4 + 3]); }
    // clip everything behind the glass (Lengyel's oblique near plane)
    this.plane.setFromNormalAndCoplanarPoint(m.n, m.p).applyMatrix4(c.matrixWorldInverse); const cp = this.clip.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant - 0.002); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); const q = this.q.set(Math.sign(cp.x), Math.sign(cp.y), 1, 1).applyMatrix4(c.projectionMatrixInverse); cp.multiplyScalar(2 / cp.dot(q)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const old = r.shadowMap.autoUpdate, xr = r.xr.enabled; r.shadowMap.autoUpdate = false; r.xr.enabled = false; this.inside = true; m.mesh.visible = false; this.rt.viewport.set(0, 0, tw, th); this.rt.scissor.set(0, 0, tw, th); this.rt.scissorTest = true;
    try { r.setRenderTarget(this.rt); r.state.buffers.depth.setMask(true); r.clear(); r.render(scene, c); } finally { m.mesh.visible = true; this.inside = false; r.shadowMap.autoUpdate = old; r.xr.enabled = xr; r.setRenderTarget(target); }
    // the drawn part fills tw x th of the target: stretch the rectangle so that dividing by it lands there
    this.rect.value.set(x0 - w * (this.rt.width / tw - 1), y0, w * this.rt.width / tw, h * this.rt.height / th); m.use.value = 1;
  }
  dispose() { this.rt.dispose(); this.list.length = 0; this.active = null; }
}
