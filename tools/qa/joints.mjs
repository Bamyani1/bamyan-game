// Do his joints bend the way a person's do? Without the game: node tools/qa/joints.mjs [guns,...] [--steps]
// Prints for each pose the turn of each wrist about the forearm, its bend, the roll of the upper arm, the way of the collar bone, in degrees from the bind pose.
// --steps instead: three seconds of walking, running and turning the view, 60 pictures a second: the largest change from one picture to the next (degrees), and how far the palms stray from the gun and the shoulders travel (cm).
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , only = 'ak,enfield,makarov'] = process.argv,
  ROOT = path.resolve(import.meta.dirname, '../..');
const srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5390 + Math.floor(Math.random() * 90), hmr: false } });
await srv.listen();
const b = await launch();
/** In the page: the joints of one moment, in degrees. */
function read() {
  const T = window.THREE,
    r = window.__rig(),
    B = r.def.bones,
    D = 180 / Math.PI,
    at = (n) => B.findIndex((b) => b.name === 'Bip01_' + n),
    q = (i) => new T.Quaternion().fromArray(r.mq, i * 4),
    p = (i) => new T.Vector3().fromArray(r.mp, i * 3),
    out = {};
  /** turn of bone i against its parent since the bind pose, split into a turn about `axis` (its own frame) and the rest */
  const split = (i, axis) => {
    const l = q(B[i].parent).invert().multiply(q(i)),
      d = B[i].quat.clone().invert().multiply(l);
    if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
    const s = d.x * axis.x + d.y * axis.y + d.z * axis.z,
      tw = 2 * Math.atan2(s, d.w),
      t = new T.Quaternion().setFromAxisAngle(axis, tw),
      sw = d.multiply(t.invert());
    return [Math.round(tw * D), Math.round(2 * Math.acos(Math.min(1, Math.abs(sw.w))) * D)];
  };
  for (const s of ['L', 'R']) {
    const h = at(s + '_Hand'),
      f = at(s + '_Forearm'),
      u = at(s + '_UpperArm'),
      c = at(s + '_Clavicle'),
      ax = (j) => B[j].pos.clone().normalize(),
      hand = split(h, ax(at(s + '_Finger2'))),
      fore = split(f, ax(h)),
      up = split(u, ax(f)),
      col = split(c, ax(u));
    const e =
      p(f)
        .sub(p(u))
        .angleTo(p(h).sub(p(f))) * D;
    out[s] = {
      wristTurn: hand[0],
      wristBend: hand[1],
      foreTurn: fore[0],
      elbow: Math.round(e),
      armRoll: up[0],
      armSwing: up[1],
      collar: col[1],
      elbowOut: +((p(f).x - p(u).x) * (s === 'L' ? 1 : -1)).toFixed(2),
      elbowUp: +(p(f).y - p(u).y).toFixed(2),
    };
  }
  return out;
}
/** In the page: a scene with the joints read at every step. */
function film([d, src]) {
  const read = eval(`(${src})`),
    r = window.__rig(),
    T = window.THREE,
    own = Object.getPrototypeOf(r).update,
    B = r.def.bones,
    at = (n) => B.findIndex((b) => b.name === 'Bip01_' + n),
    log = [],
    miss = [0, 0],
    p = (i) => new T.Vector3().fromArray(r.mp, i * 3);
  const L = at('L_UpperArm'),
    R = at('R_UpperArm'),
    hd = at('Head');
  r.update = function (...a) {
    own.apply(this, a);
    const o = read();
    log.push({ ...o, l: p(L), r: p(R), h: p(hd) });
    for (const i of [0, 1]) if (log.length > 60) miss[i] = Math.max(miss[i], r.palms[i].miss);
  };
  try {
    window.__play(d, 4, [], [], 100, 100);
  } finally {
    delete r.update;
  }
  const l = log.slice(60),
    most = (f) => {
      let m = 0;
      for (let i = 1; i < l.length; i++) {
        let x = Math.abs(f(l[i]) - f(l[i - 1]));
        if (x > 180) x = 360 - x;
        m = Math.max(m, x);
      }
      return Math.round(m);
    },
    span = (f) => {
      const v = l.map(f);
      return Math.round((Math.max(...v) - Math.min(...v)) * 100);
    },
    turn = l.map((o) => Math.atan2(o.l.z - o.r.z, o.l.x - o.r.x) * 57.3);
  const j = ['L', 'R'].map(
    (s) =>
      `${s} wrist ${most((o) => o[s].wristTurn)}/${most((o) => o[s].wristBend)} forearm ${most((o) => o[s].foreTurn)} upper ${most((o) => o[s].armRoll)} elbow ${most((o) => o[s].elbow)} least ${Math.min(...l.map((o) => o[s].elbow))} mostbend ${Math.max(...l.map((o) => o[s].wristBend))} mostturn ${Math.max(...l.map((o) => Math.abs(o[s].wristTurn)))}`,
  );
  return `${j.join(' | ')} | palms off ${miss.map((x) => (x * 100).toFixed(1))} cm | shoulders ahead-back ${span((o) => o.l.z)} ${span((o) => o.r.z)} line ${Math.round(Math.max(...turn) - Math.min(...turn))} deg | head side ${span((o) => o.h.x)} up ${span((o) => o.h.y)}`;
}
try {
  const p = await b.newPage({ viewport: { width: 200, height: 150 } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/arm.html`);
  await p.waitForFunction('document.title === "ready"', null, { timeout: 120000 });
  const MOVE = {
    stand: { up: true },
    aimwalk: { up: true, v: 2 },
    aimrun: { up: true, v: 2.8 },
    aimside: { up: true, v: 1.7, dir: 1.57 },
    aimback: { up: true, v: 1.6, dir: 3.14 },
    lowwalk: { v: 1.5 },
    lowrun: { v: 3.6 },
    sprint: { v: 5.6, run: 1 },
    crouchwalk: { up: true, low: true, v: 1.25 },
  };
  if (process.argv.includes('--steps')) {
    for (const id of only.split(',')) {
      await p.evaluate((id) => __load('hero', id), id);
      for (const [n, d] of Object.entries(MOVE)) console.log(id.padEnd(8), n.padEnd(11), await p.evaluate(film, [d, read.toString()]));
    }
  } else {
    const DO = {
      low: {},
      run: { v: 5.2, run: 1 },
      aim: { up: true },
      up30: { up: true, pitch: 0.5 },
      down30: { up: true, pitch: -0.5 },
      crouched: { up: true, low: true },
      walkaim: { up: true, v: 2 },
    };
    for (const id of only.split(',')) {
      await p.evaluate((id) => __load('hero', id), id);
      for (const [n, d] of Object.entries(DO)) {
        await p.evaluate(([d]) => __play(d, 1.2, [], [], 100, 100), [d]);
        const o = await p.evaluate(read);
        for (const s of ['L', 'R'])
          console.log(
            id.padEnd(8),
            n.padEnd(9),
            s,
            Object.entries(o[s])
              .map(([k, v]) => `${k} ${v}`)
              .join('  '),
          );
      }
    }
  }
} finally {
  await b.close();
  await srv.close();
}
