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
await p.evaluate(() => { const g = window.__game, e = g.engine, r = e.render.bind(e); e.render = (dt) => { const v = window.__v?.(); if (v) { g.camera.position.set(v[0], v[1], v[2]); g.camera.lookAt(v[3], v[4], v[5]); g.camera.updateMatrixWorld(); } r(dt); }; });
for (const [id, who] of [['tray', 'teaboy'], ['donkey', 'drover'], ['radio', 'repairman'], ['eggs', 'eggs']]) {
  const r = await p.evaluate(async ([id, who]) => {
    const g = window.__game, T = g.npcs.ambient.talks;
    window.__v = null;
    await q.near(id === 'eggs' ? 'tray' : id, 6);
    const s = await q.until2(() => T.casts?.find((c) => c.p.id === id)?.men.get(who), 60);
    if (!s) return null;
    await q.until(() => s.p.rig, 20);
    if (id === 'eggs') g.player.teleport(s.p.position.x + Math.sin(s.p.yaw) * 5 + 2.5, s.p.position.z + Math.cos(s.p.yaw) * 5 + 2.5, 0);
    window.__v = () => { const o = s.p.position, y = s.p.yaw + (id === 'eggs' ? 0.5 : id === 'radio' ? 0.9 : 0.4), d = id === 'eggs' ? 1.9 : id === 'donkey' ? 4.5 : 2.8; return [o.x + Math.sin(y) * d, o.y + 1.75, o.z + Math.cos(y) * d, o.x, o.y + 1, o.z]; };
    await q.nap(4);
    window.__s = s;
    return [s.job, s.p.position.x, s.p.position.z];
  }, [id, who]);
  console.log(id, JSON.stringify(r));
  await p.screenshot({ path: `out/th_${id}_0.jpg`, type: 'jpeg', quality: 88 });
  if (id === 'eggs') {
    console.log('bump', await p.evaluate(async () => { const T = window.__game.npcs.ambient.talks, s = window.__s, g = window.__game; g.player.teleport(s.p.position.x + Math.sin(s.p.yaw) * 1.2, s.p.position.z + Math.cos(s.p.yaw) * 1.2, 0); q.again('eggs'); await q.nap(0.5); const v = T.bump(s.p); await q.nap(0.7); return JSON.stringify([v, T.on, q.said.slice(-1)]); }));
    for (const k of [1, 2]) { await p.screenshot({ path: `out/th_eggs_${k}.jpg`, type: 'jpeg', quality: 88 }); await p.waitForTimeout(600); }
  }
}
await b.close();
