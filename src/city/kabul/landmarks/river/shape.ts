/** The stone walls of Kabul river with their parapet, the paving behind them, stones and rubbish in the bed. Pure: runs in the worker. */
import { bed, LID, type Station } from '../../../../world/valley/banks';
import { Mesh, mix, stair, type Built, type Lod, type P, type Skin, type V } from '../../../brick/mesh';
import { boulder } from '../hissar/shape';
import { MID, RIVER, RUN, stairsAt } from './plan';
export { MID };
const AT = RIVER.at;
export const BLOCKS = Array.from({ length: Math.ceil((AT.length - 1) / RUN) }, (_, i) => String(i));
const hash = (n: number) => {
  const s = Math.sin(n * 57.31 + 11.9) * 39916.801;
  return s - Math.floor(s);
};
/** metres that a wall leans back, height and thickness of the parapet */ const LEAN = 0.45,
  LOW = 0.5,
  THICK = 0.42;
/** What a cut through one wall needs: its place, the way out of the river, its top, the free ground, the foot. */
interface Cut {
  p: P;
  n: P;
  top: number;
  room: number;
  foot: number;
  s: number;
}
function cuts(c: 0 | 4, i0: number, i1: number): Cut[] {
  let s = i0 * 4;
  return Array.from({ length: i1 - i0 + 1 }, (_, k) => {
    const i = i0 + k,
      q = AT[i],
      a = AT[Math.max(0, i - 1)],
      b = AT[Math.min(AT.length - 1, i + 1)],
      l = Math.hypot(b[c] - a[c], b[c + 1] - a[c + 1]) || 1,
      e = c ? 1 : -1;
    if (k) s += Math.hypot(q[c] - AT[i - 1][c], q[c + 1] - AT[i - 1][c + 1]);
    return { p: [q[c], q[c + 1]], n: [(-(b[c + 1] - a[c + 1]) / l) * e, ((b[c] - a[c]) / l) * e], top: q[c + 2], room: q[11] ? 0 : q[c + 3], foot: q[10] - 1, s };
  });
}
const at = (k: Cut, d: number, y: number): V => [k.p[0] + k.n[0] * d, y, k.p[1] + k.n[1] * d];
/** A strip from cut to cut between two lines of each. flip: seen from the other side. */
function strip(m: Mesh, a: Cut, b: Cut, lo: [number, number], hi: [number, number], hj: [number, number], lj: [number, number], s: Skin, flip: boolean, ao = 1) {
  const w = Math.hypot(hi[0] - lo[0], hi[1] - lo[1]),
    v = (y: number, d: number) => (Math.abs(hi[1] - lo[1]) > Math.abs(hi[0] - lo[0]) ? y : d),
    q: V[] = [at(a, ...lo), at(b, ...lj), at(b, ...hj), at(a, ...hi)],
    uv: P[] = [[a.s, v(lo[1], 0)], [b.s, v(lj[1], 0)], [b.s, v(hj[1], w)], [a.s, v(hi[1], w)]];
  if (flip) {
    q.reverse();
    uv.reverse();
  }
  m.quad(q as [V, V, V, V], uv.flat(), s, ao);
}
const between = (p: Cut, q: Cut, t: number): Cut => ({ ...p, p: [mix(p.p[0], q.p[0], t), mix(p.p[1], q.p[1], t)], top: mix(p.top, q.top, t), foot: mix(p.foot, q.foot, t), s: mix(p.s, q.s, t) });
/** width of a stair down to the bed, and of the gap in the parapet before it */ const WIDE = 1.3,
  GAP = 1.5;
/** Stone steps along the wall down to the bed, back under the piece of parapet that ends at them. */
function steps(m: Mesh, p: Cut, q: Cut, water: number) {
  const l = q.s - p.s,
    u: P = [(p.p[0] - q.p[0]) / l, (p.p[1] - q.p[1]) / l],
    mid = -0.3 - WIDE / 2,
    base: P = [q.p[0] + p.n[0] * mid, q.p[1] + p.n[1] * mid],
    on = (a: number): P => [base[0] + u[0] * a, base[1] + u[1] * a],
    low = water - 0.1,
    run = ((q.top - low) / 0.2) * 0.3,
    foot = low - 0.8;
  /* a landing before the gap */
  const c = [
    [0, -1],
    [GAP, -1],
    [GAP, 1],
    [0, 1],
  ].map(([a, e]): P => [on(a)[0] + p.n[0] * e * (WIDE / 2 + (e > 0 ? 0.35 : 0)), on(a)[1] + p.n[1] * e * (WIDE / 2 + (e > 0 ? 0.35 : 0))]);
  m.flat(c, q.top + 0.01, 'slab');
  c.forEach((a, i) => {
    const b = c[(i + 1) % 4],
      w = Math.hypot(b[0] - a[0], b[1] - a[1]),
      side = (x: P, y: P) => m.quad([[x[0], foot, x[1]], [y[0], foot, y[1]], [y[0], q.top + 0.01, y[1]], [x[0], q.top + 0.01, x[1]]], [0, foot, w, foot, w, q.top, 0, q.top], 'rubble', 0.95);
    side(a, b);
    side(b, a);
  });
  stair(m, on(GAP + run), on(GAP), WIDE, low, q.top + 0.01, { foot, skin: 'rubble', side: 'rubble', rise: 0.2 });
}
export function build(b: string, lod: Lod): Built {
  const m = new Mesh(lod, MID),
    i0 = +b * RUN,
    i1 = Math.min(AT.length - 1, i0 + RUN),
    every = [1, 1, 2, 4][lod];
  m.seed = i0;
  for (const c of [0, 4] as const) {
    const all = cuts(c, i0, i1),
      /* far away every second or fourth will do, but the edges of bridges and stairs stay */ K = all.filter((k, i) => i === all.length - 1 || i % every === 0 || !k.room || !all[i - 1]?.room || !all[i + 1]?.room || stairsAt(i0 + i, c) || stairsAt(i0 + i - 1, c)),
      /* the left wall is seen from the right side, so its strips run the other way */ f = !!c;
    for (let i = 0; i + 1 < K.length; i++) {
      const p = K[i],
        way = lod < 3 && stairsAt(i0 + all.indexOf(p), c) && K[i + 1] === all[all.indexOf(p) + 1];
      if (way) steps(m, p, K[i + 1], AT[i0 + all.indexOf(p)][10]);
      let q = K[i + 1];
      const open = !p.room || !q.room,
        lean = (k: Cut, y: number) => -LEAN * (1 - (y - k.foot) / Math.max(1, k.top - k.foot));
      const face = (y0: (k: Cut) => number, y1: (k: Cut) => number, s: Skin, ao: number, out = 0) =>
        strip(m, p, q, [lean(p, y0(p)) - out, y0(p)], [lean(p, y1(p)) - out, y1(p)], [lean(q, y1(q)) - out, y1(q)], [lean(q, y0(q)) - out, y0(q)], s, f, ao);
      face((k) => k.foot, (k) => k.top - 0.3, 'rubble', 0.95);
      face((k) => k.top - 0.3, (k) => k.top, 'cement', 1, 0.06);
      if (open) {
        /* under a bridge the wall ends in a ledge that goes back under the deck */ strip(m, p, q, [-0.06, p.top], [3, p.top], [3, q.top], [-0.06, q.top], 'cement', f, 0.6);
        continue;
      }
      const end = q,
        up = (k: Cut) => k.top + LOW,
        back = (k: Cut) => Math.min(LID, k.room + 0.25);
      strip(m, p, end, [THICK, p.top + 0.03], [back(p), p.top - 0.05], [back(end), end.top - 0.05], [THICK, end.top + 0.03], 'slab', f, 0.95);
      if (way) {
        /* the parapet leaves room for the stair at the end of this piece */
        strip(m, p, end, [-0.06, p.top + 0.01], [THICK, p.top + 0.03], [THICK, end.top + 0.03], [-0.06, end.top + 0.01], 'slab', f);
        q = between(p, end, 1 - GAP / (end.s - p.s));
      }
      strip(m, p, q, [-0.06, p.top], [-0.06, up(p)], [-0.06, up(q)], [-0.06, q.top], 'stone', f);
      strip(m, p, q, [-0.06, up(p)], [THICK, up(p)], [THICK, up(q)], [-0.06, up(q)], 'cement', f);
      strip(m, p, q, [THICK, up(p)], [THICK, p.top + 0.02], [THICK, q.top + 0.02], [THICK, up(q)], 'stone', f, 0.9);
      /* one pipe on short posts */
      if (lod > 1) continue;
      const r = 0.035,
        n = lod ? 3 : 5,
        d = THICK / 2 - 0.03,
        y = (k: Cut) => up(k) + 0.42,
        ring = (k: Cut, e: number): [number, number] => [d - Math.cos((e / n) * 6.2832) * r, y(k) + Math.sin((e / n) * 6.2832) * r];
      for (let e = 0; e < n; e++) strip(m, p, q, ring(p, e), ring(p, e + 1), ring(q, e + 1), ring(q, e), 'zinc', f);
      const l = q.s - p.s,
        posts = Math.max(1, Math.round(l / 2));
      for (let e = 0; e < posts; e++) {
        const t = (e + 0.5) / posts,
          k: Cut = { p: [mix(p.p[0], q.p[0], t), mix(p.p[1], q.p[1], t)], n: p.n, top: mix(p.top, q.top, t), room: 9, foot: 0, s: mix(p.s, q.s, t) },
          h: P = [(q.p[0] - p.p[0]) / l, (q.p[1] - p.p[1]) / l],
          side = (g: number): Cut => ({ ...k, p: [k.p[0] + h[0] * g, k.p[1] + h[1] * g], s: k.s + g });
        for (const [o, w] of [[d - 0.03, f], [d + 0.03, !f]] as [number, boolean][]) strip(m, side(-0.03), side(0.03), [o, up(k)], [o, y(k)], [o, y(k)], [o, up(k)], 'zinc', w);
      }
    }
    /* ends of the parapet beside a bridge */
    K.forEach((k, i) => {
      for (const [o, e] of [[K[i - 1], -1], [K[i + 1], 1]] as const)
        if (k.room && o && !o.room && lod < 3) {
          const F = (d: number, y: number) => at(k, d, y),
            q: V[] = [F(-0.06, k.top - 0.3), F(THICK, k.top - 0.3), F(THICK, k.top + LOW), F(-0.06, k.top + LOW)];
          m.quad(((e > 0) === f ? q : q.reverse()) as [V, V, V, V], [0, 0, 0.5, 0, 0.5, 0.8, 0, 0.8], 'stone', 0.9);
        }
    });
  }
  if (lod < 2)
    for (let i = i0; i < i1; i++) litter(m, i, AT[i], AT[i + 1]);
  return m.data();
}
const BAGS: Skin[] = ['white', 'cream', 'blue', 'pink', 'white', 'teal', 'red', 'tin', 'white', 'ochre'];
/** Stones all over the bed, bags and bottles mostly below the walls and at the water's edge. */
function litter(m: Mesh, i: number, a: Station, b: Station) {
  const w = Math.hypot(a[0] - a[4], a[1] - a[5]);
  for (let k = 0; k < (m.lod ? 5 : 16); k++) {
    const h = (o: number) => hash(i * 41 + k * 7.3 + o),
      stone = k < 5,
      t = h(0),
      u = stone ? h(1) : h(1) < 0.7 ? (h(2) < 0.5 ? 1 : 0) * (w - 2.6) / w + (0.6 + h(3) * 1.8) / w : h(3),
      P0 = (c: number) => mix(mix(a[c], a[c + 4], u), mix(b[c], b[c + 4], u), t),
      [x, z] = [P0(0), P0(1)],
      d = Math.hypot(x - mix(a[8], b[8], t), z - mix(a[9], b[9], t)),
      s = Math.min(u, 1 - u) * w;
    if (s < 0.7 || (!stone && d < 3)) continue;
    const y = bed(x, z, d, 3.4, a[10], s);
    if (stone && h(4) > 0.72) {
      boulder(m, x, z, y, 0.62 * h(4) ** 2, i * 5 + k);
      continue;
    }
    if (stone && m.lod) continue;
    const r = 0.09 + 0.16 * h(5),
      g = h(6) * 6.28,
      /* rubbish lies flat and lopsided */
      c: V = [x + r * (h(14) - 0.5), y + r * (stone ? 0.35 + 0.5 * h(7) : 0.2 + 0.3 * h(7)), z + r * (h(15) - 0.5)],
      skin = stone ? 'rock' : BAGS[Math.floor(h(8) * BAGS.length)],
      rim = Array.from({ length: 5 }, (_, e): V => {
        const q = g + (e / 5) * 6.2832,
          l = r * (0.7 + 0.8 * h(9 + e));
        return [x + Math.sin(q) * l, y + 0.03, z + Math.cos(q) * l];
      });
    for (let e = 0; e < 5; e++) m.quad([rim[e], rim[(e + 1) % 5], c, c], [0, 0, r, 0, r, r, 0, r], skin, 0.85);
  }
}
