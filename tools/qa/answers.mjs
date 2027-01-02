// She answers, in the whole game: how often she stumbles in some minutes of running about, and Q held at real corners and low walls of Kabul.
// MOVES=ours BLIND=1 FAST=4 LONG=20 node tools/qa/answers.mjs <outdir> [blast,corners,run] [--minutes 12] [--look 6: pictures of so many corners]
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , out = 'work/answers', want = 'blast,corners,run', ...more] = process.argv,
  opt = (n, d) => +(more.includes('--' + n) ? more[more.indexOf('--' + n) + 1] : d),
  ROOT = path.resolve(import.meta.dirname, '../..');
fs.mkdirSync(out, { recursive: true });
const srv = await createServer({ root: ROOT, logLevel: 'error', cacheDir: path.join(ROOT, 'node_modules/.vite-answers'), server: { port: 5480 + Math.floor(Math.random() * 90), hmr: false, watch: null } });
await srv.listen();
const b = await launch();
let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 800, height: 500 } });
  p.on('pageerror', (e) => (bad++, console.log('PAGE ERROR', e.message, e.stack?.slice(0, 300))));
  p.on('console', (m) => /ajian/.test(m.text()) && console.log(m.text().slice(0, 300)));
  await p.goto(`${srv.resolvedUrls.local[0]}?qa&quality=low&t=10&city=kabul`, { timeout: 120000 });
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  await p.evaluate(async () => {
    const { aj } = await import('/src/ajian/aj.ts');
    await aj.ready;
    const g = window.__game;
    g.missions.explore?.();
    Object.assign(window, { aj, edge: (await import('/src/combat/cover.ts')).edge, nap: (s) => new Promise((f) => { const t = g.time + s, i = setInterval(() => g.time >= t && (clearInterval(i), f()), 5); }) });
    if (aj.on) await g.player.become?.('roya');
    await nap(3);
  });
  if (want.includes('blast')) {
    /* a small one out of reach, one that hurts, and one behind her back */ for (const [far, a] of [[1.4, 0], [1.9, 2], [0.7, 0], [1.4, 3.14]]) {
      const r = await p.evaluate(async ([far, a]) => {
        const g = __game, P = g.player, V = P.position.constructor, { combat } = await import('/src/combat/index.ts'); P.health = P.maxHealth; P.teleport(P.position.x, P.position.z, 0); await nap(1.5);
        const x = P.position.x, z = P.position.z, R = 4, bx = x + Math.sin(a) * R * far, bz = z + Math.cos(a) * R * far, at = new V(bx, g.world.floorAt(bx, bz, P.position.y + 1) + 0.15, bz), clips = new Set(); let most = 0;
        combat(g).blast(at, R, 30, null);
        for (let i = 0; i < 16; i++) { await nap(0.1); P.rig.over.forEach((q) => clips.add(q.c.name)); most = Math.max(most, Math.hypot(P.position.x - x, P.position.z - z)); }
        return { hurt: Math.round(P.maxHealth - P.health), clips: [...clips], moved: +most.toFixed(2), down: P.down > 0, left: !!P.rig.limp };
      }, [far, a]);
      console.log('blast', far, 'of its reach', JSON.stringify(r));
      if (r.left || (process.env.MOVES !== 'ours' && far > 1.05 && !r.clips.some((c) => /^[sml]_/.test(c)))) (bad++, console.log('FAIL'));
    }
  }
  if (want.includes('corners')) {
    /* walls are laid only round her: four places among houses, and who stands free there */ const list = [];
    for (const [x0, z0] of [[4202.9, 905.4], [3792.6, -1018.9], [3806, -1005.3], [3806.6, -1032.9]]) list.push(...await p.evaluate(async ([x0, z0]) => {
      const g = window.__game, P = g.player, found = [], V = P.position.constructor, o = new V(), D = new V(), ray = (x, y, z, dx, dy, dz, l) => g.physics.raycast(o.set(x, y, z), D.set(dx, dy, dz), l, 1 | 2 | 16 | 32 | 512); P.teleport(x0, z0, 0); await nap(5); const c = P.position.clone();
      for (let i = 0; i < 700; i++) {
        const a = i * 2.39996, r = Math.sqrt(i) * 0.35, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, f = ray(x, c.y + 1.2, z, 0, -1, 0, 2), y = c.y + 1.2 - (f?.dist ?? 9), at = { x, y, z };
        if (!f || f.dist < 0.3 || ray(x, y + 1, z, 0, 1, 0, 1.2) || [0, 1, 2, 3, 4, 5, 6, 7].some((k) => ray(x, y + 0.9, z, Math.sin(k * 0.785), 0, Math.cos(k * 0.785), 0.35)) || found.some((f) => Math.hypot(f.x - x, f.z - z) < 2)) continue;
        for (let k = 0; k < 16; k++) { const yaw = (k * Math.PI) / 8, e = edge(g, at, yaw, 1); if (e) { found.push({ ...at, yaw, e }); break; } }
      }
      return found;
    }, [x0, z0]));
    console.log('places', list.length, 'ends', list.filter((q) => q.e.side).length, 'low walls', list.filter((q) => !q.e.side).length);
    const good = [];
    for (const q of list) {
      const start = await p.evaluate(async (q) => { const P = __game.player; P.teleport(q.x, q.z, q.yaw); P.camera.yaw = q.yaw; P.camera.pitch = -0.1; await nap(1.2);
        /* what is drawn there ends elsewhere */ if (!edge(__game, P.position, P.camera.yaw, P.camera.shoulder)) return null;
        __game.input.sim('KeyQ', true); await nap(2.2);
        const r = P.rig, V = P.position.constructor, v = new V(), e = q.e, n = new V(Math.sin(e.yaw), 0, Math.cos(e.yaw)), l = new V(Math.cos(e.yaw), 0, -Math.sin(e.yaw)), o = (b) => { r.bone(b, v); const x = v.x - e.x, z = v.z - e.z; return [+(x * l.x + z * l.z).toFixed(2), +(x * n.x + z * n.z).toFixed(2), +(v.y - P.position.y).toFixed(2)]; };
        return { moved: +Math.hypot(P.position.x - q.x, P.position.z - q.z).toFixed(2), clips: r.over.map((x) => x.c.name), guard: P.guarding, head: o('Head'), hands: [o('L_Hand'), o('R_Hand')], palms: r.palms.map((x) => [+x.w.toFixed(1), +x.miss.toFixed(2)]), cam: P.camera.lean.length().toFixed(2), teach: document.querySelector('.b-teach:not([hidden])')?.textContent ?? '' }; }, q);
      if (!start) { console.log('none left'); continue; }
      const after = await p.evaluate(async () => { const P = __game.player; __game.input.sim('KeyQ', false); await nap(1.2); return { clips: P.rig.over.map((x) => x.c.name), lean: +P.camera.lean.length().toFixed(2), led: !!P.guide, posing: P.posing, palms: P.rig.palms.map((x) => x.w) }; });
      const ok = /corner_|over_/.test(start.clips.join()) && !after.clips.length && !after.led && !after.posing && !after.lean;
      if (ok) good.push(q);
      /* no room for her there: Q stays the guard */ else if (start.guard && start.moved < 0.05 && !after.clips.length) { console.log('guard'); continue; } else bad++;
      console.log(ok ? 'ok  ' : 'FAIL', q.e.side ? (q.e.side > 0 ? 'left ' : 'right') : `low ${q.e.high.toFixed(2)}`, JSON.stringify(start), ok ? '' : JSON.stringify(after));
    }
    const some = opt('look', 0);
    for (const [n, q] of good.filter((_, i) => i % Math.ceil(good.length / (some || 1)) === 0).slice(0, some).entries()) {
      await p.evaluate(async (q) => { const P = __game.player; P.teleport(q.x, q.z, q.yaw); P.camera.yaw = q.yaw; P.camera.pitch = -0.1; await nap(1.2); __game.input.sim('KeyQ', true); await nap(2.2); for (let i = 0; i < 2; i++) await window.__look?.(); }, q);
      await p.screenshot({ path: `${out}/corner${n + 1}.jpg`, type: 'jpeg', quality: 85, timeout: 240000 }).catch((e) => console.log('no picture', n + 1, e.message.slice(0, 60)));
      await p.evaluate(async () => { __game.input.sim('KeyQ', false); await nap(1); });
    }
    /* theirs are taken away while she leans, and come back */ if (good[0] && process.env.MOVES !== 'ours') {
      const r = await p.evaluate(async (q) => {
        const g = __game, P = g.player, { moves } = await import('/src/ajian/index.ts'), now = () => ({ clips: P.rig.over.filter((x) => !x.out).map((x) => x.c.name), led: !!P.guide, posing: P.posing, lean: +P.camera.lean.length().toFixed(2), limp: !!P.rig.limp, limit: P.limit });
        P.teleport(q.x, q.z, q.yaw); P.camera.yaw = q.yaw; await nap(1); g.input.sim('KeyQ', true); await nap(1.8);
        const a = now(); await moves(g, false); await nap(0.5); const b = now(); g.input.sim('KeyQ', false);
        P.teleport(4202.7, 919, 0); await nap(2); P.shove(2, 0); await nap(0.2); const c = now(); await nap(1); await moves(g, true); P.shove(2, 0); await nap(0.2); const d = now(); await moves(g, false); await nap(0.3); return { a, b, ours: c, theirs: d, end: now() };
      }, good[0]);
      console.log('switch', JSON.stringify(r));
      if (!/corner_|over_/.test(r.a.clips.join()) || r.b.led || r.b.posing || r.b.lean || r.b.limp || /^[sml]_/.test(r.ours.clips.join()) || !/^[sml]_/.test(r.theirs.clips.join()) || r.end.limp) (bad++, console.log('FAIL the switch'));
    }
  }
  if (want.includes('run')) {
    const r = await p.evaluate(async (min) => {
      const g = window.__game, P = g.player, I = g.input, T0 = g.time, trips = [], why = {}, slow = [];
      const own = aj.trip;
      if (own) aj.trip = (who, r, w, v) => { const ok = own(who, r, w, v); if (who === P) { why[w] = (why[w] ?? 0) + 1; if (ok) trips.push({ at: +(g.time - T0).toFixed(1), why: w, v: +v.toFixed(1) }); } return ok; };
      let way = 0, last = P.position.clone(), falls = 0, top = 0, next = 0, turn = 0;
      I.sim('KeyW', true); I.sim('ShiftLeft', true);
      while (g.time - T0 < min * 60) {
        await nap(0.1);
        P.stamina = 100; P.health = P.maxHealth;
        const d = P.position.distanceTo(last); if (d < 3) way += d; last = P.position.clone(); top = Math.max(top, P.real);
        const t = trips.at(-1); if (t && g.time - T0 - t.at < 2.2) slow.push([+(g.time - T0 - t.at).toFixed(1), +P.real.toFixed(1)]);
        if (P.down > 0) falls++;
        if (g.time > next) { next = g.time + 1.5 + Math.random() * 4; turn = (Math.random() - 0.5) * 1.6; if (P.real < 1.5) P.camera.yaw += 1.6 + Math.random() * 2; I.sim('Space', Math.random() < 0.4); } else I.sim('Space', false);
        P.camera.yaw += turn * 0.1;
      }
      I.sim('KeyW', false); I.sim('ShiftLeft', false);
      if (own) aj.trip = own;
      return { minutes: +((g.time - T0) / 60).toFixed(1), metres: Math.round(way), top: +top.toFixed(1), trips, asked: why, slow: slow.slice(0, 40), falls };
    }, opt('minutes', 12));
    console.log('run', JSON.stringify(r));
    const gaps = r.trips.slice(1).map((t, i) => t.at - r.trips[i].at);
    if (gaps.some((x) => x < 180)) (bad++, console.log('FAIL two within three minutes'));
  }
} finally {
  await b.close();
  await srv.close();
}
process.exit(bad ? 1 : 0);
