// Ways into vehicles and out of them, made with tools/characters/cabin.py: the movement as a clip, and where hips, feet and head are meanwhile, in the space of the vehicle.
import type { Clip, Library } from './look/library';

type P3 = [number, number, number];
/** What a hand holds on to: the door by its handle, its rear edge or the handle inside; the frame behind it or a bar; its skin, to push it shut. */
export type Grip = 'handle' | 'edge' | 'inner' | 'post' | 'push' | 'wheel';
/** The vehicle a way was made for, its left side. `side`: how far out the edge is he steps over, `mid`: the middle of the doorway, `at`: where he stands. */
export interface Ref {
  hip: P3;
  feet: [P3, P3];
  side: number;
  sill: number;
  mid: number;
  at: P3;
  door: boolean;
}
export interface Way {
  name: string;
  n: number;
  /** for each moment: see SPOT */ at: Float32Array;
  /** hand, what it holds, first and last moment */ holds: ['L' | 'R', Grip, number, number][];
  ref: Ref;
}
/** Places in the numbers of a moment. `share`: how much belongs to the doorway, then to the seat; the rest to where he stands. */
export const SPOT = { hips: 0, yaw: 3, feet: [4, 7], share: 10, shares: [12, 14], head: 16, all: 18 };
const UNIT = 8000;

/** The bones of a recording, in the order of its file. */
export const BODY = [
  'Pelvis',
  'Spine',
  'Spine1',
  'Spine2',
  'Neck',
  'Head',
  ...['L', 'R'].flatMap((s) => ['Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0'].map((b) => `${s}_${b}`)),
];
export interface Plan {
  cars: Record<string, Ref>;
  clips: { name: string; holds: Way['holds'] }[];
}
/** `o`: where the numbers begin, behind the clips. */
export function readWays(lib: Library, data: ArrayBuffer, o: number, info: Plan) {
  const D = new Int16Array(data);
  if (!o) return;
  for (const { name, holds } of info.clips) {
    const n = lib.get(name).n,
      at = Float32Array.from(D.subarray(o, (o += n * SPOT.all)), (x) => x / UNIT);
    lib.ways.set(name, { name, n, at, holds, ref: info.cars[name.split('_')[1]] });
  }
}
/** Numbers of a moment between two. */
export function moment(w: Way, f: number, out: number[]) {
  const i = Math.min(w.n - 1, Math.max(0, Math.floor(f))),
    j = Math.min(w.n - 1, i + 1),
    k = Math.min(1, Math.max(0, f - i));
  for (let q = 0; q < SPOT.all; q++) out[q] = w.at[i * SPOT.all + q] * (1 - k) + w.at[j * SPOT.all + q] * k;
  return out;
}
/** The way made for the vehicle most like this one: height of the seat and of the sill, how far in the seat is and how far behind the doorway. */
export function nearest(lib: Library, out: boolean, door: boolean, hip: P3, sill: number, side: number, mid: number) {
  let best: Way | null = null,
    least = 1e9;
  for (const w of lib.ways.values()) {
    const r = w.ref;
    if (w.name.startsWith('out') !== out || r.door !== door) continue;
    const d = Math.abs(hip[1] - r.hip[1]) + Math.abs(sill - r.sill) + 0.5 * (Math.abs(side - hip[0] - r.side + r.hip[0]) + Math.abs(mid - hip[2] - r.mid + r.hip[2]));
    if (d < least) {
      least = d;
      best = w;
    }
  }
  return best;
}
/** The same movement for the door on the other side. */
export function turned(lib: Library, name: string) {
  const id = name + '_r';
  if (lib.clips.has(id)) return id;
  const c = lib.get(name),
    B = lib.names.length,
    q = c.q.slice(),
    p = c.p.slice(),
    bone = (k: string) => lib.names.findIndex((x) => x.replace(/^Bip01[_ ]/, '') === k);
  for (const k of BODY) {
    const to = bone(k),
      from = bone(k.replace(/^[LR]_/, (s) => (s === 'L_' ? 'R_' : 'L_')));
    for (let f = 0; f < c.n; f++) {
      const a = (f * B + from) * 4,
        b = (f * B + to) * 4,
        [x, y, z, w] = c.q.subarray(a, a + 4);
      q.set(k === 'Pelvis' ? [z, w, x, y] : [-x, -y, z, w], b);
    }
  }
  for (let f = 0; f < c.n; f++) p[f * 3] *= -1;
  lib.clips.set(id, { ...c, name: id, q, p } satisfies Clip);
  return id;
}
