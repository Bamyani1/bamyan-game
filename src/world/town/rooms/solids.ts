/** What stands in the way in the rooms of tea houses: x0, z0, x1, z1, height. Same frame and same places as in tearoom.ts; a file of its own because the layout needs it first. */
export const TABLES = (w: number) => [1.0, w - 4.6];
export const teaSolids = (w: number, pipe?: number): [number, number, number, number, number][] => [
  ...TABLES(w).flatMap(
    (x) =>
      [
        [x, -1.68, x + 1.7, -1.02, 0.71],
        [x + 0.05, -2.07, x + 1.65, -1.75, 0.45],
        [x + 0.05, -0.95, x + 1.65, -0.63, 0.45],
      ] as [number, number, number, number, number][],
  ),
  ...(pipe ? [[pipe - 0.22, -3.12, pipe + 0.22, -2.68, 1] as [number, number, number, number, number]] : []),
];
