// People on a clock of our own: time moves only when we say so, so a slow machine shows the same movement as a fast one.
// Usage: node tools/qa/people.mjs <outdir> [scene,scene] (needs the dev server). Scenes are listed at the end; each writes one or more pictures. SEASON=winter shows winter clothes.
import { launch } from './browser.mjs';
import { mkdirSync, writeFileSync } from 'fs';
const [, , out = 'refs/qa-people', want] = process.argv;
mkdirSync(out, { recursive: true });
const b = await launch();
let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => {
    bad++;
    console.log('PAGEERROR', e.message);
  });
  p.on('console', (m) => {
    if (m.type() === 'error' && !/WebSocket|404/.test(m.text())) {
      bad++;
      console.log('ERROR', m.text().slice(0, 300));
    }
  });
  await p.routeWebSocket(/.*/, () => {});
  await p.addInitScript(() => {
    /* the same chances every time, so that two versions show the same poses */ let sd = 7;
    Math.random = () => {
      sd = (sd + 0x6d2b79f5) | 0;
      let t = Math.imul(sd ^ (sd >>> 15), 1 | sd);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    let now = 1000,
      q = [],
      id = 0;
    const real = performance.now.bind(performance);
    window.__real = real;
    window.__own = false;
    performance.now = () => (window.__own ? now : real());
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => {
      if (!window.__own) return raf((t) => (window.__own ? q.push(f) : f(t)));
      q.push(f);
      return ++id;
    };
    /** Moves the game on by `s` seconds at 60 frames a second; only the last frame is drawn. */
    window.__step = (s, draw = true) => {
      const e = __game.engine,
        r = (window.__render ??= e.render.bind(e)),
        n = Math.max(1, Math.round(s * 60));
      for (let i = 0; i < n; i++) {
        e.render = draw && i === n - 1 ? r : () => {};
        now += 1000 / 60;
        const l = q;
        q = [];
        for (const f of l) f(now);
      }
    };
    window.__take = () => {
      sd = 7;
      now = real();
      window.__own = true;
    };
  });
  await p.goto(
    `${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&t=${process.env.T ?? 10}&quality=${process.env.Q ?? 'medium'}&only=${process.env.ONLY ?? 'npcs'}&crowd=0&cam=300,1.6,300,300,1.4,296`,
  );
  await p.waitForFunction('window.__ready', null, { timeout: 240000 });
  if (process.env.SEASON)
    await p.evaluate((s) => {
      __game.sky.force = s;
      __game.sky.setWeather('clear', 0);
      return new Promise((r) => setTimeout(r, 2500));
    }, process.env.SEASON);
  await p.evaluate(() => __take());
  await p.waitForTimeout(1500);
  const ev = (f, a) => p.evaluate(f, a),
    shot = (n) => p.screenshot({ path: `${out}/${n}.png`, timeout: 120000 });
  /** Pictures of one moment after another, side by side on one sheet. */
  const strip = async (name, n, every, w = 320, h = 480, cols = 8) => {
    const d = await ev(
      ({ n, every, w, h, cols }) => {
        const c = document.createElement('canvas');
        c.width = w * cols;
        c.height = h * Math.ceil(n / cols);
        const x = c.getContext('2d'),
          s = __game.engine.canvas;
        for (let i = 0; i < n; i++) {
          __step(every);
          window.__track?.();
          const k = Math.min(s.width / w, s.height / h);
          x.drawImage(s, (s.width - w * k) / 2, (s.height - h * k) / 2, w * k, h * k, (i % cols) * w, Math.floor(i / cols) * h, w, h);
        }
        return c.toDataURL('image/jpeg', 0.88);
      },
      { n, every, w, h, cols },
    );
    writeFileSync(`${out}/${name}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
    console.log('wrote', name);
  };
  const clear = () =>
    ev(() => {
      for (const n of [...__game.npcs.list]) n.remove();
    });
  const put = (list) =>
    ev(async (list) => {
      const g = __game,
        r = list.map((o) => g.npcs.spawn(o));
      for (let i = 0; i < 400 && r.some((q) => !q.rig); i++) await new Promise((k) => setTimeout(k, 50));
      return r.filter((q) => q.rig).length;
    }, list);
  const cam = (x, y, z, tx, ty, tz, fov = 40) =>
    ev(
      ([a, fov]) => {
        __cam.splice(0, 6, ...a);
        __game.camera.fov = fov;
        __game.camera.updateProjectionMatrix();
      },
      [[x, y, z, tx, ty, tz], fov],
    );
  const MODELS = ['man_a', 'man_b', 'man_c', 'elder_man', 'woman_a', 'woman_b', 'woman_c'];
  const X = 300,
    Z = 300;
  const scenes = {
    async faces() {
      for (const m of (process.env.M ?? MODELS.join()).split(',')) {
        await clear();
        await put([0, 1, 2, 3, 4].map((k) => ({ model: m, x: X + (k - 2) * 0.62, z: Z - 3, yaw: 0, id: 'f' + k, look: k, name: 'Villager' })));
        await cam(X, 1.62, Z - 0.55, X, 1.55, Z - 3, 38);
        await ev(() => __step(1.5));
        await shot('faces_' + m);
      }
    },
    async sitting() {
      // a woman sits down on the ground and gets up again (POSE=squat: on her heels); before, meanwhile and after she must have the right skirt
      await clear();
      await put([
        { model: 'woman_a', x: X - 0.5, z: Z - 4, yaw: 0.3, id: 'a', look: 1, name: 'Villager' },
        { model: 'woman_b', x: X + 0.6, z: Z - 4, yaw: -0.9, id: 'b', look: 1, name: 'Villager' },
      ]);
      await cam(X, 1.3, Z - 0.6, X, 0.6, Z - 4, 44);
      await ev(() => __step(1));
      const tris = () =>
        ev(() =>
          __game.npcs.list
            .map((n) => {
              let t = 0;
              n.rig.root.traverseVisible((o) => {
                if (o.isMesh && o.name !== 'shade') t += o.geometry.index.count / 3;
              });
              return Math.round(t);
            })
            .join(' '),
        );
      console.log('standing', await tris());
      await ev((pose) => {
        for (const n of __game.npcs.list) void n.play(pose, { loop: true });
      }, process.env.POSE ?? 'sit_ground');
      await strip('sitting_down', 8, 1 / 6, 480, 400, 4);
      console.log('sitting', await tris());
      await ev(() => __step(1));
      await ev(() => {
        for (const n of __game.npcs.list) void n.play(null);
      });
      await strip('sitting_up', 4, 1 / 12, 480, 400, 4);
      console.log('up again', await tris());
    },
    async count() {
      // what a person costs near, a few steps away and far: triangles and draws, in the picture and in the shadow. No picture is made
      const T = [
          ['man_a', 0],
          ['man_b', 2],
          ['man_c', 0],
          ['elder_man', 1],
          ['woman_a', 1],
          ['woman_b', 105],
          ['woman_c', 0],
          ['boy', 0],
        ],
        all = {};
      for (const [label, d] of [
        ['near', 2.5],
        ['middle', 12],
        ['far', 30],
      ]) {
        await clear();
        await put(T.map(([m, look], k) => ({ model: m, x: X + (k - 3.5) * 0.6, z: Z - d, yaw: 0, id: 'n' + k, look, name: 'Villager' })));
        await cam(X, 1.5, Z, X, 1, Z - d, 60);
        all[label] = await ev(() => {
          __step(1.2);
          const r = {};
          for (const n of __game.npcs.list) {
            const c = { tris: 0, draws: 0, shadowTris: 0, shadowDraws: 0, parts: [] };
            n.rig.root.traverseVisible((o) => {
              if (!o.isMesh) return;
              const m = [o.material].flat()[0],
                g = o.geometry,
                t = Math.round((g.index?.count ?? g.attributes.position.count) / 3),
                seen = o.layers.test(__game.camera.layers) && m.colorWrite !== false && o.name !== 'shade';
              if (seen) {
                c.tris += t;
                c.draws++;
                c.parts.push(`${m.name} ${t}`);
              }
              if (o.castShadow) {
                c.shadowTris += t;
                c.shadowDraws++;
              }
            });
            r[n.model ?? n.id] = c;
          }
          return r;
        });
      }
      for (const [l, r] of Object.entries(all))
        for (const [m, c] of Object.entries(r))
          console.log(
            l.padEnd(7),
            m.padEnd(10),
            'picture',
            c.tris,
            'in',
            c.draws,
            ' shadow',
            c.shadowTris,
            'in',
            c.shadowDraws,
            process.env.PARTS ? ' ' + c.parts.join(', ') : '',
          );
    },
    async close() {
      for (const q of (process.env.M ?? 'man_a:1,man_c:0,elder_man:1,woman_a:0,woman_b:2,boy:0').split(',')) {
        const [m, k] = q.split(':');
        await clear();
        await put([{ model: m, x: X, z: Z - 3, yaw: 0, id: 'f', look: +(k ?? 0), name: 'Villager' }]);
        await ev(() => __step(1.2, false));
        const y = await ev(() => {
          const n = __game.npcs.get('f'),
            v = new THREE.Vector3();
          n.rig.bone('Head', v);
          return v.y - n.position.y + 0.07;
        });
        await cam(X + 0.3, y + 0.02, Z - 2.2, X, y - 0.02, Z - 3, 30);
        await ev(() => __step(0.05));
        await shot(`close_${m}_${k ?? 0}`);
      }
    },
    async cast() {
      await clear();
      await put(MODELS.map((m, k) => ({ model: m, x: X + (k - 3) * 0.95, z: Z - 5, yaw: 0, id: 'c' + k, look: k % 5, name: 'Villager' })));
      await cam(X, 1.4, Z, X, 0.95, Z - 5, 50);
      await ev(() => __step(1.5));
      await shot('cast');
    },
    async hands() {
      for (const m of ['man_a', 'woman_a']) {
        await clear();
        await put([{ model: m, x: X, z: Z - 3, yaw: 0, id: 'h', look: 0 }]);
        await cam(X + 0.6, 1.0, Z - 2.0, X + 0.1, 0.92, Z - 3, 32);
        await ev(() => __step(1.5));
        await shot('hands_' + m);
      }
    },
    async walk() {
      for (const m of (process.env.M ?? 'man_a,elder_man,woman_a,boy').split(',')) {
        await clear();
        await put([{ model: m, x: X - 4, z: Z - 4, yaw: Math.PI / 2, id: 'w', look: +(process.env.L ?? 1) }]);
        await ev(() => {
          const n = __game.npcs.get('w');
          void n.walkTo(n.position.x + 30, n.position.z);
          window.__track = () => {
            __cam[0] = n.position.x;
            __cam[3] = n.position.x;
          };
        });
        await ev(() => {
          __step(1.5, false);
          __track();
        });
        await cam(X - 2.5, 1.1, Z, X - 2.5, 0.92, Z - 4, 30);
        await ev(() => __track());
        await strip('walk_' + m, 16, 1 / 12);
        await ev(() => {
          window.__track = null;
        });
      }
    },
    async starts() {
      await clear();
      await put([{ model: 'man_b', x: X - 1.5, z: Z - 4, yaw: 0, id: 'w', look: 0 }]);
      await cam(X, 1.1, Z + 0.6, X, 0.92, Z - 4, 48);
      await ev(() => {
        __step(1, false);
        const n = __game.npcs.get('w');
        void n.walkTo(n.position.x + 3, n.position.z);
      });
      await strip('starts', 24, 1 / 8, 480, 360, 6);
    },
    async talk() {
      await clear();
      await put([
        { model: 'man_a', x: X - 0.45, z: Z - 4, yaw: Math.PI / 2, id: 'a', look: 1 },
        { model: 'man_b', x: X + 0.55, z: Z - 4, yaw: -Math.PI / 2, id: 'b', look: 2 },
      ]);
      await ev(() => {
        const a = __game.npcs.get('a'),
          b = __game.npcs.get('b');
        a.look = b.position;
        b.look = a.position;
        void a.play('talk_a', { loop: true });
        void b.play('talk_b', { loop: true });
      });
      await cam(X + 0.05, 1.45, Z - 0.6, X + 0.05, 1.2, Z - 4, 38);
      await ev(() => __step(1, false));
      await strip('talk', 16, 0.4, 480, 480, 8);
    },
    async turn() {
      await clear();
      await put([{ model: 'man_b', x: X, z: Z - 3, yaw: 0, id: 't', look: 0 }]);
      await cam(X, 0.7, Z - 0.2, X, 0.55, Z - 3, 34);
      await ev(() => {
        __step(1, false);
        const n = __game.npcs.get('t'),
          p = n.position;
        n.faceTo(new THREE.Vector3(p.x + 5, p.y, p.z - 3));
      });
      await strip('turn', 16, 1 / 12, 320, 400, 8);
    },
    async group() {
      await clear();
      await ev(async () => {
        const a = __game.npcs.ambient,
          A = a.add('chat', 'man_a', 299.4, 296, 1.57),
          B = a.add('chat', 'elder_man', 300.6, 296, -1.57),
          C = a.add('chat', 'man_c', 300, 295.2, 0);
        A.mate = B.p;
        B.mate = A.p;
        C.mate = A.p;
        for (const s of [A, B, C]) {
          s.t = 99;
          for (let i = 0; i < 200 && !s.p.rig; i++) await new Promise((k) => setTimeout(k, 50));
        }
      });
      await cam(X, 1.5, Z - 0.8, X, 1.15, Z - 4, 40);
      await ev(() => __step(2, false));
      await strip('group', 18, 0.5, 480, 420, 6);
    },
    async behind() {
      await clear();
      await put(
        [
          ['elder_man', 0],
          ['elder_man', 1],
          ['man_c', 0],
          ['man_b', 2],
          ['man_a', 2],
        ].map(([m, look], k) => ({ model: m, x: X + (k - 2) * 0.95, z: Z - 3.6, yaw: [2.2, Math.PI, 2.6, 1.6, 0][k], id: 'c' + k, look, name: 'Villager' })),
      );
      await ev(() => {
        __step(0.1, false);
        for (const n of __game.npcs.list) n.manner.hands = 1;
      });
      await cam(X, 1.35, Z, X, 1.05, Z - 3.6, 40);
      await ev(() => __step(3));
      await shot('behind');
    },
    async stand() {
      await clear();
      await put(
        ['elder_man', 'elder_man', 'man_b', 'woman_a', 'woman_b', 'woman_c', 'boy'].map((m, k) => ({
          model: m,
          x: X + (k - 3) * 0.95,
          z: Z - 5,
          yaw: k === 1 || k === 0 ? 2.4 : 0,
          id: 'c' + k,
          look: k % 5,
          name: 'Villager',
        })),
      );
      await ev(() => {
        __step(0.1, false);
        for (const n of __game.npcs.list) if (n.manner) n.manner.hands = n.model === 'elder_man' ? 1 : n.model.startsWith('woman') ? 2 : 0;
      });
      await cam(X, 1.4, Z, X, 0.95, Z - 5, 44);
      await ev(() => __step(3));
      await shot('stand');
    },
    async clothes() {
      for (const [m, n] of [
        ['woman_a', 5],
        ['woman_b', 5],
        ['woman_c', 6],
        ['girl', 5],
        ['boy', 5],
        ['man_a', 5],
      ].filter(([m]) => !process.env.M || process.env.M.split(',').includes(m))) {
        await clear();
        await put(
          Array.from({ length: n }, (_, k) => ({
            model: m === 'girl' ? 'woman_c' : m,
            x: X + (k - (n - 1) / 2) * 0.8,
            z: Z - 4,
            yaw: k % 2 ? 0.5 : -0.3,
            id: 'c' + k,
            look: m === 'girl' ? k + 8 : k,
            name: 'Villager',
          })),
        );
        await cam(X, 1.25, Z - 0.4, X, 0.86, Z - 4, 36);
        await ev(() => __step(1.5));
        await shot('clothes_' + m);
      }
    },
    async loads() {
      const L = [
        ['woman_b', 'basin'],
        ['man_b', 'sack'],
        ['man_a', 'bag'],
        ['woman_a', 'bag'],
        ['man_c', 'sack'],
      ];
      await clear();
      await put(L.map(([m], k) => ({ model: m, x: X + (k - 2) * 0.95, z: Z - 9, yaw: [0, 0.6, 0, -0.5, 3.3][k], id: 'l' + k, look: 1, name: 'Villager' })));
      await ev(async (L) => {
        const { give } = await import('/src/actors/loads.ts');
        L.forEach(([, w], k) => {
          const n = __game.npcs.get('l' + k);
          give(n, w);
        });
      }, L);
      await cam(X, 1.45, Z - 4.8, X, 1.05, Z - 9, 40);
      await ev(() => __step(2));
      await shot('loads');
      await ev(() => {
        for (const n of __game.npcs.list) void n.walkTo(n.position.x + Math.sin(n.yaw) * 9, n.position.z + Math.cos(n.yaw) * 9);
      });
      await cam(X, 1.45, Z - 2.4, X, 1.05, Z - 7, 44);
      await ev(() => __step(1, false));
      await strip('loads', 8, 0.15, 560, 315, 4);
    },
    async low() {
      const L = [
        ['woman_a', 'sit_ground'],
        ['boy', 'sit_ground'],
        ['woman_b', 'squat'],
        ['woman_a', 'sit_chair'],
        ['man_b', 'squat'],
      ];
      await clear();
      await put(L.map(([m], k) => ({ model: m, x: X + (k - 2) * 1.05, z: Z - 5, yaw: [0, 0.6, -0.5, 0, 1.6][k], id: 'l' + k, look: k, name: 'Villager' })));
      await ev((L) => L.forEach(([, c], k) => __game.npcs.get('l' + k).play(c, { loop: true })), L);
      await cam(X, 1.1, Z - 0.8, X, 0.5, Z - 5, 40);
      await ev(() => __step(2));
      await shot('low');
    },
    async skirts() {
      const L = [
        ['woman_a', 3],
        ['woman_b', 0],
        ['woman_b', 1],
        ['woman_c', 0],
        ['woman_c', 3],
        ['woman_c', 9],
      ];
      await clear();
      await put(L.map(([m, look], k) => ({ model: m, x: X + (k - 2.5) * 0.8, z: Z - 9, yaw: 0, id: 'l' + k, look, name: 'Villager' })));
      await ev(() => {
        for (const n of __game.npcs.list) void n.walkTo(n.position.x + 6, n.position.z + 14);
        window.__track = () => {
          let x = 0,
            z = 0;
          for (const n of __game.npcs.list) {
            x += n.position.x / 6;
            z += n.position.z / 6;
          }
          __cam.splice(0, 6, x, 0.9, z + 3.9, x, 0.62, z);
        };
        __step(1.5, false);
        __track();
      });
      await cam(X, 1.1, Z, X, 0.75, Z - 5, 42);
      await ev(() => __track());
      await strip('skirts', 6, 1 / 6, 1000, 480, 2);
      await ev(() => {
        window.__track = null;
      });
    },
    async through() {
      // do trousers come through the skirt? one step of each woman, always from the same phase
      for (const [m, look] of [
        ['woman_a', 3],
        ['woman_b', 0],
        ['woman_b', 1],
        ['woman_c', 0],
        ['woman_c', 3],
        ['woman_c', 9],
      ].filter(([m, l]) => !process.env.M || process.env.M.split(',').includes(m + ':' + l))) {
        await clear();
        await put([{ model: m, x: X, z: Z - 9, yaw: 0, id: 'w', look, name: 'Villager' }]);
        await ev(() => {
          const n = __game.npcs.get('w');
          n.rig.phase = 0.1;
          void n.walkTo(n.position.x + 5, n.position.z + 14);
          window.__track = () => __cam.splice(0, 6, n.position.x - 0.6, 0.8, n.position.z + 2.6, n.position.x, 0.55, n.position.z);
          __step(1.5, false);
          __track();
        });
        await cam(X, 1.1, Z, X, 0.75, Z - 5, 30);
        await ev(() => __track());
        await strip(`through_${m}_${look}`, 8, 1 / 8, 330, 440, 8);
      }
      await ev(() => {
        window.__track = null;
      });
    },
    async crowd() {
      // relatives of the first looks: does anybody look like his neighbour?
      for (const [n, m, base] of [
        ['men', ['man_a', 'man_b', 'man_c', 'elder_man'], 0],
        ['women', ['woman_a', 'woman_b', 'woman_c'], 0],
        ['kids', ['boy', 'woman_c'], 8],
      ]) {
        await clear();
        await put(
          Array.from({ length: 16 }, (_, i) => {
            const q = m[i % m.length];
            return {
              model: q,
              x: X + ((i % 8) - 3.5) * 0.85,
              z: Z - 5 - (i >> 3) * 1.6,
              yaw: ((i * 37) % 9) / 10 - 0.4,
              id: 'c' + i,
              look: (q === 'woman_c' ? base : 0) + ((i * 3) % 5) + 100 * (1 + (i % 3)),
              name: 'Villager',
            };
          }),
        );
        await cam(X, 1.9, Z, X, 0.95, Z - 5.6, 46);
        await ev(() => __step(1.5));
        await shot('crowd_' + n);
      }
    },
    async jeans() {
      // men and boys in straight trousers
      const L = await ev(async () => {
        const { headOf, lookName } = await import('/src/actors/person.ts');
        void headOf;
        const o = [];
        for (const m of ['man_a', 'man_b', 'man_c', 'boy'])
          for (let v = 1; v < 4; v++)
            for (let k = 0; k < 5; k++) if (/~/.test(lookName(m, k + v * 100)) && o.filter((q) => q[0] === m).length < 3) o.push([m, k + v * 100]);
        return o;
      });
      console.log(JSON.stringify(L));
      await clear();
      await put(
        L.map(([m, look], i) => ({
          model: m,
          x: X + ((i % 6) - 2.5) * 0.85,
          z: Z - 4 - (i > 5 ? 1.7 : 0),
          yaw: ((i * 5) % 7) / 4 - 0.7,
          id: 'j' + i,
          look,
          name: 'Villager',
        })),
      );
      await cam(X, 1.5, Z + 0.2, X, 0.85, Z - 4.4, 42);
      await ev(() => __step(1.5));
      await shot('jeans');
      await ev(() => {
        for (const n of __game.npcs.list) void n.walkTo(n.position.x + 3, n.position.z + 9);
        __step(1, false);
      });
      await cam(X + 1, 1.2, Z + 2.6, X + 1, 0.8, Z - 2.5, 40);
      await strip('jeans', 6, 1 / 6, 960, 540, 2);
    },
    async cloth() {
      // the hard cases of cloth: scarf edges, a skirt on the ground, a shawl over a bent back
      await clear();
      await put(
        [
          ['woman_a', 1],
          ['woman_b', 1],
          ['woman_a', 103],
        ].map(([m, look], k) => ({ model: m, x: X + (k - 1) * 0.62, z: Z - 3, yaw: [0, 0.5, -0.5][k], id: 's' + k, look, name: 'Villager' })),
      );
      await cam(X, 1.35, Z - 1.1, X, 1.22, Z - 3, 40);
      await ev(() => __step(1.5));
      await shot('cloth_scarf');
      const L = [
        ['woman_a', 1, 'sit_ground', 0],
        ['woman_b', 0, 'sit_ground', 0.9],
        ['woman_a', 103, 'squat', 0.3],
        ['man_b', 4, 'squat', 1.5],
        ['man_a', 3, 'squat', 2.6],
        ['man_a', 0, 'sit_ground', 2.2],
      ];
      await clear();
      await put(L.map(([m, look, , yaw], k) => ({ model: m, x: X + (k - 2.5) * 1.05, z: Z - 5, yaw, id: 'l' + k, look, name: 'Villager' })));
      await ev((L) => L.forEach(([, , c], k) => __game.npcs.get('l' + k).play(c, { loop: true })), L);
      await cam(X, 1.15, Z - 0.9, X, 0.45, Z - 5, 42);
      await ev(() => __step(2));
      await shot('cloth_low');
      const S = [
        ['woman_a', 1, 'sit_ground', 1.6],
        ['woman_b', 0, 'sit_ground', 3.1],
        ['woman_b', 1, 'squat', 1.6],
        ['woman_a', 2, 'squat', 3.1],
        ['woman_b', 102, 'squat', 0],
      ];
      await clear();
      await put(S.map(([m, look, , yaw], k) => ({ model: m, x: X + (k - 2) * 1.05, z: Z - 5, yaw, id: 'r' + k, look, name: 'Villager' })));
      await ev((L) => L.forEach(([, , c], k) => __game.npcs.get('r' + k).play(c, { loop: true })), S);
      await cam(X, 1.05, Z - 1.4, X, 0.4, Z - 5, 42);
      await ev(() => __step(2));
      await shot('cloth_round');
    },
    async lowthings() {
      // people walk round firewood and benches, and still climb a step
      const r = await ev(
        async ([X, Z]) => {
          const g = __game,
            W = g.physics.world,
            out = [];
          const { RAPIER, G, groups } = await import('/src/core/physics.ts');
          const made = [];
          const box = (hx, hy, hz) => {
            const y = g.world.floorAt(X, Z),
              c = W.createCollider(
                RAPIER.ColliderDesc.cuboid(hx, hy + 0.2, hz)
                  .setTranslation(X, y + hy - 0.2, Z)
                  .setCollisionGroups(groups(G.STATIC, 0xffff)),
              );
            made.push(c);
            return c;
          };
          for (const [name, hx, hy, hz, floor] of [
            ['woodpile', 0.95, 0.35, 0.5],
            ['bench', 0.6, 0.225, 0.16],
            ['benchout', 0.9, 0.23, 0.2],
            ['step 0.35', 1.5, 0.175, 1.2, true],
            ['step 0.45', 1.5, 0.225, 1.2, true],
          ]) {
            const c = box(hx, hy, hz),
              y0 = g.world.floorAt(X, Z),
              f = floor ? (x, z) => (Math.abs(x - X) < hx && Math.abs(z - Z) < hz ? y0 + 2 * hy : null) : null;
            if (f) g.world.floors.push(f);
            g.physics.world.step();
            for (const o of [0, 0.3, 0.7]) {
              for (const n of [...g.npcs.list]) n.remove();
              const n = g.npcs.spawn({ model: 'man_a', x: X + o * hx, z: Z - 3.5, yaw: 0, id: 'low', look: 0 });
              for (let i = 0; i < 200 && !n.rig; i++) await new Promise((k) => setTimeout(k, 50));
              __step(0.3, false);
              let ok = null;
              void n.walkTo(X + o * hx, Z + 3.5).then((v) => {
                ok = v;
              });
              let inside = 0,
                up = 0,
                t = 0;
              for (; t < 14 && ok === null; t += 1 / 30) {
                __step(1 / 30, false);
                await Promise.resolve();
                const p = n.position;
                if (Math.abs(p.x - X) < hx + 0.05 && Math.abs(p.z - Z) < hz + 0.05) inside++;
                up = Math.max(up, p.y - y0);
              }
              out.push(`${name} ${o}: ${ok === true ? 'arrived' : 'NOT arrived'} ${t.toFixed(1)} s, inside ${(inside / 30).toFixed(2)} s, up ${up.toFixed(2)}`);
            }
            W.removeCollider(c, false);
            if (f) g.world.floors.splice(g.world.floors.indexOf(f), 1);
          }
          return out;
        },
        [X, Z],
      );
      console.log(r.join('\n'));
    },
    async sleeves() {
      // jackets over shirts in motion: run it with SEASON=winter
      const L = [
        ['man_a', 2],
        ['man_a', 100],
        ['man_b', 2],
        ['man_c', 1],
        ['man_c', 4],
        ['boy', 1],
      ];
      const go = async (c) => {
        await clear();
        await put(L.map(([m, look], k) => ({ model: m, x: X + (k - 2.5) * 0.9, z: Z - 4.2, yaw: 0.5 * ((k % 3) - 1), id: 'v' + k, look, name: 'Villager' })));
        await ev(
          ([n, c]) => {
            for (let k = 0; k < n; k++) __game.npcs.get('v' + k).play(c, { loop: true });
          },
          [L.length, c],
        );
        await cam(X, 1.35, Z - 0.6, X, 1.0, Z - 4.2, 48);
        await ev(() => __step(1.7));
        await shot('sleeves_' + c);
      };
      for (const c of ['talk_b', 'walk', 'carry_idle', 'work_dig']) await go(c);
    },
    async lap() {
      // women cross-legged on the ground, from the front, the side and behind
      await clear();
      const L = [
        ['woman_a', 0, 0],
        ['woman_a', 1, 0.8],
        ['woman_b', 0, 1.6],
        ['woman_b', 1, 2.4],
        ['woman_a', 3, 3.14],
        ['woman_b', 2, -0.6],
      ];
      await put(
        L.map(([m, look, yaw], k) => ({ model: m, x: X + ((k % 3) - 1) * 1.35, z: Z - 4 - 1.5 * Math.floor(k / 3), yaw, id: 'l' + k, look, name: 'Villager' })),
      );
      await ev((n) => {
        for (let k = 0; k < n; k++) __game.npcs.get('l' + k).play('sit_ground', { loop: true });
      }, L.length);
      await cam(X, 1.7, Z - 0.9, X, 0.3, Z - 4.6, 44);
      await ev(() => __step(4));
      await shot('lap');
    },
    async squat() {
      // a long dress in a squat, from all sides
      const L = [0, 1, 2, 3, 4, 5].map((k) => [['woman_a', 'woman_b'][k % 2], [1, 0, 2, 1, 101, 102][k], k * 1.047]);
      await clear();
      await put(
        L.map(([m, look, yaw], k) => ({ model: m, x: X + ((k % 3) - 1) * 1.15, z: Z - 3.2 - (k > 2 ? 1.5 : 0), yaw, id: 'q' + k, look, name: 'Villager' })),
      );
      await ev((n) => {
        for (let k = 0; k < n; k++) __game.npcs.get('q' + k).play('squat', { loop: true });
      }, L.length);
      await cam(X, 1.75, Z - 0.2, X, 0.35, Z - 3.8, 44);
      await ev(() => __step(4));
      await shot('squat');
    },
    async slide() {
      // how far a foot on the ground moves, by speed
      const r = await ev(async () => {
        const o = {};
        for (const m of ['man_a', 'elder_man', 'woman_a', 'boy']) {
          for (const n of [...__game.npcs.list]) n.remove();
          const n = __game.npcs.spawn({ model: m, x: 300, z: 290, yaw: 0, id: 's' });
          while (!n.rig) await new Promise((k) => setTimeout(k, 50));
          void n.walkTo(300, 330);
          __step(2, false);
          const V = new THREE.Vector3(),
            last = [null, null],
            s = [];
          for (let i = 0; i < 240; i++) {
            __step(1 / 60, false);
            for (const k of [0, 1]) {
              n.rig.bone(k ? 'R_Foot' : 'L_Foot', V);
              const y = V.y - n.position.y;
              if (last[k] && y < 0.125 * n.root.scale.y && last[k].y < 0.125) s.push(Math.hypot(V.x - last[k].x, V.z - last[k].z) * 60);
              last[k] = { x: V.x, z: V.z, y };
            }
          }
          s.sort((a, b) => a - b);
          o[m] = {
            speed: +n.speed?.toFixed?.(2),
            n: s.length,
            median: +(s[s.length >> 1] ?? -1).toFixed(2),
            p90: +(s[Math.floor(s.length * 0.9)] ?? -1).toFixed(2),
          };
        }
        return o;
      });
      console.log('foot slide m/s', JSON.stringify(r));
    },
  };
  for (const [n, f] of Object.entries(scenes))
    if (!want || want.split(',').includes(n)) {
      const t = Date.now();
      console.log('--', n);
      await f();
      console.log(n, ((Date.now() - t) / 1000).toFixed(0), 's');
    }
} finally {
  await b.close();
}
process.exit(bad ? 1 : 0);
