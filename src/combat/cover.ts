import * as THREE from 'three';
import { G, SOLID } from '../core/physics';
import type { Game, V3 } from '../core/types';
/** What he does with a wall before him. By itself while he aims: crouched behind a low one he comes up, at the end of a high one he leans out. And anywhere with Q and E held: he leans to that side, as far as there is room. */
const V = () => new THREE.Vector3(),
  _o = V(),
  _d = V(),
  _s = V(),
  WHAT = SOLID | G.VEHICLE | G.PROP | G.FACE,
  OUT = 0.52,
  /** how much of it his feet do, the rest is his chest; radians it tilts for that */ FEET = 0.55,
  TILT = 0.42,
  soft = (x: number) => x * x * (3 - 2 * x),
  to = (a: number, b: number, k: number) => a + Math.max(-k, Math.min(k, b - a));
/** What somebody without a gun can look past: the end of the wall before him, or its top. x, z: the foot of the corner, or of the wall right before him; yaw: straight at the wall. */
export interface Edge {
  x: number;
  z: number;
  yaw: number;
  /** 1 the wall ends to his left, -1 to his right; 0 he looks over it */ side: -1 | 0 | 1;
  /** m from his feet to the top of a low wall */ high: number;
}
/** Is there such an end or such a top where he looks? `shoulder`: the side that is tried first. Nothing but rays, once for a press of the key. */
export function edge(g: Game, p: V3, yaw: number, shoulder: number): Edge | null {
  const P = g.physics,
    /* a car may drive off */ STAYS = SOLID | G.PROP | G.FACE,
    D = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)),
    o = V(),
    hit = (h: number) => P.raycast(o.set(p.x, p.y + h, p.z), D, 1.25, STAYS),
    tall = hit(1.32),
    w = tall ?? hit(0.7);
  if (!w || Math.abs(w.normal.y) > 0.3) return null;
  const n = w.normal.setY(0).normalize(),
    a = Math.atan2(-n.x, -n.z),
    to = new THREE.Vector3(-n.x, 0, -n.z),
    left = new THREE.Vector3(to.z, 0, -to.x),
    at = (l: number, out: number, h: number) => o.set(w.point.x + left.x * l + n.x * out, p.y + h, w.point.z + left.z * l + n.z * out);
  /* he looks past it, not at it */ if (D.dot(to) < 0.45) return null;
  if (!tall) {
    const t = P.raycast(at(0, -0.07, 1.7), new THREE.Vector3(0, -1, 0), 1, STAYS),
      high = t && t.normal.y > 0.8 ? 1.7 - t.dist : 0;
    return high > 0.78 && high < 1.26 && !P.raycast(at(0, 0.3, high + 0.24), to, 2.2, WHAT) ? { x: w.point.x, z: w.point.z, yaw: a, side: 0, high } : null;
  }
  const wall = (l: number) => !!P.raycast(at(l, 0.3, 1.32), to, 0.42, STAYS);
  for (const s of shoulder < 0 ? [1, -1] : [-1, 1]) {
    const way = left.clone().multiplyScalar(s);
    let l = 0;
    while (l < 1 && wall(s * l)) l += 0.1;
    if (l >= 1 || l === 0) continue;
    for (let k = 0.05; k > 0.005; k /= 2) l += wall(s * (l - k)) ? 0 : -k;
    /* room to lean out there, and something to see */ if ([0.7, 1.45].some((h) => P.raycast(at(0, 0.3, h), way, l + 0.55, WHAT)) || P.raycast(at(s * (l + 0.28), 0.3, 1.45), to, 2, WHAT)) continue;
    at(s * l, 0, 0);
    return { x: o.x, z: o.z, yaw: a, side: s as -1 | 1, high: 0 };
  }
  return null;
}
export class Cover {
  /** a low wall before him; the side on which a high one ends: 1 right, -1 left */ low = false;
  side: -1 | 0 | 1 = 0;
  /** 0..1 how far he has come up; -1..1 how far he leans out to the right */ up = 0;
  out = 0;
  /** how far his head is out, and how much of it his feet have gone */ readonly shift = V();
  readonly feet = V();
  /** radians his chest tilts to the right */ tilt = 0;
  /** the side of a key that is held, and whether one was only tapped just now */ ask: -1 | 0 | 1 = 0;
  tap = false;
  /** seen from outside: he steps out so far that the gun at his right shoulder passes the end of the wall too */ wide = false;
  private far = OUT;
  private need = OUT;
  private held = '';
  private since = 0;
  private room = 1;
  private t = 0;
  private was = 0;
  constructor(private g: Game) {}
  clear() {
    this.low = false;
    this.side = 0;
    this.up = this.out = this.was = this.tilt = 0;
    this.shift.set(0, 0, 0);
    this.feet.set(0, 0, 0);
  }
  /** Before anybody else reads the keys. Walking without aiming, Q stays the dodge; E does what stands on the screen, unless he aims. */
  keys(on: boolean, aim: boolean) {
    const I = this.g.input,
      still = Math.hypot(I.move.x, I.move.y) < 0.3;
    this.tap = false;
    if (!on) {
      this.held = '';
      this.ask = 0;
      return;
    }
    for (const k of ['KeyQ', 'KeyE'])
      if (I.pressed(k) && (aim || (still && !(k === 'KeyE' && this.g.interact.current))) && !(I.usingPad && (k === 'KeyE' || !aim))) {
        this.held = k;
        this.since = this.g.time;
        if (k === 'KeyE') I.take(k);
      }
    if (this.held && !I.down(this.held)) {
      this.tap = this.held === 'KeyQ' && this.g.time - this.since < 0.2;
      this.held = '';
    }
    /* a controller has one button for it: to the side of the wall's end, or of the left stick */ const pad = I.usingPad
      ? Math.abs(I.move.x) > 0.3
        ? Math.sign(I.move.x)
        : this.ask || this.side || 1
      : 0;
    this.ask = (!this.held ? 0 : pad || (this.held === 'KeyQ' ? -1 : 1)) as -1 | 0 | 1;
  }
  private free(o: V3, d: V3, l: number) {
    return !this.g.physics.raycast(o, d, l, WHAT);
  }
  /** feet, direction of the view, crouched?, wants to shoot?, the shoulder he looks over */
  step(dt: number, p: V3, yaw: number, pitch: number, crouched: boolean, aim: boolean, shoulder: number) {
    if ((this.t -= dt) <= 0) {
      this.t = aim ? 0.08 : 0.16;
      this.look(p, yaw, pitch, crouched, aim, shoulder);
      if (this.ask) {
        const a = _s.set(-Math.cos(yaw) * this.ask, 0, Math.sin(yaw) * this.ask);
        this.room = 1;
        for (const h of crouched ? [0.5, 1.05] : [0.7, 1.55]) {
          const w = this.g.physics.raycast(_o.set(p.x, p.y + h, p.z), a, OUT + 0.3, WHAT);
          if (w) this.room = Math.min(this.room, Math.max(0, (w.dist - 0.3) / OUT));
        }
      }
    }
    this.up = to(this.up, aim && this.low ? 1 : 0, dt / 0.2);
    this.out = to(this.out, this.ask ? this.ask * this.room : aim ? this.side : 0, dt / 0.22);
    this.far = to(this.far, this.wide ? this.need : OUT, dt * 1.6);
    const k = soft(Math.abs(this.out)) * Math.sign(this.out) * this.far;
    this.shift.set(-Math.cos(yaw) * k, -0.08 * Math.abs(k), Math.sin(yaw) * k);
    this.feet.set(this.shift.x * FEET, 0, this.shift.z * FEET);
    this.tilt = (TILT * k) / this.far;
    const v = dt > 0 ? ((k - this.was) / dt) * FEET : 0;
    this.was = k;
    return v;
  }
  private look(p: V3, yaw: number, pitch: number, crouched: boolean, aim: boolean, shoulder: number) {
    const c = Math.cos(pitch),
      d = _d.set(Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c),
      at = (h: number, r = 0) => _o.set(p.x - Math.cos(yaw) * r, p.y + h, p.z + Math.sin(yaw) * r);
    /* what he has begun he keeps until he lets go, unless the wall is gone */ const flat = _s.set(d.x, 0, d.z).normalize(),
      near = crouched ? 0.72 : 1.32,
      wall = !this.free(at(near), flat, 1.25);
    this.low = crouched && wall && this.free(at(1.42), d, 2.2);
    const by = this.ask || this.side;
    if (by && wall && this.wide) {
      const a = V().set(-Math.cos(yaw) * by, 0, Math.sin(yaw) * by),
        /* the barrel stays so far behind his feet */ gun = by < 0 ? 0.53 : 0.2;
      this.need = [OUT, 0.66, 0.8, 0.94].find((o) => this.free(at(near, (o - gun) * by), flat, 1.35)) ?? OUT;
      while (this.need > OUT && !this.free(at(near), a, this.need + 0.3)) this.need = Math.max(OUT, this.need - 0.14);
    } else if (!by) this.need = OUT;
    if (this.low || !wall) {
      if (!this.low && aim && this.side && !this.free(at(near), flat, 1.9)) return;
      this.side = 0;
      return;
    }
    if (aim && this.side && this.ok(at, d, near, this.side)) return;
    const s = (shoulder < 0 ? -1 : 1) as -1 | 1;
    this.side = this.ok(at, d, near, s) ? s : this.ok(at, d, near, -s as -1 | 1) ? (-s as -1 | 1) : 0;
  }
  /** Room to step to that side, and from there a free shot. */
  private ok(at: (h: number, r?: number) => V3, d: V3, h: number, s: -1 | 1) {
    const y = Math.atan2(d.x, d.z),
      a = _s.set(-Math.cos(y) * s, 0, Math.sin(y) * s);
    return this.free(at(h), a, OUT + 0.3) && this.free(at(h, (OUT + 0.12) * s), d, 2.4);
  }
}
