import type { Person } from '../actors/person';
import type { Nav } from '../actors/nav';
import { G, SOLID } from '../core/physics';
import type { Game, NpcModel } from '../core/types';
import * as THREE from 'three';
import { combat } from './index';
import { minds } from './mind';
import { soldier } from './soldier';
import type { GunId, Soldier } from './types';
/** A big fight that does not end, to measure what the computer holds. Only with `?qa`: `__battle(men, people)`; tools/qa/feel.mjs plays it as battle10, battle20, battle30. */
const GUNS: GunId[] = ['ak', 'ak', 'pkm', 'ak', 'enfield', 'svd'],
  FOLK: NpcModel[] = ['man_a', 'woman_a', 'man_b', 'woman_b', 'man_c', 'woman_c', 'elder_man'],
  { sin, cos, hypot, PI, random } = Math;
export interface Part {
  fight: number;
  minds: number;
  people: number;
  physics: number;
}
export async function battle(g: Game, men: number, folk: number) {
  const w = combat(g),
    M = minds(g),
    P = g.player,
    nav = (g.npcs as unknown as { nav: Nav }).nav,
    h = { x: P.position.x, y: P.position.y, z: P.position.z },
    taken: { x: number; z: number }[] = [h],
    up = new THREE.Vector3(0, 1, 0),
    down = new THREE.Vector3(0, -1, 0);
  g.npcs.setAmbient(0);
  g.vehicles.setTraffic(0);
  /** Open ground lo to hi metres from him, `way`: in that half only. */
  const spot = (lo: number, hi: number, way?: number) => {
    for (let i = 0; i < 400; i++) {
      const a = way === undefined ? random() * 6.283 : way + (random() - 0.5) * PI,
        r = Math.sqrt(lo * lo + random() * (hi * hi - lo * lo)),
        x = h.x + sin(a) * r,
        z = h.z + cos(a) * r,
        y = g.world.floorAt(x, z, h.y + 30);
      if (
        nav.solid(x, z, y) ||
        taken.some((q) => hypot(q.x - x, q.z - z) < 1.1) ||
        g.physics.raycast(new THREE.Vector3(x, y + 1.9, z), up, 6, SOLID) ||
        (g.physics.raycast(new THREE.Vector3(x, y + 2.4, z), down, 2.2, SOLID | G.VEHICLE | G.PROP)?.dist ?? 9) < 2
      )
        continue;
      taken.push({ x, z });
      return { x, y, z };
    }
    return null;
  };
  const people: Person[] = [],
    S: Soldier[] = [],
    shots = { them: 0, us: 0 },
    add = (id: string, model: NpcModel, look: number, q: { x: number; y: number; z: number }) => {
      const n = g.npcs.spawn({ id, model, look, ...q, yaw: random() * 6.283, story: true, health: 100 }) as unknown as Person;
      people.push(n);
      return n;
    };
  /* those without a gun go to and fro, half of them run */ let open = true;
  const roam = async (n: Person, i: number) => {
    while (open && !n.gone) {
      const q = spot(12, 75);
      if (q) {
        taken.pop();
        await n.walkTo(q.x, q.z, { run: i % 2 === 0, stop: 1 });
      }
      await new Promise((f) => setTimeout(f, 300 + random() * 2500));
    }
  };
  for (let i = 0; i < folk; i++) {
    const q = spot(12, 75);
    if (q) void roam(add('folk' + i, FOLK[i % FOLK.length], i % 24, q), i);
  }
  const mates = Math.round(men * 0.4),
    front = random() * 6.283;
  for (let i = 0; i < men; i++) {
    const us = i < mates,
      q = us ? spot(2.5, 14) : spot(20, 45, front);
    if (!q) continue;
    const n = add('gun' + i, us ? (['man_a', 'man_b', 'man_c'] as const)[i % 3] : i % 2 ? 'looter_b' : 'looter_a', us ? i % 24 : 50 + (i % 5), q);
    for (let k = 0; k < 200 && !n.rig; k++) await new Promise((f) => setTimeout(f, 20));
    S.push(
      soldier(g, n, {
        side: us ? 'us' : 'them',
        gun: GUNS[i % GUNS.length],
        spare: 900,
        grenades: 1,
        health: 1e6,
        post: us ? { x: h.x, z: h.z, r: 16 } : null,
      }),
    );
  }
  M.set({ hot: true, sight: 60, back: false });
  if (men) M.alarm();
  await w.guns.give('ak', { spare: 9000 });
  /* what each part takes, ms a frame */ const parts: Part[] = [],
    now: Part = { fight: 0, minds: 0, people: 0, physics: 0 },
    time = <T extends object>(o: T, f: keyof T, k: keyof Part) => {
      const old = (o[f] as (...a: unknown[]) => unknown).bind(o);
      (o as Record<keyof T, unknown>)[f] = (...a: unknown[]) => {
        const t = performance.now();
        try {
          return old(...a);
        } finally {
          now[k] += performance.now() - t;
        }
      };
    };
  time(w, 'update', 'fight');
  time(M, 'update', 'minds');
  time(g.physics, 'step', 'physics');
  for (const n of people) time(n, 'update', 'people');
  /* nobody dies and nobody runs out of rounds, or the fight would get smaller */ const keep = () => {
    P.health = P.maxHealth;
    for (const s of S) {
      s.spare = 900;
      if (random() < 0.0006) s.grenades = 1;
    }
    parts.push({ ...now });
    now.fight = now.minds = now.people = now.physics = 0;
  };
  w.also.add(keep);
  const off = g.on('combat:shot', ({ by }) => {
    if (by && by !== w.me) shots[by.side === 'us' ? 'us' : 'them']++;
  });
  return {
    men: S,
    people,
    parts,
    shots,
    end() {
      open = false;
      off();
      w.also.delete(keep);
      w.clear();
      for (const n of people) n.remove();
    },
  };
}
