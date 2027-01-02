/** Kilim weaving on canvas: borders, rug, strips. One cell is one knot. */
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
const mod = (a: number, n: number) => ((a % n) + n) % n;
/** Stepped triangles biting into each other: the running border. `a` along, `d` across 0..4. */
export const teeth = (a: number, d: number, up: Dye, down: Dye): Dye => (Math.abs(mod(a, 10) - 5) > d ? up : down);

/** The hanging rug behind the menus: a border and a calm field. `from`: the row below the logo, where its stars begin. */
export function rug(cols: number, rows: number, from: number): Pattern {
  const B = 7;
  return (c, r) => {
    const e = Math.min(c, cols - 1 - c),
      v = Math.min(r, rows - 1 - r),
      m = Math.min(e, v);
    if (m === 0) return 'walnut';
    if (m === 1) return 'ochre';
    if (m < B - 1) return teeth(e <= v ? r - (rows >> 1) : c - (cols >> 1), m - 2, 'madder', 'wool');
    if (m === B - 1) return 'walnut';
    if (rows - B - 2 === r) return 'ochre';
    // Sparse stars in the field.
    if (r > from) {
      const gx = mod(c + (Math.floor(r / 14) & 1 ? 7 : 0), 14) - 7,
        gy = mod(r, 14) - 7;
      if (gx === 0 && gy === 0) return 'lapis';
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
