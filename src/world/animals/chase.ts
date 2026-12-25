import * as THREE from 'three';
import type { Game, Vehicle } from '../../core/types';
import { rel, shared, vehicles } from '../../actors/shared';
/** The last horn or shot, for everything with ears. `k`: how many times further than a horn it frightens; `bang`: it was a shot or a blast. */
export const alarm = { x: 0, z: 0, at: -99, k: 1, bang: false };
let ears = false;
/** Animals hear the player's horn, besides the people who already do. */
export function listen(g: Game) {
  if (ears) return;
  ears = true;
  const old = shared.horn;
  shared.horn = (v) => {
    old?.(v);
    alarm.x = v.position.x;
    alarm.z = v.position.z;
    alarm.at = g.time;
    alarm.k = 1;
    alarm.bang = false;
  };
}
/** A shot or a blast that frightens as far as `r` metres. */
export function bang(g: Game, p: { x: number; z: number }, r: number) {
  alarm.x = p.x;
  alarm.z = p.z;
  alarm.at = g.time;
  alarm.k = Math.max(1, r / 16);
  alarm.bang = true;
}
/** A shot fell a moment ago and this place is within its reach. */
export const banged = (g: Game, x: number, z: number) => alarm.bang && heard(g, x, z, 16) < 0.4;
/** Seconds since a horn within reach of this place; large when there was none. */
export const heard = (g: Game, x: number, z: number, r: number) => (Math.hypot(alarm.x - x, alarm.z - z) < r * alarm.k ? g.time - alarm.at : 1e9);
/** The nearest car that comes by at some speed. */
export function passing(g: Game, x: number, z: number, r: number, min: number): Vehicle | null {
  let best: Vehicle | null = null;
  for (const v of vehicles(g)) {
    if (Math.abs(v.speed) < min) continue;
    const d = Math.hypot(v.position.x - x, v.position.z - z);
    if (d < r) {
      r = d;
      best = v;
    }
  }
  return best;
}
/** A dog runs along with a passing car for a few seconds, barks, gives up and trots home. It keeps two metres to the side and behind the front wheels, so nothing can happen to it. */
export class Chase {
  x = 0;
  z = 0;
  speed = 0;
  private v: Vehicle | null = null;
  private wait = 2 + Math.random() * 6;
  private t = 0;
  private side = 1;
  private bark = 0;
  /** True while it runs or comes home: go to x, z with this speed. */
  step(g: Game, dt: number, x: number, z: number, home: { x: number; z: number }, reach = 34): boolean {
    this.wait -= dt;
    const back = Math.hypot(home.x - x, home.z - z);
    if (!this.v) {
      if (this.wait <= 0) {
        this.wait = 0.4;
        const v = passing(g, x, z, 15, 2.5);
        if (v) {
          const q = rel(v, x, z),
            f = q.f * Math.sign(v.speed);
          if (Math.abs(v.speed) < 13 && f > -6 && f < 13 && Math.abs(q.l) > q.hw + 1) {
            if (Math.random() < 0.6) {
              this.v = v;
              this.side = Math.sign(q.l) || 1;
              this.t = 3.5 + Math.random() * 4;
              this.bark = 0;
            } else this.wait = 9;
          }
        }
      }
      if (!this.v) {
        if (this.t < 0 && back > 1.5) {
          this.x = home.x;
          this.z = home.z;
          this.speed = Math.min(2.2, 0.7 + back * 0.4);
          return true;
        }
        this.t = 0;
        return false;
      }
    }
    const v = this.v,
      s = v.speed < 0 ? -1 : 1,
      q = rel(v, x, z),
      sn = Math.sin(v.yaw),
      cs = Math.cos(v.yaw),
      out = (q.hw + 1.9) * this.side,
      along = s * -0.5;
    this.t -= dt;
    if (this.t < 0 || back > reach || Math.abs(v.speed) < 1 || Math.abs(v.speed) > 15 || Math.hypot(v.position.x - x, v.position.z - z) > 24) {
      this.v = null;
      this.t = -1;
      this.wait = 14 + Math.random() * 25;
      this.x = home.x;
      this.z = home.z;
      this.speed = 1.2;
      return true;
    }
    this.x = v.position.x + sn * along + cs * out + sn * v.speed * 0.35;
    this.z = v.position.z + cs * along - sn * out + cs * v.speed * 0.35;
    this.speed = Math.min(7.5, Math.hypot(this.x - x, this.z - z) * 1.6 + 0.6);
    if ((this.bark -= dt) < 0) {
      this.bark = 0.45 + Math.random() * 0.7;
      g.audio.play('dog', { pos: new THREE.Vector3(x, g.world.heightAt(x, z) + 0.6, z), vol: 0.9, rate: 0.85 + Math.random() * 0.2 });
    }
    return true;
  }
}
