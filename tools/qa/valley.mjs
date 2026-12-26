// Visits every tile of the valleys: node tools/qa/valley.mjs <outdir> [part/parts | -4_7,8_3]   Needs a dev server (URL_BASE, default http://localhost:5199).
// At a road of each tile: does the player stand on the ground that is drawn, does the solid ground agree with heightAt, do heights agree across the tile borders, how much is drawn. One small picture per tile, all in tiles-<part>.jpg.
import { launch } from './browser.mjs';
import fs from 'fs';
const [, , dir, part = '1/1'] = process.argv,
  [a, n] = part.includes('_') ? ['some', 0] : part.split('/').map(Number);
fs.mkdirSync(dir, { recursive: true });
const all = JSON.parse(fs.readFileSync(new URL('../../public/data/valley/valley.json', import.meta.url), 'utf8')).tiles.sort(
    (p, q) => p[0] - q[0] || p[1] - q[1],
  ),
  mine = !n
    ? all.filter(([i, k]) => part.split(',').includes(`${i}_${k}`))
    : all.slice(Math.floor(((a - 1) * all.length) / n), Math.floor((a * all.length) / n));
const b = await launch();
let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }),
    seen = new Set();
  p.on('pageerror', (e) => seen.add('PAGEERROR ' + e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') seen.add('ERROR ' + m.text().slice(0, 300));
  });
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&t=10`);
  await p.waitForFunction('window.__ready', null, { timeout: 170000 });
  await p.addStyleTag({ content: '#ui{display:none!important}' });
  const pics = [];
  for (const [i, k] of mine) {
    const went = await p.evaluate(
      ([i, k]) => {
        const g = window.__game,
          w = g.world,
          x = -1536 + 1024 * i,
          z = -1536 + 1024 * k,
          r = w.nearestRoad(x, z, 512);
        let X = x,
          Z = z,
          yaw = 0;
        if (r) {
          const q = r.road.p,
            o = Math.min(r.k, q.length - 6);
          X = q[o];
          Z = q[o + 2];
          yaw = Math.atan2(q[o + 3] - q[o], q[o + 5] - q[o + 2]);
        }
        g.player.teleport(X, Z, yaw);
        g.player.camera.yaw = yaw;
        return !!r;
      },
      [i, k],
    );
    await p.waitForTimeout(1200);
    const loaded = await p
      .waitForFunction(() => !window.__valley.busy, null, { timeout: 45000, polling: 200 })
      .then(
        () => true,
        () => false,
      );
    await p.waitForTimeout(700);
    const r = await p.evaluate(
      ([i, k]) => {
        const g = window.__game,
          w = g.world,
          P = g.player.position,
          V = P.clone().constructor,
          down = new V(0, -1, 0),
          x0 = -2048 + 1024 * i,
          z0 = -2048 + 1024 * k,
          out = {
            on: +(P.y - w.floorAt(P.x, P.z, P.y + 1)).toFixed(2),
            tried: 0,
            off: 0,
            worst: 0,
            holes: 0,
            seam: 0,
            nan: 0,
            calls: g.engine.renderer.info.render.calls,
            tris: +(g.engine.renderer.info.render.triangles / 1e6).toFixed(2),
          };
        for (let t = 0; t < 300; t++) {
          const an = t * 2.4,
            d = 8 + t * 0.5,
            x = P.x + Math.cos(an) * d,
            z = P.z + Math.sin(an) * d,
            y = w.heightAt(x, z);
          if (!w.known(x, z)) continue;
          /* behind the fence of the map */ if (!Number.isFinite(y)) {
            out.nan++;
            continue;
          }
          const h = g.physics.raycast(new V(x, y + 0.6, z), down, 8, 1);
          out.tried++;
          if (!h) {
            out.holes++;
            out.hole ??= `${Math.round(x)},${Math.round(z)}`;
            continue;
          }
          const e = Math.abs(y + 0.6 - h.dist - y);
          if (e > 0.15) out.off++;
          out.worst = Math.max(out.worst, +e.toFixed(2));
        }
        for (let t = 1; t < 128; t++)
          for (const [x, z, u, v] of [
            [x0, z0 + t * 8, 1, 0],
            [x0 + 1024, z0 + t * 8, 1, 0],
            [x0 + t * 8, z0, 0, 1],
            [x0 + t * 8, z0 + 1024, 0, 1],
          ])
            if (w.known(x - u * 0.02, z - v * 0.02) && w.known(x + u * 0.02, z + v * 0.02))
              out.seam = Math.max(out.seam, +Math.abs(w.heightAt(x - u * 0.02, z - v * 0.02) - w.heightAt(x + u * 0.02, z + v * 0.02)).toFixed(2));
        return out;
      },
      [i, k],
    );
    const f = `${dir}/t_${i}_${k}.jpg`;
    if (
      await p.screenshot({ path: f, type: 'jpeg', quality: 80, timeout: 45000 }).then(
        () => true,
        () => false,
      )
    )
      pics.push([`${i}_${k}`, f]);
    const no = [
      !loaded && 'not loaded after 45 s',
      Math.abs(r.on) > 0.4 && `player ${r.on} m off the floor`,
      r.nan && `${r.nan} heights are not numbers`,
      r.holes && `${r.holes} holes, the first at ${r.hole}`,
      r.off > 12 && `${r.off} of ${r.tried} solid heights off by up to ${r.worst} m`,
      r.seam > 0.1 && `step of ${r.seam} m at a border`,
      r.calls > 700 && `${r.calls} draw calls`,
      r.tris > 3.5 && `${r.tris} M triangles`,
    ].filter(Boolean);
    if (no.length) bad++;
    console.log(`${i}_${k}`, went ? '' : '(no road)', no.length ? 'BAD ' + no.join('; ') : 'ok', r.calls, 'calls', r.tris, 'M');
  }
  const q = await b.newPage({ viewport: { width: 1600, height: 100 } });
  await q.setContent(
    `<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(4,1fr);gap:4px;font:13px sans-serif">${pics.map(([t, f]) => `<div style="position:relative"><img style="width:100%;display:block" src="data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}"><b style="position:absolute;left:0;top:0;background:#000;color:#ff0;padding:1px 5px">${t}</b></div>`).join('')}</body>`,
  );
  await q.waitForTimeout(400);
  await q.screenshot({ path: `${dir}/tiles-${a}.jpg`, fullPage: true, type: 'jpeg', quality: 82 });
  for (const s of [...seen].slice(0, 12)) {
    console.log(s);
    bad++;
  }
  console.log(bad ? `${bad} BAD` : 'ALL OK', `part ${part}, ${mine.length} tiles`);
} finally {
  await b.close();
}
process.exit(bad ? 1 : 0);
