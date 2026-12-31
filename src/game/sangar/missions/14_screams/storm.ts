import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import { combat } from '../../../../combat';
import { elements } from '../../../../combat/elements';
import { foe as make, type Kind } from '../../../../combat/foe';
import { minds } from '../../../../combat/mind';
import { soldier } from '../../../../combat/soldier';
import { MADE } from '../../../../combat/stuff';
import { GunTruck, type Fate } from '../../../../combat/truck';
import type { GunId, Soldier } from '../../../../combat/types';
import type { Pair } from '../../../../core/read';
import type { Game, NpcModel } from '../../../../core/types';
import type { Run } from '../../../run';
import { Team, type Mate } from '../../../team/mate';
import { giveSigns, type Signs } from '../../../team/signs';
import { joinWolf, type Gorgak, type Prey } from '../../../team/wolf';
import { Glow, TONES } from '../../glow';
import { Lights, type Light, type Site } from '../../lights';
import { sandbags } from '../../props';
import { LEADS, MATE } from '../../words';
import { at, FALSE, flat, ground, WATCH, type Hill, type P2 } from './ground';
import { FRIENDS, MAN, type Light as Beam, type Where, type With } from './words';
type V3 = THREE.Vector3;
type Place = { x: number; z: number; yaw?: number; y?: number };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  { sin, cos, min, max, PI } = Math;
export interface Choice {
  where: Where;
  light: Beam;
  with: With;
}
/** The grown men of the bazaar who may come along, and what each carries. */
export const MEN: Record<string, { model: NpcModel; look: number }> = {
  yusuf: { model: 'man_b', look: 2 },
  sattar: { model: 'man_c', look: 4 },
  daud: { model: 'man_a', look: 5 },
  anwar: { model: 'man_b', look: 4 },
};
/** Whoever does not lead is the friend at his side. */
export const pal = (m: Run): { model: NpcModel; look: number; name: Pair } =>
  m.data.hero === 'latif'
    ? { model: 'hero', look: 0, name: [LEADS.jan[0], LEADS.jan[1]] }
    : { model: MATE.model, look: MATE.look, name: [MATE.name, MATE.dari] };

/** A row of sandbags with its wall for bullets and bodies. */
export function bags(m: Run, p: V3, yaw: number, n = 6) {
  const g = m.g,
    o = sandbags(n);
  o.position.copy(p);
  o.rotation.y = yaw;
  o.castShadow = o.receiveShadow = true;
  g.scene.add(o);
  g.engine.adopt(o);
  const c = g.physics.staticBox(p.x, p.y + 0.44, p.z, n * 0.25, 0.46, 0.2, yaw);
  MADE.set(c.handle, 'earth');
  minds(g).ground.touch(p.x, p.z, 4);
  m.after(() => {
    o.removeFromParent();
    MADE.delete(c.handle);
    g.physics.world.removeCollider(c, false);
  });
  return o;
}
/** The sandbags of one man, a metre before him and as high as on level ground: where the hill falls away two rows lie on each other. */
export function nest(m: Run, p: V3, to: { x: number; z: number }) {
  const yaw = turnTo(p, to),
    q = ground(m.g, p.x + sin(yaw), p.z + cos(yaw)),
    up = p.y - q.y;
  bags(m, q, yaw, 4);
  if (up > 0.15) bags(m, q.clone().setY(p.y), yaw, 4);
}

/** Coats on sticks with lamps, and the noise of three hundred men: far away, where his eyes should be. */
class Far {
  on = false;
  /** his trucks drive along the street to the lamps: their lights, seen from far */ private cars: { way: P2[]; l: number; s: number; v: number }[] = [];
  private lamps: V3[] = [];
  private shots: { p: V3; t: number }[] = [];
  private next = 2;
  private heavy = 5;
  private tin = 3;
  private guns: V3;
  constructor(
    private g: Game,
    readonly where: Where,
  ) {
    const F = FALSE[where],
      [cx, cz] = F.at,
      c = cos(F.turn),
      s = sin(F.turn);
    for (let i = 0; i < 30; i++) {
      const u = ((i % 10) / 9 - 0.5) * F.wide + sin(i * 7.3) * 5,
        v = (Math.floor(i / 10) - 1) * 16 + cos(i * 3.1) * 4,
        x = cx + c * u + s * v,
        z = cz - s * u + c * v;
      this.lamps.push(ground(g, x, z, 1.5));
    }
    const w = WATCH[where];
    this.guns = ground(g, w[0], w[1], 2.2);
  }
  /** Lights of a truck that drives this way, so many seconds from now. */
  drive(way: P2[], wait: number, v = 11) {
    let l = 0;
    for (let i = 1; i < way.length; i++) l += flat(at(way[i]), at(way[i - 1]));
    this.cars.push({ way, l, s: -wait * v, v });
  }
  private spot(c: { way: P2[]; s: number }) {
    let s = c.s;
    for (let i = 1; i < c.way.length; i++) {
      const a = c.way[i - 1],
        b = c.way[i],
        l = flat(at(a), at(b));
      if (s <= l || i === c.way.length - 1) {
        const k = min(1, max(0, s / l)),
          x = a[0] + (b[0] - a[0]) * k,
          z = a[1] + (b[1] - a[1]) * k;
        return { p: ground(this.g, x, z, 0.8), yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
      }
      s -= l;
    }
    return null;
  }
  /** Heard from its side, however far it is. */
  private sound(name: string, p: V3, vol: number) {
    const e = this.g.camera.position,
      l = p.distanceTo(e);
    this.g.audio.play(name, { pos: e.clone().lerp(p, min(1, 40 / l)), vol: vol / (1 + l / 500) });
  }
  update(dt: number, trucks: boolean) {
    for (const c of this.cars) c.s = min(c.l, c.s + c.v * dt);
    if (!this.on) return;
    for (const q of this.shots) q.t += dt;
    this.shots = this.shots.filter((q) => q.t < 0.12);
    if ((this.next -= dt) < 0) {
      this.next = 0.5 + Math.random() * 2.6;
      const p = this.lamps[(Math.random() * this.lamps.length) | 0];
      for (let i = 0, n = 1 + ((Math.random() * 4) | 0); i < n; i++)
        window.setTimeout(() => {
          this.shots.push({ p: p.clone().setY(p.y - 0.3), t: 0 });
          this.sound(Math.random() < 0.5 ? 'gun_rifle_far' : 'gun_auto_far', p, 0.8);
        }, i * 130);
    }
    if (trucks && (this.heavy -= dt) < 0) {
      this.heavy = 4 + Math.random() * 5;
      for (let i = 0; i < 6; i++)
        window.setTimeout(() => {
          this.shots.push({ p: this.guns.clone(), t: 0 });
          this.sound('gun_heavy_far', this.guns, 1);
        }, i * 110);
    }
    if ((this.tin -= dt) < 0) {
      this.tin = 6 + Math.random() * 7;
      const p = this.lamps[3];
      for (let i = 0; i < 4; i++) window.setTimeout(() => this.sound('tin_blow', p, 0.35), i * 420);
    }
  }
  draw(l: Glow, t: number) {
    const e = this.g.camera.position;
    for (const c of this.cars) {
      if (c.s < 0) continue;
      const q = this.spot(c);
      if (!q) continue;
      for (const o of [-0.6, 0.6]) {
        const p = V(q.p.x + cos(q.yaw) * o + sin(q.yaw) * 2, q.p.y, q.p.z - sin(q.yaw) * o + cos(q.yaw) * 2),
          d = p.distanceTo(e);
        l.flash(p, 0.45 + d * 0.005, TONES.beam, 0.9);
      }
    }
    if (!this.on) return;
    this.lamps.forEach((p, i) => {
      const d = p.distanceTo(e);
      if (d > 30) l.flash(p, 0.32 + d * 0.0042, TONES.lamp, 0.85 + 0.15 * sin(t * 5 + i * 2.1));
    });
    for (const q of this.shots) {
      const d = q.p.distanceTo(e);
      l.flash(q.p, 0.8 + d * 0.012, TONES.fire, 0.9, 5, q.t * 30);
    }
  }
}

/** A lamp on every roof of the valley, lit one after the other from the hill outwards. */
class Roofs {
  shown = 0;
  private list: V3[];
  constructor(
    private g: Game,
    from: { x: number; z: number },
  ) {
    this.list = g.world.buildings
      .map((b) => {
        let x = 0,
          z = 0;
        const n = b.p.length / 2;
        for (let i = 0; i < n; i++) {
          x += b.p[i * 2];
          z += b.p[i * 2 + 1];
        }
        return V(x / n, b.y + b.h + 0.35, z / n);
      })
      .filter((p) => flat(p, from) < 1700)
      .sort((p, q) => flat(p, from) - flat(q, from))
      .filter((_, i, l) => i % max(1, Math.ceil(l.length / 280)) === 0);
  }
  get all() {
    return this.list.length;
  }
  draw(l: Glow, t: number) {
    const e = this.g.camera.position,
      n = min(this.list.length, Math.floor(this.shown));
    for (let i = 0; i < n; i++) {
      const p = this.list[i],
        d = p.distanceTo(e);
      l.flash(p, 0.3 + d * 0.0036, TONES.lamp, min(1, this.shown - i) * (0.86 + 0.14 * sin(t * 4 + i * 1.7)));
    }
  }
}

/** Everything of the night above the ground: the friends, Gorgak, his men, the trucks, the light at the gate, the lamps far away. It only puts the pieces of src/combat and src/game/team where the story wants them. */
export class Storm {
  readonly g: Game;
  team: Team;
  signs: Signs;
  glow: Glow;
  wolf: Gorgak | null = null;
  pal!: Mate;
  men: Soldier[] = [];
  trucks: GunTruck[] = [];
  far: Far;
  roofs: Roofs | null = null;
  lights: Lights | null = null;
  light: Light | null = null;
  /** seconds since it began, friends carried off, trucks that were stopped */ t = 0;
  carried = 0;
  stopped = 0;
  /** Gorgak may be sent with the key */ sends = false;
  /** lamps that burn near by */ lamps: V3[] = [];
  /** the family of Joy-e Shahr gave bandages */ bandages = false;
  private bound = new Set<string>();
  private prey: Prey[] = [];
  private n = 0;
  private rest = 0;
  /** the beam is on him */ get lit() {
    return !!this.lights?.lit;
  }
  /** the shooting has begun: muzzle fire shows everybody */ hot = false;
  constructor(
    private m: Run,
    readonly H: Hill,
    readonly c: Choice,
  ) {
    const g = (this.g = m.g),
      W = combat(g),
      gun = (id: string): GunId => (id === 'daud' && c.with === 'two' ? 'pkm' : 'ak');
    this.team = new Team(g, {
      arm: (n, q) => soldier(g, n, { side: 'us', gun: gun(q.id), skill: q.id === 'mate' ? 0.6 : 0.5, press: 0.45, grenades: 0 }),
      bleed: 60,
      onLost: () => {
        this.carried++;
      },
      onDown: (q) => this.fell(q),
    });
    this.signs = giveSigns(m, this.team);
    this.glow = new Glow(g);
    g.scene.add(this.glow.mesh);
    g.engine.adopt(this.glow.mesh);
    this.far = new Far(g, c.where);
    elements(g).ambient = () => (this.hot ? 0.85 : null);
    m.each((dt) => this.update(dt), true);
    m.after(() => {
      this.team.remove();
      W.clear();
      this.glow.mesh.removeFromParent();
      this.glow.mesh.geometry.dispose();
    });
  }
  /** With a bandage from Joy-e Shahr a friend gets up again by himself, once. */
  private fell(q: Mate) {
    if (!this.bandages || this.bound.has(q.id)) return;
    this.bound.add(q.id);
    void this.m.wait(6).then(
      () => {
        if (q.deed === 'down') q.rise(0.6);
      },
      () => {},
    );
  }
  /** The friend and those who were chosen, each at his place. */
  join(place: (i: number) => Place) {
    const m = this.m,
      q = pal(m),
      ids = this.c.with === 'four' ? ['yusuf', 'sattar', 'daud', 'anwar'] : ['daud', 'anwar'],
      add = (id: string, model: NpcModel, look: number, name: Pair, i: number) => {
        const p = place(i),
          y = this.g.world.floorAt(p.x, p.z, p.y ?? 1e9),
          n = m.person(id, model, name[0], { x: p.x, y, z: p.z, yaw: p.yaw ?? 0 }, { look, health: 130 }) as unknown as Person;
        return this.team.add(n, { id, name, health: 130 });
      };
    this.pal = add('mate', q.model, q.look, q.name, 0);
    ids.forEach((id, i) => add(id, MEN[id].model, MEN[id].look, FRIENDS[id], i + 1));
  }
  /** Everybody stands there at once: after a fade, at a checkpoint. */
  place(place: (i: number) => Place) {
    this.team.mates.forEach((q, i) => {
      const p = place(i);
      if (q.able) q.place(p.x, p.z, p.yaw ?? 0, p.y);
    });
  }
  async gorgak(p: Place) {
    if (this.wolf) {
      this.wolf.place(p.x, p.z, p.yaw ?? 0);
      this.wolf.heel();
      return this.wolf;
    }
    const w = (this.wolf = await joinWolf(this.m, p, { foes: () => this.prey.filter((f) => !f.down), onSeize: (f) => this.seized(f) }));
    return w;
  }
  /** His weight brings a man down. Qader lives through it: his `onDown` is set. */
  private seized(f: Prey) {
    const s = this.men.find((q) => (q.person as unknown as Prey) === f);
    if (!s || !s.alive) return;
    const p = s.chest(V());
    s.take({ at: p, dir: V(sin(s.yaw), -0.2, cos(s.yaw)).normalize().negate(), zone: 'chest', bone: 'Spine2', damage: 9999, power: 1.3, by: null });
  }
  /** Gorgak at this man, or at the nearest one who still stands. False when he cannot go now. */
  send(s: Soldier | null = null) {
    const w = this.wolf,
      P = this.g.player.position;
    if (!w || w.gone || w.deed === 'seize' || w.deed === 'away' || (!s && (w.deed !== 'heel' || this.rest > 0))) return false;
    const t = s ?? this.up.filter((q) => flat(q.position, P) < 45).sort((a, b) => flat(a.position, P) - flat(b.position, P))[0];
    if (!t) return false;
    this.rest = 14;
    void w.seize(t.person as unknown as Prey, !!s).then(
      () => w.heel(),
      () => {},
    );
    return true;
  }

  /** One of his men with a gun and a mind, a guard if nothing else is said. `rest`: he waits as he stands until `wake`. `squad`: who talks to each other and shares the work. */
  foe(p: Place, o: { kind?: Kind; squad: string; post?: { x: number; z: number; r: number } | null; rest?: boolean }): Soldier {
    const k = this.n++,
      kind = o.kind ?? 'guard',
      at = { x: p.x, y: p.y ?? this.g.world.floorAt(p.x, p.z), z: p.z, yaw: p.yaw ?? 0 },
      own = kind === 'guard' ? { health: 90, skill: 0.45, press: 0.3, grenades: 0 } : {},
      s = make(this.m, kind, k % 5, at, { id: 'foe' + k, name: MAN, squad: o.squad, post: o.post ?? null, ...own });
    if (o.rest) s.rest(true);
    this.men.push(s);
    this.prey.push(s.person as unknown as Prey);
    return s;
  }
  /** Somebody the mission made itself is one of his men too: Qader. */
  enlist(s: Soldier) {
    this.men.push(s);
    this.prey.push(s.person as unknown as Prey);
  }
  /** The hill is quiet: nobody of his men is left on it. */
  sweep() {
    for (const s of this.men.splice(0)) {
      s.remove();
      s.person.remove();
    }
    this.prey.length = 0;
    for (const t of this.trucks.splice(0)) if (!t.fate) t.remove();
  }
  /** Those of his men who still stand. */
  get up() {
    return this.men.filter((s) => s.alive);
  }
  wake(l: Soldier[] = this.men) {
    l.forEach((s, i) => {
      if (s.alive && s.resting)
        window.setTimeout(
          () => {
            if (!this.m.over && s.alive) s.rest(false);
          },
          600 + i * 900,
        );
    });
  }
  /** A gun truck that comes along the road. */
  truck(from: P2, to: P2, done: (f: Fate) => void) {
    const P = this.g.player.position,
      t = new GunTruck(this.m, {
        id: 'truck' + this.n++,
        from: at(from),
        to: at(to),
        known: { x: P.x, z: P.z },
        health: 240,
        onDone: (f) => {
          this.stopped++;
          done(f);
        },
      });
    this.trucks.push(t);
    return t;
  }

  /** The searchlight on its pickup. Bullets break its glass, and the cable behind it can be pulled. */
  beam(site: Site) {
    const L = (this.lights = new Lights(this.m));
    return (this.light = L.add(site));
  }
  lamp(p: V3) {
    this.lamps.push(p);
  }
  /** A lamp on every roof. */
  light_roofs(from: { x: number; z: number }) {
    return (this.roofs = new Roofs(this.g, from));
  }

  private update(dt: number) {
    const g = this.g,
      l = this.glow;
    this.t += dt;
    this.rest -= dt;
    this.team.update(dt);
    this.lights?.update(dt);
    this.far.update(dt, this.c.where === 'west' || this.trucks.length === 0);
    if (this.sends && g.input.pressed('Digit1') && g.player.state === 'foot' && !g.ui.blocking) this.send();
    l.begin();
    this.far.draw(l, this.t);
    this.lights?.draw(l);
    this.roofs?.draw(l, this.t);
    const e = g.camera.position;
    for (const p of this.lamps) {
      const d = p.distanceTo(e);
      l.flash(p, 0.3 + d * 0.006, TONES.lamp, 1);
      l.flash(p, 1.5 + d * 0.01, TONES.lamp, 0.14);
    }
    l.end();
  }
}
export const turnTo = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.atan2(b.x - a.x, b.z - a.z);
export { PI };
