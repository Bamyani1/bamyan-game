import type * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import type { Rig } from '../../../../actors/rig';
import type { Run } from '../../../run';
import { facing } from './door_cast';
import { FAR, holds } from './door_place';
import type { No } from './script';
type Beat = Extract<No, `9.${string}`> | 'still' | 'long' | 'howl' | 'gun';
/** head: `to` 1 looks at the other, -1 up the lane, 0 straight on; `up` raises it, `no` shakes it; `bend` of the back; `lift` 1 brings the glasses up before him in both hands; `cry` shakes his shoulders; `away` turns his face aside */
interface Mien {
  to: number;
  up: number;
  no: number;
  bend: number;
  lift: number;
  cry: number;
  away: number;
}
const mien = (o: Partial<Mien> = {}): Mien => ({ to: 0, up: -0.1, no: 0, bend: 0.04, lift: 0, cry: 0, away: 0, ...o });
type Table = Partial<Record<Beat, (t: number) => Mien>>;
/** Latif, line by line, after so many seconds of it. */
const LATIF: Table = {
    still: () => mien({ up: -0.5, lift: 1 }),
    /* on them first; then he asks, and looks up the lane where they have gone */ '9.4': (t) =>
      t < 2.4 ? mien({ up: -0.55, lift: 1 }) : mien({ to: t > 4.6 && t < 6.2 ? -1 : 1, up: 0.02, lift: 0.8, bend: 0.12 }),
    '9.5': () => mien({ to: 1, up: 0, lift: 0.8 }),
    '9.6': (t) => mien({ up: -0.55, no: t > 0.8 ? 0.4 : 0, lift: 1, bend: 0.16, cry: 0.8 }),
    '9.7': (t) => mien({ to: t < 0.8 ? 0 : 1, up: t < 0.8 ? -0.5 : 0, lift: 0.8 }),
    '9.8': () => mien({ to: 1, up: 0.02, lift: 0.4, bend: 0.14 }),
    '9.9': () => mien({ to: 1, up: 0, lift: 0.3 }),
    /* a moment too long */ long: () => mien({ to: 1, up: 0.02, lift: 0.3 }),
    howl: () => mien({ to: -1, up: 0.15, lift: 0.3 }),
    '9.10': () => mien({ to: 1, up: 0, lift: 0.2 }),
    gun: () => mien({ up: -0.5, bend: 0.1 }),
    '9.11': (t) => mien({ to: t < 1.8 ? 0 : 1, up: t < 1.8 ? -0.5 : 0 }),
    '9.12': () => mien({ to: 1, up: 0 }),
    '9.13': (t) => mien({ to: t < 2.2 ? 1 : -1, up: 0.05 }),
  },
  JAN: Table = {
    still: () => mien({ to: 1, up: -0.1 }),
    '9.4': (t) => mien({ to: 1, up: t > 3 ? -0.3 : -0.08 }),
    '9.5': (t) => mien({ to: 1, up: t < 1.6 ? -0.45 : -0.05, bend: 0.12 }),
    '9.6': () => mien({ to: 1, up: -0.25 }),
    '9.7': () => mien({ to: 1, up: 0 }),
    '9.8': (t) => mien({ to: 1, up: t < 2 ? 0 : -0.15 }),
    /* he can't say it to his face */ '9.9': () => mien({ to: 1, up: -0.35, away: 0.55, bend: 0.08 }),
    long: () => mien({ to: 1, up: -0.4, away: 0.6, bend: 0.08 }),
    howl: () => mien({ to: 0, up: 0.22 }),
    '9.10': (t) => mien({ to: t < 2 ? 0 : 1, up: t < 2 ? 0.15 : 0 }),
    gun: () => mien({ to: 1, up: -0.25 }),
    '9.11': () => mien({ to: 1, up: 0 }),
    '9.12': (t) => mien({ to: 1, up: t < 1.6 ? 0 : -0.3 }),
    '9.13': () => mien({ to: 1, up: 0.02 }),
  };
/** Goes over softly from one look to the next. */
class Manner {
  private now = mien();
  private t = Math.random() * 9;
  pose(r: Rig, dt: number, want: Mien, side: number, lane: number) {
    const n = this.now,
      k = (s: number) => 1 - Math.exp(-s * dt);
    this.t += dt;
    for (const q of ['to', 'up', 'no', 'bend', 'cry', 'away'] as const) n[q] += (want[q] - n[q]) * k(4.5);
    n.lift += (want.lift - n.lift) * k(3);
    const turn = (n.to > 0 ? side * n.to : -lane * n.to) + n.away;
    r.lookYaw = Math.max(-1.1, Math.min(1.1, turn)) + Math.sin(this.t * 7.5) * 0.17 * n.no;
    r.lookPitch = n.up + Math.sin(this.t * 0.9) * 0.03;
    /* in gusts, with a breath between them */ const sob = n.cry * Math.max(0, Math.sin(this.t * 1.15)) ** 0.5;
    r.bend = n.bend + Math.sin(this.t * 1.7) * 0.012 + Math.sin(this.t * 21) * 0.018 * sob;
    return n;
  }
}
const turned = (q: { position: THREE.Vector3; yaw: number }, to: { x: number; z: number }) => {
  const d = facing(q.position, to) - q.yaw;
  return Math.atan2(Math.sin(d), Math.cos(d));
};
/** The two face to face before the storeroom. */
export class Both {
  /** he has put the glasses away */ away = false;
  private beat: Beat = 'still';
  private t = 0;
  private a = new Manner();
  private b = new Manner();
  constructor(
    m: Run,
    private latif: Person,
    private glasses: THREE.Object3D,
  ) {
    this.P = m.g.player as unknown as Hero;
    m.each((dt) => void (this.t += dt), true);
    latif.act = this.his;
  }
  /** Arman too shows what is in him, in a picture; while he plays he looks where he wants. */ both(on: boolean) {
    const { P, latif } = this;
    P.pose = on
      ? (r, dt) => {
          this.b.pose(r, dt, (JAN[this.beat] ?? mien)(this.t), turned(P, latif.position), turned(P, FAR));
        }
      : null;
  }
  private P: Hero;
  /** Also under what else his hands do. */ his = (r: Rig, dt: number) => {
    const { latif } = this,
      n = this.a.pose(r, dt, (LATIF[this.beat] ?? mien)(this.t), turned(latif, this.P.position), turned(latif, FAR));
    if (!this.away) holds(r, this.glasses, this.t, n.lift);
  };
  say(beat: Beat) {
    this.beat = beat;
    this.t = 0;
  }
}
