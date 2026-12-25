import type { Folk } from './folk';
/** Who belongs to whom in the bazaar. The same in every game: it follows from the places of the shops and stalls. */
interface One {
  key: string;
  name: string;
  x: number;
  z: number;
  s: number;
  trade: string;
}
/** `they` is what somebody calls the other one: "my brother Daud". */
export interface Tie {
  to: One;
  they: string;
}
const TIES: Record<string, string> = { brother: 'برادرم', cousin: 'بچه کاکایم', father: 'پدرم', son: 'پسرم', 'old friend': 'رفیقم', neighbour: 'همسایه‌ام' };
const NAMES: Record<string, string> = {
  Karim: 'کریم',
  Nabi: 'نبی',
  Hamid: 'حمید',
  Yasin: 'یاسین',
  Latif: 'لطیف',
  Rahim: 'رحیم',
  Anwar: 'انور',
  Sabir: 'صابر',
  Jawad: 'جواد',
  Zaman: 'زمان',
  Esmat: 'عصمت',
  Qasim: 'قاسم',
  Habib: 'حبیب',
  Naim: 'نعیم',
  Daud: 'داوود',
  'Baba Sher': 'بابه شیر',
  'Baba Gul': 'بابه گل',
  'Baba Ewaz': 'بابه عوض',
  'Baba Juma': 'بابه جمعه',
  'Baba Nur': 'بابه نور',
};
/** "my brother Daud" in Dari, from "brother Daud". */
export function kinFa(who: string) {
  const t = Object.keys(TIES).find((k) => who.startsWith(k + ' '));
  return t ? `${TIES[t]} ${NAMES[who.slice(t.length + 1)] ?? ''}`.trim() : who;
}
const old = (n: string) => n.startsWith('Baba');
export class Kin {
  private ties: Map<string, Tie[]> | null = null;
  constructor(
    private folk: Folk,
    private nameOf: (m: number, k: number) => string,
  ) {}
  /** Everybody with a shop or a stall. */
  private all(): One[] {
    const F = this.folk,
      out: One[] = [];
    for (const f of F.fronts?.list ?? []) {
      const [m, k] = F.who(f);
      out.push({ key: F.key(f), name: this.nameOf(ORDER.indexOf(m), k), x: f.u.x, z: f.u.z, s: f.u.s, trade: F.trade(f) });
    }
    for (const q of F.stalls?.list ?? []) {
      const [m, k] = F.whoSells(q);
      out.push({ key: F.stallKey(q), name: this.nameOf(ORDER.indexOf(m), k), x: q.x, z: q.z, s: q.s, trade: q.trade });
    }
    return out;
  }
  /** Pairs: about half of the bazaar has a relative in it, and every keeper knows the man next door. */
  private build() {
    const L = this.all(),
      T = new Map<string, Tie[]>(),
      done = new Set<One>(),
      by = [...L].sort((a, b) => a.x - b.x),
      at = new Map(by.map((o, i) => [o, i])),
      tie = (a: One, b: One, ab: string, ba: string) => {
        for (const [p, q, w] of [
          [a, b, ab],
          [b, a, ba],
        ] as [One, One, string][]) {
          const l = T.get(p.key) ?? [];
          if (l.some((t) => t.to === q)) continue;
          l.push({ to: q, they: w });
          T.set(p.key, l);
        }
      };
    /** The nearest one with another name between `min` and `max` metres: outwards along x, until nobody nearer can come. */
    const near = (a: One, min: number, max: number, free: (q: One) => boolean) => {
      let b: One | null = null,
        bd = max * max;
      const i = at.get(a)!;
      for (const w of [-1, 1])
        for (let j = i + w; j >= 0 && j < by.length; j += w) {
          const q = by[j],
            dx = q.x - a.x,
            dz = q.z - a.z,
            d = dx * dx + dz * dz;
          if (dx * dx >= bd) break;
          if (d < bd && d >= min * min && q.name !== a.name && free(q)) {
            bd = d;
            b = q;
          }
        }
      return b;
    };
    for (const a of L) {
      if (done.has(a) || (a.s * 271) % 1 > 0.55) continue;
      const b = near(a, 14, 240, (q) => !done.has(q));
      if (!b) continue;
      done.add(a);
      done.add(b);
      const A = old(a.name),
        B = old(b.name);
      if (A && B) tie(a, b, 'old friend', 'old friend');
      else if (A) tie(a, b, 'son', 'father');
      else if (B) tie(a, b, 'father', 'son');
      else {
        const w = (a.s * 97) % 1 < 0.6 ? 'brother' : 'cousin';
        tie(a, b, w, w);
      }
    }
    for (const a of L) {
      const b = near(a, 0, 9, () => true);
      if (b) tie(a, b, 'neighbour', 'neighbour');
    }
    return T;
  }
  of(key: string) {
    return (this.ties ??= this.build()).get(key) ?? [];
  }
}
const ORDER = ['man_a', 'man_b', 'man_c', 'elder_man'];
