/** Cuts the index list of a big mesh into parts by place, so that only the parts in view are drawn (see view.ts). No three.js here: the town worker uses it too. */
export interface Parts {
  start: Uint32Array;
  count: Uint32Array;
  /** lowest and highest corner, six numbers for each part */ box: Float32Array;
  /** key of the part, as given to divide() */ key: Uint16Array;
  /** which stretch of `ends` it belongs to */ group: Uint8Array;
  /** Far houses (fold): where in a part the walls of each eighth of the compass end, then its flat roofs, then all else. WAYS numbers a part, counted in indices from its start. */ turn?: Uint32Array;
}
/** walls by the eighth of the compass they look to, flat roofs, the rest */ export const WAYS = 10;
/** Which of the WAYS a triangle belongs to. A wall stands upright; a roof that is not flat can be seen from below, so it goes with the rest. */
export function wayOf(p: ArrayLike<number>, a: number, b: number, c: number) {
  const ux = p[b * 3] - p[a * 3],
    uy = p[b * 3 + 1] - p[a * 3 + 1],
    uz = p[b * 3 + 2] - p[a * 3 + 2],
    vx = p[c * 3] - p[a * 3],
    vy = p[c * 3 + 1] - p[a * 3 + 1],
    vz = p[c * 3 + 2] - p[a * 3 + 2],
    x = uy * vz - uz * vy,
    y = uz * vx - ux * vz,
    z = ux * vy - uy * vx,
    l = Math.hypot(x, y, z);
  if (!(l > 0)) return WAYS - 1;
  if (y > 0.999 * l) return 8;
  if (Math.abs(y) > 0.05 * l) return WAYS - 1;
  return Math.floor(((Math.atan2(z, x) + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI / 4)) % 8;
}
/** Parts divided with key = cell * 16 + wayOf: those of one cell become one part again, which knows where each way ends. Its key stays cell * 16. */
export function fold(q: Parts): Parts {
  const S: number[] = [],
    C: number[] = [],
    K: number[] = [],
    G: number[] = [],
    B: number[] = [],
    T: number[] = [];
  for (let i = 0; i < q.start.length; i++) {
    const cell = q.key[i] >> 4,
      way = q.key[i] & 15;
    let n = S.length - 1;
    if (n < 0 || K[n] !== cell << 4 || G[n] !== q.group[i] || S[n] + C[n] !== q.start[i]) {
      n = S.length;
      S.push(q.start[i]);
      C.push(0);
      K.push(cell << 4);
      G.push(q.group[i]);
      B.push(1e9, 1e9, 1e9, -1e9, -1e9, -1e9);
      for (let w = 0; w < WAYS; w++) T.push(0);
    }
    C[n] += q.count[i];
    for (let w = way; w < WAYS; w++) T[n * WAYS + w] = C[n];
    for (let d = 0; d < 3; d++) {
      B[n * 6 + d] = Math.min(B[n * 6 + d], q.box[i * 6 + d]);
      B[n * 6 + 3 + d] = Math.max(B[n * 6 + 3 + d], q.box[i * 6 + 3 + d]);
    }
  }
  return { start: Uint32Array.from(S), count: Uint32Array.from(C), box: Float32Array.from(B), key: Uint16Array.from(K), group: Uint8Array.from(G), turn: Uint32Array.from(T) };
}
/** key: one number below `keys` for each triangle. Triangles only move inside their stretch (ends: index counts), and those with the same key keep their order.
 *  to: where each triangle went. Every part has an even number of triangles (an empty one is added): the graphics driver copies a list that starts at an odd one. */
export function divide(p: ArrayLike<number>, ix: ArrayLike<number>, ends: number[], key: Uint16Array, keys: number) {
  const n = key.length,
    to = new Uint32Array(n),
    size = new Uint32Array(keys),
    at = new Uint32Array(keys),
    S: number[] = [],
    C: number[] = [],
    K: number[] = [],
    G: number[] = [],
    B: number[] = [],
    done: number[] = [];
  let a = 0,
    o = 0;
  ends.forEach((e, g) => {
    const b = e / 3;
    size.fill(0);
    for (let t = a; t < b; t++) size[key[t]]++;
    for (let k = 0; k < keys; k++) {
      if (!size[k]) continue;
      const c = size[k] + (size[k] & 1);
      at[k] = o;
      S.push(o * 3);
      C.push(c * 3);
      K.push(k);
      G.push(g);
      B.push(1e9, 1e9, 1e9, -1e9, -1e9, -1e9);
      o += c;
    }
    for (let t = a; t < b; t++) to[t] = at[key[t]]++;
    done.push(o * 3);
    a = b;
  });
  const i = new Uint32Array(o * 3),
    part = new Uint32Array(o);
  S.forEach((s, q) => part.fill(q, s / 3, (s + C[q]) / 3));
  for (let t = 0; t < n; t++) {
    const w = to[t] * 3,
      q = part[to[t]] * 6;
    for (let k = 0; k < 3; k++) {
      const v = ix[t * 3 + k];
      i[w + k] = v;
      for (let d = 0; d < 3; d++) {
        const c = p[v * 3 + d];
        if (c < B[q + d]) B[q + d] = c;
        if (c > B[q + 3 + d]) B[q + 3 + d] = c;
      }
    }
  }
  const parts: Parts = {
    start: Uint32Array.from(S),
    count: Uint32Array.from(C),
    box: Float32Array.from(B),
    key: Uint16Array.from(K),
    group: Uint8Array.from(G),
  };
  return { i, ends: done, to, parts };
}
