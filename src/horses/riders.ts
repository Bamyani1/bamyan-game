import * as THREE from 'three';
import type { Game } from '../core/types';
import type { Person } from '../actors/person';
import type { Rig } from '../actors/rig';
import { PACE } from '../world/animals/horse';
import type { Riding } from './index';
import { Seat } from './seat';
import type { Steed } from './steed';
const { sin, cos, min, max, hypot, atan2, abs } = Math,
  clamp = THREE.MathUtils.clamp,
  turn = (a: number) => atan2(sin(a), cos(a));
/** Where a troop goes: the place of its middle in front, the way it looks and its pace, m/s. */
export interface Front {
  x: number;
  z: number;
  yaw: number;
  speed: number;
}
/** His place goes with the back of the horse. */
export function mount(who: Person, s: Steed, seat: Seat) {
  const hip = new THREE.Vector3(0, 0.95, 0);
  who.aboard = (p) => {
    const y = s.body.yaw;
    if (who.rig && who.rig.lod < 2) who.rig.local('Pelvis', hip);
    s.body.at('spine2', _p.copy(seat.hips), p);
    p.x -= hip.x * cos(y) + hip.z * sin(y);
    p.z -= hip.z * cos(y) - hip.x * sin(y);
    p.y -= hip.y;
    return y;
  };
}
/** He stands beside the horse again. `back`: metres from the saddle. */
export function dismount(g: Game, who: Person, s: Steed, back = 0) {
  who.aboard = null;
  who.act = null;
  if (who.rig) {
    new Seat().end(who.rig);
    who.rig.stop(undefined, 0.2);
  }
  const p = s.body.at('spine2', _p.set(0.8, 0, back), new THREE.Vector3());
  who.position.set(p.x, g.world.floorAt(p.x, p.z, s.p.y + 1), p.z);
}
const _p = new THREE.Vector3();
interface One {
  who: Person;
  s: Steed;
  seat: Seat;
  row: number;
  col: number;
  late: number;
}
/** People who ride, led by the story: side by side in rows, each on a horse of his own that looks where it steps. */
export class Troop {
  list: One[] = [];
  /** metres between horses side by side and between rows */ wide = 2.6;
  deep = 4.6;
  rows = 2;
  constructor(
    private g: Game,
    private R: Riding,
    /** asked every step */ public front: () => Front,
  ) {}
  /** He sits up at once; `s` must be free. */
  add(who: Person, s: Steed) {
    const seat = new Seat(),
      o: One = { who, s, seat, row: 0, col: 0, late: 0 };
    s.taken = true;
    s.mind = 'led';
    s.body.rider = 1;
    seat.start({ root: who.root }, s.body, true);
    this.list.push(o);
    this.place();
    mount(who, s, seat);
    who.act = (r: Rig, dt: number) => {
      seat.pose(r, dt, 1, false);
      seat.reins(s.body, 1);
    };
    s.lead = (dt) => this.lead(o, dt);
    return o;
  }
  /** Down from the horse, beside it; the horse stays and may be ridden. */
  drop(who: Person) {
    const o = this.list.find((q) => q.who === who);
    if (!o) return;
    this.list = this.list.filter((q) => q !== o);
    const { s } = o;
    dismount(this.g, who, s);
    s.lead = null;
    s.taken = false;
    s.mind = 'stand';
    s.body.rider = 0;
    s.body.hands = null;
    this.place();
  }
  clear() {
    for (const o of [...this.list]) this.drop(o.who);
  }
  private place() {
    const n = this.list.length,
      w = Math.ceil(n / this.rows);
    this.list.forEach((o, i) => {
      o.row = Math.floor(i / w);
      const k = min(w, n - o.row * w);
      o.col = (i % w) - (k - 1) / 2;
    });
  }
  /** Each keeps his place in the row: a little faster when he is behind, slower when he is ahead. */
  private lead(o: One, dt: number) {
    const f = this.front(),
      s = sin(f.yaw),
      c = cos(f.yaw),
      a = o.col * this.wide + sin(o.s.seed * 9 + this.g.time * 0.3) * 0.25,
      b = -o.row * this.deep + sin(o.s.seed * 5 + this.g.time * 0.23) * 0.5,
      x = f.x + a * c + b * s,
      z = f.z - a * s + b * c,
      dx = x - o.s.p.x,
      dz = z - o.s.p.z,
      d = hypot(dx, dz),
      along = dx * s + dz * c,
      side = dx * c - dz * s;
    o.late += dt;
    if (f.speed < 0.2 && d < 1.2) return { want: 0, yaw: d < 0.7 && abs(turn(f.yaw - o.s.body.yaw)) > 0.25 ? f.yaw : o.s.body.yaw };
    if (d > 9 || (f.speed < 0.2 && d > 1.2)) return { want: clamp(f.speed + (d - 1) * 0.45, 1.2, PACE.gallop), yaw: atan2(dx, dz) };
    return {
      want: clamp(f.speed + along * 0.55, along < -3 ? 0 : min(1, f.speed), PACE.gallop),
      yaw: f.yaw + clamp(side * 0.16, -0.5, 0.5) / max(1, f.speed / 5),
    };
  }
}
