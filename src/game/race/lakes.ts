import * as THREE from 'three';
import type { Pair } from '../../core/read';
import type { Npc, NpcModel } from '../../core/types';
import type { Look } from '../../vehicles/specs';
import { Line } from '../chapter2/line';
import type { Best } from '../free';
import type { Life } from '../life';
import type { Info } from '../life/act';
import type { Run } from '../run';
import type { Course, Lap } from './course';
import { crowd } from './field';
import { Offroad, rounds } from './offroad';
import { Rivals, type Entry } from './rivals';
import { clock } from './trial';
interface Track {
  id: string;
  title: string;
  note: string;
  ask: string;
  host: [NpcModel, string];
  /** the middle of the round, drawn as one smooth line */ pts: [number, number][];
  /** where on it the start is, metres */ start: number;
  laps: number;
  /** metres from one gate to the next */ every: number;
  loan?: Look;
  /** who drives against him, in what, and on which side of the line */ cars: Entry[];
  /** how far beside the line they may pass, and how much they wait for him */ wide: number;
  ease: number;
  prize: number[];
}
const TRACKS: Track[] = [
  {
    id: 'lakes',
    title: 'The race above the lakes',
    note: 'One round of the plateau above Band-e Amir against four other cars, in your own car or a lent Patrol.',
    ask: 'Drive the race above the lakes',
    host: ['elder_man', 'The starter'],
    /* a little before the round meets the gravel road, so that no tower stands on that */ start: -42,
    laps: 1,
    every: 390,
    cars: [
      ['surf', 0x1c6f7d, -1.6],
      ['hilux', 0x7d1f1d, 1.6],
      ['jeep', 0x3c4a3e, -0.6],
      ['hilux', 0xd9d6cc, 0.8],
    ],
    wide: 4,
    ease: 0,
    prize: [600, 350, 200],
    /* from the gravel road round the open ground south of Zulfiqar, 600 m of it on the crest above the lake, clear of the fields */
    // prettier-ignore
    pts: [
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
    ],
  },
  {
    id: 'ghulaman',
    title: 'Round Band-e Ghulaman',
    note: 'Two laps round the lowest lake, right beside the water and through the stream that leaves it, against three buggies. In your own car or a lent buggy.',
    ask: 'Race round Band-e Ghulaman',
    host: ['man_c', 'The buggy man'],
    start: 0,
    laps: 2,
    every: 275,
    loan: 'buggy',
    cars: [
      ['buggy', undefined, -1.2],
      ['buggy', undefined, 1.2],
      ['buggy', undefined, 0],
    ],
    wide: 2.6,
    ease: 0.12,
    prize: [400, 220, 120],
    /* the dirt tracks on the dam and the south shore, and the meadow in between; at least 5 m from the water and the field walls */
    // prettier-ignore
    pts: [
      [-588, 18942], [-577, 18951], [-565, 18959], [-555, 18968], [-545, 18978], [-537, 18990], [-530, 19002], [-524, 19015], [-521, 19028], [-520, 19042],
      [-522, 19056], [-526, 19069], [-532, 19082], [-539, 19094], [-549, 19104], [-559, 19114], [-570, 19122], [-582, 19129], [-595, 19135], [-608, 19139],
      [-622, 19143], [-636, 19146], [-650, 19148], [-664, 19150], [-677, 19153], [-691, 19157], [-703, 19163], [-715, 19171], [-726, 19180], [-736, 19189],
      [-746, 19199], [-755, 19209], [-765, 19220], [-775, 19229], [-788, 19236], [-800, 19242], [-813, 19247], [-827, 19248], [-841, 19248], [-855, 19249],
      [-868, 19255], [-878, 19265], [-887, 19276], [-895, 19287], [-905, 19297], [-916, 19305], [-929, 19311], [-942, 19317], [-955, 19322], [-968, 19325],
      [-982, 19326], [-996, 19327], [-1010, 19331], [-1023, 19335], [-1037, 19339], [-1050, 19342], [-1064, 19345], [-1077, 19351], [-1090, 19356], [-1104, 19359],
      [-1117, 19362], [-1131, 19365], [-1144, 19369], [-1158, 19374], [-1171, 19377], [-1185, 19374], [-1197, 19367], [-1207, 19358], [-1215, 19347], [-1224, 19335],
      [-1232, 19324], [-1242, 19314], [-1252, 19304], [-1262, 19294], [-1272, 19285], [-1282, 19275], [-1293, 19266], [-1303, 19256], [-1313, 19246], [-1323, 19236],
      [-1332, 19225], [-1339, 19214], [-1345, 19201], [-1349, 19187], [-1353, 19174], [-1358, 19161], [-1363, 19148], [-1369, 19135], [-1374, 19122], [-1379, 19109],
      [-1381, 19095], [-1379, 19081], [-1373, 19069], [-1364, 19059], [-1352, 19051], [-1339, 19046], [-1326, 19041], [-1312, 19037], [-1299, 19032], [-1287, 19026],
      [-1274, 19020], [-1261, 19014], [-1248, 19008], [-1235, 19003], [-1222, 19000], [-1208, 18998], [-1194, 18996], [-1180, 18993], [-1167, 18989], [-1153, 18985],
      [-1140, 18980], [-1127, 18974], [-1115, 18967], [-1105, 18958], [-1096, 18948], [-1088, 18936], [-1079, 18925], [-1069, 18915], [-1058, 18907], [-1045, 18901],
      [-1032, 18898], [-1018, 18895], [-1004, 18892], [-991, 18887], [-979, 18880], [-967, 18873], [-956, 18865], [-944, 18857], [-932, 18849], [-921, 18841],
      [-908, 18835], [-895, 18831], [-881, 18827], [-868, 18824], [-854, 18821], [-840, 18818], [-826, 18816], [-813, 18813], [-799, 18810], [-785, 18807],
      [-772, 18804], [-758, 18803], [-744, 18804], [-731, 18810], [-719, 18817], [-709, 18827], [-699, 18837], [-690, 18847], [-681, 18858], [-673, 18870],
      [-664, 18880], [-654, 18891], [-644, 18900], [-633, 18909], [-622, 18917], [-611, 18926], [-599, 18934],
    ],
  },
];
/** So far the way runs on before the start, where they line up, and after the finish, where they come to a stop. */
const RUN_UP = 70;
/** Races at Band-e Amir over open ground and old tracks, against other cars. */
export class LakeRace extends Offroad {
  info: Info;
  protected host: [NpcModel, string];
  protected aim: Pair = ['Finish in the top three'];
  protected way: Line;
  protected start = RUN_UP;
  protected posts: number[] = [];
  protected half = 5;
  protected round = true;
  protected stray = 45;
  protected off0: Pair = ['Off the course'];
  private fans: Npc[] = [];
  constructor(
    L: Life,
    private track: Track,
  ) {
    super(L);
    const { id, title, note, host, pts, prize, start, laps, every, loan } = track,
      curve = new THREE.CatmullRomCurve3(
        pts.map(([x, z]) => new THREE.Vector3(x, 0, z)),
        true,
        'centripetal',
      ),
      one = new Line(curve.getPoints(pts.length * 8).map((v) => [v.x, v.z])),
      n = one.len;
    this.info = { id, title, icon: 'arch', note: [`${note} ${prize[0]} afghani for the first, ${prize[1]} and ${prize[2]} for the next two.`], hours: [7, 18] };
    this.host = host;
    this.prize = prize;
    if (loan) this.loan = loan;
    this.loop = n;
    this.way = rounds(one, start, laps, RUN_UP);
    for (let k = 0; k < laps; k++) {
      for (let s = every; s < n - every / 2; s += every) this.posts.push(RUN_UP + k * n + s);
      this.posts.push(RUN_UP + (k + 1) * n);
    }
  }
  label(): Pair {
    return [this.track.ask];
  }
  protected rivals(run: Run, c: Course) {
    this.fans = crowd(run, c);
    return new Rivals(run, c, this.grid, this.won).cars(this.track.cars, this.track.wide, this.track.ease);
  }
  protected away() {
    this.g.audio.play('cheer', { pos: this.fans[3].position });
  }
  protected line(lap: Lap, n: number): Pair {
    const { laps } = this.track,
      k = n / laps,
      lapped = laps > 1 ? `lap ${Math.min(laps, Math.floor(lap.next / k) + 1)} of ${laps} · ` : '';
    return [`${this.foes!.rank} · ${lapped}${clock(this.t).slice(0, -2)} · gate ${(lap.next % k) + 1} of ${k}`];
  }
  protected home() {
    this.g.audio.play('cheer', { vol: 1 });
    this.g.audio.play('clap', { vol: 0.8 });
    for (const n of this.fans) void n.play('cheer', { loop: true });
  }
  protected told(before: Best | undefined) {
    this.g.ui.toast(
      [`${this.foes!.rank}, ${clock(this.t)}`],
      [(!before ? '' : this.t < before.best ? 'Your best time so far. ' : `Your best is ${clock(before.best)}. `) + this.paid()],
    );
    this.fans = [];
  }
}
export const lakes = (L: Life) => TRACKS.map((t) => new LakeRace(L, t));
