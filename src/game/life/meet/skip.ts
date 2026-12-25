import * as THREE from 'three';
import type { Rig } from '../../../actors/rig';
import type { Spot } from '../../kit';
import type { Info } from '../act';
import { Hands, V, clamp, ease, palmAt } from '../hands';
import { Puffs, mesh, std } from '../things';
import { Meet } from './meet';
import { digits, type Pair } from '../../../core/read';
/** What the boy claims to have done, stones for one visit, and the green part of the swing. */
const BOY = 6,
  STONES = 3,
  LO = 0.7,
  HI = 0.86;
interface Hop {
  x: number;
  z: number;
  t: number;
  far: number;
  high: number;
}
/** A boy at Band-e Panir lets flat stones jump over the water. He remembers every number. */
export class Skip extends Meet {
  info: Info = {
    id: 'skip',
    title: 'Flat stones',
    dari: 'سنگ‌های هموار',
    icon: 'water',
    note: ['A boy at Band-e Panir lets stones jump over the water.', 'یک بچه در بند پنیر سنگ‌ها را سر آب می‌پراند.'],
    hours: [7, 19],
  };
  r = 2.6;
  room: [number, number] = [2.2, 0];
  mode: 'flat' | 'hard' | 'throw' | 'fly' = 'flat';
  left = 0;
  best = 0;
  jumps = 0;
  private t = 0;
  private flat = 0;
  private hard = 0;
  private stone: THREE.Mesh | null = null;
  private spray: Puffs | null = null;
  private rings: { m: THREE.Mesh; t: number }[] = [];
  private hops: Hop[] = [];
  private k = 0;
  private p = V(0, 0, 0);
  private level = 0;
  private place: Spot | null = null;
  /** A level bank with open water in front. */
  find(): Spot {
    const w = this.g.world,
      x = 1960,
      z = 17630,
      here = { x, z, y: w.heightAt(x, z), yaw: 0 };
    if (this.place) return this.place;
    const deep = w.lakeDepth;
    if (!w.known(x, z) || !deep) return here;
    let best: Spot | null = null,
      bs = 1e9;
    for (let q = 0; q < 170; q += 4)
      for (let i = 0; i < 20; i++) {
        const X = x + Math.sin(i * 0.314) * q,
          Z = z + Math.cos(i * 0.314) * q;
        if (deep(X, Z) > 0.02 || w.slopeAt(X, Z) > 0.3) continue;
        for (let k = 0; k < 16; k++) {
          const a = k * 0.3927,
            s = Math.sin(a),
            c = Math.cos(a);
          if (deep(X + s * 3, Z + c * 3) < 0.05 || w.slopeAt(X - s * 1.5, Z - c * 1.5) > 0.35) continue;
          let open = 0;
          for (let d = 5; d < 46; d += 4) if (deep(X + s * d, Z + c * d) > 0.1) open++;
          const y = w.heightAt(X + s * 6, Z + c * 6) + deep(X + s * 6, Z + c * 6),
            up = w.heightAt(X, Z) - y,
            sc = q * 0.03 + (11 - open) * 2 + Math.abs(up - 0.35) * 3;
          if (up > 1.1 || up < 0.05 || sc >= bs) continue;
          bs = sc;
          best = { x: X, z: Z, y: w.heightAt(X, Z), yaw: a };
        }
      }
    if (!best) return here;
    w.clear.push([best.x, best.z, 3.5]);
    return (this.place = best);
  }
  can() {
    return super.can() && !this.g.world.swans?.frozen;
  }
  label(): Pair {
    return this.mem.n ? ['Skip stones again', 'باز سنگ‌پرانی کن'] : ['Skip a stone', 'سنگ را سر آب بپران'];
  }
  build() {
    const b = this.person('boy', 'The boy with the stones', -2.3, 0.8, 0.35, undefined, 104);
    b.brain = () => {
      b.ts = 0;
    };
    const g = new THREE.SphereGeometry(0.045, 14, 8).scale(1, 0.24, 0.82);
    this.stone = mesh(g, std(0x8b8378, 0.8));
    this.stone.visible = false;
    this.g.scene.add(this.stone);
    this.g.engine.adopt(this.stone);
    this.spray = new Puffs(6, 0xffffff, 0.5, 0.55, 0.4, 0.95);
    this.spray.o.renderOrder = 7;
    this.g.scene.add(this.spray.o);
    for (let i = 0; i < 14; i++) {
      const m = mesh(
        new THREE.RingGeometry(0.72, 1, 40).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xe6f6fa, transparent: true, opacity: 0, depthWrite: false }),
      );
      m.castShadow = m.receiveShadow = false;
      m.renderOrder = 6;
      this.g.scene.add(m);
      this.g.engine.adopt(m);
      this.rings.push({ m, t: 9 });
    }
  }
  begin() {
    this.at = { x: 0, z: 0, yaw: 0 };
    this.left = STONES;
    this.best = 0;
    this.next();
    const w = this.g.world,
      q = this.w(0, 0, 6);
    this.level = w.heightAt(q.x, q.z) + (w.lakeDepth?.(q.x, q.z) ?? 0);
    this.look(
      [
        [-1.9, 1.9, -2.5],
        [1.9, 1.9, -2.5],
        [0, 2.2, -3],
      ],
      [-0.3, 0.7, 7],
      50,
    );
    const m = this.mem;
    void this.g.ui.say(
      'The boy',
      !m.n
        ? [`You need flat stones, like this one. My best throw is ${BOY} jumps.`, `سنگ هموار کار است، مثل این. مه تا ${digits(BOY)} خیز رسانده‌ام.`]
        : (m.best ?? 0) > BOY
          ? [`It is you! You had ${m.best} jumps last time. That is more than me.`, `تو استی! دفعه پیش ${digits(m.best ?? 0)} خیز زدی. از مه زیادتر است.`]
          : [`You had ${m.best} jumps last time. I had ${BOY}.`, `دفعه پیش تو ${digits(m.best ?? 0)} خیز زدی. مه ${digits(BOY)} خیز زده بودم.`],
      undefined,
      3.6,
    );
  }
  private next() {
    this.mode = 'flat';
    this.t = 0;
    this.jumps = 0;
  }
  /** The marker goes up and down, faster for the second one. */ private swing(speed: number) {
    return 0.5 - 0.5 * Math.cos(this.t * speed);
  }
  /** 1 in the middle of the green, falling off on both sides. */ private good(v: number) {
    return clamp(1 - Math.max(0, Math.abs(v - (LO + HI) / 2) - 0.03) / 0.42);
  }
  tick(dt: number) {
    const g = this.g,
      i = g.input,
      press = i.pressed('KeyE');
    this.t += dt;
    this.ripple(dt);
    let v = 0,
      main: [string, Pair] | undefined,
      gauge: { t: Pair; lo: number; hi: number } | undefined;
    if (this.mode === 'flat') {
      v = this.swing(2.1);
      main = ['E', ['Flat, like a plate', 'هموار، مثل بشقاب']];
      gauge = { t: ['How flat it lies in the hand', 'چقدر هموار در دست است'], lo: LO, hi: HI };
      if (press && this.t > 0.3) {
        this.flat = this.good(v);
        this.mode = 'hard';
        this.t = 0;
      }
    } else if (this.mode === 'hard') {
      v = this.swing(3);
      main = ['E', ['Throw', 'بیندازش']];
      gauge = { t: ['How hard', 'چقدر محکم'], lo: LO, hi: HI };
      if (press && this.t > 0.25) {
        this.hard = this.good(v);
        this.mode = 'throw';
        this.t = 0;
        g.audio.play('swing', { pos: g.player.position, vol: 0.5, rate: 1.3 });
      }
    } else if (this.mode === 'throw') {
      if (this.t > 0.26) this.release();
    } else {
      this.fly(dt);
      if (this.k >= this.hops.length && this.t > 1.5) {
        if (--this.left > 0) this.next();
        else {
          this.finish();
          return;
        }
      }
    }
    this.L.ui.panel(
      {
        title: [this.info.title, this.info.dari],
        note:
          this.mode === 'fly'
            ? [`${this.jumps} jumps`, `${digits(this.jumps)} خیز`]
            : [
                `Stone ${STONES - this.left + 1} of ${STONES}${this.best ? `. Best today: ${this.best}` : ''}`,
                `سنگ ${digits(STONES - this.left + 1)} از ${digits(STONES)}${this.best ? `. بهترین امروز: ${digits(this.best)}` : ''}`,
              ],
        main,
        keys: [['X', ['Leave', 'برو']]],
        gauge,
      },
      v,
    );
  }
  private release() {
    const n = Math.max(1, Math.round(this.flat * this.hard * 9 + Math.pow(this.flat * this.hard, 6) * 2));
    this.mode = 'fly';
    this.t = 0;
    this.k = 0;
    this.hops = [];
    const o = this.stone!;
    o.visible = true;
    o.position.copy(this.w(-0.45, 0.75, 0.6, this.p));
    let x = -0.2,
      z = 0.6,
      far = 4.6 + 3.4 * this.hard;
    const side = (Math.random() - 0.5) * 0.08;
    for (let k = 0; k <= n; k++) {
      x += far * side - 0.02 * k;
      z += far;
      this.hops.push({ x, z, t: 0.13 + far * 0.062, far, high: k ? 0.075 * far : 0 });
      far *= 0.8;
    }
    this.u = 0;
  }
  private u = 0;
  private fly(dt: number) {
    const o = this.stone!,
      h = this.hops[this.k];
    if (!h) {
      o.position.y -= dt * 0.8;
      if (o.position.y < this.level - 0.5) o.visible = false;
      return;
    }
    this.u += dt / h.t;
    const b = this.w(h.x, 0, h.z, _v).setY(this.level + 0.02),
      k = Math.min(1, this.u);
    o.position.lerpVectors(this.p, b, k);
    o.position.y += Math.sin(k * Math.PI) * h.high;
    o.rotation.y += dt * 24;
    if (this.u < 1) return;
    this.u = 0;
    this.p.copy(b);
    this.k++;
    this.t = 0;
    const last = this.k >= this.hops.length;
    if (!last) this.jumps = this.k;
    this.ring(b, last ? 1.5 : 0.8);
    this.g.audio.play('step_water', { pos: b, vol: last ? 0.9 : 0.6, rate: 1.5 - this.k * 0.03 });
    if (last) this.word();
  }
  private word() {
    const n = this.jumps;
    this.best = Math.max(this.best, n);
    if (this.left > 1)
      void this.g.ui.say(
        'The boy',
        n <= 1
          ? ['It sank. Now you have frightened the fish.', 'غرق شد. ماهی‌ها را ترساندی.']
          : n <= 3
            ? [`Only ${n}. My little sister can do ${n + 1}.`, `فقط ${digits(n)}. خواهر خردم ${digits(n + 1)} تا می‌زند.`]
            : n < BOY
              ? [`${n}! That was a good one.`, `${digits(n)}! این خوب بود.`]
              : n === BOY
                ? [`${n}! The same as me.`, `${digits(n)}! برابر مه زدی.`]
                : [`${n}? I did not see it. Do it again!`, `${digits(n)}؟ مه ندیدم. باز بزن!`],
        undefined,
        2,
      );
  }
  private ring(p: THREE.Vector3, size: number) {
    const r = this.rings.reduce((a, b) => (b.t > a.t ? b : a));
    r.t = 0;
    r.m.position.copy(p).setY(this.level + 0.03);
    r.m.userData.size = size;
    /* a small fountain where it touches */ if (this.spray) {
      this.spray.o.position.copy(p).setY(this.level + 0.05);
      this.spray.update(1, true, 0.2 * size);
    }
  }
  private ripple(dt: number) {
    this.spray?.update(dt, false);
    for (const r of this.rings) {
      r.t += dt;
      const k = r.t / 1.5;
      r.m.scale.setScalar(0.18 + k * 1.7 * (r.m.userData.size ?? 1));
      (r.m.material as THREE.MeshBasicMaterial).opacity = k < 1 ? 0.9 * (1 - k) : 0;
    }
  }
  idle(dt: number) {
    this.ripple(dt);
  }
  private finish() {
    const old = this.mem.best ?? 0,
      n = this.best,
      first = !this.mem.n;
    this.remember(n);
    this.L.friend('The boy with the stones', 1);
    if (n > BOY && old <= BOY) {
      this.L.put('apricot', 1);
      this.g.ui.toast(['Apricots', 'زردآلو'], [`${n} jumps. The boy gives you his apricots.`, `${digits(n)} خیز. بچه زردآلوهایش را برت می‌دهد.`]);
      void this.g.ui.say('The boy', [`${n}! You have won. Here, take my apricots.`, `${digits(n)}! تو بردی. بگیر، زردآلوهایم از تو.`], undefined, 3.4);
    } else
      void this.g.ui.say(
        'The boy',
        n > old && !first
          ? [`${n}! That is better than last time.`, `${digits(n)}! از دفعه پیش بهتر است.`]
          : ['Come again tomorrow. I will keep some good stones for you.', 'صبا باز بیا. سنگ‌های خوب را برایت نگاه می‌کنم.'],
        undefined,
        3.2,
      );
    this.L.rest(4);
    this.L.stop();
  }
  pose(_r: Rig, h: Hands) {
    const back = V(-0.52, 0.98, -0.16),
      out = V(-0.3, 0.92, 0.55);
    h.look = -0.12;
    if (this.mode === 'throw') {
      const k = ease(this.t / 0.26);
      h.bend(0.3);
      h.stance(1);
      h.body(1, back.lerp(out, k), { f: V(-0.3 + k * 0.3, -0.1, 0.9), n: V(0, 1, 0), grip: 0.5, quick: 40 });
      return;
    }
    if (this.mode === 'fly') {
      if (this.t < 0.5 && this.k === 0) h.body(1, V(0.1, 1.05, 0.5), { f: V(0.6, 0, 0.8), n: V(0, 1, 0), grip: 0.1 });
      return;
    }
    if (this.mode === 'hard') {
      h.bend(0.22);
      h.stance(1);
      h.body(1, back, { f: V(-0.4, -0.1, 0.4), n: V(0, 1, 0), grip: 0.55 });
      return;
    }
    h.body(1, V(-0.12, 1.12, 0.32), { f: V(0.4, 0.05, 0.9), n: V(0, 1, 0), grip: 0.3 });
  }
  posed(r: Rig) {
    const o = this.stone;
    if (!o || this.mode === 'fly') return;
    o.visible = true;
    palmAt(r, 1, o.position);
    o.position.y += 0.025;
    o.rotation.set(this.mode === 'flat' ? (0.78 - this.swing(2.1)) * 0.9 : 0, this.L.hero.yaw, 0);
  }
  end() {
    if (this.stone) this.stone.visible = false;
  }
  hide() {
    this.spray?.o.removeFromParent();
    this.spray = null;
    for (const o of [this.stone, ...this.rings.map((q) => q.m)])
      if (o) {
        o.removeFromParent();
        o.geometry.dispose();
      }
    this.stone = null;
    this.rings = [];
    super.hide();
  }
}
const _v = new THREE.Vector3();
