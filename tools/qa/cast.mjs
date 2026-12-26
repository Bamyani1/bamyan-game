// The people of Sangar in the game itself: each one alone at talking distance, then the groups. Time moves only when we say so, so a slow machine shows the same as a fast one.
// Usage: node tools/qa/cast.mjs <outdir> [name,name | groups | all] (needs the dev server). AT=x,z,degrees is where the camera stands and where it looks; ONLY=npcs,town,... which parts of the world load; T the hour.
import { launch } from './browser.mjs';
import { mkdirSync } from 'fs';
const [, , out = 'refs/qa-cast', want = 'all'] = process.argv;
mkdirSync(out, { recursive: true });
const [X, Z, deg] = (process.env.AT ?? '380,-247,180').split(',').map(Number);
/** A place to stand and a direction to look: `at(fwd, side)` is a point in front of it and to its right, `yaw` turns a person towards it. */
const stage = (x, z, deg) => {
    const a = (deg * Math.PI) / 180,
      D = [Math.sin(a), Math.cos(a)],
      R = [-D[1], D[0]];
    return { at: (fwd, side = 0) => [x + D[0] * fwd + R[0] * side, z + D[1] * fwd + R[1] * side], yaw: Math.atan2(-D[0], -D[1]) };
  },
  S = stage(X, Z, deg),
  at = S.at;
const b = await launch();
let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  p.on('pageerror', (e) => {
    bad++;
    console.log('PAGEERROR', e.message);
  });
  p.on('console', (m) => {
    if (m.type() === 'error' && !/WebSocket|404/.test(m.text())) {
      bad++;
      console.log('ERROR', m.text().slice(0, 300));
    }
  });
  await p.routeWebSocket(/.*/, () => {});
  await p.addInitScript(() => {
    let now = 1000,
      q = [],
      id = 0;
    const real = performance.now.bind(performance);
    window.__own = false;
    performance.now = () => (window.__own ? now : real());
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => {
      if (!window.__own) return raf((t) => (window.__own ? q.push(f) : f(t)));
      q.push(f);
      return ++id;
    };
    window.__step = (s, draw = true) => {
      const e = __game.engine,
        r = (window.__render ??= e.render.bind(e)),
        n = Math.max(1, Math.round(s * 60));
      for (let i = 0; i < n; i++) {
        e.render = draw && i === n - 1 ? r : () => {};
        now += 1000 / 60;
        const l = q;
        q = [];
        for (const f of l) f(now);
      }
    };
    window.__take = () => {
      now = real();
      window.__own = true;
    };
  });
  const t0 = Date.now();
  await p.goto(
    `${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&t=${process.env.T ?? 10}&quality=${process.env.Q ?? 'high'}&only=${process.env.ONLY ?? 'npcs,town,ground,nature,heritage'}&crowd=0&cam=${X},1.6,${Z},${at(4)[0]},1.4,${at(4)[1]}`,
  );
  await p.waitForFunction('window.__ready', null, { timeout: 600000 });
  console.log('ready after', Math.round((Date.now() - t0) / 1000), 's');
  await p.evaluate(() => __take());
  await p.waitForTimeout(1500);
  const ev = (f, v) => p.evaluate(f, v),
    shot = async (n) => {
      await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 90, timeout: 180000 });
      console.log('wrote', n);
    };
  const cam = (from, y, to, ty, fov) =>
    ev(
      ([c, fov]) => {
        __cam.splice(0, 6, ...c);
        __game.camera.fov = fov;
        __game.camera.updateProjectionMatrix();
      },
      [[from[0], y, from[1], to[0], ty, to[1]], fov],
    );
  /** who: a name of cast.ts or people.ts, a rank as `soldier:2`, or `hero`; each entry is [who, x, z, turn] */
  const put = (list, yaw = S.yaw) =>
    ev(
      async ([list, yaw]) => {
        const g = __game,
          { as } = await import('/src/actors/cast.ts'),
          { rank } = await import('/src/actors/people.ts');
        for (const n of [...g.npcs.list]) n.remove();
        const r = list.map(([who, x, z, turn = 0], i) => {
          const [k, n] = who.split(':'),
            o = who === 'hero' ? { model: 'hero', look: 0, story: true } : n !== undefined ? rank(k, +n) : as(k);
          return g.npcs.spawn({ ...o, x, z, yaw: yaw + turn, id: 'c' + i, name: who });
        });
        for (let i = 0; i < 600 && r.some((q) => !q.rig); i++) await new Promise((k) => setTimeout(k, 50));
        return r.filter((q) => q.rig).length;
      },
      [list, yaw],
    );
  const row = (names, f, fwd, gap) => names.map((n, i) => [n, ...f(fwd + (i % 2) * 0.25, (i - (names.length - 1) / 2) * gap), ((i * 5) % 7) / 10 - 0.3]);
  const TEAM = ['latif', 'enayat', 'kaka'],
    FOLK = [
      'haji',
      'herder',
      'parwin',
      'sohrab',
      'habib',
      'marzia',
      'sabur',
      'hawa',
      'nabi',
      'daud',
      'sima',
      'anwar',
      'musa',
      'sattar',
      'yusuf',
      'baker',
      'driver',
      'taxman',
      'farmer',
      'teacher',
      'mason',
      'granny',
      'trucker',
      'nurse',
      'postman',
      'oldherder',
    ],
    ARMY = ['recruit:0', 'soldier:0', 'soldier:3', 'raider:0', 'gunner:0', 'sergeant:0', 'captain:0', 'escort:0', 'qader', 'sardar'];
  const RANKS = ['recruit:0', 'soldier:0', 'soldier:3', 'raider:0', 'gunner:0', 'sergeant:0', 'captain:0'],
    GROUPS = {
      team: [['hero', ...TEAM], 3.8],
      bamyan_1: [FOLK.slice(0, 7), 5],
      bamyan_2: [FOLK.slice(7, 14), 5],
      bamyan_3: [FOLK.slice(14, 20), 5],
      bamyan_4: [FOLK.slice(20), 5],
      mazar: [['kabir', 'writer', 'grain', 'worker', 'worker2'], 4.4],
      mazar_2: [['nazem', 'nasrin', 'shirin', 'rustam'], 4],
      herat: [['shahbaz', 'golnar', 'farid'], 3.8],
      army_ranks: [RANKS, 5],
      army_leaders: [['sergeant:1', 'captain:0', 'qader', 'sardar', 'escort:0', 'escort:1'], 5],
      return: [['bibi', 'cell', 'nephew', 'plough', 'rider', 'rider2', 'hunter:0', 'hunter:1', 'hunter:2'], 5.6],
    };
  const MAZAR = [
      'kabir',
      'writer',
      'grain',
      'worker',
      'worker2',
      'nazem',
      'nasrin',
      'shirin',
      'rustam',
      'shahbaz',
      'golnar',
      'farid',
      'bibi',
      'cell',
      'nephew',
      'plough',
      'rider',
      'rider2',
    ],
    one = want.startsWith('moves:')
      ? []
      : want === 'all'
        ? [...TEAM, ...FOLK, ...MAZAR, ...ARMY]
        : want === 'groups'
          ? []
          : want.split(',').filter((n) => n !== 'none' && n !== 'far' && !GROUPS[n] && !n.startsWith('moves:')),
    many = want === 'all' || want === 'groups' ? Object.keys(GROUPS) : want.split(',').filter((n) => GROUPS[n]);
  for (const who of one) {
    const n = await put([[who, ...at(2.1), -0.25]]);
    if (!n) {
      bad++;
      console.log('NOT BUILT', who);
      continue;
    }
    await ev(() => __step(3.5, false));
    const y = await ev(() => {
      const n = __game.npcs.get('c0'),
        v = new THREE.Vector3();
      n.rig.bone('Head', v);
      return v.y - n.position.y;
    });
    await cam(at(0, 0.3), y - 0.02, at(2.1, 0.05), y - 0.38, 40);
    await ev(() => __step(0.4));
    await shot(who.replace(':', '_'));
  }
  for (const k of many) {
    const [names, fwd] = GROUPS[k];
    await put(row(names, at, fwd, 0.9));
    await cam(at(0), 1.5, at(fwd), 1, names.length > 6 ? 44 : 40);
    await ev(() => __step(4));
    await shot('group_' + k);
  }
  /* far away, along the street: can the ranks still be told apart? */ if (['all', 'groups'].includes(want) || want.split(',').includes('far')) {
    const F = stage(X + 16, Z, 270);
    await put(row(RANKS, F.at, 32, 1), F.yaw);
    await cam(F.at(0), 1.7, F.at(32), 1, 14);
    await ev(() => __step(1.6));
    await shot('group_army_far');
  }
  /* `moves:qader,parwin`: each of them walking, running, sitting on the floor and on a chair, on his heels and at the wheel, eight pictures on one sheet */ if (
    want.startsWith('moves:')
  )
    for (const who of want.slice(6).split(',')) {
      const grab = (dt, y = 0.95) =>
        ev(
          ([dt, y]) => {
            __step(dt, false);
            const n = __game.npcs.get('c0');
            __cam.splice(3, 3, n.position.x, y, n.position.z);
            __step(1 / 60);
            const S = __sh,
              s = __game.engine.canvas,
              k = Math.min(s.width / S.w, s.height / S.h);
            S.x.drawImage(s, (s.width - S.w * k) / 2, (s.height - S.h * k) / 2, S.w * k, S.h * k, (S.i % 4) * S.w, Math.floor(S.i / 4) * S.h, S.w, S.h);
            S.i++;
          },
          [dt, y],
        );
      await ev(() => {
        const c = document.createElement('canvas');
        c.width = 1600;
        c.height = 900;
        window.__sh = { c, x: c.getContext('2d'), w: 400, h: 450, i: 0 };
        __game.camera.fov = 30;
        __game.camera.updateProjectionMatrix();
      });
      for (const run of [false, true]) {
        await put([[who, ...at(run ? 12 : 7.5, -3), 0]]);
        await ev(
          ([c, to, run]) => {
            __cam.splice(0, 3, ...c);
            const n = __game.npcs.get('c0');
            void n.walkTo(to[0], to[1], { run });
          },
          [[X, 1.25, Z], at(2.5, 2.5), run],
        );
        await grab(run ? 1.1 : 1.6);
        await grab(run ? 0.22 : 0.45);
      }
      for (const clip of ['sit_ground', 'sit_chair', 'squat', 'drive']) {
        await put([[who, ...at(4.2), 0.7]]);
        await ev((clip) => void __game.npcs.get('c0').play(clip, { loop: true }), clip);
        await grab(2.4, clip === 'sit_ground' || clip === 'squat' ? 0.5 : 0.7);
      }
      const d = await ev(() => __sh.c.toDataURL('image/jpeg', 0.9));
      (await import('fs')).writeFileSync(`${out}/moves_${who.replace(':', '_')}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
      console.log('wrote moves', who);
    }
  /* SCOUT='x,z,degrees;...': empty views, to choose a place */ for (const [i, v] of (process.env.SCOUT ?? '').split(';').filter(Boolean).entries()) {
    const [x, z, d] = v.split(',').map(Number),
      r = (d * Math.PI) / 180;
    await cam([x, z], 1.6, [x + Math.sin(r) * 4, z + Math.cos(r) * 4], 1.4, 50);
    await ev(() => __step(0.5));
    await shot('scout_' + i);
  }
  console.log(bad ? `${bad} errors` : 'no errors');
} finally {
  await b.close();
}
