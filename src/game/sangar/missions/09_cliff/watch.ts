import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import { SOLID } from '../../../../core/physics';
import type { Pair } from '../../../../core/read';
import type { Npc, V3 } from '../../../../core/types';
import { lantern, type Lantern } from '../../../chapter2/night';
import type { Run } from '../../../run';
import { THEM } from '../../words';

/** Men who keep watch without a weapon in their hands: they walk a short round, look and listen. Nobody shoots near the charges. */
export interface Stand {
  x: number;
  y: number;
  z: number;
  /** where he looks while he stands */ yaw: number;
  wait: number;
}
const SIGHT = 11,
  LOW = 0.6,
  HALF = 0.9;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
  V = () => new THREE.Vector3(),
  a = V(),
  b = V();
export interface Ways {
  /** the label at his back */ hold: Pair;
  heard: Pair;
  held: (w: Watchman) => void;
  caught: () => void;
}
export class Watchman {
  n: Person;
  private lamp: Lantern;
  private i = 0;
  private t: number;
  private going = false;
  /** 0..1, how sure he is */ sus = 0;
  out = false;
  sees = false;
  private eye = 0;
  private said = false;
  private stirs = 0;
  constructor(
    private m: Run,
    private w: Ways,
    id: string,
    private round: Stand[],
    look: number,
    private asleep = false,
  ) {
    const p = round[0],
      g = m.g;
    this.t = p.wait;
    this.n = m.person(id, look % 2 ? 'looter_b' : 'looter_a', THEM.one, p, {
      look: 50 + (look % 5),
      anim: asleep ? 'sit_ground' : undefined,
    }) as unknown as Person;
    (this.n as { foe?: boolean }).foe = true;
    this.lamp = lantern(m, this.n as unknown as Npc);
    if (asleep) {
      this.lamp.end();
      this.n.act = (r) => {
        r.bend = 0.42;
      };
    }
    g.interact.add({
      id,
      pos: () => this.n.position,
      r: 1.7,
      label: w.hold,
      priority: 6,
      enabled: () => !this.out && !asleep && this.behind() && g.player.state === 'foot' && this.sus < 0.6,
      run: () => this.hold(),
    });
    g.ui.mark({ id, pos: () => this.n.position, kind: 'enemy', facing: () => this.n.yaw, sight: asleep ? 0 : SIGHT, near: 14 });
    m.after(() => this.off(), true);
  }
  private off() {
    this.m.g.interact.remove(this.n.id);
    this.m.g.ui.unmark(this.n.id);
  }
  private behind() {
    const P = this.m.g.player.position,
      p = this.n.position;
    return Math.sin(this.n.yaw) * (P.x - p.x) + Math.cos(this.n.yaw) * (P.z - p.z) < 0.1 && Math.abs(P.y - p.y) < 1.3;
  }
  private hold() {
    this.out = true;
    this.off();
    this.n.faceTo(null);
    this.w.held(this);
  }
  /** The lantern goes out and his body is his own again. */
  free() {
    this.lamp.end();
    this.n.act = null;
  }
  /** He sits against the wall, tied, and sleeps until the morning. */
  sleep(at?: Stand) {
    this.out = true;
    this.off();
    this.free();
    const n = this.n;
    if (at) {
      n.position.set(at.x, at.y, at.z);
      n.yaw = at.yaw;
    }
    void n.play('sit_ground', { loop: true });
    n.act = (r) => {
      r.bend = 0.42;
      for (const s of [0, 1]) {
        const q = r.palms[s];
        q.w = q.dir = 1;
        q.grip = 0.8;
        r.local('Pelvis', q.p);
        q.p.x += s ? -0.05 : 0.05;
        q.p.y += 0.14;
        q.p.z += 0.3;
        q.f.set(s ? 0.8 : -0.8, -0.2, 0.55).normalize();
        q.n.set(0, -1, 0.2).normalize();
      }
    };
  }
  tick(dt: number) {
    if (this.out) return;
    const g = this.m.g,
      P = g.player,
      p = this.n.position,
      far = p.distanceTo(P.position),
      pace = Math.hypot(P.velocity.x, P.velocity.z);
    if ((this.eye -= dt) <= 0) {
      this.eye = 0.12;
      this.sees = !this.asleep && this.see(far);
    }
    const loud = P.crouching || pace < 0.4 ? 0 : pace > 4.4 ? 11 : pace > 2 ? 6.5 : 3.2,
      near = Math.abs(P.position.y - p.y) < 3.4 && far < loud * (this.asleep ? 0.75 : 1);
    this.stirs = near ? this.stirs + dt : 0;
    const up = this.sees
      ? (1.5 - far / SIGHT) * (P.crouching ? 0.4 : 0.8) * (this.m.tries > 1 ? 0.6 : 1)
      : near
        ? (this.asleep ? 0.75 : 0.42) * (1.3 - far / loud)
        : -0.22;
    this.sus = Math.max(0, Math.min(1, this.sus + up * dt));
    if (this.sus >= 1) {
      this.w.caught();
      return;
    }
    if (this.sus > 0.35 && !this.asleep) {
      if (!this.said) {
        this.said = true;
        g.audio.play('cloth', { pos: p, vol: 0.7 });
      }
      this.n.faceTo(b.copy(P.position).clone());
      if (this.going) {
        this.going = false;
        void this.n.walkTo(p.x, p.z);
      }
      this.t = Math.max(this.t, 1.6);
      return;
    }
    if (this.said && this.sus < 0.12) {
      this.said = false;
      this.n.faceTo(null);
    }
    if (this.said || this.asleep || this.going || this.round.length < 2) {
      if (!this.said && !this.asleep && !this.going) this.look(this.round[this.i]);
      return;
    }
    if ((this.t -= dt) > 0) {
      this.look(this.round[this.i]);
      return;
    }
    this.i = (this.i + 1) % this.round.length;
    const q = this.round[this.i];
    this.going = true;
    this.n.faceTo(null);
    void this.n.walkTo(q.x, q.z, { stop: 0.35 }).then((ok) => {
      if (!this.going) return;
      this.going = false;
      this.t = ok ? q.wait : 0.4;
    });
  }
  private look(q: Stand) {
    this.n.faceTo(a.set(q.x + Math.sin(q.yaw) * 5, q.y + 1.4, q.z + Math.cos(q.yaw) * 5).clone());
  }
  private see(far: number) {
    const g = this.m.g,
      P = g.player,
      n = this.n;
    if (far > SIGHT * (P.crouching ? LOW : 1) || P.state === 'dead') return false;
    a.copy(n.position);
    a.y += 1.6;
    b.copy(P.position);
    b.y += P.crouching ? 0.8 : 1.35;
    b.sub(a);
    const l = b.length();
    b.divideScalar(l || 1);
    if (Math.abs(wrap(Math.atan2(b.x, b.z) - n.yaw)) > HALF && far > 0.8) return false;
    return !g.physics.raycast(a, b, l - 0.4, SOLID);
  }
}
/** The men of one part of the way, and the one line on the screen that says how sure they are. */
export class Watch {
  men: Watchman[] = [];
  private shown = false;
  constructor(
    private m: Run,
    private w: Ways,
  ) {
    m.each((dt) => this.tick(dt));
    m.after(() => m.g.ui.meter(null), true);
  }
  add(id: string, round: Stand[], look: number, asleep = false) {
    const q = new Watchman(this.m, this.w, id, round, look, asleep);
    this.men.push(q);
    return q;
  }
  quiet = false;
  /** after a new try nobody sees him for a moment */ private calm = 4;
  private tick(dt: number) {
    if (this.quiet) return;
    this.calm -= dt;
    let s = 0;
    for (const q of this.men) {
      if (this.calm > 0) q.sus = 0;
      q.tick(dt);
      if (!q.out) s = Math.max(s, q.sus);
    }
    if (s > 0.06) {
      this.shown = true;
      this.m.g.ui.meter(this.w.heard, s);
    } else if (this.shown) {
      this.shown = false;
      this.m.g.ui.meter(null);
    }
  }
}
