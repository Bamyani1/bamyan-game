/** The road trip between Bamyan and Band-e Amir: about 75 km (en.wikipedia.org/wiki/Band-e_Amir_National_Park), told with a card while the other place is loaded. Drivers take their car along, walkers ride in a minivan. */
import * as THREE from 'three';
import type { Game, Vehicle } from '../../core/types';
import { atLakes } from './data';
type Car = Vehicle & { place(x: number, z: number, yaw: number): void };
/** A spot where a trip begins. yaw: the way a car faces that has just come from the other place. */
export interface Gate { id: string; x: number; z: number; yaw: number; /** to the lakes */ out: boolean; /** for drivers, for walkers */ car: boolean; foot: boolean; r: number }
/** Hours on the road: 75 km, much of it gravel, at about 50 km/h. */
const HOURS = 1.5;
export class Trip {
  busy = false; /** counts the trips: one that was called off goes no further */ private n = 0; gates: Gate[]; private card = document.createElement('div'); private first = true;
  constructor(private g: Game, private load: () => Promise<void>, private show: (lake: boolean) => void) {
    const w = g.world, road = (x: number, z: number, tx: number, tz: number, minW: number) => { const n = w.nearestRoad(x, z, 200, minW); if (!n) return { x, z, yaw: Math.atan2(tx - x, tz - z) }; const p = n.road.p, a = Math.max(0, n.k - 3), b = Math.min(p.length - 3, n.k + 3); let dx = p[b] - p[a], dz = p[b + 2] - p[a + 2]; if (dx * (tx - x) + dz * (tz - z) < 0) { dx = -dx; dz = -dz; } const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; /* right side of the road */ const o = n.road.w / 4; return { x: p[n.k] - dz * o, z: p[n.k + 2] + dx * o, yaw: Math.atan2(dx, dz) }; };
    // the road to Yakawlang where it leaves the town; the lakes' road where it leaves the map; the minivan stop of the open map (OpenStreetMap: bus_station, "Minivan stop")
    const town = road(-1950, -634, 0, -300, 8), pass = road(5960, 20090, 1300, 18980, 6), van = w.amir?.points.find((p) => p.k === 'bus_station') ?? { x: 174, z: 18755 };
    this.gates = [{ id: 'town', ...town, out: true, car: true, foot: true, r: 11 }, { id: 'pass', ...pass, out: false, car: true, foot: true, r: 13 }, { id: 'van', x: van.x, z: van.z, yaw: Math.atan2(480 - van.x, 18800 - van.z), out: false, car: true, foot: true, r: 7 }];
    for (const q of this.gates) { const at = new THREE.Vector3(); g.interact.add({ id: 'trip-' + q.id, r: q.r, priority: 1, pos: () => at.set(q.x, g.player.position.y, q.z), get label() { const to = q.out ? 'Band-e Amir' : 'Bamyan'; return g.player.vehicle ? `Drive to ${to}, 75 km` : `Ride to ${to} in a minivan`; }, enabled: () => !this.busy && this.free(), run: () => void this.go(q.out) }); }
    const c = this.card; c.className = 'b-trip'; c.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.5rem;z-index:30;opacity:0;transition:opacity .5s;pointer-events:none;color:#f0e4c8;text-align:center;visibility:hidden';
    (document.getElementById('ui') ?? document.body).append(c);
  }
  /** Between missions only, with nothing else in hand. */
  private free() { const g = this.g, v = g.player.vehicle, m = g.missions as unknown as { active: string | null; free?: { fare?: unknown; life?: { cur?: unknown } } }; return !m.active && !m.free?.fare && !m.free?.life?.cur && (!v || (!v.dead && Math.abs(v.speed) < 14)) && !(g.vehicles.wanted > 0); }
  private text(out: boolean) {
    const c = this.card; c.textContent = ''; const line = (t: string, css: string, cls = '') => { const e = document.createElement('div'); e.textContent = t; e.className = cls; e.style.cssText = css; c.append(e); };
    line(out ? 'Band-e Amir' : 'Bamyan', 'font:500 2.6rem Kufi'); line(out ? 'بند امیر' : 'بامیان', 'font-size:1.7rem', 'fa'); line('75 km of mountain road', 'font-size:1.25rem;color:#d9c79c;margin-top:.8rem');
  }
  async go(out: boolean) {
    if (this.busy) return; this.busy = true; const g = this.g, P = g.player, car = P.vehicle as Car | null, me = ++this.n, off = () => me !== this.n || this.away; P.setControl(false);
    try {
      this.text(out); await g.ui.fade(1, 0.8); if (off()) return; this.card.style.visibility = 'visible'; this.card.style.opacity = '1'; const from = performance.now();
      if (out) await this.load(); if (off()) return; g.sky.set(g.sky.time + HOURS); this.show(out);
      const q = this.gates.find((a) => a.id === (out ? (car ? 'pass' : 'van') : 'town'))!, put = () => { if (car) car.place(q.x, q.z, q.yaw); else P.teleport(q.x, q.z, q.yaw); }; put(); P.camera.yaw = q.yaw; P.camera.pitch = 0.12;
      // the ground under the wheels first, then what stands around; a slow network may finish the houses later
      const V = (window as unknown as { __valley?: { busy: number } }).__valley, until = performance.now() + 25000; let still = 0; while (performance.now() < until && still < 5) { await nap(100); if (off()) return; if (!g.world.known(q.x, q.z)) put(); still = g.world.known(q.x, q.z) && (V?.busy ?? 0) === 0 ? still + 1 : 0; }
      if (off()) return; put(); g.engine.adopt(g.scene); await Promise.race([g.engine.renderer.compileAsync(g.scene, g.camera).catch(() => {}), nap(8000)]); await nap(Math.max(300, 2600 - (performance.now() - from)));
      if (off()) return; put(); P.camera.yaw = q.yaw; this.card.style.opacity = '0'; await nap(450); if (off()) return; this.card.style.visibility = 'hidden'; P.setControl(true); await g.ui.fade(0, 1.2);
      if (out && this.first) { this.first = false; g.ui.toast('Band-e Amir', car ? 'Follow the road down to the lakes. Come back here to drive home.' : 'The minivan waits here for the way home.'); }
    } catch (e) { console.error('road trip', e); if (off()) return; if (out && !atLakes(P.position.z)) this.show(false); this.card.style.opacity = '0'; this.card.style.visibility = 'hidden'; P.setControl(true); await g.ui.fade(0, 0.6); g.ui.toast('The road is closed', 'Something could not be loaded. Try again later.'); } finally { if (!off()) this.busy = false; }
  }
  /** A mission has begun, he quit or he went down on the way: that takes him elsewhere, and this trip must not. */
  private get away() { return !roams(this.g) || this.g.player.state === 'dead'; }
  update() { if (!this.busy || !this.away) return; this.n++; this.busy = false; this.card.style.opacity = '0'; this.card.style.visibility = 'hidden'; }
}
/** Free roam goes on: no mission, no title screen. */
export const roams = (g: Game) => (g.missions as unknown as { free?: { active: boolean } }).free?.active !== false;
const nap = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
