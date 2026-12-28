// In the page, beside a running mission: waits for the moment of a shot, then draws every picture once for each of its cameras. The game keeps its own camera, or the robot's keys would turn with ours.
import { REELS } from "./reels.js";
export async function film(name) {
  const { combat } = await import("/src/combat/index.ts");
  const g = window.__game,
    war = combat(g),
    P = g.player,
    B = window.__bot,
    c = g.camera,
    e = g.engine,
    clock = window.__clock,
    reel = REELS[name],
    draw = e.render.bind(e),
    V = P.position.constructor,
    mix = (a, b, k) => a + (b - a) * k,
    ease = (k) => k * k * (3 - 2 * k),
    wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
    ground = (x, z) =>
      Math.max(g.world.heightAt(x, z), g.world.lakeLevel?.(x, z) ?? -1e9);
  let t = 0,
    late = 0,
    step = "",
    since = 0,
    begun = -1,
    bang = -9,
    shot = null,
    looks = [],
    dice = 1;
  Math.random = () => (dice = (dice * 16807) % 2147483647) / 2147483647;
  e.dynamic = false;
  e.render = (dt) => {
    late += dt;
  };
  window.__turn = (k, to) => {
    const d = wrap(to - P.camera[k]);
    P.camera[k] += Math.max(-0.09, Math.min(0.09, d * 0.13));
  };
  window.__now = () => t;
  const spot = (q) => (typeof q === "function" ? q() : q),
    /* [x, metres above the ground, z] or something that moves, with metres up */ point =
      (q) => {
        const v = spot(q);
        return Array.isArray(v)
          ? new V(v[0], ground(v[0], v[2]) + v[1], v[2])
          : v;
      },
    noise = (s, a) =>
      Math.sin(s * 1.7 + a) * 0.5 +
      Math.sin(s * 3.1 + a * 2.3) * 0.3 +
      Math.sin(s * 7.3 + a * 4.1) * 0.2,
    soft = (k, h, d) => {
      const f = e.focus;
      f.want = f.k = h;
      f.dist = d;
      f.cut = true;
      f.k = h;
    };
  /** What a camera gets to work with. */
  const G = {
    g,
    P,
    B,
    V,
    mix,
    ease,
    wrap,
    ground,
    run: () => g.missions.run,
    who: (id) =>
      g.missions.run?.people.get(id) ?? g.npcs.list.find((q) => q.id === id),
    car: (id) =>
      g.missions.run?.cars.get(id) ?? g.vehicles.list.find((q) => q.id === id),
    men: (r = 60) => war.fighters.foes(war.me, r).filter((q) => !q.prize),
    wolf: () =>
      (
        Object.values(g.missions.run?.data ?? {})
          .flatMap((v) => [v, v?.dog, v?.wolf])
          .find((v) => v?.body?.root && v.body.joint) ??
        g.missions.life?.pack?.wolf
      )?.body ?? null,
    /** no red edges */ calm: () => {
      g.engine.grade.uniforms.get("hurt").value = 0;
    },
    /** a gun of his has just gone off */ fired: () => t - bang < 0.3,
    hero:
      (up = 1.5) =>
      () =>
        P.root.position.clone().setY(P.root.position.y + up),
    of:
      (q, up = 0) =>
      () => {
        const o = spot(q),
          v = o.root?.position ?? o.position;
        return new V(v.x, v.y + up, v.z);
      },
    /** from one place to another, looking from one thing to another */
    dolly:
      (a, b, la, lb = la, fov = [40, 40], hand = 0.3) =>
      (k, s) => {
        const u = ease(k),
          p = point(a).clone().lerp(point(b), u),
          q = point(la).clone().lerp(point(lb), u);
        return { p, q, fov: mix(fov[0], fov[1] ?? fov[0], u), hand };
      },
    /** beside something that moves: [ahead, left, up, look ahead, look left, look up, angle]; height and direction are smoothed */
    beside: (at, yaw, a, b = a, hand = 0.5) => {
      let y = null,
        w = 0;
      return (k) => {
        const o = spot(at),
          v = o.isVector3 ? o : (o.root?.position ?? o.position),
          h = typeof yaw === "function" ? yaw() : yaw;
        if (y === null) [y, w] = [v.y, h];
        y += (v.y - y) * 0.2;
        w += wrap(h - w) * 0.08;
        const l = a.map((n, i) => mix(n, b[i], ease(k))),
          s = Math.sin(w),
          n = Math.cos(w),
          p = new V(
            v.x + s * l[0] + n * l[1],
            y + l[2],
            v.z + n * l[0] - s * l[1],
          );
        p.y = Math.max(p.y, ground(p.x, p.z) + 0.2);
        return {
          p,
          q: new V(
            v.x + s * l[3] + n * l[4],
            y + l[5],
            v.z + n * l[3] - s * l[4],
          ),
          fov: l[6],
          hand,
        };
      };
    },
    /** the game's own camera, `w` times as wide */ own:
      (w = 1) =>
      () => ({ mine: w }),
  };
  const play = g.audio.play.bind(g.audio);
  g.audio.play = (n, ...a) => {
    if (n === "own_ak" || n === "own_kaka") bang = t;
    return play(n, ...a);
  };
  const css = () => {
    for (const a of document.getAnimations())
      if (
        a.playState === "running" &&
        a.effect?.getComputedTiming().endTime < 1e7
      )
        a.finish();
  };
  const one = async (before, after) => {
    await clock.step(before, after);
    if (
      reel.bot &&
      !g.input.mouse.right &&
      !B.scene() &&
      Math.abs(P.camera.pitch) > 0.35
    )
      P.camera.pitch *= 0.95;
    t += 1 / 60;
    const s = B.step();
    if (s !== step) {
      step = s;
      since = t;
    }
  };
  const safe = (look, k, s) => {
    try {
      return look(k, s);
    } catch {
      return null;
    }
  };
  const picture = (look, k, s, i) => {
    const was = [c.position.clone(), c.quaternion.clone(), c.fov, c.near],
      v = safe(look, k, s),
      f = { ...e.focus };
    if (v?.mine)
      c.fov =
        (Math.atan(Math.tan((c.fov * Math.PI) / 360) * v.mine) * 360) / Math.PI;
    else if (v) {
      const d = v.p.distanceTo(v.q),
        h = v.hand * 0.012;
      c.position
        .copy(v.p)
        .add(
          new V(noise(s, i), noise(s, i + 5), noise(s, i + 9)).multiplyScalar(
            v.hand * 0.03,
          ),
        );
      c.lookAt(
        v.q.x + noise(s, i + 2) * h * d,
        v.q.y + noise(s, i + 3) * h * d,
        v.q.z + noise(s, i + 4) * h * d,
      );
      c.fov = v.fov;
      c.near = Math.min(c.near, 0.12);
      const n = shot.soft?.[shot.names[i]] ?? shot.soft?.all;
      if (n) soft(0, n, v.sharp ?? d);
    }
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    /* the game draws cars and people coarsely when they are far from its own camera, not from ours */ for (const w of g
      .vehicles.list) {
      const d = w.position.distanceTo(c.position);
      if (d < 60) w.vis?.setLod(0, d);
    }
    for (const n of g.npcs.list)
      if (n.rig && n.position.distanceTo(c.position) < 45) n.rig.setLod(0);
    shot.light?.(G);
    /* every shadow map anew: the last picture was seen from somewhere else */ e.n = 4;
    draw(i ? 0 : late);
    if (shot.names.length > 1 || late === 0) {
      e.n = 4;
      draw(0);
    }
    const u = e.canvas.toDataURL("image/jpeg", 0.94).split(",")[1];
    /* a landscape is loaded and drawn for the camera that looks at it */ if (
      !shot.free
    ) {
      c.position.copy(was[0]);
      c.quaternion.copy(was[1]);
      c.fov = was[2];
    }
    c.near = was[3];
    Object.assign(e.focus, { want: f.want, k: f.k, dist: f.dist });
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    return u;
  };
  /** A place without a mission: he stands at `at` [x, z, yaw], the hour runs from `hour[0]` to `hour[1]`. */
  const go = async (s) => {
    const rest = (ms) => new Promise((r) => clock.real.st(r, ms)),
      put = () => {
        P.teleport(...s.at);
        Object.assign(P.camera, {
          yaw: s.at[2],
          pitch: s.pitch ?? -0.1,
          mode: s.free ? "free" : "follow",
        });
      };
    for (const k of ["KeyW", "ShiftLeft", "KeyR"]) g.input.sim(k, false);
    Object.assign(g.input.mouse, { left: false, right: false });
    Object.assign(g.sky, { frozen: true, force: "summer" });
    g.sky.setWeather("clear", 0);
    g.sky.set(s.hour[0], true);
    shot = { ...s, names: Object.keys(s.cams) };
    put();
    const look = s.cams[shot.names[0]](G);
    for (let i = 0; i < 90 && (i < 12 || window.__valley?.busy); i++) {
      if (s.free) picture(look, 0, 0, 0);
      for (let j = 0; j < 6; j++) await one();
      await rest(100);
    }
    put();
    await s.set?.(G, one);
    shot = Object.assign(s, { names: shot.names });
    looks = shot.names.map((k) => s.cams[k](G));
    for (let j = 0; j < 4; j++) {
      picture(looks[j % looks.length], 0, 0, j % looks.length);
      await one(() => s.each?.(G, 0, 0));
    }
    return {
      cams: shot.names,
      t,
      hour: s.hour[0],
      at: P.position.toArray().map((v) => +v.toFixed(1)),
    };
  };
  const find = (n) => reel.shots.find((s) => s.name === n);
  await reel.open?.(G);
  window.__film = {
    names: () =>
      reel.shots.map((s) => ({
        name: s.name,
        secs: s.secs,
        cams: Object.keys(s.cams),
      })),
    now: () => t,
    /** Plays on until the moment has come. */
    async until(n, steps) {
      const s = find(n);
      if (s.at) return go(s);
      for (let i = 0; i < steps; i++) {
        const at = step.split("/")[1] ?? step,
          here = at === s.in;
        if (here) s.waits ??= t;
        else if (
          s.waits !== undefined ||
          (step.includes("/") && !reel.query.includes(step.split("/")[0]))
        )
          return { missed: true, step, t };
        if (
          here &&
          s.when({ G, step: at, s: t - since, t, w: t - (s.waits ?? t) })
        ) {
          shot = s;
          await s.set?.(G);
          shot.names = Object.keys(s.cams);
          looks = shot.names.map((k) => s.cams[k](G));
          shot.names = shot.names.filter((_, j) => safe(looks[j], 0, 0));
          looks = shot.names.map((k) => s.cams[k](G));
          for (let j = 0; j < 3; j++)
            picture(looks[j % looks.length], 0, 0, j % looks.length);
          return {
            cams: shot.names,
            t,
            step,
            s: +(t - since).toFixed(1),
            at: P.position.toArray().map((v) => +v.toFixed(1)),
          };
        }
        if (t - (s.waits ?? t) > (s.most ?? 400))
          return { missed: true, step, t };
        const idle = step === "idle" || !step;
        if (!idle) begun = t;
        else if (begun >= 0 && t - begun > 40) return { missed: true, step, t };
        await one(() => s.before?.(G));
        /* the parts of a mission are still loading, in real time */ if (idle)
          await new Promise((r) => clock.real.st(r, 25));
        if (i % 60 === 0) {
          css();
          await new Promise((r) => clock.real.st(r, 0));
        }
      }
      return { wait: true };
    },
    async frame(i, every) {
      let l = [];
      for (let j = 0; j < every; j++) {
        const s = (i * every + j) / 60,
          k = Math.min(1, s / shot.secs),
          pic = j === every - 1;
        await one(
          () => {
            if (shot.hour && j % 2 === 0) g.sky.set(mix(...shot.hour, k), true);
            shot.each?.(G, s, k);
          },
          () => {
            if (!pic) return;
            l = looks.map((q, n) => picture(q, k, s, n));
            late = 0;
          },
        );
      }
      return l;
    },
  };
}
