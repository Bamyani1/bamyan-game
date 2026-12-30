import * as THREE from 'three';
import type { NpcModel } from '../../core/types';
import type { Person } from '../../actors/person';
import type { Rig } from '../../actors/rig';
import { stepOf, type ShopAt } from '../../world/town/rooms/plan';
import { PLACES } from '../../ui/places';
import { Act, type Info } from './act';
import { Hands, V, clamp, ease } from './hands';
import { box, fuse, mesh, std } from './things';
import { readTime, digits, type Pair } from '../../core/read';
/** With people of the town: visitors at the niches, a marble game, parcels for real addresses. */
interface Ask {
  q: string;
  a: Pair[];
  /** index of the true answer */ k: number;
  /** the question in Dari */ fa: string;
  yes: Pair;
  no: Pair;
  who: 0 | 1;
}
const STOPS: { x: number; z: number; name: string; fa: string; asks: Ask[] }[] = [
  {
    x: -332,
    z: -933,
    name: 'the bend of the path',
    fa: 'گولایی راه',
    asks: [
      {
        who: 0,
        q: 'So this is the smaller one. How tall was the statue in it?',
        a: [
          ['12 metres', '۱۲ متر'],
          ['38 metres', '۳۸ متر'],
          ['55 metres', '۵۵ متر'],
        ],
        k: 1,
        fa: 'پس طاق خردتر همین است. مجسمه‌اش چقدر بلند بود؟',
        yes: ['38 metres. And this was the smaller one!', '۳۸ متر. و این خردترش بود!'],
        no: ['My book says 38 metres. The great one was 55.', 'در کتابم ۳۸ متر نوشته است. کلانش ۵۵ متر بود.'],
      },
      {
        who: 1,
        q: 'And when was it carved?',
        a: [
          ['In the sixth century', 'در قرن ششم'],
          ['In the twelfth century', 'در قرن دوازدهم'],
          ['Two hundred years ago', 'دو صد سال پیش'],
        ],
        k: 0,
        fa: 'چی وقت تراشیده شده بود؟',
        yes: ["The sixth century. So it's more than 1,400 years old.", 'قرن ششم. پس زیادتر از ۱۴۰۰ سال عمر دارد.'],
        no: ['I read that it was carved in the sixth century.', 'مه خوانده‌ام که در قرن ششم تراشیده شده.'],
      },
    ],
  },
  {
    x: -236,
    z: -948,
    name: 'the foot of the niche',
    fa: 'پای طاق',
    asks: [
      {
        who: 1,
        q: 'The rock is so rough. How did they make the folds of the robe?',
        a: [
          ['Marble plates', 'تخته‌های مرمر'],
          ['Cast bronze', 'برنج ریخته‌شده'],
          ['Mud mixed with straw', 'کاهگل'],
        ],
        k: 2,
        fa: 'سنگ بسیار ناهموار است. چین‌های لباسش را چطور ساخته بودند؟',
        yes: ["Mud and straw, like the walls of my uncle's house.", 'کاه‌گل، مثل دیوارهای خانه کاکایم.'],
        no: ['It says here: mud mixed with straw, with a fine coat on top.', 'اینجا نوشته است: گل با کاه، و سرش یک پوش نازک.'],
      },
      {
        who: 0,
        q: 'I remember hearing about it as a child. What year was it destroyed?',
        a: [
          ['2001', '۲۰۰۱'],
          ['1978', '۱۹۷۸'],
          ['1935', '۱۹۳۵'],
        ],
        k: 0,
        fa: 'خرد بودم که خبرش را شنیدم. کدام سال ویران شد؟',
        yes: ['Yes, 2001. I heard it on the radio with my father.', 'بلی، ۲۰۰۱. همراه پدرم از رادیو شنیدم.'],
        no: ['No, it was 2001. I remember the day.', 'نی، ۲۰۰۱ بود. آن روز یادم است.'],
      },
    ],
  },
  {
    x: -291,
    z: -945,
    name: 'the caves beside it',
    fa: 'مغاره‌های پهلویش',
    asks: [
      {
        who: 0,
        q: "And the paintings in the caves. What's so special about them?",
        a: [
          ['They glow at night', 'شب روشنی می‌دهد'],
          ['Some are done in oil paint', 'بعضی‌اش رنگ روغنی است'],
          ['They are printed', 'چاپی است'],
        ],
        k: 1,
        fa: 'نقاشی‌های داخل مغاره‌ها چرا اینقدر خاص است؟',
        yes: ['Oil paint, so long ago? I must tell my teacher.', 'رنگ روغنی، در آن زمان؟ باید به استادم بگویم.'],
        no: ['No, some are oil paintings, among the oldest in the world.', 'نی، بعضی‌هایش با رنگ روغنی است، از کهنه‌ترین‌های دنیا.'],
      },
      {
        who: 1,
        q: 'One more. What do white stones beside a path mean here?',
        a: [
          ['A football pitch', 'میدان فوتبال'],
          ['Fresh paint', 'رنگ تازه'],
          ['The path is safe', 'راه امن است'],
        ],
        k: 2,
        fa: 'یک سوال دیگر. سنگ‌های سفید لب راه چی معنا دارد؟',
        yes: ["Good. White means safe, red means danger. I'll remember that.", 'خوب. سفید یعنی بی‌خطر، سرخ یعنی خطر. یادم می‌ماند.'],
        no: ['White means the path is safe. Red means danger. Please remember that!', 'سفید یعنی راه بی‌خطر است. سرخ یعنی خطر. لطفاً یادت باشد!'],
      },
    ],
  },
];
/** Lead two visitors round the smaller niche and answer what they ask. */
export class Tour extends Act {
  info: Info = {
    id: 'tour',
    title: 'Guide two visitors',
    dari: 'رهنمایی دو مهمان',
    icon: 'niche',
    note: [
      "Walk with them to three places at Shahmama and answer their questions. 60 afghani and a tip for every right answer. You'll find the answers in the guide book.",
      'همرای‌شان به سه جای در شهمامه برو و سوال‌هایشان را جواب بده. ۶۰ افغانی و برای هر جواب درست بخششی. جواب‌ها در کتاب راهنماست.',
    ],
    hours: [7, 18.5],
  };
  locks = false;
  r = 3;
  sight = 160;
  room: [number, number] = [2.6, 1.5];
  stop = 0;
  n = 0;
  asking = false;
  sel = 0;
  right = 0;
  private wait = 0;
  private due = false;
  private far = 0;
  private pts: THREE.Vector3[] = [];
  private point = 0;
  private done = false;
  find() {
    return this.L.stand('tour_start', -376, -893, true);
  }
  label(): Pair {
    return ['Show the visitors round', 'مهمان‌ها را بگردان'];
  }
  can() {
    return super.can() && !this.done;
  }
  /** Left on the way: they go back to the start by themselves. */
  stale(p: THREE.Vector3) {
    return (
      !this.done &&
      this.people.some((q) => Math.hypot(q.position.x - this.spot.x, q.position.z - this.spot.z) > 14) &&
      this.people.every((q) => q.position.distanceTo(p) > 40)
    );
  }
  keep(p: THREE.Vector3) {
    return this.people.some((q) => q.position.distanceTo(p) < 60);
  }
  get ask() {
    return STOPS[this.stop]?.asks[this.n];
  }
  get goal() {
    return this.pts[this.stop];
  }
  build() {
    this.done = false;
    const w = this.g.world;
    this.pts = STOPS.map((s) => {
      for (let r = 0; r < 26; r += 2)
        for (let a = 0; a < 6.28; a += 0.7) {
          const x = s.x + Math.cos(a) * r,
            z = s.z + Math.sin(a) * r;
          if (w.slopeAt(x, z) < 0.42 && w.wetAt(x, z) < 0.1) return V(x, w.heightAt(x, z), z);
        }
      return V(s.x, w.heightAt(s.x, s.z), s.z);
    });
    for (const [m, n, x, z] of [
      ['woman_b', 'Visitor from Herat', 0.6, 1.9],
      ['man_c', 'Visitor from Kabul', -0.6, 2.1],
    ] as [NpcModel, string, number, number][])
      this.person(m, n, x, z);
  }
  begin() {
    this.stop = this.n = this.right = this.sel = 0;
    this.asking = this.due = false;
    this.wait = 0;
    this.far = 0;
    this.mark();
    this.people.forEach((p, i) => p.follow(this.g.player.position, 2.1 + i * 0.9));
    void this.g.ui.say(
      'Visitor from Herat',
      ['Peace be upon you. Are you our guide? We have many questions.', 'سلام علیکم. رهنمای ما تو استی؟ ما بسیار سوال داریم.'],
      undefined,
      4,
    );
  }
  private mark() {
    this.g.ui.mark({ id: 'tour', pos: () => _p.copy(this.goal).setY(this.goal.y + 1.6), kind: 'objective' });
  }
  private turn(on: boolean) {
    this.asking = on;
    const P = this.L.hero,
      o = P.position;
    P.setControl(!on);
    if (!on) {
      if (P.camera.mode === 'cinematic') P.camera.release();
      for (const p of this.people) {
        p.faceTo(null);
        p.follow(o, 2.1 + this.people.indexOf(p) * 0.9);
      }
      return;
    }
    // They stand before him side by side; the camera looks past his shoulder at both.
    const [a, b] = this.people,
      m = a.position.clone().add(b.position).multiplyScalar(0.5);
    this.yaw = Math.hypot(m.x - o.x, m.z - o.z) > 0.3 ? Math.atan2(m.x - o.x, m.z - o.z) : P.yaw + Math.PI;
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw),
      at = (x: number, y: number, z: number) => V(o.x + x * c + z * s, o.y + y, o.z - x * s + z * c),
      k = (a.position.x - b.position.x) * c - (a.position.z - b.position.z) * s > 0 ? 1 : -1;
    this.people.forEach((p, i) => {
      const q = at((i ? -k : k) * 0.48, 0, 1.75);
      p.follow(null);
      p.faceTo(o);
      void p.walkTo(q.x, q.z, { stop: 0.2 });
    });
    const T = at(0, 1.2, 1),
      F = [
        [1.7, 1.75, -1.5],
        [-1.7, 1.75, -1.5],
        [2.5, 1.6, -0.3],
        [-2.5, 1.6, -0.3],
      ].map((q) => at(q[0], q[1], q[2]));
    this.L.view(
      F.find((q) => {
        const d = q.clone().sub(T),
          l = d.length();
        return !this.g.physics.raycast(T, d.normalize(), l + 0.4);
      }) ?? at(0.6, 2.6, -2),
      T,
      48,
    );
  }
  private yaw = 0;
  tick(dt: number) {
    const g = this.g,
      P = this.L.hero.position,
      i = g.input,
      q = this.ask;
    this.wait -= dt;
    this.point = Math.max(0, this.point - dt);
    if (this.asking && q) {
      const H = this.L.hero,
        dy = Math.atan2(Math.sin(this.yaw - H.yaw), Math.cos(this.yaw - H.yaw));
      if (Math.abs(dy) > 0.01) H.place(P.x, g.world.floorAt(P.x, P.z, P.y + 0.3), P.z, H.yaw + dy * (1 - Math.exp(-7 * dt)));
      if (this.wait > 0) {
        this.L.ui.panel({
          title: ['Guide two visitors', 'رهنمایی دو مهمان'],
          note: [`${this.right} answered well`, `${digits(this.right)} جواب درست`],
          keys: [],
        });
        return;
      }
      if (this.due) {
        this.due = false;
        this.question();
      }
      for (let k = 0; k < 3; k++)
        if (i.pressed(`Digit${k + 1}`) && k !== this.sel) {
          this.sel = k;
          g.audio.play('ui_move', { vol: 0.4 });
        }
      if (i.pressed('KeyW') || i.pressed('ArrowUp')) {
        this.sel = (this.sel + 2) % 3;
        g.audio.play('ui_move', { vol: 0.4 });
      }
      if (i.pressed('KeyS') || i.pressed('ArrowDown')) {
        this.sel = (this.sel + 1) % 3;
        g.audio.play('ui_move', { vol: 0.4 });
      }
      if (i.pressed('KeyE')) {
        const ok = this.sel === q.k,
          who = q.who;
        if (ok) this.right++;
        this.point = 1.6;
        g.ui.hush();
        void g.ui.say(this.people[who].name, ok ? q.yes : q.no, undefined, 3.2);
        this.wait = Math.max(3.2, readTime(...(ok ? q.yes : q.no)));
        this.n++;
        this.sel = 0;
        if (this.n >= STOPS[this.stop].asks.length) {
          this.n = 0;
          this.stop++;
          this.turn(false);
          if (this.stop >= STOPS.length) {
            this.finish();
            return;
          }
          this.mark();
        } else this.due = true;
        return;
      }
      this.L.ui.panel({
        title: ['Guide two visitors', 'رهنمایی دو مهمان'],
        note: [q.q, q.fa],
        rows: q.a.map(([t, fa], k) => ({ t, fa: this.g.settings.dari ? fa : undefined, r: String(k + 1) })),
        sel: this.sel,
        main: ['E', ['Answer', 'جواب بده']],
        keys: [
          ['W S', ['Choose', 'انتخاب کن']],
          ['X', ['Leave them', 'بمانشان']],
        ],
      });
      return;
    }
    const d = Math.hypot(P.x - this.goal.x, P.z - this.goal.z),
      near = this.people.every((p) => p.position.distanceTo(P) < 7);
    if (d < 4 && near && this.wait <= 0) {
      this.turn(true);
      this.wait = 0.2;
      this.question();
      return;
    }
    this.far = d > 220 ? this.far + dt : 0;
    if (this.far > 2) {
      g.ui.toast(['Guide two visitors', 'رهنمایی دو مهمان'], ['You went too far away. The visitors stayed behind.', 'بسیار دور رفتی. مهمان‌ها پس ماندند.']);
      this.L.stop();
      return;
    }
    this.L.ui.panel({
      title: ['Guide two visitors', 'رهنمایی دو مهمان'],
      note:
        d < 4
          ? ['Wait until both have caught up', 'صبر کن تا هر دو برسند']
          : [
              `Walk with them to ${STOPS[this.stop].name}, ${Math.round(d / 5) * 5} m`,
              `همرای‌شان تا ${STOPS[this.stop].fa} برو، ${digits(Math.round(d / 5) * 5)} متر`,
            ],
      keys: [['X', ['Leave them', 'بمانشان']]],
      score: undefined,
    });
  }
  private question() {
    const q = this.ask;
    if (!q) return;
    this.g.ui.hush();
    void this.g.ui.say(this.people[q.who].name, [q.q, q.fa], undefined, 4);
  }
  private finish() {
    this.done = true;
    const all = this.right === 6;
    this.L.pay(
      60 + this.right * 20,
      all ? ['Every answer right', 'همه جواب‌ها درست بود'] : [`${this.right} of 6 answers right`, `${digits(this.right)} از ۶ جواب درست بود`],
    );
    this.L.done('tour', this.right);
    this.L.friend('The visitors', 1);
    void this.g.ui.say(
      'Visitor from Kabul',
      all
        ? ['You knew every answer! Thank you, that was a very good tour.', 'همه جواب‌ها را فهمیدی! تشکر، بسیار رهنمای خوب استی.']
        : ['Thank you for the tour. We learned a lot today.', 'از رهنمایی‌ات تشکر. امروز بسیار چیز یاد گرفتیم.'],
      undefined,
      3.4,
    );
    this.L.stop();
  }
  pose(_r: Rig, h: Hands) {
    if (this.point > 0) {
      const k = ease(Math.min(1, this.point * 2.5, (1.6 - this.point) * 4));
      h.body(1, V(-0.24, 1.05 + 0.32 * k, 0.12 + 0.34 * k), { f: V(-0.1, 0.35, 0.9), n: V(0.3, 0.9, 0), grip: 0.15, quick: 12 });
      h.look = 0.12;
    }
  }
  end() {
    if (this.asking) this.turn(false);
    for (const p of this.people) {
      p.follow(null);
      p.faceTo(null);
    }
    this.g.ui.unmark('tour');
  }
}

const R = 0.017,
  RING = 0.42,
  CZ = 1.75,
  NM = 7;
/** Marbles, first to four. Everyone gets theirs back at the end. */
export class Marbles extends Act {
  info: Info = {
    id: 'marbles',
    title: 'A game of marbles',
    dari: 'توشله‌بازی',
    icon: 'marble',
    note: [
      'Knock the glass marbles out of the ring. The first to knock out four wins. Everybody gets his marbles back.',
      'توشله‌های شیشه‌ای را از دایره بیرون بزن. هر کس اول چهار تا را بیرون کرد، می‌برد. در آخر هر کس توشله خود را پس می‌گیرد.',
    ],
    hours: [8, 19],
  };
  room: [number, number] = [2.4, 1.2];
  mode: 'aim' | 'roll' | 'boy' | 'over' = 'aim';
  ang = 0;
  power = 0;
  private charging = false;
  private t = 0;
  score = [0, 0];
  private mine = true;
  p: { x: number; z: number; vx: number; vz: number; in: boolean }[] = [];
  private im: THREE.InstancedMesh | null = null;
  private arrow: THREE.Mesh | null = null;
  private boyT = 0;
  private hh = new Hands();
  private flick = 0;
  private hit = 0;
  private ys = new Float32Array(NM + 1);
  find() {
    return this.L.stand('marble_yard', 72, -300, true);
  }
  label(): Pair {
    return ['Play marbles with Nabi', 'همرای نبی توشله‌بازی کن'];
  }
  build(root: THREE.Group) {
    const m = (this.im = new THREE.InstancedMesh(
        new THREE.SphereGeometry(R, 16, 12),
        new THREE.MeshPhysicalMaterial({ roughness: 0.08, clearcoat: 1 }),
        NM + 1,
      )),
      c = new THREE.Color();
    [0xf4f1e6, 0x2f7f6c, 0x2b5596, 0xb5542a, 0x3b8a4c, 0xd09a2c, 0x7a3f7d, 0x4a90a8].forEach((q, i) => m.setColorAt(i, c.set(q)));
    m.frustumCulled = false;
    root.add(m);
    const n = 72,
      P: number[] = [],
      I: number[] = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 6.2832;
      for (const r of [RING - 0.012, RING + 0.012]) {
        const x = Math.cos(a) * r,
          z = CZ + Math.sin(a) * r;
        P.push(x, this.h(x, z) + 0.004, z);
      }
      if (i < n) I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    const rm = mesh(g, std(0x5f4a35, 1, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }), 0, 0, 0, root);
    rm.castShadow = false;
    const ar = (this.arrow = mesh(
      new THREE.PlaneGeometry(0.012, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5),
      new THREE.MeshBasicMaterial({ color: 0xf3ead8, transparent: true, opacity: 0.55, depthWrite: false }),
      0,
      0,
      0.55,
      root,
    ));
    ar.castShadow = false;
    ar.visible = false;
    const b = this.person('boy', 'Nabi', 1.05, 0.55, -0.55);
    b.brain = () => {
      b.ts = 0;
    };
    b.act = (r, dt) => {
      const u = this.on && (this.mode === 'boy' || !this.mine) ? 1 : 0;
      this.hh.crouch(0.5 + 0.1 * u);
      this.hh.bend(0.45);
      this.hh.look = -0.35;
      const q = this.w(0.8, 0, 0.95);
      this.hh.world(1, q.setY(this.spot.y + this.h(0.8, 0.95) + (u ? 0.08 : 0.3)), { f: V(-0.4, -0.2, 1), n: V(0.6, -0.5, 0), grip: 0.6 });
      this.hh.apply(r, dt);
    };
    const s = this.person('elder_man', 'The neighbour', -1.35, 2.35, 2.4);
    s.brain = () => {
      s.ts = 0;
    };
    this.rack();
  }
  /** Ground under a stage point, from the spot. */ private h(x: number, z: number) {
    const q = this.w(x, 0, z, _p);
    return this.g.world.heightAt(q.x, q.z) - this.spot.y;
  }
  private rack() {
    this.p = [{ x: 0, z: 0.5, vx: 0, vz: 0, in: false }];
    for (let i = 0; i < NM; i++) {
      const a = i * 1.047,
        r = i === 6 ? 0 : 0.15 + (i % 2) * 0.07;
      this.p.push({ x: Math.cos(a) * r, z: CZ + Math.sin(a) * r, vx: 0, vz: 0, in: true });
    }
    this.score = [0, 0];
    this.draw();
  }
  private draw() {
    const m = this.im;
    if (!m) return;
    this.p.forEach((q, i) => {
      this.ys[i] = this.h(q.x, q.z) + R;
      _o.position.set(q.x, this.ys[i], q.z);
      _o.updateMatrix();
      m.setMatrixAt(i, _o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }
  begin() {
    this.rack();
    this.mode = 'aim';
    this.mine = true;
    this.ang = 0;
    this.power = 0;
    this.charging = false;
    this.look(
      [
        [-0.6, 1.5, 0.05],
        [0.6, 1.5, 0.05],
      ],
      [0.02, 0.05, CZ - 0.25],
      44,
    );
    void this.g.ui.say(
      'Nabi',
      ['Hit my marble with yours! After the game everybody gets his marbles back.', 'با توشله خود توشله مرا بزن! بعد از بازی هر کس توشله خود را پس می‌گیرد.'],
      undefined,
      2.8,
    );
  }
  private shoot(a: number, v: number, x: number, z: number) {
    const s = this.p[0];
    s.x = x;
    s.z = z;
    s.vx = Math.sin(a) * v;
    s.vz = Math.cos(a) * v;
    this.mode = 'roll';
    this.t = 0;
    this.hit = 0;
    this.flick = 0.35;
    this.g.audio.play('pickup', { pos: this.w(x, 0, z), vol: 0.4 });
  }
  tick(dt: number) {
    const i = this.g.input;
    this.flick = Math.max(0, this.flick - dt);
    if (this.mode === 'aim') {
      const s = (i.down('KeyA') || i.down('ArrowLeft') ? 1 : 0) - (i.down('KeyD') || i.down('ArrowRight') ? 1 : 0);
      this.ang = clamp(this.ang + s * dt * 0.28, -0.38, 0.38);
      this.p[0].x = 0;
      this.p[0].z = 0.5;
      if (i.pressed('KeyE')) {
        this.charging = true;
        this.power = 0;
      }
      if (this.charging) {
        this.power = Math.min(1, this.power + dt / 1.2);
        if (!i.down('KeyE')) {
          this.charging = false;
          this.shoot(this.ang, 1.4 + this.power * 2.4, 0, 0.5);
        }
      }
      this.draw();
    } else if (this.mode === 'roll') {
      this.t += dt;
      this.move(dt);
      this.draw();
      if (this.t > 0.4 && (this.t > 4 || this.p.every((q) => Math.hypot(q.vx, q.vz) < 0.02))) this.next();
    } else if (this.mode === 'boy') {
      this.boyT -= dt;
      if (this.boyT <= 0) {
        const T = this.p.slice(1).filter((q) => q.in),
          t = T[Math.floor(Math.random() * T.length)],
          x = 0.78,
          z = 1;
        this.shoot(Math.atan2(t.x - x, t.z - z) + (Math.random() - 0.5) * 0.2, 1.7 + Math.random() * 0.9, x, z);
      }
    } else {
      this.t += dt;
      if (i.pressed('KeyE') && this.t > 0.4) this.begin();
    }
    const a = this.arrow!;
    a.visible = this.mode === 'aim';
    if (a.visible) {
      a.position.set(0, this.h(0, 0.5) + 0.02, 0.5);
      a.rotation.set(-Math.atan2(this.h(Math.sin(this.ang), 0.5 + Math.cos(this.ang)) - this.h(0, 0.5), 1), this.ang, 0, 'YXZ');
      a.scale.z = 0.8 + this.power * 0.6;
    }
    this.L.ui.panel(
      {
        title: ['Marbles', 'توشله‌بازی'],
        note:
          this.mode === 'over'
            ? this.score[0] > this.score[1]
              ? ['You won. He wants another game.', 'بردی. باز بازی می‌خواهد.']
              : ['Nabi won this time.', 'این بار نبی برد.']
            : this.mine
              ? ['Your turn', 'نوبت توست']
              : ['His turn', 'نوبت اوست'],
        score: ['You', this.score[0], this.score[1], 'Nabi'],
        main:
          this.mode === 'aim'
            ? ['E', this.charging ? ['Let go', 'ایلا کن'] : ['Hold, then let go', 'بگیر، باز ایلا کن']]
            : this.mode === 'over'
              ? ['E', ['Play again', 'باز بازی کن']]
              : undefined,
        keys: [
          ['A D', ['Aim', 'نشان بگیر']],
          ['X', ['Leave', 'برو']],
        ],
        gauge: this.mode === 'aim' ? { t: ['Flick', 'ضربه'], lo: 0.35, hi: 0.85 } : undefined,
      },
      this.power,
    );
  }
  private move(dt: number) {
    const n = 6,
      d = Math.min(dt, 0.05) / n;
    for (let k = 0; k < n; k++) {
      for (const q of this.p) {
        const v = Math.hypot(q.vx, q.vz);
        if (v < 0.015) {
          q.vx = q.vz = 0;
          continue;
        }
        const f = Math.max(0, v - 1.5 * d) / v;
        q.vx *= f;
        q.vz *= f;
        q.x += q.vx * d;
        q.z += q.vz * d;
      }
      for (let a = 0; a < this.p.length; a++)
        for (let b = a + 1; b < this.p.length; b++) {
          const A = this.p[a],
            B = this.p[b],
            x = B.x - A.x,
            z = B.z - A.z,
            l = Math.hypot(x, z);
          if (l >= R * 2 || l < 1e-6) continue;
          const nx = x / l,
            nz = z / l,
            o = (R * 2 - l) / 2;
          A.x -= nx * o;
          A.z -= nz * o;
          B.x += nx * o;
          B.z += nz * o;
          const s = (A.vx - B.vx) * nx + (A.vz - B.vz) * nz;
          if (s <= 0) continue;
          const j = s * 0.96;
          A.vx -= nx * j;
          A.vz -= nz * j;
          B.vx += nx * j;
          B.vz += nz * j;
          if (s > 0.12) this.g.audio.play('sherd', { pos: this.w(A.x, 0, A.z), vol: Math.min(0.8, s * 0.4), rate: 2 });
        }
    }
    for (let i = 1; i < this.p.length; i++) {
      const q = this.p[i];
      if (q.in && Math.hypot(q.x, q.z - CZ) > RING + R) {
        q.in = false;
        this.score[this.mine ? 0 : 1]++;
        this.hit++;
      }
    }
  }
  private next() {
    for (const q of this.p) q.vx = q.vz = 0;
    if (this.score[0] >= 4 || this.score[1] >= 4) {
      this.mode = 'over';
      this.t = 0;
      const won = this.score[0] >= 4;
      this.L.done('marbles', this.score[0]);
      this.L.friend('Nabi', 1);
      this.L.rest(3);
      if (won) this.g.audio.play('clap', { pos: this.w(-1.2, 1, 2) });
      void this.g.ui.say(
        won ? 'The neighbour' : 'Nabi',
        won ? ["Well played! You haven't lost your touch.", 'خوب بازی کردی! هنوز یادت است.'] : ['Four! I won! Did you see that?', 'چار تا! مه بردم! دیدی؟'],
        undefined,
        3,
      );
      return;
    }
    if (this.hit) {
      this.mode = this.mine ? 'aim' : 'boy';
      this.boyT = 1.2;
    } else {
      this.mine = !this.mine;
      this.mode = this.mine ? 'aim' : 'boy';
      this.boyT = 1.5;
    }
    this.power = 0;
  }
  pose(_r: Rig, h: Hands) {
    h.crouch(0.52);
    h.bend(0.55);
    h.look = -0.2;
    const y = this.h(0, 0.45),
      f = this.flick > 0 ? 0.05 : 0,
      b = this.charging ? this.power * 0.05 : 0;
    h.world(1, this.w(-0.03, y + 0.075, 0.42 + f - b), {
      f: V(Math.sin(this.ang) + 0.1, -0.35, 1),
      n: V(0.7, -0.6, 0),
      grip: this.flick > 0 ? 0.25 : 0.7,
      quick: 22,
    });
    h.world(0, this.w(0.3, y + 0.04, 0.4), { f: V(-0.1, -0.2, 1), n: V(0, -1, 0), grip: 0.05 });
  }
  end() {
    if (this.arrow) this.arrow.visible = false;
    this.mode = 'aim';
  }
  hide() {
    this.im?.dispose();
    this.im = null;
    this.arrow = null;
    super.hide();
  }
}

interface Drop {
  name: string;
  fa: string;
  x: number;
  z: number;
  yaw: number;
  who: string;
  model: NpcModel;
  person: Person | null;
  done: boolean;
}
const FOLK: [NpcModel, string, Pair][] = [
  ['man_a', 'The clerk', ["For us? At last! We've been waiting for weeks!", 'از ماست؟ آخر رسید! چند هفته انتظارش بودیم.']],
  ['woman_c', 'A neighbour', ['Put it here, please. God bless you.', 'همینجا بمان، لطفاً. خیر ببینی.']],
  ['elder_man', 'The doorman', ["Thank you, my {son}. I'll carry it inside.", 'تشکر، بچیم. مه داخل می‌برمش.']],
  ['man_b', 'The keeper', ['Yes, this is the right place. Thank you.', 'بلی، جایش همینجاست. تشکر.']],
];
/** The trades that belong to a shop on the map. */
const TRADE: Record<string, string[]> = {
  sun: ['solar'],
  book: ['books'],
  tea: ['tea', 'hotel'],
  cloth: ['cloth', 'tailor', 'handicraft'],
  wrench: ['moto', 'tyres'],
};
/** Three parcels for three real places. The map shows the way along the roads. */
export class Parcels extends Act {
  info: Info = {
    id: 'parcels',
    title: 'Deliver parcels',
    dari: 'رساندن بسته‌ها',
    icon: 'bag',
    note: [
      'Three parcels for three addresses in the town. Follow the route on the map, on foot or on wheels. 35 afghani each.',
      'سه پارسل برای سه آدرس در شهر. از راه نقشه برو، پیاده یا با موتر. هر کدام ۳۵ افغانی.',
    ],
    hours: [7, 18.5],
  };
  locks = false;
  rides = true;
  r = 2.4;
  drops: Drop[] = [];
  carry = false;
  private aboard = false;
  n = 0;
  private box: THREE.Mesh | null = null;
  private earned = 0;
  private give = 0;
  private out = false;
  private at0 = 0;
  find() {
    return this.L.stand('parcel_desk', 470, -262, true);
  }
  label(): Pair {
    return this.left ? ['Deliver parcels, 35 afghani each', 'پارسل برسان، هر کدام ۳۵ افغانی'] : ['All parcels are out', 'تمام پارسل‌ها برده شد'];
  }
  can() {
    return super.can() && (!this.root || this.left > 0);
  }
  keep() {
    return this.on;
  }
  get left() {
    return this.drops.filter((d) => !d.done).length;
  }
  get to() {
    return this.drops.find((d) => !d.done);
  }
  build(root: THREE.Group) {
    const w = this.g.world,
      s = this.spot,
      day = Math.floor(this.L.log.parcels?.n ?? 0),
      used: { x: number; z: number }[] = [];
    this.drops = [];
    const all = PLACES.filter((q) => {
      const d = Math.hypot(q.x - s.x, q.z - s.z);
      return d > 70 && d < 330 && !['shrine', 'grave', 'view', 'bridge', 'river'].includes(q.k);
    });
    for (let i = 0; i < all.length && this.drops.length < 3; i++) {
      const q = all[(i * 5 + day * 3) % all.length],
        r = w.nearestRoad(q.x, q.z, 60, 3);
      if (!r || used.some((u) => Math.hypot(u.x - q.x, u.z - q.z) < 60)) continue;
      const p = r.road.p,
        k = Math.min(r.k, p.length - 6),
        dx = p[k + 3] - p[k],
        dz = p[k + 5] - p[k + 2],
        l = Math.hypot(dx, dz) || 1,
        side = Math.sign((q.x - p[k]) * -dz + (q.z - p[k + 2]) * dx) || 1,
        e = r.road.w / 2 + 0.7,
        to = this.door(q),
        x = to?.x ?? p[k] - (dz / l) * side * e,
        z = to?.z ?? p[k + 2] + (dx / l) * side * e;
      if (w.wetAt(x, z) > 0.1 || w.slopeAt(x, z) > 0.35) continue;
      used.push(q);
      const f = FOLK[this.drops.length];
      this.drops.push({
        name: q.en,
        fa: q.fa ?? '',
        x,
        z,
        yaw: to?.yaw ?? Math.atan2((dz / l) * side, -(dx / l) * side),
        who: f[1],
        model: f[0],
        person: null,
        done: false,
      });
    }
    const wood = std(0x7a5a3a),
      pk = std(0xa98a5e, 0.95),
      str = std(0xe4dcc8, 1);
    mesh(box(1.5, 0.05, 0.6), wood, 0, 0.74, 0.8, root);
    for (const x of [-0.7, 0.7]) mesh(box(0.05, 0.74, 0.55), wood, x, 0.37, 0.8, root);
    for (const [x, z, a, b, c] of [
      [-0.45, 0.8, 0.4, 0.26, 0.32],
      [0.5, 0.85, 0.32, 0.2, 0.26],
      [0.48, 0.83, 0.24, 0.14, 0.2],
    ]) {
      const y = 0.765 + b / 2 + (b < 0.15 ? 0.2 : 0);
      mesh(box(a, b, c), pk, x, y, z, root);
      mesh(box(a + 0.004, b + 0.004, 0.012), str, x, y, z, root);
      mesh(box(0.012, b + 0.004, c + 0.004), str, x, y, z, root);
    }
    fuse(root);
    this.solid(0, 0.4, 0.8, 0.75, 0.42, 0.3);
    const c = this.person('man_c', 'The parcel man', 0.1, 1.55);
    c.brain = () => {
      c.ts = 0;
    };
    const bx = (this.box = mesh(box(0.38, 0.26, 0.3), pk));
    mesh(box(0.384, 0.264, 0.012), str, 0, 0, 0, bx);
    mesh(box(0.012, 0.264, 0.304), str, 0, 0, 0, bx);
    fuse(bx);
  }
  /** The nearest open shop of the right trade at a place on the map: before its step, where the way in is free if it has one. */
  private door(q: { x: number; z: number; k: string; r: number }) {
    const t = TRADE[q.k],
      far = (u: ShopAt) => Math.hypot(u.x - q.x, u.z - q.z),
      u =
        t &&
        ((this.g.world as unknown as { shops?: ShopAt[] }).shops ?? [])
          .filter((o) => t.includes(o.trade) && far(o) < q.r + 5)
          .sort((a, b) => far(a) - far(b))[0];
    if (!u) return null;
    const a = stepOf(u).way ?? u.w / 2,
      z = 1.7;
    return { x: u.x + u.ax * a - u.az * z, z: u.z + u.az * a + u.ax * z, yaw: Math.atan2(-u.az, u.ax) };
  }
  begin() {
    this.earned = 0;
    this.give = 0;
    this.aboard = false;
    this.box!.visible = true;
    this.g.engine.adopt(this.box!);
    this.g.scene.add(this.box!);
    for (const d of this.drops)
      if (!d.person && !d.done) {
        d.person = this.g.npcs.spawn({ model: d.model, name: d.who, x: d.x, z: d.z, yaw: d.yaw, story: true }) as unknown as Person;
        const q = d.person;
        q.brain = () => {
          q.ts = 0;
        };
      }
    this.out = true;
    this.next();
    void this.g.ui.say(
      'The parcel man',
      ['Three parcels for three places in town. The map shows you the way.', 'سه بسته، برای سه جای شهر. نقشه راه را نشانت می‌دهد.'],
      undefined,
      3.4,
    );
  }
  private next() {
    const d = this.to;
    if (this.g.player.vehicle) this.aboard = true;
    else this.L.hero.carry(this.box);
    this.carry = true;
    if (d) this.L.ui.setWaypoint(d.x, d.z);
    this.at0 = this.g.time;
  }
  tick(dt: number) {
    const d = this.to,
      P = this.L.hero,
      p = P.position,
      car = !!this.g.player.vehicle;
    /* the parcel rides along inside */ if (car) {
      if (this.give <= 0) {
        this.aboard = true;
        this.box!.visible = false;
      }
    } else if (this.aboard && P.state === 'foot') {
      this.aboard = false;
      this.box!.visible = true;
      P.carry(this.box);
    }
    if (this.give > 0) {
      this.give -= dt;
      if (this.give <= 0) {
        P.setControl(true);
        if (!d) {
          this.finish();
          return;
        }
        this.next();
      } else
        this.L.ui.panel({
          title: ['Deliver parcels', 'رساندن پارسل'],
          note: [`${this.n} of ${this.drops.length} delivered`, `${digits(this.n)} از ${digits(this.drops.length)} رسید`],
          keys: [],
        });
      return;
    }
    if (!d) return;
    const m = Math.hypot(d.x - p.x, d.z - p.z),
      near = m < 2.2 && !car && !this.aboard;
    if (near && this.g.input.pressed('KeyE')) {
      d.done = true;
      this.n = this.drops.length - this.left;
      P.carry(null);
      const bx = d.x + Math.sin(d.yaw) * 0.45,
        bz = d.z + Math.cos(d.yaw) * 0.45;
      this.box!.position.set(bx, this.g.world.floorAt(bx, bz, p.y + 0.5) + 0.14, bz);
      this.g.audio.play('load_down', { pos: p });
      P.setControl(false);
      this.give = 1.7;
      this.L.pay(35, [d.name, d.fa]);
      this.earned += 35;
      this.L.rest(-1);
      void this.g.ui.say(d.who, FOLK.find((f) => f[1] === d.who)![2], undefined, 2.6);
      return;
    }
    this.L.ui.panel({
      title: ['Deliver parcels', 'رساندن پارسل'],
      note: [
        `Next: ${d.name}, ${m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1) + ' km'}`,
        `بعدی: ${d.fa}، ${m < 1000 ? digits(Math.round(m / 10) * 10) + ' متر' : digits((m / 1000).toFixed(1)) + ' کیلومتر'}`,
      ],
      rows: this.drops.map((q) => ({ t: q.name, fa: q.fa, r: q.done ? 'done' : '35', off: q.done })),
      sel: this.drops.indexOf(d),
      main: near ? ['E', ['Hand it over', 'برایش بده']] : undefined,
      keys: car
        ? [
            ['F', m < 25 ? ['Get out and hand it over', 'پایین شو و برایش بده'] : ['Get out', 'پایین شو']],
            ['M', ['Map', 'نقشه']],
          ]
        : [
            ['M', ['Map', 'نقشه']],
            ['X', ['Stop', 'بس کن']],
          ],
    });
  }
  private finish() {
    this.L.done('parcels');
    this.L.friend('The parcel man', 1);
    this.g.ui.toast(['Deliver parcels', 'رساندن پارسل'], ['All three parcels are delivered.', 'هر سه پارسل رسید.']);
    this.L.stop();
  }
  end() {
    const P = this.L.hero;
    if (this.give > 0) P.setControl(true);
    this.give = 0;
    if (this.carry) P.carry(null);
    this.carry = false;
    this.L.ui.setWaypoint(null);
    this.box?.removeFromParent();
    const gone = this.drops.map((d) => {
      const q = d.person;
      d.person = null;
      return q;
    });
    setTimeout(() => gone.forEach((q) => q?.remove()), 6000);
  }
}
const _p = new THREE.Vector3(),
  _o = new THREE.Object3D();
