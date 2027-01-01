import type { Game, Npc, NpcModel, NpcApi, NpcSpawn, System } from '../core/types';
import { Ambient } from './ambient';
import { Nav } from './nav';
import { later } from '../core/later';
import { Person, everyPart, friends, headOf, type Ctx } from './person';
import { WHO } from './lines';
import { COLD, coatSamples, character } from './rig';
import { shared, vehicles } from './shared';
import { frames } from './frames';
import { openThrong } from './throng';
import type { Pair } from '../core/read';
import type { Line } from '../ui/speech';
import { senses } from './mind';

export function create(g: Game): System {
  const nav = new Nav(g),
    people: Person[] = [];
  let cost = 0;
  const next: Record<string, number> = {};
  const c: Ctx = {
    g,
    nav,
    free: (p, x, z, edge) =>
      !amb.solid(x, z) && !nav.inBuilding(x, z, 0.35) && !amb.parked(x, z) && (amb.offRoad(x, z, 0.2) || (!edge && !amb.offRoad(p.x, p.z, 0.2))),
    movers: [],
    frame: 0,
    people,
    turn: null,
    turnT: 0,
    panic(p, r, from) {
      for (const q of people) if (q !== from && !q.story && !q.hostile && !q.down && q.position.distanceTo(p) < r) q.alarm(p);
    },
  };
  /** The next look in turn whose head nobody within 15 m wears; young men may borrow from each other's looks. */
  const MEN: NpcModel[] = ['man_a', 'man_b', 'man_c'],
    choose = (model: NpcModel, x: number, z: number, k0: number, n: number, off: number): [NpcModel, number] => {
      let b: [NpcModel, number] = [model, k0 + off],
        bd = -1;
      for (const m of MEN.includes(model) ? [model, ...MEN.filter((q) => q !== model)] : model === 'elder_man' ? [model, ...MEN] : [model]) {
        for (let i = 0; i < n; i++) {
          const k = ((k0 + i) % n) + off,
            h = headOf(m, k);
          let d = 1e9;
          for (const p of people) if (p.head === h) d = Math.min(d, Math.hypot(p.position.x - x, p.position.z - z));
          if (d > 15) return [m, k];
          if (d > bd) {
            bd = d;
            b = [m, k];
          }
        }
      }
      return b;
    };
  const amb = new Ambient(g, nav, c, (want, x, z, yaw, kind = '') => {
    /* '#3': exactly this look, somebody known */ const own = kind[0] === '#' ? +kind.slice(1) : -1,
      n = kind === 'school' ? 3 : 5,
      q = want + kind,
      k0 = (next[q] = ((next[q] ?? Math.floor(Math.random() * n)) + 1) % n),
      [model, k] = own >= 0 ? [want, own] : choose(want, x, z, k0, n, kind === 'school' ? 5 : kind === 'girl' ? 8 : 0),
      id = (v: number) => `${model}:${k}` + (v ? ':' + v : ''),
      v0 = Math.floor(Math.random() * 4),
      v = own >= 0 ? 0 : ([0, 1, 2, 3].map((i) => (i + v0) % 4).find((i) => !people.some((q) => q.who === id(i))) ?? v0),
      p = new Person(c, { model, x, z, yaw }, k + v * 100);
    p.ambient = true;
    p.who = id(v);
    p.head = headOf(model, k + v * 100);
    people.push(p);
    return p;
  });
  const api: NpcApi & { cost: number; ambient: Ambient; nav: Nav } = {
    list: people as Npc[],
    ambient: amb,
    nav,
    get cost() {
      return cost;
    },
    spawn(o: NpcSpawn) {
      if (o.id) people.find((p) => p.id === o.id)?.remove();
      const p = new Person(c, o, o.look ?? 0);
      people.push(p);
      return p;
    },
    get: (id) => people.find((p) => p.id === id),
    setAmbient(d) {
      amb.density = Math.max(0, Math.min(1, d));
      if (d <= 0) amb.clear();
    },
  };
  g.npcs = api;
  let word = 0;
  const OOPS: Pair[] = [
    ['Careful, {brother}.', 'احتیاط کن، برادر.'],
    ["Watch where you're going.", 'پیش پایت را ببین.'],
    ["Easy, there's room for both of us.", 'آرام، جای برای هر دوی ما است.'],
    ['Slowly, slowly.', 'آهسته، آهسته.'],
  ];
  shared.nudge = (n, x, z) => {
    const p = n as Person;
    if (!p.nudge(x, z) || g.audio.lone?.() || shared.engaged || amb.talks.bump(p) || g.time < word || shared.says || amb.talks.on || typeof g.missions?.active === 'string') return;
    word = g.time + 7;
    const w = p.model.startsWith('woman'),
      who = (p.said = WHO[p.girl ? 'girl' : w ? 'woman' : p.model === 'boy' ? 'boy' : 'any']);
    g.ui.remark(
      who,
      p.model === 'boy' || p.girl ? ['Hey!', 'او!'] : w ? ['Careful, please.', 'احتیاط کنین، لطفاً.'] : OOPS[Math.floor(Math.random() * OOPS.length)],
    );
  };
  shared.horn = (v) => {
    for (const p of people) p.hear(v);
  };
  const trial: Person[] = [],
    brains = new Map<Person, (dt: number) => void>();
  g.on('vehicle:crash', (e) => {
    if (e.power > 8 && e.pos.distanceTo(g.player.position) < 60) c.panic(e.pos, 14);
  });
  return {
    name: 'npcs',
    async init() {
      openThrong(g.engine);
      frames.open(g.engine);
      if (g.q.get('crowd')) api.setAmbient(+g.q.get('crowd')!);
      await Promise.all(
        (['man_a', 'man_b', 'man_c', 'elder_man', 'woman_a', 'woman_b', 'woman_c', 'boy', 'looter_a', 'looter_b'] as const).map((m) => character(g, m)),
      );
    },
    /** people in all clothes, for as long as the preparation takes */
    async warm() {
      const p = g.camera.position;
      everyPart().forEach(({ model, look, story }, i) =>
        trial.push(api.spawn({ model, look, story, x: p.x + i, z: p.z + 30, id: `warm_${model}_${look}${story ? 's' : ''}` } as NpcSpawn) as Person),
      );
      for (let t = 0; t < 100 && trial.some((n) => !n.rig); t++) await new Promise((r) => setTimeout(r, 50));
      return [...((await amb.kit()) ?? []), ...(await coatSamples((await character(g, 'man_a')).def))];
    },
    warmed() {
      for (const n of trial.splice(0)) n.remove();
      void later(() => friends(g));
    },
    update(dt) {
      COLD.value = g.sky.look.cold > 0.45 ? 1 : 0;
      const t = performance.now();
      c.frame++;
      nav.step();
      c.turnT -= dt;
      if (c.turn && (c.turn.gone || c.turn.down)) c.turn = null;
      c.movers = vehicles(g).filter((v) => Math.abs(v.speed) > 1.5);
      if (g.started) amb.update(dt);
      /* whoever has the line on screen moves the mouth */ const talk = (g.ui as unknown as { talk?: { q?: Line[]; time(l: Line): number } }).talk,
        line = talk?.q?.[0] ?? null,
        W = senses.words;
      shared.says = W.step(line, line && talk ? talk.time(line) : 0, dt, line?.voice ? line.voice.level : -1) && line ? line.who : '';
      shared.lines = !!line;
      senses.speaker = null;
      if (shared.says) {
        let b: Person | null = null,
          bd = 900;
        for (const p of people)
          if (p.name === shared.says || p.said === shared.says) {
            const d = p.position.distanceToSquared(g.player.position);
            if (d < bd) {
              bd = d;
              b = p;
            }
          }
        if (b) {
          b.talkT = g.time + 0.12;
          if (b.rig) b.rig.words = W.mouth;
          senses.speaker = b;
        }
      }
      for (const s of amb.souls) if (!brains.has(s.p)) brains.set(s.p, (d) => amb.think(s, d));
      for (let i = people.length - 1; i >= 0; i--) {
        const p = people[i];
        if (p) p.update(dt, p.brain ?? brains.get(p));
      }
      if (c.frame % 120 === 0) for (const p of brains.keys()) if (p.gone) brains.delete(p);
      cost += (performance.now() - t - cost) * 0.05;
    },
  };
}
