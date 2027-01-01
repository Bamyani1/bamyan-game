import * as THREE from 'three';
import type { Hero } from '../../../../actors/player';
import type { Rig } from '../../../../actors/rig';
import { SOLID } from '../../../../core/physics';
import type { Game } from '../../../../core/types';
import type { Front } from '../../../chapter2/rope';
import { clamp, ease } from '../../hands';
import type { Hold, Line, Lot, Pitch } from './holds';
import type { Stone } from './stone';
/** Up a rock with hands and feet. He may go anywhere beside the line of a pitch; each hand looks for the next hold there, each foot for a hold or the bare rock, and the body hangs between them. Nothing open fits: the free climbing code there is for three.js moves spiders, and the free recordings of climbing are for a flat wall. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  _a = V(),
  _b = V(),
  _n = V(),
  _q = new THREE.Quaternion();
/** how far he may leave the line, m */ const WIDE = 0.55,
  /** his hips stand this far off the rock */ OFF = 0.36,
  HANDS = 1.66,
  /** a leap goes at most so far */ FAR = 1.9;
interface Limb {
  /** where it is, on the face */ p: THREE.Vector3;
  from: THREE.Vector3;
  to: THREE.Vector3;
  /** 0..1 on its way */ u: number;
  hold: Hold | null;
  /** seconds it has been there */ t: number;
}
export interface Want {
  x: number;
  y: number;
  leap: boolean;
}
export class Climber {
  /** strength in his hands, 0..1 */ grip = 1;
  /** metres along the line */ s = 0;
  leaps = 0;
  /** climbs, flies, or is done: over the edge, off at the foot, or falling */ state: 'on' | 'leap' | 'top' | 'foot' | 'fall' = 'on';
  private v = { x: 0, y: 0 };
  private limbs: Limb[];
  private hang: NonNullable<Hero['roped']>;
  private P: Hero;
  private lean = 0;
  private z: number;
  private sway = 0;
  private in = 0;
  private start: { p: THREE.Vector3; yaw: number; dur: number; over: boolean } | null;
  private jump: { x0: number; y0: number; x1: number; y1: number; t: number; short: boolean } | null = null;
  private cycle = 0;
  private tired = 0;
  constructor(
    private g: Game,
    private front: Front,
    private stone: Stone,
    private line: Line,
    private pitch: Pitch,
    private holds: Hold[],
    private lot: Lot,
    /** height of the edge over him */ readonly top: number,
    public x: number,
    public y: number,
    /** he comes from above */ down: boolean,
  ) {
    const P = (this.P = g.player as unknown as Hero);
    this.z = this.body();
    this.start = { p: P.p.clone(), yaw: P.yaw, dur: down ? 1.3 : 0.55, over: down };
    this.limbs = [0, 1, 2, 3].map(() => ({ p: V(), from: V(), to: V(), u: 1, hold: null, t: 0 }));
    this.limbs.forEach((l, i) => {
      l.hold = this.aim(i, 0, 0, l.p);
      l.to.copy(l.p);
    });
    this.s = line.near(x, y).s;
    this.hang = { p: V(), yaw: P.yaw, lean: 0, eye: [0.5, 0.15, 1.3, front.yaw + Math.PI] };
    P.lent = true;
    P.pose = (r) => this.pose(r);
    P.posed = null;
    P.roped = this.hang;
    this.place(0);
  }
  /** He hangs with the left and right hand on holds and the rock, for the tests. */
  get at() {
    return this.limbs.map((l) => l.p);
  }
  private get flue() {
    return this.pitch.flue;
  }
  /** Sets his lean and gives the place of his feet out from the face. */
  private body() {
    const { x, y } = this;
    if (this.flue) {
      this.lean = 0.12;
      return this.stone.out(x, y + 0.7, y + 1.3, 0.1) + 0.46;
    }
    const lo = this.stone.out(x, y + 0.4, y + 0.9, 0.32),
      hi = Math.max(lo - 0.25, this.stone.out(x, y + 1, y + 1.7));
    this.lean = Math.max(-0.3, Math.min(0.2, Math.atan((hi - lo) / 0.6)));
    return lo + OFF - 0.65 * Math.tan(this.lean);
  }
  /** Where a limb wants to be, for a body that is dx, dy further on. */
  private aim(i: number, dx: number, dy: number, o: THREE.Vector3): Hold | null {
    const side = i % 2 ? 1 : -1,
      x = this.x + dx,
      y = this.y + dy;
    if (this.flue) {
      /* he looks to the right: his feet on that side, his back on the other, one hand on each */ const right = i !== 1,
        h = i === 0 ? 1.28 : i === 1 ? 0.98 : i === 2 ? 0.62 : 0.84,
        z = this.z + (i === 0 ? -0.16 : i === 1 ? 0.3 : i === 2 ? -0.1 : 0.1),
        d = this.front.turn(_a.set(right ? 1 : -1, 0, 0)),
        hit = this.g.physics.raycast(this.front.out(_b.set(x, y + h, z)), d, 1.2, SOLID);
      o.set(x + (right ? 1 : -1) * (hit?.dist ?? this.flue), y + h, z);
      return null;
    }
    const X = x + side * (i < 2 ? 0.21 : 0.15),
      Y = y + (i < 2 ? HANDS : 0.24);
    let best: Hold | null = null,
      far = i < 2 ? 0.34 : 0.22;
    for (const h of this.holds) {
      if (h.gone || (i < 2 && side * (h.x - x) < -0.08) || (i > 1 && side * (h.x - x) < 0)) continue;
      /* big ones draw the hands */ const d = Math.hypot(h.x - X, (h.y - Y) * 0.8) * (i < 2 && h.r > 0.09 ? 0.55 : 1);
      if (d < far) {
        far = d;
        best = h;
      }
    }
    const q = best ?? { x: X, y: Math.min(Y, this.top + 0.02), r: 0 };
    /* on the edge of a ledge the hand lies on the edge, not behind it */ o.set(q.x, q.y + q.r * 0.5, Math.max(this.stone.z(q.x, q.y), i < 2 ? this.stone.out(q.x, q.y - 0.3, q.y, 0.05) - 0.1 : -1e9) + q.r);
    return best;
  }
  private go(i: number, dx = 0, dy = 0) {
    const l = this.limbs[i];
    l.from.copy(l.p);
    l.hold = this.aim(i, dx, dy, l.to);
    l.u = l.t = 0;
  }
  /** Is this body place on the pitch, and not in a stretch without holds? */
  private free(x: number, y: number) {
    const { s, d } = this.line.near(x, y);
    return d < WIDE && !(this.pitch.gaps ?? []).some(([a, b]) => s > a && s < b);
  }
  /** The farthest place that way with holds, past a stretch without. */
  private find(dx: number, dy: number) {
    const m = Math.hypot(dx, dy) || 1;
    let best: [number, number] | null = null,
      bd = 0;
    for (let s = 0; s <= this.line.len; s += 0.08) {
      const [x, y] = this.line.at(s),
        ex = x - this.x,
        ey = y - this.y,
        d = Math.hypot(ex, ey);
      if (d < 0.7 || d > FAR || (ex * dx + ey * dy) / (d * m) < 0.72 || !this.free(x, y) || y + HANDS > this.top + 0.1) continue;
      const k = d > 1.3 && bd > 0 ? 0 : d;
      if (k > bd) {
        bd = k;
        best = [x, y];
      }
    }
    return best;
  }
  private leap(w: Want) {
    const to = this.find(w.x, w.x || w.y ? w.y : 1);
    if (!to) return;
    this.jump = { x0: this.x, y0: this.y, x1: to[0], y1: to[1], t: 0, short: this.grip < 0.12 };
    this.state = 'leap';
    this.leaps++;
    this.grip = Math.max(0, this.grip - 0.16);
    this.g.audio.play('jump', { vol: 0.7 });
    this.g.audio.play('cloth', { vol: 0.6 });
  }
  tick(dt: number, w: Want) {
    if (this.state === 'fall' || this.state === 'top' || this.state === 'foot') return;
    this.in = Math.min(1, this.in + dt / (this.start?.dur ?? 1));
    if (this.in < 1) return this.place(dt);
    this.start = null;
    if (this.state === 'leap') this.fly(dt);
    else this.move(dt, w);
    this.s = this.line.near(this.x, this.y).s;
    this.reach(dt);
    this.place(dt);
    if (this.grip <= 0 && this.state === 'on') this.state = 'fall';
  }
  private move(dt: number, w: Want) {
    const hard = this.pitch.hard,
      weak = this.grip < 0.25 ? 0.75 : 1,
      top = this.flue ? 0.52 : [0, 0.72, 0.62, 0.55][hard],
      pull = this.flue ? 0.25 + 0.75 * Math.sin(this.cycle * 3.4) ** 2 : 1,
      on = Math.hypot(w.x, w.y) > 0.3,
      wx = this.flue || !on ? 0 : w.x * top * 0.85 * weak,
      wy = on ? w.y * top * weak * pull : 0,
      k = 1 - Math.exp(-7 * dt);
    this.v.x += (wx - this.v.x) * k;
    this.v.y += (wy - this.v.y) * k;
    if (on) this.cycle += dt;
    const x = this.x + this.v.x * dt,
      y = this.y + this.v.y * dt;
    /* along the edge of where he may go he slides on */ if (this.free(x, y)) [this.x, this.y] = [x, y];
    else if (this.free(this.x, y)) this.y = y;
    else if (this.free(x, this.y)) this.x = x;
    else {
      const { s, d } = this.line.near(x, y),
        [a, b] = this.line.at(s);
      if (d > WIDE - 0.05 && this.free(x + (a - x) * 0.1, y + (b - y) * 0.1)) {
        this.x = x + (a - x) * 0.1;
        this.y = y + (b - y) * 0.1;
      } else this.v.x = this.v.y = 0;
    }
    /* his strength: a big hold or a wall behind his back gives it back */ const rest = this.rested,
      n = Math.hypot(this.v.x, this.v.y);
    this.grip = clamp(this.grip + dt * (this.flue ? (n > 0.1 ? -0.012 : 0.05) : rest && n < 0.1 ? 0.3 : -(n > 0.1 ? [0, 0.026, 0.042, 0.054] : [0, 0.008, 0.02, 0.032])[hard]));
    for (const i of [0, 1]) {
      const l = this.limbs[i];
      if (!l.hold?.loose || l.hold.gone || l.u < 1) continue;
      if (l.t > 0.55) {
        this.lot.drop(l.hold);
        this.grip = Math.max(0, this.grip - 0.17);
        this.g.audio.play('hurt', { vol: 0.4 });
        this.P.camera.shake(0.5, 0.3);
        this.go(i);
      }
    }
    if (w.leap && !this.flue) this.leap(w);
    if (this.y > this.top - 1.72 && w.y > 0.3) this.state = 'top';
    else if (this.y <= this.line.at(0)[1] + 0.02 && w.y < -0.3) this.state = 'foot';
  }
  /** Both hands are on big holds. */
  get rested() {
    return [0, 1].every((i) => (this.limbs[i].hold?.r ?? 0) >= 0.095);
  }
  private fly(dt: number) {
    const j = this.jump!;
    /* he sinks a little first, then he goes */ j.t += dt;
    const k = clamp((j.t - 0.16) / 0.4),
      e = k * (2 - k);
    this.x = j.x0 + (j.x1 - j.x0) * e;
    this.y = j.y0 + (j.y1 - j.y0) * e - 0.09 * Math.sin(clamp(j.t / 0.2) * Math.PI);
    if (j.short && k > 0.75) {
      this.state = 'fall';
      return;
    }
    for (const i of [0, 1, 2, 3]) {
      const l = this.limbs[i];
      if (j.t - dt < (i < 2 ? 0.22 : 0.16) && j.t >= (i < 2 ? 0.22 : 0.16)) {
        l.from.copy(l.p);
        const [x, y] = [this.x, this.y];
        [this.x, this.y] = [j.x1, j.y1];
        l.hold = this.aim(i, 0, 0, l.to);
        [this.x, this.y] = [x, y];
        l.u = l.t = 0;
      }
    }
    if (j.t > 0.66) {
      this.jump = null;
      this.state = 'on';
      this.v.x = this.v.y = 0;
      this.g.audio.play('land', { vol: 0.35, rate: 1.3 });
    }
  }
  /** One hand and the foot across from it at a time. */
  private reach(dt: number) {
    const L = this.limbs,
      n = Math.hypot(this.v.x, this.v.y),
      fast = this.jump ? 0.3 : 0.34 - 0.12 * clamp(n / 0.6);
    L.forEach((l, i) => {
      if (l.u >= 1) {
        l.t += dt;
        return;
      }
      l.u = Math.min(1, l.u + dt / (this.jump && i > 1 ? 0.42 : fast));
      const e = ease(l.u);
      l.p.lerpVectors(l.from, l.to, e);
      l.p.z += Math.sin(l.u * Math.PI) * (i < 2 ? 0.1 : 0.13);
      if (l.u >= 1) this.g.audio.play(i < 2 ? 'cloth' : 'step_rock', { pos: this.front.out(_a.copy(l.p)), vol: i < 2 ? 0.25 : 0.4, rate: 1.1 });
    });
    if (this.jump) return;
    const lead = 0.3,
      dx = n > 0.05 ? (this.v.x / n) * lead * 0.7 : 0,
      dy = n > 0.05 ? (this.v.y / n) * lead : 0,
      busyH = L[0].u < 1 || L[1].u < 1,
      busyF = L[2].u < 1 || L[3].u < 1;
    for (const pair of [
      [0, 1],
      [2, 3],
    ]) {
      if (pair[0] ? busyF : busyH) continue;
      let worst = n > 0.05 ? 0.17 : 0.3,
        who = -1;
      for (const i of pair) {
        /* how far it has stayed behind the middle of its reach */ const q = L[i],
          home = this.flue ? [1.28, 0.98, 0.62, 0.84][i] : i < 2 ? HANDS : 0.24,
          side = this.flue ? 0 : (i % 2 ? 1 : -1) * (i < 2 ? 0.21 : 0.15),
          ex = this.flue ? 0 : this.x + side - q.p.x,
          ey = this.y + home - q.p.y,
          late = n > 0.05 ? (ex * this.v.x + ey * this.v.y) / n : Math.hypot(ex, ey) - 0.12,
          other = L[i % 2 ? i - 1 : i + 1];
        if (late > worst && other.t > 0.04) {
          worst = late;
          who = i;
        }
      }
      if (who < 0) continue;
      this.go(who, dx, dy);
      /* no better place for it */ if (L[who].to.distanceTo(L[who].p) < 0.05) L[who].u = 1;
    }
  }
  private place(dt: number) {
    const H = this.hang,
      k = dt ? 1 - Math.exp(-9 * dt) : 1,
      was = this.lean,
      z = this.body();
    this.z += (z - this.z) * k;
    this.lean = was + (this.lean - was) * k;
    const pull = this.limbs[0].u < 1 ? 1 : this.limbs[1].u < 1 ? -1 : 0;
    this.sway += (pull * 0.05 - this.sway) * (dt ? 1 - Math.exp(-6 * dt) : 1);
    const out = this.jump ? 0.16 * Math.sin(clamp((this.jump.t - 0.1) / 0.5) * Math.PI) : 0;
    this.front.out(H.p.set(this.flue ? this.x - this.flue + 0.36 : this.x + this.sway, this.y, this.z + out));
    let yaw = this.front.yaw + (this.flue ? Math.PI / 2 : Math.PI - this.sway * 1.6),
      lean = this.lean;
    const S = this.start;
    if (S && this.in < 1) {
      const e = ease(this.in);
      _a.copy(H.p);
      H.p.lerpVectors(S.p, _a, e);
      /* from above he turns round on the edge, goes over it and then down */ if (S.over) {
        const y = ease(clamp(this.in * 1.7 - 0.7)),
          h = ease(clamp(this.in * 1.5));
        H.p.set(S.p.x + (_a.x - S.p.x) * h, S.p.y + (_a.y - S.p.y) * y, S.p.z + (_a.z - S.p.z) * h);
      }
      yaw = S.yaw + Math.atan2(Math.sin(yaw - S.yaw), Math.cos(yaw - S.yaw)) * ease(clamp(this.in * 1.6));
      lean *= e;
    }
    H.yaw = yaw;
    H.lean = lean;
    H.eye![3] = this.front.yaw + Math.PI;
    this.P.position.copy(H.p);
    this.front.turn(this.P.velocity.set(this.v.x, this.v.y, 0));
  }
  private pose(r: Rig) {
    const R = this.P.root,
      flue = !!this.flue,
      w = this.start ? ease(clamp(this.start.over ? this.in * 2.5 - 1.5 : this.in * 1.6)) : 1,
      /* weak hands tremble */ weak = clamp((0.3 - this.grip) / 0.3);
    this.tired += (weak - this.tired) * 0.05;
    R.updateMatrixWorld();
    _q.copy(R.quaternion).invert();
    r.speed = 0;
    r.ikOn = 0;
    r.bend = flue ? 0.25 : 0.1;
    r.lookPitch = flue ? 0.35 : this.v.y < -0.1 ? -0.5 : 0.35;
    r.lookYaw = clamp(-this.v.x, -0.6, 0.6);
    const dir = (o: THREE.Vector3, x: number, y: number, z: number) => this.front.turn(o.set(x, y, z)).applyQuaternion(_q).normalize();
    this.limbs.forEach((l, i) => {
      const s = i % 2 ? 1 : -1;
      if (i < 2) {
        const o = r.palms[i],
          far = Math.sin(Math.min(1, l.u) * Math.PI);
        this.front.out(_a.copy(l.p));
        _a.y += Math.sin(this.g.time * 31 + i * 2) * 0.008 * this.tired;
        R.worldToLocal(o.p.copy(_a));
        if (flue) {
          dir(o.f, 0, i ? -0.5 : 1, i ? 0.6 : 0.2);
          dir(o.n, i ? -1 : 1, 0, 0);
          o.grip = 0.05;
          if (i) dir((o.elbow ??= V()), 0.3, 0.1, 1);
          else o.elbow = undefined;
        } else {
          dir(o.f, -s * 0.12, 1, -0.35);
          dir(o.n, 0, -0.35, -1);
          o.grip = 0.5 - 0.35 * far;
          dir((o.elbow ??= V()), s * 0.55, -0.8, 0.25);
        }
        o.w = o.dir = w;
      } else {
        const k = i - 2;
        if (flue) R.worldToLocal(this.front.out(r.footT[k].copy(l.p).add(_b.set(-0.09, 0, 0))));
        else {
          this.stone.n(l.p.x, l.p.y, _n);
          R.worldToLocal(this.front.out(r.footT[k].copy(l.p).add(_b.set(0, 0.07, 0.17 + 0.05 * Math.max(0, _n.y)))));
        }
        r.footW[k] = w;
        r.footTilt[k] = flue ? 1.15 : 0.3;
        r.kneeOut[k] = flue ? 0.15 : 0.75;
      }
    });
  }
  end() {
    const P = this.P,
      r = P.rig;
    if (P.roped === this.hang) P.roped = null;
    P.lent = false;
    P.pose = P.posed = null;
    if (!r) return;
    for (const i of [0, 1]) {
      r.footW[i] = r.footTilt[i] = r.kneeOut[i] = r.palms[i].w = 0;
      r.palms[i].elbow = undefined;
    }
    r.bend = 0;
  }
}
