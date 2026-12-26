// His hand is there before the thing moves: src/actors/grasp.ts, measured in the real game with a clock moved by hand, 60 steps a second.
// node tools/qa/grasp.mjs [table] [break] [run] [people] [gun [gunrun]] [pics]   nothing = all but pics.   --out dir (work/grasp)   --size 300x300   --only take,lift
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
import { clock } from './clock.mjs';
const ROOT = path.resolve(import.meta.dirname, '../..');
async function stage({ PW, PH, fresh }) {
  const G = await import('/src/actors/grasp.ts' + (fresh ? '?v=' + fresh : '')),
    g = window.__game,
    T = window.THREE,
    P = g.player,
    C = window.__clock,
    I = g.input,
    e = g.engine,
    draw = (window.__draw ??= e.render.bind(e)),
    X = 300.2,
    Z = -236.3,
    v = new T.Vector3();
  let look = null;
  e.dynamic = false;
  e.render = (dt) => {
    if (look) {
      look();
      draw(dt);
    }
  };
  const clear = () => {
      for (const c of [...g.vehicles.list]) if (!c.gone && c.id !== 'mine') c.remove?.();
    },
    floor = (x, z) => g.world.floorAt(x, z),
    steps = async (n, f, h) => {
      for (let i = 0; i < n; i++)
        await C.step(
          () => {
            clear();
            f?.(i);
          },
          () => h?.(i),
        );
    };
  const box = (x, y, z, s = 0.07, l = s) => {
    const o = new T.Mesh(new T.BoxGeometry(l, s, s), new T.MeshStandardMaterial({ color: 0xc2452d }));
    o.position.set(x, y, z);
    g.scene.add(o);
    return o;
  };
  const reset = async (yaw = 0) => {
    for (const k of ['KeyW', 'KeyS', 'ShiftLeft', 'KeyA', 'Space', 'KeyC', 'KeyE']) I.sim(k, false);
    P.respawn(X, Z, yaw);
    g.vehicles.wanted = 0;
    for (const n of [...g.npcs.list]) n.remove();
    P.camera.yaw = yaw;
    P.camera.pitch = -0.1;
    await steps(24);
  };
  const person = async (x, z, yaw, model = 'man_b') => {
    const n = g.npcs.spawn({ id: 'm' + Math.random(), model, x, z, yaw, story: true, name: 'x' });
    for (let i = 0; i < 400 && !n.rig; i++) await C.step(clear);
    await steps(30);
    return n;
  };
  /** One reach: what happened, frame by frame. */ const one = async (o, more = {}) => {
    const who = more.who ?? P,
      r = who.rig,
      out = { t: null, end: null, off: null, ok: null, max: 0, at: '' },
      t0 = g.time,
      had = P.pose,
      pics = more.pics,
      tile = [];
    let prev = null,
      n = 0;
    const at = o.at.isVector3 ? o.at : null,
      touch = () => {
        out.t = g.time - t0;
      };
    const p = G.reach(who, {
      ...o,
      touch: () => {
        touch();
        more.touch?.();
      },
    }).then((ok) => {
      out.ok = ok;
      out.end = g.time - t0;
    });
    const hands = o.how === 'lift' ? [0, 1] : null;
    let was = false;
    for (n = 0; n < (more.n ?? 150) && (out.ok === null || n < (more.min ?? 0)); n++) {
      const shot = pics?.includes(n);
      look = shot
        ? () => {
            const c = g.camera,
              d = more.from ?? [2.2, 1.3, 0.9],
              q = more.mid ?? P.position;
            c.position.set(q.x + d[0], q.y + d[1], q.z + d[2]);
            c.fov = more.fov ?? 40;
            c.updateProjectionMatrix();
            c.up.set(0, 1, 0);
            c.lookAt(q.x, q.y + (more.high ?? 0.85), q.z + (more.dz ?? 0.25));
            c.updateMatrixWorld();
          }
        : null;
      await C.step(
        () => {
          clear();
          more.key?.(n);
        },
        () => {
          if (shot) {
            const k = document.createElement('canvas');
            k.width = PW;
            k.height = PH;
            const x = k.getContext('2d'),
              s = Math.min(e.canvas.width / PW, e.canvas.height / PH);
            x.drawImage(e.canvas, (e.canvas.width - PW * s) / 2, (e.canvas.height - PH * s) / 2, PW * s, PH * s, 0, 0, PW, PH);
            x.fillStyle = '#fff';
            x.font = '13px sans-serif';
            x.fillText(`${Math.round((g.time - t0) * 1000)} ms${out.t !== null ? ' touched' : ''}`, 5, 14);
            tile.push(k);
          }
          if (out.t !== null && !was) {
            was = true;
            const goal = at ?? (o.to ? null : o.at.getWorldPosition(new T.Vector3()));
            const l = [0, 1].map((i) => {
              r.root.updateMatrixWorld();
              return r.root.localToWorld(r.palm(i, new T.Vector3()));
            });
            if (hands) {
              const m = l[0].clone().add(l[1]).multiplyScalar(0.5);
              out.off = m.distanceTo(goal);
            } else if (goal) out.off = Math.min(...l.map((q) => q.distanceTo(goal)));
            else {
              const t = o.to.rig;
              t.root.updateMatrixWorld();
              out.off = Math.min(...l.flatMap((q) => [0, 1].map((i) => q.distanceTo(t.root.localToWorld(t.palm(i, new T.Vector3()))))));
            }
          }
          const now = ['L_Hand', 'R_Hand', 'Pelvis', 'Head'].map((k) => r.bone(k, new T.Vector3()));
          if (prev)
            now.forEach((q, i) => {
              const j = q.clone().sub(prev.a[i]).sub(prev.d[i]).length();
              if (j > out.max) {
                out.max = j;
                out.at = `${['left hand', 'right hand', 'hips', 'head'][i]} at ${(g.time - t0).toFixed(2)}`;
              }
            });
          prev = { a: now, d: prev ? now.map((q, i) => q.clone().sub(prev.a[i])) : now.map(() => new T.Vector3()) };
        },
      );
    }
    look = null;
    await Promise.race([p, C.step()]);
    return { ...out, frames: n, tile, palms: r.palms.map((q) => q.w), pose: P.pose === had, guide: P.guide === null };
  };
  /** Draws the coming frame from the side; the answer, called after it, keeps the picture. */
  const shot = (tile, word, more = {}) => {
    const s0 = g.camera;
    look = () => {
      const c = s0,
        d = more.from ?? [-0.9, 1.3, 2.4],
        q = more.mid ?? P.position;
      c.position.set(q.x + d[0], q.y + d[1], q.z + d[2]);
      c.fov = more.fov ?? 40;
      c.updateProjectionMatrix();
      c.up.set(0, 1, 0);
      c.lookAt(q.x + (more.dx ?? 0.2), q.y + (more.high ?? 0.85), q.z);
      c.updateMatrixWorld();
    };
    return () => {
      const k = document.createElement('canvas');
      k.width = PW;
      k.height = PH;
      const x = k.getContext('2d'),
        s = Math.min(e.canvas.width / PW, e.canvas.height / PH);
      x.drawImage(e.canvas, (e.canvas.width - PW * s) / 2, (e.canvas.height - PH * s) / 2, PW * s, PH * s, 0, 0, PW, PH);
      x.fillStyle = '#fff';
      x.font = '13px sans-serif';
      x.fillText(word(), 5, 14);
      tile.push(k);
      look = null;
    };
  };
  const sheet = (tiles, cols) => {
    const c = document.createElement('canvas');
    c.width = PW * cols;
    c.height = PH * Math.ceil(tiles.length / cols);
    const x = c.getContext('2d');
    tiles.forEach((t, i) => x.drawImage(t, (i % cols) * PW, Math.floor(i / cols) * PH));
    return c.toDataURL('image/jpeg', 0.88);
  };
  window.__g = {
    G,
    P,
    g,
    T,
    X,
    Z,
    floor,
    steps,
    box,
    reset,
    person,
    one,
    sheet,
    shot,
    I,
    eyes: () => {
      look = () => {};
    },
  };
}
const f1 = (x, n = 2) => (x === null || x === undefined ? '-' : x.toFixed(n));
/** The game loaded once, its clock taken. */
export async function open(b, pics, W = 600, H = 600) {
  const srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5480 + Math.floor(Math.random() * 90), hmr: false } });
  await srv.listen();
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  p.on('pageerror', (x) => console.log('ERROR', x.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && !/404|Failed to load/.test(m.text())) console.log('  page:', m.text().slice(0, 300));
  });
  await p.addInitScript(clock);
  await p.goto(`${srv.resolvedUrls.local[0]}?qa&t=10&crowd=0&quality=low&off=nature,heritage,animals,air,tracks,audio${pics ? ',town' : ''}`);
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  await p.evaluate(() => __clock.take());
  return { p, srv };
}
export async function tests(p, av, say = console.log, fresh = 0) {
  av = [...av];
  const opt = (k, d) => {
      const i = av.indexOf(k);
      return i < 0 ? d : av.splice(i, 2)[1];
    },
    OUT = path.resolve(opt('--out', path.join(ROOT, 'work/grasp'))),
    [PW, PH] = opt('--size', '300x300').split('x').map(Number),
    ONLY = opt('--only', 'take,press,turn,lift,give').split(','),
    HIGH = opt('--high', '0.1,0.9,1.6').split(',').map(Number),
    KIND = opt('--kind', 'corolla,hilux,truck,motorbike').split(','),
    ONEC = opt('--case', '')?.split(',').filter(Boolean),
    want = av.length ? av : ['table', 'hold', 'low', 'break', 'run', 'people', 'gun', 'keep', 'bind', 'car'];
  let bad = 0;
  const line = (ok, s) => {
    if (!ok) bad++;
    say((ok ? 'ok   ' : 'BAD  ') + s);
  };
  fs.mkdirSync(OUT, { recursive: true });
  await p.evaluate(stage, { PW, PH, fresh });
  const T = await p.evaluate(() => __g.G.TIMES);
  if (want.includes('table'))
    for (const how of ONLY.filter((h) => h !== 'give'))
      for (const h of HIGH)
        for (const dir of [0, 90, 180, -90]) {
          const r = await p.evaluate(
              async ([how, h, dir]) => {
                const { reset, box, one, floor, X, Z } = __g;
                await reset(0);
                const a = (dir * Math.PI) / 180,
                  x = X + Math.sin(a) * 0.6,
                  z = Z + Math.cos(a) * 0.6,
                  o = box(x, floor(x, z) + h, z),
                  q = await one({ how, at: o.position.clone(), thing: how === 'take' || how === 'lift' ? o : undefined });
                o.removeFromParent();
                delete q.tile;
                return q;
              },
              [how, h, dir],
            ),
            [t1, all1] = T[how],
            t = Math.max(t1, h < 0.5 ? T.take[0] : 0, dir === 180 ? T.turn[0] : 0),
            all = all1 + t - t1;
          line(
            r.ok && r.off < 0.02 && r.pose && r.guide && Math.abs(r.t - t) < t * 0.1 + 0.035 && Math.abs(r.end - all) < all * 0.1 + 0.05,
            `${how} ${h} m ${dir}°: touch ${f1(r.t)} (${t}) end ${f1(r.end)} (${f1(all)}) off ${f1(r.off * 100, 1)} cm, jerk ${f1(r.max * 100, 1)} cm ${r.at}`,
          );
        }
  if (want.includes('table'))
    for (const far of [1.2, 1.7, 2.1, 3]) {
      const r = await p.evaluate(async (far) => {
        const { reset, box, one, floor, X, Z } = __g;
        await reset(0);
        const o = box(X, floor(X, Z + far) + 0.9, Z + far),
          q = await one({ how: 'take', at: o.position.clone(), thing: o });
        o.removeFromParent();
        delete q.tile;
        return q;
      }, far);
      line(r.ok && (far > 2.5 ? r.t < 0.05 : r.off < 0.03), `take from ${far} m: touch ${f1(r.t)} end ${f1(r.end)} off ${f1(r.off * 100, 1)} cm`);
    }
  if (want.includes('hold'))
    for (const h of [0.25, 0.6]) {
      const u = await p.evaluate(
        async ([h, seen]) => {
          const { reset, box, steps, floor, sheet, shot, P, X, Z, g, T, G } = __g;
          await reset(Math.PI / 2);
          const o = box(X + 0.75, floor(X + 0.75, Z) + h, Z, 0.16, 0.16);
          o.scale.z = 14;
          const t0 = g.time,
            y0 = o.position.y,
            tile = [];
          let far = 0,
            top = 0,
            t = null,
            ok = null;
          void G.reach(P, {
            how: 'lift',
            at: o.position.clone().add(new T.Vector3(-0.06, -0.06, 0)),
            thing: o,
            secs: 2.4,
            touch: () => (t = g.time - t0),
          }).then((q) => (ok = q));
          let n = 0;
          for (; n < 200 && ok === null; n++) {
            const k = seen && n % 19 === 0 ? shot(tile, () => `${Math.round((g.time - t0) * 1000)} ms${t !== null ? ' touched' : ''}`) : null;
            await steps(1, null, () => {
              k?.();
              if (t !== null && g.time - t0 < 1.75) {
                const l = [0, 1].map((i) => P.rig.root.localToWorld(P.rig.palm(i, new T.Vector3())).y - (o.position.y - 0.06));
                far = Math.max(far, ...l.map(Math.abs));
              }
              top = Math.max(top, o.position.y - y0);
            });
          }
          o.removeFromParent();
          return { t, end: n / 60, ok, far, top, sheet: seen ? sheet(tile, 4) : null };
        },
        [h, want.includes('pics')],
      );
      line(
        u.ok && u.far < 0.03,
        `beam from ${h} m held for 2.4 s: touch ${f1(u.t)} end ${f1(u.end)}, raised ${f1(u.top)} m, hands at most ${f1(u.far * 100, 1)} cm off it`,
      );
      if (u.sheet) fs.writeFileSync(path.join(OUT, `beam_${h}.jpg`), Buffer.from(u.sheet.split(',')[1], 'base64'));
    }
  if (want.includes('break'))
    for (const key of ['KeyS', 'KeyW', 'Space', 'KeyC', 'KeyE']) {
      const r = await p.evaluate(async (key) => {
        const { reset, box, one, floor, X, Z, I } = __g;
        await reset(0);
        const o = box(X, floor(X, Z + 0.6) + 0.9, Z + 0.6),
          q = await one(
            { how: 'take', at: o.position.clone(), thing: o },
            {
              key: (n) => {
                if (n === 8) I.sim(key, true);
                if (n === 14) I.sim(key, false);
              },
              n: 90,
            },
          );
        o.removeFromParent();
        delete q.tile;
        return q;
      }, key);
      line(
        key === 'KeyE' ? r.ok && r.t !== null : r.ok === false && r.t === null && r.end - 8 / 60 < 0.15,
        `${key} before the touch: ${r.ok}, touched ${r.t !== null}, ended at ${f1(r.end)} (key at 0.13)`,
      );
    }
  /* keys that are down already when he presses E */ if (want.includes('break'))
    for (const [key, dir] of [
      ['KeyW', 0],
      ['KeyW', 60],
      ['KeyW', 90],
      ['KeyW', 150],
      ['KeyS', 0],
      ['KeyA', 0],
      ['KeyD', 0],
    ])
      for (const far of [0.6, 1.1]) {
        const r = await p.evaluate(
          async ([key, dir, far]) => {
            const { reset, box, one, floor, steps, X, Z, I, P } = __g;
            await reset(0);
            I.sim(key, true);
            await steps(14);
            const a = P.yaw + (dir * Math.PI) / 180,
              x = P.position.x + Math.sin(a) * far,
              z = P.position.z + Math.cos(a) * far,
              o = box(x, floor(x, z) + 0.9, z),
              q = await one({ how: 'take', at: o.position.clone(), thing: o });
            I.sim(key, false);
            o.removeFromParent();
            delete q.tile;
            return q;
          },
          [key, dir, far],
        );
        line(r.ok, `${key} held since before, thing ${far} m off at ${dir}°: ${r.ok}, touch ${f1(r.t)} end ${f1(r.end)} off ${f1(r.off * 100, 1)} cm`);
      }
  if (want.includes('low'))
    for (const [how, h, far] of [
      ['take', 0.04, 0.6],
      ['take', 0.04, 1.4],
      ['take', 0.12, 0.6],
      ['turn', 1, 0.6],
    ])
      for (const crawl of [false, true]) {
        const u = await p.evaluate(
          async ([how, h, far, crawl, seen]) => {
            const { reset, box, steps, floor, sheet, shot, P, X, Z, g, T, G } = __g;
            await reset(Math.PI / 2);
            const down = () => {
              P.crouching = true;
              if (crawl) P.rig.steps?.crawl(true);
            };
            await steps(50, down);
            const o = box(X + far, floor(X + far, Z) + h, Z),
              t0 = g.time,
              tile = [];
            let t = null,
              ok = null,
              off = null;
            void G.reach(P, {
              how,
              at: o.position.clone(),
              thing: how === 'take' ? o : undefined,
              touch: () => {
                t = g.time - t0;
              },
            }).then((q) => (ok = q));
            let n = 0;
            for (; n < 150 && ok === null; n++) {
              const k = seen && n % 9 === 0 ? shot(tile, () => `${Math.round((g.time - t0) * 1000)} ms${t !== null ? ' touched' : ''}`) : null;
              await steps(1, down, () => {
                k?.();
                if (t !== null && off === null)
                  off = Math.min(...[0, 1].map((i) => P.rig.root.localToWorld(P.rig.palm(i, new T.Vector3())).distanceTo(o.position)));
              });
            }
            P.crouching = false;
            P.rig.steps?.crawl(false);
            o.removeFromParent();
            return { t, end: n / 60, ok, off, sheet: seen ? sheet(tile, 4) : null };
          },
          [how, h, far, crawl, want.includes('pics')],
        );
        line(
          u.ok && u.off < 0.03,
          `${crawl ? 'on hands and knees' : 'crouched'}, ${how} ${h} m high, ${far} m off: touch ${f1(u.t)} end ${f1(u.end)} off ${f1(u.off * 100, 1)} cm`,
        );
        if (u.sheet) fs.writeFileSync(path.join(OUT, `low_${how}_${h}_${far}_${crawl ? 'crawl' : 'crouch'}.jpg`), Buffer.from(u.sheet.split(',')[1], 'base64'));
      }
  if (want.includes('run'))
    for (const h of [0.1, 0.9]) {
      const r = await p.evaluate(async (h) => {
        const { reset, box, one, floor, steps, P, X, Z, I } = __g;
        await reset(Math.PI / 2);
        const o = box(X + 5, floor(X + 5, Z + 0.1) + h, Z + 0.1);
        I.sim('KeyW', true);
        for (let i = 0; i < 200 && P.position.x < X + 3.6; i++) await steps(1);
        let slow = 9;
        const q = await one(
          { how: 'take', at: o.position.clone(), thing: o },
          {
            key: () => {
              const w = Math.hypot(P.velocity.x, P.velocity.z);
              if (w < slow) slow = w;
              (window.__v ??= []).push(w.toFixed(1));
            },
          },
        );
        I.sim('KeyW', false);
        o.removeFromParent();
        delete q.tile;
        return { ...q, slow, v: window.__v.splice(0).join(' ') };
      }, h);
      line(
        r.ok && r.slow > 2 && r.end < 0.85,
        `running, ${h} m: touch ${f1(r.t)} end ${f1(r.end)} off ${f1(r.off * 100, 1)} cm, slowest ${f1(r.slow)} m/s, ${process.env.V ? r.v : ''} jerk ${f1(r.max * 100, 1)} cm ${r.at}`,
      );
    }
  if (want.includes('gun')) {
    const u = await p.evaluate(
      async ([run, seen]) => {
        const { reset, floor, steps, person, sheet, P, X, Z, g, I, T, shot } = __g,
          { combat } = await import('/src/combat/index.ts'),
          { next } = await import('/src/core/next.ts'),
          had = next.version;
        next.version = 'aim';
        next.use(g, true);
        const W = combat(g);
        W.guns.clear();
        W.drops.clear();
        await reset(Math.PI / 2);
        const from = new T.Object3D(),
          d = run ? 5 : 0.7;
        from.position.set(X + d, floor(X + d, Z) + 0.4, Z + 0.1);
        from.rotation.set(0, 1, 1.3);
        const L = await W.drops.drop('ak', 17, from);
        await steps(110);
        const q = { lies: L.m.o.position.y - floor(X + d, Z) };
        if (run) {
          I.sim('KeyW', true);
          for (let i = 0; i < 200 && P.position.x < X + 3.75; i++) await steps(1);
        }
        const t0 = g.time;
        let gone = null,
          has = null,
          slow = 9;
        I.sim('KeyE', true);
        const tile = [];
        for (let n = 0; n < 72; n++) {
          if (n === 3) I.sim('KeyE', false);
          const k = seen && n % 9 === 0 ? shot(tile, () => `${Math.round((g.time - t0) * 1000)} ms${gone !== null ? ' taken' : ''}`) : null;
          await steps(1, null, () => {
            k?.();
            if (gone === null && !W.drops.list.includes(L)) {
              gone = g.time - t0;
              q.off = Math.min(...[0, 1].map((i) => P.rig.root.localToWorld(P.rig.palm(i, new T.Vector3())).distanceTo(L.m.o.position)));
            }
            if (has === null && W.guns.now) has = g.time - t0;
            if (n < 40) slow = Math.min(slow, Math.hypot(P.velocity.x, P.velocity.z));
          });
        }
        I.sim('KeyW', false);
        W.guns.clear();
        next.use(g, false);
        next.version = had;
        return { ...q, gone, has, slow, sheet: seen ? sheet(tile, 4) : null };
      },
      [want.includes('gunrun'), want.includes('pics')],
    );
    line(
      u.gone !== null && u.off < (want.includes('gunrun') ? 0.15 : 0.08) && u.has - u.gone < 0.65,
      `gun from the ground (lies ${f1(u.lies)} m high): taken ${f1(u.gone)}, in his hands ${f1(u.has)}, hand ${f1(u.off * 100, 1)} cm off, slowest ${f1(u.slow)} m/s`,
    );
    if (u.sheet) fs.writeFileSync(path.join(OUT, `gun${want.includes('gunrun') ? '_run' : ''}.jpg`), Buffer.from(u.sheet.split(',')[1], 'base64'));
  }
  /* into a car and out of it: which way, how long, never through metal */ if (want.includes('car')) {
    const CASE = [
      ['left'],
      ['right'],
      ['behind'],
      ['front'],
      ['left', 'L'],
      ['right', 'R'],
      ['behind', 'L'],
      ['left', 'LR'],
      ['left', '', 'side'],
      ['left', '', 'rolls'],
    ].filter((c, i) => !ONEC.length || ONEC.includes(String(i)));
    for (const kind of KIND)
      for (const [from, wall = '', odd = ''] of CASE) {
        const r = await p.evaluate(
          async ([kind, from, wall, odd, seen, old, why]) => {
            const { reset, steps, floor, sheet, shot, P, X, Z, g, T, I } = __g,
              { next } = await import('/src/core/next.ts');
            await reset(0);
            next.use(g, !old);
            window.__why = why;
            const c = g.vehicles.spawn(kind, { x: X + 8, z: Z - 3, y: floor(X + 8, Z - 3), yaw: 0, id: 'mine' });
            await steps(50);
            const M = c.model,
              hw = M.hw,
              hl = M.hl,
              W = g.physics.world,
              walls = [],
              word = [],
              out = { glide: false, inside: 0, max: 0, at: '' };
            const L = (s) => {
              const q = c.position.clone().addScaledVector(c.left, s * (hw + 0.55));
              walls.push(g.physics.staticBox(q.x, q.y + 1, q.z, 0.12, 1.5, hl + (wall === 'LR' ? 0 : -0.4), c.yaw));
            };
            if (wall.includes('L')) L(1);
            if (wall.includes('R')) L(-1);
            const put = { left: [hw + 1, -0.6], right: [-hw - 1, -0.6], behind: [0.2, -hl - 1], front: [0.2, hl + 1] }[from];
            if (wall && from !== 'behind') put[0] += Math.sign(put[0]) * 0.1;
            const q = c.position.clone().addScaledVector(c.left, put[0]).addScaledVector(c.fwd, put[1]);
            P.teleport(q.x, q.z, Math.atan2(c.position.x - q.x, c.position.z - q.z), floor(q.x, q.z));
            P.camera.yaw = P.yaw;
            await steps(20);
            if (odd === 'side') {
              c.body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -1.5), true);
              await steps(60);
              const e = c.position.clone().addScaledVector(new T.Vector3(1, 0, 0), M.box.max.y * 0 + hw + 1.2);
              P.teleport(e.x, e.z, 0, floor(e.x, e.z));
              await steps(10);
            }
            if (odd === 'rolls') c.body.setLinvel({ x: 0, y: 0, z: 1.6 }, true);
            const toast = g.ui.toast;
            g.ui.toast = (a) => {
              const s = Array.isArray(a) ? a[0] : a;
              if (/room/.test(s)) word.push(s);
            };
            const tile = [],
              bone = (k) => c.root.worldToLocal(P.rig.bone(k, new T.Vector3())),
              side = () => (P.guide?.hand ? (P.guide.side ? -1 : 1) : null);
            let t0 = g.time,
              prev = null,
              door = null,
              sd = null;
            const watch = (o) => {
              if (P.reach.slide) out.glide = true;
              sd ??= side() ?? P.board?.side ?? null;
              const h = bone('Pelvis'),
                C = c.cabin?.(),
                going = P.board && !P.board.done && P.board.t < P.board.dur;
              if (door === null && (P.guide?.hand || P.board) && (o || Math.hypot(P.guide.x - P.position.x, P.guide.z - P.position.z) < 0.16))
                door = g.time - t0;
              if (
                C?.door &&
                Math.abs(h.x) < hw - 0.05 &&
                Math.abs(h.z) < hl &&
                h.y > 0 &&
                (!P.board || (going && (!o || P.board.t > 0.1) && P.board.t < P.board.dur * (o ? 0.7 : 0.5))) &&
                C.open(sd ?? 1) < 0.4 &&
                (P.board || P.state !== 'vehicle')
              )
                out.inside++;
              const now = ['Pelvis', 'Head', 'L_Hand', 'R_Hand'].map((k) => P.rig.bone(k, new T.Vector3()));
              if (prev)
                now.forEach((x, i) => {
                  const j = x.clone().sub(prev.a[i]).sub(prev.d[i]).length();
                  if (j > out.max) {
                    out.max = j;
                    out.at = `${['hips', 'head', 'left hand', 'right hand'][i]} ${o ? 'out' : 'in'} ${(g.time - t0).toFixed(2)}${
                      window.__why
                        ? ' ' +
                          JSON.stringify({
                            w: P.rig.palms.map((q) => q.w.toFixed(2)),
                            was: prev.w,
                            miss: P.rig.palms.map((q) => q.miss?.toFixed(2)),
                            p: P.rig.palms.map((q) =>
                              q.p
                                .toArray()
                                .map((x) => x.toFixed(2))
                                .join(),
                            ),
                            pp: prev.p,
                            h: prev.a.map((x) =>
                              P.root
                                .worldToLocal(x.clone())
                                .toArray()
                                .map((x) => x.toFixed(2))
                                .join(),
                            ),
                            now: now.map((x) =>
                              P.root
                                .worldToLocal(x.clone())
                                .toArray()
                                .map((x) => x.toFixed(2))
                                .join(),
                            ),
                            bt: P.board?.t.toFixed(2),
                          })
                        : ''
                    }`;
                  }
                });
              prev = {
                w: P.rig.palms.map((q) => q.w.toFixed(2)),
                p: P.rig.palms.map((q) =>
                  q.p
                    .toArray()
                    .map((x) => x.toFixed(2))
                    .join(),
                ),
                a: now,
                d: prev ? now.map((x, i) => x.clone().sub(prev.a[i])) : now.map(() => new T.Vector3()),
              };
            };
            const run = async (o, most) => {
              let ended = null;
              for (let n = 0; n < most; n++) {
                if (n === 1) I.sim('KeyF', true);
                if (n === 4) I.sim('KeyF', false);
                const k =
                  seen && n % (o ? 10 : 14) === 0 && tile.length < (o ? 32 : 20)
                    ? shot(tile, () => `${o ? 'out' : 'in'} ${Math.round((g.time - t0) * 1000)} ms`, {
                        mid: c.position.clone().add(new T.Vector3(0, 0, c.spec.seat[2])),
                        from: [(sd ?? (from === 'right' ? -1 : 1)) * (hw + 4), 2.6, c.spec.seat[2] > 1 ? -4 : 3.4],
                        fov: 38,
                      })
                    : null;
                await steps(1, null, () => {
                  k?.();
                  watch(o);
                });
                if (word.length && n > 6) break;
                if ((o ? P.state === 'foot' : P.state === 'vehicle') && !P.reach.slide && (!P.board || P.board.done || P.board.t >= P.board.dur)) {
                  ended ??= g.time - t0;
                  if (n > 10 && g.time - t0 > ended + 0.3) break;
                }
              }
              return ended;
            };
            const y = { in: await run(false, 700) };
            y.door = door;
            y.side = sd;
            const st = P.state;
            if (st === 'vehicle' && !odd) {
              await steps(30);
              out.maxIn = [out.max, out.at];
              out.max = 0;
              prev = null;
              t0 = g.time;
              door = sd = null;
              y.out = await run(true, 300);
              y.off = Math.hypot(P.position.x - c.position.x, P.position.z - c.position.z) - hw;
            }
            if (from === 'front' && st === 'foot')
              out.why = [
                [1, 1],
                [0, 1],
                [-1, 1],
                [1, 0],
                [-1, 0],
              ]
                .map(([a, e]) => {
                  const C = c.spec.seat[2],
                    l = a * (hw + 0.5),
                    z = e ? hl + 0.5 : C - 0.2,
                    q = g.vehicles.stand(c, l, z),
                    y = c.position.clone().addScaledVector(c.left, l).addScaledVector(c.fwd, z);
                  return `${a},${e}:${q ? 'free' : 'no'} ground ${g.physics.groundY(y.x, c.position.y + 1.6, y.z, 5)?.toFixed(2)} car ${c.position.y.toFixed(2)}`;
                })
                .join(' | ');
            g.ui.toast = toast;
            I.sim('KeyF', false);
            if (P.vehicle) g.vehicles.exit();
            for (const w of walls) W.removeCollider(w, false);
            c.remove();
            next.use(g, false);
            await steps(5);
            return { ...y, ...out, st, word, sheet: seen ? sheet(tile, 6) : null };
          },
          [kind, from, wall, odd, want.includes('pics'), want.includes('old'), want.includes('why')],
        );
        const bike = kind === 'motorbike',
          no = wall === 'LR',
          ok = no
            ? r.word.length > 0 && r.st === 'foot'
            : odd
              ? r.st === 'vehicle' || r.st === 'foot'
              : r.st === 'vehicle' &&
                (bike || !r.glide) &&
                r.inside === 0 &&
                r.out !== null &&
                r.out < (kind === 'truck' ? 1.8 : 1.5) + (wall === 'L' ? 0.5 : 0);
        line(
          ok,
          `${kind} from ${from}${wall ? `, wall ${wall}` : ''}${odd ? `, ${odd}` : ''}: ${r.word[0] ? r.word[0] + ' ' + (r.why ?? '') : r.st === 'vehicle' ? `in by ${r.side === 1 ? 'left' : r.side === -1 ? 'right' : '-'} after ${f1(r.in)} s, from the door ${f1(r.in - r.door)}, out ${f1(r.out)}` : r.st}${r.glide ? ', GLIDES' : ''}${r.inside ? `, ${r.inside} frames in metal` : ''}, jerk ${f1((r.maxIn?.[0] ?? r.max) * 100, 1)} ${r.maxIn?.[1] ?? r.at} / ${f1(r.max * 100, 1)} ${r.at}`,
        );
        if (r.sheet) fs.writeFileSync(path.join(OUT, `car_${kind}_${from}${wall}${odd}.jpg`), Buffer.from(r.sheet.split(',')[1], 'base64'));
      }
  }
  /* a rifle he keeps: out of other hands, up before his chest, into his eyes, without a jump */ if (want.includes('keep'))
    for (const h of [0.55, 0.95])
      for (const real of want.includes('pics') ? [false, true] : [false]) {
        const u = await p.evaluate(
          async ([h, seen, real]) => {
            const { reset, steps, floor, sheet, shot, P, X, Z, g, T, G } = __g,
              { next } = await import('/src/core/next.ts'),
              { link } = await import('/src/combat/view/link.ts'),
              { combat } = await import('/src/combat/index.ts'),
              { gunModel } = await import('/src/combat/models.ts'),
              W = combat(g),
              had = next.version;
            next.version = 'new';
            next.use(g, true);
            await reset(Math.PI / 2);
            W.guns.clear();
            const m = await gunModel(g, 'enfield'),
              o = m.o;
            g.engine.adopt(o);
            g.scene.add(o);
            o.position.set(X + 0.75, floor(X + 0.75, Z) + h, Z);
            o.rotation.set(-1.2, 0.5, 0, 'YXZ');
            await steps(10);
            const tile = [],
              q = { t: null, gone: null, view: null, move: 0, at: '', off: 0, hand: 0 },
              t0 = g.time;
            let was = null,
              was2 = null;
            void G.reach(P, {
              how: 'take',
              at: () => o.localToWorld(new T.Vector3(0, 0, 0.12)),
              touch: () => {
                q.t = g.time - t0;
              },
            });
            let begun = false;
            for (let n = 0; n < 150; n++) {
              if (q.t !== null && !begun) {
                begun = true;
                void G.keep(P, o, () => {
                  q.ready = g.time - t0;
                  void W.guns.give('enfield', { rounds: 3, spare: 0, draw: true });
                }).then(() => (q.gone = g.time - t0));
              }
              const word = () => `${Math.round((g.time - t0) * 1000)} ms${q.gone !== null ? ' own' : begun ? ' kept' : ''}`,
                pic = seen && n > 20 && n % 4 === 0 && tile.length < 24,
                k = pic ? shot(tile, word, real ? {} : { from: [2.1, 1.2, 1.1] }) : null;
              if (pic && real) __g.eyes();
              await steps(1, null, () => {
                k?.();
                const now = o.parent ? o : W.guns.now?.held.o;
                if (now && link.cam.into < 0.8) {
                  now.updateWorldMatrix(true, false);
                  const at = now.localToWorld(new T.Vector3(0, 0, 0.12));
                  if (n > 20) q.hand = Math.max(q.hand ?? 0, was2 ? P.rig.root.worldToLocal(P.rig.bone('R_Hand', new T.Vector3())).distanceTo(was2) : 0);
                  was2 = P.rig.root.worldToLocal(P.rig.bone('R_Hand', new T.Vector3()));
                  if (was) {
                    const j = at.distanceTo(was);
                    if (j > q.move) {
                      q.move = j;
                      q.at = (g.time - t0).toFixed(2);
                    }
                  }
                  was = at.clone();
                  if (begun && o.parent && !q.ready)
                    q.off = Math.max(
                      q.off,
                      Math.min(
                        ...[0, 1].map((i) => {
                          const h = now.worldToLocal(P.rig.root.localToWorld(P.rig.palm(i, new T.Vector3())));
                          h.z -= Math.max(-0.05, Math.min(0.15, h.z));
                          return h.length();
                        }),
                      ),
                    );
                }
                if (q.view === null && link.cam.into > 0.8) q.view = g.time - t0;
              });
            }
            W.guns.clear();
            o.removeFromParent();
            next.use(g, false);
            next.version = had;
            await steps(5);
            return { ...q, tile: 0, sheet: seen ? sheet(tile, 6) : null };
          },
          [h, want.includes('pics'), real],
        );
        line(
          u.gone !== null && u.off < 0.06 && u.move < 0.12 && u.hand < 0.12 && u.gone - u.t < 1.3,
          `rifle kept, ${real ? ' (his view)' : ''} from ${h} m: touch ${f1(u.t)}, up ${f1(u.ready)}, in his eyes ${f1(u.view)}, gone ${f1(u.gone)}; hand at most ${f1(u.off * 100, 1)} cm off it, moves at most ${f1(u.move * 100, 1)} cm a picture at ${u.at}; right hand at most ${f1(u.hand * 100, 1)} cm`,
        );
        if (u.sheet) fs.writeFileSync(path.join(OUT, `keep_${h}${real ? '_eyes' : ''}.jpg`), Buffer.from(u.sheet.split(',')[1], 'base64'));
      }
  /* Kaka Qurban hands him the rifle, mission one: both hands on it before the old man lets go */ if (want.includes('kaka'))
    for (const [far, off, key] of [
      [1.3, 0],
      [1.9, 50],
      [1.6, -60],
      [1.2, 10, 'KeyD'],
    ].filter((q) => !ONEC?.length || ONEC.includes(String(q[0]))))
      for (const see of want.includes('pics') ? ['side', 'other', 'player'] : ['']) {
        const u = await p.evaluate(
          async ([far, off, see, fresh, key]) => {
            const { reset, steps, sheet, shot, P, X, Z, g, T, I } = __g,
              G = fresh > 1 ? __g.G : await import('/src/actors/grasp.ts'),
              { next } = await import('/src/core/next.ts'),
              { link } = await import('/src/combat/view/link.ts'),
              { combat } = await import('/src/combat/index.ts'),
              { KAKA_AT } = await import('/src/game/sangar/missions/01_night/place.ts'),
              { Kaka } = await import('/src/game/sangar/missions/01_night/street_kaka.ts' + (fresh ? '?v=' + fresh : '')),
              W = combat(g),
              had = next.version,
              was = { ...KAKA_AT },
              each = [],
              after = [];
            next.version = 'new';
            next.use(g, true);
            await reset(Math.PI / 2);
            W.guns.clear();
            Object.assign(KAKA_AT, { x: X + 1, z: Z, yaw: -Math.PI / 2 });
            const k = new Kaka({
                g,
                person: (id, model, name, s, o) => g.npcs.spawn({ id, model, name: name[0], x: s.x, z: s.z, y: s.y, yaw: s.yaw, story: true, look: o.look }),
                after: (f) => after.push(f),
                each: (f) => each.push(f),
              }),
              run = () => each.forEach((f) => f(1 / 60));
            for (let i = 0; i < 300 && !(k.h.rig && k.rifle); i++) await steps(1);
            k.stage = 'out';
            k.way = 1.89;
            const a = (off * Math.PI) / 180,
              h = k.h.position,
              K0 = { x: X + 1 - 1.9, z: Z };
            P.respawn(K0.x - Math.cos(a) * far, K0.z + Math.sin(a) * far, Math.PI / 2 + a);
            P.camera.yaw = Math.PI / 2 + a + 0.4;
            P.camera.pitch = -0.24;
            for (let i = 0; i < 500 && k.stage !== 'offers'; i++) await steps(1, run);
            await steps(20, run);
            const o = k.gun,
              tile = [],
              q = { t: null, ready: null, gone: null, view: null, move: 0, at: '', off: 0, foot: 0, hand: [0, 0], when: ['', ''], gap: 0 },
              t0 = g.time,
              r = P.rig,
              w = () => g.time - t0;
            let pg = null,
              ph = [null, null],
              begun = false;
            void G.reach(P, {
              how: 'both',
              at: o,
              touch: () => {
                q.t = w();
              },
            });
            for (let n = 0; n < 190; n++) {
              if (q.t !== null && !begun) {
                begun = true;
                k.give();
                if (key) I.sim(key, true);
                void G.keep(P, o, () => {
                  q.ready = w();
                  void W.guns.give('enfield', { rounds: 3, spare: 0, draw: true });
                }).then(() => (q.gone = w()));
              }
              const word = () => `${Math.round(w() * 1000)} ms${q.gone !== null ? ' own' : begun ? ' both' : ''}`,
                pic = see && n > 6 && n % 6 === 0 && tile.length < 24,
                m = h.clone().lerp(P.position, 0.5),
                sn = Math.sin(P.yaw),
                cs = Math.cos(P.yaw),
                sg = see === 'side' ? 1 : -1,
                s = pic
                  ? shot(tile, word, see === 'player' ? {} : { from: [sg * cs * 2.6 + sn * 0.7, 1.35, -sg * sn * 2.6 + cs * 0.7], mid: m, dx: 0, fov: 42 })
                  : null;
              if (pic && see === 'player') __g.eyes();
              await steps(1, run, () => {
                s?.();
                r.root.updateMatrixWorld();
                const now = o.parent && q.gone === null ? o : W.guns.now?.held.o;
                if (now && link.cam.into < 0.8) {
                  now.updateWorldMatrix(true, false);
                  const at = now.localToWorld(new T.Vector3(0, 0, 0.2));
                  if (pg) {
                    const j = at.distanceTo(pg);
                    if (j > q.move) {
                      q.move = j;
                      q.at = w().toFixed(2);
                    }
                  }
                  pg = at;
                  for (const i of [0, 1]) {
                    const x = r.root.worldToLocal(r.bone(i ? 'R_Hand' : 'L_Hand', new T.Vector3()));
                    if (ph[i]) {
                      const j = x.distanceTo(ph[i]);
                      if (j > q.hand[i]) {
                        q.hand[i] = j;
                        q.when[i] = w().toFixed(2);
                      }
                    }
                    ph[i] = x;
                    if (begun && q.gone === null) {
                      if (r.palms[i].miss > q.off) {
                        q.off = r.palms[i].miss;
                        q.gap = w().toFixed(2) + ' ' + i;
                      }
                    }
                  }
                }
                if (W.guns.now && !q.arm && q.gone !== null) {
                  const O = W.guns.now.held.o;
                  O.updateWorldMatrix(true, false);
                  const Q = O.getWorldQuaternion(new T.Quaternion()).invert(),
                    R = r.root.getWorldQuaternion(new T.Quaternion()),
                    f = (v) => v.toArray().map((x) => +x.toFixed(2));
                  q.arm =
                    JSON.stringify(
                      [0, 1].map((i) => [
                        f(O.worldToLocal(r.root.localToWorld(r.palms[i].p.clone()))),
                        f(r.palms[i].f.clone().applyQuaternion(R).applyQuaternion(Q)),
                        f(r.palms[i].n.clone().applyQuaternion(R).applyQuaternion(Q)),
                      ]),
                    ) +
                    ' gun ' +
                    f(O.position) +
                    f(new T.Vector3(0, 0, 1).applyQuaternion(O.quaternion));
                }
                if (q.view === null && link.cam.into > 0.8) q.view = w();
              });
            }
            if (key) I.sim(key, false);
            W.guns.clear();
            o.removeFromParent();
            after.forEach((f) => f());
            k.h.remove();
            Object.assign(KAKA_AT, was);
            next.use(g, false);
            next.version = had;
            await steps(5);
            return { ...q, sheet: see ? sheet(tile, 6) : null };
          },
          [far, off, see, fresh, key],
        );
        line(
          u.gone !== null && u.off < 0.04 && u.move < (key ? 0.12 : 0.07) && Math.max(...u.hand) < 0.1,
          `rifle from Kaka ${see}, ${far} m, ${off}°${key ? ', ' + key + ' held' : ''}: touch ${f1(u.t)}, own ${f1(u.ready)}, gone ${f1(u.gone)}, in his eyes ${f1(u.view)}; hands at most ${f1(u.off * 100, 1)} cm off it at ${u.gap}, it moves at most ${f1(u.move * 100, 1)} cm a picture at ${u.at}; left hand ${f1(u.hand[0] * 100, 1)} at ${u.when[0]}, right ${f1(u.hand[1] * 100, 1)} at ${u.when[1]}`,
        );
        if (ONEC?.length) say(u.arm);
        if (u.sheet) fs.writeFileSync(path.join(OUT, `kaka_${far}_${see}.jpg`), Buffer.from(u.sheet.split(',')[1], 'base64'));
      }
  /* binds his arm: src/actors/bind.ts */ if (want.includes('bind'))
    for (const as of ['stands', 'crouches', 'walks', 'stops']) {
      const u = await p.evaluate(
        async ([as, seen, fresh]) => {
          const { reset, steps, sheet, shot, P, I, g, T } = __g,
            B = await import('/src/actors/bind.ts' + (fresh ? '?v=' + fresh : ''));
          await reset(Math.PI / 2);
          if (as === 'crouches') {
            P.crouching = true;
            await steps(40);
          }
          if (as === 'walks') {
            P.walking = true;
            I.sim('KeyW', true);
            await steps(40);
          }
          const r = P.rig,
            had = P.pose,
            t0 = g.time,
            tile = [],
            q = { max: 0, at: '', near: 9, ok: null, end: null, k: 0 },
            n = B.bind(P, 3);
          void n.done.then((ok) => {
            q.ok = ok;
            q.end = g.time - t0;
          });
          let prev = null;
          for (let i = 0; i < 215; i++) {
            if (as === 'stops' && i === 80) n.stop();
            const k =
              seen && i % 12 === 5 && tile.length < 18
                ? shot(tile, () => `${Math.round((g.time - t0) * 1000)} ms`, { from: [1.0, 0.45, -0.55], high: as === 'crouches' ? 0.75 : 1.1, dx: 0, fov: 34 })
                : null;
            await steps(
              1,
              () => {
                if (as === 'crouches') P.crouching = true;
              },
              () => {
                k?.();
                const now = ['L_Hand', 'R_Hand', 'Head'].map((b) => r.bone(b, new T.Vector3())),
                  e = r.bone('L_Forearm', new T.Vector3());
                if (n.k > 0.2 && n.k < 0.7 && as !== 'stops') {
                  const x = new T.Vector3();
                  new T.Line3(e, now[0]).closestPointToPoint(r.root.localToWorld(r.palm(1, new T.Vector3())), true, x);
                  q.near = Math.min(q.near, x.distanceTo(r.root.localToWorld(r.palm(1, new T.Vector3()))));
                }
                if (prev)
                  now.forEach((x, j) => {
                    const d = x.clone().sub(prev.a[j]).sub(prev.d[j]).length();
                    if (d > q.max) {
                      q.max = d;
                      q.at = `${['left hand', 'right hand', 'head'][j]} ${(g.time - t0).toFixed(2)}`;
                    }
                  });
                prev = { a: now, d: prev ? now.map((x, j) => x.clone().sub(prev.a[j])) : now.map(() => new T.Vector3()) };
              },
            );
          }
          I.sim('KeyW', false);
          P.walking = false;
          P.crouching = false;
          const back = P.pose === had && r.palms.every((o) => o.w === 0);
          let left = 0;
          r.root.traverse((o) => {
            if (o.geometry?.userData?.wound) left++;
          });
          n.clear();
          await steps(5);
          let after = 0;
          r.root.traverse((o) => {
            if (o.geometry?.userData?.wound) after++;
          });
          return { ...q, back, left, after, sheet: seen ? sheet(tile, 6) : null };
        },
        [as, want.includes('pics'), fresh],
      );
      line(
        (as === 'stops' ? u.ok === false && u.left === 0 : u.ok === true && Math.abs(u.end - 3) < 0.05 && u.left === 1) && u.back && !u.after && u.max < 0.06,
        `${as} and binds his arm: ${u.ok} after ${f1(u.end)} s, hand ${as === 'stops' ? '-' : f1(u.near * 100, 1)} cm from the arm at the nearest, jerk ${f1(u.max * 100, 1)} cm ${u.at}, given back ${u.back}, cloth stays ${u.left}, taken off ${u.after === 0}`,
      );
      if (u.sheet) fs.writeFileSync(path.join(OUT, `bind_${as}.jpg`), Buffer.from(u.sheet.split(',')[1], 'base64'));
    }
  if (want.includes('people')) {
    for (const who of ['jan', 'other']) {
      const r = await p.evaluate(async (who) => {
        const { reset, box, one, person, P, X, Z, g } = __g;
        await reset(0);
        const n = await person(X, Z + 1.15, Math.PI),
          o = box(X, 1, Z),
          a = who === 'jan' ? P : n,
          b = who === 'jan' ? n : P;
        a.rig.root.updateMatrixWorld();
        o.position.copy(a.rig.root.localToWorld(a.rig.palm(1, o.position)));
        const q = await one({ how: 'give', at: o, to: b, thing: o }, { who: a });
        q.kept = n.held?.o === o;
        o.removeFromParent();
        delete q.tile;
        return q;
      }, who);
      line(
        r.ok && r.off < 0.06 && (who !== 'jan' || r.kept),
        `${who} gives: touch ${f1(r.t)} end ${f1(r.end)} hands ${f1(r.off * 100, 1)} cm apart, stays with him ${r.kept}`,
      );
    }
    {
      const r = await p.evaluate(async () => {
        const { reset, box, one, person, floor, X, Z } = __g;
        await reset(0);
        const n = await person(X + 3, Z, 0),
          o = box(X + 3, floor(X + 3, Z + 0.55) + 0.1, Z + 0.55),
          q = await one({ how: 'take', at: o.position.clone(), thing: o }, { who: n });
        o.removeFromParent();
        delete q.tile;
        return q;
      });
      line(r.ok && r.off < 0.03, `another man takes: touch ${f1(r.t)} end ${f1(r.end)} off ${f1(r.off * 100, 1)} cm`);
    }
    {
      const r = await p.evaluate(async () => {
        const { reset, box, one, person, floor, X, Z } = __g;
        await reset(0);
        const n = await person(X + 120, Z, 0),
          o = box(X + 120, floor(X + 120, Z + 0.55) + 0.9, Z + 0.55),
          q = await one({ how: 'press', at: o.position.clone() }, { who: n, n: 300 });
        o.removeFromParent();
        delete q.tile;
        return q;
      });
      line(r.ok && r.end < 2.2, `a man 120 m away presses: end ${f1(r.end)}`);
    }
  }
  if (
    want.includes('pics') &&
    !want.includes('gun') &&
    !want.includes('hold') &&
    !want.includes('low') &&
    !want.includes('car') &&
    !want.includes('keep') &&
    !want.includes('kaka') &&
    !want.includes('bind')
  ) {
    for (const how of ONLY)
      for (const h of how === 'give' ? [1.05] : how === 'press' || how === 'turn' ? [0.9, 1.4] : [0.1, 0.9]) {
        const u = await p.evaluate(
          async ([how, h, all]) => {
            const { reset, box, one, person, sheet, floor, P, X, Z } = __g;
            await reset(0);
            const n = Math.ceil((all + 0.15) * 60),
              pics = Array.from({ length: 8 }, (_, i) => Math.round((i * n) / 7));
            let o, to;
            if (how === 'give') {
              to = await person(X, Z + 1.15, Math.PI);
              o = box(X, 1, Z);
              P.rig.root.updateMatrixWorld();
              o.position.copy(P.rig.root.localToWorld(P.rig.palm(1, o.position)));
            } else o = box(X, floor(X, Z + 0.6) + h, Z + 0.6, how === 'lift' ? 0.16 : 0.07, how === 'lift' ? 1.6 : 0.12);
            const q = await one(
              { how, at: to ? o : o.position.clone(), thing: how === 'press' || how === 'turn' ? undefined : o, to },
              { pics, n: n + 1, min: n + 1, dz: 0.45 },
            );
            o.removeFromParent();
            return sheet(q.tile, 4);
          },
          [how, h, T[how][1]],
        );
        fs.writeFileSync(path.join(OUT, `${how}_${h}.jpg`), Buffer.from(u.split(',')[1], 'base64'));
        say(`picture ${how}_${h}.jpg`);
      }
  }
  say(bad ? `${bad} BAD` : 'ALL GOOD');
  return bad;
}
if (process.argv[1] === import.meta.filename) {
  const av = process.argv.slice(2),
    b = await launch();
  let bad = 1,
    s;
  try {
    s = await open(b, av.includes('pics'));
    bad = await tests(s.p, av);
  } finally {
    await b.close();
    await s?.srv.close();
  }
  process.exit(bad ? 1 : 0);
}
