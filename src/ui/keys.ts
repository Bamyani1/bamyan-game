/** Key names on screen: the keyboard, or the buttons of the controller in hand. */
import { cap } from '../core/keymap';
/** With a gun in hand or at the wheel some buttons do other work, and texts name those. */
const CAR: Record<string, string> = { W: 'RT', S: 'LT' },
  GUN: Record<string, string> = { R: 'RB', '1': 'D-pad left', '2': 'D-pad up', '3': 'D-pad right' };
export type Doing = '' | 'gun' | 'car';
let doing: Doing = '';
export const hands = (d: Doing) => {
  doing = d;
};
const padOf = (k: string): string | undefined => (doing === 'car' ? CAR[k] : doing === 'gun' || /\d/.test(k) ? GUN[k] : undefined) ?? KEY[k];
const KEY: Record<string, string> = {
  E: 'Y',
  F: 'X',
  C: 'B',
  X: 'B',
  Space: 'A',
  Enter: 'A',
  Q: 'LB',
  H: 'RB',
  R: 'RT',
  V: 'R3',
  Shift: 'L3',
  M: 'View',
  Esc: 'Menu',
  J: 'D-pad up',
  Z: 'D-pad down',
  T: 'D-pad left',
  P: 'D-pad right',
  W: 'Stick up',
  S: 'Stick down',
  A: 'Stick left',
  D: 'Stick right',
};
const SONY: Record<string, string> = { A: '✕', B: '○', X: '□', Y: '△', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', View: 'Create', Menu: 'Options' };
export const sony = () => /054c|\b54c-|dualsense|dualshock|playstation/i.test(navigator.getGamepads?.().find((g) => g?.connected)?.id ?? '');
/** An Xbox name in the style of the controller that is connected. */
export const button = (b: string) => (sony() ? (SONY[b] ?? b) : b);
export const key = (k: string, pad: boolean) => {
  const b = pad ? padOf(k) : undefined;
  return b ? button(b) : cap(k);
};
/** Kenney's pictures for what a drawn keycap can't say: the mouse and the controller. */
const PICS = import.meta.glob('./keypics/*.svg', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>,
  MICE: Record<string, string> = { 'Left click': 'mouse_left', 'Right click': 'mouse_right', Scroll: 'mouse_scroll', Mouse: 'mouse_move' },
  PADS: Record<string, string> = {
    ...Object.fromEntries('ABXY'.split('').map((k) => [k, `xbox_button_color_${k.toLowerCase()}`])),
    ...Object.fromEntries(['LB', 'RB', 'LT', 'RT'].map((k) => [k, `xbox_${k.toLowerCase()}`])),
    ...Object.fromEntries(['up', 'down', 'left', 'right'].flatMap((k) => [[`D-pad ${k}`, `xbox_dpad_${k}`], [`Stick ${k}`, `xbox_stick_l_${k}`]])),
    View: 'xbox_button_view',
    Menu: 'xbox_button_menu',
    L3: 'xbox_stick_l_press',
    R3: 'xbox_stick_r_press',
    Stick: 'xbox_stick_l',
    'Left stick': 'xbox_stick_l',
    'Right stick': 'xbox_stick_r',
  };
/** Draws one key: its picture where there is one, else its name on a keycap. */
export const face = (e: HTMLElement, name: string, pad: boolean) => {
  if (e.dataset.key === name + pad) return;
  e.dataset.key = name + pad;
  const f = (pad ? PADS : MICE)[name] ?? (pad ? undefined : MICE[name[0].toUpperCase() + name.slice(1)]),
    pic = f && PICS[`./keypics/${f}.svg`];
  e.classList.toggle('pic', !!pic);
  if (pic) {
    e.innerHTML = pic.replace('<svg ', '<svg viewBox="0 0 64 64" ').replace(/#FFFFFF/gi, '#f4eedf').replace(/#E73246/gi, '#ffa432');
    e.setAttribute('aria-label', name);
  } else e.textContent = name;
};
const lines = (t: string) => t.split(/(?<=[.!?])\s+/),
  bare = (t: string) => t.replace(/\.$/, ''),
  /* with its keys in braces, however the text names them */ keysOf = (t: string, pad: boolean) => (/\{/.test(marked(t, pad)) ? marked(bare(t), pad) : ''),
  trim = (t: string) =>
    FA.test(t)
      ? t
      : t
          .replace(/^(.*\}[,\s]+[^:{]+|[A-Z]\w+ (?!\{).*\}): .*$/, '$1')
          .replace(/^Press (?=\{)/, '')
          .replace(/, (?:then )?(hold )?(?=\{)/g, (_, h) => '\u2003' + (h ? 'Hold ' : ''))
          .replace(/\}(?:: | to | is )(\w)/g, (_, c) => '} ' + c.toUpperCase());
/** Of a notice: the sentence with a key, or the first one. */
export const lead = (t: string) => {
  const l = lines(t);
  return l.length < 2 ? t : bare(l.find((q) => keysOf(q, false)) ?? l[0]);
};
/** A lesson as keys and a word or two: "Hold {Shift} to run" becomes "Hold {Shift} Run". */
export const lesson = (e: HTMLElement, t: string, pad: boolean) => {
  const l = lines(t)
    .map((q) => keysOf(q, pad))
    .filter(Boolean);
  put(e, l.length ? l.map(trim).join('\u2003') : lead(t), pad);
};
/** What of the second line of a goal has to stand on the screen: a key that no prompt shows, a number, or two or three words. The rest waits for the reminder. */
export const gist = (e: HTMLElement, t: string, pad: boolean) => {
  const l = lines(t).filter((q) => (keysOf(q, pad) && !/[Pp]ress \{?[EF]\b/.test(q)) || /[\d۰-۹]/.test(q.replace(/\{\w+\}/g, '')));
  put(e, l.length ? l.map((q) => trim(marked(bare(q), pad))).join('\u2003') : t.split(' ').length < 4 && !keysOf(t, pad) ? bare(t) : '', pad);
  return !!e.childNodes.length;
};
const LINES: [RegExp, string][] = [
  [/Press N and/g, 'Press {LB} {RB} and'],
  [/Press B to eat or drink/, 'D-pad up opens your bag'],
  [/\b(?:[BGJ]|Esc) closes the (\w+)/, '{B} closes the $1'],
  [
    /Click the map to set a marker.*M closes the map\./,
    '{X} sets a marker in the middle of the map. Right stick to move, {RT} and {LT} to zoom. {B} closes the map.',
  ],
  [/Esc to leave/, '{B} to leave'],
  [/\bShift for a trot/, '{L3} for a trot'],
  [/\bG opens the book/, 'D-pad up opens the book'],
  [/\bB opens your bag/, 'D-pad up opens the journal and your bag'],
  [/a taxi with T\b/, 'a taxi with D-pad left'],
  [/V changes the camera\. M opens the map/, '{R3} changes the camera. {View} opens the map'],
  [
    /Hold S and press Space to jump down a few metres\. W up, A and D sideways/,
    'Left stick down and {A} to jump down a few metres. Left stick up to climb, left and right to go sideways',
  ],
  [
    /Hold W: Basir pulls\. Let go when the wind comes\. A and D sideways/,
    'Left stick up: Basir pulls. Let go when the wind comes. Left and right to go sideways',
  ],
  [/Scroll to zoom while/, '{RB} and {LB} zoom while'],
  [/\bPress R\b/, 'Press {LB}'],
  [/W A S D to walk, mouse to look, Shift to run/, 'Left stick to walk, right stick to look, {L3} to run'],
  [/W to go, S to brake, Space for the handbrake/, '{RT} to go, {LT} to brake, {A} for the handbrake'],
  [/Left click to punch, right click to hit hard, Q to guard/, '{RT} to punch, {LT} to hit hard, {LB} to guard'],
  [/P raises and lowers it\. Scroll to zoom, click to take a picture/, 'D-pad right raises and lowers it. {RB} and {LB} zoom, {RT} takes a picture'],
  [/P for the camera, click to take a picture/, 'D-pad right for the camera, {RT} to take a picture'],
  [
    /Click or E to take the picture\. Scroll to zoom\. P to lower the camera/,
    '{RT} to take the picture. {RB} and {LB} to zoom. D-pad right to lower the camera',
  ],
  [/Click or E takes the picture\. Scroll zooms\./, '{RT} takes the picture. {RB} and {LB} zoom.'],
  [/Z and X change the time\./, 'D-pad down and up change the time.'],
  [/T changes the blur\. P lowers the camera/, 'D-pad left changes the blur. D-pad right lowers the camera'],
  [/\bC to crouch/, '{B} to crouch'],
  [/[Rr]ight click/g, '{LT}'],
  [/\b([Hh]old|[Pp]ress) 1\b/, '$1 {D-pad left}'],
  [/\b([Hh]old|[Pp]ress) 2\b/, '$1 {D-pad up}'],
  [/\b([Hh]old|[Pp]ress) 3\b/, '$1 {D-pad right}'],
  [/[Ll]eft click/g, '{RT}'],
  [/\bA and D\b/, '{Stick}'],
];
/** The hint with its keys in braces, for the keyboard or the controller. */
/** Dari hints name each key in braces themselves. */ const FA = /[\u0600-\u06ff]/,
  MOUSE: Record<string, [string, string]> = {
    Click: ['Left click', 'RT'],
    RightClick: ['Right click', 'LT'],
    Scroll: ['Scroll', 'RB LB'],
    NextGun: ['Scroll', 'Y'],
    Mouse: ['Mouse', 'Right_stick'],
    Move: ['Move', 'Left_stick'],
  };
function marked(t: string, pad: boolean) {
  if (FA.test(t) || /\{\w+\}/.test(t))
    return (pad ? t.replace(/\{W\}\{A\}\{S\}\{D\}/g, '{Move}') : t).replace(
      /\{(\w+)\}/g,
      (_, k) =>
        `{${
          MOUSE[k]
            ? MOUSE[k][+pad]
                .split(' ')
                .map((q) => (pad ? button(q).replace('_', ' ') : q))
                .join(' ')
            : key(k, pad)
        }}`,
    );
  if (!pad)
    return t
      .replace(/\bW A S D\b/g, '{W}{A}{S}{D}')
      .replace(/\bA and D\b/g, '{A} and {D}')
      .replace(/(?<![{\w])(Shift|Space|Enter|Esc|[Ll]eft click|[Rr]ight click|[B-HJ-Z])(?![}\w'’])/g, '{$1}')
      .replace(/\{(\w+)\}/g, (_, k) => `{${cap(k)}}`);
  for (const [r, s] of LINES) t = t.replace(r, s);
  return t
    .replace(/\b([Pp]ress) ([A-Z])\b/g, (m, p, k) => (padOf(k) ? `${p} {${padOf(k)}}` : m))
    .replace(/(?<![{\w-])(Shift|Space|[B-HJ-Z])(?![}\w'’-])/g, (m, k) => (padOf(k) ? `{${padOf(k)}}` : m) /* any other key by its name */)
    .replace(/\{([^}]+)\}/g, (_, b) => `{${button(b)}}`)
    .replace(/(?<!\{)(?:D-pad (?:up|down|left|right)|(?:[Ll]eft|[Rr]ight) stick)/g, '{$&}');
}
/** A hint that names keys, as plain text. */
export const hint = (t: string, pad: boolean) => marked(t, pad).replace(/\}\{/g, ' ').replace(/[{}]/g, '');
/** The same on screen, with every key drawn as a key. */
export const keyed = (e: HTMLElement, t: string | undefined, pad: boolean) => put(e, marked(t ?? '', pad), pad);
/** Keys that are named for this device already. */ export const drawn = (e: HTMLElement, t: string, pad: boolean) =>
  put(
    e,
    t.replace(/\{([^}]+)\}/g, (_, k) => `{${pad ? button(k) : cap(k)}}`),
    pad,
  );
function put(e: HTMLElement, t: string, pad: boolean) {
  e.textContent = '';
  const rtl = FA.test(t);
  let row: HTMLElement | null = null;
  t.split(/\{([^}]+)\}/).forEach((q, i) => {
    if (!q) return;
    if (i % 2) {
      const k = document.createElement('span');
      k.className = 'b-key sm';
      face(k, q, pad);
      /* keys that stand together keep their order in a line that runs from the right: W A S D, not D S A W */ if (rtl) {
        if (!row) {
          row = document.createElement('bdi');
          row.dir = 'ltr';
          row.style.whiteSpace = 'nowrap';
          e.append(row);
        }
        row.append(k);
      } else e.append(k);
    } else {
      row = null;
      e.append(q);
    }
  });
  return e;
}
