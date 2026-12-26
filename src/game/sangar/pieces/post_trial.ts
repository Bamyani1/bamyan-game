import * as THREE from 'three';
import type { Person } from '../../../actors/person';
import type { Hero } from '../../../actors/player';
import { combat } from '../../../combat';
import { minds } from '../../../combat/mind';
import { soldier } from '../../../combat/soldier';
import type { Blow, Cry, Soldier } from '../../../combat/types';
import { link, PACE } from '../../../combat/view/link';
import { next, VERSIONS } from '../../../core/next';
import type { Game, Vehicle } from '../../../core/types';
import type { Front, Fronts } from '../../../world/town/fronts';
import { glowSample } from '../glow';
import type { Mission, Run } from '../../run';
import { Ground, samples, type Shining } from './post_build';
import { Words } from './post_words';
import { due, GAP, LIMIT, NEAR, SPACES, type Comer, type P, type Space, type Wave } from './space';
/** Not a mission of the story: one minute at the crossroads, to put the old fight beside the new one. ?qa&try=post&t=21.6, tools/qa/post.mjs. Nothing is saved. */
const { hypot, atan2, sin, cos, max, min } = Math,
  far = (a: { x: number; z: number }, b: { x: number; z: number }) => hypot(a.x - b.x, a.z - b.z),
  WORD: Partial<Record<Cry, string>> = { seen: 'There!', loading: 'Loading!' },
  NAME = { old: 'old', new: 'new', aim: 'new, his eyes only while aiming' },
  /** s without a hit until he feels better, health a second: as in the second mission */ REST = 3.6,
  HEAL = 11;
interface Runner {
  wave: Wave;
  who: Comer;
  /** s after its wave began */ t0: number;
  n: Person | null;
  s: Soldier | null;
  look: number;
  stage: 'wait' | 'come' | 'on';
  t: number;
  /** when he saw him last */ sawT: number;
}
type Car = Vehicle & {
  kin: boolean;
  setKin(on: boolean, v?: number): void;
  speed: number;
  beam?: boolean;
  ctl?: { gas: number; brake: number; steer: number; hand: boolean };
  place(x: number, z: number, yaw: number): void;
};
const length = (l: P[]) => l.reduce((s, p, i) => (i ? s + hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0);

export class Post {
  state: 'dark' | 'walk' | 'fight' | 'quiet' | 'card' | 'lost' = 'dark';
  space!: Space;
  words: Words;
  /** s of the fight, or since its end */ t = 0;
  secs = 0;
  shots = 0;
  hits = 0;
  hurts = 0;
  won = false;
  starts = 0;
  /** when each wave began and when its first man had come */ begun: number[] = [];
  came: number[] = [];
  runners: Runner[] = [];
  car: Car | null = null;
  private g: Game;
  private ground: Ground | null = null;
  private parked: Vehicle | null = null;
  private front: Front | null = null;
  private busy = false;
  private again = false;
  private hurtT = 99;
  private tipped = false;
  /** what Latif says next, and when he spoke last */ private later: { t: number; say: string } | null = null;
  private saidT = 0;
  private taught = false;
  private pulled = 0;
  private dogged = false;
  private ride: { t: number; stood: number; wave: Wave } | null = null;
  private glare: Shining = { at: new THREE.Vector3(), k: 0, color: 0xfff0d8, far: 34, power: 44 };
  constructor(private m: Run) {
    const g = (this.g = m.g),
      w = combat(g);
    this.words = new Words(g);
    const place = () => this.words.place(),
      wound = g.on('player:damage', () => {
        this.hurts++;
        this.hurtT = 0;
      }),
      shot = g.on('combat:shot', (e) => {
        if (e.by === w.me && this.state === 'fight') this.shots++;
      }),
      hit = g.on('combat:hurt', (e) => {
        if (e.by === w.me && this.state === 'fight') this.hits++;
      });
    g.engine.before.push(place);
    m.after(() => {
      g.engine.before.splice(g.engine.before.indexOf(place), 1);
      for (const f of [wound, shot, hit]) f();
      this.words.end();
      this.sweep();
      this.clear();
      this.shops(false);
      g.sky.nightFill = 0;
      g.audio.action?.('auto');
    });
    /* he is beaten: this sees to it, not the mission's card */ m.fail = () => this.lost(null);
  }
  private get P() {
    return this.g.player as unknown as Hero;
  }
  private get war() {
    return combat(this.g);
  }

  // ---- the place ----
  private clear() {
    this.ground?.end();
    this.ground = null;
    this.parked?.remove();
    this.parked = null;
    this.car?.remove();
    this.car = null;
    for (const id of ['post_parked', 'post_truck']) this.m.cars.delete(id);
  }
  private build() {
    const s = SPACES[next.place],
      g = this.g;
    if (this.space === s && this.ground) return;
    this.clear();
    this.space = s;
    this.ground = new Ground(g, s);
    this.ground.more = [this.glare];
    minds(g).ground.touch(s.start.at[0], s.start.at[1], 8);
  }
  /** Cars that took bullets are changed for whole ones, the others only go back to their places. */
  private cars() {
    const g = this.g,
      s = this.space,
      sound = (v: Vehicle | null) => !!v && !v.dead && v.health >= v.maxHealth && !!v.root.parent,
      c = s.cover.find((q) => q.kind === 'car'),
      r = s.waves.find((q) => q.ride)?.ride;
    if (!c) this.parked?.remove();
    if (!c) this.parked = null;
    else if (!sound(this.parked)) {
      this.parked = this.m.car('post_parked', 'corolla', { x: c.at[0], y: g.world.heightAt(...c.at), z: c.at[1], yaw: c.yaw }, { locked: true });
    }
    if (!r) return;
    const yaw = atan2(r.to[0] - r.from[0], r.to[1] - r.from[1]);
    if (!sound(this.car))
      this.car = this.m.car(
        'post_truck',
        'hilux',
        { x: r.from[0], y: g.world.heightAt(...r.from), z: r.from[1], yaw },
        { color: 0x6d6a60, locked: true },
      ) as Car;
    const v = this.car!;
    v.setAi(null);
    v.beam = false;
    v.place(r.from[0], r.from[1], yaw);
  }
  /** The shops of the street are shut, as in the second mission; one of them lets the first men out. */
  private shops(shut: boolean) {
    const F = (this.g.npcs as unknown as { ambient?: { folk?: { fronts?: Fronts | null } } }).ambient?.folk?.fronts;
    if (!F) return;
    if (this.front) {
      this.front.held = false;
      this.front = null;
    }
    if (F.free !== shut) {
      F.free = shut;
      F.now();
    }
    if (!shut || this.space.id === 'old') return;
    const [x, z] = this.space.waves[0].men[0].from[1],
      f = F.list.map((q) => ({ q, d: hypot(...(F.at(q.u, q.u.w / 2, 0).map((v, i) => v - (i ? z : x)) as P)) })).sort((a, b) => a.d - b.d)[0];
    if (!f || f.d > 4) return;
    this.front = f.q;
    f.q.held = true;
    F.shut(f.q, true, true);
  }
  private open() {
    const F = (this.g.npcs as unknown as { ambient?: { folk?: { fronts?: Fronts | null } } }).ambient?.folk?.fronts;
    if (F && this.front) F.shut(this.front, false);
  }

  // ---- from the start ----
  private sweep() {
    const w = this.war,
      g = this.g;
    for (const r of this.runners) {
      r.s?.remove();
      r.n?.remove();
    }
    this.runners = [];
    this.ride = null;
    this.glare.k = 0;
    w.clear();
    const f = w.fx as unknown as { marks: THREE.InstancedMesh; rides: (unknown | null)[]; update(dt: number): void },
      none = new THREE.Matrix4().makeScale(0, 0, 0);
    /* dust and smoke are over at once */ f.update(60);
    for (let i = 0; i < f.marks.count; i++) f.marks.setMatrixAt(i, none);
    f.marks.instanceMatrix.needsUpdate = true;
    f.rides.fill(null);
    this.words.clear();
    g.ui.teach(null);
    g.ui.hush();
    g.ui.objective(null);
    g.ui.unmark('post_crate');
  }
  /** Everything as at the first time. The page stays. */
  async restart(quick = false) {
    if (this.busy) {
      this.again = true;
      return;
    }
    this.busy = true;
    const g = this.g,
      m = this.m,
      w = this.war,
      P = this.P;
    do {
      this.again = false;
      this.state = 'dark';
      w.calm(99);
      await m.guard(g.ui.fade(1, quick ? 0.01 : 0.22));
      this.sweep();
      this.build();
      this.cars();
      this.shops(true);
      const { at, yaw } = this.space.start;
      m.put({ x: at[0], y: g.world.heightAt(...at), z: at[1], yaw });
      P.respawn(at[0], at[1], yaw);
      P.camera.reset(yaw);
      minds(g).set({ harm: 1, ...this.space.rules });
      for (const wave of this.space.waves) for (const [k, who] of wave.men.entries()) this.runners.push(this.runner(wave, who, k));
      this.words.at(`${NAME[next.version]}   ·   place: ${next.place}`);
      this.music('tense');
      g.emit('next:change', {});
      void w.guns.give('ak', { rounds: 30, spare: 240, draw: false }).then(() => w.guns.draw(null));
      Object.assign(this, {
        t: 0,
        secs: 0,
        shots: 0,
        hits: 0,
        hurts: 0,
        hurtT: 99,
        won: false,
        begun: [],
        came: [],
        tipped: false,
        later: null,
        saidT: 0,
        taught: false,
        pulled: 0,
        dogged: false,
      });
      this.starts++;
      let t = 0;
      await m.until((dt) => (t += dt) > 0.12 && ((w.guns.own.length > 0 && this.runners.every((r) => !r.n || !!r.n.rig)) || t > 1.2));
      this.board();
      await m.until((dt) => (t += dt) > 0.2);
    } while (this.again);
    w.me.safe = 0;
    w.me.saved = (b) => this.lost(b);
    this.state = 'walk';
    this.busy = false;
    m.goal(['Go to the crate']);
    g.ui.mark({ id: 'post_crate', pos: this.ground!.crate, kind: 'objective' });
    void g.ui.fade(0, 0.35);
  }
  /** No music in the new version, today's in the old one. */
  private music(k: 'tense' | 'chase' | null) {
    const a = this.g.audio;
    a.action?.(next.on ? null : 'auto');
    a.music(next.on ? null : k);
  }
  private runner(wave: Wave, who: Comer, k: number): Runner {
    const go = next.on ? PACE.foe : 4.6,
      r: Runner = {
        wave,
        who,
        t0: max(0, wave.t + k * GAP - length([...who.from, who.at]) / go),
        n: null,
        s: null,
        look: 50 + (this.runners.length % 5),
        stage: 'wait',
        t: 0,
        sawT: -99,
      };
    /* those who wait out of sight are there from the beginning, so that nothing has to be loaded in the fight */ if (who.from.length || wave.ride)
      this.spawn(r);
    return r;
  }
  private spawn(r: Runner) {
    const g = this.g,
      i = this.runners.indexOf(r),
      [x, z] = r.who.from[0] ?? r.wave.ride?.from ?? r.who.at,
      to = this.space.crate.at;
    r.n = g.npcs.spawn({
      model: r.look % 2 ? 'looter_b' : 'looter_a',
      look: r.look,
      x,
      z,
      y: g.world.heightAt(x, z),
      yaw: atan2(to[0] - x, to[1] - z),
      id: `post_${r.wave.id}${i < 0 ? this.runners.length : i}`,
      story: true,
      health: 100,
    }) as unknown as Person;
    /* shots do not make him duck and hold his head while he waits */ r.n.foe = true;
  }
  private board() {
    let i = 0;
    if (this.car) for (const r of this.runners) if (r.wave.ride && r.n) void r.n.getIn(this.car, i++, { now: true });
  }

  // ---- the fight ----
  get left() {
    return this.runners.filter((r) => r.stage !== 'wait' && r.s?.alive).length;
  }
  private begin() {
    const g = this.g;
    this.state = 'fight';
    this.t = 0;
    this.m.goal(null);
    g.ui.unmark('post_crate');
    g.ui.teach(null);
    this.music('chase');
  }
  private wave(i: number) {
    const w = this.space.waves[i];
    this.begun[i] = this.t;
    if (w.dog) {
      const p = w.men[0].from[0] ?? w.men[0].at;
      this.bark(p);
    }
    if (w.id === 'west') this.open();
    if (w.say) this.later = { t: w.dog ? 0.9 : 0, say: w.say };
    if (w.ride && this.car) {
      this.ride = { t: 0, stood: -1, wave: w };
      const { from, to, speed } = w.ride,
        v = this.car,
        l = hypot(to[0] - from[0], to[1] - from[1]);
      /* it is on its way already */ v.setKin(true);
      v.setKin(false, speed);
      v.speed = speed;
      v.setAi({ mode: 'path', points: [from, [to[0] + ((to[0] - from[0]) / l) * 4, to[1] + ((to[1] - from[1]) / l) * 4]], speed });
    }
  }
  private bark(p: P) {
    const g = this.g;
    g.audio.play('dog', { pos: new THREE.Vector3(p[0], g.world.heightAt(...p) + 0.5, p[1]), vol: 1 });
  }
  private sound(k: string, o: Parameters<Game['audio']['play']>[1] = {}) {
    if (this.g.audio.has?.(k)) this.g.audio.play(k, o);
  }
  private latif(t: string) {
    const g = this.g;
    this.saidT = this.t;
    g.ui.hush();
    this.sound('radio_on', { vol: 0.6 });
    void g.ui.say('Sohrab', [t], undefined, 1.6).then(() => this.sound('radio_off', { vol: 0.5 }));
  }
  private arm(r: Runner) {
    const g = this.g;
    r.s = soldier(g, r.n!, { side: 'them', gun: 'ak', id: r.n!.id, grenades: 0, spare: 600 }, { squad: 'all' });
    r.s.rest(true);
    if (this.space.words)
      r.s.onCry = (c) => {
        const t = WORD[c];
        if (t && this.state === 'fight') this.words.cry(r.n!, t);
      };
  }
  /** His own head takes over. */
  private free(r: Runner) {
    if (r.stage === 'on') return;
    r.stage = 'on';
    const i = this.space.waves.indexOf(r.wave);
    this.came[i] ??= this.t;
    if (!r.s?.alive) return;
    r.s.rest(false);
    minds(this.g).alarm();
  }
  private come(r: Runner) {
    r.stage = 'come';
    r.t = 0;
    if (!r.n) this.spawn(r);
  }
  private men(dt: number) {
    for (const r of this.runners) {
      const b = this.begun[this.space.waves.indexOf(r.wave)];
      if (b === undefined) continue;
      if (r.stage === 'wait' && !r.wave.ride && this.t - b >= r.t0) this.come(r);
      if (r.stage !== 'come') continue;
      r.t += dt;
      const n = r.n!;
      if (!n.rig) continue;
      if (!r.s) {
        this.arm(r);
        if (r.wave.ride) continue;
        const way = [...r.who.from.slice(1), r.who.at].map(([x, z]) => ({ x, z }));
        if (r.who.from.length) void r.s!.go(way, { run: true }).then(() => this.free(r));
        else this.free(r);
      } else if (r.t > 6 && !n.ride) this.free(r);
    }
  }
  /** Who sees him for the first time, or again after a while, calls it out. The mind calls only when nobody had told them yet. */
  private spy() {
    if (!this.space.words) return;
    const now = this.g.time,
      me = this.war.me;
    for (const r of this.runners) {
      if (r.stage !== 'on' || !r.s?.alive || !minds(this.g).of(r.s)?.sees(me)) continue;
      if (now - r.sawT > 8) (r.s as Soldier & { cry(c: Cry): void }).cry('seen');
      r.sawT = now;
    }
  }
  private drive(dt: number) {
    const q = this.ride,
      v = this.car;
    if (!q || !v) return;
    q.t += dt;
    const to = q.wave.ride!.to,
      d = hypot(v.position.x - to[0], v.position.z - to[1]),
      mine = this.runners.filter((r) => r.wave === q.wave);
    if (q.stood < 0) {
      if (d < 26 && q.t - dt < 1.5 && q.t >= 1.5) this.sound('car_brake', { pos: v.position });
      if (d > max(2, v.speed ** 2 / 8.2) && q.t < 9 && !v.dead && !(q.t > 2.5 && Math.abs(v.speed) < 0.4)) return;
      q.stood = 0;
      /* far off it moves without wheels: from here on it brakes */ if (v.kin) v.setKin(false, v.speed);
      v.setAi(null);
      if (v.ctl) Object.assign(v.ctl, { gas: 0, brake: 1, steer: 0, hand: true });
      this.sound('car_handbrake', { pos: v.position });
      return;
    }
    const was = q.stood;
    q.stood += dt;
    if (was < 0.25 && q.stood >= 0.25) {
      if (!v.dead) v.beam = true;
      this.sound('lamp_switch', { pos: v.position });
      mine.forEach((r) => {
        this.come(r);
        void r.n!.getOut().then(() => this.free(r));
      });
    }
    if (q.stood > 6) for (const r of mine) if (r.n?.ride) r.n.ride.end(false);
    this.glare.k = v.beam && !v.dead ? 1 : 0;
    this.glare.at.set(v.position.x + sin(v.yaw) * 4.2, v.position.y + 0.9, v.position.z + cos(v.yaw) * 4.2);
  }
  private fight(dt: number) {
    const W = this.space.waves,
      i = this.begun.length,
      s = this.space;
    this.t += dt;
    this.secs = this.t;
    const last = this.runners.filter((r) => W.indexOf(r.wave) < i),
      out = last.every((r) => r.stage === 'on'),
      alive = last.filter((r) => r.stage === 'on' && r.s?.alive).length;
    if (i < W.length && (!i || due(W[i], this.t - this.begun[i - 1], alive, out))) this.wave(i);
    if (this.later && (this.later.t -= dt) <= 0) {
      this.latif(this.later.say);
      this.later = null;
    } else if (s.tip && !this.tipped && !this.later && this.t > s.tip.t && this.t - this.saidT > 4 && this.begun.length < W.length) {
      this.tipped = true;
      this.latif(s.tip.say);
    }
    this.men(dt);
    this.drive(dt);
    this.spy();
    if (i === W.length && out && !alive) this.finish(true);
    else if (this.t > LIMIT) this.finish(false);
  }
  private finish(won: boolean) {
    this.won = won;
    this.state = 'quiet';
    this.t = 0;
    this.war.calm(999);
    minds(this.g).set({ ...this.space.rules, sight: 0.1, hot: false });
    for (const r of this.runners) if (r.s?.alive) r.s.rest(true);
    if (this.car?.beam) {
      this.car.beam = false;
      this.glare.k = 0;
      this.sound('lamp_switch', { pos: this.car.position });
    }
    this.music(null);
  }
  private quiet(dt: number) {
    this.t += dt;
    if (!this.dogged && this.t > 2.6) {
      this.dogged = true;
      this.bark([300, -214]);
    }
    if (this.t < 4) return;
    this.state = 'card';
    const all = this.runners.length,
      down = this.runners.filter((r) => r.stage !== 'wait' && !r.s?.alive).length,
      v = VERSIONS[(VERSIONS.indexOf(next.version) + 1) % 3];
    this.words.card({
      title: this.won ? 'The crossroads is quiet' : 'That was a long one',
      facts: [
        ['Time', `${Math.round(this.secs)} seconds`],
        ['Hits', `${min(this.hits, this.shots)} of ${this.shots} shots`],
        ...(this.won ? [] : ([['Men down', `${down} of ${all}`]] as [string, string][])),
      ],
      next: NAME[v],
    });
  }
  /** Hit once too often. */
  private lost(b: Blow | null) {
    if (this.state === 'lost' || this.state === 'dark') return true;
    this.state = 'lost';
    this.t = 0;
    this.war.calm(99);
    if (b) this.P.tumble(0, this.P.position.clone().addScaledVector(b.dir, -3));
    return true;
  }

  // ---- every frame ----
  private keys() {
    const g = this.g,
      I = g.input;
    if (g.ui.blocking) return;
    if (I.pressed('KeyN')) {
      if (I.down('ShiftLeft') || I.down('ShiftRight')) next.place = next.place === 'old' ? 'new' : 'old';
      else {
        next.version = VERSIONS[(VERSIONS.indexOf(next.version) + 1) % 3];
        next.place = next.version === 'old' ? 'old' : 'new';
      }
      I.take('KeyN');
      void this.restart();
    }
    const by = +I.pressed('Equal') - +I.pressed('Minus');
    if (by) {
      next.lens = max(55, min(75, next.lens + by * 5));
      this.words.short(`Lens ${next.lens}`);
    }
    if (I.pressed('Digit0')) {
      next.bob = next.bob ? 0 : 1;
      this.words.short(next.bob ? 'Bob on' : 'Bob off');
    }
    for (const k of ['Equal', 'Minus', 'Digit0']) I.take(k);
    if (I.pressed('Enter') && (this.state === 'card' || this.state === 'lost')) {
      I.take('Enter');
      void this.restart();
    }
  }
  /** Is it in his hands? */ private get armed() {
    return !!this.war.guns.now || link.gun.out;
  }
  private walk(dt: number) {
    const g = this.g,
      guns = this.war.guns,
      d = far(this.P.position, this.ground!.crate);
    if (this.armed) return this.begin();
    if (!next.on) {
      if (d < NEAR && guns.own[0] && !this.pulled) {
        this.pulled = 1;
        guns.draw(guns.own[0]);
      }
      return;
    }
    if (d < 6 !== this.taught) {
      this.taught = d < 6;
      g.ui.teach(this.taught ? ['{V} take the gun'] : null);
      if (this.taught) g.ui.unmark('post_crate');
      else g.ui.mark({ id: 'post_crate', pos: this.ground!.crate, kind: 'objective' });
    }
    /* until the new gun reads V itself (src/combat/view): drop these three lines then */ if (g.input.pressed('KeyV')) this.pulled = 0.2;
    else if (this.pulled > 0 && (this.pulled -= dt) <= 0 && !(guns as unknown as { next: unknown }).next && guns.own[0]) guns.draw(guns.own[0]);
  }
  update(dt: number) {
    this.words.update(dt);
    this.keys();
    if (this.state === 'dark') return;
    const P = this.P;
    this.hurtT += dt;
    if (this.hurtT > REST && P.health < P.maxHealth && this.state !== 'lost') P.heal(HEAL * dt);
    if (this.state === 'walk') this.walk(dt);
    else if (this.state === 'fight') this.fight(dt);
    else if (this.state === 'quiet') this.quiet(dt);
    else if (this.state === 'lost' && (this.t += dt) > 0.7) void this.restart();
  }
}
async function fight(m: Run) {
  const g = m.g,
    p = (m.data.post = new Post(m));
  (window as unknown as { __post: Post }).__post = p;
  g.sky.nightFill = 0.9;
  m.each((dt) => p.update(dt), true);
  await p.restart(true);
}
export const TRIAL: Mission = {
  id: 's00_post',
  title: 'The crossroads',
  dari: '',
  sub: ['Go to the crate'],
  at: SPACES.new.start.at,
  hour: 21.6,
  traffic: 0,
  ambient: 0,
  heat: false,
  kids: false,
  warm: async () => [glowSample(), ...samples()],
  steps: [{ id: 'fight', enter: fight, update: () => false }],
};
/** One minute at the crossroads: ?qa&try=post. */
export function tryPost(g: Game) {
  return (g.missions as unknown as { go(m: Mission, from: number, keep: Record<string, unknown>): Promise<void> }).go(TRIAL, 0, {});
}
