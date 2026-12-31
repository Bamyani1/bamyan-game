import type { Kind } from '../../../combat/kinds';
import type { V3 } from '../../../core/types';
/** A place for a fight as plain numbers: where he starts, what stands there, the ways in and who comes when. Nothing of the game is loaded here, so that the simulation of the fight reads the same numbers. */
export type P = [x: number, z: number];
export interface Cover {
  kind: 'bags' | 'wood' | 'stone' | 'car' | 'step';
  at: P;
  yaw: number;
  /** half of its length along x, of its height and of its depth, before it is turned, m */ half: [number, number, number];
  /** m above the ground, for a roof */ up?: number;
  /** what one sees of it; left out: bags, boards, stone or a car, as `kind` says */ look?: 'cart' | 'sacks' | 'tyres' | 'barrels';
}
/** Hangs on its mast at `at`; `y` above the ground, m. */
export interface Lamp {
  at: P;
  y: number;
  /** weaker than the usual 30, for a lamp close to a wall */ power?: number;
}
export interface Comer {
  /** here his own head takes over */ at: P;
  /** he sets out here, out of sight, and runs along these points */ from: P[];
  /** a key of ARMY in actors/people.ts */ rank?: 'recruit' | 'raider' | 'soldier' | 'sergeant';
  /** a special one, with the look of his type: nobody who is there already takes his place */ kind?: Kind;
}
/** What shows a way before anybody comes out of it: a shop opens, somebody walks there with a torch, the car there switches its headlights on, a dog barks. */
export interface Omen {
  kind: 'shutter' | 'torch' | 'beam' | 'dog';
  at: P;
  /** a torch behind a corner: the wall it shines on, which he can see */ lit?: P;
}
export interface Wave {
  /** a word of its own in each fight */ id: string;
  /** s after the wave has begun until the first is at his place; the others follow `GAP` apart */ t: number;
  /** begins when so many of the last ones are left */ when?: number;
  /** or so many s after the last one began */ most?: number;
  men: Comer[];
  /** what his friend calls as it begins */ say?: string;
  /** a dog barks as it begins */ dog?: boolean;
  /** seen or heard `SHOWN` s before the first of them sets out */ omen?: Omen;
  /** a pickup brings them: from, to, m/s */ ride?: { from: P; to: P; speed: number };
}
export interface Rules {
  sight: number;
  hunt?: number;
  hot: boolean;
  flank?: boolean;
  grenades: boolean;
  most?: number;
}
export interface Space {
  id: string;
  start: { at: P; yaw: number };
  /** the crate with the guns, and how it is turned */ crate: { at: P; yaw: number };
  /** where he stands when the fight begins, for the simulation */ stand: P;
  cover: Cover[];
  /** what others set down there and one can hide behind: only the simulation has to be told */ there?: Cover[];
  lamps: Lamp[];
  rules: Rules;
  waves: Wave[];
  /** a call for a quiet moment after so many s, and its words */ tip?: { t: number; say: string };
  /** men call out, his friend warns him */ words?: boolean;
}
export const GAP = 0.7,
  /** s from the omen of a way until somebody comes out there */ SHOWN = 3.2,
  /** the fight ends at the latest after so many s */ LIMIT = 100,
  /** so near to the crate he is there, m */ NEAR = 2.3;
const TALL = 0.6,
  start = { at: [218, -229.8] as P, yaw: Math.PI / 2 },
  crate = { at: [253.6, -239.4] as P, yaw: 0.13 },
  stand: P = [252.6, -238.2],
  bags = (x: number, z: number, yaw: number, l: number): Cover => ({ kind: 'bags', at: [x, z], yaw, half: [l, TALL, 0.22] }),
  wood = (x: number, z: number, yaw: number, d: number): Cover => ({ kind: 'wood', at: [x, z], yaw, half: [0.9, TALL, d] });
/** One lamp at each way in, a second one before the dark shops in the west, one at the crate: in both places, so that only place and men differ. */
const LAMPS: Lamp[] = [
  { at: [226.6, -225.2], y: 3.3 },
  { at: [216.6, -223.6], y: 3.2 },
  { at: [243.6, -256], y: 3.6 },
  { at: [274, -231.4], y: 3.8 },
  { at: [243.7, -219.4], y: 3.4 },
  { at: [255.4, -241.2], y: 2.9 },
];
/** Across his way to the crate. */ const S: P = [240, -235],
  SY = 1.88,
  step = (k: number, h: number): Cover => ({
    kind: 'step',
    at: [S[0] + Math.sin(SY) * k * 0.42, S[1] + Math.cos(SY) * k * 0.42],
    yaw: SY,
    half: [1.2, h / 2, 0.21],
  });
export const NEW: Space = {
  id: 'new',
  start,
  crate,
  stand,
  cover: [
    /* A, B, C */ bags(245.4, -233.2, 1.45, 1.25),
    bags(259.6, -232.4, 1.45, 1.25),
    bags(250.6, -230.9, 0.02, 1),
    bags(229, -231.6, 1.35, 1),
    { kind: 'car', at: [214, -231.6], yaw: 1.5, half: [0.9, 0.72, 2.2] },
    { ...wood(221, -225.7, 0, 0.35), half: [1, TALL, 0.35] },
    wood(236, -227.6, 0.3, 0.3),
    wood(240, -251, 0, 0.3),
    wood(272, -234, 1.3, 0.4),
    wood(280, -240, 1.4, 0.4),
    /* up to the roof */ { kind: 'stone', at: [243.1, -216.4], yaw: 0, half: [0.75, 0.5, 0.78] },
    { kind: 'stone', at: [243.1, -218], yaw: 0, half: [0.75, 1, 0.78] },
    ...[0.2, 0.4, 0.6, 0.4, 0.2].map((h, i) => step(i - 2, h)),
  ],
  lamps: LAMPS,
  rules: { sight: 60, hot: true, flank: true, grenades: false, most: 2 },
  waves: [
    {
      id: 'west',
      t: 3,
      say: 'Two men! At the shop!',
      men: [
        {
          at: [223, -224.6],
          from: [
            [220.6, -219.6],
            [220.4, -222.6],
          ],
        },
        {
          at: [224.6, -224.6],
          from: [
            [221.4, -219.2],
            [220.6, -222.6],
          ],
        },
      ],
    },
    {
      id: 'north',
      t: 2.5,
      when: 1,
      most: 30,
      say: 'The lane! Behind the light!',
      men: [
        {
          at: [241, -272],
          from: [
            [235.5, -277.6],
            [240.5, -276.6],
          ],
        },
        {
          at: [240, -273.5],
          from: [
            [234, -277.8],
            [239.4, -277],
          ],
        },
      ],
    },
    {
      id: 'east',
      /* the pickup drives in for 4 s, then they get out */ t: 6,
      when: 1,
      most: 30,
      say: 'Truck! Off the road!',
      ride: { from: [324, -240], to: [287, -238.6], speed: 13 },
      men: [
        { at: [286, -237], from: [] },
        { at: [287, -238.5], from: [] },
      ],
    },
    {
      id: 'south',
      t: 4,
      when: 1,
      most: 30,
      say: 'Behind you! The alley!',
      dog: true,
      men: [{ at: [241.8, -211], from: [[250.5, -210.6]] }],
    },
  ],
  tip: { t: 8, say: "Up! The roof's free!" },
  words: true,
};
/** Today: the police post of the second mission and its eight men, four at once and four after 16 s. */
const far = (...l: P[]): Comer[] => l.map((at) => ({ at, from: [] }));
export const OLD: Space = {
  id: 'old',
  start,
  crate,
  stand,
  cover: [
    [206, -223.4, 1.5, 4],
    [229, -231.6, 1.35, 4],
    [245.4, -233.2, 1.45, 5],
    [259.6, -232.4, 1.45, 5],
    [250.6, -230.9, 0.02, 4],
  ].map(([x, z, yaw, n]): Cover => ({ kind: 'bags', at: [x, z], yaw, half: [n * 0.25, 0.46, 0.2] })),
  lamps: LAMPS,
  rules: { sight: 17, hunt: 17, hot: true, grenades: false },
  waves: [
    { id: 'ring', t: 0, men: far([318, -240], [188, -224], [302, -243], [209, -196]) },
    { id: 'more', t: 0, when: -1, most: 16, men: far([326, -243], [180, -223], [240, -272], [239, -203]) },
  ],
  words: false,
};
export const SPACES = { old: OLD, new: NEW };
/** Is it time for this wave? `since`: s since the last one began, `alive`: how many are left of all, `out`: all of the last ones are out. */
export const due = (w: Wave, since: number, alive: number, out: boolean) => (out && alive <= (w.when ?? 99)) || since > (w.most ?? 1e9);
const long = (l: P[]) => l.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0);
/** s after its wave has begun until man `k` of it sets out, running `pace` m/s. */
export const sets = (w: Wave, k: number, pace: number) => Math.max(w.omen ? SHOWN : 0, w.t - long([...w.men[k].from, w.men[k].at]) / pace) + k * GAP;

/** What the men of a fight do together, on top of what each of them thinks: nobody may stay in one place, nobody may stand in the open, and whoever hides is fetched. The simulation runs the same. */
interface Spot3 {
  x: number;
  y: number;
  z: number;
}
export interface Head {
  s: {
    alive: boolean;
    position: Spot3;
    rest(on: boolean): void;
    go(way: { x: number; z: number }[], o?: { run?: boolean }): unknown;
  };
  able: boolean;
  awake: boolean;
  goal: unknown;
  role: string;
  nerve: number;
  sees(f: never): boolean;
  take(r: 'flank' | 'near' | 'press'): void;
}
export interface Stage {
  men: readonly Head[];
  set(o: object, tries?: number): void;
  alarm(): void;
  wall(a: never, b: never): boolean;
  ground: { way(a: never, b: never): { done: boolean; out: { way: { x: number; z: number }[] } | null } };
  fair: { open(f: never): number };
}
export interface Way {
  /** s in one place after which somebody sets out to reach him: at the earliest, at the latest */ stay: [number, number];
  /** s in their sight without a break after which they have found the range, and × what they then hit more */ range: [number, number];
  /** s upright in one place after which they know it: from then on they have the range as soon as he shows himself there */ known: number;
  /** and × how much quicker and harder they hit whoever stands upright there */ bold: number;
}
export const HARD_WAY: Way = { stay: [9, 14], range: [4, 2.2], known: 8, bold: 2.2 },
  KIND_WAY: Way = { stay: [14, 22], range: [6, 1.4], known: 14, bold: 1 },
  /** s without anybody seeing him until one comes for him */ HIDDEN = 20;
/** So far he may move and still be in the same place, m. */
const SAME = 4;
/** Nothing between them, and it is wider than a crack in a wall. */
export function open(a: Spot3, b: Spot3, wall: (a: Spot3, b: Spot3) => boolean, up = 0) {
  const l = Math.hypot(b.x - a.x, b.z - a.z) || 1,
    x = ((b.z - a.z) / l) * 0.25,
    z = ((a.x - b.x) / l) * 0.25,
    at = (p: Spot3, k: number) => (p as V3).clone().set(p.x + x * k, p.y + up, p.z + z * k),
    free = (k: number) => !wall(at(a, k), at(b, k));
  return free(0) && (free(1) || free(-1));
}
export class Together {
  /** where he stays, and since when */ private at = { x: 1e9, z: 1e9 };
  still = 0;
  /** s that he has stood upright in this place in the fight; ducking wins them back */ private stood = 0;
  /** s since anybody saw him */ unseen = 0;
  private wait = 0;
  /** how often somebody set out while he stayed */ private turns = 0;
  private sent: Head | null = null;
  private k = 1;
  private bold = false;
  /** who goes to him, and the way he asked for */ private led: { m: Head; t: number; ask: number; job: ReturnType<Stage['ground']['way']> | null } | null =
    null;
  private vain = 0;
  /** he found no way to him, twice */ onLost: (m: Head) => void = () => {};
  constructor(
    private w: Stage,
    private me: { position: Spot3; crouching?: boolean },
    private rules: Partial<Rules> & { hit?: number; react?: number; gap?: number; harm?: number },
    private tries = 0,
    private way: Way = HARD_WAY,
    private random: () => number = Math.random,
  ) {
    this.next();
    w.set(rules, tries);
  }
  private next() {
    const [a, b] = this.way.stay;
    this.wait = a + this.random() * (b - a);
  }
  private far(m: Head) {
    const p = this.me.position;
    return Math.hypot(m.s.position.x - p.x, m.s.position.z - p.z);
  }
  private clear(m: Head) {
    return open(m.s.position, this.me.position, (a, b) => this.w.wall(a as never, b as never), 1.5);
  }
  /** He stands there upright for so long that the next ones don't wait for their turn. */ get rooted() {
    return this.way.bold > 1 && this.stood > this.way.known + 2;
  }
  /** Straight to where he hides, until they see each other. */
  private fetch(dt: number) {
    const q = this.led!,
      s = q.m.s;
    if (!s.alive) return void (this.led = null);
    q.t += dt;
    let lost = q.t > 16;
    if (q.job?.done) {
      const way = q.job.out?.way;
      q.job = null;
      if (way?.length) void s.go(way, { run: this.far(q.m) > 18 });
      else lost = true;
    } else if (!q.job && (q.ask -= dt) <= 0) {
      q.ask = 2.5;
      q.job = this.w.ground.way(s.position as never, this.me.position as never);
    }
    const there = this.far(q.m) < 30 && this.clear(q.m);
    if (!there && !lost) return;
    this.led = null;
    this.unseen = lost ? HIDDEN - 3 : HIDDEN / 2;
    this.vain = lost ? this.vain + 1 : 0;
    if (this.vain > 1) {
      this.vain = 0;
      this.onLost(q.m);
    }
    s.rest(false);
    this.w.alarm();
  }
  /** `men`: those who are at their places and think for themselves. */
  update(dt: number, men: readonly Head[] = this.w.men) {
    const p = this.me.position,
      l = men.filter((m) => m.able && m.awake);
    if (Math.hypot(p.x - this.at.x, p.z - this.at.z) > SAME) {
      this.at = { x: p.x, z: p.z };
      this.still = this.stood = this.turns = 0;
      this.next();
    } else if (l.length) {
      this.still += dt;
      this.stood = this.me.crouching ? Math.max(0, this.stood - 2 * dt) : this.stood + dt;
    }
    const [first, more] = this.way.range,
      open = this.w.fair.open(this.me as never),
      /* every rifle is on whoever stands in a place they know */ bold = this.stood > this.way.known,
      [from, rise] = bold ? [0.2, 1] : [first, 4],
      k = 1 + Math.round(Math.min(1, Math.max(0, open - from) / rise) * 4) * 0.25 * more;
    if (k !== this.k || bold !== this.bold) {
      this.k = k;
      this.bold = bold;
      const { react = 1, gap = 0.9, harm = 0.45, hit = 1 } = this.rules,
        q = bold ? this.way.bold : 1;
      this.w.set({ ...this.rules, hit: hit * k, react: react / q, gap: gap / q, harm: harm * q }, this.tries);
    }
    this.unseen = !l.length || l.some((m) => m.sees(this.me as never)) ? 0 : this.unseen + dt;
    if (this.led) return this.fetch(dt);
    const near = (a: Head, b: Head) => this.far(a) - this.far(b);
    if (this.unseen > HIDDEN) {
      const m = [...l].sort(near)[0];
      m.s.rest(true);
      this.led = { m, t: 0, ask: 0, job: null };
      return;
    }
    if (this.still < this.wait || !l.length) return;
    const free = l.filter((m) => !m.goal && m.role === 'hold').sort(near),
      /* the same one goes on, else the nearest; one stays and keeps him down */ m = this.sent && free.includes(this.sent) ? this.sent : free[0];
    if (!m) return;
    this.still = 0;
    this.next();
    /* they shoot at each other from place to place without an end: he goes up to him */ if (++this.turns > 2) m.take('press');
    else m.take((this.sent === m || l.length < 2) && this.far(m) > 22 ? 'near' : 'flank');
    this.sent = m;
  }
}
