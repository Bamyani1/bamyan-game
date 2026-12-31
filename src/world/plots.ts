import type { World } from './world';
/** What grows on one plot. The map gives 1 potato, 2 wheat, 3 clover, 4 ploughed, 5 orchard; the finer kinds are picked per plot. */
export const KIND = { potato: 1, wheat: 2, clover: 3, ploughed: 4, orchard: 5, alfalfa: 6, vegetables: 7, stubble: 8, sunflower: 9, beds: 10, lawn: 11 } as const;
/** rnd: a steady random number of the plot; wood: how thick the trees stand (both 0 to 255). */
export interface Plot {
  kind: number;
  dir: number;
  rnd: number;
  wood: number;
}
/** Fields cut into plots: kind, row direction (half circle in 255 steps) and a steady random number for each 2 m cell. */
export const plots = {
  n: 0,
  half: 0,
  kind: new Uint8Array(0),
  dir: new Uint8Array(0),
  rnd: new Uint8Array(0),
  /** how thick the trees stand, one byte for each 4 m */ trees: new Uint8Array(1024 * 1024),
  /** what lies outside the town, from the loaded valley tiles */ beyond: null as ((x: number, z: number, p: Plot) => boolean) | null,
  here: { kind: 0, dir: 0, rnd: 0, wood: 0 } as Plot,
  /** The plot at a spot. The answer is used again by the next call. */
  at(x: number, z: number) {
    const p = this.here,
      H = this.half;
    if (x > H || x < -H || z > H || z < -H) {
      if (!this.beyond?.(x, z, p)) p.kind = p.dir = p.rnd = p.wood = 0;
      return p;
    }
    const n = this.n,
      i = Math.min(n - 1, Math.max(0, Math.round((x + H) / 2))),
      k = Math.min(n - 1, Math.max(0, Math.round((z + H) / 2))),
      o = k * n + i;
    p.kind = this.kind[o];
    p.dir = this.dir[o];
    p.rnd = this.rnd[o];
    p.wood = this.trees[Math.min(1023, Math.floor((z + H) / 4)) * 1024 + Math.min(1023, Math.floor((x + H) / 4))];
    return p;
  },
};
/** Cuts the fields into plots. tx: the same for the shader of the ground. */
export function findPlots(w: World, channels: number[][]) {
  const n = w.splatA.width,
    A = w.splatA.data,
    B = w.splatB.data,
    N = n * n,
    id = new Uint16Array(N),
    q = new Int32Array(N);
  let ids = 0,
    tail = 0;
  const kind = [0],
    dir = [0],
    rnd = [0];
  const hash = (a: number) => {
    const s = Math.sin(a * 12.9898 + 4.1) * 43758.5453;
    return s - Math.floor(s);
  };
  for (let s = 0; s < N; s++) {
    if (id[s] || A[s * 4] < 90 || B[s * 4 + 1] < 45 || ids > 65000) continue;
    const c = B[s * 4],
      me = ++ids,
      from = tail;
    let head = tail;
    id[s] = me;
    q[tail++] = s;
    let X = 0,
      Z = 0,
      XX = 0,
      XZ = 0,
      ZZ = 0,
      town = 0;
    while (head < tail) {
      const o = q[head++],
        x = o % n,
        z = (o / n) | 0;
      X += x;
      Z += z;
      XX += x * x;
      XZ += x * z;
      ZZ += z * z;
      town += B[o * 4 + 2];
      if (x && x < n - 1 && z && z < n - 1)
        for (const d of [-1, 1, -n, n]) {
          const t = o + d;
          if (!id[t] && A[t * 4] >= 90 && B[t * 4 + 1] >= 45 && B[t * 4] === c) {
            id[t] = me;
            q[tail++] = t;
          }
        }
    }
    const m = tail - from,
      area = m * 4,
      a = XX / m - (X / m) ** 2,
      b = XZ / m - (X / m) * (Z / m),
      d = ZZ / m - (Z / m) ** 2;
    let th = 0.5 * Math.atan2(2 * b, a - d);
    if (th < 0) th += Math.PI;
    const r = hash(X / m + (Z / m) * 1.7),
      k0 = Math.round(c / 40),
      near = town / m > 60;
    let k = k0;
    if (k0 === 1) k = area < 1500 && (r < 0.16 || (near && r < 0.4)) ? KIND.vegetables : area < 900 && r > 0.97 ? KIND.sunflower : k0;
    else if (k0 === 2) k = r < 0.36 ? KIND.stubble : k0;
    else if (k0 === 3) k = r < 0.45 ? KIND.alfalfa : k0;
    else if (k0 === 4) k = r < 0.34 ? KIND.beds : k0;
    kind.push(k);
    dir.push(Math.round((th / Math.PI) * 255) % 255);
    rnd.push(Math.floor(hash(r * 91.7 + 3) * 255));
  }
  // Grow the plots over their banks, so every field cell knows its plot.
  for (let head = 0, end = tail; head < tail; head++) {
    if (head === end) end = tail;
    const o = q[head];
    const x = o % n,
      z = (o / n) | 0;
    if (!x || x === n - 1 || !z || z === n - 1) continue;
    for (const d of [-1, 1, -n, n]) {
      const t = o + d;
      if (!id[t] && A[t * 4] > 12) {
        id[t] = id[o];
        q[tail++] = t;
      }
    }
  }
  const P = { kind: new Uint8Array(N), dir: new Uint8Array(N), rnd: new Uint8Array(N) },
    tx = new Uint8Array(N * 4);
  for (let o = 0; o < N; o++) {
    const i = id[o],
      k = i ? kind[i] : Math.round(B[o * 4] / 40);
    P.kind[o] = k;
    P.dir[o] = dir[i];
    P.rnd[o] = rnd[i];
    tx[o * 4] = k * 16;
    tx[o * 4 + 1] = dir[i];
    tx[o * 4 + 2] = rnd[i];
    tx[o * 4 + 3] = 255;
  }
  // Which borders carry water: the fourth channel is the distance to the line of a channel, 255 from 6 m on. The shader lets the water end softly by it.
  const reach = 3;
  for (const p of channels)
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = (p[i] + w.half) / 2,
        az = (p[i + 1] + w.half) / 2,
        dx = (p[i + 2] + w.half) / 2 - ax,
        dz = (p[i + 3] + w.half) / 2 - az,
        L = dx * dx + dz * dz || 1;
      for (let z = Math.max(0, Math.floor(Math.min(az, az + dz) - reach)); z <= Math.min(n - 1, Math.max(az, az + dz) + reach); z++)
        for (let x = Math.max(0, Math.floor(Math.min(ax, ax + dx) - reach)); x <= Math.min(n - 1, Math.max(ax, ax + dx) + reach); x++) {
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)),
            o = (z * n + x) * 4 + 3;
          tx[o] = Math.min(tx[o], Math.round((Math.hypot(x - ax - dx * t, z - az - dz * t) / reach) * 255));
        }
    }
  const T = w.trees,
    W = new Uint8Array(1024 * 1024);
  for (let i = 0; i < T.length; i += 6) {
    const a = Math.floor((T[i] + w.half) / 4),
      b = Math.floor((T[i + 2] + w.half) / 4);
    for (let q = -1; q <= 1; q++)
      for (let r = -1; r <= 1; r++) {
        const x = a + q,
          z = b + r;
        if (x < 0 || z < 0 || x > 1023 || z > 1023) continue;
        const o = z * 1024 + x;
        W[o] = Math.min(255, W[o] + (q || r ? 38 : 95));
      }
  }
  return { ...P, trees: W, tx, water: waterLines(w, channels) };
}
/** Where the ground shader really paints the water of the small channels: x, z, x, z downstream, for the leaves that float there. The lines on the map run up to two metres beside it, so this looks for the middle of the bank with the sums of terrain.ts (jd). A line ends where a road, a house or bare ground covers the water. */
function waterLines(w: World, channels: number[][]) {
  const A = w.splatA.data,
    E = w.splatB.data,
    n = w.splatA.width,
    H = w.half,
    size = 2 * H,
    hs = (x: number, y: number) => {
      x *= 0.3183099;
      y *= 0.3678794;
      x -= Math.floor(x);
      y -= Math.floor(y);
      const d = x * (x + 45.32) + y * (y + 45.32);
      x += d;
      y += d;
      const q = x * y;
      return q - Math.floor(q);
    };
  const ns = (x: number, y: number) => {
    const i = Math.floor(x),
      k = Math.floor(y);
    let f = x - i,
      g = y - k;
    f *= f * (3 - 2 * f);
    g *= g * (3 - 2 * g);
    return (hs(i, k) * (1 - f) + hs(i + 1, k) * f) * (1 - g) + (hs(i, k + 1) * (1 - f) + hs(i + 1, k + 1) * f) * g;
  };
  const tex = (d: Uint8ClampedArray, c: number, x: number, z: number) => {
    const a = Math.max(0, Math.min(n - 1.001, ((x + H) / size) * (n - 1))),
      b = Math.max(0, Math.min(n - 1.001, ((z + H) / size) * (n - 1))),
      i = Math.floor(a),
      k = Math.floor(b),
      f = a - i,
      g = b - k,
      o = (k * n + i) * 4 + c;
    return ((d[o] * (1 - f) + d[o + 4] * f) * (1 - g) + (d[o + n * 4] * (1 - f) + d[o + n * 4 + 4] * f) * g) / 255;
  };
  /** 0 in the middle of the water, about 0.13 at its edge */ const off = (x: number, z: number) => {
    const X = x + (ns(x * 0.9, z * 0.9) - 0.5) * 0.5,
      Z = z + (ns(x * 0.9 + 40, z * 0.9 + 40) - 0.5) * 0.5,
      r = tex(E, 1, X + 1.5, Z),
      l = tex(E, 1, X - 1.5, Z),
      u = tex(E, 1, X, Z + 1.5),
      d = tex(E, 1, X, Z - 1.5),
      t = Math.max(0, Math.min(1, ((r + l + u + d) * 1.5 - 1.35) / 0.45));
    return Math.hypot(r - l, u - d) * 2.6 + t * t * (3 - 2 * t) * 3;
  };
  const out: number[][] = [];
  for (const p of channels) {
    let run: number[] = [],
      was = 0;
    const end = () => {
      if (run.length >= 24) out.push(run);
      run = [];
    };
    for (let i = 0; i + 3 < p.length; i += 2) {
      const dx = p[i + 2] - p[i],
        dz = p[i + 3] - p[i + 1],
        L = Math.hypot(dx, dz) || 1,
        m = Math.max(1, Math.round(L / 0.6 /* the water winds a little every metre */));
      for (let q = 0; q < m; q++) {
        const x = p[i] + (dx * q) / m,
          z = p[i + 1] + (dz * q) / m;
        let best = 9,
          at = 0;
        const look = (o: number) => {
          const e = off(x - (dz / L) * o, z + (dx / L) * o) + 0.03 * Math.abs(o - was);
          if (e < best) {
            best = e;
            at = o;
          }
        };
        const a = run.length ? Math.max(-2.6, was - 0.6) : -2.6,
          b = run.length ? Math.min(2.6, was + 0.6) : 2.6;
        for (let o = a; o <= b + 0.01; o += 0.2) look(o);
        const near = at;
        for (let o = -0.15; o <= 0.16; o += 0.05) look(near + o);
        const X = x - (dz / L) * at,
          Z = z + (dx / L) * at;
        if (off(X, Z) > 0.1 || tex(A, 0, X, Z) < 0.55 || tex(A, 1, X, Z) > 0.4 || tex(A, 2, X, Z) > 0.1) {
          end();
          was = 0;
          continue;
        }
        was = at;
        run.push(X, Z);
      }
    }
    end();
  }
  return out;
}
