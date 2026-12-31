import type { Pair } from '../../core/read';
import type { NpcModel, Vehicle } from '../../core/types';
import { riding } from '../../horses';
import type { Steed } from '../../horses/steed';
import { gate, type Gate } from './arch';
import type { Help } from '../guide';
import { Run, Stop, type Mission } from '../run';
import { vec, type Spot } from '../kit';
import { Act } from '../life/act';
import type { Best } from '../free';
import { Lap, type Course } from './course';
import type { Body } from './field';
import { Rivals, type Entry, type Grid } from './rivals';
/** 83.42 is 1:23.4 */
export const clock = (t: number) => {
  const n = Math.round(t * 10);
  return `${Math.floor(n / 600)}:${String(Math.floor((n % 600) / 10)).padStart(2, '0')}.${n % 10}`;
};
/** What he sits on: a vehicle or a horse. */
export interface Mount {
  look: string;
  car?: Vehicle;
  horse?: Steed;
  /** his own, or one he came with: it goes back to where it stood */ from?: Spot;
}
/** A round through gates against the clock, in free play: the gate at the start, the one who gives the word, and all from the black screen before to the one after. */
export abstract class Trial extends Act {
  locks = false;
  rides = true;
  races = true;
  within = 160;
  sight = 220;
  protected run: Run | null = null;
  course: Course | null = null;
  lap: Lap | null = null;
  protected t = 0;
  private arch: Gate | null = null;
  private black = false;
  private moving = false;
  private lent: Vehicle | null = null;
  /** the gate as it stands there all day */ protected abstract arches: { x: number; z: number; yaw: number; half: number };
  protected abstract host: [model: NpcModel, name: string];
  protected abstract aim: Pair;
  protected help: Help = {};
  protected how: Pair = ['Ride through every gate. Press T to start again.'];
  protected abstract lay(run: Run): Course;
  /** What has to be loaded before anybody lines up. */ protected bring(): Promise<unknown> | null {
    return null;
  }
  /** Puts him in the saddle at the start. */ protected abstract saddle(run: Run, c: Course): Promise<Mount> | Mount;
  /** The cars of the others: they are loaded before the race. */ protected get against(): Entry[] {
    return [];
  }
  /** Who races against him. */ protected rivals(_run: Run, _c: Course): Rivals | null {
    return null;
  }
  /** How many people walk about during the round, 0 to 1. */ protected walkers = 0.35;
  protected foes: Rivals | null = null;
  protected grid: Grid = { gap: 8.5, side: 2 };
  /** Money for the first, the second and the third. */ protected prize = [300, 150, 80];
  /** Where he waits for the word: behind the others. */
  protected spot0(c: Course) {
    return this.foes ? Rivals.spot(c, this.grid, this.foes.of - 1) : c.line.at(c.start - 7);
  }
  /** Pays him for his place and says so. */
  protected paid() {
    const n = this.prize[this.foes!.place - 1] ?? 0;
    this.L.pay(n);
    return n ? `${n} afghani in prize money.` : 'Only the first three win money.';
  }
  protected get won() {
    return this.times[this.info.id]?.won ?? 0;
  }
  /** Every picture of the round. */ protected during(_run: Run, _c: Course, _lap: Lap, _dt: number) {}
  protected away(_run: Run) {}
  /** What stands over the bar. */ protected abstract line(lap: Lap, n: number): Pair;
  /** Before the last curtain. */ protected home(_run: Run) {}
  /** After it: money, records, words. */ protected abstract told(before: Best | undefined): void;
  get times() {
    return (this.L.save.times ??= {});
  }
  get record() {
    const b = this.times[this.info.id];
    return b && clock(b.best);
  }
  can() {
    return super.can() && !this.g.vehicles.wanted;
  }
  keep() {
    return this.on;
  }
  build() {
    this.raise();
    const [m, n] = this.host,
      p = this.person(m, n, 0.1, 1.55);
    p.brain = () => {
      p.ts = 0;
    };
  }
  private raise() {
    const a = this.arches;
    this.arch ??= gate(this.g, a, a.half, 5.2);
    if (this.root) this.g.engine.adopt(this.arch.root);
  }
  private fell() {
    this.arch?.remove();
    this.arch = null;
  }
  hide() {
    this.fell();
    super.hide();
  }
  idle(_dt: number, d: number) {
    if (d < 60) this.arch?.wave(this.g.time);
  }
  /** One that was lent to him and that he left somewhere goes when he is far off. */
  onClock(t: number) {
    super.onClock(t);
    const v = this.lent;
    if (!v || this.on || this.g.player.vehicle === v || v.position.distanceTo(this.g.player.position) < 90) return;
    v.remove();
    this.lent = null;
  }
  begin() {
    this.go(null);
  }
  private go(m: Mount | null) {
    const run = (this.run = new Run(
      this.g,
      { id: this.info.id, title: this.info.title, sub: ['', ''], at: [0, 0], hour: 0, traffic: 0, ambient: 0, heat: false, steps: [] } as Mission,
      () => {},
    ));
    void this.play(run, m).catch((e) => {
      if (e instanceof Stop) return;
      console.error('race', e);
      if (this.run === run) this.L.stop();
    });
  }
  /** Off his motorbike or out of the saddle, on the black screen. */
  private off(m: Mount) {
    const g = this.g,
      R = riding();
    if (m.horse && R) {
      if (R.cur === m.horse) R.leave(true);
      const h = m.horse.home;
      m.horse.put(h.x, h.z, h.yaw);
    }
    if (g.player.vehicle) g.vehicles.exit();
    if (m.from) (m.car as Body).place(m.from.x, m.from.z, m.from.yaw);
    else m.car?.remove();
  }
  mount: Mount | null = null;
  /** what he rode in the round he broke off */ protected kept: Vehicle | undefined;
  /** where that stood, when it is already on its way to the start */ protected left: Spot | undefined;
  private async curtain(run: Run, to: 0 | 1) {
    this.black = true;
    await run.guard(this.g.ui.fade(to, 0.45));
    this.black = !!to;
  }
  private async play(run: Run, again: Mount | null) {
    const g = this.g,
      P = g.player,
      R = riding();
    this.moving = false;
    this.t = 0;
    P.setControl(false);
    await this.curtain(run, 1);
    if (again) this.off(again);
    this.kept = again?.from ? again.car : undefined;
    this.left = undefined;
    this.fell();
    g.vehicles.clearHeat();
    g.vehicles.heatEnabled = false;
    g.vehicles.setTraffic(0);
    g.npcs.setAmbient(this.walkers);
    P.heal(100);
    const wait = this.bring();
    if (wait) await run.guard(wait);
    const cars = g.vehicles.need(this.against.map(([look]) => look));
    if (cars) await run.guard(cars);
    const c = (this.course = this.lay(run));
    this.foes = this.rivals(run, c);
    const m = (this.mount = await run.guard(this.saddle(run, c)));
    if (R) R.waits = true;
    const yaw = c.line.at(c.start).yaw;
    P.camera.release();
    P.camera.yaw = yaw;
    P.camera.pitch = -0.1;
    if (!m.horse) P.setControl(false);
    const lap = (this.lap = new Lap(c, P.position)),
      n = c.gates.length,
      splits: number[] = [],
      old = this.times[this.info.id];
    g.audio.music('tense');
    const goal = () => run.goal(this.aim, this.how, this.help),
      seated = () => (m.car ? P.vehicle === m.car : R?.cur === m.horse && R!.riding),
      beast = () => (m.car ? m.car.position : m.horse!.p),
      mark = () =>
        run.mark(
          'goal',
          vec({ x: lap.goal.x, y: g.world.floorAt(lap.goal.x, lap.goal.z), z: lap.goal.z }),
          'objective',
          lap.last ? ['Finish', 'پایان'] : undefined,
          true,
        ),
      bar = () => g.ui.meter(this.line(lap, n), Math.max(0, lap.at - c.start), c.end - c.start);
    run.after(() => g.ui.meter(null));
    goal();
    mark();
    bar();
    await run.wait(0.5);
    await this.curtain(run, 0);
    await run.wait(0.4);
    for (const q of ['3', '2', '1']) {
      g.ui.count(q);
      g.audio.play('ui_click', { vol: 0.9, rate: 0.7 });
      await run.wait(1);
    }
    g.ui.count('Go!', 1.1);
    g.audio.play('whistle', { vol: 0.9 });
    g.audio.music('chase');
    if (R) R.waits = !(R.quiet = true);
    if (!m.horse) P.setControl(true);
    this.moving = true;
    this.away(run);
    this.foes?.go();
    let on = true;
    await run.until((dt) => {
      this.t += dt;
      if (m.car?.dead) {
        g.ui.toast([this.info.title], [`The ${m.look} is wrecked. Come back for another one.`]);
        this.L.stop();
        return false;
      }
      if (seated() !== on) {
        on = !on;
        if (on) {
          goal();
          mark();
        } else {
          run.goal([m.horse ? 'Get back on the horse' : `Get back ${m.look === 'motorbike' ? 'on' : 'in'} the ${m.look}`], ['Press E next to it']);
          run.mark('goal', beast);
        }
      }
      const did = lap.step(P.position);
      if (did === 'missed') g.ui.toast(['Gate missed'], ['Turn back and go through it.']);
      if (did === 'gate' || did === 'home') {
        splits.push(Math.round(this.t * 10) / 10);
        g.audio.play('ui_objective', { vol: 0.5 });
        const was = old?.at.length === n ? old.at[lap.next - 1] : undefined,
          d = was === undefined ? 0 : this.t - was;
        if (did === 'home') return true;
        if (was !== undefined) g.ui.count(`${d < 0 ? '-' : '+'}${Math.abs(d).toFixed(1)}`, 1.3);
        if (on) mark();
      }
      this.foes?.step(lap);
      this.during(run, c, lap, dt);
      bar();
      return false;
    });
    this.moving = false;
    const best = !old || this.t < old.best;
    if (best) this.times[this.info.id] = { ...old, best: Math.round(this.t * 10) / 10, at: splits };
    g.ui.unmark('goal');
    g.ui.meter(null);
    run.goal(null);
    this.foes?.finish();
    if (this.foes?.place === 1) this.times[this.info.id].won = (this.times[this.info.id].won ?? 0) + 1;
    this.home(run);
    g.audio.music(null);
    await run.wait(2.6);
    await this.curtain(run, 1);
    this.off(m);
    this.mount = null;
    const s = this.stand;
    P.teleport(s.x, s.z, s.yaw, s.y);
    P.camera.yaw = s.yaw;
    this.L.done(this.info.id);
    this.L.stop();
    this.told(old);
  }
  tick(dt: number) {
    this.run?.tick(dt);
    const P = this.g.player,
      foot = P.state === 'foot' && !P.vehicle && !this.L.hero.aboard;
    if (!this.on || !this.run || !this.moving) return;
    if (this.g.input.pressed('KeyT') && !this.g.ui.blocking) {
      const m = this.mount;
      this.close(false);
      this.go(m);
      return;
    }
    if (foot === this.shown) return;
    this.shown = foot;
    this.L.ui.panel(
      foot
        ? {
            title: [this.info.title],
            keys: [
              ['T', ['Start again']],
              ['X', ['Give up']],
            ],
          }
        : null,
    );
  }
  private shown = false;
  /** `all` false: the next round begins at once with the same mount. */
  private close(all: boolean) {
    const g = this.g,
      run = this.run,
      R = riding();
    this.run = null;
    this.moving = this.shown = false;
    run?.stop();
    run?.clean(false);
    g.ui.unmark('goal');
    g.ui.count('');
    if (R) R.waits = R.quiet = false;
    if (!all) return;
    const m = this.mount;
    this.mount = null;
    if (m?.car && !m.from) {
      this.lent = m.car;
      m.car.story = false;
    }
    g.ui.objective(null);
    if (this.root) this.raise();
    if (this.L.on) {
      g.vehicles.setTraffic(0.6);
      g.npcs.setAmbient(0.8);
      g.vehicles.heatEnabled = true;
      g.audio.music('explore');
      if (!this.L.hero.aboard && g.player.health > 0) g.player.setControl(true);
    }
    if (this.black) {
      this.black = false;
      void g.ui.fade(0, 0.5);
    }
  }
  end() {
    this.close(true);
  }
  /** The vehicle for it: the one he came with, one of this look that he sits in or that is his and stands here, or a lent one. */
  protected take(look: string, at: { x: number; z: number; yaw: number }, lend: () => Vehicle, came?: Vehicle): Mount {
    const g = this.g,
      W = this.L.wheels,
      v = g.player.vehicle,
      r = W.near(this.spot.x, this.spot.z, 30).find((q) => q.look === look && q.hp > 0.5),
      own = this.kept ?? came ?? (v && (v.look ?? v.kind) === look && v.health > v.maxHealth * 0.5 ? v : r && W.car(r));
    if (v && v !== own) g.vehicles.exit();
    const from = this.left ?? (own ? { x: own.position.x, y: own.position.y, z: own.position.z, yaw: own.yaw } : undefined),
      car = own ?? lend();
    if (own) (own as Body).place(at.x, at.z, at.yaw);
    if (g.player.vehicle !== car) g.vehicles.enter(car);
    return { look, car, from };
  }
}
