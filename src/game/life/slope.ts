import type { Pair } from '../../core/read';
import * as THREE from 'three';
import type { Person } from '../../actors/person';
import type { NpcSpawn } from '../../core/types';
import { Company, MISS, type Entry } from '../../ski/company';
import { SKIS, rack } from '../../ski/gear';
import { wrap } from '../../ski/glide';
import { Lift } from '../../ski/lift';
import { HALF } from '../../ski/mind';
import type { Best } from '../free';
import { PLACE } from '../race/field';
import { clock } from '../race/trial';
import { Act, type Info } from './act';
import { HILLS, Hill } from './hill';
/** metres of a run before the clock starts */ const OFF = 26,
  /** the rope runs so far beside the middle of the first run, and ends so far past its foot */ ASIDE = 12.7,
  PAST = 7,
  /** afghani for the first, the second and the third of a race */ PRIZE = [1500, 700, 300];
/** The three who ski here: they are out every day, and race whoever asks. */
const OTHERS: (Omit<Entry, 'who'> & { name: string; model: NpcSpawn['model']; face: number })[] = [
  { name: 'Nilofar', model: 'woman_b', face: 1, look: { board: [0x1f6f78, 0xe8e0cf, 0x23262b], boot: 0x5a2a30, pole: 0xb9bcc0 }, race: 25, lead: [[0, 3], [0.3, 16], [0.65, 14], [0.9, 3], [1, -3]], lo: 0.8, hi: 1.1, free: 17, lane: -2.5 },
  { name: 'Karim', model: 'man_a', face: 2, look: { board: [0x6b4a8a, 0x23262b, 0xe8e4da], boot: 0x2b2d31, pole: 0x6d7278 }, race: 23.5, lead: [[0, 2], [0.4, 10], [0.8, -2], [1, -12]], lo: 0.78, hi: 1.1, free: 14.5, lane: 2.5 },
  { name: 'Taher', model: 'man_b', face: 1, look: { board: [0x5d7a3a, 0xe8e4da, 0x7a3b22], boot: 0x6b6257, pole: 0x8f9499 }, race: 22, lead: [[0, 0], [0.4, -6], [1, -35]], lo: 0.75, hi: 1.1, free: 12, lane: 0 },
];
/** hut: he looks through the list; up: a black screen; base: at the foot, or anywhere without a clock; run: from the top, against the clock; line: before the word, in a row with the others */
type State = '' | 'hut' | 'up' | 'base' | 'run' | 'line' | 'race' | 'leaves';
/** Skiing above Khawal: a man at the hut lends skis and, when no snow lies, brings one to a day in winter. Up it goes on a rope that his motorbike pulls, or at once on a black screen. The ride itself is src/ski. */
export class Slope extends Act {
  info: Info = {
    id: 'ski',
    title: 'Ski down to Khawal',
    icon: 'ski',
    note: ['The man at the hut behind the airport lends skis for three runs down the mountain. Three others are out there and race you for prize money. When no snow lies, you ski on a winter day. A minivan from the bus station takes you there.'],
    hours: [6.5, 17],
  };
  locks = false;
  races = true;
  sole = true;
  within = 190;
  sight = 320;
  r = 3;
  room: [number, number] = [3.5, 1];
  private hills: Hill[] = [];
  private hill!: Hill;
  private state: State = '';
  /** the line of the list he is on */ private sel = 0;
  /** which of its black screens is the last one */ private turn = 0;
  private black = false;
  private winter = false;
  /** how far down the run he is, metres */ private s = 0;
  private t = 0;
  private lift: Lift | null = null;
  private others: Company | null = null;
  private crew: Person[] = [];
  /** gates behind him, and seconds he lost at them */ private next = 0;
  private lost = 0;
  /** seconds to the word */ private word = 0;
  /** through the last gate, but somebody can still be faster with what he lost */ private open = false;
  private shown = '';
  /** seconds the keys stay on the screen: longer the first time, then only while he stands */ private hint = 0;
  private told = false;
  /** the rope is in reach, or in his hands */ private by: '' | 'at' | 'on' = '';
  find() {
    const w = this.g.world;
    if (!this.hills.length) {
      this.hills = (w.valley?.runs ?? []).slice(0, HILLS.length).map((r, i) => new Hill(this.g, HILLS[i], r, !i));
      this.hill = this.hills[0];
    }
    return { x: 1398.6, z: 5058.4, y: w.heightAt(1398.6, 5058.4), yaw: Math.PI };
  }
  get absent() {
    return !this.g.world.valley?.runs?.length;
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
  private get skis() {
    return Math.min(SKIS.length - 1, this.L.save.skis ?? 0);
  }
  get record() {
    const b = this.times.ski,
      n = HILLS.reduce((s, h) => s + (this.times[h.id + '_race']?.won ?? 0), 0);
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
    this.hills[0].finish();
    this.lift ??= new Lift(this.g, this.cable());
    const p = this.person('man_c', 'The ski man', 1.25, 1.5);
    p.brain = () => {
      p.ts = 0;
    };
  }
  hide() {
    for (const h of this.hills) h.hide();
    this.lift?.drop();
    this.lift = null;
    super.hide();
  }
  idle(dt: number, d: number) {
    if (d < 120) this.hills[0].update(dt, []);
    this.lift?.update(dt, this.g.sky.lie > 0.5 && this.inHours);
  }
  /** The line of the rope, from the foot to the top. */
  private cable() {
    const out: { x: number; z: number }[] = [],
      W = this.hills[0].way;
    for (let s = W.len + PAST; s > 5; s -= 5) out.push(W.at(s, ASIDE));
    return out;
  }
  begin() {
    this.told = false;
    this.hint = 9;
    this.state = 'hut';
    this.sel = 0;
    this.g.player.setControl(false);
    this.list();
  }
  /** The runs, and under them the next better skis: chosen with W and S. */
  private list() {
    const more = SKIS[this.skis + 1],
      m = this.g.missions.money,
      buys = !!more && this.sel === this.hills.length,
      rows = this.hills.map(({ about }) => ({ t: about.name, r: this.times[about.id] ? clock(this.times[about.id].best) : about.kind }));
    this.L.ui.panel({
      title: [this.info.title],
      note: [buys ? `They slide better and hold in tighter turns. You have ${m} afghani.` : this.hill.about.note],
      rows: more ? [...rows, { t: more.name, r: `${more.price}`, off: more.price > m }] : rows,
      sel: this.sel,
      keys: [
        ['W S', ['Choose']],
        ['X', ['Leave']],
      ],
      main: ['E', [buys ? (more.price > m ? 'Not enough money' : `Buy for ${more.price} afghani`) : 'Put on the skis']],
    });
  }
  private choose() {
    const I = this.g.input,
      n = this.hills.length + (SKIS[this.skis + 1] ? 1 : 0),
      step = I.pressed('KeyS') || I.pressed('ArrowDown') ? 1 : I.pressed('KeyW') || I.pressed('ArrowUp') ? n - 1 : 0;
    if (step) {
      this.sel = (this.sel + step) % n;
      this.g.audio.play('ui_move', { vol: 0.6 });
    }
    this.hill = this.hills[this.sel] ?? this.hill;
    if (!I.pressed('KeyE')) return this.list();
    if (this.sel < this.hills.length) return void this.go(this.sel ? 'run' : 'base');
    const k = SKIS[this.skis + 1];
    if (!this.L.spend(k.price)) return this.g.audio.play('ui_fail', { vol: 0.6 });
    this.L.save.skis = this.skis + 1;
    this.L.store();
    this.sel = 0;
    this.g.audio.play('ui_pay');
    this.g.ui.toast([k.name], ['They are yours now, for every run and every race.']);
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
      W = this.hill.way,
      top = W.at(1, 0),
      half = W.at(W.len / 2, 0);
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
    if (!this.others && this.lift) {
      const W = this.hills[0].way,
        p = W.at(20, 0);
      this.crew = OTHERS.map((o) => this.g.npcs.spawn({ model: o.model, look: o.face, name: o.name, x: p.x, z: p.z, yaw: p.yaw, story: true } as NpcSpawn) as unknown as Person);
      this.others = new Company(
        this.g,
        W,
        this.lift,
        this.L.hero.ski,
        OTHERS.map((o, i) => ({ ...o, who: this.crew[i] })),
      );
      this.others.spread();
    } else if (this.others?.away) this.others.spread();
  }
  /** On skis on a black screen: to the foot of the lift, to the top, or to the start of a race. */
  private async go(to: 'base' | 'run' | 'line') {
    const g = this.g,
      H = this.L.hero,
      me = ++this.turn,
      h = this.hill;
    let a = to === 'base' ? this.foot() : h.way.at(1, 0);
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
    for (const q of this.hills) if (q !== h) q.hide(q !== this.hills[0]);
    h.show();
    h.race(to === 'line');
    this.t = this.next = this.lost = 0;
    if (to === 'line') {
      g.player.heal(100);
      a = this.others!.line(h.way, h.passes, Math.min(5, this.times[h.about.id + '_race']?.won ?? 0) * 0.6);
      this.word = 3.7;
      this.told = false;
      g.audio.music('tense');
    }
    H.ski.start(a.x, a.z, a.yaw, this.skis);
    g.audio.play('ski_click', { vol: 0.8 });
    this.s = to === 'base' ? h.way.len : 1;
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
    if (this.state === 'hut') return false;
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
    for (const h of this.hills) h.hide(h !== this.hills[0]);
    this.hill = this.hills[0];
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
      W = this.hill.way,
      all = this.hill.last;
    R?.update(dt, this.state !== 'hut' || !this.bare);
    if (this.state === 'hut') return this.choose();
    if (this.state === '' || this.state === 'leaves' || (this.state === 'up' && !S.on)) return;
    /* something has put him somewhere else */ if (!S.on) return this.L.stop();
    const v = S.glide.speed,
      was = this.s,
      q = W.near(p.x, p.z, this.s);
    this.s = (Math.abs(q.x) > 40 ? W.near(p.x, p.z, -1) : q).s;
    this.others?.update(dt, all, this.s);
    this.hill.update(dt, [S.glide, ...(this.others?.bodies ?? [])]);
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
    if (s < all) return g.ui.meter([`${clock(this.t)}\u2003${Math.round(v * 3.6)} km/h`], Math.max(0, s), all);
    this.state = 'base';
    S.halt = true;
    this.done(S.top, S.falls);
  }
  /** From the row at the top to the last gate. `x`: metres left of the middle. */
  private race(dt: number, v: number, was: number, x: number) {
    const g = this.g,
      S = this.L.hero.ski,
      C = this.others!,
      { last: all, passes } = this.hill;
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
    const P = passes[this.next];
    if (P && this.s > P.s && was <= P.s) {
      this.next++;
      if (Math.abs(x) > 40 || Math.abs(x - P.x) > HALF) {
        this.lost += MISS;
        g.ui.count(`+${MISS} s`, 1.2);
        g.audio.play('ui_fail', { vol: 0.5 });
      } else g.audio.play('ui_click', { vol: 0.45, rate: 1.3 });
    }
    if (this.s < all) return g.ui.meter([`${PLACE[C.place(this.s, this.lost) - 1]} of ${OTHERS.length + 1}\u2003${clock(this.t + this.lost)}\u2003${Math.round(v * 3.6)} km/h`], Math.max(0, this.s), all);
    /* gates he went round altogether */ this.lost += MISS * (passes.length - this.next);
    this.state = 'base';
    this.open = S.halt = this.told = true;
    g.ui.meter(null);
    this.result();
  }
  /** His place, as soon as nobody can be faster any more. */
  private result() {
    const g = this.g,
      t = Math.round((this.t + this.lost) * 10) / 10,
      place = this.others!.final(this.t + this.lost);
    if (place === null) return;
    const id = this.hill.about.id + '_race',
      old = this.times[id],
      won = (old?.won ?? 0) + (place === 1 ? 1 : 0),
      pay = PRIZE[place - 1] ?? 0,
      n = this.lost / MISS;
    this.quiet();
    this.times[id] = { best: Math.min(t, old?.best ?? 1e9), at: [], ...(won && { won }) };
    this.L.done(this.info.id);
    this.L.pay(pay);
    g.audio.play('ui_objective', { vol: 0.6 });
    g.ui.count(['First!', 'Second!', 'Third!'][place - 1] ?? PLACE[place - 1], 2);
    g.ui.toast([`${PLACE[place - 1]} of ${OTHERS.length + 1} in ${clock(t)}`], [`${pay ? `${pay} afghani in prize money.` : 'Only the first three win money.'}${n ? ` ${n} ${n > 1 ? 'gates' : 'gate'} missed.` : ''}`]);
  }
  /** Through the last gate: his time and how fast he was. A time counts only for one who came down the whole run. */
  private done(top: number, falls: number) {
    const id = this.hill.about.id,
      was: Best | undefined = this.times[id],
      t = Math.round(this.t * 10) / 10,
      d = was ? t - was.best : 0;
    this.g.ui.meter(null);
    this.g.audio.play('ui_objective', { vol: 0.6 });
    if (!was || d < 0) this.times[id] = { best: t, at: [] };
    this.L.done(this.info.id);
    this.g.ui.toast(
      [`Down in ${clock(t)}`],
      [`Fastest ${Math.round(top * 3.6)} km/h${falls ? `, ${falls} ${falls > 1 ? 'falls' : 'fall'}` : ''}. ${!was ? '' : d < 0 ? `Your best time, by ${(-d).toFixed(1)} seconds.` : `Your best is still ${clock(was.best)}.`}`],
    );
  }
  private panel() {
    const s = this.state,
      racing = s === 'line' || s === 'race',
      open = s === 'base' ? this.by !== 'on' || this.hint > 0 : s === 'line' || ((s === 'run' || s === 'race') && this.hint > 0),
      as = open ? `${s} ${this.by} ${this.told} ${this.open}` : '-';
    if (as === this.shown) return;
    this.shown = as;
    if (!open) return this.L.ui.panel(null);
    const keys: [string, Pair][] = [];
    if (this.by === 'on') keys.push(['E', ['Let go of the rope']]);
    else {
      if (!this.told) keys.push(['A D', ['Turn']], ['W', ['Push off, crouch for speed']], ['S', ['Brake']], ['Space', ['Jump']]);
      if (this.by && !racing) keys.push(['E', ['Take hold of the rope']]);
      if (!racing && !this.open) keys.push(['R', ['Race the others']]);
    }
    keys.push(['T', [racing ? 'Start the race again' : s === 'base' ? 'To the top at once' : 'Start again at the top']], ['X', ['Give back the skis']]);
    this.L.ui.panel({ title: [racing ? 'Race down to Khawal' : this.hill.about.name], keys, ...(s === 'line' && { note: [`Go through every gate. One that you miss costs ${MISS} seconds.`] }) });
  }
}
