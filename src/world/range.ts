/** The mountains around the valley, made a little taller than they are. The measured heights stay in far_height.bin; near the tiles and the town nothing changes, because roads, houses and the edges of the tiles lie on that ground. */
import { TILE } from './valley/format';
import type { Steps } from '../core/steps';
/** RISE: share added to all that stands higher than FOOT metres. It begins FROM metres outside the tiles and is full at FULL. tools/geo/far_marks.py has the same numbers. */
const RISE = 0.32,
  FOOT = 200,
  FROM = 400,
  FULL = 4200;
/** Where one looks from, how many ways round, and how long a hidden stretch must be to count, in metres. */
const EYES = [
    [0, 0],
    [-1600, -1200],
    [1600, -1200],
    [-450, 900],
    [1500, 1500],
    [-1600, 1500],
  ],
  RAYS = 3000,
  HIDDEN = 600;
/** One knot of the slow field "how far from the tiles" for so many samples. */
const STEP = 8;
export function raise(far: Float32Array, res: number, half: number, tiles: readonly (readonly number[])[]) {
  const cell = (2 * half) / (res - 1),
    N = (res - 1) / STEP + 1,
    share = new Float32Array(N * N),
    boxes = [[-2 * TILE, -2 * TILE, 2 * TILE, 2 * TILE], ...tiles.map(([i, k]) => [(i - 2) * TILE, (k - 2) * TILE, (i - 1) * TILE, (k - 1) * TILE])];
  for (let b = 0; b < N; b++)
    for (let a = 0; a < N; a++) {
      const x = a * STEP * cell - half,
        z = b * STEP * cell - half;
      let d = Infinity;
      for (const q of boxes) {
        const dx = Math.max(q[0] - x, x - q[2], 0),
          dz = Math.max(q[1] - z, z - q[3], 0);
        d = Math.min(d, dx * dx + dz * dz);
      }
      const t = Math.min(1, Math.max(0, (Math.sqrt(d) - FROM) / (FULL - FROM)));
      share[b * N + a] = RISE * t * t * (3 - 2 * t);
    }
  for (let k = 0; k < res; k++) {
    const b = Math.min(N - 2, (k / STEP) | 0),
      v = k / STEP - b;
    for (let i = 0; i < res; i++) {
      const o = k * res + i,
        up = far[o] - FOOT;
      if (up <= 0) continue;
      const a = Math.min(N - 2, (i / STEP) | 0),
        u = i / STEP - a,
        s = b * N + a;
      far[o] += up * ((share[s] * (1 - u) + share[s + 1] * u) * (1 - v) + (share[s + N] * (1 - u) + share[s + N + 1] * u) * v);
    }
  }
}
/** Marks the samples of the far ground that make a line against the sky or against mountains behind them, seen from the town: only there does a fine shape show, everywhere else the picture of the slopes gives it. */
export function* crests(far: Float32Array, res: number, half: number): Steps<Uint8Array> {
  const cell = (2 * half) / (res - 1),
    mark = new Uint8Array(res * res),
    at = (x: number, z: number) => Math.round((z + half) / cell) * res + Math.round((x + half) / cell);
  for (const [x, z] of EYES) {
    const y = far[at(x, z)] + 12;
    for (let a = 0; a < RAYS; a++) {
      if (!(a & 63)) yield;
      const sx = Math.sin((a / RAYS) * 2 * Math.PI),
        sz = Math.cos((a / RAYS) * 2 * Math.PI);
      let best = -9,
        top = 0,
        from = 0;
      for (let d = 400; d < 31000; d += Math.max(36, d * 0.004)) {
        const o = at(x + sx * d, z + sz * d),
          g = (far[o] - y) / d;
        if (g <= best) continue;
        /* ground that was hidden comes out again behind the last top */ if (d - from > HIDDEN) mark[top] = 1;
        best = g;
        top = o;
        from = d;
      }
      mark[top] = 1;
    }
  }
  return mark;
}
