/**
 * The stone steps with planted spots on the side of Koh-e Asmai above Pul-e Artal, which the municipality built in 2024.
 * From its report (km.gov.af/?p=14910): 380 steps, 40 to 50 cm deep and 20 cm high, 17 planted spots of 20 to 80 m2 behind stone walls, with soil, saplings, flower shrubs and lawn. From its photo,
 * looked at only: rough grey stone beside boulders, red railings. The report was written while they were being built; that they are finished is taken for granted.
 * The exact place is a guess: no map has them and the open satellite pictures are older. They stand where the slope opposite the bridge takes 76 m of climb in one go past the fewest houses.
 * The first flight climbs beside the widened street, along its pavement, and has 35 steps where the slope gave 20: 395 in all. It and the first bed stand on the street's own level ground (`street`), their walls go down to it.
 * site.json: where the first landing ends (`head`; the second flight starts behind it, so its foot does not stand in the first one's way), landings (x, z, height, steps up to it), spots (corners with the ground there), boulders; measured on the ground of the tiles.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { P, V } from '../../../brick/mesh';
import type { ShrubKind } from '../../../shrub';
import site from './site.json';
export const ROUTE = site.route as [number, number, number, number][],
  SPOTS = site.spots as unknown as { y: number; p: [number, number, number][] }[],
  ROCKS = site.rocks as [number, number, number, number][],
  TREAD = 0.45,
  RISE = 0.2,
  /** half the width */ HALF = 1.2,
  MID: P = [2860, 1165];
/** Flight i: its foot, its head, one metre along it. */
export function flight(i: number) {
  const [x, z, y] = ROUTE[i],
    n = ROUTE[i + 1][3],
    [a, b] = i ? ROUTE[i + 1] : site.head,
    l = Math.hypot(a - x, b - z),
    u: P = [(a - x) / l, (b - z) / l];
  return { x, z, y, n, u, len: n * TREAD, top: [x + u[0] * n * TREAD, z + u[1] * n * TREAD] as P };
}
const LAST = ROUTE.length - 2;
/** The point `d` metres to the right of p, seen along w (x east, z south). */
const off = (p: P, w: P, d: number): P => [p[0] - w[1] * d, p[1] + w[0] * d];
/** The landing above flight i: from the head of the flight to the foot of the next, one edge on each side. Where the way turns back on itself, its outer edge (`1`) goes round a corner. */
export function landing(i: number, half = HALF): Record<1 | -1, P[]> {
  const { u, top } = flight(i),
    v = i < LAST ? flight(i + 1).u : u,
    next: P = [ROUTE[i + 1][0], ROUTE[i + 1][1]],
    edge = (e: number) => [off(top, u, e * half), off(next, v, e * half)];
  const [a, b] = edge(1),
    k = ((b[0] - a[0]) * v[1] - (b[1] - a[1]) * v[0]) / (u[0] * v[1] - u[1] * v[0]);
  return { 1: u[0] * v[0] + u[1] * v[1] < 0 ? [a, [a[0] + u[0] * k, a[1] + u[1] * k], b] : [a, b], [-1]: edge(-1) } as Record<1 | -1, P[]>;
}
/** The railing beside flight i and its landing, on one side. */
export const rails = (i: number, e: 1 | -1): [V, V][] => {
  const { x, z, y, n, u } = flight(i),
    Y = y + n * RISE,
    [a, ...more] = landing(i, HALF - 0.07)[e],
    foot = off([x, z], u, e * (HALF - 0.07)),
    at = ([p, q]: P, h: number): V => [p, h, q];
  return [[at(foot, y + RISE), at(a, Y)], ...more.map((q, k): [V, V] => [at(k ? more[k - 1] : a, Y), at(q, Y)])];
};
export const STEPS: ByHand[] = [
  ...SPOTS.map((s, i): ByHand => ({ id: `asmai green ${i}`, p: s.p.flatMap(([x, z]) => [x, z]), walk: true, trees: 1, street: !i })),
  ...ROUTE.slice(1).flatMap((_, i): ByHand[] => {
    const { x, z, y, n, u, len } = flight(i),
      at = (s: number, d: number) => [x + u[0] * s - u[1] * d, z + u[1] * s + u[0] * d],
      up = RISE / TREAD;
    const way = { walk: true, touch: true, trees: 1.5, soft: 1.5 },
      box = (a: number, b: number) => [at(a, -1.5), at(b, -1.5), at(b, 1.5), at(a, 1.5)].flat();
    if (!i) return [{ id: 'asmai steps 0', p: box(0, len + 3), ...way, street: true }];
    /* metres at its foot where the ground is left to the street */
    const low = i === 1 ? 4.5 : 0;
    /* the even landing first, or its edge would lift the ground through the flight */
    return [
      { id: `asmai landing ${i}`, p: box(len, len + 1.5), ...way, level: y + n * RISE - 0.35 },
      { id: `asmai steps ${i}`, p: box(low, len), ...way, level: y + low * up - (i === LAST ? 0.7 : 0.35), tilt: [u[0] * up, u[1] * up] },
    ];
  }),
];
/** Saplings and shrubs at x, y, z, height. */
export const SAPLINGS: [number, number, number, number][] = [],
  SHRUBS: [number, number, number, number, ShrubKind][] = [];
SPOTS.forEach(({ y, p }, i) => {
  const at = (u: number, v: number): P => [0, 1].map((k) => (p[0][k] * (1 - u) + p[3][k] * u) * (1 - v) + (p[1][k] * (1 - u) + p[2][k] * u) * v) as P,
    n = Math.max(3, Math.round(Math.hypot(p[3][0] - p[0][0], p[3][1] - p[0][1]) / 1.5));
  for (let k = 0; k < n; k++) {
    const [a, b] = at((k + 0.5) / n, k % 2 ? 0.35 : 0.68),
      [c, d] = at((k + 0.9) / (n + 0.4), k % 2 ? 0.75 : 0.25);
    if (k % 3 !== 1) SAPLINGS.push([a, y, b, 1.5 + ((i * 7 + k * 3) % 8) / 6]);
    SHRUBS.push([c, y, d, 0.45 + ((i + k * 5) % 4) / 12, (i + k) % 2 ? 'rose' : 'bush']);
  }
});
