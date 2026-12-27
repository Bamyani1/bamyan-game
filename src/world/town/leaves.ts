/** Front doors of the houses one can walk into: two leaves that swing in when somebody comes and fall shut behind him. */
import * as THREE from 'three';
import type { Game } from '../../core/types';
import { L, MB } from './mb';
import { toGeometry } from './material';
/** Numbers for each door: x, y, z of the middle of its sill in the plane of the leaves, yaw outwards, width, height, layer, r, g, b. */
export const LEAF = 10;
const OPEN = 1.75,
  SEE = 70;
interface Pair {
  x: number;
  y: number;
  z: number;
  s: number;
  c: number;
  w: number;
  yaw: number;
  a: THREE.Mesh;
  b: THREE.Mesh;
  /** how far open, 0 to 1 */ k: number;
  to: number;
  /** when it falls shut */ t: number;
}
function leaf(m: MB, D: Float32Array, i: number, side: number) {
  const w = D[i + 4] / 2 - 0.05,
    h = D[i + 5] - 0.05,
    a = side > 0 ? 0 : -w,
    c = [D[i + 7], D[i + 8], D[i + 9]] as const,
    u0 = side > 0 ? 0 : 0.5,
    u1 = u0 + 0.5;
  m.reset();
  m.mat(D[i + 6], c);
  m.face(a, 0, a + w, h, 0.02, u0, 0, u1, 1);
  m.quad(a + w, 0, -0.02, a, 0, -0.02, a, h, -0.02, a + w, h, -0.02, u1, 0, u0, 1);
  m.box(a, 0, -0.02, a + w, h, 0.02, 1 | 2 | 4);
  // inside: two boards across, and a bolt on one leaf
  m.mat(L.PLANKS, [170, 150, 122]);
  for (const y of [0.32, h - 0.42]) m.box(a + 0.03, y, -0.045, a + w - 0.03, y + 0.11, -0.02, 63 - 16);
  m.mat(L.METAL, [92, 90, 88]);
  const e = side > 0 ? w - 0.07 : -w + 0.07;
  m.rod(e, 1.02, 0.02, e, 1.02, 0.06, 0.008, 5);
  m.lathe(e, 0.985, 0.062, [0.02, 0, 0.026, 0.02, 0.02, 0.05, 0, 0.055], 9);
  if (side > 0) {
    m.box(w - 0.2, 1.2, -0.034, w - 0.02, 1.225, -0.02, 63);
    m.rod(w - 0.13, 1.212, -0.04, w - 0.13, 1.212, -0.075, 0.006, 5);
  }
  return toGeometry(m.take()!);
}
export class Leaves {
  private list: Pair[] = [];
  private p = new THREE.Vector3();
  constructor(
    private g: Game,
    root: THREE.Object3D,
    D: Float32Array,
    mat: THREE.Material,
    dep: THREE.Material,
  ) {
    const m = new MB();
    for (let i = 0; i < D.length; i += LEAF) {
      const mk = (s: number) => {
        const o = new THREE.Mesh(leaf(m, D, i, s), mat);
        o.name = 'leaf';
        o.customDepthMaterial = dep as never;
        o.castShadow = o.receiveShadow = true;
        o.visible = false;
        o.rotation.order = 'YXZ';
        root.add(o);
        return o;
      };
      this.list.push({
        x: D[i],
        y: D[i + 1],
        z: D[i + 2],
        yaw: D[i + 3],
        s: Math.sin(D[i + 3]),
        c: Math.cos(D[i + 3]),
        w: D[i + 4],
        a: mk(1),
        b: mk(-1),
        k: 0,
        to: 0,
        t: 0,
      });
    }
    for (const q of this.list) this.place(q);
  }
  private place(q: Pair) {
    const h = q.w / 2 - 0.06,
      k = q.k * q.k * (3 - 2 * q.k) * OPEN;
    q.a.position.set(q.x - q.c * h, q.y + 0.02, q.z + q.s * h);
    q.b.position.set(q.x + q.c * h, q.y + 0.02, q.z - q.s * h);
    q.a.rotation.y = q.yaw + k;
    q.b.rotation.y = q.yaw - k * 0.96;
    q.a.updateMatrix();
    q.b.updateMatrix();
  }
  /** The house door at this point, if one can walk in there. */
  at(x: number, z: number) {
    return this.list.some((q) => Math.hypot(q.x - x, q.z - z) < 1.2);
  }
  private grip = { hx: 0, hy: 0, hz: 0, nx: 0, nz: 0, lx: 0, lz: 0, k: 0 };
  /** The door within reach of somebody at (x, z): where on the nearer leaf a hand belongs (it moves with the leaf) and the way he pushes. The object is used again. */
  near(x: number, z: number) {
    for (const q of this.list) {
      const dx = x - q.x,
        dz = z - q.z;
      if (Math.abs(dx) > 2 || Math.abs(dz) > 2) continue;
      const side = dx * q.c - dz * q.s > 0 ? 1 : -1,
        h = q.w / 2 - 0.06,
        e = q.w / 2 - 0.13,
        k = q.k * q.k * (3 - 2 * q.k) * OPEN,
        a = q.yaw - k * side,
        G = this.grip;
      G.hx = q.x + q.c * h * side - Math.cos(a) * e * side;
      G.hy = q.y + 1.05;
      G.hz = q.z - q.s * h * side + Math.sin(a) * e * side;
      G.nx = -Math.sin(a);
      G.nz = -Math.cos(a);
      G.lx = Math.cos(a) * side;
      G.lz = -Math.sin(a) * side;
      G.k = q.k;
      return G;
    }
    return null;
  }
  /** How far it stands open, 0 to 1. */
  far(x: number, z: number) {
    return this.list.find((q) => Math.hypot(q.x - x, q.z - z) < 1.2)?.k ?? 1;
  }
  /** Opens it for somebody for some seconds. */
  open(x: number, z: number, s = 3) {
    const q = this.list.find((v) => Math.hypot(v.x - x, v.z - z) < 1.2);
    if (q) {
      q.to = 1;
      q.t = Math.max(q.t, s);
    }
  }
  update(dt: number, cam: THREE.Vector3, P: THREE.Vector3 | undefined) {
    const v = this.g.player?.velocity,
      speed = v ? Math.hypot(v.x, v.z) : 0;
    for (const q of this.list) {
      const near = Math.abs(cam.x - q.x) < SEE && Math.abs(cam.z - q.z) < SEE;
      if (q.a.visible !== near) q.a.visible = q.b.visible = near;
      if (!near) {
        if (q.k) {
          q.k = q.to = 0;
          this.place(q);
        }
        continue;
      }
      let give = 0;
      if (P && Math.abs(P.y - q.y) < 2.5) {
        const dx = P.x - q.x,
          dz = P.z - q.z,
          d = Math.hypot(dx, dz),
          o = dx * q.s + dz * q.c;
        /* he opens it when he walks up to it; it waits until he and the camera are through */ /* from the street it gives way as far as he comes close, so his hand pushes it; from inside it swings towards him by itself */ if (
          o > 0 &&
          Math.abs(dx * q.c - dz * q.s) < 0.75
        )
          give = Math.max(0, Math.min(1, (0.66 + 0.12 * speed - o) / 0.5));
        if (d < 1.9 && Math.abs(o) < 1.7 && (q.to || (o <= 0 && d < 0.8 + 0.22 * speed) || give >= 1)) {
          if (!q.to && !q.k) this.say(q, 'door_open', 0.55);
          q.to = 1;
          q.t = 0.9;
        } else if (Math.hypot(cam.x - q.x, cam.z - q.z) < 1.9) q.t = Math.max(q.t, 0.4);
      }
      if (q.to && (q.t -= dt) <= 0) q.to = 0;
      const aim = q.to || give;
      if (q.k === aim) continue;
      const was = q.k;
      if (!was && !q.to) this.say(q, 'door_open', 0.55);
      q.k = q.k < aim ? Math.min(aim, q.k + dt * (give ? 4.5 : 2.4)) : Math.max(aim, q.k - dt * 1.3);
      if (was > 0.12 && q.k <= 0.12 && !q.to) this.say(q, 'door_close', 0.4);
      this.place(q);
    }
  }
  private say(q: Pair, n: string, vol: number) {
    this.g.audio.play(n, { pos: this.p.set(q.x, q.y + 1, q.z), vol });
  }
}
