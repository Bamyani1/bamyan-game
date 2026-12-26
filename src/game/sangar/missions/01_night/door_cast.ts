import * as THREE from 'three';
import { as } from '../../../../actors/cast';
import { rank } from '../../../../actors/people';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import type { Rig } from '../../../../actors/rig';
import { bodies, type Down } from '../../../../combat/bodies';
import { gunModel } from '../../../../combat/models';
import { G, SOLID } from '../../../../core/physics';
import type { NpcModel } from '../../../../core/types';
import type { Run } from '../../../run';
import { aim0, hold } from '../../hold';
import { flat, V } from '../../noise';
import { rifle } from '../../props';
import { MATE, TAKEN } from '../../words';
import { DOWN, TRUCK } from './place';
import { night, on, SLUNG, there } from './night';
import { doorway, from, glasses, grips, HOUSE, lean, LENS, lifted, STORE, type Door, type Spot } from './door_place';
import { SOMEONE } from './door_words';
import { belt } from './open_signs';

export type P2 = { x: number; z: number };
export const facing = (a: P2, b: P2) => Math.atan2(b.x - a.x, b.z - a.z);
/** Whoever stands behind the closed doors, and what lies before them. */
export interface Cast {
  house: Door;
  store: Door;
  lens: THREE.Group;
  /** warm light out of the open door, 0..1 */ glow: number;
  en?: Person;
  qa?: Person;
  /** at his right and at his left */ men: Person[];
  /** the one who comes from behind, his gun, how high its butt is */ third?: { n: Person; gun: THREE.Object3D; up: number; want: number };
  /** Qader's hand on the post, 0..1 */ palm: number;
  /** the lamp at Qader's belt */ lamp?: ReturnType<typeof belt>;
  /** loaded, all of them */ there: Promise<void>;
}
const cast = (m: Run) => m.data.door as Cast | undefined;
/** The fire beside the house. */
export const FIRE = { x: -38.6, z: -161.4 };
/** Behind the truck, where they climb onto its bed. */
export const TAIL = { x: TRUCK.x - Math.sin(TRUCK.yaw) * 3.4, z: TRUCK.z - Math.cos(TRUCK.yaw) * 3.4 };

/** Sets the two doors up and puts everybody behind them. May be called long before: nobody sees or hears any of it. `after`: the men have gone already. */
export function ready(m: Run, after = false): Cast {
  const was = cast(m);
  if (was) return was;
  const g = m.g,
    d = HOUSE,
    house = doorway(m, d, { lit: true, open: 0 }),
    store = doorway(m, STORE),
    lens = glasses(),
    c: Cast = { house, store, lens, glow: 0, men: [], palm: 0, there: Promise.resolve() };
  m.data.door = c;
  lens.position.copy(on(m, LENS, 0.03));
  lens.rotation.set(-0.35, 2.4, 0.12);
  g.scene.add(lens);
  g.engine.adopt(lens);
  m.after(() => lens.removeFromParent());
  light(m, c);
  if (after) return c;
  const inside = (id: string, name: string, w: { model: NpcModel; look: number }, f: number, s: number) => {
      const n = m.person(id, w.model, name, { ...from(d, f, s), y: house.y, yaw: d.yaw }, { look: w.look }) as unknown as Person;
      n.floor = house.y;
      n.through = 1e9;
      return n;
    },
    man = (i: number, f: number, s: number) => {
      const n = inside('take' + i, 'Guard', rank('soldier', i + 2), f, s),
        gun = rifle(true);
      n.root.add(gun);
      g.engine.adopt(gun);
      return { n, gun };
    };
  const en = (c.en = inside('enayat', TAKEN.name, as('enayat'), -1.7, 0)),
    qa = (c.qa = inside('qader', SOMEONE, as('qader'), -3.3, 0)),
    a = man(0, -0.8, 0.1),
    b = man(1, -2.5, -0.1),
    t = man(2, -4.2, 0),
    arm = V(),
    aim = aim0(),
    post = from(d, 0.2, 0.56);
  c.men = [a.n, b.n];
  [a, b].forEach((q, i) => {
    q.n.held = { o: q.gun, k: 'Spine2', off: SLUNG };
    q.n.act = (r: Rig) => {
      if (!en.rig || en.aboard) return;
      grips(r, q.n.root, q.n.yaw, en.rig.bone(i ? 'L_Forearm' : 'R_Forearm', arm), i ? 1 : 0);
    };
  });
  qa.act = (r: Rig) => lean(r, qa.root, qa.yaw, V(post.x, house.y + 1.34, post.z), c.palm);
  c.lamp = belt(m, qa);
  const third = (c.third = { ...t, up: 0, want: 0 });
  t.n.act = (r: Rig, dt: number) => {
    third.up += Math.sign(third.want - third.up) * Math.min(Math.abs(third.want - third.up), dt * (third.want ? 3 : 7));
    hold(r, t.gun, aim);
    lifted(r, t.gun, third.up);
  };
  m.each(() => bare(en), true);
  c.there = there(m, en, qa, a.n, b.n, t.n);
  c.there.catch(() => {});
  return c;
}
/** No glasses on him tonight: they lie in the dust. */
function bare(q: Person) {
  q.root.traverse((o) => {
    const w = (o as { material?: { name?: string } }).material;
    if (w?.name?.startsWith('g_goatee')) o.layers.disableAll();
  });
}
/** The lamp of the passage shines out on the doorstep. */
function light(m: Run, c: Cast) {
  const h = m.g.heritage;
  let lamp: ReturnType<typeof h.lantern> = null;
  m.each(() => {
    c.house.in.emissiveIntensity = 0.75 * c.glow;
    if (c.glow > 0.01 && !lamp) lamp = h?.lantern?.(true) ?? null;
    if (!lamp) return;
    const q = from(c.house.at, 1, 0);
    lamp.pos.set(q.x, c.house.y + 1.9, q.z);
    lamp.k = c.glow * 0.7;
  }, true);
  m.after(() => lamp && h.lantern(false));
}
/** Nobody of them is needed any more. */
export function dismiss(m: Run, ...l: (Person | undefined)[]) {
  for (const q of l) {
    if (!q || q.gone) continue;
    q.aboard = null;
    q.remove();
    if (m.people.get(q.id) === (q as unknown)) m.people.delete(q.id);
    m.g.ui.unmark(q.id);
  }
}
/** Straight along these points, also out through a door, and then he stands. */
export function go(m: Run, q: Person, way: P2[], pace: number | (() => number) = 1.3): Promise<void> {
  let i = 0;
  return new Promise((ok) => {
    q.brain = () => {
      const p = way[i],
        d = flat(q.position, p),
        speed = typeof pace === 'number' ? pace : pace();
      if (d < (i < way.length - 1 ? 0.35 : 0.12)) {
        /* out of the door the walls and the ground are real again */ q.through = 0;
        q.floor = null;
        if (++i < way.length) return;
        q.brain = null;
        return ok();
      }
      q.tx = p.x;
      q.tz = p.z;
      q.ts = i < way.length - 1 ? speed : Math.min(speed, 0.35 + d * 1.8);
    };
  });
}
/** Where from he comes: out of the picture, with a free way to the hero, as far off as there is room. */
export function behind(m: Run, far = true): P2 {
  const g = m.g,
    P = g.player,
    back = P.camera.yaw + Math.PI,
    o = P.position.clone().setY(P.position.y + 0.9);
  for (const l of far ? [8, 6.5, 5, 4] : [4.5, 3.8, 3])
    for (const a of [0, 0.5, -0.5, 0.95, -0.95]) {
      const w = V(Math.sin(back + a), 0, Math.cos(back + a));
      if (g.physics.raycast(o, w, l + 0.5, SOLID | G.PROP | G.VEHICLE)) continue;
      const x = o.x + w.x * l,
        z = o.z + w.z * l;
      if (Math.abs(g.world.floorAt(x, z) - P.position.y) < 0.6) return { x, z };
    }
  return { x: o.x + Math.sin(back) * 1.6, z: o.z + Math.cos(back) * 1.6 };
}
/** From here he sees the door and the tail of the truck, and there is room to fall. */
function open(m: Run, p: P2, c: Cast) {
  const g = m.g,
    y = g.world.floorAt(p.x, p.z),
    d = c.house.at;
  if ((p.x - d.x) * Math.sin(d.yaw) + (p.z - d.z) * Math.cos(d.yaw) < 1.6 || flat(p, FIRE) < 3.2) return false;
  const free = (q: P2, up: number, short: number, mask: number) => {
    const o = V(p.x, y + 0.5, p.z),
      w = V(q.x, y + up, q.z).sub(o),
      l = w.length();
    return !g.physics.raycast(o, w.divideScalar(l), l - short, mask);
  };
  if (!free(from(d, 0.4, 0), 1.3, 0.2, SOLID | G.VEHICLE) || !free(TAIL, 1.2, 0.6, SOLID)) return false;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    if (!free({ x: p.x + Math.sin(a) * 1.3, z: p.z + Math.cos(a) * 1.3 }, 0.5, 0, SOLID | G.PROP | G.VEHICLE)) return false;
  }
  /* farther off a stall stands behind him, where the view needs room */ return flat(p, d) < 4.8 && aside(p, d) && aside(falls(p), d);
}
/** How far a point lies from the straight way between two others. */
export const off = (p: P2, a: P2, b: P2) => {
  const x = b.x - a.x,
    z = b.z - a.z,
    k = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1)));
  return Math.hypot(p.x - a.x - x * k, p.z - a.z - z * k);
};
/** Where Qader stops before the door. */
export const HE = from(HOUSE, 1.7, 0.2);
/** So far to the front and to the left of who lies there and looks at Qader. */
export const mark = (p: P2, front: number, left: number) => {
  const f = facing(p, HE);
  return { x: p.x + Math.sin(f) * front + Math.cos(f) * left, z: p.z + Math.cos(f) * front - Math.sin(f) * left };
};
/** He is struck from behind on his left and falls about here. */
const falls = (p: P2) => mark(p, 0.7, -0.7);
/** They lead Enayat from the door to the truck. He lies beside that way, and none of them comes between him and the one who stands before the door. */
function aside(p: P2, d: Spot) {
  const out = from(d, 2, 1.2);
  if (off(p, out, TAIL) < 2.2) return false;
  for (let k = 0.2; k <= 1; k += 0.2) if (off({ x: out.x + (TAIL.x - out.x) * k, z: out.z + (TAIL.z - out.z) * k }, p, HE) < 0.9) return false;
  return true;
}
/** The nearest such place, null when he is at one already. */
export function better(m: Run, c: Cast): P2 | null {
  const p = m.g.player.position;
  if (open(m, p, c)) return null;
  let best: P2 = DOWN,
    l = flat(p, DOWN);
  for (let x = -44; x <= -37; x += 0.75)
    for (let z = -167; z <= -149; z += 0.75) {
      const q = { x, z },
        e = flat(p, q);
      if (e < l && open(m, q, c)) {
        best = q;
        l = e;
      }
    }
  return best;
}
/** what lies on the ground, until somebody lifts it */ export interface Lost {
  o: THREE.Object3D;
  lift(): void;
}
/** Kaka's rifle flies out of his hands that way, and Jan can't pick it up. The thing that lies there, if it has come. */
export async function lose(m: Run, to: number): Promise<Lost | null> {
  const g = m.g,
    P = g.player as unknown as Hero,
    h = P.rig?.bone('R_Hand', V()) ?? P.position.clone();
  m.data.rifle?.drop();
  const k = await gunModel(g, 'enfield').catch(() => null);
  if (!k || m.over) return null;
  const o = new THREE.Object3D();
  o.position.copy(h);
  o.rotation.set(0.3, P.yaw + 0.9, 0.4);
  g.engine.adopt(k.o);
  const { combat } = await import('../../../../combat'),
    drops = combat(g).drops,
    L = await drops.drop('enfield', 0, o, { x: Math.sin(to) * 2.3, y: 1, z: Math.cos(to) * 2.3 }, k);
  g.interact.remove(L.key);
  return {
    o: L.m.o,
    lift: () => drops.gone(L, true),
  };
}
const CARRIED = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.22, 0.08, 0));
/** The one who struck takes Kaka's rifle with him, his own on his back: it goes on their list in the police post. */
export async function loots(m: Run, t: Person, own: THREE.Object3D, lost: Lost | null) {
  let has = false,
    up = 0;
  const lay = new THREE.Quaternion(),
    palm = V();
  t.act = (r: Rig, dt: number) => {
    r.inHand(own, 'Spine2', SLUNG);
    if (!has || !lost) return;
    /* from how it lay to how one carries it along: by the middle, the muzzle ahead */ up = Math.min(1, up + dt / 0.6);
    const k = THREE.MathUtils.smoothstep(up, 0, 1);
    lost.o.quaternion.slerpQuaternions(lay, CARRIED, k);
    r.palm(1, palm);
    lost.o.position
      .set(0, -0.02, -0.2 * k)
      .applyQuaternion(lost.o.quaternion)
      .add(palm);
  };
  const done = () => {
    own.removeFromParent();
    if (has) lost?.o.removeFromParent();
  };
  m.after(done);
  if (!lost) return done;
  const q = lost.o.position,
    l = flat(t.position, q);
  if (l > 6) return done;
  /* it fell a little farther off */ if (l > 0.9) await go(m, t, [{ x: q.x + ((t.position.x - q.x) / l) * 0.5, z: q.z + ((t.position.z - q.z) / l) * 0.5 }], 2);
  t.faceTo(lost.o.position.clone());
  void t.play('pickup', { speed: 1.25 });
  await m.wait(0.6);
  lost.lift();
  lay.copy(t.root.quaternion).invert().multiply(lost.o.quaternion);
  lost.o.matrixAutoUpdate = true;
  t.root.add(lost.o);
  has = true;
  await m.wait(0.5);
  t.faceTo(null);
  return done;
}
/** Struck down: he falls by his own weight and stays there. */
export function fell(m: Run, by: P2) {
  const P = m.g.player as unknown as Hero,
    p = P.position,
    l = flat(p, by) || 1;
  bodies(m.g).by({ dir: V((p.x - by.x) / l, 0, (p.z - by.z) / l), zone: 'head', bone: 'Head', power: 1.1 }, () => P.knock(V(by.x, p.y, by.z), 1.2));
  if (P.limp) (P.limp as Down).waits = true;
}
/** the moment of getting up from the belly at which a man is on his hands and knees, s */ const HALF = 0.9,
  /** how one gets up who is hurt, [seconds, moment of the recording]: a foot under him, a short rest on the knee, up */ RISE = [
    [0, HALF],
    [0.5, 1.2],
    [0.75, 1.27],
    [1.15, 1.52],
    [1.5, 1.95],
  ];
/** Down on the ground from now on: he drags himself along, and on his hands and knees he rests. No fists, no jump. `at` is what he looks up to. */
export class Low {
  at: THREE.Vector3 | null = null;
  /** only his eyes go there */ sees: { position: THREE.Vector3 } | null = null;
  /** his right hand is on its way there, 0..1 */ private to: { p: THREE.Vector3; w: number } | null = null;
  private on = true;
  private P: Hero;
  /** on his hands and knees, and for how long he has not moved */ private up = false;
  private rest = 1;
  constructor(private m: Run) {
    const P = (this.P = m.g.player as unknown as Hero);
    P.peaceful = true;
    P.limit = 0.55;
    P.crouching = true;
    P.pose = (r) => this.pose(r);
    this.props(true, 0.05);
    m.each((dt) => this.step(dt), true);
    m.after(() => this.end());
  }
  private step(dt: number) {
    if (!this.on) return;
    const P = this.P,
      v = Math.hypot(P.velocity.x, P.velocity.z);
    P.crouching = true;
    if (this.at && !this.to) this.turn(this.at, 2.5, dt);
    this.rest = v > 0.1 && P.state === 'foot' ? 0 : this.rest + dt;
    this.props(this.rest > 0.45, 0.45);
  }
  /** Set down anew with the yaw: his steps write over a yaw that is only assigned. */
  private turn(to: { x: number; z: number }, fast: number, dt: number) {
    const P = this.P,
      p = P.position,
      a = facing(p, to) - P.yaw;
    P.place(p.x, p.y - 0.02, p.z, P.yaw + Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-fast * dt)));
  }
  /** Stretches a hand out for something on the ground. It comes along if it is a `thing`. */
  async reach(p: THREE.Vector3, touch: () => void, thing?: THREE.Object3D) {
    const P = this.P,
      to = (this.to = { p: p.clone(), w: 0 }),
      h = V();
    let t = 0,
      told = false;
    P.limit = 0;
    await this.m.until((dt) => {
      t += dt;
      this.rest = 1;
      this.turn(p, 9, dt);
      const k = t < 0.6 ? t / 0.6 : 1 - (t - 0.6) / 0.6;
      to.w = k * k * (3 - 2 * k);
      if (t > 0.55 && !told) {
        told = true;
        touch();
      }
      if (thing && told && P.rig) thing.position.copy(P.rig.bone('R_Hand', h)).y -= 0.04;
      return t >= 1.1 || !this.on;
    });
    this.to = null;
    if (this.on) {
      P.limit = 0.55;
      if (P.rig) P.rig.palms[1].w = 0;
    }
  }
  private props(up: boolean, fade: number) {
    const r = this.P.rig;
    if (!r || (up === this.up && (!up || r.playing('getup_front')))) return;
    this.up = up;
    if (up) void r.play('getup_front', { from: HALF, speed: 0.0001, hold: true, fade });
    else r.stop(undefined, fade);
  }
  private pose(r: Rig) {
    const P = this.P;
    r.steps?.crawl(true);
    r.kneel = 0;
    const eyes = this.at ?? this.sees?.position;
    if (eyes) {
      const x = eyes.x - P.position.x,
        z = eyes.z - P.position.z,
        a = Math.atan2(x, z) - P.yaw;
      r.lookYaw = Math.max(-1, Math.min(1, Math.atan2(Math.sin(a), Math.cos(a))));
      r.lookPitch = this.at ? 1 : 0.6;
    }
    if (!this.to) return;
    const q = r.palms[1],
      x = this.to.p.x - P.position.x,
      z = this.to.p.z - P.position.z,
      l = Math.min(1, 0.95 / Math.hypot(x, z)),
      s = Math.sin(P.yaw),
      c = Math.cos(P.yaw);
    q.w = this.to.w;
    q.dir = 1;
    q.p.set((x * c - z * s) * l, this.to.p.y - P.position.y + 0.04, (x * s + z * c) * l);
    q.f.set(0.1, -0.35, 0.93).normalize();
    q.n.set(0, -1, -0.1).normalize();
    q.grip = 0.35;
  }
  /** Up on his feet: so many seconds until he can go. */ end(): number {
    if (!this.on) return 0;
    this.on = false;
    const P = this.P,
      r = P.rig;
    P.peaceful = false;
    P.pose = null;
    P.crouching = false;
    P.limit = 1e9;
    if (!r) return 0;
    if (this.m.over) {
      r.stop(undefined, 0.2);
      return 0;
    }
    /* he does not travel on folded legs */ P.limit = 0;
    this.m.after(() => (P.limit = 1e9));
    /* the recording that holds him on his hands and knees goes on */ this.props(true, 0.25);
    const last = RISE.at(-1)!;
    let t = 0;
    this.m.each((dt) => {
      if (t >= last[0]) return;
      if ((t += dt) >= last[0]) {
        P.limit = 1e9;
        r.stop(false, 0.35);
        return;
      }
      const k = RISE.findIndex((q) => q[0] > t),
        [t0, c0] = RISE[k - 1],
        [t1, c1] = RISE[k],
        u = (t - t0) / (t1 - t0);
      /* led by the clock of the game, however fast the pictures come */ r.tempo(
        'getup_front',
        Math.max(0, Math.min(4, (c0 + (c1 - c0) * u - r.time()) / Math.max(dt, 1e-3))),
      );
    }, true);
    return last[0];
  }
}
/** From lying to hands and knees: he begins to get up and stops half way. */
export async function rises(m: Run): Promise<Low> {
  const P = m.g.player as unknown as Hero,
    D = P.limp as Down | null;
  if (D) {
    await m.until(() => D.fall.ready || P.limp !== D);
    D.fall.rise();
    let t = 0;
    await m.until((dt) => (t += dt * 1.35) > HALF || P.limp !== D);
    if (P.limp === D) {
      const p = P.position.clone(),
        y = P.yaw;
      D.fall.end();
      P.lies(p, y, true);
    }
  }
  return new Low(m);
}
/** What he sees after the blow: his eyes fall shut for a moment, then the edges stay dark and swim. */
export class Daze {
  private e = document.createElement('div');
  private lid = 0;
  private to = 0;
  /** 1 right after the blow, 0 when it is over */ k = 0;
  private t = 0;
  constructor(m: Run) {
    this.e.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:0';
    m.g.ui.over(this.e);
    m.each((dt) => this.step(dt), true);
    m.after(() => m.g.ui.over(null));
  }
  /** Shut at once, open again after so many seconds. */
  blow() {
    this.lid = 1;
    this.to = 0.16;
    this.k = 1;
  }
  private step(dt: number) {
    if (this.k <= 0) return;
    this.t += dt;
    if ((this.to -= dt) < 0) this.lid = Math.max(0, this.lid - dt / 0.7);
    this.k = Math.max(0, this.k - dt / 24);
    const swim = this.k * (0.8 + 0.2 * Math.sin(this.t * 2.1)),
      hole = 62 - 34 * swim;
    this.e.style.opacity = '1';
    this.e.style.background = `radial-gradient(ellipse at 50% 52%, rgba(6,3,2,${(this.lid ** 0.7).toFixed(3)}) ${Math.round(hole * 0.5)}%, rgba(6,3,2,${Math.max(this.lid, 0.86 * swim).toFixed(3)}) 100%)`;
    this.e.style.backdropFilter = this.k > 0.55 ? `blur(${((this.k - 0.55) * 11).toFixed(1)}px)` : '';
    if (this.k <= 0) this.e.style.opacity = '0';
  }
}
/** He is Latif, behind the storeroom door or wherever he is wanted. */
export const latif = (m: Run, p: Spot, y = m.g.world.floorAt(p.x, p.z)) =>
  m.person('mate', MATE.model, MATE.name, { ...p, y }, { look: MATE.look }) as unknown as Person;
