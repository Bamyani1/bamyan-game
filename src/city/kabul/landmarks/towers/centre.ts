/** Three in the old centre: Kabul Tower of the ministry, Spinzar Hotel, and the fenced ground where Ariana Cinema stood. plan.ts says what is known. */
import { lathe, slab } from '../../../brick/bits';
import { mix, prism, type Hole, type Mesh, type P } from '../../../brick/mesh';
import { letters } from '../kit';
import { ARIANA, KT, SPIN } from './plan';
import { balcony, glazed, hut, span, tanks, wall, type Wall } from './parts';
const S = 'sand';
/** Concrete grid: piers, sills and bands of windows, four bays between solid corners. */
function grid(m: Mesh, F: Wall, y0: number, n: number, st: number, bays: number, loggia = 0) {
  m.seed += 17;
  const L = F.len,
    w = L / bays,
    holes: Hole[] = [];
  for (let k = 0; k < n; k++) for (let i = 0; i < bays; i++) holes.push({ ...span(i * w + 0.35, (i + 1) * w - 0.35, y0 + k * st + 1.25, st - 1.65), deep: 0.7, back: 'office', shade: 0.8 });
  m.sheet(F, 0, L, y0, y0 + n * st, { skin: S, foot: KT.G, holes: m.lod > 2 ? [] : holes });
  if (m.lod > 2) {
    for (let k = 0; k < n; k++) m.quad([F(0.3, y0 + k * st + 1.25, 0.05), F(L - 0.3, y0 + k * st + 1.25, 0.05), F(L - 0.3, y0 + (k + 1) * st - 0.4, 0.05), F(0.3, y0 + (k + 1) * st - 0.4, 0.05)], [k * 9 + 0.01, 0, k * 9 + bays * 2 - 0.01, 0, k * 9 + bays * 2 - 0.01, 1, k * 9 + 0.01, 1], 'office', 0.7);
    return;
  }
  for (let i = 0; i <= bays; i++) slab(m, F, Math.max(0, i * w - 0.22), Math.min(L, i * w + 0.22), y0, y0 + n * st + loggia, 0, 0.45, S);
  for (let k = 0; k < n; k++) slab(m, F, 0, L, y0 + k * st + 0.9, y0 + k * st + 1.22, 0, 0.35, S, false);
}
export function kabultower(m: Mesh) {
  const { G, p, st } = KT,
    top = G + 75,
    band = top - 5.6,
    log = band - st,
    rows = 14,
    y1 = log - rows * st,
    D = 2.6;
  p.forEach((a, i) => {
    const b = p[(i + 1) % 4],
      F = wall(a, b),
      L = F.len,
      at = (x: number, d: number): P => {
        const v = F(x, 0, d);
        return [v[0], v[2]];
      },
      I = wall(at(D, 0), at(L - D, 0));
    grid(m, I, y1, rows, st, 4, st);
    const e = m.lod > 2 ? 0 : 0.9;
    /* the corner: a solid pier in the notch between two fronts */
    for (const [A, B] of [[at(e, -e), at(D + 0.4, -e)], [at(L - D - 0.4, -e), at(L - e, -e)]]) {
      const K = wall(A, B);
      m.sheet(K, 0, K.len, G - 2, band, { skin: S, foot: G });
    }
    for (const x of [D, L - D]) slab(m, F, x - 0.25, x + 0.25, G - 2, band, -1, 0.45, S);
    /* open storey under the band; slabs on brackets round the corners */
    m.quad([I(-1, log, -2.4), I(I.len + 1, log, -2.4), I(I.len + 1, band, -2.4), I(-1, band, -2.4)], [0.01, 0, 11.99, 0, 11.99, 1, 0.01, 1], 'office', 0.45);
    for (const [x0, x1] of [[-0.6, D + 0.6], [L - D - 0.6, L + 0.6]]) slab(m, F, x0, x1, log - 0.1, log + 0.9, -2, 0.7, S);
    slab(m, I, 0, I.len, log - 0.1, log + 0.9, -2.4, 0.4, S, false);
    const T = wall(at(-0.9, 0.9), at(L + 0.9, 0.9));
    m.sheet(T, 0, T.len, band, top, { skin: S, foot: G });
    m.quad([T(0, band, -3.4), T(T.len, band, -3.4), T(T.len, band, 0), T(0, band, 0)], [0, 0, L, 0, L, 3, 0, 3], S, 0.5);
    /* open storey on columns, two floors and the entrance below */
    const low = G + 4 + 2 * st;
    m.quad([I(-1, low, -2), I(I.len + 1, low, -2), I(I.len + 1, y1, -2), I(-1, y1, -2)], [0.01, 0, 9.99, 0, 9.99, 1, 0.01, 1], 'office', 0.5);
    m.quad([I(-1, y1, -2.4), I(I.len + 1, y1, -2.4), I(I.len + 1, y1, 0), I(-1, y1, 0)], [0, 0, L, 0, L, 2, 0, 2], S, 0.5);
    for (let k = 0; k <= 4; k++) slab(m, I, (k * I.len) / 4 - 0.45, (k * I.len) / 4 + 0.45, low - 0.1, y1 + 0.1, -0.9, 0.3, S);
    grid(m, I, G + 4, 2, st, 4);
    slab(m, I, -0.5, I.len + 0.5, low - 0.4, low + 0.8, -0.5, 1.1, S);
    glazed(m, I, G - 2, G + 4, G, S, [0, 1, 2, 3].map((k) => span((k * I.len) / 4 + 0.6, ((k + 1) * I.len) / 4 - 0.6, G + 0.3, 3)), 'greenpane', 1.6, 1.5, 0.5);
    if (i === 3) {
      slab(m, I, I.len / 2 - 5, I.len / 2 + 5, G + 3.5, G + 4.1, 0, 4.2, S);
      for (const x of [-4.4, 4.4]) slab(m, I, I.len / 2 + x - 0.25, I.len / 2 + x + 0.25, G - 1, G + 3.5, 3.5, 4, S);
    }
  });
  prism(m, p, { y0: top - 1.3, roof: top - 1.2, skin: S, roofSkin: 'cement' });
  const R = wall(p[0], p[1]);
  for (const [a, d] of [[-0.9, 0.9]]) for (let i = 0; i < 4; i++) {
    const F = wall(p[i], p[(i + 1) % 4]);
    m.quad([F(F.len + 0.6, top - 1.3, d - 0.3), F(a + 0.3, top - 1.3, d - 0.3), F(a + 0.3, top, d - 0.3), F(F.len + 0.6, top, d - 0.3)], [0, 0, 9, 0, 9, 1, 0, 1], S, 0.8);
    slab(m, F, a, F.len + 0.9, top - 0.02, top, d - 0.3, d, S, false);
  }
  hut(m, R, 9, 19, -19, -10, top - 1.2, 4, S);
  for (const [a, d, h] of [[14, -14, 9], [3, -3, 4], [27, -4, 6], [26, -24, 5], [4, -24, 4]]) {
    const v = R(a, 0, d);
    if (m.lod < 3) lathe(m, [v[0], v[2]], top - 1.2, [[0.09, 0], [0.06, h * 0.6], [0.03, h], [0, h]], 'tin', 5);
  }
}
export function spinzar(m: Mesh) {
  const { G, p, n, st } = SPIN,
    g = 4.1,
    top = G + g + n * st;
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length],
      F = wall(a, b),
      L = F.len;
    m.seed += 19;
    /* the end towards the river: letters, a red strip with pairs of windows */
    const end = i === SPIN.end,
      red: [number, number] = [L * 0.5, L * 0.74],
      count = Math.max(0, Math.floor((L - 1) / 3.4)),
      holes: Hole[] = [];
    for (let k = 0; k < n; k++) {
      const y = G + g + k * st + 0.95;
      if (end) for (const s of [0.3, 0.7]) holes.push({ a: mix(red[0], red[1], s), y, w: 0.55, h: 1.75, deep: 0.15, back: 'home', shade: 1 });
      else for (let j = 0; j < count; j++) for (const s of [-0.62, 0.62]) holes.push({ a: ((j + 0.5) * L) / count + s, y: y + 0.1, w: 0.5, h: 1.45, deep: 0.15, back: 'home', shade: 1 });
    }
    if (end) {
      m.sheet(F, 0, red[0], G + g, top, { skin: 'teal', foot: G });
      m.sheet(F, red[0], red[1], G + g, top, { skin: 'red', foot: G, holes });
      m.sheet(F, red[1], L, G + g, top, { skin: 'teal', foot: G });
      [...'SPINZAR HOTEL'].forEach((c, k) => letters(m, F, c, L * 0.27, top - 1.9 - k * 1.2, 0.95, { d: 0.2, hue: 'white', stroke: 0.24 }));
    } else m.sheet(F, 0, L, G + g, top, { skin: 'teal', foot: G, holes: m.lod > 2 ? [] : holes });
    if (m.lod > 2 && !end) for (let k = 0; k < n; k++) m.quad([F(1, G + g + k * st + 1, 0.05), F(L - 1, G + g + k * st + 1, 0.05), F(L - 1, G + g + k * st + 2.4, 0.05), F(1, G + g + k * st + 2.4, 0.05)], [0.01, 0, count * 1.5, 0, count * 1.5, 1, 0.01, 1], 'home');
    /* columns with shops behind, the red edge of the roof */
    if (L < 5) m.sheet(F, 0, L, G - 2, G + g, { skin: 'render', foot: G });
    else glazed(m, F, G - 2, G + g, G, 'render', [span(0.6, L - 0.6, G + 0.1, 2.9)], 'greenpane', 1.8, 2.9, 0.1);
    slab(m, F, -0.2, L + 0.2, G + g - 0.5, G + g, 0, 1.1, 'teal');
    for (let a = 0.3; a < L && m.lod < 3; a += 3.6) slab(m, F, a, a + 0.45, G - 1, G + g - 0.5, 0.5, 0.95, 'render');
    slab(m, F, -0.9, L + 0.9, top, top + 0.9, -0.6, 0.9, 'red');
  });
  prism(m, p, { y0: top, roof: top + 0.4, skin: 'teal', roofSkin: 'cement' });
  const E = wall(p[SPIN.end], p[(SPIN.end + 1) % p.length]);
  /* flat roofs over balconies on the side towards the square */
  const Q = wall(p[(SPIN.end + 2) % p.length], p[(SPIN.end + 3) % p.length]);
  for (let k = 0; k < n; k += 1) if (Q.len > 4) balcony(m, Q, 0.3, Q.len - 0.3, G + g + k * st, 1.5, 'teal', null);
  hut(m, E, 2, 7, -12, -6, top + 0.4, 2.8, 'teal');
  tanks(m, top + 0.4, [E(9, 0, -5), E(9, 0, -7.4)].map((v) => [v[0], v[2]]));
}
/** Red sheets below, green net above, earth and the first columns behind. */
export function ariana(m: Mesh) {
  const { G, p, front, piles } = ARIANA;
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length],
      F = wall(a, b),
      L = F.len,
      net = front.includes(i),
      h = net ? 2.8 : 2.4;
    for (const s of [1, -1]) {
      const q = (x: number, y: number) => F(s > 0 ? x : L - x, y, 0.03 * s);
      m.quad([q(0, G - 0.6), q(L, G - 0.6), q(L, G + h), q(0, G + h)], [0, 0, L / 1.4, 0, L / 1.4, h, 0, h], net ? 'red' : 'sheet');
      if (net) m.quad([q(0, G + h), q(L, G + h), q(L, G + 6.6), q(0, G + 6.6)], [0, 0, L, 0, L, 4, 0, 4], 'teal', 0.9);
    }
    if (m.lod > 2) return;
    for (let x = 0.1; x < L; x += 2.6) slab(m, F, x - 0.05, x + 0.05, G - 0.5, G + (net ? 6.9 : h + 0.2), -0.16, -0.06, 'tin');
    if (net && m.lod < 2) for (const y of [h, 4.7, 6.55]) slab(m, F, 0, L, G + y, G + y + 0.08, -0.1, 0.06, 'tin', false);
  });
  const B = wall(p[front[0]], p[front[0] + 1]);
  slab(m, B, B.len / 2 - 3, B.len / 2 + 3, G + 3, G + 5.8, 0.1, 0.22, 'white');
  ['ARIANA', 'SHOPPING CENTRE'].forEach((t, i) => letters(m, B, t, B.len / 2 - t.length * 0.86 * (i ? 0.19 : 0.36), G + (i ? 3.6 : 4.5), i ? 0.38 : 0.7, { d: 0.26, skin: i ? 'dark' : 'red', stroke: 0.2 }));
  for (const [x, z, r, h] of piles) lathe(m, [x, z], G - 0.3, [[r, 0], [r * 0.72, h * 0.45], [r * 0.3, h * 0.9], [0, h]], 'rubble', [9, 7, 6, 4][m.lod]);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 2; j++) {
      const [x, z] = [4468 + i * 6.5, 462.5 + j * 6.5],
        K = wall([x - 0.25, z + 0.25], [x + 0.25, z + 0.25]);
      hut(m, K, 0, 0.5, -0.5, 0, G - 0.5, 3.6, 'cement');
      if (m.lod < 2) for (const [a, d] of [[0.1, -0.1], [0.4, -0.1], [0.1, -0.4], [0.4, -0.4]]) slab(m, K, a - 0.015, a + 0.015, G + 3, G + 4.2, d - 0.03, d, 'bronze');
    }
}
