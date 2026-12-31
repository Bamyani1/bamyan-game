import * as THREE from 'three';
import type { Camera } from '../../actors/camera';
import type { Hero } from '../../actors/player';
import type { Rig } from '../../actors/rig';
import { SOUNDS } from '../../audio/sounds';
import { next } from '../../core/next';
import { G as GROUP, SOLID } from '../../core/physics';
import { SHADE } from '../../core/shade';
import type { Game } from '../../core/types';
import { Held, type Eye } from '../arm';
import { gunModel } from '../models';
import type { Own, Shooter } from '../shooter';
import { sights } from '../sights';
import type { GunId, Struck } from '../types';
import { AK } from './ak';
import { Arms } from './arms';
import type { GunView } from './gun';
import { guns, later } from '../../core/later';
import { KAKA } from './kaka';
import { wears } from './layer';
import { link } from './link';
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
  LEAVE = 0.13,
  HUNG = 0.6,
  /** half the picture without a scope, for its × */ TAN = Math.tan(THREE.MathUtils.degToRad(29)),
  /** over so many metres before a wall the gun goes out of the way */ GIVE = 0.3,
  /** he begins to work the bolt so long after the shot */ RACK = 0.2;
/** Guns that lie in his own arms; every other one is held by the arms of his body, seen out of his eyes. */
const VIEWS: Partial<Record<GunId, GunView>> = { ak: AK, enfield: KAKA };
/** Sounds of the test, and what is heard while there is none by that name. */
const OLD: Record<string, string> = {
  own_ak_dry: 'gun_dry',
  own_ak_out: 'mag_out',
  own_ak_in: 'mag_in',
  own_ak_bolt: 'bolt_back',
  own_ak_draw: 'gun_up',
  own_ak_away: 'gun_up',
  own_kaka_dry: 'gun_dry',
  own_kaka_bolt: 'bolt_back',
  own_kaka_clip: 'clip_in',
  own_kaka_draw: 'gun_up',
  own_kaka_away: 'gun_up',
  own_hit: 'hit_tick',
  own_hit_last: 'hit_down',
};
/** Nobody has chosen a mission yet and the last visit was free play: then guns and arms (6 MB) need not come before he stands in the world. Tests and arrivals from a trip begin by themselves, they get everything at once. */
function idle(g: Game) {
  if (g.q.has('qa') || g.q.has('cam') || g.q.has('only')) return false;
  try {
    return !sessionStorage.getItem('bamyan.trip') && ['', 'free'].includes(localStorage.getItem('bamyan.last') ?? '');
  } catch {
    return false;
  }
}
export class Play {
  /** his arms with each gun that has a view of its own */ private kit: Partial<Record<GunId, Arms>> = {};
  /** those with the gun in his hands, else those with the AK */ get arms(): Arms | null {
    return this.armsOf(this.mine) ?? this.kit.ak ?? null;
  }
  /** This gun is seen, heard and loaded here, not by the arms of his body. */
  owns(id: GunId) {
    return !!this.kit[id];
  }
  /** the gun he takes next time; the one he changes to */ private pick: Own | null = null;
  private to: Own | null = null;
  private eye: Eye = { p: V(), dir: V(), k: 0 };
  /** 0..1 he runs with it: the barrel is not ahead */ private run = 0;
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
  /** a shot is out, the bolt not worked yet */ private rack = false;
  /** the arms were in the last picture */ private seen = false;
  private near = V();
  /** what the last shot did, for tests */ log: { t: number; at: THREE.Vector3 }[] = [];
  constructor(
    private s: Shooter,
    private g: Game,
  ) {
    g.on('next:change', () => this.reset());
    s.war.fx.also = () => {
      if (!idle(g)) return this.once();
      guns.here = false;
      guns.need = () => this.arm();
      void later(() => this.arm(), true);
      return Promise.resolve([]);
    };
    link.placed = (dt) => this.placed(dt);
    if (g.q.has('qa')) (window as unknown as { __gunview: unknown }).__gunview = this;
  }
  private kit0?: Promise<THREE.Object3D[]>;
  private armed?: Promise<void>;
  private once() {
    return (this.kit0 ??= this.ready());
  }
  /** Arms and guns are there, also when they did not come under the loading screen. */
  arm() {
    return (this.armed ??= this.kit0
      ? this.kit0.then(() => {})
      : this.once()
          .then((l) => {
            for (const o of l) this.g.engine.gate.early(o);
          })
          .finally(() => (guns.here = true)));
  }
  /** Loads arms and gun and shows them to the chip once, under the loading screen. */
  private async ready() {
    type Model = ConstructorParameters<typeof Arms>[1] | null;
    const load = (n: string) => this.g.assets.model(n) as unknown as Promise<Model>,
      [jan, ak] = await Promise.all([load('arms/jan.glb'), load(AK.model)]),
      l = await this.lying(),
      into = (id: GunId, m: Model) => {
        if (!m || !jan) return;
        const a = new Arms(this.g, m, jan, VIEWS[id]!);
        this.g.engine.adopt(a.o);
        for (const q of a.things) q.userData.early = true;
        a.hang(false);
        this.g.scene.add(a.o);
        this.g.engine.placed.push(() => a.send());
        this.kit[id] = a;
        l.push(a.o);
        return a.o;
      };
    into('ak', ak);
    void later(async () => {
      const o = into('enfield', await load(KAKA.model));
      if (o) this.g.engine.gate.early(o);
    });
    return l;
  }
  /** The guns missions give him, with and without their fine sights: else the first one stays unseen until its pictures are on the chip. */
  private async lying() {
    const l: THREE.Object3D[] = [];
    for (const id of ['enfield', 'ak'] as GunId[])
      for (const on of [true, false]) {
        const m = await gunModel(this.g, id);
        sights(id, m)?.show(on);
        this.g.engine.adopt(m.o);
        m.o.traverse((q) => (q.userData.early = true));
        l.push(m.o);
        if (on) for (const p of m.parts.values()) l.push(this.dark(p.o as THREE.Mesh));
      }
    return l;
  }
  private get P() {
    return this.g.player as unknown as Hero;
  }
  private get c() {
    return this.P.camera as Camera;
  }
  get mine(): Own | null {
    const l = this.s.own;
    return this.pick && l.includes(this.pick) ? this.pick : (l.find((w) => w.gun.id === 'ak') ?? l[0] ?? null);
  }
  private armsOf(w: Own | null) {
    return (w && this.kit[w.gun.id]) ?? null;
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
      w.sure = 0;
      w.held.open = false;
      w.held.k = w.held.s = w.held.drawn = 0;
    }
    s.now = s.next = this.pick = this.to = null;
    s.swap = 0;
    this.show(null);
    this.hand = this.want = this.racked = this.began = this.sights = this.blown = this.rack = false;
    this.t = 9;
    this.lost = this.drawn = this.due = this.more = this.flame = this.told = this.run = 0;
    this.s.war.fx.eye = null;
    this.lay();
    G.out = G.eyes = G.still = G.body = false;
    G.ads = 0;
    G.speed = 1;
    G.kick.yaw = G.kick.pitch = G.kick.roll = 0;
    G.lean.set(0, 0, 0);
  }
  /** This gun into his hands, instead of another one if need be; null: away with what he has. */
  take(w: Own | null) {
    if (!w) return this.draw(false);
    if (this.hand && w !== this.mine) {
      this.want = true;
      if (!this.to) {
        this.s.cancel();
        this.armsOf(this.mine)?.play('away', 0.06);
      }
      this.to = w;
      return;
    }
    if (this.to) {
      /* back to the one he was about to put away */ this.to = null;
      this.t = 0;
      this.began = false;
    }
    this.pick = w;
    this.draw(true);
  }
  /** The next in the row. */
  private turn(by: number) {
    const l = this.s.own,
      i = l.indexOf((this.to ?? this.mine)!);
    if (l.length > 1) this.take(l[(i + by + l.length) % l.length]);
  }
  /** One is away, the other comes. */
  private change() {
    const old = this.mine;
    if (old) {
      old.held.stop();
      old.held.k = old.held.s = 0;
      old.held.eye = null;
    }
    this.pick = this.to;
    this.to = null;
    this.hand = this.sights = this.racked = false;
    this.lay();
    this.draw(true);
  }
  /** Nothing of it before his eyes. */
  private lay() {
    for (const a of Object.values(this.kit)) {
      a.still();
      a.hang(false);
    }
  }
  /** Takes it into his hands or hangs it on his back. `quick`: he wants to shoot. */
  draw(on: boolean, quick = false) {
    this.want = on;
    if (!on) this.to = null;
    if (on === this.hand || !this.mine) return;
    this.hand = on;
    this.t = 0;
    this.began = false;
    this.s.cancel();
    const A = this.armsOf(this.mine);
    if (on) {
      this.s.busy = false;
      this.s.now = this.mine;
      this.s.wide = this.mine.gun.wide.hip * 1.4;
    }
    if (!A) this.g.audio.play('gun_up', { pos: this.P.position, vol: 0.6 });
    else if (on) {
      this.racked ||= quick;
      this.say(A.view.sound + (this.racked ? '_raise' : '_draw'));
    } else {
      A.play('away', 0.06);
      this.say(A.view.sound + '_away');
    }
  }
  /** One picture, after the camera knows where he looks and before the body is posed. */
  pose(r: Rig, dt: number) {
    if (this.to && this.drawn <= 0) this.change();
    const { s, g, P, c } = this,
      G = link.gun,
      C = link.cam,
      inp = g.input,
      m = inp.mouse,
      w = this.mine,
      A = this.armsOf(w),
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
      s.cancel();
      if (this.lost > 0.15) {
        this.hand = G.out = G.eyes = false;
        this.t = 9;
      } else this.began = false;
      return this.none(r);
    }
    /* while it hangs on his back his hands belong to others */ if (s.busy && (this.hand || this.want)) {
      s.busy = false;
      if (this.want) {
        this.hand = false;
        this.draw(true, true);
        this.t = Math.max(0, BEGIN - 0.02);
      }
    }
    const live = s.free && c.mode === 'follow' && g.ui.blocking !== true && g.started;
    if (live && inp.pressed('KeyV') && !(w.spent && !this.hand)) this.draw(!this.hand);
    else if (live && !this.hand && !w.spent && (m.right || m.leftHit) && !P.booting) this.draw(true, true);
    if (live && s.own.length > 1 && !m.right) {
      if (m.wheel) this.turn(Math.sign(m.wheel));
      else if (inp.pressed('Swap') && !g.interact.current) this.turn(1);
    }
    if (!this.hand && this.t > LEAVE) G.out = G.eyes = false;
    const own = next.version === 'new';
    this.drawn = clamp(this.drawn + (this.to ? -dt / 0.24 : this.hand ? dt / 0.5 : this.t > LEAVE ? -dt / 0.35 : 0));
    if (!this.hand && this.t > HUNG && !this.drawn) return this.none(r);
    // in his hands
    inp.use = 'gun';
    const q = w.gun,
      H = w.held,
      /* while he works the bolt after the first draw his finger is not at the trigger */ racks =
        !!A && A.take.clip === 'draw' && A.take.t < (A.view.free.draw ?? 0),
      up = this.hand && !this.to && this.t > FIRST && !racks;
    G.body = !A;
    s.now = w;
    s.next = this.to;
    s.swap = 0;
    c.keep = true;
    s.frag.step(dt, live && !P.staggered && up && !s.loading, P.root);
    const throws = s.frag.busy,
      aim = live && this.hand && !this.to && m.right && !P.staggered && !throws && !P.booting,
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
    const dash = C.sprint > 0.3 && !aim && !press && s.hot < 0.75;
    this.run += (+dash - this.run) * (1 - Math.exp(-9 * dt));
    // sights
    const glass = !!q.aim.scope,
      sights = aim && !(s.loading > 0 && (A || !q.load.each)) && this.t > 0.3 && H.wall < 0.5;
    if (sights && !this.sights && A) this.say(A.view.sound + '_raise', 0.7);
    this.sights = sights;
    if (A) {
      const W = A.wish;
      W.sights = sights && (own || C.into > 0.35);
      W.sprint = dash;
      W.crouch = P.crouching ? 1 : 0;
      W.wall = H.wall;
      W.side = s.cover.out;
      const { x, z } = P.velocity,
        a = c.lookYaw;
      W.ahead = x * Math.sin(a) + z * Math.cos(a);
      W.right = z * Math.sin(a) - x * Math.cos(a);
      this.clips(dt, w, A, own, throws);
      A.step(dt);
    }
    const k = soft(A ? A.k : H.s);
    s.k = k;
    s.e = C.into;
    G.ads = k;
    G.still = aim || press || s.hot > 0.65 || (s.loading > 0 && this.slow);
    G.lens = A ? A.view.lens : glass ? THREE.MathUtils.radToDeg(2 * Math.atan(TAN / q.aim.scope!)) : q.aim.fov + 5;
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
    s.cover.wide = !eyes;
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
    this.body(r, dt, w, yaw, pitch, aim || s.hot > 0 || P.skid.low > 0.1, throws, dash);
    if (!A) H.sights = sights && (own || C.into > 0.35);
    s.spread(dt, q, Math.hypot(P.velocity.x, P.velocity.z), k);
    if (A) this.trigger(dt, w, A, live && up, m.left);
    else this.pull(dt, w, live && up, m.left, m.leftHit);
    H.ducked = P.crouching;
    H.step(dt);
    H.place(r, dt);
    s.frag.pose(r);
    P.aimYaw = eyes || aim || s.hot > 0 || throws ? yaw : null;
    P.gun!.aim = aim || s.hot > 0;
    P.limit = A ? 1e9 : aim ? 4.4 * q.aim.pace : q.weight > 7 ? 4.8 : q.weight > 5 ? 5.4 : 1e9;
    s.on = live && this.hand;
    if (aim) s.aimed += dt;
    s.load = A || !s.loading ? -1 : q.load.each ? (w.rounds + H.done) / q.mag : H.done;
    s.glass = glass ? clamp((k - 0.55) / 0.45) * C.into : 0;
    H.o.visible = s.glass <= 0.45;
    const clear = up && !s.loading && k < 0.05 && H.wall < 0.5 && !throws && !this.to && (A ? A.run : this.run) <= 0.15;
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
    this.drawn = this.run = 0;
    if (this.to) {
      this.pick = this.to;
      this.to = null;
    }
    link.gun.body = false;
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
  private clips(dt: number, w: Own, A: Arms, own: boolean, throws: boolean) {
    const T = A.take,
      v = A.view,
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
    if (this.rack && s.since >= RACK) {
      this.rack = false;
      if (this.hand && !s.loading) {
        this.told = 0;
        A.play('bolt', 0.05);
      }
    }
    const at = T.t,
      c = T.clip,
      beats = v.beats[c];
    while (beats && this.told < beats.length && at >= beats[this.told][0]) {
      const [, sound, does] = beats[this.told++];
      if (sound) this.say(sound.startsWith('bolt_') ? sound : `${v.sound}_${sound}`);
      if (does === 'eject' && this.seen) this.shell(w, A);
      if (does === 'fill' && s.loading) this.fill(w, v);
    }
    A.round = !(c === 'empty' && v.bare && at > v.bare[0] && at < v.bare[1]);
    if (s.loading && ((c !== 'load' && c !== 'empty') || at >= (v.free[c] ?? 0))) s.loading = 0;
    const kicks = this.P.booting,
      a = (this.P as unknown as { atk: { t: number; hit: number } | null }).atk;
    if (kicks && !this.blown && a && a.hit - a.t < 0.13) {
      this.blown = true;
      A.play('blow', 0.06);
    } else if (!kicks) this.blown = false;
    if (this.hand && T.over && T.clip === c && c !== 'rest' && c !== 'idle') A.play('rest', c === 'draw' ? 0.24 : 0.12);
  }
  /** One strip or a whole magazine goes in. */
  private fill(w: Own, v: GunView) {
    const n = Math.min(v.strip ?? w.gun.mag, w.gun.mag - w.rounds, w.spare);
    w.rounds += n;
    w.spare -= n;
    w.held.open = false;
  }
  /** Seconds until the last rounds are in, as his hands show it. */
  private click(A: Arms) {
    const l = A.view.beats[A.take.clip]?.filter((b) => b[2] === 'fill');
    return l?.length ? A.take.until(l[l.length - 1][0]) : NaN;
  }
  private reload(w: Own, A: Arms) {
    const s = this.s,
      strip = A.view.strip,
      room = w.gun.mag - w.rounds,
      /* two strips, or an empty gun whose bolt must be pulled */ empty = strip ? Math.min(room, w.spare) > strip : !w.rounds;
    if (s.loading || this.rack || (A.take.clip === 'bolt' && A.take.t < (A.view.free.bolt ?? 0)) || w.spare <= 0 || room <= 0) return;
    w.sure = 0;
    s.snap.begin();
    s.loading = 1;
    s.loads++;
    this.told = 0;
    this.slow = true;
    s.buffer = 0;
    w.held.stop();
    const [a, b] = A.view.cut[empty ? 'empty' : 'load'];
    w.held.work(empty ? 'empty' : 'load', (b - a) * 0.92);
    A.play(empty ? 'empty' : 'load', 0.1);
  }
  private trigger(dt: number, w: Own, A: Arms, can: boolean, left: boolean) {
    const s = this.s,
      inp = this.g.input,
      press = s.buffer > 0;
    s.cool = Math.max(-dt, s.cool - dt);
    if (s.loading) return void (can && s.beat(w, this.click(A), (k) => A.take.hurry(k)));
    if (!can || s.other(w)) return;
    if (inp.pressed('KeyR') || (!w.rounds && s.since > 0.3 && w.spare > 0)) return this.reload(w, A);
    if (!(press || (left && w.gun.fire === 'auto')) || this.P.booting) return;
    if (!w.rounds) {
      if (press) {
        s.buffer = 0;
        s.dry = 0;
        this.say(A.view.sound + '_dry');
      }
      return;
    }
    s.hot = 0.9;
    /* the barrel comes up from a sprint or from before a wall first */ if (s.cool > 1e-4 || A.run > 0.3 || w.held.wall > 0.75) return;
    if (next.version === 'aim' && link.cam.into < 0.9 && w.held.k < 0.62) return;
    s.buffer = 0;
    this.due = 1;
    s.cool = Math.max(s.cool, -dt) + w.gun.gap;
  }
  /** The same for every other gun: single shots, three at once, a bolt or a pump to work, round after round to load. */
  private pull(dt: number, w: Own, can: boolean, left: boolean, hit: boolean) {
    const s = this.s,
      inp = this.g.input,
      q = w.gun,
      H = w.held;
    s.cool = Math.max(-dt, s.cool - dt);
    if (s.loading) {
      if (hit && q.load.each && w.rounds) s.finish = true;
      if (can) s.beat(w);
      if (!H.busy) s.loading = 0;
      return;
    }
    if (!can) return void (s.burst = 0);
    if (s.burst > 0) {
      if (s.cool > 1e-4) return;
      this.due = 1;
      s.cool = q.gap;
      if (!--s.burst || w.rounds < 2) {
        s.burst = 0;
        s.cool = Math.max(q.gap, 0.2);
      }
      return;
    }
    if (s.other(w)) return;
    if (inp.pressed('KeyR') || (!w.rounds && s.since > 0.35 && w.spare > 0 && !H.busy)) {
      s.reload(w);
      this.slow = !!s.loading;
      if (s.loading) s.buffer = 0;
      return;
    }
    const press = s.buffer > 0;
    if (!(press || (left && q.fire === 'auto')) || this.P.booting || H.busy) return;
    if (!w.rounds) {
      if (press) {
        s.buffer = s.dry = 0;
        this.g.audio.play('gun_dry', { pos: this.P.position });
      }
      return;
    }
    s.hot = 0.9;
    if (s.cool > 1e-4 || H.wall > 0.75 || this.run > 0.3 || (link.cam.into < 0.9 && H.k < 0.62)) {
      if (press) s.buffer = Math.max(s.buffer, 0.14);
      return;
    }
    s.buffer = 0;
    this.due = 1;
    if (q.fire === 'burst' && w.rounds > 1) s.burst = 2;
    s.cool = Math.max(s.cool, -dt) + q.gap;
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
    if (w) s.steady(dt, w.gun, k, !!w.gun.aim.scope && k > 0.5);
    G.kick.yaw = S.y + (w ? s.sway[0] : 0);
    G.kick.pitch = S.p + (w ? s.sway[1] : 0);
    G.kick.roll = s.roll * next.bob;
  }
  /** His body holds the gun as today: from outside, for his shadow, and all but the AK before his eyes too. */
  private body(r: Rig, dt: number, w: Own, yaw: number, pitch: number, up: boolean, throws: boolean, dash: boolean) {
    const { s, g, P } = this,
      H = w.held,
      A = this.armsOf(w),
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
    H.up = (up || (eyes && (!!A || !dash))) && !throws;
    H.sights = false;
    H.eye = null;
    H.quick = A ? 1.4 : up ? 1 : 1.6;
    H.run = link.cam.sprint > 0.4 && !up ? 1 : 0;
    if (!A && link.cam.into > 0.001) {
      const I = this.eye,
        p = pitch + this.c.own.nod;
      I.p.copy(this.c.own.eye).add(link.gun.lean).sub(R).applyAxisAngle(UP, -turn);
      /* the big ones lie lower from the hip, or they hide half the picture */ if (w.gun.weight > 7) I.p.y -= 0.075 * (1 - soft(H.s));
      I.dir.set(Math.sin(yaw - turn) * Math.cos(p), Math.sin(p), Math.cos(yaw - turn) * Math.cos(p));
      I.k = link.cam.into;
      H.eye = I;
      /* a deep crouch bends his neck in front of his eyes: he would look into his own collar */ const h = r.root.scale.y || 1;
      r.local('Neck', _a).sub(r.sunken);
      r.below.set(0, Math.min(0, I.p.y / h - 0.08 - _a.y), Math.min(0, I.p.z / h - 0.076 - _a.z)).clampLength(0, 0.45 * I.k);
    }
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
      const l = A ? A.view.long : H.length,
        n = g.physics.raycast(s.world, s.dir, l, SOLID | GROUP.VEHICLE);
      H.wall = n ? clamp((l - n.dist) / GIVE) : 0;
    } else {
      const n = up && !P.staggered ? g.physics.raycast(s.from, _c.copy(H.dir).applyAxisAngle(UP, turn), H.length * 0.98, SOLID) : null;
      H.wall = n ? clamp((H.length - n.dist) / (H.length * 0.45)) : 0;
    }
  }
  /** The camera of this picture stands: arms and gun are hung on it, and a shot that is due leaves the barrel. */
  private placed(dt: number) {
    const s = this.s,
      C = link.cam,
      c = this.c,
      w = s.now,
      A = this.armsOf(w),
      foot = c.mode === 'follow' && !this.P.vehicle,
      show = !!w && foot && !s.busy && !C.climb && C.into > 0.8 && (this.began || !this.hand) && (this.hand || this.t < LEAVE + 0.15);
    if (A) A.hang(show);
    for (const a of Object.values(this.kit)) if (a !== A) a.hang(false);
    this.seen = show;
    this.g.engine.focus.near = A || !w || s.glass || w.gun.aim.scope ? 0 : C.into * soft(w.held.s);
    /* he is seen from outside until the view is about to enter his head */ const r = this.P.rig,
      inside = !A && !!w && foot && !s.busy && C.into > 0 && this.g.camera.position.distanceTo(_a.copy(c.own.eye).add(link.gun.lean)) < 0.5;
    if (r) s.strip(r, inside, s.glass <= 0.45);
    wears(this.P.who);
    this.show(w && foot && !s.busy && (c.tight || c.first) ? w : null);
    if (this.due && w) this.shoot(w, show);
    this.due = 0;
    const fx = s.war.fx;
    if (A && this.flame > 0) {
      this.flame -= dt;
      if (show) fx.hold(A.mark('muzzle', _a), A.dir(_b));
    }
  }
  /** The gun on his body: while one sees it from inside his head only its shadow is left. */
  private show(w: Own | null) {
    if (w === this.inside) return;
    const layer = (g: Own | null, mask: number) => {
      g?.held.o.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && m.material !== SHADE) m.layers.mask = mask;
      });
      if (g?.sling) g.sling.band.layers.mask = mask;
    };
    layer(this.inside, 1);
    for (const q of this.shades) q.removeFromParent();
    this.shades = [];
    this.inside = w;
    if (!w) return;
    layer(w, 0);
    for (const p of w.held.m.parts.values()) {
      const q = this.dark(p.o as THREE.Mesh);
      p.o.add(q);
      this.shades.push(q);
    }
  }
  private darks = new WeakMap<THREE.Object3D, THREE.Mesh>();
  /** The shadow of one part of a gun, and nothing else of it. */
  private dark(o: THREE.Mesh) {
    let q = this.darks.get(o);
    if (!q) {
      this.darks.set(o, (q = new THREE.Mesh(o.geometry, SHADE)));
      q.castShadow = true;
      q.raycast = () => {};
    }
    return q;
  }
  private shoot(w: Own, eyes: boolean) {
    const { s, g, P } = this,
      A = this.armsOf(w),
      q = w.gun,
      H = w.held,
      cam = g.camera,
      fx = s.war.fx,
      o = eyes ? cam.position : s.from,
      d = eyes ? cam.getWorldDirection(V()) : V().copy(s.aim).sub(s.from).normalize(),
      R = V().crossVectors(UP, d).normalize(),
      U = V().crossVectors(d, R),
      mouth = eyes && A ? A.mark('muzzle', V()) : H.mark('muzzle', V()),
      firm = s.firm(w);
    w.rounds--;
    s.shots = this.more = s.since < q.gap * 2.6 ? this.more + 1 : 0;
    s.since = 0;
    let best: Struck = null,
      head = false;
    for (let i = 0; i < (q.pellets ?? 1); i++) {
      const a = Math.random() * 6.283,
        l = s.wide * Math.sqrt(Math.random()),
        dir = d
          .clone()
          .addScaledVector(R, Math.cos(a) * l)
          .addScaledVector(U, Math.sin(a) * l)
          .normalize(),
        hit = s.war.shoot({ from: o.clone(), dir, gun: q, by: s.war.me, mouth, dark: i > 3 });
      this.log.push({ t: g.time, at: hit.at.clone() });
      if (hit.struck && best !== 'down') best = hit.struck;
      head ||= !!hit.struck && hit.zone === 'head';
    }
    while (this.log.length > 60) this.log.shift();
    s.hit(best, head);
    s.onShot?.(best);
    fx.eye = eyes && A ? { k: A.k } : null;
    s.war.flash(mouth, eyes && A ? A.dir(_b).clone() : d.clone(), q, s.war.me);
    fx.eye = null;
    this.flame = 0.06;
    if (A && SOUNDS[A.view.sound]) {
      g.audio.play(A.view.sound, { rate: 0.985 + Math.random() * 0.03 });
      if (w.rounds < 5 && q.fire === 'auto') this.say(A.view.sound + '_low', 0.5 + (5 - w.rounds) * 0.1);
    } else {
      g.audio.play(q.sound, { pos: mouth, rate: 0.985 + Math.random() * 0.03 });
      if (w.rounds < 6 && w.rounds > 0 && q.mag > 9) g.audio.play('gun_dry', { pos: mouth, vol: 0.12 + (6 - w.rounds) * 0.05 });
    }
    H.fire();
    H.open = !w.rounds && !!H.ways.slide;
    if (H.ways.work) {
      if (w.rounds || q.fire === 'pump') H.work('work', q.gap * 0.96, (e) => e === 'shell' && !(eyes && A) && s.shell(w));
    } else if (eyes && A) this.shell(w, A);
    else if (q.id !== 'double') s.shell(w);
    A?.play('shot', 0.03);
    A?.shot(this.more, firm);
    /* an empty gun without more rounds is only put away */ this.rack = !!A?.view.cut.bolt && w.rounds + w.spare > 0;
    const K = q.kick,
      L = K.path,
      i = this.more,
      [sx, sy] = L?.[i < L.length ? i : 6 + ((i - 6) % Math.max(1, L.length - 6))] ?? [0, 1],
      f = (1.25 - 0.25 * s.k) * (P.crouching ? 0.82 : 1) * firm,
      p = K.up * sy * f * (0.92 + Math.random() * 0.16),
      y = -(K.side * (sx + rand() * (L ? 0.35 : 1))) * f;
    s.jump.p += p * K.back;
    s.jump.y += y * K.back;
    s.pend.p += p * (1 - K.back);
    s.pend.y += y * (1 - K.back);
    s.bloom = Math.min(q.wide.hip * 1.2, s.bloom + q.wide.shot * firm);
    s.rollV += rand() * 0.22 * Math.sqrt(K.push);
    this.c.shake(Math.min(0.34, (eyes ? 0.05 : 0.09) * K.push * firm), 0.12);
  }
  /** The case leaves where he sees the breech, but far enough ahead that it never looks as big as a hand. */
  private shell(w: Own, A: Arms) {
    const cam = this.g.camera,
      at = A.mark('eject', this.near).sub(cam.position),
      R = _a.setFromMatrixColumn(cam.matrixWorld, 0),
      U = _c.setFromMatrixColumn(cam.matrixWorld, 1);
    at.multiplyScalar(0.8 / Math.max(0.1, at.length())).add(cam.position);
    this.s.war.fx.shell(
      at,
      V()
        .copy(R)
        /* thrown out by his hand it is slower than by the gas */ .multiplyScalar(A.view.cut.bolt ? 1.1 + Math.random() * 0.4 : 4.4 + Math.random())
        .addScaledVector(U, (A.view.cut.bolt ? 1.5 : 0.9) + Math.random() * 0.6)
        .add(this.P.velocity),
      w.gun.kind,
    );
  }
}
