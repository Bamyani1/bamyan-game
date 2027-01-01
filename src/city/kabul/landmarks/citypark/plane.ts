/** The airliner on its steel posts, the stairs to its door and the restaurant in its cabin. In its own axes: t metres from the nose to the tail, h over the belly, w to the side of the plaza. */
import { Kit, type Ink, type V } from './kit';
import { ground, PLANE, STAIR } from './plan';
const WHITE: Ink = { c: 0xe9e9e6, rough: 0.34 },
  SASH: Ink = { c: 0xdd5a2c, rough: 0.34 },
  METAL: Ink = { c: 0xa9adb0, rough: 0.38 },
  DARK: Ink = { c: 0x23262a, rough: 0.5 },
  PANE: Ink = { c: 0x1d252d, rough: 0.12 },
  WARM: Ink = { c: 0xf0c98a, rough: 0.3, glow: 0.9 },
  BLUE: Ink = { c: 0x2d5a94, rough: 0.5 },
  STEEL: Ink = { c: 0x3b3f44, rough: 0.55 },
  TREAD: Ink = { c: 0x6a6f73, rough: 0.7 },
  GREEN: Ink = { c: 0x5f9d3c, rough: 0.5 };
/** its belly line, its back and half its width at t */ const BODY = [
  [0, 1.28, 1.5, 0.05],
  [0.25, 1.02, 1.88, 0.36],
  [0.8, 0.72, 2.18, 0.68],
  [1.6, 0.43, 2.52, 0.99],
  [2.3, 0.27, 2.98, 1.2],
  [3.1, 0.14, 3.33, 1.4],
  [4.2, 0.04, 3.53, 1.57],
  [6, 0, 3.6, 1.67],
  [29.5, 0, 3.6, 1.67],
  [32, 0.22, 3.6, 1.62],
  [35, 0.83, 3.57, 1.36],
  [38, 1.6, 3.46, 0.92],
  [40, 2.14, 3.3, 0.52],
  [41.3, 2.5, 3.1, 0.14],
];
const body = (t: number) => {
  let i = 0;
  while (i < BODY.length - 2 && t > BODY[i + 1][0]) i++;
  const [a, b] = [BODY[i], BODY[i + 1]],
    k = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map((q) => a[q] + (b[q] - a[q]) * k);
};
/** A point of the skin, g from its back (0) to the plaza's side (a quarter) and the belly. Two round lobes, the lower one narrower. */
const skinAt = (t: number, g: number, more = 0): V => {
  const [lo, hi, wide] = body(t),
    c = lo + (hi - lo) * 0.53,
    s = Math.sin(g),
    k = Math.cos(g),
    slim = k < 0 ? 1 - 0.07 * k * k : 1;
  return [t, c + k * (k > 0 ? hi - c : c - lo) + k * more, s * (wide * slim + more)];
};
/** Door to the plaza: along the plane, and its height over the floor. */
export const DOOR = { t0: 4.75, t1: 5.75, lo: PLANE.floor, hi: PLANE.floor + 1.85 };
/** the windows: height of their middle, first, last, every */ const PANES = { h: 2.06, from: 7.4, to: 33.2, every: 0.96 };
/** The sash leans back: the rings of the skin lean with it, so that its edges are clean. */
const LEAN = 1.5,
  SASHED = [16.4, 29.2],
  lean = (t: number, h: number) => t + LEAN * (h - 1.8) * Math.min(1, Math.max(0, (t - 9) / 5)) * Math.min(1, Math.max(0, (35 - t) / 5)),
  sash = (q: number) => q > SASHED[0] && q < SASHED[1];
/** Runs f in the plane's own axes. */
export const aboard = (k: Kit, f: () => void) => k.at(PLANE.s, PLANE.y, PLANE.o, PLANE.turn, f);
function hull(k: Kit) {
  const { lod } = k,
    seg = [28, 16, 10][lod],
    step = [0.48, 1.2, 4][lod],
    ts: number[] = [...BODY.slice(0, 8).map((b) => b[0]), ...BODY.slice(8).map((b) => b[0])];
  if (lod < 2) ts.push(0.1, 0.5, 1.2, 2, 2.7, 3.6, DOOR.t0, DOOR.t1, 36.5, 39);
  ts.push(...SASHED);
  for (let t = 6 + step; t < 29.4; t += step) ts.push(t);
  ts.sort((a, b) => a - b);
  const at = ts.filter((t, i) => !i || t > ts[i - 1]),
    rows = at.map((t) =>
      Array.from({ length: seg + 1 }, (_, i) => {
        const g = (i / seg) * 2 * Math.PI;
        return skinAt(lean(t, skinAt(t, g)[1]), g);
      }),
    );
  k.skin(rows, (j, i) => {
    const a = rows[j][i],
      b = rows[j + 1][i + 1],
      t = (a[0] + b[0]) / 2,
      h = (a[1] + b[1]) / 2;
    if (lod < 2 && a[2] + b[2] > 1.6 && t > DOOR.t0 && t < DOOR.t1 && h > DOOR.lo && h < DOOR.hi + 0.1) return null;
    return sash((at[j] + at[j + 1]) / 2) ? SASH : WHITE;
  }, true);
  /* the blunt blade at its end */ k.tube([41.2, 2.8, 0], [41.75, 2.86, 0], 0.3, SASH, 8, 0.05);
}
function windows(k: Kit) {
  const { lod } = k;
  if (lod === 2) return;
  for (const side of [1, -1]) {
    for (let t = PANES.from; t < PANES.to; t += PANES.every * (lod ? 2 : 1)) {
      const q = (x: number, h: number): V => {
        const [lo, hi, wide] = body(x),
          c = lo + (hi - lo) * 0.53,
          e = Math.min(1, Math.abs((h - c) / (hi - c)));
        return [x, h, side * (wide * Math.sqrt(1 - e * e) + 0.012)];
      };
      const r = lod ? 0.28 : 0.13,
        ring: V[] = [[-r, -0.19], [r, -0.19], [r * 1.05, 0], [r, 0.19], [-r, 0.19], [-r * 1.05, 0]].map(([a, b]) => q(t + a, PANES.h + b));
      k.face(side > 0 ? ring : ring.reverse(), { c: 0x2a3238, rough: 0.15, glow: 0.0 });
      if (!lod || (t / PANES.every) % 4 < 2) {
        const inner: V[] = [[-0.09, -0.14], [0.09, -0.14], [0.09, 0.14], [-0.09, 0.14]].map(([a, b]) => {
          const p = q(t + a, PANES.h + b);
          return [p[0], p[1], p[2] + side * 0.006];
        });
        k.face(side > 0 ? inner : inner.reverse(), { c: 0x6b5a3c, rough: 0.15, glow: 1 });
      }
    }
    /* windscreen: three panes on each side */
    for (const [t0, t1, a, b] of [[1.66, 2.5, 0.05, 0.5], [1.74, 2.62, 0.56, 0.98], [2.0, 2.95, 1.04, 1.34]]) {
      const n = 4,
        rows = Array.from({ length: n + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => skinAt(t0 + ((t1 - t0) * j) / n + (0.1 * i) / n, side * (a + ((b - a) * i) / n), 0.02)));
      k.skin(rows, () => PANE, side > 0);
    }
  }
}
/** A wing from its root to its tip: leading edge, trailing edge, height, thickness at each station. Upper side in one paint. */
function wing(k: Kit, st: [out: number, t0: number, t1: number, h: number, thick: number][], ink: Ink, side: number) {
  const n = [10, 6, 3][k.lod],
    row = ([o, a, b, h, d]: number[]): V[] =>
      Array.from({ length: 2 * n + 1 }, (_, i) => {
        const u = i <= n ? 1 - i / n : (i - n) / n,
          x = u * u,
          y = 5 * d * (0.2969 * u - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4) * (i <= n ? 1 : -0.72);
        return [a + (b - a) * x, h + y, side * o];
      });
  const rows = st.map(row);
  k.skin(rows, () => ink, side < 0);
  const tip = rows[rows.length - 1];
  k.sheet(tip.slice(0, 2 * n), ink);
}
function wings(k: Kit) {
  for (const s of [1, -1]) {
    wing(k, [[1.1, 18.7, 26.1, 0.34, 0.98], [5.1, 20.9, 26.2, 0.66, 0.62], [16.2, 27, 28.5, 1.3, 0.16], [16.43, 27.5, 28.5, 1.31, 0.05]], METAL, s);
    if (k.lod === 2) continue;
    /* rails of the flaps */ for (const o of [3.2, 6.4, 9.4, 12.2]) {
      const t = 26.15 + Math.max(0, o - 5.1) * 0.207,
        h = 0.5 + (o - 1.1) * 0.065;
      k.tube([t - 1.6, h - 0.2, s * o], [t + 0.35, h - 0.16, s * o], 0.1, METAL, 6, 0.03);
    }
    for (const [o, c] of [[16.35, s > 0 ? 0xff3020 : 0x30e060]]) k.box(27.6, 1.32, s * o, 0.14, 0.05, 0.05, { c, glow: 1 });
  }
  /* belly fairing between them */ k.skin(
    [17.4, 18.4, 20, 24.5, 26.6, 27.8].map((t, j) => {
      const q = [0.02, 0.85, 1, 1, 0.75, 0.02][j];
      return Array.from({ length: 9 }, (_, i): V => {
        const g = ((i / 8) * 1.24 + 0.38) * Math.PI,
          c = skinAt(t, g);
        return [t, c[1] - 0.16 * q, c[2] * (1 + 0.1 * q)];
      });
    }),
    () => SASH,
    true,
  );
}
function tail(k: Kit) {
  /* the fin: from the back of the body to the tailplane */
  const n = [8, 5, 2][k.lod],
    st: [number, number, number, number][] = [[3.3, 31.2, 40.9, 0.3], [3.75, 33.6, 41, 0.46], [7.75, 38.5, 43.1, 0.36], [8.05, 39, 43.4, 0.2]],
    side = (s: number) =>
      st.map(([h, a, b, d]) =>
        Array.from({ length: n + 1 }, (_, i): V => {
          const u = i / n;
          return [a + (b - a) * u, h, s * d * 0.5 * Math.min(1, 2.6 * Math.sqrt(u) * (1 - u) * 1.25 + 0.02)];
        }),
      );
  k.skin(side(1), (_, i) => (i === 0 && k.lod < 2 ? METAL : SASH), true);
  k.skin(side(-1), (_, i) => (i === 0 && k.lod < 2 ? METAL : SASH));
  for (const s of [1, -1]) {
    wing(k, [[0, 39.3, 43.5, 7.98, 0.36], [6.13, 43.3, 44.7, 7.98, 0.13]], WHITE, s);
    /* engines on short pylons */
    const o = 2.72,
      h = 2.62,
      seg = [20, 12, 7][k.lod],
      prof: [number, number][] = [[30.9, 0.66], [31.15, 0.77], [32.2, 0.84], [35, 0.84], [36.6, 0.72], [37.5, 0.55]];
    const ring = ([t, r]: [number, number]) => Array.from({ length: seg + 1 }, (_, i): V => [t, h + Math.cos((i / seg) * 2 * Math.PI) * r, s * o + Math.sin((i / seg) * 2 * Math.PI) * r]);
    k.skin(prof.map(ring), (j) => (j < 1 ? METAL : j > 3 ? METAL : SASH), true);
    k.skin([[30.9, 0.66], [31.5, 0.58], [31.9, 0.56]].map((q) => ring(q as [number, number])), () => DARK);
    k.face(ring([31.9, 0.56]).slice(0, -1).reverse(), { c: 0x3a3d40, rough: 0.4 });
    k.face(ring([37.4, 0.52]).slice(0, -1), DARK);
    if (k.lod < 2) k.tube([31.3, h, s * o], [31.9, h, s * o], 0.02, METAL, 8, 0.2);
    k.box(34.6, 2.62, s * 1.65, 1.5, 0.11, 0.45, WHITE);
  }
}
/** Lattice posts under the wings' roots and the nose, a cradle under the belly. Heights: from the ground there up to the skin. */
function posts(k: Kit) {
  const { lod } = k,
    c = Math.cos(PLANE.turn),
    d = Math.sin(PLANE.turn),
    low = (t: number, w: number) => ground(PLANE.s + t * c + w * d, PLANE.o - t * d + w * c) - PLANE.y - 0.3;
  const post = (t: number, w: number, top: number, r: number, ink: Ink) => {
    const y0 = low(t, w),
      legs = [[-r, -r], [r, -r], [r, r], [-r, r]],
      bay = r * 2.1,
      n = Math.max(1, Math.round((top - y0) / bay));
    if (lod === 2) return k.box(t, (top + y0) / 2, w, r, (top - y0) / 2, r, ink);
    legs.forEach(([a, b], i) => {
      k.box(t + a, (top + y0) / 2, w + b, 0.05, (top - y0) / 2, 0.05, ink);
      const [e, f] = legs[(i + 1) % 4];
      for (let j = 0; j < n; j++) {
        const lo = y0 + ((top - y0) * j) / n,
          hi = y0 + ((top - y0) * (j + 1)) / n,
          z = j % 2 ? [lo, hi] : [hi, lo];
        k.tube([t + a, z[0], w + b], [t + e, z[1], w + f], 0.022, ink, 4);
        if (!lod) k.tube([t + a, hi, w + b], [t + e, hi, w + f], 0.022, ink, 4);
      }
    });
    k.box(t, y0 + 0.25, w, r + 0.25, 0.2, r + 0.25, { c: 0x9b968c, rough: 0.9 });
  };
  for (const w of [-1.25, 1.25]) {
    post(8.4, w, -0.2, 0.36, BLUE);
    post(21.5, w * 1.5, -0.25, 0.42, BLUE);
    post(25.3, w * 1.5, -0.25, 0.42, BLUE);
    post(33.5, w, 0.15, 0.36, BLUE);
  }
  for (const s of [1, -1]) post(24.4, s * 6.2, 0.62, 0.3, BLUE);
  /* beams along and across */ for (const w of [-1.25, 1.25]) k.box(21, -0.12, w, 13.6, 0.12, 0.09, STEEL);
  for (const t of lod ? [8.4, 21.5, 25.3] : [8.4, 12.8, 17, 21.5, 25.3, 29.6]) k.box(t, -0.02, 0, 0.1, 0.13, 1.7, STEEL);
  k.box(33.5, 0.3, 0, 0.1, 0.16, 1.4, STEEL);
}
/** Two flights along the plane up to the door, on posts, with green rails. */
function stairs(k: Kit, solid = false) {
  const { s0, s1, top, o0, w, y } = STAIR,
    half = k.lod === 2,
    g = ground(s1, o0 + w * 1.5 + 0.2) - 0.05,
    mid = (g + y) / 2 + 0.2,
    o1 = o0 + w + 0.15;
  const flight = (a: number, ya: number, b: number, yb: number, o: number) => {
    const n = Math.round(Math.abs(yb - ya) / 0.19),
      l = Math.hypot(b - a, yb - ya),
      up = Math.atan2(yb - ya, Math.abs(b - a));
    if (solid || half) k.sheet(a < b ? [[a, ya, o + w], [b, yb, o + w], [b, yb, o], [a, ya, o]] : [[b, yb, o + w], [a, ya, o + w], [a, ya, o], [b, yb, o]], TREAD);
    else
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        k.box(a + (b - a) * t, ya + (yb - ya) * ((i + 1) / n) - 0.02, o + w / 2, Math.abs(b - a) / n / 2 + 0.02, 0.02, w / 2, TREAD);
      }
    for (const e of [o, o + w]) {
      if (!solid) k.at((a + b) / 2, (ya + yb) / 2 - 0.08, e, 0, () => k.box(0, 0, 0, l / 2, 0.11, 0.03, GREEN), a < b ? up : -up);
      rail([a, ya, e], [b, yb, e]);
    }
  };
  const rail = (p: V, q: V) => {
    if (solid) return k.sheet([p, q, [q[0], q[1] + 1.05, q[2]], [p[0], p[1] + 1.05, p[2]]], GREEN);
    if (half) return;
    for (const h of [0.55, 1.05]) k.tube([p[0], p[1] + h, p[2]], [q[0], q[1] + h, q[2]], 0.025, h > 1 ? GREEN : WHITE);
    const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[2] - p[2]) / (k.lod ? 1.2 : 0.6)));
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        a = p.map((v, e) => v + (q[e] - v) * t) as V;
      k.tube(a, [a[0], a[1] + 1.05, a[2]], 0.018, WHITE, 4);
    }
  };
  const deck = (a: number, b: number, o: number, e: number, h: number) => k.box((a + b) / 2, h - 0.06, (o + e) / 2, (b - a) / 2, 0.06, (e - o) / 2, TREAD);
  flight(s1, g, s0, mid, o1);
  deck(s0 - w, s0, o0, o1 + w, mid);
  rail([s0 - w, mid, o1 + w], [s0 - w, mid, o0]);
  rail([s0, mid, o1 + w], [s0 - w, mid, o1 + w]);
  rail([s0 - w, mid, o0], [s0, mid, o0]);
  flight(s0, mid, s1, y, o0);
  deck(s1, top, o0 - 0.55, o0 + w, y);
  rail([s1, y, o0 + w], [top, y, o0 + w]);
  rail([top, y, o0 + w], [top, y, o0]);
  if (solid) return;
  for (const [s, o, h] of [[s0 - w + 0.1, o0 + 0.1, mid], [s0 - w + 0.1, o1 + w - 0.1, mid], [s0 - 0.1, o1 + w - 0.1, mid], [s0 - 0.1, o0 + 0.1, mid], [s1 + 0.1, o0 + w - 0.1, y], [top - 0.1, o0 + w - 0.1, y], [s1 + 0.1, o0 + 0.1, y]]) {
    const b = ground(s, o) - 0.2;
    k.box(s, (b + h) / 2, o, 0.06, (h - b) / 2, 0.06, BLUE);
  }
}
export const TABLES = { from: 8.3, every: 1.92, n: 11 };
/** The cabin from inside: shown only to who is near its door. */
export function cabin(k: Kit) {
  const F = PLANE.floor,
    IVORY: Ink = { c: 0xe4dcc8, rough: 0.7, glow: 0.14 },
    RED: Ink = { c: 0x9c2f2b, rough: 0.75, glow: 0.05 },
    WOOD: Ink = { c: 0x7c5433, rough: 0.5, glow: 0.05 },
    DAY: Ink = { c: 0xdfeaf2, rough: 0.3, glow: 0.1 },
    at = (t: number, g: number) => skinAt(t, g, -0.09),
    ts = [3.5, DOOR.t0, DOOR.t1, ...Array.from({ length: 13 }, (_, i) => 7.5 + i * 2), 33];
  aboard(k, () => {
    const rows = ts.map((t) => Array.from({ length: 19 }, (_, i) => at(t, ((i / 18) * 1.36 - 0.68) * Math.PI)));
    k.skin(rows, (j, i) => {
      const h = (rows[j][i][1] + rows[j][i + 1][1]) / 2;
      return j === 1 && rows[j][i + 1][2] > 1.2 && h > DOOR.lo - 0.3 && h < DOOR.hi + 0.15 ? null : IVORY;
    });
    /* floor, carpet, both ends */
    k.face([[3.5, F, 1.58], [33, F, 1.58], [33, F, -1.58], [3.5, F, -1.58]], { c: 0x8a6a4c, rough: 0.7, glow: 0.04 });
    k.face([[6.4, F + 0.01, 0.34], [31, F + 0.01, 0.34], [31, F + 0.01, -0.34], [6.4, F + 0.01, -0.34]], RED);
    k.face([[3.52, F, 1.6], [3.52, F, -1.6], [3.52, 3.6, -1.6], [3.52, 3.6, 1.6]], WOOD);
    k.face([[31.6, F, -1.6], [31.6, F, 1.6], [31.6, 3.6, 1.6], [31.6, 3.6, -1.6]], WOOD);
    k.face([[3.54, F, 0.4], [3.54, F, -0.4], [3.54, F + 1.8, -0.4], [3.54, F + 1.8, 0.4]], { c: 0xc9c4b6, rough: 0.5, glow: 0.05 });
    /* a band of light along the ceiling */ for (const w of [-0.5, 0.5]) k.face([[6, 3.42, w - 0.07], [31, 3.42, w - 0.07], [31, 3.42, w + 0.07], [6, 3.42, w + 0.07]], { c: 0xfff0d2, rough: 0.4, glow: 1 });
    for (const s of [1, -1]) {
      for (let t = PANES.from; t < 31; t += PANES.every) {
        const q = (a: number, h: number): V => {
            const e = (h - 1.908) / (3.6 - 1.908);
            return [t + a, h, s * (1.58 * Math.sqrt(1 - e * e) - 0.012)];
          },
          ring: V[] = [[-0.13, -0.19], [0.13, -0.19], [0.13, 0.19], [-0.13, 0.19]].map(([a, h]) => q(a, PANES.h + h));
        k.face(s > 0 ? ring.reverse() : ring, DAY);
      }
      for (let i = 0; i < TABLES.n; i++) {
        const t = TABLES.from + i * TABLES.every,
          w = s * 1.0;
        k.box(t, F + 0.73, w, 0.36, 0.02, 0.48, WOOD, 0, { c: 0xe9e2d2, rough: 0.6, glow: 0.08 });
        k.tube([t, F, w], [t, F + 0.72, w], 0.04, STEEL);
        for (const e of [-1, 1]) {
          k.box(t + e * 0.72, F + 0.24, w, 0.2, 0.22, 0.45, RED);
          k.box(t + e * 0.94, F + 0.56, w, 0.045, 0.56, 0.45, RED);
        }
      }
    }
    /* counter at the back */ k.box(30.2, F + 0.52, 0.85, 0.9, 0.52, 0.28, WOOD, 0, { c: 0xd8d2c4, rough: 0.3, glow: 0.06 });
  });
}
/** What stops him in there and what he walks on. */
export function solidPlane(k: Kit) {
  const F = PLANE.floor;
  aboard(k, () => {
    const ts = [3.5, DOOR.t0, DOOR.t1, 10, 15, 20, 25, 30, 31.6],
      rows = ts.map((t) => Array.from({ length: 13 }, (_, i) => skinAt(t, (i / 12) * 2 * Math.PI, -0.05)));
    k.skin(rows, (j, i) => (j === 1 && i >= 2 && i <= 3 ? null : WHITE), true);
    k.sheet([[3.5, F, 1.67], [31.6, F, 1.67], [31.6, F, -1.67], [3.5, F, -1.67]], WHITE);
    for (const t of [3.52, 31.6]) k.sheet([[t, 0, 1.6], [t, 0, -1.6], [t, 3.6, -1.6], [t, 3.6, 1.6]], WHITE);
    /* the sill of the door */ k.sheet([[DOOR.t0 - 0.1, F, 2.1], [DOOR.t1 + 0.1, F, 2.1], [DOOR.t1 + 0.1, F, 1.4], [DOOR.t0 - 0.1, F, 1.4]], WHITE);
    for (const s of [1, -1])
      for (let i = 0; i < TABLES.n; i++) {
        const t = TABLES.from + i * TABLES.every;
        k.box(t, F + 0.37, s * 1.05, 0.34, 0.37, 0.5, WHITE);
        for (const e of [-1, 1]) k.box(t + e * 0.8, F + 0.4, s * 1.05, 0.2, 0.4, 0.45, WHITE);
      }
  });
  stairs(k, true);
}
export function plane(k: Kit) {
  aboard(k, () => {
    hull(k);
    windows(k);
    wings(k);
    tail(k);
    posts(k);
    if (k.lod === 2) return;
    /* the door stands open against the hull, its frame */
    const [a, b] = [DOOR.t0, DOOR.t1];
    for (const t of [a, b]) k.box(t, (DOOR.lo + DOOR.hi) / 2, 1.66, 0.05, (DOOR.hi - DOOR.lo) / 2 + 0.05, 0.06, METAL);
    k.box((a + b) / 2, DOOR.hi + 0.03, 1.5, 0.55, 0.05, 0.12, METAL);
    k.box(b + 0.62, (DOOR.lo + DOOR.hi) / 2, 1.78, 0.48, 0.9, 0.05, WHITE);
    k.box((a + b) / 2, DOOR.hi + 0.28, 1.7, 0.3, 0.05, 0.1, WARM);
  });
  stairs(k);
}
