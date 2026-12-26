import * as THREE from 'three';
import { ELBOW } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import type { Run } from '../../../run';
import { box, canvasTex, mats, mesh, once, rod, std } from '../../../life/things';
import { V } from '../../noise';
export interface Spot {
  x: number;
  z: number;
  yaw: number;
}
/** On the lane side of the brothers' house, on two of its straight pieces of wall, a hand before what one bumps into. */
export const HOUSE: Spot = { x: -45.36, z: -157.35, yaw: 1.567 },
  STORE: Spot = { x: -45.755, z: -154.685, yaw: 1.19 },
  /** where Enayat's glasses fell */ LENS = { x: -43.3, z: -158.9 },
  /** where Latif can't run any more */ FAR = { x: -47.5, z: -178 };
/** So far out from a wall, so far to the left as seen by who stands with his back to it. */
export const from = (d: Spot, f: number, s: number, yaw = 0) => ({
  yaw,
  x: d.x + Math.sin(d.yaw) * f + Math.cos(d.yaw) * s,
  z: d.z + Math.cos(d.yaw) * f - Math.sin(d.yaw) * s,
});
const black = once(() => std(0x050403, 1));
/** The passage behind the front door, painted: a lamp on a shelf, clay walls, a carpet. */
const passage = () => {
  const t = canvasTex(192, 384, (x) => {
    x.fillStyle = '#150b05';
    x.fillRect(0, 0, 192, 384);
    const wall = x.createRadialGradient(128, 118, 4, 128, 130, 190);
    wall.addColorStop(0, '#ffd79a');
    wall.addColorStop(0.1, '#e09a4e');
    wall.addColorStop(0.42, '#7a4520');
    wall.addColorStop(1, '#1c0e06');
    x.fillStyle = wall;
    x.fillRect(38, 36, 116, 262);
    /* side walls and floor run towards the back */ const side = (a: number, b: number, c: string) => {
      x.fillStyle = c;
      x.beginPath();
      x.moveTo(a, 0);
      x.lineTo(b, 36);
      x.lineTo(b, 298);
      x.lineTo(a, 384);
      x.fill();
    };
    side(0, 38, '#3a1f0e');
    side(192, 154, '#1b0d06');
    x.fillStyle = '#2c170b';
    x.beginPath();
    x.moveTo(0, 384);
    x.lineTo(38, 298);
    x.lineTo(154, 298);
    x.lineTo(192, 384);
    x.fill();
    x.fillStyle = '#4a1510';
    x.beginPath();
    x.moveTo(44, 384);
    x.lineTo(70, 298);
    x.lineTo(124, 298);
    x.lineTo(150, 384);
    x.fill();
    x.fillStyle = '#20110a';
    x.fillRect(104, 134, 46, 5);
    x.fillStyle = '#fff2cf';
    x.beginPath();
    x.ellipse(128, 120, 5, 11, 0, 0, 7);
    x.fill();
  });
  return std(0x000000, 1, { map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0 });
};
export interface Door {
  at: Spot;
  leaf: THREE.Group;
  /** what one sees through it */ in: THREE.MeshStandardMaterial;
  /** pulls the stone away, 0..1 */ slide: (k: number) => void;
  key: THREE.Group;
  y: number;
}
/** A plank door in the clay wall, 0.95 m wide, that opens to the lane, and a stone step before it. */
export function doorway(m: Run, d: Spot, o1: { open?: number; lit?: boolean } = {}): Door {
  const g = m.g,
    M = mats(),
    o = new THREE.Group(),
    W = 0.96,
    H = 1.92,
    y = g.world.floorAt(d.x + Math.sin(d.yaw) * 0.5, d.z + Math.cos(d.yaw) * 0.5);
  o.position.set(d.x, y, d.z);
  o.rotation.y = d.yaw;
  const inside = o1.lit ? passage() : black();
  mesh(box(W, H, 0.06), inside, 0, 0.12 + H / 2, 0.11, o);
  for (const s of [-1, 1]) mesh(box(0.13, H + 0.1, 0.32), M.wood, s * (W / 2 + 0.06), 0.1 + H / 2, 0.06, o);
  mesh(box(W + 0.5, 0.16, 0.36), M.wood, 0, H + 0.2, 0.06, o);
  const leaf = new THREE.Group();
  leaf.position.set(-W / 2, 0.13, 0.17);
  leaf.rotation.y = o1.open ?? 0;
  for (let i = 0; i < 5; i++) mesh(box(W / 5 - 0.012, H - 0.04, 0.035), M.wood, W * (0.1 + i * 0.2), H / 2, 0, leaf);
  for (const h of [0.3, 1.6]) mesh(box(W - 0.06, 0.13, 0.03), M.wood, W / 2, h, 0.03, leaf);
  mesh(box(0.05, 0.2, 0.03), M.iron, W - 0.1, 0.98, 0.035, leaf);
  o.add(leaf);
  const step = mesh(box(W + 0.2, 0.13, 0.36), M.stone, 0, 0.065, 0.36, o),
    key = new THREE.Group();
  mesh(rod(0.006, 0.09, 8).rotateZ(Math.PI / 2), M.steel, 0, 0, 0, key);
  mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 14).rotateX(Math.PI / 2), M.steel, 0.06, 0, 0, key);
  mesh(box(0.012, 0.005, 0.026), M.steel, -0.036, 0, 0.012, key);
  key.position.set(-0.1, 0.02, 0.28);
  key.visible = false;
  o.add(key);
  g.scene.add(o);
  g.engine.adopt(o);
  const at = V(),
    solid = (z: number, h: number, w: number, deep: number) => {
      const { x, z: q } = from(d, z, 0),
        c = g.physics.staticBox(x, y + h / 2, q, w / 2, h / 2, deep / 2, d.yaw);
      m.after(() => g.physics.world.removeCollider(c, false));
      return c;
    },
    stone = solid(0.36, 0.13, W + 0.2, 0.36);
  solid(0.06, H, W + 0.25, 0.32);
  const slide = (k: number) => {
    step.position.z = 0.36 + 0.2 * k;
    step.rotation.y = 0.16 * k;
    const a = (d.yaw + step.rotation.y) / 2;
    stone.setTranslation(step.getWorldPosition(at));
    stone.setRotation({ x: 0, y: Math.sin(a), z: 0, w: Math.cos(a) });
  };
  m.after(() => o.removeFromParent());
  return { at: d, leaf, in: inside, slide, key, y };
}
/** The glasses of the engineer: thick round lenses in a dark frame, one of them cracked. They look along +z. */
export function glasses() {
  const o = new THREE.Group(),
    M = mats();
  for (const s of [-1, 1]) {
    mesh(new THREE.TorusGeometry(0.024, 0.0032, 8, 24), M.dark, s * 0.034, 0, 0, o);
    mesh(new THREE.CylinderGeometry(0.0225, 0.0225, 0.003, 20).rotateX(Math.PI / 2), M.steel, s * 0.034, 0, 0, o);
    mesh(box(0.003, 0.004, 0.13), M.dark, s * 0.06, 0.006, -0.066, o);
  }
  mesh(box(0.018, 0.004, 0.004), M.dark, 0, 0.006, 0, o);
  /* from where it struck the stone, a little off the middle */ for (const [a, l] of [
    [0.3, 0.015],
    [1.5, 0.018],
    [2.5, 0.025],
    [3.7, 0.026],
    [4.6, 0.022],
    [5.5, 0.015],
  ])
    mesh(
      box(l, 0.0007, 0.004)
        .translate(l / 2, 0, 0)
        .rotateZ(a),
      mats().cloth,
      0.041,
      0.005,
      0,
      o,
    );
  return o;
}
const a = V(),
  b = V(),
  d = V(),
  up = V(),
  side = V(),
  F = new THREE.Matrix4();
/** The butt of the rifle over his head, before the blow. After `hold`, k 0..1. */
export function lifted(r: Rig, gun: THREE.Object3D, k: number) {
  if (k < 0.01) return;
  r.local('Spine2', a);
  d.set(0.28, 0.62, -0.73).normalize();
  b.set(-0.13, a.y + 0.34, a.z + 0.3);
  side.crossVectors(up.set(0, 1, 0), d).normalize();
  up.crossVectors(d, side);
  F.makeBasis(side, up, d);
  gun.position.lerp(b, k);
  gun.quaternion.slerp(new THREE.Quaternion().setFromRotationMatrix(F), k);
  const [L, R] = r.palms;
  R.p.lerp(a.copy(b).addScaledVector(up, -0.03), k);
  R.f.lerp(a.copy(side).multiplyScalar(0.6).add(d), k).normalize();
  R.n.lerp(side, k).normalize();
  L.p.lerp(a.copy(b).addScaledVector(d, 0.32).addScaledVector(up, -0.04), k);
  L.f.lerp(a.copy(side).multiplyScalar(-1), k).normalize();
  L.n.lerp(up, k).normalize();
}
/** His left hand on a post beside him, as long as it is within reach. */
export function lean(r: Rig, root: THREE.Object3D, yaw: number, post: THREE.Vector3, k: number) {
  a.copy(post).sub(root.position);
  const s = Math.sin(yaw),
    c = Math.cos(yaw),
    x = a.x * c - a.z * s,
    z = a.x * s + a.z * c,
    P = r.palms[0];
  if (x < 0.12 || Math.hypot(x, z) > 0.8) k = 0;
  P.w = k;
  if (!k) return;
  P.dir = 1;
  P.p.set(x, a.y, z);
  P.f.set(0.25, 0.95, 0.15).normalize();
  P.n.set(x, 0, z).normalize();
  P.grip = 0.15;
}
/** One hand round the upper arm of whoever walks beside him, as long as it is within reach; `i` 0 is the left. */
export function grips(r: Rig, root: THREE.Object3D, yaw: number, arm: THREE.Vector3, i: 0 | 1) {
  a.copy(arm).sub(root.position);
  const s = Math.sin(yaw),
    c = Math.cos(yaw),
    x = a.x * c - a.z * s,
    z = a.x * s + a.z * c,
    P = r.palms[i],
    e = i ? -1 : 1,
    far = Math.hypot(x, z);
  P.w += ((x * e > 0.1 && far < 0.85 ? 1 : 0) - P.w) * 0.12;
  P.dir = 1;
  P.p.set(x - e * 0.05, a.y, z);
  P.f.set(e * 0.35, 0.25, 0.9).normalize();
  P.n.set(e, 0, 0);
  P.grip = 0.6;
}
/** A small thing hangs in his right hand, his thumb goes over it; with `up` 1 he has it before him in both hands. */
export function holds(r: Rig, o: THREE.Object3D, t: number, up: number) {
  const [L, R] = r.palms,
    k = THREE.MathUtils.smoothstep(up, 0, 1);
  r.local('Spine2', a);
  o.position.set(-0.17 + 0.17 * k, a.y - 0.34 + 0.24 * k, a.z + 0.24 + 0.08 * k);
  o.rotation.set(1 - 0.35 * k + Math.sin(t * 0.8) * 0.18, Math.PI + 0.5 * (1 - k) + Math.sin(t * 0.55) * 0.3, 0);
  for (const [P, s] of [
    [L, 1],
    [R, -1],
  ] as const) {
    P.w = s < 0 ? 1 : k;
    P.dir = 1;
    P.p.set(o.position.x + s * 0.062, o.position.y - 0.012, o.position.z - 0.02);
    P.f.set(-s * 0.45, 0.1, 0.85).normalize();
    P.n.set(-s * 0.85, 0.45, 0).normalize();
    P.grip = 0.55;
  }
}
/** Somebody who sits cross-legged and holds nothing: his hands lie on his shins. */
export function rests(r: Rig) {
  r.local('Pelvis', a);
  for (const [i, x] of [
    [0, 1],
    [1, -1],
  ] as const) {
    const q = r.palms[i];
    q.w = 1;
    q.dir = 1;
    q.p.set(a.x + x * (0.1 + i * 0.03), a.y + 0.18, a.z + 0.31 - i * 0.03);
    q.f.set(-x * 0.62, -0.18, 0.76).normalize();
    q.n.set(0, -1, -0.15).normalize();
    q.grip = 0.4;
  }
  near(r);
}
/** His elbows hang beside him and do not stand out. */
export const near = (r: Rig) => r.palms.forEach((q, i) => (q.elbow = ELBOW[i + 2]));
const HANG = V(0.2, -0.37, 0.12),
  LOOK = V(0.05, -0.17, 0.31),
  CHEST = V(0.03, -0.13, 0.2),
  LAP = V(0.1, -0.34, 0.27);
/** The bag of sugar in his left hand, after `holds`: `up` 1 before his eyes, 2 pressed to his chest; `lap` 1 it lies before him and the hand is free. */
export function carries(r: Rig, o: THREE.Object3D, up: number, lap: number) {
  const L = r.palms[0];
  r.local('Spine2', a);
  b.copy(HANG)
    .lerp(LOOK, Math.min(1, up))
    .lerp(CHEST, Math.max(0, up - 1))
    .lerp(LAP, lap);
  o.position.set(b.x, a.y + b.y, a.z + b.z);
  o.rotation.set(-0.25 * Math.min(1, up), 0.25, 0);
  const w = 1 - lap;
  if (w < 0.02) return;
  L.w = Math.max(L.w, w);
  L.dir = 1;
  L.p.lerp(d.set(o.position.x + 0.052, o.position.y - 0.01, o.position.z - 0.01), w);
  L.f.lerp(d.set(-0.35, 0.15, 0.92), w).normalize();
  L.n.lerp(d.set(-0.95, 0.1, -0.2), w).normalize();
  L.grip = 0.55;
}
/** A title over the picture; `p` is a second, small line. */
export class Title {
  private e = document.createElement('div');
  private to = 0;
  private k = 0;
  constructor(m: Run) {
    this.e.style.cssText =
      'position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;opacity:0;color:#f4ead2;text-shadow:0 2px 26px #000a;z-index:5';
    (document.getElementById('ui') ?? document.body).append(this.e);
    m.each((dt) => {
      this.k += Math.sign(this.to - this.k) * Math.min(Math.abs(this.to - this.k), dt / 0.9);
      this.e.style.opacity = this.k.toFixed(3);
    }, true);
    m.after(() => this.e.remove());
  }
  show(text: string, big: boolean) {
    this.e.textContent = '';
    const h = document.createElement('div');
    h.textContent = text;
    h.style.cssText = big
      ? 'font:600 8.5rem/1 Kufi,sans-serif;letter-spacing:.34em;margin-right:-.34em'
      : 'font:500 2.1rem/1.2 Kufi,sans-serif;letter-spacing:.04em';
    this.e.append(h);
    this.k = 0;
    this.to = 1;
  }
  hide() {
    this.to = 0;
  }
  end() {
    this.e.remove();
  }
}
