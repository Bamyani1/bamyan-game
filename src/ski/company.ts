/** The others on the mountain: they go up on the rope and come down in their own time, and race against the hero. */
import * as THREE from 'three';
import type { Person } from '../actors/person';
import type { Game } from '../core/types';
import type { Glide } from './glide';
import type { Lift } from './lift';
import { CUT, HALF, chase, course, type Chase, type Pass, type Way } from './mind';
import type { Look } from './gear';
import { Skier } from './other';

export interface Entry extends Chase {
  who: Person;
  look: Look;
  /** m/s when nobody races */ free: number;
  lane: number;
}
interface One extends Entry {
  s: Skier;
  /** seconds he still stands about */ rest: number;
  /** seconds he needed in the race, 0: still under way */ home: number;
  /** gates behind him, and seconds he lost at them */ gate: number;
  lost: number;
}
/** What it has to know of the hero (index.ts). */
export interface Me {
  readonly glide: Glide;
  readonly up: number | null;
  struck(v: number): void;
}
/** seconds that a missed gate costs */ export const MISS = 2;
/** metres before the end of the run where they turn to the lift; where they take hold of its rope; from one to the next on it */ const TURN = 26,
  HOLD = 17,
  ROOM = 9,
  /** two people keep so far apart; metres from one place at the start to the next */ BODY = 0.95,
  START = 2.8,
  NEVER = 1e9;
const a = new THREE.Vector3();

export class Company {
  private list: One[];
  racing = false;
  private way: Way;
  private better = 0;
  private passes: Pass[] = [];
  /** seconds since the word */ t = 0;
  constructor(
    g: Game,
    /** the run beside the lift */ private home: Way,
    private lift: Lift,
    private me: Me,
    entries: Entry[],
  ) {
    this.way = home;
    this.list = entries.map((q) => ({ ...q, s: new Skier(g, q.who, home, { pace: q.free, sway: 4.5, long: 70, lane: q.lane }, q.look), rest: 0, home: 0, gate: 0, lost: 0 }));
  }
  get bodies() {
    return this.list.map((o) => o.s.glide);
  }
  /** Down in his own time again. */
  private easy(o: One) {
    Object.assign(o.s.mind.style, { pace: o.free, sway: 4.5, lane: o.lane });
    o.s.mind.course = null;
  }
  /** One on the rope, one on the run, one at the top. */
  spread() {
    this.racing = false;
    this.way = this.home;
    this.list.forEach((o, i) => {
      this.easy(o);
      o.s.mind.way = this.way;
      if (i % 3 === 0) return o.s.grab(this.lift, this.lift.len * 0.33);
      const top = i % 3 === 1,
        p = this.way.at(top ? 13 : this.way.len * 0.42, top ? 5 : 2);
      o.s.put(p.x, p.z, p.yaw);
      o.s.does = top ? 'wait' : 'down';
      o.rest = 9;
    });
  }
  /** They stand at the foot of a run without a lift. */ get away() {
    return this.way !== this.home;
  }
  /** Side by side at the top of a run, he between them. Gives the hero's place. `better`: m/s that they are faster than at first. */
  line(way: Way, passes: Pass[], better: number) {
    this.racing = false;
    this.way = way;
    this.t = 0;
    this.better = better;
    this.passes = passes;
    const from = (this.list.length * START) / 2,
      mine = this.list.length >> 1;
    this.list.forEach((o, i) => {
      const p = way.at(6, from - (i < mine ? i : i + 1) * START);
      o.s.mind.way = way;
      o.s.put(p.x, p.z, p.yaw);
      o.s.does = 'wait';
      o.rest = NEVER;
      o.home = o.gate = o.lost = 0;
      Object.assign(o.s.mind.style, { pace: o.race + better, sway: 0, lane: o.lane * 0.2 });
      o.s.mind.course = (s) => course(passes, s) * CUT;
    });
    return way.at(6, from - mine * START);
  }
  go() {
    this.racing = true;
    this.list.forEach((o, i) => (o.rest = 0.12 + 0.13 * i));
  }
  /** The hero's place, from 1, while he is `at` metres down the run and has lost `lost` seconds. */
  place(at: number, lost: number) {
    const v = Math.max(8, this.me.glide.speed);
    return 1 + this.list.filter((o) => o.home || o.s.mind.s - o.lost * v > at - lost * v).length;
  }
  /** His place at the end, with all he lost. Null: somebody can still be faster. */
  final(time: number) {
    if (this.t < time && this.list.some((o) => !o.home)) return null;
    return 1 + this.list.filter((o) => o.home && o.home < time).length;
  }
  rest() {
    this.racing = false;
    for (const o of this.list) if (!o.home) this.easy(o);
  }
  /** `finish`: metres down the run where the last gate stands; `at`: how far down the hero is. */
  update(dt: number, finish: number, at: number) {
    const { way, lift, me } = this;
    if (this.racing) this.t += dt;
    for (const o of this.list) {
      const { s } = o,
        G = s.glide,
        M = s.mind,
        near = [me.glide, ...this.list.filter((q) => q !== o && q.s.up === null).map((q) => q.s.glide)];
      if (this.racing && !o.home) this.race(o, finish, at);
      if (s.does === 'wait' && s.up === null && (o.rest -= dt) < 0) s.does = 'down';
      else if (s.does === 'down' && M.s > way.len - TURN) {
        s.does = this.away ? 'wait' : 'lift';
        o.rest = NEVER;
      }
      let to: { x: number; z: number } | null = null;
      if (s.does === 'lift' && s.up === null) {
        const p = lift.spot(HOLD, 0, a, true),
          w = lift.way(HOLD),
          x = p.x + Math.cos(w) * 1.1,
          z = p.z - Math.sin(w) * 1.1,
          d = Math.hypot(x - G.p.x, z - G.p.z);
        if (d > 1.3) to = G.speed < 5 ? { x, z } : null;
        else if ([me.up, ...this.list.map((q) => q.s.up)].every((q) => q === null || Math.abs(q - HOLD) > ROOM)) s.grab(lift);
      } else if (s.up !== null && s.up > lift.len - 7) {
        s.let();
        s.does = 'wait';
        s.face = way.at(20, 0).yaw;
        o.rest = 5 + Math.random() * 9;
      }
      s.tick(dt, near, to);
      for (const q of near) this.apart(G, q, s.up !== null);
    }
  }
  private race(o: One, finish: number, at: number) {
    const M = o.s.mind,
      p = this.passes[o.gate];
    M.style.pace = chase(o, M.s, at, finish, this.better);
    if (p && M.s > p.s) {
      o.gate++;
      if (Math.abs(M.x - p.x) > HALF) o.lost += MISS;
    }
    if (M.s < finish) return;
    o.home = this.t + o.lost;
    this.easy(o);
  }
  /** Nobody goes through anybody: shoulder to shoulder they push each other aside. */
  private apart(A: Glide, B: Glide, fixed: boolean) {
    const dx = B.p.x - A.p.x,
      dz = B.p.z - A.p.z,
      d = Math.hypot(dx, dz);
    if (d > BODY || Math.abs(A.p.y - B.p.y) > 1.6) return;
    const x = d > 0.01 ? dx / d : 1,
      z = d > 0.01 ? dz / d : 0,
      mine = B === this.me.glide,
      held = mine && this.me.up !== null,
      k = fixed ? 1 : held ? 0 : 0.5,
      into = (A.v.x - B.v.x) * x + (A.v.z - B.v.z) * z;
    B.p.x += x * (BODY - d) * k;
    B.p.z += z * (BODY - d) * k;
    A.p.x -= x * (BODY - d) * (1 - k);
    A.p.z -= z * (BODY - d) * (1 - k);
    if (into <= 0) return;
    B.v.x += x * into * k;
    B.v.z += z * into * k;
    A.v.x -= x * into * (1 - k);
    A.v.z -= z * into * (1 - k);
    if (mine) this.me.struck(into);
  }
  off() {
    for (const o of this.list) o.s.off();
    this.list = [];
  }
}
