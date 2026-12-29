import type { Game } from '../../core/types';
import { gate, type Gate } from '../chapter2/props';
import { Line } from '../chapter2/line';
import type { Run } from '../run';
/** One round: east below the cliff, north bridge, back through the bazaar, west bridge, home. The start and the finish are the same gate. */
export const ROUND: [number, number][] = [
  [-935, -561],
  [-215, -668],
  [445, -651],
  [651, -493],
  [601, -311],
  [560, -266],
  [60, -214],
  [-267, -82],
  [-331, -553],
  [-475, -636],
  [-990, -560],
];
/** Metres along the round where a gate should stand; it moves a little to where there is room. */
export const GATES = [340, 620, 900, 1250, 1500, 1690, 1850, 2050, 2400, 2680, 2980, 3320, 3600, 3950];
/** Where a gate stands, `s` metres along the way. */
export type Post = Pick<Gate, 'x' | 'z' | 'yaw' | 'half'> & { s: number };
/** A way through gates; on a round the start and the finish are the same gate. */
export interface Course {
  line: Line;
  pts: [number, number][];
  first: Post;
  gates: Post[];
  start: number;
  end: number;
  /** from the middle of the way to the post of a gate there */ half(s: number): number;
}
const inside = (p: number[], x: number, z: number) => {
  let k = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) k = !k;
  return k;
};
/** In a house, or with a shoulder in its wall. */
export const walled = (g: Game, x: number, z: number) =>
  g.world.buildings.some(
    (b) =>
      Math.abs(b.p[0] - x) < 60 &&
      Math.abs(b.p[1] - z) < 60 &&
      [
        [0, 0],
        [0.7, 0],
        [-0.7, 0],
        [0, 0.7],
        [0, -0.7],
      ].some(([a, c]) => inside(b.p, x + a, z + c)),
  );
/** From the middle of the way to the post of a gate there; `wide`: at least so far. */
export const halfAt = (g: Game, p: { x: number; z: number }, wide = 0) => Math.max(wide, (g.world.nearestRoad(p.x, p.z, 10, 0)?.road.w ?? 7) / 2 + 0.7);
/** Sets the gates up, at `at` metres along the round; each moves a little to where there is room. Only on a black screen: the cars of the street go. */
export function lay(
  m: Run,
  pts: [number, number][],
  at: number[],
  o: { start?: number; /** at least so wide, from the middle to a post */ wide?: number } = {},
): Course {
  const g = m.g,
    W = g.world;
  for (const v of [...g.vehicles.list]) if (!v.story && v.driver === 'ai') v.remove();
  const line = new Line(pts),
    gates: (Gate & { s: number })[] = [];
  const half = (s: number) => halfAt(g, line.at(s), o.wide);
  const stand = (s: number, tall?: number) => {
    for (let k = 0; k < 24; k++) {
      const q = s + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 3,
        h = half(q),
        p = line.at(q),
        bad = [-h, h].some((r) => {
          const e = line.at(q, r);
          return (
            g.vehicles.parkedAt(e.x, e.z, 0.7) ||
            W.wetAt(e.x, e.z) > 0.3 ||
            W.buildings.some((b) => Math.abs(b.p[0] - e.x) < 40 && Math.abs(b.p[1] - e.z) < 40 && inside(b.p, e.x, e.z))
          );
        });
      const a = line.at(q - 14).yaw,
        c = line.at(q + 14).yaw;
      if (bad || Math.abs(Math.atan2(Math.sin(a - c), Math.cos(a - c))) > 0.35) continue;
      const t = Object.assign(gate(g, p, h, tall), { s: q });
      m.after(() => t.remove());
      return t;
    }
    return null;
  };
  const first = stand(o.start ?? 45, 5.2)!;
  for (const s of at) {
    const t = stand(s);
    if (t) gates.push(t);
  }
  const end = line.near(first.x, first.z, line.len - 60, 200).s;
  gates.push({ ...first, s: end, yaw: line.at(end).yaw });
  let t = 0;
  m.each((dt) => {
    t += dt;
    for (const k of gates) if (Math.hypot(k.x - g.camera.position.x, k.z - g.camera.position.z) < 90) k.wave(t + k.s);
  }, true);
  return { line, pts, first, gates, start: first.s, end, half };
}
/** How far he has come, and through which gates. */
export class Lap {
  next = 0;
  /** metres along the round */ at: number;
  /** he rode past the next gate and has to go back */ missed = false;
  private side = -1;
  constructor(
    private c: Course,
    p: { x: number; z: number },
  ) {
    this.at = c.line.near(p.x, p.z, 0, 60).s;
  }
  get goal() {
    return this.c.gates[this.next];
  }
  /** What counts against the others: never more than the next gate allows. */
  get sure() {
    return Math.min(this.at, (this.goal ?? this.c.gates[this.next - 1]).s + 6);
  }
  get share() {
    return Math.max(0, (this.sure - this.c.start) / (this.c.end - this.c.start));
  }
  get last() {
    return this.next === this.c.gates.length - 1;
  }
  step(p: { x: number; z: number }): 'gate' | 'home' | 'missed' | null {
    const c = this.c.line.near(p.x, p.z, this.at, 50, 40);
    if (c.off < 40) this.at = c.s;
    const a = this.goal,
      dx = p.x - a.x,
      dz = p.z - a.z,
      f = dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw),
      off = Math.abs(dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw));
    if (Math.abs(f) < 12 && off < a.half + 0.7 && f >= 0 !== this.side >= 0 && (f >= 0 || this.missed)) {
      this.next++;
      this.side = -1;
      this.missed = false;
      return this.next >= this.c.gates.length ? 'home' : 'gate';
    }
    this.side = f;
    if (this.missed || f <= 16 || Math.hypot(dx, dz) >= 70 || this.at <= a.s + 10) return null;
    this.missed = true;
    return 'missed';
  }
}
