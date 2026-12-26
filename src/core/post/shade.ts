import * as THREE from 'three';
import { N8AOPostPass } from 'n8ao';
/** Contact shade that draws straight into the next picture. By itself it draws into one of its own and then copies that. */
export class ContactShade extends N8AOPostPass {
  constructor(scene: THREE.Scene, camera: THREE.Camera) {
    super(scene, camera, 1, 1);
    const me = this as unknown as Inner;
    me.outputTargetInternal.dispose();
    me.outputTargetInternal = me.none;
    me.copyQuad = { material: { uniforms: { tDiffuse: { value: null } } }, render() {}, dispose() {} };
  }
  private none = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  setSize(w: number, h: number) {
    super.setSize(w, h);
    this.none?.setSize(1, 1);
  }
  render(r: THREE.WebGLRenderer, input: THREE.WebGLRenderTarget, out: THREE.WebGLRenderTarget) {
    const me = this as unknown as Inner;
    me.outputTargetInternal = out;
    super.render(r, input, out);
    me.outputTargetInternal = me.none;
  }
}
interface Inner {
  none: THREE.WebGLRenderTarget;
  outputTargetInternal: THREE.WebGLRenderTarget;
  copyQuad: unknown;
}
