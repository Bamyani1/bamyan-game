import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Game } from '../../../../core/types';
import { sack } from '../../../kit';
import { canvasTex, mats, mesh, once, share, std } from '../../../life/things';
import type { Run } from '../../../run';
import { rifle } from '../../props';
/** Things that only this mission has: two scales, a tinsmith's shelf, the shed over the market cellar. */
type Geo = THREE.BufferGeometry;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  UP = V(0, 1, 0);
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0): Geo => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const pole = (a: THREE.Vector3, b: THREE.Vector3, r: number, r2 = r): Geo => {
  const d = b.clone().sub(a),
    l = d.length();
  return new THREE.CylinderGeometry(r2, r, l, 9)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()))
    .translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
};
const one = (...g: Geo[]) => mergeGeometries(g.map((q) => (q.index ? q.toNonIndexed() : q)))!;
/** Written with chalk: the taxman's limit, in the figures of the country. */
const board = once(() =>
  std(0xffffff, 0.95, {
    map: canvasTex(256, 128, (x) => {
      x.fillStyle = '#2b2622';
      x.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 260; i++) {
        x.fillStyle = `rgba(255,255,255,${(i % 5) * 0.008})`;
        x.fillRect((i * 67) % 256, (i * 41) % 128, 22, 2);
      }
      x.fillStyle = '#e9e2d2';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.direction = 'rtl';
      x.font = '700 62px Kufi, sans-serif';
      x.fillText('۵۰ کیلو', 128, 66);
    }),
  }),
);
const face = once(() =>
  std(0xffffff, 0.6, {
    map: canvasTex(256, 256, (x) => {
      x.fillStyle = '#e6dcc2';
      x.fillRect(0, 0, 256, 256);
      x.translate(128, 128);
      for (let k = 0; k <= 90; k += 5) {
        const a = -Math.PI * 0.75 + (k / 90) * Math.PI * 1.5;
        x.save();
        x.rotate(a);
        x.fillStyle = k > 50 ? '#a4321c' : k >= 40 ? '#1d6a4d' : '#2b2622';
        x.fillRect(-3, -118, 6, k % 10 ? 16 : 28);
        x.restore();
      }
    }),
  }),
);
const legs = once(() =>
  one(
    ...[0, 1, 2].map((i) => {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      return pole(V(Math.sin(a) * 0.62, 0, Math.cos(a) * 0.62), V(-Math.sin(a) * 0.05, 1.98, -Math.cos(a) * 0.05), 0.026, 0.02);
    }),
  ),
);
const chain = once(() =>
  one(
    pole(V(0, 1.86, 0), V(0, 1.66, 0), 0.006),
    pole(V(0, 1.34, 0), V(0, 1.12, 0), 0.006),
    new THREE.TorusGeometry(0.035, 0.008, 6, 14, 4.4).translate(0, 1.08, 0),
    new THREE.CylinderGeometry(0.17, 0.17, 0.06, 28).rotateX(Math.PI / 2).translate(0, 1.5, 0),
  ),
);
const hand = once(() => one(box(0.012, 0.13, 0.004, 0, 0.055, 0), new THREE.CylinderGeometry(0.014, 0.014, 0.008, 12).rotateX(Math.PI / 2)));
const grain = once(() =>
  std(0xffffff, 0.88, {
    map: canvasTex(512, 512, (x) => {
      for (let k = 0; k < 5; k++) {
        const y = k * 102.4,
          r = (i: number) => {
            const q = Math.sin(i * 12.9898 + k * 78.2) * 43758.5;
            return q - Math.floor(q);
          },
          l = 0.8 + 0.3 * r(1);
        x.fillStyle = `rgb(${166 * l},${130 * l},${90 * l})`;
        x.fillRect(0, y, 512, 103);
        for (let i = 0; i < 90; i++) {
          const v = y + 2 + r(i + 5) * 98,
            a = 0.05 + 0.16 * r(i + 200);
          x.strokeStyle = r(i + 400) > 0.35 ? `rgba(52,32,16,${a})` : `rgba(205,170,122,${a})`;
          x.lineWidth = 0.6 + 2 * r(i + 300);
          x.beginPath();
          for (let j = 0; j <= 8; j++) x.lineTo(j * 64, v + Math.sin(j * 0.785 + r(i) * 6) * 2.2);
          x.stroke();
        }
        for (let i = 0; i < 2; i++) {
          const a = 60 + r(i + 700) * 390,
            b = y + 28 + r(i + 800) * 46;
          for (let q = 4; q > 0; q--) {
            x.fillStyle = `rgba(58,34,16,${0.16 + 0.1 * (4 - q)})`;
            x.beginPath();
            x.ellipse(a, b, q * 4.4, q * 2.1, 0, 0, 7);
            x.fill();
          }
        }
      }
    }),
  }),
);
/** Sawn boards in one mesh: size and middle of each, the grain along the longest side. */
const boards = (l: number[][]): Geo =>
  one(
    ...l.map(([w, h, d, x, y, z, turn = 0], i) => {
      const g = new THREE.BoxGeometry(w, h, d),
        P = g.attributes.position,
        N = g.attributes.normal,
        U = g.attributes.uv,
        S = [w, h, d],
        L = S.indexOf(Math.max(...S)),
        off = (i * 0.37) % 1;
      for (let q = 0; q < P.count; q++) {
        const p = [P.getX(q), P.getY(q), P.getZ(q)],
          n = [N.getX(q), N.getY(q), N.getZ(q)].findIndex((v) => Math.abs(v) > 0.5),
          a = n === L ? (L + 1) % 3 : L,
          b = 3 - n - a;
        U.setXY(q, p[a] / 1.5 + off, ((i % 5) + 0.5 + Math.max(-0.48, Math.min(0.48, p[b] / 0.21))) / 5);
      }
      return g.rotateX(turn).translate(x, y, z);
    }),
  );
/** An open crate of boards with ropes at its ends and ten rifles in it, 1.36 m long. */
export function crate() {
  const o = new THREE.Group(),
    M = mats();
  mesh(
    once2('crate', () =>
      boards([
        ...[-0.235, 0.235].flatMap((z) => [
          [1.36, 0.165, 0.022, 0, 0.09, z],
          [1.36, 0.165, 0.022, 0, 0.262, z],
        ]),
        ...[-0.669, 0.669].flatMap((x) => [
          [0.022, 0.165, 0.448, x, 0.09, 0],
          [0.022, 0.165, 0.448, x, 0.262, 0],
        ]),
        ...[-0.5, 0.5].flatMap((x) => [-0.254, 0.254].map((z) => [0.09, 0.345, 0.018, x, 0.176, z])),
        [1.31, 0.02, 0.448, 0, 0.02, 0],
      ]),
    ),
    grain(),
    0,
    0,
    0,
    o,
  );
  mesh(
    once2('straw', () => new THREE.BoxGeometry(1.31, 0.22, 0.446).translate(0, 0.14, 0)),
    M.plaster,
    0,
    0,
    0,
    o,
  );
  mesh(
    once2('ropes', () =>
      one(
        ...[-1, 1].map((s) =>
          new THREE.TorusGeometry(0.085, 0.011, 7, 16, Math.PI)
            .rotateZ(Math.PI)
            .rotateY(Math.PI / 2)
            .translate(s * 0.69, 0.25, 0),
        ),
      ),
    ),
    M.cloth,
    0,
    0,
    0,
    o,
  );
  for (let i = 0; i < 5; i++) {
    const r = rifle();
    r.position.set(-0.24 + (i % 2) * 0.03, 0.285 + (i % 3) * 0.008, -0.16 + i * 0.08);
    r.rotation.set(0, Math.PI / 2 + (i - 2) * 0.012, Math.PI / 2);
    o.add(r);
  }
  return o;
}
/** Bibi Hawa's scale: three poles, a dial and a hook; the sack hangs on it. Front along +z. */
export class Balance {
  readonly o = new THREE.Group();
  private needle: THREE.Mesh;
  private bag: THREE.Mesh;
  private top = new THREE.Group();
  private kg = 0;
  constructor() {
    const M = mats();
    mesh(legs(), M.wood, 0, 0, 0, this.o);
    mesh(chain(), M.dark, 0, 0, 0, this.o);
    mesh(new THREE.CircleGeometry(0.155, 28), face(), 0, 1.5, 0.032, this.o);
    this.needle = mesh(hand(), M.dark, 0, 1.5, 0.036, this.o);
    this.bag = sack() as THREE.Mesh;
    this.bag.rotation.x = -Math.PI / 2;
    this.o.add(this.bag);
    this.o.add(this.top);
    this.set(0);
  }
  /** Kilos in it: the sack gets fat, the needle turns. */
  set(kg: number) {
    this.kg += (kg - this.kg) * 0.25;
    const k = Math.min(1, this.kg / 60),
      h = 0.42 + 0.58 * k;
    this.bag.scale.set(0.62 + 0.42 * k, 0.72 + 0.72 * k, h);
    this.bag.position.y = 1.06 - 0.39 * h;
    this.needle.rotation.z = Math.PI * 0.75 - Math.min(1, this.kg / 90) * Math.PI * 1.5;
  }
}
/** The taxman's scale: a plate on a box, a column with a dial, and the board with his limit. Front along +z. */
export function platform() {
  const o = new THREE.Group(),
    M = mats();
  mesh(
    once2('plate', () =>
      one(
        box(0.62, 0.05, 0.62, 0, 0.16, 0.1),
        box(0.5, 0.12, 0.5, 0, 0.07, 0.1),
        box(0.07, 1.05, 0.05, 0, 0.62, -0.28),
        new THREE.CylinderGeometry(0.2, 0.2, 0.07, 28).rotateX(Math.PI / 2).translate(0, 1.22, -0.27),
      ),
    ),
    M.iron,
    0,
    0,
    0,
    o,
  );
  mesh(new THREE.CircleGeometry(0.18, 28), face(), 0, 1.22, -0.233, o);
  const n = mesh(hand(), M.dark, 0, 1.22, -0.228, o);
  n.name = 'needle';
  n.rotation.z = Math.PI * 0.75;
  mesh(
    once2('stake', () => pole(V(0.62, 0, -0.3), V(0.62, 1.35, -0.3), 0.022)),
    M.wood,
    0,
    0,
    0,
    o,
  );
  mesh(new THREE.PlaneGeometry(0.62, 0.31), board(), 0.62, 1.2, -0.27, o).rotation.z = 0.03;
  return o;
}
const made = new Map<string, Geo>();
const once2 = (k: string, f: () => Geo) => {
  let g = made.get(k);
  if (!g) made.set(k, (g = f()));
  return g;
};
/** The tinsmith's shelf, wide enough for a hole behind it. Front along +z. */
export function shelf() {
  const o = new THREE.Group(),
    M = mats();
  mesh(
    once2('shelf', () =>
      boards([
        ...[-0.92, 0.92].map((x) => [0.05, 2.06, 0.36, x, 1.03, 0]),
        ...[0.12, 0.62, 1.12, 1.6, 2.04].map((y) => [1.86, 0.035, 0.36, 0, y, 0]),
        ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => [0.187, 2.04, 0.02, -0.838 + i * 0.186, 1.03, -0.175]),
      ]),
    ),
    grain(),
    0,
    0,
    0,
    o,
  );
  const pot = once2(
      'tin',
      () =>
        new THREE.LatheGeometry(
          [
            [0.001, 0],
            [0.09, 0],
            [0.105, 0.05],
            [0.1, 0.15],
            [0.07, 0.19],
            [0.085, 0.215],
          ].map(([a, b]) => new THREE.Vector2(a, b)),
          20,
        ),
    ),
    tin = once2('tins', () =>
      one(
        ...[0.14, 0.64, 1.14, 1.62].flatMap((y, i) =>
          [-0.7, -0.38, -0.02, 0.34, 0.68]
            .filter((_, k) => (k + i) % 4 !== 3)
            .map((x, k) => {
              const s = 0.8 + ((k * 7 + i * 3) % 5) * 0.12;
              return pot.clone().scale(s, s, s).translate(x, y, 0.02);
            }),
        ),
      ),
    );
  mesh(tin, bright(), 0, 0, 0, o);
  return o;
}
const bright = once(() => std(0xa3abab, 0.38, { metalness: 0.75, side: THREE.DoubleSide }));
/** The shed over the ladder at the potato market: old boards on posts, open to the south. Front along +z, 4.4 m wide. */
export function shed() {
  const o = new THREE.Group(),
    rnd = (i: number) => {
      const q = Math.sin(i * 91.7) * 4375.5;
      return q - Math.floor(q);
    },
    g: Geo[] = [],
    b: number[][] = [],
    W = 2.2,
    D = 1.8;
  for (const [x, z] of [
    [-W, -D],
    [W, -D],
    [-W, D],
    [W, D],
  ])
    g.push(pole(V(x, -0.3, z), V(x, z > 0 ? 2.75 : 2.35, z), 0.07, 0.06));
  for (const z of [-D, 0, D]) g.push(pole(V(-W - 0.2, 2.4 + (z + D) * 0.111, z), V(W + 0.2, 2.4 + (z + D) * 0.111, z), 0.05));
  for (let i = 0; i < 22; i++) b.push([0.185, 2.3 + rnd(i) * 0.12, 0.028, -W + 0.1 + i * 0.2, 1.12, -D - 0.05 + rnd(i + 40) * 0.015]);
  for (const s of [-1, 1])
    for (let i = 0; i < 18; i++)
      b.push([0.028, 2.25 + (i / 18) * 0.34 + rnd(i + 7 * s) * 0.1, 0.185, s * (W + 0.05), 1.12 + (i / 18) * 0.17, -D + 0.1 + i * 0.2]);
  for (let i = 0; i < 12; i++) b.push([0.36, 0.03, 4.3, -W - 0.1 + i * 0.4, 2.62 + rnd(i) * 0.02, 0, -0.11]);
  for (let i = -2; i < 3; i++) b.push([0.18, 0.045, 1.0, 0.9 + i * 0.19, 0.06, -0.9]);
  mesh(
    once2('posts', () => one(...g)),
    mats().wood,
    0,
    0,
    0,
    o,
  );
  mesh(
    once2('shed', () => boards(b)),
    grain(),
    0,
    0,
    0,
    o,
  );
  return o;
}
/** An open sack with potatoes on top. */
export async function full(m: Run) {
  const o = await m.guard(m.g.assets.instance('props/sack_potatoes_open.glb'));
  return o ? share(o) : (sack() as THREE.Object3D);
}
/** Puts something into the world until the picture changes. */
export function place(m: Run, o: THREE.Object3D, p: { x: number; y: number; z: number; yaw?: number }, turn = 0) {
  const g: Game = m.g;
  o.position.set(p.x, p.y, p.z);
  o.rotation.y = (p.yaw ?? 0) + turn;
  g.scene.add(o);
  g.engine.adopt(o);
  return o;
}
