import * as THREE from 'three';
import type { Camera } from '../../actors/camera';
import type { Hero } from '../../actors/player';
import type { Rig } from '../../actors/rig';
import { SOUNDS } from '../../audio/sounds';
import { next } from '../../core/next';
import { G as GROUP, SOLID } from '../../core/physics';
import { SHADE } from '../../core/shade';
import type { Game } from '../../core/types';
import { Held } from '../arm';
import type { Own, Shooter } from '../shooter';
import type { Struck } from '../types';
import { Arms } from './arms';
import { link } from './link';
import { MOMENT } from './take';
/** The gun of the new version (core/next.ts): when it is in his hands, when the view belongs in his eyes, shots, loading, and what the body does meanwhile for its shadow. */
const V = () => new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0),
  _a = V(),
  _b = V(),
  _c = V(),
  clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  soft = (x: number) => x * x * (3 - 2 * x),
  rand = () => Math.random() * 2 - 1;
const wrap = (a: number) => {
  a = (a + Math.PI) % (2 * Math.PI);
  return a < 0 ? a + Math.PI : a - Math.PI;
};
/** seconds from the key to the first shot; until the hands begin to bring it up; until the view leaves his eyes when he puts it away, until it hangs on his back */
const FIRST = 0.55,
  BEGIN = 0.1,
  LEAVE = 0.22,
  HUNG = 0.6,
  /** m: a wall nearer than this pushes the gun down, over so many metres */ LONG = 0.92,
  GIVE = 0.3;
/** Sounds of the test, and what is heard while there is none by that name. */
const OLD: Record<string, string> = {
  own_ak_dry: 'gun_dry',
  own_ak_out: 'mag_out',
  own_ak_in: 'mag_in',
  own_ak_bolt: 'bolt_back',
  own_ak_draw: 'gun_up',
  own_ak_away: 'gun_up',
  own_hit: 'hit_tick',
  own_hit_last: 'hit_down',
};
export class Play {
  arms: Arms | null = null;
  /** in his hands, or on its way there; seconds since that changed */ hand = false;
  private t = 9;
  /** he lost it only for a moment: a ladder, talk, a fall */ private lost = 0;
  private want = false;
  private racked = false;
  private began = false;
  /** 0..1 how far the body has it off its back */ private drawn = 0;
  private due = 0;
  private more = 0;
  private told = 0;
  /** he runs on with the magazine out: Shift pressed anew breaks it off */ private slow = false;
  private blown = false;
  private lastY = 0;
  private lastP = 0;
  private sights = false;
  private inside: Own | null = null;
  private shades: THREE.Mesh[] = [];
  private flame = 0;
  private near = V();
  /** what the last shot did, for tests */ log: { t: number; at: THREE.Vector3 }[] = [];
  constructor(
    private s: Shooter,
    private g: Game,
  ) {
    g.on('next:change', () => this.reset());
    s.war.fx.also = () => this.ready();
    link.placed = (dt) => this.placed(dt);
    if (g.q.has('qa')) (window as unknown as { __gunview: unknown }).__gunview = this;
  }
  /** Loads arms and gun and shows them to the chip once, under the loading screen. */
  private async ready() {
    const m = (await this.g.assets.model('arms/demo_ak.glb')) as unknown as ConstructorParameters<typeof Arms>[1] | null;
    if (!m) return [];
    const a = (this.arms = new Arms(this.g, m));
    this.g.engine.adopt(a.o);
    a.hang(false);
    this.g.scene.add(a.o);
    this.g.engine.placed.push(() => a.send());
    return [a.o];
  }
  private get P() {
    return this.g.player as unknown as Hero;
  }
  private get c() {
    return this.P.camera as Camera;
  }
  private get mine(): Own | null {
    return this.s.own.find((w) => w.gun.id === 'ak') ?? null;
  }
  say(n: string, vol = 1) {
    if (SOUNDS[n]) this.g.audio.play(n, { vol });
    else if (OLD[n]) this.g.audio.play(OLD[n], { vol: vol * 0.8, pos: this.P.position });
  }
  /** Loaded, on his back, nothing under way. */
  reset() {
    const s = this.s,
      G = link.gun;
    s.cancel();
    s.away();
    for (const w of s.own) {
      w.rounds = w.gun.mag;
      w.held.open = false;
      w.held.k = w.held.s = w.held.drawn = 0;
    }
    s.now = s.next = null;
    s.swap = 0;
    this.show(null);
    this.hand = this.want = this.racked = this.began = this.sights = this.blown = false;
    this.t = 9;
    this.lost = this.drawn = this.due = this.more = this.flame = this.told = 0;
    this.s.war.fx.eye = null;
    this.arms?.still();
    this.arms?.hang(false);
    G.out = G.eyes = G.still = false;
    G.ads = 0;
    G.speed = 1;
    G.kick.yaw = G.kick.pitch = G.kick.roll = 0;
    G.lean.set(0, 0, 0);
  }
  /** Takes it into his hands or hangs it on his back. `quick`: he wants to shoot. */
  draw(on: boolean, quick = false) {
    this.want = on;
    if (on === this.hand || !this.mine) return;
    this.hand = on;
    this.t = 0;
    this.began = false;
    this.s.cancel();
    if (on) {
      this.s.now = this.mine;
      this.s.wide = this.mine.gun.wide.hip * 1.4;
      this.racked ||= quick;
      this.say(this.racked ? 'own_ak_raise' : 'own_ak_draw');
    } else {
      this.arms?.play('away', 0.06);
      this.say('own_ak_away');
    }
  }
  /** One picture, after the camera knows where he looks and before the body is posed. */
  pose(r: Rig, dt: number) {
    const { s, g, P, c } = this,
      G = link.gun,
      C = link.cam,
      inp = g.input,
      m = inp.mouse,
      w = this.mine,
      A = this.arms,
      life = (g.missions as unknown as { life?: { cur: unknown; meal: unknown } }).life;
    s.t += dt;
    s.hitT += dt;
    s.dry += dt;
    s.since += dt;
    this.t += dt;
    if (!w) return this.none(r);
    const free = P.ready && !life?.cur && !life?.meal && !P.vehicle;
    this.lost = free ? 0 : this.lost + dt;
    if (!free) {
      if (C.climb) this.lost = Math.min(this.lost, 0.1);
      if (P.vehicle || P.state !== 'foot') this.want = false;
      s.cancel();
      if (this.lost > 0.15) {
        this.hand = G.out = G.eyes = false;
        this.t = 9;
      } else this.began = false;
      return this.none(r);
    }
    if (s.busy) {
      s.busy = false;
      if (this.want) {
        this.hand = false;
        this.draw(true, true);
        this.t = Math.max(0, BEGIN - 0.02);
      }
    }
    const live = s.free && c.mode === 'follow' && g.ui.blocking !== true && g.started;
    if (live && inp.pressed('KeyV')) this.draw(!this.hand);
    else if (live && !this.hand && (m.right || m.leftHit) && !P.booting) this.draw(true, true);
    if (!this.hand && this.t > LEAVE) G.out = G.eyes = false;
    const own = next.version === 'new';
    this.drawn = clamp(this.drawn + (this.hand ? dt / 0.4 : this.t > LEAVE ? -dt / 0.35 : 0));
    if (!this.hand && this.t > HUNG && !this.drawn) return this.none(r);
    // in his hands
    inp.use = 'gun';
    const q = w.gun,
      H = w.held,
      up = this.hand && this.t > FIRST;
    s.now = w;
    s.next = null;
    s.swap = 0;
    c.keep = true;
    s.frag.step(dt, live && !P.staggered && up && !s.loading, P.root);
    const throws = s.frag.busy,
      aim = live && this.hand && m.right && !P.staggered && !throws && !P.booting,
      load = s.loading > 0;
    if (live && this.hand && m.leftHit) s.buffer = this.t < FIRST ? FIRST + 0.1 : 0.16;
    else s.buffer -= dt;
    s.hot = Math.max(0, s.hot - dt);
    const press = live && this.hand && (m.left || s.buffer > 0) && !throws;
    if (load && inp.pressed('ShiftLeft')) {
      s.cancel();
      A?.play('rest', 0.16);
    } else if (load && !inp.down('ShiftLeft')) this.slow = false;
    if (this.hand) {
      G.out = true;
      G.eyes = own || aim;
    }
    const eyes = C.into > 0.5;
    // sights
    const sights = aim && !(s.loading > 0) && this.t > 0.3 && H.wall < 0.5;
    if (sights && !this.sights) this.say('own_ak_raise', 0.7);
    this.sights = sights;
    if (A) {
      const W = A.wish;
      W.sights = sights && (own || C.into > 0.35);
      W.sprint = C.sprint > 0.3 && !aim && !press && s.hot < 0.75;
      W.crouch = P.crouching ? 1 : 0;
      W.wall = H.wall;
      W.side = s.cover.out;
      this.clips(dt, w, own, throws);
      A.step(dt);
    }
    const k = soft(A ? A.k : +sights);
    s.k = k;
    s.e = C.into;
    G.ads = k;
    G.still = aim || press || s.hot > 0.65 || (s.loading > 0 && this.slow);
    const wide = Math.tan((next.lens * Math.PI) / 360),
      zoom = Math.tan((G.lens * Math.PI) / 360) / wide;
    G.speed = 1 + (zoom * (g.settings.aim ?? 1) - 1) * k;
    if (live && g.settings.help !== 0) s.war.help(c, eyes ? C.eye : g.camera.position, dt, { zoom: k });
    this.kick(dt, w, k, m.dy * (g.settings.invertY ? -1 : 1));
    // where he looks, what lies there, and the wall before him
    const yaw = c.lookYaw,
      pitch = c.lookPitch,
      cp = Math.cos(pitch);
    s.dir.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp);
    const slide = s.cover.step(dt, P.position, yaw, pitch, P.crouching, aim || (s.hot > 0 && !own), c.over);
    P.peek = s.cover.up;
    P.root.position.add(s.cover.feet);
    P.lean = s.cover.tilt;
    G.lean.copy(s.cover.shift);
    G.kick.roll -= s.cover.tilt * 0.3 * C.into;
    if (Math.abs(slide) > 0.2) {
      r.speed = Math.max(r.speed, Math.min(1.6, Math.abs(slide)));
      r.legYaw = -1.25 * Math.sign(slide);
    }
    s.world.copy(C.eye);
    this.body(r, dt, w, yaw, pitch, aim || s.hot > 0 || P.skid.low > 0.1, throws);
    s.spread(dt, q, Math.hypot(P.velocity.x, P.velocity.z), k);
    this.trigger(dt, w, live && up, m.left);
    H.step(dt);
    H.place(r, dt);
    s.frag.pose(r);
    P.aimYaw = eyes || aim || s.hot > 0 || throws ? yaw : null;
    P.gun!.aim = aim || s.hot > 0;
    P.limit = 1e9;
    s.on = live && this.hand;
    if (aim) s.aimed += dt;
    s.load = -1;
    s.glass = 0;
    const clear = up && !s.loading && k < 0.05 && H.wall < 0.5 && !throws && !(A && A.run > 0.15);
    s.fine = clamp(s.fine + (clear ? dt / 0.12 : -dt / 0.08));
  }
  /** Nothing in his hands. */
  private none(r: Rig) {
    const s = this.s,
      P = this.P;
    if (!s.busy) {
      s.cancel();
      s.away();
      s.busy = true;
      Held.free(r);
      this.g.input.use = '';
    }
    this.drawn = 0;
    s.now = null;
    s.fine = 0;
    this.c.keep = !!this.mine && !P.vehicle;
    link.gun.ads = 0;
    link.gun.still = false;
    link.gun.speed = 1;
    link.gun.lean.set(0, 0, 0);
    this.kick(1 / 60, null, 0, 0);
  }
  /** Which clip runs, and what it tells on its way. */
  private clips(dt: number, w: Own, own: boolean, throws: boolean) {
    const A = this.arms!,
      T = A.take,
      s = this.s,
      C = link.cam,
      see = own || C.into > 0.3;
    if (this.hand && !this.began && this.t >= BEGIN) {
      this.began = true;
      A.drop = own ? 0 : 1;
      A.play(own ? (this.racked ? 'up' : 'draw') : 'rest', 0);
      this.told = 0;
      this.racked = true;
    }
    if (own && !this.began && this.hand) A.drop = 1;
    if (this.began) A.drop = clamp(A.drop + (this.hand && see && !throws && !C.climb ? -dt / 0.17 : own && this.hand && !throws ? 0 : dt / 0.16));
    const at = T.t,
      c = T.clip;
    if (c === 'draw' && !this.told && at >= MOMENT.draw.bolt) {
      this.told = 1;
      this.say('own_ak_bolt');
    }
    if (s.loading && (c === 'load' || c === 'empty')) {
      const M = MOMENT[c];
      A.round = c === 'load' || at < M.out || at > M.full - 0.5;
      if (this.told < 1 && at >= M.out) {
        this.told = 1;
        this.say('own_ak_out');
      }
      if (this.told < 2 && at >= M.full) {
        this.told = 2;
        this.say('own_ak_in');
        const n = Math.min(w.gun.mag - w.rounds, w.spare);
        w.rounds += n;
        w.spare -= n;
        w.held.open = false;
      }
      if (this.told < 3 && c === 'empty' && at >= MOMENT.empty.bolt) {
        this.told = 3;
        this.say('own_ak_bolt');
      }
      if (at >= M.free) s.loading = 0;
    } else if (s.loading) s.loading = 0;
    const kicks = this.P.booting,
      a = (this.P as unknown as { atk: { t: number; hit: number } | null }).atk;
    if (kicks && !this.blown && a && a.hit - a.t < 0.13) {
      this.blown = true;
      A.play('blow', 0.06);
    } else if (!kicks) this.blown = false;
    if (this.hand && T.over && c !== 'rest' && c !== 'idle') A.play('rest', 0.12);
  }
  private reload(w: Own) {
    const s = this.s,
      empty = !w.rounds;
    if (s.loading || w.spare <= 0 || w.rounds >= w.gun.mag) return;
    s.loading = 1;
    s.loads++;
    this.told = 0;
    this.slow = true;
    s.buffer = 0;
    w.held.stop();
    w.held.work(empty ? 'empty' : 'load', empty ? 2.7 : 1.7);
    this.arms?.play(empty ? 'empty' : 'load', 0.1);
  }
  private trigger(dt: number, w: Own, can: boolean, left: boolean) {
    const s = this.s,
      inp = this.g.input,
      press = s.buffer > 0;
    s.cool = Math.max(-dt, s.cool - dt);
    if (!can || s.loading) return;
    if (inp.pressed('KeyR') || (!w.rounds && s.since > 0.3 && w.spare > 0)) return this.reload(w);
    if (!(left || press) || this.P.booting) return;
    if (!w.rounds) {
      if (press) {
        s.buffer = 0;
        s.dry = 0;
        this.say('own_ak_dry');
      }
      return;
    }
    s.hot = 0.9;
    /* the barrel comes up from a sprint or from before a wall first */ if (s.cool > 1e-4 || (this.arms && (this.arms.run > 0.3 || w.held.wall > 0.75))) return;
    if (next.version === 'aim' && link.cam.into < 0.9 && w.held.k < 0.62) return;
    s.buffer = 0;
    this.due = 1;
    s.cool = Math.max(s.cool, -dt) + w.gun.gap;
  }
  /** The view jumps with each shot: a part comes back by itself, the rest stays until he pulls it down. */
  private kick(dt: number, w: Own | null, k: number, dy: number) {
    const s = this.s,
      G = link.gun,
      c = this.c,
      { jump: J, shown: S, pend: A } = s;
    if (dy > 0 && J.p > 0) {
      const pull = Math.min(J.p, dy * 0.0021 * (this.g.settings.sens || 1) * G.speed);
      J.p -= pull;
      S.p -= Math.min(S.p, pull);
      c.nudge(0, pull);
    }
    const f = 1 - Math.exp(-34 * dt),
      back = Math.exp(-(s.since > (w?.gun.gap ?? 0.1) * 1.4 ? 8.5 : 1.2) * dt);
    J.y *= back;
    J.p *= back;
    S.y += (J.y - S.y) * f;
    S.p += (J.p - S.p) * f;
    const y = A.y * f,
      p = A.p * f;
    A.y -= y;
    A.p -= p;
    if (Math.abs(y) + Math.abs(p) > 1e-6) c.nudge(y, p);
    for (let left = dt; left > 1e-5;) {
      const h = Math.min(left, 1 / 60);
      left -= h;
      s.rollV += (-300 * s.roll - 26 * s.rollV) * h;
      s.roll += s.rollV * h;
    }
    if (w) s.steady(dt, w.gun, k, false);
    G.kick.yaw = S.y + (w ? s.sway[0] : 0);
    G.kick.pitch = S.p + (w ? s.sway[1] : 0);
    G.kick.roll = s.roll * next.bob;
  }
  /** His body holds the gun as today: from outside, and for his shadow. */
  private body(r: Rig, dt: number, w: Own, yaw: number, pitch: number, up: boolean, throws: boolean) {
    const { s, g, P } = this,
      H = w.held,
      R = P.root.position,
      sn = Math.sin(yaw),
      co = Math.cos(yaw),
      turn = P.root.rotation.y,
      eyes = link.cam.into > 0.5;
    r.local('Spine2', _a);
    s.low += (_a.y - s.low) * (s.low ? 1 - Math.exp(-14 * dt) : 1);
    s.from.set(R.x - co * 0.14 + sn * 0.06, R.y + s.low + 0.2, R.z + sn * 0.14 + co * 0.06);
    s.look(w.gun, link.cam.into);
    _b.copy(s.aim).sub(s.from);
    if (_b.length() < 3)
      _b.copy(s.dir)
        .multiplyScalar(3)
        .add(eyes ? s.world : g.camera.position)
        .sub(s.from);
    _b.normalize().applyAxisAngle(UP, -turn);
    const y = clamp(Math.atan2(_b.x, _b.z), -0.75, 0.75),
      h = Math.asin(clamp(_b.y, -0.95, 0.95));
    _b.set(Math.sin(y) * Math.cos(h), Math.sin(h), Math.cos(y) * Math.cos(h));
    H.dir.lerp(_b, 1 - Math.exp(-(up ? 30 : 18) * dt)).normalize();
    H.up = (up || eyes) && !throws;
    H.sights = false;
    H.eye = null;
    H.quick = 1.4;
    H.run = link.cam.sprint > 0.4 && !up ? 1 : 0;
    H.drawn = soft(this.drawn);
    H.pace = Math.hypot(P.velocity.x, P.velocity.z);
    H.phase = r.phase;
    if (dt > 0) {
      H.turn[0] = wrap(yaw - this.lastY) / dt;
      H.turn[1] = (pitch - this.lastP) / dt;
    }
    this.lastY = yaw;
    this.lastP = pitch;
    if (eyes) {
      const n = g.physics.raycast(s.world, s.dir, LONG, SOLID | GROUP.VEHICLE);
      H.wall = n ? clamp((LONG - n.dist) / GIVE) : 0;
    } else {
      const n = up && !P.staggered ? g.physics.raycast(s.from, _c.copy(H.dir).applyAxisAngle(UP, turn), H.length * 0.98, SOLID) : null;
      H.wall = n ? clamp((H.length - n.dist) / (H.length * 0.45)) : 0;
    }
  }
  /** The camera of this picture stands: arms and gun are hung on it, and a shot that is due leaves the barrel. */
  private placed(dt: number) {
    const A = this.arms,
      s = this.s,
      C = link.cam,
      c = this.c,
      w = s.now,
      foot = c.mode === 'follow' && !this.P.vehicle,
      show = !!w && foot && !s.busy && !C.climb && C.into > 0.8 && (this.began || !this.hand) && (this.hand || this.t < LEAVE + 0.15);
    if (!A) return;
    A.hang(show);
    this.g.engine.focus.near = 0;
    this.show(w && foot && !s.busy && (c.tight || c.first) ? w : null);
    if (this.due && w) this.shoot(w, show);
    this.due = 0;
    const fx = s.war.fx;
    if (this.flame > 0) {
      this.flame -= dt;
      if (show) fx.hold(A.mark('muzzle', _a), A.dir(_b));
    }
  }
  /** The gun on his body: while one sees it from inside his head only its shadow is left. */
  private show(w: Own | null) {
    if (w === this.inside) return;
    const layer = (g: Own | null, mask: number) =>
      g?.held.o.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && m.material !== SHADE) m.layers.mask = mask;
      });
    layer(this.inside, 1);
    for (const q of this.shades) q.removeFromParent();
    this.shades = [];
    this.inside = w;
    if (!w) return;
    layer(w, 0);
    for (const p of w.held.m.parts.values()) {
      const q = new THREE.Mesh((p.o as THREE.Mesh).geometry, SHADE);
      q.castShadow = true;
      q.raycast = () => {};
      p.o.add(q);
      this.shades.push(q);
    }
  }
  private shoot(w: Own, eyes: boolean) {
    const { s, g, P } = this,
      A = this.arms!,
      q = w.gun,
      H = w.held,
      cam = g.camera,
      fx = s.war.fx,
      o = eyes ? cam.position : s.from,
      d = eyes ? cam.getWorldDirection(V()) : V().copy(s.aim).sub(s.from).normalize(),
      R = V().crossVectors(UP, d).normalize(),
      U = V().crossVectors(d, R),
      a = Math.random() * 6.283,
      l = s.wide * Math.sqrt(Math.random()),
      dir = d
        .clone()
        .addScaledVector(R, Math.cos(a) * l)
        .addScaledVector(U, Math.sin(a) * l)
        .normalize();
    w.rounds--;
    s.shots = this.more = s.since < q.gap * 2.6 ? this.more + 1 : 0;
    s.since = 0;
    const mouth = eyes ? A.mark('muzzle', V()) : H.mark('muzzle', V()),
      hit = s.war.shoot({ from: o.clone(), dir, gun: q, by: s.war.me, mouth }),
      best: Struck = hit.struck;
    this.log.push({ t: g.time, at: hit.at.clone() });
    if (this.log.length > 60) this.log.shift();
    s.hit(best, !!best && hit.zone === 'head');
    s.onShot?.(best);
    fx.eye = eyes ? { k: A.k } : null;
    s.war.flash(mouth, eyes ? A.dir(_b).clone() : d.clone(), q, s.war.me);
    fx.eye = null;
    this.flame = 0.06;
    if (SOUNDS.own_ak) {
      g.audio.play('own_ak', { rate: 0.985 + Math.random() * 0.03 });
      if (w.rounds < 5) this.say('own_ak_low', 0.5 + (5 - w.rounds) * 0.1);
    } else {
      g.audio.play(q.sound, { pos: mouth, rate: 0.985 + Math.random() * 0.03 });
      if (w.rounds < 6 && w.rounds > 0) g.audio.play('gun_dry', { pos: mouth, vol: 0.12 + (6 - w.rounds) * 0.05 });
    }
    H.fire();
    H.open = !w.rounds && !!H.ways.slide;
    if (eyes) this.shell(w);
    else s.shell(w);
    A.play('shot', 0.03);
    A.shot(this.more);
    const K = q.kick,
      L = K.path!,
      i = this.more,
      [sx, sy] = L[i < L.length ? i : 6 + ((i - 6) % Math.max(1, L.length - 6))],
      f = (1.25 - 0.25 * s.k) * (P.crouching ? 0.82 : 1),
      p = K.up * sy * f * (0.92 + Math.random() * 0.16),
      y = -(K.side * (sx + rand() * 0.35)) * f;
    s.jump.p += p * K.back;
    s.jump.y += y * K.back;
    s.pend.p += p * (1 - K.back);
    s.pend.y += y * (1 - K.back);
    s.bloom = Math.min(q.wide.hip * 1.2, s.bloom + q.wide.shot);
    s.rollV += rand() * 0.22;
    this.c.shake(eyes ? 0.05 : 0.09, 0.12);
  }
  /** The case leaves where he sees the breech, but far enough ahead that it never looks as big as a hand. */
  private shell(w: Own) {
    const cam = this.g.camera,
      at = this.arms!.mark('eject', this.near).sub(cam.position),
      R = _a.setFromMatrixColumn(cam.matrixWorld, 0),
      U = _c.setFromMatrixColumn(cam.matrixWorld, 1);
    at.multiplyScalar(0.8 / Math.max(0.1, at.length())).add(cam.position);
    this.s.war.fx.shell(
      at,
      V()
        .copy(R)
        .multiplyScalar(4.4 + Math.random())
        .addScaledVector(U, 0.9 + Math.random() * 0.6)
        .add(this.P.velocity),
      w.gun.kind,
    );
  }
}
