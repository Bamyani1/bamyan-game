/** Russian culture centre and the flats round it: plan.ts. Pure: runs in the worker. */
import { lathe, slab } from '../../../brick/bits';
import { Mesh, plane, prism, type Built, type Hole, type Lod, type P, type V } from '../../../brick/mesh';
import { Frame, gable, glass, hip, lamp, letters, rows, sides, slope, type Side } from '../kit';
import { FLATS, GREY, GROUND, HOUSE as H, MID as AT, PITCH, SHED, VILLA, WALL } from './plan';
export { GROUND };
export const MID = AT;
export const BLOCKS = ['house', 'yard', 'north', 'west', 'east'] as const;
const G = GROUND,
  ST = 3.2,
  EAVE = G + 9.9;
/** White wall with wide windows, a green belt on every floor. */
function wall(m: Mesh, f: Frame, u0: number, v0: number, u1: number, v1: number, n: number, top: number, gap = 3.6, holes?: Hole[]) {
  const F = plane(f.p(u0, v0), f.p(u1, v1)),
    L = F.len;
  m.seed += 7;
  m.sheet(F, 0, L, G - 2.5, top, { skin: 'white', foot: G, holes: holes ?? rows(m, L, { y: G + 0.3, storey: ST, n, gap, w: 1.05, h: 1.6 }) });
  if (m.lod > 1) return F;
  for (let k = 1; k <= n; k++) slab(m, F, 0, L, G + 0.3 + k * ST - 0.16, G + 0.3 + k * ST + 0.06, 0, 0.07, 'leaf', false);
  slab(m, F, 0, L, G - 1, G + 0.35, 0, 0.08, 'block', false);
  return F;
}
/** Does c lie on the side a wall from a to b looks to? */
const left = (a: V, b: V, c: V) => -(b[2] - a[2]) * (c[0] - a[0]) + (b[0] - a[0]) * (c[2] - a[2]) > 0;
/** A steep little gable over the eave, its ridge running back into the roof; v outwards. */
function hood(m: Mesh, f: Frame, u: number, v: number, out: -1 | 1, w: number, h: number, back: number, y: number) {
  const q = (a: number, b: number, e: number): V => f.q(u + a, v + b * out, e);
  for (const s of [-1, 1]) slope(m, q(s * w, 0.5, y), q(s * w, -back * 0.55, y + 0.5), q(0, -back, y + h), q(0, 0.5, y + h), 'leaf', 'leaf');
  const [a, b, c] = [q(-w * 0.86, 0.15, y), q(w * 0.86, 0.15, y), q(0, 0.15, y + h * 0.9)];
  const face: [V, V, V, V] = left(a, b, q(0, 1, y)) ? [a, b, c, c] : [b, a, c, c];
  m.quad(face, [0, 0, 1, 0, 0.5, 1, 0.5, 1], 'white');
  if (m.lod < 2) {
    const p = (s: number): P => f.p(u + s * w, v + 0.17 * out),
      F = left(a, b, q(0, 1, y)) ? plane(p(-1), p(1)) : plane(p(1), p(-1));
    glass(m, F, w - 0.32, w + 0.32, y + 0.25, y + h * 0.5, 'pane', 1, 2, 0.02);
  }
}
/** The same with its ridge along u, on the long sides of the lower roofs. */
const turned = (f: Frame): Frame => ({ q: (a: number, b: number, y: number) => f.q(b, a, y), p: (a: number, b: number) => f.p(b, a) }) as never;
function house(m: Mesh) {
  const T = turned(H),
    cross = (v0: number, v1: number) => {
      const top = EAVE + 1;
      wall(m, H, 23.9, v0, -17.4, v0, 3, top);
      wall(m, H, -17.4, v1, 23.9, v1, 3, top);
      wall(m, H, -17.4, v0, -17.4, v1, 3, top);
      wall(m, H, 23.9, v1, 23.9, v0, 3, top);
      gable(m, H, -17.4, 23.9, v0, v1, top, (v1 - v0) * 0.24, 0.6, 'leaf', 'white');
      const n = m.lod > 2 ? 0 : 8;
      for (let i = 0; i < n; i++) for (const s of [-1, 1] as const) hood(m, H, -14.5 + i * 4.95, s < 0 ? v0 : v1, s, 1.05, 2, 3.4, top + 0.1);
    },
    link = (v0: number, v1: number, u0: number, u1: number, end: boolean) => {
      wall(m, H, u0, v0, u0, v1, 3, EAVE);
      wall(m, H, u1, v1, u1, v0, 3, EAVE);
      if (end) wall(m, H, u0, v1, u1, v1, 3, EAVE);
      gable(m, T, v0 - 0.5, v1, u0, u1, EAVE, 2.8, 0.7, 'leaf', end ? 'white' : null, [false, end]);
      const n = m.lod > 2 ? 0 : Math.round((v1 - v0 - 3) / 5);
      for (let i = 0; i < n; i++) for (const s of [-1, 1] as const) hood(m, T, v0 + 3.2 + i * ((v1 - v0 - 5) / Math.max(1, n - 1)), s < 0 ? u0 : u1, s, 1.7, 3.1, 6.2, EAVE - 0.1);
    };
  cross(-44.6, -25.2);
  link(-25.2, -1.1, -13.2, 20, false);
  cross(-1.1, 19.9);
  link(19.9, 51.1, -13.2, 9.6, true);
  /* the way in on the road's side: a glazed hall under a green roof on white posts */
  const F = plane(H.p(20, -6), H.p(20, -20.5));
  glass(m, F, 0.5, 14, G + 0.2, G + 6.4, 'greenpane', 1.5, 3.1, 0.12);
  slab(m, F, 2.5, 12, G + 4, G + 4.35, 0, 4.4, 'leaf');
  slab(m, F, 2, 12.5, G - 0.4, G + 0.16, 0, 5, 'tile');
  slab(m, F, 1.6, 12.9, G - 0.6, G - 0.08, 0, 5.4, 'tile');
  for (const a of [3, 11.5]) for (const d of [4, 0.5]) lathe(m, [F(a, 0, d)[0], F(a, 0, d)[2]], G, [[0.17, 0], [0.17, 4]], 'white', m.lod > 1 ? 4 : 10);
  letters(m, F, 'RUSSIAN CULTURE CENTRE', 0.35, G + 6.75, 0.78, { d: 0.14, hue: 'green', stroke: 0.15 });
}
function yard(m: Mesh) {
  /* the small house behind with its hipped roof, the grey block */
  const v = VILLA,
    top = G + 9.2;
  for (const [a, b, c, d] of [[12.5, -8.5, -12.5, -8.5], [-12.5, 8.5, 12.5, 8.5], [-12.5, -8.5, -12.5, 8.5], [12.5, 8.5, 12.5, -8.5]]) wall(m, v, a, b, c, d, 2, top, 4);
  hip(m, v, -12.5, 12.5, -8.5, 8.5, top, 4.4, 0.8, 'leaf');
  prism(m, GREY, { y0: G - 2, roof: G + 8.6, top: G + 9.3, skin: 'cement', roofSkin: 'cement', foot: G, holes: (_, L) => rows(m, L, { y: G, storey: 3, n: 3, gap: 3.8, w: 0.9, h: 1.4 }) });
  /* long open shed with a green roof */
  const s = SHED.map(([x, z]): V => [x, G + 4, z]);
  for (const [a, b, c, d] of [[0, 1, 4, 5], [1, 2, 3, 4]]) slope(m, [s[a][0], G + 4.5, s[a][2]], [s[b][0], G + 4.5, s[b][2]], [s[c][0], G + 3.4, s[c][2]], [s[d][0], G + 3.4, s[d][2]], 'leaf', 'tin');
  for (const [a, b] of [[0, 1], [1, 2]]) {
    const F = plane(SHED[b], SHED[a]);
    m.sheet(F, 0, F.len, G - 1, G + 4.5, { skin: 'render', foot: G });
    const B = plane(SHED[a], SHED[b]);
    m.sheet((x, y, d) => B(x, y, d + 0.02), 0, B.len, G - 1, G + 4.5, { skin: 'render', foot: G });
  }
  for (const [a, b] of [[5, 4], [4, 3]]) for (let i = 0; i < 6; i++) {
    const t = (i + 0.3) / 6,
      p: P = [SHED[a][0] + (SHED[b][0] - SHED[a][0]) * t, SHED[a][1] + (SHED[b][1] - SHED[a][1]) * t];
    lathe(m, p, G - 0.5, [[0.08, 0], [0.08, 4]], 'white', m.lod > 1 ? 3 : 7);
  }
  /* sports pitch: pink border, pale field */
  m.flat(PITCH.box(-8.2, 8.2, -14.6, 14.6), 17.16, 'pink', 1, 0.546);
  m.flat(PITCH.box(-6.4, 6.4, -12.6, 12.6), 17.17, 'limed', 1, 0.546);
  for (const s2 of [-1, 1]) {
    const F = PITCH.face(-1.5, s2 * 12.4, 1.5, s2 * 12.4);
    for (const a of [0, 2.95]) slab(m, F, a, a + 0.06, 17.1, 19.2, -0.03, 0.03, 'white');
    slab(m, F, 0, 3, 19.14, 19.2, -0.03, 0.03, 'white');
  }
  /* concrete wall along the road with the bent green screen on white ribs; between the second and third corner the gate */
  for (let i = 0; i + 1 < WALL.length; i++) {
    const [A, B] = [WALL[i], WALL[i + 1]],
      F = plane(B, A),
      R = plane(A, B),
      L = F.len;
    if (i === 1) {
      for (const a of [0, L]) slab(m, F, a - 0.45, a + 0.45, G - 1.2, G + 3.4, -0.45, 0.45, 'panel');
      m.sheet(F, 0.45, L - 0.45, G - 1.3, G + 2.9, { skin: 'leaf', foot: G });
      m.sheet(R, 0.45, L - 0.45, G - 1.3, G + 2.9, { skin: 'leaf', foot: G });
      continue;
    }
    m.sheet((a, h, d) => F(a, h, d + 0.15), 0, L, G - 2.2, G + 2.6, { skin: 'panel', foot: G - 0.4 });
    m.sheet((a, h, d) => R(a, h, d + 0.15), 0, L, G - 2.2, G + 2.6, { skin: 'panel', foot: G - 0.4 });
    slab(m, F, 0, L, G + 2.6, G + 2.68, -0.2, 0.2, 'panel');
    const arc = (t: number): [number, number] => [G + 2.68 + Math.sin(t * 1.35) * 1.75, 0.1 - (1 - Math.cos(t * 1.35)) * 1.5],
      n = m.lod > 1 ? 2 : 4;
    for (let k = 0; k < n; k++) {
      const [[y0, d0], [y1, d1]] = [arc(k / n), arc((k + 1) / n)];
      m.quad([F(0, y0, d0), F(L, y0, d0), F(L, y1, d1), F(0, y1, d1)], [0, y0, L, y0, L, y1, 0, y1], 'teal');
      m.quad([F(L, y0, d0 - 0.02), F(0, y0, d0 - 0.02), F(0, y1, d1 - 0.02), F(L, y1, d1 - 0.02)], [L, y0, 0, y0, 0, y1, L, y1], 'teal', 0.8);
      if (m.lod < 2) for (let a = 1; a < L; a += 2.5) m.quad([F(a - 0.06, y0, d0 + 0.03), F(a + 0.06, y0, d0 + 0.03), F(a + 0.06, y1, d1 + 0.03), F(a - 0.06, y1, d1 + 0.03)], [0, 0, 0.1, 0, 0.1, 1, 0, 1], 'white');
    }
  }
  for (const [x, z] of [[1858, 1584], [1847, 1607], [1835, 1628], [1816, 1636], [1790, 1545]] as P[]) lamp(m, [x, z], G, 4);
}
/** Ten floors of flats: a stair house every four bays, balconies beside it, shops at the foot towards the road. */
function flats(m: Mesh, from: number, pts: P[], skip: (s: Side) => boolean) {
  const g = from,
    top = G + 32,
    ST2 = 3.06,
    first = top - 1.2 - 10 * ST2;
  for (const F of sides(pts)) {
    if (skip(F)) continue;
    m.seed += 23;
    const L = F.len,
      n = Math.max(2, Math.round(L / 3.7)),
      w = L / n,
      stair = (i: number) => i % 6 === 3 && n > 5,
      shops = F.n[0] > 0.8;
    m.sheet(F, 0, L, g - 2.5, top, {
      skin: 'render',
      foot: g,
      holes: [
        ...rows(m, L, { y: first, storey: ST2, n: 10, gap: w, w: 0.9, h: 1.45, edge: w / 2, skip: (i, k) => (m.lod < 3 && stair(i)) || (shops && k === 0) }),
        ...(m.lod < 3 ? Array.from({ length: n }, (_, i) => i).filter(stair).flatMap((i) => (m.lod > 1 ? [{ a: (i + 0.5) * w, y: first + 3, w: 0.62, h: 25, deep: 0.1, back: 'greenpane' as const, shade: 0.8 }] : Array.from({ length: 10 }, (_, k): Hole => ({ a: (i + 0.5) * w, y: first + k * ST2 + (k ? -0.4 : 0.1), w: k ? 0.62 : 0.9, h: k ? 1.5 : 2.2, deep: 0.18, back: k ? 'pane' : 'dark', shade: 0.9 })))) : []),
      ],
    });
    if (m.lod > 2) continue;
    if (shops) {
      glass(m, F, 0.6, L - 0.6, g, g + 3, 'bluepane', 1.8, 3, 0.05);
      slab(m, F, 0, L, g + 3, g + 3.7, 0, 0.5, 'zinc');
    }
    slab(m, F, 0, L, top - 0.9, top - 0.6, 0, 0.3, 'white', false);
    for (let i = 0; i < n; i++) {
      if (stair(i)) {
        for (const a of [i * w + 0.2, (i + 1) * w - 0.5]) slab(m, F, a, a + 0.3, g, top - 0.9, 0, 0.28, 'white');
        continue;
      }
      /* balconies two and two: in the far level one strip stands for the whole stack */ if (i % 6 === 0 || i % 6 === 5) continue;
      const [a, b] = [i * w + 0.12, (i + 1) * w - 0.12];
      for (let k = 1; k < 10; k++) {
        const y = first + k * ST2;
        if (m.lod > 1) {
          slab(m, F, a, b, y - 0.1, y + 0.95, 0.9, 1, (i + k) % 7 === 2 ? 'faded' : 'limed');
          continue;
        }
        slab(m, F, a, b, y - 0.14, y, 0, 1.15, 'cement');
        slab(m, F, a, b, y, y + 0.95, 1.05, 1.15, (i + k) % 7 === 2 ? 'faded' : 'limed');
        for (const e of [a, b - 0.08]) slab(m, F, e, e + 0.08, y, y + 0.95, 0, 1.1, 'limed');
      }
    }
  }
  prism(m, pts, { y0: top - 0.5, roof: top - 0.6, top, skin: 'render', roofSkin: 'white' });
}
/** Stair houses, tanks and dishes in two rows along a bar of the block. */
function onRoof(m: Mesh, A: P, B: P, w: number) {
  const l = Math.hypot(B[0] - A[0], B[1] - A[1]),
    f = new Frame(A, Math.atan2(B[1] - A[1], B[0] - A[0])),
    y = G + 31.3;
  for (let u = 8; u < l - 4; u += 13.5) for (const v of [-w, w]) {
    prism(m, f.box(u - 1.9, u + 1.9, v - 1.6, v + 1.6), { y0: y, roof: y + 2.9, skin: 'white', roofSkin: 'cement' });
    if (m.lod < 3) lathe(m, f.p(u + 4.5, v * 0.6), y, [[0.75, 0], [0.75, 1.5], [0, 1.7]], 'azure', m.lod > 1 ? 5 : 10);
  }
}
/** The three bars, cut where their inner corners are. */
const [e0, e1, ne, nw, w0, w1, iw, ie] = FLATS,
  cutW: P = [1717.9, 1506.2];
const north = (m: Mesh) => {
  flats(m, 15.9, [ie, [1877, 1503.1], nw, cutW, iw], (s) => s.len < 26);
  onRoof(m, [1735, 1506], [1872, 1515], 5);
};
const west = (m: Mesh) => {
  flats(m, 16.9, [cutW, w0, w1, iw], (s) => Math.abs(s.n[1] + 0.5) < 0.6 && s.len < 25.5 && s.A[1] < 1530 && s.B[1] < 1530);
  onRoof(m, [1727, 1514], [1697, 1568], 4.5);
};
const east = (m: Mesh) => {
  flats(m, 15.2, [[1877, 1503.1], ie, e0, e1, ne], (s) => s.n[0] < -0.5 && s.A[1] < 1528 && s.B[1] < 1528);
  onRoof(m, [1888.5, 1508], [1886, 1557], 5);
};
const PARTS = { house, yard, north, west, east };
export function build(b: (typeof BLOCKS)[number], lod: Lod): Built {
  const m = new Mesh(lod, MID);
  m.cap = 'white';
  PARTS[b](m);
  return m.data();
}
