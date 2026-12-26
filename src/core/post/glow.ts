import * as THREE from 'three';
import { BloomEffect } from 'postprocessing';
/** Picks out the bright parts of every pixel while it halves the picture. After the halving it would be too late: the glow around thin lamps would get weaker. */
const FIRST = /* glsl */ `uniform sampler2D from; uniform vec2 size, knee; varying vec2 v; ivec2 p;
vec3 at(int x, int y) { vec3 c = texelFetch(from, clamp(p + ivec2(x, y), ivec2(0), ivec2(size) - 1), 0).rgb; return c * smoothstep(knee.x, knee.y, dot(c, vec3(.2126, .7152, .0722))); }
void main() { p = ivec2(floor(v * size - .5)); gl_FragColor = vec4(.25 * (at(0, 0) + at(1, 0) + at(0, 1) + at(1, 1)), 1.); }`;
/** The softness that the first halving had, as four looks between the pixels: small lamps stay round and do not flicker. */
const SOFT = /* glsl */ `uniform sampler2D from; uniform vec2 size; varying vec2 v;
void main() { vec4 o = vec4(-.589, -.589, .589, .589) / size.xyxy; gl_FragColor = .25 * (texture2D(from, v + o.xy) + texture2D(from, v + o.zy) + texture2D(from, v + o.xw) + texture2D(from, v + o.zw)); }`;
interface Mips {
  scene: THREE.Scene;
  camera: THREE.Camera;
  fullscreenMaterial: THREE.Material;
  downsamplingMaterial: Step;
  upsamplingMaterial: Step;
  downsamplingMipmaps: THREE.WebGLRenderTarget[];
  upsamplingMipmaps: THREE.WebGLRenderTarget[];
}
type Step = THREE.Material & { inputBuffer: THREE.Texture; supportBuffer: THREE.Texture; setSize(w: number, h: number): void };
const make = (fragmentShader: string) =>
  new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: { from: { value: null }, size: { value: new THREE.Vector2() }, knee: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader,
  });
/** Bloom without its own full-size picture of the bright parts, of which only half the size is ever used. */
export class Glow extends BloomEffect {
  private first = make(FIRST);
  private soft = make(SOFT);
  override update(r: THREE.WebGLRenderer, input: THREE.WebGLRenderTarget) {
    const m = (this as unknown as { mipmapBlurPass: Mips }).mipmapBlurPass,
      t = this.luminanceMaterial;
    this.first.uniforms.knee.value.set(t.threshold, t.threshold + t.smoothing);
    const down = m.downsamplingMipmaps,
      up = m.upsamplingMipmaps;
    let from = input;
    const step = (to: THREE.WebGLRenderTarget, by: Step, add?: THREE.WebGLRenderTarget) => {
      by.setSize(from.width, from.height);
      by.inputBuffer = from.texture;
      if (add) by.supportBuffer = add.texture;
      m.fullscreenMaterial = by;
      draw(to);
    };
    const draw = (to: THREE.WebGLRenderTarget) => {
      r.setRenderTarget(to);
      r.render(m.scene, m.camera);
      from = to;
    };
    for (const [mat, to] of [
      [this.first, up[0]],
      [this.soft, down[0]],
    ] as const) {
      mat.uniforms.from.value = from.texture;
      mat.uniforms.size.value.set(from.width, from.height);
      m.fullscreenMaterial = mat;
      draw(to);
    }
    for (let i = 1; i < down.length; i++) step(down[i], m.downsamplingMaterial);
    for (let i = up.length - 1; i >= 0; i--) step(up[i], m.upsamplingMaterial, down[i]);
  }
  override setSize(w: number, h: number) {
    super.setSize(w, h);
    this.luminancePass.setSize(1, 1);
  }
  override dispose() {
    super.dispose();
    this.first.dispose();
    this.soft.dispose();
  }
}
