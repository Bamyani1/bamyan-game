import type { Pair } from '../../core/read';
import * as THREE from 'three';
import type { Person } from '../../actors/person';
import type { NpcSpawn } from '../../core/types';
import { Company, MISS, type Entry } from '../../ski/company';
import { Gates } from '../../ski/gates';
import { rack } from '../../ski/gear';
import { wrap } from '../../ski/glide';
import { Lift } from '../../ski/lift';
import { HALF, passes, way, type Pass, type Way } from '../../ski/mind';
import type { Best } from '../free';
import { gate, type Gate } from '../race/arch';
import { PLACE } from '../race/field';
import { clock } from '../race/trial';
import { Act, type Info } from './act';
/** metres of the run before the clock starts, and before its foot where it stops: from there it is flat to the village */ const OFF = 26,
  HOME = 38,
  /** metres from one pair of sticks to the next */ APART = 44,
  /** the rope runs so far beside the middle of the run, and ends so far past its foot */ ASIDE = 12.7,
  PAST = 7,
  /** afghani for the first, the second and the third of a race */ PRIZE = [1500, 700, 300];
/** The three who ski here: they are out every day, and race whoever asks. */
const OTHERS: (Omit<Entry, 'who'> & { name: string; model: NpcSpawn['model']; face: number })[] = [
  { name: 'Nilofar', model: 'woman_b', face: 1, look: { board: [0x1f6f78, 0xe8e0cf, 0x23262b], boot: 0x5a2a30, pole: 0xb9bcc0 }, race: 25, lead: [[0, 3], [0.3, 16], [0.65, 14], [0.9, 3], [1, -3]], lo: 0.8, hi: 1.1, free: 17, lane: -2.5 },
  { name: 'Karim', model: 'man_a', face: 2, look: { board: [0xd9a21b, 0x23262b, 0xe8e4da], boot: 0x2b2d31, pole: 0x6d7278 }, race: 23.5, lead: [[0, 2], [0.4, 10], [0.8, -2], [1, -12]], lo: 0.78, hi: 1.1, free: 14.5, lane: 2.5 },
  { name: 'Taher', model: 'man_b', face: 1, look: { board: [0x5d7a3a, 0xe8e4da, 0x7a3b22], boot: 0x6b6257, pole: 0x8f9499 }, race: 22, lead: [[0, 0], [0.4, -6], [1, -35]], lo: 0.75, hi: 1.1, free: 12, lane: 0 },
];
/** Skiing above Khawal: a man at the hut lends skis and, when no snow lies, brings one to a day in winter. Up it goes on a rope that his motorbike pulls, or at once on a black screen. The ride itself is src/ski. */
export class Slope extends Act {
  info: Info = {
    id: 'ski',
    title: 'Ski down to Khawal',
    icon: 'ski',
    note: ['Skis from the man at the hut behind the airport, and 900 metres of snow down to the village. Three others are out on the mountain and race you for prize money. When no snow lies, you ski on a winter day.'],
    hours: [6.5, 17],
  };
  locks = false;
  races = true;
  sole = true;
  within = 190;
  sight = 320;
  r = 3;
  room: [number, number] = [3.5, 1];
  private line: THREE.Vector3[] = [];
  private way: Way | null = null;
  private wide = 24;
  /** base: at the foot, or anywhere without a clock; run: from the top, against the clock; line: before the word, in a row with the others; race */ private state: '' | 'up' | 'base' | 'run' | 'line' | 'race' | 'leaves' = '';
  /** which of its black screens is the last one */ private turn = 0;
  private black = false;
  private winter = false;
  /** how far down the run he is, metres */ private s = 0;
  private t = 0;
  private others: Company | null = null;
  private crew: Person[] = [];
  private passes: Pass[] = [];
  private gates: Gates | null = null;
  /** gates behind him, and seconds he lost at them */ private next = 0;
  private lost = 0;
  /** seconds to the word */ private word = 0;
  /** through the last gate, but somebody can still be faster with what he lost */ private open = false;
  private goal: Gate | null = null;
  private lift: Lift | null = null;
  private sticks: THREE.InstancedMesh | null = null;
  private shown = '';
  /** seconds the keys stay on the screen: longer the first time, then only while he stands */ private hint = 0;
  private told = false;
  find() {
    const w = this.g.world,
      R = w.valley?.runs?.[0];
    if (R && !this.line.length) {
      for (let i = 0; i < R.p.length; i += 3) this.line.push(new THREE.Vector3(R.p[i], R.p[i + 1], R.p[i + 2]));
      this.wide = R.w;
      this.way = way(this.line, R.w);
      this.passes = passes(70, this.last - 40);
    }
    return { x: 1398.6, z: 5058.4, y: w.heightAt(1398.6, 5058.4), yaw: Math.PI };
  }
  get absent() {
    return !this.g.world.valley?.runs?.length;
  }
  /** metres from the top to the last gate */ private get last() {
    return this.way!.len - HOME;
  }
  private get bare() {
    return this.g.sky.lie < 0.5;
  }
  label(): Pair {
    return [this.bare ? 'Ski down the mountain, on a winter day' : 'Ski down the mountain'];
  }
  private get times() {
    return (this.L.save.times ??= {});
  }
  get record() {
    const b = this.times[this.info.id],
      n = this.times.ski_race?.won;
    return b && clock(b.best) + (n ? `, ${n} ${n > 1 ? 'races' : 'race'} won` : '');
  }
  keep() {
    return this.on;
  }
  build(root: THREE.Group) {
    const o = rack();
    /* against the front of the hut, beside its door */ o.position.set(-0.85, 0, 2.78);
    o.rotation.y = Math.PI;
    root.add(o);
    this.solid(-0.85, 0.6, 2.5, 0.95, 0.6, 0.35);
    this.goal ??= gate(this.g, this.way!.at(this.last, 0), 6.5, 4.6);
    this.g.engine.adopt(this.goal.root);
    this.lift ??= new Lift(this.g, this.cable());
    const p = this.person('man_c', 'The ski man', 1.25, 1.5);
    p.brain = () => {
      p.ts = 0;
    };
  }
  hide() {
    this.goal?.remove();
    this.goal = null;
    this.lift?.drop();
    this.lift = null;
    if (this.sticks) {
      this.sticks.removeFromParent();
      this.sticks.geometry.dispose();
      (this.sticks.material as THREE.Material).dispose();
      this.sticks.dispose();
      this.sticks = null;
    }
    super.hide();
  }
  idle(dt: number, d: number) {
    if (d < 120) this.goal?.wave(this.g.time);
    this.lift?.update(dt, this.g.sky.lie > 0.5 && this.inHours);
  }
  /** The line of the rope, from the foot to the top. */
  private cable() {
    const out: { x: number; z: number }[] = [];
    for (let s = this.way!.len + PAST; s > 5; s -= 5) out.push(this.way!.at(s, ASIDE));
    return out;
  }
  /** Sticks with red heads on the open side, so that the way is seen from above; on the other side stand the posts of the lift. */
  private mark() {
    if (this.sticks) return;
    const n = Math.floor(this.last / APART),
      geo = new THREE.CylinderGeometry(0.022, 0.028, 1.9, 7, 4).translate(0, 0.75, 0),
      y = geo.attributes.position,
      c = new Float32Array(y.count * 3),
      red = new THREE.Color(0xb2301f),
      wood = new THREE.Color(0x8a6a45);
    for (let i = 0; i < y.count; i++) (y.getY(i) > 1.2 ? red : wood).toArray(c, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = (this.sticks = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), n)),
      o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const p = this.way!.at(i * APART + 3, 1 - this.wide / 2);
      o.position.set(p.x, 0, p.z);
      o.position.y = this.g.world.heightAt(o.position.x, o.position.z);
      o.rotation.set(Math.sin(i * 5.1) * 0.07, i, Math.sin(i * 3.7) * 0.07);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.castShadow = true;
    m.computeBoundingSphere();
    this.g.scene.add(m);
    this.g.engine.adopt(m);
  }
  begin() {
    this.told = false;
    this.hint = 9;
    void this.go('base');
  }
  private async curtain(to: 0 | 1, me: number) {
    this.black = true;
    await this.g.ui.fade(to, 0.45);
    if (me !== this.turn) return false;
    this.black = !!to;
    return true;
  }
  /** Until the ground up there, the others and the bare trees of winter are made, 8 seconds at most. */
  private settled(me: number) {
    const g = this.g,
      t0 = performance.now(),
      top = this.line[0],
      half = this.line[this.line.length >> 1];
    return new Promise<boolean>((done) => {
      const look = () => {
        if (me !== this.turn) return done(false);
        const trees = g.sky.look.bare > 0.01 && !g.sky.leaves.ready,
          t = performance.now() - t0;
        if (trees) g.sky.leaves.rush = true;
        if ((t > 350 && !trees && this.crew.every((p) => p.whole) && g.world.there(top.x, top.z) && g.world.there(half.x, half.z)) || t > 8000) done(true);
        else setTimeout(look, 60);
      };
      look();
    });
  }
  /** Those who ski here all day. */
  private meet() {
    if (this.others || !this.lift) return;
    const n = this.g.npcs;
    this.others = new Company(
      this.g,
      this.way!,
      this.lift,
      this.L.hero.ski,
      OTHERS.map((o) => {
        const p = this.way!.at(20, 0),
          who = n.spawn({ model: o.model, look: o.face, name: o.name, x: p.x, z: p.z, yaw: p.yaw, story: true } as NpcSpawn) as unknown as Person;
        this.crew.push(who);
        return { ...o, who };
      }),
    );
    this.others.spread();
  }
  /** On skis on a black screen: to the foot of the lift, to the top, or to the start of a race. */
  private async go(to: 'base' | 'run' | 'line') {
    const g = this.g,
      H = this.L.hero,
      me = ++this.turn,
      top = to !== 'base';
    let a = top ? this.way!.at(1, 0) : this.foot();
    this.state = 'up';
    this.by = '';
    this.panel();
    this.quiet();
    g.player.setControl(false);
    if (!(await this.curtain(1, me))) return;
    H.ski.off();
    if (this.bare) {
      this.winter = true;
      g.sky.scene({ season: 'winter', weather: 'clear' });
    }
    g.player.teleport(a.x, a.z, a.yaw);
    this.meet();
    if (!(await this.settled(me))) return;
    this.mark();
    this.t = this.next = this.lost = 0;
    this.gates?.remove();
    this.gates = null;
    if (to === 'line') {
      g.player.heal(100);
      this.gates = new Gates(g, this.way!, this.passes);
      a = this.others!.line(this.passes, Math.min(5, this.times.ski_race?.won ?? 0) * 0.6);
      this.word = 3.7;
      this.told = false;
      g.audio.music('tense');
    }
    H.ski.start(a.x, a.z, a.yaw);
    g.audio.play('ski_click', { vol: 0.8 });
    this.s = top ? 1 : this.way!.len;
    this.state = to;
    this.panel();
    if (!(await this.curtain(0, me))) return;
    if (to !== 'line') g.player.setControl(true);
  }
  /** No race and no clock any more. */
  private quiet() {
    if (this.state === 'race' || this.state === 'line' || this.open) this.g.audio.music('explore');
    this.open = false;
    this.others?.rest();
    this.g.ui.meter(null);
    this.g.ui.count('');
  }
  /** Beside the rope, a few steps from the motorbike. */
  private foot() {
    const q = this.lift!.spot(13, 0, new THREE.Vector3()),
      yaw = this.lift!.way(13);
    return { x: q.x + Math.cos(yaw) * 1.3, z: q.z - Math.sin(yaw) * 1.3, yaw };
  }
  quits() {
    if (this.state !== 'up' && this.state !== 'leaves') void this.down();
    return this.state !== '';
  }
  /** Back at the hut the man takes the skis again. */
  private async down() {
    const s = this.stand,
      g = this.g,
      me = ++this.turn;
    this.quiet();
    this.state = 'leaves';
    this.panel();
    g.player.setControl(false);
    if (!(await this.curtain(1, me))) return;
    this.L.hero.ski.off();
    g.audio.play('ski_click', { vol: 0.8 });
    g.player.teleport(s.x, s.z, s.yaw, s.y);
    this.L.stop();
  }
  end() {
    const g = this.g;
    this.turn++;
    this.quiet();
    this.state = this.shown = '';
    this.L.hero.ski.off();
    this.others?.off();
    this.others = null;
    for (const p of this.crew.splice(0)) p.remove();
    this.gates?.remove();
    this.gates = null;
    if (this.winter && !g.missions.active) g.sky.scene(null);
    this.winter = false;
    if (g.player.health > 0) g.player.setControl(true);
    if (this.black) void g.ui.fade(0, 0.6);
    this.black = false;
  }
  tick(dt: number) {
    const g = this.g,
      S = this.L.hero.ski,
      p = g.player.position,
      R = this.lift,
      W = this.way!,
      all = this.last;
    R?.update(dt, true);
    if (this.state === 'up' && !S.on) return;
    if (this.state === '' || this.state === 'leaves') return;
    /* something has put him somewhere else */ if (!S.on) return this.L.stop();
    this.goal?.wave(g.time);
    const v = S.glide.speed,
      was = this.s,
      q = W.near(p.x, p.z, this.s);
    this.s = (Math.abs(q.x) > 40 ? W.near(p.x, p.z, -1) : q).s;
    this.others?.update(dt, all, this.s);
    this.gates?.update(dt, [S.glide, ...(this.others?.bodies ?? [])]);
    if (this.state === 'up') return;
    if (this.open) this.result();
    if (this.state === 'line' || this.state === 'race') return this.race(dt, v, was, q.x);
    const n = R?.near(p.x, p.z),
      at = !!n && n.d < 2.6 && v < 6 && n.s > 10 && n.s < R!.len - 30;
    this.hint = v > 1.5 ? this.hint - dt : Math.max(this.hint, v < 0.4 && this.told ? 1 : 0);
    if (this.hint < 0) this.told = true;
    this.by = S.up !== null ? 'on' : at ? 'at' : '';
    this.panel();
    if (!g.ui.blocking) {
      if (g.input.pressed('KeyT')) return void this.go('run');
      if (g.input.pressed('KeyR') && !this.open) return void this.go('line');
      if (g.input.pressed('KeyE')) {
        if (S.up !== null) S.let();
        else if (at && S.grab(R!)) {
          this.state = 'base';
          g.audio.play('cloth', { vol: 0.5 });
        }
      }
    }
    /* the rope ends: he lets go, stops and turns to the valley */ if (S.up !== null && S.up > R!.len - 7) {
      S.let();
      S.halt = true;
      S.face = W.at(14, 0).yaw;
      this.told = false;
      this.hint = 6;
    }
    const s = this.s;
    if (S.up === null && s < OFF) {
      /* at the top: from here it counts */ this.state = 'run';
      this.t = S.top = S.falls = 0;
      if (Math.abs(wrap(S.glide.way - W.at(Math.max(0, s), 0).yaw)) < 1 && S.face === null) S.halt = false;
    }
    if (this.state === 'base') {
      if (s > all && S.up === null && v > 2) S.halt = true;
      g.ui.meter(S.up === null ? null : ['Up the mountain'], S.up ?? 0, R!.len);
      return;
    }
    if (s > OFF) this.t += dt;
    if (s < all) return g.ui.meter([`${clock(this.t)}   ${Math.round(v * 3.6)} km/h`], Math.max(0, s), all);
    this.state = 'base';
    S.halt = true;
    this.done(S.top, S.falls);
  }
  /** From the row at the top to the last gate. `x`: metres left of the middle. */
  private race(dt: number, v: number, was: number, x: number) {
    const g = this.g,
      S = this.L.hero.ski,
      C = this.others!,
      all = this.last;
    if (!g.ui.blocking && g.input.pressed('KeyT') && !this.black) return void this.go('line');
    if (this.state === 'line') {
      if (this.black) return;
      const n = Math.ceil(this.word),
        k = Math.ceil((this.word -= dt));
      if (k < n && k > 0) {
        g.ui.count(String(k));
        g.audio.play('ui_click', { vol: 0.9, rate: 0.7 });
      }
      if (this.word > 0) return;
      this.state = 'race';
      this.panel();
      g.ui.count('Go!', 1.1);
      g.audio.play('whistle', { vol: 0.9 });
      g.audio.music('chase');
      g.player.setControl(true);
      C.go();
      return;
    }
    this.t += dt;
    this.hint = v < 0.4 && this.t > 3 ? 1 : 0;
    this.panel();
    const P = this.passes[this.next];
    if (P && this.s > P.s && was <= P.s) {
      this.next++;
      if (Math.abs(x) > 40 || Math.abs(x - P.x) > HALF) {
        this.lost += MISS;
        g.ui.count(`+${MISS} s`, 1.2);
        g.audio.play('ui_fail', { vol: 0.5 });
      } else g.audio.play('ui_click', { vol: 0.45, rate: 1.3 });
    }
    if (this.s < all) return g.ui.meter([`${PLACE[C.place(this.s, this.lost) - 1]} of ${OTHERS.length + 1}   ${clock(this.t + this.lost)}   ${Math.round(v * 3.6)} km/h`], Math.max(0, this.s), all);
    /* gates he went round altogether */ this.lost += MISS * (this.passes.length - this.next);
    this.state = 'base';
    this.open = S.halt = true;
    this.told = true;
    g.ui.meter(null);
    this.result();
  }
  /** His place, as soon as nobody can be faster any more. */
  private result() {
    const g = this.g,
      t = Math.round((this.t + this.lost) * 10) / 10,
      place = this.others!.final(this.t + this.lost);
    if (place === null) return;
    const old = this.times.ski_race,
      won = (old?.won ?? 0) + (place === 1 ? 1 : 0),
      pay = PRIZE[place - 1] ?? 0,
      n = this.lost / MISS;
    this.quiet();
    this.times.ski_race = { best: Math.min(t, old?.best ?? 1e9), at: [], ...(won && { won }) };
    this.L.done(this.info.id);
    if (pay) this.L.pay(pay);
    g.audio.play('ui_objective', { vol: 0.6 });
    g.ui.count(['First!', 'Second!', 'Third!'][place - 1] ?? PLACE[place - 1], 2);
    g.ui.toast([`${PLACE[place - 1]} of ${OTHERS.length + 1} in ${clock(t)}`], [`${pay ? `${pay} afghani in prize money.` : 'Only the first three win money.'}${n ? ` ${n} ${n > 1 ? 'gates' : 'gate'} missed.` : ''}`]);
  }
  /** Through the gate: his time and how fast he was. A time counts only for one who came down the run. */
  private done(top: number, falls: number) {
    const id = this.info.id,
      was: Best | undefined = this.times[id],
      t = Math.round(this.t * 10) / 10,
      d = was ? t - was.best : 0;
    this.g.ui.meter(null);
    this.g.audio.play('ui_objective', { vol: 0.6 });
    if (!was || d < 0) this.times[id] = { best: t, at: [] };
    this.L.done(id);
    this.g.ui.toast(
      [`Down in ${clock(t)}`],
      [`Fastest ${Math.round(top * 3.6)} km/h${falls ? `, ${falls} ${falls > 1 ? 'falls' : 'fall'}` : ''}. ${!was ? '' : d < 0 ? `Your best time, by ${(-d).toFixed(1)} seconds.` : `Your best is still ${clock(was.best)}.`}`],
    );
  }
  /** the rope is in reach, or in his hands */ private by: '' | 'at' | 'on' = '';
  private panel() {
    const s = this.state,
      racing = s === 'line' || s === 'race',
      open = s === 'base' ? this.by !== 'on' || this.hint > 0 : s === 'line' || ((s === 'run' || s === 'race') && this.hint > 0),
      as = open ? `${s} ${this.by} ${this.told} ${this.open}` : '';
    if (as === this.shown) return;
    this.shown = as;
    const keys: [string, Pair][] = [];
    if (this.by === 'on') keys.push(['E', ['Let go of the rope']]);
    else {
      if (!this.told) keys.push(['A D', ['Turn']], ['W', ['Push off, crouch for speed']], ['S', ['Brake']], ['Space', ['Jump']]);
      if (this.by && !racing) keys.push(['E', ['Take hold of the rope']]);
      if (!racing && !this.open) keys.push(['R', ['Race the others']]);
    }
    keys.push(['T', [racing ? 'Start the race again' : s === 'base' ? 'To the top at once' : 'Start again at the top']], ['X', ['Give back the skis']]);
    this.L.ui.panel(as ? { title: [racing ? 'Race down to Khawal' : this.info.title], keys, ...(s === 'line' && { note: [`Go through every gate. One that you miss costs ${MISS} seconds.`] }) } : null);
  }
}
