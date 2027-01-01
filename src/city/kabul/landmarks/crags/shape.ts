/** The two crags as one skin of broken rock that runs up each step, over its ledge and on, and a top that goes back into the hill. Pure: runs in the worker. */
import { Mesh, type Built, type Lod, type V } from '../../../brick/mesh';
import { boulder } from '../hissar/shape';
import { base, CRAGS, MID, reach, world, type Crag } from './plan';
export { MID };
export const BLOCKS = CRAGS.map((c) => c.id);
const hash = (a: number, b: number, n: number) => {
    let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(n, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  },
  ease = (t: number) => {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  },
  mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** How far the block at (x, y) stands out, metres: each block is flat and tilts a little, `soft` is how wide its edges are. */
function block(x: number, y: number, w: number, h: number, n: number, soft: number) {
  const u = x / w + y * 0.11,
    v = y / h - x * 0.09,
    i = Math.floor(u),
    j = Math.floor(v);
  let all = 0,
    o = 0;
  for (let a = i - 1; a <= i + 1; a++)
    for (let b = j - 1; b <= j + 1; b++) {
      const p = a + 0.1 + 0.8 * hash(a, b, n),
        q = b + 0.1 + 0.8 * hash(a, b, n + 1),
        k = Math.exp(-((p - u) ** 2 + (q - v) ** 2) / soft),
        r = hash(a, b, n + 2);
      all += k;
      o += k * (r - 0.5 + (((r * 7.3) % 1) - 0.5) * 0.9 * (u - p) + (((r * 13.7) % 1) - 0.5) * 0.9 * (v - q));
    }
  return o / all;
}
const rough = (c: Crag, s: number, y: number) =>
    1.15 * block(s, y, 6.5, 9, c.seed + 4, 0.06) + 0.95 * block(s, y, 2.1, 3.2, c.seed, 0.022) + 0.5 * block(s, y, 0.75, 1.2, c.seed + 9, 0.03),
  /* soft humps on ledges and top */ hump = (x: number, z: number) => 0.07 * Math.sin(x * 1.3 + z * 0.8) + 0.05 * Math.sin(z * 1.9 - x * 0.6),
  /* its shoulders are lower than the middle, and broken */ sink = (c: Crag, s: number) => {
    const a = Math.abs(s) - c.half + 1;
    return a < 0 ? 0 : 5 * ease(a / 13) + 1.3 * ease(a / 4) * block(s, 3, 3.4, 9, c.seed + 20, 0.02);
  };
/** So many metres of slope go under the foot, for the ground falls away to the sides. */
const DEEP = 5;
/** A cut through the rock at s, from below the foot to the top: depth into the hill and height over the foot, and where it is ground to stand on. */
function cut(c: Crag, s: number, step: number) {
  const out: { d: number; y: number; flat: boolean }[] = [],
    x = s,
    wide = ease((x - c.from + 5) / 5) * (1 - ease((x - c.to) / 2.6)),
    flue = c.flues.filter((f) => Math.abs(s - f.x) < f.w);
  let d = 0,
    y = -DEEP;
  c.steps.forEach((q, k) => {
    const y0 = y,
      top = k === c.steps.length - 1 ? q.top - sink(c, s) : q.top + 0.35 * Math.sin(s * 0.31 + k * 2 + c.seed),
      d0 = d,
      /* as many in every cut */ n = Math.ceil((q.top + (k ? -c.steps[k - 1].top : DEEP)) / step),
      low = k ? y0 : 0;
    for (let i = 0; i <= n; i++) {
      const t = y0 + ((top - y0) * i) / n,
        up = Math.max(0, (t - low) / (top - low)),
        chimney = flue.some((f) => t > f.y0 - 0.1 && t < f.y1 + 0.3);
      out.push({ d: chimney ? d0 + q.lean * up + 1 : d0 + q.lean * up - rough(c, s, t) * (chimney ? 0 : 1), y: t, flat: false });
    }
    d = d0 + q.lean;
    y = top;
    if (k === c.steps.length - 1) return;
    const w = q.ledge * wide + 0.12,
      m = Math.max(2, Math.ceil(q.ledge / step)),
      a = out[out.length - 1].d,
      b = d + w - rough(c, s, y + 0.05 * w);
    for (let i = 1; i < m; i++) out.push({ d: mix(a, Math.max(a + 0.05, b), i / m), y: y + (0.05 * w * i) / m + hump(s, i) * wide * 0.6, flat: w > 0.5 });
    d += w;
    y += 0.05 * w;
  });
  return out;
}
/** Height of the flat top, over the foot. */
const crown = (c: Crag, x: number, z: number) => c.steps[c.steps.length - 1].top + 0.035 * Math.min(12, -z) + 1.6 * hump(x * 0.7, z * 0.7) + 0.5 * block(x, z, 2.6, 2.2, c.seed + 30, 0.05);
export function build(b: string, lod: Lod): Built {
  const m = new Mesh(lod, MID),
    c = CRAGS.find((q) => q.id === b)!,
    step = [0.27, 0.45, 0.5, 1.5][lod],
    S = reach(c),
    n = Math.ceil((2 * S) / step),
    col = Array.from({ length: n + 1 }, (_, i) => -S + (2 * S * i) / n);
  /* a chimney has straight sides in every level that is near */
  if (lod < 3)
    for (const f of c.flues) {
      for (let i = col.length - 1; i >= 0; i--) if (Math.abs(Math.abs(col[i] - f.x) - f.w) < 0.08) col.splice(i, 1);
      for (const k of [-1, 1]) col.push(f.x + k * (f.w - 0.015), f.x + k * (f.w + 0.015));
    }
  col.sort((p, q) => p - q);
  m.seed = c.seed * 11;
  const place = (s: number, d: number, y: number): V => {
      const [x, z, nx, nz] = base(c, s),
        q = world(c, x - nx * d, z - nz * d);
      return [q[0], c.foot + y, q[1]];
    },
    /* corners a little off the grid, so that no straight lines show; the sides of a chimney stay where they are */ near = (s: number) => c.flues.some((f) => Math.abs(s - f.x) < f.w + step),
    rows = col.map((s, i) =>
      cut(c, s, step).map((q, j) => {
        const e = near(s) || !i || i === n ? 0 : (hash(i, j, c.seed) - 0.5) * 0.55 * step;
        return { ...q, s: s + e, d: q.d + (q.flat || !e ? 0 : rough(c, s, q.y) - rough(c, s + e, q.y)) };
      }),
    ),
    face = (q: [V, V, V, V], uv: number[], flat: boolean, ao: number) => m.quad(q, uv, flat ? 'earth' : 'crag', ao);
  for (let i = 0; i + 1 < col.length; i++) {
    const [a, e] = [rows[i], rows[i + 1]];
    for (let j = 0; j + 1 < a.length; j++) {
      const q: [V, V, V, V] = [place(a[j].s, a[j].d, a[j].y), place(e[j].s, e[j].d, e[j].y), place(e[j + 1].s, e[j + 1].d, e[j + 1].y), place(a[j + 1].s, a[j + 1].d, a[j + 1].y)],
        deep = Math.max(a[j].d, e[j].d) - Math.min(rows[Math.max(0, i - 2)][j].d, rows[Math.min(col.length - 1, i + 3)][j].d);
      face(q, [col[i], a[j].y + a[j].d, col[i + 1], e[j].y + e[j].d, col[i + 1], e[j + 1].y + e[j + 1].d, col[i], a[j + 1].y + a[j + 1].d], a[j].flat && a[j + 1].flat, 1 - 0.55 * ease((deep - 0.1) / 0.9));
    }
    /* from the last edge inwards */
    const last = [a[a.length - 1], e[e.length - 1]],
      k = Math.ceil((c.round - last[0].d) / (step * 1.6));
    for (let j = 0; j < k; j++) {
      const at = (w: number, t: number): V => {
          const d = mix(last[w].d, c.round, t / k),
            at = last[w].s,
            [x, z, nx, nz] = base(c, at),
            y = mix(last[w].y, crown(c, x - nx * d, z - nz * d), ease((t / k) * 1.6));
          return place(at, d, y);
        },
        q: [V, V, V, V] = [at(0, j), at(1, j), at(1, j + 1), at(0, j + 1)];
      face(q, q.flatMap((v) => [v[0], v[2]]), j > 0, 1);
    }
  }
  /* the middle of the top */
  const g = step * 1.6,
    nx = Math.ceil((2 * c.half) / g),
    nz = Math.ceil(c.side / g),
    top = (i: number, j: number): V => {
      const x = -c.half + (2 * c.half * i) / nx,
        z = -c.round - (c.side * j) / nz,
        q = world(c, x, z);
      return [q[0], c.foot + crown(c, x, z), q[1]];
    };
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const q: [V, V, V, V] = [top(i, j), top(i + 1, j), top(i + 1, j + 1), top(i, j + 1)];
      face(q, q.flatMap((v) => [v[0], v[2]]), true, 1);
    }
  /* what has come down lies at its foot */
  if (lod < 3)
    for (let i = 0; i < 46; i++) {
      const s = (hash(i, 1, c.seed) - 0.5) * 2 * (c.half + 9),
        [x, z, a, b] = base(c, s),
        e = 0.9 + 5 * hash(i, 2, c.seed) ** 1.6;
      if (lod > 1 && i % 2) continue;
      const q = world(c, x + a * e, z + b * e);
      boulder(m, q[0], q[1], c.foot - 0.8 * e - Math.max(0, -z) * -0.78, 0.25 + 0.75 * hash(i, 3, c.seed) ** 2, i + c.seed * 50);
    }
  return m.data();
}
