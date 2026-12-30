// What a face shows on top of the pose: lids, eyes, jaw, lips and brows, and what makes one face differ from another.
import * as THREE from 'three';
import type { Rig } from './rig';

const qa = new THREE.Quaternion(),
  qb = new THREE.Quaternion(),
  qc = new THREE.Quaternion(),
  tQ = new THREE.Quaternion(),
  tR = new THREE.Quaternion(),
  va = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0),
  X = new THREE.Vector3(1, 0, 0),
  Z = new THREE.Vector3(0, 0, 1);

// ---- shapes of a feeling: Microsoft Rocketbox (MIT), turned into moves of our joints by tools/characters/moods/table.py ----
export const SHAPES = 'inner squint wide frown raise outer lower tight nose lip corner chin stretch thin press part droop shout'.split(' ');
/** The joints that take part: ten on the left side, mirrored for the right, and six in the middle. From MOUTH on speech needs them too. */
const SIDE = 'EyeBlinkTop EyeBlinkBottom InnerEyebrow OuterEyebrow Cheek Masseter Upperlip Caninus MouthCorner MouthBottom'.split(' '),
  MIDDLE = 'MMiddleEyebrow MNose MUpperLip MBottomLip MJaw MTongue'.split(' '),
  ROW = SIDE.length + MIDDLE.length,
  MOUTH = 5,
  JAN = 1.3157; /* `lid` of the head they were made on */
/** One step of each shape in micrometres, a turn as the way of a point 2 cm from the joint; then shape by shape and joint by joint three ways and three turns. */
const UNIT = [95.3, 44.7, 16.3, 37.8, 53.3, 66.7, 119, 53.1, 80.1, 18.4, 64, 54.5, 64.3, 129, 41.5, 44.3, 37, 161];
const TABLE =
  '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';
let moves: Int8Array | null = null;
const table = () => (moves ??= Int8Array.from(atob(TABLE), (c) => c.charCodeAt(0)));
/** What a feeling gives the face in this frame. `on` pushes the everyday smile away; angles in radians. */
export interface Felt {
  on: number;
  w: Float32Array;
  /** a smile, and how much of it reaches the eyes */ smile: number;
  eyes: number;
  /** the eyes look here, seen from the head, instead of at what he watches: how much, to his left, up */ own: number;
  yaw: number;
  pitch: number;
  /** no wandering of the eyes, 0..1 */ still: number;
  /** the head: down, to his left shoulder, turned to his left */ nod: number;
  tilt: number;
  turn: number;
  /** jaw open, as in speech */ jaw: number;
  /** no blink now; how many times slower one is */ stare: boolean;
  slow: number;
}
/** actors/moods.ts puts itself in here; without it a face is the everyday one. */
export const feeling: { of: ((r: Rig, dt: number) => Felt | null) | null } = { of: null };
const joints = new WeakMap<object, Int16Array>(),
  sum = new Float32Array(ROW * 6),
  loud = new Float32Array(ROW * 6);
function show(r: Rig, f: Felt, H: THREE.Quaternion, blink: number, skew: number) {
  const F = r.def.face!,
    { mp, mq } = r,
    T = table(),
    n = f.w.length;
  let J = joints.get(F);
  if (!J) {
    const at = (n: string) => r.def.bones.findIndex((b) => b.name === 'Bip01_' + n);
    joints.set(F, (J = Int16Array.from([...SIDE.map((n) => at('L' + n)), ...SIDE.map((n) => at('R' + n)), ...MIDDLE.map(at)])));
  }
  sum.fill(0);
  loud.fill(0);
  for (let k = 0; k < n; k++) {
    if (Math.abs(f.w[k]) < 0.001) continue;
    const a = f.w[k] * UNIT[k] * 1e-6,
      o = k * ROW * 6,
      to = k === n - 1 ? loud : sum;
    for (let c = 0; c < to.length; c++) to[c] += T[o + c] * a;
  }
  /* what he says needs his mouth too; a shout is made of it */
  const mouth = 1 - 0.6 * Math.min(1, r.talk),
    { x: hx, y: hy, z: hz, w: hw } = H;
  for (let j = 0; j < J.length; j++) {
    const i = J[j],
      s = j >= SIDE.length && j < 2 * SIDE.length ? -1 : 1,
      row = j < SIDE.length ? j : j - SIDE.length,
      o = row * 6,
      m = row < MOUTH || row === SIDE.length || row === SIDE.length + 1 ? 1 : mouth,
      g = (row < 2 ? 1 - blink : row < SIDE.length ? 1 + s * skew : 1) * (row ? 1 : F.lid / JAN);
    if (i < 0) continue;
    const v = (c: number) => (sum[o + c] * m + loud[o + c]) * g;
    va.set(v(0) * s, v(1), v(2))
      .multiplyScalar(F.size)
      .applyQuaternion(H);
    mp[i * 3] += va.x;
    mp[i * 3 + 1] += va.y;
    mp[i * 3 + 2] += va.z;
    // a small turn in the space of the head: half its angle along the turned axis
    const x = v(3) * 25,
      y = v(4) * s * 25,
      z = v(5) * s * 25,
      l = x * x + y * y + z * z;
    if (l < 1e-9) continue;
    const tx = 2 * (hy * z - hz * y),
      ty = 2 * (hz * x - hx * z),
      tz = 2 * (hx * y - hy * x);
    qa.set(x + hw * tx + hy * tz - hz * ty, y + hw * ty + hz * tx - hx * tz, z + hw * tz + hx * ty - hy * tx, Math.sqrt(Math.max(0, 1 - l)));
    qb.set(mq[i * 4], mq[i * 4 + 1], mq[i * 4 + 2], mq[i * 4 + 3]).premultiply(qa);
    mq[i * 4] = qb.x;
    mq[i * 4 + 1] = qb.y;
    mq[i * 4 + 2] = qb.z;
    mq[i * 4 + 3] = qb.w;
  }
}
/** Eyelids, eyes, jaw, lips and brows on top of the pose. What he feels comes from `vital.face`. */
export function live(r: Rig, dt: number) {
  const F = r.def.face;
  if (!F) return;
  const { mp, mq } = r,
    o = (r.off ??= new Float32Array(mp.length)),
    V = r.vital,
    M = V.face;
  o.fill(0);
  const s = F.size;
  r.ft += dt;
  const f = feeling.of?.(r, dt) ?? null,
    p = f ? f.on : 0;
  if (f && Math.abs(f.nod) + Math.abs(f.tilt) + Math.abs(f.turn) > 1e-4) {
    qa.setFromAxisAngle(UP, f.turn).multiply(qb.setFromAxisAngle(X, f.nod)).multiply(qc.setFromAxisAngle(Z, f.tilt));
    tQ.fromArray(mq, F.head * 4).multiply(F.inv);
    tQ.multiply(qa)
      .multiply(qb.copy(F.inv).invert())
      .toArray(mq, F.head * 4);
    r.refk(F.head, -1);
  }
  const H = tQ.fromArray(mq, F.head * 4).multiply(F.inv); // bind pose to now, for everything in the head
  // blinks: about 17 a minute at rest, more while he speaks, few while he watches something closely; one with every large move of the eyes and at a start
  const aim = r.lookYaw + r.eyeYaw,
    far = Math.abs(aim - r.eyed) > 0.3;
  if (far || r.bt > 0.6) r.eyed = aim;
  const stare = f?.stare ?? false;
  if ((far && !stare && r.bt > 0.5 && Math.random() < 0.7) || (V.started > 0.5 && r.bt > 0.4)) r.bt = 0;
  if (!stare && (r.bk -= dt) < 0) {
    r.bt = 0;
    r.bk = Math.random() < 0.12 ? 0.3 : (1.1 - 2.4 * Math.log(1 - Math.random() * 0.93)) * (r.talk > 0.3 ? 0.65 : 1) * (1 + 2.5 * V.heed);
  }
  r.bt += dt / (f?.slow ?? 1);
  const b = r.asleep ? 1 : r.bt < 0.07 ? r.bt / 0.07 : r.bt < 0.11 ? 1 : Math.max(0, 1 - (r.bt - 0.11) / 0.13);
  if ((r.gz[4] -= dt) < 0) {
    r.gz[4] = 0.5 + Math.random() * 2.4;
    const wide = Math.random() < 0.3 ? 2.2 : 1;
    r.gz[2] = (Math.random() - 0.5) * 0.16 * wide;
    r.gz[3] = (Math.random() - 0.5) * 0.09 * wide;
  }
  const e = 1 - Math.exp(-38 * dt);
  r.gz[0] += (r.gz[2] - r.gz[0]) * e;
  r.gz[1] += (r.gz[3] - r.gz[1]) * e;
  let ey = r.eyeYaw + r.gz[0],
    ep = r.eyePitch + r.gz[1],
    low = 0.2;
  if (f) {
    // the head moves with the feeling, the eyes stay on what he looks at, unless it takes them too
    ey = (r.eyeYaw - f.turn + r.gz[0] * (1 - f.still)) * (1 - f.own) + f.yaw * f.own;
    ep = (r.eyePitch + f.nod + r.gz[1] * (1 - f.still)) * (1 - f.own) + f.pitch * f.own;
    low += 0.14 * f.own;
  }
  ey = Math.max(-0.42, Math.min(0.42, ey));
  ep = Math.max(-low, Math.min(low, ep));
  const q = tR.setFromAxisAngle(UP, ey).multiply(qb.setFromAxisAngle(X, -ep));
  q.premultiply(H).multiply(qc.copy(H).invert());
  for (const i of F.eyes)
    qa.fromArray(mq, i * 4)
      .premultiply(q)
      .toArray(mq, i * 4);
  const put = (i: number, x: number, y: number, z: number) => {
      if (i < 0) return;
      o[i * 3] += x * s;
      o[i * 3 + 1] += y * s;
      o[i * 3 + 2] += z * s;
    },
    day = r.smile * (1 - 0.7 * Math.max(M.sad, M.sneer)) * Math.max(0, 1 - 2.5 * p), // gone early: half a grief with half a smile reads as joy
    sm = day + (f ? f.smile : 0),
    /** the part of it at eyes, cheeks and brows */ se = day + (f ? f.smile * f.eyes : 0),
    sq = Math.min(1, M.squint + 0.35 * se);
  const [down, hang, fore] = F.shut ?? [s < 0.88 ? 0.0115 : 0.0085 /* further down a grown man's lid lies on his cheek */, 0.0022, s < 0.76 ? 0.014 : 0.0035];
  const shut =
    b * down + (hang + 0.0034 * sq - 0.0024 * M.wide - ep * 0.01) * (1 - b);
  for (const i of F.top) put(i, 0, -shut * F.lid, b * fore);
  /* a girl has rounder eyes: her lids must come further out */ for (const i of F.low)
    put(i, 0, (b * 0.0016 + (sq * 0.002 + se * 0.0011) * (1 - b)) * F.lid, 0);
  // speech without words: syllables of uneven length and strength. With words, whoever owns him hands in their shapes each frame.
  const W = r.words,
    tk = W ? Math.min(1, r.talk * 1.6) : 0;
  r.words = null;
  const t = r.ft,
    w = W
      ? 0
      : r.talk > 0.01
        ? r.talk *
          Math.max(0, 0.42 + 0.5 * Math.sin(t * 15.1 + 2 * Math.sin(t * 3.7)) + 0.35 * Math.sin(t * 9.3 + 1)) *
          (Math.sin(t * 1.9 + Math.sin(t * 0.7) * 2) > -0.75 ? 1 : 0.08)
        : r.chew > 0.01
          ? r.chew * (0.2 + 0.2 * Math.sin(t * 9.4))
          : 0;
  r.open += (w - r.open) * (1 - Math.exp(-26 * dt));
  const m = Math.min(1, r.open + M.open + (W ? W.open * tk * 0.7 : 0) + 0.22 * Math.max(0, sm - 0.55) + (f ? f.jaw : 0)),
    n = Math.sin(t * 6.1) * r.open * 0.0022,
    ch = M.chatter * Math.max(0, Math.sin(t * 69)) * 0.02,
    L = F.lips,
    sp = Math.min(1, M.spread + (W ? W.spread * tk : 0)),
    ro = Math.min(1, M.round + (W ? W.round * tk : 0)),
    pr = Math.min(1, M.press + (W ? W.press * tk : 0)) * (1 - m),
    sn = M.sneer,
    bi = Math.min(1, M.bite + (W ? W.bite * tk : 0));
  {
    q.setFromAxisAngle(X, m * 0.115 - 0.016 - 0.006 * pr + ch)
      .premultiply(H)
      .multiply(qc.copy(H).invert());
    qa.fromArray(mq, F.jaw * 4)
      .premultiply(q)
      .toArray(mq, F.jaw * 4);
    r.refk(F.jaw, -1);
  }
  put(F.lip, 0, m * 0.0012 + sn * 0.0026 - pr * 0.0007, m * 0.001 + ro * 0.003);
  put(L[3], 0, sn * 0.003, ro * 0.002);
  put(L[4], 0, sn * 0.003, ro * 0.002);
  put(L[5], sp * 0.001, sn * 0.003, 0);
  put(L[6], -sp * 0.001, sn * 0.003, 0);
  put(L[0], 0, pr * 0.0016 + bi * 0.003 - m * 0.0008 + M.sad * 0.0014, ro * 0.003 - bi * 0.002 + M.sad * 0.001);
  put(L[1], 0, pr * 0.0012 + bi * 0.002, ro * 0.002);
  put(L[2], 0, pr * 0.0012 + bi * 0.002, ro * 0.002);
  for (let i = 0; i < 2; i++) {
    const x = i ? -1 : 1;
    put(
      F.corner[i],
      x * (0.0075 * sm + 0.0045 * sp - 0.004 * ro - 0.0012 * M.sad) - x * n,
      0.0085 * sm - m * 0.001 - 0.0052 * M.sad,
      -0.002 * sm + 0.0025 * ro,
    );
    put(F.cheek[i], x * 0.0015 * sm, 0.0062 * (0.6 * sm + 0.4 * se) + 0.0022 * M.squint + 0.0015 * sn - 0.001 * M.sad, 0.0035 * (0.6 * sm + 0.4 * se));
    put(L[3 + i], 0, 0.0018 * sm, 0);
  }
  put(F.nose, 0, sn * 0.0012, 0);
  // brows: a small lift now and then, more so while he speaks; never more than 6 mm, or the skin above the eye folds
  const br = Math.max(0, Math.sin(t * 0.37 + Math.sin(t * 0.21) * 3) - 0.6) * (0.4 + r.talk) * 0.006 * (1 - p),
    B = F.brow,
    lim = (v: number) => Math.max(-0.0058, Math.min(0.0058, v)),
    up = Math.min(1, M.up + (W ? W.up * tk : 0)),
    kn = M.knit,
    dn = M.down;
  {
    const sd = M.sad,
      inn = br + 0.003 * se + 0.0045 * up - 0.002 * kn - 0.0042 * dn + 0.0042 * sd,
      mid = br + 0.003 * se + 0.004 * up - 0.002 * kn - 0.0036 * dn + 0.001 * sd,
      out = br + 0.0038 * up - 0.002 * dn - 0.0012 * sd;
    put(B[0], -0.0036 * kn - 0.001 * sd, lim(inn), 0);
    put(B[1], 0.0036 * kn + 0.001 * sd, lim(inn), 0);
    put(B[2], 0, lim(mid), 0);
    put(B[3], 0, lim(out), 0);
    put(B[4], 0, lim(out), 0);
  }
  for (const i of F.all) {
    const k = i * 3;
    va.set(o[k], o[k + 1], o[k + 2]).applyQuaternion(H);
    mp[k] += va.x;
    mp[k + 1] += va.y;
    mp[k + 2] += va.z;
  }
  if (f) show(r, f, H, b, 0.05 * Math.sin(r.root.id * 2.4));
}
/** Lasting differences of a face; cheap enough for everybody. */
export function mould(r: Rig) {
  const F = r.def.face,
    o = r.shape;
  if (!F || !o) return;
  const H = tQ.fromArray(r.mq, F.head * 4).multiply(F.inv),
    mp = r.mp;
  for (const i of F.all) {
    const k = i * 3;
    va.set(o[k], o[k + 1], o[k + 2])
      .multiplyScalar(F.size)
      .applyQuaternion(H);
    mp[k] += va.x;
    mp[k + 1] += va.y;
    mp[k + 2] += va.z;
  }
}
