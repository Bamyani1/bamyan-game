/** Taxi work from Kabul's real stands. The owner at the stand lends the car. Two passengers wave, each with a place to go to and a price; stopping beside one takes that one. No two rides in a row ask for the same. The places are real; the people, what they say and the prices are guesses. */
import * as THREE from 'three';
import type { Pair } from '../../../core/read';
import type { Npc, NpcModel, V3, Vehicle } from '../../../core/types';
import type { Person } from '../../../actors/person';
import { freeSpot, onRoad, type Spot } from '../../kit';
import { Run, Stop, type Mission } from '../../run';
import { Act, type Info } from '../act';
import type { Life } from '../index';
import { clamp } from '../hands';
import { km } from '../../../ui/places';
import { SPOTS } from './spots';
/** Where people want to go: a real place, the road nearest to it, and how somebody describes it who has forgotten its name. */
const TO: [name: string, x: number, z: number, clue?: string][] = [
  ['Kote Sangi', -1262, 1214],
  ['Pul-e Sokhta', -1360, 1985],
  ['the Old Grain Silo', -1060, 60, 'The tall old building where they kept the grain. You can see it from half the west of the city.'],
  ['Deh Buri', -430, 1512],
  ['Dehbori', -520, 1326],
  ['Pul-e Surkh', 1123, 1988, 'The quarter with the bookshops and the cafes. Its name is a bridge, and a colour.'],
  ['Deh Mazang Square', 1977, 1484],
  ['Kabul Zoo', 2410, 2010, 'My nephew says there are animals. It is on the river, past Deh Mazang.'],
  ["Babur's Gardens", 2340, 2330, 'The old garden on the slope, with the grave of an emperor at the top.'],
  ['Mandawi', 4180, 1118, 'The market where everybody carries something. I get out on Jada-e Maiwand.'],
  ['the Maiwand roundabout', 4540, 1078],
  ['Murad Khani', 4700, 500],
  ['Pashtunistan Square', 4430, 362, 'The round square near the Arg, by the river.'],
  ['Zarnegar Park', 3960, 250],
  ['Deh Afghanan', 3986, 613],
  ['Chicken Street', 3480, -268, 'The street with the carpets and the old things. It is named after a bird, but nobody sells any.'],
  ['Shahr-e Naw Park', 3400, -1040],
  ['Flower Street', 3760, -1090, 'The street where the wedding cars get their roses.'],
  ['Wazir Akbar Khan', 4800, -1280],
  ['Chaman-e Hozori', 5786, 1290],
];
type Kind = 'plain' | 'hurry' | 'cake' | 'lost' | 'two';
const WORD: Record<Kind, string> = { plain: '', hurry: ', in a hurry', cake: ', with a cake', lost: 'Forgot the name', two: ', two people' };
/** What they say when they sit, when it went well, and when it did not. */
const SAY: Record<Kind, [string, string, string][]> = {
  plain: [
    ['Drive as if your mother sat here.', 'Your mother can be proud.', 'Your poor mother.'],
    ['In this city everybody is a driver, and nobody can drive.', 'You can. I will tell people.', 'I will not change my opinion.'],
    ['I only went out for bread. That was this morning.', 'Home before the bread is hard. Thank you.', 'I should have walked with my bread.'],
    ['If you find a street without a jam, tell nobody.', 'I saw nothing. Our secret.', 'Next time I take the jam.'],
    ['My knees are seventy years old. The rest of me is younger.', 'My knees thank you.', 'My knees will remember you.'],
    ['I left the village in the dark. So many lights here!', 'The city is not so bad. Thank you.', 'In the village only the donkeys push.'],
  ],
  hurry: [
    ["My cousin's wedding has started without me!", 'I can still hear the music. Thank you!', 'They are eating already.'],
    ['My shop should have been open an hour ago.', 'The first customer is only just coming. Thank you!', 'My customers went next door.'],
    ['I have an exam. Please, as fast as you can.', 'I made it! Wish me luck.', 'The door is shut. Next year, then.'],
  ],
  cake: [
    ['There is a cake on my knees. Three floors, all cream.', 'Not one rose has moved!', 'It was a cake. Now it is a pudding.'],
    ["Gently, please. These are my grandmother's glasses.", 'All twelve are whole!', 'I have nine glasses and a bag of pieces.'],
  ],
  lost: [
    ['I know the place, only the name has gone. Wait, I will describe it.', 'Yes, here! How did you know?', 'Here it is. I remembered the name before you did.'],
  ],
  two: [
    ['First we fetch my brother. He is never ready.', 'Together and on time. That is new.', 'We will argue about this ride for a week.'],
    ['My friend comes with us. We share the price, not the luggage.', 'A good ride for two. Thank you.', 'He says it was my idea.'],
  ],
};
const OUCH = ['Mind the others!', 'Was that our bumper?', 'Please! I have children at home.', 'I think we lost something.'];
const RIDERS: NpcModel[] = ['man_a', 'woman_b', 'elder_man', 'woman_c', 'man_c', 'man_b'];
const SEATS = [3, 2, 1];
type Cab = Vehicle & { way?(k: number): number | null };
interface Fare {
  kind: Kind;
  to: (typeof TO)[number];
  at: Spot;
  who: Person;
  way: number;
  pay: number;
}
const pick = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)],
  R10 = (n: number) => Math.round(n / 10) * 10,
  flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
export class Taxi extends Act {
  info: Info;
  locks = false;
  rides = true;
  r = 2.8;
  sight = 90;
  room: [number, number] = [2, 0.2];
  car: Cab | null = null;
  private home = new THREE.Vector3();
  run: Run | null = null;
  offers: Fare[] = [];
  /** the ride he is on */ fare: Fare | null = null;
  /** how well the passenger feels, 0 to 1 */ calm = 1;
  knocks = 0;
  left: number | null = null;
  private v = new THREE.Vector3();
  private earned = 0;
  private rode = 0;
  private late = 0;
  private away = 0;
  private sat: Person[] = [];
  private gone: Person[] = [];
  private last = '';
  private was: Kind = 'plain';
  constructor(
    L: Life,
    id: string,
    private place: string,
    private who: string,
  ) {
    super(L);
    this.info = {
      id,
      title: `Taxi from ${place}`,
      icon: 'tyre',
      note: ['The owner lends you his car. Stop beside whoever waves. Smooth and quick rides bring a tip.'],
      hours: [6, 23],
    };
  }
  find() {
    return this.L.stand(this.info.id, ...SPOTS[this.info.id], true, 5);
  }
  label(): Pair {
    return ['Drive a taxi'];
  }
  /** The car has to stand here, or where he can still walk to it. */
  private get back() {
    const c = this.car;
    return !!c && !c.dead && flat(c.position, this.spot) < 100;
  }
  can() {
    return super.can() && (!this.root || this.back);
  }
  protected spent: Pair = ['the taxi is out'];
  keep() {
    return this.on;
  }
  async build(root: THREE.Group) {
    const s = this.spot,
      r = this.g.world.nearestRoad(s.x, s.z, 20, 5),
      p = r?.road.p,
      e = p ? Math.abs((p[r.k] - s.x) * Math.sin(s.yaw) + (p[r.k + 2] - s.z) * Math.cos(s.yaw)) - r.road.w / 2 : 1;
    /* at the kerb, its nose with the traffic on this side */ this.w(0.6, 0, -e - 1.15, this.home);
    this.g.vehicles.keepClear(this.home.x, this.home.z, 4.5);
    if (!this.car)
      this.car = this.g.vehicles.spawn('taxi', { id: this.info.id + '_car', x: this.home.x, z: this.home.z, yaw: s.yaw + Math.PI / 2, locked: true, story: true });
    const o = this.person('man_c', this.who, -0.9, 0.35, -2.6, undefined, 1);
    o.brain = () => {
      o.ts = 0;
    };
    await Promise.all([this.prop('plastic_chair', -1.5, 0, 0.7, 2.8), this.prop('crate_wood', -2.05, 0, 0.75, 0.2, 0.7), root && this.prop('thermos', -2.05, 0.3, 0.75)]);
  }
  begin() {
    const g = this.g;
    this.earned = this.rode = 0;
    this.last = this.place;
    const car = this.car!;
    car.locked = false;
    g.ui.reset();
    void g.ui.say(
      this.who,
      this.L.friends[this.who] > 2 ? ['You again, good. She has missed you. Bring her back in one piece.'] : ['She is old, so be polite to her. I keep my part of every fare, the rest is yours.'],
    );
    const run = (this.run = new Run(
      g,
      { id: 'fare', title: 'Fare', dari: '', sub: ['', ''], at: '', hour: 0, traffic: 0, ambient: 0, heat: true, steps: [] } as Mission,
      () => {},
    ));
    run.each((dt) => this.watch(car, dt), true);
    run.on('vehicle:crash', (e) => {
      if (e.v !== car || e.power < 2.5 || !this.fare) return;
      this.knocks++;
      this.calm = Math.max(0, this.calm - 0.12 - Math.min(0.2, e.power * 0.015));
      if (this.knocks % 2) void g.ui.say('Passenger', [pick(OUCH)], undefined, 2);
    });
    this.work(run, car).catch((e) => {
      if (!(e instanceof Stop)) throw e;
    });
  }
  /** The car wrecked or left behind, and how the passenger feels: hard braking, hard corners. */
  private watch(car: Cab, dt: number) {
    this.away = flat(car.position, this.g.player.position) > 130 ? this.away + dt : 0;
    const why = car.dead ? 'The taxi is a wreck. Its owner will not be pleased.' : this.away > 1 || !this.g.vehicles.list.includes(car) ? 'You left the taxi behind.' : '';
    if (why) {
      if (car.dead) this.L.friend(this.who, -2);
      this.g.ui.toast(['Taxi work ended'], [why]);
      this.L.finish();
      return;
    }
    const q = car.body.linvel(),
      a = Math.hypot(q.x - this.v.x, q.z - this.v.z) / Math.max(dt, 0.008);
    this.v.set(q.x, 0, q.z);
    if (!this.fare) return;
    const hard = this.fare.kind === 'cake' ? 4.2 : 6.5;
    this.calm = clamp(this.calm + (a > hard ? -Math.min(0.5, (a - hard) * 0.05) * dt * (this.fare.kind === 'cake' ? 1.6 : 1) : 0.006 * dt));
    this.late += dt;
    if (this.left !== null) this.g.ui.timer(Math.max(0, (this.left -= dt)));
  }
  /** At the kerb near a road, `a` to `b` metres from here, on the side on which he comes along. */
  private kerb(a: number, b: number, from: V3): Spot | null {
    const g = this.g;
    for (let i = 0; i < 40; i++) {
      const t = Math.random() * 6.283,
        d = a + Math.random() * (b - a),
        x = from.x + Math.sin(t) * d,
        z = from.z + Math.cos(t) * d;
      if (!g.world.there(x, z)) continue;
      const s = this.beside(x, z, from, 40);
      if (s && flat(s, from) > a * 0.6 && !this.offers.some((o) => flat(o.at, s) < 25)) return s;
    }
    return null;
  }
  private beside(x: number, z: number, from: V3, max = 120): Spot | null {
    const g = this.g,
      r = g.world.nearestRoad(x, z, max, 5);
    if (!r) return null;
    const s = onRoad(g, x, z, 5, max);
    /* a one-way street runs as it is drawn */ const on = r.road as { oneway?: boolean; w: number },
      yaw = !on.oneway && (s.x - from.x) * Math.sin(s.yaw) + (s.z - from.z) * Math.cos(s.yaw) < 0 ? s.yaw + Math.PI : s.yaw;
    const e = on.w / 2 + 0.9,
      q = freeSpot(g, s.x - Math.cos(yaw) * e, s.z + Math.sin(yaw) * e, 0.5),
      y = g.world.floorAt(q.x, q.z, s.y + 1);
    return { x: q.x, z: q.z, y, yaw: Math.atan2(s.x - q.x, s.z - q.z) };
  }
  private route(a: V3, b: { x: number; z: number }) {
    const l = this.g.vehicles.route(a, new THREE.Vector3(b.x, 0, b.z));
    let d = 0;
    for (let i = 1; i < l.length; i++) d += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
    return Math.max(d, flat(a, b) * 1.1);
  }
  private offer(run: Run, i: number, kind: Kind): Fare | null {
    const g = this.g,
      p = g.player.position,
      n = this.rode,
      at = this.kerb(n || i ? 70 : 24, n ? 190 : i ? 130 : 60, p);
    if (!at) return null;
    const v = new THREE.Vector3(at.x, at.y, at.z),
      far = (t: (typeof TO)[number]) => Math.hypot(t[1] - at.x, t[2] - at.z),
      fit = (a: number, b: number) => TO.filter((t) => far(t) > a && far(t) < b && t[0] !== this.last && !this.offers.some((o) => o.to === t) && (kind !== 'lost' || t[3]));
    /* most want to go a few streets on, now and then somebody has to cross the city */ const near = fit(450, 2300),
      long = fit(2300, 6500),
      to = pick(long.length && (!near.length || Math.random() < (i ? 0.3 : 0.1)) ? long : near.length ? near : fit(200, 9000));
    if (!to) return null;
    const way = this.route(v, { x: to[1], z: to[2] }),
      who = run.person(`rider${n}_${i}`, pick(RIDERS), 'Passenger', at, { anim: 'wave', look: Math.floor(Math.random() * 4) }) as unknown as Person;
    const pay = R10((40 + way * 0.065) * { plain: 1, hurry: 1.3, cake: 1.35, lost: 1.4, two: 1.5 }[kind]);
    return { kind, to, at, who, way, pay };
  }
  private async work(run: Run, car: Cab) {
    const g = this.g;
    await run.ride(['Get in the taxi'], [flat(car.position, this.home) < 12 ? 'It stands at the kerb' : 'It stands where you left it'], car, ['Taxi']);
    for (;;) {
      this.offers = [];
      const kinds = (['plain', 'hurry', 'cake', 'lost', 'two'] as Kind[]).filter((k) => k !== this.was).sort(() => Math.random() - 0.5);
      if (!this.rode && !this.L.log[this.info.id]?.n) kinds.unshift('plain');
      for (let i = 0; i < 2; i++) {
        const o = this.offer(run, i, kinds[i]);
        if (o) this.offers.push(o);
      }
      if (!this.offers.length) {
        /* between two pieces of the map: look again in a moment */ run.goal(['Look for passengers'], ['Drive on along the street']);
        await run.wait(2);
        continue;
      }
      const f = await this.take(run, car);
      this.offers = [];
      await this.drive(run, car, f);
      this.was = f.kind;
      this.last = f.to[0];
      this.rode++;
      await run.wait(2.5);
    }
  }
  /** Both wave. He stops beside one of them, and the other looks for another taxi. */
  private async take(run: Run, car: Cab): Promise<Fare> {
    const g = this.g;
    for (;;) {
      run.endStep();
      run.goal(['Pick up a passenger'], [this.offers.length > 1 ? 'Stop beside the one you want' : 'Stop beside the passenger']);
      for (const [i, o] of this.offers.entries()) run.mark('fare' + i, () => o.who.position, 'objective', [o.kind === 'lost' ? `${o.pay}, ?` : `${o.pay}, ${o.to[0].replace(/^the /, '')}`], true);
      let got: Fare | undefined;
      await run.until(() => {
        if (g.player.vehicle !== car || Math.abs(car.speed) > 1.2) return false;
        got = this.offers.filter((o) => flat(o.at, car.position) < 9).sort((a, b) => flat(a.at, car.position) - flat(b.at, car.position))[0];
        return !!got;
      });
      const f = got!;
      for (let i = 0; i < this.offers.length; i++) g.ui.unmark('fare' + i);
      if (await this.board(run, car, f.who, 0)) {
        for (const o of this.offers) if (o !== f) this.leave(run, o.who);
        return f;
      }
    }
  }
  private async board(run: Run, car: Cab, p: Person, n: number) {
    const x = p.position.x,
      z = p.position.z,
      left = (x - car.position.x) * Math.cos(car.yaw) - (z - car.position.z) * Math.sin(car.yaw) > 0,
      free = SEATS.filter((k) => typeof car.way?.(k) === 'number' && !this.sat.some((q) => (q as { at?: number }).at === k)),
      k = free.sort((a, b) => +((car.way!(b)! % 2 === 0) === left) - +((car.way!(a)! % 2 === 0) === left))[0];
    let ok: boolean | null = null;
    run.goal([n ? 'Wait for the brother' : 'Wait for the passenger']);
    p.faceTo(null);
    await run.until(() => p.whole);
    void p.getIn(car, k).then((v) => (ok = v));
    let t = 0;
    await run.until((dt) => {
      /* something between him and the door: nobody waits for ever */ if (t < 14 && (t += dt) >= 14 && Math.abs(car.speed) < 1 && p.ride?.stage === 'walk') void p.getIn(car, k, { now: true }).then((v) => (ok = v));
      return ok === true || (ok === false && t < 14) || flat(car.position, { x, z }) > 20;
    });
    if (!ok) {
      void p.getOut();
      void p.walkTo(x, z);
      void p.play('wave', { loop: true });
      return false;
    }
    (p as { at?: number }).at = k;
    this.sat.push(p);
    return true;
  }
  private async drive(run: Run, car: Cab, f: Fare) {
    const g = this.g,
      say = pick(SAY[f.kind]),
      talk = (t: string) => void g.ui.say('Passenger', [t]);
    run.endStep();
    this.calm = 1;
    this.knocks = this.late = 0;
    this.left = null;
    this.fare = f;
    talk(f.kind === 'lost' ? 'Salaam.' : `Salaam. To ${f.to[0]}, please.`);
    talk(say[0]);
    if (f.kind === 'two') {
      const b = this.kerb(90, 220, car.position);
      if (b) {
        const who = run.person(`rider${this.rode}_b`, pick(RIDERS.filter((m) => !m.startsWith('woman'))), 'Passenger', b, { anim: 'wave' }) as unknown as Person;
        do {
          run.endStep();
          await run.reach(['Fetch the other one'], ['He waits down the road'], () => who.position, { r: 9, stop: true, car, carName: ['in the taxi'], label: ['The brother'] });
        } while (!(await this.board(run, car, who, 1)));
        run.endStep();
        f.way = this.route(car.position, { x: f.to[1], z: f.to[2] });
        this.late = 0;
      }
    }
    const end = onRoad(g, f.to[1], f.to[2], 5, 150),
      e = new THREE.Vector3(end.x, end.y, end.z),
      /* a hill far off has no height yet */ where = () => e.setY(flat(e, g.player.position) < 40 ? g.player.position.y : g.world.heightAt(e.x, e.z)),
      par = 30 + f.way / 7.5;
    if (f.kind === 'hurry') this.left = par * 0.92;
    let told = f.kind !== 'lost';
    if (!told) {
      talk(f.to[3]!);
      run.goal(['Find the place'], [f.to[3]!]);
      /* he may look at the map for as long as he likes; the name comes back to the passenger in the end */ await run.until(() => flat(e, car.position) < 60 || this.late > Math.max(70, par * 0.75));
      told = flat(e, car.position) < 60;
      talk(told ? 'This street! It is just here.' : `Now I have it! ${f.to[0].replace(/^the/, 'The')}.`);
    }
    await run.reach([`Drive to ${f.to[0]}`], [f.kind === 'cake' ? 'Gently, in the corners too' : f.kind === 'hurry' ? 'Before the time is up' : 'Smooth and quick brings a tip'], where, {
      r: 14,
      stop: true,
      car,
      carName: ['in the taxi'],
    });
    run.endStep();
    run.goal(null);
    g.ui.timer(null);
    const quick = clamp(1.6 - this.late / par),
      intime = this.left === null || this.left > 0,
      well = intime && this.calm > 0.55 && this.knocks < 3 && (f.kind !== 'lost' || told),
      tip = well ? R10(f.pay * (0.3 * this.calm + 0.25 * Math.min(1, quick)) * (f.kind === 'cake' && this.calm < 0.8 ? 0.5 : 1)) : 0,
      pay = Math.max(R10(f.pay * 0.4), f.pay - (intime ? 0 : R10(f.pay * 0.35)) - (f.kind === 'lost' && !told ? R10(f.pay * 0.25) : 0) - this.knocks * 10);
    this.fare = null;
    this.left = null;
    this.earned += pay + tip;
    this.L.save.fares++;
    this.L.pay(pay + tip);
    this.L.done(this.info.id, pay + tip);
    this.L.friend(this.who, this.knocks > 3 ? 0 : 1);
    g.ui.toast(
      [`${pay + tip} afghani`],
      [tip ? `${tip} of it is a tip.` : this.knocks ? `Less for ${this.knocks === 1 ? 'the knock' : `${this.knocks} knocks`}, and no tip.` : !intime ? 'Too late for the full price.' : 'No tip this time.'],
    );
    talk(well ? say[1] : say[2]);
    for (const p of this.sat.splice(0)) this.leave(run, p);
  }
  /** Out of the car if need be, and off along the street. */
  private leave(run: Run, p: Person) {
    for (const [k, q] of run.people) if ((q as Npc as unknown as Person) === p) run.people.delete(k);
    this.gone.push(p);
    const g = this.g,
      off = () => {
        const q = p.position,
          t = p.yaw,
          a = freeSpot(g, q.x + Math.sin(t) * 16, q.z + Math.cos(t) * 16, 0.7);
        void p.play(null);
        void p.walkTo(a.x, a.z);
      };
    if (p.ride) void p.getOut().then(off);
    else off();
  }
  tick(dt: number) {
    this.run?.tick(dt);
    if (!this.on || !this.run) return;
    const f = this.fare,
      me = this.g.player.position;
    this.L.ui.panel(
      {
        title: ['Taxi'],
        note: [this.rode ? `${this.earned} afghani from ${this.rode} ${this.rode === 1 ? 'ride' : 'rides'}` : 'Your part of each fare'],
        rows: f
          ? [{ t: f.kind === 'lost' ? 'To a place without a name' : 'To ' + f.to[0], r: String(f.pay) }]
          : this.offers.map((o) => ({ t: `${o.kind === 'lost' ? WORD.lost : o.to[0] + WORD[o.kind]}, ${km(o.way)}`, r: `${o.pay}`, off: false })),
        sel: f ? 0 : this.offers.length ? +(this.offers.length > 1 && flat(this.offers[1].at, me) < flat(this.offers[0].at, me)) : undefined,
        gauge: f && this.sat.length ? { t: [f.kind === 'cake' ? 'What is on the knees' : 'How the passenger feels'], lo: 0.55, hi: 1 } : undefined,
        keys: this.g.player.vehicle ? [['F', ['Get out']]] : [['X', ['Finish work']]],
      },
      this.calm,
    );
  }
  end() {
    const g = this.g,
      r = this.run;
    this.run = null;
    this.fare = null;
    this.offers = [];
    this.left = null;
    if (r) {
      r.stop();
      for (const p of this.sat.splice(0)) this.leave(r, p);
      r.clean();
    }
    g.ui.timer(null);
    g.ui.reset();
    const c = this.car;
    if (c) {
      if (g.player.vehicle === c) g.vehicles.exit();
      c.locked = true;
    }
    if (this.rode) g.ui.toast([`Taxi, ${this.rode} ${this.rode === 1 ? 'ride' : 'rides'}`], [`${this.earned} afghani earned.${c && !this.back ? ' The owner fetches the car.' : ''}`]);
  }
  /** What he has left behind goes when he is far from it. */
  onClock(t: number) {
    super.onClock(t);
    const me = this.g.player.position;
    for (const p of [...this.gone])
      if (flat(p.position, me) > 55) {
        p.remove();
        this.gone.splice(this.gone.indexOf(p), 1);
      }
    const c = this.car;
    if (c && !this.on && flat(c.position, me) > 90 && (!this.root || !this.back)) this.drop();
  }
  private drop() {
    this.car?.remove();
    this.car = null;
    /* the next time he comes, a car stands here again */ if (this.root && !this.on) this.hide();
  }
}
export const taxis = (L: Life): Act[] => [
  new Taxi(L, 'taxi_kote', 'Kote Sangi', 'Karim, who owns the taxi'),
  new Taxi(L, 'taxi_maiwand', 'the Maiwand roundabout', 'Rahim, who owns the taxi'),
  new Taxi(L, 'taxi_pashtun', 'Pashtunistan Square', 'Haji Latif, who owns the taxi'),
  new Taxi(L, 'taxi_naw', 'Shahr-e Naw', 'Basir, who owns the taxi'),
];
