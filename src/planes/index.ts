/** Planes at the airport of Bamyan that the player can fly: walking up, getting in, flying, landing, getting out (docs/ARCHITECTURE.md, Planes). */
import * as THREE from 'three';
import { later } from '../core/later';
import type { Game, System } from '../core/types';
import type { Pair } from '../core/read';
import { RAPIER, SOLID } from '../core/physics';
import type { Hero } from '../actors/player';
import type { Rig } from '../actors/rig';
import type { Hud } from '../ui';
import { button } from '../ui/keys';
import { headless } from '../vehicles/cabin';
import { roams } from '../world/amir/trip';
import { here } from '../city';
import { Flight, SMALL, TWIN, type Kind, type Want } from './flight';
import { Body } from './body';
import { Air, AXIS } from './air';
import { Dials } from './dials';
import { Engine } from './sound';
const ss = THREE.MathUtils.smoothstep,
  clamp = THREE.MathUtils.clamp,
  wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  UP = V(0, 1, 0);
const _a = V(),
  _b = V(),
  _c = V(),
  _q = new THREE.Quaternion(),
  _q2 = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _m = new THREE.Matrix4(),
  _w = V(),
  _s = V(),
  _h = V();
/** Where people sit, stand and hold on, in the space of the plane. */
interface Seat {
  hips: THREE.Vector3;
  eye: THREE.Vector3;
  stand: THREE.Vector3;
  pedal: THREE.Vector3;
  grip: THREE.Vector3;
  sill: THREE.Vector3;
  /** a high door: where his hips pass on the way up, at which share of it, and where each foot stands before the sill */ way?: [number, THREE.Vector3][];
  rungs?: [number, number, THREE.Vector3][][];
  /** what his left and right hand hold meanwhile */ hold?: THREE.Vector3[];
}
interface Type {
  file: string;
  kind: Kind;
  /** seconds to get in */ time: number;
  /** km/h to lift the nose */ lift: number;
  seat: Seat;
  blade: number;
  back: number;
  solid: [number, number, number, number, number, number][];
  skin: [THREE.Vector3, InstanceType<typeof RAPIER.Cuboid>][];
}
class Plane {
  f: Flight;
  at: THREE.Vector3;
  box: { at: THREE.Vector3; shape: InstanceType<typeof RAPIER.Cuboid> }[];
  constructor(
    readonly t: Type,
    readonly body: Body,
    readonly home: [number, number, number, number],
  ) {
    this.f = new Flight(t.kind);
    this.at = V(...(home.slice(0, 3) as [number, number, number]));
    this.box = t.skin.map(([at, shape]) => ({ at, shape }));
    this.park();
  }
  park() {
    const [x, y, z, yaw] = this.home;
    this.f.put(x, y, z, yaw);
    this.rest();
  }
  /** Stands still on its wheels, solid for everybody. */
  rest() {
    this.body.show(this.f, 0, false);
    this.body.solid(true);
  }
  get away() {
    return Math.hypot(this.f.p.x - this.home[0], this.f.p.z - this.home[2]) > 1;
  }
  /** A point of the plane in the world. */
  to(p: THREE.Vector3, out: THREE.Vector3) {
    return out.copy(p).applyQuaternion(this.f.q).add(this.f.p);
  }
}
class Pilot {
  planes: Plane[] = [];
  /** the one he sits in */ cur: Plane | null = null;
  private near: Plane | null = null;
  state: 'none' | 'in' | 'fly' | 'out' | 'crash' = 'none';
  private u = 0;
  private t = 0;
  private air: Air;
  private dials: Dials | null = null;
  private sound: Engine;
  readonly want: Want = { bank: 0, climb: 0, throttle: 0, brake: 0, aim: null };
  private from = V();
  private fromQ = new THREE.Quaternion();
  private feet: THREE.Vector3[] | null = null;
  private sits = false;
  private seat = { p: V(), yaw: 0, off: () => this.leave(true) };
  /** 0 behind, 1 far behind, 2 from the pilot's seat */ view = 0;
  private yaw = 0;
  private pitch = 0;
  private aim = { yaw: 0, pitch: 0 };
  private mouse = false;
  private look = { yaw: 0, pitch: 0, t: 9 };
  private dist = 10;
  private roll = 0;
  private shake = 0;
  private glide = 0;
  private eye = V();
  private fov = 60;
  private bald = false;
  private scale = 1;
  private home = false;
  private flown = 0;
  private aloft = 0;
  private told = '';
  private wait: { f: () => boolean; max: number; r: () => void } | null = null;
  constructor(private g: Game) {
    this.air = new Air(g);
    this.sound = new Engine(g);
  }
  private get hero() {
    return this.g.player as unknown as Hero;
  }
  add(p: Plane) {
    this.planes.push(p);
    const id = 'plane-' + this.planes.length;
    this.g.interact.add({
      id,
      r: 3.4,
      priority: 2,
      label: ['Get in', 'بالا شو'],
      pos: () => p.to(p.t.seat.stand, _c),
      enabled: () => this.state === 'none' && !this.g.missions.active && roams(this.g) && this.g.player.state === 'foot' && !this.g.player.vehicle,
      run: () => void this.board(p),
    });
  }
  private until(f: () => boolean, max: number) {
    return new Promise<void>((r) => {
      this.wait = { f, max, r };
    });
  }
  // getting in and out
  private async board(p: Plane) {
    const g = this.g,
      P = this.hero,
      f = p.f;
    this.cur = p;
    this.state = 'in';
    this.u = 0;
    this.sits = false;
    this.feet = null;
    const s = p.to(p.t.seat.stand, V()),
      face = f.yaw - Math.PI / 2,
      guide = (P.guide = { x: s.x, z: s.z, yaw: face, hand: null, side: 0 }),
      near = () => Math.hypot(P.position.x - s.x, P.position.z - s.z);
    this.t = 0;
    this.u = -1;
    await this.until(() => near() < 0.1 || P.guide !== guide, 6);
    if (P.guide === guide) P.guide = null;
    if (this.cur !== p) return;
    if (near() > 1.6 || g.missions.active || P.state !== 'foot') {
      this.cur = null;
      this.state = 'none';
      return;
    }
    P.setControl(false);
    this.u = 0;
    this.from.copy(P.position);
    this.fromQ.setFromAxisAngle(UP, P.yaw);
    p.body.solid(false);
    p.body.doorTo = 1;
    g.audio.play('door_open', { pos: P.position });
    P.pose = (r, dt) => this.pose(r, dt);
    this.carry();
    P.aboard = this.seat;
    await this.until(() => this.u >= 1, 7);
    if (this.cur !== p) return;
    const C = P.camera;
    C.mode = 'free';
    this.eye.copy(g.camera.position);
    this.yaw = C.yaw;
    this.pitch = C.pitch;
    this.glide = 1;
    this.look.t = 9;
    this.fov = g.camera.fov;
    this.mouse = false;
    this.aim.yaw = f.yaw;
    this.aim.pitch = 0;
    this.want.aim = null;
    this.want.throttle = this.want.brake = 0;
    this.state = 'fly';
    this.flown = this.aloft = 0;
    this.home = false;
    this.told = '';
    f.hit = f.scrape = 0;
    this.dials ??= new Dials((g.ui as unknown as { hudEl: HTMLElement }).hudEl, () => g.settings.dari);
    this.dials.show(true);
    this.sound.start(p);
  }
  private async alight() {
    const p = this.cur!,
      g = this.g,
      f = p.f,
      s = p.to(p.t.seat.stand, V());
    if (g.world.end && g.world.end.room(s.x, s.z) <= 5)
      return void g.ui.toast(
        ["You can't get out here", 'از اینجا راه پیش نیست'],
        ['There is no way out on foot. Take off again.', 'از اینجا پیاده رفته نمی‌شود. دوباره پرواز کن.'],
      );
    this.state = 'out';
    this.u = 1;
    this.sits = true;
    this.feet = null;
    this.sound.stop();
    this.want.throttle = 0;
    g.ui.prompt(null);
    this.screen(false);
    p.body.doorTo = 1;
    g.audio.play('door_open', { pos: f.p });
    const y = this.air.ground(s.x, s.z, s.y + 0.5);
    this.from.set(s.x, y, s.z);
    this.fromQ.setFromAxisAngle(UP, f.yaw + Math.PI / 2);
    await this.until(() => this.u <= 0, 7);
    if (this.cur !== p) return;
    const yaw = f.yaw + Math.PI / 2;
    this.leave(false);
    this.hero.place(this.from.x, this.from.y, this.from.z, yaw);
  }
  /** Back to the ordinary view and screen. */
  private screen(on: boolean) {
    const C = this.hero.camera;
    if (!on) {
      this.dials?.show(false);
      (this.g.ui as unknown as Hud).panel(null);
      this.told = '';
      if (this.bald && this.hero.rig) headless(this.hero.rig, (this.bald = false));
      C.mode = 'follow';
      C.reset(this.cur?.f.yaw);
      this.g.input.use = '';
    }
  }
  /** Ends it at once, wherever he is. gone: something else moved him away. */
  private leave(gone: boolean) {
    const p = this.cur,
      P = this.hero,
      g = this.g;
    if (!p) return;
    if (this.state === 'fly' || this.state === 'crash') this.screen(false);
    this.cur = null;
    this.state = 'none';
    this.sound.stop();
    P.aboard = null;
    P.pose = null;
    const r = P.rig;
    if (r) {
      r.footW[0] = r.footW[1] = r.palms[0].w = r.palms[1].w = r.bend = r.elbows = 0;
    }
    if (!g.missions.active && P.state !== 'dead') {
      void P.play(null);
      P.setControl(true);
    }
    g.ui.prompt(null);
    p.body.doorTo = 0;
    if (gone) {
      p.body.door = 0;
      p.park();
    } else p.rest();
    const w = this.wait;
    this.wait = null;
    w?.r();
  }
  /** what ended the last flight, for the tests */ why = '';
  private async crash(why: string) {
    this.why = why;
    const g = this.g,
      p = this.cur!,
      P = this.hero;
    this.state = 'crash';
    this.shake = 1.4;
    g.audio.play('crash_heavy', { pos: p.f.p });
    g.ui.prompt(null);
    this.sound.stop(0.1);
    await g.ui.fade(1, 0.35);
    if (this.cur !== p) return void g.ui.fade(0, 0.4);
    this.leave(true);
    const s = p.to(_a.copy(p.t.seat.stand).setX(p.t.seat.stand.x + 2.3), V());
    g.player.teleport(s.x, s.z, p.f.yaw - Math.PI / 2);
    g.ui.toast(
      ['The flight is over', 'پرواز همینجا خلاص شد'],
      ['Nobody was hurt. The plane is back at the airport.', 'هیچ کس افگار نشد. طیاره باز در میدان هوایی ایستاد است.'],
    );
    await g.ui.fade(0, 0.7);
  }
  /** His feet go where the seat goes. */
  private carry() {
    const f = this.cur!.f;
    this.seat.p.copy(this.state === 'fly' || this.state === 'crash' ? this.cur!.to(_a.copy(this.cur!.t.seat.hips).setY(0.5), _b) : this.from);
    this.seat.yaw = this.state === 'fly' ? f.yaw : this.g.player.yaw;
  }
  // flying
  private pilot(dt: number) {
    const g = this.g,
      i = g.input,
      w = this.want,
      p = this.cur!,
      f = p.f,
      on = g.ui.blocking !== true,
      pad = i.usingPad,
      k = (c: string) => (on && i.down(c) ? 1 : 0),
      inv = g.settings.invertY ? -1 : 1;
    i.use = 'hands';
    const more = pad ? +i.button(7) : k('KeyW'),
      less = pad ? +i.button(6) : k('KeyS');
    w.throttle = clamp(w.throttle + (on ? more - less : 0) * dt * 0.75, 0, 1);
    w.brake = less && w.throttle <= 0 && on ? 1 : 0;
    const bank = !on ? 0 : pad ? i.move.x : k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'),
      climb = !on ? 0 : pad ? -i.move.y : clamp((k('ArrowUp') - k('ArrowDown')) * inv + k('Space') - k('KeyC'), -1, 1);
    w.bank += clamp(bank * 0.9 - w.bank, -dt * 4, dt * 4);
    w.climb += clamp(climb - w.climb, -dt * 4, dt * 4);
    const m = i.mouse,
      s = 0.0021 * (g.settings.sens || 1);
    if (on && (m.dx || m.dy)) {
      if (pad || m.right || (f.rolling && f.air < 14)) {
        this.look.yaw = clamp(this.look.yaw - m.dx * s, -2.9, 2.9);
        this.look.pitch = clamp(this.look.pitch - m.dy * s * (pad ? inv : 1), -1, 0.8);
        this.look.t = 0;
      } else {
        if (!this.mouse) {
          this.mouse = true;
          this.aim.yaw = this.heading(f);
          this.aim.pitch = f.path;
        }
        this.aim.yaw = f.yaw + clamp(wrap(this.aim.yaw - m.dx * s - f.yaw), -1.9, 1.9);
        this.aim.pitch = clamp(this.aim.pitch - m.dy * s * inv, -0.65, 0.5);
      }
    }
    if (Math.abs(bank) > 0.05 || Math.abs(climb) > 0.05 || pad) this.mouse = false;
    if (f.rolling && f.air < 14) this.mouse = false;
    w.aim = this.mouse ? this.aim : null;
    if (!m.right && !(m.dx || m.dy)) this.look.t += dt;
    if (this.look.t > (pad ? 0.9 : 0.5)) {
      const e = Math.exp(-3.5 * dt);
      this.look.yaw *= e;
      this.look.pitch *= e;
    }
    if (on && i.pressed('KeyV')) {
      this.view = (this.view + 1) % 3;
      this.glide = 0;
    }
    // past the last ground of the map the plane turns round by itself
    const out = this.air.beyond(f.p.x, f.p.z),
      far = out > 1100;
    if (far && !this.home) {
      this.home = true;
      g.ui.toast(['The map ends here', 'نقشه همینجا خلاص می‌شود'], ['The plane is turning back to the valley.', 'طیاره پس طرف دره دور می‌خورد.']);
    } else if (this.home && out < 450) {
      this.home = false;
      this.mouse = false;
    }
    if (this.home) {
      const b = this.back(f);
      w.aim = { yaw: b, pitch: clamp((240 - f.high) * 0.002, -0.05, 0.3) };
      w.throttle = Math.max(0.8, w.throttle);
      this.aim.yaw = f.yaw;
    }
    this.people(dt);
  }
  private heading(f: Flight) {
    return f.v.lengthSq() > 25 ? Math.atan2(f.v.x, f.v.z) : f.yaw;
  }
  private back(f: Flight) {
    const m = here.map;
    return here.core ? Math.atan2(-60 - f.p.x, 1100 - f.p.z) : Math.atan2((m.x0 + m.x1) / 2 - f.p.x, (m.z0 + m.z1) / 2 - f.p.z);
  }
  private pt = 0;
  /** People get out of the way of a plane on the ground, and it stops for those who can't. */
  private people(dt: number) {
    const f = this.cur!.f;
    if (f.high > 4) return;
    const z = _a.set(0, 0, 1).applyQuaternion(f.q),
      slow = f.v.length();
    this.pt -= dt;
    for (const n of this.g.npcs.list) {
      const dx = n.position.x - f.p.x,
        dz = n.position.z - f.p.z,
        a = dx * z.x + dz * z.z,
        b = Math.abs(dx * z.z - dz * z.x);
      if (a < -6 || a > 30 + slow * 1.5 || b > 11) continue;
      if (this.pt <= 0 && slow > 1 && !n.down) n.flee(f.p);
      if (a > 0 && a < this.cur!.t.seat.eye.z + 3.8 + slow * 0.9 && b < 2 && slow < 15) {
        this.want.brake = 1;
        f.throttle = 0;
        f.v.multiplyScalar(Math.exp(-4 * dt));
      }
    }
    if (this.pt <= 0) this.pt = 0.4;
  }
  private help() {
    const g = this.g,
      f = this.cur!.f,
      pad = g.input.usingPad,
      up = f.high > 3,
      want = f.rolling
        ? f.air < 1 && this.aloft > 0
          ? 'stop'
          : this.want.throttle > 0.5
            ? 'run'
            : 'start'
        : this.aloft < 45
          ? 'fly'
          : f.high < 60 && this.want.throttle < 0.45
            ? 'land'
            : 'none',
      k = want + pad;
    if (k === this.told) return;
    this.told = k;
    if (want === 'none') return (g.ui as unknown as Hud).panel(null);
    const b = (n: string) => button(n),
      keys: [string, Pair][] = pad
        ? [
            [`${b('RT')} ${b('LT')}`, up ? ['Power', 'قوت ماشین'] : ['Power, brake', 'قوت ماشین، برک']],
            ['Stick', up ? ['Turn, nose up and down', 'دور بخور، نول بالا و پایین'] : ['Steer', 'دور بده']],
          ]
        : [
            ['W S', up ? ['Power', 'قوت ماشین'] : ['Power, brake', 'قوت ماشین، برک']],
            ['A D', up ? ['Turn', 'دور بخور'] : ['Steer', 'رخ بگردان']],
          ];
    const nose: [string, Pair] = pad
      ? ['Stick', ['Pull to lift the nose', 'کش کن که نولش بالا شود']]
      : ['Space C', ['Nose up, nose down', 'نول بالا، نول پایین']];
    if (want === 'run') keys.push(nose);
    if (want === 'fly' && !pad) keys.push(nose, ['Mouse', ['Fly to where you look', 'طرفی که می‌بینی پرواز کن']]);
    if (want === 'land')
      keys.push(
        pad
          ? ['Stick', ['Nose up before you touch down', 'پیش از نشستن نولش را بالا بگیر']]
          : ['Space', ['Nose up before you touch down', 'پیش از نشستن نولش را بالا بگیر']],
      );
    keys.push([pad ? b('R3') : 'V', ['View', 'دید']]);
    if (want === 'start' || want === 'stop') keys.push([pad ? b('Y') : 'E', ['Get out', 'پایین شو']]);
    (g.ui as unknown as Hud).panel({
      title: ['Plane', 'طیاره'],
      keys,
      note:
        want === 'run'
          ? [`Lift the nose at ${this.cur!.t.lift} km/h.`, `در ${this.cur!.t.lift} کیلومتر در ساعت نولش را بالا کن.`]
          : want === 'land'
            ? ['Low power, wings level, gently down to the runway.', 'قوت کم، بال‌ها برابر، آهسته طرف جای نشستن طیاره پایین شو.']
            : undefined,
    });
  }
  update(dt: number) {
    if (this.state === 'none' && this.g.ui.blocking !== true && this.g.input.pressed('KeyF')) {
      const n = this.g.interact.current?.id ?? '';
      if (n.startsWith('plane-')) void this.board(this.planes[+n.slice(6) - 1]);
    } /* the button that gets him into a car */
    const g = this.g,
      p = this.cur,
      w = this.wait;
    if (w && ((w.max -= dt) <= 0 || w.f())) {
      this.wait = null;
      w.r();
    }
    if (dt <= 0) return;
    const P = g.player;
    if (p && (g.missions.active || P.state === 'dead' || !roams(g))) {
      this.leave(true);
      return;
    }
    if (p && this.state === 'fly') {
      const f = p.f;
      this.flown += dt;
      this.pilot(dt);
      this.air.blow(f, g.time);
      if (this.flown < 1.6) this.want.throttle = 0;
      const was = f.rolling,
        y = f.v.y;
      f.step(dt, this.want, this.air);
      if (!f.rolling && f.high > 2) this.aloft += dt;
      else if (f.rolling && f.air < 2 && this.aloft > 0) this.aloft = Math.min(this.aloft, 1);
      if (f.hit > 0) {
        const h = f.hit;
        f.hit = 0;
        if (h > 6.2) return void this.crash(`hit the ground at ${h.toFixed(1)} m/s`);
        if (!was || h > 1) {
          if (h > 0.4) {
            g.audio.play('plane_touch', { pos: f.p, vol: clamp(0.4 + h * 0.2, 0, 1) });
            this.shake = Math.max(this.shake, clamp(h * 0.12, 0, 0.6));
          }
        }
      }
      if (f.scrape > 0) {
        const s = f.scrape;
        f.scrape = 0;
        if (s > 8 || Math.abs(f.bank) > 1.2) return void this.crash(`scraped ${s.toFixed(1)}`);
        this.shake = Math.max(this.shake, 0.3);
      }
      if (Math.abs(y) > 0 && this.air.struck(f, p.box)) {
        if (f.v.length() > 5) return void this.crash(`struck something at ${f.v.length().toFixed(0)} m/s`);
        f.v.multiplyScalar(-0.3);
        f.throttle = this.want.throttle = 0;
      }
      if (f.stalled > 0.2) this.shake = Math.max(this.shake, 0.25);
      const still = f.rolling && f.v.length() < 1.2 && this.want.throttle < 0.1,
        on = g.ui.blocking !== true;
      g.ui.prompt(still && this.flown > 2 ? ['Get out', 'پایین شو'] : null);
      if (on && still && this.flown > 1 && (g.input.pressed('KeyE') || g.input.pressed('KeyF'))) void this.alight();
      if (this.state === 'fly') this.help();
      this.carry();
      P.velocity.copy(f.v);
    } else if (p && (this.state === 'in' || this.state === 'out')) this.climb(dt);
    if (this.state === 'in' || this.state === 'out') this.carry();
    for (const o of this.planes) if (o === p || o.body.door > 0 || o.body.rps > 0) o.body.show(o.f, dt, o === p && this.state === 'fly');
    this.sound.update(dt, p, this.view === 2 && this.state === 'fly');
    for (const o of this.planes) o.body.root.visible = o === p || g.camera.position.distanceToSquared(o.f.p) < (o.t.back * 65) ** 2;
    // a plane left somewhere in the fields is back at its place when nobody sees it
    for (const o of this.planes)
      if (
        o !== p &&
        o.away &&
        Math.hypot(P.position.x - o.f.p.x, P.position.z - o.f.p.z) > 500 &&
        Math.hypot(P.position.x - o.home[0], P.position.z - o.home[2]) > 400
      )
        o.park();
  }
  /** One hand and one foot after the other: u from 0 on the ground to 1 on the seat. */
  private climb(dt: number) {
    const b = this.cur!.body,
      P = this.hero;
    if (this.u < 0) return;
    const way = this.state === 'in' ? 1 : -1;
    if (b.door < 0.75 && this.doorway()) return;
    this.u = clamp(this.u + (way * dt) / this.cur!.t.time, 0, 1);
    const mid = this.cur!.t.seat.way ? 0.66 : 0.42;
    if (way > 0 && !this.sits && this.u > mid) {
      this.sits = true;
      void P.play('drive', { loop: true });
    }
    if (way < 0 && this.sits && this.u < mid + 0.13) {
      this.sits = false;
      void P.play(null);
    }
    if (way > 0 && this.u > (mid > 0.5 ? 0.9 : 0.72) && b.doorTo) {
      b.doorTo = 0;
      this.g.audio.play('door_close', { pos: this.cur!.f.p });
    }
  }
  private doorway() {
    return this.state === 'in' ? this.u < 0.5 : this.u > 0.72;
  }
  /** Puts him on his seat, or on the way to it; called just before his pose is built. */
  private pose(r: Rig, dt: number) {
    const p = this.cur;
    if (!p) return;
    const f = p.f,
      S = p.t.seat,
      R = this.g.player.root,
      u = this.state === 'in' ? Math.max(0, this.u) : this.state === 'out' ? this.u : 1,
      k = ss(u, 0.16, 0.66),
      hip = r.local('Pelvis', _a),
      hy = hip.y > 0.05 ? hip.y : 0.5;
    _m.compose(f.p, f.q, _c.set(1, 1, 1));
    _b.copy(S.hips)
      .applyMatrix4(_m)
      .sub(_c.set(hip.x, hy, hip.z).applyQuaternion(f.q));
    if (S.way && u < 1) {
      this.up(u, S, R.position.set(hip.x, hy, hip.z).applyQuaternion(this.fromQ).add(this.from), _c);
      R.quaternion.copy(this.fromQ).slerp(f.q, ss(u, 0.5, 0.8));
      R.position.copy(_c).sub(_b.set(hip.x, hy, hip.z).applyQuaternion(R.quaternion));
    } else if (k >= 1) {
      R.position.copy(_b);
      R.quaternion.copy(f.q);
    } else {
      /* up on the leg of the wheel, then sideways through the door */ const lift = Math.sin(Math.PI * k) * 0.1;
      R.position.lerpVectors(this.from, _b, k);
      R.position.y += lift;
      R.quaternion.copy(this.fromQ).slerp(f.q, ss(u, 0.24, 0.62));
    }
    R.updateMatrixWorld();
    r.heading = null;
    r.ikOn = 0;
    r.loose = true;
    if (!this.feet)
      this.feet = [0, 1].map((i) =>
        this.state === 'in'
          ? r.bone(i ? 'R_Foot' : 'L_Foot', V())
          : V(this.from.x, this.from.y + 0.1, this.from.z).addScaledVector(_c.set(i ? -0.1 : 0.1, 0, 0).applyQuaternion(this.fromQ), 1),
      );
    const ped = f.rolling ? -f.steer * 0.1 : f.stick.x * 0.05;
    for (let i = 0; i < 2; i++) {
      const T = r.footT[i];
      _a.copy(S.pedal);
      _a.x += i ? -0.1 : 0.1;
      _a.z += i ? -ped : ped;
      _a.applyMatrix4(_m);
      if (u < 1 && S.rungs) {
        T.copy(this.feet[i]);
        for (const [a, b, at] of [...S.rungs[i], [i ? 0.8 : 0.87, i ? 0.91 : 0.98, S.pedal] as [number, number, THREE.Vector3]]) {
          const s = ss(u, a, b);
          if (at === S.pedal) _b.copy(_a);
          else _b.copy(at).applyMatrix4(_m);
          T.lerp(_b, s);
          T.y += Math.sin(Math.PI * s) * 0.12;
        }
      } else if (u < 1) {
        const first = i === 1,
          a = first ? ss(u, 0.06, 0.34) : ss(u, 0.36, 0.62),
          b = first ? ss(u, 0.5, 0.78) : ss(u, 0.66, 0.92);
        _b.copy(S.sill).applyMatrix4(_m);
        T.copy(this.feet[i]).lerp(_b, a);
        T.y += Math.sin(Math.PI * a) * 0.18;
        T.lerp(_a, b);
      } else T.copy(_a);
      R.worldToLocal(T);
      r.footW[i] = u < 1 ? ss(u, 0, 0.05) : 1;
    }
    const y = p.body.yoke,
      h = ss(u, 0.84, 1);
    _q.copy(R.quaternion).invert();
    for (let i = 0; i < 2; i++) {
      const o = r.palms[i],
        x = i ? -1 : 1;
      o.w = h;
      r.handW[i] = 0;
      if (S.hold && h <= 0) {
        const w = ss(u, 0.05, 0.16) * (1 - ss(u, 0.56, 0.68));
        o.w = w;
        if (w <= 0) continue;
        _q2.copy(_q).multiply(f.q);
        R.worldToLocal(o.p.copy(S.hold[i]).applyMatrix4(_m));
        o.f.set(-0.5, 0.85, 0).normalize().applyQuaternion(_q2);
        o.n.set(0, 0, i ? 1 : -1).applyQuaternion(_q2);
        o.dir = 1;
        o.grip = 0.8;
      }
      if (h <= 0) continue;
      y.updateMatrixWorld();
      o.p.copy(S.grip);
      o.p.x *= x;
      y.localToWorld(o.p);
      R.worldToLocal(o.p);
      _q2.copy(_q).multiply(y.getWorldQuaternion(new THREE.Quaternion()));
      o.f
        .set(-x * 0.2, 0.25, 0.95)
        .normalize()
        .applyQuaternion(_q2);
      o.n
        .set(-x * 0.95, 0, -0.2)
        .normalize()
        .applyQuaternion(_q2);
      o.dir = 1;
      o.grip = 1;
    }
    r.elbows = 0.35 * h;
    r.bend =
      0.04 * h +
      (u >= 1
        ? 0
        : S.way
          ? 0.15 * ss(u, 0.05, 0.2) * (1 - ss(u, 0.75, 0.95)) + 0.75 * ss(u, 0.38, 0.54) * (1 - ss(u, 0.74, 0.92))
          : 0.5 * Math.sin(Math.PI * clamp((u - 0.1) / 0.6, 0, 1)));
    r.roll *= 1 - Math.min(1, dt * 8);
    r.pitch *= 1 - Math.min(1, dt * 8);
    r.speed = 0;
    r.crouch = 0;
  }
  private hips(u: number, S: Seat, start: THREE.Vector3, out: THREE.Vector3) {
    const W = S.way!,
      n = W.length;
    let i = 0;
    while (i < n && W[i][0] < u) i++;
    const a = i ? W[i - 1][0] : 0.06,
      b = i < n ? W[i][0] : 0.86,
      P = (j: number) => (j < 0 ? _w.copy(start) : _w.copy(j < n ? W[j][1] : S.hips).applyMatrix4(_m));
    out.copy(P(i - 1));
    return out.lerp(P(i), clamp((u - a) / (b - a), 0, 1));
  }
  /** His hips on the way up a ladder, without corners. */
  private up(u: number, S: Seat, start: THREE.Vector3, out: THREE.Vector3) {
    const s = _s.copy(start);
    out.set(0, 0, 0);
    for (const d of [-0.05, -0.025, 0, 0.025, 0.05]) out.addScaledVector(this.hips(u + d, S, s, _h), 0.2);
    return out;
  }
  late(dt: number) {
    const p = this.cur,
      g = this.g;
    if (!p || (this.state !== 'fly' && this.state !== 'crash')) return;
    const f = p.f,
      cam = g.camera,
      C = this.hero.camera,
      in2 = this.view === 2,
      e = (k: number) => 1 - Math.exp(-k * dt),
      V2 = f.v.length();
    this.shake *= Math.exp(-2.6 * dt);
    const r = this.hero.rig;
    if (r && in2 !== this.bald) headless(r, (this.bald = in2));
    const yaw = this.mouse ? this.aim.yaw : this.heading(f),
      pit = this.mouse ? this.aim.pitch - 0.06 : f.path * 0.75 - 0.13,
      fast = this.mouse ? 18 : 2.6;
    this.yaw += wrap(yaw - this.yaw) * e(fast);
    this.pitch += (pit - this.pitch) * e(fast * 0.9);
    this.roll += ((this.mouse ? 0.12 : 0.3) * f.bank - this.roll) * e(3);
    let to = 62 + ss(V2, 25, 70) * 14;
    if (in2) {
      p.to(p.t.seat.eye, cam.position);
      const h = this.mouse ? clamp(wrap(this.aim.yaw - f.yaw), -0.7, 0.7) : clamp(-f.bank * 0.22, -0.3, 0.3);
      _e.set(0, Math.PI + this.look.yaw + h, 0, 'YXZ');
      _e.x = this.look.pitch - 0.15;
      cam.quaternion.copy(f.q).multiply(_q.setFromEuler(_e));
      to = 72;
      C.yaw = f.yaw + this.look.yaw;
      C.pitch = this.look.pitch;
    } else {
      const far = p.t.back * (this.view ? 1.75 : 1),
        y = this.yaw + this.look.yaw,
        x = clamp(this.pitch + this.look.pitch, -1.35, 1.1);
      this.dist += (far * (0.92 + V2 * 0.0022) - this.dist) * e(2.5);
      _a.set(Math.sin(y) * Math.cos(x), Math.sin(x), Math.cos(y) * Math.cos(x));
      _b.copy(f.p);
      _b.y += p.t.kind.cg + 0.5;
      const up = this.dist * 0.13;
      _c.copy(_b).addScaledVector(_a, -this.dist);
      _c.y += up;
      if (f.high < 25) {
        _c.y = Math.max(_c.y, g.world.heightAt(_c.x, _c.z) + 1.1);
        const d = _a.copy(_c).sub(_b),
          L = d.length();
        d.multiplyScalar(1 / L);
        const h = g.physics.raycast(_b, d, L, SOLID);
        if (h && h.dist > 3) _c.copy(_b).addScaledVector(d, h.dist - 0.4);
      }
      if (this.glide > 0) {
        this.glide = Math.max(0, this.glide - dt / 1.1);
        _c.lerp(this.eye, ss(this.glide, 0, 1));
      }
      cam.position.copy(_c);
      _b.y += up * 0.45;
      _a.set(Math.sin(y) * Math.cos(x), Math.sin(x), Math.cos(y) * Math.cos(x));
      if (this.glide > 0) _a.multiplyScalar(this.dist);
      else _a.multiplyScalar(60);
      _b.add(_a);
      cam.up.set(0, 1, 0);
      cam.lookAt(_b);
      cam.rotateZ(-this.roll);
      C.yaw = y;
      C.pitch = x;
    }
    if (this.shake > 0.01) {
      const s = this.shake * this.shake * 0.03,
        t = g.time * 31;
      cam.rotateX(Math.sin(t * 1.3) * s);
      cam.rotateY(Math.sin(t * 1.7 + 1) * s);
      cam.rotateZ(Math.sin(t + 2) * s);
    }
    this.fov += (to + (g.settings.fov ?? 0) - this.fov) * e(3);
    if (Math.abs(cam.fov - this.fov) > 0.02) {
      cam.fov = this.fov;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
    let nose: { x: number; y: number } | null = null;
    if (this.mouse) {
      _a.set(0, 0, 200).applyQuaternion(f.q).add(f.p).project(cam);
      if (_a.z < 1) nose = { x: _a.x / 2 + 0.5, y: 0.5 - _a.y / 2 };
    }
    if (this.state === 'fly')
      this.dials?.set(
        f,
        f.warn > 0.35 || f.stalled > 0.1 ? ['Too slow, nose down', 'بسیار آهسته است، نول پایین'] : this.home ? ['Turning back', 'پس دور می‌خورد'] : null,
        this.mouse && !in2,
        nose,
      );
  }
}
export function create(g: Game): System {
  const pilot = new Pilot(g);
  let ready = false;
  (window as unknown as { __planes?: unknown }).__planes = { pilot, AXIS };
  return {
    name: 'planes',
    init() {
      const C = (x: number, y: number, z: number, a: number, b: number, c: number): Type['skin'][number] => [V(x, y, z), new RAPIER.Cuboid(a, b, c)];
      const small: Type = {
        file: 'small',
        kind: SMALL,
        time: 2.1,
        lift: 110,
        blade: 1.2,
        back: 12.5,
        seat: {
          hips: V(0.28, 0.93, 0.14),
          eye: V(0.28, 1.66, 0.24),
          stand: V(1.75, 0, -0.72),
          pedal: V(0.28, 0.76, 1.0),
          grip: V(0.13, 0, -0.36),
          sill: V(0.5, 0.72, 0.1),
        },
        solid: [
          [0, 1.3, 0.4, 0.6, 0.72, 1.9],
          [0, 1.3, -3.6, 0.28, 0.4, 2.2],
          [0, 2, -5, 0.08, 0.7, 0.6],
          [0, 1.2, -4.8, 1.85, 0.06, 0.45],
          [1.3, 0.25, -0.2, 0.12, 0.25, 0.22],
          [-1.3, 0.25, -0.2, 0.12, 0.25, 0.22],
          [0, 0.3, 1.53, 0.12, 0.3, 0.24],
          [3.6, 2, -0.2, 2.1, 0.1, 0.75],
          [-3.6, 2, -0.2, 2.1, 0.1, 0.75],
        ],
        skin: [C(0, 1.3, 0.3, 0.55, 0.55, 2.2), C(0, 1.4, -3.5, 0.2, 0.3, 1.9), C(0, 2, -0.2, 5.4, 0.1, 0.6)],
      };
      const twin: Type = {
        file: 'twin',
        kind: TWIN,
        time: 3.6,
        lift: 155,
        blade: 1.37,
        back: 20,
        seat: {
          hips: V(0.42, 1.47, 3.38),
          eye: V(0.42, 2.2, 3.5),
          stand: V(1.3, 0, 3.87),
          pedal: V(0.42, 1.12, 4.2),
          grip: V(0.13, 0, -0.36),
          sill: V(0.7, 1.45, 3.87),
          way: [
            [0.3, V(1.2, 1.4, 3.87)],
            [0.46, V(1.12, 1.74, 3.87)],
            [0.58, V(0.95, 1.7, 3.86)],
            [0.7, V(0.6, 1.62, 3.7)],
          ],
          rungs: [
            [
              [0.18, 0.31, V(0.92, 0.84, 3.95)],
              [0.42, 0.52, V(0.82, 1.08, 3.95)],
              [0.68, 0.8, V(0.66, 1.5, 3.9)],
            ],
            [
              [0.06, 0.18, V(0.92, 0.57, 3.79)],
              [0.3, 0.42, V(0.82, 1.08, 3.79)],
              [0.54, 0.67, V(0.6, 1.5, 3.85)],
            ],
          ],
          hold: [V(0.8, 1.7, 4.12), V(0.8, 1.85, 3.6)],
        },
        solid: [
          [0, 1.6, 2, 0.78, 0.8, 5],
          [0, 1.9, -5.5, 0.5, 0.6, 3.4],
          [0, 3.6, -8, 0.1, 1.2, 1.1],
          [0, 2.1, -8.6, 3.2, 0.06, 0.6],
          [1.65, 0.6, -0.6, 0.2, 0.6, 0.36],
          [-1.65, 0.6, -0.6, 0.2, 0.6, 0.36],
          [0, 0.4, 5.6, 0.22, 0.4, 0.26],
          [0, 2.7, 0, 8.4, 0.12, 1.1],
        ],
        skin: [C(0, 1.6, 1.5, 0.7, 0.65, 5), C(0, 2.1, -5.5, 0.4, 0.5, 3), C(0, 2.7, 0, 8.2, 0.12, 0.9), C(0, 3.5, -8, 0.08, 1.1, 0.9)],
      };
      /* ?qa&city=kabul&try=fly: a trial on the field of Chaman-e Hozori, not in play */ const stands = here.core
        ? [
            [small, -99, 1117, 0.337],
            [twin, -133, 1129, 0.337],
          ]
        : [[small, 5900, 970, -Math.PI / 2]];
      for (const [t, x, z, yaw] of stands as [Type, number, number, number][]) {
        void later(async () => {
          const m = await g.assets.model(`planes/${t.file}.glb`);
          if (!m) return;
          g.engine.gate.early(m.scene);
          const b = new Body(g, m.scene.clone(), t.solid, t.blade);
          pilot.add(new Plane(t, b, [x, g.world.heightAt(x, z) + 0.05, z, yaw]));
          g.scene.add(b.root);
          g.engine.adopt(b.root);
        });
      }
      ready = true;
    },
    update(dt) {
      if (ready) pilot.update(dt);
    },
    late(dt) {
      if (ready && dt > 0) pilot.late(dt);
    },
  };
}
