/** The cricket ground and the football federation's ground. What is real and what is a guess: plan.ts. */
import { lathe, slab } from '../../../brick/bits';
import { plane, prism, type Mesh, type P, type Skin, type V } from '../../../brick/mesh';
import { letters, rows, sides, wide } from '../kit';
import { CRICKET as K, FOOTBALL as B, type Stand } from './plan';
const mix = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** A face that looks the way `to`, whatever the order of its corners. */
function four(m: Mesh, c: [V, V, V, V], uv: number[], s: Skin, to: V, ao = 1) {
  const g = [0, 1, 2].map((i) => c[2][i] - c[0][i]),
    h = [0, 1, 2].map((i) => c[3][i] - c[1][i]),
    n = [g[1] * h[2] - g[2] * h[1], g[2] * h[0] - g[0] * h[2], g[0] * h[1] - g[1] * h[0]];
  if (n[0] * to[0] + n[1] * to[1] + n[2] * to[2] >= 0) m.quad(c, uv, s, ao);
  else m.quad([c[1], c[0], c[3], c[2]], [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]], s, ao);
}
/** Rows of seats from the front line up to the back one, and a roof over them on posts. */
function stand(m: Mesh, o: Stand, y: number) {
  const L = m.lod,
    { front: f, back: b, rows: n, rise } = o,
    H = (t: number) => y + (o.foot ?? 0.9) + t * n * rise,
    at = (i: number, t: number, h: number): V => {
      const [x, z] = mix(f[i], b[i], t);
      return [x, h, z];
    },
    deep = o.seats ?? 1;
  for (let i = 0; i + 1 < f.length; i++) {
    const len = Math.hypot(f[i + 1][0] - f[i][0], f[i + 1][1] - f[i][1]),
      away: V = [b[i][0] - f[i][0], 0, b[i][1] - f[i][1]],
      to: V = [-away[0], 0, -away[2]],
      up: V = [0, 1, 0],
      wall = (t: number, h0: number, h1: number, s: Skin, d: V) => four(m, [at(i, t, h0), at(i + 1, t, h0), at(i + 1, t, h1), at(i, t, h1)], [0, h0, len, h0, len, h1, 0, h1], s, d);
    wall(0, y - 2, H(0), 'yard', to);
    wall(deep, y - 2, H(1) + 0.9, 'yard', away);
    wall(deep - 0.01, H(1), H(1) + 0.9, 'yard', to);
    if (L > 1) four(m, [at(i, 0, H(0)), at(i + 1, 0, H(0)), at(i + 1, deep, H(1)), at(i, deep, H(1))], [0, 0, len, 0, len, 9, 0, 9], o.skin, up, 0.9);
    else
      for (let k = 0; k < n; k++) {
        const [t0, t1, h0, h1] = [(k / n) * deep, ((k + 1) / n) * deep, H(k / n), H((k + 1) / n)];
        four(m, [at(i, t0, h0), at(i + 1, t0, h0), at(i + 1, t0, h1), at(i, t0, h1)], [0, 0, len, 0, len, rise, 0, rise], 'yard', to, 0.8);
        four(m, [at(i, t0, h1), at(i + 1, t0, h1), at(i + 1, t1, h1), at(i, t1, h1)], [0, 0, len, 0, len, 1, 0, 1], 'yard', up);
        if (o.skin !== 'yard') {
          const [s0, s1] = [t0 + (t1 - t0) * 0.45, t0 + (t1 - t0) * 0.9];
          four(m, [at(i, s0, h1 + 0.3), at(i + 1, s0, h1 + 0.3), at(i + 1, s1, h1 + 0.3), at(i, s1, h1 + 0.3)], [0, 0, len, 0, len, 1, 0, 1], o.skin, up);
          four(m, [at(i, s0, h1), at(i + 1, s0, h1), at(i + 1, s0, h1 + 0.3), at(i, s0, h1 + 0.3)], [0, 0, len, 0, len, 1, 0, 1], o.skin, to, 0.7);
        }
      }
    if (!o.roof) continue;
    const [r0, r1] = [y + o.roof[0], y + o.roof[1]];
    for (const d of [up, [0, -1, 0] as V]) {
      const e = d[1] > 0 ? 0.12 : 0;
      four(m, [at(i, 0.06, r0 + e), at(i + 1, 0.06, r0 + e), at(i + 1, 1, r1 + e), at(i, 1, r1 + e)], [0, 0, len, 0, len, 20, 0, 20], d[1] > 0 ? o.sheet! : 'sheet', d, d[1] > 0 ? 1 : 0.6);
    }
    for (const [t, h, d] of [[0.06, r0, to], [1, r1, away]] as [number, number, V][]) wall(t, h - 0.35, h + 0.12, 'white', d);
    if (L > 2) continue;
    const p = Math.max(1, Math.round(len / 6));
    for (let j = i ? 1 : 0; j <= p; j++)
      for (const t of [0.5, 0.97]) {
        const [x, z] = mix(mix(f[i], f[i + 1], j / p), mix(b[i], b[i + 1], j / p), t),
          foot = t < 0.9 ? H((t / deep)) : y - 1;
        lathe(m, [x, z], foot, [[0.13, 0], [0.13, r0 + (r1 - r0) * t - foot]], 'white', [8, 6, 4][L]);
      }
  }
  for (const i of [0, f.length - 1]) {
    const j = i ? i - 1 : 1,
      side: V = [f[i][0] - f[j][0], 0, f[i][1] - f[j][1]];
    four(m, [at(i, 0, y - 2), at(i, deep, y - 2), at(i, deep, H(1) + 0.9), at(i, 0, H(0))], [0, 0, 20, 0, 20, 6, 0, 1], 'yard', side);
  }
}
/** A plain house of floors over four corners. */
function house(m: Mesh, p: P[], y: number, n: number, f: number, skin: Skin, roof: Skin) {
  m.seed += 11;
  for (const F of sides(p)) m.sheet(F, 0, F.len, y - 2, y + n * f + 0.7, { skin, foot: y, holes: rows(m, F.len, { y, storey: f, n, gap: 3, w: 1, sill: 0.9, h: f - 1.7, back: 'office' }) });
  m.flat(p, y + n * f + 0.5, roof);
}
/** A low fence of blank boards round the field. */
function boards(m: Mesh, p: P[], y: number, h: number, skins: Skin[]) {
  let k = 0;
  for (const F of sides(p)) {
    const n = Math.max(1, Math.round(F.len / 6));
    for (let i = 0; i < n; i++) slab(m, F, (i * F.len) / n, ((i + 1) * F.len) / n, y - 0.6, y + h, -0.05, 0.05, skins[k++ % skins.length], false);
    m.quad([F(F.len, y - 0.6, -0.05), F(0, y - 0.6, -0.05), F(0, y + h, -0.05), F(F.len, y + h, -0.05)], [0, 0, F.len, 0, F.len, 1, 0, 1], 'white');
  }
}
const rect = ([x, z]: P, hx: number, hz: number): P[] => [[x - hx, z - hz], [x - hx, z + hz], [x + hx, z + hz], [x + hx, z - hz]];
export function cricket(m: Mesh) {
  m.seed = 5;
  const y = K.y,
    [x, z] = K.wicket;
  m.flat(K.oval, y, 'turf');
  m.flat(rect(K.wicket, 9, 15), y + 0.02, 'sand');
  for (const e of [0, -5, 5]) m.flat(rect([x + e, z], 1.5, 11), y + 0.035, e ? 'dun' : 'cement');
  if (m.lod < 2)
    for (const e of [-1, 1]) {
      for (const d of [-0.12, 0, 0.12]) lathe(m, [x + d, z + e * 10], y, [[0.03, 0], [0.03, 0.72]], 'white', 5);
      m.flat(rect([x, z + e * 8.8], 1.8, 0.04), y + 0.05, 'white');
    }
  boards(m, K.fence, y, 1, ['white', 'blue', 'white', 'powder']);
  for (const s of K.stands) stand(m, s, y);
  for (const h of K.houses) house(m, h.p, y, h.n, h.f, h.skin, h.roof);
  /* white screens behind the bowler, the board with the score */
  for (const [a, b] of K.screens) {
    const F = plane(a, b);
    for (const s of [F, plane(b, a)]) m.sheet(s, 0, s.len, y + 0.4, y + 4.6, { skin: 'white' });
    for (const e of [0.4, F.len - 0.4]) slab(m, F, e - 0.1, e + 0.1, y - 0.5, y + 4.6, -0.4, -0.02, 'zinc');
  }
  const F = plane(...K.score);
  slab(m, F, 0, F.len, y + 4, y + 10.2, -0.5, 0, 'dark');
  m.quad([F(F.len, y + 4, -0.5), F(0, y + 4, -0.5), F(0, y + 10.2, -0.5), F(F.len, y + 10.2, -0.5)], [0, 0, F.len, 0, F.len, 6, 0, 6], 'zinc');
  slab(m, F, 0.3, F.len - 0.3, y + 4.3, y + 9.9, 0, 0.04, 'slate', false);
  for (const e of [1.5, F.len - 1.5]) slab(m, F, e - 0.25, e + 0.25, y - 1, y + 4, -0.5, 0, 'zinc');
  const G = plane(...K.gate),
    t = 'KABUL CRICKET STADIUM',
    w = wide(t, 0.75);
  slab(m, G, 0, G.len, K.gateY + 4.4, K.gateY + 6.2, -0.3, 0.3, 'white');
  letters(m, G, t, (G.len - w) / 2, K.gateY + 4.9, 0.75, { d: 0.36, skin: 'blue' });
  for (const e of [0, G.len - 0.8]) slab(m, G, e, e + 0.8, K.gateY - 1, K.gateY + 4.4, -0.3, 0.3, 'white');
}
export function football(m: Mesh) {
  m.seed = 8;
  const y = B.y,
    [x0, z0, x1, z1] = B.pitch,
    [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2],
    line = (a: number, b: number, c: number, d: number) => m.flat([[a, b], [a, d], [c, d], [c, b]], y + 0.03, 'white');
  m.flat(B.ground, y - 0.02, 'yard');
  m.flat([[x0, z0], [x0, z1], [x1, z1], [x1, z0]], y, 'turf');
  if (m.lod < 3) {
    const [a, b, c, d] = [x0 + 4, z0 + 4, x1 - 4, z1 - 4],
      w = 0.12;
    line(a, b, a + w, d), line(c - w, b, c, d), line(a, b, c, b + w), line(a, d - w, c, d), line(a, cz - w / 2, c, cz + w / 2);
    for (const [s, e] of [[b, 1], [d, -1]])
      for (const [hw, l] of [[20.16, 16.5], [9.16, 5.5]]) {
        const q = s + e * l;
        line(cx - hw, Math.min(s, q), cx - hw + w, Math.max(s, q)), line(cx + hw - w, Math.min(s, q), cx + hw, Math.max(s, q)), line(cx - hw, q - w / 2, cx + hw, q + w / 2);
      }
    for (let i = 0; i < 32; i++) {
      const g = (k: number, r: number): P => [cx + Math.cos((k / 32) * 2 * Math.PI) * r, cz + Math.sin((k / 32) * 2 * Math.PI) * r];
      m.flat([g(i, 9.15), g(i + 1, 9.15), g(i + 1, 9.03), g(i, 9.03)], y + 0.03, 'white');
    }
    for (const s of [b, d]) {
      for (const e of [-3.66, 3.66]) lathe(m, [cx + e, s], y, [[0.06, 0], [0.06, 2.44]], 'white', 6);
      prism(m, rect([cx, s], 3.72, 0.06), { y0: y + 2.44, roof: y + 2.56, skin: 'white', roofSkin: 'white' });
    }
  }
  for (const s of B.stands) stand(m, s, y);
}
