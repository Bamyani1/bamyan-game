import * as THREE from 'three';
import type { VehicleAi } from '../core/types';
import { G, SOLID } from '../core/physics';
import { Path, type Edge, type P2 } from './roads';
import { Decks } from '../world/decks';
import { clamp, wrap } from './specs';
import type { Car, Ctx } from './car';
import { crush, squareAt } from '../city/life';
import { Beast, beasts, tame } from '../world/animals/crowd';
/** Further from the player than this, bridges and walls may not be there to drive on: cars stay on their rails and touch nothing. */
const BUILT = 100;
const o = [0, 0, 0, 0, 0, 0],
  pr = [0, 0],
  P = new THREE.Vector3(),
  Q = new THREE.Quaternion(),
  P2 = new THREE.Vector3(),
  Q2 = new THREE.Quaternion(),
  dv = new THREE.Vector3(),
  ro = new THREE.Vector3();
/** Drives one vehicle: along a line (traffic, path, flee) or straight at a target (chase). Far from the player it slides the body along the line; near the player it uses the pedals. */
export class Brain {
  mode: VehicleAi['mode'] | 'traffic';
  path: Path | null = null;
  s = 0;
  lat = 0;
  dodge = 0;
  private dodgeT = 0;
  waiting = false;
  v = 0;
  done = false;
  private think = Math.random() * 0.1;
  private vt = 0;
  private gap = 1e9;
  private blocker: unknown = null;
  /** Whom he has stopped for. */
  get waits() {
    return this.blocker && this.gap < 9 && Math.abs(this.c.speed) < 1.5 ? this.blocker : null;
  }
  private blocked = 0;
  private stuck = 0;
  private rev = 0;
  private tries = 0;
  private ghost = 0;
  private yawOff = 0;
  private yOff = 0;
  private wob = 0;
  private boost = 0;
  private repath = 0;
  private honk = 0;
  private direct = false;
  edges: Edge[] = [];
  private nextTry = 0;
  /** chase: offset from the target in its own frame, set by the police to box in. */ slot: [number, number] | null = null;
  cruise = 1;
  stopped = 0;
  constructor(
    private c: Car,
    public ai: VehicleAi | null,
    private x: Ctx,
    edge?: Edge,
    /** which lane he keeps to, see Roads.lane */ private lane = 0,
  ) {
    this.mode = ai ? ai.mode : 'traffic';
    if (edge) {
      this.edges = [edge];
      this.grow();
      this.s = Math.max(0, this.path!.project(c.position.x, c.position.z, 0, 1e9, pr));
      this.cruise = 0.85 + Math.random() * 0.25;
    }
    if (ai && (ai.mode === 'path' || ai.mode === 'flee') && ai.points?.length && c.trip?.points === ai.points && c.trip.path) {
      this.path = c.trip.path;
      this.s = c.trip.path.project(c.position.x, c.position.z, c.trip.s, 60, pr);
      this.lat = pr[0];
    } else if (ai && (ai.mode === 'path' || ai.mode === 'flee') && ai.points?.length) {
      const p = c.position;
      let pts: P2[] = ai.points;
      if (Math.hypot(pts[0][0] - p.x, pts[0][1] - p.z) > 12) pts = [this.here(), ...pts];
      if (ai.loop) pts = [...pts, pts[0]];
      this.line(x.roads.expand(pts), ai.race ? Math.max(60, ai.speed ?? 0) : (ai.speed ?? (ai.mode === 'flee' ? 21 : 11)));
      c.trip = { points: ai.points, path: this.path, s: this.s };
    }
    this.v = Math.max(0, c.speed);
  }
  /** Where he is, as a point of a route. */
  private here(): P2 {
    const { x, y, z } = this.c.position;
    return this.x.g.world.onDeck(x, z, y) ? [x, z, 1] : [x, z];
  }
  /** On another level than this car: above it on a flyover, or below. */
  private apart(q: { x: number; y: number; z: number }) {
    const p = this.c.position,
      D = this.x.g.world.decks;
    return !!D && Math.abs(q.y - p.y) > 2.6 && !!(D.at(q.x, q.z, 3) ?? D.at(p.x, p.z, 3));
  }
  private line(pts: P2[], speed: number) {
    const fl = this.mode !== 'path' && this.mode !== 'traffic';
    if (pts.length < 2) {
      this.path = null;
      return;
    }
    const W = this.x.g.world;
    const rows = pts.map((p) => [p[0], p[1], W.nearestRoad(p[0], p[1], 9, 3, p[2] ? 1e9 : undefined)?.road.w ?? 4, speed, 0, p[2] ?? 0]);
    this.path = new Path(rows, fl ? 0.06 : 0.24, fl ? 5.2 : 2.6, fl ? 5 : 2.6, !!this.ai?.loop);
    this.s = this.path.project(this.c.position.x, this.c.position.z, 0, 60, pr);
    this.lat = pr[0];
  }
  /** Traffic: keep 160 m or more of road ahead; `behind` is what is already driven. */
  private grow(behind = 0) {
    const R = this.x.roads,
      roads = this.x.g.world.roads;
    let guard = 0;
    const len = () => this.edges.reduce((s, e) => s + R.len[e.i], 0);
    while ((this.edges.length < 3 || len() - behind < 160) && guard++ < 14) {
      const e = this.edges[this.edges.length - 1],
        n = R.other(e);
      const opts: Edge[] = [],
        ws: number[] = [],
        late = this.edges.slice(-9);
      for (const i of R.adj[n]) {
        if (!R.live[i] || i === e.i) continue;
        const r = roads[i],
          fwd = r.a === n;
        if (r.oneway && !fwd) continue;
        if (r.w < 5 && (this.c.spec.mass > 3000 || this.c.model.hw > 1)) continue;
        if (!this.edgeClear(i)) continue;
        opts.push({ i, fwd });
        ws.push(
          late.some((q) => q.i === i) || R.sharp(e, { i, fwd })
            ? 0.001
            : r.w < 5
              ? fwd
                ? 0.15
                : 0.004 /* too narrow for two: everybody knows which way it goes */
              : r.cls === 'primary'
                ? 6
                : r.cls === 'secondary'
                  ? 5
                  : r.cls === 'tertiary'
                    ? 3
                    : r.cls === 'unclassified'
                      ? 2
                      : 0.7,
        );
      }
      if (!opts.length) {
        if (roads[e.i].oneway) break;
        this.edges.push({ i: e.i, fwd: !e.fwd });
        continue;
      }
      let t = Math.random() * ws.reduce((a, b) => a + b, 0),
        j = 0;
      while (j < ws.length - 1 && (t -= ws[j]) > 0) j++;
      this.edges.push(opts[j]);
    }
    const pts: number[][] = [];
    for (let i = 0; i < this.edges.length; i++) {
      const e = this.edges[i],
        pe = this.edges[i - 1];
      let q = R.points(e, 0, 1e9, this.lane);
      if (pe?.i === e.i || this.edges[i + 1]?.i === e.i) {
        /* he turns round before the end of the map */ const u = q.filter((p) => !R.beyond(p[0], p[1], 26));
        if (u.length > 2) q = u;
      }
      if (pe && pe.i === e.i) {
        const l = q[0],
          m = q[1] ?? l;
        const dx = l[0] - m[0],
          dz = l[1] - m[1],
          d = Math.hypot(dx, dz) || 1;
        for (const [f, r] of [
          [3, 1.5],
          [6, 0],
          [3, -1.5],
        ])
          pts.push([l[0] + (dx / d) * f + (dz / d) * r * 2, l[1] + (dz / d) * f - (dx / d) * r * 2, 3, 3, 0]);
      }
      for (const p of pts.length && !(pe && pe.i === e.i) ? q.slice(1) : q) pts.push(p);
    }
    this.path = new Path(pts, 0.24, 2.2, 1.9);
  }
  /** A place kept free of trees and parked cars closes a road only when it lies right on it; many just touch the edge. */
  private edgeClear(i: number) {
    const W = this.x.g.world,
      p = W.roads[i].p;
    for (const [x, z, r] of W.clear) {
      const m = Math.min(3, r);
      for (let k = 0; k < p.length - 3; k += 3) {
        const ax = p[k],
          az = p[k + 2],
          dx = p[k + 3] - ax,
          dz = p[k + 5] - az,
          t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        if (Math.hypot(ax + dx * t - x, az + dz * t - z) < m) return false;
      }
    }
    return true;
  }
  stop() {
    this.done = true;
  }
  /** Shots or a blast near: he does not drive into it. He brakes and turns round where there is room, or else backs away; if it lies behind him he hurries. */
  dread(p: THREE.Vector3) {
    this.fx = p.x;
    this.fz = p.z;
    this.fearT = 6;
  }
  private fx = 0;
  private fz = 0;
  private fearT = 0;
  private shock = 0;
  /** Is that where he is going? */ private into() {
    const p = this.c.position,
      L = this.path!,
      d = Math.hypot(p.x - this.fx, p.z - this.fz);
    L.at(Math.min(L.len, this.s + 22), o, this.lat);
    return Math.hypot(o[0] - this.fx, o[1] - this.fz) < d - 3;
  }
  private about() {
    const c = this.c,
      n = this.x.g.world.nearestRoad(c.position.x, c.position.z, 12, 0, c.position.y),
      e = n && this.edges.find((q) => q.i === n.index);
    if (e && !n.road.oneway && n.road.w >= 4.5 && c.spec.mass < 3000 && !c.mute && this.wall(1, 5) > 5.5 && this.wall(-1, 5) > 5.5) {
      this.halt = 0;
      this.dodge = 0;
      this.edges = [{ i: e.i, fwd: !e.fwd }];
      this.grow();
      this.s = Math.max(0, this.path!.project(c.position.x, c.position.z, 0, 1e9, pr));
      this.lat = pr[0];
    } else if (this.behindFree()) {
      this.rev = 2.2;
      this.roomy = false;
    }
  }
  onHit(pw: number, by: Car | null) {
    if (this.mode === 'flee' && by && pw > 2) {
      this.wob = 0.9;
      this.boost = 2.6;
    } else if (this.mode === 'traffic' && by?.driver === 'player') {
      this.honk = 0.6;
      this.stopped = 2.5;
    }
  }
  update(dt: number) {
    const c = this.c;
    if (c.dead) return;
    this.idle = Math.abs(c.speed) > 0.4 || this.halt === 2 ? 0 : this.idle + dt;
    if (this.stopped > 0) this.stopped -= dt;
    if (this.mode === 'park') {
      this.brakeOnly();
      return;
    }
    if (this.mode === 'flee' && c.health <= 0) {
      this.brakeOnly();
      return;
    }
    const me = this.x.me(),
      far = Math.hypot(me.x - c.position.x, me.z - c.position.z);
    if ((this.think -= dt) <= 0) {
      this.think = 0.09 + Math.random() * 0.03;
      this.plan(me, far);
    }
    if (this.mode === 'chase' && this.direct) {
      if (c.kin) c.setKin(false, this.v);
      this.driveDirect(dt);
      return;
    }
    if (!this.path || this.done) {
      this.brakeOnly();
      return;
    }
    this.ghost -= dt;
    /* two on rails can slide into each other. On their wheels they would be thrown apart: they drive out of each other first */
    if (c.kin && this.mode === 'traffic' && far < BUILT && this.x.list.some((q) => q !== c && c.inside(q))) this.ghost = Math.max(this.ghost, 0.3);
    const near =
      far < (c.kin ? 56 : 66) ||
      (this.mode === 'flee' && far < 85) ||
      (this.x.g.time - c.lastHit < 6 && far < 130) ||
      (far < BUILT && (this.meets() || this.held()));
    const wantKin = this.ghost > 0 || !near;
    c.ghostly(c.kin && (far > BUILT || (this.mode === 'traffic' && this.ghost > 0)));
    if (wantKin && !c.kin) this.toKin();
    else if (!wantKin && c.kin && Math.abs(this.lat) < 6) {
      c.setKin(false, this.v);
      c.prev();
    }
    if (c.kin) this.slide(dt);
    else this.pedals(dt);
  }
  /** About to run into a car that is not on rails: on them he would weigh more than any other, so he takes to his wheels. */
  private meets() {
    const c = this.c;
    if (this.v < 0.2) return false;
    for (const q of this.x.list) {
      if (q === c || q.kin || q.position.distanceToSquared(c.position) > 400 || this.apart(q.position)) continue;
      const [f, l] = c.gap(q),
        ahead = (q.position.x - c.position.x) * c.fwd.x + (q.position.z - c.position.z) * c.fwd.z > 0;
      if (ahead && l < 0.3 && f < 0.5 + Math.max(0, this.v - q.vel.dot(c.fwd)) * 0.5) return true;
    }
    return false;
  }
  /** Somebody stands in the way and there is a way round him: that takes a step back and the steering wheel, which he does not have on rails. */
  private held() {
    return this.c.kin ? this.blocked > 3.5 && Math.abs(this.dodge - this.lat) > 0.5 : this.blocked > 0.1 || this.rev > 0;
  }
  private toKin() {
    const c = this.c,
      p = this.path!;
    this.s = p.project(c.position.x, c.position.z, this.s, 40, pr);
    if (pr[1] > (this.mode === 'flee' ? 30 : 14) && !(c.camD > 60 || !c.seen)) return;
    if (c.flipped) c.recover();
    this.lat = pr[0];
    this.v = Math.max(0, c.speed);
    this.poseAt(this.s, this.lat, P, Q);
    this.yOff = clamp(c.position.y - P.y, -1, 1.5);
    const y0 = c.yaw;
    dv.set(0, 0, 1).applyQuaternion(Q);
    this.yawOff = wrap(y0 - Math.atan2(dv.x, dv.z));
    c.setKin(true);
  }
  private poseAt(s: number, lat: number, p: THREE.Vector3, q: THREE.Quaternion) {
    const L = this.path!,
      c = this.c;
    L.at(s + c.zf, o, lat);
    const fx = o[0],
      fz = o[1];
    L.at(s + c.zr, o, lat);
    let dx = fx - o[0],
      dz = fz - o[1];
    const l = Math.hypot(dx, dz);
    if (l < 0.3) {
      dx = o[2];
      dz = o[3];
    }
    const y = Math.atan2(dx, dz);
    L.at(s, o, lat);
    c.pose(o[0], o[1], y, p, q, o[6] ? this.x.g.world.decks?.at(o[0], o[1], 2)?.y : undefined);
  }
  /** Far movement: along the line, no forces. */
  private slide(dt: number) {
    const c = this.c,
      L = this.path!;
    if (this.mode !== 'traffic' && c.shifted()) {
      /* moved by a script: go on from there */ const t = c.body.translation();
      this.s = L.project(t.x, t.z, 0, 1e9, pr);
      this.lat = pr[0];
      if (c.trip?.path === L) c.trip.s = this.s;
    }
    const acc = this.mode === 'traffic' ? 2 : 4.5;
    this.v += clamp(this.vt - this.v, -7 * dt, acc * dt);
    if (this.v < 0.02 && this.vt < 0.05) this.v = 0;
    this.s += this.v * dt;
    const target = this.dodge,
      k = clamp(target - this.lat, -1.8 * dt, 1.8 * dt);
    if (this.v > 0.2 || Math.abs(this.lat - target) > 2 || this.blocked > 3.5) this.lat += k;
    const f = Math.exp(-3 * dt);
    this.yawOff *= f;
    this.yOff *= f;
    if (this.v === 0 && Math.abs(this.yawOff) < 1e-3 && Math.abs(this.yOff) < 1e-3) {
      c.prev();
      c.speed = 0;
      this.ends();
      return;
    }
    c.prev();
    this.poseAt(this.s, this.lat, P, Q);
    if (Math.abs(this.yawOff) > 1e-3) Q.premultiply(Q2.setFromAxisAngle(dv.set(0, 1, 0), this.yawOff));
    P.y += this.yOff;
    c.kinMove(P, Q, this.v, Math.atan(o[5] * c.wb));
    this.ends();
    if (Math.random() < dt * 2) c.surface = this.x.roads.deck(P.x, P.z) !== null ? 'wood' : this.x.g.world.surfaceAt(P.x, P.z, P.y);
  }
  private ends() {
    const L = this.path!;
    if (this.mode === 'traffic') {
      if (L.len - this.s < 75) {
        const R = this.x.roads;
        let cut = 0,
          i = 0;
        const lat = this.lat;
        while (i < this.edges.length - 2) {
          const l = R.len[this.edges[i].i];
          if (cut + l > this.s - 12) break;
          cut += l;
          i++;
        }
        this.edges.splice(0, i);
        this.grow(Math.max(0, this.s - cut));
        const p = this.c.position,
          s0 = this.s;
        this.s = this.path!.project(p.x, p.z, Math.max(0, this.s - cut), 60, pr);
        if (pr[1] > 12) this.s = this.path!.project(p.x, p.z, 0, 1e9, pr);
        if (pr[1] > 25) this.done = true;
        /* lost: another one takes its place */ this.haltS += this.s - s0;
        this.lat = this.c.kin ? pr[0] : lat;
        if (this.path!.len - this.s < 8) this.done = true;
      }
    } else if (!L.loop && this.s > L.len - 1.5) {
      this.done = true;
      this.v = 0;
    }
  }
  /** Near movement: steering, throttle and brake through the physics. */
  private pedals(dt: number) {
    const c = this.c,
      L = this.path!,
      C = c.ctl,
      p = c.position;
    this.s = L.project(p.x, p.z, this.s, 22, pr);
    this.lat = pr[0];
    if (pr[1] > 25) {
      this.s = L.project(p.x, p.z, this.s, 150, pr);
      if (pr[1] > 60) this.s = L.project(p.x, p.z, 0, 1e9, pr);
    }
    if (c.trip?.path === L) c.trip.s = this.s;
    this.ends();
    if (this.done) {
      this.brakeOnly();
      return;
    }
    const v = c.speed,
      fl = this.mode === 'flee';
    if (this.rev > 0) {
      this.rev -= dt;
      C.gas = this.roomy && c.speed < -2 ? 0 : -0.55;
      C.brake = 0;
      C.hand = false;
      C.steer = -Math.sign(this.aim(5)) * (this.roomy ? 0.25 : 0.9);
      this.v = 0;
      if (this.rev <= 0) {
        this.stuck = 0;
        this.roomy = false;
      }
      return;
    }
    const la = (fl ? 5 + v * 0.42 : 3.2 + v * 0.5) + c.spec.mass / 4000;
    const e = this.aim(la);
    const dist = Math.hypot(o[0] - p.x, o[1] - p.z);
    let st = Math.atan2(2 * c.wb * Math.sin(e), Math.max(2, dist));
    if (this.wob > 0) {
      this.wob -= dt;
      st += Math.sin(this.wob * 13) * 0.09 * this.wob;
    }
    const lim = Math.min(c.spec.steer, Math.atan((c.wb * 7.5) / Math.max(1, v * v)) + 0.045);
    C.steer = clamp(st / lim, -1, 1);
    C.hand = false;
    const off = Math.abs(e) > 0.9 ? 4 : 1e9;
    const vt = Math.min(this.vt, off);
    this.v = v;
    const er = vt - v;
    if (vt < 0.15 && v < 1.2) {
      C.gas = 0;
      C.brake = 0.8;
    } else {
      C.gas = clamp(er * (fl ? 0.9 : 0.5) + 0.12 + (vt > 0.3 ? c.fwd.y * 3 : 0), 0, fl ? 1 : 0.75);
      C.brake = er < -0.8 ? clamp(-er * 0.2, 0.05, 1) : 0;
      if (C.brake) C.gas = 0;
    }
    if (vt > 1 && Math.abs(v) < 0.5 && (!this.waiting || vt > 3) /* somebody is in front, but there is room to go: something else holds him */) {
      this.stuck += dt;
      if (this.stuck > (fl ? 1.2 : 2.6)) {
        this.stuck = 0;
        if (++this.tries % 3 === 0 || pr[1] > 9) {
          this.ghost = 3;
        } else {
          this.rev = 1.3;
          this.roomy = false;
        }
      }
    } else if (v > 3 || (this.waiting && Math.abs(v) >= 0.5)) {
      this.stuck = 0;
      if (this.tries && Math.random() < dt * 0.1) this.tries = 0;
    }
  }
  /** Angle to the point `la` metres ahead on the line; leaves the point in `o`. */
  private aim(la: number) {
    const c = this.c;
    this.path!.at(Math.min(this.path!.len, this.s + la), o, this.dodge);
    return wrap(Math.atan2(o[0] - c.position.x, o[1] - c.position.z) - c.yaw);
  }
  private brakeOnly() {
    const c = this.c;
    this.v = Math.max(0, this.v * 0.96 - 0.05);
    if (c.kin) {
      if (this.v > 0.1 && this.path && !this.done) {
        this.vt = 0;
        this.slide(1 / 60);
        return;
      }
      c.prev();
      c.speed = 0;
      this.v = 0;
      if (Math.hypot(this.x.me().x - c.position.x, this.x.me().z - c.position.z) < 56) c.setKin(false);
      return;
    }
    c.ctl.gas = 0;
    c.ctl.steer = 0;
    c.ctl.brake = c.speed > 0.4 ? 0.7 : 1;
    c.ctl.hand = false;
  }
  // ---- decisions, about ten times a second
  private plan(me: THREE.Vector3, far: number) {
    const c = this.c,
      g = this.x.g,
      T = 0.1;
    this.honk -= T;
    this.waiting = false;
    if (this.mode === 'chase') {
      this.planChase(me, T);
      if (this.direct) return;
    }
    const L = this.path;
    if (!L) return;
    L.at(this.s + 1, o);
    let v = o[4] * (this.mode === 'traffic' ? this.cruise : 1);
    const race = this.mode === 'flee' ? this.ai!.race : undefined;
    if (race) {
      v = Math.min(v * race.grip, this.ai!.speed ?? 18);
      if (this.boost > 0) {
        this.boost -= T;
        v *= 0.8;
      }
    } else if (this.mode === 'flee') {
      // rubber band on the gap to the player
      const sp = this.ai!.speed ?? 21;
      const k = far < 18 ? 1.3 : far < 35 ? 1.15 : far < 65 ? 1 : far < 95 ? 0.8 : far < 125 ? 0.6 : 0.36;
      this.boost -= T;
      v = Math.min(v, sp);
      v = Math.min(sp * 1.35, v * Math.min(1.12, k) * (k > 1.12 && o[4] > sp * 0.9 ? k / 1.12 : 1));
      if (this.boost > 0) v *= 1.08;
      if (far > 135) v = Math.min(v, 5);
      if (c.health < c.maxHealth * 0.3) v *= 0.82;
    }
    if (this.mode !== 'path' || !this.ai?.loop) {
      const left = L.len - this.s;
      if (this.mode !== 'traffic') v = Math.min(v, Math.sqrt(2 * 3 * Math.max(0, left - 1)) + 0.2);
    }
    if (this.mode === 'traffic') {
      v = Math.min(v, this.turn(L));
      this.full = squareAt(c.position.x, c.position.z, 15) && !this.x.g.world.onDeck(c.position.x, c.position.z, c.position.y) ? crush(this.x.g.sky.time) : 0;
      if (this.full) v = Math.min(v, (13 - 8 * this.full) * this.cruise);
      if (c.mute) v = Math.min(v, 4.2 * this.cruise);
      else if (c.look === 'tractor') v = Math.min(v, 6);
      else if (v > 12) {
        /* the open road: lorries and three-wheelers do not get as fast as cars */ if (c.kind === 'zarang') v = 12;
        else if (c.kind === 'truck' && v > 13) v = 13 + (v - 13) * 0.35;
      }
      if (this.crowd) v = Math.min(v, Math.max(4.2, 9 - this.crowd * 0.8));
      v = this.pullOver(T, v);
      this.signal(L);
    }
    /* a mission may slow him down on the way */ if (this.mode === 'path') v = Math.min(v, this.ai!.speed ?? 1e9);
    const fear = this.mode === 'traffic' && this.fearT > 0,
      into = fear && this.into();
    if (fear) {
      this.fearT -= T;
      if (!into) v = Math.min(v * 1.4, Math.max(v, 14));
    }
    this.want = v;
    this.look(me, v, far);
    const sb = this.mode === 'flee' ? 6 : 3.6;
    const stand =
      this.mode === 'flee' ? 0.5 : this.blocker && this.blocker === this.x.player && this.x.player.fwd.dot(c.fwd) > 0.3 ? 6.5 /* room for the camera */ : 2.2;
    if (this.gap < 1e8) {
      const room = Math.max(0, this.gap * this.share - stand);
      if (this.mode === 'flee' || this.mode === 'chase') v = Math.min(v, Math.sqrt(2 * sb * 0.7 * room + this.bv * this.bv));
      else {
        /* a second behind whoever drives in front, and a speed from which he can still stop */ const b = 2.4,
          T = this.bv > 0.5 ? 1 : 0.4;
        v = Math.min(v, Math.sqrt(b * b * T * T + 2 * b * room + this.bv * this.bv) - b * T);
      }
      if (room < 0.3 && this.bv < 0.4) v = 0;
    }
    if (this.meet > 0 && this.mode === 'traffic') v = Math.min(v, this.meet);
    if (this.mode === 'flee' && this.ghost > 0) v = Math.min(v, 4.5);
    /* pushing through a jam */ if (this.stopped > 0 && this.mode === 'traffic') v = 0;
    if (into) {
      v = 0;
      this.honk = 1;
      if (Math.abs(c.speed) > 0.6) this.shock = 0;
      else if ((this.shock += T) > 0.7 && !c.kin && this.rev <= 0) {
        this.shock = -4;
        this.about();
      }
    }
    this.vt = v;
    this.unblock(T, far);
    if (this.mode === 'traffic' && !c.kin && Math.abs(this.dodge) > 0.25) {
      /* the wall may come closer further on */ const side = this.dodge > 0 ? 1 : -1,
        most = Math.max(0, this.wall(side, 5 + c.model.hl + Math.max(0, c.speed) * 1.3) - c.model.hw - 0.25);
      if (Math.abs(this.dodge) > most) this.dodge = side * most;
    }
  }
  /** Shared taxis and vans pull over now and then: 0 driving, 1 pulling in, 2 standing, 3 pulling out. */ halt = 0;
  private haltT = 15 + Math.random() * 60;
  private haltS = 0;
  /** how crowded the square is that he drives on */ private full = 0;
  /** other road users close to the lane */ private crowd = 0;
  private pullOver(T: number, v: number): number {
    const c = this.c,
      L = this.path!;
    this.haltT -= T;
    if (!this.halt) {
      if (
        this.haltT > 0 ||
        (c.kin === false && c.speed < 2) ||
        this.queue ||
        this.cross ||
        this.hold ||
        !(c.kind === 'taxi' || c.kind === 'van' || c.look === 'cargo')
      )
        return v;
      this.haltT = 4;
      L.at(this.s + 16, o);
      if (o[6] || o[4] < (this.full ? 5 : 9) || this.x.g.world.nearestRoad(o[0], o[1], 8, 6.5) === null) return v;
      for (const r of this.x.roads.rings) if (Math.hypot(r.x - o[0], r.z - o[1]) < 45) return v;
      const side = 1 + c.model.hw,
        rows = (this.x.g.vehicles as unknown as { parkedAt(x: number, z: number, p: number): unknown }).parkedAt;
      const h0 = Math.atan2(o[2], o[3]);
      for (let q = 8; q <= 24; q += 2) {
        L.at(this.s + q, o, side);
        if (o[6] || Math.abs(wrap(Math.atan2(o[2], o[3]) - h0)) > 0.15 || rows(o[0], o[1], 0.4) || this.x.roads.inBuilding(o[0], o[1])) return v;
        if (this.x.list.some((k) => k !== c && Math.hypot(k.position.x - o[0], k.position.z - o[1]) < 4)) return v;
      }
      if (this.x.nearMission(c.position.x, c.position.z, 90) || this.x.list.some((q) => q.story && q.position.distanceToSquared(c.position) < 6400)) {
        this.haltT = 8;
        return v;
      } // not beside a mission car or at a mission spot
      this.halt = 1;
      this.haltT = 12;
      this.haltS = this.s + 18;
    }
    if (this.halt === 1 && (this.haltT <= 0 || this.blocked > 3)) {
      this.halt = 0;
      this.haltT = 50;
      this.dodge = 0;
      c.blink = 0;
    } /* somebody stands there: give it up */
    if (this.halt === 1) {
      this.dodge = 1;
      this.dodgeT = 1;
      c.blink = -1;
      const left = this.haltS - this.s;
      if (left < 0.6 && Math.abs(c.speed) < 0.5) {
        this.halt = 2;
        this.haltT = 6 + Math.random() * 7;
        this.x.dropOff(c);
      }
      return Math.min(v, left < 0.4 ? 0 : Math.sqrt(3 * left));
    }
    if (this.halt === 2) {
      this.dodge = 1;
      this.dodgeT = 1;
      c.blink = 2;
      this.waiting = true;
      if (this.haltT > 0) return 0;
      for (const q of this.x.list)
        if (q !== c && Math.abs(q.speed) > 1) {
          const dx = q.position.x - c.position.x,
            dz = q.position.z - c.position.z,
            a = dx * c.fwd.x + dz * c.fwd.z;
          if (a < 3 && a > -22 && Math.abs(dx * c.left.x + dz * c.left.z) < 4 && q.fwd.dot(c.fwd) > 0.3) return 0;
        }
      this.halt = 3;
      this.haltT = 3;
    }
    if (this.halt === 3) {
      c.blink = 1;
      this.dodge = 0;
      if (this.haltT <= 0) {
        this.halt = 0;
        this.haltT = (50 + Math.random() * 90) * (1 - 0.7 * this.full);
        c.blink = 0;
      }
    }
    return v;
  }
  /** Indicator for a real turn just ahead. */
  private signal(L: Path) {
    const c = this.c;
    if (this.halt) return;
    L.at(this.s + 2, o);
    const h = Math.atan2(o[2], o[3]);
    L.at(this.s + 18, o);
    const d = wrap(Math.atan2(o[2], o[3]) - h);
    if (Math.abs(d) > 0.75 && c.speed < 10) {
      c.blink = Math.sign(d);
      this.sigT = 0.8;
    } else if ((this.sigT -= 0.1) <= 0) c.blink = this.dodge < -0.9 ? 1 : 0;
  }
  private sigT = 0;
  private bv = 0;
  /** part of the gap that is ours to use: whoever comes the other way needs the rest */ private share = 1;
  /** seconds without moving, except to let people out */ idle = 0;
  /** speed for squeezing past someone in a narrow lane, 0 when there is nobody */ private meet = 0;
  /** waiting at a roundabout */ hold = false;
  /** close to one: everybody keeps to the lane */ private ring = false;
  private stale = 0;
  private honks = 0;
  /** place in the line behind a waiting car */ queue = 0;
  private cross = false;
  /** Speed allowed by the tiny roundabouts: wait at the edge until the one inside is out. */
  private turn(L: Path) {
    const c = this.c,
      now = this.x.g.time;
    let v = 1e9;
    this.hold = false;
    this.cross = false;
    this.ring = false;
    for (const r of this.x.roads.rings) {
      const d = Math.hypot(r.x - c.position.x, r.z - c.position.z);
      if (d < r.r + 42) this.ring = true;
      if (d > r.r + 45) {
        if (r.who === c) r.who = null;
        continue;
      }
      const w = r.who as Car | null;
      if (w && w !== c && (w.gone || w.dead || w.driver !== 'ai' || now - r.t > 14)) r.who = null;
      let e = -1;
      for (let q = 0; q <= 28; q += 2) {
        L.at(this.s + q, o);
        if (Math.hypot(o[0] - r.x, o[1] - r.z) < r.r + 1.5) {
          e = q;
          break;
        }
      }
      if (r.who === c) {
        if (d < r.r + 1) r.in = true;
        if ((r.in && d > r.r + c.model.hl + 1) || (e < 0 && d > r.r + 6)) r.who = null;
        else this.cross = true;
        continue;
      }
      if (e < 0 || d < r.r + 1.5) continue;
      /* the one inside is past this entry and moving off: follow it in */ if (r.who && r.in && !this.queue && e < 12 && r.who !== c) {
        const q = r.who as Car,
          dx = q.position.x - c.position.x,
          dz = q.position.z - c.position.z;
        if (dx * dx + dz * dz > (q.model.hl + c.model.hl + 4) ** 2 && q.vel.x * dx + q.vel.z * dz > 0 && Math.abs(q.speed) > 1.5) r.who = null;
      }
      if (!r.who && !this.queue) {
        if (e < 12) {
          r.who = c;
          r.in = false;
          r.t = now;
          this.cross = true;
        }
        continue;
      }
      const room = e - c.model.hl - 3;
      v = Math.min(v, room < 0.4 ? 0 : Math.sqrt(5 * room));
      if (room < 3) {
        this.hold = true;
        this.waiting = true;
      }
    }
    return v;
  }
  /** Nearest thing in the lane ahead: sets gap, bv (its speed along the lane) and blocker. */
  private look(me: THREE.Vector3, v: number, far: number) {
    const c = this.c,
      L = this.path!,
      reach = clamp(7 + (c.speed * c.speed) / 5 + v * 0.8, 9, this.mode === 'flee' ? 34 : this.mode === 'traffic' ? 70 : 46),
      hw = Math.min(c.model.hw, 1.3) + (this.mode === 'flee' ? 0.25 : 0.4);
    this.gap = 1e9;
    this.blocker = null;
    this.bv = 0;
    this.share = 1;
    this.crowd = 0;
    const calm = this.mode === 'traffic' || this.mode === 'path',
      n = Math.ceil(reach / 2),
      turn = Math.max(9, 3 * c.model.hl) /* a lorry needs more road to get to the side */;
    const lx = LX,
      lz = LZ,
      ly = LY,
      D = this.x.g.world.decks;
    for (let i = 0; i <= n; i++) {
      const s = this.s + c.model.hl + i * 2;
      if (!L.loop && s > L.len + 4) {
        lx[i] = 1e9;
        continue;
      }
      const w = Math.min(1, (i * 2 + 2) / turn);
      L.at(s, o, this.dodge * w + this.lat * (1 - w));
      lx[i] = o[0];
      lz[i] = o[1];
      const k = D && D.at(o[0], o[1], 2);
      /* the height of the lane, where another road lies above or below it */ ly[i] = !k ? NaN : o[6] || !Decks.open(k) ? k.y : this.x.g.world.heightAt(o[0], o[1]);
      if (i === 1) {
        TX[0] = o[2];
        TX[1] = o[3];
      }
    }
    const near = Math.max(2, Math.abs(c.speed));
    /** x, y, z, radius, speed. `side`: how much air to leave beside it. */
    const test = (x: number, y: number, z: number, r: number, vx: number, vz: number, who: unknown, side = hw) => {
      const dx = x - c.position.x,
        dz = z - c.position.z;
      if (dx * dx + dz * dz > (reach + 8) ** 2 || dx * c.fwd.x + dz * c.fwd.z < c.model.hl * 0.6) return;
      const R2 = (side + r) ** 2,
        cross = calm && Math.abs(vx * c.left.x + vz * c.left.z) > 0.35;
      for (let i = 0; i <= n; i++) {
        let a = x - lx[i],
          b = z - lz[i],
          hit = a * a + b * b < R2;
        if (Math.abs(y - ly[i]) > 2.6) continue;
        if (!hit && cross) {
          /* where he will be when we get there */ const t = Math.min(2.5, (i * 2) / near),
            e = a + vx * t,
            f = b + vz * t;
          if ((hit = e * e + f * f < R2)) {
            a = e;
            b = f;
          }
        }
        if (!hit) continue;
        const k = i < n && lx[i + 1] < 1e8 ? i : i - 1;
        let tx = TX[0],
          tz = TX[1];
        if (k >= 0) {
          const u = lx[k + 1] - lx[k],
            w = lz[k + 1] - lz[k],
            l = Math.hypot(u, w) || 1;
          tx = u / l;
          tz = w / l;
        }
        const along = vx * tx + vz * tz,
          g = Math.max(0, calm ? i * 2 + Math.max(0, a * tx + b * tz) - r * 0.65 : i * 2 - r * 0.5),
          sh = calm && along < -0.8 ? near / (near - along) : 1;
        if (g * sh < this.gap * this.share) {
          this.gap = g;
          this.share = sh;
          this.blocker = who;
          this.bv = Math.max(0, along);
        }
        return;
      }
    };
    if (this.mode !== 'flee' || this.ghost <= 0)
      for (const q of this.x.list) {
        if (q === c) continue;
        const first = this.yields(q);
        if (first && !calm) continue;
        const h = q.model.hl - 0.6,
          w = Math.min(0.95, q.model.hw),
          side = calm && (first || q.fwd.dot(c.fwd) < -0.4) ? c.model.hw + 0.1 : hw;
        for (const k of q.model.hl > 3 ? K5 : q.spec.bike ? K1 : K3)
          test(q.position.x + q.fwd.x * h * k, q.position.y, q.position.z + q.fwd.z * h * k, w, q.vel.x, q.vel.z, q, side);
        if (q.trailer)
          for (const k of K3)
            test(q.trailer.x + Math.sin(q.trailer.yaw) * k * 1.3, q.position.y, q.trailer.z + Math.cos(q.trailer.yaw) * k * 1.3, 0.95, q.vel.x, q.vel.z, q, side);
      }
    if (far < reach + 10 && !this.x.player) {
      const u = this.x.g.player.velocity;
      test(me.x, me.y, me.z, 0.45, u?.x || 0, u?.z || 0, 'player');
    }
    if (far < 160 && (this.mode !== 'flee' || this.ai!.race)) {
      const now = this.x.g.time;
      for (const p of this.x.g.npcs.list)
        if (!p.down && !p.seated) {
          const q = p.position,
            dx = q.x - c.position.x,
            dz = q.z - c.position.z;
          if (dx * dx + dz * dz > (reach + 8) ** 2) continue;
          if (dx * dx + dz * dz < 200 && Math.abs(q.y - c.position.y) < 3 && dx * c.fwd.x + dz * c.fwd.z > 0 && Math.abs(dx * c.left.x + dz * c.left.z) < 3) this.crowd++;
          const m = moved(p, q, now);
          test(q.x, q.y, q.z, 0.4, m.vx, m.vz, p);
        }
      for (const b of beasts()) {
        if ((b.x - c.position.x) ** 2 + (b.z - c.position.z) ** 2 > (reach + 8) ** 2) continue;
        const m = moved(b, b, now);
        test(b.x, this.x.g.world.heightAt(b.x, b.z), b.z, 0.6, m.vx, m.vz, b);
      }
      for (const b of tame) {
        const q = b.position;
        if ((q.x - c.position.x) ** 2 + (q.z - c.position.z) ** 2 > (reach + 8) ** 2) continue;
        const m = moved(b, q, now);
        test(q.x, q.y, q.z, 0.6, m.vx, m.vz, b);
      }
    }
    if (this.mode === 'traffic') this.squeeze(lx, lz, n);
  }
  /** Someone comes the other way: both move to their right as far as there is room, and roll past each other slowly when it is tight. */
  private squeeze(lx: Float64Array, lz: Float64Array, n: number) {
    const c = this.c;
    this.meet = 0;
    let best = 1e9,
      sep = 0,
      need = 0,
      at = 0;
    for (const q of this.x.list) {
      if (q === c || q.fwd.dot(c.fwd) > -0.4 || q.dead || this.apart(q.position)) continue;
      const dx = q.position.x - c.position.x,
        dz = q.position.z - c.position.z,
        a = dx * c.fwd.x + dz * c.fwd.z;
      if (a < -c.model.hl || a > 48 || (!q.driver && a > 24) || Math.abs(dx * c.left.x + dz * c.left.z) > 12) continue;
      let j = 0,
        d = 1e9;
      for (let i = 0; i <= n; i++) {
        const e = (q.position.x - lx[i]) ** 2 + (q.position.z - lz[i]) ** 2;
        if (e < d) {
          d = e;
          j = i;
        }
      }
      if (a > best || lx[j] > 1e8) continue;
      const k = Math.min(j, n - 1);
      if (lx[k + 1] > 1e8) continue;
      const u = lx[k + 1] - lx[k],
        w = lz[k + 1] - lz[k],
        l = Math.hypot(u, w) || 1,
        S = -(-(q.position.x - lx[j]) * w + (q.position.z - lz[j]) * u) / l /* he is this far to the left of our line */,
        N = c.model.hw + Math.min(q.model.hw, 1.3) + 0.45;
      if (S > N + 0.5 || S < -2.5) continue;
      best = a;
      sep = S;
      need = N;
      at = j * 2;
    }
    if (best > 1e8) return;
    if (sep < need) {
      const go = clamp(Math.max(0, this.dodge) + (need - sep) * 0.6, 0, 2.4);
      const wall = this.wall(1, Math.min(at + 4, 24)) - c.model.hw - 0.3;
      let ok = 0;
      for (let d = 0.3; d <= go + 0.01 && d <= wall; d += 0.3) {
        if (!this.room(d, Math.min(at + 4, 24))) break;
        ok = d;
      }
      if (this.halt !== 1 && this.halt !== 2) {
        this.dodge = ok;
        this.dodgeT = 0.6;
      }
    }
    this.meet = best < 26 || sep < need ? clamp(3 + (sep - need + 0.45) * 7 + Math.max(0, best - 14) * 0.35, 2.2, 14) : 0;
  }
  /** Free distance from the line to a wall, a stall or a post, to the right (1) or to the left (-1), over the next `len` metres. Walls are solid only near the player. */
  private wall(side: 1 | -1, len: number) {
    const L = this.path!,
      max = 7;
    let m = max;
    for (let q = 0, i = 0; q <= len; q += 1.5) {
      L.at(this.s + q, o);
      ro.set(o[0], 0, o[1]);
      ro.y = ((o[6] && this.x.g.world.decks?.at(o[0], o[1], 2)?.y) || this.x.roads.ground(o[0], o[1])) + (i++ % 2 ? 0.85 : 0.35); /* walls, and steps before the doors */
      dv.set(-o[3] * side, 0, o[2] * side).normalize();
      const h = this.x.g.physics.raycast(ro, dv, m, G.STATIC | G.PROP);
      if (h && h.dist < m) m = h.dist;
    }
    return m;
  }
  /** Nothing built or parked beside the road at `d` metres to the right, over the next `len` metres. */
  private room(d: number, len: number) {
    const L = this.path!,
      c = this.c,
      rows = (this.x.g.vehicles as unknown as { parkedAt(x: number, z: number, p: number): unknown }).parkedAt;
    for (let q = 2; q <= len; q += 3) {
      L.at(this.s + q, o, d + c.model.hw + (c.trailer ? 0.7 : 0.25));
      if (!o[6] && (this.x.roads.inBuilding(o[0], o[1]) || rows(o[0], o[1], 0.1))) return false;
      for (const k of this.x.list)
        if (k !== c && Math.abs(k.speed) < 0.5 && !this.apart(k.position) && k.fwd.dot(c.fwd) * (k.driver ? 1 : 0) > -0.3) {
          const dx = o[0] - k.position.x,
            dz = o[1] - k.position.z;
          if (Math.abs(dx * k.fwd.x + dz * k.fwd.z) < k.model.hl + 1 && Math.abs(dx * k.left.x + dz * k.left.z) < k.model.hw + 0.15) return false;
        }
    }
    return true;
  }
  /** Two AI drivers in each other's way: the one with the lower id goes first. */
  private yields(q: Car) {
    if (!q.brain || q.driver !== 'ai') return false;
    const b = q.brain;
    if (this.cross && b.hold) return true;
    if (b.blocker === this.c && this.c.id < q.id && this.gap > 0) return true;
    return this.mode === 'flee' ? false : b.ghost > 0;
  }
  private unblock(T: number, far: number) {
    const c = this.c,
      b = this.blocker as Car | null;
    if (this.dodgeT > 0) {
      if (this.rev <= 0) this.dodgeT -= T;
      if (this.dodgeT <= 0 && (b || (Math.abs(this.dodge) > 0.5 && this.mode === 'traffic' && !this.halt && this.beside()))) this.dodgeT = 0.5;
    } else {
      const s = c.mute && this.mode === 'traffic' ? 0.7 : (this.ai?.race?.lane ?? 0);
      /* bicycles keep to the edge */ if (this.dodge !== s) this.dodge = Math.abs(this.dodge - s) < 0.12 ? s : s + (this.dodge - s) * 0.94;
    }
    if (Math.abs(c.speed) > 3) this.honks = 0;
    if (this.over) {
      if (this.dodge > -0.5) this.over = false;
      else if (!this.beside() && !this.oncomingFree(this.dodge, 2.5)) {
        /* somebody comes: back behind him */ this.dodge = 0;
        this.dodgeT = 0;
        this.over = false;
        this.nextTry = c.x.g.time + 2;
      }
    }
    if (!b || this.gap > 26) {
      this.queue = 0;
      this.blocked = Math.max(0, this.blocked - T * 2);
      return;
    }
    const beast = this.blocker instanceof Beast;
    const slow = this.bv < 1.2,
      isCar = b instanceof Object && 'spec' in b;
    this.still = isCar && b === this.x.player && Math.abs(b.speed) < 0.5 ? this.still + T : 0;
    if (Math.abs(c.speed) < 1.5) {
      this.blocked += T;
      this.waiting = this.gap < 9;
    }
    if (this.ring && this.mode === 'traffic') {
      if (this.dodge < -0.5 && !this.beside()) {
        this.dodge = 0;
        this.dodgeT = 0;
      }
      this.stale = Math.abs(c.speed) < 0.5 && isCar && !!b.brain ? this.stale + T : 0;
      if (this.stale > 13) {
        this.stale = 0;
        this.ghost = 4;
      }
    }
    const line = isCar && b.brain && this.mode === 'traffic' ? (b.brain.hold ? 1 : b.brain.queue ? b.brain.queue + 1 : 0) : 0;
    this.queue = line > 6 ? 0 : line;
    if (this.queue) {
      this.blocked = Math.min(this.blocked, 1);
      return;
    } // no overtaking in a queue
    if (this.blocked > 1.6 && this.honk <= 0 && far < 90 && this.honks < 2 && c.x.g.time > quiet) {
      this.honk = [6, 0][this.honks++] + Math.random() * 4;
      quiet = c.x.g.time + 10;
      c.horn();
    } // twice, one car at a time and seldom, then patience
    if (!isCar && this.mode === 'traffic' && c.speed > 3 && this.gap < 15 && far < 70 && c.x.g.time > quiet) {
      quiet = c.x.g.time + 25;
      c.horn();
    } // "mind out!"
    // bicycles, tractors and hand carts are passed on the left when the other lane is free, and lorries too out in the country
    const fast = this.want > 14.5;
    if (
      isCar &&
      (this.mode === 'traffic' || this.ai?.passes) &&
      !c.mute &&
      !this.halt &&
      !this.ring &&
      b.speed > 0.8 &&
      this.bv < (fast ? 16 : 6.2) &&
      this.bv < this.want * (fast ? 0.86 : 0.72) &&
      this.gap < (fast ? 24 : 16) &&
      c.x.g.time > this.nextTry
    ) {
      this.nextTry = c.x.g.time + 0.4;
      this.path!.project(b.position.x, b.position.z, this.s, 60, pr);
      const d = pr[0] - Math.min(b.model.hw + 0.3, 1.5) - c.model.hw - 0.7,
        T = (this.gap + 2 * b.model.hl + 2 * c.model.hl + 5) / Math.max(1.5, this.want - this.bv);
      if (d > -3.9 && T < 9 && this.oncomingFree(d, T) && this.wall(-1, 27) > c.model.hw + 0.35 - d) {
        this.dodge = d;
        this.dodgeT = 2;
        this.over = true;
        if (far < 70 && c.x.g.time > quiet && Math.random() < 0.25) {
          quiet = c.x.g.time + 25;
          c.horn(); /* a short horn before passing, as many do here */
        }
      }
    }
    if (this.ai?.race && this.gap < 22 && this.bv < this.want - 0.7 && c.x.g.time > this.nextTry) {
      this.pass(b as Car);
      return;
    }
    const eager =
      this.mode === 'flee' ||
      (beast && this.blocked > 1) ||
      (isCar && !!b.brain?.halt && this.gap < 24) ||
      (isCar && (!b.driver || b.dead) && this.gap < 24) ||
      (this.still > 1.2 && this.gap < 24);
    if (slow && (eager || this.blocked > 3.5) && c.x.g.time > this.nextTry && !(this.ring && isCar && b.brain && !b.dead)) {
      // go round, on the free side
      this.nextTry = c.x.g.time + 0.5;
      const bp = this.blocker instanceof Beast ? this.blocker : ((b as unknown as { position?: THREE.Vector3 }).position ?? this.x.me());
      this.path!.project(bp.x, bp.z, this.s, 60, pr);
      const need = (isCar ? Math.min(b.model.hw + 0.35, 1.7) : beast ? 0.9 : 0.6) + c.model.hw + 0.75;
      const L = pr[0] - need,
        R = pr[0] + need;
      const max = this.blocked > 9 ? 6 : 4.2;
      const pick = Math.abs(L) < Math.abs(R) * 1.5 ? [L, R] : [R, L];
      for (const d of pick)
        if (
          Math.abs(d) < max &&
          (this.mode === 'flee' ||
            (this.oncomingFree(d) && (this.mode !== 'traffic' || this.wall(d > 0 ? 1 : -1, this.gap + 9) > Math.abs(d) + c.model.hw + 0.2)))
        ) {
          this.dodge = d;
          this.dodgeT = 1 + c.model.hl;
          break;
        }
    }
    if (this.rev > 0 && this.roomy && (this.gap > 7 || !this.behindFree())) this.rev = 0;
    else if (
      this.mode !== 'flee' &&
      !c.kin &&
      this.rev <= 0 &&
      slow &&
      this.blocked > 3.5 &&
      this.gap < 5 &&
      Math.abs(this.dodge - this.lat) > 0.5 &&
      c.x.g.time > this.nextRev &&
      this.behindFree()
    ) {
      this.rev = Math.max(2.6, c.model.hl);
      this.roomy = true;
      this.nextRev = c.x.g.time + 8;
    } /* nose to nose: make room, then go round */
    if (this.mode === 'flee' && this.blocked > 2.5) {
      this.ghost = 4;
      this.blocked = 0;
      this.rev = 0;
    } // boxed in: shove the cars aside
    if (this.mode === 'traffic' && this.blocked > 14 && isCar) {
      this.ghost = 4;
      this.blocked = 5;
    }
  }
  /** Race: past somebody slower, on the side with more room, and never off the road. */
  private pass(b: Car) {
    const c = this.c,
      p = this.blocker instanceof Beast ? this.blocker : (b.position ?? this.x.me());
    this.nextTry = c.x.g.time + 0.6;
    const w = this.ai!.race!.wide ?? (this.x.g.world.nearestRoad(p.x, p.z, 9, 0)?.road.w ?? 6) / 2 - 0.4;
    this.path!.project(p.x, p.z, this.s, 60, pr);
    const need = (b.model?.hw ?? 0.4) + c.model.hw + 0.55,
      l = pr[0] - need,
      r = pr[0] + need,
      d = l < -w || (r <= w && Math.abs(r - this.lat) < Math.abs(l - this.lat)) ? r : l;
    if (Math.abs(d) <= w) {
      this.dodge = d;
      this.dodgeT = 1.8;
    }
  }
  /** backing up to get round something */ private roomy = false;
  private nextRev = 0;
  /** how long the player's car has been standing in the way */ private still = 0;
  /** Nothing within reach behind the car. */
  private behindFree() {
    const c = this.c,
      clear = (x: number, z: number, r: number) => {
        const dx = x - c.position.x,
          dz = z - c.position.z,
          a = dx * c.fwd.x + dz * c.fwd.z;
        return a > 0 || a < -(c.model.hl + r + 2) || Math.abs(dx * c.left.x + dz * c.left.z) > c.model.hw + 0.9;
      };
    for (const q of this.x.list) if (q !== c && !this.apart(q.position) && !clear(q.position.x, q.position.z, q.model.hl)) return false;
    for (const p of this.x.g.npcs.list) if (!this.apart(p.position) && !clear(p.position.x, p.position.z, 0.5)) return false;
    const m = this.x.me();
    return !!this.x.player || this.apart(m) || clear(m.x, m.z, 0.5);
  }
  /** Speed the driver would like without anyone in front. */ private want = 0;
  /** A car right beside this one: do not cut in yet. */
  private beside() {
    const c = this.c;
    for (const q of this.x.list) {
      if (q === c || this.apart(q.position)) continue;
      const dx = q.position.x - c.position.x,
        dz = q.position.z - c.position.z,
        a = dx * c.fwd.x + dz * c.fwd.z,
        mine = q === this.x.player && Math.abs(q.speed) < 0.5;
      /* standing in the way: hold the line until past it */ if (
        a > -(c.model.hl + q.model.hl + (q.trailer ? 6 : 1.6)) &&
        a < c.model.hl + q.model.hl + (q.trailer ? 6 : mine ? 12 : 1.6) &&
        Math.abs(dx * c.left.x + dz * c.left.z) < 4 &&
        (mine || (this.dodge < -0.5 && q.fwd.dot(c.fwd) > 0))
      )
        return true;
    }
    return false;
  }
  /** in the other lane to pass someone */ private over = false;
  /** The other lane at `d` stays free for `T` seconds. */
  private oncomingFree(d: number, T = 4) {
    const c = this.c,
      L = this.path!;
    if (this.mode !== 'traffic') {
      if (d > 0) return true;
      for (const q of this.x.list)
        if (q !== c && q.speed > 1.5 && !this.apart(q.position)) {
          const dx = q.position.x - c.position.x,
            dz = q.position.z - c.position.z;
          if (dx * dx + dz * dz < 1600 && dx * c.fwd.x + dz * c.fwd.z > 0 && q.fwd.dot(c.fwd) < -0.5) return false;
        }
      return true;
    }
    const v = Math.max(3, c.speed),
      b = this.blocker;
    for (const q of this.x.list) {
      if (q === c || q === b || this.apart(q.position)) continue;
      const dx = q.position.x - c.position.x,
        dz = q.position.z - c.position.z,
        r2 = dx * dx + dz * dz;
      if (r2 > 22500 || dx * c.fwd.x + dz * c.fwd.z < -2) continue;
      const to = q.fwd.dot(c.fwd) < -0.3 && q.speed > 0.8,
        far = to ? (v + q.speed) * T + 10 : Math.min(this.gap, 26) + 12;
      if (r2 > far * far) continue;
      const s = L.project(q.position.x, q.position.z, this.s, Math.max(150, far), pr);
      if (pr[1] > 7 || s - this.s > far) continue;
      if (to ? d < 0.5 && pr[0] < 2.5 : Math.abs(pr[0] - d) < c.model.hw + q.model.hw + 0.2) return false;
    }
    return true;
  }
  private planChase(_me: THREE.Vector3, T: number) {
    const c = this.c,
      t = this.ai!.target?.();
    if (!t) {
      this.path = null;
      this.direct = false;
      return;
    }
    const d = Math.hypot(t.x - c.position.x, t.z - c.position.z);
    this.repath -= T;
    const was = this.direct;
    this.direct = !this.apart(t) && (d < (was ? 48 : 34) || (!!this.path && this.s > this.path.len - 6 && d < 160));
    if (!this.direct && (this.repath <= 0 || !this.path || was)) {
      this.repath = 1.6;
      const r = this.x.roads.route(c.position.x, c.position.z, t.x, t.z, c.position.y, t.y);
      r.unshift(this.here());
      if (r.length > 2) {
        const [a, b, e] = r;
        if ((b[0] - a[0]) * (e[0] - b[0]) + (b[1] - a[1]) * (e[1] - b[1]) < 0) r.splice(1, 1);
      }
      this.done = false;
      const lead = this.x.player ? Math.abs(this.x.player.speed) : 4;
      this.line(r, clamp(Math.max(lead * 1.12, 12) + (d - 40) * 0.09, 10, (this.ai!.speed ?? c.spec.top) * (d > 90 ? 1.1 : 1)));
    }
  }
  private driveDirect(dt: number) {
    const c = this.c,
      t = this.ai!.target!(),
      C = c.ctl;
    const pc = this.x.player;
    let tx = t.x,
      tz = t.z,
      tv = 0;
    if (pc && pc !== c && Math.hypot(pc.position.x - t.x, pc.position.z - t.z) < 4) {
      tv = Math.max(0, pc.speed);
      const lead = clamp(c.position.distanceTo(pc.position) / 22, 0, 0.9);
      tx += pc.vel.x * lead;
      tz += pc.vel.z * lead;
      if (this.slot) {
        tx += pc.fwd.x * this.slot[1] - pc.fwd.z * this.slot[0];
        tz += pc.fwd.z * this.slot[1] + pc.fwd.x * this.slot[0];
      }
    }
    let back = 0;
    if (pc && pc !== c && tv > (this.slot ? 5 : 2.5)) {
      /* the police box in; others hang back now and then, in slow streets too */ const a =
        (c.position.x - pc.position.x) * pc.fwd.x + (c.position.z - pc.position.z) * pc.fwd.z;
      if (this.rest > 0) {
        this.rest -= dt;
        back = 1;
      } else {
        if (!this.slot) {
          tx += pc.fwd.z * this.side;
          tz -= pc.fwd.x * this.side;
        }
        if (a < 1 && a > -10 && (this.tail += dt) > 3.2) {
          this.tail = 0;
          this.rest = 5.5;
          this.side = this.side > 0 ? -2.3 : 2.3;
        }
      }
    }
    const dx = tx - c.position.x,
      dz = tz - c.position.z,
      d = Math.hypot(dx, dz);
    let e = wrap(Math.atan2(dx, dz) - c.yaw);
    if (this.rev > 0) {
      this.rev -= dt;
      C.gas = -0.8;
      C.brake = 0;
      C.steer = -Math.sign(e);
      return;
    }
    let vt = tv + Math.max(0, d - (pc ? 2 : 7)) * 0.55 + (pc && tv > 3 ? 2 : 0);
    if (back) vt = Math.max(Math.min(3, tv - 1.5), tv + clamp((d - 17) * 0.6, -6, 6));
    vt = Math.min(vt, this.ai!.speed ?? c.spec.top);
    if (Math.abs(e) > 0.6) vt = Math.min(vt, 9);
    if (((this.think * 100) | 0) % 3 === 0) {
      const L = 5 + c.speed * 0.7;
      let best = 0;
      this.steerAway = 0;
      ro.copy(c.position);
      ro.y += 0.9;
      for (const a of [0, 0.3, -0.3]) {
        dv.set(Math.sin(c.yaw + a), c.fwd.y, Math.cos(c.yaw + a)).normalize();
        const h = this.x.g.physics.raycast(ro, dv, L, SOLID);
        if (h && h.normal.y < 0.6) {
          const w = 1 - h.dist / L;
          if (w > best) {
            best = w;
            this.steerAway = (a > 0 ? -1 : a < 0 ? 1 : e > 0 ? 1 : -1) * w;
          }
        }
      }
    }
    if (d > 7) e += this.steerAway * 1.2;
    const lim = Math.min(c.spec.steer, Math.atan((c.wb * 7.5) / Math.max(1, c.speed ** 2)) + 0.045);
    C.steer = clamp(Math.atan2(2 * c.wb * Math.sin(e), Math.min(d, 6 + c.speed * 0.4)) / lim, -1, 1);
    if (Math.abs(e) > 1.9 && d < 16 && c.speed < 4) {
      this.rev = 0.9;
      return;
    }
    const er = vt - c.speed;
    C.gas = clamp(er * 0.7, 0, 1);
    C.brake = er < -1.5 ? clamp(-er * 0.18, 0, 1) : 0;
    C.hand = false;
    if (vt < 0.5) {
      C.gas = 0;
      C.brake = 0.9;
    }
    this.v = c.speed;
    if (vt > 2 && Math.abs(c.speed) < 0.5) {
      this.stuck += dt;
      if (this.stuck > 1.3) {
        this.stuck = 0;
        if (d > 6) this.rev = 1.2;
      }
    } else this.stuck = 0;
  }
  private steerAway = 0;
  /** how long it has been on the player's bumper, how long it hangs back, and the side it comes from */ private tail = 0;
  private rest = 0;
  private side = Math.random() < 0.5 ? 2.3 : -2.3;
}
/** no second driver honks before this */ let quiet = 0;
const LX = new Float64Array(40),
  LY = new Float64Array(40),
  LZ = new Float64Array(40),
  TX = [0, 0],
  K1 = [0],
  K3 = [-1, 0, 1],
  K5 = [-1, -0.5, 0, 0.5, 1];
/** How people and animals move, from where they were a moment ago. */
interface Pace {
  x: number;
  z: number;
  t: number;
  vx: number;
  vz: number;
}
const paces = new WeakMap<object, Pace>();
const moved = (who: object, p: { x: number; z: number }, now: number): Pace => {
  let m = paces.get(who);
  if (!m) {
    paces.set(who, (m = { x: p.x, z: p.z, t: now, vx: 0, vz: 0 }));
    return m;
  }
  const d = now - m.t;
  if (d < 0.15) return m;
  if (d > 2) m.vx = m.vz = 0;
  else {
    const vx = (p.x - m.x) / d,
      vz = (p.z - m.z) / d,
      k = Math.hypot(vx, vz) > 8 ? 0 : 0.7;
    m.vx += (vx * (k ? 1 : 0) - m.vx) * (k || 1);
    m.vz += (vz * (k ? 1 : 0) - m.vz) * (k || 1);
  }
  m.x = p.x;
  m.z = p.z;
  m.t = now;
  return m;
};
