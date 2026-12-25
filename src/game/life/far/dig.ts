import { digits, type Pair } from '../../../core/read';
import * as THREE from 'three';
import type { Rig } from '../../../actors/rig';
import type { Spot } from '../../kit';
import type { Info } from '../act';
import { GAP, LEN, ROWS, Rows, leafMat, potato, ridge, rnd } from '../farm';
import { Hands, V, along, clamp, palmAt } from '../hands';
import { Puffs, mesh, share, std } from '../things';
/** Plants in a row, potatoes under each, and where the shovel goes in without cutting any: 0 far away, 1 right on the plant. */
const PLANTS = 8,
  UNDER = 5,
  LO = 0.56,
  HI = 0.78;
/** Butt and tip of the shovel from the feet, for one stroke. */
const BUTT = [V(-0.06, 1.02, 0.14), V(-0.08, 1.26, 0.25), V(-0.1, 0.92, 0.42), V(-0.1, 0.92, 0.42), V(0, 0.72, 0.04), V(0, 0.76, 0.06), V(-0.06, 1.02, 0.14)],
  TIP = [
    V(-0.34, 0.12, 0.72),
    V(-0.36, 0.35, 0.78),
    V(-0.38, -0.16, 0.78),
    V(-0.38, -0.16, 0.78),
    V(-0.36, 0.14, 0.86),
    V(-0.38, 0.12, 0.84),
    V(-0.34, 0.12, 0.72),
  ];
/** Dig out the potatoes of a plot in the Kakrak valley: beside the plant, not into it, then gather the row. */
export class Dig extends Rows {
  info: Info = {
    id: 'dig',
    title: 'Dig out the potatoes',
    dari: 'کچالو کشیدن',
    icon: 'hoe',
    note: [
      'Put the shovel in beside the plant, not into the potatoes, then gather the row. A cut potato does not keep through the winter.',
      'بیل را پهلوی بته بزن، نی در کچالو، باز جویه را جمع کن. کچالوی بریده تا آخر زمستان نمی‌ماند.',
    ],
    hours: [6, 18.5],
  };
  season = {
    when: (y: { turn: number; snow: number }) => y.turn > 0.25 && y.snow < 0.1,
    not: ['Potatoes are dug out in autumn', 'کچالو را در خزان می‌کشند'] as Pair,
  };
  protected steps = PLANTS;
  protected pay = 0;
  protected unit: Pair = ['One row of potatoes', 'یک جویه کچالو'];
  protected time = 1.7;
  private soil: THREE.Mesh | null = null;
  private tops: THREE.InstancedMesh | null = null;
  private roots: THREE.InstancedMesh | null = null;
  private tool: THREE.Object3D | null = null;
  private pail: THREE.Object3D | null = null;
  private sacks: THREE.Object3D[] = [];
  private dust: Puffs | null = null;
  /** strokes of every row: 0 not yet, 1 good, 2 cut, 3 too far */ marks: number[][] = [];
  needle = 0;
  private phase = 0;
  private struck = false;
  gather = false;
  private taken = 0;
  private reach = 0;
  whole = 0;
  cut = 0;
  private shallow = 0;
  private hit = 0;
  /** A ploughed or potato plot, level enough for the rows. */
  find(): Spot {
    const w = this.g.world,
      X = 3011,
      Z = 699,
      here = { x: X, z: Z, y: w.heightAt(X, Z), yaw: 0 };
    if (this.place) return this.place;
    if (!w.known(X, Z)) return here;
    /* ploughed first, then potatoes, then clover: the place is the same every time */ for (const crop of [4, 1, 3])
      for (let q = 0; q < 260; q += 6)
        for (let i = 0, n = Math.max(1, Math.round(q / 2)); i < n; i++) {
          const a = (i / n) * 6.283,
            x = X + Math.sin(a) * q,
            z = Z + Math.cos(a) * q;
          if (!w.known(x, z) || w.fieldAt(x, z) < 0.5 || w.cropAt(x, z) !== crop) continue;
          for (let k = 0; k < 4; k++)
            if (this.fits(x, z, k * 1.5708, crop)) {
              const s = Math.sin(k * 1.5708),
                c = Math.cos(k * 1.5708);
              w.clear.push([x - 1.7 * c + 3.7 * s, z + 1.7 * s + 3.7 * c, 4.6]);
              /* nothing else grows on it */ return (this.place = { x, z, y: w.heightAt(x, z), yaw: k * 1.5708 });
            }
        }
    return here;
  }
  private place: Spot | null = null;
  private fits(x: number, z: number, yaw: number, crop: number) {
    const w = this.g.world,
      s = Math.sin(yaw),
      c = Math.cos(yaw),
      y = w.heightAt(x, z);
    for (let a = -ROWS * GAP - 1; a <= 2; a += 1)
      for (let b = -2; b <= LEN + 1.5; b += 1) {
        const X = x + a * c + b * s,
          Z = z - a * s + b * c;
        if (w.fieldAt(X, Z) < 0.5 || w.cropAt(X, Z) !== crop || w.wetAt(X, Z) > 0.1 || w.roadAt(X, Z) > 0.1 || Math.abs(w.heightAt(X, Z) - y) > 0.4)
          return false;
      }
    return true;
  }
  label(): Pair {
    return ['Dig out the potatoes', 'کچالو بکش'];
  }
  protected spent: Pair = ['The plot is empty, the potatoes are in the store', 'زمین خالی است، کچالو در گدام است'];
  async build(root: THREE.Group) {
    this.marks = Array.from({ length: ROWS }, () => Array(PLANTS).fill(this.closed ? 1 : 0));
    if (this.closed) this.full.fill(true);
    this.whole = this.cut = 0;
    const nx = 45,
      nz = 40,
      g = new THREE.PlaneGeometry(1, 1, nx, nz);
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array((nx + 1) * (nz + 1) * 3), 3));
    this.soil = mesh(g, std(0xffffff, 1, { vertexColors: true }), 0, 0, 0, root);
    this.soil.castShadow = false;
    this.shape();
    // The leaves have died back: yellow and low, which is when the potatoes are ready.
    const t = (this.tops = new THREE.InstancedMesh(potato(), leafMat(), ROWS * PLANTS)),
      c = new THREE.Color();
    for (let i = 0; i < ROWS; i++)
      for (let k = 0; k < PLANTS; k++) {
        this.top(i, k);
        t.setColorAt(i * PLANTS + k, c.setRGB(3 + rnd(i, k), 1.5 + rnd(k, i) * 0.4, 1.4));
      }
    t.castShadow = t.receiveShadow = true;
    const p = new THREE.IcosahedronGeometry(0.036, 2),
      q = p.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const x = q.getX(i),
        y = q.getY(i),
        z = q.getZ(i),
        n = 1 + 0.09 * Math.sin(x * 90 + 1) * Math.cos(z * 70) + 0.05 * Math.sin(y * 120);
      q.setXYZ(i, x * 1.35 * n, y * 0.9 * n, z * n);
    }
    p.computeVertexNormals();
    const r = (this.roots = new THREE.InstancedMesh(p, std(0xffffff, 0.92), ROWS * PLANTS * UNDER));
    r.castShadow = r.receiveShadow = true;
    r.frustumCulled = t.frustumCulled = false;
    for (let i = 0; i < ROWS; i++) for (let k = 0; k < PLANTS; k++) this.lay(i, k);
    root.add(t, r);
    const f = this.person('elder_man', 'The potato farmer', -4.3, 1.2, 1.4);
    f.brain = () => {
      f.ts = 0;
    };
    const h = this.person('woman_c', "The farmer's wife", -4.4, 4.4, 1.8);
    h.brain = () => {
      h.ts = 0;
    };
    this.dust = new Puffs(4, 0x7d6048, 0.3, 0.2, 0.8, 0.3);
    root.add(this.dust.o);
    const o = share(await this.g.assets.instance('props/shovel.glb'));
    if (!o || !this.root) return;
    this.tool = new THREE.Group();
    o.rotation.x = -Math.PI / 2;
    o.position.z = 1.1;
    this.tool.add(o);
    root.add(this.tool);
    this.pail = await this.prop('bucket', 0.75, 0, 0.3);
    for (let i = 0; i < 2; i++) {
      const s = await this.prop('sack_potatoes_open', 1.25 + i * 0.6, this.y(1.25 + i * 0.6, 0.2 + i * 0.25), 0.2 + i * 0.25, i * 1.3);
      if (s) this.sacks.push(s);
    }
    this.rest();
  }
  private rest() {
    this.tool?.position.set(0.72, 0.06, 0.6);
    this.tool?.rotation.set(0, 0.25, 0);
    this.pail?.position.set(0.75, this.y(0.75, 0.2), 0.2);
    this.pail?.rotation.set(0, 0, 0);
  }
  private zOf(k: number) {
    return 0.78 + (k / PLANTS) * LEN;
  }
  private top(i: number, k: number) {
    const m = this.marks[i][k],
      x = ridge(i) + (rnd(i, k) - 0.5) * 0.06 + (m ? 0.4 : 0),
      z = this.zOf(k);
    _o.position.set(x, this.y(x, z) + (m ? 0.07 : 0.12), z);
    /* pulled out it lies flat beside its potatoes */ _o.rotation.set(m ? 0.15 : 0, rnd(k, i + 5) * 6.28, 0);
    _o.scale.set(1.1, m ? 0.2 : 0.72, 1.1);
    _o.updateMatrix();
    this.tops!.setMatrixAt(i * PLANTS + k, _o.matrix);
    this.tops!.instanceMatrix.needsUpdate = true;
  }
  /** Potatoes of one plant: under the ground, on it, or already in the pail. */
  private lay(i: number, k: number) {
    const m = this.marks[i][k],
      gone = this.full[i] || (this.gather && i === this.row && k >= PLANTS - this.taken);
    for (let j = 0; j < UNDER; j++) {
      const a = rnd(k, j + i * 9) * 6.28,
        d = 0.07 + rnd(j, k + i) * 0.17,
        x = ridge(i) + Math.cos(a) * d,
        z = this.zOf(k) + Math.sin(a) * d,
        s = !m || gone || (m === 3 && j > 1) ? 0 : 1.05 + rnd(j + k, i) * 0.6,
        half = m === 2 && j < 2;
      _o.position.set(x, this.y(x, z) + 0.1 + rnd(j, i) * 0.02, z);
      _o.rotation.set(rnd(j) * 3, a, rnd(k) * 3);
      _o.scale.set(s * (half ? 0.55 : 1) + 1e-4, s + 1e-4, s + 1e-4);
      _o.updateMatrix();
      const n = (i * PLANTS + k) * UNDER + j;
      this.roots!.setMatrixAt(n, _o.matrix);
      this.roots!.setColorAt(n, half ? _c.setRGB(0.8, 0.62, 0.28) : _c.setRGB(0.42 + rnd(j, n) * 0.1, 0.27 + rnd(n) * 0.05, 0.12));
    }
    this.roots!.instanceMatrix.needsUpdate = true;
    if (this.roots!.instanceColor) this.roots!.instanceColor.needsUpdate = true;
  }
  /** Ridges stand until the shovel has been there; after that the earth is loose, flat and dark. */
  private shape() {
    const g = this.soil!.geometry,
      p = g.attributes.position as THREE.BufferAttribute,
      c = g.attributes.color as THREE.BufferAttribute,
      dry = new THREE.Color(0x8f7050),
      wet = new THREE.Color(0x553b2a),
      q = new THREE.Color(),
      nx = 45,
      nz = 40;
    for (let k = 0; k <= nz; k++)
      for (let i = 0; i <= nx; i++) {
        const x = 0.45 - (1 - i / nx) * (GAP * ROWS + 0.7),
          z = 0.05 + (k / nz) * (LEN + 0.9),
          row = clamp(Math.round((-0.4 - x) / GAP), 0, ROWS - 1),
          d = Math.abs(x - ridge(row)) / (GAP / 2),
          at = clamp(Math.round(((z - 0.78) / LEN) * PLANTS), 0, PLANTS - 1),
          e = this.full[row] || this.marks[row][at] ? 1 : 0,
          edge = clamp(Math.min(i, nx - i, k * 1.2, (nz - k) * 1.2) / 3),
          h = clamp(1 - d) ** 0.8 * (0.17 - 0.11 * e) + (rnd(i, k) - 0.5) * (0.03 + 0.07 * e),
          n = k * (nx + 1) + i;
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
    /* a dug row that was not gathered yet */ this.gather = this.s >= PLANTS;
    this.taken = 0;
    this.u = -1;
    this.made = 0;
    void this.g.ui.say(
      'The potato farmer',
      ['Put the shovel in beside the plant, not into it, or you cut the potatoes.', 'بیل را پهلوی بته بزن، نه در خودش، که کچالو توته می‌شود.'],
      undefined,
      3.8,
    );
  }
  protected resume() {
    this.z = (this.s / PLANTS) * LEN;
    this.side();
  }
  tick(dt: number) {
    const i = this.g.input,
      title: Pair = ['Dig out the potatoes', 'کشیدن کچالو'];
    this.dust?.update(dt, false, 0.2);
    if (this.gather) {
      this.collect(dt);
      return;
    }
    this.walk(dt, 0.42);
    this.phase += dt * (2.1 + this.row * 0.35);
    this.needle = 0.5 + 0.5 * Math.sin(this.phase);
    if (this.u < 0) {
      if (i.pressed('KeyE') && this.pace < 0.4) {
        this.u = 0;
        this.struck = false;
        this.hit = this.needle;
      }
    } else {
      this.u += dt / this.time;
      if (!this.struck && this.u >= 0.34) {
        this.struck = true;
        this.g.audio.play('spade', { pos: this.w(ridge(this.row), 0, this.z + 0.78) });
      }
      if (this.u >= 0.62 && !this.marks[this.row][this.s]) this.turn();
      if (this.u >= 1) {
        this.u = -1;
        if (++this.s >= PLANTS) {
          this.gather = true;
          this.taken = 0;
          this.reach = 0;
        }
      }
    }
    this.L.ui.panel(
      {
        title,
        note: [
          `Row ${this.row + 1} of ${ROWS}: ${this.whole} whole, ${this.cut} cut`,
          `جویه ${digits(this.row + 1)} از ${digits(ROWS)}: ${digits(this.whole)} سالم، ${digits(this.cut)} بریده`,
        ],
        main: ['E', ['Put the shovel in beside the plant', 'بیل را پهلوی بته بزن']],
        keys: [['X', ['Finish work', 'کار را بس کن']]],
        gauge: { t: ['How close to the plant: right is on it', 'چقدر نزدیک بته: راست یعنی سر بته'], lo: LO, hi: HI },
      },
      this.u >= 0 ? this.hit : this.needle,
    );
  }
  /** The earth turns over and shows what is under it. */
  private turn() {
    const m = this.hit > HI ? 2 : this.hit < LO ? 3 : 1,
      z = this.zOf(this.s),
      x = ridge(this.row);
    this.marks[this.row][this.s] = m;
    if (m === 1) this.whole += UNDER;
    else if (m === 2) {
      this.whole += UNDER - 2;
      this.cut += 2;
    } else {
      this.whole += 2;
      if (++this.shallow === 1)
        this.g.ui.toast(
          [this.info.title, this.info.dari],
          ['Too far from the plant. Three potatoes stay in the ground.', 'از بته بسیار دور است. سه کچالو در زمین ماند.'],
        );
    }
    this.shape();
    this.top(this.row, this.s);
    this.lay(this.row, this.s);
    this.g.audio.play('potatoes', { pos: this.w(x, 0, z), vol: 0.5 });
    if (this.dust) {
      this.dust.o.position.set(x, this.y(x, z) + 0.12, z);
      this.dust.update(1, true, 0.25);
    }
    this.L.rest(-0.3);
    if (m === 2 && this.cut === 2)
      void this.g.ui.say(
        'The potato farmer',
        ['You have cut two already. We will eat those tonight.', 'دو تایش را توته کردی. همو را امشب می‌خوریم.'],
        undefined,
        2.6,
      );
  }
  /** Back along the row, bent down, everything into the pail. */
  private collect(dt: number) {
    const go = this.g.input.down('KeyE'),
      v = go ? 0.62 : 0;
    this.z = Math.max(0, this.z - v * dt);
    this.pace = v;
    if (go) this.reach += dt * 2.4;
    this.at = { x: ridge(this.row) - 0.36, z: this.z, yaw: Math.PI };
    const n = clamp(PLANTS - Math.ceil((this.z - 0.55) / (LEN / PLANTS)), 0, PLANTS);
    if (n !== this.taken) {
      this.taken = n;
      for (let k = 0; k < PLANTS; k++) this.lay(this.row, k);
      this.g.audio.play('potatoes', { pos: this.g.player.position, vol: 0.3 });
    }
    if (this.z <= 0.02) {
      const M = this.marks[this.row],
        w = M.reduce((a, m) => a + (m === 1 ? UNDER : m === 2 ? UNDER - 2 : 2), 0),
        c = M.filter((m) => m === 2).length * 2;
      this.pay = Math.max(5, Math.round(w * 1.2 + c * 0.3));
      this.gather = false;
      this.g.audio.play('load_down', { pos: this.g.player.position, vol: 0.7 });
      this.rowDone();
      return;
    }
    this.L.ui.panel(
      {
        title: ['Dig out the potatoes', 'کشیدن کچالو'],
        note: [`Row ${this.row + 1} of ${ROWS}: gather them`, `جویه ${digits(this.row + 1)} از ${digits(ROWS)}: جمعشان کن`],
        main: ['E', ['Hold to gather', 'بگیر تا جمع شود']],
        keys: [['X', ['Finish work', 'کار را بس کن']]],
        gauge: { t: ['In the pail', 'در سطل'], lo: 0.96, hi: 1 },
      },
      1 - this.z / LEN,
    );
  }
  private line(h: THREE.Vector3, b: THREE.Vector3) {
    const u = Math.max(0, this.u),
      d = this.y(ridge(this.row), this.z + 0.78) - this.y(ridge(this.row) + 0.42, this.z) + 0.04;
    along(TIP, u, h).y += d;
    along(BUTT, u, b);
  }
  pose(r: Rig, h: Hands) {
    if (this.gather) {
      h.crouch(this.pace > 0.1 ? 0.45 : 0.6);
      h.bend(0.62);
      h.look = -0.5;
      if (this.pace > 0.1) r.speed = Math.max(r.speed, this.pace);
      const k = 0.5 - 0.5 * Math.cos(this.reach * Math.PI);
      h.body(1, V(-0.3, 0.42, 0.24), { f: V(0, -0.9, 0.3), n: V(1, 0, 0), grip: 0.95 });
      h.body(0, V(0.32, 0.14, 0.5).lerp(V(-0.12, 0.44, 0.36), k), { f: V(0, -0.8, 0.6), n: V(0, -0.5, -0.8), grip: 0.3 + 0.4 * k, quick: 22 });
      return;
    }
    this.line(_v, _w);
    const b = _w.clone(),
      a = _v.clone().sub(b).normalize(),
      n = V(0.55, -0.75, 0.1);
    n.addScaledVector(a, -n.dot(a)).normalize();
    const f = n.clone().cross(a);
    h.look = -0.5;
    h.bend(this.u > 0.3 && this.u < 0.9 ? 0.5 : 0.3);
    h.stance(this.pace > 0.15 ? 0.25 : 1);
    if (this.pace > 0.15) r.speed = Math.max(r.speed, this.pace);
    h.body(0, b.clone().addScaledVector(a, 0.07), { f, n: n.clone().negate(), grip: 0.95, quick: 24 });
    h.body(1, b.addScaledVector(a, 0.5), { f: f.clone().negate(), n, grip: 0.95, quick: 24 });
  }
  posed(r: Rig) {
    const t = this.tool,
      p = this.pail;
    if (!t || !this.root) return;
    if (this.gather) {
      t.position.set(0.72, 0.06, 0.6);
      t.rotation.set(0, 0.25, 0);
      if (p) {
        this.root.worldToLocal(palmAt(r, 1, _v));
        p.position.set(_v.x, this.y(_v.x, _v.z) + 0.03, _v.z);
      }
      return;
    }
    this.root.worldToLocal(palmAt(r, 0, _v));
    this.root.worldToLocal(palmAt(r, 1, _w));
    t.position.copy(_v);
    t.quaternion.setFromRotationMatrix(_m.lookAt(_w, _v, V(0, 1, 0)));
  }
  protected rowDone() {
    this.full[this.row] = true;
    for (let k = 0; k < PLANTS; k++) this.lay(this.row, k);
    this.made += this.pay;
    this.L.pay(this.pay, this.unit);
    this.rest();
    if (this.full.includes(false)) {
      this.next();
      return;
    }
    this.L.done('dig', Math.round((100 * this.whole) / (ROWS * PLANTS * UNDER)));
    this.L.friend('The potato farmer', 1);
    this.g.ui.toast(
      [this.info.title, this.info.dari],
      [
        `${this.made} afghani for ${this.whole} good potatoes. ${this.cut ? 'The cut ones are worth nothing.' : 'Not one of them is cut.'}`,
        `${digits(this.made)} افغانی برای ${digits(this.whole)} کچالوی خوب. ${this.cut ? 'بریده‌هایش ارزش ندارد.' : 'یکی هم بریده نشده.'}`,
      ],
    );
    this.L.stop();
  }
  end() {
    this.gather = false;
    this.rest();
    this.at = null;
  }
  hide() {
    if (this.full.includes(true)) this.closed = true;
    this.soil = this.tops = this.roots = null;
    this.tool = this.pail = null;
    this.sacks = [];
    super.hide();
  }
}
const _o = new THREE.Object3D(),
  _c = new THREE.Color(),
  _v = new THREE.Vector3(),
  _w = new THREE.Vector3(),
  _m = new THREE.Matrix4();
