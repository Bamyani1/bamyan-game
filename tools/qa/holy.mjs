// Nobody fights on holy ground (src/city/holy.ts): at each mosque, shrine and grave the hero puts his gun away and can't shoot, throw or strike, and shots, bursts, blows and enemies do nothing in there. Each harm is tried outside first, so that one that harms nobody is noticed.
// Usage: BLIND=1 FAST=4 DARK=1 URL_BASE=http://localhost:PORT node tools/qa/holy.mjs [kabul|bamyan] [first words of ids: khishti,sakhi] [--shots dir]
import fs from 'fs';
import { launch } from './browser.mjs';
process.env.BLIND ??= '1';
const at = process.argv.indexOf('--shots'),
  out = at > 0 ? process.argv.splice(at, 2)[1] : '',
  [, , city = 'kabul', only = ''] = process.argv;
let bad = 0;
const ok = (c, n, v = '') => {
  console.log(c ? 'PASS' : 'FAIL', n, typeof v === 'string' ? v : JSON.stringify(v));
  if (!c) bad++;
};
if (city === 'kabul') {
  /* a new sight that calls itself holy must stand in the list */ const dir = 'src/city/kabul/landmarks',
    list = /HOLY = \[(.*?)\]/s.exec(fs.readFileSync('src/city/kabul/byhand.ts', 'utf8'))[1];
  for (const n of fs.readdirSync(dir)) {
    const says = /mosque|shrine|tomb|grave|holy|prayer/i.test(['index.ts', 'plan.ts'].map((f) => (fs.existsSync(`${dir}/${n}/${f}`) ? fs.readFileSync(`${dir}/${n}/${f}`, 'utf8') : '')).join());
    ok(!says || list.includes(`'${n}'`), `${n}: ${says ? 'holy, and in the list' : 'no holy place'}`);
  }
}
const b = await launch(),
  p = await b.newPage({ viewport: { width: 960, height: 540 } });
p.on('pageerror', (e) => ok(false, 'page error', e.message));
await p.routeWebSocket(/.*/, () => {});
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&quality=low&t=10${city === 'bamyan' ? '' : '&city=' + city}`);
await p.waitForFunction('window.__ready', null, { timeout: 280000 });
const places = await p.evaluate(async (city) => {
  const g = window.__game,
    P = g.player;
  window.nap = (s, each) => {
    const t = g.time + s;
    return new Promise((r) => {
      const f = () => {
        each?.();
        g.time >= t ? r() : requestAnimationFrame(f);
      };
      f();
    });
  };
  const [{ combat }, { soldier }, H, { here }] = await Promise.all(['/src/combat/index.ts', '/src/combat/soldier.ts', '/src/city/holy.ts', '/src/city/index.ts'].map((f) => import(f)));
  Object.assign(window, { war: combat(g), soldier, holy: (x, z) => H.holy(g, { x, z }) });
  if (city === 'bamyan') g.missions.explore();
  await nap(1);
  g.npcs.setAmbient(0);
  g.vehicles.setTraffic(0);
  window.put = async (x, z, foe = true) => {
    const n = g.npcs.spawn({ model: 'man_a', look: 1, x, z, id: 'qa_man' + Math.random() });
    for (let i = 0; i < 200 && !n.rig; i++) await nap(0.05);
    if (foe) n.setHostile(true, { damage: 5 });
    return n;
  };
  window.dir = (a, b) => b.clone().sub(a).normalize();
  if (city === 'bamyan') return [...g.world.buildings.filter((q) => q.k === 'mosque').map((q, i) => ['mosque ' + i, q.p]), ['yakhsoz', [-569, -585]]];
  return here.holy.map((k) => [k, here.byhand.filter((o) => o.id.split(/[ _]/)[0] === k && o.walk).sort((a, b) => b.p.length - a.p.length)[0]?.p]);
}, city);
let done = 0;
for (const [name, line] of places) {
  if (only && !only.split(',').some((q) => name.startsWith(q))) continue;
  if (!line) {
    console.log('    ', name, 'is not built yet');
    continue;
  }
  const whole = !done++;
  const r = await p.evaluate(
    async ([line, whole]) => {
      const g = window.__game,
        P = g.player,
        w = window.war,
        G = w.guns,
        M = g.input.mouse,
        V = P.position.constructor,
        r = {},
        X = line.filter((_, i) => !(i & 1)),
        Z = line.filter((_, i) => i & 1),
        mid = [(Math.min(...X) + Math.max(...X)) / 2, (Math.min(...Z) + Math.max(...Z)) / 2];
      G.clear();
      P.teleport(...mid, 0);
      await nap(3);
      for (let i = 0; i < 90 && !g.world.known(...mid); i++) await nap(1);
      /* two spots with free ground, 9 m apart, one on each side of the edge */
      const free = (x, z) => {
        const y = g.world.floorAt(x, z);
        return ![0, 1, 2, 3].some((k) => g.physics.raycast(new V(x, y + 1, z), new V(Math.sin(k * 1.571), 0, Math.cos(k * 1.571)), 1.2)) && !g.physics.raycast(new V(x, y + 1, z), new V(0, 1, 0), 3) && Math.abs(g.physics.groundY(x, z, y + 1) - y) < 0.3;
      };
      let spot = null;
      for (let q = 0; q < line.length && !spot; q += 2)
        for (let t = 0; t < 1 && !spot; t += 0.1) {
          const n = line.length > 2 ? (q + 2) % line.length : 0,
            a = line[q] + (line[n] - line[q]) * t,
            c = line[q + 1] + (line[n + 1] - line[q + 1]) * t;
          for (let k = 0; k < 16 && !spot; k++) {
            const s = Math.sin(k * 0.3927),
              o = Math.cos(k * 0.3927);
            for (const e of line.length > 2 && !g.world.buildings.some((B) => B.p === line) ? [0] : [0, 5, 22]) {
              const i = [a + s * (e - 5), c + o * (e - 5)],
                u = [a + s * (e + 5), c + o * (e + 5)];
              if (spot || !holy(...i) || holy(...u) || !free(...i) || !free(...u)) continue;
              const y = g.world.floorAt(...i) + 1.4,
                f = new V(u[0], g.world.floorAt(...u) + 1.4, u[1]),
                to = new V(i[0], y, i[1]);
              if (!g.physics.raycast(f, dir(f, to), 9.6)) spot = { i, u };
            }
          }
        }
      if (!spot) return { none: true, mid, holy: holy(...mid) };
      const { i, u } = spot,
        go = async (q, to) => {
          const yaw = Math.atan2(to[0] - q[0], to[1] - q[1]);
          P.teleport(...q, yaw);
          P.camera.yaw = yaw;
          P.camera.pitch = 0;
          await nap(0.6);
        },
        gun = () => G.own[0],
        tap = async () => {
          for (let k = 0; k < 4; k++) {
            M.leftHit = M.left = true;
            await nap(0.3);
            M.left = false;
          }
        };
      r.spot = spot;
      // fists
      const fists = async () => {
        let n = 0;
        M.leftHit = true;
        await nap(0.5, () => (n ||= +P.striking));
        await nap(0.6);
        return n;
      };
      await go(u, i);
      r.fistsOut = await fists();
      await go(i, u);
      r.fistsIn = await fists();
      // his gun and his grenades
      await go(u, i);
      await G.give('ak', { spare: 90 });
      G.frag.most = G.frag.count = 3;
      G.draw(gun());
      await nap(1.4);
      let was = gun().rounds;
      await tap();
      r.shotsOut = was - gun().rounds;
      r.outOut = G.out;
      await go(i, u);
      await nap(1);
      const said = g.ui.talk.past.map((l) => l.text ?? l[1] ?? JSON.stringify(l));
      r.line = said.some((t) => /holy ground/.test(t));
      was = gun().rounds;
      await tap();
      r.shotsIn = was - gun().rounds;
      r.outIn = G.out;
      g.input.sim('Digit3', true);
      await nap(0.5);
      r.eggIn = G.frag.busy;
      g.input.sim('Digit3', false);
      await nap(1);
      r.eggsIn = 3 - G.frag.count;
      // harm to somebody there, from outside
      P.teleport(u[0], u[1] + 0.01, 0);
      const HARMS = {
        shot: (n, q) => {
          const o = q.clone().setY(q.y + 1.3);
          for (let k = 0; k < 3; k++) w.shoot({ gun: { damage: 60, range: 80, speed: 400 }, from: o, dir: dir(o, n.position.clone().setY(n.position.y + 1.1)), by: w.me });
        },
        blast: (n, q) => w.blast(q.clone().lerp(n.position, 0.35).setY(q.y + 0.5), 9, 200, w.me),
        blow: (n, q) => n.struck(26, q, true, true, 1),
        hit: (n, q) => n.hit(60, q),
        fall: (n, q) => n.fall(q, 3, true),
      };
      r.harm = {};
      for (const k in HARMS)
        for (const [where, a, c] of [['out', u, [u[0] * 2 - i[0], u[1] * 2 - i[1]]], ['in', i, u]]) {
          P.teleport(c[0], c[1], 0);
          const n = await put(...a),
            hp = n.health,
            q = new V(c[0], g.world.floorAt(...c), c[1]);
          let down = false;
          HARMS[k](n, q);
          await nap(0.8, () => (down ||= n.down || n.floored));
          r.harm[`${k} ${where}`] = [Math.round(hp - n.health), down];
          n.remove();
        }
      // marks on what stands there
      const mark = (from, to) => {
        const n = w.fx.hole;
        w.shoot({ gun: { damage: 1, range: 60, speed: 400 }, from, dir: dir(from, to), by: w.me });
        return w.fx.hole - n;
      };
      r.marksOut = mark(new V(u[0], g.world.floorAt(...u) + 1.5, u[1]), new V(u[0] + 0.1, g.world.floorAt(...u) - 1, u[1]));
      r.marksIn = mark(new V(i[0], g.world.floorAt(...i) + 1.5, i[1]), new V(i[0] + 0.1, g.world.floorAt(...i) - 1, i[1]));
      // a grenade that rolls in does not burst
      let bursts = 0;
      const off = g.on('combat:blast', () => bursts++);
      for (const q of [i, u]) w.lob({ from: new V(q[0], g.world.floorAt(...q) + 1, q[1]), vel: new V(), by: null, fuse: 0.5, damage: 0, radius: 6 });
      await nap(1);
      off?.();
      r.bursts = bursts;
      if (whole) {
        // men who are after him: with fists, then with guns
        const wait = async (q, f, secs) => {
          await go(q, f);
          P.health = P.maxHealth;
          let least = 1e9;
          await nap(secs, () => {
            least = Math.min(least, P.health);
            if (P.health < 40) P.health = P.maxHealth;
          });
          return Math.round(P.maxHealth - least);
        };
        G.clear();
        let n = await put(...u);
        r.boxerIn = await wait(i, u, 7);
        r.boxerOut = await wait([u[0] + (u[0] - i[0]) * 0.3, u[1] + (u[1] - i[1]) * 0.3], u, 9);
        n.remove();
        n = await put(...i, false);
        let s = soldier(g, n, { side: 'them', gun: 'ak', spare: 300, grenades: 0 });
        await nap(0.3);
        r.placed = holy(s.position.x, s.position.z);
        s.remove();
        n.remove();
        n = await put(u[0] + (u[0] - i[0]) * 0.6, u[1] + (u[1] - i[1]) * 0.6, false);
        s = soldier(g, n, { side: 'them', gun: 'ak', spare: 300, grenades: 1 });
        const M2 = (await import('/src/combat/mind/index.ts')).minds(g);
        let shots = 0,
          deep = false;
        const o2 = g.on('combat:shot', ({ by }) => (shots += +(by === s)));
        await go(i, u);
        M2.alarm();
        await nap(10, () => (deep ||= holy(s.position.x, s.position.z)));
        r.soldierIn = shots;
        r.soldierWent = deep;
        P.health = P.maxHealth;
        shots = 0;
        await go(u, i);
        M2.alarm();
        await nap(9, () => (P.health = P.maxHealth));
        r.soldierOut = shots;
        o2?.();
        s.remove();
        n.remove();
      }
      w.clear();
      return r;
    },
    [line, whole],
  );
  if (r.none) {
    ok(false, `${name}: no free spot at its edge`, r);
    continue;
  }
  ok(r.fistsOut && !r.fistsIn, `${name}: no fists`, [r.fistsOut, r.fistsIn]);
  ok(r.outOut && !r.outIn && r.line, `${name}: he puts the gun away and says why`, [r.outOut, r.outIn, r.line]);
  ok(r.shotsOut > 0 && !r.shotsIn, `${name}: he can't shoot`, [r.shotsOut, r.shotsIn]);
  ok(!r.eggIn && !r.eggsIn, `${name}: he throws no grenade`);
  for (const k of ['shot', 'blast', 'blow', 'hit', 'fall']) ok((r.harm[k + ' out'][0] > 0 || r.harm[k + ' out'][1]) && !r.harm[k + ' in'][0] && !r.harm[k + ' in'][1], `${name}: ${k} harms nobody`, [r.harm[k + ' out'], r.harm[k + ' in']]);
  ok(!r.marksIn, `${name}: no bullet marks`, [r.marksOut, r.marksIn]);
  ok(r.bursts === 1, `${name}: a grenade in there does not burst`, String(r.bursts));
  if (whole) {
    ok(!r.boxerIn && r.boxerOut > 0, `${name}: a man with bare fists lets go of him`, [r.boxerOut, r.boxerIn]);
    ok(!r.placed, `${name}: an enemy put there stands outside`);
    ok(!r.soldierIn && !r.soldierWent && r.soldierOut > 0, `${name}: a soldier neither shoots nor follows`, [r.soldierOut, r.soldierIn, r.soldierWent]);
  }
  if (out) {
    /* he has it in his hands outside, walks in, and hangs it on his back */ fs.mkdirSync(out, { recursive: true });
    await p.evaluate(async ({ i, u }) => {
      const P = __game.player,
        yaw = Math.atan2(i[0] - u[0], i[1] - u[1]);
      __game.npcs.setAmbient(1);
      P.teleport(...u, yaw);
      P.camera.yaw = yaw;
      await war.guns.give('ak', { spare: 90 });
      await nap(2);
    }, r.spot);
    const pic = async (n) => {
      await p.evaluate(() => window.__look?.());
      await p.screenshot({ path: `${out}/${name}-${n}.png`, timeout: 120000 });
    };
    await pic('outside');
    await p.evaluate(async () => {
      __game.input.sim('KeyW', true);
      await nap(3, () => holy(__game.player.position.x, __game.player.position.z) && __game.input.sim('KeyW', false));
      __game.input.sim('KeyW', false);
      await nap(0.6);
    });
    await pic('inside');
    await p.evaluate(() => war.clear());
  }
}
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
await b.close();
process.exit(bad ? 1 : 0);
