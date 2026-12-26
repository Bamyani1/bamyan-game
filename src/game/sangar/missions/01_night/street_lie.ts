import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import type { Store } from '../../../../actors/steps';
/** The recordings of crawling know no rest: at a standstill they jump from one piece to the next. So he lies on one moment of them, held still. */
const NAME = 'lies_on_belly',
  /** the moment: both legs straight behind him, the forearms before his chest */ AT = 26749;
/** The recorded men lie a little too low for his clothes, metres. */
export const LIFT = 0.05;
export function lie(r: Rig, s: Store, fade: number) {
  const L = r.lib;
  if (!L.clips.has(NAME)) {
    const B = L.names.length,
      /* fingers and what else the recording lacks */ q = new Float32Array(B * 8),
      p = new Float32Array(6),
      rest = L.get('sit_ground').q;
    for (const f of [0, 1]) {
      q.set(rest.subarray(0, B * 4), f * B * 4);
      s.bones.forEach((n, b) => {
        const to = L.idx.get(n) ?? -1;
        if (to < 0) return;
        const e = (AT * s.bones.length + b) * 4,
          v = [0, 1, 2, 3].map((k) => s.q[e + k]),
          l = Math.hypot(...v);
        for (let k = 0; k < 4; k++) q[(f * B + to) * 4 + k] = v[k] / l;
      });
      for (let k = 0; k < 3; k++) p[f * 3 + k] = s.h[AT * 3 + k] / 16384 + (k === 1 ? LIFT : 0);
    }
    L.clips.set(NAME, { name: NAME, dur: 1 / 30, n: 2, loop: true, q, p, speed: 0, cycles: 1, phase: 0 });
  }
  void r.play(NAME, { loop: true, fade });
}
/** What still moves: he breathes short and hard, lifts his head to whoever is near, and stretches a hand out when he calls. */
export class Lying {
  private t = 0;
  private up = 0;
  private yaw = 0;
  private hand = 0;
  /** `calls`: he wants something of the one at `to`. */
  step(h: Person, r: Rig, dt: number, to: { x: number; z: number }, calls: boolean) {
    this.t += dt;
    const p = h.position,
      a = Math.atan2(to.x - p.x, to.z - p.z) - h.yaw,
      side = Math.max(-0.75, Math.min(0.75, Math.atan2(Math.sin(a), Math.cos(a)))),
      near = Math.hypot(to.x - p.x, to.z - p.z) < 14,
      e = (k: number) => 1 - Math.exp(-k * dt);
    this.up += ((calls ? 1 : near ? 0.55 : 0) - this.up) * e(2.2);
    this.yaw += (side * (0.35 + 0.65 * this.up) - this.yaw) * e(1.8);
    this.hand += ((calls ? 1 : 0) - this.hand) * e(2.5);
    r.lookYaw = this.yaw;
    r.lookPitch = -0.45 * this.up;
    r.bend = 0.012 * Math.sin(this.t * 2.7);
    const q = r.palms[1];
    q.p.set(-0.3, 0.06 + 0.16 * this.hand, 0.8);
    q.f.set(-0.1, 0.25, 1).normalize();
    q.n.set(0.5, -0.6, 0.2).normalize();
    q.dir = 0.8;
    q.grip = 0.15;
    q.w = this.hand * 0.9;
  }
}
