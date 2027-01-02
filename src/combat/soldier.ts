import * as THREE from 'three';
import { beside, holy } from '../city/holy';
import type { Person } from '../actors/person';
import type { Rig } from '../actors/rig';
import { G, SOLID } from '../core/physics';
import type { Game, V3 } from '../core/types';
import { next } from '../core/next';
import { Held } from './arm';
import { PACE } from './view/link';
import { bodies } from './bodies';
import { elements } from './elements';
import { meet } from './body';
import { GUNS } from './guns';
import { combat, type War } from './index';
import { ways, type Kind } from './kinds';
import { level } from './levels';
import { minds, type Join } from './mind';
import { gunModel } from './models';
import { SIGNALS, isSignal, signal, type Signal } from './signal';
import { FRAG, LETS, THROW, cast, swing } from './throw';
import type { Blow, Cry, Fighter, Gun, Hit, Landed, Leash, Side, Soldier, SoldierSpec, Struck } from './types';
/** A man with a gun, on either side: he walks, crouches, leans out, aims, shoots, loads, throws, is hit and falls. What he wants to do comes from mind/, or from whoever leads him. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  UP = V(0, 1, 0),
  a = V(),
  b = V(),
  c = V(),
  M = new THREE.Object3D(),
  ONE = new THREE.Matrix4(),
  { sin, cos, abs, min, max, hypot, atan2, exp, asin, PI } = Math;
const clamp = (x: number, l: number, h: number) => max(l, min(h, x)),
  wrap = (w: number) => atan2(sin(w), cos(w)),
  flat = (p: P2, q: P2) => hypot(p.x - q.x, p.z - q.z),
  soft = (k: number) => k * k * (3 - 2 * k);
type P2 = { x: number; z: number };
/** m/s; the test fight's old version keeps its own */ const RUN = 4.6,
  WALK = 1.5,
  SIDE = 1.9,
  LOW = 1.25;
/** s from his word until the gun falls */ const DROP = 0.5;
/** Elbows of raised hands: down and a little out. */ const UPHELD = [1, -1].map((x) => V(x * 0.6, -0.78, 0.15).normalize());
/** How far he steps out to the left and to the right; the gun lies on his right shoulder. */ const LEAN = [0.52, 0.38];

export class Man implements Soldier {
  readonly id: string;
  side: Side;
  readonly kind?: Kind;
  glint = 0;
  readonly gun: Gun;
  rounds: number;
  spare: number;
  grenades: number;
  busy = false;
  /** 0..1: the light he carries himself: a lamp on his chest */ lamp = 0;
  get lit(): number {
    return elements(this.war.g).lit(this, this.lamp);
  }
  safe = 0;
  readonly velocity = V();
  /** A bullet close by: he ducks. Told on to his mind by mind/index.ts. */ near: Fighter['near'] = (p, gap) => {
    const n = this.person,
      r = n.rig;
    if (!r || !this.alive || this.resting || n.camD > 70) return;
    const f = bodies(this.war.g).flinch(r);
    f.held = this.held?.o ?? null;
    f.near(gap, this.eyes(a).sub(p as THREE.Vector3));
  };
  post: Leash['post'];
  fire: Leash['fire'];
  skill: number;
  press: number;
  clear?: Leash['clear'];
  onDown: Soldier['onDown'] = null;
  onCry: Soldier['onCry'] = null;
  /** the gun in his hands, once its model is there */ held: Held | null = null;
  /** 0..1 at the shoulder */ private k = 0;
  private up: V3 | null = null;
  private looks: V3 | null = null;
  private dir = V(0, 0, 1);
  private off = 0;
  private wall = 0;
  private wallT = 0;
  private way: P2[] = [];
  private pace = 0;
  private stop = 0.25;
  private facing: V3 | null = null;
  private done: ((ok: boolean) => void) | null = null;
  private crouch = false;
  /** 0..1 how far he is down, and on his right knee */ private sunk = 0;
  private knee = 0;
  /** one foot ahead while he aims */ private stance = 0;
  private out: -1 | 0 | 1 = 0;
  private spot: P2 | null = null;
  private cool = 0;
  private loadT = 0;
  private loadAt = 0;
  private toss: { at: V3; t: number; gone: boolean } | null = null;
  private egg: THREE.Mesh | null = null;
  /** the arm sign to his last call, and how much of it one sees, 0..1 */ private sig: { c: Signal; t: number; to: P2 } | null = null;
  private sigK = 0;
  private rested = false;
  private lies = false;
  /** he has given up: seconds since then, the way he goes, and the hands beside his head 0..1 */ private tame: {
    t: number;
    way: P2[];
    from: Fighter;
    up: number;
  } | null = null;
  private over = false;
  private last = V();
  private n = 0;
  private grip: THREE.Matrix4 | null = null;
  /** s until both hands have it again after a fall */ private regain = 0;
  private before: { act: Person['act']; brain: Person['brain']; foe: boolean; story: boolean };
  private act: NonNullable<Person['act']>;
  private brain: NonNullable<Person['brain']>;
  private offs: (() => void)[] = [];
  constructor(
    private war: War,
    readonly person: Person,
    s: SoldierSpec,
  ) {
    const n = person,
      g = war.g;
    this.id = s.id ?? n.id;
    this.side = s.side;
    this.kind = s.kind;
    this.gun = GUNS[s.gun];
    this.rounds = this.gun.mag;
    this.spare = s.spare ?? this.gun.spare;
    this.grenades = s.grenades ?? (s.side === 'them' ? 1 : 0);
    this.post = s.post ?? null;
    this.fire = s.fire ?? 'free';
    this.skill = s.skill ?? 0.5;
    this.press = s.press ?? 0.5;
    this.clear = s.clear;
    if (s.health) n.max = s.health;
    n.health = n.max;
    this.last.copy(n.position);
    this.before = { act: n.act, brain: n.brain, foe: n.foe, story: n.story };
    n.foe = s.side === 'them';
    n.story = n.armed = true;
    void n.play(null);
    n.act = this.act = (r, dt) => this.pose(r, dt);
    n.brain = this.brain = () => this.steer();
    void gunModel(g, this.gun.id)
      .then((m) => {
        if (this.over || this.lies) return;
        const h = (this.held = new Held(this.gun, m, (q) => g.audio.play(q, { pos: n.position, vol: 0.8 })));
        g.engine.adopt(h.o);
        /* his body may not be there yet: pose() shows it */ h.o.visible = false;
        n.root.add(h.o);
      })
      .catch((e) => console.error('gun of', this.id, e));
  }
  /** Called by `soldier()` once he is among the others. */ joined(...off: (() => void)[]) {
    this.offs.push(...off);
  }

  // ---- as one of the fighters ----
  get position() {
    return this.person.position;
  }
  get yaw() {
    return this.person.yaw;
  }
  get health() {
    return this.person.health;
  }
  set health(v: number) {
    this.person.health = v;
  }
  get alive() {
    return !this.lies && !this.over && !this.tame && !this.person.down;
  }
  get crouching() {
    return this.crouch;
  }
  /** Led by somebody else, in a car, in a stranglehold, or on the ground for a moment. */ get resting() {
    const n = this.person;
    return this.rested || n.floored || !!n.limp || n.caught || !!n.ride || !!n.aboard;
  }
  private get tall() {
    return 1.72 - 0.6 * this.sunk;
  }
  eyes(o: V3) {
    const r = this.person.rig;
    if (r) {
      r.bone('Head', o);
      o.y += 0.06;
      return o;
    }
    return o.copy(this.position).setY(this.position.y + this.tall - 0.12);
  }
  chest(o: V3) {
    const r = this.person.rig;
    return r ? r.bone('Spine2', o) : o.copy(this.position).setY(this.position.y + this.tall * 0.72);
  }
  meet(o: V3, d: V3, far: number): Hit | null {
    const r = this.person.rig;
    return r && this.alive ? meet(r, this.position, o, d, far) : null;
  }
  take(w: Blow): Struck {
    const g = this.war.g,
      n = this.person;
    if (!this.alive || g.time < this.safe) return null;
    this.health = minds(g).fair.left(
      this,
      this.health,
      w.damage * (this.side === 'them' ? 1 / level(g).tough : w.by?.side === 'them' ? minds(g).rules.harm : 1),
      w.by,
    );
    if (this.health <= 0) {
      this.fallen(w);
      return 'down';
    }
    if (n.ride?.inside) return 'hurt';
    if (n.rig) bodies(g).flinch(n.rig).held = this.held?.o ?? null;
    if (bodies(g).hurt(n, w) === 'fell') {
      this.quit();
      this.grab();
    }
    return 'hurt';
  }
  /** Down, for good or until somebody helps him up. */
  private fallen(w: Blow | null) {
    const g = this.war.g,
      n = this.person,
      B = bodies(g);
    this.quit();
    this.halt();
    this.lies = true;
    this.busy = false;
    this.health = 0;
    if (this.onDown && !this.tame) {
      if (w) {
        n.health = 1;
        B.fell(n, w, false, { waits: true });
        if (!n.limp) n.downT = 1e9;
        n.health = 0;
      }
      this.grab();
      this.onDown();
      return;
    }
    const h = this.held;
    if (w) B.fell(n, w, true);
    if (this.tame) return;
    void this.war.drops.drop(
      this.gun.id,
      this.rounds || Math.ceil(this.gun.mag / 3),
      h?.o ?? n.root,
      h?.slung ? /* off his chest to the side */ V(cos(n.yaw) * 1.7, 0, -sin(n.yaw) * 1.7) : this.velocity,
      h?.m,
      this.grenades,
    );
    this.held = null;
    Held.free(n.rig);
  }
  rise(health: number) {
    if (!this.lies || this.over) return;
    const n = this.person;
    this.lies = false;
    this.health = health;
    n.down = false;
    if (n.limp) bodies(this.war.g).rise(n);
    else if (n.downT > 0) n.downT = 0.01;
  }
  /** Enough: he stands up, his gun falls, his hands go up, he waits a moment and walks away along `way`. Out of the fight from now on. */
  surrender(way: P2[], from: Fighter) {
    if (!this.alive) return;
    const n = this.person;
    this.quit();
    this.halt();
    this.low(false);
    this.lean(0);
    this.spot = null;
    this.busy = false;
    this.tame = { t: 0, way, from, up: 0 };
    this.look(from.chest(V()));
    n.foe = false;
    this.onDown?.();
  }
  private giving(dt: number) {
    const T = this.tame!,
      n = this.person,
      g = this.war.g,
      was = T.t;
    T.t += dt;
    if (was < DROP && T.t >= DROP) {
      const h = this.held;
      void this.war.drops.drop(
        this.gun.id,
        this.rounds || Math.ceil(this.gun.mag / 3),
        h?.o ?? n.root,
        V(sin(n.yaw) * 0.9, 0, cos(n.yaw) * 0.9),
        h?.m,
        this.grenades,
      );
      this.held = null;
      Held.free(n.rig);
      n.armed = false;
    }
    if (T.t > DROP) T.up = min(1, T.up + dt / 0.45);
    if (was < DROP + 1.5 && T.t >= DROP + 1.5) {
      this.looks = null;
      void this.go(T.way);
    }
    if (T.t < 25) return;
    /* gone as soon as nobody can see it */ const e = g.camera.position;
    this.eyes(a).sub(e);
    const l = a.length();
    g.camera.getWorldDirection(b);
    if (l > 90 || b.dot(a) < 0.3 * l || g.physics.raycast(e, a.divideScalar(l), l - 0.4, SOLID)) n.remove();
  }
  /** Open hands beside his head, palms ahead. */
  private hands(r: Rig) {
    const k = soft(this.tame!.up);
    r.local('Head', a);
    r.local('Spine2', b);
    for (let i = 0; i < 2; i++) {
      const o = r.palms[i],
        x = i ? -1 : 1;
      o.p.set(b.x + x * 0.31, a.y + 0.06, b.z + 0.12);
      o.f.set(x * 0.12, 0.98, 0.06).normalize();
      o.n.set(-x * 0.2, 0, 0.98).normalize();
      o.dir = 1;
      o.grip = 0.08;
      o.w = k;
      o.elbow = UPHELD[i];
    }
  }
  /** What he holds stays in his hand while he falls. */
  private grab() {
    const r = this.person.rig,
      h = this.held;
    if (!r || !h) return;
    if (!this.grip) {
      h.o.updateMatrix();
      r.inHand(M, 'R_Hand', ONE);
      this.grip = M.matrix.clone().invert().multiply(h.o.matrix);
    }
    this.regain = 0.4;
    Held.free(r);
  }

  // ---- what the mind asks for ----
  rest(on: boolean) {
    this.rested = on;
    if (!on) return;
    this.quit();
    this.halt();
    this.looks = null;
    this.out = 0;
    this.spot = null;
  }
  /** Leaves off whatever he does with his hands. */
  private quit() {
    this.up = null;
    this.toss = null;
    this.sig = null;
    this.bare();
    if (this.loadT > 0) {
      this.loadT = 0;
      this.held?.stop();
    }
  }
  go(way: P2[], o: { run?: boolean; stop?: number; facing?: V3 | null } = {}) {
    this.end(false);
    this.way = way.map((q) => ({ x: q.x, z: q.z }));
    this.spot = null;
    this.stop = o.stop ?? 0.25;
    this.facing = o.facing?.clone() ?? null;
    this.pace = this.crouch
      ? LOW
      : (this.facing ? SIDE : o.run ? (next.can && !next.on ? RUN : PACE.foe) * (ways(this).pace ?? 1) : WALK) * (this.gun.weight > 7 ? 0.84 : 1);
    return new Promise<boolean>((f) => {
      this.done = f;
      if (!way.length) this.end(true);
    });
  }
  private end(ok: boolean) {
    const f = this.done;
    this.way = [];
    this.done = null;
    this.facing = null;
    f?.(ok);
  }
  halt() {
    this.end(false);
  }
  get moving() {
    return this.way.length > 0;
  }
  /** metres still to go */ get togo() {
    let l = 0,
      p: P2 = this.person.position;
    for (const q of this.way) {
      l += flat(p, q);
      p = q;
    }
    return l;
  }
  low(on: boolean) {
    this.crouch = on;
  }
  lean(s: -1 | 0 | 1) {
    if (s === this.out) return;
    if (!this.out) {
      const p = this.position;
      this.spot = { x: p.x, z: p.z };
    }
    this.out = s;
  }
  look(p: V3 | null) {
    this.looks = p?.clone() ?? null;
  }
  aim(p: V3 | null) {
    if (p && !this.up) {
      this.war.g.audio.play('gun_up', { pos: this.position });
      this.wallT = 0;
    }
    if (!p) this.up = null;
    else if (this.up) this.up.copy(p);
    else this.up = p.clone();
  }
  /** The gun is up, points there, and nobody has just hit him. */
  get steady() {
    const r = this.person.rig,
      s = r ? bodies(this.war.g).flinch(r).shaken : 0;
    return this.up ? this.k * clamp(1.25 - this.off * 5, 0, 1) * (1 - s) : 0;
  }
  get ready() {
    return (
      !!this.up && this.cool <= 0 && this.rounds > 0 && this.loadT <= 0 && !this.toss && this.wall < 0.5 && this.k > 0.85 && this.off < 0.2 && !this.resting
    );
  }
  get loading() {
    return this.loadT > 0;
  }
  shoot(miss = 0, warns = false): Landed | null {
    if (!this.ready || !this.up) return null;
    const g = this.war.g,
      q = this.gun,
      h = this.held,
      o = this.shoulder(V()),
      d = V().subVectors(this.up, o),
      l = d.length();
    d.divideScalar(l);
    if (this.clear && !this.clear(o, d, l)) return null;
    const R = V().crossVectors(UP, d).normalize(),
      U = V().crossVectors(d, R);
    /* beside him on purpose: to the sides or over his head, never into the ground before him */ if (miss) {
      const w = -0.2 + Math.random() * (PI + 0.4);
      d.multiplyScalar(l)
        .addScaledVector(R, cos(w) * miss)
        .addScaledVector(U, sin(w) * miss)
        .normalize();
    }
    /* a warning: beside his feet, a little short of him */ const low = warns && miss > 0 && Math.random() < 0.6;
    if (low) {
      a.copy(this.up).addScaledVector(R, (Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random() * 0.8));
      a.addScaledVector(b.subVectors(o, this.up).setY(0).normalize(), 0.3 + Math.random() * 1.2);
      a.y = g.world.floorAt(a.x, a.z, a.y);
      d.subVectors(a, o).normalize();
    }
    const D = this.person.camD,
      mouth = h && D < 90 ? h.mark('muzzle', V()) : V().copy(o).addScaledVector(d, 0.6);
    let best: Landed | null = null;
    for (let i = 0, m = q.pellets ?? 1; i < m; i++) {
      const w = Math.random() * 6.283,
        s = q.wide.aim * Math.sqrt(Math.random()),
        hit = this.war.shoot({
          from: o.clone(),
          dir: d
            .clone()
            .addScaledVector(R, cos(w) * s)
            .addScaledVector(U, sin(w) * s)
            .normalize(),
          gun: q,
          by: this,
          mouth,
          dark: i > 3,
        });
      if (!best || (hit.struck && best.struck !== 'down')) best = hit;
    }
    this.rounds--;
    this.cool = q.gap;
    if (low && best) g.audio.play('ricochet', { pos: best.at, vol: 0.55 });
    this.war.flash(mouth, d, q, this);
    g.audio.play(q.sound, { pos: mouth, rate: 0.98 + Math.random() * 0.04 });
    if (h) {
      h.fire();
      h.open = !this.rounds && !!h.ways.slide;
      if (h.ways.work) {
        if (this.rounds || q.fire === 'pump') h.work('work', q.gap * 0.96, (e) => e === 'shell' && this.shell());
      } else if (q.id !== 'double') this.shell();
    }
    return best;
  }
  private shell() {
    const h = this.held,
      y = this.yaw;
    if (!h || this.person.camD > 25) return;
    this.war.fx.shell(
      h.mark('eject', V()),
      V(-cos(y), 0.75, sin(y))
        .multiplyScalar(2 + Math.random() * 0.8)
        .add(this.velocity),
      this.gun.kind,
    );
  }
  reload() {
    if (this.loadT > 0 || this.spare <= 0 || this.rounds >= this.gun.mag || this.toss || this.resting) return;
    const q = this.gun,
      empty = !this.rounds;
    this.loadT = empty ? q.load.empty : q.load.time;
    this.loadAt = this.loadT * 0.25;
    this.held?.work(q.load.each ? 'each' : empty ? 'empty' : 'load', this.loadT);
  }
  throw(at: V3) {
    if (this.grenades <= 0 || this.toss || this.resting) return;
    this.grenades--;
    this.up = null;
    this.toss = { at: at.clone(), t: 0, gone: false };
    this.arm();
  }
  /** One in his hand. */ private arm() {
    if (this.egg || this.person.camD > 60) return;
    this.egg = this.war.frags.take(this.person.root);
    this.egg.visible = false;
  }
  /** No grenade in his hand any more. */ private bare() {
    this.war.frags.back(this.egg);
    this.egg = null;
  }
  cry(w: Cry) {
    this.war.g.emit('combat:cry', { by: this, cry: w });
    this.onCry?.(w, this);
  }
  sign(c: string, to?: V3) {
    if (!isSignal(c) || !this.alive || this.resting) return;
    if (c !== 'grenade') {
      if (this.toss || this.sig?.c === 'grenade') return;
    } else if (this.grenades > 0) this.arm();
    this.sig = { c, t: 0, to: { x: to?.x ?? this.position.x + sin(this.yaw), z: to?.z ?? this.position.z + cos(this.yaw) } };
  }
  /** Both hands are needed for the gun, or the sign is over. */
  private signs(dt: number) {
    const s = this.sig;
    if (!s) return;
    s.t += dt;
    const on = s.t < SIGNALS[s.c] && !this.up && this.loadT <= 0 && !this.toss && !this.resting;
    this.sigK = clamp(this.sigK + (on ? dt : -dt) / 0.17, 0, 1);
    if (on || this.sigK > 0) return;
    this.sig = null;
    if (!this.toss) this.bare();
  }
  remove() {
    if (this.over) return;
    this.over = true;
    this.end(false);
    this.bare();
    for (const f of this.offs.splice(0)) f();
    const n = this.person,
      w = this.before;
    this.held?.o.removeFromParent();
    this.held = null;
    Held.free(n.rig);
    if (n.rig) {
      n.rig.crouch = n.rig.step = 0;
      if (this.knee) n.rig.kneel = 0;
      n.rig.steps?.duck(false);
      if (this.tame) for (const o of n.rig.palms) o.w = 0;
    }
    if (n.act === this.act) n.act = w.act;
    if (n.brain === this.brain) n.brain = w.brain;
    n.foe = w.foe;
    n.story = w.story;
    n.armed = false;
    n.strafe = false;
    n.faceTo(null);
  }

  // ---- each frame ----
  /** Where the butt lies, and from where his bullets fly. */
  private shoulder(o: V3) {
    const n = this.person,
      r = n.rig,
      s = sin(n.yaw),
      k = cos(n.yaw),
      y = r ? r.local('Spine2', c).y * n.root.scale.y : this.tall * 0.72;
    return o.set(n.position.x - k * 0.14 + s * 0.08, n.position.y + y + 0.18, n.position.z + s * 0.14 + k * 0.08);
  }
  tick(dt: number) {
    const n = this.person,
      p = n.position,
      q = this.gun;
    if (n.gone) return this.remove();
    if (dt <= 0) return;
    this.n++;
    this.velocity.subVectors(p, this.last).divideScalar(dt);
    if (this.velocity.lengthSq() > 400) this.velocity.set(0, 0, 0);
    this.last.copy(p);
    if (n.down && !this.lies) this.fallen(null); /* a car, or an arm round his neck */
    if (n.caught && n.rig && !this.lies) this.held?.hang(n.rig, dt);
    if (this.grip) {
      const h = this.held;
      if (h && n.limp && n.rig) {
        n.rig.inHand(h.o, 'R_Hand', this.grip);
        h.o.visible = true;
      } else if (!n.floored && !this.lies && (this.regain -= dt) <= 0) {
        this.grip = null;
        if (h) h.o.matrixAutoUpdate = true;
      }
    }
    if (this.lies) return;
    if (this.tame) return this.giving(dt);
    this.signs(dt);
    this.cool -= dt;
    const up = !!this.up && !this.resting && this.loadT <= 0 && !this.toss;
    this.k = clamp(this.k + (up ? dt : -dt * 1.2) / (q.aim.time * 1.25), 0, 1);
    /* here and not with his body, which far away moves only every few frames */ if (this.glint && up && this.put && this.held?.o.visible) this.war.fx.glint(this.held.mark('glass', a), b.subVectors(this.up!, a).normalize(), this.glint);
    if (this.loadT > 0) {
      const was = this.loadT;
      this.loadT -= dt;
      if (was > this.loadAt && this.loadT <= this.loadAt) {
        const m = q.load.each ? 1 : min(q.mag - this.rounds, this.spare);
        this.rounds += m;
        this.spare -= m;
        if (this.held) this.held.open = false;
      }
      if (this.loadT <= 0 && q.load.each && !this.up) this.reload();
    }
    if (this.toss && (this.toss.t += dt) >= LETS && !this.toss.gone) this.lob();
    if (this.toss && this.toss.t >= THROW) this.toss = null;
    if (this.up) {
      this.shoulder(a);
      b.subVectors(this.up, a);
      const l = b.length() || 1;
      b.divideScalar(l);
      if ((this.wallT -= dt) <= 0) {
        this.wallT = 0.1;
        const L = 0.85,
          w = this.war.g.physics.raycast(a, b, min(L, l), SOLID | G.VEHICLE);
        this.wall = w ? clamp((L - w.dist) / (L * 0.45), 0, 1) : 0;
      }
      b.applyAxisAngle(UP, -n.yaw);
    } else {
      this.wall = 0;
      b.set(0, 0, 1);
    }
    const y = atan2(b.x, b.z),
      h = asin(clamp(b.y, -0.95, 0.95)),
      t = clamp(y, -0.75, 0.75);
    c.set(sin(t) * cos(h), sin(h), cos(t) * cos(h));
    this.dir.lerp(c, 1 - exp(-11 * dt)).normalize();
    this.off = this.dir.angleTo(b);
  }
  /** Where his feet go; called by his body when nothing else holds it. */
  private steer() {
    const n = this.person,
      p = n.position,
      W = this.way;
    n.strafe = false;
    let q: P2 | undefined;
    while ((q = W[0])) {
      const l = flat(p, q),
        m = W[1];
      if (m ? l < 0.35 || (l < 1.1 && (p.x - q.x) * (m.x - q.x) + (p.z - q.z) * (m.z - q.z) > 0) : l < this.stop) W.shift();
      else break;
    }
    if (q) {
      const lame = n.rig ? bodies(this.war.g).flinch(n.rig).lame : 0;
      let l = flat(p, q);
      for (let i = 1; i < W.length && l < 3; i++) l += flat(W[i - 1], W[i]);
      n.tx = q.x;
      n.tz = q.z;
      n.ts = this.knee > 0.4 ? 0 : min(this.pace, 0.6 + l * 2.6) * (1 - 0.45 * lame);
      n.strafe = !!this.facing;
      n.faceTo(this.facing ? (this.up ?? this.facing) : null);
      return;
    }
    if (this.done) this.end(true);
    const at = this.up ?? this.looks;
    n.faceTo(at);
    if (!this.spot) return;
    /* out of cover to one side, and back */ const to = this.spot,
      y = at ? atan2(at.x - to.x, at.z - to.z) : n.yaw,
      m = this.out ? this.out * LEAN[this.out > 0 ? 1 : 0] : 0,
      x = to.x - cos(y) * m,
      z = to.z + sin(y) * m,
      l = hypot(x - p.x, z - p.z);
    if (l > 0.05) {
      n.tx = x;
      n.tz = z;
      n.ts = this.knee > 0.4 && this.k < 0.1 ? 0 : min(1.7, 0.35 + l * 5);
      n.strafe = true;
    } else if (!this.out) this.spot = null;
  }
  private lob() {
    const T = this.toss!,
      n = this.person,
      r = n.rig,
      o = V();
    T.gone = true;
    this.bare();
    if (r) r.bone('L_Hand', o);
    else o.copy(n.position).setY(n.position.y + 1.8);
    this.war.lob({ from: o, vel: cast(o, T.at), by: this, ...FRAG });
  }
  /** Before his body is posed: legs, gun, hands and head. */
  private pose(r: Rig, dt: number) {
    const n = this.person,
      h = this.held,
      on = !this.lies && !this.over;
    this.sunk += ((this.crouch && on ? 1 : 0) - this.sunk) * (1 - exp(-8 * dt));
    if (this.sunk < 0.01) this.sunk = 0;
    const own = r.steps?.duck(this.crouch) && r.stepping;
    r.crouch = own ? 0 : this.sunk;
    /* still and low: on one knee; still and aiming: one foot ahead */ const still =
        on && !this.resting && !this.way.length && !(this.spot && !this.out) && n.speed < 0.25 && hypot(this.velocity.x, this.velocity.z) < 0.25,
      was = this.knee,
      stood = this.stance;
    this.knee = clamp(was + (this.crouch && still ? dt / 0.5 : -dt / 0.5), 0, 1);
    if (this.knee || was) r.kneel = soft(this.knee);
    this.stance += ((still && this.up && !this.crouch ? 0.55 : 0) - stood) * (1 - exp(-7 * dt));
    if (this.stance < 0.01) this.stance = 0;
    if (this.stance || stood) r.step = this.stance * (1 - r.bears.w);
    if (this.tame?.up && on) this.hands(r);
    if (!h) return;
    const away = !on || !!n.ride || !!n.aboard || n.floored;
    if (away) {
      h.o.visible = !!this.grip;
      Held.free(r);
      return;
    }
    /* no gun in the air before the man is there */ h.o.visible = r.bodied;
    h.o.matrixAutoUpdate = true;
    const D = n.camD,
      back = this.resting && r.kneel > 0.02 && !this.knee;
    h.drawn = clamp(h.drawn + (back ? -dt : dt) / 0.35, 0, 1);
    h.up = !!this.up && !this.resting && this.loadT <= 0 && !this.toss;
    h.dir.copy(this.dir);
    h.pace = n.speed;
    h.phase = r.phase;
    h.wall = this.wall;
    h.far(D > 18);
    this.late += dt;
    if (!this.put || D < 40 || (D < 90 && this.n & 1)) {
      h.step(this.late);
      h.place(r, this.late);
      this.late = 0;
      this.put = true;
    }
    if (this.sig && this.sigK) {
      const x = this.sig.to.x - n.position.x,
        z = this.sig.to.z - n.position.z,
        l = hypot(x, z) || 1,
        s = sin(n.yaw),
        k = cos(n.yaw);
      signal(r, this.sig.c, this.sig.t, soft(this.sigK), { x: (x * k - z * s) / l, z: (x * s + z * k) / l }, this.toss ? null : this.egg);
    }
    if (this.toss) swing(r, this.toss.t / THROW, this.egg);
    if (this.grip) {
      const k = soft(clamp(1 - this.regain / 0.4, 0, 1));
      r.inHand(M, 'R_Hand', this.grip);
      M.matrix.decompose(M.position, M.quaternion, M.scale);
      h.o.position.lerpVectors(M.position, h.o.position, k);
      h.o.quaternion.slerpQuaternions(M.quaternion, h.o.quaternion, k);
      for (const q of r.palms) q.w *= k;
    }
    /* he looks along the barrel, else to where he watches */ const at = this.up ?? this.looks;
    if (!at) return h.glance(r);
    this.eyes(a);
    b.subVectors(at, a);
    const y = clamp(wrap(atan2(b.x, b.z) - n.yaw), -1.1, 1.1),
      p = clamp(atan2(b.y, hypot(b.x, b.z)), -0.4, 0.4),
      k = 1 - exp(-8 * dt);
    this.head[0] += (y - 0.12 * this.k - this.head[0]) * k;
    this.head[1] += (p - 0.2 * this.k - this.head[1]) * k;
    /* the cheek to the stock */ r.lookYaw = this.head[0];
    r.lookPitch = this.head[1];
    h.glance(r);
  }
  private head = [0, 0];
  /** s since the gun was last put in its place: seldom from afar */ private late = 0;
  private put = false;
}
/** Gives this man a gun and a mind, and puts him into the fight. Only grown men; `remove()` undoes it all. */
export function soldier(g: Game, person: Person, spec: SoldierSpec, /** his squad and his round */ join: Join = {}): Soldier {
  if (/^(boy|girl|woman|elder)/.test(person.model)) throw new Error(`${person.model} is no soldier`);
  /* no enemy is placed on holy ground: he stands at its edge */ if (spec.side === 'them' && holy(g, person.position)) {
    const q = beside(g, person.position);
    person.position.set(q.x, g.world.floorAt(q.x, q.z), q.z);
  }
  const w = combat(g),
    m = new Man(w, person, spec);
  w.men.add(m);
  m.joined(w.fighters.add(m), minds(g).add(m, join), () => w.men.delete(m));
  return m;
}
