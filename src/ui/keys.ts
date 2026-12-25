/** Key names on screen: the keyboard, or the buttons of the controller in hand. */
import { cap } from '../core/keymap';
const KEY: Record<string, string> = { E: 'Y', F: 'X', C: 'B', X: 'B', Space: 'A', Enter: 'A', Q: 'LB', H: 'RB', R: 'RT', V: 'R3', Shift: 'L3', M: 'View', Esc: 'Menu', J: 'D-pad up', Z: 'D-pad down', T: 'D-pad left', P: 'D-pad right', W: 'Stick up', S: 'Stick down', A: 'Stick left', D: 'Stick right' };
const SONY: Record<string, string> = { A: '✕', B: '○', X: '□', Y: '△', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', View: 'Create', Menu: 'Options' };
export const sony = () => /054c|\b54c-|dualsense|dualshock|playstation/i.test(navigator.getGamepads?.().find((g) => g?.connected)?.id ?? '');
/** An Xbox name in the style of the controller that is connected. */
export const button = (b: string) => (sony() ? (SONY[b] ?? b) : b);
export const key = (k: string, pad: boolean) => (pad && KEY[k] ? button(KEY[k]) : cap(k));
const LINES: [RegExp, string][] = [
  [/Press B to eat or drink/, 'D-pad up opens your bag'],
  [/\b(?:[BGJ]|Esc) closes the (\w+)/, '{B} closes the $1'], [/Click the map to set a marker.*M closes the map\./, '{X} sets a marker in the middle of the map. Right stick to move, {RT} and {LT} to zoom. {B} closes the map.'], [/Esc to leave/, '{B} to leave'], [/\bShift for a trot/, '{L3} for a trot'], [/\bG opens the book/, 'D-pad up opens the book'], [/\bB opens your bag/, 'D-pad up opens the journal and your bag'], [/a taxi with T\b/, 'a taxi with D-pad left'], [/V changes the camera\. M opens the map/, '{R3} changes the camera. {View} opens the map'],
  [/Hold S and press Space to jump down a few metres\. W up, A and D sideways/, 'Left stick down and {A} to jump down a few metres. Left stick up to climb, left and right to go sideways'], [/Hold W: Basir pulls\. Let go when the wind comes\. A and D sideways/, 'Left stick up: Basir pulls. Let go when the wind comes. Left and right to go sideways'], [/Scroll to zoom while/, '{RB} and {LB} zoom while'],
  [/\bPress R\b/, 'Press {LB}'], [/W A S D to walk, mouse to look, Shift to run/, 'Left stick to walk, right stick to look, {L3} to run'], [/W to go, S to brake, Space for the handbrake/, '{RT} to go, {LT} to brake, {A} for the handbrake'],
  [/Left click to punch, right click to hit hard, Q to guard/, '{RT} to punch, {LT} to hit hard, {LB} to guard'], [/P raises and lowers it\. Scroll to zoom, click to take a picture/, 'D-pad right raises and lowers it. {RB} and {LB} zoom, {RT} takes a picture'],
  [/P for the camera, click to take a picture/, 'D-pad right for the camera, {RT} to take a picture'], [/Click or E to take the picture\. Scroll to zoom\. P to lower the camera/, '{RT} to take the picture. {RB} and {LB} to zoom. D-pad right to lower the camera'],
  [/Click or E takes the picture\. Scroll zooms\./, '{RT} takes the picture. {RB} and {LB} zoom.'], [/Z and X turn the hours\./, 'D-pad down and up turn the hours.'], [/T changes the blur\. P lowers the camera/, 'D-pad left changes the blur. D-pad right lowers the camera'], [/\bC to crouch/, '{B} to crouch'],
];
/** The hint with its keys in braces, for the keyboard or the controller. */
/** Dari hints name each key in braces themselves. */ const FA = /[\u0600-\u06ff]/, MOUSE: Record<string, [string, string]> = { Click: ['Left click', 'RT'], RightClick: ['Right click', 'LT'], Scroll: ['Scroll', 'RB LB'] };
function marked(t: string, pad: boolean) {
  if (FA.test(t)) return t.replace(/\{(\w+)\}/g, (_, k) => `{${MOUSE[k] ? MOUSE[k][+pad].split(' ').map((q) => (pad ? button(q) : q)).join(' ') : key(k, pad)}}`);
  if (!pad) return t.replace(/\bW A S D\b/g, '{W}{A}{S}{D}').replace(/\bA and D\b/g, '{A} and {D}').replace(/(?<![{\w])(Shift|Space|Enter|Esc|[Ll]eft click|[Rr]ight click|[B-HJ-Z])(?![}\w'’])/g, '{$1}').replace(/\{(\w+)\}/g, (_, k) => `{${cap(k)}}`);
  for (const [r, s] of LINES) t = t.replace(r, s); return t.replace(/\b([Pp]ress) ([A-Z])\b/g, (m, p, k) => (KEY[k] ? `${p} {${KEY[k]}}` : m)).replace(/(?<![{\w-])(Shift|Space|[B-HJ-Z])(?![}\w'’-])/g, (m, k) => (KEY[k] ? `{${KEY[k]}}` : m) /* any other key by its name */).replace(/\{([^}]+)\}/g, (_, b) => `{${button(b)}}`).replace(/(?<!\{)(?:D-pad (?:up|down|left|right)|(?:[Ll]eft|[Rr]ight) stick)/g, '{$&}');
}
/** A hint that names keys, as plain text. */
export const hint = (t: string, pad: boolean) => marked(t, pad).replace(/\}\{/g, ' ').replace(/[{}]/g, '');
/** The same on screen, with every key drawn as a key. */
export function keyed(e: HTMLElement, t: string, pad: boolean) { e.textContent = ''; marked(t, pad).split(/\{([^}]+)\}/).forEach((q, i) => { if (!q) return; if (i % 2) { const k = document.createElement('span'); k.className = 'b-key sm'; k.textContent = q; e.append(k); } else e.append(q); }); return e; }
