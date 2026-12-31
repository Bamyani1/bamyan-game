/** The stations on Koh-e Asmai in stone and plaster: the television's house on its walled terrace, the round house with the wide roof at the west end, and the huts of the transmitters along the ridge. Pure: runs in the worker. */
import { every, inset, Mesh, prism, round, stair, type Built, type Hole, type Lod, type P, type Skin, type V } from '../../../brick/mesh';
import { crags } from './crag';
import { HOUSE, HUTS, MID as M, ROUND, TERRACE } from './plan';
export const BLOCKS = ['summit', 'ridge', 'saddle', 'west', 'crag'] as const;
export const MID: P = M;
const area = (r: P[]) => r.reduce((s, a, i) => s + a[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * a[1], 0),
  /** the way inset() wants it */ order = (r: P[]) => (area(r) > 0 ? [...r].reverse() : r),
  out = (r: P[], d: number) => inset(order(r), -d),
  hash = (x: number, z: number, n: number) => Math.abs(Math.sin(x * 12.9898 + z * 78.233 + n * 37.7) * 43758.5453) % 1;
const win = (y: number, w = 0.55, h = 1.05) => (a: number): Hole => ({ a, y, w, h, deep: 0.14, back: 'glass' });
/** A flat roof that stands out over the walls. */
const lid = (m: Mesh, r: P[], y: number, over: number, s: Skin, edge: Skin = 'cement', thick = 0.16) => {
  prism(m, out(r, over), { y0: y, roof: y + thick, skin: edge, roofSkin: s });
  if (m.lod < 2) m.flat(out(r, over), y, edge, 0.5, 0, true);
};
/** A hut on its plinth, dug into the slope. */
function hut(m: Mesh, r: P[], lo: number, hi: number, h: number, look: Look, k: number) {
  const floor = hi + 0.12,
    len = (i: number) => Math.hypot(r[(i + 1) % r.length][0] - r[i][0], r[(i + 1) % r.length][1] - r[i][1]),
    q = order(r),
    long = Math.max(...r.map((_, i) => len(i)));
  /* where the slope falls away it stands on a wall of rubble */ const deep = floor - lo > 1.2;
  if (m.lod < 3) prism(m, out(q, deep ? 0.18 : 0.07), { y0: lo - 0.9, roof: floor, skin: deep ? 'dry' : 'worn', foot: lo });
  let door = true;
  prism(m, q, {
    y0: m.lod < 3 ? floor : lo - 0.9,
    roof: floor + h,
    top: look.edge ? undefined : floor + h + 0.28,
    pt: 0.22,
    roofSkin: look.roof,
    skin: look.wall,
    foot: floor,
    holes: (_, l) => {
      if (m.lod > 1 || l < 2.2) return [];
      const w = every(l, 2.9, win(floor + 1.1)).filter((o) => o.a > 0.9 && o.a < l - 0.9);
      if (!door || l < long - 0.1) return w;
      door = false;
      return [...w.filter((o) => Math.abs(o.a - 1.3) > 1.2), { a: 1.3, y: floor, w: 0.48, h: 2.05, deep: 0.12, back: 'iron' as Skin }];
    },
  });
  if (look.edge) lid(m, q, floor + h, 0.16, look.roof, look.edge, 0.09);
  /* what lies about on a roof: a water tank on a stand, stones that hold the sheets down */
  if (m.lod > 1) return;
  const [cx, cz] = [q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length],
    y = floor + h + (look.edge ? 0.09 : 0),
    box = (x: number, z: number, e: number, y0: number, y1: number, s: Skin) => prism(m, [[x - e, z - e], [x + e, z - e], [x + e, z + e], [x - e, z + e]], { y0, roof: y1, skin: s, roofSkin: s });
  if (k > 0.55) {
    box(cx, cz, 0.55, y, y + 0.35, 'worn');
    m.sheet(round(cx, cz, () => 0.52, 0.52), 0, 2 * Math.PI * 0.52, y + 0.35, y + 1.45, { skin: k > 0.78 ? 'blue' : 'tin', step: 0.3 });
    m.flat(Array.from({ length: 10 }, (_, i): P => [cx + 0.52 * Math.sin((i / 5) * Math.PI), cz + 0.52 * Math.cos((i / 5) * Math.PI)]), y + 1.45, k > 0.78 ? 'blue' : 'tin');
  }
  if (look.edge)
    for (let i = 0; i < 5; i++) {
      const [a, b] = [q[i % q.length], q[(i + 1) % q.length]],
        t = 0.2 + 0.6 * hash(a[0], b[1], i),
        f = 0.75;
      box(cx + (a[0] + (b[0] - a[0]) * t - cx) * f, cz + (a[1] + (b[1] - a[1]) * t - cz) * f, 0.13 + 0.07 * t, y, y + 0.2, 'crag');
    }
}
/** Four slopes under red sheets. */
function hip(m: Mesh, r: P[], y: number, up: number, over: number) {
  const q = out(r, over),
    mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
    l = (i: number) => Math.hypot(q[(i + 1) % 4][0] - q[i][0], q[(i + 1) % 4][1] - q[i][1]),
    s = l(0) >= l(1) ? 0 : 1,
    A = mid(q[(s + 3) % 4], q[s]),
    B = mid(q[(s + 1) % 4], q[(s + 2) % 4]),
    w = l(s + 1),
    L = l(s),
    t = Math.min(0.46, w / 2 / L),
    e = (a: P, b: P, k: number): V => [a[0] + (b[0] - a[0]) * k, y + up, a[1] + (b[1] - a[1]) * k],
    ra = e(A, B, t),
    rb = e(B, A, t),
    c = (i: number): V => [q[i % 4][0], y, q[i % 4][1]],
    sl = Math.hypot(w / 2, up);
  m.quad([c(s), c(s + 1), rb, ra], [0, 0, L, 0, L * (1 - t), sl, L * t, sl], 'red');
  m.quad([c(s + 2), c(s + 3), ra, rb], [0, 0, L, 0, L * (1 - t), sl, L * t, sl], 'red');
  m.quad([c(s + 1), c(s + 2), rb, rb], [0, 0, w, 0, w / 2, sl, w / 2, sl], 'red');
  m.quad([c(s + 3), c(s), ra, ra], [0, 0, w, 0, w / 2, sl, w / 2, sl], 'red');
}
function summit(m: Mesh) {
  const T = TERRACE,
    L = m.lod;
  /* the rough stone wall holds the terrace up; it stands knee high over it */
  prism(m, T.p, { y0: 292, foot: 300, roof: T.y, top: T.y + 0.55, pt: 0.45, skin: 'dry', roofSkin: 'cement' });
  const y = T.y + 0.35,
    H = 6.5;
  prism(m, out(HOUSE, 0.08), { y0: T.y - 0.2, roof: y, skin: 'cement', roofSkin: 'cement' });
  prism(m, HOUSE, {
    y0: y,
    roof: y + H,
    skin: 'cream',
    foot: y,
    holes: (e, l) =>
      L > 1
        ? []
        : [
            ...every(l, 2.6, win(y + 1, 0.65, 1.45)).filter((h) => e.i || Math.abs(h.a - l / 2) > 1.6),
            ...every(l, 2.6, win(y + 4.2, 0.65, 1.45)),
            ...(e.i ? [] : [{ a: l / 2, y, w: 0.85, h: 2.3, deep: 0.25, back: 'iron' as Skin }]),
          ],
  });
  lid(m, HOUSE, y + H, 0.6, 'white', 'white', 0.18);
  hip(m, HOUSE, y + H + 0.18, 2, 0.6);
  /* from the end of the road up to the terrace */
  stair(m, [2704.1, 663.9], [2704.6, 667.6], 3, 307.3, T.y + 0.55, { foot: 305.5, skin: 'cement' });
}
function west(m: Mesh) {
  const { c, r, floor, roof } = ROUND,
    seg = [48, 32, 20, 12][m.lod],
    R = (d: number) => round(c[0], c[1], () => r + d, r),
    len = 2 * Math.PI * r,
    ring = (d: number): P[] =>
      Array.from({ length: seg }, (_, i) => {
        const g = (i / seg) * 2 * Math.PI;
        return [c[0] + Math.sin(g) * (r + d), c[1] + Math.cos(g) * (r + d)];
      }),
    step = len / seg,
    wall = (d: number, y0: number, y1: number, skin: Skin, holes: Hole[] = []) => m.sheet(R(d), 0, len, y0, y1, { skin, step, holes, foot: y0 + (y0 < 300 ? 8 : 0) }),
    under = (d0: number, d1: number, y: number, up: boolean, s: Skin) => {
      for (let i = 0; i < seg; i++) {
        const at = (k: number, d: number): V => {
            const g = (k / seg) * 2 * Math.PI;
            return [c[0] + Math.sin(g) * (r + d), y, c[1] + Math.cos(g) * (r + d)];
          },
          uv = [i * step, 0, (i + 1) * step, 0, (i + 1) * step, d1 - d0, i * step, d1 - d0];
        if (up) m.quad([at(i, d1), at(i + 1, d1), at(i + 1, d0), at(i, d0)], uv, s);
        else m.quad([at(i, d0), at(i + 1, d0), at(i + 1, d1), at(i, d1)], uv, s, 0.45);
      }
    };
  /* foot of rubble, floor slab, a band of windows set back, and the wide flat roof that shades it */
  wall(0.4, 293, floor, 'dry');
  under(-6, 0.4, floor, true, 'cement');
  wall(-4.6, floor, roof, 'cream', m.lod > 2 ? [] : every(len, 3.3, (a) => ({ a, y: floor + 0.8, w: 1.25, h: 1.9, deep: 0.15, back: 'glass' as Skin })));
  if (m.lod < 3)
    for (let i = 0; i < 20; i++) {
      const g = (i / 20) * 2 * Math.PI,
        x = c[0] + Math.sin(g) * (r - 0.9),
        z = c[1] + Math.cos(g) * (r - 0.9),
        e = 0.2;
      prism(m, [[x - e, z - e], [x + e, z - e], [x + e, z + e], [x - e, z + e]], { y0: floor, roof, skin: 'cement' });
    }
  under(-5, 0.9, roof, false, 'cement');
  wall(0.9, roof, roof + 0.4, 'cement');
  m.flat(ring(0.9), roof + 0.4, 'cement', 1);
  /* the orange cabin on the roof */
  const b = (x: number, z: number, w: number, d: number): P[] => [[c[0] + x - w, c[1] + z - d], [c[0] + x + w, c[1] + z - d], [c[0] + x + w, c[1] + z + d], [c[0] + x - w, c[1] + z + d]],
    top = roof + 0.4;
  prism(m, b(7, -2, 3, 2.4), { y0: top, roof: top + 2.9, skin: 'orange', roofSkin: 'tin', holes: (_, l) => (m.lod > 1 ? [] : every(l, 2.6, win(top + 1))) });
  prism(m, b(-4, 6, 2.2, 1.7), { y0: top, roof: top + 2.5, skin: 'white', roofSkin: 'tin' });
}
/** With an edge the roof is sheet iron that stands out a little; else flat behind a low parapet. */
interface Look {
  wall: Skin;
  roof: Skin;
  edge?: Skin;
}
const LOOKS: Look[] = [
  { wall: 'limed', roof: 'tin', edge: 'tin' },
  { wall: 'worn', roof: 'earth' },
  { wall: 'limed', roof: 'worn' },
  { wall: 'dry', roof: 'earth' },
  { wall: 'worn', roof: 'tin', edge: 'tin' },
  { wall: 'old', roof: 'worn' },
];
export function build(b: (typeof BLOCKS)[number], lod: Lod): Built {
  const m = new Mesh(lod, MID),
    zone = BLOCKS.indexOf(b);
  if (b === 'summit') summit(m);
  if (b === 'west') west(m);
  if (b === 'crag') crags(m);
  for (const h of HUTS) {
    if (h.zone !== zone) continue;
    const r = Array.from({ length: h.p.length / 2 }, (_, i): P => [h.p[i * 2], h.p[i * 2 + 1]]),
      c = r.reduce((s, q) => [s[0] + q[0] / r.length, s[1] + q[1] / r.length], [0, 0]);
    /* these two are built above */
    if ((b === 'west' && Math.hypot(c[0] - ROUND.c[0], c[1] - ROUND.c[1]) < 6) || (b === 'summit' && Math.hypot(c[0] - 2717.7, c[1] - 680.8) < 5)) continue;
    const a = Math.abs(area(r)) / 2,
      k = hash(r[0][0], r[0][1], 1);
    /* the bright blue ones stand in the video notes of 2022, at the foot of the masts */
    const blue = zone > 1 && a < 22 && k > 0.7;
    hut(m, r, h.lo, Math.min(h.hi, h.lo + 4.5), a < 14 ? 2.4 : 2.9 + 0.5 * k, blue ? { wall: 'blue', roof: 'worn' } : LOOKS[Math.floor(hash(r[0][0], r[0][1], 2) * LOOKS.length)], hash(r[0][0], r[0][1], 3));
  }
  return m.data();
}
