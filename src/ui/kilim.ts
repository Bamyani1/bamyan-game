/** Kilim weaving on canvas: borders, wordmark, strips. One cell is one knot. */
export const C = {
  soot: '#1a1411',
  night: '#12223f',
  lapis: '#1f4480',
  plaster: '#eadfc9',
  wool: '#d9c9a8',
  ochre: '#dc9a35',
  madder: '#a83427',
  turq: '#3fa396',
  walnut: '#4a3021',
} as const;
export type Dye = keyof typeof C;
const rgb = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const RGB = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, rgb(v)])) as Record<Dye, number[]>;
const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export type Pattern = (c: number, r: number) => Dye | null;

/** Draws rows r0..r1 of a weave. Dye varies by row (abrash) and a little by knot. */
export function weave(x: CanvasRenderingContext2D, k: number, cols: number, r0: number, r1: number, pat: Pattern, ox = 0, oy = 0) {
  for (let r = r0; r < r1; r++)
    for (let c = 0; c < cols; c++) {
      const d = pat(c, r);
      if (!d) continue;
      const v = 0.9 + 0.13 * Math.sin(r * 0.31 + Math.sin(r * 0.07) * 4) * 0.5 + (hash(c, r) - 0.5) * 0.13;
      const q = RGB[d];
      const X = ox + c * k,
        Y = oy + r * k,
        s = (c & 1 ? 1 : -1) * k * 0.16;
      x.fillStyle = `rgb(${q[0] * v * 0.66},${q[1] * v * 0.66},${q[2] * v * 0.66})`;
      x.fillRect(X, Y, k + 0.6, k + 0.6);
      x.fillStyle = `rgb(${Math.min(255, q[0] * v)},${Math.min(255, q[1] * v)},${Math.min(255, q[2] * v)})`;
      x.beginPath();
      x.moveTo(X + k * 0.04, Y + k * 0.1 + s);
      x.lineTo(X + k * 0.97, Y + k * 0.1 - s);
      x.lineTo(X + k * 0.97, Y + k * 0.86 - s);
      x.lineTo(X + k * 0.04, Y + k * 0.86 + s);
      x.fill();
    }
}
const L: Record<string, string[]> = {
  B: ['######.', '##...##', '##...##', '##...##', '######.', '######.', '##...##', '##...##', '##...##', '######.'],
  A: ['..###..', '.#####.', '###.###', '##...##', '##...##', '#######', '#######', '##...##', '##...##', '##...##'],
  M: ['##.....##', '###...###', '####.####', '#########', '##.###.##', '##..#..##', '##.....##', '##.....##', '##.....##', '##.....##'],
  Y: ['##...##', '##...##', '##...##', '###.###', '.#####.', '..###..', '..###..', '..###..', '..###..', '..###..'],
  N: ['##...##', '###..##', '###..##', '####.##', '####.##', '##.####', '##.####', '##..###', '##..###', '##...##'],
};
/** BAMYAN as knots: 54 x 10. */
export const WORD_W = 54,
  WORD_H = 10;
const word: string[] = Array.from({ length: WORD_H }, (_, r) => [...'BAMYAN'].map((l) => L[l][r]).join('..'));
export const wordAt = (c: number, r: number) => word[r]?.[c] === '#';

const mod = (a: number, n: number) => ((a % n) + n) % n;
/** Stepped triangles biting into each other: the running border. `a` along, `d` across 0..4. */
export const teeth = (a: number, d: number, up: Dye, down: Dye): Dye => (Math.abs(mod(a, 10) - 5) > d ? up : down);
/** Stepped diamond medallion, returns ring index from the centre or -1. */
const dia = (c: number, r: number, R: number) => {
  const v = Math.abs(c) + Math.abs(r);
  return v > R ? -1 : v;
};

/** The hanging rug behind the menus. field = columns inside the borders. */
export function rug(cols: number, rows: number, title: boolean, plain = false): Pattern {
  const B = 7;
  const top = B + 5;
  return (c, r) => {
    const e = Math.min(c, cols - 1 - c),
      v = Math.min(r, rows - 1 - r),
      m = Math.min(e, v);
    if (m === 0) return 'walnut';
    if (m === 1) return 'ochre';
    if (m < B - 1) return teeth(e <= v ? r - (rows >> 1) : c - (cols >> 1), m - 2, 'madder', 'wool');
    if (m === B - 1) return 'walnut';
    if (title) {
      const wc = c - Math.floor((cols - WORD_W) / 2),
        wr = r - top;
      if (wr >= 0 && wr < WORD_H && wordAt(wc, wr)) return 'plaster';
    }
    // The two niches at the foot of the field: a lamp stands in the big one.
    const f = rows - B - 3 - r;
    const n = (cc: number, w: number, h: number) => {
      const x = Math.abs(c - cc);
      if (f < 0 || f > h) return 0;
      const sh = h * 0.72,
        lim = f < sh ? w : f < h * 0.8 ? w - 1 : f < h * 0.9 ? w - 2 : w - 4;
      return x > lim ? 0 : x > lim - 1.5 || f > h - 1 ? 1 : 2;
    };
    const a = plain ? 0 : n(Math.round(cols * 0.3), 7, title ? 24 : 18),
      b = plain ? 0 : n(Math.round(cols * 0.72), 5, title ? 16 : 12);
    if (a === 1 || b === 1) return 'ochre';
    if (a === 2) {
      const x = Math.abs(c - Math.round(cols * 0.3));
      if (f < 2 && x < 3) return 'ochre';
      if (f >= 2 && f < 7 && x <= (f < 5 ? 1 : 0)) return f < 3 ? 'madder' : 'plaster';
      return 'soot';
    }
    if (b === 2) return 'soot';
    if (f === -1) return 'ochre';
    // Sparse stars in the field.
    if (r > top + 14 || !title) {
      const gx = mod(c + (Math.floor(r / 14) & 1 ? 7 : 0), 14) - 7,
        gy = mod(r, 14) - 7;
      if (dia(gx, gy, 1) === 0) return 'lapis';
    }
    return 'night';
  };
}
/** Horizontal strip for banners: 7 knots high. */
export const strip =
  (cols: number, main: Dye, alt: Dye): Pattern =>
  (c, r) => {
    if (r === 0 || r === 6) return 'walnut';
    const a = c - (cols >> 1);
    const q = mod(a + 6, 12) - 6;
    const d = Math.abs(q) + Math.abs(r - 3);
    return d === 0 ? 'plaster' : d < 2 ? 'madder' : d < 4 ? alt : main;
  };
/** Creates a canvas woven row by row (or column by column) on request. */
export function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  return c;
}
