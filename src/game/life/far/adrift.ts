import { digits, type Pair } from '../../../core/read';
import * as THREE from 'three';
import type { SwanBoats } from '../../../world/world';
import type { V3 } from '../../../core/types';
import type { Spot } from '../../kit';
import { Act, type Info } from '../act';
import { mesh, std } from '../things';
/** Loose boats, how far out they drift, metres of rope between two, afghani for each. */
const LOOSE = 3,
  OUT = [34, 52, 74],
  ROPE = 3.5,
  EACH = 40;
/** The wind has taken three swan boats out on Band-e Haibat: pedal out, tie them on one after the other and bring the whole row home. */
export class Adrift extends Act {
  info: Info = {
    id: 'adrift',
    title: 'Three loose swan boats',
    dari: 'سه قایق رهاشده',
    icon: 'water',
    note: [
      'Three swan boats have come loose on Band-e Haibat. Pedal out, tie them to your boat and tow them back. 40 afghani a boat, and 30 more for all three.',
      'سه قایق قو در بند هیبت باز شده. پیدل بزن، به قایقت بسته‌شان کن و پس بیارشان. هر قایق ۴۰ افغانی، و ۳۰ دیگر برای هر سه.',
    ],
    hours: [8, 18.5],
  };
  locks = false;
  r = 2.6;
  room: [number, number] = [2, 0.6];
  sight = 160;
  within = 140;
  /** boats on the rope, nearest first */ tied: number[] = [];
  back = 0;
  private ropes: THREE.Mesh[] = [];
  private going = false;
  private t = 0;
  private told = false;
  private home = 99;
  private get boats(): SwanBoats | null {
    return this.g.world.swans;
  }
  protected spent: Pair = ['All the boats are tied up', 'همه قایق‌ها بسته است'];
  can() {
    return super.can() && !!this.boats && this.boats.count > LOOSE && !this.boats.frozen;
  }
  why() {
    this.spent = this.closed ? ['All the boats are tied up', 'همه قایق‌ها بسته است'] : ['The lake is frozen, no boats today', 'بند یخ بسته، امروز قایق نیست'];
    return super.why();
  }
  find(): Spot {
    const w = this.g.world,
      s = this.boats?.shore;
    if (!s) return { x: 838, z: 18733, y: w.heightAt(838, 18733), yaw: 0 };
    /* beside the place where boats are rented */ const x = s.x - Math.cos(s.yaw) * 4.6,
      z = s.z + Math.sin(s.yaw) * 4.6;
    return { x, z, y: w.heightAt(x, z), yaw: s.yaw + Math.PI };
  }
  label(): Pair {
    return ['Bring the loose boats back, 40 afghani each', 'قایق‌های بازشده را پس بیار، هر کدام ۴۰ افغانی'];
  }
  build() {
    this.tied = [];
    this.back = 0;
    if (!this.closed) this.scatter();
    const p = this.person('boy', "The boatman's son", 1.1, 0.9, Math.PI + 0.6, undefined, 103);
    p.brain = () => {
      p.ts = 0;
    };
  }
  /** Boats 1 to 3 lie out on the deep water in front of the rental. */
  private scatter() {
    const B = this.boats;
    if (!B || B.count <= LOOSE) return;
    const s = B.shore,
      a0 = s.yaw + Math.PI;
    for (let i = 0; i < LOOSE; i++) {
      let hit = false;
      for (let k = 0; k < 90 && !hit; k++) {
        const a = a0 + ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.05 + (i - 1) * 0.42),
          d = OUT[i] - (k % 5) * 4,
          x = s.x + Math.sin(a) * d,
          z = s.z + Math.cos(a) * d;
        if (B.deep(x, z) > 1 && B.deep((x + s.x) / 2, (z + s.z) / 2) > 0.4) {
          B.put(i + 1, x, z, a + 1.3 + i);
          hit = true;
        }
      }
      if (!hit) B.home(i + 1);
    }
    B.loose = true;
  }
  begin() {
    this.going = true;
    this.t = 0;
    this.told = false;
    const B = this.boats!;
    void this.g.ui.say(
      "The boatman's son",
      [
        "My father told me to tie up the boats. I forgot, and now they're out on the lake.",
        'پدرم گفته بود قایق‌ها را بسته کنم. یادم رفت، حالا در بین بند استند.',
      ],
      undefined,
      3.6,
    );
    void B.ride().then(() => {
      this.going = false;
      if (!this.on) B.land();
      else this.aim();
    });
  }
  private aim() {
    const B = this.boats!;
    this.g.ui.mark({
      id: 'adrift',
      pos: () => {
        const n = this.near();
        if (!n) return _m.set(B.shore.x, this.g.player.position.y + 1.6, B.shore.z);
        const b = B.at(n.i);
        return _m.set(b.x, this.g.player.position.y + 1.8, b.z);
      },
      kind: 'objective',
    });
  }
  /** The nearest boat that is still loose. */
  near() {
    const B = this.boats,
      r = B?.riding;
    if (!B || !r) return null;
    let d = 1e9,
      i = -1;
    for (let k = 1; k <= LOOSE; k++)
      if (!this.tied.includes(k)) {
        const b = B.at(k),
          q = Math.hypot(b.x - r.x, b.z - r.z);
        if (q < d) {
          d = q;
          i = k;
        }
      }
    return i < 0 ? null : { i, d };
  }
  tick(dt: number) {
    const B = this.boats,
      g = this.g;
    if (this.going || dt <= 0) {
      this.L.ui.panel({ title: [this.info.title, this.info.dari], note: ['Out to the boats', 'طرف قایق‌ها برو'], keys: [] });
      return;
    }
    const r = B?.riding;
    if (!B || !r) {
      this.t += dt;
      if (this.t > 0.3) {
        /* he got off with boats on the rope */ if (this.tied.length && this.home < 16) this.hand();
        else {
          if (this.tied.length)
            g.ui.toast(
              [this.info.title, this.info.dari],
              [
                "The rope slipped off. Bring the boats to the rental. He'll count them there.",
                'ریسمان می‌لخشد. قایق‌ها را به جای کرایه ببر، آنجا حسابشان می‌کند.',
              ],
            );
          this.L.stop();
        }
      }
      return;
    }
    this.t = 0;
    const n = this.near(),
      home = (this.home = Math.hypot(r.x - B.at(0).home[0], r.z - B.at(0).home[1]));
    let main: [string, Pair] | undefined;
    if (n && n.d < 4.4) {
      main = ['Q', ['Tie it on', 'بسته‌اش کن']];
      if (g.input.pressed('KeyQ')) {
        this.tied.push(n.i);
        g.audio.play('boat_bump', { pos: g.player.position, vol: 0.5 });
        this.rope();
        if (this.tied.length === LOOSE)
          void g.ui.say('Jan Mohsen', ["Three swans on one rope. Now I'm a swan shepherd.", 'سه قو سر یک ریسمان. حالا چوپان قوها شدم.'], undefined, 3);
      }
    }
    this.tow(dt);
    if (this.tied.length && home < 11) {
      main = ['Q', n ? ['Hand over and finish for today', 'تسلیم کن و برای امروز بس کن'] : ['Hand over the boats', 'قایق‌ها را تسلیم کن']];
      if (g.input.pressed('KeyQ')) {
        this.hand();
        return;
      }
    }
    this.L.ui.panel({
      title: [this.info.title, this.info.dari],
      note: n
        ? [
            `${this.tied.length} of ${LOOSE} on the rope. The next one is ${Math.round(n.d)} m away`,
            `${digits(this.tied.length)} از ${digits(LOOSE)} در ریسمان است. قایق دیگر ${digits(Math.round(n.d))} متر دور است`,
          ]
        : [`All on the rope. ${Math.round(home)} m to the rental`, `همه در ریسمان است. ${digits(Math.round(home))} متر تا جای کرایه`],
      main,
      keys: [
        ['W S', ['Pedal', 'پیدل بزن']],
        ['A D', ['Steer', 'دور بده']],
        ['X', ['Give up', 'ایلایش کن']],
      ],
    });
  }
  /** Every boat follows the stern of the one before it. */
  private tow(dt: number) {
    const B = this.boats!,
      r = B.riding!;
    let hx = r.x - Math.sin(r.yaw) * 1.1,
      hz = r.z - Math.cos(r.yaw) * 1.1;
    this.tied.forEach((k, i) => {
      const b = B.at(k),
        dx = hx - b.x,
        dz = hz - b.z,
        d = Math.hypot(dx, dz) || 1,
        want = Math.atan2(dx, dz),
        turn = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw));
      let x = b.x,
        z = b.z;
      if (d > ROPE) {
        const s = Math.min(d - ROPE, dt * 3.2);
        x += (dx / d) * s;
        z += (dz / d) * s;
      }
      /* a boat on the rope never bars the way: it slides aside from the one that is pedalled and from the ones before it */ for (const o of [
        r,
        ...this.tied.slice(0, i).map((q) => B.at(q)),
      ]) {
        const ax = x - o.x,
          az = z - o.z,
          l = Math.hypot(ax, az) || 1;
        if (l > 2.7) continue;
        const side = Math.sign(ax * Math.cos(r.yaw) - az * Math.sin(r.yaw)) || 1,
          s = Math.min(2.7 - l, dt * 1.5),
          X = x + (ax / l + side * Math.cos(r.yaw)) * s * 0.7,
          Z = z + (az / l - side * Math.sin(r.yaw)) * s * 0.7;
        if (B.deep(X, Z) > 0.34) {
          x = X;
          z = Z;
        }
      }
      B.put(k, x, z, b.yaw + turn * (1 - Math.exp(-dt * (d > ROPE * 0.9 ? 1.6 : 0.2))));
      const m = this.ropes[i];
      if (m) {
        const y = this.g.player.position.y + 0.12,
          bx = x + Math.sin(b.yaw) * 1.1,
          bz = z + Math.cos(b.yaw) * 1.1;
        line(m, hx, y + 0.2, hz, bx, y + 0.2, bz, Math.max(0.05, 0.5 - Math.hypot(bx - hx, bz - hz) * 0.16));
      }
      hx = x - Math.sin(b.yaw) * 1.1;
      hz = z - Math.cos(b.yaw) * 1.1;
    });
  }
  private rope() {
    const m = mesh(new THREE.BufferGeometry(), std(0xb9a684, 0.95));
    m.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9 * 4 * 3), 3));
    const ix: number[] = [];
    for (let i = 0; i < 8; i++)
      for (let k = 0; k < 4; k++) {
        const a = i * 4 + k,
          b = i * 4 + ((k + 1) % 4);
        ix.push(a, b, a + 4, b, b + 4, a + 4);
      }
    m.geometry.setIndex(ix);
    m.frustumCulled = false;
    m.castShadow = false;
    this.g.scene.add(m);
    this.g.engine.adopt(m);
    this.ropes.push(m);
  }
  /** At the bank: what is on the rope goes back to its place, and he is paid. */
  private hand() {
    const B = this.boats!,
      n = this.tied.length,
      all = n === LOOSE;
    for (const k of this.tied) B.home(k);
    this.back = n;
    this.L.pay(
      n * EACH + (all ? 30 : 0),
      all ? ['All the swans are home', 'تمام قوها به جایشان رسید'] : [`${n} of ${LOOSE} boats are home`, `${digits(n)} از ${digits(LOOSE)} قایق به جایش رسید`],
    );
    this.L.done('adrift', n);
    this.L.friend('The boatman', 1);
    this.closed = true;
    void this.g.ui.say(
      "The boatman's son",
      all
        ? ["All of them are back, thank you! Please don't tell my father.", 'همه‌اش پس آمد، تشکر! لطفاً به پدرم نگویی.']
        : ['Thank you. The others are still out there. Maybe tomorrow.', 'تشکر. دیگرهایش هنوز همانجاست. شاید صبا.'],
      undefined,
      3.6,
    );
    this.L.stop();
  }
  end() {
    this.g.ui.unmark('adrift');
    for (const m of this.ropes) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    this.ropes = [];
    this.tied = [];
    const B = this.boats;
    if (!this.going) B?.land();
    if (this.closed && B) {
      for (let i = 1; i <= LOOSE; i++) B.home(i);
      B.loose = false;
    }
  }
  keep(_p: V3) {
    return !!this.boats?.riding;
  }
  hide() {
    const B = this.boats;
    if (B) {
      for (let i = 1; i <= LOOSE && i < B.count; i++) B.home(i);
      B.loose = false;
    }
    super.hide();
  }
}
/** A thin rope that hangs through by `sag` metres. */
function line(m: THREE.Mesh, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, sag: number) {
  const p = m.geometry.attributes.position,
    l = Math.hypot(x1 - x0, z1 - z0) || 1,
    nx = (-(z1 - z0) / l) * 0.014,
    nz = ((x1 - x0) / l) * 0.014;
  for (let i = 0; i < 9; i++) {
    const f = i / 8,
      x = x0 + (x1 - x0) * f,
      z = z0 + (z1 - z0) * f,
      y = y0 + (y1 - y0) * f - 4 * sag * f * (1 - f);
    p.setXYZ(i * 4, x + nx, y, z + nz);
    p.setXYZ(i * 4 + 1, x, y + 0.014, z);
    p.setXYZ(i * 4 + 2, x - nx, y, z - nz);
    p.setXYZ(i * 4 + 3, x, y - 0.014, z);
  }
  p.needsUpdate = true;
  m.geometry.computeVertexNormals();
}
const _m = new THREE.Vector3();
