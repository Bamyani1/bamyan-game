import { standard } from '../core/keymap';
import type { Game } from '../core/types';
/** A car that comes when its word is typed: its look, and the name shown. */
const car = (look: string, name: string) => (g: Game) =>
  void g.vehicles.bring(look).then((q) => {
    if (q === 'here') g.ui.toast([name], ['It stands close to you. Get in with {E}.'], false, true);
    else if (q === 'none') g.ui.toast(['No room for the ' + name], ['Go to a road or an open place and type it again.'], false, true);
  });
/** Words that do something when they are typed while playing. */
const WORDS: Record<string, (g: Game) => void> = {
  motarlux: car('bugatti', 'Bugatti'),
  urus: car('urus', 'Lamborghini Urus'),
  patrol: car('patrol', 'Nissan Patrol'),
  utopia: car('utopia', 'Pagani Utopia'),
};
/** First letters that open something by themselves: the map and the photo camera. */
const OPENS = ['KeyM', 'KeyP'];
/** Milliseconds between two letters, and how long the map or the camera waits to see whether its key begins a word. */
const NEXT = 1500,
  HOLD = 220;
const letter = (e: KeyboardEvent) => (/^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : /^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : '');
/** Listens before everything else, so that the letters of a word are not also keys of the game: from its second letter on nobody else sees them, and the map or camera that its first letter has opened shuts again. */
export function words(g: Game) {
  let had = '',
    at = 0,
    held: { e: KeyboardEvent; up: boolean; t: number } | null = null,
    first: KeyboardEvent | null = null,
    ours = false,
    /* the game has had the first letter of this word, so its map or camera is open or about to open */ map = false;
  const send = (type: 'keydown' | 'keyup', e: KeyboardEvent) => {
    ours = true;
    (e.target ?? window).dispatchEvent(new KeyboardEvent(type, { key: e.key, code: e.code, bubbles: true, cancelable: true }));
    ours = false;
  };
  const release = () => {
    const h = held;
    if (!h) return;
    held = null;
    clearTimeout(h.t);
    map = true;
    send('keydown', h.e);
    if (h.up) send('keyup', h.e);
  };
  addEventListener(
    'keydown',
    (e) => {
      if (ours || !g.started) return;
      const c = letter(e),
        now = performance.now(),
        quiet = () => {
          e.preventDefault();
          e.stopImmediatePropagation();
        };
      if (now - at > NEXT) had = '';
      if (e.repeat) {
        if (held || (had.length > 1 && had.endsWith(c))) quiet();
        return;
      }
      if (!c || e.ctrlKey || e.metaKey || e.altKey) {
        had = '';
        return release();
      }
      const word = Object.keys(WORDS).find((w) => had && w.startsWith(had + c));
      if (word) {
        quiet();
        if (held) {
          clearTimeout(held.t);
          held = null;
        } else if (map) {
          map = false;
          /* a P the game has not acted on yet is taken back; otherwise a second P shuts the camera */
          if (standard(first!.code) === 'KeyP' ? !g.input.take('KeyP') && g.player.camera.mode === 'photo' : g.ui.blocking) {
            send('keydown', first!);
            send('keyup', first!);
          }
        }
        had += c;
        at = now;
        if (had === word) {
          had = '';
          WORDS[word](g);
        }
        return;
      }
      release();
      had = '';
      if (g.ui.blocking || !Object.keys(WORDS).some((w) => w[0] === c)) return;
      had = c;
      at = now;
      map = false;
      first = e;
      if (!OPENS.includes(standard(e.code))) return;
      quiet();
      held = { e, up: false, t: window.setTimeout(release, HOLD) };
    },
    true,
  );
  addEventListener(
    'keyup',
    (e) => {
      if (ours || !held || e.code !== held.e.code) return;
      held.up = true;
      e.stopImmediatePropagation();
    },
    true,
  );
}
