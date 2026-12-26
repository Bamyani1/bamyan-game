/** Carts, cloths and umbrellas of the street sellers: there by day, pushed home in the evening. Costs one look at the list every half second. */
import type { Game } from '../../core/types';
import { sells } from './street/goes';
import { takenIn } from './material';
export interface Stall {
  no: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  trade: string;
  /** always the same number for the same stall, 0..1 */ s: number;
  /** on a usual day, and today */ usual: [number, number];
  hours: [number, number];
  /** not there now */ gone: boolean;
}
export class Stalls {
  list: Stall[];
  /** follows the clock; in missions every stall is there */ free = false;
  private t = 0;
  private hour = -1;
  private any = false;
  constructor(private g: Game) {
    const L = g.world.stalls?.list ?? [];
    this.list = [];
    for (let i = 0; i < L.length; i += 5) {
      const s = Math.abs(Math.sin(L[i] * 12.9898 + L[i + 2] * 78.233) * 43758.5453) % 1,
        trade = sells(L[i + 4]),
        late = /bolani|juice/.test(trade) ? 1.3 : 0,
        usual: [number, number] = [6.8 + s * 1.3, 17.7 + late + ((s * 37) % 1) * 1.1];
      this.list.push({ no: i / 5 + 1, x: L[i], y: L[i + 1], z: L[i + 2], yaw: L[i + 3], trade, s, usual, hours: usual, gone: false });
    }
  }
  /** Another day of the week, see Fronts.today. */
  today(h: (usual: [number, number], trade: string, s: number) => [number, number]) {
    for (const q of this.list) q.hours = h(q.usual, q.trade, q.s);
  }
  open(q: Stall, h = this.g.sky.time) {
    return !this.free || (h >= q.hours[0] && h < q.hours[1]);
  }
  /** Stall frame to world: x along the cart, z to the customers. */
  at(q: Stall, x: number, z: number): [number, number] {
    const c = Math.cos(q.yaw),
      s = Math.sin(q.yaw);
    return [q.x + c * x + s * z, q.z - s * x + c * z];
  }
  private set(q: Stall, gone: boolean) {
    q.gone = gone;
    (takenIn.image.data as Float32Array)[(1024 + q.no) * 4] = gone ? 1 : 0;
    takenIn.needsUpdate = true;
    this.g.world.stalls!.show(q.no, !gone);
  }
  /** Not in the picture, or too far to notice. */
  private unseen(q: Stall) {
    const c = this.g.camera,
      x = q.x - c.position.x,
      z = q.z - c.position.z,
      d = Math.hypot(x, z);
    if (d > 110) return true;
    const e = c.matrixWorld.elements,
      l = Math.hypot(e[8], e[10]) || 1,
      ahead = (-e[8] * x - e[10] * z) / l;
    return ahead < -1.6 || (d > 8 && ahead / d < 0.1);
  }
  /** Nobody may stand where a cart comes back. */
  private clear(q: Stall) {
    const P = this.g.player.position;
    return typeof P?.x !== 'number' || Math.hypot(P.x - q.x, P.z - q.z) > 2.5;
  }
  now() {
    this.t = 0;
    this.hour = -1;
  }
  update(dt: number) {
    if ((this.t -= dt) > 0 || (!this.free && !this.any)) return;
    this.t = 0.5;
    const h = this.g.sky.time,
      jump = this.hour < 0 || Math.abs(h - this.hour) > 0.2;
    this.hour = h;
    this.any = false;
    for (const q of this.list) {
      const gone = !this.open(q, h);
      if (gone !== q.gone && (jump || this.unseen(q)) && (gone || this.clear(q))) this.set(q, gone);
      if (q.gone) this.any = true;
    }
  }
  /** A mission begins: all there at once. */
  reset() {
    this.free = false;
    for (const q of this.list) if (q.gone) this.set(q, false);
    this.any = false;
    this.hour = -1;
  }
}
