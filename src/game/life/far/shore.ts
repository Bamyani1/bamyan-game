import * as THREE from 'three';
import type { V3 } from '../../../core/types';
import type { Person } from '../../../actors/person';
import type { Rig } from '../../../actors/rig';
import type { Spot } from '../../kit';
import { Act, type Info } from '../act';
import { Hands, V, clamp, ease, palmAt } from '../hands';
import { mesh, std } from '../things';
import { digits, type Pair } from '../../../core/read';
const rnd = (a: number, b = 0) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** What visitors leave behind: how many of each, and afghani for a piece. */
const KINDS_FA = ['بوتل', 'قوطی', 'پاکت', 'خریطه'];
const KINDS = ['bottle', 'can', 'packet', 'bag'] as const,
  SET: number[] = [0, 0, 0, 0, 1, 1, 2, 2, 2, 3, 3, 3],
  EACH = 10,
  /** metres on foot from the warden to the last piece */ WALK = 58;
/** Creased foil or thin plastic: a ball pressed out of shape. */
function crease(r: number, flat: number, seed: number, long = 1) {
  const g = new THREE.IcosahedronGeometry(r, 3),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / r,
      y = p.getY(i) / r,
      z = p.getZ(i) / r,
      n = 0.72 + 0.32 * Math.abs(Math.sin(x * 7 + seed) * Math.cos(z * 6 + y * 5 + seed * 2));
    p.setXYZ(i, x * r * n * long, (y * n * flat + flat * 0.8) * r, z * r * n);
  }
  g.computeVertexNormals();
  return g;
}
function lathe(pts: number[][]) {
  return new THREE.LatheGeometry(
    pts.map(([a, b]) => new THREE.Vector2(a, b)),
    16,
  )
    .rotateZ(Math.PI / 2)
    .translate(0.1, 0.034, 0);
}
const MATS = () => [
  std(0xa9cfe0, 0.18, { transparent: true, opacity: 0.62, side: THREE.DoubleSide }),
  std(0xb23a2c, 0.35, { metalness: 0.5 }),
  std(0xd9a21f, 0.32, { metalness: 0.35, side: THREE.DoubleSide }),
  std(0x3f6fb5, 0.5, { transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
];
interface Bit {
  o: THREE.Object3D;
  k: number;
  p: THREE.Vector3;
  v: THREE.Vector3;
  t: number;
  got: boolean;
  lost: boolean;
}
/** With a warden of the national park along the bank of Band-e Haibat: find what visitors left, and catch the bags before the wind has them in the lake. */
export class Shore extends Act {
  info: Info = {
    id: 'shore',
    title: 'A clean shore',
    dari: 'پاک کردن لب بند',
    icon: 'bag',
    note: [
      'Help the warden of the national park at Band-e Haibat: find what visitors left at the water. The wind takes the bags, so be quick. 10 afghani a piece.',
      'با نگهبان پارک ملی در بند هیبت کمک کن: چیزهایی را که مهمان‌ها لب آب مانده‌اند پیدا کن. باد خریطه‌ها را می‌برد، زود باش. هر توته ۱۰ افغانی.',
    ],
    hours: [7, 18.5],
  };
  locks = false;
  r = 2.6;
  room: [number, number] = [2, 1.2];
  sight = 130;
  bits: Bit[] = [];
  n = 0;
  private lost = 0;
  /** pieces he has the money for */ private paid = 0;
  private grab = -1;
  private cur: Bit | null = null;
  private sack: THREE.Mesh | null = null;
  private hint = 0;
  private gust = 6;
  private far = 0;
  private told = 0;
  protected spent: Pair = ['The shore is clean, come back tomorrow', 'لب آب پاک است، صبا باز بیا'];
  find(): Spot {
    const w = this.g.world,
      q = w.amir?.points.find((p) => p.k === 'boat_rental') ?? { x: 300, z: 18700 },
      here = { x: q.x, z: q.z, y: w.heightAt(q.x, q.z), yaw: 0 };
    if (!w.known(q.x, q.z)) return here;
    const s = this.L.clearing('shore_warden', q.x + 14, q.z + 10);
    return s;
  }
  label(): Pair {
    return ['Help clean the shore, 10 afghani a piece', 'لب آب را پاک کن، هر توته ۱۰ افغانی'];
  }
  private dry(x: number, z: number) {
    const w = this.g.world;
    return w.known(x, z) && w.wetAt(x, z) < 0.2 && w.slopeAt(x, z) < 0.35;
  }
  /** Metres to the water, up to r. */
  private toWater(x: number, z: number, r = 26) {
    const w = this.g.world;
    for (let d = 1; d < r; d += 1.5) for (let i = 0; i < 12; i++) if (w.wetAt(x + Math.sin(i * 0.5236) * d, z + Math.cos(i * 0.5236) * d) > 0.5) return d;
    return r;
  }
  /** The shore he can walk along from the warden without climbing: square metres, by their metres on foot. Up on the bank and behind the spur nothing is left lying. */
  private shore = new Map<number, number>();
  private cell(x: number, z: number) {
    return Math.round(x - this.spot.x) * 1000 + Math.round(z - this.spot.z);
  }
  onShore(x: number, z: number) {
    return this.shore.has(this.cell(x, z));
  }
  private pace() {
    const w = this.g.world,
      s = this.spot,
      q: [number, number, number, number][] = [[s.x, s.z, w.heightAt(s.x, s.z), 0]];
    this.shore.clear();
    this.shore.set(0, 0);
    for (let n = 0; n < q.length; n++) {
      const [x, z, y, d] = q[n];
      if (d >= WALK) continue;
      for (const [a, b] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ]) {
        const X = x + a,
          Z = z + b,
          k = this.cell(X, Z);
        if (this.shore.has(k) || !this.dry(X, Z)) continue;
        const h = w.heightAt(X, Z);
        if (Math.abs(h - y) > 0.5) continue;
        this.shore.set(k, d + 1);
        q.push([X, Z, h, d + 1]);
      }
    }
    return q;
  }
  /** Nothing solid stands on this place: a boat, a hut, a rock. */
  private bare(x: number, z: number) {
    const y = this.g.world.heightAt(x, z),
      t = this.g.physics.raycast(_v.set(x, y + 2.5, z), DOWN, 4);
    return !t || t.point.y < y + 0.3;
  }
  build() {
    this.n = this.lost = this.paid = 0;
    this.bits = [];
    const p = this.person('woman_b', 'The park warden', 0, 1.5, Math.PI);
    p.brain = (dt) => this.warden(p, dt);
    if (this.closed) return;
    const M = MATS(),
      G = [
        lathe([
          [0, 0],
          [0.033, 0],
          [0.034, 0.13],
          [0.03, 0.15],
          [0.013, 0.19],
          [0.013, 0.21],
          [0, 0.21],
        ]),
        lathe([
          [0, 0],
          [0.03, 0.003],
          [0.033, 0.01],
          [0.031, 0.06],
          [0.033, 0.11],
          [0.028, 0.12],
          [0, 0.12],
        ]),
        crease(0.1, 0.22, 3, 1.3),
        crease(0.16, 0.75, 7),
      ];
    const all = this.pace();
    SET.forEach((k, i) => {
      let best: [number, number] | null = null;
      for (let t = 0; t < 400 && !best; t++) {
        const [x, z] = all[Math.floor(rnd(i, t) * all.length)],
          easy = t > 250;
        if (
          Math.hypot(x - this.spot.x, z - this.spot.z) < 7 ||
          this.bits.some((o) => Math.hypot(o.p.x - x, o.p.z - z) < (easy ? 4 : 7)) ||
          (!easy && this.toWater(x, z) > (k === 3 ? 26 : 16)) ||
          (k === 3 && this.toWater(x, z) < (easy ? 5 : 9)) ||
          !this.bare(x, z)
        )
          continue;
        best = [x, z];
      }
      if (!best) return;
      const o = mesh(G[k], M[k]);
      o.scale.setScalar(k === 3 ? 1 : 1.15);
      this.g.scene.add(o);
      this.g.engine.adopt(o);
      const b: Bit = { o, k, p: new THREE.Vector3(best[0], 0, best[1]), v: new THREE.Vector3(), t: rnd(i, 5) * 5, got: false, lost: false };
      o.rotation.y = rnd(i) * 6.28;
      this.lay(b);
      this.bits.push(b);
    });
    this.sack = mesh(crease(0.24, 1.15, 2).translate(0, -0.52, 0), std(0xd8d3c4, 0.9, { side: THREE.DoubleSide }));
    this.sack.visible = false;
    this.g.scene.add(this.sack);
    this.g.engine.adopt(this.sack);
  }
  private lay(b: Bit) {
    b.p.y = this.g.world.heightAt(b.p.x, b.p.z);
    b.o.position.copy(b.p);
  }
  /** She walks along a little way behind. */
  private warden(p: Person, _dt: number) {
    p.ts = 0;
    if (!this.on) return;
    const q = this.g.player.position,
      dx = q.x - p.position.x,
      dz = q.z - p.position.z,
      d = Math.hypot(dx, dz);
    if (d > 7 && this.dry(p.position.x + (dx / d) * 1.5, p.position.z + (dz / d) * 1.5)) {
      p.tx = q.x;
      p.tz = q.z;
      p.ts = d > 14 ? 3.2 : 1.5;
    }
  }
  begin() {
    this.far = 0;
    this.gust = 9;
    this.told = 0;
    if (this.sack) this.sack.visible = true;
    void this.g.ui.say(
      'The park warden',
      [
        'Help me clean the shore. Take the plastic bags first, before the wind blows them into the water.',
        'کمک کن لب آب را پاک کنیم. اول خریطه‌ها را بگیر، پیش از آن که باد در آب بیندازد.',
      ],
      undefined,
      4,
    );
  }
  /** Along the whole way of a gust: shore or water. */
  private lands(b: Bit, a: number, s: number) {
    for (let d = 1; d < s * 2.2; d++) {
      const x = b.p.x + Math.sin(a) * d,
        z = b.p.z + Math.cos(a) * d;
      if (this.g.world.wetAt(x, z) > 0.5) return true;
      if (!this.onShore(x, z)) return false;
    }
    return true;
  }
  /** The wind takes a bag a few metres towards the lake and lets it lie again. */
  private blow(dt: number) {
    const w = this.g.world;
    this.gust -= dt;
    if (this.gust < 0) {
      this.gust = 4 + Math.random() * 5;
      for (const b of this.bits)
        if (b.k === 3 && !b.got && !b.lost) {
          let a = Math.random() * 6.283;
          for (let d = 2, f = false; d < 30 && !f; d += 2)
            for (let i = 0; i < 12; i++)
              if (w.wetAt(b.p.x + Math.sin(i * 0.5236) * d, b.p.z + Math.cos(i * 0.5236) * d) > 0.5) {
                a = i * 0.5236;
                f = true;
                break;
              }
          const s = 1.6 + Math.random() * 1.8,
            to = a;
          a += (Math.random() - 0.5) * 1.9;
          /* never up the bank, where nobody can fetch it */ if (!this.lands(b, a, s)) a = to;
          if (!this.lands(b, a, s)) continue;
          b.v.set(Math.sin(a) * s, 1.8 + Math.random(), Math.cos(a) * s);
        }
    }
    for (const b of this.bits) {
      if (b.k !== 3 || b.got || b.lost || b.v.lengthSq() < 1e-3 || b === this.cur) continue;
      b.v.y -= 3.6 * dt;
      b.p.addScaledVector(b.v, dt);
      const y = w.heightAt(b.p.x, b.p.z),
        wet = w.wetAt(b.p.x, b.p.z) > 0.5;
      b.o.rotation.y += dt * 3;
      b.o.rotation.x = Math.sin(this.g.time * 5) * 0.4;
      if (b.p.y <= y || (wet && b.v.y < 0)) {
        b.p.y = Math.max(y, b.p.y);
        b.o.rotation.x = 0;
        if (wet) {
          b.lost = true;
          b.o.visible = false;
          this.lost++;
          this.g.audio.play('splash', { pos: b.p, vol: 0.3 });
          if (this.lost === 1)
            void this.g.ui.say(
              'The park warden',
              ['That one is in the water now. Be quicker with the next one.', 'این یکی در آب رفت. دیگرش را زودتر بگیر.'],
              undefined,
              2.8,
            );
        } else if (Math.abs(b.v.y) > 1.6) b.v.set(b.v.x * 0.5, -b.v.y * 0.35, b.v.z * 0.5);
        else b.v.set(0, 0, 0);
      }
      b.o.position.copy(b.p);
    }
  }
  /** What the warden points at: bags first, the wind takes them. */
  private first(p: V3) {
    let d = 1e9,
      r: Bit | null = null;
    for (const b of this.bits)
      if (b.k === 3 && !b.got && !b.lost) {
        const q = Math.hypot(b.p.x - p.x, b.p.z - p.z);
        if (q < d) {
          d = q;
          r = b;
        }
      }
    return r ? { b: r, d } : this.near(p);
  }
  /** The nearest piece that still lies there. */
  near(p: V3) {
    let d = 1e9,
      r: Bit | null = null;
    for (const b of this.bits)
      if (!b.got && !b.lost) {
        const q = Math.hypot(b.p.x - p.x, b.p.z - p.z);
        if (q < d) {
          d = q;
          r = b;
        }
      }
    return r && { b: r, d };
  }
  get left() {
    return this.bits.filter((b) => !b.got && !b.lost).length;
  }
  tick(dt: number) {
    if (dt <= 0) return;
    const g = this.g,
      P = this.L.hero,
      p = P.position,
      i = g.input;
    this.blow(dt);
    let main: [string, Pair] | undefined;
    const q = this.near(p);
    if (this.grab >= 0) {
      const o = this.grab;
      this.grab += dt / 0.95;
      const b = this.cur!;
      if (o < 0.45 && this.grab >= 0.45) {
        b.got = true;
        g.audio.play('cloth', { pos: p });
      }
      if (this.grab >= 1) {
        b.o.visible = false;
        this.cur = null;
        this.grab = -1;
        this.n++;
        P.setControl(true);
        this.L.rest(-0.4);
        this.word();
      }
    } else if (q && q.d < 1.5) {
      main = ['E', [`Pick up the ${KINDS[q.b.k]}`, `${KINDS_FA[q.b.k]} را بگیر`]];
      if (i.pressed('KeyE')) {
        this.grab = 0;
        this.cur = q.b;
        q.b.v.set(0, 0, 0);
        P.setControl(false);
      }
    }
    if (this.hint > 0 && (this.hint -= dt) <= 0) g.ui.unmark('shore');
    if (i.pressed('KeyQ') && q && this.hint <= 0 && this.grab < 0) {
      this.hint = 5;
      const s = this.first(p)!,
        b = s.b;
      g.ui.mark({ id: 'shore', pos: () => _v.copy(b.p).setY(b.p.y + 0.8), kind: 'objective' });
      void g.ui.say(
        'The park warden',
        s.d < 20 ? ['There, do you see it?', 'آنجا، می‌بینی؟'] : ['There is another one further along the shore.', 'یکی دیگر پیشتر لب آب است.'],
        undefined,
        2,
      );
    }
    if (this.sack) this.sack.scale.setScalar(0.5 + 0.5 * clamp(this.n / 9));
    this.far = Math.hypot(p.x - this.spot.x, p.z - this.spot.z) > 125 ? this.far + dt : 0;
    if (this.far > 3) {
      this.L.stop();
      return;
    }
    if (!this.left && this.grab < 0) {
      this.finish();
      return;
    }
    this.L.ui.panel({
      title: [this.info.title, this.info.dari],
      note: [
        `${this.n} in the sack, ${this.left} still lie on the shore${this.lost ? `, ${this.lost} in the lake` : ''}`,
        `${digits(this.n)} در بوجی، ${digits(this.left)} هنوز لب آب است${this.lost ? `، ${digits(this.lost)} در بند` : ''}`,
      ],
      main,
      keys: [
        ['Q', ['Ask the warden where', 'از نگهبان پرسان کن کجاست']],
        ['X', ['Stop and be paid', 'بس کن و پیسه‌ات را بگیر']],
      ],
    });
  }
  /** What she tells on the way. */
  private word() {
    const T: Pair[] = [
      ['This is the first national park of the country, since 2009.', 'اینجا اولین پارک ملی وطن است، از سال ۲۰۰۹.'],
      [
        'The lakes build their own walls. The stone in the water makes them grow a little every year.',
        'بندها دیوار خود را خودشان می‌سازند. از سنگی که در آب است، هر سال یک کمی بلندتر می‌شود.',
      ],
      [
        'People come from far away to see this blue water. But some of them leave their rubbish here.',
        'مردم از راه دور می‌آیند که این آب آبی را ببینند. مگر بعضی‌ها کثافت خود را همینجا می‌مانند.',
      ],
    ];
    if (this.n % 3 === 0 && this.told < T.length) void this.g.ui.say('The park warden', T[this.told++]);
  }
  private finish() {
    this.closed = true;
    const pay = (this.n - this.paid) * EACH + (this.lost ? 0 : 30);
    this.paid = this.n;
    this.L.pay(pay, this.lost ? ['A clean shore', 'لب آب پاک شد'] : ['A clean shore, and nothing in the lake', 'لب آب پاک شد و هیچ چیز در بند نیفتاد']);
    this.L.done('shore', this.n);
    this.L.friend('The park warden', 1);
    void this.g.ui.say('The park warden', ['Look how clean it is now. Thank you.', 'ببین چقدر پاک شد. تشکر.'], undefined, 4);
    this.L.stop();
  }
  pose(_r: Rig, h: Hands) {
    h.body(1, V(-0.29, 0.78, 0.08), { f: V(0, -1, 0.05), n: V(1, 0, 0), grip: 0.95 });
    if (this.grab < 0) return;
    const k = ease(this.grab / 0.42) * (1 - ease((this.grab - 0.5) / 0.4));
    h.crouch(0.75 * k);
    h.bend(0.55 * k);
    h.look = -0.5 * k;
    const u = ease((this.grab - 0.5) / 0.3);
    h.body(
      0,
      V(0.2, 0.75, 0.25)
        .lerp(V(0.12, 0.1, 0.5), k)
        .lerp(V(-0.16, 0.8, 0.22), u),
      { f: V(-0.2, -0.85, 0.5), n: V(-0.3, -0.5, -0.6), grip: this.grab > 0.42 ? 0.85 : 0.25, quick: 22 },
    );
  }
  posed(r: Rig) {
    if (this.sack) {
      palmAt(r, 1, this.sack.position);
      this.sack.rotation.y = this.L.hero.yaw;
    }
    if (this.cur && this.grab > 0.42) palmAt(r, 0, this.cur.o.position);
  }
  knocked() {
    return true;
  }
  end() {
    if (this.grab >= 0) {
      this.L.hero.setControl(true);
      if (this.cur) {
        this.cur.got = true;
        this.cur.o.visible = false;
        this.n++;
      }
    }
    this.grab = -1;
    this.cur = null;
    this.hint = 0;
    this.g.ui.unmark('shore');
    if (this.sack) this.sack.visible = false;
    /* he stops early: the pieces in the sack are paid */ const n = this.n - this.paid;
    if (n > 0) {
      this.paid = this.n;
      this.L.pay(n * EACH, [`${n} piece${n === 1 ? '' : 's'} from the shore`, `${digits(n)} توته از لب آب`]);
    }
  }
  hide() {
    if (this.n) this.closed = true;
    for (const b of this.bits) {
      b.o.removeFromParent();
      (b.o as THREE.Mesh).geometry.dispose();
    }
    this.bits = [];
    if (this.sack) {
      this.sack.removeFromParent();
      this.sack.geometry.dispose();
    }
    this.sack = null;
    super.hide();
  }
}
const _v = new THREE.Vector3(),
  DOWN = new THREE.Vector3(0, -1, 0);
