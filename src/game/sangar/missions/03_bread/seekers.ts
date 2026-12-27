import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import { rank } from '../../../../actors/people';
import type { Rig } from '../../../../actors/rig';
import type { Npc } from '../../../../core/types';
import { combat } from '../../../../combat';
import { lamp } from '../../../kit';
import type { Run } from '../../../run';
import { TONES, type Glow } from '../../glow';
import { SLUNG, worn } from '../../hold';
import { flat, V } from '../../noise';
import { rifle } from '../../props';
import { Sight } from '../../sight';
import { THEM } from '../../words';
import { net } from './props';
import { kneels, runs } from './work';
/** The men of the Dark Army who look for Gorgak in the fog, a lantern in the left hand, a rifle on the back and a net at the belt. */
type P2 = { x: number; z: number };
/** What the fog lets everybody see: metres. */
export interface Fog {
  sight: number;
}
/** `up`: he lifts the lantern and swings it round. `down`: he holds it to the ground. */
export interface Stop extends P2 {
  wait?: number;
  how?: 'up' | 'down';
}
/** search: lantern low, on his way. listen: he stands with the lantern up, then goes to look. found: he runs at Arman. */
export type State = 'search' | 'listen' | 'found';
const PACE = 1.05,
  /** to a noise */ GOES = 1.5,
  RUNS = 4.4,
  /** he stands and listens, then looks round where it came from, seconds */ HEARS = 1.3,
  LOOKS = 3.2,
  /** his steps are heard so far when he runs, metres */ STEPS = 20,
  /** daylight in the fog, 0..1; his lantern lights somebody up so far, metres; among the sheep he sees so little of what he would see */ DAWN = 0.6,
  LIGHTS = 7,
  WOOL = 0.15,
  /** from here on he comes to look, and needs at least so long to be sure, seconds */ HALF = 0.5,
  SURE = 1.5,
  GLOWS = 3,
  /** the palm of the lantern hand from his chest: on the ground, low, up */ HAND = [V(0.24, -0.74, 0.5), V(0.27, -0.4, 0.17), V(0.27, 0.3, 0.4)],
  FINGERS = [V(0, -0.9, 0.45), V(-0.1, -0.85, 0.5), V(-0.2, 0.75, 0.62)],
  PALM = [V(-0.75, -0.45, -0.4), V(-0.95, -0.25, -0.1), V(-0.45, -0.55, 0.7)],
  /** from his hand to the flame */ DROP = 0.33,
  FLAME = 0.14,
  BACK = worn('Spine2', new THREE.Matrix4()),
  FRONT = BACK.clone().invert(),
  NET = worn('Spine2', new THREE.Matrix4().makeRotationZ(0.12).setPosition(0.02, -0.34, -0.17));
const a = V(),
  b = V(),
  c = V(),
  tilt = new THREE.Euler();
const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x)),
  near = (dt: number, k: number) => 1 - Math.exp(-k * dt);
export class Seeker {
  readonly n: Person;
  readonly lantern = lamp(true);
  state: State = 'search';
  /** 0 .. 1: how nearly he has noticed Arman */ sus = 0;
  /** 1 as good eyes as the fog allows, 0 he sees nobody: for the one who has to pass by */ eyes = 1;
  /** he hears nothing, for scenes */ deaf = false;
  /** 0 out .. 1 burning */ flame = 1;
  /** what his right hand does meanwhile */ right: ((r: Rig, dt: number) => void) | null = null;
  private back = new THREE.Group();
  private off = new THREE.Matrix4();
  private way: Stop[] = [];
  private i = 0;
  private pace = PACE;
  private t = 0;
  private done: ((there: boolean) => void) | null = null;
  private heard: { at: THREE.Vector3; t: number; there: number; v: number } | null = null;
  private to: P2 | null = null;
  private lift = 0;
  private trod = 0;
  private high = false;
  private want = 0;
  private face = V();
  private ahead = V();
  private swing = 0;
  private spin = 0;
  private last = 0;
  private sight: Sight;
  private slip = 0;
  constructor(
    private m: Run,
    private all: Seekers,
    readonly i0: number,
    at: P2 & { yaw?: number },
  ) {
    const g = m.g,
      { model, look } = rank('soldier', i0),
      n = (this.n = m.person(
        'seeker' + i0,
        model,
        THEM.one,
        { x: at.x, z: at.z, y: g.world.floorAt(at.x, at.z), yaw: at.yaw ?? 0 },
        { look, health: 100 },
      ) as unknown as Person),
      back = this.back,
      gun = rifle(true),
      roll = net();
    this.sight = new Sight(g);
    n.foe = true;
    gun.applyMatrix4(SLUNG);
    roll.scale.setScalar(0.62);
    roll.updateMatrix();
    roll.applyMatrix4(NET);
    back.add(gun, roll);
    n.root.add(back, this.lantern);
    /* the glow in the fog is drawn by hand, it reaches further than the picture of a flame */ this.lantern.children.at(-1)!.visible = false;
    g.engine.adopt(n.root);
    n.held = { o: back, k: 'Spine2', off: this.off };
    n.act = (r, dt) => this.arm(r, dt);
    n.brain = (dt) => this.think(dt);
  }
  get pos() {
    return this.n.position;
  }
  /** Where the flame is, in the world. */
  light(out: THREE.Vector3) {
    return this.lantern.localToWorld(out.set(0, FLAME, 0));
  }
  /** From point to point; true when he is there, false when he was sent elsewhere. A noise only holds him up. */
  walk(points: Stop[], o: { pace?: number } = {}) {
    this.done?.(false);
    this.way = points;
    this.i = this.t = 0;
    this.to = null;
    this.pace = o.pace ?? PACE;
    return new Promise<boolean>((f) => (this.done = f));
  }
  /** He stands, turned to this place, and holds the lantern up to it; null: he goes on. */
  look(at: P2 | null) {
    this.to = at;
  }
  stand() {
    this.done?.(false);
    this.done = null;
    this.way = [];
  }
  /** He has heard something there. */
  hear(at: P2, v = GOES) {
    if (this.state === 'found' || this.deaf || !this.up) return false;
    if (this.heard && flat(this.heard.at, at) < 3) {
      this.heard.at.set(at.x, 0, at.z);
      return true;
    }
    /* already on his way: he turns there without standing still again */ this.heard = { at: V(at.x, 0, at.z), t: this.heard ? HEARS : 0, there: 0, v };
    this.state = 'listen';
    return true;
  }
  /** Whatever he has heard or seen no longer matters to him. */
  forget() {
    if (this.state !== 'found') this.state = 'search';
    this.heard = this.to = null;
    this.sus = 0;
  }
  find() {
    if (this.state === 'found' || !this.up) return;
    this.state = 'found';
    this.sus = 1;
    this.heard = this.to = null;
  }
  get up() {
    return !this.n.gone && !this.n.down && !this.n.caught;
  }
  remove() {
    this.done?.(false);
    this.done = null;
    this.m.people.delete(this.n.id);
    this.n.remove();
  }
  /** Where he goes and looks; called by his body in each step. */
  private think(dt: number) {
    const n = this.n,
      p = n.position,
      P = this.m.g.player.position;
    let face: P2 | null = null,
      want = 0;
    this.t += dt;
    if (this.state === 'found') {
      want = 1;
      face = P;
      if (flat(p, P) > 1.35) this.go(P, RUNS, dt);
    } else if (this.heard) {
      const h = this.heard;
      h.t += dt;
      want = 1;
      if (h.t < HEARS) face = h.at;
      else if (!h.there && flat(p, h.at) > 1.6 && h.t < 16) this.go(h.at, h.v, dt);
      else if ((h.there += dt) < LOOKS) face = this.round(Math.atan2(h.at.x - p.x, h.at.z - p.z), h.there);
      else {
        this.heard = null;
        this.state = 'search';
      }
    } else if (this.to) {
      want = 1;
      face = this.to;
    } else {
      const q = this.way[this.i];
      if (q && flat(p, q) > 0.7) {
        this.go(q, this.pace, dt);
        this.t = 0;
      } else if (q && this.t < (q.wait ?? 0)) {
        want = q.how === 'down' ? -1 : 1;
        const on = this.way[this.i + 1];
        face = q.how === 'down' ? null : this.round(on ? Math.atan2(on.x - p.x, on.z - p.z) : n.yaw, this.t);
      } else if (q && ++this.i >= this.way.length) {
        this.done?.(true);
        this.done = null;
      }
    }
    this.want = want;
    if (face) this.face.set(face.x, p.y, face.z);
    n.faceTo(face ? this.face : null);
    /* his eyes stay with the light, never with Arman of themselves */ const y = face ? Math.atan2(face.x - p.x, face.z - p.z) : n.yaw,
      far = want < 0 ? 0.8 : 6;
    n.look =
      this.state === 'found'
        ? this.ahead.set(P.x, P.y + 1.4, P.z)
        : this.ahead.set(p.x + Math.sin(y) * far, p.y + (want < 0 ? -1.4 : 0.6), p.z + Math.cos(y) * far);
    this.sees(dt);
  }
  private turn = 0;
  /** To and fro round a direction. */
  private round(yaw: number, t: number): P2 {
    if (t < 0.05) this.turn = yaw;
    const y = this.turn + 0.95 * Math.sin(t * 1.9),
      p = this.pos;
    return b.set(p.x + Math.sin(y) * 4, p.y, p.z + Math.cos(y) * 4);
  }
  private go(q: P2, v: number, dt: number) {
    const n = this.n,
      p = n.position;
    this.slip -= dt;
    if (n.stuck > 1.2) {
      n.stuck = 0;
      this.slip = 0.9;
    }
    const y = Math.atan2(q.x - p.x, q.z - p.z) + (this.slip > 0 ? 1.2 : 0),
      d = Math.min(3, Math.max(0.3, flat(p, q)));
    n.tx = p.x + Math.sin(y) * d;
    n.tz = p.z + Math.cos(y) * d;
    n.ts = v;
  }
  /** The same eyes as everybody's in Sangar (sight.ts): as far as the fog lets him, and further into the light of his own lantern. */
  private sees(dt: number) {
    if (this.state === 'found') return;
    const P = this.m.g.player,
      p = this.pos,
      { fog, hidden } = this.all,
      inside = hidden(),
      d = flat(p, P.position),
      shine = clamp((LIGHTS - d) / 3) * this.flame,
      k =
        this.eyes > 0 && P.state === 'foot'
          ? this.sight.rate(dt, a.set(p.x, p.y + 1.62, p.z), {
              yaw: this.n.yaw,
              reach: fog.sight * this.eyes * (inside ? WOOL : 1),
              wide: 1.2,
              lit: DAWN + (1 - DAWN) * shine,
            }) * (kneels(this.m) ? 0.8 : 1)
          : 0,
      was = this.sus;
    if (!k) return void (this.sus = Math.max(0, was - dt * 0.3));
    /* half sure he goes there with his light, and Arman still has a moment to get behind something */ this.sus += was < HALF ? dt * k : Math.min(dt * k, (dt * (1 - HALF)) / SURE);
    if (was < HALF && this.sus >= HALF) this.hear(P.position);
    else if (was >= HALF && this.heard && d > 1.5) this.heard.at.set(P.position.x, 0, P.position.z);
    if (this.sus >= 1) this.all.raise(this);
  }
  /** The left hand carries the lantern; to the ground his back and knees go with it. */
  private arm(r: Rig, dt: number) {
    this.lift += (this.want - this.lift) * near(dt, 5);
    const p = r.palms[0],
      k = this.lift,
      [i, j] = k < 0 ? [0, 1] : [1, 2],
      e = k < 0 ? k + 1 : k,
      down = Math.max(0, -k);
    r.bend = 0.52 * down;
    r.crouch = 0.55 * down;
    /* what hangs on his back lies down on it when he bends */ this.off
      .makeTranslation(0, 0, 0.075 * down)
      .premultiply(BACK)
      .multiply(FRONT);
    r.local('Spine2', a);
    p.w = p.dir = 1;
    p.grip = 1;
    p.p.copy(a).add(b.lerpVectors(HAND[i], HAND[j], e));
    p.f.lerpVectors(FINGERS[i], FINGERS[j], e).normalize();
    p.n.lerpVectors(PALM[i], PALM[j], e).normalize();
    const A = this.m.g.audio;
    if ((this.trod += r.speed * dt) > 0.72) {
      this.trod = 0;
      A.play('lantern', { pos: this.lantern.getWorldPosition(V()), vol: 0.6 + 0.12 * r.speed });
    }
    if (this.want > 0.5 !== this.high && (this.high = !this.high)) A.play('lantern_up', { pos: this.n.position });
    const acc = clamp((r.speed - this.last) / Math.max(dt, 0.004), -30, 30);
    this.last = r.speed;
    this.spin += (-this.swing * 46 - this.spin * 3.4 + acc * 0.5 + Math.sin(this.m.g.time * 8.3 + this.i0) * r.speed * 1.4) * Math.min(dt, 0.04);
    this.swing = clamp(this.swing + this.spin * Math.min(dt, 0.04), -0.6, 0.6);
    this.right?.(r, dt);
  }
  /** After his body has been posed: the lantern hangs from where the hand really is. */
  hang() {
    const r = this.n.rig,
      o = this.lantern;
    o.visible = this.back.visible = !!r;
    if (!r) return;
    r.palm(0, o.position);
    o.rotation.copy(tilt.set(this.swing, 0, this.swing * 0.4));
    o.position.add(a.set(0, -DROP, 0).applyEuler(tilt));
    if (this.lift < -0.3) {
      /* on a slope the ground before him is not at the height of his feet */ this.n.root.localToWorld(b.copy(o.position));
      const y = this.m.g.world.heightAt(b.x, b.z) + 0.015;
      if (b.y < y) o.position.y += y - b.y;
    }
  }
  draw(l: Glow, sight: number, glows: number) {
    if (!this.up || this.flame < 0.02) return;
    const g = this.m.g;
    this.lantern.updateWorldMatrix(true, false);
    this.light(a);
    const d = a.distanceTo(g.camera.position),
      k = clamp(1 - d / (sight * glows)) ** 1.4 * this.flame * (0.94 + 0.06 * Math.sin(g.time * 11 + this.i0 * 2)),
      /* drops of the fog scatter it: the further, the wider and the softer */ wide = clamp(d / sight, 0, 2);
    if (k <= 0.004) return;
    b.subVectors(g.camera.position, a).normalize();
    c.copy(a).addScaledVector(b, 0.12);
    l.lamp(c, 0.17 + 0.2 * wide, TONES.lamp, 1.2 * k);
    c.addScaledVector(b, 0.3);
    l.lamp(c, 1.1 + 2.3 * wide, TONES.lamp, (0.22 + 0.4 * Math.min(1, wide)) * k);
    if (d < sight * 1.5) l.field(a.x, a.z, this.n.yaw, 1.5, Math.min(5.5, sight * 0.45), TONES.lamp, 0.2 * k, true);
  }
}
/** All of them on the hill: their light, what they hear, and the moment one has found him. */
export class Seekers {
  list: Seeker[] = [];
  /** Arman is among the sheep, or whatever else hides him */ hidden: () => boolean = () => false;
  /** once: this one has seen him */ onFound: (by: Seeker) => void = () => {};
  /** once: Arman has struck or shot */ onHit: () => void = () => {};
  found: Seeker | null = null;
  /** a lantern glows through the fog so many times as far as one sees */ glows = GLOWS;
  private loud = 0;
  private shine: { pos: THREE.Vector3; k: number } | null = null;
  private gone = false;
  constructor(
    private m: Run,
    readonly fog: Fog,
  ) {
    const g = m.g;
    this.shine = g.heritage?.lantern?.(true) ?? null;
    if (this.shine) this.shine.k = 0;
    m.each((dt) => this.update(dt), true);
    m.on('npc:hit', ({ npc }) => {
      const k = this.list.find((s) => (s.n as unknown as Npc) === npc);
      if (k) this.struck(k);
    });
    m.on('combat:shot', ({ by }) => {
      if (by === combat(g).me) this.struck(this.nearest());
    });
    m.after(() => this.remove());
  }
  /** `i`: which of the six, always the same man for the same number. */
  add(i: number, at: P2 & { yaw?: number }) {
    const s = new Seeker(this.m, this, i, at);
    this.list.push(s);
    return s;
  }
  nearest(p: P2 = this.m.g.player.position) {
    return [...this.list].filter((s) => s.up).sort((x, y) => flat(x.pos, p) - flat(y.pos, p))[0] as Seeker | undefined;
  }
  /** A noise: the nearest `most` within `r` metres turn and go there, `v` m/s. How many heard it. */
  hear(at: P2, r: number, most = 2, v = GOES) {
    return this.list
      .filter((s) => s.up && flat(s.pos, at) < r)
      .sort((x, y) => flat(x.pos, at) - flat(y.pos, at))
      .slice(0, most)
      .filter((s) => s.hear(at, v)).length;
  }
  /** One has found him, and all the others come too. */
  raise(by: Seeker) {
    if (this.found) return;
    this.found = by;
    for (const s of this.list) s.find();
    this.onFound(by);
  }
  /** 0 .. 1: the one who has nearly noticed him. */
  get sus() {
    return Math.max(0, ...this.list.map((s) => s.sus));
  }
  private struck(s?: Seeker) {
    if (this.found || !s) return;
    this.raise(s);
    this.onHit();
  }
  private update(dt: number) {
    if (this.gone) return;
    const g = this.m.g,
      P = g.player;
    if (dt && runs(this.m) && (this.loud -= dt) <= 0) {
      this.loud = 0.4;
      this.hear(P.position, STEPS);
    }
    let best: Seeker | null = null,
      far = 24;
    for (const s of this.list) {
      s.hang();
      const d = s.up ? s.pos.distanceTo(g.camera.position) : 99;
      if (d < far) {
        far = d;
        best = s;
      }
    }
    if (!this.shine) return;
    /* the game has one lamp that throws real light: it goes with the nearest of them */ this.shine.k = best ? best.flame * clamp((24 - far) / 6) : 0;
    if (best) best.light(this.shine.pos);
  }
  /** Between begin() and end() of the glow. */
  draw(l: Glow) {
    for (const s of this.list) s.draw(l, this.fog.sight, this.glows);
  }
  /** Those with these numbers leave the hill, or all of them. */
  drop(...who: number[]) {
    this.list = this.list.filter((s) => {
      if (who.length && !who.includes(s.i0)) return true;
      s.remove();
      return false;
    });
    if (!this.list.length) this.found = null;
  }
  remove() {
    if (this.gone) return;
    this.gone = true;
    this.drop();
    if (this.shine) this.m.g.heritage?.lantern?.(false);
  }
}
