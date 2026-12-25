// Shared by every QA script: at most 2 browsers and 2 heavy jobs on this machine at a time, first come first served.
import { chromium } from 'playwright-core'; import { cpus, homedir, tmpdir } from 'os'; import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
export const ROOT = path.join(tmpdir(), 'bamyan-qa'); const SLOTS = { browser: 2, heavy: 2 }; // one browser with the game takes 6 to 7 GB
// Quiet time for speed measurements: locks/quiet holds the end time in ms. Others wait; the measuring script runs with QUIET_OK=1 and goes ahead of the queue.
// One marker for everybody on this computer: while /tmp/bamyan-measuring exists, somebody measures speed and nothing heavy starts.
const MARK = '/tmp/bamyan-measuring', marked = () => { try { const pid = +(fs.readFileSync(MARK, 'utf8').match(/pid (\d+)/)?.[1] ?? 0); return !pid || alive(pid); } catch { return false; } };
/** Part of the processor that is in use, 0 to 1, over one second: map builds and the like take no slot, but they spoil a speed measurement all the same. */
export async function load() { const sum = () => cpus().reduce((a, c) => { for (const [k, v] of Object.entries(c.times)) { a.all += v; if (k === 'idle') a.idle += v; } return a; }, { all: 0, idle: 0 }), a = sum(); await new Promise((r) => setTimeout(r, 1000)); const b = sum(); return 1 - (b.idle - a.idle) / Math.max(1, b.all - a.all); }
/** Puts the marker up, so that nothing new starts, then waits until the browsers and heavy jobs that still run have ended and the processor is nearly idle. Returns the way to end it. After 5 minutes without quiet it gives up, or everybody else would wait with it. */
export async function alone(title, most = +(process.env.QA_MOST ?? 0.13)) {
  const till = Date.now() + 300000, late = () => { if (Date.now() > till) { console.log('GAVE UP: no quiet within 5 minutes, nothing was measured'); process.exit(1); } };
  const busy = () => { try { return fs.readdirSync(ROOT).some((f) => { if (!/^(browser|heavy)\d$/.test(f)) return false; const pid = +fs.readFileSync(path.join(ROOT, f), 'utf8'); return pid !== process.pid && alive(pid); }); } catch { return false; } };
  const turn = process.env.QA_TURN; let mine = false; try { mine = !!turn && fs.readFileSync(MARK, 'utf8').includes(`pid ${turn})`); } catch { /* no marker */ } if (mine) { while ((await load()) >= most) late(); return () => {}; } /* several measurements in one turn: the script that started this one holds the marker */
  for (let told = false; ; late()) { if (!marked()) { fs.rmSync(MARK, { force: true }); try { fs.writeFileSync(MARK, `${title} (pid ${process.pid})\n`, { flag: 'wx' }); break; } catch { /* somebody was faster */ } } if (!told) { console.log('waiting: another measurement runs'); told = true; } await new Promise((r) => setTimeout(r, 300)); }
  const end = () => { try { if (fs.readFileSync(MARK, 'utf8').includes(`pid ${process.pid})`)) fs.unlinkSync(MARK); } catch { /* gone already */ } }; process.on('exit', end); for (const s of ['SIGINT', 'SIGTERM']) process.once(s, () => process.exit(1));
  for (let told = false; busy() || (await load()) >= most; late()) { if (!told) { console.log('waiting: other heavy jobs come to their end'); told = true; } await new Promise((r) => setTimeout(r, 300)); }
  return end;
}
const quiet = () => { if (process.env.QUIET_OK) return false; if (marked()) return true; try { return +fs.readFileSync(ROOT + '/quiet', 'utf8') > Date.now(); } catch { return false; } };
// Memory guard: macOS says 1 = fine, 2 = tight, 4 = critical. When tight, nothing new starts while another job of ours runs.
const tight = () => { try { return +execFileSync('/usr/sbin/sysctl', ['-n', 'kern.memorystatus_vm_pressure_level'], { stdio: ['ignore', 'pipe', 'ignore'] }) > 1 && fs.readdirSync(ROOT).some((f) => /^(browser|heavy)\d$/.test(f)); } catch { return false; } };
function alive(pid) { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } }
export async function slot(kind = 'browser', maxWaitMs = 1800000) {
  fs.mkdirSync(ROOT + '/wait', { recursive: true }); let t0 = Date.now(); let told = false; const mine = `${kind}-${t0}-${process.pid}`, tk = path.join(ROOT, 'wait', mine); fs.writeFileSync(tk, ''); const leave = () => { try { fs.unlinkSync(tk); } catch {} }; process.on('exit', leave);
  const turn = () => { const q = fs.readdirSync(ROOT + '/wait').filter((f) => f.startsWith(kind + '-') && (alive(+f.split('-')[2]) || (fs.rmSync(path.join(ROOT, 'wait', f), { force: true }), false))).sort(); return q.indexOf(mine) < SLOTS[kind]; };
  for (;;) {
    if (quiet()) { if (!told) { console.log('waiting: quiet time for speed measurements'); told = true; } await new Promise((r) => setTimeout(r, 1000)); t0 += 1000; continue; }
    if (process.env.QUIET_OK || (turn() && !tight())) for (let i = 0; i < SLOTS[kind]; i++) { const f = path.join(ROOT, `${kind}${i}`);
      try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); leave(); const free = () => { try { if (fs.readFileSync(f, 'utf8') === String(process.pid)) fs.unlinkSync(f); } catch {} }; process.on('exit', free); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { free(); process.exit(1); }); return free; }
      catch { try { const pid = +fs.readFileSync(f, 'utf8'); if (pid && !alive(pid)) fs.unlinkSync(f); } catch {} } }
    if (Date.now() - t0 > maxWaitMs) throw new Error(`no free ${kind} slot after ${maxWaitMs / 1000} s`); if (!told) { console.log(`waiting for a free ${kind} slot`); told = true; } await new Promise((r) => setTimeout(r, 500 + Math.random() * 500));
  }
}
// CHROME_PATH names another Chrome. Without a graphics chip (cloud machines) the game loads, but at about 1 picture a second: good for screenshots, too slow to play missions.
const MAC = process.platform === 'darwin', CLOUD = '/opt/pw-browsers/chromium', CHROME = process.env.CHROME_PATH ?? (fs.existsSync(CLOUD) ? CLOUD : MAC ? homedir() + '/Library/Caches/ms-playwright/chromium-1234/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing' : '/usr/bin/google-chrome');
/** BLIND=1: the game runs at full speed without drawing, so that missions can be played without a graphics chip. `await __look()` draws one picture. Proves the rules of a mission, never its looks or its speed. */
const BLINDFOLD = () => { let game; Object.defineProperty(window, '__game', { configurable: true, get: () => game, set: (g) => { game = g; const e = g.engine, draw = e.render.bind(e); let want = []; /* no picture, so nothing to prepare for one: without a graphics chip that took over a minute */ if (e.gate) e.gate.first = async () => {}; e.render = (dt) => { if (want.length) { draw(dt); draw(0); want.splice(0).forEach((f) => f()); } }; const pic = e.picture?.bind(e); /* old photographs are drawn all the same */ e.picture = () => { const no = e.render; e.render = draw; try { draw(0); return pic(); } finally { e.render = no; } }; window.__look = () => new Promise((f) => want.push(f)); } }); };
/** DARK=1 with BLIND=1: photographs are not handed to the graphics part at all, which on a processor is half of the loading time (38 s instead of 63). Only for runs that take no pictures. */
const DARKNESS = () => { const P = WebGL2RenderingContext.prototype, get = P.getExtension, names = P.getSupportedExtensions, bptc = (n) => /bptc/i.test(n); P.getExtension = function (n) { return bptc(n) ? null : get.call(this, n); }; P.getSupportedExtensions = function () { return names.call(this)?.filter((n) => !bptc(n)) ?? null; }; P.generateMipmap = () => {};
  for (const n of ['texSubImage2D', 'texImage2D']) { const f = P[n]; P[n] = function (...a) { if (!a.some((x) => x instanceof ImageBitmap || x instanceof HTMLImageElement || x instanceof HTMLCanvasElement)) f.apply(this, a); }; } };
/** FAST=4 with BLIND=1: four game frames at a time, one after the other without waiting for the screen, all of exactly 1/60 s. Page timers and clocks run along, so the rules stay the same; only the waiting gets shorter. */
const HURRY = (k) => { const wait = setTimeout.bind(window), t0 = performance.now(); let t = t0, q = [], n = 0; performance.now = () => t; window.requestAnimationFrame = (f) => { q.push(f); return ++n; }; window.__speed = k; /* a script may change it */ window.setTimeout = (f, ms = 0, ...a) => wait(f, ms / Math.max(1, window.__speed), ...a); const go = () => { const end = Date.now() + 60; for (let i = 0; i < window.__speed && Date.now() < end; i++) { t += 1000 / 60; for (const f of q.splice(0)) try { f(t); } catch (e) { console.error(e); } } wait(go, Math.max(1, end - 44 - Date.now())); }; wait(go, 0); };
/** LEAD=latif: he leads every mission of Sangar that lets him, and every test that starts no mission. Lines in which the leader talks to himself by name are reported as errors. */
const LEADER = (h) => {
  const K = 'bamyan.sangar', N = { jan: 'Jan Mohsen', latif: 'Latif', roya: 'Roya', ali: 'Ali' }[h]; let s = {}; try { s = JSON.parse(localStorage.getItem(K) ?? '{}'); } catch { /* a broken save is the test */ return; } localStorage.setItem(K, JSON.stringify({ v: 2, ...s, hero: h }));
  const begin = async () => {
    const g = window.__game, U = g.ui, L = g.missions?.lead?.lead ? g.missions.lead : null; if (!g.missions?.active) await (L ? L.lead(h) : g.player.become(h)); if (!L) return;
    const say = U.say.bind(U), en = (q) => (typeof q === 'string' ? q : q[0]).replaceAll('{hero}', g.missions.hero[0]); U.say = (who, text, ...r) => { if (g.missions.run?.data.hero === h && en(who) === N && en(text).includes(N.split(' ')[0])) console.error(`the leader speaks to himself: ${en(who)}: ${en(text)}`); return say(who, text, ...r); };
  };
  /* the game counts as loaded once he is there */ let ready = window.__ready, going = false; Object.defineProperty(window, '__ready', { configurable: true, get: () => ready, set: (v) => { if (!v) ready = v; else if (!going) { going = true; void begin().finally(() => (ready = v)); } } });
};
export async function launch(args = [], more = {}) {
  const free = await slot('browser'); const b = await chromium.launch({ headless: true, timeout: 45000, executablePath: CHROME, args: [...(MAC ? ['--use-angle=metal', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist', '--mute-audio', ...(process.env.BLIND ? ['--disable-accelerated-2d-canvas'] : []) /* else the little map fills the queue of the graphics part, and the game stands still for a minute */, ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []), '--autoplay-policy=no-user-gesture-required', ...args], ...more }).catch((e) => { free(); throw e; });
  // A hung run must not keep its slot: closed after 8 minutes (LONG=<minutes> for the whole story).
  const end = setTimeout(() => { console.log('STOPPED: over the time limit, result not complete'); process.exitCode = 1; b.close().catch(() => {}); }, (+process.env.LONG || 8) * 60000); end.unref();
  if (process.env.LEAD) { const np = b.newPage.bind(b); b.newPage = async (o) => { const p = await np(o); await p.addInitScript(LEADER, process.env.LEAD); return p; }; }
  const dark = process.env.DARK && !process.env.SHOTS; if (process.env.BLIND) { const nc = b.newContext.bind(b); b.newContext = async (o) => { const c = await nc(o); await c.addInitScript(BLINDFOLD); if (dark) await c.addInitScript(DARKNESS); return c; }; const np = b.newPage.bind(b); b.newPage = async (o) => { const p = await np(o); await p.addInitScript(BLINDFOLD); if (dark) await p.addInitScript(DARKNESS); if (+process.env.FAST > 1) await p.addInitScript(HURRY, +process.env.FAST); return p; }; }
  b.on('disconnected', () => { clearTimeout(end); free(); }); return b;
}
