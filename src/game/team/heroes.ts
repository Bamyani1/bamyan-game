import * as THREE from 'three';
import type { Pair } from '../../core/read';
import type { Game, V3, Vehicle } from '../../core/types';
import type { Hero } from '../../actors/player';
import { CAST } from '../../actors/cast';
import { apparel } from '../../actors/person';
import { character, dyed, Rig } from '../../actors/rig';
import { Hands } from '../life/hands';
import type { HeroId } from '../sangar/info';
import { LEADS, OLD } from '../sangar/words';
import { combat } from '../../combat';
import { minds } from '../../combat/mind';
import { Marksman, Radio, type Skill } from './skills';
import { KNOWS } from '../../ui/pick';
import { here } from '../../city';
import { leadOf } from '../lead';
/** What sets each of the four apart when he leads, and what the page before a mission says about it. */
export interface Trait {
  /** what he is, in a few words */ role: Pair;
  /** what that means in play */ can: Pair[];
  /** running tires him so many times as fast as Jan Mohsen */ tires: number;
  /** time he needs for wires, engines and other machines, 1 is normal: see `haste` */ machine: number;
  /** repairs cars with his own hands, and they last twice as long when he drives */ mends: boolean;
}
export const TRAITS: Record<HeroId, Trait> = {
  jan: {
    role: KNOWS,
    can: [['Can run a long way before he gets tired', 'دور می‌دود و زود مانده نمی‌شود']],
    tires: 1,
    machine: 1,
    mends: false,
  },
  latif: {
    role: ['Mechanic and driver', 'مستری و دریور'],
    can: [
      ['Repairs a broken car himself', 'موتر خراب را خودش ترمیم می‌کند'],
      ['A car lasts twice as long when he drives', 'وقتی او می‌راند، موتر دو برابر دوام می‌کند'],
      ['Gets tired sooner when he runs', 'در دویدن زودتر مانده می‌شود'],
    ],
    tires: 1.8,
    machine: 0.5,
    mends: true,
  },
  roya: {
    role: ['Planner and radio', 'نقشه‌کش و مخابره‌چی'],
    can: [
      ['Hears what the enemy says on the radio', 'گپ دشمن را از مخابره می‌شنود'],
      ['One false order in every fight', 'در هر جنگ یک فرمان دروغ'],
      ['Only a pistol and few bullets', 'تنها یک تفنگچه و مرمی کم دارد'],
    ],
    tires: 1.3,
    machine: 1,
    mends: false,
  },
  ali: {
    role: ['Marksman', 'نشان‌زن'],
    can: [
      ['A long rifle, and a calmer hand', 'تفنگ دوربین‌دار و دست آرام‌تر'],
      ['Men near his target lose heart', 'هر که نزدیک هدفش باشد، دلش می‌لرزد'],
      ['Sees where a guard will walk next', 'می‌بیند پهره‌دار بعد کجا می‌رود'],
    ],
    tires: 1.2,
    machine: 1,
    mends: false,
  },
};
/** For work on wires, engines and machines in a mission: `await m.wait(4 * haste(m.data.hero))`. */
export const haste = (hero: HeroId | undefined) => TRAITS[hero ?? 'jan'].machine;
type Body = Vehicle & { model: { hl: number; hw: number }; fwd: V3; left: V3; burn: number };
/** By hand a car gets this far again, and dents stay. What is above BROKEN needs no repair. */
const MENDED = 0.8,
  BROKEN = 0.65,
  SPEED = 0.09;
const _v = new THREE.Vector3(),
  _w = new THREE.Vector3();
export class Leader {
  id: HeroId = leadOf(here.id);
  /** in free play all are alike: nobody tires sooner, and nobody has the skills of a fight */ private plain = false;
  private get trait() {
    return TRAITS[this.plain ? 'jan' : this.id];
  }
  private turn: Promise<void> = Promise.resolve();
  private at: { car: Body; yaw: number; t: number; knock: number; hands: Hands; bench: V3 } | null = null;
  private near: Body | null = null;
  private drives: { car: Vehicle; health: number } | null = null;
  private puff = 100;
  /** what Roya and Ali do in a fight */ skill: Skill | null = null;
  constructor(private g: Game) {
    g.interact.add({
      id: 'mend',
      r: 1.2,
      priority: 2,
      label: ['Hold to repair the car', 'بگیر و موتر را ترمیم کن'],
      pos: () => g.player.position,
      enabled: () => {
        if (this.at) return true;
        /* no other key help while he works */ this.near = this.trait.mends && g.player.state === 'foot' ? this.broken() : null;
        return !!this.near;
      },
      run: () => {
        if (this.near && !this.at) this.begin(this.near);
      },
    });
    g.on('player:damage', () => this.stop());
  }
  private get hero() {
    return this.g.player as unknown as Hero;
  }
  /** Changes the body, one after the other when it is asked for in quick succession: the last one counts. Call it while the screen is black. */
  lead(id: HeroId, plain = false): Promise<void> {
    this.stop();
    this.plain = plain;
    if (id !== this.id || plain) {
      this.skill?.end();
      this.skill = null;
    }
    this.id = id;
    if (id === 'roya') void this.g.audio.prepare?.('her');
    if (!plain && !this.skill && (id === 'roya' || id === 'ali')) {
      const w = combat(this.g),
        m = minds(this.g);
      this.skill = id === 'roya' ? new Radio(this.g, w, m) : new Marksman(this.g, w, m);
    }
    return (this.turn = this.turn
      .then(async () => {
        if (id !== this.id) return;
        const H = this.hero;
        if (H.rig) await H.become(id);
      })
      .catch((e) => console.error('[hero] ' + id, e)));
  }
  /** Drawn once while the game loads, so that choosing him needs no new pictures and programs. Roya and Ali are added here with the first mission they can lead. */
  async samples(who: Exclude<HeroId, 'jan'>[] = ['latif']) {
    const all = new THREE.Group();
    for (const h of who) {
      const l = CAST[h].is,
        /* his own clothes come after the title: others that are drawn the same way stand in */ m = l.m.replace('friends/c_plain_latif', 'c_plain'),
        { def, lib } = await character(this.g, m),
        r = new Rig(def, lib);
      apparel(r, 'hero:' + h, l);
      r.setMaterial((m) => dyed(m, 'hero:' + h, m.userData.dye ?? {}));
      r.update(0);
      r.root.visible = true;
      all.add(r.root);
    }
    return all;
  }
  update(dt: number) {
    const P = this.g.player,
      T = this.trait;
    OLD.she = this.id === 'roya';
    this.hero.voice = this.id === 'jan' && !OLD.on ? OLD.me : LEADS[this.id][0];
    if (T.tires > 1 && P.stamina < this.puff && P.state === 'foot') P.stamina = Math.max(0, P.stamina - (this.puff - P.stamina) * (T.tires - 1));
    this.puff = P.stamina;
    const v = P.vehicle,
      d = this.drives;
    if (!T.mends || !v) this.drives = null;
    else if (d?.car !== v) this.drives = { car: v, health: v.health };
    else {
      if (v.health < d.health && v.health > 0) v.health += (d.health - v.health) / 2;
      d.health = v.health;
    }
    this.skill?.update(dt);
    if (this.at) this.work(dt);
  }
  /** A car in need of him at whose nose he stands; a motorbike from anywhere beside it. */
  private broken() {
    const g = this.g,
      p = g.player.position,
      c = g.vehicles.nearest(p, 1.3) as Body | null;
    if (!c || c.dead || c.driver || c.burn >= 0 || c.health >= c.maxHealth * BROKEN || Math.abs(c.speed) > 0.3) return null;
    if (c.kind === 'motorbike') return c;
    _v.subVectors(p, c.position);
    return _v.dot(c.fwd) > c.model.hl - 0.5 && Math.abs(_v.dot(c.left)) < c.model.hw + 0.6 ? c : null;
  }
  private begin(car: Body) {
    const H = this.hero,
      p = H.position,
      bike = car.kind === 'motorbike',
      side = Math.max(-car.model.hw * 0.6, Math.min(car.model.hw * 0.6, _v.subVectors(p, car.position).dot(car.left)));
    const bench = car.position
      .clone()
      .addScaledVector(car.fwd, bike ? 0 : car.model.hl - 0.12)
      .addScaledVector(car.left, bike ? 0 : side);
    bench.y = p.y + 0.62;
    this.at = { car, yaw: Math.atan2(bench.x - p.x, bench.z - p.z), t: 0, knock: 0.5, hands: new Hands(), bench };
    void H.kneel(true);
    H.lent = true;
    H.pose = this.pose;
  }
  private pose = (r: Rig, dt: number) => {
    const o = this.at;
    if (!o) return;
    const a = o.t * 7,
      k = Math.sin(a),
      left = _w.set(Math.cos(o.yaw), 0, -Math.sin(o.yaw));
    o.hands.world(0, _v.copy(o.bench).addScaledVector(left, 0.13), { grip: 0.7 });
    o.hands.world(
      1,
      _v
        .copy(o.bench)
        .addScaledVector(left, -0.1 + 0.03 * k)
        .setY(o.bench.y + 0.05 + 0.05 * Math.cos(a)),
      { grip: 0.95 },
    );
    o.hands.look = -0.35;
    o.hands.apply(r, dt);
  };
  private work(dt: number) {
    const o = this.at!,
      g = this.g,
      H = this.hero,
      c = o.car,
      ui = g.ui;
    if (!g.input.down('KeyE') || g.ui.blocking || H.state !== 'foot' || c.dead || c.driver || c.position.distanceTo(H.position) > c.model.hl + 2.5)
      return this.stop();
    o.t += dt;
    if (o.t < 0.4) {
      const p = H.position,
        d = Math.atan2(Math.sin(o.yaw - H.yaw), Math.cos(o.yaw - H.yaw));
      H.place(p.x, p.y, p.z, H.yaw + d * Math.min(1, dt * 12), true);
    }
    if (o.t < 0.7) return;
    c.health = Math.min(c.maxHealth * MENDED, c.health + c.maxHealth * SPEED * dt);
    ui.meter(['Repairing the car', 'ترمیم موتر'], c.health / c.maxHealth, MENDED);
    if ((o.knock -= dt) < 0) {
      o.knock = 0.45 + Math.random() * 0.5;
      g.audio.play(Math.random() < 0.3 ? 'hammer_one' : 'metal_hit', { pos: o.bench, vol: 0.28 });
    }
    if (c.health < c.maxHealth * MENDED - 1e-6) return;
    this.stop();
    g.audio.play('starter', { pos: o.bench, vol: 0.6 });
    ui.toast(['Repaired', 'ترمیم شد'], ['It drives well again. The dents stay.', 'باز خوب می‌رود. جاهای خورده‌اش می‌ماند.']);
  }
  private stop() {
    const o = this.at,
      H = this.hero;
    if (!o) return;
    this.at = null;
    if (H.pose === this.pose) {
      H.pose = null;
      H.lent = false;
      if (H.rig) for (const p of H.rig.palms) p.w = 0;
      if (H.rig) H.rig.bend = 0;
    }
    void H.kneel(false);
    this.g.ui.meter(null);
  }
}
