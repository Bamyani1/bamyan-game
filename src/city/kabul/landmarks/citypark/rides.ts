/** The rides: what stands still (bases), and what turns or falls, each part round its own middle. Colours from the press photos; carousel, teacups and drop tower after the usual kind. */
import { Bars, type Paint } from '../../../steel/bars';
import { Kit, type Ink, type Lamp, type V } from './kit';
import { CAROUSEL, CUPS, ground, level, SWING, TOWER, WHEEL } from './plan';
const WHITE: Ink = { c: 0xeeeeea, rough: 0.4 },
  GREEN: Ink = { c: 0x59a63a, rough: 0.45 },
  BLUE: Ink = { c: 0x1f4f9a, rough: 0.45 },
  YELLOW: Ink = { c: 0xf0c020, rough: 0.45 },
  RED: Ink = { c: 0xc42a22, rough: 0.4 },
  ORANGE: Ink = { c: 0xe0561e, rough: 0.4 },
  GOLD: Ink = { c: 0xe2a93a, rough: 0.35 },
  STEEL: Ink = { c: 0x85898c, rough: 0.5 },
  DARK: Ink = { c: 0x26282b, rough: 0.7 },
  DECK: Ink = { c: 0x8f9488, rough: 0.8 },
  BULB: Ink = { c: 0xfff0c8, rough: 0.3, glow: 1 };
const round = (a: number, r: number, y: number): V => [Math.sin(a) * r, y, Math.cos(a) * r];
/** height of the floor of each ride */
export const FLOOR = {
  wheel: level(WHEEL.pad[0], WHEEL.pad[1], WHEEL.pad[2], WHEEL.pad[3]) + 0.25,
  carousel: level(CAROUSEL.s - 5, CAROUSEL.s + 5, CAROUSEL.o - 5, CAROUSEL.o + 5) + 0.4,
  cups: level(CUPS.s - 5, CUPS.s + 5, CUPS.o - 5, CUPS.o + 5) + 0.35,
  swing: level(SWING.s - 6, SWING.s + 6, SWING.o - 6, SWING.o + 6) + 0.1,
  tower: level(TOWER.s - 3, TOWER.s + 3, TOWER.o - 3, TOWER.o + 3) + 0.3,
};
/** White posts with green rails, as round every ride of the park. */
export function fence(k: Kit, p: [number, number][], y: number | ((s: number, o: number) => number), high = 1.1, gap = 0.16, ink: Ink = WHITE, rail: Ink = GREEN) {
  const h = typeof y === 'number' ? () => y : y;
  for (let q = 0; q + 1 < p.length; q++) {
    const [a, b] = [p[q], p[q + 1]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.round(l / (k.lod ? gap * 4 : gap))),
      at = (t: number, e: number): V => {
        const [s, o] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        return [s, h(s, o) + e, o];
      },
      yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    if (k.lod === 2) {
      k.sheet([at(0, high - 0.1), at(1, high - 0.1), at(1, high), at(0, high)], rail);
      continue;
    }
    for (const e of [0.12, high]) k.tube(at(0, e), at(1, e), 0.028, rail, 5);
    for (let i = 0; i <= n; i++) {
      const c = at(i / n, 0),
        big = i % 8 === 0 || i === n,
        r = big ? 0.03 : 0.012;
      k.box(c[0], c[1] + high / 2, c[2], r, high / 2, r, ink, yaw);
    }
  }
}
/** Steps of one or two treads at a rectangle's edge. */
const pad = (k: Kit, s0: number, s1: number, o0: number, o1: number, y: number, ink: Ink, deep = 1.2) => k.box((s0 + s1) / 2, y - deep / 2, (o0 + o1) / 2, (s1 - s0) / 2, deep / 2, (o1 - o0) / 2, { c: 0xb9b6ac, rough: 0.9 }, 0, ink);
/* ---- the big wheel ---- */
export const FEET = 3.1;
/** the place where people get on: under the lowest cabin, beside the wheel */ export const BOARD = { s: WHEEL.s + 1.75, o: WHEEL.o };
export function wheelBase(k: Kit) {
  const { s, o, hub, pad: q } = WHEEL,
    y = FLOOR.wheel;
  pad(k, ...q, y, { c: 0x7d9a72, rough: 0.85 });
  for (const e of [1, -1]) {
    const S = s + e * 1.55,
      T = s + e * FEET;
    for (const f of [-1, 1]) {
      const foot: V = [T, y, o + f * 5.6],
        top: V = [S, y + hub, o + f * 0.15],
        mix = (t: number): V => [foot[0] + (top[0] - foot[0]) * t, foot[1] + (top[1] - foot[1]) * t, foot[2] + (top[2] - foot[2]) * t];
      k.tube(foot, mix(0.13), 0.2, YELLOW);
      k.tube(mix(0.13), top, 0.2, BLUE, undefined, 0.15);
      k.box(foot[0], y + 0.06, foot[2], 0.4, 0.06, 0.4, STEEL);
    }
    /* the middle leg, stays and rungs between them */ k.tube([T + e * 0.9, y, o], [S, y + hub, o], 0.13, BLUE);
    if (k.lod < 2)
      for (const t of [0.3, 0.45, 0.6, 0.75]) {
        const w = 5.6 * (1 - t) + 0.15 * t,
          x = T + (S - T) * t;
        k.tube([x, y + hub * t, o - w], [x, y + hub * t, o + w], 0.05, BLUE, 5);
      }
  }
  k.tube([s - 1.75, y + hub, o], [s + 1.75, y + hub, o], 0.3, STEEL, undefined, 0.3, true);
  for (const e of [1, -1]) k.tube([s + e * 1.3, y + hub, o], [s + e * 1.75, y + hub, o], 0.55, WHITE, undefined, 0.45, true);
  /* drive at the foot, a raised step to get on, the keeper's box */
  k.box(s, y + 0.5, o + 3.4, 0.45, 0.5, 0.35, GREEN);
  k.box(s, y + 0.05, o, 1.1, 0.05, 1.6, { c: 0xb8bcb4, rough: 0.7 });
  const [a, b, c, d] = q;
  fence(k, [[b - 3.5, c + 0.1], [a + 0.1, c + 0.1], [a + 0.1, d - 0.1], [b - 0.1, d - 0.1], [b - 0.1, o + 3]], y);
  fence(k, [[b - 0.1, o - 3], [b - 0.1, c + 0.1], [b - 1.6, c + 0.1]], y);
  fence(k, [[b - 0.1, o + 1.1], [b - 2.3, o + 1.1]], y);
  k.box(b - 1.2, y + 1.1, o + 4.6, 0.6, 1.1, 0.6, GREEN, 0);
  k.box(b - 1.2, y + 1.55, o + 4.6, 0.62, 0.35, 0.45, { c: 0x2a3338, rough: 0.2 });
  k.box(b - 1.2, y + 2.25, o + 4.6, 0.8, 0.06, 0.8, WHITE);
}
/** Spokes and rings round the hub, in the plane of o and y. */
export function wheelBars() {
  const B = new Bars(),
    n = WHEEL.cabins,
    R = WHEEL.r + 0.35,
    at = (i: number, r: number, x: number): V => {
      const a = (i / n) * 2 * Math.PI;
      return [x, Math.cos(a) * r, Math.sin(a) * r];
    },
    bar = (a: V, b: V, r: number, c: Paint) => B.bar(a, b, r, c);
  for (const x of [-0.95, 0.95]) {
    for (let i = 0; i < n; i++) {
      bar(at(i, 0.4, x * 1.25), at(i, R, x), 0.045, 'white');
      bar(at(i + 0.18, 0.4, x * 1.25), at(i + 0.07, R * 0.62, x), 0.022, 'white');
      bar(at(i, R, x), at(i + 1, R, x), 0.05, 'green');
      bar(at(i, R * 0.84, x), at(i + 1, R * 0.84, x), 0.03, 'white');
      bar(at(i, R * 0.62, x), at(i + 1, R * 0.62, x), 0.028, 'white');
      bar(at(i, R * 0.36, x), at(i + 1, R * 0.36, x), 0.025, 'white');
      bar(at(i, R, x), at(i + 1, R * 0.84, x), 0.022, 'white');
      bar(at(i + 0.5, (R * 0.62) * Math.cos(Math.PI / n), x), at(i + 0.5, R * Math.cos(Math.PI / n), x), 0.022, 'white');
    }
  }
  for (let i = 0; i < n; i++) {
    bar(at(i, WHEEL.r, -0.95), at(i, WHEEL.r, 0.95), 0.045, 'zinc');
    bar(at(i, R * 0.84, -0.95), at(i, R * 0.84, 0.95), 0.025, 'white');
    bar(at(i, R * 0.84, -0.95), at(i, R * 0.5, 0.95), 0.02, 'white');
  }
  return B;
}
/** the lamps on the wheel run outwards in waves */ export function wheelLamps() {
  const l: Lamp[] = [],
    n = WHEEL.cabins,
    C = [0xff5a3c, 0xffd060, 0x50d070, 0x5aa0ff];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI;
    for (const x of [-1.02, 1.02]) {
      for (let r = 1.2; r < WHEEL.r; r += 0.75) l.push({ at: [x, Math.cos(a) * r, Math.sin(a) * r], c: C[i % 4], size: 0.16, run: [3.2, r / 9] });
      for (let e = 0; e < 4; e++) {
        const b = a + ((e / 4) * 2 * Math.PI) / n,
          R = (WHEEL.r + 0.38) * (1 - 0.0015 * Math.min(e, 4 - e));
        l.push({ at: [x, Math.cos(b) * R, Math.sin(b) * R], c: 0x9cff70, size: 0.15 });
      }
    }
  }
  return l;
}
/** the colours of the cabins, as on the photo of 2014 */ export const CABINS = [0xc8281f, 0x17553c, 0xd04a28, 0x5b3a94, 0xc98a2a, 0x1f6b4a, 0xb5452a, 0xa8332a, 0xc8783a, 0x6a48a8, 0xd9a43c, 0x2a7a50, 0xb02a24, 0x4a3a8c, 0xe0aa30, 0xc23a28, 0x3c2a24, 0xe0d8c4];
/** inside: how far the floor and the seats lie under the axle */ export const CABIN = { floor: -0.93, seat: -0.5, drop: 1.02 };
/** One cabin: a drum whose axis lies along the axle of the wheel, hung from it; a bench on each side, mesh doors at both ends. Its middle lies at 0. */
export function cabin(k: Kit, near = false) {
  const R = WHEEL.cabin,
    W = WHEEL.wide / 2,
    seg = [28, 16, 10][k.lod],
    ring = (r: number, x: number) => Array.from({ length: seg + 1 }, (_, i): V => [x, Math.cos((i / seg) * 2 * Math.PI) * r, Math.sin((i / seg) * 2 * Math.PI) * r]),
    SHELL: Ink = { c: 0xffffff, rough: 0.35 },
    IN: Ink = { c: 0xd8d4c6, rough: 0.7, glow: 0.12 };
  /* windows to both sides of the drum, over the benches */
  const open = (i: number) => {
    const a = Math.abs((((i + 0.5) / seg) * 2 * Math.PI + Math.PI) % (2 * Math.PI) - Math.PI);
    return a > 0.72 && a < 1.5;
  };
  if (k.lod < 2) {
    for (const [a, b] of [[-W, -W + 0.2], [W - 0.2, W]]) k.skin([ring(R, a), ring(R, b)], () => SHELL, true);
    k.skin([ring(R, -W + 0.2), ring(R, W - 0.2)], (_, i) => (open(i) ? null : SHELL), true);
    k.skin([ring(R - 0.04, -W), ring(R - 0.04, W)], (_, i) => (open(i) ? null : IN));
  } else k.skin([ring(R, -W), ring(R, W)], () => SHELL, true);
  for (const e of [1, -1]) {
    const x = e * W,
      ends = (l: V[]) => (e > 0 ? l : [...l].reverse());
    if (k.lod === 2) {
      k.face(ends(ring(R, x).slice(0, -1)), SHELL);
      k.face(ends([[x + e * 0.02, -0.55, 0.3], [x + e * 0.02, -0.55, -0.3], [x + e * 0.02, 0.6, -0.3], [x + e * 0.02, 0.6, 0.3]]), { c: 0x33393c, rough: 0.4 });
      continue;
    }
    /* the end wall with an opening 0.72 wide: pieces of the disc beside, over and under it */
    const d = 0.36,
      lo = -0.62,
      hi = 0.68,
      m = 10;
    for (const f of [1, -1])
      for (let i = 0; i < m; i++) {
        const y = (q: number) => -Math.sqrt(R * R - d * d) + (2 * Math.sqrt(R * R - d * d) * q) / m,
          [a, b] = [y(i), y(i + 1)],
          za = Math.sqrt(Math.max(0, R * R - a * a)),
          zb = Math.sqrt(Math.max(0, R * R - b * b));
        k.sheet([[x, a, f * d], [x, a, f * za], [x, b, f * zb], [x, b, f * d]], SHELL, SHELL);
      }
    k.sheet([[x, hi, d], [x, hi, -d], [x, 0.95, -d], [x, 0.95, d]], SHELL);
    k.sheet([[x, -0.95, d], [x, -0.95, -d], [x, lo, -d], [x, lo, d]], SHELL);
    for (const f of [1, -1]) k.box(x, (lo + hi) / 2, f * d, 0.03, (hi - lo) / 2 + 0.03, 0.03, WHITE);
    for (const h of [lo, hi]) k.box(x, h, 0, 0.03, 0.03, d, WHITE);
    /* wire mesh in the lower half only, so that one sees the city over it */
    k.box(x, 0.0, 0, 0.022, 0.022, d, WHITE);
    for (let i = 1; i < 8; i++) k.box(x, lo / 2, -d + (i * 2 * d) / 8, 0.008, -lo / 2, 0.008, WHITE);
    for (let i = 1; i < 6; i++) k.box(x, lo + (i * -lo) / 6, 0, 0.008, 0.008, d, WHITE);
  }
  if (k.lod === 2) return;
  k.box(0, CABIN.floor, 0, W - 0.03, 0.02, 0.42, { c: 0x5f6462, rough: 0.8 });
  for (const f of [1, -1]) {
    k.box(0, CABIN.seat - 0.03, f * 0.62, W - 0.06, 0.03, 0.2, { c: 0xc8b070, rough: 0.6, glow: 0.05 });
    k.box(0, CABIN.seat - 0.22, f * 0.46, W - 0.06, 0.17, 0.02, IN);
  }
  k.tube([-W - 0.25, WHEEL.cabin - 0.02, 0], [W + 0.25, WHEEL.cabin - 0.02, 0], 0.05, STEEL);
  for (const e of [1, -1]) k.box(e * (W + 0.02), WHEEL.cabin - 0.12, 0, 0.03, 0.16, 0.14, STEEL);
  k.box(0, R - 0.1, 0, 0.12, 0.03, 0.05, BULB);
  if (near) k.tube([0, CABIN.floor, 0], [0, CABIN.seat + 0.25, 0], 0.025, WHITE);
}
/* ---- bases of the smaller rides ---- */
const plinth = (k: Kit, s: number, o: number, r: number, y: number, top: Ink, side: Ink) => k.turned(s, o, [r, y - 1.1, r, y - 0.06, r + 0.06, y - 0.06, r + 0.06, y, 0, y], [40, 20, 10][k.lod], (b) => (b === 3 ? top : side));
const ringFence = (k: Kit, s: number, o: number, r: number, y: number, gate: number) =>
  fence(
    k,
    Array.from({ length: 21 }, (_, i) => {
      const a = gate + 0.16 + (i / 20) * (2 * Math.PI - 0.32);
      return [s + Math.sin(a) * r, o + Math.cos(a) * r] as [number, number];
    }),
    y,
  );
export function bases(k: Kit) {
  wheelBase(k);
  plinth(k, CAROUSEL.s, CAROUSEL.o, CAROUSEL.r + 0.1, FLOOR.carousel - 0.12, DECK, WHITE);
  k.turned(CAROUSEL.s, CAROUSEL.o, [CAROUSEL.r + 0.9, FLOOR.carousel - 1.3, CAROUSEL.r + 0.9, FLOOR.carousel - 0.26, CAROUSEL.r, FLOOR.carousel - 0.26], [40, 20, 10][k.lod], { c: 0xb9b6ac, rough: 0.9 });
  plinth(k, CUPS.s, CUPS.o, CUPS.r + 0.5, FLOOR.cups - 0.1, GREEN, WHITE);
  ringFence(k, CUPS.s, CUPS.o, CUPS.r + 0.42, FLOOR.cups - 0.1, 0.5);
  plinth(k, SWING.s, SWING.o, 8.1, FLOOR.swing, { c: 0xa09a8c, rough: 0.9 }, { c: 0xb9b6ac, rough: 0.9 });
  ringFence(k, SWING.s, SWING.o, 7.9, FLOOR.swing, Math.PI);
  /* the tower: a white lattice with a red band, light along its edges */
  const { s, o, h, half: w } = TOWER,
    y = FLOOR.tower;
  pad(k, s - 3.4, s + 3.4, o - 3.2, o + 3.2, y, DECK);
  fence(k, [[s - 1, o - 3.1], [s - 3.3, o - 3.1], [s - 3.3, o + 3.1], [s + 3.3, o + 3.1], [s + 3.3, o - 3.1], [s + 1, o - 3.1]], y);
  k.box(s, y + 0.8, o, w + 0.5, 0.8, w + 0.5, RED, 0, WHITE);
  if (k.lod === 2) return k.box(s, y + h / 2, o, w * 0.8, h / 2, w * 0.8, WHITE);
  const legs = [[-w, -w], [w, -w], [w, w], [-w, w]],
    bay = 1.5,
    n = h / bay;
  legs.forEach(([a, b], i) => {
    k.box(s + a, y + h / 2, o + b, 0.09, h / 2, 0.09, WHITE);
    const [e, f] = legs[(i + 1) % 4];
    for (let j = 0; j < n; j++) {
      const q = j % 2 ? [j, j + 1] : [j + 1, j],
        ink = j % 10 > 7 ? RED : WHITE;
      k.tube([s + a, y + q[0] * bay, o + b], [s + e, y + q[1] * bay, o + f], 0.035, ink, 4);
      k.tube([s + a, y + (j + 1) * bay, o + b], [s + e, y + (j + 1) * bay, o + f], 0.03, ink, 4);
    }
  });
  k.box(s, y + h + 0.15, o, w + 0.35, 0.2, w + 0.35, RED);
  k.tube([s, y + h, o], [s, y + h + 3, o], 0.05, STEEL);
}
/** lamps on what stands still */ export function rideLamps() {
  const l: Lamp[] = [],
    { s, o, h, half: w } = TOWER;
  for (const [a, b] of [[-w, -w], [w, -w], [w, w], [-w, w]]) for (let y = 2; y < h; y += 1.5) l.push({ at: [s + a * 1.12, FLOOR.tower + y, o + b * 1.12], c: y % 9 < 4.5 ? 0xff5030 : 0xffe0a0, size: 0.2, run: [4, y / 15] });
  l.push({ at: [s, FLOOR.tower + h + 3.1, o], c: 0xff2010, size: 0.9 });
  for (const e of [-1, 1]) l.push({ at: [WHEEL.s + e * 1.8, FLOOR.wheel + WHEEL.hub, WHEEL.o], c: 0xfff0c0, size: 0.9 });
  return l;
}
/* ---- what moves, round 0 ---- */
const SCROLL = [RED, GOLD, ORANGE, GOLD];
/** Top and floor of the carousel: twelve horses of two rows on brass poles; they don't go up and down. */
export function carousel(k: Kit) {
  const R = CAROUSEL.r,
    n = [24, 24, 12][k.lod],
    H = 3.3;
  k.turned(0, 0, [R, -0.1, R, 0, 0, 0], n * 2, (b) => (b ? { c: 0xa87c4c, rough: 0.6 } : GOLD));
  /* the hub with mirrors, the roof in red and cream */
  k.turned(0, 0, [1, 0, 1, H], 12, (_, i) => (i % 2 ? { c: 0xbfd0d8, rough: 0.08, glow: 0.12 } : { c: 0xe8d9b0, rough: 0.5, glow: 0.1 }));
  k.turned(0, 0, [R + 0.15, H - 0.05, R + 0.25, H + 0.1, R + 0.2, H + 0.65], n, (b, i) => (b ? [RED, { c: 0xf2e6c8, rough: 0.5, glow: 0.15 }][i % 2] : GOLD));
  k.turned(0, 0, [R + 0.2, H + 0.65, 0.5, H + 2.1, 0.35, H + 2.5, 0, H + 2.9], n, (b, i) => (b ? GOLD : i % 2 ? RED : { c: 0xf2e6c8, rough: 0.6, glow: 0.06 }));
  k.turned(0, 0, [0.9, H + 0.02, R + 0.15, H], n, (_, i) => ({ c: i % 2 ? 0xd8a860 : 0x8c3428, rough: 0.7, glow: 0.3 }));
  if (k.lod === 2) return;
  const coats: number[] = [0xf0ece0, 0x6b4024, 0x2c2622, 0xc89a62, 0xe6dcc8, 0x8a5a34];
  for (let i = 0; i < 20; i++) {
    const outer = i < 12,
      a = ((outer ? i : i - 12 + 0.5) / (outer ? 12 : 8)) * 2 * Math.PI,
      r = outer ? 4.35 : 2.75,
      y = 0.62 + (i % 3) * 0.13,
      c: Ink = { c: coats[i % 6], rough: 0.35 },
      cloth: Ink = { c: [0xc42a22, 0x2456a8, 0x2a8a4a, 0xe0a020][i % 4], rough: 0.5 };
    k.at(Math.sin(a) * r, 0, Math.cos(a) * r, a + Math.PI / 2, () => {
      k.tube([0, 0, 0], [0, H, 0], 0.03, GOLD);
      horse(k, y, c, cloth);
    });
  }
}
/** A leaping wooden horse that looks along +z; y: height of its belly. */
function horse(k: Kit, y: number, c: Ink, cloth: Ink) {
  const seg = k.lod ? 6 : 10,
    oval = (z: number, h: number, a: number, b: number): V[] => Array.from({ length: seg + 1 }, (_, i) => [Math.sin((i / seg) * 2 * Math.PI) * a, h + Math.cos((i / seg) * 2 * Math.PI) * b, z]),
    run = (r: [number, number, number, number][], ink: Ink) => k.skin(r.map((q) => oval(...q)), () => ink);
  run([[-0.56, y + 0.24, 0.02, 0.02], [-0.5, y + 0.22, 0.13, 0.15], [-0.25, y + 0.18, 0.17, 0.2], [0.05, y + 0.16, 0.16, 0.18], [0.35, y + 0.2, 0.16, 0.2], [0.5, y + 0.28, 0.1, 0.14], [0.55, y + 0.3, 0.01, 0.01]], c);
  /* neck and head */
  k.tube([0, y + 0.28, 0.4], [0, y + 0.72, 0.66], 0.13, c, seg, 0.075);
  k.tube([0, y + 0.76, 0.62], [0, y + 0.58, 0.92], 0.085, c, seg, 0.045, true);
  for (const e of [-1, 1]) {
    k.box(e * 0.045, y + 0.85, 0.63, 0.015, 0.05, 0.02, c);
    k.tube([e * 0.1, y + 0.08, 0.38], [e * 0.1, y - 0.1, 0.66], 0.055, c, 5, 0.035);
    k.tube([e * 0.1, y - 0.1, 0.66], [e * 0.1, y - 0.32, 0.56], 0.032, c, 5, 0.03);
    k.tube([e * 0.1, y + 0.1, -0.42], [e * 0.1, y - 0.16, -0.6], 0.07, c, 5, 0.035);
    k.tube([e * 0.1, y - 0.16, -0.6], [e * 0.1, y - 0.36, -0.82], 0.032, c, 5, 0.03);
  }
  k.box(0, y + 0.66, 0.44, 0.02, 0.2, 0.05, GOLD);
  k.tube([0, y + 0.3, -0.55], [0, y - 0.05, -0.78], 0.05, GOLD, 5, 0.02);
  run([[-0.2, y + 0.22, 0.19, 0.2], [0.16, y + 0.2, 0.18, 0.2]], cloth);
  run([[-0.14, y + 0.3, 0.13, 0.13], [-0.05, y + 0.28, 0.14, 0.12], [0.1, y + 0.3, 0.1, 0.12]], RED);
}
/** The turning floor of the teacups with the pot; cups turn by themselves. */
export function cupsFloor(k: Kit) {
  const R = CUPS.r;
  k.turned(0, 0, [R, -0.08, R, 0, 0, 0], [40, 24, 12][k.lod], (b, i) => (b ? { c: i % 4 < 2 ? 0x6fae4a : 0x5a9a3e, rough: 0.7 } : YELLOW));
  const P: Ink = { c: 0x3a78b8, rough: 0.25 },
    Q: Ink = { c: 0xf0f0ec, rough: 0.25, glow: 0.1 };
  k.turned(0, 0, [0.5, 0, 0.55, 0.15, 0.95, 0.6, 1.05, 1.1, 0.85, 1.6, 0.5, 1.85, 0.55, 1.9, 0.3, 2.1, 0.08, 2.2, 0.14, 2.32, 0, 2.42], [24, 14, 8][k.lod], (b) => (b % 3 === 1 ? P : Q));
  k.tube([0.9, 0.8, 0], [1.6, 1.75, 0], 0.16, Q, undefined, 0.08);
  for (const [a, b] of [[[-0.85, 1.5, 0], [-1.45, 1.4, 0]], [[-1.45, 1.4, 0], [-1.4, 0.85, 0]], [[-1.4, 0.85, 0], [-0.95, 0.7, 0]]] as [V, V][]) k.tube(a, b, 0.06, P);
}
export const CUP_AT = Array.from({ length: 6 }, (_, i) => round((i / 6) * 2 * Math.PI, 3.25, 0));
export const CUP_PAINT = [0xe0609a, 0xf09030, 0x58b048, 0x4a90d0, 0xf0cc38, 0xd03c34];
/** One cup 2 m wide with a bench round its inside and a wheel in the middle. Pure white takes its colour. */
export function cup(k: Kit) {
  const n = [24, 14, 8][k.lod],
    C: Ink = { c: 0xffffff, rough: 0.3 },
    I: Ink = { c: 0xf0ead8, rough: 0.4 },
    gate = (i: number) => i < n * 0.1;
  const wall = (r0: number, y0: number, r1: number, y1: number, ink: Ink, flip: boolean) => {
    const row = (r: number, y: number) => Array.from({ length: n + 1 }, (_, i): V => round((i / n) * 2 * Math.PI, r, y));
    k.skin([row(r0, y0), row(r1, y1)], (_, i) => (gate(i) && y0 > 0.25 ? null : ink), flip);
  };
  k.turned(0, 0, [1.15, 0.05, 1.12, 0.1, 0, 0.1], n, I);
  wall(0.6, 0.1, 0.9, 0.3, C, true);
  wall(0.9, 0.3, 1, 0.95, C, true);
  wall(0.86, 0.3, 0.95, 0.95, I, false);
  wall(1, 0.95, 0.95, 0.95, { c: 0xf2cf50, rough: 0.3 }, true);
  if (k.lod === 2) return;
  k.turned(0, 0, [0.86, 0.3, 0, 0.3], n, { c: 0x9a948a, rough: 0.8 });
  wall(0.5, 0.56, 0.9, 0.56, { c: 0xc8b070, rough: 0.6 }, true);
  wall(0.5, 0.31, 0.5, 0.56, I, false);
  k.tube([0, 0.3, 0], [0, 0.72, 0], 0.05, STEEL);
  k.turned(0, 0, [0.28, 0.72, 0.3, 0.74, 0.28, 0.77, 0, 0.78], n, STEEL);
}
/** The chair swing: an orange drum with leaves and gold, over it the round roof the chains hang from. */
export const CHAIRS = { rings: [[3.45, 14], [2.35, 8]] as const, high: 4.9, chain: 3.25 };
export function swing(k: Kit) {
  const n = [32, 20, 10][k.lod],
    H = CHAIRS.high;
  k.turned(0, 0, [1.15, 0, 1.15, 0.3, 0.9, 0.5, 0.95, 2.2, 1.3, 2.9, 0.75, 3.1, 0.75, H], n, (b, i) => (b === 0 || b === 3 ? GOLD : b === 2 ? (i % 4 === 3 ? GOLD : { c: i % 2 ? 0xe0561e : 0xc8401a, rough: 0.35, glow: 0.05 }) : b === 5 ? (i % 2 ? ORANGE : RED) : ORANGE));
  const R = SWING.r + 0.15;
  /* under side painted in rings, the rim with bulbs */
  k.turned(0, 0, [0.75, H, 1.9, H + 0.06, 3, H + 0.14, R, H + 0.2], n, (b, i) => ({ ...(SCROLL[(b + (i >> 1)) % 4] as { c: number }), rough: 0.5, glow: 0.35 }));
  k.turned(0, 0, [R, H + 0.2, R + 0.14, H + 0.35, R + 0.1, H + 0.85, R - 0.2, H + 1], n, (b, i) => (b === 1 ? [ORANGE, GOLD, RED, GOLD][i % 4] : GOLD));
  k.turned(0, 0, [R - 0.2, H + 1, 1.2, H + 1.7, 0.3, H + 2.4, 0, H + 2.7], n, (_, i) => (i % 2 ? ORANGE : { c: 0xf0dca8, rough: 0.5 }));
}
/** One chair under its chains: y 0 is where they hang, z looks the way it flies. */
export function chair(k: Kit) {
  const D = -CHAIRS.chain;
  for (const x of [-0.24, 0.24])
    for (const z of [-0.18, 0.2]) {
      k.tube([x * 0.9, 0, z * 0.4], [x, D + 0.3, z], 0.01, STEEL, 3);
    }
  const S: Ink = { c: 0xf2c81c, rough: 0.35, glow: 0.04 };
  if (k.lod === 2) return k.box(0, D + 0.2, 0, 0.26, 0.25, 0.2, S);
  const row = (x: number): V[] => [[x, D + 0.05, 0.24], [x, D, 0.1], [x, D + 0.02, -0.1], [x, D + 0.14, -0.2], [x, D + 0.52, -0.25]];
  k.skin([row(-0.25), row(0.25)], () => S);
  k.skin([row(-0.25), row(0.25)], () => S, true);
  for (const x of [-0.25, 0.25]) {
    k.sheet([[x, D + 0.02, 0.2], [x, D + 0.02, -0.18], [x, D + 0.32, -0.23], [x, D + 0.2, -0.02]], S);
  }
  k.tube([-0.25, D + 0.34, 0.2], [0.25, D + 0.34, 0.2], 0.018, GREEN);
}
/** The car of the drop tower: a ring of sixteen seats that look outwards. */
export function gondola(k: Kit) {
  const w = TOWER.half + 0.25;
  for (const [a, b] of [[w, 0], [-w, 0], [0, w], [0, -w]]) k.box(a, 0.5, b, a ? 0.12 : w + 0.12, 0.35, a ? w + 0.12 : 0.12, RED);
  k.turned(0, 0, [w * 1.45, 1.02, w * 1.5, 1.1, w * 1.1, 1.25], 4, YELLOW, Math.PI / 4);
  for (let q = 0; q < 4; q++)
    for (let i = 0; i < 4; i++) {
      const g = (q * Math.PI) / 2,
        e = (i - 1.5) * 0.56,
        c: Ink = { c: [0x2456a8, 0xe0a020][(i + q) % 2], rough: 0.4, glow: 0.05 };
      k.at(0, 0, 0, g, () => {
        k.box(e, -0.05, w + 0.36, 0.24, 0.05, 0.24, c);
        k.box(e, 0.42, w + 0.17, 0.24, 0.5, 0.06, c);
        if (k.lod < 2) for (const x of [-0.16, 0.16]) k.tube([e + x, 0.9, w + 0.2], [e + x, 0.35, w + 0.48], 0.035, DARK, 5);
      });
    }
}
/** bulbs on what turns: under the roof of the carousel, on the rim of the swing, on the car */ export const turning = {
  carousel: () => Array.from({ length: 24 }, (_, i): Lamp => ({ at: round((i / 24) * 2 * Math.PI, CAROUSEL.r + 0.3, 3.38), c: 0xffd890, size: 0.3, run: i % 2 ? [1.2, 0.5] : [1.2, 0] })),
  swing: () => Array.from({ length: 32 }, (_, i): Lamp => ({ at: round((i / 32) * 2 * Math.PI, SWING.r + 0.32, CHAIRS.high + 0.35), c: [0xffd060, 0xff6030][i % 2], size: 0.28, run: [1.6, i / 8] })),
  car: () => Array.from({ length: 16 }, (_, i): Lamp => ({ at: round((i / 16) * 2 * Math.PI, 1.9, 1.15), c: 0x70b0ff, size: 0.3 })),
};
