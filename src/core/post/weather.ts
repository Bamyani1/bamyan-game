import type { SeasonName, WeatherKind } from '../types';
/** Where each weather goes. cover, tall, cirrus: clouds; storm: how much the clouds close over the sun; haze: thickness of the air; sand: a wall of dust; fog: cloud on the ground. */
export interface Air {
  cover: number;
  tall: number;
  cirrus: number;
  rain: number;
  wind: number;
  dust: number;
  storm: number;
  haze: number;
  snow: number;
  fog: number;
  sand: number;
}
const N = { snow: 0, fog: 0, sand: 0 };
const T: Record<WeatherKind, Air> = {
  clear: { cover: 0.12, tall: 0.35, cirrus: 0.5, rain: 0, wind: 0.2, dust: 0.05, storm: 0, haze: 0.85, ...N },
  fair: { cover: 0.3, tall: 0.5, cirrus: 0.45, rain: 0, wind: 0.28, dust: 0.08, storm: 0, haze: 1, ...N },
  windy: { cover: 0.2, tall: 0.4, cirrus: 0.7, rain: 0, wind: 0.85, dust: 0.75, storm: 0, haze: 1.3, ...N },
  shower: { cover: 0.74, tall: 1, cirrus: 0.6, rain: 0.85, wind: 0.5, dust: 0, storm: 1, haze: 1.6, ...N },
  fresh: { cover: 0.32, tall: 0.75, cirrus: 0.35, rain: 0, wind: 0.22, dust: 0, storm: 0, haze: 0.55, ...N },
  storm: { cover: 0.85, tall: 1, cirrus: 0.6, rain: 1, wind: 0.8, dust: 0, storm: 1, haze: 2.4, ...N },
  fog: { cover: 0.3, tall: 0.3, cirrus: 0.4, rain: 0, wind: 0.05, dust: 0, storm: 0.35, haze: 1.6, ...N, fog: 1 },
  dust: { cover: 0.1, tall: 0.3, cirrus: 0.4, rain: 0, wind: 1.1, dust: 1, storm: 0.25, haze: 2, ...N, sand: 1 },
  snow: { cover: 0.75, tall: 0.6, cirrus: 0.6, rain: 0, wind: 0.16, dust: 0, storm: 0.8, haze: 1.6, ...N, snow: 0.7 },
  blizzard: { cover: 0.85, tall: 0.7, cirrus: 0.6, rain: 0, wind: 1, dust: 0, storm: 0.95, haze: 2, ...N, snow: 1 },
};
const KEYS = Object.keys(T.clear) as (keyof Air)[];
/** How often each weather comes, by season: [kind, weight, first hour, last hour]. What needs warmth or morning cold has its hours. */
const ODDS: Record<SeasonName, [WeatherKind, number, number, number][]> = {
  spring: [
    ['clear', 22, 0, 24],
    ['fair', 30, 0, 24],
    ['shower', 22, 9, 20],
    ['storm', 9, 12, 20],
    ['windy', 11, 10, 18.6],
    ['fog', 14, 4.5, 8.5],
    ['dust', 3, 11, 18],
  ],
  summer: [
    ['clear', 28, 0, 24],
    ['fair', 28, 0, 24],
    ['shower', 15, 10.5, 18.6],
    ['storm', 4, 13, 20],
    ['windy', 26, 10.5, 18.6],
    ['dust', 5, 11, 18.5],
  ],
  autumn: [
    ['clear', 40, 0, 24],
    ['fair', 28, 0, 24],
    ['shower', 8, 9, 20],
    ['windy', 16, 10, 18],
    ['fog', 14, 4.5, 9],
    ['dust', 4, 11, 17],
  ],
  winter: [
    ['clear', 32, 0, 24],
    ['fair', 24, 0, 24],
    ['snow', 30, 0, 24],
    ['blizzard', 6, 0, 24],
    ['fog', 14, 5, 9.5],
  ],
};
const LAST: Record<WeatherKind, [number, number]> = {
  clear: [200, 200],
  fair: [200, 200],
  windy: [140, 100],
  shower: [85, 70],
  fresh: [200, 200],
  storm: [100, 80],
  fog: [110, 80],
  dust: [90, 60],
  snow: [150, 120],
  blizzard: [80, 50],
};
/** Picks the weather in free roam and moves every number smoothly. Real seconds, so a fast clock does not make it jump. */
export class WeatherClock {
  kind: WeatherKind = 'fair';
  now: Air = { ...T.fair };
  wet = 0;
  /** 1 just after rain, for the rainbow */ after = 0;
  /** false in missions: dry and calm */ roam = false;
  /** snow on the ground, 0..1 */ lie = 0;
  private left = 200;
  private pace = 40;
  private forced = false;
  private last: WeatherKind = 'fair';
  set(k: WeatherKind | null, secs = 30) {
    this.forced = !!k;
    if (k) this.go(k, secs, 1e9);
    else {
      this.left = 60;
      if (secs <= 0) this.go('fair', 8, 60);
    }
  }
  private go(k: WeatherKind, pace: number, left: number) {
    this.last = this.kind;
    this.kind = k;
    this.pace = Math.max(0.2, pace);
    this.left = left;
  }
  /** Jumps to the end of the change, for pictures and behind a black screen. base: snow that stays in this season. */
  finish(base = 0) {
    this.now = { ...T[this.kind] };
    this.wet = this.kind === 'shower' || this.kind === 'storm' ? 1 : this.kind === 'fresh' ? 0.8 : 0;
    this.after = this.kind === 'fresh' ? 1 : 0;
    this.lie = this.now.snow > 0 ? Math.max(base, 0.85) : base;
  }
  private pick(hour: number, season: SeasonName): WeatherKind {
    if (this.kind === 'shower' || this.kind === 'storm') return 'fresh';
    const l = ODDS[season].filter(
      ([k, , a, b]) => hour > a && hour < b && k !== this.kind && !(k === this.last && k !== 'clear' && k !== 'fair') && !(this.kind === 'fresh' && T[k].rain),
    );
    let r = Math.random() * l.reduce((s, o) => s + o[1], 0);
    for (const o of l) if ((r -= o[1]) <= 0) return o[0];
    return 'fair';
  }
  update(dt: number, hour: number, season: SeasonName = 'summer', base = 0) {
    if (!this.forced) {
      if (!this.roam) {
        if (this.kind !== 'fair' || this.pace > 9) {
          this.go('fair', 8, 90 + Math.random() * 120);
        }
      } else if ((this.left -= dt) <= 0) {
        const k = this.pick(hour, season),
          [a, b] = LAST[k];
        this.go(k, T[k].rain ? 30 : 38, a + Math.random() * b);
      }
    }
    const t = T[this.kind],
      q = 1 - Math.exp((-dt * 3) / this.pace);
    for (const k of KEYS) this.now[k] += (t[k] - this.now[k]) * q;
    // rain and snow begin once the clouds are there, and stop before they leave
    const N = this.now,
      wait = Math.max(0, N.storm - 0.45) * 2.2;
    if (t.rain) N.rain = Math.min(N.rain, wait);
    else if (N.rain < 0.02) N.rain = 0;
    if (t.snow) N.snow = Math.min(N.snow, wait);
    else if (N.snow < 0.02) N.snow = 0;
    if (N.fog < 0.004) N.fog = 0;
    if (N.sand < 0.004) N.sand = 0;
    // snow piles up in about a minute and goes back in a quarter of an hour to what stays all season
    this.lie =
      N.snow > 0.05
        ? Math.min(1, this.lie + dt * N.snow * 0.014)
        : this.lie > base
          ? Math.max(base, this.lie - dt * 0.0007)
          : Math.min(base, this.lie + dt * 0.004);
    const thaw = this.lie > base + 0.02 && base < 0.3 && N.snow < 0.05 ? 0.4 : 0;
    const r = N.rain;
    this.wet = Math.min(1, Math.max(0, this.wet + dt * (r * 0.05 - (r > 0.05 ? 0 : (this.roam || this.forced ? 0.0055 : 0.12) * (1 + N.wind)))));
    if (this.wet < thaw) this.wet = Math.min(thaw, this.wet + dt * 0.02);
    this.after = this.kind === 'fresh' ? Math.min(1, this.after + dt / 14) * (this.wet > 0.05 ? 1 : Math.max(0, 1 - dt)) : Math.max(0, this.after - dt / 10);
  }
}
