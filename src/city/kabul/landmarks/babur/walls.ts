/** The outer wall of Babur's Gardens: tan mud plaster in stepped lengths under round copings, tall blind arches inside, half-round towers, the gate at the end of the promenade. */
import { bow, mix, plane, round, type Face, type Hole, type Mesh, type V } from '../../../brick/mesh';
import { along, band, block, leaf } from './kit';
import { BELOW, COURT, level, NORTH, OUT, SOUTH, WEST, type Q } from './plan';
const THICK = 1.1;
/** A coping of mud, rounded, over a face whose top runs from ya to yb. */
function coping(m: Mesh, F: Face, a0: number, a1: number, ya: number, yb: number, th: number) {
  const n = [5, 4, 2, 1][m.lod],
    o = 0.13,
    p = (i: number): [number, number] => {
      const t = (i / n) * 2 - 1;
      return [mix(o, -th - o, i / n), n > 1 ? 0.1 + 0.36 * bow(t) : 0.3];
    },
    at = (e: number, q: [number, number]): V => F(e ? a1 : a0, (e ? yb : ya) + q[1], q[0]);
  for (let i = 0; i < n; i++) {
    const [q, r] = [p(i), p(i + 1)],
      k = m.p.length / 3;
    const c = [at(0, q), at(1, q), at(1, r), at(0, r)];
    c.forEach((v, j) => {
      const e = j > 1 ? i + 1 : i,
        g = (e / n) * Math.PI,
        f = F(0, 0, 1),
        z = F(0, 0, 0),
        [x, w] = [f[0] - z[0], f[2] - z[2]];
      m.v(v, [x * Math.cos(g), Math.sin(g) + 0.25, w * Math.cos(g)], j % 3 ? a1 : a0, e * 0.4, 'mud');
    });
    m.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  if (m.lod > 2) return;
  m.quad([F(a0, ya, o), F(a1, yb, o), F(a1, yb + 0.1, o), F(a0, ya + 0.1, o)], [a0, 0, a1, 0, a1, 0.1, a0, 0.1], 'mud', 0.9);
  m.quad([F(a0, ya, 0), F(a1, yb, 0), F(a1, yb, o), F(a0, ya, o)], [a0, 0, a1, 0, a1, 0.1, a0, 0.1], 'mud', 0.5);
  /* the rounded end that shows where the wall steps down */ for (const [e, y, s] of [[a0, ya, -1], [a1, yb, 1]] as const) {
    const c = F(e, y, -th / 2);
    for (let i = 0; i < n; i++) {
      const [q, r] = s < 0 ? [p(i + 1), p(i)] : [p(i), p(i + 1)],
        A = F(e, y + q[1], q[0]),
        B = F(e, y + r[1], r[0]);
      m.quad([c, A, B, B], [0, 0, q[0], q[1], r[0], r[1], r[0], r[1]], 'mud', 0.95);
    }
  }
}
interface Part {
  /** height above the ground inside */ high: number;
  out?: number[];
  /** the same where the ground outside lies lower: the wall reaches down to it */ below?: number[];
  niches?: boolean;
  towers?: [number, number][];
}
/** One straight line of wall, the garden on its right. */
function line(m: Mesh, A: Q, B: Q, o: Part) {
  const F = plane(A, B),
    G = plane(B, A, THICK),
    len = F.len,
    n = Math.max(1, Math.round(len / 20)),
    outer = (a: number) => {
      const G = o.out ?? o.below;
      if (!G) return null;
      const t = (Math.min(len, Math.max(0, a)) / len) * (G.length - 1),
        i = Math.min(G.length - 2, Math.floor(t));
      return mix(G[i], G[i + 1], t - i);
    },
    inn = (a: number) => {
      const q = F(Math.min(len - 0.6, Math.max(0.6, a)), 0, 2.2);
      return level(q[0], q[2]);
    },
    /* the ground inside without its steps */ soft = (a: number) => {
      let y = 0;
      for (let i = -4; i <= 4; i++) y += inn(a + i * 2.4);
      return y / 9;
    };
  m.seed += 41;
  let last: number | null = null;
  for (let i = 0; i < n; i++) {
    const a0 = (i * len) / n,
      a1 = ((i + 1) * len) / n,
      g0 = soft(a0),
      g1 = soft(a1),
      mid = (g0 + g1) / 2 + o.high,
      tilt = (g1 - g0) * 0.28,
      top = (a: number) => mix(mid - tilt, mid + tilt, (a - a0) / (a1 - a0)),
      stone = m.lod < 3;
    const pitch = (a1 - a0 - 1) / Math.max(1, Math.round((a1 - a0 - 1) / 4)),
      holes: Hole[] = [];
    if (o.niches !== false && m.lod < 3)
      for (let a = a0 + 0.5 + pitch / 2; a < a1 - 1; a += pitch) {
        const f = Math.max(inn(a - 1.4), inn(a), inn(a + 1.4)) + 1,
          h = top(a) - f - 0.75 - Math.abs(tilt) * 0.2;
        if (h < 1.8) continue;
        if (m.lod < 2) holes.push({ a, y: f, w: 1.36, h, deep: 0.13, back: null, door: true });
        else holes.push({ a, y: f, w: 0.98, h: h - 1.25, rise: 0.9, deep: 0.2, back: 'mud' });
      }
    m.sheet(F, a0, a1, 0, mid, { skin: 'mud', holes, base: (a) => inn(a) - 0.6, crest: top, foot: (g0 + g1) / 2, lid: mid, reveal: 'mud' });
    if (m.lod < 2)
      for (const h of holes) {
        const I: Face = (a, y, d) => F(a, y, d - 0.13);
        m.sheet(I, h.a - h.w, h.a + h.w, h.y, h.y + h.h, { skin: 'mud', ao: 0.95, foot: h.y - 1, holes: [{ a: h.a, y: h.y + 0.02, w: 0.98, h: h.h - 1.25, rise: 0.95, deep: 0.24, back: 'mud' }] });
      }
    /* the stone foot */ if (stone) {
      const k = Math.max(1, Math.round((a1 - a0) / 5));
      for (let j = 0; j < k; j++) {
        const [p, q] = [mix(a0, a1, j / k), mix(a0, a1, (j + 1) / k)],
          y = Math.max(inn(p + 0.1), inn(q - 0.1), inn((p + q) / 2));
        band(m, F, p, q, Math.min(inn(p + 0.1), inn(q - 0.1)) - 0.5, y + 0.9, 0.16, 'dry');
      }
    }
    m.sheet(G, len - a1, len - a0, 0, mid, {
      skin: 'mud',
      base: (a) => Math.min(inn(len - a), outer(len - a) ?? 99) - 1,
      crest: (a) => top(len - a),
      foot: outer((a0 + a1) / 2) ?? (g0 + g1) / 2,
      lid: mid,
    });
    coping(m, F, a0, a1, top(a0), top(a1), THICK);
    /* the end of the higher length */ if (last !== null) {
      const lo = Math.min(last, top(a0)),
        hi = Math.max(last, top(a0)),
        up = top(a0) > last;
      if (hi - lo > 0.01)
        m.quad(
          up ? [F(a0, lo, -THICK), F(a0, lo, 0), F(a0, hi, 0), F(a0, hi, -THICK)] : [F(a0, lo, 0), F(a0, lo, -THICK), F(a0, hi, -THICK), F(a0, hi, 0)],
          [0, lo, THICK, lo, THICK, hi, 0, hi],
          'mud',
        );
    }
    last = top(a1);
    /* outside: a strip of earth where the ground's own samples dip */ if (o.out && m.lod < 3)
      for (let j = 0; j < 2; j++) {
        const [p, q] = [mix(a0, a1, j / 2), mix(a0, a1, (j + 1) / 2)],
          y = (a: number) => Math.min(outer(a)!, soft(a) + o.high - 0.6) + 0.03,
          c: V[] = [F(p, y(p), -THICK + 0.05), F(p, y(p), -6), F(q, y(q), -6), F(q, y(q), -THICK + 0.05)];
        m.quad([c[3], c[2], c[1], c[0]].reverse() as [V, V, V, V], [p, 0, p, 5, q, 5, q, 0], 'earth');
      }
  }
  for (const [a, r] of o.towers ?? []) {
    const p = F(a, 0, -0.4),
      y = soft(a) + o.high + 0.35,
      seg = [22, 14, 9, 6][m.lod],
      R = round(p[0], p[2], () => r, r),
      c = Math.PI * 2 * r;
    m.sheet(R, 0, c, soft(a) - 1.4, y, { skin: 'mud', step: c / seg, foot: soft(a) });
    /* a low mud cap */ const k = m.v([p[0], y + 0.75, p[2]], [0, 1, 0], 0, 0, 'mud');
    for (let i = 0; i <= seg; i++) {
      const g = (i / seg) * Math.PI * 2;
      m.v([p[0] + Math.sin(g) * (r + 0.14), y, p[2] + Math.cos(g) * (r + 0.14)], [Math.sin(g) * 0.4, 0.9, Math.cos(g) * 0.4], Math.sin(g) * r, Math.cos(g) * r, 'mud');
      if (i) m.i.push(k, k + i, k + i + 1);
    }
  }
}
export function north(m: Mesh, from: number, to: number) {
  const T: Record<number, [number, number][]> = {
    0: [[183, 2.3]],
    1: [[21, 2.3]],
    4: [[10, 2.5], [36, 2.5], [55, 2.5], [76, 2.5], [98, 2.5]],
  };
  for (let i = from; i < to; i++) line(m, NORTH[i], NORTH[i + 1], { high: i > 2 ? 5.2 : 6.2, out: OUT[i], towers: T[i] });
}
export function street(m: Mesh) {
  line(m, WEST[0], WEST[1], { high: 5.6 });
  line(m, WEST[1], WEST[2], { high: 5.6 });
  for (let i = 0; i + 1 < COURT.length; i++) line(m, COURT[i], COURT[i + 1], { high: 4.2, niches: i > 6 && i !== 8 });
}
export function south(m: Mesh) {
  line(m, SOUTH[0], SOUTH[1], { high: 5.4, below: BELOW });
  line(m, SOUTH[1], SOUTH[2], { high: 4.6 });
  line(m, SOUTH[2], SOUTH[3], { high: 4.6 });
  gate(m);
}
/** The gate where the promenade ends, shut, and the little brick house beside it. */
function gate(m: Mesh) {
  const F = plane([259.9, 153.6], [249.4, 153.6]),
    y = level(255, 150),
    top = y + 6.2,
    door: Hole = { a: 4.4, y: y + 0.05, w: 1.75, h: 4.1, deep: 0.5, back: 'wood' };
  m.seed += 7;
  block(m, 249.4, 259.9, 153.6, 155.4, y - 1.5, top, 'mud', 'mud', 'n');
  m.sheet(F, 0, F.len, y - 1, top, { skin: 'mud', holes: [door], foot: y });
  band(m, F, 0, F.len, top - 0.1, top + 0.22, 0.22, 'mud');
  if (m.lod < 2) {
    band(m, F, door.a - 2.3, door.a + 2.3, y + 4.2, y + 4.5, 0.08, 'wood');
    for (const h of [0.9, 2.1, 3.3]) leaf(m, F, { a: door.a, y: y + h, w: 1.7, h: 0.09 }, -0.46, 'iron');
    leaf(m, F, { a: door.a, y: y + 0.05, w: 0.03, h: 4.1 }, -0.46, 'dark');
  }
  const g = level(244, 150),
    H = plane([249.3, 150], [240.6, 150]);
  block(m, 240.6, 249.3, 150, 154, g - 1, g + 5.4, 'brick', 'mud', 'n');
  m.sheet(H, 0, H.len, g - 0.5, g + 5.4, { skin: 'brick', foot: g, holes: [2.2, 6.5].map((a) => ({ a, y: g + 2.7, w: 1.2, h: 1.2, rise: 0.75, deep: 0.35, back: 'glass' as const })) });
  band(m, H, -0.1, H.len + 0.1, g + 5.4, g + 5.6, 0.15, 'coping');
  /* the wall goes on behind the palace */ const l: Q[] = [[336.4, 100.9], [327, 164.2], [259.6, 163.6], [259.9, 155.4]];
  for (let i = 0; i + 1 < l.length; i++) {
    const [A, B] = [l[i], l[i + 1]],
      f = plane(A, B),
      n = Math.max(1, Math.round(f.len / 16));
    for (let j = 0; j < n; j++) {
      const [p, q] = [along(A, B, j / n), along(A, B, (j + 1) / n)],
        e = plane(p, q),
        gy = Math.max(level(p[0] - 2, p[1] - 2), level(q[0] - 2, q[1] - 2), 39),
        t = gy + 3.4;
      m.sheet(e, 0, e.len, gy - 5, t, { skin: 'mud', foot: gy });
      m.sheet(plane(q, p, 0.8), 0, e.len, gy - 5, t, { skin: 'mud', foot: gy });
      coping(m, e, 0, e.len, t, t, 0.8);
    }
  }
}
