/** What hides the hero from the camera without stopping anybody: roofs over the walk, parapets, balconies, and goods on shelves and hooks. */
import type { MB } from '../mb';
import type { Unit } from '../layout';
import { front, OUT } from './arches';
import { kindOf, roofline } from './awning';
type Y = (x: number, z: number) => number;
/** Adds a piece to the list: 0, 1 for goods, or 2 and up for goods that shop number `kind - 2` takes in for the night; then its eight corners in the world, x y z each. */
function put(out: number[], u: Unit, kind: number, x0: number, x1: number, z0: number, z1: number, low: Y, high: Y) {
  out.push(kind);
  for (const x of [x0, x1])
    for (const z of [z0, z1]) for (const y of [low(x, z), high(x, z)]) out.push(u.x + u.ax * x - u.az * z, u.fy + y, u.z + u.az * x + u.ax * z);
}
export function covers(out: number[], u: Unit) {
  const w = u.w,
    k = kindOf(u),
    top = u.top - u.fy;
  if (k !== 5) {
    const R = roofline(u, Math.min(2.55, u.h1 - 0.7)),
      sag = k === 4 ? 0.2 : 0.08;
    put(
      out,
      u,
      0,
      0,
      w,
      0.03,
      R.d + 0.1,
      (x, z) => R.at(x, z) - sag,
      (x, z) => R.at(x, z) + 0.12,
    );
    if (k === 2 || k === 4)
      put(
        out,
        u,
        0,
        0,
        w,
        R.d - 0.06,
        R.d + 0.06,
        (x) => R.at(x, R.d) - 0.3,
        (x) => R.at(x, R.d),
      );
  }
  if (u.face === 2)
    put(
      out,
      u,
      0,
      0,
      w,
      0,
      OUT,
      () => u.h1 - 0.1,
      () => u.h1 + 0.15,
    );
  put(
    out,
    u,
    0,
    0,
    w,
    -u.d,
    front(u) + 0.05,
    () => top - 0.35,
    () => top + 0.1,
  );
  if (u.two && u.face !== 2 && u.accent > 0.55)
    put(
      out,
      u,
      0,
      0,
      w,
      0,
      1.05,
      () => u.h1 - 0.12,
      () => u.h1 + 1,
    );
}
/** Goods at the height of the eyes, taken from what was just drawn (`a`: m.here() before it): columns of 20 cm that are filled, joined to boxes. A single string or tin is left out. `to`: how far out on the walk; `shop`: its number if these goods go in for the night. */
export function goodsCover(m: MB, u: Unit, a: number[], to = 0.9, shop = -1) {
  const S = 0.2,
    Z = -u.d,
    nx = Math.ceil(u.w / S),
    nz = Math.ceil((to - Z) / S),
    lo = new Float32Array(nx * nz).fill(9),
    hi = new Float32Array(nx * nz),
    p = m.p,
    at = (v: number) => {
      const x = p[v * 3] - u.x,
        z = p[v * 3 + 2] - u.z;
      return [x * u.ax + z * u.az, p[v * 3 + 1] - u.fy, z * u.ax - x * u.az];
    };
  for (const [ix, from, end] of [
    [m.ix, a[1], m.tn],
    [m.ix1, a[2], m.tn1],
    [m.ix2, a[3], m.tn2],
  ] as [Uint32Array, number, number][])
    for (let t = from; t < end; t += 3) {
      const [A, B, C] = [at(ix[t]), at(ix[t + 1]), at(ix[t + 2])];
      if (Math.max(A[1], B[1], C[1]) < 1.2 || Math.min(A[1], B[1], C[1]) > 2.05) continue;
      const n = Math.min(
        40,
        Math.ceil(
          Math.max(
            Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]),
            Math.hypot(A[0] - C[0], A[1] - C[1], A[2] - C[2]),
            Math.hypot(B[0] - C[0], B[1] - C[1], B[2] - C[2]),
          ) / 0.12,
        ),
      );
      for (let i = 0; i <= n; i++)
        for (let j = 0; j <= n - i; j++) {
          const s = i / n,
            q = j / n,
            r = 1 - s - q,
            y = A[1] * r + B[1] * s + C[1] * q;
          if (y < 1.2) continue;
          const c = Math.floor((A[0] * r + B[0] * s + C[0] * q) / S),
            d = Math.floor((A[2] * r + B[2] * s + C[2] * q - Z) / S);
          if (c < 0 || c >= nx || d < 0 || d >= nz) continue;
          const o = d * nx + c;
          lo[o] = Math.min(lo[o], y);
          /* goods that hang from a rod higher up */ hi[o] = Math.max(hi[o], Math.min(y, 2.05));
        }
    }
  const full = (o: number) => hi[o] - lo[o] > 0.25;
  for (let d = 0; d < nz; d++)
    for (let c = 0; c < nx; c++) {
      if (!full(d * nx + c)) continue;
      let e = c + 1,
        f = d + 1;
      while (e < nx && full(d * nx + e)) e++;
      row: for (; f < nz; f++) for (let i = c; i < e; i++) if (!full(f * nx + i)) break row;
      let y0 = 9,
        y1 = 0;
      for (let k = d; k < f; k++)
        for (let i = c; i < e; i++) {
          const o = k * nx + i;
          y0 = Math.min(y0, lo[o]);
          y1 = Math.max(y1, hi[o]);
          lo[o] = 9;
          hi[o] = 0;
        }
      if (Math.max(e - c, f - d) > 2)
        put(
          m.covers,
          u,
          shop + 2,
          c * S,
          e * S,
          Z + d * S,
          Z + f * S,
          () => (y0 < 1.25 ? 0.6 : y0),
          () => (y1 > 2 ? 2.4 : y1),
        );
    }
}
