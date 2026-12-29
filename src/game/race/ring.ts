import type { Pair } from '../../core/read';
import type { NpcModel, Vehicle } from '../../core/types';
import type { Car } from '../../vehicles/car';
import type { Look } from '../../vehicles/specs';
import type { Track } from '../../world/racetrack';
import { Line } from '../chapter2/line';
import type { Best } from '../free';
import type { Life } from '../life';
import type { Info } from '../life/act';
import type { Run } from '../run';
import type { Course, Lap } from './course';
import { Offroad, rounds } from './offroad';
import { Rivals, type Entry } from './rivals';
import { clock } from './trial';
/** The only cars that may start here. */
const FAST: Look[] = ['bugatti', 'utopia', 'urus'],
  /** What the others drive, on which side of the line. */ CARS: Entry[] = [
    ['utopia', 0xb9bdc2, -1.8],
    ['bugatti', 0x1a2f5a, 1.8],
    ['urus', 0x2c3a30, 0],
  ];
const LAPS = 2,
  GATES = 16,
  /** the start on the track, m: a straight just past the spot where the dirt road comes up from the highway */ START = 1135,
  RUN_UP = 70,
  /** so much of the harm of a knock is left */ HARM = 0.3;
/** The hidden track around the mountain: two rounds against three other fast cars. Nobody tells him about it: it is on the map once he has stood on it. */
export class RingRace extends Offroad {
  info: Info = {
    id: 'ring',
    title: 'The hidden track',
    icon: 'arch',
    note: [
      'Two rounds of the new asphalt around the mountain against three fast cars. Only the Bugatti, the Utopia and the Urus may start. 1200 afghani for the first, 700 and 400 for the next two.',
    ],
    hours: [6, 20],
  };
  protected host: [NpcModel, string] = ['man_c', 'The starter'];
  protected aim: Pair = ['Finish in the top three'];
  protected off0: Pair = ['Off the track'];
  protected spent: Pair = ['Only for a Bugatti, a Utopia or an Urus'];
  protected way: Line;
  protected start = RUN_UP;
  protected posts: number[];
  protected half = 6.9;
  protected round = true;
  protected loan: Look = 'urus';
  /* nobody walks where cars come at 250 km/h */ protected walkers = 0;
  protected slip = 5;
  protected prize = [1200, 700, 400];
  constructor(
    L: Life,
    private track: Track,
  ) {
    super(L);
    const p = track.road.p,
      one = new Line(Array.from({ length: p.length / 3 }, (_, i): [number, number] => [p[i * 3], p[i * 3 + 2]]));
    this.loop = one.len;
    this.way = rounds(one, START, LAPS, RUN_UP);
    this.posts = Array.from({ length: LAPS * GATES }, (_, i) => RUN_UP + ((i + 1) * this.loop) / GATES);
    track.seen = !!this.L.save.shown?.includes('ring');
  }
  get absent() {
    const p = this.g.player.position,
      t = this.track;
    if (!t.seen && t.has(p.x, p.z)) {
      t.seen = true;
      (this.L.save.shown ??= []).push('ring');
      this.g.ui.toast([this.info.title], ['Fresh asphalt, and no map shows it. Yours does now.']);
    }
    return !t.seen;
  }
  label(): Pair {
    return ['Race on the hidden track'];
  }
  can() {
    return super.can() && !!this.came;
  }
  protected fits(v: Vehicle) {
    return FAST.includes(v.look as Look);
  }
  protected bring() {
    return Promise.all(FAST.map((k) => this.g.vehicles.soon(k)));
  }
  /** At such speed a knock would end the race: his car takes less harm as long as it lasts. */
  protected away(run: Run) {
    const v = this.mount?.car as Car | undefined;
    if (!v) return;
    v.frail *= HARM;
    run.after(() => (v.frail /= HARM));
  }
  protected rivals(run: Run, c: Course) {
    return new Rivals(run, c, this.grid, this.won).cars(CARS, 4.6, 0, [3.5, 1.25]);
  }
  protected line(lap: Lap, n: number): Pair {
    const k = n / LAPS;
    return [`${this.foes!.rank} · lap ${Math.min(LAPS, Math.floor(lap.next / k) + 1)} of ${LAPS} · ${clock(this.t).slice(0, -2)} · gate ${(lap.next % k) + 1} of ${k}`];
  }
  protected told(before: Best | undefined) {
    this.g.ui.toast(
      [`${this.foes!.rank}, ${clock(this.t)}`],
      [(!before ? '' : this.t < before.best ? 'Your best time so far. ' : `Your best is ${clock(before.best)}. `) + this.paid()],
    );
  }
}
