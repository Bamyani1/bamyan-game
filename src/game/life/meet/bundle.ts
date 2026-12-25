import * as THREE from 'three';
import type { Person } from '../../../actors/person';
import type { Rig } from '../../../actors/rig';
import type { Spot } from '../../kit';
import type { Info } from '../act';
import { housesBy, middle } from '../far/land';
import { Hands, V, clamp, ease } from '../hands';
import { std } from '../things';
import { Meet } from './meet';
import { digits, type Pair } from '../../../core/read';
const rnd = (a: number, b = 0) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** Dry shrubs tied into one bundle with two ropes: a few hundred bent twigs. */
function shrubs() {
  const pos: number[] = [],
    nor: number[] = [],
    col: number[] = [],
    C = new THREE.Color(),
    a = V(0, 0, 0),
    b = V(0, 0, 0),
    s = V(0, 0, 0),
    u = V(0, 0, 0);
  for (let i = 0; i < 1100; i++) {
    const t = rnd(i, 1) * 6.283,
      d = Math.sqrt(rnd(i, 2)),
      x0 = (rnd(i, 3) - 0.5) * 0.95,
      tie = 0.17 + 0.09 * Math.abs(x0) * 2;
    a.set(x0, Math.sin(t) * d * tie, Math.cos(t) * d * tie);
    b.set(x0 + (rnd(i, 4) - 0.5) * 0.65, Math.sin(t) * d * (tie + 0.13) + (rnd(i, 5) - 0.5) * 0.16, Math.cos(t) * d * (tie + 0.13) + (rnd(i, 6) - 0.5) * 0.16);
    const w = 0.003 + rnd(i, 7) * 0.004;
    s.subVectors(b, a).normalize();
    u.set(-s.y, s.x, 0.2).normalize().multiplyScalar(w);
    C.setHex([0x7d6a49, 0x94805a, 0x6a5a40, 0x8b8560][i % 4]).multiplyScalar(0.75 + 0.45 * rnd(i, 8));
    const n = V(0, Math.sin(t), Math.cos(t)).addScaledVector(s, 0.2).normalize();
    for (const [p, k] of [
      [a, -1],
      [a, 1],
      [b, 0.4],
    ] as const) {
      pos.push(p.x + u.x * k, p.y + u.y * k, p.z + u.z * k);
      nor.push(n.x, n.y, n.z);
      col.push(C.r, C.g, C.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const TALK: Pair[] = [
  ['The whole village collects its firewood on this hill. Every year there is less.', 'تمام قریه چوبش را از همین تپه جمع می‌کند. هر سال کمتر می‌شود.'],
  ['When I was a girl, I carried two of these bundles.', 'دختر که بودم، دو تا از این پشته‌ها را می‌بردم.'],
  ['You walk like somebody from the town. Look where you put your feet.', 'مثل مردم شهر راه می‌روی. پیش پایت را ببین.'],
];
/** An old woman of Qal'ah-ye Dadar with her winter fuel: carry the bundle home for her. After that her door is open. */
export class Bundle extends Meet {
  info: Info = {
    id: 'bundle',
    title: 'The bundle',
    dari: 'پشته چوب',
    icon: 'bag',
    note: ["An old woman on the way to Qal'ah-ye Dadar carries a heavy bundle of firewood.", 'یک پیرزن در راه قلعه دادر یک بغچه سنگین چوب سوخت می‌برد.'],
    hours: [7, 18.5],
  };
  locks = false;
  r = 2.6;
  room: [number, number] = [1.8, 0.8];
  /** her house */ home = V(0, 0, 0);
  private load: THREE.Group | null = null;
  private walk = 0;
  private told = 0;
  private up = 0;
  private far = 0;
  /** along the road to her house */ way: [number, number][] = [];
  private spot2: Spot | null = null;
  private place: Spot | null = null;
  private atHome = false;
  private dropped = false;
  find(): Spot {
    const w = this.g.world,
      x = -4709,
      z = 2775,
      here = { x, z, y: w.heightAt(x, z), yaw: 0 };
    if (!w.known(x, z)) return here;
    if (!this.spot2) {
      /* a house beside a road, the quieter the better */ let h = { x, z },
        b = 1e9;
      for (const o of housesBy(w, x, z, 420)) {
        const m = middle(o.p),
          r = w.nearestRoad(m.x, m.z, 40);
        if (!r || r.road.p.length < 18) continue;
        const c = r.dist + Math.hypot(m.x - x, m.z - z) * 0.08 + Math.max(0, r.road.w - 3) * 12;
        if (c < b) {
          b = c;
          h = m;
        }
      }
      const r = w.nearestRoad(h.x, h.z, 40),
        q = r ? { x: r.road.p[r.k], z: r.road.p[r.k + 2] } : h,
        l = Math.hypot(h.x - q.x, h.z - q.z) || 1;
      this.spot2 = this.L.clearing('bundle_home', q.x + ((h.x - q.x) / l) * 4, q.z + ((h.z - q.z) / l) * 4);
      this.home.set(this.spot2.x, this.spot2.y, this.spot2.z);
    }
    /* both places lie beside the same road, so that no yard wall is in the way */
    const H = this.home;
    if (!this.place) {
      const r = w.nearestRoad(H.x, H.z, 120);
      this.way = [];
      if (r) {
        const p = r.road.p;
        let k0 = 0,
          b = 1e9,
          dir = 3;
        for (let k = 0; k < p.length; k += 3) {
          const d = Math.hypot(p[k] - H.x, p[k + 2] - H.z);
          if (d < b) {
            b = d;
            k0 = k;
          }
        }
        for (const s of [3, -3]) {
          const way: [number, number][] = [];
          let l = 0;
          for (let k = k0; k >= 0 && k < p.length && l < 85; k += s) {
            way.unshift([p[k], p[k + 2]]);
            if (k + s >= 0 && k + s < p.length) l += Math.hypot(p[k + s] - p[k], p[k + s + 2] - p[k + 2]);
          }
          if (way.length > this.way.length && l > 50) {
            this.way = way;
            dir = s;
          }
        }
        /* on the verge, on the side of the house: cars have the road */ const W = this.way,
          side =
            Math.sign(
              (H.x - p[k0]) * (p[Math.min(k0 + 3, p.length - 3) + 2] - p[Math.max(0, k0 - 3) + 2]) -
                (H.z - p[k0 + 2]) * (p[Math.min(k0 + 3, p.length - 3)] - p[Math.max(0, k0 - 3)]),
            ) || 1,
          fwd = dir > 0 ? -1 : 1;
        this.way = W.map((q, n) => {
          const a = W[Math.max(0, n - 1)],
            b = W[Math.min(W.length - 1, n + 1)],
            l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
            e = (r.road.w / 2 + 1.3) * side * fwd;
          return [q[0] + ((b[1] - a[1]) / l) * e, q[1] - ((b[0] - a[0]) / l) * e];
        });
      }
      this.place = this.way.length ? this.L.clearing('bundle', this.way[0][0], this.way[0][1]) : this.spot2;
    }
    /* she has met him: from the next day on she sits in front of her house, every second time */ this.atHome = this.mem.n % 2 === 1;
    return this.atHome ? this.spot2 : this.place;
  }
  label(): Pair {
    return this.atHome
      ? ['Greet the old woman', 'به پیرزن سلام بده']
      : this.mem.n
        ? ['Carry her bundle again', 'باز بغچه‌اش را ببر']
        : ['Carry the bundle for her', 'بغچه‌اش را برایش ببر'];
  }
  build(root: THREE.Group) {
    const p = this.person('woman_c', 'The woman with the bundle', this.atHome ? 0 : 1, 1.2, Math.PI, 'sit_ground', 106);
    p.brain = (dt) => this.follow(p, dt);
    this.up = this.told = this.walk = 0;
    if (this.atHome) {
      void this.prop('carpet_flat', 0, 0.014, 1.2, 0, 0.62);
    }
    const o = (this.load = new THREE.Group()),
      m = new THREE.Mesh(shrubs(), std(0xffffff, 1, { vertexColors: true, side: THREE.DoubleSide }));
    m.castShadow = m.receiveShadow = true;
    const heart = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.66, 12, 1).rotateZ(Math.PI / 2), std(0x54452e, 1));
    /* no daylight through the middle */ o.add(m, heart);
    for (const x of [-0.2, 0.2]) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.008, 6, 30).rotateY(Math.PI / 2), std(0xb9a684, 1));
      r.position.x = x;
      o.add(r);
    }
    o.scale.setScalar(1.12);
    o.position.set(this.atHome ? 1.5 : -0.35, 0.27, 1.25);
    o.rotation.y = 0.3;
    root.add(o);
  }
  /** Slowly behind him, with her hand on her back; she stops when he runs ahead. */
  private follow(p: Person, _dt: number) {
    p.ts = 0;
    if (!this.on || this.atHome || this.up < 1) return;
    if (p.sat) {
      void p.play(null);
      return;
    }
    const q = this.g.player.position,
      d = Math.hypot(q.x - p.position.x, q.z - p.position.z);
    if (d > 2.6) {
      p.tx = q.x;
      p.tz = q.z;
      p.ts = Math.min(2.1, 0.9 + (d - 2.6) * 0.25);
    }
  }
  begin() {
    this.far = this.walk = 0;
    if (this.atHome) {
      const n = this.mem.n;
      void this.g.ui.say(
        'The woman with the bundle',
        n > 2
          ? ['You are like my own son now. Sit, and eat something.', 'تو حالا مثل بچه خودم استی. بشین، یک چیزی بخور.']
          : [
              'You carried my firewood! Look, it is still burning in the stove. Eat something.',
              'تو چوبم را آورده بودی! ببین، هنوز در بخاری می‌سوزد. یک چیزی بخور.',
            ],
        undefined,
        4.4,
      );
      this.L.put(n > 2 ? 'leek' : 'bolani', 1);
      this.g.ui.toast(n > 2 ? ['Leek bolani', 'بولانی گندنه'] : ['Potato bolani', 'بولانی کچالو'], [
        'Warm from her stove, in your bag.',
        'گرم از دیگدانش، در خریطه‌ات است.',
      ]);
      this.remember();
      this.L.rest(6);
      this.L.finish();
      return;
    }
    this.g.scene.attach(this.load!);
    this.L.hero.setControl(false);
    this.g.ui.mark({ id: 'bundle', pos: () => _m.copy(this.home).setY(this.home.y + 1.5), kind: 'objective' });
    void this.g.ui.say(
      'The woman with the bundle',
      this.mem.n
        ? ['It is you again! God bless you. My back hurts today.', 'باز تو استی! خیر ببینی. امروز کمرم درد می‌کند.']
        : [
            'God bless you. My house is down this road. Not so fast, please, I am coming behind you.',
            'خیر ببینی. خانه‌ام پایین همین راه است. تیز نرو، مه از پشتت می‌آیم.',
          ],
      undefined,
      4.6,
    );
  }
  tick(dt: number) {
    if (this.atHome) return;
    const g = this.g,
      P = this.L.hero,
      p = P.position,
      w = this.people[0];
    if (this.up < 1) {
      this.up = Math.min(1, this.up + dt / 1.3);
      if (this.up >= 1) {
        P.setControl(true);
        g.audio.play('load_up', { pos: p });
      }
    }
    const d = Math.hypot(p.x - this.home.x, p.z - this.home.z),
      back = w ? Math.hypot(p.x - w.position.x, p.z - w.position.z) : 0,
      v = Math.hypot(P.velocity.x, P.velocity.z);
    this.walk += v * dt;
    this.L.rest(-0.18 * dt * (v > 0.5 ? 1 : 0));
    if (this.told < TALK.length && this.walk > 18 + this.told * 24 && back < 9) void g.ui.say('The woman with the bundle', TALK[this.told++], undefined, 4.2);
    this.far = Math.hypot(p.x - this.spot.x, p.z - this.spot.z) > 190 ? this.far + dt : 0;
    if (this.far > 2) {
      g.ui.toast([this.info.title, this.info.dari], ['She calls after you. The bundle stays with her.', 'پشت سرت صدا می‌کند. بغچه پیش او می‌ماند.']);
      this.L.stop();
      return;
    }
    if (this.up >= 1 && d < 3.2 && back < 9) {
      this.arrive();
      return;
    }
    this.L.ui.panel({
      title: [this.info.title, this.info.dari],
      note:
        back > 13
          ? ['She is far behind. Wait for her', 'بسیار پشت مانده. منتظرش باش']
          : d < 3.2
            ? ['Wait here for her', 'همینجا منتظرش باش']
            : [`${Math.round(d)} m to the field at her house`, `${digits(Math.round(d))} متر تا زمین پیش خانه‌اش`],
      keys: [['X', ['Put it down', 'به زمین بمانش']]],
    });
  }
  private arrive() {
    const p = this.L.hero.position,
      o = this.load!;
    this.remember();
    this.L.friend('The woman with the bundle', 2);
    o.position.set(p.x + 0.7, this.g.world.heightAt(p.x + 0.7, p.z) + 0.27, p.z);
    o.rotation.set(0, 0.5, 0);
    this.g.audio.play('load_down', { pos: p });
    this.L.put('naan', 1);
    this.g.ui.toast(['Naan', 'نان'], ['She does not let you go without bread.', 'نمی‌ماندت که بی نان بروی.']);
    void this.g.ui.say(
      'The woman with the bundle',
      [
        'Put it down there, my sons will carry it in. Come and visit me when you pass here.',
        'همانجا بمانش، بچه‌هایم داخل می‌برند. هر وقت از اینجا تیر شدی، پیشم بیا.',
      ],
      undefined,
      5,
    );
    this.up = 0;
    this.L.stop();
  }
  pose(_r: Rig, h: Hands) {
    if (this.atHome) return;
    if (this.up < 1) {
      const k = Math.sin(clamp(this.up / 0.9) * Math.PI);
      h.crouch(0.8 * k);
      h.bend(0.5 * k + 0.22 * this.up);
    } else h.bend(0.24);
    for (const s of [0, 1]) {
      const q = s ? -1 : 1;
      h.body(s, V(q * 0.17, 1.36, 0.12), { f: V(-q * 0.3, 0.6, -0.6), n: V(0, -0.2, -1), grip: 0.9 });
    }
  }
  posed(r: Rig) {
    const o = this.load;
    if (!o || this.atHome || !this.on) return;
    const y = this.L.hero.yaw,
      k = ease((this.up - 0.45) / 0.45);
    r.local('Spine2', _v);
    if (!Number.isFinite(_v.y) || _v.y < 0.4) _v.set(0, 1.15, 0);
    _v.z -= 0.36;
    r.root.localToWorld(_v);
    if (k >= 1) o.position.copy(_v);
    else o.position.lerp(_v, k);
    o.rotation.set(0.12, y, 0.05 * Math.sin(this.walk * 3));
  }
  end() {
    this.g.ui.unmark('bundle');
    if (this.atHome) return;
    if (this.up < 1) this.L.hero.setControl(true);
    const w = this.people[0];
    if (this.up >= 1 && this.load && w) {
      const p = this.L.hero.position;
      this.load.position.set(p.x, this.g.world.heightAt(p.x, p.z) + 0.27, p.z);
    }
    this.up = 0;
    /* left on the way: set up again when he has gone */ if (!this.closed) this.dropped = this.closed = true;
  }
  hide() {
    if (this.load) {
      this.load.removeFromParent();
      this.load.traverse((q) => (q as THREE.Mesh).geometry?.dispose());
    }
    this.load = null;
    if (this.dropped) this.dropped = this.closed = false;
    super.hide();
  }
}
const _v = new THREE.Vector3(),
  _m = new THREE.Vector3();
