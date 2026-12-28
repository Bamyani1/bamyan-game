import type { Nav } from '../../../actors/nav';
import type { Pair } from '../../../core/read';
import { combat } from '../../../combat';
import { minds } from '../../../combat/mind';
import { ahead as left, long } from '../../../ui/way';
import type { Run } from '../../run';
import type { Gorgak } from '../../team/wolf';
import { flat, V, wrap } from '../noise';
import { ahead } from './aim';
/** Somebody who runs the wrong way is brought back: an arrow at the edge of the picture, Gorgak beside him who runs ahead and waits, and a line under the goal that is true where he stands now.
 *   astray(m, way, { dog, line: (t) => ..., on: () => ... })   for as long as `on` holds, at most to the end of the step
 * The way back is his own way: where he has walked, Gorgak can walk too, and no house stands in between.
 */
type P2 = { x: number; z: number };
interface Astray {
  dog?: Gorgak;
  /** what stands under the goal while he is lost; null: again what stood there */ line: (t: Pair | null) => void;
  /** he is still to go this way */ on: () => boolean;
  /** something else counts just now: a fight, a scene, somebody looks for him */ busy?: () => boolean;
}
const FOLLOW: Pair = ['Follow Gorgak'],
  ARROW: Pair = ['Follow the arrow'],
  /** s he goes away from it, and m further than he has been, before anybody says so */ AWAY = 4,
  FAR = 12,
  /** m from the way: he is on it again */ BACK = 9,
  /** half of what he sees, radians */ SEEN = 0.6,
  /** m between two of his footsteps that are kept, and how many of them */ STEP = 4,
  MOST = 90,
  /** m at which Gorgak waits for him; so near he has come to him; so far he has left him behind */ WAITS = 11,
  BESIDE = 7,
  ALONE = 24;
export function astray(m: Run, way: P2[], { dog, line, on, busy }: Astray) {
  const g = m.g,
    P = g.player,
    nav = (g.npcs as unknown as { nav: Nav }).nav,
    pts = way.map((p) => [p.x, p.z] as [number, number]),
    to = V();
  let steps: P2[] = [],
    /** from where he stood when it was looked for, back to the way and on */ route: [number, number][] = [],
    routeT = 0,
    best = Infinity,
    was = Infinity,
    away = 0,
    near = 0,
    lost = false,
    shown = false,
    said: Pair | null = null,
    leads = false,
    dogT = 0,
    asked = 0,
    came = false,
    t = 0,
    over = false;
  const /** A straight way for a body too: `open` alone looks over a low wall, and he would rub along it. */ clear = (a: P2, b: P2) => {
      if (!nav.live(a.x, a.z) || !nav.live(b.x, b.z) || !nav.open(a.x, a.z, b.x, b.z, g.world.floorAt(a.x, a.z))) return false;
      const n = Math.ceil(flat(a, b) / 0.6);
      for (let i = 1; i < n; i++) {
        const x = a.x + ((b.x - a.x) * i) / n,
          z = a.z + ((b.z - a.z) * i) / n;
        if (nav.solid(x, z, g.world.floorAt(x, z))) return false;
      }
      return true;
    },
    tell = (w: Pair | null) => {
      if (w !== said) line((said = w));
    },
    arrow = (w: boolean) => {
      if (w === shown) return;
      shown = w;
      if (w) m.mark('back', () => to);
      else g.ui.unmark('back');
    },
    /** His own footsteps back to the way, without the detours he can see are none, then on along it. */ find = (rest: [number, number][]) => {
      const p = P.position,
        o: [number, number][] = [[p.x, p.z]];
      let at: P2 = p;
      for (let i = steps.length; i > 0;) {
        let k = i - 1;
        for (let j = 0; j < i - 1; j++)
          if (flat(steps[j], at) < 26 && clear(at, steps[j])) {
            k = j;
            break;
          }
        at = steps[k];
        o.push([at.x, at.z]);
        i = k;
      }
      route = [...o, ...rest.slice(0, 3)];
      routeT = 3;
    },
    /** The corners he has still before him, the next one first. */ next = () => {
      const l = left(route, P.position.x, P.position.z).rest.slice(1),
        p = (i: number) => ({ x: l[i][0], z: l[i][1] });
      let i = 0;
      while (i < l.length - 1 && flat(p(i), P.position) < 5 && (flat(p(i), P.position) < 1.5 || clear(P.position, p(i + 1)))) i++;
      return l.slice(i);
    },
    aim = () => {
      const [x, z] = next()[0];
      to.set(x, g.world.floorAt(x, z), z);
    },
    sees = () => Math.abs(wrap(Math.atan2(to.x - P.position.x, to.z - P.position.z) - P.camera.yaw)) < SEEN,
    /** He has no order of his own. */ free = () => !!dog && !dog.gone && (dog.deed === 'heel' || dog.deed === 'track'),
    found = () => {
      if (!lost) return;
      lost = false;
      arrow(false);
      if (leads && on() && free()) ahead(m, dog!, way);
      leads = false;
    },
    follow = (dt: number) => {
      dogT -= dt;
      if (!dog || !free()) return void (leads = false);
      const d = flat(dog.position, P.position);
      if (leads && (dog.deed === 'heel' || d > ALONE)) leads = false;
      if (leads) return;
      /* first to him, wherever he has run */ if (dog.deed === 'track') dog.heel();
      if (d > BESIDE || dogT > 0) return;
      const l = next();
      /* something low stands between him and the way: round it in the hero's footsteps, or not at all */ if (!clear(dog.position, { x: l[0][0], z: l[0][1] })) {
        let k = steps.length - 1;
        while (k >= 0 && !clear(dog.position, steps[k])) k--;
        if (k < 0) return void (dogT = 2);
        l.unshift(...steps.slice(k).map((q): [number, number] => [q.x, q.z]), [P.position.x, P.position.z]);
      }
      leads = true;
      /* whoever doesn't listen is called less and less often */ dogT = Math.min(20, 6 + 4 * asked++);
      if (!came) dog.calls();
      came = false;
      void dog
        .track(l, { lead: true, wait: WAITS, calls: true })
        .then((ok) => {
          /* he is there: on to the next corners at once */ if (ok) [came, dogT, asked] = [true, 1, Math.max(0, asked - 1)];
        })
        .catch(() => {});
    };
  m.each((dt) => {
    if (over || !dt || (t += dt) < 0.2) return;
    const d = t,
      p = P.position;
    t = 0;
    if (!on()) {
      over = true;
      found();
      return tell(null);
    }
    if (P.state !== 'foot' || P.crouching || busy?.() || minds(g).angry || combat(g).told.mood === 'fight') {
      arrow(false);
      was = Infinity;
      return;
    }
    const { rest, off } = left(pts, p.x, p.z),
      togo = off + long(rest),
      go = Math.abs(togo - was) > 14 * d ? 0 : (togo - was) / d,
      last = steps.at(-1);
    was = togo;
    if (off < BACK - 3 || (last && flat(last, p) > 14)) steps = [];
    if (!steps.length || flat(steps.at(-1)!, p) > STEP) steps.push({ x: p.x, z: p.z });
    /* the older half of them further apart */ if (steps.length > MOST) steps = steps.filter((_, i) => i % 2 === 0 || i > MOST / 2);
    if (!lost) {
      best = Math.min(best, togo);
      away = go > 0.7 ? away + d : go < -0.7 ? Math.max(0, away - 2 * d) : away;
      if (away < AWAY || togo < best + FAR) return;
      find(rest);
      aim();
      if (sees()) return;
      lost = true;
      near = asked = 0;
    }
    near = go < -0.7 ? near + d : go > 0.7 ? 0 : near;
    if (togo < best + 2 || (off < BACK && near > 1)) {
      found();
      best = togo;
      away = 0;
      return tell(null);
    }
    if ((routeT -= d) < 0) {
      const [x, z] = next()[0];
      if (left(route, p.x, p.z).off > 8 || (nav.live(x, z) && !clear(p, { x, z }))) find(rest);
      routeT = Math.max(routeT, 1);
    }
    aim();
    arrow(true);
    follow(d);
    tell(leads && flat(dog!.position, p) < ALONE ? FOLLOW : ARROW);
  });
  m.after(() => {
    over = true;
    tell(null);
  }, true);
}
