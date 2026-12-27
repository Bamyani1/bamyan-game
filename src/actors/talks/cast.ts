import * as THREE from 'three';
import type { Game } from '../../core/types';
import type { Ambient, Soul } from '../ambient';
import type { Front } from '../../world/town/fronts';
import type { Stall } from '../../world/town/stalls';
import { BAZAAR } from '../people';
import { PLACES, type Part, type Place, type Who } from './scenes';
import { Donkey, eggs, tray } from './things';

const AT_HOME = /^(shop|stand|sit)$/,
  /** a man who was scared off or hurt is not back before, in seconds */ AWAY = 240;
const placeOf = (kind: Place['kind'], x: number, z: number) => PLACES.find((p) => p.kind === kind && Math.hypot(p.x - x, p.z - z) < 1.5);
/** The man who keeps this shop or stall because he speaks there. */
export function keeps(kind: 'shop' | 'stall', x: number, z: number) {
  const m = placeOf(kind, x, z)?.men.find((q) => !q.at);
  return m && BAZAAR[m.who];
}
/** The men of one place: each at his post while it is open, turned to each other. */
export class Cast {
  men = new Map<Who, Soul>();
  /** nobody speaks here before */ rest = 0;
  readonly x: number;
  readonly z: number;
  private f: Front | null = null;
  private q: Stall | null = null;
  private away = new Map<Who, number>();
  private thing: { remove(): void; update?(dt: number): void } | null = null;
  /** what the keeper sees when he is alone */ private street = new THREE.Vector3();
  constructor(
    private g: Game,
    private amb: Ambient,
    readonly p: Place,
  ) {
    const F = amb.folk;
    if (p.kind === 'shop') this.f = F.fronts!.list.find((f) => placeOf('shop', f.u.x, f.u.z) === p) ?? null;
    if (p.kind === 'stall') this.q = F.stalls!.list.find((q) => placeOf('stall', q.x, q.z) === p) ?? null;
    const [x, z] = this.at(
        this.f ? this.f.u.w / 2 : (p.thing?.[1] ?? p.men[0].at?.[0] ?? 0),
        this.p.thing?.[2] ?? (p.kind === 'ground' ? p.men[0].at?.[1] : undefined) ?? 0.4,
      ),
      [a, b] = this.at(this.f ? this.f.u.w / 2 : 0, 6);
    this.x = x;
    this.z = z;
    this.street.set(a, 0, b);
  }
  /** The place is really there in this world. */
  get real() {
    return this.p.kind === 'ground' || !!this.f || !!this.q;
  }
  at(a: number, c: number): [number, number] {
    const F = this.amb.folk,
      { x, z, ax = 1, az = 0 } = this.p;
    return this.f ? F.fronts!.at(this.f.u, a, c) : this.q ? F.stalls!.at(this.q, a, c) : [x + ax * a - az * c, z + az * a + ax * c];
  }
  open() {
    const F = this.amb.folk,
      f = this.f,
      h = this.g.sky.time;
    if (f) return f.k < 0.05 && f.to === 0 && !f.held && F.fronts!.open(f);
    if (this.q) return !this.q.gone && F.stalls!.open(this.q);
    const [a, b] = this.p.hours ?? [0, 24],
      T = this.g.town?.state;
    return h >= a && h < b && !(this.p.banned && (T === 'occupied' || T === 'retaken'));
  }
  mine(s: Soul) {
    for (const q of this.men.values()) if (q === s) return true;
    return false;
  }
  /** At his post, with nothing else to do. */
  ready(who: Who) {
    const s = this.men.get(who),
      p = s?.p;
    if (!s || !p?.rig || !this.sound(s)) return false;
    return s.job === 'carry' || (AT_HOME.test(s.job) && !s.steps && !s.dest && !p.act && this.off(s) < 0.7);
  }
  /** Neither hurt nor running nor ducking. */
  sound(s: Soul) {
    const p = s.p;
    return !p.gone && !p.down && !p.fleeing && !p.floored && (p.rig?.crouch ?? 0) < 0.15;
  }
  private off(s: Soul) {
    return Math.hypot(s.p.position.x - s.hx, s.p.position.z - s.hz);
  }
  /** A few times a second while the player is near. `asked`: he is speaking with this one. `busy`: one of them has the word and looks where he likes. */
  tick(asked: unknown, busy = false) {
    const now = this.g.time,
      open = this.open();
    for (const m of this.p.men) {
      let s = this.men.get(m.who);
      if (s && (!this.amb.souls.includes(s) || (s.job === 'walk' && !s.dest))) {
        if (!s.p.gone || s.p.down) this.away.set(m.who, now + AWAY);
        else if (m.walks) this.away.set(m.who, now + 60);
        this.men.delete(m.who);
        s = undefined;
      }
      if (!s && open && (this.away.get(m.who) ?? 0) < now) s = this.bring(m);
      if (s && m.at && !m.walks && !open && !s.steps && AT_HOME.test(s.job)) this.leave(s);
    }
    if (this.p.thing) this.lay(this.p.men.some((m) => m.sits) ? this.p.men.every((m) => this.men.get(m.who)?.job === 'sit') : open);
    if (busy) return;
    for (const s of this.men.values()) {
      if (s.p === asked || s.job === 'sit' || !AT_HOME.test(s.job) || s.steps || !this.sound(s)) continue;
      const o = [...this.men.values()].find((q) => q !== s && AT_HOME.test(q.job) && !q.steps && this.sound(q));
      s.p.faceTo(o ? o.p.position : s.job === 'shop' ? this.street : null);
      if (this.off(s) > 0.3) s.p.goBack(s.hx, s.hz);
    }
  }
  /** Evening: he goes home, with what is his. */
  private leave(s: Soul) {
    s.p.faceTo(null);
    this.amb.folk.stroll(s);
    if (s.p.carry) s.job = 'carry';
  }
  /** The board lies there while they play, the table and the donkey stand there while their men are about; they come and go when nobody looks. */
  private lay(on: boolean) {
    const [what, a, c, turn = 0] = this.p.thing!;
    if (!!this.thing === on) return;
    const A = this.amb,
      g = this.g,
      [x, z] = this.at(a, c),
      y = g.world.floorAt(x, z, g.world.heightAt(x, z) + 0.6);
    if ((!on || what !== 'chess_board') && !A.fresh && !A.unseen(x, y, z)) return;
    if (!on) {
      this.thing!.remove();
      this.thing = null;
      return;
    }
    const yaw = Math.atan2(this.p.ax ?? 1, this.p.az ?? 0) + turn;
    if (what === 'donkey') {
      this.thing = new Donkey(g, x, z, yaw);
      return;
    }
    const o = new THREE.Group();
    this.thing = { remove: () => o.removeFromParent() };
    o.position.set(x, y + 0.01, z);
    o.rotation.y = what === 'chess_board' ? yaw : yaw - Math.PI / 2;
    g.scene.add(o);
    void g.assets.instance(`props/${what}.glb`).then((m) => {
      if (!m || !o.parent) return;
      if (what === 'chess_board') m.scale.setScalar(0.9);
      o.add(m);
      g.engine.adopt(o);
    });
  }
  private bring(m: Part): Soul | undefined {
    const A = this.amb,
      F = A.folk,
      w = this.g.world,
      c = this.g.camera.position,
      see = (x: number, z: number) => A.fresh || A.hidden(x, w.heightAt(x, z), z, Math.hypot(x - c.x, z - c.z));
    let s: Soul | undefined;
    if (!m.at) {
      const f = this.f,
        q = this.q,
        have = () => A.souls.find((o) => (f ? F.front(o) === f : o.stall === q));
      s = have();
      if (!s && f) F.keeper(f.u.x, f.u.z, see);
      if (!s && q) F.seller(q.x, q.z, see);
      s ??= have();
    } else {
      const B = BAZAAR[m.who],
        [x, z] = this.at(...m.at),
        look = '#' + B.look,
        o = { key: 'talk:' + m.who, title: m.title };
      if (A.souls.some((q) => q.key === o.key)) return;
      if (m.walks) return this.send(m, o, look);
      const [a, b] = this.at(m.sits ? this.p.thing![1] : m.at[0], m.sits ? m.at[1] : this.p.kind === 'ground' ? 9 : -1),
        yaw = Math.atan2(a - x, b - z),
        rests = (q: Soul) => {
          q.job = m.sits ? 'sit' : 'stand';
          q.p.stays = true;
          q.hx = x;
          q.hz = z;
          if (m.sits) void q.p.play('sit_ground', { loop: true });
        };
      if (see(x, z)) {
        s = A.add(m.sits ? 'sit' : 'stand', B.model, x, z, yaw, o, look);
        this.give(s, m);
        rests(s);
      } else {
        const r = A.wayside(x, z, 22, 60);
        if (!r) return;
        const q = (s = A.add('walk', B.model, r.x, r.z, r.yaw, { ...o, road: r.road, k: r.k, dir: r.dir, off: r.off }, look));
        this.give(q, m);
        q.dest = { x, z, r: 13, go: () => F.plan(q, [F.walk(q, x, z, 0.15), F.turn(q, yaw), F.run(() => rests(q))]) };
      }
    }
    if (s) this.men.set(m.who, s);
    return s;
  }
  private give(s: Soul, m: Part) {
    if (!m.has) return;
    const o = m.has === 'eggs' ? eggs() : tray(this.g);
    s.p.carry = 1;
    s.p.root.add(o);
    s.p.held = { o, k: 'both', off: new THREE.Matrix4() };
    this.g.engine.adopt(o);
  }
  /** He walks through the bazaar, towards the player when he comes into it. */
  private send(m: Part, o: Partial<Soul>, look: string) {
    const A = this.amb,
      P = this.g.player.position,
      r = this.g.world.urbanAt(P.x, P.z) > 0.4 && (A.wayside(P.x, P.z, 26, 46) ?? A.wayside(P.x, P.z, 26, 70));
    if (!r) return;
    const s = A.add('carry', BAZAAR[m.who].model, r.x, r.z, r.yaw, { ...o, road: r.road, k: r.k, dir: r.dir, off: r.off, t: 300 }, look);
    this.give(s, m);
    this.men.set(m.who, s);
    return s;
  }
}
