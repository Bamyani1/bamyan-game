/** The settings sheet: four tabs, everything saved at once. */
import type { Game, Settings, Volume } from '../core/types';
import type { Level } from '../combat/levels';
import { useKeys } from '../core/keymap';
import { DARI } from '../core/read';
import { tidy } from '../core/wear';
import { el, looks } from './index';
declare module '../core/types' {
  interface Settings {
    /** light of the whole picture, 1 is normal */ bright?: number;
    /** degrees added to the view on foot and in a car */ fov?: number;
    /** turning speed of the right stick */ pad?: number;
    /** the controller shakes */ rumble?: boolean;
    /** spoken lines: size, and a dark ground behind them */ subs?: number;
    subsBox?: boolean;
    /** how long lines and notices stay: 1 is normal, more is longer */ pace?: number;
    /** arrows on the ground to a far goal */ way?: boolean;
    /** how hard the view shakes at blows, shots and blasts: 1 full, 0.5 less, 0 not at all */ shake?: number;
    /** the player chose the worn look of a city that has wear: dust, stains, litter and broken kerbs (core/wear.ts). Not set: its clean look, the standard since 2027-01-01 */ worn?: boolean;
    /** whose movements people have: ours, or those of Ajian (src/ajian), for a comparison */ moves?: 'ours' | 'ajian';
  }
}
export type SetTab = 'picture' | 'sound' | 'controls' | 'game';
export const SET_TABS: [SetTab, string][] = [
  ['picture', 'Picture'],
  ['sound', 'Sound'],
  ['controls', 'Controls'],
  ['game', 'Game'],
];
const STANDARD: Partial<Settings> = {
  sens: 1,
  invertY: false,
  master: 0.8,
  music: 0.6,
  action: 0.6,
  sfx: 0.9,
  voice: 0.9,
  dari: DARI,
  text: 1,
  map: 'turn',
  names: true,
  still: false,
  way: true,
  season: 'auto',
  hour: 'auto',
  weather: 'auto',
  bright: 1,
  fov: 0,
  pad: 1,
  rumble: true,
  aim: 1,
  help: 1,
  sights: false,
  level: 'normal',
  subs: 1,
  subsBox: false,
  pace: 1,
  shake: 1,
  worn: false,
  moves: 'ours',
  keys: {},
};
/** The folder with the player's own music. */
function mine(row: (t: string, sub?: string) => HTMLElement, g: Game, redraw: () => void) {
  const M = g.audio.mine;
  if (!M) return;
  const r = row('My music', 'Songs from a folder on this computer, for the car radio. They stay here and only you hear them'),
    w = el('div', 'b-mine', r),
    on = M.state === 'ready';
  if (on) el('small', '', w, `${M.name ? `${M.name}: ` : ''}${M.count} ♪`);
  const go = el('button', 'b-btn', w, on ? 'Choose another folder' : M.state === 'asleep' ? 'Bring my music back' : 'Choose my music'),
    note = el('small', '', w);
  go.onclick = () =>
    void M.choose(on).then((a) => {
      if (a === 'ok') return redraw();
      note.textContent =
        a === 'click' ? 'Click it with the mouse. The browser opens your folder only that way' : a === 'empty' ? 'No songs in this folder' : '';
    });
  if (M.state !== 'none')
    el('button', 'b-btn', w, 'Take my music off the radio').onclick = () => {
      M.forget();
      redraw();
    };
}
/** quality: changes the picture quality, which takes a moment. redraw: the sheet again, after a change of its size. */
export function settings(
  s: HTMLElement,
  g: Game,
  tab: SetTab,
  act: { tab(t: SetTab): void; quality(v: Settings['quality']): void; redraw(): void; feel(): void },
) {
  const S = g.settings,
    save = () => {
      looks(S);
      g.saveSettings();
    };
  el('h2', '', s, 'Settings');
  const tabs = el('div', 'b-tabs', s);
  tabs.setAttribute('role', 'tablist');
  for (const [t, n] of SET_TABS) {
    const b = el('button', '', tabs, n);
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(t === tab));
    b.onclick = () => act.tab(t);
  }
  const row = (t: string, sub?: string) => {
    const r = el('div', 'b-row', s),
      a = el('div', '', r, t);
    if (sub) el('small', '', a, sub);
    return r;
  };
  const seg = <T>(t: string, opts: [string, T][], get: () => T, set: (v: T) => void, sub?: string) => {
    const w = el('div', 'b-seg', row(t, sub));
    w.setAttribute('role', 'radiogroup');
    w.setAttribute('aria-label', t);
    const bs = opts.map(([n, v]) => {
      const b = el('button', '', w, n);
      b.setAttribute('role', 'radio');
      b.onclick = () => {
        set(v);
        save();
        mark();
      };
      return b;
    });
    const mark = () => opts.forEach(([, v], i) => bs[i].setAttribute('aria-checked', String(get() === v)));
    mark();
  };
  const rng = (t: string, lo: number, hi: number, step: number, get: () => number, set: (v: number) => void, say: (v: number) => string, sub?: string) => {
    const w = el('div', 'b-rng', row(t, sub)),
      i = el('input', '', w),
      o = el('output', '', w);
    i.type = 'range';
    i.min = String(lo);
    i.max = String(hi);
    i.step = String(step);
    i.setAttribute('aria-label', t);
    i.value = String(get());
    const p = () => {
      i.style.setProperty('--p', `${((+i.value - lo) / (hi - lo)) * 100}%`);
      o.textContent = say(+i.value);
      i.setAttribute('aria-valuetext', o.textContent);
    };
    p();
    i.oninput = () => {
      set(+i.value);
      p();
      save();
    };
  };
  const pct = (v: number) => `${Math.round(v * 100)}%`,
    on: [string, boolean][] = [
      ['On', true],
      ['Off', false],
    ];
  if (tab === 'picture') {
    seg<Settings['quality']>(
      'Picture quality',
      [
        ['Low', 'low'],
        ['Medium', 'medium'],
        ['High', 'high'],
        ['Ultra', 'ultra'],
      ],
      () => S.quality,
      act.quality,
      'Lower it if the game stutters',
    );
    seg(
      'City streets',
      [
        ['Clean', true],
        ['Worn', false],
      ],
      () => !S.worn,
      (v) => tidy(g.engine, !(S.worn = !v)),
      'Kabul with or without its dust, stains, litter and broken kerbs',
    );
    seg(
      'Window',
      [
        ['Window', false],
        ['Full screen', true],
      ],
      () => !!document.fullscreenElement,
      (v) => {
        void (v ? document.documentElement.requestFullscreen() : document.fullscreenElement ? document.exitFullscreen() : Promise.resolve())
          .catch(() => {})
          .then(() => setTimeout(act.redraw, 120));
      },
    );
    rng(
      'Brightness',
      0.7,
      1.4,
      0.05,
      () => S.bright ?? 1,
      (v) => (S.bright = v),
      pct,
      'Turn it up until you can just see the edges of the dark niches',
    );
    rng(
      'Width of the view',
      -6,
      16,
      1,
      () => S.fov ?? 0,
      (v) => (S.fov = v),
      (v) => (v ? `${v > 0 ? '+' : '−'}${Math.abs(v)}°` : 'Normal'),
      'Wider shows more to the sides',
    );
    seg(
      'Camera shake',
      [
        ['Full', 1],
        ['Less', 0.5],
        ['Off', 0],
      ],
      () => S.shake ?? 1,
      (v) => (S.shake = v),
      'How hard hits, shots and blasts shake the view',
    );
    seg(
      'Menu movement',
      [
        ['Full', false],
        ['Calm', true],
      ],
      () => !!S.still,
      (v) => (S.still = v),
      'Calm also stops flashes',
    );
  } else if (tab === 'sound') {
    const vol = (t: string, k: Volume, sub?: string) =>
      rng(
        t,
        0,
        1,
        0.05,
        () => S[k],
        (v) => {
          S[k] = v;
          g.audio.setVolume(k, v);
        },
        (v) => (v ? pct(v) : 'Off'),
        sub,
      );
    vol('Overall volume', 'master');
    vol('Music', 'music');
    vol('Action music', 'action', 'While you hide, fight or flee in Salsal');
    vol('Voices', 'voice');
    vol('Sounds', 'sfx');
    mine(row, g, act.redraw);
  } else if (tab === 'controls') {
    rng(
      'Mouse sensitivity',
      0.2,
      3,
      0.05,
      () => S.sens,
      (v) => (S.sens = v),
      pct,
    );
    seg(
      'Up and down',
      [
        ['Normal', false],
        ['Inverted', true],
      ],
      () => S.invertY,
      (v) => (S.invertY = v),
      'For mouse and controller',
    );
    rng(
      'Controller look speed',
      0.3,
      2.5,
      0.05,
      () => S.pad ?? 1,
      (v) => (S.pad = v),
      pct,
    );
    seg(
      'Controller vibration',
      on,
      () => S.rumble !== false,
      (v) => {
        S.rumble = v;
        if (v) act.feel();
      },
      'Knocks, falls and punches',
    );
    seg(
      'Aiming a gun',
      [
        ['Over the shoulder', false],
        ['Through the sights', true],
      ],
      () => !!S.sights,
      (v) => (S.sights = v),
      'You can also change it while you aim',
    );
    rng(
      'Aiming speed',
      0.3,
      2,
      0.05,
      () => S.aim ?? 1,
      (v) => (S.aim = v),
      pct,
      'How fast the view turns while you aim a gun',
    );
    seg(
      'Aim help',
      [
        ['Off', 0],
        ['Normal', 1],
        ['Strong', 1.5],
      ],
      () => S.help ?? 1,
      (v) => (S.help = v),
      'The view slows down on an enemy, and a very near miss still hits',
    );
  } else {
    seg<NonNullable<Settings['moves']>>(
      'Movements',
      [
        ['Ours', 'ours'],
        ['Ajian', 'ajian'],
      ],
      () => S.moves ?? 'ours',
      (v) => {
        S.moves = v;
        void import('../ajian').then((a) => a.moves(g, v === 'ajian'));
      },
      'How everybody walks, climbs and works. For a comparison, it changes at once',
    );
    seg<Level>(
      'Gun fights',
      [
        ['Easy', 'easy'],
        ['Normal', 'normal'],
        ['Hard', 'hard'],
      ],
      () => S.level ?? 'normal',
      (v) => (S.level = v),
      'How fast and accurate enemies are',
    );
    seg(
      'Text size',
      [
        ['Small', 0.9],
        ['Normal', 1],
        ['Large', 1.15],
      ],
      () => S.text ?? 1,
      (v) => {
        S.text = v;
        looks(S);
        act.redraw();
      },
    );
    seg(
      'Text speed',
      [
        ['Very slow', 2],
        ['Slow', 1.45],
        ['Normal', 1],
        ['Fast', 0.7],
      ],
      () => S.pace ?? 1,
      (v) => (S.pace = v),
      'How long spoken lines and notices stay',
    );
    seg(
      'Subtitle size',
      [
        ['Small', 0.85],
        ['Normal', 1],
        ['Large', 1.25],
      ],
      () => S.subs ?? 1,
      (v) => (S.subs = v),
    );
    seg(
      'Subtitle background',
      on,
      () => !!S.subsBox,
      (v) => (S.subsBox = v),
    );
    seg(
      'Dari',
      on,
      () => S.dari,
      (v) => {
        S.dari = v;
        act.redraw();
      },
      'Beside the English, everywhere',
    );
    seg<NonNullable<Settings['map']>>(
      'Small map',
      [
        ['Turns with you', 'turn'],
        ['North is up', 'north'],
        ['Off', 'off'],
      ],
      () => S.map ?? 'turn',
      (v) => (S.map = v),
    );
    seg(
      'Way on the ground',
      on,
      () => S.way !== false,
      (v) => (S.way = v),
      'Arrows that lead to a far goal in a mission',
    );
    seg(
      'Place names',
      on,
      () => S.names !== false,
      (v) => (S.names = v),
      'The quarter, road or place you are in',
    );
    seg<NonNullable<Settings['season']>>(
      'Season',
      [
        ['Changes', 'auto'],
        ['Spring', 'spring'],
        ['Summer', 'summer'],
        ['Autumn', 'autumn'],
        ['Winter', 'winter'],
      ],
      () => S.season ?? 'auto',
      (v) => {
        S.season = v;
        g.sky.leaves.rush = v !== 'auto' && v !== 'summer'; /* bare trees are made at once, so none stands golden in the snow */
      },
      'For free play. The story keeps its own',
    );
    seg<NonNullable<Settings['hour']>>(
      'Time of day',
      [
        ['Runs', 'auto'],
        ['Dawn', 'dawn'],
        ['Morning', 'morning'],
        ['Noon', 'noon'],
        ['Afternoon', 'afternoon'],
        ['Golden hour', 'golden'],
        ['Sunset', 'sunset'],
        ['Dusk', 'dusk'],
        ['Night', 'night'],
      ],
      () => S.hour ?? 'auto',
      (v) => {
        S.hour = v;
        g.sky.picked();
      },
      'For free play. The clock stands still at the hour you pick',
    );
    seg<NonNullable<Settings['weather']>>(
      'Weather',
      [
        ['Changes', 'auto'],
        ['Clear', 'clear'],
        ['Clouds', 'fair'],
        ['Windy', 'windy'],
        ['Rain', 'shower'],
        ['After rain', 'fresh'],
        ['Storm', 'storm'],
        ['Fog', 'fog'],
        ['Dust', 'dust'],
        ['Snow', 'snow'],
        ['Blizzard', 'blizzard'],
      ],
      () => S.weather ?? 'auto',
      (v) => {
        S.weather = v;
        g.sky.picked();
      },
      'For free play',
    );
  }
  const back = el('button', 'b-btn', s, 'Back to the standard settings');
  back.onclick = () => {
    Object.assign(S, STANDARD);
    tidy(g.engine, !S.worn);
    void import('../ajian').then((a) => a.moves(g, false));
    useKeys({});
    for (const k of ['master', 'music', 'action', 'sfx', 'voice'] as const) g.audio.setVolume(k, S[k]);
    save();
    act.redraw();
    act.quality('high');
  };
}
