import * as THREE from 'three';
import type { Game, NpcModel } from '../core/types';
import type { Ambient, Soul } from './ambient';
import type { Person } from './person';
import type { ShopAt } from '../world/town/rooms/plan';
import { EARLY, Fronts, type Front } from '../world/town/fronts';
import { Rows, type Bazaar } from '../world/valley/rows';
import { Stalls, type Stall } from '../world/town/stalls';
import { TRADER } from '../world/town/hours';
import { Hands, V, ease } from '../game/life/hands';
import { mesh, naanGeo, naanMat } from '../game/life/things';
import { Doors, type Home } from './doors';
import { Meals } from './meals';
import { Week } from './week';
import { Shelter } from './shelter';
import { Harvest } from './harvest';
import type { Pair } from '../core/read';
import { keeps } from './talks';

/** One thing after another; true when it is done. t: seconds since it began. While somebody walks to a place his steps wait. */
export type Step = (dt: number, t: number) => boolean;
/** What somebody in need wants from the player. */
interface Need {
  s: Soul;
  label: Pair;
  at: () => THREE.Vector3;
  r: number;
  help: () => void;
  over: () => void;
  t: number;
}
const R = Math.random,
  KEEPERS: NpcModel[] = ['man_a', 'man_b', 'man_c', 'elder_man', 'man_a', 'man_b', 'man_c'],
  BASE = 1e5,
  /** men at the stalls of the street */ STREET = 2e5,
  NEAR = 62,
  _v = new THREE.Vector3(),
  _p = new THREE.Vector3();
const roll = (u: ShopAt, k: number) => (u.s * k) % 1;

/** Lives with a clock: who keeps which shop, when he opens, eats, closes and goes home, and through which door. */
export class Folk {
  fronts: Bazaar | null = null;
  stalls: Stalls | null = null;
  doors: Doors;
  meals: Meals;
  week: Week;
  shelter: Shelter;
  harvest: Harvest;
  need: Need | null = null;
  private t = 0;
  private cool = 25;
  private wary = new Set<Front>();
  private free = false;
  private hour = -1;
  private ending = 0;
  private lent: (() => void) | null = null;
  constructor(
    private g: Game,
    private amb: Ambient,
  ) {
    this.doors = new Doors(g, amb);
    this.meals = new Meals(g);
    this.week = new Week(g);
    this.shelter = new Shelter(g, amb, this);
    this.harvest = new Harvest(g, amb);
    const self = this;
    g.interact.add({
      id: 'lend_hand',
      pos: () => this.need?.at() ?? _v.set(0, -1e4, 0),
      get r() {
        return self.need?.r ?? 0;
      },
      get label() {
        return self.need?.label ?? ['', ''];
      },
      priority: 0.5,
      enabled: () => !!this.need && g.player.state === 'foot' && !this.amb.day.quiet(),
      run: () => {
        const n = this.need;
        if (!n) return;
        this.need = null;
        n.help();
      },
    });
  }
  /** Things drawn once while loading; the shops are known by then. */
  kit(): THREE.Object3D[] {
    const L = (this.g.world as unknown as { shops?: ShopAt[] }).shops;
    if (L?.length && !this.fronts) {
      this.fronts = new Fronts(this.g, L);
      this.fronts.free = this.free;
      this.stalls = new Stalls(this.g);
      this.stalls.free = this.free;
      if (this.free) this.today();
    }
    this.tiles();
    return [...(this.fronts?.kit() ?? []), ...this.doors.kit(), ...this.meals.kit(), ...this.shelter.kit(), ...this.harvest.kit()];
  }
  /** In a city of tiles alone the shops come and go with the tiles. */
  private tiles() {
    if (!this.fronts && this.g.world.prints && this.g.world.evening) this.fronts = new Rows(this.g.world.evening);
  }
  start() {
    this.tiles();
    if (this.ending > 0) this.sweep();
    this.hour = -1;
    this.free = true;
    this.today();
    if (this.fronts) this.fronts.free = true;
    if (this.stalls) {
      this.stalls.free = true;
      this.stalls.now();
    }
  }
  /** The hours of this day of the week. */
  private today() {
    const h = this.week.hours.bind(this.week);
    this.fronts?.today(h);
    this.stalls?.today(h);
  }
  /** A mission begins: the hero's hands are free at once; the street changes when the screen is black. */
  end() {
    this.free = false;
    this.lent?.();
    const n = this.need;
    this.need = null;
    if (n) {
      this.g.player.carry(null);
      if (n.s.steps) this.amb.drop(n.s);
      n.over();
    }
    this.ending = 0.65;
  }
  private sweep() {
    this.ending = 0;
    this.amb.guests.clear();
    this.amb.indoors.clear();
    this.wary.clear();
    this.meals.clear();
    for (const s of [...this.amb.souls]) if (s.steps || s.dest) this.amb.drop(s);
    this.doors.clear();
    this.shelter.reset();
    this.harvest.clear();
    this.fronts?.reset();
    this.stalls?.reset();
  }

  // ---- who keeps which shop ----
  front(s: Soul): Front | null {
    return s.b >= BASE ? (this.fronts?.of(s.b - BASE) ?? null) : null;
  }
  /** The same man in the same shop, in every game. */
  who(f: Front): [NpcModel, number] {
    const b = keeps('shop', f.u.x, f.u.z);
    return b ? [b.model, b.look] : [KEEPERS[Math.floor(roll(f.u, 619) * KEEPERS.length)], Math.floor(roll(f.u, 887) * 5)];
  }
  /** The man at a stall, the same way. */
  whoSells(q: Stall): [NpcModel, number] {
    const b = keeps('stall', q.x, q.z);
    return b ? [b.model, b.look] : [KEEPERS[Math.floor(((q.s * 619) % 1) * KEEPERS.length)], Math.floor(((q.s * 887) % 1) * 5)];
  }
  stallKey(q: Stall) {
    return `s${Math.round(q.x)},${Math.round(q.z)}`;
  }
  key(f: Front) {
    return `k${Math.round(f.u.x)},${Math.round(f.u.z)}`;
  }
  trade(f: Front) {
    return TRADER[f.u.trade] ?? 'shopkeeper';
  }
  private keeperAt(f: Front) {
    return this.amb.souls.find((s) => s.b === BASE + f.id);
  }
  private mid(f: Front, z = 0, x = f.u.w / 2): [number, number] {
    return this.fronts!.at(f.u, x, z);
  }
  /** Where he stands in his shop. */
  post(f: Front): [number, number] {
    const u = f.u,
      t = u.trade,
      [x, z] = keeps('shop', u.x, u.z)
        ? [u.w / 2 - 0.3, -1.1]
        : u.lite
        ? [u.w / 2, -0.9]
        : /mobile|photo|jewel|pharmacy/.test(t)
          ? [1.1, -1.9]
          : /books|toys/.test(t)
            ? [1.1, -1.8]
            : t === 'tailor'
              ? [1.05, -1.9]
              : /grocer|spice/.test(t)
                ? [1.7, -2.1]
                : t === 'barber'
                  ? [u.w / 2 - 0.75, -1.85]
                  : [u.w / 2, -2.1];
    return this.fronts!.at(u, ...this.amb.stand(u, x, z));
  }
  /** Puts the keeper of a shop into it. */
  private put(f: Front) {
    const [x, z] = this.post(f),
      s = this.amb.add('shop', this.who(f)[0], x, z, f.yaw, { b: BASE + f.id }, '#' + this.who(f)[1]);
    s.p.position.y = s.p.floor = f.u.fy;
    this.rest(s, f);
    return s;
  }
  /** Some keepers sit on the carpet of their shop: where no counter would hide them. */
  private rest(s: Soul, f: Front) {
    if (!f.u.lite && roll(f.u, 353) < 0.45 && /shoes|cloth|plastic|pots|carpet|handicraft|hardware|driedfruit|flour|tyres|solar/.test(f.u.trade))
      void s.p.play('sit_ground', { loop: true });
  }
  /** The nearest open shop without its keeper gets him, out of sight. */
  keeper(x: number, z: number, see: (x: number, z: number) => boolean, ok?: (f: Front) => boolean): { s: Soul; f: Front; /** he speaks with men of his own */ own: boolean } | null {
    if (!this.fronts) return null;
    let b: Front | null = null,
      bd = 28;
    for (const f of this.fronts.list) {
      const d = Math.hypot(f.u.x - x, f.u.z - z);
      if (d < bd && f.k < 0.05 && !f.held && f.to === 0 && this.fronts.open(f) && !this.amb.taken(BASE + f.id) && !this.amb.kept(...this.mid(f, 0.6)) && (!ok || ok(f))) {
        bd = d;
        b = f;
      }
    }
    return b && see(...this.post(b)) ? { s: this.put(b), f: b, own: !!keeps('shop', b.u.x, b.u.z) } : null;
  }
  /** The man behind the nearest cart or cloth that has nobody yet, out of sight; now and then somebody buys from him. */
  seller(x: number, z: number, see: (x: number, z: number) => boolean) {
    const L = this.stalls,
      A = this.amb;
    if (!L) return false;
    let b: Stall | null = null,
      bd = 26;
    for (const q of L.list) {
      const d = Math.hypot(q.x - x, q.z - z);
      if (d < bd && !q.gone && L.open(q) && !A.taken(STREET + q.no) && !A.kept(q.x, q.z)) {
        bd = d;
        b = q;
      }
    }
    if (!b) return false;
    const q = b,
      low = /street|shoe|tool|cobbler|scale/.test(q.trade);
    const free = (X: number, Z: number) =>
        !A.solid(X, Z) &&
        !A.nav.inBuilding(X, Z, 0.25) &&
        !A.parked(X, Z, 0.3) &&
        A.offRoad(X, Z, 0.2) &&
        !A.souls.some((s) => Math.hypot(s.p.position.x - X, s.p.position.z - Z) < 0.6),
      spots = low
        ? [
            [0.1, -1],
            [-0.6, -1],
            [1.3, 0],
            [-1.3, 0],
          ]
        : [
            [0.15, -0.95],
            [-0.5, -0.95],
            [1.35, 0.1],
            [-1.35, 0.1],
          ],
      at = spots.map(([a, c]) => L.at(q, a, c)).find((v) => free(v[0], v[1]));
    if (!at || !see(at[0], at[1])) return false;
    const s = A.add(
      'shop',
      this.whoSells(q)[0],
      at[0],
      at[1],
      Math.atan2(q.x - at[0], q.z - at[1]),
      { b: STREET + q.no, key: this.stallKey(q), title: q.trade, stall: q },
      '#' + this.whoSells(q)[1],
    );
    if (low) void s.p.play('sit_ground', { loop: true });
    const busy = A.day.on ? A.folk.week.crowd(A.day.hour) : 1,
      n = !keeps('stall', q.x, q.z) && R() < 0.4 * busy ? 1 + Math.floor(R() * 1.4 * busy) : 0;
    for (let i = 0; i < n; i++) {
      const [cx, cz] = L.at(q, (i - (n - 1) / 2) * 0.72 + (R() - 0.5) * 0.25, 1.1 + R() * 0.2);
      if (free(cx, cz)) {
        const c = A.add(
          'stand',
          R() < 0.35 && !(A.day.on && A.day.late()) ? 'woman_a' : A.model(['man_a', 'man_b', 'man_c', 'elder_man']),
          cx,
          cz,
          q.yaw + Math.PI,
          { t: 60 },
        );
        /* somebody crouches to try the goods on the cloth */ if (low && !c.p.model.startsWith('woman') && R() < 0.4) void c.p.play('squat', { loop: true });
        else if (!i && R() < 0.5) void c.p.play('talk_a', { loop: true });
      }
    }
    return true;
  }
  /** Evening: he gathers his things and goes home. The cart is gone as soon as nobody looks. */
  private pack(s: Soul) {
    const q = s.stall!;
    for (const c of this.amb.souls) if (c.job === 'stand' && Math.hypot(c.p.position.x - q.x, c.p.position.z - q.z) < 1.8) this.stroll(c);
    void s.p.play(null);
    this.plan(s, [
      this.wait(s.p.sat ? 1.2 : 0.3),
      this.turn(s, Math.atan2(q.x - s.p.position.x, q.z - s.p.position.z)),
      this.run(() => {
        this.g.audio.play('cloth', { pos: s.p.position, vol: 0.5 });
        this.stoop(s, 2.2);
      }),
      this.wait(2.3),
      this.run(() => {
        s.p.act = null;
        this.amb.leaveShop(s.b);
        s.b = -1;
        s.stall = undefined;
        this.stroll(s);
        this.doors.send(s);
      }),
    ]);
  }
  /** Somebody leaves the scene. */
  gone(s: Soul) {
    const f = this.front(s);
    if (f) f.held = false;
    s.steps = undefined;
    if (this.need?.s === s) {
      this.need.over();
      this.need = null;
    }
    this.doors.release(s);
    this.meals.leave(s);
  }

  // ---- steps ----
  /** How many people are busy with a plan. */
  private get jobs() {
    let n = 0;
    for (const s of this.amb.souls) if (s.steps) n++;
    return n;
  }
  plan(s: Soul, steps: Step[]) {
    s.job = 'task';
    s.p.stays = false;
    s.p.faceTo(null);
    s.p.look = null;
    s.steps = steps;
    s.st = 0;
  }
  /** Called by the brain of the street. */
  work(s: Soul, dt: number) {
    const l = s.steps;
    if (!l?.length) {
      this.free1(s);
      return;
    }
    s.st = (s.st ?? 0) + dt;
    if (l[0](dt, s.st)) {
      l.shift();
      s.st = 0;
      if (!l.length) this.free1(s);
    }
  }
  /** The plan is over: he strolls on, unless the last step gave him something else to do. */
  private free1(s: Soul) {
    s.steps = undefined;
    if (s.job === 'task') this.stroll(s);
  }
  stroll(s: Soul) {
    s.job = 'walk';
    s.p.stays = false;
    s.p.act = s.bag ?? null;
    s.road = -1;
    s.t = 100;
    s.p.floor = null;
    if (s.p.sat) void s.p.play(null);
  }
  walk(s: Soul, x: number, z: number, stop = 0.25): Step {
    let on = false;
    return () => {
      if (on) return true;
      on = true;
      void s.p.walkTo(x, z, { stop });
      return false;
    };
  }
  turn(s: Soul, yaw: number): Step {
    return (dt, t) => {
      const d = Math.atan2(Math.sin(yaw - s.p.yaw), Math.cos(yaw - s.p.yaw));
      s.p.yaw += Math.max(-dt * 3.4, Math.min(dt * 3.4, d));
      return Math.abs(d) < 0.06 || t > 2;
    };
  }
  wait(t0: number): Step {
    return (_d, t) => t >= t0;
  }
  run(f: () => void): Step {
    return () => {
      f();
      return true;
    };
  }

  // ---- morning and evening at the shop ----
  /** Hands on the lower edge of the shutter while it is within reach. */
  private hold(s: Soul, f: Front, dir: 1 | -1) {
    const h = new Hands();
    s.p.act = (r, dt) => {
      const y = f.u.oh * (0.96 - 0.96 * f.k),
        Y = Math.max(0.28, Math.min(1.95, y));
      if (Math.abs(f.k - f.to) > 0.02) {
        for (const k of [0, 1]) h.body(k, V(k ? -0.22 : 0.22, Y, 0.5), { f: V(0, dir > 0 ? -0.4 : 1, 0.6), n: V(0, 0.2, 1), grip: 0.55 });
        if (Y < 0.95) h.bend((0.95 - Y) * 0.9);
      }
      h.apply(r, dt);
    };
  }
  /** Moves the front; sometimes it jams, and the player can lend a hand. */
  private roller(s: Soul, f: Front, shut: boolean): Step[] {
    const F = this.fronts!;
    let jam = false,
      freed = false;
    /* the hero helps from the street: the keeper of a shallow shop stands inside, behind his goods */ const [hx, hz] = this.mid(f, 0.5, f.way ?? undefined),
      hold = new THREE.Vector3(hx, f.u.fy, hz);
    return [
      this.run(() => {
        this.hold(s, f, shut ? 1 : -1);
        /* open from now on: else it would shut again behind him until its hour */ if (!shut) f.early = this.g.sky.time;
        F.shut(f, shut);
        const P = this.g.player;
        jam =
          !this.need &&
          this.cool <= 0 &&
          P.state === 'foot' &&
          P.position.distanceTo(s.p.position) < 15 &&
          this.amb.day.feel(s.p) >= 0 &&
          !this.amb.day.quiet() &&
          !this.amb.talks.on &&
          !this.g.ui.blocking;
      }),
      (_d, t) => {
        if (!this.need && this.amb.talks.on) jam = false;
        if (jam && !freed && !this.need && f.to === (shut ? 1 : 0) && Math.abs(f.k - 0.45) < 0.08) {
          f.to = f.k;
          this.g.audio.play('gear', { pos: s.p.position, vol: 0.5 });
          this.cool = 150;
          this.say(s, ["The shutter's stuck again. {Brother}, help me!", 'دروازه باز بند مانده. برادر، کمک کن!']);
          const go = () => {
            freed = true;
            F.shut(f, shut);
          };
          this.need = {
            s,
            label: ['Help with the shutter', 'در پایین کردن دروازه دکان کمک کن'],
            at: () => hold,
            r: 2.6,
            t: 16,
            over: go,
            help: () =>
              void this.lend(1.4, hold, () => {
                go();
                this.thank(
                  s,
                  'lift',
                  shut
                    ? ["Now it's down. Thank you, may you live long!", 'حالا پایین شد. تشکر، زنده باشی!']
                    : ["Now it's up. Thank you, may you live long!", 'حالا بالا شد. تشکر، زنده باشی!'],
                );
              }),
          };
        }
        return (f.k === (shut ? 1 : 0) && (!jam || freed || f.to === (shut ? 1 : 0))) || t > 26;
      },
      this.run(() => {
        s.p.act = null;
        if (f.to !== (shut ? 1 : 0)) F.shut(f, shut);
      }),
    ];
  }
  /** Locks up: out by the free way, shutter down, cover over the goods, home. */
  close(s: Soul, f: Front) {
    const F = this.fronts!;
    f.held = true;
    s.p.act = null;
    void s.p.play(null);
    for (const q of this.amb.souls)
      if (q.job === 'stand' && Math.hypot(q.p.position.x - f.u.x, q.p.position.z - f.u.z) < f.u.w + 1.5) {
        q.job = 'walk';
        q.p.stays = false;
        q.road = -1;
        q.t = 100;
        void q.p.play(null);
      }
    if (f.way === null) {
      /* a shallow shop is shut from inside, and he leaves by the back */ this.plan(s, [
        this.run(() => F.cover(f, true)),
        this.wait(1),
        ...this.roller(s, f, true),
        this.run(() => {
          f.held = false;
          this.amb.drop(s);
        }),
      ]);
      return;
    }
    const [ix, iz] = this.mid(f, 0.52, f.way),
      [ox, oz] = this.mid(f, 1.72, f.way);
    this.plan(s, [
      this.walk(s, ix, iz, 0.2),
      this.turn(s, f.yaw + Math.PI),
      ...this.roller(s, f, true),
      this.walk(s, ox, oz, 0.3),
      this.turn(s, f.yaw + Math.PI),
      this.run(() => {
        F.cover(f, true);
        this.g.audio.play('cloth', { pos: s.p.position, vol: 0.5 });
        if (f.goods.length) this.stoop(s, 1.5);
      }),
      this.wait(f.goods.length ? 1.6 : 0.2),
      this.run(() => {
        s.p.act = null;
        f.held = false;
        s.b = -1;
        this.amb.leaveShop(BASE + f.id);
        s.key = this.key(f);
        s.title = this.trade(f);
        this.stroll(s);
        this.doors.send(s);
      }),
    ]);
  }
  private stoop(s: Soul, secs: number) {
    const h = new Hands();
    let t = 0;
    s.p.act = (r, dt) => {
      t += dt;
      const u = Math.min(1, t / secs),
        k = Math.sin(u * Math.PI);
      for (const i of [0, 1]) h.body(i, V(i ? -0.26 : 0.26, 1.05 - 0.4 * k, 0.45), { f: V(0, -0.3, 1), n: V(0, -1, 0), grip: 0.6 });
      h.bend(0.5 * k);
      h.apply(r, dt);
    };
  }
  /** The other way round, in the morning. He is on the step already. */
  private unlock(s: Soul, f: Front): Step[] {
    const F = this.fronts!,
      [ix, iz] = this.mid(f, 0.52, f.way ?? undefined),
      [px, pz] = this.post(f);
    return [
      this.turn(s, f.yaw + Math.PI),
      this.run(() => {
        F.cover(f, false);
        this.g.audio.play('cloth', { pos: s.p.position, vol: 0.5 });
        if (f.goods.length) this.stoop(s, 1.5);
      }),
      this.wait(f.goods.length ? 1.6 : 0.2),
      this.run(() => {
        s.p.act = null;
      }),
      this.walk(s, ix, iz, 0.2),
      this.turn(s, f.yaw + Math.PI),
      ...this.roller(s, f, false),
      this.walk(s, px, pz, 0.3),
      this.turn(s, f.yaw),
      this.run(() => this.settle(s, f)),
    ];
  }
  settle(s: Soul, f: Front) {
    f.held = false;
    s.job = 'shop';
    s.p.stays = true;
    s.hx = s.p.position.x;
    s.hz = s.p.position.z;
    s.p.floor = f.u.fy;
    this.rest(s, f);
  }
  /** The keeper comes out before his shop, turns to (x, z), and goes back in when it is over. */
  out(s: Soul, f: Front, x: number, z: number, there: () => void, over: () => boolean) {
    const way = f.way ?? undefined,
      [ix, iz] = this.mid(f, 0.52, way),
      [ox, oz] = this.mid(f, 1.45, way),
      [px, pz] = this.post(f),
      /* past the end of his counter: beside his place, then straight out */ [bx, bz] = this.mid(f, -1.7, way),
      past = this.run(() => (s.p.through = 7));
    f.held = true;
    void s.p.play(null);
    this.plan(s, [
      past,
      this.walk(s, bx, bz, 0.3),
      this.walk(s, ix, iz, 0.25),
      this.walk(s, ox, oz, 0.2),
      this.turn(s, Math.atan2(x - ox, z - oz)),
      this.run(there),
      over,
      this.walk(s, ix, iz, 0.25),
      past,
      this.walk(s, bx, bz, 0.3),
      this.walk(s, px, pz, 0.3),
      this.turn(s, f.yaw),
      this.run(() => this.settle(s, f)),
    ]);
  }
  /** He comes along the street, or is let in by the back when the shop is shallow. */
  private arrive(f: Front) {
    const A = this.amb,
      [m, k] = this.who(f);
    if (f.way === null) {
      const s = this.put(f);
      f.held = true;
      this.plan(s, [...this.roller(s, f, false), this.run(() => this.fronts!.cover(f, false)), this.wait(1), this.run(() => this.settle(s, f))]);
      return true;
    }
    const [ox, oz] = this.mid(f, 1.72, f.way),
      road = this.g.world.nearestRoad(ox, oz, 30)?.index,
      from = this.doors.near(ox, oz, 12, 60, true, road);
    let s: Soul | null = null;
    if (from) s = this.doors.exit(from, m, '#' + k, { b: BASE + f.id });
    else {
      const q = A.wayside(ox, oz, 22, 60);
      if (!q) return false;
      s = A.add('walk', m, q.x, q.z, q.yaw, { b: BASE + f.id, road: q.road, k: q.k, dir: q.dir, off: q.off }, '#' + k);
    }
    if (!s) return false;
    f.held = true;
    const me = s;
    s.dest = {
      x: ox,
      z: oz,
      r: 13,
      go: () => this.plan(me, [this.walk(me, ox, oz, 0.3), ...this.unlock(me, f)]),
      lost: () => {
        f.held = false;
        me.b = -1;
        A.leaveShop(BASE + f.id);
        me.key = this.key(f);
        me.title = this.trade(f);
      },
    };
    return true;
  }
  /** Naan and a glass of tea at his counter. */
  private lunch(s: Soul) {
    const h = new Hands(),
      o = mesh(naanGeo(), naanMat());
    o.scale.set(0.7, 0.9, 0.6);
    o.castShadow = false;
    s.p.root.add(o);
    this.g.engine.adopt(o);
    let t = 0;
    s.ate = true;
    s.p.act = (r, dt) => {
      t += dt;
      if (t > 40 || s.job !== 'shop') {
        o.removeFromParent();
        s.p.act = null;
        return;
      }
      bite(r, h, t, o, s.p.sat);
      h.apply(r, dt);
    };
  }

  // ---- the player lends a hand ----
  /** The hero bends to it for a moment. */
  async lend(secs: number, to: THREE.Vector3, then: () => void, lost?: () => void) {
    const P = this.g.player;
    P.setControl(false);
    P.yaw = Math.atan2(to.x - P.position.x, to.z - P.position.z);
    void P.play('pickup');
    this.g.audio.play('cloth', { vol: 0.6 });
    let off = false;
    const done = () => {
      if (off) return;
      off = true;
      this.lent = null;
      if (P.state === 'foot' || P.state === 'scripted') {
        void P.play(null);
        P.setControl(true);
      }
    };
    this.lent = done;
    await new Promise((r) => setTimeout(r, secs * 1000));
    if (off || P.state === 'dead') {
      done();
      lost?.();
      return;
    }
    done();
    then();
  }
  thank(s: Soul, deed: string, line: Pair) {
    const D = this.amb.day;
    if (s.p.gone) return;
    D.turn(s.p, 2);
    D.note(s.p, deed);
    this.say(s, line);
    s.p.greet(1.8);
    this.g.audio.play('chime', { vol: 0.5 });
    this.g.ui.toast(['A good deed', 'کار خوب'], ['He will remember your help.', 'کمکت یادش می‌ماند.']);
    this.g.emit('folk:helped', { who: D.key(s.p) });
  }
  say(s: Soul, line: Pair) {
    const n = this.amb.day.name(s.p, s);
    s.p.said = n;
    void this.g.ui.say(n, line, undefined, 2.8);
  }
  /** A man with a load stumbles close by, and it lies in the road. */
  private spill() {
    const g = this.g,
      P = g.player.position,
      D = this.amb.day;
    const s = this.amb.souls.find(
      (q) =>
        q.job === 'carry' &&
        !!q.p.held &&
        !q.p.model.startsWith('woman') &&
        !q.steps &&
        !this.amb.talks.mine(q) &&
        D.feel(q.p) >= 0 &&
        q.p.position.distanceTo(P) > 4 &&
        q.p.position.distanceTo(P) < 12 &&
        !q.p.fleeing &&
        g.world.slopeAt(q.p.position.x, q.p.position.z) < 0.25,
    );
    if (!s) return false;
    const p = s.p,
      o = p.held!.o as THREE.Mesh,
      a = p.yaw,
      x = p.position.x + Math.sin(a) * 1.1,
      z = p.position.z + Math.cos(a) * 1.1;
    if (this.amb.solid(x, z)) return false;
    p.held = null;
    p.carry = 0;
    g.scene.attach(o);
    const y = g.world.floorAt(x, z, p.position.y + 0.3) + 0.14,
      from = o.position.clone();
    let fall = 0,
      taken = false;
    this.cool = 170;
    void p.rig?.play('hit', { upper: true, speed: 1.1, fade: 0.1, fadeOut: 0.3 });
    g.audio.play('sack', { pos: p.position, vol: 0.6 });
    this.say(s, ["Oh no, I've dropped my load!", 'وای، بارم افتاد!']);
    const back = () => {
      g.scene.remove(o);
      p.root.add(o);
      o.rotation.set(0, 0, 0);
      p.held = { o, k: 'both', off: new THREE.Matrix4() };
      p.carry = 1;
      s.job = 'carry';
      s.road = -1;
      s.steps = undefined;
    };
    const again = () => {
      if (!taken) this.plan2(s, [this.walk(s, x, z, 0.55), this.run(() => void p.play('pickup')), this.wait(1), this.run(back)]);
    };
    this.plan(s, [
      (dt) => {
        fall = Math.min(1, fall + dt * 2.2);
        o.position.set(from.x + (x - from.x) * fall, from.y + (y - from.y) * fall * fall, from.z + (z - from.z) * fall);
        return fall >= 1;
      },
      () => {
        p.look = o.position;
        return p.gone || !this.need;
      },
    ]);
    this.need = {
      s,
      label: ['Pick it up for him', 'برش بگیر'],
      at: () => o.position,
      r: 1.9,
      t: 14,
      over: () => {
        if (p.gone) o.removeFromParent();
        else again();
      },
      help: () => {
        taken = true;
        void this.lend(
          0.9,
          o.position,
          () => {
            if (p.gone) {
              o.removeFromParent();
              return;
            }
            const H = g.player;
            H.carry(o);
            s.steps = [
              (_d, t) => {
                p.faceTo(H.position);
                return t > 60;
              },
            ];
            s.st = 0;
            const drop = () => {
              taken = false;
              H.carry(null);
              if (p.gone) o.removeFromParent();
              else {
                o.position.y = g.world.floorAt(o.position.x, o.position.z, o.position.y) + 0.14;
                this.plan2(s, [this.walk(s, o.position.x, o.position.z, 0.55), this.run(back)]);
              }
            };
            this.need = {
              s,
              label: ['Give it back', 'پسش بده'],
              at: () => p.position,
              r: 2.2,
              t: 40,
              over: drop,
              help: () => {
                H.carry(null);
                p.faceTo(null);
                if (p.gone) {
                  o.removeFromParent();
                  return;
                }
                back();
                this.thank(s, 'load', ['Thank you for helping me, may you live long!', 'از کمکت تشکر، زنده باشی!']);
              },
            };
          },
          () => {
            taken = false;
            if (p.gone || !this.free) o.removeFromParent();
            else again();
          },
        );
      },
    };
    return true;
  }
  /** New steps for somebody who has some already. */
  private plan2(s: Soul, l: Step[]) {
    if (s.steps) {
      s.steps = l;
      s.st = 0;
      s.job = 'task';
    } else this.plan(s, l);
  }

  // ---- the clock ----
  /** The clock was turned on (a night's sleep, an hour of rest): whoever is at the wrong place now is simply not there any more. */
  private leap() {
    this.meals.clear();
    this.shelter.reset();
    this.harvest.clear();
    for (const f of this.wary) f.held = false;
    this.wary.clear();
    for (const s of [...this.amb.souls]) {
      const f = this.front(s);
      if (
        s.steps ||
        s.dest ||
        s.job === 'stand' ||
        s.gathers ||
        (/^(walk|chat|carry)$/.test(s.job) && (R() < 0.4 || (this.amb.day.late() && /^(woman|boy)/.test(s.p.model)))) /* the hour brings others */ ||
        (f && !this.fronts!.open(f)) ||
        (s.stall && !this.stalls!.open(s.stall))
      )
        this.amb.drop(s);
    }
    this.doors.clear();
    this.fronts?.now();
    this.stalls?.now();
  }
  update(dt: number) {
    const now = this.g.sky.time,
      by = Math.abs(now - this.hour),
      leap = this.g.sky.rate > 10 || (this.hour >= 0 && Math.min(by, 24 - by) > 0.2);
    this.hour = now;
    if (this.free && this.week.step(now)) this.today();
    if (leap && this.free) {
      this.leap();
      this.amb.refill();
    }
    this.fronts?.update(dt);
    this.stalls?.update(dt);
    this.doors.update(dt);
    this.meals.update(dt);
    this.harvest.update(dt);
    if (!this.free) {
      if (this.ending > 0 && (this.ending -= dt) <= 0) this.sweep();
      return;
    }
    this.cool -= dt;
    const g = this.g,
      P = g.player.position,
      n = this.need;
    if (n) {
      n.t -= dt;
      if (n.t <= 0 || n.s.p.gone || n.s.p.fleeing || n.s.p.down || g.player.state === 'dead' || g.player.vehicle) {
        this.need = null;
        n.over();
      }
    }
    if ((this.t -= dt) > 0) return;
    this.t = 0.5;
    const F = this.fronts,
      h = g.sky.time;
    if (this.cool <= 0 && !this.need && g.player.state === 'foot' && !this.amb.day.quiet() && !this.amb.talks.on && !g.ui.blocking && R() < 0.05) this.spill();
    this.doors.tick(h, P);
    if (!F) return;
    this.shelter.tick(h, P);
    for (const s of this.amb.souls)
      if (s.stall && !s.steps && this.jobs < 7 && !this.stalls!.open(s.stall, h)) {
        this.pack(s);
        break;
      }
    for (const s of [...this.amb.souls]) {
      const f = this.front(s);
      if (!f || s.job !== 'shop') continue;
      const away = P.distanceTo(s.p.position);
      if (!F.open(f, h) && !f.held && this.jobs < 7 && !(away < 9 && this.insideOf(f, P))) {
        this.close(s, f);
        continue;
      }
      if (!s.ate && !s.p.act && !f.held && h > 12.1 + roll(f.u, 47) * 1 && h < 13.6) this.lunch(s);
      // He has not forgiven the player: the shutter comes down when he is seen, and goes up again when he has left.
      const cross = this.amb.day.feel(s.p) <= -3 && !this.insideOf(f, P);
      if (cross && away < 9 && f.to === 0 && !f.held && !this.need) {
        f.held = true;
        this.wary.add(f);
        F.shut(f, true);
        this.say(s, ["Not you! We're closed.", 'تو نی! دکان بسته است.']);
      }
    }
    /* down to his chest only: his goods stand outside, and others may still come */ for (const f of this.wary) if (f.to === 1 && f.k > 0.58) f.to = f.k;
    for (const f of this.wary)
      if (Math.hypot(P.x - f.u.x, P.z - f.u.z) > 26) {
        this.wary.delete(f);
        f.held = false;
        if (F.open(f, h)) F.shut(f, false);
      }
    if (this.jobs < 5) {
      const near: [number, Front][] = [];
      for (const f of F.list) {
        const d = Math.hypot(f.u.x - P.x, f.u.z - P.z),
          dh = f.hours[0] - h;
        if (d < NEAR && !f.held && f.k > 0.95 && dh < EARLY && h < f.hours[1] && (dh > -0.4 || f.late > 0)) near.push([d, f]);
      }
      near.sort((a, b) => a[0] - b[0]);
      /* the nearest first */ for (const [, f] of near) if (!this.keeperAt(f) && this.arrive(f)) break;
    }
  }
  private insideOf(f: Front, p: THREE.Vector3) {
    const u = f.u,
      dx = p.x - u.x,
      dz = p.z - u.z,
      a = dx * u.ax + dz * u.az,
      c = dz * u.ax - dx * u.az;
    return a > -0.5 && a < u.w + 0.5 && c > -u.d - 0.3 && c < 0.9;
  }
}
/** One bite every few seconds: the left hand keeps the bread, the right one tears a piece and brings it to the mouth. */
export function bite(r: import('./rig').Rig, h: Hands, t: number, bread: THREE.Object3D | null, seat = false) {
  const T = 3.4,
    u = (t % T) / T,
    k = ease(u < 0.3 ? u / 0.3 : u < 0.45 ? 1 : 1 - (u - 0.45) / 0.3),
    e = r.local('Head', _v),
    my = e.y - 0.02,
    mz = e.z + 0.15,
    hip = seat ? r.local('Pelvis', _p) : null,
    /* on the lap when he sits, and there it stays while he leans */ lap = hip ? hip.y + 0.2 : e.y - 0.42,
    lz = hip ? hip.z + 0.03 : e.z,
    hold = V(0.12, lap, lz + 0.27);
  h.body(0, hold, { f: V(-0.6, 0.1, 0.8), n: V(0, 1, 0), grip: 0.25 });
  h.body(1, V(0, lap + 0.05, lz + 0.33).lerp(V(-0.03, my, mz), k), { f: V(0.6, 0.45 * k, 0.5 - k * 0.8), n: V(0, -1 + k * 0.7, -k), grip: 0.55 });
  if (bread) {
    bread.position.set(hold.x - 0.07, hold.y + 0.03, hold.z + 0.05);
    bread.rotation.set(0, 0.5, 0);
  }
}
export type { Home };
