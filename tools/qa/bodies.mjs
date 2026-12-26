// Bodies that are hit, in the real game: node tools/qa/bodies.mjs [shot run blast hero dead slope behind gun many ...] [--out dir] [--every n] [--size 480x270] [--wide]
// Sheets of pictures and one line of findings for each scene. --wide: one picture of the whole screen from the game's own camera as well. The clock is moved by hand, 60 steps a second; works in the cloud.
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
import { clock } from './clock.mjs';
const ROOT = path.resolve(import.meta.dirname, '../..'),
  av = process.argv.slice(2),
  opt = (k, d) => {
    const i = av.indexOf(k);
    return i < 0 ? d : av[i + 1];
  },
  OUT = path.resolve(opt('--out', path.join(ROOT, 'work/bodies'))),
  [PW, PH] = opt('--size', '320x240').split('x').map(Number),
  VALUE = ['--out', '--every', '--size', '--at'];

async function stage({ PW, PH, EVERY, AT }) {
  const g = window.__game,
    T = window.THREE,
    P = g.player,
    C = window.__clock,
    e = g.engine,
    draw = e.render.bind(e),
    { combat } = await import('/src/combat/index.ts'),
    { bodies } = await import('/src/combat/bodies.ts'),
    { GUNS } = await import('/src/combat/guns.ts'),
    w = combat(g),
    B = bodies(g),
    V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  let look = null;
  e.dynamic = false;
  e.render = (dt) => {
    if (!look) return;
    look();
    draw(dt);
  };
  const X = AT[0],
    Z = AT[1],
    yaw = AT[2],
    F = [Math.sin(yaw), Math.cos(yaw)],
    at = (d, s = 0) => [X + F[0] * d - F[1] * s, Z + F[1] * d + F[0] * s];
  const man = async (d, s = 0, o = {}) => {
    const [x, z] = o.at ?? at(d, s),
      n = g.npcs.spawn({
        model: o.model ?? 'looter_a',
        look: o.look ?? 50,
        x,
        z,
        y: g.world.floorAt(x, z),
        yaw: o.yaw ?? yaw + Math.PI,
        id: 'm' + Math.random(),
        story: true,
        health: 100,
      });
    for (let k = 0; k < 400 && !n.rig; k++) await C.step();
    n.foe = o.foe ?? true;
    return n;
  };
  const blow = (n, zone, bone, power = 1, dir) => ({ at: n.rig.bone(bone, V()), dir: dir ?? V(F[0], -0.03, F[1]), zone, bone, damage: 40, power, by: w.me }),
    mid = V();
  const S = {
    shot: {
      n: 170,
      men: [
        [6, -1.2],
        [6.4, 0.2],
        [6, 1.5],
      ],
      do: (i, m) => {
        if (i === 6) B.fell(m[0], blow(m[0], 'chest', 'Spine2'), true);
        if (i === 12) B.fell(m[1], blow(m[1], 'head', 'Head'), true);
        if (i === 18) B.fell(m[2], blow(m[2], 'belly', 'Spine1'), true);
      },
    },
    run: {
      n: 300,
      far: 4.5,
      men: [[5, -2.4]],
      each: (n) => {
        n.go?.();
      },
      do: (i, m) => {
        const [x, z] = at(5, 4);
        if (i === 0) void m[0].walkTo(x, z, { run: true });
        if (i === 45) B.fell(m[0], blow(m[0], 'leg', 'L_Calf', 1), false);
      },
    },
    blast: {
      n: 200,
      men: [
        [7, -1.4],
        [6, 0.8],
        [8.2, 0.2],
        [7.4, 1.9],
      ],
      do: (i, m) => {
        if (i === 8) {
          const [x, z] = at(7, 0.1),
            q = V(x, g.world.floorAt(x, z) + 0.2, z);
          w.fx.burst(q, 5);
          for (const n of m) {
            const d = n.position.clone().sub(q).setY(0).normalize().setY(0.35).normalize();
            B.fell(n, blow(n, 'chest', 'Spine2', 3, d), true);
          }
        }
      },
    },
    hero: {
      n: 330,
      men: [],
      do: (i) => {
        if (i === 8) w.me.take({ ...blow(P, 'chest', 'Spine2', 3, V(-F[0], 0.1, -F[1])), damage: 20 });
      },
    },
    dead: {
      n: 200,
      men: [],
      do: (i) => {
        if (i === 8) w.me.take({ ...blow(P, 'chest', 'Spine2', 1, V(-F[0], 0, -F[1])), damage: 500 });
      },
    },
    behind: {
      n: 260,
      men: [[1.1, 0, { yaw }]],
      do: (i, m) => {
        if (i === 8) void P.takeDown(m[0]);
      },
    },
    gun: {
      n: 150,
      men: [[4, 0]],
      do: (i, m, o) => {
        if (i === 6) {
          B.fell(m[0], blow(m[0], 'chest', 'Spine2'), true);
          const r = m[0].rig;
          o.wait = w.drops.drop('ak', 17, r.boneObject?.('R_Hand') ?? o.hand(r), { x: 0, y: 0, z: 0 });
        }
      },
    },
    /* goes to it and takes it */ pick: {
      n: 150,
      men: [],
      do: (i, m, o) => {
        if (i === 0) {
          const [x, z] = at(1.2),
            h = new T.Object3D();
          h.position.set(x, P.position.y + 1.2, z);
          g.scene.add(h);
          o.wait = w.drops.drop('ak', 17, h);
        }
        if (i === 100) o.seen = g.interact.current?.label;
        if (i === 105) g.interact.current?.run();
        if (i === 149) o.own = w.guns.own.map((q) => [q.gun.id, q.rounds, q.spare, w.drops.list.length]);
      },
    },
    many: {
      n: 300,
      men: Array.from({ length: 12 }, (_, k) => [5 + (k % 4) * 1.3, ((k / 4) | 0) * 1.6 - 1.6]),
      do: (i, m, o) => {
        if (i % 14 === 6 && m[(i / 14) | 0]) {
          const n = m[(i / 14) | 0];
          B.fell(n, blow(n, ['chest', 'head', 'belly', 'leg'][((i / 14) | 0) % 4], ['Spine2', 'Head', 'Spine1', 'L_Calf'][((i / 14) | 0) % 4]), true);
        }
      },
    },
  };
  window.__bodies = {
    names: Object.keys(S),
    async run(name) {
      const s = S[name];
      if (P.state === 'dead') P.respawn(X, Z, yaw);
      for (const n of [...g.npcs.list]) n.remove();
      w.drops.clear();
      g.vehicles.wanted = 0;
      P.health = P.maxHealth;
      P.teleport(X, Z, yaw);
      P.camera.reset?.(yaw);
      for (let k = 0; k < 60; k++) await C.step();
      const m = [];
      for (const a of s.men) m.push(await man(...a));
      for (let k = 0; k < 20; k++) await C.step();
      const o = {
          hand: (r) => {
            const h = new T.Object3D();
            r.root.add(h);
            r.root.updateMatrixWorld(true);
            h.position.copy(r.root.worldToLocal(r.bone('R_Hand', V())));
            return h;
          },
        },
        off = [],
        thud = [];
      off.push(g.on('body:fall', () => thud.push(k)));
      let k = 0;
      const all = m.length ? m : [P],
        cols = 6,
        shots = Math.ceil(s.n / EVERY),
        cv = document.createElement('canvas'),
        x = cv.getContext('2d');
      cv.width = cols * PW;
      cv.height = Math.ceil(shots / cols) * PH;
      x.font = '13px sans-serif';
      let wide = null,
        cost = [];
      mid.set(0, 0, 0);
      for (const n of all) mid.add(n.position);
      mid.divideScalar(all.length);
      const far = s.far ?? Math.min(6.5, all.length * 0.75 + 2.8);
      for (k = 0; k < s.n; k++) {
        const shot = k % EVERY === 0;
        look = shot
          ? () => {
              if (all.length === 1 && all[0].rig) {
                const q = all[0].rig.bone('Pelvis', V());
                mid.x = q.x;
                mid.z = q.z;
              }
              const c = g.camera;
              c.position.set(mid.x - F[1] * far + F[0] * 0.8, mid.y + 1.7, mid.z + F[0] * far + F[1] * 0.8);
              c.fov = 42;
              c.updateProjectionMatrix();
              c.up.set(0, 1, 0);
              c.lookAt(mid.x, mid.y + 0.6, mid.z);
              c.updateMatrixWorld();
            }
          : null;
        await C.step(
          () => s.do(k, m, o),
          () => {
            if (!shot) return;
            const j = k / EVERY,
              a = (j % cols) * PW,
              b = ((j / cols) | 0) * PH;
            const W = e.canvas.width,
              H = e.canvas.height;
            x.drawImage(e.canvas, 0, 0, W, H, a, b, PW, PH);
            x.fillStyle = '#fff';
            x.fillText(`${Math.round((k / 60) * 100) / 100} s`, a + 4, b + 13);
          },
        );
      }
      look = () => {};
      await C.step(null, () => {
        wide = e.canvas.toDataURL('image/jpeg', 0.9);
      });
      look = null;
      off.forEach((f) => f());
      const L = await o.wait;
      const lying = all.map((n) => {
        const r = n.rig,
          p = r.bone('Pelvis', V()),
          f = g.world.floorAt(p.x, p.z);
        return { stage: n.limp?.fall?.stage ?? null, hip: +(p.y - f).toFixed(2), state: n.state ?? (n.down ? 'down' : 'up') };
      });
      const t0 = C.real.now();
      if (name === 'many') {
        const S0 = m.map((n) => n.limp);
        for (let q = 0; q < 200; q++) for (const l of S0) l?.fall.step(1 / 60);
      }
      return {
        lying,
        thud,
        restMs: name === 'many' ? +((C.real.now() - t0) / 200 / 12).toFixed(4) : undefined,
        gap:
          name === 'behind'
            ? +Math.min(
                ...['L_Foot', 'R_Foot', 'L_Toe0', 'R_Toe0'].map((q) => P.rig.bone(q, V()).setY(0).distanceTo(m[0].rig.bone('Head', V()).setY(0))),
              ).toFixed(2)
            : undefined,
        seen: o.seen,
        own: o.own,
        drop: L
          ? { y: +(L.m.o.position.y - g.world.floorAt(L.m.o.position.x, L.m.o.position.z)).toFixed(3), sleeps: !L.body, now: g.interact.current?.label }
          : undefined,
        state: P.state,
        hp: P.health,
        staggered: P.staggered,
        sheet: cv.toDataURL('image/jpeg', 0.88),
        wide,
      };
    },
  };
}
fs.mkdirSync(OUT, { recursive: true });
const srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5380 + Math.floor(Math.random() * 90), hmr: false } });
await srv.listen();
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: PW * 2, height: PH * 2 }, deviceScaleFactor: 1 });
  p.on('pageerror', (x) => console.log('ERROR', x.message, x.stack?.slice(0, 400)));
  p.on('console', (m) => {
    if (m.type() === 'error' && !/404/.test(m.text())) console.log('error:', m.text().slice(0, 300));
  });
  await p.addInitScript(clock);
  const t0 = Date.now();
  await p.goto(`${srv.resolvedUrls.local[0]}?qa&t=10&crowd=0&notraffic&quality=low`);
  await p.waitForFunction('window.__ready', null, { timeout: 500000 });
  console.log('loaded in', Math.round((Date.now() - t0) / 1000), 's');
  await p.evaluate(() => __clock.take());
  await p.evaluate(stage, { PW, PH, EVERY: +opt('--every', 12), AT: opt('--at', '300,-236,1.5708').split(',').map(Number) });
  const all = await p.evaluate(() => __bodies.names),
    names = av.filter((a, i) => !a.startsWith('--') && !VALUE.includes(av[i - 1]));
  for (const n of names.length ? names : all) {
    const t = Date.now(),
      r = await p.evaluate((n) => __bodies.run(n), n);
    fs.writeFileSync(path.join(OUT, n + '.jpg'), Buffer.from(r.sheet.split(',')[1], 'base64'));
    if (av.includes('--wide')) fs.writeFileSync(path.join(OUT, n + '_wide.jpg'), Buffer.from(r.wide.split(',')[1], 'base64'));
    delete r.sheet;
    delete r.wide;
    console.log(n, `${Math.round((Date.now() - t) / 1000)} s`, JSON.stringify(r));
  }
} finally {
  await b.close();
  await srv.close();
}
process.exit(0);
