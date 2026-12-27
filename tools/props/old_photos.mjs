// The old pictures of free play (src/game/life/old.list.ts): taken in the game from the place where each photographer stood, with the statues in their niches, people of that time and no cars.
// npm run dev, then: node tools/props/old_photos.mjs [id ...|cards]   Writes public/assets/old/<id>.webp and the small sheet cards.webp for the board in the bazaar.
// Quicker on GitHub's Macs: npm run cloud -- --mac <branch> "../props/old_photos.mjs --out out" --to public/assets/old
import fs from 'fs';
import { launch } from '../qa/browser.mjs';
const args = process.argv.slice(2),
  k = args.indexOf('--out'),
  out = k < 0 ? 'public/assets/old' : args.splice(k, 2)[1],
  want = args,
  /* who stood before the lens: model, look, metres ahead, metres to the right, turned from the camera */ WHO = {
    shahmama: [['elder_man', 3, 11, 1.6, 0.2], ['boy', 1, 11.4, 2.5, -0.2]],
    salsal: [['man_b', 4, 15, -2.4, 0.3], ['man_c', 2, 15.6, -1.5, -0.2], ['elder_man', 6, 14.8, -0.6, 0]],
    river: [['boy', 2, 11, 1.2, 0.3], ['man_b', 7, 11.6, 0.3, -0.1]],
    gholghola: [['man_a', 5, 16, -1.9, 0.2], ['boy', 3, 16.2, -1, 0]],
    foladi: [['woman_c', 4, 12, 1.4, 0.2], ['boy', 4, 12.2, 2.1, -0.1]],
  };
/* the cliff of Kakrak looks west: the sun reaches it after noon */
const HOUR = { kakrak: 15.5 };
fs.mkdirSync(out, { recursive: true });
process.env.LONG ??= '40';
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }),
    base = process.env.URL_BASE ?? 'http://localhost:5199',
    write = (n, u) => fs.writeFileSync(`${out}/${n}.webp`, Buffer.from(u.split(',')[1], 'base64'));
  p.on('crash', () => (console.log('the page ran out of memory'), process.exit(1)));
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  if (want[0] !== 'cards') {
    await p.goto(`${base}/?qa&quality=high&t=8.5&cam=-300,3,93,-600,20,-800`);
    await p.waitForFunction('window.__ready', null, { timeout: 600000 });
    console.log('loaded');
  } else await p.goto(`${base}/README.md`);
  const ids = await p.evaluate(async () => (await import('/src/game/life/old.list.ts')).OLD.map((q) => q.id));
  for (const id of ids) {
    if (want.length && !want.includes(id)) continue;
    const t = Date.now();
    await p.evaluate(
      async ([id, who, hour]) => {
        const g = window.__game,
          { OLD } = await import('/src/game/life/old.list.ts'),
          { fovOf, eyeOf } = await import('/src/game/chapter2/print.ts'),
          s = OLD.find((q) => q.id === id).s,
          e = g.engine;
        if (!window.__old) {
          const draw = e.render.bind(e);
          e.dynamic = false;
          e.render = (dt) => {
            const o = window.__old,
              c = g.camera,
              y = eyeOf(g, o);
            c.position.copy(y);
            c.lookAt(y.x + Math.sin(o.yaw) * Math.cos(o.pitch) * 60, y.y + Math.sin(o.pitch) * 60, y.z + Math.cos(o.yaw) * Math.cos(o.pitch) * 60);
            c.fov = fovOf(o.zoom);
            c.updateProjectionMatrix();
            c.updateMatrixWorld();
            draw(dt);
          };
        }
        for (const n of window.__then ?? []) n.remove();
        window.__old = s;
        window.__cam?.splice(0, 6, s.x, 1.62, s.z, s.x + Math.sin(s.yaw) * 60, 6, s.z + Math.cos(s.yaw) * 60);
        g.sky.setWeather('clear', 0);
        g.sky.set(hour, true);
        g.sky.frozen = true;
        g.player.teleport(s.x - Math.sin(s.yaw) * 5, s.z - Math.cos(s.yaw) * 5, s.yaw);
        await g.heritage.old(true);
        window.__then = who.map(([model, look, d, r, turn], i) => {
          const x = s.x + Math.sin(s.yaw) * d - Math.cos(s.yaw) * r,
            z = s.z + Math.cos(s.yaw) * d + Math.sin(s.yaw) * r;
          return g.npcs.spawn({ id: 'then:' + i, name: 'then:' + i, model, look, x, z, y: g.world.floorAt(x, z), yaw: s.yaw + Math.PI + turn, story: true });
        });
      },
      [id, WHO[id] ?? [], HOUR[id] ?? 8.5],
    );
    /* ground, houses and trees of a far valley come one after the other: quiet for 5 s */ let calm = Date.now();
    while (Date.now() - calm < 5000 && Date.now() - t < 90000) {
      await p.waitForTimeout(500);
      if (await p.evaluate(() => !!window.__valley?.busy)) calm = Date.now();
    }
    if (id === 'kakrak') {
      /* the standing Buddha of this niche, some 7 m high: the great one made small */
      await p.evaluate(async () => {
        const g = window.__game,
          { basis } = await import('/src/world/heritage/furnish.ts'),
          h = g.heritage,
          a = g.world.anchors.get('kakrak'),
          n = [-Math.sin(a.yaw), -Math.cos(a.yaw)],
          B = h.big,
          k = 6.6 / 55,
          o = h.stood.clone(false),
          m = basis({ tx: n[1], tz: -n[0], nx: n[0], nz: n[1] }, a.x - n[0] * 9.6, 42.6, a.z - n[1] * 9.6);
        m.scale(g.camera.position.clone().set(k, k, k)).multiply(basis(B, B.ox, B.y0, B.oz).invert());
        o.matrixAutoUpdate = false;
        o.matrix.copy(m);
        for (const i of [0, 2]) o.add(h.stood.children[i].clone());
        g.scene.add(o);
        g.engine.adopt(o);
        o.updateMatrixWorld(true);
      });
      await p.waitForTimeout(3000);
    }
    /* small while it loads, full size for the picture */ await p.setViewportSize({ width: 1920, height: 1080 });
    await p.waitForTimeout(4000);
    const u = await p.evaluate(() => {
      const g = window.__game,
        off = [...g.vehicles.list.map((v) => v.root), ...g.npcs.list.filter((n) => !n.name.startsWith('then:')).map((n) => n.root), g.player.root].filter((o) => o.visible);
      for (const o of off) o.visible = false;
      const c = g.engine.picture();
      for (const o of off) o.visible = true;
      return c.toDataURL('image/webp', 0.82);
    });
    write(id, u);
    await p.setViewportSize({ width: 960, height: 540 });
    console.log(id, Math.round((Date.now() - t) / 1000), 's');
  }
  const all = ids.map((id) => `${out}/${id}.webp`);
  if (all.every((f) => fs.existsSync(f)))
    write(
      'cards',
      await p.evaluate(
        async (l) => {
          const { OLD } = await import('/src/game/life/old.list.ts'),
            c = document.createElement('canvas'),
            x = c.getContext('2d');
          c.width = 416 * 5;
          c.height = 248 * 2;
          x.filter = 'sepia(1) contrast(.92) brightness(1.04)';
          for (const [i, u] of l.entries()) {
            const m = new Image();
            m.src = u;
            await m.decode();
            const h = Math.min(m.height * OLD[i].s.share, (m.height * OLD[i].s.share * OLD[i].s.shape * 248) / 416),
              w = (h * 416) / 248;
            x.drawImage(m, (m.width - w) / 2, (m.height - h) / 2, w, h, (i % 5) * 416, Math.floor(i / 5) * 248, 416, 248);
          }
          return c.toDataURL('image/webp', 0.85);
        },
        all.map((f) => `data:image/webp;base64,${fs.readFileSync(f).toString('base64')}`),
      ),
    );
} finally {
  await b.close();
}
