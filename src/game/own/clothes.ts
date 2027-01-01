import { digits, type Pair } from '../../core/read';
import * as THREE from 'three';
import { FIRST, fits, type Slot, type Wear } from '../../actors/outfits';
import { heroFile } from '../../actors/jan';
import type { Spot } from '../kit';
import { Act, type Info } from '../life/act';
import { COLOUR, CLOTHES, clothOffer, clothPrice, hasCloth, HER_WARMTH, warmth, type Cloth, type Own } from './list';
interface Shop {
  x: number;
  z: number;
  ax: number;
  az: number;
  w: number;
  fy: number;
  trade: string;
  lite?: boolean;
}
/** Trying on clothes: W and S choose, Q goes to the next part of the body, A and D turn. The body shows what is chosen, and goes back to its own clothes at the end. */
export abstract class Dress extends Act {
  private lamp = new THREE.Vector3();
  private part = 0;
  private sel = 0;
  private wait = 0;
  private turn = 0;
  /** how he stands when it begins */ protected front = 0;
  protected get own(): Own {
    return (this.L.save.own ??= {});
  }
  protected get worn(): Wear {
    return { ...FIRST, ...this.own.wear };
  }
  /** Clothes that fit him, under the name they have for him. */
  protected fit = (slot: Slot, c: Cloth) => fits(this.g.q, slot, c, this.her);
  private get her() {
    return this.L.hero.who === 'roya';
  }
  /** For the other friends nothing is cut. */ private get his() {
    return this.her || this.L.hero.who === 'jan';
  }
  can() {
    return this.his && super.can();
  }
  why(): Pair | null {
    return this.his ? super.why() : ['Nothing here in your size yet'];
  }
  /** Parts of the body for which there is a choice. */
  private get parts() {
    return CLOTHES.filter((p) => p.list.filter((c) => this.fit(p.slot, c)).length > 1);
  }
  private get now() {
    return this.parts[this.part % this.parts.length];
  }
  /** What lies here. */ protected list(): Cloth[] {
    const { slot, list } = this.now;
    return list.flatMap((c) => {
      const name = this.fit(slot, c);
      return name ? [name === c.name ? c : { ...c, name, dari: undefined }] : [];
    });
  }
  /** Where the camera stands and looks, stage space. */ protected abstract eye: [number, number, number][];
  /** how much brighter the picture is made */ protected light = 1;
  protected aim: [number, number, number] = [0.35, 0.93, 0];
  /** The chosen thing over the clothes he has on. */
  private get trial(): Wear {
    return { ...this.worn, [this.slot]: this.list()[this.sel].id };
  }
  begin() {
    this.part = 0;
    this.turn = this.front;
    this.at = { x: 0, z: 0, yaw: this.turn };
    this.look(this.eye, this.aim, 56);
    this.g.engine.lift = this.light;
    this.g.world.glow = this.w(this.eye[0][0] * 0.5 + 0.75, 2.15, this.eye[0][2] * 0.75, this.lamp);
    this.first();
  }
  /** Today's price. */ protected price(c: Cloth) {
    return c.price;
  }
  protected offer(_c: Cloth) {
    return false;
  }
  protected get slot() {
    return this.now.slot;
  }
  /** Starts a list at the thing he is wearing. */
  private first() {
    this.sel = Math.max(
      0,
      this.list().findIndex((c) => c.id === this.worn[this.slot]),
    );
    this.wait = 0.01;
    this.panel();
  }
  tick(dt: number) {
    const i = this.g.input,
      n = this.list().length,
      step = (d: number) => {
        this.sel = (this.sel + d + n) % n;
        this.wait = 0.16;
        this.g.audio.play('ui_click', { vol: 0.35 });
      };
    if (i.pressed('KeyS') || i.pressed('ArrowDown')) step(1);
    else if (i.pressed('KeyW') || i.pressed('ArrowUp')) step(-1);
    else if (i.pressed('KeyQ') && this.parts.length > 1) {
      this.part = (this.part + 1) % this.parts.length;
      this.g.audio.play('ui_click', { vol: 0.5 });
      this.first();
    } else if (i.pressed('KeyE')) this.take();
    this.turn += ((i.down('KeyD') || i.down('ArrowRight') ? 1 : 0) - (i.down('KeyA') || i.down('ArrowLeft') ? 1 : 0)) * dt * 2.6;
    this.at!.yaw = this.turn;
    if (this.wait > 0 && (this.wait -= dt) <= 0) void this.L.hero.wear(this.trial);
    this.panel();
  }
  private take() {
    const { slot } = this,
      c = this.list()[this.sel],
      o = this.own;
    if (this.worn[slot] === c.id) return;
    const mine = hasCloth(o, slot, c);
    if (!mine && !this.L.spend(this.price(c))) return this.poor();
    if (!mine) {
      (o.closet ??= []).push(`${slot}:${c.id}`);
      this.g.audio.play('ui_pay');
      this.sold(c);
    } else this.g.audio.play('pickup');
    o.wear = this.trial;
    this.wait = 0;
    void this.L.hero.wear(o.wear);
    this.L.store();
  }
  protected poor() {}
  protected sold(_c: Cloth) {}
  private panel() {
    const { slot, title, dari } = this.now,
      m = this.g.missions.money,
      on = this.worn[slot],
      l = this.list(),
      c = l[this.sel],
      mine = hasCloth(this.own, slot, c),
      next = this.parts[(this.part + 1) % this.parts.length],
      warm = Math.round((this.her ? HER_WARMTH : warmth(this.trial, heroFile(this.g.q) === 'jan')) * 100);
    this.L.ui.panel({
      title: this.her ? ['Trousers'] : [title, dari],
      note: [
        `You have ${m} afghani.${this.g.sky.look.cold > 0.3 ? ` Warmth with this on: ${warm} of 100` : ''}`,
        `${digits(m)} افغانی داری.${this.g.sky.look.cold > 0.3 ? ` گرمی این کالا: ${digits(warm)} از ۱۰۰` : ''}`,
      ],
      rows: l.map((q) => {
        const y = hasCloth(this.own, slot, q);
        return {
          t: q.name,
          fa: this.g.settings.dari && !this.her ? (q.dari ?? COLOUR[q.name]) : undefined,
          r: q.id === on ? 'On' : y ? 'Yours' : (this.offer(q) ? 'Today ' : '') + this.price(q),
          off: !y && this.price(q) > m,
        };
      }),
      sel: this.sel,
      main:
        c.id === on
          ? undefined
          : [
              'E',
              mine
                ? ['Put it on', 'بپوشش']
                : this.price(c) > m
                  ? ['Not enough money', 'پیسه‌ات کم است']
                  : [`Buy for ${this.price(c)} afghani`, `به ${digits(this.price(c))} افغانی بخر`],
            ],
      keys: [
        ['W S', ['Choose', 'انتخاب کن']],
        ...(this.parts.length > 1 ? [['Q', [`Next: ${next.title.toLowerCase()}`, `بعدی: ${next.dari}`]] as [string, Pair]] : []),
        ['A D', ['Turn round', 'دور بخور']],
        ['X', ['Leave', 'برو']],
      ],
    });
  }
  end() {
    this.g.engine.lift = 1;
    this.g.world.glow = null;
    this.at = null;
    this.wait = 0;
    void this.L.hero.wear(this.worn);
  }
}
/** The clothes shop in the bazaar: a real one from the map, with its goods on the walls. */
export class ClothesShop extends Dress {
  info: Info = {
    id: 'clothes',
    title: 'Clothes shop',
    dari: 'لباس‌فروشی',
    icon: 'cloth',
    note: ['Try on shirts, coats, hats and scarves. You keep what you buy.', 'پیراهن، بالاپوش، کلاه و دستمال را بپوش و ببین. هر چی بخری، از خودت می‌شود.'],
    hours: [8, 18.5],
  };
  r = 2.6;
  room: [number, number] = [1.6, 1];
  protected eye: [number, number, number][] = [
    [-0.5, 1.45, 2.15],
    [0.1, 1.4, 2.1],
  ];
  protected light = 1.75;
  protected who = 'The tailor';
  private get today() {
    return this.L.market.day;
  }
  protected price(c: Cloth) {
    return clothPrice(this.slot, c, this.offer(c), this.today, this.g.sky.look.cold, this.L.friends[this.who] ?? 0);
  }
  protected offer(c: Cloth) {
    return clothOffer(this.today, this.fit) === `${this.slot}:${c.id}`;
  }
  get news(): Pair {
    const [s, id] = clothOffer(this.today, this.fit).split(':'),
      c = CLOTHES.find((q) => q.slot === s)?.list.find((q) => q.id === id),
      name = c && this.fit(s as Slot, c);
    return c && !hasCloth(this.own, s as Slot, c) ? [`Cheaper today: ${name!.toLowerCase()}. `, `امروز ارزان‌تر: ${c.dari ?? COLOUR[c.name]}. `] : ['', ''];
  }
  /** In the middle of the shop, facing the street. The frame of a shop starts at a corner of its front, with z towards the street. */
  find(): Spot {
    const X = 163,
      Z = -216;
    const s = [...((this.g.world as unknown as { shops?: Shop[] }).shops ?? [])]
      .filter((q) => q.trade === 'cloth' && !q.lite)
      .sort((a, b) => Math.hypot(a.x - X, a.z - Z) - Math.hypot(b.x - X, b.z - Z))[0];
    if (!s) return this.L.stand('clothes_shop', X, Z);
    const u = s.w / 2,
      w = -2.75;
    return { x: s.x + s.ax * u - s.az * w, z: s.z + s.az * u + s.ax * w, y: s.fy, yaw: Math.atan2(-s.az, s.ax) };
  }
  label(): Pair {
    return ['Try on clothes', 'کالا بپوش و ببین'];
  }
  build(_root: THREE.Group) {
    this.person('man_b', this.who, -0.95, -0.35, 1.1);
  }
  begin() {
    super.begin();
    void this.g.ui.say(this.who, ['Welcome. Try on whatever you like.', 'خوش آمدی. هر کدام که خوشت آمد، بپوش.'], undefined, 3);
  }
  protected poor() {
    this.g.ui.hush();
    void this.g.ui.say(
      this.who,
      ["You don't have enough money for that. Never mind, come again.", 'پیسه‌ات برای این کم است. خیر است، باز بیا.'],
      undefined,
      2.8,
    );
  }
  protected sold(c: Cloth) {
    this.L.done(this.info.id);
    this.L.friend(this.who, 1);
    this.g.ui.hush();
    void this.g.ui.say(this.who, ['Congratulations! It suits you very well.', 'مبارک باشد! بسیار برت می‌زیبد.'], undefined, 3);
    this.g.ui.toast(['Yours now', 'حالا از تو است'], [c.name + '.', (c.dari ?? COLOUR[c.name] ?? c.name) + '.']);
  }
}
