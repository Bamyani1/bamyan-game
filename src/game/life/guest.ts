import { digits, type Pair } from '../../core/read';
import * as THREE from 'three';
import type { Rig } from '../../actors/rig';
import type { Indoors } from '../../actors/indoors';
import type { Spot } from '../kit';
import type { Info } from './act';
import type { Life } from './index';
import { Hands, V, ease } from './hands';
import { Sit } from './quiet';
import { item } from './things';
/** A cushion that stays free for the player in a room one can walk into: sit down with the family or the other guests, drink tea, let an hour go by. */
export class Cushion extends Sit {
  small = true;
  r = 1.5;
  room: [number, number] = [0.01, 0];
  sight = 30;
  within = 40;
  private cup: THREE.Object3D | null = null;
  private sip = -1;
  private n = 0;
  private public: boolean;
  private left = false;
  constructor(
    L: Life,
    private group: string,
  ) {
    super(L);
    this.root = null;
    this.public = group.startsWith('teahouse');
    this.info = {
      id: 'cushion_' + group,
      title: this.public ? 'The tea house' : 'A place on the cushions',
      dari: '',
      icon: 'tea',
      note: ['Sit down, drink tea, listen.', 'بشین، چای بنوش، گوش کن.'],
    };
  }
  private get rooms() {
    return (this.g.npcs as unknown as { ambient: { indoors: Indoors } }).ambient.indoors;
  }
  private get own() {
    return /^walk(4_|0_-329_-299)/.test(this.group);
  }
  get absent() {
    return this.rooms.abed(this.group) || !this.rooms.chair(this.group) || (this.group === 'walk0_-329_-299' && !this.L.save.own?.home);
  }
  find(): Spot {
    const s = this.rooms.chair(this.group);
    return s ? { x: s[2], y: s[3], z: s[4], yaw: s[5] } : { x: 0, y: 0, z: 0, yaw: 0 };
  }
  /** Tea is there when somebody is at home to pour it, or in his own house. */
  private get tea() {
    return this.own || this.rooms.home(this.group);
  }
  label(): Pair {
    return this.tea
      ? this.public
        ? ['Sit down for tea, 10 afghani', 'برای چای بشین، ۱۰ افغانی']
        : ['Sit down for tea', 'برای چای بشین']
      : ['Sit down', 'بشین'];
  }
  build() {}
  /** others may pass and sit close by */ clear() {}
  begin() {
    super.begin();
    this.sip = -1;
    this.n = 0;
    this.left = false;
    if (this.public && this.tea && !this.L.spend(10))
      void this.g.ui.say('The tea house man', ['No money? Never mind, sit down. Pay next time.', 'پیسه نداری؟ خیر است، بشین. دفعه دیگر بده.'], undefined, 2.6);
    if (!this.cup) {
      this.cup = item('tea');
      this.g.scene.add(this.cup);
      this.g.engine.adopt(this.cup);
    }
    this.cup.visible = this.tea;
    if (this.tea) this.g.audio.play('pour', { vol: 0.7 });
    this.look(
      [
        [1.7, 1.15, 1.6],
        [-1.7, 1.15, 1.6],
        [0.9, 1.3, 1.9],
        [-0.9, 1.3, 1.9],
        [0, 1.4, 1.7],
      ],
      [0, 0.55, 0.15],
      58,
    );
  }
  tick(dt: number) {
    const busy = this.flow(),
      i = this.g.input;
    if (this.sip >= 0) {
      const o = this.sip;
      this.sip += dt / 3;
      if (o < 0.35 && this.sip >= 0.35) {
        this.g.audio.play('sip', { pos: this.g.player.position, vol: 0.8 });
        this.L.rest(4);
        this.g.player.heal(6);
        this.n++;
      }
      if (this.sip >= 1) this.sip = -1;
    }
    if (!busy) {
      this.L.rest(dt * 0.35);
      this.g.player.heal(dt * 2);
      if (i.pressed('KeyE')) {
        if (this.tea && this.sip < 0) this.sip = 0;
        else if (!this.tea) this.pass(1, 20);
      } else if (i.pressed('KeyQ')) this.pass(1, 20);
    }
    this.L.ui.panel({
      title: [this.info.title, this.info.dari],
      note:
        this.n > 2
          ? ['They always fill your glass again.', 'گیلاست را هر بار باز پر می‌کنند.']
          : [`Energy ${Math.round(this.L.energy)} of 100`, `زور ${digits(Math.round(this.L.energy))} از ۱۰۰`],
      main: busy ? undefined : this.tea ? ['E', ['Drink tea', 'چای بنوش']] : ['E', ['Rest for an hour', 'یک ساعت دم بگیر']],
      keys:
        this.tea && !busy
          ? [
              ['Q', ['Rest for an hour', 'یک ساعت دم بگیر']],
              ['X', ['Get up', 'بخیز']],
            ]
          : [['X', ['Get up', 'بخیز']]],
    });
  }
  pose(r: Rig, h: Hands) {
    if (!this.cup?.visible) return;
    const u = this.sip,
      k = u < 0 ? 0 : ease(u < 0.3 ? u / 0.3 : u < 0.6 ? 1 : 1 - (u - 0.6) / 0.35),
      e = r.local('Head', _v),
      a = V(-0.13, e.y - 0.44, e.z + 0.28).lerp(V(-0.025, e.y - 0.035, e.z + 0.17), k);
    h.body(1, a, { f: V(0.75, 0.1, 0.65 - 0.4 * k), n: V(0.45, 0.05, -0.85), grip: 0.62 });
    h.body(0, V(0.13, e.y - 0.52, e.z + 0.24), { f: V(-0.6, -0.1, 0.8), n: V(0, 1, 0), grip: 0.25 });
    this.left = true;
  }
  posed(r: Rig) {
    const c = this.cup;
    if (!c?.visible || !this.left) return;
    const p = r.palm(1, _v),
      k = this.sip < 0 ? 0 : 1;
    p.x += 0.025;
    p.y -= 0.02;
    p.z += 0.035;
    r.root.localToWorld(p);
    c.position.copy(p);
    r.root.getWorldQuaternion(c.quaternion);
    if (k) c.rotateX(-0.7 * ease(Math.sin(Math.min(1, this.sip / 0.95) * Math.PI)));
  }
  end() {
    super.end();
    if (this.cup) this.cup.visible = false;
  }
  hide() {
    this.cup?.removeFromParent();
    this.cup = null;
    super.hide();
  }
}
const _v = new THREE.Vector3();
/** One in every room with cushions. */
export const cushions = (L: Life) =>
  [...new Set((L.g.world.seats ?? []).filter((s) => s[1] === 'living' || s[1] === 'guest').map((s) => s[0]))].map((n) => new Cushion(L, n));
