import * as THREE from 'three';
import { SOLID } from '../../../../core/physics';
import type { Run } from '../../../run';
import { TONES, type Glow } from '../../glow';
import { flat, V, wrap } from '../../noise';
import { LABEL, NOTE } from './words';
/** Somebody or something that looks: headlights, a guard, a lamp. `half` is half the width it sees. */
export interface Eye {
  at: () => THREE.Vector3 | null;
  yaw: () => number;
  half: number;
  far: number;
  /** height of the eye */ up?: number;
}
/** Seconds in their sight before the first bullet may hit. */
const WARNING = 0.7;
const a = V(),
  b = V(),
  c = V();
/** Everything that could see him tonight. When he is found they shoot in his direction until he is out of sight: hard enough to run, not enough to die at once. */
export class Eyes {
  list: Eye[] = [];
  ear = 0;
  hot = 0;
  found = 0;
  private t = 0;
  private best: Eye | null = null;
  private gone = 0;
  private shotT = 0;
  private left = 0;
  private rate = 0;
  private told = false;
  /** seconds he has stood in their sight since they found him */ private open = 0;
  private lines: { a: THREE.Vector3; b: THREE.Vector3; t: number }[] = [];
  busy = false;
  onFound: () => void = () => {};
  /** nobody sees him in the first seconds, so that a new try starts calmly */ private wait = 4;
  constructor(private m: Run) {}
  private sees(e: Eye) {
    const P = this.m.g.player,
      p = e.at();
    if (!p) return 0;
    const d = flat(p, P.position),
      low = P.crouching,
      far = e.far * (low ? 0.6 : 1);
    if (d > far || (d > (low ? 0.9 : 2) && Math.abs(wrap(Math.atan2(P.position.x - p.x, P.position.z - p.z) - e.yaw())) > e.half)) return 0;
    a.copy(p).setY(p.y + (e.up ?? 1.6));
    b.copy(P.position).setY(P.position.y + (low ? 0.7 : 1.3));
    c.subVectors(b, a);
    const l = c.length();
    c.divideScalar(l || 1);
    a.addScaledVector(c, 0.5);
    if (this.m.g.physics.raycast(a, c, Math.max(0.1, l - 0.9), SOLID)) return 0;
    const v = Math.hypot(P.velocity.x, P.velocity.z);
    return (1.5 - d / far) * (low ? (v < 0.3 ? 0.25 : 0.7) : v < 0.3 ? 0.9 : 1.5);
  }
  /** Something else has found him: the light on the bridge. */
  raise() {
    if (this.hot > 0 || this.busy || this.wait > 0) return;
    this.ear = 1;
    this.hot = 3.2;
    this.gone = this.open = 0;
    this.found++;
    this.m.g.audio.play('ui_fail', { vol: 0.3 });
    if (!this.told) {
      this.told = true;
      this.m.g.ui.toast(NOTE.seen[0], NOTE.seen[1]);
    }
    this.onFound();
  }
  update(dt: number) {
    const g = this.m.g,
      P = g.player;
    for (const l of this.lines) l.t -= dt;
    this.lines = this.lines.filter((l) => l.t > 0);
    this.wait -= dt;
    if (this.wait > 0 || this.busy || P.state === 'dead') {
      this.ear = 0;
      this.hot = 0;
      g.ui.meter(null);
      return;
    }
    if ((this.t -= dt) <= 0) {
      this.t = 0.12;
      this.rate = 0;
      let k = 0;
      for (const e of this.list) {
        const s = this.sees(e);
        if (s > k) {
          k = s;
          this.best = e;
        }
      }
      this.rate = k;
    }
    if (this.hot > 0) {
      if (this.rate > 0) {
        this.gone = 0;
        this.hot = 3.2;
        this.open += dt;
      } else {
        this.open = Math.max(0, this.open - dt);
        this.gone += dt;
        this.hot -= dt * 1.4;
      }
      this.fire(dt);
      if (this.hot <= 0) this.ear = 0.35;
      return;
    }
    this.ear = Math.max(0, Math.min(1, this.ear + (this.rate > 0 ? this.rate * (this.m.tries > 1 ? 0.6 : 1) : -0.45) * dt));
    if (this.ear >= 1) this.raise();
    g.ui.meter(this.ear > 0.06 ? LABEL.eyes : null, this.ear, 1);
  }
  private fire(dt: number) {
    const g = this.m.g,
      P = g.player,
      e = this.best ?? this.list[0];
    if ((this.shotT -= dt) > 0) return;
    if (this.left <= 0) {
      this.left = 3 + Math.floor(Math.random() * 3);
      this.shotT = 0.55 + Math.random() * 0.5;
      return;
    }
    this.left--;
    this.shotT = 0.105;
    const p = e?.at();
    if (!p) return;
    a.copy(p).setY(p.y + 1.45);
    const s = this.rate > 0 ? 0.5 : 1.3;
    b.copy(P.position).add(V((Math.random() - 0.5) * 2 * s, 0.4 + Math.random() * 1.3, (Math.random() - 0.5) * 2 * s));
    g.audio.play('gun_auto', { pos: a });
    this.lines.push({ a: a.clone(), b: b.clone(), t: 0.07 });
    /* the first burst goes past him and tells him to get away; whoever stays in the light is hit more and more often */ const kind = this.m.tries > 1,
      k = Math.max(0, Math.min(1, (this.open - WARNING) / 2));
    if (this.rate > 0 && Math.random() < (kind ? 0.5 : 0.8) * k) P.damage(kind ? 8 : 14, p);
    else g.audio.play('ricochet', { pos: b, vol: 0.6 });
  }
  draw(l: Glow) {
    for (const q of this.lines) {
      l.streak(q.a, q.b, 0.022, TONES.fire, q.t * 9);
      l.flash(q.a, 0.32, TONES.fire, 1.2, 5, q.t * 60);
    }
  }
}
