import type { Pair } from '../../../../core/read';
import type { Game } from '../../../../core/types';
import type { MapArt } from '../../../../ui/mapdraw';
import type { Run } from '../../../run';
import { by, POST, WAYS, type P2 } from './place';
import { PLAN, type Plan } from './words';
/** Her sheet over the picture: Kote Sangi and its flyover drawn from the real map, the way they came, their post, and the three places with what each one gives and costs. */
const CSS = `
.m16-plan{position:absolute;right:2.2rem;top:4rem;width:27rem;padding:.7rem 1.2rem .8rem;transform-origin:top right;border-radius:.4rem;background:#e9dcbd;color:#3b2a18;box-shadow:0 .5rem 2rem rgba(0,0,0,.5);text-shadow:none}
.m16-plan h3{margin:0 0 .3rem;font-weight:500;font-size:1.3rem;line-height:1.35}.m16-plan .map{position:relative;width:100%;aspect-ratio:1.5;overflow:hidden;border:.1rem solid rgba(59,42,24,.45)}
.m16-plan canvas,.m16-plan svg{position:absolute;left:0;top:0;width:100%;height:100%}.m16-plan svg text{font-size:22px;font-weight:700;fill:#241810;paint-order:stroke;stroke:#f3e8cc;stroke-width:6px}
.m16-plan section{border-top:.12rem solid rgba(59,42,24,.3);padding-top:.32rem;margin-top:.36rem}.m16-plan h4{margin:0;font-weight:500;font-size:1.16rem;line-height:1.3}.m16-plan p{margin:0;font-size:1.02rem;line-height:1.32}
.m16-plan b{font-weight:500}.m16-plan .bad b{color:#a4321c}.m16-plan .good b{color:#1d6a4d}`;
/** Metres that the sheet shows, round this middle. */
const MID: P2 = [-1262, 1030],
  WIDE = 690,
  HIGH = 460,
  X = (x: number) => (x - MID[0] + WIDE / 2).toFixed(1),
  Z = (z: number) => (z - MID[1] + HIGH / 2).toFixed(1),
  line = (p: P2[]) => p.map(([x, z], i) => `${i ? 'L' : 'M'}${X(x)} ${Z(z)}`).join('');
/** Where each plan stops it: the top of the flyover, the jam before its foot, and the post, where the rear pickup is changed. */
export const AT: Record<Plan, P2> = { deck: by(-7.1, 255), jam: by(-2, -165), escort: by(-9, -42) };
const row = (tag: string, cls: string, w: Pair, lead?: Pair) => `<${tag} class="${cls}">${lead ? `<b>${lead[0]}:</b> ` : ''}${w[0]}</${tag}>`;
export function sheet(g: Game, came: keyof typeof WAYS) {
  const e = document.createElement('div');
  e.className = 'm16-plan';
  const M = PLAN.marks,
    way: P2[] = [came === 'east' ? [-1137, 329] : [-1150, 233], [-1173, 404], by(0, -200), by(-7, 0), by(-7, 516), by(-7, 560)],
    num = (k: Plan, n: number) => {
      const [x, z] = AT[k];
      return `<circle cx="${X(x)}" cy="${Z(z)}" r="17" fill="#e9dcbd" stroke="#1d6a4d" stroke-width="4"/><text x="${X(x)}" y="${+Z(z) + 8}" text-anchor="middle">${n}</text>`;
    },
    word = (p: P2, t: string, dx: number, dy = 8) => `<text x="${+X(p[0]) + dx}" y="${+Z(p[1]) + dy}">${t}</text>`,
    svg =
      `<svg viewBox="0 0 ${WIDE} ${HIGH}"><path d="${line(way)}" fill="none" stroke="#a4321c" stroke-width="5" stroke-dasharray="14 9"/>` +
      `<circle cx="${X(POST[0])}" cy="${Z(POST[1])}" r="9" fill="#a4321c" stroke="#f3e8cc" stroke-width="2.5"/>` +
      word(POST, M.post, 18) +
      word(by(16, 300), M.deck, 14) +
      (Object.keys(AT) as Plan[]).map((k, i) => num(k, i + 1)).join('') +
      '</svg>';
  e.innerHTML =
    `<style>${CSS}</style>${row('h3', '', PLAN.title)}<div class="map"><canvas></canvas>${svg}</div><section>${row('h4', '', PLAN.ask)}</section>` +
    (Object.keys(PLAN.ways) as Plan[])
      .map((k, i) => {
        const p = PLAN.ways[k];
        return `<section>${row('h4', '', [`${i + 1}. ${p.name[0]}`])}${row('p', 'good', p.good, PLAN.good)}${row('p', 'bad', p.bad, PLAN.bad)}</section>`;
      })
      .join('');
  const c = e.querySelector('canvas')!,
    s = 1.6;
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
/** The sheet lies over the picture; she goes to one of three marks on the ground. */
export async function choose(m: Run, came: keyof typeof WAYS, marks: P2[]): Promise<Plan> {
  const g = m.g;
  let got: Plan | null = null;
  g.ui.over(sheet(g, came));
  m.after(() => g.ui.over(null), true);
  m.goal(...PLAN.goal, { way: false });
  const plans = Object.keys(PLAN.ways) as Plan[];
  plans.forEach((k, i) => {
    const id = 'plan' + i,
      at = () => g.player.position.clone().set(marks[i][0], g.world.floorAt(...marks[i]) + 0.2, marks[i][1]);
    m.mark(id, at, 'objective', [String(i + 1)]);
    g.interact.add({ id, pos: at(), r: 1.2, label: PLAN.key, priority: 5, run: () => void (got = k) });
    m.after(() => g.interact.remove(id), true);
  });
  await m.until(() => !!got);
  plans.forEach((_, i) => {
    g.interact.remove('plan' + i);
    g.ui.unmark('plan' + i);
  });
  m.did();
  g.ui.over(null);
  g.audio.play('ui_objective');
  return got!;
}
