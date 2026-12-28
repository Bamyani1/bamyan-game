/** x, z, radius, stall it belongs to (0: none; GOODS and more: a shop), first float and how many, for each piece. v: nine floats for each triangle. */
export interface Faces {
  at: number[];
  v: Float32Array;
  /** solid things on roofs, the corners of each: these carry him, and stop everybody */ hulls?: number[][];
  /** what he can stand on: benches, tables, goods */ tops?: Faces;
  /** boxes that are drawn with another height, see town/crest.ts */ crests?: number[][];
}
/** One message out of the pieces: the stall of each, and nine floats for each of its triangles. */
export function listed(l: [no: number, v: number[]][]): Faces {
  const at: number[] = [],
    v = new Float32Array(l.reduce((s, [, w]) => s + w.length, 0));
  let n = 0;
  for (const [no, w] of l) {
    let a = 1e9,
      b = -1e9,
      c = 1e9,
      s = -1e9;
    for (let i = 0; i < w.length; i += 3) {
      a = Math.min(a, w[i]);
      b = Math.max(b, w[i]);
      c = Math.min(c, w[i + 2]);
      s = Math.max(s, w[i + 2]);
    }
    at.push((a + b) / 2, (c + s) / 2, Math.hypot(b - a, s - c) / 2, no, n, w.length);
    v.set(w, n);
    n += w.length;
  }
  return { at, v };
}
