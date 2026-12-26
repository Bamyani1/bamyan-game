import * as THREE from 'three';
import type { V3 } from '../../core/types';
import type { Rig } from '../../actors/rig';
/** f: finger direction, n: palm normal, both relative to the body (x left, y up, z forward). grip 0 open, 1 fist. */
export interface Hold {
  f?: V3;
  n?: V3;
  grip?: number;
  w?: number;
  quick?: number;
}
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const FW = V(0, 0, 1),
  DN = V(0, -1, 0),
  _p = new THREE.Vector3();
interface Slot {
  on: boolean;
  world: boolean;
  p: V3;
  f: V3 | null;
  n: V3 | null;
  grip: number;
  w: number;
  quick: number;
}
const slot = (): Slot => ({ on: false, world: false, p: V(0, 0, 0), f: null, n: null, grip: 0, w: 1, quick: 16 });
/** Smooth hand targets for one body. Ask every frame; a hand nobody asks for goes back to its clip. */
export class Hands {
  private s = [slot(), slot()];
  private wantBend = 0;
  private wantLow: number | null = null;
  private low = 0;
  look: number | null = null;
  private lean = 0;
  world(i: number, p: V3, o: Hold = {}) {
    this.set(i, p, true, o);
  }
  body(i: number, p: V3, o: Hold = {}) {
    this.set(i, p, false, o);
  }
  private set(i: number, p: V3, world: boolean, o: Hold) {
    const s = this.s[i];
    s.on = true;
    s.world = world;
    s.p.copy(p);
    s.f = o.f ?? null;
    s.n = o.n ?? null;
    s.grip = o.grip ?? 0.4;
    s.w = o.w ?? 1;
    s.quick = o.quick ?? 16;
  }
  /** Never leans after what is out of reach: for people who sit at ease. */ upright = false;
  bend(v: number) {
    this.wantBend = v;
  }
  crouch(v: number) {
    this.wantLow = v;
  }
  /** One foot forward, knees bent: for heavy work. */ stance(v: number) {
    this.wantStep = v;
  }
  private wantStep = 0;
  apply(r: Rig, dt: number) {
    const e = (k: number) => 1 - Math.exp(-k * dt);
    // Lean in until the hands really get there.
    let far = 0,
      on = false;
    for (let i = 0; i < 2; i++)
      if (this.s[i].on) {
        on = true;
        if (r.palms[i].w > 0.6) far = Math.max(far, r.palms[i].miss);
      }
    if (!on) this.lean *= 1 - e(4);
    else if (far > 0.012 && !this.upright) this.lean = Math.min(0.95 - Math.min(0.95, this.wantBend), this.lean + dt * Math.min(2.4, far * 14));
    else this.lean = Math.max(0, this.lean - dt * 0.12);
    r.bend += (this.wantBend + this.lean - r.bend) * e(9);
    this.wantBend = 0;
    r.step += (this.wantStep - r.step) * e(6);
    this.wantStep = 0;
    if (this.wantLow !== null || this.low > 0.01) {
      this.low += ((this.wantLow ?? 0) - this.low) * e(7);
      r.crouch = Math.max(r.crouch, this.low);
    }
    this.wantLow = null;
    if (this.look !== null) {
      r.lookYaw = 0;
      r.lookPitch = this.look;
      this.look = null;
    }
    for (let i = 0; i < 2; i++) {
      const s = this.s[i],
        o = r.palms[i];
      if (s.on) {
        _p.copy(s.p);
        if (s.world) r.root.worldToLocal(_p);
        const x = i ? Math.max(-0.62, Math.min(_p.x, 0.34)) : Math.min(0.62, Math.max(_p.x, -0.34));
        /* still turning: the hand waits on its own side */ o.held = Math.abs(_p.x - x);
        _p.x = x;
        if (o.w < 0.02) r.palm(i, o.p);
        o.p.lerp(_p, e(s.quick));
        o.f.lerp(s.f ?? FW, e(12)).normalize();
        o.n.lerp(s.n ?? DN, e(12)).normalize();
        o.dir += ((s.f || s.n ? 1 : 0) - o.dir) * e(9);
        o.grip += (s.grip - o.grip) * e(12);
        o.w = Math.min(s.w, o.w + dt * 4.5);
      } else o.w = Math.max(0, o.w - dt * 4);
      s.on = false;
    }
  }
}
/** World position of a palm after the pose is built. */
export const palmAt = (r: Rig, i: number, out: V3) => r.root.localToWorld(r.palm(i, out));
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const ease = (x: number) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
/** Position along a list of points, u 0..1. */
export function along(pts: V3[], u: number, out: V3) {
  const k = clamp(u) * (pts.length - 1),
    i = Math.min(pts.length - 2, Math.floor(k));
  return out.lerpVectors(pts[i], pts[i + 1], ease(k - i));
}
