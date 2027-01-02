/** Students on the benches and on the grass, by day and never on a Friday; pupils in school yards, before noon and after one; people who wait at hospitals. Those who walk come with the street life (kabul/life.ts). How many: a guess. */
import type { Ambient, Soul } from "../../../../actors/ambient";
import type { Game, NpcModel } from "../../../../core/types";
import { give } from "../../../../actors/loads";
import { curve } from "../../../life";
/** x, z, height, and the way he looks on a bench; on the grass three or four sit round the spot */
export interface Spot {
  x: number;
  z: number;
  y: number;
  a?: number;
  /** not a student: somebody who waits at a hospital, or a pupil in the yard */ who?:
    "sick" | "boys" | "girls";
}
const HOURS: [number, number][] = [
    [0, 0],
    [7.3, 0],
    [8.2, 0.35],
    [10, 0.5],
    [12, 0.85],
    [13.5, 0.7],
    [15.5, 0.5],
    [17, 0.25],
    [18, 0],
    [24, 0],
  ],
  /* two shifts, before twelve and after one: how many are in the yard at once is a guess */ PUPILS: [
    number,
    number,
  ][] = [
    [0, 0],
    [7, 0],
    [7.4, 1],
    [8.2, 0.35],
    [9.9, 0.9],
    [11.6, 1],
    [12.2, 0.1],
    [12.8, 0.3],
    [13.1, 1],
    [14, 0.4],
    [16, 0.9],
    [16.8, 0],
    [24, 0],
  ],
  WAITING: [number, number][] = [
    [0, 0.2],
    [5, 0.25],
    [7.5, 0.9],
    [12, 1],
    [15, 0.7],
    [18, 0.5],
    [21, 0.3],
    [24, 0.2],
  ],
  MEN: NpcModel[] = ["man_a", "man_b", "man_c"],
  WOMEN: NpcModel[] = ["woman_a", "woman_b", "woman_c"],
  SEE = 80,
  MOST = 18;
/** The same lot for the same spot in the same hour. */
const lot = (i: number, h: number) =>
  (((i * 0.754877 + Math.floor(h) * 0.569841) % 1) + 1) % 1;
export function students(g: Game, spots: Spot[]) {
  const here = new Map<number, Soul[]>();
  let t = 0,
    from = [1e9, 1e9];
  const leave = (A: Ambient, i: number) => {
    for (const s of here.get(i) ?? []) A.drop(s);
    here.delete(i);
  };
  /** One or two with a bag, or a family on the ground. */
  const wait = (A: Ambient, s: Spot, r: number) => {
      const sits = r > 0.7,
        a = s.a!;
      return (r > 0.35 ? [0, 1] : [0]).map((k) => {
        const q = A.add(
          sits ? "sit" : "stand",
          A.model((r * 10 + k) % 2 < 1 ? MEN : WOMEN),
          s.x + k * 0.8 * Math.cos(a),
          s.z - k * 0.8 * Math.sin(a),
          a + (k ? -0.5 : 0.3),
        );
        if (sits) void q.p.play("sit_ground", { loop: true });
        else if (!k && r < 0.6) {
          give(q.p, "bag");
          q.bag = q.p.act;
        }
        return q;
      });
    },
    pupils = (A: Ambient, s: Spot, r: number) =>
      (r > 0.25 ? [0, 1] : [0]).map((k) => {
        const a = s.a! + k * Math.PI,
          q = A.add(
            "stand",
            s.who === "girls" ? "girl" : "boy",
            s.x + (k ? Math.sin(s.a!) : 0),
            s.z + (k ? Math.cos(s.a!) : 0),
            a,
          );
        A.day.satchel(q);
        return q;
      });
  const come = (A: Ambient, i: number, s: Spot) => {
    const r = lot(i * 7 + 3, 1),
      who = r < 0.6 ? MEN : WOMEN,
      n =
        s.a === undefined
          ? 3 + (r > 0.3 && r < 0.75 ? 1 : 0)
          : r > 0.45
            ? 2
            : 1,
      l: Soul[] = [];
    if (s.who) {
      here.set(i, s.who === "sick" ? wait(A, s, r) : pupils(A, s, r));
      return;
    }
    for (let k = 0; k < n; k++) {
      if (s.a === undefined) {
        const a = r * 6 + (k * 6.283) / n,
          q = A.add(
            "sit",
            A.model(who),
            s.x + Math.sin(a) * 0.95,
            s.z + Math.cos(a) * 0.95,
            a + Math.PI,
          );
        void q.p.play("sit_ground", { loop: true });
        l.push(q);
        continue;
      }
      const side = n > 1 ? (k ? 0.42 : -0.42) : 0.2,
        x = s.x + Math.cos(s.a) * side,
        z = s.z - Math.sin(s.a) * side,
        q = A.add("inside", A.model(who), x, z, s.a, { hx: x, hz: z }),
        p = q.p;
      p.yaw = s.a;
      p.position.x = x;
      p.position.z = z;
      p.position.y = p.floor = p.root.position.y = s.y;
      void p.play("sit_chair", { loop: true });
      l.push(q);
    }
    here.set(i, l);
  };
  return (dt: number) => {
    if ((t -= dt) > 0) return;
    t = 0.4;
    const A = (g.npcs as unknown as { ambient?: Ambient }).ambient,
      P = g.player.position;
    if (!A || typeof P?.x !== "number") return;
    const jump = Math.hypot(P.x - from[0], P.z - from[1]) > 60,
      h = g.sky.time,
      off = typeof g.missions?.active === "string",
      wants = {
        sick: off ? 0 : curve(WAITING, h) * (A.folk.week.friday ? 0.6 : 1),
        school: off || !A.folk.week.school ? 0 : curve(PUPILS, h),
        campus: off || A.folk.week.friday ? 0 : curve(HOURS, h),
      },
      want = (s: Spot) =>
        wants[s.who === "sick" ? "sick" : s.who ? "school" : "campus"];
    from = [P.x, P.z];
    let n = 0;
    for (const [i, l] of here) {
      const s = spots[i],
        d = Math.hypot(s.x - P.x, s.z - P.z);
      if (
        d > SEE + 25 ||
        l.some((q) => !A.souls.includes(q)) ||
        (lot(i, h) >= want(s) && A.hidden(s.x, s.y, s.z, d))
      )
        leave(A, i);
      else n += l.length;
    }
    spots.forEach((s, i) => {
      if (n >= MOST || here.has(i) || lot(i, h) >= want(s)) return;
      const d = Math.hypot(s.x - P.x, s.z - P.z);
      if (d > SEE || (!jump && d < 62 && !A.hidden(s.x, s.y + 1, s.z, d)))
        return;
      if ((s.a === undefined || s.who) && A.busyAt(s.x, s.z, 1)) return;
      come(A, i, s);
      n += here.get(i)!.length;
    });
  };
}
