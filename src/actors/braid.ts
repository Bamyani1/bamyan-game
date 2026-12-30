/** A braid over one shoulder: a short chain of bones that no recording moves. Its weight, her steps, the wind and her own body do.
 *  A chain that is pushed out of capsules is how the spring bones of three-vrm (MIT) work too; ours is plain numbers in the space of the body, like the skirt in hang.ts. */
import * as THREE from 'three';
import { bindOf, Hang } from './hang';
import type { BoneDef, CharDef } from './rig';

/** Bones named braid_0, braid_1 and so on, from the nape down; the last one marks the tip. */
export const isBraid = (n: string) => n.startsWith('braid_');
/** What it may not go through besides her clothes: from a point beside one bone to a point beside another, in metres of the bind pose from there, and how thick. */
const BODY: [string, number[], string, number[], number][] = [
  ['Neck', [0, 0, 0.002], 'Head', [0, 0.06, 0.004], 0.06],
  ['Head', [0, 0.075, 0.012], 'Head', [0, 0.12, 0.004], 0.088],
  ['L_UpperArm', [0, 0, 0], 'L_Forearm', [0, 0, 0], 0.055],
];
/** The clothes that it lies on, as spots of their surface: how far from the braid they still count, how far one is from the next, and how wide each one works, metres. */
const REACH = 0.13,
  APART = 0.016,
  WIDE = 0.05,
  /** half the thickness of the braid */ THICK = 0.0135;
/** Pull towards the place where it lies, at the nape and at the tip. */
const HOLD = [220, 75],
  /** how much of its weight the shoulder carries while she stands */ CARRY = 0.4,
  /** how strongly it goes along with the clothes under it */ WITH = 9,
  /** pull of the air, times the square of its speed */ AIR = 0.06,
  /** so far the tip may leave its place, metres */ FAR = 0.085,
  /** of a push of the body so much stays as speed */ KEEP = 0.1;

interface Plan {
  n: number;
  first: number;
  head: number;
  chest: number;
  /** each point goes with these bones: which, how much, and seen from there */ rides: { b: number; w: number; p: THREE.Vector3 }[][];
  bed: Bed;
  /** how much it goes with the chest */ low: number[];
  len: number[];
  /** shortest way past one point: it does not fold up */ span: number[];
  dir: THREE.Vector3[];
  turn: Map<number, THREE.Quaternion>;
  body: { a: number; b: number; pa: THREE.Vector3; pb: THREE.Vector3; r: number[] }[];
}
interface Bed {
  n: number;
  bones: number[];
  /** four bones for each spot (index in `bones`), how much, and spot and normal seen from there */ j: Uint8Array;
  w: Float32Array;
  p: Float32Array;
  no: Float32Array;
  /** the spots that each point of the braid may touch */ sees: number[][];
  /** and how far it stays over them */ over: number[];
}
/** The outside of her clothes round the line `w`, in the bind pose: points, normals and bones. */
function spots(def: CharDef, w: THREE.Vector3[], bind: (i: number) => [THREE.Vector3, THREE.Quaternion]) {
  const all: { p: THREE.Vector3; n: THREE.Vector3; on: [number, number][] }[] = [],
    M = new THREE.Matrix4(),
    S = new THREE.Vector3();
  def.base.decompose(new THREE.Vector3(), new THREE.Quaternion(), S);
  for (const m of def.meshes) {
    if (!/_(cloth|gear)$/.test(([m.mat].flat()[0] as THREE.Material).name)) continue;
    const { position, normal, skinIndex, skinWeight } = m.geo.attributes;
    M.compose(...bind(m.joints[0]), S).multiply(m.inv[0]);
    for (let i = 0; i < position.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(M);
      if (w.every((q) => q.distanceToSquared(p) > REACH * REACH)) continue;
      const on = [0, 1, 2, 3].map((c): [number, number] => [m.joints[skinIndex.getComponent(i, c)], skinWeight.getComponent(i, c)]);
      all.push({ p, n: new THREE.Vector3().fromBufferAttribute(normal, i).transformDirection(M), on: on.filter((o) => o[1] > 0.01) });
    }
  }
  const d = new THREE.Vector3(),
    r: typeof all = [];
  for (const a of all) {
    if (r.some((b) => b.p.distanceToSquared(a.p) < APART * APART && b.n.dot(a.n) > 0.5)) continue;
    /* another cloth lies over it */ if (all.some((b) => (d.subVectors(b.p, a.p).lengthSq() < 9e-4 && d.dot(a.n) > 0.003 && d.dot(a.n) ** 2 > 0.7 * d.lengthSq()))) continue;
    r.push(a);
  }
  return r;
}
/** How far x is over the spots `see`, which stand at `P` with the normals `N`: their planes run together softly. The way out goes to `out`. */
function over(x: number, y: number, z: number, see: number[], P: Float32Array, N: Float32Array, out: THREE.Vector3) {
  let W = 0,
    h = 0;
  out.set(0, 0, 0);
  for (const s of see) {
    const i = s * 3,
      dx = x - P[i],
      dy = y - P[i + 1],
      dz = z - P[i + 2],
      u = 1 - (dx * dx + dy * dy + dz * dz) / (WIDE * WIDE);
    if (u <= 0) continue;
    const w = u ** 4;
    W += w;
    h += w * (dx * N[i] + dy * N[i + 1] + dz * N[i + 2]);
    out.x += w * N[i];
    out.y += w * N[i + 1];
    out.z += w * N[i + 2];
  }
  if (W < 1e-6 || out.lengthSq() < 1e-9) return 9;
  out.normalize();
  return h / W;
}
const plans = new WeakMap<BoneDef[], Plan | null>();
const ends = [new THREE.Vector3(), new THREE.Vector3()],
  v1 = new THREE.Vector3(),
  v2 = new THREE.Vector3(),
  q1 = new THREE.Quaternion(),
  q2 = new THREE.Quaternion(),
  _m = new THREE.Matrix4(),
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
  let sum = 0;
  const all = len.reduce((a, b) => a + b, 0),
    low = [0, ...len.map((l) => Math.min(1, Math.max(0, ((sum += l) / all - 0.12) / 0.5)))].map((t) => t * t * (3 - 2 * t)),
    L = spots(def, w, bind),
    bones = [...new Set(L.flatMap((s) => s.on.map((o) => o[0])))],
    bed: Bed = { n: L.length, bones, j: new Uint8Array(L.length * 4), w: new Float32Array(L.length * 4), p: new Float32Array(L.length * 12), no: new Float32Array(L.length * 12), sees: [], over: [] };
  L.forEach((s, i) =>
    s.on.forEach(([b, k], c) => {
      bed.j[i * 4 + c] = bones.indexOf(b);
      bed.w[i * 4 + c] = k;
      v1.subVectors(s.p, bind(b)[0]).toArray(bed.p, i * 12 + c * 3);
      s.n.toArray(bed.no, i * 12 + c * 3);
    }),
  );
  bed.sees = w.map((q) => L.map((_, i) => i).filter((i) => L[i].p.distanceTo(q) < REACH && v1.subVectors(q, L[i].p).dot(L[i].n) > 0));
  const P = new Float32Array(L.flatMap((s) => s.p.toArray())),
    N = new Float32Array(L.flatMap((s) => s.n.toArray()));
  bed.over = w.map((q, k) => Math.min(THICK, over(q.x, q.y, q.z, bed.sees[k], P, N, v1)));
  const rides = w.map((q, k) => {
    const m = new Map([[head, 1 - low[k]]]);
    let W = 0;
    const near = L.map((s) => ({ s, w: 1 / (1e-5 + s.p.distanceToSquared(q)) }))
      .sort((a, b) => b.w - a.w)
      .slice(0, 8);
    for (const e of near) W += e.w;
    for (const e of near) for (const [b, f] of e.s.on) m.set(b, (m.get(b) ?? 0) + (low[k] * f * e.w) / W);
    if (!near.length) m.set(chest, low[k]);
    const all = [...m].filter((e) => e[1] > 0.01),
      one = all.reduce((a, e) => a + e[1], 0);
    return all.map(([b, f]) => ({ b, w: f / one, p: q.clone().sub(bind(b)[0]) }));
  });
  for (const i of [head, chest, ...bones, ...body.flatMap((c) => [c.a, c.b])]) if (!turn.has(i)) turn.set(i, bind(i)[1].invert());
  r = {
    n,
    first,
    head,
    chest,
    rides,
    bed,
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
  /** its place in the last picture, then the speed of its place */ private o: Float64Array;
  /** the capsules now: two ends each */ private c: THREE.Vector3[];
  /** the spots of the clothes now, and their normals */ private bp: Float32Array;
  private bn: Float32Array;
  /** how each bone under the clothes is turned now */ private turns: number[][];
  private new = true;
  private at = new THREE.Vector3();
  private last = new THREE.Vector3();
  private yaw: number | null = null;
  private constructor(private plan: Plan) {
    [this.x, this.v, this.t, this.was, this.push, this.o] = Array.from({ length: 6 }, () => new Float64Array(plan.n * 3));
    this.c = plan.body.flatMap(() => [new THREE.Vector3(), new THREE.Vector3()]);
    [this.bp, this.bn] = [new Float32Array(plan.bed.n * 3), new Float32Array(plan.bed.n * 3)];
    this.turns = plan.bed.bones.map(() => new THREE.Matrix4().toArray());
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
    const { n, first, head, chest, rides, low, len, span, dir, turn, body } = this.plan,
      { x, v, t, o, was, push, c } = this,
      place = (i: number, d: THREE.Vector3, out: THREE.Vector3) => {
        out.copy(d).applyQuaternion(q1.fromArray(mq, i * 4).multiply(turn.get(i)!));
        out.x += mp[i * 3];
        out.y += mp[i * 3 + 1];
        out.z += mp[i * 3 + 2];
      };
    rides.forEach((on, k) => {
      v2.set(0, 0, 0);
      for (const o of on) {
        place(o.b, o.p, v1);
        v2.addScaledVector(v1, o.w);
      }
      v2.toArray(t, k * 3);
    });
    this.lay(mp, mq);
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
      o.set(t);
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
          U = v[i],
          O = o[i];
        x[i] = X * C + x[i + 2] * N + mx;
        x[i + 1] += my;
        x[i + 2] = x[i + 2] * C - X * N + mz;
        o[i] = O * C + o[i + 2] * N + mx;
        o[i + 1] += my;
        o[i + 2] = o[i + 2] * C - O * N + mz;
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
      for (let i = 0; i < o.length; i++) o[i] = Math.max(-12, Math.min(12, (t[i] - o[i]) / dt));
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
            hold = HOLD[0] * (1 - f) ** 1.5 + HOLD[1],
            air = AIR * Math.min(14, Math.hypot(wx - v[i], v[i + 1], wz - v[i + 2])),
            q = 1 / (1 + h * (air + WITH));
          v[i] = (v[i] + h * (hold * (t[i] - x[i]) + gx + air * wx + WITH * o[i])) * q;
          v[i + 1] = (v[i + 1] + h * (hold * (t[i + 1] - x[i + 1]) + gy + WITH * o[i + 1])) * q;
          v[i + 2] = (v[i + 2] + h * (hold * (t[i + 2] - x[i + 2]) + gz + air * wz + WITH * o[i + 2])) * q;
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
    o.set(t);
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
  /** Where the clothes are now. */
  private lay(mp: Float32Array, mq: Float32Array) {
    const { bed, turn } = this.plan,
      { bp, bn } = this,
      R = this.turns;
    bed.bones.forEach((b, k) => _m.makeRotationFromQuaternion(q1.fromArray(mq, b * 4).multiply(turn.get(b)!)).toArray(R[k]));
    bp.fill(0);
    bn.fill(0);
    for (let i = 0; i < bed.n; i++)
      for (let c = 0; c < 4; c++) {
        const w = bed.w[i * 4 + c];
        if (!w) continue;
        const j = bed.j[i * 4 + c],
          m = R[j],
          o = i * 12 + c * 3,
          x = bed.p[o],
          y = bed.p[o + 1],
          z = bed.p[o + 2],
          X = bed.no[o],
          Y = bed.no[o + 1],
          Z = bed.no[o + 2];
        for (let a = 0; a < 3; a++) {
          bp[i * 3 + a] += w * (m[a] * x + m[a + 4] * y + m[a + 8] * z + mp[bed.bones[j] * 3 + a]);
          bn[i * 3 + a] += w * (m[a] * X + m[a + 4] * Y + m[a + 8] * Z);
        }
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
  /** Out of the body and off the clothes. */
  private out(k: number) {
    const x = this.x,
      i = k * 3,
      { sees, over: far } = this.plan.bed,
      d = far[k] - over(x[i], x[i + 1], x[i + 2], sees[k], this.bp, this.bn, v1);
    if (d > 0) {
      x[i] += v1.x * d;
      x[i + 1] += v1.y * d;
      x[i + 2] += v1.z * d;
    }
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
