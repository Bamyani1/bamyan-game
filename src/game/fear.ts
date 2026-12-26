import * as THREE from 'three';
import type { Person } from '../actors/person';
import { combat } from '../combat';
import type { Fighter } from '../combat/types';
import type { Game, V3 } from '../core/types';
import type { Car } from '../vehicles/car';
import { bang } from '../world/animals/chase';
/** Whoever has nothing to do with a fight gets away from shots and blasts: people duck or run, animals bolt, drivers brake and turn round. Told by every gun, on foot or on a car, his own or not. */
interface Noise {
  at: V3;
  r: number;
  /** the way he shoots himself */ dir: V3 | null;
  near: boolean;
}
const LINE = 160,
  WIDE = 5,
  _d = new THREE.Vector3();
export class Fear {
  private new: Noise[] = [];
  private t = 0;
  constructor(private g: Game) {
    combat(g).onNoise((at, loud, by) => this.hear(at, loud, by));
  }
  private hear(at: V3, loud: number, by: Fighter | null) {
    const g = this.g,
      r = Math.min(75, 15 + loud * 0.22),
      old = this.new.find((n) => n.at.distanceToSquared(at) < 16);
    if (old) {
      old.r = Math.max(old.r, r);
      return;
    }
    if (this.new.length > 7) return;
    const own = by === combat(g).me && at.distanceTo(g.player.position) < 8;
    this.new.push({ at: at.clone(), r, dir: own ? g.camera.getWorldDirection(new THREE.Vector3()) : null, near: at.distanceTo(g.player.position) < 200 });
  }
  update(dt: number) {
    if ((this.t -= dt) > 0 || !this.new.length) return;
    this.t = 0.15;
    const l = this.new;
    this.new = [];
    const g = this.g;
    if (g.player.state === 'scripted') return;
    const war = combat(g).fighters.list;
    for (const n of l) {
      if (!n.near) continue;
      bang(g, n.at, n.r);
      for (const p of g.npcs.list as unknown as Person[]) {
        if (p.foe || p.hostile || p.rig?.asleep || war.some((f) => f.position === p.position)) continue;
        const d = p.position.distanceTo(n.at);
        if (d < n.r) {
          p.dread(n.at, d < n.r * 0.45);
          continue;
        }
        const q = n.dir && this.beside(n, p.position);
        if (q) p.dread(q, true);
        else if (d < n.r * 1.7 && !p.story) p.heed(n.at.clone(), 3);
      }
      for (const v of g.vehicles.list as unknown as Car[]) if (v.brain?.mode === 'traffic' && v.position.distanceTo(n.at) < n.r) v.brain.dread(n.at);
    }
  }
  /** The bullets fly past close to this place: the nearest point of their line. He runs away from that, not along it. */
  private beside(n: Noise, p: V3) {
    const k = _d.subVectors(p, n.at).dot(n.dir!);
    if (k < 0 || k > LINE) return null;
    const q = n.at.clone().addScaledVector(n.dir!, k);
    return q.distanceTo(p) < WIDE ? q : null;
  }
}
