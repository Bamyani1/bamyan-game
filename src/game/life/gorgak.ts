import type * as THREE from 'three';
import type { Pair } from '../../core/read';
import { Wolf, wolfFile } from '../../world/animals/wolf';
import { tame } from '../../world/animals/crowd';
import type { Spot } from '../kit';
import { Gorgak } from '../team/wolf';
import { Act, type Info } from './act';
import { Pal } from './friend';
import type { Life } from './index';
/** Who goes along in free play: Gorgak, and Sohrab (friend.ts). Gorgak walks with Jan Mohsen, waits when he is told to, keeps out of the way while there is work to do, and can be left at home. He has nobody to warn of and nobody to go for. */

/** Work he would spoil by running along: he waits near by until it is done. */
const APART = ['herd', 'football', 'tour', 'kite'];
/** Nearer than this he is with him, m. */ const HERE = 14;
/** Further than this he does not run after him, m. */ const FAR = 90;
/** A race goes away with the hero and brings him back. */ const races = (a: Act) => !!(a as { races?: boolean }).races;
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

export class Along {
  wolf: Gorgak | null = null;
  readonly house: Kennel;
  readonly pal: Pal;
  /** he was told to wait here */ private waits = false;
  /** he waits for the end of this work, or until the camera is lowered */ private aside: Act | 'photo' | null = null;
  private asked = 0;
  private whistled = -9;
  constructor(private L: Life) {
    this.house = new Kennel(L, this);
    this.pal = new Pal(L);
  }
  /** He goes with Jan Mohsen; false: he is at home. */
  get on() {
    return !this.L.save.wolfHome;
  }
  /** What he does now, for tests. */ get state() {
    return !this.on ? 'home' : this.aside ? 'aside' : this.waits ? 'waits' : 'heel';
  }
  enter() {
    this.asked++;
    this.waits = false;
    this.pal.enter();
    if (!this.on) return;
    const P = this.L.g.player,
      p = P.position;
    void this.come(p.x + Math.cos(P.yaw) * 1.5, p.z - Math.sin(P.yaw) * 1.5, P.yaw);
    const shown = (this.L.save.shown ??= []);
    if (shown.includes('gorgak')) return;
    shown.push('gorgak');
    this.L.store();
    this.L.g.ui.later(['Gorgak comes along'], ['Press N and he waits here. Press N again and he comes back to you.']);
  }
  leave() {
    this.asked++;
    this.aside = null;
    this.drop();
    this.pal.leave();
  }
  /** His body, at this place. */
  async come(x: number, z: number, yaw: number) {
    const n = ++this.asked,
      f = await wolfFile(this.L.g);
    if (!f || n !== this.asked || !this.L.on) return null;
    this.drop();
    this.wolf = new Gorgak(this.L.g, new Wolf(f), { x, z, yaw }, { stroked: () => !this.L.cur /* E belongs to the work */ });
    tame.add(this.wolf.body);
    /* people in the bazaar have something to say about him */ this.talks.wolf = () => this.wolf && this.on ? this.wolf.position : null;
    return this.wolf;
  }
  drop() {
    if (!this.wolf) return;
    tame.delete(this.wolf.body);
    this.wolf.remove();
    this.wolf = null;
    this.talks.wolf = null;
    this.aside = null;
  }
  take() {
    delete this.L.save.wolfHome;
    this.waits = false;
    this.L.store();
    this.wolf?.heel();
  }
  /** Back to his place by the door. */
  send(to: Spot) {
    this.L.save.wolfHome = true;
    this.waits = false;
    this.L.store();
    if (this.wolf && flat(this.wolf.position, to) < 40) void this.wolf.stay(to.x, to.z, to.yaw, 'lie');
    else void this.come(to.x, to.z, to.yaw).then((w) => w?.stay(to.x, to.z, to.yaw, 'lie'));
  }
  update(dt: number) {
    const L = this.L,
      g = L.g,
      P = g.player,
      c = L.cur,
      w = this.on ? this.wolf : null,
      M = this.pal;
    if (!dt) return;
    const apart = c && (c.locks || races(c) || APART.includes(c.info.id)) ? c : P.camera.mode === 'photo' ? 'photo' : null;
    if (apart !== this.aside) {
      this.aside = apart;
      if (!apart) {
        if (!this.waits) w?.heel();
        M.aside(null);
      } else if (apart === 'photo') this.waits || this.behind(w);
      else if (races(apart)) void w?.stay();
      else this.makeRoom(apart, w);
    }
    if (g.input.pressed('KeyN') && (w || M.mate) && P.state === 'foot' && !P.vehicle && !apart && !g.ui.blocking && !L.blocked()) this.whistle(w);
    if (this.waits && !apart && !L.blocked()) {
      const far = Math.max(w ? flat(w.position, P.position) : 0, M.mate ? flat(M.mate.pos, P.position) : 0);
      /* they do not sit alone at the other end of the valley: a car or a long way, and they come after */ if (far > 160) this.call(false);
    }
    /* a taxi, a bed or a day trip took him far away: Gorgak is there too, not on the road for minutes */ if (
      w &&
      !apart &&
      !this.waits &&
      flat(w.position, P.position) > FAR &&
      Math.abs(P.vehicle?.speed ?? 0) < 4
    )
      this.bring(w);
    this.wolf?.update(dt);
    M.update(dt, !!c && races(c));
  }
  /** Puts him a few steps behind the hero, out of the picture. */
  private bring(w: Gorgak) {
    const P = this.L.g.player,
      p = P.position,
      yaw = P.camera.yaw,
      q = this.free(p, [6, 4, 2.5, 1.5], [3.1, 2.6, -2.6, 2.1, -2.1, 1.57, -1.57], yaw) ?? p;
    w.place(q.x, q.z, Math.atan2(p.x - q.x, p.z - q.z), p.y + 1);
  }
  /** While he takes a picture: beside and behind him, not before the lens. Turned round, he may still photograph them. */
  private behind(w: Gorgak | null) {
    const P = this.L.g.player,
      p = P.position,
      y = P.camera.yaw,
      q = this.free(p, [1.8, 2.6], [2.3, -2.3, 2.8, -2.8], y),
      r = this.free(p, [1.8, 2.6], [-2.3, -2.8, 2.8, 2.3], y);
    if (w) void (q ? w.stay(q.x, q.z, y) : w.stay());
    if (r) this.pal.aside(r);
  }
  /** First open place round this one, by distance and by angle from `yaw`. */
  private free(p: { x: number; y: number; z: number }, rs: number[], as: number[], yaw: number) {
    const nav = this.nav;
    for (const r of rs)
      for (const a of as) {
        const x = p.x + Math.sin(yaw + a) * r,
          z = p.z + Math.cos(yaw + a) * r;
        if (nav.open(p.x, p.z, x, z, p.y)) return { x, z };
      }
    return null;
  }
  private get talks() {
    return (this.L.g.npcs as unknown as { ambient: { talks: { wolf: (() => { x: number; z: number } | null) | null } } }).ambient.talks;
  }
  private get nav() {
    return (this.L.g.npcs as unknown as { nav: { open(x: number, z: number, X: number, Z: number, y: number): boolean } }).nav;
  }
  /** They go a few steps to the side, where they hide nothing of the work. */
  private makeRoom(c: Act, w: Gorgak | null) {
    const s = c.stand,
      nav = this.nav,
      pick = (p: { x: number; y: number; z: number }, not?: { x: number; z: number }) => {
        let best: { x: number; z: number } | null = null,
          least = 1e9;
        for (const r of [3.2, 4.2, 5.5])
          for (const a of [1.75, -1.75, 1.35, -1.35, 2.2, -2.2]) {
            const q = { x: s.x + Math.sin(s.yaw + a) * r, z: s.z + Math.cos(s.yaw + a) * r },
              d = flat(q, p) + r;
            if (d < least && (!not || flat(q, not) > 1.4) && nav.open(p.x, p.z, q.x, q.z, p.y)) {
              least = d;
              best = q;
            }
          }
        return best ?? { x: p.x, z: p.z };
      },
      q = w ? pick(w.position) : undefined;
    if (w && q) void w.stay(q.x, q.z, Math.atan2(s.x - q.x, s.z - q.z));
    if (this.pal.mate) this.pal.aside(pick(this.pal.mate.pos, q));
  }
  private whistle(w: Gorgak | null) {
    const g = this.L.g,
      p = g.player.position,
      m = this.pal.mate;
    if (g.time - this.whistled < 1.2) return;
    this.whistled = g.time;
    const near = (w && flat(w.position, p) < HERE) || (m && flat(m.pos, p) < HERE),
      who = w && m ? 'Gorgak and Sohrab' : w ? 'Gorgak' : 'Sohrab',
      two = !!w && !!m;
    if (!this.waits && near) {
      this.call(true);
      g.ui.toast([`${who} ${two ? 'wait' : 'waits'} here`], [`Press N and ${two ? 'they come' : 'he comes'} back to you.`]);
      return;
    }
    g.audio.play('horse_call', { pos: p });
    this.call(false);
    g.ui.toast([`${who} ${two ? 'are' : 'is'} coming`]);
  }
  /** Both wait here, or both come. */
  private call(wait: boolean) {
    this.waits = wait;
    if (this.on) void (wait ? this.wolf?.stay() : this.wolf?.heel());
    this.pal.wait(wait);
  }
}

/** His place by the door, where he is left and fetched. */
class Kennel extends Act {
  info: Info = {
    id: 'gorgak',
    title: 'Gorgak',
    icon: 'bed',
    note: ['Gorgak, the grey wolf, has his place here by the door. Take him along, or leave him at home.'],
  };
  locks = false;
  r = 2.6;
  constructor(
    L: Life,
    private A: Along,
  ) {
    super(L);
  }
  find(): Spot {
    /* in the yard, on the open ground beside the mattress, before the jars at the wall */ const h = this.L.stand('home', 60, -232),
      x = h.x + 3.2 * Math.cos(h.yaw),
      z = h.z - 3.2 * Math.sin(h.yaw);
    return { x, z, y: h.y, yaw: h.yaw + Math.PI };
  }
  label(): Pair {
    return this.A.on ? ['Leave Gorgak at home'] : ['Take Gorgak along'];
  }
  build(_root: THREE.Group) {
    if (!this.A.on) this.A.send(this.bed);
  }
  /** Where he lies: beside the player, not under his feet. */
  private get bed(): Spot {
    const q = this.w(0.3, 0, 1.5);
    return { x: q.x, y: q.y, z: q.z, yaw: this.spot.yaw + 1.9 };
  }
  begin() {
    if (this.A.on) this.A.send(this.bed);
    else this.A.take();
    this.L.finish();
  }
  hide() {
    if (!this.A.on) this.A.drop();
    super.hide();
  }
}
