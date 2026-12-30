import * as THREE from 'three';
import type { Rig } from './rig';
import { rest, soft } from './look/glide';
import { type Grip, type Way, moment, nearest, SPOT, turned } from './ways';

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
  /** a door that slides back stands in that gap: its rear and front edge */ rail?: [number, number];
  grab?: [number, number, number];
  /** where he stands beside it before he gets in, if not half a metre from its side */ stand?: number;
  /** room enough to sit up straight */ tall?: boolean;
  /** how he sits there: at the wheel unless said */ clip?: string;
  /** where his ankles belong, if not as in that clip: half the distance between them, height and z */ feet?: [number, number, number];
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
  wrap = (x: number) => x - Math.PI * 2 * Math.floor((x + Math.PI) / (Math.PI * 2));
/** Height on the rear edge of the door where a hand holds it, and of the handle inside, under the window. */
const edgeOf = (c: Cabin) => Math.min(c.belt + 0.04, Math.max(1.3, c.sill + 0.12)),
  innerOf = (c: Cabin) => (c.belt < 2 ? c.belt - 0.15 : 1.95);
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
  h.set(s * (c.hw - 0.03 + sn * at - cs * deep), Math.min(c.belt - 0.1, 1.75) * (1 - k) + edgeOf(c) * k, D[1] - cs * at - sn * deep);
  const n = -0.5 * (1 - k),
    f = 2 * k - 1;
  a.set(s * (cs * n - sn * k), -0.85 * (1 - k), sn * n + cs * k);
  b.set(s * cs * f, -0.3 * (1 - k) + 0.8 * turn, sn * f);
  return k;
}
/** His hand comes up to the handle in his last step; w: how far it is there. */
export function openDoor(c: Cabin, side: number, r: Rig, body: THREE.Object3D, w: number) {
  const P = r.palms[side > 0 ? 0 : 1];
  if (!c.door) return;
  atDoor(c, side);
  body.updateMatrixWorld();
  P.p.copy(body.worldToLocal(c.root.localToWorld(h)));
  P.f.copy(toBody(c.root, body, b.normalize()));
  P.n.copy(toBody(c.root, body, a.normalize()));
  P.w = P.dir = w;
  P.grip = GRIP.handle;
}
/** Inside the open door, between its rear edge, 0, and the handle under the window, 1: the fingers leave the edge before the hand moves along the glass, never across it. Into h, a (palm) and b (fingers). */
function along(c: Cabin, s: number, k: number) {
  const D = c.door!,
    o = c.open(s),
    ang = o * o * (3 - 2 * o) * c.swing,
    sn = Math.sin(ang),
    cs = Math.cos(ang),
    g = smooth((k - 0.15) / 0.85),
    f = smooth(k / 0.5),
    at = (D[1] - D[0]) * (1 - 0.55 * g) + 0.02 * (1 - g),
    deep = c.hw - c.skin + 0.12 * f + 0.05 * Math.sin(Math.PI * g);
  h.set(s * (c.hw - 0.03 + sn * at - cs * deep), edgeOf(c) + (innerOf(c) - edgeOf(c)) * smooth(k / 0.7), D[1] - cs * at - sn * deep);
  a.set(s * (cs * f - sn * (1 - f)), 0, sn * f + cs * (1 - f));
  b.set(s * (cs * (1 - f) - sn * f), 0.3 * f, sn * (1 - f) + cs * f);
}
/** An open hand on its skin near the rear edge. */
function against(c: Cabin, s: number) {
  const D = c.door!,
    o = c.open(s),
    ang = o * o * (3 - 2 * o) * c.swing,
    sn = Math.sin(ang),
    cs = Math.cos(ang),
    at = (D[1] - D[0]) * 0.93,
    deep = c.hw - c.skin - 0.05;
  h.set(s * (c.hw - 0.03 + sn * at - cs * deep), edgeOf(c), D[1] - cs * at - sn * deep);
  a.set(-s * cs, 0, -sn);
  b.set(-s * sn * 0.4, 0.9, cs * 0.4);
}
/** The front edge of a door that slides, where a hand moves it from outside or inside. Into h, a and b. */
function onRail(c: Cabin, s: number, outside: boolean) {
  const o = c.open(s);
  h.set(s * (c.hw + 0.085 * smooth(o / 0.3) + (outside ? 0.05 : -0.09)), Math.min(c.belt - 0.08, 1.15), c.rail![1] - 0.12 - 1.08 * o);
  if (outside) {
    a.set(-s * 0.7, 0, -0.7);
    b.set(-s * 0.5, 0.8, 0.3);
  } else {
    a.set(s * 0.8, 0, -0.5);
    b.set(s * 0.3, 0.9, 0.3);
  }
}
const GRIP: Record<Grip, number> = { handle: 0.8, edge: 0.55, inner: 0.55, post: 0.8, push: 0.05, wheel: 1 };
/** moments a second: a little quicker than they were made */ const RATE = 30 * 1.45,
  /** height of the hips of who stands, there */ TALL = 0.857,
  ANKLE = 0.0975,
  /** seconds from one front seat to the other */ OVER = 0.5,
  /** seconds to slide a door open from outside, and from inside until he moves */ RAIL = 0.5,
  INNER = 0.36,
  /** the hand goes to the handle and the door is on its way before his foot goes out */ OPENS = 0.34,
  /** moments before the end at which he sits at the latest, and at which he stands */ SEATED = 17,
  STANDS = 22,
  /** seconds in which his own standing takes over from the movement made for the door */ FADE = 0.42;
const X = V(),
  _m: number[] = [];

/** Into a vehicle and out of it by its door: a recorded way (ways.ts), brought from the vehicle it was made for to this one. What he does outside keeps its place outside, what he does in the doorway goes with the doorway, and the seat is the seat.
 *  The hands go to the parts of this door, wherever it is in that moment. */
export class Board {
  /** seconds since the start */ t = 0;
  /** the hand is on the door already, 0..1 */ held = 0;
  done = false;
  /** seconds until he may walk or drive */ readonly dur: number;
  private W: Way;
  private clip: string;
  private near: 0 | 1;
  /** seconds before the recorded way begins and after it: he comes in by the far door and moves across */ private before = 0;
  private across: boolean;
  /** what is added to the places of hips and feet outside, in the doorway and in the seat; the left door is meant, also at the right one */
  private hips = [V(), V(), V()];
  private feet = [
    [V(), V(), V()],
    [V(), V(), V()],
  ];
  /** and at the start, because he does not stand just there */ private off = [V(), V(), V()];
  /** he keeps the speed he comes with */ private came = [V(), V(), V()];
  private turn = 0;
  private settle = 0.3;
  private seat = V();
  private seatFeet = [V(), V()];
  /** where each foot crosses the sill, and how much higher this one is */ private sill = [
    [0, 0],
    [0, 0],
  ];
  /** how far he has to bend further to get his head under the roof */ private duck: Float32Array;
  /** what the hands do; `slide`: the moments between which one goes from the edge of the door to the handle inside, or back */ private holds: {
    hand: 'L' | 'R';
    what: Grip;
    from: number;
    to: number;
    slide?: [number, number];
  }[];
  /** the moment from which he sits still */ private sits: number;
  private did = 0;
  private gone = 0;
  /** Null: there is no recorded way in the files. `body`: where he stands or sits now; `spot`: where he stands outside, in the car's space, feet; `yaw`: which way he looks there, in the car's space. */
  static way(c: Cabin, out: boolean, r: Rig) {
    const D = c.door,
      hw = c.edge ?? c.hw,
      mid = c.gap ?? (D ? (D[0] + D[1]) / 2 : c.seat[2] + 0.25);
    return nearest(r.lib, out, !!D, [Math.abs(c.seat[0]), c.seat[1] + 0.1, c.seat[2]], c.sill, hw, mid);
  }
  constructor(
    readonly c: Cabin,
    readonly out: boolean,
    r: Rig,
    body: THREE.Object3D,
    readonly side: 1 | -1,
    spot: THREE.Vector3,
    yaw: number,
    /** how fast hips and feet go now, in the world */ speeds: THREE.Vector3[] = [],
  ) {
    const s = side,
      W = (this.W = Board.way(c, out, r)!),
      R = W.ref,
      hw = c.edge ?? c.hw,
      mid = c.gap ?? (c.door ? (c.door[0] + c.door[1]) / 2 : c.seat[2] + 0.25),
      ankle = r.lib.ankle * r.bs - ANKLE,
      flat = (v: THREE.Vector3) => v.setX(v.x * s);
    this.clip = s > 0 ? W.name : turned(r.lib, W.name);
    this.near = s > 0 ? 1 : 0;
    c.root.updateWorldMatrix(true, false);
    const here = (['Pelvis', 'L_Foot', 'R_Foot'] as const).map((k) => flat(c.root.worldToLocal(body.localToWorld(r.local(k, V())))));
    if (s < 0) here.push(here.splice(1, 1)[0]);
    const y0 = wrap(e.setFromQuaternion(q.copy(c.root.quaternion).invert().multiply(body.quaternion), 'YXZ').y) * s,
      at = flat(out ? a.copy(spot) : c.root.worldToLocal(a.copy(body.position))).clone();
    Board.sitting(r, c, this.seat, this.seatFeet);
    const S = flat(this.seat.clone()),
      F = this.seatFeet.map((f) => flat(f.clone()));
    if (s < 0) F.reverse();
    if ((this.across = S.x < -0.12)) {
      for (const f of F) f.x -= 2 * S.x;
      S.x *= -1;
      if (out) this.before = OVER;
    }
    const stand = V().set(at.x - R.at[0], at.y, at.z - R.at[2]);
    /* beside this door as he stood beside the other: else his arm is too short for the handle */
    if (!out) stand.sub(X.set(hw - R.side, at.y, mid - R.mid)).clampLength(0, 0.04).add(X);
    const legs = TALL * (r.bs * r.tall - 1),
      low = out ? 0 : this.stoop(r, stand, legs);
    this.hips[0].copy(stand).y += legs;
    this.hips[1].set(hw - R.side, at.y + (c.sill - at.y - R.sill + legs) * 0.5, mid - R.mid);
    this.hips[2].copy(S).sub(X.fromArray(R.hip));
    F.forEach((f, i) => {
      this.feet[i][0].copy(stand).y += ankle;
      this.feet[i][1].copy(this.hips[1]).setY(at.y + ankle);
      this.feet[i][2].copy(f).sub(X.fromArray(R.feet[i]));
    });
    const n = W.n,
      edge = this.when('edge'),
      inner = this.when('inner');
    this.holds = W.holds
      .filter((x) => !(inner && x[1] === 'edge'))
      .map(([hand, what, from, to]) => {
        if (what === 'handle' && edge) return { hand, what, from, to: edge[2] };
        if (what !== 'inner' || !edge) return { hand, what, from, to };
        return out ? { hand, what, from: -OPENS * RATE + 10, to: edge[3], slide: [to, edge[2] + 7] } : { hand, what, from: edge[2], to, slide: [edge[3], from] };
      });
    this.sits = n - SEATED;
    const last = (n - 1) * SPOT.all,
      rest = (f: number) => [SPOT.hips, ...SPOT.feet].every((o, i) => Math.hypot(...[0, 1, 2].map((k) => W.at[f * SPOT.all + o + k] - W.at[last + o + k])) < (i ? 0.08 : 0.06));
    while (!out && !c.door && rest(this.sits - 3)) this.sits--;
    // the sill, and the roof over his head
    this.duck = new Float32Array(n);
    let was = [0, 0];
    for (let f = 0; f < n; f++) {
      this.spot(f);
      const x = this.p.map((v) => v.x - hw + 0.03);
      for (let i = 0; i < 2; i++)
        if (f && x[i + 1] * was[i] < 0 && !(out && this.sill[i][0])) this.sill[i] = [f, Math.max(0, c.sill + r.lib.ankle * r.bs + 0.02 - this.p[i + 1].y)];
      was = [x[1], x[2]];
      const top = this.p[0].y + (_m[SPOT.head + 1] - _m[1]) * r.bs;
      if (_m[SPOT.head] < R.side + 0.12 && _m[SPOT.share] + _m[SPOT.share + 1] > 0.3) this.duck[f] = Math.min(0.8, Math.max(0, top - c.roof + 0.05) / 0.45);
    }
    for (let k = 0; k < 3; k++) {
      const d = this.duck.slice();
      for (let f = 0; f < n; f++) {
        let v = 0;
        for (let j = -4; j < 5; j++) v += d[Math.min(n - 1, Math.max(0, f + j))];
        this.duck[f] = v / 9;
      }
    }
    const H = this.when('handle');
    if (low) for (let f = 0; f < H![3] + 10; f++) this.duck[f] += low * smooth((f - H![2] + 7) / 7) * (1 - smooth((f - H![3]) / 9));
    // from where he is into the movement
    this.spot(0);
    if (!out) {
      q.copy(c.root.quaternion).invert();
      this.p.forEach((v, i) => {
        this.off[i].copy(here[i]).sub(v);
        const j = i && s < 0 ? 3 - i : i;
        if (speeds[j]) flat(this.came[i].copy(speeds[j]).applyQuaternion(q));
      });
    }
    this.turn = out ? wrap(yaw * s - W.at[(n - 1) * SPOT.all + SPOT.yaw]) : wrap(y0 - _m[SPOT.yaw]);
    const slides = c.rail && c.open(s) < 0.6;
    if (out) this.before = c.door ? this.before + OPENS : Math.max(this.before, slides ? INNER : 0);
    /* the last step to the door comes first */ else this.before = Math.max(0, Math.min(0.18, (this.off[0].length() - 0.05) * 1.2)) + (slides ? RAIL : 0);
    this.settle = 0.3 + (out ? 0 : Math.min(0.35, Math.abs(this.turn) * 0.25 + this.off[0].length() * 0.3));
    this.dur = this.before + (out ? n - STANDS : this.sits + 2) / RATE + (this.across && !out ? OVER - 0.05 : 0);
  }
  /** How far he bends so that his arm is long enough for the handle; if that is not enough he also stands nearer. */
  private stoop(r: Rig, stand: THREE.Vector3, legs: number) {
    const H = this.when('handle'),
      s = this.side;
    if (!this.c.door || !H) return 0;
    const m = moment(this.W, H[2] + 2, _m);
    r.tries(() => {
      r.poseAt(r.lib.get(this.clip), (H[2] + 2) / 30);
      r.local(s > 0 ? 'L_UpperArm' : 'R_UpperArm', a).sub(r.local('Pelvis', X));
    });
    a.x *= s;
    a.applyAxisAngle(up1, m[SPOT.yaw]).add(X.fromArray(m, SPOT.hips)).add(stand).y += legs;
    const from = a.clone();
    atDoor(this.c, s);
    h.x *= s;
    const go = V().subVectors(h, from).setY(0),
      far = go.length(),
      arm = 0.6 * r.bs;
    let bend = 0,
      miss = 0;
    for (; bend < 0.5; bend += 0.05) {
      const y = from.y - 0.4 * (1 - Math.cos(bend)) - h.y;
      miss = far - 0.4 * Math.sin(bend) - Math.sqrt(Math.max(0.03, arm * arm - y * y));
      if (miss <= 0) break;
    }
    stand.addScaledVector(go, Math.min(0.14, Math.max(0, miss)) / far);
    return bend;
  }
  /** Hips and feet at a moment of the recorded way, for this vehicle. */ private p = [V(), V(), V()];
  private spot(f: number) {
    const m = moment(this.W, f, _m);
    for (let i = 0; i < 3; i++) {
      const o = i ? SPOT.feet[i - 1] : SPOT.hips,
        w = i ? SPOT.shares[i - 1] : SPOT.share,
        K = i ? this.feet[i - 1] : this.hips,
        d = m[w],
        c = m[w + 1],
        p = this.p[i].fromArray(m, o).addScaledVector(K[0], 1 - d - c).addScaledVector(K[1], d).addScaledVector(K[2], c);
      if (i) {
        const [at, up] = this.sill[i - 1];
        p.y += up * smooth(1 - Math.abs(f - at) / 8);
      }
    }
    return m;
  }
  /** Adds what is left of the place he came from. */
  private from(v: THREE.Vector3, i: number) {
    const s = Math.min(1, this.t / this.settle);
    return v.addScaledVector(this.off[i], 1 - soft(s)).addScaledVector(this.came[i], this.settle * rest(s));
  }
  private get f() {
    return Math.max(0, Math.min(this.W.n - 1, (this.t - this.before) * RATE));
  }
  /** On his way across the seats: 0 beside the door he uses, 1 where he drives. */
  private slid(lag: number) {
    if (!this.across) return 0;
    const u = this.out ? 1 - (this.t - lag) / (OVER * 0.85) : (this.t - this.before - this.sits / RATE - lag) / (OVER * 0.85);
    return smooth(u);
  }
  /** Hips and feet of somebody who sits there, in the car's space. */
  static sitting(r: Rig, c: Cabin, hip: THREE.Vector3, feet: THREE.Vector3[]) {
    r.tries(() => {
      r.poseAt(r.lib.get(c.clip ?? 'drive'), 0);
      const p = r.local('Pelvis', V()),
        low = c.tall ? 0 : Math.max(0, r.local('Head', V()).y - p.y - 0.5);
      hip.set(c.seat[0], c.seat[1] + 0.1 - low, c.seat[2]);
      (['L_Foot', 'R_Foot'] as const).forEach((k, i) => {
        if (c.feet) return feet[i].set(c.seat[0] + (i ? -1 : 1) * c.feet[0], c.feet[1], c.feet[2]);
        r.local(k, feet[i]).sub(p).add(hip);
        feet[i].y = Math.max(feet[i].y, c.floor + r.lib.ankle * r.bs);
      });
    }, true);
  }
  /** Moments at which a hand first and last holds this. */ private when(g: Grip) {
    return this.W.holds.find((x) => x[1] === g);
  }
  /** This foot has got where he stands outside. */
  private stands(i: number, f: number) {
    const o = SPOT.feet[i],
      A = this.W.at,
      k = Math.floor(f) * SPOT.all + o,
      z = (this.W.n - 1) * SPOT.all + o;
    return Math.hypot(A[k] - A[z], A[k + 1] - A[z + 1], A[k + 2] - A[z + 2]) < 0.015;
  }
  /** What he wears on his back is still or again outside with him. */ get outside() {
    const m = moment(this.W, this.f, _m);
    return m[SPOT.share + 1] < (this.out ? 0.35 : 0.85);
  }
  /** He walks off before the door is shut. */ leave() {
    if (this.out && !this.gone && this.t >= this.dur) this.gone = this.t;
  }
  /** Moves on; call once before place(). True while the car has him. */
  step(dt: number, r: Rig) {
    const { W, c, out } = this,
      seat = c.clip ?? 'drive';
    this.t += dt;
    const f = (this.t - this.before) * RATE,
      first = !this.did;
    if (first) this.did = 1;
    /* the recorded way waits at its first moment for his last step */ if (first && !out && f < 0) void r.play(this.clip, { fade: 0.2, speed: 0, hold: true });
    if (this.did === 1 && f >= 0) {
      this.did = 2;
      if (!out && !first) r.tempo(this.clip, RATE / 30);
      else void r.play(this.clip, { fade: 0.2, speed: RATE / 30, hold: true });
    }
    if (!out && this.did === 2 && f >= this.sits) {
      this.did = 3;
      void r.play(seat, { fade: 0.35, loop: true });
    }
    if (c.door) {
      const open = out ? -OPENS * RATE : this.when('handle')![2] + 1,
        shut = out ? this.when('push')![2] : this.when('inner')![2] + 1,
        near = this.side > 0 ? 0 : 1;
      if (this.moved < 1 && f >= open && (f > open + (out ? 16 : 9) || (r.palms[near].on && r.there(near)))) this.moved = (c.move(this.side, true), 1);
      if (this.moved < 2 && (f >= shut || this.gone)) this.moved = (c.move(this.side, false), 2);
    }
    if (c.rail) {
      if (this.moved < 1 && this.t >= (out ? 0.12 : this.before - RAIL + 0.2)) this.moved = (c.move(this.side, true), 1);
      if (this.moved === 1 && (f >= (out ? W.n - STANDS - 2 : this.sits + 2) || this.gone)) this.moved = (c.move(this.side, false), 2);
    }
    if (out && this.did === 2 && this.t >= this.dur) {
      this.did = 4;
      r.stop(false, FADE);
    }
    if (this.gone ? this.t > this.gone + 0.2 : f > W.n + (out ? 6 : 0) && this.t > this.dur) this.done = true;
    return this.t < this.dur;
  }
  private moved = 0;
  /** Puts the body where it belongs now. Out of the car the last moments belong to his own feet, only a hand is still on the door. */
  place(body: THREE.Object3D, r: Rig) {
    const { c, side: s } = this,
      m = this.spot(this.f),
      new_ = 1 - smooth(this.t / this.settle),
      inside = m[SPOT.share + 1],
      x = this.slid(0),
      out = 1 - m[SPOT.share] - inside,
      yaw = s * (m[SPOT.yaw] + this.turn * (this.out ? smooth(1 - inside) : new_)),
      p = r.local('Pelvis', h).multiply(body.scale);
    this.from(a.copy(this.p[0]), 0);
    a.x -= 2 * (this.hips[2].x + this.W.ref.hip[0]) * x;
    a.y += 0.05 * Math.sin(Math.PI * x);
    a.x *= s;
    q.setFromAxisAngle(up1, yaw);
    b.copy(p).applyQuaternion(q);
    body.position.copy(a).sub(b);
    c.root.localToWorld(body.position);
    c.root.getWorldQuaternion(body.quaternion).multiply(q);
    // outside he stands upright, whatever the car stands on
    const k = smooth(this.out ? (1 - out) * 1.2 : inside);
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
    const { c, side: s, W, t } = this,
      f = this.f,
      n = W.n,
      /* outside his own feet go on from where they stand now */ mine = this.out && t >= this.dur,
      still = mine && [0, 1].every((i) => this.stands(i, f)),
      end = this.gone || (still && this.t > this.dur + FADE + 0.05) ? 0 : 1,
      new_ = 1 - smooth(t / this.settle);
    this.spot(f);
    const k0 = Math.floor(f),
      duck = this.duck[k0] + (this.duck[Math.min(n - 1, k0 + 1)] - this.duck[k0]) * (f - k0);
    if (t < this.dur) {
      r.bend = duck;
      r.pitch = r.roll = r.thrown = 0;
    } else if (mine) {
      r.bend = 0;
      r.bow(duck);
    }
    if (mine && end) r.plants = still ? 2 : 1;
    r.footK = this.out ? smooth(((t - this.before) * RATE) / 7) : 1 - smooth((f - this.sits) / 12);
    for (let j = 0; j < 2; j++) {
      const i = s > 0 ? j : 1 - j,
        x = this.slid((j === this.near) === this.out ? 0.03 : -0.03),
        o = this.off[j + 1];
      this.from(a.copy(this.p[j + 1]), j + 1);
      a.y += 0.35 * Math.min(0.2, o.length()) * Math.sin(Math.PI * new_) + 0.05 * Math.sin(Math.PI * x);
      a.x -= 2 * (this.hips[2].x + W.ref.hip[0]) * x;
      a.x *= s;
      body.worldToLocal(c.root.localToWorld(a));
      r.footT[i].copy(a);
      r.footW[i] = end;
    }
    for (let i = 0; i < 2; i++) {
      const P = r.palms[i],
        me = (i === 0) === s > 0 ? 'L' : 'R',
        shoulder = r.local(i ? 'R_UpperArm' : 'L_UpperArm', X),
        arm = 0.68 * r.bs;
      let on: string | null = null;
      const hold = (what: string, grip: number) => {
        body.worldToLocal(c.root.localToWorld(h));
        /* what is too far away he stretches for, if it is not hopeless */ if (h.distanceTo(shoulder) > (P.on === what ? 1.1 : 1) * r.bs) return;
        on = what;
        P.p.copy(h.sub(shoulder).clampLength(0, arm).add(shoulder));
        P.f.copy(toBody(c.root, body, b.normalize()));
        P.n.copy(toBody(c.root, body, a.normalize()));
        P.grip = grip;
      };
      const steers = () => {
        on = 'wheel';
        /* his palms are set to it already */ P.grip = 1;
      };
      if (wheel && this.out && (t - this.before) * RATE < 2) steers();
      if (c.rail) {
        const u = this.out ? t : t - this.before + RAIL,
          at = this.out ? n - STANDS - 2 : this.sits + 2,
          first = me === (this.out ? 'L' : 'R');
        if (first ? u > 0.02 && u < 0.5 : f > at - 9 && f < at + 16) {
          onRail(c, s, first !== this.out);
          hold('rail', GRIP.edge);
        }
      }
      let free = this.sits - 8,
        busy = -9;
      for (const { hand, what, from, to, slide } of this.holds) {
        if (hand !== me) continue;
        if (what === 'wheel') {
          if (wheel && (this.across ? this.slid(0) > 0.7 : f > free)) steers();
          continue;
        }
        free = Math.max(free, to + 1);
        const shuts = what === 'inner' && !this.out && f > to && c.open(s) > 0.02;
        if (shuts) free = f + 1;
        if (this.gone || !((f >= Math.max(busy, from - (what === 'push' ? 14 : 10)) || (what === 'handle' && this.held > 0.3)) && (f <= to || shuts))) {
          busy = to;
          continue;
        }
        busy = to;
        if (c.door && what === 'handle') atDoor(c, s);
        else if (c.door && slide) {
          const k = clamp((f - slide[0]) / (slide[1] - slide[0]));
          along(c, s, this.out ? 1 - k : k);
        } else if (c.door && what === 'push') against(c, s);
        else if (c.grab) {
          h.set(s * c.grab[0], c.grab[1], c.grab[2]);
          b.set(-0.3 * s, 0.9, 0.3);
          a.set(-0.6 * s, 0, 0.8);
        } else if (c.door) {
          h.set(s * (c.hw + 0.02), Math.min(c.belt + 0.1, c.roof - 0.5), c.door[0] - 0.02);
          b.set(-0.25 * s, 0.95, 0);
          a.set(-s, 0, 0.2);
        } else continue;
        hold(what, GRIP[what]);
      }
      P.on = this.done ? undefined : on;
      P.w = P.dir = on ? 1 : 0;
    }
    r.elbows = wheel ? 0.55 * (this.out ? 0 : smooth((f - this.sits + 3) / 20)) : 0;
  }
}
/** A direction of the car, seen from the body. */
const m = new THREE.Quaternion(),
  m2 = new THREE.Quaternion();
function toBody(car: THREE.Object3D, body: THREE.Object3D, d: THREE.Vector3) {
  return d.applyQuaternion(car.getWorldQuaternion(m)).applyQuaternion(body.getWorldQuaternion(m2).invert()).normalize();
}
