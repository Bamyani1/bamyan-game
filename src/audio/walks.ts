import type { Game } from '../core/types';
import type { Ambience } from './ambience';

type Part = 'night' | 'morning' | 'day' | 'evening';
type Place = 'lakes' | 'cliff' | 'road' | 'bazaar' | 'fields' | 'town';
/** The pieces for walking about, by place and hour; the first one belongs to the place most. */
const PIECES: Record<Place, Record<Part, string>> = {
  town: { night: 'stars night evening', morning: 'morning noon fields', day: 'noon dust explore', evening: 'evening dust fields' },
  bazaar: { night: 'night stars evening', morning: 'bazaar morning noon', day: 'bazaar noon explore', evening: 'bazaar evening dust' },
  fields: { night: 'stars night evening', morning: 'fields morning', day: 'fields dust noon', evening: 'evening fields' },
  road: { night: 'road stars night', morning: 'road morning explore', day: 'road explore dust', evening: 'road evening' },
  cliff: { night: 'cliff night stars', morning: 'cliff morning', day: 'cliff dust', evening: 'cliff evening' },
  lakes: { night: 'lakes night stars', morning: 'lakes morning', day: 'lakes fields', evening: 'lakes evening' },
};
/** m/s that count as travelling; seconds of it until the road has its own music, and how fast that wears off on foot. */
const TRAVEL = 6,
  LONG = 9,
  AFOOT = 3;

/** Where he walks or drives and what hour it is, as far as the music cares. */
export class Walks {
  private wheels = 0;
  private road = false;
  constructor(
    private g: Game,
    private amb: Ambience,
  ) {}
  /** A few times a second. */
  update(dt: number) {
    const v = this.g.player?.vehicle,
      go = !!v && Math.abs(v.speed) > TRAVEL;
    this.wheels = Math.min(LONG * 2, Math.max(0, this.wheels + (go ? dt : v ? -dt / 2 : -dt * AFOOT)));
    this.road = this.wheels > (this.road ? 0 : LONG);
  }
  get part(): Part {
    const H = this.g.sky?.time ?? 12;
    return H < 4.3 || H >= 20 ? 'night' : H < 9.5 ? 'morning' : H < 16.2 ? 'day' : 'evening';
  }
  get place(): Place {
    const i = this.amb.info,
      { cliff = 1e9, market = 0, urban = 0, field = 0, tree = 0 } = i;
    if ((this.g.world as unknown as { atLakes?: boolean }).atLakes) return 'lakes';
    if (this.road) return 'road';
    if (cliff < 150 && market < 0.1) return 'cliff';
    if (market > 0.3) return 'bazaar';
    return Math.max(field, tree) > 0.4 && urban < 0.35 ? 'fields' : 'town';
  }
  get pieces() {
    return PIECES[this.place][this.part].split(' ').map((n) => (n === 'explore' ? 'music_explore' : 'calm_' + n));
  }
}
