import * as THREE from 'three';
import { PACE, VIEW, link } from '../combat/view/link';
import { next } from '../core/next';
import { Dip, clamp, damp, mix, soft, spring, wrap } from './view_math';

/** What the hero tells the view of the new version, each picture before anything is posed. */
export interface Body {
  /** feet, as drawn */ pos: THREE.Vector3;
  /** m/s over the ground */ v: THREE.Vector3;
  speed: number;
  sprint: boolean;
  /** 0..1 crouched; 0..1 down on one knee */ low: number;
  bow: number;
  /** 0..1 sliding on his hip */ slide: number;
  /** 0..1 thrown or dead on the ground */ lies: number;
  ground: boolean;
  /** seconds without ground */ air: number;
  /** height of the ground under him */ floor: number;
  /** 0..1 through a climb, -1: none */ climb: number;
  /** something carries him: a boat, the bed of a truck */ aboard: boolean;
  /** knocked down, dead: nobody looks out of these eyes */ gone: boolean;
}
export const body = (): Body => ({
  pos: new THREE.Vector3(),
  v: new THREE.Vector3(),
  speed: 0,
  sprint: false,
  low: 0,
  bow: 0,
  slide: 0,
  lies: 0,
  ground: true,
  air: 0,
  floor: 0,
  climb: -1,
  aboard: false,
  gone: false,
});
const _v = new THREE.Vector3(),
  DEG = Math.PI / 180,
  /** eyes above the ground: standing, crouched, on one knee */ TALL = 1.62,
  CROUCHED = 1.22,
  KNELT = 0.9,
  SLID = 0.68,
  /** seconds in which stairs and kerbs are smoothed */ STAIR = 0.13;
/** Speed, metres up and down, metres to the sides: from one end to the other. */
const STEPS = [
  [0, 0, 0],
  [PACE.walk, 0.012, 0.005],
  [PACE.run, 0.022, 0.008],
  [PACE.sprint, 0.035, 0.015],
];
const swing = (v: number, i: 1 | 2) => {
  for (let n = 1; n < STEPS.length; n++) {
    const a = STEPS[n - 1],
      b = STEPS[n];
    if (v <= b[0]) return mix(a[i], b[i], (v - a[0]) / (b[0] - a[0]));
  }
  return STEPS[STEPS.length - 1][i];
};
/** steps a second at this speed, until his own are counted */ const beat = (v: number) => (v > 2.4 ? 2.45 + 0.15 * v : 1.25 + 0.5 * v);

/** Where his eyes are: a calm height above the ground he stands on, with his steps and landings on top. The bones play no part, so nothing sinks when he sets off. */
export class Eyes {
  /** in the world, without leaning out from behind a wall */ readonly eye = new THREE.Vector3();
  /** radians */ roll = 0;
  nod = 0;
  /** 0 behind him, 1 in his eyes; and in the picture before */ k = 0;
  was = 0;
  readonly dip = new Dip();
  private t = 0;
  private wish = false;
  private keep = 0;
  private h = TALL;
  private hv = { v: 0 };
  private y = 0;
  private off = 0;
  private offV = { v: 0 };
  private climb = 0;
  /** what is left of a hard change of his way, at the start and the end of a climb: metres and m/s to each side */ private rest = [0, 1, 2].map(() => ({
    x: 0,
    v: 0,
  }));
  private seen = new THREE.Vector3();
  private going = new THREE.Vector3();
  private hung = false;
  private hard = 0;
  private up = 0;
  private sway = 0;
  private side = 0;
  private sideV = { v: 0 };
  private phase = 0;
  private owed = 0;
  private since = 9;
  private rate = 0;
  private fast = 0;
  private fresh = true;
  private yaw = 0;
  private pitch = 0;
  reset() {
    this.t = this.k = this.was = this.keep = 0;
    this.wish = false;
    this.settle();
    this.dip.still();
    this.publish();
  }
  /** He was put somewhere else: nothing swings after. */
  settle() {
    this.fresh = true;
    this.off = this.offV.v = this.hv.v = this.climb = this.up = this.sway = this.side = this.sideV.v = 0;
  }
  /** A foot comes down. */
  foot(left: boolean) {
    const e = (left ? 0 : 0.5) - this.phase;
    this.owed = e - Math.round(e);
    if (this.since > 0.15 && this.since < 0.8) this.rate = this.rate ? mix(this.rate, 1 / this.since, 0.4) : 1 / this.since;
    this.since = 0;
  }
  /** Feet meet the ground at so many m/s: 3.5 after a jump, 6.2 from 1.5 m. */
  land(v: number) {
    this.dip.hit(v < 3.5 ? 0.04 * (v / 3.5) ** 2 : Math.min(0.14, 0.04 + ((v - 3.5) / 2.7) * 0.06));
  }
  /** Whether the view belongs in his eyes, and how far on its way it is. */
  private go(dt: number, b: Body) {
    if (b.climb >= 0) this.keep = 0.25;
    else this.keep = Math.max(0, this.keep - dt);
    /* a wall he climbs does not throw him out, whatever his hands do */ if (b.gone) this.wish = false;
    else if (!this.keep || link.gun.eyes) this.wish = link.gun.eyes;
    this.was = this.k;
    this.t = clamp(this.t + (this.wish ? dt / (VIEW.into + link.gun.slow) : -dt / VIEW.out));
    this.k = soft(this.t);
  }
  step(dt: number, b: Body, yaw: number, pitch: number) {
    this.go(dt, b);
    this.dip.step(dt);
    const p = b.pos,
      s = Math.sin(yaw),
      c = Math.cos(yaw),
      firm = b.ground && b.climb < 0;
    // height of the ground, softened; off the ground the view goes with him
    let dy = p.y - this.y;
    this.y = p.y;
    if (this.fresh || Math.abs(dy) > 1.5) dy = 0;
    if (dt > 0) {
      const now = _v.subVectors(p, this.seen).divideScalar(dt),
        hung = b.climb >= 0;
      if (this.fresh || now.lengthSq() > 400) this.rest.forEach((r) => (r.x = r.v = 0));
      else {
        if (hung !== this.hung) this.hard = 0.07; /* the new way shows a picture or two later */
        if ((this.hard -= dt) > -dt) this.rest.forEach((r, i) => (r.v += this.going.getComponent(i) - now.getComponent(i)));
        this.rest.forEach((r) => (r.x = spring(r.x, r, 0, 0.17, dt)));
      }
      this.hung = hung;
      this.going.copy(now);
      this.seen.copy(p);
      if (firm) this.off -= dy;
      this.climb = damp(this.climb, firm ? clamp(dy / dt, -3, 3) : 0, 6, dt);
      this.off = clamp(spring(this.off, this.offV, 0.6 * this.climb * STAIR, STAIR, dt), -0.5, 0.5);
    }
    const duck = b.climb >= 0 ? 0.32 * Math.sin(Math.PI * b.climb) ** 2 : 0,
      h = mix(mix(mix(TALL, CROUCHED, b.low), KNELT, b.bow), SLID, soft(b.slide)) - duck;
    if (this.fresh) this.h = h;
    this.h = spring(this.h, this.hv, h, 0.1, dt);
    // steps
    const v = firm ? b.speed : 0,
      run = clamp((v - 2) / 1.5),
      calm = 1 - 0.5 * link.gun.ads;
    this.up = damp(this.up, swing(v, 1) * calm, 7, dt);
    this.sway = damp(this.sway, swing(v, 2) * calm, 7, dt);
    this.since += dt;
    if (this.since > 0.8) this.rate = 0;
    if (v > 0.3) {
      const n = beat(v),
        part = this.owed * (1 - Math.exp(-9 * dt));
      this.owed -= part;
      this.phase += ((this.rate ? clamp(this.rate, 0.7 * n, 1.35 * n) : n) / 2) * dt + part;
      this.phase -= Math.floor(this.phase);
    }
    this.fast = damp(this.fast, b.sprint ? 1 : 0, 9, dt);
    const bob = next.bob,
      /* lowest as the foot takes the weight, a little later at a run */ y = -0.5 * this.up * Math.cos(4 * Math.PI * (this.phase - 0.06 * run)),
      x = -0.5 * this.sway * Math.cos(2 * Math.PI * (this.phase - 0.25)),
      to = clamp((b.v.z * s - b.v.x * c) / PACE.hip[0], -1, 1);
    this.side = spring(this.side, this.sideV, v > 0.2 ? to : 0, 0.09, dt);
    this.roll = -bob * DEG * clamp((x / 0.0075) * 0.4 + this.side, -1, 1);
    this.nod = -bob * DEG * Math.min(3.5, (this.dip.x / 0.04) * 1.5);
    const R = this.rest;
    this.eye.set(
      p.x + R[0].x - c * x * bob + s * 0.08,
      p.y + R[1].x + this.h + this.off + (y - 1.25 * this.dip.x) * bob,
      p.z + R[2].x + s * x * bob + c * 0.08,
    );
    // what the gun reads
    const L = link.cam;
    if (dt > 0 && !this.fresh) {
      L.turn.yaw = wrap(yaw - this.yaw) / dt;
      L.turn.pitch = (pitch - this.pitch) / dt;
    }
    this.yaw = yaw;
    this.pitch = pitch;
    this.fresh = false;
    L.pace = b.speed;
    L.air = b.air;
    L.crouch = b.low;
    L.climb = b.climb >= 0;
    this.publish();
  }
  /** The view was turned by something that is no turn of his. */ shifted(yaw: number, pitch: number) {
    this.yaw += yaw;
    this.pitch += pitch;
  }
  private publish() {
    const L = link.cam;
    L.into = this.k;
    L.eye.copy(this.eye).add(link.gun.lean);
    L.phase = this.phase;
    L.sprint = this.fast;
    L.land = Math.min(1, this.dip.x / 0.1);
    L.side = this.side;
  }
}
