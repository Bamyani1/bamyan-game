import type { Pair } from '../../../core/read';
import * as THREE from 'three';
import type { Vehicle } from '../../../core/types';
import type { Rig } from '../../../actors/rig';
import type { Spot } from '../../kit';
import type { Info } from '../act';
import { Hands, V, clamp, ease } from '../hands';
import { Puffs, share } from '../things';
import { Meet } from './meet';
/** Two places beside the main road, away from the other meetings. */
const AT: [number, number][] = [
    [9420, 1040],
    [6830, 560],
  ],
  COOL = 0.3;
type Car = Vehicle & { model: { box: THREE.Box3 } };
/** A minivan whose engine boils on the way up the valley. Who opens it too early gets a shower; who waits gets a lift. The driver remembers: the next time he stops by himself. */
export class Steam extends Meet {
  info: Info = {
    id: 'steam',
    title: 'The engine boils',
    dari: 'ماشین موتر جوش آمده',
    icon: 'van',
    note: ['Steam comes out of a minivan beside the road.', 'از یک مینی‌بس لب سرک بخار می‌برآید.'],
    hours: [7, 18.5],
  };
  r = 2.6;
  room: [number, number] = [2, 1];
  sight = 150;
  within = 170;
  mode: 'wait' | 'open' | 'pour' | 'lift' = 'wait';
  heat = 1;
  water = 0;
  private t = 0;
  private burst = 0;
  private car: Car | null = null;
  private jug: THREE.Object3D | null = null;
  private puffs: Puffs | null = null;
  private jet: Puffs | null = null;
  private going = false;
  private friend_ = false;
  private burned = 0;
  /** He stands at the nose of the van and looks at it. */
  find(): Spot {
    const n = this.mem.n % 2,
      w = this.g.world,
      [x0, z0] = AT[n],
      r = w.known(x0, z0) ? w.nearestRoad(x0, z0, 300, 6) : null,
      x = r ? r.road.p[r.k] : x0,
      z = r ? r.road.p[r.k + 2] : z0,
      s = this.L.stand('steam' + n, x, z);
    this.friend_ = n === 1;
    if (!w.known(x, z)) return s;
    const a = s.yaw + Math.PI / 2,
      X = s.x + Math.sin(s.yaw) * 0.5 + Math.sin(a) * 3.1,
      Z = s.z + Math.cos(s.yaw) * 0.5 + Math.cos(a) * 3.1;
    w.clear.push([X, Z, 2.2], [X - Math.sin(a) * 3.1, Z - Math.cos(a) * 3.1, 2.6]);
    return { x: X, z: Z, y: w.heightAt(X, Z), yaw: a + Math.PI };
  }
  label(): Pair {
    return this.friend_ ? ['Greet the minivan driver', 'به دریور مینی‌بس سلام بده'] : ['Look what is wrong', 'ببین چی خراب است'];
  }
  build(root: THREE.Group) {
    this.mode = this.friend_ ? 'lift' : 'wait';
    this.heat = 1;
    this.water = 0;
    this.going = false;
    const c = this.w(0, 0, 3.1);
    this.g.vehicles.keepClear(c.x, c.z, 6);
    this.car = this.g.vehicles.spawn('van', {
      x: c.x,
      z: c.z,
      yaw: this.spot.yaw + Math.PI,
      story: true,
      locked: true,
      color: 0x8fa9b8,
      id: 'steam-van',
    }) as Car; /* nobody sits in it, he stands beside it */
    const d = this.person('man_c', 'The minivan driver', 1.05, 0.55, -2.2, undefined, 107);
    d.brain = () => {
      d.ts = 0;
    };
    if (!this.friend_) {
      const a = this.person('elder_man', 'A passenger', 2.3, 3.2, -1.2, 'sit_ground', 108),
        b = this.person('woman_b', 'A passenger', 2.5, 4.3, -1.5, undefined, 102);
      a.brain = () => {
        a.ts = 0;
      };
      b.brain = () => {
        b.ts = 0;
      };
    }
    this.puffs = new Puffs(12, 0xeef0f0, 0.75, 1.5, 1.5, 0.5);
    this.puffs.o.position.set(0, 0.95, 0.72);
    this.jet = new Puffs(14, 0xffffff, 1.1, 1.5, 0.8, 0.85);
    this.jet.o.position.set(0, 0.95, 0.6);
    root.add(this.puffs.o, this.jet.o);
    void this.g.assets.instance('props/jerrycan.glb').then((o) => {
      if (!this.root || !o) return;
      share(o);
      this.jug = o;
      o.position.set(-0.75, 0, 0.35);
      o.rotation.y = 0.6;
      this.root.add(o);
      this.g.engine.adopt(o);
    });
  }
  begin() {
    this.at = { x: 0, z: 0, yaw: 0 };
    this.t = 0;
    this.burst = 0;
    this.burned = 0;
    this.look(
      [
        [-1.9, 1.75, -1.5],
        [1.9, 1.75, -1.5],
        [0, 2, -2.3],
      ],
      [0.15, 0.9, 1.2],
      50,
    );
    if (this.friend_)
      void this.g.ui.say(
        'The minivan driver',
        [
          'My friend! The engine is fine today, and there is a free seat. Where do you want to go?',
          'رفیق! امروز ماشین جور است و یک چوکی خالی دارم. کجا می‌روی؟',
        ],
        undefined,
        4.2,
      );
    else {
      this.heat = 1;
      this.mode = 'wait';
      void this.g.ui.say(
        'The minivan driver',
        this.mem.n
          ? ['Yes, it is boiling again. You know what to do.', 'بلی، باز جوش آمده. تو خو می‌فهمی چی کنی.']
          : [
              'The engine is boiling. Twelve people, two sheep and a cupboard were too much. There is water in the can. Open the cap, quickly!',
              'ماشین جوش آمده. دوازده نفر، دو گوسفند و یک الماری زیاد بود. در بوشکه آب است. سرش را زود باز کن!',
            ],
        undefined,
        5,
      );
    }
  }
  tick(dt: number) {
    const g = this.g,
      i = g.input,
      press = i.pressed('KeyE');
    this.t += dt;
    this.burst = Math.max(0, this.burst - dt);
    this.smoke(dt);
    let main: [string, Pair] | undefined,
      note: Pair | undefined,
      keys: [string, Pair][] = [['X', ['Leave', 'برو']]],
      gauge: { t: Pair; lo: number; hi: number } | undefined,
      v = 0;
    if (this.going) return;
    if (this.mode === 'wait') {
      this.heat = clamp(this.heat - dt * 0.062);
      v = this.heat;
      gauge = { t: ['Heat of the engine', 'گرمی ماشین'], lo: 0, hi: COOL };
      main = ['E', ['Open the cap', 'سرپوش را باز کن']];
      note =
        this.heat > COOL ? ['It hisses. Under the cap the water still boils', 'خش‌خش می‌کند. آب زیر سرپوش هنوز می‌جوشد'] : ['It is quiet now', 'حالا آرام است'];
      if (press && this.t > 0.8 && this.burst <= 0) {
        if (this.heat > COOL) {
          this.burst = 1.4;
          this.burned++;
          this.heat = Math.min(1, this.heat + 0.25);
          g.audio.play('steam', { pos: this.w(0, 1, 0.7), vol: 1 });
          void g.ui.say(
            'The minivan driver',
            this.burned > 1
              ? ['It is still too hot! We have to wait longer.', 'هنوز بسیار گرم است! باید زیادتر صبر کنیم.']
              : ['Careful, it is hot! Let it cool down first.', 'هوش کن، داغ است! بمان که اول سرد شود.'],
            undefined,
            3,
          );
        } else {
          this.mode = 'open';
          this.t = 0;
          g.audio.play('steam', { pos: this.w(0, 1, 0.7), vol: 0.25, rate: 1.4 });
        }
      }
    } else if (this.mode === 'open') {
      if (this.t > 0.9) {
        this.mode = 'pour';
        this.t = 0;
      }
    } else if (this.mode === 'pour') {
      const on = i.down('KeyE');
      if (on) this.water = clamp(this.water + dt / 4.2);
      this.hum('ditch', on ? 0.7 : 0, this.w(0, 0.9, 0.7));
      v = this.water;
      gauge = { t: ['Water in the engine', 'آب در ماشین'], lo: 0.92, hi: 1 };
      main = ['E', ['Hold to pour', 'بگیر و آب بریز']];
      note = ['Fill it up to the top', 'تا سر پرش کن'];
      if (this.water >= 1) {
        this.hush();
        this.mode = 'lift';
        this.t = 0;
        g.audio.play('starter', { pos: this.w(0, 0.8, 1.5) });
        void g.ui.say(
          'The minivan driver',
          [
            'Listen, it runs like new! God bless you. Where do you want to go? For you it is free.',
            'بشنو، مثل نو کار می‌کند! خیر ببینی. کجا می‌روی؟ از تو کرایه نمی‌گیرم.',
          ],
          undefined,
          4.6,
        );
      }
    } else {
      note = ['He takes you there for free', 'مفت می‌بردت'];
      keys = [
        ['A', ['To Bamyan', 'به بامیان']],
        ['D', ['To the Red City', 'به شهر ضحاک']],
        ['X', ['No, thank you, I will walk', 'نی، تشکر، پیاده می‌روم']],
      ];
      const a = i.pressed('KeyA'),
        b = i.pressed('KeyD');
      if ((a || b) && this.t > 0.6) {
        void this.drive(a ? 'line' : 'roadtea');
        return;
      }
    }
    this.L.ui.panel({ title: this.friend_ ? ['A seat in the minivan', 'یک چوکی در مینی‌بس'] : [this.info.title, this.info.dari], note, main, keys, gauge }, v);
  }
  /** Along with him: the picture goes dark, the valley goes by. */
  private async drive(to: string) {
    const g = this.g,
      L = this.L,
      P = L.hero,
      there = L.acts.find((a) => a.info.id === to)!;
    let q = there.spot;
    this.going = true;
    L.ui.panel(null);
    this.settle();
    await g.ui.fade(1, 0.7);
    g.audio.play('van_close');
    L.stop();
    P.setControl(false);
    P.teleport(q.x + 1.5, q.z + 1.5, q.yaw);
    const t0 = performance.now();
    while (performance.now() - t0 < 1200 || (!g.world.there(q.x, q.z) && performance.now() - t0 < 25000)) await new Promise((r) => setTimeout(r, 100));
    /* beside the road, now that it is there */ q = there.find();
    P.teleport(q.x + Math.cos(q.yaw) * 2.6, q.z - Math.sin(q.yaw) * 2.6, q.yaw);
    P.camera.yaw = q.yaw;
    g.audio.play('van_open');
    await g.ui.fade(0, 0.9);
    P.setControl(true);
    this.going = false;
    void g.ui.say(
      'The minivan driver',
      to === 'line'
        ? ['We are in Bamyan. Everybody out!', 'بامیان رسیدیم. همه پایین شوین!']
        : ['This is the Red City. Go up, it is worth it.', 'این شهر ضحاک است. بالا برو، دیدن دارد.'],
      undefined,
      3.4,
    );
  }
  private settled = false;
  private settle() {
    if (this.settled) return;
    this.settled = true;
    this.remember();
    this.L.friend('The minivan driver', 1);
  }
  private smoke(dt: number) {
    const hot = !this.friend_ && this.mode === 'wait';
    this.puffs?.update(dt, hot && this.heat > 0.12, 0.3 + 0.3 * this.heat);
    this.jet?.update(dt, this.burst > 0.3, 0.5);
    if (hot) this.hum('steam', 0.35 * this.heat, this.w(0, 0.9, 0.8));
    else this.hum('steam', 0);
  }
  idle(dt: number, d: number) {
    if (d < 90) this.smoke(dt);
  }
  pose(_r: Rig, h: Hands) {
    if (this.mode === 'pour') {
      const k = ease(this.t / 0.6);
      h.bend(0.12);
      h.look = -0.3;
      h.body(1, V(-0.05, 1.12, 0.52), { f: V(0.6 * k, 0, 0.9), n: V(0.5, -0.7, 0), grip: 0.95 });
      h.body(0, V(0.1, 0.92 + 0.12 * k, 0.4), { f: V(-0.4, 0.1, 0.9), n: V(-0.3, 1, 0), grip: 0.5 });
      return;
    }
    if (this.mode === 'open' || this.burst > 1.1) {
      h.bend(0.25);
      h.look = -0.35;
      h.body(1, V(-0.05, 0.98, 0.6), { f: V(0.2, -0.3, 0.9), n: V(0, -1, 0.2), grip: 0.7 });
      return;
    }
    if (this.burst > 0) {
      h.bend(-0.12);
      for (const s of [0, 1]) {
        const q = s ? -1 : 1;
        h.body(s, V(q * 0.14, 1.52, 0.34), { f: V(-q * 0.4, 0.9, 0.1), n: V(0, 0, 1), grip: 0.05, quick: 30 });
      }
    }
  }
  posed(r: Rig) {
    const o = this.jug;
    if (!o || !this.root) return;
    if (this.mode !== 'pour') return;
    r.palm(1, _v);
    r.root.localToWorld(_v);
    this.root.worldToLocal(_v);
    o.position.set(_v.x + 0.02, _v.y - 0.42, _v.z + 0.03);
    o.rotation.set(0.75 * ease(this.t / 0.7), 1.57, 0);
  }
  end() {
    this.hush();
    if (this.jug) {
      this.jug.position.set(-0.75, 0, 0.35);
      this.jug.rotation.set(0, 0.6, 0);
    }
    if (this.mode === 'lift') {
      this.settle();
      if (!this.going)
        void this.g.ui.say(
          'The minivan driver',
          ['As you like. When you see me next time, wave, and I will stop.', 'دلت. دفعه دیگر که مرا دیدی، دست شور بده، ایستاد می‌کنم.'],
          undefined,
          3,
        );
    }
    this.settled = false;
  }
  hide() {
    this.car?.remove();
    this.car = null;
    this.jug = null;
    this.puffs = this.jet = null;
    super.hide();
  }
}
const _v = new THREE.Vector3();
