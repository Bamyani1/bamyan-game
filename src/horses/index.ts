/** Horses that Jan rides: getting on and off, reins, paces, jumps, the call, and the view from behind (docs/ARCHITECTURE.md, Horses). */
import * as THREE from 'three';
import { later } from '../core/later';
import type { Game, System } from '../core/types';
import type { Pair } from '../core/read';
import type { Hero } from '../actors/player';
import type { Hud } from '../ui';
import { button } from '../ui/keys';
import { combat } from '../combat';
import { roams } from '../world/amir/trip';
import { COATS, Horse, PACE, horseFile, type Coat } from '../world/animals/horse';
import { Dust } from '../world/animals';
import { post } from './post';
import type { Person } from '../actors/person';
import { Troop, dismount, mount, type Front } from './riders';
import { Seat } from './seat';
import { NATURE, Steed } from './steed';
const { sin, cos, abs, min, max, hypot, atan2 } = Math,
  clamp = THREE.MathUtils.clamp,
  turn = (a: number) => atan2(sin(a), cos(a)),
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  _a = V(),
  _b = V(),
  _gate = V();
/** Seconds to get on and off. */ const ON = 2.3,
  OFF = 1.9;
type State = 'none' | 'walk' | 'on' | 'ride' | 'off';

export class Riding {
  list: Steed[] = [];
  /** the horse under him, also while he gets on or off */ cur: Steed | null = null;
  /** the last one he rode: it hears his whistle */ mine: Steed | null = null;
  state: State = 'none';
  /** 0 on the ground .. 1 in the saddle */ u = 0;
  private dust: Dust;
  private seat = new Seat();
  private file: Awaited<ReturnType<typeof horseFile>> = null;
  private held = { p: V(), yaw: 0, far: 0, speed: 0, off: () => this.leave(true) };
  private fast = 0;
  private quick = false;
  private easy = 0;
  private told = '';
  private known = 0;
  /** the horse he has just left: a moment later it is solid again */ private soft: { s: Steed; t: number } | null = null;
  private wait: { f: () => boolean; max: number; r: () => void } | null = null;
  private whistled = -9;
  private n = 0;
  private pt = 0;
  private spur = 0;
  constructor(private g: Game) {
    this.dust = new Dust(g, 0xe2cda8);
  }
  private get hero() {
    return this.g.player as unknown as Hero;
  }
  async load() {
    this.file = await horseFile(this.g);
    const W = combat(this.g);
    W.guns.saddle = this;
    /* the horse under him knows his gun */ W.onNoise((at, loud, by) => {
      for (const s of this.list) if (s !== this.cur || by !== W.me) s.scare(at, loud);
    });
    return !!this.file;
  }
  /** A new horse. `story`: it belongs to a mission and may be ridden in it. */
  add(o: { x: number; z: number; yaw?: number; coat?: Coat; story?: boolean; stand?: boolean; nature?: keyof typeof NATURE }) {
    if (!this.file) return null;
    const s = new Steed(this.g, this.file, o.coat ?? COATS[this.n % 3], o.x, o.z, o.yaw ?? 0),
      id = `horse-${++this.n}`;
    s.cloud = this.dust;
    s.story = !!o.story;
    if (o.nature) s.nature = NATURE[o.nature];
    if (o.stand) s.mind = 'held';
    this.list.push(s);
    this.g.interact.add({
      id,
      r: 1.9,
      priority: 2,
      label: ['Ride', 'سوار شو'],
      pos: () => s.body.at('spine2', _b.set(0.45, 1.1, 0.1), _b).setY(this.g.player.position.y + 1),
      enabled: () =>
        this.state === 'none' && !s.taken && this.may(s) && this.g.player.state === 'foot' && !this.g.player.vehicle && !this.hero.mount && abs(s.speed) < 0.4,
      run: () => void this.board(s),
    });
    this.ids.set(s, id);
    return s;
  }
  private ids = new Map<Steed, string>();
  remove(s: Steed) {
    if (this.cur === s) this.leave(true);
    if (this.mine === s) this.mine = null;
    this.g.interact.remove(this.ids.get(s) ?? '');
    this.ids.delete(s);
    this.list = this.list.filter((o) => o !== s);
    s.remove();
  }
  private may(s: Steed) {
    return s.story || (!this.g.missions.active && roams(this.g));
  }
  private until(f: () => boolean, max: number) {
    return new Promise<void>((r) => {
      this.wait = { f, max, r };
    });
  }
  get riding() {
    return this.state === 'ride';
  }
  get mounted() {
    return !!this.cur && this.state !== 'walk' && this.state !== 'none';
  }
  get yaw() {
    return this.cur?.body.yaw ?? 0;
  }
  /** at the start line: he waits for the word */ waits = false;
  /** no card with the keys: it would cover the clock of a race */ quiet = false;
  /** he aims with a gun: the reins steer, not the view */ aims = false;
  /** Both reins in the left hand: the right one is free for a gun. */ oneHand(on: boolean) {
    this.seat.one = on;
  }
  get speed() {
    return this.cur?.body.speed ?? 0;
  }
  /** How much the saddle shakes his arm, 0 at a stand .. 1 in a gallop. */ get shake() {
    const s = this.cur;
    return this.state !== 'ride' || !s ? 0 : s.flying ? 1 : clamp(abs(s.speed) / PACE.gallop, 0, 1) ** 0.8;
  }

  // getting on and off, always from his left side
  async board(s: Steed, now = false) {
    if (this.state !== 'none') return;
    const P = this.hero;
    this.cur = this.mine = s;
    s.mind = 'held';
    s.body.graze = 0;
    s.body.eye = null;
    if (!now) {
      this.state = 'walk';
      const at = s.body.at('spine2', _a.set(0.66, 0, 0.02), V()),
        yaw = turn(s.body.yaw - Math.PI / 2),
        guide = (P.guide = { x: at.x, z: at.z, yaw, hand: null, side: 0 });
      s.body.alert = 0.5;
      // from the other side he goes round the head, not through the horse
      const side = _b.copy(P.position).sub(s.p),
        sx = side.x * cos(s.body.yaw) - side.z * sin(s.body.yaw),
        sz = side.x * sin(s.body.yaw) + side.z * cos(s.body.yaw);
      if (sx < 0.1 && sz < 1.9) {
        const f = s.body.at('spine2', _a.set(-0.5, 0, 2.3), V());
        Object.assign(guide, { x: f.x, z: f.z });
        await this.until(() => hypot(P.position.x - f.x, P.position.z - f.z) < 0.45 || P.guide !== guide, 4);
      }
      if (P.guide === guide && sx < 0.4 && sz < 2.2) {
        const f = s.body.at('spine2', _a.set(0.8, 0, 1.9), V());
        Object.assign(guide, { x: f.x, z: f.z });
        await this.until(() => hypot(P.position.x - f.x, P.position.z - f.z) < 0.45 || P.guide !== guide, 3);
      }
      if (this.cur !== s) return;
      Object.assign(guide, { x: at.x, z: at.z });
      await this.until(() => hypot(P.position.x - at.x, P.position.z - at.z) < 0.1 || P.guide !== guide, 5);
      if (P.guide === guide) P.guide = null;
      if (this.cur !== s) return;
      if (hypot(P.position.x - at.x, P.position.z - at.z) > 0.9 || P.state !== 'foot') {
        this.cur = null;
        this.state = 'none';
        s.mind = 'stand';
        return;
      }
    }
    P.setControl(false);
    s.bumps(false);
    this.u = now ? 1 : 0;
    this.state = now ? 'ride' : 'on';
    this.seat.start(P, s.body, now);
    P.pose = (r, dt) => this.seat.pose(r, dt, this.u, this.state === 'off');
    P.posed = (r) => this.seat.after(r, this.u);
    this.carry();
    P.aboard = this.held;
    if (!now) {
      this.g.audio.play('cloth', { pos: P.position });
      await this.until(() => this.u >= 1, 6);
      if (this.cur !== s) return;
    }
    this.state = 'ride';
    s.mind = 'ridden';
    this.fast = 0;
    this.quick = false;
    this.known = 0;
    this.told = '';
  }
  async alight() {
    const s = this.cur,
      g = this.g;
    if (!s || this.state !== 'ride') return;
    let left = true;
    const spot = (x: number) => s.body.at('spine2', _a.set(x, 0, 0), V()),
      ok = (p: THREE.Vector3) => {
        const h = g.world.floorAt(p.x, p.z, s.p.y + 1);
        return (
          abs(h - s.p.y) < 0.6 &&
          g.world.slopeAt(p.x, p.z) < 0.9 &&
          !g.physics.raycast(_b.set(s.p.x, s.p.y + 1.7, s.p.z), V(p.x - s.p.x, -0.6, p.z - s.p.z).normalize(), 1)
        );
      };
    if (!ok(spot(0.72))) {
      if (!ok(spot(-0.72))) return void g.ui.toast(['No room to get off', 'جای پایین شدن نیست'], ['Ride a little further.', 'کمی پیشتر برو.']);
      left = false;
    }
    this.state = 'off';
    this.seat.side = left ? 1 : -1;
    this.panel(null);
    g.audio.play('cloth', { pos: s.p });
    await this.until(() => this.u <= 0, 5);
    if (this.cur !== s) return;
    const p = this.seat.ground(V(), 0.76);
    this.leave(false);
    /* his hands still come back from the saddle */ s.bumps(false);
    this.soft = { s, t: 0.5 };
    this.hero.place(p.x, g.physics.groundY(p.x, p.y + 0.6, p.z, 2) ?? g.world.floorAt(p.x, p.z, p.y + 0.6), p.z, this.seat.yaw);
    this.hero.reach.follow();
  }
  /** The horse shies and he falls beside it, unhurt. It runs off a little way and comes when he whistles. Only a mission asks for this. */
  thrown(from: THREE.Vector3) {
    const s = this.cur;
    if (!s || this.state !== 'ride') return false;
    const side = turn(atan2(from.x - s.p.x, from.z - s.p.z) - s.body.yaw) > 0 ? -1 : 1,
      p = s.body.at('spine2', _a.set(0.95 * side, 0, -0.35), V()),
      y = this.g.world.floorAt(p.x, p.z, s.p.y + 0.6),
      P = this.hero;
    if (abs(y - s.p.y) > 1.2 || this.g.physics.raycast(V(s.p.x, s.p.y + 1.2, s.p.z), _b.copy(p).sub(s.p).setY(0).normalize(), 1.2)) return false;
    const at = s.p.clone(),
      yaw = s.body.yaw;
    this.leave(false);
    P.place(p.x, y + 0.35, p.z, yaw);
    P.knock(at, 2.2);
    s.bolt(from);
    return true;
  }
  /** Ends it at once. gone: something else took him away, a mission or a teleport. */
  leave(gone: boolean) {
    const s = this.cur,
      P = this.hero,
      g = this.g;
    if (!s) return;
    this.cur = null;
    const was = this.state;
    this.state = 'none';
    this.u = 0;
    this.panel(null);
    g.ui.prompt(null);
    s.body.hands = null;
    s.body.rider = s.body.rein = 0;
    s.bumps(true);
    s.mind = 'stand';
    if (was === 'walk') P.guide = null;
    else {
      P.aboard = null;
      P.pose = null;
      P.posed = null;
      this.seat.end(P.rig);
      if (P.state !== 'dead' && (!g.missions.active || s.story || !gone)) {
        void P.play(null);
        P.setControl(true);
      }
      if (gone) P.camera.reset();
    }
    const w = this.wait;
    this.wait = null;
    w?.r();
  }
  private carry() {
    const s = this.cur!,
      k = this.state === 'ride' ? 1 : this.u,
      h = this.held;
    h.p.copy(this.seat.feet(_a, this.u));
    h.yaw = this.seat.look(this.u);
    h.far = 1.9 * k;
    h.speed = abs(s.speed) * k;
    this.hero.velocity.set(sin(s.body.yaw) * s.speed, 0, cos(s.body.yaw) * s.speed);
  }

  /** Whistles; the horse he rode last comes. */
  call() {
    const g = this.g,
      P = g.player,
      s = this.mine;
    if (g.time - this.whistled < 2.5) return;
    this.whistled = g.time;
    g.audio.play('horse_call', { pos: P.position });
    void P.play('wave', { upper: true });
    if (!s || s.taken || s.mind === 'held')
      return void g.ui.toast(
        ['No horse can hear you', 'هیچ اسپ صدایت را نمی‌شنود'],
        ["Ride one first, then he'll come when you whistle.", 'اول سوارش شو، بعد با اشپلاق می‌آید.'],
      );
    const d = hypot(s.p.x - P.position.x, s.p.z - P.position.z),
      walled = inYard(s.p) !== inYard(P.position);
    if ((d > 110 || (walled && d > 30)) && !this.seen(s)) this.nearer(s);
    g.audio.play('horse', { pos: s.p, vol: 1 });
    s.come(() => byGate(s.p, P.position));
  }
  private seen(s: Steed) {
    _a.copy(s.p).sub(this.g.camera.position);
    const d = _a.length();
    return d < 160 && _a.normalize().dot(this.g.camera.getWorldDirection(_b)) > 0.4;
  }
  /** From far away he comes into the picture out of sight, behind the view or some way off. */
  private nearer(s: Steed) {
    const g = this.g,
      P = g.player.position,
      back = (g.player.camera?.yaw ?? 0) + Math.PI;
    for (const r of [55, 42, 70, 30])
      for (const o of [0.5, -0.5, 0.9, -0.9, 0, 1.3, -1.3]) {
        const x = P.x + sin(back + o) * r,
          z = P.z + cos(back + o) * r;
        if (
          !g.world.isClear(x, z, 2) ||
          g.world.slopeAt(x, z) > 0.5 ||
          g.world.wetAt(x, z) > 0.4 ||
          abs(g.world.heightAt(x, z) - P.y) > 9 ||
          (g.world.end && g.world.end.room(x, z) < 6)
        )
          continue;
        s.put(x, z, atan2(P.x - x, P.z - z));
        return;
      }
  }

  private backs = new Map<Person, Steed>();
  /** Somebody of the story sits up behind the rider of this horse, for one or for all of the way. */
  behind(who: Person, s: Steed) {
    const seat = new Seat();
    seat.start({ root: who.root }, s.body, true, true);
    this.backs.set(who, s);
    mount(who, s, seat);
    who.act = (r, dt) => seat.pose(r, dt, 1, false);
  }
  /** He gets down again, beside the horse. */
  down(who: Person) {
    const s = this.backs.get(who);
    if (!s) return;
    this.backs.delete(who);
    dismount(this.g, who, s, -0.4);
  }

  /** People on horses, in rows, who go where `front` says. */
  troop(front: () => Front) {
    return new Troop(this.g, this, front);
  }

  // the reins
  private reins(dt: number) {
    const g = this.g,
      i = g.input,
      s = this.cur!,
      b = s.body,
      on = g.ui.blocking !== true && g.started && !this.waits,
      m = !on ? 0 : this.aims ? max(0, i.move.y) : min(1, hypot(i.move.x, i.move.y)),
      C = this.hero.camera,
      v = b.speed;
    let want = 0,
      yaw = b.yaw;
    if (this.aims) yaw = b.yaw - i.move.x * 0.8;
    else if (m > 0.15) yaw = C.yaw - atan2(i.move.x, i.move.y);
    if (on && (i.pressed('AltLeft') || i.pressed('AltRight'))) this.quick = !this.quick;
    const run = on && (i.usingPad ? (this.easy = i.pressed('ShiftLeft') ? 1 - this.easy : m > 0.5 ? this.easy : 0) > 0 : i.down('ShiftLeft'));
    this.fast = run && m > 0.15 ? this.fast + dt : 0;
    if (m > 0.15)
      want =
        (i.usingPad && m < 0.62) || (this.quick && !run)
          ? PACE.walk
          : run
            ? this.fast > 1.3 && s.wind > 0.02 && v > 5.4
              ? PACE.gallop
              : PACE.canter
            : PACE.trot;
    if (run && s.wind <= 0.02) this.fast = 0.5;
    // the rider pulls towards himself at a standstill before a wall: some steps back
    const rear = abs(turn(yaw - b.yaw)) > 2.2;
    if (m > 0.15 && rear && v < 0.6 && s.bar && s.bar.d < 2.4) {
      want = -0.9;
      yaw = b.yaw;
    } else if (rear && v > 2) want = min(want, 1.8);
    else if (abs(turn(yaw - b.yaw)) > 1.1) want = min(want, max(PACE.walk, v * 0.75));
    if (on && i.pressed('Space') && !s.flying) {
      if (v > 1.6) s.leap();
      else if (m <= 0.15) g.audio.play('snort', { pos: s.p });
    }
    if (s.afraid) {
      yaw += s.swerve;
      if (v < 6 && this.spur <= 0) want = max(want, 3.6);
    }
    this.spur = max(0, this.spur - dt);
    want = this.people(dt, want);
    s.go(dt, want, yaw, m > 0.15 && v > 4);
    b.rider = 1;
    b.rein += (clamp((v - want) * 0.25, 0, 1) - b.rein) * (1 - Math.exp(-6 * dt));
    b.alert = 0.25 + (s.afraid ? 0.6 : 0);
    b.graze = 0;
    b.eye = null;
    // the view swings in behind him when nobody turns it
    if (i.mouse.dx || i.mouse.dy || this.aims) this.still = 0;
    else this.still += dt;
    if (this.still > 1.1 && v > 2) {
      C.yaw += turn(b.yaw - C.yaw) * (1 - Math.exp(-(0.5 + v * 0.09) * dt));
      C.pitch += (-0.17 - C.pitch) * (1 - Math.exp(-0.9 * dt));
    }
    if (on && (i.pressed('KeyE') || i.pressed('KeyF')) && this.known > 0.6 && !s.flying) {
      if (abs(v) < 2.6) void this.alight();
      else this.stop = 1;
    }
    if (this.stop > 0) {
      b.rein = 1;
      b.speed = max(0, b.speed - 5 * dt);
      if (abs(b.speed) < 0.7) {
        this.stop = 0;
        void this.alight();
      }
    }
  }
  private still = 9;
  private stop = 0;
  /** People step aside; for somebody who can't, he pulls up. */
  private people(dt: number, want: number) {
    const s = this.cur!,
      z = sin(s.body.yaw),
      c = cos(s.body.yaw),
      v = abs(s.speed);
    this.pt -= dt;
    let w = want;
    for (const n of this.g.npcs.list) {
      const dx = n.position.x - s.p.x,
        dz = n.position.z - s.p.z,
        a = dx * z + dz * c,
        o = abs(dx * c - dz * z);
      if (a < 0 || a > 3 + v * 1.4 || o > 1.6 || abs(n.position.y - s.p.y) > 2) continue;
      if (this.pt <= 0 && v > 2 && !n.down) n.flee(s.p);
      if (o < 0.95 && a < 2.2 + v * 0.35) w = min(w, a < 2.1 ? 0 : 2);
    }
    if (this.pt <= 0) this.pt = 0.35;
    return w;
  }
  private panel(on: boolean | null) {
    const g = this.g,
      ui = g.ui as unknown as Hud;
    if (!on) {
      if (this.told) {
        ui.panel(null);
        this.told = '';
      }
      return;
    }
    const pad = g.input.usingPad,
      k = `${pad}${this.known < 22}`;
    if (k === this.told) return;
    this.told = k;
    const b = (n: string) => button(n);
    if (this.known >= 22) return ui.panel(null);
    const keys: [string, Pair][] = pad
      ? [
          ['Stick', ['Ride, push gently to walk', 'راندن، کم فشار بده که قدم برود']],
          [b('L3'), ['Canter, then gallop', 'تاخت، بعد چارنعل']],
          [b('A'), ['Jump', 'خیز']],
          [b('Y'), ['Get off', 'پایین شو']],
        ]
      : [
          ['W A S D', ['Ride', 'راندن']],
          ['Shift', ['Canter, then gallop', 'تاخت، بعد چارنعل']],
          ['Alt', ['Walk or trot', 'قدم یا لُکه']],
          ['Space', ['Jump', 'خیز']],
          ['E', ['Get off', 'پایین شو']],
        ];
    ui.panel({
      title: ['Horse', 'اسپ'],
      keys,
      note: pad
        ? ['On foot, RB whistles for him.', 'پیاده که باشی، با {RB} اشپلاق کن، می‌آید.']
        : ['On foot, H whistles for him.', 'پیاده که باشی، با {H} اشپلاق کن، می‌آید.'],
    });
  }
  update(dt: number) {
    const g = this.g,
      P = g.player,
      w = this.wait;
    if (w && ((w.max -= dt) <= 0 || w.f())) {
      this.wait = null;
      w.r();
    }
    if (dt <= 0) return;
    this.dust.update(dt);
    const s = this.cur;
    if (s && (P.state === 'dead' || !this.may(s))) {
      const p = this.seat.ground(V()),
        on = this.state !== 'walk';
      this.leave(true);
      if (on && P.state !== 'dead') {
        P.setControl(true);
        this.hero.place(p.x, g.world.floorAt(p.x, p.z, p.y + 0.6), p.z, s.body.yaw);
      }
    }
    if (this.state === 'none' && P.state === 'foot' && g.ui.blocking !== true) {
      if (g.input.pressed('KeyF')) {
        const id = g.interact.current?.id;
        for (const [o, i] of this.ids) if (i === id) void this.board(o);
      }
      if (
        g.input.pressed('KeyH') &&
        (this.mine ? this.may(this.mine) : !g.missions.active && this.list.some((o) => hypot(o.p.x - P.position.x, o.p.z - P.position.z) < 60))
      )
        this.call();
    }
    for (const o of this.list) {
      if (o === this.cur && this.state !== 'walk') {
        if (this.state === 'ride') this.reins(dt);
        else o.go(dt, 0, o.body.yaw);
      } else o.alone(dt);
      if (
        o.mind === 'graze' &&
        o !== this.mine &&
        !o.story &&
        hypot(o.p.x - o.home.x, o.p.z - o.home.z) > 60 &&
        hypot(o.p.x - P.position.x, o.p.z - P.position.z) > 300
      )
        o.put(o.home.x, o.home.z, o.home.yaw);
    }
    if (this.soft && (this.soft.t -= dt) <= 0) {
      const { s } = this.soft;
      this.soft = null;
      if (s !== this.cur && this.list.includes(s)) s.bumps(true);
    }
    if (this.cur) {
      if (this.state === 'on') this.u = min(1, this.u + dt / ON);
      else if (this.state === 'off') this.u = max(0, this.u - dt / OFF);
      if (this.state === 'on' || this.state === 'off') this.cur.body.rider = this.u > 0.45 ? 1 : 0;
      if (this.state === 'ride') {
        this.known += dt;
        /* the corner belongs to the gun while he holds one */ this.panel(this.seat.one || this.quiet ? null : true);
      }
    }
    for (const o of this.list) {
      if (o === this.cur && this.state !== 'walk') this.seat.reins(o.body, this.u);
      o.live(dt);
    }
    if (this.cur && this.state !== 'walk') this.carry();
  }
}
let made: Riding | null = null;
/** For missions: horses can be added, mounted and given back here. */ export const riding = () => made;
/** The yard of the hero's home, and the middle of its gate in the north wall (homeR in world/town/layout.ts). */
const YARD = { x0: -652.1, x1: -631.9, z0: -580.6, z1: -558 },
  GATE = -643.5;
const inYard = (p: { x: number; z: number }) => p.x > YARD.x0 && p.x < YARD.x1 && p.z > YARD.z0 && p.z < YARD.z1;
/** Where a horse goes first to reach `to`: in or out of the yard only through the gate, first before it and then through. */
function byGate(p: THREE.Vector3, to: THREE.Vector3) {
  const inside = inYard(p);
  if (inside === inYard(to)) return to;
  const o = inside ? 1 : -1,
    lined = abs(p.x - GATE) < 0.9 || (abs(p.x - GATE) < 1.7 && abs(p.z - YARD.z0) < 3) || hypot(p.x - GATE, p.z - YARD.z0 - 4 * o) < 2.9;
  return _gate.set(GATE, to.y, YARD.z0 + (lined ? -6 : 4) * o);
}
/** Where horses stand in free play. */
const HOMES: { x: number; z: number; yaw: number; coat: Coat; nature?: keyof typeof NATURE; /** his own: it comes when he whistles, also before the first ride */ own?: boolean }[] = [
  { x: -668, z: -528, yaw: 2.2, coat: 'bay' },
  { x: -676, z: -521, yaw: -0.9, coat: 'grey' },
  { x: 44, z: -110, yaw: 0.6, coat: 'dark' },
  { x: 53, z: -106, yaw: -1.9, coat: 'bay' },
  { x: -648.1, z: -576.8, yaw: 3.0, coat: 'dark', nature: 'fast', own: true },
];
const POSTS: [number, number, number][] = [
  [-673, -525, 0.6],
  [-648.3, -579.5, 0],
  [48.5, -109, -0.4],
];
export function create(g: Game): System {
  const R = (made = new Riding(g));
  let ready = false;
  (window as unknown as { __horses?: unknown }).__horses = R;
  return {
    name: 'horses',
    init() {
      for (const [x, z, y] of POSTS) post(g, x, z, y);
      void later(async () => {
        ready = await R.load();
        if (ready) 
          for (const h of HOMES) {
            const s = R.add(h)!;
            g.engine.gate.soon(s.body.root);
            if (h.own) R.mine ??= s;
          }
      });
    },
    update(dt) {
      if (ready) R.update(dt);
    },
  };
}
