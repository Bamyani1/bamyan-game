import * as THREE from 'three';
import { next } from '../../core/next';
import { G, SOLID } from '../../core/physics';
import type { Vehicle } from '../../core/types';
import { combat } from '../../combat';
import { PACE } from '../../combat/view/link';
import { ball, Thing } from '../../combat/thing';
import type { Run } from '../run';
import { FAN, TONES, type Glow } from './glow';
import { flat, V, wrap } from './noise';
import { battery, searchlight } from './props';
import { DO } from './missions/02_latif/words';
import type { Pair } from '../../core/read';
type V3 = THREE.Vector3;
/** Half the width of the beam, and how far it shows a man. */
export const HALF = 0.2,
  REACH = 44;
const PAINT = 0x5d5646,
  u0 = V(),
  u1 = V();
export interface Site {
  id: string;
  name: Pair;
  x: number;
  z: number;
  /** the pickup stands like this */ yaw: number;
  /** where the light looks, how far it swings to each side, and how long one swing there and back takes */ base: number;
  swing: number;
  round: number;
  /** metres, `REACH` if not said */ reach?: number;
  /** metres round it that stay dark: it stands back from an edge */ near?: number;
  /** so many seconds it rests at the side `base - swing` in every round: the moment to go */ away?: number;
}
/** A searchlight on the bed of a pickup. It swings to and fro. Whoever stands in it is found at once, who lies low and does not move only slowly, and who is behind something not at all. */
export class Light {
  o = searchlight();
  private head: THREE.Object3D;
  car: Vehicle;
  box = battery();
  wire = V();
  cut = false;
  /** 0..1: how nearly it has found him */ ear = 0;
  yaw: number;
  private t = Math.random() * 6;
  private rest = 0;
  private aim: V3 | null = null;
  private aimT = 0;
  pos = V();
  lens = V();
  /** he is in the beam, whether it sees him or not */ inside = false;
  /** and nothing stands in between */ lit = false;
  private eyeT = Math.random() * 0.1;
  private clear = false;
  private pitch = 0.1;
  private last = 0;
  constructor(
    private s: Lights,
    public p: Site,
    cut = false,
  ) {
    const m = s.m,
      g = m.g;
    this.yaw = p.base;
    this.head = this.o.getObjectByName('head')!;
    const y = g.world.floorAt(p.x, p.z);
    this.car = m.car(p.id, 'hilux', { x: p.x, y, z: p.z, yaw: p.yaw }, { color: PAINT, locked: true, health: 400 });
    this.car.cargo.add(this.o);
    g.engine.adopt(this.o);
    this.pos.set(p.x, y, p.z);
    const L = 3.15,
      X = p.x - Math.sin(p.yaw) * L,
      Z = p.z - Math.cos(p.yaw) * L;
    this.wire.set(X, g.world.floorAt(X, Z, y + 0.6), Z);
    this.box.position.copy(this.wire);
    this.box.rotation.y = p.yaw + Math.PI;
    g.scene.add(this.box);
    g.engine.adopt(this.box);
    this.cut = cut;
    if (cut) this.pitch = 0.62;
    g.interact.add({
      id: 'wire-' + p.id,
      pos: this.wire,
      r: 1.9,
      label: DO.cable,
      priority: 5,
      enabled: () => !this.cut && !s.busy && !s.over && g.player.state === 'foot',
      run: () => void this.snip(),
    });
    if (!cut) g.ui.mark({ id: p.id, pos: () => this.head0(), kind: 'enemy', facing: () => this.yaw, sight: (p.reach ?? REACH) * 0.7, near: 70, label: p.name });
    m.after(
      combat(g).fighters.add(
        new Thing(p.id, this.lens, 'glass', { whole: () => !this.cut, reach: (from, dir) => ball(from, dir, this.lens, 0.3), hit: (b) => this.hit(b.at) }),
      ),
    );
    m.after(() => {
      this.o.removeFromParent();
      this.box.removeFromParent();
      g.interact.remove('wire-' + p.id);
      g.ui.unmark(p.id);
    });
  }
  private top = V();
  private head0() {
    return this.top.copy(this.pos).setY(this.pos.y + 2.4);
  }
  private async snip() {
    const s = this.s,
      m = s.m,
      g = m.g,
      P = g.player;
    s.busy = true;
    P.setControl(false);
    void P.play('pickup', { speed: 0.6 });
    g.audio.play('wire_cut', { pos: this.wire });
    let t = 0;
    try {
      await m.until((dt) => (t += dt) > 0.95 || P.state === 'dead');
    } finally {
      s.busy = false;
      P.setControl(true);
    }
    if (P.state === 'dead') return;
    void P.play(null);
    this.silence();
    s.onCut(this, false);
  }
  silence() {
    this.cut = true;
    this.ear = 0;
    this.inside = this.lit = false;
    this.s.m.g.ui.unmark(this.p.id);
  }
  /** It turns to a place, whether he was there or only a stone. */
  turn(p: V3, secs = 7) {
    if (this.cut) return;
    this.aim = p.clone();
    this.aimT = secs;
  }
  /** A bullet in the glass. */
  hit(at: V3) {
    this.s.m.g.audio.play('power_off', { pos: at, vol: 0.6 });
    this.silence();
    this.s.onCut(this, true);
    return 'hurt' as const;
  }
  /** Seconds until the beam comes over him if he stays, or null when it does not within two. His friend tells him. */
  get soon() {
    if (this.cut || this.inside || !this.clear || this.dist > this.full) return null;
    const w = this.off * Math.sign(this.last || 1);
    if (w <= 0) return null;
    const t = (w - HALF) / Math.max(0.02, Math.abs(this.last));
    return t < 3 ? t : null;
  }
  /** Where it looks at a time of its own clock when nothing disturbs it. */
  private at(t: number) {
    const { base, swing, round, away = 0 } = this.p,
      k = t % (round + away),
      far = round * 0.75;
    return base + Math.sin(((k < far ? k : Math.max(far, k - away)) * Math.PI * 2) / round) * swing;
  }
  /** Can he go from `a` to `b` without the beam coming over him, when he starts in `late` seconds and goes `v` metres a second? */
  open(a: { x: number; z: number }, b: { x: number; z: number }, v: number, late: number) {
    if (this.cut) return true;
    if (this.aimT > 0) return false;
    const T = flat(a, b) / v;
    for (let s = 0; s <= T; s += 0.25) {
      const k = s / T,
        w = Math.atan2(a.x + (b.x - a.x) * k - this.pos.x, a.z + (b.z - a.z) * k - this.pos.z);
      if (Math.abs(wrap(w - this.at(this.t + late + s))) < HALF + 0.05) return false;
    }
    return true;
  }
  /** "Now, go": the beam does not come over him from `a` to `b`, whether he runs or creeps, at once or after a thought of up to `late` seconds and a little more. */
  now(a: { x: number; z: number }, b: { x: number; z: number }, late = 4.5) {
    if (this.cut) return true;
    /* it has just looked elsewhere and is not back in its swing */ if (Math.abs(wrap(this.yaw - this.at(this.t))) > 0.1) return false;
    const low = next.on ? PACE.crouch : 1.25,
      run = next.on ? PACE.run : 3.6;
    return [0, late, late + 1.5].every((s) => this.open(a, b, low, s)) && [0, 1.5].every((s) => this.open(a, b, run, s));
  }
  private off = 0;
  private dist = 99;
  /** turned down to a place it shows only what is there: who throws a stone short of himself is not lit by it */ private reach = REACH;
  get full() {
    return this.p.reach ?? REACH;
  }
  /** Is somebody there in the beam? A wall between them is asked for by whoever wants to know. */
  shines(p: { x: number; z: number }) {
    const l = flat(p, this.pos);
    return !this.cut && l < this.reach && l > 2.2 && Math.abs(wrap(Math.atan2(p.x - this.pos.x, p.z - this.pos.z) - this.yaw)) < HALF;
  }
  update(dt: number) {
    const g = this.s.m.g,
      P = g.player;
    this.rest -= dt;
    if (this.cut) {
      this.pitch += (0.62 - this.pitch) * Math.min(1, dt * 3);
      this.head.rotation.x = this.pitch;
      this.inside = this.lit = false;
      return;
    }
    this.t += dt;
    this.aimT -= dt;
    const want = this.aimT > 0 && this.aim ? Math.atan2(this.aim.x - this.pos.x, this.aim.z - this.pos.z) : this.at(this.t),
      d = wrap(want - this.yaw),
      top = (this.aimT > 0 ? 0.95 : 0.45) * dt,
      w = Math.max(-top, Math.min(top, d));
    this.last = w / dt;
    this.yaw = wrap(this.yaw + w);
    this.head.rotation.y = this.yaw - this.car.yaw;
    const far = this.aimT > 0 && this.aim ? flat(this.aim, this.pos) : 26,
      R = this.aimT > 0 ? Math.max(14, Math.min(this.full, far + 7)) : this.full;
    this.reach += Math.max(-26 * dt, Math.min(26 * dt, R - this.reach));
    this.pitch += (Math.atan2(2.2, Math.max(5, far)) - this.pitch) * Math.min(1, dt * 3);
    this.head.rotation.x = this.pitch;
    this.head.getWorldPosition(this.lens);
    this.lens.x += Math.sin(this.yaw) * 0.24;
    this.lens.z += Math.cos(this.yaw) * 0.24;
    const l = (this.dist = flat(P.position, this.pos));
    this.off = wrap(Math.atan2(P.position.x - this.pos.x, P.position.z - this.pos.z) - this.yaw);
    this.inside = P.state !== 'dead' && Math.abs(this.off) < HALF && l < this.reach && l > 2.2;
    if ((this.eyeT -= dt) <= 0) {
      this.eyeT = 0.1;
      this.clear = false;
      if (l < Math.max(REACH, this.full) + 4 && Math.abs(this.off) < 0.9) {
        u0.copy(P.position);
        u0.y += P.crouching ? 0.7 : 1.35;
        u1.subVectors(u0, this.lens);
        const L = u1.length();
        u1.divideScalar(L || 1);
        u0.copy(this.lens).addScaledVector(u1, 0.3);
        this.clear = !g.physics.raycast(u0, u1, Math.max(0.1, L - 0.6), SOLID | G.PROP | G.VEHICLE, this.car.body);
      }
    }
    this.lit = this.inside && this.clear;
    const v = Math.hypot(P.velocity.x, P.velocity.z),
      slow = (P.crouching ? (v < 0.3 ? 1.9 : 1.2) : v < 0.3 ? 1.1 : 0.75) * (l < 14 ? 0.6 : 1 + (l - 14) / 25);
    this.ear = Math.max(0, Math.min(1, this.ear + (this.lit ? dt / slow : -dt * 0.4)));
    if (this.lit && this.ear > 0.5) this.turn(P.position, 3.5);
    if (this.ear >= 1 && this.rest <= 0) {
      this.rest = 5;
      this.ear = 0.55;
      this.s.found(this, P.position);
    }
  }
  private stop = new Float32Array(FAN + 1);
  /** How far each ray gets along the ground before a wall stands in it. */
  private walls(half: number) {
    const g = this.s.m.g;
    for (let i = 0; i <= FAN; i++) {
      const a = this.yaw + ((i / FAN) * 2 - 1) * half;
      u0.set(this.pos.x + Math.sin(a) * this.reach, 0, this.pos.z + Math.cos(a) * this.reach);
      u0.y = g.world.heightAt(u0.x, u0.z) + 0.4;
      u1.subVectors(u0, this.lens);
      const L = u1.length();
      const h = g.physics.raycast(this.lens, u1.divideScalar(L), L, G.STATIC, this.car.body);
      this.stop[i] = Math.max(0, (h ? h.dist : L) - (this.p.near ?? 0));
    }
    return this.stop;
  }
  draw(l: Glow, far: number) {
    if (this.cut || far > 170) return;
    const k = Math.min(1, (170 - far) / 40),
      hot = this.ear > 0.05 && this.lit,
      t = hot ? TONES.found : TONES.beam;
    const d = this.p.near ?? 0,
      r = this.reach - d;
    l.field(
      this.pos.x + Math.sin(this.yaw) * d,
      this.pos.z + Math.cos(this.yaw) * d,
      this.yaw,
      (HALF * this.reach) / r,
      r,
      t,
      k * 0.34,
      true,
      this.walls(HALF),
    );
    l.cone(this.lens, this.yaw, this.pitch * 0.5, 17, HALF, t, k * 0.075);
    /* it shines at him who stands before it; from behind there is hardly a glow */ const c = l.eye,
      x = c.x - this.lens.x,
      z = c.z - this.lens.z,
      f = Math.max(0, (x * Math.sin(this.yaw) + z * Math.cos(this.yaw)) / (Math.hypot(x, c.y - this.lens.y, z) || 1));
    l.lamp(this.lens, 0.3, TONES.beam, 1.5 * k);
    l.lamp(this.lens, 1.1, TONES.beam, (0.03 + 0.27 * f) * k);
  }
}
export class Lights {
  list: Light[] = [];
  busy = false;
  /** the fight is on: nobody has time for cables */ over = false;
  onCut: (h: Light, shot: boolean) => void = () => {};
  onFound: (h: Light, p: V3, twice: boolean) => void = () => {};
  /** they burn, but whom they show is not seen yet */ blind = false;
  private last = -99;
  constructor(public m: Run) {
    const s = m.g.world.shines,
      f = (p: V3, from: V3) => {
        if (this.blind) return 0;
        /* for him it is known already */ if (p === m.g.player.position) {
          from.copy(p).y += 1.3;
          return +this.lit;
        }
        const h = this.list.find((q) => q.shines(p));
        if (h) from.copy(h.lens);
        return +!!h;
      };
    s.add(f);
    m.after(() => s.delete(f));
  }
  add(p: Site, cut = false) {
    const h = new Light(this, p, cut);
    this.list.push(h);
    return h;
  }
  get live() {
    return this.list.filter((h) => !h.cut);
  }
  /** Found once, somebody comes to look. Found twice in a short time, they know the place. */
  found(h: Light, p: V3) {
    const t = this.m.g.time,
      twice = t - this.last < 22;
    this.last = t;
    h.turn(p);
    this.onFound(h, p.clone(), twice);
  }
  /** Something that all of them near enough turn to. `ahead`: not if it lies behind them, they would sweep over him on the way. */
  turn(p: V3, r: number, secs = 7, ahead = false) {
    let n = 0;
    for (const h of this.live)
      if (flat(h.pos, p) < r && (!ahead || Math.cos(Math.atan2(p.x - h.pos.x, p.z - h.pos.z) - h.p.base) > 0)) {
        h.turn(p, secs);
        n++;
      }
    return n;
  }
  update(dt: number) {
    for (const h of this.list) h.update(dt);
  }
  /** The light that has nearly found him. */
  get ear() {
    let b: Light | null = null;
    for (const h of this.list) if (h.ear > 0.02 && (!b || h.ear > b.ear)) b = h;
    return b;
  }
  /** Is one of them on him? */
  get lit() {
    return this.list.some((h) => h.lit);
  }
  /** One stands over him, but something is in between. */
  get covered() {
    return this.list.some((h) => h.inside && !h.lit);
  }
  draw(l: Glow) {
    const c = this.m.g.camera.position;
    for (const h of this.list) h.draw(l, flat(h.pos, c));
  }
}
