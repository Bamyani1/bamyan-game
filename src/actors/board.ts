import * as THREE from 'three';
import { next } from '../core/next';
import type { Rig } from './rig';

/** What somebody has to know of a car to get in: all in its own space, metres. `side` 1 is its left. */
export interface Cabin {
  root: THREE.Object3D;
  seat: [number, number, number];
  /** half its width */ hw: number;
  /** the edge he steps over, the foot of the window and the edge of the roof, heights */ sill: number;
  belt: number;
  roof: number;
  /** where the soles stand inside */ floor: number;
  /** rear edge and hinge of the door, lengthways; null: it has none */ door: [number, number] | null;
  /** widest opening, radians */ swing: number;
  /** how far out the door's skin is under the window; it turns round a line 3 cm inside `hw` */ skin: number;
  /** without a door: where he steps through, lengthways, how far out the edge is, and what a hand holds on to */ gap?: number;
  edge?: number;
  grab?: [number, number, number];
  /** where he stands beside it before he gets in, if not half a metre from its side */ stand?: number;
  /** room enough to sit up straight */ tall?: boolean;
  /** how he sits there: at the wheel unless said */ clip?: string;
  /** how far the door on that side stands open, 0 to 1 */ open(side: number): number;
  /** opens or shuts it */ move(side: number, open: boolean): void;
}
const V = () => new THREE.Vector3(),
  a = V(),
  b = V(),
  h = V(),
  q = new THREE.Quaternion(),
  up1 = new THREE.Vector3(0, 1, 0),
  e = new THREE.Euler();
const clamp = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x),
  smooth = (x: number) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  },
  span = (t: number, from: number, to: number) => smooth((t - from) / (to - from)),
  wrap = (x: number) => x - Math.PI * 2 * Math.floor((x + Math.PI) / (Math.PI * 2));
/** A smooth way through points [time, ...numbers]; it rests at both ends and never swings past a point. */
function way(K: number[][], t: number, out: number[]) {
  let i = 0;
  while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const A = K[i],
    B = K[i + 1],
    P = K[i - 1],
    N = K[i + 2],
    d = B[0] - A[0],
    u = clamp((t - A[0]) / d),
    u2 = u * u,
    u3 = u2 * u;
  for (let k = 1; k < A.length; k++) {
    const x = B[k] - A[k],
      m0 = P && (A[k] - P[k]) * x > 0 ? ((B[k] - P[k]) / (B[0] - P[0])) * d : 0,
      m1 = N && (N[k] - B[k]) * x > 0 ? ((N[k] - A[k]) / (N[0] - A[0])) * d : 0;
    out[k - 1] = (2 * u3 - 3 * u2 + 1) * A[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * B[k] + (u3 - u2) * m1;
  }
  return out;
}
const _o: number[] = [];
/** Where a hand is while the door comes open, into h, a (palm) and b (fingers), in the car's space: it pulls the handle from outside, then slips round to the rear edge. */
function atDoor(c: Cabin, s: number) {
  const D = c.door!,
    o = c.open(s),
    ang = o * o * (3 - 2 * o) * c.swing,
    k = smooth((o - 0.3) / 0.5),
    len = D[1] - D[0],
    sn = Math.sin(ang),
    cs = Math.cos(ang),
    turn = Math.sin(Math.PI * k),
    out = c.hw - 0.03 - c.skin,
    at = len - 0.16 + 0.18 * k + 0.07 * turn,
    deep = (out - 0.075) * (1 - k) + (out + 0.03) * k;
  h.set(s * (c.hw - 0.03 + sn * at - cs * deep), (c.belt - 0.1) * (1 - k) + Math.min(c.belt + 0.04, 1.3) * k, D[1] - cs * at - sn * deep);
  const n = -0.5 * (1 - k),
    f = 2 * k - 1;
  a.set(s * (cs * n - sn * k), -0.85 * (1 - k), sn * n + cs * k);
  b.set(s * cs * f, -0.3 * (1 - k) + 0.8 * turn, sn * f);
  return k;
}
/** He stands outside and opens the door; w: how far the hand is there. */
export function openDoor(c: Cabin, side: number, r: Rig, body: THREE.Object3D, w: number) {
  const P = r.palms[side > 0 ? 0 : 1];
  if (!c.door) return;
  const k = atDoor(c, side);
  body.updateMatrixWorld();
  P.p.copy(body.worldToLocal(c.root.localToWorld(h)));
  P.f.copy(toBody(c.root, body, b.normalize()));
  P.n.copy(toBody(c.root, body, a.normalize()));
  P.w = P.dir = w;
  P.grip = 0.8 - 0.25 * k;
}

/** Into a car and out of it, as people do it: the leg next to the car goes over the sill, the head ducks under the roof, the hips sink onto the seat, then the other leg follows and the hand pulls the door shut. Out: the other way round.
 *  No recording of this is free to use, so the way of hips, feet and hands is worked out for each car; recordings of standing, of steps and of sitting lie under it. */
export class Board {
  /** seconds since the start */ t = 0;
  /** the hand is on the door already, 0..1 */ held = 0;
  done = false;
  readonly dur: number;
  private hips!: number[][];
  private lean!: number[][];
  private feet: number[][][] = [];
  private near: 0 | 1;
  private shut = false;
  private sat = false;
  private seatFeet = [V(), V()];
  /** the hips of the pose he comes with */ private low: THREE.Vector3 | null;
  /** he climbs over a step */ private climb: boolean;
  /** he comes in by the far door and moves across */ private across: boolean;
  /** `body`: where he stands or sits now; `spot`: where he stands outside, in the car's space, feet; `yaw`: which way he looks there, in the car's space. */
  constructor(
    readonly c: Cabin,
    readonly out: boolean,
    r: Rig,
    body: THREE.Object3D,
    readonly side: 1 | -1,
    spot: THREE.Vector3,
    yaw: number,
  ) {
    const s = side,
      S = c.seat,
      near = (this.near = s > 0 ? 1 : 0),
      far = 1 - near,
      F = V(),
      sf = this.seatFeet,
      hw = c.edge ?? c.hw;
    c.root.updateWorldMatrix(true, false);
    const here = (k: 'L_Foot' | 'R_Foot' | 'Pelvis') => c.root.worldToLocal(body.localToWorld(r.local(k, V())));
    const stand = [V(), V()],
      ankle = r.lib.ankle * r.bs;
    let hip = V(),
      y0 = yaw;
    if (!out) {
      stand[0].copy(here('L_Foot'));
      stand[1].copy(here('R_Foot'));
      hip.copy(here('Pelvis'));
      y0 = wrap(e.setFromQuaternion(q.copy(c.root.quaternion).invert().multiply(body.quaternion), 'YXZ').y);
    } else {
      hip.set(spot.x, spot.y + 0.86 * r.bs, spot.z);
      for (let i = 0; i < 2; i++) {
        const x = i ? -0.1 : 0.1;
        stand[i].set(
          spot.x + Math.cos(yaw) * x + Math.sin(yaw) * (i === near ? 0.02 : 0.14),
          spot.y + ankle,
          spot.z - Math.sin(yaw) * x + Math.cos(yaw) * (i === near ? 0.02 : 0.14),
        );
      }
    }
    this.low = r.local('Pelvis', V());
    Board.sitting(r, c, F, sf); /* it bends the body for a moment, so it comes after the look at where he stands */
    const seat = F.clone(),
      feet = sf.map((x) => x.clone());
    this.across = F.x * s < -0.12;
    if (this.across) {
      F.x *= -1;
      for (const x of feet) x.x -= 2 * seat.x;
    }
    const floor = (out ? spot.y : c.root.worldToLocal(a.copy(body.position)).y) + ankle,
      gap = c.gap ?? (c.door ? (c.door[0] + c.door[1]) / 2 : S[2] + 0.25),
      edge = s * (hw + 0.04),
      over = Math.max(c.sill, floor) + ankle + 0.07,
      high = F.y - hip.y;
    this.climb = high > 0.3;
    this.dur = (out ? 1.3 : next.on ? 1.48 : 1.6) + (this.climb ? (out ? 0.3 : 0.55) : 0) + (this.across ? 0.5 : 0);
    const G = feet.map((x) => x.toArray()),
      st = stand.map((x) => x.toArray()),
      mid = (hip.z + Math.max(F.z, gap - 0.3)) / 2;
    // how far the back has to bend to get the head under the roof
    const gate = c.gap === undefined ? F.z : Math.min(gap + 0.3, Math.max(gap - 0.3, F.z));
    /* a seat further back than the door: through the door first */ const tilt = Math.acos(
        Math.max(0.45, Math.min(1, (c.roof - 0.05 - (F.y + 0.2)) / (0.8 * r.bs))),
      ),
      bow = Math.max(0.3, tilt * 1.15),
      rung = [s * (hw + 0.07), floor + (c.sill + ankle - floor) * 0.52, gap - 0.06],
      up = (c.gap === undefined ? rung[1] : (rung[1] = c.sill + ankle)) + 0.7 * r.bs;
    if (c.gap !== undefined) rung[0] = s * (hw - 0.06);
    // he may come in the middle of a long step: the foot that has to carry him first gets under him
    const under = new THREE.Vector3(near ? -0.1 : 0.1, 0, 0).applyAxisAngle(up1, y0).add(hip).setY(floor),
      far2 = stand[near].distanceTo(under) > 0.16,
      first = [
        [0, ...st[near]],
        ...(far2 && !out
          ? [
              [0.05, (stand[near].x + under.x) / 2, Math.max(floor + 0.06, stand[near].y * 0.7 + floor * 0.3), (stand[near].z + under.z) / 2],
              [0.1, ...under.toArray()],
              [0.17, ...under.toArray()],
            ]
          : [
              [0.05, stand[near].x, floor, stand[near].z],
              [0.14, stand[near].x, floor, stand[near].z],
            ]),
      ];
    if (!out && !this.climb) {
      const step = [s * (hw + 0.3), floor, Math.min(gap - 0.12, S[2] + 0.12)];
      this.hips = [
        [0, hip.x, hip.y, hip.z, y0],
        [0.26, s * (hw + 0.3), hip.y - 0.03 + Math.max(0, high) * 0.15, mid, y0 + wrap(-0.85 * s - y0) * 0.75],
        [0.52, s * (hw - 0.04), Math.max(F.y + 0.17, (hip.y + F.y) / 2), gate + 0.05, -0.3 * s],
        [0.72, F.x + 0.05 * s, F.y + 0.02, F.z + 0.02, 0.16 * s],
        [1, F.x, F.y, F.z, 0],
      ];
      this.lean = [
        [0, 0, 0, 0],
        [0.26, bow * 0.45, 0.05, 0.04 * s],
        [0.5, bow, tilt * 0.4, 0.13 * s],
        [0.7, bow * 0.7, tilt * 0.22, 0.03 * s],
        [1, 0, 0, 0],
      ];
      this.feet[near] = [...first, [0.33, edge + 0.05 * s, over, gap], [0.51, ...G[near]]];
      this.feet[far] = [
        [0, ...st[far]],
        [0.09, (stand[far].x + step[0]) / 2, floor + 0.06, (stand[far].z + step[2]) / 2],
        [0.17, ...step],
        [0.64, ...step],
        [0.78, edge + 0.04 * s, over, gap + 0.06],
        [0.95, ...G[far]],
      ];
    } else if (!out) {
      const foot = [s * (hw + 0.36), floor, gap - (c.gap === undefined ? 0.28 : 0.08)]; // one foot on the step, the hands pull him up, the other foot goes in
      this.hips = [
        [0, hip.x, hip.y, hip.z, y0],
        [0.17, s * (hw + 0.36), hip.y - 0.04, mid + 0.04, y0 + wrap(-1.2 * s - y0) * 0.6],
        [0.42, s * (hw + 0.2), Math.max(up, hip.y + 0.1), gap - 0.1, -1.0 * s],
        [0.6, s * (hw - 0.08), F.y + 0.2, F.z + 0.1, -0.35 * s],
        [0.78, F.x + 0.05 * s, F.y + 0.02, F.z + 0.02, 0.12 * s],
        [1, F.x, F.y, F.z, 0],
      ];
      this.lean = [
        [0, 0, 0, 0],
        [0.18, 0.3, 0.06, 0],
        [0.4, 0.22, 0.05, 0],
        [0.6, bow, tilt * 0.4, 0.1 * s],
        [0.78, bow * 0.6, tilt * 0.2, 0.02 * s],
        [1, 0, 0, 0],
      ];
      this.feet[far] = [
        [0.1, ...st[far]],
        [0.2, (stand[far].x + rung[0]) / 2, rung[1] + 0.05, (stand[far].z + rung[2]) / 2],
        [0.27, ...rung],
        [0.63, ...rung],
        [0.77, edge + 0.04 * s, over, gap + 0.06],
        [0.93, ...G[far]],
      ];
      this.feet[near] = [
        [0, ...st[near]],
        [0.06, (stand[near].x + foot[0]) / 2, floor + 0.07, (stand[near].z + foot[2]) / 2],
        [0.12, ...foot],
        [0.3, ...foot],
        [0.4, foot[0] * 0.8 + edge * 0.2, (floor + over) / 2, (foot[2] + gap) / 2 - 0.03],
        [0.49, edge + 0.05 * s, over, gap - 0.04],
        [0.6, ...G[near]],
      ];
    } else {
      const c1 = this.climb,
        k = c1 ? 0.84 : 1;
      this.hips = [
        [0, F.x, F.y, F.z, 0],
        [0.28 * k, F.x + 0.07 * s, F.y + 0.01, F.z + 0.02, 0.6 * s],
        [0.52 * k, s * (hw - 0.16), F.y + 0.1, gate + 0.09, 1.05 * s],
        ...(c1
          ? [
              [0.6, s * (hw + 0.2), up, gap - 0.06, 1.2 * s],
              [0.82, hip.x, hip.y - 0.12, hip.z + 0.05, yaw + 0.1 * s],
            ]
          : [[0.72, s * (hw + 0.14), Math.max(F.y + 0.12, F.y * 0.45 + hip.y * 0.55), mid + 0.08, 1.1 * s]]),
        [1, hip.x, hip.y, hip.z, yaw],
      ];
      this.lean = [
        [0, 0, 0, 0],
        [0.28 * k, bow * 0.4, 0.04, 0],
        [0.52 * k, bow, tilt * 0.45, 0],
        [0.74, bow * (c1 ? 0.35 : 0.7), tilt * 0.3, 0],
        [1, 0, 0, 0],
      ];
      const down = c1 ? rung : [s * (hw + 0.24), floor, gap - 0.1],
        off = c1 ? 0.62 : 0.8;
      this.feet[far] = [
        [0.06, ...G[far]],
        [0.24 * k, edge + 0.02 * s, over, gap + 0.05],
        [0.42 * k, ...down],
        [off, ...down],
        [off + 0.1, (down[0] + stand[far].x) / 2, c1 ? (down[1] + floor) / 2 : floor + 0.05, (down[2] + stand[far].z) / 2],
        [c1 ? 0.84 : 1, ...st[far]],
      ];
      this.feet[near] = [
        [0.42 * k, ...G[near]],
        [0.62 * k, edge + 0.02 * s, over, gap],
        [c1 ? 0.74 : 0.84, ...st[near]],
      ];
    }
    if (this.across) {
      // over the other seat to his own
      const T = (K: number[][], end: number[], j: number) => {
        for (const k of K) k[0] = this.when(k[0], true);
        if (out) K.unshift([0.02 + j, ...end]);
        else K.push([0.94 + j, ...end]);
        if (!out && K[0][0] > 0.001 && K === this.hips) K[0][0] = 0;
      };
      T(this.hips, [seat.x, seat.y, seat.z, 0], out ? -0.02 : 0.02);
      T(this.lean, [0, 0, 0], out ? -0.02 : 0.02);
      if (!out) {
        this.hips[this.hips.length - 2][2] += 0.05;
        this.lean[this.lean.length - 2][1] = bow * 0.6;
      } else {
        this.hips[1][2] += 0.05;
        this.lean[1][1] = bow * 0.6;
      }
      this.feet.forEach((K, i) => T(K, sf[i].toArray(), i === far ? (out ? 0.03 : 0.05) : 0));
    }
  }
  /** Moves of the doorway in a time that also holds the way across the seats; `back`: from the first to the second. */
  private when(u: number, back = false) {
    if (!this.across) return u;
    const k = 0.74;
    return this.out ? (back ? 1 - k + u * k : (u - 1 + k) / k) : back ? u * k : u / k;
  }
  /** Hips and feet of somebody who sits there, in the car's space. */
  static sitting(r: Rig, c: Cabin, hip: THREE.Vector3, feet: THREE.Vector3[]) {
    r.poseAt(r.lib.get(c.clip ?? 'drive'), 0);
    const p = r.local('Pelvis', V()),
      low = c.tall ? 0 : Math.max(0, r.local('Head', V()).y - p.y - 0.5);
    hip.set(c.seat[0], c.seat[1] + 0.1 - low, c.seat[2]);
    (['L_Foot', 'R_Foot'] as const).forEach((k, i) => {
      r.local(k, feet[i]).sub(p).add(hip);
      feet[i].y = Math.max(feet[i].y, c.floor + r.lib.ankle * r.bs);
    });
  }
  /** Moves on; call once before place(). True while he still sits or stands outside of it. */
  step(dt: number, r: Rig) {
    this.t += dt;
    const u = this.when(this.t / this.dur);
    if (this.out ? u > 0.3 : u > 0.24)
      if (!this.sat) {
        this.sat = true;
        if (this.out) r.stop(false, this.dur * 0.55);
        else void r.play(this.c.clip ?? 'drive', { fade: this.dur * 0.5, loop: true });
      }
    if (!this.shut && u > (this.out ? 1.02 : 0.84)) {
      this.shut = true;
      this.c.move(this.side, false);
    }
    if (this.t > this.dur + 0.35) this.done = true;
    return this.t < this.dur;
  }
  /** Puts the body where it belongs now. Out of the car the last moments belong to his own feet, only a hand is still on the door. */
  place(body: THREE.Object3D, r: Rig) {
    const { c } = this,
      u = clamp(this.t / this.dur);
    way(this.hips, u, _o);
    const yaw = _o[3],
      p = h.copy(this.low ?? r.local('Pelvis', h));
    this.low = null;
    a.set(_o[0], _o[1], _o[2]);
    q.setFromAxisAngle(up1, yaw);
    p.multiply(body.scale);
    b.copy(p).applyQuaternion(q);
    body.position.copy(a).sub(b);
    c.root.localToWorld(body.position);
    c.root.getWorldQuaternion(body.quaternion).multiply(q);
    // outside he stands upright, whatever the car stands on
    const k = this.out ? 1 - span(u, 0.35, 0.8) : span(u, 0.2, 0.6);
    if (k < 1) {
      e.setFromQuaternion(body.quaternion, 'YXZ');
      q.setFromAxisAngle(up1, e.y);
      q.slerp(body.quaternion, k);
      c.root.localToWorld(a);
      body.quaternion.copy(q);
      body.position.copy(a).sub(b.copy(p).applyQuaternion(q));
    }
    body.updateMatrixWorld();
  }
  /** Back, feet and hands. `wheel`: his palms are already set to the wheel, here they only find their way to it. */
  pose(body: THREE.Object3D, r: Rig, wheel: boolean) {
    const { c, side: s, near } = this,
      far = 1 - near,
      U = this.t / this.dur,
      u = this.when(U),
      inU = clamp(U);
    way(this.lean, inU, _o);
    if (U < 1) {
      r.bend = _o[0];
      r.pitch = _o[1];
      r.roll = _o[2];
    }
    for (let i = 0; i < 2; i++) {
      const K = this.feet[i];
      way(K, inU, _o);
      a.set(_o[0], _o[1], _o[2]);
      body.worldToLocal(c.root.localToWorld(a));
      r.footT[i].copy(a);
      r.footW[i] = this.out ? 1 - span(U, 1, 1.12) : 1;
    }
    // the hand on the door: near its top edge, further in as it shuts; without a door it holds the frame
    const P = r.palms,
      D = c.door,
      o = c.open(s),
      ang = o * o * (3 - 2 * o) * c.swing,
      late = this.across ? 0.86 : 0;
    if (D || c.grab) {
      if (D) {
        // the rear edge of the open door while he stands in it, the handle on its inner side, under the glass, to pull it shut or push it open; never across the glass
        const len = D[1] - D[0],
          g = this.out ? 1 - span(u, 0.5, 0.68) : span(u, 0.3, 0.48),
          f = this.out ? 1 - span(u, 0.62, 0.72) : span(u, 0.25, 0.34) /* the fingers leave the edge before the hand moves along the glass */,
          at = len * (1 + g * ((this.out ? 0.62 : 0.72) - 1)) + 0.02 * (1 - g),
          deep = c.hw - c.skin + 0.12 * f + 0.05 * Math.sin(Math.PI * g),
          low = Math.min(c.belt - 0.15, Math.max(1.25, c.sill + 0.12)),
          sn = Math.sin(ang),
          cs = Math.cos(ang);
        h.set(s * (c.hw - 0.03 + sn * at - cs * deep), low + (1 - g) * (Math.min(c.belt + 0.04, 1.3) - low), D[1] - cs * at - sn * deep);
        a.set(s * (cs * f - sn * (1 - f)), 0, sn * f + cs * (1 - f));
        b.set(s * (cs * (1 - f) - sn * f), 0.3 * f, sn * (1 - f) + cs * f);
        if (!this.out && u < 0.25 && o < 0.8) atDoor(c, s);
      } else {
        h.set(s * c.grab![0], c.grab![1], c.grab![2]);
        b.set(-0.3 * s, 0.9, 0.3);
        a.set(-0.6 * s, 0, 0.8);
      }
      body.worldToLocal(c.root.localToWorld(h));
      const w = this.out
          ? span(u, 0.04, 0.2) * (1 - (D ? span(u, 1.16, 1.3) : span(u, 0.7, 0.9)))
          : Math.max(this.held, span(u, 0, 0.14)) * (1 - (!D ? span(u, 0.6, 0.8) : wheel && !late ? span(u, 0.86, 1.04) : span(u, 0.86, 1))),
        H = P[far],
        n = a;
      toBody(c.root, body, b);
      toBody(c.root, body, n);
      if (wheel && w < 1) {
        H.p.lerp(h, w);
        H.f.lerp(b, w).normalize();
        H.n.lerp(n, w).normalize();
        H.w = Math.max(w, this.out ? 1 - span(U, 0, 0.1) : span(U, Math.max(late, D ? 0.86 : 0.62), 1));
      } else {
        H.p.copy(h);
        H.f.copy(b);
        H.n.copy(n);
        H.w = w;
      }
      H.dir = H.w;
      H.grip = w > 0.5 ? 0.55 : H.grip;
    }
    // the other hand takes the wheel before he sits, and lets go of it when he is up; he pulls himself up by the frame behind the door
    const N = P[near],
      g = this.out ? 1 - (this.across ? span(U, 0, 0.2) : span(u, 0.3, 0.5)) : span(U, late || (this.climb ? 0.6 : 0.26), late ? 1 : this.climb ? 0.78 : 0.5),
      pull =
        this.climb && D
          ? this.out
            ? span(u, 0.34, 0.46) * (1 - (next.on ? span(u, 0.56, 0.7) : span(u, 0.66, 0.78)))
            : span(u, 0.06, 0.18) * (1 - span(u, 0.5, 0.62))
          : 0;
    /* from the frame to the wheel in one move */ const mix = next.on && wheel && pull > 0 && g > 0;
    if (pull > g || mix) {
      h.set(s * (c.hw + 0.02), Math.min(c.belt + 0.1, c.roof - 0.5), D![0] - 0.02);
      body.worldToLocal(c.root.localToWorld(h));
      const k = mix ? pull / (pull + g) : 1;
      N.p.lerp(h, k);
      N.f.lerp(toBody(c.root, body, b.set(-0.25 * s, 0.95, 0).normalize()), k).normalize();
      N.n.lerp(toBody(c.root, body, a.set(-s, 0, 0.2).normalize()), k).normalize();
      N.w = N.dir = Math.max(pull, mix ? g : 0);
      N.grip = 0.8;
    } else if (wheel) {
      N.w *= g;
      N.dir *= g;
    } else N.w = 0;
    r.elbows = wheel ? 0.55 * inU : 0;
  }
}
/** A direction of the car, seen from the body. */
const m = new THREE.Quaternion(),
  m2 = new THREE.Quaternion();
function toBody(car: THREE.Object3D, body: THREE.Object3D, d: THREE.Vector3) {
  return d.applyQuaternion(car.getWorldQuaternion(m)).applyQuaternion(body.getWorldQuaternion(m2).invert()).normalize();
}
