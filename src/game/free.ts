import { TESTERS } from '../core/testers';
import * as THREE from 'three';
import type { Game, NpcModel, V3, Vehicle } from '../core/types';
import type { Person } from '../actors/person';
import type { KeyBone } from '../actors/rig';
import { freeSpot, onRoad, outside, sherd, spot, vec } from './kit';
import { Run, Stop, type Mission } from './run';
import { Life } from './life';
import type { Kept } from './life/kabul/kites/set';
import { PhotoMode } from './photo';
import { FIRST, type Wear } from '../actors/outfits';
import { lakeStop } from '../world/amir/stops';
import { KABUL } from '../world/amir/rides';
import { here } from '../city';
import type { Hero } from '../actors/player';
import { CLEAN, type Own } from './own/list';
import { count } from './own/market';
import { digits, type Pair } from '../core/read';
export interface Best {
  best: number;
  at: number[];
  won?: number;
}
export interface Save {
  v: 1;
  /** whom one plays in free play; without it Arman */ me?: 'roya';
  done: string[];
  money: number;
  sherds: number[];
  fares: number;
  bag?: Record<string, number>;
  energy?: number;
  friends?: Record<string, number>;
  log?: Record<string, { n: number; best?: number }>;
  /** small meetings: how often, the best result */ met?: Record<string, { n: number; best?: number }>;
  /** races and time runs: the best time in seconds, when he was at each gate then, races won */ times?: Record<string, Best>;
  views?: string[];
  /** the old photographs: those found, and the one in his hand */ old?: { got: string[]; now?: string };
  /** guide book: places visited, places photographed */ places?: string[];
  shots?: string[];
  /** things to do that were pointed out once */ shown?: string[];
  /** already shown: 1 the journal, 2 taxi work, 4 when free play is, 8 the journal in Kabul */ told?: number;
  faces?: Record<string, number>;
  /** what the player last did for or to them */ deeds?: Record<string, string>;
  /** who knows him in the other cities, as `faces` and `deeds` for Bamyan */ towns?: Record<string, { faces?: Record<string, number>; deeds?: Record<string, string> }>;
  /** clothes, vehicles and a house */ own?: Own;
  /** the best skis that he has bought (ski/gear.ts) */ skis?: number;
  /** Kabul's kite fights: his kites, and whom he beat */ kites?: Kept;
  /** the mission in hand: its last checkpoint and what that needs */ at?: { id: string; step: string; from?: number; seen?: boolean };
}
/** Hiding places: anchor or x,z, an offset, and a hint for the toast. */
const HIDE: [string | [number, number], number, number, string, string][] = [
  ['big_base', 9, 5, 'below the great niche', 'پایین طاق کلان'],
  ['small_base', 5, 4, 'below Shahmama', 'پایین شهمامه'],
  ['ghol_yard', 4, -3, 'in the yard of Gholghola', 'در حویلی شهر غلغله'],
  ['ghol_top', -3, 3, 'on the summit of Gholghola', 'سر شهر غلغله'],
  [[-262, -98], 0, 0, 'by the west bridge', 'پهلوی پل غربی'],
  [[676, -488], 0, 0, 'by the north bridge', 'پهلوی پل شمالی'],
  [[330, -300], 0, 0, 'behind the bazaar', 'پشت بازار'],
  ['potato_field', 14, 9, 'at the edge of the potato field', 'در لب زمین کچالو'],
  [[-569, -583], 0, 0, 'at the Yakhsoz shrine', 'پیش زیارت یخسوز'],
  [[-1010, 214], 0, 0, 'in Mir Hashem', 'در میرهاشم'],
  [[1486, 14], 0, 0, 'in Siah Lak', 'در سیاه لک'],
  [[845, 306], 0, 0, 'in Joy-e Shahr', 'در جوی شهر'],
];
const LORE: Pair[] = [
  ["Turquoise glaze, twelfth century. You can still see the potter's thumbprint.", 'لعاب فیروزه‌ای، قرن دوازدهم. نشان انگشت کلال هنوز معلوم می‌شود.'],
  ["A piece of the bowl's rim.", 'توته‌ای از لب کاسه.'],
  ['Blue-green, the colour of the lakes at Band-e Amir.', 'آبی و سبز، رنگ آب بند امیر.'],
  ['A round piece from the side of the bowl.', 'یک توته گرد از پهلوی کاسه.'],
];
const DEST: [string, number, number, string][] = [
  ['the bazaar', 330, -238, 'بازار'],
  ['the tea house', 60, -224, 'چایخانه'],
  ['the great niche', -975, -560, 'پای صلصال'],
  ['Gholghola', 736, 745, 'شهر غلغله'],
  ['Mir Hashem', -1010, 210, 'میرهاشم'],
  ['Joy-e Shahr', 845, 301, 'جوی شهر'],
  ['the hotel road', -320, 343, 'سرک هوتل'],
  ['Siah Lak', 1490, 10, 'سیاه لک'],
  ['Tolwara', -671, -182, 'تولواره'],
  ['the old airport road', 107, 71, 'سرک میدان هوایی سابق'],
];
const TALK: [Pair, Pair][] = [
  [
    ['Slowly, please. I have eggs in my bag.', 'آهسته، لطفاً. در خریطه‌ام تخم است.'],
    ['Not one egg is broken. Thank you.', 'یک تخم هم نشکست. تشکر.'],
  ],
  [
    ["My brother drove this road so fast that he's in hospital now.", 'برادرم اینجا اینقدر تیز راند که حالا در شفاخانه است.'],
    ['You drive better than my brother. Thank you.', 'تو از برادرم بهتر می‌رانی. تشکر.'],
  ],
  [
    ['Is it true that you brought the lamp back?', 'راست است که چراغ را تو پس آوردی؟'],
    ['My children will not believe who drove me home.', 'اولادهایم باور نمی‌کنند که کی مرا آورد.'],
  ],
  [
    ['My head hurts today. Please drive gently.', 'امروز سرم درد می‌کند. لطفاً آرام بران.'],
    ['Thank you. Drive safely.', 'تشکر. به خیر بروی.'],
  ],
  [
    ["Hurry, please. I am late for my cousin's wedding.", 'زود شو، لطفاً. عروسی بچه کاکایم است و ناوقت شده.'],
    ['We made it. Thank you!', 'رسیدیم. تشکر!'],
  ],
  [
    ['Kabul is so loud. I am glad to be back in Bamyan.', 'کابل بسیار غالمغال است. خوش استم که پس بامیان آمدم.'],
    ['Keep the change and buy yourself some tea.', 'باقی‌اش از خودت، برو چای بخور.'],
  ],
];
const RIDERS: NpcModel[] = ['man_a', 'woman_b', 'elder_man', 'woman_c', 'man_c', 'man_b'];
/** The same names as in the prompt at the door. */
const CAR: Record<string, Pair> = {
  corolla: ['in the Corolla', 'به کرولا'],
  taxi: ['in the taxi', 'به تکسی'],
  hilux: ['in the pickup', 'به پیکپ'],
  van: ['in the van', 'به ون'],
  zarang: ['in the zarang', 'به زرنج'],
  hatch: ['in the small car'],
  hiace: ['in the HiAce'],
  wagon: ['in the Corolla estate', 'به کرولا استیشن'],
  jeep: ['in the jeep', 'به جیپ'],
  surf: ['in the Hilux Surf', 'به سرف'],
  buggy: ['in the buggy', 'به موتر صحرایی'],
  minibus: ['in the minibus', 'به مینی‌بس'],
  bugatti: ['in the Bugatti'],
  urus: ['in the Lamborghini Urus'],
  patrol: ['in the Nissan Patrol'],
  utopia: ['in the Utopia'],
};
/** A vehicle that takes passengers for money. */
const taxiable = (v: Vehicle | null): v is Vehicle => !!v && !['motorbike', 'police', 'truck'].includes(v.kind);
type Body = Vehicle & { dust?: number; mud?: number; model?: { hw: number }; spec?: { seat: [number, number, number]; cargo: [number, number, number] } };
type Legs = { solve(a: number, b: number, c: number, t: THREE.Vector3, knee?: boolean): void; write(): void };
/** Low cars: height factor of a seated person and height of the floor (as in vehicles/riders.ts). */
const LOW: Record<string, [number, number]> = { corolla: [0.84, 0.25], taxi: [0.84, 0.25], wagon: [0.86, 0.29], hatch: [0.9, 0.33], bugatti: [0.84, 0.2], utopia: [0.82, 0.2] };
const _d = new THREE.Vector3();
/** Beside the car, at the passenger's door. side: 1 left, -1 right. */
const doorOf = (c: Vehicle, side: number, out = _d) => {
  const k = side * (((c as Body).model?.hw ?? 0.85) + 0.5),
    b = c.kind === 'hilux' ? 0.1 : -0.6;
  return out.set(c.position.x + Math.cos(c.yaw) * k + Math.sin(c.yaw) * b, c.position.y, c.position.z - Math.sin(c.yaw) * k + Math.cos(c.yaw) * b);
};
export class Free {
  /** The passenger in the car, and those who got out and walk away. */
  private sat: { p: Person; car: Vehicle; side: number } | null = null;
  private out: { p: Person; t: number }[] = [];
  private told = 0;
  life: Life;
  active = false;
  private fare: Run | null = null;
  private things = new Map<number, THREE.Object3D>();
  private spots: V3[] = [];
  private down = false;
  readonly shots: PhotoMode;
  private photo = false;
  constructor(
    private g: Game,
    private save: Save,
    private store: () => void,
  ) {
    this.shots = new PhotoMode(g, () => !!g.missions.active || !!this.fare);
    this.life = new Life(g, save, store);
    this.life.blocked = () => !!this.fare;
  }
  init() {
    const g = this.g;
    this.life.init();
    if (!TESTERS && here.core) HIDE.forEach(([w, dx, dz], i) => {
      const a = typeof w === 'string' ? spot(g, w) : { x: w[0], z: w[1], y: g.world.heightAt(w[0], w[1]), yaw: 0 };
      const f = typeof w === 'string' && w.startsWith('ghol') ? { x: a.x + dx, z: a.z + dz } : freeSpot(g, a.x + dx, a.z + dz);
      const p = new THREE.Vector3(f.x, g.world.floorAt(f.x, f.z, a.y + 1.5) + 0.07, f.z);
      this.spots[i] = p;
      this.hide(i);
    });
    g.on('player:dead', () => {
      /* a loss in a mission is the mission's own: nobody carries him off */ if (this.active || (here.id === 'kabul' && !g.missions.active)) void this.hospital();
    });
  }
  /** The clothes of this save, and over them what the story has put on him. */
  async dress(more: Partial<Wear> = {}) {
    await (this.g.player as unknown as Hero).wear({ ...FIRST, ...this.save.own?.wear, ...more }).catch((e) => console.warn('clothes', e));
  }
  /** Puts a sherd in its place, unless this save has it already. */
  private hide(i: number) {
    if (this.save.sherds.includes(i) || this.things.has(i)) return;
    const g = this.g,
      p = this.spots[i],
      o = sherd();
    o.position.copy(p);
    g.scene.add(o);
    g.engine.adopt(o);
    this.things.set(i, o);
    g.interact.add({
      id: 'sherd' + i,
      pos: p,
      r: 2,
      label: ['Pick up the sherd', 'توته سفال را بگیر'],
      priority: 1,
      enabled: () => this.active && this.things.has(i),
      run: () => this.found(i),
    });
  }
  /** A new game: an empty guide book, all twelve sherds back, the clothes of the story, no vehicles. */
  reset() {
    this.life.guide?.reload();
    void this.dress();
    this.life.wheels.clear();
    this.spots.forEach((_, i) => this.hide(i));
  }
  enter() {
    const g = this.g;
    this.active = true;
    this.down = false;
    this.told = 0;
    /* a city of tiles has its own numbers of cars and people (src/city/life.ts) */ if (here.core) {
      g.vehicles.setTraffic(0.6);
      g.npcs.setAmbient(0.8);
    }
    g.vehicles.heatEnabled = true;
    g.audio.music('explore');
    this.life.enter();
  }
  leave() {
    this.life.leave();
    this.active = false;
    this.endFare();
    for (const o of this.out) o.p.remove();
    this.out = [];
    if (this.photo) {
      this.g.player.camera.photo(false);
      this.photo = false;
    }
    this.shots.update(0, false);
    this.g.vehicles.clearHeat();
    this.g.vehicles.heatEnabled = !here.core;
  }
  private found(i: number) {
    const g = this.g;
    this.things.get(i)?.removeFromParent();
    this.things.delete(i);
    g.interact.remove('sherd' + i);
    this.save.sherds.push(i);
    this.save.money += 50;
    this.store();
    g.audio.play('chime');
    const n = this.save.sherds.length;
    g.ui.toast(
      [`Pottery sherd, ${n} of 12`, `توته سفال، ${digits(n)} از ۱۲`],
      n === 12 ? ['You have found all twelve.', 'هر دوازده را یافتی.'] : LORE[i % LORE.length],
    );
    if (n === 12) {
      this.save.money += 2000;
      this.store();
      void g.ui.say('Ustad Zahra (phone)', [
        'All twelve! Jan Mohsen, now I can put the bowl together again. Thank you!',
        'هر دوازده توته! جان محسن، حالا کاسه را پس جور کرده می‌توانم. تشکر!',
      ]);
    } else if (n % 3 === 0) {
      const h = HIDE.findIndex((_, k) => this.things.has(k));
      if (h >= 0)
        g.ui.toast(
          ['A hint about the sherds', 'نشانی توته‌های سفال'],
          [`Somebody saw a piece of pottery ${HIDE[h][3]}.`, `کسی یک توته سفال را ${HIDE[h][4]} دیده.`],
        );
    }
  }
  private async hospital() {
    if (this.down) return;
    this.down = true;
    const g = this.g;
    this.endFare();
    const van = !here.core || (g.world.atLakes && g.world.amir?.points.some((q) => q.k === 'bus_station'));
    /* the tea house is far away */ g.ui.banner(
      'You were hurt',
      van
        ? ['People carried you to the minivan stop.', 'کسی ترا به ایستگاه مینی‌بس می‌برد.']
        : ['People carried you to the tea house.', 'کسی ترا به چایخانه می‌برد.'],
      'fail',
    );
    await new Promise((r) => setTimeout(r, 2600));
    await g.ui.fade(1, 0.6);
    if (!this.active && here.core) return void (this.down = false);
    const s = !here.core ? KABUL.stop(g.world).foot : van ? lakeStop(g.world).foot : outside(g);
    if (g.player.vehicle) g.vehicles.exit();
    g.player.respawn(s.x, s.z, s.yaw);
    g.vehicles.clearHeat();
    await g.ui.fade(0, 0.8);
    this.down = false;
  }
  private endFare(why?: Pair) {
    const f = this.fare;
    if (!f) return;
    this.fare = null;
    f.stop();
    if (this.sat && this.active && Math.abs(this.sat.car.speed) < 3) this.alight(f);
    this.sat = null;
    f.clean();
    this.g.ui.reset();
    if (why) this.g.ui.toast(['Taxi work ended', 'تکسی‌رانی خلاص شد'], why);
  }
  get busy() {
    return !!this.fare;
  }
  /** The passenger walks to the nearest door and sits down. False when the car drives away from him. */
  private async board(run: Run, car: Vehicle, p: Person) {
    const g = this.g,
      r = p.position,
      a = new THREE.Vector3(1e9, 0, 0);
    let side = (r.x - car.position.x) * Math.cos(car.yaw) - (r.z - car.position.z) * Math.sin(car.yaw) > 0 ? 1 : -1;
    if (car.kind === 'hilux') side = ((car as Body).spec?.seat[0] ?? 1) > 0 ? -1 : 1;
    {
      const c = car as Vehicle & { way?(k: number): number | null },
        k = [3, 2, 1]
          .filter((k) => typeof c.way?.(k) === 'number')
          .sort((i, j) => +(c.way!(i)! % 2 ? side > 0 : side < 0) - +(c.way!(j)! % 2 ? side > 0 : side < 0))[0];
      /* a seat with a door on his side */ if (k) {
        let ok: boolean | null = null;
        run.goal(['Wait for the passenger', 'منتظر مسافر باش']);
        p.faceTo(null);
        void p.getIn(car, k).then((v) => (ok = v));
        await run.until(() => ok !== null || Math.hypot(car.position.x - r.x, car.position.z - r.z) > 16);
        if (ok) {
          this.sat = { p, car, side };
          return true;
        }
        void p.getOut();
        void p.walkTo(r.x, r.z);
        void p.play('wave', { loop: true });
        return false;
      }
    }
    let t = 0,
      gone = false;
    run.goal(['Wait for the passenger', 'منتظر مسافر باش']);
    p.faceTo(null);
    await run.until((dt) => {
      t += dt;
      const d = doorOf(car, side);
      if (Math.hypot(car.position.x - r.x, car.position.z - r.z) > 16) return (gone = true);
      if (Math.hypot(d.x - a.x, d.z - a.z) > 0.5) {
        a.copy(d);
        void p.walkTo(d.x, d.z, { stop: 0.4 });
      }
      return Math.abs(car.speed) < 1.2 && (Math.hypot(d.x - r.x, d.z - r.z) < 0.75 || t > 14);
    });
    if (gone) {
      void p.walkTo(r.x, r.z);
      void p.play('wave', { loop: true });
      return false;
    }
    g.audio.play('door', { pos: car.position });
    this.seat(car, p, side);
    return true;
  }
  /** Seated: out of the list of walkers, posed once and fixed to the car. Same seats as the passengers in the traffic. */
  private seat(car: Vehicle, p: Person, side: number) {
    this.sat = { p, car, side };
    void p.walkTo(p.position.x, p.position.z);
    const l = this.g.npcs.list as unknown as Person[],
      i = l.indexOf(p);
    if (i >= 0) l.splice(i, 1);
    const r = p.rig,
      S = (car as Body).spec;
    if (!r || !S) return void (p.root.visible = false);
    const look = car.look ?? car.kind,
      open = look === 'cargo',
      s = S.seat,
      at = open
        ? [...S.cargo]
        : look === 'zarang'
          ? [side * 0.24, 0.7, -0.78]
          : car.kind === 'hilux'
            ? [-s[0], s[1] - (look === 'hilux' ? 0.08 : 0), s[2]]
            : [side * 0.28, s[1] - 0.02, s[2] - 0.86],
      [k, floor] = LOW[look] ?? [1, open ? 0 : at[1] - 0.38];
    p.play(open ? 'sit_ground' : 'sit_chair', { loop: true });
    r.ikOn = 0;
    r.lookYaw = r.lookPitch = r.speed = 0;
    r.setLod(0);
    for (let n = 0; n < 10; n++) r.update(0.05);
    const hip = r.local('Pelvis', new THREE.Vector3()).clone(),
      y = open ? 0 : hip.y - 0.1;
    if (k === 1 && look !== 'zarang' && !open) at[1] -= Math.max(0, r.local('Head', new THREE.Vector3()).y - hip.y - 0.5);
    /* tall people slide down, as the player does */ if (floor) {
      const q = r as unknown as Legs,
        K = (n: KeyBone) => r.key[n];
      for (const e of ['L', 'R'] as const) {
        const f = r.local(`${e}_Foot`, new THREE.Vector3()).clone();
        f.y = Math.max(f.y, y + (floor - at[1]) / k + 0.09);
        q.solve(K(`${e}_Thigh`), K(`${e}_Calf`), K(`${e}_Foot`), f, true);
      }
      q.write();
    }
    car.root.add(p.root);
    p.root.rotation.set(0, 0, 0);
    p.root.scale.set(1, k, 1);
    p.root.position.set(at[0] - hip.x, at[1] - y * k, at[2] - hip.z);
  }
  /** He gets out on his side and walks off. */
  private alight(run: Run) {
    const s = this.sat;
    if (!s) return;
    this.sat = null;
    const { p, car, side } = s,
      g = this.g;
    if (p.ride) {
      run.people.delete('rider');
      p.id = 'fare-out-' + this.save.fares;
      this.out.push({ p, t: g.time + 28 });
      void p.getOut().then(() => {
        const q = p.position,
          y = p.yaw,
          a = freeSpot(g, q.x + Math.sin(y) * 4 - Math.sin(car.yaw) * 14, q.z + Math.cos(y) * 4 - Math.cos(car.yaw) * 14, 0.7);
        void p.walkTo(a.x, a.z);
      });
      return;
    }
    const d = doorOf(car, side),
      f = freeSpot(g, d.x, d.z, 0.4);
    run.people.delete('rider');
    p.id = 'fare-out-' + this.save.fares;
    g.scene.add(p.root);
    p.root.visible = true;
    p.root.rotation.set(0, 0, 0);
    p.root.scale.setScalar(1);
    p.position.set(f.x, g.world.floorAt(f.x, f.z, car.position.y + 0.5), f.z);
    p.yaw = car.yaw + (side * Math.PI) / 2;
    void p.play(null);
    (g.npcs.list as unknown as Person[]).push(p);
    g.audio.play('door', { pos: car.position });
    const a = freeSpot(g, f.x + Math.cos(car.yaw) * side * 3 - Math.sin(car.yaw) * 16, f.z - Math.sin(car.yaw) * side * 3 - Math.cos(car.yaw) * 16, 0.7);
    void p.walkTo(a.x, a.z);
    this.out.push({ p, t: g.time + 25 });
  }
  /** Each of these is said once in a game. */
  private hints(dt: number) {
    const v = this.g.player.vehicle,
      had = this.save.told ?? 0,
      bit = !here.core ? (had & 8 ? 0 : 8) : !(had & 1) ? 1 : !(had & 2) && !TESTERS && taxiable(v) ? 2 : 0;
    if (!bit || this.fare || this.g.player.state === 'scripted') return void (this.told = 0);
    if ((this.told += dt) < 4) return;
    this.told = 0;
    this.save.told = had | bit;
    this.store();
    if (bit === 8) this.g.ui.later(['Things to do'], [`Press J to see where to eat, work and sleep in ${here.name[0]}.`]);
    else if (bit === 1)
      this.g.ui.later(
        ['Things to do', 'کارهای دیگر'],
        TESTERS ? ['Press J to see what you can do here.'] : ['Press J to see work, games and trips in the valley.', '{J} را بزن: کار، بازی و سفرهای دره را می‌بینی.'],
      );
    else this.g.ui.later(['Taxi work', 'تکسی‌رانی'], ['Press T to drive passengers for money.', '{T} را بزن و برای پیسه مسافر ببر.']);
  }
  onFare: () => void = () => {};
  update(dt: number) {
    if (!this.active) return;
    const g = this.g,
      P = g.player;
    this.fare?.tick(dt);
    this.life.update(dt);
    const t = g.time;
    for (const o of this.things.values()) o.rotation.z = 0.3 + Math.sin(t * 0.8 + o.position.x) * 0.06;
    for (const o of [...this.out])
      if (g.time > o.t && o.p.position.distanceTo(P.position) > 30) {
        o.p.remove();
        this.out.splice(this.out.indexOf(o), 1);
      }
    if (g.ui.blocking) return;
    this.hints(dt);
    if (this.photo && P.camera.mode !== 'photo') this.photo = false;
    this.shots.more = this.life.old.keys;
    this.shots.update(dt, this.photo);
    if (g.input.pressed('KeyT') && !TESTERS && here.core && !this.life.cur && !this.photo) {
      if (this.fare) this.endFare(['You have stopped taxi work.', 'تکسی‌رانی را بس کردی.']);
      else if (g.world.atLakes)
        g.ui.toast(['Taxi work', 'تکسی‌رانی'], ['Passengers wait in Bamyan, not here at the lakes.', 'مسافرها در بامیان منتظرند، نی اینجا لب بندها.']);
      else if (P.vehicle?.look === 'zarang' && count(this.life.wheels.driven?.load))
        g.ui.toast(['Taxi work', 'تکسی‌رانی'], ['Your bags are on the passenger seat. Unload them first.', 'بوجی‌هایت سر چوکی مسافر است. اول خالی‌اش کن.']);
      else if (taxiable(P.vehicle)) void this.taxi();
      else g.ui.toast(['Taxi work', 'تکسی‌رانی'], ['Get in a car first, then press T.', 'اول در موتر بشین، باز {T} را بزن.']);
    }
  }
  private async taxi() {
    const g = this.g;
    g.ui.reset();
    const run = new Run(
      g,
      { id: 'fare', title: 'Fare', dari: '', sub: ['', ''], at: '', hour: 0, traffic: 0, ambient: 0, heat: true, steps: [] } as Mission,
      () => {},
    );
    this.fare = run;
    const car = g.player.vehicle!;
    g.ui.toast(['Taxi work', 'تکسی‌رانی'], ['Passengers are waiting. Press T again to stop.', 'مسافرها منتظرند. برای بس کردن باز {T} را بزن.']);
    const carName = CAR[car.look ?? car.kind] ?? CAR[car.kind];
    run.each(() => {
      if (car.dead) this.endFare(['Your car is wrecked.', 'موترت شکست.']);
      else if (!g.vehicles.list.includes(car))
        /* left far behind; the one that stands there later is another object */ this.endFare(['You left the car behind.', 'موتر را ماندی و رفتی.']);
    }, true);
    try {
      for (;;) {
        const p = g.player.position;
        let r = onRoad(g, p.x, p.z, 4);
        for (let i = 0; i < 24; i++) {
          const a = Math.random() * 6.28,
            d = 90 + Math.random() * 190,
            q = onRoad(g, p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 4, 60);
          if (/* no road there */ g.world.nearestRoad(q.x, q.z, 2, 4) && Math.hypot(q.x - p.x, q.z - p.z) > 60) {
            r = q;
            break;
          }
        }
        const side = freeSpot(g, r.x + Math.cos(r.yaw) * 4.4, r.z - Math.sin(r.yaw) * 4.4, 0.7);
        const rider = run.person(
          'rider',
          RIDERS[Math.floor(Math.random() * RIDERS.length)],
          'Passenger',
          { x: side.x, z: side.z, y: g.world.heightAt(side.x, side.z), yaw: Math.atan2(r.x - side.x, r.z - side.z) },
          { anim: 'wave' },
        ) as unknown as Person;
        const say = TALK[this.save.fares % TALK.length];
        do await run.reach(['Pick up the passenger', 'مسافر را بالا کن'], ['Stop close by', 'نزدیکش ایستاد شو'], r, { r: 7, stop: true, car, carName });
        while (!(await this.board(run, car, rider)));
        const far = DEST.filter((d) => {
          const q = Math.hypot(d[1] - p.x, d[2] - p.z);
          return q > 250 && q < 1500;
        });
        const d = far[Math.floor(Math.random() * far.length)] ?? DEST[0];
        const to = onRoad(g, d[1], d[2], 3.4),
          dist = Math.hypot(to.x - p.x, to.z - p.z);
        void g.ui.say('Passenger', [`Salaam. To ${d[0]}, please.`, `سلام علیکم. طرف ${d[3]}، لطفاً.`]);
        void g.ui.say('Passenger', say[0]);
        let left = 40 + dist / 7.5,
          bumps = 0;
        run.on('vehicle:crash', (e) => {
          if (e.v === car && e.power > 2.5) bumps++;
        });
        const count = (dt: number) => {
          left -= dt;
          g.ui.timer(Math.max(0, left));
        };
        run.each(count);
        await run.reach([`Drive to ${d[0]}`, `طرف ${d[3]} برو`], ['A smooth ride pays better', 'آرام رفتن زیادتر پیسه می‌آورد'], to, {
          r: 11,
          stop: true,
          car,
          carName,
        });
        run.endStep();
        run.goal(null);
        this.alight(run);
        g.ui.timer(null);
        const pay = Math.max(40, Math.round((60 + dist * 0.16 + Math.max(0, left) * 1.5 - bumps * 25) / 10) * 10);
        const mine = this.life.wheels.rides.some((q) => q.id === car.id),
          clean = mine && Math.max((car as Body).dust ?? 0, (car as Body).mud ?? 0) < CLEAN,
          more = mine ? Math.round((pay * (clean ? 0.35 : 0.25)) / 5) * 5 : 0;
        this.save.money += pay + more;
        this.save.fares++;
        this.store();
        g.audio.play('chime');
        g.ui.toast(
          [`${pay + more} afghani`, `${digits(pay + more)} افغانی`],
          [
            (bumps ? 'The ride was too rough for a tip.' : 'With a tip for a smooth ride.') +
              (more ? ` ${more} more for ${clean ? 'your own clean car' : 'your own car'}.` : ''),
            (bumps ? 'راه بسیار تکان داشت، بخششی نشد.' : 'با بخششی برای آرام راندن.') +
              (more ? ` ${digits(more)} افغانی زیادتر برای موتر ${clean ? 'پاک خودت' : 'خودت'}.` : ''),
          ],
        );
        void g.ui.say(
          'Passenger',
          bumps > 2 ? ['Next time I will walk. I want to get home alive.', 'دفعه دیگر پیاده می‌روم. می‌خواهم زنده خانه برسم.'] : say[1],
        );
        await run.wait(4);
      }
    } catch (e) {
      if (!(e instanceof Stop)) throw e;
    }
  }
  /** P works everywhere outside the mission that has its own pictures. */
  camera(shoot: (() => void) | null) {
    const g = this.g,
      c = g.player.camera;
    if (g.player.state === 'vehicle' && g.input.pressed('KeyP') && !g.ui.blocking) g.ui.toast(['Camera', 'کمره'], ['Get out first.', 'اول پایین شو.']);
    if (this.life.cur || !g.input.pressed('KeyP') || g.ui.blocking || g.player.vehicle || g.player.state === 'dead' || g.player.state === 'scripted') return;
    if (c.mode === 'photo') {
      c.photo(false);
      this.photo = false;
    } else if (c.mode === 'follow') {
      this.photo = !shoot;
      c.photo(
        true,
        shoot ??
          (() => {
            if (this.life.old.shoot()) return;
            g.audio.play('shutter');
            const q = this.life.guide?.aimed;
            g.ui.snap(`${q?.en ?? here.name[0]}, ${clock(g.sky.time)}`, q?.id);
          }),
      );
    }
  }
}
export const clock = (h: number) => `${Math.floor(h)}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
