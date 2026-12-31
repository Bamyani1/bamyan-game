// The recorded ways to bend down for something: a load up with both hands, down again, and something small with one hand.
/** Clips: a load up from the ground, and down again. */ export const LOADS = ['lift', 'lay'];
/** Something small taken up with the right hand, and with the left one. */ export const PICKS = ['pick', 'pick_l'];
/** Seconds into `lift` at which it is at his chest, and into the picks at which he stands again. */ export const LIFTED = 1.95,
  PICKED = 2.1;
/** Every tenth of a second: height of his hands, how far ahead of him, and the height of his hips. tools/characters/settle.py prints them. */
export type Row = readonly [number, number, number];
// prettier-ignore
export const UP_WITH: Row[] = [[0.81, 0.08, 0.83], [0.76, 0.14, 0.82], [0.68, 0.21, 0.8], [0.56, 0.29, 0.78], [0.42, 0.36, 0.75], [0.3, 0.42, 0.72], [0.2, 0.47, 0.68], [0.12, 0.5, 0.64], [0.07, 0.51, 0.62], [0.04, 0.52, 0.61], [0.04, 0.52, 0.61], [0.05, 0.51, 0.62], [0.08, 0.51, 0.64], [0.14, 0.52, 0.67], [0.24, 0.53, 0.71], [0.37, 0.55, 0.73], [0.54, 0.57, 0.75], [0.72, 0.58, 0.77], [0.91, 0.56, 0.8], [1.08, 0.53, 0.82], [1.22, 0.49, 0.84], [1.3, 0.44, 0.85]];
// prettier-ignore
export const DOWN_WITH: Row[] = [[1.17, 0.37, 0.84], [1.08, 0.42, 0.83], [0.93, 0.47, 0.82], [0.75, 0.5, 0.8], [0.56, 0.52, 0.78], [0.39, 0.53, 0.76], [0.26, 0.53, 0.72], [0.17, 0.53, 0.68], [0.11, 0.54, 0.65], [0.08, 0.55, 0.61], [0.07, 0.56, 0.59], [0.06, 0.56, 0.58], [0.1, 0.57, 0.6], [0.2, 0.54, 0.65], [0.33, 0.45, 0.7], [0.46, 0.34, 0.74], [0.6, 0.24, 0.78], [0.71, 0.18, 0.81], [0.79, 0.16, 0.84], [0.84, 0.16, 0.85], [0.86, 0.18, 0.86]];
// prettier-ignore
export const PICK: Row[] = [[0.84, -0.05, 0.83], [0.82, 0.08, 0.83], [0.79, 0.18, 0.82], [0.73, 0.27, 0.8], [0.64, 0.34, 0.76], [0.54, 0.4, 0.73], [0.44, 0.43, 0.69], [0.35, 0.45, 0.66], [0.29, 0.46, 0.64], [0.25, 0.47, 0.63], [0.23, 0.47, 0.63], [0.22, 0.47, 0.64], [0.21, 0.47, 0.64], [0.21, 0.47, 0.64], [0.21, 0.47, 0.64], [0.22, 0.47, 0.64], [0.24, 0.47, 0.65], [0.28, 0.47, 0.67], [0.34, 0.46, 0.7], [0.41, 0.46, 0.72], [0.49, 0.47, 0.74], [0.58, 0.48, 0.77], [0.66, 0.47, 0.81], [0.73, 0.47, 0.83]];
/** the rows at which the hands are lowest */ export const LOW = { lift: 10, lay: 11, pick: 13 };
/** he is quicker than the man of the recordings */ export const BRISK = 1.25;
export const row = (L: Row[], t: number, k: 0 | 1 | 2) => {
  const x = Math.max(0, Math.min(L.length - 1, t * 10)),
    i = Math.min(L.length - 2, x | 0);
  return L[i][k] + (L[i + 1][k] - L[i][k]) * (x - i);
};
/** Seconds into a recording at which this number comes by between two rows. */
export const when = (L: Row[], v: number, k: 0 | 2, a: number, b: number) => {
  const up = L[b][k] > L[a][k];
  if (up ? v <= L[a][k] : v >= L[a][k]) return a / 10;
  for (let i = a; i < b; i++) if (up ? L[i + 1][k] >= v : L[i + 1][k] <= v) return (i + (v - L[i][k]) / (L[i + 1][k] - L[i][k])) / 10;
  return b / 10;
};
