import * as THREE from 'three';
import type { CameraShot, Game, Npc, NpcModel, V3, Vehicle, VehicleKind } from '../core/types';
import { digits, heardTime, readTime, titleTime, type Fact, type Pair } from '../core/read';
import { spot, vec, type At, type Spot } from './kit';
import type { TaleInfo } from './sangar/info';
import { Guide, type Help, type Lesson } from './guide';
import { reach, type How, type Reach } from '../actors/grasp';
import type { Hero } from '../actors/player';
import { SOLID } from '../core/physics';
import { mood, type Mood } from '../actors/moods';
import { combat } from '../combat';
import { minds } from '../combat/mind';
import { along, Nearness, type Unit } from './near';
import type { Soldier } from '../combat/types';
/** Thrown into a step when its mission fails, restarts or is replaced. */
export class Stop extends Error {}
/* what still waits in a mission when it ends is let go of: that is no error */ globalThis.addEventListener?.(
  'unhandledrejection',
  (e) => e.reason instanceof Stop && e.preventDefault(),
);
/** enter runs first; then update runs each frame until it returns true; exit always runs. A step with `back` is a checkpoint: `back` puts the world in order when play resumes there. */
export interface Step {
  id: string;
  back?(m: Run): void | Promise<void>;
  enter?(m: Run): void | Promise<void>;
  update?(m: Run, dt: number): boolean | void;
  exit?(m: Run): void;
}
export interface Mission extends Partial<TaleInfo> {
  id: string;
  title: string;
  dari?: string;
  sub: Pair;
  /** who wants what, and why now, in one or two short sentences; shown under the title instead of `sub`, and in the pause menu */ why?: Pair;
  /** no title over its first moments: the card comes later, or never */ quiet?: boolean;
  /** 'map': the way to a goal stands on the maps alone. No arrows on the ground, its sign in the picture only from close by, and a column of light only where a mark asks for it with 'here' */ guide?: 'map';
  /** a place by its name in kit.ts, or [x, z] */ at: At;
  hour: number;
  traffic: number;
  ambient: number;
  heat: boolean;
  /** false: no children in the street, for every mission with a fight */ kids?: boolean;
  /** season and weather; summer and calm without it */ sky?: Parameters<Game['sky']['scene']>[0];
  next?: string;
  pay?: number;
  /** metres by which a place counts from farther off than its step says; the last steps to a thing he goes by himself */ wide?: number;
  /** who gives the money, and what for */ paid?: Pair;
  steps: Step[];
}
type Face = Npc | Game['player'];
/** Who speaks, the English line, the Dari line where there is one. */
export type Said = [who: string, en: string, fa?: string];
export interface Beat {
  who?: string;
  text?: string;
  dari?: string;
  secs?: number;
  cam?: CameraShot | (() => CameraShot);
  do?: () => void;
  /** he keeps his controls and the signs on the screen; `cam` does not count */ live?: boolean;
  /** for so many seconds nobody speaks and the camera stays as it is */ quiet?: number;
  /** what a face shows; it stays until the next mood or the end of the mission, `'calm', 0` gives back the everyday face */ mood?: [
    who: Face | (() => Face | null | undefined),
    what: Mood,
    power?: number,
  ];
}
/** A talk on the way, see `walk`. */
interface Talk {
  /** he who talks with him; more than 9 m away, or null: they wait for each other */ with?: () => V3 | null;
  /** an enemy this near, in metres, and they are silent: 14 */ near?: number;
  /** anything else that makes them silent, such as men who are not in combat(g) */ hush?: () => boolean;
}
/** Jan Mohsen's motorbike, the same red one in every mission. */
export const BIKE = 0x7a1512;
/** From so many metres the sign of a goal stands in the picture of a mission that is guided by the map. */
const CLOSE = 40;
type Where = At | V3 | Spot | (() => V3);
const here = (g: Game, w: At | Spot) => (typeof w === 'string' || 'length' in w ? spot(g, w) : w);
export class Run {
  over = false;
  step = 0;
  check = 0;
  data: Record<string, any> = {};
  private waits: { f: (dt: number) => boolean; ok: () => void }[] = [];
  private hooks = new Set<(dt: number) => void>();
  private stepHooks = new Set<(dt: number) => void>();
  private bag: (() => void)[] = [];
  private stepBag: (() => void)[] = [];
  private stopped: Promise<never>;
  private halt!: (e: Error) => void;
  private skipAll = false;
  /** called at each checkpoint */ saved: (r: Run) => void = () => {};
  cars = new Map<string, Vehicle>();
  people = new Map<string, Npc>();
  private guide: Guide;
  private aim: [Pair | null, Pair?, Help?] = [null];
  private aside = false;
  private ticked = true;
  /** a step has ended with its goal still up: done, unless the next step goes on with the same one */ private due = 0;
  /** how often he has lost at this checkpoint: from the third time on a mission may be kinder */ tries = 0;
  /** what to do better next time, for a loss that gives no advice of its own */ tip: Pair | null = null;
  /** the screen is still black: a loss now is only noted down, see Missions.light */ dark = false;
  missed: [why: Pair, tip?: Pair] | null = null;
  /** how near he is to the end of this part, for the card after a loss */ nearness = new Nearness();
  /** what the card at the end of a mission of Sangar counts */ facts: Fact[] = [];
  constructor(
    public g: Game,
    public mission: Mission,
    private onFail: (r: Run, why: Pair, tip?: Pair) => void,
  ) {
    this.guide = new Guide(g, mission.id, mission.guide === 'map');
    this.bag.push(() => this.guide.clear());
    this.stopped = new Promise<never>((_, no) => (this.halt = no));
    this.stopped.catch(() => {});
    this.bag.push(g.on('scene:skip', () => (this.skipAll = true)));
  }
  /** Rejects with Stop as soon as the run ends. */
  guard<T>(p: Promise<T> | T): Promise<T> {
    return this.over ? this.stopped : Promise.race([Promise.resolve(p), this.stopped]);
  }
  until(f: (dt: number) => boolean) {
    return this.guard(new Promise<void>((ok) => this.waits.push({ f, ok })));
  }
  wait(s: number) {
    let t = 0;
    return this.until((dt) => (t += dt) >= s);
  }
  /** Runs every frame, to the end of this step or of the whole mission. */
  each(f: (dt: number) => void, whole = false) {
    (whole ? this.hooks : this.stepHooks).add(f);
  }
  /** Clean-up when the mission ends, or when the step ends. */
  after(f: () => void, step = false) {
    (step ? this.stepBag : this.bag).push(f);
  }
  on: Game['on'] = (k, f) => {
    const off = this.g.on(k, f);
    this.after(off);
    return off;
  };
  /** The step he is in; taxi work and races have none. */
  private get part() {
    return this.mission.steps[this.step]?.id ?? this.mission.id;
  }
  /** What decides this part of the step, and how much of it is still to do: men, metres, hits. It stands on the bar of the card when he loses. Only true numbers; `of` is all of it, `end` what the end of the bar is called. A place he goes to with `reach` or `use` does it by itself. */
  near(unit: Unit, left: () => number, end?: Pair, of?: number | (() => number)) {
    this.nearness.begin(this.part, unit, left, { end, of });
  }
  /** The same for the way to a place. */
  nearTo(w: Where, end?: Pair) {
    this.near('away', () => this.gap(w), end);
  }
  /** The same along a way whose points are known. */
  nearBy(way: [number, number][], end?: Pair) {
    this.near('metres', () => along(way, this.g.player.position), end);
  }
  private toward(w: Where, end?: Pair) {
    this.nearness.begin(this.part, 'away', () => this.gap(w), { end, own: true });
  }
  tick(dt: number) {
    this.guide.update(dt);
    this.nearness.tick();
    if (this.due && (this.due -= dt) <= 0) this.did();
    for (const h of [...this.hooks, ...this.stepHooks]) if (!this.over) h(dt);
    for (const w of [...this.waits])
      if (!this.over && w.f(dt)) {
        this.waits.splice(this.waits.indexOf(w), 1);
        w.ok();
      }
  }
  /** Lost: what happened, and what to do next time. */
  fail(why: Pair, tip = this.tip ?? undefined) {
    if (this.dark) this.missed ??= [why, tip];
    else if (!this.over) {
      this.stop();
      this.onFail(this, why, tip);
    }
  }
  stop() {
    if (this.over) return;
    this.over = true;
    this.waits = [];
    this.hooks.clear();
    this.stepHooks.clear();
    this.halt(new Stop());
  }
  endStep() {
    this.guide.clear();
    this.aside = false;
    this.stepHooks.clear();
    this.stepBag.splice(0).forEach(safe);
    if (!this.over) this.nearness.end();
  }
  /** Removes everything the mission made. Kept vehicles stay in the world. */
  clean(all = true) {
    this.endStep();
    this.bag.splice(0).reverse().forEach(safe);
    (this.g.player as unknown as { ownAgain?(): void }).ownAgain?.();
    for (const n of this.people.values()) safe(() => n.remove());
    this.people.clear();
    for (const [id, v] of this.cars)
      if (all || !this.data['keep:' + id])
        safe(() => {
          if (this.g.player.vehicle === v) this.g.vehicles.exit();
          v.remove();
        });
    this.cars.clear();
  }
  async play(from: number, ready: () => Promise<void>) {
    const s = this.mission.steps;
    for (let i = from; i < s.length; i++) {
      this.step = i;
      if (s[i].back) {
        this.check = i;
        this.nearness.clear();
        if (i > from) this.tries = 0;
        this.saved(this);
      }
      if (i === from) {
        await this.guard(s[i].back?.(this));
        await this.guard(ready());
      }
      await this.guard(s[i].enter?.(this));
      if (s[i].update) await this.until((dt) => s[i].update!(this, dt) === true);
      s[i].exit?.(this);
      this.endStep();
      this.due = this.ticked ? 0 : 0.25;
    }
  }

  at(w: Where): V3 {
    return typeof w === 'function' ? w() : w instanceof THREE.Vector3 ? w : vec(here(this.g, w as At | Spot));
  }
  dist(w: Where) {
    return this.at(w).distanceTo(this.g.player.position);
  }
  /** Puts Jan Mohsen on his feet somewhere, in good health. */
  /** the hero has been put somewhere in this try */ stood = false;
  put(w: At | Spot, dx = 0, dz = 0) {
    this.stood = true;
    const p = this.g.player,
      s = here(this.g, w);
    if (p.vehicle) this.g.vehicles.exit();
    p.carry(null);
    void p.play(null);
    if (p.state === 'dead' || p.health < p.maxHealth) p.respawn(s.x + dx, s.z + dz, s.yaw);
    p.teleport(s.x + dx, s.z + dz, s.yaw, dx || dz ? undefined : s.y);
    p.setControl(true);
    p.camera.release();
    p.camera.yaw = s.yaw;
    p.camera.pitch = -0.12;
  }
  person(
    id: string,
    model: NpcModel,
    name: string,
    w: At | Spot,
    o: { anim?: string; health?: number; dx?: number; dz?: number; yaw?: number; look?: number } = {},
  ) {
    this.people.get(id)?.remove();
    const s = here(this.g, w);
    const n = this.g.npcs.spawn({
      id,
      model,
      name,
      x: s.x + (o.dx ?? 0),
      z: s.z + (o.dz ?? 0),
      y: s.y,
      yaw: o.yaw ?? s.yaw,
      story: true,
      anim: o.anim,
      health: o.health,
      look: o.look,
    });
    this.people.set(id, n);
    return n;
  }
  car(id: string, kind: VehicleKind, w: At | Spot, o: { keep?: boolean; health?: number; color?: number; locked?: boolean; look?: string } = {}) {
    const old = this.cars.get(id) ?? this.g.vehicles.get(id);
    if (old && typeof old.position?.x === 'number') {
      if (this.g.player.vehicle === old) this.g.vehicles.exit();
      old.remove();
    }
    const s = here(this.g, w);
    const v = this.g.vehicles.spawn(kind, {
      id,
      x: s.x,
      z: s.z,
      /* up on a flyover it stands on the deck */ y: this.g.world.onDeck(s.x, s.z, s.y) ? s.y : undefined,
      yaw: s.yaw,
      story: true,
      color: o.color ?? (id === 'bike' ? BIKE : undefined),
      health: o.health,
      locked: o.locked,
      look: o.look,
    });
    this.cars.set(id, v);
    if (o.keep) this.data['keep:' + id] = true;
    return v;
  }
  /** One clear line: what to do now. `detail` says how. */
  goal(text: Pair | null, detail?: Pair, help: Help = {}) {
    const fresh = text?.[0] !== this.aim[0]?.[0];
    if (this.due && fresh) this.did();
    this.due = 0;
    this.aim = [text, detail, help];
    if (fresh) this.ticked = !text;
    if (this.aside) return;
    this.g.ui.objective(text, detail);
    this.guide.aim(text, detail, help, fresh);
  }
  /** This goal is reached: a tick and a soft sound. reach, use, ride and leave do it themselves, and so does the end of a step. */
  did() {
    this.due = 0;
    if (this.ticked) return;
    this.ticked = true;
    this.aim = [null];
    this.g.ui.did();
    this.guide.aim(null, undefined, {}, true);
  }
  /** Help with a button at the moment it is needed, until he has done it. Keys stand in braces: {E}, {Click}, {RightClick}, {1}. */
  teach(id: string, text: Pair, o: Lesson = {}) {
    this.guide.teach(id, text, o);
  }
  /** For this step he has to stay within `r` metres. Outside, `back` is his goal, with a marker, and after `secs` it is lost. */
  stay(w: Where, r: number, back: Pair, o: { secs?: number; why?: Pair; tip?: Pair } = {}) {
    const g = this.g,
      most = o.secs ?? 15;
    let out = 0,
      said = -1;
    this.after(() => g.ui.unmark('back'), true);
    this.each((dt) => {
      const p = g.player.position,
        t = this.at(w),
        far = Math.hypot(p.x - t.x, p.z - t.z) > (this.aside ? r - 2 : r);
      if (far && !this.aside) {
        this.aside = true;
        out = 0;
        said = -1;
        this.g.ui.mark({ id: 'back', pos: () => this.at(w), kind: 'objective', label: ['Here', 'اینجا'], beam: this.mission.guide !== 'map' });
      } else if (!far && this.aside) {
        this.aside = false;
        g.ui.unmark('back');
        const [a, b, c] = this.aim;
        g.ui.objective(a, b);
        this.guide.aim(a, b, c ?? {}, false);
        return;
      }
      if (!this.aside) return;
      out += dt;
      const left = Math.max(0, Math.ceil(most - out));
      if (left !== said) {
        said = left;
        g.ui.objective(back, left < 1e3 ? [`${left} ${left === 1 ? 'second' : 'seconds'} left`, `${digits(left)} ثانیه مانده`] : undefined);
      }
      if (out >= most) this.fail(o.why ?? ['You went too far away.', 'بسیار دور رفتی.'], o.tip);
    });
  }
  say(who: string, text: string, dari?: string, secs?: number) {
    return this.guard(this.g.ui.say(who, text, dari, secs));
  }
  /** Lines that play while the action goes on. */
  chat(lines: Said[]) {
    for (const l of lines) void this.g.ui.say(...l);
  }
  private talks: Promise<void> = Promise.resolve();
  /** a scene drops what was still to be said on the way */ private drops = 0;
  private acting = false;
  /** Talk while they go on: one line after the other. Silent while an enemy is near, during a scene, or when the other is far off, and on again 1.5 s later. An alarm breaks a line off, and it is said again. It outlives the step; a second talk waits for the first. */
  walk(lines: Said[], o: Talk = {}): Promise<void> {
    const at = this.drops,
      p = this.talks.then(async () => {
        let rest = 0;
        const gone = () => this.drops !== at;
        for (let i = 0; i < lines.length && !gone();) {
          await this.until((dt) => {
            rest = this.silent(o) ? 1.5 : rest - dt;
            return gone() || (rest <= 0 && !this.g.ui.talking);
          });
          if (gone()) return;
          let said = false,
            cut = false;
          void this.g.ui.say(...lines[i]).then(() => (said = true));
          await this.until(() => {
            if (!said && !cut && minds(this.g).angry) cut = this.unsay(lines[i]);
            return said;
          });
          if (!cut) i++;
        }
      });
    this.talks = p.catch(() => {});
    return p;
  }
  private silent({ with: mate, near = 14, hush }: Talk) {
    const g = this.g,
      p = g.player.position,
      w = combat(g);
    if (this.acting || minds(g).angry || hush?.()) return true;
    if (mate) {
      const q = mate();
      if (!q || q.distanceTo(p) > 9) return true;
    }
    return w.fighters.foes(w.fighters.player, near).some((f) => !f.prize && !f.board && !(f as Partial<Soldier>).resting);
  }
  /** Takes back a line that still stands there or waits for its turn. */
  private unsay([, text]: Said) {
    const q = (this.g.ui as unknown as { talk: { q: { text: string; t: number; done(): void }[] } }).talk.q,
      i = q.findIndex((l) => l.text === text);
    if (i < 0) return false;
    if (q[i].t > 0) q[i].t = 1e9;
    else q.splice(i, 1)[0].done();
    return true;
  }
  /** A word about this very moment; left out while somebody speaks. */
  remark([who, en, fa]: Said) {
    return this.g.ui.remark(who, [en, fa]);
  }
  /** A warning, or the one thing he must know now. It comes at once, whatever is being said. */
  warn([who, en, fa]: Said) {
    this.g.ui.warn(who, [en, fa]);
  }
  /** `beam`: a place he travels to, with a column of light, or on the map where the mission says so. 'here': a column in every mission, for the few places that map and words can't show. 'small': a thing on the ground. */
  mark(
    id: string,
    w: Where,
    kind: 'objective' | 'story' | 'enemy' | 'vehicle' | 'place' = 'objective',
    label?: Pair,
    beam: boolean | 'here' | 'small' = false,
  ) {
    const far = beam === true && this.mission.guide === 'map' ? { map: true, near: CLOSE } : beam === 'small' ? { small: true } : { beam: !!beam };
    this.g.ui.mark({ id, pos: typeof w === 'function' ? w : this.at(w), kind, label, ...far });
    this.after(() => this.g.ui.unmark(id), true);
  }
  /** Goal with a marker, done when Jan Mohsen is there. `car` keeps him in that vehicle. */
  async reach(
    text: Pair,
    detail: Pair | undefined,
    w: Where,
    o: Help & { r?: number; foot?: boolean; stop?: boolean; car?: Vehicle; carName?: Pair; beam?: boolean; label?: Pair } = {},
  ) {
    const g = this.g,
      inCar = () => !o.car || g.player.vehicle === o.car;
    let was = true;
    const r = (o.r ?? 2.5) + 2 * (this.mission.wide ?? 0);
    this.goal(text, detail, o);
    this.toward(w, o.label);
    const show = () =>
      this.mark(
        'goal',
        () => (inCar() ? this.at(w) : o.car!.position),
        'objective',
        was ? o.label : o.car!.kind === 'motorbike' ? ['Motorbike', 'موترسایکل'] : ['Your car', 'موترت'],
        o.beam ?? true,
      );
    show();
    const flat = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.z - b.z);
    await this.until(() => {
      const p = g.player,
        t = this.at(w),
        i = inCar();
      if (i !== was) {
        was = i;
        if (i) this.goal(text, detail, o);
        else
          this.goal([`Get back ${o.carName?.[0] ?? 'in the car'}`, `پس ${o.carName?.[1] ?? 'به موتر'} بالا شو`], ['Press E next to it', 'پهلویش {E} را بزن']);
        show();
      }
      return (
        i &&
        p.state !== 'dead' &&
        flat(p.position, t) < r &&
        Math.abs(p.position.y - t.y) < 4 &&
        !(o.foot && p.vehicle) &&
        !(o.stop && p.vehicle && Math.abs(p.vehicle.speed) > 1.2)
      );
    });
    g.ui.unmark('goal');
    this.nearness.end(true);
    this.did();
  }
  private gap(w: Where) {
    const t = this.at(w),
      p = this.g.player.position;
    return Math.hypot(t.x - p.x, t.z - p.z);
  }
  /** Within `r` always; farther off only if no wall stands between them. */
  private open(w: Where, r: number, far: number) {
    const d = this.gap(w);
    if (d <= r || d > far + 1) return true;
    const t = this.at(w),
      from = this.g.player.position.clone();
    from.y += 1;
    const way = t.clone().setY(from.y).sub(from).normalize();
    return !this.g.physics.raycast(from, way, d - 0.9, SOLID);
  }
  /** The last steps to a thing, by himself. False: he turned back, or something stood in his way. */
  async steps(w: Where, r: number) {
    const P = this.g.player as unknown as Hero;
    if (this.gap(w) <= r || P.state !== 'foot') return true;
    const t = this.at(w),
      d = this.gap(w),
      k = (r * 0.6) / d,
      low = P.crouching,
      way = { x: t.x + (P.position.x - t.x) * k, z: t.z + (P.position.z - t.z) * k, yaw: Math.atan2(t.x - P.position.x, t.z - P.position.z), hand: null, side: 0 };
    P.guide = way;
    let s = 0,
      near = d,
      held = 0;
    try {
      await this.until((dt) => {
        const g = this.gap(w);
        held = g < near - 0.04 ? 0 : held + dt;
        near = Math.min(near, g);
        return (s += dt) > 2.4 || held > 0.5 || g < r * 0.75 || P.guide !== way;
      });
    } finally {
      if (P.guide === way) P.guide = null;
      P.crouching = low;
    }
    return this.gap(w) <= r;
  }
  /** Goal that ends with the E key. */
  async use(
    text: Pair,
    detail: Pair | undefined,
    w: Where,
    label: Pair,
    r = 2.4,
    /** where the key works, if not at the marker */ at: Where = w,
    o: Help & { name?: Pair; /** his hand goes there first */ hand?: How; /** what it touches, if not the place where the key works */ on?: Reach['at'] } = {},
  ) {
    const g = this.g;
    this.goal(text, detail, o);
    this.toward(w, o.name);
    this.mark('goal', w, 'objective', o.name);
    let hit = false,
      going = false,
      /** from here something stands in his way: no sign until he has moved */ shut: THREE.Vector3 | null = null;
    const id = 'mission-use',
      far = r < 4 ? r + (this.mission.wide ?? 0) : r;
    g.interact.add({
      id,
      pos: typeof at === 'function' ? at : this.at(at),
      r: far,
      label,
      priority: 5,
      enabled: () => !g.player.vehicle && !going && (far === r || this.open(at, r, far)) && !(shut && shut.distanceTo(g.player.position) < 0.5),
      run: async () => {
        going = true;
        const there = far === r || (await this.steps(at, r).catch(() => false));
        going = false;
        shut = there ? null : g.player.position.clone();
        if (!there || this.over) return;
        if (!o.hand) return void (hit = true);
        going = true;
        /* broken off before the touch: he can press again */ void reach(g.player as unknown as Hero, {
          how: o.hand,
          at: o.on ?? (() => this.at(at)),
          touch: () => (hit = true),
        }).then(() => (going = false));
      },
    });
    const off = () => g.interact.remove(id);
    this.after(off, true);
    await this.until(() => hit);
    off();
    g.ui.unmark('goal');
    this.nearness.end(true);
    this.did();
  }
  async ride(text: Pair, detail: Pair | undefined, v: Vehicle, label?: Pair, o: Help = {}) {
    this.goal(text, detail, o);
    this.mark('ride', () => v.position, 'objective', label);
    await this.until(() => this.g.player.vehicle === v);
    this.g.ui.unmark('ride');
    this.did();
  }
  async leave(text: Pair = ['Get out', 'پایین شو'], detail: Pair = ['Press F', '{F} را بزن']) {
    if (!this.g.player.vehicle) return;
    this.goal(text, detail);
    await this.until(() => !this.g.player.vehicle);
    this.did();
  }

  /** Shot around a point. az 0 looks at the front of someone facing `yaw`; metres for d and h. */
  shot(
    w: Where,
    yaw: number,
    o: { az?: number; d?: number; h?: number; look?: number; fov?: number; to?: number; push?: number; dur?: number; side?: number; rise?: number } = {},
  ): CameraShot {
    const p = this.at(w),
      a = yaw + (o.az ?? 0.5),
      b = a + (o.to ?? 0.06),
      d = o.d ?? 3,
      e = d - (o.push ?? 0.25),
      h = o.h ?? 1.55,
      y = p.y + (o.look ?? 1.4),
      s = o.side ?? 0,
      sx = Math.cos(a) * s,
      sz = -Math.sin(a) * s;
    const G = this.g.world;
    const f = (q: number, r: number, hh: number): [number, number, number] => {
      const x = p.x + Math.sin(q) * r,
        z = p.z + Math.cos(q) * r;
      return [x, Math.max(p.y + hh, p.y > G.heightAt(p.x, p.z) - 1.5 ? G.heightAt(x, z) + 0.4 : -1e9), z];
    };
    return { from: f(a, d, h), to: f(b, e, h + (o.rise ?? 0)), look: [p.x + sx, y, p.z + sz], fov: o.fov ?? 38, dur: o.dur ?? 5, ease: 'linear' };
  }
  private last: CameraShot | null = null;
  private ended = -9;
  /** Right after a scene: keeps its last picture instead of going back to play, until the next put(). */
  still() {
    const g = this.g,
      s = this.last;
    if (!s || g.time - this.ended > 0.1) return;
    g.ui.hud(false);
    g.ui.letterbox(true);
    g.player.setControl(false);
    void g.player.camera.cinematic(
      [{ ...s, from: s.to ?? s.from, to: undefined, look: s.lookTo ?? s.look, lookTo: undefined, fov: s.fovTo ?? s.fov, fovTo: undefined, dur: 1 }],
      { hold: true },
    );
  }
  /** Cutscene. Enter goes to the next line, holding it skips the rest. In Sangar its last picture stands for a second after the last word; `stand: 0` for a scene that runs straight on into play. `cut`: the view does not glide back, for a last picture close to the ground. */
  async scene(beats: Beat[], o: { stand?: number; cut?: boolean } = {}) {
    const g = this.g,
      cam = g.player.camera;
    this.skipAll = false;
    this.acting = true;
    this.drops++;
    if (this.due) this.did();
    let held = false,
      shown = false;
    const take = () => {
        if (held) return;
        held = true;
        g.ui.hud(false);
        g.ui.letterbox(true);
        g.player.setControl(false);
      },
      give = () => {
        if (!held) return;
        held = false;
        this.ended = g.time;
        g.ui.letterbox(false);
        g.ui.hud(true);
        g.player.setControl(true);
        cam.release({ cut: o.cut });
      },
      /* the keys go on after so many seconds; never while he plays */ pause = (secs: number, deaf = 0.3) => {
        let t = 0;
        return this.until((dt) => (t += dt) >= secs || this.skipAll || (held && t > deaf && (g.input.pressed('Enter') || g.input.pressed('Space'))));
      };
    if (!beats[0]?.live) take();
    try {
      /* what was being said on the road is said first, but not without end */ let t = 0;
      if (g.ui.talking) await this.until((dt) => (t += dt) > 14 || !g.ui.talking);
      g.ui.hush();
      this.skipAll = false;
      for (const b of beats) {
        if (!this.skipAll) (b.live ? give : take)();
        b.do?.();
        if (b.mood) {
          const [who, what, power] = b.mood,
            w = typeof who === 'function' ? who() : who;
          if (w) {
            mood(w, what, power);
            this.after(() => mood(w, 'calm', 0));
          }
        }
        if (this.skipAll) continue;
        if (b.quiet) {
          await pause(b.quiet, 1);
          continue;
        }
        const secs = Math.max(b.secs ?? (b.text ? 0 : 2.5), b.text ? readTime(b.text, g.settings.dari ? b.dari : '') : 0);
        if (b.cam && held) {
          const s = typeof b.cam === 'function' ? b.cam() : b.cam;
          this.last = s;
          shown = true;
          const card = b === beats[0] && this.step === 0 && b.text && !this.mission.quiet ? titleTime(this.mission.why ?? this.mission.sub) + 0.2 : 0;
          const shot = { ...s, dur: Math.max(secs, 0.1) + card };
          void cam.cinematic([shot], { hold: true });
          /* the picture moves for as long as he speaks */ if (b.text)
            void g.audio.voices?.long(b.who ?? '', b.text).then((v) => v && (shot.dur = heardTime(b.text!, v) + card));
        }
        if (b.text) await this.guard(g.ui.say(b.who ?? '', b.text, b.dari, secs));
        else await pause(secs);
      }
      if (this.mission.tale && held && shown && beats[beats.length - 1].text && !this.skipAll) await pause(o.stand ?? 1);
    } finally {
      this.acting = false;
      give();
    }
  }
}
export const safe = (f: () => void) => {
  try {
    f();
  } catch (e) {
    console.warn('clean-up', e);
  }
};
