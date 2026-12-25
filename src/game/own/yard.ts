import { digits, type Pair } from '../../core/read';
import * as THREE from 'three';
import { Animal } from '../../actors/animals';
import type { Spot } from '../kit';
import { bag, dome, foodMat, mudSkin } from './bags';
import type { Life } from '../life';
import { Act, type Info } from '../life/act';
import { box, mesh, rod, std } from '../life/things';
import { HOME, homeDoor } from './home';
import { EGGS, EXTRAS, LIMIT, RENT, ROUND, type Own } from './list';
import { CELLAR, count, FREIGHT, put, take } from './market';
import { Bagging } from './trade';
/** Outside the front wall: `x` metres to the left of somebody who stands in the door and looks out, `z` from the wall. Looking back at the wall, or along it. */
const front = (L: Life, x: number, z: number, turn = Math.PI): Spot => {
  const d = homeDoor(L),
    s = Math.sin(d.yaw),
    c = Math.cos(d.yaw),
    X = d.x + x * c + z * s,
    Z = d.z - x * s + z * c;
  return { x: X, z: Z, y: L.g.world.floorAt(X, Z, d.y + 0.5), yaw: d.yaw + turn };
};
const has = (L: Life, k: 'cellar' | 'hens' | 'guest') => !!L.save.own?.home && !!L.save.own.yard?.includes(k);
/** Time that he plays brings eggs and guests; sleeping does not, or the bed would be the best job in the valley. True when something was added. */
export function earn(o: Own, dt: number) {
  const hens = o.yard!.includes('hens'),
    guest = o.yard!.includes('guest');
  if (!hens && !guest) return false;
  const d = (o.due ??= [0, 0, 0]);
  d[0] += dt;
  if (d[0] < ROUND) return false;
  d[0] = 0;
  if (hens) d[1] = Math.min(EGGS * LIMIT, d[1] + EGGS);
  if (guest) d[2] = Math.min(RENT * LIMIT, d[2] + RENT);
  return true;
}
/** Before his house: what he can add to it, and what it has brought in since he was here. */
export class HomeYard extends Act {
  info: Info = {
    id: 'yard',
    title: 'House and yard',
    dari: 'خانه و حویلی',
    icon: 'bed',
    note: [
      'A cellar for potatoes, hens, a room for travellers. Collect eggs and rent here.',
      'زیرزمینی برای کچالو، مرغ، اتاق برای مسافر. تخم و کرایه را اینجا بگیر.',
    ],
  };
  r = 2.2;
  room: [number, number] = [3, 1];
  sight = 110;
  private sel = 0;
  private hens: Animal[] = [];
  private who = 'The neighbour';
  get absent() {
    return !this.L.save.own?.home;
  }
  get news(): Pair {
    const d = this.L.save.own?.due;
    return d && (d[1] || d[2])
      ? [
          `Waiting for you: ${[d[1] ? `${d[1]} eggs` : '', d[2] ? `${d[2]} afghani` : ''].filter(Boolean).join(' and ')}. `,
          `منتظرت است: ${[d[1] ? `${digits(d[1])} تخم` : '', d[2] ? `${digits(d[2])} افغانی` : ''].filter(Boolean).join(' و ')}. `,
        ]
      : ['', ''];
  }
  find(): Spot {
    return front(this.L, -3.4, 3.4);
  }
  label(): Pair {
    return this.news[0] ? ['Collect eggs and rent', 'تخم و کرایه را بگیر'] : ['House and yard', 'خانه و حویلی'];
  }
  async build(_root: THREE.Group) {
    this.person('elder_man', this.who, -0.9, 1.35, Math.PI - 0.5);
    this.fill();
  }
  /** Hens and the guest's bed, as far as he has them. */
  private fill() {
    if (has(this.L, 'hens') && !this.hens.length) {
      const c = this.w(-2.5, 0, 0.2);
      for (let i = 0; i < 5; i++)
        this.hens.push(new Animal(this.g, 'chicken', c.x + Math.sin(i * 1.3) * 1.6, c.z + Math.cos(i * 1.3) * 1.6, { x: c.x, z: c.z, r: 3.2 }));
    }
    if (has(this.L, 'guest') && this.root && !this.root.getObjectByName('guest')) {
      const o = new THREE.Group();
      o.name = 'guest';
      this.root.add(o);
      const a = this.g.world.anchors.get(`${HOME}_store`);
      if (!a) return;
      /* along the wall of the store room, away from its door */ const S = this.spot,
        yaw = a.yaw - S.yaw,
        c = Math.cos(a.yaw),
        n = Math.sin(a.yaw),
        X = a.x + 1.1 * c - 0.15 * n - S.x,
        Z = a.z - 1.1 * n - 0.15 * c - S.z,
        cs = Math.cos(S.yaw),
        sn = Math.sin(S.yaw),
        x = X * cs - Z * sn,
        y = a.y - S.y,
        z = X * sn + Z * cs;
      void this.prop('charpai', x, y, z, yaw).then((q) => {
        if (q) o.add(q);
      });
      this.solid(x, y + 0.25, z, 0.5, 0.25, 0.95);
    }
  }
  private run(dt: number) {
    for (const h of this.hens) h.update(dt, this.hens);
  }
  idle(dt: number, d: number) {
    if (d < 110) this.run(dt);
  }
  begin() {
    this.sel = 0;
    this.look(
      [
        [-2.6, 1.9, -2.2],
        [2.6, 1.9, -2.2],
        [0, 2.1, -2.4],
      ],
      [-0.75, 0.85, 1.1],
      52,
    );
    const o = this.L.save.own!,
      d = o.due;
    this.g.ui.hush();
    if (!d || (!d[1] && !d[2]))
      return void this.g.ui.say(
        this.who,
        o.yard?.length
          ? ['Peace be upon you. Nothing new today.', 'سلام علیکم. امروز گپ نو نیست.']
          : ['Your yard is empty. Buy some hens, then you have eggs to sell.', 'حویلی‌ات خالی است. چند مرغ بخر، باز تخم می‌فروشی.'],
        undefined,
        3.2,
      );
    const keep = Math.min(d[1], Math.max(0, 6 - (this.L.bag.egg ?? 0))),
      sold = d[1] - keep,
      n = sold * 10 + d[2];
    if (keep) this.L.put('egg', keep);
    const eggs = d[1],
      rent = d[2];
    d[1] = d[2] = 0;
    if (n) this.L.pay(n);
    else this.L.store();
    this.L.done('yard');
    this.g.ui.toast(n ? [`${n} afghani`, `${digits(n)} افغانی`] : ['Fresh eggs', 'تخم تازه'], [
      [eggs ? `${eggs} eggs, ${keep} in your bag${sold ? `, ${sold} sold to the neighbours` : ''}.` : '', rent ? `${rent} from travellers.` : '']
        .filter(Boolean)
        .join(' '),
      [
        eggs ? `${digits(eggs)} تخم، ${digits(keep)} در خریطه‌ات${sold ? ` و ${digits(sold)} به همسایه‌ها فروخته شد` : ''}.` : '',
        rent ? `${digits(rent)} افغانی از مسافرها.` : '',
      ]
        .filter(Boolean)
        .join(' '),
    ]);
    void this.g.ui.say(this.who, ['This came in while you were away. I kept it for you.', 'تا که نبودی، این جمع شد. برت نگاه کردم.'], undefined, 3);
  }
  tick(dt: number) {
    this.run(dt);
    const g = this.g,
      i = g.input,
      n = EXTRAS.length,
      s = i.pressed('KeyS') || i.pressed('ArrowDown') ? 1 : i.pressed('KeyW') || i.pressed('ArrowUp') ? -1 : 0;
    if (s) {
      this.sel = (this.sel + s + n) % n;
      g.audio.play('ui_click', { vol: 0.35 });
    }
    const o = this.L.save.own!,
      e = EXTRAS[this.sel],
      mine = !!o.yard?.includes(e.id),
      m = g.missions.money;
    if (i.pressed('KeyE') && !mine) {
      if (this.L.spend(e.price)) {
        (o.yard ??= []).push(e.id);
        this.L.store();
        this.fill();
        this.L.done('yard');
        g.audio.play('chime');
        g.ui.toast([e.name, e.dari], e.note);
        g.ui.hush();
        void g.ui.say(this.who, ['Congratulations! Now it is a real home.', 'مبارک باشد! حالا خانه واقعی شد.'], undefined, 3);
      } else {
        g.ui.hush();
        void g.ui.say(this.who, ['You do not have enough money for that yet.', 'هنوز پیسه‌ات برای این کم است.'], undefined, 2.8);
      }
    }
    this.L.ui.panel({
      title: ['House and yard', 'خانه و حویلی'],
      note: [`You have ${m} afghani. ${e.note[0]}`, `${digits(m)} افغانی داری. ${e.note[1]}`],
      rows: EXTRAS.map((q) => ({
        t: q.name,
        fa: g.settings.dari ? q.dari : undefined,
        r: o.yard?.includes(q.id) ? 'Yours' : String(q.price),
        off: !o.yard?.includes(q.id) && q.price > m,
      })),
      sel: this.sel,
      main: mine ? undefined : ['E', e.price > m ? ['Not enough money', 'پیسه‌ات کم است'] : [`Buy for ${e.price} afghani`, `به ${digits(e.price)} افغانی بخر`]],
      keys: [
        ['W S', ['Choose', 'انتخاب کن']],
        ['X', ['Leave', 'برو']],
      ],
    });
  }
  hide() {
    for (const h of this.hens) h.remove();
    this.hens = [];
    super.hide();
  }
}
/** A cellar dug into the ground, as farmers here keep potatoes over the winter. Bags wait in it for a better price. */
export class Cellar extends Bagging {
  info: Info = {
    id: 'cellar',
    title: 'Your potato cellar',
    dari: 'زیرزمینی کچالو',
    icon: 'sack',
    note: ['Bags keep here until the price is better.', 'بوجی‌ها اینجا می‌ماند تا قیمت بهتر شود.'],
  };
  r = 2.4;
  room: [number, number] = [2.6, 1.6];
  sight = 130;
  private bags: THREE.Object3D[] = [];
  private heapOf: THREE.Mesh | null = null;
  get absent() {
    return !has(this.L, 'cellar');
  }
  get news(): Pair {
    const n = count(this.L.save.own?.store);
    return n ? [`${n} of ${CELLAR} bags in it. `, `${digits(n)} از ${digits(CELLAR)} بوجی در آن است. `] : ['', ''];
  }
  find(): Spot {
    const d = front(this.L, -3.4, 3.4);
    return this.L.ground('my_cellar', d.x, d.z, 6, 30) ?? front(this.L, 8.5, 7.5, Math.PI / 2 - 0.35);
  }
  label(): Pair {
    return ['Open the cellar', 'زیرزمینی را باز کن'];
  }
  private get store() {
    return (this.L.save.own!.store ??= {});
  }
  build(root: THREE.Group) {
    const S = { map: mudSkin(), bumpMap: mudSkin(), bumpScale: 2 },
      earth = std(0xffffff, 1, { vertexColors: true, ...S }),
      mud = std(0xa88b69, 1, S),
      wood = std(0x5e4936, 0.95),
      tint = new THREE.Color(),
      cols: number[] = [],
      g = new THREE.SphereGeometry(1, 72, 30, 0, Math.PI * 2, 0, Math.PI / 2),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        k = 1 + 0.03 * Math.sin(x * 9 + z * 7) + 0.02 * Math.sin(z * 17 - x * 5);
      tint.setHex(0xb49b7b).multiplyScalar(0.86 + 0.2 * Math.abs(Math.sin(x * 31 + z * 17) * Math.cos(z * 23 - y * 19)) + 0.08 * y);
      cols.push(tint.r, tint.g, tint.b);
      p.setXYZ(i, x * 1.75 * k, y * 1.25 * k - 0.06, Math.max(-0.42, z) * 2.3 * k + 2.15);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    mesh(g, earth, 0, 0, 0, root);
    const lump = (s: number) => {
      const g = new THREE.CapsuleGeometry(0.2, 0.95, 6, 14, 10),
        q = g.attributes.position;
      for (let i = 0; i < q.count; i++) {
        const x = q.getX(i),
          y = q.getY(i),
          z = q.getZ(i),
          n = 1 + 0.1 * Math.sin(y * 7 + s * 2 + x * 9) + 0.06 * Math.sin(z * 17 + y * 13),
          w = 1.12 - y * 0.25;
        q.setXYZ(i, x * n * w, y, z * n * w * 1.15);
      }
      g.computeVertexNormals();
      return g;
    };
    // the way in: the hill is cut open there, mud on both sides, poplar poles, and a dim room with potatoes on straw
    {
      const I = g.index!,
        keep: number[] = [],
        out = (k: number) => Math.abs(p.getX(k)) < 0.56 && p.getY(k) < 1.1 && p.getZ(k) < 1.6;
      for (let i = 0; i < I.count; i += 3)
        if (!out(I.getX(i)) && !out(I.getX(i + 1)) && !out(I.getX(i + 2))) keep.push(I.getX(i), I.getX(i + 1), I.getX(i + 2));
      g.setIndex(keep);
    }
    const room = new THREE.BoxGeometry(1.06, 1.12, 1.7, 1, 1, 6),
      rp = room.attributes.position,
      rc: number[] = [];
    for (let i = 0; i < rp.count; i++) {
      const deep = (rp.getZ(i) + 0.85) / 1.7;
      /* lower and narrower inside, so that it stays under the hill */ rp.setX(i, rp.getX(i) * (1 - 0.15 * deep));
      if (rp.getY(i) > 0) rp.setY(i, 0.56 - 0.16 * Math.min(1, deep * 6) - 0.08 * deep);
      const k = 0.1 + 0.9 * Math.pow((0.85 - rp.getZ(i)) / 1.7, 2);
      tint.setHex(0x8a7053).multiplyScalar(k);
      rc.push(tint.r, tint.g, tint.b);
    }
    room.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3));
    const hall = mesh(room, std(0xffffff, 1, { vertexColors: true, side: THREE.BackSide }), 0, 0.54, 1.92, root);
    hall.castShadow = false;
    {
      const G = room.index!,
        keep: number[] = [];
      for (let i = 0; i < G.count; i += 3) {
        const a = G.getX(i),
          b = G.getX(i + 1),
          c = G.getX(i + 2);
        if (rp.getZ(a) < -0.84 && rp.getZ(b) < -0.84 && rp.getZ(c) < -0.84) continue;
        keep.push(a, b, c);
      }
      room.setIndex(keep);
    }
    this.heapOf = mesh(dome(60, 0.42, 0.3, 0.05, 'potato'), foodMat(), 0, 0.02, 1.95, root);
    mesh(new THREE.CircleGeometry(0.5, 20).rotateX(-Math.PI / 2), std(0x9c8147, 1), 0, 0.012, 1.75, root);
    for (const s of [-1, 1]) {
      mesh(lump(s), mud, s * 0.84, 0.55, 1.24, root).rotation.z = s * -0.05;
      mesh(box(0.12, 1.1, 0.14), wood, s * 0.53, 0.54, 1.02, root);
    }
    mesh(
      lump(1)
        .rotateZ(Math.PI / 2)
        .scale(1.05, 0.8, 0.95),
      mud,
      0,
      1.12,
      1.4,
      root,
    );
    mesh(rod(0.07, 1.6).rotateZ(Math.PI / 2), wood, 0, 1.13, 1.0, root);
    mesh(rod(0.06, 1.5).rotateZ(Math.PI / 2), wood, 0.03, 1.15, 1.13, root);
    const door = new THREE.Group();
    for (let i = 0; i < 5; i++) mesh(box(0.18, 0.98, 0.03), wood, 0.1 + i * 0.187, 0.5, 0, door);
    for (const y of [0.25, 0.75]) mesh(box(0.92, 0.08, 0.03), wood, 0.47, y, -0.03, door);
    door.position.set(0.6, 0, 0.93);
    door.rotation.y = 0.5;
    root.add(door);
    this.solid(0, 0.6, 2.1, 1.45, 0.6, 0.95);
    this.bags = [];
    this.show2();
  }
  /** A few sacks at the door tell how full it is. */
  private show2() {
    if (!this.root) return;
    if (this.heapOf) this.heapOf.visible = !!this.L.save.own?.store?.potato;
    const n = Math.min(4, Math.ceil(count(this.L.save.own?.store) / 10));
    while (this.bags.length > n) this.bags.pop()!.removeFromParent();
    while (this.bags.length < n) {
      const i = this.bags.length,
        o = bag('potato', i, i < 2);
      o.position.set(i < 2 ? -1.15 - i * 0.42 : -1.25, i === 3 ? 0.25 : 0, i < 2 ? 0.85 : 0.3);
      o.rotation.y = i < 2 ? i * 0.7 : 1.4 + i * 0.1;
      this.root.add(o);
      this.g.engine.adopt(o);
      this.bags.push(o);
    }
  }
  begin() {
    super.begin();
    this.sel = Math.max(
      0,
      FREIGHT.findIndex((f) => this.ride?.load?.[f.id] || this.store[f.id]),
    );
    if (!this.g.player.vehicle)
      this.look(
        [
          [-2.4, 1.8, -1.8],
          [2.4, 1.8, -1.8],
          [0, 2, -2],
        ],
        [0.5, 0.6, 1.2],
        52,
      );
  }
  /** E carries a bag down, Q brings one up to the vehicle. */
  protected into(id: string, first: boolean) {
    const r = this.ride;
    if (!r?.load?.[id]) {
      if (first)
        this.g.ui.toast(
          ['Cellar', 'زیرزمینی'],
          r
            ? ['No such bags on your vehicle.', 'این رقم بوجی در موترت نیست.']
            : ['Park your vehicle beside the cellar first.', 'اول موترت را پهلوی زیرزمینی پارک کن.'],
        );
      return;
    }
    if (count(this.store) >= CELLAR) {
      if (first) this.g.ui.toast(['Cellar', 'زیرزمینی'], ['The cellar is full.', 'زیرزمینی پر است.']);
      return;
    }
    put(this.store, id, 1, take(r.load, id, 1));
    this.changed('load_down');
    this.show2();
    this.L.store();
  }
  protected out(id: string, first: boolean) {
    const r = this.ride;
    if (!r || !this.store[id]) {
      if (first)
        this.g.ui.toast(
          ['Cellar', 'زیرزمینی'],
          r
            ? ['None of these down here.', 'این رقم اینجا پایین نیست.']
            : ['Park your vehicle beside the cellar first.', 'اول موترت را پهلوی زیرزمینی پارک کن.'],
        );
      return;
    }
    if (this.full(r)) {
      if (first) this.g.ui.toast(['Full', 'پر است'], this.loadText(r));
      return;
    }
    put((r.load ??= {}), id, 1, take(this.store, id, 1));
    this.changed('load_up');
    this.show2();
    this.L.store();
  }
  protected panel() {
    const r = this.ride,
      f = FREIGHT[this.sel],
      up = r?.load?.[f.id]?.[0] ?? 0,
      down = this.store[f.id]?.[0] ?? 0;
    this.L.ui.panel({
      title: ['Potato cellar', 'زیرزمینی کچالو'],
      note: [
        `${count(this.store)} of ${CELLAR} bags. ${r ? this.loadText(r)[0] : 'No vehicle of yours here'}. Bags: in the cellar / on the vehicle.`,
        `${digits(count(this.store))} از ${digits(CELLAR)} بوجی. ${r ? this.loadText(r)[1] : 'موترت اینجا نیست'}. بوجی: در زیرزمینی / در موتر.`,
      ],
      rows: FREIGHT.map((q) => ({
        t: q.name,
        fa: this.g.settings.dari ? q.dari : undefined,
        r: `${this.store[q.id]?.[0] ?? 0} / ${r?.load?.[q.id]?.[0] ?? 0}`,
        off: !this.store[q.id] && !r?.load?.[q.id],
      })),
      sel: this.sel,
      main: up ? ['E', ['Carry a bag down', 'یک بوجی را پایین ببر']] : undefined,
      keys: [
        ['W S', ['Choose', 'انتخاب کن']],
        ...this.other,
        ...(down && r
          ? ([
              [
                'Q',
                [
                  `Bring a bag up, you paid ${Math.round(this.store[f.id][1] / down)}`,
                  `یک بوجی را بالا بیار، ${digits(Math.round(this.store[f.id][1] / down))} خریده بودی`,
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
    this.L.done('cellar');
  }
  hide() {
    this.bags = [];
    this.heapOf = null;
    super.hide();
  }
}
