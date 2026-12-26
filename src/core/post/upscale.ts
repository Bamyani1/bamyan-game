import * as THREE from 'three';
import { Pass } from 'postprocessing';
/** From the drawn picture to the full number of screen pixels, along the edges and not across them, then a little sharper.
 *  After AMD FidelityFX Super Resolution 1.0 (MIT licence, see docs/credits): EASU for the size, RCAS for the sharpness.
 *  The world can be drawn with fewer pixels, and with a changing number of them, while the canvas always keeps its size: resizing a canvas halts the game for up to 60 ms when the graphics chip is busy. */
const VERT = 'void main(){ gl_Position = vec4(position.xy, 1., 1.); }',
  HEAD = /* glsl */ `uniform sampler2D inputBuffer; uniform vec2 from, to; uniform float sharp;
#define spot(p) texelFetch(inputBuffer, clamp(p, ivec2(0), ivec2(from) - 1), 0).rgb
`;
const EASU = /* glsl */ `${HEAD}#define at(p) spot(p)
void edge(inout vec2 dir, inout float len, float w, float a, float b, float c, float d, float e) {
  float dc = d - c, cb = c - b, x = d - b, l = clamp(abs(x) / max(max(abs(dc), abs(cb)), 1e-5), 0., 1.); dir.x += x * w; len += l * l * w;
  float ec = e - c, ca = c - a, y = e - a, m = clamp(abs(y) / max(max(abs(ec), abs(ca)), 1e-5), 0., 1.); dir.y += y * w; len += m * m * w; }
void tap(inout vec4 s, vec2 o, vec2 dir, vec2 len, float lob, float clp, vec3 c) { vec2 v = vec2(dot(o, dir), dot(o, vec2(-dir.y, dir.x))) * len; float d = min(dot(v, v), clp), b = .4 * d - 1., a = lob * d - 1.; b *= b; a *= a; b = 1.5625 * b - .5625; s += vec4(c, 1.) * (b * a); }
float lu(vec3 c) { return c.g + .5 * (c.r + c.b); }
void main() {
  vec2 pp = gl_FragCoord.xy * from / to - .5, f0 = floor(pp); pp -= f0; ivec2 p = ivec2(f0);
  vec3 f = at(p), g = at(p + ivec2(1, 0)), j = at(p + ivec2(0, 1)), k = at(p + ivec2(1, 1)), lo = min(min(f, g), min(j, k)), hi = max(max(f, g), max(j, k)), way = hi - lo;
  if (max(way.r, max(way.g, way.b)) < .02) { /* no edge here: the mean of the four is the same */ vec3 q = mix(mix(f, g, pp.x), mix(j, k, pp.x), pp.y); gl_FragColor = vec4(q * q, 1.);
  } else {
  vec3 b = at(p + ivec2(0, -1)), c = at(p + ivec2(1, -1)), e = at(p + ivec2(-1, 0)), h = at(p + ivec2(2, 0)), i = at(p + ivec2(-1, 1)), l = at(p + ivec2(2, 1)), n = at(p + ivec2(0, 2)), o = at(p + ivec2(1, 2));
  float bL = lu(b), cL = lu(c), eL = lu(e), fL = lu(f), gL = lu(g), hL = lu(h), iL = lu(i), jL = lu(j), kL = lu(k), lL = lu(l), nL = lu(n), oL = lu(o); vec2 dir = vec2(0.); float len = 0.;
  edge(dir, len, (1. - pp.x) * (1. - pp.y), bL, eL, fL, gL, jL); edge(dir, len, pp.x * (1. - pp.y), cL, fL, gL, hL, kL); edge(dir, len, (1. - pp.x) * pp.y, fL, iL, jL, kL, nL); edge(dir, len, pp.x * pp.y, gL, jL, kL, lL, oL);
  float r = dot(dir, dir); dir = r < 1. / 32768. ? vec2(1., 0.) : dir * inversesqrt(r); len = len * .5; len *= len; float st = 1. / max(abs(dir.x), abs(dir.y)); vec2 l2 = vec2(1. + (st - 1.) * len, 1. - .5 * len); float lob = .5 - .29 * len, clp = 1. / lob; vec4 s = vec4(0.);
  tap(s, vec2(0., -1.) - pp, dir, l2, lob, clp, b); tap(s, vec2(1., -1.) - pp, dir, l2, lob, clp, c); tap(s, vec2(-1., 1.) - pp, dir, l2, lob, clp, i); tap(s, vec2(0., 1.) - pp, dir, l2, lob, clp, j); tap(s, -pp, dir, l2, lob, clp, f); tap(s, vec2(-1., 0.) - pp, dir, l2, lob, clp, e);
  tap(s, vec2(1., 1.) - pp, dir, l2, lob, clp, k); tap(s, vec2(2., 1.) - pp, dir, l2, lob, clp, l); tap(s, vec2(2., 0.) - pp, dir, l2, lob, clp, h); tap(s, vec2(1., 0.) - pp, dir, l2, lob, clp, g); tap(s, vec2(1., 2.) - pp, dir, l2, lob, clp, o); tap(s, vec2(0., 2.) - pp, dir, l2, lob, clp, n);
  vec3 q = clamp(s.rgb / s.a, lo, hi); gl_FragColor = vec4(q * q, 1.); }
  #include <colorspace_fragment>
}`;
/** Hands on square roots, which is what the next step works with: it reads twelve of them. */
const RCAS = /* glsl */ `${HEAD}#define at(p) sqrt(clamp(spot(p), 0., 1.))
void main() { ivec2 p = ivec2(gl_FragCoord.xy); vec3 b = at(p + ivec2(0, -1)), d = at(p + ivec2(-1, 0)), e = at(p), f = at(p + ivec2(1, 0)), h = at(p + ivec2(0, 1)), lo = min(min(b, d), min(f, h)), hi = max(max(b, d), max(f, h));
  vec3 a = -lo / (4. * hi + 1e-4), z = (1. - hi) / (4. * lo - 4. - 1e-4), m = max(a, z); float k = max(-.1875, min(max(m.r, max(m.g, m.b)), 0.)) * sharp; vec3 q = (k * (b + d + f + h) + e) / (4. * k + 1.); gl_FragColor = vec4(q, 1.); }`;
/** Instead of the two above while Jan's eyes swim: once along each axis. A page filter over the canvas would do the same outside the game's own work and holds up the picture. */
const BLUR = /* glsl */ `uniform sampler2D inputBuffer; uniform vec2 to, way; uniform float back;
void main() { vec2 p = gl_FragCoord.xy / to; vec3 c = vec3(0.); float n = 0.;
  for (int i = -6; i <= 6; i++) { float x = float(i) * .42, w = exp(-.5 * x * x); vec3 q = texture2D(inputBuffer, p + way * x).rgb; c += w * (back > .5 ? q : sqrt(clamp(q, 0., 1.))); n += w; }
  c /= n; if (back < .5) { gl_FragColor = vec4(c, 1.); return; }
  gl_FragColor = vec4(c * c, 1.);
  #include <colorspace_fragment>
}`;
export class Upscale extends Pass {
  /** how far it is blurred, as a part of the height of the picture */ blur = 0;
  private soft: THREE.ShaderMaterial;
  private made = false;
  private mid: THREE.WebGLRenderTarget;
  private easu: THREE.ShaderMaterial;
  private rcas: THREE.ShaderMaterial;
  constructor(sharp = 0.4) {
    super('Upscale');
    const make = (fragmentShader: string) =>
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        uniforms: { inputBuffer: { value: null }, from: { value: new THREE.Vector2(1, 1) }, to: { value: new THREE.Vector2(1, 1) }, sharp: { value: sharp } },
        vertexShader: VERT,
        fragmentShader,
      });
    this.easu = make(EASU);
    this.rcas = make(RCAS);
    this.soft = make(BLUR);
    this.soft.uniforms.way = { value: new THREE.Vector2() };
    this.soft.uniforms.back = { value: 0 };
    this.fullscreenMaterial = this.easu;
    this.mid = new THREE.WebGLRenderTarget(1, 1, {
      depthBuffer: false,
      type: THREE.HalfFloatType,
    });
  }
  get sharp() {
    return this.rcas.uniforms.sharp.value as number;
  }
  set sharp(v: number) {
    this.rcas.uniforms.sharp.value = v;
  }
  private smear(r: THREE.WebGLRenderer, input: THREE.WebGLRenderTarget, out: THREE.WebGLRenderTarget) {
    const u = this.soft.uniforms,
      to = u.to.value as THREE.Vector2;
    this.fullscreenMaterial = this.soft;
    u.inputBuffer.value = input.texture;
    to.set(this.mid.width, this.mid.height);
    u.way.value.set((this.blur * this.mid.height) / this.mid.width, 0);
    u.back.value = 0;
    r.setRenderTarget(this.mid);
    r.render(this.scene, this.camera);
    u.inputBuffer.value = this.mid.texture;
    if (this.renderToScreen) r.getDrawingBufferSize(to);
    else to.set(out.width, out.height);
    u.way.value.set(0, this.blur);
    u.back.value = 1;
    r.setRenderTarget(this.renderToScreen ? null : out);
    r.render(this.scene, this.camera);
  }
  override render(r: THREE.WebGLRenderer, input: THREE.WebGLRenderTarget, out: THREE.WebGLRenderTarget) {
    /* once while the game loads, so that its shader is there */ if (this.blur > 0.0003 || !this.made) this.smear(r, input, out);
    this.made = true;
    if (this.blur > 0.0003) return;
    this.rcas.uniforms.inputBuffer.value = input.texture;
    this.fullscreenMaterial = this.rcas;
    r.setRenderTarget(this.mid);
    r.render(this.scene, this.camera);
    const u = this.easu.uniforms;
    u.inputBuffer.value = this.mid.texture;
    this.fullscreenMaterial = this.easu;
    r.setRenderTarget(this.renderToScreen ? null : out);
    if (this.renderToScreen) r.getDrawingBufferSize(u.to.value as THREE.Vector2);
    else (u.to.value as THREE.Vector2).set(out.width, out.height);
    r.render(this.scene, this.camera);
  }
  override setSize(w: number, h: number) {
    this.mid.setSize(w, h);
    (this.easu.uniforms.from.value as THREE.Vector2).set(w, h);
    (this.rcas.uniforms.from.value as THREE.Vector2).set(w, h);
  }
}
