// Who and what stands, walks and lies around: people by what they do, animals by what put them there. Counts within 95 m, and how many of them he sees. --shots: what he sees, and the same place from above.
// Usage: BLIND=1 FAST=4 LONG=20 node tools/qa/crowd.mjs <outdir> [day,night: names or parts of names] [--shots] [--hours 10,17] [--city kabul] (needs the dev server; NIGHT and DAY below are the places)
import { mkdirSync, writeFileSync } from 'fs';
import { launch } from './browser.mjs';
const args = process.argv.slice(2),
  opt = (k) => {
    const i = args.indexOf(k);
    return i < 0 ? '' : args.splice(i, 2)[1];
  },
  shots = args.includes('--shots') && !!args.splice(args.indexOf('--shots'), 1),
  city = opt('--city'),
  hours = (opt('--hours') || '10').split(',').map(Number),
  [out = 'work/crowd', want = ''] = args,
  ask = (n) => !want || want.split(',').some((w) => n.includes(w));
mkdirSync(out, { recursive: true });
/** name, x, z, turn */
const CITY = {
  kabul: [
    ['maiwand', 4300, 1142, 1.4],
    ['mandawi road', 4202.7, 919, -0.87],
    ['mandawi lanes', 4165.9, 895.8, -2.44],
    ['mandawi middle', 4158.5, 887, -2.44],
    ['mandawi bazaar', 4140, 699, -2.45],
    ['shahr-e naw', 3300, -1150, 0],
    ['kote sangi', -1328, 1560, 3.1],
    ['hill', 2900, 900, 0],
    ['planned lanes', -800, 700, 0],
  ],
};
const DAY = CITY[city] ?? [
  ['day bazaar', 300, -238, 1.6],
  ['day bazaar east', 720, -262, 1.6],
  ['day west bridge', -185, -112, 2.2],
  ['day behind the shops', -196, -95, -0.8],
  ['day town lane', -64, -139, 3.1],
  ['day side street', 330, -80, 0],
  ['day new town', 502, 199, 0.8],
  ['day village', 300, 300, 3.1],
  ['day pasture', 0, 0, 0],
  ['day home', -643, -578, 0.6],
  ['day cliff road', -330, -600, -1.6],
  ['day gholghola', 736, 745, 0.6],
];
/** name, step of the mission, x, z, turn, seconds */
const NIGHT = [
  ['night yard', 0, 0, 0, 0, 4],
  ['night fields', 0, -590, -455, 0.8, 8],
  ['night main road', 1, -362, -196, 1, 4],
  ['night river', 2, -246.5, -129.5, 0.2, 5],
  ['night bazaar', 3, -186, -110, 2.2, 5],
  ['night behind the shops', 3, -196, -95, -0.8, 3],
  ['night kaka', 3, -150, -133, 2.2, 7],
  ['night lane', 4, -53, -187.5, 0.4, 6],
  ['night door', 5, 0, 0, 0, 6],
];
const COUNT = () => {
  const g = window.__game,
    w = g.world,
    P = g.player.position,
    Z = g.zoo,
    A = g.npcs.ambient,
    c = g.camera,
    list = [];
  c.updateMatrixWorld();
  const V = P.constructor,
    seen = (x, y, z) => {
      const v = new V(x, y + 0.7, z).project(c);
      if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || v.z > 1) return false;
      const o = c.position.clone(),
        q = new V(x, y + 0.7, z).sub(o),
        l = q.length();
      return !g.physics.raycast(o, q.divideScalar(l), l - 1, 3);
    },
    add = (from, kind, x, y, z, show = true) => {
      const d = Math.hypot(x - P.x, z - P.z);
      if (d > 95 || !show) return;
      const r = w.nearestRoad(x, z, 20);
      list.push({ from, kind, x: +x.toFixed(1), z: +z.toFixed(1), d: Math.round(d), road: r ? +(r.dist - r.road.w / 2).toFixed(1) : null, urb: +w.urbanAt(x, z).toFixed(2), field: +w.fieldAt(x, z).toFixed(2), seen: seen(x, y, z) });
    };
  for (const p of g.npcs.list) {
    if (p.gone) continue;
    const s = A.souls.find((q) => q.p === p),
      q = p.position;
    add(s ? 'street' : 'story', s ? s.job : p.id.replace(/\d+$/, '') || p.name, q.x, q.y, q.z);
  }
  const b = (from, h) => add(from, h.b.kind, h.b.x, h.b.y, h.b.z, h.b.show !== false);
  for (const h of Z.tied) b('yard', h);
  for (const f of Z.flocks) {
    f.heads.forEach((h) => b('flock', h));
    if (f.dog) b('flock', f.dog);
  }
  for (const t of Z.trains) t.list.forEach((h) => b('train', h));
  if (Z.team) [Z.team.a, Z.team.b].forEach((h) => b('threshing', h));
  for (const m of [Z.wild.fox, ...Z.wild.rams, ...Z.wild.pikas]) if (m) b('wild', m);
  for (const o of Z.fowl.list) add('fowl', o.k, o.x, o.y, o.z);
  for (const o of Z.small.list) add('birds', o.k, o.x, o.y, o.z);
  for (const a of A.animals ?? []) add('loose', a.a.kind, a.a.pos.x, a.a.pos.y, a.a.pos.z);
  for (const f of A.flocks ?? []) for (const a of f.list) add('loose herd', a.kind, a.pos.x, a.pos.y, a.pos.z);
  const own = new Set(A.souls.map((s) => s.b)),
    shops = (A.folk.fronts?.list ?? []).filter((f) => Math.hypot(f.u.x - P.x, f.u.z - P.z) < 62),
    walks = A.souls.filter((s) => /walk|carry/.test(s.job)),
    kinds = {};
  for (const c of g.vehicles.list) if (Math.hypot(c.position.x - P.x, c.position.z - P.z) < 285) kinds[(c.parked ? 'parked ' : '') + (c.look ?? c.kind)] = (kinds[(c.parked ? 'parked ' : '') + (c.look ?? c.kind)] ?? 0) + 1;
  const more = {
    want: A.want,
    'walkers on tar': `${walks.filter((s) => w.tarAt(s.p.position.x, s.p.position.z) >= 0).length} of ${walks.length}`,
    'in houses': A.souls.filter((s) => s.b < 0 && !s.steps && g.npcs.nav.inBuilding(s.p.position.x, s.p.position.z, 0)).length,
    stuck: A.souls.filter((s) => s.p.stuck > 2).length,
    'shops near': shops.length,
    open: shops.filter((f) => A.folk.fronts.open(f)).length,
    'with keeper': shops.filter((f) => own.has(1e5 + f.id)).length,
    doors: A.folk.doors.list.length,
    vehicles: kinds,
  };
  return { more, hour: +g.sky.time.toFixed(2), at: [Math.round(P.x), Math.round(P.z)], step: g.missions.run?.step ?? null, free: !!g.missions.free?.active, list };
};
const T0 = Date.now(),
  b = await launch(),
  all = {};
let bad = 0,
  warm = false;
const open = async (q) => {
  const t0 = Date.now(),
    p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => {
    bad++;
    console.log('PAGEERROR', e.message);
  });
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?${q}`, { timeout: 60000 });
  await p.waitForFunction('window.__ready', null, { timeout: 280000 });
  console.log(`loaded in ${Math.round((Date.now() - t0) / 1000)} s`);
  return p;
};
const note = async (p, name) => {
  const r = await p.evaluate(COUNT);
  all[name] = r;
  const by = {},
    isMan = (o) => o.from === 'street' || o.from === 'story';
  for (const o of r.list) {
    const k = `${o.from} ${o.kind}`,
      e = (by[k] ??= [0, 0]);
    e[0]++;
    e[1] += +o.seen;
  }
  const sum = (f) => `${r.list.filter(f).length} (${r.list.filter((o) => f(o) && o.seen).length} seen)`;
  console.log(`\n${name}  (${Math.round((Date.now() - T0) / 1000)} s)  hour ${r.hour}  at ${r.at}  step ${r.step}\n  people ${sum((o) => isMan(o) && o.kind !== 'inside')}   animals ${sum((o) => !isMan(o) && o.from !== 'birds')}   birds ${sum((o) => o.from === 'birds')}`);
  console.log('  ' + Object.entries(by).map(([k, [n, s]]) => `${k} ${n}/${s}`).join(', '));
  if (city) console.log('  ' + JSON.stringify(r.more));
  if (!shots) return;
  const take = async (n) => {
    await p.evaluate(() => window.__look?.());
    await p.screenshot({ path: `${out}/${n.replaceAll(' ', '_')}.jpg`, type: 'jpeg', quality: 88, timeout: 200000 });
  };
  /* the first pictures of a page have no houses: their looks are still being prepared */ for (let i = warm ? 1 : 10; i > 0; i--) {
    await take(name);
    await p.waitForTimeout(400);
  }
  warm = true;
  await take(name);
  await p.evaluate(() => {
    const g = window.__game,
      P = g.player,
      y = P.camera.yaw,
      p = P.position;
    P.camera.mode = 'free';
    g.camera.position.set(p.x - Math.sin(y) * 26, p.y + 17, p.z - Math.cos(y) * 26);
    g.camera.lookAt(p.x + Math.sin(y) * 16, p.y, p.z + Math.cos(y) * 16);
  });
  await take(name + ' above');
  await p.evaluate(() => {
    window.__game.player.camera.mode = 'follow';
  });
};
try {
  const p = await open('qa&quality=medium' + (city ? '&city=' + city : '')),
    go = (x, z, yaw, h) =>
      p.evaluate(
        ([x, z, yaw, h]) => {
          const g = window.__game;
          if (h !== null) {
            g.sky.set(h);
            g.sky.setWeather?.('clear', 0);
          }
          g.player.teleport(x, z, yaw);
          g.player.camera.yaw = yaw;
        },
        [x, z, yaw, h],
      );
  for (const h of hours)
    for (const [name, x, z, yaw] of DAY.filter((d) => ask(d[0]))) {
      if (name === 'day pasture') {
        const q = await p.evaluate(() => window.__game.zoo.flocks.map((f) => f.path.at(-1)));
        console.log(`\n${q.length} flocks, on pasture at ${q.map((v) => `${Math.round(v.x)},${Math.round(v.z)}`).join('  ')}`);
        if (!q.length) continue;
        await go(q[0].x, q[0].z + 45, Math.PI, h);
      } else await go(x, z, yaw, h);
      if (city) {
        await p.waitForTimeout(4000);
        await p.waitForFunction('!window.__valley?.busy', null, { timeout: 90000 }).catch(() => console.log(name, 'tiles still loading'));
      }
      await p.waitForTimeout(12000);
      await note(p, hours.length > 1 ? `${name} ${h}` : name);
    }
  for (const [name, step, x, z, yaw, secs] of city ? [] : NIGHT.filter((d) => ask(d[0]))) {
    await p.evaluate((n) => void window.__game.missions.start('s01_night', n), step);
    await p.waitForTimeout(5000);
    if (x) await go(x, z, yaw, null);
    await p.waitForTimeout(secs * 1000);
    await note(p, name);
  }
  writeFileSync(`${out}/crowd.json`, JSON.stringify(all));
} finally {
  await b.close();
}
process.exit(bad ? 1 : 0);
