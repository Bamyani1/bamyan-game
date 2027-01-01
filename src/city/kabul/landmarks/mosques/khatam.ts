/**
 * Khatam-un-Nabiyyin mosque and university on Darulaman Road.
 * Plan: OpenStreetMap (ways w929117391 to 394, w930589335 to 337, 340, 535, 1348320839), moved by what the two satellite pictures of 2022 show of the lean.
 * Heights and fronts: photos of RFE/RL (from the west), of Wikimapia 12181553 (from the gate's roof down the court, and over the library) and of Wikimedia Commons
 * "Blue mosaic mosque, Kabul" (from the road); the dome, 23.5 m wide on the satellite picture, gives their scale: dome 33 m, minarets 45 m, good to about 2 m.
 * Guesses: the gate on the road, the north-east side, the side gate's depth, the university's court side and its height (counted floors of 3.5 m), all walls round the grounds but the library's.
 * Own axes: x from the middle of the dome along the court to the road, z to the south-west.
 */
import { Wall, type Hole, type Lod, type Mesh } from '../khishti/mesh';
import { hoop, over, reveal } from '../idgah/shape';
import { leaf } from '../khishti/leaf';
import { ART } from './art';
import { coping, CREAM, DARK, dome, fence, FOOT, GOLD, mesh, roof, seg, TEAL, walls, WHITE, window } from './kit';
import { rect, sides, turned, type P, LIBRARY, BOW, RING } from './plan';
/** Ground kept even round the mosque: closed for him. */
/** The round towers at the ends of the ring: x, z. */
const ENDS: P[] = [[-134, 85.6], [-71, 86], [-61.5, 142.5], [-71, 170], [-133.5, 170.6], [-145, 142.4]];
const LOW = 8,
  HIGH = 17.2,
  OUT = 21.5,
  IN = 16,
  COURT = { x0: 27, x1: 57.6, z: 9.5, ne: 22.5, sw: 18.5, top: 7.4 },
  MINARET = { x: 30, z: 8.9 },
  GATE = { x0: 57.4, x1: 69.6, z: 5.6, top: 10.8 },
  PORTAL = { x: 28, z: 5.2, top: 17.3 },
  SIDE = { x0: 11.5, x1: 23.5, z: 22.6, top: 11.2 };
const band = (w: Wall, y: number, high = 1, d = 0.05) => w.band(-d, w.len + d, y, y + high, d, ART.BAND);
/** A green round column before a corner. */
const column = (m: Mesh, [x, z]: P, r: number, y0: number, y1: number) => m.turned(x, z, [r, y0, r, y1], seg(m, 14, 9, 5), ART.STONE, { tint: 0xc3c19a });
/** Stone wall with a grey foot, deep pointed recesses with a window in each, blue band and coping. */
function front(w: Wall, y0: number, y1: number, n: number, o: { half?: number; top?: number; foot?: boolean } = {}) {
  const half = o.half ?? 1.75,
    top = o.top ?? y1 - 2.1,
    sill = y0 + (o.foot ? 0.9 : 0.5),
    step = w.len / Math.max(1, n),
    holes = Array.from({ length: n }, (_, i): Hole => ({ c: step * (i + 0.5), w: half, y: sill, spring: top - half * 1.1, top, sharp: 0.45, deep: 0.8, back: ART.TRAVERTINE }));
  w.field(0, w.len, y0, y1 - 1.3, holes, ART.TRAVERTINE);
  if (o.foot) w.slab(-0.1, w.len + 0.1, FOOT, sill - 0.1, -0.2, 0.12, ART.STONE, { tint: 0xcfccc4 });
  for (const h of holes) {
    window(w, h.c, half * 0.55, sill + 0.5, top - 0.9, { d: w.m.lod ? 0.07 : -0.74 });
    if (!w.m.lod) hoop(w, h, 0.16, 0.05, CREAM);
  }
  w.rect(0, w.len, y1 - 1.3, y1, 0, ART.TRAVERTINE);
  band(w, y1 - 1.25);
  coping(w, y1, 0.25, 0.22);
}
/** A tall tiled gateway: blue border, pointed vault, shut door with a tiled field over it. */
function gateway(w: Wall, c: number, half: number, top: number, arch: number, deep: number) {
  const { m } = w,
    a = half * 0.66,
    h: Hole = { c, w: a, y: 0, spring: arch - a * 1.15, top: arch, sharp: 0.42 },
    d0 = 0.06;
  w.rect(c - half, c + half, FOOT, 0, 0, ART.STONE, WHITE);
  for (const s of [-1, 1]) w.rect(s < 0 ? c - half : c + a, s < 0 ? c - a : c + half, 0, h.spring, 0, ART.TRAVERTINE);
  over(w, c - half, c + half, h.spring, top, [h], ART.TILES);
  for (const s of [-1, 1]) {
    const [p, q] = s < 0 ? [c - half, c - half + 0.9] : [c + half - 0.9, c + half],
      n = Math.round(top / 2.4);
    for (let i = 0; i < n; i++) w.rect(p + 0.08, q - 0.08, (top / n) * i + 0.1, (top / n) * (i + 1) - 0.1, d0, ART.TILES, { uv: [0.1, 0, 0.9, 1] });
  }
  w.band(c - half, c + half, top - 1.1, top - 0.1, d0, ART.BAND);
  w.slab(c - half - 0.15, c + half + 0.15, top - 0.1, top + 0.3, -0.6, 0.2, ART.STONE, CREAM);
  const back = m.lod < 2 ? -deep : 0.04;
  if (m.lod < 2) {
    hoop(w, h, 0.3, 0.1, TEAL);
    reveal(w, h, 0, -deep, CREAM);
    m.lie([w.at(c - a, 0.05, -deep), w.at(c + a, 0.05, -deep), w.at(c + a, 0.05, 0.1), w.at(c - a, 0.05, 0.1)].reverse(), ART.SLABS);
  }
  w.fill(h, back, ART.TRAVERTINE, { ao: 0.75 }, seg(m, 14, 8, 2));
  if (m.lod === 2) return w.rect(c - a * 0.6, c + a * 0.6, 0, arch * 0.34, 0.08, ART.STONE, DARK);
  window(w, c, a * 0.72, arch * 0.4, arch - a * 0.75, { art: ART.TILES, rim: WHITE, d: back + 0.05 });
  w.rect(c - a * 0.6, c + a * 0.6, 0, arch * 0.34, back + 0.05, ART.STONE, DARK);
  leaf(m, w, c - a * 0.56, c - 0.02, 0.05, arch * 0.33, back + 0.14, 0x6a5230);
  leaf(m, w, c + 0.02, c + a * 0.56, 0.05, arch * 0.33, back + 0.14, 0x6a5230);
}
function minaret(m: Mesh, x: number, z: number) {
  const n = seg(m, 20, 12, 7),
    ring = (p: number[], art: number, o = {}) => m.turned(x, z, p, n, art, o);
  ring([2.45, FOOT, 2.45, 1.6], ART.STONE, WHITE);
  ring([2.4, 1.6, 2.35, 15], ART.BRICK);
  ring([2.4, 15, 2.62, 15.5, 2.62, 16.3, 1.6, 16.5], ART.BAND, { round: 9 });
  ring([1.58, 16.4, 1.5, 33.8], ART.LOZENGE, { round: 4 });
  ring([1.5, 33.8, 1.75, 34.5, 2.2, 35.3, 2.45, 36.1], ART.STONE, { tint: 0x4d8f80 });
  ring([2.5, 36.1, 2.5, 37.3, 2.3, 37.35, 2.3, 36.4, 1.1, 36.4], ART.TRAVERTINE);
  ring([1.05, 36.4, 1.05, 40.4], ART.WINDOW);
  const p = sides(x, z, 2);
  for (const w of walls(m, p)) {
    w.rect(0, 0.22, 36.4, 40, 0, ART.TRAVERTINE);
    w.rect(w.len - 0.22, w.len, 36.4, 40, 0, ART.TRAVERTINE);
    if (m.lod < 2) over(w, 0, w.len, 38.9, 40.3, [{ c: w.len / 2, w: w.len / 2 - 0.2, y: 37, spring: 38.9, top: 39.8, sharp: 0.45 }], ART.TRAVERTINE);
    else w.rect(0, w.len, 39.2, 40.3, 0, ART.TRAVERTINE);
  }
  ring([2.2, 40.2, 2.5, 40.5, 2.5, 41, 1.1, 41.2], ART.TRAVERTINE);
  ring([1.05, 41.1, 1.02, 43.7], ART.STONE, { tint: 0x3f8f86 });
  ring([1.05, 43.7, 1.25, 43.8, 1.25, 44, 1.1, 44.05], ART.STONE, GOLD);
  dome(m, x, z, 1.12, 44, 1.3, { look: {}, n: [16, 10, 6] });
}
export function mosque(lod: Lod) {
  const m = mesh(lod),
    low = sides(0, 0, OUT),
    high = sides(0, 0, IN),
    /* the side towards Mecca is the fourth from the court, turned by 45 degrees */ QIBLA = 3;
  walls(m, low).forEach((w, i) => i !== 0 && front(w, 0, LOW, 3, { foot: true }));
  walls(m, high).forEach((w, i) => {
    front(w, LOW, HIGH, i ? 1 : 0, { half: 1.25, top: 13.4 });
    if (i === QIBLA || !i) return;
    /* a bay stands out under each window */ if (m.lod < 2) w.slab(w.len / 2 - 2.6, w.len / 2 + 2.6, LOW, LOW + 2.1, 0, 0.5, ART.TRAVERTINE);
  });
  roof(m, low, LOW - 0.25);
  roof(m, high, HIGH - 0.25);
  if (lod < 2) {
    for (const c of sides(0, 0, OUT + 0.15)) column(m, c, 0.5, 0, LOW - 1.3);
    for (const c of sides(0, 0, IN + 0.1)) column(m, c, 0.45, LOW, HIGH - 1.3);
  }
  const n: [number, number, number] = [64, 36, 18];
  m.turned(0, 0, [13.6, HIGH - 0.3, 13.5, HIGH + 0.3, 12.7, 19.3, 12.5, 19.7], n[lod], ART.RIBS, { round: 24, once: true });
  m.turned(0, 0, [12.5, 19.6, 12.35, 20.3, 11.95, 20.35], n[lod], ART.BAND, { round: 30, once: true });
  dome(m, 0, 0, 11.9, 20.2, 12.9, { n, bulge: 0.035 });
  if (lod < 2) m.turned(0, 0, [12.02, 20.6, 12.2, 22.3], n[lod], ART.LOZENGE, { round: 40, once: true, tint: 0xe8d9a0 });
  /* the niche of prayer stands out with its half dome */ const q = Math.SQRT1_2,
    D = 20.6,
    bay = sides(-D * q, D * q, 3.5, 8, 0);
  for (const w of walls(m, bay)) {
    w.rect(0, w.len, FOOT, LOW + 0.3, 0, ART.TRAVERTINE);
    w.rect(w.len / 2 - 0.95, w.len / 2 + 0.95, 1.1, 6.6, 0.05, ART.TILES);
    band(w, LOW - 0.9);
  }
  m.turned(-18.4 * q, 18.4 * q, [5.3, LOW - 0.3, 5.3, LOW + 0.4], seg(m, 32, 20, 10), ART.TRAVERTINE);
  dome(m, -18.4 * q, 18.4 * q, 5.15, LOW + 0.35, 5.3, { look: { tint: 0xd8f4ff } });
  /* the portal at the head of the court, between the minarets */ const P = PORTAL;
  for (const [i, w] of walls(m, rect(IN - 1, P.x, -P.z, P.z)).entries()) {
    if (i === 1) gateway(w, P.z, P.z, P.top, 14.5, 3.6);
    else w.rect(0, w.len, FOOT, P.top, 0, ART.TRAVERTINE), band(w, P.top - 1.1), coping(w, P.top + 0.3);
  }
  roof(m, rect(IN - 1, P.x, -P.z, P.z), P.top);
  for (const s of [-1, 1]) minaret(m, MINARET.x, s * MINARET.z);
  /* the gateway on the side, with a small dome behind */ const S = SIDE;
  for (const [i, w] of walls(m, rect(S.x0, S.x1, 12, S.z)).entries()) {
    if (!i) gateway(w, w.len / 2, 3.6, S.top, 9, 1.6);
    w.rect(0, i ? w.len : w.len / 2 - 3.6, FOOT, i ? S.top - 0.6 : 8.4, 0, ART.TRAVERTINE);
    if (!i) w.rect(w.len / 2 + 3.6, w.len, FOOT, 8.4, 0, ART.TRAVERTINE);
    coping(w, i ? S.top - 0.5 : 8.5);
  }
  roof(m, rect(S.x0, S.x1, 12, S.z), 8.3);
  m.turned((S.x0 + S.x1) / 2, 17.2, [2.9, 8.2, 2.8, 9.7], seg(m, 20, 12, 7), ART.BAND, { round: 10 });
  dome(m, (S.x0 + S.x1) / 2, 17.2, 2.75, 9.6, 3.1);
  return m;
}
/** The arcades on both sides of the court, and the gate on the road. */
export function court(lod: Lod) {
  const m = mesh(lod),
    C = COURT,
    G = GATE;
  for (const [a, b] of [[-C.ne, -C.z], [C.z, C.sw]]) {
    const q = rect(OUT - 2, C.x1 + 0.2, a, b);
    for (const [i, w] of walls(m, q).entries()) front(w, 0, C.top, i % 2 ? 2 : 9, { foot: true, half: 1.45 });
    roof(m, q, C.top - 0.25);
    /* rooms beside the gate */ const r = rect(C.x1, G.x1 - 1.6, a + 1, b);
    for (const [i, w] of walls(m, r).entries()) front(w, 0, C.top + 0.9, i % 2 ? 2 : 3, { foot: true, half: 1.3 });
    roof(m, r, C.top + 0.6);
  }
  for (const [i, w] of walls(m, rect(G.x0, G.x1, -G.z, G.z)).entries()) {
    if (i % 2) gateway(w, G.z, 4.4, G.top, 8.8, 2.2);
    for (const [a, b] of i % 2 ? [[0, G.z - 4.4], [G.z + 4.4, 2 * G.z]] : [[0, w.len]]) w.rect(a, b, FOOT, G.top - 1, 0, ART.TRAVERTINE);
    coping(w, G.top - 0.8);
  }
  roof(m, rect(G.x0, G.x1, -G.z, G.z), G.top - 1);
  m.turned(62.6, 0, [3.5, G.top - 1, 3.4, G.top + 0.9], seg(m, 24, 14, 8), ART.BAND, { round: 12 });
  dome(m, 62.6, 0, 3.3, G.top + 0.8, 3.9);
  m.turned(62.5, -17.5, [2, C.top + 0.5, 1.9, C.top + 1.2], seg(m, 20, 12, 6), ART.BAND, { round: 7 });
  dome(m, 62.5, -17.5, 1.85, C.top + 1.1, 2.2);
  /* paving and basin */ roof(m, rect(OUT, C.x1, -C.z, C.z), 0.05, ART.SLABS);
  roof(m, rect(G.x1 - 1.7, 70.6, -25.4, 24.7), 0.04, ART.SLABS);
  roof(m, rect(-33.9, 70, 18, 24.7), 0.03, ART.SLABS);
  for (const w of walls(m, sides(45, 0, 3.4))) w.slab(0, w.len, 0, 0.5, -0.35, 0, ART.STONE, WHITE);
  roof(m, sides(45, 0, 3.2), 0.36, ART.STONE, { tint: 0x5f9d9f });
  fence(m, [[70.6, 24.8], [70.6, -25.5], [-34, -25.5], [-34, 24.8], [70.6, 24.8]], [[0, 20.6, 29], [2, 21, 26]]);
  return m;
}
/** A house of the university: brick piers, white fields, pointed windows, blue band. */
function school(m: Mesh, p: P[], floors: number, high: number, step = 3.5, arches = false) {
  const top = floors * high + 1.2;
  for (const w of walls(m, p)) {
    const n = Math.floor(w.len / step);
    w.rect(0, w.len, FOOT, top, 0, ART.BRICK);
    band(w, top - 1.15, 0.8, 0.03);
    coping(w, top, 0.22, 0.12);
    if (!n) continue;
    const s = w.len / n;
    for (let i = 0; i < n; i++) {
      const c = s * (i + 0.5),
        a = Math.min(1.25, s * 0.34);
      if (!arches || m.lod === 2) w.rect(c - a, c + a, 0.9, top - 1.7, 0.02, ART.STONE, WHITE);
      for (let f = 0; f < floors; f++) {
        const y = f * high + (f ? 0.9 : 1);
        window(w, c, a * (arches ? 1 : 0.72), y, y + high * 0.66, { d: 0.05, rim: arches ? WHITE : undefined });
      }
      if (i && m.lod < 2) w.slab(s * i - 0.28, s * i + 0.28, FOOT, top - 1.25, 0, 0.24, ART.BRICK);
    }
  }
  roof(m, p, top - 0.4);
}
export function university(lod: Lod) {
  const m = mesh(lod);
  school(m, LIBRARY, 2, 3.9, 4, true);
  school(m, BOW, 3, 3.6, 3.6, true);
  school(m, RING, 4, 3.5);
  for (const [x, z] of ENDS) {
    const p = sides(x, z, 4.4, 10);
    school(m, p, 5, 3.5, 2.6);
  }
  /* the round bed in the middle of the place */ m.turned(-46, 25, [6.2, FOOT, 6.2, 0.35, 5.8, 0.35, 5.8, 0.2], seg(m, 32, 20, 10), ART.STONE, WHITE);
  m.turned(-46, 25, [5.8, 0.2, 2, 0.45, 0, 0.5], seg(m, 32, 20, 10), ART.LEAF);
  m.turned(-46, 25, [1.5, 0.3, 1.5, 0.95, 1.2, 0.95, 1.2, 0.7, 0, 0.7], 12, ART.STONE, WHITE);
  return m;
}
