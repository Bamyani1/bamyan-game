/** In a lake: he wades, swims, treads water and climbs out. The hero moves by this while the water carries him (player.ts); world/amir/edge.ts says when a lake is open to him. */
import * as THREE from 'three';
import { G, RAPIER, SOLID, groups } from '../core/physics';
import type { Hero } from './player';
import type { Rig } from './rig';
import { SOAKED } from './jan';
import { clips } from './skid';
import { HH, R } from './over';
import { Sunk } from './sunk';

const PARTS = ['swim_idle', 'swim_go'],
  /** metres of water over his soles: from here on he swims, he stands again, and so deep he hangs in it */ IN = 1.36,
  OUT = 1.2,
  HANGS = 1.46,
  /** the clip lies this far over his soles; so much higher he is drawn then */ LIFT = 0.38,
  /** his head is higher than his feet, radians */ LEAN = 0.12,
  /** m/s */ EASY = 1.15,
  FAST = 1.85,
  /** seconds from upright to lying */ LIE = 0.6,
  /** where in a stroke the legs kick and the arms pull, 0..1 */ KICK = 0.06,
  PULL = 0.52,
  DRY = 110;
const THINGS = SOLID | G.PROP | G.VEHICLE | G.FACE,
  _v = new THREE.Vector3(),
  _w = new THREE.Vector3(),
  clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  smooth = (x: number) => x * x * (3 - 2 * x),
  wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Puts the clips of tools/characters/swim.py into the library. */
export const swims = (r: Rig) => clips(r.lib, 'swim.bin', PARTS, [0, 1]);

export class Swim {
  on = false;
  /** the lake is open to him */ may = false;
  /** metres of water over his soles */ deep = 0;
  /** the last place where he stood on the shore: whoever is with him waits there */ readonly ashore = new THREE.Vector3();
  /** `ashore` belongs to this place */ private dry = false;
  /** 0 upright, 1 lying */ private k = 0;
  private high = 0;
  private level = 0;
  private v = 0;
  private vy = 0;
  private turn = 0;
  private go = false;
  private fast = false;
  private spent = false;
  /** seconds that something has been in his way */ private stuck = 0;
  private stroke = 0;
  private soaked = 0;
  private drip = 0;
  private ring = 0;
  private sunk: Sunk | null = null;
  constructor(private h: Hero) {}
  /** how fast he wades, m/s */ get pace() {
    return 1.7 - 0.95 * clamp((this.deep - 0.4) / 0.8);
  }
  /** what the water leaves of a fall */ get soft() {
    return clamp(1 - this.deep * 0.7, 0.15);
  }
  get lift() {
    return LIFT * smooth(this.k);
  }
  /** The view looks down on a swimmer, metres higher than on a man who stands. */ get above() {
    return this.high;
  }
  get lean() {
    return -LEAN * smooth(this.k) * (this.fast ? 0.6 : 1);
  }
  /** Where those who are with him look for him. */ get stays() {
    return this.dry && (this.on || (this.deep > 0.9 && !this.h.riding)) ? this.ashore : this.h.position;
  }
  private measure() {
    const h = this.h,
      w = h.g.world,
      was = this.deep,
      y = w.atLakes && !w.frozen ? (w.lakeLevel?.(h.p.x, h.p.z) ?? null) : null;
    /* the drawn edge of a lake lies up to a metre before a quay */ if (y !== null) this.level = y;
    this.deep = y === null && !this.on ? 0 : Math.max(0, this.level - h.p.y);
    if (!this.on && h.ground && this.deep < 0.35) {
      this.ashore.copy(h.p);
      this.dry = true;
    }
    if (!this.on && !h.ground && was < 0.25 && this.deep >= 0.25 && h.vy < -2.5) this.splash(-h.vy);
  }
  /** One step of the body; true while the water carries him. */
  fixed(dt: number) {
    const h = this.h;
    this.measure();
    if (!this.on) {
      if (!this.may || this.deep < IN || h.state === 'dead') return false;
      this.begin();
    }
    const m = h.busy || h.stun > 0 || h.down > 0 || h.state === 'dead' ? 0 : h.wish.m,
      off = m > 0.05 ? wrap(Math.atan2(h.wish.x, h.wish.z) - h.yaw) : 0,
      e = (k: number) => 1 - Math.exp(-k * dt);
    this.turn += (clamp(off * 2.6, -2, 2) - this.turn) * e(6);
    h.yaw += this.turn * dt;
    /* each stroke pushes him, between two he glides */ const beat = this.k > 0.5 ? 1 + 0.3 * Math.cos((this.stroke - 0.2) * 2 * Math.PI) : 1,
      want = m * (this.fast ? FAST : EASY) * Math.max(0, Math.cos(off)) * beat * this.room(m);
    this.v += (want - this.v) * e(want > this.v ? 1.9 : 1.2);
    const to = this.level - HANGS + 3 * (1 - h.root.scale.y) /* measured: so her mouth is over the water like his */ + 0.025 * Math.sin(h.g.time * 1.5);
    /* from far below he comes up faster */ this.vy += (clamp(to - h.p.y, -0.8, Math.max(0.8, to - h.p.y - 2.5)) * 9 - this.vy * 5.2) * dt;
    const px = h.p.x,
      py = h.p.y,
      pz = h.p.z;
    _v.set(Math.sin(h.yaw) * this.v * dt, this.vy * dt, Math.cos(h.yaw) * this.v * dt);
    this.boats(_v);
    h.kcc.disableSnapToGround();
    h.kcc.computeColliderMovement(h.col, _v, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, groups(G.PLAYER, THINGS));
    const o = h.kcc.computedMovement(),
      stands = h.kcc.computedGrounded();
    h.p.x += o.x;
    h.p.y += o.y;
    h.p.z += o.z;
    const moved = Math.hypot(o.x, o.z) / dt;
    this.stuck = m > 0.3 && moved < 0.25 && Math.abs(off) < 0.6 ? this.stuck + dt : 0;
    this.v = Math.min(this.v, moved + 0.4);
    if (Math.abs(o.y) < Math.abs(_v.y) * 0.3) this.vy *= 0.5;
    h.velocity.set((h.p.x - px) / dt, (h.p.y - py) / dt, (h.p.z - pz) / dt);
    h.real += (moved - h.real) * 0.35;
    h.s = this.v;
    h.mx = h.velocity.x;
    h.mz = h.velocity.z;
    h.ground = true;
    h.vy = h.over.air = h.over.fallV = 0;
    h.body.setNextKinematicTranslation({ x: h.p.x, y: h.p.y + HH + R, z: h.p.z });
    if (stands && this.level - h.p.y < OUT) this.end();
    return true;
  }
  /** How much of his pace is left before a wall: his arms reach farther than his chest. */
  private room(m: number) {
    if (m < 0.05 || this.k < 0.3) return 1;
    const h = this.h,
      t = h.g.physics.raycast(_w.set(h.p.x, this.level - 0.12, h.p.z), _v.set(Math.sin(h.yaw), 0, Math.cos(h.yaw)), 1.5, THINGS);
    return t ? clamp((t.dist - 0.5) / 0.8, 0.12) : 1;
  }
  /** Swan boats have no solid: he keeps beside them. */
  private boats(v: THREE.Vector3) {
    const S = this.h.g.world.swans,
      p = this.h.p;
    if (!S) return;
    for (let i = 0; i < S.count; i++) {
      const b = S.at(i),
        dx = p.x - b.x,
        dz = p.z - b.z;
      if (Math.abs(dx) > 2.2 || Math.abs(dz) > 2.2) continue;
      const s = Math.sin(b.yaw),
        c = Math.cos(b.yaw),
        x = dx * c - dz * s,
        z = dx * s + dz * c,
        l = Math.hypot(x / 1.2, z / 1.9);
      if (l >= 1 || l < 1e-3) continue;
      const out = Math.min(0.03, (1 - l) * 0.5);
      v.x += ((x * c + z * s) / (l * 1.5)) * out;
      v.z += ((z * c - x * s) / (l * 1.5)) * out;
    }
  }
  private begin() {
    const h = this.h,
      r = h.rig;
    this.on = true;
    this.vy = h.ground ? 0 : h.vy;
    this.v = Math.min(EASY, h.real);
    this.turn = this.stuck = 0;
    this.go = this.fast = false;
    h.endAttack();
    h.unlead();
    h.skid.end(r, null);
    if (h.over.hang && r) h.over.hang.free(r);
    h.over.hang = null;
    h.crouching = false;
    h.dodge = h.slope = 0;
    if (h.sitting) h.unseat();
    r?.stop(false, 0.3);
    void r?.play('swim_idle', { loop: true, fade: 0.4 });
  }
  /** `climbs`: over an edge, and that has his body now. */
  end(climbs = false) {
    if (!this.on) return;
    const h = this.h;
    this.on = this.go = this.fast = false;
    for (const n of PARTS) h.rig?.let(n, climbs ? 0.2 : 0.5);
    h.vy = 0;
    h.s = Math.min(this.v, 0.7);
    if (!climbs) h.g.audio.play('swim', { pos: h.position, vol: 0.7 });
  }
  /** He has been put somewhere else. */
  reset() {
    this.end(true);
    this.dry = false;
    this.deep = 0;
  }
  /** Shift swims faster, Space climbs out over a low edge; he does so by himself when he swims against it. */
  keys(dt: number, free: boolean) {
    const h = this.h,
      I = h.g.input;
    if (h.stamina > 25) this.spent = false;
    this.fast = free && I.down('ShiftLeft') && h.wish.m > 0.4 && !this.spent;
    if (this.fast) {
      h.stamina = Math.max(0, h.stamina - 6 * dt);
      h.rest = 0;
      if (h.stamina <= 0) this.spent = true;
    }
    if (!free || !(I.pressed('Space') || this.stuck > 0.45)) return;
    this.stuck = 0;
    if (h.over.fromWater()) this.end(true);
  }
  /** One picture: the clips, what is seen and heard of the water, wet clothes. */
  show(dt: number, r: Rig) {
    const h = this.h,
      g = h.g,
      W = g.world.wash,
      go = this.on && h.wish.m > 0.1 && (this.v > 0.25 || this.go) && this.vy > -2;
    if (go !== this.go) {
      this.go = go;
      /* out of the stand his legs are drawn up already, and the first thing is a kick */ if (this.on)
        void r.play(go ? 'swim_go' : 'swim_idle', { loop: true, fade: LIE, from: go ? 0.95 : 0 });
    }
    this.k = clamp(this.k + (go ? dt : -dt) / LIE);
    this.high += ((this.on ? 0.85 : 0) - this.high) * (1 - Math.exp(-2.5 * dt));
    this.soaked = Math.max(this.soaked - dt / DRY, this.on ? 1 : clamp(this.deep / 1.3));
    SOAKED.value = this.soaked;
    if (W && this.sunk?.rig !== r) this.sunk = new Sunk(r);
    this.sunk?.show(this.level, this.deep);
    if (!this.on) this.wades(dt, r);
    else if (go) {
      const was = this.stroke;
      r.tempo('swim_go', 0.72 + 0.26 * this.v);
      this.stroke = ((r.time() / r.lib.get('swim_go').dur) % 1 + 1) % 1;
      const past = (t: number) => (was < t && this.stroke >= t) || (was > this.stroke && (this.stroke >= t || was < t));
      if (past(KICK)) {
        W?.foam(r.bone('L_Foot', _v).lerp(r.bone('R_Foot', _w), 0.5), this.level, 0.5 + 0.3 * this.v);
        if (this.fast) W?.drops(_v.setY(this.level), 7, 1.3);
        g.audio.play('swim', { pos: h.position, vol: 0.35 + 0.2 * this.v });
      }
      if (past(PULL)) {
        for (const b of ['L_Hand', 'R_Hand'] as const) W?.ring(r.bone(b, _v), this.level, 0.12, 0.7, 0.8);
        W?.ring(r.bone('Head', _v), this.level, 0.25, 1.1, 1);
        g.audio.play('swim', { pos: h.position, vol: 0.25 + 0.15 * this.v });
      }
    } else if ((this.ring -= dt) < 0) {
      this.ring = 0.75 + 0.5 * Math.random();
      W?.ring(r.bone('Head', _v), this.level, 0.2, 0.55, 0.75);
      if (Math.random() < 0.5) g.audio.play('swim', { pos: h.position, vol: 0.18 });
    }
  }
  /** Rings round his legs in the shallows; later the water runs out of his clothes. */
  private wades(dt: number, r: Rig) {
    const W = this.h.g.world.wash;
    if (this.deep > 0.12 && this.h.real > 0.3) {
      if ((this.ring -= dt * this.h.real) < 0) {
        this.ring = 0.45;
        W?.ring(this.h.position, this.level, 0.15, 0.8, clamp(0.4 + this.deep));
      }
    } else if (this.soaked > 0.75 && this.deep < 0.12 && !this.h.riding && (this.drip -= dt) < 0) {
      this.drip = 0.07 + (1 - this.soaked) * 0.9;
      const b = (['L_Hand', 'R_Hand', 'Spine2', 'L_Calf', 'R_Calf'] as const)[(Math.random() * 5) | 0];
      W?.drops(r.bone(b, _v), 1, 0.15);
    }
  }
  private splash(v: number) {
    const h = this.h,
      W = h.g.world.wash,
      k = clamp(v / 9, 0.25);
    _v.copy(h.p).setY(this.level);
    W?.drops(_v, Math.round(50 * k), 1.6 + 3 * k);
    W?.foam(_v, this.level, 0.8 + k);
    for (let i = 0; i < 3; i++) W?.ring(_v, this.level, 0.2 + 0.25 * i, 1.6, 1);
    h.g.audio.play('plunge', { pos: _v, vol: 0.4 + 0.6 * k });
  }
}
