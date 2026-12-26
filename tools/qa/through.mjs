// What reaches the eye and the hand, old and new version side by side, in numbers from the game's own camera (the test fight, src/core/next.ts). Works without a graphics chip.
// node tools/qa/through.mjs [share trail mouse jump drop start speed stop change wall kneel climb stairs key lock] [--out dir] [--only new] [--pics]
//   nothing = all scenes; --pics also draws whole pictures of the new version (about a minute each); link.gun is written by hand, no gun is needed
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
  OUT = path.resolve(opt('--out', 'work/through')),
  PICS = av.includes('--pics'),
  names = av.filter((a, i) => !a.startsWith('--') && !['--out', '--only'].includes(av[i - 1]));
fs.mkdirSync(OUT, { recursive: true });
process.env.LONG ??= '40';

async function stage() {
  const g = window.__game,
    I = g.input,
    P = g.player,
    c = P.camera,
    T = window.THREE,
    C = window.__clock,
    X = 300.2,
    Z = -236.3,
    Y = Math.PI / 2,
    { next } = await import('/src/core/next.ts'),
    { link } = await import('/src/combat/view/link.ts'),
    war = (await import('/src/combat/index.ts')).combat(g),
    V = () => new T.Vector3(),
    held = new Set(),
    G = link.gun;
  g.vehicles.setTraffic?.(0);
  const e = g.engine,
    draw = e.render.bind(e);
  e.dynamic = false;
  e.render = () => {};
  const keys = (l) => {
    for (const k of [...held])
      if (!l.includes(k)) {
        held.delete(k);
        I.sim(k, false);
      }
    for (const k of l)
      if (k && !held.has(k)) {
        held.add(k);
        I.sim(k, true);
      }
  };
  const clear = () => {
    for (const v of [...g.vehicles.list]) if (!v.gone && Math.hypot(v.position.x - X, v.position.z - Z) < 60) v.remove?.();
    for (const n of [...g.npcs.list]) if (Math.hypot(n.position.x - X, n.position.z - Z) < 60) n.remove();
  };
  const step = async (k = '', ms, more) => {
    clear();
    keys(k.split(' ').filter(Boolean));
    more?.();
    await C.step(null, null, ms);
  };
  const box = (d, hd, h, w = 1.5, side = 0, y0 = 0) => {
    const y = g.world.floorAt(X + d, Z + side) + y0,
      m = new T.Mesh(new T.BoxGeometry(hd * 2, h, w * 2), new T.MeshStandardMaterial({ color: 0xa08560 }));
    m.position.set(X + d, y + h / 2, Z + side);
    g.scene.add(m);
    const k = g.physics.staticBox(X + d, y + h / 2, Z + side, hd, h / 2, w);
    return () => {
      m.removeFromParent();
      g.physics.world.removeCollider(k, false);
    };
  };
  const eyes = (on) => {
    if (next.on) {
      G.out = G.eyes = on;
      P.aimYaw = null;
    } else c.view = on ? 2 : 1;
  };
  const sights = (k) => {
    G.ads = k;
    G.still = k > 0;
  };
  let seed = 1;
  Math.random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const begin = async (y = 0) => {
    seed = 4711;
    keys([]);
    G.out = G.eyes = G.still = false;
    G.ads = 0;
    G.lean.set(0, 0, 0);
    G.kick.yaw = G.kick.pitch = G.kick.roll = 0;
    I.mouse.right = false;
    P.respawn(X, Z, Y);
    P.teleport(X, Z, Y, g.world.floorAt(X, Z) + y);
    g.emit('next:change', {});
    c.view = 1;
    P.crouching = false;
    P.stamina = 100;
    c.yaw = Y;
    c.pitch = -0.12;
    for (let i = 0; i < 60; i++) await step();
  };
  const p0 = V(),
    q0 = V();
  /** each of his skin's points in the world, straight from the bones: nothing has to be drawn */ const skin = (f) => {
    P.root.updateMatrixWorld(true);
    const M = new T.Matrix4(),
      q = V();
    P.rig.full.forEach((m, i) => {
      const d = P.rig.def.meshes[i];
      if (!d) return;
      const B = new Float32Array(d.joints.length * 16),
        a = m.geometry.attributes;
      P.rig.matrices(d, B);
      for (let n = 0; n < a.position.count; n += 4) {
        p0.set(0, 0, 0);
        let sum = 0;
        for (let k = 0; k < 4; k++) {
          const w = a.skinWeight.getComponent(n, k);
          if (!w) continue;
          sum += w;
          p0.addScaledVector(q.fromBufferAttribute(a.position, n).applyMatrix4(M.fromArray(B, a.skinIndex.getComponent(n, k) * 16)), w);
        }
        if (sum) f(p0.multiplyScalar(1 / sum).applyMatrix4(P.root.matrixWorld));
      }
    });
  };
  /** his outline in the picture */ const share = () => {
    g.camera.updateMatrixWorld();
    g.camera.updateProjectionMatrix();
    let lo = 9,
      hi = -9;
    skin((p) => {
      p.project(g.camera);
      lo = Math.min(lo, p.y);
      hi = Math.max(hi, p.y);
    });
    return { part: (hi - lo) / 2, top: (1 - hi) / 2 };
  };
  const crown = () => {
    let hi = -1e9;
    skin((p) => (hi = Math.max(hi, p.y)));
    return hi - P.position.y;
  };
  const cam = () => g.camera.position,
    look = () => {
      const d = g.camera.getWorldDirection(V());
      return [Math.atan2(d.x, d.z), Math.asin(d.y)];
    },
    roll = () => {
      const r = V().set(1, 0, 0).applyQuaternion(g.camera.quaternion);
      return (Math.asin(r.y) * 180) / Math.PI;
    },
    r1 = (x, k = 10) => Math.round(x * k) / k,
    dw = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
    hv = () => Math.hypot(P.velocity.x, P.velocity.z);
  const avg = async (n, k, f) => {
    let s = 0;
    for (let i = 0; i < n; i++) {
      await step(k);
      s += f();
    }
    return s / n;
  };
  const S = {
    async share(o) {
      await begin();
      let q = { part: 0, top: 0 };
      for (let i = 0; i < 12; i++) {
        await avg(12, '', () => 0);
        const a = share();
        q.part += a.part / 12;
        q.top += a.top / 12;
      }
      o['share standing %'] = r1(q.part * 100);
      o['head from upper edge %'] = r1(q.top * 100);
      o['lens standing'] = r1(g.camera.fov);
      o['distance standing m'] = r1(Math.hypot(cam().x - P.position.x, cam().z - P.position.z), 100);
      for (const [n, k, w] of [
        ['run', 'KeyW', 110],
        ['sprint', 'KeyW ShiftLeft', 170],
      ]) {
        await begin();
        await avg(w, k, () => 0);
        let a = 0,
          b = 0;
        for (let i = 0; i < 12; i++) {
          for (let j = 0; j < 4; j++) await step(k);
          q = share();
          a += q.part / 12;
          b += q.top / 12;
        }
        o[`share ${n} %`] = r1(a * 100);
        o[`head from upper edge, ${n} %`] = r1(b * 100);
        o[`lens ${n}`] = r1(g.camera.fov);
        o[`distance ${n} m`] = r1(Math.hypot(cam().x - P.position.x, cam().z - P.position.z), 100);
        o[`speed ${n} m/s`] = r1(hv(), 100);
      }
      await begin();
      await step('KeyC');
      await avg(20, '', () => 0);
      await avg(60, 'KeyW', () => 0);
      q = share();
      o['share crouched %'] = r1(q.part * 100);
      if (next.on) {
        await begin();
        G.out = true;
        await avg(60, '', () => 0);
        q = share();
        o['share gun low (aim) %'] = r1(q.part * 100);
        o['lens gun low'] = r1(g.camera.fov);
      }
    },
    async trail(o) {
      for (const [n, k] of [
        ['run', 'KeyW'],
        ['sprint', 'KeyW ShiftLeft'],
      ])
        for (const ms of [1000 / 60, 1000 / 30]) {
          await begin();
          let t = 0;
          for (; t < 2300; t += ms) await step(k, ms);
          let s = 0,
            worst = 0,
            was = null,
            m = 0;
          for (let i = 0; i < 24; i++) {
            await step(k, ms);
            const a = next.on ? P.position.x - c.back.at.x : P.position.x - c.follow.x;
            s += a / 24;
            const d = P.position.x - cam().x;
            if (was !== null) worst = Math.max(worst, Math.abs(d - was));
            was = d;
            m++;
          }
          o[`trail ${n}, ${Math.round(ms)} ms pictures, cm`] = r1(s * 100);
          if (ms < 20) o[`${n}: largest step to him in one picture cm`] = r1(worst * 100, 100);
        }
      await begin();
      let t = 0;
      for (let i = 0; t < 2600; i++) {
        const ms = [16.7, 16.7, 33.3, 16.7, 16.7, 16.7, 25, 16.7][i % 8];
        await step('KeyW ShiftLeft', ms);
        t += ms;
      }
      let lo = 9,
        hi = -9;
      for (let i = 0; i < 40; i++) {
        await step('KeyW ShiftLeft', [16.7, 16.7, 33.3, 16.7, 16.7, 16.7, 25, 16.7][i % 8]);
        const a = P.position.x - (next.on ? c.back.at.x : c.follow.x);
        lo = Math.min(lo, a);
        hi = Math.max(hi, a);
      }
      o['trail at a sprint, pictures of mixed length: spread cm'] = r1((hi - lo) * 100);
    },
    async mouse(o) {
      for (const [n, on] of [
        ['behind him', false],
        ['in his eyes', true],
      ]) {
        await begin();
        eyes(on);
        await avg(40, '', () => 0);
        const a = look()[0];
        await step('', undefined, () => (I.mouse.dx += 100));
        const b = look()[0];
        await avg(40, '', () => 0);
        o[`mouse on the next picture, ${n} %`] = r1((dw(b - a) / dw(look()[0] - a)) * 100);
      }
      await begin();
      const a = look()[0],
        was = I.locked;
      I.locked = true;
      const ev = new MouseEvent('mousemove');
      Object.defineProperty(ev, 'movementX', { value: 700 });
      Object.defineProperty(ev, 'movementY', { value: 0 });
      dispatchEvent(ev);
      I.locked = was;
      await avg(30, '', () => 0);
      o['a flick of 700 in one picture arrives %'] = r1((-dw(look()[0] - a) / (700 * 0.0021 * (g.settings.sens || 1))) * 100);
    },
    async jump(o) {
      await begin();
      const y = P.position.y,
        cy = cam().y;
      let h = 0,
        k = 0,
        low = 0,
        land = -1,
        back = -1,
        up = 0;
      for (let i = 0; i < 90; i++) {
        await step(i < 3 ? 'Space' : '');
        const a = P.position.y - y;
        h = Math.max(h, a);
        if (P.ground && h > 0.1 && land < 0) land = i;
        if (land < 0) {
          k = Math.max(k, cam().y - cy);
          if (a > 0.01) up++;
        } else {
          if (cam().y - cy < low) low = cam().y - cy;
          if (back < 0 && i > land + 6 && cy - cam().y < 0.004) back = i - land;
        }
      }
      o['jump height cm'] = r1(h * 100);
      o['jump in the air s'] = r1(up / 60, 100);
      o['camera rises in a jump cm'] = r1(k * 100);
      o['camera rises, share of the jump %'] = r1((k / h) * 100);
      o['landing dips the view behind him cm'] = r1(-low * 100);
      o['back after s'] = r1(back / 60, 100);
      await begin();
      eyes(true);
      await avg(40, '', () => 0);
      const ey = cam().y,
        p = look()[1];
      land = -1;
      low = 0;
      let nod = 0;
      h = 0;
      for (let i = 0; i < 90; i++) {
        await step(i < 3 ? 'Space' : '');
        h = Math.max(h, P.position.y - y);
        if (P.ground && h > 0.1) {
          if (land < 0) land = i;
          low = Math.min(low, cam().y - ey);
          nod = Math.min(nod, look()[1] - p);
        }
      }
      o['landing dips his eyes cm'] = r1(-low * 100);
      o['landing nod degrees'] = r1((-nod * 180) / Math.PI);
    },
    async drop(o) {
      const undo = box(0, 1, 1.5);
      await begin(1.5);
      let rest = 0,
        low = 9,
        base;
      for (let i = 0; i < 150; i++) {
        await step(i < 34 ? 'KeyW' : '');
        if (i > 140) rest = cam().y;
      }
      undo();
      base = rest;
      const u2 = box(0, 1, 1.5);
      await begin(1.5);
      let land = -1,
        fell = false;
      for (let i = 0; i < 110; i++) {
        await step(i < 34 ? 'KeyW' : '');
        if (!P.ground) fell = true;
        if (fell && P.ground && land < 0) land = i;
        if (land >= 0) low = Math.min(low, cam().y - base);
      }
      u2();
      o['fall of 1.5 m: view goes below its place cm'] = r1(-low * 100);
    },
    async start(o) {
      for (const [n, k, w] of [
        ['walk', 'KeyW', 0],
        ['run', 'KeyW', 0],
        ['sprint', 'KeyW ShiftLeft', 0],
      ]) {
        await begin();
        eyes(true);
        P.walking = n === 'walk';
        await avg(50, '', () => 0);
        const at = () => cam().y - P.position.y,
          y0 = at(),
          l = [],
          pitch = [];
        let tilt = 0;
        for (let i = 0; i < 150; i++) {
          await step(k);
          l.push(at());
          tilt = Math.max(tilt, Math.abs(roll()));
          pitch.push(look());
        }
        const mid = (a) => a.reduce((x, y) => x + y, 0) / a.length;
        let sink = 0;
        for (let i = 0; i + 20 < 60; i++) sink = Math.max(sink, y0 - mid(l.slice(i, i + 20)));
        const end = l.slice(90);
        o[`eye sinks at the start, ${n} cm`] = r1(sink * 100);
        o[`eye up and down, ${n} cm`] = r1((Math.max(...end) - Math.min(...end)) * 100);
        o[`tilt of the horizon, ${n} degrees`] = r1(tilt, 100);
        o[`steps turn the view, ${n} degrees`] = r1(
          (Math.max(...pitch.map((q) => Math.abs(q[1] - pitch[0][1]) + Math.abs(dw(q[0] - pitch[0][0])))) * 180) / Math.PI,
          100,
        );
        let stop = 0;
        const y1 = mid(l.slice(-40));
        for (let i = 0; i < 60; i++) {
          await step('');
          stop = Math.max(stop, y1 - at());
        }
        o[`eye sinks at the stop, ${n} cm`] = r1(stop * 100);
      }
      P.walking = false;
    },
    async speed(o) {
      const go = async (n, k, set, w = 100) => {
          await begin();
          await set?.();
          await avg(20, '', () => 0);
          let t90 = -1;
          const l = [];
          for (let i = 0; i < w; i++) {
            await step(k);
            l.push(hv());
          }
          const top = l.slice(-8).reduce((a, b) => a + b, 0) / 8;
          t90 = l.findIndex((v) => v > top * 0.9);
          o[`${n} m/s`] = r1(top, 100);
          o[`${n}, 90 % after s`] = r1((t90 + 1) / 60, 100);
          if (/^run|^in his eyes/.test(n)) {
            const x0 = P.position.x,
              z0 = P.position.z;
            let s = 0;
            while (hv() > 0.15 && s < 90) {
              await step('');
              s++;
            }
            o[`${n}, stops in s`] = r1(s / 60, 100);
            o[`${n}, stops in m`] = r1(Math.hypot(P.position.x - x0, P.position.z - z0), 100);
          }
        },
        low = async () => {
          await step('KeyC');
          await step('');
        };
      await go('walk', 'KeyW', () => {
        P.walking = true;
      });
      P.walking = false;
      await go('run', 'KeyW');
      await go('sprint', 'KeyW ShiftLeft', null, 170);
      await go('crouched', 'KeyW', low);
      const I1 = () => eyes(true);
      if (!next.on) await war.guns.give('ak', { draw: true });
      await go('in his eyes ahead', 'KeyW', I1);
      await go('in his eyes sideways', 'KeyD', I1, 45);
      await go('in his eyes back', 'KeyS', I1);
      await go('in his eyes sprint', 'KeyW ShiftLeft', I1, 170);
      await go('in his eyes, Shift sideways', 'KeyD ShiftLeft', I1, 45);
      const A = () => {
        eyes(true);
        sights(1);
        if (!next.on) I.mouse.right = true;
      };
      await go('sights ahead', 'KeyW', A);
      await go('sights sideways', 'KeyD', A, 60);
      await go('sights back', 'KeyS', A);
      await go('sights, Shift held', 'KeyW ShiftLeft', A);
      await go('sights crouched', 'KeyW', async () => {
        A();
        await low();
      });
      I.mouse.right = false;
      if (!next.on) war.guns.clear();
    },
    /** the keys are let go at six moments of the stride: on free ground, before a wall, up a step; pressed again in the middle of it; and pressed for the way back */
    async stop(o) {
      const mean = (l) => r1(l.reduce((x, y) => x + y, 0) / l.length, 100),
        F = ['L_Foot', 'R_Foot', 'Pelvis', 'Spine2', 'Head'],
        at = () => F.map((b) => P.rig.bone(b, V()));
      for (const [n, k, w] of [
        ['run', 'KeyW', 70],
        ['sprint', 'KeyW ShiftLeft', 170],
      ])
        for (const [m, wall] of [
          ['', 0],
          [' before a wall', 1.1],
          [' before a step', 1],
        ]) {
          const way = [],
            time = [],
            pop = [],
            led = [],
            left = [];
          for (let j = 0; j < 6; j++) {
            await begin();
            await avg(w + j * 4, k, () => 0);
            const d = P.position.x - X,
              undo = wall ? box(d + wall + 0.8, 0.5, m.endsWith('step') ? 0.35 : 3, 4) : null,
              x0 = P.position.x;
            let s = 0,
              l = 0,
              a = at(),
              b = a,
              big = 0;
            for (; s < 90 && (hv() > 0.05 || s < 3); s++) {
              await step('');
              if (P.led) l++;
              const c = at();
              if (s > 1) c.forEach((q, i) => (big = Math.max(big, q.clone().sub(b[i]).sub(b[i].clone().sub(a[i])).length() * 3600)));
              a = b;
              b = c;
            }
            way.push(P.position.x - x0);
            time.push(s / 60);
            pop.push(big);
            led.push(l ? 1 : 0);
            if (wall) left.push(X + d + wall + 0.3 - P.position.x);
            undo?.();
          }
          o[`stop, ${n}${m}: m`] = mean(way);
          o[`stop, ${n}${m}: longest m`] = r1(Math.max(...way), 100);
          o[`stop, ${n}${m}: s`] = mean(time);
          o[`stop, ${n}${m}: led by a recording, of 6`] = led.filter(Boolean).length;
          o[`stop, ${n}${m}: largest jump m/s2`] = Math.round(Math.max(...pop));
          if (wall) o[`stop, ${n}${m}: least room to it m`] = r1(Math.min(...left), 100);
        }
      const press = async (after, k, name) => {
        const t = [];
        for (let j = 0; j < 6; j++) {
          await begin();
          await avg(70 + j * 4, 'KeyW', () => 0);
          await avg(after, '', () => 0);
          const v = V().set(P.mx, 0, P.mz);
          let i = 0;
          for (; i < 30; i++) {
            await step(k);
            if (Math.hypot(P.mx - v.x, P.mz - v.z) > 0.6 && (k === 'KeyW' ? hv() > v.length() : true)) break;
          }
          t.push(((i + 1) * 1000) / 60);
        }
        o[name] = Math.round(Math.max(...t));
      };
      await press(12, 'KeyW', 'key ahead in the middle of a stop, slowest answer ms');
      await press(12, 'KeyD', 'key to the side in the middle of a stop, slowest answer ms');
      const back = [];
      for (let j = 0; j < 6; j++) {
        await begin();
        await avg(70 + j * 4, 'KeyW', () => 0);
        let i = 0;
        for (; i < 120; i++) {
          await step('KeyS');
          if (P.mx < -3.3) break;
        }
        back.push((i + 1) / 60);
      }
      o['turn back at a run, 80 % of the speed after s'] = mean(back);
    },
    async change(o) {
      for (const [n, k] of [
        ['standing', ''],
        ['running', 'KeyW'],
      ])
        for (const way of ['in', 'out']) {
          const undo = box(14, 0.5, 6, 6);
          await begin();
          if (way === 'out') eyes(true);
          await avg(60, k, () => 0);
          const ray = () => {
              const d = g.camera.getWorldDirection(V()),
                h = g.physics.raycast(cam(), d, 60, 3);
              return h ? h.point : cam().clone().addScaledVector(d, 60);
            },
            a = ray(),
            head = V(),
            l = [];
          let near = 9,
            was = cam().clone(),
            wasP = P.position.clone(),
            lens = g.camera.fov,
            dl = 0,
            i = 0,
            off = 0,
            gone = 0,
            seen = 0,
            h = 0;
          eyes(way === 'in');
          for (; i < 40; i++) {
            await step(k);
            const m = cam().clone().sub(was).sub(P.position.clone().sub(wasP)).length();
            l.push(m);
            was = cam().clone();
            wasP = P.position.clone();
            dl = Math.max(dl, Math.abs(g.camera.fov - lens));
            lens = g.camera.fov;
            P.rig.bone('Head', head);
            const d = head.distanceTo(cam());
            if (P.hidden) {
              gone++;
              h = Math.max(h, d);
            } else {
              near = Math.min(near, d);
            }
            const q = ray();
            g.camera.updateMatrixWorld();
            const s = a.clone().project(g.camera);
            if (!k) off = Math.max(off, Math.hypot(s.x, s.y) * 50);
          }
          undo();
          const on = l.filter((x) => x > 0.004).length;
          const N = `${way === 'in' ? 'into' : 'out of'} his eyes, ${n}`;
          o[`${N}: s`] = r1(on / 60, 100);
          o[`${N}: largest step of the camera cm`] = r1(Math.max(...l) * 100);
          o[`${N}: largest step of the lens degrees`] = r1(dl);
          o[`${N}: nearest to a head that is drawn cm`] = r1(near * 100);
          if (!k) o[`${N}: middle of the picture wanders, % of its height`] = r1(off, 100);
        }
    },
    async wall(o) {
      const undo = box(-1.1, 0.15, 3, 4);
      await begin();
      eyes(true);
      await avg(40, '', () => 0);
      eyes(false);
      let through = 0,
        near = 9;
      for (let i = 0; i < 60; i++) {
        await step('');
        const a = V()
            .copy(P.position)
            .setY(P.position.y + 1.5),
          d = cam().clone().sub(a),
          L = d.length();
        if (g.physics.raycast(a, d.normalize(), L, 3)) through++;
        near = Math.min(near, cam().x - (X - 0.95));
      }
      undo();
      o['out of his eyes with a wall behind him: pictures from inside the wall'] = through;
      o['and the lens stays before it cm'] = r1(near * 100);
      let turns = 0;
      const u2 = box(-1.2, 0.15, 3, 4);
      await begin();
      for (let i = 0; i < 90; i++) {
        await step('');
        turns = Math.max(turns, Math.abs(dw(look()[0] - Y)), Math.abs(look()[1] + 0.12));
      }
      u2();
      o['wall behind him: the view turns by itself, degrees'] = r1((turns * 180) / Math.PI);
    },
    async kneel(o) {
      await begin();
      await step('KeyC');
      let t = 0;
      for (; t < 90; t++) await step('');
      o['crouched and still: top of his head m'] = r1(crown(), 100);
      await avg(40, 'KeyW', () => 0);
      o['crouched on the move: top of his head m'] = r1(crown(), 100);
      await begin();
      eyes(true);
      await step('KeyC');
      const l = [];
      for (let i = 0; i < 80; i++) {
        await step('');
        l.push(cam().y - P.position.y);
      }
      o['his eyes when he kneels m'] = r1(l.at(-1), 100);
      let big = 0;
      for (let i = 1; i < l.length; i++) big = Math.max(big, Math.abs(l[i] - l[i - 1]));
      o['largest step on the way down cm'] = r1(big * 100);
      P.peek = 1;
      let up = 0;
      for (; up < 90 && cam().y - P.position.y < 1.55; up++) await step('', undefined, () => (P.peek = 1));
      o['up again to aim over a wall s'] = r1(up / 60, 100);
      P.peek = 0;
    },
    async climb(o) {
      for (const [n, h, d] of [
        ['over 1.1 m', 1.1, 0.15],
        ['up 2.0 m', 2, 1.5],
      ]) {
        const undo = box(4 + d, d, h, 3);
        await begin();
        eyes(true);
        await avg(40, '', () => 0);
        let big = 0,
          was = null,
          vel = null,
          jolt = 0,
          kept = 1,
          done = -1,
          on = 0;
        for (let i = 0; i < 190; i++) {
          const go = P.position.x < X + (h > 1.5 ? 3.4 : 2.6);
          await step(P.over.vault || on ? 'KeyW' : go ? 'KeyW' : 'KeyW Space');
          if (P.over.vault) on++;
          else if (on && done < 0) {
            done = i;
          }
          if (on) kept = Math.min(kept, link.cam.into);
          const q = cam().clone();
          if (was) {
            const v = q.clone().sub(was);
            big = Math.max(big, v.length());
            if (vel) jolt = Math.max(jolt, v.clone().sub(vel).length());
            vel = v;
          }
          was = q;
          if (done > 0 && i > done + 30) break;
        }
        undo();
        o[`climb ${n}: s`] = r1(on / 60, 100);
        o[`climb ${n}: largest step of the view cm`] = r1(big * 100);
        o[`climb ${n}: largest change of its speed in one picture cm`] = r1(jolt * 100);
        if (next.on) o[`climb ${n}: stays in his eyes, 0 to 1`] = r1(kept, 100);
      }
    },
    async stairs(o) {
      for (const [n, on] of [
        ['behind him', false],
        ['in his eyes', true],
      ])
        for (const [m, w] of [
          ['walk', true],
          ['run', false],
        ]) {
          const u = [2, 2.3, 2.6, 2.9].map((d, i) => box(d, 0.15, 0.17 * (i + 1)));
          u.push(box(4.55, 1.5, 0.85));
          await begin();
          P.walking = w;
          eyes(on);
          await avg(30, '', () => 0);
          let was = cam().y,
            v = 0,
            big = 0,
            jolt = 0;
          for (let i = 0; i < (w ? 200 : 90); i++) {
            await step('KeyW');
            const q = cam().y - was;
            big = Math.max(big, Math.abs(q));
            jolt = Math.max(jolt, Math.abs(q - v));
            v = q;
            was = cam().y;
          }
          P.walking = false;
          u.forEach((f) => f());
          o[`stairs, ${m}, ${n}: largest step in height cm`] = r1(big * 100);
          o[`stairs, ${m}, ${n}: largest change of that cm`] = r1(jolt * 100, 100);
        }
    },
    async key(o) {
      const B = ['Pelvis', 'Spine2', 'Head', 'L_Hand', 'R_Hand', 'L_Foot', 'R_Foot', 'L_Calf', 'R_Calf'];
      const go = async (n, k, on) => {
        await begin();
        eyes(on);
        await avg(40, '', () => 0);
        const at = () => (on ? [cam().clone()] : B.map((b) => P.rig.bone(b, V())));
        let a = at(),
          t = -1,
          base = null;
        for (let i = 0; i < 40 && t < 0; i++) {
          if (!i) {
            await step('');
            const b = at();
            base = b.map((q, j) => q.sub(a[j]));
            a = at();
          }
          await step(k);
          const b = at();
          if (b.some((q, j) => q.clone().sub(a[j]).sub(base[j]).length() * 60 > (on ? 0.3 : 0.9))) t = i + 1;
          a = b;
        }
        o[`key to movement, ${n} ms`] = Math.round((t * 1000) / 60);
      };
      await go('run, his body', 'KeyW', false);
      await go('jump, his body', 'Space', false);
      await go('run, in his eyes', 'KeyW', true);
    },
    async lock(o) {
      o['mouse without acceleration asked for'] = 'see report';
    },
    /** half a minute of wild hands in the bazaar: does the picture ever leap, go behind a wall or break? */
    async wander(o) {
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      await begin();
      let bad = 0,
        behind = 0,
        big = 0,
        at = '',
        was = null,
        wasP = null,
        wasE = null,
        ks = '',
        mx = 0,
        turned = 0;
      const n = 2400;
      for (let i = 0; i < n; i++) {
        if (i % 25 === 0) {
          ks = ['KeyW', 'KeyW', 'KeyW ShiftLeft', 'KeyW KeyA', 'KeyD', 'KeyS', '', 'KeyW Space', 'KeyC'][Math.floor(rnd() * 9)];
          mx = rnd() < 0.5 ? (rnd() - 0.5) * 60 : 0;
        }
        if (i % 70 === 0) eyes(rnd() < 0.5);
        await step(i % 25 > 3 ? ks.replace(/Space|KeyC/, '') : ks, undefined, () => {
          I.mouse.dx += mx;
          I.mouse.dy += Math.sin(i / 40) * 3;
          P.health = 100;
        });
        const q = cam().clone(),
          p = P.position.clone();
        if (![q.x, q.y, q.z, g.camera.fov, ...g.camera.quaternion.toArray()].every(Number.isFinite)) bad++;
        const h = p.clone().setY(p.y + (P.crouching ? 0.9 : 1.45)),
          d = q.clone().sub(h),
          L = d.length();
        if (L > 0.05) {
          const r = g.physics.raycast(h, d.normalize(), L - 0.02, 3);
          if (r && r.dist > 0.3) behind++;
        }
        if (was) {
          const s = q.clone().sub(was).length() - p.clone().sub(wasP).length() - Math.abs(mx) * 0.0021 * L;
          if (s > big) {
            big = s;
            at = `${i} ${ks} ${r1(c.own.k, 100)} ${r1(L, 100)}`;
          }
        }
        was = q;
        wasP = p;
        if (!mx) turned = Math.max(turned, 0);
        void wasE;
      }
      o['40 s of wild hands: broken pictures'] = bad;
      o['40 s of wild hands: pictures with a wall between him and the view'] = behind;
      o['40 s of wild hands: largest leap of the view cm'] = `${r1(big * 100)} (${at})`;
    },
    async room(o) {
      const L = g.world.anchors,
        list = [];
      const R = [...(L?.entries?.() ?? [])];
      let done = 0;
      for (const [k, a] of R) {
        if (done >= 3 || typeof a?.x !== 'number') continue;
        P.respawn(a.x, a.z, a.yaw ?? 0);
        P.teleport(a.x, a.z, a.yaw ?? 0, a.y);
        c.pitch = -0.12;
        for (let i = 0; i < 20; i++) await C.step();
        const r = g.world.roomSound;
        if (!r?.kind) continue;
        let near = 9,
          far = 0;
        for (let i = 0; i < 80; i++) {
          await C.step(() => (I.mouse.dx += 25));
          const d = cam().distanceTo(P.position.clone().setY(P.position.y + 1.5));
          if (i > 20) {
            near = Math.min(near, d);
            far = Math.max(far, d);
          }
        }
        o[`room at ${k} (${r1(Math.min(r.w, r.d))} m): lens, nearest and farthest m`] = `${r1(g.camera.fov)}, ${r1(near, 100)}, ${r1(far, 100)}`;
        done++;
      }
      void list;
    },
    async events(o) {
      if (!next.on) return;
      const n = {},
        off = [
          g.on('footstep', (x) => x.player && (n[`footstep ${x.gait}`] = (n[`footstep ${x.gait}`] ?? 0) + 1)),
          g.on('body:move', (x) => (n[x.kind] = (n[x.kind] ?? 0) + 1)),
        ];
      await begin();
      await avg(80, 'KeyW', () => 0);
      await avg(110, 'KeyW ShiftLeft', () => 0);
      await step('Space');
      await avg(60, '', () => 0);
      await step('KeyC');
      await avg(60, '', () => 0);
      await avg(60, 'KeyW', () => 0);
      const u = box(0.7, 0.15, 0.9, 3);
      await begin();
      await step('Space');
      await avg(60, '', () => 0);
      u();
      off.forEach((f) => f?.());
      o.events = Object.entries(n)
        .map((q) => q.join(' '))
        .join(', ');
    },
  };
  let pictureOf = null;
  const shot = async (k) => {
    e.render = (dt) => {
      draw(dt);
      draw(0);
    };
    let u = '';
    await C.step(
      () => keys(k.split(' ').filter(Boolean)),
      () => {
        u = e.canvas.toDataURL('image/jpeg', 0.92);
      },
    );
    e.render = () => {};
    return u;
  };
  void pictureOf;
  const PIC = {
    standing: async () => {
      await begin();
      return shot('');
    },
    run: async () => {
      await begin();
      await avg(100, 'KeyW', () => 0);
      return shot('KeyW');
    },
    sprint: async () => {
      await begin();
      await avg(150, 'KeyW ShiftLeft', () => 0);
      return shot('KeyW ShiftLeft');
    },
    jump: async () => {
      await begin();
      await step('Space');
      await avg(18, '', () => 0);
      return shot('');
    },
    low: async () => {
      await begin();
      G.out = true;
      await avg(60, '', () => 0);
      return shot('');
    },
    eyes: async () => {
      await begin();
      eyes(true);
      await avg(60, '', () => 0);
      return shot('');
    },
    down: async () => {
      await begin();
      eyes(true);
      c.pitch = -1;
      await avg(40, '', () => 0);
      return shot('');
    },
    kneeling: async () => {
      const u = box(1, 0.2, 1.2, 1.5);
      await begin();
      c.yaw = Y - 0.7;
      await step('KeyC');
      await avg(80, '', () => 0);
      const p = await shot('');
      u();
      return p;
    },
    ...Object.fromEntries(
      [4, 7, 10, 12].map((n) => [
        `change${n}`,
        async () => {
          await begin();
          eyes(true);
          await avg(n, '', () => 0);
          return shot('');
        },
      ]),
    ),
  };
  window.__through = {
    names: Object.keys(S),
    pics: Object.keys(PIC),
    async run(n, v) {
      next.version = v;
      const o = {};
      await S[n](o);
      await begin();
      return o;
    },
    async pic(n, v) {
      next.version = v;
      return PIC[n]();
    },
  };
}
const server = await createServer({
  root: ROOT,
  /* its own, or it spoils the prepared packages of another server that runs */ cacheDir: path.join(OUT, '.vite'),
  logLevel: 'error',
  server: { port: +(process.env.PORT ?? 5341), host: 'localhost', hmr: false, watch: null },
});
await server.listen();
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }),
    t0 = Date.now();
  p.on('pageerror', (x) => console.log('ERROR', x.message));
  p.on('console', (m) => {
    if (m.type() === 'error') console.log('error:', m.text().slice(0, 300));
  });
  await p.addInitScript(clock);
  await p.goto(
    `${server.resolvedUrls.local[0]}?qa&try=post&v=new&t=${PICS ? 17 : 21.6}&crowd=0&quality=${PICS ? 'high' : 'low'}${PICS ? '' : '&off=nature,heritage,animals,air,tracks,audio'}`,
  );
  await p.waitForFunction('window.__ready', null, { timeout: 900000 });
  console.log('ready after', Math.round((Date.now() - t0) / 1000), 's');
  await p.evaluate(() => __clock.take());
  await p.evaluate(stage);
  const all = await p.evaluate(() => __through.names),
    res = {},
    versions = opt('--only') ? [opt('--only')] : ['old', 'new'],
    want = PICS ? [] : names.length ? names : all;
  for (const n of want)
    for (const v of versions) {
      const t = Date.now();
      try {
        const o = await p.evaluate(([n, v]) => __through.run(n, v), [n, v]);
        for (const [k, x] of Object.entries(o)) (res[k] ??= {})[v] = x;
      } catch (x) {
        console.log(n, v, 'BROKEN', x.message.split('\n').slice(0, 3).join(' '));
      }
      console.error(n, v, Math.round((Date.now() - t) / 1000), 's');
    }
  if (want.length) {
    console.log(`| what | ${versions.join(' | ')} |\n|---|${versions.map(() => '---|').join('')}`);
    for (const [k, x] of Object.entries(res)) console.log(`| ${k} | ${versions.map((v) => x[v] ?? '-').join(' | ')} |`);
    fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify(res, null, 1));
  }
  if (PICS)
    for (const n of names.length ? names : await p.evaluate(() => __through.pics))
      for (const v of opt('--only') ? [opt('--only')] : ['new']) {
        const t = Date.now(),
          u = await p.evaluate(([n, v]) => __through.pic(n, v), [n, v]);
        fs.writeFileSync(path.join(OUT, `${n}_${v}.jpg`), Buffer.from(u.split(',')[1], 'base64'));
        console.log(n, v, Math.round((Date.now() - t) / 1000), 's');
      }
} finally {
  await b.close();
  await server.close();
}
process.exit(0);
