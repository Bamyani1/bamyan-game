/** The street gate of Kabul Zoo: teal gate, small door, brick and ochre wall, the painted board without its words, two stone lions; inside the bronze lion Marjan and the fountain. Pure: runs in the worker. */
import { lathe, slab } from '../../../brick/bits';
import { ears, Mesh, mix, plane, type Built, type Face, type Hole, type Lod, type P, type Skin, type V } from '../../../brick/mesh';
import LION from './lion.json';
import { MARJAN, OFFICE, POOL, RING, ZOO, ZOO_WALL, zoo, zooY } from './plan';
export const BLOCKS = ['gate', 'east', 'west', 'inside'] as const;
export const MID = ZOO,
  GROUND = zooY(0);
type Block = (typeof BLOCKS)[number];
/** The front along the wall's line, y over the ground at `at`. */
const front = (at: number): Face => {
  const f = plane(zoo(-100, 0), zoo(100, 0)),
    g = zooY(at);
  return (x, y, d) => f(x + 100, y + g, d);
};
const back =
  (F: Face, thick: number): Face =>
  (x, y, d) =>
    F(-x, y, -thick - d);
/** A lying lion with its head to the way `turn` (0 east, against the clock). */
function lion(m: Mesh, c: P, y: number, size: number, turn: number, s: Skin) {
  const { p, i, d: dent } = m.lod ? LION.far : LION.fine,
    [C, S] = [Math.cos(turn), Math.sin(turn)],
    n = p.length / 3,
    q: V[] = Array.from({ length: n }, (_, k) => {
      const [x, h, z] = [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]].map((v) => (v / 1000) * size);
      return [c[0] + x * C + z * S, y + h, c[1] - x * S + z * C];
    }),
    nor = q.map((): V => [0, 0, 0]);
  for (let t = 0; t < i.length; t += 3) {
    const [a, b, d] = [q[i[t]], q[i[t + 1]], q[i[t + 2]]],
      [e, f] = [b.map((v, k) => v - a[k]), d.map((v, k) => v - a[k])],
      w = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) nor[i[t + k]][j] += w[j];
  }
  const o = q.map((v, k) => {
    const l = Math.hypot(...nor[k]) || 1;
    return m.v(
      v,
      [nor[k][0] / l, nor[k][1] / l, nor[k][2] / l],
      v[0],
      v[1],
      s,
      (0.75 + 0.25 * Math.min(1, (v[1] - y) / size)) * (1 - 0.085 * +dent[k]),
      9,
      9,
    );
  });
  for (const k of i) m.i.push(o[k]);
}
/** One stretch of the wall: brick foot, ochre plaster, a band of bricks, a thin coping. */
function wall(m: Mesh, x0: number, x1: number, holes: Hole[] = [], thick = 0.3) {
  const F = front((x0 + x1) / 2),
    B = back(F, thick),
    L = m.lod;
  m.seed += 5;
  if (L > 2) {
    m.sheet(F, x0, x1, -0.5, 2.25, { skin: 'ochre' });
    m.sheet(F, x0, x1, 2.25, 3, { skin: 'brown', foot: -9 });
  } else {
    m.sheet(F, x0, x1, -0.5, 0.95, { skin: 'brown', foot: 0 });
    m.sheet((x, y, d) => F(x, y, d - 0.04), x0, x1, 0.95, 2.25, {
      skin: 'ochre',
      holes,
      foot: 0,
    });
    m.sheet(F, x0, x1, 2.25, 3, { skin: 'brown', foot: -9 });
    m.quad([F(x0, 0.95, 0), F(x1, 0.95, 0), F(x1, 0.95, -0.04), F(x0, 0.95, -0.04)], [0, 0, 1, 0, 1, 0.1, 0, 0.1], 'cement');
  }
  m.sheet(B, -x1, -x0, -0.5, 3, { skin: 'brown', foot: 0 });
  slab(m, F, x0, x1, 3, 3.07, -thick - 0.04, 0.05, 'cement', false);
}
function stretch(m: Mesh, a: number, b: number) {
  const n = Math.round((b - a) / 4.1),
    w = (b - a) / n,
    dice = (i: number, k: number) => Math.abs(Math.sin((i + a) * 12.9 + k * 78.2) * 43758.5) % 1,
    /* built by hand: no two bays quite as long */ at = (i: number) => a + i * w + (i % n ? (dice(i, 1) - 0.5) * 0.5 : 0);
  for (let i = 0; i < n; i++) {
    const [x, y] = [at(i), at(i + 1)],
      F = front((x + y) / 2);
    wall(m, x, y);
    if (m.lod > 2) continue;
    slab(m, front(x), x - 0.2, x + 0.2, -0.4, 3, 0, 0.09, 'brown');
    /* here and there mended with grey plaster, or what is left of a bill */ const p = mix(x + 0.5, y - 1.3, dice(i, 2)),
      h = 1 + dice(i, 3) * 0.5,
      q = dice(i, 4);
    if (q < 0.22) slab(m, F, p, p + 0.4 + dice(i, 5) * 0.7, h, h + 0.3 + dice(i, 6) * 0.4, -0.05, -0.034, 'cement');
    else if (q > 0.84 && m.lod < 2) for (let k = 0; k < 3; k++) slab(m, F, p + k * 0.34, p + k * 0.34 + 0.2 + dice(i, 7 + k) * 0.12, h + dice(k, i) * 0.12, h + 0.42, -0.05, -0.036, 'cream'); // prettier-ignore
  }
}
/** A flat shape on the board. */
function shape(m: Mesh, F: Face, pts: [number, number][], d: number, s: Skin, turn = false) {
  const o = pts.map(([x, y]) => m.v(F(x, y, d), [F(0, 0, 1)[0] - F(0, 0, 0)[0], 0, F(0, 0, 1)[2] - F(0, 0, 0)[2]], x, y, s)),
    t = ears(pts.flat());
  let area = 0;
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    area += a[0] * b[1] - b[0] * a[1];
  });
  for (const [a, b, c] of t)
    if (area > 0 !== turn) m.i.push(o[a], o[b], o[c]);
    else m.i.push(o[a], o[c], o[b]);
}
const oval = (x: number, y: number, a: number, b: number, n = 14, tilt = 0): [number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const g = (i / n) * 6.28319,
      [u, v] = [Math.cos(g) * a, Math.sin(g) * b];
    return [x + u * Math.cos(tilt) - v * Math.sin(tilt), y + u * Math.sin(tilt) + v * Math.cos(tilt)];
  });
/** The board over the gate: a grey strip where the words were, below it animals before bushes. */
function board(m: Mesh, F: Face) {
  const [a, b, y0, y1] = [-2.5, 2.6, 4.5, 5.9];
  m.sheet((x, y, d) => F(x, y, d + 0.1), a, b, y0, 5.32, {
    skin: 'hedge',
    foot: -9,
  });
  m.sheet((x, y, d) => F(x, y, d + 0.1), a, b, 5.32, y1, {
    skin: 'tin',
    foot: -9,
  });
  m.sheet((x, y, d) => F(-x, y, -0.14 - d), -b, -a, y0, y1, {
    skin: 'tin',
    foot: -9,
  });
  for (const [p, q, r, s] of [[a - 0.04, b + 0.04, y0 - 0.05, y0], [a - 0.04, b + 0.04, y1, y1 + 0.04], [a - 0.04, a, y0, y1], [b, b + 0.04, y0, y1]]) slab(m, F, p, q, r, s, -0.15, 0.13, 'cream'); // prettier-ignore
  for (const x of [-2.28, -1.98, 2.02, 2.34]) slab(m, F, x - 0.03, x + 0.03, 4.1, 4.5, -0.08, -0.02, 'ochre');
  if (m.lod > 1) return;
  const put = (s: Skin, d: number, ...l: [number, number][][]) => l.forEach((p) => shape(m, F, p, 0.1 + d, s));
  put('red', 0.006, oval(0.95, 4.78, 0.55, 0.14), oval(-0.95, 4.74, 0.3, 0.06));
  put('teak', 0.008, oval(1.35, 4.7, 0.4, 0.07));
  /* lion */
  put('teak', 0.012, oval(-0.14, 4.94, 0.28, 0.29), oval(0.12, 4.7, 0.46, 0.18));
  put('ochre', 0.016, oval(-0.15, 4.92, 0.14, 0.17), oval(-0.2, 4.6, 0.12, 0.07), oval(0.05, 4.59, 0.12, 0.05));
  /* wild goat */
  put('wood', 0.012, oval(-1.76, 4.86, 0.19, 0.1, 12, 0.12), oval(-1.6, 5, 0.06, 0.12, 10, -0.4), oval(-1.55, 5.1, 0.08, 0.045));
  for (const x of [-1.9, -1.82, -1.68, -1.62]) put('wood', 0.012, [[x, 4.55], [x + 0.035, 4.55], [x + 0.035, 4.85], [x, 4.85]]); // prettier-ignore
  put('cream', 0.014, [[-1.58, 5.13], [-1.55, 5.13], [-1.68, 5.28], [-1.72, 5.28]]); // prettier-ignore
  /* ostrich */
  put('dark', 0.012, oval(1.98, 4.86, 0.17, 0.13));
  put('cream', 0.014, [[1.83, 4.9], [1.87, 4.9], [1.84, 5.2], [1.8, 5.2]], oval(1.8, 5.21, 0.06, 0.035), [[1.94, 4.55], [1.96, 4.55], [1.96, 4.76], [1.94, 4.76]], [[2.03, 4.55], [2.05, 4.55], [2.05, 4.76], [2.03, 4.76]]); // prettier-ignore
}
/** The double gate of ribbed sheet with sunk panels above. */
function leaves(m: Mesh, F: Face) {
  const L = m.lod,
    B = back(F, 0.12);
  const G: Face = (x, y, d) => F(x, y, d - 0.2);
  if (L > 1) m.sheet(G, -2.05, 2.1, 0.05, 2.6, { skin: 'teal', foot: -9 });
  else {
    const n = L ? 24 : 48;
    for (const [a, b] of [
      [-2, -0.05],
      [0.05, 2],
    ]) {
      // prettier-ignore
      const w = (b - a) / n;
      for (let i = 0; i < n; i++) {
        const x = a + i * w,
          d = i & 1 ? 0.018 : 0,
          e = i & 1 ? 0 : 0.018;
        m.quad([G(x, 0.05, d), G(x + w, 0.05, e), G(x + w, 2.15, e), G(x, 2.15, d)], [x, 0, x + w, 0, x + w, 2.1, x, 2.1], 'teal');
      }
      const c = (a + b) / 2;
      for (const [p, q] of [
        [a, c - 0.02],
        [c + 0.02, b],
      ]) {
        // prettier-ignore
        m.sheet(G, p, q, 2.2, 2.6, { skin: 'teal', foot: -9 });
        slab(m, G, p + 0.07, q - 0.07, 2.26, 2.54, 0, 0.012, 'tin');
        slab(m, G, p + 0.11, q - 0.11, 2.3, 2.5, 0.012, 0.02, 'teal');
        slab(m, G, p + 0.2, q - 0.2, 2.35, 2.45, 0.02, 0.028, 'tin');
        slab(m, G, p + 0.25, q - 0.25, 2.38, 2.42, 0.028, 0.034, 'red');
      }
    }
    for (const [a, b, p, q] of [[-2.05, -1.99, 0, 2.62], [2, 2.06, 0, 2.62], [-0.05, 0.05, 0, 2.62], [-2, 2, 2.14, 2.2], [-2, 2, 2.58, 2.64]]) slab(m, G, a, b, p, q, -0.04, 0.03, 'wood'); // prettier-ignore
    for (let i = 0; i <= (L ? 0 : 13); i++) { const x = -1.95 + i * 0.3; slab(m, G, x - 0.012, x + 0.012, 2.64, 2.84, -0.012, 0.012, 'dark'); } // prettier-ignore
  }
  m.sheet((x, y, d) => B(x, y, d - 0.1), -2.1, 2.05, 0.05, 2.6, {
    skin: 'teal',
    foot: -9,
    ao: 0.8,
  });
}
/** Frame of beams behind a pier, sloping back into the garden. */
function frame(m: Mesh, F: Face, x: number) {
  const far = 2.7,
    side = (s: number, y0: [number, number], y1: [number, number], d0: number, d1: number, k: Skin, w: number) => {
      const c = (d: number, y: [number, number], e: number) => F(x + e * w, y[0] + ((y[1] - y[0]) * -d) / far, d),
        l = d0 - d1;
      if (s > 0) m.quad([c(d0, y0, 1), c(d1, y0, 1), c(d1, y1, 1), c(d0, y1, 1)], [0, 0, l, 0, l, 0.3, 0, 0.3], k);
      else m.quad([c(d1, y0, -1), c(d0, y0, -1), c(d0, y1, -1), c(d1, y1, -1)], [0, 0, l, 0, l, 0.3, 0, 0.3], k);
    },
    beam = (y0: [number, number], y1: [number, number], k: Skin, w = 0.11, d0 = 0, d1 = -far) => {
      side(1, y0, y1, d0, d1, k, w);
      side(-1, y0, y1, d0, d1, k, w);
      const c = (d: number, y: [number, number], e: number) => F(x + e * w, y[0] + ((y[1] - y[0]) * -d) / far, d);
      m.quad([c(d0, y1, -1), c(d0, y1, 1), c(d1, y1, 1), c(d1, y1, -1)], [0, 0, 0.2, 0, 0.2, 2, 0, 2], k);
      m.quad([c(d0, y0, 1), c(d0, y0, -1), c(d1, y0, -1), c(d1, y0, 1)], [0, 0, 0.2, 0, 0.2, 2, 0, 2], k, 0.6);
      m.quad([c(d1, y0, 1), c(d1, y0, -1), c(d1, y1, -1), c(d1, y1, 1)], [0, 0, 0.2, 0, 0.2, 0.3, 0, 0.3], k);
    };
  beam([3.9, 3.5], [4.16, 3.76], 'ochre', 0.14);
  beam([2.95, 2.95], [3.12, 3.12], 'ochre', 0.12);
  beam([3.1, 3.1], [3.95, 3.95], 'cream', 0.1, -0.18, -0.5);
  beam([-0.4, -0.4], [3.55, 3.55], 'cream', 0.09, -far + 0.22, -far + 0.02);
}
function gate(m: Mesh) {
  const F = front(0),
    L = m.lod;
  m.seed += 3;
  leaves(m, F);
  board(m, F);
  /* piers at both sides of the gate, their upper part with an orange cap */
  for (const [a, b, inner] of [
    [-2.45, -2.05, 1],
    [2.1, 2.47, -1],
  ]) {
    // prettier-ignore
    slab(m, F, a, b, -0.4, 0.98, -0.35, 0.06, 'brown');
    slab(m, F, a, b, 0.98, 2.2, -0.35, 0.05, 'ochre');
    slab(m, F, a, b, 2.2, 4.08, -0.35, 0.06, 'brown');
    slab(m, F, a - 0.08, b + 0.08, 4.02, 4.2, -0.36, 0.12, 'orange');
    m.sheet((x, y, d) => F(-x, y, -0.35 - d), -b, -a, -0.4, 4.08, {
      skin: 'brown',
    });
    if (L < 3) frame(m, F, (a + b) / 2 + inner * 0.05);
  }
  /* the beam over the small door, and the one on the wall to the left */
  slab(m, F, 2, 4.02, 3.08, 3.25, -0.4, 0.16, 'orange');
  slab(m, F, -9, -2, 3.07, 3.24, -0.36, 0.1, 'orange');
  if (L < 2) for (const x of [2.2, 2.52, 3.62, -2.2, -2.7]) slab(m, F, x - 0.06, x + 0.06, 2.88, 3.08, 0, 0.13, 'orange');
  /* the small door stands open, its leaf turned inwards */
  slab(m, F, 2.47, 3.5, 2.66, 3.08, -0.3, -0.05, 'brown');
  if (L < 2) for (let i = 0; i < 8; i++) slab(m, F, 2.52 + i * 0.13, 2.545 + i * 0.13, 2.7, 3.02, -0.04, -0.02, 'dark'); // prettier-ignore
  slab(m, F, 3.42, 3.57, -0.2, 3.08, -0.35, 0.03, 'ochre');
  const c = (d: number, y: number, o: number) => F(3.38 + o, y, d);
  if (L < 3) {
    m.quad(
      [c(-0.36, 0.04, -0.03), c(-1.26, 0.04, -0.03), c(-1.26, 2.6, -0.03), c(-0.36, 2.6, -0.03)].reverse() as [V, V, V, V],
      [0, 0, 0, 2.5, 0.9, 2.5, 0.9, 0],
      'teal',
    );
    m.quad([c(-0.36, 0.04, 0), c(-1.26, 0.04, 0), c(-1.26, 2.6, 0), c(-0.36, 2.6, 0)], [0, 0, 0.9, 0, 0.9, 2.5, 0, 2.5], 'teal');
  }
  /* stone lions on brick plinths, their heads to the gate */
  for (const [a, b, s] of [
    [3.95, 7.1, 1],
    [-5.7, -2.75, -1],
  ]) {
    // prettier-ignore
    slab(m, F, a, b, -0.4, 0.92, 0, 1.15, 'brown');
    slab(m, F, a - 0.05, b + 0.05, 0.92, 0.99, 0, 1.2, 'cement');
    if (L < 3) {
      const x = s > 0 ? a + 1.35 : b - 1.35,
        p = zoo(x, 0.6);
      lion(m, p, zooY(0) + 0.99, 0.72, s > 0 ? 0 : Math.PI, 'rock');
    }
  }
}
/** The ticket office behind the wall, its windows in it. */
function office(m: Mesh) {
  const { x0, x1, deep } = OFFICE,
    F = front((x0 + x1) / 2),
    L = m.lod,
    win = (a: number): Hole => ({
      a,
      y: 1.12,
      w: 0.68,
      h: 0.95,
      deep: 0.4,
      back: 'cream',
      shade: 0.3,
    });
  wall(m, 3.57, 8.7, [win(6.4), win(7.9)], 0.3);
  wall(m, 8.7, x1, [win(10.2), win(12.2)], 0.3);
  if (L < 2)
    for (const [k, a] of [6.4, 7.9, 10.2, 12.2].entries()) {
      /* behind the bars a room: a curtain drawn half across, a paper on the pane, a board to lean on */ const c = [0.5, 0.95, 0.62, 0.4][k],
        s = k & 1 ? 1 : -1,
        n = 9;
      for (let i = 0; i < n; i++) {
        const [p, q] = [i, i + 1].map((e) => (s > 0 ? a + 0.68 - c + (c * e) / n : a - 0.68 + (c * e) / n)),
          [d, e] = i & 1 ? [-0.3, -0.25] : [-0.25, -0.3];
        m.quad([F(p, 1.12, d), F(q, 1.12, e), F(q, 2.05, e), F(p, 2.05, d)], [p, 0, q, 0, q, 1, p, 1], k === 2 ? 'blush' : 'cream', 0.62);
      }
      slab(m, F, a - s * 0.36 - 0.1, a - s * 0.36 + 0.1, 1.62, 1.9, -0.12, -0.115, 'white');
      slab(m, F, a - 0.62, a + 0.62, 1.02, 1.06, 0, 0.2, 'teak');
      for (let i = 1; i < 9; i++) slab(m, F, a - 0.68 + i * 0.151 - 0.007, a - 0.68 + i * 0.151 + 0.007, 1.12, 2.05, -0.06, -0.046, 'iron');
      for (const [p, q, r, s] of [[a - 0.74, a - 0.66, 1.06, 2.13], [a + 0.66, a + 0.74, 1.06, 2.13], [a - 0.74, a + 0.74, 2.05, 2.13], [a - 0.78, a + 0.78, 1.04, 1.12], [a - 0.02, a + 0.02, 1.12, 2.05]]) slab(m, F, p, q, r, s, -0.06, 0.03, 'white'); // prettier-ignore
    }
  /* a white notice beside the door, its lines without words */
  if (L < 3) slab(m, F, 4.2, 5.75, 1.95, 3.05, -0.04, 0.05, 'white');
  if (L < 2) for (let i = 0; i < 9; i++) slab(m, F, 4.35 + (i % 3 ? 0 : 0.25), 5.6 - (i % 4 === 3 ? 0.4 : 0), 2.86 - i * 0.09, 2.875 - i * 0.09, 0.05, 0.053, 'tin'); // prettier-ignore
  const B = back(F, deep),
    P = [zoo(x0, 0), zoo(x1, 0), zoo(x1, -deep), zoo(x0, -deep)] as P[],
    y = zooY((x0 + x1) / 2);
  m.sheet(B, -x1, -x0, -0.5, 3, {
    skin: 'cream',
    foot: 0,
    holes: [{ a: -5, y: 0, w: 0.5, h: 2.1, deep: 0.12, back: 'wood' }, win(-8), win(-11)],
  });
  for (const [A, Q] of [[P[1], P[2]], [P[3], P[0]]]) { const G = plane(A, Q); m.sheet((a, h, d) => G(a, h + y, d), 0, deep, -0.5, 3, { skin: 'cream', foot: y }); } // prettier-ignore
  m.flat(P, y + 3.08, 'white', 0.95);
  slab(m, B, -x1 - 0.2, -x0 + 0.2, 2.95, 3.09, -0.05, 0.25, 'cement');
}
/** Marjan in bronze on his slab, the fountain in its ring. */
function inside(m: Mesh) {
  const { at, y } = MARJAN,
    L = m.lod,
    c: P[] = [[-1.3, -0.75], [1.3, -0.75], [1.3, 0.75], [-1.3, 0.75]], // prettier-ignore
    base = (e: number, h0: number, h1: number, s: Skin) => {
      const q = c.map(([x, z]): P => [at[0] + x + Math.sign(x) * e, at[1] + z + Math.sign(z) * e]);
      q.forEach((_, i) => {
        const G = plane(q[(i + 1) % 4], q[i]);
        m.sheet(G, 0, G.len, y + h0, y + h1, { skin: s });
      });
      m.flat(q, y + h1, s);
    };
  base(0, -0.5, 0.62, 'dark');
  base(0.06, 0.62, 0.78, 'dark');
  m.flat(
    c.map(([x, z]): P => [at[0] + x * 0.86, at[1] + z * 0.8]),
    y + 0.785,
    'bronze',
  );
  if (L < 3) lion(m, [at[0] + 0.05, at[1]], y + 0.78, 1.15, 0, 'bronze');
  const g = 16.95,
    seg = [28, 20, 12, 8][L];
  lathe(m, RING, g, [[POOL + 0.28, -0.5], [POOL + 0.28, 0.5], [POOL, 0.5], [POOL, 0.1]], 'blue', seg); // prettier-ignore
  m.flat(
    Array.from({ length: seg }, (_, i): P => [RING[0] + Math.sin((i / seg) * 6.28319) * POOL, RING[1] + Math.cos((i / seg) * 6.28319) * POOL]),
    g + 0.36,
    'pool',
  );
  lathe(m, RING, g, [[0.5, 0], [0.42, 0.7], [0.2, 0.8], [0.14, 1.25], [0.75, 1.45], [0.8, 1.52], [0, 1.46]], 'cement', Math.min(seg, 16)); // prettier-ignore
}
export function build(b: Block, lod: Lod): Built {
  const m = new Mesh(lod, MID);
  if (b === 'gate') {
    gate(m);
    office(m);
  } else if (b === 'east') stretch(m, ZOO_WALL[0], -2.45);
  else if (b === 'west') stretch(m, OFFICE.x1, ZOO_WALL[1]);
  else inside(m);
  return m.data();
}
