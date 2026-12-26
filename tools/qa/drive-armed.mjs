// The guns on the buggy: only in Sangar, they follow the view over bumps, hit what the cross is on, get hot, and every controller button does its own thing. Usage: BLIND=1 FAST=4 node tools/qa/drive-armed.mjs   (needs URL_BASE=http://localhost:PORT of a running dev server)
import { launch } from './browser.mjs';
process.env.BLIND ??= '1';
let bad = 0;
const ok = (c, n, v = '') => {
  console.log(c ? 'PASS' : 'FAIL', n, v);
  if (!c) bad++;
};
const b = await launch(),
  p = await b.newPage({ viewport: { width: 640, height: 360 } });
p.on('pageerror', (e) => ok(false, 'page error', e.message));
await p.routeWebSocket(/.*/, () => {});
await p.addInitScript(() => {
  const B = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    pad = { connected: true, id: 'xbox', axes: [0, 0, 0, 0], buttons: B };
  window.__pad = {
    on: false,
    set(i, v) {
      B[i] = { pressed: v > 0, value: v };
    },
    axes: pad.axes,
  };
  navigator.getGamepads = () => (window.__pad.on ? [pad] : []);
});
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5311'}/?qa&notraffic&quality=low&t=10`);
await p.waitForFunction('window.__ready', null, { timeout: 280000 });
await p.evaluate(() => {
  window.nap = (s, each) => {
    const g = window.__game,
      t = g.time + s;
    return new Promise((r) => {
      const f = () => {
        each?.();
        g.time >= t ? r() : setTimeout(f, 10);
      };
      f();
    });
  };
  window.car = async (x, z, yaw) => {
    const g = window.__game;
    if (g.player.vehicle) g.vehicles.exit();
    g.player.teleport(x + 3, z + 3, yaw);
    const v = g.vehicles.spawn('hilux', { look: 'buggy', x, z, yaw, id: 'armed' });
    await nap(0.6);
    g.vehicles.enter(v);
    await nap(2.5);
    return v;
  };
});
const SPOT = [-690, -583, 1.75];
ok(
  await p.evaluate(async (s) => {
    const g = window.__game;
    g.missions.explore();
    await nap(1);
    await car(...s);
    return !g.missions.arms.list.length && !g.input.armed;
  }, SPOT),
  'no guns in the old free play',
);
const a = await p.evaluate(async (s) => {
  const g = window.__game,
    out = {};
  g.vehicles.exit();
  g.missions.exploreTale();
  await nap(1.5);
  const v = await car(...s),
    t = g.missions.arms.of(v),
    c = g.player.camera,
    m = g.input.mouse;
  if (!t) return { none: true };
  window.v = v;
  window.t = t;
  /* standing: the barrel comes round to the view */ c.yaw = v.yaw + 2.2;
  c.pitch = -0.12;
  const t0 = g.time;
  m.right = true;
  await nap(0.05);
  while (!t.ready && g.time < t0 + 5) await nap(0.02);
  out.round = g.time - t0;
  /* driving in curves over open ground */ m.right = true;
  const V = v.position.constructor,
    d = new V(),
    w = new V();
  let n = 0,
    yes = 0,
    worst = 0,
    up = [9, -9],
    k = 0;
  g.input.sim('KeyW', true);
  await nap(2);
  await nap(7, () => {
    k += 0.02;
    c.yaw += Math.sin(k) * 0.006;
    g.input.sim('KeyA', Math.sin(k * 0.7) > 0.4);
    g.input.sim('KeyD', Math.sin(k * 0.7) < -0.4);
    d.subVectors(t.aim, t.cradle.getWorldPosition(w)).normalize();
    const f = new V(0, 0, 1).transformDirection(t.cradle.matrixWorld),
      e = f.angleTo(d);
    n++;
    if (t.ready) yes++;
    worst = Math.max(worst, t.blocked ? 0 : e);
    const u = Math.asin(new V(0, 0, 1).transformDirection(v.root.matrixWorld).y);
    up = [Math.min(up[0], u), Math.max(up[1], u)];
    out.kmh = Math.max(out.kmh ?? 0, v.speed * 3.6);
  });
  for (const q of ['KeyW', 'KeyA', 'KeyD']) g.input.sim(q, false);
  Object.assign(out, { share: yes / n, worst: (worst * 180) / Math.PI, nod: ((up[1] - up[0]) * 180) / Math.PI });
  m.right = false;
  return out;
}, SPOT);
ok(!a.none, 'guns in the free play of Sangar');
ok(a.round < 1.4, 'the barrel comes round to a view behind the car', `${a.round?.toFixed(2)} s`);
ok(
  a.share > 0.85,
  'on target while driving',
  `${Math.round(a.share * 100)} % of the time at up to ${a.kmh?.toFixed(0)} km/h, at most ${a.worst?.toFixed(1)} degrees off, the car nods ${a.nod?.toFixed(0)} degrees`,
);
const f = await p.evaluate(async (s) => {
  const g = window.__game,
    c = g.player.camera,
    m = g.input.mouse,
    out = {};
  await car(...s);
  const v = g.player.vehicle,
    t = g.missions.arms.of(v),
    V = v.position.constructor,
    at = (d) => [v.position.x + Math.sin(v.yaw) * d, v.position.z + Math.cos(v.yaw) * d];
  const look = (q) => {
      const e = new V().subVectors(q, g.camera.position);
      c.yaw = Math.atan2(e.x, e.z);
      c.pitch = Math.atan2(e.y, Math.hypot(e.x, e.z)) + 0.03;
    },
    aim = async (q) => {
      for (let i = 0; i < 12; i++) {
        look(q);
        await nap(0.12);
      }
    };
  const o = g.vehicles.spawn('corolla', { x: at(45)[0], z: at(45)[1], yaw: 0, id: 'mark' });
  await nap(1);
  const q = o.position.clone();
  q.y += 0.8;
  m.right = true;
  await aim(q);
  const h = o.health;
  m.left = true;
  await nap(1.2, () => look(q));
  m.left = false;
  out.hurt = h - o.health;
  out.shots = 600 - t.ammo[0];
  out.hits = t.hits;
  m.left = true;
  await nap(9, () => look(new V(q.x, q.y + 30, q.z)));
  out.hot = t.hot;
  const n = t.ammo[0];
  await nap(0.5);
  out.rests = n - t.ammo[0];
  m.left = false;
  await nap(4);
  out.cool = !t.hot;
  o.remove();
  /* grenades come down where the cross is */ g.input.sim('KeyQ', true);
  await nap(0.1);
  g.input.sim('KeyQ', false);
  out.sel = t.gun.id;
  let end = null;
  const war = (await import('/src/combat/index.ts')).combat(g),
    blast = war.blast;
  war.blast = (p, ...r) => {
    end = p.clone();
    blast.call(war, p, ...r);
  };
  const x = at(60),
    y = new V(x[0], g.world.heightAt(...x), x[1]);
  await aim(y);
  await nap(0.8);
  out.lob = 0;
  let to;
  for (let i = 0; i < 4; i++) {
    end = null;
    await aim(y);
    to = t.aim.clone();
    m.left = true;
    await nap(0.05);
    m.left = false;
    await nap(2.5);
    out.lob = Math.max(out.lob, end ? end.distanceTo(to) : 99);
  }
  war.blast = blast;
  out.far = to.distanceTo(v.position);
  /* who can be hit: only the one who fights */ g.input.sim('KeyQ', true);
  await nap(0.1);
  g.input.sim('KeyQ', false);
  await nap(0.5);
  out.harm = {};
  for (const [model, foe] of [
    ['looter_a', true],
    ['man_a', false],
    ['boy', false],
    ['boy', true],
  ]) {
    const k = model + (foe ? '_foe' : ''),
      n = g.npcs.spawn({ model, x: at(22)[0], z: at(22)[1], id: 'mark_' + k, story: true, health: 100 });
    await nap(0.4);
    n.hostile = foe;
    const p0 = n.health,
      e = () => new V(n.position.x, n.position.y + 1.1, n.position.z);
    m.right = true;
    await aim(e());
    m.left = true;
    await nap(1.2, () => {
      n.hostile = foe && !n.down;
      look(e());
    });
    m.left = false;
    out.harm[k] = p0 - n.health;
    n.remove();
    await nap(0.3);
  }
  /* steep down: the cage is in the way */ c.pitch = -0.9;
  await nap(1.5);
  out.blocked = t.blocked;
  c.pitch = -0.1;
  m.right = false;
  return out;
}, SPOT);
ok(f.hurt > 0 && f.hits > 0, 'bullets hit the car under the cross', `${f.hits} of ${f.shots}`);
ok(f.hot && f.rests === 0 && f.cool, 'a long burst makes the barrel too hot, a rest cools it', JSON.stringify([f.hot, f.rests, f.cool]));
ok(f.sel === 'mk19' && f.lob < 3, 'four grenades land where the cross is', `at most ${f.lob?.toFixed(1)} m off at ${f.far?.toFixed(0)} m`);
ok(f.harm.looter_a_foe > 0, 'an enemy is hurt', JSON.stringify(f.harm));
ok(!f.harm.man_a && !f.harm.boy && !f.harm.boy_foe, 'people out of the fight and children are never hurt');
ok(f.blocked, 'steep down the cage is in the way');
const q = await p.evaluate(async (s) => {
  const g = window.__game,
    P = window.__pad,
    I = g.input,
    out = {};
  await car(...s);
  const v = g.player.vehicle,
    t = g.missions.arms.of(v);
  P.on = true;
  const push = async (i, f, v = 1) => {
    P.set(i, v);
    let r = false;
    await nap(0.25, () => {
      r ||= !!f();
    });
    P.set(i, 0);
    await nap(0.15);
    return r;
  };
  out.shoots = await push(5, () => I.mouse.left);
  out.aims = await push(4, () => I.mouse.right && !I.down('KeyR'));
  const n = t.sel;
  await push(3, () => 0);
  out.swaps = t.sel !== n && g.player.vehicle === v;
  out.gas = await push(7, () => I.trigger.gas > 0.5 && !I.mouse.left);
  out.brake = await push(6, () => I.trigger.brake > 0.5 && !I.mouse.right);
  out.horn = await push(10, () => I.down('KeyH'));
  out.rights = await push(13, () => I.down('KeyR'));
  out.back = await push(1, () => I.down('KeyX'));
  await nap(1);
  await push(2, () => 0);
  await nap(2.5);
  out.leaves = !g.player.vehicle;
  await nap(0.5);
  out.foot = await push(4, () => I.down('KeyQ') && !I.mouse.right);
  out.horn2 = await push(5, () => I.down('KeyH') || I.use === 'gun');
  P.on = false;
  await g.missions.quit();
  g.missions.explore();
  await nap(1.5);
  out.gone = !g.missions.arms.list.length && !I.armed && g.player.camera.mount === 0;
  return out;
}, SPOT);
for (const [k, n] of Object.entries({
  shoots: 'RB shoots',
  aims: 'LB aims',
  swaps: 'Y changes the gun and he stays in the car',
  gas: 'RT drives',
  brake: 'LT brakes',
  horn: 'L3 is the horn',
  rights: 'D-pad down rights the car',
  back: 'B looks back',
  leaves: 'X gets out',
  foot: 'on foot LB is as before',
  horn2: 'on foot RB is as before',
  gone: 'back in the old story the guns are gone',
}))
  ok(q[k], n);
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
await b.close();
process.exit(bad ? 1 : 0);
