// The people of the bazaar speak aloud: every scene of src/actors/talks begins when he walks up, is spoken to the end in order, stops when something happens and does not come again soon. In real time, because the voices are.
// Usage: BLIND=1 URL_BASE=http://localhost:PORT node tools/qa/talks.mjs [scene]
import { launch } from './browser.mjs';
process.env.BLIND ??= '1';
let bad = 0;
const ok = (c, n, v = '') => {
  console.log(c ? 'PASS' : 'FAIL', n, typeof v === 'string' ? v : JSON.stringify(v));
  if (!c) bad++;
};
const b = await launch(),
  p = await b.newPage({ viewport: { width: 640, height: 360 } });
p.on('pageerror', (e) => ok(false, 'page error', e.message));
await p.routeWebSocket(/.*/, () => {});
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5311'}/?qa&quality=low&t=10`);
await p.waitForFunction('window.__ready', null, { timeout: 280000 });
await p.mouse.click(320, 180);
await p.evaluate(async () => {
  const g = window.__game,
    T = g.npcs.ambient.talks,
    { PLACES, SCENES } = await import('/src/actors/talks/scenes.ts'),
    { shared } = await import('/src/actors/shared.ts'),
    m = window.__audio.m,
    voice = m.voice.bind(m),
    say = g.ui.say.bind(g.ui),
    said = [];
  let line = '';
  m.voice = (n, o) => (o.at || said.push(n), voice(n, o));
  g.ui.say = (who, ...a) => ((line = `${who}: ${a[0][0]}`), say(who, ...a));
  window.q = {
    said,
    shared,
    PLACES,
    SCENES,
    nap: (s) => new Promise((r) => setTimeout(r, s * 1000)),
    /** seconds until it is so, or null */ async until(f, s) {
      const t = performance.now();
      while (performance.now() < t + s * 1000) {
        if (f()) return +((performance.now() - t) / 1000).toFixed(2);
        await q.nap(0.03);
      }
      return null;
    },
    /** as if nobody had spoken for an hour */ again() {
      T.after.clear();
      T.still = 0;
      T.shot = -1e9;
      for (const c of T.casts ?? []) c.rest = 0;
    },
    /** a free place on the road side, r metres from them, where they can be seen */ async near(id, r) {
      const A = g.npcs.ambient,
        c = () => T.casts?.find((o) => o.p.id === id);
      const P = q.PLACES.find((o) => o.id === id);
      /* nobody begins on the way there */ T.still = Infinity;
      if (T.run) T.end('test');
      g.player.teleport(P.x + 8, P.z < -225 ? -226 : -224, 0);
      await q.until(() => c()?.p.men.every((m) => c().ready(m.who)), 40);
      const o = c();
      for (let a = 0; a < 6.28; a += 0.3) {
        const x = o.x + Math.sin(a) * r,
          z = o.z + Math.cos(a) * r;
        if (A.nav.inBuilding(x, z, 0.5) || A.parked(x, z, 0.6) || A.solid(x, z)) continue;
        g.player.teleport(x, z, 0);
        await q.nap(0.3);
        if ([...o.men.values()].some((s) => T.sees(s.p))) return true;
      }
      return false;
    },
    /** what is spoken from now until it is over */ async hear() {
      const t = g.audio.clock();
      await q.until(() => !T.on, 40);
      return { why: T.last, secs: +(g.audio.clock() - t).toFixed(1), ...(T.last === 'story' && { line }) };
    },
  };
});
const only = process.argv[2],
  scenes = (await p.evaluate(() => q.SCENES)).filter((s) => !only || s.id === only);
for (const s of scenes) {
  const r = await p.evaluate(async (s) => {
    const T = window.__game.npcs.ambient.talks;
    q.again();
    const seen = await q.near(s.place, 6),
      from = q.said.length;
    q.again();
    const /* somebody may be greeting him in writing first */ after = await q.until(() => T.on === s.id, 30),
      c = T.casts.find((o) => o.p.id === s.place);
    const face = [...c.men.values()].map((m) => {
      const o = [...c.men.values()].find((x) => x !== m).p.position,
        a = Math.atan2(o.x - m.p.position.x, o.z - m.p.position.z) - m.p.yaw;
      return +Math.abs(Math.atan2(Math.sin(a), Math.cos(a))).toFixed(2);
    });
    const h = await q.hear(),
      said = q.said.slice(from),
      twice = await q.until(() => T.on, 6);
    return { seen, after, face, ...h, said, twice };
  }, s);
  ok(r.seen && r.after !== null, `${s.id}: begins when he walks up`, { after: r.after });
  ok(r.face.every((a) => a < 0.5), `${s.id}: they are turned to each other`, r.face);
  ok(r.why === 'done' && r.said.join() === s.lines.map((l) => l.snd).join(), `${s.id}: every line, in order, to the end`, { why: r.why, line: r.line, said: r.said.length, secs: r.secs });
  ok(r.twice === null, `${s.id}: not again at once`);
}
const STOPS = [
  ['a drawn gun', 'gun', () => (Object.defineProperty(T, 'armed', { get: () => true, configurable: true }), () => delete T.armed)],
  ['a shot', 'fight', () => (g.emit('combat:shot', { by: null, at: g.player.position.clone(), gun: null, loud: 150 }), () => {})],
  ['a line of the story', 'story', () => (void g.ui.say('Somebody', ['A line', 'A line'], undefined, 1), () => {})],
  ['an activity', 'story', () => ((shared.engaged = true), () => (shared.engaged = false))],
];
for (const [name, why, how] of STOPS) {
  const r = await p.evaluate(
    async ([s, how]) => {
      const g = window.__game,
        T = g.npcs.ambient.talks,
        { shared } = await import('/src/actors/shared.ts');
      await q.near(s.place, 6);
      q.again();
      await q.until(() => T.on, 30);
      await q.nap(0.9);
      const v = T.run?.v,
        was = T.on,
        undo = new Function('g', 'T', 'shared', `return (${how})()`)(g, T, shared),
        over = await q.until(() => !T.on, 2);
      await q.nap(0.35);
      const left = v?.level();
      undo();
      await q.nap(1.2);
      return { was, over, left, why: T.last };
    },
    [scenes[0], how.toString()],
  );
  ok(r.was && r.over !== null && r.over < 0.4 && r.left === 0 && r.why === why, `${name} silences them at once`, r);
}
const hold = async (s) => {
  const g = window.__game,
    T = g.npcs.ambient.talks;
  await q.near(s.place, 6);
  q.again();
  await q.until(() => T.on, 12);
  await q.nap(1.2);
  g.emit('game:pause', { on: true });
  const at = T.run?.held;
  await q.nap(1.5);
  const quiet = T.run?.v.level();
  g.emit('game:pause', { on: false });
  return { at, on: g.audio.clock() - T.run.from, quiet, ...(await q.hear()) };
};
let pause = await p.evaluate(hold, scenes[0]);
/* a passer-by bumped into him: once more */ if (pause.why === 'story') pause = await p.evaluate(hold, scenes[0]);
ok(Math.abs(pause.on - pause.at) < 0.1 && pause.quiet === 0 && pause.why === 'done', 'a pause holds the scene and it goes on from there', pause);
const far = await p.evaluate(async (s) => {
  const g = window.__game,
    T = g.npcs.ambient.talks,
    c = T.casts.find((o) => o.p.id === s.place);
  await q.near(s.place, 20);
  q.again();
  /* another place may be nearer */ const from20 = await q.until(() => T.on === s.id, 5);
  return { from20, d: +Math.hypot(c.x - g.player.position.x, c.z - g.player.position.z).toFixed(1) };
}, scenes[0]).catch((e) => ({ e: e.message }));
ok(far.from20 === null, 'nobody begins for somebody 20 m away', far);
const night = await p.evaluate(async (s) => {
  const g = window.__game,
    T = g.npcs.ambient.talks;
  g.sky.set?.(22) ?? (g.sky.time = 22);
  await q.nap(3);
  q.again();
  return { on: await q.until(() => T.on, 5), t: g.sky.time };
}, scenes[0]);
ok(night.on === null, 'nobody speaks at night', night);
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
await b.close();
process.exit(bad ? 1 : 0);
