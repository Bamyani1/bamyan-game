// Drives the player and the NPCs and checks what happened. Usage: node tools/qa/actors.mjs [outdir] [--only step,step] [--full] (needs the dev server on 5199)
import { launch } from './browser.mjs';
import { mkdirSync } from 'fs';
const args = process.argv.slice(2),
  out = args[0] && !args[0].startsWith('--') ? args[0] : 'refs/qa-actors';
mkdirSync(out, { recursive: true });
const opt = (k) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : null;
};
const only = opt('--only')?.split(',');
const b = await launch();
const errs = new Map();
let fails = 0;
const ok = (c, name, info = '') => {
  if (!c) fails++;
  console.log(c ? 'ok  ' : 'FAIL', name, typeof info === 'string' ? info : JSON.stringify(info));
};
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.routeWebSocket(/.*/, () => {});
  /* no hot reload while testing */ p.on('console', (m) => {
    if (m.type() === 'error') errs.set(m.text().slice(0, 400), (errs.get(m.text().slice(0, 400)) ?? 0) + 1);
  });
  p.on('pageerror', (e) => errs.set('PAGEERROR ' + e.message, 1));
  await p.goto(
    `${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&t=10&quality=medium${args.includes('--full') ? '' : '&notraffic&only=player,npcs,vehicles'}`,
  );
  await p.waitForFunction('window.__ready', null, { timeout: 60000 });
  await p.waitForTimeout(800);
  const ev = (f, a) => p.evaluate(f, a),
    wait = (ms) => p.waitForTimeout(ms),
    shot = (n) => p.screenshot({ path: `${out}/${n}.png` });
  const key = (c, on) => ev(([c, on]) => __game.input.sim(c, on), [c, on]);
  const tap = async (c) => {
    await key(c, true);
    await wait(70);
    await key(c, false);
  };
  const st = () =>
    ev(() => {
      const q = __game.player;
      return {
        x: q.position.x,
        y: q.position.y,
        z: q.position.z,
        v: Math.hypot(q.velocity.x, q.velocity.z),
        yaw: q.yaw,
        hp: q.health,
        sta: q.stamina,
        state: q.state,
        gy: __game.world.heightAt(q.position.x, q.position.z),
        cam: __game.camera.position.toArray(),
        mode: q.camera.mode,
        fov: __game.camera.fov,
        clear: q.camera.dist,
      };
    });
  const place = (x, z, yaw) =>
    ev(
      ([x, z, yaw]) => {
        const q = __game.player;
        q.play(null);
        q.teleport(x, z, yaw);
        q.heal(100);
      },
      [x, z, yaw],
    );
  const spd = (a, b, s) => Math.hypot(a.x - b.x, a.z - b.z) / s;
  // Flat open stretch and a real slope, found from the terrain itself.
  const spots = await ev(() => {
    const w = __game.world,
      P = __game.physics;
    const clearAt = (x, z) => !w.buildings.some((q) => Math.hypot(q.p[0] - x, q.p[1] - z) < 45);
    let flat = null,
      hill = null;
    for (let i = 0; i < 40000 && !(flat && hill); i++) {
      const a = i * 2.399,
        r = 4 * Math.sqrt(i) + 60,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r + 150;
      if (Math.abs(x) > 1900 || Math.abs(z) > 1900 || !clearAt(x, z)) continue;
      let m = 0,
        s = 9;
      for (let k = 0; k <= 40; k += 4) {
        const h = (w.heightAt(x, z + k + 1) - w.heightAt(x, z + k - 1)) / 2;
        m = Math.max(m, w.slopeAt(x, z + k));
        s = Math.min(s, h);
        if (w.wetAt(x, z + k) > 0.3) m = 9;
      }
      if (!flat && m < 0.06) flat = [x, z];
      if (!hill && s > 0.28 && m < 0.62) hill = [x, z];
    }
    return { flat, hill };
  });
  console.log('spots', JSON.stringify(spots));
  const real = await ev(() => __game.player.rig.lib.names.length > 30);
  /* the stand-in has 22 bones */ console.log(real ? 'real characters' : 'stand-in characters: foot slide is reported, not judged');
  const [fx, fz] = spots.flat;
  const steps = {
    async move() {
      await place(fx, fz, 0);
      await wait(500);
      await shot('idle');
      await tap('AltLeft');
      await key('KeyW', true);
      await wait(1200);
      let a = await st();
      await wait(1000);
      let q = await st();
      ok(Math.abs(spd(q, a, 1) - 1.5) < 0.35, 'walk speed', q.v.toFixed(2));
      await shot('walk');
      await tap('AltLeft');
      await wait(900);
      await ev(() => {
        const h = __game.player,
          r = h.rig,
          V = THREE.Vector3;
        window.__slide = [];
        const last = { L: null, R: null };
        let t0 = performance.now();
        const u = r.update.bind(r);
        r.update = (dt, c) => {
          u(dt, c);
          for (const s of ['L', 'R']) {
            const w = r.bone(s + '_Foot', new V());
            const y = w.y - r.root.position.y;
            const l = last[s];
            if (l && y < 0.135 && l.y < 0.135 && dt > 0) window.__slide.push(Math.hypot(w.x - l.w.x, w.z - l.w.z) / dt);
            last[s] = { w, y };
          }
        };
      });
      a = await st();
      await wait(1000);
      q = await st();
      ok(Math.abs(spd(q, a, 1) - 3.6) < 0.5, 'jog speed', q.v.toFixed(2));
      await shot('jog');
      const sl = await ev(() => {
        const s = window.__slide.sort((a, b) => a - b);
        return { n: s.length, median: +(s[s.length >> 1] ?? 0).toFixed(2), p80: +(s[Math.floor(s.length * 0.8)] ?? 0).toFixed(2) };
      });
      if (real) ok(sl.median < 0.8, 'planted foot slide m/s while jogging', sl);
      else console.log('note planted foot slide (stand-in)', JSON.stringify(sl));
      await key('ShiftLeft', true);
      await wait(1500);
      q = await st();
      ok(q.v > 5.8, 'sprint speed', q.v.toFixed(2));
      ok(q.sta < 95, 'stamina drains', q.sta.toFixed(0));
      await shot('sprint');
      await key('KeyD', true);
      await wait(260);
      await shot('sprint_turn');
      await key('KeyD', false);
      await key('ShiftLeft', false);
      await key('KeyW', false);
      await wait(500);
      q = await st();
      ok(q.v < 0.4, 'stops', q.v.toFixed(2));
      ok(Math.abs(q.y - q.gy) < 0.15, 'feet on ground', (q.y - q.gy).toFixed(3));
      await key('KeyS', true);
      await wait(500);
      await key('KeyS', false);
      await tap('KeyC');
      await key('KeyW', true);
      await wait(900);
      await shot('crouch');
      ok((await ev(() => __game.player.rig.crouch)) > 0.9, 'crouches');
      await key('KeyW', false);
      await tap('KeyC');
      await wait(300);
    },
    async jump() {
      await place(fx, fz, 0);
      await wait(400);
      let y0 = (await st()).y,
        top = 0;
      await tap('Space');
      for (let i = 0; i < 12; i++) {
        await wait(40);
        const y = (await st()).y;
        top = Math.max(top, y - y0);
        if (i === 6) await shot('jump');
      }
      ok(top > 0.55 && top < 1.1, 'jump height', top.toFixed(2));
      await wait(700);
      const q = await st();
      ok(Math.abs(q.y - y0) < 0.2, 'lands');
      await ev(
        ([x, z]) => {
          const w = __game.world;
          __game.__wall = __game.physics.staticBox(x, w.heightAt(x, z + 7) + 0.45, z + 7, 2, 0.45, 0.15);
        },
        [fx, fz],
      );
      await place(fx, fz, 0);
      await key('KeyW', true);
      await p.waitForFunction((z) => __game.player.position.z > z, fz + 5.6);
      await tap('Space');
      await wait(150);
      await shot('vault');
      await wait(700);
      await key('KeyW', false);
      const v = await st();
      ok(v.z > fz + 7.5, 'vaults a 0.9 m wall', (v.z - fz).toFixed(2));
      await ev(() => __game.physics.world.removeCollider(__game.__wall, false));
      await ev(
        ([x, z]) => {
          const y = __game.world.heightAt(x, z);
          __game.player.teleport(x, z, 0, y + 7);
        },
        [fx, fz],
      );
      await wait(1800);
      const d = await st();
      ok(d.hp < 99, 'fall damage', d.hp.toFixed(0));
      await shot('fallen');
      await wait(2500);
    },
    async slope() {
      if (!spots.hill) return ok(false, 'no slope found');
      const [x, z] = spots.hill;
      await place(x, z, 0);
      await wait(500);
      await shot('slope_idle');
      const a = await st();
      await key('KeyW', true);
      await wait(2500);
      await shot('slope');
      await key('KeyW', false);
      const q = await st();
      ok(q.y > a.y + 1.2, 'climbs', (q.y - a.y).toFixed(2));
      ok(Math.abs(q.y - q.gy) < 0.25, 'on the slope', (q.y - q.gy).toFixed(3));
      await ev(() => {
        __game.player.camera.yaw += Math.PI / 2;
      });
      await wait(600);
      await shot('slope_side');
      await ev(
        ([x, z]) => {
          const w = __game.world,
            y = Math.max(...[0, 1, 2, 3, 4, 5].map((k) => w.heightAt(x, z + 4 + k * 0.4)));
          __game.__st = [0, 1, 2, 3, 4, 5].map((k) =>
            __game.physics.staticBox(x, y - 0.5 + (k + 1) * 0.13, z + 4 + k * 0.4, 2, 0.5 + (k + 1) * 0.13 - 0.13 * 0, 0.2),
          );
        },
        [fx, fz],
      );
      await place(fx, fz, 0);
      await tap('AltLeft');
      await key('KeyW', true);
      let up = 0;
      for (let i = 0; i < 60; i++) {
        await wait(80);
        const s = await st();
        up = Math.max(up, s.y - s.gy);
        if (i === 38) await shot('stairs');
      }
      await key('KeyW', false);
      await tap('AltLeft');
      ok(up > 0.9, 'climbs stairs', up.toFixed(2));
      await ev(() => __game.__st.forEach((c) => __game.physics.world.removeCollider(c, false)));
    },
    async fight() {
      await place(fx, fz, 0);
      await ev(
        ([x, z]) => {
          const g = __game;
          g.__log = { punch: 0, hit: 0, dmg: 0, down: 0 };
          g.on('player:punch', (e) => {
            g.__log.punch++;
            if (e.hit) g.__log.hit++;
          });
          g.on('player:damage', () => g.__log.dmg++);
          g.on('npc:down', () => g.__log.down++);
          g.__f = [-1.5, 1.5].map((k, i) => {
            const n = g.npcs.spawn({ model: i ? 'looter_b' : 'looter_a', x: x + k, z: z + 6, yaw: Math.PI, id: 'qa_f' + i, health: 70, story: true });
            n.setHostile(true, { damage: 7 });
            return n;
          });
        },
        [fx, fz],
      );
      await wait(1500);
      await shot('fight_circle');
      await wait(2500);
      await shot('fight_hit');
      let r = await ev(() => __game.__log);
      ok(r.dmg > 0, 'enemies land blows', r);
      await key('KeyQ', true);
      await wait(300);
      await shot('block');
      await wait(2500);
      await key('KeyQ', false);
      await ev(() => __game.player.heal(100));
      let i = 0;
      for (; i < 70; i++) {
        await ev((i) => {
          const m = __game.input.mouse;
          if (i % 5 === 4) m.rightHit = true;
          else m.leftHit = true;
          __game.player.heal(3);
        }, i);
        await wait(110);
        if (i === 3 || i === 9) await shot('punch' + i);
        await wait(200);
        if ((await ev(() => __game.__log.down)) >= 2) break;
      }
      r = await ev(() => ({ ...__game.__log, alive: __game.__f.map((n) => [n.health, n.down]), state: __game.player.state }));
      ok(r.hit >= 4 && r.down === 2, 'both looters beaten', r);
      await wait(1200);
      await shot('fight_end');
      await ev(() => __game.__f.forEach((n) => n.remove()));
    },
    async npc() {
      await place(fx, fz, 0);
      const r = await ev(
        async ([x, z]) => {
          const g = __game;
          const wall = [-2, -1, 0, 1, 2].map((k) => g.physics.staticBox(x + k * 1.5, g.world.heightAt(x, z + 8) + 1, z + 8, 0.75, 1.5, 0.2));
          await new Promise((r) => setTimeout(r, 100));
          const n = g.npcs.spawn({ model: 'man_b', x, z: z + 5, id: 'qa_w', story: true });
          const t = performance.now();
          const okk = await Promise.race([n.walkTo(x, z + 12), new Promise((r) => setTimeout(() => r('timeout'), 20000))]);
          const d = Math.hypot(n.position.x - x, n.position.z - z - 12);
          wall.forEach((c) => g.physics.world.removeCollider(c, false));
          n.play('wave');
          return { okk, d, secs: (performance.now() - t) / 1000 };
        },
        [fx, fz],
      );
      ok(r.okk === true && r.d < 1, 'NPC walks round a wall', r);
      await wait(500);
      await shot('npc_wave');
      await ev(() => __game.npcs.get('qa_w').remove());
    },
    async crowd() {
      await place(250, -238, 1.4);
      await wait(6000);
      const r = await ev(() => {
        const g = __game,
          l = g.npcs.list,
          p = g.player.position;
        return { n: l.length, near: l.filter((n) => n.position.distanceTo(p) < 60).length, cost: g.npcs.cost, fps: Math.round(g.engine.fps) };
      });
      ok(r.n >= 25, 'bazaar crowd', r);
      await shot('bazaar');
      await key('KeyW', true);
      await wait(3000);
      await key('KeyW', false);
      await shot('bazaar2');
      const n = await ev(() => {
        const g = __game,
          p = g.player.position;
        const n = g.npcs.list.slice().sort((a, b) => a.position.distanceTo(p) - b.position.distanceTo(p))[0];
        if (!n) return null;
        g.player.teleport(n.position.x + 1.3, n.position.z, -Math.PI / 2, n.position.y);
        return n.id;
      });
      await wait(700);
      ok(!!(await ev(() => __game.interact.current?.label)), 'greeting offered', await ev(() => __game.interact.current?.label ?? 'none'));
      await tap('KeyE');
      await wait(600);
      await shot('greet');
      void n;
    },
    async drive() {
      await place(fx, fz, 0);
      await ev(
        ([x, z]) => {
          const g = __game;
          g.npcs.setAmbient(0);
          __game.__car = g.vehicles.spawn('corolla', { x: x + 2, z, yaw: 0, id: 'qa_car' });
          g.__n = g.npcs.spawn({ model: 'man_a', x: x + 2, z: z + 26, yaw: 1.5, id: 'qa_ped' });
          g.__n.play('sit_ground');
        },
        [fx, fz],
      );
      await wait(1200);
      await ev(() => __game.vehicles.enter(__game.__car));
      await wait(900);
      let q = await st();
      ok(q.state === 'vehicle', 'gets in');
      await shot('car_in');
      await ev(() => {
        __game.player.camera.yaw += 1.45;
      });
      await wait(350);
      await shot('car_side');
      await tap('KeyV');
      await wait(400);
      await shot('car_first');
      await tap('KeyV');
      await wait(200);
      await tap('KeyV');
      await key('KeyW', true);
      await wait(2300);
      await shot('car_fast');
      await wait(500);
      const n = await ev(([x]) => ({ h: __game.__n.health, side: Math.abs(__game.__n.position.x - x - 2) }), [fx]);
      ok(n.h < 100 || n.side > 0.8, 'a pedestrian in the way steps aside (or is hit)', n);
      const hit = await ev(async () => {
        const g = __game,
          c = g.__car,
          n = g.npcs.spawn({ model: 'man_b', x: c.position.x + 3, z: c.position.z, id: 'qa_hit' });
        await new Promise((r) => setTimeout(r, 100));
        const v = c.speed,
          a = n.position.clone();
        n.hit(60, c.position);
        await new Promise((r) => setTimeout(r, 700));
        const r = { v, h: n.health, thrown: n.position.distanceTo(a) };
        n.remove();
        return r;
      });
      ok(hit.h === 40 && hit.thrown > 0.8, 'a car blow throws a pedestrian', hit);
      await key('KeyX', true);
      await wait(250);
      await shot('look_behind');
      await key('KeyX', false);
      await key('KeyW', false);
      await ev(() => __game.vehicles.exit());
      await wait(700);
      q = await st();
      ok(q.state === 'foot' && Math.abs(q.y - q.gy) < 0.4, 'gets out', (q.y - q.gy).toFixed(2));
      await shot('car_out');
      await place(fx, fz, 0);
      await ev(
        ([x, z]) => {
          __game.__car.remove();
          __game.__n.remove();
          const b = (__game.__car = __game.vehicles.spawn('motorbike', { x: x + 1.4, z, yaw: 0, id: 'qa_bike' }));
          setTimeout(() => __game.vehicles.enter(b), 500);
        },
        [fx, fz],
      );
      await wait(1300);
      await ev(() => {
        __game.player.camera.yaw += 1.3;
      });
      await wait(300);
      await shot('bike_side');
      await key('KeyW', true);
      await wait(2200);
      await key('KeyA', true);
      await wait(450);
      await shot('bike_lean');
      await key('KeyA', false);
      await key('KeyW', false);
      await ev(() => {
        __game.vehicles.exit();
      });
      await wait(600);
      const j = await ev(
        async ([x, z]) => {
          const g = __game;
          g.__car.remove();
          g.player.teleport(x - 14, z, 0);
          const n = g.npcs.spawn({ model: 'man_c', x: x + 0.3, z: z + 32, yaw: 1.5, id: 'qa_dodge' });
          const c = g.vehicles.spawn('corolla', { x, z, yaw: 0, id: 'qa_c2' });
          await new Promise((r) => setTimeout(r, 300));
          c.setAi({
            mode: 'path',
            points: [
              [x, z + 20],
              [x, z + 70],
            ],
            speed: 9,
          });
          await new Promise((r) => setTimeout(r, 6500));
          const r = { h: n.health, side: Math.abs(n.position.x - x), car: c.position.z - z };
          c.remove();
          n.remove();
          return r;
        },
        [fx, fz],
      );
      ok(j.h === 100, 'an AI car does not run the pedestrian over', j);
      await ev(() => __game.npcs.setAmbient(1));
    },
    async camera() {
      await place(fx, fz, 0);
      await ev(
        ([x, z]) => {
          const y = __game.world.heightAt(x, z),
            q = __game.player;
          q.camera
            .cinematic([
              { from: [x + 6, y + 3, z + 8], to: [x + 2, y + 1.6, z + 5], look: [x, y + 1.2, z], fov: 40, dur: 1.2 },
              { from: [x - 4, y + 1.2, z + 3], look: [x, y + 1.5, z], fov: 35, dur: 1 },
            ])
            .then(() => (__game.__cine = true));
        },
        [fx, fz],
      );
      await wait(700);
      const cine = (await st()).mode;
      await shot('cinematic');
      ok(cine === 'cinematic', 'cinematic runs');
      /* read first: a slow picture outlasts the shot */ await wait(1900);
      ok((await st()).mode === 'follow' && (await ev(() => __game.__cine)), 'cinematic ends by itself');
      await ev(
        ([x, z]) => {
          const y = __game.world.heightAt(x, z);
          __game.__skip = 0;
          __game.player.camera.cinematic([{ from: [x, y + 9, z + 9], look: [x, y, z], dur: 30 }]).then(() => (__game.__skip = 1));
        },
        [fx, fz],
      );
      await wait(600);
      const y0 = (await st()).y;
      await tap('Space');
      await wait(250);
      ok((await ev(() => __game.__skip)) === 1 && Math.abs((await st()).y - y0) < 0.1, 'Space skips without jumping');
      await ev(() => {
        __game.__ph = 0;
        __game.on('photo', () => __game.__ph++);
        __game.player.camera.photo(true, () => (__game.__cb = 1));
      });
      await wait(500);
      await ev(() => {
        __game.input.mouse.wheel = -5;
      });
      await wait(800);
      await ev(() => {
        __game.input.mouse.leftHit = true;
      });
      await wait(200);
      const f = await st();
      ok((await ev(() => __game.__ph === 1 && __game.__cb === 1)) && f.fov < 35, 'photo mode', f.fov.toFixed(1));
      await shot('photo');
      await ev(() => __game.player.camera.photo(false));
      await wait(200);
      const w = await ev(
        ([x, z]) => {
          const y = __game.world.heightAt(x, z);
          __game.__wall = __game.physics.staticBox(x, y + 2, z - 1.6, 4, 3, 0.2);
          return true;
        },
        [fx, fz],
      );
      await place(fx, fz, 0);
      await wait(600);
      const c = await st();
      ok(w && c.cam[2] > c.z - 1.4, 'camera stays in front of a wall', (c.cam[2] - c.z).toFixed(2));
      await ev(() => __game.physics.world.removeCollider(__game.__wall, false));
      await tap('KeyV');
      await wait(400);
      await shot('first_person');
      await tap('KeyV');
      await wait(500);
      await shot('near');
      await tap('KeyV');
      await wait(300);
    },
  };
  for (const [n, f] of Object.entries(steps))
    if (!only || only.includes(n)) {
      console.log('--', n);
      try {
        await f();
      } catch (e) {
        ok(false, n + ' threw', e.message.slice(0, 300));
      }
    }
  if (!real) for (const k of errs.keys()) if (/404/.test(k)) errs.delete(k);
  /* the missing manifest */ ok(errs.size === 0, 'no console errors', [...errs].map(([t, n]) => `${n}x ${t}`).join('\n'));
  console.log(fails ? `${fails} failed` : 'all passed');
} finally {
  await b.close();
}
process.exit(fails ? 1 : 0);
