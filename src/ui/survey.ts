/** The colours of the ground on the survey map: hand-shaded relief, fields by crop, trees. Pure: the workers use it too. */
const GROUND = [226, 209, 178],
  FIELD = [
    [178, 190, 128],
    [150, 176, 108],
    [222, 198, 116],
    [138, 172, 104],
    [198, 168, 130],
    [156, 172, 108],
  ];
/** Writes one dot at d[o]. dx, dz: rise over two steps of `st` metres; crop: -1 where there is no field; edge: metres to the edge of the plot; wood: 0..1 trees. */
export function survey(d: Uint8ClampedArray, o: number, dx: number, dz: number, st: number, crop: number, edge: number, wood: number) {
  let q = GROUND,
    s = 1 - ((dx * 0.55 + dz * 0.75) / (st * 2)) * 0.6;
  s = s < 1 ? 1 - (1 - s) / (1 + (1 - s) * 1.2) : s;
  if (crop >= 0) {
    q = FIELD[crop] ?? FIELD[0];
    if (edge < 1.6) s *= 0.86;
  }
  const t = Math.min(0.85, (Math.hypot(dx, dz) / (2 * st)) * 0.8),
    u = 1 - t,
    g = wood;
  s = Math.max(0.5, Math.min(1.12, s));
  d[o] = ((q[0] * u + 196 * t) * (1 - g) + 104 * g) * s;
  d[o + 1] = ((q[1] * u + 152 * t) * (1 - g) + 142 * g) * s;
  d[o + 2] = ((q[2] * u + 108 * t) * (1 - g) + 78 * g) * s;
  d[o + 3] = 255;
}
