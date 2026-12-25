import type { Pair } from '../../../../core/read';
import { digits } from '../../../../core/read';
import { C } from '../../../../ui/kilim';
import { keyed } from '../../../../ui/keys';
import type { Run } from '../../../run';
import { FAULTS, stops, type Fault } from '../../pieces/faults';
import { ends, line } from './street';
import { CARD, NAMES } from './words';
/** The drawn street: what he breaks on a truck, and where on the real map it will stop. */
const CSS = `
.f-card{position:absolute;inset:0;display:grid;place-items:center;background:rgba(18,12,6,.55);z-index:3}
.f-card>div{width:62rem;max-width:94vw;padding:1rem 1.6rem .9rem;background:${C.plaster};color:${C.soot};box-shadow:0 0 0 .3rem ${C.madder},0 0 0 .5rem ${C.ochre},0 1rem 3rem rgba(0,0,0,.6);font:500 1.06rem/1.4 'Alegreya Sans'}
.f-card h3{margin:0;font:600 1.5rem/1.3 Kufi;display:flex;justify-content:space-between;gap:1rem}.f-card .fa{font-family:Vazirmatn;font-weight:500}
.f-card p{margin:.15rem 0 0;display:flex;justify-content:space-between;gap:1.5rem}.f-card canvas{display:block;width:100%;margin:.5rem 0 .4rem}
.f-row{display:grid;grid-template-columns:2.6rem 1fr 1.12fr;gap:.2rem .8rem;align-items:center;padding:.18rem .6rem;border:.14rem solid transparent}.f-row.on{border-color:${C.madder};background:rgba(220,154,53,.24)}.f-row b{display:block;font-weight:700}.f-row .fa{text-align:right}
.f-card .f-tip{min-height:1.6rem;margin-top:.35rem;color:${C.madder};font-weight:700}.f-foot{display:flex;gap:2.2rem;margin-top:.35rem;align-items:center}.f-foot .fa{margin-left:.5rem}`;
const el = (tag: string, cls: string, parent?: Element, text?: string) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent?.append(e);
  return e;
};
/** Turned so that the top of the street is on the left: right is south, up is east. */
const Z0 = -1000,
  Z1 = -545,
  X0 = -1786,
  X1 = -1632,
  W = 1560,
  H = Math.round((W * (X1 - X0)) / (Z1 - Z0));
/** Asks for the fault of truck `i`; null when he goes back without choosing. */
export async function choose(m: Run, i: number, faults: readonly (Fault | null)[], crew: readonly number[]): Promise<Fault | null> {
  const g = m.g,
    d = g.settings.dari,
    pad = () => g.input.usingPad,
    root = el('div', 'f-card'),
    css = el('style', '', root),
    box = el('div', '', root);
  css.textContent = CSS;
  const two = (p: Element, t: Pair, tag = 'span') => {
    keyed(el(tag, '', p) as HTMLElement, t[0], pad());
    if (d) keyed(el(tag, 'fa', p) as HTMLElement, t[1], pad());
  };
  two(el('h3', '', box), CARD.head(i + 1));
  two(el('p', '', box), CARD.ask);
  const cv = el('canvas', '', box) as HTMLCanvasElement;
  cv.width = W;
  cv.height = H;
  const rows = FAULTS.map((f, k) => {
    const r = el('div', 'f-row', box);
    keyed(el('span', '', r) as HTMLElement, `{${k + 1}}`, pad());
    const [t, s] = CARD.fault[f],
      a = el('div', '', r);
    el('b', '', a, t[0]);
    el('span', '', a, s[0]);
    const b = el('div', d ? 'fa' : '', r);
    if (d) {
      el('b', '', b, t[1]);
      el('span', '', b, s[1]);
    }
    return r;
  });
  const tip = el('p', 'f-tip', box),
    foot = el('div', 'f-foot', box);
  for (const t of CARD.foot) two(el('span', '', foot), pad() ? (t.map((w) => w?.replace('{X}', '{C}')) as Pair) : t);
  /* the fault that no other truck has yet is offered first */ let at = FAULTS.indexOf(faults[i] ?? FAULTS.filter((f) => !faults.includes(f)).at(-1) ?? 'hose');
  const show = () => {
    rows.forEach((r, k) => r.classList.toggle('on', k === at));
    const plan = faults.map((f, k) => (k === i ? FAULTS[at] : f));
    draw(m, cv, plan, i, crew);
    tip.textContent = '';
    const s = stops(plan, ends(m)),
      own = ends(m)[FAULTS[at]],
      front = i > 0 && s[i] < own - 1 ? i - 1 : -1,
      back = front < 0 ? s.findIndex((q, k) => k > i && plan[k] !== null && q < ends(m)[plan[k]!] - 1) : -1;
    two(tip, front >= 0 ? CARD.behind(front + 1, i + 1) : back > 0 ? CARD.behind(i + 1, back + 1) : CARD.alone(crew[i]));
  };
  show();
  g.ui.over(root);
  g.ui.hud(false);
  g.player.setControl(false);
  let open = true;
  const shut = () => {
    if (!open) return;
    open = false;
    g.ui.over(null);
    g.ui.hud(true);
    g.player.setControl(true);
  };
  m.after(shut, true);
  g.audio.play('sheet', { vol: 0.7 });
  let out: Fault | null | undefined,
    t = 0;
  try {
    await m.until((dt) => {
      t += dt;
      const I = g.input;
      for (let k = 0; k < 3; k++)
        if (I.pressed('Digit' + (k + 1)) && k !== at) {
          at = k;
          g.audio.play('ui_click');
          show();
        }
      if (t > 0.35 && (I.pressed('KeyE') || I.pressed('Enter'))) out = FAULTS[at];
      else if (I.pressed('KeyX') || I.pressed('KeyC')) out = null;
      return out !== undefined;
    });
  } finally {
    shut();
  }
  return out ?? null;
}
function draw(m: Run, cv: HTMLCanvasElement, plan: readonly (Fault | null)[], own: number, crew: readonly number[]) {
  const x = cv.getContext('2d')!,
    k = W / (Z1 - Z0),
    X = (wz: number) => (wz - Z0) * k,
    Y = (wx: number) => (X1 - wx) * k,
    L = line(m),
    E = ends(m),
    s = stops(plan, E),
    d = m.g.settings.dari;
  x.fillStyle = '#e6d5ae';
  x.fillRect(0, 0, W, H);
  /* the houses of the real map */ x.fillStyle = '#b08a5a';
  for (const b of m.g.world.buildings) {
    const p = b.p;
    if (p[1] < Z0 - 30 || p[1] > Z1 + 30 || p[0] < X0 - 30 || p[0] > X1 + 30) continue;
    x.beginPath();
    for (let i = 0; i < p.length; i += 2) x.lineTo(X(p[i + 1]), Y(p[i]));
    x.fill();
  }
  const a = L.at(E.hose),
    r = 34 * k,
    q = x.createRadialGradient(X(a.z), Y(a.x), 0, X(a.z), Y(a.x), r);
  q.addColorStop(0, '#f6e2a0');
  q.addColorStop(1, 'rgba(246,226,160,0)');
  x.fillStyle = q;
  x.fillRect(X(a.z) - r, Y(a.x) - r, r * 2, r * 2);
  const path = (from: number, to: number) => {
    x.beginPath();
    for (let i = Math.max(0, from); i <= to; i += 4) {
      const p = L.at(i);
      x.lineTo(X(p.z), Y(p.x));
    }
  };
  x.lineCap = x.lineJoin = 'round';
  path(0, L.len);
  x.strokeStyle = C.walnut;
  x.lineWidth = 6.4 * k;
  x.stroke();
  x.strokeStyle = '#fbf4e2';
  x.lineWidth = 4.6 * k;
  x.stroke();
  path(E.drum - 22, E.drum + 10);
  x.strokeStyle = '#a9d4e6';
  x.stroke();
  const text = (t: Pair, X1: number, Y1: number, size: number, col: string, al: CanvasTextAlign = 'center') => {
    x.textAlign = al;
    x.lineWidth = 7;
    x.strokeStyle = 'rgba(234,223,201,.92)';
    x.fillStyle = col;
    for (const [i, w] of (d ? t : [t[0]]).entries()) {
      x.font = i ? `600 ${size - 3}px Vazirmatn` : `600 ${size}px Kufi`;
      if (!w) continue;
      x.strokeText(w, X1, Y1 + i * size * 1.25);
      x.fillText(w, X1, Y1 + i * size * 1.25);
    }
  };
  for (const f of FAULTS) {
    const p = L.at(E[f]);
    text(NAMES[f], X(p.z), Math.min(H - 48, Y(p.x) + 74), 27, C.lapis);
  }
  text(CARD.up, 18, 36, 24, C.walnut, 'left');
  text(CARD.down, W - 18, 262, 24, C.walnut, 'right');
  /* north is on the left */ x.save();
  x.translate(44, H - 40);
  x.strokeStyle = x.fillStyle = C.walnut;
  x.lineWidth = 4;
  x.beginPath();
  x.moveTo(34, 0);
  x.lineTo(-10, 0);
  x.stroke();
  x.beginPath();
  x.moveTo(-26, 0);
  x.lineTo(-6, -10);
  x.lineTo(-6, 10);
  x.fill();
  x.font = '600 24px Kufi';
  x.textAlign = 'left';
  x.fillText('N', 44, 9);
  x.restore();
  s.forEach((e, i) => {
    if (!plan[i] || !Number.isFinite(e)) return;
    const p = L.at(e),
      u = X(p.z),
      v = Y(p.x),
      me = i === own;
    x.save();
    x.translate(u, v);
    x.rotate(Math.atan2(-Math.sin(p.yaw), Math.cos(p.yaw)));
    x.fillStyle = me ? C.madder : C.night;
    x.strokeStyle = '#fff';
    x.lineWidth = 4;
    x.beginPath();
    x.roundRect(-6 * k, -2.9 * k, 12 * k, 5.8 * k, 7);
    x.fill();
    x.stroke();
    x.restore();
    const up = 46 + (i % 2) * 74,
      side = v < 150;
    if (!side) {
      x.strokeStyle = me ? C.madder : C.night;
      x.lineWidth = 4;
      x.beginPath();
      x.moveTo(u, v - 8);
      x.lineTo(u, v - up);
      x.stroke();
    }
    text(
      [`${CARD.truck[0]} ${i + 1}: ${CARD.guards(crew[i])[0]}`, `${CARD.truck[1]} ${digits(i + 1)}: ${CARD.guards(crew[i])[1]}`],
      side ? u - 190 : Math.min(W - 130, u),
      side ? 34 + (s.length - 1 - i) * 66 : v - up - 34,
      27,
      me ? C.madder : C.night,
    );
  });
}
