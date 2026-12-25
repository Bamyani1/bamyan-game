import * as THREE from 'three';
import { G, RAPIER, SOLID, groups } from '../../core/physics';
import type { V3 } from '../../core/types';
import { boyFace, type Person } from '../../actors/person';
import { under, type Rig } from '../../actors/rig';
import type { Spot } from '../kit';
import { Act, type Info } from './act';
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
  _w = new THREE.Vector3();
let CX = 35,
  CZ = -345,
  TURN = 0,
  TC = 1,
  TS = 0;
/** From the frame of the pitch to the world, and back. */
const outX = (x: number, z: number) => CX + (x - CX) * TC + (z - CZ) * TS,
  outZ = (x: number, z: number) => CZ - (x - CX) * TS + (z - CZ) * TC,
  inn = (o: V3, p: V3) => {
    const x = p.x - CX,
      z = p.z - CZ;
    return o.set(CX + x * TC - z * TS, p.y, CZ + x * TS + z * TC);
  },
  innV = (o: V3, v: V3) => o.set(v.x * TC - v.z * TS, v.y, v.x * TS + v.z * TC),
  UP = new THREE.Vector3(0, 1, 0),
  _q = new THREE.Quaternion();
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
}
const goalX = (side: number) => CX + (side ? HL : -HL),
  sgn = (side: number) => (side ? 1 : -1);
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
    const a = this.g.world.anchor('football_centre', CX, CZ);
    CX = a.x;
    CZ = a.z;
    TURN = a.yaw ? a.yaw + Math.PI / 2 : 0;
    TC = Math.cos(TURN);
    TS = Math.sin(TURN);
    return { x: a.x, z: a.z, y: this.g.world.heightAt(a.x, a.z), yaw: TURN - Math.PI / 2 };
  }
  label(): Pair {
    return ['Join the football', 'همرای‌شان فوتبال کن'];
  }
  build(root: THREE.Group) {
    root.position.set(CX, 0, CZ);
    root.rotation.y = TURN;
    root.updateMatrixWorld(true);
    const y = (this.y = this.g.world.heightAt(CX, CZ));
    const f = football();
    this.bm = mesh(f.geo, f.mat, 0, y + 0.11, 0, root);
    this.bm.receiveShadow = true;
    const W = this.g.physics.world;
    this.ball = W.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(CX, y + 0.2, CZ)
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
      const p = this.boy(side, CX + u, CZ + v);
      const m: Man = {
        p,
        side,
        keeper,
        home: [CX + u, CZ + v],
        pos: inn(V(0, 0, 0), p.position),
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
    this.kickoff(1);
  }
  private boy(side: number, x: number, z: number) {
    const k = this.people.length;
    const n = this.g.npcs.spawn({
      model: 'boy',
      name: side ? 'Boy' : 'Your team',
      x: outX(x, z),
      z: outZ(x, z),
      yaw: TURN + (side ? Math.PI / 2 : -Math.PI / 2),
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
    b.setTranslation({ x: outX(x, z), y: this.y + 0.12, z: outZ(x, z) }, true);
    this.wp.set(outX(x, z), this.y + 0.12, outZ(x, z));
    b.setLinvel({ x: 0, y: 0, z: 0 }, true);
    b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.bp.set(x, this.y + 0.12, z);
    this.bv.set(0, 0, 0);
    this.hit = true;
    this.owner = null;
  }
  /** Everybody goes home; `side` starts with the ball. */
  private kickoff(side: number) {
    this.put(CX, CZ);
    if (this.me) this.g.audio.play('whistle', { pos: V(CX, this.y + 1.5, CZ), vol: 0.7 });
    this.wait = 2.2;
    this.only = { side, t: 5 };
    if (this.me) {
      this.aim = 9;
      this.g.ui.mark({ id: 'net', pos: V(outX(goalX(0), CZ), this.y + GH + 1.7, outZ(goalX(0), CZ)), kind: 'place', label: ['Shoot here', 'اینجا بزن'] });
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
    this.me = {
      p: null,
      side: 0,
      keeper: false,
      home: [CX + 3, CZ - 2],
      pos: inn(V(0, 0, 0), this.g.player.position),
      vel: innV(V(0, 0, 0), this.g.player.velocity),
      kick: null,
      think: 0,
      wide: 1,
      face: V(0, 0, 0),
      block: 0,
    };
    this.kickoff(0);
    this.g.player.camera.yaw = TURN - Math.PI / 2;
    this.g.ui.mark({ id: 'ball', pos: () => this.wp, kind: 'objective' });
    void this.g.ui.say('Boy', ['You are on our team! Shoot at the goal in front of you!', 'تو در تیم مایی! طرف گل پیش رویت بزن!'], undefined, 3);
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
    this.play(dt);
    if (this.aim > 0 && (this.aim -= dt) <= 0) this.g.ui.unmark('net');
    this.L.rest(-dt * 0.03);
    const far = Math.hypot(this.g.player.position.x - CX, this.g.player.position.z - CZ) > 34;
    this.away = far ? this.away + dt : 0;
    if (this.away > 2) {
      this.g.ui.toast(['Football', 'فوتبال'], ['The boys play on without you.', 'بچه‌ها بی تو بازی می‌کنند.']);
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
        title: ['Football', 'فوتبال'],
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
    if (this.clock > 40 || this.score[0]) {
      this.L.done('football', this.score[0]);
      this.L.friend('The boys at the pitch', 1);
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
    const X = x * TC + z * TS,
      Z = z * TC - x * TS,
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
    const yaw = this.g.player.camera.yaw - TURN;
    let dx = Math.sin(yaw),
      dz = Math.cos(yaw);
    const gx = goalX(0),
      tx = gx - this.bp.x,
      d = Math.abs(tx);
    if (dx < -0.2 && tx < 0) {
      const zAt = this.bp.z + (dz / dx) * tx,
        aim = clamp(zAt, CZ - GW + 0.35, CZ + GW - 0.35);
      if (Math.abs(zAt - aim) < 3.5) {
        const l = Math.hypot(tx, aim - this.bp.z);
        dx = tx / l;
        dz = (aim - this.bp.z) / l;
      }
    }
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
    const yaw = m.p ? 0 : this.g.player.camera.yaw - TURN;
    for (const q of all) {
      if (q === m || q.side !== m.side) continue;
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
    inn(this.bp, this.wp);
    innV(this.bv, _v.set(v.x, v.y, v.z));
    if (me) {
      inn(me.pos, this.g.player.position);
      innV(me.vel, this.g.player.velocity);
    }
    this.knock();
    const low = this.bp.y < this.y + 0.2;
    b.setLinearDamping(low ? 0.55 : 0.06);
    this.hold -= dt;
    if (this.only && (this.only.t -= dt) <= 0) this.only = null;
    for (const m of this.men) {
      inn(m.pos, m.p!.position);
      _v.copy(m.pos).sub(m.face).divideScalar(dt);
      m.face.copy(m.pos);
      if (_v.lengthSq() < 90) m.vel.lerp(_v, 0.25);
      if (m.kick) this.advance(m, dt);
      m.block -= dt;
    }
    if (me) me.block -= dt;
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait <= 0 && this.over > 0) this.wait = 9;
    } else this.contact(dt, low);
    this.rules();
    const a = 1 - this.g.physics.alpha,
      q = b.rotation();
    this.bm.position.set(this.bp.x - CX - (this.bv.x * a) / 60, this.bp.y - (low ? 0 : (this.bv.y * a) / 60), this.bp.z - CZ - (this.bv.z * a) / 60);
    this.bm.quaternion.set(q.x, q.y, q.z, q.w).premultiply(_q.setFromAxisAngle(UP, -TURN));
  }
  /** Who touches the ball: dribbling, tackles and saves. */
  private contact(dt: number, low: boolean) {
    const all = this.me ? [...this.men, this.me] : this.men,
      sp = Math.hypot(this.bv.x, this.bv.z);
    for (const m of this.men)
      if (m.keeper && m.block <= 0 && sp > 6 && flat(m.pos, this.bp) < 1.15 && this.bp.y < this.y + 1.85 && this.bv.x * sgn(m.side) < 0) {
        m.block = 0.8;
        if (Math.random() < clamp(1.02 - sp * 0.027, 0.3, 0.8)) {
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
      yaw = (w.p ? w.p.yaw : this.g.player.yaw) - TURN;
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
    const x = this.bp.x - CX,
      z = this.bp.z - CZ;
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
      this.put(this.bp.x, CZ + Math.sign(z) * (HW - 0.2));
      this.only = { side: s, t: 6 };
      return;
    }
    if (Math.abs(x) > HL + 0.6) {
      const s = x < 0 ? 1 : 0;
      this.put(CX + Math.sign(x) * (HL - 2.5), CZ + 2);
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
    this.score[side]++;
    const mine = side === 0,
      end = this.score[side] >= WIN;
    this.g.audio.play(mine ? 'ui_pass' : 'ui_objective');
    this.g.audio.play('cheer', { pos: this.wp, vol: mine ? 1 : 0.6 });
    for (const m of this.men) if (m.side === side && m.p) void m.p.play('cheer');
    if (mine) void this.L.hero.play('cheer');
    this.g.ui.hush();
    void this.g.ui.say(
      mine ? 'Your team' : 'Boy',
      mine
        ? (
            [
              ['Goal!', 'گل!'],
              ['Goal! Did you see that?', 'گل! دیدی؟'],
              ['Goal! What a shot!', 'گل! چی شوتی!'],
            ] as Pair[]
          )[this.score[0] % 3]
        : ['Goal for us! Wake up, uncle!', 'گل زدیم! بیدار شو، کاکا!'],
      undefined,
      2,
    );
    if (end) {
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
      p.tx = outX(x, z);
      p.tz = outZ(x, z);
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
    if (m.kick) {
      p.ts = 1.2;
      p.tx = this.wp.x;
      p.tz = this.wp.z;
      return;
    }
    m.think -= dt;
    const own = this.owner,
      dir = sgn(m.side),
      gx = goalX(m.side);
    const mates = this.men.filter((q) => q.side === m.side && !q.keeper);
    if (m.keeper) {
      const mineX = goalX(1 - m.side),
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
      go(mineX + dir * 1.1, CZ + clamp((b.z - CZ) * 0.45, -GW + 0.4, GW - 0.4), 3.6);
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
            const z = CZ + (Math.random() - 0.5) * 2 * (GW + 0.5),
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
      go(m.pos.x + dir * 5, clamp(b.z + swerve + (CZ - b.z) * (d < 10 ? 0.5 : 0.1), CZ - HW + 1.5, CZ + HW - 1.5), 3.3);
      return;
    }
    let first = m;
    for (const q of mates) if (flat(q.pos, b) < flat(first.pos, b)) first = q;
    const ours = own?.side === m.side || (this.only && this.only.side === m.side && own === null);
    if (first === m && !(own && own.side === m.side) && this.may(m)) {
      const lead = Math.min(0.5, flat(m.pos, b) * 0.08);
      go(b.x + this.bv.x * lead, b.z + this.bv.z * lead, m.side ? 3.95 : 4.1);
      return;
    }
    if (ours) go(clamp(b.x + dir * 6.5, CX - HL + 4, CX + HL - 4), CZ + clamp((b.z - CZ > 0 ? -1 : 1) * 5.5, -HW + 2, HW - 2), 3.5);
    else go((b.x + goalX(1 - m.side)) / 2, (b.z + CZ) / 2 + m.wide * 2, 3.4);
    if (p.ts === 0) p.faceTo(this.wp);
  }
  private near(m: Man) {
    let d = 99;
    for (const q of this.me ? [...this.men, this.me] : this.men) if (q.side !== m.side) d = Math.min(d, flat(q.pos, m.pos));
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
