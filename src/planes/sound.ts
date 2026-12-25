import type { Game, LoopHandle } from '../core/types';
import type { Flight } from './flight';
const ss = (x: number, a: number, b: number) => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** Engine, rushing air and the reed that warns of a stall, for the plane one sits in. Three recordings of propellers fade into each other with the turns; from the seat another one takes over. */
export class Engine {
  private on: Record<string, LoopHandle> = {};
  private quiet = true;
  private seat = 0;
  constructor(private g: Game) {}
  start(p: { f: Flight }) {
    this.quiet = false;
    this.g.audio.play('plane_start', { pos: p.f.p, vol: 0.9, ref: 12 });
  }
  stop(fade = 1.2) {
    this.quiet = true;
    for (const k in this.on) this.on[k].stop(fade);
    this.on = {};
  }
  private put(name: string, vol: number, rate = 1) {
    const h = this.on[name];
    if (vol < 0.01 && !h) return;
    if (h) h.set({ vol, rate });
    else this.on[name] = this.g.audio.loop(name, { vol, rate });
  }
  update(dt: number, p: { f: Flight; body: { rps: number } } | null, inside: boolean) {
    if (!p || this.quiet) return;
    const f = p.f,
      r = p.body.rps * 60,
      out = 1 - 0.72 * (this.seat += ((inside ? 1 : 0) - this.seat) * Math.min(1, dt * 8)),
      V = f.air,
      full = 0.72 + 0.28 * f.throttle,
      up = ss(r, 250, 640);
    this.put('plane_idle', 0.8 * up * (1 - ss(r, 800, 1080)) * out, r / 720);
    this.put('plane_low', 0.8 * ss(r, 800, 1080) * (1 - ss(r, 1450, 1950)) * out, r / 1170);
    this.put('plane_run', 0.9 * ss(r, 1450, 1950) * full * out, r / 2275);
    this.put('plane_in', 0.85 * ss(r, 800, 1900) * full * this.seat, 0.35 + (0.65 * r) / 2350);
    this.put('wind_high', Math.min(0.9, (V / 62) ** 2 * (0.75 - 0.35 * this.seat)), 0.85 + V / 160);
    this.put('plane_horn', 0.5 * ss(f.warn, 0.3, 0.8) * (f.rolling ? 0 : 1), 0.97 + 0.05 * f.warn);
  }
}
