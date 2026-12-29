import * as THREE from 'three';
import type { Post } from './view_clear';
import { G, SOLID, type RAPIER } from '../core/physics';
import { VIEW, link } from '../combat/view/link';
import { next } from '../core/next';
import type { Camera, Subject } from './camera';
import type { Body } from './view_eyes';
import { clamp, damp, mix, spring, trail, wrap } from './view_math';

const UP = new THREE.Vector3(0, 1, 0),
  NOWHERE = new THREE.Vector3(),
  _a = new THREE.Vector3(),
  _f = new THREE.Vector3(),
  _n = new THREE.Vector3(),
  _m = new THREE.Vector3(),
  _p = new THREE.Vector3(),
  _q = new THREE.Vector3();
/** in a small room: degrees, metres, metres to his side, top of his head from the upper edge */ const ROOM = [66, 1.9, 0.45, 0.32] as const,
  /** the same between walls outdoors */ NARROW = [57, 2.4, 0.5] as const,
  TOP = 1.76,
  LOW = 1.45,
  /** m, among hanging cloth, stacked boxes and moving cars */ NEAREST = 0.95,
  /** where his head stands beside a wall at most, share of half the picture */ EDGE = 0.72,
  /** m up, to look over what is no taller than he */ RISE = 0.55,
  /** with the thin things that only his body notices, see world/faces.ts */ DRAWN = SOLID | G.FACE;
const tan = (deg: number) => Math.tan((deg * Math.PI) / 360);

/** The view behind him in the new version: close, always as far, and at the height of the ground he stands on. */
export class Behind {
  /** where the view stands and its angle, before he looks out of his own eyes */ readonly pos = new THREE.Vector3();
  fov: number = VIEW.walk[0];
  /** where the way to the view begins */ readonly neck = new THREE.Vector3();
  /** the picture looks up from where the mouse points while he lies, radians. To the sides only the mouse turns it. */ lift = 0;
  /** he stands before the lens and gives way */ gone = false;
  /** free of him: his head to the view, m */ dist = 3.3;
  private at = new THREE.Vector3();
  private feet = new THREE.Vector3();
  private y = 0;
  private yv = { v: 0 };
  private climb = 0;
  private goal = 0;
  private lag = 0;
  private quick = 0;
  private quickV = { v: 0 };
  private ready = 0;
  private readyV = { v: 0 };
  private inside = 0;
  private side = 0.45;
  private sideV = { v: 0 };
  private hand = 1;
  private handT = 0;
  private probe = 0;
  private dv = { v: 0 };
  private yaw = 0;
  private spin = 0;
  /** from his neck to the lens, and how fast that changes */ private lens = 1;
  private lensV = 0;
  private freeT = 0;
  constructor(private c: Camera) {}
  /** `cut`: at once where it belongs, after a jump in place or when nobody has seen this view for a while. */
  step(dt: number, b: Body, s: Subject, yaw: number, pitch: number, cut: boolean) {
    const c = this.c,
      frame = c.frame,
      T = _a.copy(s.pos).add(link.gun.lean).add(frame.lean),
      at = this.at,
      feet = this.feet;
    if (Math.hypot(at.x - T.x, at.z - T.z) > 5) cut = true;
    // sideways and ahead: a little behind him, the same at any rate of pictures
    if (cut) at.set(T.x, 0, T.z);
    else {
      at.x = trail(at.x, feet.x, T.x, VIEW.pull, dt);
      at.z = trail(at.z, feet.z, T.z, VIEW.pull, dt);
    }
    const mx = T.x - feet.x,
      mz = T.z - feet.z;
    feet.copy(T);
    // the height of the ground: a jump leaves it in the picture, stairs and kerbs come softly
    const off = clamp(T.y - Math.min(b.floor, T.y), 0, 0.6),
      floor = T.y - off;
    if (cut) {
      this.y = this.goal = floor;
      this.yv.v = this.climb = 0;
    } else if (dt > 0) this.climb = damp(this.climb, b.ground || off >= 0.6 ? clamp((floor - this.goal) / dt, -7, 3) : 0, b.ground ? 6 : 12, dt);
    this.goal = floor;
    this.y = spring(this.y, this.yv, floor + (b.ground ? 0.6 : 0.35) * this.climb * 0.16, 0.16, dt);
    // lens and distance
    {
      const R = c.roomSound,
        to = R ? clamp((7.5 - R) / 3.5) : 0;
      this.inside = cut ? to : damp(this.inside, to, 2.6, dt);
    }
    if (cut) {
      this.quick = b.sprint ? 1 : 0;
      this.ready = link.gun.out ? 1 : 0;
      this.quickV.v = this.readyV.v = 0;
    } else {
      this.quick = spring(this.quick, this.quickV, b.sprint ? 1 : 0, 0.17, dt);
      this.ready = spring(this.ready, this.readyV, link.gun.out ? 1 : 0, 0.2, dt);
    }
    this.narrow(dt, cut);
    const Q = this.quick,
      I = this.inside,
      N = this.close,
      all = mix(mix(VIEW.walk[1], VIEW.crouch[1], b.low) + (VIEW.sprint[1] - VIEW.walk[1]) * Q, VIEW.ready[1], this.ready),
      far = mix(all, Math.min(all, NARROW[1]), N),
      f = mix(mix(mix(VIEW.walk[0], VIEW.crouch[0], b.low), VIEW.ready[0], this.ready) + (VIEW.sprint[0] - VIEW.walk[0]) * Q, NARROW[0], N);
    this.wide = mix(mix(mix(VIEW.side, VIEW.sideReady, this.ready), NARROW[2], N), ROOM[2], I);
    const back = mix(far, Math.min(far, ROOM[1]), I) + s.aim * 0.55 + (s.far ?? 0) + frame.far;
    this.fov = mix(f, ROOM[0], I) - s.aim * 3;
    // what he is ahead of the view does not make him smaller, only his start does
    const sy = Math.sin(yaw),
      cy = Math.cos(yaw),
      ahead = clamp((T.x - at.x) * sy + (T.z - at.z) * cy, -0.1, 0.25);
    this.lag = cut ? 0 : damp(this.lag, ahead, 5, dt);
    const want0 = (back * frame.tight - this.lag) * (pitch > 0.1 ? 1 - Math.min(0.45, (pitch - 0.1) * 0.7) : 1),
      top = mix(mix(TOP, LOW, b.low), 0.95, b.lies) - 0.55 * b.slide - 0.45 * this.lag /* he leans into a run */,
      /* the height the picture turns about: with it his head stays at the same place in the picture whatever lens and distance */ h =
        top - (0.5 - mix(VIEW.head, ROOM[3], I)) * 2 * back * tan(this.fov) + 0.45 * clamp(pitch, 0, 0.6);
    // over which shoulder, and in a small room from which side
    c.pivot.set(at.x, this.y + h + 0.12 * off - c.own.dip.x * next.bob, at.z);
    if (cut) this.probe = this.handT = 0;
    this.round(cut ? 0 : dt, b, yaw, pitch, want0, mx, mz);
    this.lift = 0.2 * b.lies;
    const vy = yaw,
      vp = Math.max(-1.2, pitch - this.lift),
      cp = Math.cos(vp);
    {
      /* where his head is beside and before the point the picture turns about: he may sit there turned away and lean out of the picture */ const x = s.head.x - c.pivot.x,
        z = s.head.z - c.pivot.z;
      this.leans = z * sy - x * cy;
      this.half = tan(this.fov) * Math.min(1.78, c.aspect) * (Math.min(want0, cut ? want0 : this.dist) + x * sy + z * cy);
    }
    const side = (this.past ? this.beyond(this.hand) : this.wide) * this.hand + c.beside;
    this.side = cut ? side : spring(this.side, this.sideV, side, this.past ? 0.5 : this.dist < 0.8 ? 0.16 : 0.3, dt);
    _f.set(Math.sin(vy) * cp, Math.sin(vp), Math.cos(vy) * cp);
    // from his neck to the view: a low wall behind him is no wall between them
    const S = this.neck.copy(c.pivot).setY(c.pivot.y - h + mix(mix(1.5, 1.2, b.low), 0.6, b.lies) - 0.5 * b.slide),
      n = _n
        .copy(c.pivot)
        .addScaledVector(_f, -want0)
        .add(_m.set(-Math.cos(vy) * this.side, 0, Math.sin(vy) * this.side))
        .sub(S),
      L = n.length();
    n.multiplyScalar(1 / L);
    this.keep(dt, S, n, L, vy, mx, mz, cut);
    this.uncover(cut ? 0 : dt, S, n, mx, mz);
    this.pos.copy(S).addScaledVector(n, this.dist);
    this.shoulder(cut ? 0 : dt, vy, vp, mx, mz);
    const w = c.world;
    if (s.pos.y > w.heightAt(s.pos.x, s.pos.z) - 0.4) this.pos.y = Math.max(this.pos.y, w.heightAt(this.pos.x, this.pos.z) + 0.28);
    c.want = want0;
    c.dist = this.pos.distanceTo(S);
  }
  /** where keep() wants the view, m from his neck */ private aim = 3.3;
  /** beside a wall: its share, and how far back and to his right the view stands, m */ private by = 0;
  private byV = { v: 0 };
  private back = 0;
  private backV = { v: 0 };
  private out = 0;
  private outV = { v: 0 };
  /** the free way back at the side it changes to, m */ private pass = 9;
  /** where the last picture was taken: m back, m to his right */ private stood = new THREE.Vector2();
  private fell = false;
  /** 0..1 no room at his side: the view rises */ private shut = 0;
  /** m the view stands to his side */ private wide = 0.66;
  /** 0..1 between walls, and the free way in eight directions, m */ private close = 0;
  private free = new Float32Array(8).fill(3);
  private look = 0;
  /** Between walls the view stays nearer all the time, or it would run in and out with every turn. */
  private narrow(dt: number, cut: boolean) {
    const c = this.c,
      F = this.free;
    for (let n = cut ? 8 : 1; n--; this.look = (this.look + 1) % 8) {
      const a = (this.look * Math.PI) / 4;
      F[this.look] = c.sweep(c.pivot, _f.set(Math.sin(a), 0, Math.cos(a)), 3, c.feeler, SOLID);
    }
    const to = clamp((4.2 - Math.min(F[0] + F[4], F[1] + F[5], F[2] + F[6], F[3] + F[7])) / 1.8);
    this.close = cut ? to : damp(this.close, to, 1.6, dt);
  }
  /** the last wall behind him was a car that drives or a roof of cloth, which the view may enter for a moment */ private soft = false;
  /** The place `d` metres back from the point the picture turns about, at his side `x`. */
  private spot(yaw: number, pitch: number, d: number, x: number, out: THREE.Vector3) {
    const p = this.c.pivot,
      l = Math.cos(pitch) * d,
      s = Math.sin(yaw),
      z = Math.cos(yaw);
    return out.set(p.x - s * l - z * x, p.y - Math.sin(pitch) * d, p.z - z * l + s * x);
  }
  /** m to his side, `side` at most, at which his head stands within EDGE, `d` metres before the lens */
  private edge(d: number, side: number) {
    return Math.sign(side) * Math.min(Math.abs(side), EDGE * tan(this.fov) * Math.min(1.78, this.c.aspect) * d);
  }
  /** How far back the view can stand, `side` metres to his right at most, with a wall behind him. The nearer, the closer to him, or he would leave the picture. */
  private rail(side: number, yaw: number, pitch: number, most: number, go = NOWHERE) {
    const c = this.c,
      from = _a.copy(this.neck).add(go),
      free = (d: number) => {
        const to = this.spot(yaw, pitch, d, this.edge(d, side), _p).sub(this.neck),
          l = to.length();
        return c.sweep(from, to.multiplyScalar(1 / l), l, c.feeler, this.soft ? SOLID | G.SHELF : undefined) > l - 0.01;
      };
    if (free(most)) return most;
    let a = 0.15,
      b = most;
    for (let i = 0; i < 6; i++) {
      const m = (a + b) / 2;
      if (free(m)) a = m;
      else b = m;
    }
    return a;
  }
  /** With a wall behind him the view passes him at his side as far as he stays in the picture. Where there is no room for that he gives way. */
  private shoulder(dt: number, yaw: number, pitch: number, mx: number, mz: number) {
    const c = this.c,
      near = Math.min(this.dist, this.aim),
      k = clamp(2 - near),
      p = c.pivot,
      s = Math.sin(yaw),
      z = Math.cos(yaw),
      cp = Math.cos(pitch),
      place = () => this.stood.set((p.x - this.pos.x) * s * cp + (p.y - this.pos.y) * Math.sin(pitch) + (p.z - this.pos.z) * z * cp, (p.x - this.pos.x) * z - (p.z - this.pos.z) * s);
    const soft = dt > 0 && !(this.fell && k > 0);
    this.by = soft ? spring(this.by, this.byV, k, 0.12, dt) : dt > 0 ? 1 : k;
    if (k <= 0 && this.by < 0.01) {
      this.by = this.byV.v = this.backV.v = this.outV.v = this.shut = 0;
      this.pass = 9;
      place();
      this.back = this.stood.x;
      this.out = this.stood.y;
    } else {
      const side = this.hand * this.wide;
      let back = this.rail(side, yaw, pitch, c.want);
      /* where he will be, and how he will look then */ if (dt > 0 && (Math.abs(this.spin) > 0.3 || Math.hypot(mx, mz) > 1e-3))
        for (const ahead of [0.1, 0.2, 0.32]) {
          const go = _m.set(mx, 0, mz).multiplyScalar(ahead / dt),
            l = go.length();
          if (l > 0.02) go.setLength(Math.max(0, c.sweep(this.neck, _q.copy(go).multiplyScalar(1 / l), l, c.feeler) - 0.05));
          back = Math.min(back, this.rail(side, yaw + clamp(this.spin * ahead, -1.1, 1.1), pitch, c.want, go));
        }
      back = Math.min(back, this.pass);
      if (soft) {
        /* he walks away from the wall: the view stands still */ if (back > this.back) this.back = Math.min(back, this.back + Math.max(0, mx * s + mz * z));
        this.back = spring(this.back, this.backV, back, back < this.back ? 0.12 : this.back < 1 ? 0.18 : 0.3, dt);
        const was = this.out,
          to = spring(was, this.outV, this.edge(this.back, side), 0.16, dt);
        /* narrower on the way to his other side: first closer to him */ this.pass = this.rail(to, yaw, pitch, Math.max(0.2, this.back));
        if (this.pass < this.back - 0.05) this.outV.v = 0;
        else {
          this.out = to;
          this.pass = 9;
        }
      } else {
        /* from where it stands now, not farther than it has to */ this.back = dt > 0 ? this.stood.x : back;
        this.out = dt > 0 ? this.stood.y : side;
        this.backV.v = this.outV.v = 0;
        this.pass = 9;
      }
      let now = this.rail(this.out, yaw, pitch, Math.max(0.2, this.back)),
        least = dt > 0 ? this.back - now : 0;
      /* past a corner that comes in from the side, if that is shorter */ if (least > 0.2) {
        const x = this.out;
        for (const f of [0.6, 0.2, -0.2, -0.6, -1]) {
          const l = this.rail(x * f, yaw, pitch, this.back),
            m = Math.hypot(this.back - l, x - x * f);
          if (m < least - 0.05) {
            least = m;
            now = l;
            this.out = x * f;
            this.outV.v = 0;
          }
        }
      }
      if (this.back > now) {
        this.back = now;
        this.backV.v = Math.min(0, this.backV.v);
      }
      if (dt <= 0) this.out = this.edge(this.back, side);
      this.pos.lerp(this.spot(yaw, pitch, this.back, this.edge(this.back, this.out), _q), this.by);
      const to = _q.copy(this.pos).sub(this.neck),
        l = to.length();
      if (l > 0.02) {
        to.multiplyScalar(1 / l);
        let free = c.sweep(this.neck, to, l, c.feeler, this.soft ? SOLID | G.SHELF : undefined);
        /* it may stand among goods, and leaves them step by step */ if (this.soft && free < l) free = Math.min(c.sweep(this.neck, to, l, c.feeler, SOLID), mix(l, free, clamp(this.by)));
        this.pos.copy(this.neck).addScaledVector(to, free);
      }
      place();
      /* no room at either side: over him */ const shut = k * clamp(1.15 - Math.abs(this.out / this.edge(Math.max(0.3, this.back), side)));
      this.shut = soft ? damp(this.shut, shut, 12, dt) : shut;
      if (this.shut > 0.02) this.pos.y += c.sweep(this.pos, UP, 0.42 * this.shut, c.feeler, SOLID);
      this.above(dt, k > 0.5 && this.back < 0.95 && Math.abs(this.spin) < 1.2, yaw, pitch);
    }
    /* how much of the middle of the picture his head and back take */ let hides = false;
    const m1 = this.gone ? 1.05 : 0.85;
    for (const low of [0, 0.35]) {
      const d = _p.copy(this.neck).setY(this.neck.y + 0.1 - low).sub(this.pos);
      let l = d.length();
      if (!low) {
        /* he needs a moment to give way, so he begins before the view is there */ const v = dt > 0 ? (l - this.lens) / dt : 0;
        this.lens = l;
        this.lensV = damp(this.lensV, v, 25, dt);
        if (l < 0.95) l += clamp(this.lensV, -4, 0) * 0.1 * clamp(Math.abs(this.spin) / 2);
      }
      if ((!low && l < (this.gone ? 0.62 : 0.54)) || (l < m1 && d.dot(_q.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp)) > l * (this.gone ? 0.9 : 0.93))) hides = true;
    }
    /* and comes back only when the view stays away */ this.freeT = hides || dt <= 0 ? 0 : this.freeT + dt;
    this.gone = hides || (this.gone && dt > 0 && this.freeT < 0.06);
  }
  /** 0..1 the view stands over what is behind him, and how far back there, m */ private over = 0;
  private overV = { v: 0 };
  private far = 0;
  /** What stands right behind him is no taller than he, like a rickshaw: the view goes up and then back over it. */
  private above(dt: number, shut: boolean, yaw: number, pitch: number) {
    if (!shut && this.over < 0.01) return void (this.over = this.overV.v = this.far = 0);
    const c = this.c,
      up = c.sweep(this.pos, UP, RISE, c.feeler, SOLID),
      top = _m.copy(this.pos).setY(this.pos.y + up),
      most = Math.max(0, c.want - this.back),
      go = (a: number) => _n.set(-Math.sin(a) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(a) * Math.cos(pitch)),
      /* before a taller thing beside it comes behind him */ soon = Math.abs(this.spin) > 0.2 ? c.sweep(top, go(yaw + this.spin * 0.3), most) : most,
      back = go(yaw),
      far = c.sweep(top, back, most),
      head = _a.copy(this.neck).setY(this.neck.y + 0.3),
      way = _q.copy(top).addScaledVector(back, far).sub(head),
      l = way.length(),
      free = up > RISE - 0.05 && Math.min(far, soon) > (this.over > 0.5 ? 0.8 : 1.1) && c.sweep(head, way.multiplyScalar(1 / l), l, c.feeler) > l - 0.05;
    this.over = dt > 0 ? spring(this.over, this.overV, shut && free ? 1 : 0, 0.16, dt) : shut && free ? 1 : 0;
    this.far = Math.min(far, dt > 0 && this.over > 0.1 ? damp(this.far, Math.min(far, soon), 8, dt) : Math.min(far, soon));
    this.pos.y += up * clamp(this.over * 2);
    this.pos.addScaledVector(back, this.far * clamp(this.over * 2 - 1));
  }
  /** metres to the side while he crouches behind something and the view looks past it, 0: as always */ private past = 0;
  /** his head, m to the right, and half the picture at his place, m */ private leans = 0;
  private half = 2.6;
  /** How far the view may go to that side to look past something: his head and shoulder stay in the picture, clear of the map. */
  private beyond(hand: number) {
    return clamp(0.34 * this.half + this.leans * hand, 0.4, VIEW.peek);
  }
  /** How many of seven looks into the picture go far, from a place `side` metres beside him; -1: something stands there. */
  private open(yaw: number, pitch: number, want: number, side: number) {
    const c = this.c;
    if (c.boom(yaw, pitch, side, want) < want * 0.95) return -1;
    const s = Math.sin(yaw),
      z = Math.cos(yaw),
      at = _a.set(
        c.pivot.x - s * want * Math.cos(pitch) - z * side,
        c.pivot.y - want * Math.sin(pitch),
        c.pivot.z - z * want * Math.cos(pitch) + s * side,
      );
    let n = 0;
    for (let i = -3; i <= 3; i++) {
      const a = yaw + i * 0.19;
      if (c.sweep(at, _f.set(Math.sin(a), 0, Math.cos(a)), want + 7, c.feeler) > want + 6) n++;
    }
    return n;
  }
  /** He hides behind a wall: the view steps to the side from which more of what is behind it can be seen. */
  private peek(b: Body, yaw: number, pitch: number, want: number) {
    const c = this.c,
      still = b.low > 0.6 && b.speed < 0.6 && !link.gun.out;
    if (!still || c.sweep(c.pivot, _f.set(Math.sin(yaw), 0, Math.cos(yaw)), 3, c.feeler) > 2.9) return void (this.past = 0);
    /* chosen once for this place, and never while the mouse turns the view */ if (this.past || Math.abs(this.spin) > 0.2) return;
    let most = this.open(yaw, pitch, want, VIEW.side * this.hand) + 0.5,
      best = 0;
    for (const s of [this.hand, -this.hand]) {
      const n = this.open(yaw, pitch, want, this.beyond(s) * s);
      if (n > most) {
        most = n;
        best = s;
      }
    }
    this.past = best ? VIEW.peek : 0;
    if (best) this.hand = best;
  }
  /** The view never turns by itself: it comes nearer, or goes over the other shoulder. */
  private round(dt: number, b: Body, yaw: number, pitch: number, want: number, mx: number, mz: number) {
    const c = this.c;
    this.handT -= dt;
    if (--this.probe > 0) return;
    this.probe = 6;
    this.peek(b, yaw, pitch, want);
    const go = Math.min(1, dt > 0 ? 0.16 / dt : 0),
      p = _a.set(c.pivot.x + mx * go, c.pivot.y, c.pivot.z + mz * go),
      room = (s: number) => c.boom(yaw, pitch, this.wide * s, want, p) / want,
      near = Math.min(this.dist, this.aim),
      tight = near < 1.8;
    /* with the wall still to come it may change again at once: the way over is free */ if ((this.handT > 0 && !(near < 0.9 && this.dist > 1.2)) || this.past) return;
    const now = room(this.hand),
      soon = yaw + clamp(this.spin * 0.25, -0.6, 0.6);
    /* the side on which he can be seen from farther away */ if (tight) {
      const side = this.hand * this.wide;
      if (this.rail(-side, soon, pitch, want) > this.rail(side, soon, pitch, want) * 1.2 + (near < 0.9 ? 0.02 : 0.3)) {
        this.hand = -this.hand;
        this.handT = 0.3;
      }
    } else if (this.hand < 0 ? room(1) > 0.97 : now < 0.8 && room(-1) > now + 0.3) {
      this.hand = -this.hand;
      this.handT = 0.6;
    }
  }
  /** seconds a post has stood between him and the view */ private hid = 0;
  /** What stands there at `d` metres is no wider than a pillar of an arcade: on both sides of it the way goes on. */
  private thin(from: THREE.Vector3, n: THREE.Vector3, d: number, L: number) {
    if (d < 0.7) return false;
    const to = Math.min(L, d + 1.1),
      go = (m: number) => this.c.sweep(from, _p.copy(n).applyAxisAngle(UP, Math.atan(m / d)), to, this.c.feeler) >= to - 0.02;
    return go(0.4) ? go(-1.05) : go(-0.4) && go(1.05);
  }
  /** What the last sweep met is a pole: a hand beside it the way is free. Its place stays in _p. */
  private pole(from: THREE.Vector3) {
    const c = this.c,
      q = _p.copy(c.touch).sub(from).setY(0),
      d = q.length(),
      a = Math.atan(0.24 / Math.max(d, 0.05)),
      free = (s: number) => c.sweep(from, _q.copy(q).applyAxisAngle(UP, s * a), d + 0.4, c.feeler, DRAWN, true) > d + 0.38;
    q.multiplyScalar(1 / Math.max(d, 1e-3));
    if (!free(1) || !free(-1)) return false;
    q.multiplyScalar(d + 0.05).add(from);
    return true;
  }
  /** pillars that go because he is behind them, see view_clear.ts */ readonly posts: Post[] = [0, 1].map(() => ({ x: 0, z: 0, r: 0, t: 0, k: 0 }));
  /** What hides him now or in a moment and is no wall makes way for his picture. */
  private uncover(dt: number, S: THREE.Vector3, n: THREE.Vector3, mx: number, mz: number) {
    const c = this.c;
    if (dt <= 0 || this.dist <= 0.6) return;
    /* from his neck, and as wide as his body for poles before it, high and low */ for (const low of [0, 0.3, 0.8])
      for (const ahead of low ? [0, 0.25] : [0, 0.18, 0.32]) {
        const from = _m.set(S.x + (mx * ahead) / dt, S.y - low, S.z + (mz * ahead) / dt),
          m = _a.copy(n).multiplyScalar(this.dist).setY(n.y * this.dist + low),
          L = m.length() - 0.1;
        m.normalize().applyAxisAngle(UP, clamp(this.spin * ahead, -1, 1));
        if (!low) this.pillar(from, m, L);
        else for (let left = L, i = 0; i < 2 && left > 0.3; i++) {
          const d = c.sweep(from, m, left, c.body, DRAWN, true) + 0.8;
          if (!c.struck || !this.pole(from)) break;
          this.away(_p.x, _p.z, 0.35);
          /* and what stands behind it */ from.addScaledVector(m, d);
          left -= d;
        }
      }
  }
  private pillar(from: THREE.Vector3, m: THREE.Vector3, L: number) {
    const c = this.c,
      d = c.sweep(from, m, L, c.feeler, SOLID, true),
      h = c.struck;
    if (!h) return;
    const { halfExtents: e, radius = 9 } = h.shape as { halfExtents?: { x: number; z: number }; radius?: number };
    if ((e ? Math.max(e.x, e.z) : radius) < 0.9) {
      const t = h.translation();
      this.away(t.x, t.z, (e ? Math.hypot(e.x, e.z) : radius) + 0.2, true);
    } else if (this.thin(from, m, d, L)) this.away(from.x + m.x * (d + 0.45), from.z + m.z * (d + 0.45), 0.7);
  }
  private away(x: number, z: number, r: number, sure = false) {
    const P = this.posts,
      p = P.find((q) => q.k > 0 && Math.hypot(q.x - x, q.z - z) < (r < 0.4 ? 0.3 : 0.6)) ?? (P[0].k <= P[1].k ? P[0] : P[1]);
    if (p.k <= 0 || sure) Object.assign(p, { x, z, r });
    p.t = 0.15;
  }
  /** the last reach() ended at a car that drives, or at a roof of cloth */ private passing = false;
  /** The free way to the view. A car that stands is a wall like others, but over the roof of a low one he can be seen from the chest up. */
  private reach(from: THREE.Vector3, n: THREE.Vector3, far: number, ball?: RAPIER.Ball) {
    const c = this.c,
      d = c.sweep(from, n, far, ball),
      s = c.struck,
      v = s && s.collisionGroups() >>> 16 === G.VEHICLE ? s.parent()?.linvel() : null,
      stands = !!v && Math.hypot(v.x, v.z) < 0.4;
    this.passing = c.car && d < far - 0.05 && !stands;
    if (!stands || d > far - 0.05) return d;
    const high = _p.copy(from).setY(from.y + 0.24),
      to = _q.copy(from).addScaledVector(n, far).sub(high),
      L = to.length();
    return c.sweep(high, to.multiplyScalar(1 / L), L) > L - 0.05 ? far : d;
  }
  /** Nothing between him and the view: it moves in before a wall comes, and out again slowly. */
  private keep(dt: number, S: THREE.Vector3, n: THREE.Vector3, L: number, vy: number, mx: number, mz: number, cut: boolean) {
    const c = this.c,
      far = Math.max(L, cut ? 0 : Math.min(this.dist, 8)),
      hit = this.reach(S, n, far),
      car = this.passing,
      /* a post is no wall: the view swings past behind it, and goes before it when he stays there */ post = !cut && !car && hit < far - 0.05 && this.thin(S, n, hit, far),
      free = post ? far : hit,
      wall = car ? c.sweep(S, n, far, undefined, SOLID) : free;
    this.hid = post ? this.hid + dt : 0;
    let goal = Math.min(free, L);
    if (post && (this.hid > 0.35 || L < hit + 0.45)) goal = Math.min(goal, Math.max(0.6, hit - 0.05));
    if (free >= L - 0.05)
      for (const a of [-0.32, 0.32]) {
        const m = _a.copy(n).applyAxisAngle(UP, a),
          d = this.reach(S, m, L, c.feeler);
        if (d < L && !this.thin(S, m, d, L)) goal = Math.min(goal, Math.max(d * 1.25, L * 0.72));
      }
    const spin = dt > 0 && !cut ? wrap(vy - this.yaw) / dt : 0,
      still = Math.hypot(mx, mz) < 1e-4;
    this.yaw = vy;
    this.spin = cut ? 0 : damp(this.spin, spin, 20, dt);
    let soon = 0,
      haste = 0,
      firm = wall;
    if (!cut && dt > 0 && (Math.abs(this.spin) > 0.15 || !still))
      for (const ahead of VIEW.soon) {
        const go = (Math.hypot(mx, mz) * ahead) / dt,
          from = _m.copy(S);
        /* where he will be, or before the wall he runs against */ if (go > 0.02) from.addScaledVector(_p.set(mx, 0, mz).normalize(), Math.max(0, c.sweep(S, _p, go, c.feeler) - 0.05));
        const m = _a.copy(n).applyAxisAngle(UP, clamp(this.spin * ahead, -1.8, 1.8));
        /* behind cloth only the wall counts */ let d = car ? c.sweep(from, m, L, c.feeler, SOLID) : this.reach(from, m, L, c.feeler);
        /* cloth and boxes still to come: no nearer than it will stay among them */ if (!car && this.passing)
          d = Math.max(d, Math.min(NEAREST + 0.1, c.sweep(from, m, L, c.feeler, SOLID)));
        if (car) firm = Math.min(firm, d - 0.1);
        if (d < L - 0.05 && d - 0.1 < goal && !this.thin(from, m, d, L)) {
          goal = Math.max(d - 0.1, 0.1);
          /* the one for which it has to hurry most, not the first one */ if ((this.dist - goal) / ahead > haste) {
            haste = (this.dist - goal) / ahead;
            soon = Math.max(0.09, ahead * 0.5);
          }
        }
      }
    /* he stands, and the next turn may go either way: the closer a wall is beside the line behind him, the nearer the view stays */ if (Math.abs(this.spin) < 1)
      for (const a of [0.05, 0.1, 0.16, 0.22])
        for (const s of [-1, 1]) {
          if (this.spin * s < -0.3) continue;
          const m = _a.copy(n).applyAxisAngle(UP, a * s);
          /* as wide as the sweep behind him: a wall right beside his neck stops that one first */ let d = this.reach(S, m, L);
          if (this.passing) d = c.sweep(S, m, L, undefined, SOLID);
          const to = d + 14 * (a - 0.04);
          if (d < L - 0.05 && to < goal && !this.thin(S, m, d, L)) {
            goal = Math.max(to, 0.1);
            if (this.spin * s > 0.1) soon = 0.05;
          }
        }
    this.soft = car;
    this.aim = car ? Math.max(goal, Math.min(NEAREST, firm)) : goal;
    const was = this.dist;
    if (cut) {
      this.dist = goal;
      this.dv.v = 0;
    } else {
      if (goal > this.dist) this.dist = Math.min(goal, this.dist + Math.max(0, mx * Math.sin(vy) + mz * Math.cos(vy)));
      const left = goal - this.dist,
        T = left < 0 || this.dist < 1.8 ? (post ? 0.35 : soon || (left > 0 && left < 0.9 && this.dist < 1.2 ? 0.1 : 0.2)) : 0.45;
      /* coming out fast it brakes in time */ this.dist = spring(
        this.dist,
        this.dv,
        goal,
        this.dv.v > 0 && left > 0 ? clamp((2 * left) / this.dv.v, 0.04, T) : T,
        dt,
      );
    }
    /* moving in it stops where it should, and not in his head */ if (was >= goal && this.dist < goal) {
      this.dist = goal;
      this.dv.v = 0;
    }
    c.clear = free;
    const hard = car ? wall : free;
    if (this.dist > hard) {
      this.dist = hard;
      this.dv.v = goal < hard ? Math.min(0, this.dv.v) : 0;
    }
    if (car) this.dist = Math.min(wall, Math.max(this.dist, Math.min(NEAREST, firm, was + 3 * dt)));
    this.fell = was - this.dist > 0.6;
  }
}
