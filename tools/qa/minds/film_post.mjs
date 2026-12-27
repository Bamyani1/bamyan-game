// The fight at the post and the gun truck, played by the robot of sangar.mjs and filmed through the player's own camera. For tools/qa/moment.mjs:
// npm run cloud -- --mac <branch> "moment.mjs tools/qa/minds/film_post.mjs all --fps 2 --out out" --to work/post_all
// signs, signs_dark: only how each group shows itself; heavy: the gun truck at his sandbags (--skip 48)
// all, east (light3 is dark), north (light2 is dark), dark (both), bottle and engine: the truck, stopped with the gas bottle or shot to pieces
import fs from 'fs';
import path from 'path';
const robot = fs.readFileSync(path.join(import.meta.dirname, '../sangar.mjs'), 'utf8').match(/^function bot\(\) \{[\s\S]*?^\}/m)[0],
  /** moment.mjs carries functions over as text: this one brings the robot along */ set = (step, cut, bottle) => ({
    name: 'set',
    toString: () => `set(g) {
      ${robot}
      bot();
      Object.assign(window.__bot, { style: 'quiet', bottle: ${bottle} });
      window.__first = g.missions.run;
      void g.missions.go(g.missions.run.mission, ${step}, { keep: { roof: 'low', cut: ${JSON.stringify(cut)} } });
    }`,
  }),
  shared = {
    wait(g) {
      return g.missions.run !== window.__first && !!g.missions.run?.data.tak;
    },
    note(g) {
      if ((window.__n = (window.__n ?? 0) + 1) % 30) return 0;
      const d = g.missions.run?.data,
        w = d?.waves,
        n = d?.tak,
        at = (p) => `${p.x.toFixed(0)},${p.z.toFixed(0)}`;
      return {
        step: window.__bot.state().s,
        told: window.__bot.told,
        err: window.__bot.err,
        hp: Math.round(g.player.health),
        me: at(g.player.position),
        yaw: +g.player.camera.yaw.toFixed(2),
        t: w && +w.t.toFixed(1),
        left: w?.left,
        begun: w?.begun.map((x) => +x.toFixed(1)),
        men: w?.all?.map((q) => q.stage + (q.s ? (q.s.alive ? '' : ' down') : '') + (q.n ? ' ' + at(q.n.position) : '')),
        lamps: d?.post?.lamps.map((l) => +l.k.toFixed(1)).join(' '),
        heavy: window.__heavy,
      truck: n?.truck ? [n.truck.mode, n.truck.fate, at(n.truck.car.position), Math.round(n.truck.car.health)] : null,
      };
    },
  },
  film = (step, cut, bottle, secs) => ({ query: `qa&god&mission=s02_latif&step=${step}`, secs, set: set(step, cut, bottle), ...shared });
/** Without the robot: he stands at the crate and turns to each sign after a second. Nobody shoots for long: who has come out falls 2.5 s later. */
const stand = {
  play(g, s, hands) {
    const w = g.missions.run?.data?.waves,
      A = (window.__A ??= { at: new Map(), n: 0, t: 0 });
    if (!w) return;
    if (w.begun.length !== A.n) Object.assign(A, { n: w.begun.length, t: s });
    const o = w.space.waves[Math.max(0, A.n - 1)].omen,
      P = g.player.position;
    if (o && s - A.t > 0.8) hands.turn(Math.atan2(o.at[0] - P.x, o.at[1] - P.z), -0.02);
    for (const q of w.all)
      if (q.stage === 'on' && q.s?.alive) {
        if (!A.at.has(q)) A.at.set(q, s);
        if (s - A.at.get(q) > 2.5) q.s.take({ at: q.n.position.clone(), dir: P.clone().set(1, 0, 0), zone: 'head', bone: 'Head', damage: 999, power: 0.5, by: null });
      }
  },
};
/** Without the robot: he kneels behind sandbags and the heavy gun tears them. */
const kneel = {
  play(g, s, hands) {
    const P = g.player;
    if (!window.__down) (window.__down = true), P.teleport(258.2, -232.6, 1.6), hands.tap('KeyC');
    if (!window.__heavy) {
      window.__heavy = [];
      g.on('combat:land', (e) => e.by && e.by === g.missions.run.data.tak.truck && window.__heavy.push([e.at.x, e.at.y, e.at.z].map((x) => +x.toFixed(1)).join()));
    }
    hands.turn(1.65, 0);
    /* he shoots now and then, so that they know he is still there */ g.input.mouse.left = s > 52 && s % 2.5 < 0.1;
  },
};
/** From outside: he goes down and up behind the sandbags in the west and shoots, and every two seconds the camera goes from him to one of the men. */
const beside = {
  play(g, s, hands) {
    const P = g.player,
      w = g.missions.run?.data?.waves,
      V = P.position.constructor;
    if (!window.__down) {
      window.__down = true;
      P.teleport(246.6, -233.3, -1.5);
      g.engine.before.push(() => {
        const t = window.__t ?? 0,
          on = (window.__w?.all ?? []).filter((q) => q.stage === 'on' && q.s?.alive),
          k = Math.floor(t / 2),
          q = k % 2 && on.length ? on[(k >> 1) % on.length] : null,
          n = q ? q.n : P,
          a = n.yaw + (k % 4 < 2 ? 1.2 : -0.7),
          y = n.position.y;
        g.camera.position.set(n.position.x + Math.sin(a) * 2.3, y + 1.35, n.position.z + Math.cos(a) * 2.3);
        g.camera.lookAt(new V(n.position.x, y + 0.85, n.position.z));
        g.camera.updateMatrixWorld();
      });
    }
    Object.assign(window, { __t: s, __w: w });
    const low = s % 8 < 4,
      c = P.camera,
      m = w?.all.find((q) => q.stage === 'on' && q.s?.alive);
    if (P.crouching !== low && s > 1 && s % 1 < 0.02) hands.tap('KeyC');
    const at = m?.n.position ?? new V(221, 6, -222);
    c.yaw = Math.atan2(at.x - P.position.x, at.z - P.position.z);
    c.pitch = Math.atan2(at.y + 1.1 - P.position.y - 1.5, Math.hypot(at.x - P.position.x, at.z - P.position.z));
    g.input.mouse.right = s % 4 > 1;
    g.input.mouse.left = s % 4 > 2 && s % 0.6 < 0.1;
  },
};
/** The same through his own eyes: down, up, aiming, shooting and loading behind three of the sandbag walls. */
const eyes = {
  play(g, s, hands) {
    const P = g.player,
      w = g.missions.run?.data?.waves,
      at = [
        [246.4, -233.3, 222, -224],
        [250.8, -232, 242, -212],
        [258.5, -232.6, 288, -238],
      ][Math.min(2, Math.floor(Math.max(0, s - 20) / 12))];
    if (window.__at !== at[0]) {
      window.__at = at[0];
      P.teleport(at[0], at[1], Math.atan2(at[2] - at[0], at[3] - at[1]));
    }
    const m = w?.all.filter((q) => q.stage === 'on' && q.s?.alive).sort((a, b) => a.n.position.distanceTo(P.position) - b.n.position.distanceTo(P.position))[0],
      t = m ? m.n.position : { x: at[2], z: at[3] },
      low = s % 8 < 4;
    hands.turn(Math.atan2(t.x - P.position.x, t.z - P.position.z), low ? 0.02 : -0.03);
    if (P.crouching !== low && s > 1 && s % 1 < 0.02) hands.tap('KeyC');
    g.input.mouse.right = s % 4 > 1 && s % 4 < 3.4;
    g.input.mouse.left = s % 4 > 2 && s % 4 < 3.2 && s % 0.4 < 0.1;
    if (s % 16 > 15.9) hands.tap('KeyR');
  },
};
const alone = (cut, step) => ({
  name: 'set',
  toString: () => `set(g) { window.__bot = { state: () => ({ s: g.missions.run?.mission.steps[g.missions.run.step]?.id }) }; window.__first = g.missions.run; void g.missions.go(g.missions.run.mission, ${step}, { keep: { roof: 'low', cut: ${JSON.stringify(cut)} } }); }`,
});
export const moments = {
  post: film(5, ['light1'], false, 170),
  eyes: { query: 'qa&god&mission=s02_latif&step=6', secs: 58, set: alone([], 6), ...shared, ...eyes },
  beside: { query: 'qa&god&mission=s02_latif&step=6', secs: 75, set: alone([], 6), ...shared, ...beside },
  signs: { query: 'qa&god&mission=s02_latif&step=6', secs: 56, set: alone([], 6), ...shared, ...stand },
  signs_dark: { query: 'qa&god&mission=s02_latif&step=6', secs: 60, set: alone(['light2', 'light3'], 6), ...shared, ...stand },
  heavy: { query: 'qa&god&mission=s02_latif&step=7', secs: 80, set: alone([], 7), ...shared, ...kneel },
  all: film(6, [], false, 130),
  east: film(6, ['light3'], false, 120),
  north: film(6, ['light2'], false, 120),
  dark: film(6, ['light2', 'light3'], false, 100),
  bottle: film(7, [], true, 80),
  engine: film(7, [], false, 100),
};
