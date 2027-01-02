// Ajian's hands on things: picking up, taking from a table, a load up and down, a chair, carrying, the shovel. tools/characters/ajian/hands.py makes the clips.
import type { Game } from '../core/types';
import { DOWN_WITH, type Row, UP_WITH } from '../actors/look/loads';
import { add, pack, swap } from './clips';
import { aj } from './aj';

/** these have our name, our length and our moment */ const SAME = ['lift', 'lay', 'to_chair', 'from_chair', 'carry_idle', 'carry_walk', 'work_dig'];

export async function start(g: Game) {
  const p = await pack(g, 'hands'),
    takes = [...p.moves.values()].filter((m) => m.name.startsWith('aj_take')),
    /* each table tells how high the hands are in its clip: they change over together */ tables = [UP_WITH, DOWN_WITH].map((T, i) => {
      const ours = [...T];
      T.splice(0, T.length, ...(p.moves.get(i ? 'lay' : 'lift')!.rows as Row[]).slice(0, T.length));
      return () => T.splice(0, T.length, ...ours);
    }),
    off = [
      swap(p, Object.fromEntries(SAME.map((n) => [n, n]))),
      /* there two men hold the second moment of ours still, over the wounded one */ swap(p, { pickup: 'pickup' }, () => g.missions?.active !== 's01_night'),
    ];
  /* their digging comes out of the knees: the arms alone would hold the spade to the sky */ aj.upper = (n, lib) => (n === 'pickup' ? p.clip(lib, 'aj_reach', n) : n === 'work_dig' ? lib.clips.get(n) : undefined);
  aj.take = (r, left, h) => {
    if (h > 1.45) return;
    const m = takes.filter((x) => x.hand === (left ? 'L' : 'R')).reduce((a, b) => (Math.abs((b.high as number) - h) < Math.abs((a.high as number) - h) ? b : a)),
      down = m.moment!,
      to = (m.n - 1) / 30;
    if (!r.lib.clips.has(m.name)) add(p, r.lib, [m.name]);
    /* at a table he stands where the table lets him */ const far = h > 0.74 ? 0 : (m.far as number) * r.tall * r.bs;
    return { name: m.name, down, from: down, to, speed: 1, rises: false, short: 0, far, secs: to - down, whole: true };
  };
  return () => {
    delete aj.upper;
    delete aj.take;
    for (const f of [...off, ...tables]) f();
  };
}
