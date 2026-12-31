import * as THREE from 'three';
import { G, SOLID, groups, RAPIER } from '../core/physics';
import type { Ctx } from './car';
import { wrap, type Look } from './specs';
/** Rings around him, metres. Beyond the first three it may also stand where he cannot see it, but only on a road. */
const RINGS = [6, 9, 13, 20, 30, 45, 70, 110];
const _a = new THREE.Vector3(),
  _b = new THREE.Vector3();
/** A free, level place for this vehicle as near to `me` as possible, first where he looks (`view`), along the road if there is one. Its driver's door faces him. `old`: a car that goes away, its place counts as free. */
export function placeNear(x: Ctx, look: Look, me: THREE.Vector3, view: number, old?: RAPIER.RigidBody) {
  const g = x.g,
    W = g.world,
    P = g.physics,
    M = x.models.get(look),
    hw = M.hw + 0.25,
    hl = M.hl + 0.35;
  const free = (px: number, pz: number, yaw: number, far: boolean, ease: number) => {
    if (W.wetAt(px, pz) > 0.3 || W.surfaceAt(px, pz) === 'water') return null;
    const y = W.floorAt(px, pz, me.y + 0.6),
      s = Math.sin(yaw),
      c = Math.cos(yaw);
    if (!far && Math.abs(y - me.y) > 2.5) return null;
    const at = (l: number, w: number) => W.floorAt(px + s * l + c * w, pz + c * l - s * w, y + 0.6),
      [f, b, l, r] = [at(hl, 0), at(-hl, 0), at(0, hw), at(0, -hw)];
    /* steep, or a step or a ditch under it */ if (
      Math.abs(f - b) > hl * 0.4 * ease ||
      Math.abs(l - r) > hw * 0.4 * ease ||
      Math.abs((f + b) / 2 - y) > 0.16 * ease ||
      Math.abs((l + r) / 2 - y) > 0.14 * ease
    )
      return null;
    if (!W.onDeck(px, pz, me.y))
      for (const i of [-1, 0, 1]) for (const k of [-1, 1]) if (x.roads.inBuilding(px + s * hl * i + c * hw * k, pz + c * hl * i - s * hw * k)) return null;
    const lie = new THREE.Quaternion().setFromAxisAngle(_a.set(0, 1, 0), yaw).multiply(new THREE.Quaternion().setFromAxisAngle(_b.set(1, 0, 0), Math.atan2(b - f, 2 * hl)));
    if (
      P.world.intersectionWithShape({ x: px, y: y + 1.05, z: pz }, lie, new RAPIER.Cuboid(hw, 0.6, hl), undefined, groups(0xffff, G.STATIC | G.VEHICLE | G.PROP | G.PLAYER | G.NPC),
        undefined,
        old)
    )
      return null;
    _a.set(me.x, me.y + 1.3, me.z);
    _b.set(px, y + 1.3, pz).sub(_a);
    const d = _b.length();
    if (!far && P.raycast(_a, _b.normalize(), d, SOLID)) return null;
    return { x: px, z: pz, y, yaw };
  };
  /* his side of the car is its left one */ const facing = (px: number, pz: number, yaw: number) =>
    (me.x - px) * Math.cos(yaw) - (me.z - pz) * Math.sin(yaw) >= 0 ? yaw : wrap(yaw + Math.PI);
  /* on the second round rougher and steeper ground will do */ for (const ease of [1, 1.8])
    for (const [i, r] of RINGS.entries())
      for (let k = 0; k < 16; k++) {
        const a = view + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8),
          px = me.x + Math.sin(a) * r,
          pz = me.z + Math.cos(a) * r,
          road = W.nearestRoad(px, pz, i > 2 ? 25 : 10, ease > 1 ? 1.5 : 3, me.y),
          p = road?.road.p,
          o = p ? Math.min(road!.k, p.length - 6) : 0,
          along = p ? Math.atan2(p[o + 3] - p[o], p[o + 5] - p[o + 2]) : a + Math.PI / 2;
        if (i < 3) {
          const q = free(px, pz, facing(px, pz, along), false, ease) ?? free(px, pz, facing(px, pz, a), false, ease);
          if (q) return q;
        } else if (p) {
          const q = free(p[o], p[o + 2], facing(p[o], p[o + 2], along), true, ease);
          if (q) return q;
        }
      }
  return null;
}
