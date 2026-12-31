import * as THREE from 'three';
import type { Person } from '../../actors/person';
import { combat } from '../../combat';
import type { Rules } from '../../combat/mind';
import { GunTruck } from '../../combat/truck';
import { rank } from '../../actors/people';
import type { Fronts } from '../../world/town/fronts';
import { spot } from '../kit';
import type { Run } from '../run';
import { Glow, TONES } from './glow';
import { Man, Squad } from './guards';
import { Hud } from './hud';
import { Lights, type Light, type Site } from './lights';
import { flat, Noise, V } from './noise';
import { Orders, type Order } from './orders';
import { hardy } from './pieces/hardy';
import { care, type Mend } from './pieces/mend';
import { barrier, generator, sandbags } from './props';
import { Rifle } from './rifle';
import { BANG, Bottle, stopFor } from './trap';
import { HALF } from './missions/02_latif/place';
import { DO, LIGHTS, NOTE, SOUNDS } from './missions/02_latif/words';
import { bench } from './missions/02_latif/way_bench';
import type { Law } from './missions/02_latif/voices';
import { homes } from './missions/02_latif/way_homes';
import { signs } from './missions/02_latif/way_signs';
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
  /** the lines of a talk he has overheard: a loss doesn't bring them back */ heard?: string[];
}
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
/** Walls of sandbags: x, z, yaw, bags long. At the checkpoint and on the way; those of the post belong to its cover. */
const BAGS: [number, number, number, number][] = [
  [96.5, -219.6, 1.5, 4],
  [95.5, -208.6, 1.62, 3],
  [139, -222.6, 1.45, 4],
  [206, -223.4, 1.5, 4],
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
    { x: 145, z: -220, wait: 4 },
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
/** Those of them who talk at the corner before the post, by their number, and the last line of it. */
const CORNER = [3, 4],
  LAST = '4.13';
const ASIDE = { x: 272, z: -237, yaw: 1.5 };
/** Two men at each of the far pickups: x, z, yaw. They talk and see nothing until somebody calls; when its cable is out they go home. */
const PAIRS: [lamp: string, x: number, z: number, yaw: number][] = [
  ['light2', 240.7, -265.6, 0.9],
  ['light2', 241.8, -264.7, -2.2],
  ['light3', 288.2, -242.6, 0.9],
  ['light3', 289.3, -241.7, -2.2],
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
/** Riflemen on their rounds: the first burst goes past him, then they hit, and whoever runs on in their sight does not get far. They miss a man who is gone, and look for whoever got away for about half a minute in all. */
const ROAD: Partial<Rules> = { sight: 13, hunt: 11, miss: 12, most: 3, react: 1, giveUp: false },
  /** the longer he stays in their eyes the surer they are, from so many seconds of running on: whoever gets behind a wall at once is only grazed */ HEAT: [
    number,
    Partial<Rules>,
  ][] = [
    [0, { hit: 1.8, harm: 0.2, gap: 1 }],
    [2.5, { hit: 3.6, harm: 0.6, gap: 0.5 }],
    [4.8, { hit: 3.6, harm: 1, gap: 0.35 }],
  ],
  /** on the long road behind the checkpoint, who has only run on past them for so many seconds, in sight or not: they have his pace now */ LONG = 6,
  PACED: Partial<Rules> = { hit: 6, harm: 1.2, gap: 0.3 },
  /** s after a light has found him in which he can still creep out of it before they all come */ GRACE = 9,
  /** metres within which everybody hears an alarm */ HEARD = 85,
  /** so long, and within so many metres, they stand and shoot before they look for cover */ STAND = { secs: 6, r: 2.5 };
/** A guard this near goes to look at what a light has found, and is in the fight at the post from its first moment, as in fight.ts. */
const NEAR = 45;
/** within so many metres of him somebody could hear steps, and the screen says what hides them */
const CLOSE = 32;
/** Over the arches before the checkpoint, on the very edge of the roof: from the street behind the car, from the sandbags and from the generator one sees his whole arm against the sky. */
const EDGE = V(80, 12.42, -209.7);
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
  /** two who stand before a window on the road with their backs to it, and two at the corner before the post: they talk (voices.ts) */ road: Man[] = [];
  corner: Man[] = [];
  private dropped = false;
  time = 0;
  onTruck: () => void = () => {};
  busy = false;
  /** what found him last, and who hit him last */ how: 'light' | 'man' | null = null;
  struck: 'truck' | 'man' | null = null;
  private howT = -99;
  private rules: Partial<Rules> = { ...ROAD, ...HEAT[0][1] };
  private heat = { t: 0, i: 0, ran: -9, far: 0 };
  /** men who have nothing to do until somebody calls, and their pickup */ idle = new Map<Man, string>();
  private stood: { q: Man; till: number }[] = [];
  /** where he was set down; null: he has set off */ private from: { x: number; z: number } | null = { x: 1e9, z: 0 };
  constructor(
    public m: Run,
    public keep: Keep,
  ) {
    const g = m.g;
    this.noise = new Noise(g);
    combat(g).calm(4);
    this.squad = new Squad(m, this.noise, this.rules);
    this.squad.doors = DOORS;
    this.lights = new Lights(m);
    this.glow = new Glow(g);
    g.scene.add(this.glow.mesh);
    g.engine.adopt(this.glow.mesh);
    this.hud = new Hud(g);
    this.mend = care(m);
    this.mend.least(Math.max(keep.cloth ?? 0, +!!keep.had));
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
      if (!shot && !this.fight) this.home(h.p.id);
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
  }
  shops() {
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
    if (F) this.window = homes(this, F, m.data.law as Law);
    bench(this);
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
  }
  /** Before the window on the road from which they hear the radio, one behind the other. */ private window: Way = [];
  /** The generator trembles while it runs. */ private shake: (t: number) => void = () => {};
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
  /** After a loss all of them are there again. `free`: nobody stands near this place, he has just come back to a checkpoint there. */
  guards(free?: { x: number; z: number }) {
    ROUNDS.forEach((round, i) => {
      if (this.keep.down?.includes(i)) return;
      const w = round.map((q) => ({ ...q })),
        talks = i === CORNER[0] && !this.keep.heard?.includes(LAST);
      /* he begins his round at its far end */ const far = free && !talks ? w.reduce((b, q, k) => (flat(q, free) > flat(w[b], free) ? k : b), 0) : 0,
        /* whose place is right there has gone down the road for a moment */ r =
          free && flat(w[far], free) < 16 ? [ASIDE] : [...w.slice(far), ...w.slice(0, far)];
      const { model, look } = rank('soldier', i),
        k = new Man(this.squad, model as 'looter_a', look, r);
      k.no = i;
      this.squad.men.push(k);
      if (CORNER.includes(i)) this.corner.push(k);
    });
    if (this.corner.length === 2 && flat(this.corner[0].pos, this.corner[1].pos) > 9) this.corner = [];
    this.pairs();
    this.two();
    hardy(this.m, this.squad.men, this.m.tries > 1);
  }
  private pairs() {
    PAIRS.forEach(([lamp, x, z, yaw], i) => {
      const no = ROUNDS.length + i;
      if (this.keep.down?.includes(no) || this.keep.cut?.includes(lamp)) return;
      const { model, look } = rank('soldier', no),
        k = new Man(this.squad, model as 'looter_a', look, [{ x, z, yaw }]);
      k.no = no;
      k.s.rest(true);
      void k.n.play(i % 2 ? 'talk_a' : 'idle', { loop: true });
      this.idle.set(k, lamp);
      this.squad.men.push(k);
    });
  }
  /** Two more on the road. The first one stares into the window with the radio, the second one at his back. */
  private two() {
    this.window.forEach((q, i) => {
      const no = ROUNDS.length + PAIRS.length + i;
      if (this.keep.down?.includes(no)) return;
      const { model, look } = rank('soldier', no),
        k = new Man(this.squad, model as 'looter_a', look, [{ ...q, wait: 2 }]);
      k.no = no;
      this.squad.men.push(k);
      this.road.push(k);
    });
  }
  /** Their pickup is dead: they go and look for somebody who can mend it, and don't come back tonight. */
  private home(lamp: string) {
    for (const [k, l] of this.idle) {
      if (l !== lamp || k.down) continue;
      this.idle.delete(k);
      const far = DOORS.reduce((b, d) => (flat(k.pos, { x: d[0], z: d[1] }) < flat(k.pos, { x: b[0], z: b[1] }) ? d : b));
      void k.n.play(null);
      void k.n.walkTo(far[0], far[1], { stop: 1 }).then(() => !k.down && !this.fight && k.s.resting && k.leave());
    }
  }
  lookout(p: V3, yaw: number) {
    const m = this.m,
      g = m.g;
    p.copy(EDGE);
    this.roof = p.clone();
    const n = (this.mate = this.friend('mate', { x: p.x, y: p.y, z: p.z, yaw }));
    n.floor = p.y;
    signs(this, n);
    this.hud.orders = true;
    if (m.step > 3) for (const o of ['dark', 'stone'] as const) this.explains(o);
    g.ui.mark({ id: 'mate', pos: () => p, kind: 'place', label: [MATE.name, MATE.dari], near: 60 });
    m.after(() => g.ui.unmark('mate'));
    return n;
  }
  /** From its lesson on, one of the two signs stands in the corner. */
  explains(o: Order) {
    this.hud.known.add(o);
  }
  friend(id: 'mate', s: { x: number; y: number; z: number; yaw: number }) {
    return this.m.person(id, MATE.model, MATE.name, s, { look: MATE.look }) as unknown as Person;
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
  private since = -99;
  private found(h: Light, p: V3, again: boolean) {
    if (this.from) return;
    const g = this.m.g;
    if (!again) this.since = g.time;
    /* one sweep that stays on him is not yet the second time */ const twice = again && g.time - this.since > GRACE;
    this.how = 'light';
    this.howT = g.time;
    this.squad.saw(p);
    if (this.fight) return;
    if (this.squad.angry) {
      /* they are after him already: only their own eyes keep them there */ h.ear = 0;
      return;
    }
    g.audio.play('ui_fail', { vol: 0.35 });
    /* the first time those who are near go and look, the second time they all know */ if (twice) this.squad.raise(p, null, HEARD);
    else {
      this.squad.rouse(p, NEAR);
      h.ear = 0;
    }
    const n = Math.min(2, this.squad.alive.filter((q) => flat(q.pos, p) < NEAR).length);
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
      if (this.idle.delete(q)) {
        q.s.rest(false);
        void q.n.play(null);
      }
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
    if (this.fight) {
      /* the post has its own rules */ for (const k of Object.keys(this.rules)) delete this.rules[k as keyof Rules];
      /* whoever still talks takes up his rifle; those who stand far off wait for their turn */ for (const k of this.idle.keys()) {
        void k.n.play(null);
        if (flat(k.pos, this.m.g.player.position) < NEAR) k.s.rest(false);
      }
      this.idle.clear();
      return;
    }
    const now = this.m.g.time;
    if (this.m.g.player.velocity.x > 2) h.ran = now;
    /* for one who runs on past them it goes fast and three of them aim at him; one who turns back or ducks has time to get away from a single gun */ const on =
        now - h.ran < 1.5,
      seen = this.squad.angry && this.squad.alive.some((q) => q.sees);
    h.t = !seen ? Math.max(0, h.t - dt * 3) : on ? Math.min(9, h.t + dt) : Math.min(h.t, HEAT[2][0]) + (h.t < HEAT[2][0] - 0.1 ? dt * 0.45 : -dt);
    h.far = on && this.squad.angry && this.m.g.player.position.x > HALF.x ? h.far + dt : 0;
    const i = h.far > LONG ? HEAT.length : HEAT.reduce((b, [t], k) => (h.t >= t ? k : b), 0),
      most = on ? ROAD.most : 1;
    if (i === h.i && most === this.rules.most) return;
    h.i = i;
    Object.assign(this.rules, HEAT[i]?.[1] ?? PACED, { most });
    this.squad['rule']();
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
  get left() {
    return this.squad.alive.length;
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
  /** Where the gun truck will stop, once the fight has said it. */
  trap: { x: number; z: number } | null = null;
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
    this.loose();
    this.peace();
    this.warm(dt);
    this.shake(g.time);
    if (!scene) this.time += dt;
    this.keep.t = this.time;
    if ((this.keep.cloth = this.mend.count)) this.keep.had = true;
    this.noise.update(dt);
    if (this.bottle) {
      this.bottle.update();
      if (this.bottle.held !== this.held) {
        this.held = this.bottle.held;
        this.rifle.sling(this.held);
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
      heard: this.squad.alive.some((q) => !q.s.resting && flat(q.pos, P.position) < CLOSE),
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
      /* in the fight they know where he is, and while something louder sounds nobody hears him */ if (!this.fight && !this.noise.cover) this.noise.draw(l);
      this.lights.draw(l);
      this.orders.draw(l);
      if (this.trap && this.bottle?.held && !this.truck?.fate) l.ring(this.trap.x, this.trap.z, BANG * 0.7, 0.8, TONES.heard, 0.8);
    }
    this.squad.draw(l);
    l.end();
  }
}
