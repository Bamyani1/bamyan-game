/** The south gate of Kabul University: a wall of rough stone, brick and iron bars that turns in with round corners to a concrete roof over two low iron leaves, and the hedges of the avenue behind it. No writing on its plate. Pure: runs in the worker. */
import { slab } from '../../../brick/bits';
import { Mesh, mix, type Built, type Face, type Lod, type Skin, type V } from '../../../brick/mesh';
import { Bars, Faces } from '../../../steel/bars';
import type { Group } from '../../../steel/draw';
import { avenue, avenueY, CAMPUS, CAMPUS_WALL, campus, campusY, DEEP, HEDGE, MOUTH, SPANS, WAY } from './plan';
export const BLOCKS = ['west', 'east', 'gate', 'avenue'] as const;
export const MID = CAMPUS,
  GROUND = campusY(0);
type Block = (typeof BLOCKS)[number];
const R = MOUTH - WAY,
  ARC = (R * Math.PI) / 2,
  END = DEEP + 2.9,
  LONG = ARC + END - R,
  THICK = 0.42;
/** Along the straight wall; y over the ground below. */
const straight: Face = (x, y, d) => {
  const p = campus(x, d);
  return [p[0], campusY(x) + y, p[1]];
};
/** Round the corner and in beside the way: a from the street on the west (s -1), from the way on the east (s 1). */
const corner =
  (s: 1 | -1): Face =>
  (q, y, e) => {
    const a = s < 0 ? q : LONG - q,
      g = Math.min(a, ARC) / R,
      x = MOUTH - (R + e) * Math.sin(g),
      d = -R + (R + e) * Math.cos(g) - Math.max(0, a - ARC),
      p = campus(s * x, d);
    return [p[0], campusY(s * x) + y, p[1]];
  };
const back =
  (F: Face): Face =>
  (a, y, d) =>
    F(-a, y, -THICK - d);
/** One piece of the wall from a to b with a pier at its start. */
function piece(m: Mesh, F: Face, a: number, b: number, step?: number, plate = 0) {
  const L = m.lod,
    B = back(F),
    out =
      (o: number): Face =>
      (x, y, d) =>
        F(x, y, d + o);
  m.seed += 7;
  const band = (y0: number, y1: number, o: number, skin: Skin) => {
    m.sheet(out(o), a, b, y0, y1, { skin, step, foot: 0 });
    m.sheet((x, y, d) => B(x, y, d + o), -b, -a, y0, y1, {
      skin,
      step,
      foot: 0,
    });
  };
  const top = (y: number, o: number, skin: Skin) => {
    const n = Math.max(1, Math.ceil((b - a) / (step ?? 1e9)));
    for (let i = 0; i < n; i++) {
      const [p, q] = [mix(a, b, i / n), mix(a, b, (i + 1) / n)];
      m.quad([F(p, y, o), F(q, y, o), F(q, y, -THICK - o), F(p, y, -THICK - o)], [p, 0, q, 0, q, 0.5, p, 0.5], skin);
    }
  };
  band(-0.6, 0.95, 0.04, 'rubble');
  if (L < 3) {
    band(0.95, 1.07, 0.11, 'cement');
    top(1.07, 0.11, 'cement');
    band(1.07, 2, 0, 'brown');
    band(2, 2.1, 0.06, 'cement');
  } else band(0.95, 2.1, 0, 'brown');
  top(2.1, 0.06, 'cement');
  if (L < 3) slab(m, F, a, a + 0.45, 1.05, 2, 0, 0.09, 'brown');
  if (L < 2) slab(m, B, -a - 0.45, -a, 1.05, 2, 0, 0.09, 'brown');
  bars(m, F, a, b);
  if (plate) slab(m, out(0.02), plate - 0.6, plate + 0.6, 1.14, 1.84, 0, 0.05, 'white');
}
/** Iron bars on the wall, pointed, with two rails. */
function bars(m: Mesh, F: Face, a: number, b: number) {
  const L = m.lod,
    c = -THICK / 2,
    n = Math.max(1, Math.round((b - a) / [0.14, 0.28, 0.7, 1.05][L])),
    r = [0.011, 0.016, 0.03, 0.045][L],
    k: Skin = 'iron',
    two = (x0: number, x1: number, y0: number, y1: number, e = 0) => {
      m.quad([F(x0, y0, c + e), F(x1, y0, c + e), F(x1, y1, c + e), F(x0, y1, c + e)], [x0, y0, x1, y0, x1, y1, x0, y1], k);
      m.quad([F(x1, y0, c - e), F(x0, y0, c - e), F(x0, y1, c - e), F(x1, y1, c - e)], [x1, y0, x0, y0, x0, y1, x1, y1], k);
    };
  for (let i = 0; i < n; i++) {
    const x = mix(a, b, (i + 0.5) / n);
    two(x - r, x + r, 2.1, 3.02, L ? 0 : r);
    if (!L)
      for (const s of [1, -1])
        m.quad(
          [F(x + s * r, 2.1, c + s * r), F(x + s * r, 2.1, c - s * r), F(x + s * r, 3.02, c - s * r), F(x + s * r, 3.02, c + s * r)],
          [0, 0, 0.02, 0, 0.02, 1, 0, 1],
          k,
          0.8,
        );
  }
  const g = Math.max(1, Math.ceil((b - a) / 1.1));
  for (let i = 0; i < g; i++) for (const y of [2.26, 2.86]) two(mix(a, b, i / g), mix(a, b, (i + 1) / g), y - 0.02, y + 0.02, 0.018);
  if (L < 3) two(a + 0.02, a + 0.08, 2.1, 3.05, 0.03);
}
/** Coils of barbed wire on the bars beside the gate, drawn with the steel kit: so thin that anything else breaks up into dots. */
export function wire(): Group {
  const q: Group = { id: 'campus wire', bars: new Bars(), faces: new Faces(), far: 260 },
    coil = (F: Face, a: number, b: number) => {
      const n = Math.round((b - a) * 34),
        at = (i: number): V => {
          const x = mix(a, b, i / n),
            r = 0.3 + 0.02 * Math.sin(x * 5.3);
          return F(x, 3.2 + r * Math.sin(x * 19), -THICK / 2 + r * Math.cos(x * 19));
        };
      for (let i = 0; i < n; i++) {
        const [p, e] = [at(i), at(i + 1)];
        q.bars.bar(p, e, 0.0035, 'zinc');
        /* a barb */ if (i % 2) q.bars.bar([p[0] - 0.012, p[1] - 0.028, p[2] + 0.012], [p[0] + 0.012, p[1] + 0.028, p[2] - 0.012], 0.0025, 'zinc');
      }
      q.bars.bar(F(a, 3.2, -THICK / 2), F(b, 3.2, -THICK / 2), 0.003, 'zinc');
    };
  for (const s of [-1, 1] as const) {
    const F = corner(s);
    for (let i = 0; i < 6; i++) coil(F, (i * LONG) / 6, ((i + 1) * LONG) / 6);
    coil(straight, s < 0 ? -MOUTH - 14 : MOUTH, s < 0 ? -MOUTH : MOUTH + 14);
  }
  return q;
}
/** Clipped hedges on both sides of the avenue. */
function hedges(m: Mesh) {
  const L = m.lod,
    [mid, half] = HEDGE,
    step = [3, 6, 12, 24][L];
  for (const e of [-1, 1])
    for (const [a, b] of SPANS) {
      const n = Math.max(1, Math.round((b - a) / step)),
        /* a from south to north, d away from the hedge's middle */ side =
          (t: 1 | -1): Face =>
          (s, y, d) => {
            const S = s * t,
              o = e * mid + t * (half + d - 0.06 * Math.max(0, y)),
              p = avenue(S, o);
            return [p[0], avenueY(S, e * mid) + y + (y > 0.5 ? 0.05 * Math.sin(S * 1.7) + 0.03 * Math.sin(S * 4.1) : 0), p[1]];
          };
      for (const t of [1, -1] as const) m.sheet(side(t), t > 0 ? a : -b, t > 0 ? b : -a, -0.2, 0.95, { skin: 'hedge', step: (b - a) / n, foot: 0 });
      const [E, W] = [side(1), side(-1)];
      for (let i = 0; i < n; i++) {
        const [p, q] = [mix(a, b, i / n), mix(a, b, (i + 1) / n)];
        m.quad([E(p, 0.95, 0), E(q, 0.95, 0), W(-q, 0.95, 0), W(-p, 0.95, 0)], [0, p, 0, q, 0.9, q, 0.9, p], 'hedge');
      }
      m.quad([W(-a, -0.2, 0), E(a, -0.2, 0), E(a, 0.95, 0), W(-a, 0.95, 0)], [0, 0, 0.9, 0, 0.9, 1.1, 0, 1.1], 'hedge', 0.8);
      m.quad([E(b, -0.2, 0), W(-b, -0.2, 0), W(-b, 0.95, 0), E(b, 0.95, 0)], [0, 0, 0.9, 0, 0.9, 1.1, 0, 1.1], 'hedge', 0.8);
    }
}
function flank(m: Mesh, s: 1 | -1) {
  const n = Math.round((CAMPUS_WALL - MOUTH) / 4.2),
    w = (CAMPUS_WALL - MOUTH) / n;
  for (let i = 0; i < n; i++) {
    const a = s < 0 ? -CAMPUS_WALL + i * w : MOUTH + i * w;
    piece(m, straight, a, a + w);
  }
  const F = corner(s),
    k = 4,
    step = [0.55, 1.1, 1.8, 2.6][m.lod];
  for (let i = 0; i < k; i++) piece(m, F, (i * LONG) / k, ((i + 1) * LONG) / k, step, s > 0 && i === 2 ? LONG * 0.62 : 0);
  /* the wall's end inside */
  const e = s < 0 ? LONG : 0,
    c = (d: number, y: number) => F(e, y, d),
    q: [V, V, V, V] =
      s < 0
        ? [c(0.04, -0.6), c(-THICK - 0.04, -0.6), c(-THICK - 0.04, 2.1), c(0.04, 2.1)]
        : [c(-THICK - 0.04, -0.6), c(0.04, -0.6), c(0.04, 2.1), c(-THICK - 0.04, 2.1)];
  m.quad(q, [0, 0, 0.5, 0, 0.5, 2.7, 0, 2.7], 'brown');
}
/** The roof on its posts and the two leaves, both open. */
function gate(m: Mesh) {
  const F: Face = (x, y, d) => {
      const p = campus(x, d - DEEP);
      return [p[0], campusY(0) + y, p[1]];
    },
    B: Face = (x, y, d) => F(-x, y, -2.5 - d),
    L = m.lod,
    X = WAY + 0.75;
  slab(m, F, -X, X, 2.65, 3.2, -2.5, 0, 'white');
  m.sheet(B, -X, X, 2.65, 3.2, { skin: 'white', foot: -9 });
  slab(m, F, -X - 0.1, X + 0.1, 3.2, 3.3, -2.6, 0.1, 'cement');
  m.sheet((x, y, d) => B(x, y, d + 0.1), -X - 0.1, X + 0.1, 3.2, 3.3, {
    skin: 'cement',
    foot: -9,
  });
  if (L > 2) m.quad([F(-X, 3.3, 0), F(X, 3.3, 0), F(X, 3.3, -2.5), F(-X, 3.3, -2.5)], [0, 0, 9, 0, 9, 2, 0, 2], 'cement');
  for (const s of [-1, 1])
    for (const d of [-0.38, -2.45]) {
      const x = s * (WAY + 0.05) - 0.17;
      slab(m, F, x, x + 0.34, -0.5, 2.65, d, d + 0.34, 'white');
      m.sheet((a, y, e) => F(-a, y, d - e), -x - 0.34, -x, -0.5, 2.65, {
        skin: 'white',
      });
    }
  /* a lamp on its corner */
  if (L < 2) {
    slab(m, F, WAY - 0.1, WAY + 0.3, 3.38, 3.68, -0.12, 0, 'dark');
    slab(m, F, WAY + 0.06, WAY + 0.14, 3.3, 3.38, -0.1, -0.04, 'dark');
    slab(m, F, WAY - 0.06, WAY + 0.26, 3.42, 3.64, 0, 0.01, 'white');
  }
  if (L > 2) return;
  for (const s of [-1, 1]) {
    /* a leaf along the way, hung at the inner post, turned in */
    const x = s * (WAY - 0.24),
      G: Face = (a, y, d) => F(x + d - s * a * 0.12, y, -2.3 - a),
      H: Face = (a, y, d) => G(-a, y, -d),
      len = 4,
      part = (a: number, b: number, y0: number, y1: number) => {
        /* G looks east with a running north, so its right hand is north */ slab(m, G, a, b, y0, y1, -0.02, 0.02, 'teak');
        m.sheet((p, y, d) => H(p, y, d + 0.02), -b, -a, y0, y1, {
          skin: 'teak',
          foot: -9,
        });
      };
    if (L > 1) {
      part(0, len, 0.12, 1.25);
      continue;
    }
    part(0, len, 0.12, 0.17);
    part(0, len, 1.2, 1.25);
    part(0, len, 0.66, 0.69);
    const n = L ? 14 : 32;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * (len - 0.04);
      part(a, a + (i % (n / 2) ? 0.016 : 0.04), 0.12, 1.25);
    }
  }
}
export function build(b: Block, lod: Lod): Built {
  const m = new Mesh(lod, MID);
  if (b === 'gate') gate(m);
  else if (b === 'avenue') hedges(m);
  else flank(m, b === 'west' ? -1 : 1);
  return m.data();
}
