// The hero's home in free play: whole walls, his Surf, buggy and horse inside, all three get out through the gate; Gorgak lives there; nobody follows until he is asked; Sohrab comes when he is called from the journal.
// Usage, with npm run dev running: BLIND=1 FAST=4 DARK=1 node tools/qa/yard.mjs   or, for pictures: node tools/qa/yard.mjs --pics <outdir>
import { mkdirSync } from 'fs';
import { launch } from './browser.mjs';
const i = process.argv.indexOf('--pics'),
  out = i > 0 ? process.argv[i + 1] : null,
  b = await launch();
let bad = 0;
const say = (n, ok, d = '') => {
  if (!ok) bad++;
  console.log(ok ? 'PASS' : 'FAIL', n, typeof d === 'string' ? d : JSON.stringify(d));
};
const HELP = () => {
  const g = __game,
    P = g.player,
    L = g.missions.life,
    flat = (a, c = P.position) => +Math.hypot(a.x - c.x, a.z - c.z).toFixed(2),
    inside = (p) => p.x > -652 && p.x < -632 && p.z > -580.5 && p.z < -558;
  window.Q = {
    g, P, L, flat, inside,
    sohrabs: () => g.npcs.list.filter((n) => /Sohrab/.test(n.name) && !n.gone).length,
    cars: () => g.vehicles.list.filter((v) => Math.hypot(v.position.x + 642, v.position.z + 575) < 34).map((v) => [v.look ?? v.kind, +v.position.x.toFixed(1), +v.position.z.toFixed(1), inside(v.position), v.driver ?? '', !!v.traffic]),
    /** Lowest height at which a body meets the wall, along all four sides but the gate. */
    walls: () => {
      const V = P.position.constructor, low = [];
      const hit = (x, z, dx, dz) => { for (const h of [1.7, 1.2, 0.7]) if (g.physics.raycast(new V(x, g.world.heightAt(x, z) + h, z), new V(dx, 0, dz), 2.4)) return h; return 0; };
      for (let x = -651; x < -633; x += 0.5) if (Math.abs(x + 643.5) > 2.6) { const h = hit(x, -582, 0, 1); if (h < 1.7) low.push([x, -580.6, h]); }
      for (let z = -579.5; z < -565.5; z += 0.5) { let h = hit(-653.5, z, 1, 0); if (h < 1.7) low.push([-652.1, z, h]); h = hit(-630.5, z, -1, 0); if (h < 1.7) low.push([-631.9, z, h]); }
      return low;
    },
    steer: null,
  };
};
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.routeWebSocket(/.*/, () => {}); /* no hot reload in the middle of a run */
  p.on('pageerror', (e) => say('no errors', false, e.message));
  await p.addInitScript(() => localStorage.setItem('bamyan.save', JSON.stringify({ v: 1, done: ['chai'], money: 900, sherds: [], fares: 0, sohrab: true })));
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&t=10${out ? '&quality=low' : ''}`);
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  await p.evaluate(HELP);
  const ev = (f, a) => p.evaluate(f, a),
    nap = (s) => p.waitForTimeout(s * 1000),
    soon = async (f, sec) => {
      for (let t = 0; t < sec; t += 0.25) {
        const v = await ev(f);
        if (v) return v;
        await nap(0.25);
      }
      return ev(f);
    },
    key = async (k, s = 0.1) => {
      await p.keyboard.down(k);
      await nap(s);
      await p.keyboard.up(k);
    },
    put = (x, z, yaw) => ev(([x, z, y]) => { Q.P.teleport(x, z, y); Q.P.camera.yaw = y; }, [x, z, yaw]);
  await put(-643.5, -572, Math.PI);
  await nap(out ? 12 : 4);
  if (out) {
    mkdirSync(out, { recursive: true });
    for (const [n, x, y, z, tx, ty, tz] of [['front', -650, 9, -600, -642, 1, -575], ['top', -642, 34, -596, -642, 0, -572], ['street', -652, 1.8, -594, -643, 1.4, -580], ['in', -645.5, 2.2, -566.5, -640.5, 1, -578], ['horse', -642.5, 2, -572, -649, 1, -578]]) {
      await ev(([x, y, z, tx, ty, tz]) => { const g = __game, e = g.engine, h = (a, c) => g.world.heightAt(a, c); e.__r ??= e.render.bind(e); e.render = (dt) => { g.camera.position.set(x, h(x, z) + y, z); g.camera.lookAt(tx, h(tx, tz) + ty, tz); g.camera.updateMatrixWorld(); e.__r(dt); }; }, [x, y, z, tx, ty, tz]);
      await nap(7);
      await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 85, timeout: 120000 });
    }
    await ev(() => void (__game.engine.render = __game.engine.__r));
    await key('KeyJ');
    await nap(3);
    await ev(() => document.querySelector('.act[data-id=sohrab]')?.scrollIntoView({ block: 'center' }));
    await nap(3);
    await p.screenshot({ path: `${out}/journal.jpg`, type: 'jpeg', quality: 85, timeout: 120000 });
  } else {
    say('no wall is broken', !(await ev(() => Q.walls())).length, await ev(() => Q.walls()));
    const cars = await ev(() => Q.cars()), still = cars.filter((c) => !c[5]);
    say('Surf and buggy stand in the yard, no car before the house', ['surf', 'buggy'].every((l) => still.some((c) => c[0] === l && c[3])) && still.every((c) => c[3]), cars);
    say('his horse stands in the yard', await ev(() => Q.inside(__horses.mine.p)), await ev(() => __horses.mine.p));
    say('nobody goes with him, also from an old save', await ev(() => !Q.L.pack.on && !Q.L.pack.pal.on && !Q.sohrabs() && !('sohrab' in Q.g.missions.save ?? {})), await ev(() => [Q.L.pack.state, Q.L.pack.pal.state]));
    const w = await soon(() => { const w = Q.L.pack.wolf; return w && Q.inside(w.position) && w.body.rest === 'lie' && [w.position.x, w.position.z]; }, 15);
    say('Gorgak lies in the yard', !!w, w);
    await put(-643.5, -590, Math.PI);
    await nap(6);
    say('he stays there when Jan Mohsen leaves', await ev(() => Q.inside(Q.L.pack.wolf.position)), await ev(() => Q.flat(Q.L.pack.wolf.position)));
    await key('KeyH');
    const d = await soon(() => !Q.inside(__horses.mine.p) && Q.flat(__horses.mine.p) < 4 && Q.flat(__horses.mine.p), 30);
    say('the horse comes out through the gate to a whistle', !!d, await ev(() => [__horses.mine.p, Q.flat(__horses.mine.p), __horses.mine.mind]));
    await put(-645, -570, 0);
    await nap(3);
    await key('KeyH');
    say('and into the yard again', await soon(() => Q.inside(__horses.mine.p) && Q.flat(__horses.mine.p) < 4, 30), await ev(() => [__horses.mine.p, __horses.mine.mind]));
    await ev(() => __horses.mine.put(-648.1, -576.8, 3));
    for (const l of ['surf', 'buggy']) {
      await put(l === 'surf' ? -643 : -639, l === 'surf' ? -571 : -570.4, 0);
      await nap(1);
      await ev((l) => { const v = Q.g.vehicles.list.find((v) => v.look === l && Q.inside(v.position)); Q.v = v; Q.hit = 0; Q.g.on('vehicle:crash', (e) => e.v === v && ((Q.hit = Math.max(Q.hit, e.power)), (Q.at = [v.position.x, v.position.z, v.yaw].map((n) => +n.toFixed(2))))); Q.g.vehicles.enter(v); }, l);
      await nap(3);
      const over = await ev(async () => {
        const v = Q.v, I = Q.g.input, set = (k, on) => I.keys.has(k) !== on && I.sim(k, on);
        Q.timer = setInterval(() => {
          const z = v.position.z; /* straight on is the way out */
          set('KeyW', v.speed < 2.6 && z > -588);
          set('KeyS', z < -588 && v.speed > 0.3);
        }, 30);
        return true;
      });
      const gone = over && (await soon(() => Q.v.position.z < -585, 20));
      await ev(() => { clearInterval(Q.timer); for (const k of ['KeyW', 'KeyS']) Q.g.input.sim(k, false); });
      say(`the ${l} drives out through the gate without a knock`, gone && (await ev(() => Q.hit)) < 1, await ev(() => [Q.v.position.x.toFixed(1), Q.v.position.z.toFixed(1), Q.v.driver, Q.hit, Q.hit && Q.at]));
      await ev(() => { Q.g.vehicles.exit(); });
      await nap(3);
      await ev(() => Q.v.remove());
    }
    const call = async (text) => {
      await key('KeyJ');
      await nap(0.5);
      const t = await ev(() => document.querySelector('.act[data-id=sohrab]')?.innerText);
      await ev(() => document.querySelector('.act[data-id=sohrab]')?.click());
      say(`the journal says "${text}"`, !!t?.includes(text), t);
      await nap(0.3);
      say('and shuts after it', await ev(() => !document.querySelector('.b-book') && !Q.g.paused));
    };
    await put(-301.9, -173.3, 1.9);
    await nap(3);
    await ev(() => (Q.was = Q.P.pose));
    await call('Call Sohrab');
    say('the phone is at his ear', await soon(() => { const h = Q.P.rig.bone('Head', Q.P.position.clone()), w = Q.P.rig.bone('R_Hand', Q.P.position.clone()); return h.distanceTo(w) < 0.35; }, 4), await ev(() => Q.P.rig.bone('Head', Q.P.position.clone()).distanceTo(Q.P.rig.bone('R_Hand', Q.P.position.clone())).toFixed(2)));
    say('he is on his way', await ev(() => Q.L.pack.pal.state === 'called'));
    const from = await soon(() => Q.L.pack.pal.mate && Q.flat(Q.L.pack.pal.mate.pos), 18);
    say('he comes from some way off', from > 4, String(from));
    say('and stands beside him', await soon(() => Q.L.pack.pal.mate && Q.flat(Q.L.pack.pal.mate.pos) < 4.5, 40), await ev(() => Q.flat(Q.L.pack.pal.mate.pos)));
    say('Gorgak did not come with him', await ev(() => !Q.L.pack.on));
    await call('Send Sohrab home');
    say('he goes away again', await soon(() => !Q.sohrabs(), 65), await ev(() => Q.sohrabs()));
    say('the hand is free again', await ev(() => Q.P.pose === Q.was && !Q.P.lent));
  }
} catch (e) {
  say('ran to the end', false, e.message.slice(0, 400));
} finally {
  await b.close();
}
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
process.exit(bad ? 1 : 0);
