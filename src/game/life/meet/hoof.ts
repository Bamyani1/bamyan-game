import type { Pair } from '../../../core/read';
import * as THREE from 'three';
import { shape, type Shape } from '../../../actors/animals';
import type { Rig } from '../../../actors/rig';
import type { Spot } from '../../kit';
import type { Info } from '../act';
import { Hands, V, clamp, ease } from '../hands';
import { drop } from '../things';
import { Meet } from './meet';
/** Pulls until the stone is out, and how still she must stand for one. */
const PULLS = 4,
  STILL = 0.36;
/** A ewe with a stone in her hoof on the way through Kakrak: calm her, then pull in the quiet moments. */
export class Hoof extends Meet {
  info: Info = {
    id: 'hoof',
    title: 'A stone in the hoof',
    dari: 'سنگ در سم',
    icon: 'sheep',
    note: ['A shepherd in the Kakrak valley needs another pair of hands.', 'یک چوپان در دره ککرک دو دست دیگر کار دارد.'],
    hours: [6.5, 18.5],
  };
  r = 2.6;
  room: [number, number] = [2.4, 0.9];
  pulls = 0;
  fear = 0.8;
  private pull = -1;
  private shy = 0;
  private t = 0;
  private ewe: THREE.Group | null = null;
  private s: Shape | null = null;
  private done_ = false;
  private kick = 0;
  private place: Spot | null = null;
  find(): Spot {
    if (this.place) return this.place;
    const w = this.g.world,
      x = 2620,
      z = 1450;
    if (!w.known(x, z)) return { x, z, y: w.heightAt(x, z), yaw: 0 };
    const rd = w.nearestRoad(x, z, 500, 3),
      k = rd?.k ?? 0,
      p = rd?.road.p;
    return (this.place = this.L.clearing('hoof', p ? p[k] + 6 : x, p ? p[k + 2] + 6 : z));
  }
  label(): Pair {
    return this.mem.n ? ['Help the shepherd again', 'باز با چوپان کمک کن'] : ['Help the shepherd', 'با چوپان کمک کن'];
  }
  build() {
    this.done_ = false;
    this.pulls = 0;
    const m = this.person('man_c', 'The shepherd', 0.75, 1.05, -1.9, 'squat', 103);
    m.brain = () => {
      m.ts = 0;
    };
    const g = (this.ewe = new THREE.Group());
    const p = this.w(0.1, 0, 1.02);
    g.position.set(p.x, this.g.world.heightAt(p.x, p.z), p.z);
    g.rotation.y = this.spot.yaw + 1.45;
    this.g.scene.add(g);
    void shape(this.g, 'sheep').then((s) => {
      if (!this.ewe) return;
      this.s = s;
      g.add(s.root);
      this.g.engine.adopt(g);
      s.acts.idle?.play();
    });
  }
  begin() {
    this.at = { x: 0, z: 0.12, yaw: 0 };
    this.pulls = 0;
    this.fear = 0.85;
    this.pull = -1;
    this.t = 0;
    this.shy = 1.5;
    this.look(
      [
        [-1.7, 1.45, -0.7],
        [1.8, 1.5, -0.7],
        [0, 1.9, -1.6],
      ],
      [0.1, 0.45, 0.8],
      46,
    );
    void this.g.ui.say(
      'The shepherd',
      this.mem.n
        ? ["It's you! This time her sister has a stone in her hoof.", 'تو استی! این بار در پای خواهرش سنگ مانده.']
        : ['She has a stone in her hoof. Stroke her until she stands still, then pull it out.', 'در پایش سنگ مانده. نوازشش کن تا آرام شود، باز سنگ را بکش.'],
      undefined,
      4.6,
    );
  }
  tick(dt: number) {
    const g = this.g,
      i = g.input,
      calm = i.down('KeyQ') && this.pull < 0;
    this.t += dt;
    this.kick = Math.max(0, this.kick - dt * 1.8);
    this.shy -= dt;
    if (this.shy < 0) {
      this.shy = 1.8 + Math.random() * 2.4;
      if (!calm || Math.random() < 0.35) {
        this.fear += 0.22 + Math.random() * 0.2;
      }
    }
    this.fear = clamp(this.fear + (calm ? -0.42 : 0.045) * dt);
    if (this.s?.mixer) this.s.mixer.update(dt * (0.6 + this.fear * 2));
    if (this.ewe) {
      this.ewe.rotation.z = Math.sin(this.t * 23) * 0.05 * this.kick;
      this.ewe.rotation.x = Math.sin(this.t * 17) * 0.02 * this.fear;
    }
    if (this.pull >= 0) {
      const o = this.pull;
      this.pull += dt / 0.8;
      if (o < 0.55 && this.pull >= 0.55) {
        if (this.fear < STILL) {
          this.pulls++;
          g.audio.play('dough_pat', { pos: this.w(0, 0.3, 0.8), vol: 0.5 });
          this.fear = clamp(this.fear + 0.3);
          if (this.pulls === 2)
            void g.ui.say('The shepherd', ['The stone is moving! Good, keep her calm.', 'سنگ شور خورد! خوب است، آرام نگاهش کن.'], undefined, 2.4);
        } else {
          this.kick = 1;
          this.pulls = Math.max(0, this.pulls - 1);
          this.fear = 1;
          g.audio.play('sheep', { pos: this.w(0, 0.6, 1), vol: 1 });
          void g.ui.say('The shepherd', ['Not now! Stroke her first, then pull.', 'حالا نی! اول نوازشش کن، باز بکش.'], undefined, 2);
        }
      }
      if (this.pull >= 1) {
        this.pull = -1;
        if (this.pulls >= PULLS) {
          this.finish();
          return;
        }
      }
    } else if (i.pressed('KeyE')) this.pull = 0;
    this.L.ui.panel(
      {
        title: [this.info.title, this.info.dari],
        note: [
          `The stone is ${['stuck fast', 'a little loose', 'loose', 'almost out', 'out'][this.pulls]}`,
          `سنگ ${['سخت بند است', 'کمی سست شد', 'سست است', 'نزدیک است برآید', 'برآمد'][this.pulls]}`,
        ],
        main: ['E', ['Pull', 'کش کن']],
        keys: [
          ['Q', ['Hold to stroke her', 'بگیر و نوازشش کن']],
          ['X', ['Leave', 'برو']],
        ],
        gauge: { t: ['How restless she is', 'چقدر ناآرام است'], lo: 0, hi: STILL },
      },
      this.fear,
    );
  }
  private finish() {
    const n = this.mem.n;
    this.done_ = true;
    this.remember();
    this.L.friend('The shepherd of Kakrak', 1);
    this.g.audio.play('sherd', { pos: this.w(0, 0.2, 0.7), vol: 0.5 });
    this.L.put('qurut', n ? 2 : 1);
    this.g.ui.toast(['Qurut', 'قروت'], ['Dried yoghurt. It is in your bag.', 'در خریطه‌ات است.']);
    void this.g.ui.say(
      'The shepherd',
      ["Such a small stone! God bless you. Take this qurut, it's made from her milk.", 'چی سنگ خردی! خیر ببینی. این قروت را بگیر، از شیر خودش است.'],
      undefined,
      4.6,
    );
    this.L.stop();
  }
  idle(dt: number, d: number) {
    if (d > 60) return;
    this.t += dt;
    this.s?.mixer?.update(dt * 0.8);
    if (this.ewe) this.ewe.rotation.z *= 0.9;
  }
  pose(_r: Rig, h: Hands) {
    h.crouch(0.8);
    h.bend(0.35);
    h.look = -0.45;
    const u = this.pull < 0 ? 0 : this.pull,
      k = ease(u / 0.35) * (1 - ease((u - 0.6) / 0.4)),
      st = this.g.input.down('KeyQ') ? Math.sin(this.t * 3.2) * 0.13 : 0;
    h.world(0, this.w(0.34 + st, 0.74, 0.86), { f: V(-0.4, 0, 0.9), n: V(0, -1, 0), grip: 0.15, quick: 14 });
    h.world(1, this.w(-0.28, 0.2 + 0.05 * k, 0.8 - 0.16 * k), { f: V(0.2, -0.5, 0.85), n: V(0.3, -0.7, -0.4), grip: 0.7, quick: 22 });
  }
  hide() {
    if (this.ewe) {
      this.ewe.removeFromParent();
      drop(this.ewe);
    }
    this.ewe = null;
    this.s = null;
    void this.done_;
    super.hide();
  }
}
