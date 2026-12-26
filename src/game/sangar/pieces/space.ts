/** A place for a fight as plain numbers: where he starts, what stands there, the ways in and who comes when. Nothing of the game is loaded here, so that the simulation of the fight reads the same numbers. */
export type P = [x: number, z: number];
export interface Cover {
  kind: 'bags' | 'wood' | 'stone' | 'car' | 'step';
  at: P;
  yaw: number;
  /** half of its length along x, of its height and of its depth, before it is turned, m */ half: [number, number, number];
  /** m above the ground, for a roof */ up?: number;
}
/** Hangs on its mast at `at`; `y` above the ground, m. */
export interface Lamp {
  at: P;
  y: number;
}
export interface Comer {
  /** here his own head takes over */ at: P;
  /** he sets out here, out of sight, and runs along these points */ from: P[];
  /** a key of ARMY in actors/people.ts */ rank?: 'recruit' | 'raider' | 'soldier' | 'sergeant';
}
export interface Wave {
  /** a word of its own in each fight */ id: string;
  /** s after the wave has begun until the first is at his place; the others follow `GAP` apart */ t: number;
  /** begins when so many of the last ones are left */ when?: number;
  /** or so many s after the last one began */ most?: number;
  men: Comer[];
  /** what his friend calls as it begins */ say?: string;
  /** a dog barks as it begins */ dog?: boolean;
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

/** What the men of a fight do together, on top of what each of them thinks: nobody may stay in one place, and nobody may stand in the open. The simulation runs the same. */
export interface Head {
  s: { alive: boolean; position: { x: number; z: number } };
  able: boolean;
  awake: boolean;
  goal: unknown;
  role: string;
  nerve: number;
  take(r: 'flank' | 'near' | 'press'): void;
}
export interface Stage {
  men: readonly Head[];
  set(o: object, tries?: number): void;
  fair: { open(f: never): number };
}
export interface Way {
  /** s in one place after which somebody sets out to reach him: at the earliest, at the latest */ stay: [number, number];
  /** s in their sight without a break after which they have found the range, and × what they then hit more */ range: [number, number];
}
export const HARD_WAY: Way = { stay: [9, 14], range: [4, 2.2] },
  KIND_WAY: Way = { stay: [14, 22], range: [6, 1.4] };
/** So far he may move and still be in the same place, m. */
const SAME = 4;
export class Together {
  /** where he stays, and since when */ private at = { x: 1e9, z: 1e9 };
  still = 0;
  private wait = 0;
  private sent: Head | null = null;
  private k = 1;
  constructor(
    private w: Stage,
    private me: { position: { x: number; z: number } },
    private rules: Partial<Rules> & { hit?: number },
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
  /** `men`: those who are at their places and think for themselves. */
  update(dt: number) {
    const p = this.me.position,
      l = this.w.men.filter((m) => m.able && m.awake);
    if (Math.hypot(p.x - this.at.x, p.z - this.at.z) > SAME) {
      this.at = { x: p.x, z: p.z };
      this.still = 0;
      this.next();
    } else if (l.length) this.still += dt;
    const [from, more] = this.way.range,
      open = this.w.fair.open(this.me as never),
      k = 1 + Math.round(Math.min(1, Math.max(0, open - from) / 4) * 4) * 0.25 * more;
    if (k !== this.k) {
      this.k = k;
      this.w.set({ ...this.rules, hit: (this.rules.hit ?? 1) * k }, this.tries);
    }
    if (this.still < this.wait || !l.length) return;
    const d = (m: Head) => Math.hypot(m.s.position.x - p.x, m.s.position.z - p.z),
      free = l.filter((m) => !m.goal && m.role === 'hold').sort((a, b) => d(a) - d(b)),
      /* the same one goes on, else the nearest; one stays and keeps him down */ m = this.sent && free.includes(this.sent) ? this.sent : free[0];
    if (!m) return;
    this.still = 0;
    this.next();
    m.take(this.sent === m || l.length < 2 ? (d(m) > 22 ? 'near' : 'flank') : 'flank');
    this.sent = m;
  }
}
