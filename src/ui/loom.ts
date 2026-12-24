/** The hanging rug of the menus, and the loading screen on which it is woven. */
import { canvas, rug, weave } from './kilim'; import { dropped } from '../core/lost';
const dpr = () => Math.min(2, devicePixelRatio || 1), byId = (id: string) => document.getElementById(id);
/** Size of the text on the whole screen; 1 is normal. */
export const textSize = (t = 1) => { document.documentElement.style.fontSize = t === 1 ? '' : `clamp(${14.5 * t}px,min(${t}vw,${1.7778 * t}vh),${48 * t}px)`; };
/** One rug for the window as it is now. A knot is a whole number of device pixels, so the weave stays crisp. K: one knot in css pixels. */
export function hang(title: boolean) {
  const R = parseFloat(getComputedStyle(document.documentElement).fontSize), D = dpr(), cols = title ? 72 : 58, k = Math.max(3, Math.round(((title ? 30.5 : 25) * R * D) / cols)), rows = Math.floor((innerHeight * (title ? 0.93 : 0.86) * D) / k), fr = Math.round(2.6 * R * D);
  const c = canvas(cols * k, rows * k + fr), x = c.getContext('2d')!, pat = rug(cols, rows, title); c.style.cssText = `display:block;width:${c.width / D}px;height:${c.height / D}px`;
  weave(x, k, cols, 0, rows, pat);
  for (let i = 0; i < cols; i += 2) { const X = (i + 0.5) * k, l = fr * (0.7 + 0.28 * Math.abs(Math.sin(i * 2.7))), b = Math.sin(i * 1.9) * k * 0.5; x.strokeStyle = i % 4 ? '#cdbb96' : '#e2d3b1'; x.lineWidth = k * 0.75; x.lineCap = 'round'; x.beginPath(); x.moveTo(X, rows * k); x.quadraticCurveTo(X + b, rows * k + l * 0.6, X - b * 0.4, rows * k + l); x.stroke(); }
  return { c, K: k / D, w: c.width / D, h: c.height / D };
}
let H = 0, over: HTMLElement | null = null, inner: HTMLElement | null = null;
/** Hangs the rug on the loading screen, at the very place where the title has it. */
export function loom() {
  let t = 1; try { t = JSON.parse(localStorage.getItem('bamyan.settings') ?? '{}').text ?? 1; } catch { /* unreadable settings */ } textSize(t);
  over = byId('load-rug'); inner = byId('load-in'); if (!over || !inner) return; const r = hang(true); H = r.h; over.style.width = r.w + 'px'; over.style.height = H + 'px'; inner.prepend(r.c); const n = byId('load-name')!, w = byId('load-warp')!; n.style.cssText = `left:${9 * r.K}px;right:${9 * r.K}px;top:${25 * r.K}px`; w.style.width = r.w + 'px'; w.style.backgroundSize = `${2 * r.K}px 100%`; byId('load-foot')!.style.left = `calc(5vw + ${r.w}px + 4rem)`; weaving(0.02, 'Setting up the loom'); void over.offsetWidth; byId('load')!.classList.add('on');
}
/** How far the loading is, 0 to 1, and what is being made. Two moves that cancel each other uncover the rug: the browser runs them by itself, also while the game keeps the page busy. */
export function weaving(p: number, t: string) { const y = (1 - Math.min(1, p)) * H; if (over && inner) { over.style.transform = `translateY(${-y}px)`; inner.style.transform = `translateY(${y}px)`; } const m = byId('load-msg'); if (m && m.textContent !== t) m.textContent = t; byId('load')?.setAttribute('aria-valuenow', String(Math.round(p * 100))); }
/** The picture of the game is there. */
export function woven() { const l = byId('load'); if (!l) return; l.classList.add('done'); setTimeout(() => { l.textContent = ''; over = inner = null; }, 1500); }
/** It cannot start: says why, and what helps. */
export function stuck(e: unknown) {
  console.error('boot failed', e); const l = byId('load'), m = byId('load-msg'); if (!l || !m) return; l.classList.add('bad'); const gl = !!document.createElement('canvas').getContext('webgl2');
  m.textContent = gl ? 'The game could not start.' : dropped() ? 'The graphics chip is not back yet.' : 'This browser cannot draw the game.'; const p = document.createElement('p'); p.textContent = gl ? `Load the page again. If it stops here a second time, close other tabs first. (${(e as Error)?.message ?? e})` : dropped() ? 'Your progress is saved. Close other tabs and load again. If that does not help, restart the browser.' : 'It needs WebGL 2. Use a current version of Chrome, Edge, Firefox or Safari, and turn on hardware acceleration in its settings.'; const b = document.createElement('button'); b.textContent = 'Load again'; b.onclick = () => location.reload(); m.after(p, b); b.focus();
}
