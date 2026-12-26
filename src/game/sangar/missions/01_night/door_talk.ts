import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import type { Rig } from '../../../../actors/rig';
import type { Run } from '../../../run';
import { V } from '../../noise';
import { facing } from './door_cast';
import { FAR, holds } from './door_place';
import type { AFTER } from './door_words';
type Beat = keyof typeof AFTER | 'still';
/** head: `to` 1 looks at the other, -1 up the lane, 0 straight on; `up` raises it, `no` shakes it; `bend` of the back; `body` turned to the other or up the lane; `lift` 1 brings the glasses up before him in both hands */
interface Mien {
  to: number;
  up: number;
  no: number;
  bend: number;
  body: 'him' | 'lane' | null;
  lift: number;
}
const mien = (o: Partial<Mien> = {}): Mien => ({ to: 0, up: -0.2, no: 0, bend: 0.04, body: null, lift: 0, ...o });
/** Latif, line by line, after so many seconds of it: he can't leave the lane alone with his eyes. */
const LATIF: Record<Beat, (t: number) => Mien> = {
    still: (t) => mien({ to: t < 1.2 ? -1 : 0, up: t < 1.2 ? 0 : -0.45, body: 'lane' }),
    locked: (t) =>
      mien({
        to: t < 1.5 ? 1 : t < 3 ? -1 : t < 4 ? 0 : 1,
        up: t > 3 && t < 4 ? -0.35 : -0.05,
        no: t > 3 && t < 4.8 ? 0.7 : 0,
        body: t > 0.6 ? 'him' : 'lane',
      }),
    who: () => mien({ to: 1, up: 0, bend: 0.1, body: 'him' }),
    dark: (t) => mien({ to: t < 1.4 ? 1 : -1, up: 0, body: t < 1.4 ? 'him' : 'lane' }),
    see: (t) => mien({ up: t < 2.2 ? -0.5 : -0.1, to: t < 2.2 ? 0 : -1, no: t > 1.2 && t < 2.2 ? 0.5 : 0, lift: 1, body: 'lane' }),
    bring: (t) => mien({ to: t < 0.3 ? 0 : 1, up: 0, lift: 0.7, body: 'him' }),
  },
  /* the last picture: he says it to him */ JAN = (t: number) => mien({ to: t < 0.5 ? 0.3 : 1, up: t < 0.5 ? -0.3 : 0 });
const h = V();
/** Goes over softly from one look to the next. */
class Manner {
  now = mien();
  private t = Math.random() * 9;
  pose(r: Rig, dt: number, want: Mien, side: number, lane = 0) {
    const n = this.now,
      k = (s: number) => 1 - Math.exp(-s * dt);
    this.t += dt;
    for (const q of ['to', 'up', 'no', 'bend'] as const) n[q] += (want[q] - n[q]) * k(4.5);
    n.lift += (want.lift - n.lift) * k(3);
    const turn = n.to > 0 ? side * n.to : -lane * n.to;
    r.lookYaw = Math.max(-1.1, Math.min(1.1, turn)) + Math.sin(this.t * 7.5) * 0.17 * n.no;
    r.lookPitch = n.up + Math.sin(this.t * 0.9) * 0.03;
    r.bend = n.bend + Math.sin(this.t * 1.7) * 0.012;
    return n;
  }
}
const turned = (q: { position: THREE.Vector3; yaw: number }, to: { x: number; z: number }) => {
  const d = facing(q.position, to) - q.yaw;
  return Math.atan2(Math.sin(d), Math.cos(d));
};
/** They stand together after it happened. Latif keeps the glasses in his hand all the time; Jan is the player's until the last picture. */
export class Both {
  /** he has come to the wall */ stands = false;
  private beat: Beat = 'still';
  private t = 0;
  private a = new Manner();
  private b = new Manner();
  constructor(
    m: Run,
    private latif: Person,
    glasses: THREE.Object3D,
  ) {
    const P = (this.P = m.g.player as unknown as Hero);
    let on = 0;
    m.each((dt) => {
      this.t += dt;
      if (!this.stands) return;
      const w = LATIF[this.beat](this.t).body;
      if (w) latif.faceTo(w === 'him' ? P.position : h.set(latif.position.x + 0.8, latif.position.y, latif.position.z - 1));
    }, true);
    latif.act = (r: Rig, dt: number) => {
      on += dt;
      /* on the way his eyes are where he walks */ const n = this.a.pose(
        r,
        dt,
        this.stands ? LATIF[this.beat](this.t) : mien({ up: -0.35 }),
        turned(latif, P.position),
        turned(latif, FAR),
      );
      holds(r, glasses, on, n.lift);
    };
  }
  private P: Hero;
  say(beat: Beat) {
    this.beat = beat;
    this.t = 0;
    const P = this.P;
    P.pose = beat === 'bring' ? (r, dt) => void this.b.pose(r, dt, JAN(this.t), turned(P, this.latif.position)) : null;
  }
}
