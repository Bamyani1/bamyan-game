import type { Mission } from '../run';
import { glowSample } from './glow';
import { samples } from './props';
import { ROOF } from './roof';
/** Tak Tak (Knock, Knock): the action story beside chapter one, with its own list and its own saved game. */
export const TAKTAK: Mission[] = [ROOF];
/** What it shows for the first time in play, drawn once while the game loads. */
export const kitOf = () => [...samples(), glowSample()];
const KEY = 'bamyan.taktak';
export interface TaleSave { v: 1; done: string[]; at?: { id: string; step: string; keep?: Record<string, unknown> } }
export class Tale {
  data: TaleSave = { v: 1, done: [] };
  constructor() { try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<TaleSave> | null; if (s && s.v === 1) { this.data.done = Array.isArray(s.done) ? s.done.filter((d) => TAKTAK.some((m) => m.id === d)) : []; const m = TAKTAK.find((q) => q.id === s.at?.id); if (m && s.at && m.steps.some((q) => q.id === s.at!.step && q.back)) this.data.at = { id: m.id, step: s.at.step, keep: s.at.keep && typeof s.at.keep === 'object' ? s.at.keep : undefined }; } } catch { /* unreadable: it begins anew */ } }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* no room in this browser */ } }
  /** What the title menu says under its name. */
  get line() { const m = this.next; return this.data.at && this.data.at.step !== m.steps[0].id ? `In the middle of ${m.title}` : this.data.done.includes(m.id) ? `${m.title}, once more` : `A new story: ${m.title}`; }
  get next(): Mission { return TAKTAK.find((m) => m.id === this.data.at?.id) ?? TAKTAK.find((m) => !this.data.done.includes(m.id)) ?? TAKTAK[0]; }
  /** The step where it goes on, and what was kept there. */
  get from() { const a = this.data.at, m = this.next; return { m, step: a ? Math.max(0, m.steps.findIndex((s) => s.id === a.step)) : 0, keep: a?.keep }; }
  keepAt(m: Mission, step: number, keep: unknown) { this.data.at = { id: m.id, step: m.steps[step].id, keep: keep ? (JSON.parse(JSON.stringify(keep)) as Record<string, unknown>) : undefined }; this.save(); }
  pass(m: Mission) { if (!this.data.done.includes(m.id)) this.data.done.push(m.id); delete this.data.at; this.save(); }
}
