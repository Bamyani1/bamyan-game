import * as THREE from 'three';
import { combat } from '../../../../combat';
import type { Pair } from '../../../../core/read';
import type { V3 } from '../../../../core/types';
import type { Run, Said } from '../../../run';
import type { Gorgak, Prey } from '../../../team/wolf';
import { Glow } from '../../glow';
import { Squad, type Man } from '../../guards';
import { Lights } from '../../lights';
import { flat, Noise } from '../../noise';
import { Orders } from '../../orders';
/** The old path up to Shahr-e Zuhak and the men on it. He has no rifle here: from behind, with a stone, or with Gorgak. */
export type P2 = [x: number, z: number];
/** The middle of the path as it was surveyed, never more than 0.6 m beside it (it is a dam, 4 m wide): fields, foot of the rock, tower (25), bend, gate (33), plateau. */
export const PATH: P2[] = [
  [14173.8, -662.4],
  [14150.8, -630.9],
  [14147.6, -624.2],
  [14147.2, -619.7],
  [14148.1, -615.3],
  [14154.5, -601.8],
  [14157, -593.2],
  [14158.2, -582.8],
  [14157.2, -576.9],
  [14152.5, -571.2],
  [14137.4, -564.6],
  [14132.9, -560.8],
  [14130.9, -556.7],
  [14130.3, -552.3],
  [14132.2, -531.4],
  [14130.7, -522.6],
  [14125.9, -517],
  [14105.8, -503.8],
  [14102.3, -499.1],
  [14104.1, -490.3],
  [14102.1, -477],
  [14103.5, -466.6],
  [14108.5, -455.7],
  [14115.9, -444.5],
  [14119.2, -437.8],
  [14120.4, -433.4],
  [14121.7, -417.1],
  [14132.1, -397.2],
  [14139.1, -369.6],
  [14137.9, -369.1],
  [14134.3, -371.9],
  [14124.6, -383.2],
  [14110.4, -387.5],
  [14103.2, -392.8],
  [14098.9, -398.9],
  [14091.2, -415.1],
  [14086.8, -419.1],
  [14075.5, -426.5],
  [14070.5, -432.1],
  [14057.1, -458.8],
  [14054.8, -460.6],
];
export const TOWER = { x: 14121, z: -424 },
  GATE = { x: 14101, z: -395 },
  DESK = { x: 14043.6, z: -464, yaw: 1.54 };
type Post = { x: number; z: number; wait?: number; yaw?: number };
/** The first three stand below the tower, the next two between tower and gate, the last one at the telephone. */
const POSTS: Post[][] = [
  [
    { x: 14111, z: -507, wait: 5 },
    { x: 14104, z: -491, wait: 3.5 },
  ],
  [
    { x: 14102, z: -476, wait: 4 },
    { x: 14115, z: -444, wait: 5 },
  ],
  [{ x: 14122.5, z: -416.5, yaw: 0.75 }],
  [
    { x: 14126.6, z: -407, wait: 4 },
    { x: 14132.4, z: -396.4 },
    { x: 14135, z: -385.6, wait: 5 },
    { x: 14132.4, z: -396.4 },
  ],
  [
    { x: 14119, z: -385, wait: 4 },
    { x: 14098, z: -400, wait: 5 },
  ],
  [{ x: DESK.x + 1.05, z: DESK.z + 0.05, yaw: -1.6 }],
];
/** Is the dam under the upper path there? */
export const dammed = (g: Run['g']) => g.world.floorAt(14134, -385) - g.world.heightAt(14134, -385) > 3;
const REST = 32,
  CALL = 42;
export class Ascent {
  squad: Squad;
  private noise: Noise;
  private glow: Glow;
  private orders: Orders;
  private lights: Lights;
  private calm = 0;
  private hp = 100;
  /** until Gorgak can go again */ rest = 0;
  sent = 0;
  phone: Man;
  on = true;
  onSeen: () => void = () => {};
  constructor(
    private m: Run,
    public wolf: Gorgak,
    /** the first posts that are still there */ from: number,
    private foes: Prey[],
    private line: (l: Said) => void,
    private breath: Said,
    private slip: Said,
    /** over the bar while somebody begins to notice him */ private sees: Pair,
  ) {
    const g = m.g;
    this.noise = new Noise(g);
    combat(g).calm(4);
    /* sand on the path: low, he comes within arm's reach */ const S = (this.squad = new Squad(m, this.noise, {
      most: 1,
      quiet: () => (g.player.crouching ? 0.5 : 1),
    }));
    S.gloom = 0.8;
    S.reach = () => 34;
    S.onRaise = (_p, _by, seen) => {
      g.audio.music('chase');
      if (seen) this.onSeen();
    };
    const posts = POSTS.filter((_, i) => i >= from && !(m.tries > 2 && (i === 1 || i === 4)));
    for (const p of posts) S.add(p);
    this.phone = S.men[S.men.length - 1];
    foes.length = 0;
    foes.push(...S.men.slice(0, -1).map((q) => q.n));
    wolf.o.onSeize = (f, p) => {
      const k = S.men.find((q) => q.n === f);
      if (!k || k.down) return;
      k.mute = true;
      S.quiet++;
      k.s.take({
        at: k.s.chest(new THREE.Vector3()),
        dir: new THREE.Vector3().subVectors(k.pos, p).setY(0).normalize(),
        zone: 'chest',
        bone: 'Spine2',
        damage: 999,
        power: 1.2,
        by: null,
      });
    };
    wolf.o.onNoise = (p, r) => {
      if (r < 40) S.rouse(p, r);
    };
    this.lights = new Lights(m);
    this.orders = new Orders(m, this.noise, S, this.lights, () => null);
    this.glow = new Glow(g);
    g.scene.add(this.glow.mesh);
    g.engine.adopt(this.glow.mesh);
    m.each((dt) => this.update(dt), true);
    m.after(() => this.end());
  }
  /** Nearest man who still stands, metres. */
  near(p: V3) {
    return Math.min(1e9, ...this.squad.alive.map((q) => flat(q.pos, p)));
  }
  /** The one Gorgak would go for now. */
  get prey() {
    const p = this.m.g.player.position;
    return (
      this.squad.alive
        .filter((q) => q !== this.phone && flat(q.pos, p) < CALL && Math.abs(q.pos.y - p.y) < 8 /* not up the rock */)
        .sort((a, b) => flat(a.pos, p) - flat(b.pos, p))[0] ?? null
    );
  }
  private send() {
    const q = this.prey;
    if (!q || this.wolf.gone) return;
    if (this.rest > 0) {
      this.line(this.breath);
      return;
    }
    this.rest = this.m.tries > 2 ? REST * 0.6 : REST;
    this.sent++;
    void this.m.g.player.play('point', { upper: true });
    void this.wolf.seize(q.n).then((ok) => {
      if (!ok) this.rest = Math.min(this.rest, 4);
      this.wolf.heel();
    });
  }
  private update(dt: number) {
    if (!dt || !this.on) return;
    const g = this.m.g,
      P = g.player,
      S = this.squad,
      O = this.orders,
      free = P.state === 'foot' && !g.ui.blocking;
    this.noise.update(dt);
    this.rest = Math.max(0, this.rest - dt);
    /* the two arm signs of the bazaar mean nothing here */ O.cool.noise = O.cool.dark = 99;
    if (free && g.input.pressed('Digit1')) this.send();
    O.update(dt, free);
    S.gloom = 0.8;
    if (g.ui.titled) combat(g).calm(0.5);
    S.update(dt);
    g.ui.meter(S.sus > 0.05 && !S.angry && free ? this.sees : null, S.sus, 1);
    this.raise();
    this.leap(dt);
    if (free) this.caught(dt);
    if (P.health < this.hp - 0.5) this.calm = 0;
    else this.calm += dt;
    if (this.calm > 4 && P.state !== 'dead' && P.health < P.maxHealth) P.heal(12 * dt);
    this.hp = P.health;
    if (this.calm > 8 && !S.angry && g.audio.mood === 'chase') g.audio.music('tense');
    const l = this.glow;
    l.begin();
    O.draw(l);
    S.draw(l);
    l.end();
  }
  /** The path is a dam up to eight metres high that loads later than the men do: whoever stands under it comes up onto it. */
  private raise() {
    const W = this.m.g.world;
    for (const { n } of this.squad.men) {
      const p = n.position,
        y = W.floorAt(p.x, p.z, p.y + 12);
      if (y - p.y > 1.2) p.y = y + 0.02;
    }
  }
  /** The nearest point of the path's middle, if it is within 6 m, and how far this place lies below it. */
  private beside(p: V3) {
    const W = this.m.g.world;
    let l = 6,
      dam = false,
      at: P2 | null = null;
    for (let i = 10; i < 32; i++) {
      const [ax, az] = PATH[i],
        [bx, bz] = PATH[i + 1],
        dx = bx - ax,
        dz = bz - az,
        t = Math.min(1, Math.max(0, ((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz))),
        x = ax + dx * t,
        z = az + dz * t,
        d = Math.hypot(p.x - x, p.z - z);
      if (d < l) {
        l = d;
        at = [x, z];
        dam = i > 24;
      }
    }
    return at && { x: at[0], z: at[1], low: W.floorAt(at[0], at[1]) - p.y, l, dam };
  }
  private fell = 0;
  private tried = 0;
  private foot = { x: 0, z: 0 };
  private helping = false;
  private lost = 0;
  /** Over the edge of the dam and on its steep side in the dark, he would not get up again: he comes back to the middle of the path. */
  private caught(dt: number) {
    const g = this.m.g,
      W = g.world,
      P = g.player,
      b = this.beside(P.position);
    this.fell = b && !this.helping && (b.low > 2.6 || (b.dam && b.l > 2.2 && b.low > 1.2)) ? this.fell + dt : 0;
    /* lower down he can stand at its foot, one to two and a half metres under the path: whoever pushes on there and stays on the same spot gets up too */ const p =
        P.position,
      i = g.input.move;
    if (!b || this.helping || b.low < 1 || flat(p, this.foot) > 3) {
      this.tried = 0;
      this.foot = { x: p.x, z: p.z };
    } else if (Math.hypot(i.x, i.y) > 0.4) this.tried += dt;
    if ((this.fell < 0.7 && this.tried < 4) || !b) return;
    this.helping = true;
    this.fell = this.tried = 0;
    void g.ui
      .fade(1, 0.3)
      .then(() => {
        if (this.on && P.state === 'foot') {
          P.teleport(b.x, b.z, P.yaw, W.floorAt(b.x, b.z));
          this.line(this.slip);
        }
        return g.ui.fade(0, 0.4);
      })
      .finally(() => {
        this.helping = false;
      });
  }
  /** Gorgak walks beside him, and there is no room for that on the dam: he leaps up again. */
  private leap(dt: number) {
    const p = this.wolf.position,
      b = this.beside(p);
    this.lost = b?.dam && b.low > 1.2 ? this.lost + dt : 0;
    if (this.lost < 0.4 || !b) return;
    this.lost = 0;
    p.set(b.x, this.m.g.world.floorAt(b.x, b.z), b.z);
  }
  /** Everybody is off the path. */
  clear() {
    this.on = false;
    this.foes.length = 0;
    for (const q of this.squad.men) {
      q.leave();
      this.m.people.delete(q.id);
    }
    combat(this.m.g).guns.clear();
    combat(this.m.g).drops.clear();
    this.end();
  }
  private ended = false;
  private end() {
    if (this.ended) return;
    this.ended = true;
    this.on = false;
    this.noise.clear();
    this.glow.mesh.removeFromParent();
    this.glow.mesh.geometry.dispose();
    this.m.g.ui.meter(null);
    this.wolf.o.onSeize = undefined;
    this.wolf.o.onNoise = undefined;
  }
}
