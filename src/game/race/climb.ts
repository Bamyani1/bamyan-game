import type { Pair } from '../../core/read';
import type { NpcModel, Vehicle } from '../../core/types';
import { Line } from '../chapter2/line';
import { gate, type Gate } from '../chapter2/props';
import type { Best } from '../free';
import type { Info } from '../life/act';
import type { Run } from '../run';
import type { Course, Lap, Post } from './course';
import type { Body } from './field';
import { Trial, clock, type Mount } from './trial';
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
/** Metres along it: the start, the gates, the finish on the road. None on the knife edge between 1230 and 1350. */
const START = 16,
  GATES = [192, 356, 568, 756, 952, 1128, 1356, 1520, 1696, 1896, 2060, 2280, 2630],
  /** from the middle to a post */ HALF = 4.6;
/** Seconds, and afghani for whoever needs no more than that. */
const PRIZES: [number, number][] = [
  [180, 500],
  [215, 300],
  [260, 150],
];
/** Seconds that the way back to the last gate costs. */
const SLIP = 10;
const short = (t: number) => clock(t).slice(0, -2);
/** Over the mountain against the clock, in the car he came with or in a lent Patrol. */
export class Climb extends Trial {
  info: Info = {
    id: 'climb',
    title: 'The mountain climb',
    icon: 'flag',
    note: [
      `Over the ridge behind the airport against the clock, in your own car or a lent Patrol. ${PRIZES.map(([t, n]) => `${n} afghani under ${short(t)}`).join(', ')}.`,
    ],
    hours: [6, 19],
  };
  protected host: [NpcModel, string] = ['man_c', 'The starter'];
  protected how: Pair = ['Drive through every gate. Press T to start again.'];
  /** The arrows follow the ridge, not the road round it. */ protected help = { way: PTS };
  private way = new Line(PTS);
  private lost = false;
  protected get aim(): Pair {
    return [this.record ? `Beat your best: ${this.record}` : `Over the mountain in under ${short(PRIZES[2][0])}`];
  }
  protected get arches() {
    return { ...this.way.at(START), half: HALF };
  }
  find() {
    const p = this.way.at(START, HALF + 4),
      W = this.g.world;
    return (W.known(p.x, p.z) && this.L.ground(this.info.id, p.x, p.z, 0, 30)) || { ...p, y: W.heightAt(p.x, p.z) };
  }
  label(): Pair {
    return ['Drive the mountain climb'];
  }
  /** The far gates stand on ground that is not loaded yet: each goes up when he comes near. */
  protected lay(run: Run): Course {
    const g = this.g,
      line = this.way,
      post = (s: number): Post => ({ ...line.at(s), s, half: HALF }),
      first = post(START),
      gates = GATES.map(post),
      up = new Map<Post, Gate>();
    for (const v of [...g.vehicles.list]) if (!v.story && v.driver === 'ai') v.remove();
    run.each(() => {
      const c = g.camera.position;
      let one = true;
      for (const k of [first, ...gates]) {
        const d = Math.hypot(k.x - c.x, k.z - c.z);
        if (d < 90) up.get(k)?.wave(g.time + k.s);
        if (!one || d > 450 || up.has(k) || !g.world.known(k.x, k.z)) continue;
        up.set(k, gate(g, k, HALF, k === first ? 5.2 : undefined));
        one = false;
      }
    }, true);
    run.after(() => up.forEach((k) => k.remove()));
    this.lost = false;
    return { line, pts: PTS, first, gates, start: START, end: GATES[GATES.length - 1], half: () => HALF };
  }
  /** The car he got out of here, or the nearest of his own. */
  private get came(): Vehicle | undefined {
    const W = this.L.wheels,
      s = this.spot,
      all: (Vehicle | null | undefined)[] = [W.last, ...W.near(s.x, s.z, 40).map((r) => W.car(r))];
    return (
      all.find(
        (v) =>
          v &&
          /* a lent one is gone after its round */ this.g.vehicles.list.includes(v) &&
          !v.dead &&
          v.kind !== 'motorbike' &&
          v.health > v.maxHealth * 0.4 &&
          Math.hypot(v.position.x - s.x, v.position.z - s.z) < 40,
      ) ?? undefined
    );
  }
  build() {
    super.build();
    void this.g.vehicles.soon('patrol');
  }
  protected async saddle(run: Run, c: Course): Promise<Mount> {
    const g = this.g,
      at = c.line.at(c.start - 7);
    await run.guard(g.vehicles.soon('patrol'));
    const m = this.take('car', at, () => run.car('lent', 'hilux', { ...at, y: g.world.floorAt(at.x, at.z) }, { keep: true, look: 'patrol' }), this.came);
    let t = 0;
    /* after the way back from the far side */ await run.until((dt) => (t += dt) > 8 || (t > 0.3 && g.world.there(at.x, at.z)));
    return m;
  }
  /** Off the ridge he may look for his own way up again, or go back to the last gate for ten seconds. */
  protected during(run: Run, c: Course, lap: Lap) {
    const g = this.g,
      v = this.mount?.car as Body | undefined;
    if (!v) return;
    const p = v.position,
      q = c.line.near(p.x, p.z, lap.at, 60),
      a = c.line.at(q.s),
      lost = q.off > 25 || (q.off > 10 && g.world.heightAt(a.x, a.z) - p.y > 6);
    if (lost !== this.lost) {
      this.lost = lost;
      if (lost) run.goal(['Off the ridge'], [`Press R: back to the last gate, ${SLIP} seconds lost`], this.help);
      else run.goal(this.aim, this.how, this.help);
    }
    if (!lost || g.player.vehicle !== v || g.ui.blocking || !g.input.take('KeyR')) return;
    const s = lap.next ? c.gates[lap.next - 1].s + 3 : c.start - 7,
      to = c.line.at(s);
    v.place(to.x, to.z, to.yaw);
    lap.at = s;
    lap.missed = false;
    this.t += SLIP;
    g.player.camera.yaw = to.yaw;
    g.ui.count(`+${SLIP}`, 1.3);
  }
  protected line(lap: Lap, n: number): Pair {
    const p = PRIZES.find(([t]) => this.t < t);
    return [`${clock(this.t)} · gate ${Math.min(lap.next + 1, n)} of ${n}${p ? ` · ${p[1]} afghani until ${short(p[0])}` : ''}`];
  }
  protected home() {
    this.g.ui.count(clock(this.t), 2.2);
    this.g.audio.play('whistle', { vol: 0.7 });
  }
  protected told(before: Best | undefined) {
    const n = PRIZES.find(([t]) => this.t <= t)?.[1] ?? 0,
      best = !before ? '' : this.t < before.best ? 'Your best time so far. ' : `Your best is ${clock(before.best)}. `;
    this.L.pay(n);
    this.g.ui.toast([`${this.info.title}: ${clock(this.t)}`], [best + (n ? `${n} afghani in prize money.` : `Prize money begins under ${short(PRIZES[2][0])}.`)]);
  }
}
