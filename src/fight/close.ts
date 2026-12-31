/** Close combat where men carry guns. Fists and feet count against soldiers (through Fighter.take, never as a crime); F is a kick with the gun in his hands; a soldier kicks whoever stands in his face; a man who is sent back against a wall or a table stays there, dazed; and one who has not noticed him can be taken down from behind. */
import * as THREE from 'three';
import type { Person } from '../actors/person';
import { Hero } from '../actors/player';
import type { Rig } from '../actors/rig';
import { shared, strikeTime, type FighterNpc } from '../actors/shared';
import { combat, type War } from '../combat';
import { bodies } from '../combat/bodies';
import { minds } from '../combat/mind';
import type { Man } from '../combat/soldier';
import type { Soldier } from '../combat/types';
import { G, SOLID } from '../core/physics';
import type { Pair } from '../core/read';
import type { Game, Npc, PlayerApi, V3 } from '../core/types';
import { moves } from './clips';

declare module '../core/types' {
  interface Events {
    /** A fist or a foot has landed: on a soldier, or a soldier's on the player. */ 'fight:blow': {
      at: V3;
      who: Npc | PlayerApi;
      by: Npc | PlayerApi;
      kind: 'fist' | 'kick';
      heavy: boolean;
      got: 'hit' | 'block' | 'parry' | 'down';
    };
    /** Somebody is thrown against a wall, or back over something as high as his hips (`low`). */ 'fight:slam': {
      at: V3;
      normal: V3;
      who: Npc | PlayerApi;
      low: boolean;
    };
    /** A man who has not noticed him is taken from behind. */ 'fight:grab': { who: Npc };
  }
}
/** The clip of each move, in one place. tools/characters/blows.py records more (b_kick_push_l, b_kick_push_r, b_kick_front); a name the body does not know falls back to 'kick'. */
export const CLIPS = { /** the player's kick with the gun in his hands */ boot: 'kick', /** a soldier's kick at arm's length */ kick: 'kick' };
/** What the grab from behind is called on the screen. */ export const GRAB: Pair = ['Knock him out', 'به زمینش بزن'];
/** m: a soldier kicks whoever stands this near; a wall this far behind a man stops him; so far a kick with the gun sends a man; from his middle to his back */ const ARM = 1.5,
  WALL = 1.3,
  BACK = 2.4,
  GIRTH = 0.3;
/** m: one who may not shoot steps in from this far, and is ready again after so many s (and up to one more) */ const LUNGE = 2,
  AGAIN = 1.1;
/** Health that a soldier's kick takes, and the player's with the gun in his hands. */ const KICK = 10,
  BOOT = 16;
/** m: from so far behind a man he can be taken. Within 1.6 m a man feels somebody at his back and is sure of it in under a second (mind/senses.ts): the offer begins a step before that. */ const REACH = 1.85,
  KEEP = 0.95;

export interface Landing {
  damage: number;
  heavy: boolean;
  by: 'kick' | 1 | -1;
  /** the fist or the foot, world */ at: V3;
  /** with the gun in his hands */ boot: boolean;
}
export interface Boot {
  clip: string;
  /** s into the clip when the foot is there */ hit: number;
  /** how far from the other man he stands then */ off: number;
  limb: 'L_Hand' | 'R_Hand' | 'L_Foot' | 'R_Foot';
  damage: number;
}
/** What the player's body asks of this part (Hero.close). */
export interface Closer {
  /** One with a gun who is in the fight: the fists lock on him as on one who fights with his own. */ foe(n: FighterNpc): boolean;
  /** A blow of the player's has landed on him. True: dealt with here; false: his own struck() does the rest. */ blow(n: FighterNpc, b: Landing): boolean;
  boot(r: Rig, t?: FighterNpc): Boot;
  /** A heavy blow has landed on the player. True: a wall is behind him, he is thrown against it and not onto his back. */ took(h: Hero, from: V3): boolean;
}
interface Wall {
  dist: number;
  at: V3;
  n: V3;
  low: boolean;
}
interface Slam {
  who: Person | Hero;
  man: Man | null;
  dx: number;
  dz: number;
  w: Wall;
  t: number;
  /** s since he met it; -1 before */ met: number;
  daze: number;
  folded: boolean;
  stopped: boolean;
}
interface Kick {
  m: Man;
  /** the blow before it doesn't stop it */ firm: boolean;
  clip: string;
  t: number;
  hit: number;
  end: number;
  off: number;
  done: boolean;
  swung: boolean;
  room: boolean;
  /** turned aside: until then he stands open */ open: number;
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  _a = V(),
  _b = V(),
  _d = V(),
  NONE = V(0, -1e6, 0),
  { sin, cos, abs, min, max, hypot, atan2 } = Math;
const wrap = (w: number) => atan2(sin(w), cos(w)),
  SMALL = /^(boy|girl|woman|elder)/;
const timing = (r: Rig, want: string) => {
  const clip = r.lib.clips.has(want) ? want : 'kick',
    m = moves.get(clip);
  return m
    ? { clip, hit: m.hit, off: max(0.9, min(1.3, m.reach || 1.1)), limb: m.limb ?? ('L_Foot' as const) }
    : { clip, hit: strikeTime(r, clip), off: 1.1, limb: 'L_Foot' as const };
};
const all = new WeakMap<Game, Close>();
/** The close combat of this game. */ export const close = (g: Game) => all.get(g) ?? new Close(g);

export class Close implements Closer {
  private war: War | null = null;
  private of = new Map<unknown, Man>();
  private hot = new Set<unknown>();
  /** men who can do nothing, and until when */ private dazed = new Map<Man, number>();
  private kick: Kick | null = null;
  /** nobody kicks before this, and each man not before his own time */ private turn = 0;
  private next = new WeakMap<Man, number>();
  private booted = new WeakMap<Man, number>();
  private slams: Slam[] = [];
  private prey: Man | null = null;
  private aim: Person | null = null;
  constructor(readonly g: Game) {
    all.set(g, this);
  }
  private get P() {
    return this.g.player as unknown as Hero;
  }
  init() {
    const g = this.g;
    this.war = combat(g);
    Hero.close = this;
    g.interact.add({
      id: 'fight-grab',
      r: REACH,
      priority: 6,
      label: GRAB,
      pos: () => this.prey?.position ?? NONE,
      enabled: () => !!(this.prey = this.unaware()),
      run: () => void this.grab(),
    });
  }

  /** Seconds since this man began the kick he is at, -1 without one or once it has landed. */
  kicking(m: Soldier) {
    return this.kick?.m === m && !this.kick.done ? this.kick.t : -1;
  }
  /** He has warded off a blow: his kick comes at once. */
  answer(m: Soldier) {
    const p = m.position,
      P = this.P;
    if (this.kick || !m.person.rig || P.state !== 'foot' || P.truce || hypot(P.position.x - p.x, P.position.z - p.z) > LUNGE || !this.daze(m as Man, 9)) return;
    this.start(m as Man, true);
  }

  // ---- the player's blows ----
  foe(n: FighterNpc) {
    return this.hot.has(n);
  }
  boot(r: Rig, t?: FighterNpc): Boot {
    this.aim = (t as unknown as Person) ?? null;
    return { ...timing(r, CLIPS.boot), damage: BOOT };
  }
  /** One who runs at him while the leg comes up is held off at the length of that leg: two men are never in one place. */
  private hold(n: Person, dt: number) {
    const p = n.position,
      q = this.P.position;
    let dx = p.x - q.x,
      dz = p.z - q.z;
    const d = hypot(dx, dz) || 1;
    if (n.gone || n.floored || n.limp || d >= KEEP || abs(p.y - q.y) > 1) return;
    dx /= d;
    dz /= d;
    const step = min(KEEP - d, 5 * dt);
    if (this.behind(p, dx, dz, step + GIRTH + 0.1, true)) return;
    p.x += dx * step;
    p.z += dz * step;
  }
  blow(n: FighterNpc, b: Landing): boolean {
    const g = this.g,
      P = this.P,
      w = this.war,
      m = this.of.get(n),
      p = n.position,
      kick = b.by === 'kick';
    let dx = p.x - P.position.x,
      dz = p.z - P.position.z;
    const l = hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    /* how far it would send him: only so far a wall counts */ const wall = this.behind(p, dx, dz, b.boot ? WALL + 0.3 : b.heavy ? WALL : 0.7);
    if (!w || !m || m.side !== 'them') return this.fists(n as unknown as Person, b, dx, dz, wall);
    if (!m.alive) return true;
    /* on one knee a kick throws him over, wall or not */ const now = g.time,
      M = n as unknown as Person,
      low = kick && m.crouching,
      again = b.boot && now - (this.booted.get(m) ?? -9) < 3,
      /* one who runs at him is stopped and sent back; a fall would carry him on, into the one who kicked */ rush =
        M.speed > 1.5 && sin(M.yaw) * dx + cos(M.yaw) * dz < -0.5,
      down = low || (!wall && !rush && (b.boot ? again || this.edge(p, dx, dz) : b.heavy));
    if (b.boot) this.booted.set(m, now);
    M.speed = 0; /* a fall keeps the speed he had */
    const got = m.take({
      at: b.at.clone(),
      dir: V(dx, kick ? 0.12 : 0.04, dz).normalize(),
      zone: kick ? 'belly' : down ? 'chest' : 'head',
      bone: kick ? 'Spine1' : down ? 'Spine2' : 'Head',
      damage: b.damage,
      power: down ? (kick ? 2.6 : 2.25) : kick ? 1.6 : b.heavy ? 1.5 : 1.1,
      by: w.me,
    });
    if (!got) return true;
    const fell = !m.alive || M.floored || !!M.limp;
    g.audio.play(fell ? 'hit_hard' : 'hit', { pos: b.at, vol: 1 });
    if (fell || Math.random() < 0.4) g.audio.play('hurt', { pos: b.at, vol: 0.9 });
    g.emit('fight:blow', { at: b.at.clone(), who: n, by: P, kind: kick ? 'kick' : 'fist', heavy: b.heavy, got: fell ? 'down' : 'hit' });
    if (fell) return true;
    // still on his feet: back with him, and for a moment he can do nothing
    if (wall) this.slam(M, m, dx, dz, wall, b.boot || b.heavy ? 1.3 : 0.8);
    else if (b.boot && this.daze(m, 1)) {
      const room = this.behind(p, dx, dz, BACK + 0.8, true),
        far = min(BACK, (room?.dist ?? 9) - 0.7);
      M.shove(dx * 6, dz * 6);
      if (far > 0.9) void m.go([{ x: p.x + dx * far, z: p.z + dz * far }], { facing: P.position.clone() });
    } else if (this.daze(m, b.heavy ? 0.7 : 0.45)) M.shove(dx * 1.7, dz * 1.7);
    return true;
  }
  /** One who fights with his fists and has a wall behind him: he is thrown against it, and does not fall through it from a recording. */
  private fists(n: Person, b: Landing, dx: number, dz: number, wall: Wall | null) {
    if (!wall || !(b.heavy || b.boot) || !n.hostile || n.floored || SMALL.test(n.model)) return false;
    const P = this.P,
      was = n.health,
      kick = b.by === 'kick';
    bodies(this.g).by({ dir: V(dx, 0, dz), zone: kick ? 'belly' : 'head', bone: kick ? 'Spine1' : 'Head', power: 1.2 }, () =>
      n.struck(b.damage, P.position, false, false, b.by),
    );
    if (!n.floored && was - n.health > b.damage * 0.5) this.slam(n, null, dx, dz, wall, 1.2);
    return true;
  }
  took(h: Hero, from: V3) {
    const p = h.position;
    let dx = p.x - from.x,
      dz = p.z - from.z;
    const l = hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    const w = this.behind(p, dx, dz, WALL);
    if (!w) return false;
    this.slam(h, null, dx, dz, w, 0.55);
    return true;
  }

  // ---- walls, tables, drops ----
  /** What stands behind a man who is pushed this way: a wall at the height of his chest, or only something as high as his hips. */
  private behind(p: V3, dx: number, dz: number, far: number, any = false): Wall | null {
    const ph = this.g.physics,
      d = _d.set(dx, 0, dz),
      mask = SOLID | G.PROP | G.VEHICLE,
      hi = ph.raycast(_a.set(p.x, p.y + 1.25, p.z), d, far + GIRTH, mask),
      lo = ph.raycast(_b.set(p.x, p.y + 0.68, p.z), d, far + GIRTH, mask),
      low = !!lo && (!hi || hi.dist > lo.dist + 0.4),
      h = low ? lo : hi;
    if (!h || (!any && (abs(h.normal.y) > 0.6 || h.normal.x * dx + h.normal.z * dz > -0.35))) return null;
    const n = h.normal.clone().setY(0);
    if (n.lengthSq() < 1e-4) n.set(-dx, 0, -dz);
    return { dist: h.dist, at: h.point, n: n.normalize(), low };
  }
  /** The ground falls away behind him. */
  private edge(p: V3, dx: number, dz: number) {
    return this.g.world.floorAt(p.x + dx * 1.6, p.z + dz * 1.6, p.y + 0.5) < p.y - 1.1;
  }
  private slam(who: Person | Hero, man: Man | null, dx: number, dz: number, w: Wall, daze: number) {
    const far = max(0, w.dist - (w.low ? 0.22 : GIRTH)),
      r = who.rig,
      y = who.yaw;
    if (who instanceof Hero) {
      who.shove(dx * far * 8.2, dz * far * 8.2, 0.3);
      r?.jolt.hit(dx * cos(y) - dz * sin(y), dx * sin(y) + dz * cos(y), 1, 'body');
    } else if (man) this.daze(man, daze + 0.3);
    else who.stagger(daze + 0.2);
    this.slams.push({ who, man, dx, dz, w, t: 0, met: -1, daze, folded: false, stopped: false });
  }
  /** Metres he can still go back until he touches it. */
  private room(s: Slam) {
    const p = s.who.position;
    return (s.w.at.x - p.x) * s.dx + (s.w.at.z - p.z) * s.dz - (s.w.low ? 0.22 : GIRTH);
  }
  private slamming(dt: number) {
    for (let i = this.slams.length - 1; i >= 0; i--) {
      const s = this.slams[i],
        who = s.who,
        p = who.position,
        hero = who instanceof Hero,
        r = who.rig;
      if (hero ? who.state !== 'foot' || !!who.limp : who.gone || who.floored || !!who.limp) {
        this.slams.splice(i, 1);
        continue;
      }
      /* while the picture stands still for the blow, he does too */ if (r && r.freeze > 0) continue;
      s.t += dt;
      if (s.met < 0) {
        if (hero) {
          const left = (s.w.at.x - p.x) * s.dx + (s.w.at.z - p.z) * s.dz;
          if (left > GIRTH + 0.16 && s.t < 0.3) continue;
          if (left > 0.75) {
            this.slams.splice(i, 1);
            continue;
          } /* something else stopped him */
        } else {
          const step = min(this.room(s), 7.5 * dt);
          if (step > 0) {
            p.x += s.dx * step;
            p.z += s.dz * step;
          }
          if (this.room(s) > 1e-3 && s.t < 0.6) continue;
        }
        s.met = 0;
        this.meets(s);
      } else {
        /* the blow itself still pushes him: not into the wall */ const over = hero ? 0 : max(-4 * dt, min(0, this.room(s)));
        if (over) {
          p.x += s.dx * over;
          p.z += s.dz * over;
        }
        /* he is drawn at the wall first, then the picture halts on it */ if (!s.stopped) {
          s.stopped = true;
          if (r) r.freeze = 0.06;
          continue;
        }
        s.met += dt;
        const y = who.yaw,
          lx = s.dx * cos(y) - s.dz * sin(y),
          lz = s.dx * sin(y) + s.dz * cos(y);
        /* over a table he stays bent back for a moment; from a wall he comes off winded, the chest first */ if (r && s.w.low && s.met < 0.36)
          r.jolt.hit(lx, lz, 20 * dt, 'lean');
        if (r && !s.w.low && !s.folded && s.met > 0.13) {
          s.folded = true;
          r.jolt.hit(lx, lz, 0.75, 'body');
        }
        if (r && s.folded && s.met < s.daze - 0.35) r.jolt.hit(lx, lz, 2.4 * dt, 'body');
        if (s.met > max(0.4, s.daze - 0.3)) this.slams.splice(i, 1);
      }
    }
  }
  /** His back meets it. */
  private meets(s: Slam) {
    const g = this.g,
      who = s.who,
      p = who.position,
      w = s.w,
      r = who.rig,
      y = who.yaw,
      lx = s.dx * cos(y) - s.dz * sin(y),
      lz = s.dx * sin(y) + s.dz * cos(y),
      hero = who instanceof Hero,
      top = r ? r.bone('Spine2', _b).y - p.y : 1.25,
      at = V(w.at.x, p.y + (w.low ? 0.8 : top), w.at.z);
    if (r) {
      if (w.low) {
        /* over the edge his back goes the other way than a kick in the belly folds him */ bodies(g).flinch(r).off();
        r.jolt.hit(lx, lz, 2.2, 'lean');
        r.jolt.hit(lx, lz, 1.1, 'head');
      } else r.jolt.hit(lx, lz, 1.3, 'head');
    }
    if (hero) who.shove(0, 0, s.daze);
    else if (s.man) this.daze(s.man, s.daze);
    else who.stagger(s.daze);
    g.audio.play('body_fall', { pos: at, vol: 0.9, rate: 1.12 });
    g.audio.play('thud', { pos: at, vol: 0.8 });
    const eye = g.camera.position.distanceTo(at);
    if (hero || eye < 12) this.P.camera.shake(hero ? 0.6 : 0.42 * (1 - eye / 14), 0.26);
    for (const h of w.low ? [0.75] : [top + 0.1, top - 0.3])
      this.war?.fx.land(
        { dist: 0, at: _a.set(w.at.x, p.y + h, w.at.z), normal: w.n, stuff: 'cloth', who: null, car: null, zone: null, struck: null },
        _d.set(s.dx, 0, s.dz),
        1.8,
      );
    g.emit('fight:slam', { at, normal: w.n.clone(), who: who as unknown as Npc | PlayerApi, low: w.low });
  }
  /** He can do nothing for so long: no mind, gun low. Not one whom somebody else leads just now. */
  private daze(m: Man, secs: number) {
    const had = this.dazed.get(m);
    if (had === undefined) {
      if (m.resting) return false;
      m.rest(true);
    }
    this.dazed.set(m, max(had ?? 0, this.g.time + secs));
    return true;
  }

  // ---- a soldier's kick at arm's length ----
  private kicks(dt: number, now: number) {
    const g = this.g,
      P = this.P,
      w = this.war!,
      hp = P.position,
      K = this.kick;
    if (K) {
      const m = K.m,
        n = m.person,
        r = n.rig,
        p = n.position;
      if (!w.men.has(m) || !m.alive || n.floored || n.limp || !r || (!K.done && !K.firm && bodies(g).flinch(r).shaken > 0.4)) {
        /* hit or thrown meanwhile: he leaves it */ this.kick = null;
        if (r && m.alive && !n.limp) r.stop(false, 0.15);
        this.next.set(m, now + (m.fire === 'hold' ? AGAIN : 2) + Math.random());
        this.dazed.set(m, now + 0.6);
        return;
      }
      K.t += dt;
      let dx = hp.x - p.x,
        dz = hp.z - p.z;
      const d = hypot(dx, dz) || 1;
      dx /= d;
      dz /= d;
      if (!K.done) {
        m.look(hp);
        /* the right distance for a foot: a step back or after him */ const v = max(K.room ? -2.2 : 0, min(1.4, (d - K.off) * 7));
        p.x += dx * v * dt;
        p.z += dz * v * dt;
      }
      if (!K.swung && K.hit - K.t < 0.17) {
        K.swung = true;
        g.emit('npc:swing', { pos: p.clone().setY(p.y + 1) });
      }
      if (!K.done && K.t >= K.hit) {
        K.done = true;
        r.tempo(K.clip, 1.3);
        if (d < K.off + 0.5 && abs(wrap(atan2(dx, dz) - n.yaw)) < 0.9 && abs(hp.y - p.y) < 1.2 && P.state === 'foot') {
          const got = shared.receive?.(KICK, p, false) ?? 'miss',
            foot = [r.bone('L_Foot', V()), r.bone('R_Foot', V())].sort((a, b) => (b.x - a.x) * dx + (b.z - a.z) * dz)[0];
          if (got !== 'miss') {
            r.freeze = 0.05;
            g.emit('fight:blow', { at: foot, who: P, by: n as unknown as Npc, kind: 'kick', heavy: false, got });
          }
          if (got === 'hit' && P.state === 'foot' && !P.limp) {
            const y = P.yaw;
            P.rig?.jolt.hit(dx * cos(y) - dz * sin(y), dx * sin(y) + dz * cos(y), 0.8, 'body');
            const wall = this.behind(hp, dx, dz, WALL);
            if (wall) this.slam(P, null, dx, dz, wall, 0.55);
            else P.shove(dx * 3.4, dz * 3.4);
          }
          /* turned aside in time: he stands open */ if (got === 'parry') {
            K.end = K.t + 0.1;
            K.open = now + 1.2;
            r.jolt.hit(0, -1, 1, 'lean');
          }
        }
      }
      if (K.t >= K.end) {
        this.kick = null;
        this.next.set(m, now + (m.fire === 'hold' ? AGAIN : 2) + Math.random());
        this.turn = now + 0.7;
        this.dazed.set(m, max(now, K.open));
      }
      return;
    }
    if (now < this.turn || P.state !== 'foot' || P.staggered || !P.grounded) return;
    const M = minds(g);
    let best: Man | null = null,
      bd = ARM;
    for (const m of w.men) {
      if (m.side !== 'them' || !m.alive || m.resting || now < (this.next.get(m) ?? 0)) continue;
      const n = m.person,
        p = n.position,
        d = hypot(hp.x - p.x, hp.z - p.z) - (m.fire === 'hold' ? LUNGE - ARM : 0);
      if (d > bd || abs(hp.y - p.y) > 1 || !n.rig) continue;
      const h = M.of(m);
      if (!h?.awake || !h.senses.traces.get(w.me)?.sees || bodies(g).flinch(n.rig).shaken > 0.3) continue;
      bd = d;
      best = m;
    }
    if (best && this.daze(best, 9)) this.start(best);
  }
  private start(best: Man, firm = false) {
    const g = this.g,
      hp = this.P.position,
      n = best.person,
      r = n.rig!,
      T = timing(r, CLIPS.kick),
      wind = 0.42 + Math.random() * 0.08,
      p = n.position;
    _d.set(p.x - hp.x, 0, p.z - hp.z).normalize();
    this.kick = {
      m: best,
      firm,
      clip: T.clip,
      t: 0,
      hit: wind,
      end: wind + 0.5,
      off: T.off - 0.1,
      done: false,
      swung: false,
      open: 0,
      room: !g.physics.raycast(_a.set(p.x, p.y + 0.9, p.z), _d, 1.1, SOLID | G.PROP | G.VEHICLE),
    };
    best.look(hp);
    void r.play(T.clip, { speed: T.hit / wind, fade: 0.1, fadeOut: 0.25 });
  }

  // ---- from behind ----
  /** The nearest one of theirs who has not noticed him and whom he stands behind. The guards of a night (ids `guard…`) have their own offer. */
  private unaware(): Man | null {
    const P = this.P,
      w = this.war;
    if (!w?.men.size || P.state !== 'foot' || !P.ready) return null;
    const M = minds(this.g),
      hp = P.position;
    let best: Man | null = null,
      bd = REACH;
    for (const m of w.men) {
      if (m.side !== 'them' || !m.alive || m.resting || m.id.startsWith('guard')) continue;
      const p = m.position,
        d = hypot(hp.x - p.x, hp.z - p.z),
        y = m.yaw;
      if (d > bd || abs(hp.y - p.y) > 1.2 || cos(y) * (hp.z - p.z) + sin(y) * (hp.x - p.x) > 0.15) continue;
      const h = M.of(m);
      if (!h || h.awake || (h.senses.traces.get(w.me)?.sure ?? 0) >= 0.6) continue;
      bd = d;
      best = m;
    }
    return best;
  }
  /** An arm round his neck; where there is no room to let him down, a blow with the fist. */
  private async grab() {
    const m = this.prey,
      g = this.g,
      P = this.P,
      w = this.war;
    if (!m?.alive || !w) return;
    const n = m.person,
      t = g.time,
      going = P.takeDown(n);
    if (n.caught) g.emit('fight:grab', { who: n as unknown as Npc });
    if (!(await going) && m.alive) {
      if (g.time - t > 0.2) return;
      /* let go half way: he comes round */ void P.play('punch_r', { upper: true });
      g.audio.play('thud', { pos: n.position, vol: 0.7 });
      m.take({ at: m.eyes(V()), dir: V(sin(n.yaw), -0.1, cos(n.yaw)), zone: 'head', bone: 'Head', damage: 999, power: 0.6, by: null });
    }
    if (!m.alive) minds(g).hear(P.position, 4, w.me);
  }

  update(dt: number) {
    const w = this.war,
      P = this.P;
    if (!w) return;
    if (!P.booting) this.aim = null;
    else if (this.aim && dt > 0) this.hold(this.aim, dt);
    this.of.clear();
    this.hot.clear();
    if (dt <= 0) return;
    const now = this.g.time;
    if (w.men.size) {
      const M = minds(this.g);
      for (const m of w.men) {
        this.of.set(m.person, m);
        if (m.side === 'them' && m.alive && (this.dazed.has(m) || M.of(m)?.awake)) this.hot.add(m.person);
      }
    }
    for (const [m, till] of this.dazed) {
      const n = m.person;
      if (!m.alive || !w.men.has(m)) this.dazed.delete(m);
      else if (now >= till && !n.floored && !n.limp && this.kick?.m !== m && !this.slams.some((s) => s.man === m && s.met < 0)) {
        this.dazed.delete(m);
        m.rest(false);
      }
    }
    if (w.men.size || this.kick) this.kicks(dt, now);
    if (this.slams.length) this.slamming(dt);
  }
}
