import * as THREE from 'three';
import type { Game } from '../../core/types';
import type { Ambient, Soul } from '../ambient';
import type { Front } from '../../world/town/fronts';
import type { Stall } from '../../world/town/stalls';
import { BAZAAR } from '../people';
import { PLACES, type Part, type Place, type Who } from './scenes';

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
  private board: THREE.Group | null = null;
  /** what the keeper sees when he is alone */ private street = new THREE.Vector3();
  constructor(
    private g: Game,
    private amb: Ambient,
    readonly p: Place,
  ) {
    const F = amb.folk;
    if (p.kind === 'shop') this.f = F.fronts!.list.find((f) => placeOf('shop', f.u.x, f.u.z) === p) ?? null;
    if (p.kind === 'stall') this.q = F.stalls!.list.find((q) => placeOf('stall', q.x, q.z) === p) ?? null;
    const [x, z] = this.at(this.f ? this.f.u.w / 2 : (p.chess?.[0] ?? 0), 0.4),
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
    const [a, b] = this.p.hours ?? [0, 24];
    return h >= a && h < b;
  }
  mine(s: Soul) {
    for (const q of this.men.values()) if (q === s) return true;
    return false;
  }
  /** At his post, with nothing else to do. */
  ready(who: Who) {
    const s = this.men.get(who),
      p = s?.p;
    return !!s && !!p?.rig && AT_HOME.test(s.job) && !s.steps && !s.dest && !p.act && this.sound(s) && this.off(s) < 0.7;
  }
  /** Neither hurt nor running nor ducking. */
  sound(s: Soul) {
    const p = s.p;
    return !p.gone && !p.down && !p.fleeing && !p.floored && (p.rig?.crouch ?? 0) < 0.15;
  }
  private off(s: Soul) {
    return Math.hypot(s.p.position.x - s.hx, s.p.position.z - s.hz);
  }
  /** A few times a second while the player is near. `asked`: he is speaking with this one. */
  tick(asked: unknown) {
    const now = this.g.time,
      open = this.open();
    for (const m of this.p.men) {
      let s = this.men.get(m.who);
      if (s && (!this.amb.souls.includes(s) || (s.job === 'walk' && !s.dest))) {
        if (!s.p.gone || s.p.down) this.away.set(m.who, now + AWAY);
        this.men.delete(m.who);
        s = undefined;
      }
      if (!s && open && (this.away.get(m.who) ?? 0) < now) s = this.bring(m);
      if (s && m.sits && !open && !s.steps) this.amb.folk.stroll(s);
    }
    if (this.p.chess) this.lay(this.p.men.every((m) => this.men.get(m.who)?.job === 'sit'));
    for (const s of this.men.values()) {
      if (s.p === asked || s.job === 'sit' || !AT_HOME.test(s.job) || s.steps || !this.sound(s)) continue;
      const o = [...this.men.values()].find((q) => q !== s && AT_HOME.test(q.job) && !q.steps && this.sound(q));
      s.p.faceTo(o ? o.p.position : s.job === 'shop' ? this.street : null);
      if (this.off(s) > 0.3) s.p.goBack(s.hx, s.hz);
    }
  }
  /** The board lies there while they play, and is gone after them when nobody looks. */
  private lay(on: boolean) {
    const c = this.p.chess;
    if (!c || !!this.board === on) return;
    const A = this.amb,
      [x, z] = this.at(...c),
      y = this.g.world.floorAt(x, z, this.g.world.heightAt(x, z) + 0.6);
    if (!on) {
      if (!A.unseen(x, y, z)) return;
      this.board!.removeFromParent();
      this.board = null;
      return;
    }
    const o = (this.board = new THREE.Group());
    o.position.set(x, y + 0.01, z);
    o.rotation.y = Math.atan2(this.p.ax ?? 1, this.p.az ?? 0);
    this.g.scene.add(o);
    void this.g.assets.instance('props/chess_board.glb').then((m) => {
      if (!m || this.board !== o) return;
      m.scale.setScalar(0.9);
      o.add(m);
      this.g.engine.adopt(o);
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
      const [a, b] = this.at(m.sits ? this.p.chess![0] : m.at[0], m.sits ? m.at[1] : -1),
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
        rests(s);
      } else {
        const r = A.wayside(x, z, 22, 60);
        if (!r) return;
        const q = (s = A.add('walk', B.model, r.x, r.z, r.yaw, { ...o, road: r.road, k: r.k, dir: r.dir, off: r.off }, look));
        q.dest = { x, z, r: 13, go: () => F.plan(q, [F.walk(q, x, z, 0.15), F.turn(q, yaw), F.run(() => rests(q))]) };
      }
    }
    if (s) this.men.set(m.who, s);
    return s;
  }
}
