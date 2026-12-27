import type { Pair } from '../../../../core/read';
import type { Run } from '../../../run';
import { flat, V } from '../../noise';
import { Trail, type Sign } from '../../pieces/trail';
import { day } from './common';
import { Flock } from './flock';
import { say } from './say';
import { Seekers, type Seeker } from './seekers';
import { LOST } from './track_words';
import { runs } from './work';
/** What scenes one and two share: the trail from the shepherd's fire over the high meadow, the flock up there, and the three who follow it. Made anew after each loss. */
const at = (l: [number, number][], o: Omit<Sign, 'x' | 'z'>) => l.map(([x, z]): Sign => ({ x, z, ...o }));
const LOW = at(
    [
      [-2702.4, -161.2],
      [-2707, -161.6],
      [-2712.5, -162.4],
      [-2718.8, -162],
      [-2722.4, -158.7],
      [-2727.4, -161.2],
      [-2732.5, -164],
      [-2738, -164.8],
      [-2743.4, -164.4],
      [-2748.8, -163.6],
      [-2755, -164.6],
      [-2761, -163.6],
      [-2765.2, -162.8],
    ],
    { blood: 0.6 },
  ),
  /** the eight that the sheep have to tread out */ STRIP = at(
    [
      [-2769, -161.8],
      [-2772.8, -160.4],
      [-2776.6, -158.8],
      [-2780.4, -158.6],
      [-2784.2, -160.6],
      [-2788, -163],
      [-2791.8, -164],
      [-2795.8, -165],
    ],
    { blood: 0.6 },
  ),
  /** then the grass is short and dry: a drop here and there */ DRY = at(
    [
      [-2803, -166.8],
      [-2811, -168.4],
      [-2820, -170],
      [-2830, -172],
      [-2840, -174],
      [-2850, -175.4],
    ],
    { blood: 0.8, dry: true },
  );
export const FIRST = LOW.length,
  COUNT = STRIP.length;
/** so much of a print has to be trodden out, and how quickly one sheep does it */ const GONE = 0.55,
  TREADS = 0.95,
  /** that many wiped out in a row, and nobody finds the trail again */ LOSES = 3,
  /** they bend down at each print, seconds */ READS = 2.2,
  /** the other two keep so far to the side of the first, metres */ ASIDE = 9;
export class Hill {
  S: Seekers;
  trail: Trail;
  herd: Flock;
  /** the first of them has read the trail to its end */ onRead: () => void = () => {};
  /** they stop following it, for a scene or for good */ hold = false;
  /** the last prints stay open for now: he is to choose what becomes of them */ keep = false;
  /** which print the first of them has reached */ read = 0;
  private hunting = false;
  /** when he ran last */ ran = -99;
  constructor(private m: Run) {
    const d = day(m),
      g = m.g;
    this.S = new Seekers(m, d.fog);
    this.trail = d.trail = new Trail(m, [...LOW, ...STRIP, ...DRY], { from: 1 });
    this.herd = new Flock(m, { x: -2769, z: -152.6 });
    this.S.hidden = () => this.herd.hides;
    const draw = (l: Parameters<Seekers['draw']>[0]) => this.S.draw(l);
    d.extra.add(draw);
    m.after(() => d.extra.delete(draw));
    m.each((dt) => {
      if (runs(m)) this.ran = g.time;
      for (let i = FIRST; i < FIRST + (this.keep ? COUNT / 2 : COUNT); i++) if (this.trail.covered(i) < 1) this.trail.cover(i, this.trail.covered(i) + this.herd.over(this.trail.signs[i], 1.35) * TREADS * dt);
    }, true);
    this.S.onFound = (by) => this.lose(by, g.time - this.ran < 7 ? LOST.heard : LOST.seen);
    this.S.onHit = () => m.fail(...LOST.hit);
  }
  /** A moment in which one sees who has found him. */
  lose(by: Seeker, why: [Pair, Pair]) {
    if (this.herd.list.some((s) => flat(s.b, this.m.g.player.position) < 6)) {
      say(this.m, 'm3-48', { at: () => by.pos, now: true });
      why = why === LOST.seen ? LOST.flock : why;
    }
    let t = 0;
    this.m.each((dt) => {
      if ((t += dt) > 1.7) this.m.fail(...why);
    }, true);
  }
  /** Is this print of the strip gone? */
  gone(i: number) {
    return this.trail.covered(FIRST + i) >= GONE;
  }
  get wiped() {
    let n = 0;
    for (let i = 0; i < COUNT; i++) if (this.gone(i)) n++;
    return n;
  }
  /** The first print of the strip that is still open, as a place. */
  open() {
    for (let i = 0; i < COUNT; i++) if (!this.gone(i)) return this.sign(FIRST + i);
    return null;
  }
  sign(i: number) {
    const s = this.trail.signs[i];
    return V(s.x, this.m.g.world.heightAt(s.x, s.z), s.z);
  }
  /** They read the trail from print to print: the first of them on it, two beside him. Where the sheep have been they stand and search. */
  hunt(from = 0) {
    if (this.hunting) return;
    this.hunting = true;
    /* it ends with the mission */ this.follow(from).catch(() => {});
  }
  private async follow(from: number) {
    const T = this.trail,
      [one, ...rest] = this.S.list,
      end = FIRST + COUNT,
      free = () => this.m.until(() => !this.hold);
    for (let i = from; i < end; i++) {
      await free();
      let k = i;
      while (k < end && T.covered(k) >= GONE) k++;
      const s = T.signs[Math.min(k, end - 1)],
        was = T.signs[Math.max(0, i - 1)];
      if (k - i >= LOSES || (k >= end && k > i)) return void this.wander(was);
      if (k > i) await one.walk([{ x: was.x - 2, z: was.z + 3.5, how: 'up', wait: 2.6 }, { x: was.x - 3, z: was.z - 3.5, how: 'up', wait: 2.6 }]);
      await free();
      rest.forEach((q, j) => {
        const z = s.z + (j ? -ASIDE : ASIDE * 0.8);
        if (!q.deaf) void q.walk([{ x: s.x + 4 + j * 3, z, how: 'up', wait: 1.5 }]);
      });
      if (!(await one.walk([{ ...s, how: 'down', wait: READS }]))) {
        i = k - 1;
        continue;
      }
      this.read = i = k;
    }
    this.onRead();
  }
  /** The trail is gone: to and fro, nowhere in particular, and never on past the sheep. */
  private wander(p: { x: number; z: number }) {
    for (const [j, q] of this.S.list.entries()) {
      const go = async () => {
        for (let n = 0; q.up && !this.hold && n < 40; n++) {
          const a = n * 2.1 + j * 2;
          if (!(await q.walk([{ x: p.x + 3 + Math.cos(a) * 6, z: p.z + (j - 1) * 9 + Math.sin(a) * 4, how: n % 2 ? 'down' : 'up', wait: 3 }]))) return;
        }
      };
      if (!q.deaf) void go();
    }
  }
}
export const hill = (m: Run) => (m.data.tracks ??= new Hill(m)) as Hill;
