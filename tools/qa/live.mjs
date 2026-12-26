// Lists that come and go with a tile (src/world/live.ts): goes to a village far out and back 20 times and counts what is left each time.
//   BLIND=1 node tools/qa/live.mjs [rounds, default 20] ["query", default "qa&t=10"]     with npm run dev running
// At home the lists, the colliders and the meshes of the valley must be the same after every round; ends with 1 if they grow.
import { launch } from './browser.mjs';
const rounds = +(process.argv[2] ?? 20),
  query = process.argv[3] ?? 'qa&t=10',
  b = await launch();
let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => {
    bad++;
    console.log('PAGEERROR ' + e.message);
  });
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?${query}`);
  await p.waitForFunction('window.__ready', null, { timeout: 280000 });
  const far = await p.evaluate(() => {
    const g = window.__game,
      w = g.world,
      P = g.player.position;
    let best = null;
    for (const t of w.light.tiles.values()) {
      const x = -2048 + 1024 * t.i + 512,
        z = -2048 + 1024 * t.k + 512,
        n = t.houses.length / 7;
      if (Math.hypot(x - P.x, z - P.z) > 4500 && (!best || n > best.n)) best = { x, z, n, i: t.i, k: t.k };
    }
    return { home: { x: P.x, z: P.z }, best };
  });
  if (!far.best) throw new Error('no tile far enough from the start');
  console.log(`home ${Math.round(far.home.x)}, ${Math.round(far.home.z)}; far tile ${far.best.i}_${far.best.k} with ${far.best.n} houses`);
  const go = (s) =>
    p.evaluate(async ({ x, z }) => {
      const g = window.__game,
        V = window.__valley;
      g.player.teleport(x, z);
      for (let n = 0, calm = 0; n < 1200 && calm < 20; n++) {
        await new Promise((r) => setTimeout(r, 50));
        calm = V.busy ? 0 : calm + 1;
      }
      let meshes = 0;
      g.scene.getObjectByName('villages')?.traverse((o) => {
        if (o.isMesh) meshes++;
      });
      const L = g.world.live.count;
      return { ...L, flues: g.world.flues.size, colliders: g.physics.world.colliders.len(), meshes, geo: g.engine.renderer.info.memory.geometries };
    }, s);
  let first = null,
    out = null;
  for (let r = 1; r <= rounds; r++) {
    out = await go(far.best);
    const home = await go(far.home);
    if (r === 1) {
      first = home;
      console.log('far  ', JSON.stringify(out));
      console.log('home ', JSON.stringify(home));
      if (!(out.tiles > home.tiles)) console.log('note: the far village brought no list of its own');
    }
    for (const k of ['tiles', 'doors', 'shops', 'halls', 'seats', 'flues'])
      if ((home[k] ?? 0) !== (first[k] ?? 0)) {
        bad++;
        console.log(`WRONG round ${r}: ${k} ${first[k]} -> ${home[k]}`);
      }
    for (const k of ['colliders', 'meshes'])
      if (home[k] > first[k] * 1.02 + 4) {
        bad++;
        console.log(`WRONG round ${r}: ${k} grew, ${first[k]} -> ${home[k]}`);
      }
  }
  console.log(`after ${rounds} rounds at home: ${JSON.stringify(await go(far.home))}`);
  console.log(bad ? `${bad} things wrong` : 'OK: nothing is left behind');
} catch (e) {
  bad++;
  console.log('FAILED ' + e.message);
} finally {
  await b.close();
}
process.exit(bad ? 1 : 0);
