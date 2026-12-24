/** The page on which the player gives the work of a key to another key. */
import type { Game } from '../core/types';
import { allowed, give, keyFor, MOVABLE, useKeys, written } from '../core/keymap';
import { el } from './index';
/** A key is being chosen: the menu keeps its hands off. */ export const choosing = () => !!document.querySelector('.b-own .wait');
export function ownKeys(s: HTMLElement, g: Game, redraw: () => void) {
  const say = el('p', 'b-say', s, 'Pick a line, then press the key you want for it. Enter, Esc, the arrows and the numbers keep their work.'); say.setAttribute('role', 'status');
  const w = el('div', 'b-own', s), caps = new Map<string, HTMLElement>(), names = new Map<string, string>(); let stop: (() => void) | null = null;
  const show = () => { for (const [c, k] of caps) { k.textContent = written(keyFor(c)); k.classList.toggle('new', keyFor(c) !== c); } };
  const wait = (std: string, b: HTMLElement) => {
    stop?.(); const k = caps.get(std)!; b.classList.add('wait'); k.textContent = '…'; say.textContent = `${names.get(std)}: press a key. Esc leaves it as it is.`;
    const key = (e: KeyboardEvent) => {
      if (!b.isConnected) return stop?.(); e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (e.code === 'Escape') { stop?.(); say.textContent = 'Nothing was changed.'; return; }
      if (!allowed(e.code)) { say.textContent = 'This key cannot be used. Press another one, or Esc.'; return; }
      const r = give(std, e.code); g.settings.keys = r.keys; g.saveSettings(); stop?.(); say.textContent = `${names.get(std)} is now ${written(e.code)}.` + (r.moved ? ` ${names.get(r.moved)} is now ${written(keyFor(r.moved))}.` : ''); g.audio.play('ui_move', { vol: 0.4 });
    };
    addEventListener('keydown', key, true); b.addEventListener('blur', off); function off() { stop?.(); } stop = () => { stop = null; removeEventListener('keydown', key, true); b.removeEventListener('blur', off); b.classList.remove('wait'); show(); };
  };
  for (const [h, l] of MOVABLE) { const d = el('section', '', w); el('h3', '', d, h); for (const [c, n] of l) { names.set(c, n.split(',')[0]); const b = el('button', '', d, n); caps.set(c, el('span', 'b-key', b)); b.onclick = () => wait(c, b); } } show();
  const back = el('button', 'b-btn', s, 'Back to the standard keys'); back.onclick = () => { useKeys({}); g.settings.keys = {}; g.saveSettings(); redraw(); };
}
