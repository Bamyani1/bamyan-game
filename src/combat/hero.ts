import * as THREE from 'three';
import type { Hero } from '../actors/player';
import type { Game, V3 } from '../core/types';
import { bodies } from './bodies';
import { meet } from './body';
import { level } from './levels';
import { minds } from './mind';
import { combat } from '.';
import type { Blow, Fighter, Hit, Struck } from './types';
/** The player as one of the fighters. */
export class Me implements Fighter {
  readonly id = 'player';
  side = 'us' as const;
  safe = 0;
  /** where he was hit from, for the screen */ blows: { from: V3; t: number }[] = [];
  private dark: (() => number) | null = null;
  /** Asked before a blow that would kill him. true: he lives, and whoever says so sees to the rest. */ saved: ((b: Blow) => boolean) | null = null;
  constructor(private g: Game) {}
  private get h() {
    return this.g.player as unknown as Hero;
  }
  get position() {
    return this.h.position;
  }
  get velocity() {
    return this.h.velocity;
  }
  get yaw() {
    return this.h.yaw;
  }
  get crouching() {
    return this.h.crouching;
  }
  get alive() {
    const s = this.h.state;
    return s === 'foot' || s === 'vehicle';
  }
  get lit() {
    return this.dark ? this.dark() : 1;
  }
  /** Whoever knows how dark it is tells it here. */ light(f: (() => number) | null) {
    this.dark = f;
  }
  get own() {
    return this.h.vehicle?.body ?? null;
  }
  eyes(o: V3) {
    const r = this.h.rig;
    if (r) {
      r.bone('Head', o);
      o.y += 0.06;
      return o;
    }
    return o.copy(this.h.position).setY(this.h.position.y + 1.6);
  }
  chest(o: V3) {
    const r = this.h.rig;
    return r ? r.bone('Spine2', o) : o.copy(this.h.position).setY(this.h.position.y + 1.25);
  }
  meet(o: V3, d: V3, max: number): Hit | null {
    const r = this.h.rig;
    return r && this.alive ? meet(r, this.h.position, o, d, max) : null;
  }
  take(b: Blow): Struck {
    const h = this.h;
    if (!this.alive || this.g.time < this.safe) return null;
    const them = b.by?.side === 'them',
      most = b.zone === 'head' && them ? (h.maxHealth / 2) * level(this.g).harm : 1e9,
      n = Math.min(most, b.damage * (them ? minds(this.g).rules.harm : 1));
    /* no single shot in the head ends it for him: he has time to get behind something */ this.blows.push({
      from: new THREE.Vector3().copy(h.position).addScaledVector(b.dir, -8),
      t: 0,
    });
    const from = new THREE.Vector3().copy(h.position).addScaledVector(b.dir, -3);
    if (n >= h.health && this.saved?.(b)) return 'down';
    bodies(this.g).by(b, () => {
      h.damage(n, from);
      if (b.power > 2.2 && h.state === 'foot') h.tumble(0, from);
    });
    if (h.rig && !h.limp) {
      const f = bodies(this.g).flinch(h.rig);
      f.held = combat(this.g).guns.now?.held.o ?? null;
      f.hit({ ...b, power: b.power * 0.6 });
    }
    return (h.state as string) === 'dead' ? 'down' : 'hurt';
  }
  near(at: V3, gap: number) {
    for (const f of this.told) f(at, gap);
  }
  /** a bullet passed him */ told = new Set<(at: V3, gap: number) => void>();
}
