import * as THREE from 'three';
import type { Spot } from '../../kit';
import { mats, mesh, once, rod, rugGeo, rugMat } from '../../life/things';
import type { Run } from '../../run';
import { desk, handset, rack, radio } from '../props';
/** The first hideout of the team: a small dug room at the foot of the cliff, west of the small niche. The room itself is one of the walk-in caves of the cliff; here is what the team brings into it. */
export const DOOR = { x: -483.3, z: -935.6 },
  ROOM = { x: -484.8, y: 46.9, z: -939.8, r: 2.05 };
const IN = Math.atan2(ROOM.x - DOOR.x, ROOM.z - DOOR.z),
  S = Math.sin(IN),
  C = Math.cos(IN);
/** A place in the room: metres to the right of who comes in, metres further in, seen from the middle. `yaw` 0 looks at the door. */
export const inRoom = (right: number, on: number, yaw = 0): Spot => ({
  x: ROOM.x - C * right + S * on,
  y: ROOM.y,
  z: ROOM.z + S * right + C * on,
  yaw: IN + Math.PI + yaw,
});
/** In front of the door, `out` metres down the slope. */
export const before = (out: number, right = 0): [number, number] => [DOOR.x - S * out - C * right, DOOR.z - C * out + S * right];
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const wire = once(() => {
  const p = [
    [0, 0, 0],
    [0.02, 0.5, 0.01],
    [-0.03, 1.1, 0],
    [0.04, 1.7, -0.02],
    [0.01, 2.5, -0.05],
    [0, 3.2, -0.1],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 40, 0.009, 6);
});
const kettle = once(
  () =>
    new THREE.LatheGeometry(
      [
        [0.001, 0],
        [0.095, 0],
        [0.12, 0.05],
        [0.11, 0.13],
        [0.05, 0.17],
        [0.045, 0.185],
        [0.001, 0.2],
      ].map(([a, b]) => new THREE.Vector2(a, b)),
      20,
    ),
);
export interface Hideout {
  root: THREE.Object3D;
  /** where the strange wire goes into the roof, and where one looks at it */ wire: THREE.Vector3;
  end(): void;
}
/** Furnishes the room and lights it with the one lamp that may be carried. It goes again with the mission. */
export function hideout(m: Run, o: { wire?: boolean } = {}): Hideout {
  const g = m.g,
    M = mats(),
    root = new THREE.Group(),
    put = (q: THREE.Object3D, right: number, on: number, up = 0, yaw = 0) => {
      const s = inRoom(right, on, yaw);
      q.position.set(s.x, s.y + up, s.z);
      q.rotation.y = s.yaw;
      root.add(q);
      return q;
    };
  for (const [r, i, w] of [
    [-0.62, 0.15, 0.02],
    [0.35, 0.2, -0.05],
  ]) {
    const c = new THREE.Mesh(box(0.95, 0.02, 2.2), rugMat());
    c.receiveShadow = true;
    put(c, r, i, 0.02, w);
  }
  const beds = new THREE.Group();
  [M.red, M.cloth, M.clay, M.cap].forEach(
    (k, i) => (mesh(box(0.95 - (i % 2) * 0.06, 0.13, 0.5), k, (i % 2) * 0.03, 0.08 + i * 0.135, 0, beds).rotation.y = (i % 2) * 0.05),
  );
  put(beds, 1.45, 1.45, 0, 0.1);
  put(rack(), -1.1, 1.62, 0, 0.05);
  const t = desk();
  put(t, -1.6, 0.35, 0, Math.PI / 2);
  const d = radio();
  d.position.set(-0.25, 0.78, 0);
  t.add(d);
  const h = handset();
  h.position.set(0.25, 0.76, 0.02);
  t.add(h);
  const pot = mesh(kettle(), M.steel, 0, 0.62, 0),
    stand = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.55, 14), M.iron, 0, 0.3, 0, stand);
  mesh(rod(0.045, 2.2, 10), M.iron, 0, 1.55, -0.12, stand);
  stand.add(pot);
  put(stand, 1.6, 0.1);
  const lamp = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.06, 14), M.iron, 0, 0.03, 0, lamp);
  mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.13, 14, 1, true), M.steel, 0, 0.13, 0, lamp);
  mesh(new THREE.ConeGeometry(0.065, 0.06, 14), M.iron, 0, 0.225, 0, lamp);
  put(lamp, 0.15, 0.95);
  const w0 = inRoom(-1.62, -1.1);
  const at = new THREE.Vector3(w0.x, w0.y + 1.5, w0.z);
  if (o.wire) {
    put(new THREE.Mesh(wire(), M.dark), -1.62, -1.1);
    for (const y of [0.55, 1.35, 2.05]) put(mesh(box(0.05, 0.025, 0.03), M.steel), -1.64, -1.1, y);
  }
  g.scene.add(root);
  g.engine.adopt(root);
  const l = g.heritage.lantern?.(true),
    p = inRoom(0.15, 0.95);
  if (l) {
    l.pos.set(p.x, p.y + 1.05, p.z);
    l.k = 3.4;
  }
  let gone = false;
  const end = () => {
    if (gone) return;
    gone = true;
    root.removeFromParent();
    g.heritage.lantern?.(false);
  };
  m.after(end);
  return { root, wire: at, end };
}
/** For the loading screen. */
export const hideoutKit = () => [mesh(wire(), mats().dark), mesh(kettle(), mats().steel), new THREE.Mesh(rugGeo(), rugMat())];
