import { digits, en, fa, type Pair } from '../../core/read';
import * as THREE from 'three';
import type { Game, V3 } from '../../core/types';
import type { Hero } from '../../actors/player';
import type { Rig } from '../../actors/rig';
import { shared } from '../../actors/shared';
import { inArea, TESTERS, WORK } from '../../core/testers';
import type { Hud } from '../../ui/index';
import { RAPIER, SOLID, groups } from '../../core/physics';
import { ditchCells, ditchKey } from '../../world/ground';
import type { Save } from '../free';
import type { Day } from '../../actors/day';
import type { Spot } from '../kit';
import type { Act } from './act';
import { Hands, V, clamp, ease, palmAt } from './hands';
import { GOODS } from './goods';
import { item, mesh, naanGeo, naanMat } from './things';
import { BolaniStall, FruitCart, Tea } from './food';
import { Bakery } from './bakery';
import { races } from '../race';
import { Football } from './football';
import { Gate, Hoe, Reap } from './farm';
import { Donkey } from './donkey';
import { KiteFly } from './kite';
import { Minivan, Porter } from './porter';
import { Bed, Herd, Listen, Sit } from './quiet';
import { cushions } from './guest';
import { Views } from './views';
import { Loom, Pakhsa, Sorting, Tyre } from './craft';
import { Knock, Pump, Scope, Seat } from './small';
import { Slope } from './slope';
import { Marbles, Parcels, Tour } from './town';
import { Guide } from './guide';
import { Envelope, Photographer } from './old';
import { housesBy, inside, treesBy } from './far/land';
import { farJobs } from './far';
import { meetings } from './meet';
import { ClothesShop } from '../own/clothes';
import { Deed, HomeBed, Wardrobe } from '../own/home';
import { Seller, Wheels, Workshop } from '../own/wheels';
import { Market, POSTS } from '../own/market';
import { warmth } from '../own/list';
import { Along } from './gorgak';
import { FIRST } from '../../actors/outfits';
import { heroFile } from '../../actors/jan';
import { Trade } from '../own/trade';
import { Cellar, earn, HomeYard } from '../own/yard';
const NONE = new Set<string>();
interface Meal {
  id: string;
  o: THREE.Object3D;
  bit: THREE.Object3D | null;
  t: number;
  n: number;
  of: number;
  tilt?: number;
  bitten?: boolean;
}
/** Things to do between missions: which exist, which one is being done, the bag, energy and friends. */
export class Life {
  on = false;
  cur: Act | null = null;
  acts: Act[] = [];
  hands = new Hands();
  private meal: Meal | null = null;
  private from: { x: number; y: number; z: number; yaw: number; t: number } | null = null;
  private t = 0;
  /** places that the player has come near, the nearest last: one is built in each picture, or a car that drives by would halt */ private soon: [
    number,
    Act,
  ][] = [];
  private low = false;
  private off: boolean;
  private sit!: Sit;
  views: Views | null = null;
  guide: Guide | null = null;
  readonly old = new Envelope(this);
  wheels: Wheels;
  market: Market;
  /** Gorgak and Sohrab at his side */ pack: Along;
  constructor(
    public g: Game,
    public save: Save,
    public store: () => void,
  ) {
    this.off = g.q.get('life') === '0';
    this.wheels = new Wheels(g, save, store);
    this.pack = new Along(this);
    this.market = new Market(
      () => (save.own ??= {}),
      () => g.sky.cal.phase,
    );
  }
  get hero() {
    return this.g.player as unknown as Hero;
  }
  get ui() {
    return this.g.ui as unknown as Hud;
  }
  get bag() {
    return (this.save.bag ??= {});
  }
  get log() {
    return (this.save.log ??= {});
  }
  get friends() {
    return (this.save.friends ??= {});
  }
  get energy() {
    return this.save.energy ?? 80;
  }
  /** Guide book pages that are open. */ get book() {
    return this.guide?.got ?? NONE;
  }
  /** Taxi work and other jobs of free roam come first. */ blocked = () => false;
  init() {
    if (this.off) return;
    const g = this.g;
    this.acts = [
      new FruitCart(this),
      new BolaniStall(this),
      new Tea(this),
      new Bakery(this),
      new Football(this),
      ...races(this),
      new Slope(this),
      new Hoe(this),
      new Gate(this),
      new Reap(this),
      new Donkey(this),
      new KiteFly(this),
      new Porter(this),
      new Minivan(this),
      new Bed(
        this,
        {
          id: 'home',
          title: 'Sleep at home',
          dari: 'خو در خانه',
          icon: 'seat',
          note: ['Rest an hour or sleep until morning.', 'یک ساعت دم بگیر یا تا صبح خو شو.'],
        },
        'home',
        [60, -232],
        0,
      ),
      new Bed(
        this,
        {
          id: 'guest',
          title: 'The guest room',
          dari: 'مهمان‌خانه',
          icon: 'seat',
          note: ['A mattress and a quiet night for 100 afghani.', 'یک توشک و یک شب آرام به ۱۰۰ افغانی.'],
        },
        'house_guest_seat',
        [260, -189],
        100,
      ),
      new Listen(this),
      new Herd(this),
      new Tour(this),
      new Sorting(this),
      new Marbles(this),
      new Loom(this),
      new Pakhsa(this),
      new Tyre(this),
      new Parcels(this),
      new Photographer(this, this.old),
      new ClothesShop(this),
      new Seller(this),
      new Workshop(this),
      new Deed(this),
      new HomeBed(this),
      new Wardrobe(this),
      ...POSTS.map((p) => new Trade(this, p)),
      new HomeYard(this),
      new Cellar(this),
      ...cushions(this),
      new Seat(this, 'seat_yurt', [-548, 292], Math.PI),
      new Seat(this, 'seat_park', [140, 392]),
      new Seat(this, 'seat_river', [-262, -90]),
      new Seat(this, 'seat_cliff', [-330, -640], Math.PI),
      new Seat(this, 'seat_ghol', [736, 752], 0),
      new Seat(this, 'seat_field', [619, 492]),
      new Seat(this, 'seat_bazaar', [262, -262]),
      new Pump(this, 'pump_home', [64, -204]),
      new Pump(this, 'pump_west', [-150, -64]),
      new Pump(this, 'pump_uni', [560, -640]),
      new Scope(this, 'scope_cliff', [-400, -650], [-217, -950, 28]),
      new Scope(this, 'scope_yurt', [-560, 300], [-1004, -716, 36]),
      ...farJobs(this),
      ...meetings(this),
      this.pack.house,
    ].filter((a) => !TESTERS || a.small || WORK.includes(a.info.id));
    this.knock = new Knock(this);
    this.sit = new Sit(this);
    this.views = new Views(this);
    this.guide = new Guide(this);
    for (const a of this.acts)
      g.interact.add({
        id: 'life-' + a.info.id,
        pos: () => a.w(0, 0, 0, _i),
        r: a.r,
        get label() {
          return a.label();
        },
        priority: 2,
        enabled: () => this.on && !!a.root && !this.cur && !this.meal && !g.player.vehicle && !this.blocked() && a.can(),
        run: () => this.start(a),
      } as never);
    // A closed place says when it opens.
    for (const a of this.acts)
      if (!a.small)
        g.interact.add({
          id: 'shut-' + a.info.id,
          pos: () => a.w(0, 0, 0, _i),
          r: Math.min(a.r, 4),
          get label() {
            const w = a.why();
            return [`${a.info.title}: ${en(w).replace(/^./, (c) => c.toLowerCase())}`, `${a.info.dari}: ${fa(w)}`] as Pair;
          },
          priority: -1,
          enabled: () => this.on && !this.cur && !this.meal && !g.player.vehicle && !this.blocked() && !a.absent && !!a.why(),
          run: () => {
            const t = a.why();
            if (t) g.ui.toast([a.info.title, a.info.dari], [t[0] + '.', t[1] + '.']);
          },
        } as never);
    {
      const w = this.acts.find((a) => a instanceof Workshop) as Workshop | undefined;
      if (w) g.interact.add({
        id: 'life-workshop-car',
        pos: () => w.middle,
        r: 9,
        label: ['Workshop: repairs and paint', 'ورکشاپ: ترمیم و رنگ'],
        priority: 2,
        enabled: () => this.on && !!w.root && !this.cur && !this.blocked() && !!g.player.vehicle && Math.abs(g.player.vehicle.speed) < 2 && w.can(),
        run: () => this.start(w),
      });
    }
    for (const t of this.acts)
      if (t instanceof Trade)
        g.interact.add({
          id: `life-${t.info.id}-car`,
          pos: () => t.w(0, 0, -1.5, _i),
          r: 10,
          label: ['Buy and sell by the bag', 'خرید و فروش به بوجی'],
          priority: 2,
          enabled: () => this.on && !!t.root && !this.cur && !this.blocked() && !!this.wheels.driven && Math.abs(g.player.vehicle!.speed) < 1.5 && t.can(),
          run: () => this.start(t),
        });
    {
      const d = this.acts.find((a) => a instanceof Donkey) as Donkey;
      g.interact.add({
        id: 'life-donkey-again',
        pos: () => d.pos,
        r: 2.2,
        label: ['Take the donkey again', 'خر را باز بگیر'],
        priority: 2,
        enabled: () => this.on && !!d.root && d.left && !this.cur && !this.meal && !g.player.vehicle && !this.blocked() && d.can(),
        run: () => this.start(d),
      });
    }
    // While an activity runs, E belongs to it: no car door, no other prompt. F still gets into a car.
    g.interact.add({
      id: 'life-busy',
      pos: () => {
        const p = g.player.position,
          y = g.player.yaw;
        return _i.set(p.x + Math.sin(y), p.y + 1, p.z + Math.cos(y));
      },
      r: 3,
      label: ['', ''],
      priority: 9,
      enabled: () => !!this.cur && (!this.cur.races || this.cur.sole) && !g.player.vehicle,
      run: () => {},
    });
    g.on('player:damage', ({ n }) => {
      const c = this.cur,
        again = g.time - this.ouch < 6;
      if (!c || c.races || this.riding) return;
      this.ouch = g.time;
      /* one small knock on the way is no reason to lose the work; a fight is */ if (n < 30 && !again && c.knocked()) return;
      this.stop();
      if (g.player.health > 0) g.ui.toast([c.info.title, c.info.dari], ['You are hurt. The work can wait.', 'افگار استی. کار منتظر است تا پس بیایی.']);
    });
    g.on('player:dead', () => {
      this.stop();
      this.endMeal();
    });
    g.on('vehicle:enter', () => {
      if (!this.cur?.rides) this.stop();
      this.endMeal();
    });
  }
  private ouch = -9;
  /** At work and driving at the same time. */
  private get riding() {
    return !!this.cur?.rides && !!this.g.player.vehicle;
  }
  enter() {
    if (this.off) return;
    this.on = true;
    for (const a of this.acts) a.spot ??= a.find();
    this.acts = this.acts.filter((a) => inArea(a.spot));
    this.wheels.enter();
    this.pack.enter();
    const d = this.day;
    d.start((this.save.faces ??= {}), (this.save.deeds ??= {}));
    d.changed = this.store;
    d.quiet = () => !!this.cur || !!this.meal || this.blocked();
    d.gift = () => {
      this.put('naan');
      this.g.ui.toast(['A gift', 'یک تحفه'], ['Fresh naan, in your bag.', 'نان گرم، در خریطه‌ات است.']);
    };
  }
  /** Cold uses up strength: nothing in summer, twice as fast on a winter day in thin clothes. */
  get chill() {
    const c = this.g.sky.look.cold;
    return c < 0.3 || this.g.player.vehicle ? 0 : Math.max(0, c - (this.g.player.who === 'roya' ? 0.8 : warmth({ ...FIRST, ...this.save.own?.wear }, heroFile(this.g.q) === 'jan')));
  }
  private chilled = 0;
  private froze = -1;
  private get day() {
    return (this.g.npcs as unknown as { ambient: { day: Day } }).ambient.day;
  }
  leave() {
    this.soon.length = 0;
    if (!this.off) this.day.end();
    this.stop();
    this.old.off();
    this.endMeal();
    if (this.on) this.wheels.leave();
    this.pack.leave();
    this.on = false;
    for (const a of this.acts) if (a.root) a.hide();
  }
  /** Places for the map and the journal. */
  /** Its line in the journal: whether it is closed, what is new, what it is. */
  private about(a: Act): Pair {
    const w = a.why(),
      n = a.news,
      i = a.info.note;
    return [(w ? w[0].split(',')[0] + '. ' : '') + n[0] + i[0], (w?.[1] ? w[1].split('،')[0] + '. ' : '') + (n[1] ?? '') + (i[1] ?? '')];
  }
  get list() {
    return this.acts
      .filter((a) => a.spot && !a.small && !a.absent)
      .map((a) => ({
        ...a.info,
        note: this.about(a),
        x: a.spot.x,
        z: a.spot.z,
        open: !a.why(),
        n: this.log[a.info.id]?.n ?? 0,
        best: a.record ?? this.log[a.info.id]?.best,
      }))
      .concat((this.views?.list.filter(inArea) ?? []) as never[]);
  }

  /** on his way to a seat */ private bound: { a: Act; t: number; to: NonNullable<Hero['guide']> } | null = null;
  /** True while he walks there. He may pull away, and if something is in his way he is glided the rest. */
  private goes(dt: number) {
    const b = this.bound,
      P = this.hero;
    if (!b) return false;
    b.t += dt;
    if (P.guide !== b.to || P.resist > 0.3 || !b.a.root) this.bound = null;
    else if (b.t > 3 || (Math.hypot(b.to.x - P.p.x, b.to.z - P.p.z) < 0.08 && Math.cos(b.to.yaw - P.yaw) > 0.98)) {
      this.start(b.a);
      this.bound = null;
    } else return true;
    if (P.guide === b.to) P.guide = null;
    return false;
  }
  start(a: Act) {
    if (this.cur || !this.on || !a.root || (this.bound && this.bound.a !== a)) return;
    const P = this.hero,
      p = P.position,
      s = a.stand;
    if (a.walks && !this.bound && P.state === 'foot' && !P.guide && Math.hypot(s.x - p.x, s.z - p.z) > 0.2) {
      this.bound = { a, t: 0, to: (P.guide = { x: s.x, z: s.z, yaw: s.yaw, hand: null, side: 0 }) };
      return;
    }
    this.endMeal();
    /* what somebody else was still saying */ this.g.ui.hush();
    this.cur = a;
    shared.engaged = true;
    P.peaceful = true;
    this.from = null;
    if (a.locks) {
      P.setControl(false);
      this.from = { x: p.x, y: p.y, z: p.z, yaw: P.yaw, t: 0 };
    }
    a.begin();
  }
  stop() {
    this.ending = false;
    const a = this.cur;
    if (!a) return;
    const P = this.hero;
    this.cur = null;
    this.g.input.use = '';
    shared.engaged = false;
    P.peaceful = false;
    this.from = null;
    try {
      a.end();
    } catch (e) {
      console.warn('activity', e);
    }
    this.ui.panel(null);
    if (P.camera.mode === 'cinematic') P.camera.release();
    void P.play(null);
    if (a.locks) P.setControl(true);
    this.store();
  }
  /** Ends it with the next picture, so that the key pressed now does not start it again. */
  finish() {
    this.ending = true;
  }
  private ending = false;
  /** Glides the camera to a fixed view and keeps it there until the activity ends or asks for another. */
  view(from: V3, look: V3, fov = 46, dur = 1) {
    const c = this.g.camera,
      d = c.getWorldDirection(new THREE.Vector3()).multiplyScalar(from.distanceTo(look)).add(c.position);
    const a = (v: V3): [number, number, number] => [v.x, v.y, v.z];
    void this.g.player.camera.cinematic([{ from: a(c.position), to: a(from), look: a(d), lookTo: a(look), fov: c.fov, fovTo: fov, dur, ease: 'inout' }], {
      hold: true,
    });
  }
  pay(n: number, why?: Pair) {
    if (n <= 0) return;
    this.save.money += Math.round(n);
    this.store();
    this.g.audio.play('ui_pay');
    if (why) this.g.ui.toast([`${Math.round(n)} afghani`, `${digits(Math.round(n))} افغانی`], why);
  }
  spend(n: number) {
    if (this.save.money < n) return false;
    this.save.money -= n;
    this.store();
    return true;
  }
  put(id: string, n = 1) {
    this.bag[id] = Math.max(0, (this.bag[id] ?? 0) + n);
    if (!this.bag[id]) delete this.bag[id];
    this.store();
  }
  rest(n: number) {
    this.save.energy = clamp(this.energy + n, 0, 100);
  }
  friend(name: string, n = 1) {
    this.friends[name] = Math.max(-3, Math.min(10, (this.friends[name] ?? 0) + n));
    this.store();
  }
  done(id: string, best?: number) {
    const l = (this.log[id] ??= { n: 0 });
    l.n++;
    if (best !== undefined) l.best = Math.max(l.best ?? 0, best);
    this.store();
  }

  /** Eats or drinks something from the bag, standing or walking. */
  eat(id: string) {
    const q = GOODS[id];
    if (!q?.food || !this.bag[id] || this.meal || this.g.player.vehicle || this.cur || this.g.player.state !== 'foot') return false;
    this.put(id, -1);
    const o = item(id);
    if (q.shape === 'bottle') o.children[1].visible = false;
    /* the cap is off */ this.g.scene.add(o);
    this.g.engine.adopt(o);
    let bit: THREE.Object3D | null = null;
    if (q.shape === 'naan') {
      bit = mesh(naanGeo(), naanMat());
      bit.scale.set(0.24, 0.8, 0.13);
      bit.visible = false;
      this.g.scene.add(bit);
      this.g.engine.adopt(bit);
    }
    this.meal = { id, o, bit, t: 0, n: 0, of: q.shape === 'fruit' ? 3 : q.drink ? 3 : 4 };
    shared.engaged = true;
    this.hero.peaceful = true;
    return true;
  }
  get eating() {
    return this.meal?.id ?? null;
  }
  private endMeal() {
    const m = this.meal;
    if (!m) return;
    const R = this.hero.rig;
    if (R) {
      R.chew = 0;
      R.palms[0].elbow = R.palms[1].elbow = undefined;
    }
    m.o.removeFromParent();
    m.bit?.removeFromParent();
    this.meal = null;
    if (!this.cur) {
      shared.engaged = false;
      this.hero.peaceful = false;
    }
    this.store();
  }
  private poseMeal(r: Rig, dt: number) {
    const m = this.meal!,
      q = GOODS[m.id],
      naan = q.shape === 'naan',
      T = q.drink ? 2.5 : naan ? 2.3 : 2.1,
      h = this.hands;
    m.t += dt;
    const u = m.t / T,
      at = (a: number, b: number) => ease((u - a) / (b - a)),
      walk = Math.min(1, this.hero.velocity.length() / 1.2);
    const up = naan ? at(0.3, 0.5) : at(0.06, 0.34),
      down = naan ? at(0.58, 0.82) : q.drink ? at(0.68, 0.95) : at(0.46, 0.74),
      k = up * (1 - down),
      head = r.local('Head', _a),
      mouth = _b.set(head.x - 0.03, head.y - 0.015, head.z + 0.165);
    /* the head comes to meet the food, and goes back when he drinks; then he chews, looking up again */ const near = q.drink
      ? at(0.3, 0.46) * (1 - at(0.62, 0.74))
      : k * k;
    if (q.drink) {
      /* the bottle's opening at his lips, its bottom higher than them while he drinks */ const a = this.tipped(k, near);
      mouth.set(head.x - 0.012, head.y + LIPS.y + 0.02 * near - 0.11 * Math.cos(a), head.z + LIPS.z - 0.02 * near + 0.11 * Math.sin(a));
    }
    h.look = q.drink ? 0.34 * near : -0.3 * near - (naan ? 0.22 * at(0, 0.14) * (1 - at(0.28, 0.42)) : 0);
    r.chew = q.drink ? 0 : naan ? 1 - at(0, 0.5) * (1 - at(0.6, 0.66)) : 1 - at(0, 0.3) * (1 - at(0.5, 0.56));
    if (!m.n && u < 0.5) r.chew = 0;
    r.palms[1].elbow = _el.set(-0.42, -0.85 + 0.25 * k, 0.1);
    if (naan) {
      /* both hands hold the bread; the right one takes a corner, twists it off with a small jerk and brings it to the mouth */ const tear =
          at(0.16, 0.26) * (1 - at(0.3, 0.44)),
        sway = 0.006 * Math.sin(m.t * 5) * (1 - walk);
      r.palms[0].elbow = _el2.set(0.42, -0.85, 0.05);
      h.body(0, V(0.12 + 0.025 * tear, 1.1 + sway - 0.02 * k, 0.27), { f: V(-0.6, 0.1, 0.8), n: V(0.1 * tear, 1, 0), grip: 0.25 });
      const hold = V(0.015 - 0.07 * tear, 1.125 + 0.035 * tear, 0.33 - 0.02 * tear);
      h.body(1, hold.lerp(mouth, k), { f: V(0.6, 0.45 * k, 0.5 - k), n: V(0.35 * tear, -1 + k * 0.7, -k), grip: 0.55, quick: 20 });
      m.bit!.visible = u > 0.2 && u < 0.56;
    } else
      h.body(
        1,
        V(-0.17, 1.08, 0.27).lerp(mouth, k),
        q.drink
          ? { f: V(0.75, 0.1 * near, 0.55 - k * 0.3), n: V(0.55, 0, -0.75), grip: 0.55 }
          : { f: V(0.7, 0.35, 0.3 - k * 0.6), n: V(0.1, 0.55, -0.85), grip: q.shape === 'fruit' ? 0.6 : 0.3 },
      );
    m.tilt = q.drink ? this.tipped(k, near) : k;
    const bite = naan ? 0.54 : q.drink ? 0.5 : 0.42;
    if (u >= bite && !m.bitten) {
      m.bitten = true;
      m.n++;
      this.rest(q.food! / m.of);
      this.g.audio.play(q.drink ? 'sip' : 'bite', { pos: this.g.player.position });
      if (q.drink) {
        /* the level is not shown */
      } else m.o.scale.setScalar(1 - (m.n / m.of) * 0.62);
    }
    if (u >= 1) {
      m.t = 0;
      m.bitten = false;
      if (m.n >= m.of) {
        const id = m.id;
        this.endMeal();
        this.g.ui.toast(
          [GOODS[id].name, GOODS[id].dari],
          this.energy > 95
            ? ['Full of energy.', 'پر از زور استی.']
            : [`Energy ${Math.round(this.energy)} of 100`, `زور ${digits(Math.round(this.energy))} از ۱۰۰`],
        );
      }
    }
  }
  /** How far a bottle leans to his face: 0 upright, more than a quarter turn when it runs. */
  private tipped(k: number, near: number) {
    return 0.75 * k + 1.0 * near;
  }
  private placeMeal(r: Rig) {
    const m = this.meal;
    if (!m) return;
    const q = GOODS[m.id],
      yaw = this.hero.yaw;
    if (q.shape === 'naan') {
      m.o.position.copy(palmAt(r, 0, _a));
      m.o.rotation.set(0, yaw + 0.35, 0);
      m.o.position.y += 0.012;
      m.bit!.position.copy(palmAt(r, 1, _a));
      m.bit!.rotation.set(0.6, yaw, 0);
      return;
    }
    m.o.position.copy(palmAt(r, 1, _a));
    _q.setFromAxisAngle(_u, yaw);
    if (q.drink) m.o.quaternion.copy(_q).multiply(_q2.setFromAxisAngle(_x, -(m.tilt ?? 0)));
    else if (q.shape === 'bolani') {
      m.o.quaternion.copy(_q).multiply(_q2.setFromEuler(_e.set(0.5, Math.PI, 0)));
      m.o.position.y += 0.02;
    } else {
      m.o.quaternion.copy(_q);
      m.o.position.y += 0.02;
    }
  }

  /** Counts played days for prices and offers: the hours that go by, also asleep, but not a clock that is set or turned by hand for a picture. */
  private days(t: number, dt: number) {
    const o = (this.save.own ??= {});
    o.played = (o.played ?? 0) + dt;
    let d = t - this.hour;
    this.hour = t;
    if (d < -12) d += 24;
    if (d > 0 && d < 1.5 && !this.g.sky.frozen) {
      o.clock = (o.clock ?? 0) + d / 24;
    }
  }
  private hour = 0;
  private breath = 0;
  private ran = 0;
  update(dt: number) {
    if (!this.on) return;
    const g = this.g,
      P = this.hero,
      p = P.position;
    if (P.pose !== this.hook && !P.lent && !P.aboard /* the pedal boat poses him itself */) {
      P.pose = P.daily = this.hook;
      P.posed = this.after;
    }
    /* breath that goes down means he runs; low breath alone does not, a hungry man never has more */ this.ran =
      P.stamina < this.breath - 1e-6 ? 0.2 : this.ran - dt;
    this.save.energy = clamp(this.energy - dt * 0.045 * (this.ran > 0 ? 1.8 : 1) * (1 + this.chilled), 0, 100);
    const cap = 45 + this.energy * 0.9;
    if (P.stamina > cap) P.stamina = cap;
    this.breath = P.stamina;
    if (this.chilled > 0.35 && this.froze !== this.market.day) {
      this.froze = this.market.day;
      g.ui.toast(
        ['You are cold', 'خنک خورده‌ای'],
        ['The cold makes you tired. Buy a coat and a hat in the clothes shop.', 'خنک مانده‌ات می‌کند. از کالا فروشی یک بالاپوش و یک کلاه بخر.'],
      );
    }
    if (this.energy < 20 !== this.low) {
      this.low = this.energy < 20;
      if (this.low)
        g.ui.toast(
          ['Tired and hungry', 'مانده و گرسنه'],
          ['Eat, drink tea or rest. B opens your bag.', 'نان بخور، چای بنوش یا دم بگیر. {B} خریطه‌ات را باز می‌کند.'],
        );
    }
    this.days(g.sky.time, dt);
    if (this.save.own?.yard && earn(this.save.own, dt)) this.store();
    this.guide?.update(dt);
    this.old.update(dt);
    this.wheels.update(dt);
    this.pack.update(dt);
    this.knock?.update(dt);
    {
      const [d, a] = this.soon.pop() ?? [0];
      if (a && !a.root) {
        a.spot = a.find();
        a.show();
        a.detail(d);
      }
    }
    if ((this.t -= dt) <= 0) {
      this.t = 0.4;
      this.soon.length = 0;
      this.chilled = this.chill;
      for (const a of this.acts) {
        if (a.absent) {
          if (a.root && a !== this.cur) a.hide();
          continue;
        }
        a.onClock(g.sky.time);
        if (a.root && a !== this.cur && a.stale(p)) {
          a.hide();
          continue;
        }
        const d = Math.hypot(a.spot.x - p.x, a.spot.z - p.z),
          open = this.open(a);
        if (a.root && !open && d > 30 && a !== this.cur && !a.keep(p)) {
          a.hide();
          continue;
        }
        if (!a.root && d < a.within && open && g.world.known(a.spot.x, a.spot.z)) {
          this.soon.push([d, a]);
        } else if (a.root && d > a.within + 25 && a !== this.cur && !a.keep(p)) a.hide();
        a.detail(d);
      }
      this.soon.sort((a, b) => b[0] - a[0]);
      if (!this.off) this.day.others = this.acts.reduce((n, a) => n + a.people.length, 0);
    }
    for (const a of this.acts) if (a.root && a !== this.cur) a.idle(dt, Math.hypot(a.spot.x - p.x, a.spot.z - p.z));
    if (
      !this.cur &&
      !this.meal &&
      !this.blocked() &&
      !g.player.vehicle &&
      P.state === 'foot' &&
      !g.ui.blocking &&
      P.camera.mode === 'follow' &&
      g.input.pressed('KeyZ') &&
      !(g.player as unknown as Hero).wade &&
      Math.hypot(P.velocity.x, P.velocity.z) < 1 &&
      g.world.slopeAt(p.x, p.z) < 0.3
    ) {
      this.sit.spot = this.sit.find();
      this.start(this.sit);
    }
    if (this.goes(dt)) return;
    const c = this.cur;
    if (!c) return;
    if (this.ending) return this.stop();
    if (this.from) {
      const f = this.from,
        s = c.stand;
      f.t = Math.min(1, f.t + dt / 0.5);
      const k = ease(f.t);
      let dy = s.yaw - f.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      P.place(f.x + (s.x - f.x) * k, f.y + (s.y - f.y) * k, f.z + (s.z - f.z) * k, f.yaw + dy * k);
      if (f.t >= 1) this.from = null;
    } else if (c.locks && c.at) {
      const q = c.w(c.at.x, 0, c.at.z, _i),
        e = 1 - Math.exp(-6 * dt),
        yaw = c.spot.yaw + c.at.yaw - P.yaw;
      P.place(p.x + (q.x - p.x) * e, c.spot.y, p.z + (q.z - p.z) * e, P.yaw + Math.atan2(Math.sin(yaw), Math.cos(yaw)) * e);
    }
    const car = this.riding || (c.races && !!P.aboard),
      photo = P.camera.mode === 'photo';
    if (!photo) g.input.use = car ? '' : 'hands';
    if (g.input.pressed('KeyX') && !car && !photo && !g.ui.blocking) {
      if (!c.quits()) this.stop();
      return;
    }
    c.tick(dt);
  }
  /** A place whose people are there at this hour. */
  private open(a: Act) {
    const h = a.info.hours,
      t = this.g.sky.time;
    return a.inSeason && (!h || (t > h[0] - 0.6 && t < h[1] + 0.6));
  }
  /** Everybody who belongs to the places within `r` metres of him is there. */
  peopled(r: number) {
    const p = this.hero.position;
    return !this.on || this.acts.every((a) => a.absent || a.manned || !this.open(a) || Math.hypot(a.spot.x - p.x, a.spot.z - p.z) > r);
  }
  private hook = (r: Rig, dt: number) => {
    if (this.cur) this.cur.pose(r, this.hands, dt);
    else if (this.meal) this.poseMeal(r, dt);
    else if (this.g.player.vehicle) return; /* his hands and his back belong to the car */
    this.hands.apply(r, dt);
  };
  private after = (r: Rig) => {
    if (this.cur) this.cur.posed(r);
    else this.placeMeal(r);
  };

  private near: { p: number[] }[] = [];
  private taken: Spot[] = [];
  private wood: number[][] = [];
  private knock?: Knock;
  /** Uses the town's anchor when there is one, else a clear place beside the street. The player stands at the spot and faces the stall. */
  stand(name: string, x: number, z: number, trees = false, /** narrowest road to stand at */ road = 6): Spot {
    const g = this.g,
      w = g.world,
      a = w.anchors.get(name);
    if (a) return a;
    /* a valley that is not loaded yet: found again when it is */ if (!w.known(x, z)) return { x, z, y: w.heightAt(x, z), yaw: 0 };
    const old = this.taken.find((s) => (s as { n?: string }).n === name);
    if (old) return old;
    this.near = housesBy(w, x, z, 110);
    this.wood = trees ? treesBy(w, x, z, 100) : [];
    const rd = w.nearestRoad(x, z, 120, road);
    if (!rd) return { x, z, y: w.heightAt(x, z), yaw: 0 };
    const p = rd.road.p;
    let best: Spot | null = null,
      bs = 1e9;
    for (let k = 3; k < p.length - 3; k += 3) {
      const d = Math.hypot(p[k] - x, p[k + 2] - z);
      if (d > 90) continue;
      let dx = p[k + 3] - p[k - 3],
        dz = p[k + 5] - p[k - 1];
      const l = Math.hypot(dx, dz) || 1;
      dx /= l;
      dz /= l;
      for (const s of [1, -1])
        for (const o of [0.7, 1.4, 2.2]) {
          const nx = -dz * s,
            nz = dx * s,
            e = rd.road.w / 2 + o,
            X = p[k] + nx * e,
            Z = p[k + 2] + nz * e;
          const sc = d + o * 4;
          if (sc >= bs || this.taken.some((t) => Math.hypot(t.x - X, t.z - Z) < 9) || !this.free(X, Z, nx, nz)) continue;
          bs = sc;
          best = { x: X, z: Z, y: w.heightAt(X, Z), yaw: Math.atan2(nx, nz) };
        }
    }
    /* no room beside this road */ best ??= this.empty(x, z);
    const r = best ?? { x, z, y: w.heightAt(x, z), yaw: 0 };
    (r as { n?: string }).n = name;
    this.taken.push(r);
    g.vehicles.keepClear?.(r.x, r.z, ({ donkey_drop: 7, donkey_home: 6, bakery_oven: 8 } as Record<string, number>)[name] ?? 5.5);
    return r;
  }
  /** The nearest dry, level and empty ground to a point, off the roads and clear of trees, with 4 m of room in front. */
  ground(name: string, x: number, z: number, min: number, max: number): Spot | null {
    const g = this.g,
      w = g.world,
      old = this.taken.find((s) => (s as { n?: string }).n === name);
    if (old) return old;
    this.near = housesBy(w, x, z, 110);
    this.wood = treesBy(w, x, z, max + 8);
    for (let q = min; q < max; q += 1.5)
      for (let i = 0; i < 24; i++) {
        const t = i * 0.2618,
          X = x + Math.sin(t) * q,
          Z = z + Math.cos(t) * q,
          e = w.nearestRoad(X, Z, 14);
        if ((e && e.dist < e.road.w / 2 + 3) || w.fieldAt(X, Z) > 0.3 || this.taken.some((o) => Math.hypot(o.x - X, o.z - Z) < 6)) continue;
        for (let k = 0; k < 8; k++) {
          const a = t + Math.PI + k * 0.7854,
            s = Math.sin(a),
            c = Math.cos(a);
          if (this.free(X, Z, s, c) && this.free(X + s * 1.8, Z + c * 1.8, s, c) && this.free(X - s * 2.6, Z - c * 2.6, s, c)) {
            const r = { x: X, z: Z, y: w.heightAt(X, Z), yaw: a, n: name };
            this.taken.push(r);
            g.vehicles.keepClear?.(X, Z, 5);
            return r;
          }
        }
      }
    return null;
  }
  /** The nearest dry, level and empty place off the roads. open: off the fields, no crowns overhead and room for the camera behind the player. */
  private empty(x: number, z: number, open = false): Spot | null {
    const w = this.g.world;
    for (let q = 0; q < 90; q += 3)
      for (let i = 0; i < 16; i++) {
        const t = i * 0.3927 + q,
          X = x + Math.sin(t) * q,
          Z = z + Math.cos(t) * q,
          e = w.nearestRoad(X, Z, 14);
        if (
          w.wetAt(X, Z) > 0.2 ||
          (e && e.dist < e.road.w / 2 + 0.6) ||
          this.taken.some((o) => Math.hypot(o.x - X, o.z - Z) < 9) ||
          (open && (w.fieldAt(X, Z) > 0.4 || this.wood.some((o) => Math.hypot(o[0] - X, o[1] - Z) < 6)))
        )
          continue;
        for (let k = 0; k < 4; k++)
          if (
            (!open || [2, 3.5, 5].every((b) => !inside(this.near, { x: X - Math.sin(k * 1.571) * b, z: Z - Math.cos(k * 1.571) * b }))) &&
            this.free(X, Z, Math.sin(k * 1.571), Math.cos(k * 1.571))
          )
            return { x: X, z: Z, y: w.heightAt(X, Z), yaw: k * 1.571 };
      }
    return null;
  }
  /** A place away from the road, as near to the point as there is room. field: the edge of a field will do. */
  clearing(name: string, x: number, z: number, field = false): Spot {
    const w = this.g.world,
      here = { x, z, y: w.heightAt(x, z), yaw: 0 },
      old = this.taken.find((s) => (s as { n?: string }).n === name);
    if (old) return old;
    if (!w.known(x, z)) return here;
    this.near = housesBy(w, x, z, 200);
    this.wood = treesBy(w, x, z, 100);
    const r = Object.assign((field ? null : this.empty(x, z, true)) ?? this.empty(x, z) ?? here, { n: name });
    this.taken.push(r);
    this.g.vehicles.keepClear?.(r.x, r.z, 4);
    return r;
  }
  /** Dry open ground at the corner of a mud house, where a yard wall of 3 m can start: the wall goes on in the line of the house, the player stands outside it. */
  beside(name: string, x: number, z: number): Spot | null {
    const g = this.g,
      w = g.world,
      old = this.taken.find((s) => (s as { n?: string }).n === name);
    if (old) return old;
    this.near = w.buildings.filter((b) => Math.hypot(b.p[0] - x, b.p[1] - z) < 200);
    this.wood = [];
    for (let k = 0; k < w.trees.length; k += 6) if (Math.hypot(w.trees[k] - x, w.trees[k + 2] - z) < 190) this.wood.push([w.trees[k], w.trees[k + 2]]);
    const homes = w.buildings
      .filter((b) => b.k === 'mud' && Math.hypot(b.p[0] - x, b.p[1] - z) < 170)
      .sort((a, b) => Math.hypot(a.p[0] - x, a.p[1] - z) - Math.hypot(b.p[0] - x, b.p[1] - z));
    for (const b of homes) {
      const p = b.p,
        n = p.length;
      let area = 0;
      for (let i = 0, j = n - 2; i < n; j = i, i += 2) area += p[j] * p[i + 1] - p[i] * p[j + 1];
      const o = area > 0 ? 1 : -1;
      for (let i = 0; i < n; i += 2) {
        const j = (i + 2) % n,
          dx = p[j] - p[i],
          dz = p[j + 1] - p[i + 1],
          l = Math.hypot(dx, dz);
        if (l < 4) continue;
        /* into the house */ const nx = (-dz / l) * o,
          nz = (dx / l) * o;
        /* the pit and the builder are on the +x side, away from the house */ const ex = nz,
          ez = -nx,
          far = ex * dx + ez * dz > 0,
          cx = far ? p[j] : p[i],
          cz = far ? p[j + 1] : p[i + 1],
          X = cx + ex * 1.75 - nx * 1.02,
          Z = cz + ez * 1.75 - nz * 1.02;
        const e = w.nearestRoad(X, Z, 14);
        if (
          (e && e.dist < e.road.w / 2 + 1) ||
          w.fieldAt(X, Z) > 0.4 ||
          this.taken.some((t) => Math.hypot(t.x - X, t.z - Z) < 9) ||
          !this.free(X, Z, nx, nz) ||
          !this.free(X + ex * 2, Z + ez * 2, nx, nz)
        )
          continue;
        const r = { x: X, z: Z, y: w.heightAt(X, Z), yaw: Math.atan2(nx, nz), n: name };
        this.taken.push(r);
        g.vehicles.keepClear?.(X, Z, 5.5);
        return r;
      }
    }
    return null;
  }
  /** The same place moved `d` metres to its own +x, if the ground there is free too. */
  along(s: Spot, d: number): Spot | null {
    const g = this.g,
      w = g.world,
      nx = Math.sin(s.yaw),
      nz = Math.cos(s.yaw),
      X = s.x + nz * d,
      Z = s.z - nx * d;
    this.near = w.buildings.filter((b) => Math.hypot(b.p[0] - X, b.p[1] - Z) < 110);
    this.wood = [];
    for (let k = 0; k < w.trees.length; k += 6) if (Math.hypot(w.trees[k] - X, w.trees[k + 2] - Z) < 20) this.wood.push([w.trees[k], w.trees[k + 2]]);
    const e = w.nearestRoad(X, Z, 14);
    if (
      (e && e.dist < e.road.w / 2 + 1) ||
      w.fieldAt(X, Z) > 0.4 ||
      this.taken.some((t) => (t as { along?: Spot }).along !== s && t !== s && Math.hypot(t.x - X, t.z - Z) < 9) ||
      !this.free(X, Z, nx, nz) ||
      !this.free(X + nz * 2, Z - nx * 2, nx, nz)
    )
      return null;
    const r = { x: X, z: Z, y: w.heightAt(X, Z), yaw: s.yaw, along: s };
    this.taken.push(r);
    g.vehicles.keepClear?.(X, Z, 5.5);
    return r;
  }
  private free(x: number, z: number, nx: number, nz: number) {
    const w = this.g.world,
      y = w.heightAt(x, z);
    if (this.wood.some((q) => Math.hypot(q[0] - x - nx * 0.9, q[1] - z - nz * 0.9) < 2.3)) return false;
    for (const a of [-1.5, -0.7, 0, 0.7, 1.5])
      for (const b of [-0.3, 0.6, 1.4, 2.4]) {
        const X = x + nz * a + nx * b,
          Z = z - nx * a + nz * b;
        if (w.wetAt(X, Z) > 0.2 || ditchCells.has(ditchKey(X, Z)) || Math.abs(w.heightAt(X, Z) - y) > 0.3) return false;
        for (const q of this.near) {
          const p = q.p;
          let inn = false;
          for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
            if (p[i + 1] > Z !== p[j + 1] > Z && X < ((p[j] - p[i]) * (Z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) inn = !inn;
          if (inn) return false;
        }
        if (b > 1.5) {
          const r = w.nearestRoad(X, Z, 12);
          if (r && r.dist < r.road.w / 2) return false;
        }
      }
    const h = Math.atan2(nx, nz) / 2,
      at = { x: x + nx * 1.1, y: y + 1.1, z: z + nz * 1.1 },
      q = { x: 0, y: Math.sin(h), z: 0, w: Math.cos(h) },
      box = new RAPIER.Cuboid(1.3, 0.75, 1.1),
      P = this.g.physics;
    return !P.world.intersectionWithShape(at, q, box, undefined, groups(0xffff, SOLID & ~1)) && !P.planned(at, q, box, 1.8, SOLID & ~1);
  }
}
/** From the joint of the head to the lips. */ const LIPS = { y: 0.025, z: 0.112 };
const _i = new THREE.Vector3(),
  _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _u = V(0, 1, 0),
  _x = V(1, 0, 0),
  _q = new THREE.Quaternion(),
  _q2 = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _el = new THREE.Vector3(),
  _el2 = new THREE.Vector3();
