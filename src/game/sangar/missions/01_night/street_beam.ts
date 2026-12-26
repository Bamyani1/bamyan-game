import * as THREE from 'three';
import type { Run } from '../../../run';
import { canvasTex, mats, mesh, once, share, std } from '../../../life/things';
import { on } from './night';
import { KAKA_AT } from './place';
/** The roof beam on Kaka's back and what came down with it. */
export const LONG = 3.85,
  /** from its upper end to his back */ BACK = 2.35,
  /** the upper end lies this high, on two crates that stand on the step of the shop */ REST = 0.84,
  /** how steep it lies: over his back down to the road */ LIES = -0.2;
const noise = (a: number) => {
    const x = Math.sin(a * 127.1) * 43758.5453;
    return x - Math.floor(x);
  },
  /** 0 sound wood, 1 coal, along the beam (0..1) and round it: the fire has eaten in at different depths */ coal = (u: number, v: number) => {
    const e = 0.6 + 0.07 * Math.sin(v * 12.6 + 1) + 0.05 * Math.sin(v * 37.7) + 0.03 * Math.sin(v * 88);
    return Math.max(0, Math.min(1, (u - e) / 0.16));
  };
const W = 1024,
  H = 128;
const pixels = (f: (u: number, v: number, x: number, y: number) => [number, number, number]) =>
  canvasTex(W, H, (c) => {
    const d = c.createImageData(W, H);
    for (let y = 0, k = 0; y < H; y++)
      for (let x = 0; x < W; x++, k += 4) {
        const [r, g, b] = f(x / W, y / H, x, y);
        d.data[k] = r;
        d.data[k + 1] = g;
        d.data[k + 2] = b;
        d.data[k + 3] = 255;
      }
    c.putImageData(d, 0, 0);
  });
/** cracks in the coal: squares with dark seams, as burnt wood breaks */
const seam = (x: number, y: number) => {
  const row = Math.floor(y / 11),
    at = (x + noise(row) * 40 + 3 * Math.sin(y * 0.6)) % 23;
  return Math.max(0, 1 - Math.min(at, 23 - at, (y % 11) * 1.3) / 2.2);
};
const skin = once(() =>
  std(0xffffff, 0.92, {
    map: pixels((u, v, x, y) => {
      const line = noise(y * 3.1) * 0.5 + noise(Math.floor(x / 90 + noise(y) * 9) * 17 + y) * 0.5,
        long = Math.sin(u * 40 + Math.sin(v * 25) * 2) * 0.05,
        split = Math.abs(v * 4 - Math.floor(v * 4) - 0.45 - 0.08 * Math.sin(u * 19)) < 0.035 && u > 0.08 ? 0.45 : 1,
        q = (0.62 + 0.38 * line + long) * split,
        k = coal(u, v),
        smoke = 1 - 0.55 * Math.max(0, Math.min(1, (u - 0.35) / 0.3)),
        b = 16 + 20 * line - 12 * seam(x, y),
        ash = noise(x * 7.7 + y * 131) > 0.93 ? 26 : 0;
      return [118, 84, 54].map((c, i) => c * q * smoke * (1 - k) + (b + ash - i) * k) as [number, number, number];
    }),
    emissive: 0xffffff,
    emissiveIntensity: 1.6,
    emissiveMap: pixels((u, v, x, y) => {
      const k = coal(u, v),
        hot = Math.max(0, Math.sin(u * 61 + v * 9) * Math.sin(u * 23 - v * 14) - 0.45) * seam(x, y) * (k > 0.4 ? 1 : 0);
      return [255 * hot, 70 * hot, 12 * hot];
    }),
  }),
);
/** Hewn with an axe, thinner and broken where it burnt. Origin at the upper end, along +x. */
function wood() {
  const N = 40,
    R = 16,
    p: number[] = [],
    uv: number[] = [],
    ix: number[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    for (let j = 0; j <= R; j++) {
      const v = j / R,
        a = v * Math.PI * 2 + Math.PI / 4,
        /* a square with worn corners */ s = 0.088 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.82,
        w = (j % R) + 1,
        eaten = 1 - 0.2 * coal(u, v) * (0.5 + 0.5 * Math.sin(u * 47 + w * 2.3)) - 0.75 * Math.max(0, (u - 0.95) / 0.05) ** 1.5,
        hewn = 1 + 0.03 * Math.sin(u * 31 + w * 1.7) + 0.02 * Math.sin(u * 83 + w * 4.1),
        r = s * eaten * hewn;
      p.push(u * LONG - (i === N ? 0.12 * noise(w * 3.3) : 0), Math.sin(a) * r, Math.cos(a) * r);
      uv.push(u, v);
    }
  }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < R; j++) {
      const a = i * (R + 1) + j,
        b = a + R + 1;
      ix.push(a, a + 1, b, b, a + 1, b + 1);
    }
  for (const [i, u] of [
    [0, 0.02],
    [N, 0.99],
  ]) {
    const c = p.length / 3;
    p.push(i ? LONG - 0.09 : 0, 0, 0);
    uv.push(u, 0.5);
    for (let j = 0; j < R; j++) {
      const a = i * (R + 1) + j;
      ix.push(...(i ? [c, a, a + 1] : [c, a + 1, a]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
export function timber() {
  const o = new THREE.Group();
  mesh(wood(), skin(), 0, 0, 0, o);
  return o;
}
/** A place so far to Kaka's left and so far ahead of him. */
const by = (l: number, f: number) => {
  const s = Math.sin(KAKA_AT.yaw),
    c = Math.cos(KAKA_AT.yaw);
  return { x: KAKA_AT.x + c * l + s * f, z: KAKA_AT.z - s * l + c * f };
};
/** Poles of the same roof, lumps of its clay, and the two crates the beam came down on. */
export function rubble(m: Run) {
  const o = new THREE.Group();
  for (const [l, f, turn, r, len] of [
    [0.75, -1.25, -0.5, 0.032, 1.9],
    [1.7, -0.75, 1.9, 0.04, 1.6],
    [-0.75, -0.95, 0.35, 0.034, 1.7],
  ]) {
    const a = KAKA_AT.yaw + turn,
      c = by(l, f),
      end = (k: number) => on(m, { x: c.x + Math.cos(a) * len * k, z: c.z - Math.sin(a) * len * k }, r * 0.8),
      p = end(-0.5),
      q = end(0.5),
      d = q.clone().sub(p),
      g = new THREE.CylinderGeometry(r * 0.75, r, len, 9, 6).rotateZ(Math.PI / 2),
      n = g.attributes.position;
    /* poplar poles are never straight */ for (let i = 0; i < n.count; i++) n.setZ(i, n.getZ(i) + 0.035 * Math.sin(n.getX(i) * 2.4 + l * 5));
    g.computeVertexNormals();
    const s = mesh(g, skin(), 0, 0, 0, o);
    s.position.copy(p).add(q).multiplyScalar(0.5);
    s.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize());
  }
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4,
      d = 0.7 + ((i * 37) % 10) * 0.13,
      r = 0.03 + ((i * 53) % 9) * 0.009,
      g = new THREE.IcosahedronGeometry(r, 2),
      n = g.attributes.position;
    for (let k = 0; k < n.count; k++) {
      const x = n.getX(k) / r,
        y = n.getY(k) / r,
        z = n.getZ(k) / r,
        e = 1 + 0.2 * Math.sin(x * 3 + i) * Math.sin(z * 3.7 - i) + 0.1 * Math.sin(y * 7 + x * 5 + i * 2);
      n.setXYZ(k, x * e * r, Math.min(y * e, 0.75) * r * 0.72, z * e * r);
    }
    g.computeVertexNormals();
    const q = mesh(g, mats().clay, 0, 0, 0, o);
    q.position.copy(on(m, by(0.4 + Math.sin(a) * d * 1.3, -0.5 - Math.abs(Math.cos(a)) * d), r * 0.2));
    q.rotation.y = a;
  }
  const y = m.g.world.floorAt(KAKA_AT.x, KAKA_AT.z) + REST - 0.088;
  for (const [i, turn] of [
    [0, 0.2],
    [1, -0.14],
  ])
    void m.g.assets.instance('props/crate_wood.glb').then((c) => {
      if (!c || m.over) return;
      const at = by(0.16 - BACK, 0);
      /* the upper one just under the wood */ c.position.set(at.x, y - 0.03 - 0.243 * (2 - i), at.z);
      c.rotation.y = KAKA_AT.yaw + turn;
      o.add(share(c));
      m.g.engine.adopt(c);
    });
  return o;
}
