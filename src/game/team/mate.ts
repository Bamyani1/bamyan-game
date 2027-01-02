import * as THREE from 'three';
import type { Nav } from '../../actors/nav';
import type { Person } from '../../actors/person';
import type { Hero } from '../../actors/player';
import type { Rig } from '../../actors/rig';
import { bodies } from '../../combat/bodies';
import { minds } from '../../combat/mind';
import { soldier } from '../../combat/soldier';
import type { Cry, GunId, Soldier } from '../../combat/types';
import { SOLID } from '../../core/physics';
import type { Pair } from '../../core/read';
import type { Game, NpcModel, V3, Vehicle } from '../../core/types';
import type { Run } from '../run';
import { carried } from '../sangar/pieces/mend';
import { BIND, GONE, GONE_HOW, HURT, HURT_HOW, LINES, UP, type Sign, type Word } from './words';
import { aj } from '../../ajian/aj';
/** Friends at the hero's side: they keep near him, leave him room, do what an arm sign says, ride along, go down, are helped up and are never lost. How one of them sees, takes cover and shoots is the business of src/combat; while that mind has him (`busy`) nothing here walks him. */

export type Deed = 'come' | 'stay' | 'go' | 'help' | 'ride' | 'down' | 'gone';
type P2 = { x: number; z: number };
export interface MateSpec {
  id: string;
  name: Pair;
  model: NpcModel;
  look?: number;
  at?: P2 & { y?: number; yaw?: number };
  health?: number;
  /** armed, with the mind of src/combat */ gun?: GunId;
  /** 0..1 */ skill?: number;
}
export interface TeamOptions {
  /** makes a man with a gun of him in some other way than `gun` does */ arm?: (person: Person, mate: Mate) => Soldier;
  /** seconds a friend can lie there before he is carried off */ bleed?: number;
  /** he was carried off: the mission says what that costs */ onLost?: (mate: Mate) => void;
  onDown?: (mate: Mate) => void;
  onUp?: (mate: Mate) => void;
  /** nobody talks by himself, in a scene for example */ mute?: boolean;
  /** false: on open ground the first two stay beside him instead of going ahead at the edges of his picture */ ahead?: boolean;
}
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  a = V(),
  b = V();
const { sin, cos, abs, min, max, hypot, atan2, exp, sign, PI } = Math;
const wrap = (w: number) => atan2(sin(w), cos(w)),
  flat = (p: P2, q: P2) => hypot(p.x - q.x, p.z - q.z),
  soft = (k: number) => k * k * (3 - 2 * k);
/** Metres between two of the hero's footsteps that are kept, how many of them, and more friends than this walk in his steps. */
const STEP = 0.6,
  KEEP = 170,
  FEW = 4;
/** Metres ahead and to the side: 34 to 40 degrees off the middle of his picture. */ const FRONT = [
  [3.5, 2.4],
  [2.6, 2.2],
] as const;
const FAST = 6.9,
  LOST = 45,
  HELP = 1.9,
  HELP_MATE = 3.4,
  /** in Salsal: part of his health that he gets back with the hero's bandage, and with bare hands, which also take longer */ BOUND = 0.9,
  BARE = 0.35,
  NEAR = 1.7,
  BREAK = 25,
  /** metres behind the hero where the footsteps begin: behind the camera, so that no back fills the picture */ BEHIND = 4.2;

export class Mate {
  deed: Deed = 'come';
  /** his gun and his mind away, his old brain back */ dismiss: () => void = () => {};
  soldier: Soldier | null = null;
  private hp: number;
  get health() {
    return this.soldier ? this.n.health : this.hp;
  }
  set health(v) {
    this.hp = v;
    if (this.soldier) this.n.health = v;
  }
  /** seconds he can still lie there */ left = 0;
  /** 0..1 while somebody helps him up */ helped = 0;
  /** place in the order behind the hero */ row = 0;
  private way: [number, number][] = [];
  private wayT = 0;
  /** looks for a way in vain */ private blind = 0;
  private clear = false;
  private spot: (P2 & { said?: boolean }) | null = null;
  private slot = V();
  private slotT = 0;
  private near = 1e9;
  private lateT = 0;
  private aimX = 0;
  private aimT = 0;
  private calmT = 0;
  private glanceT = 0;
  private low = 0;
  private knee = 0;
  private kneel = false;
  private crouch = false;
  private posed = false;
  private hurtT = 9;
  private rideT = 0;
  private seat = 0;
  private bedded = false;
  private told = -99;
  private cared: Mate | null = null;
  private from = V();
  private wanted: Deed = 'come';
  /** the fight has left him far behind: he breaks off and runs after the hero */ private away = false;
  /** his place is beside the hero, not in his footsteps */ private flank = false;
  private waited = 0;
  constructor(
    private team: Team,
    public n: Person,
    readonly id: string,
    readonly name: Pair,
    readonly max = 100,
  ) {
    this.hp = max;
  }
  get pos(): V3 {
    return this.n.position;
  }
  /** On his feet and free to do something. */ get able() {
    return this.deed !== 'down' && this.deed !== 'gone';
  }
  get riding() {
    return this.deed === 'ride';
  }
  /** The seat of this car that is his, or on his way there. */ taken(v: Vehicle) {
    return this.bedded ? this.seat : this.n.ride?.car === v ? this.n.ride.seat : -1;
  }
  /** He has something to do with his hands for a mission: he leaves the enemy alone and goes where he is sent. */ works = false;
  /** The mind of src/combat walks him now. */ get fights() {
    return !!this.soldier?.busy && !this.soldier.resting;
  }
  /** Metres to where he should be, for tests. */ get late() {
    return this.near;
  }

  // ---- orders
  order(s: Sign, at?: P2) {
    if (!this.able || s === 'hold' || s === 'fire') return;
    if (this.deed === 'help') {
      this.wanted = s;
      this.spot = s === 'come' ? null : { ...(at ?? this.pos) };
      return;
    }
    if (this.riding) return;
    this.fresh();
    this.deed = s;
    this.spot = s === 'come' ? null : { x: at?.x ?? this.pos.x, z: at?.z ?? this.pos.z };
  }
  /** Stands here at once, for scenes and checkpoints. */
  place(x: number, z: number, yaw = this.n.yaw, y?: number) {
    this.unseat();
    this.n.stands(V(x, this.team.g.world.floorAt(x, z, y ?? 1e9), z), yaw);
    this.fresh();
    if (this.able) {
      this.deed = 'come';
      this.spot = null;
    }
  }
  private fresh() {
    this.way = [];
    this.wayT = 0;
    this.near = 1e9;
    this.lateT = 0;
    this.waited = 0;
  }

  // ---- hurt, down and up again
  /** A blow or a bullet from there. True when it brings him down. */
  hurt(damage: number, from: V3): boolean {
    if (!this.able) return false;
    this.hurtT = 0;
    if (this.soldier) {
      const p = this.pos,
        d = V(p.x - from.x, 0, p.z - from.z).normalize();
      return this.soldier.take({ at: V(p.x, p.y + 1.2, p.z), dir: d, zone: 'chest', bone: 'Spine2', damage, power: 1, by: null }) === 'down';
    }
    this.health -= damage;
    if (this.health > 0) {
      if (!this.riding) this.n.stagger(0.25);
      return false;
    }
    this.from.copy(from);
    this.drop();
    return true;
  }
  /** Down, but alive. The fall is the same as that of everybody else. */
  drop(fallen = false) {
    if (!this.able) return;
    const n = this.n,
      T = this.team;
    if (this.cared) {
      this.cared.leave(this);
      this.cared = null;
    }
    this.wanted = this.deed === 'stay' || this.deed === 'go' ? 'stay' : 'come';
    if (this.riding) {
      this.unseat();
    }
    this.deed = 'down';
    this.health = 0;
    this.left = T.o.bleed ?? 60;
    this.helped = 0;
    this.kneel = false;
    this.soldier?.rest(true);
    if (!fallen) {
      n.health = 1;
      bodies(T.g).fell(
        n,
        { at: V(this.pos.x, this.pos.y + 1.2, this.pos.z), dir: V().subVectors(this.pos, this.from).setY(0).normalize(), power: 1 } as Parameters<
          ReturnType<typeof bodies>['fell']
        >[1],
        false,
        { waits: true },
      );
      if (!n.limp) n.downT = 1e9;
      n.health = 0;
    }
    if (this.from.lengthSq() === 0) this.from.copy(this.pos);
    const g = T.g;
    T.say('hit', this, true);
    g.ui.toast(HURT(...this.name), HURT_HOW);
    const all = this.name,
      [name] = all;
    g.ui.mark({ id: 'mate:' + this.id, pos: () => this.chest, kind: 'objective', label: HURT(...this.name) });
    g.interact.add({
      id: 'mate:' + this.id,
      pos: () => this.chest,
      r: NEAR,
      get label() {
        return carried(g)?.count ? BIND(name) : UP(...all);
      },
      priority: 8,
      enabled: () => this.deed === 'down' && !T.helping && g.player.state === 'foot' && !g.player.vehicle,
      run: () => T.help(this),
    });
    T.o.onDown?.(this);
  }
  private get chest(): V3 {
    const r = this.n.rig;
    return r ? r.bone('Spine1', V()) : V().copy(this.pos);
  }
  rise(health = 0.6) {
    if (this.deed !== 'down') return;
    this.mend();
    const T = this.team;
    const n = this.n;
    this.helped = 0;
    if (this.soldier) this.soldier.rise(this.max * health);
    else {
      this.hp = this.max * health;
      n.health = n.max * health;
      if (n.limp) bodies(T.g).rise(n);
      else n.rise(health);
    }
    this.fresh();
    this.deed = this.wanted;
    this.spot = this.deed === 'come' ? null : { x: this.pos.x, z: this.pos.z };
    this.hurtT = 3;
    this.waited = -1.6;
    T.say('up', this);
    T.o.onUp?.(this);
  }
  private mend() {
    const g = this.team.g;
    g.ui.unmark('mate:' + this.id);
    g.interact.remove('mate:' + this.id);
  }
  private lost() {
    const T = this.team;
    this.mend();
    this.deed = 'gone';
    this.dismiss();
    this.n.remove();
    T.g.ui.toast(GONE(...this.name), GONE_HOW);
    T.o.onLost?.(this);
  }
  /** Somebody else looks after him now, or nobody. */ leave(who: Mate) {
    if (this.carer === who) this.carer = null;
  }
  carer: Mate | null = null;
  tend(m: Mate) {
    this.cared = m;
    m.carer = this;
    this.wanted = this.deed === 'stay' || this.deed === 'go' ? 'stay' : 'come';
    this.fresh();
    this.deed = 'help';
    this.soldier?.rest(true);
    this.team.say('helping', this, true);
  }

  // ---- one picture further
  update(dt: number) {
    if (this.deed === 'gone') return;
    const n = this.n,
      T = this.team,
      S = this.soldier;
    this.gs = 0;
    this.hurtT += dt;
    if (this.able && this.hurtT > 6) this.health = min(this.max, this.health + 9 * dt);
    if (this.team.held && this.able && !this.riding) {
      this.pose();
      return;
    }
    if (S) {
      S.fire = T.fire;
      const post = S.post ?? (S.post = { x: 0, z: 0, r: 12 }),
        q = this.spot ?? T.hero;
      post.x = q.x;
      post.z = q.z;
      post.r = this.spot ? 4.5 : 12;
      const gap = flat(this.pos, T.hero);
      this.away = !this.spot && gap > (this.away ? 11 : BREAK);
      const quiet = this.away || this.riding || this.works || this.deed === 'help' || this.deed === 'down';
      if (S.resting !== quiet) S.rest(quiet);
    }
    switch (this.deed) {
      case 'down':
        this.lies(dt);
        break;
      case 'ride':
        this.rides(dt);
        break;
      case 'help':
        this.helps(dt);
        break;
      default:
        if (T.car && !this.spot) this.board(dt);
        else if (this.fights) {
          this.fresh();
          if (!this.spot) this.keepUp(dt, flat(this.pos, T.hero));
        } else if (this.spot) this.posted(dt);
        else this.beside(dt);
    }
    this.pose();
  }
  private lies(dt: number) {
    const T = this.team,
      by = T.helping === this ? T.takes : this.carer && this.carer.kneel ? HELP_MATE : 0;
    if (by) {
      this.helped += dt / by;
      if (this.helped >= 1) this.rise(T.helping === this ? T.done() : undefined);
      return;
    }
    this.helped = max(0, this.helped - dt);
    this.left -= dt;
    if (this.left <= 0 && (!T.seen(this.pos) || this.left < -14)) this.lost();
  }
  private helps(dt: number) {
    const m = this.cared;
    if (!m || m.deed !== 'down' || this.team.helping === m) {
      if (this.cared) this.cared.leave(this);
      this.cared = null;
      this.kneel = false;
      this.waited += dt;
      if (this.waited > 0.7) {
        this.deed = this.wanted;
        this.fresh();
        this.n.faceTo(null);
      }
      return;
    }
    this.waited = 0;
    const c = m.chest,
      d = flat(this.pos, c);
    if (this.kneel || d < 0.95) {
      if (!this.kneel) this.team.guard(m.pos, HELP_MATE + 1.5);
      this.kneel = true;
      this.n.faceTo(c);
      return;
    }
    this.walk(c.x, c.z, 5, 0.85, dt, true);
  }
  private posted(dt: number) {
    const s = this.spot!,
      T = this.team,
      d = flat(this.pos, s);
    if (flat(s, T.hero) > 85) {
      this.order('come');
      T.say('after', this, true);
      return;
    }
    if (this.makeWay()) return;
    const go = this.deed === 'go';
    if (this.walk(s.x, s.z, go ? max(2.2, min(4.8, d * 0.9)) : 1.5, go ? 0.5 : 0.8, dt)) {
      if (go) {
        this.deed = 'stay';
        if (!s.said) T.say('there', this);
      }
      this.watch(dt);
      return;
    }
    if (d < this.near - 0.4) {
      this.near = d;
      this.lateT = 0;
    } else if ((this.lateT += dt) > 7) {
      this.lateT = 0;
      T.say('noway', this, true);
      this.deed = 'stay';
      this.spot = { x: this.pos.x, z: this.pos.z, said: true };
      this.fresh();
    }
  }

  // ---- beside the hero
  private beside(dt: number) {
    const T = this.team,
      n = this.n,
      p = this.pos,
      h = T.hero;
    if (this.waited < 0) {
      this.waited += dt;
      return;
    }
    if ((this.slotT -= dt) <= 0) {
      this.slotT = 0.22 + 0.05 * this.row;
      T.slot(this.row, this.slot);
      this.flank = T.wide;
    } else if (this.flank) {
      this.slot.x += T.vx * dt;
      this.slot.z += T.vz * dt;
    }
    if ((T.aims || T.low) && this.outOfLine(dt)) return;
    if (this.makeWay()) return;
    const s = this.slot,
      d = flat(p, s),
      gap = flat(p, h),
      standing = T.speed < 0.35,
      at = n.speed < 0.2;
    if (standing && d < (at ? (T.still > 0.6 ? 0.42 : 1.15) : 0.35)) {
      this.near = 0;
      this.lateT = 0;
      this.watch(dt);
      return;
    }
    n.faceTo(null);
    this.calmT = 0;
    const far = this.way.length > 1 ? this.length() : d;
    let v = standing ? min(3.8, max(0.75, far * 1.35)) : max(0.6, min(FAST, T.speed + (far - 0.3) * 0.95)),
      x = s.x,
      z = s.z;
    /* side by side: he aims at where his place will be, and is as fast as the hero, a little more or less */ if (!standing && this.clear && this.flank) {
      const u = T.vx / T.speed,
        w = T.vz / T.speed,
        e = (s.x - p.x) * u + (s.z - p.z) * w,
        l = (s.x - p.x) * w - (s.z - p.z) * u;
      v = max(0.5, min(FAST, hypot(T.speed + e * 1.1, l * 0.9)));
      x += T.vx * 0.9;
      z += T.vz * 0.9;
    }
    this.walk(x, z, v, 0.2, dt, true);
    this.keepUp(dt, gap);
  }
  /** Round corners he can fall behind. Where nobody looks he takes the hero's own way again; that he is lost never happens. */
  private keepUp(dt: number, gap: number) {
    const T = this.team;
    if (gap < 10 + this.row * 1.2 || gap < this.near - 1) {
      this.near = gap;
      this.lateT = 0;
      return;
    }
    this.lateT += dt;
    if (gap > 24 && T.g.time - this.told > 50 && T.speed > 3) {
      this.told = T.g.time;
      T.say('wait', this);
    }
    if (gap < 16 && this.lateT < 12) return;
    if (gap < LOST && this.lateT < 5 && abs(this.pos.y - T.hero.y) < 9) return;
    if (T.seen(this.pos)) return;
    const q = T.hidden(this.lateT > 9);
    if (!q) return;
    this.n.stands(q, atan2(T.hero.x - q.x, T.hero.z - q.z));
    this.fresh();
  }
  private length() {
    let l = 0,
      x = this.pos.x,
      z = this.pos.z;
    for (const [u, w] of this.way) {
      l += hypot(u - x, w - z);
      x = u;
      z = w;
    }
    return l;
  }
  /** The hero aims: nobody stands between him and what he looks at. */
  private outOfLine(dt: number) {
    const T = this.team,
      p = this.pos,
      y = T.view,
      f = (p.x - T.hero.x) * sin(y) + (p.z - T.hero.z) * cos(y),
      s = (p.x - T.hero.x) * cos(y) - (p.z - T.hero.z) * sin(y);
    this.aimT -= dt;
    if (f > -0.4 && f < 40 && abs(s) < 1.3 + 0.1 * max(0, min(12, f))) {
      if (this.aimT <= 0) {
        this.aimX = sign(s || 1);
        if (this.n.stuck > 0.4) this.aimX *= -1;
      }
      this.aimT = 0.35;
    }
    if (this.aimT <= 0) return false;
    this.n.faceTo(null);
    this.steer(p.x + cos(y) * this.aimX * 2, p.z - sin(y) * this.aimX * 2, 4.4);
    return true;
  }
  /** The hero comes straight at him, in a door or a lane: a step to the side, or back before him until there is room. */
  private makeWay() {
    const T = this.team,
      p = this.pos,
      h = T.hero;
    if (T.speed < 0.5 || abs(p.y - h.y) > 1.3) return false;
    const u = T.vx / T.speed,
      w = T.vz / T.speed,
      dx = p.x - h.x,
      dz = p.z - h.z,
      f = dx * u + dz * w,
      s = dx * w - dz * u;
    if (f < 0.05 || f > 1 + T.speed * 0.4 || abs(s) > 0.72) return false;
    this.n.faceTo(null);
    for (const k of [sign(s || 1), -sign(s || 1)]) {
      const x = p.x + w * k * 1.05,
        z = p.z - u * k * 1.05;
      if (!T.nav.solid(x, z, p.y) && T.nav.open(p.x, p.z, x, z, p.y)) {
        this.steer(x + u * 0.5, z + w * 0.5, max(1.6, T.speed * 0.75));
        return true;
      }
    }
    this.steer(p.x + u * 2, p.z + w * 2, T.speed + 0.5);
    return true;
  }
  /** Standing: each looks another way, and nobody stays in a door. */
  private watch(dt: number) {
    const T = this.team,
      n = this.n,
      p = this.pos;
    this.calmT += dt;
    if (this.calmT < 0.7 || (this.glanceT -= dt) > 0) return;
    this.glanceT = 3.5 + Math.random() * 5;
    const out = atan2(p.x - T.hero.x, p.z - T.hero.z),
      y = (this.spot ? out : wrap(T.yaw + (this.row & 1 ? -1 : 1) * (0.7 + 0.5 * (this.row >> 1)))) + (Math.random() - 0.5) * 0.9;
    n.faceTo(Math.random() < 0.2 && !this.spot ? T.hero : V(p.x + sin(y) * 9, p.y + 1.5, p.z + cos(y) * 9));
  }

  // ---- on his feet
  private steer(x: number, z: number, v: number) {
    this.gx = x;
    this.gz = z;
    this.gs = v;
  }
  private gx = 0;
  private gz = 0;
  private gs = 0;
  /** Called by his body each frame: where his feet go. */ step() {
    const n = this.n;
    n.tx = this.gx;
    n.tz = this.gz;
    n.ts = this.gs;
    n.strafe = false;
  }
  /** On the way there; true when he has arrived. `lead`: in the hero's steps when no straight way is open. */
  private walk(x: number, z: number, v: number, stop: number, dt: number, lead = false): boolean {
    const T = this.team,
      n = this.n,
      p = this.pos;
    if (hypot(x - p.x, z - p.z) < stop) {
      this.way = [];
      this.wayT = 0;
      return true;
    }
    n.faceTo(null);
    this.wayT -= dt;
    if (this.wayT <= 0) {
      this.wayT = 0.28 + 0.04 * this.row;
      this.clear = T.nav.open(p.x, p.z, x, z, p.y) && n.stuck < 0.8;
      if (this.clear) this.way = [[x, z]];
      else {
        const s = lead && n.stuck < 1.6 ? T.join(p, x, z) : null;
        if (s) {
          this.way = s;
          this.blind = 0;
        } else if (!this.way.length || n.stuck > 0.8) {
          if (T.few || !lead || n.stuck > 1.6 || ++this.blind > 2) this.way = T.nav.path(p.x, p.z, x, z, p.y, this);
          if (n.stuck > 1.6) n.stuck = 0.9;
        }
      }
    }
    while (this.way.length > 1 && hypot(this.way[0][0] - p.x, this.way[0][1] - p.z) < 0.5) this.way.shift();
    const q = this.way[0];
    if (!q) return false;
    if (this.clear && this.way.length === 1) {
      q[0] = x;
      q[1] = z;
    }
    this.steer(q[0], q[1], v);
    return false;
  }

  // ---- in the car
  private board(dt: number) {
    const T = this.team,
      v = T.car!,
      n = this.n;
    if (n.ride) {
      if (n.seated) this.deed = 'ride';
      else if (abs(v.speed) > 2 && flat(this.pos, v.position) > 6) n.ride.end(false);
      return;
    }
    if (n.down || n.floored) return;
    const gap = flat(this.pos, v.position),
      moves = abs(v.speed) > 2;
    if ((this.rideT -= dt) <= 0) {
      this.rideT = 0.6;
      this.seat = T.free(this);
    }
    if (this.seat < 0) {
      if (T.g.time - this.told > 60) {
        this.told = T.g.time;
        T.say('full', this);
      }
      if (gap > 6 && !moves && !T.seen(this.pos)) return;
      this.beside(dt);
      return;
    }
    if (this.seat >= BED) {
      const hid = !T.seen(this.pos),
        e = v.root.localToWorld(b.set(0, 0, -3.1));
      this.rideT = min(this.rideT, 0.6);
      if (T.mates.some((q) => q !== this && q.bedded && !q.off && q.hop < 0.5) && flat(e, this.pos) < 2.2) return;
      if ((flat(e, this.pos) < 0.9 && !moves) || (gap > 30 && hid)) {
        this.climb(v, hid);
        this.rideT = 0.4 * (this.seat - BED);
      } else this.steerTo(v, dt);
      return;
    }
    if (gap > 22 && !T.seen(this.pos)) {
      void n.getIn(v, this.seat, { now: true });
      return;
    }
    if (moves) {
      this.steerTo(v, dt);
      return;
    }
    void n.getIn(v, this.seat, { run: true });
  }
  private steerTo(v: Vehicle, dt: number) {
    this.walk(v.position.x - sin(v.yaw) * 3, v.position.z - cos(v.yaw) * 3, FAST, 0.6, dt);
  }
  /** Onto the open bed of a pickup, two on each side with their backs to the wall: a hop over the tailgate, unless nobody sees it. */
  private climb(v: Vehicle, now: boolean) {
    const k = this.seat - BED,
      l = (k & 1 ? -1 : 1) * 0.5,
      f = (k >> 1) * 0.75 - 0.2,
      n = this.n,
      from = v.root.worldToLocal(V().copy(this.pos)),
      yaw = wrap(n.yaw - v.yaw),
      side = -sign(l) * 1.57;
    this.deed = 'ride';
    this.bedded = true;
    this.hop = now ? 1 : 0;
    this.off = false;
    n.aboard = (p) => {
      const u = soft(this.hop),
        to = a.copy(v.cargo.position).add(b.set(l, 0.02, f)),
        g = this.off ? b.set(l, 0, -3.1) : b.copy(from);
      p.lerpVectors(g, to, u);
      p.y = g.y + (to.y - g.y) * min(1, u * 1.7) + 0.32 * sin(u * PI);
      v.root.localToWorld(p);
      return v.yaw + (this.off ? PI + wrap(side - PI) * u : yaw + wrap(side - yaw) * max(0, u * 2 - 1));
    };
    void n.play(now ? 'sit_ground' : 'jump_start', { loop: now });
  }
  private hop = 1;
  private off = false;
  private rides(dt: number) {
    const T = this.team,
      v = this.bedded ? T.last : this.n.seated;
    if (this.bedded) {
      const was = this.hop;
      if (!this.off) {
        this.hop = min(1, was + dt / 0.95);
        if (was < 0.62 && this.hop >= 0.62) void this.n.play('sit_ground', { loop: true });
        if (T.car && T.car === v && !v!.dead) return;
        if (v && !v.dead && (abs(v.speed) > 1.2 || (this.rideT -= dt) > 0)) return;
        this.off = true;
        void this.n.play('jump_start');
        if (v && !v.dead) return;
      }
      if (v && !v.dead && (this.hop = max(0, was - dt / 0.85)) > 0) return;
      this.unseat();
      void this.n.play('land');
      this.deed = 'come';
      this.fresh();
      return;
    }
    if (!this.n.ride) {
      this.deed = 'come';
      this.fresh();
      return;
    }
    if (T.car === v && v && !v.dead) {
      this.rideT = 0.15 * this.row;
      return;
    }
    if ((this.rideT -= dt) < 0) {
      this.rideT = 1e9;
      void this.n.getOut();
    }
  }
  private unseat() {
    const n = this.n;
    if (this.bedded) {
      this.bedded = false;
      n.aboard = null;
      void n.play(null);
      const v = this.team.last;
      if (v) {
        const p = this.off ? V().copy(this.pos) : v.root.localToWorld(V(this.row & 1 ? 0.5 : -0.5, 0, -3.2));
        n.stands(p.setY(this.team.g.world.floorAt(p.x, p.z, p.y + 1)), v.yaw + PI);
      }
    } else if (n.ride) n.ride.end(false);
    if (this.riding) this.deed = 'come';
  }

  // ---- what his body does besides walking
  private pose() {
    const S = this.soldier,
      T = this.team,
      on = this.deed !== 'down' && !this.riding && (this.kneel || this.knee > 0 || this.low > 0.01 || T.low);
    this.crouch = T.low && !this.spot && this.deed !== 'help' && this.able && !this.riding;
    if (S) {
      if (!this.fights && S.crouching !== this.crouch) S.low(this.crouch);
    }
    const need = this.deed === 'down' || (S ? this.kneel || this.knee > 0 : on);
    if (need === this.posed) return;
    this.posed = need;
    if (need) {
      const was = this.n.act;
      this.before = was;
      this.n.act = (r, dt) => {
        was?.(r, dt);
        this.body(r, dt);
      };
    } else {
      this.n.act = this.before;
      this.before = null;
      if (this.n.rig) this.free(this.n.rig);
    }
  }
  private before: Person['act'] = null;
  private free(r: Rig) {
    r.kneel = r.crouch = 0;
    r.steps?.duck(false);
    for (const p of r.palms) {
      p.w = 0;
      p.elbow = undefined;
    }
    r.bend = 0;
    this.low = this.knee = 0;
  }
  private body(r: Rig, dt: number) {
    if (this.deed === 'down') {
      this.wounded(r, dt);
      return;
    }
    this.wound = 0;
    if (!this.soldier) {
      this.low += ((this.crouch ? 1 : 0) - this.low) * (1 - exp(-8 * dt));
      if (this.low < 0.01 && !this.crouch) this.low = 0;
      const own = r.steps?.duck(this.crouch) && r.stepping;
      r.crouch = own ? 0 : this.low;
      aj.knee?.(this.n, r, dt, this.crouch && !this.kneel);
    }
    this.knee = max(0, min(1, this.knee + (this.kneel ? dt / 0.55 : -dt / 0.5)));
    r.kneel = soft(this.knee);
    const k = this.cared && this.cared.deed === 'down' ? r.kneel : 0,
      c = k ? this.cared!.chest : null;
    for (let i = 0; i < 2; i++) {
      const o = r.palms[i];
      if (c) {
        this.n.root.worldToLocal(o.p.copy(c));
        o.p.x += i ? -0.12 : 0.12;
        o.p.y += 0.12;
        o.f.set(0, -0.35, 0.94).normalize();
        o.n.set(0, -1, -0.2).normalize();
        o.dir = 1;
        o.grip = 0.2;
      }
      o.w = this.soldier && !c ? o.w : k;
    }
  }
  private wound = 0;
  /** On his back, a hand on the wound; he breathes hard and looks at whoever comes. */
  private wounded(r: Rig, dt: number) {
    const n = this.n;
    this.wound = min(1, this.wound + (n.floored && n.speed < 0.1 ? dt * 0.9 : 0));
    const w = soft(max(0, this.wound - 0.35) / 0.65),
      t = this.team.g.time * 2.4 + this.row;
    r.local('Pelvis', a);
    r.local('Spine2', b);
    const o = r.palms[1],
      q = r.palms[0];
    o.p.lerpVectors(a, b, 0.5);
    o.p.y += 0.125 + sin(t) * 0.006;
    o.p.x += 0.03;
    o.f.set(0.92, 0, -0.3).normalize();
    o.n.set(0, -1, 0);
    o.dir = 1;
    o.grip = 0.35;
    o.w = w;
    q.w = 0;
    r.bend = w * (0.1 + 0.035 * sin(t));
    r.lookYaw = w * 0.35 * sin(t * 0.21);
    r.lookPitch = w * 0.12;
    this.low = this.knee = 0;
  }
}
/** From this seat on he sits on the bed of a pickup. */ const BED = 10,
  BEDS: Record<string, number> = { hilux: 4, police: 4 };

export class Team {
  mates: Mate[] = [];
  fire: 'free' | 'hold' = 'free';
  /** a scene has them: nobody walks by himself */ held = false;
  /** whom the hero helps up now */ helping: Mate | null = null;
  onSay: ((w: Word, m: Mate) => void) | null = null;
  // the hero, as they see him
  speed = 0;
  yaw = 0;
  vx = 0;
  vz = 0;
  view = 0;
  aims = false;
  low = false;
  car: Vehicle | null = null;
  last: Vehicle | null = null;
  nav: Nav;
  private trail: V3[] = [];
  private was = V(1e9);
  private orderT = 0;
  private helpT = 0;
  private sayT = 0;
  private turnT = 0;
  private turns: Partial<Record<Word, number>> = {};
  still = 0;
  private push = 0;
  constructor(
    readonly g: Game,
    public o: TeamOptions = {},
  ) {
    this.nav = (g.npcs as unknown as { nav: Nav }).nav;
    this.yaw = this.view = g.player.yaw;
  }
  get hero(): V3 {
    return (this.g.player as unknown as Hero).swim?.stays ?? this.g.player.position;
  }
  /** Those who walk with him. */ get with() {
    return this.mates.filter((m) => m.deed === 'come');
  }
  /** Few enough that each may look for a way of his own. */ few = true;
  add(n: Person, s: Pick<MateSpec, 'id' | 'name' | 'health' | 'gun' | 'skill'>) {
    const m = new Mate(this, n, s.id, s.name, s.health);
    m.row = this.mates.length;
    const was = n.brain;
    m.dismiss = () => {
      m.soldier?.remove();
      n.brain = was;
    };
    const S = this.o.arm ? this.o.arm(n, m) : s.gun ? soldier(this.g, n, { side: 'us', gun: s.gun, skill: s.skill ?? 0.55, health: m.max }) : null;
    if (S) {
      m.soldier = S;
      S.onDown = () => {
        m.drop(true);
      };
      S.onCry = (c: Cry) => this.say(c, m);
    }
    const mind = n.brain;
    n.brain = (dt) => (m.fights && mind ? mind(dt) : m.step());
    this.mates.push(m);
    return m;
  }
  remove() {
    this.release();
    for (const m of this.mates) {
      this.g.ui.unmark('mate:' + m.id);
      this.g.interact.remove('mate:' + m.id);
      m.dismiss();
    }
    this.mates = [];
  }
  /** While somebody is helped up the others cover him. */ guard(place: V3, secs: number) {
    if (this.mates.some((m) => m.soldier)) minds(this.g).guard(place, secs);
  }
  /** A sign for one of them or for all. */
  sign(s: Sign, at?: P2, who: Mate[] = this.mates) {
    if (s === 'hold' || s === 'fire') {
      this.fire = s === 'hold' ? 'hold' : 'free';
      const m = this.nearest(who);
      if (m) this.say(s, m, true);
      return;
    }
    const l = who.filter((m) => m.able && !m.riding),
      to = s === 'go' && at ? this.spread(at, l.length) : null;
    l.forEach((m, i) => m.order(s, to?.[i]));
    const m = this.nearest(l);
    if (m) this.say(s, m, true);
  }
  private nearest(l: Mate[]) {
    let r: Mate | null = null,
      d = 1e9;
    for (const m of l) {
      if (!m.able) continue;
      const q = flat(m.pos, this.hero);
      if (q < d) {
        d = q;
        r = m;
      }
    }
    return r;
  }
  /** Places round a point, a good step from each other, where a man can stand and get to from its middle. */
  spread(at: P2, n: number): P2[] {
    const y = this.g.world.floorAt(at.x, at.z, this.hero.y + 1.5),
      o: P2[] = [];
    for (let i = 0; o.length < n && i < 40; i++) {
      const r = i ? 1.15 + 0.32 * i ** 0.75 : 0,
        w = i * 2.4,
        x = at.x + sin(w) * r,
        z = at.z + cos(w) * r;
      if (o.every((q) => flat(q, { x, z }) > 1.25) && !this.nav.solid(x, z, y) && (!i || this.nav.open(at.x, at.z, x, z, y))) o.push({ x, z });
    }
    while (o.length < n) o.push({ ...at });
    return o;
  }
  say(w: Word, m: Mate, now = false) {
    const t = this.g.time;
    if (this.o.mute || this.held || (!now && t < this.sayT)) return;
    const l = LINES[w] as Pair[],
      i = (this.turns[w] = ((this.turns[w] ?? -1) + 1) % l.length);
    this.sayT = t + 6;
    this.g.ui.remark(m.name[0], l[i]);
    this.onSay?.(w, m);
  }

  update(dt: number) {
    if (!dt) return;
    const g = this.g,
      P = g.player as unknown as Hero,
      h = P.swim?.stays ?? P.position,
      jump = h.distanceTo(this.was) > 12 && this.was.x < 1e8 && !P.vehicle && !this.car;
    this.was.copy(h);
    const v = P.vehicle,
      foot = P.state === 'foot' || P.state === 'scripted';
    if (v && v !== this.car) this.last = v;
    this.car = v;
    this.vx = v ? sin(v.yaw) * v.speed : P.velocity.x;
    this.vz = v ? cos(v.yaw) * v.speed : P.velocity.z;
    const now = hypot(this.vx, this.vz);
    this.speed += (now - this.speed) * (1 - exp(-7 * dt));
    this.still = now < 0.3 ? this.still + dt : 0;
    if (v || (!this.still && now > 0.6)) this.camp.length = 0;
    if (v) this.still = 0;
    const cam = P.camera as unknown as { yaw: number; scope?: number };
    this.view = cam.yaw;
    this.aims = !!P.gun && (P.gun.aim || (cam.scope ?? 0) > 0.3) && foot;
    this.low = P.crouching && foot && !v;
    /* how long he has kept to one way */ if (now > 0.6 && foot) {
      const w = atan2(this.vx, this.vz),
        off = wrap(w - this.course);
      if (abs(off) > 0.4) {
        this.course = w;
        this.straight = 0;
      } else {
        this.course = wrap(this.course + off * (1 - exp(-1.2 * dt)));
        this.straight += dt;
      }
    } else if (this.still > 2.5 || !foot) this.straight = 0;
    if (this.aims) this.yaw = wrap(this.yaw + wrap(this.view - this.yaw) * (1 - exp(-3 * dt)));
    else if (now > 0.6) this.yaw = wrap(this.yaw + wrap(atan2(this.vx, this.vz) - this.yaw) * (1 - exp(-3.2 * dt)));
    if (jump) this.gather();
    if (foot || v) {
      const l = this.trail.at(-1);
      if (!l || l.distanceTo(h) > (v ? 3 : STEP)) {
        this.trail.push(V().copy(h));
        if (this.trail.length > KEEP) this.trail.shift();
      }
    }
    if ((this.orderT -= dt) <= 0) {
      this.orderT = 0.8;
      this.arrange();
    }
    this.assist(dt);
    this.nurse(dt);
    for (const m of this.mates) m.update(dt);
  }
  /** Who walks where: those further ahead in front, the left ones left, so that no two cross. */
  private arrange() {
    const l = this.with,
      s = sin(this.yaw),
      c = cos(this.yaw),
      h = this.hero,
      f = (m: Mate) => (m.pos.x - h.x) * s + (m.pos.z - h.z) * c,
      k = (m: Mate) => (m.pos.x - h.x) * c - (m.pos.z - h.z) * s;
    this.few = l.length <= FEW;
    if (this.still > 0.6 && this.camp.length >= l.length) return;
    this.camp.length = 0;
    l.sort((p, q) => f(q) - p.row * 0.01 - f(p) + q.row * 0.01);
    if (!this.few) l.sort((p, q) => flat(p.pos, h) - flat(q.pos, h) + (p.row - q.row) * 0.4);
    for (let i = 0; i + 1 < (this.few ? l.length : 2); i += 2) if (k(l[i]) < k(l[i + 1])) [l[i], l[i + 1]] = [l[i + 1], l[i]];
    l.forEach((m, i) => (m.row = i));
  }
  /** the last place given was beside him */ wide = false;
  /** s he has walked the same way, and which */ private straight = 0;
  private course = 0;
  /** the first two: not ahead of him again before this moment */ private wait = [0, 0];
  /** Open ground, and he goes on the same way: number i walks before him at the edge of his picture. He gets there past his side, never across, and is not the first through a door. */
  private front(i: number, y: number, out: V3): V3 | null {
    const g = this.g,
      h = this.hero,
      m = this.with.find((q) => q.row === i);
    if (this.o.ahead === false || i > 1 || !this.few || this.aims || this.low || this.car || this.straight < 1.1 || g.time < this.wait[i] || !m) return null;
    const s = sin(this.course),
      c = cos(this.course),
      f = (m.pos.x - h.x) * s + (m.pos.z - h.z) * c,
      l = ((m.pos.x - h.x) * c - (m.pos.z - h.z) * s) * y;
    if (f < -0.4 || l < 1.45) return null;
    const on = (x: number, z: number) => {
      const w = g.world.floorAt(x, z, h.y + 0.6);
      return abs(w - h.y) < 0.9 && !this.nav.solid(x, z, w) ? w : null;
    };
    if (this.nav.open(h.x, h.z, h.x + s * 6.5, h.z + c * 6.5, h.y))
      for (const [a0, b0] of FRONT) {
        const x = h.x + s * a0 + c * b0 * y,
          z = h.z + c * a0 - s * b0 * y,
          w = on(x, z);
        if (w === null || !this.nav.open(h.x, h.z, x, z, h.y) || !this.nav.open(x, z, x + s * 3, z + c * 3, w)) continue;
        out.set(x, w, z);
        if ((g.world.halls ?? []).some((q) => hypot(q.door[0] - x, q.door[2] - z) < 2.5) || this.narrow(out)) continue;
        return out;
      }
    this.wait[i] = g.time + 1.2;
    return null;
  }
  /** The place of number i: the first two a little ahead at his sides, where he sees them; the next two behind. In a narrow place, and with many, the others follow in his footsteps. */
  slot(i: number, out: V3): V3 {
    if (this.still > 0.6) {
      const c = (this.camp[i] ??= this.rest(i));
      if (c) return out.copy(c);
    }
    const h = this.hero,
      s = sin(this.yaw),
      c = cos(this.yaw),
      y = i & 1 ? -1 : 1,
      back = i >> 1;
    this.wide = false;
    if (this.front(i, y, out)) {
      this.wide = true;
      return out;
    }
    if (this.few || !back)
      for (const [f, l] of back
        ? [
            [-4.7, 1.5],
            [-4.4, 0.8],
          ]
        : this.aims || this.low
          ? [
              [-1.5, 1.7],
              [-1.7, 1.2],
            ]
          : [
              [0.5, 1.95],
              [-0.9, 1.35],
            ]) {
        const x = h.x + s * f + c * l * y,
          z = h.z + c * f - s * l * y,
          w = this.g.world.floorAt(x, z, h.y + 0.6);
        if (abs(w - h.y) < 0.9 && !this.nav.solid(x, z, w) && this.nav.open(h.x, h.z, x, z, h.y)) {
          this.wide = true;
          return out.set(x, w, z);
        }
      }
    const q = this.back(BEHIND + i * 1.1, out);
    return q ?? out.set(h.x - s * (1.5 + i), h.y, h.z - c * (1.5 + i));
  }
  /** Where number i stands while the hero waits: near him, not before his eyes, never in a door. */
  private camp: (V3 | null)[] = [];
  private rest(i: number): V3 | null {
    const h = this.hero,
      me = this.with.find((m) => m.row === i)?.pos ?? h,
      l: { q: V3; k: number }[] = [],
      w = this.g.world,
      add = (x: number, z: number, more: number) => {
        const d = hypot(x - h.x, z - h.z),
          f = ((x - h.x) * sin(this.view) + (z - h.z) * cos(this.view)) / (d || 1),
          side = abs((x - h.x) * cos(this.view) - (z - h.z) * sin(this.view));
        if (this.camp.some((q) => q && hypot(q.x - x, q.z - z) < 1.05)) return;
        l.push({ q: V(x, h.y, z), k: hypot(x - me.x, z - me.z) + (f > 0.75 && side < 1.9 ? 2 : 0) + more });
      };
    if (flat(me, h) < 4.6 && flat(me, h) > 1.2) add(me.x, me.z, 0);
    for (const r of [1.9, 2.7, 3.5])
      for (let k = 0; k < 12; k++) add(h.x + sin(this.yaw + k * 0.524 + r) * r, h.z + cos(this.yaw + k * 0.524 + r) * r, r * 0.3);
    l.sort((p, q) => p.k - q.k);
    for (const { q } of l) {
      q.y = w.floorAt(q.x, q.z, h.y + 0.6);
      if (abs(q.y - h.y) < 0.6 && !this.nav.solid(q.x, q.z, q.y) && this.nav.open(h.x, h.z, q.x, q.z, h.y) && !this.inDoor(q)) return q;
    }
    for (let d = 2; d < 14; d += 0.6) {
      const q = this.back(d, V());
      if (q && this.camp.every((c) => !c || c.distanceTo(q) > 1.05) && !this.inDoor(q)) return q;
    }
    return null;
  }
  /** The point so many metres back on his way. */
  back(d: number, out: V3): V3 | null {
    const T = this.trail;
    let l = 0,
      p: V3 = this.hero;
    for (let i = T.length - 1; i >= 0; i--) {
      const q = T[i],
        e = p.distanceTo(q);
      if (l + e >= d) return out.lerpVectors(p, q, (d - l) / e);
      l += e;
      p = q;
    }
    return T.length ? out.copy(T[0]) : null;
  }
  /** Into the hero's footsteps: from the newest one that can be seen from p on to the one next to the goal. */
  join(p: V3, x: number, z: number): [number, number][] | null {
    const T = this.trail;
    let e = -1,
      d = 2.6;
    for (let i = T.length - 1; i >= 0 && i > T.length - 24; i--) {
      const q = hypot(T[i].x - x, T[i].z - z);
      if (q < d - 0.05) {
        d = q;
        e = i;
      }
    }
    if (e < 0) return null;
    for (let i = e, n = 0; i >= 0 && n < 18; i -= 1 + (n >> 1), n++)
      if (abs(T[i].y - p.y) < 3 && this.nav.open(p.x, p.z, T[i].x, T[i].z, p.y)) {
        const o: [number, number][] = [];
        for (let k = i; k <= e; k++) o.push([T[k].x, T[k].z]);
        if (d < 0.9) o.push([x, z]);
        return o;
      }
    return null;
  }
  /** In a door or a step before it. */
  private inDoor(q: V3) {
    for (const h of this.g.world.halls ?? []) if (hypot(h.door[0] - q.x, h.door[2] - q.z) < 1.2) return true;
    const d = flat(q, this.hero) || 1,
      x = ((this.hero.x - q.x) / d) * 0.6,
      z = ((this.hero.z - q.z) / d) * 0.6;
    for (const k of [0, 1, -1]) if (this.narrow(V(q.x + x * k, q.y, q.z + z * k))) return true;
    return false;
  }
  /** Walls close on both sides: a door, a passage. */
  narrow(p: V3) {
    b.set(p.x, p.y + 0.9, p.z);
    for (const y of [0, 0.79, 1.57, 2.36]) {
      let n = 0;
      for (const s of [1, -1]) if (this.g.physics.raycast(b, V(sin(y) * s, 0, cos(y) * s), 0.8, SOLID)) n++;
      if (n === 2) return true;
    }
    return false;
  }
  /** Does the picture show this place? */
  seen(q: P2 & { y: number }) {
    const c = this.g.camera,
      u = V(q.x, q.y + 1, q.z).sub(c.position),
      l = u.length();
    u.divideScalar(l || 1);
    return l < 130 && c.getWorldDirection(b).dot(u) > 0.48 && !this.g.physics.raycast(c.position, u, max(0.1, l - 0.6), SOLID);
  }
  /** A place on his way, or any near him, that nobody sees. */
  hidden(any: boolean): V3 | null {
    const T = this.trail,
      h = this.hero,
      free = (q: V3) => !this.seen(q) && this.mates.every((m) => flat(m.pos, q) > 1);
    for (let i = T.length - 1; i >= 0; i -= 2) {
      const d = flat(T[i], h);
      if (d > 9 && d < 34 && free(T[i])) return V().copy(T[i]);
    }
    if (!any && T.length > 12) return null;
    for (let i = 0; i < 6; i++) {
      const w = Math.random() * 6.28,
        r = 10 + Math.random() * 16,
        x = h.x + sin(w) * r,
        z = h.z + cos(w) * r,
        q = V(x, this.g.world.floorAt(x, z, h.y + 1.5), z);
      if (abs(q.y - h.y) < 4 && !this.nav.solid(x, z, q.y) && free(q)) return q;
    }
    return null;
  }
  /** The hero was put somewhere else, through a door or by a scene: they are there with him. */
  gather() {
    this.trail.length = 0;
    this.camp.length = 0;
    this.yaw = this.g.player.yaw;
    const h = this.hero,
      taken: P2[] = [h];
    for (const m of this.with) {
      let to: P2 = { x: h.x - sin(this.yaw) * 0.9, z: h.z - cos(this.yaw) * 0.9 };
      for (let i = 0; i < 26; i++) {
        const r = 1.3 + 0.1 * i,
          w = this.yaw + Math.PI + (i & 1 ? 1 : -1) * ((i % 9) * 0.34),
          x = h.x + sin(w) * r,
          z = h.z + cos(w) * r;
        if (
          taken.every((q) => flat(q, { x, z }) > 0.85) &&
          abs(this.g.world.floorAt(x, z, h.y + 0.6) - h.y) < 0.8 &&
          !this.nav.solid(x, z, h.y) &&
          this.nav.open(h.x, h.z, x, z, h.y)
        ) {
          to = { x, z };
          break;
        }
      }
      taken.push(to);
      m.place(to.x, to.z, this.yaw, h.y + 0.6);
    }
  }
  /** The seat this one takes: the nearest first; -1 when all are taken. */
  free(m: Mate): number {
    const v = this.car!,
      C = v as unknown as { cabin?(k: number): unknown },
      l = this.mates.filter((q) => (q.able && q.deed === 'come' && !q.n.ride) || q === m),
      used = new Set(this.mates.filter((q) => q !== m).map((q) => q.taken(v))),
      seats: number[] = [];
    for (let k = 1; k < 8; k++) if (!used.has(k) && C.cabin?.(k)) seats.push(k);
    for (let k = 0; k < ((v.look && v.look !== v.kind) || v.cargo.children.length ? 0 : (BEDS[v.kind] ?? 0)); k++) if (!used.has(BED + k)) seats.push(BED + k);
    l.sort((p, q) => p.row - q.row);
    return seats[l.indexOf(m)] ?? -1;
  }

  // ---- helping up
  /** The hero kneels down beside him. */
  help(m: Mate) {
    const P = this.g.player as unknown as Hero;
    if (this.helping || m.deed !== 'down' || P.state !== 'foot') return;
    this.helping = m;
    this.push = 0;
    this.helpT = 0;
    m.carer?.leave(m);
    void P.kneel(true);
    const c = carried(this.g);
    this.binds = !!c?.count;
    this.takes = c && !this.binds ? HELP_MATE : HELP;
    this.guard(m.pos, this.takes + 1.5);
    const lay = P.lay((r) => this.hands(r, m));
    this.undo = () => {
      lay.off();
      for (const p of P.rig?.palms ?? []) p.w = 0;
      void P.kneel(false);
    };
  }
  /** seconds it takes him this time */ takes = HELP;
  private binds = false;
  /** The friend gets up: with how much of his health. The bandage is gone only now. */
  done() {
    const c = carried(this.g);
    return c ? (this.binds && c.give() ? BOUND : BARE) : undefined;
  }
  private undo: (() => void) | null = null;
  private hands(r: Rig, m: Mate) {
    const k = r.kneel,
      c = m.n.rig?.bone('Spine2', a);
    if (!c) return;
    for (let i = 0; i < 2; i++) {
      const o = r.palms[i];
      this.g.player.root.worldToLocal(o.p.copy(c));
      o.p.x += i ? -0.11 : 0.11;
      o.p.y += 0.13;
      o.f.set(0, -0.35, 0.94).normalize();
      o.n.set(0, -1, -0.2).normalize();
      o.dir = 1;
      o.grip = 0.2;
      o.w = k;
    }
  }
  private release() {
    this.helping = null;
    const u = this.undo;
    this.undo = null;
    u?.();
  }
  private assist(dt: number) {
    const m = this.helping;
    if (!m) return;
    const P = this.g.player as unknown as Hero,
      p = P.position,
      i = this.g.input.move;
    this.helpT += dt;
    this.push = hypot(i.x, i.y) > 0.6 && this.helpT > 0.7 ? this.push + dt : 0;
    if (m.deed !== 'down' || P.state !== 'foot' || this.push > 0.3 || flat(p, m.pos) > 3.2) {
      this.release();
      return;
    }
    if (this.helpT < 0.5) {
      const y = atan2(m.pos.x - p.x, m.pos.z - p.z);
      P.place(p.x, p.y, p.z, P.yaw + wrap(y - P.yaw) * min(1, dt * 10), true);
    }
  }
  /** One of the others goes to him, unless the hero is there already. */
  private nurse(dt: number) {
    if ((this.turnT -= dt) > 0) return;
    this.turnT = 0.5;
    for (const d of this.mates) {
      if (d.deed !== 'down' || d.carer || this.helping === d || d.left > (this.o.bleed ?? 60) - 4 || d.left <= 0) continue;
      if (flat(this.hero, d.pos) < 3) continue;
      let r: Mate | null = null,
        q = 32;
      for (const m of this.mates) {
        const e = flat(m.pos, d.pos);
        if (m.able && m.deed !== 'help' && !m.riding && !m.n.ride && e < q) {
          q = e;
          r = m;
        }
      }
      r?.tend(d);
    }
  }
}
/** They join a mission: made at their places, moved with it, gone with it. */
export function joinTeam(m: Run, list: MateSpec[], o: TeamOptions = {}): Team {
  const g = m.g,
    P = g.player,
    T = new Team(g, o);
  list.forEach((s, i) => {
    const y = s.at?.yaw ?? P.yaw,
      x = s.at?.x ?? P.position.x - sin(y) * (1.4 + 0.8 * (i >> 1)) + cos(y) * (i & 1 ? -1.2 : 1.2),
      z = s.at?.z ?? P.position.z - cos(y) * (1.4 + 0.8 * (i >> 1)) - sin(y) * (i & 1 ? -1.2 : 1.2);
    T.add(
      m.person(s.id, s.model, s.name[0], { x, z, y: g.world.floorAt(x, z, s.at?.y ?? P.position.y + 0.6), yaw: y }, { look: s.look }) as unknown as Person,
      s,
    );
  });
  if (list.every((q) => !q.at)) T.gather();
  m.each((dt) => T.update(dt), true);
  m.after(() => T.remove());
  return T;
}
