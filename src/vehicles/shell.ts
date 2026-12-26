import { G, RAPIER, groups, type Physics } from '../core/physics';
import type { Vehicle } from '../core/types';
import type { Car } from './car';
import type { Model } from './model';
/** The sides of a standing car as they are drawn, for the body of the hero alone, as world/faces.ts does it for houses. The solids in car.ts are simpler: bumpers, wheels and the rails of a truck stand out of them. */
const /** corners nearer to each other than this become one, metres */ CELL = 0.06,
  /** so far from the car it is there for him, metres */ NEAR = 1.6,
  /** m/s: a rolling one takes him along instead */ SLOW = 0.1;
const made = new WeakMap<Model, { v: Float32Array; ix: Uint32Array }>();
function shape(m: Model) {
  let o = made.get(m);
  if (o) return o;
  const g = m.far.body[1],
    p = g.attributes.position,
    index = g.index!,
    at = new Map<number, number>(),
    v: number[] = [],
    ix: number[] = [],
    corner = (i: number) => {
      const k = [p.getX(i), p.getY(i), p.getZ(i)].reduce((s, q) => s * 1024 + Math.round(q / CELL) + 512, 0);
      let n = at.get(k);
      if (n === undefined) {
        at.set(k, (n = v.length / 3));
        v.push(p.getX(i), p.getY(i), p.getZ(i));
      }
      return n;
    };
  for (let t = 0; t < index.count; t += 3) {
    const [a, b, c] = [0, 1, 2].map((q) => corner(index.getX(t + q)) * 3);
    if (a === b || b === c || a === c) continue;
    const ux = v[b] - v[a],
      uy = v[b + 1] - v[a + 1],
      uz = v[b + 2] - v[a + 2],
      wx = v[c] - v[a],
      wy = v[c + 1] - v[a + 1],
      wz = v[c + 2] - v[a + 2],
      ny = uz * wx - ux * wz,
      l = Math.hypot(uy * wz - uz * wy, ny, ux * wy - uy * wx);
    /* what he can stand on belongs to the car */ if (l < 1e-6 || Math.abs(ny) > 0.7 * l || Math.min(v[a + 1], v[b + 1], v[c + 1]) > 2.2) continue;
    ix.push(a / 3, b / 3, c / 3);
  }
  made.set(m, (o = { v: new Float32Array(v), ix: new Uint32Array(ix) }));
  return o;
}
export class Shells {
  private on = new Map<Car, RAPIER.Collider>();
  constructor(private ph: Physics) {}
  step(x: number, z: number, cars: readonly Vehicle[]) {
    for (const [c, col] of this.on) {
      if (!c.gone && this.wants(c, x, z, 0.4)) continue;
      if (!c.gone) this.ph.world.removeCollider(col, false);
      this.on.delete(c);
    }
    for (const c of cars as readonly Car[]) {
      if (this.on.has(c) || !this.wants(c, x, z, 0)) continue;
      const { v, ix } = shape(c.model);
      if (!ix.length) continue;
      this.on.set(
        c,
        this.ph.world.createCollider(RAPIER.ColliderDesc.trimesh(v, ix).setDensity(0).setFriction(0).setCollisionGroups(groups(G.FACE, G.PLAYER)), c.body),
      );
      /* one in a picture is enough */ return;
    }
  }
  private wants(c: Car, x: number, z: number, more: number) {
    if (c.gone || c.spec.bike || Math.abs(c.speed) > SLOW + more) return false;
    if (Math.hypot(c.position.x - x, c.position.z - z) > c.model.hl + NEAR + more) return false;
    const q = c.body.rotation();
    return q.x * q.x + q.z * q.z < 0.05;
  }
}
