/** The points of a summer tree: places, texture places, triangles. fruit: low branches that do not reach up. */
export interface Tree {
  P: Float32Array;
  U: Float32Array;
  ix: Uint32Array;
  fruit: boolean;
}
export interface Twigs {
  pos: Float32Array;
  ax: Float32Array;
  sd: Float32Array;
  id: Float32Array;
  tri: Uint32Array;
  /** so many numbers of tri make the thinner tree */ thin: number;
}
/** The twigs of one tree. They are sorted by chance, so the first third of them is a thinner tree. */
export function growTwigs({ P, U, ix, fruit }: Tree): Twigs {
  const n = P.length / 3,
    up = new Int32Array(n).map((_, i) => i);
  const root = (i: number) => {
    while (up[i] !== i) i = up[i] = up[up[i]];
    return i;
  };
  let s = 7919;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const bark: number[] = [],
    sum = new Map<number, number[]>();
  for (let t = 0; t < ix.length; t += 3) {
    if (U[ix[t] * 2] < 0.25) continue;
    const a = root(ix[t]);
    up[root(ix[t + 1])] = a;
    up[root(ix[t + 2])] = a;
  }
  for (let i = 0; i < n; i++) {
    const x = P[i * 3],
      y = P[i * 3 + 1],
      z = P[i * 3 + 2];
    if (U[i * 2] < 0.25) {
      if (y > 0.6) bark.push(x, y, z);
      continue;
    }
    const r = root(i);
    let q = sum.get(r);
    if (!q) sum.set(r, (q = [0, 0, 0, 0]));
    q[0] += x;
    q[1] += y;
    q[2] += z;
    q[3]++;
  }
  const step = Math.max(1, Math.floor(bark.length / 3 / 1600)) * 3,
    rib: { p: number[]; w: number[]; q: number }[] = [];
  if (!bark.length) bark.push(0, 0.5, 0);
  const all = [...sum.values()],
    few = Math.max(1, Math.ceil(all.length / 800));
  for (let c = 0; c < all.length; c += few) {
    const q = all[c],
      C = [q[0] / q[3], q[1] / q[3], q[2] / q[3]];
    let best = 1e9,
      A = [0, 0, 0];
    for (let i = 0; i < bark.length; i += step) {
      const dx = C[0] - bark[i],
        dy = C[1] - bark[i + 1],
        dz = C[2] - bark[i + 2],
        d = Math.hypot(dx, dy, dz) + 2 * Math.max(0, 0.15 - dy);
      if (d < best) {
        best = d;
        A = [bark[i], bark[i + 1], bark[i + 2]];
      }
    }
    const D = [C[0] - A[0], C[1] - A[1], C[2] - A[2]],
      L = Math.hypot(...D) || 0.1,
      lift = fruit ? 0.12 : 0.3;
    const at = (t: number) => [A[0] + D[0] * (t + lift * t * (1 - t)), A[1] + D[1] * (t - lift * t * (1 - t)), A[2] + D[2] * (t + lift * t * (1 - t))];
    const w = 0.004 + 0.0045 * Math.min(1.5, L);
    rib.push({ p: [...at(0), ...at(0.35), ...at(0.7), ...at(1)], w: [w, w * 0.8, w * 0.6, w * 0.4], q: R() * 0.7 });
    for (let k = 0; k < 3; k++) {
      const o = at(0.45 + 0.5 * R()),
        a = R() * 6.283,
        l = 0.2 + 0.32 * R(),
        e = [o[0] + Math.cos(a) * l * 0.62 + (D[0] / L) * 0.12, o[1] + l * (fruit ? 0.35 : 0.8), o[2] + Math.sin(a) * l * 0.62 + (D[2] / L) * 0.12];
      rib.push({ p: [...o, ...e], w: [0.0042, 0.002], q: R() });
    }
  }
  rib.sort((a, b) => a.q - b.q);
  const V = rib.reduce((m, r) => m + r.w.length * 2, 0),
    pos = new Float32Array(V * 3),
    ax = new Float32Array(V * 4),
    sd = new Float32Array(V * 2),
    id = new Float32Array(V),
    tri: number[] = [];
  let v = 0;
  const cuts: number[] = [];
  rib.forEach((r) => {
    const m = r.w.length;
    for (let i = 0; i < m; i++) {
      const a = Math.max(0, i - 1) * 3,
        b = Math.min(m - 1, i + 1) * 3,
        d = [r.p[b] - r.p[a], r.p[b + 1] - r.p[a + 1], r.p[b + 2] - r.p[a + 2]],
        l = Math.hypot(...d) || 1;
      for (const e of [-1, 1]) {
        pos.set([r.p[i * 3], r.p[i * 3 + 1], r.p[i * 3 + 2]], v * 3);
        ax.set([d[0] / l, d[1] / l, d[2] / l, r.w[i]], v * 4);
        sd.set([e, r.w[0]], v * 2);
        id[v] = r.q;
        v++;
      }
      if (i) {
        const o = v - 4;
        tri.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
      }
    }
    if (r.q < 0.42) cuts[0] = tri.length;
  });
  return { pos, ax, sd, id, tri: new Uint32Array(tri), thin: cuts[0] ?? tri.length };
}
