import * as THREE from 'three';
import { Pass } from 'postprocessing';
/** An eye that looks through the sights sees the target sharp and what is a hand away from it soft. Only what is nearer than END is spread out, so everything else costs a few looks at the depth. */
const END = 0.24,
  N = 30;
const FRAG = `
uniform sampler2D inputBuffer; uniform highp sampler2D depthBuffer; uniform vec2 px, planes; uniform float k; varying vec2 vUv;
float circle(vec2 uv) { float d = texture2D(depthBuffer, uv).r, z = planes.x * planes.y / (planes.y - d * (planes.y - planes.x)); return min(k * max(0.0, 1.0 / z - ${(1 / END).toFixed(3)}), 1.0); }
void main() {
  vec4 here = texture2D(inputBuffer, vUv); float mine = circle(vUv), most = mine;
  for (int i = 0; i < 12; i++) { float a = float(i) * 2.618, r = i < 6 ? 0.95 : 0.45; most = max(most, step(r * 0.8, circle(vUv + vec2(cos(a), sin(a)) * r * px)) * r); }
  if (most < 0.06) { gl_FragColor = here; return; }
  float R = min(1.0, most * 1.25), turn = 6.283 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))); vec4 near = vec4(0.0), far = vec4(0.0);
  for (int i = 0; i < ${N}; i++) {
    float r = (float(i) + 0.5) / ${N}.0 * R, a = turn + float(i) * 2.39996; vec2 uv = vUv + vec2(cos(a), sin(a)) * r * px; vec3 c = min(texture2D(inputBuffer, uv).rgb, 8.0); float q = circle(uv), wide = max(q, 0.2);
    near += vec4(c, 1.0) * r * smoothstep(-0.05, 0.05, q - r) * step(0.03, q) / (wide * wide); far += vec4(c, 1.0) * r * (1.0 - smoothstep(0.0, 0.12, q));
  }
  if (near.a < 1e-3) { gl_FragColor = here; return; }
  float cover = clamp(near.a * 2.0 * R / ${N}.0, 0.0, 1.0); vec3 front = near.rgb / near.a, back = far.a > 0.0 ? far.rgb / far.a : front; /* right at the edge the pixel itself is half dark already */ if (mine < 0.2) back = mix(here.rgb, back, smoothstep(0.05, 0.3, cover));
  gl_FragColor = vec4(mix(back, front, cover), here.a);
}`;
export class Near extends Pass {
  private m: THREE.ShaderMaterial;
  constructor(private cam: THREE.PerspectiveCamera) {
    super('Near');
    this.needsDepthTexture = true;
    this.m = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        inputBuffer: { value: null },
        depthBuffer: { value: null },
        px: { value: new THREE.Vector2() },
        planes: { value: new THREE.Vector2() },
        k: { value: 0 },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }',
      fragmentShader: FRAG,
    });
    this.fullscreenMaterial = this.m;
  }
  /** 0 off .. 1 */ power = 0;
  override setDepthTexture(t: THREE.Texture) {
    this.m.uniforms.depthBuffer.value = t;
  }
  override render(r: THREE.WebGLRenderer, input: THREE.WebGLRenderTarget, out: THREE.WebGLRenderTarget) {
    const u = this.m.uniforms,
      w = input.width,
      h = input.height,
      most = h / 110;
    u.inputBuffer.value = input.texture;
    u.px.value.set(most / w, most / h);
    u.planes.value.set(this.cam.near, this.cam.far);
    u.k.value = 0.044 * this.power;
    r.setRenderTarget(this.renderToScreen ? null : out);
    r.render(this.scene, this.camera);
  }
}
