import * as THREE from 'three';
import { finger, type Library } from '../actors/rig';
import type { BoneDef } from '../actors/look/library';
import type { Game } from '../core/types';
import { get } from '../core/get';
/** One recorded movement of a fight (tools/characters/blows.py); its clip has the same name. All begin and end in the first frame of `b_ready`. */
export interface Move {
  name: string;
  /** ready, turn, straight, round, up (blows), guard (blocks), lean, duck, step */ kind: string;
  dur: number;
  /** seconds until the fist or foot arrives, or the block, lean or duck is there; 0: none */ hit: number;
  /** seconds until that limb is home */ back: number;
  limb: 'L_Hand' | 'R_Hand' | 'L_Foot' | 'R_Foot' | null;
  /** the wrist or ankle as it arrives, from the spot and heading he began with: metres ahead, height, metres to his left (knuckles: 0.09 m further) */ reach: number;
  high: number;
  side: number;
  /** his way over the ground, 30 a second: metres ahead, to his left, turn to the left in radians; the clip itself stays on its spot */ way: Float32Array | null;
}
export const moves = new Map<string, Move>();
/** Where his way has taken him after t seconds. */
export function along(m: Move, t: number, out: number[] = [0, 0, 0]) {
  const w = m.way;
  if (!w) {
    out[0] = out[1] = out[2] = 0;
    return out;
  }
  const n = w.length / 3 - 1,
    f = Math.min(n, Math.max(0, t * 30)),
    i = Math.min(n - 1, f | 0),
    a = f - i;
  for (let k = 0; k < 3; k++) out[k] = w[i * 3 + k] * (1 - a) + w[i * 3 + 3 + k] * a;
  return out;
}

interface Table {
  bones: string[];
  clips: {
    name: string;
    at: number;
    n: number;
    kind: string;
    loop?: boolean;
    hit?: number;
    back?: number;
    limb?: Move['limb'];
    reach?: number;
    high?: number;
    side?: number;
    way?: number[];
  }[];
}
let got: Promise<{ j: Table; d: Int16Array } | null> | null = null;
const has = new WeakSet<Library>();
/** Puts the recorded blows into this library, once. Without the files nothing changes. */
export async function blows(g: Game, lib: Library, bones: BoneDef[]): Promise<void> {
  if (has.has(lib)) return;
  has.add(lib);
  const at = g.assets.base + 'characters/blows';
  got ??= Promise.all([get(at + '.json').then((r) => (r.ok ? r.json() : null)), get(at + '.bin').then((r) => (r.ok ? r.arrayBuffer() : null))])
    .then(([j, b]) => (j && b ? { j: j as Table, d: new Int16Array(b) } : null))
    .catch(() => null);
  const s = await got;
  if (s) read(lib, s.j, s.d, bones);
}
/** His shut fists. The recordings have none, and those of the old punch went through the back of the hand. */
function shut(lib: Library, bones: BoneDef[], idle: Float32Array) {
  const o = idle.slice(),
    q = new THREE.Quaternion();
  lib.names.forEach((n, i) => {
    const [, s, k, t] = /([LR])_Finger(\d)(\d?)$/.exec(n) ?? [],
      b = s && bones.find((x) => x.name === n);
    if (b) finger(q.copy(b.quat), +k, +t, 0.95, s === 'L' ? 1 : -1).toArray(o, i * 4);
  });
  return o;
}
function read(lib: Library, j: Table, D: Int16Array, bones: BoneDef[]) {
  const m = D[1],
    B = lib.names.length,
    bare = (x: string) => x.replace(/^Bip01[_ ]/, ''),
    to = j.bones.map((k) => lib.names.findIndex((x) => bare(x) === bare(k)));
  if (m !== j.bones.length || to.includes(-1)) return;
  const idle = lib.get('idle').q.subarray(0, B * 4),
    fing = lib.names.map((n) => /Finger/.test(n)),
    fist = shut(lib, bones, idle),
    row = m * 4 + 3;
  for (const c of j.clips) {
    const n = c.n,
      q = new Float32Array(n * B * 4),
      p = new Float32Array(n * 3);
    for (let f = 0; f < n; f++) {
      // hands open only at ease: start of b_in, end of b_out
      const o = 2 + (c.at + f) * row,
        e = f * B * 4,
        w = c.kind !== 'turn' ? 1 : c.name === 'b_in' ? Math.min(1, (f / (n - 1)) * 2) : Math.min(1, (1 - f / (n - 1)) * 2);
      q.set(idle, e);
      if (w > 0)
        for (let b = 0; b < B; b++)
          if (fing[b]) {
            const k = b * 4,
              s = idle[k] * fist[k] + idle[k + 1] * fist[k + 1] + idle[k + 2] * fist[k + 2] + idle[k + 3] * fist[k + 3] < 0 ? -w : w;
            let l = 0;
            for (let i = 0; i < 4; i++) {
              const v = idle[k + i] * (1 - w) + fist[k + i] * s;
              q[e + k + i] = v;
              l += v * v;
            }
            l = 1 / Math.sqrt(l || 1);
            for (let i = 0; i < 4; i++) q[e + k + i] *= l;
          }
      to.forEach((b, i) => {
        for (let k = 0; k < 4; k++) q[e + b * 4 + k] = D[o + i * 4 + k] / 32767;
      });
      for (let k = 0; k < 3; k++) p[f * 3 + k] = D[o + m * 4 + k] / 1e4;
    }
    lib.clips.set(c.name, { name: c.name, dur: (n - 1) / 30, n, loop: !!c.loop, q, p, speed: 0, cycles: 1, phase: 0 });
    moves.set(c.name, {
      name: c.name,
      kind: c.kind,
      dur: (n - 1) / 30,
      hit: c.hit ?? 0,
      back: c.back ?? 0,
      limb: c.limb ?? null,
      reach: c.reach ?? 0,
      high: c.high ?? 0,
      side: c.side ?? 0,
      way: c.way ? Float32Array.from(c.way) : null,
    });
  }
}
