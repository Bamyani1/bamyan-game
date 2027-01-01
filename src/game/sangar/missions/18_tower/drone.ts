import * as THREE from 'three';
import type { Soldier } from '../../../../combat/types';
import type { Pair } from '../../../../core/read';
import type { CameraShot, LoopHandle } from '../../../../core/types';
import type { Run } from '../../../run';
import { quad, roofCam } from './things';
/**
 * Her small drone, flown from the street and seen through its own camera. It hovers: it goes where the keys push it and stands in the air when they let go. Nothing of the planes is in it (a plane stalls below 90 km/h, and feels walls only under 60 m).
 * It feels walls, roofs and the ground with rays of the game's solids. Its battery runs down, faster when it climbs. Men it has in its picture are marked for the rest of the mission. A man who has it humming close above him hears it and shoots it down.
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  _d = V(),
  _a = V(),
  _b = V(),
  { sin, cos, min, max, hypot, exp } = Math,
  /** how near it comes to anything, m */ R = 0.32,
  SIX = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
const CSS = `
.t18-eye{position:absolute;inset:0;pointer-events:none;color:#e9f0e4;font:500 1.05rem Kufi;text-shadow:0 0 .3rem rgba(0,0,0,.9)}
.t18-eye i{position:absolute;width:2.6rem;height:2.6rem;border:.14rem solid rgba(233,240,228,.75)}
.t18-eye i:nth-child(1){left:3rem;top:3rem;border-right:0;border-bottom:0}.t18-eye i:nth-child(2){right:3rem;top:3rem;border-left:0;border-bottom:0}
.t18-eye i:nth-child(3){left:3rem;bottom:3rem;border-right:0;border-top:0}.t18-eye i:nth-child(4){right:3rem;bottom:3rem;border-left:0;border-top:0}
.t18-eye u{position:absolute;left:50%;top:50%;width:1.1rem;height:1.1rem;margin:-.55rem;border:.1rem solid rgba(233,240,228,.8);border-radius:50%;text-decoration:none}
.t18-eye b{position:absolute;right:4rem;top:3.6rem;font-weight:500;text-align:right;line-height:1.5}.t18-eye b.low{color:#ff9a6a}
.t18-eye s{position:absolute;left:50%;top:calc(50% + 2.2rem);transform:translateX(-50%);text-decoration:none;white-space:nowrap}`;
export interface DroneWords {
  battery: Pair;
  high: Pair;
  spray: Pair;
  marked: Pair;
}
export interface Eye {
  /** where the roof camera stands, and which way it looks */ at: THREE.Vector3;
  o: ReturnType<typeof roofCam>;
}
export class Drone {
  readonly p = V();
  readonly v = V();
  yaw = 0;
  tilt = -0.15;
  /** seconds of flight left */ battery: number;
  /** shot down, or flown empty */ lost: 'shot' | 'empty' | null = null;
  /** 0..1 of the paint on the roof camera's glass */ paint = 0;
  blind = false;
  readonly seen = new Set<Soldier>();
  /** a man has heard it: seconds until he shoots */ heard = 0;
  private by: Soldier | null = null;
  readonly o = quad();
  private shot: CameraShot = { from: [0, 0, 0], look: [0, 0, 1], fov: 74, dur: 1 };
  private hud = document.createElement('div');
  private hum: LoopHandle | null = null;
  private hiss: LoopHandle | null = null;
  private inView = new Map<Soldier, number>();
  private near = new Map<Soldier, number>();
  private bumpT = 0;
  onHeard: (() => void) | null = null;
  onSeen: ((s: Soldier, n: number) => void) | null = null;
  constructor(
    private m: Run,
    from: { x: number; y: number; z: number; yaw: number },
    private full: number,
    private eye: Eye | null,
    private men: () => Soldier[],
    private words: DroneWords,
  ) {
    const g = m.g;
    this.battery = full;
    this.p.set(from.x, from.y, from.z);
    this.yaw = from.yaw;
    g.scene.add(this.o);
    g.engine.adopt(this.o);
    this.hud.className = 't18-eye';
    this.hud.innerHTML = `<style>${CSS}</style><i></i><i></i><i></i><i></i><u></u><b></b><s></s>`;
    g.ui.over(this.hud);
    g.player.setControl(false);
    this.hum = g.audio.loop(g.audio.has?.('quad_hum') ? 'quad_hum' : 'generator', { pos: this.p, vol: 0.5, rate: g.audio.has?.('quad_hum') ? 1 : 2.6 });
    void g.player.camera.cinematic([this.shot], { hold: true, cut: true });
    m.after(() => this.end());
    this.place(0);
  }
  /** Metres above what lies under it. */
  get high() {
    return this.p.y - this.m.g.world.floorAt(this.p.x, this.p.z, this.p.y + 0.5);
  }
  private free(dir: THREE.Vector3, len: number) {
    const h = this.m.g.physics.raycast(this.p, dir, len + R);
    return h ? max(0, h.dist - R) : len;
  }
  /** One step through the air. Before a wall, a roof or the ground it stops a hand's breadth away, slides along it and loses a little; what it has come too close to pushes it off. */
  private fly(dt: number) {
    const g = this.m.g,
      l = this.v.length() * dt;
    if (l > 1e-5) {
      _d.copy(this.v).normalize();
      const h = g.physics.raycast(this.p, _d, l + R);
      if (h && h.dist < l + R) {
        this.p.addScaledVector(_d, max(0, h.dist - R));
        const into = this.v.dot(h.normal);
        if (into < 0) {
          if (into < -2.2 && g.time - this.bumpT > 0.6) {
            this.bumpT = g.time;
            this.battery -= 2;
            g.audio.play('bullet_metal', { pos: this.p, vol: 0.25, rate: 1.6 });
          }
          this.v.addScaledVector(h.normal, -into * 1.15);
        }
      } else this.p.addScaledVector(_d, l);
    }
    for (const [x, y, z] of SIX) {
      const h = g.physics.raycast(this.p, _d.set(x, y, z), R);
      if (h && h.dist > 0.001) this.p.addScaledVector(_d, h.dist - R);
      else if (h) this.p.y += 0.02;
    }
  }
  tick(dt: number) {
    const g = this.m.g,
      I = g.input;
    if (this.lost) return this.fall(dt);
    const k = (g.settings.sens || 1) * 0.0022;
    this.yaw -= I.mouse.dx * k;
    this.tilt = max(-1.45, min(0.7, this.tilt - I.mouse.dy * k));
    const M = I.move,
      up = (I.down('Space') ? 1 : 0) - (I.down('KeyC') || I.down('ShiftLeft') ? 1 : 0),
      /* forward is where its camera looks, flat */ wx = (sin(this.yaw) * M.y - cos(this.yaw) * M.x) * 7.5,
      wz = (cos(this.yaw) * M.y + sin(this.yaw) * M.x) * 7.5,
      wy = up > 0 ? 6 : up < 0 ? -5 : 0,
      e = 1 - exp(-dt * 2.6),
      /* a gust now and then, stronger above the roofs */ gust = min(1, max(0, (this.p.y - 30) / 30)) * 0.7;
    this.v.x += (wx + sin(g.time * 0.7) * gust - this.v.x) * e;
    this.v.z += (wz + cos(g.time * 0.53 + 1) * gust - this.v.z) * e;
    this.v.y += (wy - this.v.y) * (1 - exp(-dt * 3.2));
    this.fly(dt);
    const low = g.world.floorAt(this.p.x, this.p.z, this.p.y + 0.5) + 0.22;
    if (this.p.y < low) this.p.y = low;
    this.battery -= dt * (1 + max(0, this.v.y) * 0.09);
    if (this.battery <= 0) this.down('empty');
    this.look(dt);
    this.spray(dt);
    this.place(dt);
  }
  /** Who is in its picture long enough is known from now on; who has it close above him hears it. */
  private look(dt: number) {
    const g = this.m.g,
      f = _a.set(sin(this.yaw) * cos(this.tilt), sin(this.tilt), cos(this.yaw) * cos(this.tilt));
    let worst = 0;
    for (const s of this.men()) {
      if (!s.alive) continue;
      const c = s.chest(_b),
        to = _d.subVectors(c, this.p),
        l = to.length();
      to.divideScalar(l || 1);
      if (!this.seen.has(s) && l < 60 && to.dot(f) > 0.88 && !g.physics.raycast(this.p, to, l - 0.5)) {
        const t = (this.inView.get(s) ?? 0) + dt;
        this.inView.set(s, t);
        if (t > 0.45) {
          this.seen.add(s);
          g.ui.mark({ id: s.person.id, pos: () => s.position, kind: 'enemy', near: 90 });
          g.audio.play('ui_move', { vol: 0.4 });
          this.onSeen?.(s, this.seen.size);
        }
      } else this.inView.delete(s);
      /* the hum carries 10 m; behind a wall half as far */ const ear = l < 5 || (l < 10 && !g.physics.raycast(this.p, to, l - 0.5)),
        t = ear ? (this.near.get(s) ?? 0) + dt : max(0, (this.near.get(s) ?? 0) - dt * 0.5);
      this.near.set(s, t);
      if (t > worst) {
        worst = t;
        if (t > 1.4 && !this.by) {
          this.by = s;
          this.heard = 2.6;
          this.onHeard?.();
        }
      }
    }
    const b = this.by;
    if (b) {
      this.heard -= dt;
      const l = b.alive ? b.position.distanceTo(this.p) : 99;
      if (l > 16) {
        this.by = null;
        this.near.set(b, 0);
      } else if (this.heard <= 0) {
        g.audio.play('bullet_metal', { pos: this.p, vol: 0.9 });
        this.down('shot');
      }
    }
  }
  /** Close before the roof camera's glass it sprays paint on it. */
  private spray(dt: number) {
    const E = this.eye,
      g = this.m.g;
    if (!E || this.blind) return;
    const h = E.o.head,
      lens = h.getWorldPosition(_a),
      front = h.getWorldDirection(_b),
      to = _d.subVectors(this.p, lens),
      l = to.length(),
      on = l < 3.2 && to.dot(front) / (l || 1) > 0.25;
    if (on) {
      this.paint = min(1, this.paint + dt / 2.2);
      this.hiss ??= g.audio.loop('dust_hiss', { pos: this.p, vol: 0.6, rate: 2.2 });
      E.o.splat.visible = true;
      E.o.splat.scale.setScalar(0.25 + this.paint * 0.75);
      if (this.paint >= 1) {
        this.blind = true;
        E.o.light.visible = false;
        g.audio.play('ui_objective');
      }
    }
    if ((!on || this.blind) && this.hiss) {
      this.hiss.stop(0.15);
      this.hiss = null;
    }
  }
  private down(why: 'shot' | 'empty') {
    this.lost = why;
    this.v.set(this.v.x * 0.4, min(0, this.v.y), this.v.z * 0.4);
    this.hum?.set({ rate: 0.5, vol: 0.25 });
    this.fallT = 0;
  }
  fallT = 0;
  private fall(dt: number) {
    this.fallT += dt;
    this.v.y -= 9.81 * dt;
    _d.copy(this.v).multiplyScalar(dt);
    const l = _d.length(),
      room = this.free(_d.normalize(), l);
    this.p.addScaledVector(_d, room);
    if (room < l - 1e-4) this.v.set(0, 0, 0);
    this.o.rotation.x += dt * 5;
    this.place(dt, true);
  }
  private place(dt: number, tumbling = false) {
    const g = this.m.g,
      o = this.o;
    o.position.copy(this.p);
    if (!tumbling) {
      const fx = this.v.x * sin(this.yaw) + this.v.z * cos(this.yaw),
        sx = this.v.x * cos(this.yaw) - this.v.z * sin(this.yaw);
      o.rotation.set(fx * 0.045, this.yaw, -sx * 0.045, 'YXZ');
    }
    for (const r of o.spin) r.rotation.y += dt * (this.lost ? 12 : 70);
    const c = cos(this.tilt),
      S = this.shot;
    S.from[0] = this.p.x + sin(this.yaw) * 0.14;
    S.from[1] = this.p.y - 0.04;
    S.from[2] = this.p.z + cos(this.yaw) * 0.14;
    S.look[0] = S.from[0] + sin(this.yaw) * c * 10;
    S.look[1] = S.from[1] + sin(this.tilt) * 10;
    S.look[2] = S.from[2] + cos(this.yaw) * c * 10;
    this.hum?.set({ pos: this.p, rate: (g.audio.has?.('quad_hum') ? 1 : 2.6) * (1 + hypot(this.v.x, this.v.y, this.v.z) * 0.02) });
    const b = this.hud.querySelector('b')!,
      s = this.hud.querySelector('s')!,
      pct = Math.round((max(0, this.battery) / this.full) * 100);
    b.textContent = `${this.words.battery[0]} ${pct}%\n${this.words.high[0]} ${Math.round(max(0, this.high))} m`;
    (b as HTMLElement).style.whiteSpace = 'pre';
    b.classList.toggle('low', pct < 25);
    s.textContent = this.paint > 0 && !this.blind ? `${this.words.spray[0]} ${Math.round(this.paint * 100)}%` : '';
  }
  private on = true;
  end() {
    if (!this.on) return;
    this.on = false;
    const g = this.m.g;
    this.hum?.stop(0.3);
    this.hiss?.stop(0.1);
    this.o.removeFromParent();
    g.ui.over(null);
    g.player.camera.release({ cut: true });
    g.player.setControl(true);
  }
}
