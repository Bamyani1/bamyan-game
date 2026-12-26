// The fight at the post and the gun truck, played by the robot of sangar.mjs and filmed through the player's own camera. For tools/qa/moment.mjs:
// npm run cloud -- --mac <branch> "moment.mjs tools/qa/minds/film_post.mjs all --fps 2 --out out" --to work/post_all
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
      return g.missions.run !== window.__first && !!g.missions.run?.data.post;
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
        truck: n?.truck ? [n.truck.mode, n.truck.fate, at(n.truck.car.position), Math.round(n.truck.car.health)] : null,
      };
    },
  },
  film = (step, cut, bottle, secs) => ({ query: `qa&god&mission=s02_latif&step=${step}`, secs, set: set(step, cut, bottle), ...shared });
export const moments = {
  all: film(6, [], false, 130),
  east: film(6, ['light3'], false, 120),
  north: film(6, ['light2'], false, 120),
  dark: film(6, ['light2', 'light3'], false, 100),
  bottle: film(7, [], true, 80),
  engine: film(7, [], false, 100),
};
