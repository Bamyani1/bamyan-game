import type * as THREE from 'three';
import { DepthOfFieldEffect, EffectPass } from 'postprocessing';
import type { EffectComposer } from 'postprocessing';
import { Near } from './near';
/** Depth of field for photo mode and talks. Built while the game loads, because making its shaders stops the picture; costs nothing while off. */
export class Focus {
  private fx: DepthOfFieldEffect | null = null;
  private pass: EffectPass | null = null;
  private k = 0;
  private d = 6;
  /** wanted: 0 off, 1 full */ want = 0;
  /** metres to what should be sharp */ dist = 6;
  /** a new shot: sharp at once */ cut = false;
  /** 0..1 he looks through the sights: what is a hand away from his eye goes soft */ near = 0;
  private soft: Near | null = null;
  private first = false;
  constructor(
    private c: EffectComposer,
    private cam: THREE.Camera,
    private at: number,
  ) {}
  /** On for the next picture, far too weak to see. */
  make() {
    this.k = Math.max(this.k, 0.04);
    this.first = true;
  }
  private close() {
    const n = Math.max(this.near, this.first ? 0.02 : 0);
    this.first = false;
    if (n && !this.soft) {
      this.soft = new Near(this.cam as THREE.PerspectiveCamera);
      this.c.addPass(this.soft, this.at);
    }
    if (this.soft) {
      this.soft.enabled = n > 0;
      this.soft.power = n;
    }
  }
  update(dt: number) {
    this.close();
    this.k += (this.want - this.k) * Math.min(1, dt * 4);
    const on = this.k > 0.03;
    if (!on) {
      if (this.pass) this.pass.enabled = false;
      return;
    }
    if (!this.pass) {
      this.fx = new DepthOfFieldEffect(this.cam as THREE.PerspectiveCamera, { focusDistance: 6, focusRange: 8, bokehScale: 2, resolutionScale: 0.5 });
      this.pass = new EffectPass(this.cam as THREE.PerspectiveCamera, this.fx);
      this.c.addPass(this.pass, this.at);
      const b = this.c.inputBuffer;
      this.pass.setSize(b.width, b.height); /* the canvas has more pixels than the world is drawn with */
    }
    this.pass.enabled = true;
    this.d += (this.dist - this.d) * (this.cut ? 1 : Math.min(1, dt * 5));
    this.cut = false;
    const m = this.fx!.cocMaterial;
    m.focusDistance = this.d;
    m.focusRange = 1.2 + this.d * 1.6;
    this.fx!.bokehScale = 2.6 * this.k * Math.max(0, 1 - this.d / 45);
  }
}
