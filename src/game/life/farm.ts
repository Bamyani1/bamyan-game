import { digits, type Pair } from '../../core/read';
import * as THREE from 'three';
import type { Rig } from '../../actors/rig';
import type { Life } from './index';
import type { Spot } from '../kit';
import { Act, type Info } from './act';
import { Hands, V, clamp, ease, palmAt } from './hands';
import { Puffs, box, mats, mesh, rod, std } from './things';
/** A ploughed plot on level ground south of the river. All stages face +x, so stage z is world x and stage -x is world z. */
export const ROWS = 4,
  LEN = 6.4,
  GAP = 0.8;
const FX = -253,
  FZ = 259,
  YAW = Math.PI / 2,
  _v = new THREE.Vector3(),
  _w = new THREE.Vector3(),
  _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _o = new THREE.Object3D();
export const rnd = (a: number, b = 0) => {
  const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return q - Math.floor(q);
};
export const ridge = (i: number) => -0.4 - GAP * i;
const at = (L: Life, dx: number, dz: number): Spot => ({ x: FX + dx, z: FZ + dz, y: L.g.world.heightAt(FX + dx, FZ + dz), yaw: YAW });
/** Leaves and blades as one coloured mesh. */
class Leafy {
  p: number[] = [];
  c: number[] = [];
  n: number[] = [];
  leaf(o: THREE.Vector3, d: THREE.Vector3, len: number, w: number, col: THREE.Color, tip = col) {
    const s = _v.crossVectors(d, V(0, 1, 0));
    if (s.lengthSq() < 1e-4) s.set(1, 0, 0);
    s.normalize().multiplyScalar(w);
    const m = o.clone().addScaledVector(d, len * 0.5),
      e = o.clone().addScaledVector(d, len);
    e.y -= len * 0.12;
    const pts = [o, m.clone().add(s), e, o, e, m.clone().sub(s)];
    pts.forEach((q, i) => {
      this.p.push(q.x, q.y, q.z);
      this.n.push(d.x * 0.3, 0.9, d.z * 0.3);
      (i === 2 || i === 4 ? tip : col).toArray(this.c, this.c.length);
    });
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
}
export const leafMat = () => std(0xffffff, 0.85, { vertexColors: true, side: THREE.DoubleSide });
export function potato() {
  const b = new Leafy(),
    a = new THREE.Color(0x3f6326),
    c = new THREE.Color(0x5f8436);
  for (let s = 0; s < 6; s++) {
    const k = (s / 6) * 6.28 + rnd(s) * 0.7,
      h = 0.16 + rnd(s, 1) * 0.14;
    for (let i = 0; i < 6; i++) {
      const u = 0.35 + i * 0.13,
        y = k + (i % 2 ? 1.1 : -1.1) * (0.5 + rnd(s, i)),
        o = V(Math.cos(k) * 0.17 * u, h * u * 1.2, Math.sin(k) * 0.17 * u);
      b.leaf(o, V(Math.cos(y), 0.35 - 0.1 * i * 0.6, Math.sin(y)).normalize(), 0.11 + rnd(i, s) * 0.05, 0.032, a.clone().lerp(c, rnd(s, i + 7)), c);
    }
  }
  return b.geo();
}
function weed() {
  const b = new Leafy(),
    a = new THREE.Color(0x6c7a3c),
    c = new THREE.Color(0x9a9a55);
  for (let i = 0; i < 9; i++) {
    const k = rnd(i, 3) * 6.28;
    b.leaf(V(0, 0, 0), V(Math.cos(k) * 0.6, 0.9, Math.sin(k) * 0.6).normalize(), 0.09 + rnd(i, 4) * 0.08, 0.007, a, c);
  }
  return b.geo();
}
function wheat(n: number, r: number, h0: number) {
  const b = new Leafy(),
    lo = new THREE.Color(0xa08f4e),
    hi = new THREE.Color(0xcbb272),
    ear = new THREE.Color(0xd9be7c);
  for (let i = 0; i < n; i++) {
    const k = rnd(i, 9) * 6.28,
      q = Math.sqrt(rnd(i, 10)) * r,
      h = h0 * (0.86 + rnd(i, 11) * 0.28),
      o = V(Math.cos(k) * q, 0, Math.sin(k) * q),
      d = V(Math.cos(k) * 0.1, 1, Math.sin(k) * 0.1).normalize();
    b.leaf(o, d, h, 0.0045, lo, hi);
    const e = o.clone().addScaledVector(d, h * 0.9);
    b.leaf(e, V(Math.cos(k) * 0.5, 0.85, Math.sin(k) * 0.5).normalize(), 0.11, 0.011, ear, ear);
    if (i % 3 === 0) b.leaf(o.clone().addScaledVector(d, h * 0.35), V(Math.cos(k + 1), 0.6, Math.sin(k + 1)).normalize(), 0.18, 0.006, lo, hi);
  }
  return b.geo();
}

/** Shared by the row jobs: walking along a row, one stroke at a time. */
export abstract class Rows extends Act {
  sight = 130;
  r = 2.6;
  room: [number, number] = [5.5, 3.5];
  protected row = 0;
  protected s = 0;
  protected u = -1;
  protected beat = 0;
  protected from = 0;
  protected made = 0;
  protected full: boolean[] = Array(ROWS).fill(false);
  protected abstract steps: number;
  protected abstract pay: number;
  protected abstract unit: Pair;
  protected abstract time: number;
  protected z = 0;
  can() {
    return super.can() && this.full.includes(false);
  }
  protected y(x: number, z: number) {
    this.w(x, 0, z, _w);
    return this.g.world.heightAt(_w.x, _w.z) - this.spot.y;
  }
  protected next() {
    this.row = this.full.indexOf(false);
    this.s = 0;
    this.z = 0;
    this.from = 0;
  }
  /** A row left half way goes on where it stopped. */
  protected resume() {
    this.z = (this.s / this.steps) * LEN;
    this.side();
  }
  /** Seen from the side and a little in front, so the tool is in the picture; the mouse still turns it. */
  protected side() {
    const c = this.g.player.camera;
    c.yaw = this.spot.yaw - 2;
    c.pitch = -0.2;
  }
  protected walk(dt: number, side: number) {
    const goal = (this.s / this.steps) * LEN;
    const d = goal - this.z,
      v = clamp(d * 5, -1.4, 1.1) * dt;
    this.z = Math.abs(v) > Math.abs(d) ? goal : this.z + v;
    this.at = { x: ridge(this.row) + side, z: this.z, yaw: 0 };
    this.pace = Math.abs(v) / Math.max(dt, 1e-3);
  }
  protected pace = 0;
  protected rowDone() {
    this.full[this.row] = true;
    this.made += this.pay;
    this.L.pay(this.pay, this.unit);
    this.L.done(this.info.id, this.full.filter(Boolean).length);
    if (this.full.includes(false)) this.next();
    else {
      this.g.ui.toast([this.info.title, this.info.dari], ['The whole plot is done. The farmer is pleased.', 'تمام زمین خلاص شد. دهقان خوش است.']);
      this.L.friend('The farmer', 1);
      this.L.stop();
    }
  }
  hide() {
    this.full.fill(false);
    this.row = this.s = 0;
    super.hide();
  }
}

/** Hoe the earth up round the potato plants, row by row. */
export class Hoe extends Rows {
  info: Info = {
    id: 'hoe',
    title: 'Hoe the potatoes',
    dari: 'خیشاوه کچالو',
    icon: 'hoe',
    note: ['Pull the earth up round the plants. 25 afghani for each row.', 'خاک را دور بته‌ها بالا کن. هر جویه ۲۵ افغانی.'],
    hours: [6, 18.5],
  };
  protected steps = 12;
  protected pay = 25;
  protected unit: Pair = ['One row of potatoes', 'یک جویه کچالو'];
  protected time = 1.05;
  private soil: THREE.Mesh | null = null;
  private weeds: THREE.InstancedMesh | null = null;
  private tool: THREE.Object3D | null = null;
  private dust: Puffs | null = null;
  private done: number[] = [];
  private struck = false;
  private good = 0;
  season = {
    when: (y: { crop: number; turn: number }) => y.crop > 0.55 && y.turn < 0.3,
    not: ['Nothing is growing now, come back in late spring', 'حالا چیزی سبز نمی‌شود، آخر بهار بیا'] as Pair,
  };
  find() {
    return at(this.L, 0, 0);
  }
  label(): Pair {
    return ['Hoe the potato rows, 25 afghani a row', 'جویه‌های کچالو را بیل بزن، هر جویه ۲۵ افغانی'];
  }
  build(root: THREE.Group) {
    this.done = Array(ROWS).fill(0);
    const nx = 45,
      nz = 40,
      g = new THREE.PlaneGeometry(1, 1, nx, nz);
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array((nx + 1) * (nz + 1) * 3), 3));
    this.soil = mesh(g, std(0xffffff, 1, { vertexColors: true }), 0, 0, 0, root);
    this.soil.castShadow = false;
    this.shape();
    const P = 17,
      pm = new THREE.InstancedMesh(potato(), leafMat(), ROWS * P),
      wm = (this.weeds = new THREE.InstancedMesh(weed(), leafMat(), ROWS * 40));
    for (let i = 0; i < ROWS; i++) {
      for (let k = 0; k < P; k++) {
        const x = ridge(i) + (rnd(i, k) - 0.5) * 0.06,
          z = 0.45 + (k / P) * LEN;
        _o.position.set(x, this.y(x, z) + 0.13, z);
        _o.rotation.set(0, rnd(k, i + 5) * 6.28, 0);
        _o.scale.setScalar(0.85 + rnd(k, i) * 0.4);
        _o.updateMatrix();
        pm.setMatrixAt(i * P + k, _o.matrix);
      }
      for (let k = 0; k < 40; k++) this.weed(i, k, 1);
    }
    pm.castShadow = pm.receiveShadow = wm.receiveShadow = true;
    root.add(pm, wm);
    const t = (this.tool = new THREE.Group()),
      M = mats();
    mesh(rod(0.016, 1.3, 10).rotateX(Math.PI / 2), M.wood, 0, 0, 0.5, t);
    const b = mesh(box(0.17, 0.2, 0.006), M.iron, 0, -0.09, 1.13, t);
    b.rotation.x = 0.32;
    mesh(rod(0.024, 0.06, 10).rotateX(Math.PI / 2), M.iron, 0, 0, 1.12, t);
    root.add(t);
    this.rest();
    this.dust = new Puffs(4, 0x9a7c5c, 0.34, 0.25, 0.8, 0.35);
    root.add(this.dust.o);
    const f = this.person('man_c', 'The farmer', -1.3, -0.9, 0.7);
    f.brain = () => {
      f.ts = 0;
    };
  }
  private rest() {
    this.tool?.position.set(0.62, 0.05, 0.1);
    this.tool?.rotation.set(0, 0.2, Math.PI / 2);
  }
  private weed(i: number, k: number, s: number) {
    const z = 0.3 + ((k + rnd(k, i)) / 40) * LEN,
      x = ridge(i) + (rnd(i, k + 20) - 0.5) * 0.6;
    _o.position.set(x, this.y(x, z) + 0.05, z);
    _o.rotation.set(0, rnd(k) * 6.28, 0);
    _o.scale.setScalar(s * (0.7 + rnd(k, 8) * 0.6) + 1e-4);
    _o.updateMatrix();
    this.weeds!.setMatrixAt(i * 40 + k, _o.matrix);
  }
  /** Ridges rise and darken up to where each row is hoed. */
  private shape() {
    const g = this.soil!.geometry,
      p = g.attributes.position as THREE.BufferAttribute,
      c = g.attributes.color as THREE.BufferAttribute,
      dry = new THREE.Color(0x8f7050),
      wet = new THREE.Color(0x5b4230),
      q = new THREE.Color(),
      nx = 45,
      nz = 40;
    for (let k = 0; k <= nz; k++)
      for (let i = 0; i <= nx; i++) {
        const x = 0.45 - (1 - i / nx) * (GAP * ROWS + 0.7),
          z = 0.05 + (k / nz) * (LEN + 0.6),
          row = clamp(Math.round((-0.4 - x) / GAP), 0, ROWS - 1),
          d = Math.abs(x - ridge(row)) / (GAP / 2),
          e = clamp(((this.done[row] ?? 0) - (z - 0.3)) / 0.25 + 0.5),
          edge = clamp(Math.min(i, nx - i, k * 1.2, (nz - k) * 1.2) / 3),
          h = clamp(1 - d) ** (1.1 - 0.35 * e) * (0.09 + 0.12 * e) + (rnd(i, k) - 0.5) * (0.035 + 0.02 * e);
        const n = k * (nx + 1) + i;
        p.setXYZ(n, x, this.y(x, z) - 0.05 + edge * (0.075 + Math.max(0, h)), z);
        q.copy(dry)
          .lerp(wet, e * 0.8 + rnd(k, i) * 0.2)
          .toArray(c.array, n * 3);
      }
    p.needsUpdate = c.needsUpdate = true;
    g.computeVertexNormals();
    g.computeBoundingSphere();
  }
  begin() {
    this.resume();
    this.u = -1;
    this.made = 0;
    this.good = 0;
    void this.g.ui.say(
      'The farmer',
      ['Pull the earth up to the potato plants and cut the weeds. Not the other way round!', 'خاک را پای بته کچالو کش کن و علف هرزه را بزن. نی که سرچپه کنی!'],
      undefined,
      3.4,
    );
  }
  tick(dt: number) {
    const i = this.g.input;
    this.walk(dt, 0.4);
    this.dust?.update(dt, false, 0.2);
    this.beat += dt;
    if (this.u < 0) {
      if (i.pressed('KeyE') || (i.down('KeyE') && this.beat > 0.3)) {
        this.good = this.beat < 0.3 ? Math.min(1, this.good + 0.25) : Math.max(0, this.good - 0.15);
        this.u = 0;
        this.struck = false;
      }
    } else {
      this.u += (dt / this.time) * (1 + 0.35 * this.good);
      if (!this.struck && this.u >= 0.5) {
        this.struck = true;
        const z = this.z + 0.75;
        this.g.audio.play('spade', { pos: this.w(ridge(this.row), 0, z) });
        if (this.dust) {
          this.dust.o.position.set(ridge(this.row), this.y(0, z) + 0.15, z);
          this.dust.update(1, true, 0.25);
        }
        this.done[this.row] = ((this.s + 1) / this.steps) * (LEN + 0.4);
        this.shape();
        for (let k = 0; k < 40; k++) if ((k / 40) * LEN < this.done[this.row] - 0.1) this.weed(this.row, k, 0);
        this.weeds!.instanceMatrix.needsUpdate = true;
        this.L.rest(-0.22);
      }
      if (this.u >= 1) {
        this.u = -1;
        this.beat = 0;
        if (++this.s >= this.steps) {
          this.rowDone();
          if (!this.on) return;
        }
      }
    }
    this.L.ui.panel(
      {
        title: ['Hoe the potatoes', 'خیشاوه کچالو'],
        note: [
          `Row ${this.row + 1} of ${ROWS}, ${this.made} afghani earned`,
          `جویه ${digits(this.row + 1)} از ${digits(ROWS)}، ${digits(this.made)} افغانی گرفتی`,
        ],
        main: ['E', ['Hold to hoe', 'بگیر و بیل بزن']],
        keys: [['X', ['Finish work', 'کار را بس کن']]],
        gauge: { t: ['This row', 'همین قطار'], lo: 0.92, hi: 1 },
      },
      (this.s + Math.max(0, this.u)) / this.steps,
    );
  }
  /** Head and butt of the hoe from the feet, for a stroke from 0 to 1. */
  private line(h: THREE.Vector3, b: THREE.Vector3) {
    const u = Math.max(0, this.u),
      up = ease(u / 0.34) * (1 - ease((u - 0.36) / 0.14)),
      drag = ease((u - 0.54) / 0.26) * (1 - ease((u - 0.84) / 0.16));
    const g = this.y(ridge(this.row), this.z + 0.8) - this.y(ridge(this.row) + 0.4, this.z);
    h.set(-0.4 + 0.12 * up, g + 0.2 + 1.5 * up, 0.98 - 0.3 * up - 0.3 * drag);
    b.set(-0.02 - 0.06 * up, 0.92 + 0.12 * up, 0.12 + 0.16 * up - 0.1 * drag);
  }
  pose(r: Rig, h: Hands) {
    this.line(_v, _w);
    const b = _w.clone(),
      a = _v.clone().sub(b).normalize(),
      n = V(0.55, -0.75, 0.1);
    n.addScaledVector(a, -n.dot(a)).normalize();
    const f = n.clone().cross(a),
      up = clamp(_v.y - 0.3, 0, 1.4) / 1.4;
    h.look = -0.45 + 0.25 * up;
    h.bend(0.5 - 0.35 * up);
    h.stance(this.pace > 0.15 ? 0.25 : 1);
    if (this.pace > 0.15) r.speed = Math.max(r.speed, this.pace);
    h.body(0, b.clone().addScaledVector(a, 0.06), { f, n: n.clone().negate(), grip: 0.95, quick: 26 });
    h.body(1, b.addScaledVector(a, 0.42), { f: f.clone().negate(), n, grip: 0.95, quick: 26 });
  }
  posed(r: Rig) {
    const t = this.tool;
    if (!t || !this.root) return;
    this.root.worldToLocal(palmAt(r, 0, _v));
    this.root.worldToLocal(palmAt(r, 1, _w));
    t.position.copy(_v);
    t.quaternion.setFromRotationMatrix(_m.lookAt(_w, _v, V(0, 1, 0)));
  }
  end() {
    this.rest();
    this.at = null;
  }
  hide() {
    this.soil = this.weeds = this.tool = null;
    super.hide();
  }
}

/** Cut the wheat with a sickle and tie it into sheaves. */
export class Reap extends Rows {
  info: Info = {
    id: 'wheat',
    title: 'Cut the wheat',
    dari: 'درو گندم',
    icon: 'wheat',
    note: ['Cut with the sickle, tie the sheaves. 35 afghani for each row.', 'با داس درو کن و دسته‌ها را بسته کن. هر قطار ۳۵ افغانی.'],
    hours: [6, 18.5],
  };
  protected steps = 12;
  protected pay = 35;
  protected unit: Pair = ['One row of wheat', 'یک قطار گندم'];
  protected time = 1.1;
  private crop: THREE.InstancedMesh | null = null;
  private tool: THREE.Object3D | null = null;
  private bunch: THREE.Mesh | null = null;
  private sheaves: THREE.InstancedMesh | null = null;
  private bands: THREE.InstancedMesh | null = null;
  private tie = -1;
  private loose = 0;
  private n = 0;
  private cutAt = false;
  static PER = 52;
  season = {
    when: (y: { crop: number; fresh: number }) => y.crop > 0.95 && y.fresh < 0.2,
    not: ['Wheat is cut in summer', 'گندم را تابستان درو می‌کنند'] as Pair,
  };
  find() {
    return at(this.L, 0, 7.6);
  }
  label(): Pair {
    return ['Cut the wheat, 35 afghani a row', 'گندم را درو کن، هر قطار ۳۵ افغانی'];
  }
  build(root: THREE.Group) {
    const N = Reap.PER,
      m = (this.crop = new THREE.InstancedMesh(wheat(16, 0.13, 0.78), leafMat(), ROWS * N));
    m.castShadow = m.receiveShadow = true;
    for (let i = 0; i < ROWS; i++) for (let k = 0; k < N; k++) this.tuft(i, k, 1);
    root.add(m);
    const bg = wheat(46, 0.055, 0.78);
    this.bunch = mesh(bg, leafMat(), 0, 0, 0, root);
    this.bunch.visible = false;
    const sg = wheat(150, 0.15, 0.8).rotateX(-Math.PI / 2 + 0.06);
    this.sheaves = new THREE.InstancedMesh(sg, leafMat(), ROWS * 3);
    this.sheaves.castShadow = this.sheaves.receiveShadow = true;
    this.bands = new THREE.InstancedMesh(new THREE.TorusGeometry(0.15, 0.014, 6, 18), std(0xb79c56), ROWS * 3);
    this.sheaves.count = this.bands.count = this.n = 0;
    this.sheaves.frustumCulled = this.bands.frustumCulled = false;
    root.add(this.sheaves, this.bands);
    const t = (this.tool = new THREE.Group()),
      M = mats();
    mesh(rod(0.015, 0.14, 10), M.wood, 0, 0, 0, t);
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.17, -1.2, 1.9, false);
    s.absarc(0.012, 0.022, 0.145, 1.8, -1.1, true);
    const b = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: false, curveSegments: 22 }), M.iron, 0, 0.23, 0, t);
    b.rotation.y = -0.1;
    root.add(t);
    this.rest();
  }
  private rest() {
    this.tool?.position.set(0.5, 0.03, 0.2);
    this.tool?.rotation.set(Math.PI / 2, 0, 0.4);
    if (this.bunch) this.bunch.visible = false;
  }
  private tuft(i: number, k: number, s: number) {
    const N = Reap.PER,
      z = 0.62 + ((k + rnd(k, i) * 0.8) / N) * LEN,
      x = ridge(i) + (rnd(i, k + 30) - 0.5) * 0.42;
    _o.position.set(x, this.y(x, z) - 0.02, z);
    _o.rotation.set((rnd(k, 2) - 0.5) * 0.16, rnd(k, i) * 6.28, (rnd(k, 3) - 0.5) * 0.16);
    _o.scale.set(1, s < 1 ? 0.13 : 0.92 + rnd(i, k) * 0.2, 1);
    _o.updateMatrix();
    this.crop!.setMatrixAt(i * N + k, _o.matrix);
  }
  begin() {
    this.resume();
    this.u = this.tie = -1;
    this.made = 0;
    void this.g.ui.say(
      'The farmer',
      ['Hold the wheat low and cut it low. Watch your fingers!', 'گندم را از پایین بگیر و از پایین درو کن. هوش کن، انگشتت را نبری!'],
      undefined,
      3,
    );
  }
  tick(dt: number) {
    const i = this.g.input;
    this.walk(dt, 0);
    this.beat += dt;
    const need = this.loose >= 4;
    if (this.tie >= 0) {
      const o = this.tie;
      this.tie += dt / 1.9;
      if (o < 0.5 && this.tie >= 0.5) this.g.audio.play('sheaf', { vol: 0.9 });
      if (this.tie >= 1) {
        this.tie = -1;
        this.loose = 0;
        this.sheaf();
        if (this.s >= this.steps) {
          this.rowDone();
          if (!this.on) return;
        }
      }
    } else if (this.u >= 0) {
      this.u += dt / this.time;
      if (!this.cutAt && this.u >= 0.5) {
        this.cutAt = true;
        const z0 = (this.s / this.steps) * LEN,
          z1 = ((this.s + 1) / this.steps) * LEN;
        for (let k = 0; k < Reap.PER; k++) {
          const z = (k / Reap.PER) * LEN;
          if (z >= z0 - 0.01 && z < z1) this.tuft(this.row, k, 0);
        }
        this.crop!.instanceMatrix.needsUpdate = true;
        this.g.audio.play('sickle', { pos: this.g.player.position });
        this.L.rest(-0.2);
      }
      if (this.u >= 1) {
        this.u = -1;
        this.beat = 0;
        this.s++;
        this.loose++;
      }
    } else if (need) {
      if (i.pressed('KeyQ')) this.tie = 0;
    } else if (i.pressed('KeyE') || (i.down('KeyE') && this.beat > 0.12)) {
      this.u = 0;
      this.cutAt = false;
    }
    this.L.ui.panel(
      {
        title: ['Cut the wheat', 'درو گندم'],
        note: [
          `Row ${this.row + 1} of ${ROWS}, ${this.made} afghani earned`,
          `جویه ${digits(this.row + 1)} از ${digits(ROWS)}، ${digits(this.made)} افغانی گرفتی`,
        ],
        main: need && this.tie < 0 ? ['Q', ['Tie the sheaf', 'دسته را بسته کن']] : ['E', ['Hold to cut', 'بگیر و درو کن']],
        keys: [['X', ['Finish work', 'کار را بس کن']]],
        gauge: { t: ['This row', 'همین قطار'], lo: 0.92, hi: 1 },
      },
      (this.s + Math.max(0, this.u)) / this.steps,
    );
  }
  private sheaf() {
    if (!this.sheaves || !this.bands) return;
    const x = ridge(this.row) + 0.05,
      z = this.z - 0.25,
      y = this.y(x, z);
    _o.position.set(x, y + 0.12, z);
    _o.rotation.set(0, 1.45 + rnd(this.n) * 0.3, 0);
    _o.scale.setScalar(1);
    _o.updateMatrix();
    this.sheaves.setMatrixAt(this.n, _o.matrix);
    _o.position.set(x - 0.38, y + 0.14, z);
    _o.updateMatrix();
    this.bands.setMatrixAt(this.n, _o.matrix);
    this.sheaves.count = this.bands.count = ++this.n;
    this.sheaves.instanceMatrix.needsUpdate = this.bands.instanceMatrix.needsUpdate = true;
  }
  pose(r: Rig, h: Hands) {
    h.look = -0.35;
    h.crouch(this.pace > 0.15 ? 0.6 : 0.95);
    if (this.pace > 0.15) r.speed = Math.max(r.speed, this.pace);
    h.bend(0.4);
    const u = Math.max(0, this.u);
    if (this.tie >= 0) {
      const a = this.tie * 12.6;
      h.body(1, V(-0.1 + 0.09 * Math.cos(a), 0.3 + 0.07 * Math.sin(a), 0.5), { f: V(0.6, -0.3, 0.5), n: V(0.2, -1, 0), grip: 0.7 });
      h.body(0, V(0.12 - 0.05 * Math.cos(a), 0.26, 0.5), { f: V(-0.5, -0.2, 0.7), n: V(-0.3, -1, 0), grip: 0.6 });
      return;
    }
    const hold = ease(u / 0.28),
      sweep = ease((u - 0.3) / 0.25),
      lay = ease((u - 0.6) / 0.35);
    const l = V(0.24, 0.5, 0.4)
      .lerp(V(0.05, 0.46, 0.62), hold)
      .lerp(V(0.36, 0.3, 0.3), lay);
    h.body(0, l, { f: V(-0.75, 0, 0.6), n: V(-0.4, 0, -0.8), grip: 0.35 + 0.5 * hold * (1 - lay), quick: 22 });
    const k = V(-0.36, 0.36, 0.42)
      .lerp(V(-0.42, 0.24, 0.66), hold)
      .lerp(V(-0.02, 0.22, 0.5), sweep)
      .lerp(V(-0.36, 0.36, 0.42), lay);
    h.body(1, k, { f: V(0.75, -0.1, 0.6), n: V(0.3, -0.6, -0.5), grip: 0.95, quick: 24 });
  }
  posed(r: Rig) {
    const t = this.tool,
      b = this.bunch;
    if (!t || !b || !this.root) return;
    const u = Math.max(0, this.u),
      sweep = ease((u - 0.3) / 0.25) * (1 - ease((u - 0.6) / 0.35));
    this.root.worldToLocal(palmAt(r, 1, _v));
    t.position.copy(_v);
    t.rotation.set(1.35, 0.9 - 1.5 * sweep, 0, 'YXZ');
    b.visible = this.tie >= 0 || (this.u > 0.5 && this.u < 0.97) || this.loose > 0;
    this.root.worldToLocal(palmAt(r, 0, _w));
    const lay = this.tie >= 0 || this.u < 0 ? 1 : ease((u - 0.6) / 0.35);
    b.scale.set(1 + this.loose * 0.25, 1, 1 + this.loose * 0.25);
    _q.setFromEuler(new THREE.Euler(0.15 * (1 - lay), 0, -1.15 * lay));
    b.quaternion.copy(_q);
    b.position.copy(_w).add(V(0, -0.36, 0).applyQuaternion(_q));
  }
  end() {
    this.rest();
    this.at = null;
  }
  hide() {
    this.loose = 0;
    this.crop = this.sheaves = this.bands = null;
    this.tool = this.bunch = null;
    super.hide();
  }
}

/** Lift the board, let the water reach the last furrow, drop it in time. */
export class Gate extends Act {
  sight = 130;
  info: Info = {
    id: 'water',
    title: 'Water the field',
    dari: 'آب دادن زمین',
    icon: 'water',
    note: ['Open the ditch, fill the furrows and close it in time. 20 afghani.', 'جوی را باز کن، جویه‌ها را پر کن و سر وقت بسته‌اش کن. ۲۰ افغانی.'],
    hours: [5, 19],
  };
  r = 2;
  room: [number, number] = [2, 0.4];
  private water: THREE.Mesh | null = null;
  private pool: THREE.Mesh | null = null;
  private board: THREE.Object3D | null = null;
  private wave: THREE.Texture | null = null;
  private fill = 0;
  private open = 0;
  private want = 0;
  private phase: 'wait' | 'lift' | 'run' | 'drop' | 'end' = 'wait';
  private t = 0;
  private total = 1;
  private soak = false;
  protected spent: Pair = ['The water is still soaking in, come back in a minute', 'آب هنوز در زمین می‌رود، یک دقیقه بعد بیا'];
  season = { when: (y: { crop: number }) => y.crop > 0.3, not: ['The fields need no water now', 'زمین‌ها حالا آب کار ندارد'] as Pair };
  /** The ditch runs along the row ends; stage x of this place is along the ditch. */
  find() {
    const s = at(this.L, LEN + 0.55, -2.15);
    return { ...s, yaw: 0 };
  }
  label(): Pair {
    return ['Open the water, 20 afghani', 'آب را باز کن، ۲۰ افغانی'];
  }
  /** Full furrows have to dry first. */
  can() {
    return super.can() && !this.soak;
  }
  private y(x: number, z: number) {
    this.w(x, 0, z, _w);
    return this.g.world.heightAt(_w.x, _w.z) - this.spot.y;
  }
  build(root: THREE.Group) {
    const D = 0.62,
      M = mats(),
      mud = std(0x7a5d43, 1),
      c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d')!;
    x.fillStyle = '#808080';
    x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 90; i++) {
      x.strokeStyle = `rgba(${rnd(i) > 0.5 ? '255,255,255' : '0,0,0'},.16)`;
      x.lineWidth = 2 + rnd(i, 1) * 5;
      x.beginPath();
      const a = rnd(i, 2) * 128,
        b = rnd(i, 3) * 128;
      x.moveTo(a, b);
      x.quadraticCurveTo(a + 9, b + 14, a + 2, b + 30);
      x.stroke();
    }
    this.wave = new THREE.CanvasTexture(c);
    this.wave.userData.own = true;
    this.wave.wrapS = this.wave.wrapT = THREE.RepeatWrapping;
    const wet = std(0x5d5340, 0.07, { metalness: 0.15, transparent: true, opacity: 0.86, side: THREE.DoubleSide, bumpMap: this.wave, bumpScale: 1.2 });
    // Banks of trodden mud on both sides, with gaps where the furrows start.
    const p: number[] = [],
      ix: number[] = [],
      bank = (pts: [number, number][], h: number, w: number) => {
        const S = 6;
        pts.forEach(([a, b], i) => {
          const q = pts[Math.min(i + 1, pts.length - 1)],
            o = pts[Math.max(0, i - 1)],
            l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1,
            nx = -(q[1] - o[1]) / l,
            nz = (q[0] - o[0]) / l;
          for (let k = 0; k <= S; k++) {
            const u = (k / S) * 2 - 1,
              ww = w * (0.9 + 0.25 * rnd(i, k)),
              X = a + nx * u * ww,
              Z = b + nz * u * ww;
            p.push(X, this.y(X, Z) - 0.03 + h * (1 - u * u) * (0.82 + 0.4 * rnd(i * 3, k)) * (i && i < pts.length - 1 ? 1 : 0.3), Z);
          }
          if (i)
            for (let k = 0; k < S; k++) {
              const e = p.length / 3 - (S + 1) * 2 + k;
              ix.push(e, e + 1, e + S + 1, e + 1, e + S + 2, e + S + 1);
            }
        });
      };
    const line = (x0: number, z0: number, x1: number, z1: number) => {
      const n = Math.max(3, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.16));
      return Array.from({ length: n + 1 }, (_, i): [number, number] => [x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n]);
    };
    const end = 2.15 + GAP * ROWS + 0.5;
    bank(line(0.45, -4.5, 0.45, end), 0.24, 0.2);
    bank(line(-0.45, -4.5, -0.45, 1.55), 0.24, 0.2);
    for (let i = 0; i < ROWS; i++) bank(line(-0.45, 2.15 + 0.4 + GAP * i - 0.24, -0.45, 2.15 + 0.4 + GAP * i + 0.24), 0.2, 0.17);
    bank(line(0.5, end, -0.6, end), 0.24, 0.2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    mud.side = THREE.DoubleSide;
    mesh(g, mud, 0, 0, 0, root);
    // Water: one strip in flow order, drawn as far as it has run.
    const strips = (list: [number, number][][], w: number) => {
      const P: number[] = [],
        U: number[] = [],
        I: number[] = [];
      let run = 0;
      const segs: { d: number; q: number[] }[] = [];
      for (const pts of list) {
        run = pts[0][1] > 1.8 && pts !== list[0] ? pts[0][1] - D : 0;
        pts.forEach(([a, b], i) => {
          const o = pts[Math.max(0, i - 1)],
            q = pts[Math.min(i + 1, pts.length - 1)],
            l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1,
            nx = -(q[1] - o[1]) / l,
            nz = (q[0] - o[0]) / l,
            n = P.length / 3;
          run += i ? Math.hypot(a - o[0], b - o[1]) : 0;
          const y = this.y(a, b) + 0.085;
          P.push(a + nx * w, y, b + nz * w, a - nx * w, y, b - nz * w);
          U.push(0, run, 0.6, run);
          if (i) segs.push({ d: run, q: [n - 2, n, n - 1, n - 1, n, n + 1] });
        });
      }
      segs.sort((a, b) => a.d - b.d);
      for (const s of segs) I.push(...s.q);
      const G = new THREE.BufferGeometry();
      G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      G.setIndex(I);
      G.computeVertexNormals();
      return G;
    };
    this.pool = mesh(strips([line(0, -4.5, 0, D)], 0.3), wet, 0, 0.02, 0, root);
    const furrow = Array.from({ length: ROWS }, (_, i) => line(0, 2.15 + GAP * i, -LEN - 0.2, 2.15 + GAP * i));
    this.water = mesh(strips([line(0, D, 0, end - 0.15), ...furrow], 0.2), wet, 0, 0, 0, root);
    this.water.castShadow = this.pool.castShadow = false;
    this.total = this.water.geometry.index!.count;
    this.water.geometry.setDrawRange(0, 0);
    const b = (this.board = new THREE.Group());
    mesh(box(0.62, 0.46, 0.035), M.wood, 0, 0.2, 0, b);
    mesh(rod(0.017, 0.5, 10).rotateZ(Math.PI / 2), M.wood, 0, 0.62, 0, b);
    for (const s of [-1, 1]) mesh(box(0.035, 0.26, 0.03), M.wood, s * 0.16, 0.5, 0, b);
    b.position.set(0, this.y(0, D), D);
    root.add(b);
    for (const s of [-1, 1]) mesh(box(0.07, 0.8, 0.12), M.wood, s * 0.36, this.y(0, D) + 0.28, D, root);
  }
  begin() {
    this.phase = 'wait';
    this.t = 0;
    this.open = this.want = 0;
    this.L.view(this.w(1.9, 2.1, -1.5), this.w(-1, 0.2, 2.2), 52);
    void this.g.ui.say(
      'The farmer',
      ["Now it's our turn for the water. Close the gate as soon as the last furrow is full.", 'حالا نوبت آب ماست. جویک آخر که پر شد، زود آب را بسته کن.'],
      undefined,
      3.2,
    );
  }
  idle(dt: number, d: number) {
    if (d < 40) this.flow(dt);
    else this.hush();
  }
  private flow(dt: number) {
    this.open += (this.want - this.open) * (1 - Math.exp(-7 * dt));
    if (this.wave) this.wave.offset.y -= dt * (0.12 + 0.75 * this.open);
    /* what counts is the moment of the key press, not the end of the movement */ if (this.open > 0.3) {
      if (this.phase !== 'drop') this.fill = Math.min(1.25, this.fill + dt / 15);
    } else if (!this.on && this.fill > 0) {
      this.fill = Math.max(0, this.fill - dt / 60);
      if (!this.fill) this.soak = false;
    }
    const n = Math.floor((Math.min(1, this.fill) * this.total) / 6) * 6;
    this.water?.geometry.setDrawRange(0, n);
    if (this.board) this.board.position.y = this.y(0, 0.62) + 0.36 * this.open;
    this.hum('ditch', 0.8 * this.open, this.w(0, 0, 0.8));
  }
  tick(dt: number) {
    const e = this.g.input.pressed('KeyE');
    this.flow(dt);
    this.t += dt;
    if (this.phase === 'wait' && e) {
      this.phase = 'lift';
      this.t = 0;
    } else if (this.phase === 'lift') {
      if (this.t > 0.55 && !this.want) {
        this.want = 1;
        this.g.audio.play('sluice');
      }
      if (this.t > 1.3) this.phase = 'run';
    } else if (this.phase === 'run') {
      if (e || this.fill >= 1.25) {
        this.phase = 'drop';
        this.t = 0;
      }
    } else if (this.phase === 'drop') {
      if (this.t > 0.5 && this.want) {
        this.want = 0;
        this.g.audio.play('spade', { vol: 0.6, rate: 0.85 });
        this.judge();
      }
      if (this.t > 1.6) {
        this.L.stop();
        return;
      }
    }
    const run = this.phase === 'run';
    this.L.ui.panel(
      {
        title: ['Water the field', 'آب دادن زمین'],
        note:
          this.fill < 0.92
            ? ['Water in the furrows', 'آب در جویه‌ها']
            : this.fill < 1.08
              ? ['The last furrow is full', 'جویه آخر پر شد']
              : ['Too much, close it!', 'زیاد شد، بسته‌اش کن!'],
        main:
          this.phase === 'wait'
            ? ['E', ['Lift the board', 'تخته را بالا کن']]
            : run
              ? ['E', ['Close it when the furrows are full', 'وقتی جویه‌ها پر شد، بسته‌اش کن']]
              : undefined,
        keys: [['X', ['Leave', 'برو']]],
        gauge: { t: ['Water', 'آب'], lo: 0.736, hi: 0.864 },
      },
      this.fill / 1.25,
    );
  }
  private judge() {
    const f = this.fill,
      ok = f >= 0.92 && f <= 1.08;
    this.soak = f >= 0.92;
    if (ok) {
      this.L.pay(20, ['The water reached every furrow', 'آب به هر جویه رسید']);
      this.L.done('water');
      this.L.friend('The farmer', 1);
    } else if (f > 1.08) {
      this.L.pay(8);
      void this.g.ui.say('The farmer', ['Too much water! I grow potatoes, not fish!', 'آب زیاد شد! مه کچالو می‌کارم، نی ماهی!'], undefined, 2.6);
    } else void this.g.ui.say('The farmer', ['The last row is still dry. Try once more.', 'قطار آخر هنوز خشک است. یک بار دیگر کوشش کن.'], undefined, 2.6);
  }
  pose(_r: Rig, h: Hands) {
    h.look = -0.4;
    const t = this.t,
      p = this.phase;
    const on = p === 'lift' ? ease(t / 0.45) * (1 - ease((t - 1) / 0.3)) : p === 'drop' ? ease(t / 0.35) * (1 - ease((t - 0.9) / 0.4)) : 0;
    if (on < 0.02) return;
    h.bend(0.5 * on);
    const y = this.y(0, 0.62) + 0.62 + 0.36 * this.open;
    for (const k of [0, 1]) h.world(k, this.w((k ? -1 : 1) * 0.15, y, 0.62), { f: V(0, -0.2, 1), n: V(0, -1, 0), grip: 0.9, w: 1, quick: 24 });
  }
  end() {
    this.want = 0;
  }
  hide() {
    this.water = this.pool = null;
    this.board = null;
    this.soak = false;
    this.fill = this.open = this.want = 0;
    super.hide();
  }
}
