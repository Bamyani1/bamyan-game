import * as THREE from 'three';
import type { Hero } from '../../../../actors/player';
import { RAPIER } from '../../../../core/physics';
import type { LoopHandle } from '../../../../core/types';
import { Air } from '../../../../planes/air';
import { Flight, type Kind, type Want } from '../../../../planes/flight';
import type { Run } from '../../../run';
import { combat } from '../../../../combat';
import { off, type P2 } from './place';
import { HUD } from './words';
/** Their drone in the air: the planes' flight with a light body and long wings, flown from the back of the van, seen from behind it or through its own eye. She is carried along unseen, so that the city stands below it wherever it is. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  { sin, cos, max, min, abs, exp, atan2, PI } = Math,
  clamp = THREE.MathUtils.clamp,
  ss = THREE.MathUtils.smoothstep,
  wrap = (a: number) => atan2(sin(a), cos(a)),
  _a = V(),
  _b = V(),
  _c = V(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler();
/** 420 kg, 9 m of wing: stalls at 61 km/h with its flaps out, and does 140 at most. */
export const DRONE: Kind = {
  mass: 420,
  wing: 14,
  power: 26e3,
  pull: 1500,
  cl0: 0.35,
  cla: 4.9,
  stall: 0.262,
  flapLift: 0.5,
  cd0: 0.05,
  k: 0.05,
  inertia: [380, 640, 460],
  roll: 1.5,
  cg: 0.75,
  wheels: [
    [0, 1.75],
    [0.95, -0.15],
    [-0.95, -0.15],
  ],
  pace: 0.62,
  top: 40,
  tyre: 0.17,
  skin: [
    [4.4, 1.2, 0.4],
    [-4.4, 1.2, 0.4],
    [0, 0.45, 2.7],
    [0, 0.75, -2.5],
    [0, 0.35, 0],
  ],
};
const PARTS = [
  { at: V(0, 0.95, 0.2), shape: new RAPIER.Cuboid(0.5, 0.45, 2.4) },
  { at: V(0, 1.25, 0.4), shape: new RAPIER.Cuboid(4.2, 0.1, 0.3) },
];
/** Hardest touch its legs bear, m/s, and a wing or its nose along the ground. */
const TOUCH = 5.5,
  SCRAPE = 8;
const CSS = `
.d20{position:absolute;inset:0;pointer-events:none;color:#e9f0e4;font:500 1.05rem Kufi;text-shadow:0 0 .3rem rgba(0,0,0,.9)}
.d20 i{position:absolute;width:2.6rem;height:2.6rem;border:.14rem solid rgba(233,240,228,.6)}
.d20 i:nth-of-type(1){left:26%;top:17%;border-right:0;border-bottom:0}.d20 i:nth-of-type(2){right:26%;top:17%;border-left:0;border-bottom:0}
.d20 i:nth-of-type(3){left:26%;bottom:20%;border-right:0;border-top:0}.d20 i:nth-of-type(4){right:26%;bottom:20%;border-left:0;border-top:0}
.d20 dl{position:absolute;left:50%;bottom:1.6rem;transform:translateX(-50%);display:flex;gap:1.6rem;margin:0;padding:.45rem 1.3rem;border-radius:.4rem;background:rgba(14,18,14,.5)}
.d20 dl div{min-width:4.4rem;text-align:center}.d20 dt{font-size:.86rem;opacity:.75}.d20 dd{margin:0;font-size:1.3rem;line-height:1.25}.d20 .low dd{color:#ff9a6a}
.d20 b{position:absolute;left:50%;top:24%;transform:translateX(-50%);font-weight:500;font-size:1.3rem;color:#ffb27a;white-space:nowrap}
.d20 u{position:absolute;left:50%;top:50%;width:1.2rem;height:1.2rem;margin:-.6rem;border:.1rem solid rgba(233,240,228,.7);border-radius:50%;text-decoration:none}
.d20.far i,.d20.far u{display:none}`;
export interface Body {
  root: THREE.Object3D;
  wings: [THREE.Object3D, THREE.Object3D];
  prop: THREE.Object3D;
  lamp: THREE.Mesh;
}
/** The model, with a small lamp at the tail so that one finds it in the dark. */
export async function body(m: Run): Promise<Body> {
  const root = (await m.guard(m.g.assets.instance('sangar/20_drone/drone.glb')))!,
    get = (n: string) => root.getObjectByName(n)!,
    lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshStandardMaterial({ color: 0x200804, emissive: 0xff5a2a, emissiveIntensity: 5 }));
  lamp.position.set(0, 1.62, -1.9);
  root.add(lamp);
  root.name = 'd20-drone';
  root.traverse((o) => (o.castShadow = o.receiveShadow = true));
  lamp.castShadow = false;
  m.g.scene.add(root);
  m.g.engine.adopt(root);
  m.after(() => root.removeFromParent());
  return { root, wings: [get('wingL'), get('wingR')], prop: get('prop'), lamp };
}
export class Bird {
  readonly f = new Flight(DRONE);
  readonly want: Want = { bank: 0, climb: 0, throttle: 0.6, brake: 0, aim: null };
  /** 0..100 */ health = 100;
  /** 0..1: how well the van still reaches it */ signal = 1;
  /** how it ended: hit something, shot down, or out of reach */ lost: 'crash' | 'shot' | 'signal' | null = null;
  why = '';
  /** it has touched the ground since it flew */ touched = false;
  /** times a round hit it */ hits = 0;
  /** where the mouse sends it; null while the keys fly */ aim = { yaw: 0, pitch: 0 };
  mouse = false;
  /** false behind it, true through its own eye */ eye = false;
  /** what the others know of its way; without it the signal is always good */ line: P2[] | null = null;
  private air: Air;
  private look = { yaw: 0, pitch: 0, t: 9 };
  private yaw = 0;
  private pitch = -0.1;
  private roll = 0;
  private shake = 0;
  private dist = 12;
  private weak = 0;
  private spun = 0;
  private hud = document.createElement('div');
  private dd: HTMLElement[] = [];
  private seat = { p: V(), yaw: 0, off: () => {} };
  private hum: LoopHandle | null = null;
  private rush: LoopHandle | null = null;
  private on = true;
  constructor(
    private m: Run,
    readonly b: Body,
    at: { x: number; y: number; z: number; yaw: number; v?: number },
  ) {
    const g = m.g,
      f = this.f,
      P = g.player as unknown as Hero,
      v = at.v ?? 32;
    this.air = new Air(g);
    f.put(at.x, at.y, at.z, at.yaw);
    f.v.set(sin(at.yaw) * v, 0, cos(at.yaw) * v);
    f.throttle = 0.6;
    f.flaps = 0;
    f.on = [false, false, false];
    this.yaw = this.aim.yaw = at.yaw;
    this.hud.className = 'd20 far';
    this.hud.innerHTML = `<style>${CSS}</style><i></i><i></i><i></i><i></i><u></u><b></b><dl>${[HUD.speed, HUD.high, HUD.power, HUD.body, HUD.signal].map((w) => `<div><dt>${w[0]}</dt><dd></dd></div>`).join('')}</dl>`;
    this.dd = [...this.hud.querySelectorAll('dd')];
    g.ui.over(this.hud);
    g.player.setControl(false);
    P.aboard = this.seat;
    P.camera.mode = 'free';
    this.hum = g.audio.loop('drone_near', { pos: f.p, vol: 0.7, ref: 14 });
    this.rush = g.audio.loop('wind_high', { vol: 0.2 });
    m.after(() => this.end());
    this.show(0);
  }
  get p() {
    return this.f.p;
  }
  get high() {
    return this.f.high;
  }
  get speed() {
    return this.f.v.length();
  }
  /** It stands on its wheels. */
  get still() {
    return this.f.rolling && this.speed < 0.9;
  }
  /** A word over the middle of the picture: where the next burst comes from. */
  sign(t: string) {
    const b = this.hud.querySelector('b')!;
    if (b.textContent !== t) b.textContent = t;
  }
  hurt(n: number) {
    if (this.lost) return;
    this.hits++;
    this.health = max(0, this.health - n);
    this.shake = max(this.shake, 1);
    this.m.g.audio.play('bullet_metal', { pos: this.f.p, vol: 1 });
    /* a round that hits throws it a little off its way */ this.f.w.z += (Math.random() - 0.5) * 1.1;
    if (this.health <= 0) this.end0('shot', 'shot down');
  }
  private end0(how: 'crash' | 'shot' | 'signal', why: string) {
    if (this.lost) return;
    this.lost = how;
    this.why = why;
    this.want.throttle = 0;
    this.hum?.set({ rate: 0.55, vol: 0.5 });
  }
  /** It hits the ground or a wall: what is left lies there. */ down = false;
  private crash() {
    if (this.down) return;
    this.down = true;
    const g = this.m.g,
      f = this.f;
    this.hum?.stop(0.1);
    this.rush?.stop(0.2);
    this.hum = this.rush = null;
    this.shake = 1.5;
    combat(g).fx.burst(f.p.clone().setY(f.p.y + 0.6), 4);
    g.audio.play('crash_heavy', { pos: f.p });
    f.v.set(0, 0, 0);
  }
  private keys(dt: number) {
    const g = this.m.g,
      i = g.input,
      w = this.want,
      f = this.f,
      on = g.ui.blocking !== true && !this.lost,
      pad = i.usingPad,
      k = (c: string) => (on && i.down(c) ? 1 : 0),
      inv = g.settings.invertY ? -1 : 1;
    i.use = 'hands';
    const more = pad ? +i.button(7) : k('KeyW') || k('ShiftLeft'),
      less = pad ? +i.button(6) : k('KeyS');
    w.throttle = clamp(w.throttle + (on ? more - less : 0) * dt * 0.75, 0, 1);
    w.brake = less && w.throttle <= 0 && on ? 1 : 0;
    const bank = !on ? 0 : pad ? i.move.x : k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'),
      climb = !on ? 0 : pad ? -i.move.y : clamp((k('ArrowUp') - k('ArrowDown')) * inv + k('Space') - k('KeyC'), -1, 1);
    w.bank += clamp(bank * 0.9 - w.bank, -dt * 4, dt * 4);
    w.climb += clamp(climb - w.climb, -dt * 4, dt * 4);
    const q = i.mouse,
      s = 0.0021 * (g.settings.sens || 1);
    if (on && (q.dx || q.dy)) {
      if (pad || q.right) {
        this.look.yaw = clamp(this.look.yaw - q.dx * s, -2.9, 2.9);
        this.look.pitch = clamp(this.look.pitch - q.dy * s * (pad ? inv : 1), -1, 0.8);
        this.look.t = 0;
      } else {
        if (!this.mouse) {
          this.mouse = true;
          this.aim.yaw = this.heading;
          this.aim.pitch = f.path;
        }
        this.aim.yaw = f.yaw + clamp(wrap(this.aim.yaw - q.dx * s - f.yaw), -1.9, 1.9);
        this.aim.pitch = clamp(this.aim.pitch - q.dy * s * inv, -0.6, 0.45);
      }
    }
    if (abs(bank) > 0.05 || abs(climb) > 0.05 || pad || (f.rolling && f.air < 11)) this.mouse = false;
    w.aim = this.mouse && !this.lost ? this.aim : null;
    if (!q.right && !(q.dx || q.dy)) this.look.t += dt;
    if (this.look.t > (pad ? 0.9 : 0.5)) {
      const e = exp(-3.5 * dt);
      this.look.yaw *= e;
      this.look.pitch *= e;
    }
    if (on && i.pressed('KeyV')) this.hud.classList.toggle('far', !(this.eye = !this.eye));
  }
  private get heading() {
    const f = this.f;
    return f.v.lengthSq() > 25 ? atan2(f.v.x, f.v.z) : f.yaw;
  }
  tick(dt: number) {
    if (!this.on || dt <= 0) return;
    const f = this.f,
      g = this.m.g;
    if (!this.down) {
      this.keys(dt);
      this.air.blow(f, g.time);
      if (this.lost) {
        /* nobody steers it any more: it goes over on a wing */ this.want.bank = 0.9;
        this.want.climb = -0.8;
        this.want.aim = null;
      }
      f.step(dt, this.want, this.air);
      if (f.rolling) this.touched = true;
      const h = f.hit,
        s = f.scrape;
      f.hit = f.scrape = 0;
      if (h > 0.4) {
        g.audio.play('plane_touch', { pos: f.p, vol: clamp(0.4 + h * 0.2, 0, 1) });
        this.shake = max(this.shake, clamp(h * 0.15, 0, 0.7));
      }
      let why = h > TOUCH ? `hit the ground at ${h.toFixed(1)} m/s` : s > SCRAPE || (s > 0 && abs(f.bank) > 1.2) ? `scraped ${s.toFixed(1)}` : '';
      if (!why && this.air.struck(f, PARTS)) {
        if (this.speed > 5) why = `struck something at ${this.speed.toFixed(0)} m/s`;
        else f.v.multiplyScalar(-0.2);
      }
      if (why) {
        this.end0('crash', why);
        this.crash();
      }
      this.reach(dt);
      if (f.stalled > 0.2) this.shake = max(this.shake, 0.3);
    }
    this.show(dt);
  }
  /** The van drives below and holds the line to it; far off its way, or very high over the city, the picture breaks up. */
  private reach(dt: number) {
    if (!this.line) return void (this.signal = 1);
    const f = this.f,
      to = 1 - max(ss(off(this.line, f.p.x, f.p.z), 480, 950), ss(f.high, 320, 520) * 0.9);
    this.signal += (to - this.signal) * (1 - exp(-dt * 1.5));
    this.weak = this.signal < 0.3 ? this.weak + dt : max(0, this.weak - dt * 2);
    if (this.weak > 7) this.end0('signal', 'out of reach');
  }
  private show(dt: number) {
    const f = this.f,
      g = this.m.g,
      B = this.b,
      P = g.player as unknown as Hero;
    B.root.position.copy(f.p);
    B.root.quaternion.copy(f.q);
    this.spun += (this.down ? 0 : 9 + f.throttle * 32) * dt;
    B.prop.rotation.z = this.spun;
    B.lamp.visible = !this.down;
    this.seat.p.copy(f.p);
    this.seat.yaw = f.yaw;
    P.root.visible = false;
    P.velocity.copy(f.v);
    combat(g).me.safe = g.time + 3;
    this.hum?.set({ pos: f.p, rate: 0.78 + f.throttle * 0.34 + this.speed * 0.002, vol: this.eye ? 0.35 : 0.75 });
    this.rush?.set({ vol: min(0.7, (this.speed / 42) ** 2 * 0.6) });
    this.picture(dt);
    const d = this.dd,
      put = (i: number, t: string, low = false) => {
        if (d[i].textContent !== t) d[i].textContent = t;
        d[i].parentElement!.classList.toggle('low', low);
      };
    put(0, `${Math.round(this.speed * 3.6)} km/h`, !f.rolling && f.warn > 0.4);
    put(1, `${Math.round(max(0, f.high))} m`, !f.rolling && f.high < 14 && f.v.y < -3);
    put(2, `${Math.round(f.throttle * 100)} %`);
    put(3, `${Math.round(this.health)} %`, this.health < 35);
    put(4, `${Math.round(this.signal * 100)} %`, this.signal < 0.5);
  }
  private picture(dt: number) {
    const f = this.f,
      g = this.m.g,
      cam = g.camera,
      e = (k: number) => 1 - exp(-k * dt),
      v = this.speed;
    this.shake *= exp(-2.6 * dt);
    const yaw = this.mouse ? this.aim.yaw : this.heading,
      pit = this.mouse ? this.aim.pitch - 0.06 : f.path * 0.75 - 0.13,
      fast = this.mouse ? 18 : 2.6;
    if (!this.down) {
      this.yaw += wrap(yaw - this.yaw) * e(fast);
      this.pitch += (pit - this.pitch) * e(fast * 0.9);
    }
    this.roll += ((this.mouse ? 0.12 : 0.3) * f.bank - this.roll) * e(3);
    let fov = 62 + ss(v, 18, 42) * 12;
    if (this.eye && !this.down) {
      /* under its nose, in front of the wheel */ cam.position.copy(_a.set(0, 0.5, 2.75)).applyQuaternion(f.q).add(f.p);
      _e.set(this.look.pitch - 0.2, PI + this.look.yaw + (this.mouse ? clamp(wrap(this.aim.yaw - f.yaw), -0.7, 0.7) : 0), 0, 'YXZ');
      cam.quaternion.copy(f.q).multiply(_q.setFromEuler(_e));
      fov = 74;
    } else {
      const y = this.yaw + this.look.yaw,
        x = clamp(this.pitch + this.look.pitch, -1.3, 1);
      this.dist += (11 * (0.9 + v * 0.004) - this.dist) * e(2.5);
      _a.set(sin(y) * cos(x), sin(x), cos(y) * cos(x));
      _b.copy(f.p);
      _b.y += 1.4;
      _c.copy(_b).addScaledVector(_a, -this.dist);
      _c.y += this.dist * 0.15;
      if (f.high < 25) {
        _c.y = max(_c.y, g.world.heightAt(_c.x, _c.z) + 0.9);
        const d = _c.clone().sub(_b),
          l = d.length(),
          h = g.physics.raycast(_b, d.multiplyScalar(1 / l), l);
        if (h && h.dist > 3) _c.copy(_b).addScaledVector(d, h.dist - 0.4);
      }
      cam.position.copy(_c);
      cam.up.set(0, 1, 0);
      cam.lookAt(_b.addScaledVector(_a, 60));
      cam.rotateZ(-this.roll);
    }
    if (this.shake > 0.01) {
      const s = this.shake * this.shake * 0.03,
        t = g.time * 31;
      cam.rotateX(sin(t * 1.3) * s);
      cam.rotateY(sin(t * 1.7 + 1) * s);
    }
    const C = (g.player as unknown as Hero).camera;
    C.yaw = this.yaw;
    C.pitch = this.pitch;
    if (abs(cam.fov - fov) > 0.05) {
      cam.fov += (fov - cam.fov) * min(1, dt ? e(4) : 1);
      cam.updateProjectionMatrix();
    }
  }
  /** Her own eyes and body again. The drone stays where it is. */
  end() {
    if (!this.on) return;
    this.on = false;
    const g = this.m.g,
      P = g.player as unknown as Hero;
    this.hum?.stop(0.4);
    this.rush?.stop(0.4);
    g.ui.over(null);
    g.input.use = '';
    P.aboard = null;
    P.root.visible = true;
    P.velocity.set(0, 0, 0);
    P.camera.mode = 'follow';
    P.camera.reset(P.yaw);
    g.player.setControl(true);
  }
}
