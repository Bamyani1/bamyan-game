import type { WeatherKind } from '../types';
/** Where each weather goes. cover, tall, cirrus: clouds; storm: how much the clouds close over the sun; haze: thickness of the air. */
export interface Air { cover: number; tall: number; cirrus: number; rain: number; wind: number; dust: number; storm: number; haze: number }
const T: Record<WeatherKind, Air> = {
  clear: { cover: 0.12, tall: 0.35, cirrus: 0.5, rain: 0, wind: 0.2, dust: 0.05, storm: 0, haze: 0.85 },
  fair: { cover: 0.42, tall: 0.6, cirrus: 0.45, rain: 0, wind: 0.28, dust: 0.08, storm: 0, haze: 1 },
  windy: { cover: 0.2, tall: 0.4, cirrus: 0.7, rain: 0, wind: 0.85, dust: 0.75, storm: 0, haze: 1.3 },
  shower: { cover: 0.74, tall: 1, cirrus: 0.6, rain: 0.85, wind: 0.5, dust: 0, storm: 1, haze: 1.6 },
  fresh: { cover: 0.4, tall: 0.75, cirrus: 0.35, rain: 0, wind: 0.22, dust: 0, storm: 0, haze: 0.55 },
};
const KEYS = Object.keys(T.clear) as (keyof Air)[];
/** Picks the weather in free roam and moves every number smoothly. Real seconds, so a fast clock does not make it jump. */
export class WeatherClock {
  kind: WeatherKind = 'fair'; now: Air = { ...T.fair }; wet = 0; /** 1 just after rain, for the rainbow */ after = 0; /** false in missions: dry and calm */ roam = false; private left = 200; private pace = 40; private forced = false; private last: WeatherKind = 'fair';
  set(k: WeatherKind | null, secs = 30) { this.forced = !!k; if (k) this.go(k, secs, 1e9); else this.left = 60; }
  private go(k: WeatherKind, pace: number, left: number) { this.last = this.kind; this.kind = k; this.pace = Math.max(0.2, pace); this.left = left; }
  /** Jumps to the end of the change, for pictures. */
  finish() { this.now = { ...T[this.kind] }; this.wet = this.kind === 'shower' ? 1 : this.kind === 'fresh' ? 0.8 : 0; this.after = this.kind === 'fresh' ? 1 : 0; }
  update(dt: number, hour: number) {
    if (!this.forced) {
      if (!this.roam) { if (this.kind !== 'fair' || this.pace > 9) { this.go('fair', 8, 90 + Math.random() * 120); } }
      else if ((this.left -= dt) <= 0) { const r = Math.random(), day = hour > 10.5 && hour < 18.6, k: WeatherKind = this.kind === 'shower' ? 'fresh' : day && r < 0.2 && this.last !== 'shower' && this.kind !== 'fresh' ? 'shower' : day && r < 0.48 && this.kind !== 'windy' ? 'windy' : this.kind === 'clear' ? 'fair' : r < 0.72 ? 'clear' : 'fair'; this.go(k, k === 'shower' ? 30 : 38, k === 'shower' ? 85 + Math.random() * 70 : k === 'windy' ? 140 + Math.random() * 100 : 200 + Math.random() * 200); }
    }
    const t = T[this.kind], q = 1 - Math.exp((-dt * 3) / this.pace); for (const k of KEYS) this.now[k] += (t[k] - this.now[k]) * q;
    // rain begins once the clouds are there, and stops before they leave
    if (this.kind === 'shower') this.now.rain = Math.min(this.now.rain, Math.max(0, this.now.storm - 0.55) * 2.2); else if (this.now.rain < 0.02) this.now.rain = 0;
    const r = this.now.rain; this.wet = Math.min(1, Math.max(0, this.wet + dt * (r * 0.05 - (r > 0.05 ? 0 : (this.roam || this.forced ? 0.0055 : 0.12) * (1 + this.now.wind))))); this.after = this.kind === 'fresh' ? Math.min(1, this.after + dt / 14) * (this.wet > 0.05 ? 1 : Math.max(0, 1 - dt)) : Math.max(0, this.after - dt / 10);
  }
}
