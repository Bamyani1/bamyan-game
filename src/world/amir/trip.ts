/** The road trip between Bamyan and Band-e Amir: about 75 km (en.wikipedia.org/wiki/Band-e_Amir_National_Park), told with a card while the other place is loaded. Drivers take their car along, walkers ride in a minivan. The ride to Shahr-e Zuhak, 15 km down the same valley, works alike, only nothing has to be shown or hidden. */
import type { Pair } from '../../core/read';
import * as THREE from 'three';
import type { Game, Vehicle } from '../../core/types';
import type { Back } from '../../core/lost';
import { atLakes } from './data';
import { busStop, lakeStop, lane, REDCITY, redStop, townStop, westStop } from './stops';
type Spot = { x: number; z: number; yaw: number };
type Car = Vehicle & { place(x: number, z: number, yaw: number): void };
/** A spot where a trip begins. yaw: the way a car faces that has just come from the other place. */
export interface Gate {
  id: string;
  x: number;
  z: number;
  yaw: number;
  /** away from the town */ out: boolean;
  /** the ride to Shahr-e Zuhak or back */ red?: boolean;
  /** for drivers, for walkers */ car: boolean;
  foot: boolean;
  r: number;
}
/** What is told of each ride. hours: 75 km, much of it gravel, at about 50 km/h; 15 km of highway with villages. */
const AMIR = { en: 'Band-e Amir', fa: 'بند امیر', km: 75, kmFa: '۷۵', hours: 1.5, card: '75 km of mountain road' },
  RED = { en: 'Shahr-e Zuhak', fa: 'شهر ضحاک', km: 15, kmFa: '۱۵', hours: 0.35, card: '15 km through the valley' };
export class Trip {
  busy = false;
  /** counts the trips: one that was called off goes no further */ private n = 0;
  gates: Gate[];
  /** where a passenger gets out */ private foot: { town: Spot; van: Spot; bus?: Spot; red?: Spot };
  private card = document.createElement('div');
  private first = true;
  private new = true;
  constructor(
    private g: Game,
    private load: () => Promise<void>,
    private show: (lake: boolean) => void,
  ) {
    // the road to Yakawlang where it leaves the town; the lakes' road where it leaves the map; the minivan stop at the lakes
    const w = g.world,
      town = townStop(w),
      west = westStop(w),
      lake = lakeStop(w),
      pass = lane(w, 5960, 20090, 1300, 18980, 6);
    this.foot = { town: town.foot, van: lake.foot };
    this.gates = [
      { id: 'town', x: town.x, z: town.z, yaw: town.yaw, out: true, car: true, foot: true, r: 45 },
      { id: 'west', x: west.x, z: west.z, yaw: west.yaw, out: true, car: true, foot: true, r: 60 },
      { id: 'pass', x: pass.x, z: pass.z, yaw: pass.yaw, out: false, car: true, foot: true, r: 30 },
      { id: 'van', x: lake.van.x, z: lake.van.z, yaw: lake.yaw, out: false, car: true, foot: true, r: 18 },
    ];
    if (REDCITY) {
      const bus = busStop(w),
        red = redStop(w),
        both = { car: true, foot: true, r: 14, red: true };
      this.foot.bus = bus.foot;
      this.foot.red = red.foot;
      this.gates.push(
        { id: 'bus', x: bus.x, z: bus.z, yaw: bus.yaw, out: true, ...both },
        { id: 'red', x: red.x, z: red.z, yaw: red.yaw, out: false, ...both },
      );
    }
    const why = () => this.wait();
    for (const q of this.gates) {
      const at = new THREE.Vector3();
      g.interact.add({
        id: 'trip-' + q.id,
        r: q.r,
        get priority() {
          return why() ? -1 : 1;
        },
        pos: () => at.set(q.x, g.player.position.y, q.z),
        get label(): Pair {
          const R = q.red ? RED : AMIR,
            to = q.out ? R.en : 'Bamyan',
            be = q.out ? R.fa : 'بامیان',
            no = why();
          return no
            ? [`${to}, ${R.km} km: ${no[0][0]}`, `${be}، ${R.kmFa} کیلومتر: ${no[0][1]}`]
            : g.player.vehicle
              ? [`Drive to ${to}, ${R.km} km`, `با موتر به ${be} برو، ${R.kmFa} کیلومتر`]
              : [`Ride to ${to} in a minivan`, `با مینی‌بس به ${be} برو`];
        },
        /* both stops of the Red City lie where missions play: not a word of it there */ enabled: () =>
          !this.busy &&
          !(q.red && g.missions.active) &&
          !g.player.vehicle?.dead &&
          (!this.held() || Math.hypot(q.x - g.player.position.x, q.z - g.player.position.z) < 14),
        run: () => {
          const no = why();
          if (no) g.ui.toast(['The trip has to wait', 'سفر باید صبر کند'], no[1]);
          else void this.go(q.out, undefined, q.red);
        },
      });
    }
    const c = this.card;
    c.className = 'b-trip';
    c.style.cssText =
      'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.5rem;z-index:30;opacity:0;transition:opacity .5s;pointer-events:none;color:#f0e4c8;text-align:center;visibility:hidden';
    (document.getElementById('ui') ?? document.body).append(c);
  }
  /** Between missions only, with nothing else in hand: what keeps him here, in a few words beside the key and in a sentence. */
  private wait(): [Pair, Pair] | null {
    return (
      this.held() ??
      (Math.abs(this.g.player.vehicle?.speed ?? 0) > 17
        ? [
            ['slow down', 'آهسته شو'],
            ['Drive slower to start the trip.', 'برای شروع سفر آهسته‌تر برو.'],
          ]
        : null)
    );
  }
  private held(): [Pair, Pair] | null {
    const g = this.g,
      m = g.missions as unknown as { active: string | null; free?: { fare?: unknown; life?: { cur?: unknown } } };
    if (m.active)
      return [
        ['not during a mission', 'در وقت ماموریت نی'],
        ['Finish the mission first, or leave it from the pause menu.', 'اول ماموریت را خلاص کن، یا از لیست توقف از آن بیرون شو.'],
      ];
    if (m.free?.fare)
      return [
        ['not while you drive a taxi', 'در وقت تکسی‌رانی نی'],
        ['Press T to go off duty first.', 'اول با دکمه T کار تکسی را خلاص کن.'],
      ];
    if (m.free?.life?.cur)
      return [
        ['finish your job first', 'اول کارت را خلاص کن'],
        ['Finish what you are doing first.', 'اول همین کارت را خلاص کن.'],
      ];
    if (g.vehicles.wanted > 0)
      return [
        ['not while the police are after you', 'وقتی پولیس پشتت است، نی'],
        ['Get away from the police first.', 'اول از دست پولیس خلاص شو.'],
      ];
    if (g.town?.hunted)
      return [
        ['not while the soldiers are after you', 'وقتی عسکرها پشتت استند، نی'],
        ['Get away from the soldiers first.', 'اول از دست عسکرها خلاص شو.'],
      ];
    return null;
  }
  private text(out: boolean, R: typeof AMIR) {
    const c = this.card;
    c.textContent = '';
    const line = (t: string, css: string, cls = '') => {
      const e = document.createElement('div');
      e.textContent = t;
      e.className = cls;
      e.style.cssText = css;
      c.append(e);
    };
    line(out ? R.en : 'Bamyan', 'font:500 2.6rem Kufi');
    line(out ? R.fa : 'بامیان', 'font-size:1.7rem', 'fa');
    line(R.card, 'font-size:1.25rem;color:#d9c79c;margin-top:.8rem');
  }
  /** at: back to a place where he stood before, without the card and without the hours. red: to Shahr-e Zuhak or back from it. */
  async go(out: boolean, at?: Back, red = false) {
    if (this.busy) return;
    this.busy = true;
    const g = this.g,
      P = g.player,
      car = P.vehicle as Car | null,
      me = ++this.n,
      off = () => me !== this.n || this.away;
    P.setControl(false);
    if (g.town) g.town.travelling = true;
    try {
      if (!at) this.text(out, red ? RED : AMIR);
      await g.ui.fade(1, 0.8);
      if (off()) return;
      if (!at) {
        this.card.style.visibility = 'visible';
        this.card.style.opacity = '1';
      }
      const from = performance.now();
      if (out && !red) await this.load();
      if (off()) return;
      g.sky.set(at ? at.hour : g.sky.time + (red ? RED : AMIR).hours);
      if (!red) this.show(out);
      const q: { x: number; z: number; yaw: number; y?: number } =
          at ??
          (car
            ? this.gates.find((a) => a.id === (red ? (out ? 'red' : 'bus') : out ? 'pass' : 'town'))!
            : red
              ? this.foot[out ? 'red' : 'bus']!
              : out
                ? this.foot.van
                : this.foot.town),
        put = () => {
          if (car) car.place(q.x, q.z, q.yaw);
          else P.teleport(q.x, q.z, q.yaw, q.y);
        };
      put();
      P.camera.yaw = q.yaw;
      P.camera.pitch = 0.12;
      // the ground under the wheels first, then what stands around; a slow network may finish the houses later
      const V = (window as unknown as { __valley?: { busy: number } }).__valley,
        until = performance.now() + 25000;
      let still = 0;
      while (performance.now() < until && still < 5) {
        await nap(100);
        if (off()) return;
        if (!g.world.known(q.x, q.z)) put();
        still = g.world.there(q.x, q.z) && (V?.busy ?? 0) === 0 ? still + 1 : 0;
      }
      if (off()) return;
      put();
      await Promise.race([g.engine.gate.all([g.scene], () => {}), nap(12000)]).catch((e) => console.warn('trip', e));
      /* also what lies behind him: turning round must not halt */ await nap(Math.max(300, (at ? 0 : 2600) - (performance.now() - from)));
      if (off()) return;
      put();
      P.camera.yaw = q.yaw;
      this.card.style.opacity = '0';
      await nap(450);
      if (off()) return;
      this.card.style.visibility = 'hidden';
      P.setControl(true);
      await g.ui.fade(0, 1.2);
      if (out && red && this.new && !at) {
        this.new = false;
        g.ui.toast([RED.en, RED.fa], ['The old path up to the fortress starts a little way back along this road. The minivan will wait here to take you home.']);
      }
      if (out && !red && this.first && !at) {
        this.first = false;
        g.ui.toast(
          ['Band-e Amir', 'بند امیر'],
          car
            ? ['Follow the road down to the lakes. Come back here to drive home.', 'از سرک پایین طرف بندها برو. برای خانه رفتن پس اینجا بیا.']
            : [
                'The lakes lie behind the wall of rock ahead. The minivan will wait here to take you home.',
                'بندها پشت دیوار سنگی پیش رویت است. مینی‌بس اینجا برای راه خانه منتظر است.',
              ],
        );
      }
    } catch (e) {
      console.error('road trip', e);
      if (off()) return;
      if (out && !red && !atLakes(P.position.z)) this.show(false);
      this.card.style.opacity = '0';
      this.card.style.visibility = 'hidden';
      P.setControl(true);
      await g.ui.fade(0, 0.6);
      g.ui.toast(['The road is closed', 'سرک بند است'], ['Something could not be loaded. Try again later.', 'یک چیز بار نشد. پسان باز کوشش کن.']);
    } finally {
      if (me === this.n) {
        if (this.away) this.stop();
        else this.end();
      }
    }
  }
  /** A mission has begun, he quit or he went down on the way: that takes him elsewhere, and this trip must not. */
  private get away() {
    return !wanders(this.g) || this.g.player.state === 'dead';
  }
  private end() {
    this.busy = false;
    if (this.g.town) this.g.town.travelling = false;
  }
  private stop() {
    this.n++;
    this.end();
    this.card.style.opacity = '0';
    this.card.style.visibility = 'hidden';
    this.dark = 4;
  }
  /** Seconds until this trip gives picture and control back itself. Whoever called it off does so sooner, as a rule. */
  private dark = 0;
  update(dt: number) {
    if (this.busy) {
      if (this.away) this.stop();
      return;
    }
    if (this.dark <= 0) return;
    const g = this.g,
      m = g.missions as unknown as { run: unknown; busy: boolean };
    if (m.run || m.busy || !g.started || g.player.state === 'foot' || g.player.state === 'vehicle') {
      this.dark = 0;
      return;
    } /* the story, the title or somebody else has given it back */
    if (g.player.state === 'dead' || g.town?.held || (this.dark -= dt) > 0) return;
    g.player.setControl(true);
    void g.ui.fade(0, 0.6);
  }
}
/** Free roam goes on: no mission, no title screen. */
export const roams = (g: Game) => (g.missions as unknown as { free?: { active: boolean } }).free?.active !== false;
/** The same, or Sangar's own free play, which has no work and no planes. */
export const wanders = (g: Game) => roams(g) || (!!g.town?.state && !g.missions.active);
const nap = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
