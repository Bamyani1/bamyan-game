import * as THREE from 'three';
import type { Person } from '../../../actors/person';
import type { Rig } from '../../../actors/rig';
import type { NpcModel, V3 } from '../../../core/types';
import type { Posed } from '../../chapter2/carry';
import { Cord } from '../../chapter2/rope';
import type { Run } from '../../run';
/** Many people behind one rope, without path search: the leader's own footsteps are the way, and everybody walks where the one in front of him walked. */
type P2 = { x: number; z: number };
const { sin, cos, min, max, hypot, atan2, exp } = Math,
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  flat = (a: P2, b: P2) => hypot(a.x - b.x, a.z - b.z);
/** A way as points with their distance from its beginning. */
export class Way {
  private p: { x: number; z: number; l: number }[] = [];
  constructor(pts: [number, number][] = []) {
    for (const [x, z] of pts) this.add(x, z, 0);
  }
  get length() {
    return this.p.at(-1)?.l ?? 0;
  }
  get start(): P2 {
    return this.p[0];
  }
  get end(): P2 {
    return this.p[this.p.length - 1];
  }
  add(x: number, z: number, least = 0.4) {
    const q = this.p.at(-1),
      d = q ? hypot(x - q.x, z - q.z) : 0;
    if (q && d <= least) return;
    this.p.push({ x, z, l: q ? q.l + d : 0 });
  }
  at(s: number, o: P2 = { x: 0, z: 0 }): P2 {
    const p = this.p;
    let a = 0,
      b = p.length - 1;
    if (s <= 0 || b < 1) {
      o.x = p[0].x;
      o.z = p[0].z;
      return o;
    }
    if (s >= p[b].l) {
      o.x = p[b].x;
      o.z = p[b].z;
      return o;
    }
    while (b - a > 1) {
      const c = (a + b) >> 1;
      if (p[c].l <= s) a = c;
      else b = c;
    }
    const f = (s - p[a].l) / (p[b].l - p[a].l);
    o.x = p[a].x + (p[b].x - p[a].x) * f;
    o.z = p[a].z + (p[b].z - p[a].z) * f;
    return o;
  }
}
export interface Who {
  model: NpcModel;
  look: number;
  name: string;
}
/** rest: sits at his place; stand: waits on his feet; line: on the rope; off: walks from the rope to his place; gone: where nobody has to draw him. */
export type Does = 'rest' | 'stand' | 'line' | 'off' | 'gone';
export interface Soul {
  i: number;
  n: Person;
  band: number;
  does: Does;
  /** metres along the way */ s: number;
  home: { x: number; z: number; yaw: number };
  low: boolean;
  lag: number;
  clip: string | null;
  grip: number;
}
const GAP = 1.15,
  PACE = 3.3,
  _p = { x: 0, z: 0 },
  _a = V(),
  _b = V(),
  UP = V(0, 1, 0),
  HANDS = 96;
export class Lead {
  folk: Soul[] = [];
  way = new Way();
  /** down on the ground, all who are on the rope */ halt = false;
  /** how fast they go hand over hand, m/s */ pace = PACE;
  /** places where nobody stops, not even when told to: the middle of a road */ open: (p: P2) => boolean = () => false;
  onThere: (s: Soul) => void = () => {};
  private head: (() => V3 | null) | null = null;
  /** metres from him to the first of them */ back = 1.7;
  private cord: Cord;
  private pts = Array.from({ length: HANDS }, () => V());
  private hold: (() => V3) | null = null;
  private tied: { a: V3; b: V3 | (() => V3) } | null = null;
  private t = 0;
  /** 0..1, how hard the wind blows */ wind = 0.5;
  constructor(
    private m: Run,
    who: Who[],
    bands: number[],
  ) {
    const g = m.g;
    let k = 0,
      left = bands[0];
    who.forEach((w, i) => {
      if (left-- <= 0) {
        k++;
        left = (bands[k] ?? 99) - 1;
      }
      const n = m.person(
        'soul' + i,
        w.model,
        w.name,
        { x: g.player.position.x, z: g.player.position.z, y: g.player.position.y, yaw: 0 },
        { look: w.look },
      ) as unknown as Person;
      const s: Soul = { i, n, band: k, does: 'rest', s: 0, home: { x: 0, z: 0, yaw: 0 }, low: false, lag: 0, clip: null, grip: 0 };
      n.brain = (dt) => this.walk(s, dt);
      n.act = (r, dt) => this.hand(s, r, dt);
      this.folk.push(s);
    });
    this.cord = new Cord(g, HANDS, 0.012);
    this.cord.o.visible = false;
    m.each((dt) => this.update(dt), true);
    m.after(() => {
      this.cord.end();
      this.take(null);
    });
  }
  get line() {
    return this.folk.filter((s) => s.does === 'line');
  }
  /** Everybody of these at his place at once, sitting low. */
  settle(list: Soul[], home: (i: number) => { x: number; z: number; yaw: number }) {
    list.forEach((s, i) => {
      s.home = home(i);
      s.does = 'rest';
      s.n.root.visible = true;
      this.put(s, s.home.x, s.home.z, s.home.yaw);
    });
  }
  put(s: Soul, x: number, z: number, yaw: number) {
    const n = s.n;
    n.position.set(x, this.m.g.world.floorAt(x, z), z);
    n.yaw = yaw;
    n.floor = null;
  }
  /** All of them on the rope behind `head`, already standing along `trail`, which ends at his feet. */
  follow(head: () => V3, trail: [number, number][]) {
    this.way = new Way(trail);
    this.head = head;
    this.halt = false;
    this.tied = null;
    let s = this.way.length - this.back;
    for (const q of this.folk) {
      if (q.does === 'gone') continue;
      q.does = 'line';
      q.s = s;
      s -= GAP;
    }
  }
  /** The same people, where they stand now, take the rope behind him one after the other. */
  gather(head: () => V3) {
    const p = head();
    this.way = new Way([[p.x, p.z]]);
    this.head = head;
    this.halt = false;
    this.tied = null;
    let s = -0.6;
    for (const q of [...this.folk].filter((o) => o.does !== 'gone').sort((a, b) => flat(a.n.position, p) - flat(b.n.position, p))) {
      q.does = 'line';
      q.s = s;
      s -= GAP;
    }
  }
  /** Out of sight, in a cave or lost in the dust. */
  hide(s: Soul) {
    s.does = 'gone';
    s.n.root.visible = false;
  }
  /** Somebody else says where he goes, and here he is back among them. */
  lend(s: Soul) {
    s.does = 'stand';
    this.pose(s, null);
    s.n.faceTo(null);
    s.n.brain = null;
  }
  join(s: Soul, home: { x: number; z: number; yaw: number }) {
    s.n.follow(null);
    s.n.brain = (dt) => this.walk(s, dt);
    s.home = home;
    s.does = 'off';
  }
  /** They are not needed any more. */
  end() {
    this.take(null);
    this.head = this.tied = null;
    for (const s of this.folk) {
      s.n.remove();
      this.m.people.delete('soul' + s.i);
    }
    this.folk = [];
  }
  /** He lets go: those behind him walk on to the end of his way. */
  release() {
    this.head = null;
  }
  /** A rope between two places, along a way: while he still carries its end, or when it is tied. */
  rope(way: Way, a: V3, b: V3 | (() => V3)) {
    this.way = way;
    this.tied = { a, b };
    this.head = null;
  }
  /** One group goes along the tied rope. `home`: where each of them sits down at the other end. */
  send(band: number, home: (i: number) => { x: number; z: number; yaw: number }) {
    let s = -0.4;
    const last = this.line.reduce((k, q) => min(k, q.s), 99);
    if (last < 2) s = last - 2.4;
    for (const q of this.folk
      .filter((o) => o.band === band && o.does === 'rest')
      .sort((a, b) => flat(a.n.position, this.way.start) - flat(b.n.position, this.way.start))) {
      q.home = home(q.i);
      q.does = 'line';
      q.s = s;
      s -= GAP;
    }
  }
  /** His hand on the rope; null gives it back. */
  take(at: (() => V3) | null) {
    const P0 = this.m.g.player as unknown as { crouching: boolean },
      P = this.m.g.player as unknown as Posed;
    if (!!at === !!this.hold) return;
    this.hold = at;
    let w = 0;
    if (!at) {
      P.pose = null;
      const r = P.rig;
      if (r) r.palms[0].w = r.palms[1].w = 0;
      return;
    }
    P.pose = (r, dt) => {
      w = min(1, w + dt * 3);
      grab(r, w, false, P0.crouching);
    };
  }
  /** Where his fist is. */
  fist(o = V()) {
    const P = this.m.g.player,
      r = (P as unknown as Posed).rig;
    return r ? r.root.localToWorld(r.palm(1, o)) : o.copy(P.position).setY(P.position.y + 1);
  }
  private walk(s: Soul, dt: number) {
    const n = s.n,
      p = n.position;
    n.through = 0.5;
    if (s.does === 'gone' || s.does === 'stand') {
      n.ts = 0;
      this.pose(s, null);
      return;
    }
    if (s.does === 'rest' || s.does === 'off') {
      const d = flat(p, s.home);
      if (d > 0.35 && s.does === 'off') {
        this.pose(s, null);
        n.tx = s.home.x;
        n.tz = s.home.z;
        n.ts = min(2.4, 0.5 + d * 1.5);
        return;
      }
      if (s.does === 'off') s.does = 'rest';
      n.ts = 0;
      this.pose(s, s.i % 3 ? 'crouch_idle' : 'sit_ground');
      n.faceTo(_a.set(p.x + sin(s.home.yaw), p.y + 1, p.z + cos(s.home.yaw)));
      return;
    }
    n.faceTo(null);
    const over = this.head ? this.way.length - this.back : this.way.length + 1,
      front = this.front(s),
      goal = min(over, front - GAP);
    if (this.halt !== s.low) {
      if ((s.lag -= dt) < 0) {
        s.low = this.halt;
        s.lag = 0.1 + ((s.i * 37) % 10) * 0.05;
      }
    }
    this.way.at(max(0, s.s), _p);
    const free = s.s > 0 && this.open(_p),
      stop = s.low && !free,
      v = stop ? 0 : max(0, min(this.pace * (free && s.low ? 1.35 : 1), (goal - s.s) * 1.7));
    s.s += v * dt;
    if (!this.head && s.s > this.way.length - 0.7) {
      s.does = 'off';
      this.onThere(s);
      return;
    }
    if (s.s < 0 && this.tied) {
      /* not his turn yet */ n.ts = 0;
      this.pose(s, 'crouch_idle');
      return;
    }
    this.way.at(max(0, s.s), _p);
    const off = hypot(_p.x - p.x, _p.z - p.z);
    if (stop && off < 0.8) {
      n.ts = 0;
      this.pose(s, 'crouch_idle');
      return;
    }
    this.pose(s, null);
    if (off < 0.3 && v < 0.15) {
      n.ts = 0;
      return;
    }
    this.way.at(max(0, s.s) + 0.7, _p);
    n.tx = _p.x;
    n.tz = _p.z;
    n.ts = min(4.4, v + max(0, off - 0.25) * 1.6);
  }
  /** How far the one before him is. */
  private front(s: Soul) {
    let k = 1e9;
    for (const q of this.folk) if (q !== s && q.does === 'line' && q.s > s.s && q.s < k) k = q.s;
    return k;
  }
  private pose(s: Soul, clip: string | null) {
    if (s.clip === clip) return;
    s.clip = clip;
    void s.n.play(clip, clip ? { loop: true } : undefined);
  }
  private hand(s: Soul, r: Rig, dt: number) {
    const on = s.does === 'line' && s.s > -0.3;
    s.grip += ((on ? 1 : 0) - s.grip) * (1 - exp(-6 * dt));
    if (s.grip < 0.01 && r.palms[1].w < 0.01) return;
    grab(r, s.grip, s.i % 3 === 1 && on && !s.low && this.wind > 0.45, s.clip === 'crouch_idle');
  }
  /** He wants to go, but they stand and sit all round him: for a moment they let him through. */
  private room(dt: number) {
    const g = this.m.g,
      P = g.player,
      shut = P.state === 'foot' && hypot(g.input.move.x, g.input.move.y) > 0.4 && hypot(P.velocity.x, P.velocity.z) < 0.5;
    this.shut = shut ? this.shut + dt : 0;
    if (this.shut > 0.35) this.pass = 1.6;
    this.pass -= dt;
    for (const s of this.folk) (s.n as unknown as { yields?: boolean }).yields = this.pass > 0;
  }
  private shut = 0;
  private pass = 0;
  private update(dt: number) {
    this.room(dt);
    this.t += dt;
    const h = this.head?.();
    if (h) this.way.add(h.x, h.z);
    const o = this.cord.o,
      W = this.m.g.world,
      pts = this.pts,
      sway = (i: number) => sin(this.t * 2.6 + i * 0.7) * 0.05 * this.wind;
    let n = 0;
    const put = (p: V3) => {
      if (n < HANDS) pts[n++].copy(p);
    };
    if (h) {
      const l = this.line.filter((s) => s.s > -0.3).sort((a, b) => b.s - a.s);
      put(this.fist(_a));
      let last = _b.copy(_a).clone();
      for (const s of l) {
        const p = palm(s.n, V()),
          y = min(0.22, 0.05 + last.distanceTo(p) * 0.05);
        for (const f of [0.33, 0.67]) {
          _a.lerpVectors(last, p, f);
          _a.y -= y;
          _a.x += sway(n);
          put(_a);
        }
        put(p);
        last = p;
      }
    } else if (this.tied) {
      const { a, b } = this.tied,
        e = typeof b === 'function' ? b() : b,
        L = max(1, this.way.length),
        l = this.line.filter((s) => s.s > 0.6 && s.s < L - 0.6),
        N = HANDS - 2;
      put(a);
      for (let i = 1; i < N; i++) {
        const s = (i / N) * L;
        this.way.at(s, _p);
        let y = 0.3 + 0.6 * max(exp(-s / 2.5), exp(-(L - s) / 2.5)),
          k = 0;
        for (const q of l) k = max(k, 1 - Math.abs(q.s - s) / 1.6);
        _a.set(_p.x + sway(i), W.heightAt(_p.x, _p.z) + y + (0.95 - y) * max(0, k) * 0.9, _p.z + sway(i + 9));
        if (k > 0) {
          const q = l.reduce((c, d) => (Math.abs(d.s - s) < Math.abs(c.s - s) ? d : c));
          palm(q.n, _b);
          _a.lerp(_b, max(0, k - 0.35) * 1.5);
        }
        put(_a);
      }
      put(e);
    }
    o.visible = n > 1;
    if (o.visible) {
      while (n < HANDS) ((pts[n].copy(pts[n - 1]).y -= 0.0001), n++);
      this.cord.set(pts);
    }
  }
}
/** The fist of somebody on the rope; far off his side is enough. */
function palm(n: Person, o: V3) {
  const r = n.rig;
  if (r && n.camD < 30) return r.root.localToWorld(r.palm(1, o));
  return o.set(n.position.x - cos(n.yaw) * 0.24, n.position.y + 0.9, n.position.z + sin(n.yaw) * 0.24);
}
/** The right hand round the rope at the hip; `shield`: the other arm before the eyes. */
function grab(r: Rig, w: number, shield: boolean, low: boolean) {
  const [l, k] = r.palms;
  k.p.x = -0.24;
  k.p.z = 0.3;
  k.p.y += ((low ? 0.6 : 0.96) - k.p.y) * (w < 0.1 ? 1 : 0.15);
  k.f.set(0.35, 0.1, 0.93).normalize();
  k.n.set(0.93, -0.1, -0.35).normalize();
  k.dir = 0.8;
  k.grip = 0.95;
  k.w = w;
  const to = shield ? w : 0;
  l.w += (to - l.w) * 0.12;
  if (l.w < 0.01) {
    l.w = 0;
    return;
  }
  l.p.set(-0.02, 1.6, 0.27);
  l.f.set(-0.95, 0.15, 0.1).normalize();
  l.n.set(-0.1, 0, -1);
  l.dir = 0.8;
  l.grip = 0.15;
}
/** Places round a stone, on the side of `yaw`, in rows. */
export const nest = (x: number, z: number, yaw: number) => (i: number) => {
  const row = i % 3,
    k = (i / 3) | 0,
    a = yaw + (k - 3.5) * 0.34 + row * 0.13,
    r = 2.2 + row * 1.25;
  return { x: x + sin(a) * r, z: z + cos(a) * r, yaw: atan2(-sin(a), -cos(a)) };
};
export { flat, UP };
