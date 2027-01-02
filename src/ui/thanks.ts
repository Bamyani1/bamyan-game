/** The end of the version for testers: thanks, what is open now, and a few questions. Nothing is sent: the tester copies the answers and passes them on. */
import { NAME } from './brand/name';
import type { Game } from '../core/types';
import { el } from './index';
const KEY = 'bamyan.answers';
const ASK: [q: string, picks?: string[]][] = [
  ['How much fun was it?', ['1', '2', '3', '4', '5']],
  ['How did it run?', ['Smoothly', 'Sometimes it jerked', 'Too slowly']],
  ['Would you play the rest?', ['Yes', 'Maybe', 'No']],
  ['Where did you get stuck?'],
  ['What did you like most?'],
  ['What should be different?'],
];
let said: Record<string, string> = {};
try {
  said = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
} catch {
  /* unreadable: nothing was answered yet */
}
function computer(g: Game) {
  const c = g.engine.renderer.getContext(),
    x = c.getExtension('WEBGL_debug_renderer_info');
  return [
    navigator.userAgent,
    x ? String(c.getParameter(x.UNMASKED_RENDERER_WEBGL)) : '',
    `${innerWidth} x ${innerHeight}, picture quality ${g.settings.quality}`,
  ].filter(Boolean);
}
async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
/** how: what the game knows itself about his mission. */
export function thanks(s: HTMLElement, g: Game, how: string, done: boolean, play: () => void) {
  el('h2', '', s, done ? 'This is the end of the free part' : 'What do you think so far?');
  if (done) {
    el('p', '', s, 'Thank you for playing. The bazaar and the cliff stay open: bake naan, guide two visitors, lead a donkey, or ride a horse past the great niche.');
    el('p', '', s, 'In the full game the story goes on, from Bamyan to Kabul.');
  }
  for (const [q, picks] of ASK) {
    const r = el('div', 'b-row', s);
    el('div', '', r, q);
    const keep = (v: string) => {
      said[q] = v;
      try {
        localStorage.setItem(KEY, JSON.stringify(said));
      } catch {
        /* no store: the page still knows it */
      }
    };
    if (!picks) {
      const i = el('input', 'b-find', r);
      i.type = 'text';
      i.maxLength = 400;
      i.value = said[q] ?? '';
      i.setAttribute('aria-label', q);
      i.oninput = () => keep(i.value);
      continue;
    }
    const w = el('div', 'b-seg', r);
    w.setAttribute('role', 'radiogroup');
    w.setAttribute('aria-label', q);
    const all = picks.map((p) => {
      const b = el('button', '', w, p);
      b.setAttribute('role', 'radio');
      b.onclick = () => {
        keep(p);
        mark();
      };
      return b;
    });
    const mark = () => all.forEach((b, i) => b.setAttribute('aria-checked', String(said[q] === picks[i])));
    mark();
  }
  const row = el('div', 'b-mine', s),
    b = el('button', 'b-btn', row, 'Copy my answers'),
    note = el('p', '', s, 'Then paste them into a message to the person who sent you this game. The name of your browser and your graphics card is added, to find faults.');
  b.onclick = async () => {
    const text = [`${NAME}, version for testers`, how, ...ASK.map(([q]) => `${q} ${said[q]?.trim() || '-'}`), ...computer(g)].join('\n');
    if (await copy(text)) {
      note.textContent = 'Copied. Paste it into a message to the person who sent you this game.';
      return;
    }
    note.textContent = 'Your browser does not let the game copy. Mark this text and copy it:';
    const t = el('textarea', 'b-find', s);
    t.rows = 8;
    t.readOnly = true;
    t.value = text;
    t.select();
  };
  el('button', 'b-btn', row, 'Walk around freely').onclick = play;
}
