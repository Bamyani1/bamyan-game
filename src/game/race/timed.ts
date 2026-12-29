import type { Pair } from '../../core/read';
import type { NpcModel } from '../../core/types';
import { riding } from '../../horses';
import { BASE } from '../../vehicles/specs';
import type { Best } from '../free';
import type { Life } from '../life';
import type { Info } from '../life/act';
import { Line } from '../chapter2/line';
import type { Run } from '../run';
import { halfAt, lay, type Course, type Lap } from './course';
import { Rivals } from './rivals';
import { Trial, clock, type Mount } from './trial';
interface Way {
  id: string;
  title: string;
  note: string;
  look: 'horse' | 'buggy';
  host: [NpcModel, string];
  /** metres from one gate to the next */ every: number;
  /** metres from the first point to the start */ start: number;
  /** the round; it runs on a little past the start, where it ends */ pts: [number, number][];
}
const WAYS: Way[] = [
  {
    id: 'run_cliff',
    title: 'The cliff ride',
    note: 'On horseback under the cliff, past the great niche and back round the old cemetery, against three other riders.',
    look: 'horse',
    host: ['man_b', 'The horse keeper'],
    every: 160,
    start: 58,
    // prettier-ignore
    pts: [
      [-640, -590], [-656, -585], [-664, -568], [-672, -560], [-700, -560], [-740, -568], [-775, -574], [-795, -582], [-805, -597], [-876, -604],
      [-900, -596], [-924, -580], [-956, -575], [-996, -560], [-1028, -560], [-1039, -565], [-1050, -580], [-1057, -600], [-1059, -616], [-1054, -627], [-1048, -631], [-896, -674],
      [-872, -684], [-853, -700], [-838, -724], [-819, -747], [-802, -758], [-776, -774], [-756, -791], [-712, -810], [-668, -825], [-644, -822], [-608, -812],
      [-552, -812], [-534, -811], [-525, -805], [-528, -798], [-547, -780], [-556, -766], [-557.5, -759], [-560, -752], [-563, -738], [-580, -715], [-589, -690],
      [-593, -650], [-594, -628], [-598, -612], [-606, -602], [-608, -592], [-624, -592], [-640, -590], [-656, -585], [-664, -568], [-672, -560],
      [-700, -560], [-740, -568],
    ],
  },
  {
    id: 'run_fields',
    title: 'The field ride',
    note: 'On horseback from the bazaar over the terraces in the east and back, against three other riders.',
    look: 'horse',
    host: ['man_b', 'The horse keeper'],
    every: 190,
    start: 72,
    // prettier-ignore
    pts: [
      [96, -52], [99, -68], [111, -84], [287, -83], [326, -63], [337, -33], [343, -23], [352, -18], [364, -19], [519, -20], [543, -25], [559, -32], [575, -32], [599, -27],
      [631, -10], [647, -7], [667, 3], [755, 5], [775, 14], [807, 23], [823, 33], [851, 55], [875, 65], [923, 112], [944, 123], [944, 128], [931, 144], [883, 188],
      [860, 219], [851, 224], [839, 223], [827, 217], [799, 194], [755, 166], [743, 156], [708, 120], [691, 80], [683, 71], [599, 66], [583, 72], [563, 94],
      [555, 94], [539, 84], [487, 28], [474, 21], [460, 23], [427, 32], [351, 36], [267, 15], [247, 5], [227, 1], [187, 0], [159, 4], [119, 3], [112, -4], [96, -52],
      [99, -68], [111, -84], [200, -84],
    ],
  },
  {
    id: 'run_ghol',
    title: 'Round Gholghola',
    note: 'A buggy, the tracks and fields round the hill of Gholghola, and three other buggies. Yours if you bring one, or a lent one.',
    look: 'buggy',
    host: ['man_c', 'The buggy man'],
    every: 210,
    start: 46,
    // prettier-ignore
    pts: [
      [750, 835], [743, 823], [725, 771], [716, 755], [687, 727], [675, 707], [666, 643], [651, 607], [639, 559], [618, 515], [611, 471], [595, 407], [586, 367],
      [583, 343], [565, 311], [554, 275], [542, 251], [543, 243], [547, 235], [553, 230], [561, 227], [585, 228], [604, 233], [617, 236], [637, 232], [661, 225],
      [697, 248], [717, 248], [741, 246], [761, 237], [790, 229], [823, 224], [849, 234], [880, 242], [929, 243], [941, 248], [966, 270], [1025, 271], [1037, 276], [1137, 371],
      [1146, 383], [1149, 391], [1149, 487], [1153, 515], [1152, 547], [1143, 563], [1124, 587], [1114, 639], [1087, 675], [1071, 719], [1045, 751], [1017, 774],
      [995, 776], [979, 775.6], [965, 771], [955, 769], [941, 769], [925, 774], [821, 875], [809, 882], [801, 881], [785, 869], [750, 835], [743, 823], [725, 771], [716, 755],
    ],
  },
];
/** A round against three others and his own best time, on a horse or in a buggy. */
class TimeRun extends Trial {
  info: Info;
  protected host: [NpcModel, string];
  private line0: Line;
  constructor(
    L: Life,
    private way: Way,
  ) {
    super(L);
    this.info = { id: way.id, title: way.title, icon: 'arch', note: [`${way.note} ${this.prize[0]} afghani for the first, ${this.prize[1]} and ${this.prize[2]} for the next two.`], hours: [6, 19] };
    this.host = way.host;
    this.grid = way.look === 'horse' ? { gap: 4, side: 1.2 } : { gap: 6, side: 1.4 };
    this.line0 = new Line(way.pts);
  }
  protected get aim(): Pair {
    return ['Finish in the top three'];
  }
  protected get arches() {
    const p = this.line0.at(this.way.start);
    return { ...p, half: halfAt(this.g, p) };
  }
  find() {
    const a = this.arches,
      p = this.line0.at(this.way.start, a.half + 4);
    return this.L.ground(this.way.id, p.x, p.z, 0, 45) ?? { ...p, y: this.g.world.heightAt(p.x, p.z) };
  }
  can() {
    return super.can() && (this.way.look !== 'horse' || !!this.horses().length);
  }
  label(): Pair {
    return [this.way.look === 'horse' ? 'Ride the race' : 'Drive the race'];
  }
  private horses() {
    return (riding()?.list ?? []).filter((h) => !h.taken && !h.story);
  }
  protected lay(run: Run) {
    const len = this.line0.len - this.way.start,
      at: number[] = [];
    for (let s = this.way.start + this.way.every; s < len - this.way.every * 0.6; s += this.way.every) at.push(s);
    return lay(run, this.way.pts, at, { start: this.way.start });
  }
  protected rivals(run: Run, c: Course) {
    const r = new Rivals(run, c, this.grid, this.won);
    return this.way.look === 'horse'
      ? r.horses(3)
      : r.cars(
          [
            ['buggy', undefined, -0.7],
            ['buggy', undefined, 0.7],
            ['buggy', undefined, 0],
          ],
          undefined,
          0.15,
        );
  }
  protected async saddle(run: Run, c: Course): Promise<Mount> {
    const g = this.g,
      at = this.spot0(c);
    if (this.way.look === 'buggy')
      return this.take('buggy', at, () =>
        run.car(
          'lent',
          BASE.buggy,
          { ...at, y: g.world.floorAt(at.x, at.z) },
          { keep: true, look: 'buggy', /* two kilometres of small knocks must not end it */ health: 320 },
        ),
      );
    const R = riding()!;
    if (g.player.vehicle) g.vehicles.exit();
    if (R.cur) R.leave(true);
    const far = (h: { p: { x: number; z: number } }) => Math.hypot(h.p.x - at.x, h.p.z - at.z),
      horse = this.horses().sort((a, b) => far(a) - far(b))[0];
    horse.put(at.x, at.z, at.yaw);
    horse.wind = 1;
    await R.board(horse, true);
    return { look: 'horse', horse };
  }
  protected line(lap: Lap, n: number): Pair {
    return [`${this.foes!.rank} · ${clock(this.t)} · gate ${Math.min(lap.next + 1, n)} of ${n}`];
  }
  protected home() {
    this.g.audio.play('whistle', { vol: 0.7 });
  }
  protected told(before: Best | undefined) {
    const d = before ? this.t - before.best : 0;
    this.g.ui.toast(
      [`${this.foes!.rank}, ${clock(this.t)}`],
      [`${!before ? '' : d < 0 ? `Your best time, by ${(-d).toFixed(1)} seconds. ` : `Your best is still ${clock(before.best)}. `}${this.paid()}`],
    );
  }
}
export const timed = (L: Life) => WAYS.map((w) => new TimeRun(L, w));
