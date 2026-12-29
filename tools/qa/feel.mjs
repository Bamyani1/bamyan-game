// How the game feels, in numbers: every frame of a played scene, with the slowest ones and what caused them.
// node tools/qa/feel.mjs [load walk dusk drive area fight | practice night thursday foladi kakrak zohak amir climb fields autumn snow lakes] (dusk: the walk again, while the shops close; night: under the lamps; thursday: at 16:00, when the bazaar is fullest; amir: after the road trip, from the minivans at the lakes up the road; fields, autumn: past the fields to Sayedabad in summer and in autumn; snow: through the bazaar on a winter day while it snows; buggy: the drive through the bazaar in it; low, high: 38 m over the bazaar and 420 m over the valley in the small plane; occupied: the walk in the occupied town; latif, roof: across the bazaar at night and the fight in Latif's Roof, played by the bot of sangar.mjs; wolf, nowolf: Gorgak a metre before the lens and the same view without him, only in a build that shows window.__wolf)   nothing = the first five, about 3 minutes, one scene about 45 seconds; needs a graphics chip and a computer that does nothing else
//   battle            can the computer hold a big gun fight? 100 people below Shahr-e Gholghola, alone and with 10, 20 and 30 men who shoot (four scenes, about 4 minutes); people100, battle10, battle20, battle30: one of them; bazaar20: 20 men and 100 people in the bazaar
//   race/race         45 seconds of one step of a chapter two mission (mission/step), played by its bot from chapter2.mjs
//   s01_night         a whole mission of Sangar as he plays it: from the title, scenes and all, by its own robot (bot.mjs in its folder), one line a step.   s01_night/gate: one step alone
//   --twice           every scene twice, and which numbers of the two are more than a tenth apart
//   --cost            the mission is stopped every 12 seconds and each part of the picture is switched off in turn, as in cost.mjs: what the chip works for just there. Its table of pictures a second means nothing then. In the lake race it is stopped at the places in STOPS
//   --inside trees    with --cost: only the pieces of this part, with how many stand there and their triangles; "in the shadow maps" is left out of those only
//   --parts player   with --cost: only the lines with one of these words (a,b), each measured eight times, and once more with the camera close in front of the hero, as in a talk
//   --names           names the thing in the world that each picture and shape belongs to; looking for it costs a few ms of script
//   --look            a picture every 5 seconds: to see what was measured, never while measuring
//   --out dir         raw frames of every scene, default work/feel
//   --save file.json  the summary, to compare a later version with
//   --against file    prints the change against an earlier summary
//   --versus dir      a folder with an older built game (dist): every scene is played with that one and with this one in turn, old new new old, so that a warm computer is no excuse
//   --build dir       plays this finished build instead of making a new one
//   --size 1920x1080@1  another screen
//   --secs n          shorter scenes
//   --profile         a readable build and a sampling profiler: names the functions behind the slowest frames (its own times are a little higher); the .cpuprofile file opens in Chrome
//   --trace           what every thread of the browser and its chip process did during the halts over 50 ms: for those that neither the script nor the chip explains
//   --headed          a real window instead of a hidden one
// Same picture size as Chrome full screen on a 13 inch MacBook Air (1440x812 at 2x), the built game, a fresh page for every scene, dice thrown the same way each time.
import fs from "fs";
import os from "os";
import path from "path";
import { pathToFileURL } from "url";
import { build, preview } from "vite";
import { execFile, execFileSync } from "child_process";
process.env.QUIET_OK = "1";
process.env.LONG ??= process.argv.some((a) => /^s\d\d_/.test(a)) ? "40" : "15";
const { launch, alone } = await import("./browser.mjs");
const { bots } = await import("./chapter2.mjs");
const ROOT = path.resolve(import.meta.dirname, "../.."),
  av = process.argv.slice(2),
  opt = (k, d) => {
    const i = av.indexOf(k);
    return i < 0 ? d : av[i + 1];
  },
  has = (k) => av.includes(k);
const OUT = path.resolve(opt("--out", path.join(ROOT, "work/feel"))),
  PROFILE = has("--profile"),
  [W, H, DPR] = opt("--size", "1440x812@2").split(/[x@]/).map(Number);
const ALL = ["load", "walk", "dusk", "drive", "area", "fight"],
  /* the same walk at another hour */ HOURS = {
    dusk: 18.55,
    night: 20.5,
    thursday: 16,
  },
  onFoot = (s) => s === "walk" || s === "occupied" || s in HOURS,
  /* only when named: start, goal, speed, seconds; about a kilometre in each valley, new ground all the way */ MORE =
    {
      foladi: [[-2600, 1600], [-9800, 6728], 18, 70],
      kakrak: [[1580, 2300], [1741, 7750], 16, 70],
      zohak: [[2150, 400], [9000, 900], 20, 70],
      amir: [[180, 18770], [5960, 20090], 16, 60],
      fields: [[480, 260], [1200, 1200], 20, 36],
      /* two races as they are ridden, with all rivals */ climb: [
        [-514, 2374],
        [-1080, 4262],
        17,
        75,
      ],
      lakes: [[3500, 19430], [3500, 19430], 20, 215],
      autumn: [[480, 260], [1200, 1200], 20, 36],
      snow: [[-30, -201], [1274, -123], 20, 30],
    },
  /* --cost stops beside these: one that ran well, and three that halted */ STOPS =
    {
      lakes: [
        [4176, 19176],
        [5053, 18445],
        [5043, 18200],
        [4921, 18036],
      ],
    },
  /* men who shoot, where */ BATTLE = {
    people100: [0, 745, 725],
    battle10: [10, 745, 725],
    battle20: [20, 745, 725],
    battle30: [30, 745, 725],
    bazaar20: [20, 300, -240],
  },
  /* start, goal, metres above the ground, metres a second */ FLY = {
    low: [[-420, -190], [1300, -262], 38, 34],
    high: [[-1900, 1500], [2200, -900], 420, 50],
  },
  /* another start of the game */ START = {
    occupied: "town=occupied&t=10",
    latif: "mission=s02_latif&step=2",
    roof: "mission=s02_latif&step=6",
    practice: "range=ak&t=10",
  },
  /* a mission of Sangar, whole or one step */ tale = (s) =>
    /^s\d\d_[a-z]+(\/[a-z_]+)?$/.test(s),
  own = (s) =>
    s in BATTLE || s in FLY || s in START || s === "wolf" || s === "nowolf",
  pick = av.flatMap((a, i) =>
    /* the value of an option is no scene */ !/^--(build|versus|bots|against|secs|out|save|size|inside)$/.test(
      av[i - 1] ?? "",
    ) &&
    (a === "battle" ||
      ALL.includes(a) ||
      a in MORE ||
      a in HOURS ||
      a === "buggy" ||
      own(a) ||
      tale(a) ||
      /^[a-z]+\/[a-z]+$/.test(a))
      ? a === "battle"
        ? ["people100", "battle10", "battle20", "battle30"]
        : [a]
      : [],
  ),
  scenes = pick.length ? pick : ALL;
const MAC = process.platform === "darwin";
fs.mkdirSync(OUT, { recursive: true });
const made = opt("--build"),
  dist = made
    ? path.resolve(made)
    : path.join(ROOT, "work/feel", PROFILE ? "dist-readable" : "dist");
const free = await alone(
  "Make the game feel smooth: feel.mjs",
  av.includes("--versus") ? 0.35 : 0.13,
); // other test browsers wait, and the build below doesn't spoil a measurement of theirs
if (!made)
  await build({
    root: ROOT,
    logLevel: "error",
    build: {
      outDir: dist,
      emptyOutDir: true,
      minify: PROFILE ? false : undefined,
    },
  });
const VS = opt("--versus"),
  SECS = +opt("--secs", 99);
const older =
  VS &&
  (await preview({
    root: ROOT,
    logLevel: "error",
    build: { outDir: path.resolve(VS) },
    preview: { port: 5311, host: "localhost" },
  }));
const server = await preview({
    root: ROOT,
    logLevel: "error",
    build: { outDir: dist },
    preview: { port: 5310, host: "localhost" },
  }),
  url = server.resolvedUrls.local[0].replace(/\/$/, "");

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
    n = { link: 0, tex: 0, buf: 0, who: [] },
    /* what was sent, by name or size */ note = (w) =>
      n.who.length < 14 && n.who.push(w),
    names = new WeakMap();
  let gl = null,
    ext = null,
    cur = null;
  const wait = [],
    asked = new Map();
  const P = WebGL2RenderingContext.prototype,
    count = (name, f) => {
      const o = P[name];
      P[name] = function (...a) {
        f(a);
        return o.apply(this, a);
      };
    };
  /* --names */ const sent = [];
  let drawn = "";
  R.watch = (g) => {
    const r = g.engine.renderer,
      o = r.renderBufferDirect;
    r.renderBufferDirect = function (...a) {
      const x = a[4];
      drawn = [x?.parent?.parent?.name, x?.parent?.name, x?.name, a[3]?.name]
        .filter(Boolean)
        .join("/");
      o.apply(this, a);
      drawn = "";
    };
    const G = g.engine.gate?.press,
      send = G?.send;
    if (send)
      G.send = function (t) {
        note(
          `packs ${t.name || t.source?.data?.src || "?"} ${t.image?.width}x${t.image?.height}`,
        );
        send.call(this, t);
      };
    R.find = () => {
      if (!sent.length) return [];
      const m = new Map(sent.splice(0)),
        l = [];
      g.scene.traverse((x) => {
        for (const q of x.geometry
          ? [x.geometry.index, ...Object.values(x.geometry.attributes)]
          : []) {
          const k = m.get(q?.array ?? q?.data?.array);
          if (k)
            l.push(
              `${k} of ${[x.parent?.parent?.name, x.parent?.name, x.name].filter(Boolean).join("/")}`,
            );
        }
      });
      return l;
    };
  };
  count("shaderSource", ([o, t]) =>
    names.set(
      o,
      ["NAME", "TYPE"]
        .map((k) => t.match(new RegExp(`#define SHADER_${k} (\\S+)`))?.[1])
        .find(Boolean) ?? "own",
    ),
  );
  count("attachShader", ([p, o]) => names.set(p, names.get(o)));
  count("linkProgram", ([p]) => {
    n.link++;
    note("shader " + names.get(p));
  });
  const picture = (a) => {
    const o = a.find((x) => x && typeof x === "object"),
      w =
        o?.src?.split("/").pop().slice(0, 40) ??
        (o?.width
          ? `${o.width}x${o.height}`
          : o?.byteLength
            ? `${Math.round(o.byteLength / 1024)} KB`
            : "");
    if ((o?.width ?? 0) * (o?.height ?? 0) > 6e4 || (o?.byteLength ?? 0) > 6e4)
      note("picture " + w + (drawn && " of " + drawn));
  };
  for (const k of [
    "texImage2D",
    "texSubImage2D",
    "texImage3D",
    "texSubImage3D",
    "texStorage2D",
    "compressedTexImage2D",
    "compressedTexSubImage2D",
    "generateMipmap",
  ])
    count(k, (a) => {
      n.tex++;
      picture(a);
    });
  count("bufferData", (a) => {
    const b = typeof a[1] === "number" ? a[1] : (a[1]?.byteLength ?? 0);
    n.buf += b;
    if (R.find && b > 5e4 && a[1]?.buffer)
      sent.push([a[1], `shape ${Math.round(b / 1024)} KB`]);
    else if (b > 2e5) note(`shape ${Math.round(b / 1024)} KB`);
  });
  count("bufferSubData", (a) => {
    n.buf += a[4] ? a[4] * a[2].BYTES_PER_ELEMENT : (a[2]?.byteLength ?? 0);
  });
  /* the newer game times the chip itself, and only one can: then its own times are written down */ const B =
      P.beginQuery,
    A = P.getQueryParameter;
  P.beginQuery = function (k, q) {
    if (cur && k === 0x88bf) asked.set(q, cur);
    B.call(this, k, q);
  };
  P.getQueryParameter = function (q, k) {
    const v = A.call(this, q, k);
    if (k === this.QUERY_RESULT && asked.has(q)) {
      asked.get(q).gpu = v / 1e6;
      asked.delete(q);
    }
    return v;
  };
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (k, ...a) {
    const c = get.call(this, k, ...a);
    if (k === "webgl2" && this.id === "game" && !gl) {
      gl = c;
      ext = c.getExtension("EXT_disjoint_timer_query_webgl2");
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
      while (
        wait.length &&
        gl.getQueryParameter(wait[0], gl.QUERY_RESULT_AVAILABLE)
      ) {
        const q = wait.shift();
        gl.getQueryParameter(q, gl.QUERY_RESULT);
        gl.deleteQuery(q);
      }
      const f = { t, dt: t - last };
      last = t;
      n.link = n.tex = n.buf = 0;
      n.who = [];
      cur = f;
      let q = null;
      if (ext && !g.engine.chip && wait.length < 8) {
        q = gl.createQuery();
        gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
      }
      const a = performance.now();
      cb(t);
      f.cpu = performance.now() - a;
      cur = null;
      if (q) {
        gl.endQuery(ext.TIME_ELAPSED_EXT);
        wait.push(q);
      }
      const i = g.engine.renderer.info.render,
        p = g.player.position,
        c = g.camera;
      Object.assign(f, {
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
      const raw = g.engine.gate?.raw ?? [];
      if (raw.length > (R.raw ?? 0))
        f.raw = raw
          .slice(R.raw ?? 0)
          .map((x) => x.name + (x.kind ? "" : " (by hand)"));
      R.raw = raw.length;
      if (R.find) n.who.push(...R.find());
      if (n.who.length) f.who = n.who;
      if (R.tale) {
        const r = g.missions.run;
        f.step =
          !r || r.mission.id !== R.tale
            ? "-"
            : r.over
              ? "end"
              : r.mission.steps[r.step].id;
        const e = document.querySelector(".b-fade")?.style,
          to = +(e?.opacity || 0) > 0.95;
        if (to !== R.to)
          [R.to, R.at] = [
            to,
            t + (to ? 1000 * parseFloat(e.transition.split(" ")[1] || 0) : 0),
          ];
        /* wholly black, or a menu before it */ f.hid =
          (to && t >= R.at) || g.ui.blocking;
        f.scene = !!document.querySelector(".b-lb");
      }
      R.f.push(f);
    });
  R.long = [];
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries())
        if (R.on) R.long.push({ t: e.startTime, d: e.duration });
    }).observe({ type: "longtask" });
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
    KEYS = ["KeyW", "KeyS", "KeyA", "KeyD", "ShiftLeft", "Space"];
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
            t = Math.max(
              0,
              Math.min(
                1,
                ((p.x - ax) * ux + (p.z - az) * uz) / (ux * ux + uz * uz || 1),
              ),
            ),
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
            return [
              r[i][0] + (r[i + 1][0] - r[i][0]) * k,
              r[i][1] + (r[i + 1][1] - r[i][1]) * k,
            ];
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
        if (
          t > secs ||
          !r ||
          r.over ||
          r.mission.steps[r.step].id !== step.split("/")[1]
        )
          return false;
        if (g.player.state !== "scripted")
          __ch2[step]({ g, B, T, hold, tap, wrap });
      });
    },
    at(x, z, yaw) {
      g.player.teleport(x, z, yaw);
      g.player.camera.yaw = yaw;
    },
    route(a, b) {
      return g.vehicles.route(
        { x: a[0], y: 0, z: a[1] },
        { x: b[0], y: 0, z: b[1] },
      );
    },
    car(look, x, z, yaw) {
      const v = g.vehicles.spawn(look === "corolla" ? look : "hilux", {
        x,
        z,
        yaw,
        look,
        id: "feel",
      });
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
          hold("KeyW");
          return;
        }
        const a = L.ahead(4),
          p = g.player.position,
          e = wrap(Math.atan2(a[0] - p.x, a[1] - p.z) - g.player.camera.yaw);
        I.mouse.dx -= Math.max(-30, Math.min(30, (e / 0.0021) * 0.12));
        hold("KeyW", t % 14 > 5 ? "ShiftLeft" : "");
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
        const e = wrap(
            Math.atan2(a[0] - p.x + fz * off, a[1] - p.z - fx * off) - v.yaw,
          ),
          e2 = wrap(Math.atan2(b[0] - p.x, b[1] - p.z) - v.yaw),
          want = Math.max(5, Math.min(lim, max * (1.1 - Math.abs(e2) * 1.3)));
        if (t < back) return hold("KeyS", e > 0 ? "KeyD" : "KeyA");
        if (Math.abs(s) < 0.7 && t > 3) {
          stuck ||= t;
          if (t - stuck > 1.5) {
            back = t + 1.6;
            stuck = 0;
          }
        } else stuck = 0;
        hold(
          duty(Math.min(1, Math.abs(e) * 2.6)) ? (e > 0 ? "KeyA" : "KeyD") : "",
          s < want ? "KeyW" : s > want + 2 ? "KeyS" : "",
        );
      });
    },
    /** gets into the small plane and sits in it high above `a`, on the way to `b` */
    async soar([a, b, high, v]) {
      const S = __planes.pilot,
        o = S.planes[0],
        q = o.to(o.t.seat.stand, g.player.position.clone()),
        yaw = Math.atan2(b[0] - a[0], b[1] - a[1]),
        f = o.f;
      g.player.teleport(q.x, q.z, o.f.yaw - Math.PI / 2);
      await new Promise((r) => setTimeout(r, 600));
      void S.board(o);
      await each((t) => t < 20 && S.state !== "fly");
      if (S.state !== "fly") throw new Error("he did not get into the plane");
      f.put(a[0], g.world.heightAt(a[0], a[1]) + high, a[1], yaw);
      f.v.set(Math.sin(yaw) * v, 0, Math.cos(yaw) * v);
      f.on = [false, false, false];
      S.yaw = yaw;
    },
    fly([, b, high], secs) {
      const S = __planes.pilot,
        f = S.cur?.f;
      return each((t) => {
        if (t > secs || S.state !== "fly") return false;
        S.mouse = true;
        S.aim.yaw = Math.atan2(b[0] - f.p.x, b[1] - f.p.z);
        S.aim.pitch = Math.max(-0.18, Math.min(0.22, (high - f.high) * 0.012));
        S.want.throttle = 0.7;
      });
    },
    /** Gorgak in the bazaar, a metre before the lens */
    async wolf(there) {
      const { Gorgak, Wolf, wolfFile } = __wolf,
        up = g.sky.update.bind(g.sky),
        w = new Gorgak(
          g,
          new Wolf(await wolfFile(g)),
          { x: 202, z: -228, yaw: 1.6 },
          { foes: () => [] },
        ),
        s = { from: [0, 0, 0], look: [0, 0, 0], fov: 42, dur: 1 },
        q = w.body.position;
      g.player.teleport(201, -226.5, 1.6);
      g.sky.update = (dt) => {
        w.update(dt);
        const y = w.body.yaw,
          S = Math.sin(y),
          C = Math.cos(y);
        s.from.splice(
          0,
          3,
          q.x + C * 0.85 + S * 0.7,
          q.y + 0.85,
          q.z - S * 0.85 + C * 0.7,
        );
        s.look.splice(0, 3, q.x + S * 0.2, q.y + 0.6, q.z + C * 0.2);
        up(dt);
      };
      await each((t) => t < 2);
      void g.player.camera.cinematic([s], { hold: true });
      if (!there) w.body.root.removeFromParent();
    },
    /** the practice fight with six men: he stays where the boards are, shoots back now and then and cannot be beaten */
    async practice(secs) {
      const w = (n) => new Promise((r) => setTimeout(r, n * 1000));
      g.sky.frozen = false;
      this.at(-1259.2, -486.4, 0.63 + Math.PI);
      await w(1);
      I.sim("KeyE", true);
      await w(0.1);
      I.sim("KeyE", false);
      await w(1);
      this.at(-1266, -484.5, -Math.PI / 2);
      await w(4.5);
      __rec.f.length = 0;
      return each((t) => {
        g.player.heal(1000);
        I.mouse.left = t % 2 < 0.4;
        return t <= secs;
      });
    },
    wait(secs) {
      return each((t) => t < secs);
    },
    /** he turns to the nearest enemy, aims, shoots short bursts, loads and steps aside, as somebody in the middle of it does */
    battle(secs) {
      let foe = null,
        next = 0;
      const m = I.mouse,
        by = (a) => a.position.distanceTo(g.player.position);
      return each((t) => {
        if (t > secs) {
          m.left = m.right = false;
          return false;
        }
        const P = g.player,
          L = window.__fight.men.filter((s) => s.side === "them" && s.alive);
        if (t > next) {
          next = t + 5;
          foe =
            L.sort((a, b) => by(a) - by(b))[
              ((t / 5) | 0) % Math.min(3, L.length || 1)
            ] ?? null;
        }
        if (!foe) {
          I.mouse.dx += 9;
          hold(t % 8 > 4 ? "KeyW" : "");
          return;
        }
        const f = foe.position,
          d = by(foe),
          e = wrap(
            Math.atan2(f.x - P.position.x, f.z - P.position.z) - P.camera.yaw,
          ),
          up = Math.atan2(f.y - P.position.y, d) - P.camera.pitch;
        m.dx -= Math.max(-30, Math.min(30, (e / 0.0021) * 0.12));
        m.dy -= Math.max(-12, Math.min(12, (up / 0.0021) * 0.08));
        const s = t % 5;
        m.right = s < 3.6;
        m.left = s > 0.8 && s < 3.4 && t % 0.7 < 0.4;
        hold(s > 3.6 ? (t % 10 > 5 ? "KeyA" : "KeyD") : "");
      });
    },
    foes(n) {
      const p = g.player.position;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283,
          c = g.npcs.spawn({
            model: i % 2 ? "looter_a" : "looter_b",
            x: p.x + Math.sin(a) * 6,
            z: p.z + Math.cos(a) * 6,
            yaw: a + Math.PI,
            id: "feel" + i,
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
        const foe = g.npcs.list
          .filter((c) => c.hostile && !c.down)
          .sort(
            (a, b) =>
              a.position.distanceTo(P.position) -
              b.position.distanceTo(P.position),
          )[0];
        if (!foe) return false;
        const dx = foe.position.x - P.position.x,
          dz = foe.position.z - P.position.z,
          d = Math.hypot(dx, dz),
          e = wrap(Math.atan2(dx, dz) - P.camera.yaw);
        I.mouse.dx -= Math.max(-30, Math.min(30, (e / 0.0021) * 0.1));
        hold(d > 1.35 ? "KeyW" : "", d > 5 ? "ShiftLeft" : "");
        if (d < 1.9 && t - hit > 0.42) {
          hit = t;
          if (((t * 10) | 0) % 3) I.mouse.leftHit = true;
          else I.mouse.rightHit = true;
        }
      });
    },
  };
}

const q = (a, k) =>
    a.length ? a[Math.min(a.length - 1, Math.floor(k * a.length))] : 0,
  r1 = (v) => Math.round(v * 10) / 10;
const stat = (l) => {
  const a = [...l].sort((x, y) => x - y);
  return {
    mid: r1(q(a, 0.5)),
    p95: r1(q(a, 0.95)),
    p99: r1(q(a, 0.99)),
    max: r1(a[a.length - 1] ?? 0),
  };
};
/** Why a frame was late: new shaders, uploads, the game's own work, the chip, or something between two frames. */
const why = (f, prev) => {
  const w = [];
  if (f.link) w.push(`${f.link} shaders`);
  if (f.tex > 6) w.push(`${f.tex} texture uploads`);
  if (f.buf > 1.5e6) w.push(`${r1(f.buf / 1e6)} MB of shapes`);
  const p = prev ?? f,
    raw = [...(p === f ? [] : (p.raw ?? [])), ...(f.raw ?? [])];
  if (raw.length)
    w.push(
      `first time for the chip, not prepared while loading: ${raw.slice(0, 6).join(" + ")}${raw.length > 6 ? ` and ${raw.length - 6} more` : ""}`,
    );
  if (p.link) w.push(`${p.link} shaders just before`);
  if (p.tex > 6) w.push(`${p.tex} texture uploads just before`);
  if (p.buf > 1.5e6) w.push(`${r1(p.buf / 1e6)} MB of shapes just before`);
  if (Math.max(f.cpu, p.cpu) > 14)
    w.push(`${r1(Math.max(f.cpu, p.cpu))} ms of script`);
  if (Math.max(f.gpu ?? 0, p.gpu ?? 0) > 16)
    w.push(`${r1(Math.max(f.gpu ?? 0, p.gpu ?? 0))} ms on the chip`);
  const who = [...(f.who ?? []), ...(p === f ? [] : (p.who ?? []))];
  if (w.length && who.length)
    w.push(
      `(${Object.entries(
        who.reduce((m, k) => ({ ...m, [k]: (m[k] ?? 0) + 1 }), {}),
      )
        .map(([k, c]) => (c > 1 ? c + " " : "") + k)
        .slice(0, has("--names") ? 30 : 8)
        .join("; ")})`,
    );
  return w.join(", ") || "between two frames (worker, memory, other programs)";
};
function sum(f, long, t0 = f[0]?.t) {
  const dt = f.map((x) => x.dt),
    a = [...dt].sort((x, y) => y - x),
    secs = dt.reduce((s, x) => s + x, 0) / 1000,
    worst = a.slice(0, Math.max(1, Math.round(a.length * 0.01)));
  const slow = f
    .map((x, i) => ({ x, p: f[i - 1] }))
    .filter((o) => o.x.dt > 25)
    .sort((o, k) => k.x.dt - o.x.dt)
    .slice(0, 12)
    .map(({ x, p }) => ({
      ms: r1(x.dt),
      at: [Math.round(x.x), Math.round(x.z)],
      s: r1((x.t - t0) / 1000),
      why: why(x, p),
    }));
  return {
    secs: r1(secs),
    fps: r1(f.length / secs),
    low1: r1(1000 / (worst.reduce((s, x) => s + x, 0) / worst.length)),
    frame: stat(dt),
    late: dt.filter((x) => x > 25).length,
    over50: dt.filter((x) => x > 50).length,
    over100: dt.filter((x) => x > 100).length,
    n: f.length,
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

/** The robot of a mission of Sangar: the one of missions.mjs with the mission's own bot.mjs. It turns his head like a hand on a mouse, and its own steps are no pictures. */
async function robot(id) {
  const at = opt("--bots", ROOT),
    src = fs.readFileSync(path.join(at, "tools/qa/missions.mjs"), "utf8"),
    part = (n) =>
      src.match(
        new RegExp(`^(?:async )?function ${n}\\(\\) \\{[\\s\\S]*?^\\}`, "m"),
      )[0],
    own = await import(
      pathToFileURL(
        path.join(at, "src/game/sangar/missions", id.slice(1), "bot.mjs"),
      ).href
    ),
    soft = (s) =>
      s
        .replace(
          /\b(?:P\.camera|c)\.yaw = ([^;]+);/g,
          'window.__turn("yaw", $1);',
        )
        .replace(/\bc\.pitch = ([^;]+);/g, 'window.__turn("pitch", $1);'),
    turn = `window.__turn = (k, to) => { const c = __game.player.camera, d = Math.atan2(Math.sin(to - c[k]), Math.cos(to - c[k])); c[k] += Math.max(-0.09, Math.min(0.09, d * 0.13)); };`,
    auto = soft(part("autopilot"))
      .replaceAll("requestAnimationFrame", "__raf")
      .replace(/await import\('[^']*route\.ts'\)/, "{ DIGY: 0, line: [] }");
  return `(() => { ${turn} (${part("inject")})(); (${soft(own.bots.toString())})(); void (${auto})(); })()`;
}
/** In the page, the game stopped: the same picture again and again, whole and with one part left out. */
function costs([inside, parts, near]) {
  const g = window.__game,
    e = g.engine,
    r = g.missions.run;
  if (
    near
      ? Math.hypot(
          g.player.position.x - near[0],
          g.player.position.z - near[1],
        ) > 40
      : !r || r.over || g.ui.blocking
  )
    return null;
  if (g.paused || +(document.querySelector(".b-fade")?.style.opacity || 0) > 0)
    return null;
  const gl = e.renderer.getContext(),
    px = new Uint8Array(4),
    S = g.scene,
    sm = e.renderer.shadowMap,
    P = e.composer.passes,
    was = e.scale,
    dyn = e.dynamic;
  g.paused = true;
  e.dynamic = false;
  const size = (k) => () => {
      e.scale = k;
      e.resize();
    },
    time = (k = 6) => {
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const a = performance.now();
      for (let i = 0; i < k; i++) e.render(0.0167);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return (performance.now() - a) / k;
    },
    hide = (l) => {
      const o = l.filter((x) => x.visible);
      return [
        () => o.forEach((x) => (x.visible = false)),
        () => o.forEach((x) => (x.visible = true)),
      ];
    };
  size(1)();
  const T = {
    "picture at 85 %": [size(0.85), size(1)],
    "shadow maps": [
      () => (sm.autoUpdate = false),
      () => (sm.autoUpdate = true),
    ],
    "contact shade": [
      () => (e.ao.enabled = false),
      () => (e.ao.enabled = true),
    ],
  };
  const named = (o) => {
      let n = o.name;
      o.traverse((q) => (n ||= q.name || [q.material].flat()[0]?.name || ""));
      return n;
    },
    kind = (o) =>
      /^npc/.test(o.name) || o.name === "throng"
        ? "people"
        : /^veh/.test(o.name)
          ? "cars"
          : named(o).replace(/[ :_]?-?\d+/g, "") || "things without a name",
    kinds = {};
  for (const o of S.children)
    if (o.visible && !o.isLight && !o.isCamera) (kinds[kind(o)] ??= []).push(o);
  for (const [k, l] of Object.entries(kinds)) T["without " + k] = hide(l);
  const last = P.filter((x) => x.enabled).at(-1);
  P.forEach(
    (x, i) =>
      i &&
      x !== last &&
      x.enabled &&
      x !== e.ao &&
      (T[
        `step ${i} of the finished picture (${(x.effects ?? []).map((q) => q.name).join(", ") || x.name})`
      ] = [() => (x.enabled = false), () => (x.enabled = true)]),
  );
  {
    const flat = new window.THREE.MeshBasicMaterial({ color: 0x8a7a66 }),
      lamps = [];
    S.traverseVisible(
      (o) =>
        (o.isPointLight || o.isSpotLight) &&
        o.intensity > 0 &&
        lamps.push([o, o.intensity]),
    );
    T["surfaces in one colour"] = [
      () => (S.overrideMaterial = flat),
      () => (S.overrideMaterial = null),
    ];
    T["the light of all lamps"] = [
      () => lamps.forEach(([o]) => (o.intensity = 0)),
      () => lamps.forEach(([o, i]) => (o.intensity = i)),
    ];
  }
  T["nothing but the last steps"] = hide(
    S.children.filter((o) => !o.isLight && !o.isCamera),
  );
  for (const [k, l] of Object.entries(kinds)) {
    const cast = [];
    for (const o of l)
      o.traverse((q) => q.isMesh && q.castShadow && cast.push(q));
    if (cast.length)
      T[`shadow maps without ${k}`] = [
        () => cast.forEach((o) => (o.castShadow = false)),
        () => cast.forEach((o) => (o.castShadow = true)),
      ];
  }
  const all = [];
  S.traverse((o) => o.isMesh && all.push(o));
  T["without far trees"] = hide(
    all.filter((o) => o.name.startsWith("far_") && o.name !== "far_houses"),
  );
  T["without see-through things"] = hide(
    all.filter((o) => [o.material].flat().some((m) => m.transparent)),
  );
  if (inside) {
    for (const k of Object.keys(T)) delete T[k];
    const top = S.children.find((o) => o.name === inside);
    T["without " + inside] = hide([top]);
    const each = [];
    top?.traverse(
      (o) => o.isMesh && o.visible && o.count !== 0 && each.push(o),
    );
    const cast = each.filter((o) => o.castShadow);
    T["nothing of it in the shadow maps"] = [
      () => cast.forEach((o) => (o.castShadow = false)),
      () => cast.forEach((o) => (o.castShadow = true)),
    ];
    each.forEach((o, i) => {
      const n = o.count ?? 1,
        q = o.geometry;
      T[
        `piece ${i} (${o.name || [o.material].flat()[0].name || "no name"}, ${n} of ${Math.round((q.index?.count ?? q.attributes.position.count) / 3)} triangles${o.castShadow ? ", casts" : ""}${o.renderOrder ? ", order " + o.renderOrder : ""})`
      ] = hide([o]);
    });
  }
  time(12);
  const out = {},
    base = [],
    list = Object.entries(T).filter(
      ([k]) => !parts || parts.split(",").some((w) => k.includes(w)),
    ),
    round = (note, n) => {
      for (const [k, [on, off]] of list) {
        const all = [];
        for (let i = 0; i < n; i++) {
          const a = time();
          on();
          time(2);
          const v = time();
          off();
          time(2);
          const c = time();
          base.push(a, c);
          all.push((a + c) / 2 - v);
        }
        all.sort((x, y) => x - y);
        out[k + note] = (all[(n - 1) >> 1] + all[n >> 1]) / 2;
      }
    };
  round("", parts ? 8 : 1);
  if (parts) {
    const C = g.camera,
      at = C.position.clone(),
      turn = C.quaternion.clone(),
      h = g.player.position,
      w = g.player.yaw ?? 0;
    C.position.set(
      h.x + 1.5 * Math.sin(w),
      h.y + 1.45,
      h.z + 1.5 * Math.cos(w),
    );
    C.lookAt(h.x, h.y + 1.25, h.z);
    C.updateMatrixWorld(true);
    time(12);
    round(", camera close", 8);
    C.position.copy(at);
    C.quaternion.copy(turn);
    C.updateMatrixWorld(true);
  }
  size(was)();
  e.dynamic = dyn;
  g.paused = false;
  base.sort((x, y) => x - y);
  let lamps = 0;
  S.traverseVisible(
    (o) => (o.isPointLight || o.isSpotLight) && o.intensity > 0 && lamps++,
  );
  const i = e.renderer.info.render,
    p = g.player.position;
  return {
    step: near ? "race" : r.mission.steps[r.step].id,
    at: [p.x, p.z].map(Math.round),
    full: base[base.length >> 1],
    out,
    calls: i.calls,
    tris: i.triangles,
    lamps,
    passes: P.filter((x) => x.enabled).length,
  };
}
const tell = (c) =>
  console.log(
    `${c.step} at ${c.at}: ${r1(c.full)} ms a whole picture, ${c.calls} calls, ${r1(c.tris / 1e6)} M triangles, ${c.lamps} lamps. Saved ` +
      Object.entries(c.out)
        .filter(([, v]) => opt("--parts") || Math.abs(v) > 0.25)
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `${k} ${opt("--parts") ? v.toFixed(2) : r1(v)}`)
        .join(", "),
  );
const line = (k, o) =>
  `  ${k.padEnd(9)} ${String(o.secs).padStart(6)} s ${String(o.fps).padStart(5)} fps, over 25 ms ${String(r1((100 * o.late) / Math.max(1, o.n))).padStart(4)} %, over 50 ms ${String(o.over50).padStart(3)}, longest ${String(o.frame.max).padStart(6)} ms, chip busy ${o.busy}, with waiting ${o.gpu.mid}/${o.gpu.p99}, script ${o.cpu.mid}/${o.cpu.p99}, size ${o.scale} % (least ${o.minScale}), ${o.calls.mid} calls, ${o.tris} M triangles`;

/** What macOS notes down: how long every program has kept the graphics chip busy, in ms. The chip times above also hold the waiting. */
const chip = () =>
  new Promise((done) =>
    execFile(
      "ioreg",
      ["-r", "-c", "AGXDeviceUserClient", "-l", "-w", "0"],
      { maxBuffer: 1e8 },
      (e, t) => {
        const m = new Map();
        let use = 0;
        if (!e)
          for (const l of t.split("\n")) {
            if (l.includes('"AppUsage"'))
              use = [...l.matchAll(/"accumulatedGPUTime"=(\d+)/g)].reduce(
                (a, x) => a + x[1] / 1e6,
                0,
              );
            else {
              const k = l.match(
                /"IOUserClientCreator" = "pid (\d+, [^"]*)"/,
              )?.[1];
              if (k) {
                m.set(k, (m.get(k) ?? 0) + use);
                use = 0;
              }
            }
          }
        done(m);
      },
    ),
  );
/** Memory the Mac had squeezed together or written to the disk and fetches back, in MB: whoever waits for it halts, the graphics chip too. */
const memory = () =>
  new Promise((done) =>
    execFile("vm_stat", (e, t) => {
      const n = (k) =>
        (+(t?.match(new RegExp(`^"?${k}"?:\\s+(\\d+)`, "m"))?.[1] ?? 0) *
          +(t?.match(/page size of (\d+)/)?.[1] ?? 0)) /
        1048576;
      done(e ? [0, 0] : [n("Decompressions"), n("Swapins")]);
    }),
  );
async function chipLog() {
  const log = [];
  let on = MAC,
    a = on && (await chip()),
    m = on && (await memory());
  const t0 = Date.now();
  let ta = t0;
  const job = (async () => {
    while (on) {
      await new Promise((r) => setTimeout(r, 400));
      const [b, w] = await Promise.all([chip(), memory()]),
        tb = Date.now(),
        use = [...b]
          .map(([k, v]) => [k, v - (a.get(k) ?? v)])
          .sort((x, y) => y[1] - x[1]),
        own = use.find(([k]) => /Chrome fo/.test(k));
      log.push({
        s: (tb - t0) / 1000,
        ms: tb - ta,
        game: own?.[1] ?? 0,
        rest: use.filter((x) => x !== own && x[1] > 1),
        back: w.map((x, i) => Math.round(x - m[i])),
      });
      a = b;
      ta = tb;
      m = w;
    }
  })();
  return async () => {
    on = false;
    await job;
    return log;
  };
}

/** Names behind the slow frames: self time of each function inside them. */
function blame(prof, f) {
  const node = new Map(prof.nodes.map((n) => [n.id, n])),
    up = new Map();
  for (const n of prof.nodes) for (const c of n.children ?? []) up.set(c, n.id);
  const t0 = f.clock;
  let t = prof.startTime;
  const S = prof.samples.map((id, i) => ({
    id,
    t: (t += prof.timeDeltas[i]),
    d: prof.timeDeltas[i + 1] ?? 0,
  }));
  const name = (n) => {
    const c = n.callFrame;
    return `${c.functionName || "(nameless)"} ${path.basename(c.url).replace(/-[\w-]{8}\.js/, "")}:${c.lineNumber + 1}`;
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
    out.push({
      ms: r1(x.dt),
      cpu: r1(x.cpu),
      s: r1((x.t - f.frames[0].t) / 1000),
      self: top(self, 6),
      total: top(tot, 14),
    });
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

/** The longest pieces of work of every thread inside the halts; `mark` is the moment `page0` of the page's clock. */
function inside(raw, frames, page0) {
  const E = JSON.parse(raw).traceEvents,
    m = E.find((e) => e.name === "feel0"),
    names = new Map();
  for (const e of E)
    if (e.ph === "M" && /^(process|thread)_name$/.test(e.name))
      names.set(
        e.name[0] + e.pid + (e.name[0] === "t" ? "/" + e.tid : ""),
        e.args.name,
      );
  const open = new Map(),
    X = [];
  for (const e of E.filter((e) => /^[BEX]$/.test(e.ph)).sort(
    (a, b) => a.ts - b.ts,
  )) {
    const k = e.pid + "/" + e.tid;
    if (e.ph === "X") X.push(e);
    else if (e.ph === "B") open.set(k, [...(open.get(k) ?? []), e]);
    else {
      const b = open.get(k)?.pop();
      if (b) X.push({ ...b, dur: e.ts - b.ts });
    }
  }
  return frames
    .filter((f) => f.dt > 50)
    .map((f) => {
      const z = m.ts + (f.t - page0) * 1000,
        a = z - f.dt * 1000,
        list = X.map((e) => ({
          e,
          ms: (Math.min(z, e.ts + (e.dur ?? 0)) - Math.max(a, e.ts)) / 1000,
        }))
          .filter((x) => x.ms > Math.max(4, f.dt / 12))
          .sort((p, q) => q.ms - p.ms)
          .slice(0, 40);
      return {
        ms: r1(f.dt),
        t: r1((f.t - page0) / 1000),
        work: list.map(
          ({ e, ms }) =>
            `${r1(ms)} ${names.get("p" + e.pid)}/${names.get("t" + e.pid + "/" + e.tid)}: ${e.name} ${JSON.stringify(e.args ?? {}).slice(0, 160)}`,
        ),
      };
    });
}

/** A mission of Sangar from the title to its end, or one step of it; every picture is written down with its step. */
async function story(p, id, only, sid) {
  const file = (x) => path.join(OUT, sid.replace("/", "-") + x),
    cdp = PROFILE ? await p.context().newCDPSession(p) : null;
  await p.evaluate(await robot(id));
  await p.evaluate((id) => {
    __rec.tale = id;
    __game.on(
      "mission:pass",
      (e) => e.id === id && (__rec.passed = performance.now()),
    );
  }, id);
  if (has("--names")) await p.evaluate(() => __rec.watch(__game));
  if (cdp) {
    await cdp.send("Profiler.enable");
    await cdp.send("Profiler.setSamplingInterval", { interval: 500 });
    await cdp.send("Profiler.start");
  }
  if (has("--trace"))
    await b.startTracing(p, {
      categories: [
        "-*",
        "toplevel",
        "devtools.timeline",
        "blink.user_timing",
        "v8",
        "disabled-by-default-v8.gc",
        "gpu",
        "gpu.angle",
        "cc",
        "viz",
        "media",
        "audio",
        "loading",
        "disabled-by-default-gpu.service",
        "__metadata",
      ],
    });
  const chipEnd = await chipLog(),
    page0 = await p.evaluate(() => {
      __rec.on = true;
      return performance.mark("feel0").startTime;
    });
  if (only)
    await p.evaluate(
      ([id, k]) =>
        __game.missions.start(
          id,
          __game.missions.tale.steps(id).findIndex((q) => q.id === k),
        ),
      [id, only],
    );
  else await p.click("[data-id=sangar]");
  const t0 = Date.now(),
    most = Math.min(SECS === 99 ? 600 : SECS, 900) * 1000;
  let end = false,
    n = 0,
    next = 9;
  while (!end && Date.now() - t0 < most) {
    await p.waitForTimeout(has("--look") ? 5000 : 1000);
    if (has("--look"))
      await p.screenshot({
        path: file(`-${String(++n).padStart(3, "0")}.jpg`),
        type: "jpeg",
        quality: 60,
        scale: "css",
      });
    if (has("--cost") && ++n >= next) {
      const c = await p.evaluate(costs, [opt("--inside"), opt("--parts")]);
      next = n + (c ? 12 : 1);
      if (c) tell(c);
    }
    end = await p.evaluate(
      ([id, only]) => {
        const r = __game.missions.run,
          k =
            r && !r.over && r.mission.id === id
              ? r.mission.steps[r.step].id
              : "";
        if (k) __rec.seen = k;
        return (
          (__rec.passed && performance.now() - __rec.passed > 4000) ||
          (only && __rec.seen && (k ? k !== only : false))
        );
      },
      [id, only],
    );
  }
  const use = await chipEnd(),
    got = await p.evaluate(() => {
      __rec.on = false;
      const A = __bot.auto;
      A.on = false;
      return {
        f: __rec.f.slice(2),
        long: __rec.long,
        gpu: __rec.gpuOk,
        passed: !!__rec.passed,
        fails: A.fails,
        tele: A.tele,
        err: A.err,
        at: __bot.step(),
      };
    });
  fs.writeFileSync(file(".json"), JSON.stringify(got.f));
  fs.writeFileSync(file("-chip.json"), JSON.stringify(use));
  if (has("--trace")) {
    const raw = await b.stopTracing();
    fs.writeFileSync(file("-trace.json"), raw);
    if (raw.length > 5e8)
      console.log(
        "  the trace is too long to be read here: play one step alone",
      );
    else
      for (const h of inside(raw, got.f, page0))
        console.log(`  ${h.ms} ms at ${h.t} s\n    ${h.work.join("\n    ")}`);
  }
  if (cdp) {
    const { profile } = await cdp.send("Profiler.stop");
    fs.writeFileSync(file(".cpuprofile"), JSON.stringify(profile));
    fs.writeFileSync(
      file("-blame.json"),
      JSON.stringify(
        blame(profile, {
          frames: got.f,
          clock: { page: page0, prof: profile.startTime },
        }),
        null,
        1,
      ),
    );
  }
  /* what goes to the chip in every other picture causes no halt */ const often =
    new Map();
  for (const x of got.f)
    for (const k of new Set(x.who)) often.set(k, (often.get(k) ?? 0) + 1);
  for (const x of got.f)
    if (x.who) x.who = x.who.filter((k) => often.get(k) < got.f.length / 5);
  const always = [...often]
    .filter(([, c]) => c >= got.f.length / 5)
    .map(([k]) => k);
  const open = got.f.filter((x) => !x.hid && x.step !== "-"),
    T = got.f[0].t,
    o = sum(open, got.long, T),
    others = {},
    all = use.reduce((n, x) => n + x.ms, 0);
  for (const x of use)
    for (const [k, v] of x.rest)
      others[k.split(", ")[1]] =
        (others[k.split(", ")[1]] ?? 0) + (100 * v) / all;
  o.others = Object.entries(others)
    .filter(([, v]) => v > 0.5)
    .map(([k, v]) => `${k} ${Math.round(v)} %`)
    .join(", ");
  /* what the chip really worked, waiting left out */ const work = (F) => {
    let ms = 0,
      count = 0,
      from = 0;
    for (const x of use) {
      const inside = (q) => q.t - T >= from * 1000 && q.t - T < x.s * 1000,
        l = F.filter(inside).length;
      if (l) {
        ms += (x.game * l) / got.f.filter(inside).length;
        count += l;
      }
      from = x.s;
    }
    return r1(ms / Math.max(1, count));
  };
  o.busy = work(open);
  o.passed = got.passed;
  o.fails = got.fails;
  o.helped = got.tele.length;
  o.steps = Object.fromEntries(
    [...new Set(open.map((x) => x.step))].map((k) => [
      k,
      sum(
        open.filter((x) => x.step === k),
        [],
        T,
      ),
    ]),
  );
  for (const [k, v] of Object.entries(o.steps))
    v.busy = work(open.filter((x) => x.step === k));
  const dark = got.f.filter((x) => x.hid);
  o.dark = {
    longest: r1(Math.max(0, ...dark.map((x) => x.dt))),
    over50: dark.filter((x) => x.dt > 50).length,
  };
  console.log(
    `\n${sid}: ${only ? "stopped at " + got.at : got.passed ? "played to the end" : "NOT played to the end, stopped at " + got.at}, lost ${got.fails.length} times, helped ${got.tele.length} times${got.err ? ", robot: " + got.err : ""}${o.others ? "; other programs on the chip: " + o.others : ""}; chip ${got.gpu ? "measured" : "NOT measured here"}; milliseconds are middle/worst 1 %`,
  );
  for (const [k, v] of Object.entries(o.steps)) console.log(line(k, v));
  console.log(
    line("all", o) +
      `\n  behind the black picture: ${o.dark.over50} over 50 ms, longest ${o.dark.longest} ms${always.length ? "\n  sent again and again: " + always.join("; ") : ""}`,
  );
  o.raw = got.f
    .filter((x) => x.raw)
    .map((x) => ({
      step: x.step,
      s: r1((x.t - T) / 1000),
      ms: r1(x.dt),
      what: x.raw,
    }));
  if (o.raw.length)
    console.log(
      `  not prepared while loading, so the chip halts for each of them on a computer that is new to the game:`,
    );
  for (const x of o.raw)
    console.log(`    ${x.step} at ${x.s} s: ${x.what.join(", ")}`);
  const halts = open
    .map((x) => [x, got.f[got.f.indexOf(x) - 1]])
    .filter(([x]) => x.dt > 50);
  o.halts = halts.map(([x, q]) => ({
    step: x.step,
    s: r1((x.t - T) / 1000),
    ms: r1(x.dt),
    at: [Math.round(x.x), Math.round(x.z)],
    scene: x.scene,
    why: why(x, q),
  }));
  for (const h of o.halts.length > 40
    ? [...o.halts].sort((a, b) => b.ms - a.ms).slice(0, 40)
    : o.halts)
    console.log(
      `  ${String(h.ms).padStart(6)} ms ${h.step} at ${h.s} s (${h.at})${h.scene ? " in a scene" : ""}: ${h.why}`,
    );
  return o;
}

const res = {
  when: new Date().toISOString().slice(0, 16),
  power:
    process.platform === "darwin"
      ? (execFileSync("pmset", ["-g", "batt"], { encoding: "utf8" }).match(
          /'(.*)'/,
        )?.[1] ?? "")
      : "",
  others: +os.loadavg()[0].toFixed(1),
  commit: execFileSync("git", ["rev-parse", "--short", "HEAD"], {
    cwd: ROOT,
    encoding: "utf8",
  }).trim(),
  size: `${W}x${H}@${DPR}x, high`,
  scenes: {},
};
let b;
try {
  b = await launch(has("--headed") ? ["--window-size=1440,900"] : [], {
    headless: !has("--headed"),
  });
  for (const [s, base, tag] of scenes.flatMap((s) =>
    VS
      ? [
          [s, older.resolvedUrls.local[0].replace(/\/$/, ""), "old1"],
          [s, url, "new1"],
          [s, url, "new2"],
          [s, older.resolvedUrls.local[0].replace(/\/$/, ""), "old2"],
        ]
      : has("--twice")
        ? [
            [s, url, ".1"],
            [s, url, ".2"],
          ]
        : [[s, url, ""]],
  )) {
    const sid = s + tag;
    const ctx = await b.newContext({
        viewport: { width: W, height: H },
        deviceScaleFactor: DPR,
      }),
      p = await ctx.newPage(),
      bad = new Set();
    p.on("pageerror", (e) => bad.add(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") bad.add(m.text().slice(0, 300));
    });
    await p.addInitScript(recorder);
    // ?qa makes three.js read the log of every new shader, which waits for the graphics chip: 30 to 50 ms that no player ever gets
    await p.addInitScript(() => {
      let v;
      Object.defineProperty(window, "__game", {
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
        (s === "load" || (tale(s) && !s.includes("/"))
          ? "/"
          : tale(s)
            ? "/?qa"
            : s.includes("/")
              ? "/?qa"
              : "/?qa&" + (START[s] ?? "t=10")),
    );
    await p.waitForFunction(
      "window.__ready && (!window.__planes || window.__planes.pilot.planes[1])",
      null,
      { timeout: 400000 /* minutes on GitHub's Macs */ },
    );
    const ready = (Date.now() - t0) / 1000;
    if (s === "load") {
      const freeze = await p.evaluate(
        () =>
          performance
            .getEntriesByType("resource")
            .reduce((n, e) => n + e.encodedBodySize, 0) / 1e6,
      );
      await p.waitForTimeout(2500);
      await p.screenshot({ path: path.join(OUT, "title.png") });
      const c0 = Date.now();
      await p.evaluate(() => {
        __rec.on = true;
      });
      await p.click("[data-id=new]");
      await p
        .waitForFunction(
          () =>
            __game.missions.active &&
            !__game.ui.blocking &&
            !!document.querySelector(".b-lb, .b-obj, .b-ban"),
          null,
          { timeout: 30000 },
        )
        .catch(() => bad.add("the first mission did not start"));
      const start = (Date.now() - c0) / 1000;
      await p.waitForTimeout(6000);
      const f = await p.evaluate(() => {
        __rec.on = false;
        return __rec.f.slice(1);
      });
      res.scenes[sid] = {
        ready: r1(ready),
        newGame: r1(start),
        MB: r1(freeze),
        first6s: sum(f, []),
      };
      fs.writeFileSync(path.join(OUT, sid + ".json"), JSON.stringify(f));
      console.log(
        sid,
        JSON.stringify({
          ready: r1(ready),
          newGame: r1(start),
          MB: r1(freeze),
        }),
      );
      if (bad.size) console.log("  errors:", [...bad].slice(0, 5));
      await ctx.close();
      continue;
    }
    if (tale(s)) {
      const [id, only] = s.split("/"),
        o = (res.scenes[sid] = await story(p, id, only, sid));
      o.ready = r1(ready);
      if (bad.size) console.log("  errors:", [...bad].slice(0, 5));
      await ctx.close();
      continue;
    }
    const step = s.includes("/") ? s.split("/") : null;
    await p.evaluate(players);
    if (s === "amir" || s === "lakes") {
      await p.evaluate(() => void __amir.trip.go(true));
      await p.waitForTimeout(500);
      await p.waitForFunction(() => !__amir.trip.busy, null, {
        timeout: 120000,
      });
    }
    if (s === "autumn" || s === "fields") {
      await p.evaluate(
        (k) => {
          __game.sky.force = k;
        },
        s === "autumn" ? s : "summer",
      );
      await p.waitForTimeout(6000);
    }
    if (step) {
      await p.evaluate(bots);
      await p.evaluate(([id]) => __game.missions.start(id), step);
      await p.waitForFunction(() => __game.missions.run, null, {
        timeout: 20000,
      });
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
          return (
            r &&
            !r.over &&
            r.mission.steps[r.step].id === k &&
            __game.player.state !== "scripted" &&
            !document.querySelector(".b-lb")
          );
        },
        step[1],
        { timeout: 40000 },
      );
    }
    if (s in FLY) {
      await p.evaluate((f) => {
        __game.sky.frozen = false;
        return __play.soar(f);
      }, FLY[s]);
      await p.evaluate((f) => __play.fly(f, 4), FLY[s]);
    }
    if (s === "wolf" || s === "nowolf") {
      await p.evaluate((there) => {
        __game.sky.frozen = false;
        return __play.wolf(there);
      }, s === "wolf");
      await p.waitForTimeout(4000);
    }
    if (s === "occupied")
      await p.evaluate(() => {
        __game.town.held = true; /* nobody takes him away */
      });
    if (s === "latif" || s === "roof") {
      const t = fs.readFileSync(
          path.join(
            /* another version of the game may need its own bot */ opt(
              "--bots",
              ROOT,
            ),
            "tools/qa/sangar.mjs",
          ),
          "utf8",
        ),
        a = t.indexOf("function bot() {");
      await p.evaluate(
        `(${t.slice(a, t.indexOf("\n}\n", a) + 2).replaceAll("requestAnimationFrame", "__raf")})()`,
      );
      /* the bot's own steps are no pictures */ await p.evaluate(() =>
        Object.assign(__bot, {
          style: "quiet",
          roof: "low",
          cut: ["light1"],
          bottle: true,
        }),
      );
      await p.waitForFunction(
        () =>
          __game.missions.run &&
          !__game.missions.run.over &&
          __game.player.state !== "scripted" &&
          !__game.ui.blocking,
        null,
        {
          timeout: 60000,
        },
      );
      await p.waitForTimeout(2000);
    }
    const cdp = PROFILE ? await ctx.newCDPSession(p) : null;
    const plain = !step && (!own(s) || s === "occupied" || s in BATTLE);
    if (plain)
      await p.evaluate(
        async ([s, far, foot, hour, hill, cost]) => {
          const P = __play;
          const life = __game.missions.life,
            race =
              (s === "climb" || s === "lakes") &&
              life.acts.find((a) => a.info.id === s),
            up = race && race.way;
          window.__pts = up
            ? up.x
                .map((x, i) => [x, up.z[i]])
                .filter(
                  (_, i) =>
                    up.s[i] > race.start &&
                    up.s[i] < race.start + (cost ? 3000 : 4700) &&
                    i % 3 === 0,
                )
            : far
              ? P.route(...far)
              : foot
                ? P.route([60, -232], [700, -262])
                : s === "drive" || s === "buggy"
                  ? P.route([-30, -201], [1274, -123])
                  : s === "area"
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
            if (s === "thursday" && w) w.hold = 5;
            __game.sky.set(hour);
          }
          /* the clock runs as in play: the light follows it and costs time */ __game.sky.frozen = false;
          if (hill) P.at(hill[1], hill[2], 0.4);
          else if (foot || s === "fight") P.at(a[0], a[1], yaw);
          else {
            P.at(a[0], a[1] + 4, yaw);
            if (!race) P.car(s === "buggy" ? s : "corolla", a[0], a[1], yaw);
          }
          if (race) {
            const till = async (f) => {
              for (let i = 0; i < 240 && !f(); i++)
                await new Promise((r) => setTimeout(r, 250));
            };
            await till(
              () =>
                __game.world.known(race.spot.x, race.spot.z) &&
                race.root &&
                race.people.length,
            );
            P.at(race.spot.x, race.spot.z, yaw);
            life.start(race);
            await till(() => race.moving);
          }
        },
        [s, MORE[s], onFoot(s), HOURS[s], BATTLE[s], has("--cost")],
      );
    if (BATTLE[s])
      await p.evaluate(async ([n]) => {
        window.__fight = await __battle(n, 100);
      }, BATTLE[s]);
    if (plain && s !== "climb" && s !== "lakes") await p.waitForTimeout(4000);
    if (cdp) {
      await cdp.send("Profiler.enable");
      await cdp.send("Profiler.setSamplingInterval", { interval: 500 });
      await cdp.send("Profiler.start");
    }
    const chipEnd = await chipLog(),
      page0 = await p.evaluate(() => {
        __rec.f.length = 0;
        __rec.on = true;
        if (window.__fight)
          __fight.parts.length = __fight.shots.them = __fight.shots.us = 0;
        return performance.now();
      });
    const stops = has("--cost") && STOPS[s];
    if (stops) {
      MORE[s][3] = 600;
      void (async () => {
        for (const at of stops)
          for (let c; !c && !p.isClosed(); await p.waitForTimeout(150))
            if (
              (c = await p.evaluate(costs, [
                opt("--inside"),
                opt("--parts"),
                at,
              ]))
            )
              tell(c);
      })().catch(() => {});
    }
    const secs = await p.evaluate(
      ([s, m, far, foot, air]) =>
        air
          ? __play.fly(air, Math.min(m, 32))
          : window.__fight
            ? __play.battle(Math.min(m, 30))
            : s === "practice"
              ? __play.practice(Math.min(m, 40))
              : /wolf|latif|roof/.test(s)
                ? __play.wait(Math.min(m, /wolf/.test(s) ? 14 : 45))
                : s.includes("/")
                  ? __play.bot(s, 45)
                  : foot
                    ? __play.walk(__pts, Math.min(m, 24))
                    : s === "drive" || s === "buggy"
                      ? __play.drive(__pts, 22, Math.min(m, 28))
                      : far
                        ? __play.drive(__pts, far[2], Math.min(m, far[3]))
                        : s === "area"
                          ? __play.drive(__pts, 20, Math.min(m, 36))
                          : (__play.foes(4), __play.fight(Math.min(m, 12))),
      [s, stops ? 600 : SECS, MORE[s], onFoot(s), FLY[s]],
    );
    const use = await chipEnd(),
      got = await p.evaluate(() => {
        __rec.on = false;
        return {
          f: __rec.f.slice(2),
          long: __rec.long,
          gpu: __rec.gpuOk,
          end: __game.player.position.toArray(),
          fight: window.__fight && {
            parts: __fight.parts,
            shots: __fight.shots,
            men: __fight.men.length,
            people: __fight.people.length,
          },
        };
      });
    const o = (res.scenes[sid] = sum(got.f, got.long));
    o.ready = r1(ready);
    o.end = got.end.map(Math.round);
    void secs;
    {
      const all = use.reduce((n, x) => n + x.ms, 0),
        sums = {};
      for (const x of use)
        for (const [k, v] of x.rest) sums[k] = (sums[k] ?? 0) + v;
      o.busy = r1(use.reduce((n, x) => n + x.game, 0) / (all / 1000) / o.fps);
      o.others = Object.entries(sums)
        .filter(([, v]) => v / all > 0.005)
        .map(([k, v]) => `${k.split(", ")[1]} ${Math.round((100 * v) / all)} %`)
        .join(", ");
      o.back = [0, 1].map((i) => use.reduce((n, x) => n + x.back[i], 0));
      fs.writeFileSync(
        path.join(OUT, sid.replace("/", "-") + "-chip.json"),
        JSON.stringify(use),
      );
    }
    fs.writeFileSync(
      path.join(OUT, sid.replace("/", "-") + ".json"),
      JSON.stringify(got.f),
    );
    await p.screenshot({
      path: path.join(OUT, sid.replace("/", "-") + ".png"),
    });
    if (cdp) {
      const { profile } = await cdp.send("Profiler.stop");
      fs.writeFileSync(
        path.join(OUT, sid.replace("/", "-") + ".cpuprofile"),
        JSON.stringify(profile),
      );
      const g = blame(profile, {
        frames: got.f,
        clock: { page: page0, prof: profile.startTime },
      });
      fs.writeFileSync(
        path.join(OUT, sid.replace("/", "-") + "-blame.json"),
        JSON.stringify(g, null, 1),
      );
    }
    console.log(
      `\n${sid}: ${o.secs} s, ${o.fps} fps, slowest 1 % at ${o.low1} fps, ${o.late} late frames, ${o.over50} over 50 ms, ${o.over100} over 100 ms, picture size ${o.scale} % (least ${o.minScale} %)\n  frame ${JSON.stringify(o.frame)}\n  script ${JSON.stringify(o.cpu)}\n  chip ${got.gpu ? JSON.stringify(o.gpu) : "not measured here"}, busy ${o.busy} ms a picture${o.others ? `; other programs on the chip: ${o.others}` : ""}; memory fetched back ${o.back[0]} MB, from the disk ${o.back[1]} MB\n  draw calls ${JSON.stringify(o.calls)}, ${o.tris} M triangles, ends at ${o.end}`,
    );
    for (const x of o.slow)
      console.log(
        `  ${String(x.ms).padStart(6)} ms at ${x.s} s (${x.at}): ${x.why}`,
      );
    if (got.fight) {
      const F = got.fight,
        part = (k) => stat(F.parts.map((x) => x[k]));
      o.fight = {
        men: F.men,
        people: F.people - F.men,
        shots: F.shots,
        ms: Object.fromEntries(
          ["fight", "minds", "people", "physics"].map((k) => [k, part(k)]),
        ),
      };
      const t = (k) => {
        const x = o.fight.ms[k];
        return `${x.mid} (99%: ${x.p99})`;
      };
      console.log(
        `  ${F.men} men, ${F.people - F.men} people; ${r1((F.shots.them + F.shots.us) / o.secs)} shots a second; ms a picture: guns, minds and hits ${t("fight")}, of it minds ${t("minds")}; all bodies ${t("people")}; walls and cars ${t("physics")}`,
      );
    }
    if (bad.size) console.log("  errors:", [...bad].slice(0, 5));
    await ctx.close();
  }
  const big = Object.keys(BATTLE).filter((k) => res.scenes[k]);
  if (big.length > 1) {
    console.log(
      "\nmen who shoot, pictures a second, slowest 1 %, picture size, script ms (99%), chip ms (99%)",
    );
    for (const k of big) {
      const o = res.scenes[k];
      console.log(
        `${k.padEnd(10)} ${String(o.fight.men).padStart(3)} ${String(o.fps).padStart(6)} ${String(o.low1).padStart(6)} ${String(o.scale).padStart(5)} %  ${o.cpu.mid} (${o.cpu.p99})  ${o.gpu.mid} (${o.gpu.p99})`,
      );
    }
  }
} finally {
  await b?.close();
  await server.close();
  await older?.close();
  free();
}
/** Two runs of one version: which numbers can't be trusted to a tenth. */
if (has("--twice"))
  for (const s of scenes) {
    const [a, b] = [".1", ".2"].map((t) => res.scenes[s + t]),
      of = (o) => ({
        fps: o.fps,
        "over 25 ms": o.late,
        "over 50 ms": o.over50,
        longest: o.frame.max,
        chip: o.gpu.mid,
        "chip worst": o.gpu.p99,
        script: o.cpu.mid,
        "script worst": o.cpu.p99,
        size: o.scale,
      });
    for (const [k, x] of Object.entries(
      a?.steps ?? (a?.frame ? { [s]: a } : {}),
    )) {
      const y = b?.steps ? b.steps[k] : b;
      if (!y) continue;
      const v = of(y),
        off = Object.entries(of(x)).filter(
          ([n, u]) => Math.abs(u - v[n]) > 0.1 * Math.max(u, v[n]),
        );
      console.log(
        `${k}: ` +
          (off.length
            ? "more than a tenth apart: " +
              off.map(([n, u]) => `${n} ${u} and ${v[n]}`).join(", ")
            : "both runs within a tenth"),
      );
    }
  }
if (VS) {
  console.log("\nold and new, each played twice");
  const mid = (a, b, f) => r1((f(a) + f(b)) / 2);
  const pairs = scenes.flatMap((s) => {
    const four = ["old1", "new1", "new2", "old2"].map((t) => res.scenes[s + t]);
    return four[0].steps
      ? Object.keys(four[0].steps)
          .filter((k) => four.every((o) => o.steps[k]))
          .map((k) => [s + "/" + k, ...four.map((o) => o.steps[k])])
      : [[s, ...four]];
  });
  for (const [s, o1, n1, n2, o2] of pairs) {
    const row = (name, f) => `${name} ${mid(o1, o2, f)} -> ${mid(n1, n2, f)}`;
    console.log(
      `${s}: ` +
        (s === "load"
          ? [row("ready", (x) => x.ready), row("new game", (x) => x.newGame)]
          : [
              row("fps", (x) => x.fps),
              row("slowest 1 %", (x) => x.low1),
              row("late", (x) => x.late),
              row("over 50 ms", (x) => x.over50),
              row("longest", (x) => x.frame.max),
              row("picture %", (x) => x.scale),
              row("script", (x) => x.cpu.mid),
              row("script p99", (x) => x.cpu.p99),
              row("chip", (x) => x.gpu.mid),
              row("chip p99", (x) => x.gpu.p99),
              ...(o1.busy === undefined
                ? []
                : [row("chip busy a picture", (x) => x.busy)]),
            ]
        ).join(", "),
    );
  }
}
if (opt("--save")) {
  fs.mkdirSync(path.dirname(path.resolve(opt("--save"))), { recursive: true });
  fs.writeFileSync(opt("--save"), JSON.stringify(res, null, 1) + "\n");
}
if (opt("--against")) {
  const old = JSON.parse(fs.readFileSync(opt("--against"), "utf8"));
  console.log(`\nagainst ${old.commit}`);
  for (const [k, n] of Object.entries(res.scenes)) {
    const o = old.scenes[k];
    if (!o) continue;
    if (k === "load") {
      console.log(
        `load: ready ${o.ready} -> ${n.ready} s, new game ${o.newGame} -> ${n.newGame} s`,
      );
      continue;
    }
    console.log(
      `${k}: fps ${o.fps} -> ${n.fps}, slowest 1 % ${o.low1} -> ${n.low1} fps, late ${o.late} -> ${n.late}, over 50 ms ${o.over50} -> ${n.over50}, longest ${o.frame.max} -> ${n.frame.max} ms, picture ${o.scale} -> ${n.scale} %, script ${o.cpu.mid}/${o.cpu.p99} -> ${n.cpu.mid}/${n.cpu.p99} ms, chip ${o.gpu.mid}/${o.gpu.p99} -> ${n.gpu.mid}/${n.gpu.p99} ms`,
    );
  }
}
process.exit(0);
