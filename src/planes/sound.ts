import type { Game, LoopHandle } from '../core/types'; import type { Flight } from './flight';
/** Engine, wind and stall horn of the plane one sits in. */
export class Engine {
  private on: Record<string, LoopHandle> = {}; constructor(private g: Game) {}
  start(_p: { f: Flight }) { this.g.audio.play('starter', { pos: _p.f.p }); }
  stop(fade = 0.8) { for (const k in this.on) this.on[k].stop(fade); this.on = {}; }
  update(_dt: number, _p: { f: Flight; body: { rps: number } } | null, _inside: boolean) {}
}
