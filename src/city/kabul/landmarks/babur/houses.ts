/** The houses of Babur's Gardens: the pavilion over the promenade, the Queen's palace round its court, the brick inn at the street, the bath, two sheds. */
import { bow, every, plane, prism, stair, type Face, type Hole, type Mesh, type P, type Skin } from '../../../brick/mesh';
import { band, block, floor, grow, hipped, leaf, turned } from './kit';
import { INN, INNER, level, lower, PALACE, PAVILION, type Q } from './plan';
/** Slim columns with arches between them along a face; the first and last stand at the ends. */
function arcade(m: Mesh, F: Face, a0: number, a1: number, n: number, y: number, spring: number, top: number, skin: Skin, o: { r: number; thick: number; square?: boolean; rise?: number }) {
  const pitch = (a1 - a0) / n,
    w = pitch / 2 - o.r;
  for (let i = 0; i <= n; i++) {
    const a = a0 + i * pitch,
      p = F(a, 0, -o.thick / 2);
    if (m.lod > 2 && i % 2) continue;
    if (o.square) block(m, p[0] - o.r, p[0] + o.r, p[2] - o.r, p[2] + o.r, y, spring, skin);
    else turned(m, p[0], p[2], y, m.lod ? [[o.r, 0], [o.r, spring - y]] : [[o.r * 1.9, 0], [o.r * 1.9, 0.16], [o.r, 0.2], [o.r * 0.85, spring - y - 0.1], [o.r * 1.35, spring - y]], skin, [10, 6, 4, 3][m.lod]);
  }
  if (m.lod > 2) return m.sheet(F, a0, a1, top - 0.5, top, { skin });
  const rise = o.rise ?? Math.min(w, top - spring - 0.2),
    G: Face = (a, y2, d) => F(a, y2, -d - o.thick),
    k = [10, 6, 4, 2][m.lod];
  for (let i = 0; i < n; i++) {
    const c = a0 + (i + 0.5) * pitch;
    for (let j = -1; j <= k; j++) {
      const [p, q] = j < 0 ? [c - pitch / 2, c - w] : j === k ? [c + w, c + pitch / 2] : [c - w * Math.cos((j / k) * Math.PI), c - w * Math.cos(((j + 1) / k) * Math.PI)],
        lo = (a: number) => (Math.abs(a - c) > w - 1e-3 ? spring : spring + rise * bow((a - c) / w)),
        [yp, yq] = j < 0 || j === k ? [spring, spring] : [lo(p), lo(q)];
      m.quad([F(p, yp, 0), F(q, yq, 0), F(q, top, 0), F(p, top, 0)], [p, yp, q, yq, q, top, p, top], skin);
      m.quad([G(q, yq, 0), G(p, yp, 0), G(p, top, 0), G(q, top, 0)], [q, yq, p, yp, p, top, q, top], skin, 0.85);
      if (m.lod < 2) m.quad([F(p, yp, -o.thick), F(q, yq, -o.thick), F(q, yq, 0), F(p, yp, 0)], [p, 0, q, 0, q, o.thick, p, o.thick], skin, 0.6);
    }
  }
}
/** A railing of thin bars in one colour. */
function bars(m: Mesh, F: Face, a0: number, a1: number, y: number, h: number, skin: Skin, cross = false) {
  if (m.lod > 2) return;
  const bar = (a: number, b: number, c: number, d: number, t: number) => {
    /* from (a, b) to (c, d), t thick */ const l = Math.hypot(c - a, d - b),
      [x, z] = [(-(d - b) / l) * t, ((c - a) / l) * t];
    for (const s of [0.02, -0.02])
      m.quad(
        s > 0 ? [F(a - x, b - z, s), F(c - x, d - z, s), F(c + x, d + z, s), F(a + x, b + z, s)] : [F(c - x, d - z, s), F(a - x, b - z, s), F(a + x, b + z, s), F(c + x, d + z, s)],
        [0, 0, l, 0, l, t, 0, t],
        skin,
      );
  };
  bar(a0, y + h, a1, y + h, 0.04);
  if (m.lod > 1) {
    m.quad([F(a0, y, 0), F(a1, y, 0), F(a1, y + 0.05, 0), F(a0, y + 0.05, 0)], [0, 0, 1, 0, 1, 1, 0, 1], skin);
    return;
  }
  bar(a0, y + 0.1, a1, y + 0.1, 0.03);
  const n = Math.max(1, Math.round((a1 - a0) / (m.lod ? 0.8 : cross ? 0.55 : 0.16)));
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    bar(a, y, a, y + h, i % 5 ? 0.012 : 0.025);
    if (cross && i < n) bar(a, y + (i % 2 ? h : 0.1), a + (a1 - a0) / n, y + (i % 2 ? 0.1 : h), 0.02);
  }
}
export function pavilion(m: Mesh) {
  const { s0, s1, v0, v1 } = PAVILION,
    y0 = lower(240, 0),
    y = 39.32,
    eave = y + 3.95,
    t = 0.35,
    d = 3,
    p: Q[] = [[s0, v0], [s1, v0], [s1, v1], [s0, v1]],
    c: P[] = [[s0 + d, v0 + d], [s1 - d, v0 + d], [s1 - d, v1 - d], [s0 + d, v1 - d]];
  /* cellar towards the garden */ const W = plane([s0, v0], [s0, v1]),
    n = 11,
    pitch = W.len / n;
  m.seed += 9;
  m.sheet(W, 0, W.len, y0 - 0.5, y, {
    skin: 'cream',
    foot: y0,
    holes: Array.from({ length: n }, (_, i) => ({ a: (i + 0.5) * pitch, y: y0 + (i === 5 ? 0.06 : 0.75), w: i === 5 ? 0.55 : 0.48, h: i === 5 ? 2.05 : 1.3, deep: 0.18, back: i === 5 ? ('white' as const) : i % 4 === 3 ? ('wood' as const) : ('glass' as const) })),
  });
  if (m.lod < 2) for (let i = 0; i <= n; i++) band(m, W, Math.max(0, i * pitch - 0.16), Math.min(W.len, i * pitch + 0.16), y0, y, 0.09, 'white');
  block(m, s0, s1, v0, v1, y0 - 0.8, y, 'cream', 'slab', 'w');
  band(m, W, -0.1, W.len + 0.1, y - 0.14, y + 0.02, 0.12, 'white');
  /* rooms */ prism(m, c, {
    y0: y,
    roof: eave,
    skin: 'white',
    holes: (e) =>
      e.len < 1
        ? []
        : every(e.len, 2.95, (a) => ({ a, y: y + 0.05, w: 0.72, h: 1.9, rise: 0.72, deep: 0.16, back: 'glass' }), 1.6),
  });
  /* arches all round */ const sides: [P, P, number][] = [[[s0, v0], [s0, v1], 11], [[s0, v1], [s1, v1], 7], [[s1, v1], [s1, v0], 11], [[s1, v0], [s0, v0], 7]];
  for (const [i, [A, B, k]] of sides.entries()) {
    const F = plane(A, B, -0.05);
    arcade(m, F, t / 2, F.len - t / 2, k, y, y + 2.15, eave, 'white', { r: 0.16, thick: t, square: false });
    if (i !== 2) bars(m, plane(A, B, -0.2), 0.2, F.len - 0.2, y, 0.9, 'red');
    else for (const [a, b] of [[0.2, F.len / 2 - 1.5], [F.len / 2 + 1.5, F.len - 0.2]]) bars(m, plane(A, B, -0.2), a, b, y, 0.9, 'red');
  }
  hipped(m, p, eave, 0.95, 9.2, 2.5, 'blush', 'white');
  /* a small window in the roof */ if (m.lod < 3) block(m, s0 + 5, s0 + 6.6, -1.2, 1.2, eave + 0.8, eave + 2.35, 'red', 'tin');
}
/** Blind arches in rows on a plastered face; some hold a window. */
interface Row {
  y: number;
  h: number;
  rise: number;
  w: number;
  pitch: number;
  win?: (i: number) => boolean;
  /** width of the window in it, as a share */ wide?: number;
}
function front(m: Mesh, A: Q, B: Q, y0: (s: number, v: number) => number, y1: number, rows: Row[], skin: Skin, skip: [number, number][] = [], out = 0) {
  const F = plane(A as P, B as P, out),
    holes: Hole[] = [],
    glass: Hole[] = [];
  for (const r of rows) {
    let i = 0;
    for (const h of every(F.len, r.pitch, (a) => ({ a, y: r.y, w: r.w, h: r.h, rise: r.rise, deep: 0.1, back: skin }))) {
      const q = F(h.a, 0, 0),
        g = y0(q[0], q[2]) + 0.35,
        k = i++;
      if (skip.some(([a, b]) => h.a + h.w > a && h.a - h.w < b)) continue;
      const lost = Math.max(0, g - h.y);
      if (h.h - lost < 0.5) continue;
      const u = { ...h, y: h.y + lost, h: h.h - lost };
      holes.push(u);
      if (r.win?.(k)) glass.push({ a: h.a, y: h.y + Math.max(lost, 0.35) + 0.15, w: r.w * (r.wide ?? 0.52), h: h.h - Math.max(lost, 0.35) - 0.25, rise: r.rise * 0.5 });
    }
  }
  m.seed += 5;
  m.sheet(F, 0, F.len, 0, y1, { skin, holes: m.lod < 3 ? holes : [], base: (a) => { const q = F(a, 0, 0.1); return y0(q[0], q[2]) - 0.7; }, foot: Math.min(y0(A[0], A[1]), y0(B[0], B[1])) + 0.5, lid: y1 + 2 });
  for (const h of glass) {
    if (m.lod < 2) leaf(m, F, { ...h, y: h.y - 0.07, w: h.w + 0.07, h: h.h + 0.07 }, -0.085, 'wood');
    leaf(m, F, h, m.lod < 2 ? -0.07 : 0.01, 'glass');
  }
  return F;
}
export function palace(m: Mesh) {
  const eave = 48.2,
    up = 44,
    yard = 40.7,
    [a, b, c, d, e, f, g, h, i, j] = PALACE,
    ground = (s: number, v: number) => (v < 84 ? Math.min(44, level(s, v - 1.5)) : 39),
    hill = (s: number, v: number) => level(s + 1, v + (v > 150 ? 1 : 0)),
    high: Row = { y: up + 0.35, h: 2.3, rise: 0.75, w: 0.85, pitch: 2.65, win: (k) => k % 3 === 1 },
    low: Row = { y: yard - 0.3, h: 2.2, rise: 0.7, w: 0.85, pitch: 2.65, win: (k) => k % 5 === 3 };
  const inA: Q = [276.4, 75.16],
    inJ: Q = [273.9, 94.5];
  /* north front with its white gate, 23 to 29 m from the corner */ const N = front(m, b, inA, ground, eave, [high, low], 'plaster', [[21.8, 29.6]]);
  front(m, inA, a, ground, up, [low], 'plaster');
  const gate = { a: 25.7, y: ground(298, 78) + 0.05, w: 1.35, h: 2.1, rise: 1.2 };
  {
    const G: Face = (x, y, q) => N(x, y, q + 0.55),
      base = gate.y - 0.8;
    m.sheet(G, 22, 29.4, base, eave + 0.7, { skin: 'white', holes: [{ ...gate, deep: 0.5, back: 'wood' }], foot: gate.y });
    for (const [x, y] of [[22, 1], [29.4, -1]]) {
      const p = [N(x, 0, y > 0 ? 0 : 0.55), N(x, 0, y > 0 ? 0.55 : 0)];
      const S = plane([p[0][0], p[0][2]], [p[1][0], p[1][2]]);
      m.sheet(S, 0, S.len, base, eave + 0.7, { skin: 'white' });
    }
    if (m.lod < 3) {
      band(m, G, 21.8, 29.6, eave + 0.1, eave + 0.7, 0.18, 'white');
      band(m, G, 21.6, 29.8, eave + 0.7, eave + 0.95, 0.35, 'tin');
      for (const x of [22.2, 23.1, 28, 28.9]) band(m, G, x - 0.09, x + 0.29, gate.y, eave, 0.1, 'white');
    }
  }
  front(m, c, b, hill, eave, [high], 'plaster');
  front(m, d, c, hill, eave, [high], 'plaster');
  front(m, e, d, hill, eave, [high], 'plaster');
  front(m, f, e, hill, eave, [high, low], 'plaster');
  const two: Row = { ...high, win: (k) => k % 2 === 1 };
  front(m, g, f, () => 39, eave, [{ ...two, pitch: 2.4 }, { ...low, pitch: 2.4 }], 'plaster');
  /* west end of the north wing: a balcony over a dark door, the room behind it */ const w = front(m, a, j, () => 39.6, up, [low], 'plaster', [[6, 13.4]]);
  if (m.lod < 3) {
    leaf(m, w, { a: 9.7, y: 39.2, w: 1.5, h: 2.5, rise: 0.85 }, 0.03, 'white');
    leaf(m, w, { a: 9.7, y: 39.2, w: 1.25, h: 2.4, rise: 0.7 }, 0.05, 'wood');
  }
  front(m, inA, inJ, () => up - 0.5, eave, [two], 'plaster');
  m.flat([a, inA, inJ, j] as P[], up, 'flag');
  if (m.lod < 3) {
    for (const [A, B] of [[a, j], [inA, a], [j, inJ]]) {
      const F = plane(A as P, B as P);
      band(m, F, 0, F.len, up + 0.72, up + 0.88, 0.1, 'plaster');
      band(m, F, 0, F.len, up - 0.1, up + 0.1, 0.14, 'plaster');
      if (m.lod < 2) for (let x = 0.2; x < F.len; x += 0.42) {
        const p = F(x, 0, -0.1);
        turned(m, p[0], p[2], up, [[0.1, 0.1], [0.06, 0.25], [0.12, 0.45], [0.06, 0.65], [0.1, 0.74]], 'plaster', 5);
      }
      m.sheet(plane(B as P, A as P, 0.2), 0, F.len, up + 0.72, up + 0.88, { skin: 'plaster' });
    }
  }
  /* round the court: arches with stone behind below, a veranda on slim columns above */ const deep = 3.1,
    white: Row = { y: up + 0.1, h: 1.95, rise: 0.8, w: 0.78, pitch: 3.15, win: () => true, wide: 0.78 };
  const court: [Q, Q, number][] = [
    /* south wing */ [g, h, 1],
    /* east wing */ [h, i, 1],
    /* north wing */ [i, j, 0.62],
  ];
  const back = grow(PALACE, -deep),
    [, , , , , , bg, bh, bi, bj] = back;
  for (const [k, [A, B, part]] of court.entries()) {
    const F = plane(B as P, A as P),
      L = F.len,
      /* the north wing has no veranda at its west end */ at = (t: number): Q => [F(t, 0, 0)[0], F(t, 0, 0)[2]],
      len = L * part,
      from = k === 2 ? L - len : k === 0 ? 7 : 0,
      to = L;
    /* below */ const n = Math.round((to - from) / 3);
    m.sheet(F, from, to, yard - 0.6, up, {
      skin: 'plaster',
      foot: yard,
      holes: m.lod < 3 ? Array.from({ length: n }, (_, q) => ({ a: from + ((q + 0.5) * (to - from)) / n, y: yard + 0.1, w: 1.05, h: 1.5, rise: 0.6, deep: 0.35, back: q % 4 === 2 ? ('glass' as const) : ('rubble' as const) })) : [],
    });
    if (from > 0) front(m, at(0), at(from), () => yard, eave, [{ ...two, pitch: 2.4 }, { ...low, pitch: 2.4 }], 'plaster');
    const [p, q] = [[bg, bh], [bh, bi], [bi, bj]][k],
      I = plane(q as P, p as P),
      /* the same stretch on the wall behind */ off = (t: number) => {
        const z = F(t, 0, 0),
          o = I(0, 0, 0),
          l = I(1, 0, 0);
        return Math.max(0, Math.min(I.len, (z[0] - o[0]) * (l[0] - o[0]) + (z[2] - o[2]) * (l[2] - o[2])));
      },
      [x0, x1] = [off(from), off(to)],
      P0 = I(x0, 0, 0),
      P1 = I(x1, 0, 0);
    front(m, [P0[0], P0[2]], [P1[0], P1[2]], () => up - 0.5, eave, [white], 'white');
    if (from > 0) {
      const z = at(from),
        S = plane(k === 0 ? (z as P) : [P0[0], P0[2]], k === 0 ? [P0[0], P0[2]] : (z as P));
      m.sheet(S, 0, S.len, up - 0.2, eave, { skin: 'white' });
      m.sheet((t, y, q2) => S(S.len - t, y, -q2 - 0.02), 0, S.len, up - 0.2, eave, { skin: 'white' });
    }
    const z0 = at(from),
      z1 = at(to);
    m.flat([z0, z1, [P1[0], P1[2]], [P0[0], P0[2]]] as P[], up, 'flag', 0.85);
    arcade(m, plane(z0 as P, z1 as P), 0.15, to - from - 0.15, Math.round((to - from) / 2.6), up, up + 2.55, eave, 'tin', { r: 0.085, thick: 0.1 });
    bars(m, plane(z0 as P, z1 as P, -0.12), 0.2, to - from - 0.2, up, 0.92, 'iron');
    band(m, plane(z0 as P, z1 as P), 0, to - from, up - 0.16, up + 0.02, 0.1, 'flag');
  }
  /* stairs from the court to the veranda */ {
    const F = plane(i as P, h as P),
      p = F(20, 0, 4.6),
      q = F(20, 0, 0);
    stair(m, [p[0], p[2]], [q[0], q[2]], 3, yard + 0.02, up, { skin: 'flag', side: 'dry', foot: yard - 0.3 });
  }
  hipped(m, [inA, b, c, d, e, f, g, h, i, inJ], eave, 0.9, 8, 2.35, 'tin');
  /* the pierced wall between court and promenade */ const A: Q = j,
    B: Q = g,
    F = plane(A as P, B as P),
    n = 16,
    pitch = F.len / n,
    top = yard + 2.5,
    windows = Array.from({ length: n }, (_, k) => (k + 0.5) * pitch);
  const pierced = (G: Face, len: number, flip: boolean) => {
    m.sheet(G, 0, len, flip ? yard - 0.5 : 38.4, top, { skin: 'plaster', foot: flip ? yard : 39, holes: windows.map((x) => ({ a: x, y: yard + 0.55, w: 0.5, h: 0.75, rise: 0.75, deep: flip ? 0.02 : 0.55, foil: 5, back: null })) });
    if (m.lod < 2)
      for (let k = 0; k <= n; k++) band(m, G, Math.max(0, k * pitch - 0.24), Math.min(len, k * pitch + 0.24), flip ? yard : 39, top, 0.1, 'plaster');
    if (m.lod < 2) band(m, G, 0, len, top - 0.3, top, 0.1, 'plaster');
  };
  pierced(F, F.len, false);
  pierced(plane(B as P, A as P, 0.55), F.len, true);
  for (const G of [F, plane(B as P, A as P, 0.55)]) {
    m.quad([G(0, top, 0.25), G(F.len, top, 0.25), G(F.len, top + 0.35, -0.275), G(0, top + 0.35, -0.275)], [0, 0, F.len, 0, F.len, 0.6, 0, 0.6], 'tin');
  }
  const S = plane(A as P, B as P);
  m.flat([S(0, 0, -0.5), S(F.len, 0, -0.5), S(F.len, 0, -5), S(0, 0, -5)].map((q) => [q[0], q[2]]) as P[], yard + 0.05, 'earth');
}
/** Two storeys of brick arches round a court; the way from the street leads through the middle of the west wing. */
export function inn(m: Mesh) {
  const y = 17.6,
    top = y + 7,
    way: Hole = { a: 0, y: y - 0.1, w: 1.7, h: 2.5, rise: 1.3, deep: 1, back: null, door: true };
  const [o0, o1, o2, o3] = INN,
    [i0, i1, i2, i3] = INNER,
    /* outer faces: south, west, north */ outer: [Q, Q][] = [[o2, o1], [o3, o2], [o0, o3]];
  for (const [k, [A, B]] of outer.entries()) {
    const F = plane(A as P, B as P),
      mid = F.len / 2,
      holes = every(F.len, 4.1, (a) => ({ a, y: y + 1, w: 1.15, h: 3.3, rise: 0.9, deep: 0.25, back: 'brick' as const }));
    m.seed += 5;
    m.sheet(F, 0, F.len, y - 1.6, top + 0.5, { skin: 'brick', foot: y, holes: k === 1 ? [...holes.filter((h) => Math.abs(h.a - mid) > 3.2), { ...way, a: mid, deep: 11.3 }] : holes });
    if (k === 1 && m.lod < 2) {
      for (const e of [-2.4, 2.1]) band(m, F, mid + e, mid + e + 0.3, y - 0.3, y + 5.2, 0.15, 'brick');
      band(m, F, mid - 2.6, mid + 2.6, y + 5.2, y + 5.5, 0.2, 'coping');
    }
  }
  const wings: [Q, Q, number][] = [[i1, i2, 9], [i2, i3, 8], [i3, i0, 9]];
  for (const [k, [A, B]] of wings.entries()) {
    const F = plane(A as P, B as P),
      L = F.len,
      n = 8,
      pitch = L / n,
      bays = Array.from({ length: n }, (_, q) => (q + 0.5) * pitch),
      /* the tunnel lies in the middle of the outer face */ door = k === 1 ? L / 2 : -99;
    m.seed += 3;
    m.sheet(F, 0, L, y - 0.3, top + 0.5, {
      skin: 'brick',
      foot: y,
      holes: bays.flatMap((a): Hole[] => {
        const up: Hole = { a, y: y + 3.75, w: 1.62, h: 1.55, rise: 1.15, deep: 1.5, back: 'brick' };
        return Math.abs(a - door) < pitch * 0.9 ? [] : [{ a, y: y + 0.05, w: 1.62, h: 1.6, rise: 1.15, deep: 1.5, back: 'brick' }, up];
      }).concat(k === 1 ? [{ ...way, a: door, deep: 0.02 }] : []),
    });
    if (m.lod < 3)
      for (const a of bays) {
        if (Math.abs(a - door) < pitch * 0.9) continue;
        const I: Face = (p, q, d) => F(p, q, d - 1.5);
        for (const f of [y + 0.05, y + 3.75]) {
          if (m.lod < 2) leaf(m, I, { a, y: f, w: 0.62, h: 1.75, rise: 0.3 }, 0.03, 'orange');
          leaf(m, I, { a, y: f + 0.08, w: 0.5, h: 1.62, rise: 0.25 }, 0.05, 'glass');
        }
        bars(m, F, a - 1.62, a + 1.62, y + 3.75, 0.85, 'red', true);
        if (m.lod < 2) {
          for (const e of [-1, 1]) band(m, F, a + (e * pitch) / 2 - 0.16, a + (e * pitch) / 2 + 0.16, y, top + 0.2, 0.07, 'brick');
          band(m, F, a - pitch / 2, a + pitch / 2, y + 3.25, y + 3.4, 0.07, 'coping');
        }
      }
    band(m, F, 0, L, top + 0.4, top + 0.52, 0.12, 'coping');
  }
  /* roofs with their low walls */ for (const q of [[i1, o1, o2, i2], [i2, o2, o3, i3], [i3, o3, o0, i0]]) m.flat(q as P[], top, 'pave');
  if (m.lod < 3) for (const [A, B] of [...outer.map(([a, b]) => [b, a] as [Q, Q])]) {
    const F = plane(A as P, B as P, 0.35);
    m.sheet(F, 0, F.len, top, top + 0.5, { skin: 'brick' });
    m.quad([F(0, top + 0.5, 0), F(F.len, top + 0.5, 0), F(F.len, top + 0.5, -0.35), F(0, top + 0.5, -0.35)], [0, 0, F.len, 0, F.len, 0.35, 0, 0.35], 'coping');
  }
  for (const [A, B] of [[o1, i1], [i0, o0]] as [Q, Q][]) {
    const F = plane(A as P, B as P);
    m.sheet(F, 0, F.len, y - 0.3, top + 0.5, { skin: 'brick', foot: y, holes: [{ a: F.len / 2, y: y + 0.6, w: 1.1, h: 3.2, rise: 0.9, deep: 0.3, back: 'brick' }] });
  }
  /* towards the garden: a lower wall with three gates */ const lid = y + 4.3,
    G = plane([-33.9, 10.9], [-33.5, -22]),
    H = plane([-34.7, -22], [-35.1, 10.9]),
    L = G.len;
  for (const [T, flip] of [[G, false], [H, true]] as [Face, boolean][]) {
    const holes: Hole[] = [4.4, L / 2, L - 4.4].map((a) => ({ a, y: y - 0.05, w: 1.5, h: 2, rise: 1.05, deep: flip ? 0.02 : 1.2, back: null, door: true })),
      blind = [8.3, 12, L - 12, L - 8.3].map((a) => ({ a, y: y + 0.7, w: 0.9, h: 1.6, rise: 0.7, deep: 0.3, back: 'brick' as const }));
    m.seed += 3;
    m.sheet(T, 0, L, y - 0.4, lid, { skin: 'brick', foot: y, holes: [...holes, ...blind] });
    band(m, T, 0, L, lid - 0.12, lid + 0.05, 0.1, 'coping');
  }
  /* its two ends, and what lies open between it and the south wing */ for (const E of [plane([-35.1, 10.9], [-33.9, 10.9]), plane([-33.5, -22], [-34.7, -22])]) m.sheet(E, 0, E.len, y - 0.4, lid + 0.05, { skin: 'brick', foot: y });
  block(m, -35.5, -35.05, 10.2, 10.9, y - 0.4, lid + 0.05, 'brick', 'coping');
  m.flat([[-33.9, 10.9], [-33.5, -22], [-34.7, -22], [-35.1, 10.9]], lid + 0.05, 'pave');
}
/** The swimming court: a low house with a shed roof, a pool with a pale rim. */
export function bath(m: Mesh) {
  const y = 17.7;
  prism(m, [[-80.7, 53.8], [-41.5, 54.7], [-41.6, 61.1], [-72.6, 60.5], [-72.7, 64.7], [-81, 64.6]], {
    y0: y - 0.8,
    roof: y + 3.5,
    top: y + 3.85,
    skin: 'mud',
    roofSkin: 'tin',
    holes: (e) => (e.len > 6 ? every(e.len, 3.4, (a) => ({ a, y: y + 0.95, w: 0.62, h: 1.35, rise: 0.25, deep: 0.16, back: 'glass' })) : []),
  });
  const [s0, s1, v0, v1] = [-62.9, -47.7, 99.1, 133.4];
  for (const [a, b, c, d] of [[s0 - 0.6, s0, v0 - 0.6, v1 + 0.6], [s1, s1 + 0.6, v0 - 0.6, v1 + 0.6], [s0, s1, v0 - 0.6, v0], [s0, s1, v1, v1 + 0.6]]) block(m, a, b, c, d, y - 0.4, y + 0.14, 'white', 'slab');
  floor(m, s0, s1, v0, v1, y - 0.28, 'blue', 0.7);
  /* the brick house and the shed between inn and bath */ prism(m, [[-81, 18.6], [-63.2, 18.9], [-63.6, 33.2], [-81.6, 32.8]], { y0: y - 0.8, roof: y + 3.6, top: y + 4, skin: 'brick', holes: (e) => every(e.len, 3.6, (a) => ({ a, y: y + 0.9, w: 0.6, h: 1.3, rise: 0.3, deep: 0.16, back: 'glass' })) });
}
export function sheds(m: Mesh) {
  const y = lower(210, -118);
  prism(m, [[201.7, -127], [222.9, -122.6], [220.4, -110.6], [199.1, -115.2]], {
    y0: y - 2,
    roof: y + 3.4,
    skin: 'mud',
    roofSkin: 'tin',
    holes: (e) => every(e.len, 3.2, (a) => ({ a, y: y + 0.95, w: 0.7, h: 1.3, deep: 0.14, back: 'glass' })),
  });
  hipped(m, [[199.1, -115.2], [201.7, -127], [222.9, -122.6], [220.4, -110.6]], y + 3.3, 0.5, 5, 1.1, 'tin');
  const g = level(287, -109);
  prism(m, [[279.5, -113], [292, -117], [295, -106], [282.5, -102]], { y0: g - 1.4, roof: g + 3.2, top: g + 3.6, skin: 'mud', holes: (e) => every(e.len, 3.4, (a) => ({ a, y: g + 0.95, w: 0.6, h: 1.25, deep: 0.14, back: 'glass' })) });
}
