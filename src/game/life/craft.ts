import * as THREE from 'three';
import type { Rig } from '../../actors/rig';
import type { Spot } from '../kit';
import { Act, type Info } from './act';
import { Hands, V, clamp, ease } from './hands';
import { Puffs, box, fuse, lathe, mats, mesh, rod, std } from './things';
import { digits, type Pair } from '../../core/read';
/** Work done at one place with the hands: a mud wall, sorting sherds, a loom, a punctured tyre. */
const rnd = (a: number, b = 0) => {
  const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return q - Math.floor(q);
};
const _v = new THREE.Vector3(),
  _w = new THREE.Vector3(),
  _o = new THREE.Object3D(),
  DOWN = V(0, -1, 0),
  FWD = V(0, 0, 1);
/** Block of earth with rounded edges and an uneven face. */
function clod(a: number, b: number, c: number, seed: number, rough = 1) {
  const g = new THREE.BoxGeometry(a, b, c, Math.max(5, Math.round(a * 14)), 7, 6),
    p = g.attributes.position,
    h = V(a / 2, b / 2, c / 2);
  for (let i = 0; i < p.count; i++) {
    _v.fromBufferAttribute(p, i);
    const u = [_v.x / h.x, _v.y / h.y, _v.z / h.z].map((q) => Math.abs(q)),
      e = Math.max(0, u[0] * u[1] - 0.55) + Math.max(0, u[1] * u[2] - 0.55) + Math.max(0, u[0] * u[2] - 0.55),
      n =
        Math.sin(_v.x * 23 + seed) * Math.cos(_v.y * 27 + seed * 2) * 0.012 +
        Math.sin(_v.x * 9 + _v.z * 13 + seed * 3) * 0.012 +
        Math.sin(_v.y * 41 + _v.x * 37) * 0.005;
    const k = 1 - e * 0.13 + n * rough * 2.2;
    p.setXYZ(i, _v.x * (1 - e * 0.05), _v.y * (1 - e * 0.1) + n * rough * 0.7, _v.z * k);
  }
  g.computeVertexNormals();
  return g;
}
const wet = () => std(0x7d5f43, 0.82),
  dry = () => std(0xa98d6b, 1);

/** Pakhsa: lumps of mud slammed into a wall, one layer a day. */
export class Pakhsa extends Act {
  info: Info = {
    id: 'pakhsa',
    title: 'Raise a mud wall',
    dari: 'ساختن دیوار پخسه',
    icon: 'bricks',
    note: [
      "Lift the mud, slam it on the wall, pat it flat. One layer is a day's work, 60 afghani.",
      'گل را بالا کن، بر دیوار بزن و هموارش کن. هر پخسه کار یک روز است، ۶۰ افغانی.',
    ],
    hours: [6, 18.5],
  };
  r = 2.6;
  room: [number, number] = [3.4, 1];
  private lumps: THREE.Mesh[] = [];
  private n = 0;
  private u = 0;
  mode: 'pick' | 'lift' | 'slam' | 'pat' = 'pick';
  power = 0;
  private good = 0;
  /** set right in the middle, and whether this one was */ private best = 0;
  private hit = false;
  private miss = false;
  private tired = false;
  private sites: Spot[] = [];
  private inHand: THREE.Mesh | null = null;
  private base = 0;
  private hh = new Hands();
  private bt = 0;
  private dust: Puffs | null = null;
  static N = 6;
  static W = 0.5;
  static LIFT = 0.48;
  /** the green, and afghani for a lump right in its middle */ static LO = 0.72;
  static HI = 0.92;
  static EXTRA = 10;
  /** Two layers finish a piece of wall; the work then goes on beside it, as long as there is room. */
  find() {
    if (!this.sites.length) {
      const s = this.L.beside('pakhsa_wall', 0, 60) ?? this.L.stand('pakhsa_site', 0, 60, true),
        l = Pakhsa.N * Pakhsa.W;
      this.sites = [s];
      for (let i = 1; i < 6; i++) {
        const q = this.L.along(s, i * l);
        if (!q) break;
        this.sites.push(q);
      }
    }
    return this.sites[Math.min(this.piece, this.sites.length - 1)];
  }
  private get layers() {
    return this.L.log.pakhsa?.n ?? 0;
  }
  private get piece() {
    return Math.floor(this.layers / 2);
  }
  private get whole() {
    return this.sites.length > 0 && this.piece >= this.sites.length;
  }
  label(): Pair {
    return ['Help raise the wall, 60 afghani a layer', 'در دیوار کمک کن، هر پخسه ۶۰ افغانی'];
  }
  can() {
    return super.can() && !this.whole;
  }
  why() {
    this.spent = this.whole ? ['The wall is finished', 'دیوار خلاص شد'] : ['One layer a day, come back tomorrow', 'روز یک پخسه، صبا باز بیا'];
    return super.why();
  }
  /** The clock only runs backwards over midnight: the layer is dry. */
  private x(i: number) {
    return (Pakhsa.N / 2 - 0.5 - i) * Pakhsa.W;
  }
  build(root: THREE.Group) {
    this.n = this.good = this.best = 0;
    this.lumps = [];
    const H = Pakhsa.LIFT,
      L = Pakhsa.N * Pakhsa.W,
      M = mats(),
      dr = dry(),
      old = this.whole ? 2 : this.layers % 2,
      here = Math.min(this.piece, this.sites.length - 1);
    const wall = (X: number, Y: number, rows: number) => {
      for (let i = 0; i < 9; i++) mesh(clod(0.38 + rnd(i) * 0.08, 0.26, 0.5, i, 1.6), M.stone, X - L / 2 + 0.17 + i * (L / 8.6), Y + 0.08, 1.02, root);
      for (let k = 0; k < rows; k++)
        for (let i = 0; i < Pakhsa.N; i++) mesh(clod(Pakhsa.W * 1.06, H, 0.46, i * 3 + k * 7), dr, X + this.x(i), Y + 0.2 + H * (k + 0.5), 1.02, root);
      const h = 0.2 + H * rows;
      this.solid(X, Y + h / 2, 1.02, L / 2, h / 2, 0.24);
      return h;
    };
    for (let i = 0; i < here; i++) wall((i - here) * L, this.sites[i].y - this.spot.y, 3);
    this.base = wall(0, 0, old + 1);
    const heap = mesh(new THREE.SphereGeometry(1, 30, 16), wet(), 0, 0, 0.44, root),
      p = heap.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i),
        b = Math.max(0, p.getY(i)),
        c = p.getZ(i);
      p.setXYZ(i, a * 1.7, b * (0.17 + 0.05 * Math.sin(a * 9)) + 0.01, c * (0.24 + 0.03 * Math.sin(a * 13)));
    }
    heap.geometry.computeVertexNormals();
    const pit = mesh(new THREE.CircleGeometry(0.85, 30).rotateX(-Math.PI / 2), std(0x5f4732, 0.55), 2.9, 0.02, 0.5, root);
    pit.castShadow = false;
    void this.prop('shovel', -1.95, 0, 0.75, 0.4);
    this.inHand = mesh(clod(0.44, 0.3, 0.36, 5, 2), wet(), 0, 0, 0, root);
    this.inHand.visible = false;
    fuse(root, this.inHand);
    this.dust = new Puffs(4, 0x8a6a4a, 0.3, 0.2, 0.6, 0.3);
    root.add(this.dust.o);
    const s = this.person('man_b', 'The builder', 2.75, 0.45, -1.9);
    s.brain = () => {
      s.ts = 0;
    };
    s.act = (r, dt) => {
      this.bt += dt;
      const k = Math.sin(this.bt * 2.6);
      this.hh.crouch(0.12 + 0.12 * Math.max(0, k));
      this.hh.look = -0.5;
      this.hh.apply(r, dt);
    };
  }
  begin() {
    this.mode = 'pick';
    this.hit = false;
    this.u = 0;
    this.tired = false;
    this.at = { x: this.x(this.n), z: 0, yaw: 0 };
    this.look(
      [
        [-2.7, 1.9, -1.5],
        [2.7, 1.9, -1.5],
        [-1.4, 2.3, -2.2],
        [1.4, 2.3, -2.2],
      ],
      [0.1, 0.95, 0.8],
      50,
    );
    void this.g.ui.say(
      'The builder',
      ['Take a big lump of mud, lift it high and throw it down hard.', 'یک توته کلان گل بگیر، بالا کن و محکم بزن.'],
      undefined,
      3.4,
    );
  }
  tick(dt: number) {
    const i = this.g.input,
      N = Pakhsa.N;
    this.dust?.update(dt, false, 0.2);
    const say = (): [string, Pair] | undefined =>
      this.mode === 'pick'
        ? ['E', ['Hold to lift the mud', 'بگیر تا گل بالا شود']]
        : this.mode === 'lift'
          ? ['E', ['Let go in the green, best on the gold', 'در رنگ سبز ایلا کن']]
          : undefined;
    if (this.mode === 'pick') {
      if (!i.down('KeyE')) this.tired = false;
      if (i.down('KeyE') && !this.tired) {
        this.u += dt / 0.45;
        if (this.u >= 1) {
          this.mode = 'lift';
          this.hit = false;
          this.power = 0;
          this.u = 0;
          this.inHand!.visible = true;
          this.g.audio.play('dough_pat', { pos: this.w(this.x(this.n), 0.3, 0.4), rate: 0.7 });
        }
      } else this.u = Math.max(0, this.u - dt * 3);
    } else if (this.mode === 'lift') {
      this.power = Math.min(1, this.power + dt / 1.15);
      if (!i.down('KeyE') || this.power >= 1) {
        const late = this.power >= 1;
        this.miss = late || this.power < 0.55;
        if (this.miss) {
          this.mode = 'pick';
          this.u = 0;
          this.inHand!.visible = false;
          this.g.audio.play('sack', { pos: this.g.player.position });
          this.tired = late;
          if (late)
            this.g.ui.toast(['Too long', 'بسیار دیر'], ['Let go in the green, before your arms give way.', 'در رنگ سبز ایلا کن، پیش از آنکه دستت بماند.']);
          else this.g.ui.toast(['Too low', 'بسیار پایین'], ['Lift it higher before you let go.', 'پیش از ایلا کردن بالاتر ببرش.']);
        } else {
          this.mode = 'slam';
          this.u = 0;
        }
      }
    } else if (this.mode === 'slam') {
      this.u += dt / 0.22;
      if (this.u >= 1) {
        const nice = this.power > Pakhsa.LO && this.power < Pakhsa.HI;
        if (nice) this.good++;
        this.hit = this.perfect(this.power, this.heart(Pakhsa.LO, Pakhsa.HI));
        if (this.hit) this.best++;
        this.inHand!.visible = false;
        const o = mesh(
          clod(Pakhsa.W * 1.06, Pakhsa.LIFT, 0.47, this.n * 5 + 2, nice ? 1.2 : 2.6),
          wet(),
          this.x(this.n),
          this.base + Pakhsa.LIFT / 2,
          1.02,
          this.root!,
        );
        this.g.engine.adopt(o);
        o.rotation.z = nice ? 0 : 0.05;
        o.scale.y = 1.14;
        this.lumps.push(o);
        this.g.audio.play('dough_slap', { pos: this.w(this.x(this.n), this.base, 1), rate: 0.62, vol: 1 });
        this.dust!.o.position.set(this.x(this.n), this.base + 0.1, 0.8);
        this.dust!.update(1, true, 0.2);
        this.mode = 'pat';
        this.u = 0;
        this.L.rest(-0.5);
      }
    } else {
      const a = Math.floor(this.u * 3);
      this.u += dt / 0.85;
      const o = this.lumps[this.lumps.length - 1];
      o.scale.y = 1.14 - 0.14 * ease(this.u);
      if (Math.floor(this.u * 3) !== a && a < 2) this.g.audio.play('dough_pat', { pos: this.w(this.x(this.n), this.base + 0.4, 0.9), rate: 0.8 });
      if (this.u >= 1 && this.settle()) return;
    }
    this.at = { x: this.x(Math.min(N - 1, this.n)), z: 0, yaw: 0 };
    this.L.ui.panel(
      {
        title: ['Raise a mud wall', 'ساختن دیوار پخسه'],
        note: [`Lump ${this.n + 1} of ${N}, ${this.good} set well${this.best ? `, ${this.best} perfect` : ''}`, `زواله ${digits(this.n + 1)} از ${digits(N)}، ${digits(this.good)} خوب نشست`],
        main: say(),
        keys: [['X', ['Leave', 'برو']]],
        gauge:
          this.mode === 'lift' || this.hit
            ? {
                t: this.hit ? [`Perfect, ${Pakhsa.EXTRA} afghani extra`] : ['How high', 'چقدر بلند'],
                lo: Pakhsa.LO,
                hi: Pakhsa.HI,
                best: this.heart(Pakhsa.LO, Pakhsa.HI),
                hit: this.hit,
              }
            : undefined,
      },
      this.power,
    );
  }
  /** The lump is part of the wall. True when it was the last one. */
  private settle() {
    this.lumps[this.lumps.length - 1].scale.y = 1;
    this.u = 0;
    this.mode = 'pick';
    if (++this.n < Pakhsa.N) return false;
    this.finish();
    return true;
  }
  private finish() {
    const all = this.good >= Pakhsa.N - 1;
    this.closed = true;
    this.L.pay(60 + (all ? 20 : 0) + this.best * Pakhsa.EXTRA, all ? ['One straight layer of wall', 'یک پخسه راست'] : ['One layer of wall', 'یک پخسه دیوار']);
    this.L.done('pakhsa', this.good);
    this.L.friend('The builder', 1);
    void this.g.ui.say(
      'The builder',
      ["Good. Now it has to dry. Tomorrow we'll build the next layer.", 'خوب شد. حالا باید خشک شود. صبا پخسه دیگرش را می‌زنیم.'],
      undefined,
      3.6,
    );
    this.L.stop();
  }
  pose(_r: Rig, h: Hands) {
    const x = this.x(Math.min(Pakhsa.N - 1, this.n)),
      top = this.base + 0.36,
      m = this.mode,
      k = m === 'pick' ? ease(this.u) : m === 'lift' ? 1 : 0,
      lift = m === 'lift' ? ease(this.power * 1.15) : 0;
    const low = V(x, 0.26, 0.42),
      high = V(x, top + 0.22, 0.6),
      c = V(x, 1, 0.35);
    if (m === 'pick') {
      c.lerp(low, k);
      h.bend(0.75 * k);
      h.crouch(0.32 * k);
    } else if (m === 'lift') {
      c.copy(low)
        .lerp(V(x, 0.95, 0.36), Math.min(1, lift * 2))
        .lerp(high, Math.max(0, lift * 2 - 1));
      h.bend(0.75 * (1 - Math.min(1, lift * 1.8)));
      h.crouch(0.32 * (1 - lift));
    } else if (m === 'slam') {
      c.copy(high).lerp(V(x, top - 0.1, 0.95), ease(this.u));
      h.bend(0.25);
    } else {
      const b = Math.abs(Math.sin(this.u * Math.PI * 3));
      c.set(x, top + 0.1 + 0.16 * (1 - b), 0.92);
      h.bend(0.2);
    }
    h.stance(1);
    h.look = -0.3 + 0.2 * lift;
    const g = m === 'pat' ? 0.14 : 0.2,
      n = m === 'pat' ? DOWN : null;
    for (const s of [0, 1]) {
      const q = s ? -1 : 1;
      h.world(s, this.w(c.x + q * g, c.y - (n ? 0 : 0.03), c.z), { f: V(-q * 0.15, 0, 1), n: n ?? V(-q * 0.8, 0.6, 0), grip: n ? 0.05 : 0.25, quick: 24 });
    }
    if (this.inHand?.visible) {
      this.inHand.position.copy(c);
      this.inHand.position.y += 0.02;
    }
  }
  end() {
    if (this.inHand) this.inHand.visible = false;
    this.at = null;
    /* left while patting: the lump is on the wall already */ if (this.mode === 'pat') this.settle();
  }
  hide() {
    this.inHand = null;
    this.dust = null;
    super.hide();
  }
}

const KINDS = [
  {
    n: 'Turquoise glaze',
    c: 0x2f9d90,
    r: 0.18,
    t: ['Turquoise glaze. These were fine dishes for guests.', 'لعاب فیروزه‌ای. این ظرف‌های خوب بود، برای مهمان.'] as Pair,
  },
  { n: 'Plain red clay', c: 0xa65a3a, r: 0.95, t: ['Plain red clay. A cooking pot, black from the fire.', 'گل سرخ ساده. دیگ بود، از آتش سیاه شده.'] as Pair },
  {
    n: 'Painted lines',
    c: 0xd8c4a0,
    r: 0.8,
    t: ['Painted lines on pale clay. The painter had a steady hand.', 'خط‌های رنگه روی گل سفید. نقاشش دست خوب داشت.'] as Pair,
  },
] as const;
/** A curved piece of a pot with a broken edge. */
function shard(seed: number, kind: number) {
  const n = 9,
    R = 0.11 + rnd(seed) * 0.05,
    a = 0.75 + rnd(seed, 1) * 0.35,
    H = 0.075 + rnd(seed, 2) * 0.03,
    g = new THREE.CylinderGeometry(R, R * 0.86, H, n, 5, true, -a / 2, a),
    p = g.attributes.position,
    c = new Float32Array(p.count * 3),
    base = new THREE.Color(KINDS[kind].c),
    band = new THREE.Color(0x3b2a20);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      y = p.getY(i);
    const z = p.getZ(i),
      e = Math.abs(y) > H * 0.49 || Math.abs(Math.atan2(x, z)) > a * 0.49;
    if (e) {
      y *= 0.8 + rnd(i, seed) * 0.35;
      x *= 0.85 + rnd(i, seed + 4) * 0.25;
    }
    p.setXYZ(i, x, y, z - R);
    const q = base.clone().offsetHSL(0, 0, (rnd(i, seed + 9) - 0.5) * 0.05);
    if (kind === 2 && (Math.abs(y - H * 0.16) < H * 0.09 || Math.abs(y + H * 0.2) < H * 0.05)) q.copy(band);
    if (kind === 1 && y < -H * 0.2) q.lerp(band, 0.55);
    q.toArray(c, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.rotateX(-Math.PI / 2 + 0.05);
  g.computeVertexNormals();
  return g;
}
/** Sort finds with the archaeologist. */
export class Sorting extends Act {
  info: Info = {
    id: 'sorting',
    title: 'Sort old pottery',
    dari: 'جدا کردن سفال‌های کهنه',
    icon: 'sherd',
    note: [
      'Help the archaeologist put nine sherds in the right trays. 70 afghani.',
      'با باستان‌شناس کمک کن که نه توته سفال را در پتنوس درستش بماند. ۷۰ افغانی.',
    ],
    hours: [8, 17],
  };
  private bits: { m: THREE.Mesh; k: number; at: 'heap' | 'hand' | 'tray' }[] = [];
  private i = 0;
  tray = 1;
  private u = 0;
  mode: 'take' | 'look' | 'put' | 'back' = 'take';
  private wrong = 0;
  private n = [0, 0, 0];
  protected spent: Pair = ['All sorted. The next box will be dug up tomorrow', 'همه جدا شد. صندوق دیگر صبا از زمین می‌برآید'];
  private hh = new Hands();
  private bt = 0;
  static X = [0.62, 0, -0.62];
  find() {
    return this.L.stand('sherd_table', -340, 105, true);
  }
  label(): Pair {
    return ['Help sort the pottery', 'در جدا کردن سفال کمک کن'];
  }
  get kind() {
    return this.bits[this.i]?.k ?? -1;
  }
  build(root: THREE.Group) {
    const M = mats();
    mesh(box(2.2, 0.045, 0.8), M.wood, 0, 0.76, 0.78, root);
    for (const x of [-1, 1]) for (const z of [0.44, 1.12]) mesh(box(0.06, 0.76, 0.06), M.wood, x * 1.02, 0.38, z, root);
    mesh(box(1.9, 0.006, 0.7), M.cloth, 0, 0.787, 0.78, root).castShadow = false;
    this.solid(0, 0.4, 0.78, 1.1, 0.42, 0.4);
    const tr = std(0x6b7d84, 0.6),
      pm = KINDS.map((_, i) => this.mat(i));
    KINDS.forEach((k, i) => {
      const x = Sorting.X[i];
      mesh(box(0.46, 0.012, 0.34), tr, x, 0.796, 0.98, root);
      for (const [a, b, w, d] of [
        [0, 0.17, 0.46, 0.012],
        [0, -0.17, 0.46, 0.012],
        [0.23, 0, 0.012, 0.34],
        [-0.23, 0, 0.012, 0.34],
      ])
        mesh(box(w, 0.05, d), tr, x + a, 0.815, 0.98 + b, root);
      const s = mesh(shard(90 + i, i), pm[i], x + 0.13, 0.83, 1.06, root);
      s.rotation.set(0.2, i, 0);
    });
    mesh(rod(0.012, 0.3), M.wood, -0.95, 0.8, 0.62, root).rotation.z = 1.5;
    const br = mesh(rod(0.02, 0.05), M.cloth, -0.8, 0.805, 0.63, root);
    br.rotation.z = 1.5;
    fuse(root);
    this.fill(root);
    const s = this.person('woman_a', 'The archaeologist', 0.35, 1.62);
    s.brain = () => {
      s.ts = 0;
    };
    s.act = (r, dt) => {
      this.bt += dt;
      this.hh.look = -0.35;
      for (const q of [0, 1])
        this.hh.world(q, this.w(0.35 + (q ? 0.12 : -0.12), 0.84 + 0.015 * Math.sin(this.bt * 2 + q), 1.2), {
          f: V(q ? 0.3 : -0.3, -0.2, 1),
          n: DOWN,
          grip: 0.3,
        });
      this.hh.apply(r, dt);
    };
  }
  private mat(k: number) {
    return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: KINDS[k].r, side: THREE.DoubleSide });
  }
  private fill(root: THREE.Group) {
    for (const b of this.bits) b.m.removeFromParent();
    const order = [0, 1, 2, 0, 1, 2, 0, 1, 2].map((k, i) => ({ k, r: Math.random(), i })).sort((a, b) => a.r - b.r);
    this.bits = order.map((o, i) => {
      const m = mesh(shard(o.i * 7 + 3, o.k), this.mat(o.k), (rnd(i) - 0.5) * 0.4, 0.81 + (i % 3) * 0.012, 0.55 + (rnd(i, 5) - 0.5) * 0.16, root);
      m.rotation.y = rnd(i, 7) * 6;
      return { m, k: o.k, at: 'heap' as const };
    });
  }
  begin() {
    if (this.bits.some((b) => b.at !== 'heap')) this.fill(this.root!);
    this.i = 0;
    this.n = [0, 0, 0];
    this.wrong = 0;
    this.mode = 'take';
    this.u = 0;
    this.tray = 1;
    for (const b of this.bits) this.g.engine.adopt(b.m);
    this.look(
      [
        [-0.95, 2.15, 0.1],
        [0.95, 2.15, 0.1],
      ],
      [0.05, 0.8, 0.82],
      56,
    );
    void this.g.ui.say(
      'The archaeologist',
      [
        'Look at each piece and put it in the tray with the same kind. And please, nothing goes into your pocket.',
        'هر توته را سیل کن و در پتنوس همرنگ خودش بمان. و لطفاً، هیچ چیز در جیب نرود.',
      ],
      undefined,
      4,
    );
  }
  tick(dt: number) {
    const i = this.g.input,
      b = this.bits[this.i];
    if (this.mode === 'take') {
      this.u += dt / 0.55;
      if (this.u >= 0.6 && b.at === 'heap') {
        b.at = 'hand';
        this.g.audio.play('sherd', { pos: this.w(0, 0.8, 0.6), vol: 0.6 });
      }
      if (this.u >= 1) {
        this.mode = 'look';
        this.u = 0;
      }
    } else if (this.mode === 'look') {
      this.u += dt;
      if (i.pressed('KeyA') || i.pressed('ArrowLeft')) this.tray = Math.max(0, this.tray - 1);
      if (i.pressed('KeyD') || i.pressed('ArrowRight')) this.tray = Math.min(2, this.tray + 1);
      if (i.pressed('KeyE')) {
        this.mode = 'put';
        this.u = 0;
      }
    } else if (this.mode === 'put') {
      this.u += dt / 0.5;
      if (this.u >= 1) {
        if (this.tray === b.k) {
          const c = this.n[b.k]++;
          b.at = 'tray';
          b.m.position.set(Sorting.X[b.k] - 0.13 + (c % 3) * 0.1, 0.82 + Math.floor(c / 3) * 0.02, 0.9 + (c % 2) * 0.09);
          b.m.rotation.set(0, rnd(c, b.k) * 6, 0);
          this.g.audio.play('sherd', { pos: this.w(Sorting.X[b.k], 0.8, 0.9) });
          if (this.n[b.k] === 1) void this.g.ui.say('The archaeologist', KINDS[b.k].t, undefined, 3);
          this.i++;
          this.u = 0;
          this.mode = 'take';
          if (this.i >= this.bits.length) {
            this.finish();
            return;
          }
        } else {
          this.wrong++;
          this.mode = 'back';
          this.u = 0;
          void this.g.ui.say(
            'The archaeologist',
            (
              [
                ['Not that tray. Look at the piece again.', 'در آن پتنوس نی. توته را یک بار دیگر سیل کن.'],
                ['No. Compare it with the pieces in the tray.', 'نی. با توته‌هایی که در پتنوس است برابرش کن.'],
              ] as Pair[]
            )[this.wrong % 2],
            undefined,
            2.4,
          );
        }
      }
    } else {
      this.u += dt / 0.45;
      if (this.u >= 1) {
        this.mode = 'look';
        this.u = 0;
      }
    }
    this.L.ui.panel({
      title: ['Sort old pottery', 'جدا کردن سفال‌های کهنه'],
      note: [`Sherd ${Math.min(9, this.i + 1)} of 9`, `توته ${digits(Math.min(9, this.i + 1))} از ۹`],
      main: this.mode === 'look' ? ['E', ['Put it in this tray', 'در همین پتنوس بمان']] : undefined,
      rows: KINDS.map((k, q) => ({ t: k.n, r: String(this.n[q]) })),
      sel: this.tray,
      keys: [
        ['A D', ['Choose a tray', 'پتنوس را انتخاب کن']],
        ['X', ['Leave', 'برو']],
      ],
    });
  }
  private finish() {
    this.closed = true;
    const p = this.wrong ? 70 : 100;
    this.L.pay(p, this.wrong ? ['Nine sherds sorted', 'نه توته جدا شد'] : ['Nine sherds, not one mistake', 'نه توته، بی یک غلطی']);
    this.L.done('sorting', 9 - Math.min(9, this.wrong));
    this.L.friend('The archaeologist', 1);
    void this.g.ui.say(
      'The archaeologist',
      ['Well done. Now we can see what people here used in their kitchens.', 'آفرین. حالا معلوم می‌شود مردم اینجا در آشپزخانه چی داشتند.'],
      undefined,
      3.6,
    );
    this.L.stop();
  }
  pose(_r: Rig, h: Hands) {
    const b = this.bits[this.i],
      X = Sorting.X[this.tray],
      heap = b ? _w.copy(b.at === 'heap' ? b.m.position : V(0, 0.82, 0.55)).clone() : V(0, 0.82, 0.55),
      look = V(X * 0.35 - 0.08, 1.2, 0.42),
      over = V(X, 0.9, 0.9);
    const p =
      this.mode === 'take'
        ? this.u < 0.6
          ? V(-0.25, 1, 0.35).lerp(heap, ease(this.u / 0.6))
          : heap.lerp(look, ease((this.u - 0.6) / 0.4))
        : this.mode === 'look'
          ? look
          : this.mode === 'put'
            ? look.lerp(over, ease(this.u))
            : over.lerp(look, ease(this.u));
    h.look = -0.42;
    h.bend(0.16);
    h.world(1, this.w(p.x - 0.03, p.y + 0.02, p.z - 0.04), { f: V(0.35, 0.1, 0.9), n: V(0.2, this.mode === 'look' ? 0.5 : -0.8, 0.3), grip: 0.45, quick: 18 });
    h.world(0, this.w(0.34, 0.84, 0.5), { f: V(-0.2, -0.1, 1), n: DOWN, grip: 0.15 });
    if (b && b.at === 'hand') {
      b.m.position.copy(p);
      b.m.rotation.set(-0.9 + 0.3 * Math.sin(this.u * 1.6), 0.4 * Math.sin(this.u * 1.1), 0);
    }
  }
  end() {
    const b = this.bits[this.i];
    if (b?.at === 'hand') {
      b.at = 'heap';
      b.m.position.set(0, 0.82, 0.55);
      b.m.rotation.set(0, 0, 0);
    }
  }
  hide() {
    this.bits = [];
    this.i = 0;
    super.hide();
  }
}

const YARN = [
    { n: 'Red', fa: 'سرخ', c: '#8f2f24' },
    { n: 'White', fa: 'سفید', c: '#e2d6ba' },
    { n: 'Blue', fa: 'آبی', c: '#26406e' },
  ] as const,
  ROW = 8;
/** A small carpet with stepped diamonds, one block of colour at a time. */
const CARD = [
  [0, 0, 0, 1, 1, 0, 0, 0],
  [0, 0, 1, 2, 2, 1, 0, 0],
  [0, 1, 2, 0, 0, 2, 1, 0],
  [0, 0, 1, 2, 2, 1, 0, 0],
];
export class Loom extends Act {
  info: Info = {
    id: 'loom',
    title: 'Weave a carpet',
    dari: 'قالین‌بافی',
    icon: 'loom',
    note: ['Tie the right colour, row by row, and beat it down. 25 afghani a row.', 'رنگ درست را گره بزن، قطار به قطار، و محکمش بکوب. هر قطار ۲۵ افغانی.'],
    hours: [8, 18.5],
  };
  room: [number, number] = [2, 0.9];
  row = 0;
  col = 0;
  private u = -1;
  private pick = 0;
  private beat = -1;
  private wrong = 0;
  private made = 0;
  private x2: CanvasRenderingContext2D | null = null;
  private tex: THREE.CanvasTexture | null = null;
  private balls: THREE.Mesh[] = [];
  private comb: THREE.Object3D | null = null;
  protected spent: Pair = ['Enough knots for today, come back tomorrow', 'برای امروز گره بس است، صبا باز بیا'];
  /** rows paid today: leaving and coming back does not begin a new day */ private today = 0;
  private yarn: THREE.Mesh | null = null;
  static B = 14;
  find() {
    return this.L.stand('loom_place', 300, -262, true);
  }
  label(): Pair {
    return ['Weave four rows of the carpet', 'چهار قطار قالین بباف'];
  }
  get want() {
    return CARD[this.row]?.[this.col] ?? -1;
  }
  private y(r: number) {
    return 0.36 + r * 0.055;
  }
  build(root: THREE.Group) {
    this.row = this.col = 0;
    const M = mats();
    for (const s of [-1, 1]) {
      mesh(rod(0.045, 1.75, 12), M.wood, s * 0.72, 0.87, 0.72, root);
      mesh(box(0.1, 0.07, 0.6), M.wood, s * 0.72, 0.035, 0.72, root);
    }
    for (const y of [0.22, 1.55]) mesh(rod(0.05, 1.5, 14).rotateZ(Math.PI / 2), M.wood, 0, y, 0.72, root);
    const w = new THREE.InstancedMesh(rod(0.0016, 1.3, 4), std(0xe8dfca, 0.9), 72);
    for (let i = 0; i < 72; i++) {
      _o.position.set(-0.6 + (i / 71) * 1.2, 0.88, 0.705 + (i & 1) * 0.02);
      _o.rotation.set(0, 0, 0);
      _o.scale.setScalar(1);
      _o.updateMatrix();
      w.setMatrixAt(i, _o.matrix);
    }
    root.add(w);
    this.solid(0, 0.85, 0.72, 0.8, 0.85, 0.12);
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    this.x2 = c.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    for (let r = -3; r < 4; r++) for (let k = 0; k < ROW; k++) if (r < 0) this.block(r, k, CARD[(r + 8) % 4][k]);
    const cl = mesh(
      new THREE.PlaneGeometry(1.2, 0.6),
      new THREE.MeshStandardMaterial({ map: this.tex, bumpMap: this.tex, bumpScale: 0.6, roughness: 1, alphaTest: 0.5, side: THREE.DoubleSide }),
      0,
      0.46,
      0.692,
      root,
    );
    cl.rotation.y = Math.PI;
    cl.castShadow = false;
    {
      const q = document.createElement('canvas');
      q.width = 256;
      q.height = 160;
      const x = q.getContext('2d')!;
      x.fillStyle = '#efe6d0';
      x.fillRect(0, 0, 256, 160);
      CARD.forEach((r, j) =>
        r.forEach((v, k) => {
          x.fillStyle = YARN[v].c;
          x.fillRect(16 + k * 28, 126 - j * 28 - 6, 27, 27);
        }),
      );
      const t = new THREE.CanvasTexture(q);
      t.userData.own = true;
      t.colorSpace = THREE.SRGBColorSpace;
      const m = mesh(
        new THREE.PlaneGeometry(0.34, 0.21),
        new THREE.MeshStandardMaterial({ map: t, roughness: 1, side: THREE.DoubleSide }),
        -0.45,
        1.3,
        0.66,
        root,
      );
      m.rotation.y = Math.PI;
    }
    fuse(root);
    this.balls = YARN.map((q, i) =>
      mesh(new THREE.SphereGeometry(0.075, 20, 14), new THREE.MeshStandardMaterial({ color: q.c, roughness: 1 }), 0.42 - i * 0.17, 1.63, 0.7, root),
    );
    this.yarn = mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 0, 0, 0, root);
    this.yarn.visible = false;
    const cb = (this.comb = new THREE.Group());
    mesh(box(0.15, 0.05, 0.02), M.iron, 0, 0, 0, cb);
    mesh(rod(0.014, 0.16), M.wood, 0, 0.09, 0, cb);
    cb.position.set(-0.55, 0.05, 0.42);
    cb.rotation.x = 1.5;
    root.add(cb);
    const s = this.person('woman_c', 'The weaver', -1.05, 0.25, 0.9, 'sit_ground');
    s.brain = () => {
      s.ts = 0;
    };
  }
  /** Rows of knots: every colour block is four by three knots. */
  private block(r: number, k: number, v: number) {
    const x = this.x2!,
      W = 64,
      H = 256 * (0.055 / 0.6),
      X = k * W,
      Y = 256 * (1 - (0.36 - 0.16 + r * 0.055) / 0.6) - H;
    for (let a = 0; a < 8; a++)
      for (let b = 0; b < 4; b++) {
        x.fillStyle = YARN[v].c;
        x.fillRect(X + a * 8, Y + (b * H) / 4, 8, H / 4 + 0.6);
        x.fillStyle = `rgba(0,0,0,${0.1 + rnd(a + k * 8, b + r * 4) * 0.16})`;
        x.fillRect(X + a * 8 + 6, Y + (b * H) / 4, 2, H / 4);
        x.fillRect(X + a * 8, Y + (b * H) / 4 + H / 4 - 1.4, 8, 1.4);
      }
    this.tex!.needsUpdate = true;
  }
  protected newDay() {
    this.today = 0;
    super.newDay();
  }
  begin() {
    if (this.row >= 4) {
      this.row = this.col = 0;
      this.x2!.clearRect(0, 0, 512, 256);
      for (let r = -3; r < 0; r++) for (let k = 0; k < ROW; k++) this.block(r, k, CARD[(r + 8) % 4][k]);
    }
    this.u = this.beat = -1;
    this.wrong = this.made = 0;
    void this.g.player.play('sit_ground', { loop: true });
    this.look(
      [
        [0.75, 1.45, -1.05],
        [-0.75, 1.45, -1.05],
      ],
      [-0.05, 0.75, 0.7],
      46,
    );
    void this.g.ui.say(
      'The weaver',
      ['Look at the pattern on the card and tie the same colours.', 'نقش روی کارت را ببین و همو رنگ‌ها را گره بزن.'],
      undefined,
      3,
    );
  }
  tick(dt: number) {
    const i = this.g.input;
    if (this.beat >= 0) {
      const o = Math.floor(this.beat * 3);
      this.beat += dt / 1;
      if (Math.floor(this.beat * 3) !== o) this.g.audio.play('hammer_one', { pos: this.w(0, 0.5, 0.7), vol: 0.35, rate: 1.4 });
      if (this.beat >= 1) {
        this.beat = -1;
        this.made += 25;
        this.L.pay(25, ['One row of the carpet', 'یک قطار قالین']);
        this.row++;
        this.today++;
        this.col = 0;
        if (this.today >= 4) {
          this.closed = true;
          this.L.done('loom', Math.max(0, 32 - this.wrong));
          this.L.friend('The weaver', 1);
          void this.g.ui.say('The weaver', ['Good work. Only a few thousand rows to go!', 'کارت خوب بود. فقط چند هزار قطار دیگر مانده!'], undefined, 3);
          this.L.stop();
          return;
        }
      }
    } else if (this.u >= 0) {
      this.u += dt / 0.42;
      if (this.u >= 0.75 && this.pick >= 0) {
        this.block(this.row, this.col, this.pick);
        this.pick = -1;
        this.g.audio.play('snips', { pos: this.w(0, 0.6, 0.7), vol: 0.35 });
      }
      if (this.u >= 1) {
        this.u = -1;
        if (++this.col > ROW - 1) this.col = ROW;
      }
    } else if (this.col >= ROW) {
      if (i.pressed('KeyE')) this.beat = 0;
    } else {
      const k = i.pressed('KeyA') || i.pressed('Digit1') ? 0 : i.pressed('KeyS') || i.pressed('Digit2') ? 1 : i.pressed('KeyD') || i.pressed('Digit3') ? 2 : -1;
      if (k >= 0) {
        if (k === this.want) {
          this.pick = k;
          this.u = 0;
        } else {
          this.wrong++;
          this.g.audio.play('ui_fail', { vol: 0.4 });
          void this.g.ui.say(
            'The weaver',
            [`Look at the card. Next is ${YARN[this.want].n.toLowerCase()}.`, `کارت را ببین. حالا رنگ ${YARN[this.want].fa} است.`],
            undefined,
            1.8,
          );
        }
      }
    }
    const at = this.col >= ROW;
    this.L.ui.panel(
      {
        title: ['Weave a carpet', 'قالین‌بافی'],
        note: [
          `Row ${Math.min(4, this.today + 1)} of 4, ${this.made} afghani earned`,
          `قطار ${digits(Math.min(4, this.today + 1))} از ۴، ${digits(this.made)} افغانی گرفتی`,
        ],
        main: at
          ? ['E', ['Beat the row down', 'قطار را بکوب']]
          : [
              'A S D'.split(' ')[Math.max(0, this.want)],
              [`Tie ${YARN[Math.max(0, this.want)].n.toLowerCase()}`, `${YARN[Math.max(0, this.want)].fa} را گره بزن`],
            ],
        rows: YARN.map((q, k) => ({ t: q.n, r: 'ASD'[k] })),
        sel: at ? undefined : this.want,
        keys: [['X', ['Get up', 'بخیز']]],
        gauge: { t: ['This row', 'همین قطار'], lo: 0.97, hi: 1 },
      },
      this.col / ROW,
    );
  }
  pose(_r: Rig, h: Hands) {
    const x = 0.6 - (Math.min(ROW - 1, this.col) + 0.5) * 0.15,
      y = this.y(this.row);
    h.look = -0.12;
    h.bend(0.22);
    if (this.beat >= 0) {
      const s = Math.abs(Math.sin(this.beat * Math.PI * 3)),
        X = 0.4 - this.beat * 0.8;
      h.world(1, this.w(X, y + 0.2 + 0.16 * s, 0.6), { f: V(0, 0.2, 1), n: V(1, 0, 0), grip: 0.9, quick: 30 });
      h.world(0, this.w(0.3, y + 0.02, 0.62), { f: V(-0.3, 0.3, 1), n: V(0, 0, 1), grip: 0.1 });
      this.comb!.position.set(X, y + 0.08 + 0.16 * s, 0.655);
      this.comb!.rotation.set(0, 0, 0);
      return;
    }
    const k = this.u < 0 ? 0 : this.u < 0.5 ? this.u * 2 : 1,
      b = this.balls[Math.max(0, this.want)]?.position ?? V(0.4, 1.6, 0.7),
      t = V(x - 0.03, y + 0.08, 0.63);
    const p = V(x - 0.1, y + 0.25, 0.55);
    if (this.u >= 0) p.lerp(t, ease(k));
    else p.y += 0.02 * Math.sin(this.g.time * 3);
    h.world(1, this.w(p.x, p.y, p.z), { f: V(0.15, 0.2, 1), n: V(0.6, -0.4, 0.2), grip: 0.6, quick: 26 });
    h.world(0, this.w(x + 0.12, y + 0.1 + 0.03 * Math.sin(this.u * 6), 0.6), { f: V(-0.4, 0.2, 1), n: V(-0.5, -0.4, 0.3), grip: 0.55, quick: 26 });
    if (this.yarn) {
      this.yarn.visible = this.u >= 0;
      if (this.yarn.visible) {
        const a = V(p.x, p.y, p.z + 0.06),
          q = V(b.x, b.y - 0.07, b.z - 0.03),
          l = a.distanceTo(q);
        this.yarn.position.copy(a).add(q).multiplyScalar(0.5);
        this.yarn.scale.y = l;
        this.yarn.quaternion.setFromUnitVectors(V(0, 1, 0), q.sub(a).normalize());
        (this.yarn.material as THREE.MeshStandardMaterial).color.copy(
          (this.balls[Math.max(0, this.pick < 0 ? this.want : this.pick)].material as THREE.MeshStandardMaterial).color,
        );
      }
    }
  }
  end() {
    if (this.yarn) this.yarn.visible = false;
    if (this.comb) {
      this.comb.position.set(-0.55, 0.05, 0.42);
      this.comb.rotation.x = 1.5;
    }
  }
  hide() {
    this.tex?.dispose();
    this.tex = null;
    this.x2 = null;
    this.balls = [];
    this.comb = this.yarn = null;
    super.hide();
  }
}

/** Find the hole in a bicycle tube, patch it, pump it up. */
export class Tyre extends Act {
  info: Info = {
    id: 'tyre',
    title: 'Mend a tyre',
    dari: 'ترمیم تایر',
    icon: 'tyre',
    note: [
      'Turn the tube in the water, look for bubbles, patch the hole, pump it up. 45 afghani.',
      'تیوب را در آب دور بده، پوقانه‌ها را ببین، سوراخ را پینه کن و بادش بده. ۴۵ افغانی.',
    ],
    hours: [7, 19],
  };
  room: [number, number] = [2.2, 0.8];
  mode: 'find' | 'glue' | 'patch' | 'pump' = 'find';
  turn = 0;
  hole = 1;
  private v = 0;
  private u = 0;
  air = 0;
  private stroke = -1;
  private tube: THREE.Group | null = null;
  private dot: THREE.Mesh | null = null;
  private bub: Puffs | null = null;
  private pump: THREE.Group | null = null;
  private rodM: THREE.Object3D | null = null;
  private pin: THREE.Mesh | null = null;
  protected spent: Pair = ['No more flat tyres today, come back tomorrow', 'امروز دیگر تایر پنچر نیست، صبا باز بیا'];
  private today = 0;
  static DAY = 3;
  private sound = 0;
  static Y = 0.62;
  find() {
    return this.L.stand('tyre_bench', 742, -268, true);
  }
  label(): Pair {
    return ['Mend a flat tyre, 45 afghani', 'تایر پنچر را جور کن، ۴۵ افغانی'];
  }
  /** Angle of the hole from the water, 0 when it is under. */ get off() {
    return Math.atan2(Math.sin(this.turn + this.hole), Math.cos(this.turn + this.hole));
  }
  build(root: THREE.Group) {
    this.hole = 1 + Math.random() * 4.2;
    const M = mats();
    mesh(
      lathe(
        [
          [0, 0.02],
          [0.4, 0.02],
          [0.46, 0.3],
          [0.475, 0.3],
          [0.485, 0.29],
          [0.42, 0],
        ],
        40,
      ),
      std(0x39424a, 0.5, { metalness: 0.4, side: THREE.DoubleSide }),
      0,
      0,
      0.66,
      root,
    );
    const wt = mesh(new THREE.CircleGeometry(0.45, 40).rotateX(-Math.PI / 2), std(0x55707a, 0.12, { transparent: true, opacity: 0.82 }), 0, 0.25, 0.66, root);
    wt.castShadow = false;
    this.solid(0, 0.15, 0.66, 0.46, 0.15, 0.46);
    this.tube = new THREE.Group();
    this.tube.position.set(0, Tyre.Y, 0.66);
    mesh(new THREE.TorusGeometry(0.31, 0.022, 12, 60), std(0x23221f, 0.7), 0, 0, 0, this.tube);
    const vv = mesh(rod(0.005, 0.045), M.steel, 0, 0.27, 0, this.tube);
    void vv;
    this.dot = mesh(box(0.055, 0.004, 0.036), std(0xb5472c, 0.8), 0, 0, 0, this.tube);
    this.dot.visible = false;
    root.add(this.tube);
    this.bub = new Puffs(8, 0xeaf4f6, 0.03, 0.35, 0.5, 0.9);
    this.bub.o.position.set(0, 0.26, 0.6);
    root.add(this.bub.o);
    const p = (this.pump = new THREE.Group());
    p.position.set(-0.62, 0, 0.42);
    mesh(rod(0.022, 0.52, 14), std(0x3b6a9a, 0.5, { metalness: 0.3 }), 0, 0.28, 0, p);
    mesh(box(0.2, 0.02, 0.07), M.iron, 0, 0.01, 0, p);
    const rr = (this.rodM = new THREE.Group());
    mesh(rod(0.006, 0.42), M.steel, 0, -0.18, 0, rr);
    mesh(rod(0.016, 0.26).rotateZ(Math.PI / 2), M.wood, 0, 0.03, 0, rr);
    rr.position.y = 0.62;
    p.add(rr);
    const g = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 24).rotateX(Math.PI / 2), std(0xeae6da, 0.5), 0.0, 0.16, -0.035, p);
    void g;
    this.pin = mesh(box(0.004, 0.034, 0.003), std(0xb02a1c), 0, 0.16, -0.048, p);
    root.add(p);
    fuse(this.tube, this.dot);
    fuse(p, this.pin);
    void this.prop('bicycle', 1.35, 0, 1.25, 1.1);
    void this.prop('tyre_stack', -1.5, 0, 1.4);
    const s = this.person('man_a', 'The mechanic', 1.25, 0.35, -1.2);
    s.brain = () => {
      s.ts = 0;
    };
  }
  protected newDay() {
    this.today = 0;
    super.newDay();
  }
  begin() {
    this.hole = 1 + Math.random() * 4.2;
    this.turn = 0;
    this.mode = 'find';
    this.u = 0;
    this.air = 0;
    this.stroke = -1;
    this.v = 0;
    if (this.dot) this.dot.visible = false;
    this.look(
      [
        [1.15, 1.7, -0.55],
        [-1.15, 1.7, -0.55],
        [0.7, 1.75, -1.05],
      ],
      [-0.08, 0.55, 0.62],
      48,
    );
    void this.g.ui.say(
      'The mechanic',
      ['Turn the tube slowly through the water. Bubbles will come out where the hole is.', 'تیوب را آهسته در آب دور بده. از سوراخش پوقانه بالا می‌شود.'],
      undefined,
      3.2,
    );
  }
  tick(dt: number) {
    const i = this.g.input,
      m = this.mode;
    if (m === 'find') {
      const d = (i.down('KeyD') || i.down('ArrowRight') ? 1 : 0) - (i.down('KeyA') || i.down('ArrowLeft') ? 1 : 0);
      this.v += (d * 1.1 - this.v) * (1 - Math.exp(-8 * dt));
      this.turn += this.v * dt;
      const near = Math.abs(this.off) < 0.42;
      this.bub!.update(dt, near, 0.05);
      this.sound -= dt;
      if (near && this.sound <= 0) {
        this.sound = 0.4;
        this.g.audio.play('sip', { pos: this.w(0, 0.3, 0.6), vol: 0.35, rate: 1.7 });
      }
      if (i.pressed('KeyE')) {
        if (Math.abs(this.off) < 0.3) {
          this.mode = 'glue';
          this.u = 0;
          const a = -Math.PI / 2 + this.off - this.turn;
          this.dot!.position.set(Math.cos(a) * 0.333, Math.sin(a) * 0.333, 0);
          this.dot!.rotation.z = a - Math.PI / 2;
          this.g.ui.toast(['Found it', 'یافتی‌اش'], ['Dry it, rub it, then glue.', 'خشکش کن، بسابش، باز سرش بزن.']);
        } else void this.g.ui.say('The mechanic', ['No bubbles there. Keep turning.', 'آنجا پوقانه نیست. باز هم دور بده.'], undefined, 1.8);
      }
    } else {
      this.bub!.update(dt, false, 0.05);
      if (m === 'glue' || m === 'patch') {
        if (i.down('KeyE')) {
          const o = Math.floor(this.u * 4);
          this.u += dt / 1.8;
          if (Math.floor(this.u * 4) !== o) this.g.audio.play(m === 'glue' ? 'cloth' : 'dough_pat', { pos: this.w(0, 0.8, 0.5), vol: 0.5 });
          if (m === 'patch' && this.u > 0.15) this.dot!.visible = true;
          if (this.u >= 1) {
            this.u = 0;
            this.mode = m === 'glue' ? 'patch' : 'pump';
            if (m === 'patch')
              this.look(
                [
                  [-1.75, 1.6, -0.75],
                  [-1.2, 1.7, -1.1],
                  [0.7, 1.75, -1.05],
                ],
                [-0.42, 0.7, 0.45],
                46,
              );
          }
        }
      } else {
        if (this.stroke < 0) {
          if (i.pressed('KeyE')) {
            this.stroke = 0;
            this.g.audio.play('steam', { pos: this.w(-0.6, 0.4, 0.4), vol: 0.25, rate: 1.5 });
          } else if (this.air > 0.72 && i.pressed('KeyQ')) {
            this.finish();
            return;
          }
        } else {
          this.stroke += dt / 0.55;
          if (this.stroke >= 1) {
            this.stroke = -1;
            this.air = Math.min(1, this.air + 0.13);
            if (this.air > 0.95) {
              this.air = 0.5;
              this.g.audio.play('steam', { pos: this.w(0, 0.6, 0.6), vol: 0.7 });
              void this.g.ui.say(
                'The mechanic',
                ["Too much air! I'll let some out before it bursts.", 'هوایش زیاد شد! یک کمی کشیدم که نترکد.'],
                undefined,
                2.4,
              );
            }
          }
        }
      }
    }
    this.tube!.rotation.z = this.turn;
    const s = 1 + 0.35 * this.air;
    void s;
    if (this.pin) this.pin.rotation.z = 1.9 - 3.8 * this.air;
    const T: Record<string, [string, Pair]> = {
      find: ['E', ['Mark the hole at the bubbles', 'سوراخ را پیش پوقانه‌ها نشانی کن']],
      glue: ['E', ['Hold to rub and glue', 'بگیر تا سابیده و سرش شود']],
      patch: ['E', ['Hold to press the patch', 'بگیر و پینه را فشار بده']],
      pump: this.air > 0.72 ? ['Q', ['Hard enough, finish', 'سخت شد، بس کن']] : ['E', ['Pump', 'باد بده']],
    };
    this.L.ui.panel(
      {
        title: ['Mend a tyre', 'پنچرگیری'],
        note: (
          {
            find: ['Find the hole', 'سوراخ را پیدا کن'],
            glue: ['Dry, rub, glue', 'خشک کن، بساب، سرش بزن'],
            patch: ['Press the patch on', 'پینه را فشار بده'],
            pump: ['Pump until the needle is in the green', 'باد بده تا عقربه در رنگ سبز برسد'],
          } as Record<string, Pair>
        )[this.mode],
        main: T[this.mode],
        keys:
          this.mode === 'find'
            ? [
                ['A D', ['Turn the tube', 'تیوب را دور بده']],
                ['X', ['Leave', 'برو']],
              ]
            : [['X', ['Leave', 'برو']]],
        gauge:
          this.mode === 'find'
            ? undefined
            : this.mode === 'pump'
              ? { t: ['Air', 'باد'], lo: 0.72, hi: 0.95 }
              : { t: this.mode === 'glue' ? ['Glue', 'سرش'] : ['Patch', 'پینه'], lo: 0.95, hi: 1 },
      },
      this.mode === 'pump' ? this.air : this.u,
    );
  }
  private finish() {
    if (++this.today >= Tyre.DAY) this.closed = true;
    this.L.pay(45, ['One tyre mended', 'یک تایر جور شد']);
    this.L.done('tyre');
    this.L.friend('The mechanic', 1);
    void this.g.ui.say('The mechanic', ['It holds air. Good work.', 'هوا را نگاه کرد. کارت خوب بود.'], undefined, 3);
    this.L.stop();
  }
  pose(_r: Rig, h: Hands) {
    h.look = -0.45;
    if (this.mode === 'pump') {
      const k = this.stroke < 0 ? 0 : Math.sin(this.stroke * Math.PI),
        y = 0.64 - 0.3 * k + 0.03;
      this.rodM!.position.y = y - 0.03;
      h.bend(0.45 + 0.25 * k);
      h.crouch(0.2 * k);
      for (const s of [0, 1]) h.world(s, this.w(-0.62 + (s ? -0.09 : 0.09), y + 0.04, 0.42), { f: V(0, -0.2, 1), n: DOWN, grip: 0.95, quick: 30 });
      return;
    }
    h.bend(0.35);
    if (this.mode === 'find') {
      const a = (((this.turn % 0.9) + 0.9) % 0.9) - 0.45;
      for (const s of [0, 1]) {
        const q = (s ? Math.PI : 0) + (s ? a : a) * 0.8 + (s ? -0.25 : 0.25);
        h.world(s, this.w(Math.cos(q) * 0.33, Tyre.Y + Math.sin(q) * 0.33, 0.62), {
          f: V(s ? 0.3 : -0.3, -0.3, 0.9),
          n: V(s ? 1 : -1, 0, 0),
          grip: 0.8,
          quick: 22,
        });
      }
      return;
    }
    const d = _w.copy(this.dot!.position).applyAxisAngle(FWD, this.turn),
      rub = this.g.input.down('KeyE') ? Math.sin(this.u * 40) * 0.02 : 0;
    h.world(1, this.w(d.x + rub, Tyre.Y + d.y + 0.03, 0.64), { f: V(0.2, -0.3, 1), n: V(0, 1, 0), grip: 0.4, quick: 30 });
    h.world(0, this.w(0.32, Tyre.Y + 0.05, 0.62), { f: V(-0.3, -0.3, 0.9), n: V(-1, 0, 0), grip: 0.85 });
  }
  hide() {
    this.tube = this.pump = null;
    this.dot = this.pin = null;
    this.bub = null;
    this.rodM = null;
    super.hide();
  }
}
