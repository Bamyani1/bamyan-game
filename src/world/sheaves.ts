/** Where the wheat harvest stands: sheaves in rows over the cut fields, and here and there a big straw stack. One rule for the town and, in the worker, for every tile of the valleys. */
export const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export interface CutFields {
  /** samples along one side, 2 m each */ n: number;
  /** first sample */ x0: number;
  z0: number;
  /** was the wheat of this sample cut? */ cut(o: number): boolean;
  /** direction of its rows, 0 to 255 */ dir(o: number): number;
  /** the same for a place */ cutAt(x: number, z: number): boolean;
  /** metres to the edge of the field */ edge(x: number, z: number): number;
  height(x: number, z: number): number;
  /** may something stand here (roads, water, bridges, story places)? */ free(x: number, z: number, side: number): boolean;
}
/** Both lists: x, y, z, size, rotation of each. */
export interface Harvest {
  spots: number[];
  stacks: number[];
}
export function sheaves(f: CutFields): Harvest {
  const { n, x0, z0 } = f,
    spots: number[] = [],
    stacks: number[] = [],
    seen = new Set<string>(),
    farms = new Set<number>();
  for (let o = 0; o < n * n; o++) {
    if (!f.cut(o)) continue;
    const D = f.dir(o),
      x = (o % n) * 2 + x0,
      z = ((o / n) | 0) * 2 + z0,
      a = (D / 255) * Math.PI,
      c = Math.cos(a),
      s = Math.sin(a),
      u = (z * c - x * s) / 9.2,
      v = (x * c + z * s) / 7,
      U = Math.round(u),
      V = Math.round(v);
    if (Math.abs(u - U) * 9.2 > 1.45 || Math.abs(v - V) * 7 > 1.45) continue;
    const key = `${U},${V},${D}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const q = hash(U, V),
      across = U * 9.2 + (q - 0.5) * 1.2,
      along = V * 7 + (hash(V, U) - 0.5) * 2.6,
      X = along * c - across * s,
      Z = along * s + across * c;
    if (q < 0.12 || !f.cutAt(X, Z) || f.edge(X, Z) < 2.5) continue;
    const k = Math.floor(X / 90 + 64) * 128 + Math.floor(Z / 90 + 64);
    if (!farms.has(k) && f.edge(X, Z) > 3.6 && f.free(X, Z, 5)) {
      farms.add(k);
      if (hash(k, 5) < 0.6) {
        stacks.push(
          X,
          Math.min(...[0, 1, 2, 3, 4, 5].map((i) => f.height(X + Math.cos(i * 1.047) * 1.6, Z + Math.sin(i * 1.047) * 1.6))) - 0.06,
          Z,
          0.8 + hash(k, 6) * 0.45,
          q * 6.28,
        );
        continue;
      }
    }
    if (f.free(X, Z, 1.5)) spots.push(X, f.height(X, Z) - 0.03, Z, 0.85 + hash(U + 7, V) * 0.35, q * 6.28);
  }
  return { spots, stacks };
}
