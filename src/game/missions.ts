import { Vector3 } from 'three';
import type { Game, MissionInfo, MissionsApi, System } from '../core/types';
import { Free, type Save } from './free';
import { freeSpot, onRoad, spot, vec } from './kit';
import { Run, Stop, type Mission } from './run';
import { STORY } from './story';
const KEY = 'bamyan.save'; const blank = (): Save => ({ v: 1, done: [], money: 100, sherds: [], fares: 0 });
class Missions implements MissionsApi {
  run: Run | null = null; private saveData: Save; free: Free; private token = 0; private busy = false;
  constructor(private g: Game) { let s: Save | null = null; try { s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* unreadable save */ } this.saveData = s?.v === 1 ? { ...blank(), ...s } : blank(); this.free = new Free(g, this.saveData, () => this.save()); }
  init() { const g = this.g; this.free.init(); g.on('player:dead', () => { this.run?.fail('Nawroz needs a moment, and probably a doctor.'); }); if (g.q.has('qa')) g.on('game:start', () => { const m = g.q.get('mission'); if (m) this.start(m, Number(g.q.get('step') ?? 0)); else this.roam(false); }); }
  get index() { const i = STORY.findIndex((m) => !this.saveData.done.includes(m.id)); return i < 0 ? STORY.length : i; }
  get active() { return this.run && !this.run.over ? this.run.mission.id : this.busy ? (this.run?.mission.id ?? null) : null; }
  get hasSave() { return !!localStorage.getItem(KEY); } get sherds() { return this.saveData.sherds.length; } get money() { return this.saveData.money; } get life() { return this.free.life; }
  get list(): MissionInfo[] { const n = this.index; return STORY.map((m, i) => { const s = spot(this.g, m.at); return { id: m.id, title: m.title, dari: m.dari, sub: m.sub, x: s.x, z: s.z, done: this.saveData.done.includes(m.id), open: i <= n }; }); }
  save() { localStorage.setItem(KEY, JSON.stringify(this.saveData)); }
  newGame() { for (const k of ['bag', 'energy', 'friends', 'log', 'views', 'faces', 'places', 'shots'] as const) delete this.saveData[k]; Object.assign(this.saveData, blank(), { done: [], sherds: [] }); this.free.reset(); this.save(); this.g.emit('game:start', {}); this.g.started = true; this.start(STORY[0].id); }
  resume() { this.g.started = true; this.g.emit('game:start', {}); const n = this.index; const at = n === 0 ? 'home' : n >= STORY.length ? 'teahouse_door' : 'teahouse_door'; if (n === 0) return this.start(STORY[0].id); const s = spot(this.g, at); this.g.player.teleport(s.x, s.z, s.yaw, s.y); if (!this.g.q.get('t')) this.g.sky.set(STORY[n]?.hour ?? 10); this.bike(at); this.roam(true); }
  /** The motorbike always waits near where Nawroz comes back to the world. */
  private bike(at: string) { const g = this.g, old = g.vehicles.get('bike'); if (old && typeof old.position?.x === 'number' && old.position.distanceTo(g.player.position) < 60 && !old.dead) return; old?.remove?.(); const s = spot(g, at), r = onRoad(g, s.x, s.z, 3.4, 80), f = freeSpot(g, r.x + Math.cos(r.yaw) * 3.2, r.z - Math.sin(r.yaw) * 3.2); g.vehicles.spawn('motorbike', { id: 'bike', x: f.x, z: f.z, yaw: r.yaw, story: true }); }

  start(id: string, from = 0) { const m = STORY.find((q) => q.id === id); if (m) void this.go(m, from, {}); }
  /** The menu's restart goes back to the first step. */
  restart() { if (this.run) void this.go(this.run.mission, 0, {}); }
  private async go(m: Mission, from: number, keep: Record<string, unknown>, again = false) {
    const g = this.g, me = ++this.token; this.busy = true; const old = this.run; this.free.leave(); g.interact.remove('story-start'); old?.stop(); await g.ui.fade(1, g.started && g.time > 0.5 ? 0.6 : 0.01); if (me !== this.token) return; old?.clean(); g.ui.reset(); const P = g.player; if (P.state === 'dead') { if (P.vehicle) g.vehicles.exit(); const { x, y, z } = P.position; P.respawn(x, z, P.yaw); P.teleport(x, z, P.yaw, y); } const r = (this.run = new Run(g, m, (q, why) => void this.failed(q, why))); Object.assign(r.data, keep); r.data.night = (h: number) => { if (!g.q.get('t')) g.sky.set(h); };
    if (!g.q.get('t')) { g.sky.frozen = false; g.sky.rate = 0.12; g.sky.set(m.hour + from * 0.04); } g.vehicles.setTraffic(m.traffic); g.npcs.setAmbient(m.ambient); g.vehicles.clearHeat(); g.vehicles.heatEnabled = m.heat; this.busy = false;
    try {
      await r.play(from, async () => { await r.wait(0.35); void g.ui.fade(0, 0.8); if (!again) { g.emit('mission:start', { id: m.id, title: m.title }); g.ui.banner(`${m.title}|${m.dari}`, m.sub, 'start'); } }); if (r.over) return; await this.passed(r);
    } catch (e) { if (!(e instanceof Stop)) { console.error('[mission ' + m.id + ']', e); if (me === this.token && !r.over) r.fail('Something went wrong with the story. Trying again.'); } }
  }
  private async passed(r: Run) {
    const g = this.g, m = r.mission, me = this.token; const pay = (r.data.pay ?? m.pay ?? 0) as number; r.stop(); const first = !this.saveData.done.includes(m.id); if (first) this.saveData.done.push(m.id); this.saveData.money += pay; this.save(); g.emit('mission:pass', { id: m.id, title: m.title }); g.ui.reset(); const last = m.id === STORY[STORY.length - 1].id;
    if (!last) g.ui.banner(`${m.title}|${m.dari}`, pay ? `Done. ${pay} afghani earned.` : 'Done.', 'pass'); if (m.next) { await new Promise((k) => setTimeout(k, 2600)); if (me === this.token) this.start(m.next); return; }
    await g.ui.fade(1, 0.7); if (me !== this.token) return; r.clean(false); g.player.camera.release(); this.run = null; const p = g.player.position; g.player.teleport(p.x, p.z, g.player.yaw, p.y); g.player.setControl(true); void g.player.play(null);
    if (last) { const s = spot(g, 'teahouse_door'); g.player.teleport(s.x, s.z, s.yaw, s.y); if (!g.q.get('t')) g.sky.set(8.5); this.bike('teahouse_door'); } else if (m.id === 'kachalu') this.bike('depot'); this.roam(true); await g.ui.fade(0, 0.9);
  }
  private async failed(r: Run, why: string) {
    const g = this.g, m = r.mission, me = ++this.token; this.busy = true; g.emit('mission:fail', { id: m.id, reason: why }); g.ui.reset(); g.audio.music(null); g.ui.banner('Not like that', why, 'fail'); await new Promise((k) => setTimeout(k, 2800)); if (me !== this.token) return; const keep = r.data.from ? { from: r.data.from } : {}; void this.go(m, r.check, keep, true);
  }
  /** Free roam with the next story marker. */
  roam(fade: boolean) {
    const g = this.g; g.ui.reset(); this.busy = false; g.sky.rate = 0.5; this.free.enter(); if (fade) void g.ui.fade(0, 0.9); const n = STORY[this.index]; if (n) { const p = vec(spot(g, n.at)); this.park = n.at === 'big_base' ? vec(onRoad(g, spot(g, 'crowd_centre').x, spot(g, 'crowd_centre').z, 3.4, 300)) : null; this.corner.set(-1062, g.world.heightAt(-1062, -652), -652); this.parked = null; g.ui.mark({ id: 'story', pos: () => (this.driving() ? this.park! : this.below() ? this.corner : p), kind: 'story', label: n.title, beam: true }); g.interact.add({ id: 'story-start', pos: p, r: 5, label: `Start ${n.title}`, priority: 9, enabled: () => this.free.active && !this.free.busy && !this.free.life.cur && !(g.player.vehicle && Math.abs(g.player.vehicle.speed) > 3), run: () => this.start(n.id) }); this.hint(); } else { g.ui.toast('The valley is yours', 'Drink tea, drive a taxi with T, look for twelve pottery sherds, or replay a mission from the map.'); }
  }
  /** The niche is up a footpath: drivers are sent to the road below it. */
  private park: ReturnType<typeof vec> | null = null; private parked: string | null = null;
  private driving() { const v = this.g.player.vehicle, q = this.park; return !!(q && v && Math.hypot(v.position.x - q.x, v.position.z - q.z) > 15); }
  /** On foot below the niche: the easy slope goes round the west end of the long house. The direct line is terraced. */
  private corner = new Vector3(); private below() { const p = this.g.player.position, q = this.park; return !!q && p.z > -650 && Math.hypot(p.x - q.x, p.z - q.z) < 170 && Math.hypot(p.x - this.corner.x, p.z - this.corner.z) > 6; }
  private hint() {
    const n = STORY[this.index], g = this.g; if (!n) return; const near = !!this.park && Math.hypot(g.player.position.x - this.park.x, g.player.position.z - this.park.z) < 60; const t = near && g.player.vehicle ? 'Park here and walk up to the niche' : near ? 'Walk up to the great niche' : NEXT[n.id]; if (t === this.parked) return; this.parked = t; g.ui.objective(n.title, t);
  }
  update(dt: number) {
    const g = this.g; this.run?.tick(dt); this.free.update(dt); this.free.camera((this.run && !this.run.over ? this.run.data.shoot : null) ?? null);
    if (this.free.active && this.wasBusy && !this.free.busy) this.roam(false); this.wasBusy = this.free.busy; if (this.free.active && !this.free.busy) this.hint();
  }
  private wasBusy = false;
}
const NEXT: Record<string, string> = { chai: 'Go home', kachalu: 'Kaka Qurban is waiting in the potato field', niche: 'Ustad Zahra is waiting at the great niche', dust: 'Go back to the great niche', gholghola: 'The thieves are at Shahr-e Gholghola', light: 'The pickup is at Gholghola' };
export function create(g: Game): System { const m = new Missions(g); g.missions = m; return { name: 'missions', init: () => m.init(), update: (dt) => m.update(dt) }; }
