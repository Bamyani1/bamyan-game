import * as THREE from 'three';
import { Hang } from '../hang';

/** How far the tips of Jan's hair stand from their place, in metres of the world: the shader moves the short hair less and presses none into the head. */
export const RUFFLE = { value: new THREE.Vector3() };
const v = new THREE.Vector3(),
  last = new THREE.Vector3(),
  to = new THREE.Vector3();
let known = false;
/** Hair is a weak spring in the air that comes at him: it lies back as he runs, swings on as he stops, bobs with the steps. */
export function ruffle(dt: number, head: THREE.Vector3, t: number) {
  const x = RUFFLE.value;
  if (!known || dt <= 0 || last.distanceToSquared(head) > 1) {
    if (dt > 0 || !known) last.copy(head);
    known = true;
    return;
  }
  to.copy(last).sub(head).divideScalar(dt);
  last.copy(head);
  const w = Hang.air;
  if (w) {
    const gust = 1.1 + 0.6 * Math.sin(t * 1.7) + 0.5 * Math.sin(t * 4.3 + 1);
    to.x += w.x * gust;
    to.z += w.y * gust;
  }
  to.y *= 2;
  to.multiplyScalar(0.002).clampLength(0, 0.014);
  for (let left = Math.min(dt, 0.1); left > 0; left -= 0.01) {
    const h = Math.min(0.01, left);
    v.addScaledVector(to, 420 * h)
      .addScaledVector(x, -420 * h)
      .multiplyScalar(Math.exp(-11 * h));
    x.addScaledVector(v, h);
  }
  x.clampLength(0, 0.018);
}
