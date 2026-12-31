/** What the view and the clock do with a fight: a push and a shake for every blow, a beginning and an end, a slow moment for the last man, dust where a body lands. It never takes the controls and never turns the view. */
import * as THREE from 'three';
import { Camera, ease } from '../actors/camera';
import type { Hero } from '../actors/player';
import { combat, type War } from '../combat';
import { minds } from '../combat/mind';
import type { Soldier } from '../combat/types';
import { SOLID } from '../core/physics';
import type { Game, Npc, V3 } from '../core/types';
declare module '../core/types' {
  interface Events {
    /** A fight begins. guns: men with guns are in it; false: fists only. */ 'fight:start': { guns: boolean };
    /** It is over. won: he stands and none of them does. */ 'fight:end': { won: boolean };
    /** The last enemy of a fight goes down, there. slow: the game slows for a moment (see `g.rate`). */ 'fight:last': { pos: V3; slow: boolean };
  }
}
/** What each thing does to the view. kick: a push along its way, 1 is a hard blow (about 5 cm, half a degree). shake: how hard and for how many seconds, as `camera.shake` takes them. The settings scale both. */
export const FEEL = {
  /** his own blow lands: light, hard, on raised arms */ blow: { kick: 0.45, shake: [0.3, 0.18] },
  hard: { kick: 1, shake: [0.55, 0.28] },
  guarded: { kick: 0.25, shake: [0.15, 0.12] },
  /** a blow on him: taken, on his arms, turned away just in time */ taken: { kick: 0.7, shake: [0.4, 0.3] },
  block: { kick: 0.3, shake: [0.22, 0.15] },
  parry: { kick: 0.4, shake: [0.3, 0.15] },
  /** a bullet in him, a bullet close by */ shot: { kick: 0.8, shake: [0.45, 0.3] },
  pass: { kick: 0.12, shake: [0.07, 0.1] },
  /** a body meets the ground beside him; a blast at arm's length (the shake of a blast is given where it bursts) */ fall: { kick: 0.3, shake: [0.18, 0.2] },
  blast: { kick: 1.4, shake: null },
} as const;
/** The slow moment, real seconds: the blow lands at full speed first, then into it, in it, out of it; and how much of the clock's speed it takes. */
export const SLOW = { wait: 0.08, in: 0.04, hold: 0.36, out: 0.2, deep: 0.7, /** real seconds until the next one */ again: 8 };
type Person = Npc & { alert?: boolean; floored?: boolean; foe?: boolean };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  _a = V(),
  _b = V(),
  _c = V(),
  DOWN = V(0, -1, 0),
  smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export class Direct {
  private P!: Hero;
  private cam!: Camera;
  /** there is a hero with a camera */ private ok = false;
  private war: War | null = null;
  /** a fight is on; with guns; when it began; seconds without an enemy; everybody who was in it */ private on = false;
  private guns = false;
  private mood = 'calm';
  private t0 = 0;
  private gone = 0;
  private foes = new Set<object>();
  private scan = 0;
  /** fist enemies within reach of the view */ private near: Person[] = [];
  /** real seconds into the slow moment, -1: none; real seconds until one begins; the real time of the last one, of the last frame */ private slow = -1;
  private due = 0;
  private slowAt = -99;
  private clock = 0;
  private focus = V();
  private focusT = 0;
  /** where the last blow at him started, and what hit him this frame */ private swing = V();
  private swingT = -9;
  private pain = 0;
  private from: V3 | null = null;
  private blown = false;
  private struck: { blocked: boolean; pos: V3; t: number; down: boolean } | null = null;
  private vt = { v: 0 };
  private vf = { v: 0 };
  private vz = { v: 0 };
  private lean = V();
  constructor(readonly g: Game) {}
  init() {
    const g = this.g,
      q = g.q,
      has = (n: string) => (!q.get('only') || q.get('only')!.split(',').includes(n)) && !(q.get('off') ?? '').split(',').includes(n);
    this.P = g.player as unknown as Hero;
    this.cam = this.P.camera;
    if (!(this.cam instanceof Camera)) return;
    this.ok = true;
    if (has('combat')) this.war = combat(g);
    this.clock = performance.now() / 1000;
    const W = () => (this.war ??= combat(g));
    const P = this.P,
      fwd = (o: V3) => o.set(Math.sin(P.yaw), 0, Math.cos(P.yaw)),
      away = (o: V3, p: V3) => (o.subVectors(P.position, p).setY(0).lengthSq() > 1e-4 ? o : fwd(o).negate());
    g.on('npc:swing', (e) => {
      this.swing.copy(e.pos);
      this.swingT = g.time;
    });
    g.on('npc:hit', (e) => {
      this.struck = { blocked: !!e.blocked, pos: e.pos, t: g.time, down: false };
    });
    g.on('npc:down', (e) => {
      if (this.struck?.t === g.time) this.struck.down = true;
      this.fell(e.npc);
    });
    g.on('player:punch', (e) => {
      const s = this.struck;
      if (!e.hit || !s || s.t !== g.time) return;
      const a = (P as unknown as { atk?: { heavy?: boolean; side?: number } | null }).atk,
        hard = s.down || !!a?.heavy || (!!a && !a.side);
      this.feel(s.blocked ? 'guarded' : hard ? 'hard' : 'blow', fwd(_a));
      if (hard && !s.blocked) this.dust(s.pos, 0.7);
    });
    g.on('player:block', (e) => this.feel(e.parry ? 'parry' : 'block', g.time - this.swingT < 1.2 ? away(_a, this.swing) : fwd(_a).negate()));
    g.on('player:damage', (e) => {
      this.pain += e.n;
    });
    g.on('combat:hurt', (e) => {
      if (e.who === W().me) this.from = e.by?.position ?? null;
    });
    g.on('combat:blast', (e) => {
      const d = g.camera.position.distanceTo(e.at);
      if (d > e.radius * 9) return;
      this.blown = true;
      this.feel('blast', _a.subVectors(g.camera.position, e.at).setY(_a.y + 0.3 * d), Math.min(1, (e.radius * 0.85) / (d + 1)));
    });
    g.on('combat:pass', (e) => this.feel('pass', W().me.eyes(_a).sub(e.at), 1 - 0.6 * Math.min(1, e.gap / 2.2)));
    g.on('body:fall', (e) => {
      const d = e.pos.distanceTo(P.position);
      if (d < 8) this.feel('fall', DOWN, 1 - d / 8);
      if (d < 60) this.dust(e.pos, 1);
    });
    g.on('combat:mood', (e) => {
      W();
      this.mood = e.mood;
      this.scan = 0;
    });
    g.on('player:dead', () => {
      this.calm();
      if (this.on) this.end(false);
    });
    g.on('game:pause', () => this.calm());
    for (const k of ['mission:start', 'mission:pass', 'mission:fail'] as const)
      g.on(k, () => {
        this.calm();
        if (this.on) this.end(k === 'mission:pass' && this.left() === 0);
      });
  }
  /** Out of the slow moment, at once. */
  private calm() {
    this.slow = -1;
    this.due = 0;
    this.g.rate = 1;
  }
  private feel(what: keyof typeof FEEL, dir: V3, k = 1) {
    const f = FEEL[what];
    this.cam.kick(dir, f.kick * k);
    if (f.shake) this.cam.shake(f.shake[0] * k, f.shake[1]);
  }
  /** A small puff where something heavy meets the ground; less on a road or a rock, none on water and planks. */
  private dust(at: V3, power: number) {
    const g = this.g,
      w = this.war;
    if (!w) return;
    const s = g.world.surfaceAt(at.x, at.z, at.y),
      k = power * (s === 'dirt' || s === 'gravel' ? 1 : s === 'grass' ? 0.6 : s === 'water' || s === 'wood' ? 0 : 0.4) * (g.world.roomSound?.kind ? 0.5 : 1);
    if (k < 0.2) return;
    if (g.sky.lie > 0.45 && !g.world.roomSound?.kind) {
      const f = g.vehicles.fx,
        r = () => (Math.random() - 0.5) * 3 * power;
      for (let i = 0; i < 9; i++) f?.puff('snow', at.x + r() * 0.15, at.y + 0.1, at.z + r() * 0.15, r(), 0.5 + Math.random(), r(), 0.22, 0.7, 1, at.y);
      return;
    }
    const y = g.physics.groundY(at.x, at.y + 0.6, at.z, 3) ?? at.y,
      a = Math.random() * 6.283;
    for (const t of [0, 2.3, 4.4]) {
      const n = _a.set(Math.cos(a + t) * 0.85, 0.53, Math.sin(a + t) * 0.85);
      w.fx.land(
        { dist: 0, at: _b.set(at.x + n.x * 0.2, y + 0.04, at.z + n.z * 0.2), normal: n, stuff: 'body', who: null, car: null, zone: null, struck: null },
        _c.copy(n).negate(),
        k,
      );
    }
  }
  /** He knows of the fight, or his squad does, or he stands so near that he will in a moment. */
  private roused(m: Soldier) {
    const q = minds(this.g).of(m);
    return !q || q.awake || q.squad?.phase !== 'calm' || m.position.distanceToSquared(this.P.position) < 625;
  }
  /** Enemies who still stand and know of him. */
  private left(but?: object) {
    const g = this.g,
      p = this.P.position,
      w = this.war;
    let n = 0;
    if (w) {
      for (const m of w.men) if (m.side === 'them' && m.alive && m.person !== but && m.position.distanceToSquared(p) < 3600 && this.roused(m)) n++;
      for (const t of w.trucks) if (t.alive && t.position.distanceToSquared(p) < 3600) n++;
    }
    for (const q of g.npcs.list as Person[]) if (q.hostile && !q.down && !q.foe && q !== but && q.alert && q.position.distanceToSquared(p) < 400) n++;
    return n;
  }
  /** One of them goes down for good. */
  private fell(npc: Npc) {
    const g = this.g,
      w = this.war;
    if (!this.on) return;
    let man = null;
    if (w) for (const m of w.men) if (m.person === npc) man = m;
    if (man ? man.side !== 'them' : !this.foes.has(npc)) return;
    if (npc.position.distanceToSquared(this.P.position) > 3600 || (this.foes.size < 2 && g.time - this.t0 < 6) || this.left(npc) > 0) return;
    const now = performance.now() / 1000,
      slow = now - this.slowAt > SLOW.again && this.cam.mode === 'follow' && this.P.state === 'foot' && !g.paused && g.ui.blocking !== true;
    if (slow) {
      this.due = SLOW.wait;
      this.slowAt = now;
      this.focus.copy(npc.position);
      this.focusT = SLOW.wait + SLOW.in + SLOW.hold + SLOW.out + 0.3;
    }
    g.emit('fight:last', { pos: npc.position.clone(), slow });
  }
  private end(won: boolean) {
    this.on = false;
    this.gone = 0;
    this.foes.clear();
    this.g.emit('fight:end', { won });
  }
  /** Who fights him now: five times a second. */
  private look() {
    const g = this.g,
      P = this.P,
      p = P.position,
      w = this.war,
      near = this.near,
      alive = P.state === 'foot' || P.state === 'vehicle';
    near.length = 0;
    let fists = false;
    const guns = alive && this.mood === 'fight',
      seen: object[] = [];
    for (const n of g.npcs.list as Person[]) {
      if (!n.hostile || n.down || n.foe) continue;
      const d = Math.hypot(n.position.x - p.x, n.position.z - p.z),
        up = Math.abs(n.position.y - p.y) < 3;
      if (d < 9 && up && n.alert) {
        fists = true;
        seen.push(n);
      }
      if (d < 5 && up && !n.floored) near.push(n);
    }
    if (guns && w) for (const m of w.men) if (m.side === 'them' && m.alive && m.position.distanceToSquared(p) < 3600 && this.roused(m)) seen.push(m.person);
    if (alive && (fists || guns)) {
      this.gone = 0;
      if (!this.on) {
        this.on = true;
        this.guns = guns;
        this.t0 = g.time;
        this.foes.clear();
        g.emit('fight:start', { guns });
      }
      for (const s of seen) this.foes.add(s);
    } else if (this.on && (this.gone += 0.2) > 1) this.end(alive && this.left() === 0);
  }
  update(dt: number) {
    const g = this.g,
      P = this.P,
      cam = this.cam;
    if (!this.ok) return;
    const real = dt / (g.rate || 1),
      F = cam.frame;
    // what hit him this frame, and from where
    if (this.pain > 0 && !this.blown) {
      const k = Math.min(2, 0.6 + this.pain / 20),
        f = this.from;
      if (f) this.feel('shot', _a.subVectors(P.position, f).setY(0), k);
      else if (g.time - this.swingT < 1.2) this.feel('taken', _a.subVectors(P.position, this.swing).setY(0), k);
      else this.feel('taken', DOWN, 0.6 * k);
    }
    this.pain = 0;
    this.from = null;
    this.blown = false;
    if ((this.scan -= real) <= 0) {
      this.scan = 0.2;
      this.look();
    }
    // the view: closer when it begins and for the last man, a step back and towards them when fists are up
    const slow = this.slow >= 0 || this.due > 0,
      foot = P.state === 'foot',
      begun = g.time - this.t0;
    F.tight = ease(
      F.tight,
      this.vt,
      slow ? 0.9 : this.on && foot ? (begun < 0.5 ? 0.96 : 0.975) : 1,
      slow ? 0.12 : this.on ? (begun < 0.5 ? 0.3 : 1.5) : 1.2,
      real,
    );
    F.fov = ease(F.fov, this.vz, slow ? -3 : 0, slow ? 0.12 : 0.4, real);
    const fist = foot && !this.war?.guns.on && cam.mode === 'follow',
      n = fist ? this.near.length : 0,
      to = _a.set(0, 0, 0);
    if ((this.focusT -= real) > 0 && foot) to.subVectors(this.focus, P.position).setY(0);
    else if (n) {
      for (const q of this.near) to.add(q.position);
      to.multiplyScalar(1 / n)
        .sub(P.position)
        .setY(0);
    }
    let l = to.length();
    if (l > 0.01) {
      const want = Math.min(0.3, l * 0.15);
      to.multiplyScalar(1 / l);
      /* not into a wall beside him */ const h = g.physics.raycast(_b.copy(P.position).setY(P.position.y + 1.5), to, want + 0.35, SOLID);
      l = h ? Math.max(0, h.dist - 0.35) : want;
      to.multiplyScalar(l);
    }
    F.far = ease(F.far, this.vf, n ? [0.2, 0.35, 0.5][Math.min(n, 3) - 1] : 0, 0.8, real);
    this.lean.lerp(to, 1 - Math.exp(-3 * real));
    F.lean.copy(this.lean);
  }
  /** The clock of the slow moment runs on real time, also while the game stands; every way out of it ends at 1. */
  late(_dt: number) {
    const g = this.g,
      now = performance.now() / 1000,
      real = Math.max(0, Math.min(0.1, now - this.clock));
    this.clock = now;
    if (!this.ok) return;
    if (this.slow >= 0 || this.due > 0) {
      if (g.paused || this.cam.mode !== 'follow' || this.P.state !== 'foot' || g.ui.blocking === true) this.calm();
      else if (this.due > 0) {
        if ((this.due -= real) <= 0) {
          this.due = 0;
          this.slow = 0;
        }
      } else if ((this.slow += real) >= SLOW.in + SLOW.hold + SLOW.out) this.slow = -1;
    }
    const t = this.slow,
      deep = SLOW.deep * (g.settings.still ? 0.5 : 1);
    g.rate = t < 0 ? 1 : 1 - deep * (t < SLOW.in ? smooth(t / SLOW.in) : 1 - smooth((t - SLOW.in - SLOW.hold) / SLOW.out));
  }
}
