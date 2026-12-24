import * as THREE from 'three';
import type { Game, Settings } from '../core/types';
import { C, canvas, rug, teeth, weave } from './kilim';
import { arrow, badge, glyph, line, TINT, type Layers, type View } from './mapdraw';
import { PLACES, QUARTERS, STREETS, type Place } from './places';
import { at, calm, el, looks, type Hud } from './index';
import { creditLines } from './credits';
import { hang } from './loom';
import { legend, now } from './now';
import { settings, type SetTab } from './settings';
import { shake } from '../core/rumble';
import { cap, standard } from '../core/keymap';
import { choosing, ownKeys } from './ownkeys';
import { button, key as keyName, keyed } from './keys';
import { book, lifeOf, type Tab } from './book';
type Sheet = 'settings' | 'controls' | 'credits' | null;
const KEYS: [string, [string[], string][]][] = [
  ['On foot', [[['W', 'A', 'S', 'D'], 'Walk'], [['Shift'], 'Run'], [['Space'], 'Jump'], [['C'], 'Crouch and walk quietly'], [['E'], 'Talk, take, use, knock'], [['F'], 'Get in or out of a vehicle'], [['Z'], 'Sit down and rest'], [['Left click'], 'Punch'], [['Right click'], 'Heavy punch'], [['Q'], 'Guard, or dodge while moving']]],
  ['Driving', [[['W', 'S'], 'Accelerate, brake and reverse'], [['A', 'D'], 'Steer'], [['Space'], 'Handbrake'], [['H'], 'Horn'], [['N'], 'Radio on or off'], [['R'], 'Put a stuck vehicle back on its wheels'], [['X'], 'Look back']]],
  ['Work and games', [[['E'], 'The main step, often held'], [['A', 'D'], 'Aim, turn, choose'], [['W', 'S'], 'Choose from a list'], [['Q', 'R'], 'Second step, shown on screen'], [['X'], 'Leave']]],
  ['Camera', [[['P'], 'Raise or lower the camera'], [['Click', 'E'], 'Take the picture'], [['Wheel'], 'Focal length'], [['Z', 'X'], 'Turn the hours back or on'], [['T'], 'Blur behind the subject']]],
  ['Anywhere', [[['Mouse'], 'Look around'], [['V'], 'Change the view'], [['M'], 'Map'], [['Enter'], 'Next line of dialogue'], [['Esc'], 'Pause']]],
  ['Between missions', [[['B'], 'Bag: food, drink and money'], [['J'], 'Journal: things to do'], [['G'], 'Guide book of real places'], [['T'], 'Taxi work, in a car']]],
  ['On the map', [[['Drag'], 'Move'], [['Wheel', '+', '-'], 'Zoom'], [['Click'], 'Set a marker and a route'], [['Right click'], 'Clear the marker']]],
];
const PADS: typeof KEYS = [
  ['On foot', [[['Left stick'], 'Walk'], [['Right stick'], 'Look around'], [['L3'], 'Run'], [['A'], 'Jump'], [['B'], 'Crouch and walk quietly'], [['Y'], 'Talk, take, use, knock'], [['X'], 'Get in a vehicle'], [['RT'], 'Punch'], [['LT'], 'Heavy punch'], [['LB'], 'Guard, or dodge while moving'], [['D-pad down'], 'Sit down and rest']]],
  ['Driving', [[['RT'], 'Accelerate'], [['LT'], 'Brake and reverse'], [['Left stick'], 'Steer'], [['A'], 'Handbrake'], [['X'], 'Get out'], [['RB'], 'Horn'], [['B'], 'Look back'], [['LB'], 'Put a stuck vehicle back on its wheels'], [['D-pad up'], 'Radio on or off'], [['D-pad left'], 'Taxi work']]],
  ['Work and games', [[['Y'], 'The main step, often held'], [['Left stick'], 'Aim, turn, choose'], [['LB', 'RT'], 'Second step, shown on screen'], [['B'], 'Leave']]],
  ['Camera', [[['D-pad right'], 'Raise or lower the camera'], [['RT'], 'Take the picture'], [['LB', 'RB'], 'Zoom'], [['D-pad down', 'D-pad up'], 'Turn the hours'], [['D-pad left'], 'Blur behind the subject']]],
  ['Anywhere', [[['R3'], 'Change the view'], [['View'], 'Map'], [['Menu'], 'Pause'], [['D-pad up'], 'Journal, bag and guide book']]],
  ['Menus and map', [[['A'], 'Select, next line of dialogue'], [['B'], 'Back'], [['LB', 'RB'], 'Next page'], [['LT', 'RT'], 'Zoom the map'], [['X'], 'Marker in the middle of the map']]],
];
const SHOPS = ['fruit', 'bolani', 'clothes', 'seller', 'workshop', 'house'];
export class Menus {
  root: HTMLElement; mode: 'none' | 'title' | 'pause' | 'map' | 'credits' | 'book' = 'none'; private sheet: Sheet = null; private opener: HTMLElement | null = null; private padPrev = { u: false, d: false, l: false, r: false, a: false, b: false, p: false, n: false }; private view: View = { cx: 0, cz: 0, s: 0.25, w: 1, h: 1 }; private mapC: HTMLCanvasElement | null = null; private dirty = false; private fly = 0; private roll: { e: HTMLElement; y: number; h: number; done: () => void; fast: boolean } | null = null; private wanted = false; private keepRoute: [number, number][] = [];
  constructor(private g: Game, private hud: Hud) { this.root = el('div', '', hud.root); }
  get open() { return this.mode !== 'none' && this.mode !== 'credits'; }
  init() {
    const g = this.g;
    addEventListener('keydown', (e) => this.key(e), true); addEventListener('resize', () => { if (this.mode === 'title' || this.mode === 'pause') this.draw(); this.dirty = true; });
    document.addEventListener('pointerlockchange', () => { const on = document.pointerLockElement === g.input.el; if (on) this.wanted = true; else if (this.wanted) { this.wanted = false; if (g.started && this.mode === 'none' && !this.leaveShop()) this.pause(); } });
    g.input.el.addEventListener('mousedown', () => { if (g.started && this.mode === 'none') g.input.lock(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && g.started && this.mode === 'none') this.pause(); });
    if (!g.q.has('qa') && !g.q.get('cam')) this.title();
  }
  title() { const g = this.g; this.mode = 'title'; g.audio.music('title'); if (!g.q.get('t')) { g.sky.set(14.8); g.sky.frozen = true; } g.input.unlock(); this.draw(); }
  pause() { if (this.mode !== 'none' || !this.g.started) return; this.mode = 'pause'; this.g.setPaused(true); this.g.input.unlock(); this.draw(); }
  close() { this.mode = 'none'; this.sheet = this.sheetWas = null; this.drawn = ''; this.asking = null; this.mapC = null; this.root.textContent = ''; this.g.setPaused(!!this.job); this.g.input.lock(); this.g.input.el.focus({ preventScroll: true }); this.g.input.flush(); }
  private begin(fresh: boolean) { const g = this.g; this.leaving = true; const go = async () => { await this.hud.fade(1, 0.7); await this.job; this.mode = 'none'; this.root.textContent = ''; if (!g.q.get('t')) g.sky.frozen = false; g.input.el.focus({ preventScroll: true }); if (fresh) g.missions.newGame(); else g.missions.resume(); }; g.input.lock(); void go(); }

  /** A question before something is lost: only its own button does it. */ private asking: { id: string; t: string; s: string; yes: string; f: () => void } | null = null; private get story() { return this.g.missions as unknown as { middle: { title: string } | null; canLeave: boolean; past: boolean; leave(): Promise<void>; checkpoint(): void; quit(): Promise<void> }; }
  private ask(id: string, t: string, s: string, yes: string, f: () => void) { this.asking = { id, t, s, yes, f }; this.sheet = null; this.draw(); }
  /** To the title, without loading everything again. */
  private quit() { const g = this.g; this.mode = 'none'; this.sheet = null; this.root.textContent = ''; g.setPaused(false); this.hud.setWaypoint(null); void this.story.quit().then(() => { if (g.started) return; this.leaving = false; this.fly = 0; this.title(); }); }
  private items(): { t: string; s?: string; f: () => void; off?: boolean; id: string }[] {
    const g = this.g, st = this.story, sh = (s: Sheet) => () => { this.sheet = this.sheet === s ? null : s; this.draw(s!); }, q = this.asking;
    if (q) return [{ id: 'back', t: 'No, go back', f: () => this.back() }, { id: 'again', t: q.yes, f: () => { this.asking = null; q.f(); } }];
    if (this.mode === 'title') { const n = g.missions.list, d = n.filter((m) => m.done).length; const a = [{ id: 'new', t: 'New game', f: () => { if (!g.missions.hasSave) return this.begin(true); this.ask('new', 'Start again?', 'Your progress will be lost.', 'Start again', () => this.begin(true)); } }]; if (g.missions.hasSave) a.unshift({ id: 'continue', t: 'Continue', s: st.middle ? `In the middle of ${st.middle.title}` : d >= n.length ? 'The valley is yours to roam' : `Next: ${n[d]?.title}`, f: () => this.begin(false) } as never); return [...a, { id: 'settings', t: 'Settings', f: sh('settings') }, { id: 'controls', t: 'Controls', f: sh('controls') }, { id: 'credits', t: 'Credits', f: sh('credits') }]; }
    const on = !!g.missions.active, title = g.missions.list.find((m) => m.id === g.missions.active)?.title ?? 'the mission', a: ReturnType<Menus['items']> = [{ id: 'resume', t: 'Resume', f: () => this.close() }];
    if (on && st.past) a.push({ id: 'check', t: 'Last checkpoint', f: () => { this.close(); st.checkpoint(); } });
    if (on) a.push({ id: 'restart', t: 'Restart mission', f: () => this.ask('restart', 'Restart the mission?', `${title} begins again from its first scene.`, 'Restart', () => { this.close(); g.missions.restart(); }) });
    if (on && st.canLeave) a.push({ id: 'leave', t: 'Leave mission', f: () => this.ask('leave', 'Leave the mission?', `You go back to the bazaar. ${title} can be started again later.`, 'Leave', () => { this.close(); void st.leave(); }) });
    a.push({ id: 'map', t: 'Map', f: () => { this.mode = 'none'; this.map(); } }); if (lifeOf(g)?.on && !lifeOf(g)?.cur) a.push({ id: 'journal', t: 'Journal and bag', f: () => { this.mode = 'none'; this.book('journal'); } });
    return [...a, { id: 'settings', t: 'Settings', f: sh('settings') }, { id: 'controls', t: 'Controls', f: sh('controls') }, { id: 'quit', t: 'Quit to title', s: on && st.middle ? 'Continue goes back to the last checkpoint' : 'Your progress is saved', f: () => this.quit() }];
  }
  private draw(focus?: string) {
    const r = this.root; r.textContent = ''; const m = el('div', 'b-menu', r); const title = this.mode === 'title'; /* only what is new comes in with a movement */ if (this.drawn !== this.mode) m.classList.add('come'); this.drawn = this.mode; const turned = this.sheetWas !== this.sheet; this.sheetWas = this.sheet; if (!title && !this.sheet && !this.asking) now(m, this.g, ...this.hud.aim); if (!title) el('div', 'b-dim', m); m.style.pointerEvents = 'auto';
    const { c, K, w } = hang(title, this.items().length + (this.asking ? 3 : 0)), box = el('div', 'b-rug', m); box.appendChild(c);
    const inn = el('div', 'b-in', box); inn.style.cssText = `left:${9 * K}px;right:${9 * K}px;top:${(title ? 25 : 12) * K}px`;
    if (title) { const t = el('div', '', inn); t.style.cssText = 'display:flex;justify-content:space-between;align-items:baseline;padding:0 .1rem;margin-bottom:1.9rem'; el('div', 'b-title-fa', t, 'The Light of Salsal'); const f = el('div', 'b-title-fa fa', t, 'بامیان'); f.style.fontFamily = 'Kufi'; } else { const t = el('div', 'b-title-fa', inn, 'Paused'); t.style.cssText = 'font-size:2.1rem;margin:0 0 1.1rem .35rem'; }
    if (this.asking) { const q = el('div', 'b-ask', inn); el('b', '', q, this.asking.t); q.append(this.asking.s); }
    const list = el('div', 'b-items', inn); let first: HTMLElement | null = null; for (const i of this.items()) { const b = el('button', 'b-item', list, i.t); b.dataset.id = i.id; if (i.id === this.sheet) b.setAttribute('aria-current', 'page'); if (i.s) el('small', '', b, i.s); b.disabled = !!i.off; b.onclick = i.f; b.onpointerenter = () => { if (!i.off && !this.sheet) b.focus({ preventScroll: true }); }; if (!i.off && !first) first = b; if (i.id === focus) first = b; }
    if (this.sheet) { const s = el('div', 'b-sheet', m); s.style.left = `calc(5vw + ${w}px - 1px)`; if (turned) s.classList.add('come'); s.dataset.sheet = this.sheet; m.insertBefore(s, box); if (this.sheet === 'settings') this.settings(s); else if (this.sheet === 'controls') this.controls(s); else { el('h2', '', s, 'Credits'); for (const [h, ps] of creditLines()) { el('h3', 'kufi', s, h).style.cssText = 'font-weight:500;font-size:1.3rem;color:#f2bd6b;margin:1.6rem 0 .4rem'; for (const p of ps) el('p', '', s, p).style.cssText = 'margin:.2rem 0;max-width:46rem'; } s.tabIndex = 0; } const f = s.querySelector<HTMLElement>('[aria-checked=true],input,[role=tab][aria-selected=true]'); (f && focus !== 'credits' ? f : first)?.focus({ preventScroll: true }); } else first?.focus({ preventScroll: true }); this.keys(m);
  }
  private drawn = ''; private sheetWas: Sheet = null;
  /** The keys that work in the menu, at the lower edge. */
  private keys(m: HTMLElement) { const p = this.g.input.usingPad, tabs = !!m.querySelector('[role=tablist]'), a: [string, string][] = p ? [['{A}', 'Select']] : [['{↑}{↓}', 'Choose'], ['{Enter}', 'Select']]; if (tabs) a.push([p ? '{LB}{RB}' : '{Page Up}{Page Down}', 'Next page']); if (this.mode !== 'title' || this.sheet || this.asking) a.push([p ? '{B}' : '{Esc}', this.sheet || this.asking ? 'Back' : 'Resume']); legend(m, p, a); }
  private hand: 'keys' | 'pad' | 'own' | null = null;
  private controls(s: HTMLElement) {
    el('h2', '', s, 'Controls'); const pad = (this.hand ??= this.g.input.usingPad ? 'pad' : 'keys') === 'pad', t = el('div', 'b-tabs', s); t.setAttribute('role', 'tablist'); for (const [k, n] of [['keys', 'Keyboard and mouse'], ['pad', 'Controller'], ['own', 'Your own keys']] as ['keys' | 'pad' | 'own', string][]) { const b = el('button', '', t, n); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(k === this.hand)); b.onclick = () => { this.hand = k; this.draw('controls'); }; }
    if (this.hand === 'own') return ownKeys(s, this.g, () => this.draw('controls'));
    const w = el('div', 'b-ctl' + (pad ? ' pad' : ''), s); for (const [h, rows] of pad ? PADS : KEYS) { const d = el('section', '', w); el('h3', '', d, h); const l = el('dl', '', d); for (const [k, x] of rows) { const dt = el('dt', '', l); for (const q of k) el('span', 'b-key', dt, pad ? button(q) : cap(q)); el('dd', '', l, x); } }
  }
  /** The change stops the picture for a moment, so the message is drawn first and stays until the new picture is there. */
  private quality(v: Settings['quality']) {
    const g = this.g; if (g.settings.quality === v) return; g.settings.quality = v; this.wait?.remove(); const w = (this.wait = el('div', 'b-wait', this.hud.root, 'Changing picture quality...')), two = (f: () => void) => requestAnimationFrame(() => requestAnimationFrame(f));
    const j: Promise<void> = new Promise<void>((r) => two(() => { if (g.settings.quality !== v) return r(); void Promise.resolve(g.engine.setQuality(v)).then(() => two(r)); })).then(() => { if (this.job !== j) return; this.job = null; w.remove(); if (this.mode === 'none' && g.started) g.setPaused(false); }); this.job = j;
  }
  /** The running quality change. The game waits for it, also when the menu is closed. */
  private job: Promise<void> | null = null; private wait: HTMLElement | null = null;
  private setTab: SetTab = 'picture';
  private settings(s: HTMLElement) { settings(s, this.g, this.setTab, { tab: (t) => { this.setTab = t; this.draw('settings'); }, quality: (v) => this.quality(v), redraw: () => { if (this.sheet === 'settings') this.draw(); }, feel: () => shake(0.4, 0.6, 180) }); }

  private tabM: 'story' | 'places' | 'key' = 'story'; private picked: Place | null = null; private card: HTMLElement | null = null; private hits: { p: Place; x: number; y: number }[] = [];
  /** Town map: a side sheet with story, places and key, and the drawn map. */
  map(focus?: Place) {
    if (this.mode !== 'none' || !this.g.started) return; const g = this.g; this.mode = 'map'; this.shown = ''; g.setPaused(true); g.input.unlock(); const r = this.root; r.textContent = ''; const m = el('div', 'b-menu b-map', r), c = (this.mapC = el('canvas', '', m)); const p = g.player.position; this.picked = null; this.keepRoute = this.hud.route; this.fit(); const v = this.view; v.s = 0.5 * v.d! * (innerHeight / 900); v.cx = (focus?.x ?? p.x) - (12.5 * this.R * v.d!) / v.s; v.cz = focus?.z ?? p.z; this.pan(0, 0);
    const side = el('div', 'b-side', m), D = v.d!, bc = el('canvas', '', side); const k = Math.max(3, Math.round((1.75 * this.R * D) / 6)), n = Math.ceil((innerHeight * D) / k); bc.width = 6 * k; bc.height = n * k; bc.style.height = innerHeight + 'px'; weave(bc.getContext('2d')!, k, 6, 0, n, (a, b) => (a === 5 ? 'walnut' : a === 0 ? 'ochre' : teeth(b, a - 1, 'madder', 'wool')));
    const h = el('div', 'hd', side); el('h2', '', h, 'Bamyan'); el('div', 'fa', h, 'بامیان'); const find = el('input', 'b-find', side); find.type = 'text'; find.placeholder = 'Find a place'; find.setAttribute('aria-label', 'Find a place'); find.spellcheck = false;
    const tabs = el('div', 'b-tabs', side), body = el('div', 'b-tabbody', side); tabs.setAttribute('role', 'tablist'); const T: [typeof this.tabM, string][] = [['story', 'Story'], ['places', 'Places'], ['key', 'Key and layers']]; const show = (t: typeof this.tabM) => { this.tabM = t; [...tabs.children].forEach((e, i) => e.setAttribute('aria-selected', String(T[i][0] === t))); body.textContent = ''; body.scrollTop = 0; if (t === 'story') this.tales(body); else if (t === 'places') this.places(body, find.value); else this.legend(body); }; for (const [t, name] of T) { const b = el('button', '', tabs, name); b.setAttribute('role', 'tab'); b.onclick = () => show(t); }
    find.oninput = () => show('places'); find.onkeydown = (e) => { if (e.code === 'Enter') body.querySelector<HTMLElement>('.b-pl')?.click(); }; show(this.tabM === 'key' || focus ? 'places' : this.tabM); this.card = el('div', 'b-pick', m); this.cardText(); const z = el('div', 'b-zoom', m); for (const [t, f, l] of [['+', 1.5, 'Zoom in'], ['−', 1 / 1.5, 'Zoom out']] as [string, number, string][]) { const b = el('button', '', z, t); b.setAttribute('aria-label', l); b.onclick = () => this.zoom(f); } { const b = el('button', 'me', z, 'Me'); b.setAttribute('aria-label', 'Show where I am'); b.onclick = () => this.center(g.player.position.x, g.player.position.z); }
    let drag: { x: number; y: number; moved: boolean } | null = null; const sc = () => c.width / c.clientWidth;
    c.onpointerdown = (e) => { (document.activeElement as HTMLElement)?.blur?.(); drag = { x: e.clientX, y: e.clientY, moved: false }; c.setPointerCapture(e.pointerId); }; c.onpointermove = (e) => { if (!drag) { const q = this.hit(e.clientX * sc(), e.clientY * sc()), j = q ? null : this.job1(e.clientX * sc(), e.clientY * sc()); c.style.cursor = q || j ? 'pointer' : ''; this.tell(j, e.clientX, e.clientY); return; } this.tell(null); const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.moved && Math.hypot(dx, dy) < 5) return; drag.moved = true; drag.x = e.clientX; drag.y = e.clientY; this.pan((-dx * sc()) / v.s, (-dy * sc()) / v.s); };
    c.onpointerup = (e) => { if (drag && !drag.moved) { if (e.button === 2) this.point(null); else { const X = e.clientX * sc(), Y = e.clientY * sc(), q = this.hit(X, Y); const j = q ? null : this.job1(X, Y); if (q) this.pick(q, false); else if (j) this.point(j.x, j.z); else this.point(v.cx + (X - v.w / 2) / v.s, v.cz + (Y - v.h / 2) / v.s); } } drag = null; }; c.oncontextmenu = (e) => e.preventDefault(); c.onwheel = (e) => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * 0.0016), e.clientX * sc(), e.clientY * sc()); };
    if (focus) this.pick(focus); (body.querySelector<HTMLButtonElement>('.b-ms:not(.done):not([disabled])') ?? body.querySelector<HTMLButtonElement>('button:not([disabled])'))?.focus({ preventScroll: true }); this.dirty = true;
  }
  private center(x: number, z: number) { const v = this.view; v.cx = x - (12.5 * this.R * v.d!) / v.s; v.cz = z; this.pan(0, 0); }
  private hit(x: number, y: number) { let b = 13 * this.view.d!, r: Place | null = null; for (const h of this.hits) { const d = Math.hypot(h.x - x, h.y - y); if (d < b) { b = d; r = h.p; } } return r; }
  /** The thing to do under the pointer. */
  private job1(X: number, Y: number) { const L = lifeOf(this.g), v = this.view, z = v.s / v.d!; if (!L?.on || !this.hud.art.layers.life) return null; let b = 13 * v.d!, r: (typeof L.list)[number] | null = null; for (const a of L.list) { if (z <= 0.45 && (a as { view?: boolean }).view) continue; const d = Math.hypot(v.w / 2 + (a.x - v.cx) * v.s - X, v.h / 2 + (a.z - v.cz) * v.s - Y); if (d < b) { b = d; r = a; } } return r; }
  private tag: HTMLElement | null = null; private told: unknown = null;
  private tell(a: { title: string; dari: string; note: string } | null, x = 0, y = 0) { if (a !== this.told || (a && !this.tag?.isConnected)) { this.told = a; this.tag?.remove(); this.tag = null; if (a) { const t = (this.tag = el('div', 'b-tag', this.root.firstElementChild)), h = el('b', '', t, a.title); el('span', 'fa', h, a.dari); el('p', '', t, a.note); } } if (this.tag) this.tag.style.transform = `translate(${Math.min(x + 16, innerWidth - 22 * this.R)}px,${Math.min(y + 18, innerHeight - 9 * this.R)}px)`; }
  private pick(p: Place, go = true) { this.point(p.x, p.z); this.picked = p; if (go) { this.view.s = Math.max(this.view.s, 0.95 * this.view.d!); this.center(p.x, p.z); } this.cardText(); this.dirty = true; }
  private cardText() {
    const c = this.card; if (!c) return; c.textContent = ''; const t = this.hud.target(), p = this.picked; c.hidden = !t && !p; if (c.hidden) return; const g = this.g.player.position, r = this.keepRoute; let L = 0; for (let i = 1; i < r.length; i++) L += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); if (r.length < 2 && t) L = Math.hypot(t.x - g.x, t.z - g.z); const wp = this.hud.waypoint;
    el('b', '', c, p?.en ?? (wp ? 'Your marker' : 'Your goal')); if (p?.fa) el('span', 'fa', c, p.fa); const min = (v: number) => { const q = L / v / 60; return q < 1 ? 'under 1 min' : `${Math.round(q)} min`; }; el('p', '', c, L < 5 ? 'You are there.' : `${L > 995 ? (L / 1000).toFixed(1) + ' km' : Math.max(10, Math.round(L / 10) * 10) + ' m'} by road. On foot ${min(3.6)}, by car ${min(11)}.`); if (p?.t) { const b = el('button', '', c, 'Read in the guide book'); b.onclick = () => { this.mode = 'none'; this.mapC = null; this.book('guide', p.id); }; } if (wp) { const b = el('button', '', c, 'Clear marker'); b.onclick = () => this.point(null); }
  }
  private shown = '';
  private tale = '';
  /** The missions. One click opens a line, the button in it does something: nobody starts a mission by mistake. */
  private tales(w: HTMLElement) {
    const g = this.g, free = !g.missions.active; for (const q of g.missions.list) {
      const on = g.missions.active === q.id, b = el('button', 'b-ms' + (q.done ? ' done' : ''), w); b.dataset.id = q.id; el('i', on ? 'me' : q.done ? 'on' : '', b); const n = el('span', '', b, q.title); el('span', 'fa', n, q.dari); el('em', '', b, on ? 'Playing' : q.done ? 'Done' : q.open ? 'Next' : 'Later'); b.disabled = !q.open; b.setAttribute('aria-expanded', String(this.tale === q.id));
      b.onclick = () => { this.tale = this.tale === q.id ? '' : q.id; if (this.tale) { this.shown = q.id; this.center(q.x, q.z); } w.textContent = ''; this.tales(w); w.querySelector('.b-more')?.scrollIntoView({ block: 'nearest' }); w.querySelector<HTMLElement>(`[data-id=${q.id}]`)?.focus({ preventScroll: true }); }; if (this.tale !== q.id) continue;
      const m = el('div', 'b-more', w); el('p', '', m, q.sub); if (on) continue; const f = (t: string, go: () => void) => { el('button', '', m, t).onclick = go; }; if (q.done && free) f('Play it again', () => { this.close(); g.missions.start(q.id); }); f('Set a marker', () => { this.point(q.x, q.z); this.center(q.x, q.z); });
    }
    const inf = el('div', 'b-inf', w); el('div', '', inf, `${g.missions.money} afghani in your pocket`); el('div', '', inf, `${g.missions.sherds} of 12 pottery sherds found`); const L = lifeOf(g); if (L) el('div', '', inf, `${L.book.size} of ${PLACES.filter((p) => p.t).length} guide book places visited`); keyed(el('div', 'b-tip', w), 'Click the map to set a marker, right-click to clear it. Drag to move, scroll to zoom. M closes the map.', this.g.input.usingPad);
  }
  private places(w: HTMLElement, find: string) {
    const n = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u200c' -]/g, ''), f = n(find.trim()), me = this.g.player.position, L = lifeOf(this.g); const all = PLACES.filter((p) => !f || n(p.en).includes(f) || n(p.fa).includes(f)).map((p) => ({ p, d: Math.hypot(p.x - me.x, p.z - me.z) })).sort((a, b) => a.d - b.d); if (!all.length) el('div', 'b-inf', w, 'No place has that name.');
    for (const { p, d } of all) { const b = el('button', 'b-pl', w), i = el('canvas', '', b); i.width = i.height = 56; const x = i.getContext('2d')!; x.translate(28, 28); badge(x, p.k, 26, false, TINT(p.k)); const t = el('span', '', b, p.en); el('span', 'fa', t, p.fa); el('em', '', b, (d > 995 ? (d / 1000).toFixed(1) + ' km' : Math.round(d / 10) * 10 + ' m') + (p.t && L?.book.has(p.id) ? ', visited' : '')); b.onclick = () => this.pick(p); }
  }
  private legend(w: HTMLElement) {
    const A = this.hud.art, S = el('div', 'b-lay', w); for (const [k, t] of [['relief', 'Hills and heights'], ['houses', 'Buildings'], ['trees', 'Trees'], ['names', 'Names'], ['life', 'Things to do']] as [keyof Layers, string][]) { const b = el('button', '', S, t); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(A.layers[k])); b.onclick = () => { A.layers[k] = !A.layers[k]; b.setAttribute('aria-checked', String(A.layers[k])); this.dirty = true; }; }
    const lg = el('div', 'b-leg', w); const gl = (t: string, f: (x: CanvasRenderingContext2D) => void) => { const d = el('div', '', lg), q = el('canvas', '', d); q.width = q.height = 48; const x = q.getContext('2d')!; x.translate(24, 24); f(x); d.append(t); }; const sw = (t: string, col: string, edge = '', dash = false) => gl(t, (x) => { x.lineCap = 'round'; if (edge) { x.strokeStyle = edge; x.lineWidth = 16; x.beginPath(); x.moveTo(-17, 0); x.lineTo(17, 0); x.stroke(); } x.strokeStyle = col; x.lineWidth = edge ? 10 : 6; if (dash) x.setLineDash([2, 12]); x.beginPath(); x.moveTo(-17, 0); x.lineTo(17, 0); x.stroke(); }), bx = (t: string, col: string) => gl(t, (x) => { x.fillStyle = col; x.fillRect(-17, -12, 34, 24); });
    gl('You', (x) => arrow(x, 17)); for (const [t, k] of [['Goal', 'objective'], ['Story', 'story'], ['Rival', 'enemy'], ['Your vehicle', 'vehicle'], ['Marker', 'waypoint']]) gl(t, (x) => glyph(x, k, 17)); gl('Things to do', (x) => badge(x, 'ball', 21)); gl('Old sites', (x) => badge(x, 'niche', 21, false, TINT('niche'))); gl('Shops and beds', (x) => badge(x, 'shop', 21, false, TINT('shop')));
    sw('Main road', '#f3b45c', '#8a5423'); sw('Second road', '#fbe08e', '#8d6d33'); sw('Street', '#fffdf6', '#9c8767'); sw('Track', '#8a6238'); sw('Footpath', '#a4502c', '', true); sw('River, stream', '#7fb0dc', '#2f6397'); sw('Route', '#b8301f', '#fff8e8'); sw('Height line', '#b98a5c'); bx('Fields', '#b2be80'); bx('House', '#b9966f'); bx('Shop', '#a9543a'); bx('School', '#b98a24'); bx('Hospital', '#c2453a'); bx('Mosque', '#2f8f84'); el('div', 'b-tip', w, 'Heights are in metres above the sea, one line for every 10 metres. Map data: OpenStreetMap contributors.');
  }
  private tab: Tab = 'bag';
  /** Bag and journal. */
  book(t: Tab, id?: string) {
    const g = this.g; if ((this.mode !== 'none' && this.mode !== 'book') || !g.started) return; this.mode = 'book'; this.tab = t; g.setPaused(true); g.input.unlock(); this.root.textContent = ''; const m = el('div', 'b-menu', this.root); el('div', 'b-dim', m);
    book(m, g, t, { id, tab: (q, i) => this.book(q, i), map: (p) => { this.mode = 'none'; this.map(p); }, go: (x, z) => { this.hud.setWaypoint(x, z); this.close(); }, eat: (id) => { this.close(); lifeOf(g)?.eat(id); } });
  }
  private get R() { return parseFloat(getComputedStyle(document.documentElement).fontSize); }
  private point(x: number | null, z = 0) { const E = (v: number) => Math.max(-1990, Math.min(1990, v)); this.hud.setWaypoint(x === null ? null : E(x), E(z)); this.picked = null; const t = this.hud.target(); const r = t ? (this.g.vehicles.route(this.g.player.position, t) as unknown) : []; this.keepRoute = Array.isArray(r) ? r : []; this.cardText(); this.dirty = true; }
  private fit() { const D = Math.min(2, devicePixelRatio || 1), v = this.view; v.d = D; v.w = Math.round(innerWidth * D); v.h = Math.round(innerHeight * D); this.mapC!.width = v.w; this.mapC!.height = v.h; }
  private pan(dx: number, dz: number) { const v = this.view, H = 2000, o = Math.min(v.w / 2 / v.s, (12.5 * this.R * v.d!) / v.s); v.cx = Math.max(-H - o, Math.min(H - o, v.cx + dx)); /* the middle of the open part stays on the map */ v.cz = Math.max(-H, Math.min(H, v.cz + dz)); this.dirty = true; }
  private zoom(f: number, px = this.view.w / 2, py = this.view.h / 2) { const v = this.view, D = v.w / innerWidth, o = v.s; v.s = Math.max(0.2 * D, Math.min(6 * D, v.s * f)); const dx = px - v.w / 2, dy = py - v.h / 2; this.pan(dx / o - dx / v.s, dy / o - dy / v.s); }
  private paint() {
    const v = this.view, c = this.mapC!; if (c.width !== Math.round(innerWidth * Math.min(2, devicePixelRatio || 1))) this.fit(); const x = c.getContext('2d')!, D = v.d!, R = this.R * D, art = this.hud.art, z = v.s / D, N = art.layers.names; art.draw(x, v, true); line(x, this.keepRoute, v.s, 5 * D); x.restore(); const X = (a: number) => v.w / 2 + (a - v.cx) * v.s, Y = (b: number) => v.h / 2 + (b - v.cz) * v.s; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
    const L0 = 25 * R, boxes: [number, number, number, number][] = [[-1e9, -1e9, L0, 1e9], [v.w - 4.6 * R, 0, 1e9, 11.6 * R], [v.w - 17 * R, v.h - 10 * R, 1e9, 1e9]], free = (b: [number, number, number, number]) => !boxes.some((q) => q[0] < b[2] && q[2] > b[0] && q[1] < b[3] && q[3] > b[1]), put = (a: number, b: number, f: () => void) => { x.save(); x.translate(X(a), Y(b)); f(); x.restore(); }; const seen = (a: number, b: number) => a > L0 - 40 && a < v.w + 40 && b > -40 && b < v.h + 40; this.hits = [];
    const lay = (t: string, a: number, b: number, r: number, font: string, fill: string, halo = 'rgba(255,248,232,.9)', lw = 3.6) => { x.save(); x.translate(a, b); x.rotate(r); x.font = font; x.strokeStyle = halo; x.lineWidth = lw * D; x.strokeText(t, 0, 0); x.fillStyle = fill; x.fillText(t, 0, 0); x.restore(); };
    if (art.layers.relief && z > 0.3) for (const [a, b, r, t] of art.heights(v)) { const q = X(a), w = Y(b); if (seen(q, w)) lay(t, q, w + 0.3 * R, r, `600 ${0.72 * R}px 'Alegreya Sans'`, '#8a5228', 'rgba(240,226,200,.85)', 3); }
    // markers keep their place first
    const mk = (a: number, b: number, r: number) => boxes.push([X(a) - r, Y(b) - r, X(a) + r, Y(b) + r]); const life = lifeOf(this.g), acts = life?.on && art.layers.life ? life.list.filter((q) => z > 0.45 || !(q as { view?: boolean }).view) : [], ar = z < 0.3 ? 8 : 11; for (const a of acts) mk(a.x, a.z, 10 * D); for (const m of this.hud.marks.values()) { const q = at(m.pos); mk(q.x, q.z, 10 * D); } mk(this.g.player.position.x, this.g.player.position.z, 12 * D);
    if (N) {
      const ps = PLACES.filter((p) => { const a = X(p.x), b = Y(p.z); return seen(a, b) && (p === this.picked || p.imp >= (z < 0.3 ? 3 : z < 0.52 ? 2 : z < 1.05 ? 1 : 0)); }).sort((a, b) => (b === this.picked ? 9 : b.imp) - (a === this.picked ? 9 : a.imp));
      for (const p of ps) {
        const quarter = p.k === 'house' && !p.t, px = X(p.x), py = Y(p.z), big = p.imp > 2, fs = R * (big ? 1.12 : quarter || p.imp === 2 ? 1.04 : 0.94), r = (big ? 10.5 : 8.5) * D, icon = p.k && !quarter; x.font = `${big ? 600 : 500} ${fs}px Kufi`; x.wordSpacing = `${2 * D}px`; const w = Math.max(x.measureText(p.en).width, fs * 0.5 * p.fa.length) / 2 + 3 * D, ib: [number, number, number, number] = [px - r, py - r, px + r, py + r];
        if (icon && !free(ib)) { if (big || p === this.picked) { this.hits.push({ p, x: px, y: py }); } else continue; } if (icon) { boxes.push(ib); put(p.x, p.z, () => badge(x, p.k, r, false, TINT(p.k))); this.hits.push({ p, x: px, y: py }); } const at4: [number, number][] = icon ? [[0, r + fs * 1.02], [0, -r - fs * 1.35], [r + w, -fs * 0.1], [-r - w, -fs * 0.1]] : [[0, 0]]; let nx = 0, top = 0, bx: [number, number, number, number] | null = null; for (const [a, b] of at4) { const q: [number, number, number, number] = [px + a - w, py + b - fs * 0.95, px + a + w, py + b + fs * 1.2]; if (free(q)) { bx = q; nx = a; top = b; break; } } if (!bx) continue; boxes.push(bx); if (!icon) this.hits.push({ p, x: px, y: py }); lay(p.en, px + nx, py + top, 0, x.font, quarter ? '#5b3a1e' : '#2c1d14'); lay(p.fa, px + nx, py + top + fs * 1.05, 0, `500 ${fs * 0.88}px Vazirmatn`, '#6a4326'); x.wordSpacing = '0px';
      }
      for (const [k, [a, b, r]] of art.names(v, 70 * D)) { const s = STREETS[k]; if (!s || z < 0.45) continue; const q = X(a), w = Y(b), fs = 0.84 * R, t = `${s[0]}   ${s[1]}`; x.font = `700 ${fs}px 'Alegreya Sans',Vazirmatn`; const l = x.measureText(t).width / 2, u = Math.abs(Math.cos(r)) * l + 8 * D, o = Math.abs(Math.sin(r)) * l + 8 * D, bx: [number, number, number, number] = [q - u, w - o, q + u, w + o]; if (!seen(q, w) || !free(bx)) continue; boxes.push(bx); lay(t, q, w, r, x.font, '#5a3a18', 'rgba(255,248,232,.95)', 4); }
      for (const [i, en, fa] of [[0, 'Bamyan river', 'دریای بامیان']] as [number, string, string][]) { const q = art.onRiver(i, v); if (!q || z < 0.28) continue; const a = X(q[0]), b = Y(q[1]), t = `${en}   ${fa}`, l = 7 * R, bx: [number, number, number, number] = [a - l, b - 1.6 * R, a + l, b + 1.2 * R]; if (!seen(a, b) || !free(bx)) continue; boxes.push(bx); lay(t, a - Math.sin(-q[2]) * 0, b - 0.75 * R, q[2], `italic ${0.98 * R}px 'Alegreya Sans',Vazirmatn`, '#235a8e'); }
    }
    if (this.g.missions.list.length) for (const q of this.g.missions.list) if (q.done && (q.id === this.tale || q.id === this.shown)) /* a told mission shows its place only when its line is open */ put(q.x, q.z, () => glyph(x, 'story', 7 * D)); for (const a of acts) put(a.x, a.z, () => badge(x, a.icon, ar * D, !a.open)); for (const m of this.hud.marks.values()) { const q = at(m.pos); put(q.x, q.z, () => glyph(x, m.kind ?? 'objective', (m.kind === 'enemy' ? 7 : 10) * D)); }
    const p = this.g.player; put(p.position.x, p.position.z, () => { x.rotate(Math.PI - (p.vehicle ? p.vehicle.yaw : p.yaw)); arrow(x, 13 * D); }); this.scale(x, D, R);
  }
  /** Scale bar and north arrow, bottom right. */
  private scale(x: CanvasRenderingContext2D, D: number, R: number) {
    const v = this.view; let m = 10; for (const q of [10, 20, 50, 100, 200, 500, 1000]) if (q * v.s < 13 * R) m = q; const w = m * v.s, a = v.w - 2.2 * R - w, b = v.h - 2 * R; x.fillStyle = 'rgba(250,240,218,.88)'; x.fillRect(a - 1 * R, b - 2.5 * R, w + 5.6 * R - 3.4 * R, 3.5 * R); for (let i = 0; i < 4; i++) { x.fillStyle = i & 1 ? '#fffaf0' : M_INK; x.fillRect(a + (w * i) / 4, b, w / 4, 0.42 * R); } x.strokeStyle = M_INK; x.lineWidth = D; x.strokeRect(a, b, w, 0.42 * R); x.fillStyle = M_INK; x.font = `600 ${0.95 * R}px 'Alegreya Sans'`; x.textAlign = 'left'; x.fillText('0', a, b - 0.4 * R); x.textAlign = 'right'; x.fillText(m < 1000 ? `${m} m` : '1 km', a + w, b - 0.4 * R);
    const cx = v.w - 3.1 * R, cy = b - 5.6 * R; x.beginPath(); x.arc(cx, cy, 1.9 * R, 0, 7); x.fillStyle = 'rgba(250,240,218,.88)'; x.fill(); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(cx, cy - 0.7 * R); x.lineTo(cx + s * 0.62 * R, cy + 1.3 * R); x.lineTo(cx, cy + 0.8 * R); x.closePath(); x.fillStyle = s < 0 ? '#a83427' : M_INK; x.fill(); } x.textAlign = 'center'; x.font = `600 ${0.92 * R}px Kufi`; x.fillStyle = M_INK; x.fillText('N', cx, cy - 0.85 * R);
  }

  credits() {
    return new Promise<void>((done) => { this.mode = 'credits'; const r = this.root; r.textContent = ''; const w = el('div', 'b-cred', r), e = el('div', 'b-roll', w); const R = this.R, D = Math.min(2, devicePixelRatio || 1), k = Math.max(3, Math.round((40 * R * D) / 60)), c = canvas(60 * k, 14 * k); c.style.cssText = `width:${c.width / D}px;display:block;margin:0 auto`; const pat = rug(72, 80, true); weave(c.getContext('2d')!, k, 60, 0, 14, (a, b) => (b < 2 || b > 11 ? teeth(a - 30, b < 2 ? b : 13 - b, 'madder', 'wool') : pat(a + 6, b + 10) === 'plaster' ? 'plaster' : 'night')); e.appendChild(c); el('h1', '', e, 'The Light of Salsal'); el('p', 'fa', e, 'روشنایی صلصال').style.fontSize = '1.5rem';
      for (const [h, ps] of creditLines()) { el('h2', '', e, h); for (const p of ps) el('p', '', e, p); } el('p', '', e, 'Tashakor. Thank you for playing.').style.cssText = 'margin-top:5rem;font:500 1.9rem Kufi'; el('p', 'fa', e, 'تشکر').style.cssText = 'font-size:1.6rem;margin-bottom:2rem';
      const s = el('div', 'b-skip', w); el('span', 'b-key', s, keyName('Enter', this.g.input.usingPad)); keyed(el('span', '', s), 'Hold to go faster, Esc to leave', this.g.input.usingPad); this.roll = { e, y: innerHeight * 0.3, h: e.offsetHeight, done, fast: false }; e.style.transform = `translateY(${this.roll.y}px)`; });
  }
  private endCredits() { const r = this.roll; if (!r) return; this.roll = null; this.mode = 'none'; this.root.textContent = ''; r.done(); }

  private focusables() { return [...this.root.querySelectorAll<HTMLElement>('button:not([disabled]),input')].filter((e) => e.offsetParent); }
  private move(d: number, side = 0) {
    const a = document.activeElement as HTMLElement; if (side && a instanceof HTMLInputElement && a.type === 'range') { a.value = String(+a.value + side * +a.step); a.dispatchEvent(new Event('input')); return; } const f = this.focusables(); if (!f.length) return; const i = f.indexOf(a); f[(i + d + f.length) % f.length]?.scrollIntoView({ block: 'nearest' });
    if (side) { const g = a?.closest('.b-seg,.b-tabs,.top'); if (g) { const n = f[i + side]; if (n?.closest('.b-seg,.b-tabs,.top') === g) { n.focus(); this.g.audio.play('ui_move', { vol: 0.4 }); } } else if (side > 0) f.find((e) => e.closest('.b-sheet'))?.focus(); else f.find((e) => e.closest('.b-items'))?.focus(); return; }
    let j = i; const g = a?.closest('.b-seg,.b-tabs,.top'), items = !!a?.closest('.b-items'); do j = (j + d + f.length) % f.length; while (j !== i && ((g && f[j].closest('.b-seg,.b-tabs,.top') === g) || (items && this.sheet && !f[j].closest('.b-items')))); f[i < 0 ? 0 : j]?.focus(); this.g.audio.play('ui_move', { vol: 0.4 });
  }
  back() { if (this.asking) { const q = this.asking.id; this.asking = null; this.draw(q); } else if (this.mode === 'credits') this.endCredits(); else if (this.sheet) { const s = this.sheet; this.sheet = null; this.draw(s); } else if (this.mode === 'pause' || this.mode === 'map' || this.mode === 'book') this.close(); }
  /** Opens the bag, journal or guide book, or says why not. */
  private tryBook(t: Tab) {
    const g = this.g, L = lifeOf(g); if (L?.cur && ['fruit', 'bolani'].includes(L.cur.info.id)) L.stop(); /* what was bought can be eaten at once */ if (L?.on && !L.cur) return this.book(t); if (g.player.state === 'scripted' && !L?.cur) return; if (g.missions.active) g.ui.toast('Not during a mission', 'Bag, journal and guide book are for the time between missions.'); else if (L?.cur) g.ui.toast('Not now', g.player.vehicle ? 'Finish this first.' : 'Press X to leave this first.');
  }
  /** Escape at a counter walks away from it, as X does. Elsewhere, or when the window lost the keyboard, it pauses. */
  private leaveShop() { const L = lifeOf(this.g); if (!L?.cur || !SHOPS.includes(L.cur.info.id) || !document.hasFocus() || this.g.player.vehicle) return false; L.stop(); return true; }
  private key(e: KeyboardEvent) {
    if (choosing()) return;
    const typing = e.target instanceof HTMLInputElement && e.target.type === 'text'; if (typing && this.mode === 'map' && e.code !== 'Escape' && !e.code.startsWith('Arrow')) return;
    const own = standard(e.code); if (this.mode === 'none') { if (!this.g.started) return; if (e.code === 'Escape') { if (!e.repeat && !this.leaveShop()) this.pause(); return; } if (!e.repeat && !document.pointerLockElement) this.g.input.lock(); /* the browser keeps the mouse free for a second after Escape: the next key takes it back */ if (own === 'KeyM' && !e.repeat) this.map(); else if (BOOK[own] && !e.repeat) this.tryBook(BOOK[own]); return; }
    if (this.mode === 'book' && BOOK[own]) { const t = BOOK[own]; if (e.repeat) return; if (t === this.tab) this.close(); else this.book(t); return; }
    if (this.mode === 'credits') { if (e.code === 'Escape') this.back(); return; }
    const c = e.code; if (c === 'Escape' && !e.repeat) { e.preventDefault(); this.back(); } else if (own === 'KeyM' && this.mode === 'map' && !e.repeat) this.close(); else if (c === 'PageDown' || c === 'PageUp') { e.preventDefault(); this.page(c === 'PageDown' ? 1 : -1); } else if (c === 'ArrowDown') { e.preventDefault(); this.move(1); } else if (c === 'ArrowUp') { e.preventDefault(); this.move(-1); } else if ((c === 'ArrowLeft' || c === 'ArrowRight') && !(document.activeElement instanceof HTMLInputElement)) { e.preventDefault(); this.move(0, c === 'ArrowLeft' ? -1 : 1); } else if (this.mode === 'map' && (c === 'Equal' || c === 'NumpadAdd')) this.zoom(1.25); else if (this.mode === 'map' && (c === 'Minus' || c === 'NumpadSubtract')) this.zoom(0.8);
  }
  /** The tab before or after this one, wherever there are tabs. */
  private page(d: number) { const t = [...this.root.querySelectorAll<HTMLElement>('[role=tab]')]; if (!t.length) return; const i = t.findIndex((e) => e.getAttribute('aria-selected') === 'true'); t[(i + d + t.length) % t.length].click(); }
  private pad(dt: number) {
    const p = navigator.getGamepads?.().find((q) => q?.connected); if (!p) return; const b = this.g.input.button, y = p.axes[1] ?? 0, x = p.axes[0] ?? 0; const n = { u: b(12) || y < -0.6, d: b(13) || y > 0.6, l: b(14) || x < -0.6, r: b(15) || x > 0.6, a: b(0), b: b(1), p: b(4), n: b(5) }, o = this.padPrev; this.padPrev = n; if (this.mode === 'none') return;
    if (this.mode === 'map') { const q = (v: number) => (Math.abs(v) < 0.16 ? 0 : v); const rx = q(p.axes[2] ?? 0), ry = q(p.axes[3] ?? 0); if (rx || ry) this.pan((rx * 900 * dt) / this.view.s, (ry * 900 * dt) / this.view.s); const C = this.R * 12.5 * this.view.d!; if (b(7)) this.zoom(1 + 1.6 * dt, this.view.w / 2 + C); if (b(6)) this.zoom(1 - 1.6 * dt, this.view.w / 2 + C); if (b(2) && !this.padX) this.point(this.view.cx + (12.5 * this.R * this.view.d!) / this.view.s, this.view.cz); this.padX = b(2); }
    if (n.u && !o.u) this.move(-1); if (n.d && !o.d) this.move(1); if (n.l && !o.l) this.move(0, -1); if (n.r && !o.r) this.move(0, 1); if (n.a && !o.a) (document.activeElement as HTMLElement)?.click?.(); if (n.b && !o.b) this.back(); if (n.p && !o.p) this.page(-1); if (n.n && !o.n) this.page(1);
  }
  private padX = false; private padHit = false; private padUp = false;
  late(dt: number) {
    const g = this.g; this.pad(dt); if (g.input.usingPad) { const b = g.input.button, esc = b(9), mp = b(8); if ((esc || mp) && !this.padHit) { if (this.mode === 'none') esc ? this.pause() : this.map(); else if (this.mode === 'pause' || this.mode === 'map' || this.mode === 'book') this.close(); } this.padHit = esc || mp; const up = b(12); if (up && !this.padUp && this.mode === 'none' && g.started && !g.player.vehicle && g.player.camera?.mode !== 'photo') this.tryBook(['fruit', 'bolani'].includes(lifeOf(g)?.cur?.info.id ?? '') ? 'bag' : 'journal'); this.padUp = up; }
    (g.missions as unknown as { free?: { shots?: { late(): void } } }).free?.shots?.late();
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
const _v = new THREE.Vector3(), M_INK = '#2c1d14', BOOK: Record<string, Tab> = { KeyB: 'bag', KeyJ: 'journal', KeyG: 'guide' };
void C;
