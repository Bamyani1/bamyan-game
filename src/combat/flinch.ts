import * as THREE from 'three';
import type { KeyBone, Rig } from '../actors/rig';
import type { V3 } from '../core/types';
import type { Blown } from './fall';
/** A bullet that does not throw him down: the part that is hit goes with it at once and swings back like something heavy. Works on the finished pose, so it fits every clip, crouched or running, and a gun in his hands goes along. */
const V = () => new THREE.Vector3(),
  d = V(),
  a = V(),
  b = V(),
  x = V(),
  q = new THREE.Quaternion(),
  r = new THREE.Quaternion(),
  h0 = new THREE.Quaternion(),
  h1 = new THREE.Quaternion(),
  p0 = V(),
  p1 = V(),
  UP = new THREE.Vector3(0, 1, 0);
/** bone, how fast it swings (1/s), how well it is braked, how far at most (radians) */
const PARTS: [KeyBone, number, number, number][] = [
  ['Spine1', 8.5, 0.62, 0.5],
  ['Spine2', 9, 0.58, 0.5],
  ['Neck', 10, 0.5, 0.6],
  ['Head', 11, 0.5, 0.6],
  ['L_UpperArm', 7, 0.55, 1.4],
  ['L_Forearm', 8, 0.55, 1.1],
  ['R_UpperArm', 7, 0.55, 1.4],
  ['R_Forearm', 8, 0.55, 1.1],
];
const at = (k: KeyBone) => PARTS.findIndex((p) => p[0] === k);

export class Flinch {
  private a = new Float32Array(PARTS.length * 3);
  private v = new Float32Array(PARTS.length * 3);
  private under: Int16Array[];
  private live = false;
  private dip = 0;
  private dipV = 0;
  /** s until the next bullet that passes can make him duck again */ private wait = 0;
  /** what he holds: a child of his root, put in his hands before the body is posed */ held: THREE.Object3D | null = null;
  /** 0..1: how much of his aim is gone just now */ shaken = 0;
  /** 0..1: how badly the leg carries him just now */ lame = 0;
  constructor(private readonly g: Rig) {
    const B = g.def.bones;
    this.under = PARTS.map(([k]) => {
      const top = g.key[k],
        on = B.map((_, i) => i === top);
      return Int16Array.from(B.keys()).filter((i) => (on[i] ||= B[i].parent >= 0 && on[B[i].parent]));
    });
  }
  hit(blow: Blown, much = 1) {
    const g = this.g,
      { zone = 'chest', bone = 'Spine2', power = 1 } = blow,
      k = Math.min(1.7, 0.55 + 0.45 * power) * (0.8 + Math.random() * 0.45) * much;
    if (blow.dir) d.copy(blow.dir as THREE.Vector3);
    else d.set(0, 0, 1);
    d.applyQuaternion(q.copy(g.root.quaternion).invert()).normalize();
    const f = (k2: KeyBone, much: number, along: V3 = UP) => {
      x.crossVectors(along as THREE.Vector3, d);
      this.push(at(k2), x.x * much * k, x.y * much * k, x.z * much * k);
    };
    // beside his middle it turns him as well
    let turn = (Math.random() - 0.5) * 0.12;
    if (blow.at) {
      g.local('Spine2', a);
      g.root
        .worldToLocal(b.copy(blow.at as THREE.Vector3))
        .sub(a)
        .setY(0);
      turn += Math.max(-0.3, Math.min(0.3, (b.z * d.x - b.x * d.z) * 3.2));
    }
    const side = bone[0] === 'R' ? 'R' : 'L';
    this.shaken = Math.max(this.shaken, { head: 1, chest: 0.6, belly: 0.75, arm: 1, leg: 0.5 }[zone]);
    if (zone === 'head') {
      f('Neck', 0.36);
      f('Head', 0.42);
      f('Spine2', 0.16);
      f('Spine1', 0.08);
      f('L_UpperArm', -0.4);
      f('R_UpperArm', -0.4);
      this.dipV += 0.6;
    } else if (zone === 'belly') {
      /* he folds over it */ const n = 0.36 * k;
      this.push(at('Spine1'), n, 0, 0);
      this.push(at('Spine2'), n * 0.6, 0, 0);
      this.push(at('Neck'), n * 0.5, 0, 0);
      this.push(at('Spine1'), 0, turn * k, 0);
      this.dipV += 0.9;
    } else if (zone === 'arm') {
      for (const [k2, k3, much] of [
        [`${side}_UpperArm`, `${side}_Forearm`, bone.endsWith('Forearm') ? 0.5 : 1.05],
        [`${side}_Forearm`, `${side}_Hand`, bone.endsWith('Forearm') ? 1 : 0.45],
      ] as [KeyBone, KeyBone, number][])
        f(k2, much, g.local(k3, a).sub(g.local(k2, b)).normalize());
      const n = (side === 'L' ? -1 : 1) * d.z * 0.32 * k;
      this.push(at('Spine2'), 0, n, 0);
      this.push(at('Spine1'), 0, n * 0.4, 0);
      f('Spine2', 0.1);
    } else if (zone === 'leg') {
      this.lame = 1;
      this.dipV += 2.9 * k;
      const n = side === 'L' ? -1 : 1;
      this.push(at('Spine1'), 0.28 * k, 0, 0.16 * n * k);
      this.push(at('Spine2'), 0.06, turn * 0.5, 0);
      f('Neck', -0.05);
    } else {
      f('Spine1', 0.2);
      f('Spine2', 0.24);
      f('Neck', -0.16);
      f('Head', -0.14);
      f('L_UpperArm', -0.25);
      f('R_UpperArm', -0.25);
      this.dipV += 0.7;
      this.push(at('Spine2'), 0, turn * k, 0);
    }
    this.live = true;
    if (!g.limp) g.limp = this.on;
  }
  /** A bullet went by, `gap` metres from his head; `off`: from there to him, in the world. He pulls head and shoulders away and down: 0.13 s down, up again in half a second. */
  near(gap: number, off: V3) {
    const g = this.g;
    if (this.wait > 0 || (g.limp && g.limp !== this.on)) return;
    this.wait = 0.22;
    const k = Math.max(0.55, Math.min(1, 1.25 - gap * 0.55)),
      low = Math.max(g.crouch, g.kneel);
    d.copy(off as THREE.Vector3)
      .setY(0)
      .applyQuaternion(q.copy(g.root.quaternion).invert());
    if (d.lengthSq() < 1e-4) d.set(Math.random() < 0.5 ? 1 : -1, 0, 0);
    d.normalize();
    x.crossVectors(UP, d);
    /* over to that side, and always forward behind his gun */ const f = (b2: KeyBone, side: number, bow: number) =>
      this.push(at(b2), (x.x * side + bow) * k, 0, x.z * side * k);
    f('Spine1', 0.1, 0.12);
    f('Spine2', 0.12, 0.14);
    f('Neck', 0.1, 0.16);
    f('Head', 0.08, 0.1);
    /* 1.76 m/s take him 0.1 m down, 3.2 take him 0.18; one who kneels has less to go */ this.dipV = Math.max(
      this.dipV,
      3.2 * k * (1 - 0.65 * low) * Math.max(0, 1 - this.dip / 0.2),
    );
    this.shaken = Math.max(this.shaken, 0.45 * k);
    this.live = true;
    if (!g.limp) g.limp = this.on;
  }
  private push(i: number, ax: number, ay: number, az: number) {
    if (i < 0) return;
    const w = PARTS[i][1] * 1.75,
      k = i * 3;
    [ax, ay, az].forEach((n, c) => {
      this.a[k + c] += n * 0.25;
      this.v[k + c] += n * w;
    });
  }
  /** Each frame, whether he moves or not. */ calm(dt: number) {
    this.shaken = Math.max(0, this.shaken - dt * 1.7);
    this.lame = Math.max(0, this.lame - dt * 0.55);
  }
  off() {
    this.a.fill(0);
    this.v.fill(0);
    this.live = false;
    this.dip = this.dipV = this.wait = 0;
    if (this.g.limp === this.on) {
      this.g.limp = null;
      this.g.squat = 0;
    }
  }
  private readonly on = (dt: number) => {
    const { a: A, v: S, g } = this,
      { mp, mq } = g;
    let most = 0;
    this.wait -= dt;
    const n = Math.max(1, Math.ceil(dt / 0.01)),
      h = dt / n;
    for (let i = 0; i < PARTS.length; i++) {
      const [, w, z, m] = PARTS[i];
      for (let c = 0; c < 3; c++) {
        const k = i * 3 + c;
        for (let e = 0; e < n; e++) {
          S[k] += (-w * w * A[k] - 2 * z * w * S[k]) * h;
          A[k] += S[k] * h;
        }
      }
      const k = i * 3,
        l = Math.hypot(A[k], A[k + 1], A[k + 2]);
      if (l > m)
        for (let c = 0; c < 3; c++) {
          A[k + c] *= m / l;
          S[k + c] *= 0.6;
        }
      most = Math.max(most, l);
    }
    for (let e = 0; e < n; e++) {
      this.dipV += (-70 * this.dip - 11 * this.dipV) * h;
      this.dip = Math.max(0, this.dip + this.dipV * h);
    }
    g.squat = this.dip;
    if (most < 0.003 && this.dip < 0.002 && this.live) return this.off();
    const o = this.held,
      H = g.key.R_Hand;
    if (o) {
      h0.fromArray(mq, H * 4);
      p0.fromArray(mp, H * 3);
    }
    for (let i = 0; i < PARTS.length; i++) {
      const k = i * 3,
        l = Math.hypot(A[k], A[k + 1], A[k + 2]);
      if (l < 1e-3) continue;
      q.setFromAxisAngle(x.set(A[k] / l, A[k + 1] / l, A[k + 2] / l), l);
      const L = this.under[i];
      a.fromArray(mp, L[0] * 3);
      for (const j of L) {
        b.fromArray(mp, j * 3)
          .sub(a)
          .applyQuaternion(q)
          .add(a)
          .toArray(mp, j * 3);
        r.fromArray(mq, j * 4)
          .premultiply(q)
          .toArray(mq, j * 4);
      }
    }
    if (o) {
      h1.fromArray(mq, H * 4).multiply(h0.invert());
      p1.fromArray(mp, H * 3);
      o.position.sub(p0).applyQuaternion(h1).add(p1);
      o.quaternion.premultiply(h1);
    }
  };
}
