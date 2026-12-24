// The picture after the scene: ambient occlusion, bloom, eye adaptation (exposure), film-like tone curve, grade, antialiasing.
import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect, SMAAPreset, Effect, BlendFunction, Pass, EffectAttribute } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import type { Ctx } from '../state';

/** Measures the picture's brightness into a 1 x 1 target that follows it smoothly, like an eye. Reads nothing back to the CPU. */
class MeterPass extends Pass {
  small = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }); a = one(); b = one(); snap = 2; speed = 1.6;
  private lum = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null } }, vertexShader: vs, fragmentShader: /* glsl */`uniform sampler2D t; varying vec2 vUv; void main(){ vec3 s=vec3(0.); float n=0.; for(int y=0;y<4;y++)for(int x=0;x<4;x++){ vec3 c=min(textureLod(t,vUv+(vec2(x,y)-1.5)/256.,0.).rgb,vec3(60.)); s+=log2(max(dot(c,vec3(.2126,.7152,.0722)),1e-5)); n+=1.; } vec2 q=vUv-vec2(.5,.45); float w=exp(-dot(q,q)*5.); gl_FragColor=vec4(s.r/n*w,w,0.,1.); }` });
  private adapt = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, prev: { value: null }, k: { value: 1 } }, vertexShader: vs, fragmentShader: /* glsl */`uniform sampler2D t,prev; uniform float k; void main(){ vec2 m=textureLod(t,vec2(.5),6.).rg; float l=m.x/max(m.y,1e-4); float p=texture2D(prev,vec2(.5)).r; gl_FragColor=vec4(mix(p,l,k),0.,0.,1.); }` });
  constructor() { super('Meter'); this.needsSwap = false; }
  override render(r: THREE.WebGLRenderer, input: THREE.WebGLRenderTarget | null, _o: unknown, dt = 0.016) { this.lum.uniforms.t.value = input!.texture; this.draw(r, this.lum, this.small); this.adapt.uniforms.t.value = this.small.texture; this.adapt.uniforms.prev.value = this.a.texture; this.adapt.uniforms.k.value = this.snap > 0 ? 1 : 1 - Math.exp(-dt * this.speed); if (this.snap > 0) this.snap--; this.draw(r, this.adapt, this.b);[this.a, this.b] = [this.b, this.a]; }
  private q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private sc = new THREE.Scene().add(this.q); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private draw(r: THREE.WebGLRenderer, m: THREE.Material, to: THREE.WebGLRenderTarget) { this.q.material = m; this.q.frustumCulled = false; r.setRenderTarget(to); r.render(this.sc, this.cam); }
}
const vs = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
function one() { return new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); }

/** Exposure from the meter, AgX tone curve with a photographic contrast, then a light grade, vignette and grain. */
class DevelopEffect extends Effect {
  constructor(public meter: MeterPass) {
    super('Develop', /* glsl */`
      uniform sampler2D meter; uniform float key, evMin, evMax, contrast, saturation, vignette, grain, time, follow; uniform vec3 warm;
      vec3 agxCurve(vec3 x){ vec3 x2=x*x, x4=x2*x2; return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+0.4298*x2+0.1191*x-0.00232; }
      vec3 agx(vec3 c){ const mat3 I=mat3(0.856627153315983,0.137318972929847,0.11189821299995,0.0951212405381588,0.761241990602591,0.0767994186031903,0.0482516061458583,0.101439036467562,0.811302368396859); const mat3 O=mat3(1.1271005818144368,-0.1413297634984383,-0.14132976349843826,-0.11060664309660323,1.157823702216272,-0.11060664309660294,-0.016493938717834573,-0.016493938717834257,1.2519364065950405);
        const mat3 toR=mat3(0.6274,0.0691,0.0164,0.3293,0.9195,0.0880,0.0433,0.0113,0.8956); const mat3 toS=mat3(1.6605,-0.1246,-0.0182,-0.5876,1.1329,-0.1006,-0.0728,-0.0083,1.1187);
        c=toR*c; c=I*c; c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.); c=agxCurve(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=pow(max(c,0.),vec3(contrast)); c=l+(c-pow(l,contrast))*saturation+(pow(l,contrast)-l); c=O*c; c=pow(max(c,0.),vec3(2.2)); return clamp(toS*c,0.,1.); }
      float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void mainImage(const in vec4 i, const in vec2 uv, out vec4 o){ float l=texture2D(meter,vec2(.5)).r; float ev=clamp(-l*follow+key,evMin,evMax); vec3 c=i.rgb*exp2(ev)*warm; vec2 q=(uv-.5)*vec2(1.,.8); c*=1.-vignette*smoothstep(.15,.75,dot(q,q)*2.); c=agx(c); c+=(hash(uv*vec2(1920.,1080.)+fract(time)*61.)-.5)*grain*(1.-.6*c); o=vec4(max(c,0.),1.); }`,
      { blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.NONE, uniforms: new Map<string, THREE.Uniform<any>>([['meter', new THREE.Uniform(null)], ['key', new THREE.Uniform(-2.35)], ['follow', new THREE.Uniform(0.85)], ['evMin', new THREE.Uniform(-6)], ['evMax', new THREE.Uniform(9)], ['contrast', new THREE.Uniform(1.32)], ['saturation', new THREE.Uniform(1.22)], ['vignette', new THREE.Uniform(0.28)], ['grain', new THREE.Uniform(0.006)], ['time', new THREE.Uniform(0)], ['warm', new THREE.Uniform(new THREE.Vector3(1, 1, 1))]]) });
  }
  override update(_r: unknown, _i: unknown, dt = 0) { this.uniforms.get('meter')!.value = this.meter.a.texture; this.uniforms.get('time')!.value += dt; }
}
export class Post {
  composer: EffectComposer; ao: any; meter = new MeterPass(); develop: DevelopEffect; bloom: BloomEffect; scenePass: RenderPass;
  constructor(ctx: Ctx) {
    const { renderer, scene, camera } = ctx;
    this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 4 }); this.scenePass = new RenderPass(scene, camera); this.composer.addPass(this.scenePass); const s = renderer.getSize(new THREE.Vector2());
    this.ao = new N8AOPostPass(scene, camera, s.x, s.y); Object.assign(this.ao.configuration, { aoRadius: 0.6, distanceFalloff: 0.6, intensity: 2.2, halfRes: true, gammaCorrection: false, depthAwareUpsampling: true, color: new THREE.Color(0, 0, 0) }); this.ao.setQualityMode('Medium'); this.composer.addPass(this.ao); this.composer.addPass(this.meter);
    this.develop = new DevelopEffect(this.meter); this.bloom = new BloomEffect({ intensity: 0.55, luminanceThreshold: 0, luminanceSmoothing: 0, mipmapBlur: true, radius: 0.72, blendFunction: BlendFunction.NORMAL }); this.bloom.blendMode.opacity.value = 0.05;
    this.composer.addPass(new EffectPass(camera, this.bloom, this.develop)); this.composer.addPass(new EffectPass(camera, new SMAAEffect({ preset: SMAAPreset.HIGH })));
  }
  size(w: number, h: number) { this.composer.setSize(w, h, false); }
  /** Let the exposure jump to the right value at once. */
  snap() { this.meter.snap = 4; }
  render(dt: number) { this.composer.render(dt); }
}
