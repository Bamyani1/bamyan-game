import * as THREE from 'three';
import type { Rig } from '../actors/rig';
import { moves } from './clips';
import { Feet } from './feet';
/** One blow of the recorded boxer, as those who strike need it. */
export interface Blow {
  clip: string;
  /** s into the clip when it lands */ hit: number;
  /** how far from the middle of the other man he stands then */ off: number;
  /** 1 left fist, -1 right, 0 a foot */ side: 1 | -1 | 0;
  limb: 'L_Hand' | 'R_Hand' | 'L_Foot' | 'R_Foot';
}
/** Left, right, left: the third one is the hard one. */
const ROWS = [
    ['b_jab_l', 'b_cross_r', 'b_hook_l'],
    ['b_jab_l2', 'b_cross_r2', 'b_upper_l'],
    ['b_jab_l', 'b_cross_r2', 'b_hook_l'],
    ['b_jab_l2', 'b_cross_r', 'b_upper_l'],
  ],
  HARD = ['b_hook_r', 'b_upper_r'],
  KICKS = ['b_kick_front', 'b_kick_side_l2'],
  /** an opponent's, which one sees coming: they are drawn back far */ LEFT = ['b_hook_l', 'b_upper_l'],
  RIGHT = ['b_hook_r', 'b_upper_r'],
  FEET = ['b_kick_side_l', 'b_kick_front', 'b_kick_body_r2'];
const _v = new THREE.Vector3(),
  blows = new Map<string, Blow | null>();
/** Null: it was not recorded, or is not loaded. */
export function blow(clip: string): Blow | null {
  const had = blows.get(clip);
  if (had) return had;
  const m = moves.get(clip);
  if (!m?.limb) return null;
  const side = m.limb === 'L_Hand' ? 1 : m.limb === 'R_Hand' ? -1 : 0,
    /* a kick carries him forward before it lands */ gone = m.way ? m.way[Math.min(m.way.length / 3 - 1, Math.round(m.hit * 30)) * 3] : 0,
    b: Blow = { clip, hit: m.hit, off: m.reach - gone + (side ? 0.2 : 0.16), side, limb: m.limb };
  blows.set(clip, b);
  return b;
}
const one = (l: string[], n: number) => blow(l[n % l.length]);
/** The hero's next blow: the `n`-th of a row, `row` of them so far. */
export const next = (kind: 'row' | 'hard' | 'kick', n: number, row: number) => (kind === 'row' ? one(ROWS[row % ROWS.length], n) : one(kind === 'hard' ? HARD : KICKS, row));
/** An opponent's, for what the old clip was called. */
export const slow = (clip: string) => one(clip === 'kick' ? FEET : clip === 'punch_l' ? LEFT : RIGHT, (Math.random() * 6) | 0);

/** The body of somebody who fights with his fists: guard, handovers and feet. */
export class Boxer {
  private feet = new Feet();
  private t = 0;
  constructor(readonly r: Rig) {}
  /** The recordings are there. */ get can() {
    return this.r.lib.clips.has('b_ready');
  }
  /** Each picture before he is posed. `on`: he is in a fight; `stands`: his feet belong to it, not to his steps. */
  step(on: boolean, stands: boolean, dt: number) {
    const r = this.r;
    this.t = on && this.can ? 1.5 : this.t - dt;
    this.lets(dt);
    const live = this.t > 0;
    r.fights(live);
    this.feet.on = live && on && stands;
    if (live) r.footing = this.feet;
    else if (r.footing === this.feet) {
      r.footing = null;
      this.feet.forget();
    }
  }
  /** Fists up over whatever his legs do; `soft`: s it takes. */
  guard(soft = 0.25) {
    const r = this.r;
    if (this.can) void r.play('b_ready', { upper: true, loop: true, from: r.guardT, soft, fade: soft, fadeOut: 0.25 });
    else void r.play('punch_l', { upper: true, from: 0, to: 0.02, speed: 0.01, hold: true, fade: soft });
  }
  strike(b: Blow, from: number, rate: number, upper: boolean, soft: number) {
    void this.r.play(b.clip, { speed: rate, from, soft, fade: Math.min(0.1, soft), fadeOut: 0.2, upper });
  }
  /** Each picture before it lands, `left` s from now: the recording is there in the very picture in which it does. */
  pace(b: Blow, left: number, dt: number) {
    const t = this.r.time(false);
    if (dt > 0 && t >= 0 && this.r.playing(b.clip)) this.r.tempo(b.clip, Math.max(0.2, (b.hit - t) / (dt * (Math.max(0, Math.ceil(left / dt - 1e-3)) + 1))));
  }
  /** m he still has to go, `far` by where the two stand: a head that leans his way is nearer than its man. */
  short(b: Blow, far: number, spot: THREE.Vector3) {
    if (!b.side) return far;
    const { position: p, scale } = this.r.root;
    return Math.max(far - 0.3, Math.min(far + 0.3, Math.hypot(spot.x - p.x, spot.z - p.z) - this.lands(b).z * (scale.y || 1)));
  }
  /** The fist flies as recorded and is led aside a little, so that it meets `spot`, a place in the world. `w`: how much of that already, `rest`: m he still goes until then. */
  meet(b: Blow, spot: THREE.Vector3, w: number, rest: number) {
    const r = this.r,
      i = b.side > 0 ? 0 : 1,
      L = this.led[i];
    r.root.updateMatrixWorld();
    r.root.worldToLocal(_v.copy(spot));
    _v.z -= rest / (r.root.scale.y || 1);
    _v.sub(this.lands(b)).clampLength(0, 0.3);
    r.handO[i].copy(L.p).lerp(_v, w * w * (3 - 2 * w));
    L.now = L.had = true;
  }
  /** Where the wrist of this body is when it lands, seen from him. */
  private lands(b: Blow) {
    let p = this.at.get(b.clip);
    if (!p) {
      const r = this.r,
        k = r.key[b.limb] * 3;
      p = r.tries(() => {
        r.poseAt(r.lib.get(b.clip), b.hit);
        return new THREE.Vector3().fromArray(r.mp, k);
      }, true);
      this.at.set(b.clip, p);
    }
    return p;
  }
  private at = new Map<string, THREE.Vector3>();
  /** what is left of a correction goes back by itself, like a spring: where it is, how fast, and in the last picture */ private led = [0, 1].map(() => ({
    p: new THREE.Vector3(),
    v: new THREE.Vector3(),
    was: new THREE.Vector3(),
    now: false,
    had: false,
  }));
  private lets(dt: number) {
    if (dt <= 0) return;
    this.led.forEach((L, i) => {
      const o = this.r.handO[i],
        K = 20;
      if (!L.now && L.had) {
        L.p.copy(o);
        L.had = false;
      } else if (L.now) L.v.subVectors(o, L.was).divideScalar(dt).clampLength(0, 4);
      /* critically damped, solved exactly */ const e = Math.exp(-K * dt);
      if (!L.now || L.p.lengthSq() > 1e-8) {
        _v.copy(L.v)
          .multiplyScalar(L.now ? 0 : 1)
          .addScaledVector(L.p, K);
        L.p.addScaledVector(_v, dt).multiplyScalar(e);
        if (!L.now) L.v.addScaledVector(_v, -K * dt).multiplyScalar(e);
      }
      if (!L.now) o.copy(L.p);
      L.was.copy(o);
      L.now = false;
    });
  }
  /** The foot that is ahead steps in with the blow. */
  lunge(yaw: number, time: number) {
    this.feet.lunge(yaw, time);
  }
}
