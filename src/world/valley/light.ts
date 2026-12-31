/** The whole valley in one small file: ground every 32 m, houses as plain boxes and all trees. It is shown wherever a tile is not loaded, so the valley is there from the first picture on. */
import * as THREE from 'three';
import type { Game } from '../../core/types';
import { divide } from '../../core/parts';
import { edgeOf, middleOf, TILE, tileAt, tileKey, type ValleyJson } from './format';
const V = 33,
  GAP = TILE / (V - 1);
export interface LightTile {
  i: number;
  k: number;
  base: number;
  /** 33 x 33 heights in metres */ h: Float32Array;
  /** x, z from the middle, half length, half width (1/16 m), turn (1/10000 of a full one), ground above base, height (1/16 m) */ houses: Int16Array;
  /** colour of each roof: five bits each of red, green and blue, 0: not known */ roofs?: Int16Array;
  /** its trees in Light.trees */ from: number;
  n: number;
}
export interface Light {
  tiles: Map<number, LightTile>;
  /** as World.trees */ trees: Float32Array;
}
/** Reads light.bin (docs/BIGGER_MAP.md). */
export function readLight(b: Uint8Array, J: ValleyJson): Light {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength),
    size = v.getUint32(0, true),
    head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + size))) as { tiles: { i: number; k: number; houses: number; trees: number; roof?: number }[] },
    bases = new Map(J.tiles.map(([i, k, base]) => [tileKey(i, k), base]));
  const trees = new Float32Array(head.tiles.reduce((s, t) => s + t.trees, 0) * 6),
    tiles: Light['tiles'] = new Map();
  let o = 4 + size,
    from = 0;
  for (const t of head.tiles) {
    const base = bases.get(tileKey(t.i, t.k)) ?? 0,
      h = new Float32Array(V * V),
      houses = new Int16Array(t.houses * 7),
      roofs = t.roof ? new Int16Array(t.houses) : undefined,
      n = t.trees,
      x0 = edgeOf(t.i),
      z0 = edgeOf(t.k);
    for (let q = 0; q < h.length; q++, o += 2) h[q] = base + v.getUint16(o, true) / 100;
    for (let q = 0; q < t.houses; q++) {
      for (let e = 0; e < 7; e++, o += 2) houses[q * 7 + e] = v.getInt16(o, true);
      if (roofs) (roofs[q] = v.getInt16(o, true)), (o += 2);
    }
    for (let q = 0; q < n; q++) {
      const e = (from + q) * 6;
      trees[e] = x0 + v.getUint16(o + 2 * q, true) / 32;
      trees[e + 1] = base + v.getInt16(o + 4 * n + 2 * q, true) / 16;
      trees[e + 2] = z0 + v.getUint16(o + 2 * n + 2 * q, true) / 32;
      trees[e + 3] = b[o + 6 * n + q];
      trees[e + 4] = b[o + 7 * n + q] / 100;
      trees[e + 5] = (b[o + 8 * n + q] / 256) * Math.PI * 2;
    }
    o += 9 * n;
    tiles.set(tileKey(t.i, t.k), { i: t.i, k: t.k, base, h, houses, roofs, from, n });
    from += n;
  }
  return { tiles, trees };
}
/** Trees that the map puts on a street or in a river get a height below -400: nobody draws them and nobody runs into them. */
export function clearTrees(L: Light, roads: { p: number[]; w: number }[], rivers: { p: number[]; w: number }[]) {
  const T = L.trees,
    C = 16,
    key = (a: number, b: number) => (a + 4096) * 8192 + b + 4096,
    cells = new Map<number, number[]>();
  for (let e = 0; e < T.length; e += 6) {
    const k = key(Math.floor(T[e] / C), Math.floor(T[e + 2] / C)),
      l = cells.get(k);
    if (l) l.push(e);
    else cells.set(k, [e]);
  }
  const line = (p: number[], n: number, w: number) => {
    for (let q = 0; q + n < p.length; q += n) {
      const x = p[q],
        z = p[q + n - 1],
        dx = p[q + n] - x,
        dz = p[q + 2 * n - 1] - z,
        l = dx * dx + dz * dz || 1;
      for (let a = Math.floor((Math.min(x, x + dx) - w) / C); a <= Math.floor((Math.max(x, x + dx) + w) / C); a++)
        for (let b = Math.floor((Math.min(z, z + dz) - w) / C); b <= Math.floor((Math.max(z, z + dz) + w) / C); b++)
          for (const e of cells.get(key(a, b)) ?? []) {
            const t = Math.max(0, Math.min(1, ((T[e] - x) * dx + (T[e + 2] - z) * dz) / l));
            if (Math.hypot(T[e] - x - dx * t, T[e + 2] - z - dz * t) < w) T[e + 1] = -500;
          }
    }
  };
  for (const r of roads) line(r.p, 3, r.w / 2 + 0.4);
  for (const r of rivers) line(r.p, 2, r.w / 2 + 0.2);
}
export function lightHeight(L: Light, x: number, z: number) {
  const t = L.tiles.get(tileKey(tileAt(x), tileAt(z)));
  if (!t) return null;
  const a = Math.min(V - 1.001, Math.max(0, (x - edgeOf(t.i)) / GAP)),
    b = Math.min(V - 1.001, Math.max(0, (z - edgeOf(t.k)) / GAP)),
    i = a | 0,
    k = b | 0,
    u = a - i,
    w = b - k,
    o = k * V + i;
  return (t.h[o] * (1 - u) + t.h[o + 1] * u) * (1 - w) + (t.h[o + V] * (1 - u) + t.h[o + V + 1] * u) * w;
}
const rnd = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** The two meshes of the light layer. ground, houses: keys of the tiles whose real ground or houses are shown; their part here is left out. */
export function lightMeshes(g: Game, L: Light, far: THREE.Material, ground: Set<number>, houses: Set<number>) {
  const T = [...L.tiles.values()],
    root = new THREE.Group();
  root.name = 'light';
  const keys = T.map((t) => tileKey(t.i, t.k)),
    Q = 4,
    /** a house part by part: walls by the way they look, in eighths of the compass, then the roof */ WAYS = 9;
  const add = (p: Float32Array, ix: number[], key: number[], n: number, mat: THREE.Material, off: Set<number>, name: string, to = 1e9, ways = 1) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const r = divide(p, ix, [ix.length], Uint16Array.from(key), n * Q * ways);
    geo.setIndex(new THREE.BufferAttribute(r.i, 1));
    geo.userData.parts = r.parts;
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.renderOrder = 3;
    m.receiveShadow = false;
    const c = g.camera.position,
      W = edgeOf(1) - edgeOf(0),
      at = (k: number, i: number, bit: number) => middleOf(i) + (k & bit ? W : -W) / 4,
      B = r.parts.box,
      of = new Map(Array.from(r.parts.key, (k, i) => [k, i * 6])),
      /** can the eye be before a wall that looks this way and stands somewhere in the box? */ before = (b: number, way: number) => {
        const a = (way * Math.PI) / 4,
          x = Math.cos(a),
          z = Math.sin(a);
        return x * c.x + z * c.z - Math.min(x * B[b], x * B[b + 3]) - Math.min(z * B[b + 2], z * B[b + 5]) > -0.5;
      },
      /** Walls that look away from the eye and roofs above it are never seen: half of all there is. */ turned = (key: number) => {
        const b = of.get(key)!,
          way = key % ways;
        return way === ways - 1 ? c.y > B[b + 1] - 0.5 : before(b, way) || before(b, way + 1);
      };
    g.engine.view.divide(
      m,
      (key) => {
        const k = (key / ways) | 0,
          n = (k / Q) | 0,
          t = T[n];
        return !off.has(keys[n]) && (to > 1e8 || Math.hypot(at(k, t.i, 1) - c.x, at(k, t.k, 2) - c.z) < to + W / 3) && (ways === 1 || turned(key));
      },
      false,
    );
    root.add(m);
    return geo;
  };
  {
    // ground: a grid with a skirt all round, in four quarters
    const S = V + 2,
      p = new Float32Array(T.length * S * S * 3),
      ix: number[] = [],
      key: number[] = [];
    T.forEach((t, n) => {
      const o = n * S * S,
        x0 = edgeOf(t.i),
        z0 = edgeOf(t.k);
      for (let k = 0; k < S; k++)
        for (let i = 0; i < S; i++) {
          const a = Math.min(V - 1, Math.max(0, i - 1)),
            b = Math.min(V - 1, Math.max(0, k - 1)),
            e = (o + k * S + i) * 3;
          p[e] = x0 + a * GAP;
          p[e + 1] = t.h[b * V + a] - (i && k && i < S - 1 && k < S - 1 ? 0 : 14);
          p[e + 2] = z0 + b * GAP;
        }
      for (let k = 0; k < S - 1; k++)
        for (let i = 0; i < S - 1; i++) {
          const a = o + k * S + i,
            q = n * Q + (k * 2 >= S - 1 ? 2 : 0) + (i * 2 >= S - 1 ? 1 : 0);
          ix.push(a, a + S, a + 1, a + 1, a + S, a + S + 1);
          key.push(q, q);
        }
    });
    const geo = add(p, ix, key, T.length, far, ground, 'far');
    geo.computeVertexNormals();
  }
  {
    // houses: four walls and a flat roof
    const N = T.reduce((s, t) => s + t.houses.length / 7, 0),
      p = new Float32Array(N * 60),
      nm = new Int8Array(N * 80),
      col = new Uint8Array(N * 80),
      ix: number[] = [],
      key: number[] = [];
    let h = 0;
    const c = new THREE.Color(),
      top = new THREE.Color(),
      /* as in material.ts: the sun of the game is warm and the colour was seen without it */ seen = new THREE.Color().setRGB(0.78, 0.83, 0.68, THREE.LinearSRGBColorSpace);
    T.forEach((t, n) => {
      const X = middleOf(t.i),
        Z = middleOf(t.k),
        H = t.houses;
      for (let e = 0; e < H.length; e += 7, h++) {
        const x = H[e] / 16,
          z = H[e + 1] / 16,
          a = H[e + 2] / 16,
          b = H[e + 3] / 16,
          th = (H[e + 4] / 1e4) * Math.PI * 2,
          y0 = t.base + H[e + 5] / 16 - 1.5,
          y1 = y0 + 1.5 + H[e + 6] / 16,
          C = Math.cos(th),
          S = Math.sin(th),
          q = n * Q + (z >= 0 ? 2 : 0) + (x >= 0 ? 1 : 0),
          o = h * 20;
        const at = [
          [-a, -b],
          [a, -b],
          [a, b],
          [-a, b],
        ].map(([u, w]) => [X + x + u * C - w * S, Z + z + u * S + w * C]);
        const r = rnd(h, 3);
        c.setRGB(0.44 + r * 0.1, 0.33 + r * 0.08, 0.235 + r * 0.06, THREE.LinearSRGBColorSpace).multiplyScalar(0.62 + rnd(h, 5) * 0.2);
        const roof = t.roofs?.[e / 7];
        if (roof) top.setRGB((roof >> 10) / 31, ((roof >> 5) & 31) / 31, (roof & 31) / 31, THREE.SRGBColorSpace).multiply(seen);
        else top.copy(c).multiplyScalar(1.12);
        for (let f = 0; f < 5; f++) {
          const v = o + f * 4,
            A = at[f % 4],
            B = at[(f + 1) % 4],
            pts =
              f < 4
                ? [
                    [A[0], y0, A[1]],
                    [A[0], y1, A[1]],
                    [B[0], y1, B[1]],
                    [B[0], y0, B[1]],
                  ]
                : [
                    [at[0][0], y1, at[0][1]],
                    [at[3][0], y1, at[3][1]],
                    [at[2][0], y1, at[2][1]],
                    [at[1][0], y1, at[1][1]],
                  ];
          const l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1,
            nx = (B[1] - A[1]) / l,
            nz = -(B[0] - A[0]) / l;
          for (let w = 0; w < 4; w++) {
            p.set(pts[w], (v + w) * 3);
            const z4 = (v + w) * 4;
            if (f < 4) {
              nm[z4] = nx * 127;
              nm[z4 + 2] = nz * 127;
            } else nm[z4 + 1] = 127;
            const s = f === 4 ? top : c;
            col[z4] = Math.min(255, s.r * 255);
            col[z4 + 1] = Math.min(255, s.g * 255);
            col[z4 + 2] = Math.min(255, s.b * 255);
            col[z4 + 3] = 255;
          }
          ix.push(v, v + 1, v + 2, v, v + 2, v + 3);
          const way = f < 4 ? Math.floor((Math.atan2(nz, nx) / Math.PI + 2) * 4) % 8 : 8;
          key.push(q * WAYS + way, q * WAYS + way);
        }
      }
    });
    if (N) {
      const m = new THREE.MeshStandardMaterial({ name: 'valley_far_houses', vertexColors: true, roughness: 0.96 });
      m.userData.snow = true;
      const geo = add(p, ix, key, T.length, m, houses, 'far_houses', 4500 /* a house is less than a point high from there on */, WAYS);
      geo.setAttribute('normal', new THREE.BufferAttribute(nm, 4, true));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
    }
  }
  return root;
}
