import * as THREE from 'three';
import type { V3 } from '../../../core/types';
import type { Rig } from '../../../actors/rig';
import type { Spot } from '../../kit';
import { Act, type Info } from '../act';
import { Hands, V, clamp, ease, palmAt } from '../hands';
import { Puffs, share } from '../things';
import { bank, housesBy, middle } from './land';
import { digits, type Pair } from '../../../core/read';
import { next } from '../../../core/next';
import { PACE } from '../../../combat/view/link';
/** Litres in both cans, and in the barrel at the house. */
const CANS = 40,
  BARREL = 75,
  EACH = 2;
/** Height of the grip over the foot of a can. */
const HANDLE = 0.44;
/** Over this the water jumps out of the cans. */
const CALM = 0.38;
const SAY: Pair[] = [
  ["Thank you. The barrel isn't full yet. Bring some more.", 'تشکر. بشکه هنوز پر نشده، باز هم بیار.'],
  ['Half the water is in your shoes! Walk more slowly.', 'نیم آب در بوت‌هایت رفت! آهسته‌تر بیا.'],
  ['The barrel is full. God bless you, now my knees can rest.', 'بشکه پر شد. خیر ببینی، حالا زانوهایم آرام می‌گیرد.'],
];
/** Water for a house of Qal'ah-ye Ghamay in the Foladi valley: two cans from the stream, and home without spilling. */
export class Cans extends Act {
  info: Info = {
    id: 'cans',
    title: 'Water for the house',
    dari: 'آب برای خانه',
    icon: 'water',
    note: [
      "Fill two cans at the stream in Qal'ah-ye Ghamay and carry them home. Walk carefully: two afghani for every litre that arrives.",
      'دو بوشکه را از جوی قلعه غمی پر کن و خانه ببر. آرام راه برو: برای هر لیتر که برسد، دو افغانی.',
    ],
    hours: [5.5, 19],
  };
  locks = false;
  r = 2.6;
  sight = 90;
  room: [number, number] = [2.6, 1];
  water = 0;
  stored = 0;
  slosh = 0;
  private cans: THREE.Object3D[] = [];
  private level: THREE.Mesh | null = null;
  bank = V(0, 0, 0);
  private drops: Puffs | null = null;
  private filling = false;
  private pour = -1;
  private from = 0;
  private earned = 0;
  private water0 = 0;
  private v = V(0, 0, 0);
  private last = V(0, 0, 0);
  private lost = 0;
  private beat = 0;
  private far = 0;
  private swing = 0;
  private second = false;
  /** 0..1 for each can while pouring, one after the other */ private half(i: number) {
    return clamp(this.pour * 2 - i);
  }
  find(): Spot {
    const w = this.g.world,
      x = -3750,
      z = 2194;
    if (!w.known(x, z)) return { x, z, y: w.heightAt(x, z), yaw: 0 };
    // the house whose way to the stream is long enough to be work and short enough to be fun
    const far = (p: { x: number; z: number }) => {
        const b = bank(w, p.x, p.z);
        return b ? Math.hypot(b.x - p.x, b.z - p.z) : 1e9;
      },
      L = housesBy(w, x, z, 260)
        .map((h) => middle(h.p))
        .map((m) => ({ ...m, d: far(m) }))
        .filter((m) => m.d > 45 && m.d < 130)
        .sort((a, b) => Math.abs(a.d - 80) - Math.abs(b.d - 80)),
      h = L[0] ?? { x, z },
      b = bank(w, h.x, h.z) ?? h,
      l = Math.hypot(b.x - h.x, b.z - h.z) || 1;
    const s = this.L.clearing('cans_house', h.x + ((b.x - h.x) / l) * 9, h.z + ((b.z - h.z) / l) * 9),
      q = bank(w, s.x, s.z);
    if (q) this.bank.set(q.x, w.heightAt(q.x, q.z), q.z);
    return s;
  }
  label(): Pair {
    return ['Carry water, 2 afghani a litre', 'آب ببر، هر لیتر ۲ افغانی'];
  }
  protected spent: Pair = ['The barrel is full until tomorrow', 'بوشکه تا صبا پر است'];
  async build(root: THREE.Group) {
    this.water = 0;
    this.stored = this.closed ? BARREL : 0;
    const n = this.person('woman_a', 'The woman of the house', -1.5, 1.2, 2.3);
    n.brain = () => {
      n.ts = 0;
    };
    await this.prop('barrel_blue', 0, 0, 1.15);
    this.solid(0, 0.44, 1.15, 0.24, 0.44, 0.24);
    this.level = new THREE.Mesh(
      new THREE.CircleGeometry(0.215, 24).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x31474a, roughness: 0.08, metalness: 0.1 }),
    );
    root.add(this.level);
    this.fill();
    for (let i = 0; i < 2; i++) {
      const o = share(await this.g.assets.instance('props/jerrycan.glb'));
      if (!o || !this.root) return;
      o.traverse((q) => {
        const m = q as THREE.Mesh;
        if (m.isMesh) m.material = CAN;
      });
      this.g.scene.add(o);
      this.g.engine.adopt(o);
      this.cans.push(o);
    }
    this.rest();
    this.drops = new Puffs(8, 0xc9dde2, 0.07, -0.5, 0.45, 0.8);
    this.g.scene.add(this.drops.o);
  }
  private fill() {
    if (this.level) {
      this.level.position.set(0, 0.12 + 0.74 * clamp(this.stored / BARREL), 1.15);
      this.level.visible = this.stored > 0.5;
    }
  }
  /** The cans stand beside the barrel. */
  private rest() {
    this.cans.forEach((o, i) => {
      const p = this.w(0.75 + i * 0.45, 0, 1.1);
      o.position.set(p.x, this.g.world.heightAt(p.x, p.z), p.z);
      o.rotation.set(0, this.spot.yaw + 1.4 + i * 0.3, 0);
    });
  }
  begin() {
    this.slosh = this.lost = this.earned = this.far = 0;
    this.pour = -1;
    this.filling = false;
    this.last.copy(this.g.player.position);
    this.v.set(0, 0, 0);
    this.g.ui.mark({
      id: 'cans',
      pos: () => (this.water > 1 || this.pour >= 0 ? this.w(0, 1.5, 1.15, _m) : _m.copy(this.bank).setY(this.bank.y + 1.2)),
      kind: 'objective',
    });
    void this.g.ui.say(
      'The woman of the house',
      ["Fill the cans at the stream and bring them here. Don't run, or you'll spill the water.", 'بوشکه‌ها را از جوی پر کن و اینجا بیار. ندوی، که آب می‌ریزد.'],
      undefined,
      4,
    );
  }
  /** How far the water swings: speed, sudden steps and quick turns. His usual run keeps it in, in either version. */
  private shake(dt: number) {
    const p = this.g.player.position,
      k = (next.on ? 3.6 / PACE.run : 1) / dt,
      x = (p.x - this.last.x) * k,
      z = (p.z - this.last.z) * k,
      jerk = Math.min(12, Math.hypot(x - this.v.x, z - this.v.z) / dt),
      v = Math.hypot(x, z);
    this.last.copy(p);
    this.v.lerp(_v.set(x, 0, z), 1 - Math.exp(-10 * dt));
    const want = Math.max(0, v - 2.2) * 0.17 + jerk * 0.035;
    this.slosh += (Math.min(1, want) - this.slosh) * (1 - Math.exp(-(want > this.slosh ? 3.2 : 1.8) * dt));
    this.swing += dt * (3 + v * 1.6);
    const over = this.slosh - CALM;
    this.beat -= dt;
    if (over > 0 && this.water > 0) {
      const n = Math.min(this.water, over * 6 * dt * (0.4 + this.water / CANS));
      this.water -= n;
      this.lost += n;
      if (this.beat < 0) {
        this.beat = 0.55;
        this.g.audio.play('splash', { pos: p, vol: 0.25 + over * 0.5 });
      }
    }
    if (this.drops) {
      this.drops.o.position.copy(p);
      this.drops.o.position.y += 0.55;
      this.drops.update(dt, over > 0 && this.water > 0, 0.9);
    }
  }
  tick(dt: number) {
    if (dt <= 0) return;
    const g = this.g,
      P = this.L.hero,
      p = P.position,
      i = g.input,
      atBank = Math.hypot(p.x - this.bank.x, p.z - this.bank.z) < 2.4,
      b = this.w(0, 0, 1.15, _w),
      atHouse = Math.hypot(p.x - b.x, p.z - b.z) < 1.7;
    let main: [string, Pair] | undefined;
    if (this.pour >= 0) {
      this.pour += dt / 4;
      this.stored = this.from + this.water * 0.5 * (ease((this.half(0) - 0.25) / 0.55) + ease((this.half(1) - 0.25) / 0.55));
      this.fill();
      {
        /* close up to the barrel */ const x = p.x - b.x,
          z = p.z - b.z,
          l = Math.hypot(x, z) || 1,
          e = 1 - Math.exp(-7 * dt),
          X = b.x + (x / l) * 0.8,
          Z = b.z + (z / l) * 0.8,
          y = Math.atan2(-x, -z) - P.yaw;
        P.place(p.x + (X - p.x) * e, g.world.heightAt(p.x, p.z), p.z + (Z - p.z) * e, P.yaw + Math.atan2(Math.sin(y), Math.cos(y)) * e);
      }
      if (this.half(1) > 0.2 && !this.second) {
        this.second = true;
        g.audio.play('pour', { pos: b });
      }
      if (this.pour >= 1) {
        const n = Math.round(Math.min(this.water, BARREL - this.from));
        this.stored = Math.min(BARREL, this.from + this.water);
        this.water0 = this.water;
        this.water = 0;
        this.pour = -1;
        P.setControl(true);
        this.last.copy(p);
        this.earned += n * EACH;
        this.L.pay(n * EACH);
        this.L.rest(-2);
        if (this.stored >= BARREL - 4) {
          this.finish();
          return;
        }
        void g.ui.say('The woman of the house', this.water0 < 28 ? SAY[1] : SAY[0], undefined, 3);
      }
    } else if (this.filling) {
      this.water = Math.min(CANS, this.water + dt * 9);
      this.hum('ditch', 0.7, this.bank);
      if (!i.down('KeyE') || this.water >= CANS) {
        this.filling = false;
        this.hush();
        P.setControl(true);
        this.last.copy(p);
      }
      main = ['E', ['Hold under the water', 'زیر آب بگیر']];
    } else {
      this.shake(dt);
      if (atBank && this.water < CANS - 1) {
        main = ['E', ['Hold to fill the cans', 'بگیر تا بوشکه‌ها پر شود']];
        if (i.pressed('KeyE')) {
          this.filling = true;
          P.setControl(false);
          this.slosh = 0;
        }
      } else if (atHouse && this.water > 1) {
        main = ['E', ['Pour it into the barrel', 'در بوشکه کلان خالی کن']];
        if (i.pressed('KeyE')) {
          this.pour = 0;
          this.second = false;
          this.from = this.stored;
          P.setControl(false);
          g.audio.play('pour', { pos: b });
        }
      }
    }
    this.far = Math.hypot(p.x - this.spot.x, p.z - this.spot.z) > 170 ? this.far + dt : 0;
    if (this.far > 2) {
      g.ui.toast(
        [this.info.title, this.info.dari],
        ['You carried the cans too far. A boy will take them back.', 'بوشکه‌ها را بسیار دور بردی. یک بچه پسشان می‌آورد.'],
      );
      this.L.stop();
      return;
    }
    const full = this.water > 1;
    this.L.ui.panel(
      {
        title: [this.info.title, this.info.dari],
        note: [
          `${Math.round(this.water)} litres in the cans, ${Math.round(this.stored)} of ${BARREL} in the barrel`,
          `${digits(Math.round(this.water))} لیتر در بوشکه‌ها، ${digits(Math.round(this.stored))} از ${digits(BARREL)} در بوشکه کلان`,
        ],
        main,
        keys: [['X', ['Put the cans down', 'بوشکه‌ها را بمان']]],
        gauge: full && this.pour < 0 && !this.filling ? { t: ['Keep it steady or it spills', 'آرام بگیر، نی می‌ریزد'], lo: 0, hi: CALM } : undefined,
      },
      this.slosh,
    );
  }
  /** He gets up again, but most of the water lies on the road. */
  knocked() {
    if (this.pour >= 0) return false;
    if (this.filling) {
      this.filling = false;
      this.hush();
      this.L.hero.setControl(true);
    }
    const n = this.water * 0.6;
    this.water -= n;
    this.lost += n;
    this.slosh = 1;
    if (n > 1) this.g.audio.play('splash', { pos: this.g.player.position, vol: 0.8 });
    return true;
  }
  private finish() {
    this.closed = true;
    this.L.done('cans', Math.round((100 * this.stored) / Math.max(1, this.stored + this.lost)));
    this.L.friend('The woman of the house', 1);
    void this.g.ui.say('The woman of the house', SAY[2], undefined, 3.6);
    this.g.ui.toast(
      [this.info.title, this.info.dari],
      this.lost < 3
        ? [`${this.earned} afghani. You hardly spilled a drop.`, `${digits(this.earned)} افغانی. در راه تقریباً یک قطره هم نریخت.`]
        : [
            `${this.earned} afghani. You spilled ${Math.round(this.lost)} litres on the way.`,
            `${digits(this.earned)} افغانی. ${digits(Math.round(this.lost))} لیتر در راه ریخت.`,
          ],
    );
    this.L.stop();
  }
  pose(r: Rig, h: Hands) {
    if (this.pour >= 0) {
      const k = this.held();
      h.look = -0.35 * k;
      h.bend(0.35 * (1 - k));
      h.stance(1);
      h.body(1, V(-0.3, 0.6, 0.2).lerp(V(-0.02, 1.04, 0.62), k), { f: V(0.5 * k, -1 + 0.9 * k, 0.6 * k), n: V(0.8, -0.6 * k, 0), grip: 0.95 });
      h.body(0, V(0.3, 0.6, 0.2).lerp(V(0.03, 1.08, 0.24), k), { f: V(-0.6 * k, -1 + k, 0.7 * k), n: V(-1 + k, k, 0), grip: 0.6 });
      return;
    }
    if (this.filling) {
      h.crouch(0.55);
      h.bend(0.5);
      h.look = -0.45;
      for (const s of [0, 1]) {
        const q = s ? -1 : 1;
        h.body(s, V(q * 0.24, 0.52, 0.5), { f: V(0, -0.8, 0.6), n: V(-q, 0, 0), grip: 0.95 });
      }
      return;
    }
    const w = 0.02 + 0.05 * this.slosh;
    for (const s of [0, 1]) {
      const q = s ? -1 : 1;
      h.body(s, V(q * 0.31, 0.8, 0.03 + Math.sin(this.swing + s * Math.PI) * w), { f: V(0, -1, 0.06), n: V(-q, 0, 0), grip: 0.95, quick: 24 });
    }
  }
  /** How far the can of the moment is up at the barrel. */
  private held() {
    const u = this.half(this.pour < 0.5 ? 0 : 1);
    return ease(u / 0.25) * (1 - ease((u - 0.82) / 0.18));
  }
  posed(r: Rig) {
    const yaw = this.L.hero.yaw;
    if (this.pour >= 0) {
      const k = this.held(),
        j = this.pour < 0.5 ? 0 : 1;
      this.cans.forEach((o, i) => {
        r.root.localToWorld(o.position.set((i ? -1 : 1) * 0.42, 0, 0.12));
        o.position.y = this.g.world.heightAt(o.position.x, o.position.z);
        _q.setFromAxisAngle(_y, yaw + Math.PI / 2);
        o.quaternion.copy(_q);
        if (i !== j) return;
        _p.setFromEuler(_e.set(0, 0, -1.9 * ease((k - 0.45) / 0.55)));
        o.quaternion.multiply(_p);
        palmAt(r, 1, _v);
        _w.set(0, -HANDLE, 0).applyQuaternion(o.quaternion).add(_v);
        o.position.lerp(_w, ease(k / 0.35));
      });
      return;
    }
    const tilt = this.filling ? -0.8 : 0;
    this.cans.forEach((o, i) => {
      palmAt(r, i, o.position);
      _q.setFromAxisAngle(_y, yaw + Math.PI / 2);
      o.quaternion
        .copy(_q)
        .multiply(
          _p.setFromEuler(
            _e.set((i ? -1 : 1) * 0.06 * this.slosh * Math.sin(this.swing * 0.7 + i), 0, tilt || Math.sin(this.swing + i * Math.PI) * 0.16 * this.slosh),
          ),
        );
      o.position.add(_v.set(0, -HANDLE, 0).applyQuaternion(o.quaternion));
    });
  }
  end() {
    if (this.pour >= 0 || this.filling) this.L.hero.setControl(true);
    this.pour = -1;
    this.filling = false;
    this.hush();
    this.g.ui.unmark('cans');
    this.water = 0;
    this.rest();
    if (this.drops) this.drops.update(9, false);
  }
  hide() {
    if (this.stored > 0) this.closed = true;
    for (const o of this.cans) o.removeFromParent();
    this.cans = [];
    this.drops?.o.removeFromParent();
    this.drops = null;
    this.level = null;
    super.hide();
  }
}
/** Yellow, as cooking oil is sold in: every house carries its water in them. */
const CAN = new THREE.MeshStandardMaterial({ color: 0xc79a2c, roughness: 0.55 });
const _m = new THREE.Vector3(),
  _w = new THREE.Vector3(),
  _v = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  _p = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _y = new THREE.Vector3(0, 1, 0);
