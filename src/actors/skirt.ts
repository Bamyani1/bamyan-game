/** The skirt of a woman who sits cross-legged. The skirt of somebody who stands cannot be bent into it, so a piece of cloth is hung from the waist and dropped over the knees once for each body; everybody with that body shares it. */
import * as THREE from 'three';
/** `around` threads by `down` rows. */
const N = 40,
  M = 9,
  STEPS = 90;
/** Bind height of the waist; below WAIST - 0.04 the body loses its own skirt. */
export const WAIST = 1.06;
/** From the waist to the hem: over the knees it takes more cloth than behind her. */
const reach = (t: number) => {
  const k = Math.min(1, Math.max(0, (Math.cos(t) + 0.65) / 0.6));
  const side = (Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) - 1.15) / 0.5;
  return 0.56 + 0.48 * k * k * (3 - 2 * k) + 0.12 * Math.exp(-side * side);
};
/** The way from the waist to the ground, tight over all that lies under it in the direction `t`: the upper hull of the legs seen from the side. */
function taut(p: THREE.Vector3, t: number, limbs: Limb[]): [number, number, number][] {
  const pts: [number, number][] = [],
    v = new THREE.Vector3(),
    sx = Math.sin(t),
    sz = Math.cos(t);
  for (const { a, b, r } of limbs)
    for (let k = 0; k <= 8; k++) {
      v.lerpVectors(a, b, k / 8).sub(p);
      const u = v.x * sx + v.z * sz,
        w = v.x * sz - v.z * sx;
      if (Math.abs(w) > r + 0.05) continue;
      for (let e = 0; e <= 4; e++) {
        const g = ((e / 4) * Math.PI) / 2;
        if (u + Math.cos(g) * r > 0) pts.push([u + Math.cos(g) * r, v.y + Math.sin(g) * r]);
      }
    }
  const far = pts.reduce((m, q) => Math.max(m, q[0]), 0);
  let x = 0,
    y = 0,
    l = 0;
  const way: [number, number, number][] = [[0, 0, 0]];
  const end: [number, number] = [Math.max(far + 0.05, 0.2), -p.y];
  pts.push(end);
  for (let e = 0; e < 40 && x < end[0]; e++) {
    let best = -1e9,
      n = end;
    for (const q of pts)
      if (q[0] > x + 1e-4) {
        const m = (q[1] - y) / (q[0] - x);
        if (m > best) {
          best = m;
          n = q;
        }
      }
    l += Math.hypot(n[0] - x, n[1] - y);
    [x, y] = n;
    way.push([x, y, l]);
  }
  return way;
}
export interface Limb {
  a: THREE.Vector3;
  b: THREE.Vector3;
  r: number;
}
/** `ring`: where the waist is in the sitting pose, one point for each thread, starting in front and going to her left. Works in small bites, so that no frame waits for it. */
export function* drape(ring: THREE.Vector3[], limbs: Limb[], heels = false): Generator<void, THREE.BufferGeometry> {
  const n = N * (M + 1),
    P = new Float32Array(n * 3),
    O = new Float32Array(n * 3),
    links: number[] = [],
    rest: number[] = [],
    slack: boolean[] = [];
  const id = (i: number, k: number) => (k * N + ((i + N) % N)) * 3;
  const ways = heels ? ring.map((p, i) => taut(p, (i / N) * Math.PI * 2, limbs)) : null;
  const cut = ring.map((_, i) => (ways ? ways[i][ways[i].length - 1][2] * 0.95 : reach((i / N) * Math.PI * 2))),
    out = new Float32Array(n),
    up = new Float32Array(n);
  /* cross-legged it falls like an open umbrella; on the heels it starts where it would hang tight, evened out between neighbours, with seven soft folds */
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    for (let k = 0; k <= M; k++) {
      const s = (k / M) * cut[i];
      let x = s,
        y = Math.min(0.3, s * 1.5) + (k ? 0.03 * Math.sin(t * 10) : 0);
      if (ways) {
        const w = ways[i];
        let e = 1;
        while (e < w.length - 1 && w[e][2] < s) e++;
        const f = (s - w[e - 1][2]) / (w[e][2] - w[e - 1][2] || 1);
        x = w[e - 1][0] + (w[e][0] - w[e - 1][0]) * f;
        y = w[e - 1][1] + (w[e][1] - w[e - 1][1]) * f;
      }
      out[k * N + i] = x;
      up[k * N + i] = y;
    }
  }
  if (ways)
    for (const f of [out, up])
      for (let e = 0; e < 3; e++)
        for (let k = 1; k <= M; k++) {
          const r = f.slice(k * N, k * N + N);
          for (let i = 0; i < N; i++) f[k * N + i] = Math.max(r[i], (r[(i + 1) % N] + r[(i + N - 1) % N]) / 2);
        }
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    for (let k = 0; k <= M; k++) {
      const o = id(i, k),
        p = ring[i],
        x = out[k * N + i] + (heels ? 0.03 * (k / M) * (1 + Math.sin(t * 7)) : 0);
      P[o] = p.x + Math.sin(t) * x;
      P[o + 1] = p.y + up[k * N + i];
      P[o + 2] = p.z + Math.cos(t) * x;
    }
  }
  const apart = (a: number, b: number) => Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]);
  O.set(P);
  const link = (a: number, b: number, l: number, only = false) => {
    links.push(a, b);
    rest.push(l);
    slack.push(only);
  };
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2,
      long = cut[i];
    for (let k = 0; k <= M; k++) {
      const round = heels ? apart(id(i, k), id(i + 1, k)) * (1.04 + 0.14 * (k / M)) : ((0.17 + (k / M) * 0.46) * 2 * Math.PI) / N;
      /* 4 m of hem */ if (k) link(id(i, k), id(i + 1, k), round);
      if (k < M) {
        link(id(i, k), id(i, k + 1), long / M);
        const d = Math.hypot(long / M, round);
        link(id(i, k), id(i + 1, k + 1), d * 1.12, true);
        link(id(i + 1, k), id(i, k + 1), d * 1.12, true);
      }
      if (k < M - 1) link(id(i, k), id(i, k + 2), (-1.6 * long) / M); /* does not fold flat */
    }
  }
  const ab = new THREE.Vector3(),
    q = new THREE.Vector3(),
    c = new THREE.Vector3();
  const touch = () => {
    for (let o = N * 3; o < n * 3; o += 3) {
      q.fromArray(P, o);
      let on = false;
      for (const { a, b, r } of limbs) {
        ab.subVectors(b, a);
        const u = Math.min(1, Math.max(0, c.subVectors(q, a).dot(ab) / (ab.lengthSq() || 1)));
        c.copy(a).addScaledVector(ab, u);
        const d = q.distanceTo(c);
        if (d < r) {
          q.sub(c);
          if (q.y < 0) q.y *= 0.2;
          /* out at the top, not through the leg */ q.setLength(r).add(c);
          on = true;
        }
      }
      if (q.y < 0.012) {
        q.y = 0.012;
        on = true;
      }
      q.toArray(P, o);
      if (on) for (let a = 0; a < 3; a++) O[o + a] += (P[o + a] - O[o + a]) * 0.9; /* cloth on cloth hardly slides */
    }
  };
  for (let s = 0; s < STEPS; s++) {
    if (s % 2 === 0) yield;
    for (let o = N * 3; o < n * 3; o += 3) {
      for (let a = 0; a < 3; a++) {
        const v = (P[o + a] - O[o + a]) * 0.9;
        O[o + a] = P[o + a];
        P[o + a] += v;
      }
      P[o + 1] -= 0.0022;
    }
    for (let e = 0; e < 4; e++) {
      for (let m = 0; m < rest.length; m++) {
        const l = (s + e) % 2 ? rest.length - 1 - m : m,
          /* there and back, or the cloth creeps round her */ a = links[l * 2],
          b = links[l * 2 + 1],
          x = P[b] - P[a],
          y = P[b + 1] - P[a + 1],
          z = P[b + 2] - P[a + 2],
          d = Math.hypot(x, y, z) || 1e-6,
          r = Math.abs(rest[l]);
        if ((rest[l] < 0 && d > r) || (slack[l] && d < r)) continue;
        const wa = a < N * 3 ? 0 : 1,
          wb = b < N * 3 ? 0 : 1,
          f = (d - r) / d / (wa + wb || 1);
        P[a] += x * f * wa;
        P[a + 1] += y * f * wa;
        P[a + 2] += z * f * wa;
        P[b] -= x * f * wb;
        P[b + 1] -= y * f * wb;
        P[b + 2] -= z * f * wb;
      }
      touch();
    }
  }
  /* the last small crumples and the points of the hem are ironed out */
  for (let e = 0; e < 3; e++) {
    O.set(P);
    for (let k = e ? M : 1; k <= M; k++)
      for (let i = 0; i < N; i++) {
        const o = id(i, k),
          a = id(i - 1, k),
          b = id(i + 1, k),
          u = id(i, k - 1),
          d = k < M ? id(i, k + 1) : -1;
        for (let x = 0; x < 3; x++) P[o + x] = O[o + x] * 0.5 + (d < 0 ? (O[a + x] + O[b + x]) * 0.25 : (O[a + x] + O[b + x] + O[u + x] + O[d + x]) * 0.125);
      }
    touch();
  }
  /* one thread more than N, so that the picture and the print close at the back */
  const pos: number[] = [],
    uv: number[] = [],
    bd: number[] = [],
    I: number[] = [],
    W = N + 1,
    half = N / 2;
  const round = heels ? 2 : 1; /* how often the print goes round */
  for (let k = 0; k <= M; k++)
    for (let j = 0; j <= N; j++) {
      const i = (j + half) % N,
        o = id(i, k),
        t = ((j - half) / N) * Math.PI * 2,
        s = k / M;
      pos.push(P[o], P[o + 1], P[o + 2]);
      const w = Math.abs((((((t / 1.8 + (heels ? 0.5 : 1)) / 2) % 1) + 1) % 1) - 0.5) * 2;
      uv.push(0.39 + 0.22 * w, 0.79 + 0.16 * s);
      bd.push(
        Math.sin(t * round) * 0.19,
        WAIST - s * (heels ? 0.98 : 0.74),
        Math.cos(t * round) * 0.19,
        -0.3,
      ); /* cloth, but not of the skirt that the shader lays on the ground */
    }
  for (let k = 0; k < M; k++)
    for (let j = 0; j < N; j++) {
      const a = k * W + j,
        b = a + 1,
        d = a + W,
        e = d + 1;
      I.push(a, d, b, b, d, e);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aBd', new THREE.Float32BufferAttribute(bd, 4));
  g.setIndex(I);
  g.computeVertexNormals();
  const nn = g.attributes.normal;
  for (let k = 0; k <= M; k++) {
    q.fromBufferAttribute(nn, k * W)
      .add(c.fromBufferAttribute(nn, k * W + N))
      .normalize();
    nn.setXYZ(k * W, q.x, q.y, q.z);
    nn.setXYZ(k * W + N, q.x, q.y, q.z);
  }
  return g;
}
/** The cloth as a part of the body: the same fields in each point, so that the graphics chip draws both by one recipe, and hung on the hip bone `j`. `back`: from the pose to the rest of that bone. */
export function worn(c: THREE.BufferGeometry, body: THREE.BufferGeometry['attributes'], j: number, back: THREE.Matrix4): THREE.BufferGeometry {
  c.applyMatrix4(back);
  const g = new THREE.BufferGeometry(),
    n = c.attributes.position.count;
  const sets = new Map<THREE.InterleavedBuffer, THREE.InterleavedBuffer>(),
    make = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => {
      const T = a.array.constructor as Float32ArrayConstructor;
      if (!(a instanceof THREE.InterleavedBufferAttribute)) return new THREE.BufferAttribute(new T(n * a.itemSize), a.itemSize, a.normalized);
      let d = sets.get(a.data);
      if (!d) sets.set(a.data, (d = new THREE.InterleavedBuffer(new T(n * a.data.stride), a.data.stride)));
      return new THREE.InterleavedBufferAttribute(d, a.itemSize, a.offset, a.normalized);
    };
  for (const [k, a] of Object.entries(body)) {
    const A = make(a as THREE.BufferAttribute),
      f = c.attributes[k];
    for (let i = 0; i < n; i++) {
      if (k === 'skinIndex') A.setX(i, j);
      else if (k === 'skinWeight') A.setX(i, 1);
      else if (f) for (let q = 0; q < a.itemSize; q++) A.setComponent(i, q, f.getComponent(i, q));
    }
    g.setAttribute(k, A);
  }
  g.setIndex(c.index);
  return g;
}
/** The waist, read from a body that already sits: `at(i)` gives point i in the pose. */
export function waist(bd: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, at: (i: number, out: THREE.Vector3) => void): THREE.Vector3[] {
  const pts: [number, THREE.Vector3][] = [];
  for (let i = 0; i < bd.count; i++)
    if (bd.getW(i) < 0.5 && Math.abs(bd.getY(i) - WAIST) < 0.05 && Math.abs(bd.getX(i)) < 0.24) {
      const v = new THREE.Vector3();
      at(i, v);
      pts.push([Math.atan2(bd.getX(i), bd.getZ(i)), v]);
    }
  const mid = pts.reduce((s, p) => s.add(p[1]), new THREE.Vector3()).divideScalar(pts.length || 1);
  return Array.from({ length: N }, (_, i) => {
    const t = (i / N) * Math.PI * 2,
      s = new THREE.Vector3();
    let w = 0;
    for (const [a, v] of pts) {
      const d = Math.atan2(Math.sin(a - t), Math.cos(a - t)),
        k = Math.exp(-d * d * 14);
      s.addScaledVector(v, k);
      w += k;
    }
    return s.divideScalar(w || 1).lerp(mid, 0.06);
  });
}
const bare = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
/** The same body without its skirt and what is hidden under the cloth. */
export function unskirted(g: THREE.BufferGeometry, top = WAIST - 0.04): THREE.BufferGeometry {
  let r = bare.get(g);
  if (r) return r;
  const bd = g.attributes.aBd,
    x = g.index!,
    K: number[] = [],
    low = (i: number) => {
      const w = bd.getW(i),
        y = bd.getY(i);
      return w < 0.5 ? y < top && Math.abs(bd.getX(i)) < (y < 0.7 ? 9 : 0.36) : w > 2.5 && w < 3.5; /* trousers too: wide ones came out at the sides */
    };
  for (let i = 0; i < x.count; i += 3) {
    const a = x.getX(i),
      b = x.getX(i + 1),
      c = x.getX(i + 2);
    if (!(low(a) && low(b) && low(c))) K.push(a, b, c);
  }
  r = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) r.setAttribute(k, a);
  r.setIndex(new THREE.BufferAttribute(bd.count > 65535 ? new Uint32Array(K) : new Uint16Array(K), 1));
  bare.set(g, r);
  return r;
}
