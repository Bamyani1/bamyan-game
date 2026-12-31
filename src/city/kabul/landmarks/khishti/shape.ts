/** The mosque, its court and the wall round it, as triangles. No writing on it: where the real bands carry words, tendrils stand here. */
import { ART, Mesh, Wall, type Hole, type Lod, type V } from './mesh';
import { leaf } from './leaf';
import { ARCADE, COURT, DOME, DOOR, EAVE, FRONT, GATE, HALL, LOFT, MINARET } from './plan';
const { ASHLAR, CHECK, SCROLL, GREEN, VINE, ROSE, PAVE, SEAM, STONE, WINDOW, PANE, NICHE } = ART;
const CREAM = 0xe9dfca,
  ROOF = 0xd9d3c4,
  TURQUOISE = 0x4fa9b0;
const door = (c: number): Hole => ({ c, w: 1.1, y: 0.16, spring: 1.75, top: 2.7 }),
  window = (c: number): Hole => ({ c, w: 1.13, y: 7, spring: 8.25, top: 9.2 });
/** Bands that run round the whole building, from the blue one up to the eave. */
function crown(w: Wall, a0: number, a1: number) {
  w.rect(a0, a1, 9.62, 9.72, 0.05, STONE, { tint: CREAM });
  w.band(a0, a1, 9.72, 10.66, 0.02, SCROLL);
  w.rect(a0, a1, 10.66, 11.85, 0, ASHLAR);
  w.band(a0, a1, 11.85, EAVE - 0.2, 0.03, CHECK);
}
function eave(w: Wall, a0: number, a1: number, y = EAVE) {
  w.slab(a0 - 0.32, a1 + 0.32, y - 0.2, y, -0.4, 0.36, STONE, { tint: 0xb9b2a2 });
}
function foot(w: Wall, a0: number, a1: number) {
  w.rect(a0, a1, -0.6, 0.16, 0.07, STONE, { tint: 0xb8ad98 });
  if (!w.m.lod) w.m.poly([w.at(a0, 0.16, 0.07), w.at(a1, 0.16, 0.07), w.at(a1, 0.16), w.at(a0, 0.16)], [0, 0, 1, 0, 1, 0.1, 0, 0.1], STONE, { tint: 0xb8ad98 });
}
/** Two storeys of arched windows in n bays, a green band between them. */
function bays(w: Wall, a0: number, a1: number, n: number, o: { strips?: boolean; doors?: boolean } = {}) {
  const step = (a1 - a0) / n,
    mid = Array.from({ length: n }, (_, i) => a0 + step * (i + 0.5));
  foot(w, a0, a1);
  w.field(a0, a1, 0.16, 4.85, o.doors === false ? [] : mid.map(door));
  if (o.strips) {
    w.band(a0, a1, 4.95, 5.95, 0.02, GREEN);
    for (const y of [4.85, 5.95]) w.rect(a0, a1, y, y + 0.1, 0.05, STONE, { tint: CREAM });
  } else w.rect(a0, a1, 4.85, 6.05, 0, ASHLAR);
  w.field(a0, a1, 6.05, 9.62, mid.map(window));
  crown(w, a0, a1);
  if (!o.strips || w.m.lod > 1) return;
  for (const c of mid) w.m.poly(disc(w, c, 3.72, 0.38), discUv, ROSE);
  for (let i = 1; i < n; i++) for (const [y0, y1] of [[0.35, 4.65], [6.2, 9.5]]) w.rect(a0 + step * i - 0.27, a0 + step * i + 0.27, y0, y1, 0.02, VINE, { uv: [0, 0, 1, Math.round((y1 - y0) / 1.65)] });
}
const SIDES = 14,
  discUv = Array.from({ length: SIDES }, (_, i) => [0.5 + 0.5 * Math.cos((i / SIDES) * 6.2832), 0.5 + 0.5 * Math.sin((i / SIDES) * 6.2832)]).flat();
const disc = (w: Wall, a: number, y: number, r: number) => Array.from({ length: SIDES }, (_, i) => w.at(a + r * Math.cos((i / SIDES) * 6.2832), y + r * Math.sin((i / SIDES) * 6.2832), 0.03));
const pipe = (w: Wall, a: number) => w.m.lod < 2 && w.slab(a - 0.09, a + 0.09, 0.1, EAVE - 0.3, 0.02, 0.2, STONE, { tint: 0x6f6d66 });

/** North and south side of the hall: small windows of the stairs, three high openings over three doors. x: metres from the front corner of the hall. */
function side(w: Wall, flip: boolean) {
  const L = HALL.x,
    a = (x: number) => (flip ? x : L - x),
    span = (p: number, q: number) => [Math.min(a(p), a(q)), Math.max(a(p), a(q))] as const,
    [s0, s1] = span(23.4, L),
    [h0, h1] = span(10, 23.4),
    [p0, p1] = span(0, 10),
    slit = (x: number, y: number): Hole => ({ c: a(x), w: 0.42, y, spring: y + 0.75, top: y + 1.05 });
  foot(w, 0, L);
  const cols = [30.2, 27.4, 24.6],
    odd = [28.8, 26];
  w.field(s0, s1, 0.16, 4.7, cols.map((x) => slit(x, 1.5)));
  w.field(s0, s1, 4.7, 7.2, odd.map((x) => slit(x, 5.4)));
  w.field(s0, s1, 7.2, 9.62, cols.map((x) => slit(x, 7.9)));
  w.field(h0, h1, 0.16, 5.6, [20.9, 16.7, 12.5].map((x) => ({ ...door(a(x)), top: 3.1, spring: 2.1 })));
  const deep = w.m.lod ? -0.02 : -1.3;
  for (const x of [20.9, 16.7, 12.5]) {
    const [q0, q1] = span(x - 1.9, x + 1.9);
    w.rect(q0, q1, 5.6, 11.4, deep, WINDOW, { uv: [0, 0, 2, 1.7], ao: 0.35, tint: 0x9a9a9a });
    if (!w.m.lod) for (const [e, s] of [[q0, 1], [q1, -1]]) {
      const c: V[] = [w.at(e, 5.6, s > 0 ? 0 : deep), w.at(e, 5.6, s > 0 ? deep : 0), w.at(e, 11.4, s > 0 ? deep : 0), w.at(e, 11.4, s > 0 ? 0 : deep)];
      w.m.poly(c, [0, 0, 0.6, 0, 0.6, 2.9, 0, 2.9], STONE, { tint: 0x8f887a, ao: 0.5 });
    }
    if (!w.m.lod) w.m.poly([w.at(q0, 5.6), w.at(q1, 5.6), w.at(q1, 5.6, deep), w.at(q0, 5.6, deep)], [0, 0, 1.7, 0, 1.7, 0.6, 0, 0.6], STONE, { tint: CREAM });
    if (!w.m.lod) w.m.poly([w.at(q0, 11.4, deep), w.at(q1, 11.4, deep), w.at(q1, 11.4), w.at(q0, 11.4)], [0, 0, 1.7, 0, 1.7, 0.6, 0, 0.6], STONE, { tint: CREAM, ao: 0.4 });
  }
  const posts = [23.4, 22.8, 19, 18.6, 14.8, 14.4, 10.6, 10];
  for (let i = 0; i < posts.length; i += 2) {
    const [q0, q1] = span(posts[i + 1], posts[i]);
    w.rect(q0, q1, 5.6, 11.4, 0, ASHLAR);
  }
  w.rect(h0, h1, 11.4, 11.85, 0, ASHLAR);
  w.band(h0, h1, 11.85, EAVE - 0.2, 0.03, CHECK);
  w.rect(p0, p1, 0.16, 9.62, 0, ASHLAR);
  crown(w, s0, s1);
  crown(w, p0, p1);
  eave(w, 0, L);
}
/** The high gate block of the front, with the door and the great window. */
function gate(m: Mesh) {
  const { z0, z1, x, back, top } = GATE,
    w = new Wall(m, x, z1, x, z0),
    L = z1 - z0,
    c = L / 2;
  foot(w, 0, L);
  w.field(0, L, 0.16, 5.1, [{ c, w: 1.5, y: 0.16, spring: 2.4, top: 3.7, deep: 0.7 }]);
  w.rect(0, L, 5.1, 6.4, 0, ASHLAR);
  if (m.lod < 2) {
    w.band(c - 1.9, c + 1.9, 5.2, 6.2, 0.03, SCROLL);
    for (const [y0, y1] of [[5.1, 5.2], [6.2, 6.3]]) w.rect(c - 2, c + 2, y0, y1, 0.05, STONE, { tint: CREAM });
    for (const a of [0.75, L - 0.75]) w.rect(a - 0.27, a + 0.27, 0.6, 11.9, 0.02, VINE, { uv: [0, 0, 1, 7] });
  }
  w.field(0, L, 6.4, 12.6, [{ c, w: 1.7, y: 6.9, spring: 9.6, top: 11.3, deep: 0.9 }]);
  w.rect(0, L, 12.6, 13, 0, ASHLAR);
  w.band(0, L, 13, top - 0.22, 0.03, CHECK);
  eave(w, 0, L, top);
  for (const n of [0, 1]) {
    const s = n ? new Wall(m, x, z0, back, z0) : new Wall(m, back, z1, x, z1),
      f0 = n ? 0 : s.len - (x - FRONT.x),
      f1 = n ? x - FRONT.x : s.len;
    foot(s, f0, f1);
    s.rect(f0, f1, 0.16, EAVE, 0, ASHLAR);
    s.rect(0, s.len, EAVE - 0.1, top - 0.2, 0.01, STONE, { tint: 0xf2ecdf });
    eave(s, 0, s.len, top);
  }
  m.lie([[back, top, z0], [back, top, z1], [x, top, z1], [x, top, z0]], SEAM, { tint: ROOF });
}
/** Sloping sheets from the eaves up to the storey under the dome, and the four broad ridges that run down from it. */
function roof(m: Mesh) {
  const { x0, x1, z0, z1, y } = LOFT,
    e = EAVE,
    i = EAVE + 0.9,
    H = HALL,
    F = FRONT,
    o = { tint: ROOF },
    t = { tint: ROOF, turn: true };
  m.lie([[0, e, 0], [x0, i, z0], [x1, i, z0], [H.x, e, 0]], SEAM, o);
  m.lie([[0, e, H.z], [H.x, e, H.z], [x1, i, z1], [x0, i, z1]], SEAM, o);
  m.lie([[0, e, 0], [0, e, H.z], [x0, i, z1], [x0, i, z0]], SEAM, t);
  m.lie([[F.x, e, F.z0], [x1, i, z0], [x1, i, z1], [F.x, e, F.z1]], SEAM, t);
  m.lie([[H.x, e, 0], [x1, i, z0], [H.x, e, F.z0]], SEAM, t);
  m.lie([[H.x, e, F.z0], [x1, i, z0], [F.x, e, F.z0]], SEAM, o);
  m.lie([[H.x, e, H.z], [H.x, e, F.z1], [x1, i, z1]], SEAM, t);
  m.lie([[H.x, e, F.z1], [F.x, e, F.z1], [x1, i, z1]], SEAM, o);
  /* ridges: a, b along the edge of the storey, then the narrower foot */
  const ridge = (p: V, q: V, r: V, s: V) => {
    m.lie([p, q, r, s], SEAM, { tint: ROOF, turn: Math.abs(p[0] - q[0]) < 0.1 });
    for (const [a, b] of [[s, p], [q, r]]) m.poly([[a[0], e, a[2]], [b[0], e, b[2]], b, a], [0, 0, 3, 0, 3, 1, 0, 1], STONE, { tint: CREAM });
    m.poly([[r[0], e, r[2]], [s[0], e, s[2]], s, r], [0, 0, 3, 0, 3, 1, 0, 1], STONE, { tint: CREAM });
  };
  const top = y - 0.05,
    low = GATE.top - 0.02;
  ridge([x1, top, 18], [x1, top, 32], [GATE.back + 0.1, low, GATE.z1], [GATE.back + 0.1, low, GATE.z0]);
  ridge([20.5, top, z0], [7.3, top, z0], [8.5, e + 0.5, 2.6], [19.3, e + 0.5, 2.6]);
  ridge([7.3, top, z1], [20.5, top, z1], [19.3, e + 0.5, H.z - 2.6], [8.5, e + 0.5, H.z - 2.6]);
}
/** The storey under the dome: at each corner a row of blue panes between fins. */
function loft(m: Mesh) {
  const { x0, x1, z0, z1, y } = LOFT,
    ring: [number, number, number, number, boolean][] = [
      [x1, z1, x1, z0, true],
      [x1, z0, x0, z0, true],
      [x0, z0, x0, z1, false],
      [x0, z1, x1, z1, true],
    ];
  for (const [a, b, c, d, glass] of ring) {
    const w = new Wall(m, a, b, c, d),
      n = 9,
      run = 6.2;
    w.rect(0, w.len, EAVE + 0.2, y - 0.2, 0, STONE, { tint: CREAM });
    if (glass)
      for (const s of [0.35, w.len - run - 0.35]) {
        w.rect(s, s + run, EAVE + 1.05, y - 0.35, 0.02, PANE, { uv: [0, 0, n, 1], tint: 0xffffff });
        if (m.lod < 2) for (let i = 0; i <= n; i++) w.slab(s + (run * i) / n - 0.05, s + (run * i) / n + 0.05, EAVE + 0.95, y - 0.2, 0, m.lod ? 0.1 : 0.22, STONE, { tint: CREAM });
      }
    w.slab(-0.4, w.len + 0.4, y - 0.2, y + 0.05, -0.5, 0.42, STONE, { tint: 0xc9c1b0 });
  }
  /* from the square to the ring of the dome */ const seg = m.lod === 2 ? 16 : 32,
    R = DOME.r + 0.55,
    cx = DOME.x,
    cz = DOME.z,
    hx = (x1 - x0) / 2,
    hz = (z1 - z0) / 2,
    edge = (i: number): V => {
      const a = ((i + 0.5) / seg) * Math.PI * 2,
        s = Math.sin(a),
        c = Math.cos(a),
        k = Math.min(hx / Math.max(1e-6, Math.abs(s)), hz / Math.max(1e-6, Math.abs(c)));
      return [cx + s * k, y + 0.05, cz + c * k];
    },
    inn = (i: number): V => {
      const a = ((i + 0.5) / seg) * Math.PI * 2;
      return [cx + Math.sin(a) * R, DOME.y - 0.35, cz + Math.cos(a) * R];
    };
  m.lie([[x0, y + 0.04, z0], [x0, y + 0.04, z1], [x1, y + 0.04, z1], [x1, y + 0.04, z0]], SEAM, { tint: ROOF });
  for (let i = 0; i < seg; i++) m.lie([edge(i), edge(i + 1), inn(i + 1), inn(i)], SEAM, { tint: ROOF });
}
function dome(m: Mesh) {
  const { x, z, r, y, h } = DOME,
    n = [18, 11, 7][m.lod],
    seg = [72, 40, 24][m.lod],
    p: number[] = [];
  m.turned(x, z, [r + 0.55, y - 0.4, r + 0.5, y - 0.1, r + 0.1, y + 0.02], seg, STONE, { tint: 0xd8b79c });
  for (let i = 0; i <= n; i++) {
    const a = ((i / n) * Math.PI) / 2;
    p.push(i === n ? 0 : r * Math.cos(a) ** 0.96, y + h * (0.94 * Math.sin(a) + 0.06 * (i / n)));
  }
  m.turned(x, z, p, seg, ART.DOME, { round: 12 });
  const t = y + h;
  if (m.lod < 2) {
    m.turned(x, z, [0.75, t - 0.15, 0.62, t + 0.1, 0.32, t + 0.75, 0.3, t + 0.8], 12, STONE, { tint: 0xc8a064 });
    m.turned(x, z, [0.12, t + 0.8, 0.12, t + 1.1, 0.34, t + 1.35, 0.36, t + 1.55, 0.14, t + 1.95, 0.05, t + 2.2, 0, t + 2.9], 10, STONE, { tint: 0xb9b6ac });
  } else m.turned(x, z, [0.6, t - 0.1, 0.3, t + 0.8, 0, t + 2.6], 5, STONE, { tint: 0xc8a064 });
}
function minaret(m: Mesh) {
  const { x, z, r, balcony: b, arches: a, shaft: s, top, ball } = MINARET,
    seg = [28, 16, 8][m.lod],
    oct = { a0: Math.PI / 8 },
    stone = { tint: CREAM };
  m.turned(x, z, [r + 0.12, EAVE - 0.3, r + 0.12, EAVE + 0.8, r, EAVE + 0.9, r - 0.06, b], seg, ASHLAR, { round: 5 });
  m.turned(x, z, [r - 0.06, b - 0.05, r + 0.35, b + 0.35, r + 0.4, b + 0.5, r + 0.85, b + 0.75, r + 0.95, b + 0.8, r + 0.95, a, 0, a], 8, STONE, { ...stone, ...oct });
  /* eight pointed openings over the balcony */ const R = 2.42,
    p = (i: number): [number, number] => {
      const g = Math.PI / 8 - (i * Math.PI) / 4;
      return [x + Math.sin(g) * R, z + Math.cos(g) * R];
    };
  for (let i = 0; i < 8; i++) {
    const [q, w] = [p(i), p(i + 1)],
      f = new Wall(m, w[0], w[1], q[0], q[1]),
      L = f.len,
      c = L / 2;
    if (m.lod === 2) {
      f.rect(0, L, s - 1.2, s, 0, STONE, { tint: TURQUOISE });
      f.rect(0, 0.3, a, s - 1.2, 0, STONE, stone);
      f.rect(L - 0.3, L, a, s - 1.2, 0, STONE, stone);
      continue;
    }
    /* both sides of the frame, for one looks through */ for (const back of [false, true]) {
      const g = back ? new Wall(m, q[0], q[1], w[0], w[1]) : f,
        d = back ? 0.26 : 0,
        o = { ...stone, ao: back ? 0.6 : 1 },
        n = 6,
        half = c - 0.3,
        y0 = s - 2.9,
        y1 = s - 1.25;
      g.rect(0, 0.3, a, s, d, STONE, o);
      g.rect(L - 0.3, L, a, s, d, STONE, o);
      for (let k = 0; k < n; k++) {
        const u = (j: number) => -Math.cos((j / n) * Math.PI) * half,
          h = (j: number) => y0 + (y1 - y0) * (1 - Math.abs(u(j) / half)) ** 0.7;
        g.m.poly([g.at(c + u(k), h(k), d), g.at(c + u(k + 1), h(k + 1), d), g.at(c + u(k + 1), s, d), g.at(c + u(k), s, d)], [0, 0, 0.2, 0, 0.2, 0.5, 0, 0.5], STONE, o);
      }
      if (!back) g.rect(0.34, L - 0.34, s - 1.05, s - 0.2, 0.03, ROSE, { uv: [0, 0.25, 2, 0.75] });
    }
    f.slab(0.05, L - 0.05, a + 0.85, a + 0.92, -0.1, -0.04, STONE, { tint: 0x55544f });
  }
  m.turned(x, z, [R + 0.12, s - 0.02, R + 0.32, s + 0.1, R + 0.32, s + 0.28, 1.5, s + 0.34], 8, STONE, { ...stone, ...oct });
  m.turned(x, z, [0, s - 0.03, R, s - 0.03], 8, STONE, { ...stone, ...oct, ao: 0.5 });
  m.turned(x, z, [1.52, s + 0.3, 1.46, top - 0.1, 1.56, top], seg, ASHLAR, { round: 4 });
  const g: number[] = [1.2, top],
    n = [10, 7, 4][m.lod];
  for (let i = 1; i <= n; i++) {
    const t = -0.95 + (i / n) * (Math.PI / 2 + 0.95);
    g.push(i === n ? 0 : 1.78 * Math.cos(t), ball + 1.78 * Math.sin(t));
  }
  m.turned(x, z, g, seg, STONE, { tint: TURQUOISE });
  m.turned(x, z, [0.07, ball + 1.7, 0.05, ball + 2.4, 0.16, ball + 2.55, 0.05, ball + 2.7, 0, ball + 3], 6, STONE, { tint: 0xb9b6ac });
}
/** Hall, front, roofs, dome and minaret. */
export function mosque(lod: Lod) {
  const m = new Mesh(lod),
    F = FRONT,
    H = HALL;
  const left = new Wall(m, F.x, F.z1, F.x, GATE.z1),
    right = new Wall(m, F.x, GATE.z0, F.x, F.z0);
  for (const w of [left, right]) {
    bays(w, 0, w.len, 3, { strips: true });
    eave(w, 0, w.len);
  }
  pipe(left, 0.55);
  pipe(right, right.len - 0.55);
  const ends: [number, number, number, number, number][] = [
    [H.x, F.z1, F.x, F.z1, 2],
    [F.x, F.z0, H.x, F.z0, 2],
    [H.x, H.z, H.x, F.z1, 1],
    [H.x, F.z0, H.x, 0, 1],
  ];
  for (const [a, b, c, d, n] of ends) {
    const w = new Wall(m, a, b, c, d);
    bays(w, 0, w.len, n);
    eave(w, 0, w.len);
  }
  side(new Wall(m, 0, H.z, H.x, H.z), true);
  side(new Wall(m, H.x, 0, 0, 0), false);
  const west = new Wall(m, 0, 0, 0, H.z);
  bays(west, 0, H.z, 9, { doors: false });
  eave(west, 0, H.z);
  gate(m);
  roof(m);
  loft(m);
  dome(m);
  minaret(m);
  return m;
}
/** Corners of the triangles of a plain outline. */
export function ears(p: V[]) {
  const l = p.map((_, i) => i),
    out: V[][] = [],
    side = (a: V, b: V, c: V) => (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
  for (let guard = 0; l.length > 2 && guard < 999; guard++)
    for (let i = 0; i < l.length; i++) {
      const [a, b, c] = [l[(i + l.length - 1) % l.length], l[i], l[(i + 1) % l.length]].map((q) => p[q]);
      if (side(a, b, c) >= 0 || l.some((q) => ![a, b, c].includes(p[q]) && side(a, b, p[q]) < 0 && side(b, c, p[q]) < 0 && side(c, a, p[q]) < 0)) continue;
      out.push([a, b, c]);
      l.splice(i, 1);
      break;
    }
  return out;
}
export const corner = (i: number): [number, number] => {
  const n = COURT.length / 2,
    q = ((i % n) + n) % n;
  return [COURT[q * 2], COURT[q * 2 + 1]];
};
/** Niche after niche along the streets, plain walls elsewhere, the paved court between them. */
export function court(lod: Lod) {
  const m = new Mesh(lod),
    n = COURT.length / 2,
    p = Array.from({ length: n }, (_, i): V => [corner(i)[0], 0, corner(i)[1]]),
    top = 1.75,
    low = -1.6,
    T = 0.45;
  for (const t of ears(p.slice().reverse())) m.lie(t, PAVE);
  for (let i = 0; i < n; i++) {
    const a = corner(i),
      b = corner(i + 1),
      niches = i >= ARCADE[0] && i < ARCADE[1],
      /* the outline runs with the clock as seen from above: outside lies to its left */ w = new Wall(m, b[0], b[1], a[0], a[1]),
      parts: [number, number][] = [];
    const cut = (DOOR.z - b[1]) / (a[1] - b[1]);
    if (niches && cut > 0 && cut < 1 && a[0] > 60) {
      const c = cut * w.len;
      parts.push([0, c - DOOR.half], [c + DOOR.half, w.len]);
      doorway(w, c);
    } else parts.push([0, w.len]);
    for (const [q0, q1] of parts) {
      if (q1 - q0 < 0.05) continue;
      const k = Math.max(1, Math.round((q1 - q0) / 1.3)),
        s = (q1 - q0) / k;
      if (niches && lod < 2)
        for (let j = 0; j < k; j++) {
          const c = q0 + s * (j + 0.5),
            hole: Hole = { c, w: s * 0.4, y: low + 1.05, spring: 0.55, top: 1.2, deep: 0.3, back: NICHE };
          w.field(c - s / 2, c + s / 2, low, top - 0.18, [hole], STONE, { tint: 0xd8cfbd });
        }
      else w.rect(q0, q1, low, top - 0.18, 0, STONE, { tint: niches ? 0xb3b4a6 : 0xcfc4ae });
      const b = new Wall(m, a[0], a[1], w.at(0, 0)[0], w.at(0, 0)[2]);
      b.rect(w.len - q1, w.len - q0, 0, top - 0.18, T, STONE, { tint: 0xd8cfbd });
      w.slab(q0, q1, top - 0.18, top, -T - 0.06, 0.07, STONE, { tint: 0xc9c1b0 });
    }
  }
  return m;
}
/** The round-arched gate to the street, its two iron leaves shut. */
function doorway(w: Wall, c: number) {
  const { m } = w,
    h = DOOR.half,
    r = h - 0.1,
    y = 3.1,
    n = m.lod === 2 ? 6 : 14,
    o = { tint: 0xd5ccb9 };
  for (const s of [-1, 1]) w.slab(Math.min(c + s * r, c + s * (r + 0.7)), Math.max(c + s * r, c + s * (r + 0.7)), -1.6, y, -0.8, 0.15, STONE, o);
  for (let i = 0; i < n; i++) {
    const q = (j: number, R: number, d: number) => {
        const a = Math.PI - (j / n) * Math.PI;
        return w.at(c + Math.cos(a) * R, y + Math.sin(a) * R, d);
      },
      R = r + 0.7,
      f = (p: V[]) => m.poly(p, [0, 0, 0.3, 0, 0.3, 0.35, 0, 0.35], STONE, o);
    f([q(i, r, 0.15), q(i + 1, r, 0.15), q(i + 1, R, 0.15), q(i, R, 0.15)]);
    f([q(i + 1, r, -0.8), q(i, r, -0.8), q(i, R, -0.8), q(i + 1, R, -0.8)]);
    f([q(i, R, 0.15), q(i + 1, R, 0.15), q(i + 1, R, -0.8), q(i, R, -0.8)]);
    f([q(i, r, -0.8), q(i + 1, r, -0.8), q(i + 1, r, 0.15), q(i, r, 0.15)]);
  }
  for (const s of [-1, 1]) leaf(m, w, s > 0 ? c + 0.02 : c - r, s > 0 ? c + r : c - 0.02, 0.03, y + 0.05, -0.35, 0x2f5a48);
  for (let i = 0; i < 4; i++) w.slab(c - h + 0.1, c + h - 0.1, -1.6, -0.16 * i, -0.5, 0.1 + 0.36 * (i + 1), STONE, { tint: 0xbdb3a0 });
}
