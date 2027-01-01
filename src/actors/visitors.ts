/** People who come to buy in a market of a city of tiles: along the roofed lanes of a sarai (its `halls`) and down a bazaar road that no car takes. They look at the goods, ask, and go on; behind the tables in the road stand their sellers. They are part of the usual number, never more: `room` is what the rest of the street leaves free for them. */
import * as THREE from 'three';
import type { Game, NpcModel } from '../core/types';
import type { Ambient, Soul } from './ambient';
import type { Front } from '../world/town/fronts';
import type { Hall } from '../world/town/rooms/halls';
import type { Step } from './folk';
import { give } from './loads';
import { here } from '../city';

/** most of them in the lanes while the hero is inside, while he is before the door, and along the road */
const INSIDE = 34,
  BEFORE = 10,
  ROAD = 34,
  NEAR = 52,
  /** behind tables further away than a few steps, at most */ SELLERS = 26,
  /** where he stands before a stall */ OFF = 0.62;
const MEN: NpcModel[] = ['man_a', 'man_b', 'man_c', 'elder_man'],
  WOMEN: NpcModel[] = ['woman_a', 'woman_b', 'woman_c'];
const R = Math.random,
  pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];
/** A lane from end to end, in a frame along its walls; its pieces come as single halls. */
interface Lane {
  ax: number;
  az: number;
  y: number;
  u0: number;
  u1: number;
  v0: number;
  v1: number;
  /** lanes that cross it */ to: Lane[];
}
const local = (q: { ax: number; az: number }, x: number, z: number): [number, number] => [x * q.ax + z * q.az, z * q.ax - x * q.az],
  world = (q: { ax: number; az: number }, u: number, v: number): [number, number] => [u * q.ax - v * q.az, u * q.az + v * q.ax],
  holds = (l: Lane, u: number, v: number, pad = 0) => u > l.u0 - pad && u < l.u1 + pad && v > l.v0 - pad && v < l.v1 + pad,
  long = (l: Lane) => l.v1 - l.v0 > l.u1 - l.u0;
export class Visitors {
  /** places kept for those who are still to come */ room = 0;
  /** open shops next to him that wait for their keepers: they come before those who walk by */ posts = 0;
  /** he is so far inside that the street outside does not count */ deep = false;
  /** a market is close by */ near = false;
  private t = 0;
  private seen: Hall[] | undefined;
  private lanes: Lane[] = [];
  private door: [number, number] = [0, 0];
  private roads: number[] | null = null;
  private list = new Map<Soul, 'lane' | 'road'>();
  private sellers = new Map<string, Soul>();
  constructor(
    private g: Game,
    private amb: Ambient,
  ) {}
  /** In a roofed lane, `pad` metres from its walls. */
  roofed(x: number, z: number, pad = 0) {
    return this.lanes.some((l) => holds(l, ...local(l, x, z), -pad));
  }
  /** Somebody of the lanes: he walks in them or keeps a stall there. */
  inner(s: Soul) {
    const f = this.amb.folk.front(s);
    return f ? this.stall(f) : this.roofed(s.p.position.x, s.p.position.z, -0.4);
  }
  /** A stall whose front is on a roofed lane. */
  stall(f: Front) {
    return this.roofed(...this.before(f, f.u.w / 2));
  }
  private before(f: Front, x: number, z = OFF) {
    return this.amb.folk.fronts!.at(f.u, x, z);
  }
  private map() {
    const H = this.g.world.halls;
    if (H === this.seen) return;
    this.seen = H;
    this.lanes = [];
    const same = (a: number, b: number) => Math.abs(a - b) < 0.05;
    for (const h of H ?? []) {
      if (h.group !== 'sarai') continue;
      this.door = [h.door[0], h.door[2]];
      const [u, v] = local(h, h.x, h.z),
        q: Lane = { ax: h.ax, az: h.az, y: h.y, u0: u - h.w / 2, u1: u + h.w / 2, v0: v - h.d / 2, v1: v + h.d / 2, to: [] },
        o = this.lanes.find((l) => (same(l.u0, q.u0) && same(l.u1, q.u1) && (same(l.v1, q.v0) || same(l.v0, q.v1))) || (same(l.v0, q.v0) && same(l.v1, q.v1) && (same(l.u1, q.u0) || same(l.u0, q.u1))));
      if (!o) this.lanes.push(q);
      else {
        o.u0 = Math.min(o.u0, q.u0);
        o.u1 = Math.max(o.u1, q.u1);
        o.v0 = Math.min(o.v0, q.v0);
        o.v1 = Math.max(o.v1, q.v1);
      }
    }
    for (const a of this.lanes)
      for (const b of this.lanes) if (a !== b && a.u0 < b.u1 + 0.1 && b.u0 < a.u1 + 0.1 && a.v0 < b.v1 + 0.1 && b.v0 < a.v1 + 0.1) a.to.push(b);
  }
  private at(x: number, z: number, pad = 0.5) {
    return this.lanes.find((l) => holds(l, ...local(l, x, z), pad));
  }
  /** Corners on the way from one place in the lanes to another, a little to one side so that people pass each other. */
  private way(a: [number, number], b: [number, number], side: number): [number, number][] {
    const from = this.at(...a),
      to = this.at(...b);
    if (!from || !to || from === to) return [];
    const back = new Map<Lane, Lane | null>([[from, null]]),
      q = [from];
    for (const l of q) for (const n of l.to) if (!back.has(n)) {
      back.set(n, l);
      q.push(n);
    }
    const out: [number, number][] = [];
    for (let l = to, p = back.get(l); p; l = p, p = back.get(l)) {
      const up = long(l) ? l : p,
        over = up === l ? p : l;
      out.unshift(world(l, (up.u0 + up.u1) / 2 + side, (over.v0 + over.v1) / 2 + side));
    }
    return out;
  }
  update(dt: number, want: number, free: boolean) {
    if ((this.t -= dt) > 0) return;
    this.t = this.amb.arriving ? 0.1 : 0.4;
    this.map();
    const A = this.amb,
      P = this.g.player.position,
      F = A.folk.fronts;
    this.roads ??= !here.bazaars ? [] : this.g.world.roads.flatMap((r, i) => (r.cls === 'pedestrian' ? [i] : []));
    for (const s of this.list.keys()) if (!A.souls.includes(s) || (this.list.get(s) === 'road' && s.job === 'walk' && s.road >= 0 && !this.roads.includes(s.road))) this.list.delete(s);
    this.room = this.posts = 0;
    this.deep = this.near = false;
    if (!free || !F || A.day.late() || (!this.lanes.length && !this.roads.length)) return;
    const inside = this.roofed(P.x, P.z, -0.3),
      gap = Math.min(...this.lanes.map((l) => {
        const [u, v] = local(l, P.x, P.z);
        return Math.hypot(Math.max(l.u0 - u, 0, u - l.u1), Math.max(l.v0 - v, 0, v - l.v1));
      }), 1e9),
      by = F.list.filter((f) => Math.abs(f.u.x - P.x) < NEAR && Math.abs(f.u.z - P.z) < NEAR),
      stalls = by.filter((f) => this.stall(f)),
      street = by.filter((f) => !stalls.includes(f)),
      open = (l: Front[]) => l.filter((f) => f.k < 0.05 && F.open(f)),
      busy = (l: Front[]) => (l.length ? Math.min(1, (open(l).length / l.length) * 1.15) : 0) * Math.min(1, want / 80);
    this.deep = inside && Math.hypot(P.x - this.door[0], P.z - this.door[1]) > 22;
    const spots = this.deep ? [] : this.places(P);
    this.near = gap < NEAR || spots.length > 0;
    const n = { lane: 0, road: 0 };
    for (const [s, k] of this.list) if (Math.hypot(s.p.position.x - P.x, s.p.position.z - P.z) < NEAR + 12) n[k]++;
    const lane = gap < NEAR ? Math.round((inside ? INSIDE : BEFORE) * busy(stalls)) - n.lane : 0,
      road = spots.length ? Math.round(ROAD * Math.min(1, spots.length / 12) * busy(street)) - n.road : 0;
    this.room = Math.max(0, lane) + Math.max(0, road);
    if (this.near) {
      const all = open(this.deep ? stalls : by).filter((f) => Math.hypot(f.u.x - P.x, f.u.z - P.z) < 34).length,
        here = A.souls.filter((s) => s.job === 'shop' && (!this.deep || this.inner(s))).length;
      this.posts = Math.max(0, Math.min(this.deep ? 40 : 28, all) - here);
    }
    /* a market on open ground does not ask the shops round it */ const hour = this.g.sky.time,
      field = here.markets?.some(({ p }) => Math.hypot(Math.max(Math.min(p[0], p[2]) - P.x, 0, P.x - Math.max(p[0], p[2])), Math.max(Math.min(p[1], p[3]) - P.z, 0, P.z - Math.max(p[1], p[3]))) < NEAR);
    let set = 0;
    if (field && hour > 7.5 && hour < 20.5) for (const l of this.g.world.live.all('tables')) for (let q = 0; q < l.length; q += 4) set += +(Math.hypot(l[q] - P.x, l[q + 2] - P.z) < NEAR);
    /* put down in the middle of it: its people are there at once */ this.fresh = set > 6 && !this.stands ? 4 : this.fresh - 0.4;
    this.stands = set;
    if (set) {
      /* its sellers and their customers come before those who only walk by */ this.near = true;
      this.posts += Math.max(0, Math.round(Math.min(set, SELLERS) * 1.6) - A.souls.filter((s) => s.job === 'stand').length);
    }
    if (field ? set : busy(street) > 0.3) this.tables(P, want);
    else if (!this.deep)
      for (const [q, s] of this.sellers) {
        this.sellers.delete(q);
        if (A.souls.includes(s) && s.job === 'stand') A.folk.stroll(s);
      }
    const ready = open(stalls);
    for (let i = 0, c = A.arriving ? 14 : 2; i < 40 && c > 0 && this.room > 0 && A.souls.length < want; i++)
      if (lane > 0 && (road <= 0 || R() < 0.4) ? this.enter(P, ready) : road > 0 && this.come(P, pick(spots))) c--;
    for (const [s, k] of [...this.list])
      if (k === 'lane' && s.job === 'walk' && !s.steps && !s.p.down && !s.p.fleeing) {
        const next = R() < 0.8 ? this.trip(s.p.position.x, s.p.position.z, open(stalls)) : [];
        if (next.length && this.at(s.p.position.x, s.p.position.z)) this.go(s, next, 0);
        else this.leave(s);
      } else if (k === 'road' && s.job === 'walk' && !s.steps && !s.dest && !s.goal && s.p.camD < 80 && R() < 0.03) this.stop(s, open(street), open(stalls));
  }
  private sees(x: number, y: number, z: number) {
    return !this.amb.arriving && !this.amb.unseen(x, y, z);
  }
  private crowded(x: number, z: number, r = 1.1) {
    return this.amb.souls.some((s) => Math.hypot(s.p.position.x - x, s.p.position.z - z) < r);
  }
  /** Points of the bazaar roads round him: road and point. */
  private places(P: THREE.Vector3) {
    const o: [number, number][] = [];
    for (const i of this.roads!) {
      const p = this.g.world.roads[i].p;
      for (let k = 0; k + 5 < p.length; k += 3) if (Math.abs(p[k] - P.x) < NEAR && Math.abs(p[k + 2] - P.z) < NEAR) o.push([i, k]);
    }
    return o;
  }
  /** Somebody who came for the market. */
  mine(s: Soul) {
    return this.list.has(s) || s.job === 'shop' || s.job === 'stand';
  }
  private who(): NpcModel {
    return this.amb.model(R() < 0.36 ? WOMEN : MEN);
  }
  private load(s: Soul) {
    const u = R();
    if (u < 0.34) give(s.p, 'bag');
    else if (u < 0.4 && !s.p.model.startsWith('woman') && s.p.model !== 'elder_man') give(s.p, 'sack');
    /* kept when he goes over to a plan and back */ if (u < 0.4 && s.p.act) s.bag = s.p.act;
  }
  /** One or two people in the lanes. */
  private enter(P: THREE.Vector3, L: Front[]) {
    const l = pick(this.lanes),
      A = this.amb;
    if (!l || !L.length) return false;
    const m = 0.75,
      [x, z] = world(l, l.u0 + m + R() * (l.u1 - l.u0 - 2 * m), l.v0 + m + R() * (l.v1 - l.v0 - 2 * m)),
      d = Math.hypot(x - P.x, z - P.z);
    if (d < 4 || d > NEAR || this.crowded(x, z) || this.sees(x, l.y, z) || A.solid(x, z)) return false;
    const trip = this.trip(x, z, L),
      two = R() < 0.4 ? 2 : 1,
      m1 = this.who();
    for (let i = 0; i < two; i++) {
      const s = A.add('walk', i ? A.model(m1.startsWith('woman') ? WOMEN : MEN) : m1, x + i * 0.5 * l.ax, z + i * 0.5 * l.az, R() * 6.283, { t: 200 });
      s.p.position.y = s.p.floor = l.y;
      this.load(s);
      this.list.set(s, 'lane');
      this.go(s, trip, i);
    }
    return true;
  }
  /** The stalls he wants to see, one after another. */
  private trip(x: number, z: number, L: Front[]) {
    const o: Front[] = [];
    for (let i = 2 + Math.floor(R() * 4), X = x, Z = z; i > 0; i--) {
      const f = pick(L.filter((q) => !o.includes(q) && Math.hypot(q.u.x - X, q.u.z - Z) < 26));
      if (!f) break;
      o.push(f);
      X = f.u.x;
      Z = f.u.z;
    }
    return o;
  }
  private go(s: Soul, trip: Front[], i: number) {
    const F = this.amb.folk,
      side = (R() < 0.5 ? -1 : 1) * (0.25 + R() * 0.3),
      steps: Step[] = i ? [F.wait(0.5)] : /* not all of them set off at once */ [F.wait(R() * 4)];
    let a: [number, number] = [s.p.position.x, s.p.position.z];
    const walk = (to: [number, number]) => {
      for (const c of [...this.way(a, to, side), to]) steps.push(F.walk(s, c[0], c[1], c === to ? 0.2 : 0.5));
      a = to;
    };
    for (const f of trip) {
      walk(this.before(f, this.beside(f, i)));
      steps.push(...this.look(s, f));
    }
    F.plan(s, [...steps, this.over(s)]);
  }
  /** The plan ends here: he waits for the next one, which update() gives him. */
  private over(s: Soul): Step {
    return this.amb.folk.run(() => void (s.rest = 1.2));
  }
  private leave(s: Soul) {
    const F = this.amb.folk,
      a: [number, number] = [s.p.position.x, s.p.position.z],
      l = this.lanes.find((q) => holds(q, ...local(q, ...this.door), 1));
    if (!l) return F.stroll(s);
    const [u, v] = local(l, ...this.door),
      mid = (l.v0 + l.v1) / 2,
      out = Math.sign(v - mid),
      ends = [v - out * 1.5, v + out * 3].map((q) => world(l, u, q));
    F.plan(s, [...this.way(a, ends[0], 0.3), ...ends].map((c) => F.walk(s, c[0], c[1], 0.5)));
    this.list.delete(s);
  }
  /** His place along the front: beside those who are there already. */
  private beside(f: Front, i = 0) {
    const w = f.u.w;
    for (let q = 0; q < 5; q++) {
      const x = 0.7 + R() * Math.max(0, w - 1.4);
      if (!this.crowded(...this.before(f, x), 0.6)) return x;
    }
    return w / 2 + (i - 0.5) * 0.6;
  }
  /** Turns to the goods, has a word with the man behind them, and turns away again. */
  private look(s: Soul, f: Front): Step[] {
    return this.stand(s, f.yaw + Math.PI, () => {
      const [x, z] = this.before(f, f.u.w / 2, -0.7);
      return new THREE.Vector3(x, f.u.fy + (R() < 0.5 ? 1.5 : 0.95), z);
    });
  }
  private stand(s: Soul, yaw: number, at: () => THREE.Vector3): Step[] {
    const F = this.amb.folk,
      p = s.p;
    return [
      F.turn(s, yaw),
      F.run(() => {
        p.look = at();
        if (R() < 0.45) void p.play('talk_a', { loop: true, speed: 0.9 + R() * 0.2 });
      }),
      F.wait(5 + R() * 13),
      F.run(() => {
        p.look = null;
        void p.play(null);
      }),
    ];
  }
  /** Somebody walks along the bazaar road. */
  private come(P: THREE.Vector3, [i, k]: [number, number]) {
    const A = this.amb,
      w = this.g.world,
      p = w.roads[i].p,
      u = R(),
      side = R() < 0.5 ? 1 : -1,
      dx = p[k + 3] - p[k],
      dz = p[k + 5] - p[k + 2],
      l = Math.hypot(dx, dz) || 1,
      off = A.pave?.off(i, k, side, R()) ?? 0,
      x = p[k] + dx * u - (dz / l) * off,
      z = p[k + 2] + dz * u + (dx / l) * off,
      d = Math.hypot(x - P.x, z - P.z);
    if (!off || d < 5 || d > NEAR + 8 || this.crowded(x, z) || this.sees(x, w.heightAt(x, z), z) || A.busyAt(x, z, 0.35)) return false;
    const dir = R() < 0.5 ? 1 : -1,
      s = A.add('walk', this.who(), x, z, Math.atan2(dx, dz) + (dir < 0 ? Math.PI : 0), { road: i, k, dir, off, t: 200 });
    this.load(s);
    this.list.set(s, 'road');
    return true;
  }
  /** On his way he stops at a shop, or goes into the roofed market. */
  private stop(s: Soul, street: Front[], stalls: Front[]) {
    const { x, z } = s.p.position,
      F = this.amb.folk;
    if (stalls.length && Math.hypot(this.door[0] - x, this.door[1] - z) < 9 && R() < 0.5) {
      const l = this.lanes.find((q) => holds(q, ...local(q, ...this.door), 1));
      if (l) {
        const [u, v] = local(l, ...this.door),
          to = world(l, u, v + Math.sign((l.v0 + l.v1) / 2 - v) * 6);
        F.plan(s, [
          F.walk(s, ...world(l, u, v - Math.sign((l.v0 + l.v1) / 2 - v) * 1.5), 0.6),
          F.walk(s, ...to, 0.6),
          this.over(s),
        ]);
        this.list.set(s, 'lane');
        return;
      }
    }
    const f = street.filter((q) => Math.hypot(...((c) => [c[0] - x, c[1] - z])(this.before(q, q.u.w / 2)) as [number, number]) < 7)[0];
    if (!f) return;
    const to = this.before(f, this.beside(f), 1.4),
      A = this.amb;
    if (A.busyAt(...to, 0.3) || !A.nav.open(x, z, ...to, s.p.position.y)) return;
    F.plan(s, [F.walk(s, ...to), ...this.look(s, f)]);
  }
  /** Somebody who walks by steps up to a table, looks at the goods and goes on. */
  private buy(x: number, y: number, z: number, yaw: number, to: [number, number]) {
    const A = this.amb,
      near = (s: Soul) => Math.hypot(s.p.position.x - x, s.p.position.z - z),
      s = A.souls.filter((s) => s.job === 'walk' && !s.steps && !s.dest && !s.goal && !s.p.down && !s.p.fleeing && !s.p.kept && s.p.model !== 'boy' && !s.p.girl && near(s) < 9).sort((a, b) => near(a) - near(b))[0];
    if (!s || A.solid(...to) || this.crowded(...to, 0.6) || !A.nav.open(s.p.position.x, s.p.position.z, ...to, s.p.position.y)) return;
    A.folk.plan(s, [A.folk.walk(s, ...to), ...this.stand(s, yaw + Math.PI, () => new THREE.Vector3(x, y + 0.9, z))]);
  }
  /** A seller behind each table in the road, now and then somebody before it. */
  private stands = 0;
  private fresh = 0;
  private tables(P: THREE.Vector3, want: number) {
    const A = this.amb;
    for (const [k, s] of this.sellers) if (!A.souls.includes(s)) this.sellers.delete(k);
    for (const l of this.g.world.live.all('tables'))
      for (let q = 0; q < l.length && A.souls.length < want + (this.fresh > 0 ? 24 : 0); q += 4) {
        const [x, y, z, yaw] = l.subarray(q, q + 4),
          d = Math.hypot(x - P.x, z - P.z),
          key = `${Math.round(x)},${Math.round(z)}`;
        const at = (a: number, c: number): [number, number] => [x + Math.cos(yaw) * a + Math.sin(yaw) * c, z - Math.sin(yaw) * a + Math.cos(yaw) * c];
        if (d > NEAR || (this.sellers.size >= SELLERS && d > 20)) continue;
        if (this.sellers.has(key)) {
          if (R() < 0.05) this.buy(x, y, z, yaw, at((R() - 0.5) * 1.5, 0.95));
          continue;
        }
        const [sx, sz] = at((R() - 0.5) * 0.7, -0.85);
        /* on open ground one sees him from far: he is there before one comes near */ if ((this.stands ? this.fresh <= 0 && d < 36 : true) && this.sees(sx, y, sz)) continue;
        if (A.solid(sx, sz)) continue;
        this.sellers.set(key, A.add('stand', A.model(MEN), sx, sz, yaw, { title: 'street seller' }));
        for (let i = R() < 0.7 ? (R() < 0.4 ? 2 : 1) : 0; i > 0; i--) {
          const [cx, cz] = at((i - 1.5) * 0.8 + (R() - 0.5) * 0.2, 0.95);
          if (A.solid(cx, cz) || this.crowded(cx, cz, 0.6)) continue;
          const c = A.add('stand', this.who(), cx, cz, yaw + Math.PI, { t: 60 });
          if (R() < 0.5) void c.p.play('talk_a', { loop: true });
        }
      }
  }
}
