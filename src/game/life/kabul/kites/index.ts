/** Kite fights on Chaman-e Hozori: send a kite up, cross another's line, saw it through by letting the line run in a gust and pulling in a lull, then run after the loose kite. Real: glass-coated lines, cutting by running or pulling, and that a cut kite belongs to whoever gets it. People, papers, prizes and places on the field are made up. No bet, no money, and no child fights or competes. */
import * as THREE from 'three';
import type { Pair } from '../../../../core/read';
import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import { blow, Cross, DOWN, ease as calm, gust, LEN } from '../../../../city/kabul/landmarks/hozori/kites/flight';
import { air, Bird, type Flyer } from '../../../../city/kabul/landmarks/hozori/kites/state';
import type { CameraShot } from '../../../../core/types';
import type { Spot } from '../../../kit';
import { Act, type Info } from '../../act';
import { clamp, ease, Hands, palmAt, V } from '../../hands';
import type { Life } from '../../index';
import { SPOTS } from '../spots';
import { aloft, Grip, reach, reel, reeler, shown, stand } from './hands';
import { Mind } from './mind';
import { Chase, fall, within } from './run';
import { all3, dress, kite, next, type Kept, type Rival, RIVALS } from './set';
type Phase = 'ready' | 'throw' | 'fly' | 'cut' | 'run' | 'caught' | 'lost';
const ID = 'kite_fight',
  HELPER = 'Parwez',
  SELLER = 'The kite seller',
  _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _d = new THREE.Vector3(),
  step = (a: number, b: number, v: number) => ease((v - a) / (b - a));
export class KiteFight extends Act {
  info: Info = {
    id: ID,
    title: 'Kite fights on Chaman-e Hozori',
    icon: 'kite',
    note: ['Saw through the other line, then run: a loose kite belongs to whoever gets it. Most people fly in the afternoon and on Fridays.'],
    hours: [9, 18.2],
  };
  r = 2.8;
  sight = 180;
  within = 190;
  room: [number, number] = [6.5, 0.5];
  protected spent: Pair = ['The kites stay on the ground in this weather'];
  phase: Phase = 'ready';
  /** his own kite, and the one he flies against */ mine = new Bird(0.1, 0, 0.85);
  foe: Flyer = air.flyers[0];
  rival: Rival = RIVALS[0];
  cross = new Cross(this.mine.w, this.foe.bird.w);
  mind: Mind | null = null;
  chase: Chase | null = null;
  /** the one that is loose */ prey: Bird | null = null;
  private t = 0;
  private met = 0;
  private zoom = 0;
  private grip = new Grip();
  private reel: THREE.Group | null = null;
  private spool = new THREE.Vector3();
  private helper: Person | null = null;
  private seller: Person | null = null;
  private boys: Person[] = [];
  private staff = new Map<string, Person>();
  private shot: CameraShot = { from: [0, 0, 0], look: [0, 0, 1], fov: 48, dur: 1 };
  private cf = new THREE.Vector3();
  private cl = new THREE.Vector3();
  private miss = 0;
  private looked = 0;
  private stretch = 0;
  private told = '';
  private toldT = 0;
  private held = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  private hers = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  /** the kite that is on his line, by its name in the list */ private flown = 'lent';
  private from: THREE.Vector3 | null = null;
  private alone = 0;
  constructor(L: Life) {
    super(L);
    this.mine.lent = true;
  }
  get kept(): Kept {
    return (this.L.save.kites ??= { has: [], won: {} });
  }
  get record() {
    const n = Object.values(this.kept.won).reduce((a, b) => a + b, 0);
    return n ? `${n} ${n === 1 ? 'line' : 'lines'} cut, ${this.kept.has.length} ${this.kept.has.length === 1 ? 'kite' : 'kites'}` : undefined;
  }
  find(): Spot {
    const [x, z] = SPOTS.kite_fight;
    return { x, z, y: this.g.world.heightAt(x, z), yaw: Math.atan2(DOWN[0], DOWN[1]) };
  }
  label(): Pair {
    return [this.mine.on && !this.mine.held ? 'Take the line again' : 'Fly in a kite fight'];
  }
  can() {
    return super.can() && air.good && !!this.helper;
  }
  private y(x: number, z: number) {
    return this.g.world.heightAt(x, z);
  }
  /** World to stage. */
  private inn(x: number, z: number): [number, number] {
    const s = Math.sin(this.spot.yaw),
      c = Math.cos(this.spot.yaw),
      a = x - this.spot.x,
      b = z - this.spot.z;
    return [a * c - b * s, a * s + b * c];
  }
  build(root: THREE.Group) {
    const o = stand();
    o.position.set(4.1, this.y(this.w(4.1, 0, 1.3, _a).x, _a.z) - this.spot.y, 1.3);
    o.rotation.y = 0.25;
    root.add(o);
    this.solid(4.1, 1, 1.3, 1.6, 1, 0.3);
    this.reel = reel(0xe9c36a);
    this.g.scene.add(this.reel);
    this.g.engine.adopt(this.reel);
    this.seller = this.person('elder_man', SELLER, 2.5, 0.2, Math.PI + 0.3, undefined, 3);
    const h = (this.helper = this.person('man_b', HELPER, -1.15, -0.75, 0.12, undefined, 1));
    for (const p of [this.seller, h]) p.brain = () => void (p.ts = 0);
    const H = new Hands();
    h.act = (R, dt) => {
      reeler(H, clamp(this.mine.w.el * 0.6, 0.05, 0.5));
      H.apply(R, dt);
      palmAt(R, 0, this.spool).add(palmAt(R, 1, _a)).multiplyScalar(0.5);
      this.spool.y += 0.03;
    };
    /* runners wait down the wind */ const homes = [[-10.5, 13, 0.3], [8.5, 18, -0.2], [-2.5, 27, 0]].map(([x, z, yaw]) => ({ ...this.w(x, 0, z), yaw, s: [x, z] }));
    this.chase = new Chase(
      homes.map((q, i) => this.person((['man_a', 'man_c', 'man_b'] as const)[i], 'A kite runner', q.s[0], q.s[1], q.yaw, undefined, [103, 201, 305][i])),
      homes,
    );
    for (const m of this.chase.men) {
      const q = new Hands(),
        p = m.p;
      p.brain = (dt) => this.chase?.lead(m, this.phase === 'run' ? (this.prey?.loose ?? null) : null, dt);
      p.act = (R, dt) => {
        if (this.chase?.got === p) {
          aloft(q, this.g.time);
          if (this.prey) this.prey.held = this.hers;
          shown(this.hers.p, this.hers.q, palmAt(R, 1, _a), p.yaw, this.prey?.w.size ?? 1);
        } else if (this.phase !== 'run' && p.speed < 0.3) q.look = 0.42;
        q.apply(R, dt);
      };
    }
    this.boys = [[-3.6, 2.6, 0.1], [-4.5, 1.9, 0.25]].map(([x, z, yaw], i) => this.person('boy', 'Boy', x, z, yaw, undefined, 1 + i * 2));
    this.boys.forEach((b, i) => {
      const q = new Hands(),
        [x, z] = [[-3.6, 2.6], [-4.5, 1.9]][i];
      b.brain = () => this.follow(b, x, z, i);
      b.act = (R, dt) => {
        if (b.speed < 0.3) q.look = 0.5;
        q.apply(R, dt);
      };
    });
    this.man();
    if (!air.birds.includes(this.mine)) air.birds.push(this.mine);
    this.mine.on = false;
  }
  /** The boys run along behind the others, stop short of them and cheer. */
  private follow(b: Person, x: number, z: number, i: number) {
    const l = this.phase === 'run' && this.on ? this.prey?.loose : null,
      got = this.chase?.got?.position ?? (this.phase === 'caught' ? this.g.player.position : null),
      home = this.w(x, 0, z, _b),
      q = l ? { x: l.aim[0] - DOWN[0] * 7, z: l.aim[1] - DOWN[1] * 7 + i * 1.6 } : (got ?? home),
      d = Math.hypot(q.x - b.position.x, q.z - b.position.z),
      near = l ? 1.5 : got ? 4.5 + i : 0.6;
    b.tx = q.x;
    b.tz = q.z;
    b.ts = d < near ? 0 : l || got ? Math.min(3.7, 0.6 + d * 0.4) : 1.3;
  }
  /** Whoever has a kite up stands under it. */
  private man() {
    for (const f of air.flyers) {
      const there = this.staff.get(f.id);
      if (there || (!f.up && !f.bird.lent)) {
        if (there && !f.up && !f.bird.lent && there.position.distanceTo(this.g.player.position) > 60) {
          there.remove();
          this.staff.delete(f.id);
          this.people.splice(this.people.indexOf(there), 1);
        }
        continue;
      }
      const r = RIVALS.find((q) => q.how === f.id),
        k = air.flyers.indexOf(f),
        [x, z] = this.inn(...f.at),
        p = this.person(r?.model ?? (['man_a', 'man_b', 'man_c'] as const)[k % 3], r?.name ?? 'Somebody with a kite', x, z, 0, undefined, r?.look ?? 100 + k * 101),
        H = new Hands(),
        G = new Grip();
      this.staff.set(f.id, p);
      p.brain = () => void (p.ts = 0);
      p.act = (R, dt) => {
        if (!f.bird.on || f.bird.loose || f.bird.held) return;
        G.pose(H, f.bird.w, dt);
        H.apply(R, dt);
        palmAt(R, 1, _a);
        f.bird.w.hand(_a.x, _a.y, _a.z);
      };
    }
  }
  private say(who: string, text: string, secs = 3) {
    void this.g.ui.say(who, [text], undefined, secs);
  }
  /** Takes this kite in his hand. */
  private take(id?: string) {
    const k = kite(id);
    dress(this.mine, k, 0.1);
    this.kept.use = this.flown = k.id;
    Object.assign(this.mine, { on: true, loose: null, held: this.held, knot: null, reel: null });
    Object.assign(this.mine.w, { cut: false, heat: 0, worn: 0, len: 6, el: 0.35, az: 0, va: 0, v: 0, pull: 0, steer: 0 });
  }
  private get own() {
    return ['lent', ...this.kept.has];
  }
  begin() {
    const K = this.kept,
      n = this.L.log[ID]?.n ?? 0,
      c = this.g.camera;
    this.rival = next(n, K.won);
    this.foe = air.flyers.find((f) => f.id === this.rival.how)!;
    this.cross = new Cross(this.mine.w, this.foe.bird.w);
    this.cross.off();
    this.mind = null;
    this.prey = null;
    if (this.chase) this.chase.got = null;
    this.t = this.met = this.zoom = this.miss = this.stretch = 0;
    this.told = '';
    this.locks = true;
    this.from = null;
    const gift = all3(K.won) && !K.has.includes('silk');
    if (gift) {
      K.has.push('silk');
      K.use = 'silk';
      this.say(SELLER, 'Three good flyers, and you cut them all. Take this one. Silk paper, and more line than you can hold.', 5);
      this.g.ui.toast(['The silk paper kite'], [kite('silk').note]);
      this.L.store();
    }
    /* still up, in the hands of his helper */ if (this.flown === (K.use ?? 'lent') && this.mine.on && !this.mine.loose && !this.mine.held) this.phase = 'fly';
    else {
      this.phase = 'ready';
      this.take(this.own.includes(K.use ?? '') ? K.use : 'lent');
      if (!n) this.say(HELPER, 'First time? I hold the reel, you hold the line. In a gust let it run. When the wind drops, pull. Never stand still.', 6);
    }
    this.cf.copy(c.position);
    this.cl.copy(c.getWorldDirection(_d)).multiplyScalar(8).add(c.position);
    this.shot.fov = c.fov;
    this.put();
    void this.L.hero.camera.cinematic([this.shot], { hold: true, cut: true });
  }
  private put() {
    this.cf.toArray(this.shot.from);
    this.cl.toArray(this.shot.look);
  }
  /** Behind him with the kite over his head; when the two kites come together, up there behind his line, so that left stays left. */
  private view(dt: number) {
    const p = this.L.hero.position,
      k = this.mine.w,
      e = (r: number) => 1 - Math.exp(-r * dt),
      kite = _d.set(k.kx - p.x, 0, k.kz - p.z).normalize(),
      el = this.phase === 'ready' || this.phase === 'throw' ? 0.16 : clamp(Math.atan2(k.ky - p.y - 1.5, Math.hypot(k.kx - p.x, k.kz - p.z)), 0.05, 1.1) * 0.62;
    if (this.phase === 'ready') kite.set(DOWN[0], 0, DOWN[1]);
    const up = this.mind && this.phase === 'fly' && Math.hypot(k.kx - this.foe.bird.w.kx, k.ky - this.foe.bird.w.ky, k.kz - this.foe.bird.w.kz) < (this.zoom > 0.1 ? 40 : 27);
    this.zoom += ((up || this.cross.on ? 1 : 0) - this.zoom) * e(1.5);
    _a.copy(p).addScaledVector(kite, -3.5);
    _a.x += kite.z * 1.15;
    _a.z -= kite.x * 1.15;
    _a.y = Math.max(this.y(_a.x, _a.z) + 0.4, p.y + 1.35 - 0.7 * el);
    _b.copy(kite).multiplyScalar(Math.cos(el)).setY(Math.sin(el)).multiplyScalar(16).add(_a);
    let fov = 50;
    if (this.zoom > 0.002) {
      const z = ease(this.zoom),
        s = this.cross.on ? this.cross.s[0] : 0.78,
        line = new THREE.Vector3(k.kx - k.x, k.ky - k.y, k.kz - k.z),
        q = new THREE.Vector3(k.x, k.y, k.z).addScaledVector(line, s),
        f = this.foe.bird.w,
        mid = new THREE.Vector3((k.kx + f.kx) / 2, (k.ky + f.ky) / 2, (k.kz + f.kz) / 2);
      line.normalize();
      _a.lerp(new THREE.Vector3().copy(q).addScaledVector(line, -10).setY(q.y - line.y * 10 + 2.4), z);
      _b.lerp(mid.lerp(q, 0.55), z);
      fov = 50 - 2 * z;
    }
    const r = this.zoom > 0.002 ? 3.2 : 3;
    this.cf.lerp(_a, e(r));
    this.cl.lerp(_b, e(r));
    this.shot.fov! += (fov - this.shot.fov!) * e(2);
    this.put();
    if (this.cross.on) {
      /* the line trembles through his hands */ const q = (0.01 + 0.05 * clamp(k.heat + k.worn)) * clamp(this.cross.rub / 6);
      for (const i of [0, 1, 2]) this.shot.look[i] += (Math.random() - 0.5) * q;
    }
  }
  tick(dt: number) {
    const i = this.g.input,
      t = this.g.time,
      w = this.mine.w;
    this.t += dt;
    this.toldT -= dt;
    const dark = this.g.sky.time >= 18.7 || this.g.sky.time < 8.5;
    /* line on line they go on into the dusk, and a run always ends */ if (!air.good && ['ready', 'throw', 'fly'].includes(this.phase) && !(dark && this.mind)) {
      this.g.ui.toast([this.info.title], [dark ? 'It gets dark. Everybody takes his kite down.' : 'The weather turns. Everybody takes his kite down.']);
      return this.L.finish();
    }
    if (this.phase === 'ready') this.choose();
    else if (this.phase === 'throw') {
      if (this.t > 0.55 && this.mine.held) {
        this.mine.held = null;
        this.g.audio.play('swing', { vol: 0.5, rate: 0.8 });
      }
      if (this.t > 1) this.to('fly');
    }
    const fight = this.phase === 'throw' || this.phase === 'fly';
    if (fight && !this.mine.held) {
      const out = i.down('KeyW') || i.down('ArrowUp'),
        inn = i.down('KeyS') || i.down('ArrowDown');
      w.pull = inn ? 1 : out || (this.phase === 'throw' && w.len < 20) || (w.len < 20 && !this.mind) ? -1 : 0;
      w.steer = (i.down('KeyD') || i.down('ArrowRight') ? 1 : 0) - (i.down('KeyA') || i.down('ArrowLeft') ? 1 : 0);
      if (this.mind && w.pull > 0 && w.len <= LEN.near) w.pull = 0;
      this.fly(dt, t);
    } else if (this.mine.on && !this.mine.loose && !this.mine.held) this.rest(dt, t);
    if (this.phase === 'cut') {
      const l = this.prey?.loose;
      if (l) this.cl.lerp(_a.set(l.x, l.y, l.z), 1 - Math.exp(-4 * dt));
      this.put();
      if (this.t > 1.5) this.off();
    } else if (this.phase === 'ready' || fight) this.view(dt);
    this.prey?.loose?.step(dt, (x, z) => this.y(x, z));
    if (this.phase === 'run') this.hunt(dt);
    /* back from the sky to him */ if (this.phase === 'caught') this.L.hero.camera.pitch += (0.06 - this.L.hero.camera.pitch) * (1 - Math.exp(-3 * dt));
    if ((this.phase === 'caught' || this.phase === 'lost') && this.t > 3.4) this.L.finish();
    this.noise(t);
    this.words(t);
  }
  private to(p: Phase) {
    this.phase = p;
    this.t = 0;
  }
  private choose() {
    const i = this.g.input,
      own = this.own,
      turn = (i.pressed('KeyD') || i.pressed('ArrowRight') ? 1 : 0) - (i.pressed('KeyA') || i.pressed('ArrowLeft') ? 1 : 0);
    if (turn && own.length > 1) {
      this.take(own[(own.indexOf(this.flown) + turn + own.length) % own.length]);
      this.g.audio.play('paper', { vol: 0.6 });
    }
    if (i.pressed('KeyE') && this.t > 0.3) this.to('throw');
  }
  /** One moment of both kites and the place where their lines meet. */
  private fly(dt: number, t: number) {
    const a = this.mine,
      b = this.foe.bird,
      wind = blow(t, this.g.sky.wind),
      n = Math.ceil(dt / 0.03);
    if (!this.mind && a.w.len > 46 && a.w.el > 0.34 && this.phase === 'fly' && this.foe.up > 0.95) {
      const r = this.rival,
        won = this.kept.won[r.how] ?? 0;
      this.mind = new Mind(b.w, r.how, Math.min(0.65, 0.15 + won * 0.17));
      b.lent = true;
      Object.assign(b.w, { heat: 0, worn: 0, cut: false });
      this.say(r.name, won ? r.again : r.hello, 3.5);
    }
    for (let k = 0; k < n; k++) {
      const h = dt / n;
      this.mind?.step(h, t, a.w, this.cross);
      a.w.step(h, t, wind, this.y(a.w.kx, a.w.kz));
      if (!this.mind) continue;
      b.w.step(h, t, wind, this.y(b.w.kx, b.w.kz));
      const cut = this.cross.step(h, t, this.spot.y);
      if (cut) return this.part(cut === b.w);
    }
    const c = this.cross;
    for (const [q, j] of [[a, 0], [b, 1]] as const) q.knot = c.on ? { s: c.s[j], x: c.x, y: c.y, z: c.z, hot: clamp(q.w.heat + q.w.worn) } : null;
    air.rub = c.on ? { x: c.x, y: c.y, z: c.z, k: c.rub } : null;
    this.met = c.on ? this.met + dt : 0;
    if (!this.mind && this.phase === 'fly' && this.t > 1.5 && a.w.ky < this.y(a.w.kx, a.w.kz) + 0.6) {
      this.take(this.flown);
      this.to('ready');
      this.say(HELPER, 'Down. Again: let it run, and pull when it sinks.', 2.5);
    }
  }
  /** A line is through. */
  private part(won: boolean) {
    const P = this.g.player.position,
      K = this.kept,
      n = this.L.log[ID]?.n ?? 0,
      b = (this.prey = won ? this.foe.bird : this.mine);
    this.mine.knot = this.foe.bird.knot = air.rub = null;
    this.mind = null;
    if (won) K.won[this.rival.how] = (K.won[this.rival.how] ?? 0) + 1;
    else this.foe.bird.lent = false;
    this.L.done(ID);
    /* every third one is carried to the stalls on the south side */ b.loose = fall(b.w, P, n % 3 === 2);
    this.chase?.start(n ? 0 : 1);
    this.g.audio.play('string_snap', { vol: 1, rate: 0.9 });
    this.g.audio.play('cheer', { vol: 0.5, pos: this.boys[0]?.position });
    this.say(this.rival.name, won ? this.rival.lost : this.rival.won, 3);
    this.to('cut');
  }
  /** Down from the sky to his own feet: now he runs. */
  private off() {
    const P = this.L.hero,
      l = this.prey?.loose;
    this.to('run');
    this.locks = false;
    P.camera.release({ cut: true });
    P.setControl(true);
    if (!l) return;
    P.camera.yaw = Math.atan2(l.x - P.position.x, l.z - P.position.z);
    this.gaze(1);
    this.g.ui.mark({ id: 'loose_kite', pos: () => new THREE.Vector3(l.x, l.y + 0.9 + 0.075 * Math.hypot(l.x - P.position.x, l.z - P.position.z), l.z), kind: 'objective', label: ['The loose kite'] });
  }
  /** The view rises to the kite while he leaves the mouse alone. */
  private gaze(k: number) {
    const l = this.prey?.loose,
      c = this.L.hero.camera,
      p = this.L.hero.position;
    if (l) c.pitch += (clamp(0.5 * Math.atan2(l.y - p.y, Math.hypot(l.x - p.x, l.z - p.z)) - 0.05, -0.1, 0.34) - c.pitch) * k;
  }
  private hunt(dt: number) {
    const b = this.prey,
      l = b?.loose,
      P = this.L.hero,
      p = P.position;
    if (!b || !l) return this.L.finish();
    this.L.rest(-dt * 0.05);
    this.miss -= dt;
    const m = this.g.input.mouse;
    this.looked = m.dx || m.dy ? 1.5 : this.looked - dt;
    if (this.looked < 0) this.gaze(1 - Math.exp(-1.5 * dt));
    const at = within(p, b);
    this.stretch += ((Math.hypot(p.x - l.x, p.z - l.z) < 4 && l.y - p.y < 5 ? 1 : 0) - this.stretch) * (1 - Math.exp(-7 * dt));
    if (this.g.input.pressed('KeyE') && this.miss <= 0) {
      if (at) return this.mineNow();
      this.miss = 0.55;
      this.g.audio.play('swing', { vol: 0.25, rate: 1.3 });
    }
    const who = this.chase?.take(l, this.y(l.x, l.z), dt);
    if (who) {
      b.loose = null;
      this.g.ui.unmark('loose_kite');
      this.g.audio.play('cheer', { vol: 0.9, pos: who.position });
      this.to('lost');
      this.settle(false);
    }
  }
  private mineNow() {
    const b = this.prey!,
      l = b.loose!;
    this.from = new THREE.Vector3(l.x, l.y, l.z);
    b.loose = null;
    b.held = this.held;
    this.held.p.copy(this.from);
    this.g.ui.unmark('loose_kite');
    this.g.audio.play('paper', { vol: 1 });
    this.g.audio.play('cheer', { vol: 0.9, pos: this.boys[0]?.position });
    this.to('caught');
    this.settle(true);
  }
  /** Who has which kite now. */
  private settle(got: boolean) {
    const K = this.kept,
      his = this.prey === this.foe.bird,
      id = his ? this.rival.kite : this.flown,
      k = kite(id);
    if (his) {
      const twice = K.has.includes(id);
      if (got && !twice) {
        K.has.push(id);
        K.use = id;
      }
      this.g.ui.toast(
        [got ? k.name : 'Somebody was faster'],
        [got ? (twice ? 'You have one like it. The boys may fly this one.' : `Yours now. ${k.note}`) : 'A loose kite belongs to whoever gets it. Look up while you run: the last gust moves it.'],
      );
    } else if (got) this.g.ui.toast([k.name], [id === 'lent' ? 'You have it back. The seller nods at you from far away.' : 'You have your own kite back.']);
    else {
      if (id !== 'lent') {
        K.has = K.has.filter((q) => q !== id);
        K.use = 'lent';
      }
      this.g.ui.toast(['Your kite is gone'], [id === 'lent' ? 'It was only lent. The seller has more of those.' : `${k.name} has a new owner. You can win another.`]);
    }
    if (all3(K.won) && !K.has.includes('silk')) this.say(HELPER, 'The kite seller waves at you. I think he has something for you.', 4);
    this.L.store();
  }
  /** Nobody fights with it now: the helper keeps it where it is. */
  private rest(dt: number, t: number) {
    const w = this.mine.w;
    w.hand(this.spool.x, this.spool.y + 0.25, this.spool.z);
    this.mine.reel = this.spool;
    calm(w, 3 * Math.sin(t * 0.2), 0.78, LEN.up);
    w.step(Math.min(dt, 0.05), t, blow(t, this.g.sky.wind), this.spot.y);
  }
  idle(dt: number, d: number) {
    this.man();
    if (this.reel && this.spool.x) this.place(dt);
    if (!this.mine.on || this.mine.loose || this.mine.held) return;
    this.alone += dt;
    /* long gone, or bad weather: the helper takes it in */ if (this.alone > 150 || d > 160 || !air.good) {
      this.mine.on = false;
      this.alone = 0;
    } else this.rest(dt, this.g.time);
  }
  private place(dt: number) {
    const r = this.reel!;
    r.position.copy(this.spool);
    r.rotation.set(0, this.spot.yaw + 0.12, 0);
    r.rotateX((this.turned += this.mine.w.v * dt * 9));
  }
  private turned = 0;
  private noise(t: number) {
    const k = this.mine.w,
      air_ = (this.phase === 'fly' || this.phase === 'throw') && !this.mine.held,
      c = this.cross,
      hot = clamp(k.heat + k.worn);
    this.hum('kite', air_ ? 0.25 + 0.4 * clamp(k.tight) : 0, _a.set(k.kx, k.ky, k.kz), 0.75 + 0.4 * k.tight, 9);
    this.hum('reel', air_ && k.pull < 0 && k.v > 0.5 ? 0.5 : air_ && k.pull > 0 ? 0.28 : 0, undefined, k.pull < 0 ? 0.8 + 0.12 * k.v : 0.75);
    this.hum('gust', air_ ? 0.12 + 0.75 * gust(t) : 0, undefined, 0.85 + 0.3 * gust(t));
    this.hum('line_saw', air_ && c.on ? clamp(0.25 + 0.1 * c.rub) : 0, undefined, 0.72 + 0.06 * clamp(c.rub, 0, 8) + 0.75 * hot);
    air.straw = air_ ? 1 : 0;
  }
  /** What the helper calls out. Later he only looks on. */
  private words(t: number) {
    const w = this.mine.w,
      n = this.L.log[ID]?.n ?? 0,
      c = this.cross,
      U = this.L.ui,
      X: [string, Pair] = ['X', ['Stop']],
      k = kite(this.flown);
    if (this.phase === 'ready' || this.phase === 'throw')
      return U.panel({
        title: [k.name],
        note: [`${k.note} Against ${this.rival.name}.`],
        main: this.phase === 'ready' ? ['E', ['Send it up']] : undefined,
        keys: [...(this.own.length > 1 ? [['A D', ['Another kite']] as [string, Pair]] : []), X],
      });
    if (this.phase === 'run') {
      const b = this.prey,
        at = b && within(this.L.hero.position, b);
      return U.panel({
        title: [b === this.mine ? 'Your kite is loose!' : 'It is loose. Run!'],
        note: [at === 'line' ? 'Its line hangs down to you' : 'Keep your eyes on it: gusts carry it on'],
        main: at ? ['E', [at === 'line' ? 'Grab the line' : 'Grab it']] : undefined,
        keys: [['Shift', ['Sprint']], ['X', ['Let it go']]],
      });
    }
    if (this.phase !== 'fly') return U.panel(null);
    const g = gust(t),
      empty = w.len > w.most - 4,
      near = w.len < LEN.near + 2,
      tip = !this.mind
        ? w.len < 46 ? 'Let it run, and pull when it sinks' : 'High enough. Somebody will come'
        : c.on
          ? empty ? 'The reel is empty. Pull!'
          : near ? 'Too near. Let it run!'
          : this.met > 0.8 && Math.abs(w.v) < 0.7 && w.pull === 0 ? 'Not still! It saws you through!'
          : n < 4 ? (g > 0.5 ? 'Gust! Let it run!' : 'The wind drops. Pull!')
          : 'Line on line'
          : n < 4 ? 'Steer across his line, from above or from below' : 'Cross his line';
    /* a call stays for a moment, so that one can read it */ if (this.toldT <= 0 || !this.told) {
      if (tip !== this.told) this.toldT = 0.5;
      this.told = tip;
    }
    U.panel({
      title: [this.mind ? `Against ${this.rival.name}` : k.name],
      note: [this.told],
      keys: [['W', ['Let the line run']], ['S', ['Pull in']], ['A D', ['Steer']], X],
    });
  }
  pose(r: Rig, h: Hands, dt: number) {
    const p = this.phase;
    if (p === 'ready' || p === 'throw') {
      const u = p === 'throw' ? ease(this.t / 0.5) : 0,
        b = p === 'throw' ? ease((this.t - 0.6) / 0.4) : 0;
      h.look = 0.1 + 0.3 * u;
      h.body(0, V(0.16, 1.02, 0.3), { f: V(-0.6, 0.2, 0.7), n: V(-0.4, 0.6, 0), grip: 0.85 });
      h.body(1, V(-0.3, 1.16, 0.36).lerp(V(-0.14, 1.85, 0.42), u).lerp(V(-0.05, 1.36, 0.42), b), { f: V(0, 0.8, 0.6), n: V(0.3, -0.3, 0.8), grip: 0.7 });
    } else if (p === 'fly' || p === 'cut') this.grip.pose(h, this.mine.w, dt);
    else if (p === 'run') {
      if (this.stretch > 0.05) reach(r, h, Math.max(this.stretch * 0.6, step(0, 0.15, this.miss)));
    } else if (p === 'caught') aloft(h, this.g.time);
  }
  posed(r: Rig) {
    const b = this.mine;
    palmAt(r, 1, _a);
    if (this.phase === 'ready' || this.phase === 'throw' || this.phase === 'fly' || this.phase === 'cut') {
      b.w.hand(_a.x, _a.y, _a.z);
      b.reel = this.spool;
    }
    if (this.phase === 'caught' && this.from) {
      const k = this.prey!;
      shown(this.held.p, this.held.q, _a, this.L.hero.yaw, k.w.size);
      this.held.p.lerp(this.from, 1 - ease(this.t / 0.5));
    } else if (b.held) {
      shown(this.held.p, this.held.q, _a, this.L.hero.yaw, b.w.size, 0.22, Math.PI);
      if (this.phase === 'throw') this.held.p.addScaledVector(_d.set(DOWN[0], 0.5, DOWN[1]), ease(this.t / 0.55) * 0.5);
    }
    this.place(1 / 60);
  }
  end() {
    this.hush();
    this.g.ui.unmark('loose_kite');
    air.straw = 0;
    air.rub = null;
    this.alone = 0;
    const b = this.foe.bird;
    if (this.phase === 'run' || this.phase === 'cut') this.settle(false);
    if (this.prey) {
      /* who got it keeps it in his hand until the others are home */ if (this.phase !== 'lost') this.prey.on = false;
      this.prey.loose = null;
      if (this.prey === this.mine) this.mine.on = this.phase === 'lost';
    }
    if (this.phase === 'ready' || this.phase === 'throw') this.mine.on = false;
    if (this.prey === b || !b.on) {
      this.foe.up = 0;
      if (this.phase !== 'lost') b.held = null;
    }
    if (this.phase !== 'lost') b.lent = false;
    b.knot = this.mine.knot = null;
    this.mind = null;
    this.locks = true;
    if (this.phase === 'lost') this.carry = 14;
  }
  /** seconds that the winner still shows it */ private carry = 0;
  onClock(t: number) {
    super.onClock(t);
    if (this.on || this.carry <= 0) return;
    this.carry -= 0.4;
    if (this.carry > 0) return;
    if (this.chase) this.chase.got = null;
    if (this.prey) Object.assign(this.prey, { on: false, held: null, lent: this.prey === this.mine });
    this.foe.up = 0;
    this.prey = null;
  }
  keep(p: THREE.Vector3) {
    return !!this.chase?.men.some((m) => m.p.position.distanceTo(p) < 60) && p.distanceTo(_a.set(this.spot.x, this.spot.y, this.spot.z)) < 420;
  }
  hide() {
    air.birds = air.birds.filter((b) => b !== this.mine);
    for (const f of air.flyers) Object.assign(f.bird, { lent: false, loose: null, held: null, knot: null });
    this.mine.on = false;
    this.reel?.removeFromParent();
    this.reel = this.helper = this.seller = this.chase = this.prey = null;
    this.carry = 0;
    this.boys = [];
    this.staff.clear();
    this.spool.set(0, 0, 0);
    super.hide();
  }
}
