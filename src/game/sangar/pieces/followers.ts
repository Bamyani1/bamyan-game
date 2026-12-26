import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Person } from '../../../actors/person';
import type { Rig } from '../../../actors/rig';
import { G, SOLID } from '../../../core/physics';
import type { Game, V3 } from '../../../core/types';
import { mats, mesh, once } from '../../life/things';
import type { Run } from '../../run';
import { flat, V, wrap } from '../noise';
import { Way } from './lead';
import { doorOf, shopsNear, street, type P2 } from './sweep';
/**
 * People who follow the hero through a crowd. Nothing on the screen says so, only what they do: they stop when he stops, turn to a shop, look at him
 * until he looks at them, write in a small book, and hurry once he is round a corner. They walk in his own footsteps, so that no way has to be searched.
 * They can be lost (corners, a crowd, quiet steps), look for him from shop to shop, and can be shut in where a lane has one mouth.
 */
export type Deed = 'walk' | 'wait' | 'hunt' | 'seek' | 'barred' | 'caught' | 'off';
export interface TailSpec {
  n: Person;
  /** metres he keeps behind */ gap?: number;
  /** has a book and writes everything down */ writes?: boolean;
  /** never goes into a lane with one mouth, waits before it */ clever?: boolean;
}
/** A lane with one mouth: points from the mouth to its end. */
export interface Lane {
  way: [number, number][];
  wide?: number;
}
export interface FollowOptions {
  /** metres at which they know him in the open */ sight?: number;
  /** seconds they look for him before they give up */ patience?: number;
  /** metres at which his steps can be heard now; without it from his pace alone */ heard?: () => number;
  lanes?: Lane[];
  /** the player has looked at him long enough to know him again */ onKnown?: (t: Tail) => void;
  onHunt?: (t: Tail) => void;
  onSeek?: (t: Tail) => void;
  onFound?: (t: Tail) => void;
  onLost?: (t: Tail) => void;
  /** shut in; the book lies at his feet */ onCaught?: (t: Tail, book: THREE.Object3D | null) => void;
}
const { sin, cos, min, max, abs, hypot, atan2 } = Math,
  clamp = (v: number, a: number, b: number) => min(b, max(a, v)),
  soft = (k: number) => k * k * (3 - 2 * k);
const STROLL = 1.42,
  _a = V(),
  _b = V(),
  _p: P2 = { x: 0, z: 0 };
/** How well this person sees a point, 0 to 1.2, more the nearer. `cone`: radians to each side of his nose. */
export function sees(g: Game, n: { position: V3; yaw: number }, to: V3, range: number, cone: number) {
  _a.set(n.position.x, n.position.y + 1.6, n.position.z);
  _b.copy(to).sub(_a);
  const d = _b.length();
  if (d > range || abs(wrap(atan2(_b.x, _b.z) - n.yaw)) > cone) return 0;
  return d > 0.6 && g.physics.raycast(_a, _b.normalize(), d - 0.4, SOLID) ? 0 : 1.2 - (d / range) * 0.9;
}
const cover = once(() => mergeGeometries([1, -1].map((s) => new THREE.BoxGeometry(0.082, 0.004, 0.125).rotateZ(s * 0.16).translate(s * 0.04, -0.003, 0)))!),
  leaves = once(() => mergeGeometries([1, -1].map((s) => new THREE.BoxGeometry(0.075, 0.005, 0.116).rotateZ(s * 0.16).translate(s * 0.038, 0.002, 0)))!),
  stick = once(() => new THREE.CylinderGeometry(0.0035, 0.0035, 0.13, 6).translate(0, 0.03, 0));
/** A small open book, and the pencil. */
const book = () => {
    const o = new THREE.Group();
    o.add(mesh(cover(), mats().dark), mesh(leaves(), mats().cloth));
    return o;
  },
  pencil = () => mesh(stick(), mats().wood);

export class Tail {
  deed: Deed = 'wait';
  readonly n: Person;
  readonly gap: number;
  readonly writes: boolean;
  readonly clever: boolean;
  /** seconds since he saw or heard the hero */ blind = 0;
  /** the player looks at him now */ looked = false;
  /** he has turned away because of it */ away = false;
  /** seconds the player has looked at him, all together */ watched = 0;
  known = false;
  dropped: THREE.Object3D | null = null;
  /** metres along the hero's way: where he is, and how far he knows it */ s = 0;
  far = 0;
  /** where he wants to go this moment, and how fast */ tx = 0;
  tz = 0;
  tv = 0;
  t = 0;
  eyeT = 0;
  lookT = 0;
  seen = false;
  spot: (P2 & { yaw: number; shop: boolean }) | null = null;
  there = false;
  low = false;
  round: (P2 & { yaw: number })[] = [];
  roundT = 0;
  leaveT = 0;
  back = 0;
  private k = 0;
  private scarf = 0;
  private hands = 0;
  private book: THREE.Object3D | null = null;
  private pen: THREE.Object3D | null = null;
  private pulse = 0;
  readonly seed: number;
  constructor(o: TailSpec, i: number) {
    const n = (this.n = o.n);
    this.gap = o.gap ?? 9 + i * 6;
    this.writes = !!o.writes;
    this.clever = !!o.clever;
    this.seed = (i * 0.37 + 0.3) % 1;
    if (o.writes) {
      this.book = book();
      this.pen = pencil();
      this.book.visible = this.pen.visible = false;
      n.root.add(this.book, this.pen);
    }
    n.brain = () => {
      n.tx = this.tx;
      n.tz = this.tz;
      n.ts = this.tv;
    };
    n.act = (r, dt) => this.hand(r, dt);
  }
  /** He writes now. */ get writing() {
    return this.k > 0.9;
  }
  /** The book lies on the ground from now on. */
  let(g: Game) {
    const b = this.book;
    if (!b) return;
    const p = this.n.position,
      y = this.n.yaw;
    b.visible = true;
    b.position.set(p.x + sin(y) * 0.45, g.world.floorAt(p.x, p.z, p.y + 0.5) + 0.012, p.z + cos(y) * 0.45);
    b.rotation.set(0, y + 0.7, 0);
    g.scene.add(b);
    g.engine.adopt(b);
    this.pen?.removeFromParent();
    this.dropped = b;
    this.book = this.pen = null;
    g.audio.play('cloth', { pos: b.position, vol: 0.8 });
  }
  private want = false;
  /** book up or down, scarf forward */ busy(write: boolean, dt: number, shy: boolean) {
    this.want = write;
    const go = (v: number, on: boolean, up: number, down: number) => clamp(v + (on ? dt / up : -dt / down), 0, 1);
    this.k = go(this.k, write && !!this.book, 0.7, 0.35);
    this.scarf = go(this.scarf, shy && !this.writes && this.n.model.startsWith('woman'), 0.5, 0.8);
    this.hands = go(this.hands, this.deed === 'caught' || this.deed === 'barred', 0.35, 0.6);
  }
  private held = false;
  private hand(r: Rig, dt: number) {
    const [l, q] = r.palms,
      k = soft(this.k),
      s = soft(this.scarf),
      h = soft(this.hands);
    if (k + s + h <= 0) {
      if (this.held) {
        this.held = false;
        l.w = q.w = 0;
        r.elbows = 0;
      }
      if (this.book) this.book.visible = this.pen!.visible = false;
      return;
    }
    this.held = true;
    r.local('Head', _a);
    r.elbows = 0.9 * max(k, h);
    if (h > 0) {
      /* open hands before the chest, or flat on the gate that has shut */ const f = this.deed === 'barred' ? 0.42 + 0.05 * sin((this.pulse += dt) * 13) : 0.24;
      for (const [o, x] of [
        [l, 1],
        [q, -1],
      ] as const) {
        o.p.set(_a.x * 0 + x * 0.24, _a.y - 0.3, f);
        o.f.set(-x * 0.1, 0.98, 0.05).normalize();
        o.n.set(0, 0, 1);
        o.dir = 1;
        o.grip = 0.08;
        o.w = h;
      }
      return;
    }
    if (k > 0) {
      this.pulse += dt * (this.want ? 1 : 0);
      const w = this.pulse,
        line = (w * 0.45) % 1;
      l.p.set(0.055, _a.y - 0.4, _a.z + 0.25);
      l.f.set(-0.62, 0.22, 0.72).normalize();
      l.n.set(0.12, 0.93, -0.34).normalize();
      l.grip = 0.3;
      q.p.set(0.0 - line * 0.05, _a.y - 0.335 + sin(w * 21) * 0.004, _a.z + 0.25 + sin(w * 17) * 0.006);
      q.f.set(0.66, -0.36, 0.64).normalize();
      q.n.set(0.3, -0.92, 0.1).normalize();
      q.grip = 0.75;
      l.dir = q.dir = 1;
      l.w = q.w = k;
      if (this.book && this.pen) {
        this.book.visible = this.pen.visible = k > 0.25;
        r.palm(0, this.book.position);
        this.book.position.y += 0.03;
        this.book.position.z += 0.02;
        this.book.rotation.set(0.42, 0.25, 0);
        r.palm(1, this.pen.position);
        this.pen.position.x += 0.02;
        this.pen.position.z += 0.02;
        this.pen.rotation.set(-0.5, 0, 0.35);
      }
    } else if (this.held && this.book) this.book.visible = this.pen!.visible = false;
    if (s > 0) {
      q.p.set(_a.x - 0.1, _a.y + 0.03, _a.z + 0.1);
      q.f.set(0.25, 0.9, 0.1).normalize();
      q.n.set(0.9, -0.1, -0.35).normalize();
      q.dir = 1;
      q.grip = 0.45;
      q.w = s;
      l.w = 0;
    }
  }
  end() {
    const n = this.n;
    n.brain = n.act = null;
    n.look = null;
    for (const o of [this.book, this.pen, this.dropped]) o?.removeFromParent();
  }
}

export class Followers {
  readonly tails: Tail[];
  way: Way;
  /** nobody moves by himself: during a scene */ held = false;
  private still = 0;
  /** his pace, m/s, without the ups and downs */ private pace = 0;
  private crowd = 0;
  private crowdT = 0;
  private last = V();
  /** `trail`: the street behind the hero, up to his feet; they stand along it. */
  constructor(
    private g: Game,
    list: TailSpec[],
    trail: [number, number][],
    private o: FollowOptions = {},
  ) {
    const h = g.player.position;
    this.way = new Way(trail);
    this.way.add(h.x, h.z);
    this.last.copy(h);
    this.tails = list.map((q, i) => new Tail(q, i));
    for (const t of this.tails) this.place(t);
    const amb = street(g).ambient;
    amb.apart += list.length;
    /* two of the street go, where nobody sees it, for the two who come */ let k = list.length;
    for (const s of [...amb.souls]) {
      const p = s.p.position;
      if (k && s.job !== 'inside' && amb.hidden(p.x, p.y, p.z, s.p.camD)) {
        amb.drop(s);
        k--;
      }
    }
  }
  static in(m: Run, list: TailSpec[], trail: [number, number][], o: FollowOptions = {}) {
    const f = new Followers(m.g, list, trail, o);
    m.each((dt) => f.update(dt), true);
    m.after(() => f.end());
    return f;
  }
  /** Drawn once while loading. */ static samples() {
    return [book(), pencil()];
  }
  /** Behind the hero again, for a checkpoint. */
  place(t: Tail) {
    t.s = max(0, this.way.length - t.gap);
    t.far = this.way.length;
    const p = this.way.at(t.s),
      q = this.way.at(t.s + 1, { x: 0, z: 0 });
    t.n.stands(V(p.x, this.g.world.floorAt(p.x, p.z), p.z), atan2(q.x - p.x, q.z - p.z));
    this.turn(t, 'walk');
    t.blind = 0;
  }
  /** How well they have him: 1 in view, 0 when nobody knows where he is. */
  get grip() {
    return max(
      0,
      ...this.tails.map((t) =>
        t.deed === 'walk' || t.deed === 'wait' ? 1 : t.deed === 'hunt' ? 0.6 : t.deed === 'seek' ? 0.6 * (1 - t.t / (this.o.patience ?? 40)) : 0,
      ),
    );
  }
  /** A gate has just fallen shut before him. */
  bar(t: Tail, at: P2) {
    this.turn(t, 'barred');
    t.spot = { x: at.x, z: at.z, yaw: atan2(at.x - t.n.position.x, at.z - t.n.position.z), shop: false };
  }
  end() {
    street(this.g).ambient.apart -= this.tails.length;
    for (const t of this.tails) t.end();
    this.tails.length = 0;
  }

  update(dt: number) {
    const g = this.g,
      P = g.player,
      h = P.position,
      v = hypot(P.velocity.x, P.velocity.z),
      jump = flat(h, this.last) > 6;
    this.last.copy(h);
    if (jump) {
      this.way = new Way([[h.x, h.z]]);
      for (const t of this.tails) {
        t.s = 0;
        t.far = 0;
        t.blind = 9;
        if (t.deed === 'walk' || t.deed === 'wait') this.turn(t, 'hunt');
      }
    } else this.way.add(h.x, h.z);
    this.still = v < 0.35 ? this.still + dt : 0;
    this.pace += (min(v, 4) - this.pace) * (1 - Math.exp(-2 * dt));
    if ((this.crowdT -= dt) < 0) {
      this.crowdT = 0.4;
      this.crowd = 0;
      for (const n of g.npcs.list) if (!n.down && flat(n.position, h) < 2.6 && !this.tails.some((t) => t.n === n)) this.crowd++;
    }
    for (const t of this.tails) {
      if (t.n.gone || t.n.down) continue;
      t.tv = 0;
      if (this.held) {
        t.busy(false, dt, false);
        continue;
      }
      this.sense(t, dt, v);
      this.think(t, dt);
      this.show(t, dt);
    }
  }
  /** Metres at which he is still picked out: among three or more people, at an easy pace, much less. */
  get plain() {
    const P = this.g.player,
      v = hypot(P.velocity.x, P.velocity.z);
    return (this.o.sight ?? 42) * (P.crouching ? 0.75 : 1) * (v > 3.4 || this.crowd < 2 ? 1 : this.crowd < 3 ? 0.65 : 0.38);
  }
  private sense(t: Tail, dt: number, v: number) {
    const g = this.g,
      P = g.player,
      h = P.position,
      p = t.n.position;
    t.blind += dt;
    if ((t.eyeT -= dt) < 0) {
      t.eyeT = 0.2;
      const c = g.camera,
        d = _b
          .set(p.x, p.y + 1.35, p.z)
          .sub(c.position)
          .length(),
        e = c.matrixWorld.elements,
        dot = -(e[8] * _b.x + e[9] * _b.y + e[10] * _b.z) / d;
      t.looked = P.camera.mode !== 'cinematic' && d < 38 && dot > 0.93 && !g.physics.raycast(c.position, _b.divideScalar(d), d - 0.5, SOLID);
      const calm = t.deed === 'walk' || t.deed === 'wait',
        eye = _p2.set(h.x, h.y + (P.crouching ? 0.9 : 1.45), h.z);
      t.seen = !t.away && sees(g, t.n, eye, this.plain * (t.deed === 'seek' ? 0.8 : 1), calm ? 2.5 : 1.25) > 0;
      const loud = this.o.heard?.() ?? (v < 0.35 ? 0 : P.crouching ? 1.5 : v < 1.9 ? 4 : v < 4.4 ? 7 : 14);
      if (t.seen || flat(p, h) < loud) {
        t.blind = 0;
        t.far = this.way.length;
      }
    }
    if (t.looked) {
      t.watched += dt;
      t.lookT = t.lookT < 0 ? 0 : t.lookT + dt;
    } else t.lookT = min(t.lookT, 0) - dt;
    if (!t.known && t.watched > 1.6) {
      t.known = true;
      this.o.onKnown?.(t);
    }
    /* a moment too late: that is what gives him away */ if (t.lookT > 0.3 + 0.25 * t.seed) t.away = true;
    else if (t.lookT < -0.9 - t.seed * 0.5) t.away = false;
  }
  private turn(t: Tail, d: Deed) {
    if (t.low) {
      t.low = false;
      void t.n.play(null);
    }
    t.deed = d;
    t.t = 0;
    t.spot = null;
    t.there = false;
    t.leaveT = 0;
    t.round = [];
    t.n.faceTo(null);
    t.n.strafe = false;
  }
  private think(t: Tail, dt: number) {
    const o = this.o,
      n = t.n,
      p = n.position,
      h = this.g.player.position,
      d = flat(p, h),
      left = this.way.length - t.s;
    t.t += dt;
    if (n.walking) return;
    if (t.deed !== 'caught' && t.deed !== 'barred' && t.deed !== 'off') this.trap(t);
    switch (t.deed) {
      case 'walk': {
        if (t.blind > 1.5) {
          this.turn(t, 'hunt');
          o.onHunt?.(t);
          break;
        }
        const more = left - t.gap;
        if ((this.still > 0.45 + 0.5 * t.seed && left < t.gap + 3.5) || (t.lookT > 1.1 && d < 30 && left < t.gap + 5)) {
          this.rest(t);
          break;
        }
        /* at the hero's own pace, a little more when he has fallen back */ this.tread(
          t,
          more < -1.5 || (more < 0.3 && this.still) ? 0 : clamp(this.pace + more * 0.4, 0.6, 4.4),
        );
        break;
      }
      case 'wait':
        this.waits(t, dt, d);
        break;
      case 'hunt': {
        if (t.blind < 0.3 && t.t > 0.8) {
          this.turn(t, 'walk');
          break;
        }
        const more = t.far - t.s;
        if (more > 0.9) {
          t.roundT = 0;
          this.tread(t, more > 5 ? 3.9 : 2.6);
          break;
        }
        /* nobody here: left, right */ if ((t.roundT += dt) > 2.6) {
          this.turn(t, 'seek');
          this.places(t);
          o.onSeek?.(t);
        }
        break;
      }
      case 'seek':
        this.seeks(t, dt);
        break;
      case 'barred': {
        const s = t.spot!,
          e = flat(p, s);
        if (e > 0.75 && t.t < 4) this.go(t, s, STROLL * 1.3);
        else n.faceTo(V(s.x, p.y, s.z));
        if (t.t > 5.5) {
          this.turn(t, 'seek');
          t.blind = 99;
          this.places(t);
          o.onSeek?.(t);
        }
        break;
      }
      case 'caught': {
        n.faceTo(h);
        if (t.back > 0 && d < 5) {
          t.back -= dt;
          n.strafe = true;
          const w = atan2(p.x - h.x, p.z - h.z);
          t.tx = p.x + sin(w) * 2;
          t.tz = p.z + cos(w) * 2;
          t.tv = 0.8;
        } else n.strafe = false;
        break;
      }
      case 'off': {
        t.s = max(0, t.s - dt * STROLL);
        this.way.at(t.s, _p);
        this.go(t, _p, flat(p, _p) < 0.4 ? 0 : STROLL);
        if (t.t > 12 && street(this.g).ambient.unseen(p.x, p.y, p.z) && d > 30) n.root.visible = false;
      }
    }
  }
  /** In the hero's footsteps. */
  private tread(t: Tail, v: number) {
    const w = this.way,
      p = t.n.position,
      end = min(w.length, t.far);
    if (v <= 0) return;
    w.at(min(end, t.s + 2.2), _p);
    if (t.clever && this.inLane(_p)) return;
    for (let i = 0; i < 12 && t.s + 0.35 < end; i++) {
      const a = flat(w.at(t.s, _p), p),
        b = flat(w.at(t.s + 0.35, _p), p);
      if (b < a || b < 0.9) t.s += 0.35;
      else break;
    }
    w.at(min(end, t.s + 0.9), _p);
    this.go(t, _p, v);
    if (end - t.s < 0.5 && flat(p, w.at(end, _p)) < 0.8) t.s = end;
    if (t.n.stuck > 1.4) {
      t.n.stuck = 0;
      t.s = min(end, t.s + 3);
      w.at(t.s, _p);
      void t.n.walkTo(_p.x, _p.z, { run: v > 2, stop: 0.7 });
    }
  }
  private inLane(p: P2) {
    return !!this.o.lanes?.some((l) => {
      const a = this.along(l, p);
      return a.at > 0 && a.off < (l.wide ?? 2.4);
    });
  }
  private go(t: Tail, q: P2, v: number) {
    t.tx = q.x;
    t.tz = q.z;
    t.tv = v;
  }
  /** The hero stands: he has something to do too. A shop close by, or else his shoe, or the other side of the street. */
  private rest(t: Tail) {
    this.turn(t, 'wait');
    const g = this.g,
      { ambient, nav } = street(g),
      p = t.n.position,
      h = g.player.position;
    let n = 0;
    for (const u of shopsNear(g, p, 8.5)) {
      if (n++ > 5) break;
      const q = doorOf(g, u),
        e = (t.seed - 0.5) * 0.8,
        /* before the awning, in the light */ x = q.out.x + cos(q.yaw) * e - sin(q.yaw) * 0.6,
        z = q.out.z - sin(q.yaw) * e - cos(q.yaw) * 0.6;
      if (
        flat({ x, z }, h) < 6.5 ||
        (t.clever && this.inLane({ x, z })) ||
        ambient.solid(x, z) ||
        ambient.parked(x, z) ||
        !nav.open(p.x, p.z, x, z, p.y) ||
        /* where he sees nothing of him he is no use */ !this.clear(x, z, h) ||
        g.npcs.list.some((o) => o !== t.n && flat(o.position, { x, z }) < 0.75) ||
        this.tails.some((o) => o !== t && o.spot && flat(o.spot, { x, z }) < 2)
      )
        continue;
      /* turned a little towards him, so that he stays in the corner of the eye */ t.spot = {
        x,
        z,
        yaw: q.yaw + clamp(wrap(atan2(h.x - x, h.z - z) - q.yaw), -0.5, 0.5),
        shop: true,
      };
      return;
    }
    const to = atan2(h.x - p.x, h.z - p.z);
    t.spot = { x: p.x, z: p.z, yaw: to + (t.seed < 0.5 ? 1 : -1) * 1.25, shop: false };
  }
  /** No wall and no car between a place and the hero. */
  private clear(x: number, z: number, h: V3) {
    const g = this.g;
    _a.set(x, g.world.floorAt(x, z) + 1.5, z);
    _b.set(h.x, h.y + 1.3, h.z).sub(_a);
    const d = _b.length();
    return !g.physics.raycast(_a, _b.divideScalar(d), d - 0.5, SOLID | G.VEHICLE);
  }
  private waits(t: Tail, dt: number, d: number) {
    const n = t.n,
      s = t.spot!,
      p = n.position;
    if (t.blind > (t.away ? 5 : 1.8) && this.still < 1) {
      this.turn(t, 'hunt');
      this.pick(t, false);
      this.o.onHunt?.(t);
      return;
    }
    if (!t.there) {
      if (flat(p, s) < 0.35 || t.t > 9 || n.stuck > 1) {
        t.there = true;
        n.stuck = 0;
        if (!s.shop && !t.writes && !n.model.startsWith('woman')) {
          t.low = true;
          void n.play('squat', { loop: true });
        }
      } else this.go(t, s, STROLL);
    } else n.faceTo(V(p.x + sin(s.yaw) * 3, p.y, p.z + cos(s.yaw) * 3));
    /* he lets the hero go by, and comes after him once there is room between them again */ if ((t.roundT -= dt) < 0) {
      t.roundT = 0.4;
      if (this.still < 0.3 && d > t.gap * 0.8 && !t.leaveT) {
        this.pick(t, true);
        if (this.way.length - t.s > t.gap + 1.5) t.leaveT = 0.4 + t.seed * 0.8;
      }
    }
    if (t.leaveT && (t.leaveT -= dt) <= 0) this.turn(t, 'walk');
  }
  /** Takes up the way where it passes nearest to him, the last time it did so. `all`: up to the hero, else as far as he knows it. */
  private pick(t: Tail, all: boolean) {
    const w = this.way,
      p = t.n.position,
      end = all ? w.length : t.far,
      from = max(0, end - 70);
    let b = 1e9;
    for (let s = from; s <= end; s += 0.7) b = min(b, flat(w.at(s, _p), p));
    for (let s = end; s >= from; s -= 0.7)
      if (flat(w.at(s, _p), p) < b + 0.8) {
        t.s = s;
        return;
      }
  }
  /** Where he looks for him: the lane he went into first, then the shops around, each time the nearest one, rather ahead than back. */
  private places(t: Tail) {
    const g = this.g,
      p = t.n.position,
      w = this.way,
      e = w.at(t.far, { x: 0, z: 0 }),
      b = w.at(max(0, t.far - 5), { x: 0, z: 0 }),
      a = atan2(e.x - b.x, e.z - b.z);
    t.round = [];
    let q: P2 = p;
    const lane = t.clever ? undefined : this.o.lanes?.find((l) => this.along(l, p).off < (l.wide ?? 2.4) + 0.6);
    if (lane) {
      const l = lane.way,
        m = l.length;
      for (const [x, z] of l.slice(1)) t.round.push({ x, z, yaw: atan2(l[m - 1][0] - l[m - 2][0], l[m - 1][1] - l[m - 2][1]) });
      q = t.round[t.round.length - 1];
    }
    const list = shopsNear(g, e, 26)
      .slice(0, 14)
      .map((u) => doorOf(g, u));
    while (list.length && t.round.length < 9) {
      let k = 0,
        bd = 1e9;
      list.forEach((o, i) => {
        const c = flat(o.out, q) + (sin(a) * (o.out.x - q.x) + cos(a) * (o.out.z - q.z) < 0 ? 5 : 0);
        if (c < bd) {
          bd = c;
          k = i;
        }
      });
      const [o] = list.splice(k, 1);
      q = o.out;
      t.round.push({ x: q.x, z: q.z, yaw: o.yaw });
    }
  }
  private seeks(t: Tail, dt: number) {
    const n = t.n,
      p = n.position;
    if (t.blind < 0.25) {
      this.turn(t, 'walk');
      this.pick(t, true);
      this.o.onFound?.(t);
      return;
    }
    if (t.t > (this.o.patience ?? 40) || !t.round.length) {
      this.turn(t, 'off');
      this.o.onLost?.(t);
      return;
    }
    const q = t.round[0];
    if (!t.there) {
      if (flat(p, q) < 0.9) {
        t.there = true;
        t.roundT = 0;
      } else {
        n.faceTo(null);
        void n.walkTo(q.x, q.z, { run: flat(p, q) > 9, stop: 0.7 }).then((ok) => {
          if (t.deed === 'seek' && t.round[0] === q) {
            t.there = true;
            t.roundT = ok ? 0 : 2;
          }
        });
      }
      return;
    }
    /* into the shop, up the street, down the street */ const a = q.yaw + (t.roundT < 1.3 ? 0 : t.roundT < 2.1 ? 1.7 : -1.7);
    n.faceTo(V(p.x + sin(a) * 3, p.y, p.z + cos(a) * 3));
    if ((t.roundT += dt) > 2.9) {
      t.round.shift();
      t.there = false;
    }
  }
  /** How far into a lane somebody is, and how far beside its middle. */
  along(l: Lane, p: P2) {
    let s = 0,
      off = 1e9,
      at = 0;
    for (let i = 1; i < l.way.length; i++) {
      const [ax, az] = l.way[i - 1],
        dx = l.way[i][0] - ax,
        dz = l.way[i][1] - az,
        len = hypot(dx, dz),
        raw = ((p.x - ax) * dx + (p.z - az) * dz) / (len * len),
        k = clamp(raw, i === 1 ? -9 / len : 0, 1),
        d = hypot(p.x - ax - dx * k, p.z - az - dz * k);
      if (d < off) {
        off = d;
        at = s + k * len;
      }
      s += len;
    }
    return { at, off, all: s };
  }
  /** Shut in: he stands deeper in the lane than the hero, and the hero is close. */
  private trap(t: Tail) {
    if (t.clever) return;
    const h = this.g.player.position,
      p = t.n.position;
    for (const l of this.o.lanes ?? []) {
      const w = l.wide ?? 2.4,
        a = this.along(l, p);
      if (a.off > w || a.at < 2) continue;
      const b = this.along(l, h),
        d = flat(p, h);
      if (b.off > w || b.at > a.at - 0.8 || d > 7 || sees(this.g, t.n, _p2.set(h.x, h.y + 1.3, h.z), 8, d < 2.5 ? 3.2 : 2) <= 0) continue;
      this.turn(t, 'caught');
      t.back = min(2.4, (a.all - a.at) / 0.8);
      t.n.rig?.play('hit', { upper: true, speed: 1.2, fade: 0.08, fadeOut: 0.3 });
      t.let(this.g);
      this.o.onCaught?.(t, t.dropped);
      return;
    }
  }
  /** Eyes, book and scarf. */
  private show(t: Tail, dt: number) {
    const n = t.n,
      p = n.position,
      h = this.g.player.position,
      q = n.look instanceof THREE.Vector3 && n.look !== h ? n.look : V(),
      ahead = (a: number, up: number, r = 3) => {
        const y = n.yaw + a;
        n.look = q.set(p.x + sin(y) * r, p.y + up, p.z + cos(y) * r);
      };
    const wait = t.deed === 'wait' && t.there,
      beat = (this.g.time + t.seed * 7) % 6.2,
      note = wait && t.writes && !t.away && !t.low && beat > 1.9;
    t.busy(note, dt, t.away && t.deed !== 'seek');
    if (t.deed === 'caught') n.look = h;
    else if (t.deed === 'hunt' && t.far - t.s <= 0.9) ahead(sin(t.roundT * 2.6) * 1.1, 0);
    else if (t.deed === 'seek' || t.deed === 'barred' || t.deed === 'off') ahead(0, 0);
    else if (t.away) ahead(wait ? (t.seed < 0.5 ? 0.15 : -0.15) : t.seed < 0.5 ? 0.9 : -0.9, -0.5, 1.6);
    else if (note) ahead(0, -0.38, 0.8);
    else if (wait && beat > 3.6 && !t.writes) ahead(0, -0.4, 1.6);
    else n.look = h;
  }
}
const _p2 = V();
