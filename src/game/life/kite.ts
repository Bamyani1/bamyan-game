import { digits, type Pair } from '../../core/read';
import * as THREE from 'three';
import type { Rig } from '../../actors/rig';
import type { Spot } from '../kit';
import { Act, type Info } from './act';
import { Hands, V, clamp, ease, palmAt } from './hands';
import { mats, mesh, rod, std } from './things';
/** The wind blows this way over the open ground, towards the town and the cliff. */
const DOWN = 2.95,
  SEG = 26,
  TAIL = 14,
  MAXL = 85,
  _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _c = new THREE.Vector3(),
  _m = new THREE.Matrix4();
function paper(a: string, b: string, c: string) {
  const k = document.createElement('canvas');
  k.width = k.height = 256;
  const x = k.getContext('2d')!;
  x.fillStyle = a;
  x.fillRect(0, 0, 256, 256);
  x.fillStyle = b;
  x.beginPath();
  x.moveTo(0, 0);
  x.lineTo(128, 128);
  x.lineTo(0, 256);
  x.fill();
  x.beginPath();
  x.moveTo(256, 0);
  x.lineTo(128, 128);
  x.lineTo(256, 256);
  x.fill();
  x.fillStyle = c;
  x.beginPath();
  x.arc(128, 128, 44, 0, 7);
  x.fill();
  x.strokeStyle = 'rgba(60,40,20,.55)';
  x.lineWidth = 5;
  x.beginPath();
  x.moveTo(0, 0);
  x.lineTo(256, 256);
  x.moveTo(6, 250);
  x.quadraticCurveTo(60, 60, 250, 6);
  x.stroke();
  const t = new THREE.CanvasTexture(k);
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.own = true;
  return t;
}
/** One paper kite on a string. Height angle and side drift follow the wind and what the hand does. */
class Kite {
  body: THREE.Mesh;
  line: THREE.Line;
  tail: THREE.Mesh;
  at = new THREE.Vector3();
  len = 6;
  el = 0.15;
  az = 0;
  va = 0;
  up = false;
  private trail: THREE.Vector3[] = [];
  tight = 0;
  constructor(
    parent: THREE.Object3D,
    cols: [string, string, string],
    private ph: number,
  ) {
    const s = 0.62,
      pic = paper(...cols),
      g = new THREE.PlaneGeometry(1, 1, 8, 8),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        X = (x - y) * s,
        Y = (x + y) * s;
      p.setXYZ(i, X, Y, -Math.abs(X) * Math.abs(X) * 0.35);
    }
    g.computeVertexNormals();
    this.body = mesh(
      g,
      std(0xffffff, 0.8, { map: pic, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: pic, emissiveIntensity: 0.12 }),
      0,
      0,
      0,
      parent,
    );
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((SEG + 1) * 3), 3));
    this.line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xe9e2d2, transparent: true, opacity: 0.75 }));
    this.line.frustumCulled = false;
    parent.add(this.line);
    const tg = new THREE.PlaneGeometry(1, 1, 1, TAIL);
    this.tail = mesh(tg, std(new THREE.Color(cols[2]).getHex(), 0.9, { side: THREE.DoubleSide }), 0, 0, 0, parent);
    this.tail.frustumCulled = false;
    this.tail.castShadow = false;
  }
  /** hand: where the string starts. pull -1 lets out, 1 pulls in. steer -1..1. */
  update(dt: number, t: number, hand: THREE.Vector3, ground: number, pull: number, steer: number) {
    const w = clamp(0.85 + 0.28 * Math.sin(t * 0.31 + this.ph) + 0.2 * Math.sin(t * 0.83 + this.ph * 2) + 0.08 * Math.sin(t * 2.9));
    this.tight = w;
    if (this.up) {
      this.len = clamp(this.len + (pull < 0 ? 5.5 * w : pull > 0 ? -3.6 : 0) * dt, 5, MAXL);
      const goal = clamp(0.12 + 0.95 * (w - 0.3) + (pull > 0 ? 0.42 : pull < 0 ? -0.22 : 0) - Math.abs(this.az) * 0.25, 0.02, 1.2);
      this.el += (goal - this.el) * (1 - Math.exp(-(goal > this.el ? 0.62 : 0.42) * dt));
      this.va += (steer * 0.55 - this.az * 0.35 + 0.12 * Math.sin(t * 0.7 + this.ph)) * dt;
      this.va *= Math.exp(-1.1 * dt);
      this.az = clamp(this.az + this.va * dt, -1, 1);
    }
    const y = DOWN + this.az,
      c = Math.cos(this.el),
      wob = this.up ? 1 : 0;
    this.at.set(
      hand.x + Math.sin(y) * c * this.len,
      hand.y + Math.sin(this.el) * this.len + 0.18 * wob * Math.sin(t * 3.1 + this.ph),
      hand.z + Math.cos(y) * c * this.len,
    );
    if (this.at.y < ground + 0.3) this.at.y = ground + 0.3;
    const b = this.body;
    b.position.copy(this.at);
    _a.copy(hand).sub(this.at).normalize();
    _b.set(0, 1, 0)
      .addScaledVector(V(Math.sin(y), 0, Math.cos(y)), -0.5)
      .normalize();
    _c.crossVectors(_b, _a).normalize();
    _b.crossVectors(_a, _c);
    _m.makeBasis(_c, _b, _a);
    b.quaternion.setFromRotationMatrix(_m);
    b.rotateZ(-this.va * 1.6 + 0.12 * wob * Math.sin(t * 2.3 + this.ph));
    b.rotateX(0.35);
    const p = this.line.geometry.attributes.position as THREE.BufferAttribute,
      sag = this.len * (0.035 + 0.07 * (1 - w));
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG;
      p.setXYZ(
        i,
        hand.x + (this.at.x - hand.x) * u,
        Math.max(ground + 0.02, hand.y + (this.at.y - hand.y) * u - sag * 4 * u * (1 - u) * 0.5),
        hand.z + (this.at.z - hand.z) * u,
      );
    }
    p.needsUpdate = true;
    // The tail streams downwind.
    const q = this.tail.geometry.attributes.position as THREE.BufferAttribute,
      e = _a.set(0, -0.62, 0).applyQuaternion(b.quaternion).add(this.at);
    let x = e.x,
      yy = e.y,
      z = e.z;
    for (let i = 0; i <= TAIL; i++) {
      const k = i * 0.17,
        s = Math.sin(t * 6 - i * 0.7 + this.ph) * 0.05 * Math.min(1, i / 4),
        W = 0.035;
      q.setXYZ(i * 2, x + s, yy + W, z);
      q.setXYZ(i * 2 + 1, x + s, yy - W, z);
      void k;
      x += Math.sin(DOWN + 0.3) * 0.17 * w * wob;
      z += Math.cos(DOWN + 0.3) * 0.17 * w * wob;
      yy = Math.max(ground + 0.05, yy - 0.17 * (1.15 - 0.75 * w));
    }
    q.needsUpdate = true;
    this.trail.length = 0;
  }
}
/** Fly a paper kite with the children on the open plateau. No cutting of strings here, only height. */
export class KiteFly extends Act {
  sight = 999;
  info: Info = {
    id: 'kite',
    title: 'Fly a kite',
    dari: 'گدی‌پران‌بازی',
    icon: 'kite',
    note: ['Best with the afternoon wind on the plateau. How high can you get?', 'با باد بعد از چاشت سر تپه خوب است. چقدر بلند برده می‌توانی؟'],
    hours: [8, 19],
  };
  r = 2.6;
  room: [number, number] = [7, 0];
  private mine: Kite | null = null;
  private other: Kite | null = null;
  private boy = new THREE.Vector3();
  private phase: 'ready' | 'throw' | 'fly' = 'ready';
  private t = 0;
  private best = 0;
  private reel: THREE.Object3D | null = null;
  private hand = new THREE.Vector3();
  private pull = 0;
  private stroke = 0;
  private spin = 0;
  private air = 0;
  private praised = 0;
  private open: Spot | null = null;
  /** The nearest bare ground to the old plateau: no crops, water, houses or trees in a few metres. */
  find(): Spot {
    if (this.open) return this.open;
    const w = this.g.world,
      X0 = 148,
      Z0 = 388,
      near = w.buildings.filter((b) => Math.hypot(b.p[0] - X0, b.p[1] - Z0) < 190),
      trees: number[] = [];
    for (let k = 0; k < w.trees.length; k += 6) if (Math.hypot(w.trees[k] - X0, w.trees[k + 2] - Z0) < 180) trees.push(w.trees[k], w.trees[k + 2]);
    const y0 = (x: number, z: number) => w.heightAt(x, z);
    const good = (x: number, z: number) => {
      const r = w.nearestRoad(x, z, 14);
      if (r && r.dist < r.road.w / 2 + 3) return false;
      for (let i = 0; i < 9; i++) {
        const q = i ? 6 : 0,
          X = x + Math.sin(i * 0.785) * q,
          Z = z + Math.cos(i * 0.785) * q;
        if (w.fieldAt(X, Z) > 0.3 || w.wetAt(X, Z) > 0.2 || Math.abs(y0(X, Z) - y0(x, z)) > 1.2) return false;
      }
      for (const b of near) for (let i = 0; i < b.p.length; i += 2) if (Math.hypot(b.p[i] - x, b.p[i + 1] - z) < 13) return false;
      for (let i = 0; i < trees.length; i += 2) if (Math.hypot(trees[i] - x, trees[i + 1] - z) < 8) return false;
      return true;
    };
    let x = X0,
      z = Z0;
    search: for (let r = 0; r < 160; r += 5)
      for (let i = 0; i < 20; i++) {
        const a = i * 0.314 + r;
        if (good(X0 + Math.sin(a) * r, Z0 + Math.cos(a) * r)) {
          x = X0 + Math.sin(a) * r;
          z = Z0 + Math.cos(a) * r;
          break search;
        }
      }
    return (this.open = { x, z, y: y0(x, z), yaw: DOWN });
  }
  label(): Pair {
    return ['Fly a kite', 'گدی‌پران بپران'];
  }
  build(root: THREE.Group) {
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    root.updateMatrixWorld(true);
    this.mine = new Kite(root, ['#f3ead2', '#1f8a8c', '#e07a1f'], 0);
    this.other = new Kite(root, ['#d9472b', '#f1c24a', '#f7f0de'], 2.1);
    this.other.up = true;
    this.other.len = 42;
    this.other.el = 0.8;
    this.other.az = 0.45;
    const r = (this.reel = new THREE.Group()),
      M = mats();
    mesh(rod(0.045, 0.16, 16).rotateZ(Math.PI / 2), std(0xefe6d0, 0.9), 0, 0, 0, r);
    for (const s of [-1, 1]) mesh(rod(0.07, 0.012, 18).rotateZ(Math.PI / 2), M.wood, s * 0.085, 0, 0, r);
    mesh(rod(0.012, 0.36, 8).rotateZ(Math.PI / 2), M.wood, 0, 0, 0, r);
    root.add(r);
    this.rest();
    const b = this.person('boy', 'Boy with a kite', 3.4, 0.9, 0.15);
    b.brain = () => {
      b.ts = 0;
    };
    const h = new Hands();
    b.act = (R, dt) => {
      const s = 0.5 + 0.5 * Math.sin(this.g.time * 1.7);
      R.lookPitch = 0.5;
      h.body(1, V(-0.08, 1.02 - 0.16 * s, 0.34), { f: V(0.3, 0.5, 0.8), n: V(0.8, -0.4, 0), grip: 0.85 });
      h.body(0, V(0.16, 0.82, 0.24), { f: V(-0.4, 0, 0.9), n: V(-0.4, 0.9, 0), grip: 0.7 });
      h.look = 0.5;
      h.apply(R, dt);
      R.root.localToWorld(R.palm(1, this.boy));
    };
    const o = this.w(3.4, 1.1, 1.2);
    this.boy.copy(o);
    const c = this.person('boy', 'Boy', -2.6, 1.9, -0.6);
    c.brain = () => {
      c.ts = 0;
    };
  }
  private rest() {
    const p = this.w(0.45, 0.07, 0.4);
    this.reel?.position.copy(p);
    this.reel?.rotation.set(0, this.spot.yaw, 0);
    const k = this.mine;
    if (k) {
      k.up = false;
      k.len = 1.6;
      k.el = 0;
      k.az = 0;
      k.va = 0;
    }
    this.hand.copy(p);
  }
  begin() {
    this.phase = 'ready';
    this.t = 0;
    this.best = 0;
    this.air = 0;
    this.praised = 0;
    const c = this.g.player.camera;
    c.yaw = this.spot.yaw;
    c.pitch = 0.1;
    void this.g.ui.say(
      'Boy with a kite',
      ['Pull the string when the wind is weak. Let it out when the wind is strong.', 'باد که کم شد، تار را کش کن. باد که تیز شد، تار بده.'],
      undefined,
      4,
    );
  }
  idle(dt: number, d: number) {
    if (d < 130) this.fly(dt, false);
  }
  private fly(dt: number, me: boolean) {
    const t = this.g.time,
      y = this.spot.y;
    this.other?.update(dt, t, this.boy, y, Math.sin(t * 0.23) > 0.55 ? 1 : Math.sin(t * 0.17) < -0.75 ? -0.3 : 0, Math.sin(t * 0.4));
    if (this.other && this.other.len < 34) this.other.len = 34;
    if (this.other && this.other.el < 0.4) this.other.el = 0.4;
    const i = this.g.input,
      st = me ? (i.down('KeyA') || i.down('ArrowLeft') ? 1 : 0) - (i.down('KeyD') || i.down('ArrowRight') ? 1 : 0) : 0;
    if (this.mine && (me || !this.mine.up)) this.mine.update(dt, t, this.hand, y, this.pull, st);
  }
  tick(dt: number) {
    const i = this.g.input,
      k = this.mine;
    if (!k) return;
    this.t += dt;
    const out = i.down('KeyW') || i.down('ArrowUp'),
      inn = i.down('KeyS') || i.down('ArrowDown');
    this.pull = this.phase === 'fly' ? (inn ? 1 : out ? -1 : 0) : 0;
    if (this.pull > 0) {
      this.stroke = (this.stroke + dt * 1.7) % 1;
    } else this.stroke *= 1 - Math.min(1, dt * 6);
    if (this.pull < 0) this.spin += dt * 16;
    this.hum('reel', this.pull < 0 ? 0.5 : this.pull > 0 ? 0.35 : 0, undefined, this.pull < 0 ? 1.2 : 0.8);
    this.hum('kite', k.up ? 0.3 + 0.5 * k.tight : 0, k.at, 0.8 + 0.5 * k.tight, 6);
    if (this.phase === 'ready' && i.pressed('KeyE')) {
      this.phase = 'throw';
      this.t = 0;
    }
    if (this.phase === 'throw' && this.t > 0.55 && !k.up) {
      k.up = true;
      k.len = 7;
      k.el = 0.25;
      k.az = 0;
      this.g.audio.play('swing', { vol: 0.5, rate: 0.8 });
    }
    if (this.phase === 'throw' && this.t > 1) this.phase = 'fly';
    this.fly(dt, true);
    const high = k.at.y - this.spot.y;
    if (this.phase === 'fly') {
      this.air += dt;
      this.best = Math.max(this.best, high);
      this.L.rest(dt * 0.12);
      if (high < 0.55) {
        k.up = false;
        k.len = 3;
        k.el = 0;
        this.phase = 'ready';
        void this.g.ui.say('Boy', ['It fell down! Throw it up again.', 'افتاد! باز بالا بیندازش.'], undefined, 2.2);
      }
      for (const h of [30, 50, 70])
        if (high > h && this.praised < h) {
          this.praised = h;
          void this.g.ui.say(
            'Boy with a kite',
            h === 30
              ? ['It is higher than the poplars!', 'از سفیدارها هم بالاتر رفت!']
              : h === 50
                ? ['So high! You can see Kabul from up there!', 'چقدر بالا! از آنجا کابل معلوم می‌شود!']
                : ['Nobody has ever flown it that high!', 'تا حالی هیچ کس اینقدر بالا نبرده بود!'],
            undefined,
            2.6,
          );
          if (h === 30) {
            this.L.friend('The kite boys', 1);
          }
        }
      const c = this.g.player.camera,
        y = Math.atan2(k.at.x - this.g.player.position.x, k.at.z - this.g.player.position.z),
        e = 1 - Math.exp(-1.6 * dt);
      if (!i.mouse.dx && !i.mouse.dy) {
        c.yaw += Math.atan2(Math.sin(y - c.yaw), Math.cos(y - c.yaw)) * e;
        c.pitch += (clamp(k.el * 0.62, 0.05, 0.62) - c.pitch) * e;
      }
    }
    this.at = { x: 0, z: 0, yaw: this.phase === 'fly' ? k.az : 0 };
    this.L.ui.panel(
      this.phase === 'fly'
        ? {
            title: ['Fly a kite', 'گدی‌پران'],
            note: [
              `${Math.round(high)} m high, best ${Math.round(this.best)} m`,
              `${digits(Math.round(high))} متر بلند، بلندترینت ${digits(Math.round(this.best))} متر`,
            ],
            keys: [
              ['W', ['Let the string out', 'تار را ایلا کن']],
              ['S', ['Pull it in, it climbs', 'تار را کش کن، بالا می‌رود']],
              ['A D', ['Steer', 'دور بده']],
              ['X', ['Stop', 'بس کن']],
            ],
            gauge: { t: ['Wind', 'باد'], lo: 0.6, hi: 1 },
          }
        : {
            title: ['Fly a kite', 'گدی‌پران'],
            note: this.best ? [`Best ${Math.round(this.best)} m`, `بلندترینت ${digits(Math.round(this.best))} متر`] : ['The wind is good', 'باد خوب است'],
            main: this.phase === 'ready' ? ['E', ['Throw it into the wind', 'طرف باد بیندازش']] : undefined,
            keys: [['X', ['Stop', 'بس کن']]],
          },
      k.tight,
    );
  }
  pose(_r: Rig, h: Hands) {
    const k = this.mine;
    if (!k) return;
    h.look = this.phase === 'fly' ? clamp(k.el * 0.8, 0, 0.6) : 0.05;
    h.body(0, V(0.13, 0.98, 0.27), { f: V(-0.8, 0, 0.5), n: V(0, 0.4, -0.9), grip: 0.9 });
    if (this.phase === 'throw') {
      const u = ease(this.t / 0.5),
        b = ease((this.t - 0.6) / 0.4);
      h.body(
        1,
        V(-0.2, 1.1, 0.3)
          .lerp(V(-0.12, 1.85, 0.42), u)
          .lerp(V(-0.06, 1.28, 0.42), b),
        { f: V(0, 0.8, 0.6), n: V(0, -0.5, 0.8), grip: 0.6 },
      );
      return;
    }
    const s = this.stroke < 0.55 ? ease(this.stroke / 0.55) : 1 - ease((this.stroke - 0.55) / 0.45);
    h.body(1, V(-0.05, 1.34 - 0.34 * s, 0.44 - 0.16 * s), { f: V(0.45, 0.45, 0.7), n: V(0.75, -0.5, 0), grip: this.stroke > 0.55 ? 0.45 : 0.9, quick: 22 });
  }
  posed(r: Rig) {
    palmAt(r, 1, this.hand);
    if (this.reel) {
      palmAt(r, 0, this.reel.position);
      this.reel.rotation.set(0, this.L.hero.yaw, 0);
      this.reel.rotateX(this.spin);
      this.reel.position.y += 0.02;
    }
  }
  end() {
    this.hush();
    this.at = null;
    this.pull = 0;
    if (this.air > 5) {
      this.L.done('kite', Math.round(this.best));
      this.g.ui.toast(['Kite', 'گدی‌پران'], [`Your best is ${Math.round(this.best)} m.`, `بلندترینت ${digits(Math.round(this.best))} متر است.`]);
    }
    this.rest();
  }
  hide() {
    this.mine = this.other = null;
    this.reel = null;
    super.hide();
  }
}
