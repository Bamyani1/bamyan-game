import { digits, type Pair } from '../../core/read';
import * as THREE from 'three';
import type { Spot } from '../kit';
import { bag, dome, foodMat, type Fill } from './bags';
import type { Life } from '../life';
import { Act, type Info } from '../life/act';
import { fuse, mats, mesh, planks, rod } from '../life/things';
import type { Ride } from './list';
import { modelOf } from './list';
import { count, FREIGHT, freight, put, take, type Post } from './market';
/** Moving bags one by one: W and S choose the sort, E and Q move one, and go on while they are held. */
export abstract class Bagging extends Act {
  protected sel = 0;
  private held = 0;
  protected ride: Ride | undefined;
  locks = false;
  protected get mk() {
    return this.L.market;
  }
  /** All his vehicles beside this place. */ private mine: Ride[] = [];
  begin() {
    this.held = 0;
    this.mine = this.L.wheels.driven ? [this.L.wheels.driven] : this.L.wheels.near(this.spot.x, this.spot.z);
    this.ride = this.mine[0];
    this.g.player.setControl(false);
  }
  end() {
    this.g.player.setControl(true);
  }
  /** True on the press and again and again while the key is held. */
  private again(k: string, dt: number) {
    const i = this.g.input;
    if (i.pressed(k)) {
      this.held = -0.4;
      return true;
    }
    if (!i.down(k)) return false;
    this.held += dt;
    if (this.held < 0.09) return false;
    this.held = 0;
    return true;
  }
  tick(dt: number) {
    const i = this.g.input,
      n = FREIGHT.length,
      d = i.pressed('KeyS') || i.pressed('ArrowDown') ? 1 : i.pressed('KeyW') || i.pressed('ArrowUp') ? -1 : 0;
    if (d) {
      this.sel = (this.sel + d + n) % n;
      this.g.audio.play('ui_click', { vol: 0.35 });
    }
    const f = FREIGHT[this.sel],
      s = i.pressed('KeyD') || i.pressed('ArrowRight') ? 1 : i.pressed('KeyA') || i.pressed('ArrowLeft') ? -1 : 0;
    if (s && this.mine.length > 1) {
      this.ride = this.mine[(this.mine.indexOf(this.ride!) + s + this.mine.length) % this.mine.length];
      this.g.audio.play('ui_click', { vol: 0.35 });
    }
    if (this.again('KeyE', dt)) this.into(f.id, i.pressed('KeyE'));
    else if (this.again('KeyQ', dt)) this.out(f.id, i.pressed('KeyQ'));
    this.panel();
  }
  /** Onto the vehicle, or off it. `first`: the key was just pressed, so a refusal may be said. */
  protected abstract into(id: string, first: boolean): void;
  protected abstract out(id: string, first: boolean): void;
  protected abstract panel(): void;
  protected changed(kind: 'load_up' | 'load_down') {
    this.L.wheels.stow(this.ride!);
    this.g.audio.play(kind, { vol: 0.6 });
  }
  /** The key for another vehicle, when more than one stands here. */ protected get other(): [string, Pair][] {
    return this.mine.length > 1 ? [['A D', ['Another vehicle', 'موتر دیگر']]] : [];
  }
  protected full(r: Ride) {
    return count(r.load) >= this.L.wheels.room(r);
  }
  protected loadText(r: Ride): Pair {
    const n = count(r.load),
      of = this.L.wheels.room(r),
      q = modelOf(r.look);
    return [`${q.name}: ${n} of ${of} bags`, `${q.dari}: ${digits(n)} از ${digits(of)} بوجی`];
  }
}
/** A trader who buys and sells by the bag. His prices follow the season, the place and the day. */
export class Trade extends Bagging {
  info: Info;
  r = 2.8;
  room: [number, number] = [3, 1.2];
  sight = 90;
  within = 130;
  private made = 0;
  private best: ReturnType<Life['market']['tip']> = null;
  constructor(
    L: Life,
    private post: Post,
  ) {
    super(L);
    this.info = {
      id: post.id,
      title: post.title,
      dari: post.dari,
      icon: 'sack',
      note: [
        `Potatoes, onions, flour, firewood and dried apricots by the bag, in ${post.place}. Buy where it is cheap, sell where it is expensive.`,
        `کچالو، پیاز، آرد، چوب سوخت و کشته زردآلو به بوجی، ${post.fa}. جای ارزان بخر، جای قیمت بفروش.`,
      ],
      hours: [7, 18.5],
    };
  }
  find(): Spot {
    return this.L.stand(this.post.id, ...this.post.at, true, 3);
  }
  label(): Pair {
    return ['Buy and sell by the bag', 'خرید و فروش به بوجی'];
  }
  private get friend() {
    return this.L.friends[this.post.who] ?? 0;
  }
  async build(root: THREE.Group) {
    const M = mats();
    this.person(this.post.id === 'trade_field' ? 'elder_man' : this.post.id === 'trade_east' ? 'man_c' : 'man_a', this.post.who, 0, 1.25);
    const deck = planks(2.6, 1.1);
    deck.position.set(-0.45, 0, 2.35);
    root.add(deck);
    const lay = (k: Fill, x: number, y: number, z: number, a: number, i: number) => {
      const o = bag(k, i);
      o.position.set(x, y, z);
      o.rotation.y = Math.PI + a;
      root.add(o);
    };
    for (let i = 0; i < 5; i++) {
      const t = i > 2;
      lay(i === 4 ? 'flour' : 'potato', -0.06 - (i % 3) * 0.5 - (t ? 0.25 : 0), 0.1 + (t ? 0.25 : 0), 2.3, 0.1 * Math.sin(i * 5), i);
    }
    (
      [
        ['potato', 0.62, 1.55, 0.3],
        ['potato', 1.06, 1.42, -0.4],
        ['onion', 0.98, 1.88, 0.8],
        ['flour', 0.5, 2.0, 0.1],
      ] as [Fill, number, number, number][]
    ).forEach(([k, x, z, a], i) => {
      const o = bag(k, i, true);
      o.position.set(x, 0, z);
      o.rotation.set(0.05 * Math.sin(i * 3), a, 0.06 * Math.cos(i * 2));
      root.add(o);
    });
    // split poplar: every stick another length and turn
    const wood = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.05, 0.62, 5).rotateX(Math.PI / 2), M.wood, 24),
      q = new THREE.Object3D(),
      tone = new THREE.Color();
    let n = 0;
    for (let l = 0; l < 6; l++)
      for (let k = 0; k < 6.5 - l && n < 24; k++) {
        const e = Math.sin(n * 12.9);
        q.position.set(-1.68 + k * 0.1 + l * 0.05, 0.15 + l * 0.078, 2.3 + 0.05 * e);
        q.rotation.set(0.05 * Math.cos(n * 5), 0.16 * Math.sin(n * 3), n * 1.7);
        q.scale.set(0.85 + 0.35 * Math.abs(e), 1, 0.8 + 0.3 * Math.abs(Math.cos(n * 7)));
        q.updateMatrix();
        wood.setMatrixAt(n, q.matrix);
        wood.setColorAt(n++, tone.setScalar(1.1 + 0.5 * e));
      }
    wood.count = n;
    wood.castShadow = wood.receiveShadow = true;
    root.add(wood);
    this.solid(-0.45, 0.35, 2.35, 1.35, 0.35, 0.5);
    this.solid(0.8, 0.45, 1.7, 0.45, 0.45, 0.45);
    // a wooden balance on three poles: potatoes in one dish, stones in the other
    const X = 1.95,
      Z = 1.95,
      top = new THREE.Vector3(X, 1.72, Z),
      up = new THREE.Vector3(0, 1, 0);
    const pole = (a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material) => {
      const o = mesh(rod(r, a.distanceTo(b), r < 0.01 ? 4 : 8), m, 0, 0, 0, root);
      o.position.copy(a).add(b).multiplyScalar(0.5);
      o.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
      return o;
    };
    for (const a of [0.5, 2.6, 4.7])
      pole(
        new THREE.Vector3(X + Math.sin(a) * 0.55, 0, Z + Math.cos(a) * 0.55),
        top.clone().add(new THREE.Vector3(-Math.sin(a) * 0.05, 0.08, -Math.cos(a) * 0.05)),
        0.026,
        M.wood,
      );
    pole(top, new THREE.Vector3(X, 1.42, Z), 0.006, M.cloth);
    const dish = new THREE.LatheGeometry(
        [
          [0, 0],
          [0.1, 0.012],
          [0.17, 0.05],
          [0.2, 0.1],
          [0.192, 0.1],
          [0.16, 0.055],
          [0.09, 0.02],
          [0, 0.01],
        ].map(([a, b]) => new THREE.Vector2(a, b)),
        28,
      ),
      L0 = new THREE.Vector3(X - 0.46, 1.45, Z + 0.1),
      R0 = new THREE.Vector3(X + 0.46, 1.38, Z - 0.1);
    pole(L0, R0, 0.022, M.wood);
    for (const [e, y] of [
      [L0, 0.56],
      [R0, 0.49],
    ] as [THREE.Vector3, number][]) {
      mesh(dish, M.iron, e.x, y, e.z, root);
      for (let i = 0; i < 3; i++) pole(e, new THREE.Vector3(e.x + Math.sin(i * 2.09) * 0.19, y + 0.095, e.z + Math.cos(i * 2.09) * 0.19), 0.004, M.cloth);
    }
    mesh(dome(12, 0.13, 0.06, 0.04, 'potato'), foodMat(), R0.x, 0.53, R0.z, root);
    for (let i = 0; i < 3; i++) {
      const o = mesh(new THREE.DodecahedronGeometry(0.07, 0), M.stone, L0.x + Math.sin(i * 2.1) * 0.065, 0.64, L0.z + Math.cos(i * 2.1) * 0.065, root);
      o.rotation.set(i, i * 2, 0);
      o.scale.set(1.1, 0.8, 0.95);
    }
    mesh(dome(46, 0.42, 0.16, 0.044, 'potato'), foodMat(), 1.55, 0.01, 1.05, root);
    /* 24 pieces, 8 materials: one draw for each of those */ root.updateMatrixWorld(true);
    for (const o of [...root.children])
      if (!(o as THREE.Mesh).isMesh && o.children.every((c) => (c as THREE.Mesh).isMesh)) {
        for (const c of [...o.children]) root.attach(c);
        o.removeFromParent();
      }
    fuse(root);
    await this.prop('crate_onions', -1.5, 0, 1.55, 0.2);
  }
  begin() {
    super.begin();
    this.made = 0;
    this.best = this.mk.tip(this.post);
    const b = this.best,
      r = this.ride;
    this.sel = Math.max(
      0,
      FREIGHT.findIndex((f) => (r?.load?.[f.id] ? true : false)),
    );
    if (b && !count(r?.load)) this.sel = FREIGHT.findIndex((f) => f.id === b.id);
    if (!this.g.player.vehicle)
      this.look(
        [
          [-3.1, 1.75, -0.9],
          [-2.6, 1.9, -1.5],
          [2.8, 1.9, -1.2],
          [0, 2.1, -1.6],
        ],
        [0.75, 0.72, 1.35],
        50,
      );
    this.g.ui.hush();
    void this.g.ui.say(
      this.post.who,
      !r
        ? ['How will you carry the bags? Come back with a vehicle of your own.', 'بوجی‌ها را چطور می‌بری؟ با موتر خودت بیا.']
        : b && this.L.log[this.post.id]
          ? [`They pay more for ${freight(b.id).name.toLowerCase()} in ${b.to.place}.`, `${freight(b.id).dari} را در ${b.to.fa} قیمت‌تر می‌خرند.`]
          : this.post.hello,
      undefined,
      4.5,
    );
  }
  protected into(id: string, first: boolean) {
    const r = this.ride;
    if (!r) return;
    if (this.full(r)) {
      if (first) this.g.ui.toast(['Full', 'پر است'], this.loadText(r));
      return;
    }
    const a = this.mk.ask(this.post, id, this.friend);
    if (!this.L.spend(a)) {
      if (first) {
        this.g.ui.hush();
        void this.g.ui.say(this.post.who, ['You do not have enough money. I do not sell on credit.', 'پیسه‌ات کم است. قرض نمی‌دهم.'], undefined, 2.8);
      }
      return;
    }
    put((r.load ??= {}), id, 1, a);
    this.mk.moved(this.post, id, 1);
    this.changed('load_up');
    this.L.store();
  }
  protected out(id: string, first: boolean) {
    const r = this.ride;
    if (!r?.load?.[id]) {
      if (first && r) this.g.ui.toast([freight(id).name, freight(id).dari], ['You have none with you.', 'هیچ همرایت نیست.']);
      return;
    }
    const b = this.mk.bid(this.post, id, this.friend),
      c = take(r.load, id, 1);
    this.mk.moved(this.post, id, -1);
    this.made += b - c;
    this.sold++;
    this.L.save.money += b;
    this.g.audio.play('ui_pay', { vol: 0.5 });
    this.changed('load_down');
    this.L.store();
  }
  private sold = 0;
  protected panel() {
    const m = this.g.missions.money,
      r = this.ride,
      f = FREIGHT[this.sel],
      a = this.mk.ask(this.post, f.id, this.friend),
      b = this.mk.bid(this.post, f.id, this.friend),
      have = r?.load?.[f.id];
    this.L.ui.panel({
      title: [this.info.title, this.info.dari],
      note: [
        `You have ${m} afghani. ${r ? this.loadText(r)[0] : 'No vehicle of yours here'}. Prices: he asks / he pays.`,
        `${digits(m)} افغانی داری. ${r ? this.loadText(r)[1] : 'موترت اینجا نیست'}. قیمت: می‌گیرد / می‌دهد.`,
      ],
      rows: FREIGHT.map((q) => {
        const n = r?.load?.[q.id]?.[0];
        return {
          t: q.name + (n ? ` × ${n}` : ''),
          fa: this.g.settings.dari ? q.dari : undefined,
          r: `${this.mk.ask(this.post, q.id, this.friend)} / ${this.mk.bid(this.post, q.id, this.friend)}`,
          off: !n && this.mk.ask(this.post, q.id, this.friend) > m,
        };
      }),
      sel: this.sel,
      main: !r
        ? undefined
        : [
            'E',
            this.full(r)
              ? ['No room for more', 'دیگر جای نیست']
              : a > m
                ? ['Not enough money', 'پیسه‌ات کم است']
                : [`Buy a bag for ${a}`, `یک بوجی به ${digits(a)} بخر`],
          ],
      keys: [
        ['W S', ['Choose', 'انتخاب کن']],
        ...this.other,
        ...(have
          ? ([
              [
                'Q',
                [
                  `Sell a bag for ${b}, you paid ${Math.round(have[1] / have[0])}`,
                  `یک بوجی به ${digits(b)} بفروش، ${digits(Math.round(have[1] / have[0]))} خریده بودی`,
                ],
              ],
            ] as [string, Pair][])
          : []),
        ['X', ['Leave', 'برو']],
      ],
    });
  }
  end() {
    super.end();
    if (!this.sold) return;
    const o = (this.L.save.own ??= {}),
      n = this.made;
    this.L.done(this.info.id);
    this.L.friend(this.post.who, 1);
    this.g.ui.toast(
      n >= 0 ? [`${n} afghani earned`, `${digits(n)} افغانی فایده`] : [`${-n} afghani lost`, `${digits(-n)} افغانی نقص`],
      n >= 0
        ? n > (o.trip ?? 0)
          ? ['Your best trade so far.', 'بهترین معامله‌ات تا حالا.']
          : ['You made a profit.', 'فایده کردی.']
        : ['Next time, sell where they pay more.', 'دفعه دیگر جایی بفروش که قیمت‌تر می‌خرند.'],
    );
    if (n > (o.trip ?? 0)) o.trip = n;
    this.sold = 0;
    this.L.store();
  }
}
