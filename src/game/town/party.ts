import * as THREE from 'three';
import { elements } from '../../combat/elements';
import type { Occupation } from './index';
import { flat, type Soldier } from './soldier';
import { SAY } from './words';
/** calm: his round or his post. stop: they question the hero. chase: after him. fight: he has struck one of them. back: to where they belong. */
type Mode = 'calm' | 'stop' | 'chase' | 'fight' | 'back';
const DAY = 17,
  NIGHT = 21,
  FAR = 62,
  TIRED = 7,
  ASK = 4.2;
/** Soldiers who belong together: a patrol, or the men of a post. */
export abstract class Party {
  men: Soldier[] = [];
  mode: Mode = 'calm';
  protected t = 0;
  private sus = 0;
  private lost = 0;
  private near = 0;
  private stood = 0;
  private asked = false;
  private here = new THREE.Vector3();
  constructor(readonly T: Occupation) {}
  get up() {
    return this.men.filter((m) => !m.down && !m.gone);
  }
  get busy() {
    return this.mode === 'stop' || this.mode === 'chase' || this.mode === 'fight';
  }
  /** what they do when nothing happens */ protected abstract calm(dt: number): void;
  /** the way back; true when they are there */ protected abstract home(): boolean;
  /** at most so many leave their place */ protected runners() {
    return this.up.slice(0, 2);
  }
  protected set(m: Mode) {
    this.mode = m;
    this.t = this.lost = this.near = this.stood = 0;
    this.asked = false;
  }
  protected say(l: readonly (readonly [string, string])[], secs = 2.2) {
    const m = this.up[0];
    if (m) this.T.say(m, l, secs);
  }
  update(dt: number) {
    const T = this.T,
      g = T.g,
      P = g.player,
      E = elements(g),
      men = this.up;
    if (!men.length) return;
    this.t += dt;
    const range = this.mode === 'chase' ? 40 : T.strict ? NIGHT : DAY;
    let sees = false,
      d = 1e9;
    for (const m of men) {
      if (m.look(dt, range)) sees = true;
      d = Math.min(d, m.pos.distanceTo(P.position));
    }
    if (T.held) return;
    switch (this.mode) {
      case 'calm':
        this.calm(dt);
        if (this.mode !== 'calm') break; /* at night they only take, they do not ask */
        if (!T.strict) {
          this.sus = 0;
          break;
        }
        this.sus = Math.max(0, this.sus + (sees ? 1.5 - d / range : T.pace > 3.4 && d < 9 * E.hush(P.position, men[0].pos) ? 0.5 : -0.35) * dt);
        if (this.sus > 0.35)
          for (const m of men)
            if (m.sees || d < 9) m.n.faceTo(P.position);
            else m.n.faceTo(null);
        if (this.sus > 0.9) {
          this.say(SAY.dark);
          this.chase();
        }
        break;
      case 'stop':
        this.question(dt, d);
        break;
      case 'chase': {
        this.lost = sees ? 0 : this.lost + dt;
        if (this.lost > TIRED || d > FAR || P.state === 'dead') {
          if (P.state !== 'dead') this.say(SAY.lost);
          for (const m of men) m.n.follow(null);
          this.set('back');
          break;
        }
        this.near = d < (P.vehicle ? 3.4 : 1.55) && T.pace < (P.vehicle ? 3 : 9) ? this.near + dt : 0;
        if (this.near > 0.3) void T.caught(this);
        break;
      }
      case 'fight':
        if (d > 48 || this.t > 90) {
          for (const m of men) m.fists(false);
          this.set('back');
        }
        break;
      case 'back':
        if (this.home() || this.t > 40) {
          this.set('calm');
          this.sus = 0;
        } else if (T.strict && sees && this.t > 3) this.chase();
        break;
    }
  }
  /** Everybody who may run runs. */
  chase() {
    const P = this.T.g.player.position;
    this.set('chase');
    for (const m of this.up) m.n.faceTo(P);
    for (const m of this.runners()) {
      m.arm(true);
      void m.n.play(null);
      m.n.faceTo(null);
      m.n.follow(P, 0.9);
    }
    this.T.hint('chase');
  }
  halt() {
    this.say(SAY.halt, 1.6);
    this.T.g.audio.play('whistle', { pos: this.up[0]?.pos, vol: 0.5 });
    this.chase();
  }
  /** They want a word with him: he stands, they ask, he goes on. */
  stop() {
    const g = this.T.g,
      m = this.up[0];
    this.set('stop');
    this.here.copy(g.player.position);
    this.say(SAY.stop);
    for (const q of this.up) q.n.faceTo(g.player.position);
    void m.n.walkTo(this.here.x, this.here.z, { stop: 2.1 });
    this.T.hint('stop');
  }
  private question(dt: number, d: number) {
    const T = this.T,
      P = T.g.player;
    if (flat(P.position, this.here) > 6.5) return this.halt();
    if (d < 4.2 && T.pace < 0.8) this.stood += dt;
    else if (this.t > 16 && this.stood < 1) return this.done();
    if (this.stood > 0.5 && !this.asked) {
      this.asked = true;
      this.say(SAY.where);
      T.answer();
    }
    if (this.stood > ASK) {
      this.say(T.paper ? SAY.good : SAY.none, 2.6);
      if (!T.paper) T.hint('post');
      this.done();
    }
  }
  private done() {
    for (const m of this.up) m.n.faceTo(null);
    this.set('back');
  }
  /** He has struck one of them: all put the rifle on the back and use their fists. */
  struck() {
    if (this.mode === 'fight') return;
    this.set('fight');
    for (const m of this.up) m.fists(true);
  }
  /** The hero is in their hands, or the town is another one: at once everybody is where he was. */
  calmDown() {
    for (const m of this.up) {
      m.fists(false);
      m.n.follow(null);
      m.n.faceTo(null);
      m.arm(true);
    }
    this.set('back');
  }
  remove() {
    for (const m of this.men) m.remove();
    this.men = [];
  }
}
