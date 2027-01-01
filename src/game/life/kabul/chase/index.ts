/** A stolen taxi and a borrowed Corolla: after the thief from Kote Sangi over the flyover towards Jada-e Maiwand. Whoever stays close wears down his nerve, and boxes him in when he makes a mistake. No clock, no shots. */
import type { Npc, Vehicle } from '../../../../core/types';
import type { Car, Ctx } from '../../../../vehicles/car';
import type { Person } from '../../../../actors/person';
import { Run, Stop, type Mission } from '../../../run';
import { Act, type Info } from '../../act';
import type { Life } from '../../index';
import { SPOTS } from '../spots';
import { Goods } from './goods';
import { Street } from './street';
import { Ways, type Way } from './ways';
import { Wheel, clamp } from './wheel';
import * as W from './words';
/** Seconds out of sight before he is gone. */ const HIDE = 20,
  /** seconds of driving that the tank lasts, and how long it coughs before */ TANK = 292,
  COUGH = 34,
  PAY = 400,
  /** metres between the two when it begins */ LEAD = 36,
  NABI = 0x24324a;
const o = [0, 0, 0, 0, 0, 0, 0];
const lerp = (a: number, b: number, t: number) => a + (b - a) * clamp(t, 0, 1);
/** Where play goes on after a loss. */
interface Point {
  s: number;
  nerve: number;
  drove: number;
}
export class Chase extends Act {
  info: Info = {
    id: 'chase_kote',
    title: 'The stolen taxi',
    icon: 'tyre',
    note: ["Somebody drove off in Hamid's taxi. Go after him in a borrowed Corolla, stay close and box him in. He takes another way each time."],
    hours: [7, 19],
  };
  locks = false;
  rides = true;
  races = true;
  r = 2.4;
  room: [number, number] = [1.7, 0.8];
  /** for the tests: always this way, and from so many metres along it */ seed: number | null = null;
  skip = 0;
  run: Run | null = null;
  way: Way | null = null;
  thief: Wheel | null = null;
  street: Street | null = null;
  goods: Goods | null = null;
  taxi: Car | null = null;
  mine: Car | null = null;
  nerve = 100;
  /** seconds he has driven, seconds nobody has seen him, seconds he has been boxed in */ drove = 0;
  unseen = 0;
  held = 0;
  dents = 0;
  losses = 0;
  /** how it ended: boxed in, out of gas, out of nerve */ how: 'boxed' | 'tank' | 'nerve' | null = null;
  private ways: Ways | null = null;
  private from: Point = { s: 0, nerve: 100, drove: 0 };
  private start: Point = this.from;
  private moving = false;
  private black = false;
  private shown = false;
  private left: Vehicle[] = [];
  private hamid: Person | null = null;
  find() {
    return this.L.stand(this.info.id, ...SPOTS.chase_kote, true);
  }
  label(): [string] {
    return ['Help the taxi driver'];
  }
  can() {
    return super.can() && !this.g.vehicles.wanted;
  }
  keep() {
    return this.on;
  }
  build() {
    const n = (this.hamid = this.person('man_b', W.WHO, 0.1, 1.5, Math.PI, undefined, 2));
    n.brain = () => {
      n.ts = 0;
    };
  }
  idle(_dt: number, d: number) {
    const n = this.hamid;
    /* he waves for help */ if (n?.rig && d < 30 && d > 2 && Math.random() < _dt / 5) void n.rig.play('talk_b', { upper: true, loop: false, to: 2.2, fade: 0.25 });
  }
  hide() {
    this.hamid = null;
    super.hide();
  }
  /** Cars he left behind go when nobody is near. */
  onClock(t: number) {
    super.onClock(t);
    const p = this.g.player;
    this.left = this.left.filter((v) => {
      if (this.on || p.vehicle === v || v.position.distanceTo(p.position) < 130) return true;
      v.remove();
      return false;
    });
  }
  private get x() {
    return (this.g.vehicles as unknown as { ctx: Ctx }).ctx;
  }
  begin() {
    const run = (this.run = new Run(
      this.g,
      { id: this.info.id, title: this.info.title, sub: ['', ''], at: [0, 0], hour: 0, traffic: 0, ambient: 0, heat: false, steps: [] } as Mission,
      () => {},
    ));
    void this.play(run).catch((e) => {
      if (e instanceof Stop) return;
      console.error('chase', e);
      if (this.run === run) this.L.stop();
    });
  }
  private async curtain(run: Run, to: 0 | 1) {
    this.black = true;
    await run.guard(this.g.ui.fade(to, 0.45));
    this.black = !!to;
  }
  private async play(run: Run) {
    const g = this.g,
      P = g.player,
      R = g.world.roads,
      had = this.L.log[this.info.id]?.n ?? 0;
    this.moving = false;
    this.how = null;
    this.losses = this.dents = 0;
    P.setControl(false);
    for (const t of had ? W.AGAIN : W.HELLO) await run.say(W.WHO, t);
    await this.curtain(run, 1);
    g.vehicles.clearHeat();
    g.vehicles.heatEnabled = false;
    P.heal(100);
    this.ways ??= new Ways(this.x.roads, R, g.world.nodes);
    const way = (this.way = this.ways.make(this.spot.x, this.spot.z, this.seed ?? 1 + Math.floor(Math.random() * 1e6)));
    if (!way) throw new Error('no way out of Kote Sangi');
    const at = { x: this.spot.x, z: this.spot.z, y: this.spot.y, yaw: 0 };
    this.mine = run.car('friend', 'corolla', at, { keep: true, color: NABI, health: 260 }) as Car;
    this.taxi = run.car('stolen', 'taxi', at, { keep: true, health: 900, locked: true }) as Car;
    this.mine.dust = this.taxi.dust = 0.14;
    const ham = run.person('hamid', 'man_b', W.WHO, at, { look: 2 }) as Npc as Person;
    /* in the street he is gone meanwhile */ if (this.hamid) this.hamid.root.visible = false;
    await run.until(() => !!ham.rig);
    this.start = this.from = { s: 4 + this.skip, nerve: 100, drove: 0 };
    run.on('vehicle:hit', (e) => {
      const two = [e.a, e.b];
      if (!this.moving || !two.includes(this.taxi!) || !two.includes(this.mine!) || e.power < 1.6) return;
      this.dents += e.power;
      this.word(W.DENT, 7);
    });
    for (let first = true; ; first = false) {
      this.set(run, ham);
      await run.wait(0.35);
      await this.curtain(run, 0);
      P.setControl(true);
      g.audio.music('chase');
      if (first) run.chat([[W.WHO, W.GO[0]]]);
      const end = await this.hunt(run);
      this.moving = false;
      if (end === 'caught') break;
      this.losses++;
      g.ui.unmark('goal');
      g.ui.meter(null);
      g.audio.play('ui_fail');
      void g.ui.say(W.WHO, [end === 'wreck' ? W.WRECK : W.LOST]);
      await run.wait(1.1);
      P.setControl(false);
      await this.curtain(run, 1);
    }
    await this.caught(run, ham);
  }
  /** Both cars on the way, one behind the other, at the last place where roads met. */
  private set(run: Run, ham: Person) {
    const g = this.g,
      L = this.way!.path,
      f = this.from,
      put = (c: Car, s: number) => {
        const i = clamp(Math.round(s / 2.5), 0, this.way!.home.length - 1);
        L.at(s, o, this.way!.home[i]);
        c.brain = null;
        c.setKin(false);
        c.repair();
        c.place(o[0], o[1], Math.atan2(o[2], o[3]), o[6] ? g.world.decks?.at(o[0], o[1], 2)?.y : undefined);
      },
      mine = this.mine!,
      taxi = this.taxi!;
    if (g.player.vehicle !== mine) g.vehicles.enter(mine);
    put(mine, f.s);
    put(taxi, f.s + LEAD);
    for (const q of [...this.x.list]) if (q.traffic && (q.position.distanceTo(mine.position) < 22 || q.position.distanceTo(taxi.position) < 30)) q.remove();
    if (ham.seated !== mine) void ham.getIn(mine, 1, { now: true });
    g.player.heal(100);
    g.player.camera.release();
    g.player.camera.yaw = mine.yaw;
    g.player.camera.pitch = -0.1;
    this.thief = new Wheel(taxi, this.x, this.way!);
    this.goods?.drop();
    this.goods = new Goods(this.x, this.way!, Math.round(this.way!.path.len));
    this.thief.lures = this.goods.spots;
    this.street = new Street(this.x, this.way!, this.thief, taxi);
    this.nerve = f.nerve;
    this.drove = f.drove;
    this.unseen = this.held = this.seeT = 0;
    this.clearView = true;
    this.slipT = 9;
    this.said.clear();
    const at = taxi.position;
    this.last = [at.x, at.z];
    run.mark('goal', () => (this.unseen > 3 ? at.clone().set(this.last[0], g.world.heightAt(...this.last), this.last[1]) : taxi.position), 'vehicle', undefined, false);
    run.goal(['Stay on the stolen taxi'], ['Keep close, that wears down his nerve. When he stops or stalls, put your car across his nose.']);
  }
  private clearView = true;
  private seeT = 0;
  private last: [number, number] = [0, 0];
  private slipT = 9;
  private said = new Map<unknown, number>();
  private quiet = 0;
  /** One of these lines, if nobody speaks and the last of its kind was long ago. */
  private word(l: readonly string[], gap = 12) {
    const t = this.g.time,
      n = (this.said.get(l) ?? -1e9) + gap;
    if (t < n || t < this.quiet) return false;
    if (!this.g.ui.remark(W.WHO, [l[Math.floor(Math.random() * l.length)]])) return false;
    this.said.set(l, t);
    this.quiet = t + 2.5;
    return true;
  }
  /** No house between the two, and not so far that he is one grey car of many. */
  private sees() {
    const a = this.mine!.position,
      b = this.taxi!.position,
      d = a.distanceTo(b);
    if (d > 170) return false;
    if (d < 22) return true;
    for (let t = 6; t < d - 4; t += 3.5) if (this.x.roads.inBuilding(a.x + ((b.x - a.x) * t) / d, a.z + ((b.z - a.z) * t) / d)) return false;
    return true;
  }
  /** Until he is caught, lost, or the car gives up. */
  private async hunt(run: Run): Promise<'caught' | 'lost' | 'wreck'> {
    const g = this.g,
      way = this.way!,
      taxi = this.taxi!,
      mine = this.mine!,
      T = this.thief!;
    let end: 'caught' | 'lost' | 'wreck' | null = null,
      fork = way.forks.findIndex((f) => f.s > T.s + 10),
      passed = way.forks.findIndex((f) => f.s > this.from.s + 15),
      seat = true,
      boxes = 0,
      t = 0,
      lane = false,
      up = false;
    this.moving = true;
    await run.until((dt) => {
      t += dt;
      const d = mine.position.distanceTo(taxi.position),
        v = Math.abs(taxi.speed),
        in_ = g.player.vehicle === mine;
      if (in_ !== seat) {
        seat = in_;
        if (seat) run.goal(['Stay on the stolen taxi'], ['Keep close, that wears down his nerve. When he stops or stalls, put your car across his nose.']);
        else run.goal(['Get back in the car'], ['Press E next to it. He is getting away.']);
      }
      if (g.player.health < 40) g.player.heal(40 - g.player.health);
      if (mine.dead || mine.health <= 0) end = 'wreck';
      taxi.health = Math.max(taxi.health, 400);
      this.street!.tick(dt);
      this.goods!.tick(dt, T.s, [taxi, mine]);
      if (v > 1) this.drove += dt;
      if ((this.seeT -= dt) < 0) {
        this.seeT = 0.2;
        this.clearView = this.sees();
        if (this.clearView) this.last = [taxi.position.x, taxi.position.z];
      }
      if (!this.clearView) this.unseen += dt;
      else if (this.unseen > 0) {
        if (this.unseen > 6) this.word(W.SEEN, 5);
        this.unseen = Math.max(0, this.unseen - dt * 5);
      }
      if (this.unseen > 5) this.word(W.GONE, 9);
      if (this.unseen > HIDE) end = 'lost';

      /* his nerve */ if (this.clearView && !T.over) this.nerve -= dt * (d < 14 ? 0.5 : d < 30 ? 0.44 : d < 55 ? 0.24 : 0);
      if (d > 95 || !this.clearView) this.nerve += dt * 0.25;
      this.nerve = clamp(this.nerve, 0, 100);
      const calm = this.nerve / 100,
        dry = clamp((this.drove - (TANK - COUGH)) / COUGH, 0, 1);
      T.haste = (d < 14 ? 1.08 : lerp(1, 0.66, (d - 42) / 95)) * (this.unseen > 6 ? 0.78 : 1) * lerp(0.95, 1, calm);
      T.late = lerp(1.3, 1, calm);
      T.calm = lerp(1.9, 0.6, calm);
      T.most = t < 5 ? 5 + t * 1.6 : dry ? lerp(17, 4.5, dry) + Math.sin(this.drove * 5) * 2 * dry : 99;
      if (dry) this.word(W.TANK, 99);
      if (!T.over && (dry >= 1 || this.nerve <= 0)) {
        T.over = true;
        this.how = dry >= 1 ? 'tank' : 'nerve';
      }
      if (T.over && v < 0.7 && d < 30) end = 'caught';
      this.slips(dt, d, calm);

      /* boxed in */ const near = this.beside(d);
      if (near && v < 1.5 && !T.over) this.held += dt * near;
      else this.held = Math.max(0, this.held - dt * (v > 2.5 ? 1.2 : 0.3));
      if (near && v < 1.5) this.word(W.JAM, 14);
      if (T.backing && boxes === 0 && d < 9) {
        boxes = 1;
        this.nerve -= 9;
        this.word(W.BACK, 10);
      } else if (!T.backing && v > 4) boxes = 0;
      /* early on he still finds a way out, backwards */ if (this.held > lerp(1.2, 9, Math.max((calm - 0.2) * 2, 1 - this.drove / 150))) {
        end = 'caught';
        this.how = 'boxed';
      }

      /* where he goes */ const f = way.forks[fork];
      if (f && T.s > f.s - 45) {
        fork++;
        if (f.side !== 'on' && d < 120 && this.clearView) this.word(W.AHEAD[f.side], 9);
      }
      const q = way.forks[passed],
        s = way.path.project(mine.position.x, mine.position.z, this.from.s, 1e9, pr);
      if (q && pr[1] < 20 && s > q.s && d < 110) {
        passed++;
        if (q.s > this.from.s + 90) this.from = { s: q.s + 3, nerve: Math.min(100, this.nerve + 6), drove: Math.min(this.drove, TANK - COUGH - 20) };
      }
      if (!up && T.s > way.bridge[0] && T.s < way.bridge[1]) up = this.word([W.BRIDGE], 99);
      if (!lane && way.lanes.some(([a, b]) => T.s > a && T.s < b)) lane = this.word([W.LANE], 99);
      if (this.unseen > 4) g.ui.meter(['Out of sight'], HIDE - this.unseen, HIDE);
      else g.ui.meter(['His nerve'], this.nerve, 100);
      this.keys();
      return !!end;
    });
    return end!;
  }
  /** What he does wrong when somebody is close behind him: too fast round a bend, the engine off, a wheel against the kerb. */
  private slips(dt: number, d: number, calm: number) {
    const T = this.thief!,
      taxi = this.taxi!;
    if (d > 45 || !this.clearView || T.over || taxi.kin || taxi.speed < 6) return;
    if ((this.slipT -= dt) > 0) return;
    this.slipT = lerp(9, 25, calm) * (0.7 + Math.random() * 0.6);
    const u = Math.random();
    if (u < lerp(0.5, 0.25, calm) && taxi.speed < 15) {
      T.stall = lerp(3, 1.8, calm);
      this.g.audio.play('starter', { pos: taxi.position, vol: 0.8 });
      this.word(W.STALL, 6);
    } else if (u < 0.7) {
      T.slip = [(Math.random() < 0.5 ? -1 : 1) * lerp(2.4, 1.3, calm), 1.1];
      this.word(W.WIDE, 15);
    } else if (taxi.speed > 8 && taxi.speed < 15 && calm < 0.7) {
      T.slip = [Math.random() < 0.5 ? -1 : 1, 0.4];
      T.yank = 0.55;
      this.word(W.WIDE, 8);
    }
  }
  /** How well the player's car holds him: 1 before his nose, less beside or behind him, 0 not at all. */
  private beside(d: number) {
    const a = this.taxi!,
      b = this.mine!;
    if (d > 7.5 || Math.abs(b.speed) > 3.5 || this.g.player.vehicle !== b) return 0;
    const f = (b.position.x - a.position.x) * a.fwd.x + (b.position.z - a.position.z) * a.fwd.z,
      [u, w] = a.gap(b);
    if (Math.max(u, w) > 2.6) return 0;
    return f > 1 ? 1 : this.thief!.shut ? 0.8 : 0;
  }
  private keys() {
    const g = this.g,
      P = g.player,
      foot = P.state === 'foot' && !P.vehicle && !this.L.hero.aboard;
    if (foot === this.shown) return;
    this.shown = foot;
    this.L.ui.panel(
      foot
        ? {
            title: [this.info.title],
            keys: [
              ['T', ['From the last crossing']],
              ['X', ['Give up']],
            ],
          }
        : null,
    );
  }
  /** He gets out and runs; Hamid has his taxi again. */
  private async caught(run: Run, ham: Person) {
    const g = this.g,
      taxi = this.taxi!,
      mine = this.mine!;
    g.ui.meter(null);
    g.ui.unmark('goal');
    run.did();
    g.audio.music('explore');
    taxi.brain?.stop();
    taxi.brain = null;
    taxi.setKin(false, 0);
    taxi.ctl = { gas: 0, brake: 1, steer: 0, hand: true };
    const p = taxi.position,
      man = run.person('thief', 'man_c', 'The thief', { x: p.x, z: p.z, y: p.y, yaw: taxi.yaw }, { look: 2 }) as Npc as Person;
    let t = 0;
    await run.until((dt) => (t += dt) > 3 || (!!man.rig && Math.abs(taxi.speed) < 1));
    void man.getIn(taxi, 0, { now: true });
    taxi.driver = null;
    void man.getOut().then(() => !run.over && man.flee(mine.position));
    this.word(W.CAUGHT, 0);
    run.goal(['Stop beside the taxi'], ['Hamid wants to get out.']);
    run.mark('goal', () => taxi.position, 'vehicle');
    await run.until(() => {
      this.keys();
      return mine.position.distanceTo(taxi.position) < 14 && Math.abs(mine.speed) < 1;
    });
    run.did();
    g.ui.unmark('goal');
    g.ui.objective(null);
    await run.guard(Promise.race([ham.getOut(), run.wait(5)]));
    const hw = taxi.model.hw + 1,
      side = { x: p.x + taxi.left.x * hw, z: p.z + taxi.left.z * hw };
    await run.guard(Promise.race([ham.walkTo(side.x, side.z), run.wait(7)]));
    ham.faceTo(g.player.position);
    const n = this.dents,
      pay = Math.max(150, Math.round((PAY - n * 9) / 10) * 10);
    await run.say(W.WHO, n < 2 ? W.THANKS.clean : n < 14 ? W.THANKS.dents : W.THANKS.bad);
    this.L.pay(pay, [n < 2 ? 'Not one scratch on his taxi.' : 'From Hamid, for his taxi.']);
    this.L.friend('Hamid');
    this.L.done(this.info.id, pay);
    ham.faceTo(null);
    void run.say(W.WHO, W.BYE).catch(() => {});
    await run.guard(Promise.race([ham.getIn(taxi, 0), run.wait(9)]));
    await run.wait(1.4);
    this.drives = true;
    this.L.stop();
  }
  /** he sits in his own taxi and drives home */ private drives = false;
  tick(dt: number) {
    this.run?.tick(dt);
    if (!this.on || !this.run || !this.moving) return;
    if (this.shown && this.g.input.pressed('KeyT') && !this.g.ui.blocking) this.unseen = HIDE + 1;
  }
  end() {
    const g = this.g,
      run = this.run,
      [taxi, mine] = [this.taxi, this.mine];
    this.run = null;
    this.moving = this.shown = false;
    this.thief = this.street = null;
    this.goods?.drop();
    this.goods = null;
    run?.stop();
    if (taxi && !taxi.gone) {
      taxi.story = taxi.locked = false;
      taxi.ctl = { gas: 0, brake: 1, steer: 0, hand: false };
      const n = this.way && this.way.path;
      if (this.drives && n) {
        const s = n.project(taxi.position.x, taxi.position.z, 0, 1e9, pr),
          pts: [number, number][] = [];
        for (let q = s + 8; q < Math.min(n.len, s + 500); q += 20) {
          n.at(q, o);
          pts.push([o[0], o[1]]);
        }
        if (pts.length > 2) taxi.setAi({ mode: 'path', points: pts, speed: 9 });
      } else {
        taxi.brain = null;
        taxi.setKin(false);
        taxi.driver = null;
      }
      this.left.push(taxi);
    }
    if (mine && !mine.gone) {
      mine.story = false;
      this.left.push(mine);
    }
    this.drives = false;
    this.taxi = this.mine = null;
    run?.clean(false);
    if (this.hamid) this.hamid.root.visible = true;
    g.ui.unmark('goal');
    g.ui.meter(null);
    g.ui.objective(null);
    if (this.L.on) {
      g.vehicles.heatEnabled = true;
      g.audio.music('explore');
      if (!this.L.hero.aboard && g.player.health > 0) g.player.setControl(true);
    }
    if (this.black) {
      this.black = false;
      void g.ui.fade(0, 0.5);
    }
  }
}
const pr = [0, 0];
