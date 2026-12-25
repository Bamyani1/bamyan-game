import * as THREE from 'three';
import type { CameraShot, Game, Npc, NpcModel, V3, Vehicle, VehicleKind } from '../core/types';
import { readTime, type Pair } from '../core/read'; import { spot, vec, type At, type Spot } from './kit';
import type { TaleInfo } from './sangar/info';
/** Thrown into a step when its mission fails, restarts or is replaced. */
export class Stop extends Error {}
/** enter runs first; then update runs each frame until it returns true; exit always runs. A step with `back` is a checkpoint: `back` puts the world in order when play resumes there. */
export interface Step { id: string; back?(m: Run): void | Promise<void>; enter?(m: Run): void | Promise<void>; update?(m: Run, dt: number): boolean | void; exit?(m: Run): void }
export interface Mission extends Partial<TaleInfo> { id: string; title: string; dari: string; sub: Pair; /** a place by its name in kit.ts, or [x, z] */ at: At; hour: number; traffic: number; ambient: number; heat: boolean; /** false: no children in the street, for every mission with a fight */ kids?: boolean; /** season and weather; summer and calm without it */ sky?: Parameters<Game['sky']['scene']>[0]; next?: string; pay?: number; steps: Step[] }
/** Who speaks, the English line, the Dari line. */
export type Said = [who: string, en: string, fa: string];
export interface Beat { who?: string; text?: string; dari?: string; secs?: number; cam?: CameraShot | (() => CameraShot); do?: () => void }
/** Jan Mohsen's motorbike, the same red one in every mission. */
export const BIKE = 0x7a1512;
type Where = At | V3 | Spot | (() => V3);
const here = (g: Game, w: At | Spot) => (typeof w === 'string' || 'length' in w ? spot(g, w) : w);
export class Run {
  over = false; step = 0; check = 0; data: Record<string, any> = {}; private waits: { f: (dt: number) => boolean; ok: () => void }[] = []; private hooks = new Set<(dt: number) => void>(); private stepHooks = new Set<(dt: number) => void>(); private bag: (() => void)[] = []; private stepBag: (() => void)[] = []; private stopped: Promise<never>; private halt!: (e: Error) => void; private skipAll = false; /** called at each checkpoint */ saved: (r: Run) => void = () => {}; cars = new Map<string, Vehicle>(); people = new Map<string, Npc>();
  constructor(public g: Game, public mission: Mission, private onFail: (r: Run, why: Pair) => void) { this.stopped = new Promise<never>((_, no) => (this.halt = no)); this.stopped.catch(() => {}); this.bag.push(g.on('scene:skip', () => (this.skipAll = true))); }
  /** Rejects with Stop as soon as the run ends. */
  guard<T>(p: Promise<T> | T): Promise<T> { return this.over ? this.stopped : Promise.race([Promise.resolve(p), this.stopped]); }
  until(f: (dt: number) => boolean) { return this.guard(new Promise<void>((ok) => this.waits.push({ f, ok }))); }
  wait(s: number) { let t = 0; return this.until((dt) => (t += dt) >= s); }
  /** Runs every frame, to the end of this step or of the whole mission. */
  each(f: (dt: number) => void, whole = false) { (whole ? this.hooks : this.stepHooks).add(f); }
  /** Clean-up when the mission ends, or when the step ends. */
  after(f: () => void, step = false) { (step ? this.stepBag : this.bag).push(f); }
  on: Game['on'] = (k, f) => { const off = this.g.on(k, f); this.after(off); return off; };
  tick(dt: number) { for (const h of [...this.hooks, ...this.stepHooks]) if (!this.over) h(dt); for (const w of [...this.waits]) if (!this.over && w.f(dt)) { this.waits.splice(this.waits.indexOf(w), 1); w.ok(); } }
  fail(why: Pair) { if (!this.over) { this.stop(); this.onFail(this, why); } }
  stop() { if (this.over) return; this.over = true; this.waits = []; this.hooks.clear(); this.stepHooks.clear(); this.halt(new Stop()); }
  endStep() { this.stepHooks.clear(); this.stepBag.splice(0).forEach(safe); }
  /** Removes everything the mission made. Kept vehicles stay in the world. */
  clean(all = true) { this.endStep(); this.bag.splice(0).reverse().forEach(safe); for (const n of this.people.values()) safe(() => n.remove()); this.people.clear(); for (const [id, v] of this.cars) if (all || !this.data['keep:' + id]) safe(() => { if (this.g.player.vehicle === v) this.g.vehicles.exit(); v.remove(); }); this.cars.clear(); }
  async play(from: number, ready: () => Promise<void>) {
    const s = this.mission.steps; for (let i = from; i < s.length; i++) { this.step = i; if (s[i].back) { this.check = i; this.saved(this); } if (i === from) { await this.guard(s[i].back?.(this)); await this.guard(ready()); } await this.guard(s[i].enter?.(this)); if (s[i].update) await this.until((dt) => s[i].update!(this, dt) === true); s[i].exit?.(this); this.endStep(); }
  }

  at(w: Where): V3 { return typeof w === 'function' ? w() : w instanceof THREE.Vector3 ? w : vec(here(this.g, w as At | Spot)); }
  dist(w: Where) { return this.at(w).distanceTo(this.g.player.position); }
  /** Puts Jan Mohsen on his feet somewhere, in good health. */
  put(w: At | Spot, dx = 0, dz = 0) { const p = this.g.player, s = here(this.g, w); if (p.vehicle) this.g.vehicles.exit(); p.carry(null); void p.play(null); if (p.state === 'dead' || p.health < p.maxHealth) p.respawn(s.x + dx, s.z + dz, s.yaw); p.teleport(s.x + dx, s.z + dz, s.yaw, dx || dz ? undefined : s.y); p.setControl(true); p.camera.release(); p.camera.yaw = s.yaw; p.camera.pitch = -0.12; }
  person(id: string, model: NpcModel, name: string, w: At | Spot, o: { anim?: string; health?: number; dx?: number; dz?: number; yaw?: number; look?: number } = {}) { this.people.get(id)?.remove(); const s = here(this.g, w); const n = this.g.npcs.spawn({ id, model, name, x: s.x + (o.dx ?? 0), z: s.z + (o.dz ?? 0), y: s.y, yaw: o.yaw ?? s.yaw, story: true, anim: o.anim, health: o.health, look: o.look }); this.people.set(id, n); return n; }
  car(id: string, kind: VehicleKind, w: At | Spot, o: { keep?: boolean; health?: number; color?: number; locked?: boolean; look?: string } = {}) { const old = this.cars.get(id) ?? this.g.vehicles.get(id); if (old && typeof old.position?.x === 'number') { if (this.g.player.vehicle === old) this.g.vehicles.exit(); old.remove(); } const s = here(this.g, w); const v = this.g.vehicles.spawn(kind, { id, x: s.x, z: s.z, yaw: s.yaw, story: true, color: o.color ?? (id === 'bike' ? BIKE : undefined), health: o.health, locked: o.locked, look: o.look }); this.cars.set(id, v); if (o.keep) this.data['keep:' + id] = true; return v; }
  goal(text: Pair | null, detail?: Pair) { this.g.ui.objective(text, detail); }
  say(who: string, text: string, dari?: string, secs?: number) { return this.guard(this.g.ui.say(who, text, dari, secs)); }
  /** Lines that play while the action goes on. */
  chat(lines: Said[]) { for (const l of lines) void this.g.ui.say(...l); }
  /** A word about this very moment; left out while somebody speaks. */
  remark([who, en, fa]: Said) { this.g.ui.remark(who, [en, fa]); }
  mark(id: string, w: Where, kind: 'objective' | 'story' | 'enemy' | 'vehicle' | 'place' = 'objective', label?: Pair, beam = false) { this.g.ui.mark({ id, pos: typeof w === 'function' ? w : this.at(w), kind, label, beam }); this.after(() => this.g.ui.unmark(id), true); }
  /** Goal with a marker, done when Jan Mohsen is there. `car` keeps him in that vehicle. */
  async reach(text: Pair, detail: Pair | undefined, w: Where, o: { r?: number; foot?: boolean; stop?: boolean; car?: Vehicle; carName?: Pair; beam?: boolean; label?: Pair } = {}) {
    const g = this.g, inCar = () => !o.car || g.player.vehicle === o.car; let was = true; this.goal(text, detail); this.mark('goal', () => (inCar() ? this.at(w) : o.car!.position), 'objective', o.label, o.beam ?? true); const flat = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.z - b.z);
    await this.until(() => { const p = g.player, t = this.at(w), i = inCar(); if (i !== was) { was = i; if (i) this.goal(text, detail); else this.goal([`Get back ${o.carName?.[0] ?? 'in the car'}`, `پس ${o.carName?.[1] ?? 'به موتر'} بالا شو`], ['Press E next to it', 'پهلویش {E} را بزن']); } return i && p.state !== 'dead' && flat(p.position, t) < (o.r ?? 2.5) && Math.abs(p.position.y - t.y) < 4 && !(o.foot && p.vehicle) && !(o.stop && p.vehicle && Math.abs(p.vehicle.speed) > 1.2); }); g.ui.unmark('goal');
  }
  /** Goal that ends with the E key. */
  async use(text: Pair, detail: Pair | undefined, w: Where, label: Pair, r = 2.4, /** where the key works, if not at the marker */ at: Where = w) { const g = this.g; this.goal(text, detail); this.mark('goal', w, 'objective'); let hit = false; const id = 'mission-use'; g.interact.add({ id, pos: typeof at === 'function' ? at : this.at(at), r, label, priority: 5, enabled: () => !g.player.vehicle, run: () => { hit = true; } }); const off = () => g.interact.remove(id); this.after(off, true); await this.until(() => hit); off(); g.ui.unmark('goal'); }
  async ride(text: Pair, detail: Pair | undefined, v: Vehicle, label?: Pair) { this.goal(text, detail); this.mark('ride', () => v.position, 'objective', label); await this.until(() => this.g.player.vehicle === v); this.g.ui.unmark('ride'); }
  async leave(text: Pair = ['Get out', 'پایین شو'], detail: Pair = ['Press F', '{F} را بزن']) { if (!this.g.player.vehicle) return; this.goal(text, detail); await this.until(() => !this.g.player.vehicle); }

  /** Shot around a point. az 0 looks at the front of someone facing `yaw`; metres for d and h. */
  shot(w: Where, yaw: number, o: { az?: number; d?: number; h?: number; look?: number; fov?: number; to?: number; push?: number; dur?: number; side?: number; rise?: number } = {}): CameraShot {
    const p = this.at(w), a = yaw + (o.az ?? 0.5), b = a + (o.to ?? 0.06), d = o.d ?? 3, e = d - (o.push ?? 0.25), h = o.h ?? 1.55, y = p.y + (o.look ?? 1.4), s = o.side ?? 0, sx = Math.cos(a) * s, sz = -Math.sin(a) * s; const G = this.g.world; const f = (q: number, r: number, hh: number): [number, number, number] => { const x = p.x + Math.sin(q) * r, z = p.z + Math.cos(q) * r; return [x, Math.max(p.y + hh, p.y > G.heightAt(p.x, p.z) - 1.5 ? G.heightAt(x, z) + 0.4 : -1e9), z]; };
    return { from: f(a, d, h), to: f(b, e, h + (o.rise ?? 0)), look: [p.x + sx, y, p.z + sz], fov: o.fov ?? 38, dur: o.dur ?? 5, ease: 'linear' };
  }
  private last: CameraShot | null = null; private ended = -9;
  /** Right after a scene: keeps its last picture instead of going back to play, until the next put(). */
  still() { const g = this.g, s = this.last; if (!s || g.time - this.ended > 0.1) return; g.ui.hud(false); g.ui.letterbox(true); g.player.setControl(false); void g.player.camera.cinematic([{ ...s, from: s.to ?? s.from, to: undefined, look: s.lookTo ?? s.look, lookTo: undefined, fov: s.fovTo ?? s.fov, fovTo: undefined, dur: 1 }], { hold: true }); }
  /** Cutscene. Enter goes to the next line, holding it skips the rest. */
  async scene(beats: Beat[]) {
    const g = this.g, cam = g.player.camera; this.skipAll = false; g.ui.hud(false); g.ui.letterbox(true); g.player.setControl(false); const end = () => { this.ended = g.time; g.ui.letterbox(false); g.ui.hud(true); g.player.setControl(true); cam.release(); };
    try { /* what was being said on the road is said first, but not without end */ let t = 0; if (g.ui.talking) await this.until((dt) => (t += dt) > 14 || !g.ui.talking); g.ui.hush(); this.skipAll = false; for (const b of beats) { b.do?.(); if (this.skipAll) continue; const secs = Math.max(b.secs ?? (b.text ? 0 : 2.5), b.text ? readTime(b.text, g.settings.dari ? b.dari : '') : 0); if (b.cam) { const s = typeof b.cam === 'function' ? b.cam() : b.cam; this.last = s; const card = b === beats[0] && this.step === 0 && b.text ? 4.6 : 0; void cam.cinematic([{ ...s, dur: Math.max(secs, 0.1) + card }], { hold: true }); } if (b.text) await this.guard(g.ui.say(b.who ?? '', b.text, b.dari, secs)); else { let t = 0; await this.until((dt) => (t += dt) >= secs || this.skipAll || (t > 0.3 && (g.input.pressed('Enter') || g.input.pressed('Space')))); } } } finally { end(); }
  }
}
export const safe = (f: () => void) => { try { f(); } catch (e) { console.warn('clean-up', e); } };
