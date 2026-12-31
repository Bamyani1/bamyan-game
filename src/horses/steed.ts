import * as THREE from 'three';
import type { Game, Surface } from '../core/types';
import { G, RAPIER, SOLID, groups } from '../core/physics';
import { Horse, type Coat } from '../world/animals/horse';
/** One horse in the world: the ground under him, walls and drops before him, jumps, fear, and the way to somebody who calls. Nothing hurts him. */
type V = THREE.Vector3;
const { sin, cos, abs, min, max, hypot, atan2, sqrt, PI } = Math,
  clamp = (v: number, a: number, b: number) => min(b, max(a, v)),
  turn = (a: number) => atan2(sin(a), cos(a));
const _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _d = new THREE.Vector3(),
  _v = new THREE.Vector3(),
  _look = new THREE.Vector3(),
  MASK = groups(0xffff, SOLID | G.VEHICLE),
  BRAKE = 5,
  NOSE = 1.55;
/** What stands before him: metres to it, how high a wall is above the ground (99: no way over), and how far over it he lands. */
export interface Bar {
  d: number;
  top: number;
  over: number;
  kind: 'wall' | 'drop' | 'water' | 'end';
}
export type Mind = 'stand' | 'graze' | 'come' | 'shy' | 'ridden' | 'held' | 'led';
const HOOF: Record<Surface, string> = {
  dirt: 'hoof_dirt',
  grass: 'hoof_grass',
  gravel: 'hoof_gravel',
  asphalt: 'hoof_hard',
  rock: 'hoof_hard',
  water: 'hoof_water',
  wood: 'hoof_wood',
  bags: 'hoof_dirt',
  roof: 'hoof_wood',
};

/** What sets one horse apart from another: × pace, × breath for a gallop, and 0..1 how little a shot moves him. */
export interface Nature {
  pace: number;
  wind: number;
  nerve: number;
}
export const NATURE = {
  even: { pace: 1, wind: 1, nerve: 0.5 },
  calm: { pace: 0.94, wind: 1.1, nerve: 0.9 },
  fast: { pace: 1.1, wind: 0.8, nerve: 0.25 },
  strong: { pace: 0.98, wind: 1.7, nerve: 0.55 },
} as const;
/** Metres at which his hooves are heard, by ground, at a gallop. */
const LOUD: Record<Surface, number> = { asphalt: 70, rock: 70, wood: 60, gravel: 55, water: 45, dirt: 36, grass: 22, bags: 36, roof: 60 };

export class Steed {
  body: Horse;
  mind: Mind = 'graze';
  home: { x: number; z: number; yaw: number };
  /** a mission holds him: he may be ridden in it */ story = false;
  /** nobody but the story rides him */ taken = false;
  /** somebody of the story rides him: pace and way, asked every step */ lead: ((dt: number) => { want: number; yaw: number }) | null = null;
  readonly seed = Math.random();
  nature: Nature = NATURE.even;
  /** metres at which he is heard now */ get loud() {
    const v = abs(this.body.speed);
    return v < 0.1 || this.jump ? 0 : LOUD[this.g.world.surfaceAt(this.p.x, this.p.z, this.p.y)] * clamp(0.12 + v / 13, 0, 1);
  }
  /** strength for a gallop, 0..1 */ wind = 1;
  /** what was seen last before him */ bar: Bar | null = null;
  private jump: { t: number; T: number; high: number; y0: number; y1: number; v: number; ready: number } | null = null;
  private t = 0;
  private look = 0;
  private fright = 0;
  private from = new THREE.Vector3();
  private to: (() => V) | null = null;
  private stuck = 0;
  private side = 0;
  private rest = 20;
  private neigh = 20 + Math.random() * 40;
  private col;
  private rb;
  private near = 1e9;
  constructor(
    private g: Game,
    f: ConstructorParameters<typeof Horse>[0],
    coat: Coat,
    x: number,
    z: number,
    yaw: number,
  ) {
    this.body = new Horse(f, coat);
    this.home = { x, z, yaw };
    const P = g.physics.world,
      { RigidBodyDesc: D, ColliderDesc: C } = RAPIER;
    this.body.ground = (px, pz, y) => this.floor(px, pz, y);
    g.scene.add(this.body.root);
    g.engine.adopt(this.body.root);
    this.body.put(x, z, yaw, g.world.floorAt(x, z));
    this.rb = P.createRigidBody(D.kinematicPositionBased().setTranslation(x, this.body.position.y + 1.1, z));
    this.col = P.createCollider(C.cuboid(0.3, 0.55, 1.0).setCollisionGroups(groups(G.PROP, G.PLAYER | G.NPC)), this.rb);
    this.solid();
  }
  get p() {
    return this.body.position;
  }
  get speed() {
    return this.body.speed;
  }
  get flying() {
    return !!this.jump;
  }
  /** With a rider the hooves feel every step and stone; without one the map is enough. */
  private floor(x: number, z: number, y: number) {
    const w = this.g.world,
      m = w.floorAt(x, z, y);
    if (this.near > 40 || y > 1e8) return m;
    const h = this.g.physics.groundY(x, y + 0.25, z, 1.6);
    return h !== null && h > m - 0.4 && h < m + 1.1 ? h : m;
  }
  private solid() {
    const p = this.p,
      y = this.body.yaw;
    this.rb.setNextKinematicTranslation({ x: p.x, y: p.y + 1.1, z: p.z });
    this.rb.setNextKinematicRotation({ x: 0, y: sin(y / 2), z: 0, w: cos(y / 2) });
  }
  /** Somebody on his back does not bump into him. */
  bumps(on: boolean) {
    this.col.setEnabled(on);
  }
  put(x: number, z: number, yaw: number) {
    this.jump = null;
    this.body.put(x, z, yaw, this.g.world.floorAt(x, z));
    this.bar = null;
    this.fright = 0;
    this.solid();
  }

  /** Looks along the way he goes: walls, drops, deep water and the end of the map. */
  private ahead(yaw: number, far: number): Bar | null {
    const g = this.g,
      w = g.world,
      p = this.p,
      s = sin(yaw),
      c = cos(yaw),
      y = p.y;
    let best: Bar | null = null;
    const take = (b: Bar) => {
      if (!best || b.d < best.d) best = b;
    };
    const slope = clamp((w.floorAt(p.x + s * far, p.z + c * far, y + 2.5) - y) / far, -0.6, 0.6);
    for (const h of [0.55, 1.15])
      for (const o of [-0.3, 0, 0.3]) {
        _a.set(p.x + c * o + s * 0.3, y + h, p.z - s * o + c * 0.3);
        _d.set(s, h < 1 ? slope : max(0, slope), c).normalize();
        const r = g.physics.raycast(_a, _d, far, SOLID | G.VEHICLE);
        if (!r || r.normal.y > 0.62) continue;
        const d = r.dist + 0.3;
        if (best && d > (best as Bar).d + 0.4 && h < 1) continue;
        // how high is it, and is there room behind
        const x = r.point.x + s * 0.18,
          z = r.point.z + c * 0.18,
          at = w.floorAt(r.point.x - s * 0.3, r.point.z - c * 0.3, y + 2),
          t = g.physics.groundY(x, at + 2.6, z, 3),
          top = t === null ? 99 : t - at;
        let over = 0;
        if (top < 1.15) for (const e of [1.6, 2.3, 3]) if (!over && this.open(x + s * e, z + c * e, at)) over = e;
        if (top > 0.34 || t === null) take({ d, top: over ? top : 99, over: over + 0.2, kind: 'wall' });
      }
    // the ground itself, half a metre at a time
    let last = y;
    for (let d = 0.9; d < far; d += 0.5) {
      const x = p.x + s * d,
        z = p.z + c * d,
        h = w.floorAt(x, z, last + 1.2),
        E = w.end;
      if (E && E.room(x, z) < 2) {
        take({ d, top: 99, over: 0, kind: 'end' });
        break;
      }
      if (w.atLakes && !w.frozen && w.lakeDepth && w.lakeDepth(x, z) > 0.85) {
        take({ d, top: 99, over: 0, kind: 'water' });
        break;
      }
      if (h < last - 0.62) {
        let over = 0;
        for (let e = 1; e <= 3.4 && !over; e += 0.4) {
          const q = w.floorAt(x + s * e, z + c * e, last + 1.2);
          if (abs(q - last) < 0.45) over = e;
        }
        const down = last - w.floorAt(x + s * 0.8, z + c * 0.8, last + 1.2);
        if (over || down > 1.05) {
          take({ d: d - 0.4, top: over ? 0 : 99, over, kind: 'drop' });
          break;
        }
      }
      if (h > last + 0.62) {
        take({ d, top: 99, over: 0, kind: 'wall' });
        break;
      }
      last = h;
    }
    return best;
  }
  private open(x: number, z: number, y: number) {
    const w = this.g.world,
      h = w.floorAt(x, z, y + 1.5);
    if (abs(h - y) > 0.8 || w.slopeAt(x, z) > 0.8) return false;
    _b.set(x, h + 1, z);
    return !this.touch(_b, 0.55);
  }
  private touch(p: V, r: number) {
    const q = this.g.physics.world.projectPoint(p, true, undefined, MASK);
    return !!q && (q.isInside || hypot(q.point.x - p.x, q.point.y - p.y, q.point.z - p.z) < r) ? q : null;
  }
  /** Pushed out of whatever his chest or his hips would stand in. */
  private clear() {
    for (const k of [0.72, 0, -0.62]) {
      const p = this.p,
        s = sin(this.body.yaw),
        c = cos(this.body.yaw);
      _v.set(p.x + s * k, p.y + 1.02, p.z + c * k);
      const q = this.touch(_v, 0.42);
      if (!q || q.isInside) continue;
      const dx = _v.x - q.point.x,
        dz = _v.z - q.point.z,
        d = hypot(dx, dz);
      if (d < 1e-4) continue;
      const m = max(0, 0.42 - hypot(d, abs(_v.y - q.point.y))) / d;
      p.x += dx * m;
      p.z += dz * m;
      if (k) this.body.yaw = turn(this.body.yaw + (k > 0 ? 1 : -1) * m * (dx * c - dz * s) * 0.5);
      const f = -(dx * s + dz * c) / d;
      if (f * Math.sign(this.body.speed || 1) > 0.6) this.body.speed *= 0.85;
    }
  }
  /** Leaves the ground now. True if he can. */
  leap(b: Bar | null = this.bar) {
    if (this.jump || this.body.speed < 1.6) return false;
    const v = max(this.body.speed, 4.4),
      y = this.body.yaw,
      near = b && b.top < 1.2 && b.d < NOSE + v * 0.7 ? b : null,
      top = near && near.kind === 'wall' ? near.top : 0.35,
      len = near ? max(near.d + near.over + 0.9, v * 0.6) : v * 0.62,
      x = this.p.x + sin(y) * len,
      z = this.p.z + cos(y) * len;
    if (b && b.top >= 1.2 && b.d < len + 0.8) return false;
    const y1 = this.g.world.floorAt(x, z, this.p.y + 1.6);
    if (abs(y1 - this.p.y) > 1.6) return false;
    this.jump = { t: 0, T: clamp(len / v, 0.52, 0.95), high: max(0.5, top + 0.18), y0: this.p.y, y1, v, ready: 0.1 };
    this.g.audio.play('snort', { pos: this.p, vol: 0.6 });
    return true;
  }
  /** One step of the way: `want` metres a second towards `yaw`. Alone or ridden, he looks out for himself. */
  go(dt: number, want: number, yaw: number, eager = false) {
    const b = this.body,
      w = this.g.world;
    if (this.jump) return this.fly(dt);
    want *= this.nature.pace;
    const v = abs(b.speed),
      stop = (v * v) / (2 * BRAKE);
    if ((this.look -= dt) <= 0 || !this.bar) {
      if (this.look <= 0) {
        this.look = this.near > 90 ? 0.4 : this.mind === 'ridden' && v > 5 ? 0.05 : 0.1;
        this.bar = want > 0 || v > 0.3 ? this.ahead(b.yaw + b.spin * 0.25, NOSE + 1 + stop + v * 0.5) : null;
      }
    } else this.bar.d -= max(0, b.speed) * dt;
    const bar = this.bar;
    if (want > 0 && bar) {
      const free = bar.d - NOSE;
      if (bar.top < 1.2 && eager && v > 3 && abs(turn(yaw - b.yaw)) < 0.5) {
        if (free < 0.35 + v * 0.13) {
          if (this.leap(bar)) return this.fly(dt);
        }
      } else want = min(want, free < 0.12 ? 0 : sqrt(2 * BRAKE * 0.8 * free));
      if (free < 0.05 && b.speed > 0) b.speed = max(0, b.speed - 14 * dt);
    }
    // up and down hill; a steep bank is no way
    const s = sin(b.yaw),
      c = cos(b.yaw),
      rise = (w.heightAt(this.p.x + s * 2, this.p.z + c * 2) - w.heightAt(this.p.x - s * 0.5, this.p.z - c * 0.5)) / 2.5;
    if (want > 0) {
      if (rise > 0.12) want *= clamp(1.18 - 1.45 * rise, 0, 1);
      else if (rise < -0.15) want = min(want, clamp(13 + rise * 22, 1.2, 12));
      if (rise > 0.8) want = 0;
    }
    if (want > 3.2 && w.wetAt(this.p.x, this.p.z) > 0.9) want = 3.2;
    if (b.speed < 0 || want < 0) {
      const back = this.ahead(b.yaw + PI, 2.2);
      if (back) want = 0;
    }
    b.go(dt, want, yaw, want < v - 3 ? 7 : BRAKE);
    if (this.near < 90 || (this.n = (this.n + 1) % 6) === 0) this.clear();
    const E = w.end;
    if (E) {
      _v.set(s * b.speed, 0, c * b.speed);
      if (E.hold(this.g as never, this.p.x, this.p.z, _v, 3)) b.speed = min(b.speed, 0.4);
    }
  }
  private fly(dt: number) {
    const j = this.jump!,
      b = this.body;
    if (j.ready > 0) {
      j.ready -= dt;
      b.crouch = 1 - max(0, j.ready) / 0.1;
      b.go(dt, j.v, b.yaw);
      j.y0 = this.p.y;
      if (j.ready <= 0) {
        b.speed = j.v;
        b.crouch = 0;
      }
      return;
    }
    j.t += dt;
    const u = min(1, j.t / j.T);
    b.air = u;
    b.speed = j.v;
    b.go(dt, j.v, b.yaw);
    this.p.y = j.y0 + (j.y1 - j.y0) * u + 4 * j.high * u * (1 - u);
    if (u >= 1) {
      b.air = null;
      this.jump = null;
      this.bar = null;
      this.look = 0.15;
      this.g.audio.play(HOOF[this.g.world.surfaceAt(this.p.x, this.p.z, this.p.y)], { pos: this.p, vol: 1, rate: 0.85 });
      this.g.audio.play('snort', { pos: this.p, vol: 0.5 });
      this.landed = 1;
      this.dust(6);
    }
  }
  /** 1 as he lands, for the rider and the view */ landed = 0;
  private dust(n: number) {
    const k = this.g.world.surfaceAt(this.p.x, this.p.z, this.p.y),
      y = this.body.yaw;
    if (k === 'dirt' || k === 'gravel') this.cloud?.puff(this.p.x - sin(y) * 0.7, this.p.y + 0.05, this.p.z - cos(y) * 0.7, n, 2.4, 0.78);
  }
  cloud: { puff(x: number, y: number, z: number, k: number, s?: number, life?: number): void } | null = null;

  /** A shot or a blast: he shies away from it, and is calm again after a while. Whoever sits on him stays on. */
  scare(at: V, loud: number) {
    const d = hypot(at.x - this.p.x, at.z - this.p.z);
    if (d > min(90, loud * 0.4) * (1.3 - 0.6 * this.nature.nerve)) return;
    this.from.copy(at);
    if (this.fright <= 0 && d < 60) this.g.audio.play('horse', { pos: this.p, vol: 0.7, rate: 1.1 });
    this.fright = max(this.fright, (d < 12 ? 3.5 : 2) * (1.4 - 0.8 * this.nature.nerve));
    if (this.mind === 'graze' || this.mind === 'stand' || this.mind === 'come') {
      if (d < 45) {
        this.mind = 'shy';
        this.t = 0;
      }
    }
  }
  /** Runs away from there without his rider. */ bolt(at: V) {
    this.scare(at, 1e4);
    this.mind = 'shy';
    this.t = 0;
  }
  get afraid() {
    return this.fright > 0;
  }
  /** How far and to which side fear pulls him off the way of his rider. */
  get swerve() {
    if (this.fright <= 0) return 0;
    const a = turn(atan2(this.p.x - this.from.x, this.p.z - this.from.z) - this.body.yaw);
    return clamp(a, -0.5, 0.5) * min(1, this.fright);
  }
  /** Comes to whoever called and stops beside him. */
  come(to: () => V) {
    this.to = to;
    this.mind = 'come';
    this.stuck = 0;
    this.side = 0;
    this.t = 0;
    this.body.graze = 0;
  }
  private free(yaw: number, far: number) {
    const b = this.ahead(yaw, far);
    return b ? b.d : far;
  }
  /** The way that leads there past walls and drops, chosen anew three times a second. */
  private round(yaw: number, far: number) {
    if (this.t > this.side) {
      this.side = this.t + 0.35;
      let best = -1;
      for (const o of [0, 0.4, -0.4, 0.85, -0.85, 1.4, -1.4, 2.2, -2.2]) {
        const v = this.free(yaw + o, far) / far - abs(o) * 0.3 - abs(turn(yaw + o - this.way)) * 0.08;
        if (v > best || !o) {
          best = v;
          this.next = yaw + o;
        }
      }
      this.way = this.next;
    }
    return this.way;
  }
  private next = 0;
  /** Without a rider. */
  alone(dt: number) {
    const b = this.body,
      P = this.g.player.position,
      d = hypot(P.x - this.p.x, P.z - this.p.z);
    this.t += dt;
    if (this.lead) {
      const l = this.lead(dt);
      b.rider = 1;
      b.graze = 0;
      b.eye = null;
      b.alert = 0.3;
      b.rein += (clamp((b.speed - l.want) * 0.25, 0, 1) - b.rein) * (1 - Math.exp(-6 * dt));
      const wall = this.bar && this.bar.top >= 1.2 && this.bar.d < 7 && l.want > 0;
      if (wall) this.past = 1.2;
      else this.past -= dt;
      const way = this.past > 0 && this.near < 200 ? this.round(l.yaw, 8) : l.yaw;
      if (this.past <= 0) this.way = l.yaw;
      return this.go(dt, abs(turn(way - b.yaw)) > 0.9 ? min(l.want, 2) : l.want, this.afraid ? way + this.swerve * 0.6 : way, b.speed > 4);
    }
    b.rider = 0;
    b.rein = 0;
    b.hands = null;
    let want = 0,
      yaw = b.yaw;
    if (this.mind === 'come' && this.to) {
      const q = this.to(),
        dx = q.x - this.p.x,
        dz = q.z - this.p.z,
        l = hypot(dx, dz);
      yaw = atan2(dx, dz);
      if (l < 2.3) {
        want = 0;
        if (abs(b.speed) < 0.1) {
          this.mind = 'stand';
          this.rest = 25;
          this.g.audio.play('snort', { pos: this.p, vol: 0.7 });
        }
      } else {
        want = clamp((l - 1.9) * 1.1, 1.1, l > 30 ? 9 : 6);
        yaw = this.round(yaw, min(l, 9));
        if (abs(turn(yaw - b.yaw)) > 0.9) want = min(want, 1.4);
      }
      this.stuck = abs(b.speed) < 0.25 && l > 3 ? this.stuck + dt : max(0, this.stuck - dt);
      if (this.stuck > 5) {
        this.mind = 'stand';
        this.rest = 15;
      }
    } else if (this.mind === 'shy') {
      yaw = atan2(this.p.x - this.from.x, this.p.z - this.from.z);
      const l = hypot(this.p.x - this.from.x, this.p.z - this.from.z);
      want = this.t < 5 && l < 40 ? 7 : 0;
      if (this.bar && this.bar.d < NOSE + 0.6) want = 0;
      if (want === 0 && abs(b.speed) < 0.1) {
        this.mind = 'stand';
        this.rest = 12;
      }
    } else if (this.mind === 'stand') {
      if ((this.rest -= dt) < 0 && d > 3) this.mind = 'graze';
    }
    if (this.mind === 'shy' || this.mind === 'come') {
      this.go(dt, want, yaw, this.mind === 'come');
    } else if (this.jump) this.fly(dt);
    else if (abs(b.speed) > 0.01 || abs(b.spin) > 0.01) this.go(dt, 0, b.yaw);
    b.graze =
      this.mind === 'graze' && d > 2.6 && sin(this.g.time * 0.11 + this.home.x) > -0.55 && this.g.world.surfaceAt(this.p.x, this.p.z, this.p.y) !== 'asphalt' ? 1 : 0;
    b.alert = this.mind === 'come' ? 0.8 : d < 9 ? 0.45 : 0.1;
    b.eye = d < 11 && b.graze === 0 ? _look.copy(P).setY(P.y + 1.4) : null;
    if ((this.neigh -= dt) < 0) {
      this.neigh = 45 + Math.random() * 90;
      if (d < 70) this.g.audio.play(Math.random() < 0.65 ? 'snort' : 'horse', { pos: this.p, vol: 0.6 });
    }
  }
  private n = 0;
  private way = 0;
  private past = 0;
  /** After he has been moved: legs, sounds, the shape others bump into. */
  live(dt: number) {
    const b = this.body,
      cam = this.g.camera.position,
      v = abs(b.speed);
    this.near = hypot(cam.x - this.p.x, cam.z - this.p.z);
    this.fright = max(0, this.fright - dt);
    b.fear = min(1, this.fright);
    this.landed = max(0, this.landed - dt * 2.5);
    this.wind = clamp(this.wind + dt * (v > 9 ? -0.045 / this.nature.wind : v > 5.5 ? 0.02 : 0.07), 0, 1);
    if (this.near > 420) {
      b.root.visible = false;
      return;
    }
    b.detail(this.near, this.may);
    this.owed += dt;
    if (this.near > 90 && this.owed < 0.045) return;
    b.step(this.owed);
    this.owed = 0;
    if (this.near < 150 || this.mind === 'ridden') this.solid();
    if (this.near < 70)
      for (const h of b.steps) {
        const k = this.g.world.surfaceAt(h.x, h.z);
        _a.set(h.x, h.y, h.z);
        this.g.audio.play(HOOF[k], { pos: _a, vol: (0.42 + min(0.58, v * 0.07)) * (h.fore ? 1 : 0.85), rate: 1.05 - min(0.12, v * 0.012) });
        if (v > 5 && Math.random() < v * 0.09) this.dust(1 + min(3, v * 0.2));
      }
    const br = b.breath;
    if (this.near < 25 && br > 0.25 && (this.puff -= dt * (0.4 + br)) < 0) {
      this.puff = 1.1;
      this.g.audio.play('horse_breath', { pos: b.at('head', _b.set(0, 1.5, 1.5), _a), vol: 0.35 + br * 0.5 });
    }
  }
  private may = (o: THREE.Object3D) => {
    const e = this.g.engine as unknown as { gate?: { may(o: THREE.Object3D): boolean } };
    return e.gate?.may(o) ?? true;
  };
  /** time his legs still have to make up for: far away they move twenty times a second */ private owed = 0;
  private puff = 1;
  remove() {
    this.body.remove();
    this.g.physics.world.removeRigidBody(this.rb);
  }
}
