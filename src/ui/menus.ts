import * as THREE from 'three';
import type { Game, Settings } from '../core/types';
import { C, canvas, rug, teeth, weave } from './kilim';
import { arrow, badge, glyph, line, type View } from './mapdraw';
import { at, calm, el, type Hud, PLACES } from './index';
import { creditLines } from './credits';
import { book, lifeOf, type Tab } from './book';
type Sheet = 'settings' | 'controls' | 'credits' | null;
const KEYS: [string, [string[], string][]][] = [
  ['On foot', [[['W', 'A', 'S', 'D'], 'Walk'], [['Shift'], 'Run'], [['Space'], 'Jump'], [['C'], 'Crouch and walk quietly'], [['Left click'], 'Punch'], [['Right click'], 'Heavy punch'], [['Q'], 'Guard, or dodge while moving'], [['E'], 'Talk, take, use'], [['F'], 'Get in or out of a vehicle']]],
  ['Driving', [[['W', 'S'], 'Accelerate, brake and reverse'], [['A', 'D'], 'Steer'], [['Space'], 'Handbrake'], [['H'], 'Horn'], [['R'], 'Put a stuck vehicle back on its wheels'], [['X'], 'Look back'], [['T'], 'Taxi work, in any car']]],
  ['Anywhere', [[['Mouse'], 'Look around'], [['V'], 'Change the view'], [['P'], 'Raise or lower the camera'], [['M'], 'Map'], [['B'], 'Bag: food, drink and money'], [['J'], 'Journal: things to do'], [['Z'], 'Sit down and rest'], [['X'], 'Stop an activity'], [['Enter'], 'Next line of dialogue'], [['Esc'], 'Pause']]],
  ['Gamepad', [[['Left stick'], 'Walk, steer'], [['Right stick'], 'Look around'], [['RT', 'LT'], 'Accelerate, brake'], [['Y'], 'Talk, take, use'], [['X'], 'Get in or out'], [['A', 'B'], 'Jump or handbrake, crouch'], [['View', 'Menu'], 'Map, pause']]],
];
export class Menus {
  root: HTMLElement; mode: 'none' | 'title' | 'pause' | 'map' | 'credits' | 'book' = 'none'; private sheet: Sheet = null; private opener: HTMLElement | null = null; private padPrev = { u: false, d: false, l: false, r: false, a: false, b: false }; private view: View = { cx: 0, cz: 0, s: 0.25, w: 1, h: 1 }; private mapC: HTMLCanvasElement | null = null; private dirty = false; private fly = 0; private roll: { e: HTMLElement; y: number; h: number; done: () => void; fast: boolean } | null = null; private wanted = false; private keepRoute: [number, number][] = [];
  constructor(private g: Game, private hud: Hud) { this.root = el('div', '', hud.root); }
  get open() { return this.mode !== 'none' && this.mode !== 'credits'; }
  init() {
    const g = this.g;
    addEventListener('keydown', (e) => this.key(e), true); addEventListener('resize', () => { if (this.mode === 'title' || this.mode === 'pause') this.draw(); this.dirty = true; });
    document.addEventListener('pointerlockchange', () => { const on = document.pointerLockElement === g.input.el; if (on) this.wanted = true; else if (this.wanted) { this.wanted = false; if (g.started && this.mode === 'none') this.pause(); } });
    g.input.el.addEventListener('mousedown', () => { if (g.started && this.mode === 'none') g.input.lock(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && g.started && this.mode === 'none') this.pause(); });
    if (!g.q.has('qa') && !g.q.get('cam')) this.title();
  }
  title() { const g = this.g; this.mode = 'title'; g.audio.music('title'); if (!g.q.get('t')) { g.sky.set(14.8); g.sky.frozen = true; } g.input.unlock(); this.draw(); }
  pause() { if (this.mode !== 'none' || !this.g.started) return; this.mode = 'pause'; this.g.setPaused(true); this.g.input.unlock(); this.draw(); }
  close() { this.mode = 'none'; this.sheet = null; this.mapC = null; this.root.textContent = ''; this.g.setPaused(false); this.g.input.lock(); this.g.input.el.focus({ preventScroll: true }); this.g.input.flush(); }
  private begin(fresh: boolean) { const g = this.g; this.leaving = true; const go = async () => { await this.hud.fade(1, 0.7); this.mode = 'none'; this.root.textContent = ''; if (!g.q.get('t')) g.sky.frozen = false; g.input.el.focus({ preventScroll: true }); if (fresh) g.missions.newGame(); else g.missions.resume(); }; g.input.lock(); void go(); }

  private items(): { t: string; s?: string; f: () => void; off?: boolean; id: string }[] {
    const g = this.g, sh = (s: Sheet) => () => { this.sheet = this.sheet === s ? null : s; this.draw(s!); };
    if (this.mode === 'title') { const n = g.missions.list, d = n.filter((m) => m.done).length; const a = [{ id: 'new', t: 'New game', f: () => this.begin(true) }, { id: 'continue', t: 'Continue', s: g.missions.hasSave ? (d >= n.length ? 'The valley is yours to roam' : `Next: ${n[d]?.title}`) : undefined, off: !g.missions.hasSave, f: () => this.begin(false) }]; if (g.missions.hasSave) a.reverse(); return [...a, { id: 'settings', t: 'Settings', f: sh('settings') }, { id: 'controls', t: 'Controls', f: sh('controls') }, { id: 'credits', t: 'Credits', f: sh('credits') }]; }
    return [{ id: 'resume', t: 'Resume', f: () => this.close() }, { id: 'restart', t: 'Restart mission', off: !g.missions.active, f: () => { this.close(); g.missions.restart(); } }, { id: 'map', t: 'Map', f: () => { this.mode = 'none'; this.map(); } }, { id: 'settings', t: 'Settings', f: sh('settings') }, { id: 'controls', t: 'Controls', f: sh('controls') }, { id: 'quit', t: 'Quit to title', s: 'Progress is saved after each mission', f: () => { g.missions.save(); void this.hud.fade(1, 0.4).then(() => location.reload()); } }];
  }
  private draw(focus?: string) {
    const r = this.root; r.textContent = ''; const m = el('div', 'b-menu', r); const title = this.mode === 'title'; if (!title) el('div', 'b-dim', m); m.style.pointerEvents = 'auto';
    // The rug. Knot size is a whole number of device pixels so the weave stays crisp.
    const R = parseFloat(getComputedStyle(document.documentElement).fontSize), D = Math.min(2, devicePixelRatio || 1); const cols = title ? 72 : 58, k = Math.max(3, Math.round(((title ? 30.5 : 25) * R * D) / cols)); const rows = Math.floor((innerHeight * (title ? 0.93 : 0.86) * D) / k); const fr = Math.round(2.6 * R * D);
    const box = el('div', 'b-rug', m), c = canvas(cols * k, rows * k + fr); c.style.width = c.width / D + 'px'; c.style.height = c.height / D + 'px'; box.appendChild(c); const x = c.getContext('2d')!, pat = rug(cols, rows, title);
    const fringe = () => { for (let i = 0; i < cols; i += 2) { const X = (i + 0.5) * k, l = fr * (0.7 + 0.28 * Math.abs(Math.sin(i * 2.7))), b = Math.sin(i * 1.9) * k * 0.5; x.strokeStyle = i % 4 ? '#cdbb96' : '#e2d3b1'; x.lineWidth = k * 0.75; x.lineCap = 'round'; x.beginPath(); x.moveTo(X, rows * k); x.quadraticCurveTo(X + b, rows * k + l * 0.6, X - b * 0.4, rows * k + l); x.stroke(); } };
    if (title && !this.woven && !calm()) { this.woven = true; let y = 0; const step = () => { if (!c.isConnected) return; const n = Math.min(rows, y + Math.ceil(rows / 55)); weave(x, k, cols, y, n, pat); y = n; if (y < rows) requestAnimationFrame(step); else fringe(); }; step(); } else { weave(x, k, cols, 0, rows, pat); fringe(); }
    const inn = el('div', 'b-in', box), K = k / D; inn.style.cssText = `left:${9 * K}px;right:${9 * K}px;top:${(title ? 25 : 12) * K}px`;
    if (title) { const t = el('div', '', inn); t.style.cssText = 'display:flex;justify-content:space-between;align-items:baseline;padding:0 .1rem;margin-bottom:1.9rem'; el('div', 'b-title-fa', t, 'The Light of Salsal'); const f = el('div', 'b-title-fa fa', t, 'بامیان'); f.style.fontFamily = 'Kufi'; } else { const t = el('div', 'b-title-fa', inn, 'Paused'); t.style.cssText = 'font-size:2.1rem;margin:0 0 1.1rem .35rem'; }
    const list = el('div', 'b-items', inn); let first: HTMLElement | null = null; for (const i of this.items()) { const b = el('button', 'b-item', list, i.t); b.dataset.id = i.id; if (i.s) el('small', '', b, i.s); b.disabled = !!i.off; b.onclick = i.f; b.onpointerenter = () => { if (!i.off && !this.sheet) b.focus({ preventScroll: true }); }; if (!i.off && !first) first = b; if (i.id === focus) first = b; }
    if (this.sheet) { const s = el('div', 'b-sheet', m); s.style.left = `calc(5vw + ${c.width / D}px - 1px)`; m.insertBefore(s, box); if (this.sheet === 'settings') this.settings(s); else if (this.sheet === 'controls') this.controls(s); else { el('h2', '', s, 'Credits'); for (const [h, ps] of creditLines()) { el('h3', 'kufi', s, h).style.cssText = 'font-weight:500;font-size:1.3rem;color:#f2bd6b;margin:1.6rem 0 .4rem'; for (const p of ps) el('p', '', s, p).style.cssText = 'margin:.2rem 0;max-width:46rem'; } s.tabIndex = 0; } const f = s.querySelector<HTMLElement>('[aria-checked=true],input'); (f && focus !== 'credits' ? f : first)?.focus({ preventScroll: true }); } else first?.focus({ preventScroll: true });
  }
  private woven = false;
  private controls(s: HTMLElement) { el('h2', '', s, 'Controls'); const w = el('div', 'b-ctl', s); for (const [h, rows] of KEYS) { const d = el('section', '', w); el('h3', '', d, h); const l = el('dl', '', d); for (const [k, t] of rows) { const dt = el('dt', '', l); for (const q of k) el('span', 'b-key', dt, q); el('dd', '', l, t); } } }
  private settings(s: HTMLElement) {
    const g = this.g, S = g.settings; el('h2', '', s, 'Settings');
    const row = (t: string, sub?: string) => { const r = el('div', 'b-row', s), a = el('div', '', r, t); if (sub) el('small', '', a, sub); return r; };
    const seg = <T,>(t: string, opts: [string, T][], get: () => T, set: (v: T) => void, sub?: string) => { const w = el('div', 'b-seg', row(t, sub)); w.setAttribute('role', 'radiogroup'); w.setAttribute('aria-label', t); const bs = opts.map(([n, v]) => { const b = el('button', '', w, n); b.setAttribute('role', 'radio'); b.onclick = () => { set(v); g.saveSettings(); mark(); }; return b; }); const mark = () => opts.forEach(([, v], i) => bs[i].setAttribute('aria-checked', String(get() === v))); mark(); };
    const rng = (t: string, lo: number, hi: number, get: () => number, set: (v: number) => void) => { const i = el('input', '', row(t)); i.type = 'range'; i.min = String(lo); i.max = String(hi); i.step = '0.05'; i.setAttribute('aria-label', t); i.value = String(get()); const p = () => i.style.setProperty('--p', `${((+i.value - lo) / (hi - lo)) * 100}%`); p(); i.oninput = () => { set(+i.value); p(); g.saveSettings(); }; };
    seg<Settings['quality']>('Picture quality', [['Low', 'low'], ['Medium', 'medium'], ['High', 'high'], ['Ultra', 'ultra']], () => S.quality, (v) => g.engine.setQuality(v), 'Lower it if the game stutters'); rng('Mouse sensitivity', 0.2, 3, () => S.sens, (v) => (S.sens = v)); seg('Up and down', [['Normal', false], ['Inverted', true]], () => S.invertY, (v) => (S.invertY = v));
    rng('Overall volume', 0, 1, () => S.master, (v) => { S.master = v; g.audio.setVolume('master', v); }); rng('Music', 0, 1, () => S.music, (v) => { S.music = v; g.audio.setVolume('music', v); }); rng('Sounds', 0, 1, () => S.sfx, (v) => { S.sfx = v; g.audio.setVolume('sfx', v); }); seg('Dari subtitles', [['Show', true], ['Hide', false]], () => S.dari, (v) => (S.dari = v), 'Written under the English line');
  }

  map() {
    if (this.mode !== 'none' || !this.g.started) return; const g = this.g; this.mode = 'map'; g.setPaused(true); g.input.unlock(); const r = this.root; r.textContent = ''; const m = el('div', 'b-menu b-map', r), c = (this.mapC = el('canvas', '', m)); const p = g.player.position; this.keepRoute = this.hud.route; this.fit(); this.view.s = 0.42 * (innerHeight / 900); this.view.cx = p.x; this.view.cz = p.z;
    const side = el('div', 'b-side', m), D = Math.min(2, devicePixelRatio || 1), bc = el('canvas', '', side); const k = Math.max(3, Math.round((1.75 * this.R * D) / 6)), n = Math.ceil((innerHeight * D) / k); bc.width = 6 * k; bc.height = n * k; bc.style.height = innerHeight + 'px'; weave(bc.getContext('2d')!, k, 6, 0, n, (a, b) => (a === 5 ? 'walnut' : a === 0 ? 'ochre' : teeth(b, a - 1, 'madder', 'wool')));
    const h = el('div', '', side); el('h2', '', h, 'Bamyan valley'); el('div', 'fa', h, 'دره بامیان').style.cssText = 'text-align:left;font-size:1.25rem;margin-top:.3rem'; const ms = el('div', '', side); el('h3', '', ms, 'Story'); let first: HTMLButtonElement | null = null; const free = !g.missions.active;
    for (const q of g.missions.list) { const b = el('button', 'b-ms', ms); el('span', '', b, q.title); el('em', '', b, g.missions.active === q.id ? 'Playing' : q.done ? 'Play again' : q.open ? 'Next' : 'Later'); b.disabled = !q.open || g.missions.active === q.id; b.onclick = () => { if (q.done && free) { this.close(); g.missions.start(q.id); } else { this.hud.setWaypoint(q.x, q.z); this.view.cx = q.x; this.view.cz = q.z; this.dirty = true; } }; if (!b.disabled && !first) first = b; }
    const inf = el('div', '', side); el('div', '', inf, `${g.missions.money} afghani in your pocket`); el('div', '', inf, `${g.missions.sherds} of 12 pottery sherds found`); const le = el('div', '', side); el('h3', '', le, 'Key'); const lg = el('div', 'b-leg', le);
    const gl = (t: string, kind: string) => { const d = el('div', '', lg), q = el('canvas', '', d); q.width = q.height = 48; const x = q.getContext('2d')!; x.translate(24, 24); if (kind === 'you') arrow(x, 17); else glyph(x, kind, 17); d.append(t); }; const sw = (t: string, col: string) => { const d = el('div', '', lg); el('i', '', d).style.cssText = `background:${col};height:.55rem`; d.append(t); };
    gl('You', 'you'); gl('Goal', 'objective'); gl('Story', 'story'); gl('Rival', 'enemy'); gl('Your vehicle', 'vehicle'); gl('Waypoint', 'waypoint'); { const d = el('div', '', lg), q = el('canvas', '', d); q.width = q.height = 48; const x = q.getContext('2d')!; x.translate(24, 24); badge(x, 'ball', 21); d.append('Things to do'); } sw('River', '#2c5f96'); sw('Fields', '#8ea060'); sw('Route', '#b8301f'); sw('Mosque', '#2f8f84'); el('div', 'b-tip', side, 'Click to set a waypoint, right-click to clear it. Drag to move, scroll to zoom. M closes the map.');
    let drag: { x: number; y: number; moved: boolean } | null = null; const sc = () => c.width / c.clientWidth;
    c.onpointerdown = (e) => { drag = { x: e.clientX, y: e.clientY, moved: false }; c.setPointerCapture(e.pointerId); }; c.onpointermove = (e) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.moved && Math.hypot(dx, dy) < 5) return; drag.moved = true; drag.x = e.clientX; drag.y = e.clientY; this.pan((-dx * sc()) / this.view.s, (-dy * sc()) / this.view.s); };
    c.onpointerup = (e) => { if (drag && !drag.moved) { if (e.button === 2) this.point(null); else { const v = this.view; this.point(v.cx + (e.clientX * sc() - v.w / 2) / v.s, v.cz + (e.clientY * sc() - v.h / 2) / v.s); } } drag = null; }; c.oncontextmenu = (e) => e.preventDefault(); c.onwheel = (e) => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * 0.0016), e.clientX * sc(), e.clientY * sc()); }; (first as HTMLButtonElement | null)?.focus({ preventScroll: true }); this.dirty = true;
  }
  private tab: Tab = 'bag';
  /** Bag and journal. */
  book(t: Tab) {
    const g = this.g; if ((this.mode !== 'none' && this.mode !== 'book') || !g.started) return; this.mode = 'book'; this.tab = t; g.setPaused(true); g.input.unlock(); this.root.textContent = ''; const m = el('div', 'b-menu', this.root); el('div', 'b-dim', m);
    book(m, g, t, { tab: (q) => this.book(q), go: (x, z) => { this.hud.setWaypoint(x, z); this.close(); }, eat: (id) => { this.close(); lifeOf(g)?.eat(id); } });
  }
  private get R() { return parseFloat(getComputedStyle(document.documentElement).fontSize); }
  private point(x: number | null, z = 0) { this.hud.setWaypoint(x, z); const t = this.hud.target(); const r = t ? (this.g.vehicles.route(this.g.player.position, t) as unknown) : []; this.keepRoute = Array.isArray(r) ? r : []; this.dirty = true; }
  private fit() { const D = Math.min(2, devicePixelRatio || 1), v = this.view; v.w = Math.round(innerWidth * D); v.h = Math.round(innerHeight * D); this.mapC!.width = v.w; this.mapC!.height = v.h; }
  private pan(dx: number, dz: number) { const v = this.view, H = 2000; v.cx = Math.max(-H, Math.min(H, v.cx + dx)); v.cz = Math.max(-H, Math.min(H, v.cz + dz)); this.dirty = true; }
  private zoom(f: number, px = this.view.w / 2, py = this.view.h / 2) { const v = this.view, D = v.w / innerWidth, o = v.s; v.s = Math.max(0.16 * D, Math.min(2.6 * D, v.s * f)); const dx = px - v.w / 2, dy = py - v.h / 2; this.pan(dx / o - dx / v.s, dy / o - dy / v.s); }
  private paint() {
    const v = this.view, c = this.mapC!; if (c.width !== Math.round(innerWidth * Math.min(2, devicePixelRatio || 1))) this.fit(); const x = c.getContext('2d')!, D = v.w / innerWidth, R = this.R * D; this.hud.art.draw(x, v); line(x, this.keepRoute, v.s, 5 * D); x.restore(); const X = (a: number) => v.w / 2 + (a - v.cx) * v.s, Y = (b: number) => v.h / 2 + (b - v.cz) * v.s; x.textAlign = 'center'; x.wordSpacing = `${2.5 * D}px`; const boxes: [number, number, number, number][] = [];
    for (const [n, fa, a, b, imp] of PLACES) { if (imp < 2 && v.s / D < (imp ? 0.24 : 0.42)) continue; const px = X(a), py = Y(b), fs = R * (imp === 2 ? 1.12 : 0.98); x.font = `${imp === 2 ? 600 : 500} ${fs}px Kufi`; const w = x.measureText(n).width / 2 + 6, bx: [number, number, number, number] = [px - w, py - fs, px + w, py + fs * 1.4]; if (boxes.some((q) => q[0] < bx[2] && q[2] > bx[0] && q[1] < bx[3] && q[3] > bx[1])) continue; boxes.push(bx); x.lineJoin = 'round'; x.strokeStyle = 'rgba(250,240,218,.88)'; x.lineWidth = 4.5 * D; x.fillStyle = '#2c1d14'; x.strokeText(n, px, py); x.fillText(n, px, py); x.font = `500 ${fs * 0.92}px Vazirmatn`; x.fillStyle = '#5a3420'; x.strokeText(fa, px, py + fs * 1.18); x.fillText(fa, px, py + fs * 1.18); }
    const put = (a: number, b: number, f: () => void) => { x.save(); x.translate(X(a), Y(b)); f(); x.restore(); }; if (this.g.missions.list.length && !this.g.missions.active) for (const q of this.g.missions.list) if (q.done) put(q.x, q.z, () => glyph(x, 'story', 7 * D)); const life = lifeOf(this.g); if (life?.on) for (const a of life.list) put(a.x, a.z, () => badge(x, a.icon, 11 * D, !a.open)); for (const m of this.hud.marks.values()) { const q = at(m.pos); put(q.x, q.z, () => glyph(x, m.kind ?? 'objective', (m.kind === 'enemy' ? 7 : 10) * D)); }
    const p = this.g.player; put(p.position.x, p.position.z, () => { x.rotate(Math.PI - (p.vehicle ? p.vehicle.yaw : p.yaw)); arrow(x, 13 * D); });
  }

  credits() {
    return new Promise<void>((done) => { this.mode = 'credits'; const r = this.root; r.textContent = ''; const w = el('div', 'b-cred', r), e = el('div', 'b-roll', w); const R = this.R, D = Math.min(2, devicePixelRatio || 1), k = Math.max(3, Math.round((40 * R * D) / 60)), c = canvas(60 * k, 14 * k); c.style.cssText = `width:${c.width / D}px;display:block;margin:0 auto`; const pat = rug(72, 80, true); weave(c.getContext('2d')!, k, 60, 0, 14, (a, b) => (b < 2 || b > 11 ? teeth(a - 30, b < 2 ? b : 13 - b, 'madder', 'wool') : pat(a + 6, b + 10) === 'plaster' ? 'plaster' : 'night')); e.appendChild(c); el('h1', '', e, 'The Light of Salsal'); el('p', 'fa', e, 'روشنایی صلصال').style.fontSize = '1.5rem';
      for (const [h, ps] of creditLines()) { el('h2', '', e, h); for (const p of ps) el('p', '', e, p); } el('p', '', e, 'Tashakor. Thank you for playing.').style.cssText = 'margin-top:5rem;font:500 1.9rem Kufi'; el('p', 'fa', e, 'تشکر').style.cssText = 'font-size:1.6rem;margin-bottom:2rem';
      const s = el('div', 'b-skip', w); el('span', 'b-key', s, 'Enter'); el('span', '', s, 'Hold to go faster, Esc to leave'); this.roll = { e, y: innerHeight * 0.3, h: e.offsetHeight, done, fast: false }; e.style.transform = `translateY(${this.roll.y}px)`; });
  }
  private endCredits() { const r = this.roll; if (!r) return; this.roll = null; this.mode = 'none'; this.root.textContent = ''; r.done(); }

  private focusables() { return [...this.root.querySelectorAll<HTMLElement>('button:not([disabled]),input')].filter((e) => e.offsetParent); }
  private move(d: number, side = 0) {
    const a = document.activeElement as HTMLElement; if (side && a instanceof HTMLInputElement) { a.value = String(+a.value + side * 0.05); a.dispatchEvent(new Event('input')); return; } const f = this.focusables(); if (!f.length) return; const i = f.indexOf(a);
    if (side) { const g = a?.closest('.b-seg'); if (g) { const n = f[i + side]; if (n?.closest('.b-seg') === g) n.focus(); } else if (side > 0) f.find((e) => e.closest('.b-sheet'))?.focus(); else f.find((e) => e.closest('.b-items'))?.focus(); return; }
    let j = i; const g = a?.closest('.b-seg'), items = !!a?.closest('.b-items'); do j = (j + d + f.length) % f.length; while (j !== i && ((g && f[j].closest('.b-seg') === g) || (items && this.sheet && !f[j].closest('.b-items')))); f[i < 0 ? 0 : j]?.focus();
  }
  back() { if (this.mode === 'credits') this.endCredits(); else if (this.sheet) { const s = this.sheet; this.sheet = null; this.draw(s); } else if (this.mode === 'pause' || this.mode === 'map' || this.mode === 'book') this.close(); }
  private key(e: KeyboardEvent) {
    if (this.mode === 'none') { if (!this.g.started) return; if (e.code === 'Escape') { if (!e.repeat) this.pause(); } else if (e.code === 'KeyM' && !e.repeat) this.map(); else if ((e.code === 'KeyB' || e.code === 'KeyJ') && !e.repeat && lifeOf(this.g)?.on && !lifeOf(this.g)?.cur) this.book(e.code === 'KeyB' ? 'bag' : 'journal'); return; }
    if (this.mode === 'book' && (e.code === 'KeyB' || e.code === 'KeyJ')) { const t = e.code === 'KeyB' ? 'bag' : 'journal'; if (e.repeat) return; if (t === this.tab) this.close(); else this.book(t); return; }
    if (this.mode === 'credits') { if (e.code === 'Escape') this.back(); return; }
    const c = e.code; if (c === 'Escape' && !e.repeat) { e.preventDefault(); this.back(); } else if (c === 'KeyM' && this.mode === 'map' && !e.repeat) this.close(); else if (c === 'ArrowDown') { e.preventDefault(); this.move(1); } else if (c === 'ArrowUp') { e.preventDefault(); this.move(-1); } else if ((c === 'ArrowLeft' || c === 'ArrowRight') && !(document.activeElement instanceof HTMLInputElement)) { e.preventDefault(); this.move(0, c === 'ArrowLeft' ? -1 : 1); } else if (this.mode === 'map' && (c === 'Equal' || c === 'NumpadAdd')) this.zoom(1.25); else if (this.mode === 'map' && (c === 'Minus' || c === 'NumpadSubtract')) this.zoom(0.8);
  }
  private pad(dt: number) {
    const p = navigator.getGamepads?.().find((q) => q?.connected); if (!p) return; const b = (i: number) => !!p.buttons[i]?.pressed, y = p.axes[1] ?? 0, x = p.axes[0] ?? 0; const n = { u: b(12) || y < -0.6, d: b(13) || y > 0.6, l: b(14) || x < -0.6, r: b(15) || x > 0.6, a: b(0), b: b(1) }, o = this.padPrev; this.padPrev = n; if (this.mode === 'none') return;
    if (this.mode === 'map') { const q = (v: number) => (Math.abs(v) < 0.16 ? 0 : v); this.pan((q(p.axes[2] ?? 0) * 900 * dt) / this.view.s, (q(p.axes[3] ?? 0) * 900 * dt) / this.view.s); if (b(7)) this.zoom(1 + 1.6 * dt); if (b(6)) this.zoom(1 - 1.6 * dt); if (b(2) && !this.padX) this.point(this.view.cx, this.view.cz); this.padX = b(2); }
    if (n.u && !o.u) this.move(-1); if (n.d && !o.d) this.move(1); if (n.l && !o.l) this.move(0, -1); if (n.r && !o.r) this.move(0, 1); if (n.a && !o.a) (document.activeElement as HTMLElement)?.click?.(); if (n.b && !o.b) this.back();
  }
  private padX = false; private padHit = false;
  late(dt: number) {
    const g = this.g; this.pad(dt); if (g.input.usingPad) { const p = navigator.getGamepads?.().find((q) => q?.connected), esc = !!p?.buttons[9]?.pressed, mp = !!p?.buttons[8]?.pressed; if ((esc || mp) && !this.padHit) { if (this.mode === 'none') esc ? this.pause() : this.map(); else if (this.mode === 'pause' || this.mode === 'map' || this.mode === 'book') this.close(); } this.padHit = esc || mp; }
    if (this.mode === 'title') this.flight(dt); if (this.mode === 'map' && this.mapC && this.dirty) { this.dirty = false; this.paint(); }
    if (this.roll) { const r = this.roll; r.y -= dt * (g.input.down('Enter') || g.input.down('Space') ? 9 : 1) * 4.2 * this.R; r.e.style.transform = `translateY(${r.y}px)`; if (r.y < -r.h + innerHeight * 0.45) this.endCredits(); }
  }
  /** Slow flight past the two niches and over the fields; the rug covers the left third, so the subject sits right of centre. */
  private flight(dt: number) {
    const g = this.g, w = g.world, S: number[][] = [[-820, 34, -430, -700, 46, -500, -1080, 36, -720], [-560, 58, -560, -360, 40, -640, -420, 18, -960], [-560, 30, -300, -250, 44, -220, -760, 40, -820]]; const T = 26; this.fly += calm() ? 0 : Math.max(0, dt); const i = Math.floor(this.fly / T) % S.length, t = (this.fly % T) / T, s = S[i], x = s[0] + (s[3] - s[0]) * t, z = s[2] + (s[5] - s[2]) * t, y = Math.max(w.heightAt(x, z) + 9, w.heightAt(-600, -500) + s[1] + (s[4] - s[1]) * t); const c = g.camera; if (c.fov !== 42) { c.fov = 42; c.updateProjectionMatrix(); } c.up.set(0, 1, 0); c.position.set(x, y, z); c.lookAt(_v.set(s[6], w.heightAt(s[6], s[8] + 60) + s[7], s[8])); c.rotateY(THREE.MathUtils.degToRad(9)); if (t < 0.03 && this.fly > T && !this.dip) { this.dip = true; } else if (t > 0.05) this.dip = false;
    const k = Math.min(1, Math.min(t, 1 - t) * 22); if (!this.leaving) this.hud.dip(this.fly < T * 0.5 || calm() ? 0 : 1 - k);
  }
  private dip = false; private leaving = false;
}
const _v = new THREE.Vector3();
void C;
