/**
 * Four old houses on the lane of Murad Khani that runs in from the river road (way w1293967406): mud walls round courts, timber frames, carved sash screens on the upper floors.
 * Roofs and courts are traced on the satellite picture of October 2022 (1 m, lean taken out), good to about 1.5 m. Looks: Turquoise Mountain's photos of the quarter's restored houses
 * (rose plaster between posts, arched doors, galleries with lobed arches, flat earth roofs over rafters). Which of these four is which real house is not known; fronts, doors and the
 * passage into the first court are guesses. Own axes of each house: z or x towards the lane as given in HOUSES.
 */
import { Wall, type Hole, type Lod, type Mesh } from '../khishti/mesh';
import { over } from '../idgah/shape';
import { ART } from './art';
import { FOOT, mesh, roof, walls, window } from './kit';
import { HOUSES, rect, type House, type P, type Side } from './plan';
const ROSE = { tint: 0xf4dccb },
  EARTH = { tint: 0xf7ebdb },
  MID = 3.05;
const timber = (w: Wall, a: number, b: number, y0: number, y1: number, d = 0.07) => w.slab(a, b, y0, y1, -0.02, d, ART.WOOD);
/** A double door of old wood under a pointed or lobed head. */
function door(w: Wall, c: number, half: number, top: number) {
  timber(w, c - half - 0.14, c + half + 0.14, 0, top + 0.16, 0.05);
  w.rect(c - half, c + half, 0.05, top, 0.07, ART.WOOD, { uv: [0, 0, 1, 1.4], tint: 0xe2d8ca });
  if (w.m.lod) return;
  timber(w, c - 0.035, c + 0.035, 0.05, top, 0.11);
  for (const s of [-1, 1]) for (const [y0, y1] of [[0.25, 0.95], [1.1, top - 0.15]]) w.slab(c + (s * half) / 2 - half * 0.34, c + (s * half) / 2 + half * 0.34, y0, y1, 0.06, 0.1, ART.WOOD, { tint: 0xcfc2b0 });
}
/** Carved screens side by side. */
function screens(w: Wall, a: number, b: number, y0: number, y1: number, d: number) {
  const n = Math.max(1, Math.round((b - a) / 1.15));
  w.rect(a, b, y0, y1, d, ART.CARVED, { uv: [0, 0, n, 1] });
  if (w.m.lod > 1) return;
  const s = (b - a) / n,
    h = y1 - y0;
  /* somebody is at home: real panes, lit at night */ for (let i = 0; i < n; i++) if ((i * 7 + Math.round(w.len * 3)) % 5 < 2) w.fill({ c: a + s * (i + 0.5), w: s * 0.35, y: y0 + h * 0.42, spring: y0 + h * 0.63, top: y0 + h * 0.78, sharp: 0.1 }, d + 0.015, ART.WINDOW, { tint: 0xe6d6c0 }, w.m.lod ? 5 : 8);
  if (w.m.lod) return;
  for (let i = 0; i <= n; i++) {
    const c = a + s * i;
    w.slab(Math.max(a, c - 0.055), Math.min(b, c + 0.055), y0, y1, d, d + 0.06, ART.WOOD);
  }
  w.slab(a, b, y0 + (y1 - y0) * 0.37, y0 + (y1 - y0) * 0.41, d, d + 0.09, ART.WOOD);
}
/** Eaves: ends of rafters under an earth roof that stands out a little. */
function eaves(w: Wall, y: number, out: number) {
  const n = Math.floor(w.len / (w.m.lod ? 1.8 : 0.55));
  if (w.m.lod < 2) for (let i = 0; i < n; i++) w.slab((w.len / n) * (i + 0.5) - 0.06, (w.len / n) * (i + 0.5) + 0.06, y - 0.16, y, 0, out - 0.06, ART.WOOD);
  w.slab(-out * 0.98, w.len + out * 0.98, y, y + 0.32, -0.5, out, ART.MUD, EARTH);
}
function side(w: Wall, k: Side, h: House, way?: [number, number]) {
  const { m, len: L } = w,
    o = h.rose ? ROSE : EARTH,
    top = h.high,
    gap = way ? [way[0] - way[1], way[0] + way[1]] : null,
    put = (a: number, b: number, y0: number, y1: number) => w.rect(a, b, y0, y1, 0, ART.MUD, o);
  if (gap) {
    put(0, gap[0], FOOT, MID);
    put(gap[1], L, FOOT, MID);
    put(gap[0], gap[1], 2.55, MID);
    timber(w, gap[0] - 0.16, gap[0], 0, 2.7, 0.08);
    timber(w, gap[1], gap[1] + 0.16, 0, 2.7, 0.08);
    timber(w, gap[0] - 0.3, gap[1] + 0.3, 2.5, 2.72, 0.1);
  } else put(0, L, FOOT, MID);
  /* stones at the foot */ for (const [a, b] of gap ? [[0, gap[0] - 0.16], [gap[1] + 0.16, L]] : [[0, L]]) w.slab(a, b, FOOT, 0.45, -0.02, 0.06, ART.STONE, { tint: 0xd2c2ac });
  const free = (c: number, r: number) => !gap || c + r < gap[0] - 0.3 || c - r > gap[1] + 0.3;
  if (k === 'bare') {
    put(0, L, MID, top);
    for (let c = 2.6; c < L - 2; c += 4.3) window(w, c, 0.36, 4.1, 5.2, { art: ART.PANES, d: 0.02 });
    return eaves(w, top, 0.22);
  }
  const n = Math.max(2, Math.round(L / 2.7)),
    s = L / n;
  for (let i = 0; i <= n; i++) {
    const c = Math.min(L - 0.09, Math.max(0.09, i * s));
    if (free(c, 0.1)) timber(w, c - 0.09, c + 0.09, 0.45, MID - 0.14);
  }
  for (let i = 0; i < n; i++) {
    const c = s * (i + 0.5);
    if (!free(c, 0.8)) continue;
    if (i % 3 === 1) door(w, c, 0.62, 2.05);
    else if (k === 'court' || i % 3 === 0) window(w, c, 0.5, 0.95, 2.35, { art: ART.CARVED, d: 0.03, rim: { tint: 0xc09a74 } });
    else window(w, c, 0.24, 1.5, 2.1, { art: ART.PANES, d: 0.03 });
  }
  timber(w, 0, L, MID - 0.14, MID + 0.12, 0.12);
  if (k === 'posts') {
    /* plaster between posts, a screen in every second field */ put(0, L, MID, top);
    for (let i = 0; i < n; i++) if (i % 2 === 0) screens(w, s * i + 0.2, s * (i + 1) - 0.2, MID + 0.5, top - 0.25, 0.04);
    for (let i = 0; i <= n; i++) timber(w, Math.max(0, i * s - 0.08), Math.min(L, i * s + 0.08), MID, top);
    return eaves(w, top, 0.45);
  }
  if (k === 'lane') {
    /* the upper floor stands out over the lane on beams */ const D = 0.55,
      a = 1.3,
      b = L - 1.3;
    put(0, L, MID, top);
    w.slab(a, b, MID + 0.1, MID + 0.5, -0.02, D, ART.WOOD);
    w.slab(a, b, MID + 0.5, top, -0.02, D - 0.02, ART.WOOD);
    screens(w, a, b, MID + 0.5, top - 0.06, D);
    if (!m.lod) for (let c = a + 0.3; c < b; c += 0.9) w.slab(c - 0.07, c + 0.07, MID - 0.06, MID + 0.1, 0, D + 0.12, ART.WOOD);
    return eaves(w, top, 0.9);
  }
  /* a gallery: screens set back, posts with lobed arches, a rail */ const D = -1.25,
    far = m.lod === 2;
  if (far) screens(w, 0, L, MID + 0.1, top, 0.03);
  else {
    const p = (a: number, y: number, d: number) => w.at(a, y, d),
      q = Math.max(3, Math.round(L / 1.75)),
      t = L / q,
      holes = Array.from({ length: q }, (_, i): Hole => ({ c: t * (i + 0.5), w: t / 2 - 0.1, y: MID, spring: top - 1.15, top: top - 0.45, sharp: 0.2 }));
    m.poly([p(0, MID + 0.1, 0), p(L, MID + 0.1, 0), p(L, MID + 0.1, D), p(0, MID + 0.1, D)], [0, 0, L / 1.3, 0, L / 1.3, 1, 0, 1], ART.WOOD);
    w.rect(0, L, MID + 0.1, top, D, ART.MUD, o);
    /* beams over it, and its two ends */ m.poly([p(0, top, D), p(L, top, D), p(L, top, 0), p(0, top, 0)], [0, 0, L / 1.3, 0, L / 1.3, 1, 0, 1], ART.WOOD, { ao: 0.7 });
    m.poly([p(0, MID, 0), p(0, MID, D), p(0, top, D), p(0, top, 0)], [0, 0, 0.5, 0, 0.5, 1.3, 0, 1.3], ART.MUD, o);
    m.poly([p(L, MID, D), p(L, MID, 0), p(L, top, 0), p(L, top, D)], [0, 0, 0.5, 0, 0.5, 1.3, 0, 1.3], ART.MUD, o);
    screens(w, 0.2, L - 0.2, MID + 0.15, top - 0.15, D + 0.03);
    over(w, 0, L, top - 1.15, top, holes, ART.WOOD);
    for (let i = 0; i <= q; i++) {
      const c = Math.min(L - 0.1, Math.max(0.1, i * t)),
        [x, , z] = p(c, 0, -0.1);
      m.turned(x, z, [0.11, MID + 0.1, 0.11, MID + 0.5, 0.07, MID + 0.62, 0.085, MID + 1.3, 0.06, top - 1.4, 0.11, top - 1.15], m.lod ? 5 : 8, ART.WOOD);
    }
    w.slab(0, L, MID + 0.85, MID + 0.94, -0.13, -0.05, ART.WOOD);
    if (!m.lod) for (let c = 0.12; c < L; c += 0.2) w.rect(c - 0.02, c + 0.02, MID + 0.1, MID + 0.86, -0.09, ART.WOOD);
  }
  eaves(w, top, 0.5);
}
function house(m: Mesh, h: House) {
  const B = rect(-h.x, h.x, -h.z, h.z),
    W = walls(m, B),
    top = h.high + 0.12;
  W.forEach((w, i) => side(w, h.sides[i], h, h.way && i % 2 === 0 ? [i ? h.x - h.way[0] : h.x + h.way[0], h.way[1]] : undefined));
  if (h.way) {
    const [c, r] = h.way;
    for (const [a, b] of [[[c - r, h.z], [c - r, -h.z]], [[c + r, -h.z], [c + r, h.z]]] as [P, P][]) new Wall(m, ...a, ...b).rect(0, 2 * h.z, FOOT, 2.6, 0, ART.MUD, h.rose ? ROSE : EARTH);
    m.lie(rect(c - r, c + r, -h.z, h.z).reverse().map(([x, z]) => [x, 2.56, z]), ART.WOOD, { ao: 0.6 });
  }
  if (!h.court) return roof(m, B, top, ART.MUD);
  const [x0, x1, z0, z1] = h.court;
  for (const q of [rect(-h.x, h.x, z1, h.z), rect(-h.x, h.x, -h.z, z0), rect(-h.x, x0, z0, z1), rect(x1, h.x, z0, z1)]) roof(m, q, top, ART.MUD);
  /* its four fronts look inwards */ const c = rect(x0, x1, z0, z1);
  c.forEach((a, i) => side(new Wall(m, ...c[(i + 1) % 4], ...a), i % 2 ? 'posts' : 'court', h));
  roof(m, c, 0.03, ART.SLABS, { tint: 0xd9cdb8 });
}
export const built = (i: number) => (lod: Lod) => {
  const m = mesh(lod);
  house(m, HOUSES[i]);
  if (!i) yard(m);
  return m;
};
/** The narrow yard between the first two houses: paved, closed by walls at both ends. In the axes of the first house. */
function yard(m: Mesh) {
  for (const x of [-9.4, 13])
    for (const s of [0, 1]) {
      const w = s ? new Wall(m, x + 0.35, -5.3, x + 0.35, -11) : new Wall(m, x, -11, x, -5.3);
      w.rect(0, w.len, FOOT, 2.7, 0, ART.MUD, EARTH);
      w.slab(0, w.len, 2.6, 2.85, -0.35, 0.08, ART.MUD, EARTH);
    }
}
