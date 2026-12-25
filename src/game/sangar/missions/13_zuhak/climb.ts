import type { V3 } from '../../../../core/types';
import type { Run, Said } from '../../../run';
import type { Gorgak, Prey } from '../../../team/wolf';
import { Glow } from '../../glow';
import { Squad, type Man } from '../../guards';
import { Hud } from '../../hud';
import { Lights } from '../../lights';
import { flat, Noise } from '../../noise';
import { Orders } from '../../orders';
import { Rifle } from '../../rifle';
/** The old path up to Shahr-e Zuhak and the men on it. He has no rifle here: from behind, with a stone, or with Gorgak. */
export type P2 = [x: number, z: number];
/** The path as it was surveyed: fields, foot of the rock, tower, bend, gate, plateau. */
export const PATH: P2[] = [[14174, -662], [14161, -646], [14149, -628], [14151, -609], [14158, -589], [14151, -570], [14133, -561], [14131, -540], [14129, -520], [14112, -508], [14104, -492], [14102, -471], [14111, -452], [14120, -433], [14121, -423], [14129, -404], [14135, -384], [14138, -374], [14134, -372], [14128, -380], [14109, -388], [14101, -395], [14092, -414], [14075, -426], [14064, -444], [14053, -461]];
export const TOWER = { x: 14121, z: -424 }, GATE = { x: 14101, z: -395 }, DESK = { x: 14043.6, z: -464, yaw: 1.54 };
type Post = { x: number; z: number; wait?: number; yaw?: number };
/** The first three stand below the tower, the next two between tower and gate, the last one at the telephone. */
const POSTS: Post[][] = [
  [{ x: 14111, z: -507, wait: 5 }, { x: 14104, z: -491, wait: 3.5 }],
  [{ x: 14102, z: -476, wait: 4 }, { x: 14115, z: -444, wait: 5 }],
  [{ x: 14122.5, z: -416.5, yaw: 0.75 }],
  [{ x: 14127, z: -408, wait: 4 }, { x: 14135, z: -385, wait: 5 }],
  [{ x: 14119, z: -385, wait: 4 }, { x: 14098, z: -400, wait: 5 }],
  [{ x: DESK.x + 1.05, z: DESK.z + 0.05, yaw: -1.6 }],
];
const REST = 32, CALL = 42;
export class Ascent {
  squad: Squad; private noise: Noise; private rifle: Rifle; private glow: Glow; private hud: Hud; private orders: Orders; private lights: Lights; private calm = 0; private hp = 100; /** until Gorgak can go again */ rest = 0; sent = 0; phone: Man; on = true; onSeen: () => void = () => {};
  constructor(private m: Run, public wolf: Gorgak, /** the first posts that are still there */ from: number, private foes: Prey[], private line: (l: Said) => void, private breath: Said) {
    const g = m.g; this.noise = new Noise(g); const S = (this.squad = new Squad(m, this.noise)); S.gloom = 0.8; S.most = 1; S.reach = () => 34; S.onRaise = (_p, _by, seen) => { g.audio.music('chase'); if (seen) this.onSeen(); }; const posts = POSTS.filter((_, i) => i >= from && !(m.tries > 2 && (i === 1 || i === 4))); for (const p of posts) S.add(p); this.phone = S.men[S.men.length - 1];
    foes.length = 0; foes.push(...S.men.slice(0, -1).map((q) => q.n)); wolf.o.onSeize = (f, p) => { const k = S.men.find((q) => q.n === f); k?.n.struck(999, p, true); if (k) S.quiet++; }; wolf.o.onNoise = (p, r) => { if (r < 40) S.rouse(p, r); };
    this.lights = new Lights(m); this.orders = new Orders(m, this.noise, S, this.lights, () => null); this.hud = new Hud(g); this.hud.orders = false; this.rifle = new Rifle(g, () => [], () => {}); this.glow = new Glow(g); g.scene.add(this.glow.mesh); g.engine.adopt(this.glow.mesh); m.each((dt) => this.update(dt), true); m.after(() => this.end());
  }
  /** Nearest man who still stands, metres. */
  near(p: V3) { return Math.min(1e9, ...this.squad.alive.map((q) => flat(q.pos, p))); }
  /** The one Gorgak would go for now. */
  get prey() { const p = this.m.g.player.position; return this.squad.alive.filter((q) => q !== this.phone && flat(q.pos, p) < CALL && Math.abs(q.pos.y - p.y) < 16).sort((a, b) => flat(a.pos, p) - flat(b.pos, p))[0] ?? null; }
  private send() { const q = this.prey; if (!q || this.wolf.gone) return; if (this.rest > 0) { this.line(this.breath); return; } this.rest = this.m.tries > 2 ? REST * 0.6 : REST; this.sent++; void this.m.g.player.play('point', { upper: true }); void this.wolf.seize(q.n).then(() => this.wolf.heel()); }
  private update(dt: number) {
    if (!dt || !this.on) return; const g = this.m.g, P = g.player, S = this.squad, O = this.orders, free = P.state === 'foot' && !g.ui.blocking; this.noise.update(dt); this.rest = Math.max(0, this.rest - dt); /* the two arm signs of the bazaar mean nothing here */ O.cool.noise = O.cool.dark = 99; if (free && g.input.pressed('Digit1')) this.send(); O.update(dt, free); S.gloom = 0.8; if (!g.ui.titled) S.update(dt);
    if (P.health < this.hp - 0.5) this.calm = 0; else this.calm += dt; if (this.calm > 4 && P.state !== 'dead' && P.health < P.maxHealth) P.heal(12 * dt); this.hp = P.health; if (this.calm > 8 && !S.angry && g.audio.mood === 'chase') g.audio.music('tense');
    const l = this.glow; l.begin(); O.draw(l); S.draw(l); l.end(); this.hud.update(dt, { rifle: this.rifle, orders: O, noise: this.noise, lights: this.lights, squad: S, fight: false, clear: false, busy: P.state === 'dead' || P.state === 'scripted', truck: null });
  }
  /** Everybody is off the path. */
  clear() { this.on = false; this.foes.length = 0; const g = this.m.g; for (const q of this.squad.men) { g.ui.unmark(q.id); g.interact.remove(q.id); if (!q.n.gone) q.n.remove(); this.m.people.delete(q.id); q.gun.removeFromParent(); } this.end(); }
  private ended = false;
  private end() { if (this.ended) return; this.ended = true; this.on = false; this.noise.clear(); this.glow.mesh.removeFromParent(); this.glow.mesh.geometry.dispose(); this.hud.remove(); this.wolf.o.onSeize = undefined; this.wolf.o.onNoise = undefined; }
}
