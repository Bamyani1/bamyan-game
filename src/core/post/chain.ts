import * as THREE from 'three';
import type { Pass } from 'postprocessing';
type Target = THREE.WebGLRenderTarget;
/** The steps from the drawn world to the screen. Like the EffectComposer of postprocessing, with less to carry about:
 *  the depth is read where it was drawn and not copied first, only the world's own picture has one, and once the light is brought down to what a screen can show, a pixel takes half the room. */
export class Chain {
  passes: Pass[] = [];
  /** the world is drawn here */ readonly inputBuffer: Target;
  private wide: Target[];
  private thin: Target[];
  /** the first step whose picture is fit for a screen */ shown: Pass | null = null;
  constructor(
    private r: THREE.WebGLRenderer,
    samples = 0,
  ) {
    r.autoClear = false;
    const make = (type: THREE.TextureDataType, name: string, depthTexture: THREE.DepthTexture | null = null) => {
      const t = new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: !!depthTexture, depthTexture });
      t.texture.name = name;
      if (type === THREE.UnsignedByteType) t.texture.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    this.inputBuffer = make(THREE.HalfFloatType, 'world', new THREE.DepthTexture(1, 1, THREE.FloatType));
    this.inputBuffer.samples = samples;
    this.wide = [make(THREE.HalfFloatType, 'light 1'), make(THREE.HalfFloatType, 'light 2')];
    this.thin = [make(THREE.UnsignedByteType, 'screen 1'), make(THREE.UnsignedByteType, 'screen 2')];
  }
  addPass(p: Pass, at = this.passes.length) {
    const b = this.inputBuffer;
    (p as unknown as { renderer: THREE.WebGLRenderer }).renderer = this.r;
    p.setSize(b.width, b.height);
    p.initialize(this.r, false, THREE.HalfFloatType);
    this.passes.splice(at, 0, p);
    this.passes.forEach((q, i) => (q.renderToScreen = i === this.passes.length - 1));
    p.setDepthTexture(b.depthTexture!);
  }
  setSize(w: number, h: number) {
    for (const t of [this.inputBuffer, ...this.wide, ...this.thin]) t.setSize(w, h);
    /* three.js makes the depth anew for whoever asks first, in the size written here: with the old one the world stays black */ Object.assign(this.inputBuffer.depthTexture!.image, { width: w, height: h });
    for (const p of this.passes) p.setSize(w, h);
  }
  /** Every step after the world fills its whole picture: without this the chip would first fetch what was in it before. */
  private fresh(t: THREE.WebGLRenderTarget | null, ...o: [number?, number?]) {
    this.set.call(this.r, t, ...o);
    if (t !== this.last) this.r.clear(true, false, false);
    this.last = t;
  }
  private last: Target | null = null;
  private set!: THREE.WebGLRenderer['setRenderTarget'];
  render(dt: number) {
    const r = this.r,
      [world, ...steps] = this.passes;
    let from = this.inputBuffer,
      thin = false;
    world.render(r, from, this.wide[0], dt, false);
    this.last = from;
    this.set = r.setRenderTarget;
    r.setRenderTarget = this.fresh.bind(this) as typeof r.setRenderTarget;
    try {
      for (const p of steps) {
        if (!p.enabled) continue;
        thin ||= p === this.shown;
        const [a, b] = thin ? this.thin : this.wide,
          to = from === a ? b : a;
        p.render(r, from, to, dt, false);
        if (p.needsSwap) from = to;
      }
    } finally {
      r.setRenderTarget = this.set;
    }
  }
  dispose() {
    for (const p of this.passes) p.dispose();
    for (const t of [this.inputBuffer, ...this.wide, ...this.thin]) t.dispose();
    this.inputBuffer.depthTexture?.dispose();
  }
}
