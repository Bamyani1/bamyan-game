/** The air and the ground a plane meets: wind with gusts, lift along slopes, the height below, what stands in the way, and how far the land goes. */
import * as THREE from 'three';
import type { Game } from '../core/types';
import { G, groups, RAPIER } from '../core/physics';
import { RUNWAY } from '../world/town/sites';
import { here } from '../city';
import { edgeOf, TILE } from '../world/valley/format';
import type { Around, Flight } from './flight';
const v = new THREE.Vector3(),
  q = new THREE.Quaternion(),
  clamp = THREE.MathUtils.clamp,
  L = Math.hypot(RUNWAY.x1 - RUNWAY.x0, RUNWAY.z1 - RUNWAY.z0),
  ax = (RUNWAY.x1 - RUNWAY.x0) / L,
  az = (RUNWAY.z1 - RUNWAY.z0) / L;
/** Metres along the runway and beside its middle line. */
export const onRunway = (x: number, z: number): [number, number] => [(x - RUNWAY.x0) * ax + (z - RUNWAY.z0) * az, -(x - RUNWAY.x0) * az + (z - RUNWAY.z0) * ax];
export const AXIS = Math.atan2(ax, az),
  RUN = L;
export class Air implements Around {
  now = new THREE.Vector3();
  private boxes: [number, number][];
  private probe = 0;
  private near = false;
  constructor(private g: Game) {
    this.boxes = [
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 1],
      [0, 2],
      [1, 2],
      [2, 2],
      [3, 2],
      [0, 3],
      [1, 3],
      [2, 3],
      [3, 3],
      ...(g.world.valley?.tiles ?? []).map(([i, k]) => [i, k] as [number, number]),
    ].map(([i, k]) => [edgeOf(i), edgeOf(k)]);
  }
  /** Called once a frame, before the plane moves. */
  blow(f: Flight, t: number) {
    const W = this.g.engine.uniforms.gWind.value as THREE.Vector2,
      h = Math.max(0, f.high),
      s = 4.6 * (0.55 + 0.65 * (1 - Math.exp(-h / 70))),
      w = this.now.set(W.x * s, 0, W.y * s),
      V = Math.hypot(w.x, w.z),
      p = f.p,
      H = (x: number, z: number) => this.g.world.heightAt(x, z);
    const n = (a: number, b: number) =>
        Math.sin(p.x * 0.021 * a + t * 0.9 * b) * 0.5 +
        Math.sin(p.z * 0.034 * a - t * 1.7 * b + 2) * 0.32 +
        Math.sin((p.x + p.z) * 0.071 * a + t * 3.1 * b) * 0.18,
      gust = (0.5 + V * 0.16) * (h < 3 ? 0.5 : 1);
    const gx = (H(p.x + 60, p.z) - H(p.x - 60, p.z)) / 120,
      gz = (H(p.x, p.z + 60) - H(p.x, p.z - 60)) / 120;
    w.y = clamp(w.x * gx + w.z * gz, -3, 4) * 0.8 * Math.exp(-h / 220) * Math.min(1, h / 25) + n(1.1, 1) * gust * 0.8 * Math.min(1, h / 12);
    w.x += n(0.8, 0.8) * gust;
    w.z += n(1.3, 0.7) * gust;
    this.near = h < 16;
  }
  wind(_p: THREE.Vector3, out: THREE.Vector3) {
    return out.copy(this.now);
  }
  ground(x: number, z: number, y: number) {
    const h = this.g.world.heightAt(x, z);
    if (!this.near) return h;
    return Math.max(h - 0.4, this.g.physics.groundY(x, Math.max(y, h) + 0.8, z, 30) ?? h);
  }
  rough(x: number, z: number) {
    if (!here.core) return 0.065;
    const [a, b] = onRunway(x, z);
    return (Math.abs(b) < 15.5 && a > -5 && a < L + 5) || (b < 0 && b > -100 && a > 1650 && a < 2130) ? 0.02 : 0.065;
  }
  /** Metres from the plane to the nearest ground that is drawn in full; 0 over it. */
  beyond(x: number, z: number) {
    let d = 1e9;
    for (const [a, b] of this.boxes) d = Math.min(d, Math.hypot(Math.max(0, a - x, x - a - TILE), Math.max(0, b - z, z - b - TILE)));
    return d;
  }
  /** Something solid touches the body or the wings: a wall, a tree, a car. */
  struck(f: Flight, parts: { at: THREE.Vector3; shape: InstanceType<typeof RAPIER.Cuboid> }[]) {
    /* Kabul has a tower of glass and masts on its hill */ if (f.high > (here.core ? 60 : 190)) return false;
    const w = this.g.physics.world,
      m = groups(0xffff, G.STATIC | G.PROP | G.VEHICLE);
    q.copy(f.q);
    for (const o of parts) {
      v.copy(o.at).applyQuaternion(q).add(f.p);
      const c = w.intersectionWithShape(v, q, o.shape, undefined, m, undefined, undefined, (c) => !this.g.terrain.ends.has(c.handle));
      if (c) return true;
    }
    return false;
  }
}
