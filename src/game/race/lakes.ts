import * as THREE from 'three';
import type { Pair } from '../../core/read';
import type { Npc, NpcModel } from '../../core/types';
import { BASE, type Look } from '../../vehicles/specs';
import { Line } from '../chapter2/line';
import type { Best } from '../free';
import type { Life } from '../life';
import type { Info } from '../life/act';
import type { Run } from '../run';
import type { Course, Lap } from './course';
import { PLACE, RIDERS, crowd, off, pace, type Racer } from './field';
import { Offroad } from './offroad';
import { clock } from './trial';
/** The plateau south of Zulfiqar: from the gravel road round the open ground, 600 m of it on the crest above the lake, clear of the fields. A closed round. */
// prettier-ignore
const PTS: [number, number][] = [
  [3503, 19428], [3520, 19435], [3537, 19437], [3641, 19437], [3671, 19430], [3782, 19392], [3813, 19376], [3873, 19333], [3932, 19301], [3992, 19265],
  [4046, 19242], [4107, 19211], [4168, 19181], [4243, 19136], [4298, 19112], [4350, 19082], [4378, 19072], [4419, 19063], [4434, 19057], [4503, 19005],
  [4569, 18965], [4614, 18922], [4689, 18862], [4735, 18818], [4771, 18786], [4854, 18708], [4901, 18671], [4956, 18634], [5012, 18595], [5045, 18563],
  [5050, 18552], [5055, 18537], [5058, 18505], [5054, 18449], [5054, 18351], [5054, 18251], [5050, 18226], [5039, 18189], [5000, 18106], [4990, 18096],
  [4953, 18065], [4899, 18010], [4877, 17974], [4862, 17955], [4825, 17898], [4773, 17845], [4721, 17791], [4668, 17751], [4621, 17702], [4594, 17681],
  [4531, 17651], [4508, 17643], [4467, 17632], [4402, 17624], [4336, 17606], [4311, 17594], [4240, 17549], [4194, 17508], [4140, 17449], [4094, 17405],
  [4080, 17388], [4066, 17361], [4057, 17350], [4009, 17312], [3969, 17275], [3942, 17246], [3914, 17209], [3891, 17187], [3860, 17169], [3828, 17158],
  [3714, 17126], [3655, 17098], [3643, 17097], [3618, 17104], [3563, 17115], [3542, 17125], [3518, 17144], [3481, 17188], [3453, 17217], [3426, 17252],
  [3408, 17267], [3387, 17280], [3368, 17285], [3299, 17292], [3236, 17307], [3214, 17320], [3184, 17355], [3163, 17365], [3096, 17377], [3043, 17391],
  [2992, 17400], [2930, 17403], [2907, 17406], [2876, 17416], [2829, 17438], [2745, 17493], [2728, 17506], [2666, 17582], [2641, 17623], [2632, 17643],
  [2634, 17663], [2661, 17727], [2702, 17798], [2713, 17824], [2724, 17887], [2756, 17984], [2786, 18082], [2794, 18127], [2810, 18187], [2825, 18247],
  [2832, 18308], [2850, 18374], [2860, 18421], [2861, 18461], [2854, 18522], [2854, 18626], [2853, 18730], [2843, 18787], [2819, 18866], [2814, 18900],
  [2815, 18926], [2818, 18945], [2836, 18994], [2850, 19020], [2862, 19037], [2917, 19091], [2932, 19126], [2939, 19136], [2953, 19144], [2990, 19151],
  [3008, 19160], [3022, 19174], [3049, 19213], [3063, 19225], [3122, 19248], [3182, 19270], [3287, 19328], [3391, 19371], [3446, 19398],
];
/** So far the way runs on before the start, where they line up, and after the finish, where they come to a stop. */
const RUN_UP = 70,
  PRIZE = [600, 350, 200];
/** The points as one smooth round, a little longer at both ends. */
function round() {
  const c = new THREE.CatmullRomCurve3(
      PTS.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      true,
      'centripetal',
    ),
    one = new Line(c.getPoints(PTS.length * 8).map((v) => [v.x, v.z])),
    n = one.len,
    p: [number, number][] = [];
  for (let s = -RUN_UP; s <= n + RUN_UP; s += 5) {
    const q = one.at((s + n) % n);
    p.push([q.x, q.z]);
  }
  return new Line(p, 5);
}
/** Who drives against him, in what, and on which side of the line. */
const CARS: [look: Look, color: number, lane: number][] = [
  ['surf', 0x1c6f7d, -1.6],
  ['hilux', 0x7d1f1d, 1.6],
  ['jeep', 0x3c4a3e, -0.6],
  ['hilux', 0xd9d6cc, 0.8],
];
type Rival = Racer & { home?: boolean };
/** One round of the plateau above Band-e Amir against four other cars. */
export class LakeRace extends Offroad {
  info: Info = {
    id: 'lakes',
    title: 'The race above the lakes',
    icon: 'flag',
    note: [
      `One round of the plateau above Band-e Amir against four other cars, in your own car or a lent Patrol. ${PRIZE[0]} afghani for the first, ${PRIZE[1]} and ${PRIZE[2]} for the next two.`,
    ],
    hours: [7, 18],
  };
  protected host: [NpcModel, string] = ['elder_man', 'The starter'];
  protected aim: Pair = ['Finish in the top three'];
  protected way = round();
  protected start = RUN_UP;
  protected posts: number[];
  protected half = 5;
  protected round = true;
  protected stray = 45;
  protected off0: Pair = ['Off the course'];
  private riders: Rival[] = [];
  private fans: Npc[] = [];
  private place = 5;
  constructor(L: Life) {
    super(L);
    const a = this.way.at(RUN_UP),
      end = this.way.near(a.x, a.z, this.way.len - RUN_UP, 60).s;
    this.posts = [];
    for (let s = RUN_UP + 390; s < end - 200; s += 390) this.posts.push(s);
    this.posts.push(end);
  }
  label(): Pair {
    return ['Drive the race above the lakes'];
  }
  /** Two by two behind the first gate; he has the last place. */
  private row(c: Course, i: number) {
    return c.line.at(c.start - 7 - (i >> 1) * 9, i & 1 ? 2.3 : -2.3);
  }
  protected grid(c: Course) {
    return this.row(c, CARS.length);
  }
  protected async saddle(run: Run, c: Course) {
    const g = this.g;
    this.place = 5;
    this.riders = CARS.map(([look, color, lane], i) => {
      const r = RIDERS[i],
        at = this.row(c, i),
        v = run.car(r.id, BASE[look], { ...at, y: g.world.floorAt(at.x, at.z) }, { color, look, health: 600 });
      v.setAi({ mode: 'park' });
      g.ui.mark({ id: 'r-' + r.id, pos: () => v.position, kind: 'place', map: true });
      run.after(() => g.ui.unmark('r-' + r.id));
      return { ...r, lane, v, s: 0, flat: false, ai: { mode: 'flee', points: c.pts, speed: r.speed, race: { grip: 0.92, lane, wide: 4 } } };
    });
    this.fans = crowd(run, c);
    return super.saddle(run, c);
  }
  protected away(run: Run) {
    off(run, this.riders);
    this.g.audio.play('cheer', { pos: this.fans[3].position });
  }
  protected line(lap: Lap, n: number): Pair {
    return [`${PLACE[this.place - 1]} of 5 · ${clock(this.t).slice(0, -2)} · gate ${Math.min(lap.next + 1, n)} of ${n}`];
  }
  protected during(run: Run, c: Course, lap: Lap, dt: number) {
    super.during(run, c, lap, dt);
    for (const r of this.riders) {
      pace(r, c, lap.sure, lap.share, 0, Math.min(4, this.times.lakes?.won ?? 0) * 0.015);
      if (r.home || r.s < c.end) continue;
      r.home = true;
      if (this.riders.filter((q) => q.home).length === PRIZE.length) this.g.ui.toast(['Three cars are home'], ['No prize this time, but your time still counts.']);
    }
    this.place = 1 + this.riders.filter((r) => r.home || r.s > lap.sure).length;
  }
  protected home() {
    const g = this.g;
    this.place = 1 + this.riders.filter((r) => r.home).length;
    g.ui.count(['First!', 'Second!', 'Third!'][this.place - 1] ?? PLACE[this.place - 1], 2);
    g.audio.play('cheer', { vol: 1 });
    g.audio.play('clap', { vol: 0.8 });
    for (const n of this.fans) void n.play('cheer', { loop: true });
  }
  protected told(before: Best | undefined) {
    const time = clock(this.t),
      n = PRIZE[this.place - 1] ?? 0,
      t = this.times.lakes;
    if (this.place === 1) t.won = (t.won ?? 0) + 1;
    this.L.pay(n);
    this.riders = [];
    this.fans = [];
    this.g.ui.toast(
      [`${PLACE[this.place - 1]} of 5, ${time}`],
      [
        (!before ? '' : this.t < before.best ? 'Your best time so far. ' : `Your best is ${clock(before.best)}. `) +
          (n ? `${n} afghani in prize money.` : 'Only the first three win money.'),
      ],
    );
  }
}
