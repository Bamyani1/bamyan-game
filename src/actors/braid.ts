/** A braid over one shoulder: a short chain of bones that no recording moves. Its weight, her steps, the wind and her own body do.
 *  A chain that is pushed out of capsules is how the spring bones of three-vrm (MIT) work too; ours is plain numbers in the space of the body, like the skirt in hang.ts. */
import * as THREE from 'three';
import { bindOf, Hang } from './hang';
import type { BoneDef, CharDef } from './rig';

/** Bones named braid_0, braid_1 and so on, from the nape down; the last one marks the tip. */
export const isBraid = (n: string) => n.startsWith('braid_');
/** What it may not go through: from a point beside one bone to a point beside another, in metres of the bind pose from there, and how thick. Clothes and straps are in the thickness. */
const BODY: [string, number[], string, number[], number][] = [
  ['Neck', [0, 0, 0.002], 'Head', [0, 0.06, 0.004], 0.06],
  ['Head', [0, 0.075, 0.012], 'Head', [0, 0.12, 0.004], 0.088],
  ['L_Clavicle', [0, 0.005, 0.005], 'L_UpperArm', [0, 0.005, 0.005], 0.075],
  ['R_Clavicle', [0, 0.005, 0.005], 'R_UpperArm', [0, 0.005, 0.005], 0.075],
  ['L_UpperArm', [0, 0, 0], 'L_Forearm', [0, 0, 0], 0.062],
  ['Spine2', [0.075, 0.05, 0.03], 'Spine2', [-0.075, 0.05, 0.03], 0.115],
  ['Spine2', [0.07, -0.06, 0.035], 'Spine2', [-0.07, -0.06, 0.035], 0.112],
];
/** Pull towards the place where it lies, at the nape and at the tip. */
const HOLD = [160, 26],
  /** how much of its weight the shoulder carries while she stands */ CARRY = 0.4,
  WITH = 3.4,
  /** pull of the air, times the square of its speed */ AIR = 0.06,
  /** so far the tip may leave its place, metres */ FAR = 0.15,
  /** of a push of the body so much stays as speed */ KEEP = 0.1;

interface Plan {
  n: number;
  first: number;
  head: number;
  chest: number;
  /** each point seen from the head and from the chest */ p: THREE.Vector3[][];
  /** how much it goes with the chest */ low: number[];
  len: number[];
  /** shortest way past one point: it does not fold up */ span: number[];
  dir: THREE.Vector3[];
  turn: Map<number, THREE.Quaternion>;
  body: { a: number; b: number; pa: THREE.Vector3; pb: THREE.Vector3; r: number[] }[];
}
const plans = new WeakMap<BoneDef[], Plan | null>();
const ends = [new THREE.Vector3(), new THREE.Vector3()],
  v1 = new THREE.Vector3(),
  v2 = new THREE.Vector3(),
  q1 = new THREE.Quaternion(),
  q2 = new THREE.Quaternion(),
  UP = new THREE.Vector3(0, 1, 0);
/** From a point to the nearest one on the line a-b. */
function away(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, out: THREE.Vector3) {
  out.subVectors(b, a);
  const l = out.lengthSq(),
    t = l > 1e-9 ? Math.min(1, Math.max(0, (p.x - a.x) * out.x + (p.y - a.y) * out.y + (p.z - a.z) * out.z) / l) : 0;
  return out.set(p.x - a.x - out.x * t, p.y - a.y - out.y * t, p.z - a.z - out.z * t).length();
}
function plan(def: CharDef): Plan | null {
  let r = plans.get(def.bones);
  if (r !== undefined) return r;
  const B = def.bones,
    first = B.findIndex((b) => isBraid(b.name)),
    n = B.filter((b) => isBraid(b.name)).length,
    at = (k: string) => B.findIndex((b) => b.name === 'Bip01_' + k),
    head = at('Head'),
    chest = at('Spine2');
  if (n < 3 || head < 0 || chest < 0) {
    plans.set(B, null);
    return null;
  }
  const bind = bindOf(def),
    w = Array.from({ length: n }, (_, k) => bind(first + k)[0]),
    len = w.slice(1).map((v, k) => v.distanceTo(w[k])),
    turn = new Map<number, THREE.Quaternion>(),
    body = BODY.filter(([a, , b]) => at(a) >= 0 && at(b) >= 0).map(([a, da, b, db, thick]) => {
      const A = at(a),
        E = at(b),
        pa = new THREE.Vector3().fromArray(da),
        pb = new THREE.Vector3().fromArray(db);
      ends[0].copy(bind(A)[0]).add(pa);
      ends[1].copy(bind(E)[0]).add(pb);
      /* where it lies in the bind pose nothing pushes it */ return { a: A, b: E, pa, pb, r: w.map((p) => Math.min(thick, away(p, ends[0], ends[1], v1))) };
    });
  for (const i of [head, chest, ...body.flatMap((c) => [c.a, c.b])]) if (!turn.has(i)) turn.set(i, bind(i)[1].invert());
  let sum = 0;
  const all = len.reduce((a, b) => a + b, 0),
    low = [0, ...len.map((l) => Math.min(1, Math.max(0, ((sum += l) / all - 0.12) / 0.5)))].map((t) => t * t * (3 - 2 * t));
  r = {
    n,
    first,
    head,
    chest,
    p: [head, chest].map((i) => w.map((v) => v.clone().sub(bind(i)[0]))),
    low,
    len,
    span: w.slice(2).map((v, k) => v.distanceTo(w[k]) * 0.9),
    dir: len.map((_, k) => w[k + 1].clone().sub(w[k]).normalize()),
    turn,
    body,
  };
  plans.set(B, r);
  return r;
}

export class Braid {
  private x: Float64Array;
  private v: Float64Array;
  private t: Float64Array;
  private was: Float64Array;
  private push: Float64Array;
  /** the capsules now: two ends each */ private c: THREE.Vector3[];
  private new = true;
  private at = new THREE.Vector3();
  private last = new THREE.Vector3();
  private yaw: number | null = null;
  private constructor(private plan: Plan) {
    [this.x, this.v, this.t, this.was, this.push] = Array.from({ length: 5 }, () => new Float64Array(plan.n * 3));
    this.c = plan.body.flatMap(() => [new THREE.Vector3(), new THREE.Vector3()]);
  }
  static of(def: CharDef) {
    const p = plan(def);
    return p && new Braid(p);
  }
  /** The next time it starts from rest: she was not in sight. */
  rest() {
    this.new = true;
  }
  /** After the pose and after whatever moves the arms, before the bones go out. `yaw` null: something carries her, and the air stands still for her. */
  step(dt: number, mp: Float32Array, mq: Float32Array, root: THREE.Object3D, yaw: number | null) {
    const { n, first, head, chest, p, low, len, span, dir, turn, body } = this.plan,
      { x, v, t, was, push, c } = this,
      place = (i: number, d: THREE.Vector3, out: THREE.Vector3) => {
        out.copy(d).applyQuaternion(q1.fromArray(mq, i * 4).multiply(turn.get(i)!));
        out.x += mp[i * 3];
        out.y += mp[i * 3 + 1];
        out.z += mp[i * 3 + 2];
      };
    for (let k = 0; k < n; k++) {
      place(head, p[0][k], v1);
      place(chest, p[1][k], v2);
      v1.lerp(v2, low[k]).toArray(t, k * 3);
    }
    body.forEach((b, i) => {
      place(b.a, b.pa, c[i * 2]);
      place(b.b, b.pb, c[i * 2 + 1]);
    });
    const S = root.scale.y || 1,
      P = root.position,
      rx = v1.set(t[0], t[1], t[2]).distanceTo(this.last);
    this.last.copy(v1);
    let mx = 0,
      my = 0,
      mz = 0,
      wx = 0,
      wz = 0;
    if (this.new || rx > 0.35) {
      /* another pose at once, no movement */ this.new = false;
      x.set(t);
      v.fill(0);
    } else if (yaw !== null && this.yaw !== null && dt > 0) {
      const dx = this.at.x - P.x,
        dy = this.at.y - P.y,
        dz = this.at.z - P.z,
        l = Math.hypot(dx, dy, dz),
        keep = l > 1.5 ? 0 : Math.min(1, (9 * dt) / Math.max(1e-6, l)) / S,
        cos = Math.cos(yaw),
        sin = Math.sin(yaw),
        a = l > 1.5 ? 0 : this.yaw - yaw,
        C = Math.cos(a),
        N = Math.sin(a);
      mx = (dx * cos - dz * sin) * keep;
      my = dy * keep;
      mz = (dx * sin + dz * cos) * keep;
      for (let i = 0; i < x.length; i += 3) {
        const X = x[i],
          U = v[i];
        x[i] = X * C + x[i + 2] * N + mx;
        x[i + 1] += my;
        x[i + 2] = x[i + 2] * C - X * N + mz;
        v[i] = U * C + v[i + 2] * N;
        v[i + 2] = v[i + 2] * C - U * N;
      }
      if (Hang.air) {
        const g = 0.8 + 0.4 * Math.sin(P.x * 0.4 + performance.now() * 0.0017);
        wx = (Hang.air.x * cos - Hang.air.y * sin) * g;
        wz = (Hang.air.x * sin + Hang.air.y * cos) * g;
      }
    }
    this.at.copy(P);
    this.yaw = yaw;
    if (dt > 0) {
      mx /= -dt;
      my /= -dt;
      mz /= -dt;
      const steps = Math.min(6, Math.max(1, Math.round(dt * 90))),
        h = dt / steps,
        /* what the shoulder carries leans with the chest */ up = v2.copy(UP).applyQuaternion(q1.fromArray(mq, chest * 4).multiply(turn.get(chest)!)),
        gx = 9.8 * CARRY * up.x,
        gy = 9.8 * (CARRY * up.y - 1),
        gz = 9.8 * CARRY * up.z;
      for (let e = 0; e < steps; e++) {
        was.set(x);
        push.fill(0);
        x[0] = t[0];
        x[1] = t[1];
        x[2] = t[2];
        for (let k = 1; k < n; k++) {
          const i = k * 3,
            f = k / (n - 1),
            hold = HOLD[0] * (1 - f) ** 3 + HOLD[1],
            air = AIR * Math.min(14, Math.hypot(wx - v[i], v[i + 1], wz - v[i + 2])),
            q = 1 / (1 + h * (air + WITH));
          v[i] = (v[i] + h * (hold * (t[i] - x[i]) + gx + air * wx + WITH * mx)) * q;
          v[i + 1] = (v[i + 1] + h * (hold * (t[i + 1] - x[i + 1]) + gy + WITH * my)) * q;
          v[i + 2] = (v[i + 2] + h * (hold * (t[i + 2] - x[i + 2]) + gz + air * wz + WITH * mz)) * q;
          for (let a = 0; a < 3; a++) x[i + a] += v[i + a] * h;
        }
        for (let pass = 0; pass < 4; pass++) {
          for (let k = 1; k < n; k++) {
            if (k > 1) this.apart(k * 3, k * 3 - 6, span[k - 2], false);
            this.apart(k * 3, k * 3 - 3, len[k - 1], true);
          }
          for (let i = 3; i < x.length; i++) push[i] -= x[i];
          for (let k = 1; k < n; k++) {
            this.near(k);
            this.out(k);
          }
          for (let i = 3; i < x.length; i++) push[i] += x[i];
        }
        for (let i = 3; i < x.length; i++) v[i] = Math.max(-9, Math.min(9, (x[i] - was[i] - (1 - KEEP) * push[i]) / h));
      }
    }
    q1.fromArray(mq, head * 4).multiply(turn.get(head)!);
    const top = q1.clone();
    q1.fromArray(mq, chest * 4).multiply(turn.get(chest)!);
    const bottom = q1.clone();
    for (let k = 0; k < n; k++) {
      const i = k * 3,
        s = Math.min(k, n - 2),
        b = first + k;
      q2.slerpQuaternions(top, bottom, low[k]);
      v1.copy(dir[s]).applyQuaternion(q2);
      v2.set(x[s * 3 + 3] - x[s * 3], x[s * 3 + 4] - x[s * 3 + 1], x[s * 3 + 5] - x[s * 3 + 2]).normalize();
      q1.setFromUnitVectors(v1, v2)
        .multiply(q2)
        .toArray(mq, b * 4);
      mp[b * 3] = x[i];
      mp[b * 3 + 1] = x[i + 1];
      mp[b * 3 + 2] = x[i + 2];
    }
  }
  /** Points i and j go to the distance l, or only apart if they are nearer; the first one is held by the head. */
  private apart(i: number, j: number, l: number, exact: boolean) {
    const x = this.x,
      dx = x[i] - x[j],
      dy = x[i + 1] - x[j + 1],
      dz = x[i + 2] - x[j + 2],
      d = Math.hypot(dx, dy, dz) || 1e-6;
    if (!exact && d >= l) return;
    const f = (l - d) / d,
      a = j ? f * 0.5 : f,
      b = f - a;
    x[i] += dx * a;
    x[i + 1] += dy * a;
    x[i + 2] += dz * a;
    x[j] -= dx * b;
    x[j + 1] -= dy * b;
    x[j + 2] -= dz * b;
  }
  /** Not too far from its place: the braid stays on its own side however she whirls round. */
  private near(k: number) {
    const { x, t } = this,
      i = k * 3,
      most = 0.012 + FAR * (k / (this.plan.n - 1)) ** 1.4,
      dx = x[i] - t[i],
      dy = x[i + 1] - t[i + 1],
      dz = x[i + 2] - t[i + 2],
      d = Math.hypot(dx, dy, dz);
    if (d <= most) return;
    x[i] = t[i] + (dx * most) / d;
    x[i + 1] = t[i + 1] + (dy * most) / d;
    x[i + 2] = t[i + 2] + (dz * most) / d;
  }
  /** Out of the body. */
  private out(k: number) {
    const x = this.x,
      i = k * 3;
    this.plan.body.forEach((b, j) => {
      const d = away(v1.set(x[i], x[i + 1], x[i + 2]), this.c[j * 2], this.c[j * 2 + 1], v2);
      if (d >= b.r[k] || d < 1e-6) return;
      const f = b.r[k] / d - 1;
      x[i] += v2.x * f;
      x[i + 1] += v2.y * f;
      x[i + 2] += v2.z * f;
    });
  }
}
