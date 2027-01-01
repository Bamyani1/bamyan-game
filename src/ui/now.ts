/** The sheet beside the pause menu: where the player stands, in the story and in the valley. */
import { digits, en, fa, type Words } from '../core/read';
import type { Tale } from '../game/sangar';
import { STORY } from '../game/sangar/words';
import type { Game } from '../core/types';
import { el } from './index';
import { lifeOf } from './book';
import { drawn, keyed } from './keys';
import { TESTERS } from '../core/testers';
import { here } from '../city';
import { PLACES } from './places';
const clock = (h: number) => `${Math.floor(h)}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
export function now(root: HTMLElement, g: Game, goal: Words, how: Words) {
  /* Sangar has its own list: a pause in one of its missions, or in its free play, names that story and not chapter one */ const M = g.missions,
    S = M as unknown as { tale: Tale; inTale: boolean; run: { mission: { tale?: string } } | null },
    tale = S.inTale || (!!M.active && !!S.run?.mission.tale);
  const list: { id: string; title: string; dari?: string; done: boolean }[] = tale ? S.tale.list : TESTERS || !here.core ? [] : M.list,
    cur = list.find((m) => m.id === M.active),
    next = cur ?? (tale ? list.find((m) => m.id === S.tale.next.id && !m.done) : list.find((m) => !m.done)),
    done = list.filter((m) => m.done).length,
    L = lifeOf(g),
    s = el('div', 'b-now', root);
  const up = el('small', 'up', s, cur ? 'Mission' : next ? 'Next in the story' : TESTERS || !here.core ? 'Free play' : 'The story is finished');
  if (tale) {
    up.textContent = `${STORY.title}: ${cur ? `mission ${list.indexOf(cur) + 1} of ${list.length}` : next ? 'the next mission' : 'all missions done'}`;
    el(
      'span',
      'fa',
      up,
      `${STORY.dari}: ${cur ? `ماموریت ${digits(list.indexOf(cur) + 1)} از ${digits(list.length)}` : next ? 'ماموریت بعدی' : 'همه ماموریت‌ها خلاص شد'}`,
    );
  }
  const h = el('h2', '', s, next?.title ?? 'Explore freely');
  if (next) el('span', 'fa', h, next.dari);
  if (M.why) {
    el('p', 'why', s, M.why[0]);
    if (g.settings.dari) el('p', 'fa why', s, M.why[1]);
  }
  const d2 = g.settings.dari;
  if (goal && en(goal) !== next?.title) {
    el('b', '', s, en(goal));
    if (d2 && fa(goal)) el('b', 'fa', s, fa(goal));
  }
  if (how) {
    keyed(el('p', '', s), en(how), g.input.usingPad);
    if (d2 && fa(how)) keyed(el('p', 'fa', s), fa(how), g.input.usingPad);
  } else if (!cur && !next)
    el(
      'p',
      '',
      s,
      TESTERS
        ? 'Bake naan, guide two visitors, lead a donkey through the bazaar, or ride a horse past the great niche. The journal shows where.'
        : !here.core
          ? `Work, eat, drink tea and meet the people of ${here.name[0]}. The journal lists everything you can do.`
          : 'Work, drive, take pictures, travel to the lakes of Band-e Amir, or play a mission again from the map. The journal lists everything you can do.',
    );
  const d = el('div', 'dots', s);
  d.setAttribute('aria-label', `${done} of ${list.length} missions done`);
  for (const m of list) el('i', m.done ? 'on' : m.id === cur?.id ? 'me' : '', d);
  const f = el('dl', '', s),
    row = (t: string, v: string) => {
      const r = el('div', '', f);
      el('dt', '', r, t);
      el('dd', '', r, v);
    };
  row('Time of day', clock(g.sky.time));
  row('In your pocket', `${M.money} afghani`);
  if (!tale && !TESTERS && here.core) row('Pottery sherds', `${M.sherds} of 12`);
  if (L?.guide && !tale) row('Guide book places', `${L.book.size} of ${PLACES.filter((p) => p.t).length}`);
}
/** Which keys do what here, at the lower edge of the screen. */
export function legend(root: HTMLElement, pad: boolean, items: [string, string][]) {
  const e = el('div', 'b-legend', root);
  for (const [k, t] of items) {
    const s = el('span', '', e);
    drawn(s, `${k} ${t}`, pad);
  }
  return e;
}
