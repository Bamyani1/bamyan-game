/** Where the map ends. Full ground lies in the town and in the valley tiles. 350 m before the last of it, 150 m at the lakes, the game slows the player down and holds him, so that nobody stands at the edge or falls off it. */
import type { Game } from '../core/types';
import { AREA } from '../core/testers';
import { here } from '../city';
import type { City } from '../city/types';
import { NORTH } from './amir/data';
import { edgeOf, inCore, TILE, tileAt, tileKey } from './valley/format';
/** Also in tools/geo/valley_lib.py. At the lakes the road to Bamyan leaves the map 190 m from the edge, and the cliffs around hide what is beyond. */
const STAY = 350,
  LAKES = 150;
export class End {
  /** Tiles with a neighbour that has no ground. */ private rim = new Set<number>();
  private land: Set<number>;
  /** Game time when the player was last held back, and when he was last told why. */ held = -9;
  private told = -99;
  /** Nearer than the end of the map: only the version for testers has it, in free play. */ yard: typeof AREA | null = null;
  /** most: metres kept from the end, where a city names its own */
  constructor(
    tiles: [number, number, ...number[]][],
    private most = STAY,
    private nearer: City['nearer'] = undefined,
  ) {
    const town = inCore(0, 0) ? Array.from({ length: 16 }, (_, q): [number, number] => [q & 3, q >> 2]) : [];
    this.land = new Set(tiles.map(([i, k]) => tileKey(i, k)));
    for (const [i, k] of town) this.land.add(tileKey(i, k));
    for (const [i, k] of [...tiles, ...town]) for (let q = 0; q < 9; q++) if (!this.on(i - 1 + (q % 3), k - 1 + ((q / 3) | 0))) this.rim.add(tileKey(i, k));
  }
  private stay(x: number, z: number) {
    for (const b of this.nearer ?? []) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) return b.margin;
    return z > NORTH ? LAKES : this.most;
  }
  private on(i: number, k: number) {
    return inCore(i, k) || this.land.has(tileKey(i, k));
  }
  /** Calls f with every bare square around the spot: its distance and the direction to it. */
  private bare(x: number, z: number, f: (d: number, nx: number, nz: number) => void) {
    const a = tileAt(x),
      b = tileAt(z);
    if (this.on(a, b) && !this.rim.has(tileKey(a, b))) return;
    for (let k = b - 1; k <= b + 1; k++)
      for (let i = a - 1; i <= a + 1; i++) {
        if (this.on(i, k)) continue;
        const x0 = edgeOf(i),
          z0 = edgeOf(k),
          dx = Math.max(x0, Math.min(x0 + TILE, x)) - x,
          dz = Math.max(z0, Math.min(z0 + TILE, z)) - z,
          d = Math.hypot(dx, dz);
        f(d, d ? dx / d : 0, d ? dz / d : 0);
      }
  }
  /** Calls f with each side of the yard: the way still left to it, and its direction. */
  private sides(x: number, z: number, f: (d: number, nx: number, nz: number) => void) {
    const y = this.yard;
    if (!y) return;
    f(y.x1 - x, 1, 0);
    f(x - y.x0, -1, 0);
    f(y.z1 - z, 0, 1);
    f(z - y.z0, 0, -1);
  }
  /** Metres a player can still go from here before he is held; less than nothing beyond that line. Counted up to about 700. */
  room(x: number, z: number) {
    let m = TILE;
    this.bare(x, z, (d) => {
      if (d < m) m = d;
    });
    m -= this.stay(x, z);
    this.sides(x, z, (d) => (m = Math.min(m, d)));
    return m;
  }
  /** The nearest spot to this one that a player can reach. */
  near(x: number, z: number): [number, number] {
    if (this.room(x, z) > 5) return [x, z];
    for (let r = 25; r < 9000; r += 25)
      for (let q = 0, n = Math.min(72, 12 + r / 25); q < n; q++) {
        const a = (q / n) * Math.PI * 2,
          u = x + Math.sin(a) * r,
          w = z + Math.cos(a) * r;
        if (this.room(u, w) > 5) return [u, w];
      }
    return [x, z];
  }
  /** Takes from the speed v of the player what would carry him over the line: less and less the nearer he is, as if he braked with `brake` m/s². True when something was taken. */
  hold(g: Game, x: number, z: number, v: { x: number; z: number }, brake: number) {
    let took = false;
    const slow = (d: number, nx: number, nz: number) => {
      const out = v.x * nx + v.z * nz,
        can = Math.sqrt(2 * brake * Math.max(0, d));
      if (out <= can) return false;
      v.x -= nx * (out - can);
      v.z -= nz * (out - can);
      return (took = true);
    };
    this.bare(x, z, (d, nx, nz) => slow(d - this.stay(x, z), nx, nz));
    let yard = false;
    this.sides(x, z, (d, nx, nz) => (yard = slow(d, nx, nz) || yard));
    if (took) {
      this.held = g.time;
      if (g.time - this.told > 20) {
        this.told = g.time;
        if (yard) return g.ui.toast(['The free part ends here'], ['The bazaar and the cliff are open to you. Turn back.']), took;
        g.ui.toast(
          ['The map ends here', 'نقشه اینجا خلاص می‌شود'],
          [`The ${here.core ? 'valley' : 'city'} goes on, but the game doesn't. Turn back.`, 'دره پیش می‌رود، بازی نی. پس بگرد.'],
        );
      }
    }
    return took;
  }
}
