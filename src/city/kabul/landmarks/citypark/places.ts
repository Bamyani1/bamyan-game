/** Named places of the park, and the ways people take through it: points on the paving that nothing stands on, and straight pieces between them. In the park's axes. */
import { AWNINGS, BEDS, BENCHES, CAROUSEL, CUPS, HALL, HOUSES, KIOSKS, LAMPS, LAWN, PLANE, POND, SLABS, STAIR, SWING, TOWER, WHEEL, type P } from './plan';
import { DESK, PORTALS, tablesOf } from './yard';
/** id, s, o, heading (0: to the river), height where it is not the ground */
export const PLACES: [string, number, number, number, number?][] = [
  ['citypark_gate', 148.6, -9.5, 0],
  ['citypark', 181, 24, -2.5],
  ['citypark_wheel', 256.4, 27.6, 0.3],
  ['citypark_cars', DESK.s - 1.6, DESK.o - 1.4, Math.PI / 2],
  ['citypark_cabin', STAIR.top - 0.6, STAIR.o0 - 0.2, Math.PI, PLANE.y + PLANE.floor],
];
/** what people stop to look at: where they stand, where they look */
export const VIEWS: { at: P; to: P; up: number }[] = [
  { at: [179, 14.5], to: [168, -1], up: 7 },
  { at: [188, 19], to: [178, -2], up: 7 },
  { at: [150.5, 11.5], to: [159, -2], up: 7 },
  { at: [157, 17], to: [150.7, 21.6], up: 2 },
  { at: [158.4, 24], to: [150.7, 21.6], up: 2 },
  { at: [176.5, 19.7], to: [171, 15.4], up: 1 },
  { at: [178, 15], to: [171, 15.4], up: 1 },
  { at: [238, 29.4], to: [241.5, 34.2], up: 18 },
  { at: [252, 32.6], to: [260, 12.5], up: 12 },
  { at: [267.3, 26], to: [260, 12.5], up: 12 },
  { at: [271, 15.4], to: [262, 12.5], up: 12 },
  { at: [251.5, 5], to: [260, 12.5], up: 12 },
  { at: [263, 32.2], to: [271.3, 38], up: 4 },
  { at: [281, 34], to: [290, 42], up: 1.2 },
  { at: [281.3, 30], to: [271.3, 38], up: 4 },
  { at: [165.4, 23], to: [165.4, 26.6], up: 1.4 },
  { at: [139, -0.1], to: [138.4, -2.6], up: 1.4 },
  { at: [236.4, 5], to: [236, 20], up: 1 },
  { at: [224, 20], to: [224, 40], up: 3 },
  { at: [71, 9.7], to: [72.3, 3.4], up: 1 },
  { at: [212, 32.6], to: [212, 60], up: -3 },
  { at: [190, 32], to: [190, 60], up: -3 },
  { at: [294, 12], to: [300, 12], up: 1.5 },
];
const box = (s: number, o: number, a: number, b: number, c: number, d: number, r: number) => s > a - r && s < b + r && o > c - r && o < d + r,
  disc = (s: number, o: number, c: { s: number; o: number; r: number }, r: number) => (c.s - s) ** 2 + (c.o - o) ** 2 < (c.r + r) ** 2;
const TABLES = AWNINGS.flatMap((a) => tablesOf(a as unknown as number[]));
/** Nothing stands within r of this place. */
export const clear = (s: number, o: number, r = 0.45) =>
  !BEDS.some((b) => box(s, o, b[0][0], b[2][0], b[0][1], b[2][1], r + 0.2)) &&
  !HOUSES.some((h) => box(s, o, h.s[0], h.s[1], h.o[0], h.o[1], r + 0.1)) &&
  !KIOSKS.some(([a, b, w]) => disc(s, o, { s: a, o: b, r: w * 1.45 }, r)) &&
  !disc(s, o, { ...CAROUSEL, r: 6.3 }, r) &&
  !disc(s, o, { ...CUPS, r: 5.5 }, r) &&
  !disc(s, o, { ...SWING, r: 8.3 }, r) &&
  !disc(s, o, { ...LAWN, r: LAWN.r + 0.3 }, r) &&
  !disc(s, o, POND, r + 0.2) &&
  !box(s, o, TOWER.s - 3.4, TOWER.s + 3.4, TOWER.o - 3.2, TOWER.o + 3.2, r) &&
  !box(s, o, ...WHEEL.pad, r) &&
  !box(s, o, HALL.s0 - 0.8, HALL.s1, HALL.o0, HALL.o1, r) &&
  !box(s, o, DESK.s - 0.3, DESK.s + 0.3, DESK.o - 0.8, DESK.o + 0.8, r) &&
  !box(s, o, STAIR.s0 - 1.6, STAIR.top, STAIR.o0, STAIR.o0 + 3.3, r) &&
  !BENCHES.some(([a, b]) => disc(s, o, { s: a, o: b, r: 0.6 }, r)) &&
  !LAMPS.some(([a, b]) => disc(s, o, { s: a, o: b, r: 0.15 }, r)) &&
  !TABLES.some(([a, b]) => disc(s, o, { s: a, o: b, r: 1 }, r)) &&
  ![8.4, 12.8, 17, 21.5, 25.3, 29.6].some((t) => [-1.25, 1.25].some((w) => disc(s, o, { s: PLANE.s + t, o: PLANE.o + w, r: 0.6 }, r)));
const RINGS = SLABS.map((p) => ({ p, way: Math.sign(p.reduce((a, [x, y], i) => a + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0)) })),
  paved = (s: number, o: number) => RINGS.some(({ p, way }) => p.every(([a, b], i) => way * ((p[(i + 1) % p.length][0] - a) * (o - b) - (p[(i + 1) % p.length][1] - b) * (s - a)) > -0.02));
export const open = (a: P, b: P, r = 0.35) => {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.4);
  for (let i = 0; i <= n; i++) {
    const s = a[0] + ((b[0] - a[0]) * i) / n,
      o = a[1] + ((b[1] - a[1]) * i) / n;
    if (!paved(s, o) || !clear(s, o, r)) return false;
  }
  return true;
};
/** just inside each gate */ const DOORS = PORTALS.map(({ at, in: u }): P => [at[0] + u[0] * 1.2, at[1] + u[1] * 1.2]);
export const GATE_OUT = PORTALS.map(({ at, in: u }): P => [at[0] - u[0] * 2.6, at[1] - u[1] * 2.6]);
/** The net of ways; made when somebody first asks. */
export class Ways {
  nodes: P[] = [];
  private next: number[][];
  /** the nodes of the gates and of the views */ gates: number[] = [];
  views: number[] = [];
  constructor() {
    const N = this.nodes;
    DOORS.forEach((d) => this.gates.push(N.push(d) - 1));
    VIEWS.forEach((v) => this.views.push(N.push(v.at) - 1));
    for (let s = 2; s < 304; s += 3.5) for (let o = -5; o < 37; o += 1.7) if (paved(s, o) && clear(s, o, 0.6)) N.push([s, o]);
    this.next = N.map(() => []);
    for (let i = 0; i < N.length; i++)
      for (let j = i + 1; j < N.length; j++)
        if (Math.hypot(N[i][0] - N[j][0], N[i][1] - N[j][1]) < (i < DOORS.length + VIEWS.length ? 7.5 : 5.6) && open(N[i], N[j])) {
          this.next[i].push(j);
          this.next[j].push(i);
        }
  }
  near(s: number, o: number) {
    let b = 0,
      d = 1e9;
    this.nodes.forEach(([a, c], i) => {
      const q = Math.hypot(a - s, c - o);
      if (q < d && this.next[i].length) (d = q), (b = i);
    });
    return b;
  }
  /** Corners from one node to another, the last one last; null: no way. */
  path(a: number, b: number): P[] | null {
    const N = this.nodes,
      cost = new Map([[a, 0]]),
      from = new Map<number, number>(),
      todo = new Set([a]),
      far = (i: number) => Math.hypot(N[i][0] - N[b][0], N[i][1] - N[b][1]);
    while (todo.size) {
      let i = -1,
        best = 1e9;
      for (const q of todo) {
        const c = cost.get(q)! + far(q);
        if (c < best) (best = c), (i = q);
      }
      if (i === b) break;
      todo.delete(i);
      for (const j of this.next[i]) {
        const c = cost.get(i)! + Math.hypot(N[i][0] - N[j][0], N[i][1] - N[j][1]);
        if (c < (cost.get(j) ?? 1e9)) {
          cost.set(j, c);
          from.set(j, i);
          todo.add(j);
        }
      }
    }
    if (a !== b && !from.has(b)) return null;
    const l = [b];
    while (l[0] !== a) l.unshift(from.get(l[0])!);
    /* straight on where nothing stands between */ const out: P[] = [];
    for (let i = 0; i < l.length - 1; ) {
      let j = Math.min(l.length - 1, i + 6);
      while (j > i + 1 && !open(N[l[i]], N[l[j]], 0.5)) j--;
      out.push(N[l[j]]);
      i = j;
    }
    return out;
  }
}
