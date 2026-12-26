// Does he step the way a person does at this speed? Without the game, with the game's own speeds and the easing of player.ts.
// node tools/qa/gait.mjs <outdir> [walk,jog,far,show,mix,brake,back,again,gun,curve,whirl,about,sprint,dash,crouch,crawl,pad,aim,turns,stops,reverse] [--pics [--from s] [--every s]] [--model hero] [--json] [--old: stops and aiming as before] [--spring: no recording leads a stop or a turn] [--jog 4.2 --sprint 6: other speeds] [--store <folder>: another steps.bin and steps.json] [--pivot 0.11: turns as quickly out of a stand as on the way] [--steady 0..1: the chest held still, as with a gun] [--log: the numbers of every moment] [--film: 30 pictures a second into <outdir>/<scene>/, --angle radians]
// Prints per scene: steps a second and step length (people: about 1.9 and 0.75 m at 1.5 m/s, 2.8 and 1.25 m at 3.6 m/s, 3.6 and 1.8 m at 6.4 m/s),
// time in the air, time on both feet, how far a standing foot slides per step, key to first movement, way and steps after the key is let go, jumps of the pose.
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , out = 'work/gait', want = 'walk,jog,sprint,pad,aim,turns,stops,reverse', ...more] = process.argv;
fs.mkdirSync(out, { recursive: true });
const ROOT = path.resolve(import.meta.dirname, '../..');
const num = (k, d) => (more.includes(k) ? +more[more.indexOf(k) + 1] : d);
const D = Math.PI / 180,
  WALK = 1.5,
  JOG = num('--jog', 3.6),
  SPRINT = num('--sprint', 6.4);
const go = (...l) => l.map(([t, v, dir = 0, look]) => ({ t, v, dir: dir * D, ...(look === undefined ? {} : { look: look * D }) }));
/** keys, seconds, and the stretches that are measured: [name, from, to] */
const PLAY = {
  walk: [go([0, 0], [1, WALK], [7, 0]), 9, [['walk 1.5', 2.5, 7]]],
  jog: [go([0, 0], [1, JOG], [7, 0]), 9, [[`jog ${JOG}`, 2.5, 7]]],
  far: [go([0, 0], [1, JOG], [22, 0]), 23, [[`20 s of ${JOG}`, 2, 22]]],
  sprint: [go([0, 0], [1, JOG], [2.5, SPRINT], [8, 0]), 10, [[`sprint ${SPRINT}`, 4, 8]]],
  dash: [
    go([0, 0], [1, SPRINT], [5, 0]),
    7,
    [
      ['first 2 s of a dash', 1, 3],
      [`dash ${SPRINT}`, 3, 5],
    ],
  ],
  crouch: [
    go([0, 0], [1, 1.25], [6, 1.25, 90], [9, 0, 90]).map((k) => ({ ...k, low: true })),
    11,
    [
      ['crouched 1.25', 2.5, 6],
      ['crouched after a turn', 7, 9],
    ],
  ],
  crawl: [go([0, 0], [1, 0.6], [6, 0.6, 60], [9, 0, 60]).map((k) => ({ ...k, crawl: true })), 11, [['crawling 0.6', 2, 6]]],
  pad: [
    go([0, 0], [1, 0.8], [5, 1.1], [9, 2], [13, 2.8], [17, 0]),
    19,
    [
      ['stick 0.8', 2.5, 5],
      ['stick 1.1', 6.5, 9],
      ['stick 2.0', 10.5, 13],
      ['stick 2.8', 14.5, 17],
    ],
  ],
  aim: [
    go([0, 0, 0, 0], [1, 2.8, 0, 0], [5, 2.8, 90, 0], [9, 2.8, 180, 0], [13, 0, 0, 0]),
    15,
    [
      ['aim ahead', 2.5, 5],
      ['aim sideways', 6.5, 9],
      ['aim backwards', 10.5, 13],
    ],
  ],
  gun: [
    go([0, 0, 0, 0], [1, 3, 0, 0], [4, 2.6, 90, 0], [7, 2.2, 180, 0], [10, 3.8, 270, 0], [13, 3, 180, 0], [16, 0, 0, 0]).map((k) => ({ ...k, true: true })),
    18,
    [
      ['sights ahead', 2, 4],
      ['sights sideways', 5, 7],
      ['sights backwards', 8, 10],
      ['hip sideways', 11, 13],
      ['hip backwards', 14, 16],
    ],
  ] /* the speeds of PACE in combat/view/link.ts */,
  turns: [go([0, 0], [1, JOG], [4, JOG, 90], [7, JOG, 270], [10, 0, 270], [11, 0, 270, 90], [13, 0, 270, 270]), 15, [['jog after a turn', 5, 7]]],
  stops: [go([0, 0], [1, JOG], [3, 0], [4.5, SPRINT], [7.5, 0], [9, WALK], [11, 0]), 13, []],
  mix: [
    go(
      ...Array.from({ length: 48 }, (_, i) => {
        const dir = (i * 137) % 360,
          v = [JOG, JOG, 0, SPRINT, JOG, 0, WALK, 0][i % 8];
        return [i * 1.5, v, dir];
      }),
    ),
    72,
    [],
  ] /* starts, stops and turns at every step of the stride */,
  show: [go([0, 0], [0.5, JOG], [5, JOG, 90], [7.5, JOG, 270], [10, 0, 270], [11.5, WALK, 0], [13.5, JOG], [15, SPRINT], [19, 0]), 21, []],
  brake: [
    go([0, 0], ...Array.from({ length: 24 }, (_, i) => [i * 3 + 0.5 + (i % 12) * 0.05, i < 12 ? JOG : SPRINT]).flatMap((k, i) => [k, [i * 3 + 2.9, 0]])),
    74,
    [],
  ] /* stops at twelve moments of the stride, out of a run and out of a sprint */,
  back: [
    go([0, 0], ...Array.from({ length: 24 }, (_, i) => [i * 2 + 0.5 + (i % 12) * 0.05, i < 12 ? JOG : SPRINT, i % 2 ? 180 : 0])),
    49,
    [],
  ] /* the same with turns back */,
  again: [
    go(
      [0, 0],
      ...Array.from({ length: 12 }, (_, i) => [
        [i * 3 + 0.5, JOG, 0],
        [i * 3 + 2, 0, 0],
        [i * 3 + 2.1 + i * 0.05, JOG, (i % 4) * 90],
        [i * 3 + 2.9, 0],
      ]).flat(),
    ),
    37,
    [],
  ] /* a key in the middle of a stop */,
  curve: [
    go(
      [0, 0],
      [1, JOG],
      ...Array.from({ length: 80 }, (_, i) => [2.5 + i * 0.05, JOG, i * 4.5]),
      [6.5, SPRINT, 360],
      ...Array.from({ length: 80 }, (_, i) => [8.5 + i * 0.05, SPRINT, 360 - i * 3]),
      [12.5, SPRINT, 120],
      [13.5, JOG, 120],
      [15, JOG, 30],
      [16.5, JOG, 120],
      [18, 0, 120],
    ),
    19,
    [
      ['run, 90 deg/s', 3.5, 6.4],
      ['sprint, 60 deg/s', 9.5, 12.4],
      ['key to the side', 15, 15.6],
    ],
  ] /* the view swings while he runs */,
  about: [
    go([0, 0], [1, JOG, 180], [2.5, 0, 180], [4, JOG, 270], [5.5, 0, 270], [7, WALK, 90], [9, 0, 90], [10.5, SPRINT, 270], [12.5, 0, 270]),
    14,
    [],
  ] /* out of a stand into another direction */,
  whirl: [
    go(
      [0, 0],
      [1, JOG],
      ...[3, 6, 9, 12].flatMap((t, n) => Array.from({ length: 31 }, (_, i) => [t + i / 60, n > 1 ? SPRINT : JOG, (n % 2 ? 1 - i / 30 : i / 30) * 160])),
      [15, 0],
    ),
    17,
    [
      ['quick turns, run', 3, 9],
      ['quick turns, sprint', 9, 15],
    ],
  ] /* 160 degrees in half a second, as a hand on the mouse does */,
  reverse: [go([0, 0], [1, JOG], [4, JOG, 180], [7, WALK, 0], [9.5, WALK, 180], [12, 0, 180]), 14, []],
};
/** Degrees from side to side a line between two joints turns (yaw) and rocks (tilt), seen from the body: people about 10 and 8 at the hips, 25 and 8 at the shoulders when they run. */
const swing = (L, i, j) => {
  const q = L.map((l) => {
    const dx = l[i] - l[j],
      dy = l[i + 1] - l[j + 1],
      dz = l[i + 2] - l[j + 2],
      c = Math.cos(l[3]),
      s = Math.sin(l[3]);
    return [Math.atan2(dx * s + dz * c, dx * c - dz * s) / D, Math.atan2(dy, Math.hypot(dx, dz)) / D];
  });
  return [0, 1]
    .map((k) => {
      const v = q.map((x) => x[k]).sort((a, b) => a - b);
      return Math.round(v[Math.floor(v.length * 0.97)] - v[Math.floor(v.length * 0.03)]);
    })
    .join('/');
};
/** In the page: plays keys the way player.ts eases them, 60 steps a second. */
function lab([keys, secs, shots, view]) {
  const T = (window.T = new window.T.constructor(window.T.s)),
    rig = window.rig,
    TH = window.THREE,
    v3 = new TH.Vector3(),
    { JOG, SPRINT } = view,
    TAU = Math.PI * 2,
    wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU),
    times = T.constructor.times;
  const ease = (v, a, goal, half, t, o) => {
    const y = (2 * Math.LN2) / half,
      j0 = v - goal,
      j1 = a + j0 * y,
      e = Math.exp(-y * t);
    o[0] = e * (-j1 / (y * y) + (-j0 - j1 * t) / y) + j1 / (y * y) + j0 / y + goal * t;
    o[1] = e * (j0 + j1 * t) + goal;
    o[2] = e * (a - j1 * y * t);
    return o;
  };
  const turn = (a, w, goal, half, t, o) => {
    const y = (2 * Math.LN2) / half,
      j0 = wrap(a - goal),
      j1 = w + j0 * y,
      e = Math.exp(-y * t);
    o[0] = goal + e * (j0 + j1 * t);
    o[1] = e * (w - j1 * y * t);
    return o;
  };
  const P = { x: 0, z: 0, vx: 0, vz: 0, ax: 0, az: 0, yaw: 0, w: 0 },
    o = [0, 0, 0],
    q = [0, 0],
    dt = 1 / 60,
    log = [],
    pics = [],
    PARTS = [
      'L_Foot',
      'R_Foot',
      'L_Toe0',
      'R_Toe0',
      'Head',
      'Pelvis',
      'L_Hand',
      'R_Hand',
      'Spine2',
      'L_Thigh',
      'R_Thigh',
      'L_UpperArm',
      'R_UpperArm',
      'L_Forearm',
      'R_Forearm',
      'L_Calf',
      'R_Calf',
    ];
  rig.squat = 0;
  rig.steady = view.steady ?? 0;
  T.duck(!!keys[0].low);
  if (keys[0].crawl && !T.crawl?.(true)) throw new Error('no crawling in this store');
  rig.steps = T;
  rig.heading = 0;
  rig.loose = false;
  rig.root.position.set(0, 0, 0);
  rig.root.rotation.y = 0;
  let want = { x: 0, z: 0, yaw: 0 },
    half = 0.14,
    round = 0.11,
    halt = 0,
    led = false,
    heavy = 0;
  const more = view,
    L = [0, 0, 0, 0];
  rig.foresee = (A) => {
    times.forEach((t, i) => {
      ease(P.vx, P.ax, want.x, half, t, o);
      A[i * 3] = P.x + o[0];
      ease(P.vz, P.az, want.z, half, t, o);
      A[i * 3 + 1] = P.z + o[0];
      turn(P.yaw, P.w, want.yaw, round, t, q);
      A[i * 3 + 2] = q[0];
    });
  };
  for (let n = 0; n < secs * 60; n++) {
    const t = n * dt;
    let k = keys[0];
    for (const e of keys) if (e.t <= t) k = e;
    const on = k.v > 0.05,
      aim = k.look !== undefined,
      s = Math.hypot(P.vx, P.vz);
    const f = aim ? Math.cos(k.dir - k.look) : 1,
      sm = (x) => x * x * (3 - 2 * x),
      kv = aim && !more.old && !k.true ? Math.min(k.v, f > 0 ? 1.7 + 1.1 * sm(f) : 1.7 - 0.1 * sm(-f)) : k.v;
    const top = !aim && !more.old && kv > JOG ? Math.min(kv, Math.max(JOG, s + 1.6)) : kv,
      old = want;
    want = { x: Math.sin(k.dir) * top, z: Math.cos(k.dir) * top, yaw: aim ? k.look : on ? k.dir : want.yaw };
    half = aim
      ? 0.11
      : !on
        ? (halt = halt || (more.old ? 0.12 : 0.11 + 0.016 * s))
        : ((halt = 0), (more.old ? k.v : top) > JOG ? 0.2 : more.old ? 0.14 : 0.1 + 0.04 * Math.min(1, Math.max(0, (k.v - 1.5) / 1.5)));
    /* as fixed() in player.ts */ if (on && !aim && s < 1 && Math.abs(wrap(want.yaw - P.yaw)) > 1) heavy = 1;
    if (!on || aim || Math.abs(wrap(want.yaw - P.yaw)) < 0.15) heavy = 0;
    round = aim ? 0.06 : heavy ? (more.pivot ?? 0.11) : 0.11 + 0.05 * Math.min(1, s / SPRINT);
    const new_ = want.x !== old.x || want.z !== old.z;
    if (led && (!T.leads || (on && Math.hypot(want.x - led.x, want.z - led.z) > 0.5))) {
      if (T.leads) T.free();
      led = false;
    }
    if (new_ && !led && !more.spring && !aim && !k.low && !k.crawl && s > 2.5 && T.brake) {
      const back = on && Math.cos(k.dir - Math.atan2(P.vx, P.vz)) < -0.5;
      if ((!on || back) && T.brake(P.vx, P.vz, on ? k.dir : null)) led = want;
    } /* as in walk() in player.ts */
    if (led) {
      const go = T.lead(dt, L),
        e = Math.exp(-dt / 0.06);
      P.ax = (L[0] - P.vx) / dt;
      P.az = (L[1] - P.vz) / dt;
      P.vx = L[0];
      P.vz = L[1];
      P.x += P.vx * dt;
      P.z += P.vz * dt;
      if (on) {
        const d = wrap(P.yaw - L[2]) * e;
        P.w = L[3];
        P.yaw = L[2] + d;
      } else {
        turn(P.yaw, P.w, want.yaw, round, dt, q);
        P.yaw = q[0];
        P.w = q[1];
      }
      if (!go) {
        led = false;
        P.ax = P.az = 0;
        if (!on) P.vx = P.vz = 0;
      }
    } else {
      if (Math.hypot(want.x - old.x, want.z - old.z) > 0.6 || Math.abs(wrap(want.yaw - old.yaw)) > 0.4) T.hurry();
      if ('pace' in T) T.pace = k.v;
      ease(P.vx, P.ax, want.x, half, dt, o);
      P.x += o[0];
      P.vx = o[1];
      P.ax = o[2];
      ease(P.vz, P.az, want.z, half, dt, o);
      P.z += o[0];
      P.vz = o[1];
      P.az = o[2];
      turn(P.yaw, P.w, want.yaw, round, dt, q);
      P.yaw = q[0];
      P.w = q[1];
    }
    rig.root.position.set(P.x, 0, P.z);
    rig.root.rotation.y = P.yaw;
    rig.heading = P.yaw;
    rig.speed = Math.hypot(P.vx, P.vz);
    rig.update(dt);
    rig.root.updateMatrixWorld(true);
    log.push([
      t,
      P.x,
      P.z,
      P.yaw,
      T.at,
      T.jumps,
      k.v,
      +T.down[0],
      +T.down[1],
      ...PARTS.flatMap((b) => {
        rig.bone(b, v3);
        return [v3.x, v3.y, v3.z];
      }),
    ]);
    if (shots.some((x) => x >= t && x < t + dt - 1e-9)) pics.push(window.__shot(view.from, view.dist, view.up, view.w, view.h));
  }
  return { log, pics };
}
const srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5490 + Math.floor(Math.random() * 90), hmr: false } });
await srv.listen();
const b = await launch();
const all = {};
try {
  const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  if (more.includes('--store'))
    for (const f of ['steps.bin', 'steps.json']) await p.route(`**/${f}`, (r) => r.fulfill({ path: path.join(more[more.indexOf('--store') + 1], f) }));
  await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/steps.html`);
  await p.waitForFunction('document.title === "ready"', null, { timeout: 90000 });
  const parts = await p.evaluate((m) => __load(m), more.includes('--model') ? more[more.indexOf('--model') + 1] : 'hero');
  const sheet = async (name, pics, cols, labels) => {
    const d = await p.evaluate(
      async ({ pics, cols, labels }) => {
        const im = await Promise.all(
            pics.map(async (s) => {
              const i = new Image();
              i.src = s;
              await i.decode();
              return i;
            }),
          ),
          w = im[0].width,
          h = im[0].height,
          c = document.createElement('canvas');
        c.width = w * Math.min(cols, im.length);
        c.height = h * Math.ceil(im.length / cols);
        const x = c.getContext('2d');
        x.font = '13px sans-serif';
        im.forEach((i, n) => {
          x.drawImage(i, (n % cols) * w, Math.floor(n / cols) * h);
          x.fillStyle = '#000';
          x.fillText(labels[n], (n % cols) * w + 4, Math.floor(n / cols) * h + 14);
        });
        return c.toDataURL('image/jpeg', 0.85);
      },
      { pics, cols, labels },
    );
    fs.writeFileSync(path.join(out, `${name}.jpg`), Buffer.from(d.split(',')[1], 'base64'));
  };
  const X = (j) => 9 + j * 3,
    FOOT = [X(0), X(1)],
    TOE = [X(2), X(3)],
    HEAD = X(4),
    HIP = X(5);
  for (const name of want.split(',')) {
    const [keys, secs, spans] = PLAY[name],
      opt = (k, d) => (more.includes(k) ? +more[more.indexOf(k) + 1] : d),
      every = opt('--every', secs / 48),
      film = more.includes('--film'),
      shots = film
        ? Array.from({ length: secs * 30 }, (_, i) => i / 30)
        : more.includes('--pics')
          ? Array.from({ length: 48 }, (_, i) => opt('--from', 0) + i * every).filter((t) => t < secs)
          : [];
    /* --from 3 --every 0.05: a close look at one moment */ const { log, pics } = await p.evaluate(lab, [
      keys,
      secs,
      shots,
      {
        ...(film ? { w: 640, h: 560, dist: 4.6 } : { w: 200, h: 240, dist: 4.4 }),
        from: opt('--angle', 1.2),
        up: 1.3,
        JOG,
        SPRINT,
        old: more.includes('--old'),
        pivot: num('--pivot', 0.18),
        spring: more.includes('--spring'),
        steady: num('--steady', 0),
      },
    ]);
    if (more.includes('--log')) fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify(log.map((l) => l.map((x) => +x.toFixed(4)))));
    if (film) {
      const d = path.join(out, name);
      fs.mkdirSync(d, { recursive: true });
      pics.forEach((x, i) => fs.writeFileSync(path.join(d, `${String(i).padStart(4, '0')}.jpg`), Buffer.from(x.split(',')[1], 'base64')));
    } else if (pics.length)
      await sheet(
        name,
        pics,
        12,
        shots.map((s) => s.toFixed(2)),
      );
    const floor = TOE.map((c) => [...log.map((l) => l[c + 1])].sort((a, b) => a - b)[Math.floor(log.length * 0.05)]),
      sp = (i, c) => Math.hypot(log[i][c] - log[i - 1][c], log[i][c + 2] - log[i - 1][c + 2]) * 60,
      res = (all[name] = {});
    const used = (a, z) => {
      const u = {};
      let n = 0;
      for (const l of log)
        if (l[0] >= a && l[0] < z) {
          const q = parts.find((x) => l[4] >= x.from && l[4] < x.to),
            k = q && `${q.name}${parts.some((x) => x !== q && x.name === q.name) ? '@' + q.sec : ''}`;
          u[k] = (u[k] ?? 0) + 1;
          n++;
        }
      const seen = new Set(log.filter((l) => l[0] >= a && l[0] < z).map((l) => Math.floor(l[4] / 3)));
      return (
        Object.entries(u)
          .sort((x, y) => y[1] - x[1])
          .slice(0, 3)
          .map(([k, v]) => `${k} ${Math.round((v / n) * 100)}%`)
          .join(', ') + ` (${Object.keys(u).length} takes, ${(seen.size / 10).toFixed(1)} s of them)`
      );
    };
    for (const [label, a, z] of spans) {
      const I = log.map((_, i) => i).filter((i) => log[i][0] >= a && log[i][0] < z && i > 1);
      let steps = 0,
        air = 0,
        two = 0,
        slid = 0,
        stand = 0,
        way = 0,
        lean = 0,
        bob = [1e9, -1e9],
        pop = 0,
        last = 0;
      for (const i of I) {
        const l = log[i],
          m = log[i - 1],
          dx = l[1] - m[1],
          dz = l[2] - m[2],
          d = Math.hypot(dx, dz) || 1;
        way += Math.hypot(dx, dz);
        const gap = ((l[FOOT[0]] - l[FOOT[1]]) * dx + (l[FOOT[0] + 2] - l[FOOT[1] + 2]) * dz) / d;
        if (last && Math.sign(gap) !== Math.sign(last) && Math.abs(gap) > 1e-4) steps++;
        if (Math.abs(gap) > 1e-4) last = gap;
        const up = TOE.map((c, f) => l[c + 1] - floor[f]),
          low = up.map(
            (u, f) =>
              u < 0.02 &&
              log[i - 1][TOE[f] + 1] - floor[f] < 0.02 &&
              log[i - 2][TOE[f] + 1] - floor[f] < 0.02 &&
              (log[i + 1]?.[TOE[f] + 1] ?? 9) - floor[f] < 0.02,
          );
        if (up[0] > 0.05 && up[1] > 0.05) air++;
        if (low[0] && low[1]) two++;
        for (const f of [0, 1])
          if (l[7 + f] && m[7 + f] && log[i - 2][7 + f]) {
            slid += sp(i, TOE[f]) / 60;
            stand++;
          } /* the recording says this foot stands */
        lean += Math.atan2(Math.hypot(l[HEAD] - l[HIP], l[HEAD + 2] - l[HIP + 2]), l[HEAD + 1] - l[HIP + 1]) / D;
        bob[0] = Math.min(bob[0], l[HIP + 1]);
        bob[1] = Math.max(bob[1], l[HIP + 1]);
        for (const c of [FOOT[0], FOOT[1], HEAD, HIP, X(6), X(7)]) {
          let e = 0;
          for (let k = 0; k < 3; k++) e += (l[c + k] - 2 * m[c + k] + log[i - 2][c + k]) ** 2;
          pop = Math.max(pop, Math.sqrt(e) * 3600);
        }
      }
      const T = z - a,
        v = way / T,
        r = {
          speed: +v.toFixed(2),
          stepsPerSec: +(steps / T).toFixed(2),
          stepM: +(steps ? way / steps : 0).toFixed(2),
          airPct: Math.round((air / I.length) * 100),
          bothPct: Math.round((two / I.length) * 100),
          slideCmPerStep: +((slid / Math.max(1, steps)) * 100).toFixed(1),
          slideMps: +(stand ? (slid / stand) * 60 : 0).toFixed(3),
          leanDeg: +(lean / I.length).toFixed(1),
          bobCm: +((bob[1] - bob[0]) * 100).toFixed(1),
          pop: Math.round(pop),
          changes: +((log[I.at(-1)][5] - log[I[0]][5]) / T).toFixed(1),
          used: used(a, z),
        };
      res[label] = r;
      console.log(
        label.padEnd(18),
        `${r.speed} m/s | ${r.stepsPerSec} steps/s of ${r.stepM} m | in the air ${r.airPct}% | slides ${r.slideCmPerStep} cm a step (${r.slideMps} m/s) | lean ${r.leanDeg} deg, hips bob ${r.bobCm} cm | hips turn/rock ${swing(
          I.map((i) => log[i]),
          X(9),
          X(10),
        )} deg, shoulders ${swing(
          I.map((i) => log[i]),
          X(11),
          X(12),
        )} | jump of pose ${r.pop} | ${r.changes} changes/s | ${r.used}`,
      );
    }
    // each press and each release: how long until the hips have moved 3 cm and a foot has left the ground; how far he goes on after the key is let go, and in how many steps
    for (let n = 1; n < keys.length; n++) {
      const k = keys[n],
        was = keys[n - 1],
        i0 = Math.round(k.t * 60),
        end = Math.min(log.length - 1, Math.round((keys[n + 1]?.t ?? secs) * 60));
      if (k.v > 0.05 && was.v <= 0.05) {
        if (more.includes('--trace')) {
          /* frame by frame after the key: cm the game's place, the hips and the head have gone, cm each toe is up, the recording */ for (
            let i = i0;
            i < i0 + 26;
            i++
          ) {
            const l = log[i],
              z = log[i0],
              far = (c) => (Math.hypot(l[c] - z[c], l[c + 2] - z[c + 2]) * 100).toFixed(1).padStart(5);
            console.log(
              String(Math.round((i - i0) * 16.7)).padStart(4),
              'ms place',
              (Math.hypot(l[1] - z[1], l[2] - z[2]) * 100).toFixed(1).padStart(5),
              'hips',
              far(HIP),
              'head',
              far(HEAD),
              'toes up',
              TOE.map((c, f) => ((l[c + 1] - floor[f]) * 100).toFixed(1).padStart(5)).join(' '),
              parts.find((x) => l[4] >= x.from && l[4] < x.to)?.name,
              (l[4] - (parts.find((x) => l[4] >= x.from && l[4] < x.to)?.from ?? 0)).toFixed(0),
            );
          }
        }
        let hip = -1,
          foot = -1;
        for (let i = i0; i <= end; i++) {
          if (hip < 0 && Math.hypot(log[i][HIP] - log[i0][HIP], log[i][HIP + 2] - log[i0][HIP + 2]) > 0.03) hip = i - i0;
          if (foot < 0 && TOE.some((c, f) => log[i][c + 1] - floor[f] > 0.04)) foot = i - i0;
        }
        let to90 = -1;
        for (let i = i0 + 2; i <= end && to90 < 0; i++) if (sp(i, HIP) > 0.9 * k.v) to90 = i - i0;
        const r = { hipsMs: Math.round(hip * 16.7), footMs: Math.round(foot * 16.7), fullSpeedMs: Math.round(to90 * 16.7), used: used(k.t, k.t + 0.8) };
        res[`start ${k.v} at ${k.t}s`] = r;
        console.log(
          `start to ${k.v} m/s`.padEnd(18),
          `hips move after ${r.hipsMs} ms, a foot lifts after ${r.footMs} ms, 90% of the speed after ${r.fullSpeedMs} ms | ${r.used}`,
        );
      }
      if (k.v <= 0.05 && was.v > 0.05) {
        let still = end,
          steps = 0,
          last = 0;
        for (let i = end; i > i0; i--) {
          if (Math.max(sp(i, FOOT[0]), sp(i, FOOT[1]), sp(i, HIP)) > 0.12) {
            still = i;
            break;
          }
        }
        const dx = Math.sin(was.dir),
          dz = Math.cos(was.dir);
        for (let i = i0; i <= still; i++) {
          const gap = (log[i][FOOT[0]] - log[i][FOOT[1]]) * dx + (log[i][FOOT[0] + 2] - log[i][FOOT[1] + 2]) * dz;
          if (last && Math.sign(gap) !== Math.sign(last) && Math.abs(gap) > 0.02) steps++;
          if (Math.abs(gap) > 0.02) last = gap;
        }
        let back = 0;
        for (let i = i0; i <= still; i++)
          back = Math.max(
            back,
            Math.hypot(log[i][HIP] - log[still][HIP], log[i][HIP + 2] - log[still][HIP + 2]) -
              Math.hypot(log[i0][HIP] - log[still][HIP], log[i0][HIP + 2] - log[still][HIP + 2]),
          );
        const r = {
          stillMs: Math.round((still - i0) * 16.7),
          wayM: +Math.hypot(log[still][1] - log[i0][1], log[still][2] - log[i0][2]).toFixed(2),
          steps,
          used: used(k.t, k.t + 0.8),
        };
        res[`stop from ${was.v} at ${k.t}s`] = r;
        console.log(`stop from ${was.v} m/s`.padEnd(18), `stands still after ${r.stillMs} ms and ${r.wayM} m, ${r.steps} steps | ${r.used}`);
      }
    }
  }
  if (more.includes('--json')) fs.writeFileSync(path.join(out, 'gait.json'), JSON.stringify(all, null, 1));
} finally {
  await b.close();
  await srv.close();
}
