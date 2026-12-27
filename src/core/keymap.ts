/** The player's own keys. The game always asks for its standard keys (KeyE, Space); this says which key on the keyboard does that work now, and what is written on it. */
export type Own = Record<string, string>;
declare module './types' {
  interface Settings {
    /** own keys: standard code to the code that does it now */ keys?: Own;
  }
}
/** What can be moved to another key, by its standard code. */
export const MOVABLE: [string, [string, string][]][] = [
  [
    'Moving',
    [
      ['KeyW', 'Forward, accelerate'],
      ['KeyS', 'Back, brake'],
      ['KeyA', 'Left'],
      ['KeyD', 'Right'],
      ['ShiftLeft', 'Run'],
      ['Space', 'Jump, handbrake'],
      ['KeyC', 'Crouch'],
      ['KeyZ', 'Sit down, next song'],
    ],
  ],
  [
    'Doing',
    [
      ['KeyE', 'Talk, take, use'],
      ['KeyF', 'Get in or out'],
      ['KeyQ', 'Guard, second action'],
      ['KeyR', 'Reset a vehicle, third action'],
      ['KeyX', 'Leave, look back'],
      ['KeyH', 'Horn'],
      ['KeyN', 'Radio, friends wait or come'],
      ['KeyT', 'Taxi work, blur'],
    ],
  ],
  [
    'Looking',
    [
      ['KeyM', 'Map'],
      ['KeyJ', 'Journal'],
      ['KeyB', 'Bag'],
      ['KeyG', 'Guide book'],
      ['KeyP', 'Camera'],
      ['KeyV', 'Change the view'],
    ],
  ],
];
const ALL = MOVABLE.flatMap(([, l]) => l.map(([c]) => c));
let own: Own = {},
  back = new Map<string, string>(),
  layout: { get(c: string): string | undefined } | undefined;
void (navigator as unknown as { keyboard?: { getLayoutMap?(): Promise<typeof layout> } }).keyboard?.getLayoutMap?.().then(
  (m) => {
    layout = m;
  },
  () => {},
);
/** The key that does the work of a standard key. */
export const keyFor = (std: string) => own[std] ?? std;
/** The standard key that a pressed key stands for; empty when its work was moved away. */
export const standard = (code: string) => back.get(code) ?? (ALL.includes(code) ? '' : code);
export function useKeys(k: Own | undefined) {
  own = {};
  for (const c of ALL) if (typeof k?.[c] === 'string' && k[c] !== c && allowed(k[c])) own[c] = k[c];
  if (new Set(ALL.map(keyFor)).size < ALL.length) own = {};
  /* two for one key: not from here */ back = new Map(ALL.map((c) => [keyFor(c), c]));
}
/** Escape, Enter, arrows and numbers have fixed work, and the browser keeps Ctrl, Alt and Cmd for itself. */
export const allowed = (code: string) =>
  /^(Key[A-Z]|Shift(Left|Right)|Space|Tab|CapsLock|Backquote|Bracket(Left|Right)|Semicolon|Quote|Comma|Period|Slash|Backslash|IntlBackslash|Numpad\d)$/.test(
    code,
  );
/** Gives a work to a key. If the key had other work, the two change places. Returns the work that moved. */
export function give(std: string, code: string): { keys: Own; moved: string | null } {
  const was = keyFor(std),
    other = ALL.find((c) => c !== std && keyFor(c) === code) ?? null,
    k: Own = { ...own, [std]: code };
  if (other) k[other] = was;
  useKeys(k);
  return { keys: { ...own }, moved: other };
}
const NAME: Record<string, string> = {
  ShiftLeft: 'Shift',
  ShiftRight: 'Right Shift',
  Space: 'Space',
  CapsLock: 'Caps',
  Backquote: '`',
  BracketLeft: '[',
  BracketRight: ']',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backslash: '\\',
  IntlBackslash: '<',
};
/** What is written on a key, on this keyboard. */
export const written = (code: string) => {
  const l = /^(Shift|Space|Tab|Caps|Numpad)/.test(code) ? undefined : layout?.get(code);
  return l ? l.toUpperCase() : (NAME[code] ?? code.replace(/^Key/, '').replace(/^Numpad/, 'Num '));
};
/** The name of a standard key in a text, as the key that does it now: E, Shift, Space. */
export const cap = (k: string) =>
  /^[A-Z]$/.test(k) ? written(keyFor('Key' + k)) : k === 'Shift' ? written(keyFor('ShiftLeft')) : k === 'Space' ? written(keyFor('Space')) : k;
