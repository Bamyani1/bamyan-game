import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import type { Rig } from '../../../../actors/rig';
import type { Run } from '../../../run';
import { V } from '../../noise';
import { facing } from './door_cast';
import { turns } from './door_place';
import type { AFTER } from './door_words';
type Beat = keyof typeof AFTER | 'still';
/** head: `to` 1 looks at the other, 0 straight on; `up` raises it, `no` shakes it; back: bend and turn; hands: `lift` the glasses, `neck` where the blow fell */
interface Mien {
  to: number;
  up: number;
  no: number;
  bend: number;
  turn: number;
  lift: number;
  neck: number;
}
const mien = (o: Partial<Mien> = {}): Mien => ({ to: 0, up: -0.3, no: 0, bend: 0.1, turn: 0, lift: 0, neck: 0, ...o });
/** Each of them, line by line, after so many seconds of it. */
const LATIF: Record<Beat, (t: number) => Mien> = {
    still: () => mien({ up: -0.45, bend: 0.16 }),
    locked: (t) => mien({ to: t < 1.6 || t > 3.9 ? 1 : 0, up: t < 3.9 ? -0.1 : -0.2, no: t > 1.2 && t < 3.4 ? 0.7 : 0, lift: 0.05 + 0.03 * Math.sin(t * 4.2) }),
    who: () => mien({ to: 1, up: 0, bend: 0.2, turn: 1 }),
    dark: () => mien({ to: 1, up: -0.05, bend: 0.12, turn: 0.6 }),
    see: (t) => mien({ up: -0.12, lift: 0.17, no: t > 1.4 ? 0.5 : 0, bend: 0.04 }),
    bring: () => mien({ to: 1, up: 0, turn: 0.5, lift: 0.05 }),
  },
  JAN: Record<Beat, (t: number) => Mien> = {
    still: () => mien({ up: -0.25 }),
    locked: (t) => mien({ to: t > 1 && t < 4.4 ? 1 : 0, up: -0.12, neck: t > 0.5 && t < 4.6 ? 1 : 0 }),
    who: (t) => mien({ to: t < 1.5 ? 1 : 0, up: -0.1 }),
    dark: (t) => mien({ to: t < 0.5 ? 0 : -0.5, up: -0.5, bend: 0.24 }),
    see: () => mien({ to: 0.85, up: -0.35, turn: 0.4 }),
    /* no farther round: the camera wants his face */ bring: (t) => mien({ to: t < 1.5 ? 0.25 : 0, up: -0.05, bend: 0.02 }),
  };
const h = V();
/** One of the two: goes over softly from one look to the next. */
class Sitter {
  private now = mien();
  private t = Math.random() * 9;
  pose(r: Rig, dt: number, want: Mien, side: number) {
    const n = this.now;
    this.t += dt;
    for (const k of Object.keys(n) as (keyof Mien)[]) n[k] += (want[k] - n[k]) * (1 - Math.exp(-(k === 'neck' || k === 'lift' ? 3.2 : 4.5) * dt));
    r.lookYaw = Math.max(-1.05, Math.min(1.05, side)) * n.to + Math.sin(this.t * 7.5) * 0.17 * n.no;
    r.lookPitch = n.up + Math.sin(this.t * 0.9) * 0.03;
    r.bend = n.bend + Math.sin(this.t * 1.7) * 0.012;
    r.twist = Math.max(-1, Math.min(1, side)) * 0.35 * n.turn;
    return n;
  }
}
/** They sit side by side: nobody holds still while he talks or listens. */
export class Sitters {
  private beat: Beat = 'still';
  private t = 0;
  private a = new Sitter();
  private b = new Sitter();
  constructor(m: Run, latif: Person, glasses: THREE.Object3D) {
    const P = m.g.player as unknown as Hero,
      side = (from: { position: THREE.Vector3; yaw: number }, to: { position: THREE.Vector3 }) => {
        const d = facing(from.position, to.position) - from.yaw;
        return Math.atan2(Math.sin(d), Math.cos(d));
      };
    let turn = 0;
    m.each((dt) => (this.t += dt), true);
    latif.act = (r: Rig, dt: number) => {
      const n = this.a.pose(r, dt, LATIF[this.beat](this.t), side(latif, P));
      turns(r, glasses, (turn += dt), n.lift);
    };
    P.pose = (r, dt) => neck(r, this.b.pose(r, dt, JAN[this.beat](this.t), side(P, latif)).neck);
  }
  say(beat: Beat) {
    this.beat = beat;
    this.t = 0;
  }
}
/** His right hand goes to where the blow fell. */
function neck(r: Rig, w: number) {
  const q = r.palms[1];
  q.w = w > 0.02 ? w : 0;
  if (!q.w) return;
  r.local('Head', h);
  q.dir = 1;
  q.p.set(-0.075, h.y - 0.06, h.z - 0.075);
  q.f.set(0.7, 0.5, -0.35).normalize();
  q.n.set(0.45, 0, 0.9).normalize();
  q.grip = 0.3;
}
