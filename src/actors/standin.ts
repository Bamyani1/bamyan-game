import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BoneDef, CharDef, Clip } from './rig';
// Plain jointed figure and procedural clips, used only while the real character files are missing.
const J: [string, string, number, number, number][] = [
  ['Pelvis', '', 0, 0.94, 0],
  ['Spine', 'Pelvis', 0, 0.08, 0],
  ['Spine1', 'Spine', 0, 0.13, 0],
  ['Spine2', 'Spine1', 0, 0.14, 0],
  ['Neck', 'Spine2', 0, 0.2, 0],
  ['Head', 'Neck', 0, 0.09, 0.01],
  ...(['L', 'R'] as const).flatMap((s): [string, string, number, number, number][] => {
    const k = s === 'L' ? 1 : -1;
    return [
      [s + '_Clavicle', 'Spine2', k * 0.03, 0.15, 0],
      [s + '_UpperArm', s + '_Clavicle', k * 0.15, 0, 0],
      [s + '_Forearm', s + '_UpperArm', k * 0.01, -0.27, 0],
      [s + '_Hand', s + '_Forearm', 0, -0.25, 0.01],
      [s + '_Thigh', 'Pelvis', k * 0.095, -0.04, 0],
      [s + '_Calf', s + '_Thigh', 0, -0.42, 0.01],
      [s + '_Foot', s + '_Calf', 0, -0.4, -0.01],
      [s + '_Toe0', s + '_Foot', 0, -0.05, 0.13],
    ];
  }),
];
const LOOK: Record<string, { cloth: number; legs: number; vest: number; head: number; scale: number; veil?: boolean }> = {
  hero: { cloth: 0x7d8a8f, legs: 0x6f7b80, vest: 0x3a322b, head: 0x2a211b, scale: 1 },
  elder_man: { cloth: 0xb9ad98, legs: 0xaea28d, vest: 0x4b4238, head: 0xd8d0bf, scale: 0.98 },
  man_a: { cloth: 0x8b7f6a, legs: 0x82765f, vest: 0x50493d, head: 0x8a5f3c, scale: 1 },
  man_b: { cloth: 0x5e6d78, legs: 0x596670, vest: 0x2f2c2a, head: 0x6b665c, scale: 1.02 },
  man_c: { cloth: 0xa79c86, legs: 0x9c917a, vest: 0x6a4a35, head: 0x3b3430, scale: 0.99 },
  woman_a: { cloth: 0x6d3b46, legs: 0x4a2c33, vest: 0x6d3b46, head: 0x8d5a63, scale: 0.94, veil: true },
  woman_b: { cloth: 0x3c5a55, legs: 0x2e4541, vest: 0x3c5a55, head: 0xa89a7c, scale: 0.95, veil: true },
  woman_c: { cloth: 0x54486b, legs: 0x3b334b, vest: 0x54486b, head: 0x4b425c, scale: 0.93, veil: true },
  boy: { cloth: 0x7f8f6d, legs: 0x6d7b5d, vest: 0x5a3c2c, head: 0x211a16, scale: 0.8 },
  looter_a: { cloth: 0x3f3b36, legs: 0x36322e, vest: 0x24211e, head: 0x57503f, scale: 1.02 },
  looter_b: { cloth: 0x4c4033, legs: 0x3f352b, vest: 0x2b2824, head: 0x2f2b27, scale: 1.04 },
  police: { cloth: 0x54624f, legs: 0x4a5746, vest: 0x2c3329, head: 0x3a4537, scale: 1.01 },
};
const made = new Map<string, CharDef>();
let mat: THREE.MeshStandardMaterial | null = null;
export function standinDef(model: string): CharDef {
  const have = made.get(model);
  if (have) return have;
  const c = LOOK[model] ?? LOOK.man_a;
  const id = new Map(J.map((j, i) => [j[0], i]));
  const bones: BoneDef[] = J.map(([n, p, x, y, z]) => ({
    name: 'Bip01_' + n,
    parent: p ? id.get(p)! : -1,
    pos: new THREE.Vector3(x, y, z),
    quat: new THREE.Quaternion(),
  }));
  const w = J.map(() => new THREE.Vector3());
  J.forEach(([, p, x, y, z], i) => w[i].set(x, y, z).add(p ? w[id.get(p)!] : new THREE.Vector3()));
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, bone: string, col: number, x = 0, y = 0, z = 0, sx = 1, sz = 1) => {
    const b = id.get(bone)!;
    g.scale(sx, 1, sz);
    g.translate(x + w[b].x, y + w[b].y, z + w[b].z);
    const n = g.attributes.position.count;
    const si = new Uint16Array(n * 4),
      sw = new Float32Array(n * 4),
      co = new Float32Array(n * 3),
      k = new THREE.Color(col);
    for (let i = 0; i < n; i++) {
      si[i * 4] = b;
      sw[i * 4] = 1;
      const s = 0.88 + 0.24 * Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1);
      co.set([k.r * s, k.g * s, k.b * s], i * 3);
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    g.setAttribute('color', new THREE.BufferAttribute(co, 3));
    parts.push(g.index ? g : g);
  };
  const cap = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 5, 12),
    SKIN = 0xa9764f;
  add(cap(0.15, 0.1), 'Pelvis', c.cloth, 0, 0.02, 0, 1.08, 0.8);
  add(new THREE.CylinderGeometry(0.16, 0.215, 0.46, 16, 3, true), 'Pelvis', c.cloth, 0, -0.16, 0, 1.05, 0.85);
  add(cap(0.155, 0.14), 'Spine1', c.vest, 0, 0.02, 0, 1.08, 0.78);
  add(cap(0.17, 0.1), 'Spine2', c.vest, 0, 0.05, 0, 1.08, 0.74);
  add(cap(0.055, 0.07), 'Neck', SKIN, 0, 0.03, 0);
  add(new THREE.SphereGeometry(0.108, 18, 14), 'Head', SKIN, 0, 0.09, 0.015, 0.88, 1.02);
  add(new THREE.SphereGeometry(0.118, 18, 10, 0, 6.3, 0, 1.5), 'Head', c.head, 0, 0.105, 0, 0.93, 1.02);
  if (c.veil) add(new THREE.ConeGeometry(0.2, 0.42, 16, 2, true), 'Head', c.head, 0, 0, -0.03, 0.95, 0.85);
  for (const s of ['L', 'R']) {
    add(cap(0.058, 0.2), s + '_UpperArm', c.cloth, 0, -0.13);
    add(cap(0.05, 0.18), s + '_Forearm', c.cloth, 0, -0.12);
    add(cap(0.036, 0.07), s + '_Hand', SKIN, 0, -0.06, 0, 0.6);
    add(cap(0.082, 0.3), s + '_Thigh', c.legs, 0, -0.2);
    add(cap(0.068, 0.28), s + '_Calf', c.legs, 0, -0.19);
    add(new THREE.CapsuleGeometry(0.042, 0.15, 4, 10).rotateX(Math.PI / 2), s + '_Foot', 0x2b211a, 0, -0.035, 0.055);
  }
  const geo = mergeGeometries(parts.map((p) => p.toNonIndexed()))!;
  mat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  const inv = w.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
  const d: CharDef = {
    bones,
    meshes: [{ geo, mat, joints: J.map((_, i) => i), inv }],
    low: [],
    base: new THREE.Matrix4().makeScale(c.scale, c.scale, c.scale),
    height: 1.75 * c.scale,
  };
  made.set(model, d);
  return d;
}

type A3 = [number, number, number];
type Pose = Record<string, A3 | number>;
const s2 = (x: number) => {
    x = Math.min(1, Math.max(0, x));
    return x * x * (3 - 2 * x);
  },
  TAU = Math.PI * 2;
/** Angles in degrees about model axes: x forward/back, y twist, z sideways. Arms and legs hang down at zero. */
const arms = (l: A3, lf: number, r: A3, rf: number): Pose => ({ L_UpperArm: l, L_Forearm: [-lf, 0, 0], R_UpperArm: r, R_Forearm: [-rf, 0, 0] });
const legs = (lt: number, lk: number, rt: number, rk: number): Pose => ({
  L_Thigh: [-lt, 0, 3],
  L_Calf: [lk, 0, 0],
  L_Foot: [lt - lk, 0, 0],
  R_Thigh: [-rt, 0, -3],
  R_Calf: [rk, 0, 0],
  R_Foot: [rt - rk, 0, 0],
});
const mix = (a: Pose, b: Pose, w: number): Pose => {
  const r: Pose = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k] ?? (k[0] === '_' ? 0 : [0, 0, 0]),
      y = b[k] ?? (k[0] === '_' ? 0 : [0, 0, 0]);
    r[k] = typeof x === 'number' ? x + ((y as number) - x) * w : ([0, 1, 2].map((i) => (x as A3)[i] + ((y as A3)[i] - (x as A3)[i]) * w) as A3);
  }
  return r;
};
const stand = (t = 0): Pose => ({ ...arms([4, 0, 9], 14, [4, 0, -9], 14), ...legs(1, 3, 1, 3), Spine1: [2 + Math.sin(t * TAU), 0, 0], Head: [0, 0, 0] });
const guard: Pose = { ...arms([-48, 0, 12], 105, [-40, 0, -14], 112), ...legs(18, 22, -12, 18), Spine1: [9, -14, 0], Head: [-4, 12, 0] };
const gait =
  (A: number, k: number, arm: number, el: number, lean: number) =>
  (t: number): Pose => {
    const c = Math.cos(t * TAU),
      s = Math.sin(t * TAU);
    const kl = 6 + k * Math.max(0, -s),
      kr = 6 + k * Math.max(0, s);
    return {
      ...legs(A * c + 3, kl, -A * c + 3, kr),
      ...arms([arm * c, 0, 7], el, [-arm * c, 0, -7], el),
      Spine1: [lean, -c * 5, 0],
      Pelvis: [0, c * 5, 0],
      Head: [-lean * 0.7, 0, 0],
    };
  };
const crouchG =
  (A: number) =>
  (t: number): Pose => {
    const c = Math.cos(t * TAU),
      s = Math.sin(t * TAU);
    return {
      ...legs(48 + A * c, 74 + 22 * Math.max(0, -s) * (A ? 1 : 0), 48 - A * c, 74 + 22 * Math.max(0, s) * (A ? 1 : 0)),
      ...arms([-20 + A * 0.5 * c, 0, 14], 50, [-20 - A * 0.5 * c, 0, -14], 50),
      Spine1: [26, 0, 0],
      Head: [-20, 0, 0],
    };
  };
const key =
  (...f: [number, Pose][]) =>
  (t: number): Pose => {
    let i = 0;
    while (i < f.length - 2 && t > f[i + 1][0]) i++;
    const [a, p] = f[i],
      [b, q] = f[i + 1];
    return mix(p, q, s2((t - a) / (b - a)));
  };
const seat = (hip: number, th: number, kn: number): Pose => ({ ...legs(th, kn, th, kn), _abs: hip });
const carryArms = arms([-28, 0, 12], 72, [-28, 0, -12], 72);
const D: Record<string, [number, (t: number) => Pose]> = {
  idle: [3, stand],
  idle_look: [5, (t) => ({ ...stand(t), Head: [0, 38 * Math.sin(t * TAU), 0], Spine2: [0, 12 * Math.sin(t * TAU), 0] })],
  walk: [1.05, gait(24, 48, 20, 22, 3)],
  run: [0.72, gait(38, 82, 38, 78, 10)],
  sprint: [0.58, gait(52, 105, 55, 92, 17)],
  scared_run: [0.56, (t) => ({ ...gait(48, 95, 0, 0, 24)(t), ...arms([-130, 0, 25], 110, [-130, 0, -25], 110) })],
  jump_start: [
    0.5,
    key(
      [0, stand()],
      [0.3, { ...legs(55, 85, 55, 85), ...arms([35, 0, 12], 25, [35, 0, -12], 25), Spine1: [22, 0, 0] }],
      [0.6, { ...legs(0, 6, -6, 12), ...arms([-95, 0, 18], 30, [-80, 0, -18], 30), Spine1: [2, 0, 0] }],
      [1, { ...legs(38, 60, 8, 40), ...arms([-50, 0, 35], 40, [-40, 0, -35], 40), Spine1: [8, 0, 0], _air: 1 }],
    ),
  ],
  fall: [
    1,
    (t) => ({
      ...legs(26 + 4 * Math.sin(t * TAU), 48, 6, 34),
      ...arms([-35, 0, 48 + 5 * Math.sin(t * TAU)], 40, [-28, 0, -48], 40),
      Spine1: [10, 0, 0],
      _air: 1,
    }),
  ],
  land: [
    0.85,
    key(
      [0, { ...legs(28, 40, 12, 36), ...arms([-30, 0, 35], 35, [-25, 0, -35], 35) }],
      [0.22, { ...legs(66, 104, 60, 100), ...arms([-10, 0, 26], 40, [-10, 0, -26], 40), Spine1: [32, 0, 0] }],
      [1, stand()],
    ),
  ],
  crouch_idle: [3, crouchG(0)],
  crouch_walk: [1.1, crouchG(24)],
  punch_l: [
    0.6,
    key(
      [0, guard],
      [0.2, mix(guard, { ...guard, Spine1: [6, -30, 0], ...arms([-20, 0, 18], 125, [-45, 0, -12], 115) }, 1)],
      [0.42, { ...guard, ...legs(28, 26, -18, 10), Spine1: [14, -48, 0], ...arms([-88, 0, 4], 6, [-42, 0, -12], 118) }],
      [0.55, { ...guard, Spine1: [13, -40, 0], ...arms([-84, 0, 6], 14, [-42, 0, -12], 118) }],
      [1, guard],
    ),
  ],
  punch_r: [
    0.65,
    key(
      [0, guard],
      [0.22, { ...guard, Spine1: [6, -36, 0], ...arms([-50, 0, 12], 115, [0, 0, -28], 118) }],
      [0.45, { ...guard, ...legs(30, 28, -20, 6), Spine1: [16, 42, 0], ...arms([-45, 0, 14], 118, [-90, 0, -2], 6) }],
      [0.58, { ...guard, Spine1: [15, 34, 0], ...arms([-45, 0, 14], 118, [-86, 0, -4], 14) }],
      [1, guard],
    ),
  ],
  kick: [
    0.9,
    key(
      [0, guard],
      [0.25, { ...guard, ...legs(4, 12, 62, 95) }],
      [0.45, { ...guard, ...legs(-4, 10, 84, 8), Spine1: [-14, 0, 0] }],
      [0.58, { ...guard, ...legs(-2, 10, 76, 20), Spine1: [-10, 0, 0] }],
      [1, guard],
    ),
  ],
  block: [1.5, (t) => ({ ...guard, ...arms([-72, 0, -6], 128, [-68, 0, 6], 130), Spine1: [15 + Math.sin(t * TAU), 0, 0], Head: [10, 0, 0] })],
  hit: [0.5, key([0, stand()], [0.25, { ...stand(), Spine1: [-20, 16, 0], Head: [-16, 14, 0], ...legs(-10, 16, 14, 26) }], [1, stand()])],
  knockdown: [
    1.4,
    key(
      [0, stand()],
      [0.25, { ...stand(), Spine1: [-26, 0, 0], ...legs(20, 50, 26, 60) }],
      [0.6, { Pelvis: [-82, 0, 0], ...legs(26, 40, 14, 24), ...arms([-30, 0, 70], 30, [-20, 0, -70], 30), _abs: 0.15, _air: 1 }],
      [1, { Pelvis: [-88, 0, 0], ...legs(4, 12, -2, 6), ...arms([-8, 0, 55], 20, [-8, 0, -50], 25), _abs: 0.13, _air: 1 }],
    ),
  ],
  getup: [
    1.6,
    key(
      [0, { Pelvis: [-88, 0, 0], ...legs(4, 12, -2, 6), ...arms([-8, 0, 55], 20, [-8, 0, -50], 25), _abs: 0.13, _air: 1 }],
      [0.4, { Pelvis: [-20, 0, 0], ...legs(70, 110, 60, 100), ...arms([40, 0, 20], 10, [30, 0, -20], 10), Spine1: [24, 0, 0], _abs: 0.2, _air: 1 }],
      [0.7, { ...legs(80, 115, 50, 95), Spine1: [36, 0, 0] }],
      [1, stand()],
    ),
  ],
  drive: [
    3,
    (t) => ({ ...seat(0.45, 78, 62), ...arms([-52, 0, 2 + 3 * Math.sin(t * TAU)], 42, [-52, 0, -2 + 3 * Math.sin(t * TAU)], 42), Pelvis: [-8, 0, 0] }),
  ],
  ride: [3, () => ({ ...seat(0.62, 72, 88), ...arms([-52, 0, 16], 24, [-52, 0, -16], 24), Spine1: [16, 0, 0], Head: [-12, 0, 0] })],
  sit_ground: [
    4,
    (t) => ({
      L_Thigh: [-78, 0, 52],
      L_Calf: [118, 0, -70],
      R_Thigh: [-78, 0, -52],
      R_Calf: [118, 0, 70],
      ...arms([-24, 0, 16], 48, [-24, 0, -16], 48),
      Spine1: [14 + Math.sin(t * TAU), 0, 0],
      Head: [-6, 8 * Math.sin(t * TAU), 0],
      _abs: 0.15,
      _air: 1,
    }),
  ],
  sit_chair: [4, (t) => ({ ...seat(0.48, 84, 84), ...arms([-22, 0, 8], 58, [-22, 0, -8], 58), Spine1: [4 + Math.sin(t * TAU), 0, 0] })],
  talk_a: [
    4,
    (t) => ({
      ...stand(t),
      ...arms([-22 - 16 * Math.sin(t * TAU * 2), 0, 10], 70 + 14 * Math.sin(t * TAU * 3), [4, 0, -10], 20),
      Head: [4 * Math.sin(t * TAU * 2), 6, 0],
    }),
  ],
  talk_b: [
    5,
    (t) => ({
      ...stand(t),
      ...arms([-18, 0, 8], 62, [-26 - 18 * Math.sin(t * TAU * 2), 0, -14], 76 + 12 * Math.sin(t * TAU * 3)),
      Head: [5 * Math.sin(t * TAU * 3), -5, 0],
    }),
  ],
  wave: [
    1.8,
    (t) =>
      mix(
        stand(),
        { ...stand(), R_UpperArm: [-20, 0, -140 + 5 * Math.sin(t * 25)], R_Forearm: [0, 0, 30 + 25 * Math.sin(t * 25)] },
        s2(t * 5) * s2((1 - t) * 5),
      ),
  ],
  point: [2, (t) => mix(stand(), { ...stand(), R_UpperArm: [-86, 0, -4], R_Forearm: [-4, 0, 0], Spine1: [2, 10, 0] }, s2(t * 6) * s2((1 - t) * 5))],
  carry_idle: [3, (t) => ({ ...stand(t), ...carryArms, Spine1: [-4, 0, 0] })],
  carry_walk: [1.1, (t) => ({ ...gait(21, 46, 0, 0, -3)(t), ...carryArms })],
  pickup: [
    1.4,
    key(
      [0, stand()],
      [0.4, { ...legs(80, 112, 56, 104), Spine1: [48, 0, 0], ...arms([-40, 0, 6], 16, [-40, 0, -6], 16) }],
      [0.55, { ...legs(80, 112, 56, 104), Spine1: [46, 0, 0], ...arms([-36, 0, 4], 30, [-36, 0, -4], 30) }],
      [1, stand()],
    ),
  ],
  photo: [3, (t) => ({ ...stand(t), ...arms([-62, 0, -8], 92, [-62, 0, 8], 92), Head: [4, 0, 0] })],
  cheer: [
    2,
    (t) =>
      mix(stand(), { ...stand(), ...arms([-150, 0, 18 + 10 * Math.sin(t * 30)], 30, [-150, 0, -18 - 10 * Math.sin(t * 30)], 30) }, s2(t * 5) * s2((1 - t) * 4)),
  ],
  work_dig: [
    2,
    key(
      [0, { ...legs(30, 40, 2, 20), Spine1: [32, 12, 0], ...arms([-46, 0, 0], 24, [-30, 0, -10], 60) }],
      [0.35, { ...legs(38, 52, -4, 20), Spine1: [48, -8, 0], ...arms([-40, 0, 0], 10, [-40, 0, -8], 30) }],
      [0.65, { ...legs(26, 34, 4, 20), Spine1: [20, 34, 0], ...arms([-64, 0, 4], 40, [-44, 0, -8], 78) }],
      [1, { ...legs(30, 40, 2, 20), Spine1: [32, 12, 0], ...arms([-46, 0, 0], 24, [-30, 0, -10], 60) }],
    ),
  ],
};
export function standinClips(names: string[]): Clip[] {
  const R = Math.PI / 180,
    e = new THREE.Euler(0, 0, 0, 'YXZ'),
    q = new THREE.Quaternion(),
    par = J.map((j) => J.findIndex((k) => k[0] === j[1])),
    W = J.map(() => new THREE.Quaternion()),
    P = J.map(() => new THREE.Vector3()),
    v = new THREE.Vector3();
  const at = names.map((n) => J.findIndex((j) => 'Bip01_' + j[0] === n));
  return Object.entries(D).map(([name, [dur, f]]) => {
    const n = Math.round(dur * 30) + 1,
      B = names.length,
      qs = new Float32Array(n * B * 4),
      p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const po = f(i / (n - 1));
      let low = 9;
      J.forEach((j, b) => {
        const a = (po[j[0]] as A3) ?? [0, 0, 0];
        q.setFromEuler(e.set(a[0] * R, a[1] * R, a[2] * R));
        const pr = par[b];
        v.set(j[2], j[3], j[4]);
        if (pr >= 0) {
          W[b].copy(W[pr]).multiply(q);
          P[b].copy(v.applyQuaternion(W[pr])).add(P[pr]);
        } else {
          W[b].copy(q);
          P[b].copy(v);
        }
        if (/Foot/.test(j[0])) low = Math.min(low, P[b].y - 0.08);
        if (/Toe/.test(j[0])) low = Math.min(low, P[b].y - 0.03);
        const o = at.indexOf(b);
        if (o >= 0) q.toArray(qs, (i * B + o) * 4);
      });
      p[i * 3 + 1] = po._abs !== undefined && (po._abs as number) > 0.01 ? (po._abs as number) - 0.94 : po._air ? 0 : -low;
    }
    return { name, dur: (n - 1) / 30, n, loop: true, q: qs, p, speed: 0, cycles: 1, phase: 0 };
  });
}
