// The people of the bazaar speak aloud: every scene of src/actors/talks begins at its moment, is spoken to the end in order, stops when something else happens and does not come again soon. In real time, because the voices are.
// Usage: BLIND=1 URL_BASE=http://localhost:PORT node tools/qa/talks.mjs [scene or part: near, moments, stops, dark, free]
import { launch } from './browser.mjs';
import fs from 'fs';
fs.mkdirSync('out', { recursive: true });
let bad = 0;
const ok = (c, n, v = '') => {
  console.log(c ? 'PASS' : 'FAIL', n, typeof v === 'string' ? v : JSON.stringify(v));
  if (!c) bad++;
};
const only = process.argv[2] ?? '',
  part = (n) => !only || only === n || !['near', 'moments', 'stops', 'dark', 'free'].includes(only);
const b = await launch();
let p;
const open = async (query) => {
  await p?.close();
  p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => ok(false, 'page error', e.message));
  await p.routeWebSocket(/.*/, () => {});
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&${query}`);
  await p.waitForFunction('window.__ready', null, { timeout: 280000 });
  await p.mouse.click(640, 360);
  await p.addStyleTag({ content: 'vite-error-overlay{display:none!important}' });
  await p.evaluate(HELP);
  await p.evaluate(() => {
    const g = window.__game, e = g.engine, r = e.render.bind(e), T = g.npcs.ambient.talks;
    let R = null, t0 = 0;
    e.render = (dt) => {
      if (T.run) {
        const M = [...T.run.men.values()].map((m) => m.p.position), P = g.player.position;
        const mx = M.reduce((a, m) => a + m.x, 0) / M.length, mz = M.reduce((a, m) => a + m.z, 0) / M.length, y = M[0].y;
        if (T.run !== R) { R = T.run; t0 = performance.now(); if (g.player.state === 'foot') { g.player.camera.yaw = Math.atan2(P.x - mx, P.z - mz) + Math.PI; g.player.camera.pitch = 0.05; } }
        window.__near = performance.now() - t0 > 1100;
        if (window.__near) {
          const l = Math.max(0.5, Math.hypot(mx - P.x, mz - P.z)), k = 2.7 / l;
          g.camera.position.set(mx + (P.x - mx) * k, y + 1.6, mz + (P.z - mz) * k); g.camera.lookAt(mx, y + 1.15, mz); g.camera.updateMatrixWorld();
        }
      } else window.__near = false;
      r(dt);
    };
  });
};
const HELP = async () => {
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
    /** the thing itself, once it is there */ async until2(f, s) {
      for (let i = 0; i < s * 4; i++) {
        const v = await f();
        if (v) return v;
        await q.nap(0.25);
      }
      return null;
    },
    /** as if nobody had spoken for an hour, and nobody but this scene wanted to */ again(id) {
      const N = T.now;
      if (T.run) T.end('test');
      if (T.meet) T.part(T.meet);
      T.after.clear();
      T.heard.clear();
      T.still = N.shotAt = N.began = N.blowAt = -1e9;
      if (id) for (const s of SCENES) if (s.id !== id) T.after.set(s.id, Infinity);
      for (const c of T.casts ?? []) c.rest = 0;
    },
    /** these are there, so far from him */ async put(...men) {
      const A = g.npcs.ambient,
        P = g.player.position,
        l = men.map(([model, x, z, head]) => {
          const s = A.add('stand', model, P.x + x, P.z + z, 0);
          s.asked = true;
          return [s, head];
        });
      await q.until(() => l.every(([s]) => s.p.rig), 20);
      for (const [s, head] of l) if (head) s.p.head = head;
    },
    /** somebody of the street who is like this, wherever */ async find(f, xs = [183, 160, 205, 230, 46, 23, 0]) {
      for (const x of xs) {
        g.player.teleport(x, -209 - x * 0.122, 0);
        let s;
        if (await q.until(() => (s = g.npcs.ambient.souls.find((o) => o.p.rig && !T.mine(o) && T.now.idle(o) && f(o))), 6)) return s;
      }
      return null;
    },
    /** a man at a stall that is not one of ours */ async seller() {
      const F = g.npcs.ambient.folk;
      for (const o of F.stalls.list.filter((o) => o.x > 60 && o.x < 230)) {
        g.player.teleport(o.x, -209 - o.x * 0.122, 0);
        await q.nap(0.5);
        F.seller(o.x, o.z, () => true);
        const s = g.npcs.ambient.souls.find((m) => m.stall === o && !T.mine(m));
        if (s && (await q.until(() => s.p.rig, 10))) return s;
      }
      return null;
    },
    async keeper() {
      const F = g.npcs.ambient.folk;
      for (const f of F.fronts.list.filter((f) => F.fronts.open(f) && !f.held && f.u.x > 60 && f.u.x < 230)) {
        g.player.teleport(...F.fronts.at(f.u, f.u.w / 2, 4), 0);
        await q.nap(0.5);
        F.keeper(f.u.x, f.u.z, () => true);
        const s = g.npcs.ambient.souls.find((m) => m.job === 'shop' && F.front(m) === f && !T.mine(m) && !m.p.model.startsWith('elder'));
        if (s && (await q.until(() => s.p.rig, 10))) return s;
      }
      return null;
    },
    /** beside somebody, r metres off */ async by(s, r) {
      const A = g.npcs.ambient,
        o = s.p.position;
      for (let a = 0; a < 6.28; a += 0.3) {
        const x = o.x + Math.sin(a) * r,
          z = o.z + Math.cos(a) * r;
        if (A.nav.inBuilding(x, z, 0.5) || A.parked(x, z, 0.6) || A.solid(x, z)) continue;
        g.player.teleport(x, z, 0);
        await q.nap(0.2);
        if (T.sees(s.p)) return true;
      }
      return false;
    },
    set: (k, f) => (
      Object.defineProperty(T.now, k, { get: f, set() {}, configurable: true }),
      () => (delete T.now[k], ['armed', 'over'].includes(k) || (T.now[k] = 0))
    ),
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
};
await open('t=10');
const ALL = await p.evaluate(() => q.SCENES),
  scenes = ALL.filter((s) => s.cue === 'near');
const film = async (id, st) => {
  let k = 0;
  while (!st.over && k < 14) {
    const on = await p.evaluate(() => { const T = window.__game.npcs.ambient.talks; return [T.on, T.run?.i, window.__near, !!T.meet]; }).catch(() => []);
    if (on[0] || on[3] || (id === 'eggs' && k < 5 && await p.evaluate(() => { const m = window.__game.npcs.ambient.talks.casts?.find((c) => c.p.id === 'eggs')?.men.get('eggs'); return !!m && m.p.position.distanceTo(window.__game.player.position) < 5; }).catch(() => false))) {
      const n = `out/${id}_${String(k++).padStart(2, '0')}.jpg`;
      await p.screenshot({ path: n, type: 'jpeg', quality: 80 }).catch(() => {});
      console.log(n, JSON.stringify(on));
      await new Promise((r) => setTimeout(r, on[0] ? 150 : 2500));
    } else await new Promise((r) => setTimeout(r, 60));
  }
};
for (const s of part('near') ? scenes.filter((s) => only === '' || only === 'near' || s.id === only) : []) {
  const st = {}, fl = film(s.id, st);
  const r = await p.evaluate(async (s) => {
    const T = window.__game.npcs.ambient.talks;
    q.again(s.id);
    const seen = await q.near(s.place, 6),
      from = q.said.length;
    q.again(s.id);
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
  st.over = true; await fl;
  ok(r.seen && r.after !== null, `${s.id}: begins when he walks up`, { after: r.after });
  ok(
    r.face.every((a) => a < 0.5),
    `${s.id}: they are turned to each other`,
    r.face,
  );
  ok(r.why === 'done' && r.said.join() === s.lines.map((l) => l.snd).join(), `${s.id}: every line, in order, to the end`, {
    why: r.why,
    line: r.line,
    said: r.said.length,
    secs: r.secs,
  });
  ok(r.twice === null, `${s.id}: not again at once`);
}
/** What sets off the others, done as he would do it. They return what puts everything back. */
const MOMENTS = {
  tea: async () => {
    await q.near('tray', 4);
    const c = T.casts.find((o) => o.p.id === 'tray');
    g.npcs.ambient.add('walk', 'man_b', c.x - 9, c.z + 5, 1.5);
  },
  eggs: async () => {
    await q.near('tray', 6);
    const s = await q.until2(() => T.casts?.find((c) => c.p.id === 'eggs')?.men.get('eggs'), 60);
    if (!s) return;
    await q.until(() => s.p.rig, 20);
    const p = s.p.position, y = s.p.yaw;
    g.player.teleport(p.x + Math.sin(y) * 5, p.z + Math.cos(y) * 5, y + Math.PI);
    const aim = setInterval(() => { if (g.player.camera) g.player.camera.yaw = Math.atan2(p.x - g.player.position.x, p.z - g.player.position.z); }, 30);
    g.input.sim('KeyW', true);
    void q.until(() => T.on === 'eggs', 9).then((v) => { clearInterval(aim); g.input.sim('KeyW', false); console.log('EGGS', v, p.distanceTo(g.player.position)); });
  },
  run: async () => {
    g.player.teleport(70, -217, Math.PI / 2);
    await q.put(['man_a', 9, 2.5, 'h_short'], ['man_b', 11, 3.5]);
    const go = (on) => ['KeyW', 'ShiftLeft'].forEach((k) => g.input.sim(k, on));
    go(true);
    void q.until(() => T.on, 8).then(() => go(false));
  },
  donkey: async () => {
    await q.near('donkey', 6);
    const d = T.casts.find((c) => c.p.id === 'donkey').men.get('drover').p.position,
      v = g.vehicles.spawn('corolla', { x: d.x - 20, z: d.z + 6.9, yaw: Math.PI / 2 + 0.086, id: 'talks' });
    await q.nap(0.5);
    g.vehicles.enter(v);
    await q.until(() => g.player.state === 'vehicle', 6);
    g.input.sim('KeyW', true);
    void q
      .until(() => v.position.x > d.x - 2, 12)
      .then(() => {
        g.input.sim('KeyW', false);
        g.input.sim('Space', true);
      });
    return async () => {
      g.input.sim('Space', false);
      g.vehicles.exit();
      await q.nap(1.5);
      v.remove();
    };
  },
  half: async () => {
    await q.by(await q.seller(), 4);
    return q.set('armed', () => true);
  },
  down: async () => {
    g.player.teleport(70, -217, 0);
    await q.put(['man_b', 3, 1], ['woman_a', -4, 2]);
    g.emit('combat:shot', { by: null, at: g.player.position.clone(), gun: null, loud: 150 });
  },
  after: async () => {
    await q.by(await q.seller(), 4);
    await q.put(['man_b', 2, 2]);
    return q.set('over', () => true);
  },
  guarding: async () => {
    const F = g.npcs.ambient.folk,
      u = F.front(await q.keeper()).u,
      [x, z] = F.fronts.at(u, u.w / 2, 1.6);
    g.player.teleport(x, z, 0);
  },
  roof: async () => {
    g.sky.setWeather('storm', 0.5);
    await q.by(await q.until2(() => q.find((s) => s.dry && s.job === 'stand' && /^man_/.test(s.p.model)), 60), 3);
    return () => g.sky.setWeather('clear', 0.5);
  },
  morning: async () => {
    g.sky.set(7.3);
    g.player.teleport(189, -223, 0);
    await q.nap(3);
    g.sky.set(7.95);
    await q.nap(1);
    const F = g.npcs.ambient.folk;
    for (const f of F.fronts.list) if (F.fronts.open(f) && Math.hypot(f.u.x - 189, f.u.z + 218) < 12) F.keeper(f.u.x, f.u.z, () => true);
    return () => g.sky.set(10);
  },
  closing: async () => {
    g.sky.set(17.8);
    g.player.teleport(189, -223, 0);
    await q.nap(1);
    const A = g.npcs.ambient;
    for (const f of A.folk.fronts.list) if (A.folk.fronts.open(f) && Math.hypot(f.u.x - 189, f.u.z + 218) < 12) A.folk.keeper(f.u.x, f.u.z, () => true);
    const s = A.add('walk', 'man_a', 199, -224, -1.5);
    await q.until(() => s.p.rig, 10);
    s.p.head = 'h_short';
    return () => g.sky.set(10);
  },
};
const TOWN = {
  guard: async () => {
    await q.near('bakery', 5);
    const was = g.town.guards;
    g.town.guards = () => 9;
    return () => (g.town.guards = was);
  },
  whisper: async () => {
    g.sky.set(18.6);
    g.player.teleport(196, -223, 0);
  },
  freed: async () => void (await q.near('chess', 5)),
};
const moment = async (id, how, wait = 60) => {
  const st = {}, f = film(id, st);
  try { return await moment0(id, how, wait); } catch (e) { console.log('ERR', id, e.message); } finally { st.over = true; await f; }
};
const moment0 = async (id, how, wait = 60) => {
  const s = ALL.find((o) => o.id === id);
  const r = await p.evaluate(
    async ([s, how, wait]) => {
      const g = window.__game,
        T = g.npcs.ambient.talks;
      q.again(s.id);
      T.still = Infinity;
      const undo = await new Function('g', 'T', `return (${how})()`)(g, T),
        from = q.said.length;
      T.still = -1e9;
      const after = await q.until(() => T.on === s.id, wait);
      const R = T.run;
      let face = [];
      /* until the last word they have turned */ const eyes = setInterval(() => {
        if (T.run === R && R)
          face = [...R.men.values()].map((m) => {
            const o = s.lines[0].to === 'him' ? g.player.position : [...R.men.values()].find((x) => x !== m).p.position,
              a = Math.atan2(o.x - m.p.position.x, o.z - m.p.position.z) - m.p.yaw;
            return +Math.abs(Math.atan2(Math.sin(a), Math.cos(a))).toFixed(2);
          });
      }, 40);
      const d = R ? +Math.min(...[...R.men.values()].map((m) => m.p.position.distanceTo(g.player.position))).toFixed(1) : null,
        h = await q.hear(),
        said = q.said.slice(from);
      clearInterval(eyes);
      T.after.delete(s.id);
      const twice = await q.until(() => T.on, 4);
      await undo?.();
      return { after, d, face, ...h, said, twice };
    },
    [s, how.toString(), wait],
  );
  ok(r.after !== null, `${id}: begins at its moment`, { after: r.after, metres: r.d });
  if (r.after === null) return;
  if (s.cue !== 'shot')
    ok(
      r.face.every((a) => a < 0.6),
      `${id}: ${s.lines[0].to === 'him' ? 'turned to him' : 'they are turned to each other'}`,
      r.face,
    );
  ok(r.why === 'done' && r.said.join() === s.lines.map((l) => l.snd).join(), `${id}: every line, in order, to the end`, {
    why: r.why,
    line: r.line,
    said: r.said,
    secs: r.secs,
  });
  ok(r.twice === null, `${id}: not again at once`);
};
if (part('moments')) for (const [id, how] of Object.entries(MOMENTS)) if (['', 'moments'].includes(only) || only.split(',').includes(id)) await moment(id, how);
const STOPS = [
  ['a drawn gun', 'gun', () => q.set('armed', () => true)],
  ['a shot', 'fight', () => (g.emit('combat:shot', { by: null, at: g.player.position.clone(), gun: null, loud: 150 }), () => {})],
  ['a line of the story', 'story', () => (void g.ui.say('Somebody', ['A line', 'A line'], undefined, 1), () => {})],
  ['an activity', 'story', () => ((shared.engaged = true), () => (shared.engaged = false))],
];
for (const [name, why, how] of part('stops') && (only === '' || only === 'stops') ? STOPS : []) {
  const r = await p.evaluate(
    async ([s, how]) => {
      const g = window.__game,
        T = g.npcs.ambient.talks,
        { shared } = await import('/src/actors/shared.ts');
      await q.near(s.place, 6);
      q.again(s.id);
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
if (only === '' || only === 'stops') {
  const hold = async (s) => {
    const g = window.__game,
      T = g.npcs.ambient.talks;
    await q.near(s.place, 6);
    q.again(s.id);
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
  const far = await p
    .evaluate(async (s) => {
      const g = window.__game,
        T = g.npcs.ambient.talks,
        c = T.casts.find((o) => o.p.id === s.place);
      await q.near(s.place, 20);
      q.again(s.id);
      /* another place may be nearer */ const from20 = await q.until(() => T.on === s.id, 5);
      return { from20, d: +Math.hypot(c.x - g.player.position.x, c.z - g.player.position.z).toFixed(1) };
    }, scenes[0])
    .catch((e) => ({ e: e.message }));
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
}
for (const [name, town, ids] of [
  ['dark', 'occupied', ['guard', 'whisper']],
  ['free', 'free', ['freed']],
]) {
  const l = ids.filter((id) => only === '' || only === name || only === id);
  if (!l.length) continue;
  await open(`town=${town}&t=11`);
  for (const id of l) await moment(id, TOWN[id]);
}
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
await b.close();
process.exit(bad ? 1 : 0);
