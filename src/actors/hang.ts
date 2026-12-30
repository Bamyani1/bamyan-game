/** Cloth that hangs free: the skirt of a perahan in eight strips and the two ends of a scarf, each on two bones of its own that no recording moves. Weight, wind and the legs do: the skirt trails, opens at the slits and lies over the thighs of somebody who sits.
 *  Spring bones of three-vrm (MIT) do the same for bones in the scene graph, one by one; ours are plain numbers, and neighbours hold on to each other. */
import * as THREE from 'three';
import type { BoneDef, CharDef, MeshDef } from './rig';
import { SEAM } from './shirt';

const DEG = Math.PI / 180,
  ROUND = [-70, -25, 25, 70, 110, 155, -155, -110].map((a) => a * DEG),
  STRIPS = ROUND.length + 2;
/** Strips that hold on to the next one; at the sides (the last two) most shirts are open, but a sewn one is closed. */
const LINKS = [0, 1, 2, 4, 5, 6, 3, 7],
  next = (a: number) => (a + 1) % ROUND.length,
  MID = LINKS.map((a) => {
    const m = Math.atan2(Math.sin(ROUND[a]) + Math.sin(ROUND[next(a)]), Math.cos(ROUND[a]) + Math.cos(ROUND[next(a)]));
    return { sin: Math.sin(m), cos: Math.cos(m) };
  }),
  OPEN = LINKS.slice(0, 6),
  half = new Float64Array(3);
/** Bind height over the ground, half width and half depth (front, back) of the skirt at the belt, in the middle and at the hem, for hips 0.864 m high. */
const SHAPE = [
    [0.87, 0.19, 0.15, 0.13],
    [0.705, 0.212, 0.175, 0.155],
    [0.54, 0.232, 0.19, 0.18],
  ],
  ENDS = [
    [1.4, 0.125],
    [1.27, 0.15],
    [1.14, 0.155],
  ];
/** How much of the push of a leg the cloth keeps as speed: with all of it a running man threw his shirt up level, like a board. */
const KEEP = 0.15;
/** So far the hem may sink into the leg of sewn trousers, which are drawn behind it: the cloth bends down over the leg and does not stand out. */
const SINK = 0.03;
const THIGH = 0.116,
  CALF = 0.088,
  H0 = 0.864;
/** Where strip i starts, bends and ends in the bind pose. */
const points = (i: number, u: number) =>
  i < ROUND.length
    ? SHAPE.map(([y, rx, f, b]) => new THREE.Vector3(Math.sin(ROUND[i]) * rx, y, Math.cos(ROUND[i]) * (Math.abs(ROUND[i]) < 1.6 ? f : b)).multiplyScalar(u))
    : ENDS.map(([y, z]) => new THREE.Vector3(i === ROUND.length ? 0.055 : -0.055, y, z).multiplyScalar(u));
const step = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const isBone = (n: string) => n.startsWith('cloth_');

/** Adds the bones to a character and gives them the cloth that hangs: call it when the points know where they are (aBd). `cloth` is the mark of cloth there. */
export function hang(bones: BoneDef[], meshes: MeshDef[], world: Map<string, THREE.Matrix4>, cloth: number) {
  const at = (n: string) => bones.findIndex((b) => b.name === 'Bip01_' + n),
    pel = at('Pelvis'),
    top = at('Spine2');
  if (pel < 0 || top < 0 || at('L_Foot') < 0 || at('R_Foot') < 0) return;
  const s = new THREE.Vector3(),
    first = bones.length,
    B: THREE.Matrix4[] = [],
    I = new THREE.Quaternion(),
    P = new THREE.Vector3(),
    Q = new THREE.Quaternion();
  world.get(bones[pel].name)!.decompose(P, Q, s);
  const u = P.y / H0,
    bs = s.y;
  for (let i = 0; i < STRIPS; i++) {
    const p = i < ROUND.length ? pel : top;
    world.get(bones[p].name)!.decompose(P, Q, s);
    Q.invert();
    points(i, u)
      .slice(0, 2)
      .forEach((v, k) => {
        bones.push({ name: `cloth_${i}${'ab'[k]}`, parent: p, pos: v.clone().sub(P).applyQuaternion(Q).divideScalar(bs), quat: Q.clone() });
        B.push(new THREE.Matrix4().compose(v, I, new THREE.Vector3(bs, bs, bs)).invert());
      });
  }
  for (const m of meshes) {
    const n0 = m.joints.length,
      M = world.get(bones[m.joints[0]].name)!.clone().multiply(m.inv[0]);
    m.joints = [...m.joints, ...B.map((_, k) => first + k)];
    m.inv = [...m.inv, ...B.map((b) => b.clone().multiply(M))];
    const g = m.geo,
      bd = g.attributes.aBd,
      si = g.attributes.skinIndex,
      sw = g.attributes.skinWeight,
      name = ([m.mat].flat()[0] as THREE.Material).name,
      own = /^jan_/.test(name),
      scarf = own || /_cowl/.test(name);
    if (!bd || !si || /^(woman|w_|c_dress|girl)|_(head|hat|cap|opacity|hair|beard)|^jan_(?!cloth|far)|^laila_/.test(name)) continue;
    const J = new Uint16Array(si.count * 4),
      W = new Float32Array(si.count * 4),
      split = /_(coat|chapan)$/.test(name),
      /* its side seams are closed */ made = /_body$/.test(name) && !!([m.mat].flat()[0] as THREE.Material).userData.sewn;
    let any = false,
      foot = 9;
    if (!scarf) for (let i = 0; i < si.count; i++) if (bd.getW(i) === cloth && Math.abs(bd.getX(i)) < 0.36 * u) foot = Math.min(foot, bd.getY(i) / u);
    if (foot < 0.4) continue; /* one piece with the trousers: no skirt */
    for (let i = 0; i < si.count; i++) {
      for (let c = 0; c < 4; c++) {
        J[i * 4 + c] = si.getComponent(i, c);
        W[i * 4 + c] = sw.getComponent(i, c);
      }
      const x = bd.getX(i) / u,
        y = bd.getY(i) / u,
        z = bd.getZ(i) / u;
      let k = 0,
        a = 0,
        b = 0,
        f = 0,
        low = 0;
      if (scarf) {
        const top = own ? 1.37 : 1.42;
        if (z < 0.05 || y > top || (own && Math.round((bd.getW(i) % 1) * 20) !== 4)) continue;
        k = step((top - y) / 0.07) * (own ? 0.85 : 1);
        a = b = ROUND.length + (x > 0 ? 0 : 1);
        if (own) {
          a = ROUND.length;
          b = a + 1;
          f = step(0.5 - x / 0.12); /* one cloth with a point in the middle, not two ends */
        }
        low = step((top - 0.1 - y) / 0.1);
      } else {
        if (bd.getW(i) !== cloth || y > 0.93 || Math.abs(x) > 0.36) continue;
        k = step((0.93 - y) / 0.1);
        low = step((0.76 - y) / 0.11);
        const t = Math.atan2(x, z),
          cut = made ? 0 : step((0.8 - y) / 0.06),
          fore = z > SEAM;
        let d = 1e9;
        ROUND.forEach((r, j) => {
          const e = Math.atan2(Math.sin(t - r), Math.cos(t - r));
          if (e >= 0 && e < d) {
            d = e;
            a = j;
          }
        });
        b = (a + 1) % ROUND.length;
        f = d / Math.abs(Math.atan2(Math.sin(ROUND[b] - ROUND[a]), Math.cos(ROUND[b] - ROUND[a])));
        if (a === 3 || a === 7) f += ((a === 3 ? !fore : fore) ? 1 - f : -f) * cut;
        else if (split && a === 1) f = x > 0 ? 1 : 0; /* open in front */
      }
      if (k <= 0) continue;
      any = true;
      const w = new Map<number, number>(),
        most = [0, 1, 2, 3]
          .map((c) => [J[i * 4 + c], W[i * 4 + c]])
          .sort((p, q) => q[1] - p[1])
          .slice(0, 2),
        sum = most[0][1] + most[1][1] || 1,
        add = (j: number, v: number) => {
          if (v > 0) w.set(j, (w.get(j) ?? 0) + v);
        };
      for (const [j, v] of most) add(j, (v / sum) * (1 - k));
      for (const [j, v] of [
        [a, 1 - f],
        [b, f],
      ]) {
        add(n0 + j * 2, v * k * (1 - low));
        add(n0 + j * 2 + 1, v * k * low);
      }
      const best = [...w].sort((p, q) => q[1] - p[1]).slice(0, 4),
        all = best.reduce((p, q) => p + q[1], 0);
      for (let c = 0; c < 4; c++) {
        J[i * 4 + c] = best[c]?.[0] ?? 0;
        W[i * 4 + c] = (best[c]?.[1] ?? 0) / all;
      }
    }
    if (any) {
      g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
    }
  }
}

/** The ends of the scarf are one sheet that was sewn on inside out: the light fell on their back, so they looked blue and dark. */
export function outward(g: THREE.BufferGeometry) {
  const bd = g.attributes.aBd,
    no = g.attributes.normal,
    ix = g.index;
  if (!bd || !no || !ix) return;
  const N = new Float32Array(no.count * 3),
    I = Array.from(ix.array),
    turned = new Set<number>();
  for (let i = 0; i < no.count; i++) for (let c = 0; c < 3; c++) N[i * 3 + c] = no.getComponent(i, c);
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t], I[t + 1], I[t + 2]];
    if ([a, b, c].some((i) => bd.getZ(i) < 0.05 || bd.getY(i) > 1.4)) continue;
    const z = (bd.getX(b) - bd.getX(a)) * (bd.getY(c) - bd.getY(a)) - (bd.getY(b) - bd.getY(a)) * (bd.getX(c) - bd.getX(a));
    if (z >= 0) continue;
    I[t + 1] = c;
    I[t + 2] = b;
    for (const i of [a, b, c]) turned.add(i);
  }
  for (const i of turned) for (let c = 0; c < 3; c++) N[i * 3 + c] *= -1;
  g.setIndex(I);
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
}

interface Strip {
  /** the bone it hangs from */ on: number;
  /** start, bend and end, seen from there in the bind pose */ p: THREE.Vector3[];
  first: number;
  sin: number;
  cos: number;
  len: number[];
  dir: THREE.Vector3[];
  back: boolean;
  thigh: THREE.Vector3[];
  leg: number;
}
interface Plan {
  strips: Strip[];
  turn: Map<number, THREE.Quaternion>;
  legs: number[][];
  pel: number;
  u: number;
  /** sewn trousers are cut close to the leg: the shirt may come nearer */ slim: number;
}
/** Place and turn of a bone in the bind pose, in the space of the body. */
export function bindOf(def: CharDef) {
  const S = new THREE.Vector3(),
    P0 = new THREE.Vector3(),
    Q0 = new THREE.Quaternion();
  def.base.decompose(P0, Q0, S);
  const bind = (i: number): [THREE.Vector3, THREE.Quaternion] => {
    if (i < 0) return [P0.clone(), Q0.clone()];
    const { parent, pos, quat } = def.bones[i],
      [p, q] = bind(parent);
    return [pos.clone().multiplyScalar(S.y).applyQuaternion(q).add(p), q.multiply(quat)];
  };
  return bind;
}
const plans = new WeakMap<BoneDef[], Plan | null>();
function plan(def: CharDef): Plan | null {
  let r = plans.get(def.bones);
  if (r !== undefined) return r;
  const B = def.bones,
    first = B.findIndex((b) => isBone(b.name)),
    at = (n: string) => B.findIndex((b) => b.name === 'Bip01_' + n);
  if (first < 0) {
    plans.set(B, null);
    return null;
  }
  const bind = bindOf(def),
    pel = at('Pelvis'),
    legs = ['L', 'R'].map((s) => ['Thigh', 'Calf', 'Foot'].map((n) => at(`${s}_${n}`))),
    hip = legs.map((l) => bind(l[0])[0]),
    turn = new Map<number, THREE.Quaternion>();
  for (const i of [pel, at('Spine2'), legs[0][0], legs[1][0]]) turn.set(i, bind(i)[1].invert());
  const u = bind(pel)[0].y / H0;
  const strips = Array.from({ length: STRIPS }, (_, i): Strip => {
    const f = first + i * 2,
      on = B[f].parent,
      o = bind(on)[0],
      w = points(i, u),
      a = ROUND[i] ?? 0,
      leg = w[0].x > 0 ? 0 : 1;
    return {
      on,
      p: w.map((v) => v.clone().sub(o)),
      first: f,
      sin: Math.sin(a),
      cos: Math.cos(a),
      len: [w[0].distanceTo(w[1]), w[1].distanceTo(w[2])],
      dir: [w[1].clone().sub(w[0]).normalize(), w[2].clone().sub(w[1]).normalize()],
      back: Math.abs(a) > 1.6,
      thigh: w.map((v) => v.clone().sub(hip[leg])),
      leg,
    };
  });
  plans.set(B, (r = { strips, turn, legs, pel, u, slim: def.meshes.some((m) => ([m.mat].flat()[0] as THREE.Material).userData.sewn) ? 0.95 : 1 }));
  return r;
}

/** How high the hips stand of somebody whose shirt hangs free; 0 for everybody else. */
export const hipsOf = (def: CharDef) => (plan(def)?.u ?? 0) * H0;
const q1 = new THREE.Quaternion(),
  qR = [new THREE.Quaternion(), new THREE.Quaternion()],
  qT = [new THREE.Quaternion(), new THREE.Quaternion()],
  v1 = new THREE.Vector3(),
  v2 = new THREE.Vector3(),
  v3 = new THREE.Vector3(),
  X = new THREE.Vector3(),
  F = new THREE.Vector3(),
  Y = new THREE.Vector3(0, 1, 0),
  U = new THREE.Vector3(),
  V = new THREE.Vector3();
/** Two pieces of each leg: start, length, and three axes (along, forward, to his left). */
const LEG = Array.from({ length: 4 }, () => ({ a: new THREE.Vector3(), l: 0, r: 0, d: new THREE.Vector3(), n: new THREE.Vector3(), s: new THREE.Vector3() }));
export class Hang {
  /** the wind of the world, m/s times one */ static air: { x: number; y: number } | null = null;
  /** place and speed of the bend and the end of each strip, in the space of the body */ private x = new Float64Array(STRIPS * 6);
  private v = new Float64Array(STRIPS * 6);
  private t = new Float64Array(STRIPS * 6);
  private o = new Float64Array(3);
  private o0 = new Float64Array(STRIPS * 3);
  private new = true;
  private px = 0;
  private py = 0;
  private pz = 0;
  private yaw: number | null = null;
  private constructor(private plan: Plan) {}
  static of(def: CharDef) {
    const p = plan(def);
    return p && new Hang(p);
  }
  /** The next time it starts from rest: he was not in sight. */
  rest() {
    this.new = true;
  }
  /** After the pose, before the bones go out. `yaw` null: something carries him, a car or a seat, and the air stands still for him. */
  step(dt: number, mp: Float32Array, mq: Float32Array, root: THREE.Object3D, yaw: number | null) {
    const { strips, turn, legs, pel, u, slim } = this.plan,
      { x, v, t, o0 } = this,
      links = slim < 1 ? LINKS : OPEN,
      S = root.scale.y || 1,
      n = Math.min(4, Math.max(1, Math.round(dt * 60))),
      h = dt / n;
    qR[0].fromArray(mq, pel * 4).multiply(turn.get(pel)!);
    qR[1].fromArray(mq, strips[STRIPS - 1].on * 4).multiply(turn.get(strips[STRIPS - 1].on)!);
    X.set(1, 0, 0).applyQuaternion(qR[0]);
    F.set(0, 0, 1).applyQuaternion(qR[1]);
    U.set(0, 1, 0).applyQuaternion(qR[0]);
    V.set(0, 1, 0).applyQuaternion(qR[1]);
    const stands = step((V.y - 0.5) / 0.25); /* the scarf of somebody upright swings, but does not stand out like a stick */
    let sit = 1,
      ahead = 0,
      squat = 1;
    for (let s = 0; s < 2; s++) {
      qT[s].fromArray(mq, legs[s][0] * 4).multiply(turn.get(legs[s][0])!);
      for (let k = 0; k < 2; k++) {
        const L = LEG[s * 2 + k];
        L.a.fromArray(mp, legs[s][k] * 3);
        L.d.fromArray(mp, legs[s][k + 1] * 3).sub(L.a);
        L.l = L.d.length() || 1;
        L.d.divideScalar(L.l);
        L.r = (k ? CALF : THIGH * (U.y < 0.6 ? 1 + (slim < 1 ? 0.2 : 0.34) * step((0.6 - U.y) / 0.4) : 1 - 0.24 * step((L.d.y + 0.75) / 0.5))) * u * slim;
        /* thighs flatten in a seat; on somebody who lies the shirt rests on the trousers */ L.n.crossVectors(L.d, X);
        if (L.n.lengthSq() < 0.01) L.n.set(0, 0, 1);
        L.n.normalize();
        L.s.crossVectors(L.n, L.d);
        if (!k) {
          sit = Math.min(sit, step((L.d.y + 0.75) / 0.35));
          if (L.d.dot(F) > 0) ahead = Math.max(ahead, step((L.d.y + 0.75) / 0.6));
        } else squat = Math.min(squat, step((-0.2 - L.d.dot(LEG[s * 2].d)) / 0.3));
      }
    }
    /* he sits on the ground: the back and the sides of the shirt lie about him on the floor */ const floor =
      sit * step((0.32 * u - mp[pel * 3 + 1]) / (0.12 * u));
    /* on his heels nothing is under him: the back of the shirt hangs down behind him, it is not tucked under his thighs */ squat *= sit * (1 - floor);
    const under = sit * (1 - squat);
    for (let i = 0; i < STRIPS; i++) {
      const s = strips[i],
        R = qR[i < ROUND.length ? 0 : 1],
        b = s.on * 3;
      for (let k = 0; k < 3; k++) {
        v1.copy(s.p[k]).applyQuaternion(R);
        v1.x += mp[b];
        v1.y += mp[b + 1];
        v1.z += mp[b + 2];
        if (s.back && k && squat > 0) {
          const o = i * 3;
          v2.set(o0[o] + (X.x * s.sin + F.x * s.cos) * 0.03 * k * u, o0[o + 1] - s.len[0] - (k > 1 ? s.len[1] : 0), o0[o + 2] + (X.z * s.sin + F.z * s.cos) * 0.03 * k * u);
          v1.lerp(v2, squat);
        }
        if (s.back && k && under > 0) {
          const l = legs[s.leg][0] * 3;
          v2.copy(s.thigh[k]).applyQuaternion(qT[s.leg]);
          v2.x += mp[l];
          v2.y += mp[l + 1];
          v2.z += mp[l + 2];
          v1.lerp(v2, under);
        }
        if (k && floor > 0 && (s.back || Math.abs(s.sin) > 0.9)) {
          const r = (k === 1 ? 0.2 : s.back ? 0.4 : 0.32) * u;
          v2.set(mp[pel * 3] + (X.x * s.sin + F.x * s.cos) * r, 0.02, mp[pel * 3 + 2] + (X.z * s.sin + F.z * s.cos) * r);
          v1.lerp(v2, floor);
        }
        if (k) v1.toArray(t, (i * 2 + k - 1) * 3);
        else v1.toArray(o0, i * 3);
      }
    }
    // what the world does with it while the body moves on
    if (Math.hypot(t[0] - this.last.x, t[1] - this.last.y, t[2] - this.last.z) > 0.35) this.new = true;
    /* another pose at once, no movement */ this.last.set(t[0], t[1], t[2]);
    const P = root.position;
    let wx = 0,
      wz = 0,
      mx = 0,
      my = 0,
      mz = 0;
    if (this.new) {
      this.new = false;
      x.set(t);
      v.fill(0);
    } else if (yaw !== null && this.yaw !== null && dt > 0) {
      const dx = this.px - P.x,
        dy = this.py - P.y,
        dz = this.pz - P.z,
        l = Math.hypot(dx, dy, dz),
        keep = l > 1.5 ? 0 : Math.min(1, (7 * dt) / Math.max(1e-6, l)),
        c = Math.cos(yaw),
        s = Math.sin(yaw),
        a = l > 1.5 ? 0 : this.yaw - yaw,
        C = Math.cos(a),
        N = Math.sin(a);
      mx = ((dx * c - dz * s) / S) * keep;
      mz = ((dx * s + dz * c) / S) * keep;
      my = (dy / S) * keep;
      for (let i = 0; i < x.length; i += 3) {
        const X0 = x[i],
          Z0 = x[i + 2],
          U = v[i],
          V = v[i + 2];
        x[i] = X0 * C + Z0 * N + mx;
        x[i + 1] += my;
        x[i + 2] = Z0 * C - X0 * N + mz;
        v[i] = U * C + V * N;
        v[i + 2] = V * C - U * N;
      }
      if (Hang.air) {
        const g = 0.7 + 0.5 * Math.sin(P.x * 0.4 + performance.now() * 0.0013) + 0.3 * Math.sin(P.z * 0.7 + performance.now() * 0.0041);
        wx = (Hang.air.x * c - Hang.air.y * s) * g;
        wz = (Hang.air.x * s + Hang.air.y * c) * g;
      }
    }
    this.px = P.x;
    this.py = P.y;
    this.pz = P.z;
    this.yaw = yaw;
    if (dt <= 0) return;
    mx /= -dt;
    my /= -dt;
    mz /= -dt;
    for (let e = 0; e < n; e++) {
      const old = (this.was ??= new Float64Array(x.length)),
        push = this.push;
      old.set(x);
      push.fill(0);
      for (let i = 0; i < x.length; i += 3) {
        const end = (i / 3) & 1,
          scarf = i >= ROUND.length * 6,
          k = scarf ? 20 : end ? 18 : 40,
          air = scarf ? 1.1 : 0.8,
          own = scarf ? 7.5 : 7,
          q = 1 / (1 + h * (air + own));
        v[i] = (v[i] + h * (k * (t[i] - x[i]) + air * wx + own * mx)) * q;
        v[i + 1] = (v[i + 1] + h * (k * (t[i + 1] - x[i + 1]) * 0.5 - (scarf ? 12 : 26) + own * my)) * q;
        v[i + 2] = (v[i + 2] + h * (k * (t[i + 2] - x[i + 2]) + air * wz + own * mz)) * q;
        x[i] += v[i] * h;
        x[i + 1] += v[i + 1] * h;
        x[i + 2] += v[i + 2] * h;
      }
      for (let pass = 0; pass < 2; pass++) {
        for (const a of links)
          for (let k = 0; k < 2; k++) {
            const p = (a * 2 + k) * 3,
              q = (next(a) * 2 + k) * 3,
              most = a % 4 === 3 ? 1.6 : 1.12,
              dx = x[q] - x[p],
              dy = x[q + 1] - x[p + 1],
              dz = x[q + 2] - x[p + 2],
              l = Math.hypot(dx, dy, dz) || 1e-6,
              r = v1.copy(strips[a].p[k + 1]).distanceTo(strips[next(a)].p[k + 1]),
              w = l > r * most ? r * most : l < r * 0.5 ? r * 0.5 : l;
            if (w === l) continue;
            const f = ((l - w) / l) * 0.5;
            x[p] += dx * f;
            x[p + 1] += dy * f;
            x[p + 2] += dz * f;
            x[q] -= dx * f;
            x[q + 1] -= dy * f;
            x[q + 2] -= dz * f;
          }
        /* a knee that comes between two strips takes both along */ links.forEach((a, i) => {
          for (let k = 0; k < 2; k++) {
            const p = (a * 2 + k) * 3,
              q = (next(a) * 2 + k) * 3;
            for (let c = 0; c < 3; c++) half[c] = (x[p + c] + x[q + c]) * 0.5;
            const X0 = half[0],
              Y0 = half[1],
              Z0 = half[2];
            this.legs(half, 0, MID[i], 0.004 + (k && slim < 1 ? SINK * (1 - 0.55 * sit) * u : 0));
            const dx = half[0] - X0,
              dy = half[1] - Y0,
              dz = half[2] - Z0;
            if (!dx && !dy && !dz) continue;
            x[p] += dx;
            x[q] += dx;
            x[p + 1] += dy;
            x[q + 1] += dy;
            x[p + 2] += dz;
            x[q + 2] += dz;
            for (const j of [p, q]) {
              push[j] += dx;
              push[j + 1] += dy;
              push[j + 2] += dz;
            }
          }
        });
        for (let i = 0; i < STRIPS; i++) {
          const s = strips[i];
          for (let k = 0; k < 2; k++) {
            const p = (i * 2 + k) * 3;
            if (i < ROUND.length) {
              for (let c = 0; c < 3; c++) push[p + c] -= x[p + c];
              this.legs(x, p, s, k && slim < 1 ? SINK * (1 - 0.55 * sit) * u : 0);
              for (let c = 0; c < 3; c++) push[p + c] += x[p + c];
              const lies = s.back ? under : Math.abs(s.sin) > 0.9 ? floor : 0;
              if (lies > 0) for (let c = 0; c < 3; c++) x[p + c] += (t[p + c] - x[p + c]) * lies;
            } else {
              const d = (x[p] - t[p]) * F.x + (x[p + 1] - t[p + 1]) * F.y + (x[p + 2] - t[p + 2]) * F.z;
              if (d < 0) {
                x[p] -= F.x * d;
                x[p + 1] -= F.y * d;
                x[p + 2] -= F.z * d;
              }
            }
            if (x[p + 1] < 0.015) x[p + 1] = 0.015;
            const A = k ? x : o0,
              a = k ? p - 3 : i * 3,
              D = i < ROUND.length ? U : stands > 0 ? Y : V,
              up = Math.max(
                0,
                (x[p] - A[a]) * D.x +
                  (x[p + 1] - A[a + 1]) * D.y +
                  (x[p + 2] - A[a + 2]) * D.z +
                  (i >= ROUND.length ? 1.05 * stands - 0.2 : slim < 1 && !s.back ? 0.65 - 0.55 * ahead : 0.1) * s.len[k],
              ) /* never over the belt; what a knee threw up in front falls again as soon as the thigh sinks */,
              dx = x[p] - A[a] - D.x * up,
              dy = x[p + 1] - A[a + 1] - D.y * up,
              dz = x[p + 2] - A[a + 2] - D.z * up,
              f = s.len[k] / (Math.hypot(dx, dy, dz) || 1e-6);
            x[p] = A[a] + dx * f;
            x[p + 1] = A[a + 1] + dy * f;
            x[p + 2] = A[a + 2] + dz * f;
          }
        }
      }
      for (let i = 0; i < x.length; i++) v[i] = Math.max(-9, Math.min(9, (x[i] - old[i] - (1 - KEEP) * push[i]) / h));
    }
    for (let i = 0; i < STRIPS; i++) {
      const s = strips[i],
        R = qR[i < ROUND.length ? 0 : 1];
      for (let k = 0; k < 2; k++) {
        const p = (i * 2 + k) * 3,
          b = s.first + k,
          A = k ? x : o0,
          a = k ? p - 3 : i * 3;
        v1.copy(s.dir[k]).applyQuaternion(R);
        v2.set(x[p] - A[a], x[p + 1] - A[a + 1], x[p + 2] - A[a + 2]).normalize();
        q1.setFromUnitVectors(v1, v2)
          .multiply(R)
          .toArray(mq, b * 4);
        mp[b * 3] = A[a];
        mp[b * 3 + 1] = A[a + 1];
        mp[b * 3 + 2] = A[a + 2];
      }
    }
  }
  private was: Float64Array | null = null;
  private push = new Float64Array(STRIPS * 6);
  private last = new THREE.Vector3();
  /** Each strip stays on its own side of both legs, however they swing. */
  private legs(x: Float64Array, p: number, s: { sin: number; cos: number }, less = 0) {
    for (const L of LEG) {
      v3.set(x[p] - L.a.x, x[p + 1] - L.a.y, x[p + 2] - L.a.z);
      const along = v3.dot(L.d);
      if (along < -0.02 || along > L.l + 0.04) continue;
      const f = v3.dot(L.n),
        l = v3.dot(L.s),
        side = l * s.cos - f * s.sin,
        out = l * s.sin + f * s.cos,
        r = L.r - less,
        need = Math.sqrt(Math.max(0, r * r - side * side));
      if (out >= need || need === 0) continue;
      const m = need - out;
      x[p] += (L.s.x * s.sin + L.n.x * s.cos) * m;
      x[p + 1] += (L.s.y * s.sin + L.n.y * s.cos) * m;
      x[p + 2] += (L.s.z * s.sin + L.n.z * s.cos) * m;
    }
  }
}
