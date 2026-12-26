import type { GunId } from './types';
/** What the hands and the moving parts do while a gun is loaded or worked by hand. Times are shares of the whole, 0..1. */
export type Place = 'home' | 'mag' | 'pouch' | 'bolt' | 'gate' | 'cover' | 'top';
/** t, x, y, z, turn about x, turn about z */ export type Move = [t: number, x: number, y: number, z: number, rx?: number, rz?: number];
export interface Script {
  L?: [number, Place][];
  R?: [number, Place][];
  parts?: Record<string, Move[]>;
  /** the magazine on its way: 0 in the gun, 1 at the pouch, where the old one goes away and the new one comes from; turn about x */ mag?: [
    t: number,
    away: number,
    rx?: number,
  ][];
  /** parts that are not there between two moments */ gone?: Record<string, [number, number]>;
  sounds?: [number, string][];
  /** the rounds are in */ full?: number;
  /** an empty case flies out */ shell?: number;
  /** the whole gun: t, barrel up, to his left, roll to his left, and x, y, z in metres */ tilt?: [number, number, number, number, number, number, number][];
}
export interface Ways {
  /** the eye looks this far over the notch, so that the front post stands in it, m */ lift?: number;
  /** what the left hand holds moves with this part */ foreOn?: string;
  /** travel of bolt or slide with each shot */ slide?: [part: string, z: number];
  load: Script;
  empty?: Script;
  each?: Script;
  work?: Script;
}
const TILT: Script['tilt'] = [
  [0, 0, 0, 0, 0, 0, 0],
  [0.14, 0.2, 0.12, -0.42, 0.02, 0.01, 0],
  [0.45, 0.24, 0.14, -0.5, 0.02, 0, 0],
  [0.7, 0.2, 0.12, -0.42, 0.02, 0.01, 0],
  [0.76, 0.24, 0.1, -0.3, 0.02, 0.02, 0],
  [1, 0, 0, 0, 0, 0, 0],
];
/** A box magazine from below; `rock`: it tips out forward; `right`: the handle is on the right and the right hand pulls it. */
const magazine = (o: {
  rock?: number;
  bolt?: [string, number];
  right?: boolean;
  out?: string;
  in?: string;
  back?: string;
  fwd?: string;
}): Pick<Ways, 'load' | 'empty'> => {
  const k = o.rock ?? 0,
    squeeze = (s: Script, f: number): Script => ({
      ...s,
      L: s.L!.map(([t, p]) => [t * f, p]),
      mag: s.mag!.map(([t, a, r]) => [t * f, a, r]),
      sounds: s.sounds!.map(([t, n]) => [t * f, n]),
      full: s.full! * f,
      tilt: s.tilt!.map(([t, ...q]) => [t * f, ...q] as [number, number, number, number, number, number, number]),
    });
  const load: Script = {
    L: [
      [0, 'home'],
      [0.15, 'mag'],
      [0.8, 'mag'],
      [0.96, 'home'],
    ],
    mag: [
      [0.17, 0, 0],
      [0.24, 0.06, k],
      [0.4, 1, k],
      [0.52, 1, k],
      [0.68, 0.07, k],
      [0.77, 0, 0],
    ],
    sounds: [
      [0.18, o.out ?? 'mag_out'],
      [0.72, o.in ?? 'mag_in'],
    ],
    full: 0.76,
    tilt: TILT,
  };
  if (!o.bolt) return { load };
  const e = squeeze(load, 0.78),
    [part, z] = o.bolt;
  e.L = o.right ? [...e.L!.slice(0, 3), [0.74, 'home']] : [...e.L!.slice(0, 3), [0.78, 'bolt'], [0.9, 'bolt'], [1, 'home']];
  if (o.right)
    e.R = [
      [0.68, 'home'],
      [0.8, 'bolt'],
      [0.9, 'bolt'],
      [1, 'home'],
    ];
  e.parts = {
    [part]: [
      [0.8, 0, 0, 0],
      [0.86, 0, 0, z],
      [0.885, 0, 0, z],
      [0.905, 0, 0, 0],
    ],
  };
  e.sounds!.push([0.82, o.back ?? 'bolt_back'], [0.885, o.fwd ?? 'bolt_fwd']);
  return { load, empty: e };
};
/** The right hand lifts the bolt, pulls it back and shuts it again. */
const boltwork = (lift: number, z: number): Script => ({
  R: [
    [0.1, 'home'],
    [0.27, 'bolt'],
    [0.8, 'bolt'],
    [0.97, 'home'],
  ],
  parts: {
    bolt: [
      [0.26, 0, 0, 0],
      [0.36, 0, 0, 0, 0, lift],
      [0.5, 0, 0, z, 0, lift],
      [0.58, 0, 0, z, 0, lift],
      [0.7, 0, 0, 0, 0, lift],
      [0.79, 0, 0, 0],
    ],
  },
  sounds: [
    [0.36, 'bolt_back'],
    [0.6, 'bolt_fwd'],
  ],
  shell: 0.48,
  tilt: [
    [0.1, 0, 0, 0, 0, 0, 0],
    [0.4, 0.04, -0.03, 0.1, 0, -0.01, 0],
    [0.75, 0.03, -0.02, 0.07, 0, -0.01, 0],
    [1, 0, 0, 0, 0, 0, 0],
  ],
});
const SHUT: Move[] = [[0, 0, 0, 0]];
const belt = (cover: number, z: number): Pick<Ways, 'load' | 'empty'> => ({
  load: {
    L: [
      [0, 'home'],
      [0.08, 'cover'],
      [0.2, 'cover'],
      [0.27, 'mag'],
      [0.56, 'mag'],
      [0.62, 'gate'],
      [0.7, 'gate'],
      [0.75, 'cover'],
      [0.83, 'cover'],
      [0.92, 'home'],
    ],
    R: [
      [0.82, 'home'],
      [0.88, 'bolt'],
      [0.95, 'bolt'],
      [1, 'home'],
    ],
    parts: {
      cover: [
        [0.1, 0, 0, 0],
        [0.19, 0, 0, 0, cover],
        [0.75, 0, 0, 0, cover],
        [0.82, 0, 0, 0],
      ],
      bolt: [
        [0.89, 0, 0, 0],
        [0.92, 0, 0, z],
        [0.935, 0, 0, z],
        [0.95, 0, 0, 0],
      ],
    },
    mag: [
      [0.28, 0],
      [0.31, 0.06],
      [0.39, 1],
      [0.45, 1],
      [0.54, 0.05],
      [0.57, 0],
    ],
    gone: { belt: [0.24, 0.64] },
    sounds: [
      [0.12, 'break_open'],
      [0.3, 'mag_out'],
      [0.55, 'mag_in'],
      [0.64, 'belt_in'],
      [0.8, 'break_shut'],
      [0.89, 'bolt_back'],
      [0.935, 'bolt_fwd'],
    ],
    full: 0.82,
    tilt: [
      [0, 0, 0, 0, 0, 0, 0],
      [0.1, 0.06, 0.2, -0.16, 0, -0.03, 0],
      [0.8, 0.08, 0.22, -0.2, 0, -0.03, 0],
      [1, 0, 0, 0, 0, 0, 0],
    ],
  },
});
const shells: Script = {
  L: [
    [0, 'pouch'],
    [0.42, 'gate'],
    [0.68, 'gate'],
    [1, 'pouch'],
  ],
  sounds: [[0.5, 'shell_in']],
  full: 0.6,
  tilt: [
    [0, 0.16, 0.1, 0.5, 0, 0, 0],
    [0.55, 0.19, 0.1, 0.55, 0, 0.012, 0],
    [1, 0.16, 0.1, 0.5, 0, 0, 0],
  ],
};
const PISTOL = { bolt: ['slide', -0.03] as [string, number], out: 'pistol_mag_out', in: 'pistol_mag_in', back: 'slide_back', fwd: 'slide_fwd' };
export const WAYS: Record<GunId, Ways> = {
  ak: { slide: ['bolt', -0.1], ...magazine({ rock: -0.35, bolt: ['bolt', -0.1], right: true }) },
  m4: { lift: 0, slide: ['bolt', -0.06], ...magazine({ bolt: ['bolt', -0.06] }) },
  m16: { lift: 0, slide: ['bolt', -0.06], ...magazine({ bolt: ['bolt', -0.06] }) },
  scar: { lift: 0, slide: ['bolt', -0.08], ...magazine({ bolt: ['bolt', -0.08] }) },
  mp5: { lift: 0, slide: ['bolt', -0.05], ...magazine({ rock: -0.12, bolt: ['bolt', -0.05] }) },
  svd: { slide: ['bolt', -0.1], ...magazine({ rock: -0.3, bolt: ['bolt', -0.1], right: true }) },
  m82: { slide: ['bolt', -0.12], ...magazine({ rock: -0.1, bolt: ['bolt', -0.12], right: true }) },
  makarov: { lift: 0.0018, slide: ['slide', -0.03], ...magazine(PISTOL) },
  m1911: { lift: 0.0018, slide: ['slide', -0.035], ...magazine(PISTOL) },
  enfield: {
    work: boltwork(-1.15, -0.09),
    load: {
      L: [
        [0.16, 'home'],
        [0.3, 'pouch'],
        [0.38, 'pouch'],
        [0.52, 'top'],
        [0.68, 'top'],
        [0.82, 'home'],
      ],
      R: [
        [0, 'home'],
        [0.1, 'bolt'],
        [0.26, 'bolt'],
        [0.36, 'home'],
        [0.68, 'home'],
        [0.76, 'bolt'],
        [0.92, 'bolt'],
        [1, 'home'],
      ],
      parts: {
        bolt: [
          [0.1, 0, 0, 0],
          [0.15, 0, 0, 0, 0, -1.15],
          [0.23, 0, 0, -0.09, 0, -1.15],
          [0.77, 0, 0, -0.09, 0, -1.15],
          [0.86, 0, 0, 0, 0, -1.15],
          [0.91, 0, 0, 0],
        ],
      },
      gone: { clip: [0.7, 0.34] },
      sounds: [
        [0.15, 'bolt_back'],
        [0.56, 'clip_in'],
        [0.8, 'bolt_fwd'],
      ],
      full: 0.66,
      tilt: [
        [0, 0, 0, 0, 0, 0, 0],
        [0.14, 0.12, 0.1, 0.12, 0, -0.03, 0],
        [0.8, 0.14, 0.1, 0.14, 0, -0.03, 0],
        [1, 0, 0, 0, 0, 0, 0],
      ],
    },
  },
  m24: {
    work: boltwork(-1.05, -0.1),
    load: { ...shells },
    each: {
      ...shells,
      L: [
        [0, 'pouch'],
        [0.42, 'top'],
        [0.68, 'top'],
        [1, 'pouch'],
      ],
      parts: { bolt: [[0, 0, 0, -0.1, 0, -1.05]] },
      tilt: [
        [0, 0.1, 0.08, 0.12, 0, -0.03, 0],
        [1, 0.1, 0.08, 0.12, 0, -0.03, 0],
      ],
    },
  },
  pump: {
    foreOn: 'fore_end',
    work: {
      parts: {
        fore_end: [
          [0.2, 0, 0, 0],
          [0.38, 0, 0, -0.09],
          [0.48, 0, 0, -0.09],
          [0.66, 0, 0, 0],
        ],
        bolt: [
          [0.2, 0, 0, 0],
          [0.38, 0, 0, -0.08],
          [0.48, 0, 0, -0.08],
          [0.66, 0, 0, 0],
        ],
      },
      sounds: [
        [0.24, 'pump_back'],
        [0.5, 'pump_fwd'],
      ],
      shell: 0.36,
      tilt: [
        [0.15, 0, 0, 0, 0, 0, 0],
        [0.4, 0.05, 0, -0.06, 0, -0.012, -0.012],
        [0.8, 0, 0, 0, 0, 0, 0],
      ],
    },
    load: shells,
    each: shells,
  },
  double: {
    lift: 0.016,
    foreOn: 'barrels',
    load: {
      L: [
        [0.2, 'home'],
        [0.34, 'pouch'],
        [0.42, 'pouch'],
        [0.54, 'gate'],
        [0.66, 'gate'],
        [0.76, 'home'],
      ],
      parts: {
        barrels: [
          [0.04, 0, 0, 0],
          [0.17, 0, 0, 0, 0.6],
          [0.78, 0, 0, 0, 0.6],
          [0.9, 0, 0, 0],
        ],
        lever: [[0, 0, 0, 0]],
      },
      sounds: [
        [0.05, 'break_open'],
        [0.56, 'shell_in'],
        [0.63, 'shell_in'],
        [0.86, 'break_shut'],
      ],
      full: 0.68,
      shell: 0.17,
      tilt: [
        [0, 0, 0, 0, 0, 0, 0],
        [0.18, 0.3, 0.06, 0, 0, -0.02, 0],
        [0.76, 0.34, 0.06, 0, 0, -0.02, 0],
        [0.9, 0.02, 0, 0, 0, 0, 0],
        [1, 0, 0, 0, 0, 0, 0],
      ],
    },
  },
  pkm: { slide: ['bolt', -0.12], ...belt(1.2, -0.12) },
  m249: { lift: 0, slide: ['bolt', -0.1], ...belt(1.1, -0.1) },
  dshk: {
    load: {
      parts: { belt: SHUT },
      sounds: [
        [0.1, 'break_open'],
        [0.5, 'belt_in'],
        [0.85, 'break_shut'],
      ],
      full: 0.9,
    },
  },
};
const ease = (x: number) => x * x * (3 - 2 * x);
/** Value of a track at t: held before the first and after the last key, soft in between. */
export function track(l: readonly (readonly (number | undefined)[])[], t: number, out: number[]) {
  const n = l.length;
  let i = 0;
  while (i < n && l[i][0]! <= t) i++;
  const b = l[Math.min(i, n - 1)],
    a = l[Math.max(0, i - 1)],
    k = a === b || i === 0 || i === n ? 0 : ease((t - a[0]!) / Math.max(1e-5, b[0]! - a[0]!)),
    from = i === 0 ? b : a;
  for (let j = 1; j < 7; j++) {
    const x = from[j] ?? 0;
    out[j - 1] = x + ((b[j] ?? 0) - x) * k;
  }
  return out;
}
/** Two places of a hand and how far it is between them. */
export function hand(l: [number, Place][] | undefined, t: number): [Place, Place, number] {
  if (!l) return ['home', 'home', 0];
  let i = 0;
  while (i < l.length && l[i][0] <= t) i++;
  if (i === 0) return [l[0][1], l[0][1], 0];
  if (i === l.length) return [l[i - 1][1], l[i - 1][1], 0];
  const a = l[i - 1],
    b = l[i];
  return [a[1], b[1], ease((t - a[0]) / Math.max(1e-5, b[0] - a[0]))];
}
