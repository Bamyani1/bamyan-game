// Who hears a shot or a blast gets away: people, children, animals, drivers; soldiers and people far off do not care, nobody is hurt. Usage: BLIND=1 FAST=4 URL_BASE=http://localhost:PORT node tools/qa/fear.mjs [people|cars|beasts]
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
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5311'}/?qa&quality=low&t=10&fulltraffic`);
await p.waitForFunction('window.__ready', null, { timeout: 280000 });
await p.evaluate(async () => {
  const g = window.__game;
  window.nap = (s, each) => {
    const t = g.time + s;
    return new Promise((r) => {
      const f = () => {
        each?.();
        g.time >= t ? r() : setTimeout(f, 10);
      };
      f();
    });
  };
  window.war = (await import('/src/combat/index.ts')).combat(g);
  window.chase = await import('/src/world/animals/chase.ts');
  g.missions.exploreTale();
  await nap(2);
});
const only = process.argv[2],
  part = (n) => !only || only === n;
const people =
  part('people') &&
  (await p.evaluate(async () => {
    const g = window.__game,
      x0 = -690,
      z0 = -583;
    g.player.teleport(x0, z0, 1.75);
    await nap(3);
    const V = g.player.position.constructor,
      at = (d, a) => ({ x: x0 + Math.sin(a) * d, z: z0 + Math.cos(a) * d }),
      who = {};
    const put = (id, model, d, a, story) => {
      const q = at(d, a),
        n = g.npcs.spawn({ model, id, ...q, story });
      n.ambient = !story;
      who[id] = n;
    };
    put('man', 'man_a', 12, 1.2);
    put('woman', 'woman_a', 16, 1.6);
    put('child', 'boy', 14, 2);
    put('old', 'elder_man', 11, 2.4);
    put('far', 'man_b', 140, 1.75);
    put('told', 'man_c', 10, 0.8, true);
    put('guard', 'looter_a', 13, 2.8, true);
    who.guard.foe = true;
    await nap(1.5);
    const from = new V(x0, g.world.heightAt(x0, z0) + 1.4, z0),
      dir = new V(0, 0, -1),
      h0 = {},
      p0 = {},
      low = {};
    for (const k in who) {
      h0[k] = who[k].health;
      p0[k] = who[k].position.clone();
    }
    war.flash(from, dir, { loud: 155 }, war.me);
    await nap(9, () => {
      for (const k in who) low[k] = Math.max(low[k] ?? 0, who[k].rig?.crouch ?? 0);
    });
    const out = {};
    for (const k in who) out[k] = { went: +who[k].position.distanceTo(p0[k]).toFixed(1), low: +(low[k] ?? 0).toFixed(2), hurt: h0[k] - who[k].health };
    for (const k in who) who[k].remove();
    return out;
  }));
if (people) {
  for (const k of ['man', 'woman', 'child', 'old']) ok(people[k].went > 9, `${k} runs away`, people[k]);
  ok(people.old.low > 0.8, 'the old man ducks first');
  ok(people.child.low < 0.1, 'the child runs at once');
  ok(people.told.low > 0.8 && people.told.went < 1, 'somebody of the story ducks at his place', people.told);
  ok(people.guard.went < 1.5 && people.guard.low < 0.1, 'a guard stands', people.guard);
  ok(people.far.went < 9, 'far away life goes on', people.far);
  ok(
    Object.values(people).every((q) => q.hurt === 0),
    'nobody is hurt',
  );
}
const blast =
  part('people') &&
  (await p.evaluate(async () => {
    const g = window.__game,
      P = g.player.position,
      V = P.constructor,
      q = new V(P.x + 25, 0, P.z);
    q.y = g.world.heightAt(q.x, q.z) + 0.1;
    const n = g.npcs.spawn({ model: 'boy', x: q.x + 4, z: q.z, id: 'kid' });
    n.ambient = true;
    await nap(1);
    const h = n.health,
      a = n.position.clone();
    war.blast(q, 6.5, 120, war.me);
    await nap(6);
    const r = { hurt: h - n.health, went: n.position.distanceTo(a) };
    n.remove();
    return r;
  }));
if (blast) ok(blast.hurt === 0 && blast.went > 9, 'a child beside a blast is unhurt and runs', blast);
const cars =
  part('cars') &&
  (await p.evaluate(async () => {
    /* no cars drive in the occupied town */ const g = window.__game,
      V = g.player.position.constructor,
      out = [],
      seen = new Set(),
      P = g.player.position;
    await g.missions.quit();
    g.missions.explore();
    await nap(1);
    g.player.teleport(-350, -330, 0);
    await nap(5);
    for (let i = 0; i < 24 && out.length < 5; i++) {
      const v = g.vehicles.list
        .filter((c) => c.brain?.mode === 'traffic' && !c.dead && c.speed > 4 && !seen.has(c.id))
        .sort((a, b) => a.position.distanceTo(P) - b.position.distanceTo(P))[0];
      if (!v) {
        await nap(1.5);
        continue;
      }
      seen.add(v.id);
      g.player.teleport(v.position.x - v.fwd.x * 14 + v.left.x * 9, v.position.z - v.fwd.z * 14 + v.left.z * 9, 0);
      await nap(1.2);
      if (!g.vehicles.list.includes(v) || v.kin || v.speed < 2.5) continue;
      const o = [0, 0, 0, 0, 0, 0];
      v.brain.path.at(v.brain.s + 32, o, 0);
      const s = new V(o[0], g.world.heightAt(o[0], o[1]) + 1, o[1]),
        d0 = v.position.distanceTo(s),
        y0 = v.yaw;
      let near = d0,
        slow = 99;
      for (let k = 0; k < 6; k++) {
        war.flash(s, new V(0, 1, 0), { loud: 155 }, null);
        await nap(1.4, () => {
          near = Math.min(near, v.position.distanceTo(s));
          slow = Math.min(slow, Math.abs(v.speed));
        });
      }
      out.push({
        kind: v.look ?? v.kind,
        d0: +d0.toFixed(0),
        near: +near.toFixed(0),
        end: +v.position.distanceTo(s).toFixed(0),
        slow: +slow.toFixed(1),
        turned: +Math.abs(Math.atan2(Math.sin(v.yaw - y0), Math.cos(v.yaw - y0))).toFixed(1),
        health: v.health / v.maxHealth,
      });
    }
    return out;
  }));
if (cars) {
  ok(cars.length >= 3 && cars.every((c) => c.slow < 1 || c.end > c.d0) && cars.every((c) => c.near > 8), 'drivers stop or get away', cars);
  console.log(`     ${cars.filter((c) => c.turned > 2).length} of ${cars.length} turned round`);
}
const beasts =
  part('beasts') &&
  (await p.evaluate(async () => {
    const g = window.__game,
      V = g.player.position.constructor,
      Z = g.zoo,
      P = g.player.position;
    let l = [];
    /* a farm with beasts or hens beside it */ for (const [x, z] of [
      [-690, -583],
      [300, 300],
      [-600, 200],
      [900, 100],
      [500, 700],
      [100, 900],
      [-900, -500],
    ]) {
      g.player.teleport(x, z, 1.75);
      await nap(4);
      const t = [...Z.fowl.list.filter((o) => o.k !== 'chick'), ...Z.tied.filter((h) => !h.o).map((h) => h.b)].find(
        (o) => Math.hypot(o.x - P.x, o.z - P.z) < 95,
      );
      if (!t) continue;
      g.player.teleport(t.x + 9, t.z, 0);
      await nap(3);
      l = [...Z.fowl.list.filter((o) => o.k !== 'chick'), ...Z.tied.filter((h) => !h.o).map((h) => h.b)].filter((o) => Math.hypot(o.x - P.x, o.z - P.z) < 25);
      if (l.length) break;
    }
    const at = l.map((o) => [o.x, o.z]),
      s = P.clone();
    s.y += 1.4;
    const went = l.map(() => 0);
    for (let i = 0; i < 4; i++) {
      war.flash(s, new V(0, 1, 0), { loud: 155 }, war.me);
      await nap(0.6);
      l.forEach((o, k) => {
        went[k] = Math.max(went[k], +Math.hypot(o.x - at[k][0], o.z - at[k][1]).toFixed(1));
      });
    }
    return { n: l.length, kinds: [...new Set(l.map((o) => o.k ?? o.kind))], went };
  }));
if (beasts) ok(beasts.n > 0 && beasts.went.filter((d) => d > 0.5).length >= beasts.n * 0.7, 'animals run', beasts);
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
await b.close();
process.exit(bad ? 1 : 0);
