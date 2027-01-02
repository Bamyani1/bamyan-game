// Q held beside the end of a wall: she looks round it, or over a low one, as long as the key is down. Her feet go there by themselves, one hand lies on the edge.
import * as THREE from 'three';
import type { Hero } from '../actors/player';
import type { Rig } from '../actors/rig';
import { edge, type Edge } from '../combat/cover';
import { G, SOLID } from '../core/physics';
import type { Game } from '../core/types';
import { aj } from './aj';
import { pack, type Move } from './clips';
import { Act, idle, ready } from './react';

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
  soft = (x: number) => ((x = Math.min(1, Math.max(0, x))), x * x * (3 - 2 * x)),
  to = (a: number, b: number, k: number) => a + Math.max(-k, Math.min(k, b - a)),
  KNOWN = 'bamyan.corner',
  _p = new THREE.Vector3(),
  _n = new THREE.Vector3(),
  _f = new THREE.Vector3();
/** how far the eye of the camera goes with her, m */ const OUT = 0.5;
interface Look {
  e: Edge;
  m: Move;
  act: Act | null;
  /** her place and where she turns there */ go: NonNullable<Hero['guide']>;
  /** s since the key, and since the clip began */ t: number;
  run: number;
  /** the moment of the clip, and how far she is in it, 0 to 1 */ at: number;
  on: number;
  /** how firmly each hand lies there */ hand: number;
  /** the spot for each palm, in the world; none: it stays with her */ spots: (THREE.Vector3 | null)[];
  leaving: boolean;
  /** begun a second time */ again: boolean;
  lay: { off(): void };
}

export async function start(g: Game) {
  const p = await pack(g, 'react'),
    h = () => g.player as unknown as Omit<Hero, 'lock'> & { lock: unknown };
  let L: Look | null = null,
    was = false,
    air = 0,
    told = 0;
  const moves = () => Math.hypot(g.input.move.x, g.input.move.y) > 0.3;
  /** Each palm on the wall a hand before its end, or both on its top. */
  const spots = (e: Edge, y: number): Look['spots'] => {
    const c = Math.cos(e.yaw),
      s = Math.sin(e.yaw),
      at = (left: number, ahead: number, up: number) => new THREE.Vector3(e.x + c * left + s * ahead, y + up, e.z - s * left + c * ahead);
    if (!e.side) return [at(0.24, 0.07, e.high), at(-0.16, 0.07, e.high)];
    const o = at(-e.side * 0.1, -0.4, 1.16),
      w = g.physics.raycast(o, _n.set(s, 0, c), 0.55, SOLID | G.PROP | G.FACE);
    return [0, 1].map((i) => (w && i === (e.side > 0 ? 1 : 0) ? w.point : null));
  };
  const begin = (r: Rig) => {
    const q = h(),
      P = q.position,
      c = q.camera,
      e = edge(g, P, c.yaw, c.shoulder) ?? edge(g, P, q.yaw, c.shoulder);
    if (!e) return false;
    const size = r.bs * r.root.scale.y * r.tall,
      place = (m: Move) => {
        const [x, z] = m.spot as [number, number],
          k = e.side || 1,
          left = x * k * size,
          back = Math.min(z * size, -0.3);
        return {
          x: e.x + Math.cos(e.yaw) * left + Math.sin(e.yaw) * back,
          z: e.z - Math.sin(e.yaw) * left + Math.cos(e.yaw) * back,
          yaw: e.yaw + (m.turn as number) * k,
          hand: null,
          side: 0,
        };
      },
      low = (high: number) => `over_${[86, 100, 116].reduce((a, b) => (Math.abs(b / 100 - high / size) < Math.abs(a / 100 - high / size) ? b : a))}`,
      name = e.side ? `corner_${e.side > 0 ? 'l' : 'r'}` : low(e.high),
      there = place(ready(p, r, name)),
      down = g.physics.raycast(_p.set(there.x, P.y + 0.8, there.z), _n.set(0, -1, 0), 1.5, SOLID);
    /* she would stand in a ditch or on a step; a slope is no step */ if (!down || Math.abs(down.dist - 0.8) > (down.normal.y > 0.97 ? 0.2 : 0.45))
      return false;
    const y = P.y + 0.8 - down.dist;
    e.high -= y - P.y;
    if (!e.side && (e.high < 0.72 || e.high > 1.32)) return false;
    const m = ready(p, r, e.side ? name : low(e.high)),
      go = place(m);
    /* nothing there for her hand: no wall one leans on */ const lays = spots(e, y);
    if (!lays[0] && !lays[1]) return false;
    /* something stands in her way */ const walk = new THREE.Vector3(go.x - P.x, 0, go.z - P.z),
      far = walk.length(),
      blocked = (h: number, side: number) =>
        g.physics.raycast(_p.set(P.x + walk.z * side, P.y + h, P.z - walk.x * side), walk, far + 0.1, SOLID | G.PROP | G.VEHICLE | G.FACE);
    walk.normalize();
    if (far > 0.05 && [-0.2, 0, 0.2].some((side) => blocked(0.45, side) || blocked(1.1, side))) return false;
    q.guide = go;
    L = {
      e,
      m,
      go,
      act: null,
      t: 0,
      run: 0,
      at: 0,
      on: 0,
      hand: 0,
      spots: lays,
      leaving: false,
      again: false,
      lay: q.lay(pose),
    };
    return true;
  };
  const leave = () => {
    if (!L || L.leaving) return;
    L.leaving = true;
    L.act?.end(0.42);
    if (h().guide === L.go) h().guide = null;
  };
  const pose = (r: Rig, dt: number) => {
    if (!L) return;
    const q = h(),
      { e, m, act } = L,
      hold = m.hold as number,
      c = q.camera;
    L.t += dt;
    if (!act && !L.leaving && Math.hypot(L.go.x - q.position.x, L.go.z - q.position.z) < 0.16 && Math.abs(wrap(L.go.yaw - q.yaw)) < 0.5 && idle(r)) {
      const s = L;
      L.act = new Act(r, m, { at: () => s.at, fade: e.side ? 0.2 : 0.34 });
    } else if (act && !L.leaving) {
      /* in, and then to and fro in what it holds */ const long = (m.n - 1) / 30 - 0.1 - hold;
      L.run += dt;
      L.at = L.run < hold ? L.run : hold + long - Math.abs(((L.run - hold) % (2 * long)) - long);
      if (act.over && !L.again) {
        /* a landing from a small step took her body: once more */ L.again = true;
        L.act = null;
        L.t = 0.3;
        L.run = L.at = 0;
      } else if (act.over) leave();
    }
    L.on = to(L.on, L.act && !L.leaving ? 1 : 0, dt / (L.leaving ? 0.36 : 0.5));
    L.hand = to(L.hand, L.act && !L.leaving && L.at > 0.02 ? 1 : 0, dt / 0.45);
    const k = soft(L.on);
    /* the clip looks along the wall's front by itself; she looks about from there */ r.lookYaw +=
      (THREE.MathUtils.clamp(wrap(c.yaw - e.yaw), -0.5, 0.5) * 0.8 - r.lookYaw) * k;
    c.lean.set(Math.cos(e.yaw) * e.side * OUT * k, e.side ? -0.04 * k : 0, -Math.sin(e.yaw) * e.side * OUT * k);
    c.leanTo = L.on > 0 ? -e.side : 0;
    r.root.updateMatrixWorld();
    L.spots.forEach((w, i) => {
      if (!w) return;
      const o = r.palms[i];
      r.root.worldToLocal(o.p.copy(w));
      const a = e.yaw - r.root.rotation.y,
        along = e.side * 0.45;
      /* fingers up the wall and towards its end, or flat over the top */ if (e.side) {
        o.n.set(Math.sin(a), 0, Math.cos(a));
        o.f.set(Math.cos(a) * along, 0.9, -Math.sin(a) * along).normalize();
      } else {
        o.n.set(0, -1, 0);
        o.f.copy(_f.set(Math.sin(a), 0, Math.cos(a)));
      }
      /* it comes round the edge, not through it */ const off = 1 - soft(L!.hand);
      o.p.addScaledVector(o.n, -0.2 * off);
      if (!e.side) o.p.addScaledVector(o.f, -0.16 * off);
      o.dir = 1;
      o.grip = e.side ? 0 : 0.15;
      o.w = soft(L!.hand * 2.5);
    });
    if (L.leaving && L.on <= 0 && L.hand <= 0) stop();
  };
  const stop = () => {
    if (!L) return;
    const q = h();
    L.lay.off();
    L.act?.end(0.2);
    if (q.guide === L.go) q.guide = null;
    L.spots.forEach((w, i) => w && q.rig && Object.assign(q.rig.palms[i], { w: 0, dir: 0, grip: 0 }));
    q.camera.lean.set(0, 0, 0);
    q.camera.leanTo = 0;
    L = null;
  };
  const corner = (who: object, dt: number, held: boolean) => {
    const q = h(),
      r = q.rig;
    if (who !== g.player || !r) return false;
    /* down a kerb on her way is no fall */ air = q.ground ? 0 : air + dt;
    const step = !!L && air > 0 && air < 0.3,
      now =
        (held || step) &&
        g.input.down('KeyQ') &&
        !moves() &&
        q.ready &&
        (q.ground || step) &&
        !q.gun &&
        !q.lock &&
        !q.staggered &&
        !q.crouching &&
        g.missions.kids !== false;
    if (L) {
      /* taken off by somebody else, or she is led elsewhere */ if (!(L.lay as { on?: boolean }).on || (!L.leaving && q.guide !== L.go)) stop();
      else if (!now || (!L.act && (L.t > 2.2 || (L.t > 0.9 && q.real < 0.05)))) leave();
    } else if (now && !was && !q.posing && !q.guide && idle(r) && r.speed < 1) begin(r);
    was = g.input.down('KeyQ');
    return !!L && !L.leaving;
  };
  /** The first times she stands at such an end for a moment, the key is told. */
  const tick = setInterval(() => {
    const q = h();
    if (
      told > 1 ||
      g.paused ||
      !g.started ||
      g.missions.active ||
      L ||
      !q.rig ||
      q.posing ||
      q.guide ||
      !q.ready ||
      q.gun ||
      q.lock ||
      q.peaceful ||
      moves() ||
      q.real > 0.1 ||
      g.interact.current ||
      g.ui.blocking === true
    ) {
      if (told === 1 && (L || moves())) {
        g.ui.teach(null, !!L);
        told = 2;
      }
      return;
    }
    if (told || localStorage.getItem(KNOWN)) return void (told = told || 2);
    if (!edge(g, q.position, q.camera.yaw, q.camera.shoulder)?.side) return;
    told = 1;
    localStorage.setItem(KNOWN, '1');
    g.ui.teach(['Hold {Q} to look round the corner', '']);
  }, 700);
  aj.corner = corner;
  return () => {
    clearInterval(tick);
    if (told === 1) g.ui.teach(null);
    stop();
    if (aj.corner === corner) delete aj.corner;
  };
}
