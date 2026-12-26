import type { Pair } from '../../core/read';
import * as THREE from 'three';
import { shape, type Shape } from '../../actors/animals';
import type { Rig } from '../../actors/rig';
import { sack, type Spot } from '../kit';
import { Act, type Info } from './act';
import { Hands, V, clamp, ease } from './hands';
import { box, drop, mesh, rod, rugGeo, rugMat, std } from './things';
const N = 16,
  SEAT = 1.02,
  WALK = 1.1,
  UP = V(0, 1, 0),
  _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _c = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  _m = new THREE.Matrix4();
type Where = 'ground' | 'hand' | 'back' | 'drop' | 'move';
interface Load {
  o: THREE.Object3D;
  at: Where;
  side: number;
}
/** Load two sacks, lead the donkey through the bazaar, unload. Ride it when its back is free. */
export class Donkey extends Act {
  sight = 110;
  info: Info = {
    id: 'donkey',
    title: 'The donkey',
    dari: 'خر',
    icon: 'donkey',
    note: [
      'Lead him to the grocer with two sacks for 90 afghani. Ride him when his back is free.',
      'با دو بوجی پیش بقال ببرش، ۹۰ افغانی. وقتی پشتش خالی شد، سوارش شو.',
    ],
    hours: [5, 19.5],
  };
  locks = false;
  r = 2.8;
  room: [number, number] = [3.2, 1.6];
  private body = new THREE.Group();
  pos = new THREE.Vector3();
  private yaw = 0;
  private v = 0;
  private s: Shape | null = null;
  private clip = '';
  private halter: THREE.Object3D | null = null;
  private loads: Load[] = [];
  private rope: THREE.InstancedMesh | null = null;
  private lead = false;
  private ride = false;
  private trail: THREE.Vector3[] = [];
  private move: { l: Load; from: THREE.Vector3; to: () => THREE.Vector3; t: number; back: boolean } | null = null;
  private pat = -1;
  private paid = false;
  private home = false;
  private drop!: Spot;
  private far = 0;
  /** metres since the last hoof beat */ private gait = 0;
  find() {
    this.drop = this.L.stand('donkey_drop', 135, -222);
    return this.L.stand('donkey_home', -25, -232);
  }
  label(): Pair {
    return this.paid ? ['Spend time with the donkey', 'همرای خر باش'] : ['Work with the donkey, 90 afghani', 'با خر کار کن، ۹۰ افغانی'];
  }
  /** He stands somewhere in the town without his man. */ get left() {
    return Math.hypot(this.pos.x - this.spot.x, this.pos.z - this.spot.z) > 9;
  }
  /** Out of sight his owner fetches him; after a paid trip two new sacks wait. */
  stale(p: THREE.Vector3) {
    const lost =
      this.left ||
      (!this.paid &&
        this.loads.some((l) => l.at === 'drop' || (l.at === 'ground' && Math.hypot(l.o.position.x - this.spot.x, l.o.position.z - this.spot.z) > 9)));
    if (lost ? p.distanceTo(this.pos) < 45 : !this.paid || Math.hypot(p.x - this.spot.x, p.z - this.spot.z) < 60) return false;
    if (this.left) this.g.ui.toast(['The donkey', 'خر'], ['His owner came to fetch him.', 'صاحبش آمد و بردش.']);
    return true;
  }
  build(root: THREE.Group) {
    this.body = new THREE.Group();
    this.g.scene.add(this.body);
    this.back();
    void shape(this.g, 'donkey').then((s) => {
      if (!this.root) return;
      this.s = s;
      this.body.add(s.root);
      s.root.traverse((o) => {
        if (/^head/i.test(o.name) && !this.halter) this.halter = o;
      });
      this.g.engine.adopt(this.body);
    });
    // A woven rug with a fringe, and a girth.
    mesh(rugGeo(), rugMat(), 0, 0.765, -0.02, this.body);
    mesh(new THREE.TorusGeometry(0.262, 0.012, 6, 28), std(0xc9b68c, 1), 0, 0.76, 0.12, this.body);
    this.rope = new THREE.InstancedMesh(rod(0.009, 1, 6), std(0xb59a64, 1), N);
    this.rope.frustumCulled = false;
    this.rope.castShadow = true;
    this.g.scene.add(this.rope);
    this.loads = [1, -1].map((side, i) => {
      const o = sack();
      const p = this.w(1.15 + i * 0.55, 0, 1.1 + i * 0.1);
      o.position.copy(p);
      o.position.y = this.g.world.heightAt(p.x, p.z);
      o.rotation.y = i * 0.8;
      this.g.scene.add(o);
      this.g.engine.adopt(o);
      return { o, at: 'ground' as Where, side };
    });
    this.paid = this.home = false;
    const p = this.person('elder_man', 'The donkey man', -1.7, 1.5, -2.4);
    p.brain = () => {
      p.ts = 0;
    };
    mesh(box(0.05, 0.9, 0.05), std(0x7a5a3a), -0.75, 0.4, 2.35, root);
  }
  private back() {
    const p = this.w(-0.5, 0, 1.55);
    this.pos.copy(p);
    this.pos.y = this.g.world.floorAt(p.x, p.z);
    this.yaw = this.spot.yaw + Math.PI / 2;
    this.v = 0;
    this.trail = [];
  }
  /** Donkey space to world. */
  private d(x: number, y: number, z: number, out: THREE.Vector3) {
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    return out.set(this.pos.x + x * c + z * s, this.pos.y + y, this.pos.z - x * s + z * c);
  }
  private slot(l: Load, out: THREE.Vector3) {
    return this.d(l.side * 0.36, 0.52, -0.02, out);
  }

  begin() {
    this.lead = this.ride = false;
    this.pat = -1;
    this.trail = [];
    this.far = 0;
    this.g.ui.mark({ id: 'donkey', pos: () => this.d(0, 1.3, 0, _c), kind: 'objective' });
    if (Math.hypot(this.rider.position.x - this.spot.x, this.rider.position.z - this.spot.z) < 12)
      void this.g.ui.say(
        'The donkey man',
        this.paid
          ? ["The donkey likes you. He doesn't like many people.", 'خر تو را خوش دارد. هر کس را خوش ندارد.']
          : [
              'Take these two sacks to the grocer. Walk in front and the donkey will follow you.',
              'این دو بوجی را به دکاندار ببر. تو پیش برو، خر از پشتت می‌آید.',
            ],
        undefined,
        4,
      );
  }
  keep(p: THREE.Vector3) {
    return p.distanceTo(this.pos) < 60;
  }
  private get rider() {
    return this.L.hero;
  }
  idle(dt: number, d: number) {
    if (d < 90 || this.left) this.step(dt, 0, null);
  }
  tick(dt: number) {
    const g = this.g,
      i = g.input,
      P = this.rider,
      p = P.position,
      near = Math.min(p.distanceTo(this.pos), p.distanceTo(this.d(0, 0, 0.5, _a)), p.distanceTo(this.d(0, 0, -0.4, _a))),
      e = i.pressed('KeyE'),
      held = this.loads.find((l) => l.at === 'hand'),
      on = this.loads.filter((l) => l.at === 'back'),
      dropD = Math.hypot(this.pos.x - this.drop.x, this.pos.z - this.drop.z),
      there = dropD < 7;
    let main: [string, Pair] | undefined, note: Pair | undefined;
    if (this.move) this.carry(dt);
    else if (this.pat >= 0) {
      this.pat += dt / 2.4;
      if (this.pat >= 1) {
        this.pat = -1;
        P.setControl(true);
      }
    } else if (this.ride) {
      main = ['E', ['Get off', 'پایین شو']];
      note = this.paid && !this.home ? ['Ride him home for 30 afghani more', 'سوارش خانه برو، ۳۰ افغانی دیگر'] : ['Shift for a trot', '{Shift} تیز می‌رود'];
      if (e) this.dismount();
    } else if (held) {
      const pd = Math.hypot(p.x - this.drop.x, p.z - this.drop.z);
      if (there && pd < 3) {
        main = ['E', ['Put the sack down', 'بوجی را بمان']];
        if (e) this.shift(held, () => this.floor(held));
      } else if (!there && near < 1.7) {
        main = ['E', ['Tie it on the donkey', 'بر خر بسته‌اش کن']];
        if (e) this.shift(held, () => this.slot(held, new THREE.Vector3()), true);
      }
      note = there ? ['Carry it to the shop front', 'پیش دکان ببرش'] : ['Carry it to the donkey', 'پیش خر ببرش'];
    } else {
      const s = this.loads.find((l) => l.at === 'ground' && l.o.position.distanceTo(p) < 1.5);
      if (s) {
        main = ['E', ['Lift the sack', 'بوجی را بالا کن']];
        if (e) {
          s.at = 'hand';
          P.carry(s.o);
          g.audio.play('load_up');
        }
      } else if (there && on.length && near < 1.8) {
        main = ['E', ['Take a sack down', 'یک بوجی را پایین کن']];
        if (e) {
          const l = on[0];
          l.at = 'hand';
          this.lead = false;
          P.carry(l.o);
          g.audio.play('load_up');
        }
      } else if (!on.length && near < 1.6 && !this.loads.some((l) => l.at === 'ground' && !this.paid && this.lead)) {
        main = ['E', ['Ride', 'سوار شو']];
        if (e) this.mount();
      }
      note = this.paid
        ? this.home
          ? ['Home again', 'به خانه رسید']
          : ['Bring him home for 30 afghani more', 'خانه ببرش، ۳۰ افغانی دیگر']
        : there && on.length
          ? ['Unload both sacks', 'هر دو بوجی را پایین کن']
          : on.length === 2
            ? ['Lead him to the grocer', 'پیش بقال ببرش']
            : on.length
              ? ['One more sack', 'یک بوجی دیگر']
              : main?.[1][0] === 'Ride'
                ? ['Load the two sacks, or ride him first', 'دو بوجی را بار کن، یا اول سوارش شو']
                : ['Load the two sacks', 'دو بوجی را بار کن'];
    }
    const free = !this.move && this.pat < 0 && !this.ride && !held;
    if (free && near < 2.4 && i.pressed('KeyQ')) {
      this.lead = !this.lead;
      this.trail = [];
      g.audio.play('cloth');
    }
    if (free && near < 1.6 && i.pressed('KeyR')) {
      this.pat = 0;
      this.lead = false;
      P.setControl(false);
      g.audio.play('snort', { pos: this.pos, vol: 0.8 });
      this.L.friend('The donkey', 1);
    }
    P.camera.beside = held ? 0.55 : 0;
    this.step(dt, this.ride ? 2 : this.lead ? 1 : 0, p);
    if (on.length && !this.paid) g.ui.mark({ id: 'donkey', pos: V(this.drop.x, this.drop.y + 1.4, this.drop.z), kind: 'objective' });
    if (!this.paid && this.loads.every((l) => l.at === 'drop')) {
      this.paid = true;
      this.L.pay(90, ['Two sacks for the grocer', 'دو بوجی برای بقال']);
      this.L.done('donkey');
      this.L.friend('The donkey man', 1);
      this.L.rest(-3);
      g.ui.mark({ id: 'donkey', pos: V(this.spot.x, this.spot.y + 1.4, this.spot.z), kind: 'objective' });
    }
    if (this.paid && !this.home && Math.hypot(this.pos.x - this.spot.x, this.pos.z - this.spot.z) < 6) {
      this.home = true;
      this.L.pay(30, ['The donkey is home', 'خر خانه رسید']);
      g.ui.unmark('donkey');
    }
    this.far = p.distanceTo(this.pos) > 45 ? this.far + dt : 0;
    if (this.far > 3) {
      if (!this.left) g.ui.toast(['The donkey', 'خر'], ['You left him with his owner.', 'پیش صاحبش ماندی‌اش.']);
      this.L.stop();
      return;
    }
    const keys: [string, Pair][] = [];
    if (free && near < 2.4) keys.push(['Q', this.lead ? ['Let go of the rope', 'ریسمان را ایلا کن'] : ['Take the rope', 'ریسمان را بگیر']]);
    if (free && near < 1.6) keys.push(['R', ['Stroke him', 'نوازشش کن']]);
    if (this.ride) keys.push(['Shift', ['Trot', 'تیز رفتن']]);
    keys.push(['X', ['Leave him here', 'همینجا بمانش']]);
    this.L.ui.panel({ title: ['The donkey', 'خر'], note, main, keys });
  }
  private floor(l: Load) {
    const i = l.side > 0 ? 0 : 1,
      a = this.drop,
      s = Math.sin(a.yaw),
      c = Math.cos(a.yaw),
      x = i ? 0.35 : -0.35,
      z = 0.75;
    const X = a.x + x * c + z * s,
      Z = a.z - x * s + z * c;
    return new THREE.Vector3(X, this.g.world.heightAt(X, Z), Z);
  }
  /** A sack goes from the arms to its place, with the hands still on it. */
  private shift(l: Load, to: () => THREE.Vector3, back = false) {
    const P = this.rider;
    P.carry(null);
    l.at = 'move';
    P.setControl(false);
    this.move = { l, from: l.o.position.clone(), to, t: 0, back };
    this.L.rest(-0.6);
  }
  private carry(dt: number) {
    const m = this.move!;
    m.t += dt / 1.05;
    const k = ease(m.t / 0.8),
      q = m.to();
    m.l.o.position.lerpVectors(m.from, q, k);
    m.l.o.position.y += Math.sin(k * Math.PI) * (m.back ? 0.22 : 0.05);
    const y = m.back ? this.yaw : this.drop.yaw;
    m.l.o.quaternion.slerp(_q.setFromEuler(new THREE.Euler(0, y, 0)), 1 - Math.exp(-6 * dt));
    if (m.t >= 1) {
      m.l.at = m.back ? 'back' : 'drop';
      this.g.audio.play('load_down', { pos: m.l.o.position, vol: 0.8 });
      if (m.back && this.loads.every((l) => l.at === 'back')) this.lead = true;
      this.move = null;
      this.rider.setControl(true);
    }
  }
  private mount() {
    const P = this.rider;
    this.ride = true;
    this.lead = false;
    P.mount = { walk: 1.5, run: 3.1 };
    const p = this.pos;
    P.place(p.x, p.y, p.z, this.yaw);
    void P.rig?.play('ride', { loop: true, fade: 0.3 });
    this.g.audio.play('saddle');
  }
  private dismount() {
    const P = this.rider;
    this.ride = false;
    P.mount = null;
    P.rig?.stop(undefined, 0.25);
    const q = this.d(0.75, 0, 0, _a);
    P.place(q.x, this.g.world.floorAt(q.x, q.z, this.pos.y + 0.5), q.z, this.yaw);
    this.v = 0;
  }

  /** mode 0 stands, 1 follows on the rope, 2 carries the rider. */
  private step(dt: number, mode: number, p: THREE.Vector3 | null) {
    if (dt <= 0) return;
    const w = this.g.world,
      q = this.pos;
    let v = 0;
    if (mode === 2 && p) {
      v = Math.hypot(this.rider.velocity.x, this.rider.velocity.z);
      this.yaw = this.rider.yaw;
      q.copy(p);
    } else if (mode === 1 && p) {
      const t = this.trail,
        e = t[t.length - 1] ?? q;
      if (Math.hypot(p.x - e.x, p.z - e.z) > 0.35) t.push(p.clone());
      if (t.length > 160) t.shift();
      while (t.length && Math.hypot(t[0].x - q.x, t[0].z - q.z) < 0.35) t.shift();
      const gap = Math.hypot(p.x - q.x, p.z - q.z);
      v = gap > 2 && t.length ? clamp((gap - 1.9) * 2.4, 0, 3.6) : 0;
      if (v && t.length) {
        const a = Math.atan2(t[0].x - q.x, t[0].z - q.z) - this.yaw,
          dy = Math.atan2(Math.sin(a), Math.cos(a));
        this.yaw += dy * (1 - Math.exp(-5 * dt));
        this.v += (v - this.v) * (1 - Math.exp(-5 * dt));
        const m = this.v * Math.max(0.3, Math.cos(Math.min(1.3, Math.abs(dy)))) * dt;
        q.x += Math.sin(this.yaw) * m;
        q.z += Math.cos(this.yaw) * m;
      }
    }
    if (mode !== 1 || !v) this.v += (v - this.v) * (1 - Math.exp(-8 * dt));
    const gy = w.floorAt(q.x, q.z, q.y);
    if (mode !== 2) q.y += (gy - q.y) * (1 - Math.exp(-14 * dt));
    const s = Math.sin(this.yaw) * 0.5,
      c = Math.cos(this.yaw) * 0.5;
    this.body.position.copy(q);
    this.body.rotation.set(-Math.atan2(w.heightAt(q.x + s, q.z + c) - w.heightAt(q.x - s, q.z - c), 1) * 0.8, this.yaw, 0, 'YXZ');
    this.body.updateMatrixWorld();
    if ((this.gait += this.v * dt) > 0.38) {
      this.gait = 0;
      this.g.audio.play('hoof', { pos: q, vol: 0.7 });
    }
    const k = this.v > 0.12 ? 'walk' : 'idle',
      S = this.s;
    if (S?.mixer) {
      if (k !== this.clip) {
        const a = S.acts[k],
          b = this.clip ? S.acts[this.clip as 'idle'] : undefined;
        a?.reset().play();
        if (a && b) a.crossFadeFrom(b, 0.25, false);
        this.clip = k;
      }
      const a = S.acts.walk;
      if (a && k === 'walk') a.timeScale = this.v / WALK;
      S.mixer.update(dt);
    }
    for (const l of this.loads)
      if (l.at === 'back') {
        this.slot(l, l.o.position);
        l.o.position.y += Math.abs(Math.sin(this.g.time * 5)) * 0.012 * Math.min(1, this.v);
        l.o.rotation.set(0, this.yaw, l.side * 0.12);
      }
    this.string(mode ? 1 : 0);
  }
  /** Rope from the halter to the hand, or hanging to the ground. */
  private string(held: number) {
    const R = this.rope;
    if (!R) return;
    const a = _a;
    if (this.halter) this.halter.getWorldPosition(a);
    else this.d(0, 1, 0.8, a);
    a.y -= 0.06;
    const b = _b;
    if (held) {
      b.copy(this.hand);
    } else {
      this.d(0.3, 0.015, 1.15, b);
    }
    const L = held ? 2.1 : 2.3,
      D = a.distanceTo(b),
      sag = Math.sqrt(Math.max(0, L * L - D * D)) * 0.33;
    let px = a.x,
      py = a.y,
      pz = a.z;
    for (let i = 1; i <= N; i++) {
      const u = i / N,
        x = a.x + (b.x - a.x) * u,
        z = a.z + (b.z - a.z) * u,
        y = Math.max(this.pos.y + 0.012, a.y + (b.y - a.y) * u - sag * 4 * u * (1 - u));
      _c.set(x - px, y - py, z - pz);
      const l = _c.length() || 1e-3;
      _q.setFromUnitVectors(UP, _c.divideScalar(l));
      _m.compose(_v.set((x + px) / 2, (y + py) / 2, (z + pz) / 2), _q, _s.set(1, l * 1.04, 1));
      R.setMatrixAt(i - 1, _m);
      px = x;
      py = y;
      pz = z;
    }
    R.instanceMatrix.needsUpdate = true;
  }
  private hand = new THREE.Vector3();
  pose(r: Rig, h: Hands) {
    if (this.ride) {
      const hip = r.local('Pelvis', _a).y;
      r.root.position.y = this.pos.y + SEAT - (hip > 0.1 ? hip : 0.6) + 0.015 * Math.sin(this.g.time * 8) * Math.min(1, this.v);
      r.speed = 0;
      r.ikOn = 0;
      r.root.updateMatrixWorld();
      h.world(0, this.d(0.07, 1.2, 0.36, _a), { f: V(-0.3, -0.5, 0.8), n: V(-0.5, -0.8, 0), grip: 0.85 });
      h.world(1, this.d(-0.07, 1.2, 0.34, _a), { f: V(0.3, -0.5, 0.8), n: V(0.5, -0.8, 0), grip: 0.85 });
      return;
    }
    if (this.move) {
      const o = this.move.l.o.position;
      h.bend(this.move.back ? 0.1 : 0.7);
      _q.setFromAxisAngle(UP, this.rider.yaw);
      for (const k of [0, 1])
        h.world(
          k,
          _a
            .set(k ? -0.22 : 0.22, 0.2, -0.05)
            .applyQuaternion(_q)
            .add(o),
          { f: V(k ? 0.2 : -0.2, 0, 1), n: V(k ? 1 : -1, 0, 0.2), grip: 0.15, quick: 24 },
        );
      return;
    }
    if (this.pat >= 0) {
      const u = this.pat,
        a = Math.sin(u * 14);
      h.world(1, this.d(0.1, 1.08 + a * 0.04, 0.5 - a * 0.1, _a), { f: V(0.3, 0, 1), n: V(0, -0.7, 0.6), grip: 0.1 });
      return;
    }
    if (this.lead) h.body(0, V(0.25, 0.86, -0.02), { f: V(0, -0.8, 0.45), n: V(-1, 0, 0), grip: 0.95 });
  }
  posed(r: Rig) {
    r.root.updateMatrixWorld();
    r.root.localToWorld(r.palm(0, this.hand));
  }
  end() {
    const P = this.rider;
    P.camera.beside = 0;
    if (this.ride) this.dismount();
    P.mount = null;
    if (this.loads.some((l) => l.at === 'hand')) P.carry(null);
    if (this.move || this.pat >= 0) P.setControl(true);
    this.move = null;
    this.pat = -1;
    this.lead = false;
    this.g.ui.unmark('donkey');
    for (const l of this.loads)
      if (l.at === 'hand' || l.at === 'move') {
        l.at = 'ground';
        l.o.position.y = this.g.world.heightAt(l.o.position.x, l.o.position.z);
        l.o.rotation.set(0, l.o.rotation.y, 0);
      }
  }
  hide() {
    this.body.removeFromParent();
    drop(this.body);
    if (this.rope) {
      this.rope.removeFromParent();
      drop(this.rope);
    }
    this.rope = null;
    for (const l of this.loads) {
      l.o.removeFromParent();
      drop(l.o);
    }
    this.loads = [];
    this.s = null;
    this.halter = null;
    this.clip = '';
    super.hide();
  }
}
const _v = new THREE.Vector3(),
  _s = new THREE.Vector3();
