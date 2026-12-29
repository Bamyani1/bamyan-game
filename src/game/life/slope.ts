import type { Pair } from '../../core/read';
import * as THREE from 'three';
import { rack } from '../../ski/gear';
import type { Best } from '../free';
import { gate, type Gate } from '../race/arch';
import { clock } from '../race/trial';
import { Act, type Info } from './act';
/** metres of the run before the clock starts, and before its foot where it stops: from there it is flat to the village */ const OFF = 8,
  HOME = 38,
  /** metres from one pair of sticks to the next */ APART = 44;
/** Skiing above Khawal: a man at the hut lends skis, brings one up to the top on a black screen and, when no snow lies, to a day in winter. The ride itself is src/ski. */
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
  private state: '' | 'up' | 'run' | 'home' | 'leaves' = '';
  /** which of its black screens is the last one */ private turn = 0;
  private black = false;
  private winter = false;
  private i = 0;
  private t = 0;
  private goal: Gate | null = null;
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
    const p = this.person('man_c', 'The ski man', 1.25, 1.5);
    p.brain = () => {
      p.ts = 0;
    };
  }
  hide() {
    this.goal?.remove();
    this.goal = null;
    if (this.sticks) {
      this.sticks.removeFromParent();
      this.sticks.geometry.dispose();
      (this.sticks.material as THREE.Material).dispose();
      this.sticks.dispose();
      this.sticks = null;
    }
    super.hide();
  }
  idle(_dt: number, d: number) {
    if (d < 120) this.goal?.wave(this.g.time);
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
  /** Sticks with red heads on both sides, so that the way is seen from above. */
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
    const m = (this.sticks = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), n * 2)),
      o = new THREE.Object3D();
    for (let i = 0; i < n * 2; i++) {
      const p = this.spotAt((i >> 1) * APART + 3),
        s = (i % 2 ? 1 : -1) * (this.wide / 2 - 1);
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
    void this.up();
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
  private async up() {
    const g = this.g,
      H = this.L.hero,
      me = ++this.turn,
      a = this.spotAt(1);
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
    this.i = 1;
    this.t = 0;
    this.state = 'run';
    this.panel();
    if (!(await this.curtain(0, me))) return;
    g.player.setControl(true);
  }
  quits() {
    if (this.state === 'run' || this.state === 'home') void this.down();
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
      p = g.player.position;
    if (this.state !== 'run' && this.state !== 'home') return;
    /* something has put him somewhere else */ if (!S.on) return this.L.stop();
    this.goal?.wave(g.time);
    const v = S.glide.speed;
    this.hint = v > 1.5 ? this.hint - dt : Math.max(this.hint, v < 0.4 && this.told ? 1 : 0);
    if (this.hint < 0) this.told = true;
    this.panel();
    if (g.input.pressed('KeyT') && !g.ui.blocking) return void this.up();
    const far = (i: number) => Math.hypot(this.line[i].x - p.x, this.line[i].z - p.z);
    for (let k = 0; k < 6 && this.i < this.line.length - 1 && far(this.i + 1) < far(this.i); k++) this.i++;
    const all = this.along[this.along.length - 1] - HOME,
      a = this.line[this.i - 1],
      yaw = Math.atan2(this.line[this.i].x - a.x, this.line[this.i].z - a.z),
      s = this.along[this.i - 1] + (p.x - a.x) * Math.sin(yaw) + (p.z - a.z) * Math.cos(yaw);
    if (this.state === 'home') return;
    if (s > OFF) this.t += dt;
    if (s < all) return g.ui.meter([`${clock(this.t)}   ${Math.round(v * 3.6)} km/h`], Math.max(0, s), all);
    this.state = 'home';
    S.halt = true;
    this.done(S.top, S.falls);
    this.panel();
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
  private panel() {
    const s = this.state,
      as = s === 'home' || (s === 'run' && this.hint > 0) ? s + this.told : '';
    if (as === this.shown) return;
    this.shown = as;
    const again: [string, Pair][] = [
      ['T', [s === 'home' ? 'Up again' : 'Start again at the top']],
      ['X', ['Give back the skis']],
    ];
    this.L.ui.panel(
      as
        ? {
            title: [this.info.title],
            keys: this.told || s === 'home' ? again : [['A D', ['Turn']], ['W', ['Push off, crouch for speed']], ['S', ['Brake']], ['Space', ['Jump']], ...again],
          }
        : null,
    );
  }
}
