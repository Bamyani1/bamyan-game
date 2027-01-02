import type { Pair } from '../../../../core/read';
import type { MapArt } from '../../../../ui/mapdraw';
import type { Run } from '../../../run';
import { DEEP, FLAK, FROM, HOLE, inYard, MID, PATH, STANDS, WIDE, type Land, type P2, type Yard } from './place';
import { PLAN } from './words';
/** Farhad's sheet over the picture, drawn on the real map: first the yard with its two ways in, then the city with the two places to land. */
const CSS = `
.m20-plan{position:absolute;right:2.2rem;top:4rem;width:27rem;padding:.7rem 1.2rem .8rem;transform-origin:top right;border-radius:.4rem;background:#e9dcbd;color:#3b2a18;box-shadow:0 .5rem 2rem rgba(0,0,0,.5);text-shadow:none}
.m20-plan h3{margin:0 0 .3rem;font-weight:500;font-size:1.3rem;line-height:1.35}.m20-plan .map{position:relative;width:100%;aspect-ratio:1.5;overflow:hidden;border:.1rem solid rgba(59,42,24,.45)}
.m20-plan canvas,.m20-plan svg{position:absolute;left:0;top:0;width:100%;height:100%}.m20-plan svg text{font-size:21px;font-weight:700;fill:#241810;paint-order:stroke;stroke:#f3e8cc;stroke-width:6px}
.m20-plan section{border-top:.12rem solid rgba(59,42,24,.3);padding-top:.32rem;margin-top:.36rem}.m20-plan h4{margin:0;font-weight:500;font-size:1.16rem;line-height:1.3}.m20-plan p{margin:0;font-size:1.02rem;line-height:1.32}
.m20-plan b{font-weight:500}.m20-plan .bad b{color:#a4321c}.m20-plan .good b{color:#1d6a4d}`;
/** The picture on the sheet is 690 by 460, whatever it shows. */
const W = 690,
  H = 460;
interface View {
  x: number;
  z: number;
  /** pixels for a metre */ s: number;
}
interface Sheet {
  view: View;
  title: Pair;
  ask: Pair;
  ways: Record<string, { name: Pair; good: Pair; bad: Pair }>;
  draw(X: (p: P2) => [number, number]): string;
}
const pen = (v: View) => (p: P2): [number, number] => [(p[0] - v.x) * v.s + W / 2, (p[1] - v.z) * v.s + H / 2],
  xy = (p: [number, number]) => p.map((n) => n.toFixed(1)).join(' '),
  line = (l: [number, number][]) => l.map((p, i) => (i ? 'L' : 'M') + xy(p)).join(''),
  num = (p: [number, number], n: number) => `<circle cx="${p[0]}" cy="${p[1]}" r="17" fill="#e9dcbd" stroke="#1d6a4d" stroke-width="4"/><text x="${p[0]}" y="${p[1] + 8}" text-anchor="middle">${n}</text>`,
  word = (p: [number, number], t: string, dx = 0, dy = 8, end = false) => `<text x="${p[0] + dx}" y="${p[1] + dy}"${end ? ' text-anchor="end"' : ''}>${t}</text>`,
  dot = (p: [number, number], r = 7) => `<circle cx="${p[0]}" cy="${p[1]}" r="${r}" fill="#a4321c" stroke="#f3e8cc" stroke-width="2"/>`,
  dash = 'fill="none" stroke="#1d6a4d" stroke-width="5" stroke-dasharray="13 9"',
  row = (tag: string, cls: string, w: Pair, lead?: Pair) => `<${tag} class="${cls}">${lead ? `<b>${lead[0]}:</b> ` : ''}${w[0]}</${tag}>`;
function paper(m: Run, q: Sheet) {
  const g = m.g,
    e = document.createElement('div');
  e.className = 'm20-plan';
  e.innerHTML =
    `<style>${CSS}</style>${row('h3', '', q.title)}<div class="map"><canvas></canvas><svg viewBox="0 0 ${W} ${H}">${q.draw(pen(q.view))}</svg></div><section>${row('h4', '', q.ask)}</section>` +
    Object.values(q.ways)
      .map((p, i) => `<section>${row('h4', '', [`${i + 1}. ${p.name[0]}`])}${row('p', 'good', p.good, PLAN.good)}${row('p', 'bad', p.bad, PLAN.bad)}</section>`)
      .join('');
  const c = e.querySelector('canvas')!,
    k = 1.6;
  c.width = W * k;
  c.height = H * k;
  try {
    const x = c.getContext('2d')!;
    (g.ui as unknown as { art: MapArt }).art.draw(x, { cx: q.view.x, cz: q.view.z, s: q.view.s * k, w: c.width, h: c.height, d: 2 });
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
export const yardSheet = (y: Yard): Sheet => ({
  view: { x: (y.x * 2 + y.truck.x) / 3, z: (y.z * 2 + y.truck.z) / 3, s: 3.6 },
  ...PLAN.way,
  draw(X) {
    const box = ([[DEEP, WIDE], [DEEP, -WIDE], [-DEEP, -WIDE], [-DEEP, WIDE]] as P2[]).map(([f, l]) => X(inYard(y, f, l))),
      gate = X(inYard(y, DEEP, 0)),
      hole = X(inYard(y, -DEEP, HOLE.l)),
      from = X([y.truck.x, y.truck.z]),
      round = [from, X(inYard(y, DEEP, WIDE + 10)), X(inYard(y, -DEEP - 8, WIDE + 8)), X(inYard(y, -DEEP - 6, HOLE.l)), hole],
      van = X(inYard(y, STANDS.van[0], STANDS.van[1])),
      meal = X(inYard(y, STANDS.cloth[0], STANDS.cloth[1])),
      M = PLAN.way.marks;
    return (
      `<path d="${line(box)}Z" fill="rgba(164,50,28,.16)" stroke="#a4321c" stroke-width="5"/>` +
      `<path d="${line(round)}" ${dash}/><path d="${line([from, X(inYard(y, DEEP + 12, 0)), gate])}" ${dash}/>` +
      dot(van, 9) +
      dot(meal) +
      /* the upper one has its name above it, the other below */ word(van, M.van, -18, van[1] < meal[1] + 20 ? -16 : 34) +
      word(meal, M.cloth, -36, van[1] < meal[1] ? 30 : -14) +
      num(hole, 1) +
      num(gate, 2)
    );
  },
});
export const landSheet = (loud: boolean): Sheet => ({
  view: { x: 3180, z: 1480, s: 0.108 },
  ...PLAN.land,
  draw(X) {
    const M = PLAN.land.marks,
      way = (k: Land) => `<path d="${line(PATH[k].map(X))}" ${dash}/>`,
      guns = [...FLAK.field.both, ...(loud ? FLAK.field.loud : [])];
    return way('field') + way('lake') + guns.map((p) => dot(X(p), 6)).join('') + word(X([FROM.x, FROM.z]), M.start, -20, -16) + word(X([3574, 1212]), M.gap, -40, 42) + num(X(MID('field')), 1) + num(X(MID('lake')), 2);
  },
});
/** The sheet lies over the picture; she goes to one of the marks on the ground. */
export async function choose<K extends string>(m: Run, q: Sheet & { goal?: unknown }, marks: P2[], goal: [Pair, Pair]): Promise<K> {
  const g = m.g,
    keys = Object.keys(q.ways) as K[];
  let got: K | null = null;
  g.ui.over(paper(m, q));
  m.after(() => g.ui.over(null), true);
  m.goal(...goal, { way: false });
  keys.forEach((k, i) => {
    const id = 'pick' + i,
      at = g.player.position.clone().set(marks[i][0], g.world.floorAt(...marks[i]) + 0.2, marks[i][1]);
    m.mark(id, at, 'place', [String(i + 1)]);
    g.interact.add({ id, pos: at, r: 1.2, label: PLAN.key, priority: 7, run: () => void (got = k) });
    m.after(() => g.interact.remove(id), true);
  });
  await m.until(() => !!got);
  keys.forEach((_, i) => {
    g.interact.remove('pick' + i);
    g.ui.unmark('pick' + i);
  });
  m.did();
  g.ui.over(null);
  g.audio.play('ui_objective');
  return got!;
}
