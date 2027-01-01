/** Houses, courtyard walls and gates at three levels of detail. */
import { boards } from './street/upstairs';
import { L, TILE, clip, hex, mound, noise3, pick, rng, signBoard, type MB, type RGB, type Rnd } from './mb';
import { BURNT, CEMENT, EARTH, FRAMES, HILL, METALS, PAINT } from './yards/palette';
export { EARTH, FRAMES, METALS, PAINT } from './yards/palette';
import { CURTAIN, DOORC, gallery, isMud, look, parts, settle, towers, trim } from './yards/shape';
import { under, type Under } from './yards/slope';
import { domes, outline, rooms } from './yards/dome';
import { dress, flight, floorsOf, isTall, sparse, tone, tread } from './yards/hotel';
import { inside, interior, openDoor, openWindow } from './yards/rooms';
import { here } from '../../city';
import { gateSize, inPoly, type Gate, type House, type Town, type Wall } from './layout';
import { lean, painted } from './yards/lean';
import { cover, hipped, paint } from './yards/cover';
import { dressed, facade, lookOf, openings } from './street/facade';
import { block, blockOf, blockWall, footOf, sided, sides, type Bays } from './street/blocks';
export interface Op {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  t: 'w' | 'd' | 'o' | 'g';
  lit: number;
  tall?: boolean;
  /** window layer of its own */ win?: number;
  /** bare air hole with a stick over it */ hole?: boolean;
  /** colour of a steel grille in front */ bars?: RGB;
  /** opening filled by street/facade.ts: lights side by side, or a door to a balcony */ panes?: number;
  door?: boolean;
}
export interface Edge {
  x: number;
  z: number;
  ax: number;
  az: number;
  l: number;
  t0: number;
  t1: number;
  ops: Op[];
  g: number;
  /** windows side by side, where the wall has room for all */ bays?: number;
  /** wall whose upper floors street/facade.ts draws */ s?: boolean;
  /** wall of a long public house, drawn by street/blocks.ts */ b?: Bays;
  /** wall of a house on a hillside that looks out over the city: a row of wide windows */ v?: boolean;
}
export interface Plan {
  edges: Edge[];
  top: number;
  wall: number;
  tint: RGB;
  front: number;
  ftint: RGB;
  frame: RGB;
  door: number;
  dtint: RGB;
  mud: boolean;
  win: number;
  fe: number;
  r: Rnd;
  two: boolean;
  /** floors below its own on a hillside */ low?: Under;
}
const turn = (a: Edge, b: Edge) => {
  const c = a.ax * b.az - a.az * b.ax,
    d = a.ax * b.ax + a.az * b.az;
  return Math.tan(Math.max(-1.2, Math.min(1.2, Math.atan2(-c, d) / 2)));
};
/** Paint of doors and windows seen most in Bamyan. */ const BLUES = [0x2456a0, 0x2d63a8, 0x3470a6, 0x106070].map(hex);
/** How high the houses reach that stand before a wall: a tall house of a big city has windows above them, unless it is a short wall right at the neighbour's. */
function roofBeside(H: House, e: Edge, T: Town) {
  if (!H.t || !isTall(H)) return 1e9;
  let y = H.y + 3,
    n = 0;
  for (let u = 0.1; u < 1; u += 0.2)
    for (const d of [0.6, 1.6, 4]) {
      const q = T.houseAt(e.x + e.ax * e.l * u - e.az * d, e.z + e.az * e.l * u + e.ax * d);
      if (q < 0 || T.houses[q] === H) continue;
      y = Math.max(y, T.houses[q].y + T.houses[q].h);
      if (d < 1) n++;
    }
  return n > 2 && e.l < 9 ? 1e9 : y + 0.3;
}
export function plan(H: House, T: Town): Plan {
  const r = rng(H.s * 0.91 + H.id * 1.37e-5),
    n = H.p.length / 2,
    edges: Edge[] = [];
  const top = H.y + H.h;
  const mud = isMud(H),
    plain = trim(H),
    hill = (mud || plain) && H.t === 'T04' && !H.part;
  const two = H.h > 5,
    B = blockOf(H);
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n,
      dx = H.p[k * 2] - H.p[i * 2],
      dz = H.p[k * 2 + 1] - H.p[i * 2 + 1],
      l = Math.hypot(dx, dz) || 1e-3;
    edges.push({ x: H.p[i * 2], z: H.p[i * 2 + 1], ax: dx / l, az: dz / l, l, t0: 0, t1: 0, ops: [], g: 0 });
  }
  for (let i = 0; i < n; i++) {
    const t = turn(edges[i], edges[(i + 1) % n]);
    edges[i].t1 = t;
    edges[(i + 1) % n].t0 = t;
  }
  let wall: number = L.MUD,
    tint: RGB = pick(r, EARTH),
    front = wall,
    ftint = tint,
    win: number = L.WINWOOD;
  const v = r();
  if (mud) {
    if (H.qala) wall = front = L.PAKHSA;
    else if (H.dome) {
      /* sun-dried brick under mud and straw, some of burnt brick */ wall = front = v < 0.52 ? L.MUD : v < 0.76 ? L.BRICKMUD : L.BUFF;
      if (wall === L.BUFF) tint = ftint = pick(r, BURNT);
    } else if (H.k !== 'home' && v < 0.6) {
      wall = v < 0.09 ? L.BRICKMUD : v < 0.36 ? L.DAUB : L.PAKHSA;
      front = !H.part && (H.s * 53.1) % 1 < 0.45 ? L.MUD : wall;
      ftint = pick(r, EARTH);
    } else if (v > (here?.id === 'bamyan' ? 0.82 : 0.94) && H.walk === undefined) {
      front = L.PLASTER;
      const lime = v > 0.88 && v < 0.94 ? [226, 215, 194] : [206, 184, 152];
      ftint = pick(r, PAINT).map((c, i) => c * 0.2 + lime[i] * 0.8) as unknown as RGB;
    }
  } else if (H.k === 'construction') wall = front = L.CONCRETE;
  else {
    win = r() < 0.7 ? L.WINALU : L.WINWOOD;
    if (v < (here?.buff ? 0.5 : here?.id === 'bamyan' ? 0.4 : 0.3)) {
      wall = here?.buff && v > 0.1 ? L.BUFF : L.BRICK;
      tint = wall === L.BUFF ? pick(r, BURNT) : here?.id === 'bamyan' ? [190, 218, 212] : [255, 245, 235];
      front = r() < 0.5 ? L.PLASTER : wall;
      ftint = front === L.PLASTER ? pick(r, PAINT) : tint;
    } else if (v < (here?.id === 'bamyan' ? 0.6 : 0.42)) {
      wall = L.CONCRETE;
      tint = [255, 250, 240];
      front = L.PLASTER;
      ftint = pick(r, PAINT);
    } else {
      wall = L.PLASTER;
      tint = pick(r, PAINT);
      front = wall;
      ftint = tint;
    }
    if (H.k === 'mosque') {
      wall = front = L.PLASTER;
      tint = ftint = [236, 232, 218];
    }
    if (isTall(H) || (H.t && H.shops)) {
      wall = front = here?.buff && H.k === 'shop' && v < 0.6 ? L.BUFF : L.PLASTER;
      tint = ftint = wall === L.BUFF ? pick(r, BURNT) : tone(H);
      win = L.WINALU;
    }
    if (H.t === 'T16') {
      /* burnt brick, bare or under cement, between frames of concrete; some fronts are painted (Azizi 2016) */ const u = (H.s * 443.7) % 1,
        cement = CEMENT[Math.floor(((H.s * 87.3) % 1) * CEMENT.length)];
      const brick = (H.s * 29.7) % 1 < 0.5 ? L.BUFF : L.BRICK;
      wall = u < 0.62 ? brick : L.PLASTER;
      tint = wall === L.BRICK ? [178, 206, 208] : wall === L.BUFF ? [212, 208, 206] : cement;
      front = u < 0.32 ? brick : L.PLASTER;
      ftint = front === brick ? tint : u < 0.84 ? cement : tone(H);
      win = u % 0.1 < 0.07 ? L.WINWOOD : L.WINALU;
    }
    if (plain) {
      /* which mud houses got a front of cement, brick or paint is a guess: 65 of 100 on the hills are mud all round, see tools/geo/city/kinds.py */ const u = (H.s * 617.3) % 1,
        c = (H.s * 87.3) % 1,
        brick = c < 0.5 ? L.BRICK : L.BUFF,
        red: RGB = c < 0.5 ? [190, 212, 212] : [214, 208, 204];
      const all = hill ? (u < 0.2 ? brick : u < 0.35 ? L.PLASTER : c < 0.8 ? L.MUD : L.BRICKMUD) : u < 0.62 ? L.MUD : u < 0.8 ? L.BRICKMUD : L.MUD,
        earth = pick(r, EARTH).map((q, i) => q * [0.99, 0.955, 0.885][i]) as unknown as RGB;
      wall = front = all;
      tint = ftint = all === brick ? red : all === L.PLASTER ? CEMENT[Math.floor(c * CEMENT.length)] : earth;
      if (hill ? u > 0.35 && u < 0.62 : u > 0.45 && u < 0.75) {
        front = L.PLASTER;
        ftint = hill ? HILL[Math.floor(((u - 0.35) / 0.27) ** 1.4 * HILL.length)] : CEMENT[Math.floor(c * CEMENT.length)];
      } else if (!hill && u > 0.88) (front = brick), (ftint = red);
      win = c < 0.55 ? L.WINALU : c < 0.85 ? L.WINCASE : L.WINWOOD;
    }
    if (dressed(H)) {
      const K = lookOf(H);
      front = K.wall;
      ftint = K.tint;
      wall = K.side;
      tint = K.sideTint;
    }
    if (H.k === 'school') {
      wall = front = L.PLASTER;
      tint = ftint = [240, 226, 190];
      win = L.WINALU;
    }
  }
  if (mud) {
    const w = (c: RGB): RGB => [c[0] * 0.99, c[1] * 0.955, c[2] * 0.885];
    tint = w(tint);
    ftint = w(ftint);
    const q = r();
    win = q < 0.55 ? L.WINCASE : q < 0.8 ? L.WINWOOD : L.WINPLAST;
    if (hill) {
      /* a third painted, one in six of brick */ const u = (H.s * 617.3) % 1;
      win = L.WINALU;
      if (u < 0.17) {
        wall = front = L.BRICK;
        tint = ftint = [204, 214, 208];
      } else if (u < 0.52) {
        front = L.PLASTER;
        ftint = HILL[Math.floor(((u - 0.17) / 0.35) ** 1.4 * HILL.length)];
      }
    }
  }
  if (H.pale && H.k !== 'construction' && !dressed(H)) {
    wall = front = L.PLASTER;
    tint = ftint = tone(H);
  }
  if (B) {
    wall = front = B.wall;
    tint = ftint = B.tint;
  }
  const P: Plan = {
    edges,
    top,
    wall,
    tint,
    front,
    ftint,
    frame: pick(r, FRAMES),
    door: isTall(H) ? L.WINALU : r() < (mud ? 0.6 : 0.25) ? L.DOORWOOD : L.DOORMETAL,
    dtint: isTall(H) ? [150, 156, 160] : pick(r, r() < 0.5 ? FRAMES : METALS),
    mud,
    win,
    fe: H.fe,
    r,
    two,
  };
  if (H.k === 'school') {
    P.frame = hex(0x3a6ea8);
    P.dtint = hex(0x3a6ea8);
    P.door = L.DOORMETAL;
  }
  if (H.k === 'home') {
    P.frame = hex(0x3f7fae);
    P.dtint = hex(0x3f7fae);
    P.door = L.DOORWOOD;
    P.tint = P.ftint = EARTH[3];
    P.win = L.WINCASE;
  } else if (hill) P.frame = (H.s * 71.9) % 1 < 0.75 ? [240, 240, 234] : [122, 92, 66];
  else if (mud) {
    const q = r();
    if (q < 0.42) {
      P.door = L.DOORPLANK;
      P.dtint = pick(r, DOORC);
    } else if (q < 0.52) {
      P.door = L.CLOTH;
      P.dtint = pick(r, CURTAIN);
    }
    if (r() < 0.45) P.frame = pick(r, DOORC);
    if (here?.id === 'bamyan') {
      const b = (H.s * 317.9) % 1;
      if (b < 0.3) {
        P.door = b < 0.2 ? L.DOORWOOD : L.DOORMETAL;
        P.dtint = BLUES[(b * 40) & 3];
      }
      if (b < 0.2 || b > 0.9) P.frame = BLUES[(b * 60) & 3];
    }
  }
  if (B) {
    P.door = B.sort === 'hall' ? L.DOORMETAL : L.WINALU;
    P.dtint = B.sort === 'hall' ? pick(r, METALS) : B.frame;
  }
  const nf = isTall(H) ? floorsOf(H) : 0,
    fl = nf ? Array.from({ length: nf }, (_, q) => H.y + (H.h / nf) * q) : two ? [H.y, H.y + H.h / 2 + 0.05] : [H.y];
  const bay = mud ? 2.5 + r() * 0.7 : 2.9 + r() * 0.8;
  const wide = sided(H) ? 0.25 : 0,
    ww = mud ? 0.95 + r() * 0.35 : 1.4 + r() * 0.5 + wide,
    wh = mud ? 1.05 + r() * 0.3 : 1.45 + wide * 0.6;
  const fx = H.fx,
    fz = H.fz;
  edges.forEach((e, i) => {
    const out: [number, number] = [-e.az, e.ax];
    let g = -1e9;
    for (const t of [0.15, 0.5, 0.85]) g = Math.max(g, T.height(e.x + e.ax * e.l * t + out[0] * 0.3, e.z + e.az * e.l * t + out[1] * 0.3));
    e.g = g;
    if (hill && e.l > 3) e.v = H.y - T.height(e.x + (e.ax * e.l) / 2 + out[0] * 5, e.z + (e.az * e.l) / 2 + out[1] * 5) > 0.9;
    const over = i < 30 && H.blind & (1 << i) ? roofBeside(H, e, T) : -1e9;
    if (e.l < 2.4 || over > top - 3) return;
    if (H.part && H.h < 1.6) return;
    const row = H.shops?.find((q) => q.e === i),
      f = i === H.fe,
      same = out[0] * fx + out[1] * fz > 0.8 && e.l > 3;
    const dens = f || same || e.v || H.sign || (!mud && H.h > 5.8) ? 1 : mud ? 0.28 : 0.7;
    const cnt = Math.max(1, Math.floor((e.l - 0.9) / (e.v ? 2.3 : bay))),
      st = e.l / cnt;
    e.bays = cnt;
    const di = f ? (cnt > 2 ? 1 + ((r() * (cnt - 2)) | 0) : cnt > 1 ? 1 : 0) : -1;
    const shop = H.k === 'shop' && f;
    if (B) e.ops.push(...blockWall(H, T, B, edges, i, over, !!row));
    else if (dressed(H) && (row || f || same || H.glass || (H.t === 'T06' && e.l > 12))) {
      e.s = true;
      e.ops.push(...openings(H, e, i));
    }
    if (row) {
      for (const u of row.bays) {
        const a = (u.x - e.x) * e.ax + (u.z - e.z) * e.az;
        e.ops.push({ x0: a + 0.2, x1: a + u.w - 0.2, y0: u.fy, y1: u.fy + Math.min(2.55, u.h1 - 0.7), t: 'o', lit: 0 });
      }
      if (row.door >= 0) {
        const y = Math.max(H.y, g + 0.05);
        e.ops.push({ x0: row.door - 0.65, x1: row.door + 0.65, y0: y, y1: y + 2.2, t: 'd', lit: 0 });
      }
    }
    if (!B) fl.forEach((y, s) => {
      if (row ? s === 0 || e.s : e.s && s > 0) return;
      for (let k = 0; k < cnt; k++) {
        const c = st * (k + 0.5) + (mud ? (r() - 0.5) * 0.3 : 0);
        const q = r(),
          lit = r() < 0.45 ? 110 + r() * 145 : 0;
        if (s === 0 && k === di && !shop) {
          const w = mud ? 1.05 : 1.25,
            dy = Math.max(y, g + 0.05);
          if (c - w / 2 > 0.4 && c + w / 2 < e.l - 0.4)
            e.ops.push({ x0: c - w / 2, x1: c + w / 2, y0: dy, y1: dy + (mud ? Math.min(1.95, top - dy - 0.32) : 2.2), t: 'd', lit: 0 });
          if (e.l / cnt > 2.9 && !mud) void 0;
          continue;
        }
        if (shop && s === 0) {
          const w = Math.min(st - 0.4, 2.9);
          e.ops.push({ x0: c - w / 2, x1: c + w / 2, y0: Math.max(y, g + 0.05), y1: Math.max(y, g) + 2.45, t: 'g', lit: 0 });
          continue;
        }
        if (H.qala && s === 0) continue;
        if (q > dens) {
          if (mud && q < dens + 0.34 && top - y > 2.3 && y + 1.85 > g + 0.6) {
            const u = 0.24 + r() * 0.16;
            e.ops.push({ x0: c - u / 2, x1: c + u / 2, y0: y + 1.72 + r() * 0.2, y1: y + 1.72 + u * 1.15 + 0.1, t: 'w', lit: 0, hole: true });
          }
          continue;
        }
        const small = mud && !f && !same && !e.v;
        const w = small ? 0.6 : H.k === 'mosque' ? 1.1 : e.v ? 1.55 : ww,
          hh = small ? 0.55 : H.k === 'mosque' ? 2.4 : e.v ? 1.35 : wh;
        const y0 = y + (small ? 1.5 : H.k === 'mosque' ? 1.2 : mud ? 0.85 : 0.95);
        if (y0 < g + 0.45 || y0 + hh > top - 0.35 || c - w / 2 < 0.45 || c + w / 2 > e.l - 0.45) continue;
        e.ops.push({ x0: c - w / 2, x1: c + w / 2, y0, y1: y0 + hh, t: 'w', lit, win: mud && r() < 0.16 && !hill ? L.WINPLAST : undefined });
      }
    });
    if (over > H.y) e.ops = e.ops.filter((o) => o.y0 > over && o.t !== 'd');
  });
  if (H.walk === undefined && !B && !H.part && !isTall(H) && !H.qala && H.k !== 'mosque' && H.k !== 'school' && H.k !== 'home') {
    // no two windows alike, long walls mostly blank, and a door where a long wall meets a lane
    const v = rng((H.s * 7.13 + 0.271) % 1);
    edges.forEach((e, i) => {
      if (e.v) return;
      const w = e.ops.filter((o) => o.t === 'w' && !o.hole),
        n = w.length;
      w.forEach((o, k) => {
        const q = v(),
          a = v(),
          b = v(),
          c = v();
        if (n > 2 && q < (mud ? 0.36 : 0.3) && !(k === 0 && !w.some((p, j) => j && e.ops.includes(p)))) {
          e.ops.splice(e.ops.indexOf(o), 1);
          return;
        }
        const kw = (o.x1 - o.x0) * (a < 0.3 ? 0.62 : 0.8 + a * 0.32),
          kh = (o.y1 - o.y0) * (a < 0.3 ? 0.6 : 0.82 + b * 0.24),
          m0 = (o.x0 + o.x1) / 2 + (c - 0.5) * 0.4,
          up = (b - 0.5) * 0.36 + (a < 0.3 ? 0.35 : 0);
        if (m0 - kw / 2 < 0.45 || m0 + kw / 2 > e.l - 0.45) return;
        if (o.y0 < H.y + 1.7 && c < (mud ? 0.24 : 0.55)) o.bars = BARS[(b * BARS.length) | 0];
        o.x0 = m0 - kw / 2;
        o.x1 = m0 + kw / 2;
        o.y0 = Math.max(o.y0 - 0.25, o.y0 + up);
        o.y1 = Math.min(o.y0 + kh, top - 0.35);
      });
      if (i !== H.fe && e.l > 8 && i < 30 && !shopsOf(H, i) && !(H.blind & (1 << i)) && !e.ops.some((o) => o.t === 'd') && v() < 0.75) {
        const wd = mud ? 1.05 : 1.15 + v() * 0.5,
          c = 1.2 + wd / 2 + v() * (e.l - 2.4 - wd),
          X = e.x + e.ax * c,
          Z = e.z + e.az * c,
          y0 = Math.max(H.y, T.height(X - e.az * 0.3, Z + e.ax * 0.3) + 0.05),
          y1 = y0 + (mud ? 1.95 : 2.15);
        if (
          y1 > top - 0.35 ||
          y0 - T.height(X - e.az, Z + e.ax) > 0.9 ||
          T.edge(X - e.az * 3.2, Z + e.ax * 3.2).d > 3.5 ||
          T.houseAt(X - e.az * 1.2, Z + e.ax * 1.2) >= 0
        )
          return;
        e.ops = e.ops.filter((o) => o.x1 < c - wd / 2 - 0.25 || o.x0 > c + wd / 2 + 0.25);
        e.ops.push({ x0: c - wd / 2, x1: c + wd / 2, y0, y1, t: 'd', lit: 0 });
      }
    });
  }
  P.low = B ? undefined : under(H, T, edges);
  if (H.walk !== undefined) {
    const I = inside(H);
    for (const e of edges) e.ops = [];
    edges[H.fe].ops = I.front;
    if (I.wing.length) edges[(H.fe + n - 2) % n].ops = I.wing;
    if (P.door === L.CLOTH || P.door === L.DOORMETAL) P.door = L.DOORPLANK;
  }
  for (const { e, x0, x1 } of H.sarai?.holes ?? []) {
    const { y } = H.sarai!,
      w = edges[e];
    w.ops = w.ops.filter((o) => o.x1 < x0 - 0.05 || o.x0 > x1 + 0.05 || o.y0 > y + 2.7);
    w.ops.push({ x0, x1, y0: y, y1: y + 2.6, t: 'o', lit: 0 });
  }
  if (H.nodoor && H.walk === undefined) edges[H.fe].ops = edges[H.fe].ops.filter((o) => o.t !== 'd');
  return P;
}
/** Wall with holes. off(x,y) is the outward displacement; ends follow the mitre t0, t1. */
export function wallGrid(
  m: MB,
  l: number,
  y0: number,
  y1: number,
  ops: Op[],
  sx: number,
  sy: number,
  off: (x: number, y: number) => number,
  t0 = 0,
  t1 = 0,
  i0 = 0,
  i1 = 0,
  batter = 0,
  ink?: { x: number[]; y: number[]; f: (x: number, y: number) => number },
): number {
  const uniq = (a: number[]) => a.sort((p, q) => p - q).filter((v, i, s) => !i || v - s[i - 1] > 0.02);
  const sub = (a: number[], st: number) => {
    const o: number[] = [a[0]];
    for (let i = 1; i < a.length; i++) {
      const n = Math.max(1, Math.round((a[i] - a[i - 1]) / st));
      for (let k = 1; k <= n; k++) o.push(a[i - 1] + ((a[i] - a[i - 1]) * k) / n);
    }
    return o;
  };
  const X = sub(uniq([i0, l - i1, ...ops.flatMap((o) => [o.x0, o.x1]), ...(ink ? ink.x.filter((v) => v > i0 && v < l - i1) : [])]), sx),
    Y = sub(uniq([y0, y1, ...ops.flatMap((o) => [o.y0, o.y1]), ...(ink?.y ?? [])].filter((v) => v >= y0 && v <= y1)), sy);
  const k = 1 / (TILE[m.layer] ?? 1),
    nx = X.length,
    base = m.vn;
  const nl = 1 / Math.hypot(1, batter);
  const ou = (Math.abs(m.f[0]) * 0.37 + Math.abs(m.f[2]) * 0.61) % 5;
  const c0 = [m.r, m.g, m.b];
  for (const y of Y)
    for (let i = 0; i < nx; i++) {
      const x = X[i],
        o = off(x, y);
      if (ink) {
        const q = ink.f(x, y);
        m.r = c0[0] * q;
        m.g = c0[1] * q;
        m.b = c0[2] * q;
      }
      m.v(x + (i === 0 ? -o * t0 : 0) + (i === nx - 1 ? o * t1 : 0), y, o, 0, batter * nl, nl, (x + ou) * k, y * k);
    }
  m.r = c0[0];
  m.g = c0[1];
  m.b = c0[2];
  for (let j = 0; j < Y.length - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const cx = (X[i] + X[i + 1]) / 2,
        cy = (Y[j] + Y[j + 1]) / 2;
      if (ops.some((o) => cx > o.x0 && cx < o.x1 && cy > o.y0 && cy < o.y1)) continue;
      const a = base + j * nx + i,
        b = a + 1,
        c = a + nx;
      m.t(a, b, c + 1);
      m.t(a, c + 1, c);
    }
  return nx;
}
/** Flat wall with holes whose top edge has corners only at its ends, so that it sags together with the roof. */
function cutWall(m: MB, l: number, lo: number, top: number, ops: Op[]) {
  const up = Math.max(...ops.map((o) => o.y1));
  if (up > top - 0.05) {
    wallGrid(m, l, lo, top, ops, 1e3, 1e3, () => 0);
    return;
  }
  const n = wallGrid(m, l, lo, up, ops, 1e3, 1e3, () => 0),
    b = m.vn - n,
    k = 1 / (TILE[m.layer] ?? 1),
    u = m.uvs[b * 2],
    a = m.v(0, top, 0, 0, 0, 1, u, top * k),
    c = m.v(l, top, 0, 0, 0, 1, u + l * k, top * k);
  for (let i = 0; i < n - 1; i++) m.t(a, b + i, b + i + 1);
  m.t(a, b + n - 1, c);
}
interface Col {
  x: number;
  z: number;
  ox: number;
  oz: number;
  nx: number;
  nz: number;
  u: number;
  brk: boolean;
}
/** Outline columns around a footprint, rounded at convex corners. */
function ring(P: Plan, rad: number, step: number) {
  const o: Col[] = [];
  let u = 0;
  const E = P.edges,
    n = E.length;
  for (let i = 0; i < n; i++) {
    const e = E[i],
      nx = -e.az,
      nz = e.ax;
    const r0 = e.t0 > 0.2 && rad ? rad * e.t0 : 0,
      r1 = e.t1 > 0.2 && rad ? rad * e.t1 : 0;
    const a = r0,
      b = e.l - r1,
      c = Math.max(1, Math.round((b - a) / step));
    for (let k = 0; k <= c; k++) {
      const x = a + ((b - a) * k) / c,
        sh = k === 0 ? -e.t0 : k === c ? e.t1 : 0;
      o.push({ x: e.x + e.ax * x, z: e.z + e.az * x, ox: nx + e.ax * sh, oz: nz + e.az * sh, nx, nz, u: u + x, brk: k === 0 && !r0 });
    }
    u += e.l;
    if (r1) {
      const f = E[(i + 1) % n],
        mx = -f.az,
        mz = f.ax,
        cx = e.x + e.ax * b - nx * rad,
        cz = e.z + e.az * b - nz * rad;
      for (const t of [0.33, 0.67]) {
        let dx = nx * (1 - t) + mx * t,
          dz = nz * (1 - t) + mz * t;
        const q = Math.hypot(dx, dz) || 1;
        dx /= q;
        dz /= q;
        o.push({ x: cx + dx * rad, z: cz + dz * rad, ox: nx + e.ax * e.t1, oz: nz + e.az * e.t1, nx: dx, nz: dz, u: u + (t - 0.5) * rad, brk: false });
      }
    }
  }
  return o;
}
/** Sweeps a profile (offset, height pairs, bottom outside first) around the outline. */
function sweep(m: MB, C: Col[], pr: number[], jit = 0) {
  m.world();
  const k = 1 / (TILE[m.layer] ?? 1),
    n = pr.length / 2,
    base = m.vn;
  const v: number[] = [0];
  for (let i = 1; i < n; i++) v.push(v[i - 1] + Math.hypot(pr[i * 2] - pr[i * 2 - 2], pr[i * 2 + 1] - pr[i * 2 - 1]) * k);
  const all = [...C, C[0]];
  const len = C[C.length - 1].u + 1;
  all.forEach((c, ci) => {
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1),
        b = Math.min(n - 1, i + 1);
      let dr = pr[b * 2] - pr[a * 2],
        dh = pr[b * 2 + 1] - pr[a * 2 + 1];
      const q = Math.hypot(dr, dh) || 1;
      dr /= q;
      dh /= q;
      const j = jit ? (noise3(c.x * 0.9, i * 0.7, c.z * 0.9) - 0.5) * jit : 0;
      m.v(
        c.x + c.ox * (pr[i * 2] + j * 0.5),
        pr[i * 2 + 1] + j,
        c.z + c.oz * (pr[i * 2] + j * 0.5),
        c.nx * dh,
        -dr,
        c.nz * dh,
        (ci === C.length ? len : c.u) * k,
        v[i],
      );
    }
  });
  for (let c = 0; c < C.length; c++) {
    if (all[c + 1].brk && Math.hypot(all[c + 1].x - all[c].x, all[c + 1].z - all[c].z) < 0.01) continue;
    for (let i = 0; i < n - 1; i++) {
      const a = base + c * n + i,
        b = a + n;
      m.t(a, b, b + 1);
      m.t(a, b + 1, a + 1);
    }
  }
}
function roof(m: MB, P: Plan, y: number, inset: number) {
  m.world();
  const k = 1 / (TILE[m.layer] ?? 1),
    pts: number[] = [];
  for (const e of P.edges) {
    const nx = -e.az,
      nz = e.ax;
    pts.push(e.x - (nx - e.ax * e.t0) * inset, e.z - (nz - e.az * e.t0) * inset);
  }
  const o = m.vn;
  for (let i = 0; i < pts.length; i += 2) m.v(pts[i], y, pts[i + 1], 0, 1, 0, pts[i] * k, pts[i + 1] * k);
  const t = clip(pts);
  for (let i = 0; i < t.length; i += 3) m.t(o + t[i], o + t[i + 1], o + t[i + 2]);
}
/** Thick, tapered, uneven earth wall in the current frame, following the ground. top(u) is its height above the ground. */
export function thick(
  m: MB,
  T: Town,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  top: (u: number) => number,
  t0: number,
  t1: number,
  lod: number,
  layer: number = L.MUD,
  tint: RGB = [250, 240, 225],
  /** metres between two cuts close by */ step = 0.8,
) {
  const f = [...m.f] as MB['f'],
    gnd = (_f: MB['f'], t: Town, x: number, z: number) => t.height(f[0] + f[3] * x + f[9] * z, f[2] + f[5] * x + f[11] * z) - f[1],
    l = Math.hypot(x1 - x0, z1 - z0),
    ax = (x1 - x0) / l,
    az = (z1 - z0) / l,
    n = Math.max(1, Math.round(l / (lod > 1 ? 7 : lod ? 3 : step)));
  const lv = lod > 1 ? [0, 1] : lod ? [0, 0.6, 1] : [0, 0.12, 0.3, 0.5, 0.7, 0.88, 1];
  m.mat(layer, tint);
  const base = m.vn,
    k = 1 / 2.4,
    row = lv.length * 2,
    ends: number[][] = [[], []];
  let mean = 0;
  for (let i = 0; i <= n; i++) mean += gnd(f, T, x0 + (ax * (l * i)) / n, z0 + (az * (l * i)) / n) / (n + 1);
  m.weather(f[1] + mean, f[1] + mean + top(0.5));
  for (let i = 0; i <= n; i++) {
    const u = i / n,
      x = x0 + ax * l * u,
      z = z0 + az * l * u,
      g = gnd(f, T, x, z),
      H = Math.max(0.15, top(u));
    for (let c = 0; c < row; c++) {
      const s = c < lv.length ? 1 : -1,
        q = lv[s > 0 ? c : row - 1 - c],
        y = q === 0 ? g - 0.9 : g + H * q;
      let t = t0 + (t1 - t0) * q;
      if (q === 1) t *= 0.45;
      else if (q > 0.8) t *= 0.92;
      if (!lod) {
        t += (noise3((f[0] + x) * 0.7, y * 0.8, (f[2] + z) * 0.7 + s * 3) - 0.5) * 0.24;
        if (q === 0) t += 0.3 + noise3((f[0] + x) * 0.9, 7, (f[2] + z) * 0.9 + s) * 0.35;
        else if (q < 0.2) t += 0.03;
      }
      const ny = q === 1 ? 0.75 : q > 0.8 ? 0.3 : 0.05,
        nh = Math.sqrt(1 - ny * ny);
      if (i === 0 || i === n) ends[i ? 1 : 0].push(x - az * t * s, y, z + ax * t * s, t * s);
      m.v(x - az * t * s, y, z + ax * t * s, -az * s * nh, ny, ax * s * nh, l * u * k, y * k);
    }
  }
  for (let i = 0; i < n; i++)
    for (let c = 0; c < row - 1; c++) {
      const a = base + i * row + c,
        b = a + row;
      m.t(a, b, b + 1);
      m.t(a, b + 1, a + 1);
    }
  // broken ends have a face of their own
  for (const e of [0, 1]) {
    const o = m.vn,
      q = ends[e],
      d = e ? 1 : -1;
    for (let c = 0; c < row; c++) m.v(q[c * 4], q[c * 4 + 1], q[c * 4 + 2], ax * d, 0.05, az * d, q[c * 4 + 3] * k, q[c * 4 + 1] * k);
    for (let c = 0; c < lv.length - 1; c++) {
      const g = o + c,
        h = o + row - 1 - c;
      if (e) {
        m.t(g, h, h - 1);
        m.t(g, h - 1, g + 1);
      } else {
        m.t(h, g, g + 1);
        m.t(h, g + 1, h - 1);
      }
    }
  }
  m.weather();
}
/** Roofless house with broken walls. The corners stand longest, between them the crest has sagged, and one wall in four is almost gone. Earth from the walls lies at their feet. */
function fallen(m: MB, H: House, T: Town, lod: number) {
  const E = plan(H, T).edges,
    n = E.length,
    r = rng(H.s * 0.83 + 0.07),
    C = E.map(() => 1.2 + r() * 1.5);
  E.forEach((e, i) => {
    const q = r() * 9,
      sag = r() < 0.27 ? 0.78 : 0.15 + r() * 0.35,
      at = 0.3 + r() * 0.4;
    if (e.l < 0.8) return;
    m.frame(e.x, 0, e.z, e.ax, e.az);
    const raw = (u: number) =>
      0.55 * Math.max(1, Math.round(1.3 + ((H.s * 90) % 1) * 2 + (noise3(u * e.l * 0.16 + q, i, 2) - 0.5) * 4)) +
      (noise3(u * e.l * 1.1 + q, i, 5) - 0.5) * 0.12;
    const old = (u: number) => {
      const k = u < at ? u / at : (1 - u) / (1 - at),
        w = k * k * (3 - 2 * k),
        h = (C[i] + (C[(i + 1) % n] - C[i]) * u) * (1 - sag * w);
      return Math.max(0.3, h + ((noise3(u * e.l * 0.9 + q, i, 2) - 0.5) * 0.7 + (noise3(u * e.l * 2.7 + q, i, 5) - 0.5) * 0.3) * Math.min(1, k * 3));
    };
    thick(
      m,
      T,
      0,
      -0.3,
      e.l,
      -0.3,
      H.raw ? raw : old,
      0.42,
      H.raw ? 0.36 : 0.2,
      lod,
      H.raw ? L.PAKHSA : i % 3 === 1 ? L.BRICKMUD : i % 3 ? L.DAUB : L.PAKHSA,
      [246, 234, 216],
      0.4,
    );
  });
  if (lod) return;
  m.world();
  m.cast = 0;
  for (let i = 0; i < 7; i++) {
    const e = E[(r() * n) | 0],
      t = e.l * r(),
      o = r() < 0.5 ? -0.9 - r() * 0.5 : 0.35,
      x = e.x + e.ax * t - e.az * o,
      z = e.z + e.az * t + e.ax * o;
    m.mat(L.MUD, [244, 226, 200]);
    mound(m, x, T.height(x, z) - 0.14, z, 0.9 + r() * 0.9, 0.8 + r() * 0.6, 0.3 + r() * 0.35, 1.3, 1, r() * 90, 16, 5);
  }
  m.cast = 2;
}
/** Which bars of a row stay longest when it is far away. */ const rankOf = (i: number, n: number) =>
  i % 8 === 0 || i === n ? 3 : i % 4 === 0 ? 2 : i % 2 === 0 ? 1 : 0;
/** Welded bars, here and there with a bow or a diamond in the middle. */
export function grille(m: MB, x0: number, y0: number, x1: number, y1: number, z: number, c: RGB) {
  const n = Math.max(3, Math.round((x1 - x0) / 0.12)),
    w = x1 - x0,
    h = y1 - y0,
    was = m.cast,
    b = (a: number, q: number, d: number, e: number, f: number) => m.box(a, q, z - 0.007, d, e, z + 0.007, f);
  m.cast = 0;
  /* as thin as a finger: three sides are enough, and no shadow */ m.mat(L.PLAIN, c, 0.92);
  for (let i = 0; i <= n; i++) m.bar(x0 + 0.01 + ((w - 0.02) * i) / n, y0, y1, z + 0.007, 0.014, rankOf(i, n));
  for (const t of h > 1.3 ? [0.03, 0.34, 0.66, 0.97] : [0.04, 0.5, 0.96]) b(x0, y0 + h * t - 0.01, x1, y0 + h * t + 0.01, 8 | 16);
  m.cast = was;
}
/** White most of all, then green and blue, some rusty. */
export const BARS: RGB[] = [
  [222, 218, 206],
  [222, 218, 206],
  [214, 212, 204],
  [70, 124, 92],
  [74, 110, 148],
  [132, 92, 68],
];
/** Window or door unit set back in an opening of the current wall frame. */
export function fill(m: MB, o: Op, P: { frame: RGB; win: number; door: number; dtint: RGB; mud: boolean }, dp: number, lod: number, z = 0, pane = m.cast) {
  const { x0, x1, y0, y1 } = o;
  if (o.t === 'o') return;
  const g = m.glow,
    was = m.cast;
  m.cast = pane; // the pane always casts, or sun would shine through the house
  if (o.hole) {
    m.mat(L.PLAIN, [26, 21, 17]).face(x0, y0, x1, y1, z - dp);
    m.cast = was;
    if (!lod) m.mat(L.WOOD, [205, 190, 170]).rod(x0 - 0.12, y1 + 0.03, z + 0.03, x1 + 0.14, y1 + 0.02, z + 0.03, 0.035, 5, 0.03, true);
    return;
  }
  if (o.t === 'w') {
    m.mat(o.win ?? P.win, P.frame).glow = o.lit;
    m.face(x0, y0, x1, y1, z - dp);
    m.glow = g;
    m.cast = was;
    if (lod) return;
    const f = 0.055,
      a = z - dp,
      b = z - dp + 0.05;
    if (o.bars) grille(m, x0, y0, x1, y1, z + 0.015, o.bars);
    m.mat(L.PLAIN, P.frame, 0.95);
    m.box(x0, y0, a, x0 + f, y1, b, 1 | 16);
    m.box(x1 - f, y0, a, x1, y1, b, 2 | 16);
    m.box(x0 + f, y1 - f, a, x1 - f, y1, b, 8 | 16);
    m.box(x0 + f, y0, a, x1 - f, y0 + f, b, 4 | 16);
    const c = (x0 + x1) / 2;
    m.box(c - 0.03, y0 + f, a, c + 0.03, y1 - f, b - 0.015, 1 | 2 | 16);
    if (P.mud) m.box(x0 + f, y1 - (y1 - y0) * 0.33, a, x1 - f, y1 - (y1 - y0) * 0.33 + 0.045, b - 0.015, 4 | 8 | 16);
    if (P.mud) m.mat(L.PLANKS, [200, 180, 150]).box(x0 - 0.16, y1, z - 0.06, x1 + 0.16, y1 + 0.13, z + 0.035);
    m.mat(P.mud ? L.MUD : L.CONCRETE).box(x0 - 0.06, y0 - 0.07, z - dp, x1 + 0.06, y0, z + 0.07, 1 | 2 | 4 | 16 | 8);
  } else if (o.t === 'g') {
    m.mat(L.SHUTTER, P.dtint);
    m.tq(x0, y0, z - dp, x1, y0, z - dp, x1, y1, z - dp, x0, y1, z - dp);
    m.cast = was;
  } else {
    m.mat(P.door, P.dtint).face(x0, y0, x1, y1, z - dp);
    m.cast = was;
    if (lod) return;
    m.mat(L.PLANKS, [190, 170, 140]);
    m.box(x0 - 0.02, y0, z - dp, x0 + 0.07, y1, z - dp + 0.08, 1 | 16);
    m.box(x1 - 0.07, y0, z - dp, x1 + 0.02, y1, z - dp + 0.08, 2 | 16);
    m.box(x0 - (P.mud ? 0.15 : 0), y1 - 0.02, z - dp, x1 + (P.mud ? 0.15 : 0), y1 + 0.12, z + 0.03, 8 | 16 | 4);
    m.mat(L.STONE).box(x0 - 0.15, y0 - 0.5, z - dp, x1 + 0.15, y0 + 0.01, z + 0.3);
  }
}
export function reveal(m: MB, o: Op, dp: number, z: (x: number, y: number) => number) {
  const { x0, x1, y0, y1 } = o,
    q = z(x0, y0),
    w = z(x1, y0),
    e = z(x0, y1),
    r = z(x1, y1);
  m.tq(x0, y0, q, x0, y0, -dp, x0, y1, -dp, x0, y1, e);
  m.tq(x1, y0, -dp, x1, y0, w, x1, y1, r, x1, y1, -dp);
  m.tq(x0, y1, -dp, x1, y1, -dp, x1, y1, r, x0, y1, e);
  m.tq(x0, y0, q, x1, y0, w, x1, y0, -dp, x0, y0, -dp);
}
/** Plain name board over the front of a named building. */
function nameBoard(m: MB, H: House, P: Plan) {
  const e = P.edges[P.fe],
    w = Math.min(4.4, e.l - 0.4),
    c = e.l / 2,
    roof = P.mud || H.high,
    y = roof ? P.top + (P.mud ? 0.2 : 0.55) : P.two ? H.y + H.h / 2 - 0.1 : P.top - 0.25,
    z = P.mud ? 0.3 : H.high ? 0.18 : 0.16,
    h = w * 0.25;
  m.frame(e.x, 0, e.z, e.ax, e.az);
  m.weather();
  signBoard(m, H.sign!, c - w / 2, y, c + w / 2, y + h, z, [150, 148, 142], 40);
  if (roof) for (const x of [c - w / 2 + 0.3, c + w / 2 - 0.3]) m.mat(L.METAL, [120, 118, 112]).rod(x, y - 0.65, z - 0.05, x, y + h, z - 0.05, 0.025, 4);
}
/** The stone base from afar: flat pieces between the openings. */
function stoneBand(m: MB, e: Edge, lo: number, up: number) {
  m.mat(L.STONE).weather(e.g, 1e9);
  const cut = e.ops.filter((o) => o.y0 < up - 0.02).sort((a, b) => a.x0 - b.x0);
  let x = -0.05;
  const put = (a: number, b: number, y: number) => {
    if (b - a > 0.05 && y > lo) m.tq(a, lo, 0.05, b, lo, 0.05, b, y, 0.05, a, y, 0.05);
  };
  for (const o of cut) {
    put(x, o.x0, up);
    put(o.x0, o.x1, o.y0);
    x = o.x1;
  }
  put(x, e.l + 0.05, up);
}
export function house(m: MB, H: House, T: Town, lod: number) {
  const v0 = m.vn;
  shell(m, H, T, lod);
  if (!isMud(H)) return;
  for (const q of parts(H))
    if (lod < 2 || q.h > 2.1) {
      m.world();
      m.weather();
      m.cast = 2;
      shell(m, q, T, lod);
    }
  if (lod < 2) {
    const K = look(H);
    settle(m, v0, H, H.walk === undefined ? K.sag : 0, K.base === null ? null : Math.min(H.y + H.h - 1.2, H.y + K.base));
  }
  if (H.walk !== undefined && !lod) {
    m.world();
    m.weather();
    interior(m, H, T);
  }
}
function shell(m: MB, H: House, T: Town, lod: number) {
  if (H.boards) boards(m, H, plan(H, T).edges, lod);
  if (H.sign && !H.gate && lod < 2 && H.k !== 'construction') {
    nameBoard(m, H, plan(H, T));
    m.world();
  }
  if (H.k === 'ruined') return fallen(m, H, T, lod);
  const P = plan(H, T);
  const B = blockOf(H),
    front = !!B || dressed(H);
  if (isTall(H) && H.k !== 'construction') dress(m, H, P, T, lod, front);
  if (B) block(m, H, P, B, lod);
  else if (front) facade(m, H, P, lod);
  if (!B && sided(H)) sides(m, H, P, lod);
  if (H.k === 'construction') return frameBuilding(m, H, P, lod);
  const { edges: E, top } = P;
  m.seed = (H.s * 255) | 1;
  const K = look(H),
    C_ = cover(H),
    foot = !P.mud || K.base === null ? H.lo : Math.max(H.lo, Math.min(top - 1.2, H.y + K.base)),
    corners = cornersOf(H, T, E);
  const flat = sparse() && !P.mud,
    n = isTall(H) ? floorsOf(H) : 0;
  if (lod === 2) {
    m.world();
    for (const e of E) {
      if (e.l < 0.8) continue;
      const f = e === E[P.fe] || e.s || e.v;
      m.mat(f ? P.front : P.wall, f ? P.ftint : P.tint).weather(e.g, B ? 1e9 : top);
      m.frame(e.x, 0, e.z, e.ax, e.az);
      if (e.v && e.ops.length > 1) {
        /* its rows of windows as a picture */ const k = 1 / TILE[m.layer],
          under = P.low?.n && e.g < H.y - 2 ? P.low.n : 0,
          q = (H.h > 5 ? Math.round(H.h / (trim(H) ? 3.2 : 2.8)) : 1) + under,
          y = H.y - (under ? under * P.low!.h : 0),
          c = P.ftint;
        m.quad(0, H.lo, 0, e.l, H.lo, 0, e.l, y, 0, 0, y, 0, 0, H.lo * k, e.l * k, y * k);
        m.mat(L.FACADE, P.front === L.PLASTER ? c : P.front === L.BRICK ? [172, 136, 110] : [c[0] * 0.8, c[1] * 0.7, c[2] * 0.57]);
        m.quad(0, y, 0, e.l, y, 0, e.l, top, 0, 0, top, 0, 0, 0, e.bays!, q);
        continue;
      }
      if (B && e.b) {
        const k = 1 / TILE[m.layer],
          y = footOf(H, B, e);
        if (y > H.lo) m.weather(e.g).quad(0, H.lo, 0, e.l, H.lo, 0, e.l, y, 0, 0, y, 0, 0, H.lo * k, e.l * k, y * k);
        if (e.b.f0) continue;
        m.cast = 0;
        for (const o of e.ops) if (o.t === 'd') fill(m, o, P, -0.06, 1);
        m.cast = 2;
        continue;
      }
      const k = 1 / TILE[m.layer],
        fh = H.h / n,
        /* rows of windows as a picture on the wall */ first = (o: Op) => o.y0 < H.y + fh,
        W = flat && n ? e.ops.filter((o) => o.t === 'w' && !o.hole) : [],
        f0 = W.filter(first).length * 2 > e.bays! ? 0 : 1,
        rows = W.length > 3 && W.length * 2 > e.bays! * (n - f0) && (front || P.wall === L.PLASTER),
        y0 = e.s ? (H.h > 5 ? H.y + H.h / (n || 2) : top) : rows ? H.y + fh * f0 : top;
      if (y0 > H.lo) m.quad(0, H.lo, 0, e.l, H.lo, 0, e.l, y0, 0, 0, y0, 0, 0, H.lo * k, e.l * k, y0 * k);
      if (rows) {
        /* seen from there brick is a colour */ const c: RGB = f ? P.ftint : P.tint;
        m.mat(L.FACADE, front && P.wall === L.BRICK ? [172, 136, 110] : front && P.wall === L.CONCRETE ? [196, 190, 180] : c).quad(0, y0, 0, e.l, y0, 0, e.l, top, 0, 0, top, 0, 0, 0, e.bays!, n - f0);
        m.cast = 0;
        for (const o of e.ops) if (o.t !== 'w' || (f0 && first(o))) fill(m, o, P, -0.06, 1);
        m.cast = 2;
      } else if (!P.mud && H.h > 5.8) {
        m.cast = 0;
        for (const o of e.ops) fill(m, o, P, -0.06, 1);
        m.cast = 2;
      } else if (e.ops.length) {
        /* from far a window is a dark spot and a door a coloured one */ m.cast = 0;
        for (const o of e.ops)
          if (!o.hole && (o.lit > 180 || (o.x1 - o.x0) * (o.y1 - o.y0) > 1.5)) {
            /* the smaller ones are less than a point, and the lights of the villages have points of their own */ if (o.t === 'd') m.mat(L.PLAIN, P.dtint, 0.6);
            else if (o.lit) {
              m.mat(o.win ?? P.win, P.frame).glow = o.lit;
              m.face(o.x0, o.y0, o.x1, o.y1, 0.06);
              m.glow = 0;
              continue;
            } else m.mat(L.PLAIN, [52, 48, 44]);
            m.quad(o.x0, o.y0, 0.06, o.x1, o.y0, 0.06, o.x1, o.y1, 0.06, o.x0, o.y1, 0.06);
          }
        m.cast = 2;
      }
    }
    m.weather();
    paint(m, C_, P.tint);
    roof(m, P, top, 0);
    if (H.k === 'mosque') mosque(m, H, 2);
    else if (hipped(H)) hip(m, H, P, 2);
    else if (H.dome) domes(m, H, top, P.tint, 2);
    if (corners.length) towers(m, H, P.tint, 2, corners);
    return;
  }
  if (lod === 1) {
    for (const e of E) {
      const f = e === E[P.fe] || e.s || e.v;
      m.mat(f ? P.front : P.wall, f ? P.ftint : P.tint).weather(e.g, B ? 1e9 : top);
      m.frame(e.x, 0, e.z, e.ax, e.az);
      const k = 1 / TILE[m.layer],
        ops = e.ops.filter((o) => o.t !== 'o');
      if (P.mud && ops.length) cutWall(m, e.l, H.lo, top, ops);
      else if (P.mud) m.quad(0, H.lo, 0, e.l, H.lo, 0, e.l, top, 0, 0, top, 0, 0, H.lo * k, e.l * k, top * k);
      else if (!flat) wallGrid(m, e.l, H.lo, top, e.ops, 1e3, 1e3, () => 0);
      else if (e.ops.some((o) => o.t === 'o' && !o.panes)) wallGrid(m, e.l, H.lo, top, e.ops.filter((o) => o.t === 'o' && !o.panes), 1e3, 1e3, () => 0);
      else m.quad(0, H.lo, 0, e.l, H.lo, 0, e.l, top, 0, 0, top, 0, 0, H.lo * k, e.l * k, top * k);
      m.cast = 0;
      for (const o of e.ops) fill(m, o, P, P.mud ? 0 : flat ? -0.04 : 0.02, 1, 0, P.mud ? 2 : 0);
      /* mud: flush in its hole, a gap would let light through */ if (P.mud && foot > H.lo + 0.4 && foot > e.g) stoneBand(m, e, H.lo, foot);
      if (P.low) stoneBand(m, e, H.lo, P.low.foot);
      else if (!P.mud && H.y - H.lo > 2.6) {
        m.mat(L.STONE).tq(-0.2, H.lo, 0.45, e.l + 0.2, H.lo, 0.45, e.l + 0.2, H.y - 0.05, 0.3, -0.2, H.y - 0.05, 0.3);
      }
      m.cast = 2;
    }
    m.weather();
    if (!P.mud || K.eave !== 1) {
      m.cast = 0;
      paint(m, C_, P.tint, K.eave === 3 ? 1 : 0.62);
      roof(m, P, top - 0.02, 0);
    }
    m.cast = 2;
    paint(m, C_, P.tint, K.eave === 3 && !C_ ? 0.8 : 1);
    roof(m, P, top + (sparse() ? 0.12 : 0.01) /* seen from a mountain two roofs 3 cm apart break into stripes */, K.eave === 1 && P.mud ? 0 : 0.35);
    if (H.k === 'mosque') mosque(m, H, 1);
    else if (hipped(H)) hip(m, H, P, 1);
    else {
      m.cast = 0;
      if (!H.part) roofStuff(m, H, P, 1);
      m.cast = 2;
      if (H.dome) domes(m, H, top, P.tint, 1);
    }
    if (corners.length) towers(m, H, P.tint, 1, corners);
    if (wooden(H, P)) verandah(m, H, P, T, 1);
    if (!H.part && !B && !P.mud && P.two && !H.sign && !isTall(H) && !shopsOf(H, P.fe)) balcony(m, H, P, 1);
    return;
  }
  const base = foot,
    thickB = (y: number) => Math.min(1, Math.max(0, (base - y) / 0.35)) * 0.07;
  const offAt = (x: number, y: number, z: number) =>
    0.042 * Math.min(top - y, 4.6) +
    (noise3(x * 0.55, y * 0.6, z * 0.55) - 0.5) * 0.17 -
    Math.max(0, noise3(x * 1.9, y * 0.25, z * 1.9) - 0.6) * 0.16 +
    Math.min(0.75, Math.max(0, T.height(x, z) + 0.45 - y)) * (0.02 + noise3(x * 0.8, 4, z * 0.8) * 0.16); /* earth heaped at the foot */
  const rowsOf = (A: number, B: number, stone: boolean) => Math.max(1, Math.round((B - A) / (stone ? 0.6 : 1.1)));
  const mud = P.mud,
    rad = mud ? 0.15 : 0,
    bat = mud ? 0.042 : 0,
    dp = mud ? 0.24 : 0.14;
  const C = ring(P, rad, mud ? 1 : 6);
  for (const e of E) {
    const f = e === E[P.fe] || e.s || e.v;
    m.mat(f ? P.front : P.wall, f ? P.ftint : P.tint).weather(e.g, B ? 1e9 : top);
    m.frame(e.x, 0, e.z, e.ax, e.az);
    const off = (x: number, y: number) => (mud ? offAt(e.x + e.ax * x, y, e.z + e.az * x) : 0);
    const r0 = e.t0 > 0.2 ? rad * e.t0 : 0,
      r1 = e.t1 > 0.2 ? rad * e.t1 : 0;
    // at the ends the wall follows the same few heights as the corner strip, so no gap opens between them
    const edge = (stone: boolean) => {
      const A = stone ? H.lo : base,
        B = stone ? base : top,
        n = rowsOf(A, B, stone),
        full = (x: number, y: number) => off(x, y) + (stone ? thickB(y) : 0);
      return (x: number, y: number) => {
        if (!mud || (x > r0 + 1e-5 && x < e.l - r1 - 1e-5)) return full(x, y);
        const q = Math.min(n - 1e-6, Math.max(0, ((y - A) / (B - A)) * n)),
          j = q | 0,
          h = (B - A) / n;
        return full(x, A + j * h) * (1 - q + j) + full(x, A + (j + 1) * h) * (q - j);
      };
    };
    // soot over the door
    const dr = mud && K.soot && f ? e.ops.find((o) => o.t === 'd') : undefined,
      ink = dr && {
        x: [-0.75, -0.4, 0, 0.4, 0.75].map((q) => (dr.x0 + dr.x1) / 2 + q),
        y: [dr.y1 + 0.25, dr.y1 + 0.6, dr.y1 + 0.95].filter((y) => y < top - 0.1),
        f: (x: number, y: number) => {
          const a = Math.abs(x - (dr.x0 + dr.x1) / 2),
            b = y - dr.y1;
          return b < -0.3 ? 1 : 1 - 0.62 * Math.max(0, 1 - a / 0.75) * Math.max(0, 1 - Math.max(0, b) / 1.3) * (b < 0 ? 0.6 : 1);
        },
      };
    wallGrid(m, e.l, base, top, e.ops, mud ? 1.3 : 6, mud ? 1.05 : 6, edge(false), e.t0, e.t1, r0, r1, bat, ink);
    if (mud) {
      if (base > H.lo + 0.05) {
        m.mat(L.STONE).weather(e.g, 1e9);
        wallGrid(m, e.l, H.lo, base, e.ops, 1.3, 0.6, edge(true), e.t0, e.t1, r0, r1, bat);
      }
      m.cast = 0;
      if (H.walk === undefined)
        m.mat(L.ROOF, [92, 74, 58])
          .weather()
          .tq(0.3, H.lo, -0.32, e.l - 0.3, H.lo, -0.32, e.l - 0.3, top, -0.32, 0.3, top, -0.32);
      m.cast = 2;
    }
    for (const o of e.ops) {
      if (o.panes || (o.t === 'o' && H.shops)) continue;
      m.mat(f ? P.front : P.wall, f ? P.ftint : P.tint, 0.93).weather(e.g, top);
      m.cast = 0;
      reveal(m, o, dp, off);
      m.weather();
      if (H.walk === undefined) fill(m, o, P, dp, 0, 0.02, 2);
      else {
        m.cast = 2;
        if (o.t === 'd') openDoor(m, o, -dp);
        else openWindow(m, o, P.frame, -dp);
      }
      m.cast = 2;
      // stone steps where the door stands above the ground
      if (o.t === 'd' && !(isTall(H) && flight(H, P, T))) {
        const c = (o.x0 + o.x1) / 2,
          g = T.height(e.x + e.ax * c - e.az * 1.1, e.z + e.az * c + e.ax * 1.1),
          n = Math.min(9, Math.round((o.y0 - g) / 0.2)),
          t = tread(H, e, c, n, T);
        m.cast = 1;
        m.mat(L.STONE, [255, 248, 236]);
        for (let i = 0; i < n; i++) {
          const y = o.y0 - 0.03 - i * 0.2;
          m.box(o.x0 - 0.2, H.lo, i ? 0.3 + i * t : 0, o.x1 + 0.2, y, 0.62 + i * t, 1 | 2 | 4 | 16);
        }
        m.cast = 2;
      }
    }
    if (r1) {
      const g = E[(E.indexOf(e) + 1) % E.length],
        nx = -e.az,
        nz = e.ax,
        mx = -g.az,
        mz = g.ax,
        cx = e.x + e.ax * (e.l - r1) - nx * rad,
        cz = e.z + e.az * (e.l - r1) - nz * rad;
      for (const [A, B, stone] of [
        [base, top, 0],
        [H.lo, base, 1],
      ]) {
        if (B - A < 0.05) continue;
        m.mat(stone ? L.STONE : P.wall, stone ? undefined : P.tint)
          .weather(e.g, stone ? 1e9 : top)
          .world();
        const k = 1 / TILE[m.layer],
          b = m.vn,
          ys = rowsOf(A, B, !!stone),
          u0 = e.l - r1 + ((Math.abs(e.x) * 0.37 + Math.abs(e.z) * 0.61) % 5);
        for (let j = 0; j <= ys; j++)
          for (let s = 0; s <= 3; s++) {
            const y = A + ((B - A) * j) / ys,
              t = s / 3;
            let dx = nx * (1 - t) + mx * t,
              dz = nz * (1 - t) + mz * t;
            const q = Math.hypot(dx, dz) || 1;
            dx /= q;
            dz /= q;
            const ax = s === 0 ? e.x + e.ax * (e.l - r1) : s === 3 ? g.x + g.ax * r1 : cx + dx * rad,
              az = s === 0 ? e.z + e.az * (e.l - r1) : s === 3 ? g.z + g.az * r1 : cz + dz * rad;
            const o = offAt(ax, y, az) + (stone ? thickB(y) : 0);
            m.v(ax + (nx + e.ax * e.t1) * o, y, az + (nz + e.az * e.t1) * o, dx, bat, dz, (u0 + s * rad * 0.52) * k, y * k);
          }
        for (let j = 0; j < ys; j++)
          for (let s = 0; s < 3; s++) {
            const a = b + j * 4 + s;
            m.t(a, a + 1, a + 5);
            m.t(a, a + 5, a + 4);
          }
      }
    }
  }
  m.weather();
  const pl = H.y - 0.02,
    gmin = H.lo;
  if (mud) void 0;
  else if (P.low)
    for (const e of E) {
      m.frame(e.x, 0, e.z, e.ax, e.az);
      stoneBand(m, e, H.lo, P.low.foot);
    }
  else if (pl - gmin > 2.6) {
    m.mat(L.STONE).weather(H.lo + 0.4, 1e9);
    sweep(m, C, [0.3 + Math.min(0.4, 0.06 * (pl - gmin)), gmin, 0.3, pl - 0.25, 0.3, pl - 0.05, 0, pl]);
  } else {
    m.mat(L.CONCRETE, [220, 215, 205]).weather(H.lo + 0.4, 1e9);
    sweep(m, C, [0.07, gmin, 0.07, pl + 0.35, -0.02, pl + 0.37]);
  }
  m.weather();
  if (mud) {
    const cap = (pr: number[], j: number) => {
      paint(m, C_?.sheet ? null : C_, P.tint);
      sweep(m, C, pr, j);
    };
    if (K.eave === 0) {
      m.mat(L.BRUSH, [196, 176, 150]);
      sweep(m, C, [-0.02, top - 0.17, 0.2, top - 0.13, 0.22, top - 0.06], 0.12);
      cap([0.12, top - 0.2, 0.24, top + 0.0, 0.12, top + 0.13, -0.18, top + 0.14, -0.36, top + 0.04, -0.4, top - 0.06], 0.2);
    } else if (K.eave === 1) cap([-0.03, top - 0.16, 0.05, top - 0.08, 0.05, top + 0.01, -0.06, top + 0.07, -0.24, top + 0.06, -0.38, top - 0.05], 0.15);
    else if (K.eave === 2) {
      m.mat(L.BRUSH, [214, 196, 168]);
      sweep(m, C, [-0.03, top - 0.1, 0.27, top - 0.09, 0.3, top + 0.01], 0.09);
      cap([0.14, top - 0.14, 0.2, top + 0.02, 0.1, top + 0.09, -0.2, top + 0.1, -0.4, top - 0.06], 0.16);
      if (!H.part) {
        m.cast = 0;
        const rr = rng(H.s * 0.21 + 0.4);
        for (const e of E) {
          m.frame(e.x, 0, e.z, e.ax, e.az);
          for (let x = 0.2; x < e.l; x += 0.13 + rr() * 0.3) {
            const o = 0.36 + rr() * 0.3;
            m.mat(L.WOOD, [196, 180, 156], 0.6 + rr() * 0.4).rod(
              x,
              top - 0.05,
              0.1,
              x + (rr() - 0.5) * 0.3,
              top - 0.09 + (rr() - 0.4) * 0.12,
              o,
              0.012,
              3,
              0.004,
            );
          }
        }
        m.cast = 2;
        m.world();
      }
    } else {
      const h = rim(H)[0];
      m.mat(P.wall, P.tint);
      sweep(m, C, [-0.02, top - 0.05, 0.01, top + h - 0.08, -0.05, top + h, -0.2, top + h, -0.28, top + h - 0.07, -0.34, top - 0.05], 0.13);
    }
    if (H.dome || C_) paint(m, C_, P.tint);
    roof(m, P, top - 0.03, 0.36);
  } else {
    const pa = hipped(H) ? 0.02 : rim(H)[0] - 0.07;
    m.mat(front ? P.front : P.wall, front ? P.ftint : P.tint).weather(H.y, B ? 1e9 : top + pa);
    sweep(m, C, [0, top - 0.02, 0, top + pa]);
    m.weather();
    /* mud brick under a lip of cement or of its own mud */ if (trim(H) && H.s < 0.6) m.mat(P.wall, P.tint, 0.9);
    else m.mat(L.CONCRETE);
    sweep(m, C, [0, top + pa - 0.02, 0.05, top + pa, 0.05, top + pa + 0.07, -0.22, top + pa + 0.07, -0.18, top + pa, -0.18, top]);
    sweep(m, C, [0, top - 0.22, 0.09, top - 0.2, 0.09, top - 0.04, 0, top - 0.02]);
    if (C_) paint(m, C_, P.tint);
    else m.mat(L.CONCRETE, [225, 215, 200]);
    roof(m, P, top + 0.02, 0.1);
  }
  // roof poles showing under the eave, front and back
  if (mud && (K.eave === 0 || K.eave === 1))
    E.forEach((e, i) => {
      const d = Math.abs(-e.az * H.fx + e.ax * H.fz);
      if (d < 0.8 || e.l < 2.5) return;
      m.frame(e.x, 0, e.z, e.ax, e.az);
      m.mat(L.WOOD);
      m.cast = 0;
      const rr = rng(H.s * 0.3 + i * 0.07 + 0.01);
      if (K.eave === 0)
        for (let x = 0.4; x < e.l - 0.3; x += 0.52 + rr() * 0.16) {
          const y = top - 0.25 + (rr() - 0.5) * 0.04,
            R = 0.05 + rr() * 0.025;
          m.rod(x, y, -0.05, x + (rr() - 0.5) * 0.06, y - 0.01, 0.24 + rr() * 0.16, R, 6, R * 0.95, true);
        }
      for (let x = 1.4 + rr() * 2; x < e.l - 1; x += 4.5 + rr() * 2) {
        if (H.s < 0.7) {
          m.mat(L.WOOD, [214, 192, 162]);
          const o = 0.42 + rr() * 0.22;
          m.box(x - 0.06, top - 0.15, -0.1, x + 0.06, top - 0.115, o, 63);
          for (const q of [-1, 1]) m.box(x + q * 0.05 - 0.014, top - 0.115, -0.1, x + q * 0.05 + 0.014, top - 0.06, o - rr() * 0.05, 63);
          continue;
        }
        m.mat(L.METAL, [170, 165, 155]);
        m.quad(x - 0.06, top - 0.02, 0.1, x + 0.06, top - 0.02, 0.1, x + 0.06, top - 0.1, 0.72, x - 0.06, top - 0.1, 0.72);
        m.quad(x - 0.06, top - 0.12, 0.72, x + 0.06, top - 0.12, 0.72, x + 0.06, top - 0.04, 0.1, x - 0.06, top - 0.04, 0.1);
        m.mat(L.WOOD);
      }
      m.cast = 2;
    });
  {
    // a bulb over the door of one house in three
    const e = E[P.fe],
      o = e.ops.find((q) => q.t === 'd');
    if (o && yardLamp(H)) {
      const x = (o.x0 + o.x1) / 2,
        y = Math.min(top - 0.25, o.y1 + 0.32),
        z = mud ? offAt(e.x + e.ax * x, y, e.z + e.az * x) : 0;
      m.frame(e.x, 0, e.z, e.ax, e.az);
      m.cast = 0;
      m.mat(L.PLAIN, [46, 44, 42]).rod(x, y + 0.05, z - 0.02, x, y + 0.06, z + 0.16, 0.012, 4);
      const g = m.glow;
      const sd = m.seed;
      m.seed = (150 + H.s * 104) | 1;
      /* out between half past eight and eleven */ m.mat(L.EMIT, [255, 206, 142]).glow = 235;
      m.lathe(x, y - 0.07, z + 0.16, [0, 0, 0.034, 0.03, 0.03, 0.07, 0.012, 0.11], 7);
      m.glow = g;
      m.seed = sd;
      m.cast = 2;
      m.world();
    }
  }
  if (mud) extras(m, H, P, K, T, offAt);
  if (corners.length) towers(m, H, P.tint, 0, corners);
  if (wooden(H, P)) verandah(m, H, P, T, 0);
  if (H.part) return;
  if (!mud && !B && P.two && !H.sign && !isTall(H) && !shopsOf(H, P.fe)) balcony(m, H, P, 0);
  if (H.k === 'mosque') mosque(m, H, 0);
  else if (hipped(H)) hip(m, H, P, 0);
  else roofStuff(m, H, P, 0);
  if (H.dome) domes(m, H, top, P.tint, 0);
}
/** The village grid reaches these houses: a lamp burns outside in the evening. */
export const yardLamp = (H: House) => H.walk === undefined && !H.shed && !H.part && H.k !== 'ruined' && H.k !== 'construction' && (H.s * 13.9) % 1 < 0.34;
/** Corners of a tower house that carry a tower. */
export const cornersOf = (H: House, T: Town, E: Edge[]) =>
  H.qala
    ? E.map((e, i) => ({ x: e.x + e.az * 0.35 + e.ax * 0.35, z: e.z - e.ax * 0.35 + e.az * 0.35, g: e.g, i, t: E[(i + E.length - 1) % E.length].t1 })).filter(
        (c, i) => c.t > 0.5 && T.edge(c.x, c.z).d > 2.6 && (H.s * 77 + i * 0.37) % 1 < 0.8,
      )
    : [];
/** Two-storey mud houses with a timber gallery in front. */
export const wooden = (H: House, P: { two: boolean; mud: boolean }) =>
  P.mud && !H.dome && P.two && !H.qala && !H.part && H.k !== 'home' && (H.s * 41.7) % 1 < 0.3;
export const roomFor = (e: Edge, T: Town, H: House) => {
  if (e.l < 4) return false;
  for (const t of [0.05, 0.5, 0.95]) {
    /* on a slope the gallery needs head room above the ground */ if (
      T.height(e.x + e.ax * e.l * t - e.az * 1.4, e.z + e.az * e.l * t + e.ax * 1.4) >
      H.y + H.h / 2 - 2.05
    )
      return false;
    const x = e.x + e.ax * e.l * t - e.az * 2.6,
      z = e.z + e.az * e.l * t + e.ax * 2.6;
    if (T.edge(x, z).d < 0.8 || T.houseAt(x, z) >= 0) return false;
  }
  return true;
};
function verandah(m: MB, H: House, P: Plan, T: Town, lod: number) {
  const e = P.edges[P.fe];
  if (!roomFor(e, T, H)) return;
  m.frame(e.x, 0, e.z, e.ax, e.az);
  m.weather();
  gallery(m, e.l, H.y + H.h / 2, P.top, (x) => T.height(e.x + e.ax * x - e.az * 1.4, e.z + e.az * x + e.ax * 1.4), lod, DOORC[(H.s * 6) | 0], H.s);
  m.world();
}
/** A ladder, dung cakes drying on the sunny wall, a peg with a bundle. Close by only. */
function extras(m: MB, H: House, P: Plan, K: ReturnType<typeof look>, T: Town, off: (x: number, y: number, z: number) => number) {
  if (H.part || H.qala) return;
  const e = P.edges[P.fe],
    r = rng(H.s * 0.77 + 0.31),
    free = (a: number, b: number) => a > 0.3 && b < e.l - 0.3 && !e.ops.some((o) => o.x1 > a - 0.1 && o.x0 < b + 0.1),
    z = (x: number, y: number) => off(e.x + e.ax * x, y, e.z + e.az * x);
  m.frame(e.x, 0, e.z, e.ax, e.az);
  m.cast = 1;
  /* at home the ladder stays out of the first view, which looks over the hero's shoulder from the wall */ const me =
      H.k === 'home' ? T.out.anchors.find((a) => a[0] === 'home') : undefined,
    mc = me ? (me[1] - e.x) * e.ax + (me[2] - e.z) * e.az : -99;
  if (K.ladder && !P.two)
    for (let t = 0; t < 8; t++) {
      const c = 0.6 + r() * (e.l - 1.2);
      if (!free(c - 0.3, c + 0.3) || Math.abs(c - mc) < 2.6) continue;
      const g = T.height(e.x + e.ax * c - e.az * 1, e.z + e.az * c + e.ax * 1),
        y1 = P.top + 0.55,
        z0 = 0.95;
      if (y1 - g > 5) break;
      const from = m.vn;
      m.mat(L.WOOD, [230, 215, 190]);
      for (const s of [-0.2, 0.2]) m.rod(c + s * 1.15, g - 0.1, z0 + 0.1, c + s, y1, 0.3, 0.035, 6, 0.028, true);
      const n = Math.round((y1 - g) / 0.33);
      for (let i = 1; i < n; i++) {
        const q = i / n;
        m.rod(c - 0.25, g + (y1 - g) * q, z0 + (0.3 - z0) * q, c + 0.25, g + (y1 - g) * q + 0.02, z0 + (0.3 - z0) * q, 0.02, 5);
      }
      /* it leans into narrow lanes */ m.slim.push(from, m.vn);
      break;
    }
  // dung cakes: pressed on in close rows as high as an arm reaches, with gaps where some were taken for the fire
  if (K.cakes) {
    const w = Math.min(e.l - 1, 2.2 + r() * 3.4),
      x0 = 0.5 + r() * Math.max(0, e.l - 1 - w),
      n = 2 + ((r() * 4) | 0);
    for (let j = 0; j < n; j++)
      for (let x = x0 + (j % 2) * 0.13; x < x0 + w; x += 0.27) {
        const X = x + (r() - 0.5) * 0.07,
          y = e.g + 0.62 + j * 0.27 + (r() - 0.5) * 0.06,
          k = 0.72 + r() * 0.36,
          q = 0.105 + r() * 0.035;
        if (r() < 0.16 + j * 0.06 || y > P.top - 0.4 || !free(X - 0.12, X + 0.12)) continue;
        m.push()
          .move(X, y, z(X, y) + 0.012)
          .rx(Math.PI / 2 - 0.04)
          .ry(r() * 6);
        m.mat(L.ROOF, [150, 124, 92], k).lathe(0, 0, 0, [q + 0.02, -0.03, q + 0.01, 0.022, q * 0.4, 0.034, 0, 0.03], 7);
        m.pop();
      }
  }
  // what gathers at the foot of a wall: washed-down mud, straw, stones
  const rf = rng(H.s * 0.43 + 0.17);
  if (H.k !== 'home')
    P.edges.forEach((q, i) => {
      if (q.l < 3) return;
      m.frame(q.x, 0, q.z, q.ax, q.az);
      m.cast = 0;
      for (let x = 0.5 + rf() * 2.5; x < q.l - 0.5; x += 1.1 + rf() * rf() * 6) {
        const w = 0.35 + rf() * 0.75,
          d = 0.2 + rf() * 0.26,
          h = 0.1 + rf() * 0.24,
          t = rf(),
          u = rf(),
          clear = !q.ops.some((o) => o.t !== 'w' && o.x1 > x - w - 0.5 && o.x0 < x + w + 0.5),
          X = q.x + q.ax * x - q.az * 0.3,
          Z = q.z + q.az * x + q.ax * 0.3,
          g = T.height(X, Z),
          o = off(X, g + 0.2, Z) + 0.05;
        if (!clear || g > P.top - 1.5 || T.edge(X - q.az * 0.4, Z + q.ax * 0.4).d < 0.3) continue;
        if (t < 0.62) {
          m.mat(t < 0.46 ? L.ROOF : L.STRAW, t < 0.46 ? P.tint : [214, 200, 156], t < 0.46 ? 1.02 : 0.95);
          mound(m, x, g - 0.07, o + 0.05, w, d, h, 1.6, 0.6, H.s * 90 + i * 7 + x, 9, 3);
        } else
          for (let k = 0, c = 2 + u * 5; k < c; k++) {
            const sx = x + (rf() - 0.5) * w * 2,
              sz = o + rf() * 0.4,
              a = 0.04 + rf() * rf() * 0.13;
            m.mat(L.STONE, rf() < 0.5 ? [205, 190, 168] : [176, 162, 144]).heap(
              sx,
              T.height(q.x + q.ax * sx - q.az * sz, q.z + q.az * sx + q.ax * sz) - a * 0.35,
              sz,
              a * (0.9 + rf() * 0.9),
              a * (0.7 + rf() * 0.5),
              a * (0.8 + rf() * 0.5),
              5,
            );
          }
      }
    });
  {
    /* number of the land survey beside the door, on one house in seven */ const v = rng((H.s * 9.17 + 0.37) % 1),
      x = 0.7 + v() * Math.max(0, e.l - 2),
      y = H.y + 1.35 + v() * 0.5;
    m.frame(e.x, 0, e.z, e.ax, e.az);
    if (v() < 0.15 && free(x - 0.1, x + 0.9)) painted(m, v, x, y, z);
  }
  // things leaning on the walls beside a lane
  if (H.k !== 'home' && H.walk === undefined)
    P.edges.forEach((q, i) => {
      if (q.l < 3.5) return;
      const v = rng((H.s * 5.31 + i * 0.173 + 0.09) % 1),
        at = (x: number, z: number): [number, number] => [q.x + q.ax * x - q.az * z, q.z + q.az * x + q.ax * z],
        gnd = (x: number, z: number) => T.height(...at(x, z)),
        face = (x: number, y: number) => off(q.x + q.ax * x, y, q.z + q.az * x);
      m.frame(q.x, 0, q.z, q.ax, q.az);
      for (let x = 1.2 + v() * 5; x < q.l - 1.6; x += 5 + v() * 7) {
        const d = T.edge(...at(x, 0.8)).d;
        if (
          d > 7 ||
          d < 0.35 ||
          Math.abs(gnd(x, 0.4) - gnd(x + 0.8, 0.4)) > 0.35 ||
          T.houseAt(...at(x, 0.9)) >= 0 ||
          q.ops.some((o) => o.x1 > x - 0.95 - (o.t === 'w' ? 0 : 0.5) && o.x0 < x + 1.4 + (o.t === 'w' ? 0 : 0.5))
        )
          continue;
        lean(m, v, x, face, gnd, P.top - 0.15);
        m.cast = 0;
      }
    });
  m.cast = 2;
  m.world();
  m.mat(L.MUD);
}
/** Shops of today on this wall: no balcony before their boards, no second door between them. */
const shopsOf = (H: House, e: number) => H.shops?.find((q) => q.e === e && q.bays[0].biz);
function balcony(m: MB, H: House, P: Plan, lod: number) {
  const e = P.edges[P.fe],
    y = H.y + H.h / 2 - 0.12,
    r = rng(H.s + 0.3);
  if (e.l < 6 || r() < 0.35) return;
  const a = 0.5,
    b = r() < 0.5 ? e.l - 0.5 : e.l * 0.55;
  m.frame(e.x, 0, e.z, e.ax, e.az);
  m.mat(L.CONCRETE).box(a, y, 0, b, y + 0.14, 1.15);
  m.mat(L.METAL, P.dtint);
  const n = Math.round((b - a) / 0.16);
  if (lod) m.cast = 0;
  m.box(a, y + 1, 1.05, b, y + 1.05, 1.1);
  m.box(a, y + 0.24, 1.06, b, y + 0.27, 1.09);
  for (const x of [a, b]) m.box(x - 0.02, y + 1, 0, x + 0.02, y + 1.05, 1.1);
  m.cast = lod ? 0 : 1;
  for (let i = 0; i <= n; i++) {
    const q = rankOf(i, n);
    if (q || !lod) m.bar(a + ((b - a) * i) / n, y + 0.14, y + 1, 1.075, q > 2 ? 0.03 : 0.016, q);
  }
  m.cast = 2;
}
/** Foot of the stovepipe on a flat roof, or null. The same at every distance, since the smoke starts here too. */
export function flue(H: { cx: number; cz: number; p: number[]; s: number }, P: { top: number; mud: boolean }): [number, number, number] | null {
  const r = rng(H.s * 0.71 + 0.13);
  if (r() > (P.mud ? 0.75 : 0.6)) return null;
  const n = H.p.length / 2;
  for (let t = 0; t < 9; t++) {
    const i = (r() * n) | 0,
      q = 0.35 + r() * 0.35,
      x = H.cx + (H.p[i * 2] - H.cx) * q,
      z = H.cz + (H.p[i * 2 + 1] - H.cz) * q;
    if ('id' in H && (parts(H as House).some((c) => inPoly(x, z, c.p)) || rooms(H as House).some((q) => inPoly(x, z, outline(q))))) continue;
    if (
      [
        [0.5, 0],
        [-0.5, 0],
        [0, 0.5],
        [0, -0.5],
      ].every(([a, b]) => inPoly(x + a, z + b, H.p))
    )
      return [x, P.top + (P.mud ? -0.02 : 0.02), z];
  }
  return null;
}
export const PIPE = 1.18;
/** Pipe tops of all flat-roofed houses, x,y,z triples. */
export function houseFlues(L: House[], out: number[]) {
  for (const H of L) {
    if (H.k === 'ruined' || H.k === 'construction' || H.k === 'mosque' || hipped(H)) continue;
    const f = flue(H, { top: H.y + H.h, mud: H.k === 'mud' || H.k === 'home' });
    if (f) out.push(f[0], f[1] + PIPE, f[2]);
  }
}
/** Things people keep on flat roofs. */
export function roofStuff(
  m: MB,
  H: { cx: number; cz: number; p: number[]; s: number; y: number; h: number; k: string; cut?: number[][] },
  P: { top: number; mud: boolean },
  lod: number,
) {
  const under = 'id' in H && !!(H as House).dome,
    cut =
      'id' in H
        ? [
            ...parts(H as House).map((q) => q.p),
            ...rooms(H as House)
              .filter((q) => q.rise)
              .map(outline),
          ]
        : [],
    was = m.cast;
  m.cast = Math.min(was, 1);
  const r = rng(H.s * 0.53 + 0.02),
    y = P.top + (P.mud ? -0.02 : 0.02);
  const spot = (): [number, number] | null => {
    for (let t = 0; t < 9; t++) {
      const i = ((r() * H.p.length) / 2) | 0,
        q = t < 5 ? 0.62 + r() * 0.3 : 0.25 + r() * 0.5,
        /* mostly near the edge, where the street sees it */ x = H.cx + (H.p[i * 2] - H.cx) * q,
        z = H.cz + (H.p[i * 2 + 1] - H.cz) * q;
      if (
        cut.some(
          (c) =>
            inPoly(x, z, c) ||
            [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ].some(([a, b]) => inPoly(x + a, z + b, c)),
        )
      )
        continue;
      if (
        [
          [0.9, 0],
          [-0.9, 0],
          [0, 0.9],
          [0, -0.9],
        ].every(([a, b]) => inPoly(x + a, z + b, H.p))
      )
        return [x, z];
    }
    return null;
  };
  const yaw = r() * 6.28;
  const kit: string[] = [];
  const p = (c: number, k: string) => {
    if (r() < c) kit.push(k);
  };
  if (under) {
    p(0.4, 'dish');
    p(0.4, 'solar');
    p(0.2, 'tank');
  } else if (P.mud) {
    p(0.34, 'dish');
    p(0.5, 'solar');
    p(0.15, 'apricot');
    p(0.3, 'fodder');
    p(0.08, 'tank');
    p(0.12, 'sacks');
    p(0.18, 'boards');
    p(0.2, 'dome');
    p(0.14, 'roller');
  } else {
    p(0.5, 'dish');
    p(0.45, 'solar');
    p(0.7, 'tank');
    p(0.4, 'rebar');
    p(0.12, 'apricot');
  }
  // brushwood and fodder for the winter, piled along the edge of the roof
  if (P.mud && !under) {
    const n = H.p.length / 2,
      q = r(),
      k = q < 0.42 ? 1 : q < 0.56 ? 2 : 0;
    for (let a = 0; a < k; a++) {
      const i = (r() * n) | 0,
        j = (i + 1) % n,
        dx = H.p[j * 2] - H.p[i * 2],
        dz = H.p[j * 2 + 1] - H.p[i * 2 + 1],
        l = Math.hypot(dx, dz),
        t = 0.25 + r() * 0.5,
        L2 = Math.min(l * 0.36, 0.9 + r() * 1.7),
        hy = r() < 0.5 ? 1 : 0,
        sz = r();
      if (l < 3) continue;
      const x = H.p[i * 2] + dx * t + (dz / l) * 0.95,
        z = H.p[i * 2 + 1] + dz * t - (dx / l) * 0.95;
      if (!inPoly(x, z, H.p) || cut.some((c) => inPoly(x + (dz / l) * 0.6, z - (dx / l) * 0.6, c) || inPoly(x, z, c))) continue;
      m.frame(x, y, z, dx / l, dz / l);
      m.mat(hy ? L.STRAW : L.BRUSH, hy ? (sz < 0.5 ? [206, 204, 156] : [236, 224, 188]) : [214, 196, 168]);
      if (lod) m.heap(0, -0.03, 0, L2, 0.62, 0.42 + sz * 0.45, 6);
      else {
        mound(m, 0, -0.05, 0, L2, 0.66, 0.5 + sz * 0.5, 3, 0.45, H.s * 90 + a, 16, 5);
        const rr = rng(H.s * 0.61 + a * 0.2);
        for (let c = 0; c < 26; c++) {
          const u = (rr() - 0.5) * 1.7 * L2,
            v = (rr() - 0.5) * 1,
            hh = (0.38 + sz * 0.4) * (1 - Math.abs(v)) * (1 - (u / L2) ** 2 * 0.6);
          m.mat(hy ? L.STRAW : L.WOOD, hy ? [230, 220, 170] : [170, 150, 124]).rod(
            u,
            hh * 0.7,
            v,
            u + (rr() - 0.5) * 0.9,
            hh + rr() * 0.22,
            v + (rr() - 0.5) * 0.7,
            0.012,
            3,
            0.004,
          );
        }
      }
    }
  }
  const fl = lod ? null : flue(H, P);
  if (fl) item(m, 'pipe', fl[0], fl[1], fl[2], 0, r);
  for (const k of kit) {
    const s = spot();
    if (!s) continue;
    const [x, z] = s;
    if (lod && k !== 'fodder' && k !== 'apricot' && k !== 'tank' && k !== 'solar' && k !== 'dome') continue;
    item(m, k, x, y, z, k === 'dish' ? r() * 0.7 - 0.1 : k === 'solar' ? 3.14 : yaw, r, lod);
  }
  m.cast = was;
}
export function item(m: MB, k: string, x: number, y: number, z: number, yaw: number, r: Rnd, lod = 0) {
  m.yawFrame(x, y, z, k === 'solar' ? 0 : yaw);
  switch (k) {
    case 'dish':
      m.mat(L.METAL, [160, 160, 158]);
      m.rod(0, 0, 0, 0, 0.7, 0, 0.025, 5);
      m.push().move(0, 0.8, 0.05).rx(0.75);
      m.mat(L.METAL, [225, 224, 218]).lathe(0, 0, 0, [0.02, 0, 0.22, 0.03, 0.42, 0.11, 0.55, 0.2], 12);
      m.lathe(0, 0, 0, [0.55, 0.2, 0.42, 0.115, 0.22, 0.035, 0.0, 0.005], 12);
      m.mat(L.METAL, [120, 120, 120]);
      m.rod(0, 0.1, -0.45, 0, 0.62, 0, 0.012, 4);
      m.box(-0.04, 0.58, -0.05, 0.04, 0.68, 0.05);
      m.pop();
      break;
    case 'solar':
      m.mat(L.METAL, [170, 172, 174]);
      for (const q of [-0.45, 0.45]) {
        m.rod(q, 0, -0.3, q, 0.62, -0.3, 0.018, 4);
        m.rod(q, 0, 0.42, q, 0.12, 0.42, 0.018, 4);
      }
      m.push().move(0, 0.38, 0.05).rx(0.6);
      m.mat(L.SOLAR);
      m.quad(-0.62, 0, 0.42, 0.62, 0, 0.42, 0.62, 0, -0.42, -0.62, 0, -0.42);
      m.mat(L.METAL, [185, 187, 190]).box(-0.62, -0.035, -0.42, 0.62, -0.002, 0.42, 63 - 4);
      m.solid([-0.62, 0, 0.42, 0.62, 0, 0.42, 0.62, 0, -0.42, -0.62, 0, -0.42]);
      m.pop();
      m.solid([-0.62, 0, 0.4, 0.62, 0, 0.4, 0.62, 0, -0.3, -0.62, 0, -0.3], true);
      break;
    case 'dome': {
      const R = 0.45 + r() * 0.3;
      m.mat(L.MUD, [246, 236, 220]).lathe(
        0,
        -0.05,
        0,
        lod
          ? [R, 0, R * 0.7, R * 0.6, 0.14, R * 0.95]
          : [R * 1.1, 0, R, R * 0.22, R * 0.82, R * 0.52, R * 0.5, R * 0.82, 0.17, R, 0.12, R * 0.97, 0.12, R * 0.6],
        lod ? 6 : 13,
      );
      if (!lod) m.mat(L.PLAIN, [20, 16, 13]).lathe(0, R * 0.85, 0, [0.13, 0, 0, 0.001], 8);
      break;
    }
    case 'roller':
      m.mat(L.CONCRETE, [232, 224, 210]).rod(-0.42, 0.14, 0, 0.42, 0.14, 0, 0.14, 12, 0.14, true);
      m.mat(L.WOOD).rod(-0.55, 0.14, 0, 0.55, 0.14, 0, 0.025, 5);
      for (const q of [-0.52, 0.52]) m.rod(q, 0.14, 0, q * 0.2, 0.08, 1.15, 0.02, 5);
      break;
    case 'pipe':
      m.solidRound(0.06, 1.1);
      m.mat(L.METAL, [120, 108, 98]);
      m.rod(0, -0.1, 0, 0, 1.05, 0, 0.055, 7);
      m.lathe(0, 1.05, 0, [0.055, 0, 0.12, 0.03, 0.01, 0.13], 7);
      m.mat(L.MUD, [225, 220, 210]).lathe(0, -0.05, 0, [0.26, 0, 0.16, 0.12, 0.05, 0.16], 7);
      break;
    case 'tank': {
      m.solidRound(0.55, 1.6);
      const c = r() < 0.5 ? hex(0x2c4f86) : r() < 0.5 ? hex(0x20242a) : hex(0xd6d8d4);
      m.mat(L.METAL, [140, 130, 120]);
      if (!lod)
        for (const [a, b] of [
          [-0.4, -0.4],
          [0.4, -0.4],
          [0.4, 0.4],
          [-0.4, 0.4],
        ])
          m.rod(a, 0, b, a, 0.45, b, 0.025, 4);
      m.mat(L.PLAIN, c);
      m.lathe(
        0,
        0.45,
        0,
        lod
          ? [0.52, 0, 0.52, 1, 0, 1.15]
          : [0.5, 0, 0.55, 0.06, 0.55, 0.32, 0.53, 0.35, 0.55, 0.38, 0.55, 0.68, 0.53, 0.71, 0.55, 0.74, 0.55, 1, 0.4, 1.12, 0.16, 1.17, 0.16, 1.24, 0, 1.25],
        lod ? 6 : 14,
      );
      break;
    }
    case 'apricot': {
      m.mat(L.CLOTH, pick(r, [hex(0x3f6f9f), hex(0xb9b29e), hex(0x8f4a3a), hex(0xd0c6a8)]));
      const w = 1 + r() * 0.7,
        d = 0.8 + r() * 0.4;
      m.box(-w, 0, -d, w, 0.05, d, 63 - 8 - 4);
      m.mat(L.CLOTH, m.layer === L.CLOTH ? [m.r, m.g, m.b] : undefined);
      m.quad(-w, 0.05, d, w, 0.05, d, w, 0.05, -d, -w, 0.05, -d, 0, 0, w * 2, d * 2);
      m.mat(L.APRICOT).quad(
        -w + 0.12,
        0.062,
        d - 0.12,
        w - 0.12,
        0.066,
        d - 0.12,
        w - 0.12,
        0.066,
        -d + 0.12,
        -w + 0.12,
        0.062,
        -d + 0.12,
        0,
        0,
        w * 2.4,
        d * 2.4,
      );
      break;
    }
    case 'fodder': {
      const c: RGB = r() < 0.4 ? [206, 206, 156] : [240, 228, 192],
        R = 0.75 + r() * 0.5,
        h = 0.4 + r() * 0.35;
      m.mat(L.STRAW, c);
      if (lod) {
        m.heap(0, -0.03, 0, R * 1.4, R, h, 7);
        break;
      }
      mound(m, 0, -0.06, 0, R * 1.4, R, h, 2.2, 0.55, r() * 90, 16, 5);
      for (let i = 0; i < 44; i++) {
        const g = r() * 6.28,
          q = Math.sqrt(r()),
          x = Math.cos(g) * q * R * 1.4,
          z = Math.sin(g) * q * R,
          y = h * (1 - q * q) * 0.85;
        m.mat(L.STRAW, c, 0.75 + r() * 0.35).rod(
          x,
          y,
          z,
          x + Math.cos(g + r() - 0.5) * 0.4,
          y + (r() - 0.55) * 0.3,
          z + Math.sin(g + r() - 0.5) * 0.4,
          0.008,
          3,
          0.002,
        );
      }
      break;
    }
    case 'sacks':
      for (let i = 0; i < 3; i++) sack(m, i * 0.5 - 0.5, 0, (r() - 0.5) * 0.3, r);
      break;
    case 'boards':
      m.mat(L.WOOD);
      for (let i = 0; i < 5; i++)
        m.rod(
          -1.5 + r() * 0.3,
          0.06 + (i > 2 ? 0.1 : 0),
          (i % 3) * 0.13,
          1.4 + r() * 0.4,
          0.06 + (i > 2 ? 0.1 : 0),
          (i % 3) * 0.13 + r() * 0.1,
          0.055,
          5,
          0.04,
          true,
        );
      break;
    case 'rebar':
      m.mat(L.METAL, [130, 84, 60]);
      for (const [a, b] of [
        [-0.12, -0.12],
        [0.12, -0.12],
        [0.12, 0.12],
        [-0.12, 0.12],
      ])
        m.rod(a, 0, b, a + (r() - 0.5) * 0.2, 0.9 + r() * 0.3, b + (r() - 0.5) * 0.2, 0.009, 4);
      m.mat(L.CONCRETE).box(-0.17, -0.1, -0.17, 0.17, 0.35, 0.17, 63 - 8);
      break;
  }
}
/** Closed sack lying or standing at a local spot of the current frame. */
export function sack(m: MB, x: number, y: number, z: number, r: Rnd, lying = false, c?: RGB, yaw?: number) {
  const t = c ?? pick(r, [hex(0xf2efe6), hex(0xe6dcc4), hex(0xd8c8a0), hex(0xeae6da), hex(0xc8b48c)]);
  m.push()
    .move(x, y, z)
    .ry(yaw ?? r() * 6);
  m.mat(L.SACK, t, 0.85 + r() * 0.15);
  if (lying) {
    m.move(0, 0.16, 0).rz(1.57).move(0, -0.42, 0);
    m.lathe(0, 0, 0, [0.02, 0, 0.17, 0.06, 0.23, 0.25, 0.23, 0.6, 0.17, 0.78, 0.05, 0.84], 8, 0.72, 1.1);
  } else m.lathe(0, 0, 0, [0.24, 0, 0.29, 0.1, 0.28, 0.45, 0.2, 0.68, 0.08, 0.76, 0.12, 0.84], 9, 1, 0.78);
  m.pop();
}
/** Open sack with rolled rim and goods heaped inside. */
export function openSack(m: MB, x: number, y: number, z: number, r: Rnd, goods: number, tint: RGB = [255, 255, 255], h = 0.5) {
  const R = 0.24 + r() * 0.04;
  m.mat(L.SACK, pick(r, [hex(0xf0ece0), hex(0xdccfae), hex(0xe8e2d2)]), 0.9);
  m.lathe(x, y, z, [R * 0.9, 0, R * 1.05, h * 0.3, R, h * 0.9, R * 1.12, h * 1.02, R * 0.92, h], 9);
  m.mat(goods, tint);
  m.heap(x, y + h * 0.95, z, R * 0.95, R * 0.95, 0.13 + r() * 0.06, 9);
}
function mosque(m: MB, H: House, lod: number) {
  const top = H.y + H.h,
    seg = lod ? 10 : 24;
  let hw = 1e9;
  for (let i = 0; i < H.p.length; i += 2) hw = Math.min(hw, Math.hypot(H.p[i] - H.cx, H.p[i + 1] - H.cz));
  const R = Math.max(1.8, Math.min(4.2, hw * 0.36));
  m.world();
  m.mat(L.PLASTER, [232, 226, 210]).lathe(H.cx, top - 0.1, H.cz, [R * 1.06, 0, R * 1.06, 1.1, R, 1.15], seg);
  m.mat(L.METAL, hex(0x7fb0a2));
  const pr: number[] = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * 1.5708;
    pr.push(R * Math.cos(a) * (1 + 0.06 * Math.sin(a * 2)), 1.15 + R * Math.sin(a) * 1.02);
  }
  m.lathe(H.cx, top - 0.1, H.cz, pr, seg);
  m.mat(L.METAL, hex(0xcaa94e)).rod(H.cx, top + R + 0.9, H.cz, H.cx, top + R + 2, H.cz, 0.04, 5);
  // loudspeakers on a thin steel lattice mast, as usual in the valley
  const i = H.fe * 2,
    px = H.p[i] + (H.cx - H.p[i]) * 0.14,
    pz = H.p[i + 1] + (H.cz - H.p[i + 1]) * 0.14,
    ht = 7.5,
    W = 0.55,
    C = [
      [-1, -0.6],
      [1, -0.6],
      [0, 1],
    ];
  m.mat(L.METAL, [176, 182, 180]);
  const q = (c: number, y: number): [number, number, number] => {
    const k = W * (1 - (0.55 * y) / ht);
    return [px + C[c][0] * k, top + y, pz + C[c][1] * k];
  };
  for (let c = 0; c < 3; c++) {
    m.rod(...q(c, 0), ...q(c, ht), 0.03, 4);
    if (lod < 2)
      for (let k = 0; k < 10; k++) {
        const y = (k * ht) / 10;
        m.rod(...q(c, y), ...q((c + 1) % 3, y + ht / 10), 0.014, 3);
        m.rod(...q(c, y), ...q((c + 1) % 3, y), 0.014, 3);
      }
  }
  m.mat(L.METAL, hex(0x4f9a82)).lathe(px, top + ht, pz, [0.75, 0, 0.7, 0.05, 0.3, 0.7, 0.02, 1.7], lod ? 6 : 10);
  m.lathe(px, top + ht - 0.02, pz, [0, 0, 0.75, 0.02], lod ? 6 : 10);
  if (lod < 2)
    for (const a of [0.4, 2, 3.5, 5.1]) {
      m.push()
        .move(px, top + ht - 0.7, pz)
        .ry(a)
        .move(0, 0, 0.55)
        .rx(1.57);
      m.mat(L.METAL, [205, 205, 200]).lathe(0, 0, 0, [0.05, -0.3, 0.07, -0.1, 0.27, 0.14], 9);
      m.lathe(0, 0, 0, [0.27, 0.14, 0.07, -0.08, 0, -0.09], 9);
      m.pop();
    }
}
/** Hipped sheet-metal roof on newer public buildings. */
/** How far the wall stands up around a flat roof: height, inner and outer side. */
export const rim = (H: House): [number, number, number] => {
  if (trim(H)) return [0.24 + H.s * 0.3, -0.22, 0.05];
  if (!isMud(H)) return [hipped(H) ? 0 : 0.42 + H.s * 0.4, -0.22, 0.05];
  return [look(H).eave === 3 ? 0.24 + H.s * 0.22 : 0, -0.28, 0];
};
function hip(m: MB, H: House, P: Plan, lod: number) {
  let a = 0;
  if (P.edges[1].l > P.edges[0].l) a = 1;
  const e = P.edges[a],
    l = e.l,
    d = P.edges[a + 1].l;
  m.frame(e.x, P.top, e.z, e.ax, e.az);
  const o = 0.55,
    h = 0.3 * d,
    c = [0xa84432, 0x3a6ea0, 0x9aa3a4, 0x3a6ea0].map(hex)[((H.s * 97) | 0) % 4];
  if (H.roof === undefined) m.mat(L.CORR, c);
  else m.mat(L.TIN, cover(H)!.c);
  const r = Math.min(l / 2 - 0.1, d / 2);
  const k = 1 / TILE[L.CORR];
  const f = (p: number[][], len: number, run: number) => {
    const b = m.vn,
      nx = p[0],
      q = p[1],
      s = p[2];
    let A = (q[1] - nx[1]) * (s[2] - nx[2]) - (q[2] - nx[2]) * (s[1] - nx[1]),
      B = (q[2] - nx[2]) * (s[0] - nx[0]) - (q[0] - nx[0]) * (s[2] - nx[2]),
      D = (q[0] - nx[0]) * (s[1] - nx[1]) - (q[1] - nx[1]) * (s[0] - nx[0]);
    const g = Math.hypot(A, B, D);
    A /= g;
    B /= g;
    D /= g;
    for (const [i, v] of p.entries()) {
      const along = Math.abs(D) > Math.abs(A) ? v[0] : v[2];
      m.v(v[0], v[1], v[2], A, B, D, along * k, i < 2 ? 0 : run * k);
    }
    m.t(b, b + 1, b + 2);
    if (p.length > 3) m.t(b, b + 2, b + 3);
    void len;
  };
  const y = -0.12,
    R = Math.hypot(d / 2 + o, h);
  f(
    [
      [-o, y, o],
      [l + o, y, o],
      [l - r, h, -d / 2],
      [r, h, -d / 2],
    ],
    l,
    R,
  );
  f(
    [
      [l + o, y, -d - o],
      [-o, y, -d - o],
      [r, h, -d / 2],
      [l - r, h, -d / 2],
    ],
    l,
    R,
  );
  f(
    [
      [l + o, y, o],
      [l + o, y, -d - o],
      [l - r, h, -d / 2],
    ],
    d,
    R,
  );
  f(
    [
      [-o, y, -d - o],
      [-o, y, o],
      [r, h, -d / 2],
    ],
    d,
    R,
  );
  if (!lod) {
    m.mat(L.PLANKS, [215, 212, 205]);
    m.quad(-o, y - 0.02, -d - o, l + o, y - 0.02, -d - o, l + o, y - 0.02, o, -o, y - 0.02, o, 0, 0, 12, 6);
    for (const z of [o, -d - o]) m.box(-o, y - 0.16, z - 0.02, l + o, y + 0.01, z + 0.02);
    for (const x of [-o, l + o]) m.box(x - 0.02, y - 0.16, -d - o, x + 0.02, y + 0.01, o);
  }
}
function frameBuilding(m: MB, H: House, P: Plan, lod: number) {
  // bare concrete skeleton with rebar
  const E = P.edges,
    e = E[P.fe],
    fx = -e.az,
    fz = e.ax;
  let u0 = 1e9,
    u1 = -1e9,
    v0 = 1e9,
    v1 = -1e9;
  for (let k = 0; k < H.p.length; k += 2) {
    const u = (H.p[k] - H.cx) * e.ax + (H.p[k + 1] - H.cz) * e.az,
      v = (H.p[k] - H.cx) * fx + (H.p[k + 1] - H.cz) * fz;
    u0 = Math.min(u0, u);
    u1 = Math.max(u1, u);
    v0 = Math.min(v0, v);
    v1 = Math.max(v1, v);
  }
  m.frame(H.cx, 0, H.cz, e.ax, e.az);
  const nu = Math.max(2, Math.round((u1 - u0) / 4)),
    nv = Math.max(2, Math.round((v1 - v0) / 4)),
    fl = Math.max(1, Math.round(H.h / 3.2)),
    r = rng(H.s),
    /* columns inside and the thickness of the bricks are not seen from afar */ spare = lod > 0 && sparse();
  m.mat(L.CONCRETE).weather(H.y, 1e9);
  for (let s = 0; s <= fl; s++) {
    const y = H.y + s * 3.2;
    m.box(u0 - 0.2, s ? y - 0.22 : H.lo, v0 - 0.2, u1 + 0.2, y, v1 + 0.2);
  }
  for (let a = 0; a <= nu; a++)
    for (let b = 0; b <= nv; b++) {
      if (spare && a % nu && b % nv) continue;
      const x = u0 + ((u1 - u0) * a) / nu,
        z = v0 + ((v1 - v0) * b) / nv;
      m.mat(L.CONCRETE);
      if (spare) {
        m.box(x - 0.17, H.y, z - 0.17, x + 0.17, H.y + fl * 3.2 - 0.2, z + 0.17, 51);
        continue;
      }
      for (let s = 0; s < fl; s++) m.box(x - 0.17, H.y + s * 3.2, z - 0.17, x + 0.17, H.y + s * 3.2 + 3, z + 0.17, 51);
      if (!lod) {
        m.mat(L.METAL, [130, 84, 60]);
        for (const [p, q] of [
          [-0.12, -0.12],
          [0.12, -0.12],
          [0.12, 0.12],
          [-0.12, 0.12],
        ])
          m.rod(x + p, H.y + fl * 3.2, z + q, x + p + (r() - 0.5) * 0.2, H.y + fl * 3.2 + 0.9, z + q + (r() - 0.5) * 0.2, 0.01, 4);
      }
    }
  // bays closed with fired brick from the ground up, holes left for the windows
  for (let s = 0; s < fl; s++)
    for (const [n, back, end] of [
      [nu, v0, 0],
      [nu, v1, 0],
      [nv, u0, 1],
      [nv, u1, 1],
    ])
      for (let a = 0; a < n; a++) {
        if (r() > 0.86 - 0.3 * s * (fl > 1 ? 1 / (fl - 1) : 0)) continue;
        const o = end ? v0 : u0,
          st = ((end ? v1 : u1) - o) / n,
          x0 = o + st * a + 0.17,
          x1 = x0 + st - 0.34,
          y = H.y + s * 3.2,
          c = r() < 0.18,
          b = (p: number, q: number, e: number, f: number) =>
            end ? m.box(back - 0.12, q, p, back + 0.12, f, e, spare ? 3 : 63) : m.box(p, q, back - 0.12, e, f, back + 0.12, spare ? 48 : 63);
        m.mat(L.BRICK, [190, 218, 212]);
        if (c) {
          b(x0, y, x1, y + 2.98);
          continue;
        }
        const g = Math.min(0.75, st * 0.18);
        b(x0, y, x1, y + 0.95);
        b(x0, y + 2.45, x1, y + 2.98);
        b(x0, y + 0.95, x0 + g, y + 2.45);
        b(x1 - g, y + 0.95, x1, y + 2.45);
      }
  if (!lod) {
    m.mat(L.WOOD);
    for (let i = 0; i < 9; i++) {
      const x = u0 + r() * (u1 - u0),
        z = v0 + r() * (v1 - v0);
      m.rod(x, H.y, z, x, H.y + 3, z, 0.05, 5);
    }
  }
  m.weather();
}
// ---- courtyard and field walls ----
const WALLK: [number, RGB][] = [
  [L.MUD, [238, 216, 186]],
  [L.BRICKMUD, [242, 226, 198]],
  [L.PLASTER, [230, 214, 184]],
  [L.STONE, [255, 250, 240]],
  [L.STONE, [245, 232, 210]],
  [L.PAKHSA, [238, 216, 184]],
  [L.DAUB, [238, 216, 184]],
];
/** Render of the yard walls of a city house: wall, base band */
const RENDER: [RGB, RGB][] = [
  [hex(0xe6dcc6), hex(0x8a5a48)],
  [hex(0xece7da), hex(0xb9b2a4)],
  [hex(0xd8c6a4), hex(0xa99272)],
  [hex(0xc9c4ba), hex(0xc9c4ba)],
  [hex(0xe4cdb4), hex(0x7d6a5c)],
  [hex(0xd2d6cc), hex(0x8e9a94)],
];
/** Straight rendered wall with a painted base and a cap, on one in three a strip of sheet metal against looks from the street. */
function rendered(m: MB, w: Wall, T: Town, lod: number, l: number) {
  const n = lod > 1 ? 1 : Math.max(1, Math.round(l / (lod ? 6 : 3))),
    t = w.t / 2,
    poor = w.k === 8,
    u = (w.s * 17.9) % 1,
    ly = poor ? (u < 0.3 ? L.BUFF : u < 0.42 ? L.BRICK : u < 0.72 ? L.MUD : L.PLASTER) : u < 0.2 ? L.BRICK : L.PLASTER,
    [c, base]: [RGB, RGB] = poor ? [ly === L.BUFF ? [214, 208, 204] : ly === L.MUD ? [238, 220, 194] : hex(0xb9b2a6), hex(0xa8a196)] : RENDER[((w.s * 41.3) % 1) * RENDER.length | 0],
    cap = (k = 1) => (ly === L.MUD ? m.mat(L.MUD, c, 0.92 * k) : m.mat(L.CONCRETE, [226, 220, 208], k)),
    tin = !poor && (w.s * 23.7) % 1 < 0.34,
    g: number[] = [];
  for (let i = 0; i <= n; i++) g.push(T.height(w.x0 + ((w.x1 - w.x0) * i) / n, w.z0 + ((w.z1 - w.z0) * i) / n));
  m.frame(w.x0, 0, w.z0, (w.x1 - w.x0) / l, (w.z1 - w.z0) / l);
  m.seed = (w.s * 255) | 0;
  /* both sides of a strip from height a to b, z metres from the middle */ const strip = (i: number, a: number, b: number, z: number) => {
    const x0 = (l * i) / n,
      x1 = (l * (i + 1)) / n,
      p = g[i],
      q = g[i + 1];
    m.tq(x0, p + a, z, x1, q + a, z, x1, q + b, z, x0, p + b, z);
    m.tq(x1, q + a, -z, x0, p + a, -z, x0, p + b, -z, x1, q + b, -z);
  };
  for (let i = 0; i < n; i++) {
    m.mat(ly, ly === L.BRICK ? [204, 214, 208] : c).weather((g[i] + g[i + 1]) / 2, (g[i] + g[i + 1]) / 2 + w.h);
    strip(i, -0.8, w.h, t);
    m.weather();
    if (lod > 1) continue;
    const x0 = (l * i) / n,
      x1 = (l * (i + 1)) / n,
      a = g[i] + w.h,
      b = g[i + 1] + w.h,
      e = lod ? t : t + 0.05;
    cap().tq(x0, a + 0.06, e, x1, b + 0.06, e, x1, b + 0.06, -e, x0, a + 0.06, -e);
    m.cast = 0;
    if (!lod) strip(i, w.h - 0.05, w.h + 0.06, e);
    if (!poor || u < 0.6) {
      m.mat(L.PLASTER, base);
      strip(i, -0.1, poor ? 0.45 : 0.75, t + 0.012);
    }
    m.cast = 2;
  }
  if (tin)
    for (let i = 0; i < n; i++) {
      m.mat(L.CORR, METALS[((w.s * 91.7) % 1) * METALS.length | 0]);
      strip(i, w.h, w.h + 0.85, 0.02);
    }
  if (lod < 2)
    for (const x of [0, l]) {
      const i = x ? n : 0,
        s = x ? 1 : -1;
      m.mat(ly, ly === L.BRICK ? [204, 214, 208] : c).tq(x, g[i] - 0.8, t * s, x, g[i] - 0.8, -t * s, x, g[i] + w.h, -t * s, x, g[i] + w.h, t * s);
    }
}
export function wall(m: MB, w: Wall, T: Town, lod: number) {
  const dx = w.x1 - w.x0,
    dz = w.z1 - w.z0,
    l = Math.hypot(dx, dz);
  if (l < 0.2) return;
  if (w.k > 6) return rendered(m, w, T, lod, l);
  const [ly, tint] = WALLK[w.k];
  const ax = dx / l,
    az = dz / l,
    n = Math.max(1, Math.round(l / [1.25, 3, 8][lod]));
  m.frame(w.x0, 0, w.z0, ax, az);
  const g0 = T.height(w.x0, w.z0),
    g1 = T.height(w.x1, w.z1),
    t = w.t / 2;
  m.seed = (w.s * 255) | 0;
  m.mat(ly, tint).weather((g0 + g1) / 2, (g0 + g1) / 2 + w.h);
  const k = 1 / TILE[ly],
    soft = w.k !== 3,
    mud = w.k < 2 || w.k > 4;
  const ou = (w.x0 * 0.7 + w.z0 * 0.7) % 9;
  const base = m.vn,
    ends: number[][] = [];
  // cross-section from outside foot over the top to the inside foot
  const pr =
    lod > 1
      ? /* from 640 m on the top is less than a point wide */ [
          [t * 1.25, -1, 0.15, 1],
          [0, w.h, 0.6, 0.8],
          [0, w.h, 0.6, -0.8],
          [-t * 1.25, -1, 0.15, -1],
        ]
      : lod
        ? [
            [t * (mud ? 1.25 : 1), -1, 0, 1],
            [t * (mud ? 0.8 : 1), w.h, 0.3, 0.9],
            [-t * (mud ? 0.8 : 1), w.h, 0.3, -0.9],
            [-t * (mud ? 1.25 : 1), -1, 0, -1],
          ]
        : mud
          ? [
              [t * 1.5, -0.8, 0.05, 1],
              [t * 1.4, 0.2, 0.06, 1],
              [t * 1.12, w.h * 0.45, 0.08, 1],
              [t * 0.86, w.h * 0.82, 0.12, 0.99],
              [t * 0.66, w.h - 0.08, 0.5, 0.86],
              [0, w.h + 0.03, 1, 0],
              [-t * 0.66, w.h - 0.08, 0.5, -0.86],
              [-t * 0.86, w.h * 0.82, 0.12, -0.99],
              [-t * 1.12, w.h * 0.45, 0.08, -1],
              [-t * 1.4, 0.2, 0.06, -1],
              [-t * 1.5, -0.8, 0.05, -1],
            ]
          : [
              [t + 0.07, -0.8, 0, 1],
              [t + 0.05, w.h * 0.45, 0.02, 1],
              [t * 0.86, w.h - 0.1, 0.35, 0.93],
              [t * 0.45, w.h, 0.93, 0.35],
              [-t * 0.45, w.h, 0.93, -0.35],
              [-t * 0.86, w.h - 0.1, 0.35, -0.93],
              [-t - 0.05, w.h * 0.45, 0.02, -1],
              [-t - 0.07, -0.8, 0, -1],
            ];
  const q = pr.length;
  for (let i = 0; i <= n; i++) {
    const x = (l * i) / n,
      X = w.x0 + ax * x,
      Z = w.z0 + az * x;
    const g = T.height(X, Z),
      fall = 1 - T.dip(X, Z, w.k),
      tj = lod ? 0 : (noise3(X * 0.6, 5, Z * 0.6) - 0.5) * (w.k === 4 ? 0.4 : mud ? 0.42 : 0.12) + (mud ? (noise3(X * 2.1, 6, Z * 2.1) - 0.5) * 0.14 : 0);
    let v = 0;
    for (let c = 0; c < q; c++) {
      const [z, y, ny, nz] = pr[c];
      if (c) v += Math.hypot(z - pr[c - 1][0], y - pr[c - 1][1]);
      const j = lod || !soft ? 0 : (noise3(X * 0.8, y, Z * 0.8 + z) - 0.5) * (mud ? 0.17 : 0.07),
        Y = g + (y > 0 ? y * fall : y) + (y > 0.6 * w.h ? tj * fall : 0);
      if (i === 0 || i === n) ends.push([x, Y, z + j]);
      m.v(x, Y, z + j, 0, ny, nz, (x + ou) * k, (v + g) * k);
    }
  }
  for (let i = 0; i < n; i++)
    for (let c = 0; c < q - 1; c++) {
      if (lod > 1 && c === 1) continue;
      const a = base + i * q + c,
        b = a + q;
      m.t(a, b, b + 1);
      m.t(a, b + 1, a + 1);
    }
  // field stones laid in mud under some of the walls
  if (lod < 2 && mud && (w.s * 71.3) % 1 < 0.3)
    for (const s of [1, -1]) {
      m.cast = 0;
      /* the wall behind them casts */ m.mat(L.STONE, [250, 240, 224]).weather((g0 + g1) / 2, 1e9);
      const o = m.vn,
        kk = 1 / TILE[L.STONE];
      for (let i = 0; i <= n; i++) {
        const x = (l * i) / n,
          X = w.x0 + ax * x,
          Z = w.z0 + az * x,
          g = T.height(X, Z),
          up = w.h * (0.26 + noise3(X * 0.5, s, Z * 0.5) * 0.3);
        (lod
          ? [
              [t * 1.5 + 0.1, -0.8],
              [t * 1.2 + 0.07, up],
            ]
          : [
              [t * 1.5 + 0.1, -0.8],
              [t * 1.4 + 0.09, 0.2],
              [t * 1.2 + 0.07, up],
            ]
        ).forEach(([z, y]) => m.v(x, g + y, s * (z + (lod ? 0 : (noise3(X * 1.3, y, Z * 1.3) - 0.5) * 0.08)), 0, 0.1, s, (x + ou) * kk, (y + g) * kk));
      }
      for (let i = 0; i < n; i++)
        for (let c = 0; c < (lod ? 1 : 2); c++) {
          const p = o + i * (lod ? 2 : 3) + c,
            q2 = p + (lod ? 2 : 3);
          if (s > 0) {
            m.t(p, q2, q2 + 1);
            m.t(p, q2 + 1, p + 1);
          } else {
            m.t(q2, p, p + 1);
            m.t(q2, p + 1, q2 + 1);
          }
        }
      for (const e of [0, n]) {
        const g = e ? g1 : g0,
          x = e ? l + 0.01 : -0.01,
          X = e ? w.x1 : w.x0,
          Z = e ? w.z1 : w.z0,
          u = g + w.h * (0.26 + noise3(X * 0.5, s, Z * 0.5) * 0.3),
          a = s * (t * 1.5 + 0.1),
          b = s * (t * 1.2 + 0.07);
        if (e ? s > 0 : s < 0) m.tq(x, g - 0.8, a, x, g - 0.8, 0, x, u, 0, x, u, b);
        else m.tq(x, g - 0.8, 0, x, g - 0.8, a, x, u, b, x, u, 0);
      }
      m.cast = 2;
    }
  m.mat(ly, tint).weather((g0 + g1) / 2, (g0 + g1) / 2 + w.h);
  // both ends are closed over the points of the first and last ring
  if (lod < 2)
    for (const s of [-1, 1]) {
      const E = s < 0 ? ends.slice(0, q) : ends.slice(q),
        o = m.vn;
      for (const [x, y, z] of E) m.v(x, y, z, s, 0, 0, z * k, y * k);
      for (let c = 0, d = q - 1; c + 1 < d; c++, d--) {
        const f = (a: number, b: number, e: number) => (s > 0 ? m.t(o + a, o + b, o + e) : m.t(o + b, o + a, o + e));
        f(c, d, d - 1);
        if (d - 1 > c + 1) f(c, d - 1, c + 1);
      }
    }
  m.weather();
  if (!lod && w.k === 4) {
    /* loose stones piled on and against it, so nothing reads as paving */ const r = rng(Math.abs(w.x0 * 0.371 + w.z0 * 0.173) % 1);
    for (let x = 0; x < l; x += 0.17 + r() * 0.1)
      for (const z0 of [-1, 0, 1]) {
        if (r() < 0.12) continue;
        const z = z0 * (t * 0.9 + 0.05) + (r() - 0.5) * 0.12,
          X = w.x0 + ax * x - az * z,
          Z = w.z0 + az * x + ax * z,
          a = 0.1 + r() * r() * 0.13,
          up = z0 ? w.h * (0.12 + r() * 0.7) : w.h - 0.02 + r() * 0.1,
          k = 0.86 + r() * 0.3,
          q = r();
        m.mat(L.STONE, q < 0.5 ? [255, 244, 224] : q < 0.8 ? [232, 222, 206] : [255, 238, 210], Math.min(1, k))
          .push()
          .move(x, T.height(X, Z) + up, z)
          .ry(r() * 3)
          .rx((r() - 0.5) * 0.8)
          .rz((r() - 0.5) * 0.5);
        m.lathe(0, -a * 0.6, 0, [a * 0.55, 0, a * 1.05, a * 0.35, a, a * 0.8, a * 0.45, a * 1.2, 0, a * 1.22], 6, 1.35, 0.9);
        m.pop();
      }
  }
  if (!lod && mud) {
    if (w.h > 0.9 && l > 3.5)
      for (const s of [1, -1]) {
        const v = rng((Math.abs(w.x0 * 0.091 + w.z0 * 0.077) + (s > 0 ? 0 : 0.5)) % 1),
          o = s > 0 ? 0 : l,
          at = (x: number, z: number): [number, number] => [w.x0 + ax * (o + s * x) - az * s * z, w.z0 + az * (o + s * x) + ax * s * z];
        m.push();
        if (s < 0) m.move(l, 0, 0).ry(Math.PI);
        for (let x = 1.2 + v() * 6; x < l - 1.6; x += 6 + v() * 8) {
          const d = T.edge(...at(x, 0.9)).d;
          if (d > 6 || d < 0.35 || T.houseAt(...at(x, 0.9)) >= 0 || T.dip(...at(x, 0), w.k) > 0.12 || T.dip(...at(x + 0.9, 0), w.k) > 0.12) continue;
          lean(
            m,
            v,
            x,
            (_x, y) => t * (y > g0 + w.h * 0.6 ? 0.9 : 1.35),
            (X, Z) => T.height(...at(X, Z)),
            T.height(...at(x, 0.3)) + w.h - 0.1,
          );
        }
        m.pop();
      }
    m.cast = 0;
    const r = rng((Math.abs(w.x0 * 0.137 + w.z0 * 0.211) % 1) * 0.98 + 0.01),
      low = (x: number, z: number) => T.height(w.x0 + ax * x - az * z, w.z0 + az * x + ax * z);
    // washed-down plaster and a few loose stones at the foot
    for (let x = 0.3 + r() * 1.5; x < l - 0.2; x += 0.7 + r() * r() * 5) {
      const s = r() < 0.5 ? 1 : -1,
        z = s * (t * 1.45 + 0.04);
      if (r() < 0.6) {
        m.mat(L.ROOF, [246, 230, 204]);
        mound(m, x, low(x, z) - 0.09, z, 0.25 + r() * 0.35, 0.14 + r() * 0.14, 0.16 + r() * 0.14, 2, 0.6, r() * 90, 9, 3);
      } else
        for (let k = 0, c = 1 + r() * 3.5; k < c; k++) {
          const X = x + (r() - 0.3) * 0.7,
            Z = z + s * r() * 0.35,
            q = 0.035 + r() * r() * 0.11;
          m.mat(L.STONE, r() < 0.5 ? [205, 190, 168] : [170, 156, 140]).heap(
            X,
            low(X, Z) - q * 0.35,
            Z,
            q * (0.9 + r() * 0.9),
            q * (0.7 + r() * 0.5),
            q * (0.8 + r() * 0.5),
            5,
          );
        }
    }
    m.cast = 2;
  }
}
export function gate(m: MB, G: Gate, lod: number) {
  m.frame(G.x, G.y, G.z, G.ax, G.az);
  const r = rng(Math.abs(G.s) * 0.7 + 0.1),
    c = G.s < 0 ? hex(0x3f7fae) : pick(r, METALS),
    w = G.w;
  const wood = G.s > 0 && w < 2 && r() < 0.6;
  m.mat(wood ? L.DOORPLANK : G.s > 0 && r() < 0.6 ? L.GATE : L.DOORMETAL, wood ? pick(r, DOORC) : c);
  const { h, arch, rise, top } = gateSize(G);
  if (lod) {
    m.face(0, -0.3, w, h, 0.06);
    m.quad(w, -0.3, -0.06, 0, -0.3, -0.06, 0, h, -0.06, w, h, -0.06);
    return;
  }
  const open = G.s < 0 ? 1.2 : 0;
  if (open) {
    m.push().move(0, 0.05, 0).ry(G.wide ? 1.5 : open);
    m.ubox(0, 0, -0.03, w / 2, h - 0.05, 0.03, 63);
    m.pop();
    m.push().move(w, 0.05, 0).ry(G.wide ? -1.5 : -0.12);
    m.ubox(-w / 2, 0, -0.03, 0, h - 0.05, 0.03, 63);
    m.pop();
  } else m.ubox(0, 0.06, -0.03, w, h, 0.03, 63);
  if (G.steel) {
    /* bars and a small door in one leaf, posts with caps */ m.mat(L.PLAIN, c, 0.7);
    for (const y of [0.5, h - 0.45]) m.box(0.05, y, 0.03, w - 0.05, y + 0.06, 0.06, 4 | 8 | 16);
    for (const x of w < 2.4 ? [] : [w / 2 - 0.02, w / 2 + 0.25, w / 2 + 1.05]) m.box(x, x < w / 2 ? 0.08 : 0.18, 0.03, x + 0.035, h - (x < w / 2 ? 0.02 : 0.62), 0.055, 1 | 2 | 16);
    const post = pick(r, RENDER)[0];
    for (const x of [-0.42, w]) {
      m.mat(L.PLASTER, post).weather(G.y, G.y + h + 0.4);
      m.box(x, -0.7, -0.22, x + 0.42, h + 0.34, 0.22, 63 - 8);
      m.weather();
      m.mat(L.CONCRETE, [226, 220, 208]).box(x - 0.05, h + 0.34, -0.27, x + 0.47, h + 0.44, 0.27);
    }
    return;
  }
  const p = r() < 0.4 ? L.BRICK : L.MUD;
  m.mat(p).weather(G.y, G.y + h + 0.4);
  for (const x of [-0.42, w]) m.box(x, -0.7, -0.28, x + 0.42, h + 0.3, 0.28);
  m.weather();
  if (arch) {
    /* arch over the leaves */ const N = 10,
      y = (u: number) => h + rise * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)),
      tp = top - 0.14;
    m.mat(L.MUD, [238, 216, 186]).weather(G.y, G.y + tp);
    for (let i = 0; i < N; i++) {
      const a = i / N,
        b = (i + 1) / N;
      for (const s of [1, -1]) {
        const z = s * 0.3,
          A = [a * w, y(a)],
          B = [b * w, y(b)];
        if (s > 0) m.tq(A[0], A[1], z, B[0], B[1], z, B[0], tp, z, A[0], tp, z);
        else m.tq(B[0], B[1], z, A[0], A[1], z, A[0], tp, z, B[0], tp, z);
      }
      m.tq(a * w, y(a), -0.3, b * w, y(b), -0.3, b * w, y(b), 0.3, a * w, y(a), 0.3);
    }
    for (const x of [-0.5, w]) m.box(x, h - 0.2, -0.3, x + 0.5, tp, 0.3);
    m.box(-0.56, tp, -0.36, w + 0.56, tp + 0.14, 0.36, 63);
    m.weather();
    return;
  }
  m.mat(L.PLANKS, [190, 165, 130]).box(-0.3, h, -0.2, w + 0.3, h + 0.13, 0.2);
  m.mat(L.MUD).box(-0.44, h + 0.13, -0.32, w + 0.44, top, 0.32);
}
