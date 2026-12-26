// Who leads a mission of Sangar. Usage: node tools/qa/heroes.mjs <choice|latif|roya|ali|portraits> [--out dir]   with `npm run dev` running; with BLIND=1 pictures only with SHOTS=1
//   choice     the page before a mission, by keys, by mouse and by controller; the body changes on the black screen and back; Continue does not ask again
//   latif      his body and his skill: repairs a car, wears one down half as fast, gets tired sooner
//   roya, ali  their skills in a fight: her radio and her one false order; his calm seconds, his guard's way, the fear near his target
//   portraits  draws public/assets/ui/hero_<name>.jpg anew, after a change of their clothes or hair
// Every other test plays as him too: LEAD=latif in front of body.mjs, fight.mjs or a mission.
import fs from 'fs';
import { launch } from './browser.mjs';
const what = process.argv[2] ?? 'choice',
  oi = process.argv.indexOf('--out'),
  out = oi > 0 ? process.argv[oi + 1] : (process.env.TMPDIR ?? '/tmp'),
  base = process.env.URL_BASE ?? 'http://localhost:5199',
  draw = !process.env.BLIND || process.env.SHOTS;
fs.mkdirSync(out, { recursive: true });
const b = await launch();
let bad = 0;
const ok = (n, v, more = '') => {
  if (!v) bad++;
  console.log(v ? 'PASS' : 'FAIL', n, more);
  return v;
};
const p = await b.newPage({ viewport: what === 'portraits' ? { width: 780, height: 1140 } : { width: 1600, height: 900 } });
await p.routeWebSocket(/.*/, () => {});
p.on('pageerror', (e) => ok('no page error', false, e.message));
p.on('console', (m) => {
  if (m.type() === 'error') ok('no error', false, m.text().slice(0, 300));
});
const ev = (f, a) => p.evaluate(f, a),
  nap = (s) => p.waitForTimeout(s * 1000),
  until = async (n, f, s = 60, a) => {
    try {
      await p.waitForFunction(f, a, { timeout: s * 1000, polling: 100 });
      return ok(n, true);
    } catch {
      return ok(n, false, 'timed out');
    }
  };
const shot = async (n) => {
    if (!draw) return;
    if (process.env.BLIND) await ev(() => window.__look());
    await p.screenshot({ path: `${out}/${n}.png` });
  },
  open = async (q) => {
    await p.goto(`${base}/?${q}`, { timeout: 60000 });
    await p.waitForFunction('window.__ready', null, { timeout: 300000 });
  };
const pad = () => {
  const it = {
    id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)',
    connected: true,
    index: 0,
    mapping: 'standard',
    timestamp: 0,
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
  };
  window.__pad = it;
  navigator.getGamepads = () => (window.__padOn ? [it, null, null, null] : []);
};
const tap = async (i) => {
  for (const v of [1, 0]) {
    await ev(
      ([i, v]) => {
        __padOn = true;
        __pad.buttons[i] = { pressed: !!v, touched: !!v, value: v };
      },
      [i, v],
    );
    await nap(0.25);
  }
};
/** The first mission lets both lead here, whatever it says itself, so that this test needs no other mission. */
const both = () =>
    ev(() => {
      __game.missions.tale.next.heroes = ['jan', 'latif'];
    }),
  focused = () => ev(() => document.activeElement?.dataset.id),
  who = () => ev(() => __game.player.who);
const played = () =>
  until('the mission has begun', () => {
    const r = __game.missions.run;
    return r && !r.over && getComputedStyle(document.querySelector('.b-fade')).opacity < 0.1;
  });
try {
  if (what === 'choice') {
    await p.addInitScript(pad);
    await open('');
    ok('Jan Mohsen at first', (await who()) === 'jan');
    await both();
    await nap(1);
    await p.click('[data-id=sangar]');
    ok('the page asks', (await ev(() => !!document.querySelector('.b-heroes'))) && (await focused()) === 'lead-jan', await focused());
    ok('only who has joined', (await ev(() => [...document.querySelectorAll('.b-heroes .hero')].map((e) => e.dataset.id).join())) === 'lead-jan,lead-latif');
    await nap(0.6);
    await shot('choice-jan');
    await p.keyboard.press('ArrowRight');
    ok('the arrow goes to Latif', (await focused()) === 'lead-latif');
    await nap(0.4);
    await shot('choice-latif');
    await p.keyboard.press('ArrowDown');
    ok('down goes to Back', (await focused()) === 'back', await focused());
    await p.keyboard.press('Escape');
    ok('Escape goes back', !(await ev(() => !!document.querySelector('.b-heroes'))) && (await focused()) === 'sangar', await focused());
    await tap(0);
    ok('A opens it', await ev(() => !!document.querySelector('.b-heroes')));
    await tap(15);
    ok('the cross goes to Latif', (await focused()) === 'lead-latif', await focused());
    await shot('choice-pad');
    await tap(1);
    ok('B goes back', !(await ev(() => !!document.querySelector('.b-heroes'))));
    await tap(0);
    await tap(15);
    await tap(0);
    await played();
    ok('Latif leads', (await who()) === 'latif' && (await ev(() => __game.missions.run.data.hero)) === 'latif', await who());
    ok('and is kept', (await ev(() => JSON.parse(localStorage.getItem('bamyan.sangar')).at?.hero)) === 'latif');
    await nap(2);
    await shot('latif-begins');
    await ev(() => {
      __padOn = false;
    });
    await ev(() => __game.missions.quit());
    await nap(0.5);
    ok('Jan Mohsen again in the title', (await who()) === 'jan', await who());
    await ev(() => __game.missions.start('chai'));
    await played();
    ok('and in the old missions', (await who()) === 'jan');
    const step = await ev(() => __game.missions.tale.steps(__game.missions.tale.next.id).findIndex((s, i) => i && s.back));
    await ev((step) => {
      const T = __game.missions.tale,
        m = T.next;
      T.data.at = { id: m.id, step: m.steps[step].id, hero: 'latif' };
      T.data.hero = 'jan';
      T.save();
    }, step);
    await open('');
    await both();
    await nap(0.5);
    await p.click('[data-id=sangar]');
    ok('from a checkpoint nobody asks', !(await ev(() => !!document.querySelector('.b-heroes'))));
    await played();
    ok('who led it goes on', (await who()) === 'latif', await who());
  } else if (what === 'latif') {
    await open('qa&t=10&notraffic');
    await until('the street is there', () => __game.missions.free.active);
    const lead = (h) => ev((h) => __game.missions.lead.lead(h), h);
    const tired = async () => {
      await ev(() => {
        const g = __game,
          P = g.player;
        P.teleport(-117, 263, 0);
        P.stamina = 100;
        P.camera.yaw = 0;
        g.input.sim('KeyW', true);
        g.input.sim('ShiftLeft', true);
      });
      await nap(1);
      const a = await ev(() => [__game.time, __game.player.stamina]);
      await nap(2.5);
      const c = await ev(() => [__game.time, __game.player.stamina]);
      await ev(() => {
        __game.input.sim('KeyW', false);
        __game.input.sim('ShiftLeft', false);
      });
      return (a[1] - c[1]) / (c[0] - a[0]);
    };
    const jan = await tired();
    await lead('latif');
    ok('his body', (await who()) === 'latif');
    const his = await tired();
    ok('he gets tired sooner', his > jan * 1.5 && his < jan * 2.1, `${jan.toFixed(1)} and ${his.toFixed(1)} a second`);
    const car = (h) =>
        ev((h) => {
          const g = __game,
            v = (window.__v = g.vehicles.spawn('corolla', { id: 'trial', x: -117, z: 263, yaw: 0, story: true }));
          v.health = v.maxHealth * h;
        }, h),
      nose = () =>
        ev(() => {
          const v = __v,
            P = __game.player,
            d = v.model.hl + 0.45;
          P.teleport(v.position.x + v.fwd.x * d, v.position.z + v.fwd.z * d, v.yaw + Math.PI);
          P.camera.yaw = v.yaw + Math.PI + 0.7;
        });
    await car(0.3);
    await nap(1.5);
    await nose();
    await nap(0.8);
    const label = await ev(() => __game.interact.current?.id);
    ok('he is offered the repair', label === 'mend', label);
    await shot('mend-offer');
    await ev(() => __game.input.sim('KeyE', true));
    await nap(2.5);
    ok('it gets better while he works', await ev(() => __v.health > __v.maxHealth * 0.32 && __game.player.kneeling));
    ok('his hands are on it', await ev(() => __game.player.rig.palms.every((h) => h.w > 0.9)));
    ok('no other key help meanwhile', (await ev(() => __game.interact.current?.id)) === 'mend');
    await shot('mend-work');
    await ev(() => __game.input.sim('KeyE', false));
    await nap(1.2);
    const h1 = await ev(() => __v.health);
    await nap(1);
    ok('it stops with the key', (await ev(() => __v.health)) === h1 && !(await ev(() => __game.player.kneeling)));
    await ev(() => __game.input.sim('KeyE', true));
    await until('repaired', () => __v.health >= __v.maxHealth * 0.799);
    await ev(() => __game.input.sim('KeyE', false));
    await nap(1.5);
    ok('nothing more to repair', (await ev(() => __game.interact.current?.id)) !== 'mend');
    await ev(() => {
      const P = __game.player;
      window.__x = P.position.clone();
      __game.input.sim('KeyW', true);
      P.camera.yaw = P.yaw + Math.PI;
    });
    await nap(2);
    await ev(() => __game.input.sim('KeyW', false));
    ok('he walks on', await ev(() => __game.player.position.distanceTo(__x) > 1));
    const worn = async () => {
      await ev(() => {
        __v.health = __v.maxHealth;
        __game.vehicles.enter(__v);
      });
      await until('he sits in it', () => __game.player.vehicle);
      await nap(0.3);
      await ev(() => __v.damage(40));
      await nap(0.5);
      return ev(() => {
        const d = __v.maxHealth - __v.health;
        __game.vehicles.exit();
        return d;
      });
    };
    ok('a car lasts twice as long', Math.abs((await worn()) - 20) < 1);
    await lead('jan');
    await nap(0.5);
    ok('Jan Mohsen wears it down as before', Math.abs((await worn()) - 40) < 1);
    await ev(() => __v.remove());
    await car(0.3);
    await nap(1.5);
    await nose();
    await nap(0.8);
    const l2 = await ev(() => __game.interact.current?.id);
    ok('and cannot repair it', l2 !== 'mend', l2);
    /* asked for twice in one moment: the last one counts */ await ev(() => {
      void __game.missions.lead.lead('latif');
      return __game.missions.lead.lead('jan');
    });
    await nap(0.5);
    ok('the last call counts', (await who()) === 'jan');
  } else if (what === 'roya' || what === 'ali') {
    await open('qa&t=10&notraffic');
    await until('the street is there', () => __game.missions.free.active);
    await ev(async (h) => {
      const g = __game,
        [{ combat }, { minds }, { soldier }, { KIT }] = await Promise.all(
          ['/src/combat/index.ts', '/src/combat/mind/index.ts', '/src/combat/soldier.ts', '/src/game/team/skills.ts'].map((f) => import(f)),
        );
      g.npcs.setAmbient(0);
      g.vehicles.setTraffic(0);
      Object.assign(window, {
        w: combat(g),
        M: minds(g),
        nap: (s, f) =>
          new Promise((ok) => {
            const t = g.time + s,
              k = () => {
                f?.();
                g.time >= t ? ok() : setTimeout(k, 8);
              };
            k();
          }),
      });
      await g.missions.lead.lead(h);
      g.player.teleport(-690, -583, 1.75);
      g.player.camera.reset(1.75);
      for (const a of KIT[h]) await w.guns.give(a.gun, { ...a, draw: a === KIT[h][0] });
      window.guard = async (far, side, o = {}) => {
        const s = Math.sin(1.75),
          c = Math.cos(1.75),
          P = g.player.position,
          x = P.x + s * far + c * side,
          z = P.z + c * far - s * side,
          n = g.npcs.spawn({ model: 'looter_a', x, z, yaw: 1.75 + Math.PI + (o.away ? Math.PI : 0), id: 'g' + Math.random(), story: true });
        while (!n.rig) await nap(0.1);
        const m = await soldier(g, n, { side: 'them', gun: 'ak' });
        if (o.round || o.squad) {
          M.remove(m);
          M.add(m, o);
        }
        return m;
      };
      window.S = () => g.missions.lead.skill;
    }, what);
    await nap(2);
    ok('the body', (await who()) === what);
    if (what === 'roya') {
      await ev(async () => {
        window.a = await guard(30, 4, { away: true });
        window.b = await guard(33, -4, { away: true });
        await nap(0.5);
        a.cry('who');
        await nap(0.3);
      });
      ok('she hears a call', (await ev(() => S().last)) === 'who');
      ok('and reads it', /Ahead/.test(await ev(() => document.querySelector('.k-air.on')?.textContent ?? '')));
      await shot('roya-hears');
      ok(
        'one false order',
        await ev(async () => {
          const P = __game.player;
          P.camera.yaw = 1.75 - 0.5;
          P.camera.pitch = -0.12;
          await nap(0.6);
          __game.input.sim('KeyT', true);
          await nap(0.1);
          __game.input.sim('KeyT', false);
          return S().spent && S().told === 'there';
        }),
      );
      await nap(1.5);
      await shot('roya-order');
      ok('they look there', await ev(() => M.men.some((q) => q.doing === 'look')));
      ok('no second one', !(await ev(() => S().order())));
      ok(
        'men who shot at her know a wrong place',
        await ev(async () => {
          const s = S();
          s.spent = false;
          M.alarm();
          await nap(0.2);
          const q = M.squads[0],
            k = q.known.get(w.fighters.player),
            was = k.at.clone();
          s.order();
          return s.told === 'back' ? M.men.some((m) => m.role === 'back' || m.nerve <= 0.5) : k.at.distanceTo(was) > 3;
        }),
        await ev(() => S().told),
      );
      await ev(async () => {
        M.clear();
        await nap(0.3);
      });
      ok('a new fight, a new order', !(await ev(() => S().spent)));
      await ev(() => __game.missions.lead.lead('jan'));
      ok('gone with her', await ev(() => !document.querySelector('.k-hud')));
    } else {
      ok('his rifle', (await ev(() => w.guns.now?.gun.id)) === 'svd');
      await ev(async () => {
        const P = __game.player.position,
          s = Math.sin(1.75),
          c = Math.cos(1.75),
          at = (f, r) => ({ x: P.x + s * f + c * r, z: P.z + c * f - s * r, wait: 1 });
        w.calm(60);
        window.a = await guard(38, -6, { round: [at(38, 8), at(38, -6)] });
        window.b = await guard(44, 2, { away: true });
        await nap(3);
      });
      ok('the way of a guard', (await ev(() => [...document.querySelectorAll('.k-dot')].filter((e) => +e.style.opacity > 0).length)) > 1);
      await shot('ali-guard');
      const air = await ev(async () => {
        const m = __game.input.mouse,
          G = w.guns;
        m.right = true;
        await nap(1.2);
        G.breath = 1;
        __game.input.sim('ShiftLeft', true);
        await nap(1.8);
        const a = G.breath,
          held = G.holding;
        await nap(1.6);
        const b = G.breath;
        __game.input.sim('ShiftLeft', false);
        return [held, a, b];
      });
      ok('two calm seconds for nothing', air[0] && air[1] > 0.98 && air[2] < 0.8, air.join());
      await shot('ali-glass');
      ok(
        'a man beside his target loses heart',
        await ev(async () => {
          const q = M.of(b);
          q.nerve = 1;
          M.aimed = a;
          S().fear(a);
          return q.nerve < 0.95;
        }),
      );
      await ev(() => {
        __game.input.mouse.right = false;
        return __game.missions.lead.lead('jan');
      });
      ok('gone with him', await ev(() => !document.querySelector('.k-hud')));
    }
  } else if (what === 'portraits') {
    /* evening sun on their faces, the hills behind */ const x = 60,
      z = -205,
      to = oi > 0 ? out : 'public/assets/ui';
    await open(`qa&t=16.6&notraffic&only=player`);
    await p.addStyleTag({ content: '#ui{display:none}' });
    await ev(() => __game.npcs?.setAmbient?.(0));
    for (const h of (process.env.WHO ?? 'jan,latif,roya,ali').split(',')) {
      await ev(
        ([h, x, z, a]) => {
          const g = __game,
            P = g.player;
          return P.become(h).then(() => {
            P.teleport(x, z, a);
            const y = P.position.y,
              k = h === 'roya' ? 0.93 : 1,
              s = h === 'jan' ? 0.42 : -0.42,
              d = 2.9;
            void P.camera.cinematic([{ from: [x + Math.sin(a + s) * d, y + 1.5 * k, z + Math.cos(a + s) * d], look: [x, y + 1.16 * k, z], fov: 28, dur: 900 }]);
          });
        },
        [h, x, z, h === 'jan' ? 2.6 : 4.2],
      );
      await nap(8);
      await p.screenshot({ path: `${to}/hero_${h}.jpg`, type: 'jpeg', quality: 86 });
      console.log(`${to}/hero_${h}.jpg`);
    }
  }
} finally {
  await b.close();
}
console.log(what, bad ? `${bad} FAILED` : 'ALL PASS');
process.exit(bad ? 1 : 0);
