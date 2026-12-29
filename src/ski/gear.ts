/** Skis with their boots, and poles. No free model of them could be had without an account, and they are plain shapes: so they are made here. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Kit } from './glide';

/** metres: a ski ahead of the boot and behind it, and how far his ankle is above the snow */ export const AHEAD = 0.98,
  BEHIND = 0.74,
  HIGH = 0.155,
  /** a pole from the grip to its tip */ POLE = 1.16;
/** down from the ankle to the sole of the boot */ const SOLE = 0.112,
  THICK = 0.017;
type Ring = [y: number, z: number, half: number, wide: number];
const paint = (g: THREE.BufferGeometry, hex: number) => {
    const c = new THREE.Color(hex),
      n = g.attributes.position.count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    return g.index ? g.toNonIndexed() : g;
  },
  box = (x: number, y: number, z: number, a: number, b: number, c: number, hex: number, tilt = 0) => paint(new THREE.BoxGeometry(a, b, c).rotateX(tilt).translate(x, y, z), hex);

/** The board: narrow in the waist, wide at the shovel, its tip bent up. The middle of the boot is at z = 0. */
function board(stripes: [number, number, number]) {
  const N = 44,
    L = AHEAD + BEHIND,
    v: number[] = [],
    col: number[] = [],
    ix: number[] = [],
    c = new THREE.Color();
  for (let i = 0; i <= N; i++) {
    const u = i / N,
      z = -BEHIND + u * L,
      ahead = z > 0 ? z / AHEAD : -z / BEHIND,
      end = Math.min(1, (z > 0 ? AHEAD - z : BEHIND + z) / (z > 0 ? 0.13 : 0.05)),
      wide = (0.036 + (z > 0 ? 0.022 : 0.015) * ahead * ahead) * Math.sqrt(1 - (1 - end) ** 2 * 0.97),
      up = z > 0 ? 0.115 * Math.max(0, (z - AHEAD + 0.26) / 0.26) ** 2 : 0.018 * Math.max(0, (-z - BEHIND + 0.09) / 0.09) ** 2,
      thick = THICK * (1 - 0.55 * ahead ** 2);
    /* top left, top right, edge below right, edge below left */ v.push(-wide * 0.94, up + thick, z, wide * 0.94, up + thick, z, wide, up, z, -wide, up, z);
    const on = z > 0.62 ? stripes[1] : z > 0.5 ? stripes[2] : z < -0.5 ? stripes[1] : stripes[0];
    for (let k = 0; k < 4; k++) c.set(k < 2 ? on : 0x17181a).toArray(col, col.length);
    if (i < N)
      for (let k = 0; k < 4; k++) {
        const a = i * 4 + k,
          b = i * 4 + ((k + 1) % 4);
        ix.push(a, a + 4, b, b, a + 4, b + 4);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(ix);
  const o = g.toNonIndexed();
  o.computeVertexNormals();
  return o;
}
/** A closed skin over rings, from the lowest to the highest. */
function loft(rings: Ring[], hex: (y: number) => number, n = 18) {
  const v: number[] = [],
    col: number[] = [],
    ix: number[] = [],
    c = new THREE.Color();
  for (const [y, z, half, wide] of rings)
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 2 * Math.PI,
        s = Math.sin(a),
        q = Math.cos(a),
        p = 0.72 /* rounder than a box, squarer than an egg */;
      v.push(Math.sign(s) * Math.abs(s) ** p * wide, y, z + Math.sign(q) * Math.abs(q) ** p * half);
      c.set(hex(y)).toArray(col, col.length);
    }
  for (let r = 0; r < rings.length - 1; r++)
    for (let k = 0; k < n; k++) {
      const a = r * n + k,
        b = r * n + ((k + 1) % n);
      ix.push(a, b, a + n, b, b + n, a + n);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g.toNonIndexed();
}
function boot(hex: number) {
  const dark = 0x1a1c20,
    parts = [
      loft(
        [
          [0, 0.045, 0.155, 0.045],
          [0.022, 0.045, 0.158, 0.05],
          [0.024, 0.045, 0.152, 0.049],
          [0.05, 0.043, 0.15, 0.051],
          [0.078, 0.03, 0.134, 0.051],
          [0.1, 0.012, 0.11, 0.051],
          [0.125, -0.004, 0.09, 0.052],
          [0.155, -0.004, 0.08, 0.055],
          [0.2, 0.01, 0.079, 0.059],
          [0.25, 0.026, 0.081, 0.062],
          [0.252, 0.027, 0.07, 0.052],
          [0.235, 0.022, 0.06, 0.044],
        ],
        (y) => (y < 0.023 || y > 0.2502 ? dark : hex),
      ),
    ];
  for (const [y, z, w] of [
    [0.082, 0.1, 0.075],
    [0.118, 0.078, 0.07],
    [0.17, 0.082, 0.085],
    [0.215, 0.096, 0.09],
  ])
    parts.push(box(0, y, z, w, 0.011, 0.016, 0x9aa0a6, -0.5));
  return mergeGeometries(parts.map((g) => (g.deleteAttribute('uv'), g)))!;
}
const NAILS = 0x2c2e33;
export type Look = { board: [number, number, number]; boot: number; pole: number };
/** What he can ski on: lent, then bought at the hut. */
export const SKIS: { name: string; price: number; look: Look; kit: Kit }[] = [
  { name: 'Lent skis', price: 0, look: { board: [0xa32620, 0xe8e4da, 0x1f3a5f], boot: 0x37506b, pole: 0x8f9499 }, kit: { slide: 1, hold: 1 } },
  { name: 'Good used skis', price: 3000, look: { board: [0xd98a1b, 0x24262b, 0xe8e4da], boot: 0x2b2d31, pole: 0x24262b }, kit: { slide: 0.7, hold: 1.08 } },
  { name: 'New racing skis', price: 8000, look: { board: [0xf2f0ea, 0xc0281c, 0x17181b], boot: 0xc0281c, pole: 0xe6e6e2 }, kit: { slide: 0.4, hold: 1.16 } },
];
export interface Gear {
  /** ski, binding and boot: left, right. Their middle is his ankle */ skis: [THREE.Mesh, THREE.Mesh];
  /** from the grip down along -y */ poles: [THREE.Mesh, THREE.Mesh];
  drop(): void;
}
export function gear(look: Look = SKIS[0].look): Gear {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05 }),
    down = -HIGH,
    ski = mergeGeometries([
      board(look.board).translate(0, down, 0.03),
      box(0, down + THICK + 0.008, 0.2, 0.062, 0.018, 0.085, NAILS),
      box(0, down + THICK + 0.026, 0.215, 0.05, 0.026, 0.04, 0xc7c9cc),
      box(0, down + THICK + 0.008, -0.135, 0.06, 0.018, 0.13, NAILS),
      box(0, down + THICK + 0.034, -0.145, 0.046, 0.04, 0.05, 0xc7c9cc),
      box(0, down + THICK + 0.05, -0.2, 0.03, 0.012, 0.08, NAILS, 0.5),
      boot(look.boot).translate(0, -SOLE, 0),
    ])!,
    tube = (y: number, h: number, a: number, b: number, hex: number) => paint(new THREE.CylinderGeometry(a, b, h, 10).translate(0, y - h / 2, 0), hex),
    pole = mergeGeometries([
      tube(0.05, 0.13, 0.0155, 0.0135, 0x1b1c1f),
      paint(new THREE.SphereGeometry(0.019, 10, 6).scale(1, 0.6, 1).translate(0, 0.052, 0), 0x1b1c1f),
      tube(-0.08, POLE - 0.14, 0.0085, 0.006, look.pole),
      tube(-POLE + 0.06, 0.06, 0.005, 0.0015, 0x50545a),
      paint(new THREE.TorusGeometry(0.04, 0.005, 5, 16).rotateX(Math.PI / 2).translate(0, -POLE + 0.075, 0), 0x1b1c1f),
      paint(new THREE.CylinderGeometry(0.036, 0.036, 0.003, 12).translate(0, -POLE + 0.075, 0), 0x26282c),
      paint(new THREE.TorusGeometry(0.036, 0.003, 4, 14).scale(0.6, 1, 1).rotateY(Math.PI / 2).translate(0, -0.0, -0.03), 0x1b1c1f),
    ])!;
  const mesh = (g: THREE.BufferGeometry, name: string) => {
    const m = new THREE.Mesh(g, mat);
    m.name = name;
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    return m;
  };
  return {
    skis: [mesh(ski, 'ski'), mesh(ski, 'ski')],
    poles: [mesh(pole, 'ski_pole'), mesh(pole, 'ski_pole')],
    drop() {
      for (const m of [...this.skis, ...this.poles]) m.removeFromParent();
      ski.dispose();
      pole.dispose();
      mat.dispose();
    },
  };
}
/** What stands at the hut: pairs of skis against a rail, poles beside them and boots in a row. One mesh, 1.9 m wide, the wall behind it at z = 0. */
export function rack() {
  const parts: THREE.BufferGeometry[] = [],
    boards: [number, number, number][] = [
      [0xa32620, 0xe8e4da, 0x1f3a5f],
      [0x24507a, 0xd9a23a, 0xe8e4da],
      [0x2f6b4a, 0xe8e4da, 0x17181a],
      [0x6f7479, 0xa32620, 0xe8e4da],
    ],
    wood = 0x6d5136;
  for (const [y, z] of [
    [1.18, 0.16],
    [0.1, 0.42],
  ])
    parts.push(box(0, y, z, 1.9, 0.07, 0.07, wood));
  for (const x of [-0.92, 0.92]) parts.push(box(x, 0.62, 0.16, 0.08, 1.24, 0.08, wood), box(x, 0.1, 0.24, 0.07, 0.07, 0.42, wood));
  boards.forEach((b, i) => {
    for (const s of [0, 1]) {
      const g = board(b)
        .rotateX(-Math.PI / 2)
        .rotateY(Math.PI)
        .translate(0, BEHIND, 0)
        .rotateZ((i % 2 ? 1 : -1) * 0.02)
        .rotateX(-0.2);
      parts.push(g.translate(-0.76 + i * 0.34 + s * 0.115, 0.02, 0.47));
    }
  });
  for (let i = 0; i < 4; i++) {
    const x = 0.56 + i * 0.09;
    parts.push(
      paint(
        new THREE.CylinderGeometry(0.0085, 0.006, POLE, 8)
          .translate(0, POLE / 2, 0)
          .rotateX(-0.2)
          .translate(x, 0.02, 0.44),
        0x8f9499,
      ),
      paint(
        new THREE.CylinderGeometry(0.0155, 0.0135, 0.13, 8)
          .translate(0, POLE, 0)
          .rotateX(-0.2)
          .translate(x, 0.02, 0.44),
        0x1b1c1f,
      ),
      paint(
        new THREE.CylinderGeometry(0.036, 0.036, 0.004, 12)
          .translate(0, 0.075, 0)
          .rotateX(-0.2)
          .translate(x, 0.02, 0.44),
        0x26282c,
      ),
    );
  }
  for (let i = 0; i < 4; i++) parts.push(boot([0x37506b, 0x6b2f2a][i >> 1]).translate(-0.7 + (i >> 1) * 0.42 + (i % 2) * 0.13, 0, 0.72));
  const m = new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide }));
  m.castShadow = m.receiveShadow = true;
  return m;
}
