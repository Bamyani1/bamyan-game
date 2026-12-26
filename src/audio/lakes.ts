import * as THREE from 'three';
import type { Game, LoopHandle } from '../core/types';
import type { Mixer } from './mixer';
/** What the lakes tell about themselves (world/amir): falls are x, y, z, width; all in world coordinates, changed in place. */
interface LakeSound {
  falls: number[][];
  shore(x: number, z: number): { x: number; y: number; z: number; frozen: number } | null;
  boat: { on: boolean; speed: number; x: number; y: number; z: number };
}
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** A loop at a place that may move; it glides there instead of jumping. */
export class Spot {
  private h: LoopHandle | null = null;
  private p = new THREE.Vector3();
  private q = { vol: 0, rate: 1, pos: this.p };
  private off = 0;
  constructor(
    private m: Mixer,
    private name: string,
    private ref: number,
  ) {}
  set(e: number, x: number, y: number, z: number, vol: number, rate = 1) {
    if (vol < 0.01) {
      this.q.vol *= 0.7;
      if (this.h) {
        this.h.set(this.q);
        if ((this.off += e) > 2) this.stop();
      }
      return;
    }
    this.off = 0;
    const k = Math.min(1, e * 3);
    if (!this.h) {
      this.p.set(x, y, z);
      this.q.vol = 0;
      this.h = this.m.loop(this.name, { pos: this.p, vol: 0, ref: this.ref });
    } else {
      this.p.x += (x - this.p.x) * k;
      this.p.y += (y - this.p.y) * k;
      this.p.z += (z - this.p.z) * k;
    }
    this.q.vol += (vol - this.q.vol) * k;
    this.q.rate = rate;
    this.h.set(this.q);
  }
  stop() {
    this.h?.stop(1);
    this.h = null;
    this.off = 0;
  }
}
/** Band-e Amir: water over the walls, waves at the bank, the pedal boat. */
export class Lakes {
  private a: Spot;
  private b: Spot;
  private roar: Spot;
  private wave: Spot;
  private hull: Spot;
  private turn = 0;
  private stroke = 0;
  private s: { x: number; y: number; z: number; frozen: number } | null = null;
  constructor(
    private g: Game,
    private m: Mixer,
  ) {
    this.a = new Spot(m, 'fall_near', 5);
    this.b = new Spot(m, 'fall_near', 5);
    this.roar = new Spot(m, 'fall_far', 45);
    this.wave = new Spot(m, 'lap', 5);
    this.hull = new Spot(m, 'lap', 3);
  }
  private get it() {
    return (this.g.world as unknown as { lakeSound?: LakeSound | null }).lakeSound ?? null;
  }
  /** Five times a second. */
  update(e: number, x: number, z: number, wind: number, out: number) {
    const L = this.it,
      m = this.m;
    if (!L) return;
    const F = L.falls;
    const run = 1 - (this.s?.frozen ?? 0);
    /* in deep winter the falls are ice */ let d1 = 1e9,
      d2 = 1e9,
      i1 = -1,
      i2 = -1,
      sx = 0,
      sy = 0,
      sz = 0,
      sw = 0;
    for (let i = 0; i < F.length; i++) {
      const f = F[i],
        d = Math.hypot(f[0] - x, f[2] - z);
      if (d < d1) {
        d2 = d1;
        i2 = i1;
        d1 = d;
        i1 = i;
      } else if (d < d2) {
        d2 = d;
        i2 = i;
      }
      if (d < 700) {
        const w = f[3] / (900 + d * d);
        sx += f[0] * w;
        sy += f[1] * w;
        sz += f[2] * w;
        sw += w;
      }
    }
    const fall = (q: Spot, i: number, d: number) => {
      const f = F[i];
      if (f) q.set(e, f[0], f[1], f[2], d < 120 ? (0.85 + 0.6 * clamp(f[3] / 10)) * out * run * (1 - clamp((d - 80) / 40)) : 0);
      else q.stop();
    };
    fall(this.a, i1, d1);
    fall(this.b, i2, d2);
    if (sw > 0) this.roar.set(e, sx / sw, sy / sw, sz / sw, 0.75 * out * run);
    else this.roar.stop();
    if ((this.turn ^= 1)) this.s = L.shore(x, z);
    const s = this.s,
      open = s ? 1 - s.frozen : 0,
      near = s ? Math.hypot(s.x - x, s.z - z) : 1e9;
    if (s) this.wave.set(e, s.x, s.y, s.z, near < 60 ? (0.5 + 0.7 * wind) * open * out : 0, 0.95 + 0.15 * wind);
    else this.wave.stop();
    const b = L.boat,
      v = Math.abs(b.speed);
    this.hull.set(e, b.x, b.y, b.z, b.on ? clamp(0.12 + 0.45 * v) * open : 0, 1 + 0.12 * v);
    // the wheel slaps the water about twice for each metre
    if (b.on && v > 0.15) {
      this.stroke += v * e * 1.7;
      if (this.stroke >= 1) {
        this.stroke %= 1;
        m.shot('paddle', 0.35 + 0.3 * clamp(v / 2), 0.92 + 0.08 * v, true, b.x, b.y, b.z);
      }
    }
  }
  stop() {
    for (const s of [this.a, this.b, this.roar, this.wave, this.hull]) s.stop();
    this.s = null;
  }
}
