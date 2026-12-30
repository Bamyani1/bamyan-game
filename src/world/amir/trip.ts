/** The road trip between Bamyan and Band-e Amir: about 75 km (en.wikipedia.org/wiki/Band-e_Amir_National_Park), told with a card while the other place is loaded. Drivers take their car along, walkers ride in a minivan. At the bus station he picks one of several places from a list (rides.ts); those in the same land work alike, only nothing has to be shown or hidden. */
import type { Pair } from '../../core/read';
import * as THREE from 'three';
import type { Game, Vehicle } from '../../core/types';
import type { Back } from '../../core/lost';
import { atLakes } from './data';
import { Choice } from './choice';
import { AMIR, called, home, NEARBY, RED, type Ride } from './rides';
import { busStop, lakeStop, lane, REDCITY, townStop, westStop } from './stops';
type Spot = { x: number; z: number; yaw: number };
type Car = Vehicle & { place(x: number, z: number, yaw: number): void };
/** A spot where a trip begins. yaw: the way a car faces that has just come from the other place. */
export interface Gate {
  id: string;
  x: number;
  z: number;
  yaw: number;
  /** away from the town */ out: boolean;
  ride: Ride;
  /** the bus station: he picks the place */ list?: boolean;
  /** for drivers, for walkers */ car: boolean;
  foot: boolean;
  r: number;
}
export class Trip {
  busy = false;
  /** counts the trips: one that was called off goes no further */ private n = 0;
  gates: Gate[];
  /** where a passenger gets out */ private foot: Record<string, Spot>;
  /** he left for the lakes from here, and comes back here */ private from = 'town';
  private choice: Choice;
  private card = document.createElement('div');
  /** places he has been told about */ private seen = new Set<string>();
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
    const A = { ride: AMIR, car: true, foot: true };
    this.gates = [
      { id: 'town', x: town.x, z: town.z, yaw: town.yaw, out: true, r: 45, ...A },
      { id: 'west', x: west.x, z: west.z, yaw: west.yaw, out: true, r: 60, ...A },
      { id: 'pass', x: pass.x, z: pass.z, yaw: pass.yaw, out: false, r: 30, ...A },
      { id: 'van', x: lake.van.x, z: lake.van.z, yaw: lake.yaw, out: false, r: 18, ...A },
    ];
    if (REDCITY) {
      const bus = busStop(w);
      this.foot.bus = bus.foot;
      this.gates.push({ id: 'bus', x: bus.x, z: bus.z, yaw: bus.yaw, out: true, list: true, r: 14, ...A });
      for (const ride of NEARBY) {
        const s = ride.stop(w);
        this.foot[ride.id] = s.foot;
        this.gates.push({ id: ride.id, x: s.x, z: s.z, yaw: s.yaw, out: false, r: 14, ...A, ride });
      }
    }
    this.choice = new Choice(
      g,
      () => !!this.held() || this.away,
      (ride) => void this.go(true, undefined, ride, 'bus'),
    );
    const why = (q: Gate) => this.wait(q.list ? 3 : 17);
    for (const q of this.gates) {
      const at = new THREE.Vector3();
      g.interact.add({
        id: 'trip-' + q.id,
        r: q.r,
        get priority() {
          return why(q) ? -1 : 1;
        },
        pos: () => at.set(q.x, g.player.position.y, q.z),
        get label(): Pair {
          const R = q.ride,
            [to, be] = q.list ? ['Bus station', 'ترمینل'] : q.out ? [R.en, R.fa] : home(R),
            no = why(q);
          return no
            ? [q.list ? `${to}: ${no[0][0]}` : `${to}, ${R.km} km: ${no[0][0]}`, q.list ? `${be}: ${no[0][1]}` : `${be}، ${R.kmFa} کیلومتر: ${no[0][1]}`]
            : q.list
              ? ['Choose a ride']
              : g.player.vehicle
                ? [`Drive to ${called(to)}, ${R.km} km`, `با موتر به ${be} برو، ${R.kmFa} کیلومتر`]
                : [`Ride to ${called(to)} in a minivan`, `با مینی‌بس به ${be} برو`];
        },
        /* these stops lie where missions play: not a word of it there */ enabled: () =>
          !this.busy &&
          !this.choice.open &&
          !((q.list || q.ride !== AMIR) && g.missions.active) &&
          !g.player.vehicle?.dead &&
          (!this.held() || Math.hypot(q.x - g.player.position.x, q.z - g.player.position.z) < 14),
        run: () => {
          const no = why(q);
          if (no) g.ui.toast(['The trip has to wait', 'سفر باید صبر کند'], no[1]);
          else if (q.list) this.choice.show();
          else void this.go(q.out, undefined, q.ride, q.id);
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
  private wait(fast: number): [Pair, Pair] | null {
    return (
      this.held() ??
      (Math.abs(this.g.player.vehicle?.speed ?? 0) > fast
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
  private text(out: boolean, R: Ride) {
    const [to, be] = out ? [R.en, R.fa] : home(R);
    const c = this.card;
    c.textContent = '';
    const line = (t: string, css: string, cls = '') => {
      const e = document.createElement('div');
      e.textContent = t;
      e.className = cls;
      e.style.cssText = css;
      c.append(e);
    };
    line(to, 'font:500 2.6rem Kufi');
    if (be) line(be, 'font-size:1.7rem', 'fa');
    line(R.card, 'font-size:1.25rem;color:#d9c79c;margin-top:.8rem');
  }
  /** at: back to a place where he stood before, without the card and without the hours. from: the gate where he starts. */
  async go(out: boolean, at?: Back, ride = AMIR, from = 'town') {
    if (this.busy) return;
    this.busy = true;
    const g = this.g,
      P = g.player,
      lakes = ride === AMIR,
      car = P.vehicle as Car | null,
      me = ++this.n,
      off = () => me !== this.n || this.away;
    P.setControl(false);
    if (g.town) g.town.travelling = true;
    try {
      if (!at) this.text(out, ride);
      await g.ui.fade(1, 0.8);
      if (off()) return;
      if (!at) {
        this.card.style.visibility = 'visible';
        this.card.style.opacity = '1';
      }
      const began = performance.now();
      if (out && lakes) await this.load();
      if (off()) return;
      g.sky.set(at ? at.hour : g.sky.time + ride.hours);
      if (lakes) this.show(out);
      if (out && lakes) this.from = from === 'bus' ? from : 'town';
      const to = out ? (lakes && car ? 'pass' : ride.id) : lakes ? this.from : 'bus',
        q: { x: number; z: number; yaw: number; y?: number } = at ?? (car ? this.gates.find((a) => a.id === to)! : this.foot[to]),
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
      /* also what lies behind him: turning round must not halt */ await nap(Math.max(300, (at ? 0 : 2600) - (performance.now() - began)));
      if (off()) return;
      put();
      P.camera.yaw = q.yaw;
      this.card.style.opacity = '0';
      await nap(450);
      if (off()) return;
      this.card.style.visibility = 'hidden';
      P.setControl(true);
      await g.ui.fade(0, 1.2);
      const told = !out || at || this.seen.has(ride.id);
      if (!told) this.seen.add(ride.id);
      if (!told && !lakes)
        g.ui.toast(
          [ride.en, ride.fa],
          [
            `${ride === RED ? 'The old path up to the fortress starts a little way back along this road.' : ride.tip} ${car ? 'Come back here to drive home.' : 'The minivan will wait here to take you home.'}`,
          ],
        );
      if (!told && lakes)
        g.ui.toast(
          ['Band-e Amir', 'بند امیر'],
          car
            ? ['Follow the road down to the lakes. Come back here to drive home.', 'از سرک پایین طرف بندها برو. برای خانه رفتن پس اینجا بیا.']
            : [
                'The lakes lie behind the wall of rock ahead. The minivan will wait here to take you home.',
                'بندها پشت دیوار سنگی پیش رویت است. مینی‌بس اینجا برای راه خانه منتظر است.',
              ],
        );
    } catch (e) {
      console.error('road trip', e);
      if (off()) return;
      if (out && lakes && !atLakes(P.position.z)) this.show(false);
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
    if (this.choice.open && !this.choice.update() && this.away) this.dark = 4;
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
