/** Cuts the index list of a big mesh into parts by place, so that only the parts in view are drawn (see view.ts). No three.js here: the town worker uses it too. */
export interface Parts {
  start: Uint32Array;
  count: Uint32Array;
  /** lowest and highest corner, six numbers for each part */ box: Float32Array;
  /** key of the part, as given to divide() */ key: Uint16Array;
  /** which stretch of `ends` it belongs to */ group: Uint8Array;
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
