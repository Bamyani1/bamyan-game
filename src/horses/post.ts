import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Game } from '../core/types';
import { mats, std } from '../game/life/things';
/** Where horses are kept outside a village: a rail to tie them to, a stone trough and some hay. */
export function post(g: Game, x: number, z: number, yaw: number) {
  const root = new THREE.Group(),
    W = g.world,
    s = Math.sin(yaw),
    c = Math.cos(yaw),
    y0 = W.floorAt(x, z),
    at = (a: number, b: number) => W.floorAt(x + a * c + b * s, z - a * s + b * c) - y0;
  root.name = 'horse_post';
  root.position.set(x, y0, z);
  root.rotation.y = yaw;
  const wood: THREE.BufferGeometry[] = [],
    stone: THREE.BufferGeometry[] = [],
    put = (l: THREE.BufferGeometry[], q: THREE.BufferGeometry, px: number, py: number, pz: number, rx = 0, ry = 0, rz = 0) => {
      q.applyMatrix4(
        new THREE.Matrix4().compose(
          new THREE.Vector3(px, py, pz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
          new THREE.Vector3(1, 1, 1),
        ),
      );
      l.push(q);
    };
  const pole = (r: number, h: number) => new THREE.CylinderGeometry(r * 0.85, r, h, 9, 3);
  for (const [i, a] of [-1.35, 0.05, 1.4].entries()) put(wood, pole(0.055, 1.5), a, at(a, 0) + 0.48, 0, 0.03 * (i - 1), i, 0.025 * (1 - i));
  const tilt = Math.atan2(at(1.4, 0) - at(-1.35, 0), 2.75);
  put(wood, pole(0.042, 3.1), 0, (at(1.4, 0) + at(-1.35, 0)) / 2 + 1.12, 0.055, 0, 0, Math.PI / 2 + tilt);
  const ty = at(0.2, 0.75),
    box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  put(stone, box(1.5, 0.12, 0.5), 0.2, ty + 0.06, 0.75);
  for (const k of [-1, 1]) {
    put(stone, box(1.5, 0.42, 0.09), 0.2, ty + 0.21, 0.75 + k * 0.22, k * 0.05);
    put(stone, box(0.1, 0.42, 0.44), 0.2 + k * 0.72, ty + 0.21, 0.75, 0, 0, -k * 0.04);
  }
  const add = (q: THREE.BufferGeometry, m: THREE.Material) => {
    const o = new THREE.Mesh(q, m);
    o.castShadow = o.receiveShadow = true;
    root.add(o);
    return o;
  };
  add(mergeGeometries(wood)!, mats().wood);
  add(mergeGeometries(stone)!, std(0x7c6e59, 1));
  add(new THREE.PlaneGeometry(1.36, 0.36).rotateX(-Math.PI / 2).translate(0.2, ty + 0.35, 0.75), std(0x2c3a3c, 0.12));
  // hay, a low heap of loose blades
  const n = 420,
    P = new Float32Array(n * 9),
    hx = -1.15,
    hz = 0.85,
    hy = at(hx, hz);
  let r = 7;
  const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const a = R() * 6.283,
      d = Math.sqrt(R()) * 0.5,
      h = 0.24 * (1 - (d / 0.5) ** 2) * (0.35 + 0.65 * R()),
      b = R() * 6.283,
      l = 0.09 + R() * 0.12,
      px = hx + Math.cos(a) * d,
      pz = hz + Math.sin(a) * d,
      py = hy + h + 0.01,
      dx = Math.cos(b) * l,
      dz = Math.sin(b) * l;
    P.set([px - dx, py, pz - dz, px + dx, py + (R() - 0.4) * 0.08, pz + dz, px - dz * 0.07, py + 0.012, pz + dx * 0.07], i * 9);
  }
  const hay = new THREE.BufferGeometry();
  hay.setAttribute('position', new THREE.BufferAttribute(P, 3));
  hay.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 6), 2));
  hay.setAttribute(
    'normal',
    new THREE.BufferAttribute(
      new Float32Array(n * 9).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  add(hay, std(0xb99f5a, 0.95, { side: THREE.DoubleSide }));
  g.scene.add(root);
  g.engine.adopt(root);
  g.physics.staticBox(x, y0 + 0.6, z, 1.5, 0.6, 0.07, yaw);
  g.physics.staticBox(x + 0.2 * c + 0.75 * s, y0 + 0.21, z - 0.2 * s + 0.75 * c, 0.75, 0.21, 0.25, yaw);
  return root;
}
