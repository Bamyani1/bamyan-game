// How chest, shoulder and elbow go with a hand that reaches for something, as people do it.
import * as THREE from 'three';
import { HIGH, LOW, SCALE, TERMS } from './reach.data';

/** What belongs to a hand at `x, y, z` from his hips, metres on Arman's size: turns of the chest and of the collar bone, and the way to the elbow. `side` 1 the left hand, -1 the right one. */
export function reaching(p: THREE.Vector3, side: 1 | -1, out: THREE.Vector3[]) {
  const v = [-side * p.x, p.y, p.z].map((q, i) => Math.max(LOW[i], Math.min(HIGH[i], q)) * SCALE[i]);
  for (const o of out) o.set(0, 0, 0);
  for (const t of TERMS) {
    const k = v[0] ** t[0] * v[1] ** t[1] * v[2] ** t[2];
    out.forEach((o, i) => {
      o.x += k * t[3 + i * 3];
      o.y += k * t[4 + i * 3];
      o.z += k * t[5 + i * 3];
    });
  }
  /* the recordings are kept as those of a right hand */ if (side > 0) {
    for (const o of [out[0], out[1]]) o.set(o.x, -o.y, -o.z);
    out[2].x *= -1;
  }
  out[2].normalize();
  return out;
}
