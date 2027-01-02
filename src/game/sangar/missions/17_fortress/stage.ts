import * as THREE from 'three';
import type { Ambient } from '../../../../actors/ambient';
import { as } from '../../../../actors/cast';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import { combat } from '../../../../combat';
import { MADE } from '../../../../combat/stuff';
import { SOLID } from '../../../../core/physics';
import type { Game, Vehicle } from '../../../../core/types';
import type { Run } from '../../../run';
import { joinTeam, type Team } from '../../../team/mate';
import { giveSigns } from '../../../team/signs';
import { Glow } from '../../glow';
import { Squad } from '../../guards';
import { Lights } from '../../lights';
import { Noise } from '../../noise';
import type { Convoy } from '../../pieces/convoy';
import { barrier, rack, sandbags } from '../../props';
import { Rifle } from '../../rifle';
import { LEADS } from '../../words';
import { BAGS, BAR, CRATES, DOORS, GATE, LIGHTS, ROUNDS, TO_WALL, TRACK, TRUCKS, type At, type P2 } from './place';
import type { Way } from './words';
/** Who is there and what stands in the yard: the team, the men of the fort on their rounds, the two lights, the store and the two trucks. Built once for a try, wherever play begins; all of it goes when the mission ends. */
export interface Keep {
  plan: Way | null;
  t: number;
  /** men taken without a sound */ quiet: number;
  /** the alarm was up before the engines ran */ seen: boolean;
  /** crates she has put on the first truck */ carried: number;
  /** the second truck is still with her */ two: boolean;
}
export interface World {
  team: Team;
  rifle: Rifle;
  base: Base | null;
  trucks: Vehicle[];
  /** those who sit in the second truck */ crew2: Person[];
  conv: Convoy | null;
  hunt: Convoy | null;
  /** the pickups are burnt, left behind, or have turned back */ shook: boolean;
}
export const keep = (m: Run) => (m.data.keep ??= { plan: null, t: 0, quiet: 0, seen: false, carried: 0, two: true }) as Keep,
  W = (m: Run) => m.data.world as World,
  hero = (m: Run) => m.g.player as unknown as Hero & { crouching: boolean },
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z),
  on = (g: Game, [x, z]: P2, yaw = 0) => ({ x, z, yaw, y: g.world.floorAt(x, z) }),
  spot = (g: Game, [x, z]: P2, up = 0) => V(x, g.world.floorAt(x, z) + up, z);
/** Nobody of the town strolls round this place until the mission ends. */
export function bare(m: Run, id: string, [x, z]: P2, r: number) {
  const A = (m.g.npcs as unknown as { ambient: Ambient }).ambient;
  A.keepOff(id, { x, z, r });
  m.after(() => A.keepOff(id, null));
}
export function put(m: Run, o: THREE.Object3D, at: P2, yaw = 0, up = 0) {
  const g = m.g;
  o.position.set(at[0], g.world.floorAt(...at) + up, at[1]);
  o.rotation.y = yaw;
  g.scene.add(o);
  g.engine.adopt(o);
  m.after(() => o.removeFromParent());
  return o;
}
/** Something that stops bullets and feet; the function takes it away again. */
export function solid(m: Run, at: P2, y: number, a: number, b: number, c: number, yaw: number, stuff: 'earth' | 'wood' | 'metal') {
  const P = m.g.physics,
    k = P.staticBox(at[0], y, at[1], a, b, c, yaw);
  let gone = false;
  const off = () => {
    if (gone) return;
    gone = true;
    MADE.delete(k.handle);
    P.world.removeCollider(k, false);
  };
  MADE.set(k.handle, stuff);
  m.after(off);
  return off;
}
export const FRIENDS = [
  { id: 'arman', name: LEADS.jan[0], model: 'hero' as const, look: 0 },
  { id: 'sohrab', name: LEADS.latif[0], ...as('latif') },
  { id: 'omid', name: LEADS.ali[0], ...as('ali') },
];
/** From far away: in the dark until the ground there has come in. What is set down before stands too low and the ground closes over it. */
export async function there(m: Run, at: { x: number; z: number }) {
  const g = m.g,
    here = () => g.world.there(at.x, at.z);
  if (here()) return;
  const end = performance.now() + 20000;
  void g.ui.fade(1, 0);
  m.put(on(g, [at.x, at.z]));
  await m.until(() => here() || performance.now() > end);
  void g.ui.fade(0, 1);
}
/** She stands at `at`, those of her friends who are with her behind her. */
export function stage(m: Run, at: At & { y?: number }, who: string[] = FRIENDS.map((f) => f.id)): World {
  if (m.data.world) return W(m);
  const g = m.g,
    s = Math.sin(at.yaw),
    c = Math.cos(at.yaw);
  m.put({ x: at.x, z: at.z, yaw: at.yaw, y: at.y ?? g.world.floorAt(at.x, at.z) });
  const rifle = new Rifle(g, () => {}, 'ak');
  rifle.take({ spare: 120 });
  void combat(g).guns.give('makarov', { spare: 16, draw: false });
  const team = joinTeam(
    m,
    FRIENDS.filter((f) => who.includes(f.id)).map((f, i) => ({
      id: f.id,
      name: [f.name] as [string],
      model: f.model,
      look: f.look,
      at: { x: at.x - s * 2.2 + c * (i - 1) * 1.8, z: at.z - c * 2.2 - s * (i - 1) * 1.8, yaw: at.yaw },
      health: 140,
      gun: f.id === 'omid' ? ('svd' as const) : ('ak' as const),
      skill: 0.45,
    })),
    { bleed: 75 },
  );
  giveSigns(m, team);
  const k = keep(m);
  m.each((dt) => void (k.t += dt), true);
  m.after(() => rifle.drop());
  return (m.data.world = { team, rifle, base: null, trucks: [], crew2: [], conv: null, hunt: null, shook: false });
}
/** Friends leave the team: they are people of the mission again, for a seat in the second truck or to wait somewhere. */
export function part(m: Run, ids: string[]): Person[] {
  const T = W(m).team,
    out: Person[] = [];
  for (const q of [...T.mates]) {
    if (!ids.includes(q.id) || !q.able) continue;
    q.dismiss();
    T.mates.splice(T.mates.indexOf(q), 1);
    m.g.ui.unmark('mate:' + q.id);
    m.g.interact.remove('mate:' + q.id);
    out.push(q.n);
  }
  return out;
}
/** Nobody of the fort sees her friends while it is quiet: the night is the player's to lose, not theirs. */
function unseen(m: Run, b: Base) {
  const T = W(m).team;
  m.each(() => {
    for (const q of T.mates) if (q.soldier) q.soldier.safe = b.loud ? 0 : m.g.time + 3;
  }, true);
}
/** The fort's two trucks. What was meant to go tonight is on them already: shells on the first, rifles on the second. */
export function trucks(m: Run, at: At[] = TRUCKS) {
  const g = m.g,
    w = W(m);
  if (w.trucks.length) return w.trucks;
  at.forEach((t, i) => {
    const v = m.car('fort' + i, 'truck', on(g, [t.x, t.z], t.yaw), { color: i ? 0x4d5240 : 0x57503c, locked: true, health: 4000 });
    w.trucks[i] = v;
    for (let n = 0; n < (i ? 6 : 4); n++) {
      const o = i ? rack() : shells();
      o.position.set(((n % 2) - 0.5) * (i ? 1.36 : 1.1), 0.02 + (n > 3 ? 0.42 : 0), 1.5 - ((n >> 1) % 2) * 1.1);
      v.cargo.add(o);
      m.after(() => o.removeFromParent());
    }
    g.engine.adopt(v.cargo);
  });
  return w.trucks;
}
export class Base {
  squad: Squad;
  lights: Lights;
  loud = false;
  crates: THREE.Object3D[] = [];
  /** one light has had her: two men come and look */ onLook: () => void = () => {};
  onAlarm: () => void = () => {};
  private noise: Noise;
  private glow: Glow;
  private bar: { o: THREE.Object3D; off: () => void; t: number } | null = null;
  constructor(
    private m: Run,
    /** which of the rounds are walked */ who: number[],
  ) {
    const g = m.g,
      w = W(m);
    this.noise = new Noise(g);
    bare(m, 'fort', [5500, 1955], 95);
    const S = (this.squad = new Squad(m, this.noise)),
      L = (this.lights = new Lights(m));
    for (const i of who) S.add(ROUNDS[i].at).no = i;
    for (const s of LIGHTS) L.add(s);
    S.doors = [...DOORS, TRACK, [GATE[0] - 6, GATE[1]]];
    S.onRaise = (_, __, seen) => {
      if (seen) this.alarm();
    };
    L.onFound = (_, p, twice) => {
      if (twice || !S.rouse(p, 70)) return this.alarm();
      this.onLook();
    };
    this.glow = new Glow(g);
    g.scene.add(this.glow.mesh);
    g.engine.adopt(this.glow.mesh);
    m.each((dt) => this.update(dt), true);
    m.after(() => {
      this.noise.clear();
      this.glow.mesh.removeFromParent();
      this.glow.mesh.geometry.dispose();
      for (const q of S.men) g.ui.unmark(q.id);
    });
    CRATES.forEach((p, i) => {
      const o = put(m, rack(), p, TO_WALL + Math.PI / 2 + (i % 3) * 0.04, -0.02);
      o.traverse((q) => void (q.castShadow = q.receiveShadow = true));
      this.crates.push(o);
      if (i % 2) this.crates.push(put(m, rack(), p, TO_WALL + Math.PI / 2 - 0.05, 0.4));
    });
    trucks(m);
    for (const b of BAGS) {
      const o = put(m, sandbags(b.n), b.at, b.yaw, -0.03);
      solid(m, b.at, o.position.y + 0.44, b.n * 0.25, 0.46, 0.2, b.yaw, 'earth');
    }
    const bar = put(m, barrier(7), [BAR.x, BAR.z], BAR.yaw);
    this.bar = { o: bar, off: solid(m, [BAR.x, BAR.z], bar.position.y + 0.9, 3.5, 0.12, 0.1, BAR.yaw, 'wood'), t: -1 };
    w.base = this;
    unseen(m, this);
  }
  /** The fight is on: every man of the yard comes, and it stays a fight. */
  alarm(more = 0) {
    const m = this.m,
      S = this.squad;
    if (!this.loud) {
      this.loud = true;
      this.lights.over = true;
      this.lights.onFound = () => {};
      S.rally(m.g.player.position);
      W(m).team.fire = 'free';
      this.onAlarm();
    }
    for (let i = 0; i < more; i++) S.add([{ x: DOORS[i % 3][0], z: DOORS[i % 3][1] }]);
  }
  get left() {
    return this.squad.alive.length;
  }
  /** A truck at speed takes the bar with it; slowly, it holds. */
  private gate(dt: number) {
    const b = this.bar,
      t = W(this.m).trucks.find((v) => flat(v.position, BAR) < 6.5 && Math.abs(v.speed) > 4);
    if (!b) return;
    if (b.t < 0 && t) {
      b.t = 0;
      b.off();
      this.m.g.audio.play('door_wood_blows', { pos: b.o.position, vol: 1 });
      this.m.g.audio.play('metal_hit', { pos: b.o.position, vol: 1 });
    }
    if (b.t >= 0 && b.t < 1) {
      b.t = Math.min(1, b.t + dt * 1.6);
      b.o.position.x += dt * 9 * (1 - b.t);
      b.o.position.y += dt * 2.2 * (0.45 - b.t);
      b.o.rotation.z = b.t * 1.1;
      b.o.rotation.y = BAR.yaw + b.t * 0.7;
    }
  }
  private look = 0;
  private walled = new Map<object, { t: number; x: number; z: number }>();
  /** A small closed house stands in the yard, and the minds (combat/mind) free nobody who can walk about in there or is within 14 m of her. Whoever has had a wall between them for a while and gets nowhere comes again out of a door. */
  private shut(dt: number) {
    if (!this.loud || (this.look += dt) < 0.5) return;
    const g = this.m.g,
      P = g.player.position,
      eye = V(P.x, P.y + 1.4, P.z);
    for (const q of this.squad.alive) {
      const p = q.pos,
        d = V(p.x, p.y + 1.2, p.z).sub(eye),
        l = d.length(),
        k = this.walled.get(q) ?? { t: 0, x: p.x, z: p.z };
      this.walled.set(q, k);
      k.t += this.look;
      if (flat(p, k) > 9 || !g.physics.raycast(eye, d.divideScalar(l), l - 0.2, SOLID)) Object.assign(k, { t: 0, x: p.x, z: p.z });
      const o = k.t > (l < 14 ? 12 : 25) && this.squad.wayRound(p);
      if (!o) continue;
      p.set(o.x, g.world.floorAt(o.x, o.z), o.z);
      Object.assign(k, { t: 0, x: o.x, z: o.z });
    }
    this.look = 0;
  }
  get broken() {
    return !!this.bar && this.bar.t >= 0;
  }
  private update(dt: number) {
    if (!dt) return;
    this.noise.update(dt);
    this.squad.update(dt);
    if (!this.loud && this.squad.found) this.alarm();
    this.lights.update(dt);
    this.gate(dt);
    this.shut(dt);
    const l = this.glow;
    l.begin();
    this.squad.draw(l);
    this.lights.draw(l);
    l.end();
  }
}
/** A low crate of shells: stencilled wood, rope handles left out. */
export function shells() {
  const o = new THREE.Group(),
    a = rack();
  a.scale.set(0.8, 1.15, 1.7);
  o.add(a);
  return o;
}
