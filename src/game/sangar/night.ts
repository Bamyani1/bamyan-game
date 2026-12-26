import * as THREE from 'three';
import type { Person } from '../../actors/person';
import { combat } from '../../combat';
import type { Rules } from '../../combat/mind';
import { GunTruck } from '../../combat/truck';
import { rank } from '../../actors/people';
import type { Rig } from '../../actors/rig';
import type { Front, Fronts } from '../../world/town/fronts';
import { spot } from '../kit';
import { mats, mesh } from '../life/things';
import type { Run } from '../run';
import { Glow, TONES } from './glow';
import { Man, Squad } from './guards';
import { Hud } from './hud';
import { Lights, type Light, type Site } from './lights';
import { flat, Noise, V, type Source } from './noise';
import { Orders } from './orders';
import { hardy } from './pieces/hardy';
import { CARE, Mend } from './pieces/mend';
import { barrier, generator, sandbags } from './props';
import { Rifle } from './rifle';
import { BANG, Bottle, stopFor } from './trap';
import { DO, LIGHTS, NOTE, SOUNDS } from './missions/02_latif/words';
import { MATE } from './words';
type V3 = THREE.Vector3;
export interface Keep {
  /** his friend sits up there */ roof?: string;
  cut?: string[];
  down?: number[];
  shots?: number;
  hits?: number;
  t?: number;
  /** bandages he carries */ cloth?: number;
  /** he has had one */ had?: boolean;
  /** he took the rifle with them behind him, so the book is read after the fight */ unread?: boolean;
  /** as it stood when he came to checkpoint `step`: a new try from there begins with it */ was?: {
    step: number;
    down: number[];
    cut: string[];
    cloth: number;
    unread?: boolean;
  };
}
/** Whom he took down and which lamp he put out since the checkpoint comes back when he loses. */
const again = (k: Keep, step: number) => {
  const w = k.was;
  if (w?.step === step)
    Object.assign(k, { down: [...w.down], cut: [...w.cut], unread: w.unread, /* whoever has had one begins with one */ cloth: Math.max(w.cloth, +!!k.had) });
};
export const SEES = 110;
export const SITES: Site[] = [
  {
    id: 'light1',
    name: LIGHTS.light1,
    x: 88,
    z: -222,
    yaw: -1.45,
    base: -1.35,
    swing: 0.75,
    round: 14,
    away: 4,
    /* the door of the low roof is just outside: there he can watch it first */ reach: 27,
  },
  { id: 'light2', name: LIGHTS.light2, x: 239, z: -262, yaw: -1.62, base: -1.45, swing: 0.5, round: 12 },
  { id: 'light3', name: LIGHTS.light3, x: 291.5, z: -239.5, yaw: -1.6, base: -1.5, swing: 0.5, round: 17 },
];
/** Two dark places on the way past the checkpoint: behind a parked car, from the light, and behind sandbags, from the guard. */
export const CAR = { x: 73.2, z: -212.4, yaw: -1.46 },
  DARK = [
    { x: 69.9, z: -210.4 },
    { x: 95.4, z: -219 },
  ];
/** Walls of sandbags: x, z, yaw, bags long. At the checkpoint, on the way, and round the post. */
const BAGS: [number, number, number, number][] = [
  [96.5, -219.6, 1.5, 4],
  [95.5, -208.6, 1.62, 3],
  [139, -222.6, 1.45, 4],
  [206, -223.4, 1.5, 4],
  [229, -231.6, 1.35, 4],
  [245.4, -233.2, 1.45, 5],
  [259.6, -232.4, 1.45, 5],
  [250.6, -230.9, 0.02, 4],
];
const POLE = { x: 97.6, z: -219.4, yaw: -Math.PI / 2 + 0.05, l: 4.5 };
type Way = { x: number; z: number; wait?: number; yaw?: number }[];
const ROUNDS: Way[] = [
  /* he looks into the lane for a long time: the moment to pass behind him */ [
    { x: 109, z: -208, wait: 8 },
    { x: 104, z: -213.5, wait: 2 },
  ],
  [
    { x: 185, z: -224 },
    { x: 140, z: -219, wait: 4 },
    /* halfway back he looks behind him */ { x: 163, z: -222.6, wait: 2.5, yaw: 1.4 },
  ],
  [
    { x: 122, z: -251 },
    { x: 180, z: -255, wait: 5 },
  ],
  [
    { x: 246, z: -233.5 },
    { x: 277, z: -236.5, wait: 4 },
    { x: 262, z: -228, wait: 2, yaw: -1.4 },
  ],
  [{ x: 251, z: -235.3, yaw: -1.3 }],
  [
    { x: 240, z: -181 },
    { x: 212, z: -186, wait: 5 },
  ],
];
/** Where more of them come from when the bazaar wakes. */
const DOORS: [number, number][] = [
  [318, -240],
  [188, -224],
  [302, -243],
  [209, -196],
  [326, -243],
  [180, -223],
  [240, -272],
  [239, -203],
  [334, -241],
  [170, -221],
];
/** Riflemen on their rounds: the first burst goes past him, then they hit, and whoever runs on in their sight does not get far. They miss a man who is gone, and look for whoever got away for about half a minute. */
const ROAD: Partial<Rules> = { hunt: 28, miss: 6, most: 3, hit: 3.6, react: 0.6, giveUp: false },
  /** the longer he stays in their eyes the surer they are, from so many seconds on: whoever gets behind a wall at once is only grazed */ HEAT: [number, Partial<Rules>][] = [
    [0, { harm: 0.25, gap: 0.8 }],
    [3, { harm: 0.55, gap: 0.5 }],
    [6, { harm: 0.95, gap: 0.35 }],
  ],
  /** metres within which everybody hears an alarm */ HEARD = 85,
  /** so long, and within so many metres, they stand and shoot before they look for cover */ STAND = { secs: 6, r: 2.5 };
/** One night in the bazaar: all that sounds, shines and shoots, from the first step to the last. */
export class Night {
  noise: Noise;
  squad: Squad;
  lights: Lights;
  rifle: Rifle;
  orders: Orders;
  glow: Glow;
  /** more light, drawn each frame */ more: ((l: Glow) => void)[] = [];
  /** wounds stay tonight */ mend: Mend;
  hud: Hud;
  truck: GunTruck | null = null;
  bottle: Bottle | null = null;
  mate: Person | null = null;
  roof: V3 | null = null;
  /** seconds until the gun truck, null while nobody has called it */ clock: number | null = null;
  private held = false;
  private told = new Set<string>();
  fight = false;
  private dropped = false;
  time = 0;
  onTruck: () => void = () => {};
  busy = false;
  /** what found him last, and who hit him last */ how: 'light' | 'man' | null = null;
  struck: 'truck' | 'man' | null = null;
  private howT = -99;
  private rules: Partial<Rules> = { ...ROAD, ...HEAT[0][1] };
  private heat = { t: 0, i: 0 };
  /** men who have nothing to do until somebody calls */ idle = new Set<Man>();
  private stood: { q: Man; till: number }[] = [];
  /** where he was set down; null: he has set off */ private from: { x: number; z: number } | null = { x: 1e9, z: 0 };
  constructor(
    public m: Run,
    public keep: Keep,
  ) {
    const g = m.g;
    again(keep, m.check);
    this.noise = new Noise(g);
    combat(g).calm(4);
    this.squad = new Squad(m, this.noise, this.rules);
    this.squad.doors = DOORS;
    this.lights = new Lights(m);
    this.glow = new Glow(g);
    g.scene.add(this.glow.mesh);
    g.engine.adopt(this.glow.mesh);
    this.hud = new Hud(g);
    this.mend = new Mend(m, { ...CARE, start: keep.cloth ?? 0 });
    this.rifle = new Rifle(g, () => this.shot(g.player.position));
    this.orders = new Orders(m, this.squad, this.lights, () => this.roof);
    this.time = keep.t ?? 0;
    this.rifle.shots = keep.shots ?? 0;
    this.rifle.hits = keep.hits ?? 0;
    this.bags();
    this.squad.reach = (q) => (this.sees(q.pos) ? 160 : 24);
    this.squad.onRaise = (p, _by, seen) => this.raised(p, seen);
    this.squad.onFallen = (q) => {
      const i = q.no;
      if (i >= 0) this.keep.down = [...new Set([...(this.keep.down ?? []), i])];
    };
    this.lights.onFound = (h, p, twice) => this.found(h, p, twice);
    this.lights.onCut = (h, shot) => {
      this.keep.cut = [...(this.keep.cut ?? []), h.p.id];
      const [t, s] = shot ? NOTE.shotOut(h.p.name) : NOTE.dark(h.p.name, 3 - this.lights.live.length);
      g.ui.toast(t, s);
    };
    m.on('npc:hit', ({ npc }) => {
      const q = this.squad.men.find((o) => o.n === npc);
      if (q && !q.down && !q.mute && !this.rifle.out) this.squad.raise(g.player.position, q);
    });
    m.on('combat:hurt', ({ who, by }) => {
      if (who.id === 'player' && by) this.struck = by === this.truck ? 'truck' : 'man';
    });
    m.each((dt) => this.update(dt), true);
    g.input.use = 'gun';
    g.sky.nightFill = 0.9;
    m.after(() => {
      g.sky.nightFill = 0;
      this.rifle.drop();
      combat(g).guns.free = true;
      this.noise.clear();
      this.glow.mesh.removeFromParent();
      this.glow.mesh.geometry.dispose();
      this.hud.remove();
      if (g.input.use === 'gun') g.input.use = '';
      g.ui.timer(null);
      g.ui.meter(null);
      const f = this.shops();
      if (f) {
        for (const q of f.list) q.held = false;
        f.free = false;
        f.now();
      }
    });
  }
  /** The bazaar has gone home: its shutters are down. Free roaming opens them all a moment after it ends, so this looks again. */
  private homes() {
    const f = this.shops();
    if (!f || f.free) return;
    f.free = true;
    f.now();
    if (this.door) this.door.held = true;
  }
  private door: Front | null = null;
  private shops() {
    return ((this.m.g.npcs as unknown as { ambient?: { folk?: { fronts?: Fronts | null } } }).ambient?.folk?.fronts ?? null) as Fronts | null;
  }
  sees(p: { x: number; z: number }) {
    return !!this.roof && flat(p, this.roof) < SEES;
  }
  once(k: string, f: () => void) {
    if (this.told.has(k)) return;
    this.told.add(k);
    f();
  }
  sounds() {
    const m = this.m,
      g = m.g,
      at = (x: number, z: number, y = 1) => V(x, g.world.heightAt(x, z) + y, z);
    const F = this.shops();
    let f: Front | null = null,
      d = 30;
    for (const q of F?.list ?? []) {
      const l = Math.hypot(q.u.x - 34, q.u.z + 206);
      if (l < d) {
        d = l;
        f = q;
      }
    }
    const sp = f ? at(f.u.x + (f.u.ax * f.u.w) / 2, f.u.z + (f.u.az * f.u.w) / 2) : at(34, -206);
    this.door = f;
    if (f) f.held = true;
    let up = false;
    this.noise.add(
      {
        id: 'shutter',
        name: SOUNDS.shutter,
        at: sp,
        r: 30,
        round: 11,
        spans: [[0, 3.4]],
        on: (k) => {
          if (k === 'begin') {
            up = !up;
            if (f && F) F.shut(f, up);
            else g.audio.play('shutter_roll', { pos: sp });
            g.audio.play('shutter_roll', { pos: sp, vol: 0.8, rate: 0.94 });
          }
        },
      },
      6,
    );
    let loop: { set(o: { vol?: number }): void; stop(fade?: number): void } | null = null;
    const gen = at(125.7, -214.3, 0.4),
      set = generator();
    set.position.copy(gen).setY(g.world.floorAt(gen.x, gen.z));
    set.rotation.y = Math.PI + 0.25;
    g.scene.add(set);
    g.engine.adopt(set);
    m.after(() => {
      loop?.stop(0.1);
      set.removeFromParent();
    });
    this.shake = (t) => {
      const y = loop ? Math.sin(t * 97) * 0.0035 : 0;
      set.rotation.z = y;
      set.rotation.x = y * 0.7;
    };
    this.noise.add(
      {
        id: 'generator',
        name: SOUNDS.generator,
        at: gen,
        r: 52,
        round: 26,
        spans: [[0, 15]],
        on: (k) => {
          if (k === 'begin') {
            g.audio.play('starter', { pos: gen, vol: 0.7 });
            loop?.stop(0.1);
            loop = g.audio.loop('generator', { pos: gen, vol: 1, ref: 12 });
          }
          if (k === 'end') {
            loop?.stop(0.7);
            loop = null;
          }
        },
      },
      20,
    );
    const seat = spot(g, 'tinsmith_seat'),
      tin = V(seat.x, seat.y + 0.5, seat.z),
      blows = [0.4, 1.9, 3.4, 4.9, 6.4, 7.9, 9.4];
    const h = this.noise.add(
      {
        id: 'hammer',
        name: SOUNDS.hammer,
        at: tin,
        r: 66,
        round: 14,
        spans: [[0, 10]],
        blows,
        on: (k) => {
          if (k === 'blow') g.audio.play('tin_blow', { pos: tin });
        },
      },
      9,
    );
    this.smith(seat, h);
  }
  /** The generator trembles while it runs. */ private shake: (t: number) => void = () => {};
  private smith(s: { x: number; y: number; z: number; yaw: number }, h: Source) {
    const m = this.m,
      g = m.g,
      n = m.person('smith', 'man_c', 'The tinsmith', s, { look: 2 }) as unknown as Person;
    void n.play('sit_ground', { loop: true });
    n.floor = s.y;
    const M = mats(),
      hm = new THREE.Group(),
      pot = new THREE.Group();
    mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.3, 8), M.wood, 0, 0.08, 0, hm);
    mesh(new THREE.BoxGeometry(0.045, 0.045, 0.12), M.dark, 0, 0.22, 0.01, hm);
    mesh(
      new THREE.LatheGeometry(
        [
          [0.001, 0],
          [0.13, 0.005],
          [0.16, 0.06],
          [0.155, 0.17],
          [0.12, 0.22],
          [0.11, 0.24],
        ].map(([a, b]) => new THREE.Vector2(a, b)),
        22,
      ),
      M.steel,
      0,
      0,
      0,
      pot,
    );
    pot.position.set(0.02, 0.1, 0.5);
    pot.rotation.set(0.25, 0, -1.1);
    n.root.add(hm, pot);
    g.engine.adopt(hm);
    g.engine.adopt(pot);
    m.after(() => {
      hm.removeFromParent();
      pot.removeFromParent();
    });
    n.act = (r: Rig) => {
      const on = h.sounding || h.next < 0.7,
        b = on ? Math.min(1, Math.min(Math.abs(h.beat), 0.55) / 0.4) : 0.3,
        u = b * b * (3 - 2 * b);
      r.palms[1].p.set(-0.06 - u * 0.08, 0.4 + u * 0.32, 0.31 - u * 0.07);
      hm.position.copy(r.palms[1].p);
      hm.rotation.set(1.5 - u * 1.2, 0, 0);
      r.palms[1].f.set(0.35, 0.25 + u * 0.4, 0.85).normalize();
      r.palms[1].n.set(0.9, -0.2, -0.2).normalize();
      r.palms[1].dir = 1;
      r.palms[1].grip = 0.95;
      r.palms[1].w = 1;
      r.palms[0].p.set(0.17, 0.3, 0.42);
      r.palms[0].f.set(-0.4, -0.2, 0.9).normalize();
      r.palms[0].n.set(-0.6, -0.7, 0).normalize();
      r.palms[0].dir = 1;
      r.palms[0].grip = 0.4;
      r.palms[0].w = 1;
      r.bend = 0.2;
    };
  }
  private bags() {
    const m = this.m,
      g = m.g,
      put = (o: THREE.Object3D, x: number, z: number, yaw: number) => {
        o.position.set(x, g.world.floorAt(x, z), z);
        o.rotation.y = yaw;
        g.scene.add(o);
        g.engine.adopt(o);
        m.after(() => o.removeFromParent());
        return o;
      };
    const wall = (x: number, y: number, z: number, hx: number, hy: number, hz: number, yaw: number) => {
      const c = g.physics.staticBox(x, y, z, hx, hy, hz, yaw);
      m.after(() => g.physics.world.removeCollider(c, false));
    };
    for (const [x, z, yaw, n] of BAGS) {
      const o = put(sandbags(n), x, z, yaw);
      wall(x, o.position.y + 0.44, z, n * 0.25, 0.46, 0.2, yaw);
    }
    const { x, z, yaw, l } = POLE,
      o = put(barrier(l), x, z, yaw),
      X = x + (Math.cos(yaw) * l) / 2,
      Z = z - (Math.sin(yaw) * l) / 2;
    wall(x, o.position.y + 0.43, z, 0.28, 0.43, 0.28, 0);
    wall(X, o.position.y + 1.0, Z, l / 2, 0.14, 0.05, yaw);
  }
  trucks() {
    this.m.car('dark', 'corolla', { ...CAR, y: this.m.g.world.heightAt(CAR.x, CAR.z) }, { locked: true });
    for (const p of SITES) this.lights.add(p, !!this.keep.cut?.includes(p.id));
  }
  /** `free`: nobody stands near this place, he has just come back to a checkpoint there. */
  guards(free?: { x: number; z: number }) {
    ROUNDS.forEach((w, i) => {
      if (this.keep.down?.includes(i)) return;
      /* he begins his round at its far end */ const far = free ? w.reduce((b, q, k) => (flat(q, free) > flat(w[b], free) ? k : b), 0) : 0,
        r = [...w.slice(far), ...w.slice(0, far)];
      if (free && flat(r[0], free) < 16) return;
      const { model, look } = rank('soldier', i),
        k = new Man(this.squad, model as 'looter_a', look, r);
      k.no = i;
      this.squad.men.push(k);
    });
    hardy(this.m, this.squad.men, this.m.tries > 1);
  }
  lookout(p: V3, yaw: number) {
    const m = this.m,
      g = m.g;
    this.roof = p.clone();
    this.firm = false;
    const n = (this.mate = this.friend('mate', { x: p.x, y: p.y, z: p.z, yaw }));
    n.floor = p.y;
    void n.play('sit_ground', { loop: true });
    this.hud.orders = true;
    g.ui.mark({ id: 'mate', pos: () => p, kind: 'place', label: [MATE.name, MATE.dari], near: 60 });
    m.after(() => g.ui.unmark('mate'));
    return n;
  }
  friend(id: 'mate', s: { x: number; y: number; z: number; yaw: number }) {
    return this.m.person(id, MATE.model, MATE.name, s, { look: MATE.look }) as unknown as Person;
  }
  /** A roof far away gets its floor only when its walls are near. */
  private firm = true;
  private settle() {
    const p = this.roof,
      n = this.mate;
    if (this.firm || !p || !n || n.gone) return;
    const y = this.m.g.physics.groundY(p.x, p.y + 1.6, p.z, 2.4);
    if (y === null) return;
    this.firm = true;
    p.y = y;
    n.floor = y;
    n.position.y = y;
  }
  /** They know it now: the gun truck starts, or it comes sooner. */
  call(less: number) {
    if (this.truck) return;
    if (this.clock === null) {
      this.clock = 180;
      this.m.g.audio.play('line_ring', { vol: 0.5 });
      this.m.g.ui.toast(...NOTE.coming);
    } else this.clock = Math.max(4, this.clock - less);
  }
  private rang = -99;
  private found(h: Light, p: V3, twice: boolean) {
    if (this.from) return;
    const g = this.m.g;
    this.how = 'light';
    this.howT = g.time;
    this.squad.saw(p);
    if (this.fight) return;
    /* they know anyway */ g.audio.play('ui_fail', { vol: 0.35 });
    this.squad.raise(p, null, HEARD);
    const n = Math.min(2, this.squad.alive.filter((q) => flat(q.pos, p) < HEARD).length);
    if (twice) {
      if (g.time - this.rang < 20) return;
      this.rang = g.time;
      this.call(25);
      g.ui.toast(...NOTE.known(h.p.name));
    } else g.ui.toast(...NOTE.found(h.p.name, n));
  }
  private raised(p: V3, seen: boolean) {
    const g = this.m.g;
    /* a light brings the men: it was the light */ if (seen && g.time - this.howT > 6) this.how = 'man';
    this.squad.saw(p);
    if (this.fight) return;
    this.alarm(p);
    g.audio.music('chase');
    this.call(20);
    if (seen) this.once('seen', () => g.ui.toast(...NOTE.seen));
  }
  /** Everybody within hearing takes up his rifle, and those who are near shoot from where they stand. */
  private alarm(p: V3) {
    for (const q of this.squad.alive) {
      const d = flat(q.pos, p);
      if (d > HEARD) continue;
      if (this.idle.delete(q)) q.s.rest(false);
      q.head?.wake(0.1 + Math.random() * 0.4);
      if (d > 50) continue;
      q.s.post = { x: q.pos.x, z: q.pos.z, r: STAND.r };
      this.stood.push({ q, till: this.m.g.time + STAND.secs });
    }
  }
  private loose() {
    const now = this.m.g.time;
    this.stood = this.stood.filter((o) => {
      if (o.till > now && !this.fight) return true;
      o.q.s.post = null;
      return false;
    });
  }
  private warm(dt: number) {
    const h = this.heat;
    if (this.fight) return;
    h.t = this.squad.angry && this.squad.alive.some((q) => q.sees) ? Math.min(9, h.t + dt) : Math.max(0, h.t - dt);
    const i = HEAT.reduce((b, [t], k) => (h.t >= t ? k : b), 0);
    if (i === h.i) return;
    h.i = i;
    Object.assign(this.rules, HEAT[i][1]);
    this.squad.rule();
  }
  private mark() {
    const k = this.keep,
      step = this.m.check;
    if (k.was?.step === step) return;
    k.was = { step, down: [...(k.down ?? [])], cut: [...(k.cut ?? [])], cloth: this.mend.count, unread: k.unread };
  }
  /** Set down at a checkpoint nobody finds him until he sets off. */
  private peace() {
    const p = this.m.g.player.position,
      a = this.from;
    if (!a || this.fight) return;
    const d = flat(p, a);
    if (d > 6) this.from = { x: p.x, z: p.z };
    else if (d > 2 || this.rifle.shots > (this.keep.shots ?? 0)) return void (this.from = null);
    combat(this.m.g).calm(0.3);
  }
  private shot(p: V3) {
    this.keep.shots = this.rifle.shots;
    this.keep.hits = this.rifle.hits;
    this.lights.turn(p, 170, 9);
    this.noise.knock(30);
  }
  /** Which of the two dark places is next, is he in it, and is this the moment to go on, also for somebody who creeps and thinks a little first? */
  dark = { i: 0, at: false, open: false };
  private hide() {
    const p = this.m.g.player.position,
      d = this.dark,
      h = this.lights.list[0],
      q = this.squad.men.find((o) => o.no === 0);
    const i = h && !h.cut && p.x < 79 ? 0 : q && !q.down && p.x < 104 ? 1 : 2;
    if (i > d.i || p.x < 66) d.i = i;
    d.at = d.i < 2 && flat(p, DARK[d.i]) < 2.2;
    d.open = d.at && (d.i ? q!.free(DARK[1], { x: 108, z: -221 }) : h.now({ x: 75.5, z: -212.3 }, { x: 88, z: -216.5 }));
  }
  /** They all come: four men, and two more for every pickup that still runs. */
  wake(p: V3) {
    this.fight = this.lights.over = true;
    for (const k of Object.keys(this.rules)) delete this.rules[k as keyof Rules];
    const S = this.squad,
      all = 4 + 2 * this.lights.live.length,
      more = Math.max(0, all - S.alive.length),
      free = DOORS.map((d) => ({ x: d[0], z: d[1] })).filter((d) => flat(d, this.m.g.player.position) > 30);
    for (let i = 0; i < more; i++) {
      const d = free[i % free.length],
        late = i < Math.ceil(more / 2) ? 0 : 1;
      this.later.push({ t: late * 16 + i * 0.7, d });
    }
    S.rally(p);
    this.total = S.alive.length + more;
  }
  total = 0;
  private later: { t: number; d: { x: number; z: number } }[] = [];
  get left() {
    return this.squad.alive.length + this.later.length;
  }
  roll(from: [number, number] = [436, -262]) {
    if (this.truck) return this.truck;
    this.clock = null;
    const g = this.m.g;
    g.ui.timer(null);
    if (this.squad.knownT < 0) this.squad.saw(g.player.position);
    const t = (this.truck = new GunTruck(this.m, { from: { x: from[0], z: from[1] }, to: this.trap ?? stopFor(g, this.squad.known), known: this.squad.known }));
    g.audio.play('horn_truck', { pos: t.car.position });
    this.onTruck();
    return t;
  }
  /** Where the gun truck will stop: fixed when he takes the bottle, so that he can set his trap. */
  trap: { x: number; z: number } | null = null;
  private plan() {
    const g = this.m.g,
      p = (this.trap = stopFor(g, this.squad.known)),
      at = V(p.x, g.world.floorAt(p.x, p.z), p.z);
    g.ui.mark({ id: 'trap', pos: () => at, kind: 'objective', label: DO.here, near: 200 });
    this.m.after(() => g.ui.unmark('trap'));
    g.ui.toast(...NOTE.trap);
  }
  dismiss(now = false) {
    const t = this.truck;
    this.lost = 0;
    if (now) this.clock = null;
    if (!t || t.fate) return;
    this.truck = null;
    t.leave(now);
  }
  private lost = 0;
  async gas() {
    const m = this.m,
      g = m.g,
      s = spot(g, 'bolani_stall'),
      o = await g.assets.instance('props/gas_bottle.glb');
    if (m.over) return;
    const x = s.x + Math.sin(s.yaw) * 1.6 + Math.cos(s.yaw) * 1.7,
      z = s.z + Math.cos(s.yaw) * 1.6 - Math.sin(s.yaw) * 1.7;
    const b = (this.bottle = new Bottle(m, o ?? new THREE.Group(), V(x, g.world.floorAt(x, z, s.y + 0.8), z)));
    g.interact.add({ id: 'bottle-put', pos: () => g.player.position, r: 3, label: DO.put, priority: 1, enabled: () => b.held, run: () => b.put() });
    m.after(() => g.interact.remove('bottle-put'));
    return b;
  }
  update(dt: number) {
    const m = this.m,
      g = m.g,
      P = g.player;
    if (!dt) return;
    const scene = P.state === 'scripted' || this.busy,
      free = P.state === 'foot' && !scene && !g.ui.blocking;
    this.homes();
    this.settle();
    this.loose();
    this.peace();
    this.warm(dt);
    this.shake(g.time);
    if (!scene) this.time += dt;
    this.keep.t = this.time;
    if ((this.keep.cloth = this.mend.count)) this.keep.had = true;
    this.mark();
    this.noise.update(dt);
    if (this.bottle) {
      this.bottle.update();
      if (this.bottle.held !== this.held) {
        this.held = this.bottle.held;
        this.rifle.sling(this.held);
        if (this.held && this.fight && !this.truck && !this.trap) this.plan();
      }
    }
    const guns = combat(g).guns;
    if (this.rifle.out) guns.free = !this.busy;
    else if (free) g.input.use = 'gun';
    if (this.truck) this.truck.still = scene;
    this.orders.update(dt, free);
    if (!scene) {
      this.lights.update(dt);
      this.squad.lit = this.lights.lit;
      this.squad.update(dt);
      this.hide();
      if (this.clock !== null) {
        if ((this.clock -= dt) <= 0) this.roll();
        else g.ui.timer(this.clock);
      }
      if (this.truck && !this.fight && !this.truck.fate) {
        this.lost = this.truck.sees || this.squad.angry || this.truck.mode === 'come' ? 0 : this.lost + dt;
        if (this.lost > 30) {
          this.dismiss();
          g.ui.toast(...NOTE.leaves);
        }
      }
      for (const l of this.later) l.t -= dt;
      for (const l of this.later.filter((q) => q.t <= 0)) {
        this.later.splice(this.later.indexOf(l), 1);
        this.squad.add([l.d]);
      }
    }
    if (!this.fight) {
      const e = this.lights.ear,
        s = this.squad.sus;
      if (this.squad.angry && !this.dropped) this.dropped = true;
      if (this.dropped && !this.squad.angry && P.state !== 'dead') {
        this.dropped = false;
        g.audio.music('tense');
        g.ui.toast(NOTE.lost, this.clock !== null ? NOTE.still : undefined);
      }
      g.ui.meter(e && e.ear > 0.05 ? e.p.name : s > 0.05 ? NOTE.sees : null, Math.max(e?.ear ?? 0, s), 1);
    }
    this.draw();
    this.hud.update(dt, {
      rifle: this.rifle,
      orders: this.orders,
      noise: this.noise,
      lights: this.lights,
      fight: this.fight,
      clear: this.sees(P.position),
      busy: scene || P.state === 'dead',
    });
  }
  private draw() {
    const l = this.glow,
      g = this.m.g,
      P = g.player;
    l.begin();
    for (const f of this.more) f(l);
    if (P.state !== 'scripted' && !this.busy) {
      const n = this.noise,
        r = n.ring;
      /* in the fight they know where he is: no rings */ if (!this.fight) {
        if (r > 0.3 && P.state === 'foot')
          l.ring(P.position.x, P.position.z, r, Math.min(0.9, 0.22 + r * 0.045), n.cover ? TONES.safe : TONES.mine, n.cover ? 0.9 : 0.8, P.position.y);
        for (const s of n.sources) {
          const d = flat(s.plan.at, P.position);
          if (d > s.plan.r + 45) continue;
          const on = s.sounding,
            b = s.plan.blows ? Math.max(0, 1 - Math.abs(s.beat) * 2.4) : 0.4;
          l.ring(s.plan.at.x, s.plan.at.z, s.plan.r, 0.45, TONES.noise, on ? 0.45 + b * 0.45 : 0.12);
        }
      }
      this.lights.draw(l);
      this.orders.draw(l);
      if (this.trap && this.bottle && !this.bottle.gone && !this.truck?.fate) l.ring(this.trap.x, this.trap.z, BANG * 0.7, 0.8, TONES.heard, 0.8);
    }
    this.squad.draw(l);
    l.end();
  }
}
