import type { Pair } from '../../../../core/read';
import type { Run } from '../../../run';
import type { Truck } from '../../../chapter2/brakes';
import { Glow } from '../../glow';
import { Squad, type Man } from '../../guards';
import { GunTruck } from '../../guntruck';
import { letGo } from '../../hold';
import { Hud } from '../../hud';
import { Lights } from '../../lights';
import { flat, Noise, V } from '../../noise';
import { Orders } from '../../orders';
import { Rifle, type Target } from '../../rifle';
/** The fight between the walls. A stand-in made of the guards of Latif's Roof, until the common fight (src/combat) is there: everything of it is asked for through fight(). */
const EASY = 4;
export class Ambush {
  /** one group for each truck */ groups: Squad[]; gun: GunTruck | null = null; rifle: Rifle; glow: Glow; busy = false; time = 0; /** armed: the rifle may be used */ ready = false; onFree: (i: number) => void = () => {}; onRun: () => void = () => {}; private road: Squad; private noise: Noise; private hud: Hud; private lights: Lights; private orders: Orders; private hp = 100; private calm = 0; private grace = 0; private size = [0, 0, 0]; private off: { n: Man['n']; t: number }[] = []; private lone = [0, 0, 0]; private all: Squad;
  constructor(private m: Run, private trucks: Truck[], keep: { t?: number; shots?: number; hits?: number }) {
    const g = m.g, me = this; this.noise = new Noise(g); this.groups = trucks.map(() => new Squad(m, this.noise)); this.road = new Squad(m, this.noise); this.lights = new Lights(m); this.orders = new Orders(m, this.noise, this.road, this.lights, () => null); this.glow = new Glow(g); g.scene.add(this.glow.mesh); g.engine.adopt(this.glow.mesh); this.hud = new Hud(g); this.time = keep.t ?? 0;
    const each = () => [...me.groups, me.road]; /* the crosshair sees one troop */ this.all = { get men() { return each().flatMap((s) => s.men); }, get from() { return each().find((s) => s.fromT > 0)?.from ?? null; }, get fromT() { return Math.max(...each().map((s) => s.fromT)); } } as unknown as Squad;
    this.rifle = new Rifle(g, () => this.targets, (p) => { keep.shots = this.rifle.shots; keep.hits = this.rifle.hits; for (const s of this.groups) s.raise(p, null, false, 62); this.noise.knock(30); }); this.rifle.shots = keep.shots ?? 0; this.rifle.hits = keep.hits ?? 0; for (const s of this.groups) { s.onRaise = () => g.audio.music('chase'); s.reach = () => 95; if (m.tries > 1) s.most = 1; }
    m.on('npc:hit', ({ npc }) => { for (const s of this.groups) { const q = s.men.find((o) => o.n === npc); if (q && !q.down && !q.mute) s.raise(g.player.position, q, true); } }); m.each((dt) => { this.update(dt); keep.t = this.time; }, true); g.input.use = 'gun';
    m.after(() => { this.rifle.drop(); this.noise.clear(); this.glow.mesh.removeFromParent(); this.glow.mesh.geometry.dispose(); this.hud.remove(); (g.player.camera as unknown as { scope: number }).scope = 0; if (g.input.use === 'gun') g.input.use = ''; g.ui.meter(null); });
  }
  private get targets(): Target[] { return [...this.groups.flatMap((s) => s.men), ...(this.gun ? [this.gun] : [])]; }
  left(i: number) { return this.groups[i].alive.length; } get rest() { return this.groups.reduce((n, s) => n + s.alive.length, 0); } get hot() { return this.groups.some((s) => s.angry) || (!!this.gun && !this.gun.fate); }
  /** `n` guards on the load of truck `i`, or round it on the ground. */
  crew(i: number, n: number, riding: boolean) {
    const v = this.trucks[i], s = this.groups[i], at = (r: number, f: number) => ({ x: v.position.x + Math.cos(v.yaw) * r + Math.sin(v.yaw) * f, z: v.position.z - Math.sin(v.yaw) * r + Math.cos(v.yaw) * f }); this.size[i] = n; s.men.length = 0;
    const ways = [[at(2.7, 3), at(2.7, -4.6)], [at(-2.7, -3), at(-2.7, 4.2)], [at(0.8, -6.4), at(-3.4, -6)]]; for (let k = 0; k < n; k++) { const q = s.add(ways[k].map((p) => ({ ...p, wait: 3 + k }))); if (!riding) continue; const side = k - (n - 1) / 2; q.n.aboard = (p) => { v.root.localToWorld(p.set(side * 0.72, 2.62, k === 1 ? -0.4 : -1.5)); return v.yaw + side * 1.1; }; }
  }
  /** The truck stands: they jump down. */
  down(i: number) { const g = this.m.g; for (const [k, q] of this.groups[i].men.entries()) { if (!q.n.aboard) continue; q.n.aboard = null; const v = this.trucks[i], r = k === 0 ? 2.5 : k === 1 ? -2.5 : 0.8, f = k === 2 ? -6 : -1.5, x = v.position.x + Math.cos(v.yaw) * r + Math.sin(v.yaw) * f, z = v.position.z - Math.sin(v.yaw) * r + Math.cos(v.yaw) * f; q.n.position.set(x, g.world.floorAt(x, z), z); g.audio.play('land', { pos: q.n.position }); } }
  start() { this.ready = true; this.grace = EASY; this.rifle.take(); if (this.rifle.spare < 25) this.rifle.more(25 - this.rifle.spare); }
  /** The gun pickup drives up from the valley and stands at `to`. */
  roll(from: [number, number], to: { x: number; z: number }, health: number) { this.road.saw(this.m.g.player.position); const t = (this.gun = new GunTruck(this.road, from, to, health)); /* the street is narrow: it keeps its place */ (t as unknown as { place(): object }).place = () => to; this.m.g.audio.play('horn_truck', { pos: t.car.position }); this.grace = 0; return t; }
  private update(dt: number) {
    if (!dt) return; const m = this.m, g = m.g, P = g.player, scene = P.state === 'scripted' || this.busy, free = P.state === 'foot' && !scene && !g.ui.blocking; this.noise.update(dt); this.rifle.update(dt, free && this.ready); if (!scene) this.time += dt; this.grace -= dt;
    if (!scene && this.ready && this.grace <= 0 && !g.ui.titled) { this.groups.forEach((s, i) => { s.update(dt); this.watch(s, i, dt); }); this.road.update(dt); this.gun?.update(dt); } for (const o of this.off) if ((o.t -= dt) <= 0) o.n.remove(); this.off = this.off.filter((o) => o.t > 0);
    if (P.health < this.hp - 0.5) this.calm = 0; else this.calm += dt; if (this.calm > 3.6 && P.state !== 'dead' && P.health < P.maxHealth) P.heal(11 * dt); this.hp = P.health;
    const l = this.glow; l.begin(); if (this.ready) { this.rifle.draw(l); for (const s of this.groups) for (const q of s.men) if (q.aimT >= 0 || !q.down) q.draw(l); this.gun?.draw(l); } l.end(); this.hud.orders = false; this.hud.update(dt, { rifle: this.rifle, orders: this.orders, noise: this.noise, lights: this.lights, squad: this.all, fight: true, clear: false, busy: scene || P.state === 'dead', truck: this.gun && !this.gun.fate ? { warn: this.gun.warn, pos: this.gun.car.position } : null });
  }
  /** The last man of a group does not fight on alone. */
  private watch(s: Squad, i: number, dt: number) {
    if (!this.size[i]) return; const l = s.alive; if (l.length === 1 && this.size[i] > 1 && s.angry) { if ((this.lone[i] += dt) > 2.5) { this.flee(s, l[0]); this.onRun(); } } if (!s.alive.length) { this.size[i] = 0; this.rifle.more(8); this.onFree(i); }
  }
  private flee(s: Squad, q: Man) { const g = this.m.g, n = q.n; s.free(q); s.men = s.men.filter((o) => o !== q); g.ui.unmark(q.id); g.interact.remove(q.id); n.act = null; letGo(n.rig); q.gun.removeFromParent(); n.foe = false; n.faceTo(null); void n.play(null); n.flee(g.player.position); this.off.push({ n, t: 9 }); }
  mark(id: string, i: number, label: Pair) { const v = this.trucks[i]; this.m.mark(id, () => V(v.position.x, v.position.y + 1.2, v.position.z), 'objective', label, true); }
  near(i: number) { return flat(this.trucks[i].position, this.m.g.player.position); }
}
/** The one door to the fight: whoever puts the common fight in its place changes this file alone. */
export const fight = (m: Run, trucks: Truck[], keep: { t?: number; shots?: number; hits?: number }) => new Ambush(m, trucks, keep);
