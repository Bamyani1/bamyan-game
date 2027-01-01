/** Kabul City Centre and the glass tower: plan.ts. Pure: runs in the worker. */
import { lathe, slab } from '../../../brick/bits';
import { Mesh, prism, type Built, type Hole, type Lod, type P } from '../../../brick/mesh';
import { glass, letters, rows, sides, type Side } from '../kit';
import { GROUND, H, MID as AT, NORTH, SOUTH, TOWER } from './plan';
export { GROUND };
export const MID = AT;
export const BLOCKS = ['north', 'south', 'tower'] as const;
const FLOOR = 3.5;
/** The glazed parapet round a roof: pale green panes between dark posts, the top rail. */
function crown(m: Mesh, F: Side, y: number, h = 1.9) {
  const n = Math.round(F.len / 1.5),
    w = F.len / n;
  m.quad([F(0, y, -0.1), F(F.len, y, -0.1), F(F.len, y + h, -0.1), F(0, y + h, -0.1)], [0, 0, F.len, 0, F.len, h, 0, h], 'mint');
  m.quad([F(F.len, y, -0.16), F(0, y, -0.16), F(0, y + h, -0.16), F(F.len, y + h, -0.16)], [0, 0, F.len, 0, F.len, h, 0, h], 'mint', 0.8);
  if (m.lod > 1) return;
  for (let i = 0; i <= n; i++) slab(m, F, Math.max(0, i * w - 0.04), Math.min(F.len, i * w + 0.04), y, y + h, -0.18, -0.05, 'dark');
  for (const t of [0, h * 0.5, h - 0.07]) slab(m, F, 0, F.len, y + t, y + t + 0.07, -0.18, -0.05, 'dark', false);
}
/** Curtain wall let into the stone; round: its top is an arch. */
const bay = (a0: number, a1: number, y0: number, y1: number, rise = 0): Hole => ({ a: (a0 + a1) / 2, y: y0, w: (a1 - a0) / 2, h: y1 - y0 - rise, rise, tip: 0, deep: 0.25, back: null, door: true });
function front(m: Mesh, F: Side, foot: number, roof: number, holes: Hole[]) {
  m.sheet(F, 0, F.len, foot - 1.5, roof, { skin: 'tan', holes: holes.map((h) => (m.lod > 2 ? { ...h, door: false, back: 'greenpane', w: Math.max(0.86, h.w) } : h)), foot });
  if (m.lod > 2) return;
  for (const h of holes) glass(m, F, h.a - h.w, h.a + h.w, h.y, h.y + h.h + (h.rise ?? 0), 'greenpane', 1.45, h.h < 2.4 ? h.h : FLOOR, -0.25);
}
/** Shops at the foot: glass between piers, a dark fascia, a canopy. */
function shops(m: Mesh, F: Side, foot: number, h = 4.2) {
  glass(m, F, 0.5, F.len - 0.5, foot, foot + h - 0.9, 'greenpane', 2.4, h - 0.9, 0.04);
  slab(m, F, 0.3, F.len - 0.3, foot + h - 0.9, foot + h, 0, 0.35, 'zinc');
  /* not in the level that people walk on, or the crowd of the pavement stands on top */ if (m.lod !== 2) slab(m, F, 0.3, F.len - 0.3, foot + h - 0.12, foot + h, 0.35, 1.9, 'mint');
  if (m.lod < 2) for (let a = 0.5; a < F.len; a += (F.len - 1) / Math.max(1, Math.round((F.len - 1) / 4.8))) slab(m, F, a - 0.22, a + 0.22, foot - 0.5, foot + h - 0.9, 0, 0.16, 'tan');
}
function roofOf(m: Mesh, pts: P[], y: number) {
  prism(m, pts, { y0: y - 0.5, roof: y, skin: 'tan', roofSkin: 'cement' });
}
const box = (m: Mesh, [x, z]: P, a: number, b: number, y: number, h: number, skin: 'white' | 'cement' | 'tin' | 'greenpane' = 'white', turn = 0.93) => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  prism(m, [[-a, -b], [-a, b], [a, b], [a, -b]].map(([u, v]): P => [x + u * c + v * s, z - u * s + v * c]), { y0: y - 0.2, roof: y + h, skin, roofSkin: 'cement' });
};
function north(m: Mesh) {
  const g = 7.7,
    top = H.north - 1.9,
    at = (k: number) => g + 4.6 + k * FLOOR;
  for (const F of sides(NORTH)) {
    m.seed += 13;
    const L = F.len,
      west = F.n[0] < -0.6 && L > 25,
      east = F.n[0] > 0.6 && F.n[1] < 0.5,
      tip = L < 10 && !east;
    /* the long front on the street: letters on a bare pier, ribbons, large panes with round shoulders on the top floor */
    if (west) {
      /* seen from outside its right end is the south; the north corner lies at the left */ const s = F.A[1] < F.B[1] ? 1 : -1,
        a = (v: number) => (s > 0 ? v : L - v),
        span = (u: number, v: number): [number, number] => (s > 0 ? [u, v] : [L - v, L - u]),
        holes: Hole[] = [bay(...span(0.9, 3.9), at(0), top - 2.6, 1.3), bay(...span(7.5, 8.6), at(0), top - 2)];
      for (const [u, v] of [[9.4, 15], [17, L - 1.2]] as const) {
        for (let k = 0; k < 8; k++) holes.push(bay(...span(u, v), at(k) + 1.05, at(k) + 2.55));
        holes.push(bay(...span(u, v), at(8) + 0.5, top - 1.6, 0.9));
      }
      front(m, F, g, top, holes);
      if (m.lod < 3) {
        const t = 'KABUL CITY',
          size = 1.75;
        let y = top - 7;
        for (const c of t) {
          if (c !== ' ') letters(m, F, c, a(5.75) - size / 3, y, size, { d: 0.16, hue: 'green', stroke: 0.17 });
          y -= c === ' ' ? 1.5 : 2.45;
        }
        letters(m, F, 'CENTRE', a(5.75) - 1.75, y + 0.6, 0.72, { d: 0.16, hue: 'green', stroke: 0.18 });
      }
      shops(m, F, g);
    } else if (east || tip) {
      /* the curtain wall, its top panes round between slim piers */ const n = Math.max(1, Math.round((L - 1.4) / 3.3)),
        w = (L - 1.4) / n,
        holes: Hole[] = [bay(0.7, L - 0.7, g + 0.2, at(7) - 0.2)];
      for (let i = 0; i < n; i++) holes.push(bay(0.7 + i * w + 0.18, 0.7 + (i + 1) * w - 0.18, at(7), top - 1.5, w * 0.3));
      front(m, F, g, top, holes);
    } else m.sheet(F, 0, L, g - 1, top, { skin: 'tan', foot: g, holes: rows(m, L, { y: at(0), storey: FLOOR, n: 9, gap: 3.4, w: 1.1, h: 1.5, back: 'greenpane' }) });
    slab(m, F, 0, L, top - 0.35, top, 0, 0.12, 'tan', false);
    crown(m, F, top);
  }
  roofOf(m, NORTH, top);
  box(m, [3096, -975], 4, 3, top, 3.2, 'greenpane');
  if (m.lod < 3) for (const [x, z, h] of [[3097, -986, 7], [3090, -972, 5], [3101, -972, 6]]) lathe(m, [x, z], top, [[0.12, 0], [0.05, h * 0.6], [0.02, h]], 'iron', 5);
}
function south(m: Mesh) {
  const g = 8.3,
    top = H.south - 1.9,
    at = (k: number) => g + 4.6 + k * FLOOR;
  for (const F of sides(SOUTH)) {
    m.seed += 13;
    const L = F.len;
    if (F.n[0] < -0.6) {
      /* stone pier, then glass from end to end in three bays with round heads */ const n = 3,
        w = (L - 1.6) / n,
        holes: Hole[] = [];
      for (let i = 0; i < n; i++) holes.push(bay(0.8 + i * w + 0.5, 0.8 + (i + 1) * w - 0.5, at(0), top - 1.6, 1.6));
      front(m, F, g, top, holes);
      shops(m, F, g);
      letters(m, F, 'SAFI LANDMARK HOTEL', L / 2 - 6.9, g + 3.42, 0.6, { d: 0.42, hue: 'warm' });
    } else if (F.n[1] > 0.5) front(m, F, g, top, [...Array.from({ length: 6 }, (_, k) => bay(1.2, L - 1.2, at(k) + 1, at(k) + 2.6)), bay(1.2, L - 1.2, g, g + 3)]);
    else m.sheet(F, 0, L, g - 1, top, { skin: 'tan', foot: g, holes: rows(m, L, { y: at(1), storey: FLOOR, n: 5, gap: 3.4, w: 1.1, h: 1.5, back: 'greenpane' }) });
    crown(m, F, top);
  }
  roofOf(m, SOUTH, top);
  box(m, [3076, -952], 5, 3, top, 2.8);
}
function tower(m: Mesh) {
  const g = 8.4,
    podium = g + 8.4,
    top = H.tower - 4,
    n = 15,
    st = (top - podium) / n;
  for (const F of sides(TOWER)) {
    m.seed += 17;
    const L = F.len,
      west = F.n[0] < -0.5 && L > 30,
      small = L < 13;
    if (west) {
      /* glass from the shops to the roof between white piers */ glass(m, F, 0, L, g, top, 'bluepane', 1.35, st, 0);
      const c = 6;
      for (let i = 0; i <= c; i++) {
        const a = (i * L) / c,
          w = i % c ? 0.45 : 0.9;
        slab(m, F, Math.max(0, a - w), Math.min(L, a + w), g - 1, i === 2 || i === 4 ? top + 4 : top + 1.5, 0, 0.55, 'white');
      }
      slab(m, F, 0, L, podium - 1.1, podium, 0, 0.9, 'white');
      slab(m, F, 0, L, top, top + 1.5, 0, 0.5, 'white', false);
      if (m.lod < 2) for (let k = 1; k < n; k++) slab(m, F, 0, L, podium + k * st - 0.11, podium + k * st + 0.05, 0, 0.14, 'tin', false);
      if (m.lod < 3) slab(m, F, L * 0.33, L * 0.5, g + 3.9, g + 4.2, 0, 3.2, 'white');
    } else {
      m.sheet(F, 0, L, g - 1, top + 1.5, {
        skin: 'white',
        foot: g,
        holes: [
          ...rows(m, L, { y: podium, storey: st, n, gap: 3.1, w: small ? 0.7 : 1, h: 1.7, deep: 0.16, back: 'bluepane', skip: (i, k) => m.lod < 3 && F.n[1] > 0.5 && !small && i === 2 && k > 1 }),
          ...(m.lod < 3 ? rows(m, L, { y: g, storey: 4.2, n: 2, gap: 4.4, w: 1.7, sill: 0.3, h: 2.7, back: 'bluepane' }) : []),
        ],
      });
      slab(m, F, 0, L, podium - 0.5, podium, 0, 0.3, 'white', false);
    }
  }
  prism(m, TOWER, { y0: top - 0.5, roof: top, top: top + 1.5, skin: 'white', roofSkin: 'cement' });
  /* stair houses, lift rooms and tanks, as the many white steps on the picture */
  for (const [x, z, a, b, h] of [[3103, -884, 6, 4.5, 4], [3118, -873, 5, 5, 3.2], [3094, -862, 7, 3.5, 4], [3088, -848, 3, 3, 2.6], [3110, -866, 3, 2, 5.6]]) box(m, [x, z], a, b, top, h);
  if (m.lod < 3) {
    for (const [x, z] of [[3122, -880], [3125, -875.5], [3083, -850]]) lathe(m, [x, z], top, [[1, 0], [1, 1.9], [0, 2.2]], 'azure', 10);
    lathe(m, [3103, -884], top + 4, [[0.14, 0], [0.06, 6], [0.02, 9]], 'iron', 5);
  }
}
const PARTS = { north, south, tower };
export function build(b: (typeof BLOCKS)[number], lod: Lod): Built {
  const m = new Mesh(lod, MID);
  m.cap = 'white';
  PARTS[b](m);
  return m.data();
}
