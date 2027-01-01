/** One kit for the wedding halls of plan.ts: a front of mirror glass hung with light between stone piers, a portal on columns, letters on the roof. Backs are plain. Pure: runs in the worker. */
import { lathe, slab } from '../../../brick/bits';
import { HUE, Mesh, plane, prism, type Built, type Lod, type P, type V } from '../../../brick/mesh';
import { arch, glass, letters, lightTree, pairs, post, rows, run, sides, slope, strip, wide } from '../kit';
import { before, HALLS, type Hall } from './plan';
export const BLOCKS = HALLS.map((h) => h.id);
/** far from each other: each hall is a sight of its own block, all round one middle */ export const MID: P = [1400, 300];
export const GROUND = 20;
/** The roof of ribbed sheet over a body: its ridge runs away from the front. */
function sheet(m: Mesh, p: P[], F: ReturnType<typeof plane>, y: number, rise: number) {
  const q = p.map(([x, z]) => {
      const [a, b] = [F(0, 0, 0), F(1, 0, 0)],
        [c, d] = [x - a[0], z - a[2]];
      return [c * (b[0] - a[0]) + d * (b[2] - a[2]), -c * (b[2] - a[2]) + d * (b[0] - a[0])];
    }),
    [u0, u1, v0, v1] = [Math.min(...q.map((e) => e[0])), Math.max(...q.map((e) => e[0])), Math.min(...q.map((e) => e[1])), Math.max(...q.map((e) => e[1]))],
    at = (u: number, v: number, h: number): V => F(u, h, v),
    um = (u0 + u1) / 2;
  slope(m, at(u0 - 0.5, v0, y), at(u0 - 0.5, v1, y), at(um, v1, y + rise), at(um, v0, y + rise), 'zinc', null);
  slope(m, at(u1 + 0.5, v0, y), at(u1 + 0.5, v1, y), at(um, v1, y + rise), at(um, v0, y + rise), 'zinc', null);
  for (const [v, s] of [[v0, -1], [v1, 1]]) {
    const t: [V, V, V] = [at(u0, v, y), at(u1, v, y), at(um, v, y + rise)];
    m.quad(s > 0 ? [t[0], t[1], t[2], t[2]] : [t[1], t[0], t[2], t[2]], [0, 0, u1 - u0, 0, (u1 - u0) / 2, rise, (u1 - u0) / 2, rise], 'zinc');
  }
}
function hall(m: Mesh, h: Hall) {
  const F = plane(...h.front),
    L = F.len,
    g = h.y,
    top = g + h.h,
    c = L / 2,
    far = m.lod > 2,
    gold = HUE[h.edge];
  /* the long plain bodies behind */
  for (const b of h.body) {
    const p = pairs(b),
      low = h.sheet ? top - 3.6 : top - 1.2;
    m.seed += 19;
    const own = sides(p).map((s) => (Math.abs((s.A[0] + s.B[0]) / 2 - (F(c, 0, 0)[0] + 0)) + Math.abs((s.A[1] + s.B[1]) / 2 - F(c, 0, 0)[2]) < 1 && !h.deep ? 1 : 0));
    let i = 0;
    for (const s of sides(p)) {
      if (own[i++]) continue;
      m.sheet(s, 0, s.len, g - 1.2, low, { skin: 'render', foot: g, holes: rows(m, s.len, { y: g, storey: (h.h - 2) / 2, n: 2, gap: 3.9, w: 1, h: 1.7, sill: 1.6, back: 'pane' }) });
    }
    if (h.sheet && h.body.length > 1) sheet(m, p, F, low, 3);
    else if (h.sheet) {
      /* two sheet roofs side by side over the angle */ m.flat(p, low, 'zinc');
      sheet(m, [[3227.2, -1834.4], [3188, -1780.7], [3202.2, -1770.4], [3241.4, -1824.1]], sides([[3227.2, -1834.4], [3276.4, -1798.4], [3246.7, -1757.8], [3197.5, -1793.8]])[1] as never, low, 2.4);
      sheet(m, [[3241.4, -1824.1], [3211.7, -1783.4], [3246.7, -1757.8], [3276.4, -1798.4]], sides([[3241.4, -1824.1], [3276.4, -1798.4], [3246.7, -1757.8], [3211.7, -1783.4]])[0] as never, low, 2.6);
    } else m.flat(p, low, 'cement');
    if (!h.sheet && m.lod < 3) for (const [u, d] of [[0.25, 12], [0.7, 20], [0.45, 30]]) {
      const q = F(L * u, 0, -d);
      prism(m, [[q[0] - 1.4, q[2] - 1], [q[0] - 1.4, q[2] + 1], [q[0] + 1.4, q[2] + 1], [q[0] + 1.4, q[2] - 1]], { y0: low - 0.1, roof: low + 1.5, skin: 'tin', roofSkin: 'tin' });
    }
  }
  /* the front block */ const D = h.deep ?? 2.2,
    at = (a: number, d: number): P => {
      const q = F(a, 0, d);
      return [q[0], q[2]];
    };
  const glassTop = top - 1.5,
    first = g + 4.5;
  m.seed += 7;
  prism(m, [at(0, -0.3), at(0, -D), at(L, -D), at(L, -0.3)], { y0: g - 1.2, roof: top - 0.9, top, skin: h.stone, roofSkin: 'cement', foot: g });
  glass(m, F, 0.6, L - 0.6, first, glassTop, 'mirror', 1.5, 1.6, 0.02, h.hue);
  glass(m, F, 0.6, L - 0.6, g, first - 0.5, 'bluepane', 1.6, 4, -0.1);
  slab(m, F, 0, L, first - 0.5, first, -0.3, 0.35, h.stone);
  slab(m, F, 0, L, glassTop, top, -0.3, 0.5, h.stone);
  m.seed = gold;
  strip(m, F, 0, L, glassTop + 0.06, glassTop + 0.18, h.edge, 0.56);
  strip(m, F, 0, L, top - 0.2, top - 0.06, h.edge, 0.56);
  /* piers with a cord of light down each edge */ const n = Math.max(2, Math.round(L / 6.5));
  for (let i = 0; i <= n; i++) {
    const a = 0.55 + (i * (L - 1.1)) / n;
    if (Math.abs(a - c) < 4.4 && i && i < n) continue;
    slab(m, F, a - 0.55, a + 0.55, g - 0.6, glassTop, -0.3, 0.45, h.stone);
    for (const e of far ? [0] : [-0.42, 0.42]) strip(m, F, a + e - 0.05, a + e + 0.05, g + 0.4, glassTop, h.edge, 0.5);
    /* half columns before the piers on the ground floor */ if (m.lod < 2) {
      const p = at(a, 0.75);
      post(m, p, g, 4, 0.28, 'marble', 'gold');
    }
  }
  /* portal: double columns, a deep roof, its edge lined with light */ const w = Math.min(7.5, L * 0.32),
    out = h.out ?? 4.6,
    ph = Math.min(7.6, h.h * 0.56);
  slab(m, F, c - w, c + w, g + ph, g + ph + 1.5, 0, out, h.stone);
  for (const [y0, y1] of [[0.1, 0.26], [1.24, 1.4]]) strip(m, (a, y, d) => F(a, y, d + out), c - w, c + w, g + ph + y0, g + ph + y1, h.edge, 0.06);
  for (const s of [-1, 1]) for (const e of far ? [0.6] : [0.6, 2]) for (const d of far || out < 4 ? [out - 0.6] : [out - 0.6, 0.9]) post(m, at(c + s * (w - e), d), g, ph, 0.34, 'marble', h.stone === 'white' ? 'gold' : 'white');
  slab(m, F, c - w - 0.6, c + w + 0.6, g - 0.5, g + 0.17, 0, out + 0.9, 'marble');
  slab(m, F, c - w - 1, c + w + 1, g - 0.5, g + 0.08, 0, out + 1.3, 'marble');
  /* doors */ if (m.lod < 2)
    for (const a of [-3, 0, 3]) {
      slab(m, F, c + a - 1.15, c + a + 1.15, g + 0.1, g + 3.5, -0.1, 0.1, 'gold');
      glass(m, F, c + a - 1, c + a + 1, g + 0.1, g + 3.35, 'pane', 1, 4, 0.12);
      for (const s of [-0.12, 0.12]) slab(m, F, c + a + s - 0.025, c + a + s + 0.025, g + 0.9, g + 2, 0.12, 0.2, 'gold');
    }
  const t = 'WEDDING HALL',
    ts = Math.min(0.9, (2 * w - 1.5) / (t.length * 0.86));
  letters(m, (a, y, d) => F(a, y, d + out), t, c - wide(t, ts) / 2, g + ph + 0.75 - ts / 2, ts, { d: 0.12, hue: 'white' });
  /* over the portal: what makes each of them different */
  if (h.crown === 'ring') arch(m, F, c, Math.min(6.2, L * 0.3), g, 3.4, ['red', 'gold', 'violet', 'blue'], out + 2.2, 0.26);
  else if (h.crown === 'arches') {
    for (let i = 0; i < n; i++) {
      const a = 0.55 + ((i + 0.5) * (L - 1.1)) / n,
        r = ((L - 1.1) / n) * 0.34;
      if (Math.abs(a - c) < w + 0.6) continue;
      arch(m, F, a, r, first + 0.3, glassTop - first - r - 1.1, [h.edge, h.hue], 0.2, 0.1);
    }
    arch(m, F, c, 2.6, g + ph + 1.5, Math.max(0.2, top - g - ph - 5), [h.edge, h.hue, 'gold'], 0.4, 0.14);
  } else {
    for (const a of [1.9, L - 1.9]) {
      const p = at(a, -1.7),
        k = [20, 12, 8, 6][m.lod];
      lathe(m, p, top, [[1.75, -0.2], [1.75, 1], [1.95, 1.05], [1.95, 1.3], [1.6, 1.3]], h.stone, k);
      lathe(m, p, top + 1.3, [[1.55, 0], [1.72, 0.55], [1.6, 1.15], [1.1, 1.85], [0.45, 2.35], [0.1, 2.75], [0.04, 3.5]], 'gold', k);
    }
    arch(m, F, c, 2.9, g + ph + 1.5, Math.max(0.2, top - g - ph - 5.4), [h.hue, h.edge], 0.4, 0.14);
  }
  /* the name on a frame over the roof */ const size = Math.min(2.3, (L * (h.crown === 'domes' ? 0.72 : 0.86)) / (h.name.length * 0.86)),
    W = wide(h.name, size),
    G = (a: number, y: number, d: number) => F(a, y, d - 0.5);
  letters(m, G, h.name, c - W / 2, top + 0.55, size, { d: 0.25, hue: h.hue === 'violet' ? 'gold' : h.hue === 'blue' ? 'white' : h.hue });
  if (m.lod < 3) for (const y of [0.3, size * 0.5 + 0.5, size + 0.5]) slab(m, G, c - W / 2 - 0.3, c + W / 2 + 0.1, top + y, top + y + 0.07, 0, 0.07, 'iron', false);
  if (m.lod < 2) for (let a = c - W / 2; a <= c + W / 2; a += W / Math.round(W / 2.4)) slab(m, G, a - 0.04, a + 0.04, top - 0.1, top + size + 0.6, 0, 0.07, 'iron', false);
  /* the forecourt: trees of light in two rows, strings of bulbs from post to post */ const f = before(h),
    [gap, deep] = h.court;
  if (h.yard) {
    /* walls of 2.5 m, the one in the north lower; an open gate on the road under arches of light */ const [a, b] = h.yard.map((l) => l[l.length - 1]);
    run(m, h.yard[0], 2.5, 'cream', 'white', 4);
    run(m, h.yard[1], 2.1, 'cream', 'white', 4);
    const W = plane([a[0], a[2]], [b[0], b[2]]);
    for (const e of [-0.5, W.len - 0.5]) lathe(m, [W(e + 0.5, 0, 0)[0], W(e + 0.5, 0, 0)[2]], a[1], [[0.6, -1], [0.6, 3], [0.75, 3], [0.75, 3.2], [0, 3.5]], 'white', 4);
    arch(m, W, W.len / 2, W.len / 2 - 0.1, a[1] + 3, 0.4, [h.hue, h.edge]);
  }
  for (const u of [-1, 1]) for (let d = 6.4; d < deep - 0.3; d += gap) for (const e of L > 40 ? [w + 2.5, w + 13] : [Math.min(w + 2, c - 1.2)]) lightTree(m, f(c + u * e, d), g, 4.6, (d / gap) % 2 > 1.2 ? h.hue : h.edge);
}
export function build(b: string, lod: Lod): Built {
  const m = new Mesh(lod, MID);
  m.cap = 'white';
  hall(m, HALLS.find((h) => h.id === b)!);
  return m.data();
}
