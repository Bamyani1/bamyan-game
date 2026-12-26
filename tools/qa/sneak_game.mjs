// The same as sneak.mjs in the running game, with real bodies, keys and lamps: node tools/qa/sneak_game.mjs [20] [--on] [--part guards|lamp|free|rings] [--ways behind,past,view] [--guards stands,walks,lamp] [--out dir]
//   guards: how often he takes one from behind, gets past, or is found; lamp and free: "go now" at so many random moments, he goes at once; rings: a picture of each at night
//   --on: the new speeds (core/next.ts). BLIND=1 for all but the pictures. The clock is moved by hand, 60 steps a second.
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
import { clock } from './clock.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..'),
  av = process.argv.slice(2),
  opt = (k, d) => (av.includes('--' + k) ? av[av.indexOf('--' + k) + 1] : d),
  O = {
    n: /^\d+$/.test(av[0]) ? +av[0] : 20,
    on: av.includes('--on'),
    part: opt('part', 'guards'),
    ways: opt('ways', 'behind,past,view').split(','),
    guards: opt('guards', 'stands,walks,lamp').split(','),
  },
  OUT = path.resolve(opt('out', path.join(ROOT, 'work/sneak')));

async function test(O) {
  const g = window.__game,
    C = window.__clock,
    P = g.player,
    { Squad } = await import('/src/game/sangar/guards.ts'),
    { Lights } = await import('/src/game/sangar/lights.ts'),
    { Noise, flat } = await import('/src/game/sangar/noise.ts'),
    { Glow } = await import('/src/game/sangar/glow.ts'),
    { Run } = await import('/src/game/run.ts'),
    { next } = await import('/src/core/next.ts');
  let s0 = 7919;
  Math.random = () => {
    s0 = (s0 + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s0 ^ (s0 >>> 15), 1 | s0);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.here = O.on;
  next.version = O.on ? 'new' : 'old';
  g.npcs.setAmbient(0);
  g.vehicles.setTraffic(0);
  /* level open ground, 44 m by 26 m */ const W = g.world,
    nav = g.npcs.nav,
    good = (x, z) => {
      const y = W.heightAt(x, z);
      for (let u = -22; u <= 22; u += 4)
        for (let v = -13; v <= 13; v += 3.25) {
          const h = W.heightAt(x + v, z + u);
          if (Math.abs(h - y) > 0.9 || Math.abs(W.floorAt(x + v, z + u, h + 2) - h) > 0.1 || nav.solid(x + v, z + u, h)) return false;
        }
      return true;
    };
  let field = null;
  for (let r = 0; r < 900 && !field; r += 15)
    for (let w = 0; w < 6.28 && !field; w += 15 / Math.max(15, r)) {
      const x = 150 + Math.cos(w) * r,
        z = 60 + Math.sin(w) * r;
      if (!good(x, z)) continue;
      P.teleport(x, z, 0);
      for (let i = 0; i < 40; i++) await C.step();
      /* what only the physics know: trees, walls of the fields */ let free = true;
      for (let v = -9; free && v <= 9; v += 3)
        for (const h of [0.6, 1.2]) {
          const o = P.position.clone().set(x + v, W.heightAt(x + v, z - 20) + h, z - 20),
            to = P.position
              .clone()
              .set(x + v, W.heightAt(x + v, z + 20) + h, z + 20)
              .sub(o),
            l = to.length();
          if (g.physics.raycast(o, to.divideScalar(l), l)) free = false;
        }
      if (free) field = { x, z };
    }
  if (!field) return { error: 'no open ground' };
  const at = (side, along) => ({ x: field.x + side, z: field.z + along }),
    keys = (...k) => ['KeyW', 'ShiftLeft'].forEach((q) => g.input.sim(q, k.includes(q))),
    go = (q, how = 'creep') => {
      P.camera.yaw = Math.atan2(q.x - P.position.x, q.z - P.position.z);
      P.crouching = how === 'creep';
      keys('KeyW');
    },
    set = async (q) => {
      keys();
      P.teleport(q.x, q.z, 0);
      P.health = P.maxHealth;
      P.crouching = true;
      for (let i = 0; i < 12; i++) await C.step();
    },
    run = () => new Run(g, { id: 'sneak-test', title: '', sub: ['', ''], steps: [] }, () => {}),
    end = async (m) => {
      keys();
      m.stop();
      m.bag.splice(0).forEach((f) => f());
      for (const n of m.people.values()) n.remove();
      for (const c of m.cars.values()) c.remove();
      for (let i = 0; i < 3; i++) await C.step();
    };
  const out = { field, rows: [], speed: 0 },
    t0 = C.real.now();
  let steps = 0;
  const tick = async (...l) => {
    steps++;
    for (const q of l) q.update(1 / 60);
    await C.step();
  };

  if (O.part === 'guards')
    for (const way of O.ways)
      for (const guard of O.guards) {
        const c = {};
        let speed = 0;
        for (let i = 0; i < O.n; i++) {
          const walks = guard === 'walks',
            m = run(),
            noise = new Noise(g),
            S = new Squad(m, noise),
            a = at(0, walks ? -8 : 0),
            b = at(0, 9),
            across = way === 'past' ? -3 : walks ? 15 : 6;
          S.lit = guard === 'lamp';
          S.gloom = 0.75;
          await set(way === 'behind' ? at((Math.random() - 0.5) * 2, walks ? -13 : -7) : at(-9, across));
          const k = S.add(
            walks
              ? [
                  { ...a, wait: 0.1, yaw: 0 },
                  { ...b, wait: 30, yaw: 0 },
                ]
              : [{ ...a, wait: 999, yaw: 0 }],
          );
          for (let j = 0; j < 200 && !k.n.rig; j++) await tick(noise, S);
          const late = Math.floor(Math.random() * 90);
          for (let j = 0; j < late; j++) await tick(noise, S);
          let r = 'late',
            turned = false,
            near = 0;
          for (let j = 0; j < 60 * 22; j++) {
            const p = k.pos;
            /* before a walking one he waits until they would meet, behind him until he has gone by */
            if (way === 'behind' || !walks || (way === 'view' ? j > 60 * 4 : p.z > field.z - 13.5 / (O.on ? 2 : 1.25)))
              go(way === 'behind' ? { x: p.x, z: p.z - 0.6 } : at(9, across));
            await tick(noise, S);
            speed = Math.max(speed, Math.hypot(P.velocity.x, P.velocity.z));
            if (S.angry || k.head?.awake) {
              r = 'seen';
              break;
            }
            if (k.mind === 'look') turned = true;
            if (way === 'behind') {
              /* the key a quarter of a second after the words are there */ near = g.interact.current?.id === k.id ? near + 1 : 0;
              if (near > 15) {
                r = 'taken';
                break;
              }
            } else if (P.position.x > field.x + 8) {
              r = turned ? 'turned' : 'through';
              break;
            }
          }
          c[r] = (c[r] ?? 0) + 1;
          noise.clear();
          await end(m);
        }
        out.rows.push(`${way.padEnd(7)}${guard.padEnd(8)}${JSON.stringify(c)} top speed ${speed.toFixed(2)}`);
      }

  if (O.part === 'lamp') {
    const m = run(),
      L = new Lights(m);
    let found = 0;
    L.onFound = () => found++;
    const h = L.add({ id: 'test-lamp', name: ['Lamp', ''], x: field.x, z: field.z - 16, yaw: 0, base: 0, swing: 0.75, round: 15, away: 6, reach: 40 });
    const a = at(1, 4),
      b = at(7, 4),
      c = { yes: 0, no: 0, creepFound: 0, runFound: 0, creepLit: 0, runLit: 0 };
    for (let i = 0; i < O.n * 40 && c.yes < O.n; i++) {
      await set(a);
      /* some other moment of its swing */ h.t = Math.random() * 100;
      h.aimT = h.ear = h.rest = 0;
      h.yaw = h.at(h.t);
      await tick(L);
      const yes = h.now(a, b),
        how = i % 2 ? 'run' : 'creep';
      if (!yes) {
        c.no++;
        continue;
      }
      c.yes++;
      found = 0;
      let lit = 0;
      for (let j = 0; j < 60 * 14 && P.position.x < b.x - 0.5; j++) {
        go(b, how);
        await tick(L);
        if (h.lit) lit++;
      }
      if (found) c[how + 'Found']++;
      if (lit) c[how + 'Lit']++;
    }
    out.rows.push('lamp ' + JSON.stringify(c));
    await end(m);
  }

  if (O.part === 'free') {
    const c = { yes: 0, no: 0, seen: 0, turned: 0, angry: 0 };
    for (let i = 0; i < O.n * 8 && c.yes < O.n; i++) {
      const m = run(),
        noise = new Noise(g),
        S = new Squad(m, noise),
        r = () => (Math.random() - 0.5) * 2,
        k = S.add([
          { ...at(r() * 6, r() * 8), wait: 8 + Math.random() * 12 },
          { ...at(r() * 6, r() * 8), wait: 8 + Math.random() * 12 },
        ]);
      S.gloom = 0.9;
      /* out of his sight until the moment is there */ await set(at(-60, -60));
      for (let j = 0; j < 200 && !k.n.rig; j++) await tick(noise, S);
      const wait = Math.floor(Math.random() * 60 * 5);
      for (let j = 0; j < wait; j++) await tick(noise, S);
      let a, b;
      for (let j = 0; j < 60; j++) {
        const p = at(r() * 7, r() * 10),
          q = at(r() * 7, r() * 10);
        if (flat(p, q) < 4) continue;
        c.asked = (c.asked ?? 0) + 1;
        if (!k.free(p, q)) continue;
        [a, b] = [p, q];
        break;
      }
      if (!a) {
        c.no++;
        noise.clear();
        await end(m);
        continue;
      }
      c.yes++;
      await set(a);
      let seen = false,
        turned = false,
        angry = false;
      for (let j = 0; j < 60 * 16 && flat(P.position, b) > 0.6; j++) {
        go(b);
        await tick(noise, S);
        seen ||= k.sees;
        turned ||= k.mind === 'look';
        angry ||= S.angry;
        if (angry) break;
      }
      c.seen += +seen;
      c.turned += +turned;
      c.angry += +angry;
      noise.clear();
      await end(m);
    }
    out.rows.push('free ' + JSON.stringify(c));
  }

  if (O.part === 'rings') {
    out.shots = {};
    const m = run(),
      noise = new Noise(g),
      l = new Glow(g);
    g.scene.add(l.mesh);
    for (const [name, how] of Object.entries({ still: '', creep_slow: 'slow', creep: 'creep', walk: 'walk', run: 'jog' })) {
      await set(at(0, -8));
      P.walking = how === 'walk';
      const v = P.pace;
      if (how === 'slow') P.pace = (ts, f, s) => Math.min(1.25, v.call(P, ts, f, s));
      P.camera.pitch = -0.3;
      for (let i = 0; i < 80; i++) {
        P.crouching = how !== 'walk' && how !== 'jog';
        P.camera.yaw = 0;
        if (how) keys('KeyW');
        noise.update(1 / 60);
        /* the thin ring: over the sights */ if (how === 'slow') noise.ring = 2.6;
        l.begin();
        noise.draw(l);
        l.end();
        await C.step();
      }
      window.__draw = true;
      await C.step(null, () => (out.shots[name] = g.engine.canvas.toDataURL('image/jpeg', 0.9)));
      window.__draw = false;
      out.rows.push(`${name}: ${Math.hypot(P.velocity.x, P.velocity.z).toFixed(2)} m/s, ring ${noise.ring.toFixed(2)} m`);
      if (how === 'slow') delete P.pace;
      P.walking = false;
    }
    noise.clear();
    await end(m);
  }
  out.took = `${steps} steps, ${((C.real.now() - t0) / 1000).toFixed(0)} s`;
  return out;
}

const srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5600 + Math.floor(Math.random() * 90), hmr: false } });
await srv.listen();
const b = await launch();
let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 1200, height: 750 } });
  p.on('pageerror', (e) => {
    bad++;
    console.log('ERROR', e.message, e.stack?.slice(0, 500));
  });
  await p.addInitScript(clock);
  await p.goto(`${srv.resolvedUrls.local[0]}?qa&t=${O.part === 'rings' ? 22.5 : 11}&quality=low`, { timeout: 120000 });
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  await p.evaluate(() => {
    __clock.take();
    const e = __game.engine,
      draw = e.render.bind(e);
    e.dynamic = false;
    e.render = (dt) => window.__draw && draw(dt);
  });
  const r = await p.evaluate(test, O);
  if (r.error) {
    bad++;
    console.log(r.error);
  } else {
    if (r.shots) {
      fs.mkdirSync(OUT, { recursive: true });
      for (const [k, v] of Object.entries(r.shots)) fs.writeFileSync(path.join(OUT, `ring_${k}.jpg`), Buffer.from(v.split(',')[1], 'base64'));
    }
    console.log(`new speeds ${O.on ? 'on' : 'off'}, field ${r.field.x.toFixed(0)}, ${r.field.z.toFixed(0)}, ${r.took}\n  ${r.rows.join('\n  ')}`);
  }
} finally {
  await b.close();
  await srv.close();
}
process.exit(bad ? 1 : 0);
