/** Daylight in rooms: the openings are handed to the mesh builder, which gives every corner of walls and furniture its share. The shader scales it with the light outside. */
import type { Daylight, MB } from '../mb';
/** An opening in a wall: x and y of its middle, z of the wall, width and height, and the way in (local x, z). */
export type Open = [x: number, y: number, z: number, w: number, h: number, ix: number, iz: number];
/** area: walls, floor and ceiling of the room in square metres. weak: part of the light that comes in, for a doorway to another room. */
export function daylight(m: MB, list: Open[], area: number, weak = 1): Daylight {
  const f = m.f,
    w: number[] = [];
  let A = 0;
  for (const [x, y, z, l, h, ix, iz] of list) {
    const n = Math.hypot(ix, iz) || 1,
      s = Math.sqrt(weak),
      a = ix / n,
      b = iz / n,
      hx = (-b * l * s) / 2,
      hz = (a * l * s) / 2;
    A += l * h * weak;
    w.push(
      f[0] + f[3] * x + f[6] * y + f[9] * z,
      f[1] + f[4] * x + f[7] * y + f[10] * z,
      f[2] + f[5] * x + f[8] * y + f[11] * z,
      f[3] * hx + f[9] * hz,
      f[5] * hx + f[11] * hz,
      (h * s) / 2,
      f[3] * a + f[9] * b,
      f[5] * a + f[11] * b,
    );
  }
  return { w, base: 0.004 + (A / Math.max(10, area)) * 0.55 };
}
