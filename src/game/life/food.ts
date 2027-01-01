import * as THREE from 'three';
import type { NpcModel } from '../../core/types';
import type { Person } from '../../actors/person';
import type { Rig } from '../../actors/rig';
import type { Panel } from '../../ui/panel';
import { spot, type Spot } from '../kit';
import { Act, shop, type Info, type Shop } from './act';
import type { Life } from './index';
import { GOODS } from './goods';
import { Hands, V, ease, palmAt } from './hands';
import { Puffs, apricotGeo, appleGeo, bolaniGeo, bolaniMat, bolaniPile, box, fruitMat, heap, item, lathe, mats, mesh, money, rod } from './things';
import { digits, type Pair } from '../../core/read';
import { called } from '../sangar/words';
interface Ware {
  id: string;
  ask: number;
  low: number;
  top: number;
  tries: number;
  left: number;
}
const R5 = (n: number) => Math.max(5, Math.round(n / 5) * 5),
  _v = new THREE.Vector3(),
  _a = new THREE.Vector3(),
  UP = V(0, 1, 0);
const NO: Pair[] = [
  ["That's hard, {brother}. But all right, a little less.", 'سخت است، برادر. مگر خیر است، کمی کم می‌کنم.'],
  ['For you, a little less.', 'از خاطر تو، یک کمی ارزانتر.'],
  ["Good, good. I'll take a little off.", 'خوب، خوب. کمی کم می‌کنم.'],
];
/** A trader behind a table: choose with W and S, ask for less with Q, buy with E. The goods and the money change hands. */
export abstract class Stall extends Act {
  food = true;
  protected hangs: readonly [number, number, number, number] | null = [0.1, 2.1, 0.74, -1];
  constructor(
    L: Life,
    protected other?: Shop,
  ) {
    super(L);
  }
  abstract who: string;
  abstract model: NpcModel;
  abstract wares: string[];
  protected list: Ware[] = [];
  sel = 0;
  protected seller: Person | null = null;
  protected sh = new Hands();
  private deal: { t: number; id: string; o: THREE.Object3D; cash: THREE.Object3D; got: boolean; paid: boolean; price: number } | null = null;
  /** Where each ware lies on the table, stage space. */ abstract place(id: string): THREE.Vector3;
  private price() {
    const f = this.L.friends[this.who] ?? 0;
    this.list = this.wares.map((id) => {
      const p = GOODS[id].price;
      const top = R5(p * (1.55 - 0.05 * f));
      return { id, top, ask: top, low: R5(p * (f > 3 ? 0.85 : 1)), tries: 0, left: 2 + Math.floor(Math.random() * 2) + (f > 1 ? 1 : 0) };
    });
  }
  protected at_(anchor: string, x: number, z: number) {
    const o = this.other;
    return o ? this.L.stand(o.id, ...o.at, true, o.road) : this.L.stand(anchor, x, z);
  }
  label(): Pair {
    return [this.info.title, this.info.dari];
  }
  async build(root: THREE.Group) {
    const s = (this.seller = this.person(this.model, this.who, 0, 1.42));
    s.act = (r, dt) => {
      this.serve(r, dt);
      this.sh.apply(r, dt);
    };
    s.brain = () => {
      s.ts = 0;
    };
    this.price();
    await this.goods(root);
  }
  abstract goods(root: THREE.Group): void | Promise<void>;
  protected table(root: THREE.Group, w = 2.1, cloth = mats().red) {
    const M = mats();
    mesh(box(w, 0.045, 0.66), M.wood, 0, 0.76, 0.74, root);
    for (const x of [-1, 1]) for (const z of [0.47, 1.01]) mesh(box(0.06, 1.15, 0.06), M.wood, x * (w / 2 - 0.08), 0.18, z, root);
    const c = mesh(box(w - 0.1, 0.012, 0.6), cloth, 0, 0.788, 0.74, root);
    c.castShadow = false;
    const drape = new THREE.PlaneGeometry(w - 0.1, 0.34, 40, 3);
    const p = drape.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 17) * 0.018 * (0.17 - p.getY(i)) * 5);
    drape.computeVertexNormals();
    const d = mesh(drape, cloth, 0, 0.62, 0.4, root);
    d.rotation.y = Math.PI;
    this.solid(0, 0.4, 0.74, w / 2, 0.42, 0.33);
  }
  begin() {
    this.price();
    this.sel = 0;
    this.seen = -1;
    const f = this.L.friends[this.who] ?? 0;
    void this.g.ui.say(
      this.who,
      f < 0
        ? ['You again? No discount for you.', 'باز تو آمدی؟ برای تو ارزان نمی‌کنم.']
        : f > 1
          ? ['My friend! Come, come.', 'رفیقم! بیا، بیا.']
          : ["Come, it's cheap.", 'بیا که ارزان است.'],
      undefined,
      2.4,
    );
    this.panel();
  }
  /** The chosen ware is always in sight: the camera looks past him on the side where it lies. */
  private seen = -1;
  private aim() {
    if (this.seen === this.sel) return;
    const first = this.seen < 0;
    this.seen = this.sel;
    const p = this.place(this.list[this.sel].id),
      s = p.x > 0.25 ? 1 : -1;
    this.L.view(this.w(1.15 * s, 1.78, -1.15), this.w(p.x * 0.7 + 0.04 * s, 0.98, 0.9), 48, first ? 1 : 0.6);
  }
  private panel() {
    this.aim();
    const w = this.list[this.sel],
      m = this.g.missions.money,
      p: Panel = {
        title: [this.info.title, this.info.dari],
        note: [`You have ${m} afghani`, `${digits(m)} افغانی داری`],
        rows: this.list.map((q) => ({ t: GOODS[q.id].name, fa: this.g.settings.dari ? GOODS[q.id].dari : undefined, r: String(q.ask), off: q.ask > m })),
        sel: this.sel,
        keys: [
          ['W S', ['Choose', 'انتخاب کن']],
          ['Q', ['Ask for a lower price', 'بگو ارزان‌تر بدهد']],
          ['X', ['Leave', 'برو']],
        ],
      };
    if (!this.deal) p.main = ['E', w.ask > m ? ['Not enough money', 'پیسه‌ات کم است'] : [`Buy for ${w.ask} afghani`, `به ${digits(w.ask)} افغانی بخر`]];
    this.L.ui.panel(p);
  }
  tick(dt: number) {
    const i = this.g.input,
      P = this.g.player,
      w = this.list[this.sel];
    if (this.deal) this.trade(dt);
    else {
      if (i.pressed('KeyS') || i.pressed('ArrowDown')) this.sel = (this.sel + 1) % this.list.length;
      if (i.pressed('KeyW') || i.pressed('ArrowUp')) this.sel = (this.sel + this.list.length - 1) % this.list.length;
      if (i.pressed('KeyQ')) this.haggle(w);
      else if (i.pressed('KeyE') && !P.vehicle) {
        if (this.L.spend(w.ask)) {
          const o = item(w.id),
            cash = money();
          this.g.scene.add(o, cash);
          this.g.engine.adopt(o);
          this.g.engine.adopt(cash);
          o.visible = cash.visible = false;
          this.deal = { t: 0, id: w.id, o, cash, got: false, paid: false, price: w.ask };
        } else void this.g.ui.say(this.who, ["You don't have enough money. Never mind, come again.", 'پیسه‌ات کم است. خیر است، باز بیا.'], undefined, 2.4);
      }
    }
    this.panel();
  }
  private haggle(w: Ware) {
    const say = (a: string, b: string) => {
      this.g.ui.hush();
      void this.g.ui.say(this.who, [a, b], undefined, 2.6);
    };
    w.tries++;
    void this.seller?.rig?.play('talk_b', { upper: true, loop: false, to: 1.8, fade: 0.25 });
    if (w.ask <= w.low) {
      if (w.tries > w.left + 2) {
        w.ask = w.top;
        w.left = 0;
        w.low = w.top;
        this.L.friend(this.who, -1);
        say('Enough! Now you pay the full price.', 'بس است! حالا قیمت پوره می‌دهی.');
      } else say("That's my last price.", 'قیمت آخر همین است.');
      return;
    }
    if (w.tries > w.left) {
      w.low = w.ask;
      say("That's my last price.", 'قیمت آخر همین است.');
      return;
    }
    w.ask = Math.max(w.low, R5(w.ask - Math.max(5, (w.ask - w.low) * 0.55)));
    const [e, f = ''] = NO[(w.tries - 1) % NO.length];
    say(e, f);
  }
  /** Seconds: 0.75 the trader has it, 1.45 it changes hands, 2.1 it is in the bag. */
  private trade(dt: number) {
    const d = this.deal!;
    d.t += dt;
    d.o.visible = d.t > 0.7;
    d.cash.visible = d.t > 0.35 && d.t < 2.1;
    if (!d.got && d.t > 1.45) {
      d.got = true;
      this.g.audio.play('ui_pay');
    }
    if (d.t > 2.15) {
      d.o.removeFromParent();
      d.cash.removeFromParent();
      this.deal = null;
      this.L.put(d.id);
      this.L.done(this.info.id);
      this.L.friend(this.who, d.price > GOODS[d.id].price ? 1 : 0);
      this.g.audio.play('pickup');
      this.g.ui.toast(
        [`In your bag: ${GOODS[d.id].name.toLowerCase()}`, `در خریطه‌ات: ${GOODS[d.id].dari}`],
        ['Press B to eat or drink.', 'برای خوردن و نوشیدن {B} را بزن.'],
      );
    }
  }
  /** The trader's hands: work when nobody buys, hand over when somebody does. */
  protected serve(r: Rig, dt: number) {
    const d = this.deal,
      h = this.sh;
    if (!d) {
      this.work(r, dt);
      return;
    }
    const at = this.place(d.id),
      t = d.t;
    const mid = V(-0.05, 1.05, 0.74);
    h.bend(t < 1.6 ? 0.42 : 0.1);
    if (t < 1.5) {
      const p = this.w(at.x, at.y + 0.05, at.z + 0.05);
      if (t > 0.75) p.lerp(this.w(mid.x, mid.y, mid.z), ease((t - 0.75) / 0.6));
      h.world(1, p, t < 0.7 ? { f: V(0, -0.5, 0.8), n: V(0, -0.8, -0.5), grip: 0.5 } : { f: V(0.2, 0, 1), n: V(0, 1, 0), grip: 0.3 });
    }
    if (t > 0.6 && t < 2.1) h.world(0, this.w(0.24, 1.02, t > 1.5 ? 1.05 : 0.76), { f: V(-0.2, 0, 1), n: V(0, 1, 0), grip: t > 1.45 ? 0.7 : 0.15 });
    if (this.seller?.rig === r && d.t > 0.7 && d.t <= 1.45) {
      d.o.position.copy(palmAt(r, 1, _v));
      d.o.position.y += 0.03;
      d.o.rotation.set(0, this.spot.yaw + 0.4, 0);
    }
    if (d.t > 1.45) d.cash.position.copy(palmAt(r, 0, _v)).add(UP.clone().multiplyScalar(0.02));
  }
  protected work(_r: Rig, _dt: number) {}
  pose(_r: Rig, h: Hands) {
    const d = this.deal;
    h.look = d ? -0.3 : -0.18;
    if (!d) return;
    const t = d.t;
    h.bend(t > 0.3 && t < 1.6 ? 0.5 : 0.1);
    if (t > 0.3 && t < 1.6) h.world(0, this.w(0.24, 1.07, 0.42 + 0.24 * ease((t - 0.3) / 0.8)), { f: V(-0.15, 0, 1), n: V(0, -1, 0), grip: 0.6 });
    if (t > 0.75) {
      const back = ease((t - 1.5) / 0.55);
      h.world(1, this.w(-0.05, 1.02, 0.66).lerp(this.w(-0.2, 0.92, 0.18), back), { f: V(0.2, 0, 1), n: V(0, 1, 0), grip: t > 1.4 ? 0.45 : 0.1 });
    }
  }
  posed(r: Rig) {
    const d = this.deal;
    if (!d) return;
    if (d.t <= 1.45) {
      d.cash.position.copy(palmAt(r, 0, _v));
      d.cash.rotation.y = this.spot.yaw + 1.5;
    } else {
      d.o.position.copy(palmAt(r, 1, _v));
      d.o.position.y += 0.03;
    }
  }
  end() {
    const d = this.deal;
    if (d) {
      d.o.removeFromParent();
      d.cash.removeFromParent();
      this.L.put(d.id);
      this.deal = null;
    }
  }
  hide() {
    this.deal = null;
    this.seller = null;
    super.hide();
  }
}

const tray = (r: number) =>
  lathe(
    [
      [0, 0],
      [r * 0.86, 0],
      [r, 0.035],
      [r + 0.006, 0.037],
      [r * 0.87, 0.006],
      [0, 0.006],
    ],
    36,
  );
export class FruitCart extends Stall {
  info: Info = shop(
    {
      id: 'fruit',
      title: 'Fruit and water',
      dari: 'میوه و آب',
      icon: 'fruit',
      note: ['Apricots, apples and water. Prices come down if you ask.', 'زردآلو، سیب و آب. اگر بگویی، ارزان‌تر می‌دهند.'],
      hours: [7, 19.5],
    },
    this.other,
  );
  who = this.other?.who ?? 'The grocer';
  model: NpcModel = this.other?.model ?? 'man_b';
  wares = ['apricot', 'apple', 'water'];
  find() {
    return this.at_('grocer_counter', 340, -240);
  }
  place(id: string) {
    return id === 'apricot' ? V(0.62, 0.9, 0.7) : id === 'apple' ? V(-0.02, 0.9, 0.72) : V(-0.66, 0.92, 0.7);
  }
  async goods(root: THREE.Group) {
    this.table(root, 2.1, mats().red);
    const M = mats();
    for (const [x, geo, m, size, tint] of [
      [0.62, apricotGeo(), fruitMat(0xffffff), 0.023, [0xe88f2c, 0xf4b658]],
      [-0.02, appleGeo(), fruitMat(0xffffff), 0.036, [0x9c1f1a, 0xc65a3a]],
    ] as const) {
      mesh(tray(0.27), M.steel, x, 0.795, 0.72, root);
      const h = heap(geo, m, 0.235, size, 3, tint as unknown as [number, number]);
      h.position.set(x, 0.8, 0.72);
      root.add(h);
    }
    for (let i = 0; i < 6; i++) {
      const b = item('water');
      b.position.set(-0.52 - (i % 3) * 0.12, 0.885, 0.6 + Math.floor(i / 3) * 0.16);
      root.add(b);
    }
    this.solid(0, 0.3, 0.74, 1.05, 0.3, 0.3);
    await Promise.all([
      this.prop('crate_tomatoes', 1.4, 0, 0.62, 0.1),
      this.prop('crate_onions', 1.42, 0, 1.08, -0.15),
      this.prop('sack_potatoes_open', -1.38, 0, 0.72, 0.4),
    ]);
  }
  private wt = Math.random() * 5;
  protected work(_r: Rig, dt: number) {
    if (this.L.cur === this) {
      const p = this.place(this.list[this.sel].id);
      this.sh.bend(0.3);
      this.sh.world(p.x < -0.3 ? 0 : 1, this.w(p.x, p.y + 0.14, p.z + 0.12), { f: V(0, -0.3, -1), n: V(0, -1, 0), grip: 0.15 });
      return;
    }
    /* his hand shows the chosen ware */ this.wt += dt;
    const c = this.wt % 7,
      h = this.sh;
    if (c < 3.4) {
      const k = Math.sin((c / 3.4) * Math.PI);
      h.bend(0.25 * k);
      if (k > 0.25) h.world(1, this.w(-0.02 + Math.sin(c * 2.2) * 0.1, 0.98, 0.76), { f: V(0, -0.3, 1), n: V(0, -1, 0), grip: 0.3, w: 0.95 });
    }
  }
}
export class BolaniStall extends Stall {
  info: Info = shop(
    {
      id: 'bolani',
      title: 'Hot bolani',
      dari: 'بولانی گرم',
      icon: 'bolani',
      note: ['Fried flatbread with potato or leek, straight from the pan.', 'بولانی کچالو یا گندنه، گرم از تابه.'],
      hours: [9, 19],
    },
    this.other,
  );
  who = this.other?.who ?? 'The bolani cook';
  model: NpcModel = this.other?.model ?? 'man_c';
  wares = ['bolani', 'leek'];
  private smoke: Puffs | null = null;
  private pan: THREE.Mesh[] = [];
  private turner: THREE.Object3D | null = null;
  private wt = 0;
  find() {
    return this.at_('bolani_stall', 300, -238);
  }
  place(id: string) {
    return id === 'bolani' ? V(-0.5, 0.86, 0.72) : V(-0.82, 0.84, 0.76);
  }
  async goods(root: THREE.Group) {
    const M = mats();
    this.hum('sizzle', 0.6, this.w(0.42, 0.95, 0.74), 1, 2.5);
    this.table(root, 2.2, M.cloth);
    mesh(box(0.62, 0.13, 0.52), M.iron, 0.42, 0.855, 0.74, root);
    mesh(
      lathe(
        [
          [0, 0.03],
          [0.2, 0.024],
          [0.3, 0.004],
          [0.31, 0.012],
          [0.3, 0.02],
          [0.2, 0.036],
          [0, 0.042],
        ],
        40,
      ),
      M.dark,
      0.42,
      0.925,
      0.74,
      root,
    );
    this.pan = [
      [0.32, 0.66, 0.4],
      [0.53, 0.82, 2.6],
    ].map(([x, z, a], i) => {
      const m = mesh(bolaniGeo(), bolaniMat(i ? 0xcdbb7c : 0xe2b878), x, 0.965, z, root);
      m.rotation.y = a;
      return m;
    });
    const p1 = bolaniPile(8, 0xe2b878),
      p2 = bolaniPile(5, 0xcdbb7c, 20);
    p1.position.set(-0.5, 0.797, 0.72);
    p2.position.set(-0.86, 0.797, 0.78);
    p2.rotation.y = 0.5;
    root.add(p1, p2);
    const t = (this.turner = new THREE.Group());
    mesh(box(0.09, 0.004, 0.11), M.steel, 0, 0, 0.05, t);
    const hd = mesh(rod(0.009, 0.3), M.wood, 0, 0.06, -0.14, t);
    hd.rotation.x = Math.PI / 2 - 0.42;
    root.add(t);
    this.smoke = new Puffs(5, 0xf2ece0, 0.3, 0.7, 2.4, 0.3);
    this.smoke.o.position.set(0.42, 0.98, 0.74);
    root.add(this.smoke.o);
    await Promise.all([this.prop('gas_bottle', 1.3, 0, 0.95), this.prop('cooking_pot', 0.95, 0.785, 0.78, 0, 0.75)]);
  }
  idle(dt: number, d: number) {
    if (d < 45) this.smoke?.update(dt, true, 0.3);
  }
  tick(dt: number) {
    super.tick(dt);
    this.smoke?.update(dt, true, 0.3);
  }
  protected work(r: Rig, dt: number) {
    this.wt += dt;
    const c = this.wt % 5.2,
      i = Math.floor(this.wt / 5.2) % 2,
      m = this.pan[i],
      t = this.turner;
    if (!m || !t || !this.root) return;
    const h = this.sh,
      x = m.position.x,
      z = m.position.z;
    const s = c < 1 ? ease(c) : c < 2.4 ? 1 : 1 - ease((c - 2.4) / 0.8);
    const flip = c > 1.3 && c < 2 ? (c - 1.3) / 0.7 : 0;
    m.position.y = 0.965 + Math.sin(flip * Math.PI) * 0.13;
    m.rotation.z = flip * Math.PI * 2;
    h.bend(0.3); // turner blade under the bread, handle in the palm
    const tip = V(0.1 + (x - 0.1) * s, 1.02 - 0.05 * s + Math.sin(flip * Math.PI) * 0.1, 0.98 + (z + 0.06 - 0.98) * s);
    t.position.copy(tip);
    t.rotation.set(0, Math.PI, 0);
    h.world(1, this.w(tip.x, tip.y + 0.12, tip.z + 0.27), { f: V(0.2, -0.35, 0.9), n: V(0.75, -0.6, 0), grip: 0.95 });
    void r;
  }
}

/** A glass of green tea on the carpet: E to sip, stay as long as you like. */
export class Tea extends Act {
  private get away() {
    return (this.L.g.missions.index ?? 0) === 1;
  }
  /** Kaka Qurban is in his field: another man pours. */ protected get host() {
    return this.away ? 'The tea house man' : called('Kaka Qurban');
  }
  info: Info = ((t: Tea): Info => ({
    id: 'tea',
    get title() {
      return t.away ? 'Tea at the tea house' : called('Tea with Kaka Qurban');
    },
    dari: 'چای سبز',
    icon: 'tea',
    note: ['Sit down for a glass of green tea. Gives energy and health.', 'برای یک گیلاس چای سبز بشین. زور و صحت می‌دهد.'],
    hours: [5, 23],
  }))(this);
  /** where the glass stands, in front of his knees: the stage itself, or a group of its own */ protected mat: THREE.Object3D | null = null;
  private cup: THREE.Object3D | null = null;
  private sip = -1;
  private n = 0;
  private paid = false;
  /** afghani for a glass; 0: he pours it himself and nobody talks */ protected price = 20;
  /** time until the full glass is put down */ private set = 0;
  r = 2.6;
  find(): Spot {
    return spot(this.g, 'tea_seat_player');
  }
  label(): Pair {
    return ['Drink tea, 20 afghani', 'چای بنوش، ۲۰ افغانی'];
  }
  async build(root: THREE.Group) {
    this.lay(root);
    const s = spot(this.g, 'tea_seat_uncle');
    this.people.push(
      this.g.npcs.spawn({
        model: this.away ? 'man_b' : 'elder_man',
        name: this.host,
        x: s.x,
        z: s.z,
        y: s.y,
        yaw: s.yaw,
        story: true,
        anim: 'sit_ground',
      }) as unknown as Person,
    );
    /* after him: he does not wait for the pot */ await this.prop('teapot', 0.09, 0.036, 0.66, 0.6, 0.72);
  }
  /** The tray and his glass. */
  protected lay(on: THREE.Object3D) {
    this.mat = on;
    mesh(tray(0.2), mats().steel, 0, 0.028, 0.62, on); /* on the cloth, which lies 24 mm above the seat */
    this.cup = item('tea');
    this.cup.position.set(-0.08, 0.08, 0.6);
    on.add(this.cup);
  }
  /** What he says with the glass, a third of them each time. */
  protected get words(): Pair[] {
    return this.away
      ? [
          ["Drink it while it's hot. Kaka Qurban is in his field today.", 'گرمش را بخور. کاکا قربان امروز سر زمین خود است.'],
          ['Sit as long as you like.', 'هر قدر دلت شد بشین.'],
          ["Here's your tea.", 'بگیر، این هم چایت.'],
        ]
      : [
          ['Drink your tea, my {son}. You have time.', 'چایت را بخور، بچیم. وقت داری.'],
          ['You look tired. Sit down and drink some tea.', 'مانده معلوم می‌شوی. بشین، چای بخور.'],
          ['Family price: twenty afghani. Everybody else pays ten!', 'نرخ قوم و خویش: بیست افغانی. دیگرها ده می‌دهند!'],
        ];
  }
  begin() {
    this.n = 0;
    this.sip = -1;
    this.paid = false;
    void this.g.player.play('sit_ground', { loop: true });
    this.frame();
    this.order();
  }
  /** Both men in the picture, seen across the cloth. */
  protected frame() {
    const s = spot(this.g, 'tea_seat_uncle'),
      dx = s.x - this.spot.x,
      dz = s.z - this.spot.z,
      l = Math.hypot(dx, dz) || 1,
      c = Math.cos(this.spot.yaw),
      n = Math.sin(this.spot.yaw),
      X = dx * c - dz * n,
      Z = dx * n + dz * c,
      k = X > 0 ? 1 : -1,
      px = (-Z / l) * k,
      pz = (X / l) * k;
    const at = (f: number, y: number, o = 0): [number, number, number] => [X * (0.45 + o) + px * f, y, Z * (0.45 + o) + pz * f];
    this.look([at(2.7, 1.25), at(2.5, 1.4, -0.4), at(2.5, 1.4, 0.4), at(2, 1.7), at(-2.6, 1.3)], at(0, 0.55), 50);
  }
  private order() {
    if (this.price && !this.L.spend(this.price)) {
      void this.g.ui.say(this.host, ["No money? Then today you're my guest.", 'پیسه نداری؟ خیر، امروز مهمان استی.']);
    }
    this.g.audio.play('pour', { vol: 0.9 });
    this.set = 2.4;
    this.paid = true;
    this.n = 0;
    if (this.cup) this.cup.visible = true;
    if (this.price) void this.g.ui.say(this.host, this.words[(this.L.log[this.info.id]?.n ?? 0) % 3]);
  }
  tick(dt: number) {
    if (this.set > 0 && (this.set -= dt) <= 0) this.g.audio.play('glass_down', { vol: 0.8 });
    const i = this.g.input,
      empty = this.n >= 4;
    this.g.player.heal(dt * 6);
    this.L.rest(dt * 0.5);
    if (this.sip >= 0) {
      const o = this.sip;
      this.sip += dt / 2.6;
      if (o < 0.5 && this.sip >= 0.5) {
        this.n++;
        this.L.rest(5);
        this.g.audio.play('sip', { vol: 0.9 });
        if (this.n === 4) {
          this.L.done(this.info.id);
          if (this.price) this.L.friend(this.host, 1);
          this.g.vehicles.clearHeat();
          this.g.player.heal(999);
        }
      }
      if (this.sip >= 1) this.sip = -1;
    } else if (i.pressed('KeyE')) {
      if (empty) this.order();
      else this.sip = 0;
    }
    this.L.ui.panel({
      title: ['Green tea', 'چای سبز'],
      note: [`Energy ${Math.round(this.L.energy)} of 100`, `زور ${digits(Math.round(this.L.energy))} از ۱۰۰`],
      main: ['E', empty ? (this.price ? ['Another glass, 20 afghani', 'یک گیلاس دیگر، ۲۰ افغانی'] : ['Another glass']) : ['Sip', 'یک قرت بنوش']],
      keys: [['X', ['Get up', 'بخیز']]],
    });
  }
  pose(r: Rig, h: Hands) {
    const s = this.sip;
    h.look = s > 0.3 && s < 0.75 ? 0.05 : -0.15;
    if (s < 0) return;
    const head = r.local('Head', _a),
      mouth = V(head.x - 0.04, head.y - 0.02, head.z + 0.14),
      rest = V(-0.08, 0.093, 0.6),
      k = s < 0.45 ? ease((s - 0.16) / 0.28) : 1 - ease((s - 0.66) / 0.2);
    h.bend(0.55 * (1 - k));
    h.body(1, rest.lerp(mouth, k), { f: V(0.6, -0.1, 0.75 - 0.4 * k), n: V(0.65, 0, -0.5), grip: 0.55, quick: 22 });
  }
  posed(r: Rig) {
    const c = this.cup,
      s = this.sip;
    if (!c || !this.mat) return;
    if (s > 0.15 && s < 0.88) {
      this.mat.worldToLocal(palmAt(r, 1, _v));
      c.position.copy(_v);
      c.rotation.x = -0.8 * (s < 0.45 ? ease((s - 0.3) / 0.2) : 1 - ease((s - 0.6) / 0.1));
    } else {
      c.position.set(-0.08, 0.08, 0.6);
      c.rotation.x = 0;
    }
  }
}
