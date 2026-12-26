/** What stands in and around the rock: scaffolding, fragments, lanterns, the dig, the lived-in rooms, the projector. */
import * as THREE from 'three';
import type { World } from '../world';
import type { Cave } from './caves';
import { walkCell } from './cells';
import { type Field, type Frame, type Path } from './lib';
import type { Props } from './props';
import { DIGY, HW, pieces, wins } from './route';
type V = [number, number, number];
type Rnd = () => number;
/** Right-handed matrix of a niche frame: x east, y up, z out of the rock. */
export const basis = (f: { tx: number; tz: number; nx: number; nz: number }, x: number, y: number, z: number) =>
  new THREE.Matrix4().makeBasis(new THREE.Vector3(f.tx, 0, f.tz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(f.nx, 0, f.nz)).setPosition(x, y, z);
/** Steel-tube scaffold of nb bays between depths z0 and z1, with plank decks. gy: ground height in the frame. */
export function scaffold(
  P: Props,
  m: THREE.Matrix4,
  gy: (x: number, z: number) => number,
  x0: number,
  nb: number,
  z0: number,
  z1: number,
  top: number,
  R: Rnd,
) {
  const bay = 2,
    lift = 2,
    c = 0x8b8d8c,
    x1 = x0 + nb * bay;
  for (let i = 0; i <= nb; i++)
    for (const z of [z0, z1]) {
      const x = x0 + i * bay,
        g = gy(x, z);
      P.rod([x, g - 0.05, -z], [x, top + 0.6 + (i % 2) * 0.5, -z], 0.03, 'metal', c, 6, m);
      P.box([x, g + 0.02, -z], [0.3, 0.05, 0.25], 'wood', 0x6f563a, [0, 0, 0], m);
    }
  for (let y = lift; y <= top; y += lift) {
    for (const z of [z0, z1]) for (const h of [0, 1]) P.rod([x0 - 0.3, y + h, -z], [x1 + 0.3, y + h, -z], 0.026, 'metal', c, 5, m);
    for (let i = 0; i <= nb; i++) P.rod([x0 + i * bay, y - 0.05, -z0 + 0.2], [x0 + i * bay, y - 0.05, -z1 - 0.2], 0.025, 'metal', c, 5, m);
    for (let k = 0; k < Math.floor((z1 - z0) / 0.32); k++)
      if (R() > 0.22) {
        const all = R() < 0.6,
          i = Math.floor(R() * (nb - 1));
        P.box(
          [all ? (x0 + x1) / 2 : x0 + i * bay + 1.6, y + 0.03, -z0 - 0.16 - k * 0.32],
          [all ? nb * bay : 3.2, 0.04, 0.27],
          'wood',
          R() < 0.5 ? 0x8a6a45 : 0x6f563a,
          [0, (R() - 0.5) * 0.02, 0],
          m,
        );
      }
    const i = (y / lift) % nb;
    P.rod([x0 + i * bay, y - lift, -z0 + 0.04], [x0 + i * bay + bay, y, -z0 + 0.04], 0.025, 'metal', c, 5, m);
  }
}
/** Raking shores against the west wall of the big niche. */
export function shores(P: Props, m: THREE.Matrix4, gy: (x: number, z: number) => number) {
  for (let i = 0; i < 4; i++) {
    const z = 3 + i * 2.6;
    P.rod([-6.4, gy(-6.4, z), -z], [-11.3, 8.5 + i * 0.5, -z], 0.11, 'wood', 0x76583a, 8, m);
    P.rod([-8.2, gy(-8.2, z), -z], [-11.6, 4.4, -z], 0.09, 'wood', 0x76583a, 8, m);
    P.box([-11.4, 6.4, -z], [0.12, 6.6, 0.3], 'wood', 0x6a5036, [0, 0, 0.03], m);
  }
}
/** Rows of statue fragments on timber in front of the big niche. Calls `rock` with the points of each. */
export function fragments(P: Props, m: THREE.Matrix4, gy: (x: number, z: number) => number, R: Rnd, rock: (v: Float32Array) => void) {
  for (const s of [-1, 1])
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 6; i++) {
        if (s > 0 && r > 1 && i < 2) continue;
        const x = s * (7.5 + r * 2.1) + (R() - 0.5) * 0.4,
          z = -4 - i * 1.9 + (R() - 0.5) * 0.4,
          y = gy(x, z),
          h = 0.5 + R() * 0.8;
        P.box([x, y + 0.06, -z], [1.5, 0.12, 0.14], 'wood', 0x6f563a, [0, 0.1, 0], m);
        const n = P.p.length;
        P.blob(
          [x, y + 0.12 + h * 0.42, -z],
          [0.55 + R() * 0.35, h * 0.5, 0.5 + R() * 0.3],
          'stone',
          R() < 0.5 ? 0xb08c62 : 0xa07c55,
          0.6,
          m,
          [R() * 0.3, R() * 6, R() * 0.3],
          3,
        );
        rock(P.since(n));
      }
}
export function lantern(P: Props, x: number, y: number, z: number, hang: boolean) {
  const m = new THREE.Matrix4().makeTranslation(x, y, z);
  P.lathe(
    [0, 0, 0],
    [
      [0.001, -0.13],
      [0.07, -0.13],
      [0.075, -0.09],
      [0.05, -0.07],
    ],
    'metal',
    0x39424a,
    m,
  );
  P.lathe(
    [0, 0, 0],
    [
      [0.05, 0.08],
      [0.07, 0.1],
      [0.03, 0.16],
      [0.001, 0.17],
    ],
    'metal',
    0x39424a,
    m,
  );
  P.lathe(
    [0, 0, 0],
    [
      [0.05, -0.07],
      [0.064, 0],
      [0.05, 0.08],
    ],
    'glow',
    0xffc070,
    m,
  );
  for (let i = 0; i < 4; i++) {
    const a = i * 1.571;
    P.rod([Math.cos(a) * 0.068, -0.1, Math.sin(a) * 0.068], [Math.cos(a) * 0.06, 0.1, Math.sin(a) * 0.06], 0.004, 'metal', 0x39424a, 4, m);
  }
  if (hang) P.rod([0, 0.16, 0], [0, 0.45, 0], 0.006, 'metal', 0x333333, 4, m);
}
export function windowBars(P: Props, m: THREE.Matrix4) {
  for (const q of wins)
    if (q.out)
      for (const h of [0.35, 0.75])
        P.rod([q.x - q.w * 0.62, q.y + h, -(q.z + q.dz * 0.5)], [q.x + q.w * 0.62, q.y + h, -(q.z + q.dz * 0.5)], 0.018, 'metal', 0x5a5550, 5, m);
}
/** Pipe handrail up every flight, on the side without windows, as the visitors' stairs have today. */
export function handrails(P: Props, m: THREE.Matrix4, rail: (v: Float32Array) => void) {
  for (const p of pieces) {
    if (p.y0 === p.y1) continue;
    const al = p.x0 !== p.x1,
      o = (HW - 0.1) * (al ? Math.sign(8.6 - p.z0) || 1 : p.x0 > 0 ? Math.sign(23 - p.x0) : 1),
      n = Math.max(2, Math.round(Math.hypot(p.x1 - p.x0, p.z1 - p.z0) / 1.9));
    const at = (t: number, h: number): V => [p.x0 + (p.x1 - p.x0) * t + (al ? 0 : o), p.y0 + (p.y1 - p.y0) * t + h, -(p.z0 + (p.z1 - p.z0) * t + (al ? o : 0))];
    const from = P.p.length;
    for (const h of [0.5, 0.95]) P.rod(at(0, h), at(1, h), h > 0.6 ? 0.024 : 0.017, 'metal', 0x7c8184, 7, m);
    for (let i = 0; i <= n; i++) P.rod(at(i / n, -0.05), at(i / n, 0.95), 0.02, 'metal', 0x7c8184, 6, m);
    rail(P.since(from));
  }
}
/** The fresh dig in the side cave. Three things worth a photograph sit at evidence_1..3. */
export function dig(P: Props, b: THREE.Matrix4, R: Rnd) {
  const X = (x: number, z: number, h = 0): V => [x, DIGY + h, -z],
    earth = 0x9a6f45,
    wood = 0x94713f,
    on = (x: number, z: number, h: number, r: V) => b.clone().multiply(P.mat(X(x, z, h), r));
  // spoil heap
  P.blob(X(-28.0, 18.6, 0.05), [0.95, 0.62, 0.8], 'stone', earth, 0.35, b, [0, 0.4, 0], 3);
  P.blob(X(-27.5, 18.0, 0.02), [0.8, 0.36, 0.7], 'stone', earth, 0.35, b, [0, 1.4, 0], 3);
  for (let i = 0; i < 26; i++)
    P.blob(
      X(-27.3 + (R() - 0.5) * 2.2, 18.9 + (R() - 0.5) * 2.2, 0.03),
      [0.05 + R() * 0.09, 0.05 + R() * 0.05, 0.05 + R() * 0.08],
      'stone',
      R() < 0.3 ? 0xb99a70 : earth,
      0.6,
      b,
      [R(), R() * 6, R()],
      1,
    );
  // shovel and pick
  {
    const m = on(-28.35, 18.8, 0, [0.25, 0.5, 0.3]);
    P.rod([0, 0.25, 0], [0, 1.35, 0], 0.018, 'wood', 0x8b6840, 6, m);
    P.box([0, 0.12, 0.01], [0.2, 0.3, 0.015], 'metal', 0x4e4f50, [0.1, 0, 0], m);
    P.rod([-0.06, 1.37, 0], [0.06, 1.37, 0], 0.017, 'wood', 0x7b5a36, 6, m);
  }
  {
    const m = on(-26.6, 21.3, 0.06, [0, 0.7, Math.PI / 2 - 0.05]);
    P.rod([0, 0, 0], [0, 0.9, 0], 0.02, 'wood', 0x7f5e39, 6, m);
    P.rod([-0.3, 0.86, 0], [0.3, 0.9, 0], 0.02, 'metal', 0x3f4042, 5, m);
  }
  // sacks
  for (const [x, z, h, s, r] of [
    [-24.6, 21.5, 0.2, 1, 0.3],
    [-25.2, 21.6, 0.2, 0.9, 1.7],
    [-24.9, 21.45, 0.52, 0.95, 2.6],
  ])
    P.blob(X(x, z, h), [0.42 * s, 0.22 * s, 0.27], 'cloth', r > 1.5 ? 0xa68b5f : 0xb5a27c, 0.18, b, [0, r, 0.06], 2);
  // 2: crate with straw, a stucco face and a small jar
  {
    const m = on(-27.9, 20.4, 0, [0, 0.35, 0]);
    for (const s of [-1, 1])
      for (const h of [0.08, 0.22, 0.36]) {
        P.box([0, h, s * 0.27], [0.9, 0.12, 0.02], 'wood', wood, [0, 0, 0], m);
        P.box([s * 0.45, h, 0], [0.02, 0.12, 0.54], 'wood', wood, [0, 0, 0], m);
      }
    P.box([0, 0.03, 0], [0.88, 0.02, 0.52], 'wood', wood, [0, 0, 0], m);
    P.box([0.1, 0.24, -0.5], [0.9, 0.5, 0.02], 'wood', 0x86662f, [-0.35, 0, 0], m);
    for (let i = 0; i < 40; i++) {
      const x = (R() - 0.5) * 0.75,
        z = (R() - 0.5) * 0.4;
      P.rod([x, 0.2, z], [x + (R() - 0.5) * 0.3, 0.3 + R() * 0.12, z + (R() - 0.5) * 0.25], 0.004, 'cloth', 0xc9a957, 3, m);
    }
    P.blob([0.05, 0.34, 0.02], [0.17, 0.15, 0.13], 'stone', 0xb98d63, 0.1, m, [0.3, 0.6, 0.2], 3);
    P.lathe(
      [-0.27, 0.27, 0.05],
      [
        [0.001, 0],
        [0.06, 0.01],
        [0.1, 0.08],
        [0.085, 0.16],
        [0.045, 0.2],
        [0.055, 0.23],
      ],
      'stone',
      0x9c5a37,
      m,
      14,
      [0.5, 0, 0.9],
    );
  }
  // 1: painted plaster pieces on a cloth, with a brush
  P.box(X(-27.05, 17.1, 0.012), [0.75, 0.02, 0.55], 'cloth', 0x5d6a4c, [0, 0.3, 0], b);
  for (let i = 0; i < 7; i++)
    P.blob(
      X(-27.05 + (R() - 0.5) * 0.6, 17.1 + (R() - 0.5) * 0.4, 0.04),
      [0.05 + R() * 0.07, 0.025, 0.04 + R() * 0.05],
      'stone',
      [0xc8a57c, 0x7d3a28, 0x4e6370][i % 3],
      0.15,
      b,
      [0, R() * 6, 0.1],
      1,
    );
  P.rod(X(-26.55, 17.15, 0.03), X(-26.5, 17.4, 0.03), 0.012, 'wood', 0x9c7a48, 5, b);
  // 3: sketch map, phone and torch left by the sacks
  P.box(X(-24.75, 20.75, 0.015), [0.34, 0.012, 0.26], 'cloth', 0xcfc6ae, [0, 0.5, 0], b);
  P.box(X(-24.45, 20.85, 0.035), [0.075, 0.012, 0.15], 'plain', 0x16181b, [0, -0.3, 0], b);
  P.rod(X(-24.95, 20.6, 0.03), X(-24.8, 20.45, 0.03), 0.022, 'metal', 0xa03a22, 8, b);
  P.lathe(
    X(-25.6, 17.0),
    [
      [0.001, 0.01],
      [0.11, 0],
      [0.15, 0.26],
      [0.145, 0.26],
      [0.1, 0.02],
    ],
    'metal',
    0x50565a,
    b,
  );
  for (let i = 0; i < 4; i++)
    P.add(new THREE.TorusGeometry(0.2 - i * 0.012, 0.014, 5, 20), 'cloth', 0xa08a5c, on(-25.2, 17.35, 0.02 + i * 0.024, [0, Math.PI / 2, 0]));
}
/** One walk-in cave: some are lived in, some were left, some hold fodder, some are empty chapels. Returns the frame of its floor. */
export function room(P: Props, c: Cave, path: Path, F: Field, w: World, R: Rnd) {
  const i = c.room!,
    nx = path.a('nx', c.u),
    nz = path.a('nz', c.u);
  let D = 1e9;
  for (let a = -1; a <= 1; a++) for (const h of [0.2, 1.2, 2.2]) D = Math.min(D, F.at(c.u + a * c.w * 0.5, c.h + h));
  const [ox, oz] = path.at(c.u, D),
    [ix, iz] = path.at(c.u, D - 4.5),
    y = w.heightAt(ix, iz) + 0.01;
  const q = walkCell(i),
    use = q.use,
    W = q.r,
    m = basis({ tx: nz, tz: -nx, nx, nz }, ox, y, oz),
    zc = -q.z;
  P.sky = 0.3;
  P.lamp = use === 'home' ? 0.35 : 0;
  const stone = (x: number, z: number, s: number, col = 0xa58a68) => P.blob([x, s * 0.35, z], [s, s * 0.7, s * 0.85], 'stone', col, 0.4, m, [0, R() * 6, 0], 1);
  const ring = (n: number, f: (x: number, z: number) => void) => {
    for (let k = 0; k < n; k++) {
      const a = R() * 6.28,
        r = W * (0.55 + 0.35 * R()),
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      if (z > W * 0.45 && Math.abs(x) < 1) continue;
      f(x, zc + z);
    }
  };
  if (use === 'home') {
    P.box([0, 0.008, zc], [W * 1.85, 0.02, W * 1.85], 'plain', 0x9c8262, [0, 0, 0], m);
    P.box([0, 0.025, zc], [1.9, 0.03, 2.7], 'carpet', 0xffffff, [0, (R() - 0.5) * 0.12, 0], m);
    const tc = [0x7b2a22, 0x2f4a5c, 0x6b5a2a, 0x4e2f4a][i % 4]; // carpet, floor cushions
    for (const s of [-1, 1]) {
      P.box([s * (W * 0.86 - 0.42), 0.09, zc - 0.1], [0.72, 0.15, 2.1], 'cloth', tc, [0, 0, 0], m);
      for (let k = 0; k < 3; k++)
        P.box([s * (W * 0.86 - 0.14), 0.36, zc - 0.8 + k * 0.72], [0.17, 0.38, 0.6], 'cloth', [0x8c3b2c, 0xa88a4e, 0x3e5a57][(i + k) % 3], [0, 0, s * -0.2], m);
    }
    const sx = W * 0.5,
      sz = zc - W * 0.62;
    P.lathe(
      [sx, 0, sz],
      [
        [0.001, 0.06],
        [0.2, 0.06],
        [0.22, 0.12],
        [0.22, 0.5],
        [0.17, 0.56],
        [0.001, 0.57],
      ],
      'plain',
      0x34302d,
      m,
    );
    P.rod([sx, 0.56, sz], [sx, 2.0, sz], 0.05, 'plain', 0x3d3935, 8, m);
    P.rod([sx, 1.96, sz], [sx + 0.7, 2.1, sz - 0.5], 0.05, 'plain', 0x3d3935, 8, m); // bukhari stove
    P.lathe(
      [sx, 0.57, sz],
      [
        [0.001, 0],
        [0.1, 0],
        [0.12, 0.07],
        [0.08, 0.15],
        [0.03, 0.17],
        [0.001, 0.2],
      ],
      'metal',
      0x9aa0a0,
      m,
    );
    for (let k = 0; k < 4; k++)
      P.box(
        [-W * 0.5 + (k % 2) * 0.03, 0.12 + k * 0.17, zc - W * 0.72],
        [0.96 - (k % 2) * 0.07, 0.155, 0.56],
        'cloth',
        [0x7a3238, 0x43566a, 0x9a8048, 0x56684e][k],
        [0, (k % 2) * 0.05, 0.01],
        m,
      ); // kettle, bedding
    P.lathe(
      [0.25, 0.04, zc + 0.35],
      [
        [0.001, 0.01],
        [0.17, 0.01],
        [0.2, 0.035],
        [0.19, 0.035],
        [0.001, 0.02],
      ],
      'metal',
      0xb0b2b0,
      m,
    );
    for (let k = 0; k < 3; k++)
      P.lathe(
        [0.18 + k * 0.08, 0.055, zc + 0.3 + (k % 2) * 0.1],
        [
          [0.018, 0],
          [0.028, 0.06],
          [0.026, 0.06],
        ],
        'plain',
        0xb9c2b4,
        m,
        8,
      ); // tray and tea glasses
    for (let k = 0; k < 2; k++)
      P.lathe(
        [W * 0.62, 0, zc + W * 0.55 - k * 0.36],
        [
          [0.001, 0],
          [0.13, 0],
          [0.14, 0.3],
          [0.05, 0.38],
          [0.05, 0.42],
        ],
        'plain',
        k ? 0x2f5c7c : 0xb7a21f,
        m,
        10,
      );
    P.rod([0, 2.95, zc], [0, 2.3, zc], 0.005, 'plain', 0x111111, 4, m);
    P.blob([0, 2.25, zc], [0.045, 0.06, 0.045], 'glow', 0xffd9a0, 0, m); // water cans, bulb
  } else if (use === 'left') {
    // a family moved out some years ago
    const hx = -W * 0.35,
      hz = zc - W * 0.3;
    for (let k = 0; k < 9; k++) stone(hx + Math.cos(k * 0.7) * 0.34, hz + Math.sin(k * 0.7) * 0.34, 0.1 + R() * 0.05, 0x5b4c3e);
    P.blob([hx, 0.02, hz], [0.27, 0.05, 0.27], 'plain', 0x2b2724, 0.1, m);
    for (let k = 0; k < 5; k++)
      P.rod([hx + (R() - 0.5) * 0.4, 0.05, hz + (R() - 0.5) * 0.4], [hx + (R() - 0.5) * 0.5, 0.09, hz + (R() - 0.5) * 0.5], 0.014, 'wood', 0x2a221c, 5, m); // cold hearth
    P.box([W * 0.38, 0.015, zc - W * 0.2], [1.1, 0.02, 1.8], 'cloth', 0x8a7a55, [0, 0.25, 0], m);
    P.blob([W * 0.45, 0.1, zc - W * 0.62], [0.42, 0.1, 0.28], 'cloth', 0x5d5348, 0.15, m, [0, 0.4, 0]); // rotted mat, a quilt left behind
    P.box([-W * 0.62, 0.32, zc + W * 0.35], [W * 0.55, 0.64, 0.24], 'mud', 0xa58a6c, [0, 0.05, 0], m);
    P.lathe(
      [W * 0.7, 0.45, zc + W * 0.4],
      [
        [0.001, 0],
        [0.1, 0.01],
        [0.13, 0.14],
        [0.09, 0.2],
      ],
      'stone',
      0x8e5a3c,
      m,
      12,
      [0.1, 0, 1.3],
    );
    for (let k = 0; k < 3; k++) P.rod([-W * 0.9, 1.5, zc - 0.5 + k * 0.4], [-W * 0.9 + 0.22, 1.53, zc - 0.5 + k * 0.4], 0.016, 'wood', 0x5a432d, 5, m);
    ring(12, (x, z) => stone(x, z, 0.05 + R() * 0.08));
  } else if (use === 'store') {
    // fodder, dung cakes and sacks
    P.blob([-W * 0.4, 0.3, zc - W * 0.35], [W * 0.5, 0.75, W * 0.42], 'cloth', 0xb79a52, 0.4, m, [0, 0.4, 0], 3);
    P.blob([W * 0.1, 0.15, zc - W * 0.5], [W * 0.4, 0.42, W * 0.3], 'cloth', 0xa98d4a, 0.4, m, [0, 1.4, 0], 3);
    for (let k = 0; k < 26; k++)
      P.blob(
        [W * 0.62 + (k % 2) * 0.16 - 0.08, 0.06 + Math.floor(k / 8) * 0.1, zc - 0.7 + (k % 8) * 0.2],
        [0.13, 0.045, 0.12],
        'stone',
        0x5e4a30,
        0.15,
        m,
        [0, R() * 6, 0],
        1,
      );
    for (let k = 0; k < 3; k++)
      P.blob([W * 0.45 - k * 0.1, 0.24, zc + W * 0.45 + k * 0.1 - 0.2], [0.25, 0.36, 0.2], 'cloth', [0xb7a987, 0xa79a7c, 0xc2b590][k], 0.1, m, [0.1, k, 0]);
    P.rod([-W * 0.75, 0, zc + 0.6], [-W * 0.86, 1.55, zc + 0.5], 0.018, 'wood', 0x8a6a45, 6, m);
  } else {
    ring(26, (x, z) => stone(x, z, 0.04 + R() * R() * 0.22, R() < 0.3 ? 0xc2a988 : 0xa58a68));
    for (let k = 0; k < 9; k++)
      P.box(
        [(R() - 0.5) * W * 1.5, 0.02, zc - R() * W * 0.8],
        [0.1 + R() * 0.16, 0.02, 0.08 + R() * 0.12],
        'mud',
        k % 4 ? 0xb9a284 : 0x7d4433,
        [0.1, R() * 3, 0.05],
        m,
      );
  }
  if (use === 'home' || use === 'store') {
    const dm = m.clone().multiply(P.mat([-0.8, 0, -1.3], [0, 1.15 + R() * 0.5, 0]));
    P.sky = 0.8;
    for (let k = 0; k < 5; k++)
      P.box([1.6 * 0.09 + k * 1.6 * 0.18, 1.02, 0], [1.6 * 0.172, 2.0, 0.035], 'wood', [0x6f8a8c, 0x7a5a38, 0x55734f][i % 3], [0, 0, 0], dm);
    for (const h of [0.35, 1.05, 1.75]) P.box([1.6 * 0.45, h, 0.03], [1.6 * 0.88, 0.1, 0.03], 'wood', 0x664a2e, [0, 0, 0], dm);
  }
  if (use !== 'store') {
    P.sky = 0.8;
    for (const s of [-1, 1]) P.box([s * 0.86, 1.02, -1.16], [0.1, 2.06, 0.13], 'wood', 0x7c6a57, [0, 0, 0], m);
    P.box([0, 2.1, -1.16], [2, 0.12, 0.15], 'wood', 0x7c6a57, [0, 0, 0.01], m);
    P.box([0, 2.62, -1.2], [2.1, 0.94, 0.16], 'mud', 0xa8876a, [0, 0, 0], m);
  } // plain weathered frame, mud above it
  return { x: ix, z: iz, y, ox, oz };
}
export function projector(P: Props, m: THREE.Matrix4) {
  for (const [x, z] of [
    [-0.45, -0.3],
    [0.45, -0.3],
    [-0.45, 0.4],
    [0.45, 0.4],
  ])
    P.rod([x * 1.25, -0.1, z * 1.25], [x, 0.98, z], 0.025, 'metal', 0x4a4a4a, 6, m);
  P.box([0, 1, 0.05], [1.1, 0.05, 0.85], 'wood', 0x6f563a, [0, 0, 0], m);
  P.box([0, 1.28, 0.1], [0.75, 0.46, 0.95], 'plain', 0x22252a, [0.16, 0, 0], m);
  P.rod([0, 1.4, -0.35], [0, 1.46, -0.55], 0.12, 'metal', 0x15161a, 16, m);
  P.rod([0, 1.455, -0.53], [0, 1.465, -0.56], 0.1, 'glow', 0xffd7a0, 16, m);
  P.box([2.4, 0.35, 1.2], [0.9, 0.6, 0.55], 'metal', 0x8a2f22, [0, 0.4, 0], m);
  P.rod([0.4, 0.05, 0.4], [2.1, 0.04, 1.1], 0.015, 'plain', 0x141414, 5, m);
}
