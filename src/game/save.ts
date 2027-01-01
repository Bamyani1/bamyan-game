import { CLOTHES, EXTRAS, KITS, MODELS, type Ride } from './own/list';
import { FREIGHT, type Bags } from './own/market';
import type { Save } from './free';
export const blank = (): Save => ({ v: 1, done: [], money: 100, sherds: [], fares: 0 });
type Bag = Record<string, unknown>;
const isBag = (v: unknown): v is Bag => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const words = (v: unknown) => (Array.isArray(v) ? v.filter((q): q is string => typeof q === 'string') : undefined);
const counts = (v: unknown) => (isBag(v) ? (Object.fromEntries(Object.entries(v).filter(([, n]) => num(n))) as Record<string, number>) : undefined);
const lines = (v: unknown) => (isBag(v) ? (Object.fromEntries(Object.entries(v).filter(([, t]) => typeof t === 'string')) as Record<string, string>) : undefined);
/** Bags of goods the traders still know: a whole number of them, and what they cost. */
const bags = (v: unknown) =>
  isBag(v)
    ? (Object.fromEntries(
        Object.entries(v).filter(([k, b]) => FREIGHT.some((f) => f.id === k) && Array.isArray(b) && Number.isInteger(b[0]) && b[0] > 0 && num(b[1])),
      ) as Bags)
    : undefined;
const known = <T extends string>(v: unknown, l: { id: T }[]) => {
  const q = words(v)?.filter((k) => l.some((e) => e.id === k));
  return q && ([...new Set(q)] as T[]);
};
const plus = (v: unknown, top = Infinity) => (num(v) ? Math.min(top, Math.max(0, v)) : undefined);
/** A vehicle the game still knows, at a real place. */
const ride = (v: unknown): v is Ride => isBag(v) && typeof v.id === 'string' && MODELS.some((m) => m.look === v.look) && [v.x, v.y, v.z].every(num);
/** A save from an older game, or one that is damaged, in the shape this game expects. What can be read stays, the rest goes back to its start value: one bad entry must not cost the whole save, or keep the story from starting. */
export function mendSave(raw: unknown): Save {
  const o = blank();
  if (!isBag(raw) || raw.v !== 1) return o;
  const s = { ...o, ...raw } as Save & Bag;
  if (raw.me !== 'roya') delete s.me;
  s.done = words(raw.done) ?? [];
  s.money = num(raw.money) ? Math.max(0, Math.round(raw.money)) : o.money;
  s.fares = num(raw.fares) ? raw.fares : 0;
  s.sherds = Array.isArray(raw.sherds) ? [...new Set(raw.sherds)].filter((i) => Number.isInteger(i) && i >= 0 && i < 12) : [];
  for (const k of ['bag', 'friends', 'faces'] as const) s[k] = counts(raw[k]);
  for (const k of ['views', 'places', 'shots', 'shown'] as const) s[k] = words(raw[k]);
  s.deeds = lines(raw.deeds);
  s.towns = isBag(raw.towns)
    ? Object.fromEntries(Object.entries(raw.towns).filter(([, t]) => isBag(t)).map(([id, t]) => [id, { faces: counts((t as Bag).faces), deeds: lines((t as Bag).deeds) }]))
    : undefined;
  s.old = isBag(raw.old) ? { got: words(raw.old.got) ?? [], now: typeof raw.old.now === 'string' ? raw.old.now : undefined } : undefined;
  for (const k of ['energy', 'told'] as const) if (!num(raw[k])) delete s[k];
  /* nobody follows him from an older game */ delete (s as Bag).wolfHome;
  delete (s as Bag).sohrab;
  for (const k of ['log', 'met'] as const) {
    const q = raw[k];
    s[k] = isBag(q) ? (Object.fromEntries(Object.entries(q).filter(([, l]) => isBag(l) && num(l.n))) as Save['log']) : undefined;
  }
  s.times = isBag(raw.times)
    ? (Object.fromEntries(
        Object.entries(raw.times).filter(([, t]) => isBag(t) && num(t.best) && t.best > 0 && Array.isArray(t.at) && t.at.every(num) && (t.won === undefined || num(t.won))),
      ) as Save['times'])
    : undefined;
  s.skis = Math.floor(plus(raw.skis, 2) ?? 0) || undefined;
  if (!isBag(raw.at) || typeof raw.at.id !== 'string' || typeof raw.at.step !== 'string') delete s.at;
  else if (!num(raw.at.from)) s.at = { ...s.at!, from: undefined };
  if (!isBag(raw.own)) delete s.own;
  else {
    const w = raw.own,
      own = (s.own = { ...w } as NonNullable<Save['own']>);
    own.closet = words(w.closet);
    own.home = w.home === true || undefined;
    if (isBag(w.wear)) {
      const on = w.wear;
      own.wear = Object.fromEntries(
        CLOTHES.filter((c) => c.list.some((q) => q.id === on[c.slot])).map((c) => [c.slot, on[c.slot]]),
      ) as unknown as typeof own.wear;
    } else delete own.wear;
    own.cars = Array.isArray(w.cars)
      ? w.cars
          .filter(ride)
          .map((r) => ({
            ...r,
            hp: num(r.hp) ? Math.min(1, Math.max(0, r.hp)) : 1,
            yaw: num(r.yaw) ? r.yaw : 0,
            color: num(r.color) ? r.color : MODELS.find((m) => m.look === r.look)!.colors[0][1],
            load: bags(r.load),
            kit: known(r.kit, KITS),
            run: plus(r.run),
            dust: plus(r.dust, 1),
            mud: plus(r.mud, 1),
            dents: Array.isArray(r.dents) ? r.dents.filter((d) => Array.isArray(d) && d.length === 6 && d.every(num)).slice(-8) : undefined,
          }))
      : undefined;
    for (const k of ['clock', 'played', 'trip', 'paid'] as const) own[k] = plus(w[k]);
    own.yard = known(w.yard, EXTRAS);
    own.store = bags(w.store);
    own.due = Array.isArray(w.due) && w.due.length === 3 && w.due.every((n) => num(n) && n >= 0) ? (w.due as [number, number, number]) : undefined;
    own.press = isBag(w.press)
      ? (Object.fromEntries(Object.entries(w.press).filter(([, q]) => Array.isArray(q) && q.length === 2 && q.every(num))) as Record<string, [number, number]>)
      : undefined;
  }
  return JSON.parse(JSON.stringify(s)) as Save; /* leaves out what is undefined */
}
