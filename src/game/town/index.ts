import * as THREE from 'three';
import type { Pair } from '../../core/read';
import type { Game, System } from '../../core/types';
import type { Ambient, Soul } from '../../actors/ambient';
import { SCHOOLS } from '../../actors/day';
import { lamp, outside, spot } from '../kit';
import type { City, Town } from '../sangar/info';
import { Glow, glowSample, TONES } from '../sangar/glow';
import { samples } from '../sangar/props';
import { HERO } from '../sangar/words';
import type { Party } from './party';
import { Patrol } from './patrol';
import { PLACES } from './places';
import { Post } from './post';
import { BANNED, RULES } from './rules';
import { flat, Soldier } from './soldier';
import { horn, Roofs, sheet } from './things';
import type { Place, Rules, TownApi } from './types';
import { CALL, HINTS, LOUD, PHONE, SAY, type Hint } from './words';
const BUILD = 130,
  DROP = 155,
  HEAR = 170,
  R = Math.random,
  pick = <T>(a: readonly T[]) => a[Math.floor(R() * a.length)],
  TOLD = 'bamyan.sangar.told';
/** Between two hours, also over midnight. */
const within = (h: number, [a, b]: [number, number]) => (a > b ? h >= a || h < b : h >= a && h < b);
/** How a town lives in Sangar's free play: held by the Dark Army, or free. Everything stands only near the player and is gone when a mission begins. */
export class Occupation implements TownApi {
  state: Town | null = null;
  rules: Rules = RULES.free;
  /** the paper is stamped until curfew */ paper = false;
  /** he is in their hands, or asleep: the screen is black */ held = false;
  travelling = false;
  /** metres a second */ pace = 0;
  private place: Place = PLACES.bamyan!;
  private posts = new Map<number, Post>();
  private patrols: Patrol[] = [];
  private horns = new Map<number, THREE.Object3D>();
  private sheets: THREE.Mesh[] = [];
  private stakes = new THREE.Group();
  private glow: Glow;
  private roofs: Roofs;
  private told = new Set<string>();
  private hour = -1;
  private t = 0;
  private nextT = 0;
  private askT = 0;
  private token = 0;
  private last = new THREE.Vector3();
  private tune: { stop(fade?: number): void } | null = null;
  private ring: { stop(fade?: number): void } | null = null;
  private bowed = new Map<Soul, THREE.Vector3>();
  private usual: Pick<Ambient['day'], 'gift' | 'changed'> | null = null;
  constructor(readonly g: Game) {
    this.glow = new Glow(g);
    this.roofs = new Roofs(g);
    try {
      for (const k of JSON.parse(localStorage.getItem(TOLD) ?? '[]') as string[]) this.told.add(k);
    } catch {
      /* told again */
    }
  }
  get amb() {
    return (this.g.npcs as unknown as { ambient: Ambient }).ambient;
  }
  /** Curfew: whoever is seen is taken. */
  get strict() {
    return !this.g.world.atLakes && !!this.rules.curfew && within(this.g.sky.time, this.rules.curfew);
  }
  get hunted() {
    return !!this.state && (this.held || this.parties.some((p) => p.busy));
  }
  get chased() {
    return !!this.state && this.parties.some((p) => p.mode === 'chase' || p.mode === 'fight');
  }
  guards(p: { x: number; z: number } = this.g.player.position) {
    return Math.min(1e9, ...this.parties.flatMap((q) => q.up.map((m) => flat(m.pos, p))));
  }
  private get parties(): Party[] {
    return [...this.posts.values(), ...this.patrols];
  }
  init() {
    const g = this.g,
      bed = new THREE.Vector3();
    for (let i = 0; i < 10; i++) {
      const m = sheet();
      m.visible = false;
      this.sheets.push(m);
    }
    g.interact.add({
      id: 'town-paper',
      pos: () => this.table?.desk ?? _far,
      r: 3.1,
      label: ['Show the paper', 'کاغذ را نشان بده'],
      priority: 7,
      enabled: () => !!this.table && !this.paper && !this.strict && !this.held && g.player.state === 'foot',
      run: () => void this.stamp(),
    });
    g.interact.add({
      id: 'town-sleep',
      pos: () => {
        const s = spot(g, 'teahouse_door');
        return bed.set(s.x, s.y, s.z);
      },
      r: 2.6,
      label: ['Sleep until morning', 'تا صبح خو شو'],
      priority: 5,
      enabled: () => !!this.state && !this.held && (g.sky.time > 19.5 || g.sky.time < 5.5) && g.player.state === 'foot' && !this.parties.some((p) => p.busy),
      run: () => void this.sleep(),
    });
    g.on('player:dead', () => {
      /* in a free town the old free roam looks after him */ if (this.state && this.state !== 'free') void this.caught(null, 2.4);
    });
    g.on('npc:hit', (e) => {
      if (!this.state) return;
      const p = this.parties.find((q) => q.men.some((m) => m.n === (e.npc as unknown)));
      if (p && e.pos.distanceTo(g.player.position) < 6) for (const q of this.parties) if (q === p || (q.up[0] && flat(q.up[0].pos, e.pos) < 28)) q.struck();
    });
    const q = g.q.get('town') as Town | null;
    if (g.q.has('qa') && q && RULES[q])
      g.on('game:start', () =>
        setTimeout(() => {
          if (q !== 'free') (g.missions as unknown as { free: { leave(): void } }).free.leave();
          g.ui.reset();
          const s = outside(g);
          g.player.teleport(s.x, s.z, s.yaw, s.y);
          g.player.camera.yaw = s.yaw;
          this.enter(q);
        }, 0),
      );
  }

  // ---- in and out ----
  enter(state: Town, city: City = 'bamyan') {
    if (this.state) this.leave();
    const g = this.g,
      A = this.amb,
      D = A.day;
    this.state = state;
    this.rules = RULES[state];
    this.place = PLACES[city] ?? PLACES.bamyan!;
    this.token++;
    this.held = this.paper = false;
    this.hour = -1;
    this.t = this.nextT = 0;
    this.askT = 25;
    this.last.copy(g.player.position);
    A.folk.week.order = this.rules.order;
    D.mood = { ...this.rules.mood, hush: () => this.parties.some((p) => p.up[0] && flat(p.up[0].pos, g.player.position) < 16) };
    if (state !== 'free') {
      /* what people think of him here stays here */ this.usual = { gift: D.gift, changed: D.changed };
      D.gift = null;
      D.changed = () => {};
    }
    D.start({}, {});
    A.refill();
    const free = state === 'free';
    g.vehicles.setTraffic(free ? 0.6 : 0);
    g.vehicles.clearHeat();
    g.vehicles.heatEnabled = free;
    g.npcs.setAmbient(0.8);
    /* no tune for a stroll where music is forbidden: src/audio/action.ts plays the music of the nights, by how near the soldiers are */ g.audio.music(free ? 'explore' : null);
    g.sky.rate = 0.5;
    g.scene.add(this.glow.mesh, this.stakes, ...this.sheets);
    if (!this.rules.order.school)
      for (const s of SCHOOLS) {
        const [x, z] = s.to ?? [s.x, s.z],
          o = sheet();
        o.position.set(x, g.world.heightAt(x, z) + 1.3, z);
        const r = g.world.nearestRoad(x, z, 80);
        if (r) o.rotation.y = Math.atan2(r.road.p[r.k] - x, r.road.p[r.k + 2] - z);
        this.stakes.add(o);
      }
    if (state !== 'free') void g.audio.prepare?.('town');
    this.hint(state);
  }
  leave() {
    if (!this.state) return;
    const g = this.g,
      A = this.amb;
    this.token++;
    this.state = null;
    this.held = false;
    for (const p of this.parties) p.remove();
    this.posts.clear();
    this.patrols = [];
    for (const o of this.horns.values()) o.removeFromParent();
    this.horns.clear();
    for (const m of this.sheets) {
      m.visible = false;
      m.removeFromParent();
    }
    this.stakes.clear();
    this.stakes.removeFromParent();
    this.glow.begin();
    this.glow.end();
    this.glow.mesh.removeFromParent();
    this.roofs.forget();
    this.tune?.stop(0.5);
    this.ring?.stop(0.2);
    this.tune = this.ring = null;
    for (const [s, v] of this.bowed) if (s.p.look === v) s.p.look = null;
    this.bowed.clear();
    A.folk.week.order = null;
    A.day.mood = null;
    A.day.end();
    if (this.usual) Object.assign(A.day, this.usual);
    this.usual = null;
    g.audio.music(null);
  }

  // ---- words ----
  say(m: Soldier, l: readonly (readonly [string, string])[], secs = 2.4) {
    const w = pick(l);
    this.g.ui.hush();
    m.n.look = this.g.player.position;
    void this.g.ui.say(m.n.name, [w[0], w[1]], undefined, secs);
  }
  /** Said by whoever is played. */ answer() {
    const w = pick(SAY.answer);
    void this.g.ui.say(HERO, [w[0], w[1]], undefined, 1.8);
  }
  /** A rule in short words the first time it matters, in any game. */
  hint(k: Hint) {
    if (this.told.has(k)) return;
    this.told.add(k);
    if (!this.g.q.has('qa'))
      try {
        localStorage.setItem(TOLD, JSON.stringify([...this.told]));
      } catch {
        /* told again another day */
      }
    this.g.ui.toast(...HINTS[k]);
  }
  /** Not every patrol stops him. */ get asks() {
    return this.askT <= 0;
  }
  asked() {
    this.askT = 110 + R() * 70;
  }

  // ---- what happens to him ----
  private get table() {
    for (const p of this.posts.values()) if (p.ready && flat(p, this.g.player.position) < 12) return p;
    return null;
  }
  private async stamp() {
    const p = this.table,
      g = this.g,
      P = g.player,
      me = this.token;
    if (!p) return;
    const man = p.up[1] ?? p.up[0];
    P.setControl(false);
    this.held = true;
    P.yaw = Math.atan2(p.desk.x - P.position.x, p.desk.z - P.position.z);
    void P.play('pickup');
    g.audio.play('cloth', { vol: 0.5 });
    await this.wait(1.1);
    if (me !== this.token) return;
    g.audio.play('stamp', { pos: p.desk });
    await this.wait(0.5);
    if (me !== this.token) return;
    void P.play(null);
    P.setControl(true);
    this.held = false;
    this.paper = true;
    this.say(man, SAY.stamped);
    p.pass();
    this.hint('stamp');
  }
  private wait(secs: number) {
    return new Promise<void>((r) => setTimeout(r, secs * 1000));
  }
  /** Taken to the nearest post. By night until morning, by day for three hours. */
  async caught(by: Party | null, wait = 0.9) {
    if (this.held || !this.state || (by && this.travelling)) return;
    this.held = true;
    const g = this.g,
      P = g.player,
      me = this.token,
      off = () => me !== this.token;
    if (by?.up[0]) this.say(by.up[0], SAY.got);
    if (P.state !== 'dead') P.setControl(false);
    await this.wait(wait);
    if (off()) return;
    await g.ui.fade(1, 0.7);
    if (off()) return;
    const night = this.strict || g.sky.time > 19;
    if (P.vehicle) g.vehicles.exit();
    const list = this.state === 'free' ? [] : this.place.posts,
      near = [...list].sort((a, b) => flat({ x: a[0], z: a[1] }, P.position) - flat({ x: b[0], z: b[1] }, P.position))[0];
    for (const p of this.patrols) p.remove();
    this.patrols = [];
    let to: { x: number; z: number; yaw: number } = outside(g),
      post: Post | undefined;
    if (near) {
      const i = this.place.posts.indexOf(near);
      post = this.posts.get(i);
      for (const p of this.posts.values()) {
        p.calmDown();
        p.place();
      }
      if (!post) this.posts.set(i, (post = new Post(this, near, false)));
      to = post.before;
    }
    if (P.state === 'dead') P.respawn(to.x, to.z, to.yaw);
    P.teleport(to.x, to.z, to.yaw);
    P.camera.yaw = to.yaw;
    if (!g.sky.frozen) g.sky.set(night ? 6 : g.sky.time + 3);
    this.hour = -1;
    if (night) this.paper = false;
    this.asked();
    await this.wait(0.8);
    if (off()) return;
    P.setControl(true);
    await g.ui.fade(0, 0.9);
    if (off()) return;
    this.held = false;
    this.last.copy(P.position);
    if (post?.up.length) {
      this.say(post.up[1] ?? post.up[0], night ? SAY.receipt : SAY.back, 3);
      this.hint(night ? 'night' : 'hours');
    }
  }
  private async sleep() {
    const g = this.g,
      P = g.player,
      me = this.token;
    this.held = true;
    P.setControl(false);
    await g.ui.fade(1, 0.8);
    if (me !== this.token) return;
    for (const p of this.patrols) p.remove();
    this.patrols = [];
    if (!g.sky.frozen) g.sky.set(6.2);
    this.hour = -1;
    this.paper = false;
    P.heal(100);
    await this.wait(0.8);
    if (me !== this.token) return;
    P.setControl(true);
    await g.ui.fade(0, 1);
    this.held = false;
    g.ui.toast(...HINTS.slept);
  }

  // ---- every frame ----
  update(dt: number) {
    if (!this.state || typeof this.g.missions.active === 'string') return;
    const g = this.g,
      P = g.player,
      p = P.position,
      h = g.sky.time;
    if (dt > 0) this.pace += (Math.min(30, flat(p, this.last) / dt) - this.pace) * Math.min(1, dt * 6);
    this.last.copy(p);
    this.askT -= dt;
    for (const q of this.parties) q.update(dt);
    if ((this.t -= dt) <= 0) {
      this.t = 0.5;
      const out = !!g.world.atLakes;
      /* no soldiers, no curfew at the lakes */ if (!out) {
        if (this.out && this.strict) {
          this.paper = false;
          this.hint('curfew');
        }
        this.clock(h);
        this.people();
      } else this.hour = h;
      this.out = out;
      this.near(p);
      this.paste(p);
    }
    this.lights();
  }
  private out = false;
  /** What the hour brings: the loudspeaker, the curfew, the evening call. */
  private clock(h: number) {
    const was = this.hour;
    this.hour = h;
    if (was < 0) return;
    const step = (h - was + 24) % 24;
    if (step > 1) return;
    const due = (t: number) => (t - was + 24) % 24 <= step && t !== was;
    for (const [t, words] of this.rules.loud) if (due(t)) void this.shout(words);
    const C = this.rules.curfew;
    if (!C) return;
    if (due(C[0] - 0.5)) this.hint('soon');
    if (due(C[0])) {
      this.paper = false;
      this.hint('curfew');
    }
    if (due((C[0] + 0.12) % 24)) void this.call();
  }
  private async shout(words: Pair) {
    const g = this.g,
      p = g.player.position;
    let at: THREE.Vector3 | null = null,
      d = HEAR;
    for (const m of [...[...this.posts.values()].map((q) => q.mouth), ...[...this.horns.values()].map((o) => o.position)]) {
      const l = m.distanceTo(p);
      if (l < d) {
        d = l;
        at = m;
      }
    }
    if (!at) return;
    const me = this.token;
    g.audio.play('speaker_on', { pos: at });
    await this.wait(1.3);
    if (me !== this.token) return;
    await g.ui.say(LOUD, words, undefined, 4);
    if (me === this.token) g.audio.play('speaker_off', { pos: at });
  }
  /** The telephone of the nearest post rings; whoever stands close hears what they say every night. */
  private async call() {
    const p = [...this.posts.values()].find((q) => q.ready && flat(q, this.g.player.position) < 55);
    if (!p) return;
    const g = this.g,
      me = this.token,
      ok = () => me === this.token && p.ready;
    this.ring = g.audio.loop('line_ring', { pos: p.desk, vol: 0.9, ref: 4 });
    await this.wait(3.2);
    this.ring?.stop(0.1);
    this.ring = null;
    if (!ok()) return;
    const man = p.up[1] ?? p.up[0];
    g.audio.play('gear', { pos: p.desk, vol: 0.4 });
    await g.ui.say(PHONE, this.place.name, undefined, 1.8);
    if (ok()) await g.ui.say(man.n.name, CALL.quiet, undefined, 1.8);
    if (ok()) await g.ui.say(PHONE, CALL.ten, undefined, 2.2);
  }
  /** Posts, loudspeakers and patrols stand only round the player, one new thing at a time. */
  private near(p: THREE.Vector3) {
    const free = this.state === 'free',
      L = this.place;
    for (const [i, q] of this.posts)
      if (flat(q, p) > DROP) {
        q.remove();
        this.posts.delete(i);
      }
    for (const [i, o] of this.horns)
      if (flat(o.position, p) > DROP) {
        o.removeFromParent();
        this.horns.delete(i);
      }
    for (const q of [...this.patrols])
      if (q.far || !q.up.length) {
        q.remove();
        this.patrols.splice(this.patrols.indexOf(q), 1);
      }
    const post = L.posts.findIndex(([x, z], i) => !this.posts.has(i) && flat({ x, z }, p) < BUILD);
    if (post >= 0) {
      this.posts.set(post, new Post(this, L.posts[post], free));
      return;
    }
    if (free) return;
    const h = L.horns.findIndex(([x, z], i) => !this.horns.has(i) && flat({ x, z }, p) < BUILD);
    if (h >= 0) {
      const [x, z] = L.horns[h],
        r = this.g.world.nearestRoad(x, z, 30, 6),
        o = horn(),
        off = (r?.road.w ?? 8) / 2 + 0.2,
        k = r?.k ?? 0,
        q = r?.road.p,
        a = q ? Math.atan2(q[Math.min(q.length - 3, k + 3)] - q[Math.max(0, k - 3)], q[Math.min(q.length - 1, k + 5)] - q[Math.max(2, k - 1)]) : 0,
        X = (q?.[k] ?? x) + Math.cos(a) * off,
        Z = (q?.[k + 2] ?? z) - Math.sin(a) * off;
      o.position.set(X, this.g.world.floorAt(X, Z), Z);
      o.rotation.y = a;
      this.g.scene.add(o);
      this.g.engine.adopt(o);
      this.horns.set(h, o);
      return;
    }
    const want = this.rules.patrols + (this.strict ? 1 : 0);
    if (this.held || this.out || this.patrols.length >= want || (this.nextT -= 0.5) > 0) return;
    this.nextT = 1;
    const w = this.amb.wayside(p.x, p.z, 62, 105);
    if (!w || this.g.world.roads[w.road].w < 4.4 || this.patrols.some((q) => q.up[0] && flat(q.up[0].pos, w) < 60)) return;
    this.nextT = 22;
    this.patrols.push(new Patrol(this, w));
  }
  /** People near a soldier look at the ground, end their talk and go home. Before the curfew the street empties. */
  private people() {
    if (this.state === 'free') return;
    const A = this.amb,
      h = this.g.sky.time,
      from = this.rules.curfew![0],
      late = this.strict || h > from - 0.8,
      men = this.parties.flatMap((p) => p.up),
      C = this.g.camera.position;
    for (const s of [...A.souls]) {
      const q = s.p.position,
        near = men.some((m) => Math.abs(m.pos.x - q.x) < 13 && Math.abs(m.pos.z - q.z) < 13),
        v = this.bowed.get(s);
      if (near && s.job !== 'inside') {
        const w = v ?? new THREE.Vector3(),
          y = s.p.yaw;
        w.set(q.x + Math.sin(y) * 1.5, q.y, q.z + Math.cos(y) * 1.5);
        if (!v) {
          this.bowed.set(s, w);
          s.rest = 0;
          if (s.job === 'chat') s.t = Math.min(s.t, 0.5 + R() * 2);
          if (s.job === 'walk') {
            s.sp *= 1.2;
            if (R() < 0.35) A.folk.doors.send(s, 8, 60);
          }
        }
        s.p.look = w;
      } else if (v) {
        this.bowed.delete(s);
        if (s.p.look === v) s.p.look = null;
      }
      if (!late || s.job === 'inside' || s.steps) continue;
      if (s.job === 'chat' || s.job === 'sit' || s.job === 'stand' || s.job === 'wait') {
        if (R() < 0.12) A.folk.stroll(s);
      } else if ((s.job === 'walk' || s.job === 'carry') && !s.dest && R() < 0.2) A.folk.doors.send(s, 4, 75);
      if (this.strict && A.hidden(q.x, q.y, q.z, q.distanceTo(C))) A.drop(s);
    }
    for (const s of this.bowed.keys()) if (s.p.gone) this.bowed.delete(s);
  }
  /** Sheets on the shutters of the trades that may not open. */
  private paste(p: THREE.Vector3) {
    const F = this.amb.folk.fronts;
    if (this.state === 'free' || !F) return;
    const L = F.list.filter((f) => BANNED.test(f.u.trade) && Math.abs(f.u.x - p.x) < 70 && Math.abs(f.u.z - p.z) < 70);
    this.sheets.forEach((m, i) => {
      const f = L[i];
      m.visible = !!f;
      if (!f) return;
      const [x, z] = F.at(f.u, f.u.w / 2, 0.07);
      m.position.set(x, f.u.fy + 1.45, z);
      m.rotation.y = f.yaw;
    });
  }
  /** The lamps of patrols and posts, or those on the roofs of a free town. */
  private lights() {
    const g = this.g,
      G = this.glow,
      night = Math.min(1, g.engine.uniforms.gNight.value as number);
    G.begin();
    if (this.state === 'free') {
      this.roofs.draw(G, night);
      const h = g.sky.time,
        on = h > 18.5 && h < 23.5;
      if (on !== !!this.tune) {
        this.tune?.stop(1.5);
        this.tune = null;
        if (on) {
          const s = spot(g, 'teahouse_door');
          this.tune = g.audio.loop('dambura', { pos: new THREE.Vector3(s.x, s.y + 4, s.z), vol: 1, ref: 7 });
        }
      }
    } else if (night > 0.05) {
      for (const q of this.patrols) {
        const m = q.up[0];
        if (!m || m.pos.distanceTo(g.camera.position) > 130) continue;
        const y = m.n.yaw;
        G.field(m.pos.x, m.pos.z, y, 0.42, 7.5, TONES.lamp, 0.1 * night, true);
        _v.set(m.pos.x + Math.sin(y) * 0.3 + Math.cos(y) * 0.2, m.pos.y + 1.15, m.pos.z + Math.cos(y) * 0.3 - Math.sin(y) * 0.2);
        G.flash(_v, 0.4, TONES.lamp, night * 0.12);
        G.flash(_v, 0.09, TONES.lamp, night * 1.3);
        G.cone(_v, y, 0.14, 7, 0.32, TONES.lamp, night * 0.07);
      }
      for (const q of this.posts.values()) {
        const l = q.lampAt;
        for (const s of [0, Math.PI]) G.field(l.x, l.z, l.yaw + s, 2.3, 6.5, TONES.lamp, 0.1 * night, true);
      }
    }
    G.end();
  }
}
const _far = new THREE.Vector3(0, -1e4, 0),
  _v = new THREE.Vector3();
export function create(g: Game): System {
  const o = new Occupation(g);
  g.town = o;
  return {
    name: 'occupied',
    init: async () => o.init(),
    warm: async () => [...samples(), glowSample(), horn(), sheet(), lamp()],
    update: (dt) => o.update(dt),
  };
}
