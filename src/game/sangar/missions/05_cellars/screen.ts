import type { Pair } from '../../../../core/read';
import type { Game } from '../../../../core/types';
import { SEVEN } from '../../pieces/cellar';
import { CELLAR, CHART, SCALE, type Pick } from './words';
/** What lies over the picture: the map of the seven cellars, and the needle of the scale. */
const CSS = `
.m5-map{position:absolute;right:2.2rem;top:5.5rem;width:27rem;padding:1rem 1.4rem 1.1rem;border-radius:.4rem;background:#e9dcbd;color:#3b2a18;box-shadow:0 .5rem 2rem rgba(0,0,0,.5);text-shadow:none}
.m5-map h3{margin:0;font-weight:500;font-size:1.3rem;line-height:1.35}.m5-map svg{display:block;width:100%;height:6.4rem}.m5-map svg text{font-size:13px;fill:#3b2a18;text-anchor:middle}
.m5-map section{border-top:.12rem solid rgba(59,42,24,.3);padding-top:.5rem;margin-top:.5rem}.m5-map h4{margin:0;font-weight:500;font-size:1.3rem;line-height:1.35}.m5-map p{margin:0;font-size:1.12rem;line-height:1.42}.m5-map .fa{color:#3b2a18}
.m5-map b{font-weight:500}.m5-map .bad b{color:#a4321c}.m5-map .good b{color:#1d6a4d}
.m5-kg{position:absolute;left:53%;top:14%;transform:translateX(-50%);width:27rem;padding:.7rem 1.4rem .8rem;border-radius:.5rem;background:rgba(18,12,6,.72);color:#f0e4cb;font:500 1.2rem Kufi}
.m5-kg p{margin:0 0 .5rem;display:flex;justify-content:space-between;align-items:baseline;gap:1rem}.m5-kg p b{margin-left:auto;font-size:1.7rem;font-variant-numeric:tabular-nums}.m5-kg div{position:relative;height:1.1rem;border-radius:.25rem;background:linear-gradient(90deg,#6b5b43 0 44.4%,#4fae87 44.4% 55.6%,#b8452c 55.6%)}
.m5-kg i{position:absolute;top:-.35rem;width:.34rem;height:1.8rem;margin-left:-.17rem;border-radius:.15rem;background:#fff;box-shadow:0 0 .3rem #000}.m5-kg small{display:block;margin-top:.5rem;font-size:1.1rem;line-height:1.3}.m5-kg small.fa{margin-top:.1rem;font-weight:500}`;
const row = (tag: string, cls: string, [en, fa]: Pair, dari: boolean, lead?: Pair) =>
  `<${tag} class="${cls}">${lead ? `<b>${lead[0]}:</b> ` : ''}${en}</${tag}>${dari ? `<${tag} class="${cls} fa" dir="rtl">${lead ? `<b>${lead[1]}:</b> ` : ''}${fa}</${tag}>` : ''}`;
const X = (x: number) => 26 + ((x + 35) / 558) * 388,
  Z = (z: number) => 48 + (z + 198) * 1.45;
/** The map: what is joined, where he is, and the two cellars to choose from with their trouble and their good side. */
export function chart(g: Game, joined: string[], picks: [Pick, Pick]) {
  const dari = g.settings.dari,
    at = (id: string): [number, number] => [X(SEVEN[id].x + (id === 'hawa' ? 16 : 0)), Z(SEVEN[id].z)],
    last = joined[joined.length - 1],
    e = document.createElement('div');
  e.className = 'm5-map';
  const line = (a: string, b: string, dash: boolean) => {
    const [x, y] = at(a),
      [u, v] = at(b);
    return `<path d="M${x} ${y}Q${(x + u) / 2} ${(y + v) / 2 + 5} ${u} ${v}" fill="none" stroke="${dash ? '#a4321c' : '#1d6a4d'}" stroke-width="${dash ? 2 : 4}" ${dash ? 'stroke-dasharray="5 5"' : ''}/>`;
  };
  let s = '<svg viewBox="0 0 440 100">';
  for (let i = 1; i < joined.length; i++) s += line(joined[i - 1], joined[i], false);
  for (const p of picks) s += line(last, p, true);
  for (const id of Object.keys(SEVEN)) {
    const [x, y] = at(id),
      done = joined.includes(id),
      pick = picks.indexOf(id as Pick);
    s += `<circle cx="${x}" cy="${y}" r="${pick >= 0 ? 9 : 6.5}" fill="${done ? '#1d6a4d' : pick >= 0 ? '#e9dcbd' : '#b9a67f'}" stroke="${pick >= 0 ? '#a4321c' : '#3b2a18'}" stroke-width="${pick >= 0 ? 3 : 1.4}"/>`;
    if (pick >= 0) s += `<text x="${x}" y="${y + 4}">${pick + 1}</text>`;
  }
  const [mx, my] = at('market'),
    [tx, ty] = at('tea');
  s += `<text x="${tx + 14}" y="${ty - 14}">${CHART.tea[0]}</text><text x="${mx - 18}" y="${my - 14}">${CHART.market[0]}</text></svg>`;
  e.innerHTML =
    `<style>${CSS}</style>` +
    row('h3', '', CHART.title, dari) +
    s +
    picks
      .map((p, i) => {
        const c = CELLAR[p];
        return `<section>${row('h4', '', [`${i + 1}. ${c.name[0]}`, c.name[1]], dari)}${row('p', 'bad', c.hard, dari, CHART.hard)}${row('p', 'good', c.good, dari, CHART.good)}</section>`;
      })
      .join('');
  return e;
}
/** The needle: 90 kilos is a sack full of earth. */
export class Gauge {
  private e = document.createElement('div');
  private n: HTMLElement;
  private k: HTMLElement;
  private was = -1;
  constructor(g: Game) {
    const d = g.settings.dari;
    this.e.className = 'm5-kg';
    this.e.innerHTML = `<style>${CSS}</style><p><span>${SCALE.title[0]}</span>${d ? `<span class="fa">${SCALE.title[1]}</span>` : ''}<b></b></p><div><i></i></div><small>${SCALE.limit[0]}</small>${d ? `<small class="fa">${SCALE.limit[1]}</small>` : ''}`;
    this.n = this.e.querySelector('i')!;
    this.k = this.e.querySelector('b')!;
    g.ui.over(this.e);
  }
  set(kg: number) {
    const v = Math.round(kg);
    if (v === this.was) return;
    this.was = v;
    this.n.style.left = `${Math.min(100, (kg / 90) * 100)}%`;
    this.k.textContent = `${v} ${SCALE.kg[0]}`;
  }
}
