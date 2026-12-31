import type { Game } from '../../../../core/types';
import type { Spot } from '../../../kit';
import type { Post } from '../../pieces/clock';
import { nextCall, pass, type Night, type State } from '../../pieces/clock';
import { HILL, type HillId } from './words';
/** Where the three guns stand, measured on the real ground, and all numbers of the night. */
export type P2 = [x: number, z: number];
export interface Bags {
  at: P2;
  /** the long side turns with it; 0: along x */ yaw: number;
  n: number;
}
/** Metres from the gun: to its side, and ahead towards the cliff. */
export interface Watch {
  stops: { s: number; f: number; wait: number; /** 0 looks to the cliff, 1 to the side, 2 back */ look: number }[];
  gun?: 'ak' | 'enfield';
}
export interface Hill {
  id: HillId;
  gun: P2;
  /** what it points at */ aim: P2;
  start: { x: number; z: number; yaw: number };
  way: P2[];
  /** where the friends wait: a wall from where they see the gun */ wall: P2;
  bags: Bags[];
  men: Watch[];
  /** two more, when they are awake */ more: P2[];
  /** behind the first sandbags: open ground before a machine gun, and a way behind the houses to its side; none at the library, where the last 15 m on every side are bare */ nest?: P2;
}
const NEAR: Watch[] = [
  { stops: [{ s: 2.4, f: -3.3, wait: 9, look: 0 }] },
  {
    stops: [
      { s: -4.6, f: -6.2, wait: 7, look: 0.4 },
      { s: 5.6, f: -6.8, wait: 7, look: -0.5 },
    ],
  },
  {
    stops: [
      { s: 4.8, f: 3.5, wait: 9, look: 0 },
      { s: -3.6, f: 3.6, wait: 8, look: 0.2 },
    ],
    gun: 'enfield',
  },
  {
    stops: [
      { s: -8.4, f: -1.5, wait: 9, look: 1 },
      { s: -7.6, f: 2.4, wait: 7, look: 0.5 },
    ],
    gun: 'enfield',
  },
];
export const HILLS: Record<HillId, Hill> = {
  view: {
    id: 'view',
    gun: [28, 111],
    aim: [-216, -949],
    start: { x: 22, z: 153, yaw: -2.57 },
    way: [
      [13, 139],
      [2, 124],
    ],
    wall: [2, 121],
    bags: [
      { at: [19, 118], yaw: 0.35, n: 5 },
      { at: [30, 122], yaw: -0.2, n: 5 },
    ],
    men: NEAR,
    more: [
      [18, 113],
      [33, 117],
    ],
    nest: [19.5, 116.5],
  },
  lib: {
    id: 'lib',
    gun: [-372, 893],
    aim: [-1001.8, -714.6],
    start: { x: -394, z: 957, yaw: 2.06 },
    way: [
      [-377, 948],
      [-377, 932],
    ],
    wall: [-380, 922],
    bags: [
      { at: [-377, 905], yaw: 0.15, n: 6 },
      { at: [-366, 906], yaw: -0.2, n: 5 },
    ],
    men: NEAR.map((w) => ({ ...w, stops: w.stops.map((q) => ({ ...q, s: -q.s, look: -q.look })) })),
    more: [
      [-382, 900],
      [-362, 901],
    ],
  },
  yurt: {
    id: 'yurt',
    gun: [-594, 300],
    aim: [-1001.8, -714.6],
    start: { x: -600, z: 382, yaw: 3.05 },
    way: [
      [-600, 364],
      [-598.5, 349],
      [-597, 341],
    ],
    wall: [-598, 335],
    bags: [
      { at: [-600, 313], yaw: 0, n: 6 },
      { at: [-588, 313], yaw: 0, n: 6 },
      { at: [-580, 303], yaw: Math.PI / 2, n: 6 },
    ],
    men: NEAR,
    more: [
      [-602, 308],
      [-582, 300],
    ],
    nest: [-600, 311.5],
  },
};
export const IDS: HillId[] = ['view', 'lib', 'yurt'];
export const yawOf = (h: Hill) => Math.atan2(h.aim[0] - h.gun[0], h.aim[1] - h.gun[1]);
/** Beside (s) and before (f) the gun. */
export const by = (h: Hill, s: number, f: number): P2 => {
  const y = yawOf(h);
  return [h.gun[0] + Math.cos(y) * s + Math.sin(y) * f, h.gun[1] - Math.sin(y) * s + Math.cos(y) * f];
};
export const on = (g: Game, [x, z]: P2, yaw = 0): Spot => ({ x, z, yaw, y: g.world.floorAt(x, z) });

// ---- the night ----
export const T = {
  start: 210,
  sun: 345,
  strike: 4,
  /** so near is a call that it is worth waiting for */ soon: 6,
  cut: 256,
  /** the two waves on Yurt Hill */ east: 316,
  south: 328,
};
const CALLS: Record<HillId, number> = { view: 0, lib: 15, yurt: 15 };
export const posts = (): Post[] => IDS.map((id) => ({ id, name: HILL[id], first: CALLS[id], every: 30, state: 'calls' as State }));
const WALK: Record<string, number> = { 'start-yurt': 18, 'start-view': 21, 'start-lib': 29, 'view-yurt': 10, 'lib-yurt': 10, 'lib-view': 15 };
export const walk = (from: HillId | 'start', to: HillId) => (from === to ? 0 : from === 'start' ? WALK['start-' + to] : WALK[[from, to].sort().join('-')]);
export const fresh = (): Night => ({ min: T.start, cover: 1, state: Object.fromEntries(IDS.map((id) => [id, 'calls' as State])) });
export interface Look {
  id: HillId;
  arrive: number;
  /** let them call first */ wait?: number;
  strike: number;
  awake: boolean;
  /** Kaka answers */ covered?: number;
  missed?: number;
}
/** What will happen in this order, if everything goes quietly. The same rules as in play. */
export function foresee(order: HillId[]): Look[] {
  const P = posts(),
    n = fresh(),
    o: Look[] = [];
  let from: HillId | 'start' = 'start';
  const tell = (p: Post, how: string, at: number) => {
    const l = o.find((q) => q.id === p.id);
    if (l && how !== 'quiet') {
      if (how === 'covered') l.covered ??= at;
      else l.missed ??= at;
    }
  };
  for (const id of order) {
    pass(P, n, n.min + walk(from, id), tell);
    const l: Look = { id, arrive: n.min, strike: 0, awake: n.state[id] === 'awake' },
      c = nextCall(
        P.find((p) => p.id === id)!,
        n.min,
      );
    if (!l.awake && c - n.min < T.soon) {
      l.wait = c;
      pass(P, n, c + 0.5, tell);
    }
    o.push(l);
    pass(P, n, n.min + T.strike, tell);
    l.strike = n.min;
    l.awake = n.state[id] === 'awake';
    n.state[id] = 'silent';
    from = id;
  }
  return o;
}
/** The sky over it: moonlight on the hills, the grey morning while they attack, and the sun at `T.sun`. */
const SKY: [number, number][] = [
  [210, 3],
  [290, 3.7],
  [316, 5.88],
  [328, 6.05],
  [342, 6.45],
  [345, 6.62],
  [379, 7.15],
];
export function sky(min: number) {
  const i = Math.max(1, Math.min(SKY.length - 1, SKY.findIndex(([m]) => m >= min) < 0 ? SKY.length - 1 : SKY.findIndex(([m]) => m >= min))),
    [a, x] = SKY[i - 1],
    [b, y] = SKY[i];
  return x + ((y - x) * (Math.min(379, Math.max(210, min)) - a)) / (b - a);
}
