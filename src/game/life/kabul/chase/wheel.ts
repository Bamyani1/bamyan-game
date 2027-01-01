/** Somebody at the wheel who wants to get on: he keeps to one way, looks for the gap between cars, people and walls, overtakes on both sides, and backs out where he is stuck. He drives with the pedals near the player and slides along his line far from him, like the traffic (vehicles/ai.ts), but the traffic's own driver goes through other cars after a while, so that nobody could ever box him in. */
import * as THREE from 'three';
import { G } from '../../../../core/physics';
import type { Car, Ctx } from '../../../../vehicles/car';
import type { Person } from '../../../../actors/person';
import type { Way } from './ways';
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Walls are solid only this near to the player (vehicles/ai.ts): further off he slides. */ const RAILS = 92,
  WHEELS = 78,
  /** m/s2 he counts on when he brakes */ BRAKE = 5.2;
const o = [0, 0, 0, 0, 0, 0, 0],
  o2 = [0, 0, 0, 0, 0, 0, 0],
  pr = [0, 0],
  P = new THREE.Vector3(),
  Q = new THREE.Quaternion(),
  Q2 = new THREE.Quaternion(),
  A = new THREE.Vector3(),
  D = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0);
/** Something on his way, in metres along his line and to the right of it. */
interface Thing {
  near: number;
  far: number;
  lat: number;
  half: number;
  /** its speed along his line, and across it */ v: number;
  side: number;
  who: Car | Person;
  air: number;
}
export class Wheel {
  /* what other drivers read of a driver (ai.ts) */ mode = 'path' as const;
  done = false;
  waiting = false;
  /** whom it touches after all, pinned at a wall, is pushed aside and not run over */ meek = false;
  blocker: unknown = null;
  ghost = 0;
  hold = false;
  halt = 0;
  queue = 0;
  stopped = 0;
  idle = 0;
  dodge = 0;
  slot = null;
  waits = null;
  edges = [];
  s = 0;
  lat = 0;
  v = 0;
  /** where across the street he wants to be, and is on his way to */ y = 0;
  private yl = 0;
  private vt = 0;
  private think = 0;
  private stuck = 0;
  private jam = 0;
  private rev = 0;
  private turnTo = 0;
  private tries = 0;
  private yawOff = 0;
  private feel: number[] = [];
  private beat = 0;
  /** how fast he dares to go: 1 as the street allows */ haste = 1;
  /** not faster than this now, m/s */ most = 99;
  /** he brakes this much too late */ late = 1;
  /** metres he is pulled off his line, and for how long */ slip: [number, number] = [0, 0];
  /** the handbrake comes in for so long */ yank = 0;
  /** the engine is off for so long */ stall = 0;
  /** he has just got out of a trap, and steps on it */ private spurt = 0;
  /** he gives up: to the edge, and stops */ over = false;
  /** seconds before he thinks of backing out */ calm = 0.7;
  lures: readonly { s: number; lat: number }[] = [];
  /** grows while others hold him up */ private press = 0;
  /** how often he had to slide through something, and where */ readonly slid: [x: number, z: number, by: string, room: number][] = [];
  /** from where he has not got on, and for how long */ private from: [number, number] = [0, 0];
  /** nobody is run over: told of whoever stands close before the car */ onPerson: ((p: Person, side: number, t: number) => void) | null = null;
  constructor(
    private c: Car,
    private x: Ctx,
    public way: Way,
  ) {
    this.s = Math.max(0, way.path.project(c.position.x, c.position.z, 0, 1e9, pr));
    this.lat = this.y = this.yl = pr[0];
    c.brain = this as unknown as Car['brain'];
    c.driver ??= 'ai';
  }
  stop() {
    this.done = true;
  }
  onHit() {}
  private at(a: Float32Array, s: number) {
    return a[clamp(Math.round(s / 2.5), 0, a.length - 1)];
  }
  /** Further from the player the walls are not there. */
  private get far() {
    const m = this.x.me();
    return Math.hypot(m.x - this.c.position.x, m.z - this.c.position.z);
  }
  update(dt: number) {
    const c = this.c,
      L = this.way.path;
    if (c.dead || this.done) return this.rest();
    if (c.flipped) c.recover();
    const far = c === this.x.player ? 0 : this.far;
    this.s = c.kin ? this.s : L.project(c.position.x, c.position.z, this.s, 30, pr);
    if (!c.kin) {
      this.lat = pr[0];
      if (pr[1] > 22) this.s = L.project(c.position.x, c.position.z, this.s, 200, pr);
    }
    if ((this.think -= dt) <= 0) {
      this.think = 0.1;
      this.plan();
    }
    this.ghost -= dt;
    this.slip[1] -= dt;
    this.spurt -= dt;
    const kin = this.ghost > 0 || far > (c.kin ? WHEELS : RAILS);
    if (kin && !c.kin) {
      L.at(this.s, o);
      this.yawOff = wrap(c.yaw - Math.atan2(o[2], o[3]));
      this.v = Math.max(0, c.speed);
      c.setKin(true);
    } else if (!kin && c.kin && !this.x.list.some((q) => q !== c && c.inside(q, 0.15))) {
      c.setKin(false, this.v);
      c.prev();
    }
    c.ghostly(c.kin && (far > 100 || this.ghost > 0));
    if (c.kin) this.slide(dt);
    else this.pedals(dt);
    if (this.s > L.len - 4) this.done = true;
  }
  private rest() {
    const c = this.c;
    if (c.kin) c.setKin(false, 0);
    c.ctl.gas = 0;
    c.ctl.brake = 1;
    c.ctl.hand = Math.abs(c.speed) < 2;
  }
  private slide(dt: number) {
    const c = this.c,
      L = this.way.path;
    this.v += clamp(this.vt - this.v, -7 * dt, 4 * dt);
    if (this.v < 0.05 && this.vt < 0.05) this.v = 0;
    this.s += this.v * dt;
    this.lat += clamp(this.y - this.lat, -2.4 * dt, 2.4 * dt) * Math.min(1, this.v / 3 + (this.ghost > 0 ? 0.4 : 0));
    this.yl = this.lat;
    this.yawOff *= Math.exp(-3 * dt);
    L.at(this.s + c.zf, o, this.lat);
    const fx = o[0],
      fz = o[1];
    L.at(this.s + c.zr, o, this.lat);
    const yaw = Math.hypot(fx - o[0], fz - o[1]) < 0.3 ? c.yaw : Math.atan2(fx - o[0], fz - o[1]);
    L.at(this.s, o, this.lat);
    c.prev();
    c.pose(o[0], o[1], yaw, P, Q, o[6] ? this.x.g.world.decks?.at(o[0], o[1], 2)?.y : undefined);
    if (Math.abs(this.yawOff) > 1e-3) Q.premultiply(Q2.setFromAxisAngle(UP, this.yawOff));
    c.kinMove(P, Q, this.v, Math.atan(o[5] * c.wb));
  }
  /** Angle to a point so far ahead on his line, across at `lat`; the point stays in `o`. */
  private aim(la: number, lat: number) {
    const c = this.c;
    this.way.path.at(Math.min(this.way.path.len, this.s + la), o, lat);
    return wrap(Math.atan2(o[0] - c.position.x, o[1] - c.position.z) - c.yaw);
  }
  private pedals(dt: number) {
    const c = this.c,
      C = c.ctl,
      v = c.speed,
      sp = Math.abs(v);
    C.hand = false;
    if (this.stall > 0) {
      this.stall -= dt;
      C.gas = 0;
      C.brake = 0.5;
      C.steer = 0;
      return;
    }
    if (this.yank > 0) {
      this.yank -= dt;
      C.gas = 0;
      C.brake = 0.2;
      C.hand = true;
      C.steer = this.slip[0] > 0 ? -1 : 1;
      return;
    }
    if (this.rev > 0) {
      this.rev -= dt;
      const on = Math.sign(this.aim(6, this.turnTo)) || 1;
      C.gas = v > 0.8 || v < -6.5 ? 0 : -1;
      C.brake = v > 0.8 ? 1 : 0;
      C.steer = -on * 0.85;
      this.stuck = 0;
      if (!this.behind(0.7)) this.rev = 0;
      return;
    }
    const pull = this.slip[1] > 0 ? this.slip[0] : 0,
      rate = Math.min(4.6, 0.7 + sp * 0.36) * dt;
    this.yl += clamp(this.y + pull - this.yl, -rate, rate);
    /* never further from where he is than the wheels can follow */ this.yl = clamp(this.yl, this.lat - 2.6, this.lat + 2.6);
    const e = this.aim(3.6 + sp * 0.42, this.yl),
      d = Math.hypot(o[0] - c.position.x, o[1] - c.position.z),
      st = Math.atan2(2 * c.wb * Math.sin(e), Math.max(2, d)),
      lim = Math.min(c.spec.steer, Math.atan((c.wb * 7.5) / Math.max(1, v * v)) + 0.045);
    C.steer = clamp((Math.abs(e) > 1.5 ? Math.sign(e) * lim : st) / lim, -1, 1);
    const vt = Math.min(this.vt, Math.abs(e) > 0.9 ? 4 : 99),
      er = vt - v;
    if (vt < 0.15 && v < 1.2) {
      C.gas = 0;
      C.brake = 0.9;
    } else {
      C.gas = er > -0.4 ? clamp(er * 0.9 + 0.12 + (vt > 0.3 ? c.fwd.y * 3 : 0), 0, 1) : 0;
      C.brake = er < -0.8 ? clamp(-er * 0.24, 0.05, 1) : 0;
    }
    this.v = Math.max(0, v);
    /* held by something he cannot see, or nobody lets him through: back, and round it */ const held = vt > 1 && sp < 0.5,
      shut = vt <= 1 && sp < 0.6 && !this.over && this.most > 1;
    this.stuck = held ? this.stuck + dt : Math.max(0, this.stuck - dt * 3);
    this.jam = held || shut ? this.jam + dt : sp > 3 ? 0 : this.jam;
    if ((this.stuck > this.calm || (shut && this.jam > this.calm + 0.5)) && this.behind(1.5)) {
      /* somebody stands across his way on purpose: a long way back, and past him on the other side */ const on = this.blocker === this.x.player && c !== this.x.player;
      this.rev = (on ? 2.1 : 1.1) + Math.random() * 0.8 + (this.tries > 1 ? 0.7 : 0);
      this.turnTo = this.y;
      if (on) this.spurt = 7;
      this.stuck = this.jam = 0;
      this.tries++;
    }
    if (sp > 6) this.tries = 0;
  }
  /** Room behind the car. */
  private behind(m: number) {
    const c = this.c,
      h = c.model.hl;
    for (const q of this.x.list) {
      if (q === c || q.position.distanceToSquared(c.position) > 200 || Math.abs(q.position.y - c.position.y) > 2.6) continue;
      const a = (q.position.x - c.position.x) * c.fwd.x + (q.position.z - c.position.z) * c.fwd.z,
        [f, l] = c.gap(q);
      if (a < 0 && f < m && l < 0.1) return false;
    }
    for (const p of this.x.g.npcs.list) {
      const dx = p.position.x - c.position.x,
        dz = p.position.z - c.position.z,
        a = dx * c.fwd.x + dz * c.fwd.z;
      if (a < 0 && a > -h - m - 0.8 && Math.abs(dx * c.left.x + dz * c.left.z) < c.model.hw + 0.5) return false;
    }
    A.copy(c.position).addScaledVector(c.up, 0.55);
    return !this.x.g.physics.raycast(A, D.copy(c.fwd).negate(), h + m, G.STATIC | G.PROP);
  }
  /** He can go neither forward nor back. */
  get shut() {
    return this.vt < 1.2 && this.rev <= 0 && !this.behind(1.5);
  }
  get backing() {
    return this.rev > 0;
  }
  /** What moves or stands before him, seen from his line. */
  private things(reach: number): Thing[] {
    const c = this.c,
      L = this.way.path,
      l: Thing[] = [],
      put = (who: Car | Person, p: THREE.Vector3, vx: number, vz: number, hl: number, hw: number, fx: number, fz: number, air: number) => {
        const dx = p.x - c.position.x,
          dz = p.z - c.position.z;
        if (dx * dx + dz * dz > (reach + 12) ** 2 || Math.abs(p.y - c.position.y) > 3) return;
        const s = L.project(p.x, p.z, this.s, reach + 14, pr),
          lat = pr[0];
        if (pr[1] > 13) return;
        L.at(s, o2);
        const k = Math.abs(fx * o2[2] + fz * o2[3]),
          n = Math.abs(fx * o2[3] - fz * o2[2]),
          a = hl * k + hw * n,
          near = s - a - this.s - c.model.hl;
        if (near > reach || s + a < this.s - c.model.hl) return;
        l.push({ near, far: s + a - this.s, lat, half: hl * n + hw * k, v: vx * o2[2] + vz * o2[3], side: -vx * o2[3] + vz * o2[2], who, air });
      };
    /* a car that slips through the others holds nobody up */ const thin = (q: Car) => q.kin && q.traffic && ((q.brain as unknown as { ghost?: number } | null)?.ghost ?? 0) > 0;
    for (const q of this.x.list) if (q !== c && !thin(q)) put(q, q.position, q.vel.x, q.vel.z, q.model.hl, q.model.hw, q.fwd.x, q.fwd.z, 0.3);
    for (const p of this.x.g.npcs.list as unknown as Person[])
      if (!p.down && !p.seated && !p.aboard) {
        const w = p as unknown as { vx: number; vz: number };
        put(p, p.position, w.vx, w.vz, 0.3, 0.3, 1, 0, 0.55);
      }
    return l;
  }
  /** Metres of free street at each place across it, by rays from the car. Every other time: they cost more than all the rest. */
  private walls(ys: number[], reach: number) {
    if (this.c.kin) return (this.feel = ys.map(() => 99));
    if (this.feel.length === ys.length && this.beat++ % 2) return this.feel;
    const c = this.c,
      W = this.x.g.world,
      from = ys.map(() => 99),
      steps = [0, 7, 15, 25, 38].filter((d, i) => !i || d < reach + 8);
    ys.forEach((y, i) => {
      let a = 0;
      A.copy(c.position).addScaledVector(c.up, 0.6);
      for (const d of steps.slice(1)) {
        this.way.path.at(this.s + c.model.hl + d, o, this.going(y, d));
        const h = o[6] ? W.decks?.at(o[0], o[1], 2)?.y : undefined;
        P.set(o[0], (h ?? W.heightAt(o[0], o[1])) + 0.6, o[1]);
        D.subVectors(P, A);
        const l = D.length(),
          r = this.x.g.physics.raycast(A, D.divideScalar(l), l, G.STATIC | G.PROP);
        /* the ground itself, over a hump, is no wall */ if (r && r.normal.y < 0.6) {
          from[i] = Math.max(0, a + r.dist - (a ? 0 : c.model.hl));
          break;
        }
        a += l;
        A.copy(P);
      }
    });
    return (this.feel = from);
  }
  /** Where across the street he is after so many metres, when he wants to get to `y`. */
  private going(y: number, d: number) {
    const v = Math.max(4, this.c.speed),
      m = (Math.min(4.2, 0.9 + v * 0.34) * Math.max(0, d + this.c.model.hl)) / v;
    return this.lat + clamp(y - this.lat, -m, m);
  }
  private plan() {
    const c = this.c,
      W = this.way,
      L = W.path,
      v = Math.max(0, c.speed),
      hw = c.model.hw,
      reach = clamp(14 + v * 2.3, 18, 62);
    this.waiting = false;
    this.blocker = null;
    L.at(this.s + 1 + v * 0.1, o);
    let want = Math.min(o[4] * this.haste * (this.spurt > 0 ? 1.15 : 1) * (o[4] < 11 ? this.late : 1), this.most);
    if (this.over) want = Math.min(want, 5, Math.max(0, this.v - 1.2));
    let a = -99,
      b = 99;
    for (let d = 0; d <= 20; d += 5) {
      a = Math.max(a, this.at(W.left, this.s + d));
      b = Math.min(b, this.at(W.right, this.s + d));
    }
    /* held up: over the kerb and the pavement, as far as no wall stands there */ if (v < 3 && this.most > 1 && !this.over && this.stall <= 0 && this.vt < want - 3) this.press = Math.min(6, this.press + 0.25);
    else if (v > 5) this.press = Math.max(0, this.press - 0.15);
    const more = o[6] ? 0 : Math.max(0, this.press - 1);
    a += hw + 0.3 - more;
    b -= hw + 0.3 - more;
    if (b < a) a = b = (a + b) / 2;
    const ys: number[] = [],
      n = Math.max(1, Math.round((b - a) / 0.65));
    for (let i = 0; i <= n; i++) ys.push(a + ((b - a) * i) / n);
    const all = this.things(reach).filter((q) => this.ghost <= 0 || q.air > 0.5),
      free = this.walls(ys, reach),
      /* goods before a shop: straight through them */ lure = this.lures.find((q) => q.s > this.s - 6 && q.s < this.s + 30),
      home = this.over ? b : clamp(lure ? lure.lat : this.at(W.home, this.s + v), a, b);
    let best = -1e9,
      to = this.y,
      speed = want,
      by: Thing | null = null;
    ys.forEach((y, i) => {
      /* his own body is wider than a ray */ const wall = Math.min(free[i], (free[i - 1] ?? 99) + 2, (free[i + 1] ?? 99) + 2);
      let most = Math.sqrt(2 * BRAKE * this.late * Math.max(0, wall - 1)),
        bad = 0,
        who: Thing | null = null;
      for (const q of all) {
        const t = q.near > 0 ? q.near / Math.max(3, v - Math.min(q.v, v - 3)) : 0,
          lat = q.lat + clamp(q.side * Math.min(t, 1.5), -3, 3),
          /* in a knot he scrapes along them */ room = q.half + hw + (q.air < 0.5 ? q.air - Math.min(0.5, this.press * 0.12) : q.air),
          mine = this.going(y, Math.max(0, q.near));
        if (q.near <= 0.2) {
          /* beside him: not into it */ if (q.far > -c.model.hl && Math.abs(q.lat - this.lat) > room - 0.5 && (q.lat - this.lat) * (y - this.lat) > 0 && Math.abs(y - this.lat) > Math.abs(q.lat - this.lat) - room) bad += 14;
          if (Math.abs(q.lat - this.lat) >= room - 0.3 || q.far < c.model.hl) continue;
        }
        if (Math.abs(mine - lat) >= room && Math.abs(y - lat) >= room - (q.near > 25 ? 0.4 : 0)) continue;
        let m: number;
        if (q.v < -1) {
          const meet = q.near / (v - q.v + 0.1);
          if (meet > 4) continue;
          bad += 8 * (1 - meet / 4.5);
          m = Math.sqrt(2 * BRAKE * 0.35 * Math.max(0, q.near - 2));
        } else m = Math.sqrt(Math.max(0, q.v) ** 2 + 2 * BRAKE * this.late * Math.max(0, q.near - (q.air > 0.5 ? 2 : 1)));
        if (m < most) {
          most = m;
          who = q;
        }
      }
      const score = Math.min(most, want) - bad - Math.abs(y - home) * (this.over || lure ? 0.8 : 0.16) - Math.abs(y - this.y) * 0.22 - Math.abs(y - this.lat) * 0.1;
      if (score > best) {
        best = score;
        to = y;
        speed = Math.min(most, want);
        by = who;
      }
    });
    this.y = to;
    this.vt = speed < 0.5 ? 0 : speed;
    const q = by as Thing | null;
    if (q && speed < want - 2) this.blocker = q.who;
    /* so that he never stays anywhere for good where nobody holds him */ const me = this.x.player,
      own = me === c,
      byMe = !own && !!me && me.position.distanceTo(c.position) < 9;
    this.idle = Math.abs(c.speed) < 0.7 && !this.over && this.most > 1 && this.stall <= 0 ? this.idle + 0.1 : Math.max(0, this.idle - 0.3);
    /* to and fro is no way either */ if (this.s > this.from[0] + 7 || this.s < this.from[0] - 40 || this.over || this.stall > 0 || this.most < 2) this.from = [this.s, 0];
    else this.from[1] += 0.1;
    if ((this.idle > (byMe ? 30 : 7) || this.from[1] > (byMe ? 30 : 11)) && this.ghost <= 0) {
      this.ghost = 2.6;
      this.idle = this.from[1] = 0;
      const w = this.blocker as { look?: string; name?: string } | null;
      this.slid.push([Math.round(c.position.x), Math.round(c.position.z), w?.look ?? w?.name ?? 'wall', Math.round(free.reduce((m, f) => Math.max(m, f), 0))]);
    }
    if (this.onPerson)
      for (const t of all) {
        if (t.air < 0.5 || t.near < -1.5 || v < 2) continue;
        const secs = Math.max(0, t.near) / v,
          off = t.lat - this.going(this.y, Math.max(0, t.near));
        if (secs < 1.5 && Math.abs(off) < hw + 0.75) this.onPerson(t.who as Person, off >= 0 ? 1 : -1, secs);
      }
  }
}
