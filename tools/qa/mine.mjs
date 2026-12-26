// The player's own music on the radio: a folder of small tagged songs in every format, chosen, shuffled, skipped, paused, remembered and forgotten. Usage: node tools/qa/mine.mjs [first|again|asleep]   (needs URL_BASE=http://localhost:PORT of a running server, and ffmpeg)
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch } from './browser.mjs';
process.env.BLIND ??= '1';
let bad = 0;
const ok = (c, n, v = '') => {
  console.log(c ? 'PASS' : 'FAIL', n, v);
  if (!c) bad++;
};
const dir = mkdtempSync(join(tmpdir(), 'mine-')),
  songs = join(dir, 'Songs');
mkdirSync(join(songs, 'more'), { recursive: true });
const make = (file, hz, title, vol = 1) =>
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    `sine=${hz}:duration=40`,
    '-af',
    `volume=${vol}`,
    ...(title ? ['-metadata', `title=${title}`, '-metadata', 'artist=Tester'] : ['-map_metadata', '-1']),
    join(songs, file),
  ]);
make('a.mp3', 300, 'Song mp3', 6);
make('b.m4a', 350, 'Song m4a');
make('c.ogg', 400, 'Song ogg');
make('more/d.flac', 450, 'آهنگ flac');
make('more/07 - No_tag here.wav', 500, '', 0.3);
writeFileSync(join(songs, 'broken.mp3'), 'no music');
writeFileSync(join(songs, 'cover.jpg'), 'x');
const want = ['Song mp3 · Tester', 'Song m4a · Tester', 'Song ogg · Tester', 'آهنگ flac · Tester', 'No tag here'];
const files = readdirSync(songs, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => {
    const full = join(f.parentPath ?? f.path, f.name);
    return [full.slice(songs.length + 1), readFileSync(full).toString('base64')];
  });
const b = await launch(['--autoplay-policy=user-gesture-required']),
  sent = [],
  URL0 = process.env.URL_BASE ?? 'http://localhost:5199';
const stub = () => {
  window.showDirectoryPicker = async () => {
    window.__asked = (window.__asked ?? 0) + 1;
    return (await navigator.storage.getDirectory()).getDirectoryHandle(window.__empty ? 'Empty' : 'Songs', { create: true });
  };
  if (localStorage.getItem('sleepy')) {
    FileSystemHandle.prototype.queryPermission = async () => 'prompt';
    FileSystemHandle.prototype.requestPermission = async () => {
      window.__woken = true;
      return 'granted';
    };
  }
};
/** Puts the songs into this browser's private folder and, for a visit that is not the first, the folder's handle where the game keeps it. */
const fill = async ([files, known]) => {
  const root = await navigator.storage.getDirectory();
  await root.getDirectoryHandle('Empty', { create: true });
  const top = await root.getDirectoryHandle('Songs', { create: true });
  for (const [n, d] of files) {
    const at = n.split('/'),
      name = at.pop();
    let h = top;
    for (const a of at) h = await h.getDirectoryHandle(a, { create: true });
    const w = await (await h.getFileHandle(name, { create: true })).createWritable();
    await w.write(Uint8Array.from(atob(d), (c) => c.charCodeAt(0)));
    await w.close();
  }
  if (known) {
    localStorage.setItem('bamyan.radio', 'mine');
    if (known === 'asleep') localStorage.setItem('sleepy', '1');
    await new Promise((yes, no) => {
      const o = indexedDB.open('bamyan-music', 1);
      o.onupgradeneeded = () => o.result.createObjectStore('folder');
      o.onerror = no;
      o.onsuccess = () => {
        const t = o.result.transaction('folder', 'readwrite');
        t.objectStore('folder').put(top, 'dir');
        t.oncomplete = () => {
          o.result.close();
          yes();
        };
      };
    });
  }
};
/** One visit in a browser of its own, in the driver's seat. */
const open = async (known) => {
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  await p.addInitScript(stub);
  p.on('pageerror', (e) => ok(false, 'page error', e.message));
  p.on('request', (r) => {
    const u = decodeURIComponent(r.url());
    if (!u.startsWith('blob:') && (r.method() !== 'GET' || /Songs|No_tag|broken\.mp3/.test(u))) sent.push(`${r.method()} ${u}`);
  });
  await p.routeWebSocket(/.*/, () => {});
  await p.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: '<p>' }));
  await p.goto(`${URL0}/blank`);
  await p.evaluate(fill, [files, known]);
  await p.goto(`${URL0}/?qa&mission=free&notraffic&quality=low&t=12&off=nature,npcs,heritage`);
  await p.waitForFunction('window.__ready && window.__audio', null, { timeout: 200000 });
  await p.evaluate(() => {
    const r = window.__audio.radio,
      real = r.g.ui.toast.bind(r.g.ui),
      g = window.__game,
      d = g.world.nearestRoad(1500, -330, 200, 8),
      q = d.road.p,
      k = d.k;
    window.__told = [];
    r.g.ui.toast = (...x) => {
      window.__told.push(x.map((y) => (Array.isArray(y) ? y.join(' / ') : y)).join(' | '));
      real(...x);
    };
    const v = g.vehicles.spawn('corolla', { x: q[k], z: q[k + 2], yaw: 0, id: 'radio' });
    g.player.teleport(q[k], q[k + 2], 0);
    g.vehicles.enter(v);
  });
  await p.waitForTimeout(3000);
  return p;
};
const key = async (p, k) => {
  await p.keyboard.down(k);
  await p.waitForTimeout(250);
  await p.keyboard.up(k);
  await p.waitForTimeout(2200);
};
const st = (p) =>
  p.evaluate(() => {
    const r = window.__audio.radio,
      m = r.mine;
    return {
      state: m.state,
      now: m.now,
      count: m.count,
      playing: m.playing,
      at: m.el.currentTime,
      tuned: r.tuned?.id ?? r.tuned,
      aside: r.aside,
      told: window.__told.at(-1) ?? '',
      asked: window.__asked ?? 0,
    };
  });
const till = (p, f, ms = 8000) =>
  p.waitForFunction(f, null, { timeout: ms }).then(
    () => true,
    () => false,
  );
const kept = (p) =>
  p.evaluate(
    () =>
      new Promise((r) => {
        const o = indexedDB.open('bamyan-music', 1);
        o.onsuccess = () => {
          const q = o.result.transaction('folder').objectStore('folder').get('dir');
          q.onsuccess = () => {
            o.result.close();
            r(q.result?.name);
          };
        };
      }),
  );
const toMine = (p) =>
  p.evaluate(() => {
    const r = window.__audio.radio;
    r.off();
    r.last = 'mine';
  });

const first = async () => {
  const p = await open();
  let s;
  const n = await p.evaluate(() => window.__audio.radio.dial.length),
    line = [];
  await p.evaluate(() => {
    setTimeout(async () => {
      window.__cold = await window.__audio.radio.choose();
    }, 7000);
  });
  await p.waitForTimeout(9000);
  s = await st(p);
  ok((await p.evaluate(() => window.__cold)) === 'click' && !s.asked, 'without a click or key the browser is not asked', s.told);
  await p.mouse.click(320, 180);
  for (let i = 0; i < n + 2; i++) {
    await key(p, 'n');
    line.push((await st(p)).tuned);
  }
  ok(line[n] === 'mine' && line[n + 1] === null && new Set(line).size === n + 2, 'my music is the last place on the dial, then off', line.join(' '));
  const hint = await p.evaluate(() => window.__told.at(-2));
  ok(/Press Z/.test(hint), 'it says which button chooses the folder', hint);
  await p.evaluate(() => {
    window.__empty = true;
  });
  await toMine(p);
  await key(p, 'n');
  await key(p, 'z');
  s = await st(p);
  ok(s.asked === 1 && s.state === 'none' && /No songs/.test(s.told), 'an empty folder says so', s.told);
  await p.evaluate(() => {
    window.__empty = false;
  });
  await key(p, 'z');
  await till(p, () => window.__audio.radio.mine.playing && window.__told.at(-1).includes('My music'));
  s = await st(p);
  ok(
    s.asked === 2 && s.state === 'ready' && s.count > 4 && s.playing && s.aside,
    'Z chooses the folder and it plays, the score is silent',
    `${s.count} files, ${s.now}`,
  );
  ok((await kept(p)) === 'Songs', 'the browser keeps the folder for the next time');
  const heard = [],
    lev = {};
  for (let i = 0; i < 14; i++) {
    await till(p, () => {
      const m = window.__audio.radio.mine;
      return m.playing && m.el.currentTime > 0.3 && window.__told.at(-1).startsWith(m.now);
    });
    s = await st(p);
    if (s.playing && s.at > 0) heard.push(s.now);
    if (!(s.now in lev)) {
      await p.waitForTimeout(4000);
      lev[s.now] = await p.evaluate(() => {
        const m = window.__audio.radio.mine;
        return Math.round((m.loud + 20 * Math.log10(m.gain.gain.value + 1e-9)) * 10) / 10;
      });
    }
    await key(p, 'z');
  }
  for (const w of want) ok(heard.includes(w), `plays: ${w}`, `${lev[w]} dB`);
  ok(
    heard.every((h, i) => !i || h !== heard[i - 1]),
    'never the same song twice in a row',
    heard.map((h) => want.indexOf(h)).join(''),
  );
  ok(!heard.includes('broken'), 'a broken file is skipped');
  await till(p, () => window.__audio.radio.mine.playing);
  await p.evaluate(() => window.__game.emit('game:pause', { on: true }));
  await p.waitForTimeout(500);
  const h1 = await st(p);
  await p.waitForTimeout(1500);
  const h2 = await st(p);
  await p.evaluate(() => window.__game.emit('game:pause', { on: false }));
  ok(
    !h2.playing && h1.at === h2.at && (await till(p, () => window.__audio.radio.mine.playing)) && (await st(p)).now === h1.now,
    'stands still in a pause and goes on afterwards',
    h1.now,
  );
  await p.evaluate(() => {
    const e = window.__audio.radio.mine.el;
    e.currentTime = 39;
  });
  ok(
    await p
      .waitForFunction(
        (w) => {
          const m = window.__audio.radio.mine;
          return m.now !== w && m.playing && m.el.currentTime > 0.3;
        },
        h1.now,
        { timeout: 9000 },
      )
      .then(
        () => true,
        () => false,
      ),
    'after a song comes the next',
    (await st(p)).now,
  );
  const occ = await p.evaluate(async () => {
    const g = window.__game,
      was = g.town,
      r = window.__audio.radio;
    g.town = { state: 'occupied' };
    await new Promise((f) => setTimeout(f, 1500));
    const a = r.mine.playing;
    r.press();
    await new Promise((f) => setTimeout(f, 800));
    const b = r.mine.playing;
    g.town = was;
    return [a, b];
  });
  ok(!occ[0] && !occ[1], 'silent while the Dark Army holds the town', occ.join(' '));
  await toMine(p);
  await key(p, 'n');
  await till(p, () => window.__audio.radio.mine.playing);
  await p.evaluate(() => window.__game.vehicles.exit());
  await p.waitForTimeout(2500);
  s = await st(p);
  ok(!s.playing && !s.aside, 'getting out switches it off');
  await p.close();
};
const again = async () => {
  const p = await open('known');
  await p.mouse.click(320, 180);
  let s = await st(p);
  ok(s.state === 'ready' && s.count > 4, 'the next time the folder is still there');
  await key(p, 'n');
  await till(p, () => window.__audio.radio.mine.playing);
  s = await st(p);
  ok(s.playing && s.tuned === 'mine' && !s.asked, 'one press of N plays it, nothing is asked', s.now);
  await p.close();
};
const asleep = async () => {
  const p = await open('asleep');
  let s = await st(p);
  ok(s.state === 'asleep' && !s.count, 'a browser that asks again: the folder is known but closed');
  await key(p, 'n');
  await till(p, () => window.__audio.radio.mine.playing);
  s = await st(p);
  ok(s.playing && !s.asked && (await p.evaluate(() => window.__woken)), 'one press brings it back', s.now);
  await p.evaluate(() => {
    window.__game.audio.mine.forget();
    delete window.showDirectoryPicker;
  });
  s = await st(p);
  await p.waitForTimeout(500);
  ok(s.state === 'none' && !s.playing && !(await kept(p)), 'taken off the radio, and not kept');
  const pick = p.waitForEvent('filechooser', { timeout: 15000 });
  await key(p, 'z');
  await (await pick).setFiles(songs);
  await till(p, () => window.__audio.radio.mine.playing);
  s = await st(p);
  ok(s.playing && s.count > 4, 'a browser without folder access: chosen in the file dialog', s.now);
  await p.close();
};
const parts = { first, again, asleep };
for (const k of process.argv[2] ? [process.argv[2]] : Object.keys(parts)) await parts[k]();
ok(!sent.length, 'nothing was sent anywhere', sent.join(', '));
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
await b.close();
rmSync(dir, { recursive: true });
process.exit(bad ? 1 : 0);
