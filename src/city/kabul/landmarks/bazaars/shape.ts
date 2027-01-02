/** Sarai Shahzada: plan.ts. Pure: runs in the worker. */
import { slab } from '../../../brick/bits';
import { Mesh, mix, plane, rail, type Built, type Hole, type Lod, type P, type Skin, type V } from '../../../brick/mesh';
import { letters, post, slope, wide } from '../kit';
import { GALLERY as G, ground, HALL, HOUSE, MID as AT, ROOF as R, STAIR as S, under } from './plan';
export const MID = AT;
export const GROUND = 10.6;
export const BLOCKS = ['hall', 'gallery'] as const;
/** A steel tube from a to b. */
function tube(m: Mesh, a: V, b: V, r: number, s: Skin) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    l = Math.hypot(...d),
    h = Math.hypot(d[0], d[2]) || 1e-6,
    e = h < 0.01 ? [1, 0, 0] : [-d[2] / h, 0, d[0] / h],
    f = [(d[1] * e[2] - d[2] * e[1]) / l, (d[2] * e[0] - d[0] * e[2]) / l, (d[0] * e[1] - d[1] * e[0]) / l],
    c = (p: V, i: number): V => {
      const w = (i * Math.PI) / 2 + 0.785;
      return p.map((q, k) => q + (e[k] * Math.cos(w) + f[k] * Math.sin(w)) * r) as V;
    };
  for (let i = 0; i < 4; i++) m.quad([c(a, i + 1), c(a, i), c(b, i), c(b, i + 1)], [0, 0, r, 0, r, l, 0, l], s);
}
function hall(m: Mesh) {
  const { u: L, v: W, eaves: y, rise } = R,
    o = 0.9,
    mid = W / 2,
    drop = (rise / mid) * o,
    n = 8,
    sheet = (i: number): Skin => (i === 2 || i === 5 ? 'zinc' : 'blue');
  /* the roof, field by field: some sheets are newer and paler */ for (let i = 0; i < n; i++) {
    const [a, b] = [mix(-o, L + o, i / n), mix(-o, L + o, (i + 1) / n)];
    m.seed = i * 17;
    for (const s of [0, 1]) slope(m, HALL.q(a, s ? W + o : -o, y - drop), HALL.q(b, s ? W + o : -o, y - drop), HALL.q(b, mid, y + rise), HALL.q(a, mid, y + rise), sheet(s ? (i + 3) % n : i), 'tin');
  }
  for (let i = 0; i <= n; i++) {
    const u = mix(0.2, L - 0.2, i / n);
    for (const v of [0.2, W - 0.2]) {
      const p = HALL.p(u, v);
      post(m, p, under(u) - 0.3, y - under(u) + 0.3, 0.075, 'powder', 'powder');
    }
    if (m.lod > 1) continue;
    const q = (v: number, h: number) => HALL.q(u, v, y + h),
      at = (v: number) => rise * (1 - Math.abs(v - mid) / mid) - 0.1;
    tube(m, q(0, -0.12), q(W, -0.12), 0.05, 'powder');
    for (const v of [0, W]) tube(m, q(v, -0.1), q(mid, rise - 0.1), 0.05, 'powder');
    if (!m.lod) for (let k = 1; k < 8; k++) {
      const v = (k * W) / 8;
      tube(m, q(v, -0.12), q(v, at(v)), 0.025, 'powder');
      if (k < 7) tube(m, q(k < 4 ? v : v + W / 8, -0.12), q(k < 4 ? v + W / 8 : v, at(k < 4 ? v + W / 8 : v)), 0.02, 'powder');
    }
  }
  if (m.lod < 2) for (const t of [0.02, 0.5, 0.98]) tube(m, HALL.q(0, t * W, y + (t === 0.5 ? rise - 0.12 : -0.05)), HALL.q(L, t * W, y + (t === 0.5 ? rise - 0.12 : -0.05)), 0.045, 'powder');
  /* tubes of light under the trusses */ if (m.lod < 3) for (let i = 0; i < n; i++) for (const v of [3.6, 7.2]) {
    const u = mix(0.2, L - 0.2, (i + 0.5) / n),
      f = plane(HALL.p(u - 0.6, v), HALL.p(u + 0.6, v));
    m.seed = 1;
    slab(m, f, 0, 1.2, y - 0.32, y - 0.25, -0.04, 0.04, 'glow');
    m.seed = 0;
  }
  const end = plane(HALL.p(L + 0.95, W), HALL.p(L + 0.95, 0)),
    name = 'SARAI SHAHZADA',
    size = 0.5;
  slab(m, end, mid - 3.6, mid + 3.6, y - 0.35, y + 0.55, 0, 0.08, 'white');
  letters(m, end, name, mid - wide(name, size) / 2, y - 0.15, size, { d: 0.11, skin: 'blue' });
}
/** A steel stair: treads between two cheeks. */
function flight(m: Mesh, A: P, B: P, w: number, y0: number, y1: number) {
  const f = plane(A, B),
    L = f.len,
    n = Math.round((y1 - y0) / 0.18),
    h = w / 2;
  if (m.lod > 1) slope(m, f(0, y0, -h), f(0, y0, h), f(L, y1, h), f(L, y1, -h), 'cement', 'tin');
  else for (let i = 0; i < n; i++) slab(m, f, (i * L) / n, ((i + 1) * L) / n + 0.03, mix(y0, y1, (i + 1) / n) - 0.05, mix(y0, y1, (i + 1) / n), -h, h, 'cement');
  for (const d of [-h, h]) {
    const c: [V, V, V, V] = [f(0, y0 - 0.16, d), f(L, y1 - 0.2, d), f(L, y1 + 0.06, d), f(0, y0 + 0.1, d)];
    m.quad(c, [0, 0, L, 0, L, 0.3, 0, 0.3], 'powder');
    m.quad([c[1], c[0], c[3], c[2]], [0, 0, L, 0, L, 0.3, 0, 0.3], 'powder');
  }
}
const WORDS = ['MONEY EXCHANGE', 'TRANSFER', 'EXCHANGE', 'MONEY CHANGER', 'CURRENCY'],
  BOARD: Skin[] = ['blue', 'maroon', 'teal', 'white', 'orange'];
function gallery(m: Mesh) {
  const A = HOUSE.p(G.u0, 0),
    B = HOUSE.p(G.u1, 0),
    f = plane(A, B, 0.3),
    L = f.len,
    n = Math.round(L / 3.75),
    gap = L / n,
    mids = Array.from({ length: n }, (_, i) => (i + 0.5) * gap),
    g = (a: number) => ground(a + G.u0),
    holes: Hole[] = mids.flatMap((a, i) => [
      { a, y: g(a + 1.5) + 0.25, w: 1.5, h: 2.3, deep: 0.22, back: 'pane' as Skin },
      ...G.y.map((y, k) => ({ a: a + ((i + k) % 2 ? 0.25 : -0.25), y: y + 0.06, w: 1.35, h: 2.2, deep: 0.16, back: 'office' as Skin })),
    ]);
  m.sheet(f, 0, L, g(L) - 0.4, G.top, { skin: 'white', foot: g(L), holes: m.lod > 2 ? holes.filter((_, i) => i % 3) : holes });
  /* both floors, a roof of sheet over the upper one */ const F = plane(A, B);
  for (const y of G.y) slab(m, F, 0, L, y - 0.22, y, 0.2, G.deep + 0.1, 'cement');
  slope(m, F(0, G.top - 0.35, G.deep + 0.7), F(L, G.top - 0.35, G.deep + 0.7), F(L, G.top, 0.2), F(0, G.top, 0.2), 'zinc', 'tin');
  const q = (a: number, y: number, d: number) => F(a, y, d),
    s = (u: number) => u - G.u0,
    d = G.deep + 0.02;
  for (let i = 0; i <= n; i++) {
    const a = Math.min(L - 0.1, Math.max(0.1, i * gap)),
      p = q(a, 0, d);
    post(m, [p[0], p[2]], g(a) - 0.3, G.top - 0.35 - g(a) + 0.3, 0.07, 'powder', 'powder');
  }
  /* railings, open where the stair arrives */ for (const [k, y] of G.y.entries()) {
    const [o0, o1] = k ? [S.on[1], S.end] : [S.up[1], S.on[0]];
    for (const [a, b] of [[0.1, s(o0)], [s(o1), L - 0.1]]) rail(m, q(a, y, d), q(b, y, d), 1, 'powder', 0.14);
    for (const a of [0.1, L - 0.1]) rail(m, q(a, y, 0.3), q(a, y, d), 1, 'powder', 0.14);
  }
  /* the stair in front */ const w = S.wide,
    c = G.deep + 0.1 + w / 2,
    at = (u: number) => {
      const p = q(s(u), 0, c);
      return [p[0], p[2]] as [number, number];
    },
    out = c + w / 2;
  flight(m, at(S.up[0]), at(S.up[1]), w, ground(S.up[0]) + 0.02, G.y[0]);
  flight(m, at(S.on[0]), at(S.on[1]), w, G.y[0], G.y[1]);
  for (const [k, a, b] of [[0, S.up[1], S.on[0]], [1, S.on[1], S.end]] as const) {
    slab(m, F, s(a), s(b), G.y[k] - 0.22, G.y[k], G.deep + 0.1, out, 'cement');
    for (const u of [a + 0.1, b - 0.1]) {
      const p = q(s(u), 0, out - 0.1);
      post(m, [p[0], p[2]], ground(u) - 0.3, G.y[k] - 0.2 - ground(u) + 0.3, 0.07, 'powder', 'powder');
    }
    rail(m, q(s(a), G.y[k], out - 0.05), q(s(b), G.y[k], out - 0.05), 1, 'powder', 0.14);
  }
  rail(m, q(s(S.end), G.y[1], G.deep + 0.1), q(s(S.end), G.y[1], out - 0.05), 1, 'powder', 0.14);
  for (const [[a, b], y0, y1] of [[S.up, ground(S.up[0]), G.y[0]], [S.on, G.y[0], G.y[1]]] as const) rail(m, q(s(a), y0, out - 0.05), q(s(b), y1, out - 0.05), 1, 'powder', 0.2);
  if (m.lod > 1) return;
  /* boards over the counters, boxes that cool the rooms */ mids.forEach((a, i) => {
    const t = WORDS[i % 5],
      z = 0.3,
      y = g(a + 1.5) + 2.68,
      up = i % 3 === 1 ? G.y[(i >> 1) % 2] + 2.36 : 0;
    for (const h of up ? [y, up] : [y]) {
      const bg = BOARD[(i * 3 + (h === y ? 0 : 2)) % 5],
        word = h === y ? t : WORDS[(i + 2) % 5];
      slab(m, f, a - 1.55, a + 1.55, h, h + 0.46, 0, 0.07, bg);
      letters(m, f, word, a - wide(word, 0.24) / 2, h + 0.11, 0.24, { d: 0.09, skin: bg === 'white' ? 'blue' : 'white' });
    }
    if (i % 3 === 0) for (const h of G.y) slab(m, f, a + gap / 2 - 0.36, a + gap / 2 + 0.36, h + 2.1, h + 2.6, 0, z, 'panel');
  });
}
export function build(b: (typeof BLOCKS)[number], lod: Lod): Built {
  const m = new Mesh(lod, MID);
  (b === 'hall' ? hall : gallery)(m);
  return m.data();
}
