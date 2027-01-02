import type { Pair } from '../../../../core/read';
import { CRADLE, EYE, LINE_TOP, LONG, ROOM, ROPE } from './place';
import type { Way } from './stage';
import { PASS, PLAN } from './words';
/** Her sheet over the picture: the roof from above as the drone saw it (houses, room, camera, the men it marked), the three ways up with what each gives and costs. And the forged pass for the goods door. */
const CSS = `
.m18-plan{position:absolute;right:2.2rem;top:4rem;width:27rem;padding:.8rem 1.2rem .9rem;transform-origin:top right;border-radius:.4rem;background:#e9dcbd;color:#3b2a18;box-shadow:0 .5rem 2rem rgba(0,0,0,.5);text-shadow:none}
.m18-plan h3{margin:0 0 .3rem;font-weight:500;font-size:1.3rem;line-height:1.35}.m18-plan .map{position:relative;width:100%;aspect-ratio:1.435;border:.1rem solid rgba(59,42,24,.45);background:#dfd0ab}
.m18-plan svg{position:absolute;left:0;top:0;width:100%;height:100%}.m18-plan svg text{font-size:2.4px;font-weight:700;fill:#241810;paint-order:stroke;stroke:#f3e8cc;stroke-width:.6px}
.m18-plan section{border-top:.12rem solid rgba(59,42,24,.3);padding-top:.35rem;margin-top:.4rem}.m18-plan h4{margin:0;font-weight:500;font-size:1.15rem;line-height:1.35}.m18-plan p{margin:0;font-size:1.02rem;line-height:1.36}
.m18-plan b{font-weight:500}.m18-plan .bad b{color:#a4321c}.m18-plan .good b{color:#1d6a4d}
.m18-pass{position:absolute;right:2.2rem;top:4rem;width:17rem;padding:.9rem 1.2rem 1rem;border-radius:.2rem;background:#eef0e6;color:#1f2a2a;box-shadow:0 .5rem 2rem rgba(0,0,0,.5);text-shadow:none;transform:rotate(1.2deg)}
.m18-pass h3{margin:0 0 .5rem;font-weight:500;font-size:1.25rem;letter-spacing:.06em;border-bottom:.14rem double #1f2a2a;padding-bottom:.3rem}.m18-pass dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:.2rem .8rem;font-size:1.05rem}
.m18-pass dt{opacity:.65}.m18-pass dd{margin:0;font-weight:500}.m18-pass i{display:block;margin:.7rem 0 0 auto;width:4.2rem;height:4.2rem;border:.16rem solid rgba(120,30,30,.6);border-radius:50%;transform:rotate(-14deg)}
.m18-ask{position:absolute;left:50%;bottom:24%;transform:translateX(-50%);display:grid;gap:.35rem;padding:.8rem 1.2rem;border-radius:.4rem;background:rgba(18,12,6,.72);font-size:1.15rem;min-width:19rem}
.m18-ask b{font-weight:500;color:#f2bd6b}.m18-ask span{display:flex;gap:.7rem}.m18-ask kbd{font:inherit;min-width:1.5rem;text-align:center;border:.1rem solid rgba(255,255,255,.6);border-radius:.25rem}`;
const row = (tag: string, cls: string, w: Pair, lead?: Pair) => `<${tag} class="${cls}">${lead ? `<b>${lead[0]}:</b> ` : ''}${w[0]}</${tag}>`;
/** The roof by metres along the front (to the right) and in from it (up the sheet). */
const ROOF: [number, number][] = [
    [0, 0],
    [1.7, 38.2],
    [31.2, 36.4],
    [30.6, 25],
    [59.4, 21.2],
    [59, 0],
  ],
  HOUSES: [number, number, number, number][] = [
    [4.9, 2.4, 12, 9],
    [7, 20.5, 10, 10],
    [27.3, 7.8, 14, 7],
    [46.3, 10.8, 6, 6],
    [19.2, 20.5, 6, 4],
  ],
  X = (x: number) => (x + 3).toFixed(1),
  Y = (inn: number) => (41 - inn).toFixed(1);
export function sheet(o: { blind: boolean; men: [number, number][]; seen: number }) {
  const e = document.createElement('div');
  e.className = 'm18-plan';
  const R = PLAN.roof,
    mark = (n: number, x: number, inn: number) =>
      `<circle cx="${X(x)}" cy="${Y(inn)}" r="2.2" fill="#e9dcbd" stroke="#1d6a4d" stroke-width=".5"/><text x="${X(x)}" y="${+Y(inn) + 0.9}" text-anchor="middle">${n}</text>`,
    svg =
      `<svg viewBox="0 0 66 46"><polygon points="${ROOF.map(([x, i]) => `${X(x)},${Y(i)}`).join(' ')}" fill="#cfc6b4" stroke="#3b2a18" stroke-width=".35"/>` +
      HOUSES.map(([x, i, w, d]) => `<rect x="${X(x)}" y="${Y(i + d)}" width="${w}" height="${d}" fill="#a99f8c" stroke="#3b2a18" stroke-width=".2"/>`).join('') +
      `<rect x="${X(ROOM.x - ROOM.long / 2)}" y="${Y(ROOM.inn + ROOM.deep / 2)}" width="${ROOM.long}" height="${ROOM.deep}" fill="#9fc4cf" stroke="#a4321c" stroke-width=".4"/><text x="${X(ROOM.x)}" y="${+Y(ROOM.inn) + 0.8}" text-anchor="middle">${R.room}</text>` +
      `<circle cx="${X(EYE.x)}" cy="${Y(EYE.inn)}" r="1" fill="${o.blind ? '#8a8578' : '#a4321c'}"/><text x="${+X(EYE.x) + 1.6}" y="${+Y(EYE.inn) + 3.4}">${R.cam}: ${o.blind ? R.blind : R.sees}</text>` +
      o.men.map(([x, i]) => `<circle cx="${X(x)}" cy="${Y(i)}" r=".8" fill="#a4321c" stroke="#f3e8cc" stroke-width=".2"/>`).join('') +
      `<line x1="${X(0)}" y1="${Y(-0.6)}" x2="${X(LONG)}" y2="${Y(-0.6)}" stroke="#2b5d7a" stroke-width=".9"/><text x="${X(8)}" y="${+Y(-0.6) + 2.6}">${R.front}</text><text x="${+X(LONG) - 1}" y="${+Y(25)}" text-anchor="end">${R.south}</text>` +
      `<text x="${X(2.4)}" y="${+Y(13.4)}">${R.goods}</text><text x="${X(33)}" y="${+Y(33)}">${R.men(o.seen)}</text>` +
      mark(1, CRADLE.x, -0.6) +
      mark(2, -0.4, 12.2) +
      mark(3, LINE_TOP.x + 2.4, LINE_TOP.inn) +
      `<path d="M${X(ROPE.x)} ${Y(1)}v2.6" stroke="#c8622a" stroke-width=".7"/></svg>`;
  e.innerHTML =
    `<style>${CSS}</style>${row('h3', '', PLAN.title)}<div class="map">${svg}</div><section>${row('h4', '', PLAN.ask)}</section>` +
    (Object.keys(PLAN.ways) as Way[])
      .map((k, i) => {
        const p = PLAN.ways[k];
        return `<section>${row('h4', '', [`${i + 1}. ${p.name[0]}`])}${row('p', 'good', p.good, PLAN.good)}${row('p', 'bad', p.bad, PLAN.bad)}</section>`;
      })
      .join('');
  /* the whole sheet stays on the screen, whatever its height */ const fit = () => {
    const room = (e.parentElement?.clientHeight ?? innerHeight) - e.offsetTop - 14;
    if (e.offsetHeight > room && room > 0) e.style.transform = `scale(${(room / e.offsetHeight).toFixed(3)})`;
  };
  setTimeout(fit, 0);
  setTimeout(fit, 400);
  return e;
}
/** The forged pass, as she holds it on the way to the goods door. */
export function pass() {
  const e = document.createElement('div');
  e.className = 'm18-pass';
  e.innerHTML = `<style>${CSS}</style><h3>${PASS.title}</h3><dl>${PASS.rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl><i></i>`;
  return e;
}
/** His question with three answers in the order given. */
export function question(q: string, answers: string[]) {
  const e = document.createElement('div');
  e.className = 'm18-ask';
  e.innerHTML = `<style>${CSS}</style><b>${PASS.guard}: ${q}</b>${answers.map((a, i) => `<span><kbd>${i + 1}</kbd>${a}</span>`).join('')}`;
  return e;
}
