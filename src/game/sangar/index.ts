import type { Object3D } from 'three';
import type { OwnSound } from '../../audio/mixer';
import type { Wear } from '../../actors/outfits';
import type { Mission, Run } from '../run';
import type { Pair } from '../../core/read';
import type { HeroId, Row, TaleMission } from './info';
import { MOUNT } from './keys';
import { leadOf } from '../lead';
import { MISSIONS, store, TESTERS } from '../../core/testers';
import { blank, change, isJob, mend, recall, type Kept, type TaleSave } from './save';
/** Sangar: the action story beside the old missions, with its own list and its own saved game. Every folder in missions/ is found by itself. */
const FOUND = import.meta.glob<TaleMission>('./missions/*/mission.ts', { eager: true, import: 'default' });
/** Mission id to the sounds only it has. The files lie in public/assets/sangar/<folder>/. */
export const SOUNDS = Object.fromEntries(
  Object.entries(import.meta.glob<Record<string, OwnSound>>('./missions/*/sounds.json', { eager: true, import: 'default' })).map(([f, l]) => [
    's' + f.split('/')[2],
    l,
  ]),
);
export const SANGAR = Object.values(FOUND).filter((m) => !TESTERS || MISSIONS.includes(m.id)).sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
for (const [f, m] of Object.entries(FOUND)) {
  const lost = (['id', 'title', 'city', 'order', 'needs', 'hint', 'heroes'] as const).filter((k) => m?.[k] === undefined);
  if (lost.length) throw new Error(`${f} lacks ${lost.join(', ')}`);
  if (m.id !== 's' + f.split('/')[2]) throw new Error(`${f}: its id must be s${f.split('/')[2]}, not ${m.id}`);
}
/** What the missions show for the first time in play, drawn once while the game loads. */
export const kitOf = async (): Promise<Object3D[]> => (await Promise.all(SANGAR.map((m) => m.warm?.() ?? []))).flat();
const KEY = store('bamyan.sangar');
export class Tale {
  data: TaleSave = blank();
  constructor() {
    try {
      this.data = mend(JSON.parse(localStorage.getItem(KEY) ?? 'null'), SANGAR);
    } catch {
      /* unreadable: it begins anew */
    }
  }
  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* no room in this browser */
    }
  }
  isDone(id: string) {
    return this.data.done.includes(id);
  }
  /** For the test robot. */ steps(id: string) {
    return SANGAR.find((m) => m.id === id)?.steps ?? [];
  }
  /** What the missions behind him, or those before this one, have put on him. */
  wears(m?: Mission): Partial<Wear> {
    const n = m ? SANGAR.findIndex((q) => q.id === m.id) : SANGAR.length;
    return Object.assign({}, ...SANGAR.slice(0, n).map((q) => (this.isDone(q.id) ? q.wears : null)));
  }
  open(m: TaleMission) {
    return m.needs.every((n) => this.isDone(n) || !SANGAR.some((q) => q.id === n));
  }
  /** The checkpoint, if this build still has that place. */
  private place(a?: Kept) {
    const m = a && SANGAR.find((q) => q.id === a.id),
      step = m ? m.steps.findIndex((s) => s.id === a!.step && s.back) : -1;
    return m && step >= 0 ? { m, step, hero: a!.hero, keep: a!.keep } : null;
  }
  private get at() {
    return this.place(this.data.at);
  }
  /** Where a job of Kabul goes on, if he left it half way. */
  middle(id: string) {
    return this.place(this.data.jobs[id]);
  }
  /** Where the story stands, for the title menu. */ get line(): Pair {
    const m = this.next;
    return this.at?.step
      ? [`In the middle of ${m.title}`, `در بین «${m.dari}»`]
      : this.isDone(m.id)
        ? [`${m.title}, once more`, `باز «${m.dari}»`]
        : this.data.done.length
          ? [`Next: ${m.title}`, `بعدی: ${m.dari}`]
          : [`A new story: ${m.title}`, `داستان نو: ${m.dari}`];
  }
  get next(): TaleMission {
    return this.at?.m ?? SANGAR.find((m) => !this.isDone(m.id) && this.open(m)) ?? SANGAR[0];
  }
  /** The step where it goes on, and what was kept there. */
  get from() {
    return this.at ?? this.begin(this.next);
  }
  /** A mission chosen by its name: a job goes on where he left it, all others begin anew. */
  begin(m: TaleMission) {
    return this.middle(m.id) ?? { m, step: 0, hero: undefined, keep: undefined };
  }
  /** Who can lead this mission now: those it allows who have joined. A captive leads only what is already behind the team. */
  leads(m: Mission): HeroId[] {
    /* the main character of a city needs to join nobody */ const main = leadOf(m.city ?? 'bamyan'),
      h = m.heroes ?? [main],
      t = this.data.team,
      l = h.filter((k) => k === main || t[k] === 'with' || (t[k] === 'captive' && this.isDone(m.id)));
    return l.length ? l : h.slice(0, 1);
  }
  /** The story of this city has been played to its end once: only then the player says who leads. */
  finished(m: Mission) {
    return SANGAR.every((q) => q.city !== m.city || this.isDone(q.id));
  }
  /** Whom the player can choose between before a mission; nobody the first time through the story, or when it goes on from a checkpoint. */
  choice(id?: string): HeroId[] {
    const f = this.from,
      m = id ? SANGAR.find((q) => q.id === id && !this.middle(id)) : f.step ? undefined : f.m,
      l = m && this.finished(m) ? this.leads(m) : [];
    return l.length > 1 ? l : [];
  }
  choose(h: HeroId) {
    this.data.hero = h;
    this.save();
  }
  leader(m: Mission): HeroId {
    const h = this.leads(m);
    const main = leadOf(m.city ?? 'bamyan');
    if (!this.finished(m)) return m.first ?? (m.heroes?.includes(main) === false ? h[0] : main);
    return h.includes(this.data.hero) ? this.data.hero : (h[0] ?? main);
  }
  keysOf(m: Mission = this.next): Row[] {
    return [...(m.keys ?? []), ...MOUNT];
  }
  /** For the menu, in the order of the story. */
  get list() {
    return SANGAR.map((m) => ({
      id: m.id,
      title: m.title,
      dari: m.dari,
      city: m.city,
      hint: m.hint,
      done: this.isDone(m.id),
      open: this.isDone(m.id) || this.open(m),
    }));
  }
  /** A mission played again does not push out the checkpoint of one he has not finished. */
  keepAt(m: Mission, step: number, keep: unknown, hero: HeroId) {
    const a = this.at,
      kept: Kept = { id: m.id, step: m.steps[step].id, hero, keep: keep ? (JSON.parse(JSON.stringify(keep)) as Record<string, unknown>) : undefined };
    if (isJob(m)) {
      if (step) this.data.jobs[m.id] = kept;
      else delete this.data.jobs[m.id];
      return this.save();
    }
    if (a && a.m.id !== m.id && this.isDone(m.id) && !this.isDone(a.m.id)) return;
    this.data.at = kept;
    this.save();
  }
  /** Only the first time changes the country: a mission played again is a memory. */
  pass(r: Run) {
    const m = r.mission,
      c = (typeof m.brings === 'function' ? m.brings(r) : m.brings) ?? {};
    if (!this.isDone(m.id)) {
      this.data.done.push(m.id);
      change(this.data, c);
    } else recall(this.data, c);
    if (this.data.at?.id === m.id) delete this.data.at;
    delete this.data.jobs[m.id];
    this.save();
  }
  reset() {
    this.data = { ...blank(), jobs: this.data.jobs };
    this.save();
  }
}
