import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import type { V3 } from '../../../../core/types';
import { lamp } from '../../../kit';
import { TONES } from '../../glow';
import type { Night } from '../../night';
import { flat, V, wrap } from '../../noise';
/** What Sohrab's arm says, on the street and from the roof. */
export type Sign = 'down' | 'wait' | 'go' | null;
/** Seconds one wave of the arm takes. */
const BEAT = { down: 1.1, wait: 2.4, go: 1.3 };
const ease = (k: number) => k * k * (3 - 2 * k);
/** Where his hand is, for the right arm: to his right, up from the shoulder, ahead. `u`: how far the wave has come. */
const HAND = {
  down: (u: number, p: V3) => p.set(0.62, 0.12 - 0.42 * ease(Math.min(1, u * 1.6)), 0.12),
  wait: (u: number, p: V3) => p.set(0.24 + 0.03 * Math.sin(u * 6.28), 0.62, 0.1),
  go: (u: number, p: V3) => p.set(0.2 + 0.46 * ease(Math.min(1, u * 1.7)), 0.56 - 0.5 * ease(Math.min(1, u * 1.7)), 0.14),
};
const PALM = { down: [0, -1, 0], wait: [0, 0, 1], go: [0, 0, 1] } as const;
/** Lifts one whole arm. `up`: height of his shoulder. */
export class Arm {
  sign: Sign = null;
  private was: Sign = null;
  private k = 0;
  private t = 0;
  private p = V();
  constructor(public up = 1.38) {}
  /** `side`: 1 his left arm, -1 his right one. */
  draw(r: Rig, dt: number, side = -1) {
    if (this.sign && this.sign !== this.was) {
      this.was = this.sign;
      this.t = 0;
    }
    this.t += dt;
    this.k += ((this.sign ? 1 : 0) - this.k) * (1 - Math.exp(-7 * dt));
    const s = this.was;
    if (!s || this.k < 0.02) return;
    const h = r.palms[side > 0 ? 0 : 1],
      [x, y, z] = PALM[s];
    HAND[s]((this.t % BEAT[s]) / BEAT[s], this.p);
    h.p.set(side * (this.p.x + 0.16), this.up + this.p.y, this.p.z);
    h.f.set(side * this.p.x, this.p.y, this.p.z).normalize();
    h.n.set(x, y, z);
    h.dir = 1;
    h.grip = 0.05;
    h.w = this.k;
  }
}
/** Kneeling at the edge of the roof with a lantern behind him, he shows down to the street what the light and the guard are doing. */
export function signs(n: Night, q: Person) {
  const { m } = n,
    { g } = m,
    P = g.player.position,
    arm = new Arm(0.98),
    o = lamp(true),
    at = V();
  let dt = 0.016,
    held = 0;
  g.scene.add(o);
  g.engine.adopt(o);
  m.after(() => o.removeFromParent());
  const says = (): Sign => {
    const d = n.dark,
      l = n.lights.list[0];
    if (n.fight || P.x > 122 || P.x < 58) return null;
    if (n.squad.angry || (d.i === 0 && l && !l.cut && (l.inside || (l.soon !== null && l.soon < 1.4)))) return 'down';
    if (d.i > 1) return null;
    return d.open ? 'go' : 'wait';
  };
  m.each((t) => {
    dt = t;
    const s = says();
    /* a sign stands long enough to be read */ if ((held -= t) < 0 && s !== arm.sign) {
      arm.sign = s;
      held = s === 'down' ? 1.1 : 0.7;
    }
    if (q.gone) return;
    /* he turns to Arman, as long as he has to tell him something */ const w = s ? Math.atan2(P.x - q.position.x, P.z - q.position.z) : Math.atan2(1, -0.2);
    q.yaw += wrap(w - q.yaw) * Math.min(1, t * 3);
    at.set(q.position.x - Math.sin(q.yaw) * 1.1, q.position.y, q.position.z - Math.cos(q.yaw) * 1.1);
    o.position.copy(at);
    at.y += 0.45;
  }, true);
  q.act = (r) => {
    r.kneel = 1;
    /* the arm on the side of the post */ arm.draw(r, dt, Math.cos(q.yaw) > 0 ? 1 : -1);
  };
  n.more.push((l) => {
    if (q.gone || n.fight || flat(P, q.position) > 90) return;
    l.lamp(at, 2.1, TONES.lamp, 0.75);
  });
}
