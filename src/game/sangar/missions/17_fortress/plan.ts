import type { Pair } from '../../../../core/read';
import type { Game } from '../../../../core/types';
import type { MapArt } from '../../../../ui/mapdraw';
import { BREACH, FOOT_WEST, GATE, HATCH, START, STORE, TANKER, TANKER_IN, TRACK, UP, type P2 } from './place';
import { PLAN, type Way } from './words';
/** Her sheet over the picture: Bala Hissar drawn from the real map, the store, and the three ways in with what each one gives and costs. */
const CSS = `
.m17-plan{position:absolute;right:2.2rem;top:4rem;width:28rem;padding:.8rem 1.2rem .9rem;transform-origin:top right;border-radius:.4rem;background:#e9dcbd;color:#3b2a18;box-shadow:0 .5rem 2rem rgba(0,0,0,.5);text-shadow:none}
.m17-plan h3{margin:0 0 .3rem;font-weight:500;font-size:1.3rem;line-height:1.35}.m17-plan .map{position:relative;width:100%;aspect-ratio:1.25;overflow:hidden;border:.1rem solid rgba(59,42,24,.45)}
.m17-plan canvas,.m17-plan svg{position:absolute;left:0;top:0;width:100%;height:100%}.m17-plan svg text{font-size:9.5px;font-weight:700;fill:#241810;paint-order:stroke;stroke:#f3e8cc;stroke-width:2.4px}
.m17-plan section{border-top:.12rem solid rgba(59,42,24,.3);padding-top:.4rem;margin-top:.45rem}.m17-plan h4{margin:0;font-weight:500;font-size:1.2rem;line-height:1.35}.m17-plan p{margin:0;font-size:1.06rem;line-height:1.38}
.m17-plan b{font-weight:500}.m17-plan .bad b{color:#a4321c}.m17-plan .good b{color:#1d6a4d}`;
/** Metres that the sheet shows, round this middle. */
const MID: P2 = [5485, 1945],
  WIDE = 340,
  HIGH = 272,
  X = (x: number) => (x - MID[0] + WIDE / 2).toFixed(1),
  Z = (z: number) => (z - MID[1] + HIGH / 2).toFixed(1),
  line = (p: P2[]) => p.map(([x, z], i) => `${i ? 'L' : 'M'}${X(x)} ${Z(z)}`).join(''),
  WAYS: Record<Way, P2[]> = {
    tunnel: [HATCH, [(HATCH[0] + UP.x) / 2, (HATCH[1] + UP.z) / 2], [UP.x, UP.z]],
    wall: [[START.x, START.z], FOOT_WEST, BREACH, [5401, 1985], TRACK],
    tanker: [[TANKER.x, TANKER.z], [5632, 1930], [5601, 1955], GATE, [TANKER_IN.x, TANKER_IN.z]],
  };
const row = (tag: string, cls: string, w: Pair, lead?: Pair) => `<${tag} class="${cls}">${lead ? `<b>${lead[0]}:</b> ` : ''}${w[0]}</${tag}>`;
export function sheet(g: Game) {
  const e = document.createElement('div');
  e.className = 'm17-plan';
  const dot = (p: P2, t: string, c: string, dx = 6, dy = 3) => `<circle cx="${X(p[0])}" cy="${Z(p[1])}" r="4.2" fill="${c}" stroke="#f3e8cc" stroke-width="1.2"/><text x="${+X(p[0]) + dx}" y="${+Z(p[1]) + dy}">${t}</text>`,
    way = (k: Way, n: number) => {
      const p = WAYS[k],
        [x, z] = p[1];
      return `<path d="${line(p)}" fill="none" stroke="#1d6a4d" stroke-width="2.6" stroke-dasharray="7 4.5"/><circle cx="${X(x)}" cy="${Z(z)}" r="8" fill="#e9dcbd" stroke="#1d6a4d" stroke-width="1.8"/><text x="${X(x)}" y="${+Z(z) + 3.4}" text-anchor="middle">${n}</text>`;
    };
  const M = PLAN.marks,
    svg =
      `<svg viewBox="0 0 ${WIDE} ${HIGH}">${way('tunnel', 1)}${way('wall', 2)}${way('tanker', 3)}` +
      dot(STORE, M.store, '#a4321c', -16, -8) +
      dot(GATE, M.gate, '#a4321c', 7, 14) +
      dot([START.x, START.z], M.you, '#1d6a4d', -10, -8) +
      dot(HATCH, M.cellar, '#1d6a4d', 7, -5) +
      dot(BREACH, M.wall, '#1d6a4d', -30, 16) +
      dot([TANKER.x, TANKER.z], M.tanker, '#1d6a4d', -42, -6) +
      `</svg>`;
  e.innerHTML =
    `<style>${CSS}</style>${row('h3', '', PLAN.title)}<div class="map"><canvas></canvas>${svg}</div><section>${row('h4', '', PLAN.ask)}</section>` +
    (Object.keys(PLAN.ways) as (keyof typeof PLAN.ways)[])
      .map((k, i) => {
        const p = PLAN.ways[k];
        return `<section>${row('h4', '', [`${i + 1}. ${p.name[0]}`])}${row('p', 'good', p.good, PLAN.good)}${row('p', 'bad', p.bad, PLAN.bad)}</section>`;
      })
      .join('');
  const c = e.querySelector('canvas')!,
    s = 2.2;
  c.width = WIDE * s;
  c.height = HIGH * s;
  try {
    const x = c.getContext('2d')!;
    (g.ui as unknown as { art: MapArt }).art.draw(x, { cx: MID[0], cz: MID[1], s, w: c.width, h: c.height, d: 2 });
    x.restore();
  } catch (err) {
    console.error('[plan] map', err);
  }
  /* the whole sheet stays on the screen, whatever its height */ const fit = () => {
    const room = (e.parentElement?.clientHeight ?? innerHeight) - e.offsetTop - 14;
    if (e.offsetHeight > room && room > 0) e.style.transform = `scale(${(room / e.offsetHeight).toFixed(3)})`;
  };
  setTimeout(fit, 0);
  setTimeout(fit, 400);
  return e;
}
