import * as THREE from "three";

import type { Pair } from "../core/read";
import type { Car } from "./car";
import { Move } from "./moves";
import { clamp } from "./specs";
import { Winch } from "./winch";
/** A way of driving that Q brings: how high the body stands, how the tyres hold on tar, loose ground and snow, how fast it may go. */
export interface Mode {
  name: string;
  about: string;
  /** m above its usual height */ up: number;
  firm?: number;
  loose?: number;
  snow?: number;
  /** m/s, with longer gears */ top?: number;
  /** share of the usual push at high speed */ pull?: number;
  /** the tail hangs out by the gas and the wheel alone, without the key */ drift?: boolean;
}
/** What one of the cars of the typed words can do beside driving. */
export interface Skills {
  modes?: Mode[];
  /** W and S together at a stand: held back for a leap, or the rear tyres burn */ start?:
    "leap" | "burn";
  wing?: boolean;
  flaps?: boolean;
  /** where the rope of the winch leaves the car */ winch?: [
    number,
    number,
    number,
  ];
  /** a row of lamps on the roof, on L */ lamps?: boolean;
}
/** Where the row of roof lamps of the Patrol sits: half its width, height, forward. */ export const ROOF =
  [0.42, 2.06, 0.5] as const;
const v = new THREE.Vector3(),
  LEAP = 1.1;
const go = (x: number, to: number, step: number) =>
  x + clamp(to - x, -step, step);
export class Special {
  mode = 0;
  /** height of the body over its usual one, m */ up = 0;
  /** 0 to 1: held back with both feet down */ charge = 0;
  /** seconds of the leap that are left */ leap = 0;
  /** 0 to 1: the rear tyres turn on the spot */ burn = 0;
  lamps = false;
  winch: Winch | null = null;
  private wing = 0;
  private brakeT = 0;
  private stepT = 0;
  constructor(
    private c: Car,
    private k: Skills,
  ) {
    if (k.winch) this.winch = new Winch(c, k.winch);
  }
  get now(): Mode | undefined {
    return this.k.modes?.[this.mode];
  }
  /** What the driver may press, for the first time he sits in it. */
  get keys(): Pair {
    const k = this.k,
      l = ["{Shift} drift"];
    if (k.modes)
      l.push(
        "{Q} " +
          (k.modes.length > 2
            ? "road, sand, snow"
            : k.modes[1].name.toLowerCase() +
              (k.modes[1].drift ? " mode" : "")),
      );
    if (k.winch) l.push("{Q} winch");
    if (k.lamps) l.push("{L} roof lamps");
    if (k.start)
      l.push(
        k.start === "leap"
          ? "{W}{S} together, then let go of {S}: launch"
          : "{W}{S} together: burn the tyres",
      );
    return [l.join("   ")];
  }
  /** Something in it still moves or pulls: the car must not fall asleep. */
  get busy() {
    return (
      this.both ||
      this.charge > 0 ||
      this.burn > 0 ||
      Math.abs(this.up - (this.now?.up ?? 0)) > 1e-3 ||
      !!this.winch?.busy
    );
  }
  /** Q. Answers what to say about it. */
  press(): [Pair, Pair] | null {
    const m = this.k.modes;
    if (!m) return null;
    this.mode = (this.mode + 1) % m.length;
    this.c.wake();
    return [[m[this.mode].name], [m[this.mode].about]];
  }
  /** Both feet down, as the keys say. */ both = false;
  get tops() {
    const t = this.now?.top;
    return t ? this.c.spec.gears.map((q) => (q * t) / this.c.spec.top) : null;
  }
  get top() {
    return this.now?.top ?? this.c.spec.top;
  }
  /** Share of the usual pull and hold. */
  get pull() {
    return (
      (this.leap > 0 ? 1.45 : 1) *
      (1 + ((this.now?.pull ?? 1) - 1) * clamp((this.c.speed - 45) / 30, 0, 1))
    );
  }
  hold(firm: boolean, snow: number) {
    const m = this.now,
      on = firm ? (m?.firm ?? 1) : (m?.loose ?? 1);
    return (
      (on + ((m?.snow ?? 1) - on) * clamp(snow * 2, 0, 1)) *
      (this.leap > 0 ? 1.12 : 1)
    );
  }
  get drifting() {
    const c = this.c;
    return (
      !!this.now?.drift &&
      c.speed > 7 &&
      c.ctl.gas > 0.4 &&
      (Math.abs(c.arm) > 0.3 || Math.abs(c.slip) > 0.16)
    );
  }
  /** One step of the physics, before the tyres. */
  step(dt: number) {
    const c = this.c,
      B = c.body,
      V = Math.abs(c.speed),
      stand = this.both && V < 1.5 && c.onGround > 0.5;
    this.up = go(this.up, c.driver ? (this.now?.up ?? 0) : 0, dt * 0.09);
    const start = this.k.start;
    if (start === "leap") {
      if (stand) {
        this.charge = Math.min(1, this.charge + dt / LEAP);
        /* it crouches on its rear springs and shakes */ B.applyTorqueImpulse(
          v
            .copy(c.left)
            .multiplyScalar(
              -c.spec.mass *
                c.spec.comY *
                dt *
                (5 * this.charge + 9 * this.charge * (Math.random() - 0.5)),
            ),
          true,
        );
      } else {
        if (this.charge > 0.3 && c.ctl.gas > 0.5) this.leap = 2.4 * this.charge;
        this.charge = 0;
      }
      this.leap =
        c.ctl.gas > 0.5 && !c.ctl.hand ? Math.max(0, this.leap - dt) : 0;
    } else if (start === "burn") {
      const on = stand || (this.burn > 0.3 && c.ctl.gas > 0.5 && V < 7);
      this.burn = go(this.burn, on ? 1 : 0, dt * (on ? 3 : 2.2));
    }
    if (this.winch) this.winch.step(dt);
    if (this.k.wing) {
      const slow = (c.ctl.brake > 0.3 || c.ctl.hand) && V > 14;
      this.brakeT = slow ? 0.9 : this.brakeT - dt;
      if (this.now?.top) this.wing = 0;
      else if (V > 22) this.wing = 1;
      else if (V < 11 && this.brakeT <= 0) this.wing = 0;
      if (stand || this.brakeT > 0) this.wing = 1;
    }
  }
  /** One picture. */
  frame(dt: number) {
    const c = this.c,
      T = c.vis.turn,
      L = c.vis.lift;
    if (this.k.wing) {
      const w = c.driver ? this.wing : 0;
      L[Move.Wing] = go(L[Move.Wing], w, dt * (this.brakeT > 0 ? 6 : 1.3));
      T[Move.Wing] = go(
        T[Move.Wing],
        this.brakeT > 0 ? 1 : 0,
        dt * (this.brakeT > 0 ? 7 : 2),
      );
    }
    if (this.k.flaps) {
      const V = Math.abs(c.speed),
        b = c.driver && V > 8 && (c.ctl.brake > 0.3 || c.ctl.hand) ? 1 : 0,
        s = c.driver ? c.arm * clamp((V - 6) / 10, 0, 1) : 0,
        base = c.driver
          ? 0.22 * clamp((V - 15) / 15, 0, 1) + (this.burn > 0.3 ? 0.5 : 0)
          : 0;
      if (b) this.stepT = 0.5;
      this.stepT -= dt;
      for (const [k, side] of [
        [Move.FlapL, 1],
        [Move.FlapR, -1],
      ])
        T[k] = go(
          T[k],
          this.stepT > 0 ? 1 : clamp(base + s * side, 0, 1),
          dt * 6,
        );
    }
    T[Move.Lamps] = this.lamps && !c.dead ? 1 : 0;
    this.winch?.frame();
  }
  /** The driver has left it. */
  left() {
    this.both = false;
    this.charge = this.leap = this.burn = 0;
    this.winch?.free();
  }
}
/** Counts a drift: the wider the tail hangs and the faster it goes, the more, and longer slides count double, three times and so on. */
export class Points {
  sum = 0;
  long = 0;
  best = 0;
  private calm = 0;
  private bang = -9;
  /** Gives the points to show, or null. `over`: the slide has just ended, and this is what it brought. */
  update(
    dt: number,
    c: Car | null,
    time: number,
  ): { n: number; times: number; over: boolean; lost: boolean } | null {
    const D = c?.drift.on ?? 0,
      a = Math.abs(c?.slip ?? 0),
      V = Math.abs(c?.speed ?? 0),
      on =
        !!c && !c.drift.spot && D > 0.4 && a > 0.2 && V > 6 && c.onGround > 0.4;
    if (c && c.lastHit > this.bang) {
      const lost = this.sum > 0 && time - c.lastHit < 0.3;
      this.bang = c.lastHit;
      if (lost) return this.end(true);
    }
    if (on) {
      this.calm = 0;
      this.long += dt;
      this.sum += dt * V * a * 14 * this.times;
    } else if (this.sum && (!c || (this.calm += dt) > 0.9)) return this.end(!c);
    return this.sum > 40
      ? { n: this.sum, times: this.times, over: false, lost: false }
      : null;
  }
  get times() {
    return Math.min(5, 1 + Math.floor(this.long / 2.5));
  }
  private end(lost: boolean) {
    const n = this.sum,
      times = this.times;
    this.sum = this.long = this.calm = 0;
    if (!lost) this.best = Math.max(this.best, n);
    return n > 40 ? { n, times, over: true, lost } : null;
  }
}
