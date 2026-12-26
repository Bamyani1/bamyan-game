/** The page on which the player gives the work of a key to another key. */
import type { Game } from '../core/types';
import { allowed, give, keyFor, MOVABLE, useKeys, written } from '../core/keymap';
import { twinOf } from './dari';
import { el } from './index';
/** A key is being chosen: the menu keeps its hands off. */ export const choosing = () => !!document.querySelector('.b-own .wait');
export function ownKeys(s: HTMLElement, g: Game, redraw: () => void) {
  const say = el('p', 'b-say', s),
    tell = (en: string, fa: string) => {
      say.textContent = en;
      if (g.settings.dari) el('span', 'two', say, fa);
    };
  say.setAttribute('role', 'status');
  tell(
    "Pick a line, then press the key you want for it. Enter, Esc, the arrows and the numbers can't be changed.",
    'یک خط را انتخاب کن، باز دکمه دلخواهت را بزن. کار Enter، Esc، تیرها و نمبرها بدل نمی‌شود.',
  );
  const w = el('div', 'b-own', s),
    caps = new Map<string, HTMLElement>(),
    names = new Map<string, string>();
  let stop: (() => void) | null = null;
  const fa = (c: string) => twinOf(MOVABLE.flatMap(([, l]) => l).find(([k]) => k === c)?.[1] ?? '').split('،')[0];
  const show = () => {
    for (const [c, k] of caps) {
      k.textContent = written(keyFor(c));
      k.classList.toggle('new', keyFor(c) !== c);
    }
  };
  const wait = (std: string, b: HTMLElement) => {
    stop?.();
    const k = caps.get(std)!;
    b.classList.add('wait');
    k.textContent = '…';
    tell(`${names.get(std)}: press a key. Esc leaves it as it is.`, `${fa(std)}: یک دکمه را بزن. با Esc همان قسم می‌ماند.`);
    const key = (e: KeyboardEvent) => {
      if (!b.isConnected) return stop?.();
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (e.code === 'Escape') {
        stop?.();
        tell('Nothing was changed.', 'هیچ چیز بدل نشد.');
        return;
      }
      if (!allowed(e.code)) {
        tell('This key cannot be used. Press another one, or Esc.', 'این دکمه نمی‌شود. یک دکمه دیگر یا Esc را بزن.');
        return;
      }
      const r = give(std, e.code);
      g.settings.keys = r.keys;
      g.saveSettings();
      stop?.();
      tell(
        `${names.get(std)} is now ${written(e.code)}.` + (r.moved ? ` ${names.get(r.moved)} is now ${written(keyFor(r.moved))}.` : ''),
        `${fa(std)}: حالا ${written(e.code)}.` + (r.moved ? ` ${fa(r.moved)}: حالا ${written(keyFor(r.moved))}.` : ''),
      );
      g.audio.play('ui_move', { vol: 0.4 });
    };
    addEventListener('keydown', key, true);
    b.addEventListener('blur', off);
    function off() {
      stop?.();
    }
    stop = () => {
      stop = null;
      removeEventListener('keydown', key, true);
      b.removeEventListener('blur', off);
      b.classList.remove('wait');
      show();
    };
  };
  for (const [h, l] of MOVABLE) {
    const d = el('section', '', w);
    el('h3', '', d, h);
    for (const [c, n] of l) {
      names.set(c, n.split(',')[0]);
      const b = el('button', '', d, n);
      caps.set(c, el('span', 'b-key', b));
      b.onclick = () => wait(c, b);
    }
  }
  show();
  const back = el('button', 'b-btn', s, 'Back to the standard keys');
  back.onclick = () => {
    useKeys({});
    g.settings.keys = {};
    g.saveSettings();
    redraw();
  };
}
