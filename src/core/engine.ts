import * as THREE from 'three';
import { CSM } from 'three/examples/jsm/csm/CSM.js';
import { EffectComposer, RenderPass, EffectPass, ShaderPass, BloomEffect, SMAAEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect, Effect, BlendFunction, SMAAPreset } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import type { Settings } from './types';
const C = THREE.ShaderChunk as unknown as Record<string, string>;
C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogView;\n#endif'; C.fog_vertex = '#ifdef USE_FOG\n vFogView = mvPosition.xyz;\n#endif';
C.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying vec3 vFogView; uniform float fogDensity; uniform vec3 gFogSun; uniform vec3 gSunDir;\n#endif';
C.fog_fragment = /* glsl */ `#ifdef USE_FOG
 { vec3 fv = (vec4(vFogView, 0.0) * viewMatrix).xyz; float fd = length(fv); vec3 fdir = fv / max(fd, 1e-3); const float hk = 1.0 / 420.0; float fy = fv.y * hk; float hf = exp(-max(cameraPosition.y, 0.0) * hk) * (abs(fy) < 1e-3 ? 1.0 : (1.0 - exp(-fy)) / fy);
   float ff = 1.0 - exp(-fogDensity * fd * hf); float mu = max(dot(fdir, gSunDir), 0.0); vec3 fc = fogColor + gFogSun * (0.35 * mu * mu + 0.65 * pow(mu, 10.0)); gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, ff); }
#endif`;
class Grade extends Effect {
  constructor() {
    super('Grade', /* glsl */ `uniform float sat, con, hurt, grain, desat; float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time * 7.0) * 43758.5453); }
    void mainImage(const in vec4 i, const in vec2 uv, out vec4 o){ vec3 c = i.rgb; float l = dot(c, vec3(.2126,.7152,.0722)); c = mix(vec3(l), c, sat * mix(.74, 1., smoothstep(.0, .12, l)) * (1.0 - desat)); c = pow(clamp(c, 0., 1.), vec3(.4545)); c = mix(c, c * c * (3. - 2. * c), con); c = pow(c, vec3(2.2)); c = mix(c * vec3(.99,.99,1.015), c * vec3(1.035,1.0,.955), smoothstep(.1,.75,l));
      float e = length(uv - .5) * 1.4; c = mix(c, vec3(.45,.02,.0), hurt * smoothstep(.35,1.0,e)); c += (rnd(uv) - .5) * grain * sqrt(max(dot(c, vec3(.2126,.7152,.0722)), 0.) + .0005); o = vec4(clamp(c, 0., 1.), i.a); }`,
      { blendFunction: BlendFunction.NORMAL, uniforms: new Map([['sat', new THREE.Uniform(1.2)], ['con', new THREE.Uniform(0.42)], ['hurt', new THREE.Uniform(0)], ['grain', new THREE.Uniform(0.018)], ['desat', new THREE.Uniform(0)]]) });
  }
}
const Q = { low: { px: 0.9e6, sm: 1024, far: 170, ao: 0, msaa: 0 }, medium: { px: 1.4e6, sm: 1536, far: 260, ao: 1, msaa: 0 }, high: { px: 2.1e6, sm: 2048, far: 380, ao: 1, msaa: 2 }, ultra: { px: 3.7e6, sm: 3072, far: 520, ao: 2, msaa: 4 } };
export class Engine {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(60, 1, 0.2, 26000); csm: CSM; composer!: EffectComposer; grade = new Grade(); bloom!: BloomEffect; ao: any;
  /** Shared by every adopted material; declare the ones you need in your onBeforeCompile code. gSunDir and gFogSun are already declared when fog is on. */
  uniforms = { gTime: { value: 0 }, gWind: { value: new THREE.Vector2(0.8, 0.35) }, gSunDir: { value: new THREE.Vector3(0, 1, 0) }, gFogSun: { value: new THREE.Color() }, gNight: { value: 0 } };
  fps = 60; scale = 1; private n = 0; private slow = 0; private fast = 0; dynamic = true; private tone!: ToneMappingEffect;
  constructor(public canvas: HTMLCanvasElement, public settings: Settings) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); const r = this.renderer;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
    this.scene.fog = new THREE.FogExp2(0xffffff, 0.000062); const q = Q[settings.quality];
    this.csm = new CSM({ camera: this.camera, parent: this.scene, cascades: 3, maxFar: q.far, mode: 'custom', customSplitsCallback: (n: number, _near: number, far: number, t: number[]) => { [0.07, 0.28, 1].slice(-n).forEach((v) => t.push(v)); void far; }, shadowMapSize: q.sm, shadowBias: -0.00012, lightIntensity: 7, lightNear: 1, lightFar: 1600, lightMargin: 420, lightDirection: new THREE.Vector3(-0.5, -0.7, -0.4).normalize() } as any);
    this.csm.fade = true; this.csm.lights.forEach((l, i) => { l.shadow.normalBias = [0.03, 0.09, 0.3][i]; l.shadow.radius = [2.2, 1.6, 1.2][i]; });
    this.build(); this.resize(); addEventListener('resize', () => this.resize());
  }
  private build() {
    const q = Q[this.settings.quality]; this.composer?.dispose(); this.composer = new EffectComposer(this.renderer, { frameBufferType: THREE.HalfFloatType, multisampling: q.msaa, stencilBuffer: false }); const c = this.composer; c.addPass(new RenderPass(this.scene, this.camera));
    if (q.ao) { this.ao = new N8AOPostPass(this.scene, this.camera, innerWidth, innerHeight); Object.assign(this.ao.configuration, { aoRadius: 2.2, distanceFalloff: 1.0, intensity: 2.4, halfRes: q.ao < 2, gammaCorrection: false, aoSamples: 12, denoiseSamples: 4, denoiseRadius: 10, depthAwareUpsampling: true }); c.addPass(this.ao); }
    // Bloom would spread one invalid pixel over the whole screen, so drop those first.
    c.addPass(new ShaderPass(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { inputBuffer: { value: null } }, vertexShader: 'varying vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }',
      fragmentShader: 'varying vec2 v; uniform sampler2D inputBuffer; void main(){ vec4 c = texture2D(inputBuffer, v); float s = c.r + c.g + c.b; bool ok = s >= 0. && s < 60000.; gl_FragColor = ok ? c : vec4(0., 0., 0., 1.); }' }), 'inputBuffer'));
    this.bloom = new BloomEffect({ intensity: 0.55, luminanceThreshold: 1.6, luminanceSmoothing: 0.6, mipmapBlur: true, radius: 0.78 }); this.tone = new ToneMappingEffect({ mode: ToneMappingMode.AGX }); const vig = new VignetteEffect({ darkness: 0.36, offset: 0.32 });
    c.addPass(new EffectPass(this.camera, this.bloom, this.tone, this.grade, vig)); c.addPass(new EffectPass(this.camera, new SMAAEffect({ preset: q.msaa ? SMAAPreset.MEDIUM : SMAAPreset.HIGH })));
  }
  set exposure(v: number) { this.renderer.toneMappingExposure = v; }
  setQuality(k: Settings['quality']) { this.settings.quality = k; const q = Q[k]; this.csm.maxFar = q.far; this.csm.shadowMapSize = q.sm; for (const l of this.csm.lights) { l.shadow.mapSize.set(q.sm, q.sm); l.shadow.map?.dispose(); (l.shadow as any).map = null; } this.scale = 1; this.build(); this.resize(); this.csm.updateFrustums(); }
  resize() { const w = innerWidth, h = innerHeight; const pr = Math.min(devicePixelRatio, Math.sqrt(Q[this.settings.quality].px / (w * h))) * this.scale; this.renderer.setPixelRatio(Math.max(0.5, pr)); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.composer.setSize(w, h); this.csm.updateFrustums(); }
  setSun(dir: THREE.Vector3, col: THREE.Color, I: number) { this.csm.lightDirection.copy(dir).negate(); for (const l of this.csm.lights) { l.color.copy(col); l.intensity = I; } }
  /** Gives a material shadows, fog light and shared uniforms. Runs automatically on everything in the scene; call it early to avoid a recompile. */
  adoptMaterial(m: THREE.Material) {
    if (m.userData.adopted) return; m.userData.adopted = true; if ((m as any).isShaderMaterial || (m as any).isRawShaderMaterial) return; const user = m.onBeforeCompile, key = m.customProgramCacheKey.call(m), src = user.toString();
    const lit = (m as any).isMeshStandardMaterial || (m as any).isMeshLambertMaterial || (m as any).isMeshPhongMaterial; let cs: any = null; if (lit) { this.csm.setupMaterial(m); cs = m.onBeforeCompile; }
    m.onBeforeCompile = (s, r) => { cs?.call(m, s, r); Object.assign(s.uniforms, this.uniforms); user.call(m, s, r); }; m.customProgramCacheKey = () => key + src; m.needsUpdate = true;
  }
  adopt(root: THREE.Object3D) { root.traverse((o) => { const mt = (o as THREE.Mesh).material; if (mt) for (const m of Array.isArray(mt) ? mt : [mt]) if (!m.userData.adopted) this.adoptMaterial(m); }); }
  render(dt: number) {
    this.n++; if (this.n < 4 || this.n % 20 === 0) this.adopt(this.scene); this.uniforms.gTime.value += dt; const L = this.csm.lights;
    if (this.camera.userData.fov !== this.camera.fov) { this.camera.userData.fov = this.camera.fov; this.csm.updateFrustums(); }
    this.camera.updateMatrixWorld(); const pos = L.map((l) => l.position.clone()), tg = L.map((l) => l.target.position.clone()); this.csm.update();
    L.forEach((l, i) => { const on = this.n < 8 || i === 0 || this.n % (i === 1 ? 2 : 4) === i - 1; l.shadow.autoUpdate = false; l.shadow.needsUpdate = on; if (!on) { l.position.copy(pos[i]); l.target.position.copy(tg[i]); } });
    this.renderer.info.reset(); this.composer.render(dt); if (dt > 0) this.fps += (1 / dt - this.fps) * 0.05;
    if (this.dynamic && this.n > 240) { if (this.fps < 46) { this.slow += dt; this.fast = 0; } else if (this.fps > 57) { this.fast += dt; this.slow = 0; } else this.slow = this.fast = 0; if (this.slow > 1.5 && this.scale > 0.6) { this.scale = Math.max(0.6, this.scale - 0.1); this.slow = 0; this.resize(); } if (this.fast > 12 && this.scale < 1) { this.scale = Math.min(1, this.scale + 0.05); this.fast = 0; this.resize(); } }
  }
}
