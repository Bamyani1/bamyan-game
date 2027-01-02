// What the men at work have in their hands and before them. Everything in the metres of the clips: he stands at the origin and looks along +z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, once, rod, std } from '../game/life/things';

export type Kind = 'sweep' | 'rake' | 'dough' | 'pot' | 'pump' | 'tray' | 'crate';
const WOOD = 0x8d6a42,
  PALE = 0xb39468,
  DARK = 0x4a3a2c,
  IRON = 0x4b4c4e,
  TIN = 0x94948f,
  STRAW = 0xb08f4c,
  DOUGH = 0xe6d3ab,
  BRASS = 0x8f7038;
const _c = new THREE.Color(),
  _e = new THREE.Euler(),
  _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  one = new THREE.Vector3(1, 1, 1);
type At = [x: number, y: number, z: number, rx?: number, ry?: number, rz?: number];
/** A part in one colour at its place. */
function put(g: THREE.BufferGeometry, color: number, [x, y, z, a = 0, b = 0, c = 0]: At) {
  const o = g.index ? g.toNonIndexed() : g,
    n = o.attributes.position.count,
    k = new Float32Array(n * 3);
  _c.set(color);
  for (let i = 0; i < n; i++) _c.toArray(k, i * 3);
  o.setAttribute('color', new THREE.BufferAttribute(k, 3));
  return o.applyMatrix4(_m.compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(a, b, c)), one));
}
const fuse = (l: THREE.BufferGeometry[]) => mergeGeometries(l)!;
const pole = (l = 1.14) => put(rod(0.014, l, 6), PALE, [0, l / 2, 0]);
const ball = (r: number, flat = 1) => new THREE.IcosahedronGeometry(r, 0).scale(1, flat, 1);
/** A table: its top at `y`, `w` wide, from z `a` to `b`. */
function table(y: number, w: number, a: number, b: number, x = 0) {
  const d = b - a,
    l = [put(box(w, 0.035, d), WOOD, [x, y - 0.018, (a + b) / 2]), put(box(w - 0.1, 0.07, d - 0.1), DARK, [x, y - 0.07, (a + b) / 2])];
  for (const i of [-1, 1]) for (const z of [a + 0.06, b - 0.06]) l.push(put(box(0.05, y - 0.03, 0.05), DARK, [x + i * (w / 2 - 0.06), (y - 0.03) / 2, z]));
  return l;
}
const noise = (i: number) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
/** where crates stand on the ground and on the bench, metres beside the one of the clip, and the turn of the bench */ export const ROW = [0, 1, 2].map((i) => [(1 - i) * 0.45, (1 - i) * 0.26] as const);
const BENCH = [-0.94, 2.75, -0.524] as const;

/** What moves, and what stands there. */
const SHAPES: Record<Kind, { tool: () => THREE.BufferGeometry; rest?: () => THREE.BufferGeometry }> = {
  sweep: {
    tool: () =>
      fuse([
        pole(),
        put(new THREE.CylinderGeometry(0.02, 0.085, 0.2, 8, 1).scale(1, 1, 0.5), STRAW, [0, -0.015, 0]),
        put(new THREE.CylinderGeometry(0.03, 0.036, 0.03, 8, 1, true).scale(1, 1, 0.75), 0x7a2c22, [0, 0.045, 0]),
      ]),
  },
  rake: {
    tool: () => {
      const l = [pole(), put(box(0.34, 0.028, 0.028), DARK, [0, 0, 0, 0.62])];
      for (let i = 0; i < 9; i++) l.push(put(box(0.008, 0.075, 0.008), IRON, [(i - 4) * 0.04, -0.034, -0.02, 0.62]));
      return fuse(l);
    },
    rest: () => {
      const heap = new THREE.IcosahedronGeometry(0.4, 1).toNonIndexed(),
        q = heap.attributes.position;
      for (let i = 0; i < q.count; i++) {
        const k = 0.86 + 0.28 * noise(Math.round(q.getX(i) * 90) + Math.round(q.getY(i) * 70) * 3 + Math.round(q.getZ(i) * 80) * 7);
        q.setXYZ(i, q.getX(i) * k, q.getY(i) * k * 0.36, q.getZ(i) * k * 0.82);
      }
      heap.computeVertexNormals();
      const l = [put(heap, 0x4f3a1e, [0.15, 0, 1.55])];
      for (let i = 0; i < 70; i++) {
        const a = noise(i) * 6.28,
          r = 0.05 + 0.8 * noise(i + 50) ** 1.3,
          up = r < 0.38 ? 0.155 * Math.sqrt(1 - (r / 0.4) ** 2) : 0.008;
        l.push(put(new THREE.PlaneGeometry(0.07, 0.05), [0x7a5220, 0x5f3a1a, 0x8a6f30, 0x55552a][i % 4], [0.15 + Math.cos(a) * r, up + 0.012, 1.5 + Math.sin(a) * r * 0.85, -1.57 + noise(i + 9) * 0.5 - 0.25, noise(i + 20) * 0.5, a]));
      }
      return fuse(l);
    },
  },
  dough: {
    tool: () => fuse([put(rod(0.034, 0.24, 9), PALE, [0, 0, 0, 0, 0, Math.PI / 2]), put(rod(0.014, 0.42, 6), WOOD, [0, 0, 0, 0, 0, Math.PI / 2])]),
    rest: () =>
      fuse([
        ...table(0.735, 1.15, 0.26, 0.92, 0.06),
        put(box(0.56, 0.022, 0.42), PALE, [0, 0.747, 0.48]),
        put(new THREE.CylinderGeometry(0.15, 0.155, 0.013, 14), DOUGH, [0, 0.765, 0.47]),
        ...[0, 1, 2, 3, 4].map((i) => put(ball(0.045, 0.72), DOUGH, [0.4 + (i % 2) * 0.1, 0.765, 0.36 + i * 0.085])),
        put(new THREE.CylinderGeometry(0.13, 0.09, 0.09, 10), TIN, [-0.37, 0.78, 0.74]),
        put(new THREE.CylinderGeometry(0.115, 0.115, 0.01, 10), 0xefe9dc, [-0.37, 0.822, 0.74]),
      ]),
  },
  pot: {
    tool: () => fuse([put(rod(0.009, 0.34, 6), WOOD, [0, 0.17, 0]), put(ball(0.032, 0.5), WOOD, [0, 0, 0])]),
    rest: () =>
      fuse([
        put(new THREE.CylinderGeometry(0.21, 0.19, 0.6, 10), IRON, [-0.01, 0.3, 0.46]),
        put(box(0.17, 0.13, 0.05), 0x15110f, [-0.01, 0.17, 0.655]),
        put(new THREE.CylinderGeometry(0.225, 0.225, 0.03, 10), DARK, [-0.01, 0.61, 0.46]),
        put(new THREE.CylinderGeometry(0.175, 0.155, 0.26, 14, 1, true), TIN, [-0.01, 0.755, 0.46]),
        put(new THREE.CylinderGeometry(0.155, 0.168, 0.25, 14, 1, true).scale(-1, 1, 1), IRON, [-0.01, 0.757, 0.46]),
        put(new THREE.CylinderGeometry(0.163, 0.163, 0.012, 14), 0x8c3d1c, [-0.01, 0.815, 0.46]),
        ...[-1, 1].map((i) => put(new THREE.TorusGeometry(0.04, 0.009, 4, 7, Math.PI), IRON, [-0.01 + i * 0.172, 0.86, 0.455, 1.57, 0, i * -1.57])),
      ]),
  },
  pump: {
    tool: () => fuse([put(rod(0.016, 0.34, 7), DARK, [0, 0.026, 0, 0, 0, Math.PI / 2]), put(rod(0.007, 0.56, 5), TIN, [0, -0.26, 0])]),
    rest: () =>
      fuse([
        put(rod(0.023, 0.54, 9), 0x2f5d7c, [0, 0.29, 0.36]),
        put(box(0.26, 0.014, 0.07), IRON, [0, 0.015, 0.36]),
        put(new THREE.TorusGeometry(0.235, 0.075, 7, 16), 0x1d1d1e, [0.52, 0.075, 0.78, 1.57]),
        put(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 12), TIN, [0.52, 0.07, 0.78]),
        put(new THREE.CylinderGeometry(0.05, 0.05, 0.115, 8), IRON, [0.52, 0.07, 0.78]),
        put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.02, 0.05, 0.37], [0.12, 0.02, 0.5], [0.22, 0.02, 0.52], [0.33, 0.09, 0.66], [0.38, 0.1, 0.72]].map((p) => new THREE.Vector3(...p))), 9, 0.008, 4), 0x1d1d1e, [0, 0, 0]),
      ]),
  },
  tray: {
    tool: () => fuse([put(box(0.15, 0.018, 0.13), 0xc9c2b2, [0, 0.005, 0]), put(box(0.09, 0.012, 0.08), 0xa8473a, [0.01, 0.02, 0.01])]),
    rest: () => {
      const l = [...table(0.765, 0.92, 0.14, 0.86, -0.06), put(box(0.62, 0.012, 0.46), BRASS, [-0.09, 0.776, 0.42])];
      for (const [x, z, w, d] of [[0, 0.235, 0.62, 0.012], [0, -0.235, 0.62, 0.012], [0.31, 0, 0.012, 0.47], [-0.31, 0, 0.012, 0.47]]) l.push(put(box(w, 0.032, d), BRASS, [-0.09 + x, 0.79, 0.42 + z]));
      for (let i = 0; i < 4; i++) l.push(put(new THREE.CylinderGeometry(0.029, 0.023, 0.075, 7), i % 2 ? 0xd9e2dd : 0xc4d3cf, [-0.36 + i * 0.085, 0.803, 0.755]));
      l.push(put(new THREE.SphereGeometry(0.075, 10, 7).scale(1, 0.85, 1), 0x3f6b57, [0.24, 0.835, 0.74]), put(rod(0.011, 0.1, 5), 0x3f6b57, [0.15, 0.85, 0.74, 0, 0, 0.9]), put(rod(0.03, 0.02, 7), 0x3f6b57, [0.24, 0.9, 0.74]));
      return fuse(l);
    },
  },
  crate: {
    tool: () => {
      const l = [put(box(0.38, 0.012, 0.27), WOOD, [0, -0.16, 0])];
      for (const i of [-1, 1]) {
        for (const [k, y] of [-0.125, -0.045, 0.045].entries()) l.push(put(box(0.4, 0.06, 0.012), k === 2 ? 0x35615c : k ? PALE : WOOD, [0, y, i * 0.14]), put(box(0.012, 0.06, 0.27), k === 2 ? 0x35615c : k ? WOOD : PALE, [i * 0.198, y, 0]));
        for (const z of [-1, 1]) l.push(put(box(0.026, 0.25, 0.026), DARK, [i * 0.18, -0.04, z * 0.122]));
      }
      for (let i = 0; i < 12; i++) l.push(put(ball(0.045), [0xb8392a, 0xc8622a, 0xa9b23c, 0xb8392a][i % 4], [-0.13 + (i % 4) * 0.087, 0.035 + 0.02 * noise(i), -0.085 + Math.floor(i / 4) * 0.085, i, i * 2]));
      return fuse(l);
    },
    rest: () => {
      const [x, z, yaw] = BENCH,
        l = [put(box(1.62, 0.03, 0.36), WOOD, [0, 0.49, 0]), put(box(1.5, 0.06, 0.04), DARK, [0, 0.45, 0])];
      for (const i of [-1, 1]) for (const k of [-1, 1]) l.push(put(box(0.05, 0.48, 0.05), DARK, [i * 0.7, 0.24, k * 0.13]));
      return fuse(l).applyMatrix4(_m.makeRotationY(yaw).setPosition(x, 0, z));
    },
  },
};
const paint = once(() => Object.assign(std(0xffffff, 0.85, { vertexColors: true }), { name: 'aj_tools' }));
const made = new Map<string, THREE.BufferGeometry>();
function part(k: Kind, what: 'tool' | 'rest') {
  const f = SHAPES[k][what],
    name = `aj_${k}_${what}`;
  if (!f) return null;
  if (!made.has(name)) made.set(name, f());
  const m = new THREE.Mesh(made.get(name)!, paint());
  m.name = name;
  m.castShadow = m.receiveShadow = true;
  return m;
}
export const tool = (k: Kind) => part(k, 'tool')!;
export const around = (k: Kind) => part(k, 'rest');
/** What of it is solid: x, y, z, half the size, turn. */
export const SOLID: Partial<Record<Kind, [number, number, number, number, number, number, number]>> = {
  dough: [0.06, 0.37, 0.59, 0.57, 0.37, 0.33, 0],
  pot: [-0.01, 0.43, 0.46, 0.19, 0.43, 0.19, 0],
  pump: [0.52, 0.07, 0.78, 0.27, 0.07, 0.27, 0],
  tray: [-0.06, 0.39, 0.5, 0.46, 0.39, 0.36, 0],
  crate: [BENCH[0], 0.25, BENCH[1], 0.8, 0.25, 0.18, BENCH[2]],
};
/** Forgets the shapes: theirs are off. */
export function forget() {
  for (const g of made.values()) g.dispose();
  made.clear();
}
