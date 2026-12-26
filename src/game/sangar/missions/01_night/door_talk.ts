import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import type { Rig } from '../../../../actors/rig';
import type { Run } from '../../../run';
import { facing } from './door_cast';
import { carries, FAR, holds, near, rests } from './door_place';
import type { AFTER } from './door_words';
type Beat = keyof typeof AFTER | 'still' | 'sugar' | 'beside';
/** head: `to` 1 looks at the other, -1 up the lane, 0 straight on; `up` raises it, `no` shakes it; `bend` of the back; `lift` 1 brings the glasses up before him in both hands; `bag` 1 brings the sugar before his eyes, 2 to his chest, -1 lays it down before him; `cry` shakes his shoulders */
interface Mien {
  to: number;
  up: number;
  no: number;
  bend: number;
  lift: number;
  bag: number;
  cry: number;
}
const mien = (o: Partial<Mien> = {}): Mien => ({ to: 0, up: -0.2, no: 0, bend: 0.12, lift: 0, bag: 0, cry: 0, ...o });
/** Latif, line by line, after so many seconds of it: he can't leave the lane alone with his eyes. */
const LATIF: Record<Beat, (t: number) => Mien> = {
    still: (t) => mien({ to: t < 1.2 ? -1 : 0, up: t < 1.2 ? 0 : -0.45, bag: -1 }),
    locked: (t) =>
      mien({
        to: t < 1.5 ? 1 : t < 3 ? -1 : t < 4 ? 0 : 1,
        up: t > 3 && t < 4 ? -0.35 : -0.05,
        no: t > 3 && t < 4.8 ? 0.7 : 0,
      }),
    /* it is still in his hand; he looks at it, and only then */ sugar: (t) =>
      t < 2.6 ? mien({ up: t < 0.4 ? -0.3 : -0.55, bag: t < 0.4 ? 0 : 1 }) : mien({ up: -0.75, bag: 2, bend: 0.42, cry: 1 }),
    who: () => mien({ to: 1, up: 0, bend: 0.16, bag: -1 }),
    /* a moment too long */ dark: () => mien({ to: 1, up: 0.02, bend: 0.1, bag: -1 }),
    see: (t) => mien({ up: t < 2.2 ? -0.5 : -0.1, to: t < 2.2 ? 0 : -1, no: t > 1.2 && t < 2.2 ? 0.5 : 0, lift: 1, bag: -1 }),
    beside: () => mien({ up: -0.5, lift: 0.8, bag: -1 }),
    bring: (t) => mien({ to: t < 0.6 ? 0 : 1, up: 0, lift: 0.7, bag: -1 }),
    many: () => mien({ to: 1, up: 0, lift: 0.5, bag: -1 }),
    none: () => mien({ to: 1, up: 0, lift: 0.4, bag: -1 }),
    start: (t) => mien({ to: t < 0.9 ? 1 : -1, up: 0.05, lift: 0.4, bend: 0.04, bag: -1 }),
  },
  /* the last picture: Jan beside him */ JAN: Partial<Record<Beat, (t: number) => Mien>> = {
    beside: (t) => mien({ up: t < 0.8 ? -0.2 : -0.35 }),
    bring: (t) => mien({ to: t < 0.5 ? 0.3 : 1, up: t < 0.5 ? -0.3 : 0 }),
    many: () => mien({ to: 1, up: 0 }),
    none: (t) => mien({ to: t < 0.5 ? 1 : 0, up: -0.4 }),
    start: () => mien({ to: 0.9, up: 0 }),
  };
/** Goes over softly from one look to the next. */
class Manner {
  now = mien();
  private t = Math.random() * 9;
  pose(r: Rig, dt: number, want: Mien, side: number, lane = 0) {
    const n = this.now,
      k = (s: number) => 1 - Math.exp(-s * dt);
    this.t += dt;
    for (const q of ['to', 'up', 'no', 'bend', 'cry'] as const) n[q] += (want[q] - n[q]) * k(4.5);
    n.lift += (want.lift - n.lift) * k(3);
    n.bag += (want.bag - n.bag) * k(2.6);
    const turn = n.to > 0 ? side * n.to : -lane * n.to;
    r.lookYaw = Math.max(-1.1, Math.min(1.1, turn)) + Math.sin(this.t * 7.5) * 0.17 * n.no;
    r.lookPitch = n.up + Math.sin(this.t * 0.9) * 0.03;
    /* in gusts, with a breath between them */ const sob = n.cry * Math.max(0, Math.sin(this.t * 1.15)) ** 0.5;
    r.bend = n.bend + Math.sin(this.t * 1.7) * 0.012 + Math.sin(this.t * 21) * 0.022 * sob;
    return n;
  }
}
const turned = (q: { position: THREE.Vector3; yaw: number }, to: { x: number; z: number }) => {
  const d = facing(q.position, to) - q.yaw;
  return Math.atan2(Math.sin(d), Math.cos(d));
};
/** They are together after it happened. Latif keeps the glasses and the sugar in his hands all the time; Jan is the player's until the last picture. */
export class Both {
  /** he sits at the wall */ sits = false;
  private beat: Beat = 'still';
  private t = 0;
  private a = new Manner();
  private b = new Manner();
  constructor(
    m: Run,
    private latif: Person,
    glasses: THREE.Object3D,
    bag: THREE.Object3D,
  ) {
    const P = (this.P = m.g.player as unknown as Hero);
    let on = 0;
    m.each((dt) => {
      this.t += dt;
    }, true);
    latif.act = (r: Rig, dt: number) => {
      on += dt;
      /* on the way his eyes are where he walks */ const n = this.a.pose(
        r,
        dt,
        this.sits ? LATIF[this.beat](this.t) : mien({ up: -0.35 }),
        turned(latif, P.position),
        turned(latif, FAR),
      );
      holds(r, glasses, on, n.lift);
      if (this.sits) near(r);
      carries(r, bag, Math.max(0, n.bag), Math.max(0, -n.bag));
    };
  }
  private P: Hero;
  say(beat: Beat) {
    this.beat = beat;
    this.t = 0;
    const P = this.P;
    const his = JAN[beat];
    P.pose = his
      ? (r, dt) => {
          this.b.pose(r, dt, his(this.t), turned(P, this.latif.position));
          rests(r);
        }
      : null;
  }
}
