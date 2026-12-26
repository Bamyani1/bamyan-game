// Does a pose outlast its movement? Jan jumps, climbs, falls and slides, over boxes of many heights, out of a stand and out of a run, also hit, paused or without keys in the middle.
// Two seconds later he has to stand as he stood before. The everyday life of free play is off, as in every mission: it would straighten him and hide the fault.
// node tools/qa/stuck.mjs [words that a scene's name has to hold] [--ref <commit>: another version of the game] [--out dir: a picture at the end of each movement]      Prints FAIL and what stayed behind.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
import { clock } from './clock.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const args = process.argv.slice(2);
const opt = (k) => (args.includes(k) ? args.splice(args.indexOf(k), 2)[1] : null);
const ref = opt('--ref');
const out = opt('--out');
let root = ROOT;
const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { stdio: 'inherit' });
if (ref) {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'stuck-'));
  git('worktree', 'add', '-q', '--detach', '--force', root, ref);
  fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(root, 'node_modules'));
}

/** Each scene: boxes in his way [distance, half depth, height], keys by time, and what happens to him `at` a second. */
function scenes() {
  const list = {};
  const run = { stand: ['', 0.3], run: ['KeyW', 1.2], sprint: ['KeyW ShiftLeft', 1.6] };
  for (const [how, [keys, at]] of Object.entries(run))
    for (const h of how === 'stand' ? [0.45, 0.7, 1, 1.3, 1.75, 2, 2.6] : [0.45, 0.8, 1.1, 1.6, 2])
      for (const deep of [0.12, 1]) {
        const far = { stand: 0.6, run: 4.3, sprint: 6.6 }[how] + deep;
        list[`${how} wall ${h} ${deep > 0.5 ? 'onto' : 'over'}`] = {
          boxes: [[far, deep, h]],
          keys: [
            [0, keys],
            [at, `${keys} Space`],
            [at + 0.1, keys],
            [at + 0.7, ''],
          ],
        };
      }
  for (const how of ['hit', 'knock', 'pause', 'again', 'low', 'turn'])
    for (const h of [0.8, 1.75])
      for (const at of [0.35, 0.6, 0.85])
        list[`${how} in the middle of ${h} at ${at}`] = {
          boxes: [[1.6, 1, h]],
          keys: [
            [0, ''],
            [0.2, 'Space'],
            [0.3, ''],
          ],
          [how]: 0.2 + at,
        };
  for (const h of [0.6, 1.1, 1.8, 2.6, 4])
    list[`drop ${h}`] = {
      boxes: [[0, 1, h]],
      keys: [
        [0, 'KeyW'],
        [0.9, ''],
      ],
    };
  for (const h of [0, 1.1, 2.6])
    list[`jump down ${h}`] = {
      boxes: h ? [[0, 1, h]] : [],
      keys: [
        [0, 'KeyW'],
        [0.15, 'KeyW Space'],
        [0.25, 'KeyW'],
        [0.9, ''],
      ],
    };
  list['jump on the spot'] = {
    keys: [
      [0, ''],
      [0.3, 'Space'],
      [0.4, ''],
    ],
  };
  list['jump, keys let go'] = {
    keys: [
      [0, 'KeyW'],
      [0.8, 'KeyW Space'],
      [0.9, ''],
    ],
  };
  list['jump, hit in the air'] = {
    keys: [
      [0, 'KeyW'],
      [0.8, 'KeyW Space'],
      [0.9, ''],
    ],
    hit: 1.05,
  };
  list['jump, knocked down in the air'] = {
    keys: [
      [0, 'KeyW'],
      [0.8, 'KeyW Space'],
      [0.9, ''],
    ],
    knock: 1.05,
  };
  list['jump, pause in the air'] = {
    keys: [
      [0, 'KeyW'],
      [0.8, 'KeyW Space'],
      [0.9, ''],
    ],
    pause: 1.05,
  };
  list['jump twice'] = {
    keys: [
      [0, 'KeyW'],
      [0.6, 'KeyW Space'],
      [0.7, 'KeyW'],
      [1.25, 'KeyW Space'],
      [1.35, ''],
    ],
  };
  list['slide'] = {
    keys: [
      [0, 'KeyW ShiftLeft'],
      [1.7, 'KeyW ShiftLeft KeyC'],
      [1.8, ''],
      [3, 'KeyC'],
      [3.1, ''],
    ],
  };
  list['slide, then jump'] = {
    keys: [
      [0, 'KeyW ShiftLeft'],
      [1.7, 'KeyW ShiftLeft KeyC'],
      [1.8, 'KeyW'],
      [2.1, 'KeyW Space'],
      [2.2, 'KeyW'],
      [2.6, ''],
    ],
  };
  return list;
}

async function stage() {
  const g = window.__game;
  const P = g.player;
  const T = window.THREE;
  const v = P.position.constructor;
  const [X, Z] = [300.2, -236.3];
  const yaw = Math.PI / 2;
  const held = new Set();
  const { next } = await import('/src/core/next.ts');
  next.use(g, true);
  g.missions.life.on = false;
  P.pose = P.posed = P.daily = null;
  g.vehicles.setTraffic?.(0);
  const press = (list) => {
    for (const k of [...held]) if (!list.includes(k)) (held.delete(k), g.input.sim(k, false));
    for (const k of list) if (k && !held.has(k)) (held.add(k), g.input.sim(k, true));
  };
  const box = ([d, half, h]) => {
    const y = g.world.floorAt(X + d, Z) + h / 2 - 0.15;
    const m = new T.Mesh(new T.BoxGeometry(half * 2, h + 0.3, 3), new T.MeshStandardMaterial({ color: 0xa08560 }));
    m.position.set(X + d, y, Z);
    g.scene.add(m);
    const c = g.physics.staticBox(X + d, y, Z, half, (h + 0.3) / 2, 1.5);
    return () => (m.removeFromParent(), g.physics.world.removeCollider(c, false));
  };
  const bone = (n) => P.rig.bone(n, new v());
  /** how he stands: what leads his body, how far his back and head lean, how high his feet and hands are */
  const look = () => {
    const r = P.rig;
    const lean = (a, b) => {
      const d = bone(b).sub(bone(a));
      return (Math.atan2(Math.hypot(d.x, d.z), d.y) * 180) / Math.PI;
    };
    const o = { back: lean('Pelvis', 'Spine2'), neck: lean('Spine2', 'Head') };
    for (const s of 'LR') {
      const f = bone(`${s}_Foot`);
      const hit = g.physics.raycast(new v(f.x, P.position.y + 0.5, f.z), new v(0, -1, 0), 3, 0xffff0002);
      const y = hit && hit.point.y > P.position.y - 0.3 ? hit.point.y : P.position.y; /* over an edge a foot hangs in the air */
      o[`${s} foot`] = (f.y - y) * 100;
      o[`${s} toes down`] = (f.y - bone(`${s}_Toe0`).y) * 100;
      o[`${s} hand`] = (bone(`${s}_Hand`).y - bone('Pelvis').y) * 100;
    }
    for (const k of ['bend', 'crouch', 'squat', 'sink', 'kneel', 'tilt', 'pitch', 'roll', 'twist', 'elbows', 'step', 'carry']) o[k] = (r[k] ?? 0) * 100;
    r.footW.forEach((w, i) => (o[`footW ${i}`] = w * 100));
    r.palms.forEach((p, i) => (o[`palm ${i}`] = p.w * 100));
    return o;
  };
  const clips = () => P.rig.over.filter((x) => !x.upper).map((x) => x.c.name);
  const steps = async (n, each) => {
    for (let i = 0; i < n; i++) {
      for (const p of g.npcs.list) if (Math.hypot(p.position.x - P.position.x, p.position.z - P.position.z) < 12) p.position.x += 60;
      await __clock.step(() => each?.(i / 60));
    }
  };
  const put = async (y) => {
    press([]);
    P.rig.stop();
    P.stun = P.down = 0;
    P.crouching = false;
    for (const k of ['bend', 'twist', 'elbows', 'sink', 'pitch', 'roll']) P.rig[k] = 0;
    P.teleport(X, Z, yaw, y);
    P.camera.reset(yaw);
    P.camera.yaw = yaw;
    P.health = P.stamina = 100;
  };
  const LIMIT = { back: 6, neck: 14, 'L hand': 9, 'R hand': 9, 'L foot': 6, 'R foot': 6, 'L toes down': 7, 'R toes down': 7 };
  const stood = [];
  window.__stuck = async (s) => {
    const gone = (s.boxes ?? []).map(box);
    const start = s.boxes?.[0]?.[0] === 0 ? g.world.floorAt(X, Z) + s.boxes[0][2] : undefined;
    await put(start);
    await steps(60);
    /* he waits in more than one way, and may just wipe his forehead: any way he stood in before is good */ stood.push(look());
    const seen = new Set();
    const last = Math.max(
      ...s.keys.map((k) => k[0]),
      s.hit ?? 0,
      s.knock ?? 0,
      s.pause ?? 0,
      (s.turn ?? -1) + 0.5 /* else he still runs when he is measured */,
    );
    const once = (at, t, f) => at !== undefined && t >= at && t < at + 1 / 60 - 1e-6 && f();
    await steps(Math.round((last + 1.2) * 60), (t) => {
      let k = '';
      for (const q of s.keys) if (t >= q[0]) k = q[1];
      if (s.again !== undefined && t > s.again && t < s.again + 0.1) k = 'Space';
      if (s.low !== undefined && t > s.low && t < s.low + 0.1) k = 'KeyC';
      if (s.turn !== undefined && t > s.turn && t < s.turn + 0.5) k = 'KeyS';
      press(k.split(' '));
      const from = new v(P.position.x + 1, P.position.y, P.position.z);
      once(s.hit, t, () => P.damage(12, from));
      once(s.knock, t, () => P.knock(from, 2));
      once(s.pause, t, () => (g.paused = true));
      once(s.pause === undefined ? undefined : s.pause + 0.5, t, () => (g.paused = false));
      if (P.over.vault) seen.add(P.over.vault.high ? 'climb' : 'vault');
      if (!P.grounded) seen.add('air');
      if (P.skid.on) seen.add('slide');
      if (P.down > 0) seen.add('down');
    });
    if (P.crouching && s.low !== undefined) (press(['KeyC']), await steps(4), press([]));
    await steps(seen.has('down') ? 330 : 120);
    const left = () => {
      const now = look();
      const on = clips().map((n) => `still plays ${n}`);
      const off = stood.map((was) =>
        Object.keys(now)
          .filter((k) => Math.abs(now[k] - was[k]) > (LIMIT[k] ?? 5))
          .map((k) => `${k} ${was[k].toFixed(0)} → ${now[k].toFixed(0)}`),
      );
      return on.concat(off.reduce((a, b) => (b.length < a.length ? b : a)));
    };
    let bad = left();
    /* he may just wipe his forehead: that is over soon, what is stuck stays */ for (let i = 0; i < 3 && bad.length; i++) (await steps(120), (bad = left()));
    if (!P.grounded) bad.push('in the air');
    gone.forEach((f) => f());
    return { seen: [...seen].join(' '), bad };
  };
}

const srv = await createServer({
  root,
  logLevel: 'error',
  cacheDir: path.join(os.tmpdir(), `stuck-vite-${process.pid}`),
  server: { port: 5800 + Math.floor(Math.random() * 90), hmr: false },
});
await srv.listen();
const b = await launch();
let wrong = 0;
try {
  const p = await b.newPage({ viewport: { width: 640, height: 480 } });
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  await p.addInitScript(clock);
  await p.goto(`${srv.resolvedUrls.local[0]}?qa&t=12&quality=low`, { timeout: 90000 });
  await p.waitForFunction('window.__ready', null, { timeout: 600000 });
  await p.evaluate(() => __clock.take());
  await p.evaluate(stage);
  const all = Object.entries(scenes()).filter(([n]) => args.every((w) => n.includes(w)));
  for (const [name, s] of all) {
    const r = await p.evaluate((s) => __stuck(s), s);
    if (r.bad.length) wrong++;
    console.log(r.bad.length ? 'FAIL' : 'ok  ', name.padEnd(36), `[${r.seen}]`, r.bad.join(', '));
    if (out)
      (fs.mkdirSync(out, { recursive: true }),
        await p.evaluate(() => window.__look?.()),
        await p.screenshot({ path: path.join(out, `${name.replace(/\W+/g, '_')}.png`) }));
  }
  console.log(wrong ? `${wrong} of ${all.length} leave something behind` : `PASS   ${all.length} movements, nothing stays behind`);
} finally {
  await b.close();
  await srv.close();
  if (ref) (fs.rmSync(path.join(root, 'node_modules'), { force: true }), git('worktree', 'remove', '--force', root));
}
process.exit(wrong ? 1 : 0);
