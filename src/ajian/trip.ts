// Once in a while she loses her step and catches it in the run: after a landing, against a shoulder, down a steep slope. She keeps her way and nearly all of her speed.
import * as THREE from 'three';
import type { Hero } from '../actors/player';
import type { Rig } from '../actors/rig';
import { G, SOLID } from '../core/physics';
import type { Game } from '../core/types';
import { aj } from './aj';
import { Act, idle, ready } from './react';
import { pack, type Move } from './clips';

/** s between two of them, of everybody together; the share of her speed that she keeps */ const REST = 180,
  KEEP = 0.78,
  DOWN = new THREE.Vector3(0, -1, 0),
  _o = new THREE.Vector3(),
  _a = new THREE.Vector3();
type Who = { child?: boolean; safe?: () => boolean; carry?: unknown; model?: string };
/** Where both ankles are from the hips, every thirtieth of a second of a clip, for each body. */
const ways = new WeakMap<Rig, Map<string, number[][]>>();
const ankles = (r: Rig) => {
  const { mp, key: k } = r;
  return [k.L_Foot, k.R_Foot].flatMap((b) => [0, 1, 2].map((i) => mp[b * 3 + i] - mp[k.Pelvis * 3 + i] * +(i !== 1)));
};
function way(r: Rig, m: Move) {
  let all = ways.get(r);
  if (!all) ways.set(r, (all = new Map()));
  let w = all.get(m.name);
  if (!w) {
    const c = r.lib.clips.get(m.name)!;
    w = r.tries(
      () =>
        Array.from({ length: 1 + Math.round((m.enter as number) * 30) }, (_, i) => {
          r.poseAt(c, i / 30);
          return ankles(r);
        }),
      true,
    );
    all.set(m.name, w);
  }
  return w;
}

export async function start(g: Game) {
  const p = await pack(g, 'react'),
    hero = () => g.player as unknown as Hero;
  let last = -REST,
    dice = 0;
  /** Flat ground, or a slope that goes on, for the next metres. */
  const firm = (at: THREE.Vector3, x: number, z: number, v: number) => {
    let y = at.y,
      by = 0;
    for (const d of [1, 2, 3, 4.5]) {
      const h = g.physics.raycast?.(_o.set(at.x + (x / v) * d, y + 1.2 + Math.max(0, by), at.z + (z / v) * d), DOWN, 3.2, SOLID | G.PROP);
      if (!h) return false;
      const n = y + 1.2 + Math.max(0, by) - h.dist;
      if (n - y < -0.95 * (d > 3 ? 1.5 : 1) || n - y > 0.5) return false;
      by = n - y;
      y = n;
    }
    return true;
  };
  /** He goes out of his stride into the clip: on the side and in the moment in which his feet are. */
  const stumble = (who: object, r: Rig, v: number) => {
    const q = who as Who,
      h = who === g.player ? hero() : null,
      goes = Math.max(v, r.speed);
    if (q.child || (!h && (q.safe?.() || q.carry)) || !idle(r) || r.lod > 0 || goes < 2.4) return false;
    if (h && (!h.ready || h.gun || h.posing || h.skid.on || h.over.vault || h.mount || h.striking || h.dodge > 0)) return false;
    const to = goes * KEEP,
      kind = to < 3.65 ? 3 : 4,
      now = ankles(r);
    let best = 1e9,
      m!: Move,
      from = 0;
    for (const s of ['l', 'r']) {
      const c = ready(p, r, `trip_${s}${kind}`),
        w = way(r, c);
      w.forEach((a, i) => {
        /* half a round of steps is enough, and the sooner it happens the better */ if (i < 5) return;
        const e = a.reduce((n, x, k) => n + (x - now[k]) ** 2, 0);
        if (e >= best) return;
        best = e;
        m = c;
        from = i / 30;
      });
    }
    const top = h ? h.limit : 0,
      mine = Math.max(1.4, to),
      size = r.bs * r.root.scale.y * r.tall;
    if (h && mine < top) h.limit = mine;
    /* his own run goes on under the clip: when did its left foot come down, and how long is a round of it */ const beat = { on: true, at: 0, long: 0.66 },
      late = (act: Act) => {
        const d = !!r.steps?.down[0];
        if (d && !beat.on) {
          if (beat.at && act.real - beat.at < 1) beat.long = Math.max(0.45, act.real - beat.at);
          beat.at = act.real;
        }
        beat.on = d;
        const q = (m.steps as number[][]).find(([i, , z]) => i === 0 && z > act.t);
        if (!q || !beat.at) return 0;
        const e = (q[2] - act.t) / pace() - (beat.long - (act.real - beat.at));
        return e - beat.long * Math.round(e / beat.long);
      },
      pace = () => THREE.MathUtils.clamp(r.speed / size / (m.speed as number), 0.8, 1.28);
    const act = new Act(r, m, {
      from,
      fade: 0.14,
      fadeOut: 0.24,
      /* once he has caught himself his steps come back into time with it */ rate: (a) => {
        const e = late(a);
        return pace() * (a.t > 0.95 ? 1 + THREE.MathUtils.clamp(e * 2.5, -0.24, 0.24) : 1);
      },
      ends: (a) => {
        const T = r.steps,
          i = a.stands;
        /* and the run takes over in a moment in which both stand on the same foot */ return r.speed < 1.2 || (a.t > 1.45 && !!T && i >= 0 && T.down[i] && !T.down[1 - i] && Math.abs(late(a)) < 0.05);
      },
    });
    act.gone = () => {
      if (h && h.limit === mine) h.limit = top;
    };
    return true;
  };
  const trip = (who: object, r: Rig, why: 'land' | 'bump' | 'slope', v: number) => {
    const h = who === g.player ? (hero() as unknown as Omit<Hero, 'lock'> & { lock: unknown }) : null,
      T = g.time;
    if (T - last < REST || v < 3 || (who as Who).child || (who as Who).model === 'elder_man') return false;
    /* down a slope it is a matter of luck, a third of the times she runs for a second */ if (why === 'slope' && (T < dice || ((dice = T + 1), Math.random() > 0.3))) return false;
    if (h && (g.missions.active || h.peaceful || h.lock || h.reach.load || g.input.mouse.right)) return false;
    _a.copy(r.root.position);
    const d = h ? h.velocity : _o.set(Math.sin(r.root.rotation.y) * v, 0, Math.cos(r.root.rotation.y) * v).clone(),
      l = Math.hypot(d.x, d.z);
    if (l < 2.5 || !firm(_a, d.x, d.z, l) || !stumble(who, r, l)) return false;
    last = T;
    return true;
  };
  aj.trip = trip;
  aj.stumble = stumble;
  return () => {
    if (aj.trip === trip) delete aj.trip;
    if (aj.stumble === stumble) delete aj.stumble;
  };
}
