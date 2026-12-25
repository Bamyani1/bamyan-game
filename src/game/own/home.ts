import type * as THREE from 'three';
import type { Spot } from '../kit';
import { spot } from '../kit';
import { Act, type Info } from '../life/act';
import type { Life } from '../life';
import { Bed } from '../life/quiet';
import { Dress } from './clothes';
import { CLOTHES, hasCloth, HOUSE, PART } from './list';
import { digits, type Pair } from '../../core/read';
/** The mud house he can buy: one of the walk-in houses west of the town, beside the road. Its anchors come from world/town/yards/rooms.ts. */
export const HOME = 'walk0_-329_-299',
  FALL: [number, number] = [-327.4, -295.1];
export const homeDoor = (L: Life): Spot => {
  const a = L.g.world.anchors.get(HOME);
  return a ?? { ...spot(L.g, HOME), x: FALL[0], z: FALL[1], y: L.g.world.heightAt(...FALL) };
};
/** A place in the living room: x to the left of somebody who comes in, z towards the door side, from its middle. */
const room = (L: Life, x: number, z: number, turn = 0): Spot => {
  const a = spot(L.g, `${HOME}_living`),
    s = Math.sin(a.yaw),
    c = Math.cos(a.yaw);
  return { x: a.x + x * c + z * s, y: a.y, z: a.z - x * s + z * c, yaw: a.yaw + turn };
};
const owned = (L: Life) => !!L.save.own?.home;
/** The owner before the door, as long as the house is for sale. */
export class Deed extends Act {
  info: Info = {
    id: 'house',
    title: 'House for sale',
    dari: 'خانه فروشی',
    icon: 'bed',
    note: [
      `A mud house with three rooms for ${HOUSE} afghani, in parts if you like: rent from travellers, eggs, a cellar for potatoes, and vehicles repaired overnight.`,
      `یک خانه گلی سه اتاقه به ${digits(HOUSE)} افغانی، اگر خواستی کم‌کم: کرایه از مسافرها، تخم، زیرزمینی برای کچالو، و موترهایی که شب جور می‌شوند.`,
    ],
    hours: [7, 20],
  };
  r = 3;
  room: [number, number] = [2.5, 0];
  private who = 'The owner';
  private sold = false;
  get absent() {
    return owned(this.L) && !this.on;
  }
  find(): Spot {
    const d = homeDoor(this.L),
      x = d.x + Math.sin(d.yaw) * 3.2,
      z = d.z + Math.cos(d.yaw) * 3.2;
    return { x, z, y: this.g.world.floorAt(x, z, d.y + 0.5), yaw: d.yaw + Math.PI };
  }
  label(): Pair {
    return ['Ask about the house', 'از خانه پرسان کن'];
  }
  build(_root: THREE.Group) {
    this.person('elder_man', this.who, -1.5, 1.5, Math.PI - 0.7);
  }
  begin() {
    this.sold = false;
    this.look(
      [
        [2.6, 2.1, -6.2],
        [-2.6, 2.1, -6.2],
        [0, 2.3, -5],
        [0, 2, -3],
      ],
      [0.8, 1.35, 2.5],
      50,
    );
    void this.g.ui.say(
      this.who,
      ['My sons live in Kabul now, so I am selling this house. It is a good house.', 'بچه‌هایم حالا در کابل استند، خانه را می‌فروشم. خانه خوب است.'],
      undefined,
      4.5,
    );
  }
  tick() {
    const g = this.g,
      m = g.missions.money,
      own = (this.L.save.own ??= {}),
      left = HOUSE - (own.paid ?? 0),
      part = Math.min(PART, left);
    if (!this.sold && left > PART && g.input.pressed('KeyQ')) {
      if (this.L.spend(part)) {
        own.paid = (own.paid ?? 0) + part;
        this.L.store();
        g.audio.play('ui_pay');
        g.ui.hush();
        void g.ui.say(
          this.who,
          own.paid === part
            ? ['Good, I will write it down. You can pay the rest later.', 'خوب، نوشته می‌کنم. باقی‌اش را پسان بده.']
            : [`Good. Now ${HOUSE - own.paid} afghani are left to pay.`, `خوب. حالا ${digits(HOUSE - own.paid)} افغانی مانده.`],
          undefined,
          3,
        );
      } else {
        g.ui.hush();
        void g.ui.say(this.who, [`Bring me ${part} afghani, then I will write it down.`, `${digits(part)} افغانی بیار، باز نوشته می‌کنم.`], undefined, 3);
      }
    } else if (!this.sold && g.input.pressed('KeyE')) {
      if (this.L.spend(left)) {
        own.home = true;
        delete own.paid;
        this.sold = true;
        this.L.done('house');
        this.L.store();
        g.audio.play('chime');
        g.ui.hush();
        void g.ui.say(
          this.who,
          ['Congratulations! Here is the key. May you live here happily.', 'مبارک باشد! این هم کلیدش. خداوند خانه را برت نیک کند.'],
          undefined,
          4.5,
        );
        g.ui.banner('Your own house|خانه خودت', ['Sleep, change your clothes, park outside.', 'خو شو، کالایت را بدل کن، بیرون پارک کن.'], 'pass');
        this.L.finish();
        return;
      }
      g.ui.hush();
      void g.ui.say(this.who, ['That is not enough. Never mind, I can wait. Come again.', 'این کم است. خیر است، صبر می‌کنم. باز بیا.'], undefined, 3);
    }
    this.L.ui.panel({
      title: ['House for sale', 'خانه فروشی'],
      note: [`You have ${m} afghani`, `${digits(m)} افغانی داری`],
      rows: [
        { t: 'Earns money: travellers and hens', fa: this.g.settings.dari ? 'پیسه می‌آورد: مسافر و مرغ' : undefined, r: '' },
        { t: 'A cellar: buy cheap, sell in winter', fa: this.g.settings.dari ? 'زیرزمینی: ارزان بخر، زمستان بفروش' : undefined, r: '' },
        { t: 'Parked vehicles are repaired overnight', fa: this.g.settings.dari ? 'موترهای پارک‌شده شب جور می‌شوند' : undefined, r: '' },
        { t: 'Your bed and all your clothes', fa: this.g.settings.dari ? 'بستر و تمام کالایت' : undefined, r: '' },
        { t: 'You start here after Continue', fa: this.g.settings.dari ? 'بعد از «ادامه» از اینجا شروع می‌کنی' : undefined, r: '' },
        ...(own.paid ? [{ t: 'Already paid', r: String(own.paid) }] : []),
      ],
      main: [
        'E',
        m < left
          ? [`${left} afghani: not enough money`, `${digits(left)} افغانی: پیسه‌ات کم است`]
          : own.paid
            ? [`Pay the last ${left} afghani`, `${digits(left)} افغانی آخر را بده`]
            : [`Buy for ${left} afghani`, `به ${digits(left)} افغانی بخر`],
      ],
      keys: [...(left > PART ? ([['Q', [`Pay a part: ${part}`, `یک بخش بده: ${digits(part)}`]]] as [string, Pair][]) : []), ['X', ['Leave', 'برو']]],
    });
  }
}
/** His bed. Vehicles that stand at the house are looked after while he sleeps. */
export class HomeBed extends Bed {
  constructor(L: Life) {
    super(
      L,
      {
        id: 'myhouse',
        title: 'Your house',
        dari: 'خانه خودت',
        icon: 'bed',
        note: ['Sleep as long as you like. Vehicles parked outside are repaired overnight.', 'هر قدر که دلت خواست خو شو. موترهای بیرون شبانه جور می‌شوند.'],
      },
      HOME,
      FALL,
      0,
    );
  }
  /** On the carpet beside the cloth. */ find() {
    return room(this.L, -1.65, 0.3);
  }
  get absent() {
    return !owned(this.L);
  }
  end() {
    const night = this.passed > 3;
    super.end();
    if (!night) return;
    const W = this.L.wheels,
      d = homeDoor(this.L);
    let n = 0;
    for (const r of W.rides)
      if (r.hp < 1 && Math.hypot(r.x - d.x, r.z - d.z) < 45) {
        W.mend(r);
        n++;
      }
    if (n)
      this.g.ui.toast(
        ['Good neighbours', 'همسایه‌های خوب'],
        n > 1 ? ['Somebody has repaired your vehicles.', 'کسی موترهایت را ترمیم کرده.'] : ['Somebody has repaired your vehicle.', 'کسی موترت را ترمیم کرده.'],
      );
  }
}
/** Before the chest in the living room: only what he owns. */
export class Wardrobe extends Dress {
  info: Info = { id: 'wardrobe', title: 'Your clothes', dari: 'لباس‌هایت', icon: 'cloth', note: ['Everything you have bought.', 'هر چی خریده‌ای.'] };
  small = true;
  r = 1.6;
  room: [number, number] = [0.5, 0];
  protected eye: [number, number, number][] = [
    [-0.45, 1.45, 2.1],
    [0.45, 1.45, 2.1],
    [0, 1.45, 1.7],
  ];
  get absent() {
    return !owned(this.L);
  }
  protected list() {
    const c = super.list(),
      slot = CLOTHES.find((q) => q.list === c)!.slot;
    return c.filter((q) => hasCloth(this.own, slot, q));
  }
  find(): Spot {
    return room(this.L, 1.6, -1.1, -0.7);
  }
  label(): Pair {
    return ['Change your clothes', 'کالایت را بدل کن'];
  }
  build(_root: THREE.Group) {}
}
