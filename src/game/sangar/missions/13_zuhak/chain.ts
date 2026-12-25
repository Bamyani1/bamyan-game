import * as THREE from 'three';
import type { Vehicle } from '../../../../core/types';
import { mats, mesh, once } from '../../../life/things';
import type { Run } from '../../../run';
import { Glow, TONES } from '../../glow';
import { Squad } from '../../guards';
import { GunTruck } from '../../guntruck';
import { Hud } from '../../hud';
import { Lights } from '../../lights';
import { flat, Noise } from '../../noise';
import { Orders } from '../../orders';
import { sandbags } from '../../props';
import { Rifle } from '../../rifle';
/** The chain across the road between the rivers. Stand-in until src/combat is here: the rifle and the gun truck of Latif's Roof, behind `fight()`. */
type P2 = { x: number; z: number };
const AT = { x: 13991, z: -605.6, yaw: -0.785 }, HALF = 3.3, STOP = { x: 14001.5, z: -619.5 }, FROM: [number, number] = [14132, -683], WEST: [number, number][] = [[13988, -603], [13980, -594], [13975, -585], [13965, -565], [13948, -555], [13905, -545], [13860, -528]];
/** Where the sandbags stand: the hero's, a little above the road, and those of his people on the other side. */
export const BAGS = { x: 13988.6, z: -594.4, yaw: 2.66 }, OTHERS = { x: 13978.6, z: -604.8, yaw: 2.12 };
/** Behind a wall of sandbags, `r` metres back and `s` to the side. */
export const behind = (b: { x: number; z: number; yaw: number }, r: number, s = 0) => ({ x: b.x - Math.sin(b.yaw) * r + Math.cos(b.yaw) * s, z: b.z - Math.cos(b.yaw) * r - Math.sin(b.yaw) * s, yaw: b.yaw });
const post = once(() => new THREE.CylinderGeometry(0.07, 0.09, 1.25, 12).translate(0, 0.62, 0));
const LINKS = 34, link = once(() => new THREE.TorusGeometry(0.075, 0.019, 6, 12).scale(1.45, 1, 1));
export const chainSamples = () => { const q = new THREE.InstancedMesh(link(), mats().steel, 1); q.setMatrixAt(0, new THREE.Matrix4()); return [q, mesh(post(), mats().iron)]; };
export class Breakout {
  squad: Squad; rifle: Rifle; truck: GunTruck | null = null; private noise: Noise; private glow: Glow; private hud: Hud; private orders: Orders; private lights: Lights; private links: THREE.InstancedMesh; private calm = 0; private hp = 100; private wrecks: Vehicle[] = []; /** seconds the chain still holds */ left = 0; private fly = -1; private wall: ReturnType<Run['g']['physics']['staticBox']> | null = null; /** his people behind the other sandbags */ friends: THREE.Vector3[] = []; private shotT = 3; private trails: { a: THREE.Vector3; b: THREE.Vector3; t: number }[] = [];
  constructor(private m: Run) {
    const g = m.g, put = (o: THREE.Object3D, p: P2 & { yaw: number }) => { o.position.set(p.x, g.world.floorAt(p.x, p.z) - 0.04, p.z); o.rotation.y = p.yaw; g.scene.add(o); g.engine.adopt(o); m.after(() => o.removeFromParent()); return o; };
    for (const b of [BAGS, OTHERS]) { const o = put(sandbags(b === BAGS ? 6 : 9), b), c = g.physics.staticBox(b.x, o.position.y + 0.44, b.z, b === BAGS ? 1.5 : 2.25, 0.46, 0.2, b.yaw); m.after(() => g.physics.world.removeCollider(c, false)); }
    for (const s of [-1, 1]) put(mesh(post(), mats().iron), { ...this.end(s), yaw: 0 }); this.links = new THREE.InstancedMesh(link(), mats().steel, LINKS); this.links.castShadow = true; this.links.frustumCulled = false; g.scene.add(this.links); g.engine.adopt(this.links); m.after(() => { this.links.removeFromParent(); this.links.dispose(); this.shut(false); }); this.hang();
    this.noise = new Noise(g); this.squad = new Squad(m, this.noise); this.squad.hot = true; this.squad.gloom = 0.95; this.squad.saw(new THREE.Vector3(BAGS.x, g.world.heightAt(BAGS.x, BAGS.z), BAGS.z)); this.lights = new Lights(m); this.orders = new Orders(m, this.noise, this.squad, this.lights, () => null); this.hud = new Hud(g); this.hud.orders = false; this.rifle = new Rifle(g, () => (this.truck ? [this.truck] : []), () => {}); this.glow = new Glow(g); g.scene.add(this.glow.mesh); g.engine.adopt(this.glow.mesh); m.each((dt) => this.update(dt), true); m.after(() => this.stop());
  }
  private end(s: number) { return { x: AT.x + Math.cos(AT.yaw) * HALF * s, z: AT.z - Math.sin(AT.yaw) * HALF * s }; }
  /** From post to post; `k` 0 hangs, up to 1 torn and on the ground. */
  private hang(k = 0) { const a = this.end(-1), b = this.end(1), W = this.m.g.world, o = new THREE.Object3D(); for (let i = 0; i < LINKS; i++) { const u = i / (LINKS - 1), x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u, top = W.heightAt(x, z) + 1.02 - Math.sin(u * Math.PI) * 0.42, low = W.heightAt(x, z) + 0.03; o.position.set(x - k * Math.sin(u * Math.PI) * 1.6, top + (low - top) * k, z + k * Math.sin(u * Math.PI) * 1.6); o.rotation.set(i % 2 ? Math.PI / 2 : 0, AT.yaw, (0.5 - u) * -0.5 * (1 - k), 'YXZ'); o.updateMatrix(); this.links.setMatrixAt(i, o.matrix); } this.links.instanceMatrix.needsUpdate = true; }
  /** A car cannot pass while it hangs. */
  private shut(on: boolean) { const P = this.m.g.physics; if (on && !this.wall) this.wall = P.staticBox(AT.x, this.m.g.world.heightAt(AT.x, AT.z) + 0.6, AT.z, HALF, 0.5, 0.12, AT.yaw); if (!on && this.wall) { P.world.removeCollider(this.wall, false); this.wall = null; } }
  /** One gun truck: it comes, stands before the chain and shoots. True when it was stopped, false when it got through. */
  async fight(hold: number, onStand: () => void = () => {}): Promise<boolean> {
    const m = this.m, g = m.g; this.rifle.take(); g.input.use = 'gun'; this.hang(); this.shut(true); this.fly = -1; const old = this.truck; if (old) this.keepWreck(old); const t = (this.truck = new GunTruck(this.squad, FROM, STOP, m.tries > 2 ? 150 : 220)), car = t.car, still = t as unknown as { moveT: number }; g.audio.play('horn_truck', { pos: car.position }); this.left = hold; let stood = false;
    for (;;) {
      await m.until((dt) => { still.moveT = 99; if (t.fate) return true; if (t.mode === 'hold') { if (!stood) { stood = true; onStand(); } this.left -= dt; } return this.left <= 0; }); if (t.fate) break;
      this.shut(false); this.fly = 0; g.audio.play('string_snap', { pos: car.position, vol: 1 }); g.audio.play('metal_hit', { pos: car.position }); t.mode = 'done'; t.warn = -1; car.setAi({ mode: 'path', points: [[car.position.x, car.position.z], ...WEST], speed: 13 }); let s = 0; await m.until((dt) => t.fate !== null || flat(car.position, BAGS) > 62 || (s += dt) > 16); if (t.fate) break; if (flat(car.position, STOP) > 45) { this.away(t); return false; } /* something lies in its way: it stands and shoots again */ t.mode = 'hold'; car.setAi({ mode: 'park' }); this.left = hold * 0.6;
    }
    g.ui.unmark('guntruck'); await m.wait(1.6); return true;
  }
  /** Still to be hit while it drives off, then gone from the world. */
  private away(t: GunTruck) { const m = this.m; this.truck = null; m.g.ui.unmark('guntruck'); let s = 0; const off = () => { if (!t.car.position) return; t.car.remove(); if (!t.gunner.gone) t.gunner.remove(); m.cars.delete('guntruck'); m.people.delete('gunner'); }; let done = false; m.each((dt) => { if (!done && ((s += dt) > 9 || flat(t.car.position, m.g.player.position) > 150)) { done = true; off(); } }, true); }
  /** The first one stays where it burns, and the next one gets its name. */
  private keepWreck(t: GunTruck) { const m = this.m, v = t.car as Vehicle & { id: string }; if (t.fate === 'burnt') { m.cars.delete('guntruck'); v.id = 'wreck' + this.wrecks.length; m.cars.set(v.id, v); this.wrecks.push(v); const n = t.gunner; m.people.delete('gunner'); n.id = 'gunner' + this.wrecks.length; m.people.set(n.id, n); /* pushed aside, or the next one could not come */ const x = v.position.x + 3.4, z = v.position.z + 3.6; v.body.setTranslation({ x, y: m.g.world.floorAt(x, z) + 0.6, z }, true); } }
  /** His people shoot too: it makes noise and scratches the paint. */
  private help(dt: number) { const t = this.truck, g = this.m.g; for (const q of this.trails) q.t -= dt; this.trails = this.trails.filter((q) => q.t > 0); if (!t || t.fate || t.mode !== 'hold' || !this.friends.length || (this.shotT -= dt) > 0) return; this.shotT = 1.3 + Math.random() * 1.6; const a = this.friends[Math.floor(Math.random() * this.friends.length)].clone(), b = t.car.position.clone(); a.y += 1.35; b.x += Math.random() - 0.5; b.y += 0.8 + Math.random() * 0.5; g.audio.play('rifle', { pos: a, vol: 0.9 }); if (Math.random() < 0.5) g.audio.play('metal_hit', { pos: b, vol: 0.6 }); this.trails.push({ a, b, t: 0.09 }); if (t.car.health > 60) t.car.damage(4); }
  private update(dt: number) {
    if (!dt) return; const g = this.m.g, P = g.player, S = this.squad, free = P.state === 'foot' && !g.ui.blocking; this.noise.update(dt); this.rifle.update(dt, free); S.update(dt); this.truck?.update(dt); this.help(dt); if (this.fly >= 0 && this.fly < 1) this.hang((this.fly = Math.min(1, this.fly + dt * 3))); if (this.rifle.out && this.rifle.spare + this.rifle.clip < 6) this.rifle.more(10);
    if (P.health < this.hp - 0.5) this.calm = 0; else this.calm += dt; if (this.calm > 2.5 && P.state !== 'dead' && P.health < P.maxHealth) P.heal(14 * dt); this.hp = P.health; const l = this.glow; l.begin(); this.rifle.draw(l); S.draw(l); this.truck?.draw(l); for (const q of this.trails) { l.streak(q.a, q.b, 0.02, TONES.fire, q.t * 5); l.flash(q.a, 0.35, TONES.fire, q.t * 14, 5, q.b.x); } l.end();
    this.hud.update(dt, { rifle: this.rifle, orders: this.orders, noise: this.noise, lights: this.lights, squad: S, fight: true, clear: false, busy: P.state === 'dead' || P.state === 'scripted' || !this.rifle.out, truck: this.truck && !this.truck.fate ? { warn: this.truck.warn, pos: this.truck.car.position } : null });
  }
  /** The rifle goes away, the sandbags stay. */
  private ended = false;
  stop() { if (this.ended) return; this.ended = true; const g = this.m.g; this.rifle.drop(); this.noise.clear(); this.glow.mesh.removeFromParent(); this.glow.mesh.geometry.dispose(); this.hud.remove(); (g.player.camera as unknown as { scope: number }).scope = 0; if (g.input.use === 'gun') g.input.use = ''; g.ui.unmark('guntruck'); }
}
