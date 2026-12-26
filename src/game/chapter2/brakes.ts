import * as THREE from "three";
import type { Vehicle } from "../../core/types";
import { puffTex } from "../life/things";
import type { Run } from "../run";
/** A loaded truck on a long hill: gears worked by hand, drums that get hot and stop braking, an engine that holds the wheels back. */
export const GEAR = ["First", "Second", "Third", "Fourth", "Fifth"];
/** Speed each gear tops out at, and how hard the engine holds there, m/s and m/s2. */
const TOP = [3.2, 5.6, 8.6, 12.5, 18],
  HOLD = [2.8, 1.55, 0.8, 0.38, 0.15];
/** What the full pedal does with cold drums, as a part of what an empty truck could do. */
const PULL = 0.5,
  FULL = 0.55,
  HAND = 0.2;
type Box = {
  gear: number;
  tops: number[];
  fade: number;
  hand: number;
  pull: number;
  push: number;
  grip: number;
};
export type Truck = Vehicle & {
  box: Box | null;
  ctl: { gas: number; brake: number; steer: number; hand: boolean };
  fwd: THREE.Vector3;
  up: THREE.Vector3;
  onGround: number;
  yawRate: number;
  wheelsLocal: { x: number; z: number; r: number; front: boolean }[];
  x: {
    fx: {
      puff(
        k: string,
        x: number,
        y: number,
        z: number,
        vx: number,
        vy: number,
        vz: number,
        size?: number,
        a?: number,
        light?: number,
        floor?: number,
      ): void;
    };
  };
  place(x: number, z: number, yaw: number, y?: number): void;
};
const _v = new THREE.Vector3(),
  step = (a: number, b: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
export class Hill {
  /** 0 cold, 0.55 they begin to fade, 1 nothing left */ heat = 0.06;
  /** the pedal still does something */ pedal = true;
  /** soft ground, 0..1 */ sand = 0;
  /** called when a gear cannot take the speed any more */ jumped: (
    gear: number,
  ) => void = () => {};
  private box: Box;
  private smoke = 0;
  private glow: THREE.Sprite[] = [];
  private over = 0;
  private quiet = 0;
  constructor(
    private m: Run,
    public v: Truck,
    gear = 2,
  ) {
    this.box = v.box = {
      gear,
      tops: TOP,
      fade: FULL,
      hand: HAND,
      pull: PULL,
      push: 0,
      grip: 1,
    };
    for (const h of v.wheelsLocal) {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: puffTex(),
          color: 0xff4a12,
          transparent: true,
          depthWrite: false,
          opacity: 0,
          blending: THREE.AdditiveBlending,
        }),
      );
      s.position.set(h.x * 1.12, h.r, h.z);
      s.scale.setScalar(h.r * 1.7);
      s.visible = false;
      v.root.add(s);
      this.glow.push(s);
    }
    m.after(() => this.end());
  }
  get gear() {
    return this.box.gear;
  }
  get name() {
    return GEAR[this.box.gear - 1];
  }
  /** What is left of the brakes, 0..1. */ get left() {
    return this.pedal ? 1 - 0.94 * step(0.55, 1, this.heat) : 0;
  }
  set ice(on: boolean) {
    this.box.grip = on ? 0.42 : 1;
  }
  /** One gear up or down. Down only works when the wheels are slow enough for it. */
  shift(d: 1 | -1): "ok" | "end" | "fast" {
    const b = this.box,
      n = b.gear + d,
      a = this.m.g.audio,
      pos = this.v.position;
    if (n < 1 || n > TOP.length) return "end";
    if (d < 0 && Math.abs(this.v.speed) > TOP[n - 1] * 1.15) {
      a.play("crash_light", { pos, vol: 0.35, rate: 1.9 });
      return "fast";
    }
    b.gear = n;
    this.over = 0;
    a.play("van_close", { pos, vol: 0.4, rate: 1.5 + n * 0.08 });
    return "ok";
  }
  tick(dt: number) {
    const v = this.v,
      V = Math.abs(v.speed),
      b = this.box,
      C = v.ctl,
      left = this.left,
      hot = 1 - 0.94 * step(0.55, 1, this.heat);
    b.fade = FULL * left;
    b.hand = HAND * hot;
    /* all the speed that the brakes take away turns into heat; the wind takes it out again */ const work =
      7.2 * ((this.pedal ? C.brake * b.fade : 0) + (C.hand ? b.hand : 0)) * V;
    this.heat = Math.max(
      0.03,
      Math.min(
        1.12,
        this.heat + (work * 0.0062 - (0.01 + 0.0033 * V) * this.heat) * dt,
      ),
    );
    const top = TOP[b.gear - 1],
      q = V / top,
      hold =
        C.gas > 0.05 || V < 0.3
          ? 0
          : HOLD[b.gear - 1] * Math.min(1.5, q ** 1.4);
    /* with his nose at a wall he must get out backwards, uphill and with the load */ const back =
      C.gas < -0.05 && v.speed < 0.6;
    b.pull = back ? 1.3 : PULL;
    b.push =
      (!back && v.fwd.y < -0.02
        ? 0.35 - 4.5 * Math.max(-0.2, v.fwd.y)
        : 0) /* seven tons want to go down */ -
      Math.sign(v.speed) * (hold + this.sand * 2.4 * Math.min(1, V));
    this.over = q > 1.32 ? this.over + dt : 0;
    if (this.over > 0.45 && b.gear < TOP.length) {
      this.over = 0;
      b.gear++;
      this.m.g.audio.play("crash_light", {
        pos: v.position,
        vol: 0.6,
        rate: 1.4,
      });
      this.m.g.player.camera.shake(0.4, 0.3);
      this.jumped(b.gear - 1);
    }
    this.look(dt, V);
  }
  private look(dt: number, V: number) {
    const v = this.v,
      h = this.heat;
    this.smoke += dt * (h < 0.42 ? 0 : (h - 0.36) * 26);
    while (this.smoke > 1) {
      this.smoke--;
      const w = v.wheelsLocal[Math.floor(Math.random() * v.wheelsLocal.length)];
      v.root.localToWorld(_v.set(w.x * 1.1, w.r, w.z));
      v.x.fx.puff(
        "exhaust",
        _v.x,
        _v.y,
        _v.z,
        v.fwd.x * V * 0.35 + (Math.random() - 0.5),
        0.5 + Math.random() * 0.6,
        v.fwd.z * V * 0.35 + (Math.random() - 0.5),
        0.35,
        0.35 + h * 0.4,
        1,
        _v.y - 0.6,
      );
    }
    this.quiet -= dt;
    if (h > 0.6 && this.quiet < 0 && (v.ctl.brake > 0.1 || v.ctl.hand)) {
      this.quiet = 1.6;
      this.m.g.audio.play("sizzle", {
        pos: v.position,
        vol: 0.35 * h,
        rate: 0.8,
      });
    }
    for (const s of this.glow) {
      s.visible = h > 0.7;
      s.material.opacity = Math.min(0.8, (h - 0.7) * 2);
    }
  }
  end() {
    if (this.v.box === this.box) this.v.box = null;
    for (const s of this.glow) {
      s.removeFromParent();
      s.material.dispose();
    }
    this.glow.length = 0;
  }
}
