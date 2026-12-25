import * as THREE from 'three';
import type { Game, LoopHandle, SoundOpts } from '../../../core/types';
import type { Train, Wagon } from './train';
import { EAVES, HALF } from './train_look';
/** What one hears of the train: the rolling under his feet, each joint of the rails under each pair of axles, buffers and hooks that knock from carriage to carriage, brakes, the wind of the journey. Cut by tools/audio/train.py. */
const LIST = { train_roll: { loop: [0.1, 14], vol: 0.75, ref: 7 }, train_inside: { loop: [0.1, 14], vol: 0.85, ref: 7 }, train_squeal: { loop: [0.1, 2.6], vol: 0.6, ref: 7 }, train_click: { slot: 0.45, takes: 4, vol: 0.75, ref: 5 }, train_clank: { slot: 1.25, takes: 4, vol: 1, ref: 9 }, train_hook: { slot: 1.15, takes: 1, vol: 0.95, ref: 5 }, train_tight: { slot: 0.27, takes: 2, vol: 0.8, ref: 4 }, train_rung: { slot: 0.16998, takes: 4, vol: 0.5, ref: 3 }, train_ratchet: { slot: 1.05, takes: 1, vol: 0.7, ref: 4 } };
/** Between two joints of the rails, metres; the left and the right rail together. */ const JOINT = 12.5, AXLES = [4.6, -4.6], { min, max, abs, floor, exp } = Math;

export class TrainSound {
  private beds = new Map<string, LoopHandle>(); private lev = new Map<string, number>(); private last = new Map<number, number>(); private p = new THREE.Vector3(); private indoors = 0; private open = true;
  constructor(private g: Game, private t: Train) { void g.audio.add?.('train', LIST, `${import.meta.env.BASE_URL}assets/sangar/train/`).catch((e) => console.error('train sounds', e)); t.news.knock = (w, how, hard) => this.knock(w, how, hard); }
  private knock(w: Wagon, how: 'push' | 'pull', hard: number) { const k = min(1, hard * 2.4); this.g.audio.play('train_clank', { pos: w.out(0, 1.5, -HALF, new THREE.Vector3()), vol: (how === 'push' ? 1 : 0.7) * (0.15 + 0.85 * k), rate: (how === 'push' ? 0.92 : 1.12) - 0.1 * k }); }
  private bed(name: string, vol: number, rate: number, dt: number, pos?: THREE.Vector3) {
    const l = (this.lev.get(name) ?? 0) + (vol - (this.lev.get(name) ?? 0)) * (1 - exp(-5 * dt)); this.lev.set(name, l); let h = this.beds.get(name); if (l > 0.012 && !h && this.g.audio.has?.(name)) this.beds.set(name, (h = this.g.audio.loop(name, { vol: 0, rate, pos }))); if (!h) return; if (l < 0.008) { h.stop(0.4); this.beds.delete(name); return; } const o: SoundOpts = { vol: l, rate }; if (pos) o.pos = pos; h.set(o);
  }
  update(dt: number) {
    if (!this.open || dt <= 0) return; const { g, t } = this, P = t.hero(), at = P.position, w = t.wagonAt(at) ?? t.wagons.reduce((a, b) => (abs(a.z - at.z) < abs(b.z - at.z) ? a : b)), v = abs(w.v), k = min(1.2, v / 12.5), dx = max(0, abs(at.x - t.x) - 1.5), dz = max(0, abs(at.z - w.z) - w.half), far = 1 / (1 + (dx * dx + dz * dz) / 60), inside = w.shape.floors.length > 2 && at.y < t.y + EAVES - 0.4 && dx === 0 && dz === 0 && at.z < w.z + 5.9 ? 1 : 0; this.indoors += (inside - this.indoors) * (1 - exp(-6 * dt)); const i = this.indoors;
    this.bed('train_roll', far * (0.12 * min(1, v) + 0.75 * k) * (1 - 0.8 * i), 0.62 + 0.4 * k, dt); this.bed('train_inside', far * i * (0.1 * min(1, v) + 0.9 * k), 0.65 + 0.38 * k, dt); this.bed('wind_high', (dx || dz ? 0.15 : 1) * k * k * 0.55 * (1 - i) * (at.y > t.y + EAVES ? 1 : 0.5), 0.85 + 0.3 * k, dt);
    /* brakes: the engine's far off, the hand brake right here */ const b = t.wagons.find((q) => q.hand > 0.05 && abs(q.v) > 0.15); this.bed('train_squeal', b ? b.hand * (0.35 + 0.65 * min(1, 3 / (abs(b.v) + 0.5))) * far : 0, b ? 0.8 + 0.25 * min(1, abs(b.v) / 8) : 0.9, dt, b ? b.out(BRAKES.x, 0.9, BRAKES.z, this.p) : undefined);
    for (const q of t.wagons) { if (abs(q.z - at.z) > 34) continue; const near = 1 - abs(q.z - at.z) / 40; for (const [n, a] of AXLES.entries()) { const s = t.along(q.z + a), id = q.i * 2 + n, j = floor(s / JOINT), was = this.last.get(id); this.last.set(id, j); if (was === undefined || was === j || abs(q.v) < 0.3) continue; const pos = q.out(0, 0.6, a, new THREE.Vector3()); g.audio.play('train_click', { pos, vol: (0.25 + 0.75 * min(1, abs(q.v) / 9)) * near * (1 - 0.35 * i), rate: 0.86 + 0.16 * min(1, abs(q.v) / 12.5) }); } }
  }
  end() { this.open = false; for (const h of this.beds.values()) h.stop(0.3); this.beds.clear(); this.t.news.knock = undefined; this.g.audio.forget?.('train'); }
}
const BRAKES = { x: 0, z: 4.6 };
