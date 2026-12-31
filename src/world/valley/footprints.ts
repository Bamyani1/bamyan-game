/** Is there a house here? For a city of tiles alone, whose houses are not in World.buildings: from the boxes of the light layer. */
import type { World } from '../world';
import { inside } from './byhand';
import { shutAt } from './yard';
import { middleOf, tileAt, tileKey } from './format';
const CELL = 16,
  /* the longest reach of a house over the edge of its tile */ OVER = 40,
  at = (x: number, z: number) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
/** x, z, half length, half width, cosine and sine of the turn */
interface Tile {
  b: Float32Array;
  cells: Map<number, number[]>;
}
export class Footprints {
  private tiles = new WeakMap<Int16Array, Tile>();
  constructor(private w: World) {}
  private tile(i: number, k: number): Tile | null {
    const H = this.w.light?.tiles.get(tileKey(i, k))?.houses;
    if (!H) return null;
    let t = this.tiles.get(H);
    if (t) return t;
    const n = H.length / 7,
      b = new Float32Array(n * 6),
      cells: Tile['cells'] = new Map();
    for (let e = 0; e < n; e++) {
      const q = e * 7,
        turn = (H[q + 4] / 1e4) * Math.PI * 2,
        c = Math.cos(turn),
        s = Math.sin(turn),
        x = middleOf(i) + H[q] / 16,
        z = middleOf(k) + H[q + 1] / 16,
        l = H[q + 2] / 16,
        m = H[q + 3] / 16,
        rx = Math.abs(l * c) + Math.abs(m * s) + 1,
        rz = Math.abs(l * s) + Math.abs(m * c) + 1;
      b.set([x, z, l, m, c, s], e * 6);
      for (let a = Math.floor((x - rx) / CELL); a <= Math.floor((x + rx) / CELL); a++)
        for (let d = Math.floor((z - rz) / CELL); d <= Math.floor((z + rz) / CELL); d++) {
          const o = a * 65536 + d,
            g = cells.get(o);
          if (g) g.push(e * 6);
          else cells.set(o, [e * 6]);
        }
    }
    this.tiles.set(H, (t = { b, cells }));
    return t;
  }
  /** Inside a house or closer than `pad` (1 m at most) to one. */
  has(x: number, z: number, pad = 0) {
    if (this.w.valley?.byhand?.some((o) => (!o.walk || o.holy !== undefined) && inside(o.p, x, z)) || shutAt(this.w.valley?.yards, x, z)) return true;
    const i0 = tileAt(x - OVER),
      i1 = tileAt(x + OVER),
      k0 = tileAt(z - OVER),
      k1 = tileAt(z + OVER),
      o = at(x, z);
    for (let i = i0; i <= i1; i++)
      for (let k = k0; k <= k1; k++) {
        const t = this.tile(i, k);
        for (const e of t?.cells.get(o) ?? []) {
          const b = t!.b,
            dx = x - b[e],
            dz = z - b[e + 1];
          if (Math.abs(dx * b[e + 4] + dz * b[e + 5]) < b[e + 2] + pad && Math.abs(dz * b[e + 4] - dx * b[e + 5]) < b[e + 3] + pad) return true;
        }
      }
    return false;
  }
}
