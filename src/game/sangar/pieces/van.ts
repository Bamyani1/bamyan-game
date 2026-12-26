import type { Pair } from '../../../core/read';
import { SOLID } from '../../../core/physics';
import type { LoopHandle, Vehicle } from '../../../core/types';
import type { Run } from '../../run';
import { Glow, TONES } from '../glow';
import { flat, V, wrap } from '../noise';
import { Ear, type EAR, type Hearing, type Wire } from './van_ear';
import { Lanes, type Leg } from './van_lanes';
import { Gear, TIP } from './van_look';
export type { Wire } from './van_ear';
type P2 = [number, number];
type Spot = { x: number; z: number };
const { hypot, sin, cos, atan2, min, max, abs } = Math,
  GREY = 0x8b8e84;
/** m/s: looking round, following a wire, and hurrying to a place somebody named. */
const PACE = { look: 5.2, hear: 2.4, go: 6.4 };
/** m: how far the lamp on the arrow shines, from where its loudspeaker is heard well, and from where its glow is not drawn any more. */
const BEAM = 30,
  NEAR = 13,
  SEEN = 230;
/** The sounds of the van and the telephone, cut from old film recordings by tools/audio/van.py. */
export const VAN_SOUNDS = {
  van_hiss: { loop: [0.12, 10.2], vol: 0.5, ref: NEAR, prio: 5 },
  van_tone: { loop: [0.12, 8.4], vol: 0.62, ref: NEAR, prio: 7 },
  van_pip: { slot: 0.2, takes: 4, vol: 0.8, ref: NEAR, prio: 6, jit: 0.01 },
  line_noise: { loop: [0.12, 8], vol: 0.4, prio: 6 },
  tel_crank: { vol: 0.7, prio: 6 },
  tel_hang: { vol: 0.8, prio: 6 },
  tel_far: { vol: 0.35, prio: 6 },
};
let users = 0;
/** Fetches the sounds, and gives them back when nobody needs them any more. */
export function vanSounds(m: Run) {
  const A = m.g.audio;
  users++;
  void A.add?.('van', VAN_SOUNDS, `${m.g.assets.base}sangar/van/`).catch((e: unknown) => console.warn(e));
  m.after(() => {
    if (!--users) A.forget?.('van');
  });
}
export interface VanOpts {
  id?: string;
  name?: Pair;
  /** the quarter it searches */ centre: Spot;
  r: number;
  /** where it stands at first; the lane next to it */ at: Spot;
  wires: Wire[];
  ear?: Partial<typeof EAR>;
  /** a glow that somebody else fills and shows; else it makes its own */ glow?: Glow;
}
/**
 * A grey van that drives through the lanes and looks for the telephone that is in use. The arrow on its roof swings, ever narrower, and stands still when it points at the house.
 * To the eye: the arrow with its bulbs, and the lamp on its tip that wanders over the walls. To the ear: the loudspeaker on its roof, that pips ever quicker and then holds one tone. What it finds is told to the mission.
 */
export class ListeningVan {
  readonly car: Vehicle;
  readonly ear: Ear;
  readonly lanes: Lanes;
  readonly gear = new Gear();
  readonly wires: Wire[];
  /** it has begun to hear a wire */ onHear: (w: Wire) => void = () => {};
  /** it knows the house. Once, until `lost()` */ onFound: (w: Wire) => void = () => {};
  /** the arrow stands still and points at its own people */ onOwn: (w: Wire) => void = () => {};
  /** nothing left of what it knew */ onLose: () => void = () => {};
  /** it stands before the place it was sent to */ onThere: () => void = () => {};
  /** the tip of the arrow, where the lamp is */ readonly tip = V();
  /** false: it stands where it is */ on = true;
  private leg!: Leg;
  private after!: Leg;
  private ai: { mode: 'path'; points: P2[]; speed: number } | null = null;
  private sent: { x: number; z: number; secs: number; there: boolean } | null = null;
  private g;
  private own: Glow | null = null;
  private glow: Glow;
  private hiss: LoopHandle | null = null;
  private tone: LoopHandle | null = null;
  private pip = 0;
  private was: Hearing = 'silent';
  private told = false;
  private think = 0;
  private look = 0;
  private wall = BEAM;
  private face = V();
  private stood = 0;
  private dir = V();
  private hit = V();
  private ended = false;
  private loud = 0;
  private mouth = V();
  constructor(
    private m: Run,
    private o: VanOpts,
  ) {
    const g = (this.g = m.g),
      id = o.id ?? 'van_ear';
    this.wires = o.wires;
    this.ear = new Ear(o.ear);
    this.lanes = new Lanes(g.world.roads, o.centre, o.r);
    const leg = this.lanes.near(o.at.x, o.at.z);
    if (!leg) throw new Error('no lanes here for the listening van');
    this.leg = leg;
    vanSounds(m);
    const p = this.lanes.points(leg),
      s = along(p, o.at.x, o.at.z).s,
      a = place(p, s),
      y = g.world.heightAt(a.x, a.z);
    this.car = m.car(id, 'van', { x: a.x, y, z: a.z, yaw: a.yaw }, { color: GREY, locked: true, health: 4000 });
    this.car.story = true;
    this.gear.o.position.set(0, 1.17, 1.02);
    this.car.cargo.add(this.gear.o);
    g.engine.adopt(this.gear.o);
    this.glow = o.glow ?? (this.own = new Glow(g));
    if (this.own) g.scene.add(this.own.mesh);
    this.ear.yaw = a.yaw;
    this.lanes.enter(leg);
    this.choose();
    this.drive();
    m.each((dt) => this.update(dt), true);
    m.after(() => this.end());
  }
  /** Metres from the van to a place. */
  far(p: Spot) {
    return flat(this.car.position, p);
  }
  get state() {
    return this.ear.state;
  }
  /** Somebody told them a street, or they go to a house: it drives there, stands there so many seconds, and looks on. */
  send(p: Spot, secs = 20) {
    this.sent = { x: p.x, z: p.z, secs, there: false };
    this.choose();
    this.drive();
  }
  get sentTo() {
    return this.sent;
  }
  /** They did not find anybody in the house: the search begins again. */
  lost() {
    this.ear.clear();
    this.told = false;
    this.was = 'silent';
    this.onLose();
  }
  private get goal(): Spot | null {
    return this.sent ?? this.ear.last;
  }
  private choose() {
    this.after = this.lanes.next(this.leg, this.goal);
  }
  /** Metres left of this lane. */
  private left() {
    const p = this.lanes.points(this.leg),
      c = this.car.position;
    return along(p, c.x, c.z).left;
  }
  /** The rest of this lane and the next one, as one line. */
  private drive() {
    const L = this.lanes,
      p = L.points(this.leg),
      c = this.car.position,
      a = along(p, c.x, c.z),
      pts: P2[] = [[c.x, c.z], ...p.slice(a.i + 1), ...L.points(this.after).slice(1)],
      fine: P2[] = [pts[0]];
    /* close points, or the game looks for a way of its own between them */ for (let i = 1; i < pts.length; i++) {
      const [x, z] = fine[fine.length - 1],
        d = hypot(pts[i][0] - x, pts[i][1] - z),
        n = Math.ceil(d / 25);
      if (d < 0.6) continue;
      for (let k = 1; k <= n; k++) fine.push([x + ((pts[i][0] - x) * k) / n, z + ((pts[i][1] - z) * k) / n]);
    }
    this.ai = { mode: 'path', points: fine, speed: PACE.go };
    this.car.setAi(this.ai);
    this.pace();
  }
  private pace() {
    const e = this.ear,
      s = this.sent;
    if (this.ai)
      this.ai.speed = !this.on || s?.there ? 0 : s ? PACE.go : e.wire && !e.wire.own ? (e.lock > 0.75 ? 0 : PACE.hear) : e.wire ? PACE.hear : PACE.look;
  }
  private route(dt: number) {
    if ((this.think -= dt) > 0) return;
    this.think = 0.2;
    const left = this.left(),
      s = this.sent,
      c = this.car.position;
    if (left < 9) {
      this.leg = this.after;
      this.lanes.enter(this.leg);
      this.choose();
      this.drive();
    } else if (left > 14) {
      const was = this.after;
      this.choose();
      if (was.k !== this.after.k || was.fwd !== this.after.fwd) this.drive();
    }
    if (s && !s.there) {
      const p = this.lanes.points(this.leg),
        a = along(p, s.x, s.z),
        me = along(p, c.x, c.z);
      if (a.d < 34 && abs(a.s - me.s) < 4) {
        s.there = true;
        this.onThere();
      }
    }
    this.pace();
    /* something holds it though the way is free: it takes its line anew */ this.stood = this.ai!.speed > 1 && abs(this.car.speed) < 0.3 ? this.stood + 0.2 : 0;
    if (this.stood > 14) {
      this.stood = 0;
      this.drive();
    }
  }
  private update(dt: number) {
    if (!dt || this.ended) return;
    const e = this.ear,
      c = this.car;
    e.step(dt, c.position, this.wires);
    if (this.on) this.route(dt);
    else this.pace();
    const s = this.sent;
    if (s?.there && (s.secs -= dt) <= 0) this.sent = null;
    const now = e.state;
    if (now !== this.was) {
      if (this.was === 'silent' && e.wire) this.onHear(e.wire);
      if (now === 'silent') {
        this.told = false;
        this.onLose();
      }
      this.was = now;
    }
    if (!this.told && e.wire?.own && e.still > e.k.grace) {
      this.told = true;
      this.onOwn(e.wire);
    }
    if (!this.told && e.found && e.wire) {
      this.told = true;
      this.onFound(e.wire);
    }
    this.show(dt);
    this.sound(dt);
  }
  private show(dt: number) {
    const G = this.gear,
      e = this.ear,
      c = this.car,
      t = this.g.time,
      still = e.lock >= 1;
    G.head.rotation.y = wrap(e.yaw - c.yaw);
    const lit = !still || t % 0.5 < 0.34;
    G.burn(!still ? 'pale' : lit ? 'red' : 'off');
    c.root.updateWorldMatrix(true, true);
    G.head.getWorldPosition(this.tip);
    this.mouth.copy(this.tip);
    const s = sin(e.yaw),
      k = cos(e.yaw);
    this.tip.x += s * (TIP + 0.1);
    this.tip.z += k * (TIP + 0.1);
    const own = this.own,
      L = this.glow;
    own?.begin();
    const cam = this.g.camera.position,
      d = cam.distanceTo(this.tip);
    if (d < SEEN) {
      const dip = 0.12;
      this.dir.set(s * cos(dip), -sin(dip), k * cos(dip));
      if ((this.look -= dt) <= 0) {
        this.look = 0.07;
        const h = this.g.physics.raycast(this.tip, this.dir, BEAM, SOLID);
        this.wall = h ? h.dist : BEAM;
        if (h) this.face.copy(h.normal);
      }
      const dark = (0.35 + 0.65 * this.g.sky.night) * (lit ? 1 : 0.22),
        tone = still ? TONES.found : TONES.lamp,
        far = this.wall;
      L.cone(this.tip, e.yaw, dip, min(far, 16), 0.13, tone, 0.3 * dark);
      if (far < BEAM) {
        this.hit.copy(this.tip).addScaledVector(this.dir, far).addScaledVector(this.face, 0.06);
        L.spot(this.hit, this.face, 0.7 + far * 0.07, tone, (still ? 1 : 0.75) * dark * (1 - far / (BEAM * 1.25)));
      }
      /* the arrow points at him: the lamp dazzles */ const at = max(0, ((cam.x - this.tip.x) * s + (cam.z - this.tip.z) * k) / (d || 1));
      L.flash(this.tip, 0.3 + 0.9 * at ** 6, tone, 0.7 * dark);
      for (const z of [-0.5, 0.05]) {
        this.hit.copy(this.mouth);
        this.hit.x += s * z;
        this.hit.z += k * z;
        L.flash(this.hit, 0.34, tone, 0.34 * dark);
      }
    }
    own?.end();
  }
  private sound(dt: number) {
    const A = this.g.audio,
      e = this.ear,
      p = this.mouth,
      still = e.lock >= 1;
    if (!this.hiss) {
      if (!A.has?.('van_hiss')) return;
      this.hiss = A.loop('van_hiss', { pos: p, vol: 0.7 });
      this.tone = A.loop('van_tone', { pos: p, vol: 0 });
    }
    this.loud += ((still ? 1 : 0) - this.loud) * min(1, dt * 12);
    this.hiss.set({ pos: p, vol: 0.75 - 0.4 * e.lock });
    this.tone!.set({ pos: p, vol: this.loud });
    if (!e.wire || still) {
      this.pip = 0.25;
      return;
    }
    if ((this.pip -= dt) <= 0) {
      this.pip = 1.15 - 1.02 * e.lock ** 0.7;
      A.play('van_pip', { pos: p, rate: 0.92 + 0.16 * e.lock });
    }
  }
  end() {
    if (this.ended) return;
    this.ended = true;
    this.hiss?.stop(0.4);
    this.tone?.stop(0.2);
    this.gear.o.removeFromParent();
    if (this.own) {
      this.own.mesh.removeFromParent();
      this.own.mesh.geometry.dispose();
    }
  }
}
/** Where a line comes nearest to a point: metres from its beginning and to its end, how far beside it, and in which piece. */
function along(p: readonly P2[], x: number, z: number) {
  let s = 0,
    best = { s: 0, d: Infinity, i: 0, left: 0 };
  for (let i = 1; i < p.length; i++) {
    const dx = p[i][0] - p[i - 1][0],
      dz = p[i][1] - p[i - 1][1],
      l = hypot(dx, dz) || 1e-6,
      t = max(0, min(1, ((x - p[i - 1][0]) * dx + (z - p[i - 1][1]) * dz) / (l * l))),
      d = hypot(p[i - 1][0] + dx * t - x, p[i - 1][1] + dz * t - z);
    if (d < best.d) best = { s: s + l * t, d, i: i - 1, left: 0 };
    s += l;
  }
  best.left = s - best.s;
  return best;
}
function place(p: readonly P2[], s: number) {
  for (let i = 1; ; i++) {
    const dx = p[i][0] - p[i - 1][0],
      dz = p[i][1] - p[i - 1][1],
      l = hypot(dx, dz) || 1e-6;
    if (s <= l || i === p.length - 1) {
      const t = min(1, s / l);
      return { x: p[i - 1][0] + dx * t, z: p[i - 1][1] + dz * t, yaw: atan2(dx, dz) };
    }
    s -= l;
  }
}
/** How near it is, in four steps, for signs and for friends who warn him. */
export type Near = 'far' | 'lanes' | 'next' | 'here';
export const nearness = (d: number): Near => (d > 105 ? 'far' : d > 58 ? 'lanes' : d > 26 ? 'next' : 'here');
