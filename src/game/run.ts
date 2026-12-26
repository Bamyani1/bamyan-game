import * as THREE from 'three';
import { SOLID } from '../core/physics';
import type { CameraShot, Game, Npc, NpcModel, V3, Vehicle, VehicleKind } from '../core/types';
import { digits, readTime, titleTime, type Fact, type Pair } from '../core/read';
import { spot, vec, type At, type Spot } from './kit';
import type { TaleInfo } from './sangar/info';
import { Guide, type Help, type Lesson } from './guide';
import { combat } from '../combat';
import { minds } from '../combat/mind';
import type { Soldier } from '../combat/types';
/** What a face can say. */
export type Mood =
  'calm' | 'recognise' | 'ashamed' | 'moved' | 'ask' | 'grief' | 'closed' | 'cold_anger' | 'shout' | 'finally' | 'long_smile' | 'complain' | 'afraid' | 'pain';
type Face = Npc | Game['player'];
/* found by itself as soon as the file is there; until then faces stay as they are */ const MOODS = Object.values(
  import.meta.glob<{ mood?: (who: Face, what: Mood, power?: number, secs?: number) => void }>('../actors/moods.ts', { eager: true }),
)[0];
/** What his hand does first when he uses something. */
export type Hand = 'take' | 'press' | 'turn' | 'lift' | 'give';
/** Thrown into a step when its mission fails, restarts or is replaced. */
export class Stop extends Error {}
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
  /** a place by its name in kit.ts, or [x, z] */ at: At;
  hour: number;
  traffic: number;
  ambient: number;
  heat: boolean;
  /** false: no children in the street, for every mission with a fight */ kids?: boolean;
  /** season and weather; summer and calm without it */ sky?: Parameters<Game['sky']['scene']>[0];
  next?: string;
  pay?: number;
  /** who gives the money, and what for */ paid?: Pair;
  steps: Step[];
}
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
  mood?: [who: Face | (() => Face | null | undefined), what: Mood, power?: number];
}
/** A talk on the way, see `walk`. */
interface Talk {
  /** he who talks with him; more than 9 m away, or null: they wait for each other */ with?: () => V3 | null;
  /** an enemy this near, in metres, and they are silent: 14 */ near?: number;
  /** anything else that makes them silent, such as men who are not in combat(g) */ hush?: () => boolean;
}
/** Jan Mohsen's motorbike, the same red one in every mission. */
export const BIKE = 0x7a1512;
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
  /** what the card at the end of a mission of Sangar counts */ facts: Fact[] = [];
  constructor(
    public g: Game,
    public mission: Mission,
    private onFail: (r: Run, why: Pair, tip?: Pair) => void,
  ) {
    this.guide = new Guide(g, mission.id);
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
  tick(dt: number) {
    this.guide.update(dt);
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
  }
  /** Removes everything the mission made. Kept vehicles stay in the world. */
  clean(all = true) {
    this.endStep();
    this.bag.splice(0).reverse().forEach(safe);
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
  put(w: At | Spot, dx = 0, dz = 0) {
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
        this.g.ui.mark({ id: 'back', pos: () => this.at(w), kind: 'objective', label: ['Here', 'اینجا'], beam: true });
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
  mark(id: string, w: Where, kind: 'objective' | 'story' | 'enemy' | 'vehicle' | 'place' = 'objective', label?: Pair, beam = false) {
    this.g.ui.mark({ id, pos: typeof w === 'function' ? w : this.at(w), kind, label, beam });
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
    this.goal(text, detail, o);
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
        flat(p.position, t) < (o.r ?? 2.5) &&
        Math.abs(p.position.y - t.y) < 4 &&
        !(o.foot && p.vehicle) &&
        !(o.stop && p.vehicle && Math.abs(p.vehicle.speed) > 1.2)
      );
    });
    g.ui.unmark('goal');
    this.did();
  }
  /** Goal that ends with the E key. */
  async use(
    text: Pair,
    detail: Pair | undefined,
    w: Where,
    label: Pair,
    r = 2.4,
    /** where the key works, if not at the marker */ at: Where = w,
    o: Help & { name?: Pair; hand?: Hand } = {},
  ) {
    const g = this.g;
    this.goal(text, detail, o);
    this.mark('goal', w, 'objective', o.name);
    let hit = false,
      going = false;
    const id = 'mission-use';
    g.interact.add({
      id,
      pos: typeof at === 'function' ? at : this.at(at),
      r,
      label,
      priority: 5,
      enabled: () => !g.player.vehicle && !going,
      run: () => {
        const reach = o.hand && (g.player as { hand?: (kind: Hand, at: V3) => Promise<unknown> | void }).hand?.(o.hand, this.at(at));
        if (!reach) return void (hit = true);
        going = true;
        const there = () => (hit = true);
        Promise.race([reach, this.wait(0.5)]).then(there, there);
      },
    });
    const off = () => g.interact.remove(id);
    this.after(off, true);
    await this.until(() => hit);
    off();
    g.ui.unmark('goal');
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
  /** Whoever walks when a scene takes the controls takes a last step or two, if the ground goes on there. */
  private coast() {
    const g = this.g,
      P = g.player as Game['player'] & { guide?: object | null; locked?: boolean },
      v = P.state === 'foot' && this.mission.tale && !P.guide && !P.crouching && !P.mount ? Math.hypot(P.velocity.x, P.velocity.z) : 0;
    P.setControl(false);
    if (v < 0.6) return;
    const p = P.position,
      l = Math.min(1.3, v * 0.3),
      x = p.x + (P.velocity.x / v) * l,
      z = p.z + (P.velocity.z / v) * l,
      way = new THREE.Vector3(P.velocity.x / v, 0, P.velocity.z / v);
    if (Math.abs(g.world.floorAt(x, z, p.y + 0.6) - p.y) > 0.5 || g.physics.raycast(p.clone().setY(p.y + 0.8), way, l + 0.5, SOLID)) return;
    const to = { x, z, yaw: P.yaw, hand: null, side: 0 };
    P.guide = to;
    P.state = 'foot';
    let t = 0;
    const end = () => {
      if (P.guide === to) P.guide = null;
      if (P.locked && P.state === 'foot') P.setControl(false);
    };
    this.until((dt) => {
      g.input.take('KeyE');
      return (t += dt) > 0.6 || !P.locked || P.guide !== to || P.state !== 'foot' || Math.hypot(p.x - x, p.z - z) > l + 0.5;
    }).then(end, end);
  }
  /** Cutscene. Enter goes to the next line, holding it skips the rest. In Sangar its last picture stands for a second after the last word; `stand: 0` for a scene that runs straight on into play. */
  async scene(beats: Beat[], o: { stand?: number } = {}) {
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
        this.coast();
      },
      give = () => {
        if (!held) return;
        held = false;
        this.ended = g.time;
        g.ui.letterbox(false);
        g.ui.hud(true);
        g.player.setControl(true);
        cam.release();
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
          if (w) MOODS?.mood?.(w, what, power);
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
          void cam.cinematic([{ ...s, dur: Math.max(secs, 0.1) + card }], { hold: true });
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
