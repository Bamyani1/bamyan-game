import { holy } from '../city/holy';
import type { Pair } from '../core/read';
import type { Hero } from '../actors/player';
import { HERO } from '../game/sangar/words';
import type { War } from './index';
const LINE: Pair = ['Not here. This is holy ground.'],
  /** seconds until he says it again */ AGAIN = 14;
/** The hero on holy ground (city/holy.ts): by himself he hangs the gun on his back, keeps his fists down and says why. Nobody aims at him there. */
export class Peace {
  on = false;
  private said = -99;
  /** until when he still wants to say it: somebody else may be speaking */ private due = -99;
  constructor(private w: War) {}
  update() {
    const { g, guns, me } = this.w,
      P = g.player as unknown as Hero;
    P.truce = this.on = holy(g, P.position);
    if (!this.on) return;
    me.safe = Math.max(me.safe, g.time + 0.4);
    const armed = guns.out,
      m = g.input.mouse,
      foot = P.state === 'foot' && !P.peaceful && !P.busy,
      tries = (foot || g.input.armed) && !g.ui.blocking && P.camera.mode === 'follow' && (m.leftHit || m.rightHit);
    if (armed) guns.lower();
    if ((armed || tries) && g.time > this.said + AGAIN) this.due = g.time + 3;
    if (g.time < this.due && g.ui.remark(HERO, LINE)) {
      this.said = g.time;
      this.due = -99;
    }
  }
}
