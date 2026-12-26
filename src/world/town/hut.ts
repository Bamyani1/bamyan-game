/** The round rooms and the metal sign of the hotel on the hill, after photos of 2004 to 2010. */
import { L, noise3, type MB } from './mb';
/** Round guest room plastered with mud: straight wall, low cone roof with a small eave, framed double door towards +z. y is the floor. */
export function roundRoom(m: MB, x: number, y: number, z: number, R: number, lod: number) {
  const n = lod > 1 ? 9 : lod ? 14 : 28,
    h = 2.15,
    j = (a: number, q: number) => (lod ? 0 : (noise3(Math.cos(a) * 1.7 + x, q * 1.3, Math.sin(a) * 1.7 + z) - 0.5) * 0.1),
    k = 1 / 2.4;
  m.push().move(x, y, z);
  const ring = (rows: [number, number, number, number][], tint: readonly [number, number, number]) => {
    m.mat(L.MUD, tint);
    const b = m.vn;
    for (const [r, q, ny, w] of rows)
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * 6.28318,
          s = r + (w ? j(a, q) : 0),
          c = Math.sqrt(1 - ny * ny);
        m.v(Math.sin(a) * s, q + (w ? 0 : j(a, 9) * 0.5), Math.cos(a) * s, Math.sin(a) * c, ny, Math.cos(a) * c, a * R * k, (q - (w ? 0 : r)) * k);
      }
    for (let e = 0; e < rows.length - 1; e++)
      for (let i = 0; i < n; i++) {
        const a = b + e * (n + 1) + i,
          q = a + n + 1;
        m.t(a, a + 1, q + 1);
        m.t(a, q + 1, q);
      }
  };
  ring(
    [
      [R + 0.1, -1.2, 0, 1],
      [R + 0.06, 0.25, 0, 1],
      [R, 0.8, 0, 1],
      [R - 0.02, 1.5, 0, 1],
      [R - 0.03, h, 0, 1],
    ],
    [255, 198, 142],
  );
  ring(
    [
      [R - 0.05, h - 0.06, -0.6, 0],
      [R + 0.16, h - 0.04, 0, 0],
      [R + 0.15, h + 0.07, 0.6, 0],
      [R * 0.66, h + 0.38, 0.93, 0],
      [R * 0.3, h + 0.68, 0.93, 0],
      [0.02, h + 0.86, 0.96, 0],
    ],
    [255, 206, 156],
  );
  if (lod > 1) {
    m.pop();
    return;
  }
  const f = R + 0.1;
  m.mat(L.WOOD, [196, 156, 112]);
  for (const s of [-1, 1]) m.box(s * 0.66 - 0.06, -0.1, f - 0.5, s * 0.66 + 0.06, 2.04, f + 0.07);
  m.box(-0.74, 1.98, f - 0.5, 0.74, 2.1, f + 0.08);
  m.mat(L.STONE).box(-0.8, -0.8, f - 0.3, 0.8, 0.02, f + 0.32);
  for (const s of [-1, 1]) {
    const a = s < 0 ? -0.6 : 0.012,
      b = a + 0.588;
    m.mat(L.WOOD, [184, 146, 106]);
    m.box(a, 0.02, f - 0.08, a + 0.09, 1.98, f);
    m.box(b - 0.09, 0.02, f - 0.08, b, 1.98, f);
    for (const q of [0.02, 0.78, 1.88]) m.box(a, q, f - 0.08, b, q + 0.1, f);
    m.mat(L.PLASTER, [196, 192, 178]).box(a + 0.08, 0.1, f - 0.08, b - 0.08, 1.9, f - 0.012, 16);
  }
  m.pop();
}
/** Strokes of the letters on a field one wide and one high. */
const GLYPH: Record<string, number[][]> = {
  R: [
    [0, 0, 0, 1, 0.8, 1, 0.8, 0.5, 0, 0.5],
    [0.35, 0.5, 0.8, 0],
  ],
  O: [[0.25, 0, 0, 0.25, 0, 0.75, 0.25, 1, 0.55, 1, 0.8, 0.75, 0.8, 0.25, 0.55, 0, 0.25, 0]],
  F: [
    [0, 0, 0, 1, 0.8, 1],
    [0, 0.5, 0.6, 0.5],
  ],
  B: [
    [0, 0, 0, 1, 0.6, 1, 0.75, 0.78, 0.6, 0.53, 0, 0.53],
    [0.6, 0.53, 0.8, 0.28, 0.65, 0, 0, 0],
  ],
  A: [
    [0, 0, 0.4, 1, 0.8, 0],
    [0.16, 0.4, 0.64, 0.4],
  ],
  M: [[0, 0, 0, 1, 0.4, 0.4, 0.8, 1, 0.8, 0]],
  Y: [
    [0, 1, 0.4, 0.5, 0.8, 1],
    [0.4, 0.5, 0.4, 0],
  ],
  N: [[0, 0, 0, 1, 0.8, 0, 0.8, 1]],
  I: [[0.4, 0, 0.4, 1]],
  H: [
    [0, 0, 0, 1],
    [0.8, 0, 0.8, 1],
    [0, 0.5, 0.8, 0.5],
  ],
  T: [
    [0, 1, 0.8, 1],
    [0.4, 1, 0.4, 0],
  ],
  E: [
    [0.8, 0, 0, 0, 0, 1, 0.8, 1],
    [0, 0.5, 0.6, 0.5],
  ],
  L: [[0, 1, 0, 0, 0.8, 0]],
};
/** Letters bent from thin iron in three framed rows on two posts, open to the sky. Middle of the foot at the origin, read from +z. */
export function ironSign(m: MB, rows: string[], lod: number) {
  const H = 0.62,
    step = 0.56,
    n = lod ? 3 : 5;
  m.mat(L.METAL, [118, 74, 52]);
  for (const x of [-1.15, 1.15]) m.rod(x, -0.8, 0, x, 5.2, 0, 0.035, lod ? 4 : 7);
  m.rod(0.5, 2.7, 0, 0.1, -0.6, 1.5, 0.028, n);
  rows.forEach((t, i) => {
    const w = t.length * step,
      y = 4.35 - i * 0.92,
      x0 = -w / 2;
    for (const [a, b, c, d] of [
      [-0.06, -0.09, w, -0.09],
      [-0.06, H + 0.09, w, H + 0.09],
      [-0.06, -0.09, -0.06, H + 0.09],
      [w, -0.09, w, H + 0.09],
    ])
      m.rod(x0 + a, y + b, 0.03, x0 + c, y + d, 0.03, 0.02, n);
    if (lod > 1) return;
    m.mat(L.METAL, [92, 62, 48]);
    [...t].forEach((ch, k) => {
      for (const s of GLYPH[ch] ?? [])
        for (let q = 0; q < s.length - 2; q += 2)
          m.rod(x0 + (k + 0.08 + s[q] * 0.95) * step, y + s[q + 1] * H, 0.03, x0 + (k + 0.08 + s[q + 2] * 0.95) * step, y + s[q + 3] * H, 0.03, 0.022, n);
    });
    m.mat(L.METAL, [118, 74, 52]);
  });
}
