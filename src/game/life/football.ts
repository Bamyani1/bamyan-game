import * as THREE from 'three';
import { G, RAPIER, SOLID, groups } from '../../core/physics';
import type { V3 } from '../../core/types';
import { boyFace, type Person } from '../../actors/person';
import { under, type Rig } from '../../actors/rig';
import type { Spot } from '../kit';
import { Act, type Info } from './act';
import type { Life } from './index';
import { Hands, V, clamp } from './hands';
import { football, mesh } from './things';
import { digits, type Pair } from '../../core/read';
/** The boys' field across the town's pitch: half length along x, half width along z, half goal, bar height. The pitch lies at an angle, so the game is
    worked out in its own frame (turned by TURN about the centre) and only what the world sees is turned back. */
const HL = 27,
  HW = 17,
  GW = 3.6,
  GH = 2.4,
  KICK = 0.46,
  HIT = 0.55,
  WIN = 5,
  _v = new THREE.Vector3(),
  _w = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0),
  _q = new THREE.Quaternion();
/** Another pitch than Bamyan's: on open ground, which need not be level, with its own players and a new agreement each time. */
export interface Pitch {
  id: string;
  title: string;
  note: string;
  at: [number, number];
  /** which way it lies: radians from Bamyan's frame, where the goals stand on x */ turn: number;
  hours: [number, number];
  /** who plays there */ who: 'boys' | 'men';
  /** draws goals and lines */ draw(root: THREE.Group, h: (x: number, z: number) => number, half: [number, number], goal: [number, number]): void;
}
/** What they agree on before a game. `secs`: that long, then the score counts; `far`: metres from which a goal counts double; `short`: one of his team looks on. */
interface Deal {
  win: number;
  say: string;
  secs?: number;
  far?: number;
  short?: boolean;
}
const DEALS: Deal[] = [
  { win: WIN, say: "You're on our team! First to five. Shoot at the goal in front of you!" },
  { win: 9, secs: 150, say: 'Two and a half minutes, then I must go to work. Most goals win!' },
  { win: WIN, far: 13, say: 'Today a goal from far out counts double. First to five!' },
  { win: 3, short: true, say: 'One of us has hurt his foot, so they are one more. First to three. Run!' },
];
/** One player on the pitch. `side` 0 plays with Jan Mohsen and attacks -x, 1 attacks +x. */
interface Man {
  p: Person | null;
  side: 0 | 1;
  keeper: boolean;
  home: [number, number];
  pos: V3;
  vel: V3;
  kick: { t: number; done: boolean; f: () => void } | null;
  think: number;
  wide: number;
  face: V3;
  block: number;
  /** he looks on from the side */ out?: boolean;
}
const sgn = (side: number) => (side ? 1 : -1);
/** Heights of the boys against the model. */ const TALL = [1.06, 0.9, 1.1, 0.95, 1.02];
const flat = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.z - b.z);
export class Football extends Act {
  sight = 200;
  info: Info = {
    id: 'football',
    title: 'Football with the boys',
    dari: 'فوتبال با بچه‌ها',
    icon: 'ball',
    note: ['Three against three across the pitch. First to five goals.', 'سه نفر با سه نفر در میدان. هر کس اول پنج گول زد، می‌برد.'],
    hours: [8, 19.5],
  };
  locks = false;
  r = 9;
  room: [number, number] = [22, 0];
  /** middle of the pitch, and how it lies: its frame is turned by `turn` about the middle */ private cx = 35;
  private cz = -345;
  private turn = 0;
  private tc = 1;
  private ts = 0;
  deal = DEALS[0];
  /** seconds left, when they play by the clock */ left = 0;
  /** how well the others play, from the games he has played */ private skill = 0;
  /** how far out the last shot was */ private from = 0;
  constructor(
    L: Life,
    private other?: Pitch,
  ) {
    super(L);
    if (!other) return;
    this.info = { id: other.id, title: other.title, icon: 'ball', note: [other.note], hours: other.hours };
    this.room = [31, 0];
  }
  private goalX(side: number) {
    return this.cx + (side ? HL : -HL);
  }
  /** From the frame of the pitch to the world, and back. */
  private outX(x: number, z: number) {
    return this.cx + (x - this.cx) * this.tc + (z - this.cz) * this.ts;
  }
  private outZ(x: number, z: number) {
    return this.cz - (x - this.cx) * this.ts + (z - this.cz) * this.tc;
  }
  private inn(o: V3, p: V3) {
    const x = p.x - this.cx,
      z = p.z - this.cz;
    return o.set(this.cx + x * this.tc - z * this.ts, p.y, this.cz + x * this.ts + z * this.tc);
  }
  private innV(o: V3, v: V3) {
    return o.set(v.x * this.tc - v.z * this.ts, v.y, v.x * this.ts + v.z * this.tc);
  }
  /** Height of the ground, in the frame of the pitch. Bamyan's is level. */
  private low(x: number, z: number) {
    return this.other ? this.g.world.heightAt(this.outX(x, z), this.outZ(x, z)) : this.y;
  }
  private ball: RAPIER.RigidBody | null = null;
  private bm: THREE.Mesh | null = null;
  private bp = new THREE.Vector3();
  /** the ball in the world */ private wp = new THREE.Vector3();
  private bv = new THREE.Vector3();
  private men: Man[] = [];
  private me: Man | null = null;
  private owner: Man | null = null;
  private last: Man | null = null;
  private hold = 0;
  private only: { side: number; t: number } | null = null;
  private score = [0, 0];
  private wait = 0;
  private charge = -1;
  private y = 9;
  private over = 0;
  private clock = 0;
  private away = 0;
  find(): Spot {
    const o = this.other;
    if (o) {
      [this.cx, this.cz] = o.at;
      this.turn = o.turn;
      this.tc = Math.cos(o.turn);
      this.ts = Math.sin(o.turn);
      return { x: o.at[0], z: o.at[1], y: this.g.world.heightAt(...o.at), yaw: o.turn - Math.PI / 2 };
    }
    const a = this.g.world.anchor('football_centre', this.cx, this.cz);
    this.cx = a.x;
    this.cz = a.z;
    this.turn = a.yaw ? a.yaw + Math.PI / 2 : 0;
    this.tc = Math.cos(this.turn);
    this.ts = Math.sin(this.turn);
    return { x: a.x, z: a.z, y: this.g.world.heightAt(a.x, a.z), yaw: this.turn - Math.PI / 2 };
  }
  label(): Pair {
    return ['Join the game', 'همرای‌شان فوتبال کن'];
  }
  build(root: THREE.Group) {
    root.position.set(this.cx, 0, this.cz);
    root.rotation.y = this.turn;
    root.updateMatrixWorld(true);
    const y = (this.y = this.g.world.heightAt(this.cx, this.cz));
    const f = football();
    this.bm = mesh(f.geo, f.mat, 0, y + 0.11, 0, root);
    this.bm.receiveShadow = true;
    const W = this.g.physics.world;
    this.ball = W.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(this.cx, y + 0.2, this.cz)
        .setLinearDamping(0.3)
        .setAngularDamping(0.5)
        .setCcdEnabled(true),
    );
    this.cols.push(
      W.createCollider(
        RAPIER.ColliderDesc.ball(0.11)
          .setMass(0.43)
          .setRestitution(0.62)
          .setFriction(0.75)
          .setCollisionGroups(groups(G.SENSOR, SOLID | G.PROP)),
        this.ball,
      ),
    );
    const add = (side: 0 | 1, keeper: boolean, u: number, v: number) => {
      const p = this.boy(side, this.cx + u, this.cz + v);
      const m: Man = {
        p,
        side,
        keeper,
        home: [this.cx + u, this.cz + v],
        pos: this.inn(V(0, 0, 0), p.position),
        vel: V(0, 0, 0),
        kick: null,
        think: Math.random(),
        wide: Math.random() < 0.5 ? -1 : 1,
        face: V(0, 0, 0),
        block: 0,
      };
      p.brain = (dt) => this.brain(m, dt);
      p.act = (r, dt) => {
        r.kick[1] = m.kick ? m.kick.t : 0;
        void dt;
      };
      this.men.push(m);
      return m;
    };
    add(0, true, HL - 1, 0);
    add(0, false, 6, 5);
    add(1, true, -HL + 1, 0);
    add(1, false, -5, -4);
    add(1, false, -7, 5);
    if (this.other) {
      add(0, false, 11, -7);
      add(1, false, -12, -1);
      this.other.draw(root, (x, z) => this.low(this.cx + x, this.cz + z), [HL, HW], [GW, GH]);
    }
    this.kickoff(1);
  }
  private boy(side: number, x: number, z: number) {
    const k = this.people.length;
    const men = this.other?.who === 'men';
    const n = this.g.npcs.spawn({
      model: men ? (k % 2 ? 'man_c' : 'man_b') : 'boy',
      look: this.other ? k : undefined,
      name: side ? (men ? 'Player' : 'Boy') : 'Your team',
      x: this.outX(x, z),
      z: this.outZ(x, z),
      yaw: this.turn + (side ? Math.PI / 2 : -Math.PI / 2),
      story: true,
    }) as unknown as Person;
    this.people.push(n);
    const own = new Map<THREE.Material, THREE.Material>();
    const dye = () => {
      const r = n.rig;
      if (!r) {
        if (!n.gone) setTimeout(dye, 200);
        return;
      }
      r.apart();
      r.setMaterial((m) => {
        let c = own.get(m) as THREE.MeshStandardMaterial | undefined;
        if (!c) {
          c = m.clone() as THREE.MeshStandardMaterial;
          c.userData = {};
          const shirt = /vest|cap$|_hat|cap_/i.test(m.name);
          if (shirt) c.map = null;
          under(c);
          if (shirt) c.color.set(side ? 0x234a7c : 0xb0701c);
          else if (/head|skin/i.test(m.name)) c.color.multiplyScalar(0.8 + 0.09 * (k % 4));
          else if (/body/i.test(m.name)) c.color.multiply(new THREE.Color([0xffffff, 0xd9cdb8, 0xc3ced6, 0xe6dcc6, 0xb9bfae][k % 5]));
          own.set(m, c);
        }
        return c;
      });
      if (men) return this.g.engine.adopt(n.root);
      boyFace(r, [0, 2, 1, 2, 0][k % 5]);
      n.root.scale.set(TALL[k % 5] * 1.01, TALL[k % 5], TALL[k % 5] * 1.01);
      this.g.engine.adopt(n.root);
    };
    dye();
    return n;
  }
  private put(x: number, z: number) {
    const b = this.ball;
    if (!b) return;
    this.y = this.low(x, z);
    b.setTranslation({ x: this.outX(x, z), y: this.y + 0.12, z: this.outZ(x, z) }, true);
    this.wp.set(this.outX(x, z), this.y + 0.12, this.outZ(x, z));
    b.setLinvel({ x: 0, y: 0, z: 0 }, true);
    b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.bp.set(x, this.y + 0.12, z);
    this.bv.set(0, 0, 0);
    this.hit = true;
    this.owner = null;
  }
  /** Everybody goes home; `side` starts with the ball. */
  private kickoff(side: number) {
    this.put(this.cx, this.cz);
    if (this.me) this.g.audio.play('whistle', { pos: V(this.cx, this.y + 1.5, this.cz), vol: 0.7 });
    this.wait = 2.2;
    this.only = { side, t: 5 };
    if (this.me) {
      this.aim = 9;
      this.g.ui.mark({ id: 'net', pos: V(this.outX(this.goalX(0), this.cz), this.low(this.goalX(0), this.cz) + GH + 1.7, this.outZ(this.goalX(0), this.cz)), kind: 'place', label: ['Shoot here', 'اینجا بزن'] });
    }
    for (const m of this.men) m.kick = null;
  }

  private coat: { m: THREE.MeshStandardMaterial; map: THREE.Texture | null; c: THREE.Color }[] = [];
  /** Jan Mohsen plays in his team's colour. */
  private wear(on: boolean) {
    for (const q of this.coat) {
      q.m.map = q.map;
      q.m.color.copy(q.c);
      q.m.needsUpdate = true;
    }
    this.coat = [];
    if (!on) return;
    const seen = new Set<THREE.Material>();
    for (const s of [...(this.L.hero.rig?.full ?? []), ...(this.L.hero.rig?.low ?? [])])
      for (const m of [s.material].flat() as THREE.MeshStandardMaterial[])
        if (/vest|coat/i.test(m.name) && !seen.has(m)) {
          seen.add(m);
          this.coat.push({ m, map: m.map, c: m.color.clone() });
          m.map = null;
          m.color.set(0xb0701c);
          m.needsUpdate = true;
        }
  }
  begin() {
    this.wear(true);
    this.score = [0, 0];
    this.over = 0;
    this.clock = 0;
    this.charge = -1;
    const n = this.L.log[this.info.id]?.n ?? 0;
    if (this.other) {
      this.deal = DEALS[n % DEALS.length];
      this.skill = Math.min(5, n) / 5;
    }
    this.left = this.deal.secs ?? 0;
    this.men.forEach((m, i) => (m.out = !!this.deal.short && i === 5));
    this.me = {
      p: null,
      side: 0,
      keeper: false,
      home: [this.cx + 3, this.cz - 2],
      pos: this.inn(V(0, 0, 0), this.g.player.position),
      vel: this.innV(V(0, 0, 0), this.g.player.velocity),
      kick: null,
      think: 0,
      wide: 1,
      face: V(0, 0, 0),
      block: 0,
    };
    this.kickoff(0);
    this.g.player.camera.yaw = this.turn - Math.PI / 2;
    this.g.ui.mark({ id: 'ball', pos: () => this.wp, kind: 'objective' });
    void this.g.ui.say(
      this.other ? 'Your team' : 'Boy',
      this.other ? [this.deal.say] : ["You're on our team! Shoot at the goal in front of you!", 'تو در تیم مایی! طرف گل پیش رویت بزن!'],
      undefined,
      3,
    );
  }
  idle(dt: number, d: number) {
    if (d < 90) this.play(dt);
  }
  tick(dt: number) {
    const i = this.g.input,
      m = i.mouse,
      me = this.me!;
    this.clock += dt;
    if (this.over > 0) {
      this.over -= dt;
      if (this.over <= 0) {
        this.L.stop();
        return;
      }
    }
    if (this.left > 0 && this.over <= 0 && this.wait <= 0 && (this.left -= dt) <= 0) this.whistle();
    this.play(dt);
    if (this.aim > 0 && (this.aim -= dt) <= 0) this.g.ui.unmark('net');
    this.L.rest(-dt * 0.03);
    const far = Math.hypot(this.g.player.position.x - this.cx, this.g.player.position.z - this.cz) > 34;
    this.away = far ? this.away + dt : 0;
    if (this.away > 2) {
      this.g.ui.toast(['Football', 'فوتبال'], this.other ? ['They play on without you.'] : ['The boys play on without you.', 'بچه‌ها بی تو بازی می‌کنند.']);
      this.L.stop();
      return;
    }
    const hot = i.down('KeyE') || m.left;
    if (hot && this.charge < 0 && !me.kick && this.over <= 0) this.charge = 0;
    if (this.charge >= 0) {
      this.charge = Math.min(1, this.charge + dt / 0.85);
      if (!hot) {
        const c = this.charge;
        this.charge = -1;
        this.swing(me, () => this.shoot(c));
      }
    }
    if ((i.pressed('KeyQ') || m.rightHit) && !me.kick && this.over <= 0) this.swing(me, () => this.pass(me));
    if (me.kick) this.advance(me, dt);
    const has = this.owner === me;
    this.L.ui.panel(
      {
        title: this.left > 0 ? [`Football, ${Math.floor(this.left / 60)}:${String(Math.floor(this.left % 60)).padStart(2, '0')} left`] : ['Football', 'فوتبال'],
        note:
          this.wait > 0
            ? ['Ready...', 'تیار...']
            : has
              ? ['You have the ball', 'توپ پیش توست']
              : this.owner?.side === 0
                ? ['Your team has the ball', 'توپ پیش تیم توست']
                : this.owner
                  ? ['They have the ball', 'توپ پیش آنهاست']
                  : ['Loose ball', 'توپ پیش هیچ کس نیست'],
        keys: [
          ['E', ['Hold and let go to shoot', 'بگیر، باز ایلا کن تا شوت شود']],
          ['Q', ['Pass', 'پاس بده']],
          ['Shift', ['Sprint', 'تیز بدو']],
          ['X', ['Leave the game', 'از بازی برآ']],
        ],
        score: ['Your team', this.score[0], this.score[1], 'The others'],
        gauge: this.charge >= 0 ? { t: ['Power', 'زور'], lo: 0.35, hi: 0.75 } : undefined,
      },
      this.charge,
    );
  }
  private set = 0;
  /** seconds the goal to shoot at stays marked */ private aim = 0;
  pose(r: Rig, h: Hands, dt: number) {
    r.kick[1] = this.me?.kick ? this.me.kick.t : 0;
    const v = this.g.player.velocity,
      still = Math.hypot(v.x, v.z) < 0.5 && !this.me?.kick && this.over <= 0 && this.wait < 5;
    this.set = clamp(this.set + (still ? dt : -dt) * 3);
    if (this.set < 0.05) return;
    // Ready: knees soft, weight forward, hands up, shifting from foot to foot.
    const s = this.set,
      b = Math.sin(this.clock * 5.2);
    r.crouch = Math.max(r.crouch, s * (0.3 + 0.07 * Math.abs(b)));
    h.bend(0.24 * s);
    for (const k of [0, 1])
      h.body(k, V((k ? -1 : 1) * 0.33, 1.0 + 0.025 * b * (k ? 1 : -1), 0.26), {
        f: V(k ? 0.35 : -0.35, -0.1, 1),
        n: V(k ? 0.8 : -0.8, -0.6, 0),
        grip: 0.35,
        w: s,
        quick: 12,
      });
  }
  end() {
    this.wear(false);
    this.g.ui.unmark('ball');
    this.g.ui.unmark('net');
    this.aim = 0;
    const r = this.L.hero.rig;
    if (r) r.kick[1] = 0;
    if (this.owner === this.me) this.owner = null;
    this.me = null;
    this.men.forEach((m) => (m.out = false));
    if (this.clock > 40 || this.score[0]) {
      this.L.done(this.info.id, this.score[0]);
      this.L.friend(this.other ? `The players, ${this.other.title}` : 'The boys at the pitch', 1);
    }
    this.kickoff(1);
  }

  // ---- the ball ----
  private swing(m: Man, f: () => void) {
    m.kick = { t: 0.12, done: false, f };
  }
  private advance(m: Man, dt: number) {
    const k = m.kick!;
    k.t += dt / KICK;
    if (!k.done && k.t >= HIT) {
      k.done = true;
      if (flat(m.pos, this.bp) < 1.45 && this.bp.y < this.y + 1.2 && this.wait <= 0 && this.may(m)) k.f();
    }
    if (k.t >= 1) m.kick = null;
  }
  private may(m: Man) {
    return !this.only || this.only.side === m.side;
  }
  /** Sets the ball's speed, given in the frame of the pitch, rolling as it goes. */
  private roll(x: number, y: number, z: number, spin = true) {
    const X = x * this.tc + z * this.ts,
      Z = z * this.tc - x * this.ts,
      b = this.ball!;
    b.setLinvel({ x: X, y, z: Z }, true);
    if (spin) b.setAngvel({ x: Z / 0.11, y: 0, z: -X / 0.11 }, true);
  }
  private send(m: Man, x: number, y: number, z: number, loud: number) {
    this.roll(x, y, z);
    this.bv.set(x, y, z);
    this.owner = null;
    this.last = m;
    this.only = null;
    m.block = 0.55;
    this.hit = true;
    this.g.audio.play(loud > 0.55 ? 'ball_shot' : 'ball_kick', { pos: this.wp, vol: 0.5 + loud * 0.5, rate: 1.05 - loud * 0.1 });
  }
  private shoot(c: number) {
    const me = this.me!;
    const yaw = this.g.player.camera.yaw - this.turn;
    let dx = Math.sin(yaw),
      dz = Math.cos(yaw);
    const gx = this.goalX(0),
      tx = gx - this.bp.x,
      d = Math.abs(tx);
    if (dx < -0.2 && tx < 0) {
      const zAt = this.bp.z + (dz / dx) * tx,
        aim = clamp(zAt, this.cz - GW + 0.35, this.cz + GW - 0.35);
      if (Math.abs(zAt - aim) < 3.5) {
        const l = Math.hypot(tx, aim - this.bp.z);
        dx = tx / l;
        dz = (aim - this.bp.z) / l;
      }
    }
    this.from = d;
    const s = 8 + c * 14,
      wild = Math.max(0, c - 0.75) * 0.5;
    dx += (Math.random() - 0.5) * wild;
    dz += (Math.random() - 0.5) * wild;
    this.send(me, dx * s, 0.8 + c * (d > 14 ? 5 : 3.4) + wild * 9, dz * s, c);
    this.g.player.camera.shake(0.12, 0.1);
  }
  private pass(m: Man) {
    let b: Man | null = null,
      bs = 1e9;
    const all = m.p ? [...this.men, ...(this.me ? [this.me] : [])] : this.men;
    const yaw = m.p ? 0 : this.g.player.camera.yaw - this.turn;
    for (const q of all) {
      if (q === m || q.side !== m.side || q.out) continue;
      const d = flat(q.pos, this.bp);
      let s = d * 0.25 + (q.keeper ? 6 : 0) - (q === this.me ? 4 : 0);
      if (!m.p) {
        const a = Math.atan2(q.pos.x - m.pos.x, q.pos.z - m.pos.z) - yaw;
        s += Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 5;
      }
      if (s < bs) {
        bs = s;
        b = q;
      }
    }
    if (!b) return;
    const d = flat(b.pos, this.bp),
      s = clamp(4.5 + d * 0.62, 5, 15),
      t = d / s;
    const x = b.pos.x + b.vel.x * t - this.bp.x,
      z = b.pos.z + b.vel.z * t - this.bp.z,
      l = Math.hypot(x, z) || 1;
    this.send(m, (x / l) * s, d > 11 ? 2.4 : 0.3, (z / l) * s, 0.3);
  }
  private was = new THREE.Vector3();
  /** somebody set the ball's speed since the last frame */ private hit = false;
  /** The ball meets the ground or a wall by itself: told from its change of speed. */
  private knock() {
    const o = this.was,
      v = this.bv;
    if (!this.hit && !this.owner) {
      if (o.y < -1.2 && v.y > 0) this.g.audio.play('ball_bounce', { pos: this.wp, vol: Math.min(1, -o.y / 6) });
      const turn = (a: number, b: number) => a * b < 0 && Math.abs(a - b) > 4;
      if (turn(o.x, v.x) || turn(o.z, v.z)) this.g.audio.play('ball_wall', { pos: this.wp, vol: Math.min(1, Math.hypot(o.x, o.z) / 12) });
    }
    this.hit = false;
    o.copy(v);
  }
  private play(dt: number) {
    const b = this.ball,
      me = this.me;
    if (!b || !this.bm || dt <= 0) return;
    const t = b.translation(),
      v = b.linvel();
    this.wp.set(t.x, t.y, t.z);
    this.inn(this.bp, this.wp);
    this.innV(this.bv, _v.set(v.x, v.y, v.z));
    if (me) {
      this.inn(me.pos, this.g.player.position);
      this.innV(me.vel, this.g.player.velocity);
    }
    if (this.other) this.y = this.low(this.bp.x, this.bp.z);
    this.knock();
    const low = this.bp.y < this.y + 0.2;
    b.setLinearDamping(low ? 0.55 : 0.06);
    this.hold -= dt;
    if (this.only && (this.only.t -= dt) <= 0) this.only = null;
    for (const m of this.men) {
      this.inn(m.pos, m.p!.position);
      _v.copy(m.pos).sub(m.face).divideScalar(dt);
      m.face.copy(m.pos);
      if (_v.lengthSq() < 90) m.vel.lerp(_v, 0.25);
      if (m.kick) this.advance(m, dt);
      m.block = m.out ? 1 : m.block - dt;
    }
    if (me) me.block -= dt;
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait <= 0 && this.over > 0) this.wait = 9;
    } else this.contact(dt, low);
    this.rules();
    const a = 1 - this.g.physics.alpha,
      q = b.rotation();
    this.bm.position.set(this.bp.x - this.cx - (this.bv.x * a) / 60, this.bp.y - (low ? 0 : (this.bv.y * a) / 60), this.bp.z - this.cz - (this.bv.z * a) / 60);
    this.bm.quaternion.set(q.x, q.y, q.z, q.w).premultiply(_q.setFromAxisAngle(UP, -this.turn));
  }
  /** Who touches the ball: dribbling, tackles and saves. */
  private contact(dt: number, low: boolean) {
    const all = this.me ? [...this.men, this.me] : this.men,
      sp = Math.hypot(this.bv.x, this.bv.z);
    for (const m of this.men)
      if (m.keeper && m.block <= 0 && sp > 6 && flat(m.pos, this.bp) < 1.15 && this.bp.y < this.y + 1.85 && this.bv.x * sgn(m.side) < 0) {
        m.block = 0.8;
        if (Math.random() < clamp(1.02 - sp * 0.027, 0.3, 0.8) + (m.side ? 0.1 * this.skill : 0)) {
          this.send(m, -this.bv.x * 0.22, 1.4, (this.bp.z - m.pos.z) * 3 + (Math.random() - 0.5) * 3, 0.5);
          void m.p?.rig?.play('block', { upper: true, loop: false, to: 0.5, fade: 0.05 });
          return;
        }
      }
    if (!low && this.bp.y > this.y + 0.6) {
      this.owner = null;
      return;
    }
    let near: Man | null = null,
      nd = 0.95;
    for (const m of all) {
      if (m.block > 0 || !this.may(m)) continue;
      const d = flat(m.pos, this.bp);
      if (d < nd) {
        nd = d;
        near = m;
      }
    }
    const o = this.owner;
    if (o && (flat(o.pos, this.bp) > 1.5 || o.block > 0)) this.owner = null;
    if (near && near !== this.owner) {
      if (!this.owner) {
        if (sp < 11 || near === this.me) {
          this.owner = near;
          this.hold = 0.35;
          this.g.audio.play('ball_kick', { pos: this.wp, vol: 0.3, rate: 1.15 });
        }
      } else if (this.owner.side !== near.side && this.hold <= 0 && Math.random() < dt * (near === this.me ? 7 : this.owner === this.me ? 1.7 : 2.5)) {
        this.owner.block = 0.7;
        this.owner = near;
        this.hold = 0.6;
        this.g.audio.play('ball_kick', { pos: this.wp, vol: 0.55 });
      }
    }
    const w = this.owner;
    if (!w) return;
    this.last = w;
    this.only = null;
    const vel = w.vel,
      s = Math.hypot(vel.x, vel.z),
      yaw = (w.p ? w.p.yaw : this.g.player.yaw) - this.turn;
    const f = 0.42 + s * 0.075,
      x = w.pos.x + Math.sin(yaw) * f - this.bp.x,
      z = w.pos.z + Math.cos(yaw) * f - this.bp.z;
    const k = 7 - Math.min(3.5, s * 0.55);
    _w.set(vel.x + x * k, Math.min(0, this.bv.y), vel.z + z * k);
    const e = 1 - Math.exp(-14 * dt);
    this.bv.x += (_w.x - this.bv.x) * e;
    this.bv.z += (_w.z - this.bv.z) * e;
    this.roll(this.bv.x, this.bv.y, this.bv.z);
  }
  private rules() {
    const x = this.bp.x - this.cx,
      z = this.bp.z - this.cz;
    if (this.bp.y < this.y - 3) {
      this.kickoff(1);
      return;
    }
    if (this.wait > 0) return;
    if (Math.abs(x) > HL + 0.14 && Math.abs(z) < GW && this.bp.y < this.y + GH) {
      this.goal(x < 0 ? 0 : 1);
      return;
    }
    if (Math.abs(z) > HW + 0.5) {
      const s = this.last?.side === 0 ? 1 : 0;
      this.put(this.bp.x, this.cz + Math.sign(z) * (HW - 0.2));
      this.only = { side: s, t: 6 };
      return;
    }
    if (Math.abs(x) > HL + 0.6) {
      const s = x < 0 ? 1 : 0;
      this.put(this.cx + Math.sign(x) * (HL - 2.5), this.cz + 2);
      this.only = { side: s, t: 6 };
    }
  }
  private goal(side: number) {
    this.roll(this.bv.x * 0.15, 0, this.bv.z * 0.15, false);
    this.owner = null;
    if (!this.me) {
      this.kickoff(1 - side);
      return;
    }
    const mine = side === 0,
      twice = mine && this.last === this.me && !!this.deal.far && this.from > this.deal.far;
    this.score[side] += twice ? 2 : 1;
    const end = this.score[side] >= this.deal.win;
    this.g.audio.play(mine ? 'ui_pass' : 'ui_objective');
    this.g.audio.play('cheer', { pos: this.wp, vol: mine ? 1 : 0.6 });
    for (const m of this.men) if (m.side === side && m.p) void m.p.play('cheer');
    if (mine) void this.L.hero.play('cheer');
    this.g.ui.hush();
    void this.g.ui.say(
      mine ? 'Your team' : 'Boy',
      twice
        ? ['From out there! That counts double!']
        : mine
        ? (
            [
              ['Goal!', 'گل!'],
              ['Goal! Did you see that?', 'گل! دیدی؟'],
              ['Goal! What a shot!', 'گل! چی شوتی!'],
            ] as Pair[]
          )[this.score[0] % 3]
        : this.other
          ? ['Goal for us! Wake up over there!']
          : ['Goal for us! Wake up, {uncle}!', 'گل زدیم! بیدار شو، کاکا!'],
      undefined,
      2,
    );
    if (end && this.other) this.whistle();
    else if (end) {
      this.g.ui.toast(mine ? ['You won', 'بردی'] : ['They won', 'آنها بردند'], [
        `${this.score[0]} to ${this.score[1]}. The boys want to play again tomorrow.`,
        `${digits(this.score[0])} بر ${digits(this.score[1])}. بچه‌ها صبا باز بازی می‌کنند.`,
      ]);
      this.over = 4;
      this.wait = 9;
    } else {
      this.kick(side);
    }
  }
  /** The end of a game away from Bamyan: by goals or by the clock. */
  private whistle() {
    const [a, b] = this.score,
      won = a > b;
    this.left = 0;
    this.over = 4;
    this.wait = 9;
    this.g.audio.play('whistle', { pos: this.g.player.position, vol: 0.8 });
    if (won) this.L.put('water');
    this.g.ui.toast(
      [won ? 'You won' : a < b ? 'They won' : 'Nobody won'],
      [`${a} to ${b}. ${won ? 'Somebody at the edge hands you a bottle of water.' : 'They want to play again tomorrow.'}`],
    );
  }
  /** Lets the ball lie in the net for a moment before the restart. */
  private kick(side: number) {
    this.wait = 9;
    setTimeout(() => {
      if (this.me && this.root && this.over <= 0) {
        for (const m of this.men) void m.p?.play(null);
        this.kickoff(1 - side);
      }
    }, 2200);
  }

  // ---- the boys ----
  private brain(m: Man, dt: number) {
    const p = m.p!,
      b = this.bp;
    const go = (x: number, z: number, s: number) => {
      const d = Math.hypot(x - m.pos.x, z - m.pos.z);
      p.tx = this.outX(x, z);
      p.tz = this.outZ(x, z);
      p.ts = d < 0.35 ? 0 : Math.min(s, 0.6 + d * 2);
    };
    p.look = this.wp;
    if (this.wait > 0) {
      if (this.wait > 5) return;
      go(m.home[0], m.home[1], 3.4);
      if (p.ts === 0) p.faceTo(this.wp);
      return;
    }
    p.faceTo(null);
    if (m.out) {
      go(this.cx + 4, this.cz - HW - 1.6, 1.6);
      if (p.ts === 0) p.faceTo(this.wp);
      return;
    }
    if (m.kick) {
      p.ts = 1.2;
      p.tx = this.wp.x;
      p.tz = this.wp.z;
      return;
    }
    m.think -= dt;
    const own = this.owner,
      dir = sgn(m.side),
      gx = this.goalX(m.side);
    const mates = this.men.filter((q) => q.side === m.side && !q.keeper && !q.out);
    if (m.keeper) {
      const mineX = this.goalX(1 - m.side),
        d = flat(m.pos, b);
      if (own === m) {
        if (m.think <= 0) {
          m.think = 0.7;
          this.swing(m, () => this.pass(m));
        }
        go(b.x + dir * 2, b.z, 1.5);
        return;
      }
      if (d < 4 && Math.abs(b.x - mineX) < 5.5 && this.may(m) && own?.side !== m.side) {
        go(b.x, b.z, 4);
        return;
      }
      go(mineX + dir * 1.1, this.cz + clamp((b.z - this.cz) * 0.45, -GW + 0.4, GW - 0.4), 3.6);
      if (p.ts === 0) p.faceTo(this.wp);
      return;
    }
    if (own === m) {
      const d = Math.abs(gx - m.pos.x),
        foe = this.near(m);
      if (m.think <= 0) {
        m.think = 0.3 + Math.random() * 0.3;
        if (d < 12 && Math.random() < (d < 7 ? 0.7 : 0.35)) {
          this.swing(m, () => {
            const z = this.cz + (Math.random() - 0.5) * 2 * (GW + 0.5),
              l = Math.hypot(gx - b.x, z - b.z),
              s = 11 + Math.random() * 4;
            this.send(m, ((gx - b.x) / l) * s, 1 + Math.random() * 2.4, ((z - b.z) / l) * s, 0.7);
          });
          return;
        }
        if ((foe < 2 && Math.random() < 0.4) || (this.me && m.side === 0 && Math.random() < 0.16)) {
          this.swing(m, () => this.pass(m));
          return;
        }
        if (Math.random() < 0.3) m.wide *= -1;
      }
      const swerve = foe < 3 ? m.wide * 3.5 : 0;
      go(m.pos.x + dir * 5, clamp(b.z + swerve + (this.cz - b.z) * (d < 10 ? 0.5 : 0.1), this.cz - HW + 1.5, this.cz + HW - 1.5), 3.3);
      return;
    }
    let first = m;
    for (const q of mates) if (flat(q.pos, b) < flat(first.pos, b)) first = q;
    const ours = own?.side === m.side || (this.only && this.only.side === m.side && own === null);
    if (first === m && !(own && own.side === m.side) && this.may(m)) {
      const lead = Math.min(0.5, flat(m.pos, b) * 0.08);
      go(b.x + this.bv.x * lead, b.z + this.bv.z * lead, m.side ? 3.95 + 0.45 * this.skill : 4.1);
      return;
    }
    /* the third man of a team stays behind the two others */ if (mates.length > 2 - +(m.side === 0) && m === mates.filter((q) => q !== first).pop())
      go((b.x * 0.55 + this.goalX(1 - m.side) * 0.45), this.cz + clamp((b.z - this.cz) * 0.4, -6, 6), 3.4);
    else if (ours) go(clamp(b.x + dir * 6.5, this.cx - HL + 4, this.cx + HL - 4), this.cz + clamp((b.z - this.cz > 0 ? -1 : 1) * 5.5, -HW + 2, HW - 2), 3.5);
    else go((b.x + this.goalX(1 - m.side)) / 2, (b.z + this.cz) / 2 + m.wide * 2, 3.4);
    if (p.ts === 0) p.faceTo(this.wp);
  }
  private near(m: Man) {
    let d = 99;
    for (const q of this.me ? [...this.men, this.me] : this.men) if (q.side !== m.side && !q.out) d = Math.min(d, flat(q.pos, m.pos));
    return d;
  }
  hide() {
    if (this.ball) this.g.physics.world.removeRigidBody(this.ball);
    this.cols = this.cols.filter((c) => c.isValid());
    this.ball = null;
    this.bm = null;
    this.men = [];
    this.owner = this.last = null;
    super.hide();
  }
}
