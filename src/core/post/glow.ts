import * as THREE from 'three';
import { BloomEffect } from 'postprocessing';
/** Picks out the bright parts while it halves the picture, with the same 13 looks and weights as the step it stands for. */
const FIRST = /* glsl */ `uniform sampler2D from; uniform vec2 texel; uniform vec2 knee; varying vec2 v;
vec3 at(float x, float y) { vec2 p = v + vec2(x, y) * texel; if (p != clamp(p, 0., 1.)) return vec3(0.); vec3 c = texture2D(from, p).rgb; return c * smoothstep(knee.x, knee.y, dot(c, vec3(.2126, .7152, .0722))); }
void main() { gl_FragColor = vec4(.125 * (at(-1., 1.) + at(1., 1.) + at(-1., -1.) + at(1., -1.)) + .05556 * (at(-2., 2.) + at(0., 2.) + at(2., 2.) + at(-2., 0.) + at(0., 0.) + at(2., 0.) + at(-2., -2.) + at(0., -2.) + at(2., -2.)), 1.); }`;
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
/** Bloom without its own full-size picture of the bright parts, of which only half the size is ever used. */
export class Glow extends BloomEffect {
  private first = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: { from: { value: null }, texel: { value: new THREE.Vector2() }, knee: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: FIRST,
  });
  override update(r: THREE.WebGLRenderer, input: THREE.WebGLRenderTarget) {
    const m = (this as unknown as { mipmapBlurPass: Mips }).mipmapBlurPass,
      u = this.first.uniforms,
      t = this.luminanceMaterial;
    u.from.value = input.texture;
    u.texel.value.set(1 / input.width, 1 / input.height);
    u.knee.value.set(t.threshold, t.threshold + t.smoothing);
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
    m.fullscreenMaterial = this.first;
    draw(down[0]);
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
  }
}
