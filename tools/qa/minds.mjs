// Fights without pictures: the real minds (src/combat/mind) on real pieces of the town, against a player who does nothing, runs, or shoots back from cover.
//   node tools/qa/minds.mjs [100]            so many fights of each kind, side by side on all processors
//     --play still,run,cover,hide,slip  --place post,bazaar,village (hide and slip: always corner)  --men 6  --friends 0  --tries 0  --level normal (easy, hard)  --secs 90  --calm (they do not know yet that he is there)
//     --log <seed>            one fight, line by line: who calls what and when (with one --play and one --place)
//   node tools/qa/minds.mjs --take x,z <name>    takes a new piece of the town out of the running game (BLIND=1)
// It ends with an error when somebody gets stuck, too many aim at once, hits follow each other without a pause, or a fight is over too soon.
import { fork } from 'child_process';
import { availableParallelism } from 'os';
import fs from 'fs';
import path from 'path';
import { gzipSync } from 'zlib';
import { createServer } from 'vite';
/* Latif's Roof: one guard has found a man without a gun, who hides badly or gets away */ const SCENE = new Set(['hide', 'slip']),
  ROOT = path.resolve(import.meta.dirname, '../..'),
  DIR = path.join(ROOT, 'tools/qa/minds'),
  av = process.argv.slice(2),
  opt = (k, d) => {
    const i = av.indexOf('--' + k);
    return i < 0 ? d : av[i + 1];
  },
  has = (k) => av.includes('--' + k);

async function work(jobs) {
  const srv = await createServer({
    root: ROOT,
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const { Place } = await srv.ssrLoadModule('/tools/qa/minds/place.ts'),
      { fight } = await srv.ssrLoadModule('/tools/qa/minds/sim.ts'),
      places = {};
    for (const j of jobs) {
      places[j.place] ??= await new Place(j.place, DIR).build();
      const r = fight(places[j.place], j);
      if (process.send) process.send(r);
      else console.log(r);
    }
  } finally {
    await srv.close();
  }
}
async function take(at, name) {
  const { launch } = await import('./browser.mjs'),
    [x, z] = at.split(',').map(Number),
    srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5390 + Math.floor(Math.random() * 90), hmr: false } });
  await srv.listen();
  const b = await launch();
  try {
    const p = await b.newPage({ viewport: { width: 640, height: 360 } });
    await p.goto(`${srv.resolvedUrls.local[0]}?qa&t=16&quality=low`, { timeout: 90000 });
    await p.waitForFunction('window.__ready', null, { timeout: 400000 });
    const d = await p.evaluate(
      async ([x, z]) => {
        const g = window.__game,
          r = (v) => Math.round(v * 1000) / 1000,
          near = (a, c) => Math.hypot(a - x, c - z) < 75,
          out = [],
          h = [],
          N = 101,
          S = 2;
        g.npcs.setAmbient(0);
        g.vehicles.setTraffic(0);
        g.player.teleport(x, z, 0);
        const t = g.time;
        while (g.time - t < 3) await new Promise((f) => setTimeout(f, 50));
        g.physics.world.forEachCollider((c) => {
          const m = c.collisionGroups() >>> 16,
            p = c.translation(),
            q = c.rotation(),
            s = c.shape,
            v = s.vertices;
          if (!(m & 18)) return;
          const o = { m, t: [p.x, p.y, p.z].map(r), q: [q.x, q.y, q.z, q.w].map((n) => Math.round(n * 1e5) / 1e5) };
          if (v ? !near(v[0] + p.x, v[2] + p.z) || v.length > 60000 : !near(p.x, p.z)) return;
          if (s.halfExtents) o.box = [s.halfExtents.x, s.halfExtents.y, s.halfExtents.z].map(r);
          else if (v && s.indices) Object.assign(o, { v: Array.from(v, r), i: Array.from(s.indices) });
          else if (v) o.hull = Array.from(v, r);
          else if (s.radius) Object.assign(o, { rad: s.radius, hh: s.halfHeight ?? 0 });
          else return;
          out.push(o);
        });
        for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) h.push(r(g.world.heightAt(x + (i - 50) * S, z + (k - 50) * S)));
        return { x, z, N, S, h, out };
      },
      [x, z],
    );
    fs.writeFileSync(`${DIR}/${name}.json.gz`, gzipSync(JSON.stringify(d), { level: 9 }));
    console.log(name, d.out.length, 'pieces');
  } finally {
    await b.close();
    await srv.close();
  }
}

if (process.send)
  process.on('message', async (jobs) => {
    await work(jobs);
    process.exit(0);
  });
else if (has('take')) {
  await take(opt('take'), av.at(-1));
  process.exit(0);
} else {
  const n = +(av.find((a, i) => /^\d+$/.test(a) && !av[i - 1]?.startsWith('--')) ?? 100),
    plays = opt('play', 'still,run,cover,hide,slip').split(','),
    places = opt('place', 'post,bazaar,village').split(','),
    more = {
      men: +opt('men', 6),
      friends: +opt('friends', 0),
      tries: +opt('tries', 0),
      level: opt('level', 'normal'),
      secs: +opt('secs', 90),
      calm: has('calm'),
    };
  if (has('log')) {
    await work([{ seed: +opt('log'), play: plays[0], place: places[0], log: true, ...more }]);
    process.exit(0);
  }
  const jobs = plays.flatMap((play) =>
      Array.from({ length: n }, (_, i) => ({
        seed: i + 1,
        play,
        place: SCENE.has(play) ? 'corner' : places[i % places.length],
        ...more,
        ...(SCENE.has(play) && { secs: 180 }),
      })),
    ),
    cores = Math.min(jobs.length, availableParallelism()),
    all = [],
    t0 = Date.now();
  await Promise.all(
    Array.from(
      { length: cores },
      (_, c) =>
        new Promise((ok, no) => {
          const k = fork(import.meta.filename, { stdio: 'inherit' });
          k.on('message', (r) => all.push(r));
          k.on('exit', (e) => (e ? no(new Error('a worker stopped')) : ok()));
          k.send(jobs.filter((_, i) => i % cores === c));
        }),
    ),
  );
  const mid = (l, q = 0.5) => {
      l = l.filter((v) => v !== null).sort((a, b) => a - b);
      return l.length ? l[Math.min(l.length - 1, Math.floor(l.length * q))] : '-';
    },
    sum = (l) => l.reduce((a, b) => a + b, 0),
    faults = [];
  for (const play of plays) {
    const l = all.filter((r) => r.play === play),
      died = l.filter((r) => r.died !== null),
      won = l.filter((r) => r.won !== null),
      stuck = sum(l.map((r) => r.stuck)),
      cries = {};
    for (const r of l) for (const k in r.cries) cries[k] = (cries[k] ?? 0) + r.cries[k];
    if (SCENE.has(play)) {
      /* they hit less on easy and after he has lost */ const end = more.level === 'easy' || more.tries > 1 ? 170 : 100,
        long = l.filter((r) => r.over === null || r.over > end),
        idle = l.filter((r) => r.idle > 30),
        at = (q) =>
          q
            .map((r) => r.seed)
            .slice(0, 8)
            .join(', ');
      console.log(
        `\n${play}: ${l.length} times without a gun at the shop corner: beaten in ${died.length}, they give up in ${l.length - died.length - l.filter((r) => r.over === null).length}, over after ${mid(
          l.map((r) => r.over),
          0.1,
        )} / ${mid(l.map((r) => r.over))} / ${mid(
          l.map((r) => r.over),
          0.9,
        )} s, longest ${Math.max(...l.map((r) => r.over ?? 999))} s; without a hit or a step at most ${Math.max(...l.map((r) => r.idle)).toFixed(0)} s`,
      );
      if (long.length) faults.push(`${play}: no end after ${end} s in ${at(long)}`);
      if (idle.length) faults.push(`${play}: a stand-off of over 30 s in ${at(idle)}`);
      if (l.some((r) => r.fast > r.hits * 0.1 + 1)) faults.push(`${play}: hits right after another`);
      continue;
    }
    console.log(`\n${play}: ${l.length} fights of ${more.men}${more.friends ? ` with ${more.friends} friends` : ''}`);
    console.log(
      `  player dies in ${died.length} (after ${mid(
        l.map((r) => r.died),
        0.1,
      )} / ${mid(l.map((r) => r.died))} / ${mid(
        l.map((r) => r.died),
        0.9,
      )} s: quick, middle, slow), wins ${won.length} (middle ${mid(l.map((r) => r.won))} s), enemies left ${(sum(l.map((r) => r.left)) / l.length).toFixed(1)}`,
    );
    console.log(
      `  first shot after ${mid(
        l.map((r) => r.first),
        0.1,
      )} / ${mid(l.map((r) => r.first))} s, shots ${sum(l.map((r) => r.shots))}, hits ${sum(l.map((r) => r.hits))} (${((100 * sum(l.map((r) => r.hits))) / Math.max(1, sum(l.map((r) => r.shots)))).toFixed(0)} %), from outside the picture ${sum(l.map((r) => r.offscreen))}, bursts ${sum(l.map((r) => r.burnt))}; he shoots ${sum(l.map((r) => r.mine))} and hits ${sum(l.map((r) => r.mineHit))}; he sees ${mid(l.map((r) => r.shown)).toFixed?.(1)} of them`,
    );
    console.log(
      `  round the side in ${l.filter((r) => r.flanked).length} fights, grenades ${sum(l.map((r) => r.tossed))}, at most ${Math.max(...l.map((r) => r.most))} aimed at him, ran at him ${sum(l.map((r) => r.rushed))}, own men in the way ${sum(l.map((r) => r.gone))}, stuck ${stuck}${more.friends ? `, friends left ${(sum(l.map((r) => r.friends)) / l.length).toFixed(1)}, men down by him ${sum(l.map((r) => r.kills))} and by them ${sum(l.map((r) => r.pals))}, at most ${Math.max(...l.map((r) => r.pals))} in one fight, they hit ${sum(l.map((r) => r.palHits))} of ${sum(l.map((r) => r.palShots))}, their shots through him ${sum(l.map((r) => r.inLine))}, furthest from him ${mid(l.map((r) => r.away)).toFixed(0)} m, at worst ${Math.max(...l.map((r) => r.away)).toFixed(0)} m` : ''}`,
    );
    console.log(
      `  cries ${Object.entries(cries)
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `${k} ${v}`)
        .join(', ')}`,
    );
    console.log(`  ${mid(l.map((r) => r.ms))} ms for a fight, slowest step ${mid(l.map((r) => r.worst))} ms`);
    if (more.friends && l.some((r) => r.pals > more.men / 4)) faults.push(`${play}: the friends brought down more than a quarter`);
    if (stuck)
      faults.push(
        `${play}: stuck in ${l
          .filter((r) => r.stuck)
          .map((r) => `${r.place} ${r.seed}`)
          .slice(0, 8)
          .join(', ')}`,
      );
    const most = { easy: 1, normal: 2, hard: 3 }[more.level];
    if (l.some((r) => r.most > most)) faults.push(`${play}: more than ${most} aimed at him`);
    const hits = sum(l.map((r) => r.hits)),
      fast = sum(l.map((r) => r.fast)),
      early = sum(l.map((r) => r.early));
    if (fast > hits * 0.03 + 1) faults.push(`${play}: ${fast} hits right after another`);
    if (early > hits * 0.03 + 1) faults.push(`${play}: ${early} hits just as he came out`);
    if (more.men === 6 && !more.friends && l.length > 20 && sum(l.map((r) => r.flanked)) < l.length / 6 && !more.calm)
      faults.push(`${play}: nobody goes round`);
    if (
      play === 'still' &&
      mid(
        l.map((r) => r.died),
        0.1,
      ) < 6
    )
      faults.push('still: dead too soon');
  }
  console.log(`\n${((Date.now() - t0) / 1000).toFixed(0)} s. ${faults.length ? 'FAILED\n  ' + faults.join('\n  ') : 'all passed'}`);
  process.exit(faults.length ? 1 : 0);
}
