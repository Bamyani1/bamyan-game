import { CITIES, HEROES, type Change, type City, type HeroId, type Mate, type TaleMission, type Town } from './info';
/** The saved game of Sangar. What a later version adds, and missions this build does not have, stay in it untouched. */
export interface TaleSave {
  v: 2;
  /** who leads when the player may choose */ hero: HeroId;
  team: Record<HeroId, Mate>;
  wolf: 'with' | 'away';
  /** where the team is */ city: City;
  towns: Record<City, Town>;
  done: string[];
  /** numbers from passed missions, see Change */ past: Record<string, number>;
  /** the checkpoint of the story */ at?: Kept;
  /** the checkpoint of each of Kabul's jobs, by mission id: neither the story nor another job overwrites it */ jobs: Record<string, Kept>;
}
export interface Kept {
  id: string;
  step: string;
  /** who led it */ hero?: HeroId;
  keep?: Record<string, unknown>;
}
/** Kabul's missions are jobs of their own, beside the story. */
export const isJob = (m: { city?: string }) => m.city === 'kabul';
type Bag = Record<string, unknown>;
const isBag = (v: unknown): v is Bag => !!v && typeof v === 'object' && !Array.isArray(v);
export const blank = (): TaleSave => ({
  v: 2,
  hero: 'jan',
  team: { jan: 'with', latif: 'with', roya: 'away', ali: 'away' },
  wolf: 'with',
  city: 'bamyan',
  towns: { bamyan: 'occupied', mazar: 'occupied', herat: 'occupied', kabul: 'occupied' },
  done: [],
  past: {},
  jobs: {},
});
export function change(s: TaleSave, c: Change = {}) {
  Object.assign(s.team, c.team);
  Object.assign(s.towns, c.towns);
  if (c.wolf) s.wolf = c.wolf;
  if (c.city) s.city = c.city;
  recall(s, c);
}
/** Of a number that is there already the smaller one stays. */
export function recall(s: TaleSave, c: Change) {
  for (const [k, n] of Object.entries(c.past ?? {})) s.past[k] = Math.min(s.past[k] ?? n, n);
}
/** Only entries this game understands; the rest keeps its start value. */
const pick = <T extends object>(v: unknown, base: T, ok: readonly string[]): T => ({
  ...base,
  ...(isBag(v) ? Object.fromEntries(Object.entries(v).filter(([k, q]) => k in base && ok.includes(q as string))) : {}),
});
/** Any saved game in today's shape. Version 1 knew only the passed missions and the checkpoint: what they changed in the country is worked out from the list. */
export function mend(raw: unknown, list: TaleMission[]): TaleSave {
  const s = blank(),
    now = (id: string) => (id === 'latif' ? 's02_latif' : id);
  /* its name in version 1 */ if (!isBag(raw) || typeof raw.v !== 'number') return s;
  const done = Array.isArray(raw.done) ? [...new Set(raw.done.filter((d): d is string => typeof d === 'string').map(now))] : [],
    kept = (a: unknown): Kept | undefined =>
      isBag(a) && typeof a.id === 'string' && typeof a.step === 'string'
        ? { id: now(a.id), step: a.step, hero: HEROES.includes(a.hero as HeroId) ? (a.hero as HeroId) : undefined, keep: isBag(a.keep) ? a.keep : undefined }
        : undefined,
    at = kept(raw.at);
  if (raw.v < 2) {
    for (const m of list) if (done.includes(m.id) && typeof m.brings === 'object') change(s, m.brings);
  } else {
    Object.assign(s, raw, {
      v: 2,
      hero: HEROES.includes(raw.hero as HeroId) ? raw.hero : s.hero,
      team: pick(raw.team, s.team, ['away', 'with', 'captive']),
      wolf: raw.wolf === 'away' ? 'away' : 'with',
      city: (raw.city as string) in CITIES ? raw.city : s.city,
      towns: pick(raw.towns, s.towns, ['occupied', 'free', 'retaken']),
      past: Object.fromEntries(Object.entries(isBag(raw.past) ? raw.past : {}).filter(([, n]) => Number.isInteger(n) && (n as number) >= 0)),
    });
  }
  s.done = done;
  s.jobs = Object.fromEntries(Object.entries(isBag(raw.jobs) ? raw.jobs : {}).flatMap(([id, a]) => (kept(a)?.id === id ? [[id, kept(a)!]] : [])));
  /* until 2 January 2027 a job took the place of the story */ const job = at && list.find((m) => m.id === at.id && isJob(m));
  if (job) {
    if (at.step !== job.steps[0].id) s.jobs[at.id] ??= at;
    delete s.at;
  } else if (at) s.at = at;
  else delete s.at;
  return s;
}
