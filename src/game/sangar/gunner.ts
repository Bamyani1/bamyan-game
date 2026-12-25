import * as THREE from 'three';
import type { Person } from '../../actors/person';
import type { Rig } from '../../actors/rig';
import { combat } from '../../combat';
import type { Cry, Fighter, Soldier } from '../../combat/types';
import { G, SOLID } from '../../core/physics';
import type { Game, V3, Vehicle } from '../../core/types';
import { V, wrap } from './noise';
import type { Turret } from './turret';
/** Whoever sits beside the driver of the armed buggy has its guns while the driver leaves them alone. The guns turn by motor, so he works them from his seat with a box in his hands. He looks for foes, turns the gun at a man's pace, fires short bursts, and holds his fire while somebody stands in between. */
/** The seat beside the driver. */ export const BESIDE = 1;
const FAR = 150,
  NEAR = 3.5,
  /** metres: such a foe he fights even if no shot has fallen yet */ CLOSE = 45,
  /** what his bullets may pass at */ ROOM = 0.9,
  /** metres round a grenade where nobody else may stand */ BURST = 14;
/** Middle of the box in the car, and its tilt. */ const BOX = new THREE.Vector3(-0.29, 0.93, 0.2),
  TILT = -0.5;
const _a = V(),
  _b = V(),
  _c = V(),
  _d = V(),
  { sin, cos, abs, min, max, hypot, atan2 } = Math;
const gap2 = (p: V3, q: V3) => hypot(p.x - q.x, p.z - q.z);

/** The box he holds, on an arm from the dashboard. Made here: a small part, and none of the free gun models has one that is held in both hands. */
export function box() {
  const o = new THREE.Group(),
    m = (c: number, rough: number, metal = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal }),
    green = m(0x3c4231, 0.7),
    black = m(0x17181a, 0.6),
    glass = m(0x1d2b26, 0.15, 0.2),
    steel = m(0x54565a, 0.45, 0.8),
    add = (g: THREE.BufferGeometry, q: THREE.Material, x: number, y: number, z: number, rx = 0) => {
      const e = new THREE.Mesh(g, q);
      e.position.set(x, y, z);
      e.rotation.x = rx;
      e.castShadow = e.receiveShadow = true;
      o.add(e);
    };
  add(new THREE.BoxGeometry(0.2, 0.125, 0.045), green, 0, 0, 0);
  add(new THREE.BoxGeometry(0.13, 0.08, 0.004), glass, 0, 0.008, -0.0235);
  for (const s of [1, -1]) {
    add(new THREE.CapsuleGeometry(0.0165, 0.1, 4, 10), black, 0.128 * s, 0, -0.004);
    for (const y of [0.05, -0.05]) add(new THREE.BoxGeometry(0.04, 0.014, 0.02), steel, 0.11 * s, y, 0);
  }
  add(new THREE.CylinderGeometry(0.011, 0.011, 0.24, 8), steel, 0, -0.11, 0.108, 2.31);
  o.name = 'gunbox';
  o.position.copy(BOX);
  o.rotation.x = TILT;
  return o;
}

export class Gunner {
  man: Person | null = null;
  foe: Fighter | null = null;
  /** the gun is his, not the driver's */ on = false;
  /** seconds since a shot of the fight */ calm = 99;
  /** he fires now */ trigger = false;
  bursts = 0;
  hits = 0;
  private lookT = 0;
  private seen = 0;
  private lost = 0;
  private settle = 0;
  private left = 0;
  private rest = 0;
  private stuck = 0;
  private pickT = 0;
  private skip = new WeakMap<object, number>();
  private quiet = 99;
  private told = false;
  private wob = V();
  private phase = Math.random() * 9;
  private ease = 0;
  private idle = V();
  constructor(
    private g: Game,
    private t: Turret,
  ) {}
  /** His part in the fight, if he has one: gun, skill, and the driver's sign to hold fire. */
  private get soldier() {
    const n = this.man;
    return n ? (combat(this.g).fighters.list.find((f) => (f as Soldier).person === n) as Soldier | undefined) : undefined;
  }
  get fighter(): Fighter {
    return this.soldier ?? combat(this.g).fighters.player;
  }
  private cry(c: Cry) {
    this.soldier?.cry(c);
  }
  /** Whoever sits there now, a grown man who is on our side. */
  private find(v: Vehicle) {
    return (
      (this.g.npcs.list as unknown as Person[]).find(
        (n) => n.ride?.car === v && n.ride.seat === BESIDE && n.ride.stage === 'sit' && !n.down && !n.hostile && !n.foe && n.model !== 'boy' && !n.girl,
      ) ?? null
    );
  }
  /** Each picture, whoever has the gun. */
  watch(dt: number) {
    const n = this.find(this.t.car);
    this.calm += dt;
    if (n !== this.man) {
      this.leave();
      this.man = n;
      if (n) {
        this.ease = 0;
        n.hands = (r, d) => this.hold(r, d);
      }
    }
    if (!n) this.on = false;
  }
  leave() {
    const n = this.man;
    if (!n) return;
    n.hands = null;
    n.look = null;
    if (n.rig)
      for (const p of n.rig.palms) {
        p.w = p.dir = p.grip = 0;
        p.elbow = undefined;
      }
    this.man = null;
    this.foe = null;
    this.trigger = false;
  }
  /** Where the gun has to look now. `slow`: how fast the car goes. */
  aim(dt: number, out: V3) {
    const t = this.t,
      n = this.man!,
      from = t.eye(_c);
    this.trigger = false;
    this.rest -= dt;
    this.stuck = Math.max(0, this.stuck - dt);
    if ((this.lookT -= dt) <= 0) {
      this.lookT = 0.25;
      this.choose(from);
    }
    const f = this.foe;
    if (!f || !f.alive) {
      if (f) {
        this.foe = null;
        this.lookT = min(this.lookT, 0.35);
      }
      this.quiet += dt;
      if (this.quiet > 6 && this.told) {
        this.told = false;
        this.cry('clear');
      }
      this.scan(out, from);
      n.look = this.idle;
      return;
    }
    this.quiet = 0;
    f.chest(_a);
    n.look = (this.idle.copy(_a), this.idle);
    const d = from.distanceTo(_a),
      sees = this.free(from, _a, d);
    this.seen = sees ? this.seen + dt : 0;
    this.lost = sees ? 0 : this.lost + dt;
    if (this.lost > 1.6) {
      this.foe = null;
      return void out.copy(_a);
    }
    /* it lies better the longer he follows somebody; a car that jumps and a man who runs spoil it */ const skill = this.soldier?.skill ?? 0.5;
    this.settle = min(1, this.settle + dt / (1.9 - 0.9 * skill));
    this.phase += dt;
    const w = this.phase,
      e = d * (0.0125 - 0.0065 * skill) * (1.9 - 1.35 * this.settle) * (1 + abs(t.car.speed) * 0.035 + hypot(f.velocity.x, f.velocity.z) * 0.08);
    this.wob.set(sin(w * 1.7) + 0.5 * sin(w * 4.3), 0.55 * sin(w * 2.3 + 1), cos(w * 1.4) + 0.5 * sin(w * 3.7)).multiplyScalar(e * 0.7);
    out.copy(_a).addScaledVector(f.velocity, t.gun.speed ? d / t.gun.speed : 0);
    if (t.gun.speed) out.y = f.position.y + 0.2;
    out.add(this.wob);
    if (t.blocked) {
      this.stuck += 2 * dt;
      if (this.stuck > 1.2) {
        this.skip.set(f, this.g.time + 3);
        this.foe = null;
        this.stuck = 0;
      }
      return;
    }
    const S = this.soldier;
    if (S?.fire === 'hold' || t.hot || !sees || this.seen < 0.45) return;
    if (this.left > 0) {
      this.trigger = t.close(0.05);
      return;
    }
    if (this.rest > 0 || t.heat > 0.72 || !t.close(0.035) || this.settle < 0.4) return;
    if (!this.clear(from, _a, d)) {
      this.rest = 0.3;
      return;
    }
    this.burst(d);
  }
  private burst(d: number) {
    const t = this.t;
    this.left = t.gun.speed ? 1 + +(Math.random() < 0.6) : 4 + Math.floor(Math.random() * 4);
    this.trigger = true;
    this.bursts++;
    if (!this.told) {
      this.told = true;
      this.cry('seen');
    }
    this.rest = (t.gun.speed ? 1.8 : 0.8) + Math.random() * 0.8 + d * 0.004;
  }
  /** Told of each shot that left the barrel. */ shot() {
    if (--this.left <= 0) this.settle *= 0.75;
  }
  /** Nearest first, but he does not jump from one to the other; whoever fights from close by comes before the rest. */
  private choose(from: V3) {
    const g = this.g,
      t = this.t,
      me = this.fighter,
      hot = this.calm < 20;
    let best: Fighter | null = null,
      bs = 1e9;
    if (!t.ammo[t.sel] && t.ammo[1 - t.sel]) t.swap();
    const foes = combat(g)
      .fighters.foes(me, FAR)
      .filter((f) => (this.skip.get(f) ?? 0) < g.time);
    let n = 0;
    for (const f of foes) {
      f.chest(_a);
      const d = from.distanceTo(_a);
      if (d < NEAR || (!hot && d > CLOSE) || n > 7) continue;
      n++;
      if (!this.free(from, _a, d)) continue;
      const s = d + abs(wrap(atan2(_a.x - from.x, _a.z - from.z) - t.yaw)) * 12 - (f === this.foe ? 25 : 0);
      if (s < bs) {
        bs = s;
        best = f;
      }
    }
    if (best && best !== this.foe) {
      this.settle = this.seen = this.lost = 0;
      this.left = 0;
      this.foe = best;
      this.pickT = 0;
    }
    if (best && this.left <= 0 && (this.pickT -= 0.25) <= 0) {
      this.pickT = 2;
      this.pick(best, foes, from);
    }
  }
  /** Grenades for a group far enough off, bullets for the rest. */
  private pick(f: Fighter, foes: Fighter[], from: V3) {
    const t = this.t,
      d = gap2(f.position, from),
      group = foes.filter((q) => gap2(q.position, f.position) < 5).length,
      own = (this.g.npcs.list as unknown as Person[]).some((n) => !n.foe && !n.hostile && gap2(n.position, f.position) < BURST),
      him = gap2(this.g.player.position, f.position) < BURST;
    const want = group > 2 && d > 28 && d < 110 && !own && !him && t.ammo[1] > 0 ? 1 : t.ammo[0] > 0 ? 0 : t.sel;
    if (want !== t.sel) t.swap(want);
  }
  /** He can see him: nothing solid in between, other than the car the foe is in. */
  private free(from: V3, to: V3, d: number) {
    const p = this.g.physics,
      w = p.raycast(from, _d.subVectors(to, from).divideScalar(d || 1), max(0.1, d - 0.5), SOLID | G.VEHICLE | G.PROP, this.t.car.body);
    return !w || (w.dist > d - 2.6 && !!w.collider && p.owners.has(w.collider.handle));
  }
  /** Nobody else in the line of fire, nor right behind the foe. */
  private clear(from: V3, to: V3, d: number) {
    const g = this.g,
      dir = _d.subVectors(to, from).divideScalar(d || 1),
      near = (p: V3, room: number) => {
        _b.copy(p)
          .setY(p.y + 1)
          .sub(from);
        const k = _b.dot(dir);
        return k > 1 && k < d + 12 && _b.addScaledVector(dir, -k).length() < room;
      },
      car = this.t.car,
      wide = this.t.gun.speed ? BURST : 0;
    for (const n of g.npcs.list as unknown as Person[]) {
      if (n === this.man || n.foe || n.hostile || n.down || n.ride?.car === car) continue;
      if (near(n.position, ROOM) || (wide && gap2(n.position, to) < wide)) return false;
    }
    const P = g.player;
    return P.vehicle === car || (!near(P.position, ROOM) && !(wide && gap2(P.position, to) < wide));
  }
  /** Nobody there: the gun goes slowly to and fro ahead of the car. */
  private scan(out: V3, from: V3) {
    const y = this.t.car.yaw + 0.55 * sin(this.g.time * 0.45),
      q = 60;
    this.settle = 0;
    out.set(from.x + sin(y) * q, from.y - 1.5, from.z + cos(y) * q);
    this.idle.copy(out);
  }
  /** Both hands on the box, elbows low. */
  private hold(r: Rig, dt: number) {
    const n = this.man;
    if (!n) return;
    this.ease = min(1, this.ease + dt / 0.6);
    const w = this.ease * this.ease * (3 - 2 * this.ease),
      car = this.t.car.root,
      push = this.on && this.trigger ? 0.004 * sin(this.g.time * 60) : 0,
      tilt = _a.set(0, -sin(TILT), cos(TILT));
    n.root.updateWorldMatrix(true, false);
    for (let i = 0; i < 2; i++) {
      const o = r.palms[i],
        s = i ? -1 : 1;
      n.root.worldToLocal(
        car.localToWorld(
          o.p
            .copy(BOX)
            .add(_b.set(0.142 * s, -0.004 + push, 0))
            .addScaledVector(tilt, -0.02),
        ),
      );
      o.f.set(-0.25 * s, 0.25, 0.94).normalize();
      o.n.set(-1 * s, 0, -0.27).normalize();
      o.dir = w;
      o.grip = 0.75 * w;
      o.w = w;
      (o.elbow ??= V()).set(0.5 * s, -0.85, -0.2);
    }
    r.bend += 0.08 * w;
  }
}
