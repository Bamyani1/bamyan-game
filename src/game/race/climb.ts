import type { Pair } from '../../core/read';
import type { NpcModel } from '../../core/types';
import { Line } from '../chapter2/line';
import type { Best } from '../free';
import type { Info } from '../life/act';
import type { Run } from '../run';
import type { Course, Lap } from './course';
import { Offroad } from './offroad';
import { Rivals, type Entry } from './rivals';
import { clock } from './trial';
/** The ridge behind the airport: up its front, along the top, down the far side to the valley road. Laid on the middle of the crest, 14 m clear of the farms up there. */
// prettier-ignore
const PTS: [number, number][] = [
  [-505, 2360], [-538, 2415], [-549, 2436], [-557, 2459], [-559, 2467], [-560, 2483], [-558, 2498], [-556, 2506], [-540, 2560], [-520, 2612], [-515, 2628],
  [-503, 2674], [-495, 2713], [-493, 2729], [-492, 2785], [-493, 2801], [-495, 2817], [-502, 2840], [-513, 2870], [-515, 2878], [-516, 2886], [-514, 2902],
  [-491, 2978], [-477, 3033], [-464, 3071], [-454, 3093], [-452, 3100], [-451, 3108], [-451, 3116], [-452, 3124], [-456, 3131], [-464, 3145], [-476, 3156],
  [-500, 3176], [-511, 3188], [-546, 3242], [-554, 3256], [-559, 3271], [-560, 3279], [-560, 3287], [-552, 3318], [-552, 3334], [-555, 3350], [-568, 3379],
  [-584, 3424], [-587, 3440], [-587, 3448], [-583, 3464], [-567, 3500], [-566, 3508], [-567, 3516], [-575, 3538], [-596, 3581], [-602, 3596], [-606, 3612],
  [-609, 3635], [-612, 3651], [-621, 3673], [-649, 3731], [-654, 3746], [-657, 3762], [-659, 3810], [-658, 3850], [-664, 3906], [-665, 3970], [-664, 3986],
  [-656, 4016], [-656, 4024], [-658, 4032], [-664, 4038], [-671, 4041], [-686, 4046], [-693, 4049], [-699, 4054], [-727, 4083], [-737, 4096], [-744, 4110],
  [-749, 4125], [-750, 4157], [-751, 4165], [-755, 4180], [-761, 4195], [-770, 4208], [-821, 4280], [-837, 4298], [-865, 4327], [-901, 4370], [-909, 4383],
  [-912, 4391], [-921, 4430], [-928, 4453], [-936, 4467], [-941, 4472], [-948, 4476], [-956, 4478], [-964, 4478], [-972, 4476], [-987, 4470],
  [-1008, 4458], [-1034, 4440], [-1061, 4423], [-1073, 4413], [-1084, 4400], [-1088, 4393], [-1090, 4386], [-1092, 4378], [-1092, 4368], [-1093, 4345],
  [-1092, 4322], [-1088, 4295], [-1079, 4250], [-1071, 4210], [-1066, 4180],
];
/** Seconds, and afghani for whoever needs no more than that. */
const PRIZES: [number, number][] = [
  [180, 500],
  [215, 300],
  [260, 150],
];
/** and for the first car over the mountain */ const FIRST = 200;
const short = (t: number) => clock(t).slice(0, -2);
/** Over the mountain against the clock, in the car he came with or in a lent Patrol. */
export class Climb extends Offroad {
  info: Info = {
    id: 'climb',
    title: 'The mountain climb',
    icon: 'arch',
    note: [
      `Over the ridge behind the airport against the clock and three other cars, in your own car or a lent Patrol. ${PRIZES.map(([t, n]) => `${n} afghani under ${short(t)}`).join(', ')}, and ${FIRST} more for the first car.`,
    ],
    hours: [6, 19],
  };
  protected host: [NpcModel, string] = ['man_c', 'The starter'];
  protected way = new Line(PTS);
  protected start = 16;
  /** None on the knife edge between 1230 and 1350, the finish on the road. */
  protected posts = [192, 356, 568, 756, 952, 1128, 1356, 1520, 1696, 1896, 2060, 2280, 2630];
  protected half = 4.6;
  protected off0: Pair = ['Off the ridge'];
  protected slip = 10;
  protected get aim(): Pair {
    return [this.record ? `Beat your best: ${this.record}` : `Over the mountain in under ${short(PRIZES[2][0])}`];
  }
  protected get against(): Entry[] {
    return [
      ['surf', 0x1c6f7d, -1],
      ['hilux', 0x7d1f1d, 1],
      ['jeep', 0x3c4a3e, 0],
    ];
  }
  protected rivals(run: Run, c: Course) {
    return new Rivals(run, c, this.grid, this.won).cars(this.against, 2.6);
  }
  label(): Pair {
    return ['Drive the mountain climb'];
  }
  protected line(lap: Lap, n: number): Pair {
    const p = PRIZES.find(([t]) => this.t < t);
    return [`${this.foes!.rank} · ${clock(this.t)} · gate ${Math.min(lap.next + 1, n)} of ${n}${p ? ` · ${p[1]} afghani until ${short(p[0])}` : ''}`];
  }
  protected home() {
    this.g.audio.play('whistle', { vol: 0.7 });
  }
  protected told(before: Best | undefined) {
    const { place, rank } = this.foes!,
      n = (PRIZES.find(([t]) => this.t <= t)?.[1] ?? 0) + (place === 1 ? FIRST : 0),
      best = !before ? '' : this.t < before.best ? 'Your best time so far. ' : `Your best is ${clock(before.best)}. `;
    this.L.pay(n);
    this.g.ui.toast([`${rank}, ${clock(this.t)}`], [best + (n ? `${n} afghani in prize money.` : `Prize money begins under ${short(PRIZES[2][0])}.`)]);
  }
}
