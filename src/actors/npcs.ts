import type { Game, Npc, NpcApi, NpcSpawn, System } from '../core/types';
import { Ambient } from './ambient';
import { Nav } from './nav';
import { Person, type Ctx } from './person';
import { character } from './rig';
import { shared, vehicles } from './shared';

export function create(g: Game): System {
  const nav = new Nav(g), people: Person[] = []; let cost = 0; const next: Record<string, number> = {};
  const c: Ctx = { g, nav, movers: [], frame: 0, people, turn: null, turnT: 0, panic(p, r, from) { for (const q of people) if (q !== from && !q.story && !q.hostile && !q.down && q.position.distanceTo(p) < r) q.flee(p); for (const a of amb.animals) if (a.a.pos.distanceTo(p) < r * 0.7) a.a.scare(p); } };
  const amb = new Ambient(g, nav, c, (model, x, z, yaw, school) => { const n = school ? 3 : 5, q = school ? model + ':school' : model, k = (next[q] = ((next[q] ?? Math.floor(Math.random() * n)) + 1) % n) + (school ? 5 : 0), p = new Person(c, { model, x, z, yaw }, k); p.ambient = true; p.who = `${model}:${k}`; people.push(p); return p; });
  const api: NpcApi & { cost: number; ambient: Ambient } = {
    list: people as Npc[], ambient: amb, get cost() { return cost; },
    spawn(o: NpcSpawn) { if (o.id) people.find((p) => p.id === o.id)?.remove(); const p = new Person(c, o, (o as { look?: number }).look ?? 0); people.push(p); return p; },
    get: (id) => people.find((p) => p.id === id),
    setAmbient(d) { amb.density = Math.max(0, Math.min(1, d)); if (d <= 0) amb.clear(); },
  };
  g.npcs = api; shared.nudge = (n, x, z) => (n as Person).nudge(x, z);
  const brains = new Map<Person, (dt: number) => void>();
  g.on('vehicle:crash', (e) => { if (e.power > 8 && e.pos.distanceTo(g.player.position) < 60) c.panic(e.pos, 14); });
  return {
    name: 'npcs',
    async init() { if (g.q.get('crowd')) api.setAmbient(+g.q.get('crowd')!); await Promise.all((['man_a', 'man_b', 'man_c', 'elder_man', 'woman_a', 'woman_b', 'woman_c', 'boy', 'looter_a', 'looter_b'] as const).map((m) => character(g, m))); },
    update(dt) {
      const t = performance.now(); c.frame++; c.turnT -= dt; if (c.turn && (c.turn.gone || c.turn.down)) c.turn = null; c.movers = vehicles(g).filter((v) => Math.abs(v.speed) > 1.5); if (g.started) amb.update(dt); /* whoever has the line on screen moves the mouth */ const line = (g.ui as unknown as { q?: { who: string; t: number; secs: number }[] }).q?.[0]; shared.says = line && line.t > 0 && line.t < line.secs - 0.3 ? line.who : ''; if (shared.says) { let b: Person | null = null, bd = 900; for (const p of people) if (p.name === shared.says || p.said === shared.says) { const d = p.position.distanceToSquared(g.player.position); if (d < bd) { bd = d; b = p; } } if (b) b.talkT = g.time + 0.12; }
      for (const s of amb.souls) if (!brains.has(s.p)) brains.set(s.p, (d) => amb.think(s, d)); for (let i = people.length - 1; i >= 0; i--) { const p = people[i]; if (p) p.update(dt, p.brain ?? brains.get(p)); } if (c.frame % 120 === 0) for (const p of brains.keys()) if (p.gone) brains.delete(p); cost += (performance.now() - t - cost) * 0.05;
    },
  };
}
