/** How one holds a kite, its line and its reel, and the stand of the kite seller. */
import * as THREE from 'three';
import { paper, still } from '../../../../city/kabul/landmarks/hozori/kites/paper';
import type { Wing } from '../../../../city/kabul/landmarks/hozori/kites/flight';
import type { Rig } from '../../../../actors/rig';
import { Hands, V, clamp, ease } from '../../hands';
import { box, fuse, mats, mesh, rod, std } from '../../things';
/** The hands on the line: hand over hand, let it run between the fingers, or hold. */
export class Grip {
  private was = 0;
  private side = 0;
  private run = 0;
  private in = 0;
  pose(h: Hands, w: Wing, dt: number) {
    if (w.stroke < this.was - 0.3) this.side ^= 1;
    this.was = w.stroke;
    const e = 1 - Math.exp(-9 * dt);
    this.run += ((w.pull < 0 ? 1 : 0) - this.run) * e;
    this.in += ((w.pull > 0 ? 1 : 0) - this.in) * e;
    const s = w.stroke < 0.8 ? ease(w.stroke / 0.8) : 1 - ease((w.stroke - 0.8) / 0.2),
      lean = clamp(w.az, -0.7, 0.7) * -0.16,
      shake = 0.008 * w.tight * Math.sin(w.len * 9 + w.stroke * 20);
    h.look = clamp(w.el * 0.75, 0, 0.62);
    for (const i of [0, 1]) {
      const pulls = this.side === i,
        x = i ? -0.05 : 0.07,
        a = i ? 1.36 : 1.2,
        /* this hand draws down past the hip while the other reaches up */ q = this.in * (pulls ? s : 1 - s),
        y = a + this.in * 0.2 - 0.62 * q + 0.06 * this.run,
        z = 0.38 + 0.06 * this.in - 0.24 * q + 0.1 * this.run;
      h.body(i, V(x + lean + (i ? -0.06 : 0.06) * q, y + shake, z), {
        f: V(i ? 0.45 : -0.45, 0.45, 0.75),
        n: V(i ? 0.8 : -0.8, -0.5, 0),
        grip: this.run > 0.5 ? 0.35 : this.in > 0.5 && !pulls && s < 0.5 ? 0.45 : 0.9,
        quick: 20,
      });
    }
    if (this.in > 0.4 || w.tight > 1.3) h.bend(-0.06);
  }
}
/** Both hands at a reel that turns between them; r: where it is, in the world. */
export function reeler(h: Hands, look = 0.5) {
  h.look = look;
  for (const i of [0, 1]) h.body(i, V(i ? -0.17 : 0.17, 1.02, 0.3), { f: V(i ? 0.5 : -0.5, 0.1, 0.8), n: V(0, -0.9, i ? 0.2 : 0.2), grip: 0.85 });
}
/** A kite held up over the head for all to see. */
export const aloft = (h: Hands, t: number) => {
  h.look = 0.3;
  h.body(1, V(-0.2, 1.98 + 0.05 * Math.sin(t * 6), 0.2), { f: V(0, 1, 0.1), n: V(0, 0, 1), grip: 0.9 });
};
/** Turned to show its paper, standing on its corner over a palm. */
export function shown(p: THREE.Vector3, q: THREE.Quaternion, palm: THREE.Vector3, yaw: number, size: number, up = 0.34, back = 0) {
  q.setFromEuler(new THREE.Euler(-0.12, yaw + Math.PI + back, 0, 'YXZ'));
  p.set(0, up * size, 0).applyQuaternion(q).add(palm);
}
/** The wooden reel, its axle along x. */
export function reel(line = 0xefe6d0) {
  const o = new THREE.Group(),
    M = mats(),
    turn = (r: number, l: number, n: number) => rod(r, l, n).rotateZ(Math.PI / 2);
  mesh(turn(0.05, 0.16, 14), std(line, 0.9), 0, 0, 0, o);
  for (const s of [-1, 1]) mesh(turn(0.085, 0.012, 18), M.wood, s * 0.085, 0, 0, o);
  mesh(turn(0.012, 0.42, 8), M.wood, 0, 0, 0, o);
  fuse(o);
  return o;
}
/** Bamboo poles with kites tied to them, and reels of coloured line on a mat. Stage space; it faces -z. */
export function stand() {
  const o = new THREE.Group(),
    M = mats(),
    cane = std(0xb99a5b, 0.7),
    sheet = std(0x6f7f95, 1, { side: THREE.DoubleSide });
  for (const x of [-1.5, 0, 1.5]) for (const s of [-1, 1]) {
    const p = mesh(rod(0.022, 2.35, 7), cane, x, 1.1, s * 0.2, o);
    p.rotation.x = -s * 0.17;
  }
  for (const y of [1.15, 2.1]) {
    const p = mesh(rod(0.02, 3.3, 7), cane, 0, y, -0.02, o);
    p.rotation.z = Math.PI / 2;
  }
  const hang: [number, number, number, number, number][] = [
    [-1.16, 1.72, 1, 0.78, 0.06],
    [-0.36, 1.66, 5, 0.9, -0.05],
    [0.5, 1.7, 3, 0.82, 0.04],
    [1.24, 1.74, 2, 0.7, -0.08],
    [-0.8, 0.84, 4, 0.72, 0.1],
    [0.05, 0.82, 2, 0.66, -0.04],
    [0.86, 0.86, 6, 0.8, 0.05],
  ];
  for (const [x, y, c, s, r] of hang) {
    const k = mesh(still(c, s), paper(), x, y, -0.3 - 0.07 * (y < 1 ? 1 : 0), o);
    k.rotation.set(0.17, Math.PI, r, 'YXZ');
  }
  mesh(box(1.5, 0.02, 0.85), sheet, 2.5, 0.012, -0.5, o);
  [0xd86a9a, 0x6ab36a, 0xe0b040, 0x7a9ad8, 0xefe6d0, 0xd8603a].forEach((c, i) => {
    const q = mesh(rod(0.05, 0.16, 12).rotateZ(Math.PI / 2), std(c, 0.9), 2.02 + (i % 3) * 0.42, 0.11, -0.72 + Math.floor(i / 3) * 0.42, o);
    for (const s of [-1, 1]) mesh(rod(0.085, 0.012, 16).rotateZ(Math.PI / 2), M.wood, q.position.x + s * 0.085, 0.11, q.position.z, o);
    mesh(rod(0.012, 0.36, 7).rotateZ(Math.PI / 2), M.wood, q.position.x, 0.11, q.position.z, o);
  });
  fuse(o);
  return o;
}
/** Right hand up after a kite that comes down. */
export const reach = (_r: Rig, h: Hands, k: number) => {
  h.look = 0.45;
  h.body(1, V(-0.16, 1.2 + 0.85 * k, 0.3 + 0.12 * k), { f: V(0, 0.9, 0.4), n: V(0, -0.3, 0.9), grip: 0.3, quick: 24 });
};
