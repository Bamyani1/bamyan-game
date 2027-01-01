/**
 * Haji Yaqub mosque at the crossing in Shahr-e Naw, and Wazir Akbar Khan mosque.
 * No free photo shows either as a whole. From the open map (ways w943475154, w42461861, w944573297, w944573298) and the satellite picture of October 2022: outlines, roofs,
 * domes and their colours, heights by lean and shadow (Haji Yaqub about 9 m; Wazir Akbar Khan 7 m, its minaret 30 m by the shadow over the roof, good to about 4 m).
 * News photos of 2022 and 2020 show of Wazir Akbar Khan the open white and blue storeys of the minaret over the trees, cream walls and tall panes.
 * Guesses: every window, door and wall colour of Haji Yaqub, the sides and the low houses of Wazir Akbar Khan, where exactly the foot of the minaret stands.
 */
import { Wall, type Lod, type Mesh } from '../khishti/mesh';
import { over } from '../idgah/shape';
import { leaf } from '../khishti/leaf';
import { ART } from './art';
import { coping, CREAM, DARK, dome, FOOT, GREY, mesh, roof, seg, TEAL, walls, WHITE, window } from './kit';
import { ANNEX, HALL, LODGE, rect, sides, STRIP, TOWER, YAQUB, type P } from './plan';
const TIN = { tint: 0xa9c6cf };
/** A shut door in a shallow porch with a pointed arch. */
function door(w: Wall, c: number, half: number, top: number) {
  w.slab(c - half - 0.7, c + half + 0.7, FOOT, top + 0.9, 0, 0.5, ART.TRAVERTINE);
  w.slab(c - half - 0.9, c + half + 0.9, top + 0.9, top + 1.15, 0, 0.7, ART.STONE, WHITE);
  window(w, c, half, 0.1, top, { art: ART.TILES, rim: TEAL, d: 0.53 });
  w.rect(c - half * 0.8, c + half * 0.8, 0.05, top * 0.6, 0.56, ART.STONE, DARK);
  if (w.m.lod < 2) for (const s of [-1, 1]) leaf(w.m, w, s < 0 ? c - half * 0.78 : c + 0.02, s < 0 ? c - 0.02 : c + half * 0.78, 0.08, top * 0.58, 0.62, 0x5b4630);
  w.slab(c - half - 1.2, c + half + 1.2, FOOT, 0.12, 0, 1.6, ART.SLABS);
}
export function yaqub(lod: Lod) {
  const m = mesh(lod),
    top = 9;
  for (const [i, w] of walls(m, YAQUB).entries()) {
    const n = i % 2 ? 4 : 7,
      s = w.len / n;
    w.rect(0, w.len, 0.7, top - 1.5, 0, ART.STONE, WHITE);
    w.slab(-0.09, w.len + 0.09, FOOT, 0.7, -0.1, 0.1, ART.STONE, GREY);
    w.band(-0.05, w.len + 0.05, top - 1.5, top - 0.5, 0.05, ART.BAND);
    w.rect(0, w.len, top - 0.5, top, 0, ART.STONE, WHITE);
    coping(w, top + 0.1, 0.3, 0.3);
    for (let j = 0; j < n; j++) {
      const c = s * (j + 0.5);
      if (i === 3 && j === 1) continue;
      window(w, c, 0.85, 1.3, 3.9, { rim: TEAL });
      window(w, c, 0.85, 4.7, 7.1, { rim: TEAL });
    }
    if (lod < 2) for (let j = 0; j <= n; j++) w.slab(Math.max(0, s * j - 0.25), Math.min(w.len, s * j + 0.25), 0.7, top - 1.5, 0, 0.18, ART.TRAVERTINE);
    if (i === 3) door(w, s * 1.5, 1.2, 3.8);
  }
  roof(m, YAQUB, top - 0.25);
  for (const w of walls(m, sides(0.5, 0.5, 2.9))) w.rect(0, w.len, top - 0.3, top + 1.1, 0, ART.STONE, WHITE), window(w, w.len / 2, 0.4, top + 0.1, top + 0.95);
  roof(m, sides(0.5, 0.5, 2.9), top + 1.1);
  dome(m, 0.5, 0.5, 2.75, top + 1.1, 2.9, { art: ART.SHEET, look: { tint: 0xf4f4f0 }, n: [28, 18, 9] });
  /* the low room beside it under a light roof of tin */ for (const [i, w] of walls(m, ANNEX).entries()) {
    w.rect(0, w.len, FOOT, 4.2, 0, ART.STONE, CREAM);
    coping(w, 4.3, 0.2, 0.3, TIN);
    for (let j = 0; j < 4; j++) if (i !== 1) w.rect(1.2 + j * 2.5, 2.6 + j * 2.5, 1.2, 3, 0.03, ART.PANES, { uv: [0, 0, 1, 1] });
  }
  roof(m, ANNEX, 4.25, ART.SHEET, TIN);
  return m;
}
function openTower(m: Mesh, [x, z]: P) {
  const BLUE = { tint: 0x8fc3dc },
    lod = m.lod;
  for (const w of walls(m, sides(x, z, 1.7, 4))) w.rect(0, w.len, FOOT, 9, 0, ART.BRICK), coping(w, 9.3, 0.4, 0.25);
  roof(m, sides(x, z, 1.7, 4), 9.05);
  let y = 9.2;
  for (const [r, h] of [[1.45, 5.2], [1.3, 4.8], [1.12, 4.4]]) {
    const p = sides(x, z, r, 8);
    for (const w of walls(m, p)) {
      const t = 0.2;
      w.rect(0, t, y, y + h, 0, ART.STONE, BLUE);
      w.rect(w.len - t, w.len, y, y + h, 0, ART.STONE, BLUE);
      if (lod < 2) over(w, 0, w.len, y + h * 0.62, y + h - 0.2, [{ c: w.len / 2, w: w.len / 2 - t, y, spring: y + h * 0.62, top: y + h * 0.86, sharp: 0.4 }], ART.STONE, WHITE);
      w.slab(-0.1, w.len + 0.1, y + h - 0.3, y + h, -0.3, 0.16, ART.STONE, WHITE);
      w.slab(0, w.len, y, y + 0.55, -0.1, 0.05, ART.STONE, BLUE);
    }
    roof(m, p, y + h);
    /* the stair inside */ m.turned(x, z, [0.42, y, 0.42, y + h], seg(m, 8, 6, 4), ART.STONE, WHITE);
    y += h;
  }
  dome(m, x, z, 1.05, y, 2.1, { art: ART.STONE, look: BLUE, n: [14, 9, 6] });
}
export function wazir(lod: Lod) {
  const m = mesh(lod),
    LOW = 7;
  for (const [i, w] of walls(m, HALL).entries()) {
    const n = i % 2 ? 5 : 8,
      s = w.len / n;
    w.rect(0, w.len, 0.6, LOW, 0, ART.STONE, CREAM);
    w.slab(-0.09, w.len + 0.09, FOOT, 0.6, -0.1, 0.1, ART.STONE, GREY);
    w.slab(-0.6, w.len + 0.6, LOW - 0.35, LOW, -0.4, 0.62, ART.STONE, WHITE);
    for (let j = 0; j < n; j++) {
      const c = s * (j + 0.5);
      if (i === 0 && j === 3) continue;
      /* tall panes between slim piers, a blue strip over them */ w.rect(c - s * 0.36, c + s * 0.36, 0.9, 5.2, 0.03, ART.PANES, { uv: [0, 0, 2, 2] });
      if (lod < 2) w.band(c - s * 0.36, c + s * 0.36, 5.4, 6.1, 0.04, ART.BAND);
      if (lod < 2 && j) w.slab(s * j - 0.22, s * j + 0.22, 0.6, LOW - 0.35, 0, 0.45, ART.STONE, WHITE);
    }
    if (i === 0) door(w, s * 3.5, 1.5, 4.4);
  }
  roof(m, HALL, LOW - 0.05);
  /* the higher part in the east */ const E = rect(2.6, 16.5, -10.1, 10.1);
  for (const w of walls(m, E)) w.rect(0, w.len, LOW - 0.1, LOW + 1, 0, ART.STONE, CREAM), coping(w, LOW + 1.1, 0.2, 0.2);
  roof(m, E, LOW + 1, ART.SHEET, { tint: 0xc3cdd2 });
  m.turned(-8, -2.2, [4.4, LOW - 0.1, 4.3, LOW + 0.8], seg(m, 30, 18, 9), ART.BAND, { round: 16 });
  dome(m, -8, -2.2, 4.15, LOW + 0.75, 2.9, { art: ART.SHEET, look: { tint: 0xd6d2c6 }, n: [34, 20, 10] });
  for (const [p, h, o] of [[STRIP, 3.6, WHITE], [LODGE, 4.6, TIN]] as const) {
    for (const w of walls(m, p)) {
      const n = Math.floor(w.len / 2.9);
      w.rect(0, w.len, FOOT, h, 0, ART.STONE, CREAM);
      coping(w, h + 0.1, 0.25, 0.25);
      for (let j = 0; j < n; j++) w.rect((w.len / n) * (j + 0.5) - 0.8, (w.len / n) * (j + 0.5) + 0.8, 1, 2.9, 0.03, ART.PANES, { uv: [0, 0, 1, 1] });
    }
    roof(m, p, h, ART.SHEET, o);
  }
  openTower(m, TOWER);
  /* the yard between them: a shut gate to the street, a wall in the east */ const g = new Wall(m, -1.3, 26.1, 2.6, 27.1);
  leaf(m, g, 0.1, g.len - 0.1, 0.05, 2.4, 0.02, 0x50565a);
  const e = new Wall(m, 14.2, 12.6, 16.9, 10.3);
  e.slab(0, e.len, FOOT, 2.6, -0.25, 0, ART.STONE, CREAM);
  return m;
}
