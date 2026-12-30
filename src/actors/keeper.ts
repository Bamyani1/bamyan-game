import type { Palm, Rig } from './rig';
/** Nothing that bends a body keeps it bent. An action writes hands, feet and back anew for every picture; what nobody has written any more goes back by itself. */

/** ?posefix=0: only writes down what it would do, for tests that look for causes. */
export const fix = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('posefix') !== '0' };
/** left: a hand, foot or the back nobody steers any more; clip: a held clip without its reason; owner: an action that ended because another one took the body; joint, wall, feet, jump: limits.ts */
export type Fault = 'left' | 'clip' | 'owner' | 'joint' | 'wall' | 'feet' | 'jump';
export interface Note {
  t: number;
  what: Fault;
  /** the part of the body, the clip or the action */ by: string;
  /** what he was doing */ state: string;
  much: number;
}
export const notes: Note[] = [];
if (typeof window !== 'undefined') (window as unknown as { __posefix: Note[] }).__posefix = notes;
export function note(what: Fault, by: string, state: string, much = 0) {
  if (notes.length > 999) notes.splice(0, 200);
  notes.push({ t: Math.round(performance.now()) / 1000, what, by, state, much: Math.round(much * 1000) / 1000 });
}

const ONE = [
    'bend',
    'twist',
    'tilt',
    'roll',
    'pitch',
    'legYaw',
    'aimPitch',
    'lookYaw',
    'lookPitch',
    'crouch',
    'squat',
    'sink',
    'step',
    'kneel',
    'hunker',
    'propped',
    'carry',
    'fight',
    'stance',
    'steady',
    'elbows',
  ] as const,
  TWO = ['handW', 'footW', 'kick'] as const;
interface Part {
  name: string;
  get(r: Rig): number;
  set(r: Rig, v: number): void;
  /** the palm it belongs to */ palm: number;
}
const PARTS: Part[] = [
  ...ONE.map((k) => ({ name: k, get: (r: Rig) => r[k], set: (r: Rig, v: number) => void (r[k] = v), palm: -1 })),
  ...TWO.flatMap((k) => [0, 1].map((i) => ({ name: k + i, get: (r: Rig) => r[k][i], set: (r: Rig, v: number) => void (r[k][i] = v), palm: -1 }))),
  ...[0, 1].map((i) => ({ name: 'palm' + i, get: (r: Rig) => r.palms[i].w, set: (r: Rig, v: number) => void (r.palms[i].w = v), palm: i })),
];
/** So long nobody may write it, seconds: some skip a picture. */
const GRACE = 0.06,
  /** how fast it goes back, 1/s */ BACK = 9;
/** Marks every value of a finished pose by changing its ninth digit: a value that still carries the mark in the next picture was written by nobody. */
export class Lease {
  private mark = new Float64Array(PARTS.length);
  private idle = new Float32Array(PARTS.length);
  private bow: Pick<Palm, 'elbow' | 'index' | 'body'>[] = [{}, {}];
  constructor(
    private r: Rig,
    private state: () => string,
  ) {}
  /** Before anybody poses him: what was left goes a little further back. */
  begin(dt: number) {
    const { r, mark, idle } = this;
    PARTS.forEach((p, i) => {
      const v = p.get(r);
      if (v !== v) p.set(r, 0); /* no number at all */
      if (idle[i] <= GRACE || !v || v !== mark[i] || !fix.on) return;
      const w = Math.abs(v) < 0.004 ? 0 : v * Math.exp(-BACK * dt);
      p.set(r, (mark[i] = w));
      if (w || p.palm < 0) return;
      r.palms[p.palm].dir = r.palms[p.palm].held = 0;
    });
  }
  /** After everybody has posed him. */
  look(dt: number) {
    const { r, mark, idle } = this;
    PARTS.forEach((p, i) => {
      const v = p.get(r),
        was = idle[i];
      idle[i] = v && v === mark[i] && !(!i && r.bows) ? was + dt : 0;
      if (was <= GRACE && idle[i] > GRACE && Math.abs(v) > 0.02) note('left', p.name, this.state(), v);
      /* a hand that sinks keeps its elbow; one that somebody else has taken does not get the old one */ if (p.palm >= 0 && idle[i])
        Object.assign(r.palms[p.palm], this.bow[p.palm]);
    });
  }
  /** The pose is built. */
  close() {
    const { r, mark } = this;
    PARTS.forEach((p, i) => {
      const v = p.get(r);
      if (v && v !== mark[i]) p.set(r, (mark[i] = v * (1 + 1e-9)));
    });
    r.palms.forEach((o, i) => {
      this.bow[i] = { elbow: o.elbow, index: o.index, body: o.body };
      o.elbow = o.index = o.body = undefined;
    });
  }
}
