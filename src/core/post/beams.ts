import * as THREE from 'three';
import { BlendFunction, Effect } from 'postprocessing';
import type { Engine } from '../engine';
/** Sunbeams: haze that is lit where the sun comes through trees, walls and gates, and dark in their shade. A small picture asks the shadow maps, which are there already, at a few places along each look; the last step of the picture lays it over the world. While `gBeam` is 0 nothing is worked out. */
const WAS = new THREE.Color(),
  VERT = 'varying vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }',
  FAR = 'uniform vec2 lens; float far(float z){ return lens.x / max(lens.y - z, 1e-9); }',
  /** metres that the light is followed */ REACH = 240;
/** r: light of the sun thrown to the eye, g: how much haze lies before the dot, b: metres to it, a: part of the haze that the sun reaches */
const MARCH = /* glsl */ `varying vec2 v; uniform highp sampler2D depth, tWater; uniform mediump sampler2D tCloudSh; uniform highp sampler2DShadow s0, s1, s2; uniform mat4 gShadowAt[3], out_; uniform vec3 eye, ahead, gSunDir, gMist; uniform vec4 gCloudSun; uniform float gTime, gBeam, gBeamTown, wet;
${FAR}
float in_(vec3 c){ vec3 a = abs(c - .5); return step(max(a.x, max(a.y, a.z)), .49); }
float sun(vec3 p){ vec4 q = vec4(p, 1.); vec3 c = (gShadowAt[0] * q).xyz; if (in_(c) > .5) return textureLod(s0, c, 0.); c = (gShadowAt[1] * q).xyz; if (in_(c) > .5) return textureLod(s1, c, 0.); c = (gShadowAt[2] * q).xyz; return in_(c) > .5 ? textureLod(s2, c, 0.) : 1.; }
void main(){
  float z = far(textureLod(depth, v, 0.).r); if (wet > 0.) z = min(z, 1. / max(texelFetch(tWater, ivec2(gl_FragCoord.xy), 0).r, 1e-6)); vec4 e = out_ * vec4(v * 2. - 1., 1., 1.); vec3 d = normalize(e.xyz / e.w - eye); float k = 1. / max(dot(d, ahead), .1), end = min(z * k, ${REACH}.);
  ivec2 b = ivec2(gl_FragCoord.xy) & 3; float j = (float(((b.x ^ b.y) & 1) * 8 + (b.y & 1) * 4 + (((b.x ^ b.y) >> 1) & 1) * 2 + (b.y >> 1)) + .5) / 16.;
  float light = 0., all = 1e-6, haze = 0., was = 0.;
  for (int i = 0; i < STEPS; i++){ float a = (float(i) + 1.) / float(STEPS), to = end * a * sqrt(a), t = mix(was, to, j); vec3 p = eye + d * t;
    float n = gBeam * (.35 - .27 * gBeamTown + exp(-max(p.y - gMist.x, 0.) * gMist.y * (.6 + 1.2 * gBeamTown))) * (1. + .45 * sin(p.x * .09 + 1.7 * sin(p.z * .07 + gTime * .05) + gTime * .11) * sin(p.y * .21 + p.z * .11 - gTime * .07)) * (to - was);
    float q = n * exp(-haze - .5 * n); all += q; haze += n; light += q * sun(p); was = to; }
  float lit = light / all, mu = dot(d, gSunDir), g = .62, k0 = .6 * gBeamTown; light *= max(lit - k0, 0.) / (1. - k0) / max(lit, 1e-3) * .0796 * (1. - g * g) / pow(1. + g * g - 2. * g * mu, 1.5) * textureLod(tCloudSh, (eye.xz + d.xz * end * .4 - gCloudSun.xy * eye.y - gCloudSun.zw) / 20000. + .5, 0.).r;
  gl_FragColor = vec4(light, haze, z, lit); }`;
/** The sixteen dots of one pattern make one; those much nearer or further away stay out. */
const CALM = /* glsl */ `uniform sampler2D from; void main(){ ivec2 p = ivec2(gl_FragCoord.xy), m = textureSize(from, 0) - 1; vec4 s = vec4(0.); float z = texelFetch(from, p, 0).b;
  for (int y = -1; y < 3; y++) for (int x = -1; x < 3; x++){ vec4 q = texelFetch(from, clamp(p + ivec2(x, y), ivec2(0), m), 0); float w = 1. / (.02 + min(abs(1. / q.b - 1. / z) * z, 40.)); s += vec4(q.rga, 1.) * w; }
  s /= s.w; gl_FragColor = vec4(s.xy, z, s.z); }`;
/** Lakes leave no depth behind, only their bed does: here they say how far away their surface is, as 1 / metres. */
const water = () =>
  new THREE.ShaderMaterial({
    name: 'lakes, how far',
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.MaxEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    vertexShader: 'varying float z; void main(){ vec4 p = viewMatrix * modelMatrix * vec4(position, 1.); z = -p.z; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying float z; void main(){ gl_FragColor = vec4(1. / max(z, .1)); }',
  });
const step = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, number> = {}) =>
  new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VERT, fragmentShader, uniforms, defines });
export class Beams extends Effect {
  /** false: none at all, to compare looks and speed (or `&beams=0` in the address) */ static on = new URLSearchParams(location.search).get('beams') !== '0';
  /** as found, smooth, and the lakes */ private small = [0, 1, 2].map(
    () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }),
  );
  private march: THREE.ShaderMaterial;
  private calm = step(CALM, { from: { value: null } });
  private water = water();
  private wet = { value: 0 };
  private scene = new THREE.Scene();
  private cam = new THREE.Camera();
  private made = false;
  private quad: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  /** fine: for the strongest chips, more dots and more places along each look */
  constructor(
    private e: Engine,
    private fine = false,
  ) {
    super(
      'Beams',
      /* glsl */ `uniform sampler2D tBeam; uniform highp sampler2D tDepth; uniform vec2 lens; uniform vec3 sunC, airC; uniform float on, town;
    void mainImage(const in vec4 i, const in vec2 uv, out vec4 o){ o = i; if (on > 0.){ float z = lens.x / max(lens.y - textureLod(tDepth, uv, 0.).r, 1e-9); ivec2 m = textureSize(tBeam, 0); vec2 c = uv * vec2(m) - .5, f = fract(c); ivec2 b = ivec2(floor(c)); vec4 s = vec4(0.);
      for (int n = 0; n < 4; n++){ ivec2 a = ivec2(n & 1, n >> 1); vec4 q = texelFetch(tBeam, clamp(b + a, ivec2(0), m - 1), 0); s += vec4(q.rga, 1.) * (a.x > 0 ? f.x : 1. - f.x) * (a.y > 0 ? f.y : 1. - f.y) / (.01 + min(abs(1. / q.b - 1. / z) * z, 60.)); }
      s /= max(s.w, 1e-6); float veil = 1. - exp(-s.y); /* the haze of the world (fog) knows no shade: here it gets some */ o.rgb = mix(i.rgb, airC, .25 * veil * (1. - .8 * town)) * (1. - (.5 + .4 * town) * veil * (1. - s.z)) + sunC * s.x * (2.1 - .9 * s.z) / (1. + 9. * s.x); /* near the sun and out in the open it is bright enough already */ } }`,
      {
        blendFunction: BlendFunction.NORMAL,
        uniforms: new Map<string, THREE.Uniform>([
          ['tBeam', new THREE.Uniform(null)],
          ['tDepth', new THREE.Uniform(null)],
          ['lens', new THREE.Uniform(new THREE.Vector2())],
          ['sunC', new THREE.Uniform(new THREE.Color())],
          ['airC', new THREE.Uniform(new THREE.Color())],
          ['on', new THREE.Uniform(0)],
          ['town', e.uniforms.gBeamTown as THREE.Uniform],
        ]),
      },
    );
    const U = e.uniforms,
      u = this.uniforms,
      own = {
        depth: u.get('tDepth')!,
        lens: u.get('lens')!,
        out_: { value: new THREE.Matrix4() },
        eye: { value: new THREE.Vector3() },
        ahead: { value: new THREE.Vector3() },
        s0: { value: null },
        s1: { value: null },
        s2: { value: null },
        tWater: { value: this.small[2].texture },
        wet: this.wet,
      };
    this.march = step(
      MARCH,
      {
        ...own,
        tCloudSh: U.tCloudSh,
        gShadowAt: U.gShadowAt,
        gSunDir: U.gSunDir,
        gMist: U.gMist,
        gCloudSun: U.gCloudSun,
        gTime: U.gTime,
        gBeam: U.gBeam,
        gBeamTown: U.gBeamTown,
      },
      { STEPS: fine ? 24 : 14 },
    );
    u.get('tBeam')!.value = this.small[1].texture;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(g, this.march);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }
  override update(r: THREE.WebGLRenderer) {
    const { e, small, quad } = this,
      u = this.uniforms,
      m = this.march.uniforms,
      L = e.csm.lights,
      c = e.camera,
      p = c.projectionMatrix.elements,
      on = Beams.on && e.uniforms.gBeam.value > 1e-5 && L.every((l) => l.shadow.map?.depthTexture);
    u.get('on')!.value = on ? 1 : 0;
    if (!this.made) {
      this.made = true;
      /* shaders while the game loads: made at sunrise they would halt the picture */ r.setRenderTarget(small[0]);
      for (quad.material of [this.march, this.calm, this.water]) r.compile(this.scene, this.cam);
    }
    if (!on) return;
    /* depth 0..1 = lens.y - lens.x / metres */ (u.get('lens')!.value as THREE.Vector2).set(-p[14] / 2, (1 - p[10]) / 2);
    (u.get('sunC')!.value as THREE.Color).copy(L[0].color).multiplyScalar(L[0].intensity);
    (u.get('airC')!.value as THREE.Color).copy((e.scene.fog as THREE.FogExp2).color);
    u.get('tDepth')!.value = e.target.depthTexture;
    L.forEach((l, i) => (m['s' + i].value = l.shadow.map!.depthTexture));
    m.out_.value.multiplyMatrices(c.matrixWorld, c.projectionMatrixInverse);
    m.eye.value.setFromMatrixPosition(c.matrixWorld);
    c.getWorldDirection(m.ahead.value);
    const lakes = e.lakes;
    this.wet.value = lakes ? 1 : 0;
    if (lakes) {
      const a = r.getClearAlpha();
      r.getClearColor(WAS);
      r.setClearColor(0, 0);
      r.setRenderTarget(small[2]);
      r.clear(true, false, false);
      lakes.overrideMaterial = this.water;
      r.render(lakes, c);
      lakes.overrideMaterial = null;
      r.setClearColor(WAS, a);
    }
    quad.material = this.march;
    r.setRenderTarget(small[0]);
    r.render(this.scene, this.cam);
    this.calm.uniforms.from.value = small[0].texture;
    quad.material = this.calm;
    r.setRenderTarget(small[1]);
    r.render(this.scene, this.cam);
  }
  override setSize(w: number, h: number) {
    const k = this.fine ? 2 : 4;
    for (const t of this.small) t.setSize(Math.ceil(w / k), Math.ceil(h / k));
  }
  override dispose() {
    super.dispose();
    for (const t of this.small) t.dispose();
    this.march.dispose();
    this.calm.dispose();
    this.water.dispose();
    this.quad.geometry.dispose();
  }
}
