// Getting over things: which wall he can take, the climb itself, the jump and the landing. No clip fits, because it depends on where the wall is: the feet and hands go to real places and the body follows.
import * as THREE from 'three';
import { G, RAPIER, SOLID, groups } from '../core/physics';
import { next } from '../core/next';
import { PACE } from '../combat/view/link';
import type { Hero } from './player';
import type { Rig } from './rig';
import { ShutIn } from './shut';
import { surface } from './ground';

/** the body in the way of things: a capsule, its radius and half its straight part; and how fast he falls, m/s² */ export const R = 0.28,
  HH = 0.58,
  GRAV = 13.5;
/** the highest edge he can pull himself up to */ const REACH = 2.05;
/** a jump lifts him this far, m; and the steepest ground that carries him, as the height of its normal: 50 degrees, as in the hero's own walk */ const LEAP = 0.84,
  FLAT = 0.64;
const V = () => new THREE.Vector3(),
  clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  ease = (x: number) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  },
  part = (u: number, a: number, b: number) => ease((u - a) / (b - a));
const _a = V(),
  _b = V(),
  _c = V(),
  _v = V(),
  _w = V(),
  _d = V(),
  DOWN = new THREE.Vector3(0, -1, 0);

/** From A to B in an arc whose middle passes at the height `over`. */
const arc = (A: THREE.Vector3, B: THREE.Vector3, over: number, k: number, out: THREE.Vector3, late = 1) => {
  const c = Math.max(2 * over - (A.y + B.y) / 2, (A.y + B.y) / 2);
  out.lerpVectors(A, B, k);
  k = Math.pow(k, late);
  const i = 1 - k;
  out.y = i * i * A.y + 2 * i * k * c + k * k * B.y;
  return out;
};

/** Through heights `ys` at the times `xs`, without a stop on the way and without going past them. */
function path(x: number, xs: number[], ys: number[]) {
  const n = xs.length - 1;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n]) return ys[n];
  let i = 0;
  while (x > xs[i + 1]) i++;
  const d = (k: number) => (ys[k + 1] - ys[k]) / (xs[k + 1] - xs[k]),
    m = (k: number) => {
      if (k === 0 || k === n) return 0;
      const a = d(k - 1),
        b = d(k);
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    },
    w = xs[i + 1] - xs[i],
    t = (x - xs[i]) / w,
    q = 1 - t;
  return ys[i] * q * q * (1 + 2 * t) + ys[i + 1] * t * t * (3 - 2 * t) + m(i) * w * t * q * q - m(i + 1) * w * t * t * q;
}

/** Up the wall and over its edge, no higher than it takes: first up, then in. */
const rim = (A: THREE.Vector3, B: THREE.Vector3, over: number, k: number, out: THREE.Vector3) => {
  const on = ease((k - 0.35) / 0.65),
    up = ease(k / 0.6);
  out.lerpVectors(A, B, on);
  out.y = A.y + (over - A.y) * up + (B.y - over) * ease((k - 0.6) / 0.4);
  return out;
};

export interface Edge {
  /** where he stands */ from: THREE.Vector3;
  /** where he ends */ to: THREE.Vector3;
  /** the way he goes, level */ dir: THREE.Vector3;
  /** the near edge of the wall */ edge: THREE.Vector3;
  /** height of its top */ top: number;
  thick: number;
  /** down on the other side */ over: boolean;
  speed: number;
}
/** Over a low wall with a foot and a hand on it, onto a ledge, or up a wall as high as he can reach. */
export class Climb {
  t = 0;
  dur: number;
  readonly high: boolean;
  private foot: [THREE.Vector3, THREE.Vector3] | null = null;
  private lead = 0;
  private side = V();
  private h: number;
  private out = 0;
  private ankle = 0.1;
  /** the palms are led from here */ private mine = false;
  /** where they were, and for how long they are led */ private was: ({
    p: THREE.Vector3;
    f: THREE.Vector3;
    n: THREE.Vector3;
    w: number;
    grip: number;
  } | null)[] = [null, null];
  private led = 0;
  /** 0 out of a stand, 1 out of a run: then the foot needs longer up to the wall and rises late, under the hip and not through it */ private fast: number;
  constructor(public e: Edge) {
    this.h = e.top - e.from.y;
    this.high = this.h > 1.15;
    this.dur = this.high ? 0.76 + 0.38 * this.h : Math.max(0.44, 0.52 + 0.22 * this.h - e.speed * 0.022);
    this.side.set(e.dir.z, 0, -e.dir.x);
    this.fast = clamp((e.speed - 1.5) / 2.5);
  }
  /** Where he is, at the time u from 0 to 1. */
  at(u: number, out: THREE.Vector3) {
    const { from, to, edge, dir, top, over } = this.e;
    if (!this.high) {
      const peak = over ? top - 0.14 : to.y,
        up = over ? 0.52 : 0.72;
      out.lerpVectors(from, to, u * 0.7 + ease(u) * 0.3);
      out.y =
        u < up
          ? from.y +
            (peak - from.y) *
              part(u, Math.max(0.2 * Math.min(1, this.h / 0.8), 0.18 * Math.max(0, 1.2 - this.h)), up) /* the foot is up there first, then it lifts him */
          : peak + (to.y - peak) * Math.pow((u - up) / (1 - up), 1.6);
      return out;
    }
    _a.copy(edge).addScaledVector(dir, -0.3);
    const near = part(u, 0, 0.2),
      on = part(u, 0.56, 0.94);
    out.set(from.x + (_a.x - from.x) * near, 0, from.z + (_a.z - from.z) * near);
    out.x += (to.x - out.x) * on;
    out.z += (to.z - out.z) * on;
    /* he gathers, pulls until his belly is at the edge, presses until it is over it, and stands up over the front foot */ const L = top - from.y;
    out.y = from.y + path(u, [0, 0.13, 0.42, 0.62, 0.8, 0.97], [0, -0.05, Math.max(0.02, L - 1.08), Math.max(0.3, L - 0.62), L - 0.3, to.y - from.y]);
    return out;
  }
  private spot(ahead: number, side: number, y: number, out: THREE.Vector3) {
    const { edge, dir } = this.e;
    return out
      .copy(edge)
      .addScaledVector(dir, ahead)
      .addScaledVector(this.side, side)
      .setY(y + this.ankle);
  }
  /** Feet and hands for this picture. Returns false when nothing is left to hold. */
  pose(r: Rig, root: THREE.Object3D, u: number, dt: number) {
    const { e, h } = this;
    root.updateMatrixWorld();
    if (!this.foot) {
      this.foot = [r.bone('L_Foot', V()), r.bone('R_Foot', V())];
      const d = (i: number) => this.foot![i].dot(e.dir);
      this.lead = d(0) > d(1) + 0.12 ? 1 : 0;
      /* the rear foot swings up, the front one pushes off */ this.ankle = r.lib.ankle * r.bs;
    }
    if (u >= 1) this.out += dt / 0.13;
    const keep = 1 - ease(this.out);
    if (this.out >= 1) {
      this.free(r);
      return false;
    }
    for (let i = 0; i < 2; i++) {
      const s = i ? -0.11 : 0.11,
        first = i === this.lead,
        A = this.foot[i],
        on = Math.min(0.16, e.thick / 2),
        P = _b,
        q = this.fast;
      if (q > 0 && u * 12 + 0.25 < 1) r.bone(i ? 'R_Foot' : 'L_Foot', A); /* a foot still on its way is caught, not pulled back */
      if (this.high) {
        const F = first ? [0.1, 0.27, 0.42, 0.63] : [0.27, 0.5, 0.66, 0.9],
          hip = root.position.y + r.local(i ? 'R_Thigh' : 'L_Thigh', _c).y;
        /* the front foot finds the wall, the other one pushes off the ground and then off the wall; none is left behind by the hips */ this.spot(
          -0.15,
          s,
          first ? Math.max(e.from.y + 0.2, e.top - 1.2) : Math.max(e.from.y + 0.3, e.top - 0.72),
          _a,
        );
        const low = hip - 0.8 * r.bs;
        if (u < F[2]) {
          arc(A, _a, Math.max(A.y, _a.y), part(u, F[0], F[1]), P);
          P.y = Math.max(P.y, low);
        } else {
          _a.y = Math.max(_a.y, low);
          if (first) this.spot(on, s, e.top, _c);
          else this.land(s, 0, _c);
          rim(_a, _c, e.top + this.ankle + 0.05, part(u, F[2], F[3]), P);
        }
        if (first && e.over && u > 0.84) {
          this.land(s, 0.1, _a);
          arc(_c, _a, _c.y, part(u, 0.84, 1), P);
        }
      } else if (first) {
        this.spot(on, s, e.top, _c);
        arc(A, _c, e.top + this.ankle + 0.08, part(u, 0.01, 0.34 + 0.1 * q), P, 1 + 0.8 * q);
        if (e.over && u > 0.66) {
          this.land(s, 0.3, _a);
          arc(_c, _a, e.top + this.ankle + 0.05, part(u, 0.66, 1), P);
        }
      } else {
        this.land(s, e.over ? -0.02 : 0, _c);
        arc(A, _c, e.top + this.ankle + 0.16, part(u, 0.33, 0.92), P);
      }
      const f = root.worldToLocal(r.footT[i].copy(P));
      r.local(i ? 'R_Thigh' : 'L_Thigh', _c);
      const z = f.z - _c.z,
        near = 0.42 * r.bs;
      /* never through the hip: under it, and up in front of it */ {
        const lim = _c.y - near + (z * z) / near,
          d = lim - f.y,
          m = 0.08 * q;
        f.y = d >= m ? f.y : d <= -m ? lim : lim - ((d + m) * (d + m)) / (4 * m);
      }
      r.footW[i] = Math.min(1, u * 12 + 0.25) * keep;
      // hands on the edge: one for a low wall, both for a high one
      const both = h > 0.6,
        w =
          h < 0.5
            ? 0
            : this.high
              ? part(u, 0, 0.16) * (1 - part(u, 0.68, 0.82))
              : (both || i !== this.lead ? 1 : 0) * part(u, 0.02, 0.2 + 0.1 * q) * (1 - part(u, 0.5, 0.68));
      this.spot(0.06, i ? -0.24 : 0.24, e.top + 0.015 - this.ankle, _a);
      const o = r.palms[i];
      if (!this.mine) this.was[i] = o.w > 0.01 ? { p: o.p.clone(), f: o.f.clone(), n: o.n.clone(), w: o.w, grip: o.grip } : null;
      root.worldToLocal(o.p.copy(_a));
      o.f.set(i ? 0.25 : -0.25, 0.1, 1).normalize();
      o.n.set(0, -1, 0.1).normalize();
      o.dir = 1;
      o.grip = 0.12;
      o.w = w;
      const b = this.was[i],
        k = ease(this.led / 0.17);
      if (b && k < 1) {
        /* the hand was up already, in a greeting or at a gun: it goes on from there and doesn't drop first */ o.w = b.w + (w - b.w) * k;
        o.p.lerpVectors(b.p, _c.copy(o.p), k);
        o.f.lerpVectors(b.f, _c.copy(o.f), k).normalize();
        o.n.lerpVectors(b.n, _c.copy(o.n), k).normalize();
        o.grip = b.grip + (0.12 - b.grip) * k;
      }
    }
    this.led += dt;
    this.mine = true;
    r.bow(this.high ? 0.8 * part(u, 0.34, 0.6) * (1 - part(u, 0.74, 0.96)) : (0.2 + 0.35 * h) * part(u, 0, 0.3) * (1 - part(u, 0.55, 1)));
    return true;
  }
  /** where a foot comes down in the end */ private land(side: number, ahead: number, out: THREE.Vector3) {
    return out
      .copy(this.e.to)
      .addScaledVector(this.side, side)
      .addScaledVector(this.e.dir, ahead)
      .setY(this.e.to.y + this.ankle);
  }
  free(r: Rig) {
    r.footW[0] = r.footW[1] = r.handW[0] = r.handW[1] = 0;
    if (this.mine) r.palms[0].w = r.palms[1].w = 0;
    this.mine = false;
  }
}

/** Walls, jumps and landings: what stands in front of him that he can get over, and how he gets there. It knows the hero and leads his body while he climbs. */
export class Over {
  constructor(private h: Hero) {}
  air = 0;
  fallV = 0;
  private jumpBuf = 0;
  private jumpT = -1;
  vault: Climb | null = null;
  hang: Climb | null = null;
  private feel = 0;
  private felt = false;
  /** Hands, feet or a knee on something, for whoever makes it heard. */
  touch(kind: 'vault' | 'climb' | 'land' | 'kneel' | 'slide', hard: number) {
    if (next.on)
      this.h.g.emit('body:move', { kind, pos: this.h.position.clone(), surface: this.h.wade ? 'water' : surface(this.h.g, this.h.p), hard: clamp(hard) });
  }
  land(v: number) {
    this.h.g.emit('player:land', { speed: v });
    this.h.camera.own.land(v);
    this.touch('land', (v - 1.5) / 7);
    const r = this.h.rig;
    this.h.knees.land(v);
    if (v > 9.4) this.h.damage((v - 9.4) * 11);
    if (this.h.state === 'dead' || this.h.limp) return;
    if (v > 10.5) {
      this.h.stun = 0;
      this.h.down = 0;
      this.h.knock(_w.copy(this.h.p).add(_d.set(Math.sin(this.h.yaw), 0, Math.cos(this.h.yaw))), 0.5);
      this.h.camera.shake(0.8, 0.4);
      return;
    }
    /* lying, or in a scene: that clip goes on */ if (this.h.down > 0 || this.h.busy) return;
    if (v > 6.6) {
      this.h.stun = 0.38;
      this.h.s *= 0.3;
      r?.play('land', { fade: 0.05, speed: 1.15 });
      this.h.camera.shake(0.4, 0.25);
    } else if (this.h.s < 1) r?.play('land', { fade: 0.06, speed: 1.6, from: 0.05, fadeOut: 0.3 });
    else r?.stop(false, 0.16);
  }
  /** the height of the last ground that carried him, or how far he has slid down since: a jump off anything else goes no higher than one from there */ private sure = 1e9;
  /** The highest thing under him that is flat enough to stand on, or null. A steep slope, a wall or a crack that he only touches stops his fall but does not carry him. */
  private floor() {
    const p = this.h.p;
    let y: number | null = null;
    for (let i = 0; i < 17 && (y === null || y < p.y - 0.12); i++) {
      const r = i === 0 ? 0 : i < 9 ? 0.13 : 0.25,
        t = this.h.g.physics.raycast(
          _v.set(p.x + r * Math.sin(i * 0.7854), p.y + 0.4, p.z + r * Math.cos(i * 0.7854)),
          DOWN,
          0.8,
          SOLID | G.PROP | G.VEHICLE | G.FACE,
        );
      if (t && t.dist > 0.15 && t.normal.y > FLAT && (y === null || t.point.y > y)) y = t.point.y;
    }
    return y;
  }
  private feet() {
    const y = this.floor(),
      p = this.h.p.y;
    this.sure = Math.min(p, y === null ? this.sure : y + 0.12);
  }
  /** What he can climb or step over from p, looking that way, at the speed s. */
  private wall(p: THREE.Vector3, yaw: number, s: number): Edge | null {
    const P = this.h.g.physics;
    const d = _d.set(Math.sin(yaw), 0, Math.cos(yaw));
    const range = R + 0.45 + s * 0.17;
    let h = null;
    for (const y of [0.42, 0.8]) {
      h = P.raycast(_v.set(p.x, p.y + y, p.z), d, range);
      if (h && Math.abs(h.normal.y) < 0.5 && -(h.normal.x * d.x + h.normal.z * d.z) > 0.55) break;
      h = null;
    }
    if (!h) return null;
    // the top: looked for from just above a low wall first, so that a roof does not hide it; then as high as his hands reach
    const hx = h.point.x,
      hz = h.point.z;
    const down = (k: number, y = 1.7) => P.raycast(_v.set(hx + d.x * k, p.y + y, hz + d.z * k), DOWN, y + 2.8);
    let from = 1.7,
      t = down(0.16);
    if (!t || t.dist < 0.02 || from - t.dist > 1.15) {
      from = REACH + 0.25;
      t = down(0.16, from);
      if (!t || t.dist < 0.2 || t.normal.y < 0.75) return null;
    }
    const ht = from - t.dist,
      top = p.y + ht;
    if (ht < 0.36 || ht > REACH || (from === 1.7 && t.dist < 0.02)) return null;
    if (P.raycast(_v.set(p.x, top + 0.45, p.z), d, h.dist + 1.1)) return null;
    if (P.raycast(_v.set(p.x, p.y + 1, p.z), _w.set(0, 1, 0), Math.max(1.25, ht + 0.7))) return null;
    let thick = 0.16;
    while (thick < 1) {
      const q = down(thick + 0.1, from);
      if (!q || p.y + from - q.dist < top - 0.2) break;
      thick += 0.1;
    }
    const beyond = Math.max(1, thick + 0.5),
      f = down(beyond, from),
      fy = f ? p.y + from - f.dist : -1e9;
    /* where he ends there must be something to stand on, and not only the rim of a slope */ const on = down(0.42, from);
    const over = ht <= 1.15 ? !!f && fy < top - 0.3 && fy > p.y - 1.6 : thick < 0.45;
    if (!over && (!on || on.normal.y < FLAT || Math.abs(p.y + from - on.dist - top) > 0.35)) return null;
    const b = !over
      ? new THREE.Vector3(hx + d.x * 0.42, top, hz + d.z * 0.42)
      : ht <= 1.15
        ? new THREE.Vector3(hx + d.x * beyond, fy, hz + d.z * beyond)
        : new THREE.Vector3(hx + d.x * (thick + 0.36), Math.max(fy, top - 0.75), hz + d.z * (thick + 0.36));
    if (
      this.h.g.physics.world.intersectionWithShape(
        { x: b.x, y: b.y + HH + R + 0.1, z: b.z },
        { x: 0, y: 0, z: 0, w: 1 },
        new RAPIER.Capsule(HH * 0.9, R * 0.85),
        undefined,
        groups(0xffff, SOLID),
      )
    )
      return null;
    return { from: p.clone(), to: b, dir: d.clone(), edge: new THREE.Vector3(hx, top, hz), top, thick, over, speed: s };
  }
  private tryVault() {
    const yaw = this.h.wish.m > 0.2 ? Math.atan2(this.h.wish.x, this.h.wish.z) : this.h.yaw,
      e = this.wall(this.h.p, yaw, this.h.s);
    if (!e || e.top > this.sure + REACH) return false;
    if (this.hang && this.h.rig) this.hang.free(this.h.rig);
    this.h.endAttack();
    this.vault = this.hang = new Climb(e);
    this.touch(this.vault.high ? 'climb' : 'vault', this.vault.high ? 0.7 : 0.25 + 0.1 * this.h.s);
    this.after = this.vault.high ? 0 : e.over ? Math.max(this.h.s > 1 ? 2 : 0, this.h.s * 0.9) : Math.min(this.h.s, 1.5);
    this.h.yaw = yaw;
    return true;
  }
  /** Four jumps at the same place, one soon after the other: perhaps he is shut in, in a yard without a gate or a gap between houses. Then he goes back to where he walked before. */
  vain = {
    n: 0,
    t: 0,
    p: new THREE.Vector3(),
    /** what the searches from here said: shut in, or a way out. One search alone sees a narrow passage or misses it, as its grid happens to lie. */ shut: 0,
    open: 0,
    again: false,
  };
  shut: ShutIn | null = null;
  walked: THREE.Vector3[] = [];
  private inVain() {
    const o = this.vain,
      t = this.h.g.time;
    if (t - o.t > 6 || o.p.distanceTo(this.h.p) > 5) {
      o.n = o.shut = 0;
      o.p.copy(this.h.p);
    }
    o.t = t;
    if (++o.n < 4 || this.shut || o.again || !this.walked.length) return;
    o.n = o.open = 0;
    this.search();
  }
  private search() {
    this.shut = new ShutIn(this.h.g.physics, this.h.p, (p, yaw) => this.wall(p, yaw, 0)?.to ?? null);
  }
  private track() {
    if (this.h.ground && !this.vault && this.h.tick % 6 === 0) this.feet();
    const W = this.walked,
      l = W[W.length - 1];
    if (this.h.ground && this.h.tick % 15 === 0 && (!l || l.distanceTo(this.h.p) > 1.5)) {
      W.push(this.h.p.clone());
      if (W.length > 60) W.shift();
    }
    if (this.vain.again && this.h.ground && !this.vault) {
      this.vain.again = false;
      this.search();
    }
    const S = this.shut;
    if (!S) return;
    const r = S.step(25);
    if (r === null) return;
    this.shut = null;
    if (!S.has(this.h.p, 2)) return;
    const o = this.vain;
    if (r) o.shut++;
    else o.open++;
    if (o.shut < 2) {
      /* two of up to five searches must agree */ o.again = o.open < 4;
      return;
    }
    if (!r) return;
    o.shut = 0;
    let b: THREE.Vector3 | null = null;
    for (let i = W.length - 1; i >= 0 && !b; i--) if (!S.has(W[i], 2)) b = W[i];
    if (!b) return;
    const to = b.clone(),
      ui = this.h.g.ui;
    void ui.fade(1, 0.3).then(() => {
      if (this.h.state === 'foot' && S.has(this.h.p, 2)) this.h.teleport(to.x, to.z, this.h.yaw, to.y);
      return ui.fade(0, 0.4);
    });
  }
  /** how fast he goes on after a wall, m/s */ private after = 0;
  private stepVault(dt: number) {
    const v = this.vault!;
    v.t += dt / v.dur;
    v.at(Math.min(1, v.t), this.h.p);
    this.h.real = this.after;
    this.h.body.setNextKinematicTranslation({ x: this.h.p.x, y: this.h.p.y + HH + R, z: this.h.p.z });
    if (v.t < 1) return;
    this.h.s = this.after;
    this.h.vy = -1;
    this.air = 0;
    this.vault = null;
    const f = this.h.g.physics.raycast(_w.set(this.h.p.x, this.h.p.y + 0.3, this.h.p.z), DOWN, 0.6, SOLID);
    this.h.ground = !!f;
    if (f) {
      this.h.g.emit('player:land', { speed: 2.5 });
      this.h.knees.land(v.e.over ? 2.6 : 1.2);
      this.h.camera.own.land(v.e.over ? 2.6 : 1.2);
      this.touch('land', v.e.over ? 0.2 : 0.05);
    }
  }
  /** He is taken off the wall half way: back down on his side of it, or down on the other. */
  letGo() {
    const v = this.vault,
      h = this.h;
    if (!v) return;
    this.vault = null;
    if (this.hang && h.rig) this.hang.free(h.rig);
    this.hang = null;
    this.air = this.fallV = 0;
    if (h.limp || h.riding) return;
    const { from, to } = v.e,
      past = v.t > (v.high ? 0.62 : 0.5),
      s = past ? to : from;
    h.place(s.x, past ? Math.max(to.y, h.p.y) : h.p.y, s.z, h.yaw, true);
    h.ground = false;
    this.air = 0.12;
  }
  /** between the key and the ground let go */ get leaps() {
    return this.jumpT >= 0;
  }
  /** One step of the body; true when a wall leads it and nothing else moves him. */
  fixed(dt: number) {
    this.track();
    if (!this.vault) return false;
    this.stepVault(dt);
    return true;
  }
  /** The moment between the key and the ground let go. */
  leap(dt: number) {
    if (this.jumpT < 0) return;
    this.jumpT -= dt;
    if (this.jumpT < 0) {
      const up = Math.min(next.on ? PACE.jump : LEAP, this.sure + LEAP - this.h.p.y);
      this.h.vy = Math.sqrt(2 * GRAV * Math.max(0, up)) + GRAV * 0.5 * dt;
      this.h.ground = false;
      this.air = 0.12;
      this.fallV = 0;
    }
  }
  /** The key: over what stands in front of him, else up. */
  jump(dt: number, free: boolean, photo: boolean) {
    this.jumpBuf -= dt;
    if (free && !photo && this.h.g.input.pressed('Space')) this.jumpBuf = 0.14;
    if (this.h.mount || this.h.limit < 1) this.jumpBuf = 0;
    if (this.jumpBuf > 0 && !this.vault && !this.h.busy && this.h.stun <= 0 && this.jumpT < 0 && this.h.dodge <= 0 && this.h.ground && !this.h.load) {
      this.jumpBuf = 0;
      this.inVain();
      this.feet();
      if (!this.tryVault() && this.sure + LEAP - this.h.p.y > 0.2 && !(this.h.crouching && !this.headroom())) {
        this.h.skid.end(this.h.rig, null);
        this.h.crouching = false;
        this.h.endAttack();
        this.jumpT = this.h.s > 2 || next.on ? 0.05 : 0.11;
        this.h.knees.gather(this.h.s > 2 ? 1.1 : 2);
        const js = this.h.rig?.lib.get('jump_start');
        this.h.rig?.play('jump_start', { fade: 0.11, from: js ? js.dur * (this.h.s > 2 ? 0.55 : 0.4) : 0, hold: true, speed: 1.1 });
        this.h.stamina = Math.max(0, this.h.stamina - 5);
        this.h.rest = 0;
      }
    }
    if (this.air > 0.32 && !this.vault && !this.h.busy && !this.h.rig?.playing('fall')) this.h.rig?.play('fall', { fade: 0.25, fadeOut: 0.12 });
    if (this.h.ground && this.jumpT < 0 && this.air === 0 && (this.h.rig?.playing('fall') || this.h.rig?.playing('jump_start'))) this.h.rig?.stop(false, 0.14);
  }
  /** Coming down from a jump, both feet reach for the ground before it is there. */
  reachDown(dt: number, r: Rig) {
    const e = (k: number) => 1 - Math.exp(-k * dt);
    let near = 0;
    if (!this.h.ground && this.h.vy < 0 && this.h.s < 2 && !this.hang && !this.h.busy) {
      const h = this.h.g.physics.raycast(_v.copy(this.h.root.position).setY(this.h.root.position.y + 0.3), DOWN, 1.1, SOLID);
      if (h) near = 1 - Math.min(1, Math.max(0, (h.dist - 0.35) / 0.6));
    }
    this.feel += (near - this.feel) * e(near > this.feel ? 14 : 9);
    if (this.feel > 0.01 && !this.h.hop && !this.hang) {
      this.felt = true;
      for (let i = 0; i < 2; i++) {
        r.footT[i].set(i ? -0.1 : 0.1, r.lib.ankle * r.bs + 0.02, i ? -0.03 : 0.07);
        r.footW[i] = this.feel;
      }
    } else if (this.felt) {
      this.felt = false;
      if (!this.h.hop && !this.hang) r.footW[0] = r.footW[1] = 0;
    }
  }
  headroom() {
    return !this.h.g.physics.raycast(_v.set(this.h.p.x, this.h.p.y + 0.6, this.h.p.z), _w.set(0, 1, 0), 1.2);
  }
  canSkid() {
    const c = this.h.rig?.lib.clips.has('slide_in');
    return (
      !!c &&
      this.h.s > 4.3 &&
      this.h.ground &&
      !this.vault &&
      !this.h.wade &&
      !this.h.mount &&
      !this.h.busy &&
      this.h.dodge <= 0 &&
      this.h.slope < 0.35 &&
      this.h.stamina > 12
    );
  }
  slideOff() {
    this.h.endAttack();
    this.h.stamina -= 10;
    this.h.rest = 0;
    this.h.crouching = true;
    this.h.skid.go(this.h.rig!, this.h.mx / this.h.s, this.h.mz / this.h.s, this.h.s);
    this.touch('slide', 0.7);
    if (!next.on) this.h.g.audio.play('scuff', { pos: this.h.position, vol: 0.9 });
  }
}
