import type { Vehicle } from '../../core/types';
import type { Pair } from '../../core/read';
import type { Look } from '../../vehicles/specs';
import { Line } from '../chapter2/line';
import { gate, type Gate } from './arch';
import type { Run } from '../run';
import type { Course, Lap, Post } from './course';
import type { Body } from './field';
import { Trial, type Mount } from './trial';
/** Several rounds of a closed line one after the other, from `from` metres on it, and `more` metres longer at both ends. */
export function rounds(one: Line, from: number, laps: number, more: number) {
  const n = one.len,
    p: [number, number][] = [];
  for (let s = from - more; s <= from + n * laps + more; s += 5) {
    const q = one.at(((s % n) + n) % n);
    p.push([q.x, q.z]);
  }
  return new Line(p, 5);
}
/** Over open country, where no road leads: gates on ground that loads only as he comes near, his own car or a lent Patrol, and a way back for whoever slides off. */
export abstract class Offroad extends Trial {
  protected abstract way: Line;
  /** Metres along the way: the start, and the gates with the finish as the last one. */
  protected abstract start: number;
  protected abstract posts: number[];
  /** Metres along the way where the starter stands, when he takes everybody to a start far from there. */ protected base?: number;
  /** from the middle to a post */ protected abstract half: number;
  /** a round: the finish is the gate of the start */ protected round = false;
  /** Metres of one round, when there are several: the same gates serve for all of them. */ protected loop = Infinity;
  /** Lent to whoever comes on foot. */ protected loan: Look = 'patrol';
  /** What he is told when he is off the line. */ protected abstract off0: Pair;
  /** Seconds that the way back to the last gate costs. */ protected slip = 0;
  /** So far beside the line he is lost, metres. */ protected stray = 25;
  protected how: Pair = ['Drive through every gate. Press T to start again.'];
  private lost = false;
  private told0 = -1;
  protected get arches() {
    return { ...this.way.at(this.base ?? this.start), half: this.half };
  }
  find() {
    const p = this.way.at(this.base ?? this.start, this.half + 4),
      W = this.g.world;
    return (W.known(p.x, p.z) && this.L.ground(this.info.id, p.x, p.z, 0, 30)) || { ...p, y: W.heightAt(p.x, p.z) };
  }
  build() {
    super.build();
    void this.g.vehicles.soon(this.loan);
  }
  /** To a start far away, sitting in his own car, or that would be put away behind him. */
  protected bring(): Promise<unknown> | null {
    if (this.base === undefined) return null;
    const g = this.g,
      own = (this.kept ??= this.came),
      a = this.way.at(this.start),
      b = this.way.at(this.start - 30);
    if (own) {
      this.left = { x: own.position.x, y: own.position.y, z: own.position.z, yaw: own.yaw };
      if (g.player.vehicle !== own) g.vehicles.enter(own);
      (own as Body).place(b.x, b.z, b.yaw);
    } else {
      if (g.player.vehicle) g.vehicles.exit();
      g.player.teleport(b.x, b.z, b.yaw);
    }
    let t = 0;
    return this.run!.until((dt) => (t += dt) > 12 || (t > 0.3 && g.world.there(a.x, a.z) && g.world.there(b.x, b.z)));
  }
  /** Each gate goes up when he comes near. */
  protected lay(run: Run): Course {
    const g = this.g,
      line = this.way,
      half = this.half,
      post = (s: number): Post => ({ ...line.at(s), s, half }),
      first = post(this.start),
      gates = this.posts.map(post),
      all = [first, ...(this.round ? gates.slice(0, -1) : gates).filter((k) => k.s < this.start + this.loop - 9)],
      up = new Map<Post, Gate>();
    if (this.round) gates.push({ ...first, s: gates.pop()!.s });
    for (const v of [...g.vehicles.list]) if (!v.story && v.driver === 'ai') v.remove();
    run.each(() => {
      const c = g.camera.position;
      let one = true;
      for (const k of all) {
        const d = Math.hypot(k.x - c.x, k.z - c.z);
        if (d < 90) up.get(k)?.wave(g.time + k.s);
        if (!one || d > 450 || up.has(k) || !g.world.known(k.x, k.z)) continue;
        up.set(k, gate(g, k, half, k === first ? 5.2 : undefined));
        one = false;
      }
    }, true);
    run.after(() => up.forEach((k) => k.remove()));
    this.lost = false;
    this.told0 = -1;
    this.lead(first.s, gates[0].s);
    return { line, pts: line.x.map((x, i) => [x, line.z[i]] as [number, number]).filter((_, i) => i % 3 === 0), first, gates, start: first.s, end: gates[gates.length - 1].s, half: () => half };
  }
  /** The arrows follow the line, not the road round it. They look no more than 60 points ahead, so they get it piece by piece. */
  private lead(from: number, to: number) {
    const way: [number, number][] = [];
    for (let s = Math.max(0, from - 30); s < Math.min(this.way.len, to + 130); s += 10) {
      const p = this.way.at(s);
      way.push([p.x, p.z]);
    }
    this.help = { way };
  }
  /** Whether this race is for such a car. */ protected fits(v: Vehicle) {
    return v.kind !== 'motorbike';
  }
  /** The car he got out of here, or the nearest of his own. */
  protected get came(): Vehicle | undefined {
    const W = this.L.wheels,
      s = this.spot,
      all: (Vehicle | null | undefined)[] = [W.last, ...W.near(s.x, s.z, 40).map((r) => W.car(r))];
    return (
      all.find(
        (v) =>
          v &&
          /* a lent one is gone after its round */ this.g.vehicles.list.includes(v) &&
          !v.dead &&
          this.fits(v) &&
          v.health > v.maxHealth * 0.4 &&
          Math.hypot(v.position.x - s.x, v.position.z - s.z) < 40,
      ) ?? undefined
    );
  }
  protected async saddle(run: Run, c: Course): Promise<Mount> {
    const g = this.g,
      at = this.spot0(c);
    await run.guard(g.vehicles.soon(this.loan));
    const m = this.take('car', at, () => run.car('lent', 'hilux', { ...at, y: g.world.floorAt(at.x, at.z) }, { keep: true, look: this.loan }), this.came);
    let t = 0;
    /* after the way back from the far side */ await run.until((dt) => (t += dt) > 8 || (t > 0.3 && g.world.there(at.x, at.z)));
    return m;
  }
  /** Off the line he may look for his own way up again, or go back to the last gate. */
  protected during(run: Run, c: Course, lap: Lap, _dt: number) {
    const g = this.g,
      v = this.mount?.car as Body | undefined;
    if (!v) return;
    if (lap.next !== this.told0) {
      this.told0 = lap.next;
      this.lead(lap.next ? c.gates[lap.next - 1].s : c.start, lap.goal.s);
      if (!this.lost && g.player.vehicle === v) g.ui.way(this.help.way || null);
    }
    const p = v.position,
      q = c.line.near(p.x, p.z, lap.at, 60),
      a = c.line.at(q.s),
      lost = q.off > this.stray || (q.off > 10 && g.world.heightAt(a.x, a.z) - p.y > 6);
    if (lost !== this.lost) {
      this.lost = lost;
      if (lost) run.goal(this.off0, [`Press R: back to the last gate${this.slip ? `, ${this.slip} seconds lost` : ''}`], this.help);
      else run.goal(this.aim, this.how, this.help);
    }
    if (!lost || g.player.vehicle !== v || g.ui.blocking || !g.input.take('KeyR')) return;
    const s = lap.next ? c.gates[lap.next - 1].s + 3 : c.start - 7,
      to = c.line.at(s);
    v.place(to.x, to.z, to.yaw);
    lap.at = s;
    lap.missed = false;
    this.t += this.slip;
    g.player.camera.yaw = to.yaw;
    if (this.slip) g.ui.count(`+${this.slip}`, 1.3);
  }
}
