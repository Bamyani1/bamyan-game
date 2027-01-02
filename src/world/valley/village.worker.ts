/** Houses, walls, poles and bridges of the valley tiles: plans a tile once, then builds the geometry of one cell after the other. Same code as the town. */
import { build } from '../town/build';
import { houseFlues, plan } from '../town/house';
import { tileShops } from '../town/rooms/plan';
import { siteFires, siteFlues } from '../town/extras';
import { CS, NC, Town, type House, type Pole } from '../town/layout';
import { MB, type Geo } from '../town/mb';
import { layDecks } from '../town/street/deck';
import { sort, type Cut } from '../town/order';
import type { Building, Road, WorldJson } from '../world';
import { Decks } from '../decks';
import { inside, within } from './byhand';
import { HALF, N, STEP, TILE, bare, edgeOf, inCore, middleOf, tileAt, tileKey, type ValleyJson } from './format';
import { here as city, use } from '../../city';
import { kept } from '../../game/life/kabul/spots';
import { layWalk, LUMP, RISE, topAt, topsOf } from './walk';
import { street } from '../town/street/walk';
import { beside, stairs } from './stairs';
import { ARM, HEAD, lampLine, type Spot } from './lampline';
import { camLines } from './camline';
import { goodsNo, groupOf, shopSeed, spillShape } from '../town/lamps';
import { hoursOf } from '../town/hours';
import type { ShopAt } from '../town/rooms/plan';
import { CELLS, FIRST, WRAP, wrap, type CellOut, type Edge, type In, type LayoutOut, type TileIn } from './village.types';
/** How far past its middle a tile looks for roads. */ const REACH = HALF + 24,
  IN = TILE / 2;
interface Line {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}
let J: ValleyJson,
  side: Edge,
  boxOf: Line[] = [],
  riverBox: Line[] = [],
  lines: Spot[][] = [],
  /** only in a city that has them (City.lamps) */ lampsOf: Spot[][] = [],
  /** places for its street cameras (City.cameras): the tile that builds each, and its spots there */ camsOf: { id: number; spots: Spot[] }[] = [],
  /** names of the streets a city's commerce knows */ shopRoads = new Set<string>(),
  list = new Set<number>(),
  decks: Decks | null = null;
let walls: ValleyJson['walls'] = [];
const towns = new Map<number, Town>(),
  m = new MB();
const reach = (p: number[], n: number): Line => {
  const b = { x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9 };
  for (let q = 0; q < p.length; q += n) {
    b.x0 = Math.min(b.x0, p[q]);
    b.x1 = Math.max(b.x1, p[q]);
    b.z0 = Math.min(b.z0, p[q + n - 1]);
    b.z1 = Math.max(b.z1, p[q + n - 1]);
  }
  return b;
};
const near = (b: Line, x: number, z: number, r: number) => b.x0 < x + r && b.x1 > x - r && b.z0 < z + r && b.z1 > z - r;
/** The stretches of a line (n numbers for each point, x first and z last) that come near the tile, as numbers of points. They start at an even point, so that both tiles beside a border read the line in the same steps. */
function clip(p: number[], n: number, X: number, Z: number): [number, number][] {
  const out: [number, number][] = [],
    c = p.length / n;
  let a = -1;
  for (let q = 0; q < c; q++) {
    const o = q * n,
      ok = q < c - 1 && near(reach(p.slice(o, o + 2 * n), n), X, Z, REACH);
    if (ok && a < 0) a = q & ~1;
    else if (!ok && a >= 0) {
      out.push([a, q]);
      a = -1;
    }
  }
  return out;
}
const local = (p: number[], n: number, X: number, Z: number) => p.map((v, q) => (q % n === 0 ? v - X : q % n === n - 1 ? v - Z : v));
const roadsAt = (L: Road[], B: Line[] | null, X: number, Z: number) =>
  L.flatMap((r, q) =>
    B && !near(B[q], X, Z, REACH) ? [] : clip(r.p, 3, X, Z).map(([a, b]): Road => ({ ...r, p: local(r.p.slice(a * 3, b * 3 + 3), 3, X, Z) })),
  );
const riversAt = (L: WorldJson['rivers'], B: Line[] | null, X: number, Z: number) =>
  L.flatMap((r, q) =>
    B && !near(B[q], X, Z, REACH)
      ? []
      : clip(r.p, 2, X, Z).map(([a, b]) => ({ w: r.w, p: local(r.p.slice(a * 2, b * 2 + 2), 2, X, Z), y: r.y.slice(a, b + 1) })),
  );
/** The tile that builds what stands at a spot: the one it lies in, or else (in the town, or where the map ends) the nearest one. */
function owner(x: number, z: number) {
  const i = tileAt(x),
    k = tileAt(z);
  if (list.has(tileKey(i, k))) return tileKey(i, k);
  let best = 1e9,
    id = -1;
  for (let b = -1; b <= 1; b++)
    for (let a = -1; a <= 1; a++) {
      const q = tileKey(i + a, k + b);
      if (!list.has(q)) continue;
      const x0 = edgeOf(i + a),
        z0 = edgeOf(k + b),
        d = Math.hypot(Math.max(0, x0 - x, x - x0 - TILE), Math.max(0, z0 - z, z - z0 - TILE));
      if (d < best - 1e-6) {
        best = d;
        id = q;
      }
    }
  return id;
}
const frac = (x: number, z: number, k: number) => Math.abs(Math.sin(x * 12.9898 + z * 78.233 + k) * 43758.5453) % 1;
const middle = (p: number[]): [number, number] => {
  let x = 0,
    z = 0;
  for (let q = 0; q < p.length; q += 2) {
    x += p[q];
    z += p[q + 1];
  }
  return [(x * 2) / p.length, (z * 2) / p.length];
};
/** The pieces of each shopping street joined end to start: its poles go on in step from one piece to the next. All other roads stay alone. */
function chains(L: Road[]): Road[][] {
  const key = (r: Road, q: number) => `${r.en} ${Math.round(r.p.at(q)! * 2)} ${Math.round(r.p.at(q + 2)! * 2)}`,
    busy = L.filter((r) => r.en && shopRoads.has(r.en)),
    from = new Map(busy.map((r) => [key(r, 0), r])),
    ends = new Set(busy.map((r) => key(r, -3))),
    used = new Set<Road>(),
    out: Road[][] = L.filter((r) => !busy.includes(r)).map((r) => [r]);
  for (const head of [...busy.filter((r) => !ends.has(key(r, 0))), ...busy]) {
    const C: Road[] = [];
    for (let r: Road | undefined = head; r && !used.has(r); r = from.get(key(r, -3))) {
      used.add(r);
      C.push(r);
    }
    if (C.length) out.push(C);
  }
  return out;
}
/** Where poles could stand: the whole road at once, so that a line goes on from tile to tile. A shopping street of a city has them every 27 m, on both sides unless it is one half of a wide street, and never where a lamp stands. */
function poleLine(R: Road[]): Spot[][] {
  const r0 = R[0];
  if (r0.w < 4 || /path|foot|track|steps/.test(r0.cls)) return [];
  const id = frac(r0.p[0], r0.p[2], 0.7),
    busy = !!r0.en && shopRoads.has(r0.en);
  if (id < 0.3 && !busy) return [];
  const s = busy ? 1 : (id * 77) % 1 < 0.5 ? 1 : -1,
    lit = busy ? R.flatMap(lampLine) : [],
    out: Spot[] = [],
    far: Spot[] = [];
  let left = 14 + ((id * 531) % 1) * 14;
  for (const r of R) {
    const p = r.p,
      off = r.w / 2 + 1.1;
    for (let q = 0; q < p.length - 3; q += 3) {
      const dx = p[q + 3] - p[q],
        dz = p[q + 5] - p[q + 2],
        l = Math.hypot(dx, dz);
      if (l < 0.01) continue;
      while (left < l) {
        const x = p[q] + (dx / l) * left,
          z = p[q + 2] + (dz / l) * left,
          at = (s: number): Spot => ({ x: x - (dz / l) * s * off, z: z + (dx / l) * s * off, dx: dx / l, dz: dz / l, r: frac(Math.round(x), Math.round(z), busy ? 3 + s : 3), busy, half: busy && r.oneway });
        const a = at(s),
          m = busy && !r.oneway ? at(-s) : undefined;
        if (lit.some((o) => Math.hypot(o.x - a.x, o.z - a.z) < 4 || (m && Math.hypot(o.x - m.x, o.z - m.z) < 4))) {
          left += 5;
          continue;
        }
        out.push(a);
        if (m) far.push((a.mate = m));
        left += busy ? 27 : 37;
      }
      left -= l;
    }
  }
  return [out, far];
}
/** The two halves of a wide shopping street run side by side and against each other: a pole of one takes the nearest free pole of the other as its mate, for the wires across. */
function pair(L: Spot[][]) {
  const taken = new Set<Spot>();
  for (const A of L)
    for (const a of A) {
      if (!a.half || taken.has(a)) continue;
      let d = 45;
      for (const B of L)
        if (B !== A && B[0].half)
          for (const b of B) {
            const x = b.x - a.x,
              z = b.z - a.z,
              w = Math.hypot(x, z);
            if (w < d && w > 8 && !taken.has(b) && !b.mate && a.dx * b.dx + a.dz * b.dz < -0.5 && Math.abs(x * a.dx + z * a.dz) < 14) {
              d = w;
              a.mate = b;
            }
          }
      if (a.mate) taken.add(a).add(a.mate);
    }
}
/** Thin poles where a road passes a group of houses, and only there: no line reaches the villages from outside. */
function poles(T: Town, X: number, Z: number, me: number) {
  const homes = T.houses.filter((H) => !H.shed),
    ok = (s: Spot) => {
      const x = s.x - X,
        z = s.z - Z;
      let n = s.busy ? 2 : 0;
      for (const H of homes) if (n > 1 || (Math.abs(H.cx - x) < 24 && Math.abs(H.cz - z) < 24 && ++n > 1)) break;
      /* a city's poles stand on the pavement before the shops, which the layout keeps free of all else */ return n > 1 && !within(J.byhand, s.x, s.z) && T.edge(x, z).d >= 0.5 && !T.wet(x, z, 1.5) && !T.solidAt(x, z, 0.25, !s.busy);
    };
  const tall = (s: Spot) => (s.busy ? 7.3 : 5.9) + s.r * 0.9,
    top = (s: Spot) => {
      const x = s.x - X,
        z = s.z - Z,
        y = T.height(x, z) + tall(s);
      return [
        [x, y - 0.15, z],
        [x, y - 0.45, z],
      ];
    },
    wire = (a: number[], b: number[], drop: number) => T.out.wires.push(a[0], a[1], a[2], b[0], b[1], b[2], drop),
    /** More lines from pole to pole, each at its own height on either one and with its own sag, so that they cross. */
    bundle = (a: number[], b: number[], s: Spot, n: number) => {
      for (let j = 0; j < n; j++) {
        const f = (k: number) => (s.r * (17 + j * 7.3 + k * 3.1)) % 1;
        wire([a[0] + (f(0) - 0.5) * 0.5, a[1] - 0.5 - j * 0.24, a[2] + (f(1) - 0.5) * 0.5], [b[0] + (f(2) - 0.5) * 0.5, b[1] - 0.5 - ((j * 5 + 2) % n) * 0.24, b[2] + (f(3) - 0.5) * 0.5], 0.3 + f(4) * 1.1);
      }
    };
  let n = 0;
  for (const L of lines)
    for (let q = 0; q < L.length; q++) {
      const s = L[q];
      if (Math.abs(s.x - X) > IN + 1 || Math.abs(s.z - Z) > IN + 1 || owner(s.x, s.z) !== me || !ok(s)) continue;
      const on = q + 1 < L.length && ok(L[q + 1]);
      if (!on && !(q && ok(L[q - 1]))) continue; /* one pole alone makes no sense */
      const x = s.x - X,
        z = s.z - Z,
        y = T.height(x, z),
        h = tall(s),
        a = top(s),
        P: Pole = { x, z, y, h, k: s.busy ? 1 : 0, yaw: Math.atan2(s.dx, s.dz), lamp: false };
      T.cellAt(x, z).poles.push(P);
      T.box(x, y + h / 2, z, 0.12, h / 2, 0.12);
      n++;
      if (on) {
        const b = top(L[q + 1]);
        wire(a[0], b[0], 0.5 + s.r * 0.4);
        wire(a[1], b[1], 0.6 + ((s.r * 7) % 1) * 0.4);
        if (s.busy) bundle(a[0], b[0], s, 6);
      }
      if (s.busy && s.mate && ok(s.mate)) bundle(a[0], top(s.mate)[0], s, 2);
      // to one or two of the houses
      let c = 0;
      for (const H of homes) {
        if (s.busy) {
          // down to the fronts: two lines to the nearest point of each wall within 18 m, four houses at most
          if (c > 3 || H.k === 'ruined' || Math.hypot(H.cx - x, H.cz - z) > 70) continue;
          let bx = 0,
            bz = 0,
            d = 18;
          for (let e = 0; e < H.p.length; e += 2) {
            const f = (e + 2) % H.p.length,
              ex = H.p[f] - H.p[e],
              ez = H.p[f + 1] - H.p[e + 1],
              t = Math.max(0.1, Math.min(0.9, ((x - H.p[e]) * ex + (z - H.p[e + 1]) * ez) / (ex * ex + ez * ez || 1))),
              w = Math.hypot(H.p[e] + ex * t - x, H.p[e + 1] + ez * t - z);
            if (w < d) {
              d = w;
              bx = H.p[e] + ex * t;
              bz = H.p[e + 1] + ez * t;
            }
          }
          if (d >= 18) continue;
          const up = H.y + Math.min(H.h - 0.15, 3.5 + ((H.s * 29.3) % 1) * 3);
          for (let j = 0; j < 2; j++) wire([a[j][0], a[j][1] - 1 - c * 0.2, a[j][2]], [bx + (x - bx) * (0.1 / d), up - j * 0.3, bz + (z - bz) * (0.1 / d)], 0.25 + ((H.s * (7 + j)) % 1) * 0.6);
          c++;
          continue;
        }
        if (c > 1 || H.k === 'ruined' || (H.s * 13.7) % 1 < 0.4) continue;
        let bx = 0,
          bz = 0,
          d = 22;
        for (let e = 0; e < H.p.length; e += 2) {
          const w = Math.hypot(H.p[e] - x, H.p[e + 1] - z);
          if (w < d) {
            d = w;
            bx = H.p[e];
            bz = H.p[e + 1];
          }
        }
        if (d > 21) continue;
        const w = Math.hypot(H.cx - bx, H.cz - bz) || 1;
        wire(a[0], [bx + ((H.cx - bx) / w) * 0.12, H.y + H.h - 0.12, bz + ((H.cz - bz) / w) * 0.12], 0.5);
        c++;
      }
    }
  T.out.stats.poles = n;
}
/** Room for a lamp or a camera on the pavement, which is kept free before shops for the poles too. stand: x, z and how near one may come, of what stands there. */
function room(T: Town, stand: number[], x: number, z: number) {
  if (T.edge(x, z).d < 0.5 || T.wet(x, z, 1.5) || T.solidAt(x, z, 0.3, false)) return false;
  for (let q = 0; q < stand.length; q += 3) if (Math.hypot(stand[q] - x, stand[q + 1] - z) <= stand[q + 2]) return false;
  return true;
}
/** Solar lamps along the main roads of a city of tiles. dx, dz of their spots look at the road. */
function lamps(T: Town, X: number, Z: number, me: number) {
  const O = T.out,
    stand: number[] = [];
  for (const C of O.cells.values()) for (const P of C.poles) stand.push(P.x, P.z, 3);
  for (const L of lampsOf)
    for (const s of L) {
      if (Math.abs(s.x - X) > IN + 1 || Math.abs(s.z - Z) > IN + 1 || owner(s.x, s.z) !== me) continue;
      /* something stands there: a few steps along the kerb there is room */ const e = [0, 3, -3, 6, -6, 9, -9].find((e) => {
        const x = s.x - s.dz * e,
          z = s.z + s.dx * e;
        return owner(x, z) === me && !within(J.byhand, x, z) && room(T, stand, x - X, z - Z);
      });
      if (e === undefined) continue;
      const x = s.x - s.dz * e - X,
        z = s.z + s.dx * e - Z;
      stand.push(x, z, 16);
      const o = T.add('s_solar', x, z, Math.atan2(s.dx, s.dz), s.r),
        hx = x + s.dx * ARM,
        hz = z + s.dz * ARM;
      T.box(x, o.y + 3.25, z, 0.075, 3.25, 0.075);
      O.street.push(hx, o.y + HEAD, hz);
      O.night.push(hx, o.y + HEAD, hz, 0.95);
    }
}
/** Which tile builds a camera: the one its best spot lies in, 6 m from the border at least, so that no lamp of the next tile is near. */
function camPlaces(L: Spot[][]) {
  const deep = (v: number) => Math.abs(v - middleOf(tileAt(v))) < IN - 6,
    id = (s: Spot) => (deep(s.x) && deep(s.z) ? tileKey(tileAt(s.x), tileAt(s.z)) : -1);
  return L.flatMap((l) => {
    const first = l.find((s) => list.has(id(s)));
    return first ? [{ id: id(first), spots: l.filter((s) => id(s) === id(first)) }] : [];
  });
}
/** Street cameras: x, y, z and yaw of each, in the world. */
function cams(T: Town, X: number, Z: number, me: number) {
  const out: number[] = [],
    stand: number[] = [];
  for (const C of T.out.cells.values()) {
    for (const P of C.poles) stand.push(P.x, P.z, 3);
    for (const o of C.misc) stand.push(o.x, o.z, o.t === 's_solar' ? 6 : o.t === 'tent' ? 2.4 : 1.6);
  }
  for (let q = 0; q < T.trunks.length; q += 2) stand.push(T.trunks[q], T.trunks[q + 1], 1.5);
  for (const { id, spots } of camsOf) {
    const s = id === me && spots.find((s) => !within(J.byhand, s.x, s.z) && !kept(s.x, s.z) && !decks?.at(s.x, s.z, 2) && room(T, stand, s.x - X, s.z - Z));
    if (!s) continue;
    const x = s.x - X,
      z = s.z - Z,
      yaw = Math.atan2(s.dx, s.dz),
      { y } = T.add('s_cam', x, z, yaw, s.r);
    T.box(x, y + 3.35, z, 0.085, 3.35, 0.085);
    /* the box at head height, on the side away from the road */ T.box(x - s.dx * 0.16, y + 1.75, z - s.dz * 0.16, 0.15, 0.23, 0.09, yaw);
    out.push(s.x, y, s.z, yaw);
  }
  return new Float32Array(out);
}
/** What belongs to a house, a road or a garden; all else is loose: carts, mats, heaps, goods. */ const BUILT = /^(none|bridge|jui|pier|deck|foot|dalan|sarai|laundry|gatesign|teahouse|police|garage|depot|pl_|s_(solar|cam|mast|kerb|drain|door|bunting|bump)$)/;
/** The light under the lamps and before the open shops of a tile, laid on its pavements and flyovers. */
function spill(T: Town, X: number, Z: number, shops: ShopAt[], street: Float32Array, tables: number[]) {
  const R = 1.2;
  return spillShape(
    new Float32Array(shops.flatMap((u) => (u.roofed ? [] : [u.x, u.fy, u.z, u.ax, u.az, u.w, shopSeed(hoursOf(u)[1], u.s)]))),
    street,
    (x, z, y) => {
      if (decks?.on(x, z, y - 5)) return decks.floor(x, z, y) ?? T.ground(x - X, z - Z);
      /* over the kerb already before it, or the pavement would hide it */ let h = T.ground(x - X, z - Z);
      if (T.tops) for (const [a, b] of [[0, 0], [R, 0], [-R, 0], [0, R], [0, -R]]) h = Math.max(h, topAt(T.tops, x - X + a, z - Z + b) ?? h);
      return h;
    },
    0.95,
    12,
    tables,
    [3, 4, 14],
  );
}
function lay(d: TileIn) {
  const t0 = performance.now(),
    { i, k } = d,
    X = middleOf(i),
    Z = middleOf(k),
    me = tileKey(i, k),
    R = HALF + 40;
  // The town's houses come first, as it planned them without the villages. The others go by their own random number: then a yard depends on few others, and both tiles beside a border come to the same plan.
  const L = [...d.own, ...d.near].map((b, q) => {
    const [x, z] = middle(b.p),
      c = inCore(tileAt(x), tileAt(z));
    return { b, c, o: c ? q : b.s };
  });
  L.sort((a, b) => Number(b.c) - Number(a.c) || a.o - b.o || a.b.p[0] - b.b.p[0] || a.b.p[1] - b.b.p[1]);
  const T = new Town({
    h: d.h,
    res: N,
    half: HALF,
    cell: STEP,
    field: d.field,
    cliff: [],
    buildings: L.map(({ b }) => ({ ...b, p: local(b.p, 2, X, Z) })),
    walls: walls
      .filter((w) => near({ x0: Math.min(w.p[0], w.p[2]), x1: Math.max(w.p[0], w.p[2]), z0: Math.min(w.p[1], w.p[3]), z1: Math.max(w.p[1], w.p[3]) }, X, Z, R))
      .map((w) => ({ ...w, p: local(w.p, 2, X, Z) })),
    j: {
      roads: roadsAt(J.roads, boxOf, X, Z),
      rivers: riversAt(J.rivers, riverBox, X, Z),
      bridges: J.bridges.filter((b) => Math.abs(b.x - X) < R && Math.abs(b.z - Z) < R).map((b) => ({ ...b, x: b.x - X, z: b.z - Z })),
      points: [],
    },
    tile: { x: X, z: Z, roads: roadsAt(side.roads, null, X, Z), rivers: riversAt(side.rivers, null, X, Z) },
  });
  T.trunks = local(Array.from(d.trees), 2, X, Z);
  T.posts = [...lines, ...lampsOf].flatMap((l) => l.flatMap((s): [number, number][] => (Math.abs(s.x - X) < R && Math.abs(s.z - Z) < R ? [[s.x - X, s.z - Z]] : [])));
  const walk = [...layWalk(d.walk, T.ground, RISE), ...stairs(city?.commerce ? [...T.m.j.roads, ...beside(T.m.j.roads, T.ground, T.m.buildings.map((b) => b.p))] : T.m.j.roads, T.ground)];
  if (walk.length) T.tops = topsOf(walk);
  // Every thing is built by one tile: a yard with its house, all else by the spot where it stands. What the others build goes to the first cell of the grid, which is thrown away.
  const kin = new Map<House, House>(),
    mineAt = (x: number, z: number) => owner(x + X, z + Z) === me,
    town = new Set<House>(),
    mine = (H: House): boolean => {
      const q = kin.get(H);
      return q ? mine(q) : !town.has(H) && mineAt(H.cx, H.cz);
    },
    { cellAt, box, addHouse } = T,
    O = T.out,
    rim = (v: number) => Math.max(-IN + 0.1, Math.min(IN - 0.1, v)),
    own: boolean[] = [];
  const eyes: Float32Array[] = [];
  const here = (x: number, z: number) => (T.who ? mine(T.who) : mineAt(x, z));
  T.cellAt = (x, z) => (here(x, z) ? cellAt.call(T, rim(x), rim(z)) : cellAt.call(T, -2047, -2047));
  /* the places of the activities stay free */ const free = (x: number, z: number) => city.id === 'kabul' && kept(x + X, z + Z),
    add = T.add,
    gone = new Set<string>();
  T.add = (t, x, z, ...o) => {
    if (BUILT.test(t) || !free(x, z)) return add.call(T, t, x, z, ...o);
    gone.add(`${x},${z}`);
    return { t: 'none', x, z, y: T.height(x, z), yaw: 0, s: 0 };
  };
  T.box = (x, y, z, a, b, c, q) => {
    if (gone.has(`${x},${z}`)) return;
    own.push(here(x, z));
    box.call(T, x, y, z, a, b, c, q);
  };
  T.addHouse = (H, r) => {
    if (T.who) kin.set(H, T.who);
    addHouse.call(T, H, r);
  };
  T.village(
    () => {
      for (const C of O.cells.values()) C.houses.length = 0;
      for (const H of T.houses) {
        if (L[H.id].c) town.add(H);
        /* the place in the list differs from tile to tile */ H.id = Math.floor(H.s * 99991);
        T.who = H;
        T.cellAt(H.cx, H.cz).houses.push(H);
      }
      T.who = null;
      if (J.yards) T.tended = (x, z) => J.yards!.some((y) => y.roads !== 'tar' && inside(y.p, x, z));
      for (const { p } of J.byhand ?? []) if (Math.abs(p[0] - X) < R + 60 && Math.abs(p[1] - Z) < R + 60) T.keepOff(local(p, 2, X, Z));
    },
    () => {
      poles(T, X, Z, me);
      if (lampsOf.length) lamps(T, X, Z, me);
      if (camsOf.length) eyes.push(cams(T, X, Z, me));
      if (decks) {
        T.decks = decks;
        T.mine = mineAt;
        layDecks(T);
      }
    },
  );
  const id = (q: number) => {
      const b = O.boxes;
      return `${b[q]},${b[q + 1]},${b[q + 2]},${b[q + 3]}`;
    },
    foreign = new Set<string>(),
    far = new Set<number[]>(),
    dark = new Set<string>();
  own.forEach((v, q) => {
    if (!v) foreign.add(id(q * 7));
  });
  T.houses.forEach((H, q) => {
    if (mine(H)) return;
    for (const h of O.hulls.slice(H.col![1], T.houses[q + 1]?.col![1])) far.add(h);
    dark.add(`${H.cx + H.fx * 4},${H.cz + H.fz * 4}`);
  });
  for (const g of walk) {
    const x = ((g.cell & 15) + 0.5) * CS - IN,
      z = ((g.cell >> 4) + 0.5) * CS - IN;
    (cellAt.call(T, x, z).walks ??= []).push(g);
    /* a row of broken concrete stops cars; on foot one climbs over */ if (g.kind === LUMP)
      for (let q = 0; q < g.f.length; q += 2) {
        const [ax, ay, az, bx, by, bz] = [g.f[q], g.f[q + 1]].flatMap((e) => [...g.v.subarray(e * 3, e * 3 + 3)]),
          l = Math.hypot(bx - ax, bz - az);
        if (l > 0.05) T.box((ax + bx) / 2, (ay + by) / 2 + 0.3, (az + bz) / 2, l / 2, 0.3, 0.24, Math.atan2(az - bz, bx - ax));
      }
  }
  T.shops = T.shops.filter((u) => mine(u.of!));
  T.stalls = T.stalls.filter((u) => mine(u.of!));
  const shops = tileShops(T, X, Z);
  T.bays();
  O.cells.delete(0);
  T.gateways();
  const shift = (a: number[], n: number, xs: number[], zs: number[], keep?: (q: number) => boolean) => {
    const o: number[] = [];
    for (let q = 0; q < a.length; q += n) if (!keep || keep(q)) for (let e = 0; e < n; e++) o.push(a[q + e] + (xs.includes(e) ? X : zs.includes(e) ? Z : 0));
    return new Float32Array(o);
  };
  const boxes = shift(O.boxes, 7, [0], [2], (q) => !foreign.has(id(q))),
    bridge = T.m.j.bridges.map((b) => mineAt(b.x, b.z));
  const hulls = O.hulls
      .filter((h) => !far.has(h))
      .map((h) =>
        h.length === 25
          ? h.map((v, q) => (q === 24 ? v : q % 3 === 0 ? v + X : q % 3 === 2 ? v + Z : v))
          : h.map((v, q) => (q < 2 ? v : q % 2 ? v + Z : v + X)),
      ),
    ramps = O.ramps.filter((_, q) => bridge[q >> 1]).map((r) => ({ ...r, p: r.p.map((v, q) => (q % 3 === 0 ? v + X : q % 3 === 1 ? v + Z : v)) }));
  const flues: number[] = [],
    fires: number[] = [],
    doors: number[] = [],
    occ = new Uint8Array(CELLS * CELLS);
  for (const [c, C] of O.cells) {
    occ[(Math.floor(c / NC) - FIRST) * CELLS + (c % NC) - FIRST] = 1;
    houseFlues(C.houses, flues);
    siteFlues(C.misc, flues);
    siteFires(C.misc, fires);
    for (const H of C.houses) {
      const e = plan(H, T).edges[H.fe],
        q = e?.ops.find((v) => v.t === 'd');
      if (!q || H.shed || H.nodoor) continue;
      const [x, z] = Town.pt(e, (q.x0 + q.x1) / 2, 0);
      doors.push(x, q.y0, z, Math.atan2(-e.az, e.ax));
    }
  }
  for (let q = 0; q < flues.length; q += 3) {
    flues[q] += X;
    flues[q + 2] += Z;
  }
  for (let q = 0; q < fires.length; q += 4) {
    fires[q] += X;
    fires[q + 2] += Z;
  }
  towns.set(me, T);
  let houses = 0;
  for (const C of O.cells.values()) houses += C.houses.length;
  const out: LayoutOut = {
    t: 'layout',
    i,
    k,
    boxes,
    hulls,
    ramps,
    floors: shift(O.floors, 7, [0], [1], (q) => bridge[q / 7] !== false),
    wires: shift(O.wires, 7, [0, 3], [2, 5]),
    night: shift(O.night, 4, [0], [2], (q) => !dark.has(`${O.night[q]},${O.night[q + 2]}`)),
    lamps: shift(O.lamps, 3, [0], [2]),
    street: shift(O.street, 3, [0], [2]),
    doors: shift(doors, 4, [0], [2]),
    flues,
    fires,
    occ,
    stats: { ...O.stats, own: houses, ms: Math.round(performance.now() - t0) },
  };
  if (shops.length) out.shops = shops;
  const tables: number[] = [];
  for (const C of O.cells.values())
    for (const m of C.misc)
      if (m.t === 'tent') {
        tables.push(m.x + X, m.y, m.z + Z, m.yaw);
        if (city.night) m.pack = goodsNo(groupOf(m.x + X, m.z + Z));
      }
  if (out.street.length || (city.night && shops.length)) out.spill = spill(T, X, Z, city.night ? shops : [], out.street, city.night ? tables.filter((_, q) => q % 4 < 3) : []);
  if (T.tops) out.tops = T.tops;
  if (eyes[0]?.length) out.cams = eyes[0];
  if (tables.length) out.tables = new Float32Array(tables);
  if (O.halls.length) out.halls = O.halls.map((H) => ({ ...H, x: H.x + X, z: H.z + Z, door: [H.door[0] + X, H.door[1], H.door[2] + Z] }));
  post(
    out,
    [boxes, out.floors, out.wires, out.night, out.lamps, out.street, out.doors, occ, ...Object.values(out.spill ?? {})].map((a) => a.buffer as ArrayBuffer),
  );
}
const post = (d: LayoutOut | CellOut, t: Transferable[] = []) => (self as unknown as Worker).postMessage(d, t);
self.onmessage = (e: MessageEvent<In>) => {
  const d = e.data;
  if (d.t === 'drop') {
    towns.delete(tileKey(d.i, d.k));
    return;
  }
  if (d.t === 'look') {
    street.clean = d.clean;
    return;
  }
  if (d.t === 'init') {
    if (d.city) {
      use(d.city, d.j.roads);
      if (!d.city.core) bare();
    }
    /* what stands along the streets stands on the ground */ J = { ...d.j, roads: d.j.roads.filter((r) => r.dk === undefined) };
    if (J.decks) decks = new Decks(J.decks);
    side = d.edge;
    list = new Set(J.tiles.map(([i, k]) => tileKey(i, k)));
    boxOf = J.roads.map((r) => reach(r.p, 3));
    riverBox = J.rivers.map((r) => reach(r.p, 2));
    shopRoads = new Set(Object.keys(d.city?.commerce?.roads ?? {}));
    lines = chains(J.roads).flatMap(poleLine).filter((l) => l.length > 1);
    pair(lines);
    if (d.city?.lamps) lampsOf = J.roads.map(lampLine).filter((l) => l.length);
    if (d.city?.cameras) camsOf = camPlaces(camLines(J.roads));
    // walls in pieces of 6 m, so that their joints do not depend on the tile
    walls = J.walls.flatMap((w) => {
      const o: ValleyJson['walls'] = [];
      for (let q = 0; q < w.p.length - 2; q += 2) {
        const [a, b, c, e] = w.p.slice(q, q + 4),
          n = Math.max(1, Math.round(Math.hypot(c - a, e - b) / 6)),
          at = (s: number) => [a + ((c - a) * s) / n, b + ((e - b) * s) / n];
        for (let s = 0; s < n; s++) o.push({ ...w, p: [...at(s), ...at(s + 1)] });
      }
      return o;
    });
    d.port.onmessage = (q: MessageEvent<TileIn>) => lay(q.data);
    return;
  }
  const t = performance.now(),
    T = towns.get(tileKey(d.i, d.k));
  if (!T) {
    post({ t: 'cell', key: d.key, g: null, parked: [], ms: 0, gone: true });
    return;
  }
  const ex = wrap(d.i) + d.cx,
    ez = wrap(d.k) + d.cz,
    X = middleOf(d.i),
    Z = middleOf(d.k),
    { g, parked, faces } = build(m, T, d.lod, FIRST + d.cx, FIRST + d.cz, d.span, ex, ez);
  if (!g) {
    post({ t: 'cell', key: d.key, g: null, parked, ms: performance.now() - t, gone: false });
    return;
  }
  sort(g, d.lod, FIRST + d.cx, FIRST + d.cz, d.span, ex, ez, WRAP * CELLS);
  const c = g as Cut,
    b = c.parts.box;
  for (const l of [b, c.parts.wayBox ?? []])
    for (let q = 0; q < l.length; q += 3) {
      l[q] += X;
      l[q + 2] += Z;
    }
  for (let q = 0; q < parked.length; q += 6) {
    parked[q + 1] += X;
    parked[q + 3] += Z;
  }
  post(
    { t: 'cell', key: d.key, g: c, parked, faces, ms: performance.now() - t, gone: false },
    [...Object.values(g as Omit<Geo, 'box'>), ...(faces ? [faces.v] : [])]
      .filter((a) => ArrayBuffer.isView(a))
      .map((a) => (a as Uint8Array).buffer as ArrayBuffer),
  );
};
