// A push, a bump or a blast: his legs catch him with a step or two. The game moves him, the clip gives the hips and the knees, and every foot stays where it came down.
import * as THREE from 'three';
import type { Hero } from '../actors/player';
import type { Rig } from '../actors/rig';
import { holy } from '../city/holy';
import { SOLID } from '../core/physics';
import type { Game } from '../core/types';
import { aj } from './aj';
import { add, pack, type Move, type Pack } from './clips';

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
  smooth = (x: number) => ((x = Math.min(1, Math.max(0, x))), x * x * (3 - 2 * x)),
  UP = new THREE.Vector3(0, 1, 0),
  goal = new THREE.Vector3(),
  arm = new THREE.Vector3(),
  qa = new THREE.Quaternion(),
  qb = new THREE.Quaternion();
/** tools/characters/ajian/react.py: the push that its clips are made for dies away this fast, 1/s */ const DIE = 6,
  /** s a foot takes to its own place once it is over */ HOME = 0.24;

interface Foot {
  /** it stands at x, z and points to a, in the world */ on: boolean;
  x: number;
  z: number;
  a: number;
  /** how far it is from where the clip has it, in the world */ ox: number;
  oz: number;
  oa: number;
  /** the same when it was lifted, and the step it is on: from, to, in s of the clip */ fx: number;
  fz: number;
  fa: number;
  t0: number;
  t1: number;
  /** on its way home, 0 to 1; 2: it is there */ home: number;
}
export interface Play {
  /** how fast the clip runs; asked each picture */ rate?: (a: Act) => number;
  from?: number;
  fade?: number;
  fadeOut?: number;
  /** m/s in the world with which the game pushes him, dying away */ push?: { x: number; z: number };
  /** the clip ends here although it goes on, asked each picture */ ends?: (a: Act) => boolean;
  /** the clip waits for somebody: it is led to this moment, s */ at?: () => number;
}
/** A clip of theirs on a body whose feet must not slide. It lives in `rig.limp`, after the pose and before cloth and hair, and goes by itself. */
export class Act {
  t: number;
  private feet: Foot[];
  /** s since it began */ real = 0;
  /** the clip fades */ over = false;
  private px = 0;
  private pz = 0;
  private v = 0;
  done = false;
  constructor(
    readonly r: Rig,
    readonly m: Move,
    private o: Play = {},
  ) {
    this.t = o.from ?? 0;
    this.feet = [0, 1].map(() => ({ on: false, x: 0, z: 0, a: 0, ox: 0, oz: 0, oa: 0, fx: 0, fz: 0, fa: 0, t0: 0, t1: 0, home: 0 }));
    const old = of(r);
    if (old) this.feet = old.feet.map((f) => ({ ...f, on: true, home: 0 }));
    this.fresh = !old;
    /* led by `seek` it has next to no speed of its own */ void r.play(m.name, { from: this.t, speed: o.at ? 1e-4 : (o.rate?.(this) ?? 1), fade: o.fade ?? 0.1, fadeOut: o.fadeOut ?? 0.28, hold: !!o.at, /* in a fight every movement goes over into the next like this */ soft: r.fighting ? 0.18 : 0 });
    r.limp = this.step;
    acts.set(r, this);
  }
  private fresh: boolean;
  /** somebody else moves him now */ private taken = false;
  private get steps() {
    return this.m.steps as [number, number, number][];
  }
  /** asked once, when the clip no longer leads */ gone: (() => void) | null = null;
  /** the foot he stands on alone just now, 0 the left one; else -1 */ get stands() {
    const up = [0, 1].map((i) => this.steps.some(([j, u, w]) => j === i && this.t >= u && this.t < w));
    return up[0] === up[1] ? -1 : up[0] ? 1 : 0;
  }
  /** Lets the clip go; the feet still find home. */
  end(fade = 0.2) {
    if (this.over) return;
    this.over = true;
    this.r.let(this.m.name, fade);
  }
  /** Gone at once. */
  drop() {
    if (this.done) return;
    this.end(0.15);
    this.gone?.();
    this.gone = null;
    this.done = true;
    if (this.r.limp === this.step) this.r.limp = null;
    if (of(this.r) === this) acts.delete(this.r);
  }
  readonly step = (dt: number) => {
    const { r, o, m } = this,
      dur = (m.n - 1) / 30;
    if (this.done || dt <= 0) return;
    this.real += dt;
    if (!this.over) {
      if (o.at) r.seek(m.name, (this.t = o.at()));
      else {
        const k = o.rate?.(this) ?? 1;
        r.tempo(m.name, k);
        this.t += dt * k;
      }
      /* another movement has his body, or this one is at its end */ if (!r.playing(m.name) || Math.abs(r.time() - this.t) > 0.12) this.over = this.taken = true;
      else if (!o.at && (this.t > dur - (o.fadeOut ?? 0.28) || o.ends?.(this))) this.end(o.fadeOut);
    } else {
      this.t = Math.min(dur, this.t + dt);
      this.taken ||= r.whole;
    }
    this.tread(dt);
  };
  private tread(dt: number) {
    const { r, o, m } = this,
      k = r.key,
      mp = r.mp,
      P = r.root.position,
      S = r.root.scale.y || 1,
      h = r.heading ?? r.root.rotation.y,
      c = Math.cos(h),
      s = Math.sin(h),
      size = r.bs * S * r.tall,
      p = o.push,
      /* how fast he goes by himself, without the push */ left = Math.exp(-DIE * this.real),
      vx = (P.x - this.px) / dt - (p?.x ?? 0) * left,
      vz = (P.z - this.pz) / dt - (p?.z ?? 0) * left;
    this.v = this.fresh ? 0 : this.v + (Math.min(9, Math.hypot(vx, vz)) - this.v) * (1 - Math.exp(-20 * dt));
    this.px = P.x;
    this.pz = P.z;
    const walks = this.taken || ((!!p || this.over) && this.real > 0.15 && this.v > 0.7);
    if (walks && !this.over) this.end(0.22);
    /* in a fight his feet are looked after already (fight/feet.ts): the clip has the hips */ if (r.footing?.on) {
      for (const f of this.feet) Object.assign(f, { on: false, ox: 0, oz: 0, oa: 0, home: 0 });
      this.fresh = true;
      if (!this.over) return;
      this.gone?.();
      this.gone = null;
      if (!r.playing(m.name) && (this.out += dt) > (o.fadeOut ?? 0.28)) this.drop();
      return;
    }
    const T = r.stepping ? r.steps : null;
    let busy = false;
    this.feet.forEach((f, i) => {
      const b = i ? 'R' : 'L',
        a = k[`${b}_Foot`],
        t = k[`${b}_Toe0`],
        x = mp[t * 3],
        z = mp[t * 3 + 2],
        /* where the clip has it */ wx = P.x + (x * c + z * s) * S,
        wz = P.z + (z * c - x * s) * S,
        wa = wrap(h + Math.atan2(x - mp[a * 3], z - mp[a * 3 + 2])),
        q = this.over ? undefined : this.steps.find(([j, u, w]) => j === i && this.t >= u && this.t < w);
      let up = 0;
      if (this.fresh && !q) Object.assign(f, { on: true, x: wx, z: wz, a: wa });
      if (q) {
        if (f.on || f.t1 !== q[2]) Object.assign(f, { on: false, fx: f.on ? f.x - wx : f.ox, fz: f.on ? f.z - wz : f.oz, fa: f.on ? wrap(f.a - wa) : f.oa, t0: this.t, t1: q[2] });
        /* it comes down where the rest of the push will have him standing over it */ const u = smooth((this.t - f.t0) / Math.max(0.05, f.t1 - f.t0)),
          e = Math.exp(-DIE * q[2]),
          [gx, gz] = (m.far as [number, number] | undefined) ?? [0, 0],
          tx = p ? (p.x / DIE - (gx * c + gz * s) * size) * e : 0,
          tz = p ? (p.z / DIE - (gz * c - gx * s) * size) * e : 0;
        f.ox = f.fx + (tx - f.fx) * u;
        f.oz = f.fz + (tz - f.fz) * u;
        f.oa = f.fa * (1 - u);
        up = Math.min(0.09, 0.03 + 0.12 * Math.hypot(f.fx - tx, f.fz - tz)) * Math.sin(Math.PI * u);
      } else if (!this.over || (f.on && !f.home && (!walks || (!this.taken && this.out < 0.35 && T?.down[i])))) {
        if (!f.on) {
          Object.assign(f, { on: true, x: wx + f.ox, z: wz + f.oz, a: wrap(wa + f.oa) });
          r.onStep?.(i === 0);
        }
        f.ox = f.x - wx;
        f.oz = f.z - wz;
        f.oa = wrap(f.a - wa);
        /* no leg is that long */ const far = Math.hypot(f.ox, f.oz);
        if (far > 0.55 * size) f.on = false;
      } else if (walks || !f.home) {
        f.on = false;
        const e = Math.exp(-14 * dt);
        f.ox *= e;
        f.oz *= e;
        f.oa *= e;
      }
      /* he walks on from where he stands */ if (T && f.on && walks && !this.taken) r.stands(i, f.x, f.z);
      if (this.over && !walks) {
        if (f.home > 0 && f.home < 1) {
          f.home = Math.min(1, f.home + dt / HOME);
          const u = 1 - smooth(f.home);
          f.ox = f.fx * u;
          f.oz = f.fz * u;
          f.oa = f.fa * u;
          up = Math.min(0.07, 0.02 + 0.15 * Math.hypot(f.fx, f.fz)) * Math.sin(Math.PI * (1 - u));
          if (f.home >= 1) r.onStep?.(i === 0);
        }
      }
      busy ||= Math.hypot(f.ox, f.oz) > 0.004 || Math.abs(f.oa) > 0.01;
      if (Math.abs(f.ox) + Math.abs(f.oz) + Math.abs(f.oa) + up < 1e-4) return;
      qa.setFromAxisAngle(UP, f.oa);
      arm.fromArray(mp, t * 3).sub(goal.fromArray(mp, a * 3));
      goal.add(arm).sub(arm.applyQuaternion(qa));
      goal.x += (f.ox * c - f.oz * s) / S;
      goal.z += (f.ox * s + f.oz * c) / S;
      /* the clip lifts it too: the higher of the two */ goal.y += Math.max(0, up / S - Math.max(0, mp[t * 3 + 1] - r.ball * r.bs));
      r.solve(k[`${b}_Thigh`], k[`${b}_Calf`], a, goal);
      qa.multiply(qb.fromArray(r.mq, a * 4)).toArray(r.mq, a * 4);
      r.refk(a, -1);
    });
    /* his own steps look for a stand that fits these two feet */ if (T && !walks && this.feet.every((f) => f.on) && !this.steps.some((q) => q[2] > this.t)) {
      const l = r.bs * r.tall;
      if (!this.calm) T.reset(P.x / S, P.z / S, h);
      this.calm = true;
      const ct = Math.cos(T.turn),
        st = Math.sin(T.turn);
      T.stance = [k.L_Foot, k.R_Foot].flatMap((b) => {
        const x = mp[b * 3] / l - T.ox,
          z = mp[b * 3 + 2] / l - T.oz;
        return [x * ct - z * st, z * ct + x * st];
      });
    }
    this.fresh = false;
    if (!this.over) return;
    this.gone?.();
    this.gone = null;
    /* the clip is gone: one foot after the other goes to where he stands by himself */ const gone = !r.playing(m.name) && (this.out += dt) > (o.fadeOut ?? 0.28);
    if (gone && !walks && !this.feet.some((f) => f.home > 0 && f.home < 1)) {
      const [l, n] = this.feet,
        f = Math.hypot(l.ox, l.oz) > Math.hypot(n.ox, n.oz) ? l : n;
      if (!f.home && (Math.hypot(f.ox, f.oz) > 0.03 || Math.abs(f.oa) > 0.15)) Object.assign(f, { home: 1e-3, on: false, fx: f.ox, fz: f.oz, fa: f.oa });
      else if (gone) for (const q of this.feet) if (!q.home) q.home = 1e-3, q.on = false, q.fx = q.ox, q.fz = q.oz, q.fa = q.oa;
    }
    if (gone && !busy) this.drop();
  }
  private out = 0;
  /** the steps under the clip have begun anew, in a stand */ private calm = false;
}
const acts = new Map<Rig, Act>(),
  of = (r: Rig) => {
    const a = acts.get(r);
    return a && !a.done && r.limp === a.step ? a : undefined;
  };
/** What of theirs moves this body now. */ export const acting = of;
/** Their clip for these bones, in the library under its own name. */
export function ready(p: Pack, r: Rig, name: string) {
  if (!r.lib.clips.has(name)) add(p, r.lib, [name]);
  return p.moves.get(name)!;
}
/** How far his hips are turned while his fists are up: to the right, one foot ahead. */ const sidelong = new WeakMap<Rig['lib'], number>();
/** The same clip, turned as he stands in a fight. */
function squared(r: Rig, m: Move): Move {
  const { lib, key: k } = r,
    name = `${m.name}_fists`,
    a = turned(r);
  if (!lib.clips.has(name)) {
    const c = lib.clips.get(m.name)!,
      B = lib.names.length,
      q = c.q.slice(),
      p = c.p.slice(),
      top = new THREE.Quaternion(),
      b = k.Pelvis;
    for (let i = r.def.bones[b].parent; i >= 0; i = r.def.bones[i].parent) top.premultiply(qb.fromArray(q, i * 4));
    const by = top.clone().invert().multiply(qa.setFromAxisAngle(UP, a)).multiply(top);
    for (let f = 0; f < c.n; f++) {
      qb.fromArray(q, (f * B + b) * 4).premultiply(by).toArray(q, (f * B + b) * 4);
      const x = p[f * 3],
        z = p[f * 3 + 2];
      p[f * 3] = x * Math.cos(a) + z * Math.sin(a);
      p[f * 3 + 2] = z * Math.cos(a) - x * Math.sin(a);
    }
    lib.clips.set(name, { ...c, name, q, p });
  }
  const [x, z] = (m.far as [number, number] | undefined) ?? [0, 0];
  return { ...m, name, far: [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)] };
}
function turned(r: Rig) {
  let a = sidelong.get(r.lib);
  if (a === undefined) {
    a = r.tries(() => {
      r.poseAt(r.lib.get('b_ready'), 0);
      const l = r.key.L_Thigh * 3,
        n = r.key.R_Thigh * 3;
      return Math.atan2(r.mp[n + 2] - r.mp[l + 2], r.mp[l] - r.mp[n]);
    }, true);
    sidelong.set(r.lib, a);
  }
  return a;
}
/** Nobody else has his body, and he stands on his feet. */
export const idle = (r: Rig) => !(r.limp && !of(r)) && (!r.whole || !!of(r)) && r.crouch < 0.3 && r.kneel < 0.05 && r.hunker < 0.05;
type Who = { child?: boolean; turnTo?: number | null; speed?: number; yaw?: number; safe?: () => boolean; shove?(x: number, z: number): void; carry?: unknown };

export async function start(g: Game) {
  const p = await pack(g, 'react'),
    hero = () => g.player as unknown as Hero;
  /** She: no gun in her hands, nothing in her arms, both feet on the ground. */
  const can = (h: Hero) => h.ready && h.ground && !h.gun && !h.crouching && h.dodge <= 0 && !h.hop && !h.posing && !h.skid.on && !h.over.vault && !h.mount && !h.aboard && !h.striking;
  const react = (aj.react = (who, r, kind, dir, v) => {
    const q = who as Who,
      h = who === g.player ? hero() : null;
    /* nobody pushes a child, nor anybody on holy ground */ if (q.child || (!h && q.safe?.()) || !idle(r) || r.lod > 0 || (h ? !can(h) : !!q.carry)) return false;
    if (r.speed > 2.4) return !!aj.stumble?.(who, r, v);
    if (r.speed > 0.8) return false;
    const l = Math.hypot(dir.x, dir.z);
    if (l < 1e-4) return false;
    const size = r.bs * r.root.scale.y * r.tall,
      far = kind === 'bump' ? 0 : v / DIE / size,
      /* who is hit turns to the other one meanwhile */ fists = !!r.footing?.on,
      yaw = (!h && typeof q.turnTo === 'number' ? q.turnTo : (r.heading ?? r.root.rotation.y)) + (fists ? turned(r) : 0),
      a = Math.round((-wrap(Math.atan2(dir.x, dir.z) - yaw) * 4) / Math.PI) * 45,
      m = ready(p, r, `${far < 0.16 ? 'sway' : far < 0.43 ? 's' : far < 0.63 ? 'm' : 'l'}_${(a + 360) % 360}`);
    new Act(r, fists ? squared(r, m) : m, { push: far < 0.16 ? { x: 0, z: 0 } : { x: (dir.x / l) * v, z: (dir.z / l) * v }, fade: 0.17 });
    return true;
  });
  /** s he has waited so, and how far he is in the clip */ type Wait = { t: number; at: number; act: Act | null; up: boolean };
  const waiting = new WeakMap<Rig, Wait>();
  const knee = (aj.knee = (who, r, dt, waits) => {
    let w = waiting.get(r);
    if (!w) waiting.set(r, (w = { t: 0, at: 0, act: null, up: false }));
    const still = waits && r.speed < 0.1;
    if (!w.act) {
      w.t = still ? w.t + dt : 0;
      if (w.t < 4 || (who as Who).child || (who as Who).carry || r.lod > 0 || r.whole || r.limp || r.kneel > 0.05) return;
      const q: Wait = { t: 0, at: 0, act: null, up: false },
        m = ready(p, r, 'knee');
      waiting.set(r, q);
      q.act = new Act(r, m, { at: () => q.at, fade: 0.35, fadeOut: 0.3 });
      return;
    }
    const m = w.act.m,
      end = (m.n - 1) / 30;
    if (w.act.over) return void (w.act.done && waiting.delete(r));
    w.up ||= !still && w.at >= (m.low as number);
    /* he looks to one side and back for as long as it takes, and then stands up */ w.t += dt;
    const long = (m.up as number) - (m.low as number) - 0.05,
      s = w.t - (m.low as number);
    if (w.up) w.at = Math.min(end, Math.max(w.at, m.up as number) + dt);
    else w.at = s < 0 ? w.t : (m.low as number) + long - Math.abs(((s * 0.45) % (2 * long)) - long);
    if (w.at >= end - 0.02) w.act.end(0.3);
    else if (r.speed > 0.9) w.act.end(0.25);
  });
  /* a blast near by that did not hurt her throws her back a step too */ const off = g.on('combat:blast', (e) => {
    const h = hero(),
      { at, radius } = e as unknown as { at: THREE.Vector3; radius: number },
      x = h.position.x - at.x,
      z = h.position.z - at.z,
      d = Math.hypot(x, z),
      k = 1 - d / (radius * 2.5);
    /* whom it hurts is pushed by the fight itself */ if (k <= 0 || d < radius + 0.3 || holy(g, h.position) || !h.rig || h.staggered || !can(h) || !idle(h.rig) || h.real > 0.8) return;
    /* a wall between keeps it off her */ const from = at.clone().setY(at.y + 0.3),
      to = h.position.clone().setY(h.position.y + 1.2).sub(from),
      l = to.length();
    if (g.physics.raycast(from, to.divideScalar(l), l - 0.35, SOLID)) return;
    const v = 1.6 + 2 * k;
    h.shove((x / d) * v, (z / d) * v, 0.25);
    /* chest and head are thrown with it */ const c = Math.cos(h.yaw),
      s = Math.sin(h.yaw);
    h.rig.jolt.hit((x * c - z * s) / d, (x * s + z * c) / d, 0.8 + 0.6 * k, 'head');
  });
  return () => {
    off();
    if (aj.react === react) delete aj.react;
    if (aj.knee === knee) delete aj.knee;
    for (const a of [...acts.values()]) a.drop();
  };
}
