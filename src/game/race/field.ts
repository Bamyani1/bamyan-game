import * as THREE from 'three';
import type { Npc, NpcModel, Vehicle } from '../../core/types';
import { plate } from '../chapter2/props';
import { drop } from '../life/things';
import { BIKE, type Run } from '../run';
import { walled, type Course } from './course';
/** `lead`: metres they would like to be ahead of Jan Mohsen, by share of the round; `lo` and `hi`: how far they bend their own speed for it. So the field stays together, but a slow rider is left behind. */
export interface Rider {
  id: string;
  name: string;
  model: NpcModel;
  color: number;
  speed: number;
  grip: number;
  lane: number;
  lead: [number, number][];
  lo: number;
  hi: number;
}
export const RIDERS: Rider[] = [
  {
    id: 'nilofar',
    name: 'Nilofar',
    model: 'woman_b',
    color: 0x1c6f7d,
    speed: 19.4,
    grip: 1.05,
    lane: -0.7,
    lead: [
      [0, 10],
      [0.3, 34],
      [0.65, 42],
      [0.88, 24],
      [1, 7],
    ],
    lo: 0.83,
    hi: 1.14,
  },
  {
    id: 'karim',
    name: 'Karim',
    model: 'man_a',
    color: 0x23262b,
    speed: 18.8,
    grip: 1,
    lane: 0.9,
    lead: [
      [0, 14],
      [0.4, 40],
      [1, 40],
    ],
    lo: 0.84,
    hi: 1.12,
  },
  {
    id: 'yusuf',
    name: 'Yusuf',
    model: 'man_c',
    color: 0x8a5a14,
    speed: 17.6,
    grip: 0.96,
    lane: -1.4,
    lead: [
      [0, 6],
      [0.35, 16],
      [0.7, -4],
      [1, -16],
    ],
    lo: 0.74,
    hi: 1.1,
  },
  {
    id: 'taher',
    name: 'Taher',
    model: 'man_b',
    color: 0x1c2f55,
    speed: 17.2,
    grip: 0.92,
    lane: 1.5,
    lead: [
      [0, 2],
      [0.3, 4],
      [0.6, -14],
      [1, -34],
    ],
    lo: 0.72,
    hi: 1.09,
  },
  {
    id: 'sabir',
    name: 'Sabir',
    model: 'elder_man',
    color: 0x5b1d1a,
    speed: 16.6,
    grip: 0.9,
    lane: 0.3,
    lead: [
      [0, -2],
      [0.4, -18],
      [1, -60],
    ],
    lo: 0.72,
    hi: 1.08,
  },
];
export type Racer = Rider & {
  v: Vehicle;
  s: number;
  ai: { mode: 'flee'; points: [number, number][]; speed: number; race: { grip: number; lane: number; wide?: number } };
  /** fast cars: how hard they take a bend, and that they bend this too, not only their speed */ bend?: number;
  flat: boolean;
};
export type Body = Vehicle & { place(x: number, z: number, yaw: number): void; who: number };
export const PLACE = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
const lerp = (t: [number, number][], f: number) => {
  let i = 1;
  while (i < t.length - 1 && t[i][0] < f) i++;
  const [a, b] = t[i - 1],
    [c, d] = t[i];
  return b + (d - b) * Math.max(0, Math.min(1, (f - a) / (c - a)));
};
/** Places on the grid, two by two behind the first gate; Jan Mohsen has the last one. */
export const grid = (c: Course, i: number) => {
  const p = c.line.at(c.start - 5 - (i >> 1) * 4.2, i & 1 ? 1.7 : -1.7);
  return { x: p.x, z: p.z, y: 0, yaw: p.yaw };
};
const number = (m: Run, v: Vehicle, n: number) => {
  const p = plate(n);
  v.root.add(p);
  m.after(() => {
    p.removeFromParent();
    drop(p);
    (p.material as THREE.Material).dispose();
  });
};
/** The others on their motorbikes at the start. */
export async function enlist(m: Run, c: Course, list: Rider[]): Promise<Racer[]> {
  const RD = (m.g.vehicles as unknown as { ctx: { models: { riders: { add(n: string): Promise<number> } } } }).ctx.models.riders,
    out: Racer[] = [];
  for (const [i, r] of list.entries()) {
    const v = m.car(r.id, 'motorbike', grid(c, i), { color: r.color, health: 400 }) as Body;
    v.who = await m.guard(RD.add(r.model));
    number(m, v, i + 1);
    v.setAi({ mode: 'park' });
    out.push({ ...r, v, s: 0, flat: false, ai: { mode: 'flee', points: c.pts, speed: r.speed, race: { grip: r.grip, lane: r.lane } } });
  }
  return out;
}
/** The red one with his number. `own`: one that is there already. */
export function mount(m: Run, c: Course, own?: Vehicle, id = 'bike') {
  const at = grid(c, 5),
    v = own ?? m.car(id, 'motorbike', at, { keep: true, health: 130, color: BIKE });
  if (own) (own as Body).place(at.x, at.z, at.yaw);
  number(m, v, 6);
  return v;
}
/** Off they go, one shortly after the other. */
export function off(m: Run, riders: Racer[]) {
  riders.forEach((r, i) => {
    let w = 0.12 + i * 0.07;
    m.each((dt) => {
      if (w >= 0 && (w -= dt) < 0) r.v.setAi(r.ai);
    });
  });
}
/** The share of his own speed that a rival rides at `s`, with Jan Mohsen at `at`. */
export const share = (r: Rider, s: number, at: number, part: number, ease = 0, more = 0) =>
  Math.max(r.lo - ease, Math.min(r.hi + more, 1 + more + (at + lerp(r.lead, part) - s) / 110));
/** Where he is on the round, and how fast he wants to be. `ease`: how much slower the slow ones may get. */
export function pace(r: Racer, c: Course, at: number, part: number, ease = 0, more = 0) {
  const q = r.v.position;
  r.s = c.line.near(q.x, q.z, r.s, 80, 20).s;
  const k = share(r, r.s, at, part, ease, more);
  r.ai.speed = r.speed * k;
  if (r.bend) r.ai.race.grip = r.bend * k;
  if (r.v.health < 120) r.v.health = 120;
}
/** People on both sides of the start, a step back from the road, and some at the gates further on. */
export function crowd(m: Run, c: Course) {
  const out: Npc[] = [];
  const C: [NpcModel, number, number][] = [
    ['man_a', 9, 1.6],
    ['boy', 11, -1.4],
    ['woman_c', 14, 1.9],
    ['man_b', 17, -1.7],
    ['elder_man', 20, 1.5],
    ['woman_a', -9, 2.1],
    ['man_c', -13, -1.8],
    ['boy', -3, 1.5],
    ['man_b', 25, 1.7],
    ['woman_c', 23, -2],
  ];
  for (const [i, [q, d, r]] of C.entries()) {
    const s = c.first.s + d,
      h = c.half(s),
      a = c.line.at(s, Math.sign(r) * (h + Math.abs(r)));
    const n = m.person(
      'fan' + i,
      q,
      'Neighbour',
      { x: a.x, z: a.z, y: m.g.world.floorAt(a.x, a.z), yaw: a.yaw + (r > 0 ? Math.PI / 2 : -Math.PI / 2) },
      { anim: ['cheer', 'idle_look', 'talk_a', 'cheer', 'idle_look', 'wave'][i % 6] },
    );
    out.push(n);
  }
  stands(m, c);
  return out;
}
/** Neighbours who wait beside some of the gates. They come and go out of his sight. */
function stands(m: Run, c: Course) {
  const g = m.g,
    at = c.gates.filter((_, i) => i === 3 || i === 7 || i === 9 || i === 12).map((k) => ({ k, who: [] as Npc[], done: false })),
    M: NpcModel[] = ['man_b', 'boy', 'woman_c', 'man_a', 'elder_man'];
  let wait = 0;
  m.each((dt) => {
    if ((wait -= dt) > 0) return;
    wait = 0.5;
    const p = g.player.position;
    for (const [j, a] of at.entries()) {
      const d = Math.hypot(a.k.x - p.x, a.k.z - p.z);
      if (!a.who.length && !a.done && d < 240) {
        a.done = true;
        for (let i = 0; i < 5; i++) {
          const e = i % 2 ? 1 : -1,
            q = c.line.at(a.k.s + 3 + i * 1.7, e * (a.k.half + 0.7 + (i % 3) * 0.5));
          if (g.vehicles.parkedAt(q.x, q.z, 0.4) || walled(g, q.x, q.z)) continue;
          const n = g.npcs.spawn({
            model: M[(i + j) % 5],
            x: q.x,
            z: q.z,
            yaw: q.yaw + (e > 0 ? Math.PI / 2 : -Math.PI / 2),
            story: true,
            anim: i % 3 === 1 ? 'wave' : 'cheer',
          });
          a.who.push(n);
        }
      } else if (a.who.length && a.done && d < 30) {
        a.done = false;
        g.audio.play('cheer', { pos: a.who[0].position, vol: 0.7 });
        g.audio.play('clap', { pos: a.who[0].position, vol: 0.6 });
      } else if (a.who.length && d > 260) {
        a.done = true;
        for (const n of a.who.splice(0)) n.remove();
      }
    }
  }, true);
  m.after(() => at.forEach((a) => a.who.splice(0).forEach((n) => n.remove())));
}
