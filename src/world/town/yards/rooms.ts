/** Houses to walk into: rooms, inner walls, furniture and colliders. Local frame: x along the front, z out of it (inside is negative), y 0 is the floor. */
import { L, hex, noise3, pick, rng, type MB, type RGB, type Rnd } from '../mb';
import { DADO } from './palette';
import { openSack, reveal, sack, wallGrid, type Op } from '../house';
import { bulb, cylinder, teapot } from './wares';
import { daylight, type Open } from '../rooms/daylight';
import { G } from '../rooms/atlas';
import { CAL, LAND, pic } from '../rooms/kit';
import {
  WINE,
  bedding,
  clock,
  curtains,
  dambura,
  folds,
  glass,
  jug,
  lamp,
  naan,
  pad,
  pegs,
  pole,
  pot,
  radio,
  rug,
  sheet,
  sill,
  stove,
  tea,
  thermos,
  toshak,
  under,
} from '../rooms/furn';
import { chips, grime, wire } from '../rooms/wear';
import { cradle, cupboard, hearthside, poorTea } from '../rooms/means';
import { hallOf } from '../rooms/halls';
import type { House, Town } from '../layout';
import { extent } from './shape';
export interface Room {
  t: 'living' | 'guest' | 'kitchen' | 'store' | 'hall';
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}
/** Doorway in the wall between two rooms: along z when `x` is set, along x when `z` is set. */
interface Link {
  a: number;
  b: number;
  from: number;
  to: number;
}
export interface Inside {
  rooms: Room[];
  links: Link[];
  door: Op;
  front: Op[];
  /** windows of the set-back wing of the hero's home */ wing: Op[];
  w: number;
  d: number;
}
const TO = 0.42,
  TI = 0.3,
  DH = 1.92;
/** Plans: 0 three in a row, 1 middle corridor, 2 two rooms deep, 3 one great room with a back chamber, 4 the hero's home, 5 one room for everything, 6 a well-off house: corridor, a guest room as deep as the house. */
export function inside(H: House): Inside {
  const E = extent(H),
    i = H.fe,
    n = H.p.length / 2,
    w = Math.hypot(H.p[((i + 1) % n) * 2] - H.p[i * 2], H.p[((i + 1) % n) * 2 + 1] - H.p[i * 2 + 1]),
    d = E.v1 - E.v0,
    x0 = TO,
    x1 = w - TO,
    z1 = -TO,
    z0 = -d + TO,
    iw = x1 - x0,
    k = H.walk!;
  let rooms: Room[], links: Link[], dx: number;
  const R = (t: Room['t'], a: number, b: number, c = z0, e = z1): Room => ({ t, x0: a, x1: b, z0: c, z1: e });
  if (k === 0) {
    const a = x0 + iw * 0.45,
      b = a + TI + (iw - 2 * TI) * 0.29;
    rooms = [R('living', x0, a), R('kitchen', a + TI, b), R('store', b + TI, x1)];
    dx = (a + TI + b) / 2;
    links = [
      { a: 1, b: 0, from: z1 - 1.5, to: z1 - 0.65 },
      { a: 1, b: 2, from: z1 - 1.5, to: z1 - 0.65 },
    ];
  } else if (k === 1) {
    const a = x0 + (iw - 1.8) * 0.52,
      b = a + TI + 1.6,
      m = z0 + (z1 - z0) * 0.42;
    rooms = [R('hall', a + TI, b), R('living', x0, a), R('guest', b + TI, x1, m + TI), R('kitchen', b + TI, x1, z0, m)];
    dx = (a + TI + b) / 2;
    links = [
      { a: 0, b: 1, from: z1 - 2.1, to: z1 - 1.2 },
      { a: 0, b: 2, from: z1 - 1.75, to: z1 - 0.9 },
      { a: 0, b: 3, from: z0 + 0.35, to: z0 + 1.2 },
    ];
  } else if (k === 2) {
    const m = z0 + 2.1,
      a = x0 + iw * 0.62,
      c = x0 + iw * 0.5;
    rooms = [R('living', x0, a, m + TI), R('guest', a + TI, x1, m + TI), R('kitchen', x0, c, z0, m), R('store', c + TI, x1, z0, m)];
    dx = a - 0.9;
    links = [
      { a: 0, b: 1, from: z1 - 1.9, to: z1 - 1.05 },
      { a: 0, b: 2, from: c - 1.4, to: c - 0.5 },
      { a: 1, b: 3, from: x1 - 1.3, to: x1 - 0.45 },
    ];
  } else if (k === 3) {
    const a = x0 + iw * 0.66,
      m = z0 + (z1 - z0) * 0.5;
    rooms = [R('living', x0, a), R('kitchen', a + TI, x1, m + TI), R('store', a + TI, x1, z0, m)];
    dx = a - 0.85;
    links = [
      { a: 0, b: 1, from: z1 - 1.5, to: z1 - 0.6 },
      { a: 1, b: 2, from: x1 - 1.35, to: x1 - 0.5 },
    ];
  } else if (k === 5) {
    rooms = [R('living', x0, x1)];
    dx = x1 - 0.95;
    links = [];
  } else if (k === 6) {
    const b = x1 - (iw - 1.8) * 0.54,
      a = b - TI - 1.6,
      m = z0 + (z1 - z0) * 0.42;
    rooms = [R('hall', a, b - TI), R('guest', b, x1), R('living', x0, a - TI, m + TI), R('kitchen', x0, a - TI, z0, m)];
    dx = (a + b - TI) / 2;
    links = [
      { a: 0, b: 1, from: z1 - 2.1, to: z1 - 1.2 },
      { a: 0, b: 2, from: z1 - 1.75, to: z1 - 0.9 },
      { a: 0, b: 3, from: z0 + 0.35, to: z0 + 1.2 },
    ];
  } else {
    // home: door kept where the yard expects it, kitchen and store in the lower wing
    dx = 2.55;
    const a = 4.2,
      m = z0 + 2.4;
    rooms = [
      R('hall', x0, a, m + TI),
      R('living', a + TI, x1),
      R('guest', x0, a, z0, m),
      R('kitchen', -4.4, -0.3 + 0.0, z0, -1.8 - TO),
      R('store', -9 + TO, -4.4 - TI, z0, -1.8 - TO),
    ];
    links = [
      { a: 0, b: 1, from: z1 - 2.5, to: z1 - 1.55 },
      { a: 0, b: 2, from: 2.6, to: 3.5 },
      { a: 2, b: 3, from: z0 + 0.6, to: z0 + 1.5 },
      { a: 3, b: 4, from: z0 + 1.4, to: z0 + 2.3 },
    ];
  }
  const dw = 0.52,
    door: Op = { x0: dx - dw, x1: dx + dw, y0: H.y, y1: H.y + 1.98, t: 'd', lit: 0 },
    front: Op[] = [door],
    wing: Op[] = [];
  for (const q of rooms) {
    if (q.z1 < z1 - 0.1 && !(k === 4 && q.x1 <= 0)) continue;
    const l = q.x1 - q.x0,
      win = q.t === 'living' || q.t === 'guest',
      c = win && k !== 5 ? Math.max(1, Math.floor(l / 1.9)) : 1,
      ww = k === 5 ? 0.86 : win ? 1.12 : 0.6;
    for (let j = 0; j < c; j++) {
      const x = q.x0 + (l * (k === 5 ? 0.36 : j + 0.5)) / c,
        o: Op = { x0: x - ww / 2, x1: x + ww / 2, y0: H.y + (win ? 0.72 : 1.25), y1: H.y + (win ? 1.98 : 1.85), t: 'w', lit: 150 };
      if (k === 4 && q.x1 <= 0) wing.push({ ...o, x0: o.x0 + 9, x1: o.x1 + 9 });
      else if (o.x1 < door.x0 - 0.35 || o.x0 > door.x1 + 0.35) front.push(o);
    }
  }
  return { rooms, links, door, front, wing, w, d };
}
export const ceil = (H: House) => Math.min(H.h - 0.34, 2.72);
/** Window seen from both sides: only the wood, so the sun comes in. */
export function openWindow(m: MB, o: Op, c: RGB, z: number) {
  const { x0, x1, y0, y1 } = o,
    f = 0.05,
    a = z - 0.03,
    b = z + 0.03;
  m.mat(L.PLAIN, c, 0.95);
  m.box(x0, y0, a, x0 + f, y1, b);
  m.box(x1 - f, y0, a, x1, y1, b);
  m.box(x0, y1 - f, a, x1, y1, b);
  m.box(x0, y0, a, x1, y0 + f, b);
  const n = Math.max(1, Math.round((x1 - x0) / 0.5));
  for (let i = 1; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    m.box(x - 0.028, y0, a, x + 0.028, y1, b);
  }
  const t = y1 - (y1 - y0) * 0.3;
  m.box(x0, t - 0.025, a, x1, t + 0.025, b);
}
/** Frame and sill of a front door; the leaves are drawn by leaves.ts, which opens them. */
export function openDoor(m: MB, o: Op, z: number) {
  const { x0, x1, y0, y1 } = o;
  m.mat(L.PLANKS, [186, 166, 138]);
  m.box(x0 - 0.02, y0, z - 0.06, x0 + 0.06, y1, z + 0.04);
  m.box(x1 - 0.06, y0, z - 0.06, x1 + 0.02, y1, z + 0.04);
  m.box(x0 - 0.12, y1 - 0.03, z - 0.08, x1 + 0.12, y1 + 0.1, z + 0.06);
  m.mat(L.STONE, [235, 226, 212]).box(x0, y0 - 0.14, -0.44, x1, y0 + 0.012, 0.2);
}
interface Side {
  len: number;
  at: () => void;
  ops: Op[];
  k: number;
}
/** The four walls of a room seen from inside: 0 back, 1 front, 2 left (low x), 3 right. */
function sides(m: MB, I: Inside, H: House, i: number): Side[] {
  const q = I.rooms[i],
    lx = q.x1 - q.x0,
    lz = q.z1 - q.z0,
    S: Side[] = [
      { k: 0, len: lx, at: () => m.push().move(q.x0, 0, q.z0), ops: [] },
      { k: 1, len: lx, at: () => m.push().move(q.x1, 0, q.z1).ry(Math.PI), ops: [] },
      {
        k: 2,
        len: lz,
        at: () =>
          m
            .push()
            .move(q.x0, 0, q.z1)
            .ry(Math.PI / 2),
        ops: [],
      },
      {
        k: 3,
        len: lz,
        at: () =>
          m
            .push()
            .move(q.x1, 0, q.z0)
            .ry(-Math.PI / 2),
        ops: [],
      },
    ];
  const O = (a: number, b: number, y0: number, y1: number, t: Op['t']): Op => ({ x0: Math.min(a, b), x1: Math.max(a, b), y0, y1, t, lit: 0 });
  const out = (o: Op, sh: number) => {
    const a = o.x0 - sh,
      b = o.x1 - sh;
    if (a > q.x0 - 0.05 && b < q.x1 + 0.05) S[1].ops.push(O(q.x1 - a, q.x1 - b, o.y0 - H.y, o.y1 - H.y, o.t));
  };
  if (Math.abs(q.z1 + TO) < 0.01 && q.x1 > 0) for (const o of I.front) out(o, 0);
  if (q.x1 <= 0) for (const o of I.wing) out(o, 9);
  for (const l of I.links) {
    if (l.a !== i && l.b !== i) continue;
    const p = I.rooms[l.a === i ? l.b : l.a],
      y1 = DH;
    if (p.x0 >= q.x1 - 0.01 && Math.max(p.z0, q.z0) < l.to) S[3].ops.push(O(l.from - q.z0, l.to - q.z0, 0, y1, 'o'));
    else if (p.x1 <= q.x0 + 0.01) S[2].ops.push(O(q.z1 - l.from, q.z1 - l.to, 0, y1, 'o'));
    else if (p.z1 <= q.z0 + 0.01) S[0].ops.push(O(l.from - q.x0, l.to - q.x0, 0, y1, 'o'));
    else S[1].ops.push(O(q.x1 - l.from, q.x1 - l.to, 0, y1, 'o'));
  }
  return S;
}
/** music: a radio may stand here, one to a wall. Niche cut into the wall, with glasses, a lamp, a radio or books. The wall must have the matching hole. */
function niche(m: MB, o: Op, c: RGB, r: Rnd, music: boolean) {
  m.mat(L.PLASTER, c, 0.9);
  reveal(m, o, 0.24, () => 0);
  m.mat(L.PLASTER, c, 0.82).face(o.x0, o.y0, o.x1, o.y1, -0.24);
  const k = r(),
    w = o.x1 - o.x0,
    y = o.y0 + 0.002;
  m.mat(L.CLOTH, [226, 216, 198]).tq(o.x0 + 0.02, y, 0.006, o.x1 - 0.02, y, 0.006, o.x1 - 0.02, y, -0.22, o.x0 + 0.02, y, -0.22);
  m.tq(o.x0 + 0.04, y - 0.07, 0.008, o.x1 - 0.04, y - 0.07, 0.008, o.x1 - 0.04, y, 0.006, o.x0 + 0.04, y, 0.006);
  if (k < 0.4) for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) glass(m, o.x0 + (w * (i + 0.7)) / 4.6, y, -0.07 - j * 0.09, j === 0);
  else if (k < 0.6) {
    teapot(m, o.x0 + w * 0.32, y, -0.12, [80, 150, 160]);
    for (let i = 0; i < 4; i++) m.mat(L.PLAIN, [230, 226, 214]).lathe(o.x0 + w * 0.72, y + i * 0.02, -0.12, [0.03, 0, 0.09, 0.05, 0.085, 0.05, 0, 0.012], 12);
  } else if (k < 0.8 || !music) {
    lamp(m, o.x0 + w * 0.3, y, -0.12);
    for (let i = 0; i < 4; i++)
      m.mat(
        L.PLAIN,
        pick(r, [
          [94, 40, 36],
          [44, 70, 98],
          [60, 88, 66],
          [168, 142, 88],
        ] as RGB[]),
      ).box(o.x0 + w * 0.52, y + i * 0.032, -0.19, o.x0 + w * (0.86 + r() * 0.06), y + 0.03 + i * 0.032, -0.04, 63);
  } else radio(m, o.x0 + w * 0.5, y, -0.12);
}
const free = (s: Side, a: number, b: number, y = 1) => a > 0.04 && b < s.len - 0.04 && !s.ops.some((o) => o.y0 < y && o.x1 > a && o.x0 < b);
/** Longest stretches of a wall without a doorway. */
function runs(s: Side) {
  const cut = s.ops.filter((o) => o.y0 < 0.3).sort((a, b) => a.x0 - b.x0),
    o: [number, number][] = [];
  let x = 0.06;
  for (const c of cut) {
    if (c.x0 - 0.25 - x > 1) o.push([x, c.x0 - 0.25]);
    x = c.x1 + 0.25;
  }
  if (s.len - 0.06 - x > 1) o.push([x, s.len - 0.06]);
  return o;
}
/** Where daylight comes into a room: windows and the front door, and a little through the doorways of lighter rooms. */
function light(m: MB, I: Inside, H: House, i: number, h: number) {
  const q = I.rooms[i],
    O: Open[] = [];
  const out = (o: Op, sh: number) => {
    const x = (o.x0 + o.x1) / 2 - sh;
    if (x > q.x0 && x < q.x1) O.push([x, (o.y0 + o.y1) / 2 - H.y, q.z1 + TO - 0.12, (o.x1 - o.x0) * (o.t === 'd' ? 0.6 : 0.92), (o.y1 - o.y0) * 0.92, 0, -1]);
  };
  if (Math.abs(q.z1 + TO) < 0.01 && q.x1 > 0) for (const o of I.front) out(o, 0);
  if (q.x1 <= 0) for (const o of I.wing) out(o, 9);
  for (const l of I.links) {
    if (l.a !== i && l.b !== i) continue;
    const p = I.rooms[l.a === i ? l.b : l.a],
      c = (l.from + l.to) / 2,
      w = (l.to - l.from) * 0.4;
    if (p.x0 >= q.x1 - 0.01 && Math.max(p.z0, q.z0) < l.to) O.push([q.x1 + 0.1, 0.95, c, w, 1.7, -1, 0]);
    else if (p.x1 <= q.x0 + 0.01) O.push([q.x0 - 0.1, 0.95, c, w, 1.7, 1, 0]);
    else if (p.z1 <= q.z0 + 0.01) O.push([c, 0.95, q.z0 - 0.1, w, 1.7, 0, 1]);
    else O.push([c, 0.95, q.z1 + 0.1, w, 1.7, 0, -1]);
  }
  const lx = q.x1 - q.x0,
    lz = q.z1 - q.z0;
  return daylight(m, O, 2 * (lx * lz + (lx + lz) * h));
}
export function interior(m: MB, H: House, T: Town) {
  const I = inside(H),
    n = H.p.length / 2,
    i0 = H.fe,
    i1 = (i0 + 1) % n,
    dx = (H.p[i1 * 2] - H.p[i0 * 2]) / I.w,
    dz = (H.p[i1 * 2 + 1] - H.p[i0 * 2 + 1]) / I.w,
    h = ceil(H),
    r = rng((H.s * 5.3 + 0.21) % 1);
  void T;
  m.frame(H.p[i0 * 2], H.y, H.p[i0 * 2 + 1], dx, dz);
  m.weather();
  m.indoor = true;
  m.cast = 0;
  m.seed = (H.s * 255) | 0;
  I.rooms.forEach((q, i) => {
    m.day = light(m, I, H, i, h);
    const poor = H.walk === 5,
      rich = H.walk === 6;
    const S = sides(m, I, H, i),
      lx = q.x1 - q.x0,
      lz = q.z1 - q.z0,
      cx = (q.x0 + q.x1) / 2,
      cz = (q.z0 + q.z1) / 2,
      nice = q.t === 'living' || q.t === 'guest',
      paint = pick(r, DADO),
      up: RGB =
        H.walk === 5
          ? [204, 186, 156]
          : pick(r, [
              [232, 226, 212],
              [226, 218, 196],
              [218, 222, 214],
            ] as RGB[]),
      sooty = q.t === 'kitchen' ? 0.72 : H.walk === 5 ? 0.6 : 1;
    const nich: Op[] = [];
    let lit = false;
    if (nice) {
      const s = S[0];
      for (let x = 0.7; x < s.len - 0.9; x += H.walk === 5 ? 9 : 1.5)
        if (free(s, x - 0.1, x + 0.65, 2)) nich.push({ x0: x, x1: x + 0.55, y0: 1.22, y1: 1.72, t: 'o', lit: 0 });
      s.ops.push(...nich);
    }
    const sx = q.t === 'living' ? stoveX(H, q) : -99,
      gs = 0.36; // smoke of the stove on the wall behind and the ceiling, hands and backs along the lower wall
    for (const s of S) {
      s.at();
      const k = s.k * 3.1 + i * 7.7,
        smoke = (x: number, y: number) =>
          s.k === 0 && sx > -90 ? 1 - 0.34 * Math.exp(-(((x + q.x0 - sx) / 0.42) ** 2)) * Math.min(1, Math.max(0, (y - 1.5) / 0.9)) : 1,
        uneven = (x: number, y: number) =>
          (0.9 + 0.14 * noise3(x * 0.9 + k, y * 1.1, 2)) *
          (1 - 0.12 * Math.max(0, 1 - y / 0.3)) *
          (1 - 0.1 * Math.max(0, (y - h + 0.5) / 0.5)) *
          smoke(x, y) *
          grime(x, y, h, k);
      if (poor) {
        m.mat(L.DAUB, [250, 238, 220]);
        wallGrid(m, s.len, 0, h, s.ops, gs, gs, () => 0, 0, 0, 0, 0, 0, {
          x: [],
          y: [0.4],
          f: (x, y) => uneven(x, y) * (1 - 0.42 * Math.min(1, Math.max(0, (y - 1.3) / 1.4)) * (0.6 + 0.7 * noise3(x * 1.1 + k, y, 3))),
        });
      } else if (nice || q.t === 'hall') {
        m.mat(L.PLASTER, paint);
        wallGrid(m, s.len, 0, 1.0, s.ops, gs, 0.5, () => 0, 0, 0, 0, 0, 0, { x: [], y: [0.3], f: uneven });
        m.mat(L.PLASTER, up);
        wallGrid(m, s.len, 1.0, h, s.ops, gs, gs, () => 0, 0, 0, 0, 0, 0, { x: [], y: [], f: uneven });
        m.mat(L.PLAIN, paint, 0.6);
        for (const [a, b] of runs(s)) if (free(s, a + 0.02, b - 0.02, 1.05)) m.box(a, 0.99, 0, b, 1.012, 0.004, 28);
      } else {
        m.mat(q.t === 'kitchen' ? L.MUD : L.DAUB, [250, 238, 222]);
        wallGrid(m, s.len, 0, h, s.ops, gs, gs, () => 0, 0, 0, 0, 0, 0, {
          x: [],
          y: [0.7, 1.4, 2.1],
          f: (x, y) => 1 - (q.t === 'kitchen' ? 0.5 : 0.12) * Math.min(1, Math.max(0, (y - 0.6) / 1.9)) * (0.7 + noise3(x * 1.3, y, i) * 0.6),
        });
      }
      if (!poor && (nice || q.t === 'hall')) {
        chips(m, s.len, h, s.ops, r, H.walk === 4 ? 2 : 2 + Math.floor(s.len * 0.5));
        const d = s.ops.find((o) => o.y0 < 0.1);
        if (d && !lit) {
          lit = true;
          const x = d.x1 + 0.2 < s.len - 0.1 ? d.x1 + 0.16 : d.x0 - 0.16;
          if (x > 0.1) wire(m, x, h, s.len, r);
        }
      }
      for (const o of s.ops) {
        if (nich.includes(o)) {
          niche(m, o, up, r, nich.indexOf(o) === 1);
          continue;
        }
        const outer = o.t !== 'o';
        m.mat(!poor && (nice || q.t === 'hall') ? L.PLASTER : L.MUD, !poor && (nice || q.t === 'hall') ? up : [246, 232, 214], sooty);
        const link = !outer && I.links.some((l) => l.a === i);
        if (outer || link) reveal(m, o, outer ? TO - 0.24 : TI, () => 0);
        if (outer && o.t === 'w') {
          m.mat(L.PLASTER, up).box(o.x0 - 0.05, o.y0 - 0.05, -0.2, o.x1 + 0.05, o.y0 + 0.004, 0.06, 31);
          if (nice) {
            sill(m, o.x0, o.x1, o.y0 + 0.004, 0.17, r);
            curtains(
              m,
              o.x0,
              o.x1,
              o.y0 - 0.25,
              o.y1 + 0.13,
              pick(r, [
                [158, 66, 58],
                [98, 124, 116],
                [190, 158, 100],
                [214, 204, 186],
                [92, 82, 112],
              ] as RGB[]),
              r() < 0.5 ? L.QUILT : L.CLOTH,
              r,
            );
          } else {
            m.mat(L.METAL, [70, 66, 62]).lathe(o.x0 + 0.14, o.y0 + 0.006, -0.05, [0.03, 0, 0.034, 0.08, 0.028, 0.08, 0, 0.07], 8);
          }
        }
        if (link) {
          m.mat(L.PLANKS, [176, 154, 126]).box(o.x0 - 0.06, o.y1, -TI - 0.02, o.x1 + 0.06, o.y1 + 0.07, 0.02);
          if (r() < 0.75)
            folds(
              m,
              o.x0 - 0.02,
              o.x0 + 0.2,
              0.06,
              o.y1 - 0.02,
              0.05,
              pick(r, [
                [108, 48, 50],
                [66, 78, 98],
                [128, 108, 78],
                [84, 70, 92],
              ] as RGB[]),
              r() < 0.5 ? L.QUILT : L.CLOTH,
              r,
            );
        }
      }
      m.pop();
    }
    // floor, ceiling of poplar poles with brush and mats over them
    m.mat(L.ROOF, [236, 222, 204], q.t === 'kitchen' ? 0.8 : 0.95);
    sheet(m, q.x0, q.z0, q.x1, q.z1, 0.004);
    m.mat(L.BRUSH, [214, 192, 164], 0.9 * sooty);
    under(m, q.x0, q.z0, q.x1, q.z1, h);
    const along = lx < lz;
    m.mat(L.WOOD, [236, 216, 188], sooty);
    for (let u = 0.22; u < (along ? lz : lx) - 0.1; u += 0.46) {
      const R = 0.058 + r() * 0.018,
        w = (r() - 0.5) * 0.08;
      along
        ? pole(m, q.x0, h - 0.05, q.z0 + u, q.x1, h - 0.05, q.z0 + u + w, R, R * 0.85)
        : pole(m, q.x0 + u, h - 0.05, q.z0, q.x0 + u + w, h - 0.05, q.z1, R, R * 0.85);
    }
    bulb(m, cx, h - 0.62, cz, 0.55);
    const wall = (k: number, f: (s: Side) => void) => {
      S[k].at();
      f(S[k]);
      m.pop();
    };
    if (nice) {
      // straw mat from wall to wall, striped cloth over it, a knotted rug in the middle
      poor ? m.mat(L.CLOTH, [158, 132, 100]) : m.mat(L.STRAW, [214, 194, 158]);
      sheet(m, q.x0 + 0.03, q.z0 + 0.03, q.x1 - 0.03, q.z1 - 0.03, 0.009);
      if (rich) {
        m.mat(L.CARPET, [206, 176, 170]);
        sheet(m, q.x0 + 0.04, q.z0 + 0.04, q.x1 - 0.04, q.z1 - 0.04, 0.013);
      } else if (!poor) {
        m.mat(L.STRIPE, [214, 196, 188]);
        sheet(m, q.x0 + 0.62, q.z0 + 0.62, q.x1 - 0.62, q.z1 - 0.62, 0.014);
      }
      const long = lx >= lz,
        a = Math.min((long ? lx : lz) - 1.7, 3.1),
        b = Math.min((long ? lz : lx) - 1.5, 2.1);
      if (poor) {
        rug(m, L.STRIPE, [190, 168, 156], cx + 0.5, 0.014, cz - 0.4, 1.9, 1.2, 0.3, 0.8);
        rug(m, L.CARPET, [176, 150, 150], cx - 0.9, 0.016, cz + 0.45, 1.5, 1.0, -0.22, 0.78);
      }
      if (poor) rug(m, L.KILIM, [214, 200, 188], cx - 0.2, 0.018, cz, Math.min(a, 2.2), Math.min(b, 1.5), (long ? 0 : Math.PI / 2) + 0.08, 0.86);
      else if (a > 1.2 && b > 0.9)
        rug(
          m,
          L.CARPET,
          pick(r, [
            [255, 246, 240],
            [236, 214, 214],
            [250, 226, 196],
          ] as RGB[]),
          cx,
          0.02,
          cz,
          a,
          b,
          (long ? 0 : Math.PI / 2) + (r() - 0.5) * 0.05,
        );
      const c = pick(r, WINE);
      let bed = false;
      const order = seating(H, q);
      for (const k of order)
        wall(k, (s) => {
          for (let [a, b] of runs(s)) {
            if (k > 1) {
              a = Math.max(a, 0.82);
              b = Math.min(b, s.len - 0.82);
            }
            if (!bed && k === 0 && b - a > 2.6) {
              bed = true;
              bedding(
                m,
                b - 0.72,
                r,
                pick(r, [
                  [214, 196, 168],
                  [204, 150, 140],
                  [176, 190, 176],
                ] as RGB[]),
              );
              b -= 1.45;
            }
            if (b - a > 0.95)
              toshak(
                m,
                a,
                b,
                poor
                  ? pick(r, [
                      [126, 66, 62],
                      [92, 96, 112],
                      [134, 112, 84],
                      [88, 102, 84],
                    ] as RGB[])
                  : c,
                r,
              );
          }
        });
      if (poor) wall(3, (s) => hearthside(m, s.len, r));
      if (rich && q.t === 'guest') wall(3, (s) => cupboard(m, s.len / 2, r));
      if (poor || (rich && q.t === 'living')) {
        m.push()
          .move(poor ? q.x0 + 1.25 : q.x1 - 1.5, 0, q.z1 - 0.62)
          .ry(0.12);
        cradle(m, r);
        m.pop();
      }
      if (poor) poorTea(m, cx - 0.1, cz, r);
      else tea(m, cx, cz, r, 0.032, (long ? 0 : Math.PI / 2) + (r() - 0.5) * 0.12);
      wall(2, (s) => {
        const u = s.len / 2;
        if (poor) {
          if (free(s, 0.5, 1.7, 2)) pegs(m, 0.55, 4, r);
        } else if (free(s, u - 0.7, u + 0.7, 2)) {
          m.push().move(0, 0, 0.014);
          m.mat(L.CARPET, [240, 220, 208]).face(u - 0.62, 1.12, u + 0.62, 2.0, 0);
          m.pop();
          m.mat(L.WOOD, [150, 126, 98]).rod(u - 0.68, 2.02, 0.022, u + 0.68, 2.02, 0.022, 0.012, 6, 0.012, true);
        } else if (free(s, 0.9, 1.5, 2)) {
          pic(m, G.PAPERS, 0.95, 1.35, 1.4, 1.95, 0.012, ...CAL);
        }
      });
      if (!poor && !(rich && q.t === 'guest'))
        wall(3, (s) => {
          if (free(s, 0.3, 0.9, 2.1)) clock(m, 0.6, 1.84);
          const R = runs(s).find(([a, b]) => b - a > 2.4);
          if (R && free(s, R[1] - 1.5, R[1] - 0.2, 2)) {
            const n = Math.min(4, ((R[1] - R[0] - 1.3) / 0.27) | 0);
            if (n > 1) pegs(m, R[1] - 0.25 - n * 0.27, n, r);
          }
        });
      wall(1, (s) => {
        for (const [a, b] of runs(s))
          for (let x = a + 0.05; x < Math.min(b, a + 1) - 0.6; x += 1)
            if (free(s, x, x + 0.58, 2)) {
              m.mat(L.WOOD, [128, 98, 66]).box(x + 0.02, 1.42, 0, x + 0.6, 1.88, 0.018, 31);
              pic(m, G.PAPERS, x + 0.05, 1.45, x + 0.57, 1.85, 0.02, ...LAND);
              return;
            }
      });
      if (q.t === 'living') {
        stove(m, sx, cz + 0.2, h, q.z0, r);
        thermos(m, cx - 0.98, 0.024, cz + 0.32, r() * 3);
      } else dambura(m, q.x1 - 0.95, 0.02, q.z0 + 0.13, 0, -0.12);
    } else if (q.t === 'kitchen') {
      // sunken oven in a clay bench, hearth, shelves, jars, gas ring
      wall(0, (s) => {
        const w = Math.min(2.1, s.len - 0.3),
          a = free(s, 0.1, 0.1 + w) ? 0.1 : free(s, s.len - w - 0.1, s.len - 0.1) ? s.len - w - 0.1 : -1;
        if (a >= 0) {
          m.mat(L.DAUB, [236, 218, 194], 0.88);
          pad(m, a, 0, 0, a + w, 0.44, 0.95, 0.07, 0.006, 0.09, 0.03);
          m.mat(L.MUD, [170, 150, 130], 0.75).lathe(a + 0.6, 0.43, 0.5, [0.44, 0, 0.4, 0.06, 0.32, 0.085, 0.27, 0.075, 0.25, 0.03], 24);
          m.mat(L.PLAIN, [16, 11, 9]).lathe(a + 0.6, 0.458, 0.5, [0.262, 0, 0, 0.001], 20);
          m.mat(L.EMIT, [150, 50, 16]).glow = 46;
          for (let i = 0; i < 9; i++) {
            const u = r() * 6.28,
              v = r() * 0.13;
            m.lathe(a + 0.6 + Math.cos(u) * v, 0.46, 0.5 + Math.sin(u) * v, [0.012 + r() * 0.016, 0, 0, 0.002], 6);
          }
          m.glow = 0;
          m.mat(L.CLOTH, [214, 206, 190]);
          pad(m, a + 1.08, 0.45, 0.2, a + 1.46, 0.56, 0.62, 0.05, 0.03, 0.1, 0.04);
          for (let i = 0; i < 5; i++) naan(m, a + w - 0.3, 0.45 + i * 0.02, 0.5, 0.2 + i * 0.14, 1.05);
          m.mat(L.WOOD).rod(a + 0.05, 0.47, 0.12, a + 1.0, 0.47, 0.06, 0.016, 7, 0.016, true);
          m.mat(L.METAL, [92, 88, 84]).rod(a + 1.04, 0.46, 0.36, a + 1.12, 1.28, 0.03, 0.008, 5);
        }
        for (const y of [1.35, 1.75]) {
          if (!free(s, 0.15, s.len - 0.15, 2.1)) continue;
          m.mat(L.PLANKS, [186, 164, 134], 0.85).box(0.15, y, 0, s.len - 0.15, y + 0.03, 0.26);
          for (const x of [0.3, s.len / 2, s.len - 0.3])
            (m.box(x - 0.02, y - 0.16, 0, x + 0.02, y, 0.03, 63), m.rod(x, y - 0.14, 0.02, x, y - 0.01, 0.22, 0.012, 5));
          m.mat(L.QUILT, [214, 198, 176]).tq(0.17, y - 0.07, 0.264, s.len - 0.17, y - 0.07, 0.264, s.len - 0.17, y + 0.032, 0.262, 0.17, y + 0.032, 0.262);
          let x = 0.32;
          while (x < s.len - 0.32) {
            const k = r();
            if (k < 0.22) {
              teapot(
                m,
                x,
                y + 0.03,
                0.13,
                pick(r, [
                  [80, 150, 160],
                  [196, 150, 70],
                  [150, 60, 55],
                ] as RGB[]),
              );
              x += 0.32;
            } else if (k < 0.42) {
              pot(m, x, y + 0.03, 0.13, 0.72, r() * 6);
              x += 0.27;
            } else if (k < 0.7) {
              const c = pick(r, [
                [230, 228, 220],
                [196, 206, 210],
                [120, 160, 170],
              ] as RGB[]);
              for (let i = 0; i < 6; i++)
                m.mat(L.PLAIN, c, 1 - (i & 1) * 0.05).lathe(x, y + 0.03 + i * 0.014, 0.13, [0.05, 0, 0.115, 0.022, 0.112, 0.024, 0.05, 0.006, 0, 0.006], 16);
              x += 0.28;
            } else if (k < 0.86) {
              for (let i = 0; i < 3; i++) glass(m, x - 0.05 + i * 0.075, y + 0.03, 0.11 + (i & 1) * 0.07, false);
              x += 0.26;
            } else {
              m.mat(L.MUD, [206, 158, 124]).lathe(x, y + 0.03, 0.13, [0.05, 0, 0.09, 0.08, 0.05, 0.17, 0.06, 0.2, 0.03, 0.19], 13);
              x += 0.25;
            }
          }
        }
      });
      wall(1, (s) => {
        for (const [a, b] of runs(s))
          if (b - a > 1.1) {
            cylinder(m, a + 0.25, 0, 0.3, hex(0x4a7a86));
            m.mat(L.METAL, [120, 118, 114]).box(a + 0.52, 0, 0.12, a + 0.92, 0.16, 0.48);
            m.mat(L.PLAIN, [40, 38, 36]).rod(a + 0.32, 0.52, 0.32, a + 0.55, 0.1, 0.4, 0.009, 5);
            pot(m, a + 0.72, 0.165, 0.3, 1.05, 1);
            if (free(s, a + 0.4, a + 1.05, 2)) {
              m.mat(L.WOOD).rod(a + 0.36, 1.72, 0.03, a + 1.1, 1.72, 0.03, 0.012, 5, 0.012, true);
              for (let i = 0; i < 4; i++) {
                const x = a + 0.45 + i * 0.17;
                m.mat(L.METAL, [150, 148, 142]).rod(x, 1.36, 0.05, x, 1.71, 0.05, 0.006, 4);
                i & 1
                  ? m.lathe(x, 1.3, 0.05, [0, 0, 0.045, 0.02, 0.05, 0.05, 0.045, 0.05, 0, 0.02], 10)
                  : m.box(x - 0.045, 1.26, 0.045, x + 0.045, 1.38, 0.055, 63);
              }
            }
            break;
          }
      });
      for (const k of [2, 3])
        wall(k, (s) => {
          const R = runs(s)[0];
          if (!R) return;
          const x = R[0] + 0.5;
          m.mat(L.MUD, [214, 162, 126]).lathe(x, 0, 0.3, [0.13, 0, 0.23, 0.12, 0.27, 0.3, 0.19, 0.5, 0.1, 0.58, 0.13, 0.64, 0.09, 0.62], 18);
          m.mat(L.WOOD).lathe(x, 0.625, 0.3, [0.14, 0, 0.14, 0.02, 0, 0.022], 12);
          if (R[1] - x > 0.9) jug(m, x + 0.52, 0, 0.26, 0.95, k);
          if (free(s, x - 0.3, x + 0.5, 2)) {
            m.mat(L.WOOD, [160, 140, 116]).rod(x + 0.35, 1.88, 0, x + 0.35, 1.9, 0.09, 0.011, 5);
            for (let i = 0; i < 11; i++) {
              const y = 1.8 - i * 0.07;
              m.mat(L.PLAIN, i % 3 ? [150, 84, 62] : [176, 112, 80], 0.85 + r() * 0.2).lathe(
                x + 0.35 + (i & 1 ? 0.04 : -0.04),
                y,
                0.08,
                [0, 0, 0.036, 0.018, 0.043, 0.042, 0.012, 0.072, 0, 0.09],
                9,
              );
            }
          }
        });
    } else if (q.t === 'store') {
      wall(0, (s) => {
        let k = 0;
        for (const [a, b] of runs(s))
          for (let x = a + 0.45; x < b - 0.4; x += 0.78)
            for (let y = 0; y < 3 - (k % 2); y++) {
              sack(
                m,
                x,
                y * 0.3,
                0.42,
                r,
                true,
                pick(r, [
                  [240, 214, 170],
                  [236, 230, 216],
                  [214, 196, 160],
                ] as RGB[]),
              );
              if (!y) k++;
            }
        for (const y of [1.6])
          if (free(s, 0.2, s.len - 0.2, 2)) {
            m.mat(L.PLANKS, [176, 154, 126]).box(0.2, y, 0, s.len - 0.2, y + 0.03, 0.3);
            for (let x = 0.45; x < s.len - 0.4; x += 0.42)
              r() < 0.5
                ? m.mat(L.MUD, [206, 158, 124]).lathe(x, y + 0.03, 0.15, [0.07, 0, 0.13, 0.1, 0.07, 0.24, 0.085, 0.28, 0.05, 0.27], 13)
                : m.mat(L.METAL, [168, 140, 74]).lathe(x, y + 0.03, 0.15, [0.1, 0, 0.1, 0.24, 0, 0.24], 13);
          }
      });
      wall(3, (s) => {
        const R = runs(s)[0];
        if (!R) return;
        const x = R[0] + 0.75;
        m.mat(L.DAUB, [255, 246, 230]).lathe(x, 0, 0.52, [0.4, 0, 0.45, 0.15, 0.46, 1.1, 0.38, 1.4, 0.24, 1.5, 0.22, 1.46, 0, 1.46], 20);
        m.mat(L.WOOD).lathe(x, 0.12, 0.52, [0, 0, 0, 0], 3);
        m.mat(L.CLOTH, [150, 120, 84]).box(x - 0.09, 0.16, 0.965, x + 0.09, 0.3, 0.985, 31);
        if (R[1] - R[0] > 2.2) {
          openSack(m, x + 0.85, 0, 0.4, r, L.POTATO);
          openSack(m, x + 1.4, 0, 0.42, r, L.NUTS, [240, 226, 200]);
        }
      });
      wall(2, (s) => {
        const R = runs(s)[0];
        if (!R) return;
        const x = R[0] + 0.5;
        m.mat(L.POTATO).heap(x + 0.2, 0, 0.45, 0.6, 0.42, 0.36, 16);
        if (free(s, x, x + 0.7, 2)) {
          for (const [u, l] of [
            [0.1, 1.5],
            [0.35, 1.35],
          ]) {
            m.mat(L.WOOD).rod(x + u, 0.02, 0.24, x + u + 0.03, l, 0.05, 0.018, 6);
            m.mat(L.METAL, [110, 104, 98]).box(x + u - 0.1, 0, 0.2, x + u + 0.1, 0.28, 0.222);
          }
        }
      });
    } else {
      // hall: coats on pegs, shoes, water
      wall(0, (s) => {
        if (free(s, 0.2, 1.2, 2)) pegs(m, 0.2, 4, r);
      });
      for (let i = 0; i < 5; i++) {
        const z = q.z1 - 0.7 - i * 0.28;
        for (const s of [-0.06, 0.06]) {
          m.push()
            .move((i & 1 ? q.x0 + 0.22 : q.x1 - 0.22) + s, 0.005, z)
            .ry(r() * 0.5);
          m.mat(
            L.PLAIN,
            pick(r, [
              [54, 42, 34],
              [36, 34, 34],
              [120, 84, 56],
            ] as RGB[]),
          ).lathe(0, 0, 0, [0.04, 0, 0.046, 0.012, 0.044, 0.035, 0.03, 0.055, 0, 0.05], 12, 0.85, 2.5);
          m.pop();
        }
      }
      m.mat(L.STRIPE, [236, 216, 200]);
      sheet(m, cx - 0.45, q.z0 + 0.3, cx + 0.45, q.z1 - 0.3, 0.012);
      jug(m, q.x0 + 0.3, 0, q.z0 + 0.35, 1);
    }
  });
  m.indoor = false;
  m.day = null;
  m.cast = 2;
  // over the ceiling, along the walls: closes the joint between wall and roof, where the sun drew a thin line on the wall below
  if (H.walk !== 4 && H.h - h > 0.12) {
    const y0 = h + 0.03,
      y1 = H.h - 0.05,
      e = 0.07,
      t = TO + 0.45;
    m.mat(L.MUD, [200, 180, 150]);
    m.box(e, y0, -t, I.w - e, y1, -e, 63);
    m.box(e, y0, -I.d + e, I.w - e, y1, -I.d + t, 63);
    m.box(e, y0, -I.d + t, t, y1, -t, 63);
    m.box(I.w - t, y0, -I.d + t, I.w - e, y1, -t, 63);
  }
}
/** Which walls have mattresses along them. The rest is free for other things: shelves in a one-room house, the glass cupboard of a well-off one. */
const seating = (H: House, q: Room) =>
  H.walk === 5 ? [0, 2] : H.walk === 6 ? (q.t === 'guest' ? [0, 2] : [0, 2, 3]) : q.t === 'living' ? [0, 1, 2, 3] : [0, 3, 2];
const k4 = (H: House) => H.walk === 4;
/** The stove stands on the side away from the front door. */
const stoveX = (H: House, q: Room) => (H.walk === 2 || H.walk === 3 ? q.x0 + 1.3 : q.x1 - 1.25);
/** Walls with their doorways, floor and roof, furniture that stands in the way, lamps. */
export function roomColliders(T: Town, H: House) {
  const I = inside(H),
    n = H.p.length / 2,
    a = H.fe * 2,
    b = ((H.fe + 1) % n) * 2,
    f = { x: H.p[a], z: H.p[a + 1], ax: (H.p[b] - H.p[a]) / I.w, az: (H.p[b + 1] - H.p[a + 1]) / I.w },
    y0 = H.y - 0.02,
    y1 = H.y + H.h,
    c = H.y + ceil(H),
    B = (x0: number, z0: number, x1: number, z1: number, lo = y0, hi = y1) => {
      if (x1 - x0 > 0.02 && z1 - z0 > 0.02) T.fbox(f, x0, lo, z0, x1, hi, z1);
    };
  const D = I.d,
    home = k4(H),
    parts4: [number, number, number, number][] = home
      ? [
          [0, -D, I.w, 0],
          [-9, -D, 0, -1.8],
        ]
      : [[0, -D, I.w, 0]];
  for (const [x0, z0, x1, z1] of parts4) {
    B(x0, z0, x1, z1, H.lo - 0.3, H.y);
    B(x0, z0, x1, z1, c, y1);
    const [px, pz] = [f.x + (f.ax * (x0 + x1)) / 2 - (f.az * (z0 + z1)) / 2, f.z + (f.az * (x0 + x1)) / 2 + (f.ax * (z0 + z1)) / 2];
    T.floor(px, pz, f.ax, f.az, (x1 - x0) / 2, (z1 - z0) / 2, H.y);
  }
  // outer walls
  B(0, -TO, I.door.x0, 0);
  B(I.door.x1, -TO, I.w, 0);
  B(I.door.x0, -TO, I.door.x1, 0, I.door.y1, y1);
  B(home ? -9 : 0, -D, I.w, -D + TO);
  B(I.w - TO, -D, I.w, 0);
  if (home) {
    B(-9, -1.8 - TO, 0, -1.8);
    B(-9, -D, -9 + TO, -1.8);
    B(0, -2.3, TO, 0);
  } else B(0, -D, TO, 0);
  // inner walls: around each doorway
  I.links.forEach((l) => {
    const p = I.rooms[l.a],
      q = I.rooms[l.b];
    if (q.x0 >= p.x1 - 0.01 || q.x1 <= p.x0 + 0.01) {
      const x0 = Math.min(p.x1, q.x1),
        x1 = Math.max(p.x0, q.x0),
        z0 = Math.max(p.z0, q.z0) - TI,
        z1 = Math.min(p.z1, q.z1) + TI;
      B(x0, z0, x1, l.from);
      B(x0, l.to, x1, z1);
      B(x0, l.from, x1, l.to, H.y + DH, y1);
    } else {
      const z0 = Math.min(p.z1, q.z1),
        z1 = Math.max(p.z0, q.z0),
        x0 = Math.min(p.x0, q.x0),
        x1 = Math.max(p.x1, q.x1),
        u0 = Math.max(p.x0, q.x0) - TI,
        u1 = Math.min(p.x1, q.x1) + TI;
      void x0;
      void x1;
      B(u0, z0, l.from, z1);
      B(l.to, z0, u1, z1);
      B(l.from, z0, l.to, z1, H.y + DH, y1);
    }
  });
  // walls without a doorway: between neighbours that only touch
  I.rooms.forEach((p, i) =>
    I.rooms.forEach((q, j) => {
      if (j <= i || I.links.some((l) => (l.a === i && l.b === j) || (l.a === j && l.b === i))) return;
      const ox0 = Math.max(p.x0, q.x0),
        ox1 = Math.min(p.x1, q.x1),
        oz0 = Math.max(p.z0, q.z0),
        oz1 = Math.min(p.z1, q.z1);
      if (ox1 - ox0 > 0.3) {
        const lo = Math.min(p.z1, q.z1),
          hi = Math.max(p.z0, q.z0);
        if (hi - lo > 0 && hi - lo < 0.5) B(ox0 - TI, lo, ox1 + TI, hi);
      } else if (oz1 - oz0 > 0.3) {
        const lo = Math.min(p.x1, q.x1),
          hi = Math.max(p.x0, q.x0);
        if (hi - lo > 0 && hi - lo < 0.8) B(lo, oz0 - TI, hi, oz1 + TI);
      }
    }),
  );
  // for the game: the doorstep, and the middle of each room (game/own/house.ts)
  {
    const yaw = Math.atan2(-f.az, f.ax),
      at = (x: number, z: number): [number, number] => [f.x + f.ax * x - f.az * z, f.z + f.az * x + f.ax * z],
      name = `walk${H.walk}_${Math.round(H.cx)}_${Math.round(H.cz)}`;
    T.out.anchors.push([name, ...at((I.door.x0 + I.door.x1) / 2, 1.3), yaw, H.y]);
    for (const q of I.rooms) T.out.anchors.push([`${name}_${q.t}`, ...at((q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2), yaw, H.y]);
  }
  const group = `walk${H.walk}_${Math.round(H.cx)}_${Math.round(H.cz)}`;
  for (const q of I.rooms) {
    const s = stoveX(H, q);
    hallOf(
      T,
      f,
      'home',
      group,
      H.y,
      c - H.y,
      q.x0,
      q.z0,
      q.x1,
      q.z1,
      (I.door.x0 + I.door.x1) / 2,
      0,
      q.t === 'living' ? [s, 0.45, (q.z0 + q.z1) / 2 + 0.2] : null,
    );
  }
  for (const q of I.rooms) {
    const cx = (q.x0 + q.x1) / 2,
      cz = (q.z0 + q.z1) / 2,
      x = f.x + f.ax * cx - f.az * cz,
      z = f.z + f.az * cx + f.ax * cz;
    T.out.soft.push(T.out.rooms.length);
    T.out.rooms.push(x, c - 0.55, z);
    T.out.lamps.push(x, c - 0.55, z);
    if (q.t === 'living') {
      const s = stoveX(H, q);
      B(s - 0.22, cz, s + 0.22, cz + 0.42, H.y, H.y + 1);
    }
    if (H.walk === 5) {
      B(q.x1 - 0.5, q.z0 + 0.15, q.x1, q.z0 + Math.min(2.4, q.z1 - q.z0 - 1.3), H.y, H.y + 1.6);
    }
    if (H.walk === 6 && q.t === 'guest') B(q.x1 - 0.48, cz - 0.95, q.x1, cz + 0.95, H.y, H.y + 1.9);
    if (H.walk === 5 || (H.walk === 6 && q.t === 'living')) {
      const x0 = H.walk === 5 ? q.x0 + 1.25 : q.x1 - 1.5;
      B(x0 - 0.45, q.z1 - 0.9, x0 + 0.45, q.z1 - 0.34, H.y, H.y + 0.6);
    }
    if (q.t === 'store') B(q.x0 + 0.1, q.z0, q.x1 - 0.1, q.z0 + 0.75, H.y, H.y + 0.7);
    // floor mattresses and the bedding chest, laid out as in interior()
    const yaw = Math.atan2(-f.az, f.ax),
      seat = (kind: string, a: number, b: number, turn: number, up: number) =>
        T.out.seats.push([group, kind, f.x + f.ax * a - f.az * b, H.y + up, f.z + f.az * a + f.ax * b, yaw + turn]);
    if (q.t === 'kitchen') seat('cook', cx, q.z0 + 1.35, Math.PI, 0);
    if (q.t === 'living' || q.t === 'guest') {
      const S = sides(null as never, I, H, I.rooms.indexOf(q));
      let bed = false;
      const on = (k: number, a: number, b: number, d0: number, d1: number, h: number) =>
        k === 0
          ? B(q.x0 + a, q.z0 + d0, q.x0 + b, q.z0 + d1, H.y, H.y + h)
          : k === 1
            ? B(q.x1 - b, q.z1 - d1, q.x1 - a, q.z1 - d0, H.y, H.y + h)
            : k === 2
              ? B(q.x0 + d0, q.z1 - b, q.x0 + d1, q.z1 - a, H.y, H.y + h)
              : B(q.x1 - d1, q.z0 + a, q.x1 - d0, q.z0 + b, H.y, H.y + h);
      for (const k of seating(H, q))
        for (let [a, b] of runs(S[k])) {
          if (k > 1) {
            a = Math.max(a, 0.82);
            b = Math.min(b, S[k].len - 0.82);
          }
          if (!bed && k === 0 && b - a > 2.6) {
            bed = true;
            on(0, b - 1.34, b - 0.1, 0, 0.56, 1.4);
            b -= 1.45;
          }
          if (b - a > 0.95) {
            on(k, a, b, 0.04, 0.78, 0.13);
            const beds = Math.floor((b - a) / 1.86);
            for (let i = 0; i < beds; i++) {
              const u = a + ((b - a) * (i + 0.5)) / beds,
                e = 0.45,
                t = Math.PI / 2;
              k === 0
                ? seat('bed', q.x0 + u, q.z0 + e, t, 0.13)
                : k === 1
                  ? seat('bed', q.x1 - u, q.z1 - e, t, 0.13)
                  : k === 2
                    ? seat('bed', q.x0 + e, q.z1 - u, 0, 0.13)
                    : seat('bed', q.x1 - e, q.z0 + u, 0, 0.13);
            }
            const n = Math.max(1, Math.min(3, Math.floor((b - a) / 0.95)));
            for (let i = 0; i < n; i++) {
              const u = a + ((b - a) * (i + 0.5)) / n,
                e = 0.44;
              k === 0
                ? seat(q.t, q.x0 + u, q.z0 + e, 0, 0.13)
                : k === 1
                  ? seat(q.t, q.x1 - u, q.z1 - e, Math.PI, 0.13)
                  : k === 2
                    ? seat(q.t, q.x0 + e, q.z1 - u, Math.PI / 2, 0.13)
                    : seat(q.t, q.x1 - e, q.z0 + u, -Math.PI / 2, 0.13);
            }
          }
        }
    }
  }
}
