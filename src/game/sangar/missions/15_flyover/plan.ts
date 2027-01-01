import type { Pair } from '../../../../core/read';
import type { Game } from '../../../../core/types';
import type { MapArt } from '../../../../ui/mapdraw';
import { FOOT, POST, START, type P2 } from './place';
import { PLAN } from './words';
/** Her sheet over the picture: the fork at the foot of the flyover drawn from the real map, the post, and the two ways with what each one gives and costs. */
const CSS = `
.m15-plan{position:absolute;right:2.2rem;top:4rem;width:27rem;padding:.8rem 1.2rem .9rem;transform-origin:top right;border-radius:.4rem;background:#e9dcbd;color:#3b2a18;box-shadow:0 .5rem 2rem rgba(0,0,0,.5);text-shadow:none}
.m15-plan h3{margin:0 0 .3rem;font-weight:500;font-size:1.3rem;line-height:1.35}.m15-plan .map{position:relative;width:100%;aspect-ratio:1.25;overflow:hidden;border:.1rem solid rgba(59,42,24,.45)}
.m15-plan canvas,.m15-plan svg{position:absolute;left:0;top:0;width:100%;height:100%}.m15-plan svg text{font-size:5.2px;font-weight:700;fill:#241810;paint-order:stroke;stroke:#f3e8cc;stroke-width:1.4px}
.m15-plan section{border-top:.12rem solid rgba(59,42,24,.3);padding-top:.4rem;margin-top:.45rem}.m15-plan h4{margin:0;font-weight:500;font-size:1.2rem;line-height:1.35}.m15-plan p{margin:0;font-size:1.06rem;line-height:1.38}
.m15-plan b{font-weight:500}.m15-plan .bad b{color:#a4321c}.m15-plan .good b{color:#1d6a4d}`;
/** Metres that the sheet shows, round this middle. */
const MID: P2 = [-1212, 948],
  WIDE = 150,
  HIGH = 120,
  X = (x: number) => (x - MID[0] + WIDE / 2).toFixed(1),
  Z = (z: number) => (z - MID[1] + HIGH / 2).toFixed(1),
  line = (p: P2[]) => p.map(([x, z], i) => `${i ? 'L' : 'M'}${X(x)} ${Z(z)}`).join(''),
  WAYS: Record<keyof typeof START, P2[]> = {
    street: [
      [START.street.x, START.street.z],
      /* round the house in the fork */ [-1239.5, 909],
      [-1238.5, 928],
      [-1237, 944],
    ],
    side: [
      [START.side.x, START.side.z],
      [-1204, 966],
      [-1226, 958],
    ],
  };
const row = (tag: string, cls: string, w: Pair, lead?: Pair) => `<${tag} class="${cls}">${lead ? `<b>${lead[0]}:</b> ` : ''}${w[0]}</${tag}>`;
export function sheet(g: Game) {
  const e = document.createElement('div');
  e.className = 'm15-plan';
  const dot = (p: P2, t: string, c: string, dx = 4, dy = 2) => `<circle cx="${X(p[0])}" cy="${Z(p[1])}" r="2.6" fill="${c}" stroke="#f3e8cc" stroke-width=".7"/><text x="${+X(p[0]) + dx}" y="${+Z(p[1]) + dy}">${t}</text>`,
    way = (k: keyof typeof START, n: number) => {
      const p = WAYS[k],
        [x, z] = p[1];
      return `<path d="${line(p)}" fill="none" stroke="#1d6a4d" stroke-width="1.5" stroke-dasharray="4 2.5"/><circle cx="${X(x)}" cy="${Z(z)}" r="4.4" fill="#e9dcbd" stroke="#1d6a4d" stroke-width="1"/><text x="${X(x)}" y="${+Z(z) + 1.9}" text-anchor="middle">${n}</text>`;
    };
  const M = PLAN.marks,
    svg =
      `<svg viewBox="0 0 ${WIDE} ${HIGH}">${way('street', 1)}${way('side', 2)}` +
      dot(POST, M.post, '#a4321c', -19, -4) +
      dot([START.street.x, START.street.z], M.you, '#1d6a4d') +
      dot([START.side.x, START.side.z], M.side, '#1d6a4d', -16, -5) +
      `<text x="${X(FOOT[0])}" y="${+Z(FOOT[1]) + 12}" text-anchor="middle">${M.bridge}</text></svg>`;
  e.innerHTML =
    `<style>${CSS}</style>${row('h3', '', PLAN.title)}<div class="map"><canvas></canvas>${svg}</div><section>${row('h4', '', PLAN.ask)}</section>` +
    (Object.keys(PLAN.ways) as (keyof typeof PLAN.ways)[])
      .map((k, i) => {
        const p = PLAN.ways[k];
        return `<section>${row('h4', '', [`${i + 1}. ${p.name[0]}`])}${row('p', 'good', p.good, PLAN.good)}${row('p', 'bad', p.bad, PLAN.bad)}</section>`;
      })
      .join('');
  const c = e.querySelector('canvas')!,
    s = 5;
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
