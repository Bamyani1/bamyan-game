import { clamp, wrap, type Spec } from './specs';
/** Drifting: while the driver holds the key, the rear tyres let go, the car hangs its tail out as far as he steers, the front wheels look where it goes, and the gas keeps the speed. The tyres (tyres.ts) still make the forces; this only steers the turn of the body, as a skilled hand would. */
export class Drift {
  /** 0 to 1: how much of it is in force */ on = 0;
  /** the car spins round its own front wheels */ spot = false;
  private course = 0;
  private bend = 0;
  constructor(private S: Spec) {}
  /** One step before the tyres. */
  ready(dt: number, held: boolean, V: number, v: number, wheels: number, arm: number, gas: number, course: number, slip: number) {
    const D = this.S.drift;
    if (!D) return 0;
    this.spot = !!D.spot && held && gas > 0.5 && Math.abs(arm) > 0.45 && (this.spot ? V < 8 : V < 3.5);
    const go = held && wheels > 0.4 && v > -1 && (V > 6 || this.spot || (this.on > 0.5 && V > 4));
    this.on = clamp(this.on + (go ? dt / 0.14 : wheels > 0.4 && Math.abs(slip) > 0.1 && V > 4 ? -dt / 1.6 : -dt / 0.3), 0, 1);
    if (V > 2) this.bend += (clamp(wrap(course - this.course) / dt, -3, 3) - this.bend) * Math.min(1, dt * 12);
    else this.bend = 0;
    this.course = course;
    return this.on;
  }
  /** Turn of the front wheels: along the way the car goes, and a little more towards the hand. */
  wheel(want: number, slip: number, arm: number) {
    const most = this.S.steer * 1.12;
    return this.spot ? clamp(arm, -1, 1) * this.S.steer : want + (clamp(slip + arm * 0.2, -most, most) - want) * this.on;
  }
  /** How fast the body should turn, rad/s, left above zero. `held`: the key is still down; without it the tail comes back in. */
  turn(held: boolean, slip: number, arm: number, gas: number, V: number, loose: boolean) {
    const D = this.S.drift!;
    if (this.spot) return Math.sign(arm) * D.spot!;
    const most = (loose ? D.loose : D.tar) * (0.72 + 0.28 * clamp(gas, 0, 1)) * (1 - 0.45 * clamp((V - 28) / 30, 0, 1)) * clamp((V - 3) / 5, 0.4, 1),
      to = held ? -arm * most : 0;
    return clamp(this.bend + (slip - to) * (held ? 3.4 : 4.6), -2.6, 2.6);
  }
  /** What the way of the car should gain in this step, m/s2: along it and to its left. `along` and `aside` are what the tyres did. The foot settles at the pace of the bend, and a turned wheel bends the way. */
  carry(arm: number, gas: number, V: number, mu: number, along: number, aside: number, loose: boolean) {
    const D = this.S.drift!,
      k = this.on * (this.spot ? 0.6 : 1);
    if (gas < 0.05) return [0, 0];
    const pace = this.spot ? 1.6 : (loose ? 0.86 : 1) * D.pace * (1 + 1.2 * (1 - Math.min(1, Math.abs(arm)))),
      want = clamp((pace - V) * 0.9, -3.6, 4.5) * gas;
    return [(want - along) * k, this.spot ? 0 : (arm * mu * 9.81 * 0.86 - aside) * k * clamp(V / 8, 0, 1)];
  }
}
