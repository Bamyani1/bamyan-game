import type { Hero } from '../../actors/player';
import type { KeyBone } from '../../actors/rig';
import { G, SOLID } from '../../core/physics';
import type { Game, V3 } from '../../core/types';
import type { Fires } from '../../world/fire';
import { flat, V, wrap } from './noise';
/** What a man can see of Arman, the same for everybody who looks for him: how much of his body stands free, how much light falls on it, how far away it is, and whether it moves. To crouch makes him smaller and slower to notice, never invisible. */
const BODY: [KeyBone, number][] = [
  ['Head', 0.28],
  ['Spine2', 0.24],
  ['Pelvis', 0.18],
  ['L_UpperArm', 0.09],
  ['R_UpperArm', 0.09],
  ['L_Calf', 0.06],
  ['R_Calf', 0.06],
];
/** The light of a night without a moon on somebody no lamp shines at, 0..1. */
export const DARK = 0.22;
/** Less of him than this is not seen for what it is: an elbow, the top of his hair. */
const LEAST = 0.12;
export interface Look {
  yaw: number;
  /** metres at which he makes out a man who stands in full light */ reach: number;
  /** half of what he looks at, radians */ wide: number;
  /** light on Arman, 0..1 */ lit: number;
}
export class Sight {
  /** how much of him stands free, 0..1 */ part = 0;
  /** the way to him: direction and metres */ to = 0;
  far = 99;
  private wait = 0;
  constructor(private g: Game) {}
  /** How much surer he gets in a second that it is him: 1 / the seconds he needs, or 0 if he doesn't see him. */
  rate(dt: number, eye: V3, { yaw, reach, wide, lit }: Look) {
    const P = this.g.player,
      low = P.crouching;
    this.to = Math.atan2(P.position.x - eye.x, P.position.z - eye.z);
    this.far = flat(P.position, eye);
    if ((this.wait -= dt) <= 0) {
      this.wait = 0.09;
      this.part = this.far < reach ? this.free(eye) : 0;
    }
    const { part, far } = this,
      side = Math.abs(wrap(this.to - yaw));
    /* beside him he is noticed also out of the corner of the eye */ if (P.state !== 'foot' || part < LEAST || side > (far < 3 ? 1.9 : wide)) return 0;
    const R = reach * (0.12 + 0.88 * Math.min(1, lit)) * (0.5 + 0.5 * part) * (low ? 0.85 : 1),
      u = far / R,
      v = Math.hypot(P.velocity.x, P.velocity.z);
    if (u > 1) return 0;
    return 1 / ((0.35 + 0.5 * u + 1.6 * u * u) * (side > 0.6 ? 1.6 : 1) * (v < 0.3 ? 1.15 : v > 3 ? 0.65 : 0.9) * (low ? 1.2 : 1));
  }
  private free(eye: V3) {
    const P = this.g.player as unknown as Hero;
    let n = 0;
    for (const [k, w] of BODY) {
      if (P.rig) P.rig.bone(k, b);
      else b.copy(P.position).setY(P.position.y + (P.crouching ? 0.7 : 1.2));
      d.subVectors(b, eye);
      const l = d.length();
      if (l < 0.5 || !this.g.physics.raycast(eye, d.divideScalar(l), l - 0.12, SOLID | G.PROP)) n += w;
    }
    return n;
  }
}
/** Light inside a cone, 0..1: full in its middle half, gone a little outside its edge. */
export function shone(p: V3, lens: V3, yaw: number, half: number, far: number) {
  const l = flat(p, lens),
    off = Math.abs(wrap(Math.atan2(p.x - lens.x, p.z - lens.z) - yaw)) / half;
  return l > far ? 0 : Math.max(0, Math.min(1, (1.25 - off) / 0.75)) * Math.min(1, (1 - l / far) * 3);
}
/** What the fires round him throw on him, 0..1. */
export function burns(p: V3, fires: Fires) {
  let k = 0;
  for (const f of fires.list) {
    const r = 6 + 3 * f.b.size,
      l = flat(p, f.at);
    if (l < r) k += f.k * f.glow * (1 - l / r) ** 1.5;
  }
  return Math.min(1, k);
}
const b = V(),
  d = V();
