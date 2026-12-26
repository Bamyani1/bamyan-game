// Speed in the cities. feel.mjs measures Bamyan and the fights; the two grew apart, this one keeps the scenes of Kabul and of the grey test city.
// node tools/qa/feel-city.mjs mwalk mdrive kwalk kdrive khill kheat (dusk: the walk again, while the shops close; night: under the lamps; thursday: at 16:00, when the bazaar is fullest; fields, autumn: past the fields to Sayedabad in summer and in autumn)   nothing = the first five, about 3 minutes, one scene about 45 seconds; needs a graphics chip and a computer that does nothing else
//   race/race         45 seconds of one step of a chapter two mission (mission/step), played by its bot from chapter2.mjs
//   mwalk mdrive   Kabul itself: on foot past the shops of Jada-e Maiwand, and along the whole street by car
//   kwalk kdrive khill kheat   the grey test city (fetch it first: node tools/city/grey.mjs): a lane and 1.2 km of avenue in the west, where the houses stand closest, a look all round from 150 m up, and 15 minutes of driving to warm the computer; about 1.5 minutes each and 17 for kheat
//   --fits a,b        plays them once for each: now = the game as it is, else what ?fit= takes, with + between (tall+far+mid+hide). kheat takes the first one that held 57 pictures a second in the others
//   --out dir         raw frames of every scene, default work/feel
//   --save file.json  the summary, to compare a later version with
//   --against file    prints the change against an earlier summary
//   --versus dir      a folder with an older built game (dist): every scene is played with that one and with this one in turn, old new new old, so that a warm computer is no excuse
//   --secs n          shorter scenes
//   --profile         a readable build and a sampling profiler: names the functions behind the slowest frames (its own times are a little higher); the .cpuprofile file opens in Chrome
//   --headed          a real window instead of a hidden one
// Same picture size as Chrome full screen on a 13 inch MacBook Air (1440x812 at 2x), the built game, a fresh page for every scene, dice thrown the same way each time.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { build, preview } from 'vite';
import { execFileSync } from 'child_process';
process.env.QUIET_OK = '1';
process.env.LONG ??= process.argv.includes('kheat') ? '50' : '15';
const { launch, alone } = await import('./browser.mjs');
const { bots } = await import('./chapter2.mjs');
const ROOT = path.resolve(import.meta.dirname, '../..'),
  av = process.argv.slice(2),
  opt = (k, d) => {
    const i = av.indexOf(k);
    return i < 0 ? d : av[i + 1];
  },
  has = (k) => av.includes(k);
const OUT = path.resolve(opt('--out', path.join(ROOT, 'work/feel'))),
  PROFILE = has('--profile'),
  W = 1440,
  H = 812;
const ALL = ['load', 'walk', 'dusk', 'drive', 'area', 'fight'],
  /* the same walk at another hour */ HOURS = { dusk: 18.55, night: 20.5, thursday: 16 },
  onFoot = (s) => s === 'walk' || s in HOURS,
  /* only when named: start, goal, speed, seconds; about a kilometre in each valley, new ground all the way */ MORE = {
    foladi: [[-2600, 1600], [-9800, 6728], 18, 70],
    kakrak: [[1580, 2300], [1741, 7750], 16, 70],
    zohak: [[2150, 400], [9000, 900], 20, 70],
    fields: [[480, 260], [1200, 1200], 20, 36],
    autumn: [[480, 260], [1200, 1200], 20, 36],
  },
  /* the city: way, seconds, top speed */ CITY = {
    mwalk: { city: 'kabul', from: [3880, 1182], to: [4100, 1160], secs: 40, foot: 1 },
    mdrive: { city: 'kabul', from: [3450, 1223], to: [5450, 996], secs: 90, max: 16 },
    kwalk: { from: [7880, 7108], to: [7600, 7330], secs: 24, foot: 1 },
    kdrive: { from: [7373, 6144], to: [7110, 7800], secs: 70, max: 18 },
    khill: { from: [11800, 4700], secs: 36, foot: 1 },
    kheat: { from: [7373, 6144], to: [7110, 7800], secs: 900, max: 18 },
  },
  FITS = opt('--fits', 'now').split(','),
  pick = av.filter((a) => a in CITY || ALL.includes(a) || a in MORE || a in HOURS || /^[a-z]+\/[a-z]+$/.test(a)),
  scenes = pick.length ? pick : ALL;
fs.mkdirSync(OUT, { recursive: true });
const dist = path.join(OUT, PROFILE ? 'dist-readable' : 'dist');
const free = await alone('Make the game feel smooth: feel.mjs', av.includes('--versus') ? 0.35 : 0.13); // other test browsers wait, and the build below doesn't spoil a measurement of theirs
await build({ root: ROOT, logLevel: 'error', build: { outDir: dist, emptyOutDir: true, minify: PROFILE ? false : undefined } });
const VS = opt('--versus'),
  SECS = +opt('--secs', 99);
const older = VS && (await preview({ root: ROOT, logLevel: 'error', build: { outDir: path.resolve(VS) }, preview: { port: 5311, host: 'localhost' } }));
const server = await preview({ root: ROOT, logLevel: 'error', build: { outDir: dist }, preview: { port: 5310, host: 'localhost' } }),
  url = server.resolvedUrls.local[0].replace(/\/$/, '');

/** In the page before the game: writes down each frame and everything sent to the graphics chip in it. */
function recorder() {
  let s = 20261224;
  Math.random = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const R = (window.__rec = { on: false, f: [], gpuOk: false }),
    n = { link: 0, tex: 0, buf: 0 };
  let gl = null,
    ext = null;
  const wait = [];
  const P = WebGL2RenderingContext.prototype,
    count = (name, f) => {
      const o = P[name];
      P[name] = function (...a) {
        f(a);
        return o.apply(this, a);
      };
    };
  count('linkProgram', () => n.link++);
  for (const k of [
    'texImage2D',
    'texSubImage2D',
    'texImage3D',
    'texSubImage3D',
    'texStorage2D',
    'compressedTexImage2D',
    'compressedTexSubImage2D',
    'generateMipmap',
  ])
    count(k, () => n.tex++);
  {
    /* MB of pictures on the graphics chip */ const at = {},
      size = new Map(),
      B = { 0x8229: 1, 0x822b: 2, 0x881a: 8, 0x81a5: 2, 0x8232: 1, 0x83f1: 0.5, 0x8d7c: 1 };
    let u = 0;
    count('activeTexture', ([k]) => {
      u = k;
    });
    count('bindTexture', ([t, o]) => {
      at[u + '-' + t] = o;
    });
    count('deleteTexture', ([o]) => size.delete(o));
    const add = (t, f, w, h, d, l) => {
      const o = at[u + '-' + (t > 0x8514 && t < 0x851b ? 0x8513 : t)];
      let m = 0;
      for (let i = 0; i < l; i++) m += Math.max(1, w >> i) * Math.max(1, h >> i) * d * (B[f] ?? 4);
      if (o) size.set(o, (size.get(o) ?? 0) + m);
    };
    count('texStorage2D', ([t, l, f, w, h]) => add(t, f, w, h, t === 0x8513 ? 6 : 1, l));
    count('texStorage3D', ([t, l, f, w, h, d]) => add(t, f, w, h, d, l));
    count('texImage2D', ([t, , f, ...a]) => (a.length > 4 ? add(t, f, a[0], a[1], 1, 1) : add(t, f, a[2]?.width ?? 0, a[2]?.height ?? 0, 1, 1)));
    R.pictures = () => Math.round([...size.values()].reduce((x, y) => x + y, 0) / 1e6);
  }
  count('bufferData', (a) => {
    n.buf += typeof a[1] === 'number' ? a[1] : (a[1]?.byteLength ?? 0);
  });
  count('bufferSubData', (a) => {
    n.buf += a[4] ? a[4] * a[2].BYTES_PER_ELEMENT : (a[2]?.byteLength ?? 0);
  });
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (k, ...a) {
    const c = get.call(this, k, ...a);
    if (k === 'webgl2' && this.id === 'game' && !gl) {
      gl = c;
      ext = c.getExtension('EXT_disjoint_timer_query_webgl2');
      R.gpuOk = !!ext;
    }
    return c;
  };
  const raf = (window.__raf = window.requestAnimationFrame.bind(window));
  /* the player's own loop uses the plain one, or it would be written down as frames */ let last = 0;
  window.requestAnimationFrame = (cb) =>
    raf((t) => {
      const g = window.__game;
      if (!R.on || !g || !gl) {
        last = t;
        return cb(t);
      }
      while (wait.length && gl.getQueryParameter(wait[0].q, gl.QUERY_RESULT_AVAILABLE)) {
        const { q, f } = wait.shift();
        f.gpu = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
        gl.deleteQuery(q);
      }
      const f = { t, dt: t - last };
      last = t;
      n.link = n.tex = n.buf = 0;
      let q = null;
      if (ext && wait.length < 8) {
        q = gl.createQuery();
        gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
      }
      const a = performance.now();
      cb(t);
      f.cpu = performance.now() - a;
      if (q) {
        gl.endQuery(ext.TIME_ELAPSED_EXT);
        wait.push({ q, f });
      }
      const i = g.engine.renderer.info.render,
        p = g.player.position,
        c = g.camera;
      Object.assign(f, {
        lack: window.__valley?.busy ?? 0,
        calls: i.calls,
        tris: i.triangles,
        link: n.link,
        tex: n.tex,
        buf: n.buf,
        scale: g.engine.scale,
        x: p.x,
        z: p.z,
        v: g.player.vehicle ? g.player.vehicle.speed : 0,
        cx: c.position.x,
        cy: c.position.y,
        cz: c.position.z,
        qx: c.quaternion.x,
        qy: c.quaternion.y,
        qz: c.quaternion.z,
        qw: c.quaternion.w,
      });
      R.f.push(f);
    });
  R.long = [];
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (R.on) R.long.push({ t: e.startTime, d: e.duration });
    }).observe({ type: 'longtask' });
  } catch {
    /* not everywhere */
  }
}

/** The players. Real keys and mouse movement, no shortcuts once the clock runs. */
function players() {
  const g = window.__game,
    I = g.input,
    wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
    held = new Set(),
    KEYS = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ShiftLeft', 'Space'];
  const hold = (...k) => {
    for (const q of KEYS) {
      const on = k.includes(q);
      if (on !== held.has(q)) {
        I.sim(q, on);
        if (on) held.add(q);
        else held.delete(q);
      }
    }
  };
  const line = (pts) => {
    const r = pts;
    let seg = 0;
    return {
      left: () => {
        const p = g.player.position,
          e = r[r.length - 1];
        return Math.hypot(e[0] - p.x, e[1] - p.z);
      },
      ahead: (m) => {
        const p = g.player.position;
        let bd = 1e9,
          bi = seg,
          bt = 0;
        for (let i = seg; i < Math.min(r.length - 1, seg + 12); i++) {
          const ax = r[i][0],
            az = r[i][1],
            ux = r[i + 1][0] - ax,
            uz = r[i + 1][1] - az,
            t = Math.max(0, Math.min(1, ((p.x - ax) * ux + (p.z - az) * uz) / (ux * ux + uz * uz || 1))),
            d = Math.hypot(ax + ux * t - p.x, az + uz * t - p.z);
          if (d < bd) {
            bd = d;
            bi = i;
            bt = t;
          }
        }
        seg = bi;
        let i = bi,
          t = bt;
        while (i < r.length - 1) {
          const l = Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]);
          if (m <= l * (1 - t)) {
            const k = t + m / (l || 1);
            return [r[i][0] + (r[i + 1][0] - r[i][0]) * k, r[i][1] + (r[i + 1][1] - r[i][1]) * k];
          }
          m -= l * (1 - t);
          i++;
          t = 0;
        }
        return r[r.length - 1];
      },
    };
  };
  const each = (f) =>
    new Promise((done) => {
      const t0 = performance.now();
      let duty = 0;
      const go = () => {
        const t = (performance.now() - t0) / 1000;
        if (
          f(t, (x) => {
            duty += x;
            if (duty >= 1) {
              duty -= 1;
              return true;
            }
            return false;
          }) === false
        ) {
          hold();
          done(t);
        } else __raf(go);
      };
      go();
    });
  window.__play = {
    /** one step of a mission with its own bot */
    bot(step, secs) {
      let last = 0;
      const B = {
          run: () => g.missions.run,
          step: () => step,
          tap: (k) => {
            I.sim(k, true);
            setTimeout(() => I.sim(k, false), 60);
          },
        },
        T = () => performance.now() / 1000,
        tap = (k, every = 0.8) => {
          if (T() - last < every) return false;
          last = T();
          B.tap(k);
          return true;
        };
      return each((t) => {
        const r = g.missions.run;
        if (t > secs || !r || r.over || r.mission.steps[r.step].id !== step.split('/')[1]) return false;
        if (g.player.state !== 'scripted') __ch2[step]({ g, B, T, hold, tap, wrap });
      });
    },
    at(x, z, yaw) {
      g.player.teleport(x, z, yaw);
      g.player.camera.yaw = yaw;
    },
    route(a, b) {
      return g.vehicles.route({ x: a[0], y: 0, z: a[1] }, { x: b[0], y: 0, z: b[1] });
    },
    car(look, x, z, yaw) {
      const v = g.vehicles.spawn('corolla', { x, z, yaw, look, id: 'feel' });
      g.vehicles.enter(v);
      g.player.camera.yaw = yaw;
    },
    /** jogs, runs, and looks round with the mouse as a visitor does */
    walk(pts, secs) {
      const L = line(pts);
      return each((t) => {
        if (t > secs || L.left() < 3) return false;
        const look = t % 14 > 10.5;
        if (look) {
          I.mouse.dx += 26 * Math.cos(((t % 14) - 10.5) * 1.795);
          hold('KeyW');
          return;
        }
        const a = L.ahead(4),
          p = g.player.position,
          e = wrap(Math.atan2(a[0] - p.x, a[1] - p.z) - g.player.camera.yaw);
        I.mouse.dx -= Math.max(-30, Math.min(30, (e / 0.0021) * 0.12));
        hold('KeyW', t % 14 > 5 ? 'ShiftLeft' : '');
      });
    },
    /** as fast as the road allows, round whatever is in the way */
    drive(pts, max, secs) {
      const L = line(pts);
      let stuck = 0,
        back = 0;
      return each((t, duty) => {
        const v = g.player.vehicle;
        if (!v || t > secs || L.left() < 15) return false;
        const p = v.position,
          s = v.speed,
          a = L.ahead(6 + Math.abs(s) * 0.55),
          b = L.ahead(10 + Math.abs(s) * 1.6),
          fx = Math.sin(v.yaw),
          fz = Math.cos(v.yaw);
        let off = 0,
          lim = max;
        for (const o of g.vehicles.list) {
          if (o === v) continue;
          const dx = o.position.x - p.x,
            dz = o.position.z - p.z,
            f = dx * fx + dz * fz,
            l = dx * fz - dz * fx;
          if (f > 1 && f < 10 + s * 1.4 && Math.abs(l) < 2.3) {
            off = l >= 0 ? -3 : 3;
            lim = Math.min(lim, 10);
          }
        }
        const e = wrap(Math.atan2(a[0] - p.x + fz * off, a[1] - p.z - fx * off) - v.yaw),
          e2 = wrap(Math.atan2(b[0] - p.x, b[1] - p.z) - v.yaw),
          want = Math.max(5, Math.min(lim, max * (1.1 - Math.abs(e2) * 1.3)));
        if (t < back) return hold('KeyS', e > 0 ? 'KeyD' : 'KeyA');
        if (Math.abs(s) < 0.7 && t > 3) {
          stuck ||= t;
          if (t - stuck > 1.5) {
            back = t + 1.6;
            stuck = 0;
          }
        } else stuck = 0;
        hold(duty(Math.min(1, Math.abs(e) * 2.6)) ? (e > 0 ? 'KeyA' : 'KeyD') : '', s < want ? 'KeyW' : s > want + 2 ? 'KeyS' : '');
      });
    },
    /** stands and turns once round, slowly */
    turn(secs) {
      let last = 0;
      const y0 = g.player.camera.yaw;
      return each((t) => {
        if (t > secs) return false;
        last = t;
        g.player.camera.yaw = y0 + (last / secs) * Math.PI * 2;
      });
    },
    /** the same way there and back until the time is over; at the end, or where it hangs, the car is put on the road again, pointing forward */
    async shuttle(a, b, max, secs) {
      const t0 = performance.now(),
        left = () => secs - (performance.now() - t0) / 1000;
      let goal = b,
        put = false,
        lost = 0;
      while (left() > 1 && lost < 20) {
        const p = g.player.position,
          x = p.x,
          z = p.z,
          r = this.route([x, z], goal),
          e = r[r.length - 1];
        if (r.length < 3 || Math.hypot(e[0] - x, e[1] - z) < 25) {
          goal = goal === b ? a : b;
          put = true;
          lost++;
          continue;
        }
        if (put) {
          g.player.vehicle.place(r[0][0], r[0][1], Math.atan2(r[2][0] - r[0][0], r[2][1] - r[0][1]));
          put = false;
        }
        await this.drive(r, max, Math.min(40, left()));
        if (Math.hypot(p.x - x, p.z - z) < 30) {
          put = true;
          lost++;
        } else lost = 0;
      }
    },
    foes(n) {
      const p = g.player.position;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283,
          c = g.npcs.spawn({
            model: i % 2 ? 'looter_a' : 'looter_b',
            x: p.x + Math.sin(a) * 6,
            z: p.z + Math.cos(a) * 6,
            yaw: a + Math.PI,
            id: 'feel' + i,
            story: true,
            health: 80,
          });
        c.setHostile(true, { aggro: 40 });
      }
    },
    fight(secs) {
      let hit = 0;
      return each((t) => {
        if (t > secs) return false;
        const P = g.player;
        P.health = Math.max(P.health, 60);
        const foe = g.npcs.list.filter((c) => c.hostile && !c.down).sort((a, b) => a.position.distanceTo(P.position) - b.position.distanceTo(P.position))[0];
        if (!foe) return false;
        const dx = foe.position.x - P.position.x,
          dz = foe.position.z - P.position.z,
          d = Math.hypot(dx, dz),
          e = wrap(Math.atan2(dx, dz) - P.camera.yaw);
        I.mouse.dx -= Math.max(-30, Math.min(30, (e / 0.0021) * 0.1));
        hold(d > 1.35 ? 'KeyW' : '', d > 5 ? 'ShiftLeft' : '');
        if (d < 1.9 && t - hit > 0.42) {
          hit = t;
          if (((t * 10) | 0) % 3) I.mouse.leftHit = true;
          else I.mouse.rightHit = true;
        }
      });
    },
  };
}

const q = (a, k) => (a.length ? a[Math.min(a.length - 1, Math.floor(k * a.length))] : 0),
  r1 = (v) => Math.round(v * 10) / 10;
const stat = (l) => {
  const a = [...l].sort((x, y) => x - y);
  return { mid: r1(q(a, 0.5)), p95: r1(q(a, 0.95)), p99: r1(q(a, 0.99)), max: r1(a[a.length - 1] ?? 0) };
};
/** Why a frame was late: new shaders, uploads, the game's own work, the chip, or something between two frames. */
const why = (f, prev) => {
  const w = [];
  if (f.link) w.push(`${f.link} shaders`);
  if (f.tex > 6) w.push(`${f.tex} texture uploads`);
  if (f.buf > 1.5e6) w.push(`${r1(f.buf / 1e6)} MB of shapes`);
  const p = prev ?? f;
  if (p.link) w.push(`${p.link} shaders just before`);
  if (p.tex > 6) w.push(`${p.tex} texture uploads just before`);
  if (p.buf > 1.5e6) w.push(`${r1(p.buf / 1e6)} MB of shapes just before`);
  if (Math.max(f.cpu, p.cpu) > 14) w.push(`${r1(Math.max(f.cpu, p.cpu))} ms of script`);
  if (Math.max(f.gpu ?? 0, p.gpu ?? 0) > 16) w.push(`${r1(Math.max(f.gpu ?? 0, p.gpu ?? 0))} ms on the chip`);
  return w.join(', ') || 'between two frames (worker, memory, other programs)';
};
function sum(f, long) {
  const dt = f.map((x) => x.dt),
    a = [...dt].sort((x, y) => y - x),
    secs = dt.reduce((s, x) => s + x, 0) / 1000,
    worst = a.slice(0, Math.max(1, Math.round(a.length * 0.01)));
  const slow = f
    .map((x, i) => ({ x, p: f[i - 1] }))
    .filter((o) => o.x.dt > 25)
    .sort((o, k) => k.x.dt - o.x.dt)
    .slice(0, 12)
    .map(({ x, p }) => ({ ms: r1(x.dt), at: [Math.round(x.x), Math.round(x.z)], s: r1((x.t - f[0].t) / 1000), why: why(x, p) }));
  return {
    secs: r1(secs),
    fps: r1(f.length / secs),
    low1: r1(1000 / (worst.reduce((s, x) => s + x, 0) / worst.length)),
    frame: stat(dt),
    late: dt.filter((x) => x > 25).length,
    over50: dt.filter((x) => x > 50).length,
    over100: dt.filter((x) => x > 100).length,
    cpu: stat(f.map((x) => x.cpu)),
    gpu: stat(f.filter((x) => x.gpu).map((x) => x.gpu)),
    calls: stat(f.map((x) => x.calls)),
    tris: r1(stat(f.map((x) => x.tris / 1e6)).mid),
    scale: r1((100 * f.reduce((s, x) => s + x.scale, 0)) / f.length),
    minScale: Math.round(100 * Math.min(...f.map((x) => x.scale))),
    longTasks: long.length,
    slow,
  };
}

/** What the browser holds, MB: the page and the graphics process. */
const weight = () => {
  const o = { page: 0, chip: 0 };
  for (const l of execFileSync('ps', ['-axo', 'rss=,command='], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n')) {
    const n = parseInt(l) / 1000;
    if (!/chrom/i.test(l) || !/headless|playwright/i.test(l)) continue;
    if (l.includes('--type=renderer')) o.page = Math.max(o.page, Math.round(n));
    if (l.includes('--type=gpu-process')) o.chip = Math.max(o.chip, Math.round(n));
  }
  return o;
};
const minutes = (f) => {
  const o = [];
  for (const x of f) (o[Math.floor((x.t - f[0].t) / 60000)] ??= []).push(x);
  return o
    .filter((m) => m.length > 60)
    .map((m) => {
      const a = sum(m, []);
      return [a.fps, a.low1, a.gpu.mid, a.cpu.mid, a.scale];
    });
};
const heat = () => {
  try {
    return process.platform === 'darwin'
      ? execFileSync('pmset', ['-g', 'therm'], { encoding: 'utf8' })
          .trim()
          .replace(/\s*\n\s*/g, '; ')
      : '';
  } catch {
    return '';
  }
};

/** Names behind the slow frames: self time of each function inside them. */
function blame(prof, f) {
  const node = new Map(prof.nodes.map((n) => [n.id, n])),
    up = new Map();
  for (const n of prof.nodes) for (const c of n.children ?? []) up.set(c, n.id);
  const t0 = f.clock;
  let t = prof.startTime;
  const S = prof.samples.map((id, i) => ({ id, t: (t += prof.timeDeltas[i]), d: prof.timeDeltas[i + 1] ?? 0 }));
  const name = (n) => {
    const c = n.callFrame;
    return `${c.functionName || '(nameless)'} ${path.basename(c.url).replace(/-[\w-]{8}\.js/, '')}:${c.lineNumber + 1}`;
  };
  const out = [];
  const late = f.frames
    .map((x, i) => ({ x, p: f.frames[i - 1] }))
    .filter((o) => o.x.dt > 25)
    .sort((a, b) => b.x.dt - a.x.dt)
    .slice(0, 14);
  for (const { x } of late) {
    const a = (x.t - x.dt - t0.page) * 1000 + t0.prof,
      b = a + x.dt * 1000 + 3000,
      self = new Map(),
      tot = new Map();
    for (const s of S)
      if (s.t >= a && s.t < b) {
        let n = node.get(s.id);
        self.set(name(n), (self.get(name(n)) ?? 0) + s.d);
        const seen = new Set();
        for (let id = s.id; id; id = up.get(id)) {
          const k = name(node.get(id));
          if (!seen.has(k)) {
            seen.add(k);
            tot.set(k, (tot.get(k) ?? 0) + s.d);
          }
        }
      }
    const top = (m, k) =>
      [...m]
        .sort((u, v) => v[1] - u[1])
        .slice(0, k)
        .map(([w, v]) => `${r1(v / 1000)} ${w}`);
    out.push({ ms: r1(x.dt), cpu: r1(x.cpu), s: r1((x.t - f.frames[0].t) / 1000), self: top(self, 6), total: top(tot, 14) });
  }
  const all = new Map();
  for (const s of S) {
    const k = name(node.get(s.id));
    all.set(k, (all.get(k) ?? 0) + s.d);
  }
  const span = (S[S.length - 1].t - S[0].t) / 1000;
  return {
    late: out,
    perFrame: [...all]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 45)
      .map(([k, v]) => `${((v / 1000 / span) * 16.67).toFixed(2)} ms ${k}`),
  };
}

const res = {
  when: new Date().toISOString().slice(0, 16),
  power: process.platform === 'darwin' ? (execFileSync('pmset', ['-g', 'batt'], { encoding: 'utf8' }).match(/'(.*)'/)?.[1] ?? '') : '',
  others: +os.loadavg()[0].toFixed(1),
  commit: execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(),
  size: `${W}x${H}@2x, high`,
  scenes: {},
};
let b;
try {
  b = await launch(has('--headed') ? ['--window-size=1440,900'] : [], { headless: !has('--headed') });
  for (const [s, base, tag] of scenes.flatMap((s) =>
    s in CITY
      ? (s === 'kheat' ? ['?'] : FITS).map((f) => [s, url, '-' + f])
      : VS
        ? [
            [s, older.resolvedUrls.local[0].replace(/\/$/, ''), 'old1'],
            [s, url, 'new1'],
            [s, url, 'new2'],
            [s, older.resolvedUrls.local[0].replace(/\/$/, ''), 'old2'],
          ]
        : [[s, url, '']],
  )) {
    const C = CITY[s],
      held = (f) => ['kwalk', 'kdrive', 'khill'].every((k) => (res.scenes[`${k}-${f}`]?.fps ?? 60) >= 57),
      fit = !C ? '' : tag === '-?' ? (FITS.find(held) ?? FITS[FITS.length - 1]) : tag.slice(1),
      sid = C ? `${s}-${fit}` : s + tag;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 }),
      p = await ctx.newPage(),
      bad = new Set();
    p.on('pageerror', (e) => bad.add(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') bad.add(m.text().slice(0, 300));
    });
    await p.addInitScript(recorder);
    // ?qa makes three.js read the log of every new shader, which waits for the graphics chip: 30 to 50 ms that no player ever gets
    if (!process.env.BLIND)
      await p.addInitScript(() => {
        let v;
        Object.defineProperty(window, '__game', {
          configurable: true,
          get: () => v,
          set(g) {
            v = g;
            g.engine.renderer.debug.checkShaderErrors = false;
          },
        });
      });
    const t0 = Date.now();
    await p.goto(
      base +
        (s === 'load' ? '/' : '/?qa&t=10' + (C ? `&city=${C.city ?? 'grey'}&off=amir,heritage${fit === 'now' ? '' : `&fit=${fit.replaceAll('+', ',')}`}` : '')),
    );
    await p.waitForFunction('window.__ready', null, { timeout: 150000 });
    const ready = (Date.now() - t0) / 1000;
    if (process.env.BLIND)
      await p.evaluate(() => {
        __game.engine.gate.on = false;
      }); // without a graphics chip only the way through a scene can be tried
    if (s === 'load') {
      const freeze = await p.evaluate(() => performance.getEntriesByType('resource').reduce((n, e) => n + e.encodedBodySize, 0) / 1e6);
      await p.waitForTimeout(2500);
      await p.screenshot({ path: path.join(OUT, 'title.png') });
      const c0 = Date.now();
      await p.evaluate(() => {
        __rec.on = true;
      });
      await p.getByText('New game', { exact: true }).first().click();
      await p
        .waitForFunction(() => __game.missions.active && !__game.ui.blocking && !!document.querySelector('.b-lb, .b-obj, .b-ban'), null, { timeout: 30000 })
        .catch(() => bad.add('the first mission did not start'));
      const start = (Date.now() - c0) / 1000;
      await p.waitForTimeout(6000);
      const f = await p.evaluate(() => {
        __rec.on = false;
        return __rec.f.slice(1);
      });
      res.scenes[sid] = { ready: r1(ready), newGame: r1(start), MB: r1(freeze), first6s: sum(f, []) };
      fs.writeFileSync(path.join(OUT, sid + '.json'), JSON.stringify(f));
      console.log(sid, JSON.stringify({ ready: r1(ready), newGame: r1(start), MB: r1(freeze) }));
      if (bad.size) console.log('  errors:', [...bad].slice(0, 5));
      await ctx.close();
      continue;
    }
    const step = s.includes('/') ? s.split('/') : null;
    await p.evaluate(players);
    if (s === 'autumn' || s === 'fields') {
      await p.evaluate(
        (k) => {
          __game.sky.force = k;
        },
        s === 'autumn' ? s : 'summer',
      );
      await p.waitForTimeout(6000);
    }
    if (step) {
      await p.evaluate(bots);
      await p.evaluate(([id]) => __game.missions.start(id), step);
      await p.waitForFunction(() => __game.missions.run, null, { timeout: 20000 });
      await p.evaluate(
        ([id, k]) =>
          __game.missions.start(
            id,
            __game.missions.run.mission.steps.findIndex((q) => q.id === k),
          ),
        step,
      );
      await p.waitForTimeout(1500);
      await p.waitForFunction(
        (k) => {
          const r = __game.missions.run;
          return r && !r.over && r.mission.steps[r.step].id === k && __game.player.state !== 'scripted' && !document.querySelector('.b-lb');
        },
        step[1],
        { timeout: 40000 },
      );
    }
    let stands = 0;
    if (C) {
      const t1 = Date.now();
      await p.evaluate(
        ([a, foot]) => {
          const P = __play;
          P.at(a[0], a[1] + (foot ? 0 : 4), 1.57);
        },
        [C.from, C.foot],
      );
      await p.waitForTimeout(600);
      await p.waitForFunction('__valley.busy === 0', null, { timeout: 60000, polling: 100 }).catch(() => bad.add('the city was not finished after a minute'));
      stands = r1((Date.now() - t1) / 1000);
      await p.evaluate((c) => {
        const P = __play;
        if (!c.to) return;
        window.__pts = P.route(c.from, c.to);
        const [a, , b] = __pts;
        if (!b) throw new Error('no way through the city');
        const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
        if (c.foot) P.at(a[0], a[1], yaw);
        else P.car('corolla', a[0], a[1], yaw);
      }, C);
      await p.waitForTimeout(4000);
    }
    const cdp = PROFILE ? await ctx.newCDPSession(p) : null;
    if (!step && !C)
      await p.evaluate(
        ([s, far, foot, hour]) => {
          const P = __play;
          window.__pts = far
            ? P.route(...far)
            : foot
              ? P.route([60, -232], [700, -262])
              : s === 'drive'
                ? P.route([-30, -201], [1274, -123])
                : s === 'area'
                  ? P.route([-60, -190], [-900, -600])
                  : [
                      [300, -240],
                      [310, -240],
                    ];
          const a = __pts[0],
            c = __pts[1],
            yaw = Math.atan2(c[0] - a[0], c[1] - a[1]);
          if (hour) {
            const w = __game.npcs.ambient?.folk?.week;
            if (s === 'thursday' && w) w.hold = 5;
            __game.sky.frozen = s !== 'dusk';
            __game.sky.set(hour);
          }
          if (foot || s === 'fight') P.at(a[0], a[1], yaw);
          else {
            P.at(a[0], a[1] + 4, yaw);
            P.car('corolla', a[0], a[1], yaw);
          }
        },
        [s, MORE[s], onFoot(s), HOURS[s]],
      );
    if (!step && !C) await p.waitForTimeout(4000);
    if (cdp) {
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
      await cdp.send('Profiler.start');
    }
    const page0 = await p.evaluate(() => {
      __rec.f.length = 0;
      __rec.on = true;
      return performance.now();
    });
    const secs = C
      ? await p.evaluate(
          ([s, c, m]) =>
            s === 'kwalk' || s === 'mwalk'
              ? __play.walk(__pts, Math.min(m, c.secs))
              : s === 'kdrive' || s === 'mdrive'
                ? __play.drive(__pts, c.max, Math.min(m, c.secs))
                : s === 'khill'
                  ? __play.turn(Math.min(m, c.secs))
                  : __play.shuttle(c.from, c.to, c.max, m < 99 ? m : c.secs),
          [s, C, SECS],
        )
      : await p.evaluate(
          ([s, m, far, foot]) =>
            s.includes('/')
              ? __play.bot(s, 45)
              : foot
                ? __play.walk(__pts, Math.min(m, 24))
                : s === 'drive'
                  ? __play.drive(__pts, 22, Math.min(m, 28))
                  : far
                    ? __play.drive(__pts, far[2], Math.min(m, far[3]))
                    : s === 'area'
                      ? __play.drive(__pts, 20, Math.min(m, 36))
                      : (__play.foes(4), __play.fight(Math.min(m, 12))),
          [s, SECS, MORE[s], onFoot(s)],
        );
    const got = await p.evaluate(() => {
      __rec.on = false;
      return { f: __rec.f.slice(2), long: __rec.long, gpu: __rec.gpuOk, end: __game.player.position.toArray() };
    });
    const o = (res.scenes[sid] = sum(got.f, got.long));
    o.ready = r1(ready);
    o.heapMB = await p.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6));
    o.memoryMB = weight();
    o.memoryMB.pictures = await p.evaluate(() => __rec.pictures());
    if (C) {
      o.stands = stands;
      o.went = Math.round(got.f.reduce((m, f, i) => m + (i ? Math.min(5, Math.hypot(f.x - got.f[i - 1].x, f.z - got.f[i - 1].z)) : 0), 0));
      o.most = r1(Math.max(...got.f.map((f) => f.tris)) / 1e6);
      o.behind = Math.round((100 * got.f.filter((f) => f.lack).length) / got.f.length);
      if (s === 'kheat') o.minutes = minutes(got.f);
    }
    o.end = got.end.map(Math.round);
    void secs;
    fs.writeFileSync(path.join(OUT, sid.replace('/', '-') + '.json'), JSON.stringify(got.f));
    await p.screenshot({ path: path.join(OUT, sid.replace('/', '-') + '.png') });
    if (cdp) {
      const { profile } = await cdp.send('Profiler.stop');
      fs.writeFileSync(path.join(OUT, sid.replace('/', '-') + '.cpuprofile'), JSON.stringify(profile));
      const g = blame(profile, { frames: got.f, clock: { page: page0, prof: profile.startTime } });
      fs.writeFileSync(path.join(OUT, sid.replace('/', '-') + '-blame.json'), JSON.stringify(g, null, 1));
    }
    if (C)
      console.log(
        `\n${sid}: the city stood ${o.stands} s after the jump, ${o.went} m of way, up to ${o.most} M triangles, houses still coming in ${o.behind} % of the pictures${o.minutes ? '\n  each minute: fps, slowest 1 %, chip ms, script ms, picture %\n  ' + o.minutes.map((m) => m.join(' ')).join('\n  ') + `\n  ${heat()}` : ''}`,
      );
    console.log(
      `\n${sid}: ${o.secs} s, ${o.fps} fps, slowest 1 % at ${o.low1} fps, ${o.late} late frames, ${o.over50} over 50 ms, ${o.over100} over 100 ms, picture size ${o.scale} % (least ${o.minScale} %)\n  frame ${JSON.stringify(o.frame)}\n  script ${JSON.stringify(o.cpu)}\n  chip ${got.gpu ? JSON.stringify(o.gpu) : 'not measured here'}\n  draw calls ${JSON.stringify(o.calls)}, ${o.tris} M triangles, ends at ${o.end}\n  memory: script ${o.heapMB} MB, page ${o.memoryMB.page} MB, chip process ${o.memoryMB.chip} MB, pictures on the chip ${o.memoryMB.pictures} MB`,
    );
    for (const x of o.slow) console.log(`  ${String(x.ms).padStart(6)} ms at ${x.s} s (${x.at}): ${x.why}`);
    if (bad.size) console.log('  errors:', [...bad].slice(0, 5));
    await ctx.close();
  }
} finally {
  await b?.close();
  await server.close();
  await older?.close();
  free();
}
if (VS) {
  console.log('\nold and new, each played twice');
  const mid = (a, b, f) => r1((f(a) + f(b)) / 2);
  for (const s of scenes) {
    const [o1, n1, n2, o2] = ['old1', 'new1', 'new2', 'old2'].map((t) => res.scenes[s + t]);
    const row = (name, f) => `${name} ${mid(o1, o2, f)} -> ${mid(n1, n2, f)}`;
    console.log(
      `${s}: ` +
        (s === 'load'
          ? [row('ready', (x) => x.ready), row('new game', (x) => x.newGame)]
          : [
              row('fps', (x) => x.fps),
              row('slowest 1 %', (x) => x.low1),
              row('late', (x) => x.late),
              row('over 50 ms', (x) => x.over50),
              row('longest', (x) => x.frame.max),
              row('picture %', (x) => x.scale),
              row('script', (x) => x.cpu.mid),
              row('script p99', (x) => x.cpu.p99),
              row('chip', (x) => x.gpu.mid),
              row('chip p99', (x) => x.gpu.p99),
            ]
        ).join(', '),
    );
  }
}
if (opt('--save')) {
  fs.mkdirSync(path.dirname(path.resolve(opt('--save'))), { recursive: true });
  fs.writeFileSync(opt('--save'), JSON.stringify(res, null, 1) + '\n');
}
if (opt('--against')) {
  const old = JSON.parse(fs.readFileSync(opt('--against'), 'utf8'));
  console.log(`\nagainst ${old.commit}`);
  for (const [k, n] of Object.entries(res.scenes)) {
    const o = old.scenes[k];
    if (!o) continue;
    if (k === 'load') {
      console.log(`load: ready ${o.ready} -> ${n.ready} s, new game ${o.newGame} -> ${n.newGame} s`);
      continue;
    }
    console.log(
      `${k}: fps ${o.fps} -> ${n.fps}, slowest 1 % ${o.low1} -> ${n.low1} fps, late ${o.late} -> ${n.late}, over 50 ms ${o.over50} -> ${n.over50}, longest ${o.frame.max} -> ${n.frame.max} ms, picture ${o.scale} -> ${n.scale} %, script ${o.cpu.mid}/${o.cpu.p99} -> ${n.cpu.mid}/${n.cpu.p99} ms, chip ${o.gpu.mid}/${o.gpu.p99} -> ${n.gpu.mid}/${n.gpu.p99} ms`,
    );
  }
}
process.exit(0);
