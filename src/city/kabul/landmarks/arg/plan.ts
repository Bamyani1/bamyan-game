/** The Arg of Kabul: where its walls, towers and gates stand, in the city's metres. Lines and circles are those of the open map (ways 1337110271, 570273634, 93807814, 1494767316, 1494767346); heights are measured on two photos of 2013 (2.5 m or so off at most). Pure: the city's list and the worker use it. */
import type { ByHand } from '../../../../world/valley/byhand';
import type { P } from '../../../brick/mesh';
/** Straight walls against the clock, first point and last; ground at both ends. */
export const WALLS: { id: 'north' | 'west' | 'south' | 'east'; a: P; b: P; g: [number, number] }[] = [
  { id: 'north', a: [4522.1, -53.8], b: [4427.3, -102.8], g: [8, 9.3] },
  { id: 'north', a: [4410.8, -112], b: [4319, -159.6], g: [9.7, 9.6] },
  { id: 'west', a: [4291.9, -150], b: [4244.9, -63.5], g: [9.4, 9.9] },
  { id: 'west', a: [4229.2, -35.4], b: [4179.9, 51], g: [9.8, 9.3] },
  { id: 'south', a: [4188.1, 81], b: [4277.7, 128.9], g: [9.7, 10.4] },
  { id: 'south', a: [4305.6, 143.4], b: [4391.1, 188.5], g: [10.3, 10] },
  { id: 'east', a: [4419.1, 183.5], b: [4465.5, 97.8], g: [9.6, 8.9] },
  { id: 'east', a: [4485.9, 61.7], b: [4530.8, -21.8], g: [9.1, 8.1] },
];
/** Round towers on a paved bank. bare: the old entrances in the south and west wall have lost their roofs. */
export const TOWERS: { id: 'north' | 'west' | 'south' | 'east'; c: P; g: number; bare?: boolean }[] = [
  { id: 'north', c: [4530.3, -38.9], g: 8 },
  { id: 'west', c: [4302.4, -163.4], g: 9.2 },
  { id: 'west', c: [4177.3, 67.8], g: 9.3 },
  { id: 'south', c: [4406.8, 195.3], g: 9.8 },
  { id: 'south', c: [4294.7, 130.1], g: 10.3, bare: true },
  /* a ruin on the pictures of 2022 */ { id: 'west', c: [4239, -48.4], g: 9.7, bare: true },
];
/** Plain round bastions as high as the wall: middle, and the ends of their arcs. */
export const BASTIONS: { id: 'north'; c: P; r: number; a: P; b: P; g: number }[] = [
  { id: 'north', c: [4419.2, -107.6], r: 9.5, a: [4427.3, -102.8], b: [4410.8, -112], g: 9.4 },
];
export const FOOT = 17.1,
  DRUM = 9,
  THICK = 1.8;
/** A gate's own axes: s to the right as seen from outside, d out of the gate. */
export interface Axes {
  c: P;
  u: P;
  n: P;
}
const axes = (x: number, z: number): Axes => ({ c: [x, z], u: [0.492, -0.8706], n: [0.8706, 0.492] });
export const GATE = axes(4470.3, 75.75),
  OUTER = axes(4549.9, 118.4);
export const at = (A: Axes, s: number, d: number): P => [A.c[0] + A.u[0] * s + A.n[0] * d, A.c[1] + A.u[1] * s + A.n[1] * d];
/** The round fronts beside the clock tower: middle (s, d) and radius. */
export const LOBE = { s: 13, d: 0, r: 10.3 };
const poly = (A: Axes, l: P[]) => l.flatMap(([s, d]) => at(A, s, d));
const disc = ([x, z]: P, r: number) =>
  Array.from({ length: 24 }, (_, i) => [x + Math.sin((i * Math.PI) / 12) * r, z + Math.cos((i * Math.PI) / 12) * r]).flat();
/** What the map's own houses and walls have to leave free. */
export const ARG: ByHand[] = [
  ...WALLS.map(({ a, b }, i) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      x = (b[0] - a[0]) / l,
      z = (b[1] - a[1]) / l,
      q = (p: P, e: number) => [p[0] - z * e, p[1] + x * e];
    return { id: `arg_wall_${i}`, p: [...q(a, 0.5), ...q(b, 0.5), ...q(b, -THICK - 0.1), ...q(a, -THICK - 0.1)] };
  }),
  ...TOWERS.map((t, i) => ({ id: `arg_tower_${i}`, p: disc(t.c, FOOT + (t.bare ? 2.4 : 0.3)) })),
  /* the outer side only: houses stand against the inner one */
  ...BASTIONS.map((t, i) => {
    const l = Math.hypot(t.b[0] - t.a[0], t.b[1] - t.a[1]),
      x = (t.b[0] - t.a[0]) / l,
      z = (t.b[1] - t.a[1]) / l,
      arc = Array.from({ length: 13 }, (_, q) => {
        const g = (Math.PI * q) / 12;
        return [t.c[0] - (x * Math.cos(g) + z * Math.sin(g)) * (t.r + 0.4), t.c[1] - (z * Math.cos(g) - x * Math.sin(g)) * (t.r + 0.4)];
      });
    return { id: `arg_bastion_${i}`, p: arc.flat() };
  }),
  {
    id: 'arg_gate',
    p: poly(GATE, [
      [-24.3, -26],
      [22.8, -26],
      [23.4, 3],
      [19.5, 8.5],
      [13, 11],
      [6, 9],
      [-6, 9],
      [-13, 11],
      [-19.5, 8.5],
      [-23.9, 3],
    ]),
  },
  {
    id: 'arg_outer_north',
    p: poly(OUTER, [
      [6.4, -4.8],
      [16, -4.8],
      [36.3, -3],
      [36.3, 22.8],
      [26.4, 22.8],
      [26.4, 6.6],
      [6.4, 6.2],
    ]),
  },
  /* the open map has one more house here; the pictures of 2013 and 2022 show grass */
  {
    id: 'arg_outer_lawn',
    walk: true,
    p: poly(OUTER, [
      [36.4, -11],
      [43.5, -11],
      [43.5, 14.5],
      [36.4, 14.5],
    ]),
  },
  {
    id: 'arg_outer_south',
    p: poly(OUTER, [
      [-6.4, 6.2],
      [-27.6, 5],
      [-27.6, 19.2],
      [-36.6, 19.2],
      [-36.6, -7.4],
      [-27, -7.4],
      [-14.5, -4.9],
      [-6.4, -4.9],
    ]),
  },
];
