/** Azim Tower: plan.ts. Seen from the roundabout: a round nose of blue glass with a white A between two white wings. */
import { slab } from '../../../brick/bits';
import { mix, prism, type Face, type Hole, type Mesh, type P, type Skin, type V } from '../../../brick/mesh';
import { letters } from '../kit';
import { AZIM, HEDGE } from './plan';
import { balcony, belt, eaves, far, glazed, hut, lining, railing, roundFront, roundGlass, shops, span, tanks, wall, type Wall } from './parts';
const { G, C, N, r, foot, H } = AZIM,
  LOW = 8.9,
  ST = 3.7,
  /** first floor of the tower proper, metres a storey, how many */ T = { y: H.podium, st: (H.wings - H.podium) / 15, n: 15 },
  W: Skin = 'clad';
/** Ground floor of glass, then three ribbons. */
function podiumWall(m: Mesh, F: Wall) {
  m.seed += 7;
  const L = F.len,
    n = Math.max(1, Math.round(L / 9.5)),
    w = (L - 1.1) / n,
    y0 = G + LOW,
    holes: Hole[] = [];
  for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) holes.push(span(0.55 + i * w + 0.12, 0.55 + (i + 1) * w - 0.12, y0 + 0.15 + k * ST, 2.3));
  m.sheet(F, 0, L, G - 2.5, G, { skin: 'slate', foot: G - 1 });
  shops(m, F, G, y0 - G - 0.9, W, W, 'tealpane', 6);
  if (m.lod < 3) slab(m, F, 0.3, L - 0.3, G + 4.3, G + 4.9, 0, 0.16, W, false);
  glazed(m, F, y0 - 1, H.podium + 0.7, G, W, holes, 'tealpane', 1.6, 1.2);
}
/** A long side: glass strip near the nose, then flats with a recess of balconies, two dark floors on top. */
function longSide(m: Mesh, F: Wall, near: 'left' | 'right') {
  m.seed += 11;
  const L = F.len,
    at = (a: number) => (near === 'left' ? a : L - a),
    hole = (a0: number, a1: number, y: number, h: number) => (near === 'left' ? span(a0, a1, y, h) : span(L - a1, L - a0, y, h)),
    y = (k: number) => T.y + k * T.st,
    top = T.n - 2,
    strips = Array.from({ length: T.n }, (_, k) => hole(0.9, 9.4, y(k) + 0.95, 2.45)),
    wins: [number, number][] = [],
    bays: [number, number][] = [];
  /* pairs, singles, the recess, a wide one, singles, as on the road side; the longer wing says it again */
  for (let a = 10.6; a + 24 < L + 1.5; a += 24.4) {
    for (const [p, w] of [[0.3, 1.5], [2, 1.5], [4.9, 1.4], [8, 1.4], [14.3, 2.2], [18, 1.3], [20.4, 1.3], [22.6, 1.3]] as const) if (a + p + w < L - 0.5) wins.push([a + p, a + p + w]);
    bays.push([a + 10.4, a + 13.2]);
  }
  for (let a = wins.at(-1)![1] + 1.2; a + 1.3 < L - 0.6; a += 2.6) wins.push([a, a + 1.3]);
  const Y = H.wings - 0.5,
    cut = at(10.2),
    [u0, u1] = near === 'left' ? [10.2, L - 0.8] : [0.8, L - 10.2];
  if (m.lod > 2) {
    m.sheet(F, 0, L, T.y, Y, { skin: W, foot: G });
    for (let k = 0; k < T.n; k++) {
      far(m, F, Math.min(at(0.9), at(9.4)), Math.max(at(0.9), at(9.4)), y(k) + 0.95, 2.45, 5, 'tealpane');
      if (k < top) far(m, F, u0, u1, y(k) + 1.25, 0.95, Math.round((u1 - u0) / 2.6), 'home');
    }
  } else {
    const part = (a0: number, a1: number, holes: Hole[], skin: Skin) =>
      glazedPart(m, F, a0, a1, T.y, Y, skin, holes);
    part(Math.min(at(0), cut), Math.max(at(0), cut), strips, W);
    m.sheet(F, Math.min(cut, at(L)), Math.max(cut, at(L)), T.y, Y, {
      skin: 'white',
      foot: G,
      holes: Array.from({ length: top }, (_, k) => [
        ...wins.map(([a, b]): Hole => ({ ...hole(a, b, y(k) + 1.05, 1.55), deep: 0.14, back: 'home', shade: 0.95 })),
        ...bays.map(([a, b]): Hole => ({ ...hole(a, b, y(k) + 0.1, 3.3), deep: 1.3, back: 'home', door: m.lod < 2, shade: 0.7 })),
      ]).flat(),
    });
    for (const [a, b] of bays) for (let k = 0; k < top; k++) railing(m, F, Math.min(at(a), at(b)), Math.max(at(a), at(b)), y(k) + 0.1, 0.04, 1.05);
  }
  glazedTop(m, F, u0, u1, y(top) + 0.35);
  slab(m, F, Math.min(at(L), at(L - 0.8)), Math.max(at(L), at(L - 0.8)), T.y, Y, 0, 0.18, W);
  if (m.lod < 3) slab(m, F, Math.min(cut, at(9.9)), Math.max(cut, at(9.9)), T.y, Y, 0, 0.12, W);
}
/** Two floors of dark glass under the edge of the roof, a white band between them. */
function glazedTop(m: Mesh, F: Wall, a0: number, a1: number, y: number) {
  const h = (H.wings - 0.6 - y) / 2,
    o = m.seed % 40,
    n = Math.round((a1 - a0) / 1.5);
  for (const k of [0, 1]) m.quad([F(a0, y + k * h, 0.08), F(a1, y + k * h, 0.08), F(a1, y + (k + 1) * h - 0.35, 0.08), F(a0, y + (k + 1) * h - 0.35, 0.08)], [o, 0, o + n, 0, o + n, 2, o, 2], 'tealpane');
  if (m.lod < 2) for (const k of [0, 1]) slab(m, F, a0, a1, y + (k + 1) * h - 0.35, y + (k + 1) * h, 0, 0.2, W, false);
}
/** Like glazed(), on a piece of a wall. */
function glazedPart(m: Mesh, F: Wall, a0: number, a1: number, y0: number, y1: number, skin: Skin, holes: Hole[]) {
  const g: Face = (a, y, d) => F(a + a0, y, d);
  glazed(m, Object.assign(g, { len: a1 - a0 }), y0, y1, G, skin, holes.map((h) => ({ ...h, a: h.a - a0 })), 'tealpane', 1.45, 1.25, 0.18);
}
/** Backs and the court between the wings. */
function plain(m: Mesh, F: Wall, o: { balconies?: boolean } = {}) {
  m.seed += 5;
  const L = F.len,
    gap = 3.3,
    n = Math.max(1, Math.floor((L - 1) / gap)),
    a0 = (L - (n - 1) * gap) / 2,
    Y = H.wings - 0.5,
    y = (k: number) => T.y + k * T.st;
  if (m.lod > 2) {
    m.sheet(F, 0, L, T.y, Y, { skin: 'white', foot: G });
    for (let k = 0; k < T.n; k++) far(m, F, 0.8, L - 0.8, y(k) + 1.25, 0.95, n, 'home');
    return;
  }
  m.sheet(F, 0, L, T.y, Y, { skin: 'white', foot: G, holes: Array.from({ length: T.n * n }, (_, q): Hole => ({ a: a0 + (q % n) * gap, y: y(Math.floor(q / n)) + 1.05, w: 0.75, h: 1.55, deep: 0.14, back: 'home', shade: 0.95 })) });
  if (o.balconies) for (let k = 0; k < T.n - 1; k++) balcony(m, F, L * 0.3, L * 0.7, y(k), 1.3, 'white', null);
}
/** The narrow face of a wing beside the nose: one window a storey. */
function beside(m: Mesh, F: Wall) {
  m.seed += 3;
  glazed(m, F, T.y, H.wings - 0.5, G, W, Array.from({ length: T.n }, (_, k) => span(F.len * 0.19, F.len * 0.83, T.y + k * T.st + 0.85, 2.75)), 'tealpane', 1.3, 1.25, 0.18);
}
function noseLow(m: Mesh) {
  const F = roundFront(C, N, foot),
    e = 1.44,
    y0 = G + LOW,
    at: Face = (a, y, d) => F(a / foot, y, d);
  for (const [d, h] of [[3.4, 0.28], [2.9, 0.14]] as const) belt(m, F, foot, -e, e, G - 2.5, G - h, -3, d, 'slab');
  belt(m, F, foot, -e, e, G - 2.5, G, -3, 2.4, 'slab');
  roundGlass(m, F, foot, -e, e, G, y0 - 0.9, 'tealpane', 2.2, 2.5, -0.7);
  belt(m, F, foot, -e, e, y0 - 1.1, y0 + 0.9, -0.8, 0.35, W);
  for (let k = 0; k < 3; k++) {
    const y = y0 + k * ST;
    roundGlass(m, F, foot, -e, e, y + 0.9, y + ST, 'tealpane', 1.6, 1.35, -0.2);
    belt(m, F, foot, -e, e, y + ST - (k < 2 ? 0.45 : 0.5), y + ST + (k < 2 ? 0.9 : 0.75), -0.3, 0.12, W);
  }
  /* columns, the dark portal with its lintel */
  if (m.lod < 3) for (const g of [-1.3, -0.98, -0.66, 0.66, 0.98, 1.3]) slab(m, at, g * foot - 0.35, g * foot + 0.35, G - 0.1, y0 - 1, -0.6, 0.1, W);
  for (const s of [-1, 1]) slab(m, at, s * 4.3 - 1, s * 4.3 + 1, G, y0 - 1.1, -0.6, 1.5, 'slate');
  slab(m, at, -5.3, 5.3, y0 - 1.9, y0 - 1.1, -0.6, 1.5, 'slate');
  letters(m, at, 'AZIM TOWER', -5.9, y0 - 0.75, 1.4, { d: 0.5, hue: 'amber', stroke: 0.2 });
}
function noseHigh(m: Mesh) {
  const F = roundFront(C, N, r),
    e = Math.PI / 2,
    y0 = T.y,
    y1 = H.crown,
    low = H.wings - 4.2,
    k = (y: number) => (y - y0) / (y1 - y0),
    inner = (y: number) => mix(0.86, 0.17, k(y)),
    outer = (y: number) => mix(0.98, 0.26, k(y)),
    leg = (s: number, y: number, yy: number) => {
      const q = (g: number, h: number, d: number): V => F(s * g, h, d),
        l: [V, V, V, V] = [q(inner(y), y, 0.5), q(outer(y), y, 0.5), q(outer(yy), yy, 0.5), q(inner(yy), yy, 0.5)],
        w = (outer(y) - inner(y)) * r;
      m.quad(s > 0 ? l : [l[1], l[0], l[3], l[2]], s > 0 ? [0, y, w, y, w, yy, 0, yy] : [w, y, 0, y, 0, yy, w, yy], W);
      if (m.lod > 1) return;
      for (const [f, side] of [[inner, -1], [outer, 1]] as const) {
        const c: [V, V, V, V] = [q(f(y), y, 0), q(f(y), y, 0.5), q(f(yy), yy, 0.5), q(f(yy), yy, 0)];
        m.quad(side * s > 0 ? [c[1], c[0], c[3], c[2]] : c, [0, y, 0.5, y, 0.5, yy, 0, yy], W, 0.8);
      }
    };
  /* glass from wing to wing, then what lies on it */
  roundGlass(m, F, r, -e, e, y0, low, 'tealpane', 1.25, T.st / 3);
  const steps = m.lod > 2 ? 4 : 15;
  for (let n = 0; n < steps; n++) for (const s of [-1, 1]) leg(s, mix(y0, y1, n / steps), mix(y0, y1, (n + 1) / steps));
  for (let n = 0; n < T.n; n++) {
    const y = y0 + n * T.st;
    belt(m, F, r, -inner(y), inner(y), y - 0.35, y + 0.75, 0, n ? 0.95 : 0.6, 'slate');
  }
  for (const s of [-1, 1]) belt(m, F, r, s * 1.57, s * 1.49, y0, low, 0, 0.3, W);
  /* the crown, open where the legs meet: slats there */
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [-e, -inner(low)] : [inner(low), e];
    belt(m, F, r, a, b, low, y1, 0, 0.3, W);
  }
  lining(m, F, r, -e, e, H.wings, y1, -0.3, W);
  belt(m, F, r, -e, e, y1 - 0.02, y1, -0.3, 0.3, W);
  for (let n = 0; n < 5; n++) belt(m, F, r, -inner(y1), inner(y1), low + 0.5 + n * 1.35, low + 1 + n * 1.35, 0, 0.5, 'slate');
  const rib: Face = (a, y, d) => F(a / r, y, d);
  slab(m, rib, -0.45, 0.45, y0 - 0.6, y1, 0, 1.25, 'slate');
  slab(m, rib, -0.25, 0.25, y1, H.mast, 0.2, 0.9, 'slate');
  if (m.lod < 2) for (const s of [-1, 1]) for (const h of [-0.9, 0]) belt(m, F, r, s * (s < 0 ? 1.5 : 0.3), s * (s < 0 ? 0.3 : 1.5), y1 - 1.7 + h, y1 - 1.62 + h, 0.7, 0.76, 'tin');
  /* its roof, and the back of the crown towards the wings */
  const disc: P[] = [];
  for (let n = 0; n <= 14; n++) {
    const v = F(-e + (n / 14) * Math.PI, 0, -0.3);
    disc.push([v[0], v[2]]);
  }
  m.flat(disc, H.wings + 0.1, 'cement');
  m.sheet(wall(disc[14], disc[0]), 0, 2 * (r - 0.3), H.wings - 0.5, H.wings + 1.4, { skin: W });
}
export function azim(m: Mesh) {
  const [Wc, S, E, M, Nc] = AZIM.podium,
    t = AZIM.tower;
  for (const [a, b] of [[Wc, S], [S, E], [E, M], [M, Nc]] as [P, P][]) podiumWall(m, wall(a, b));
  /* beside the nose the podium's front stands on one line */
  const f = wall(Nc, Wc),
    half = Math.sqrt(foot ** 2 - 2 ** 2);
  for (const s of [0, 1]) {
    const g: Face = (a, y, d) => f(a + s * (f.len / 2 + half - 1.3), y, d);
    podiumWall(m, Object.assign(g, { len: f.len / 2 - half + 1.3 }));
  }
  noseLow(m);
  m.flat([Wc, S, E, M, Nc], H.podium, 'cement');
  const around: P[] = [];
  for (let n = 0; n <= 12; n++) {
    const v = roundFront(C, N, foot)(-1.5 + n / 4, 0, 0);
    around.push([v[0], v[2]]);
  }
  m.flat(around, H.podium + 0.01, 'cement');
  longSide(m, wall(t[0], t[1]), 'left');
  plain(m, wall(t[1], t[2]), { balconies: true });
  for (const i of [2, 3, 4]) plain(m, wall(t[i], t[i + 1]));
  plain(m, wall(t[5], t[6]), { balconies: true });
  longSide(m, wall(t[6], t[7]), 'right');
  const front = wall(t[7], t[0]),
    side = (front.len - 2 * r) / 2;
  for (const s of [0, 1]) {
    const g: Face = (a, y, d) => front(a + s * (front.len - side), y, d);
    beside(m, Object.assign(g, { len: side }));
  }
  noseHigh(m);
  prism(m, t, { y0: H.wings - 0.5, roof: H.wings, top: H.wings + 1.1, skin: W, roofSkin: 'cement' });
  for (const i of [0, 1, 5, 6]) eaves(m, wall(t[i], t[i + 1]), H.wings + 1.1);
  /* roofs: a guess */
  const road = wall(t[0], t[1]),
    back = wall(t[6], t[7]);
  hut(m, road, 12, 19, -11, -5, H.wings, 3.4, 'white');
  hut(m, back, 14, 22, -11, -4.5, H.wings, 3.4, 'white');
  hut(m, back, 30, 34, -10, -5, H.wings, 2.6, 'white');
  tanks(m, H.wings, [[24, -7], [26.4, -7], [24, -9.4]].map(([a, d]) => road(a, 0, d)).map((v) => [v[0], v[2]]));
  if (m.lod < 3) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) hut(m, wall(S, E), 12 + i * 8, 17 + i * 8, -7 - j * 5.5, -4.5 - j * 5.5, H.podium, 1.1, 'mint', 'mint');
  sign(m);
}
/** The black stone with the name and the low round wall beside it, facing the roundabout. */
function sign(m: Mesh) {
  const S = AZIM.sign,
    y = 4.5,
    F = S.face(-1.6, 0, 1.6, 0);
  hut(m, F, 0, 3.2, -0.45, 0, y - 0.6, 4.1, 'slate', 'slate');
  letters(m, F, 'AZIM', 0.55, y + 2.35, 0.62, { d: 0.05, hue: 'amber', stroke: 0.2 });
  letters(m, F, 'TOWER', 0.45, y + 1.35, 0.55, { d: 0.05, hue: 'amber', stroke: 0.2 });
  for (let i = 0; i < 6; i++) hut(m, F, 3.2 + i * 0.85, 4.05 + i * 0.85, -0.5 - i * i * 0.035, -0.1 - i * i * 0.035, y - 0.6, 2.2, 'cement', 'slab');
  if (m.lod < 3)
    for (const l of HEDGE)
      for (let i = 1; i < l.length; i++) {
        const E = wall(l[i - 1], l[i]);
        hut(m, E, 0, E.len, -0.35, 0.35, 4.1, 1.15, 'hedge', 'hedge');
      }
}
