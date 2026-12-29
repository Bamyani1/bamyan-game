import type { Pair } from '../../core/read';
import * as THREE from 'three';
import { rack } from '../../ski/gear';
import { wrap } from '../../ski/glide';
import { Lift } from '../../ski/lift';
import type { Best } from '../free';
import { gate, type Gate } from '../race/arch';
import { clock } from '../race/trial';
import { Act, type Info } from './act';
/** metres of the run before the clock starts, and before its foot where it stops: from there it is flat to the village */ const OFF = 26,
  HOME = 38,
  /** metres from one pair of sticks to the next */ APART = 44,
  /** the rope runs so far beside the middle of the run, and ends so far past its foot */ ASIDE = 12.7,
  PAST = 7;
/** Skiing above Khawal: a man at the hut lends skis and, when no snow lies, brings one to a day in winter. Up it goes on a rope that his motorbike pulls, or at once on a black screen. The ride itself is src/ski. */
export class Slope extends Act {
  info: Info = {
    id: 'ski',
    title: 'Ski down to Khawal',
    icon: 'ski',
    note: ['Skis from the man at the hut behind the airport, and 900 metres of snow down to the village. When no snow lies, you ski on a winter day.'],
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
  private along: number[] = [];
  private wide = 24;
  /** base: at the foot, or anywhere without a clock; run: from the top, against the clock */ private state: '' | 'up' | 'base' | 'run' | 'leaves' = '';
  /** which of its black screens is the last one */ private turn = 0;
  private black = false;
  private winter = false;
  private i = 0;
  private t = 0;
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
      let s = 0;
      this.along = this.line.map((p, i) => (s += i ? Math.hypot(p.x - this.line[i - 1].x, p.z - this.line[i - 1].z) : 0));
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
  get record() {
    const b = this.times[this.info.id];
    return b && clock(b.best);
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
    this.goal ??= gate(this.g, this.spotAt(this.along[this.along.length - 1] - HOME), 6.5, 4.6);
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
  /** A place on the run, so many metres from its top. */
  private spotAt(s: number) {
    let i = 1;
    while (i < this.along.length - 1 && this.along[i] < s) i++;
    const a = this.line[i - 1],
      b = this.line[i],
      k = (s - this.along[i - 1]) / (this.along[i] - this.along[i - 1]);
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
  }
  /** The line of the rope, from the foot to the top. */
  private cable() {
    const all = this.along[this.along.length - 1],
      out: { x: number; z: number }[] = [];
    for (let s = all + PAST; s > 5; s -= 5) {
      const p = this.spotAt(s);
      out.push({ x: p.x + Math.cos(p.yaw) * ASIDE, z: p.z - Math.sin(p.yaw) * ASIDE });
    }
    return out;
  }
  /** Sticks with red heads on the open side, so that the way is seen from above; on the other side stand the posts of the lift. */
  private mark() {
    if (this.sticks) return;
    const n = Math.floor((this.along[this.along.length - 1] - HOME) / APART),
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
      const p = this.spotAt(i * APART + 3),
        s = 1 - this.wide / 2;
      o.position.set(p.x + Math.cos(p.yaw) * s, 0, p.z - Math.sin(p.yaw) * s);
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
    void this.go(false);
  }
  private async curtain(to: 0 | 1, me: number) {
    this.black = true;
    await this.g.ui.fade(to, 0.45);
    if (me !== this.turn) return false;
    this.black = !!to;
    return true;
  }
  /** Until the ground up there and the bare trees of winter are made, 8 seconds at most. */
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
        if ((t > 350 && !trees && g.world.there(top.x, top.z) && g.world.there(half.x, half.z)) || t > 8000) done(true);
        else setTimeout(look, 60);
      };
      look();
    });
  }
  /** On skis on a black screen: to the top, or to the foot of the lift. */
  private async go(top: boolean) {
    const g = this.g,
      H = this.L.hero,
      me = ++this.turn,
      a = top ? this.spotAt(1) : this.foot();
    this.state = 'up';
    this.panel();
    g.ui.meter(null);
    g.player.setControl(false);
    if (!(await this.curtain(1, me))) return;
    H.ski.off();
    if (this.bare) {
      this.winter = true;
      g.sky.scene({ season: 'winter', weather: 'clear' });
    }
    g.player.teleport(a.x, a.z, a.yaw);
    if (!(await this.settled(me))) return;
    this.mark();
    H.ski.start(a.x, a.z, a.yaw);
    g.audio.play('ski_click', { vol: 0.8 });
    this.i = top ? 1 : this.line.length - 1;
    this.t = 0;
    this.state = top ? 'run' : 'base';
    this.panel();
    if (!(await this.curtain(0, me))) return;
    g.player.setControl(true);
  }
  /** Beside the rope, a few steps from the motorbike. */
  private foot() {
    const q = this.lift!.spot(13, 0, new THREE.Vector3()),
      yaw = this.lift!.way(13);
    return { x: q.x + Math.cos(yaw) * 1.3, z: q.z - Math.sin(yaw) * 1.3, yaw };
  }
  quits() {
    if (this.state === 'run' || this.state === 'base') void this.down();
    return this.state !== '';
  }
  /** Back at the hut the man takes the skis again. */
  private async down() {
    const s = this.stand,
      g = this.g,
      me = ++this.turn;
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
    this.state = this.shown = '';
    this.L.hero.ski.off();
    g.ui.meter(null);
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
      all = this.along[this.along.length - 1] - HOME;
    R?.update(dt, true);
    if (this.state !== 'run' && this.state !== 'base') return;
    /* something has put him somewhere else */ if (!S.on) return this.L.stop();
    this.goal?.wave(g.time);
    const v = S.glide.speed,
      n = R?.near(p.x, p.z),
      at = !!n && n.d < 2.6 && v < 6 && n.s > 10 && n.s < R!.len - 30;
    this.hint = v > 1.5 ? this.hint - dt : Math.max(this.hint, v < 0.4 && this.told ? 1 : 0);
    if (this.hint < 0) this.told = true;
    this.by = S.up !== null ? 'on' : at ? 'at' : '';
    this.panel();
    if (!g.ui.blocking) {
      if (g.input.pressed('KeyT')) return void this.go(true);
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
      S.face = this.spotAt(14).yaw;
      this.told = false;
      this.hint = 6;
    }
    const far = (i: number) => Math.hypot(this.line[i].x - p.x, this.line[i].z - p.z);
    for (let k = 0; k < 6 && this.i < this.line.length - 1 && far(this.i + 1) < far(this.i); k++) this.i++;
    for (let k = 0; k < 6 && this.i > 1 && far(this.i - 1) < far(this.i); k++) this.i--;
    const a = this.line[this.i - 1],
      yaw = Math.atan2(this.line[this.i].x - a.x, this.line[this.i].z - a.z),
      s = this.along[this.i - 1] + (p.x - a.x) * Math.sin(yaw) + (p.z - a.z) * Math.cos(yaw);
    if (S.up === null && s < OFF) {
      /* at the top: from here it counts */ this.state = 'run';
      this.t = S.top = S.falls = 0;
      if (Math.abs(wrap(S.glide.way - yaw)) < 1 && S.face === null) S.halt = false;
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
      open = s === 'base' ? this.by !== 'on' || this.hint > 0 : s === 'run' && this.hint > 0,
      as = open ? `${s} ${this.by} ${this.told}` : '';
    if (as === this.shown) return;
    this.shown = as;
    const keys: [string, Pair][] =
      this.by === 'on'
        ? [['E', ['Let go of the rope']]]
        : [
            ...(this.told ? [] : ([['A D', ['Turn']], ['W', ['Push off, crouch for speed']], ['S', ['Brake']], ['Space', ['Jump']]] as [string, Pair][])),
            ...(this.by ? ([['E', ['Take hold of the rope']]] as [string, Pair][]) : []),
          ];
    keys.push(['T', [s === 'base' ? 'To the top at once' : 'Start again at the top']], ['X', ['Give back the skis']]);
    this.L.ui.panel(as ? { title: [this.info.title], keys } : null);
  }
}
