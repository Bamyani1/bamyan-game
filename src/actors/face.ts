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
  X = new THREE.Vector3(1, 0, 0);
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
  const H = tQ.fromArray(mq, F.head * 4).multiply(F.inv); // bind pose to now, for everything in the head
  // blinks: about 17 a minute at rest, more while he speaks, few while he watches something closely; one with every large move of the eyes and at a start
  const aim = r.lookYaw + r.eyeYaw,
    far = Math.abs(aim - r.eyed) > 0.3;
  if (far || r.bt > 0.6) r.eyed = aim;
  if ((far && r.bt > 0.5 && Math.random() < 0.7) || (V.started > 0.5 && r.bt > 0.4)) r.bt = 0;
  if ((r.bk -= dt) < 0) {
    r.bt = 0;
    r.bk = Math.random() < 0.12 ? 0.3 : (1.1 - 2.4 * Math.log(1 - Math.random() * 0.93)) * (r.talk > 0.3 ? 0.65 : 1) * (1 + 2.5 * V.heed);
  }
  r.bt += dt;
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
  const ey = Math.max(-0.42, Math.min(0.42, r.eyeYaw + r.gz[0])),
    ep = Math.max(-0.2, Math.min(0.2, r.eyePitch + r.gz[1]));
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
    sm = r.smile * (1 - 0.7 * Math.max(M.sad, M.sneer)),
    sq = Math.min(1, M.squint + 0.35 * sm);
  const shut = b * (s < 0.88 ? 0.0115 : 0.0085) /* further down a grown man's lid lies on his cheek */ + (0.0022 + 0.0034 * sq - 0.0024 * M.wide - ep * 0.01) * (1 - b);
  for (const i of F.top) put(i, 0, -shut * F.lid, b * (s < 0.76 ? 0.014 : 0.0035));
  /* a girl has rounder eyes: her lids must come further out */ for (const i of F.low)
    put(i, 0, (b * 0.0016 + (sq * 0.002 + sm * 0.0011) * (1 - b)) * F.lid, 0);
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
  const m = Math.min(1, r.open + M.open + (W ? W.open * tk * 0.7 : 0) + 0.22 * Math.max(0, sm - 0.55)),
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
    put(F.cheek[i], x * 0.0015 * sm, 0.0062 * sm + 0.0022 * M.squint + 0.0015 * sn - 0.001 * M.sad, 0.0035 * sm);
    put(L[3 + i], 0, 0.0018 * sm, 0);
  }
  put(F.nose, 0, sn * 0.0012, 0);
  // brows: a small lift now and then, more so while he speaks; never more than 6 mm, or the skin above the eye folds
  const br = Math.max(0, Math.sin(t * 0.37 + Math.sin(t * 0.21) * 3) - 0.6) * (0.4 + r.talk) * 0.006,
    B = F.brow,
    lim = (v: number) => Math.max(-0.0058, Math.min(0.0058, v)),
    up = Math.min(1, M.up + (W ? W.up * tk : 0)),
    kn = M.knit,
    dn = M.down;
  {
    const sd = M.sad,
      inn = br + 0.003 * sm + 0.0045 * up - 0.002 * kn - 0.0042 * dn + 0.0042 * sd,
      mid = br + 0.003 * sm + 0.004 * up - 0.002 * kn - 0.0036 * dn + 0.001 * sd,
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
