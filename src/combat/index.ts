import { calls } from './calls';
import * as THREE from 'three';
import type { Person } from '../actors/person';
import { G, SOLID } from '../core/physics';
import type { Game, System, V3, Vehicle } from '../core/types';
import { bodies } from './bodies';
import { meet } from './body';
import { Drops } from './drop';
import { elements } from './elements';
import { Frags, RADIUS } from './frag';
import { Fx } from './fx';
import { reach } from './guns';
import { Sign } from './hud';
import { holy } from '../city/holy';
import { Me } from './hero';
import { minds } from './mind';
import { Told } from './news';
import { Shooter } from './shooter';
import type { Man } from './soldier';
import type { Car } from '../vehicles/car';
import { stuffOf } from './stuff';
import type { GunTruck } from './truck';
import type { Blow, Combat, Fighter, Fighters, Gun, Landed, Lob, Shot, Struck, Zone } from './types';
export type * from './types';
export { GUNS } from './guns';

const V = () => new THREE.Vector3(),
  _a = V(),
  _b = V(),
  _c = V(),
  _drift = V();
const wrap = (a: number) => {
  a = (a + Math.PI) % (2 * Math.PI);
  return a < 0 ? a + Math.PI : a - Math.PI;
};
const HEAVY = new Set<string>(['dshk', 'm82']);
/** What a bullet does to a car with plates and thick glass: the heavy guns half of what they do to any car; the others only something at the wheels. */
function plated(c: Car, at: V3, q: Shot['gun'], l: Landed) {
  const p = c.root.worldToLocal(_c.copy(at)),
    [, h, , r, , f, b] = c.spec.size;
  if (p.y > c.spec.belt && p.y < h - 0.16 && p.z < c.spec.cabin[1]) l.stuff = 'glass';
  const wheel = p.y < r * 1.8 && Math.min(Math.abs(p.z - f), Math.abs(p.z - b)) < r;
  return wheel || HEAVY.has(q.id ?? '') ? q.damage / 6 : 0;
}
const dist = (p: { x: number; z: number }, q: { x: number; z: number }) => Math.hypot(p.x - q.x, p.z - q.z);
class Ranks implements Fighters {
  list: Fighter[] = [];
  constructor(readonly player: Me) {
    this.list.push(player);
  }
  add(f: Fighter) {
    if (!this.list.includes(f)) this.list.push(f);
    return () => this.remove(f);
  }
  remove(f: Fighter) {
    const i = this.list.indexOf(f);
    if (i > 0) this.list.splice(i, 1);
  }
  get(id: string) {
    return this.list.find((f) => f.id === id);
  }
  private near(of: Fighter, within: number, ok: (f: Fighter) => boolean) {
    return this.list
      .filter((f) => f !== of && f.alive && ok(f) && dist(f.position, of.position) < within)
      .sort((p, q) => dist(p.position, of.position) - dist(q.position, of.position));
  }
  foes(of: Fighter, within = 1e9) {
    return this.near(of, within, (f) => f.side !== of.side && f.side !== 'none' && of.side !== 'none');
  }
  friends(of: Fighter, within = 1e9) {
    return this.near(of, within, (f) => f.side === of.side);
  }
}
interface Flying extends Lob {
  p: V3;
  t: number;
  turns: number;
  /** what one sees of it */ o: THREE.Mesh | null;
}
class War implements Combat {
  me: Me;
  fighters: Ranks;
  fx: Fx;
  /** the guns of the player */ guns: Shooter;
  /** guns on the ground */ drops: Drops;
  /** grenades that can be seen */ frags: Frags;
  /** everybody with a gun and a mind: soldier.ts */ men = new Set<Man>();
  /** trucks with a gun on them: truck.ts */ trucks = new Set<GunTruck>();
  private sign: Sign;
  /** what the enemies are up to: calm, search or fight */ told = new Told(this);
  private ears = new Set<(at: V3, loud: number, by: Fighter | null) => void>();
  private lobs: Flying[] = [];
  constructor(public g: Game) {
    this.me = new Me(g);
    this.fighters = new Ranks(this.me);
    this.fx = new Fx(g);
    this.frags = new Frags(g);
    this.guns = new Shooter(this);
    this.sign = new Sign(this);
    bodies(g);
    minds(g, this);
    calls(g);
    this.drops = new Drops(g, (id, rounds, eggs) => {
      this.guns.frag.find(eggs);
      const had = this.guns.own.some((w) => w.gun.id === id);
      void this.guns.give(id, had ? { spare: rounds, draw: false } : { rounds, spare: 0 });
    });
  }
  /** What was thrown and has not burst yet: where it is, seconds left (from a launcher: until it lands, not known, 0), how far it reaches. */ get flying() {
    return this.lobs.map((n) => ({ at: n.p, age: n.t, left: n.fuse === undefined ? 0 : n.fuse - n.t, radius: n.radius, by: n.by }));
  }
  onNoise(f: (at: V3, loud: number, by: Fighter | null) => void) {
    this.ears.add(f);
    return () => void this.ears.delete(f);
  }
  calm(secs: number) {
    this.me.safe = Math.max(this.me.safe, this.g.time + secs);
  }
  flash(at: V3, dir: V3, gun?: Partial<Gun>, by: Fighter | null = null, drift?: V3) {
    if (!drift && by === this.me) {
      const s = this.guns.saddle;
      drift = s?.riding ? _drift.set(Math.sin(s.yaw), 0, Math.cos(s.yaw)).multiplyScalar(s.speed) : this.g.player.velocity;
    }
    this.fx.flash(at, dir, gun, by === this.me && !this.g.player.vehicle, drift);
    if (by) elements(this.g).shot(by);
    this.g.emit('combat:shot', { by, at, gun: gun ?? null, loud: gun?.loud ?? 150 });
    for (const f of this.ears) f(at, gun?.loud ?? 150, by);
  }
  /** Those with bare fists who are after him can be hit as well. Everybody else is out of it: a bullet does them no harm, and children least of all. */
  private brawler(o: V3, d: V3, max: number): { p: Person; dist: number; zone: Zone; bone: string } | null {
    let m = max,
      r = null;
    for (const n of this.g.npcs.list as unknown as Person[]) {
      if (!n.hostile || n.down || n.foe || n.kept || !n.rig) continue;
      const h = meet(n.rig, n.position, o, d, m);
      if (h) {
        m = h.dist;
        r = { p: n, ...h };
      }
    }
    return r;
  }
  /** A shot of the player that only just misses an enemy whom he could hit: 9 cm at 10 m, at most 20. Beside the head it counts for the chest. */
  private close(o: V3, d: V3, max: number): { who: Fighter; zone: Zone; bone: string; at: V3 } | null {
    const k = this.g.settings.help ?? 1;
    let near = max,
      r = null;
    for (const f of k ? this.men : []) {
      const b = f.person.rig;
      if (!f.alive || f.side === this.me.side || !b || holy(this.g, f.position)) continue;
      const fat = Math.min(0.2, 0.03 + 0.006 * f.position.distanceTo(o)) * k,
        h = meet(b, f.position, o, d, near, fat);
      if (!h) continue;
      const bone = h.zone === 'head' ? 'Spine2' : h.bone,
        at = b.bone(bone as Parameters<typeof b.bone>[0], V()),
        l = _a.subVectors(at, o).length();
      if (this.g.physics.raycast(o, _a.divideScalar(l), l - 0.1, SOLID | G.VEHICLE | G.PROP)) continue;
      near = h.dist;
      r = { who: f, zone: h.zone === 'head' ? ('chest' as const) : h.zone, bone, at: at.addScaledVector(_a, -0.1) };
    }
    return r;
  }
  shoot(s: Shot): Landed {
    const g = this.g,
      q = s.gun,
      o = s.from,
      d = s.dir,
      w = g.physics.raycast(o, d, q.range, SOLID | G.VEHICLE | G.PROP, s.skip ?? undefined);
    let far = w ? w.dist : q.range,
      who: Fighter | null = null,
      zone: Zone | null = null,
      bone = '',
      fist: Person | null = null;
    const met = w?.collider && (g.physics.owners.get(w.collider.handle) as unknown as Vehicle | undefined),
      car = met && g.vehicles.list.includes(met) ? met : null,
      /* an arm at the edge of a car is hit, behind plates it is not */ skin = car?.proof ? 0 : 0.2;
    for (const f of this.fighters.list) {
      if (f === s.by || !f.alive || (s.by && f.side === s.by.side) || (f === this.me && g.player.vehicle?.proof)) continue;
      const h = !holy(g, f.position) && f.meet(o, d, far + skin);
      if (h && h.dist < far + skin) {
        far = h.dist;
        who = f;
        zone = h.zone;
        bone = h.bone;
      }
    }
    if (!s.by || s.by.side === 'us') {
      const h = this.brawler(o, d, far);
      if (h) {
        far = h.dist;
        who = null;
        fist = h.p;
        zone = h.zone;
        bone = h.bone;
      }
    }
    const at = V().copy(o).addScaledVector(d, far);
    if (!zone && s.by === this.me && !q.pellets) {
      const n = this.close(o, d, far);
      if (n) {
        ({ who, zone, bone } = n);
        far = at.copy(n.at).distanceTo(o);
      }
    }
    const l: Landed = { dist: far, at, normal: null, stuff: null, who, car: null, zone, struck: null };
    if (zone) {
      const z = q.zones ?? [2.4, 0.9, 0.6, 0.65],
        damage = q.damage * reach(q, far) * { head: z[0], chest: 1, belly: z[1], arm: z[2], leg: z[3] }[zone];
      let power = (q.kick?.push ?? 1) * (q.pellets ? 0.35 : 1);
      /* what he hits goes down hard, but is not thrown like by a grenade */ if (s.by === this.me) power = Math.max(power, Math.min(2, power * 1.4));
      l.stuff = who?.stuff ?? 'body';
      l.normal = V().copy(d).negate();
      if (who?.board) {
        l.normal.set(0, 0, 1).applyQuaternion(who.board.root.quaternion);
        if (l.normal.dot(d) > 0) l.normal.negate();
      }
      const b: Blow = { at, dir: d, zone, bone, damage, power, by: s.by };
      if (who) l.struck = who.take(b);
      else if (fist) {
        const n = fist,
          from = _a.copy(n.position).addScaledVector(d, -3);
        bodies(g).by(b, () => n.struck(damage, from, false));
        l.struck = fist.down ? 'down' : 'hurt';
      }
    } else if (w) {
      l.normal = w.normal.clone();
      l.stuff = stuffOf(g, w.collider, at, w.normal);
      if (car && !holy(g, car.position)) {
        l.car = car;
        const n = car.proof ? plated(car as Car, at, q, l) : q.damage / 3;
        if (n) {
          car.damage(n);
          l.struck = car.dead ? 'down' : 'hurt';
        }
      }
    }
    if (!s.dark) this.fx.trace(s.mouth ?? o, at, q.speed, s.by === this.me);
    if (l.stuff) {
      this.fx.land(l, d, q.kick?.push ?? 1);
      g.audio.play('bullet_' + l.stuff, { pos: at, vol: q.pellets ? 0.35 : 1 });
    }
    g.emit('combat:land', { by: s.by, at, stuff: l.stuff, who });
    if (who && l.struck) g.emit('combat:hurt', { who, by: s.by, struck: l.struck, zone });
    this.pass(s, far);
    return l;
  }
  /** Whoever it flies close by feels it. */
  private pass(s: Shot, far: number) {
    for (const f of this.fighters.list) {
      if (f === s.by || !f.alive || (s.by && f.side === s.by.side)) continue;
      f.eyes(_a);
      const k = Math.max(0, Math.min(far, _b.subVectors(_a, s.from).dot(s.dir)));
      if (k < 1.5) continue;
      _c.copy(s.from).addScaledVector(s.dir, k);
      const gap = _c.distanceTo(_a);
      if (gap > 2.2) continue;
      if (f === this.me && !s.gun.pellets && k < far - 0.3) {
        const at = _c.clone();
        this.g.audio.play('bullet_by', { pos: at, vol: 1 - gap * 0.25 });
        this.g.emit('combat:pass', { at, gap });
      }
      f.near?.(_c, gap, s.by);
    }
  }
  /** With a fuse it is a hand grenade that bounces and rolls, else it bursts where it lands. */ lob(l: Lob) {
    const o = l.fuse === undefined ? null : this.frags.take();
    o?.position.copy(l.from);
    this.lobs.push({ ...l, p: l.from.clone(), vel: l.vel.clone(), t: 0, turns: 0, o });
  }
  /** On holy ground nothing bursts, and what bursts beside it does no harm in there. */ blast(at: V3, radius: number, damage: number, by: Fighter | null) {
    const g = this.g;
    if (holy(g, at)) return;
    this.fx.burst(at, radius);
    g.audio.play(radius > 6 ? 'blast' : 'blast_small', { pos: at });
    g.emit('combat:blast', { by, at: at.clone(), radius });
    for (const f of this.ears) f(at, 260, by);
    const eye = g.camera.position.distanceTo(at);
    if (eye < radius * 9) g.player.camera.shake(Math.min(1.1, (radius * 1.6) / (eye + 1)), 0.55);
    const hurt = (p: V3, k: (n: number, d: V3) => void) => {
      _b.subVectors(p, at);
      const l = _b.length();
      if (l > radius || holy(g, p)) return;
      _b.divideScalar(l || 1);
      _a.copy(at).addScaledVector(_b, -0.05);
      if (l > 0.6 && g.physics.raycast(_a, _b, l - 0.35, SOLID)) return;
      k(damage * (1 - (l / radius) ** 1.5), _b.clone());
    };
    for (const f of [...this.fighters.list])
      if (f.alive) hurt(f.chest(V()), (n, d) => f.take({ at: f.chest(V()), dir: d, zone: 'chest', bone: 'Spine2', damage: n, power: 3.5 * (n / damage), by }));
    for (const v of [...g.vehicles.list]) if (!v.dead) hurt(v.position.clone().setY(v.position.y + 0.8), (n) => v.damage(n * 0.8));
    for (const p of [...g.npcs.list] as unknown as Person[])
      if (p.hostile && !p.foe && !p.down && !p.kept)
        hurt(p.position.clone().setY(p.position.y + 1), (n, d) => bodies(g).by({ dir: d, power: 3.5 * (n / damage) }, () => p.struck(n, at, true)));
  }
  private step(n: Flying, dt: number) {
    const g = this.g;
    let left = dt;
    for (let i = 0; i < 3 && left > 1e-4; i++) {
      const v = n.vel.length(),
        go = v * left;
      if (go < 1e-4) break;
      const h = g.physics.raycast(n.p, _a.copy(n.vel).divideScalar(v), go + RADIUS, SOLID | G.VEHICLE | G.PROP, n.skip ?? undefined);
      if (!h) {
        n.p.addScaledVector(n.vel, left);
        break;
      }
      if (n.fuse === undefined) {
        n.p.copy(h.point).addScaledVector(h.normal, 0.05);
        return true;
      }
      const t = Math.max(0, h.dist - RADIUS) / v;
      n.p.addScaledVector(n.vel, t);
      left -= t + 0.002;
      const k = n.vel.dot(h.normal);
      if (k < -1.2 && n.turns++ < 5) g.audio.play('grenade_bounce', { pos: n.p.clone(), vol: Math.min(1, -k * 0.12) });
      n.vel.addScaledVector(h.normal, -1.32 * k).multiplyScalar(0.62);
    }
    n.vel.y -= 9.8 * dt;
    n.t += dt;
    return n.fuse === undefined ? n.t > 9 : n.t >= n.fuse;
  }
  // ---- soft help with aiming ----
  private held: Fighter | null = null;
  private wasY = 0;
  private wasP = 0;
  private wasZoom = 0;
  private pull = 0;
  help(cam: { yaw: number; pitch: number }, eye: V3, dt: number, o: { zoom?: number; skip?: Vehicle | null } = {}) {
    const g = this.g,
      zoom = o.zoom ?? 0,
      m = g.input.mouse,
      began = zoom > 0.05 && this.wasZoom <= 0.05;
    this.wasZoom = zoom;
    const pad = g.input.usingPad;
    if (dt <= 0) {
      this.held = null;
      return;
    }
    let best: Fighter | null = null,
      bs = 1,
      by = 0,
      bp = 0,
      size = 0;
    for (const f of this.fighters.foes(this.me, 90)) {
      f.chest(_a).sub(eye);
      const l = _a.length();
      if (l < 1.5) continue;
      const y = wrap(Math.atan2(_a.x, _a.z) - cam.yaw),
        p = Math.asin(_a.y / l) - cam.pitch,
        wide = Math.min(0.2, 0.035 + 0.55 / l) * (1 + 0.6 * +(began && pad)),
        s = Math.hypot(y, p * 0.8) / wide;
      if (s >= bs) continue;
      if (g.physics.raycast(eye, _a.divideScalar(l), l - 0.5, SOLID | G.VEHICLE | G.PROP)) continue;
      bs = s;
      best = f;
      by = y;
      bp = p;
      size = 0.28 / l;
    }
    if (!best) {
      this.held = null;
      this.pull = 0;
      return;
    }
    const near = (1 - bs * bs) * (g.settings.help ?? 1),
      stick = Math.hypot(m.dx, m.dy) > 0.01 || Math.hypot(g.input.move.x, g.input.move.y) > 0.1;
    if (!pad) {
      /* a mouse only gets slower: the view goes where the hand moves it, and nowhere by itself */ const k = 1 - Math.min(0.6, near * (0.3 + 0.15 * zoom));
      m.dx *= k;
      m.dy *= k;
      this.held = null;
      this.pull = 0;
      return;
    }
    m.dx *= 1 - near * (0.38 + 0.2 * zoom);
    m.dy *= 1 - near * (0.42 + 0.2 * zoom);
    if (began) this.pull = 0.26;
    if (this.pull > 0) {
      this.pull -= dt;
      const k = 1 - Math.exp(-15 * dt);
      cam.yaw += (by - Math.max(-size, Math.min(size, by))) * k;
      cam.pitch += (bp - Math.max(-size, Math.min(size, bp))) * k * 0.8;
    }
    /* he follows half of the way that a running man or his own steps move the target in the view */ const ay = cam.yaw + by,
      ap = cam.pitch + bp;
    if (this.held === best && stick && this.pull <= 0) {
      cam.yaw += Math.max(-0.03, Math.min(0.03, wrap(ay - this.wasY))) * near * (0.42 + 0.18 * zoom);
      cam.pitch += Math.max(-0.02, Math.min(0.02, ap - this.wasP)) * near * 0.35;
    }
    this.held = best;
    this.wasY = ay;
    this.wasP = ap;
  }
  update(dt: number) {
    for (let i = this.lobs.length - 1; i >= 0; i--) {
      const n = this.lobs[i],
        over = this.step(n, dt);
      if (n.o) this.frags.fly(n.o, n.p, n.vel, n.turns > 0, dt);
      if (over) {
        this.lobs.splice(i, 1);
        this.frags.back(n.o);
        this.blast(n.p, n.radius, n.damage, n.by);
      }
    }
    this.fx.update(dt);
    this.drops.update(dt);
    bodies(this.g).update(dt);
    if (this.men.size) {
      minds(this.g).update(dt);
      for (const m of [...this.men]) m.tick(dt);
    }
    if (dt > 0) this.told.update(dt, minds(this.g).squads);
    for (const f of this.also) f(dt);
    this.sign.draw(dt);
  }
  /** Whatever else has to run each frame while it lives: guns in hands, minds. */ also = new Set<(dt: number) => void>();
  /** For the end of a mission: nobody left but the player. */ clear() {
    for (const m of [...this.men]) m.remove();
    for (const t of [...this.trucks]) t.remove();
    minds(this.g).clear();
    for (const n of this.lobs) this.frags.back(n.o);
    this.lobs = [];
    this.fighters.list.splice(1);
    this.me.safe = 0;
    this.me.saved = null;
    elements(this.g).clear();
    this.held = null;
    this.guns.clear();
    this.drops.clear();
    this.sign.remove();
    this.me.blows = [];
  }
}
const running = new WeakMap<Game, War>();
/** The fight of this game. */
export const combat = (g: Game): War => {
  let w = running.get(g);
  if (!w) running.set(g, (w = new War(g)));
  return w;
};
export type { War };
interface Plain {
  damage: number;
  range: number;
  speed?: number;
  sound?: string;
  gap?: number;
}
/** For a gun that stands on a car: `by` is the car, which its own bullets leave out; `who` shoots, if it is not the player at the wheel. */
export const mounted = (g: Game) => {
  const w = combat(g),
    mine = (v: Vehicle) => (v.driver === 'player' ? w.me : null);
  return {
    bullet: (from: V3, dir: V3, gun: Plain, by: Vehicle, who?: Fighter): Struck => {
      const l = w.shoot({ from, dir, gun: { damage: gun.damage, range: gun.range, speed: 850 }, by: who ?? mine(by), skip: by.body });
      return l.struck;
    },
    lob: (from: V3, vel: V3, gun: Plain, by: Vehicle, who?: Fighter) =>
      w.lob({ from, vel, by: who ?? mine(by), skip: by.body, damage: gun.damage, radius: 6.5 }),
    flash: (at: V3, dir: V3, gun: Plain, who?: Fighter) =>
      w.flash(at, dir, { loud: gun.speed ? 150 : 260, kick: { up: 0, side: 0, back: 1, push: gun.speed ? 2.6 : 1.6 } }, who ?? w.me),
    help: (cam: { yaw: number; pitch: number }, from: V3, dt: number, by: Vehicle) =>
      w.help(cam, from, dt, { zoom: (cam as { scope?: number }).scope, skip: by }),
  };
};
export function create(g: Game): System {
  const w = combat(g);
  if (g.q.has('qa'))
    (window as unknown as { __battle: unknown }).__battle = async (men: number, people: number) => (await import('./battle')).battle(g, men, people);
  return {
    name: 'combat',
    warm: async () => {
      await bodies(g).warm();
      const egg = w.frags.take(new THREE.Group());
      return [...(await w.fx.warm()), egg];
    },
    update: (dt) => w.update(dt),
  };
}
