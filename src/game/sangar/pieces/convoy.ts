import type { Person } from '../../../actors/person';
import { combat } from '../../../combat';
import { GunTruck, type Fate } from '../../../combat/truck';
import type { Pair } from '../../../core/read';
import type { V3, Vehicle } from '../../../core/types';
import type { Car, Ctx } from '../../../vehicles/car';
import { Path } from '../../../vehicles/roads';
import { BASE, SPECS, type Look } from '../../../vehicles/specs';
import { Street } from '../../life/kabul/chase/street';
import { Ways, type Way } from '../../life/kabul/chase/ways';
import { Wheel, clamp } from '../../life/kabul/chase/wheel';
import type { Run } from '../../run';
import { flat, V } from '../noise';
import { convoySounds } from './money_truck';
/** One of its cars, from the front to the back. */
export interface Member {
  id: string;
  /** 'gun': a pickup of the Dark Army with a heavy gun and its man; else the look of a vehicle, 'armored' for the armoured truck, 'cruiser' for the black armoured car (after `await g.vehicles.need(['cruiser'])`) */ kind: 'gun' | Look;
  /** the player drives it, and the ones behind him follow wherever he goes */ mine?: boolean;
  /** one that stands there already, with the health it has; it stays when the convoy goes */ car?: Vehicle;
  color?: number;
  health?: number;
  /** the sign over a gun pickup; null, as it is when left out: none */ name?: Pair | null;
  /** the man behind the gun */ look?: number;
}
export interface ConvoyOpts {
  cars: Member[];
  /** Places it goes through, from the first to the last: [x, z], with a 1 behind them over the flyover there. Or a way made before. Not needed when the player drives the first car. */ way?: [x: number, z: number, deck?: 0 | 1][] | Way;
  /** another number, other streets */ seed?: number;
  /** metres along the way where the first car stands */ at?: number;
  /** m/s it does not go beyond */ pace?: number;
  /** metres of air between two standing cars */ gap?: number;
  /** keeps the traffic on its way and lets it pull over. Only for one convoy at a time, and only where there is traffic */ street?: boolean;
}
/** stand: it waits for `go`. drive: as planned. held: something has stood before it for a while. alarm: they know that somebody is after them. there: at the end of its way. lost: the first car, or the one it guards, is gone. */
export type State = 'stand' | 'drive' | 'held' | 'alarm' | 'there' | 'lost';
export interface Driven {
  id: string;
  car: Car;
  wheel: Wheel | null;
  gun: GunTruck | null;
  mine: boolean;
  /** given: it was there before */ given: boolean;
  /** it does not count any more: burnt, without a driver, or let go */ out: boolean;
  /** seconds without getting on though it wants to */ stood: number;
}
const { max, min, abs, hypot } = Math,
  PACE = 12.5,
  GAP = 4.5,
  /** the first waits for the last from so many metres of air, and stands at so many */ WAIT = [26, 62],
  /** seconds: a horn, a word to the mission, the guns */ PATIENCE = { horn: 2.5, held: 5, guns: 10 };
/** What the heavy guns have to shoot off one of them on a whole drive. */
export const HEALTH: Partial<Record<Look, number>> = { armored: 2600, cruiser: 2400 };
const o = [0, 0, 0, 0, 0, 0, 0],
  pr = [0, 0];
/** What is no part of the traffic stands there on purpose: the player's car, one the mission put there, a wreck. */
const strange = (q: unknown): q is Car => !!q && typeof q === 'object' && 'spec' in q && !(q as Car).traffic;
/** The track of a car driven by the player. Whoever follows him drives where he drove, not where a plan says. */
class Track {
  private p: [number, number, number][] = [];
  /** metres beside it that one may use */ wide = 2.6;
  /** grows with each new point */ n = 0;
  /** before: how one gets to him, from where the follower is */
  constructor(
    private c: Car,
    private deck: (p: V3) => boolean,
    before: number[][],
  ) {
    for (const [x, z, k] of before) this.p.push([x, z, k ?? 0]);
    this.p.push([c.position.x, c.position.z, deck(c.position) ? 1 : 0]);
  }
  tick() {
    const q = this.c.position,
      e = this.p[this.p.length - 1],
      d = hypot(q.x - e[0], q.z - e[1]);
    if (d < 2.5 || (q.x - e[0]) * this.c.fwd.x + (q.z - e[1]) * this.c.fwd.z < 0) return;
    this.p.push([q.x, q.z, this.deck(q) ? 1 : 0]);
    if (this.p.length > 260) this.p.splice(0, 40);
    this.n++;
  }
  way(): Way {
    /* his little swerves are no corners to brake for */ const l = this.p.map((q) => [...q]);
    for (let t = 0; t < 8; t++)
      for (const k of [0, 1]) {
        let p = l[0][k];
        for (let i = 1; i < l.length - 1; i++) {
          const c = l[i][k];
          l[i][k] = (p + 2 * c + l[i + 1][k]) / 4;
          p = c;
        }
      }
    const path = new Path(
        l.map(([x, z, k]) => [x, z, 4, 24, 1, k]),
        0,
        5,
        4,
      ),
      n = Math.ceil(path.len / 2.5) + 1,
      all = (v: number) => new Float32Array(n).fill(v);
    return { path, left: all(-this.wide), right: all(this.wide), home: all(0), forks: [], bridge: [0, 0], lanes: [], edges: [], on: all(0) };
  }
}
/**
 * Cars that belong together and stay together on a way through the traffic: the money truck between two gun pickups, or any others, with the player at one of the wheels if wanted.
 * The first keeps to its pace and waits for the last; the others keep their distance and close up when one is held. What stands in their way is hooted at, told to the mission (`onHeld`), and after ten seconds the guns look for who did it (`alarm`).
 */
export class Convoy {
  readonly cars: Driven[] = [];
  way: Way | null = null;
  state: State = 'stand';
  /** m/s it does not go beyond; may change while it drives */ pace: number;
  gap: number;
  /** false: nothing that stands in the way makes them reach for the guns */ touchy = true;
  /** Something stands before it since five seconds; `by`: a car that is no part of the traffic, or null */ onHeld: (by: Vehicle | null, car: Driven) => void = () => {};
  /** the way is free again */ onFree: () => void = () => {};
  /** They know that somebody is after them. Once, until `calm()` */ onAlarm: (why: 'shut' | 'shots' | 'knock' | 'told', at: V3) => void = () => {};
  /** a car is burnt, its gunner has fallen or its driver is out */ onLost: (car: Driven, how: Fate | 'out') => void = () => {};
  onThere: () => void = () => {};
  private g;
  private x: Ctx;
  private street: Street | null = null;
  private lead: Wheel | null = null;
  private track: Track | null = null;
  private seen = -1;
  private t = 0;
  private told = false;
  private knocks = 0;
  private horn = 0;
  private below = 4;
  private ended = false;
  constructor(
    private m: Run,
    private opt: ConvoyOpts,
  ) {
    const g = (this.g = m.g);
    this.x = (g.vehicles as unknown as { ctx: Ctx }).ctx;
    this.pace = opt.pace ?? PACE;
    this.gap = opt.gap ?? GAP;
    convoySounds(m);
    if (opt.way) this.way = Array.isArray(opt.way) ? new Ways(this.x.roads, g.world.roads, g.world.nodes).through(opt.way, opt.seed ?? 1) : opt.way;
    if (!this.way && !opt.cars[0].mine) throw new Error('no way for the convoy');
    let s = opt.at ?? 30 * opt.cars.length;
    opt.cars.forEach((q, i) => {
      const d = this.make(q, s);
      this.cars.push(d);
      s -= d.car.model.hl + this.gap + 1 + (opt.cars[i + 1] ? this.half(opt.cars[i + 1]) : 0);
    });
    const first = this.cars[0];
    if (first.mine) {
      const behind = this.cars.slice(1).map(({ car: { position: a } }) => [a.x, a.z, this.up(a) ? 1 : 0]),
        { position: a, fwd: f } = first.car;
      /* out of a yard they leave one after the other, each through the places of those before it */ this.track = new Track(first.car, this.up, behind.length ? behind.reverse() : [[a.x - f.x * 9, a.z - f.z * 9]]);
      this.track.wide = 3.4;
      this.way = this.track.way();
    }
    for (const d of this.cars) if (!d.mine) this.seat(d);
    m.each((dt) => this.update(dt), true);
    m.after(() => this.end());
    m.after(
      combat(g).onNoise((at, loud, by) => {
        if (by && by.side !== 'them' && by.side !== 'none' && this.guns.length && this.cars.some((d) => !d.out && flat(at, d.car.position) < min(loud, 70))) this.alarm('shots', at);
      }),
    );
    m.on('vehicle:hit', ({ a, b, power }) => {
      const P = g.player.vehicle;
      if (!P || (a !== P && b !== P) || power < 1.5 || !this.guns.length) return;
      if (!this.cars.some((d) => !d.mine && !d.out && (d.car === a || d.car === b))) return;
      /* one scratch happens in this traffic */ if ((this.knocks += power > 5 ? 2 : 1) >= 2) this.alarm('knock', P.position);
    });
  }
  private up = (p: V3) => !!this.g.world.onDeck(p.x, p.z, p.y);
  private half(q: Member) {
    if (q.car) return (q.car as Car).model.hl;
    return SPECS[q.kind === 'gun' ? 'hilux' : q.kind].size[2] / 2;
  }
  private make(q: Member, s: number): Driven {
    const g = this.g,
      given = !!q.car;
    let gun: GunTruck | null = null,
      car = q.car as Car | undefined;
    if (!car) {
      const W = this.way;
      if (!W) throw new Error(`${q.id} has no place to stand: give its car`);
      W.path.at(max(1, s), o, W.home[clamp(Math.round(s / 2.5), 0, W.home.length - 1)]);
      const [x, z] = o,
        yaw = Math.atan2(o[2], o[3]),
        y = (o[6] ? g.world.decks?.at(x, z, 2)?.y : undefined) ?? g.world.heightAt(x, z);
      if (q.kind === 'gun') {
        gun = new GunTruck(this.m, {
          from: { x, z },
          id: q.id,
          health: q.health ?? 420,
          name: q.name ?? null,
          gunner: { model: this.cars.length % 2 ? 'looter_b' : 'looter_a', look: q.look ?? 52 + this.cars.length },
          chase: true,
          onDone: (f) => this.lose(d, f),
        });
        /* nothing happens yet: he watches, and does not aim at anybody */ gun.still = true;
        car = gun.car as Car;
      } else {
        const kind = BASE[q.kind];
        car = this.m.car(q.id, kind, { x, y, z, yaw }, { look: q.kind, color: q.color, health: q.health ?? HEALTH[q.kind], locked: !q.mine }) as Car;
      }
      for (const c of [...this.x.list]) if (c.traffic && c.position.distanceTo(car.position) > 0.01 && hypot(c.position.x - x, c.position.z - z) < 12) c.remove();
      car.place(x, z, yaw, y);
    }
    car.story = true;
    this.room(car);
    const d: Driven = { id: q.id, car, wheel: null, gun, mine: !!q.mine, given, out: false, stood: 0 };
    return d;
  }
  /** Whoever stood where the car now is stands beside it. */
  private room(c: Car) {
    for (const p of this.g.npcs.list as unknown as Person[]) {
      const x = p.position.x - c.position.x,
        z = p.position.z - c.position.z,
        f = x * c.fwd.x + z * c.fwd.z,
        l = x * c.left.x + z * c.left.z,
        by = c.model.hw + 1.3 - abs(l);
      if (by <= 0 || abs(f) > c.model.hl + 1.5 || p.down || p.seated || p.aboard || abs(p.position.y - c.position.y) > 2.5) continue;
      const k = by * (Math.sign(l) || 1);
      p.stands(V(p.position.x + c.left.x * k, p.position.y, p.position.z + c.left.z * k), p.yaw);
    }
  }
  /** Somebody sits down at its wheel. */
  private seat(d: Driven) {
    d.car.driver = 'ai';
    d.wheel = new Wheel(d.car, this.x, this.way!);
    d.wheel.most = 0;
    d.wheel.calm = 2.4;
    d.wheel.meek = true;
    /* people step aside before every one of them */ this.helpers.set(d.car, new Street(this.x, this.way!, d.wheel, d.car));
  }
  get guns() {
    return this.cars.filter((d) => d.gun && !d.gun.fate).map((d) => d.gun!);
  }
  get(id: string) {
    return this.cars.find((d) => d.id === id);
  }
  private get on() {
    return this.cars.filter((d) => !d.out);
  }
  /** Metres along the way, of the first car. */
  get s() {
    const d = this.on[0];
    return d ? this.along(d) : 0;
  }
  /** Metres from the nose of the first to the tail of the last. */
  get long() {
    const l = this.on;
    return l.length ? this.along(l[0]) - this.along(l[l.length - 1]) + l[0].car.model.hl + l[l.length - 1].car.model.hl : 0;
  }
  private along(d: Driven) {
    return d.wheel ? d.wheel.s : d.mine && this.track ? this.way!.path.len : this.way!.path.project(d.car.position.x, d.car.position.z, 0, 1e9, pr);
  }
  /** Air between a car and the one before it. */
  private air(a: Driven, b: Driven) {
    return this.along(a) - this.along(b) - a.car.model.hl - b.car.model.hl;
  }
  go() {
    if (this.state !== 'stand') return;
    this.state = 'drive';
  }
  /** All of them stop where they are, until `go`. */
  stop() {
    if (this.state !== 'there' && this.state !== 'lost') this.state = 'stand';
  }
  /** They know it: the guns look for somebody, and the cars close up and hurry. */
  alarm(why: 'shut' | 'shots' | 'knock' | 'told', at: V3 = this.g.player.position) {
    const fresh = this.state !== 'alarm';
    for (const q of this.guns) {
      q.still = false;
      q.learn(at, why === 'shots' ? 0.1 : 0);
    }
    if (!fresh || this.state === 'lost') return;
    if (this.state !== 'there') this.state = 'alarm';
    this.onAlarm(why, at);
  }
  /** They have seen nobody, and go on as before. */
  calm() {
    this.knocks = 0;
    for (const q of this.guns) q.still = true;
    if (this.state === 'alarm') this.state = 'drive';
  }
  /** Another way from where it is now, through these places. False: there is none, and it keeps the old one. The place to turn off has to lie before the first car. */
  another(through: [x: number, z: number, deck?: 0 | 1][], seed = 1) {
    const f = this.on[0];
    if (!f?.wheel || !this.way) return false;
    const e = this.way.edges[this.way.on[Math.round(f.wheel.s / 2.5)]],
      n = e && this.g.world.nodes[this.x.roads.other(e)],
      b = n && new Ways(this.x.roads, this.g.world.roads, this.g.world.nodes).through([[n[0], n[2]], ...through], seed);
    if (!b) return false;
    /* the streets they stand in stay the beginning of the new way */ const k = this.way.edges.indexOf(e),
      w = new Ways(this.x.roads, this.g.world.roads, this.g.world.nodes).lay([...this.way.edges.slice(max(0, k - 2), k + 1), ...b.edges]);
    this.way = w;
    for (const d of this.on) if (d.wheel) this.onto(d.wheel, w, d.car);
    this.lead = null;
    return true;
  }
  private onto(w: Wheel, way: Way, c: Car) {
    w.way = way;
    const h = this.helpers.get(c);
    if (h) h.way = way;
    w.s = max(0, way.path.project(c.position.x, c.position.z, 0, 1e9, pr));
    w.lat = pr[0];
    w.done = false;
  }
  /** Its driver is gone: the car stands there for anybody. */
  free(id: string) {
    const d = this.get(id);
    if (!d || d.out) return null;
    const c = d.car;
    c.setAi(null);
    (c as unknown as { locked: boolean }).locked = false;
    d.wheel = null;
    this.lose(d, 'out');
    return c as Vehicle;
  }
  private prey: { car: Car; track: Track; seen: number; pack: Driven[]; more: Car[] } | null = null;
  /** The pickups leave the others and go after this car, in its track and with their guns; the first one close, the next further back. Where it stops they stop and rake it. `more`: the cars that go with it; then they hang on to the last of them and shoot at the nearest, else they push up to the one. */
  hunt(v: Vehicle, more: Vehicle[] = []) {
    const car = v as Car,
      pack = this.cars.filter((d) => d.gun && !d.gun.fate && !d.out && d.wheel);
    if (!pack.length) return false;
    const L = this.way!.path,
      me = pack[pack.length - 1],
      p = car.position,
      a = this.along(me),
      b = L.project(p.x, p.z, a, 400, pr),
      before: number[][] = [];
    /* along their own way if he is on it, else by the shortest streets */ if (pr[1] < 16 && b > a) for (let s = a; s < b - 3; s += 3) before.push((L.at(s, o), [o[0], o[1], o[6]]));
    else before.push([me.car.position.x, me.car.position.z, this.up(me.car.position) ? 1 : 0], ...this.x.roads.route(me.car.position.x, me.car.position.z, p.x, p.z, me.car.position.y, p.y).map(([X, Z, k]) => [X, Z, k ?? 0]));
    const track = new Track(car, this.up, before);
    track.wide = 4.2;
    this.prey = { car, track, seen: track.n, pack, more: more as Car[] };
    const w = track.way();
    for (const d of pack) {
      d.out = true;
      d.gun!.still = false;
      d.gun!.prey = [v, ...more];
      d.wheel!.lures = [];
      this.onto(d.wheel!, w, d.car);
    }
    return true;
  }
  private chase() {
    const q = this.prey!,
      me = q.car;
    q.track.tick();
    if (q.track.n > q.seen + 3) {
      q.seen = q.track.n;
      const w = q.track.way();
      for (const d of q.pack) if (d.wheel) this.onto(d.wheel, w, d.car);
    }
    /* where the others are on the track, seen from its end */ const on = q.more.filter((c) => !c.dead).map((c) => {
      const L = q.pack.find((d) => d.wheel)?.wheel!.way.path;
      return L ? L.len - L.project(c.position.x, c.position.z, 0, 1e9, pr) : 0;
    });
    q.pack.forEach((d, i) => {
      const w = d.wheel;
      if (!w) return;
      if (d.car.dead || d.car.brain !== (w as unknown)) return void (d.wheel = null);
      const left = w.way.path.len - w.s,
        last = max(0, ...on.filter((k) => k < left - 2)),
        air = left - last - me.model.hl - d.car.model.hl,
        want = 9 + i * 11;
      w.calm = 0.8;
      w.haste = 1.3;
      w.done = false;
      w.most = d.gun!.fate ? 0 : clamp(max(0, me.speed, last ? 6 : 0) + (air - want) * 0.5, 0, 25);
    });
  }
  private lose(d: Driven, how: Fate | 'out') {
    if (d.out) return;
    d.out = true;
    if (how === 'gunner') {
      /* the driver still keeps with the others */ d.out = false;
    } else if (d.wheel) {
      d.wheel.most = 0;
      d.wheel.over = true;
    }
    this.onLost(d, how);
    if (how !== 'gunner' && (!d.gun || !this.on.length) && this.state !== 'there') {
      this.state = 'lost';
      for (const q of this.on) if (q.wheel) q.wheel.most = 0;
    }
  }
  private update(dt: number) {
    if (dt <= 0 || this.ended) return;
    this.track?.tick();
    for (const d of this.cars) if (!d.out && !d.mine && d.wheel && d.car.brain !== (d.wheel as unknown)) this.lose(d, 'out');
    if (this.street && this.state !== 'stand' && this.state !== 'lost') this.street.tick(dt);
    for (const d of this.cars) if (!d.mine && d.wheel && !d.car.gone && abs(d.car.speed) > 1) this.guard(d.car);
    this.jam(dt);
    if ((this.t += dt) < 0.1) return;
    const T = this.t;
    this.t = 0;
    if (this.track && this.track.n > this.seen + 3) {
      this.seen = this.track.n;
      const w = (this.way = this.track.way());
      for (const d of this.on) if (d.wheel) this.onto(d.wheel, w, d.car);
    }
    for (const d of this.cars) if (!d.out && d.car.dead) this.lose(d, 'burnt');
    if (this.prey) this.chase();
    /* whoever comes after the player is not left behind in a knot of cars */ for (const d of [...(this.track ? this.on : []), ...(this.prey?.pack ?? [])]) {
      const w = d.wheel;
      /* what drives before them goes to the side */ const b = (w?.blocker as Car | null)?.brain as { mode?: string; dodge?: number } | null | undefined;
      if (b?.mode === 'traffic') b.dodge = max(b.dodge ?? 0, 1.7);
      if (w) this.helpers.get(d.car)?.loose(d.car, 0, w.most > 3 && !(w.blocker && !(w.blocker as Car).traffic), T);
    }
    this.steer();
    if (this.state !== 'stand' && this.state !== 'there' && this.state !== 'lost') this.watch(T);
  }
  private helpers = new Map<Car, Street>();
  /** Nobody is run over. */
  private guard(c: Car) {
    this.helpers.get(c)?.guard(c);
  }
  /** How fast each may go: the first waits for those behind, the others keep their distance. */
  private steer() {
    const l = this.on,
      wild = this.state === 'alarm',
      still = this.state === 'stand' || this.state === 'there' || this.state === 'lost',
      gap = wild ? this.gap * 0.7 : this.gap;
    let wait = 1;
    for (let i = l.length - 1; i >= 0; i--) {
      const d = l[i],
        w = d.wheel;
      if (i < l.length - 1) wait = min(wait, clamp(1 - (this.air(d, l[i + 1]) - WAIT[0]) / (WAIT[1] - WAIT[0]), 0, 1));
      if (!w) continue;
      w.calm = wild ? 0.8 : 2.4;
      if (still) {
        w.most = 0;
        continue;
      }
      const top = d.car.spec.top * 0.95,
        pace = min(top, this.pace * (wild ? 1.35 : 1));
      if (!i) {
        if (this.opt.street && this.lead !== w) this.street = new Street(this.x, this.way!, (this.lead = w), d.car);
        w.lures = [];
        w.haste = wild ? 1 : 0.82;
        w.most = pace * wait;
        if (w.done || w.s > this.way!.path.len - 14) this.arrive();
        continue;
      }
      const a = l[i - 1],
        v = max(0, a.car.speed),
        air = this.air(a, d),
        want = gap + v * (wild ? 0.3 : 0.5);
      /* out of sight and on rails he makes up for what he lost */ w.haste = air > want + 8 ? (d.car.kin ? clamp(1.25 + (air - 30) / 60, 1.25, 2.2) : 1.25) : 1;
      w.most = clamp(v + (air - want) * 0.45, 0, min(top, max(pace * 1.45, v + 8))) * (air > WAIT[0] ? 1 : max(0.35, wait));
      if (air < 1.2) w.most = 0;
      /* close behind him, in his track */ w.lures = a.wheel && air < 26 ? [{ s: w.s + 8, lat: a.wheel.lat }] : [];
    }
  }
  private arrive() {
    if (this.state === 'there') return;
    this.state = 'there';
    this.onThere();
  }
  /** Who stands in the way, and what they do about it. */
  private watch(T: number) {
    let worst: Driven | null = null;
    for (const d of this.on) {
      const w = d.wheel;
      if (!w) continue;
      const by = w.blocker,
        mate = this.on.some((q) => q.car === by),
        wants = w.most > 1.5;
      d.stood = wants && !mate && abs(d.car.speed) < 0.8 ? d.stood + T : max(0, d.stood - T * (abs(d.car.speed) > 2 ? 4 : 0.5));
      if (strange(by) && !mate) {
        /* through the traffic they squeeze somehow, but not through what was put there */ w.idle = 0;
        (w as unknown as { from: [number, number] }).from[1] = 0;
        w.ghost = min(w.ghost, 0);
      }
      if (!worst || d.stood > worst.stood) worst = d;
    }
    const d = worst;
    if (!d) return;
    const by = d.wheel!.blocker,
      who = strange(by) && !this.on.some((q) => q.car === by) ? by : null;
    if (d.stood > PATIENCE.horn && (this.horn -= T) <= 0) {
      this.horn = this.state === 'alarm' ? 1 : 2.2 + Math.random() * 2;
      d.car.horn();
    }
    if (d.stood > PATIENCE.held && !this.told) {
      this.told = true;
      if (this.state === 'drive') this.state = 'held';
      this.onHeld(who, d);
    } else if (this.told && d.stood < 0.5) {
      this.told = false;
      if (this.state === 'held') this.state = 'drive';
      this.onFree();
    }
    if (who && this.touchy && d.stood > PATIENCE.guns && this.state !== 'alarm' && this.guns.length) this.alarm('shut', who.position);
  }
  /** Horns from under the flyover: more of them the longer it is held up there. */
  private jam(dt: number) {
    const W = this.way,
      me = this.g.player.position;
    if (!W || !(W.bridge[1] > 0) || (this.below -= dt) > 0) return;
    const [a, b] = W.bridge,
      s = W.path.project(me.x, me.z, 0, 1e9, pr);
    this.below = 1;
    if (pr[1] > 60 || s < a - 40 || s > b + 40) return;
    const up = this.on.some((d) => this.along(d) > a && this.along(d) < b),
      held = up ? max(...this.on.map((d) => d.stood)) : 0;
    this.below = (held > 4 ? 1.1 : 3.4) * (0.6 + Math.random() * 1.1);
    W.path.at(clamp(s + (Math.random() - 0.5) * 150, a, b), o, (Math.random() - 0.5) * 34);
    this.g.audio.play('jam_below', { pos: V(o[0], this.g.world.heightAt(o[0], o[1]) + 1, o[1]), vol: (0.5 + 0.5 * min(1, held / 12)) * (0.7 + Math.random() * 0.3), rate: 0.86 + Math.random() * 0.24 });
  }
  /** Takes it off the street. Cars that were there before, and the one he drives, stay. */
  end() {
    if (this.ended) return;
    this.ended = true;
    for (const d of this.cars) {
      if (d.gun) d.gun.remove();
      else if (d.given || this.g.player.vehicle === d.car) {
        if (d.wheel) d.car.setAi(null);
      } else d.car.remove();
    }
  }
}
/** From the money changers near Mandawi to the west of the city, over the flyover of Kote Sangi: along the river side past Deh Mazang, and another time by the long straight road. About 9 km; the flyover begins after about 7.5. */
export const MONEY_WAYS: [x: number, z: number, deck?: 0 | 1][][] = [
  [[4554, 1101], [760, 490], [-1170, 587], [-1280, 1240, 1], [-2040, 2088]],
  [[4554, 1101], [-1170, 587], [-1280, 1240, 1], [-2040, 2088]],
];
/** Where five armoured cars stand one behind the other in the car park of the Taj Continental, the first with its nose to the open gate: [x, z, yaw]. Clear of walls, light trees and the guests' cars. */
export const TAJ_FIVE: [x: number, z: number, yaw: number][] = [1109, 1102.7, 1096.4, 1090.1, 1083.8].map((x) => [x, -1577, Math.PI / 2]);
