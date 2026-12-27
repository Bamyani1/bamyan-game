import type { Hero } from '../../../../actors/player';
import type { Rig } from '../../../../actors/rig';
import type { Pair } from '../../../../core/read';
import type { V3 } from '../../../../core/types';
import type { Run } from '../../../run';
import { flat, V } from '../../noise';
/** Work on the ground that takes a while: he kneels down before it and it goes on as long as {E} is held. Let go, and what is done stays done. */
export interface Work {
  id: string;
  /** what his hands work on */ at: V3 | (() => V3);
  r?: number;
  label: Pair;
  /** beside the bar */ name: Pair;
  secs: number;
  /** m from it that he kneels */ off?: number;
  when?: () => boolean;
  begin?: () => void;
  /** where his palms go, seen from him; k 0..1 */ hands?: (r: Rig, k: number, t: number, at: V3) => void;
  /** after he has been posed: what he holds goes to his hand */ after?: (r: Rig, k: number) => void;
  /** he has let go before the end */ rest?: () => void;
}
const p = V(),
  UP = 0.3;
/** Both palms at the thing, one a little after the other. */
const fumble = (r: Rig, _k: number, t: number, at: V3) => {
  for (const i of [0, 1]) {
    const q = r.palms[i],
      s = i ? -1 : 1;
    q.p.set(at.x + s * (0.07 + 0.025 * Math.sin(t * 5 + i * 2)), at.y + 0.05 + 0.03 * Math.sin(t * 6.4 + i * 3), at.z - 0.03 + 0.03 * Math.sin(t * 4.1 + i));
    q.f.set(-s * 0.3, -0.7, 0.65).normalize();
    q.n.set(-s * 0.75, -0.55, -0.2).normalize();
    q.grip = 0.5 + 0.3 * Math.sin(t * 6 + i * 2);
  }
};
/** Does he run? His jog alone gets to 4.4 m/s downhill, and that is still quiet. */
export const runs = ({ g }: Run) => {
  const P = g.player,
    v = Math.hypot(P.velocity.x, P.velocity.z);
  return P.state === 'foot' && (v > 4.9 || (v > 3.7 && !P.crouching && g.input.down('ShiftLeft')));
};
/** Is he on his knee at some work? Then he is as low as when he crouches. */
export const kneels = (m: Run) => !!m.data.kneels;
export function work(m: Run, o: Work): Promise<void> {
  const g = m.g,
    P = g.player as unknown as Hero,
    at = () => (typeof o.at === 'function' ? o.at() : o.at),
    id = 'work-' + o.id;
  let k = 0,
    t = 0,
    low = 0,
    on = false,
    lay: ReturnType<Hero['lay']> | null = null;
  const stop = () => {
    if (!on) return;
    on = m.data.kneels = false;
    P.guide = null;
    g.ui.meter(null);
    if (k < 1) o.rest?.();
  };
  const start = () => {
    if (on) return;
    const q = at(),
      d = flat(q, P.position) || 1,
      off = o.off ?? 0.62;
    on = m.data.kneels = true;
    P.guide = {
      x: q.x + ((P.position.x - q.x) / d) * off,
      z: q.z + ((P.position.z - q.z) / d) * off,
      yaw: Math.atan2(q.x - P.position.x, q.z - P.position.z),
      hand: null,
      side: 0,
    };
    lay ??= P.lay(
      (r, dt) => {
        t += dt;
        low += ((on ? 1 : 0) - low) * (1 - Math.exp(-dt * 7));
        r.kneel = low;
        r.bow(0.42 * low);
        P.root.worldToLocal(p.copy(at()));
        (o.hands ?? fumble)(r, k, t, p);
        for (const q of r.palms) q.w = q.dir = Math.max(0, (low - UP) / (1 - UP));
        if (on || low > 0.03) return;
        r.kneel = 0;
        for (const q of r.palms) q.w = q.dir = 0;
        lay?.off();
        lay = null;
      },
      (r) => o.after?.(r, k),
    );
    o.begin?.();
  };
  g.interact.add({
    id,
    pos: o.at,
    r: o.r ?? 1.9,
    label: o.label,
    priority: 6,
    enabled: () => !on && P.state === 'foot' && !P.vehicle && (o.when?.() ?? true),
    run: start,
  });
  m.after(() => {
    g.interact.remove(id);
    stop();
    lay?.off();
  }, true);
  return m
    .until((dt) => {
      /* whoever already holds the key when it becomes possible need not press it again */ if (!on && dt && g.input.down('KeyE') && g.interact.current?.id === id) start();
      if (!on || !dt) return false;
      if (!g.input.down('KeyE') || P.state !== 'foot' || !P.guide) {
        stop();
        return false;
      }
      if (low > 0.6) k += dt / o.secs;
      g.ui.meter(o.name, Math.min(1, k));
      return k >= 1;
    })
    .then(() => {
      g.interact.remove(id);
      stop();
    });
}
