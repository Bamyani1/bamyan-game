import { G, RAPIER, groups, type Physics } from '../core/physics';
import type { V3, Vehicle } from '../core/types';
import type { Car } from './car';
import type { Model } from './model';
/** The outline of a standing car as it is drawn, for the body of the hero alone, as world/faces.ts does it for houses. The solids in car.ts are simpler: bumpers, wheels and the rails of a truck stand out of them. Bulging pieces only, so that he slides round it. */
const /** the outline is taken between these heights, metres */ LEVELS = [0.12, 0.5, 0.9, 1.35, 2.1],
  /** so far from the car it is there for him, metres */ NEAR = 1.6,
  /** m/s: a rolling one takes him along instead, see shoved() in actors/shared.ts */ SLOW = 0.05,
  /** with his feet higher than this above its wheels he stands on it */ UP = 0.4;
type P2 = [x: number, z: number];
const made = new WeakMap<Model, Float32Array[]>();
/** Round a cloud of points, without the corners that change nothing. */
function outline(l: P2[]) {
  l.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (q: P2[]) => {
    const o: P2[] = [];
    for (const p of q) {
      while (o.length > 1) {
        const [a, b] = [o[o.length - 2], o[o.length - 1]];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0.01 * Math.hypot(p[0] - a[0], p[1] - a[1])) break;
        o.pop();
      }
      o.push(p);
    }
    return o.slice(0, -1);
  };
  return [...half(l), ...half([...l].reverse())];
}
function shape(m: Model) {
  const was = made.get(m);
  if (was) return was;
  const g = m.far.body[1],
    p = g.attributes.position,
    index = g.index!,
    all: P2[][] = LEVELS.slice(1).map(() => []);
  for (let t = 0; t < index.count; t++) {
    const a = index.getX(t),
      b = index.getX(t % 3 === 2 ? t - 2 : t + 1),
      ya = p.getY(a),
      yb = p.getY(b);
    for (let i = 0; i < all.length; i++) {
      const lo = LEVELS[i],
        hi = LEVELS[i + 1];
      if (Math.max(ya, yb) < lo || Math.min(ya, yb) > hi) continue;
      for (const y of [Math.max(lo, Math.min(hi, ya)), Math.max(lo, Math.min(hi, yb))]) {
        const k = Math.abs(yb - ya) < 1e-5 ? 0 : (y - ya) / (yb - ya);
        all[i].push([p.getX(a) + (p.getX(b) - p.getX(a)) * k, p.getZ(a) + (p.getZ(b) - p.getZ(a)) * k]);
      }
    }
  }
  const o = all.flatMap((l, i) => {
    const r = l.length > 8 ? outline(l) : [];
    return r.length < 3 ? [] : [new Float32Array(r.flatMap(([x, z]) => [x, LEVELS[i], z, x, LEVELS[i + 1], z]))];
  });
  made.set(m, o);
  return o;
}
export class Shells {
  private on = new Map<Car, RAPIER.Collider[]>();
  constructor(private ph: Physics) {}
  step(at: V3, cars: readonly Vehicle[]) {
    for (const [c, l] of this.on) {
      if (this.wants(c, at, 0.4)) continue;
      if (!c.gone) for (const q of l) this.ph.world.removeCollider(q, false);
      this.on.delete(c);
    }
    for (const c of cars as readonly Car[]) {
      if (this.on.has(c) || !this.wants(c, at, 0)) continue;
      const l = shape(c.model).flatMap((v) => {
        const d = RAPIER.ColliderDesc.convexHull(v);
        return d ? [this.ph.world.createCollider(d.setDensity(0).setFriction(0).setCollisionGroups(groups(G.FACE, G.PLAYER)), c.body)] : [];
      });
      this.on.set(c, l);
    }
  }
  private wants(c: Car, at: V3, more: number) {
    if (c.gone || c.spec.bike || Math.abs(c.speed) > SLOW * (more ? 1 : 0.4)) return false;
    if (Math.hypot(c.position.x - at.x, c.position.z - at.z) > c.model.hl + NEAR + more || at.y > c.position.y + UP) return false;
    const q = c.body.rotation();
    return q.x * q.x + q.z * q.z < 0.05;
  }
}
