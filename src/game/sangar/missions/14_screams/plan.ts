import type { Pair } from '../../../../core/read';
import type { Game } from '../../../../core/types';
import { FALSE, FOOT, JOY, STREET, type Hill, type P2 } from './ground';
import { ASK, type Answer } from './words';
/** The sheet that lies over the picture while the three things are decided: the hill drawn from the map, what is decided already, and the two answers of the open thing with what each one gives and costs. */
const CSS = `
.m14-plan{position:absolute;right:2.2rem;top:4rem;width:28rem;padding:.8rem 1.4rem .9rem;transform-origin:top right;border-radius:.4rem;background:#e9dcbd;color:#3b2a18;box-shadow:0 .5rem 2rem rgba(0,0,0,.5);text-shadow:none}
.m14-plan h3{margin:0;font-weight:500;font-size:1.3rem;line-height:1.35}.m14-plan svg{display:block;width:100%;height:10rem;margin:.1rem 0}.m14-plan svg text{font-size:12px;fill:#3b2a18}
.m14-plan section{border-top:.12rem solid rgba(59,42,24,.3);padding-top:.45rem;margin-top:.45rem}.m14-plan h4{margin:0;font-weight:500;font-size:1.22rem;line-height:1.35}.m14-plan p{margin:0;font-size:1.08rem;line-height:1.4}.m14-plan .fa{color:#3b2a18}
.m14-plan b{font-weight:500}.m14-plan .bad b{color:#a4321c}.m14-plan .good b{color:#1d6a4d}.m14-plan .was{font-size:1.02rem;opacity:.8}.m14-plan .was b{color:#1d6a4d}`;
const row = (tag: string, cls: string, [en, fa]: Pair, dari: boolean, lead?: Pair) =>
  `<${tag} class="${cls}">${lead ? `<b>${lead[0]}:</b> ` : ''}${en}</${tag}>${dari ? `<${tag} class="${cls} fa" dir="rtl">${lead ? `<b>${lead[1]}:</b> ` : ''}${fa}</${tag}>` : ''}`;
/** Metres of the map to the sheet: west is left, north is up. */
const X = (x: number) => ((x - 440) * 0.5).toFixed(1),
  Z = (z: number) => ((z - 190) * 0.5 - 12).toFixed(1),
  line = (p: P2[]) => p.map(([x, z], i) => `${i ? 'L' : 'M'}${X(x)} ${Z(z)}`).join('');
export interface Shown {
  /** where the lamps of the false attack are drawn: both while it is asked, one when it is said */ where: ('west' | 'south')[];
  ask: boolean;
}
export function sheet(g: Game, H: Hill, done: Pair[], ask: Pair | null, picks: Answer[], show: Shown) {
  const dari = g.settings.dari,
    e = document.createElement('div');
  e.className = 'm14-plan';
  const rim = (g.world.j as unknown as { gholghola?: number[] }).gholghola ?? [],
    edge: P2[] = [];
  for (let i = 0; i + 1 < rim.length; i += 2) edge.push([rim[i], rim[i + 1]]);
  let s = '<svg viewBox="0 0 300 370" preserveAspectRatio="xMidYMid meet">';
  if (edge.length > 2) s += `<path d="${line(edge)}Z" fill="#d3bf95" stroke="#8a6f47" stroke-width="1.5"/>`;
  s += `<path d="${line(STREET)}" fill="none" stroke="#fff7e2" stroke-width="5"/><path d="${line(H.pts.filter((_, i) => i % 4 === 0))}" fill="none" stroke="#8a6f47" stroke-width="2.2" stroke-dasharray="2 3"/><path d="${line(FOOT)}" fill="none" stroke="#1d6a4d" stroke-width="2.6" stroke-dasharray="6 4"/>`;
  const dot = (x: number, z: number, t: string, c = '#3b2a18', dx = 7, dy = 4) =>
    `<circle cx="${X(x)}" cy="${Z(z)}" r="4.5" fill="${c}"/><text x="${+X(x) + dx}" y="${+Z(z) + dy}">${t}</text>`;
  s +=
    dot(JOY.x, JOY.z, 'Joy-e Shahr', '#1d6a4d') +
    dot(H.parking.x, H.parking.z, 'Ticket office', '#3b2a18', -84, 16) +
    dot(H.top.x, H.top.z, 'Qader', '#a4321c');
  show.where.forEach((w) => {
    const [x, z] = FALSE[w].at,
      k = w === 'west' ? 1 : 2;
    for (let i = 0; i < 7; i++) s += `<circle cx="${+X(x) + Math.sin(i * 2.4) * 16}" cy="${+Z(z) + Math.cos(i * 1.7) * 13}" r="2.2" fill="#e0902c"/>`;
    if (show.ask)
      s += `<circle cx="${X(x)}" cy="${Z(z)}" r="10" fill="#e9dcbd" stroke="#a4321c" stroke-width="2.5"/><text x="${X(x)}" y="${+Z(z) + 4}" text-anchor="middle">${k}</text>`;
  });
  s += '</svg>';
  let h = `<style>${CSS}</style>` + row('h3', '', ASK.title, dari) + s;
  for (const d of done) h += row('p', 'was', d, dari, ASK.done);
  if (ask)
    h +=
      `<section>${row('h4', '', ask, dari)}</section>` +
      picks
        .map(
          (p, i) =>
            `<section>${row('h4', '', [`${i + 1}. ${p.name[0]}`, p.name[1]], dari)}${row('p', 'good', p.good, dari, ASK.good)}${row('p', 'bad', p.bad, dari, ASK.bad)}</section>`,
        )
        .join('');
  e.innerHTML = h;
  /* the whole sheet stays on the screen, whatever its height: a little smaller when it has to */ const fit = () => {
    const room = (e.parentElement?.clientHeight ?? innerHeight) - e.offsetTop - 14;
    if (e.offsetHeight > room && room > 0) e.style.transform = `scale(${(room / e.offsetHeight).toFixed(3)})`;
  };
  setTimeout(fit, 0);
  setTimeout(fit, 400);
  return e;
}
