import type { Game } from '../core/types';
import { Spot } from './lakes';
import type { Mixer } from './mixer';
/** Small things that move near the player, kept by the world and changed in place: size is square metres of cloth or metres of width of a channel. */
interface Stir {
  kind: 'cloth' | 'water' | 'kite';
  x: number;
  y: number;
  z: number;
  size: number;
}
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Cloth flaps in gusts, a channel runs beside the path, a kite hums on its line. Only the nearest of each is heard. */
export class Stirring {
  private water: Spot;
  private kite: Spot;
  private wait = 1;
  private busy = false;
  private near: Record<Stir['kind'], Stir | null> = { cloth: null, water: null, kite: null };
  constructor(
    private g: Game,
    private m: Mixer,
  ) {
    this.water = new Spot(m, 'ditch', 3);
    this.kite = new Spot(m, 'kite', 5);
  }
  /** `ditch`: a field ditch already sounds here. `out` is 1 in the open and small in a room. */
  update(e: number, x: number, y: number, z: number, wind: number, out: number, ditch: boolean) {
    const L = (this.g.world as unknown as { stirring?: Stir[] }).stirring,
      N = this.near;
    if (!L?.length) {
      if (this.busy) this.stop();
      return;
    }
    this.busy = true;
    N.cloth = N.water = N.kite = null;
    const D = { cloth: 16, water: 30, kite: 60 };
    for (const s of L) {
      const d = Math.hypot(s.x - x, s.y - y, s.z - z);
      if (d < D[s.kind]) {
        D[s.kind] = d;
        N[s.kind] = s;
      }
    }
    const w = N.water as Stir | null;
    if (w) this.water.set(e, w.x, w.y, w.z, ditch ? 0 : clamp(0.5 + w.size * 0.4, 0.5, 1) * clamp((30 - D.water) / 10) * out, 1);
    else this.water.stop();
    const k = N.kite as Stir | null;
    if (k) this.kite.set(e, k.x, k.y, k.z, clamp(wind * 1.5) * clamp((60 - D.kite) / 20) * out, 0.95 + 0.1 * wind);
    else this.kite.stop();
    // cloth is still in light air; the harder it blows the more often it flaps, big pieces lower and louder
    const c = N.cloth as Stir | null;
    if ((this.wait -= e) > 0) return;
    this.wait = (0.7 + Math.random() * 2.6) / (0.35 + wind);
    if (!c || wind < 0.22) return;
    const big = clamp(c.size / 8);
    this.m.shot('cloth', clamp((wind - 0.1) * 1.6) * (0.8 + 0.7 * big) * out, 0.98 - 0.3 * big + Math.random() * 0.12, true, c.x, c.y, c.z, 5);
  }
  stop() {
    this.water.stop();
    this.kite.stop();
    this.busy = false;
  }
}
