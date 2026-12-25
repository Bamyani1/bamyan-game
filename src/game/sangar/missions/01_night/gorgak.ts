import * as THREE from 'three';
import type { Game } from '../../../../core/types';
import { crowd, pace, type Beast } from '../../../../world/animals/crowd';
import type { Coat } from '../../../../world/animals/model';
import { flat, wrap } from '../../noise';
type P2 = { x: number; z: number };
const FAST = 7.2, SIZE = 1.18;
/**
 * The wolf of this mission, for now in the shape of a big grey dog. Everything the mission asks of him is here: `near`, `warn`, `send`, `leap`, `vanish`.
 * When game/team/wolf.ts is there, only this file changes.
 */
export class Gorgak {
  private b: Beast; pos = new THREE.Vector3(); private v = 0; private trail: P2[] = []; private way: P2[] | null = null; private done: (() => void) | null = null; private eye: THREE.Vector3 | null = null; private bark = 0; private barks = false; private grip: (() => THREE.Vector3) | null = null; private pop = 0; gone = false;
  constructor(private g: Game, x: number, z: number, yaw: number) { this.b = crowd(g).add('dog', COAT); this.b.scale = SIZE; this.b.yaw = yaw; this.set(x, z); }
  set(x: number, z: number, yaw = this.b.yaw) { this.pos.set(x, this.g.world.floorAt(x, z), z); this.b.yaw = yaw; this.trail = []; this.v = 0; this.seat(0); }
  /** He goes where he likes again: a little behind and beside the player. */
  near() { this.way = null; this.eye = null; this.barks = false; this.grip = null; }
  /** Stands still, looks at a place and growls. */
  warn(p: THREE.Vector3) { this.eye = p.clone(); this.way = null; this.say('growl'); }
  /** Runs along the points; `bark` when he is there. */
  send(way: [number, number][], bark = false) { this.way = way.map(([x, z]) => ({ x, z })); this.eye = null; this.grip = null; this.barks = bark; return new Promise<void>((ok) => (this.done = ok)); }
  /** Springs at a man and hangs on to him. */
  leap(at: () => THREE.Vector3) { this.grip = at; this.way = null; this.eye = null; this.pop = 0; this.say('snarl'); }
  get biting() { return !!this.grip && flat(this.grip(), this.pos) < 1.1; }
  /** Two shades of the one voice the game has; the wolf brings his own. */
  say(k: 'growl' | 'snarl' | 'bark' | 'yelp') { this.g.audio.play('dog', { pos: this.pos, vol: k === 'growl' ? 0.55 : 1, rate: k === 'growl' ? 0.55 : k === 'snarl' ? 0.72 : k === 'yelp' ? 1.5 : 0.86 }); }
  update(dt: number) {
    if (this.gone || dt <= 0) return; const P = this.g.player.position, p = this.pos, T = this.trail, l = T[T.length - 1]; if (!l || flat(l, P) > 0.7) { T.push({ x: P.x, z: P.z }); if (T.length > 60) T.shift(); } let to: P2 | null = null, want = 0;
    if (this.grip) { to = this.grip(); const d = flat(to, p); want = d > 0.75 ? FAST : 0; this.pop = d < 3 ? Math.min(1, this.pop + dt * 3) : 0; }
    else if (this.way) { to = this.way[0]; if (flat(to, p) < 0.8) { this.way.shift(); if (!this.way.length) { this.way = null; const f = this.done; this.done = null; f?.(); if (this.barks) this.eye = this.eye ?? new THREE.Vector3(p.x + 10, p.y, p.z); } } want = FAST; }
    else if (this.eye) { to = null; }
    else { const d = flat(P, p); if (d > 45) { const q = T[0] ?? P; this.set(q.x, q.z); return; } while (T.length > 4 && flat(T[0], p) < 1.2) T.shift(); if (d > 2.3) { to = d < 6 ? { x: P.x + Math.cos(this.g.player.yaw) * 1.1, z: P.z - Math.sin(this.g.player.yaw) * 1.1 } : T[0]; want = Math.min(FAST, Math.max(1.2, (d - 1.6) * 1.9)); } }
    if (this.barks && !this.way && (this.bark -= dt) < 0) { this.bark = 0.55 + Math.random() * 0.7; this.say('bark'); }
    this.v += (want - this.v) * (1 - Math.exp(-6 * dt)); if (this.v < 0.05) this.v = 0; const look = to ?? this.eye; if (look) { const a = wrap(Math.atan2(look.x - p.x, look.z - p.z) - this.b.yaw); this.b.yaw += a * (1 - Math.exp(-(to ? 8 : 4) * dt)); } if (this.v) { p.x += Math.sin(this.b.yaw) * this.v * dt; p.z += Math.cos(this.b.yaw) * this.v * dt; } this.seat(dt); pace(this.b, crowd(this.g).info('dog'), this.v, this.eye || this.grip ? 'alert' : 'idle');
  }
  private seat(dt: number) { const p = this.pos, W = this.g.world, y = W.floorAt(p.x, p.z, p.y + 0.6), b = this.b; p.y = dt ? p.y + (y - p.y) * (1 - Math.exp(-14 * dt)) : y; const s = Math.sin(b.yaw) * 0.4, c = Math.cos(b.yaw) * 0.4; b.x = p.x; b.z = p.z; b.y = p.y + (this.grip ? Math.sin(this.pop * Math.PI * 0.5) * 0.35 : 0); b.pitch = Math.atan2(W.heightAt(p.x + s, p.z + c) - W.heightAt(p.x - s, p.z - c), 0.8) + (this.grip ? this.pop * 0.7 : 0); }
  vanish() { this.gone = true; crowd(this.g).drop(this.b); }
}
/** Grey back, pale throat, dark face. */
const COAT: Coat = { base: [0.105, 0.1, 0.096], light: [0.4, 0.37, 0.32], dark: [0.02, 0.019, 0.018], grow: -0.15, dirt: 0.5 };
