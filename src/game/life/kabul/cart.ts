/** A loaded karachi, the two-wheeled hand cart of Kabul's markets, through the car-free lanes of Mandawi: push, steer, call out, and keep the load on. The lanes are real. Which shop wants what, the loads and the pay are guesses. */
import * as THREE from 'three';
import type { Pair } from '../../../core/read';
import type { NpcModel, Vehicle } from '../../../core/types';
import { G, RAPIER, groups } from '../../../core/physics';
import type { Person } from '../../../actors/person';
import type { Rig } from '../../../actors/rig';
import type { Spot } from '../../kit';
import { Act, type Info } from '../act';
import { Hands, V, clamp, ease } from '../hands';
import type { Life } from '../index';
import { box, drop, mesh, share, std } from '../things';
import { BAZAARS } from '../../../city/kabul/sarais';
import { SPOTS } from './spots';
/** The car-free lanes as one line, from the river to Jada-e Maiwand. */
const LANE: [number, number][] = [[BAZAARS[0][0], BAZAARS[0][1]], ...BAZAARS.map((b): [number, number] => [b[2], b[3]])];
type At = { x: number; z: number };
/** The way along them from one place to another. */
function along(a: At, b: At): [number, number][] {
  const on = (q: At) => {
    let best = { d: 1e9, u: 0, p: LANE[0] };
    for (let i = 0; i + 1 < LANE.length; i++) {
      const [x, z] = LANE[i],
        ux = LANE[i + 1][0] - x,
        uz = LANE[i + 1][1] - z,
        k = clamp(((q.x - x) * ux + (q.z - z) * uz) / (ux * ux + uz * uz)),
        p: [number, number] = [x + ux * k, z + uz * k],
        d = Math.hypot(p[0] - q.x, p[1] - q.z);
      if (d < best.d) best = { d, u: i + k, p };
    }
    return best;
  };
  const s = on(a),
    e = on(b),
    mid = LANE.filter((_, i) => i > Math.min(s.u, e.u) && i < Math.max(s.u, e.u));
  return [[a.x, a.z], s.p, ...(s.u < e.u ? mid : mid.reverse()), e.p, [b.x, b.z]];
}
const AHEAD = 1.35,
  BED = 0.66,
  WALLS = groups(0xffff, G.STATIC | G.PROP | G.VEHICLE),
  _p = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  UP = V(0, 1, 0);
interface Kind {
  id: string;
  name: string;
  n: number;
  /** how fast he gets it rolling and round a corner */ light: number;
  /** how easily something falls off */ loose: number;
  breaks?: boolean;
  melts?: boolean;
  rate: number;
  say: string;
}
const LOADS: Kind[] = [
  { id: 'flour', name: 'flour', n: 5, light: 0.8, loose: 0.7, rate: 1, say: 'Five sacks of flour. Heavy, but they forgive a lot.' },
  { id: 'fruit', name: 'tomatoes', n: 6, light: 1, loose: 1, rate: 1.1, say: 'Tomatoes! Whoever wants them as soup makes the soup himself.' },
  { id: 'carpet', name: 'carpets', n: 5, light: 0.9, loose: 1.5, rate: 1.25, say: 'Carpets, stacked high. Take the corners like an old man.' },
  { id: 'tea', name: 'teapots', n: 6, light: 1.15, loose: 1.25, breaks: true, rate: 1.5, say: 'Teapots in straw. What falls is broken, and what is broken nobody pays.' },
  { id: 'ice', name: 'ice', n: 4, light: 0.9, loose: 0.8, melts: true, rate: 1.4, say: 'Ice! It gets smaller while we talk. Run!' },
];
const SHOPS: [id: string, name: string, who: string, model: NpcModel][] = [
  ['cart_bend', 'the shop at the bend', 'The shopkeeper at the bend', 'man_a'],
  ['cart_mid', 'the shop in the middle lane', 'The shopkeeper in the middle lane', 'man_c'],
  ['cart_corner', 'the corner shop', 'The corner shopkeeper', 'elder_man'],
  ['cart_upper', 'the shop in the upper lane', 'The shopkeeper in the upper lane', 'man_b'],
  ['cart_river', 'the last shop before the river', 'The shopkeeper by the river', 'man_a'],
];
interface Piece {
  o: THREE.Object3D;
  at: 'cart' | 'fall' | 'ground' | 'lift' | 'gone' | 'broken';
  slot: THREE.Vector3;
  turn: number;
  v: THREE.Vector3;
  t: number;
  from: THREE.Vector3;
}
const pick = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)],
  wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export class HandCart extends Act {
  info: Info = {
    id: 'cart_mandawi',
    title: 'Push a cart in Mandawi',
    icon: 'sack',
    note: ['Loads for the shops in the lanes. People make way if you call. Whatever falls off is not paid for.'],
    hours: [6.5, 18.5],
  };
  locks = false;
  r = 2.8;
  sight = 80;
  room: [number, number] = [2.6, 0];
  cart: THREE.Object3D | null = null;
  pos = new THREE.Vector3();
  yaw = 0;
  /** metres a second along its nose */ v = 0;
  private turn = 0;
  /** 1: something slides off */ sway = 0;
  private lean = 0;
  load: Kind = LOADS[0];
  pieces: Piece[] = [];
  to: Spot | null = null;
  goal = 0;
  /** The shops whose piece of the map is here. */ get stops(): (Spot | null)[] {
    return SHOPS.map(([id]) => (this.g.world.known(...SPOTS[id]) ? this.L.stand(id, ...SPOTS[id], true, 3) : null));
  }
  private keeper: Person | null = null;
  private way = 0;
  private t = 0;
  private par = 60;
  private pay = 0;
  private earned = 0;
  trips = 0;
  hits = 0;
  private done = -1;
  private next = 0;
  private call = 0;
  private ear = 0;
  private packed = false;
  private shops = false;
  private shape = new RAPIER.Cuboid(0.46, 0.3, 0.92);
  private man = new RAPIER.Ball(0.24);
  constructor(L: Life) {
    super(L);
  }
  find() {
    return this.L.stand('cart_mandawi', ...SPOTS.cart_mandawi, true, 3);
  }
  label(): Pair {
    return ['Push a loaded cart'];
  }
  /** Out of sight its owner fetches it. */
  stale(p: THREE.Vector3) {
    return !!this.cart && Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z) > 3 && p.distanceTo(this.pos) > 40;
  }
  keep(p: THREE.Vector3) {
    return this.on || p.distanceTo(this.pos) < 50;
  }
  private home = new THREE.Vector3();
  async build() {
    const c = share(await this.g.assets.instance('props/hand_cart.glb'));
    if (!c || !this.root) return;
    this.g.scene.add(c);
    this.g.engine.adopt(c);
    this.cart = c;
    this.w(0.2, 0, -1.1, this.home);
    this.pos.copy(this.home);
    /* its nose points into the market */ this.yaw = this.spot.yaw + Math.PI / 2;
    if (Math.sin(this.yaw) * (4200 - this.pos.x) + Math.cos(this.yaw) * (900 - this.pos.z) < 0) this.yaw += Math.PI;
    const o = this.person('elder_man', 'The cart owner', -1, 0.5, -2.7, undefined, 1);
    o.brain = () => {
      o.ts = 0;
    };
    await this.fill();
    this.set(0);
    this.packed = true;
  }
  private slots(k: Kind): [number, number, number, number][] {
    /* x, y, z on the bed, and a turn */
    switch (k.id) {
      case 'flour':
        return [[-0.22, 0, 0.32, 1.57], [0.22, 0, 0.32, 1.57], [-0.22, 0, -0.3, 1.57], [0.22, 0, -0.3, 1.57], [0, 0.26, 0, 0]];
      case 'carpet':
        return [[-0.25, 0, 0.1, 1.57], [0, 0, 0.1, 1.57], [0.25, 0, 0.1, 1.57], [-0.12, 0.19, 0.1, 1.57], [0.13, 0.19, 0.1, 1.57]];
      case 'ice':
        return [[-0.22, 0, 0.3, 0], [0.22, 0, 0.3, 0], [-0.22, 0, -0.25, 0], [0.22, 0, -0.25, 0]];
      default:
        return [[-0.23, 0, 0.42, 1.57], [0.23, 0, 0.42, 1.57], [-0.23, 0, -0.16, 1.57], [0.23, 0, -0.16, 1.57], [-0.1, 0.29, 0.14, 0], [0.12, 0.57, 0.14, 0.2]];
    }
  }
  private async thing(k: Kind): Promise<THREE.Object3D> {
    const a = this.g.assets;
    if (k.id === 'ice') {
      const o = new THREE.Group();
      mesh(box(0.34, 0.24, 0.44), std(0xd6ecf4, 0.15, { transparent: true, opacity: 0.82 }), 0, 0.12, 0, o);
      return o;
    }
    const o = share(await a.instance(`props/${{ flour: 'sack', fruit: 'crate_tomatoes', carpet: 'carpet_rolled', tea: 'crate_wood' }[k.id]}.glb`)) ?? new THREE.Group();
    if (k.id === 'flour') {
      /* a sack lies on its side */ const g = new THREE.Group();
      o.scale.set(0.8, 0.78, 0.8);
      o.rotation.x = -Math.PI / 2;
      o.position.set(0, 0.17, 0.27);
      g.add(o);
      return g;
    }
    if (k.id === 'tea') {
      for (const [x, r] of [[-0.11, 0.4], [0.12, 2.8]]) {
        const t = share(await a.instance('props/teapot.glb'));
        if (!t) continue;
        t.scale.setScalar(0.72);
        t.position.set(x, 0.14, 0);
        t.rotation.y = r;
        o.add(t);
      }
    }
    return o;
  }
  /** A new load on the cart, another than the last one. */
  private async fill() {
    this.clearLoad();
    this.load = pick(LOADS.filter((k) => k !== this.load || LOADS.length < 2));
    const k = this.load,
      all = await Promise.all(this.slots(k).slice(0, k.n).map(() => this.thing(k)));
    if (!this.root) return;
    this.pieces = all.map((o, i) => {
      const [x, y, z, r] = this.slots(k)[i];
      this.g.scene.add(o);
      this.g.engine.adopt(o);
      return { o, at: 'cart' as const, slot: V(x, BED + y, z), turn: r, v: V(0, 0, 0), t: 0, from: V(0, 0, 0) };
    });
  }
  private clearLoad() {
    for (const p of this.pieces) {
      p.o.removeFromParent();
      drop(p.o);
    }
    this.pieces = [];
  }
  private get held() {
    return this.pieces.filter((p) => p.at === 'cart' || p.at === 'lift').length;
  }
  begin() {
    this.earned = this.trips = 0;
    this.go(this.w(0, 0, 0, _p), 'The cart owner');
  }
  /** Off with what lies on the cart: where to, how far, for how much. */
  private go(from: THREE.Vector3, who: string) {
    const all = this.stops.flatMap((s, i) => (s ? [{ s, i, d: Math.hypot(s.x - from.x, s.z - from.z) }] : [])).filter((q) => q.d > 50),
      { s, i } = pick(all.filter((q) => q.d < (this.trips ? 420 : 330))) ?? all[0],
      k = this.load;
    this.to = s;
    this.goal = i;
    const line = along(from, s);
    this.way = line.reduce((n, p, j) => (j ? n + Math.hypot(p[0] - line[j - 1][0], p[1] - line[j - 1][1]) : 0), 0);
    this.L.ui.way(line);
    this.par = 14 + this.way / (1.8 * (0.5 + 0.5 * k.light));
    this.t = this.hits = 0;
    this.done = -1;
    this.next = 0;
    this.pay = Math.round(((30 + this.way * 0.2) * k.rate) / 5) * 5;
    this.v = this.turn = this.sway = 0;
    const P = this.L.hero;
    P.mount = { walk: 0.01, run: 0.01 };
    this.g.ui.mark({ id: 'cart', pos: V(s.x, s.y + 1.2, s.z), kind: 'objective', label: [SHOPS[i][1].replace(/^the /, '').replace(/^./, (c) => c.toUpperCase())], beam: true });
    void this.g.ui.say(who, [`${k.say} They go to ${SHOPS[i][1]}.`], undefined, 4.5);
    this.keeper?.remove();
    const y = s.yaw,
      n = (this.keeper = this.g.npcs.spawn({ model: SHOPS[i][3], name: SHOPS[i][2], x: s.x + Math.sin(y) * 0.5, z: s.z + Math.cos(y) * 0.5, yaw: y + Math.PI, story: true, look: i } as never) as unknown as Person);
    n.brain = () => {
      n.ts = 0;
    };
  }
  /** Would the cart, or the man behind it, stand in a wall? */
  private blocked(x: number, z: number, yaw: number) {
    const w = this.g.physics.world,
      y = this.pos.y,
      me = (c: { handle: number }) => !this.cols.some((q) => q.handle === c.handle);
    _q.setFromAxisAngle(UP, yaw);
    if (w.intersectionWithShape({ x, y: y + 0.66, z }, _q, this.shape, undefined, WALLS, undefined, undefined, me)) return true;
    return !!w.intersectionWithShape({ x: x - Math.sin(yaw) * AHEAD, y: y + 0.7, z: z - Math.cos(yaw) * AHEAD }, _q, this.man, undefined, WALLS, undefined, undefined, me);
  }
  private drive(dt: number) {
    const g = this.g,
      P = this.L.hero,
      I = g.input,
      run = I.down('ShiftLeft') || I.down('ShiftRight'),
      k = this.load,
      full = 0.35 + 0.65 * (this.held / Math.max(1, k.n)),
      w = P.wish,
      lift = this.pieces.some((p) => p.at === 'lift'),
      m = this.done >= 0 || lift || g.ui.blocking ? 0 : Math.min(1, w.m ?? Math.hypot(w.x, w.z)),
      ahead = w.x * Math.sin(this.yaw) + w.z * Math.cos(this.yaw),
      back = m > 0.05 && I.move.y < -0.4,
      /* pushed where he looks; held back when he pulls */ want = m < 0.05 ? 0 : back ? -0.8 : (run ? 2.9 : 1.6) * m * clamp(ahead * 1.4);
    const light = k.light / full;
    this.v += clamp(want - this.v, -(this.v > 0 ? 2.6 : 1.4) * dt, 1.15 * light * dt);
    if (Math.abs(this.v) < 0.02 && !want) this.v = 0;
    const aim = m < 0.05 ? 0 : back ? I.move.x * 0.7 : clamp(wrap(Math.atan2(w.x, w.z) - this.yaw) * 2.2, -1, 1);
    /* on the spot it swings round its wheels, at speed it wants to go on straight */ this.turn +=
      (aim * 1.15 * Math.min(1.15, light) * (1 - 0.3 * clamp(Math.abs(this.v) / 2.9)) - this.turn) * (1 - Math.exp(-4.5 * dt));
    const yaw = this.yaw + this.turn * dt,
      x = this.pos.x + Math.sin(yaw) * this.v * dt,
      z = this.pos.z + Math.cos(yaw) * this.v * dt;
    if (!this.blocked(x, z, yaw)) {
      this.pos.x = x;
      this.pos.z = z;
      this.yaw = yaw;
    } else {
      const hit = Math.abs(this.v);
      if (Math.abs(this.turn) > 0.05 && !this.blocked(this.pos.x, this.pos.z, yaw)) this.yaw = yaw;
      else this.turn *= -0.3;
      if (hit > 0.7) this.ram(hit);
      this.v *= -0.28;
      /* caught in a corner: a step back is always free */ if (this.blocked(this.pos.x, this.pos.z, this.yaw)) this.free(dt);
    }
    /* hard corners and a bumpy lane shake the load */ const side = Math.abs(this.v * this.turn);
    this.sway = clamp(this.sway + (Math.max(0, side - 1.15) * 0.75 * k.loose + Math.max(0, Math.abs(this.v) - 2.3) * 0.07 * k.loose - 0.2) * dt, 0, 1.2);
    this.lean += (this.v * this.turn * 0.045 - this.lean) * (1 - Math.exp(-6 * dt));
    if (this.sway >= 1) {
      this.fall(1);
      this.sway = 0.35;
    }
    const gy = g.world.floorAt(this.pos.x, this.pos.z, this.pos.y + 0.5);
    this.pos.y += (gy - this.pos.y) * (1 - Math.exp(-14 * dt));
    this.place();
    this.hum('handcart', Math.abs(this.v) > 0.1 ? 0.25 + 0.25 * Math.min(1, Math.abs(this.v) / 2) : 0, this.pos, 0.8 + Math.abs(this.v) * 0.15);
    this.L.rest(-0.06 * Math.abs(this.v) * dt);
  }
  private place() {
    const P = this.L.hero,
      x = this.pos.x - Math.sin(this.yaw) * AHEAD,
      z = this.pos.z - Math.cos(this.yaw) * AHEAD;
    P.place(x, this.g.world.floorAt(x, z, this.pos.y + 0.5), z, this.yaw);
  }
  private free(dt: number) {
    for (const [a, b] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) {
      const x = this.pos.x + (Math.sin(this.yaw) * b + Math.cos(this.yaw) * a) * 0.35,
        z = this.pos.z + (Math.cos(this.yaw) * b - Math.sin(this.yaw) * a) * 0.35;
      if (this.blocked(x, z, this.yaw)) continue;
      this.pos.x += (x - this.pos.x) * Math.min(1, 6 * dt);
      this.pos.z += (z - this.pos.z) * Math.min(1, 6 * dt);
      return;
    }
  }
  /** Against a wall or a table. */
  private ram(v: number) {
    this.g.audio.play(v > 1.8 ? 'crash_light' : 'load_down', { pos: this.pos, vol: clamp(v / 2.5, 0.3, 0.9) });
    this.sway = Math.min(1.1, this.sway + v * 0.22 * this.load.loose);
    if (v > 1.8) this.fall(Math.ceil((v - 1.5) * 1.6 * this.load.loose));
  }
  /** So many pieces go over the side, the highest first. */
  fall(n: number) {
    const top = this.pieces.filter((p) => p.at === 'cart').sort((a, b) => b.slot.y - a.slot.y);
    for (const p of top.slice(0, n)) {
      const s = this.turn > 0.05 ? -1 : this.turn < -0.05 ? 1 : Math.random() < 0.5 ? 1 : -1;
      p.at = 'fall';
      p.t = 0;
      p.v.set(Math.cos(this.yaw) * s * 1.5 + Math.sin(this.yaw) * this.v * 0.5, 0.9, -Math.sin(this.yaw) * s * 1.5 + Math.cos(this.yaw) * this.v * 0.5);
    }
    if (n && top.length) void this.g.ui.remark?.('Somebody', [pick(['Hey, something fell!', 'Brother, your load!', 'You have lost something!'])]);
  }
  /** Pieces on the cart, in the air, on the ground and on their way up again. */
  private set(dt: number) {
    const c = this.cart;
    if (!c) return;
    c.position.copy(this.pos);
    c.rotation.set(0, this.yaw, this.lean, 'YXZ');
    c.updateMatrixWorld();
    const shake = Math.min(1, Math.abs(this.v)) * 0.006 + this.sway * 0.012;
    for (const [i, p] of this.pieces.entries()) {
      if (p.at === 'cart') {
        p.o.position.copy(p.slot).applyMatrix4(c.matrixWorld);
        p.o.position.y += Math.abs(Math.sin(this.g.time * 17 + i)) * shake;
        p.o.rotation.set(0, this.yaw + p.turn, this.lean * 1.5 + Math.sin(this.g.time * 6 + i) * this.sway * 0.09, 'YXZ');
        if (this.load.melts) p.o.scale.setScalar(this.ice);
      } else if (p.at === 'fall') {
        p.v.y -= 9.8 * dt;
        const q = p.o.position,
          nx = q.x + p.v.x * dt,
          nz = q.z + p.v.z * dt;
        if (!this.g.physics.world.intersectionWithShape({ x: nx, y: q.y + 0.3, z: nz }, _q.identity(), this.man, undefined, WALLS)) {
          q.x = nx;
          q.z = nz;
        }
        q.y += p.v.y * dt;
        p.o.rotation.z += 2.2 * dt;
        const y = this.g.world.floorAt(q.x, q.z, this.pos.y + 0.4);
        if (q.y <= y && p.v.y < 0) {
          q.y = y;
          p.o.rotation.set(0, p.o.rotation.y, 0);
          p.at = this.load.breaks ? 'broken' : 'ground';
          this.g.audio.play(this.load.breaks ? 'glass_break' : 'load_down', { pos: q, vol: 0.9 });
          if (this.load.breaks) p.o.scale.y = 0.55;
        }
      } else if (p.at === 'lift') {
        p.t += dt / 0.9;
        const e = ease(p.t);
        p.o.position.lerpVectors(p.from, _p.copy(p.slot).applyMatrix4(c.matrixWorld), e);
        p.o.position.y += Math.sin(e * Math.PI) * 0.35;
        p.o.rotation.y += wrap(this.yaw + p.turn - p.o.rotation.y) * e;
        if (p.t >= 1) {
          p.at = 'cart';
          this.g.audio.play('load_up', { pos: this.pos });
        }
      }
    }
  }
  /** What is left of the ice, as its size. */
  private get ice() {
    return clamp(1 - 0.18 * (this.t / this.par), 0.35, 1);
  }
  /** Whoever is in the way: some look round by themselves, all of them when he calls. */
  private crowd(dt: number) {
    const g = this.g,
      me = { position: this.pos, yaw: this.yaw, speed: this.v, kind: 'zarang' } as unknown as Vehicle,
      s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    this.call -= dt;
    const loud = g.input.pressed('KeyQ') && this.call <= 0;
    if (loud) {
      this.call = 1.6;
      g.audio.play('whistle', { pos: this.pos, vol: 0.7 });
      void g.ui.remark?.('You', [pick(['Mind your back!', 'Coming through!', 'Hot oil, hot oil!', 'Careful, it is heavy!'])]);
    }
    const soon = (this.ear -= dt) <= 0;
    if (soon) this.ear = 0.45;
    for (const n of g.npcs.list as unknown as Person[]) {
      if (n === this.keeper || this.people.includes(n)) continue;
      const dx = n.position.x - this.pos.x,
        dz = n.position.z - this.pos.z,
        d = Math.hypot(dx, dz);
      if (d > 13) continue;
      const f = dx * s + dz * c,
        l = dx * c - dz * s;
      if (loud || (soon && this.v > 0.6 && f > 0 && f < 3.2 && Math.abs(l) < 0.9)) n.hear(me);
      if (Math.abs(f) < 1.15 && Math.abs(l) < 0.7 && Math.abs(this.v) > 0.3) {
        const k = l < 0 ? -1 : 1;
        n.nudge(c * k * 1.6 * dt + s * this.v * dt * 0.7, -s * k * 1.6 * dt + c * this.v * dt * 0.7);
        if (this.v > 1 && !this.touched.has(n)) {
          this.touched.add(n);
          this.hits++;
          this.sway = Math.min(1.1, this.sway + 0.12 * this.load.loose);
          void g.ui.remark?.('Somebody', [pick(['My foot!', 'Have you no eyes?', 'Slowly, {brother}!', 'This is a lane, not a racetrack!'])]);
        }
        this.v *= 1 - Math.min(1, 1.6 * dt);
      }
    }
  }
  private touched = new Set<Person>();
  tick(dt: number) {
    const g = this.g,
      e = g.input.pressed('KeyE');
    if (!this.packed || !this.cart || !this.to) return;
    if (this.done < 0) this.t += dt;
    this.drive(dt);
    this.set(dt);
    this.crowd(dt);
    const d = Math.hypot(this.pos.x - this.to.x, this.pos.z - this.to.z),
      still = Math.abs(this.v) < 0.35,
      lost = this.pieces.filter((p) => p.at === 'ground' && p.o.position.distanceTo(this.pos) < 3.4),
      there = d < 4.2;
    let main: [string, Pair] | undefined;
    if (this.done >= 0) this.unload(dt, e);
    else if (lost.length && !this.pieces.some((p) => p.at === 'lift')) {
      if (still) {
        main = ['E', ['Put it back on the cart']];
        if (e) {
          const p = lost[0];
          p.at = 'lift';
          p.t = 0;
          p.from.copy(p.o.position);
          this.L.rest(-0.4);
        }
      }
    } else if (there && still && this.held) {
      main = ['E', ['Unload']];
      if (e) {
        this.done = 0;
        this.v = 0;
      }
    }
    if (this.done < 0 && !this.held && !this.pieces.some((p) => p.at === 'ground' || p.at === 'fall')) {
      g.ui.toast(['Nothing left on the cart'], ['No load, no pay.']);
      this.L.finish();
      return;
    }
    const k = this.load,
      on = `${this.held} of ${k.n} on the cart`;
    if (this.done < 0)
      this.L.ui.panel(
        {
          title: [`A cart of ${k.name}`],
          note: [
            k.melts
              ? `${on}, ${Math.round(this.ice ** 3 * 100)} % of the ice left. ${this.pay} afghani`
              : this.t < this.par
                ? `${on}. ${this.pay} afghani, and more if you are quick`
                : `${on}. ${this.pay} afghani`,
          ],
          main,
          gauge: { t: ['How firmly the load stands'], lo: 0.45, hi: 1 },
          keys: [
            ['W S', ['Push, pull back']],
            ['Shift', ['Faster']],
            ['Q', ['Call out']],
            ['X', ['Leave the cart']],
          ],
        },
        1 - Math.min(1, this.sway),
      );
  }
  /** One piece after the other goes to the shopkeeper; then he pays, and has something to take along. */
  private unload(dt: number, e: boolean) {
    const s = this.to!;
    if (this.next >= 0) {
      this.done += dt;
      const on = this.pieces.find((p) => p.at === 'cart');
      if (this.done > 0.45 && on) {
        this.done = 0;
        on.at = 'gone';
        const i = this.next++,
          x = 0.55 + (i % 3) * 0.45,
          q = V(s.x + Math.cos(s.yaw) * x + Math.sin(s.yaw) * 0.55, 0, s.z - Math.sin(s.yaw) * x + Math.cos(s.yaw) * 0.55);
        on.o.position.set(q.x, this.g.world.floorAt(q.x, q.z, s.y + 0.5) + Math.floor(i / 3) * 0.28, q.z);
        on.o.rotation.set(0, s.yaw + 0.1 * i, 0);
        this.g.audio.play('load_down', { pos: on.o.position });
      } else if (!on && this.done > 0.6) this.paid();
      this.L.ui.panel({ title: [`A cart of ${this.load.name}`], note: ['Unloading'], keys: [] });
      return;
    }
    this.L.ui.panel({
      title: ['Push a cart in Mandawi'],
      note: [`${this.earned} afghani from ${this.trips} ${this.trips === 1 ? 'load' : 'loads'}`],
      main: this.packed ? ['E', ['Take the next load']] : undefined,
      keys: [['X', ['Finish work']]],
    });
    if (e && this.packed) this.go(this.pos, SHOPS[this.goal][2]);
  }
  private paid() {
    const k = this.load,
      whole = this.next / k.n,
      melt = k.melts ? this.ice ** 3 : 1,
      quick = !k.melts && this.t < this.par ? Math.round((this.pay * 0.3) / 5) * 5 : 0,
      n = Math.max(5, Math.round((this.pay * whole * melt - Math.min(this.hits * 5, this.pay * 0.3)) / 5) * 5) + (whole === 1 ? quick : 0),
      clean = whole === 1 && !this.hits;
    this.next = -1;
    this.trips++;
    this.earned += n;
    this.L.pay(n, [whole < 1 ? `${Math.round(whole * k.n)} of ${k.n} arrived.` : quick ? 'All there, and quickly too.' : k.melts ? `${Math.round(melt * 100)} % of the ice arrived.` : 'All there.']);
    this.L.done(this.info.id, n);
    this.L.friend('The cart owner', 1);
    this.g.ui.hush();
    void this.g.ui.say(
      SHOPS[this.goal][2],
      [whole < 0.6 ? 'Where is the rest? On the road?' : clean ? pick(['Not a scratch. Will you come every day?', 'You push like the porters of Mandawi.']) : this.hits > 1 ? 'I heard you coming. So did all the feet in the lane.' : 'Good. Put it there, by the wall.'],
      undefined,
      3,
    );
    this.g.ui.unmark('cart');
    /* what he takes along from here */ this.packed = false;
    const left = this.pieces;
    this.pieces = [];
    this.stock.push(...left);
    void this.fill().then(() => (this.packed = !!this.root));
  }
  /** unloaded goods, until he is gone */ private stock: Piece[] = [];
  pose(r: Rig, h: Hands) {
    if (this.done >= 0 && this.next < 0) return;
    r.speed = Math.abs(this.v) + Math.abs(this.turn) * 0.5;
    r.back = this.v < -0.05;
    h.bend(0.14 + 0.16 * clamp(this.v / 2.5) + 0.1 * (this.v > 0.2 ? 1 : 0));
    for (const i of [0, 1]) h.body(i, V(i ? -0.3 : 0.3, 0.86 - (i ? -1 : 1) * this.lean * 0.3, 0.5), { f: V(0, -0.2, 1), n: V(0, -1, 0), grip: 0.9, quick: 30 });
  }
  end() {
    const P = this.L.hero;
    P.mount = null;
    if (P.rig) P.rig.back = false;
    this.v = this.turn = 0;
    this.hum('handcart', 0);
    this.g.ui.unmark('cart');
    this.L.ui.way(null);
    this.touched.clear();
    this.done = -1;
    const k = this.keeper;
    if (k) {
      this.people.push(k);
      this.keeper = null;
    }
    if (this.trips) this.g.ui.toast([`${this.trips} ${this.trips === 1 ? 'load' : 'loads'}`], [`${this.earned} afghani earned.`]);
  }
  hide() {
    for (const p of this.stock) {
      p.o.removeFromParent();
      drop(p.o);
    }
    this.stock = [];
    this.clearLoad();
    this.cart?.removeFromParent();
    if (this.cart) drop(this.cart);
    this.cart = null;
    this.packed = false;
    super.hide();
  }
  can() {
    return super.can() && (!this.root || (!!this.cart && this.packed && (this.shops ||= this.stops.some((s) => s)) && Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z) < 3));
  }
  protected spent: Pair = ['the cart is out'];
}
