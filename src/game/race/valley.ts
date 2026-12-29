import type { Pair } from '../../core/read';
import type { Info } from '../life/act';
import { onRoad, via } from '../kit';
import type { Run } from '../run';
import type { Best } from '../free';
import type { Npc, NpcModel } from '../../core/types';
import { GATES, ROUND, lay, type Course, type Lap } from './course';
import { PLACE, RIDERS, crowd, enlist, grid, mount, off, pace, type Racer, type Rider } from './field';
import { Trial, clock } from './trial';
const PRIZE = [500, 300, 150];
/** How the five ride: one goes to the front, one drops back. Who does what is drawn anew each time. */
const WAYS: Pick<Rider, 'speed' | 'grip' | 'lead' | 'lo' | 'hi'>[] = [
  RIDERS[0],
  {
    speed: 18.8,
    grip: 1,
    lo: 0.84,
    hi: 1.12,
    lead: [
      [0, 14],
      [0.4, 34],
      [0.75, 22],
      [1, -3],
    ],
  },
  ...RIDERS.slice(2),
];
/** The race of the old story, as often as he likes: five riders, prize money, his best time. */
export class ValleyRace extends Trial {
  info: Info = {
    id: 'race',
    title: 'The valley race',
    icon: 'arch',
    note: ['One round of the valley against five riders, on a motorbike. 500 afghani for the first, 300 and 150 for the next two.'],
    hours: [7, 18],
  };
  protected host: [NpcModel, string] = ['elder_man', 'The starter'];
  protected aim: Pair = ['Finish in the top three'];
  private riders: Racer[] = [];
  private fans: Npc[] = [];
  private came: string[] = [];
  private place = 6;
  find() {
    return this.L.stand('race_free', -880, -560, false, 8);
  }
  label(): Pair {
    return ['Ride the valley race'];
  }
  protected get arches() {
    const [x, z] = [-891, -565],
      r = onRoad(this.g, x, z, 8),
      w = this.g.world.nearestRoad(x, z, 60, 8)?.road.w ?? 9;
    return { ...r, half: w / 2 + 0.7 };
  }
  private get wins() {
    return this.times.race?.won ?? 0;
  }
  protected lay(run: Run) {
    return lay(run, via(this.g, ROUND), GATES);
  }
  protected async saddle(run: Run, c: Course) {
    const ways = [...WAYS].sort(() => Math.random() - 0.5);
    this.came = [];
    this.place = 6;
    this.riders = await enlist(
      run,
      c,
      RIDERS.map((r, i) => {
        const { speed, grip, lead, lo, hi } = ways[i];
        return { ...r, speed, grip, lead, lo, hi };
      }),
    );
    this.fans = crowd(run, c);
    const m = this.take('motorbike', grid(c, 5), () => mount(run, c, undefined, 'lent'));
    if (m.from) mount(run, c, m.car);
    for (const r of this.riders) {
      this.g.ui.mark({ id: 'r-' + r.id, pos: () => r.v.position, kind: 'place', map: true });
      run.after(() => this.g.ui.unmark('r-' + r.id));
    }
    return m;
  }
  protected away(run: Run) {
    off(run, this.riders);
    this.g.audio.play('cheer', { pos: this.fans[3].position });
  }
  protected line(lap: Lap, n: number): Pair {
    return [`${PLACE[this.place - 1]} of 6 · ${clock(this.t).slice(0, -2)} · gate ${Math.min(lap.next + 1, n)} of ${n}`];
  }
  protected during(_run: Run, c: Course, lap: Lap) {
    for (const r of this.riders) {
      pace(r, c, lap.sure, lap.share, 0, Math.min(4, this.wins) * 0.015);
      if (r.s <= c.end || this.came.includes(r.id)) continue;
      this.came.push(r.id);
      if (this.came.length === 3) this.g.ui.toast(['Three riders are home'], ['No prize this time, but your time still counts.']);
    }
    this.place = 1 + this.came.length + this.riders.filter((r) => !this.came.includes(r.id) && r.s > lap.sure).length;
  }
  protected home() {
    const g = this.g;
    this.place = 1 + this.came.length;
    g.ui.count(['First!', 'Second!', 'Third!'][this.place - 1] ?? `${PLACE[this.place - 1]}`, 2);
    g.audio.play('cheer', { vol: 1 });
    g.audio.play('clap', { vol: 0.8 });
    for (const n of this.fans) void n.play('cheer', { loop: true });
  }
  protected told(before: Best | undefined) {
    const time = clock(this.t),
      best = !before || this.t < before.best;
    if (this.place === 1) {
      const t = this.times.race;
      t.won = (t.won ?? 0) + 1;
    }
    this.L.pay(PRIZE[this.place - 1] ?? 0);
    this.riders = [];
    this.fans = [];
    this.g.ui.toast(
      [`${PLACE[this.place - 1]} of 6, ${time}`],
      [
        (best ? (before ? 'Your best time so far. ' : '') : `Your best is ${clock(before!.best)}. `) +
          (PRIZE[this.place - 1] ? `${PRIZE[this.place - 1]} afghani in prize money.` : 'Only the first three win money.'),
      ],
    );
  }
}
