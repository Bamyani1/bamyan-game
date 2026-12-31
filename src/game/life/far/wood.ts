import { digits, type Pair } from '../../../core/read';
import * as THREE from 'three';
import type { Rig } from '../../../actors/rig';
import type { Spot } from '../../kit';
import { Act, type Info } from '../act';
import { Hands, V, clamp, ease, palmAt } from '../hands';
import { Puffs, box, mats, mesh, rod, std } from '../things';
import { housesBy, middle } from './land';
/** Logs of one job, afghani for each, height of the block and of a log. */
const LOGS = 10,
  EACH = 6,
  /** more for a log split right in the middle of the green */ EXTRA = 6,
  BLOCK = 0.4,
  H = 0.4,
  Z = 0.86,
  LONG = 0.72;
const rnd = (a: number, b = 0) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const BARK = new THREE.Color(0x8c8672),
  CUT = new THREE.Color(0xd2b584),
  RING = new THREE.Color(0xa98654),
  wood = () => std(0xffffff, 0.92, { vertexColors: true, side: THREE.DoubleSide });
/** Poplar, standing on its end: a whole log, or one half with its flat side at x = 0. */
function log(r: number, seed: number, half = false) {
  const p: number[] = [],
    c: number[] = [],
    ix: number[] = [],
    n = half ? 14 : 26,
    A = half ? Math.PI : Math.PI * 2,
    R = (i: number) => r * (1 + 0.06 * Math.sin(i * 1.7 + seed) + 0.04 * rnd(i % 26, seed)),
    at = (i: number, y: number, k = 1) => {
      const a = -Math.PI / 2 + (i / n) * A,
        q = R(half ? i : i % n) * k;
      return [Math.cos(a) * q, y, Math.sin(a) * q];
    },
    put = (v: number[], q: THREE.Color, s = 1) => {
      p.push(...v);
      c.push(q.r * s, q.g * s, q.b * s);
      return p.length / 3 - 1;
    };
  /* bark: grey and smooth like poplar, with darker scars across it */ const Y = 6,
    tone = (i: number, k: number) => 0.86 + rnd(i % (half ? 99 : n), k * 7 + seed) * 0.18 - (rnd(i % (half ? 99 : n), k + seed * 3) > 0.86 ? 0.34 : 0),
    v: number[][] = [];
  for (let i = 0; i <= n; i++) {
    v.push([]);
    for (let k = 0; k <= Y; k++) v[i].push(put(at(i, (k / Y) * H, 1 + 0.03 * Math.sin(k * 2 + seed + i * 0.9)), BARK, tone(i, k)));
  }
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < Y; k++) ix.push(v[i][k], v[i + 1][k + 1], v[i + 1][k], v[i][k], v[i][k + 1], v[i + 1][k + 1]);
    for (const y of [0, H]) {
      const m = put([0, y, 0], RING),
        u = put(at(i, y, 0.93), CUT),
        v = put(at(i + 1, y, 0.93), CUT),
        w = put(at(i, y), BARK, 0.8),
        z = put(at(i + 1, y), BARK, 0.8);
      ix.push(m, u, v, u, w, z, u, z, v);
    }
  }
  if (half)
    for (let i = 0; i < 6; i++) {
      const y0 = (i / 6) * H,
        y1 = ((i + 1) / 6) * H,
        s = 0.88 + rnd(i, seed) * 0.2,
        x0 = (rnd(i, seed + 1) - 0.5) * 0.012,
        x1 = (rnd(i + 1, seed + 1) - 0.5) * 0.012,
        a = put([x0, y0, -r], CUT, s),
        b = put([x0, y0, r], CUT, s),
        d = put([x1, y1, r], CUT, s),
        e = put([x1, y1, -r], CUT, s);
      ix.push(a, b, d, a, d, e);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
/** Poplar logs split for the winter of a house in the Foladi valley: turn the crack to the axe, and hit with the right swing. */
export class Wood extends Act {
  info: Info = {
    id: 'wood',
    title: 'Split firewood',
    dari: 'هیزم‌شکنی',
    icon: 'bricks',
    note: [
      'Turn the crack in the log towards you, lift the axe and let go in the green. Thick logs need a high swing. 6 afghani a log when all ten are split, 20 more for clean work.',
      'درز کنده را طرف خودت دور بده، تبر را بالا کن و در رنگ سبز ایلا کن. کنده غور را از بلندتر بزن. هر کنده ۶ افغانی وقتی هر ده شکست، و ۲۰ دیگر برای کار پاک.',
    ],
    hours: [6, 18.5],
  };
  r = 2.4;
  room: [number, number] = [3, 0.8];
  mode: 'set' | 'aim' | 'hit' | 'stuck' | 'split' = 'set';
  u = 0;
  n = 0;
  power = 0;
  turn = 0;
  clean = 0;
  private weak = 0;
  private up = false;
  private one: THREE.Mesh | null = null;
  private bits: THREE.Mesh[] = [];
  private crack: THREE.Mesh | null = null;
  private heap: THREE.Mesh[] = [];
  private tool: THREE.Group | null = null;
  private chips: Puffs | null = null;
  find(): Spot {
    const w = this.g.world,
      x = -4838,
      z = 5232;
    if (!w.known(x, z)) return { x, z, y: w.heightAt(x, z), yaw: 0 };
    const h = housesBy(w, x, z, 200)
      .map((b) => middle(b.p))
      .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0] ?? { x, z };
    return this.L.clearing('wood_house', h.x, h.z);
  }
  label(): Pair {
    return ['Split ten logs, 60 afghani', 'ده کنده چوب بشکن، ۶۰ افغانی'];
  }
  protected spent: Pair = ['All the wood is split, come back tomorrow', 'همه چوب شکسته شد، صبا باز بیا'];
  /** Thickness of log i in metres. */ size(i: number) {
    return 0.085 + rnd(i, 41) * 0.06;
  }
  /** The green part of the swing for the log on the block. */
  get band(): [number, number] {
    const lo = 0.3 + ((this.size(this.n) - 0.085) / 0.06) * 0.42 - this.weak;
    return [Math.max(0.12, lo), Math.max(0.12, lo) + 0.19];
  }
  /** split with a perfect swing, and whether this one was */ private best = 0;
  private right = false;
  get off() {
    /* the crack goes right across: half a turn is the same again */ return Math.abs(Math.atan2(Math.sin(2 * this.turn), Math.cos(2 * this.turn))) / 2;
  }
  build(root: THREE.Group) {
    this.n = this.closed ? LOGS : 0;
    this.best = 0;
    this.right = false;
    this.clean = 0;
    this.heap = [];
    this.bits = [];
    const M = mats(),
      W = wood();
    const b = mesh(log(0.25, 5), W, 0, 0, Z, root);
    b.scale.set(1, BLOCK / H, 1);
    this.solid(0, BLOCK / 2, Z, 0.24, BLOCK / 2, 0.24);
    for (let i = 0; i < LOGS; i++) {
      const o = mesh(log(this.size(i), i), W, 0, 0, 0, root),
        row = i < 4 ? 0 : i < 7 ? 1 : i < 9 ? 2 : 3,
        k = i - [0, 4, 7, 9][row];
      o.rotation.set(0, 0.2 + rnd(i) * 0.1, Math.PI / 2 + 0.02, 'YXZ');
      o.position.set(-1.1 + rnd(i, 2) * 0.05, 0.12 + row * 0.21, 0.35 + k * 0.29 + row * 0.145);
      o.visible = i >= this.n;
      this.heap.push(o);
    }
    this.heap.reverse();
    if (this.closed) for (let i = 0; i < LOGS * 2; i++) this.stack(this.piece(i), i);
    this.crack = mesh(box(0.007, 0.003, 0.17), std(0x33241a, 1), 0, 0, 0, root);
    this.crack.castShadow = false;
    this.crack.visible = false;
    const t = (this.tool = new THREE.Group());
    mesh(rod(0.016, 0.78, 10).rotateX(Math.PI / 2), M.wood, 0, 0, 0.34, t);
    const s = new THREE.Shape();
    s.moveTo(-0.035, 0.035);
    s.lineTo(0.03, 0.03);
    s.lineTo(0.045, -0.12);
    s.quadraticCurveTo(0, -0.145, -0.055, -0.13);
    s.lineTo(-0.035, 0.035);
    const e = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: false }).translate(0, 0, -0.011).rotateY(-Math.PI / 2), M.iron, 0, 0, LONG, t);
    e.castShadow = true;
    root.add(t);
    this.rest();
    this.chips = new Puffs(5, 0xd8c092, 0.05, -1.2, 0.5, 0.9);
    root.add(this.chips.o);
    const o = this.person('elder_man', 'The old man of the house', 1.9, 1.9, -2.4);
    o.brain = () => {
      o.ts = 0;
    };
  }
  private rest() {
    this.tool?.position.set(0.12, BLOCK + 0.1, Z - 0.5);
    this.tool?.rotation.set(0.12, 0.1, 0);
  }
  private piece(i: number) {
    const o = mesh(log(this.size(i >> 1), i >> 1, true), wood(), 0, 0, 0, this.root!);
    return o;
  }
  /** Place of half i in the pile. */
  private stack(o: THREE.Mesh, i: number) {
    let row = 0,
      k = i;
    while (k >= 6 - row) {
      k -= 6 - row;
      row++;
    }
    o.position.set(1.05 + H / 2, 0.075 + row * 0.14, 0.1 + k * 0.25 + row * 0.125);
    o.rotation.set(0, 0, Math.PI / 2);
    o.rotateY(Math.PI / 2 + (rnd(i) - 0.5) * 0.5);
  }
  begin() {
    this.mode = 'set';
    this.u = 0;
    this.power = 0;
    this.at = { x: 0, z: 0, yaw: 0 };
    this.look(
      [
        [-1.9, 1.75, -1.35],
        [1.9, 1.75, -1.35],
        [-1, 2.2, -2.2],
        [1, 2.2, -2.2],
      ],
      [0.05, 0.85, 0.7],
      50,
    );
    void this.g.ui.say(
      'The old man of the house',
      ['Look for the crack in the log. Turn it towards you, then hit it there.', 'درز چوب را پیدا کن. طرف خود دورش بده، باز همانجا بزن.'],
      undefined,
      3.8,
    );
  }
  tick(dt: number) {
    const i = this.g.input,
      top = BLOCK + H;
    this.chips?.update(dt, false, 0.2);
    let main: [string, Pair] | undefined;
    if (this.mode === 'set') {
      if (!this.u) {
        this.turn = (0.7 + rnd(this.n, 8) * 0.8) * (rnd(this.n, 9) > 0.5 ? 1 : -1);
        this.weak = 0;
        this.one = mesh(log(this.size(this.n), this.n), wood(), 0, BLOCK, Z, this.root!);
        this.g.engine.adopt(this.one);
        this.heap[this.n].visible = false;
      }
      this.u += dt / 0.7;
      const k = ease(this.u);
      this.one!.position.set(-1 + k, 0.4 + 0.35 * Math.sin(k * Math.PI) + (BLOCK - 0.4) * k, 0.6 + (Z - 0.6) * k);
      this.one!.rotation.set(0, this.turn, (1 - k) * 1.5, 'YXZ');
      if (this.u >= 1) {
        this.one!.position.set(0, BLOCK, Z);
        this.one!.rotation.set(0, this.turn, 0);
        this.mode = 'aim';
        this.power = 0;
        this.up = false;
        this.g.audio.play('load_down', { pos: this.w(0, BLOCK, Z), vol: 0.35 });
      }
    } else if (this.mode === 'aim') {
      const d = (i.down('KeyA') ? 1 : 0) - (i.down('KeyD') ? 1 : 0);
      if (this.power < 0.05) this.turn += d * dt * 1.3;
      this.one!.rotation.y = this.turn;
      if (i.pressed('KeyE')) this.up = true;
      if (this.up && i.down('KeyE')) this.power = Math.min(1, this.power + dt / 1.25);
      else if (this.up) {
        this.up = false;
        if (this.power > 0.1) {
          this.mode = 'hit';
          this.u = 0;
        } else this.power = 0;
      }
      main = ['E', this.up ? ['Let go in the green, best on the gold', 'در رنگ سبز ایلا کن'] : ['Hold to lift the axe', 'بگیر تا تبر بالا شود']];
    } else if (this.mode === 'hit') {
      this.u += dt / 0.17;
      if (this.u >= 1) this.strike(top);
    } else if (this.mode === 'stuck') {
      this.u += dt / 0.8;
      if (this.u >= 1) {
        this.mode = 'aim';
        this.power = 0;
        this.up = false;
      }
    } else {
      this.u += dt / 0.95;
      const wild = this.power > this.band[1],
        w = wild ? 1.7 : 1;
      this.bits.forEach((o, k) => {
        const s = k ? -1 : 1,
          a = clamp(this.u / 0.5),
          e = ease((this.u - 0.55) / 0.45);
        if (e <= 0) {
          o.position.set(s * (0.02 + 0.42 * a * w), BLOCK * (1 - a * a) + 0.12 * a, Z);
          o.rotation.set(0, k ? Math.PI : 0, -s * 1.45 * a);
        } else {
          _a.copy(o.position);
          _q.copy(o.quaternion);
          this.stack(o, this.n * 2 + k);
          o.position.lerp(_a, 1 - e);
          o.quaternion.slerp(_q, 1 - e);
        }
      });
      if (this.u >= 1) {
        this.bits.forEach((o, k) => this.stack(o, this.n * 2 + k));
        this.bits = [];
        this.right = false;
        this.n++;
        this.u = 0;
        this.mode = 'set';
        if (this.n >= LOGS) {
          this.finish();
          return;
        }
      }
    }
    if (this.crack) {
      this.crack.visible = this.mode === 'aim' || this.mode === 'hit' || this.mode === 'stuck';
      this.crack.position.set(0, top + 0.002, Z);
      this.crack.rotation.y = this.turn;
      this.crack.scale.set(1 + this.weak * 14, 1, (this.size(this.n) * 2) / 0.18);
    }
    const b = this.band,
      ok = this.off < 0.22;
    this.L.ui.panel(
      {
        title: [this.info.title, this.info.dari],
        note: [
          `Log ${Math.min(LOGS, this.n + 1)} of ${LOGS}. ${this.mode !== 'aim' ? `${this.clean} with one swing${this.best ? `, ${this.best} perfect` : ''}` : ok ? 'The crack points at you' : 'Turn the crack towards you'}`,
          `کنده ${digits(Math.min(LOGS, this.n + 1))} از ${digits(LOGS)}. ${this.mode !== 'aim' ? `${digits(this.clean)} به یک ضربه` : ok ? 'درز طرف خودت است' : 'درز را طرف خودت دور بده'}`,
        ],
        main,
        keys: [
          ['A D', ['Turn the log', 'کنده را دور بده']],
          ['X', ['Leave', 'برو']],
        ],
        gauge:
          this.mode === 'aim' || this.mode === 'hit'
            ? { t: ['How high', 'چقدر بلند'], lo: b[0], hi: b[1], best: this.weak ? undefined : this.heart(...b) }
            : this.right
              ? { t: [`Perfect, ${EXTRA} afghani extra`], lo: b[0], hi: b[1], best: this.heart(...b), hit: true }
              : undefined,
      },
      this.power,
    );
  }
  private strike(top: number) {
    const [lo, hi] = this.band,
      p = this.w(0, top, Z),
      ok = this.off < 0.22,
      g = this.g;
    this.L.rest(-0.45);
    this.u = 0;
    if (this.chips) {
      this.chips.o.position.set(0, top, Z);
      this.chips.update(1, true, 0.6);
    }
    g.audio.play('hammer_one', { pos: p, rate: 0.55, vol: 0.9 });
    if (!ok || this.power < lo) {
      this.mode = 'stuck';
      this.weak = Math.min(0.3, this.weak + (ok ? 0.14 : 0.05));
      g.ui.toast(
        ok ? ["It's stuck", 'تبر بند ماند'] : ['Wrong side', 'طرف غلط'],
        ok
          ? ['The crack is wider now. Lift the axe a little higher.', 'درزش حالا کلان‌تر است. تبر را کمی بالاتر ببر.']
          : ['Turn the crack towards you with A and D.', 'با {A} و {D} درز را طرف خودت دور بده.'],
      );
      return;
    }
    if (!this.weak && this.power <= hi) {
      this.clean++;
      this.right = this.perfect(this.power, this.heart(lo, hi));
      if (this.right) this.best++;
    }
    else if (this.power > hi) {
      g.audio.play('load_down', { pos: p, vol: 0.8 });
      g.ui.toast(['Too hard', 'بسیار محکم'], ['A thin log needs a lower swing.', 'کنده باریک را از پایین‌تر بزن.']);
    }
    this.mode = 'split';
    this.one!.removeFromParent();
    this.one!.geometry.dispose();
    this.one = null;
    this.bits = [0, 1].map((k) => {
      const o = this.piece(this.n * 2 + k);
      o.position.set(0, BLOCK, Z);
      o.rotation.y = k ? Math.PI : 0;
      g.engine.adopt(o);
      return o;
    });
    g.audio.play('load_down', { pos: p, vol: 0.6, rate: 1.4 });
  }
  private finish() {
    this.reward();
    this.L.stop();
  }
  private reward() {
    this.closed = true;
    const all = this.clean >= LOGS - 2,
      n = LOGS * EACH + (all ? 20 : 0) + this.best * EXTRA;
    this.L.pay(n, all ? ['Split with a good eye', 'با چشم تیز شکستی'] : ['Firewood for the winter', 'چوب سوخت برای زمستان']);
    this.L.done('wood', this.clean);
    this.L.friend('The old man of the house', 1);
    void this.g.ui.say('The old man of the house', ['Thank you. Now we have firewood for the winter.', 'تشکر. حالا برای زمستان چوب داریم.'], undefined, 3.8);
  }
  /** Butt of the axe and its angle over the level, in the space of the body. */
  private swing(b: THREE.Vector3) {
    const k = this.mode === 'aim' ? ease(this.power * 1.05) : this.mode === 'hit' ? ease(this.power * 1.05) * (1 - this.u ** 2) : 0,
      j = this.mode === 'stuck' ? Math.sin(this.u * 25) * 0.05 * (1 - this.u) : 0;
    b.set(0, 0.86 + 0.66 * k + j, 0.17 + 0.12 * k);
    return this.mode === 'set' || this.mode === 'split' ? -0.5 : -0.02 + 2.1 * k + j;
  }
  pose(_r: Rig, h: Hands) {
    const t = this.swing(_b),
      k = clamp(t / 2.1),
      a = V(0, Math.sin(t), Math.cos(t));
    h.look = -0.35 + 0.2 * k;
    h.bend(0.32 * (1 - k));
    h.stance(1);
    h.body(0, _b.clone().addScaledVector(a, 0.02), { f: V(-0.25, -Math.cos(t), Math.sin(t)), n: V(-1, 0, 0), grip: 0.95, quick: 30 });
    h.body(1, _b.clone().addScaledVector(a, 0.14 + 0.3 * k), { f: V(0.25, -Math.cos(t), Math.sin(t)), n: V(1, 0, 0), grip: 0.95, quick: 30 });
  }
  posed(r: Rig) {
    const t = this.tool;
    if (!t || !this.root) return;
    const a = this.swing(_b);
    this.root.worldToLocal(palmAt(r, 0, _a));
    this.root.worldToLocal(palmAt(r, 1, _b));
    t.position.copy(_a).lerp(_b, 0.5);
    t.position.x = (_a.x + _b.x) / 2;
    t.rotation.set(-a, 0, 0);
    t.translateZ(-0.1 - 0.15 * clamp(a / 2.1));
  }
  end() {
    this.at = null;
    if (this.mode === 'split') {
      this.bits.forEach((o, k) => this.stack(o, this.n * 2 + k));
      this.bits = [];
      if (++this.n >= LOGS && !this.closed) this.reward();
    } else if (this.one) {
      this.one.removeFromParent();
      this.one.geometry.dispose();
      this.heap[this.n].visible = true;
    }
    this.one = null;
    if (this.crack) this.crack.visible = false;
    this.rest();
  }
  hide() {
    this.one = this.crack = null;
    this.tool = null;
    this.chips = null;
    this.heap = [];
    this.bits = [];
    super.hide();
  }
}
const _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _q = new THREE.Quaternion();
