// Reads their clips (tools/characters/ajian/base.py writes them) and puts them in the place of ours.
import type { Game } from '../core/types';
import type { Clip, Library } from '../actors/look/library';
import { BODY } from '../actors/ways';
import { get } from '../core/get';
import { aj } from './aj';

export interface Move {
  name: string;
  /** first row in the file, number of rows, thirty a second */ at: number;
  n: number;
  loop?: boolean;
  /** natural speed in m/s, rounds of two steps, and where in one the left foot is furthest forward */ speed?: number;
  cycles?: number;
  phase?: number;
  /** seconds to what matters in it: hand at the thing, seat touched, feet off the ground */ moment?: number;
  /** the hand that holds or touches */ hand?: 'L' | 'R' | 'both';
  /** seconds from and to which that hand lies on something */ touch?: [number, number];
  /** for each row metres ahead, to his left, turn to the left in radians; the clip itself then stays on its spot */ way?: number[];
  [more: string]: unknown;
}
const W = BODY.length * 4 + 3;
/** One file of clips. */
export class Pack {
  readonly moves = new Map<string, Move>();
  private made = new WeakMap<Library, Map<string, Clip>>();
  constructor(
    list: Move[],
    private d: Int16Array,
  ) {
    for (const m of list) this.moves.set(m.name, m);
  }
  /** The clip for these bones. Fingers and face come from our clip `like`, moment by moment in step with it. */
  clip(lib: Library, name: string, like = name): Clip | undefined {
    let all = this.made.get(lib);
    if (!all) this.made.set(lib, (all = new Map()));
    const key = `${name}<${like}`,
      had = all.get(key);
    if (had) return had;
    const m = this.moves.get(name),
      B = lib.names.length,
      to = BODY.map((k) => lib.names.findIndex((x) => x.replace(/^Bip01[_ ]/, '') === k));
    if (!m || to.includes(-1)) return;
    const own = lib.clips.get(like),
      base = own ?? lib.clips.get('idle')!,
      q = new Float32Array(m.n * B * 4),
      p = new Float32Array(m.n * 3);
    for (let f = 0; f < m.n; f++) {
      const g = own ? Math.round((f / Math.max(1, m.n - 1)) * (base.n - 1)) : 0;
      q.set(base.q.subarray(g * B * 4, (g + 1) * B * 4), f * B * 4);
      const o = (m.at + f) * W;
      to.forEach((b, i) => {
        for (let k = 0; k < 4; k++) q[(f * B + b) * 4 + k] = this.d[o + i * 4 + k] / 32767;
      });
      for (let k = 0; k < 3; k++) p[f * 3 + k] = this.d[o + W - 3 + k] / 1e4;
    }
    /* by our name: the game ends clips and asks for them by it */ const c = { name: like, dur: (m.n - 1) / 30, n: m.n, loop: !!m.loop, q, p, speed: m.speed ?? 0, cycles: m.cycles ?? 1, phase: m.phase ?? 0 };
    if (own || like === name) all.set(key, c);
    return c;
  }
}
const packs = new Map<string, Promise<Pack>>();
/** characters/ajian/<name>.json and .bin */
export function pack(g: Game, name: string) {
  const at = `${g.assets.base}characters/ajian/${name}`;
  if (!packs.has(name))
    packs.set(
      name,
      Promise.all([get(at + '.json').then((r) => r.json()), get(at + '.bin').then((r) => r.arrayBuffer())]).then(([j, b]) => new Pack(j as Move[], new Int16Array(b))),
    );
  return packs.get(name)!;
}
/** Other movements are built out of these, or they have no match: never replaced. */
const NEVER = /^(idle$|sit_|to_ground|from_ground|squat|talk|listen|laugh|nod|knockdown|getup|b_|punch|kick|block|swim|slide)/;
const swaps = new Map<string, { p: Pack; name: string; when?: () => boolean }>();
/** From now on `ours` is played as `theirs`, as long as `when` says so. Gives back what ends it. */
export function swap(p: Pack, list: Record<string, string>, when?: () => boolean) {
  for (const [ours, name] of Object.entries(list)) {
    if (NEVER.test(ours)) throw Error(`${ours} is never replaced`);
    swaps.set(ours, { p, name, when });
  }
  aj.clip = (n, lib) => {
    const s = swaps.get(n);
    return s && (!s.when || s.when()) ? s.p.clip(lib, s.name, n) : undefined;
  };
  return () => {
    for (const k of Object.keys(list)) swaps.delete(k);
    if (!swaps.size) delete aj.clip;
  };
}
/** Puts new movements into this library under their own names, `aj_…`. */
export function add(p: Pack, lib: Library, names: Iterable<string>) {
  for (const n of names) {
    const c = p.clip(lib, n);
    if (c) lib.clips.set(n, c);
  }
}
