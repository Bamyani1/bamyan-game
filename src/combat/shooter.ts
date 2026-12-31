import * as THREE from 'three';
import type { Camera } from '../actors/camera';
import type { Hero } from '../actors/player';
import type { Rig } from '../actors/rig';
import { Aside } from '../actors/room';
import { own } from '../audio/sounds';
import { next } from '../core/next';
import { G, SOLID } from '../core/physics';
import type { Game, V3 } from '../core/types';
import { Held, bare, type Eye } from './arm';
import { Cover } from './cover';
import { GUNS } from './guns';
import type { War } from './index';
import { gunModel } from './models';
import { Sling } from './sling';
import { SNAP, Snap } from './snap';
import { Thrower } from './throw';
import type { Cross, Fighter, Gun, GunId, Struck } from './types';
import { Play } from './view/play';

declare module '../core/types' {
  interface Settings {
    /** × speed of the view while he aims */ aim?: number;
    /** soft help with aiming, 0..1.5 */ help?: number;
    /** he aims through the sights, not over the shoulder */ sights?: boolean;
  }
}
/** A gun he carries. */
export interface Own {
  gun: Gun;
  held: Held;
  rounds: number;
  spare: number;
  /** so many rounds of the next ones leave a firm grip, see snap.ts */ sure?: number;
  /** empty for good: it stays on his back */ spent?: boolean;
  /** how it hangs on his back, for long guns */ sling?: Sling;
}
const V = () => new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0),
  _a = V(),
  _b = V(),
  _c = V(),
  _q = new THREE.Quaternion(),
  soft = (x: number) => x * x * (3 - 2 * x),
  clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x)),
  rand = () => Math.random() * 2 - 1;
const wrap = (a: number) => {
  a = (a + Math.PI) % (2 * Math.PI);
  return a < 0 ? a + Math.PI : a - Math.PI;
};
const TAN = Math.tan(THREE.MathUtils.degToRad(29)),
  HOLDS = 4.5;

/** What carries him while he shoots from a saddle (horses/index.ts). */
export interface Saddle {
  /** he sits in it, and has his hands free */ readonly riding: boolean;
  /** he sits in it, or gets on or off */ readonly mounted: boolean;
  /** which way it goes */ readonly yaw: number;
  /** m/s */ readonly speed: number;
  /** 0..1 how much it shakes him */ readonly shake: number;
  /** he aims: it keeps its way instead of going where he looks */ aims: boolean;
  /** both reins in the left hand */ oneHand(on: boolean): void;
}
/** The guns of the player: what the buttons do, where the barrel points, how a shot shakes the view, and through what he looks. */
export class Shooter implements Cross {
  own: Own[] = [];
  now: Own | null = null;
  /** told of each shot of his, and what it did */ onShot: ((s: Struck) => void) | null = null;
  private may = true;
  /** a mission or a scene keeps his hands off the trigger, or he stands on holy ground */ get free() {
    return this.may && !this.war.peace.on;
  }
  set free(on: boolean) {
    this.may = on;
  }
  /** in his hands, or about to be */ get out() {
    if (this.saddle?.mounted) return this.want > 0;
    return next.on ? this.play.hand : !this.busy && !!(this.next ?? (this.swap ? null : this.now));
  }
  /** Back over his shoulder, on a horse too. */ lower() {
    if (this.saddle?.mounted) this.want = 0;
    else this.draw(null);
  }
  /** 0..1 aiming, over the shoulder or through the sights */ k = 0;
  /** 0..1 looking out of his own eyes */ e = 0;
  // for the screen
  /** 0..1 how clearly the cross of the new version is seen */ fine = 0;
  on = false;
  wide = 0.04;
  load = -1;
  blocked = false;
  foe = false;
  /** seconds since the last hit */ hitT = 9;
  hitHead = false;
  hitDown = false;
  /** 0..1 the glass before the eye */ glass = 0;
  /** air left while he holds it */ breath = 1;
  holding = false;
  /** where a wall in between stops the bullet */ stop = V();
  dry = 9;
  next: Own | null = null;
  swap = 0;
  cool = 0;
  hot = 0;
  burst = 0;
  buffer = 0;
  bloom = 0;
  shots = 0;
  since = 9;
  loading = 0;
  readonly snap = new Snap();
  private wet = 0;
  private puff = 0;
  t = 0;
  private closeT = 0;
  private close = false;
  jump = { y: 0, p: 0 };
  shown = { y: 0, p: 0 };
  pend = { y: 0, p: 0 };
  rollV = 0;
  roll = 0;
  private eye: Eye = { p: V(), dir: V(), k: 0 };
  world = V();
  from = V();
  aim = V();
  dir = V();
  private far = 100;
  low = 0;
  private lastY = 0;
  private lastP = 0;
  private bared: Rig | null = null;
  /** the glass hides his hands too */ private bareHands = false;
  busy = false;
  /** the new version of all this */ private made: Play | null = null;
  private get play() {
    return (this.made ??= new Play(this, this.g));
  }
  saddle: Saddle | null = null;
  /** he turned this far in the saddle */ private twist = 0;
  private want = 0;
  private afoot: Own | null = null;
  private rein = { p: V(), f: V(), n: V(), grip: 0, w: 0, elbow: V() };
  readonly cover: Cover;
  /** his hand grenades: `count` says how many he has */ readonly frag: Thrower;
  constructor(readonly war: War) {
    this.cover = new Cover(war.g);
    this.frag = new Thrower(war);
    if (next.can) this.made = new Play(this, war.g);
  }
  private get g(): Game {
    return this.war.g;
  }
  private get P() {
    return this.g.player as unknown as Hero;
  }
  private get cam() {
    return this.P.camera as Camera;
  }
  // ---- what he carries ----
  /** He has this gun from now on; with `draw` he takes it into his hands. */
  async give(id: GunId, o: { rounds?: number; spare?: number; draw?: boolean } = {}) {
    let w = this.own.find((q) => q.gun.id === id);
    if (w) {
      w.spare = Math.min(w.gun.spare * 2, w.spare + (o.spare ?? w.gun.spare));
    } else {
      const gun = GUNS[id],
        m = await gunModel(this.g, id);
      w = {
        gun,
        held: new Held(gun, m, (s) => (!next.on || !this.play.owns(id)) && this.g.audio.play(s, { pos: this.P.position, vol: 0.9 }), true),
        rounds: o.rounds ?? gun.mag,
        spare: o.spare ?? gun.spare,
      };
      for (const on of [true, false]) {
        w.held.fine?.show(on);
        this.g.engine.adopt(m.o);
      }
      w.held.aside = new Aside(this.P.room);
      this.P.room.lean = this.cover.shift;
      w.held.open = !w.rounds;
      if (!w.held.short) {
        const s = (w.sling = new Sling(m, id));
        this.g.engine.adopt(s.band);
        w.held.worn = (r, o) => s.hang(r, o, this.P.pack);
      }
      this.own.push(w);
    }
    this.hook();
    if (next.on) {
      if (o.draw !== false) this.draw(w);
    } else if (o.draw !== false || (!this.now && !this.next)) this.draw(w);
    return w;
  }
  /** Takes this one into his hands; null: all of them on his back. */
  draw(w: Own | null) {
    if (next.on) return this.play.take(w);
    if (w === this.now && !this.swap) return;
    this.next = w;
    this.cancel();
    this.swap = this.now ? 0.001 : 0.5;
    if (w) this.g.audio.play('gun_up', { pos: this.P.position, vol: 0.6 });
  }
  /** The next in the row. */ turn(by = 1) {
    if (this.own.length < 2) return;
    const i = this.own.indexOf(this.next ?? this.now!);
    this.draw(this.own[(i + by + this.own.length) % this.own.length]);
  }
  /** Nothing is left for this gun: the next one that has something comes into his hands, after the last shot or when he pulls the trigger. Whoever takes an empty gun himself keeps it until then. */
  other(w: Own) {
    if (w.rounds || w.spare > 0 || !(this.dry < 0.1 || (this.since > 0.5 && this.since < 1.5))) return false;
    const i = this.own.indexOf(w),
      q = [...this.own.slice(i + 1), ...this.own.slice(0, i)].find((o) => !o.spent && (o.rounds > 0 || o.spare > 0));
    if (q) this.draw(q);
    return !!q;
  }
  /** Without guns again: for the end of a mission. */
  clear() {
    if (next.on) this.play.reset();
    for (const w of this.own) for (const o of [w.held.o, w.sling?.band]) o?.removeFromParent();
    this.own = [];
    this.now = this.next = null;
    this.onShot = null;
    this.frag.clear();
    this.away();
    const P = this.P;
    if (P.arms === this) P.arms = null;
    P.gun = null;
    this.g.input.use = '';
  }
  private hook() {
    const P = this.P;
    P.arms = this;
    if (!P.gun) P.gun = { aim: false };
  }
  cancel() {
    this.frag.stop();
    this.now?.held.stop();
    this.snap.off();
    this.loading = 0;
    this.burst = 0;
  }
  /** Hands, view and speed as if he had no gun. */
  away() {
    const P = this.P,
      c = this.cam;
    if (!this.saddle?.mounted) Held.free(P.rig);
    P.aimYaw = null;
    P.limit = 1e9;
    if (P.gun) P.gun.aim = false;
    c.scope = 0;
    c.eye = null;
    c.speed = null;
    c.keep = false;
    c.off.yaw = c.off.pitch = c.off.roll = 0;
    this.cover.clear();
    P.peek = P.lean = 0;
    c.lean.set(0, 0, 0);
    c.leanTo = 0;
    this.k = this.e = this.glass = 0;
    this.g.engine.focus.near = 0;
    this.on = false;
    this.unbare();
  }
  /** On a horse both hands have the reins until he wants to shoot. A pistol leaves the left one there; a heavy gun stays on his back when he has another. */
  private mounted(S: Saddle, dt: number) {
    const m = this.g.input.mouse;
    if (S.riding && this.free && this.g.ui.blocking !== true && (m.right || m.leftHit || this.g.input.pressed('KeyR'))) this.want = 3;
    else if (!this.loading) this.want = Math.max(0, this.want - dt);
    if (!S.riding) this.want = 0;
    const on = this.want > 0;
    if (on && this.busy && (this.now?.gun.weight ?? 9) > 5.5) {
      const w = this.own.find((q) => q.gun.weight <= 5.5);
      if (w) {
        this.afoot ??= this.now;
        this.now = w;
        this.next = null;
        this.swap = 0;
      }
    }
    S.oneHand(on && !!this.now);
    if (!on) S.aims = false;
    return on;
  }
  /** Head and waistcoat go while the view is in his eyes; without `hands` the arms too. */
  strip(r: Rig, on: boolean, hands: boolean) {
    if (on === !!this.bared && (!on || (this.bared === r && hands !== this.bareHands))) return;
    this.unbare();
    if (!on) return;
    bare(r, true, hands);
    this.bared = r;
    this.bareHands = !hands;
  }
  private unbare() {
    if (this.bared) {
      bare(this.bared, false);
      this.bared = null;
    }
  }
  hit(s: Struck, head = false) {
    if (!s) return;
    this.hitT = 0;
    this.hitDown = s === 'down';
    this.hitHead = head;
    /* under the click the blow itself, low and dull */ this.g.audio.play('hit_hard', { vol: s === 'down' ? 0.6 : 0.38, rate: s === 'down' ? 0.7 : 0.85 });
    if (next.on) this.play.say(s === 'down' ? 'own_hit_last' : 'own_hit');
    else this.g.audio.play(s === 'down' ? 'hit_down' : 'hit_tick', { vol: 0.5 });
  }
  /** The keys that lean him out, before the dodge and the things around him see them. */
  keys(on: boolean) {
    const P = this.P;
    this.cover.keys(on && !!this.now && !this.busy && !this.saddle?.mounted && P.ready && !P.skid.on, this.g.input.mouse.right);
  }
  // ---- one frame, before the body is posed ----
  pose(r: Rig, dt: number) {
    if (next.on && !this.saddle?.mounted) return this.play.pose(r, dt);
    const g = this.g,
      P = this.P,
      c = this.cam,
      inp = g.input,
      m = inp.mouse,
      W = this.now;
    this.t += dt;
    this.hitT += dt;
    this.dry += dt;
    this.since += dt;
    const L = (g.missions as unknown as { life?: { cur: unknown; meal: unknown } }).life,
      S = this.saddle,
      ride = !!S?.mounted,
      hands = (ride ? this.mounted(S!, dt) : P.ready) && !L?.cur && !L?.meal;
    if (!ride && this.afoot) {
      if (this.own.includes(this.afoot)) this.draw(this.afoot);
      this.afoot = null;
    }
    if (!hands || (!W && !this.next)) {
      if (!this.busy) {
        this.busy = true;
        this.cancel();
        this.away();
        for (const w of this.own) {
          w.held.k = w.held.s = 0;
          w.held.up = w.held.sights = false;
        }
        inp.use = '';
      }
      return;
    }
    if (this.busy) {
      this.busy = false;
      const w = this.now;
      if (w && !this.swap) {
        this.next = w;
        w.held.drawn = 0;
        this.swap = 0.5;
      }
    }
    inp.use = 'gun';
    /* both hands hold on to it while he kicks */ const live = this.free && !P.booting && c.mode === 'follow' && g.ui.blocking !== true && g.started,
      can = live && !P.staggered && !this.swap;
    this.change(dt);
    const w = this.now;
    if (!w) return void Held.free(r);
    const q = w.gun,
      H = w.held,
      glass = !!q.aim.scope,
      sprint = !ride && inp.down('ShiftLeft') && this.k < 0.1 && P.velocity.length() > 4.3;
    // what the buttons say
    c.keep = m.right;
    if (live) {
      if (inp.pressed('KeyV') && m.right && !glass && c.view !== 2) {
        g.settings.sights = !g.settings.sights;
        g.saveSettings();
      }
      if (m.wheel && !m.right) this.turn(Math.sign(m.wheel));
      if (inp.pressed('Swap') && !g.interact.current) this.turn();
      if (this.cover.tap && m.right) c.shoulder = -c.shoulder;
    }
    this.frag.step(dt, can && !ride && !this.loading && !(c.eye && this.e > 0.5 && glass), P.root);
    const throws = this.frag.busy,
      aim = live && m.right && !P.staggered && !this.swap && !throws,
      fine = aim && !(this.loading && !q.load.each);
    if (can && m.leftHit) this.buffer = 0.14;
    else this.buffer -= dt;
    if (m.leftHit && this.loading && q.load.each && w.rounds > 0) this.finish = true;
    this.k = clamp(this.k + (aim ? dt : -dt * 1.1) / q.aim.time, 0, 1);
    const k = soft(this.k);
    this.hot = Math.max(0, this.hot - dt);
    /* a wall behind him: rather out of his eyes than into the wall */ const tight = c.room3;
    this.closeT = (this.close ? tight > 1.05 : tight < 0.62) && aim ? this.closeT + dt : 0;
    if (this.closeT > 0.08) {
      this.close = !this.close;
      this.closeT = 0;
    }
    if (!aim) this.close = false;
    const own = c.view === 2,
      into =
        own ||
        ((glass || !!g.settings.sights || this.close) &&
          aim &&
          /* a scope is no place to look for the magazine */ !(glass && this.loading && !q.load.each) &&
          /* the gun is up against a wall */ H.wall < (this.e > 0.5 ? 0.7 : 0.5)),
      was = soft(this.e);
    this.e = own ? 1 : clamp(this.e + (into ? dt : -dt * 1.1) / Math.max(0.12, q.aim.time), 0, 1);
    const e = soft(this.e);
    /* going to his eyes the view turns a little, so that the middle stays on the same spot */ if (!own && Math.abs(e - was) > 1e-5 && this.far > 2) {
      const to = (p: V3) => {
          _a.copy(this.aim).sub(p);
          return [Math.atan2(_a.x, _a.z), Math.asin(clamp(_a.y / (_a.length() || 1), -1, 1))];
        },
        [y0, p0] = to(c.third),
        [y1, p1] = to(this.world);
      if (Math.abs(wrap(y1 - y0)) < 0.5) c.nudge(wrap(y1 - y0) * (e - was), (p1 - p0) * (e - was));
    }
    // the view of this frame
    this.steady(dt, q, k, glass && e > 0.5);
    if (live && g.settings.help !== 0) this.war.help(c, c.eye && e > 0.5 ? this.world : g.camera.position, dt, { zoom: k });
    const dy = m.dy * (g.settings.invertY ? -1 : 1),
      fov = glass ? THREE.MathUtils.radToDeg(2 * Math.atan(TAN / q.aim.scope!)) : q.aim.fov,
      zoom = Math.tan(THREE.MathUtils.degToRad(fov) / 2) / TAN;
    c.speed = 1 + (zoom * (g.settings.aim ?? 1) - 1) * k;
    /* pulled against, the jump of the gun is used up first */ if (dy > 0 && this.jump.p > 0) {
      const pull = Math.min(this.jump.p, dy * 0.0021 * (g.settings.sens || 1) * c.speed);
      this.jump.p -= pull;
      this.shown.p -= Math.min(this.shown.p, pull);
      c.nudge(0, pull);
    }
    this.recover(dt, q);
    c.ahead(dt);
    const yaw = c.lookYaw,
      pitch = c.lookPitch,
      cp = Math.cos(pitch);
    this.dir.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp);
    // behind a wall: up over it or out beside it, with his feet
    this.cover.wide = this.e < 0.5;
    const cover = this.cover,
      slide = ride ? 0 : cover.step(dt, P.position, yaw, pitch, P.crouching, aim || (this.hot > 0 && !own), c.over);
    P.peek = cover.up;
    P.root.position.add(cover.feet);
    P.lean = cover.tilt;
    c.off.roll -= cover.tilt * 0.3 * e;
    c.lean.copy(cover.shift);
    c.leanTo = cover.ask || (aim ? cover.side : 0);
    if (Math.abs(slide) > 0.2) {
      r.speed = Math.max(r.speed, Math.min(1.6, Math.abs(slide)));
      r.legYaw = -1.25 * Math.sign(slide);
    }
    // where his eyes and his shoulder are, and what lies in the middle of the picture
    r.local('Spine2', _a);
    this.low += (_a.y - this.low) * (this.low ? 1 - Math.exp(-14 * dt) : 1);
    const R = P.root.position,
      s = Math.sin(yaw),
      co = Math.cos(yaw),
      body = P.root.rotation.y;
    this.world.set(R.x - co * 0.045 + s * 0.1, R.y + this.low + 0.33, R.z + s * 0.045 + co * 0.1);
    this.from.set(R.x - co * 0.14 + s * 0.06, R.y + this.low + 0.2, R.z + s * 0.14 + co * 0.06);
    /* his chest leans farther than his feet */ _a.subVectors(cover.shift, cover.feet);
    this.world.add(_a);
    this.from.addScaledVector(_a, 0.7);
    this.look(q, e);
    // the barrel follows that spot
    _b.copy(this.aim).sub(this.from);
    const near = _b.length();
    if (near < 3)
      _b.copy(this.from)
        .addScaledVector(_b, 0)
        .copy(this.dir)
        .multiplyScalar(3)
        .add(e > 0.5 ? this.world : g.camera.position)
        .sub(this.from);
    _b.normalize();
    if (ride) _b.applyQuaternion(_q.copy(P.root.quaternion).invert());
    else _b.applyAxisAngle(UP, -body);
    let side = Math.atan2(_b.x, _b.z);
    const reach = !ride || Math.abs(side) < 2;
    if (ride) {
      this.twist += ((reach ? clamp(side * 0.75, -1.05, 1.2) : 0) - this.twist) * (1 - Math.exp(-12 * dt));
      side -= this.twist;
    }
    const y = clamp(side, -0.75, 0.75),
      h = Math.asin(clamp(_b.y, -0.95, 0.95));
    _b.set(Math.sin(y) * Math.cos(h), Math.sin(h), Math.cos(y) * Math.cos(h));
    H.dir.lerp(_b, 1 - Math.exp(-(aim ? 30 : 18) * dt)).normalize();
    const v = Math.hypot(P.velocity.x, P.velocity.z),
      up = (aim || this.hot > 0 || own || P.skid.low > 0.1) && !throws && reach,
      walls = up && !ride && !P.staggered ? g.physics.raycast(this.from, _c.copy(H.dir).applyAxisAngle(UP, body), H.length * 0.98, SOLID) : null;
    H.up = up;
    H.sights = fine && into;
    H.quick = aim ? 1 : 1.6;
    H.run = sprint ? 1 : 0;
    H.wall = walls ? clamp((H.length - walls.dist) / (H.length * 0.45), 0, 1) : 0;
    H.pace = v;
    H.phase = r.phase;
    if (dt > 0) {
      H.turn[0] = wrap(yaw - this.lastY) / dt;
      H.turn[1] = (pitch - this.lastP) / dt;
    }
    this.lastY = yaw;
    this.lastP = pitch;
    if (e > 0.001) {
      this.eye.p.copy(this.world).sub(R);
      this.eye.dir.copy(this.dir);
      if (ride) {
        _q.copy(P.root.quaternion).invert();
        this.eye.p.applyQuaternion(_q).sub(r.local('Spine2', _a).setY(0)).applyAxisAngle(UP, -this.twist).add(_a);
        this.eye.dir.applyQuaternion(_q).applyAxisAngle(UP, -this.twist);
      } else {
        this.eye.p.applyAxisAngle(UP, -body);
        this.eye.dir.applyAxisAngle(UP, -body);
      }
      this.eye.k = e;
      H.eye = this.eye;
    } else H.eye = null;
    // trigger, magazine
    this.spread(dt, q, ride ? S!.shake * 4.5 : v, k);
    this.cool = Math.max(0, this.cool - dt);
    if (this.puff > 0) this.puff -= dt;
    if (this.loading) this.feed(w, live);
    else if (live && !this.swap && !this.other(w)) {
      if (inp.pressed('KeyR') || (!w.rounds && this.since > 0.35 && w.spare > 0 && !H.busy)) this.reload(w);
      this.trigger(dt, w, m.left && can && !throws, H.wall > 0.75);
    }
    const one = ride && H.short && !H.busy,
      rein = this.rein,
      L0 = r.palms[0];
    if (one) {
      rein.p.copy(L0.p);
      rein.f.copy(L0.f);
      rein.n.copy(L0.n);
      rein.grip = L0.grip;
      rein.w = L0.w;
      if (L0.elbow) rein.elbow.copy(L0.elbow);
    }
    const bend = r.bend;
    H.ducked = P.crouching && !ride;
    H.step(dt);
    H.place(r, dt);
    this.frag.pose(r);
    if (ride) {
      if (one) {
        L0.p.copy(rein.p);
        L0.f.copy(rein.f);
        L0.n.copy(rein.n);
        L0.grip = rein.grip;
        L0.w = rein.w;
        L0.elbow = rein.elbow;
      }
      H.spin(r, this.twist, one);
      r.bend = bend * (1 - 0.5 * k);
    }
    // the view goes with it
    const G2 = c.aimed;
    G2.back = ride ? 2.5 : 1.4;
    G2.side = ride ? 0.7 : 0.45;
    G2.up = ride ? 0.2 : 0.05;
    G2.fov = clamp(q.aim.fov + 3, 36, 48);
    c.scope = k;
    this.glass = glass ? clamp((this.e - 0.55) / 0.45, 0, 1) * k : 0;
    g.engine.focus.near = glass ? 0 : soft(this.e) * soft(H.s);
    const wideFov = own ? 68 : 58;
    if (e > 0) {
      c.eye ??= { p: this.world, k: 0, fov: 58 };
      c.eye.p = this.world;
      c.eye.k = e;
      c.eye.fov = own
        ? wideFov + ((glass ? fov : q.aim.fov) - wideFov) * soft(H.s)
        : glass
          ? 58 + (fov - 58) * soft(this.e)
          : q.aim.fov + (60 - q.aim.fov) * soft(H.z);
    } else c.eye = null;
    /* his head goes when the view is about to enter it, never while one still sees him from outside */ const seen =
        !!c.eye && (own || c.into(c.eye, _a).distanceTo(this.world) < 0.24),
      glassy = this.glass > 0.45;
    this.strip(r, seen, !glassy);
    H.o.visible = !glassy && !(c.tight && !seen);
    // how he goes with it
    P.aimYaw = (up || throws) && !ride ? yaw : null;
    if (ride) S!.aims = up;
    P.gun!.aim = aim || this.hot > 0;
    P.limit = aim ? 4.4 * q.aim.pace : this.loading ? 3.6 : q.weight > 7 ? 4.8 : q.weight > 5 ? 5.4 : 1e9;
    this.on = live;
    if (aim) this.aimed += dt;
    this.load = this.loading ? (q.load.each ? (w.rounds + H.done) / q.mag : H.done) : -1;
  }
  /** The other guns hang on his back, and each on its sling. */
  posed(r: Rig, dt = 0) {
    if (this.busy && this.P.vehicle && this.P.vehicle.kind !== 'motorbike') {
      for (const w of this.own) {
        w.held.o.visible = false;
        if (w.sling) w.sling.band.visible = false;
      }
      return;
    }
    const pack = this.P.pack,
      root = this.P.root;
    let back = 0;
    for (const w of this.own) {
      const o = w.held.o,
        band = w.sling?.band;
      if (band && band.parent !== root) root.add(band);
      if (w === this.now && !this.busy) {
        if (o.parent !== root) root.add(o);
        o.matrixAutoUpdate = true;
        if (w.sling && o.visible && !(w.held.eye && w.held.eye.k > 0.02)) w.sling.draw(r, o, 1 - w.held.drawn * 1.6, pack, dt);
        else if (band) band.visible = false;
        continue;
      }
      const show = !w.held.short && back++ < 1 && !this.bared && !this.cam.tight;
      o.visible = show;
      if (band) band.visible = show;
      if (!show) continue;
      if (o.parent !== root) root.add(o);
      w.sling!.hang(r, o, pack);
      w.sling!.draw(r, o, 1, pack);
    }
  }
  // ---- parts of a frame ----
  private change(dt: number) {
    if (!this.swap) return;
    const w = this.next,
      t = 0.34 + ((this.now?.gun.weight ?? 0) + (w?.gun.weight ?? 0)) * 0.016;
    this.swap += dt / t;
    if (this.swap >= 0.5 && this.now !== w) {
      this.now = w;
      if (w) {
        w.held.k = w.held.s = 0;
        w.held.drawn = 0;
        this.wide = w.gun.wide.hip * 1.5;
      }
      this.k = 0;
    }
    if (this.now) this.now.held.drawn = this.now === w ? clamp((this.swap - 0.5) * 2, 0, 1) : clamp(1 - this.swap * 2, 0, 1);
    if (this.swap >= 1) {
      this.swap = 0;
      this.next = null;
      if (this.now) this.now.held.drawn = 1;
    }
  }
  /** Finds what lies in the middle of the picture, whether it is one of them, and whether something nearer stops the bullet. */
  look(q: Gun, e: number) {
    const g = this.g,
      own = e > 0.5,
      o = _b.copy(own ? this.world : g.camera.position),
      skip = own ? 0 : Math.max(0.2, _a.copy(this.from).sub(o).dot(this.dir) + 0.25);
    o.addScaledVector(this.dir, skip);
    const h = g.physics.raycast(o, this.dir, q.range, SOLID | G.VEHICLE | G.PROP);
    let d = h ? h.dist : q.range,
      foe: Fighter | null = null;
    const all = this.war.fighters,
      me = all.player;
    for (const f of all.list) {
      if (f === me || !f.alive || f.side === 'us') continue;
      const x = f.meet(o, this.dir, d + 0.2);
      if (x) {
        d = x.dist;
        foe = f;
      }
    }
    this.far = d + skip;
    this.aim.copy(o).addScaledVector(this.dir, d);
    this.foe = !!foe && (foe.side === 'them' || !!foe.prize) && d < q.fall[1] * 1.6;
    /* a gun truck is worth a bullet wherever it is hit */ if (!foe && h?.collider && this.war.trucks.size) {
      const v = g.physics.owners.get(h.collider.handle) as unknown;
      for (const t of this.war.trucks) if (t.car === v && !t.fate) this.foe = true;
    }
    if (own) {
      this.blocked = false;
      return;
    }
    const l = _a.copy(this.aim).sub(this.from).length(),
      b = g.physics.raycast(this.from, _a.divideScalar(l), l - 0.4, SOLID | G.VEHICLE | G.PROP);
    this.blocked = !!b && b.dist < l - 0.5;
    if (b) this.stop.copy(b.point);
    /* somebody stands in the way of the bullet though the cross is past him */ let n = this.blocked ? b!.dist : l - 0.3;
    for (const f of all.list) {
      if (f === me || f === foe || !f.alive || f.side === 'us') continue;
      const x = f.meet(this.from, _a, n);
      if (x) {
        n = x.dist;
        this.blocked = true;
        this.stop.copy(this.from).addScaledVector(_a, n);
        this.foe = f.side === 'them';
      }
    }
  }
  /** An unsteady hand: breath, weight, and what holding the breath does about it. */
  steady(dt: number, q: Gun, k: number, glass: boolean) {
    const g = this.g,
      hold = glass && k > 0.8 && g.input.down('ShiftLeft') && this.puff <= 0 && this.breath > 0;
    if (hold && !this.holding) g.audio.play(own(g.player.who, 'breath_in'), { vol: 0.5 });
    if (this.holding && !hold && glass) g.audio.play(own(g.player.who, 'breath_out'), { vol: 0.5 });
    this.holding = hold;
    this.breath = clamp(this.breath + (hold ? -dt / HOLDS : dt / 5), 0, 1);
    if (hold && this.breath <= 0) this.puff = 2.2;
    const v = Math.hypot(this.P.velocity.x, this.P.velocity.z),
      to =
        (glass ? 0.0036 : 0.0011 + q.weight * 0.00012) * (hold ? 0.05 : this.puff > 0 ? 1.8 : 1) * (this.P.crouching ? 0.6 : 1) * (1 + Math.min(1.6, v * 0.7));
    this.wet += (to - this.wet) * (1 - Math.exp(-(hold ? 7 : 3) * dt));
    const t = this.t,
      a = this.wet * k;
    this.sway[0] = a * (Math.sin(t * 0.83) + 0.45 * Math.sin(t * 1.9 + 1));
    this.sway[1] = a * (0.8 * Math.sin(t * 1.27 + 0.6) + 0.35 * Math.sin(t * 2.6));
  }
  sway = [0, 0];
  private recover(dt: number, q: Gun) {
    const c = this.cam,
      J = this.jump,
      S = this.shown,
      A = this.pend,
      f = 1 - Math.exp(-34 * dt),
      back = Math.exp(-(this.since > q.gap * 1.4 ? 8.5 : 1.2) * dt);
    J.y *= back;
    J.p *= back;
    S.y += (J.y - S.y) * f;
    S.p += (J.p - S.p) * f;
    const y = A.y * f,
      p = A.p * f;
    A.y -= y;
    A.p -= p;
    if (y || p) c.nudge(y, p);
    for (let left = dt; left > 1e-5;) {
      /* in small steps: in one long one, below 13 pictures a second, it swings up without end */ const h = Math.min(left, 1 / 60);
      left -= h;
      this.rollV += (-300 * this.roll - 26 * this.rollV) * h;
      this.roll += this.rollV * h;
    }
    c.off.yaw = S.y + this.sway[0];
    c.off.pitch = S.p + this.sway[1];
    c.off.roll = this.roll;
  }
  spread(dt: number, q: Gun, v: number, k: number) {
    const a = q.wide,
      P = this.P;
    this.bloom *= Math.exp(-a.calm * dt);
    const still = (this.now?.sure ? SNAP.wide : 1) * (a.hip + (a.aim - a.hip) * k) * (P.crouching ? 0.78 : 1) + a.walk * Math.min(1.4, v / 3) * (1 - 0.55 * k) + (P.grounded ? 0 : a.hip * 1.2);
    this.wide += (still + this.bloom - this.wide) * (1 - Math.exp(-(still + this.bloom > this.wide ? 26 : 12) * dt));
  }
  private trigger(dt: number, w: Own, left: boolean, wall: boolean) {
    const q = w.gun,
      H = w.held,
      press = this.buffer > 0;
    if (this.burst > 0) {
      if (this.cool <= 0) {
        this.burst--;
        if (w.rounds) this.fire(w);
        if (!this.burst || !w.rounds) {
          this.burst = 0;
          this.cool = Math.max(this.cool, 0.2);
        }
      }
      return;
    }
    const want = q.fire === 'auto' ? left || press : press;
    if (!want || H.busy) return;
    if (!w.rounds) {
      if (press) {
        this.buffer = 0;
        this.dry = 0;
        this.g.audio.play('gun_dry', { pos: this.P.position });
        if (w.spare > 0) this.reload(w);
      }
      return;
    }
    this.hot = 0.9;
    if (wall || this.cool > 0 || (H.k < 0.62 && !(this.e > 0.5))) {
      if (press) this.buffer = 0.14;
      return;
    }
    this.buffer = 0;
    if (q.fire === 'burst') this.burst = 2;
    this.fire(w);
    void dt;
  }
  private fire(w: Own) {
    const g = this.g,
      P = this.P,
      q = w.gun,
      H = w.held,
      k = this.k,
      own = this.e > 0.5,
      firm = this.firm(w);
    w.rounds--;
    this.cool = q.gap;
    this.shots = this.since < q.gap * 2.6 ? this.shots + 1 : 0;
    this.since = 0;
    if (q.fire !== 'auto') this.hot = 0.9;
    const o = own ? this.world : this.from,
      d = own ? this.dir : _c.copy(this.aim).sub(this.from).normalize(),
      R = V().crossVectors(UP, d).normalize(),
      U = V().crossVectors(d, R),
      mouth = H.mark('muzzle', V()),
      n = q.pellets ?? 1;
    let best: Struck = null,
      head = false;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283,
        l = this.wide * Math.sqrt(Math.random()),
        dir = d
          .clone()
          .addScaledVector(R, Math.cos(a) * l)
          .addScaledVector(U, Math.sin(a) * l)
          .normalize(),
        hit = this.war.shoot({ from: o.clone(), dir, gun: q, by: this.war.me, mouth, dark: i > 3 });
      if (hit.struck) {
        if (best !== 'down') best = hit.struck;
        head ||= hit.zone === 'head';
      }
    }
    this.hit(best, head);
    this.onShot?.(best);
    this.war.flash(mouth, d.clone(), q, this.war.me);
    g.audio.play(q.sound, { pos: mouth, rate: 0.985 + Math.random() * 0.03 });
    if (w.rounds < 6 && w.rounds > 0 && q.mag > 9) g.audio.play('gun_dry', { pos: mouth, vol: 0.12 + (6 - w.rounds) * 0.05 });
    H.fire();
    H.open = !w.rounds && !!H.ways.slide;
    if (H.ways.work) {
      if (w.rounds || q.fire === 'pump') H.work('work', q.gap * 0.96, (e) => e === 'shell' && this.shell(w));
    } else if (q.id !== 'double') this.shell(w);
    const K = q.kick,
      L = K.path,
      i = this.shots,
      [sx, sy] = L ? (L[i < L.length ? i : 6 + ((i - 6) % Math.max(1, L.length - 6))] ?? [0, 1]) : [0, 1],
      f = (1.25 - 0.25 * k) * (P.crouching ? 0.82 : 1) * firm,
      p = K.up * sy * f * (0.92 + Math.random() * 0.16),
      y = -(K.side * (sx + rand() * (L ? 0.35 : 1))) * f;
    this.jump.p += p * K.back;
    this.jump.y += y * K.back;
    this.pend.p += p * (1 - K.back);
    this.pend.y += y * (1 - K.back);
    this.bloom = Math.min(q.wide.hip * 1.2, this.bloom + q.wide.shot * firm);
    this.rollV += rand() * 0.22 * Math.sqrt(K.push);
    this.cam.shake(Math.min(0.34, 0.09 * K.push * firm), 0.12);
  }
  shell(w: Own) {
    const q = w.gun,
      P = this.P,
      at = w.held.mark('eject', V()),
      y = P.root.rotation.y;
    if (q.id === 'dshk') return;
    /* a scope would show it as big as a man: it starts beside the glass */ if (this.glass > 0.3) {
      at.x -= Math.cos(y) * 0.14;
      at.z += Math.sin(y) * 0.14;
      at.y -= 0.03;
    }
    this.war.fx.shell(
      at,
      V()
        .set(-Math.cos(y), 0.5, Math.sin(y))
        .multiplyScalar(2 + Math.random() * 0.8)
        .add(P.velocity),
      q.kind,
    );
  }
  finish = false;
  /** how often he has loaded, for whoever teaches it */ loads = 0;
  /** seconds he has aimed */ aimed = 0;
  reload(w = this.now) {
    if (!w || this.loading || this.swap || w.spare <= 0 || w.rounds >= w.gun.mag || w.held.busy) return;
    const q = w.gun,
      H = w.held;
    this.loading = 1;
    this.burst = 0;
    this.finish = false;
    this.loads++;
    if (q.load.each) return this.one(w);
    w.sure = 0;
    this.snap.begin();
    const empty = !w.rounds;
    H.work(empty ? 'empty' : 'load', empty ? q.load.empty : q.load.time, (e) => {
      if (e === 'full') {
        const n = Math.min(q.mag - w.rounds, w.spare);
        w.rounds += n;
        w.spare -= n;
      } else if (e === 'shell') {
        this.shell(w);
      } else if (e === 'end') this.loading = 0;
    });
  }
  /** Round by round, until it is full or he wants to shoot. */
  private one(w: Own) {
    this.snap.begin();
    w.held.work('each', w.gun.load.time, (e) => {
      if (e === 'full') {
        w.rounds++;
        w.spare--;
      }
      if (e !== 'end') return;
      if (w.rounds < w.gun.mag && w.spare > 0 && !this.finish) this.one(w);
      else {
        this.loading = 0;
        w.held.open = false;
      }
    });
  }
  private feed(w: Own, live: boolean) {
    if (live) this.beat(w);
    if (!w.held.busy) this.loading = 0;
  }
  /** While he loads: R once more on the click. `left`: seconds until it, where the arms of his own view do the work. */
  beat(w: Own, left = w.held.click, hurry?: (k: number) => void) {
    if (!this.snap.step(this.t, left, this.g.input.pressed('KeyR'))) return;
    w.held.hurry(SNAP.faster);
    hurry?.(SNAP.faster);
    /* round by round each one counts for itself */ w.sure = w.gun.load.each ? Math.min(w.gun.mag, (w.sure ?? 0) + 1) : Math.ceil(w.gun.mag * SNAP.share);
    this.cam.shake(0.05, 0.1);
    this.g.audio.play('own_snap');
  }
  /** × the kick of the shot that leaves now. */
  firm(w: Own) {
    if (!w.sure) return 1;
    w.sure--;
    return SNAP.kick;
  }
}
