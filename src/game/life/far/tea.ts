import * as THREE from 'three';
import type { NpcModel } from '../../../core/types';
import type { Rig } from '../../../actors/rig';
import type { Spot } from '../../kit';
import { Act, type Info } from '../act';
import { Hands, V, ease, palmAt } from '../hands';
import { box, lathe, mats, mesh, std } from '../things';
import { digits, readTime, type Pair } from '../../../core/read';
/** What a guest wants in the glass. */
interface Order {
  green: boolean;
  sugar: number;
  cardamom: boolean;
}
interface Guest {
  m: NpcModel;
  n: string;
  fa: string;
  yes: Pair;
  no: Pair;
}
const GUESTS: Guest[] = [
  {
    m: 'man_b',
    n: 'The truck driver',
    fa: 'دریور لاری',
    yes: ['Yes, just as I like it. For this tea I drive over two passes.', 'بلی، همین‌طور خوش دارم. از خاطر این چای از دو کوتل تیر می‌شوم.'],
    no: ['This is not what I ordered.', 'مه این را نخواسته بودم.'],
  },
  {
    m: 'elder_man',
    n: 'The old traveller',
    fa: 'مسافر پیر',
    yes: ['Exactly right. You listened well.', 'درست همین. خوب گوش کرده بودی.'],
    no: ['No, my son. You did not listen.', 'نی، بچیم. گوش نکرده بودی.'],
  },
  {
    m: 'woman_c',
    n: 'The grandmother',
    fa: 'مادرکلان',
    yes: ['Very good tea. You must teach my daughter-in-law.', 'بسیار چای خوب است. عروسم را هم یاد بده.'],
    no: ['No, I said something else.', 'نی، مه چیز دیگر گفته بودم.'],
  },
];
/** The order in Dari. */ const wish = (o: Order) =>
  `چای ${o.green ? 'سبز' : 'سیاه'}، ${['بی‌بوره', 'یک قاشق بوره', 'دو قاشق بوره', 'سه قاشق بوره'][o.sugar]}${o.cardamom ? '، با هیل' : ''}`;
const ROUNDS = 3,
  RIGHT = 15,
  WRONG = 5,
  X = [1.5, 0, -1.5];
const say = (o: Order, k: number): Pair => {
  const t = o.green ? 'Green tea' : 'Black tea',
    s = ['no sugar', 'one spoon of sugar', 'two spoons of sugar', 'three spoons of sugar'][o.sugar],
    c = o.cardamom ? ', with cardamom' : '';
  return [
    [
      `${t}, ${s}${c}.`,
      `For me ${t.toLowerCase()}, please, with ${s}${c.replace(', with', ' and')}.`,
      `One ${t.toLowerCase()}, please. ${s[0].toUpperCase()}${s.slice(1)}${c}.`,
    ][k % 3],
    [`${wish(o)}.`, `برای مه ${wish(o)}، لطفاً.`, `یک ${wish(o)}، لطفاً.`][k % 3],
  ];
};
/** The tea stop on the road below Shahr-e Zuhak: hear what three guests want, then pour every glass as it was ordered. */
export class RoadTea extends Act {
  info: Info = {
    id: 'roadtea',
    title: 'Serve tea at the Red City',
    dari: 'چای دادن در شهر ضحاک',
    icon: 'tea',
    note: [
      'The tea man on the road below Shahr-e Zuhak needs a break. Remember what every guest wants and pour it. 15 afghani for a glass as it was ordered.',
      'چای‌والا در سرک زیر شهر ضحاک دم می‌گیرد. یادت باشد هر مهمان چی می‌خواهد و برایش بریز. برای هر گیلاس درست ۱۵ افغانی.',
    ],
    hours: [6, 19],
  };
  r = 2.4;
  room: [number, number] = [3.2, 1.6];
  sight = 130;
  mode: 'hear' | 'make' | 'pour' | 'serve' = 'hear';
  round = 0;
  orders: Order[] = [];
  /** whose turn, in the order they are served */ turn: number[] = [];
  i = 0;
  mix: { tea: 'green' | 'black' | null; sugar: number; cardamom: boolean } = { tea: null, sugar: 0, cardamom: false };
  good = 0;
  private earned = 0;
  private t = 0;
  private dip = -1;
  private pots: (THREE.Object3D | null)[] = [null, null];
  private glass: THREE.Group | null = null;
  private liquid: THREE.Mesh | null = null;
  private left: THREE.Object3D[] = [];
  find(): Spot {
    return this.L.stand('road_tea', 14360, -388);
  }
  label(): Pair {
    return ['Serve tea, 15 afghani a glass', 'چای ببر، هر گیلاس ۱۵ افغانی'];
  }
  protected spent: Pair = ['The guests have drunk enough, come back tomorrow', 'مهمان‌ها چای بس نوشیدند، صبا باز بیا'];
  async build(root: THREE.Group) {
    const M = mats();
    mesh(box(1.9, 0.045, 0.62), M.wood, 0, 0.8, 0.78, root);
    for (const x of [-0.88, 0.88]) for (const z of [0.53, 1.03]) mesh(box(0.06, 0.8, 0.06), M.wood, x, 0.4, z, root);
    mesh(box(1.84, 0.5, 0.012), std(0x7d2f2a, 1), 0, 0.55, 1.095, root);
    this.solid(0, 0.42, 0.8, 0.95, 0.42, 0.32);
    const bowl = lathe(
      [
        [0, 0.004],
        [0.05, 0.004],
        [0.075, 0.05],
        [0.07, 0.05],
        [0.047, 0.01],
        [0, 0.01],
      ],
      24,
    );
    mesh(bowl, M.steel, 0.16, 0.823, 0.98, root);
    mesh(new THREE.SphereGeometry(0.062, 20, 8, 0, 6.3, 0, 1.2).scale(1, 0.55, 1), std(0xf2efe6, 0.7), 0.16, 0.835, 0.98, root);
    mesh(bowl, M.wood, -0.16, 0.823, 0.98, root);
    mesh(new THREE.SphereGeometry(0.06, 14, 6, 0, 6.3, 0, 1.2).scale(1, 0.4, 1), std(0x7f9150, 0.95), -0.16, 0.835, 0.98, root);
    this.glass = new THREE.Group();
    const g = lathe(
      [
        [0, 0],
        [0.026, 0],
        [0.029, 0.02],
        [0.027, 0.045],
        [0.034, 0.092],
        [0.032, 0.092],
        [0.025, 0.045],
        [0.026, 0.008],
        [0, 0.008],
      ],
      22,
    );
    mesh(g, std(0xe8f2f2, 0.05, { transparent: true, opacity: 0.32, side: THREE.DoubleSide }), 0, 0, 0, this.glass).castShadow = false;
    this.liquid = mesh(
      lathe(
        [
          [0, 0],
          [0.0245, 0],
          [0.0235, 0.036],
          [0.029, 0.072],
          [0, 0.072],
        ],
        18,
      ),
      std(0xc7b04a, 0.1, { transparent: true, opacity: 0.85 }),
      0,
      0.009,
      0,
      this.glass,
    );
    this.glass.scale.setScalar(1.25);
    root.add(this.glass);
    this.fresh();
    let top = 0;
    for (let x = -2.4; x < 2.5; x += 0.8)
      for (let z = 2.1; z < 4.1; z += 0.48) {
        const q = this.w(x, 0, z);
        top = Math.max(top, this.g.world.heightAt(q.x, q.z) - this.spot.y);
      }
    this.deck = Math.max(0.36, top + 0.16);
    for (let k = 0; k < 3; k++) {
      const G = GUESTS[k];
      const n = this.person(G.m, G.n, X[k], 3, Math.PI - X[k] * 0.16, 'sit_ground', k < 2 ? 101 + k : 0);
      n.floor = n.position.y = this.spot.y + this.deck;
      void this.prop('carpet_flat', X[k], this.deck - 0.008, 3.02, 0, 0.98);
    }
    this.seat(root);
    const o = this.person('man_c', 'The tea man', -2.75, 1.35, 2.3);
    o.brain = () => {
      o.ts = 0;
    };
    await this.prop('samovar', -0.76, 0.823, 0.86, 0, 0.92);
    this.pots = [await this.prop('teapot', 0.4, 0.823, 0.72, 0.5, 0.95), await this.prop('teapot', -0.42, 0.823, 0.72, -0.5, 0.95)];
    const dark = std(0x23211f, 0.35);
    this.pots[1]?.traverse((q) => {
      if ((q as THREE.Mesh).isMesh) (q as THREE.Mesh).material = dark;
    });
    this.rest();
  }
  /** The raised seat with its carpets, and a cloth on four poles against the sun. */
  private seat(root: THREE.Group) {
    const M = mats(),
      DECK = this.deck,
      up = DECK - 0.36;
    mesh(box(4.7, 0.05, 1.95), M.wood, 0, DECK - 0.025, 3.05, root);
    mesh(box(4.7, 0.13, 0.05), M.wood, 0, DECK - 0.11, 2.1, root);
    for (const x of [-2.25, -0.75, 0.75, 2.25]) for (const z of [2.16, 3.94]) mesh(box(0.1, 0.9, 0.1), M.wood, x, DECK - 0.48, z, root);
    this.solid(0, DECK / 2 - 0.02, 3.05, 2.35, DECK / 2, 0.97);
    for (const x of [-2.42, 2.42]) {
      const a = mesh(new THREE.CylinderGeometry(0.035, 0.045, 3, 10), M.wood, x, 1.05 + up, 4.1, root),
        b = mesh(new THREE.CylinderGeometry(0.035, 0.045, 3.2, 10), M.wood, x, 1.15 + up, 1.95, root);
      a.castShadow = b.castShadow = true;
    }
    const g = new THREE.PlaneGeometry(5.1, 2.6, 24, 12).rotateX(-Math.PI / 2),
      p = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / 2.55,
        v = p.getZ(i) / 1.3;
      p.setY(i, -0.1 * v - 0.17 * (1 - u * u) * (1 - 0.5 * v * v) + 0.012 * Math.sin(u * 17 + v * 3));
    }
    g.computeVertexNormals();
    mesh(g, std(0xa8977a, 1, { side: THREE.DoubleSide }), 0, 2.66 + up, 3.03, root).castShadow = true;
  }
  /** Height of the raised seat (takht) over the spot: also at its back it stands clear of the ground. */ private deck = 0.36;
  private rest() {
    this.pots.forEach((p, k) => {
      p?.position.set(k ? -0.42 : 0.4, 0.823, 0.72);
      p?.rotation.set(0, k ? -0.5 : 0.5, 0);
    });
  }
  private fresh() {
    this.mix = { tea: null, sugar: 0, cardamom: false };
    if (this.glass) this.glass.position.set(0, 0.823, 0.68);
    if (this.liquid) this.liquid.visible = false;
  }
  begin() {
    this.at = { x: 0, z: 0, yaw: 0 };
    this.round = this.good = this.earned = 0;
    this.look(
      [
        [-1.45, 1.95, -1.15],
        [1.45, 1.95, -1.15],
        [0, 2.1, -1.9],
      ],
      [-0.12, 0.86, 1.5],
      52,
    );
    void this.g.ui.say(
      'The tea man',
      ['I need a rest. Listen to what every guest wants, then pour the tea.', 'مه یک کمی دم می‌گیرم. گوش کن هر مهمان چی می‌خواهد، باز چای بنداز.'],
      undefined,
      4,
    );
    this.open(-4.2);
  }
  /** New orders. Later rounds have cardamom in them, and the last is served in another order than it was asked. */
  private open(wait: number) {
    const R = Math.random;
    this.orders = GUESTS.map(() => ({ green: R() < 0.55, sugar: Math.floor(R() * 4), cardamom: this.round > 0 && R() < 0.5 }));
    this.turn =
      this.round < 2
        ? [0, 1, 2]
        : [
            [2, 0, 1],
            [1, 2, 0],
            [2, 1, 0],
          ][Math.floor(R() * 3)];
    this.mode = 'hear';
    this.i = 0;
    this.t = wait;
    for (const o of this.left) o.removeFromParent();
    this.left = [];
    this.fresh();
  }
  tick(dt: number) {
    const g = this.g,
      i = g.input,
      who = GUESTS[this.turn[this.i]];
    let main: [string, Pair] | undefined,
      keys: [string, Pair][] = [['X', ['Leave', 'برو']]];
    const m = this.mix;
    const note: Pair = [`Round ${this.round + 1} of ${ROUNDS}`, `دور ${digits(this.round + 1)} از ${digits(ROUNDS)}`];
    const before = this.t;
    this.t += dt;
    if (this.dip >= 0 && (this.dip += dt / 0.45) >= 1) this.dip = -1;
    if (this.mode === 'hear') {
      if (before < 0 && this.t >= 0) void g.ui.say(GUESTS[this.i].n, say(this.orders[this.i], this.i + this.round));
      note[0] += '. Listen';
      note[1] += '. گوش بگیر';
      if (this.t >= 0.4 + readTime(...say(this.orders[this.i], this.i + this.round))) {
        this.t = -0.01;
        if (++this.i >= 3) {
          this.i = 0;
          this.mode = 'make';
        }
      }
    } else if (this.mode === 'make') {
      note[0] += `. For ${who.n.replace(/^The/, 'the')}`;
      note[1] += `. برای ${who.fa}`;
      if (!m.tea) {
        main = undefined;
        keys = [
          ['A', ['Green tea', 'چای سبز']],
          ['D', ['Black tea', 'چای سیاه']],
          ['X', ['Leave', 'برو']],
        ];
        const a = i.pressed('KeyA'),
          b = i.pressed('KeyD');
        if (a || b) {
          m.tea = a ? 'green' : 'black';
          this.mode = 'pour';
          this.t = 0;
          g.audio.play('pour', { vol: 0.8 });
        }
      } else {
        main = ['E', ['Serve it', 'پیشش بمان']];
        keys = [
          ['W', ['Sugar', 'بوره']],
          ['S', ['Cardamom', 'هیل']],
          ['Q', ['Pour it away', 'بریزش بیرون']],
          ['X', ['Leave', 'برو']],
        ];
        if (this.dip < 0 && i.pressed('KeyW') && m.sugar < 5) {
          m.sugar++;
          this.dip = 0;
          g.audio.play('glass_down', { vol: 0.35, rate: 1.5 });
        } else if (this.dip < 0 && i.pressed('KeyS') && !m.cardamom) {
          m.cardamom = true;
          this.dip = 0;
          g.audio.play('glass_down', { vol: 0.25, rate: 1.2 });
        } else if (i.pressed('KeyQ')) this.fresh();
        else if (i.pressed('KeyE')) {
          this.mode = 'serve';
          this.t = 0;
        }
      }
    } else if (this.mode === 'pour') {
      const k = ease((this.t - 0.55) / 0.8);
      if (this.liquid) {
        this.liquid.visible = k > 0.02;
        this.liquid.scale.y = Math.max(0.02, k);
        (this.liquid.material as THREE.MeshStandardMaterial).color.setHex(m.tea === 'green' ? 0xc9b34c : 0x7a2f12);
      }
      if (this.t > 1.9) {
        this.mode = 'make';
        this.rest();
      }
    } else if (this.t > 0.5 && this.glass) {
      const k = this.turn[this.i],
        a = ease((this.t - 0.5) / 0.7),
        q = this.glass.position;
      q.set(X[k] * 0.86 * a, 0.823 * (1 - a) + (this.deck + 0.02) * a + 0.25 * Math.sin(a * Math.PI), 0.68 + 1.55 * a);
      if (this.t > 1.25) {
        this.judge(k);
        if (!this.on) return;
      }
    }
    this.L.ui.panel({
      title: [this.info.title, this.info.dari],
      note,
      rows:
        m.tea && this.mode === 'make'
          ? [{ t: m.tea === 'green' ? 'Green tea' : 'Black tea', r: `${m.sugar} sugar${m.cardamom ? ', cardamom' : ''}` }]
          : undefined,
      main,
      keys,
    });
  }
  private judge(k: number) {
    const o = this.orders[k],
      m = this.mix,
      ok = (m.tea === 'green') === o.green && m.sugar === o.sugar && m.cardamom === o.cardamom,
      G = GUESTS[k],
      g = this.g;
    if (ok) this.good++;
    const n = ok ? RIGHT : WRONG;
    this.earned += n;
    this.L.pay(n);
    g.audio.play('glass_down', { pos: this.w(X[k], 0, 2.3), vol: 0.8 });
    void g.ui.say(G.n, ok ? G.yes : [`${G.no[0]} I wanted ${say(o, 0)[0].toLowerCase()}`, `${G.no[1]} مه ${wish(o)} خواسته بودم.`], undefined, ok ? 2.4 : 4.2);
    const c = this.glass!.clone();
    this.root!.add(c);
    this.left.push(c);
    this.fresh();
    this.mode = 'make';
    this.t = 0;
    this.L.rest(-0.4);
    if (++this.i < 3) return;
    if (++this.round < ROUNDS) {
      this.open(-2.6);
      return;
    }
    this.closed = true;
    if (this.good === ROUNDS * 3) this.L.pay(30, ['Every glass as it was ordered', 'هر گیلاس همان بود که خواسته بودند']);
    this.L.done('roadtea', this.good);
    this.L.friend('The tea man', 1);
    g.ui.toast(
      [this.info.title, this.info.dari],
      [
        `${this.earned} afghani, ${this.good} of ${ROUNDS * 3} glasses as they were ordered.`,
        `${digits(this.earned)} افغانی، ${digits(this.good)} از ${digits(ROUNDS * 3)} گیلاس همان بود که خواسته بودند.`,
      ],
    );
    void g.ui.say(
      'The tea man',
      this.good > 7
        ? ['Very good! Nobody even asked for me.', 'بسیار خوب! هیچ کس از مه پرسان نکرد.']
        : ['Thank you. They are asking when I come back.', 'تشکر. پرسان می‌کنند که مه چی وقت پس می‌آیم.'],
      undefined,
      3.6,
    );
    this.L.stop();
  }
  pose(_r: Rig, h: Hands) {
    h.look = this.mode === 'hear' ? -0.12 : -0.42;
    const side = this.mix.tea === 'green' ? 0 : 1,
      q = side ? -1 : 1;
    if (this.mode === 'pour') {
      const k = ease(this.t / 0.45) * (1 - ease((this.t - 1.5) / 0.4));
      h.bend(0.12);
      h.body(side, V(q * 0.42, 0.95, 0.6).lerp(V(q * 0.17, 1.12, 0.62), k), { f: V(-q * 0.4, 0, 0.9), n: V(-q * 0.9, 0, -0.3), grip: 0.9, quick: 22 });
      return;
    }
    if (this.dip >= 0) {
      const s = this.mix.cardamom && this.g.input.down('KeyS') ? 1 : 0,
        k = Math.sin(this.dip * Math.PI);
      h.bend(0.1);
      h.body(s, V(s ? -0.05 : 0.05, 1.02, 0.66).lerp(V(s ? -0.16 : 0.16, 0.92, 0.92), 1 - k), {
        f: V(0, -0.5, 0.8),
        n: V(0, -0.8, -0.5),
        grip: 0.6,
        quick: 26,
      });
      return;
    }
    if (this.mode === 'serve') {
      const k = ease(this.t / 0.4) * (1 - ease((this.t - 0.75) / 0.35));
      h.bend(0.35 * k);
      h.body(1, V(-0.2, 0.95, 0.35).lerp(V(0.0, 0.9, 0.66), k), { f: V(0.4, -0.2, 0.9), n: V(0.8, -0.2, 0), grip: 0.6 });
      return;
    }
    if (this.mode === 'make') for (const s of [0, 1]) h.body(s, V(s ? -0.3 : 0.3, 0.86, 0.5), { f: V(s ? 0.2 : -0.2, -0.05, 1), n: V(0, -1, 0), grip: 0.1 });
  }
  posed(r: Rig) {
    if (this.mode !== 'pour' || !this.root) return;
    const side = this.mix.tea === 'green' ? 0 : 1,
      p = this.pots[side];
    if (!p || this.t < 0.3 || this.t > 1.75) return;
    const q = side ? -1 : 1,
      k = ease((this.t - 0.45) / 0.3) * (1 - ease((this.t - 1.35) / 0.25));
    this.root.worldToLocal(palmAt(r, side, _v));
    p.position.set(_v.x - q * 0.07, _v.y - 0.08, _v.z);
    p.rotation.set(0, side ? 0 : Math.PI, side ? -0.6 * k : -0.6 * k);
  }
  end() {
    this.rest();
    this.fresh();
    for (const o of this.left) o.removeFromParent();
    this.left = [];
  }
  hide() {
    this.glass = null;
    this.liquid = null;
    this.pots = [null, null];
    this.left = [];
    super.hide();
  }
}
const _v = new THREE.Vector3();
