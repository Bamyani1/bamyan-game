import * as THREE from 'three';
import type { Game } from '../core/types';
import { RAPIER, G, groups } from '../core/physics';
import { hash, sheaves, type Harvest } from './sheaves';
import { KIND, plots } from './plots';
import { middleOf, TILE, tileKey } from './valley/format';
/** The wheat harvest seen from far: sheaves leaning together in rows over the cut fields, and here and there a big straw stack. Plants near the camera (nature.ts) reach only 46 m. */
const FAR = 420,
  NEAR = 32,
  MOVE = 20,
  MAX = 900;
/** Shadows of sheaves and of stacks are thrown up to here. Beyond, they are smaller than the grass between them. */ const SHADE = 80,
  SHADE2 = 200;
/** The view may move or turn this much before the lists are filled again; that much room is left at the edges. */ const STEP = 2,
  TURN = 0.0875,
  COS = Math.cos(TURN / 2);
class Shape {
  p: number[] = [];
  c: number[] = [];
  /** Rings of a turned body: [height, radius, shade]. dx, dz lean its top. */
  turn(x: number, z: number, rings: [number, number, number][], n: number, dx: number, dz: number, rough: number, col: THREE.Color) {
    const at = (k: number, i: number) => {
      const [y, r, l] = rings[k],
        a = (i / n) * 6.2832,
        q = r * (1 + (hash(i % n, k + x * 9 + z * 5) - 0.5) * rough),
        t = y / rings[rings.length - 1][0];
      return { v: [x + dx * t + Math.cos(a) * q, y, z + dz * t + Math.sin(a) * q], l: l * (0.88 + 0.24 * hash((i % n) + 3, k + z * 7)) };
    };
    const put = (a: { v: number[]; l: number }) => {
      this.p.push(...a.v);
      this.c.push(col.r * a.l, col.g * a.l, col.b * a.l);
    };
    for (let k = 0; k + 1 < rings.length; k++)
      for (let i = 0; i < n; i++) {
        const a = at(k, i),
          b = at(k, i + 1),
          c = at(k + 1, i),
          d = at(k + 1, i + 1);
        for (const q of [a, c, b]) put(q);
        if (rings[k + 1][1] > 0) for (const q of [b, c, d]) put(q);
      }
    return this;
  }
  /** Loose stalks round a bound sheaf from (x, z), leaning by (dx, dz): out at the foot, in at the band, ears fanning out on top. */
  stalks(x: number, z: number, dx: number, dz: number, n: number, seed: number) {
    const tri = (v: number[][], l: number[], c: THREE.Color) =>
      v.forEach((q, i) => {
        this.p.push(...q);
        this.c.push(c.r * l[i], c.g * l[i], c.b * l[i]);
      });
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + hash(i, seed) * 0.6,
        h = 0.86 + hash(i, seed + 1) * 0.3,
        e = a + (hash(i, seed + 2) - 0.5) * 1.1,
        w = 0.011,
        l = 0.78 + hash(i, seed + 3) * 0.42,
        X = -Math.sin(a) * w,
        Z = Math.cos(a) * w,
        foot = 0.17 + hash(i, seed + 4) * 0.07,
        top = 0.1 + hash(i, seed + 5) * 0.17;
      const at = (y: number, q: number, b: number, k: number) => [x + dx * y + Math.cos(b) * q + X * k, y, z + dz * y + Math.sin(b) * q + Z * k],
        A = at(0, foot, a, -1),
        B = at(0, foot, a, 1),
        C = at(0.52, 0.112, a, 0.9),
        D = at(0.52, 0.112, a, -0.9),
        E = at(h, top, e, 0),
        F = at(h - 0.07, top * 0.9, e, 1.7),
        H = at(h - 0.07, top * 0.9, e, -1.7),
        T = at(h + 0.09, top * 1.25, e, 0);
      tri([A, B, C], [0.6 * l, 0.6 * l, l], straw);
      tri([A, C, D], [0.6 * l, l, l], straw);
      tri([D, C, E], [0.92 * l, 0.92 * l, 1.12 * l], straw);
      tri([H, F, T], [1.1 * l, 1.1 * l, 1.25 * l], ears);
    }
    return this;
  }
  /** A few straws hanging out of a stack. */
  wisp(x: number, y: number, z: number, a: number, i: number) {
    const l = 0.2 + hash(i, 52) * 0.3,
      b = a + (hash(i, 53) - 0.5) * 2.2,
      k = 0.8 + hash(i, 54) * 0.4;
    for (const q of [
      [x, y, z],
      [x - Math.sin(b) * 0.02, y + 0.02, z + Math.cos(b) * 0.02],
      [x + Math.cos(b) * l, y - l * (0.3 + hash(i, 55) * 0.6), z + Math.sin(b) * l],
    ]) {
      this.p.push(...q);
      this.c.push(old.r * k, old.g * k, old.b * k);
    }
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals();
    /* round, not cut from stone: corners that meet share one normal */ const N = g.attributes.normal as THREE.BufferAttribute,
      sum = new Map<string, THREE.Vector3>(),
      key = (i: number) =>
        this.p
          .slice(i * 3, i * 3 + 3)
          .map((v) => Math.round(v * 1e3))
          .join(),
      v = new THREE.Vector3();
    for (let i = 0; i < N.count; i++) {
      const k = key(i);
      v.fromBufferAttribute(N, i);
      sum.set(k, (sum.get(k) ?? new THREE.Vector3()).add(v));
    }
    for (let i = 0; i < N.count; i++) {
      v.copy(sum.get(key(i))!).normalize();
      N.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
  }
}
const straw = new THREE.Color(0xc9ab6a),
  old = new THREE.Color(0xb99d63),
  ears = new THREE.Color(0xcfae72);
/** Five sheaves against each other, bound at the waist, ears up. */
function stook() {
  const s = new Shape();
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257,
      x = Math.cos(a) * 0.36,
      z = Math.sin(a) * 0.36;
    s.turn(
      x,
      z,
      [
        [0, 0.16, 0.5],
        [0.5, 0.09, 0.72],
        [0.54, 0.1, 0.5],
        [0.86, 0.13, 0.85],
        [0.9, 0, 0.7],
      ],
      6,
      -x * 0.62,
      -z * 0.62,
      0.35,
      straw,
    );
    s.stalks(x, z, -x * 0.62, -z * 0.62, 30, i * 7 + 1);
  }
  return s.geo();
}
const stookFar = () =>
  new Shape()
    .turn(
      0,
      0,
      [
        [0, 0.52, 0.62],
        [0.55, 0.3, 0.86],
        [0.95, 0.34, 1.1],
        [1.08, 0, 0.95],
      ],
      7,
      0,
      0,
      0.5,
      straw,
    )
    .geo();
/** A straw stack as high as a man can throw: steep sides, round top. */
const body = (n: number) =>
  new Shape().turn(
    0,
    0,
    [
      [0, 1.8, 0.55],
      [0.35, 1.66, 0.78],
      [0.8, 1.72, 0.9],
      [1.3, 1.55, 0.98],
      [1.75, 1.15, 1.06],
      [2.1, 0.6, 1.1],
      [2.25, 0, 1.1],
    ],
    n,
    0,
    0,
    0.13,
    old,
  );
const rick = () => {
  const s = body(16);
  for (let i = 0; i < 260; i++) {
    const a = i * 2.4,
      q = hash(i, 51),
      y = 0.1 + q * 2,
      r = y < 1.3 ? 1.66 : 1.6 * Math.sqrt(Math.max(0, 1 - ((y - 1.2) / 1.05) ** 2)) + 0.02;
    s.wisp(Math.cos(a) * r, y, Math.sin(a) * r, a, i);
  }
  return s.geo();
};
/** The harvest of one tile, or of the town: middle and radius say when it can be left out. */
interface Part extends Harvest {
  x: number;
  z: number;
  r: number;
}
/** Straw stacks that nobody can walk through. tag: what they leave with. */
export function solid(g: Game, h: Harvest, tag?: unknown) {
  const a = h.stacks;
  for (let i = 0; i < a.length; i += 5) {
    const x = a[i],
      y = a[i + 1],
      z = a[i + 2],
      r = 1.55 * a[i + 3];
    g.physics.stream(
      x,
      z,
      2,
      () =>
        RAPIER.ColliderDesc.cylinder(1, r)
          .setTranslation(x, y + 1, z)
          .setCollisionGroups(groups(G.STATIC, 0xffff)),
      tag,
    );
  }
}
/** free: may something stand here (roads, water, bridges, story places)? */
export function harvest(g: Game, root: THREE.Object3D, free: (x: number, z: number, side: number) => boolean, /** straw, see nature.ts */ mat: THREE.Material) {
  const w = g.world,
    town = sheaves({
      n: plots.n,
      x0: -plots.half,
      z0: -plots.half,
      cut: (o) => plots.kind[o] === KIND.stubble,
      dir: (o) => plots.dir[o],
      cutAt: (x, z) => plots.at(x, z).kind === KIND.stubble && w.urbanAt(x, z) <= 0.6 && Math.hypot(x + 1649, z + 583) >= 38,
      edge: (x, z) => w.plotEdgeAt(x, z),
      height: (x, z) => w.heightAt(x, z),
      free,
    });
  solid(g, town);
  /** the fields of the valleys come and go with their tiles */ const parts = new Map<number, Part>([[-1, { ...town, x: 0, z: 0, r: 1e9 }]]);
  g.on('valley:enter', ({ i, k }) => {
    const h = w.beyond?.harvest(i, k);
    if (!h?.spots.length && !h?.stacks.length) return;
    parts.set(tileKey(i, k), { ...h, x: middleOf(i), z: middleOf(k), r: TILE * 0.71 });
    last.x = 1e9;
  });
  g.on('valley:leave', ({ i, k }) => {
    if (parts.delete(tileKey(i, k))) last.x = 1e9;
  });
  const mesh = (geo: THREE.BufferGeometry, max: number) => {
    const m = new THREE.InstancedMesh(geo, mat, max);
    m.count = 0;
    m.frustumCulled = false;
    m.receiveShadow = true;
    m.name = 'harvest';
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(m);
    return m;
  };
  /** With a colour for each, all white, as the crops have: then both are drawn with one shader. */ const white = (geo: THREE.BufferGeometry, max: number) => {
    const m = mesh(geo, max);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
    return m;
  };
  /** Only its shadow is drawn, and that from the plain shape. */ const shade = (geo: THREE.BufferGeometry, max: number) => {
    const m = mesh(geo, max);
    g.engine.shade(m, () => m.count);
    return m;
  };
  const plain = stookFar(),
    lump = body(9).geo(),
    close = white(stook(), 220),
    far = white(plain, MAX),
    big = white(rick(), 40),
    bigFar = white(lump, 160),
    dark = shade(plain, 200),
    darkBig = shade(lump, 60),
    o = new THREE.Object3D(),
    last = new THREE.Vector3(1e9, 0, 0),
    eye = new THREE.Vector3(1e9, 0, 0),
    dir = new THREE.Quaternion();
  if (g.q.has('qa'))
    console.info(`harvest ${town.spots.length / 5} sheaves, ${town.stacks.length / 5} stacks, the first at ${town.stacks.slice(0, 3).map(Math.round)}`);
  /** what stands within reach: its matrix, place and distance */ interface One {
    m: Float32Array;
    x: number;
    y: number;
    z: number;
    d: number;
    stack: boolean;
  }
  let here: One[] = [],
    wide = 0,
    all = false;
  const one = (a: number[], i: number, d: number, stack: boolean) => {
    o.position.set(a[i], a[i + 1], a[i + 2]);
    o.scale.setScalar(a[i + 3]);
    o.rotation.y = a[i + 4];
    o.updateMatrix();
    here.push({ m: Float32Array.from(o.matrix.elements), x: a[i], y: a[i + 1] + 1, z: a[i + 2], d, stack });
  };
  const put = (m: THREE.InstancedMesh, q: One) => {
    if (m.count < m.instanceMatrix.count) {
      (m.instanceMatrix.array as Float32Array).set(q.m, m.count * 16);
      m.count++;
    }
  };
  const send = (m: THREE.InstancedMesh) => {
    const a = m.instanceMatrix;
    a.clearUpdateRanges();
    if (m.count) {
      a.addUpdateRange(0, m.count * 16);
      a.needsUpdate = true;
    }
  };
  const seen = [close, far, big, bigFar];
  return () => {
    const s = g.engine.uniforms.gSeason.value as THREE.Vector4,
      on = s.y < 0.35 && s.z < 0.5;
    dark.visible = darkBig.visible = on;
    if (!on) {
      for (const m of seen) m.visible = false;
      last.x = 1e9;
      return;
    }
    const cam = g.camera,
      P = cam.position,
      V = g.engine.view,
      moved = Math.hypot(P.x - last.x, P.z - last.z) >= MOVE;
    if (moved) {
      last.copy(P);
      here = [];
      for (const { spots, stacks, x, z, r } of parts.values()) {
        if (Math.hypot(x - P.x, z - P.z) > r + FAR * 2) continue;
        for (let i = 0; i < spots.length; i += 5) {
          const d = Math.hypot(spots[i] - P.x, spots[i + 2] - P.z);
          if (d < FAR) one(spots, i, d, false);
        }
        for (let i = 0; i < stacks.length; i += 5) {
          const d = Math.hypot(stacks[i] - P.x, stacks[i + 2] - P.z);
          if (d < FAR * 2) one(stacks, i, d, true);
        }
      }
      dark.count = darkBig.count = 0;
      for (const q of here) if (q.d < (q.stack ? SHADE2 : SHADE)) put(q.stack ? darkBig : dark, q);
      send(dark);
      send(darkBig);
    }
    const p5 = cam.projectionMatrix.elements[5];
    if (!moved && all === V.all && P.distanceTo(eye) < STEP && Math.abs(cam.quaternion.dot(dir)) > COS && p5 >= wide) return;
    eye.copy(P);
    dir.copy(cam.quaternion);
    wide = p5;
    all = V.all;
    close.count = far.count = big.count = bigFar.count = 0;
    V.look(-1);
    for (const q of here) if (V.ball(q.x, q.y, q.z, 2.2 + STEP + (q.d + 6) * TURN)) put(q.stack ? (q.d < 60 ? big : bigFar) : q.d < NEAR ? close : far, q);
    for (const m of seen) {
      send(m);
      m.visible = m.count > 0;
    }
  };
}
