// Walking and running: the store of steps with Ajian's parts in the place of ours. What they have no match for, a rifle, steps aside, crawling, stays ours in the same store.
import { Store, steps, type Part } from '../actors/steps';
import type { Take } from '../actors/leap';
import { get } from '../core/get';
import type { Game } from '../core/types';

interface List {
  frames: number;
  parts: Part[];
  leaps: Take[];
}
/** our parts that make room */ const GONE = /^(man|stand|walk|run|turn)$/,
  /** of our jumps the ones out of a stand and down from a box stay */ KEPT = /^[FI]/,
  B = 22,
  /** bytes a moment takes in each of the five blocks of a file, see Store */ SIZE = [B * 6, 6, 6, 27, 1];
/** Both in one: whole stretches of bytes, ours first. */
function join(ours: Store, b: ArrayBuffer, j: List) {
  const old = ours.h.buffer as ArrayBuffer,
    parts: Part[] = [],
    leaps: Take[] = [],
    from: [ArrayBuffer, number, number, number][] = [];
  let n = 0;
  const put = (buf: ArrayBuffer, all: number, list: Part[], takes: Take[], keep: (p: Part) => boolean) => {
    for (const p of list) {
      if (!keep(p)) continue;
      const d = n - p.from;
      parts.push({ ...p, from: n, to: p.to + d });
      for (const l of takes) if (l.from >= p.from && l.from < p.to) leaps.push({ ...l, from: l.from + d, off: l.off + d, on: l.on + d, to: l.to + d });
      from.push([buf, all, p.from, p.to]);
      n += p.to - p.from;
    }
  };
  put(old, ours.n, ours.parts, ours.leaps, (p) => !GONE.test(p.tag) && !/^C_(1|c)/.test(p.name) && (p.tag !== 'leap' || KEPT.test(p.name)));
  put(b, j.frames, j.parts, j.leaps, () => true);
  const out = new Uint8Array(n * SIZE.reduce((a, x) => a + x));
  let o = 0,
    at = 0;
  for (const s of SIZE) {
    for (const [buf, all, a, e] of from) {
      out.set(new Uint8Array(buf, at * all + a * s, (e - a) * s), o);
      o += (e - a) * s;
    }
    at += s;
  }
  return new Store(out.buffer, { frames: n, bones: ours.bones, mean: ours.mean, std: ours.std, parts, leaps });
}
export async function start(g: Game) {
  const at = g.assets.base + 'characters/ajian/steps',
    [ours, b, j] = await Promise.all([steps(g), get(at + '.bin').then((r) => r.arrayBuffer()), get(at + '.json').then((r) => r.json() as Promise<List>)]);
  if (!ours) return () => {};
  const was = ours.become(join(ours, b, j));
  return () => void ours.become(was);
}
