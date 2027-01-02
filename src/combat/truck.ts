import * as THREE from 'three';
import type { Person } from '../actors/person';
import type { Rig } from '../actors/rig';
import { SOLID } from '../core/physics';
import type { Pair } from '../core/read';
import type { Game, V3, Vehicle } from '../core/types';
import { onRoad } from '../game/kit';
import type { Run } from '../game/run';
import { mount } from '../game/sangar/props';
import { THEM } from '../game/sangar/words';
import { bodies } from './bodies';
import { elements } from './elements';
import { meet } from './body';
import { GUNS } from './guns';
import { combat, type War } from './index';
import { level } from './levels';
import { minds } from './mind';
import { gunModel, type Model } from './models';
import type { Blow, Fighter, Gun, Hit, Struck } from './types';
/** A pickup with a heavy gun on its bed. It drives to where it saw or heard somebody of the other side last, stops, and rakes the place. Its barrel follows slower than a man runs, a sign comes before each burst, and after it he stands up behind his plate to load. */
type P2 = { x: number; z: number };
/** How it ended: the car burnt, or the man behind the gun fell. */
export type Fate = 'burnt' | 'gunner';
export interface TruckSpec {
  /** with `y` it begins up on a flyover's deck */ from: P2 & { y?: number };
  /** drives there first, whatever it sees on the way; else to a place on the road near `known` */ to?: P2 | null;
  /** where it takes them to be; left out: where the player is */ known?: P2;
  id?: string;
  health?: number;
  /** the sign over it; null: none */ name?: Pair | null;
  gunner?: { model: 'looter_a' | 'looter_b'; look: number };
  onDone?: (f: Fate) => void;
  /** The mission drives the car, before and after the gunner falls: from the first moment he watches, warns and shoots on the move, a little wider. */ chase?: boolean;
}
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  UP = V(0, 1, 0),
  a = V(),
  b = V(),
  c = V(),
  Q = new THREE.Quaternion(),
  { sin, cos, max, min, abs, exp, atan2, hypot, PI } = Math;
const flat = (p: P2, q: P2) => hypot(p.x - q.x, p.z - q.z),
  wrap = (w: number) => atan2(sin(w), cos(w)),
  clamp = (x: number, l: number, h: number) => max(l, min(h, x));
/** The bullets of the heavy gun, gentler than they are: one lives through a few of them. */
const GUN: Gun = { ...GUNS.dshk, damage: 15, zones: [1.6, 1, 0.9, 0.7], range: 170 };
const WARN = 1.6,
  SHOTS = 13,
  SIGHT = 80,
  HIGH = 1.12,
  /** where he stands behind the gun, and how high the plate reaches */ STAND = -1.02,
  PLATE = { z: 0.35, w: 0.39, from: -0.29, to: 0.33 };

/** Has a pickup room here, along the road and as far as it needs to brake? Walls and sandbags are in its way. */
export const room = (g: Game, r: P2 & { y: number; yaw: number }) =>
  [-0.95, 0, 0.95].every((m) => {
    const s = sin(r.yaw),
      k = cos(r.yaw),
      d = V(s, 0, k);
    return [0.55, 1.2].every(
      (h) => !g.physics.raycast(V(r.x + k * m - s * 8, g.world.heightAt(r.x + k * m - s * 8, r.z - s * m - k * 8) + h, r.z - s * m - k * 8), d, 16, SOLID),
    );
  });

export class GunTruck implements Fighter {
  readonly id: string;
  side = 'them' as const;
  readonly car: Vehicle;
  readonly gunner: Person;
  readonly velocity = V();
  readonly lit = 1;
  safe = 0;
  fate: Fate | null = null;
  mode: 'come' | 'hold' | 'done' = 'come';
  /** 0..1 before a burst, else -1 */ warn = -1;
  /** somebody of the other side stands in its sight */ sees: Fighter | null = null;
  readonly known = V();
  knownT = -99;
  /** a scene runs: it waits */ still = false;
  /** cars it shoots at when it sees nobody: the nearest of them */ prey: Vehicle[] = [];
  private war: War;
  private o = mount();
  private head: THREE.Object3D;
  private gun: Model | null = null;
  private yaw0: number;
  private pitch = 0;
  private aim = V();
  private left = 0;
  private next = 0;
  private rest = 2;
  private eyeT = 0;
  private t = 0;
  private moveT = 0;
  private goal: P2 | null = null;
  private health = 150;
  private duck = 1;
  private kick = 0;
  private plate = false;
  private been: P2[] = [];
  private sure = 0;
  private off: (() => void)[] = [];
  private firm: P2 | null;
  private last = V();
  constructor(
    private m: Run,
    private spec: TruckSpec,
  ) {
    const g = m.g,
      w = (this.war = combat(g)),
      id = (this.id = spec.id ?? 'guntruck'),
      r = onRoad(g, spec.from.x, spec.from.z, 5, 120, spec.from.y),
      at = spec.known ?? g.player.position;
    this.known.set(at.x, g.world.floorAt(at.x, at.z), at.z);
    this.firm = spec.to ?? null;
    const to = this.firm ?? (spec.chase ? r : this.place(r)),
      pts = spec.chase ? [] : this.way(r, to);
    if (pts.length > 1) r.yaw = atan2(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
    this.car = m.car(id, 'hilux', r, { color: 0x5d5646, locked: true, health: spec.health ?? 240 });
    this.car.cargo.add(this.o);
    g.engine.adopt(this.o);
    this.head = this.o.getObjectByName('head')!;
    this.yaw0 = r.yaw;
    this.aim.copy(this.known);
    /* the last bullet lets it burn */ const v = this.car,
      hurt = v.damage.bind(v);
    v.damage = (k) => {
      const n = k / level(g).tough;
      if (n < v.health || v.dead) hurt(n);
      else this.burn();
    };
    void gunModel(g, 'dshk')
      .then((q) => {
        this.gun = q;
        g.engine.adopt(q.o);
        this.head.add(q.o);
      })
      .catch((e) => console.error('gun of', id, e));
    const who = spec.gunner ?? { model: 'looter_a', look: 52 },
      n = (this.gunner = m.person(id + '_gunner', who.model, THEM.one, r, { look: who.look, health: this.health }) as unknown as Person);
    n.foe = true;
    n.aboard = (p) => {
      p.set(0, 0.03, STAND).applyQuaternion(this.head.getWorldQuaternion(Q)).setY(0.03);
      this.o.getWorldPosition(c);
      p.add(c);
      return this.yaw0;
    };
    n.act = (q) => {
      if (!n.down && !n.limp) this.grip(q);
    };
    if (spec.name !== null) g.ui.mark({ id, pos: () => v.position, kind: 'enemy', label: spec.name ?? ['Gun truck', 'موتر ماشیندار'], high: true } as never);
    w.trucks.add(this);
    const step = (dt: number) => this.update(dt);
    w.also.add(step);
    this.off.push(
      w.fighters.add(this),
      () => w.also.delete(step),
      () => w.trucks.delete(this),
      () => g.ui.unmark(id),
      w.onNoise((p, loud, by) => {
        if (by && by.side !== 'them' && by.side !== 'none' && flat(p, v.position) < min(loud, 130) && g.time - this.knownT > 0.6) this.learn(p, 0.06);
      }),
    );
    m.after(() => this.remove());
    this.last.copy(this.car.position);
    if (spec.chase) {
      this.mode = 'hold';
      this.car.setAi(null);
    } else this.drive(to, 12.5);
  }
  // ---- as one of the fighters: it is he who counts, the car has its own health ----
  get position() {
    return this.gunner.position;
  }
  get yaw() {
    return this.yaw0;
  }
  get alive() {
    return !this.fate && !this.gunner.down && !this.gunner.gone;
  }
  get crouching() {
    return this.duck > 0.5;
  }
  get own() {
    return this.car.body;
  }
  get stuff() {
    return this.plate ? ('metal' as const) : undefined;
  }
  eyes(o: V3) {
    const r = this.gunner.rig;
    return r ? r.bone('Head', o) : o.copy(this.position).setY(this.position.y + 1.6);
  }
  /** What one can hit of him: from in front his head, and only while he loads. */ chest(o: V3) {
    const r = this.gunner.rig;
    return r ? r.bone(this.open ? 'Head' : 'Spine2', o) : o.copy(this.position).setY(this.position.y + 1.3);
  }
  meet(o: V3, d: V3, far: number): Hit | null {
    const r = this.gunner.rig,
      h = r && this.alive ? meet(r, this.position, o, d, far) : null;
    this.plate = false;
    if (!h) return null;
    this.head.updateWorldMatrix(true, false);
    const M = Q.setFromRotationMatrix(this.head.matrixWorld).invert(),
      p = a.copy(o).sub(this.head.getWorldPosition(b)).applyQuaternion(M),
      u = b.copy(d).applyQuaternion(M),
      t = (PLATE.z - p.z) / u.z;
    if (t > 0 && t < h.dist && abs(p.x + u.x * t) < PLATE.w && p.y + u.y * t > PLATE.from && p.y + u.y * t < PLATE.to) {
      this.plate = true;
      return { ...h, dist: t };
    }
    return h;
  }
  take(w: Blow): Struck {
    const g = this.war.g,
      n = this.gunner;
    if (!this.alive) return null;
    if (w.by) this.learn(w.by.position, 0);
    if (this.plate) {
      this.plate = false;
      return null;
    }
    this.health -= w.damage / level(g).tough;
    if (this.health > 0) {
      if (n.rig) bodies(g).flinch(n.rig).hit(w);
      this.rest = max(this.rest, 0.7);
      this.left = 0;
      return 'hurt';
    }
    n.aboard = null;
    n.health = 0;
    bodies(g).fell(n, w, true);
    this.end('gunner');
    return 'down';
  }
  /** He stands up behind the gun after a burst, to load. */ get open() {
    return this.mode === 'hold' && this.warn < 0 && this.left <= 0 && this.rest > 0.3;
  }
  /** Tells it where they are; `rough`: a part of the distance by which it may be wrong. */
  learn(p: P2 & { y?: number }, rough = 0) {
    const r = flat(p, this.car.position) * rough;
    this.known.set(p.x + (Math.random() - 0.5) * 2 * r, p.y ?? this.known.y, p.z + (Math.random() - 0.5) * 2 * r);
    this.knownT = this.war.g.time;
  }

  // ---- driving ----
  /** On the road, 12 to 26 m from him, where nothing stands in between, and rather not where it was before. */
  private place(from: P2 = this.car.position): P2 {
    const g = this.m.g,
      k = this.known;
    let best: P2 = from,
      s = -1e9;
    for (let i = 0; i < 12; i++) {
      const w = (i / 12) * 2 * PI,
        l = i % 2 ? 15 : 25,
        r = onRoad(g, k.x + sin(w) * l, k.z + cos(w) * l, 5, 45, this.car.position.y),
        d = flat(r, k);
      if (d < 9 || !room(g, r)) continue;
      a.set(r.x, r.y + 2.3, r.z);
      b.copy(k)
        .setY(k.y + 1.2)
        .sub(a);
      const L = b.length(),
        v =
          -abs(d - 20) * 0.2 -
          flat(from, r) * 0.03 -
          this.been.filter((q) => flat(q, r) < 7).length * 5 +
          (g.physics.raycast(a, b.divideScalar(L), L - 0.5, SOLID) ? 0 : 9);
      if (v > s) {
        s = v;
        best = { x: r.x, z: r.z };
      }
    }
    if (s < -1e8) {
      const r = onRoad(g, k.x, k.z, 5, 160, this.car.position.y);
      best = { x: r.x, z: r.z };
    }
    this.been.push(best);
    return best;
  }
  private way(s: P2, e: P2) {
    const g = this.m.g,
      H = g.world,
      /* the floor it drives on: a flyover's deck while it is up there */ y = (q: P2) => (H.decks ? H.floorAt(q.x, q.z, (this.car?.position.y ?? this.spec.from.y ?? 1e9) + 1.5) : H.heightAt(q.x, q.z)),
      p = g.vehicles.route(V(s.x, y(s), s.z), V(e.x, y(e), e.z));
    return p?.length > 1
      ? p
      : ([
          [s.x, s.z],
          [e.x, e.z],
        ] as [number, number][]);
  }
  private drive(to: P2, speed: number) {
    this.goal = to;
    this.mode = 'come';
    this.t = 0;
    this.car.setAi({ mode: 'path', points: this.way(this.car.position, to), speed });
  }
  /** They did not find him: it drives off, or is gone at once while the screen is dark. */
  leave(now = false) {
    if (this.mode === 'done') return;
    this.quit();
    if (now) return this.remove();
    this.go(200, 11);
    this.gone();
  }
  /** Along the road, away from him. */ private go(far: number, speed: number) {
    const g = this.m.g,
      v = this.car,
      P = this.known,
      l = flat(v.position, P) || 1,
      r = onRoad(g, v.position.x + ((v.position.x - P.x) / l) * far, v.position.z + ((v.position.z - P.z) / l) * far, 5, 160, v.position.y);
    v.setAi({ mode: 'path', points: this.way(v.position, r), speed });
  }
  private gone() {
    let t = 0;
    const f = (dt: number) => {
      if ((t += dt) < 6 || (t < 60 && this.car.position.distanceTo(this.m.g.player.position) < 130)) return;
      this.remove();
    };
    this.war.also.add(f);
    this.off.push(() => this.war.also.delete(f));
  }
  private quit() {
    this.mode = 'done';
    this.warn = -1;
    this.left = 0;
    this.war.g.ui.unmark(this.id);
    this.war.fighters.remove(this);
  }
  private burn() {
    if (this.fate) return;
    const g = this.war.g,
      n = this.gunner;
    g.vehicles.burst?.(this.car.position.clone(), this.car);
    /* the wreck stays */ (this.car as { story: boolean }).story = true;
    if (!n.down) {
      n.aboard = null;
      n.health = 0;
      bodies(g).fell(n, { dir: V(sin(this.yaw0 + 2) * 0.6, 0.8, cos(this.yaw0 + 2) * 0.6), zone: 'chest', bone: 'Spine2', power: 3.4 }, true);
    }
    this.end('burnt');
  }
  private end(f: Fate) {
    if (this.fate) return;
    this.fate = f;
    this.quit();
    if (f === 'gunner' && !this.spec.chase) {
      this.go(190, 14);
      this.gone();
    }
    this.spec.onDone?.(f);
  }
  remove() {
    if (this.mode !== 'done') this.quit();
    for (const f of this.off.splice(0)) f();
    this.o.removeFromParent();
    if (this.fate !== 'burnt') this.car.remove();
    if (!this.fate && !this.gunner.gone) this.gunner.remove();
  }

  // ---- each frame ----
  update(dt: number) {
    if (dt <= 0 || this.fate || this.mode === 'done') return;
    const g = this.war.g,
      v = this.car;
    if (v.dead) return this.burn();
    if (this.still) {
      this.warn = -1;
      this.left = 0;
      this.rest = max(this.rest, 1.5);
      return;
    }
    this.t += dt;
    this.kick *= exp(-16 * dt);
    if ((this.eyeT -= dt) <= 0) {
      this.eyeT = 0.12;
      this.look();
    }
    const R = minds(g).rules,
      f = this.sees;
    if (this.mode === 'come') {
      const l = flat(v.position, this.goal!);
      if (
        l < (this.firm ? 3 : 5) ||
        (f && !this.firm && flat(v.position, f.position) < 40 && this.t > 1.5) ||
        (this.t > 4 && abs(v.speed) < 0.3 && l < 30) ||
        this.t > 60
      ) {
        v.setAi({ mode: 'park' });
        this.mode = 'hold';
        this.moveT = 11;
        this.firm = null;
      }
    } else if (!this.spec.chase && (this.moveT -= dt) < 0 && !f && this.warn < 0 && this.left <= 0) {
      this.moveT = 9;
      const to = this.place();
      if (flat(to, v.position) > 9) this.drive(to, 6.5);
    }
    /* the barrel follows slower than he can run */ const T = this.warn >= 0 || this.left > 0 ? 1.4 : 3.4;
    a.copy(this.known);
    a.y += f?.crouching ? 0.75 : 1.1;
    /* on the move he keeps the gun on whoever drives as fast as he does */ if (this.spec.chase) this.aim.add(b.subVectors(v.position, this.last));
    this.last.copy(v.position);
    this.aim.lerp(a, 1 - exp(-T * dt));
    this.o.getWorldPosition(b);
    b.y += HIGH;
    const wy = atan2(this.aim.x - b.x, this.aim.z - b.z),
      wp = atan2(this.aim.y - b.y, max(2, flat(this.aim, b)));
    this.yaw0 = wrap(this.yaw0 + clamp(wrap(wy - this.yaw0), -1.7 * dt, 1.7 * dt));
    this.pitch += (clamp(wp, -0.5, 0.45) - this.pitch) * min(1, dt * 6);
    this.head.rotation.set(-this.pitch, this.yaw0 - v.yaw, 0, 'YXZ');
    if (this.gun) this.gun.o.position.z = -0.022 * this.kick;
    this.duck += ((this.open ? 0 : 1) - this.duck) * (1 - exp(-7 * dt));
    this.rest -= dt;
    const on = abs(wrap(wy - this.yaw0)) < 0.16,
      fresh = g.time - this.knownT < 5;
    if (this.left > 0) {
      if ((this.next -= dt) <= 0) {
        this.next = GUN.gap;
        this.left--;
        this.fire(R.hit);
        if (!this.left) this.rest = ((2.6 + Math.random() * 1.2) * R.gap) / 0.9;
      }
    } else if (this.warn >= 0) {
      if ((this.warn += dt / (WARN * R.react)) >= 1) {
        this.warn = -1;
        this.left = SHOTS;
        this.next = 0;
      }
    } else if (this.rest <= 0 && (this.spec.chase || abs(v.speed) < 3.5) && on && (f || (fresh && this.sure > 0))) {
      this.warn = 0;
      g.audio.play('gun_ready', { pos: v.position });
    }
  }
  /** Whom it sees: it stays with one as long as it can, and what it sees its own men know. */
  private look() {
    const g = this.war.g,
      w = this.war,
      E = elements(g);
    this.muzzle(c);
    let best: Fighter | null = null,
      s = -1e9;
    for (const f of w.fighters.foes(this, SIGHT)) {
      if (g.time < f.safe) continue;
      f.chest(b);
      const l = a.subVectors(b, c).length();
      if (l > Math.min(E.far, SIGHT * (0.45 + 0.55 * clamp(f.lit, 0, 1)) * (1 - 0.45 * E.glare(this, f.position))) || g.physics.raycast(c, a.divideScalar(l), l - 0.4, SOLID)) continue;
      const v = -l + (f === this.sees ? 12 : 0) + (f === w.me ? 6 : 0);
      if (v > s) {
        s = v;
        best = f;
      }
    }
    this.sees = best;
    if (best) {
      this.sure = 1;
      this.learn(best.position);
      for (const q of minds(g).squads) if (q.side === 'them' && q.phase !== 'calm') q.learn(best, best.position, false);
      return;
    }
    let near = SIGHT,
      car: Vehicle | null = null;
    for (const q of this.prey) {
      const l = q.dead ? 1e9 : flat(q.position, this.car.position);
      if (l < near) {
        near = l;
        car = q;
      }
    }
    if (car) {
      b.copy(car.position).setY(car.position.y + 1.1);
      const l = a.subVectors(b, c).length();
      if (!g.physics.raycast(c, a.divideScalar(l), l - 2, SOLID)) {
        this.sure = 1;
        this.learn(car.position);
        return;
      }
    }
    /* else what his men have seen */ if (g.time - this.knownT > 1.5)
      for (const q of minds(g).squads) {
        const k = q.side === 'them' ? q.main : null;
        if (k && k.t > this.knownT) {
          this.known.copy(k.at);
          this.knownT = k.t;
        }
      }
  }
  private muzzle(o: V3) {
    this.head.updateWorldMatrix(true, false);
    return o.copy(this.gun?.at('muzzle') ?? o.set(0, 0.1, 0.94)).applyMatrix4(this.head.matrixWorld);
  }
  private fire(sure: number) {
    const w = this.war,
      g = w.g,
      m = this.muzzle(V()),
      k = cos(this.pitch),
      wide = (0.026 + min(0.012, abs(this.car.speed) * 0.0007)) / max(0.4, sure),
      r = () => (Math.random() - 0.5) * 2 * wide,
      d = V(sin(this.yaw0) * k + r(), sin(this.pitch) + r() * 0.6, cos(this.yaw0) * k + r()).normalize();
    this.kick = 1;
    w.shoot({ from: m, dir: d, gun: GUN, by: this, skip: this.car.body, mouth: m });
    w.flash(m, d, GUN, this, V(sin(this.car.yaw), 0, cos(this.car.yaw)).multiplyScalar(this.car.speed));
    g.audio.play(GUN.sound, { pos: m, rate: 0.98 + Math.random() * 0.04 });
    const e = this.gun?.at('eject');
    if (e && g.camera.position.distanceTo(m) < 45)
      w.fx.shell(V().copy(e).applyMatrix4(this.head.matrixWorld), V(-cos(this.yaw0) * 1.6, -0.2, sin(this.yaw0) * 1.6), 'machine');
  }
  /** Both hands on the grips; he keeps behind the plate, and stands up to load. */
  private grip(r: Rig) {
    this.head.updateWorldMatrix(true, false);
    const n = this.gunner,
      s0 = n.root.scale.y || 1,
      busy = 1 - this.duck;
    for (let i = 0; i < 2; i++) {
      const q = r.palms[i],
        s = i ? -1 : 1;
      q.p.copy(this.gun?.at(i ? 'grip_r' : 'grip_l') ?? a.set(s * 0.04, 0.09, -0.65));
      q.p.x += s * 0.02;
      /* the left hand goes to the belt while he loads */ if (!i) q.p.lerp(a.set(0.2, 0.12 + 0.05 * sin(this.t * 6), -0.3), busy);
      q.p.applyMatrix4(this.head.matrixWorld).sub(n.position).applyAxisAngle(UP, -n.yaw).divideScalar(s0);
      q.f.set(-s * 0.2, 0.35, 0.92).normalize();
      q.n.set(-s * 0.9, 0, 0.3).normalize();
      q.dir = 1;
      q.grip = 0.85;
      q.w = 1;
    }
    r.crouch = this.duck * 0.55;
    r.bend = 0.04 + this.duck * 0.3;
    r.lookPitch = -r.bend * 0.7;
  }
}
