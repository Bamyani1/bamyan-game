import type { Day } from '../actors/day';
import { later } from '../core/later';
import { GLOVES } from '../actors/look/shade';
import { reading, digits, outOf, readTime, took, type Close, type Fact, type Pair } from '../core/read';
import { Vector3, type Material } from 'three';
import type { Game, MissionInfo, MissionsApi, System, Vehicle } from '../core/types';
import { Free, type Save } from './free';
import { blank, mendSave } from './save';
import { carried, tend } from './sangar/pieces/mend';
import { wayBack } from '../core/lost';
import { keepTown, leave } from '../ui/front';
import { isTown, type Town as Page } from '../ui/pick';
import { LISTS } from './life/where';
import { arrived, here, travel, type CityId, type Mode, type Spot as CitySpot, type Trip } from '../city';
import { Journey } from './journey';
import { freeSpot, lamp, onRoad, outside, phone, relic, sack, spot, vec } from './kit';
import { BIKE, Run, Stop, type Mission } from './run';
import { unlearn } from './guide';
import type { Try } from './near';
import { HOME, homeDoor } from './own/home';
import { STORY } from './chapters';
import { kitOf, SANGAR, SOUNDS, Tale } from './sangar';
import { wolfKit } from './team/wolf';
import { leadOf } from './lead';
import { Leader } from './team/heroes';
import { Arms } from './sangar/arms';
import { Fear } from './fear';
import { next } from '../core/next';
import { AREA, store, TESTERS } from '../core/testers';
import type { HeroId, Town } from './sangar/info';
import { COUNT, LEADS, OLD, STORY as TALE } from './sangar/words';
import { football, item, mats, mesh, naanGeo, naanMat, note, Puffs, rugGeo, rugMat } from './life/things';
import { ovenware } from './life/bakery';
import { wares } from './own/bags';
/** what the activities bring out when somebody comes near */
const PROPS = ['charpai', 'cooking_pot', 'crate_onions', 'crate_tomatoes', 'gas_bottle', 'teapot', 'tyre_stack', 'dambura', 'tea_set', 'carpet_flat'];
/** Not in the bazaar of the first minutes: they come after the title. */
const LATE = ['bicycle', 'sack_potatoes_open', 'radio_bench', 'chess_board', 'shovel', 'pickaxe'];
const KEY = store('bamyan.save');
/** Sangar after a loss, in seconds from the loss: when it begins to get dark, when it is dark and the place is put in order, how long the reason stands at least, when the picture comes at the latest, and how long it takes to come. */
const LOSS = { fall: 0.8, dim: 0.6, dark: 0.9, read: 2, light: 2.6, up: 0.35 };
/** A loss on its way back into play. */
interface Loss {
  t0: number;
  /** the try it belongs to: a newer one ends it */ me: number;
  tip?: Pair;
  /** near houses at that moment */ houses: number;
  /** he has put the card away */ read: boolean;
}
class Missions implements MissionsApi {
  run: Run | null = null;
  /** who leads: his body and his skill */ lead: Leader;
  private saveData: Save;
  free: Free;
  readonly journey: Journey;
  private token = 0;
  private busy = false;
  constructor(private g: Game) {
    this.arms = new Arms(g);
    this.fear = new Fear(g);
    let s: unknown = null;
    try {
      s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    } catch {
      /* unreadable save */
    }
    this.saveData = mendSave(s);
    this.lead = new Leader(g);
    this.free = new Free(g, this.saveData, () => this.save());
    this.journey = new Journey(g, {
      wheels: this.free.life.wheels,
      stands: () => this.stands(),
      go: (to, hour, by) => this.depart(to, null, { hour, by }),
    });
  }
  init() {
    const g = this.g;
    this.free.init();
    this.journey.init();
    g.on('player:dead', () => {
      this.run?.fail([`${this.hero[0]} is badly hurt and needs a doctor.`, `سخت افگار شدی. ${this.hero[1]} داکتر کار دارد.`]);
    });
    if (g.q.has('qa'))
      g.on('game:start', () => {
        const m = g.q.get('mission'),
          c = SANGAR.find((q) => q.id === m)?.city;
        /* a test that named no city: the mission's own page */ if (c && c !== here.id && isTown(c)) {
          const u = new URL(location.href);
          u.searchParams.set('city', c);
          return location.replace(u.href);
        }
        if (m) this.start(m, Number(g.q.get('step') ?? 0));
        else this.roam(false);
      });
    return this.free.dress();
  }
  get index() {
    const i = STORY.findIndex((m) => !this.saveData.done.includes(m.id));
    return i < 0 ? STORY.length : i;
  }
  /** May the street make children? Not where there is a fight. */ get kids() {
    return this.run?.mission.kids !== false;
  }
  /** The name of whoever leads, in English and Dari. */ get hero() {
    return LEADS[(this.run?.data.hero as HeroId | undefined) ?? this.lead.id];
  }
  get why() {
    const m = this.active ? this.run?.mission : null;
    return m ? (m.why ?? m.sub) : null;
  }
  get active() {
    return this.run && !this.run.over ? this.run.mission.id : this.busy ? (this.run?.mission.id ?? null) : null;
  }
  get hasSave() {
    try {
      return !!localStorage.getItem(KEY);
    } catch {
      return false;
    }
  }
  get sherds() {
    return this.saveData.sherds.length;
  }
  get money() {
    return this.saveData.money;
  }
  get life() {
    return this.free.life;
  }
  get list(): MissionInfo[] {
    const n = this.index;
    return STORY.map((m, i) => {
      const s = spot(this.g, m.at);
      return { id: m.id, title: m.title, dari: m.dari, sub: m.sub, x: s.x, z: s.z, done: this.saveData.done.includes(m.id), open: i <= n };
    });
  }
  save() {
    if (this.aside) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(this.saveData));
    } catch {
      if (this.unsaved) return;
      this.unsaved = true;
      this.g.ui.toast(
        ['Not saved', 'نگاه نشد'],
        ['This browser has no room for your progress, or does not allow saving.', 'این براوزر جای ندارد یا نمی‌ماند که پیشرفتت نگاه شود.'],
      );
    }
  }
  private unsaved = false;
  newGame() {
    wayBack();
    for (const k of ['bag', 'energy', 'friends', 'log', 'met', 'shown', 'views', 'faces', 'deeds', 'towns', 'places', 'shots', 'at', 'told', 'own'] as const)
      delete this.saveData[k];
    Object.assign(this.saveData, blank(), { done: [], sherds: [] });
    this.free.reset();
    this.save();
    this.g.emit('game:start', {});
    this.g.started = true;
    this.start(STORY[0].id);
  }
  resume() {
    this.salsal = false;
    const b = wayBack();
    this.g.started = true;
    this.g.emit('game:start', {});
    const trip = arrived();
    if (trip || !here.core) return this.land(true, trip, b);
    const a = this.saveData.at,
      m = this.middle;
    if (a && m) {
      const i = m.steps.findIndex((s) => s.id === a.step);
      return void this.go(m, m.steps[i]?.back ? i : 0, { from: a.from, seen: a.seen });
    }
    this.town(true, !b);
    if (b) void this.g.world.travel?.(b);
  }
  /** Out of the car in a city he travelled to, or in a city of tiles alone, where the old story and the free life of Bamyan have no place (src/city). */
  private land(fade: boolean, trip: Trip | null = null, back: ReturnType<typeof wayBack> = null) {
    const g = this.g,
      s = trip?.at ?? back ?? (here.core ? null : here.start);
    if (!s && trip?.by === undefined) return this.town(true, fade);
    if (s) g.player.teleport(s.x, s.z, s.yaw, back && !trip ? back.y : undefined);
    if (s) g.player.camera.yaw = s.yaw;
    const h = trip?.hour ?? back?.hour;
    if (h !== undefined && !g.q.get('t')) g.sky.set(h);
    const mode = trip?.mode ?? (here.core ? 'story' : 'free'),
      road = trip?.by !== undefined;
    if (mode !== 'story') {
      this.body = this.lead.lead(this.me, true);
      /* only Bamyan has a free play that the Dark Army holds: anywhere else the street is the peaceful one */ this.salsal = mode === 'free' || !here.core;
      this.easy = true;
      if (mode === 'tale') this.occupied(true);
    }
    if (road) void g.ui.fade(1, 0.01);
    if (here.core) this.bike('teahouse_door');
    this.roam(fade && !road);
    if (road) void this.journey.arrive(trip!);
  }
  /** Saves and goes to another city: the page loads again there (src/city). at: where he gets out. */
  depart(to: CityId, at: CitySpot | null = null, road?: { hour: number; by: Trip['by'] }) {
    if (this.active) return;
    const mode: Mode = this.aside ? 'tale' : this.salsal ? 'free' : 'story';
    /* the same person gets out there */ if (this.me === 'roya') this.saveData.me = 'roya';
    this.save();
    travel(to, road?.hour ?? this.g.sky.time, at, { mode, by: road?.by });
  }
  /** Whom one plays in free play (lead.ts). */
  get me() {
    return leadOf(here.id, this.saveData.me);
  }
  set me(id: 'jan' | 'roya') {
    if (id === 'roya') this.saveData.me = id;
    else delete this.saveData.me;
    this.save();
  }
  /** From the title straight into the bazaar, with no mission. The place in the story stays as it is: Continue still leads there. */
  explore() {
    this.body = this.lead.lead(this.me, true);
    this.salsal = true;
    wayBack();
    this.g.started = true;
    this.g.emit('game:start', {});
    this.easy = true;
    this.town();
    const me = this.token;
    void this.lit.then(async () => {
      if (this.before()) await this.till(this.g.time + 4);
      if (me !== this.token) return;
      this.g.ui.toast(
        ['Free play', 'بازی آزاد'],
        TESTERS
          ? ['No mission now. J shows what you can do here. M opens the map.']
          : ['No mission now. J shows trips, work and games. M opens the map.', 'حالا ماموریت نیست. {J} سفر، کار و بازی را نشان می‌دهد. {M} نقشه را باز می‌کند.'],
      );
    });
  }
  /** Mission one ends with the bazaar burned, and here it stands whole: the first time free play opens after it, a title says why. */
  private before() {
    const s = this.saveData,
      told = s.told ?? 0;
    if (told & 4 || this.aside || !this.tale.isDone('s01_night')) return false;
    s.told = told | 4;
    this.save();
    this.g.ui.banner('Some days before that night');
    return true;
  }
  /** The shooting range: free play with every gun; its end takes them away again. */
  range(only?: string) {
    this.salsal = true;
    wayBack();
    this.g.started = true;
    this.g.emit('game:start', {});
    this.easy = true;
    this.town();
    void import('../combat/range').then(async (m) => {
      this.aims?.();
      this.aims = await m.range(this.g, only);
    });
  }
  private aims: (() => void) | null = null;
  /** Sangar's own free play: Bamyan as its story has left it. Nothing done there goes into the save of chapter one, which lies aside meanwhile. */
  exploreTale() {
    this.body = this.lead.lead(this.me, true);
    wayBack();
    this.g.started = true;
    this.g.emit('game:start', {});
    this.easy = true;
    this.occupied(true);
    this.town();
    void this.lit.then(() => this.g.ui.toast(['Free play', 'بازی آزاد'], ['No mission now. The next one is in the menu.', 'حالا ماموریت نیست. ماموریت بعدی در مینو است.']));
  }
  get taleFree() {
    return this.tale.isDone('s02_latif');
  }
  get inTale() {
    return !!this.aside;
  }
  private aside: string | null = null;
  /** Free play that he didn't enter from the old story: people have the names of Salsal there. */ private salsal = false;
  private get streets() {
    return (this.g as Game & { town?: { enter(state: Town): void; leave(): void } }).town;
  }
  private occupied(on: boolean) {
    const town = this.streets,
      s = this.saveData as unknown as Record<string, unknown>;
    /* guns and soldiers are in another city only inside its missions (Bamyani, 2027-01-01) */ if (on && !here.core) return;
    if (on) {
      this.aside ??= JSON.stringify(s);
      town?.enter(this.tale.data.towns.bamyan);
      void this.free.dress(this.tale.wears());
      return;
    }
    if (!this.aside) return;
    town?.leave();
    const old = JSON.parse(this.aside) as Record<string, unknown>;
    this.aside = null;
    for (const k of Object.keys(s)) delete s[k];
    Object.assign(s, old);
    this.free.reset();
  }
  /** He chose to be free of the story: no goal on the screen, its marker only on the map and near its place. Until a mission begins. */ private easy = false;
  /** The mission that Continue goes back into. */
  get middle() {
    const a = this.saveData.at;
    return a && !this.saveData.done.includes(a.id) ? (STORY.find((m) => m.id === a.id) ?? null) : null;
  }
  /** Sangar has its own list and its own save: nothing of it touches chapter one. */ tale = new Tale();
  /** Goes on where he was, or plays the named mission: from its beginning, a job of Kabul from where he left it. */
  playTale(id?: string) {
    const to = this.cityOf(id);
    /* out of play too: the page of that city shows its title with the rug that waits, and begins by itself */ if (to) {
      this.save();
      return leave(to, { row: id ? 'tale-' + id : 'sangar', wait: [TALE.title, (SANGAR.find((q) => q.id === id) ?? this.tale.from.m).title] });
    }
    const fresh = !this.g.started;
    if (fresh) wayBack();
    const one = SANGAR.find((q) => q.id === id),
      { m, step, hero, keep } = one ? this.tale.begin(one) : this.tale.from;
    if (hero) this.tale.choose(hero);
    this.g.started = true;
    if (fresh) this.g.emit('game:start', {});
    void this.go(m, step, step ? { keep } : {});
  }
  /** The page this mission of Salsal, or the one that is next, has to be played on, if that is not this one. A city without a title of its own is reached from Bamyan. */
  cityOf(id?: string): Page | null {
    const c = (SANGAR.find((q) => q.id === id) ?? this.tale.from.m).city,
      to = isTown(c) ? c : 'bamyan';
    return to === here.id ? null : to;
  }
  /** Writes down the checkpoint. A mission played again is not kept: Continue then leads to free roam. */
  private keepAt(r: Run) {
    const m = r.mission;
    if (m.tale) return this.tale.keepAt(m, r.check, r.check ? r.data.keep : undefined, r.data.hero);
    if (this.saveData.done.includes(m.id)) return;
    const gone = r.data.gone as number | undefined;
    this.saveData.at = { id: m.id, step: m.steps[r.check].id, from: gone ? Math.max(1, gone) : r.data.from, seen: r.check > 0 ? r.data.seen : undefined };
    this.save();
  }
  /** Out of the mission, back to free roam. */
  get canLeave() {
    return !!this.active;
  }
  async leave() {
    const old = this.run,
      g = this.g,
      P = g.player;
    if (!old) return;
    const me = ++this.token;
    this.busy = true;
    this.easy = true;
    if (this.saveData.at?.id === old.mission.id) delete this.saveData.at;
    this.save();
    old.stop();
    await g.ui.fade(1, 0.6);
    if (me !== this.token) return;
    old.clean();
    this.sounds(null);
    await this.lead.lead(leadOf(here.id));
    if (me !== this.token) return;
    g.sky.free = true;
    g.sky.scene(null);
    this.run = null;
    g.ui.hush();
    if (P.vehicle) g.vehicles.exit();
    if (P.state === 'dead') P.respawn(P.position.x, P.position.z, P.yaw);
    P.carry(null);
    void P.play(null);
    P.setControl(true);
    P.camera.release();
    /* a city of tiles alone has no bazaar to go back to: its own free play, as peaceful as ever */ if (!here.core) return this.land(true);
    if (old.mission.tale && this.taleFree) this.occupied(true);
    this.town();
  }
  /** Free roam, in front of the tea house, or of his own house after Continue. */
  private town(home = false, fade = true) {
    const g = this.g,
      own = home && !!this.saveData.own?.home,
      s = own ? homeDoor(this.free.life) : outside(g);
    g.player.teleport(s.x, s.z, s.yaw, s.y);
    g.player.camera.yaw = s.yaw;
    if (!g.q.get('t')) {
      const h = STORY[this.index]?.hour ?? 10;
      g.sky.set(this.easy && (h < 8 || h > 16) ? 9 /* the shops are open, the minibus goes */ : h);
    }
    this.bike(own ? HOME : 'teahouse_door');
    this.roam(fade);
  }
  /** The motorbike always waits near where Jan Mohsen comes back to the world. */
  private bike(at: string) {
    const g = this.g,
      old = g.vehicles.get('bike');
    if (old && typeof old.position?.x === 'number' && old.position.distanceTo(g.player.position) < 60 && !old.dead) return;
    old?.remove?.();
    const s = spot(g, at),
      r = onRoad(g, s.x, s.z, 3.4, 80),
      beside = (k: number) => freeSpot(g, r.x + Math.cos(r.yaw) * 3.2 + Math.sin(r.yaw) * k, r.z - Math.sin(r.yaw) * 3.2 + Math.cos(r.yaw) * k),
      /* not into a vehicle he has parked there */ f =
        [0, 4, -4, 8, -8, 12].map(beside).find((q) => !this.free.life.wheels.rides.some((c) => Math.hypot(c.x - q.x, c.z - q.z) < 3.6)) ?? beside(16);
    g.vehicles.spawn('motorbike', { id: 'bike', x: f.x, z: f.z, yaw: r.yaw, story: true, color: BIKE });
  }

  start(id: string, from = 0) {
    const m = [...STORY, ...SANGAR].find((q) => q.id === id);
    if (m) void this.go(m, from, {});
  }
  /** The menu's restart goes back to the first step. */
  restart() {
    if (this.run) void this.go(this.run.mission, 0, {});
  }
  /** Has the mission in hand come past a checkpoint? */
  get past() {
    return !!this.active && !!this.run && this.run.check > 0;
  }
  /** Back to the last checkpoint, from the menu. */
  checkpoint() {
    const r = this.run;
    if (r) void this.go(r.mission, r.check, this.kept(r), true);
  }
  /** What a new try from the last checkpoint needs. A wreck too goes on near the place where it happened. */
  private kept(r: Run) {
    const gone = r.data.gone as number | undefined;
    return { from: gone ? Math.max(1, gone) : r.data.from, seen: r.check > 0 ? r.data.seen : undefined, keep: r.check > 0 ? r.data.keep : undefined, cloth: carried(this.g)?.kept };
  }
  /** Out of the game, back to the title, without loading everything again. The save stays as it is. */
  async quit() {
    const g = this.g,
      P = g.player,
      old = this.run,
      me = ++this.token;
    this.save();
    this.busy = false;
    old?.stop();
    await g.ui.fade(1, 0.5);
    if (me !== this.token) return;
    g.interact.remove('story-start');
    this.aims?.();
    this.aims = null;
    this.free.leave();
    this.free.life.wheels.hide();
    this.occupied(false);
    old?.clean();
    next.use(g, false);
    this.sounds(null);
    void this.lead.lead(leadOf(here.id));
    g.sky.free = true;
    g.sky.scene(null);
    this.run = null;
    g.ui.reset();
    if (P.vehicle) g.vehicles.exit();
    this.crowd(false);
    /* a city of tiles alone has no home: he waits where one arrives */ const h = here.core ? spot(g, 'home') : { ...here.start, y: undefined };
    if (P.state === 'dead' || P.health < P.maxHealth) P.respawn(h.x, h.z, h.yaw);
    P.carry(null);
    void P.play(null);
    P.teleport(h.x, h.z, h.yaw, h.y);
    P.setControl(true);
    P.camera.release();
    g.started = false;
  }
  /** Sounds that only this mission has come with it and go when another one starts, or none. */ private own: string | null = null;
  private sounds(m: Mission | null) {
    const a = this.g.audio,
      list = m && SOUNDS[m.id];
    if (this.own && this.own !== m?.id) {
      a.forget?.(this.own);
      this.own = null;
    }
    if (m && list) {
      this.own = m.id;
      a.add?.(m.id, list, `${this.g.assets.base}sangar/${m.id.slice(1)}/`).catch((e) => console.error(String(e)));
    }
  }
  private t0 = 0;
  /** a try from the start: its time is worth telling */ private whole = false;
  private async go(m: Mission, from: number, keep: Record<string, unknown>, again = false, loss: Loss | null = null) {
    const g = this.g,
      me = ++this.token;
    if (loss) loss.me = me;
    this.busy = true;
    this.easy = false;
    const old = this.run;
    this.free.leave();
    this.occupied(false);
    g.interact.remove('story-start');
    old?.stop();
    if (!loss) await g.ui.fade(1, g.started && g.time > 0.5 ? 0.6 : 0.01);
    if (me !== this.token) return;
    old?.clean();
    next.use(g, true);
    g.ui.reset(true);
    const P = g.player;
    if (P.state === 'dead') {
      if (P.vehicle) g.vehicles.exit();
      const { x, y, z } = P.position;
      P.respawn(x, z, P.yaw);
      P.teleport(x, z, P.yaw, y);
    }
    const r = (this.run = new Run(g, m, (q, why, tip) => void this.failed(q, why, tip)));
    r.dark = !!m.tale;
    r.step = from;
    r.tries = again && this.lost.id === m.id && this.lost.step === from ? this.lost.n : 0;
    if (!from && !again) unlearn(m.id);
    r.saved = (q) => {
      this.keepAt(q);
      carried(g)?.pause();
    };
    Object.assign(r.data, keep);
    this.sounds(m);
    if (m.tale) {
      r.data.hero = this.tale.leader(m);
      r.data.past = { ...this.tale.data.past };
      const eye = m.city === 'kabul' && m.id !== 's20_drone' ? r.data.past.drone : 0;
      if (eye) void import('./sangar/pieces/eye').then((q) => r.over || q.eye(r, eye === 1));
    }
    r.data.night = (h: number) => {
      if (!g.q.get('t')) g.sky.set(h);
    };
    /* one after the other: of two bodies loading at once only the last stays */ await this.free.dress(m.tale ? this.tale.wears(m) : {});
    await this.lead.lead(r.data.hero ?? leadOf(here.id));
    /* a mission may put any vehicle there by its name */ await g.vehicles.need();
    if (me !== this.token) return;
    g.sky.scene(m.sky ?? null);
    if (!g.q.get('t')) {
      g.sky.frozen = false;
      g.sky.rate = 0.12;
      g.sky.set(m.hour + from * 0.04);
    }
    g.vehicles.setTraffic(m.traffic);
    g.npcs.setAmbient(m.ambient);
    g.vehicles.clearHeat();
    g.vehicles.heatEnabled = m.heat;
    if (m.tale) tend(r);
    this.busy = false;
    try {
      await r.play(from, async () => {
        const city = (m as { city?: string }).city;
        if (!city) {
          await this.built(r, loss);
          this.sweep();
        }
        if (loss) await r.until(() => loss.read || g.time - loss.t0 >= LOSS.read);
        this.cardOff(loss);
        this.light(r, loss?.tip);
        if (city) this.arrives(r, loss ? LOSS.up : 0.8);
        else void g.ui.fade(0, loss ? LOSS.up : 0.8);
        if (from === 0 && !again) {
          this.t0 = g.time;
          this.whole = true;
        } else if (!again) this.whole = false;
        if (!again) {
          g.emit('mission:start', { id: m.id, title: m.title });
          if (!m.quiet) g.ui.banner(`${m.title}|${m.dari}`, m.why ?? m.sub, 'start');
        }
      });
      if (r.over) return;
      await this.passed(r);
    } catch (e) {
      if (!(e instanceof Stop)) {
        console.error('[mission ' + m.id + ']', e);
        r.dark = false;
        if (me === this.token && !r.over) r.fail(['Something went wrong with the story. Trying again.', 'یک چیز در داستان خراب شد. باز کوشش می‌شود.']);
      }
    }
  }
  /** On the black screen: until the town round the hero has its near houses. A first shot far away would stop their loading, and they would jump in later. */
  private built(r: Run, loss: Loss | null) {
    const sky = this.g.sky;
    let n = loss ? loss.houses : -1,
      calm = 0,
      all = 0;
    const E = this.g.engine;
    E.rush = true;
    const end = () => void (E.rush = false);
    r.after(end);
    const wait = r.until((dt) => {
      all += dt;
      const k = this.houses();
      if (k !== n) {
        n = k;
        calm = 0;
      } else calm += dt;
      const trees = sky.look.bare > 0.01 && !sky.leaves.ready;
      if (trees) sky.leaves.rush = true;
      if (loss) return (!trees && calm > (n === loss.houses ? 0.15 : 0.5)) || this.g.time - loss.t0 > LOSS.light;
      return trees ? all > 8 : calm > 0.5 || all > 3;
    });
    wait.then(end, end);
    return wait;
  }
  /** A job in a city puts the player in his place as it begins. The picture stays black and time nearly stands still until ground, street, houses and friends are there, ten seconds at most: of pictures, so that a halt while the page loads does not count. */
  private arrives(r: Run, secs: number) {
    const g = this.g,
      E = g.engine;
    g.ui.cover(true);
    E.rush = g.still = true;
    let open = false,
      n = -1,
      all = 0,
      calm = 0,
      last = performance.now();
    /* a slow computer of the tests may be given longer */ const most = +(g.q.get('black') ?? 10);
    const lift = () => {
      if (open) return;
      open = true;
      g.still = false;
      E.rush = false;
      g.ui.cover(false, secs);
    };
    r.after(lift);
    r.each(() => {
      if (open) return;
      const now = performance.now(),
        dt = Math.min(0.25, (now - last) / 1000),
        P = g.player.position,
        k = this.houses();
      last = now;
      all += dt;
      calm = k === n && (r.stood || all > 2.5) ? calm + dt : 0;
      n = k;
      const near = [...r.people.values()].filter((q) => q.position.distanceTo(P) < 15) as unknown as { whole?: boolean }[],
        there = calm > 0.4 && g.world.known(P.x, P.z) && g.world.built?.() !== false && near.every((q) => q.whole !== false);
      if (!there && all < most) return;
      /* for tests: how long it took, and whether all was there */ r.data.came = [+all.toFixed(1), there, k];
      this.sweep();
      /* it was placed before there were walls */ if (g.player.camera.mode === 'follow') g.player.camera.reset();
      lift();
    }, true);
  }
  private houses() {
    let k = 0;
    for (const c of this.g.scene.getObjectByName('town')?.children ?? []) if (c.name === 'town0' && this.g.engine.gate.has(c)) k++;
    return k;
  }
  /** While the screen is black: no traffic against the player or his car, and none of his own vehicles in the way of the story. */
  private sweep() {
    const g = this.g;
    this.free.life.wheels.hide();
    const p = (g.player.vehicle ?? g.player).position;
    for (const v of [...g.vehicles.list])
      if (!v.story && v !== g.player.vehicle && (v.driver === 'ai' || (v as Vehicle & { traffic?: boolean }).traffic) && v.position.distanceTo(p) < 28)
        v.remove();
  }
  /** The end of a mission of Sangar: its facts, then the title. */
  private async told(r: Run) {
    const g = this.g,
      m = r.mission,
      me = this.token;
    r.stop();
    const first = !this.tale.data.done.includes(m.id);
    this.tale.pass(r);
    r.still();
    g.emit('mission:pass', { id: m.id, title: m.title });
    g.ui.reset();
    if (first && m.next && this.tale.next.id === m.next) {
      if (me === this.token) this.playTale();
      return;
    } /* one night runs into the next: no card, no title */
    g.audio.music('title');
    /* the step into the next mission is one key on this card; where a leader is chosen first, the key opens that page; who only waits comes to the title with Sangar ready under his thumb */ const next =
        this.tale.next,
      open = !this.tale.isDone(next.id) && next.id !== m.id,
      pick = open && this.tale.choice().length > 0,
      more = open && !pick;
    const read = g.ui.card(
      `${m.title}|${m.dari}`,
      !first
        ? ['Mission done again', 'باز خلاص شد']
        : this.tale.data.done.length === 1
          ? ['The first mission of Salsal is done', 'ماموریت اول سنگر خلاص شد']
          : ['Mission done', 'ماموریت خلاص شد'],
      'pass',
      { facts: r.facts, secs: open ? 10 : 7, key: open ? [`Next: ${next.title}`, `بعدی: ${next.dari}`] : undefined },
    );
    await g.ui.fade(1, 0.9);
    const on = await read;
    if (me !== this.token) return;
    if (TESTERS) return this.ends();
    if (on && more) return this.playTale();
    (g.ui as unknown as { menus: { quit(lead?: boolean): void } }).menus.quit(on && pick);
  }
  /** What the game knows itself about how it went, in the testers' answers. */
  get went() {
    const min = this.whole && this.t0 ? `, ${Math.max(1, Math.round((this.g.time - this.t0) / 60))} minutes` : '';
    return `Mission one: ${this.tale.isDone(SANGAR[0].id) ? `finished${this.took}` : `not finished${min}`}, lost ${this.falls} times`;
  }
  private took = '';
  /** The version for testers ends with its one mission: a free walk begins, and over it stands the page with the questions. */
  private async ends() {
    this.took = this.whole ? ` in ${Math.max(1, Math.round((this.g.time - this.t0) / 60))} minutes` : '';
    await this.leave();
    await this.lit;
    if (!this.free.active) return;
    (this.g.ui as unknown as { menus: { thanks(): void } }).menus.thanks();
    /* it comes when he has closed the page */ this.before();
  }
  private async passed(r: Run) {
    if (r.mission.tale) return this.told(r);
    const g = this.g,
      m = r.mission,
      me = this.token;
    const pay = (r.data.pay ?? m.pay ?? 0) as number;
    r.stop();
    const first = !this.saveData.done.includes(m.id);
    if (first) this.saveData.done.push(m.id);
    const next = STORY.find((q) => q.id === m.next);
    if (next && !this.saveData.done.includes(next.id)) this.saveData.at = { id: next.id, step: next.steps[0].id };
    else delete this.saveData.at;
    this.saveData.money += pay;
    this.save();
    g.emit('mission:pass', { id: m.id, title: m.title });
    g.ui.reset();
    const from = pay ? m.paid : undefined,
      /* never money without a word on why */ worth = (t: Pair): Pair =>
        from ? [`${t[0]}. ${pay} afghani ${from[0]}`, `${t[1]}. ${digits(pay)} افغانی ${from[1]}`] : t;
    const last = m.id === 'light' || m.id === STORY[STORY.length - 1].id; /* a chapter ends back in the bazaar */
    if (m.next) {
      r.still();
      if (me === this.token) this.start(m.next);
      return;
    } /* the story runs on: no title, no gap */
    if (m.id !== 'light' /* that one has shown its credits */) {
      const t = Math.round(g.time - this.t0),
        n = STORY.filter((q) => this.saveData.done.includes(q.id)).length,
        facts: Fact[] = [[['Story', 'داستان'], outOf(n, STORY.length)]];
      if (pay && !from)
        facts.unshift([
          ['Earned', 'پیسه'],
          [`${pay} afghani`, `${digits(pay)} افغانی`],
        ]);
      if (this.whole) facts.unshift([COUNT.time, took(t)]);
      const read = g.ui.card(
        `${m.title}|${m.dari}`,
        last ? ['The end of chapter two', 'پایان فصل دوم'] : worth(first ? ['Mission done', 'ماموریت خلاص شد'] : ['Mission done again', 'ماموریت باز خلاص شد']),
        'pass',
        { facts, secs: from ? 8 : 5 },
      );
      await g.ui.fade(1, 0.7);
      await read;
    } else await g.ui.fade(1, 0.7);
    if (me !== this.token) return;
    r.clean(false);
    g.sky.free = true;
    g.sky.scene(null);
    g.player.camera.release();
    this.run = null;
    const p = g.player.position.clone();
    if (g.player.state === 'dead') g.player.respawn(p.x, p.z, g.player.yaw);
    /* the last blow came with the last step: nobody else would get him up */ g.player.teleport(p.x, p.z, g.player.yaw, p.y);
    g.player.setControl(true);
    void g.player.play(null);
    if (last || ['lamb', 'hot', 'ledge', 'road'].includes(m.id) /* these end far out, without his motorbike */) {
      const s = outside(g);
      g.player.teleport(s.x, s.z, s.yaw, s.y);
      g.player.camera.yaw = s.yaw;
      if (last && !g.q.get('t')) g.sky.set(8.5);
      this.bike('teahouse_door');
    } else if (m.id === 'kachalu') this.bike('depot');
    else if (m.id === 'dust') this.rest();
    this.roam(true);
    if (m.id === 'light' && from) g.ui.later([`${pay} afghani`, `${digits(pay)} افغانی`], [from[0][0].toUpperCase() + from[0].slice(1), from[1]]);
    await g.ui.fade(0, 0.9);
  }
  /** Beside the pickup on the road below the City of Screams, away from where the next mission starts: E gets him into the pickup. */
  private rest() {
    const g = this.g,
      p = spot(g, 'ghol_parking'),
      q = spot(g, 'ghol_gate'),
      l = Math.hypot(q.x - p.x, q.z - p.z) || 1,
      v = g.vehicles.get('hilux') as (Vehicle & { place(x: number, z: number, yaw: number): void }) | undefined;
    if (!v) return;
    const r = onRoad(g, p.x - ((q.x - p.x) / l) * 18, p.z - ((q.z - p.z) / l) * 18, 3.4, 60),
      s = { x: r.x + Math.cos(r.yaw) * 2.1, z: r.z - Math.sin(r.yaw) * 2.1 };
    v.place(r.x, r.z, r.yaw);
    g.player.teleport(s.x, s.z, Math.atan2(p.x - s.x, p.z - s.z), g.world.floorAt(s.x, s.z));
    g.player.camera.yaw = Math.atan2(p.x - s.x, p.z - s.z);
  }
  /** How often in a row he lost at one checkpoint. */ private lost: { id: string; step: number; n: number; best: Try | null } = { id: '', step: 0, n: 0, best: null };
  /** since the game was opened, for the testers' answers */ private falls = 0;
  private async failed(r: Run, why: Pair, tip?: Pair) {
    const g = this.g,
      m = r.mission,
      me = ++this.token;
    const near = r.nearness.lost(r.tries ? this.lost.best : null);
    this.lost = { id: m.id, step: r.check, n: r.tries + 1, best: near.best };
    this.falls++;
    this.busy = true;
    g.emit('mission:fail', { id: m.id, reason: why[0] });
    g.ui.reset(true);
    g.audio.music(null);
    if (m.tale) return this.quick(r, why, tip, me, near.close);
    await g.ui.card('Mission failed|ماموریت ناکام شد', why, 'fail', {
      tip,
      key: r.check > 0 ? ['Back to the last checkpoint', 'پس به آخرین جای نگاه‌شده'] : ['Try again', 'باز کوشش کن'],
      secs: Math.min(14 * reading.pace, Math.max(4, 1 + readTime(why[0], why[1]) + (tip ? readTime(tip[0], tip[1]) - 1.2 : 0))),
    });
    if (me !== this.token) return;
    void this.go(m, r.check, this.kept(r), true);
  }
  /** Sangar: the reason, and while it still stands there the place is put in order behind it. In play again after three seconds. */
  private async quick(r: Run, why: Pair, tip: Pair | undefined, me: number, close?: Close) {
    const g = this.g;
    if (g.player.state === 'dead') {
      /* first it is seen how he goes down, and from where it came */ await this.till(g.time + LOSS.fall);
      if (me !== this.token) return;
    }
    const loss: Loss = (this.loss = { t0: g.time, me, tip, houses: this.houses(), read: false });
    void g.ui.card('Mission failed|ماموریت ناکام شد', why, 'fail', { close, key: ['Try again now'], secs: 30 }).then(() => (loss.read = true));
    await this.till(loss.t0 + LOSS.dim);
    if (me !== this.token) return;
    void g.ui.fade(1, LOSS.dark - LOSS.dim);
    await this.till(loss.t0 + LOSS.dark);
    if (me === this.token) void this.go(r.mission, r.check, this.kept(r), true, loss);
  }
  private loss: Loss | null = null;
  private cardOff(l: Loss | null) {
    if (!l || this.loss !== l) return;
    this.loss = null;
    const ui = this.g.ui as unknown as { banT: number };
    if (!l.read) ui.banT = Math.min(ui.banT, 0.5);
  }
  /** The picture comes. What went wrong while it was black is no loss of his: dead, he stands up again; anything else counts from now on. */
  private light(r: Run, tip?: Pair) {
    const g = this.g,
      P = g.player,
      late = r.missed;
    r.dark = false;
    r.missed = null;
    if (P.state === 'dead') {
      const { x, y, z } = P.position;
      P.respawn(x, z, P.yaw);
      P.teleport(x, z, P.yaw, y);
    } else if (late) return r.fail(...late);
    if (!tip) return;
    let calm = 0;
    r.until((dt) => (calm = P.state === 'scripted' ? 0 : calm + dt) > 1).then(
      () => g.ui.toast(['Tip', ''], tip, true),
      () => {},
    );
  }
  private clocks: { at: number; ok: () => void }[] = [];
  /** By the clock of the game, which stands still in the menu. */
  private till(at: number) {
    return new Promise<void>((ok) => this.clocks.push({ at, ok }));
  }
  private lit = Promise.resolve();
  /** done when whoever he plays stands there: nobody sees the other one change */ private body = Promise.resolve();
  /** Free play comes up out of the black when the houses round him stand and the men of the tea house sit there. */
  private async opens() {
    const me = this.token;
    await this.stands();
    if (me === this.token) await this.g.ui.fade(0, 0.9);
  }
  private async stands() {
    const g = this.g,
      me = this.token;
    g.engine.rush = true;
    for (let t = 0, n = -1, calm = 0, all = 0; t < 100 && calm < 4 && me === this.token; t++) {
      await this.till(g.time + 0.1);
      const k = this.houses();
      all = g.world.housed?.() === false ? 0 : all + 1;
      const still = !g.engine.gate.busy && this.free.life.peopled(15);
      /* cars keep the graphics chip busy long after the houses */ calm = k === n && all && (all > 12 || still) ? calm + 1 : 0;
      n = k;
    }
    await Promise.race([this.body, this.till(g.time + 15)]);
    g.engine.rush = false;
  }
  /** People with their hours, homes and shops in a city that has no free life of its own (life/where.ts). What they think of him lasts as long as the page. */
  private crowd(on: boolean) {
    const day = (this.g.npcs as unknown as { ambient?: { day: Day } }).ambient?.day;
    if (here.core || !day || day.on === on) return;
    if (on) day.start({});
    else day.end();
  }
  /** Free roam with the next story marker. */
  roam(fade: boolean) {
    const g = this.g;
    g.ui.reset();
    this.busy = false;
    /* Play in the title means this city next time */ keepTown(here.id);
    /* the same view and steps as in Sangar's missions; the old missions keep theirs, see go() */ next.use(g, true);
    g.sky.rate = 0.5;
    /* a town that is not free has a street of its own, without work and games */ const open = !this.aside || !this.streets || this.tale.data.towns.bamyan === 'free';
    if (!here.core) {
      if (open && LISTS[here.id]) this.free.enter();
      else this.crowd(true);
      if (fade) this.lit = this.opens();
      return;
    }
    if (open) this.free.enter();
    if (fade) this.lit = this.opens();
    const n = this.aside || TESTERS ? undefined : STORY[this.index];
    if (n) {
      const p = vec(spot(g, n.at));
      this.park = n.at === 'big_base' ? vec(onRoad(g, spot(g, 'crowd_centre').x, spot(g, 'crowd_centre').z, 3.4, 300)) : null;
      this.corner.set(-1062, g.world.heightAt(-1062, -652), -652);
      this.side.set(-1044.3, g.world.heightAt(-1044.3, -677), -677);
      this.parked = null;
      this.ride = false;
      g.ui.mark({
        id: 'story',
        pos: () => (this.driving() ? this.park! : this.below() ? this.corner : this.round(p) ? this.side : p),
        kind: 'story',
        label: [n.title, n.dari],
        beam: !this.easy,
        near: this.easy ? 90 : undefined,
      });
      g.interact.add({
        id: 'story-start',
        pos: p,
        r: 5,
        label: [`Start ${n.title}`, `شروع ${n.dari}`],
        priority: 9,
        enabled: () => this.free.active && !this.free.busy && !this.free.life.cur && !(g.player.vehicle && Math.abs(g.player.vehicle.speed) > 3),
        run: () => this.start(n.id),
      });
      this.hint();
    } else if (!this.aside && !TESTERS) {
      g.ui.toast(
        ['The story is finished', 'داستان خلاص شد'],
        [
          'You are free to explore. Press J for work, games and trips. On the map you can play every mission again.',
          'حالا آزاد بگرد. {J} را بزن: کار، بازی و سفر. در نقشه هر ماموریت را باز بازی کرده می‌توانی.',
        ],
      );
    }
  }
  /** The niche is up a footpath: drivers are sent to the road below it. */
  private park: ReturnType<typeof vec> | null = null;
  private parked: string | null = null;
  private driving() {
    const v = this.g.player.vehicle,
      q = this.park;
    return !!(q && v && Math.hypot(v.position.x - q.x, v.position.z - q.z) > 15);
  }
  /** On foot below the niche: the easy slope goes round the west end of the long house. The direct line is terraced. */
  private corner = new Vector3();
  private below() {
    const p = this.g.player.position,
      q = this.park;
    return !!q && p.z > -650 && Math.hypot(p.x - q.x, p.z - q.z) < 170 && Math.hypot(p.x - this.corner.x, p.z - this.corner.z) > 6;
  }
  /** The shelter beside the niche shuts the straight line from the west: first to its corner on the cliff side. */
  private side = new Vector3();
  private round(to: Vector3) {
    const q = this.park,
      p = this.g.player.position;
    if (!q) return false;
    const x = (p.x - to.x) * 0.804 - (p.z - to.z) * 0.582,
      z = -(p.x - to.x) * 0.582 - (p.z - to.z) * 0.804;
    /* along the cliff, and into it; its corner stands at -54, -8 */ return x < -54.5 && x > -150 && (z * 54.5) / -x < -6.9;
  }
  private ride = false;
  private hint() {
    if (!here.core) return;
    const n = STORY[this.index],
      g = this.g;
    if (!n || this.easy || TESTERS) return;
    const goal = spot(g, n.at),
      bike =
        n.id === 'kachalu' && !g.player.vehicle && Math.hypot(g.player.position.x - goal.x, g.player.position.z - goal.z) > 150
          ? g.vehicles.get('bike')
          : undefined;
    if (!!bike !== this.ride) {
      this.ride = !!bike;
      if (bike) g.ui.mark({ id: 'story-bike', pos: () => bike.position, kind: 'vehicle', label: ['Motorbike', 'موترسایکل'] });
      else g.ui.unmark('story-bike');
    }
    const near = !!this.park && Math.hypot(g.player.position.x - this.park.x, g.player.position.z - this.park.z) < 60;
    const t: Pair =
      near && g.player.vehicle
        ? ['Park here and walk up to the niche', 'اینجا پارک کن و پیاده به طاق بالا برو']
        : near
          ? ['Walk up to the great niche', 'پیاده به طاق کلان بالا برو']
          : bike
            ? ['Take the motorbike to the potato field', 'با موترسایکل به زمین کچالو برو']
            : NEXT[n.id];
    if (t[0] === this.parked) return;
    this.parked = t[0];
    g.ui.objective([n.title, n.dari], t);
  }
  /** The guns on the buggy, only in Sangar. */ arms: Arms;
  private fear: Fear;
  update(dt: number) {
    const g = this.g;
    this.fear.update(dt);
    if (this.clocks.length) {
      const due = this.clocks.filter((c) => g.time >= c.at);
      this.clocks = this.clocks.filter((c) => g.time < c.at);
      for (const c of due) c.ok();
    }
    if (this.loss && this.loss.me !== this.token) this.cardOff(this.loss);
    const tale = this.inTale || !!this.run?.mission.tale;
    if (this.run) this.salsal = tale;
    GLOVES.value = tale ? 1 : 0;
    OLD.on = tale || this.salsal;
    this.arms.update(dt, tale);
    this.run?.tick(dt);
    this.lead.update(dt);
    this.journey.update();
    this.free.update(dt);
    if (TESTERS && this.g.world.end) this.g.world.end.yard = this.free.active ? AREA : null;
    const r = this.run;
    if (r && !r.over) {
      if (r.data.gone > (this.saveData.at?.from ?? 0) + 150) this.keepAt(r);
      /* taxi work starts in a car; on foot T is the radio */ if (g.input.pressed('KeyT') && !r.data.ownT && !g.ui.blocking && g.player.state === 'vehicle' && g.player.camera.mode === 'follow')
        g.ui.toast(['Not during a mission', 'در وقت ماموریت نی'], ['You can do taxi work between missions.', 'تکسی‌رانی برای وقت بین ماموریت‌هاست.']);
    }
    this.free.camera((this.run && !this.run.over ? this.run.data.shoot : null) ?? null);
    if (this.free.active && this.wasBusy && !this.free.busy) this.roam(false);
    this.wasBusy = this.free.busy;
    if (this.free.active && !this.free.busy) this.hint();
  }
  private wasBusy = false;
}
const NEXT: Record<string, Pair> = {
  chai: ['Go home', 'خانه برو'],
  kachalu: ['Kaka Qurban is waiting in the potato field', 'کاکا قربان در زمین کچالو منتظر است'],
  niche: ['Ustad Zahra is waiting at the great niche', 'استاد زهرا پیش طاق کلان منتظر است'],
  dust: ['Go back to the great niche', 'پس به طاق کلان برو'],
  gholghola: [
    'The thieves are staying on the hill. You have time until evening: eat, rest, look around',
    'دزدها سر تپه می‌مانند. تا شام وقت داری: نان بخور، دم بگیر، بگرد',
  ],
  light: ['The pickup is at Gholghola', 'پیکپ پیش شهر غلغله است'],
  race: ['Six motorbikes are waiting on the road below the cliff', 'شش موترسایکل سر سرک زیر صخره ایستاد است'],
  photo: ['Ustad Zahra is waiting at the cultural centre', 'استاد زهرا در مرکز فرهنگی منتظر است'],
  guest: ['Kaka Qurban wants to show you a very clean car', 'کاکا قربان می‌خواهد یک موتر بسیار پاک را نشانت بدهد'],
  lamb: ['Your number is on the wall. Somebody may call tonight', 'نمبرت سر دیوار است. شاید امشب کسی زنگ بزند'],
  hot: ['A painted truck full of potatoes is waiting in the upper village, in the west', 'یک لاری نقاشی‌دار پر از کچالو در قریه بالا طرف غرب منتظر است'],
  ledge: ['Nilofar is waiting under Shahmama, with a rope', 'نیلوفر با یک ریسمان زیر شهمامه منتظر است'],
  road: ['It snowed all night. Kaka Qurban has made tea, and the phone is ringing', 'تمام شب برف بارید. کاکا قربان چای دم کرده و تلفون زنگ می‌زند'],
  flame: ['The valley has no power tonight. Ustad Zahra is waiting at the great niche', 'امشب دره برق ندارد. استاد زهرا پیش طاق کلان منتظر است'],
};
export function create(g: Game): System {
  const m = new Missions(g);
  g.missions = m;
  return {
    name: 'missions',
    init: () => m.init(),
    warm: async () => {
      m.arms.prepare();
      for (const n of LATE)
        void later(async () => {
          const o = await g.assets.model(`props/${n}.glb`);
          if (o) g.engine.gate.early(o.scene);
        });
      const l = await Promise.all(PROPS.map((n) => g.assets.instance(`props/${n}.glb`)));
      return [
        ...l.filter((o) => !!o),
        mesh(naanGeo(), naanMat()),
        mesh(rugGeo(), rugMat()),
        item('bolani'),
        item('leek'),
        mesh(football().geo, football().mat),
        ...wares(),
        ...ovenware(),
        ...Object.values(mats()).map((k) => mesh(note(), k as Material)),
        sack(),
        relic(),
        lamp(),
        phone(),
        item('tea'),
        new Puffs(1, 0xffffff, 0.3, 0.3, 1, 0.3).o,
        ...(await wolfKit(g)),
        await m.lead.samples(m.me === 'roya' ? ['latif', 'roya'] : ['latif']),
        ...(await kitOf()),
      ];
    },
    fixed: (dt) => m.journey.fixed(dt),
    update: (dt) => m.update(dt),
  };
}
