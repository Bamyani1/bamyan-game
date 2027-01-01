/**
 * The shrine of Abul Fazl at the bend of the road by the river. Plan: OpenStreetMap way w560974561 and the two minarets mapped as points.
 * Satellite picture of October 2022: white roof, a tall turquoise dome, turquoise caps; by lean and shadow the roof is about 14.5 m, the dome 26 m, the minarets 27 m (good to about 2 m).
 * The blue and gold tiles of the minarets, gallery and cap are those of the shrine's minaret on the photos of Turquoise Mountain (Google Arts & Culture) and kabuleman.com.
 * Guesses: all of the white fronts with their windows, the porch in the round bay. No flag on its pole, no words.
 * Own axes: x to the street and the river, z to the south.
 */
import type { Lod, Mesh } from '../khishti/mesh';
import { over, reveal } from '../idgah/shape';
import { leaf } from '../khishti/leaf';
import { ART } from './art';
import { coping, CREAM, DARK, dome, FOOT, GOLD, GREY, mesh, roof, seg, TEAL, walls, WHITE, window } from './kit';
import { rect, turned, type P, BODY, arc } from './plan';
const TOP = 14.5,
  MINARETS: P[] = [[11, -11.4], [10.6, 16.3]];
function minaret(m: Mesh, [x, z]: P) {
  const n = seg(m, 18, 11, 7),
    ring = (p: number[], art: number, o = {}) => m.turned(x, z, p, n, art, o);
  ring([1.75, FOOT, 1.7, 1.2], ART.STONE, WHITE);
  ring([1.66, 1.2, 1.3, 21.4], ART.CHECK, { round: 7 });
  ring([1.3, 21.4, 2.1, 22.1, 2.1, 22.3, 1.2, 22.3], ART.STONE, TEAL);
  if (m.lod < 2) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      m.turned(x + Math.sin(a) * 2, z + Math.cos(a) * 2, [0.035, 22.3, 0.035, 23.3], 4, ART.STONE, TEAL);
    }
    ring([2.05, 23.25, 2.05, 23.33, 1.97, 23.33, 1.97, 23.25], ART.STONE, TEAL);
  }
  ring([1.1, 22.3, 1.05, 24.9], ART.CHECK, { round: 5 });
  ring([1.25, 24.9, 1.25, 25.15], ART.STONE, GOLD);
  dome(m, x, z, 1.2, 25.1, 1.7, { n: [16, 10, 6], bulge: 0.12 });
}
export function shrine(lod: Lod) {
  const m = mesh(lod),
    rows = [[1.2, 4.2], [5.6, 8.4], [9.6, 12]];
  for (const w of walls(m, BODY)) {
    const n = Math.max(1, Math.round(w.len / 3.4)),
      s = w.len / n;
    w.rect(0, w.len, 0.8, TOP - 2, 0, ART.STONE, WHITE);
    w.slab(-0.09, w.len + 0.09, FOOT, 0.8, -0.1, 0.1, ART.STONE, GREY);
    w.band(-0.05, w.len + 0.05, TOP - 2, TOP - 0.8, 0.05, ART.BAND);
    w.rect(0, w.len, TOP - 0.8, TOP, 0, ART.STONE, WHITE);
    coping(w, TOP + 0.1, 0.35, 0.3, WHITE);
    if (lod < 2) for (const y of [4.8, 9]) w.slab(-0.12, w.len + 0.12, y, y + 0.22, 0, 0.14, ART.STONE, CREAM);
    for (let j = 0; j < n; j++) for (const [y0, y1] of rows) window(w, s * (j + 0.5), Math.min(0.95, s * 0.3), y0, y1, { rim: TEAL });
    if (lod < 2) for (let j = 1; j < n; j++) w.slab(s * j - 0.2, s * j + 0.2, 0.8, TOP - 2, 0, 0.13, ART.STONE, WHITE);
  }
  roof(m, BODY, TOP - 0.3, ART.SHEET, WHITE);
  /* the round bay, two storeys: a hall of pointed arches below, windows above */ const N = 9,
    p = arc(N);
  for (const [i, w] of walls(m, p).entries()) {
    /* its straight back lies in the house */ if (w.len > 8) continue;
    const c = w.len / 2,
      h = { c, w: c * 0.68, y: 0.3, spring: 3.3, top: 4.6, sharp: 0.45 };
    for (const e of [0, 1]) w.rect(e ? c + h.w : 0, e ? w.len : c - h.w, FOOT, h.spring, 0, ART.STONE, WHITE);
    w.rect(c - h.w, c + h.w, FOOT, 0.3, 0, ART.STONE, GREY);
    over(w, 0, w.len, h.spring, 5.4, [h], ART.TILES);
    if (lod < 2) reveal(w, h, 0, -0.7, CREAM);
    w.fill(h, lod < 2 ? -0.7 : 0.03, ART.WINDOW, { ao: 0.8 }, seg(m, 10, 6, 2));
    if (i === Math.ceil(N / 2) && lod < 2) {
      w.rect(c - h.w, c + h.w, 0.3, 3, -0.66, ART.STONE, DARK);
      for (const s of [-1, 1]) leaf(m, w, s < 0 ? c - h.w + 0.05 : c + 0.02, s < 0 ? c - 0.02 : c + h.w - 0.05, 0.35, 2.95, -0.55, 0x2f6a66);
    }
    w.band(0, w.len, 5.4, 6.3, 0.02, ART.BAND);
    w.rect(0, w.len, 6.3, 9.6, 0, ART.STONE, WHITE);
    window(w, c, c * 0.55, 6.8, 8.9, { rim: TEAL });
    coping(w, 9.8, 0.35, 0.3, WHITE);
  }
  roof(m, p, 9.55, ART.SHEET, WHITE);
  const [x, z] = [-2.6, 0.6],
    n: [number, number, number] = [44, 26, 13];
  m.turned(x, z, [7, TOP - 0.4, 6.9, TOP + 0.5, 6.5, TOP + 0.6], n[lod], ART.STONE, WHITE);
  m.turned(x, z, [6.45, TOP + 0.5, 6.4, TOP + 3.2], n[lod], ART.STONE, WHITE);
  m.turned(x, z, [6.45, TOP + 3.1, 6.6, TOP + 3.2, 6.55, TOP + 4.2, 6.2, TOP + 4.3], n[lod], ART.BAND, { round: 22, once: true });
  for (let i = 0; i < 12 && lod < 2; i++) {
    const a = (i / 12) * Math.PI * 2;
    for (const w of walls(m, [[x + Math.cos(a) * 6.5 - Math.sin(a) * 0.7, z + Math.sin(a) * 6.5 + Math.cos(a) * 0.7], [x + Math.cos(a) * 6.5 + Math.sin(a) * 0.7, z + Math.sin(a) * 6.5 - Math.cos(a) * 0.7], [x, z]])) if (w.len < 2) window(w, w.len / 2, 0.55, TOP + 0.9, TOP + 2.9, { rim: TEAL });
  }
  dome(m, x, z, 6.25, TOP + 4.2, 7.2, { n, bulge: 0.08 });
  for (const q of MINARETS) minaret(m, q);
  return m;
}
