import * as THREE from 'three';
import type { KeyBone, Rig } from '../actors/rig';
import type { V3 } from '../core/types';
import type { Hit, Zone } from './types';
/** Where a bullet meets a body: round bars and balls along the bones, as they stand in this picture. */
const V = () => new THREE.Vector3(),
  a = V(),
  b = V(),
  oc = V(),
  ab = V(),
  ao = V(),
  cr = V(),
  pp = V();
/** from bone, to bone, thickness, zone */
const BARS: [KeyBone, KeyBone, number, Zone][] = [
  ['Spine1', 'Neck', 0.175, 'chest'],
  ['Pelvis', 'Spine1', 0.165, 'belly'],
  ['L_UpperArm', 'L_Forearm', 0.058, 'arm'],
  ['L_Forearm', 'L_Hand', 0.05, 'arm'],
  ['R_UpperArm', 'R_Forearm', 0.058, 'arm'],
  ['R_Forearm', 'R_Hand', 0.05, 'arm'],
  ['L_Thigh', 'L_Calf', 0.092, 'leg'],
  ['L_Calf', 'L_Foot', 0.068, 'leg'],
  ['R_Thigh', 'R_Calf', 0.092, 'leg'],
  ['R_Calf', 'R_Foot', 0.068, 'leg'],
  ['L_Foot', 'L_Toe0', 0.052, 'leg'],
  ['R_Foot', 'R_Toe0', 0.052, 'leg'],
];
/** Ray against a ball and against a round bar; distance or -1. */
export const ball = (o: V3, u: V3, m: V3, r: number) => {
  oc.subVectors(o, m);
  const k = oc.dot(u),
    q = oc.lengthSq() - r * r,
    h = k * k - q;
  if (h < 0) return -1;
  const t = -k - Math.sqrt(h);
  return t > 0 ? t : q < 0 ? 0 : -1;
};
export const bar = (o: V3, u: V3, m: V3, n: V3, r: number, cap = 0.5) => {
  ab.subVectors(n, m);
  const L = ab.length() || 1;
  ab.divideScalar(L);
  ao.subVectors(o, m);
  cr.crossVectors(u, ab);
  const s = cr.length();
  if (s < 1e-4) return -1;
  const gap = Math.abs(ao.dot(cr)) / s;
  if (gap > r) return -1;
  const uu = u.dot(ab),
    t = (ao.dot(ab) * uu - ao.dot(u)) / (1 - uu * uu),
    w = t * uu + ao.dot(ab);
  pp.copy(o).addScaledVector(u, t);
  if (w < -r * 0.5 || w > L + r * cap || t < 0) return -1;
  return Math.max(0, t - Math.sqrt(r * r - gap * gap));
};
/** The nearest part of this body on the ray. `fat` widens it, for a bullet that should be kind. */
export function meet(r: Rig, feet: V3, o: V3, u: V3, max: number, fat = 0): Hit | null {
  a.set(feet.x - o.x, feet.y + 0.9 - o.y, feet.z - o.z);
  const l = a.dot(u);
  if (l < -1.2 || l > max + 1.2 || a.lengthSq() - l * l > 1.7) return null;
  let d = max,
    h: Hit | null = null;
  r.bone('Head', a);
  r.bone('Neck', b);
  a.addScaledVector(b.subVectors(a, b).normalize(), 0.092);
  const k = ball(o, u, a, 0.122 + fat);
  if (k >= 0 && k < d) {
    d = k;
    h = { dist: k, zone: 'head', bone: 'Head' };
  }
  for (const [p, q, w, zone] of BARS) {
    const t = bar(o, u, r.bone(p, a), r.bone(q, b), w + fat, p === 'Spine1' ? 0 : 0.5);
    if (t >= 0 && t < d) {
      d = t;
      h = { dist: t, zone, bone: p };
    }
  }
  return h;
}
