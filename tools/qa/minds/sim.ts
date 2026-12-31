/** Fights without pictures and without the game: real walls, the real minds, plain bodies. */
import { LEVELS, type Level } from '../../../src/combat/levels';
import * as THREE from 'three';
import { COVER, Ground, LOW, View, type Job, type Spot } from '../../../src/combat/mind/ground';
import { Minds, type Join } from '../../../src/combat/mind';
import type { Mind } from '../../../src/combat/mind/mind';
import type { Rules } from '../../../src/combat/mind/stage';
import { GUNS, reach } from '../../../src/combat/guns';
import { KINDS, ways, type Kind } from '../../../src/combat/kinds';
import type { Blow, Combat, Cry, Fighter, Fighters, Gun, GunId, Hit, Landed, Lob, Shot, Side, Soldier, Struck } from '../../../src/combat/types';
import type { Place } from './place';

type V3 = THREE.Vector3;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** The same numbers for the same seed. */
export const seeded = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export class Body implements Fighter {
  position: V3; velocity = V(); yaw = 0; health = 100; crouching = false; safe = 0; lit = 1; id: string; onHurt: (b: Blow) => void = () => {}; near?: Fighter['near'];
  way: { x: number; z: number }[] = []; pace = 0; face: V3 | null = null;
  constructor(public sim: Sim, public side: Side, x: number, z: number, id: string) { this.position = V(x, sim.place.height(x, z), z); this.id = id; }
  get alive() { return this.health > 0; }
  get tall() { return this.crouching ? 1.12 : 1.72; }
  eyes(o: V3) { return o.copy(this.position).setY(this.position.y + this.tall - 0.12); } chest(o: V3) { return o.copy(this.position).setY(this.position.y + this.tall * 0.72); }
  /** An upright bar, 25 cm thick. */
  meet(o: V3, d: V3, max: number): Hit | null {
    const p = this.position, l = Math.hypot(d.x, d.z) || 1e-6, u = d.x / l, w = d.z / l, x = p.x - o.x, z = p.z - o.z, t = x * u + z * w, gap = Math.abs(x * w - z * u); if (gap > 0.25 || t < 0) return null; const dist = t / l, y = o.y + d.y * dist - p.y; if (dist > max || y < 0 || y > this.tall) return null; const h = y / this.tall; return { dist, zone: h > 0.87 ? 'head' : h > 0.62 ? 'chest' : h > 0.48 ? 'belly' : 'leg', bone: 'Spine1' };
  }
  take(b: Blow): Struck { if (!this.alive || this.sim.t < this.safe) return null; this.health = this.sim.minds.fair.left(this, this.health, this === this.sim.me ? this.sim.minds.fair.takes(b) : b.damage * (this.side === 'us' ? this.sim.minds.rules.harm : 1 / LEVELS[this.sim.o.level ?? 'normal'].tough), b.by); this.onHurt(b); if (!this.alive && b.by) this.sim.kills.set(b.by.id, (this.sim.kills.get(b.by.id) ?? 0) + 1); return this.alive ? 'hurt' : 'down'; }
  move(dt: number) {
    const p = this.position, s = this.sim, n = this.way[0]; this.velocity.set(0, 0, 0); if (n && this.alive) {
      const l = flat(p, n); if (l < 0.22) this.way.shift(); else { const v = Math.min(this.pace, l / dt), u = (n.x - p.x) / l, w = (n.z - p.z) / l; let mx = u * v, mz = w * v; const ok = (x: number, z: number) => s.place.fits(x, p.y, z);
        /* past the others on the side where there is room */ for (const o of s.all) if (o !== this && o.alive) { const q = flat(o.position, p); if (q < 0.55 && q > 0.01) { const a = (p.x - o.position.x) / q, b = (p.z - o.position.z) / q, k = ok(p.x + w * 0.3, p.z - u * 0.3) ? 0.8 : -0.8; mx += a * 1.6 + w * k; mz += b * 1.6 - u * k; } }
        const X = p.x + mx * dt, Z = p.z + mz * dt; if (ok(X, Z)) { p.x = X; p.z = Z; } else if (ok(X, p.z)) p.x = X; else if (ok(p.x, Z)) p.z = Z; this.velocity.set(mx, 0, mz); if (!this.face) this.yaw = Math.atan2(u, w); p.y = s.place.height(p.x, p.z); }
    } if (this.face) { const q = wrap(Math.atan2(this.face.x - p.x, this.face.z - p.z) - this.yaw); this.yaw += Math.sign(q) * Math.min(Math.abs(q), 6 * dt); }
  }
}
export class Grunt extends Body implements Soldier {
  person = null as never; kind?: Kind; glint = 0; gun: Gun; rounds: number; spare: number; busy = false; resting = false; post: Soldier['post'] = null; fire: 'free' | 'hold' = 'free'; skill = 0.5; press = 0.5; onDown = null; onCry: Soldier['onCry'] = null; grenades = 1; private up: V3 | null = null; private upT = 0; private cool = 0; private loadT = 0; private side0 = 0; private done: ((ok: boolean) => void) | null = null; shots = 0; hits = 0; metres = 0; cries: Cry[] = []; openT = 0;
  constructor(sim: Sim, side: Side, x: number, z: number, id: string, gun: Gun) { super(sim, side, x, z, id); this.gun = gun; this.rounds = gun.mag; this.spare = gun.spare; }
  rest(on: boolean) { this.resting = on; } rise(h: number) { this.health = h; } remove() {}
  go(way: { x: number; z: number }[], o: { run?: boolean; facing?: V3 | null } = {}) { this.done?.(false); this.way = way.map((q) => ({ ...q })); this.pace = this.crouching ? 1.3 : o.run ? 4.6 * (ways(this).pace ?? 1) * (this.kind === 'gunner' ? 0.84 : 1) : 1.6; this.face = o.facing ?? null; return new Promise<boolean>((f) => (this.done = f)); }
  halt() { this.way = []; this.done?.(false); this.done = null; } get moving() { return this.way.length > 0; } low(on: boolean) { this.crouching = on; } lean(s: -1 | 0 | 1) { this.side0 = s; }
  eyes(o: V3) { super.eyes(o); if (this.side0) { o.x -= Math.cos(this.yaw) * this.side0 * 0.4; o.z += Math.sin(this.yaw) * this.side0 * 0.4; } return o; }
  look(p: V3 | null) { if (!this.moving) this.face = p?.clone() ?? null; } aim(p: V3 | null) { if (p && !this.up) this.upT = 0; this.up = p ? p.clone() : null; if (p) this.face = p.clone(); } get steady() { return this.up ? Math.min(1, this.upT / 0.45) : 0; }
  get ready() { return this.cool <= 0 && this.rounds > 0 && this.loadT <= 0; } get loading() { return this.loadT > 0; }
  shoot(miss = 0): Landed | null {
    if (!this.ready || !this.up) return null; const s = this.sim, from = this.eyes(V()); from.y -= 0.1; const at = this.up.clone(), d = at.clone().sub(from), l = d.length(); d.divideScalar(l); if (miss) { const q = s.rnd() < 0.5 ? -1 : 1; at.x += d.z * q * miss; at.z -= d.x * q * miss; at.y += miss * 0.25; } const w = 0.004; d.copy(at).sub(from).normalize(); d.x += (s.rnd() - 0.5) * w; d.y += (s.rnd() - 0.5) * w; d.z += (s.rnd() - 0.5) * w; d.normalize();
    this.cool = this.gun.gap; this.rounds--; this.shots++; const r = s.shoot({ from, dir: d, gun: this.gun, by: this }); s.flash(from, d, this.gun, this); if (r.who) { this.hits++; if (r.who === s.me && !s.minds.fair.shown(this)) s.blind++; } return r;
  }
  reload() { if (this.loadT <= 0 && this.spare > 0) this.loadT = this.gun.load.empty; } throw(at: V3) { this.grenades--; const a = this.eyes(V()), l = flat(a, at), T = 0.5 + l * 0.045; this.sim.lob({ from: a, vel: V((at.x - a.x) / T, (at.y - a.y) / T + 4.9 * T, (at.z - a.z) / T), by: this, fuse: 3.4, damage: 110, radius: 6 }); }
  cry(c: Cry) { this.cries.push(c); this.sim.note(this, c); }
  tick(dt: number) { this.cool -= dt; this.upT += dt; if (this.loadT > 0 && (this.loadT -= dt) <= 0) { const n = Math.min(this.gun.mag - this.rounds, this.spare); this.rounds += n; this.spare -= n; } const p = this.position.clone(); this.move(dt); this.metres += flat(p, this.position); if (!this.way.length && this.done) { this.done(true); this.done = null; } }
}

export type Play = 'still' | 'run' | 'cover' | 'hide' | 'slip';
/** The road before the post in Latif's Roof: his six guards on their rounds (night.ts), and a man without a gun in the corner of a shop. `hide`: he stays there, badly hidden; `slip`: he is seen and gets away behind the houses. */
const ROOF = { me: [61, -208], near: [77, -214], rounds: [[[109, -208, 12], [104, -213.5, 2]], [[185, -224], [140, -219, 4]], [[122, -251], [180, -255, 5]], [[246, -233.5], [277, -236.5, 4]], [[251, -235.3]], [[240, -181], [212, -186, 5]]].map((r) => r.map(([x, z, wait]) => ({ x, z, wait }))), rules: { sight: 17, hunt: 17, grenades: false } };
export interface Setup { seed: number; play: Play; men?: number; friends?: number; far?: number; secs?: number; rules?: Partial<Rules>; tries?: number; level?: Level; guns?: string[]; /** the gun of the player; else an AK that is never empty */ gun?: GunId; log?: boolean; /** they do not know yet that he is there */ calm?: boolean; /** all of them are called guards, which must change nothing */ named?: boolean }
export interface Report { place: string; seed: number; play: Play; /** seconds until he died, null if he lived */ died: number | null; /** how many of them he could see on average while he looked out */ shown: number; /** seconds until the last enemy was down */ won: number | null; left: number; flanked: number; stuck: number; most: number; first: number | null; hits: number; shots: number; offscreen: number; tossed: number; cries: Record<string, number>; ms: number; worst: number; gone: number; rushed: number; friends: number; /** his own shots and hits, bursts that reached him */ mine: number; mineHit: number; burnt: number; /** men he brought down, and his friends; friends' shots through his place */ kills: number; pals: number; /** friends' shots and hits */ palShots: number; palHits: number; inLine: number; fast: number; early: number; /** metres a friend was from him at most */ away: number; /** hide and slip: when it was over (he is down, or they gave up), and the longest time in which nobody hit him, came nearer or went round */ over: number | null; idle: number }

export class Sim implements Combat {
  t = 0; list: Body[] = []; me: Body; all: Body[] = []; minds: Minds; rnd: () => number; flying: { p: V3; at: V3; age: number; left: number; vel: V3; t: number; fuse?: number; radius: number; damage: number; by: Fighter | null }[] = []; private ears = new Set<(at: V3, loud: number, by: Fighter | null) => void>(); fighters: Fighters; look = V(0, 0, 1); ground: Ground; private tick = 0; events: string[] = [];
  constructor(public place: Place & { fits(x: number, y: number, z: number): boolean }, public o: Setup) {
    this.rnd = seeded(o.seed); Math.random = this.rnd; const self = this; this.ground = new Ground(place.physics, place.floor, () => (this.tick += 0.0045)); this.me = new Body(this, 'us', place.x, place.z, 'player'); this.list.push(this.me); this.all.push(this.me);
    const near = (of: Fighter, r: number, ok: (f: Fighter) => boolean) => self.list.filter((f) => f !== of && f.alive && ok(f) && flat(f.position, of.position) < r).sort((p, q) => flat(p.position, of.position) - flat(q.position, of.position));
    this.fighters = { list: this.list, player: this.me, add: (f) => { this.list.push(f as Body); return () => {}; }, remove: () => {}, get: (id) => this.list.find((f) => f.id === id), foes: (f, r = 1e9) => near(f, r, (q) => q.side !== f.side), friends: (f, r = 1e9) => near(f, r, (q) => q.side === f.side) };
    const eye = V(); this.minds = new Minds({ ground: this.ground, time: () => this.t, wall: (a, b) => this.ground.wall(a.x, a.y, a.z, b.x, b.y, b.z), camera: () => { this.me.eyes(eye); eye.addScaledVector(this.look, -2.4); return { p: eye, d: this.look }; }, cars: () => [], random: this.rnd, level: () => LEVELS[o.level ?? 'normal'] }, this); this.minds.set(o.rules ?? {}, o.tries ?? 0);
  }
  note(s: Grunt, c: string) { if (this.o.log) this.events.push(`${this.t.toFixed(1).padStart(6)} ${s.id.padEnd(7)} ${c}`); }
  onNoise(f: (at: V3, loud: number, by: Fighter | null) => void) { this.ears.add(f); return () => void this.ears.delete(f); }
  calm(s: number) { this.me.safe = this.t + s; } help() {} flash(at: V3, _d: V3, gun?: Partial<Gun>, by: Fighter | null = null) { for (const f of this.ears) f(at, gun?.loud ?? 150, by); }
  hitsOnMe: { t: number; by: Fighter | null }[] = []; /** hits too soon after the one before, or just after he came out */ fast = 0; early = 0; shotsAtMe = 0;
  shoot(s: Shot): Landed {
    const w = this.place.physics.far(s.from.x, s.from.y, s.from.z, this.place.physics.aim(s.dir.x, s.dir.y, s.dir.z), s.gun.range, COVER); let far = w < 0 ? s.gun.range : w, who: Fighter | null = null, hit: Hit | null = null;
    for (const f of this.list) { if (f === s.by || !f.alive) continue; const h = f.meet(s.from, s.dir, far); if (h) { if (f.side === s.by?.side) { if (f === this.me) this.inLine++; else this.ownHit++; continue; } far = h.dist; who = f; hit = h; } }
    const at = V().copy(s.from).addScaledVector(s.dir, far); let struck: Struck = null; if (who && hit) { const z = { head: 2.6, chest: 1, belly: 0.9, arm: 0.6, leg: 0.65 }[hit.zone]; if (who === this.me) { const l = this.hitsOnMe.at(-1); if (l && this.t - l.t < 0.6) this.fast++; if (this.minds.fair.open(who) < 0.3) this.early++; this.hitsOnMe.push({ t: this.t, by: s.by }); } struck = who.take({ at, dir: s.dir, zone: hit.zone, bone: 'Spine1', damage: s.gun.damage * z, power: 1, by: s.by }); }
    for (const f of this.list) { if (f === s.by || !f.alive || f.side === s.by?.side) continue; const e = f.eyes(V()), k = Math.max(0, Math.min(far, e.clone().sub(s.from).dot(s.dir))), gap = e.distanceTo(V().copy(s.from).addScaledVector(s.dir, k)); if (gap < 2.2 && k > 1.5) f.near?.(at, gap, s.by); }
    return { dist: far, at, normal: null, stuff: who ? 'body' : 'earth', who, car: null, zone: hit?.zone ?? null, struck };
  } ownHit = 0; inLine = 0; kills = new Map<string, number>(); blind = 0; burnt = 0; mine = 0; mineHit = 0;
  lob(l: Lob) { this.tossed++; const p = l.from.clone(); this.flying.push({ p, at: p, age: 0, left: l.fuse ?? 0, vel: l.vel.clone(), t: 0, fuse: l.fuse, radius: l.radius, damage: l.damage, by: l.by }); } tossed = 0;
  blast(at: V3, r: number, dmg: number, by: Fighter | null) { for (const f of [...this.list]) { const l = f.position.distanceTo(at); if (f.alive && l < r && !this.ground.wall(at.x, at.y + 0.3, at.z, f.position.x, f.position.y + 0.8, f.position.z)) f.take({ at, dir: V(0, 1, 0), zone: 'chest', bone: 'Spine1', damage: dmg * (1 - (l / r) ** 1.5), power: 3, by }); } for (const f of this.ears) f(at, 260, by); }
  grunt(side: Side, x: number, z: number, gun: keyof typeof GUNS, id: string, join: Join = {}, /** the whole row of kinds.ts; `plain`: only its name */ kind?: Kind | 'plain') { const s = new Grunt(this, side, x, z, id, GUNS[gun]); if (kind === 'plain') s.kind = 'guard'; else if (kind) { const { health, skill, press, grenades } = KINDS[kind]; Object.assign(s, { kind, health, skill, press, grenades }); } this.list.push(s); this.all.push(s); this.minds.add(s, join); return s; }
  /** One shot of the player with the gun he has (Setup.gun), a new magazine when it is empty; seconds until the next. */
  pull(target: Body) {
    const g = GUNS[this.o.gun ?? 'ak'], auto = g.fire === 'auto' || g.fire === 'burst'; if (this.rounds <= 0) { this.rounds = g.mag; return g.load.each ? g.load.time * g.mag : g.load.empty; }
    if (this.rounds > g.mag) this.rounds = g.mag; this.rounds--; this.row = (this.row + 1) % 3; this.fire(target, auto && !this.row, { ...g, damage: g.damage * (g.pellets ? g.pellets * 0.6 : 1) * reach(g, flat(this.me.position, target.position)) }); return auto ? (this.row ? g.gap : 0.4) : Math.max(0.35, g.gap);
  } private rounds = 1e9; private row = 0;
  /** One shot of the player at this one, as well as somebody shoots who has played before. */
  fire(target: Body, third: boolean, gun: Gun = GUNS.ak) {
    const me = this.me, from = me.eyes(V()), at = target.chest(V()), d = flat(me.position, target.position), p = (target.velocity.lengthSq() > 2 ? 0.5 : 1) * Math.max(0.08, 0.66 - d * 0.013) * (third ? 0.7 : 1), off = this.rnd() < p ? 0 : 0.4 + this.rnd() * 0.6; if (target.crouching) at.y = target.position.y + target.tall - 0.2;
    const u = at.clone().sub(from).normalize(); at.x += u.z * off; at.z -= u.x * off; u.copy(at).sub(from).normalize(); this.flash(from, u, gun, me); this.mine++; if (this.shoot({ from, dir: u, gun, by: me }).who) this.mineHit++;
  }
  /** A free spot at about this distance from him, joined to him by a way. */
  spot(c: V3, lo: number, hi: number, ok: (p: { x: number; z: number }) => boolean = () => true) { for (let i = 0; i < 4000; i++) { const w = this.rnd() * 6.283, l = lo + this.rnd() * (hi - lo), q = { x: c.x + Math.cos(w) * l, z: c.z + Math.sin(w) * l }; if (Math.hypot(q.x - this.place.x, q.z - this.place.z) < 58 && this.place.free(q.x, q.z) && this.ground.stands(V(q.x, this.place.height(q.x, q.z), q.z)) && ok(q)) return q; } return null; }
  step(dt: number, play: (dt: number) => void) {
    this.t += dt; play(dt); this.minds.update(dt); for (const b of this.all) if (b instanceof Grunt) b.tick(dt); this.me.move(dt);
    for (let i = this.flying.length - 1; i >= 0; i--) { const n = this.flying[i]; n.t += dt; n.age = n.t; n.vel.y -= 9.8 * dt; n.p.addScaledVector(n.vel, dt); const y = this.place.height(n.p.x, n.p.z) + 0.05; if (n.p.y < y) { n.p.y = y; n.vel.multiplyScalar(0.3); n.vel.y = 0; } if (n.t > (n.fuse ?? 3)) { this.flying.splice(i, 1); this.blast(n.p, n.radius, n.damage, n.by); } }
  }
}

/** Wounds stay, and he binds himself behind cover: bandages he has, health one gives, seconds it takes. */
export interface Care { cloth: number; gives: number; secs: number; /** seconds since he began, and when that was */ t: number; t0?: number; used: number }
/** Metres from which somebody with a short gun fights; all others 22. */
const EAGER: Partial<Record<Gun['kind'], number>> = { shotgun: 12, pistol: 15, smg: 15 };
/** The player: does nothing, runs about, or fights from cover like somebody who has played before but is no master. */
export function hands(s: Sim, play: Play, care: Care | null = null) {
  const me = s.me, g = s.ground; let job: { done: boolean; out: unknown } | null = null, spot: Spot | null = null, t = 0, up = false, cool = 0, aimT = 0, target: Body | null = null, bare = 0, last = -9, burst = 0, idle = 0, eager = (s.o.gun && EAGER[GUNS[s.o.gun].kind]) || 22; const view = new View(g);
  me.onHurt = (b) => { last = s.t; if (b.zone === 'chest' && b.power === 3) s.burnt++; if (b.by && play === 'cover') bare += 0.6; };
  const nearest = () => (s.fighters.foes(me, 70) as Body[]).find((f) => !g.wall(me.position.x, me.position.y + 1.55, me.position.z, f.position.x, f.position.y + f.tall * 0.8, f.position.z)) ?? null;
  return (dt: number) => {
    if (!me.alive) return; /* as in player.ts */ if (!care && s.t - last > 6) me.health = Math.min(100, me.health + 3.2 * dt); if (me.velocity.lengthSq() > 1) s.look.set(me.velocity.x, 0, me.velocity.z).normalize();
    if (play === 'still') return; if (play === 'run') { me.pace = 5; if (!me.way.length) { if (!job) { const q = s.spot(me.position, 14, 34); if (q) job = g.way(me.position, V(q.x, s.place.height(q.x, q.z), q.z)); } else if (job.done) { me.way = ((job.out as { way: { x: number; z: number }[] } | null)?.way ?? []).map((q) => ({ ...q })); job = null; } } return; }
    const foes = s.fighters.foes(me, 80) as Body[]; if (!foes.length) return; t -= dt; cool -= dt; me.pace = 4.6;
    if (me.way.length) { me.crouching = false; return; } if (spot) { let n = 0; for (const f of foes) if (f.position.distanceTo(me.position) < 50 && !g.wall(f.position.x, f.position.y + 1.5, f.position.z, me.position.x, me.position.y + LOW, me.position.z)) n++; bare = n ? bare + dt : Math.max(0, bare - dt); }
    if ((!spot || bare > 2.2) && !job) { const f = foes[0].position; view.set(f.x, f.y + 1.55, f.z); const views = [view, ...foes.slice(1, 3).map((q) => { const v = new View(g); v.set(q.position.x, q.position.y + 1.55, q.position.z); return v; })]; job = g.cover(me.position, { foes: views, near: 9, best: eager, far: 60, reach: 40, fear: 0.6 }); }
    if (job?.done) { const q = job.out as Spot | null; job = null; bare = 0; if (q) { spot = q; me.way = q.way.map((p) => ({ ...p })); up = false; t = 1; return; } bare = -3; }
    if (care) { if (care.t > 0 && last >= care.t0!) care.t = 0; if (!up && !care.t && care.cloth && me.health < 60 && s.t - last > 0.8) { care.t = 1e-6; care.t0 = s.t; } if (care.t > 0) { care.t += dt; t = Math.max(t, 0.3); if (care.t > care.secs) { care.t = 0; care.cloth--; care.used++; me.health = Math.min(100, me.health + care.gives); } me.crouching = true; return; } } if (t <= 0) { up = !up; t = up ? 3.2 : 1.3 + s.rnd(); aimT = 0; target = null; } if (up && s.t - last < 0.4 && me.health < 60) { up = false; t = 2.5; } me.crouching = !up; if (spot?.peek && !up && flat(me.position, spot) > 0.2) { me.position.x = spot.x; me.position.z = spot.z; } if (!up) return; if (spot?.peek && flat(me.position, spot.peek) > 0.3) { me.position.x = spot.peek.x; me.position.z = spot.peek.z; }
    if (!target?.alive || s.ground.wall(me.position.x, me.position.y + 1.55, me.position.z, target.position.x, target.position.y + target.tall - 0.15, target.position.z)) { const was = target; target = nearest(); if (target !== was) { aimT = 0; burst = 0; } } if (!target) { idle += dt; if (idle > 5) { idle = 0; spot = null; bare = 9; eager = Math.max(12, eager - 5); } return; } idle = 0;
    s.look.copy(target.position).sub(me.position).setY(0).normalize(); aimT += dt; if (aimT < 0.5 || cool > 0) return; if (s.o.gun) { cool = s.pull(target); return; } burst = (burst + 1) % 3; cool = burst ? 0.1 : 0.4;
    s.fire(target, burst === 0);
  };
}

export const DT = 1 / 30;
export const visible = (s: Sim, m: Body) => { const p = s.me.position, q = m.position; return !s.ground.wall(p.x, p.y + 1.6, p.z, q.x, q.y + m.tall - 0.15, q.z); };
const blank = (place: Sim['place'], o: Setup): Report => ({ place: place.name, seed: o.seed, play: o.play, died: null, shown: 0, won: null, left: 0, flanked: 0, stuck: 0, most: 0, first: null, hits: 0, shots: 0, offscreen: 0, tossed: 0, cries: {}, ms: 0, worst: 0, gone: 0, rushed: 0, friends: 0, mine: 0, mineHit: 0, burnt: 0, kills: 0, pals: 0, palShots: 0, palHits: 0, inLine: 0, fast: 0, early: 0, away: 0, over: null, idle: 0 });
/** One guard has found him and the others are far: until he is beaten or they give up. */
function roof(place: Sim['place'], o: Setup): Report {
  const s = new Sim(place, { ...o, rules: ROOF.rules }), me = s.me, r = blank(place, o), t0 = performance.now(), still = hands(s, 'still'), set = (x: number, z: number) => me.position.set(x, place.height(x, z), z), shut = (p: { x: number; z: number }, q: { x: number; z: number }) => s.ground.wall(q.x, place.height(q.x, q.z) + 1.6, q.z, p.x, place.height(p.x, p.z) + 1.1, p.z);
  /* like the player of tools/qa/sangar.mjs: where they do not see his chest, near that corner */ const corner = (from: { x: number; z: number }[]) => { let b: { x: number; z: number } | null = null, m = 1e9; for (let i = 0; i < 60; i++) { const w = s.rnd() * 6.283, l = s.rnd() * 4, q = { x: ROOF.me[0] + Math.cos(w) * l, z: ROOF.me[1] + Math.sin(w) * l }, d = flat(q, me.position); if (d < m && place.free(q.x, q.z) && from.every((o) => shut(q, o))) { m = d; b = q; } } return b; };
  set(ROOF.me[0], ROOF.me[1]); { const [x, z] = ROOF.near, q = corner([{ x, z }]); if (q) set(q.x, q.z); } me.crouching = o.seed % 3 === 0;
  s.ground.follow(me.position.x, me.position.z, () => [me.position]); for (let i = 0; i < 2000 && !s.ground.ready; i++) s.ground.step(2);
  const men = ROOF.rounds.map((round, i) => { const [x, z] = !i && o.seed % 2 ? ROOF.near : [round[0].x, round[0].z]; return s.grunt('them', x, z, 'ak', `guard${i}`, { squad: 'guards', round }, o.named ? 'plain' : undefined); }), pack = s.minds.squads[0]; s.look.copy(men[0].position).sub(me.position).setY(0).normalize();
  let hits = 0, since = 1, nextT = 3, way: Job<{ way: { x: number; z: number }[] }> | null = null, gone = false; const was = new Map<Grunt, V3>(), awake = () => men.filter((m) => (s.minds.of(m) as Mind).awake), fresh = () => { since = s.t; for (const m of men) was.set(m, m.position.clone()); };
  while (s.t < (o.secs ?? 150)) {
    if (s.t > 1 && !was.size) { pack.call(s.minds.of(men[0])!, me, me.position); fresh(); } s.step(DT, (dt) => { still(dt); if (o.play === 'hide' && s.t > nextT) { nextT = s.t + 4; const l = awake().filter((m) => flat(m.position, me.position) < 60).map((m) => m.position); if (l.some((q) => !shut(me.position, q))) { const q = corner(l); if (q) { me.way = [q]; me.pace = 5; } } } if (o.play !== 'slip' || s.t < 5 || gone) return; me.pace = 5; me.crouching = false; if (way?.done) { me.way = way.out?.way.map((q) => ({ ...q })) ?? []; gone = !!me.way.length; way = null; } else if (!way) { const q = s.spot(me.position, 24, 40, (p) => awake().every((m) => s.ground.wall(m.position.x, m.position.y + 1.6, m.position.z, p.x, place.height(p.x, p.z) + 1, p.z))); if (q) way = s.ground.way(me.position, V(q.x, place.height(q.x, q.z), q.z)); } }); if (gone && !me.way.length) me.crouching = true;
    if (o.log && Math.round(s.t / DT) % 150 === 0) s.events.push(`${s.t.toFixed(1).padStart(6)} ${pack.phase}, he has ${me.health.toFixed(0)}: ${men.map((m, i) => ({ m, i, h: s.minds.of(m) as Mind })).filter((q) => q.h.awake).map(({ m, i, h }) => `${i} ${h.role} ${h.doing} ${flat(m.position, me.position).toFixed(0)} m${h.sees(me) ? ' sees' : ''}`).join(', ')}`);
    if (!was.size) continue; r.most = Math.max(r.most, s.minds.fair.aiming(me)); if (hits !== s.hitsOnMe.length || pack.phase !== 'fight' || awake().some((m) => flat(m.position, was.get(m)!) > 3)) { hits = s.hitsOnMe.length; fresh(); } r.idle = Math.max(r.idle, s.t - since); if (!me.alive) r.died = +s.t.toFixed(1); if (!me.alive || pack.phase === 'calm') { r.over = +s.t.toFixed(1); break; }
  }
  r.hits = s.hitsOnMe.length; r.shots = men.reduce((q, m) => q + m.shots, 0); r.left = men.length; r.flanked = +men.some((m) => m.cries.includes('flank')); for (const m of men) for (const k of m.cries) r.cries[k] = (r.cries[k] ?? 0) + 1; r.fast = s.fast; r.early = s.early; r.offscreen = s.blind; r.ms = +(performance.now() - t0).toFixed(0); if (o.log) console.log(s.events.join('\n')); return r;
}
export function fight(place: Sim['place'], o: Setup): Report {
  if (o.play === 'hide' || o.play === 'slip') return roof(place, o);
  const s = new Sim(place, o), me = s.me, far = o.far ?? 28, n = o.men ?? 6; const c = V(place.x, 0, place.z); const seedAt = (x: number, z: number) => { me.position.set(x, place.height(x, z), z); };
  for (let i = 0; i < 400; i++) { const x = c.x + (s.rnd() - 0.5) * 60, z = c.z + (s.rnd() - 0.5) * 60; if (place.free(x, z)) { seedAt(x, z); break; } } s.ground.follow(me.position.x, me.position.z, () => [me.position]); for (let i = 0; i < 2000 && !s.ground.ready; i++) s.ground.step(2);
  if (s.ground.size < 3000) return fight(place, { ...o, seed: o.seed + 10007 });
  const a = s.spot(me.position, far * 0.8, far * 1.2); if (!a) return fight(place, { ...o, seed: o.seed + 10007 }); const guns = (o.guns ?? ['ak', 'ak', 'ak', 'pkm', 'ak', 'svd']) as (keyof typeof GUNS)[]; s.look.set(a.x - me.position.x, 0, a.z - me.position.z).normalize();
  const men: Grunt[] = []; for (let i = 0; i < n; i++) { const q = s.spot(V(a.x, 0, a.z), 0, 9, (p) => men.every((m) => flat(m.position, p) > 1.2) && flat(p, me.position) > 14) ?? a; const m = s.grunt('them', q.x, q.z, guns[i % guns.length], `foe${i + 1}`, {}, o.named ? 'plain' : undefined); m.yaw = Math.atan2(me.position.x - q.x, me.position.z - q.z); men.push(m); }
  const pals: Grunt[] = []; for (let i = 0; i < (o.friends ?? 0); i++) { const q = s.spot(me.position, 1.5, 6) ?? me.position; const m = s.grunt('us', q.x, q.z, 'ak', `pal${i + 1}`); m.skill = 0.55; m.press = 0.2; pals.push(m); }
  const play = hands(s, o.play), T = o.secs ?? 90, r = blank(place, o), was = new Map<Grunt, { p: V3; t: number }>(), stuck = new Set<Grunt>(), round = new Set<Grunt>(), rushed = new Set<Grunt>(); const t0 = performance.now(), lead = new Map<Grunt, Job<{ way: { x: number; z: number }[] }>>(); let looked = 0;
  while (s.t < T) {
    if (!o.calm && s.t > 1 && s.t - DT <= 1) s.minds.alarm(); for (const m of pals) if (m.alive) { m.post = { x: me.position.x, z: me.position.z, r: 12 }; const l = flat(m.position, me.position), far = l > (m.resting ? 11 : 25); r.away = Math.max(r.away, l); /* what game/team/mate.ts does */ if (far !== m.resting) m.rest(far); if (!m.busy) { const j = lead.get(m); if (j?.done) { lead.delete(m); if (j.out?.way.length) void m.go(j.out.way, { run: l > 6 }); } else if (!j && !m.moving && l > 5) lead.set(m, s.ground.way(m.position, me.position)); } } const w0 = performance.now(); s.step(DT, play); r.worst = Math.max(r.worst, performance.now() - w0); if (r.first === null && men.some((m) => m.shots)) r.first = +s.t.toFixed(1); r.most = Math.max(r.most, s.minds.fair.aiming(me));
    if (Math.round(s.t / DT) % 6 === 0) { const up = men.filter((m) => m.alive); let u = 0, v = 0; for (const m of up) { const l = flat(m.position, me.position) || 1; u += (m.position.x - me.position.x) / l; v += (m.position.z - me.position.z) / l; } const mean = Math.atan2(u, v);
      for (const m of up) { const mind = s.minds.of(m) as Mind, e = was.get(m), goal = mind.goal; if (goal && e && flat(e.p, m.position) < 0.6) { if (s.t - e.t > 4 && !stuck.has(m)) { stuck.add(m); s.note(m, `STUCK at ${m.position.x.toFixed(1)}, ${m.position.z.toFixed(1)} on the way to ${goal.x.toFixed(1)}, ${goal.z.toFixed(1)}: ${mind.doing}, moving ${m.moving}, next ${m.way[0] ? `${m.way[0].x.toFixed(1)}, ${m.way[0].z.toFixed(1)}` : '-'}`); } } else was.set(m, { p: m.position.clone(), t: s.t }); const off = Math.abs(wrap(Math.atan2(m.position.x - me.position.x, m.position.z - me.position.z) - mean)); if (off > 0.9 && m.cries.includes('flank') && mind.squad.up.length > 1) round.add(m); if (o.play !== 'run' && !me.way.length && m.moving && flat(m.position, me.position) < 6 && mind.squad.phase === 'fight' && mind.doing !== 'flee' && m.velocity.x * (me.position.x - m.position.x) + m.velocity.z * (me.position.z - m.position.z) > 1 && !rushed.has(m)) { rushed.add(m); s.note(m, `RAN AT HIM: ${mind.doing} ${mind.role}, ${flat(m.position, me.position).toFixed(1)} m, thinks he is ${flat(mind.squad.main?.at ?? me.position, me.position).toFixed(1)} m from there`); } } }
    if (Math.round(s.t / DT) % 6 === 0 && s.t > 8 && !me.crouching) { looked++; for (const m of men) if (m.alive && visible(s, m)) r.shown++; }
    if (!me.alive && r.died === null) { r.died = +s.t.toFixed(1); break; } if (men.every((m) => !m.alive)) { r.won = +s.t.toFixed(1); break; }
  }
  r.ms = +(performance.now() - t0).toFixed(0); r.shown /= Math.max(1, looked); r.left = men.filter((m) => m.alive).length; r.flanked = round.size; r.stuck = stuck.size; r.rushed = rushed.size; r.hits = s.hitsOnMe.length; r.shots = men.reduce((q, m) => q + m.shots, 0); r.tossed = s.tossed; for (const m of men) for (const k of m.cries) r.cries[k] = (r.cries[k] ?? 0) + 1; r.friends = pals.filter((m) => m.alive).length; r.gone = s.ownHit; r.offscreen = s.blind; r.mine = s.mine; r.mineHit = s.mineHit; r.burnt = s.burnt; r.kills = s.kills.get('player') ?? 0; for (const [k, v] of s.kills) if (k.startsWith('pal')) r.pals += v; for (const m of pals) { r.palShots += m.shots; r.palHits += m.hits; } r.inLine = s.inLine; r.fast = s.fast; r.early = s.early; if (o.log) console.log(s.events.join('\n')); return r;
}
