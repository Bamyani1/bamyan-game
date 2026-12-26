// Fights in numbers and pictures: how long a key takes to move the hero, a blow to move the man it hits, how near the fist comes, and whether a body jumps.
// node tools/qa/fight.mjs [light combo heavy kick far block hurt hurt2 dodge knock kill ...]   nothing = all of them
//   --out dir     numbers.json and sheets of pictures, default work/fight
//   --pics        also pictures from the side (slow without a graphics chip); --every n one picture every n frames (default 3), --cols n (default 6), --size 320x240, --back from the game's own camera
//   --dist dir    a built game instead of building this one, to compare an older version
// The clock is moved by hand, 60 steps a second, so the numbers are the same on every computer. Works in the cloud.
import fs from 'fs';
import path from 'path';
import { build, preview } from 'vite';
import { launch } from './browser.mjs';
import { clock } from './clock.mjs';
const ROOT = path.resolve(import.meta.dirname, '../..'),
  av = process.argv.slice(2),
  opt = (k, d) => {
    const i = av.indexOf(k);
    return i < 0 ? d : av[i + 1];
  },
  has = (k) => av.includes(k),
  OUT = path.resolve(opt('--out', path.join(ROOT, 'work/fight'))),
  [PW, PH] = opt('--size', '320x240').split('x').map(Number),
  EVERY = +opt('--every', 3),
  COLS = +opt('--cols', 6),
  VALUE = ['--out', '--every', '--cols', '--size', '--dist'];

/** In the page. Each scene: where the other man stands, what the hands do, how long. */
function stage({ PW, PH, EVERY, COLS, PICS, BACK }) {
  const g = window.__game,
    I = g.input,
    T = window.THREE,
    P = g.player,
    C = window.__clock,
    e = g.engine,
    draw = e.render.bind(e),
    F = 60;
  let look = null;
  e.dynamic = false;
  e.render = (dt) => {
    if (!look) return;
    look();
    draw(dt);
  };
  let seed = 7;
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const BONES = ['Pelvis', 'Spine2', 'Head', 'L_Hand', 'R_Hand', 'L_Foot', 'R_Foot', 'L_Forearm', 'R_Forearm'],
    v = new T.Vector3(),
    held = new Set(),
    keys = (l) => {
      for (const k of [...held])
        if (!l.includes(k)) {
          held.delete(k);
          I.sim(k, false);
        }
      for (const k of l)
        if (!held.has(k)) {
          held.add(k);
          I.sim(k, true);
        }
    };
  const bones = (r) => Object.fromEntries(BONES.map((k) => [k, r.bone(k, v).toArray()]));
  const at = (l) => (i) => {
    for (const [f, k] of l) if (f === i) I.mouse[k] = true;
  };
  /** he stands still and only takes it */ const calm = (n) => {
    n.cool = 99;
  };
  /** he strikes now */ const strike = (n, clip, heavy) => {
    n.c.turn = n;
    n.mode = 'close';
    n.mt = 0;
    n.heavy = heavy;
    n.clip = clip;
  };
  const S = {
    light: { d: 1.25, n: 70, hands: at([[10, 'leftHit']]) },
    combo: {
      d: 1.25,
      n: 150,
      hands: at([
        [10, 'leftHit'],
        [24, 'leftHit'],
        [38, 'leftHit'],
        [52, 'leftHit'],
      ]),
    },
    heavy: {
      d: 1.25,
      n: 80,
      hands: at([
        [4, 'leftHit'],
        [28, 'rightHit'],
      ]),
    },
    kick: { d: 1.25, n: 80, hands: at([[10, 'rightHit']]) },
    far: { d: 3, n: 70, hands: at([[10, 'leftHit']]) },
    air: { d: 0, n: 60, hands: at([[10, 'leftHit']]) },
    run: {
      d: 3.4,
      n: 90,
      hands: (i) => {
        keys(i < 40 ? ['KeyW', 'ShiftLeft'] : []);
        if (i === 28) I.mouse.leftHit = true;
      },
    },
    hurt: {
      d: 1.3,
      n: 110,
      foe: (i, n) => {
        if (i === 10) strike(n, 'punch_r', false);
        else if (n.mode === 'circle') calm(n);
      },
      hands: () => {},
    },
    hurt2: {
      d: 1.3,
      n: 110,
      foe: (i, n) => {
        if (i === 10) strike(n, 'kick', true);
        else if (n.mode === 'circle') calm(n);
      },
      hands: () => {},
    },
    back: {
      d: 1.3,
      n: 110,
      turn: Math.PI,
      foe: (i, n) => {
        if (i === 10) strike(n, 'punch_r', false);
        else if (n.mode === 'circle') calm(n);
      },
      hands: () => {},
    },
    block: {
      d: 1.3,
      n: 110,
      foe: (i, n) => {
        if (i === 10) strike(n, 'punch_r', false);
        else if (n.mode === 'circle') calm(n);
      },
      hands: (i) => keys(i >= 12 && i < 80 ? ['KeyQ'] : []),
    },
    parry: {
      d: 1.3,
      n: 120,
      foe: (i, n) => {
        if (i === 10) strike(n, 'punch_r', false);
        else if (n.mode === 'circle') calm(n);
      },
      hands: (i) => keys(window.__fight.wind > 0 && i >= window.__fight.wind + 18 && i < window.__fight.wind + 40 ? ['KeyQ'] : []),
    },
    dodgeback: { d: 1.6, n: 60, hands: (i) => keys(i < 8 ? [] : i < 14 ? ['KeyS', 'KeyQ'] : []) },
    dodgeside: { d: 1.6, n: 60, hands: (i) => keys(i < 8 ? [] : i < 14 ? ['KeyA', 'KeyQ'] : []) },
    dodgefore: { d: 2.6, n: 60, hands: (i) => keys(i < 8 ? [] : i < 14 ? ['KeyW', 'KeyQ'] : []) },
    knock: {
      d: 1.3,
      n: 260,
      foe: (i, n) => {
        if (i === 10) {
          P.hits = 4;
          strike(n, 'kick', true);
        } else if (n.mode === 'circle') calm(n);
      },
      hands: () => {},
    },
    fell: {
      d: 1.25,
      n: 290,
      hp: 500,
      foe: (i, n) => {
        calm(n);
        if (i === 0) {
          n.struckN = 1;
          n.struckT = g.time;
        }
      },
      hands: at([[10, 'rightHit']]),
    },
    kill: { d: 1.25, n: 130, hp: 10, hands: at([[10, 'leftHit']]) },
    death: {
      d: 1.3,
      n: 130,
      foe: (i, n) => {
        if (i === 0) P.health = 5;
        if (i === 10) strike(n, 'punch_r', false);
      },
      hands: () => {},
    },
  };
  window.__fight = {
    names: Object.keys(S),
    wind: 0,
    async run(name) {
      const s = S[name],
        out = [],
        ev = [];
      let i = -1;
      window.__fight.wind = 0;
      seed = 7;
      P.respawn?.(300, -236, 0);
      g.vehicles.wanted = 0;
      const yaw = Math.PI / 2;
      P.teleport(300, -236, yaw + (s.turn ?? 0));
      P.camera.yaw = yaw;
      P.camera.pitch = -0.12;
      P.hits = 0;
      P.combo = 0;
      P.safe = 0;
      for (const n of [...g.npcs.list]) n.remove();
      let n = null;
      if (s.d) {
        n = g.npcs.spawn({
          model: 'looter_a',
          x: 300 + Math.sin(yaw) * s.d,
          z: -236 + Math.cos(yaw) * s.d,
          yaw: yaw + Math.PI,
          id: 'duel',
          story: true,
          health: s.hp ?? 500,
        });
        for (let k = 0; k < 300 && !n.rig; k++) await C.step();
        n.setHostile(true, { aggro: 40 });
        n.alert = true;
      }
      const settle = () => {
        if (!n || !s.d) return;
        n.position.x = 300 + Math.sin(yaw) * s.d;
        n.position.z = -236 + Math.cos(yaw) * s.d;
        n.vx = n.vz = 0;
        calm(n);
      };
      for (let k = 0; k < 70; k++) await C.step(settle);
      const off = [
        g.on('npc:hit', () => ev.push([i, 'npcHit'])),
        g.on('player:damage', (x) => ev.push([i, 'damage', x.n])),
        g.on('player:punch', (x) => ev.push([i, 'punch', x.hit])),
        g.on('player:swing', () => ev.push([i, 'swing'])),
      ];
      const N = s.n,
        pics = Math.ceil(N / EVERY),
        cv = document.createElement('canvas'),
        x = cv.getContext('2d');
      if (PICS) {
        cv.width = COLS * PW;
        cv.height = Math.ceil(pics / COLS) * PH;
        x.font = '13px sans-serif';
      }
      const mid = P.position.clone().lerp(n ? n.position : P.position, 0.5);
      for (i = 0; i < N; i++) {
        const shot = PICS && i % EVERY === 0;
        look = shot
          ? () => {
              if (BACK) return;
              const c = g.camera;
              c.position.set(mid.x + 0.6, mid.y + 1.35, mid.z + 3.5);
              c.fov = 42;
              c.updateProjectionMatrix();
              c.up.set(0, 1, 0);
              c.lookAt(mid.x, mid.y + 0.92, mid.z);
              c.updateMatrixWorld();
            }
          : null;
        await C.step(
          () => {
            s.foe ? s.foe(i, n) : n && calm(n);
            s.hands(i);
          },
          () => {
            if (n?.mode === 'windup' && !window.__fight.wind) window.__fight.wind = i;
            const c = g.camera;
            out.push({
              me: bones(P.rig),
              it: n?.rig ? bones(n.rig) : null,
              clip: P.atk?.clip ?? null,
              mode: n?.mode,
              mw: P.rig.over?.map((o) => o.c.name + (o.out ? '-' : '')).join(' '),
              nw: n?.rig?.over?.map((o) => o.c.name + (o.out ? '-' : '')).join(' '),
              my: P.yaw,
              cam: c.position.toArray(),
              frozen: P.rig.freeze > 0,
            });
            if (shot) {
              const k = i / EVERY,
                a = (k % COLS) * PW,
                b = ((k / COLS) | 0) * PH;
              x.drawImage(e.canvas, a, b, PW, PH);
              x.fillStyle = '#0009';
              x.fillRect(a, b, 150, 18);
              x.fillStyle = '#fff';
              x.fillText(
                `${Math.round((i / F) * 1000)} ms ${ev
                  .filter((q) => q[0] > i - EVERY && q[0] <= i)
                  .map((q) => q[1])
                  .join(' ')}`,
                a + 4,
                b + 13,
              );
            }
          },
        );
      }
      look = null;
      keys([]);
      off.forEach((f) => f());
      n?.remove();
      if (P.state === 'dead') P.respawn(300, -236, 0);
      return { f: out, ev, wind: window.__fight.wind, sheet: PICS ? cv.toDataURL('image/jpeg', 0.88) : null };
    },
  };
}

const sub = (a, b) => a.map((q, i) => q - b[i]),
  len = (a) => Math.hypot(...a),
  dist = (a, b) => len(sub(a, b)),
  ms = (n) => Math.round((n * 1000) / 60),
  cm = (d) => Math.round(d * 1000) / 10;
/** Nearest way from a point to the line from the hips to the top of the head. */
const toBody = (p, b) => {
  const L = [b.Pelvis, b.Spine2, b.Head];
  let m = 9;
  for (let i = 0; i < 2; i++) {
    const a = L[i],
      d = sub(L[i + 1], a),
      t = Math.max(0, Math.min(1, sub(p, a).reduce((s, q, k) => s + q * d[k], 0) / d.reduce((s, q) => s + q * q, 0)));
    m = Math.min(
      m,
      dist(
        p,
        a.map((q, k) => q + d[k] * t),
      ),
    );
  }
  return m;
};
/** First frame after `from` where a body moves in a way it did not before: a bone faster than `v` m/s beyond what it did at `from`. */
const starts = (f, who, from, v = 0.9, list = ['Head', 'Spine2', 'Pelvis', 'L_Hand', 'R_Hand', 'L_Foot', 'R_Foot']) => {
  for (let i = from; i < f.length; i++)
    for (const k of list) {
      const a = f[i][who],
        b = f[i - 1]?.[who],
        c = f[from - 1]?.[who],
        d = f[from - 2]?.[who];
      if (!a || !b || !c || !d) continue;
      if (len(sub(sub(a[k], b[k]), sub(c[k], d[k]))) * 60 > v) return i;
    }
  return -1;
};
function judge(name, r, keyAt) {
  const { f, ev } = r,
    o = {},
    first = (k) => ev.find((q) => q[1] === k)?.[0] ?? -1;
  if (keyAt >= 0) {
    const m = starts(f, 'me', keyAt);
    o.keyToMove = m < 0 ? 'none' : ms(m - keyAt + 1);
  }
  const hits = ev.filter((q) => q[1] === 'punch' && q[2]);
  if (hits.length) {
    if (keyAt >= 0) o.keyToHit = ms(hits[0][0] - keyAt + 1);
    o.hits = hits.map(([i]) => {
      const a = f[i],
        kick = a.mw?.includes('kick') && !/punch/.test(a.mw.split(' ').pop()),
        part = kick ? ['L_Foot', 'R_Foot'] : ['L_Hand', 'R_Hand'];
      const s = starts(f, 'it', i + 1, 0.8, ['Head', 'Spine2']);
      let far = 0,
        at = i;
      for (let k = i; k < Math.min(f.length, i + 24); k++) {
        const d = dist(f[k].it.Head, f[i].it.Head);
        if (d > far) {
          far = d;
          at = k;
        }
      }
      const t60 = f[Math.min(f.length - 1, i + 4)];
      return {
        at: ms(i),
        gapCm: cm(Math.min(...part.map((p) => toBody(a.me[p], a.it)))),
        blowToMove: s < 0 ? 'none' : ms(s - i),
        headAfter67ms: cm(dist(t60.it.Head, a.it.Head)),
        headMostCm: cm(far),
        after: ms(at - i),
      };
    });
  }
  const d = first('damage');
  if (d >= 0) {
    const s = starts(f, 'me', d + 1, 0.8, ['Head', 'Spine2']),
      a = f[d],
      t60 = f[Math.min(f.length - 1, d + 4)];
    o.hurt = {
      windupMs: ms(d - r.wind),
      gapCm: cm(Math.min(...['L_Hand', 'R_Hand', 'L_Foot', 'R_Foot'].map((p) => toBody(a.it[p], a.me)))),
      blowToMove: s < 0 ? 'none' : ms(s - d),
      headAfter67ms: cm(dist(t60.me.Head, a.me.Head)),
    };
  }
  for (const who of ['me', 'it']) {
    const l = [];
    let slide = 0;
    for (let i = 2; i < f.length; i++) {
      const a = f[i][who],
        b = f[i - 1][who],
        c = f[i - 2][who];
      if (!a || !b || !c) continue;
      for (const k of Object.keys(a)) {
        const j = len(a[k].map((q, n) => q - 2 * b[k][n] + c[k][n]));
        if (j > 0.07) l.push([ms(i), k, cm(j)]);
      }
      for (const k of ['L_Foot', 'R_Foot']) {
        const low = a[k][1] - Math.min(a.L_Foot[1], a.R_Foot[1]);
        if (low < 0.02 && Math.abs(a[k][1] - b[k][1]) < 0.004) slide += Math.hypot(a[k][0] - b[k][0], a[k][2] - b[k][2]);
      }
    }
    l.sort((p, q) => q[2] - p[2]);
    o[who] = { jumps: l.length, worst: l.slice(0, 3).map((q) => q.join(' ')), footSlideCm: cm(slide) };
  }
  return o;
}
const KEY = { light: 10, combo: 10, heavy: 4, kick: 10, far: 10, air: 10, run: 28, block: 12, dodgeback: 8, dodgeside: 8, dodgefore: 8, fell: 10, kill: 10 };

fs.mkdirSync(OUT, { recursive: true });
let dist0 = opt('--dist');
if (!dist0) {
  dist0 = path.join(OUT, 'dist');
  await build({ root: ROOT, logLevel: 'error', build: { outDir: dist0, emptyOutDir: true } });
}
const server = await preview({ root: ROOT, logLevel: 'error', build: { outDir: path.resolve(dist0) }, preview: { port: 5317, host: 'localhost' } }),
  url = server.resolvedUrls.local[0],
  b = await launch(),
  names = av.filter((a, i) => !a.startsWith('--') && !VALUE.includes(av[i - 1]));
try {
  const p = await b.newPage({ viewport: { width: PW * 2, height: PH * 2 }, deviceScaleFactor: 1 });
  p.on('pageerror', (x) => console.log('ERROR', x.message));
  p.on('console', (m) => {
    if (m.type() === 'error') console.log('error:', m.text().slice(0, 300));
  });
  await p.addInitScript(clock);
  const t0 = Date.now();
  await p.goto(url + `?qa&t=10&crowd=0${has('--pics') ? '&quality=low&off=nature,heritage,town,animals,air,tracks,vehicles,audio,missions' : '&quality=low'}`);
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  console.log('loaded in', Math.round((Date.now() - t0) / 1000), 's');
  await p.evaluate(() => __clock.take());
  await p.evaluate(stage, { PW, PH, EVERY, COLS, PICS: has('--pics'), BACK: has('--back') });
  const all = await p.evaluate(() => __fight.names),
    res = {};
  for (const n of names.length ? names : all) {
    const r = await p.evaluate((n) => __fight.run(n), n);
    if (r.sheet) fs.writeFileSync(path.join(OUT, n + '.jpg'), Buffer.from(r.sheet.split(',')[1], 'base64'));
    fs.writeFileSync(path.join(OUT, n + '.json'), JSON.stringify({ ev: r.ev, f: r.f }));
    res[n] = judge(n, r, KEY[n] ?? -1);
    console.log(n, JSON.stringify(res[n]));
  }
  fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify(res, null, 1));
} finally {
  await b.close();
  await server.close();
}
process.exit(0);
