import * as THREE from 'three';
import type { Camera } from '../../../../actors/camera';
import type { Hero } from '../../../../actors/player';
import type { Rig } from '../../../../actors/rig';
import type { Run } from '../../../run';
import { Hands } from '../../../life/hands';
import type { Gorgak } from '../../../team/wolf';
import { TAKES } from '../../../../world/animals/wolf';
import { crust } from '../../pieces/trail';
import { V } from '../../noise';
import type { P2 } from './common';
import { cloth } from './leg';
import { rag } from './scarf';
/** On one knee before Gorgak, the bread in his open hand. While Gorgak looks at him he keeps still, while he looks away he comes nearer. */
const { sin, cos, min, max, abs, PI } = Math,
  clamp = (x: number, a = 0, b = 1) => max(a, min(b, x)),
  ease = (x: number) => ((x = clamp(x)), x * x * (3 - 2 * x));
/** metres to go at the start, and from his knee to Gorgak's middle when he is there */ export const FAR = 3,
  NEAR = 1.5;
const /** m/s on his knee, and with haste, which frightens like a move under his eyes */ PACE = 0.35,
  HASTE = 0.75,
  /** his ears and his head tell so long before his eyes are there */ SIGN = 0.6,
  /** and so long after it nothing counts yet */ GRACE = 0.3,
  LOOK = [1.5, 3],
  AWAY = [1.4, 2.5],
  /** he goes back so far, in so many seconds */ BACK = 1,
  FLIGHT = 1.1,
  /** after so many frights Gorgak forgives more, and by so many seconds longer for each: who never sits still comes through as well */ KIND = 3,
  LONGER = 0.15;
/** So far has he come when the light goes over the rock. */ const LIGHT = 1;
type Mood = 'away' | 'sign' | 'look' | 'fright' | 'light' | 'end';
export interface Offered {
  /** a moment of the scene, for a line */ on?(k: 'look' | 'nearer' | 'close' | 'fright', n: number): void;
  /** the light over the rock: true when it is gone; `stir` is called while it is there, when he moves */ light?(): { over(): boolean; stir(dt: number): void };
}
export class Offer {
  mood: Mood = 'look';
  /** metres still to go */ left: number;
  frights = 0;
  /** seconds since it began, for tests */ t = 0;
  /** where the bread is, in the world */ readonly at = V(0, 0, 0);
  readonly loaf = crust();
  /** what it was wrapped in, and which hand holds it: 0 left, 1 right */ readonly wrap = rag(cloth());
  wrapIn: 0 | 1 | null = 0;
  private hands = new Hands();
  private age = 0;
  private secs = 1.6;
  private last = 0;
  private v = 0;
  private gone = 0;
  private from = 0;
  private lean = 0;
  private held = 0;
  private holding = true;
  private lit = false;
  private shine: ReturnType<NonNullable<Offered['light']>> | null = null;
  private side = 1;
  private feet = 0;
  private seen = V(0, 0, 0);
  constructor(
    private m: Run,
    private D: Gorgak,
    private site: Required<P2>,
    private o: Offered = {},
  ) {
    const P = this.P,
      dx = P.position.x - site.x,
      dz = P.position.z - site.z;
    /* he begins where he laid down his gun */ this.far = this.left = clamp(dx * sin(site.yaw) + dz * cos(site.yaw) - NEAR, FAR - 0.2, FAR + 1.5);
    this.slip = this.aside = dx * cos(site.yaw) - dz * sin(site.yaw);
    for (const o of [this.loaf, this.wrap]) {
      P.root.add(o);
      m.g.engine.adopt(o);
      o.visible = false;
    }
    P.pose = this.pose;
    P.posed = this.posed;
    m.each((dt) => {
      this.wolf(dt);
      this.view(dt);
    });
    m.after(() => this.end(), true);
  }
  private readonly far: number;
  private readonly aside: number;
  private get P() {
    return this.m.g.player as unknown as Hero;
  }
  get rig() {
    return this.P.rig;
  }
  /** Where he kneels with so many metres to go. */
  spot(left = this.left, slip = this.slip) {
    const { x, z, yaw } = this.site,
      d = left + NEAR;
    return { x: x + sin(yaw) * d + cos(yaw) * slip, z: z + cos(yaw) * d - sin(yaw) * slip, yaw: yaw + PI };
  }
  /** metres to Gorgak's left */ private slip: number;
  /** What his hands do instead of holding the bread, asked in each frame; it tells how far his back is bent. */ work:
    ((h: Hands, r: Rig, dt: number) => number) | null = null;
  /** He shoves himself on his knee to another place, seen from Gorgak: metres before the last one, and to the side. */
  shove(left: number, slip: number) {
    const a = this.left,
      b = this.slip,
      l = Math.hypot(left - a, slip - b) || 1;
    let k = 0;
    return this.m.until((dt) => {
      this.v += ((k < 1 ? 0.3 : 0) - this.v) * (1 - Math.exp(-7 * dt));
      k = min(1, k + (this.v * dt) / l);
      this.left = a + (left - a) * k;
      this.slip = b + (slip - b) * k;
      this.feet += this.v * dt * Math.sign(a - left) || 0;
      this.stand();
      return k >= 1 && this.v < 0.02;
    });
  }
  /** From where he stands down on his knee again, at that place. */
  async again(left: number, slip: number) {
    const { P, wrap } = this,
      { x, z, yaw } = this.site,
      dx = P.position.x - x,
      dz = P.position.z - z,
      a = dx * sin(yaw) + dz * cos(yaw) - NEAR,
      b = dx * cos(yaw) - dz * sin(yaw),
      from = P.yaw,
      turn = Math.atan2(sin(yaw + PI - from), cos(yaw + PI - from));
    let k = 0;
    P.root.add(wrap);
    P.pose = this.pose;
    P.posed = this.posed;
    this.v = this.moves = 0;
    P.setControl(false);
    void P.kneel(true);
    await this.m.until((dt) => {
      k = min(1, k + dt / 0.7);
      this.left = a + (left - a) * ease(k);
      this.slip = b + (slip - b) * ease(k);
      const s = this.spot();
      P.place(s.x, this.m.g.world.floorAt(s.x, s.z, P.position.y + 0.5), s.z, from + turn * ease(k));
      return k >= 1;
    });
    P.setControl(true);
  }
  /** Up from his knee; his hands and feet are his own. */
  rise() {
    this.work = null;
    this.end();
    void this.P.kneel(false);
  }
  private stand() {
    const P = this.P,
      s = this.spot();
    P.place(s.x, this.m.g.world.floorAt(s.x, s.z, P.position.y + 0.5), s.z, s.yaw);
  }
  /** Until he is there. */
  come() {
    return this.m.until((dt) => {
      this.step(dt);
      return this.mood === 'end';
    });
  }
  private turn(k: Mood) {
    this.mood = k;
    this.age = 0;
    if (k !== 'look' && k !== 'away') return;
    const [a, b] = k === 'look' ? LOOK : AWAY,
      kind = max(0, this.frights - KIND);
    /* never twice the same */ do this.secs = a + Math.random() * (b - a);
    while (abs(this.secs - this.last) < 0.25);
    this.last = this.secs;
    this.secs *= k === 'look' ? max(0.6, 1 - 0.12 * kind) : min(1.5, 1 + 0.12 * kind);
    if (k === 'away') this.side = -this.side;
    this.o.on?.(k === 'look' ? 'look' : 'nearer', this.frights);
  }
  private step(dt: number) {
    const m = this.m,
      I = m.g.input,
      P = this.P,
      y = I.move.y,
      haste = I.down('ShiftLeft') && y > 0.3,
      wants = Math.hypot(I.move.x, y) > 0.3;
    this.t += dt;
    this.age += dt;
    let v = 0;
    const watched =
      (this.mood === 'look' && this.age > GRACE + LONGER * max(0, this.frights - KIND)) ||
      (haste && this.mood !== 'light' && this.mood !== 'fright' && this.age > 0.35);
    if (this.mood === 'fright') {
      const k = this.age / FLIGHT;
      this.left = min(this.far, this.from + this.back * ease(k));
      if (k >= 1 && this.age > FLIGHT + 0.4) this.turn('look');
    } else if (this.mood === 'light') {
      if (wants && this.age > 1) this.shine!.stir(dt);
      if (this.shine!.over()) this.turn('away');
    } else if (watched && wants) this.scare();
    else {
      if (y > 0.3 && this.mood !== 'end') v = (haste ? HASTE : PACE) * min(1, y);
      if (this.mood === 'away' && this.age > this.secs) this.turn('sign');
      else if (this.mood === 'sign' && this.age > SIGN) this.turn('look');
      else if (this.mood === 'look' && this.age > this.secs) this.turn('away');
    }
    this.v += (v - this.v) * (1 - Math.exp(-(v ? 7 : 16) * dt));
    /* he shoves himself on, foot by foot */ const u = this.feet / STEP;
    this.left -= this.v * (0.65 + 0.7 * sin(PI * (u - Math.floor(u)))) * dt;
    if (!this.lit && this.left < LIGHT && this.o.light) {
      this.lit = true;
      this.left = max(this.left, LIGHT - 0.05);
      this.shine = this.o.light();
      this.turn('light');
    }
    if (this.left <= 0) {
      this.left = 0;
      this.turn('end');
    } else if (this.left < 0.7 && !this.close) {
      this.close = true;
      this.o.on?.('close', this.frights);
    }
    this.slip = this.aside * ease(this.left / this.far);
    const was = this.gone;
    this.gone = this.left;
    if (was) this.feet += was - this.left;
    this.stand();
  }
  private nearer = 0;
  /** The view comes nearer, over his right shoulder: the bread and Gorgak's ears are what he has to see. */
  private view(dt: number) {
    const F = (this.P.camera as Camera).frame,
      w = this.site.yaw + PI;
    this.nearer += ((this.holding ? 1 : 0) - this.nearer) * (1 - Math.exp(-2.5 * dt));
    const k = this.nearer;
    F.tight = 1 - 0.38 * k;
    F.fov = -14 * k;
    F.lean.set(sin(w) * 0.55 * k, -0.12 * k, cos(w) * 0.55 * k);
  }
  private close = false;
  private back = BACK;
  private scare() {
    this.frights++;
    this.from = this.left;
    this.back = this.frights > KIND + 2 ? 0.25 : this.frights > KIND ? 0.5 : BACK;
    this.v = 0;
    this.turn('fright');
    this.D.act('growl');
    this.D.body.do('bite');
    this.o.on?.('fright', this.frights);
  }
  /** What Gorgak does meanwhile: eyes, ears, teeth. */
  private wolf(dt: number) {
    if (!this.holding || this.work) return;
    const { D, P, mood } = this,
      B = D.body,
      h = P.position,
      e = this.seen,
      w = this.site.yaw + this.side * 1.15;
    if (mood === 'light') e.copy(B.position).add(V(sin(this.site.yaw), 1.6, cos(this.site.yaw)));
    else if (mood === 'away' || (mood === 'sign' && this.age < 0.25))
      e.set(B.position.x + sin(w) * 3, B.position.y + (this.side > 0 ? 0.15 : 0.6), B.position.z + cos(w) * 3);
    else if (mood === 'end') {
      e.copy(this.at);
      if (this.wrist) e.add(V(-sin(this.site.yaw + PI) * 0.22, 0.05, -cos(this.site.yaw + PI) * 0.22));
    } else e.set(h.x, h.y + 0.95, h.z);
    D.look(e, 0.4);
    const stern = mood === 'look' || mood === 'fright' ? 1 : mood === 'sign' ? this.age / SIGN : 0;
    B.alert += ((mood === 'light' ? 1 : 0.85 * stern) - B.alert) * (1 - Math.exp(-9 * dt));
    B.meek += ((mood === 'fright' ? 1 : mood === 'light' ? 0.5 : stern * 0.55 * (this.left / this.far)) - B.meek) * (1 - Math.exp(-9 * dt));
    /* far off he shows his teeth, near he only looks */ if (mood === 'look' && this.age < dt * 1.5 && this.left > 1.4) B.do('growl');
    if (mood === 'away' && this.age < dt * 1.5 && this.side > 0) B.do('sniff');
  }
  private pose = (r: Rig, dt: number) => {
    const H = this.hands,
      scared = this.mood === 'fright' ? sin(PI * clamp(this.age / FLIGHT)) : 0,
      go = clamp(abs(this.v) / PACE);
    this.held = clamp(this.held + (this.holding ? dt : -dt) / 1.3);
    this.lean += (0.3 + 0.12 * go + 0.1 * (1 - this.left / this.far) - 0.3 * scared - this.lean) * (1 - Math.exp(-5 * dt));
    H.upright = true;
    if (this.work) H.bend(this.work(H, r, dt));
    else if (this.held > 0) {
      const k = ease(this.held / 0.4),
        far = this.hand ? 1 : ease((this.held - 0.45) / 0.55);
      H.bend((this.hand ? 0.95 : this.lean) * k);
      const near = ease(1 - this.left / 0.9),
        low = ease(this.lower);
      /* the bread far out and low, no threat, where the view behind him sees it; the other hand on the knee that is up */ H.body(
        1,
        this.hand ?? V(-0.02, 1, 0.19).lerp(V(-0.33 + 0.17 * near, 0.84 - 0.1 * scared - 0.17 * low, 0.55 - 0.18 * scared + 0.09 * low), far),
        {
          f: V(0.12, 0.02, 1),
          n: V(0.05, 1, 0.05),
          grip: this.hand ? 0.5 : 0.18,
          quick: this.hand ? 14 : 7,
          w: k,
        },
      );
      H.body(0, V(0.17, 0.56, 0.4), { f: V(-0.1, -0.35, 1), n: V(-0.15, -1, -0.2), grip: 0.25, quick: 7, w: k });
    }
    if (this.taking) this.lower = clamp(this.lower + dt / 1.3);
    H.apply(r, dt);
    /* his face is with the wolf */ r.lookPitch = this.work ? -0.35 : -0.12 - 0.2 * ease(this.lower);
    this.walk(r);
  };
  /** The foot stays where it stands while he shoves himself over it, then it goes ahead; the knee is drawn after. */
  private walk(r: Rig) {
    const s = r.bs,
      u = this.feet / STEP,
      p = u - Math.floor(u),
      /* it stands two thirds of the way */ z = p < 0.66 ? STEP * (0.33 - p) : STEP * (-0.33 + 0.66 * ease((p - 0.66) / 0.34)),
      up = p < 0.66 ? 0 : 0.05 * sin((PI * (p - 0.66)) / 0.34),
      moves = this.moves;
    this.moves = clamp(moves + (abs(this.v) > 0.03 || this.mood === 'fright' ? 0.06 : 0));
    r.footW[0] = r.kneel >= 1 ? this.moves : 0;
    if (!r.footW[0]) return;
    const P = this.P,
      a = P.yaw,
      f = r.footT[0].set(0.13 * s, 0, 0.37 * s + z);
    f.y =
      r.lib.ankle * s +
      up +
      this.m.g.world.floorAt(P.position.x + sin(a) * f.z + cos(a) * f.x, P.position.z + cos(a) * f.z - sin(a) * f.x, P.position.y + 0.5) -
      P.position.y;
  }
  private moves = 0;
  /** where he holds it instead, seen from his feet; for the memory */ hand: THREE.Vector3 | null = null;
  private lower = 0;
  private taking = false;
  /** He holds it out lower; Gorgak smells the bread, then the hand. True the moment his teeth close on it. */
  async take() {
    const { m, D } = this,
      B = D.body;
    this.taking = true;
    B.do('sniff');
    m.g.audio.play('wolf_paws', { pos: B.position, vol: 0.2 });
    await m.wait(1.9);
    /* the hand behind the bread */ this.wrist = true;
    await m.wait(1);
    this.wrist = false;
    B.food = this.at;
    B.do('eat');
    await m.until(() => B.part >= TAKES);
    B.food = this.at.clone();
  }
  private wrist = false;
  private posed = (r: Rig) => {
    const w = this.wrap;
    /* both come out of his jacket */ w.visible = this.wrapIn !== null && (this.held > 0.42 || !!this.work);
    if (w.visible) r.palm(this.wrapIn!, w.position);
    if (this.loaf.parent !== this.P.root) return;
    this.loaf.visible = this.held > 0.42;
    r.palm(1, this.loaf.position);
    this.loaf.position.y += 0.022;
    this.loaf.rotation.set(0, 0.25, 0);
    this.loaf.getWorldPosition(this.at);
  };
  /** His arms sink; the scene goes on without the bread. */
  down() {
    this.holding = false;
  }
  end() {
    const P = this.P;
    this.holding = false;
    this.loaf.removeFromParent();
    this.wrap.removeFromParent();
    Object.assign((P.camera as Camera).frame, { tight: 1, fov: 0 }).lean.set(0, 0, 0);
    if (P.pose !== this.pose) return;
    P.pose = P.posed = null;
    if (P.rig) P.rig.palms[0].w = P.rig.palms[1].w = P.rig.footW[0] = 0;
  }
}
/** length of one shove, metres */ const STEP = 0.32;
