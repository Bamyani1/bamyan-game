import { C } from '../../../ui/kilim';
/** How the papers of the Dark Army look: sheet, seal and cut potato are painted in code, once for the screen and once for the things in the world. */
export const INK = '#4c2b80';
export type Color = 'yellow' | 'white' | 'grey';
/** The seal of the Clerk's office: the army's sign (a ring with a dot), beside it his number 9, round it "one law, one voice". `mirror`: the wrong way round, as it has to stand on whatever prints it. Faults: the dot is missing; sign and number have changed places. */
export interface Seal {
  mirror?: boolean;
  fault?: 'dot' | 'swap';
}
type X = CanvasRenderingContext2D;
const PAPER: Record<Color, [number, number, number]> = { yellow: [233, 205, 128], white: [240, 237, 228], grey: [196, 197, 192] };
/** The same chance numbers for the same thing, so that it looks the same wherever it is drawn. */
const dice = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
export const canvas = (w: number, h: number, f: (x: X) => void) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d')!);
  return c;
};

/** Writing on a round line. The script stays joined: it is written straight first, then laid round in thin slices. */
function around(x: X, text: string, r: number, size: number, color: string, low: boolean) {
  const font = `700 ${size}px Vazirmatn,sans-serif`;
  x.font = font;
  const w = Math.ceil(x.measureText(text).width) + 4,
    h = Math.ceil(size * 1.7);
  const strip = canvas(w, h, (q) => {
    q.font = font;
    q.fillStyle = color;
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.direction = 'rtl';
    q.fillText(text, w / 2, h / 2);
  });
  for (let i = 0; i < w; i++) {
    const a = (i - w / 2) / r;
    x.save();
    x.rotate(low ? -a : a);
    x.drawImage(strip, i, 0, 1, h, -0.75, (low ? r : -r) - h / 2, 1.5, h);
    x.restore();
  }
}
/** Draws the seal round the middle of the picture. */
export function seal(x: X, r: number, s: Seal, color = INK) {
  x.save();
  if (s.mirror) x.scale(-1, 1);
  x.strokeStyle = x.fillStyle = color;
  const ring = (q: number, w: number, cx = 0) => {
    x.lineWidth = w * r;
    x.beginPath();
    x.arc(cx * r, 0, q * r, 0, 7);
    x.stroke();
  };
  ring(0.95, 0.07);
  ring(0.58, 0.035);
  around(x, 'یک قانون', r * 0.76, r * 0.25, color, false);
  around(x, 'یک صدا', r * 0.76, r * 0.25, color, true);
  const k = s.fault === 'swap' ? -1 : 1;
  ring(0.2, 0.075, -0.24 * k);
  if (s.fault !== 'dot') {
    x.beginPath();
    x.arc(-0.24 * k * r, 0, 0.075 * r, 0, 7);
    x.fill();
  }
  x.font = `800 ${r * 0.74}px Vazirmatn,sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('۹', 0.27 * k * r, 0.03 * r);
  x.restore();
}
/** What a seal leaves on paper: a little uneven, with places where the ink did not take. */
export const print = (size: number, s: Seal, seed = 7) =>
  canvas(size, size, (x) => {
    const d = dice(seed),
      r = size * 0.47;
    x.translate(size / 2, size / 2);
    x.globalAlpha = 0.88;
    seal(x, r, s);
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 260; i++) {
      x.fillStyle = `rgba(0,0,0,${0.25 + d() * 0.6})`;
      x.beginPath();
      x.arc((d() - 0.5) * size, (d() - 0.5) * size, d() ** 3 * size * 0.022 + size * 0.002, 0, 7);
      x.fill();
    }
    const a = d() * 6.3,
      g = x.createRadialGradient(Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(a) * r, Math.sin(a) * r, r * 1.1);
    g.addColorStop(0, 'rgba(0,0,0,.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(-size, -size, size * 2, size * 2);
  });
/** Half a potato, seen on the cut: the seal stands up from the flesh. `inked`: it has been pressed into the ink. */
export const potato = (size: number, s: Seal, seed: number, inked = false) =>
  canvas(size, size, (x) => {
    const d = dice(seed * 977 + 3),
      R = size * 0.46,
      wob = [d(), d(), d()].map((q) => q * 6.3),
      edge = (k: number) => {
        x.beginPath();
        for (let i = 0; i <= 72; i++) {
          const a = (i / 72) * Math.PI * 2,
            q = R * k * (0.965 + 0.02 * Math.sin(a * 2 + wob[0]) + 0.03 * Math.sin(a * 3 + wob[1]) + 0.007 * Math.sin(a * 7 + wob[2]));
          x.lineTo(Math.cos(a) * q, Math.sin(a) * q * 0.9);
        }
        x.closePath();
      };
    x.translate(size / 2, size / 2);
    edge(1);
    x.fillStyle = '#8a6238';
    x.fill();
    edge(0.965);
    x.fillStyle = '#c79f5e';
    x.fill();
    edge(0.945);
    const g = x.createRadialGradient(-R * 0.25, -R * 0.3, R * 0.1, 0, 0, R);
    g.addColorStop(0, '#f6e6ae');
    g.addColorStop(0.75, '#ecd691');
    g.addColorStop(1, '#dcbd70');
    x.fillStyle = g;
    x.fill();
    x.save();
    x.clip();
    for (let i = 0; i < 420; i++) {
      x.fillStyle = d() < 0.5 ? 'rgba(255,250,220,.20)' : 'rgba(170,128,58,.13)';
      x.beginPath();
      x.arc((d() - 0.5) * size, (d() - 0.5) * size, 0.4 + d() * size * 0.009, 0, 7);
      x.fill();
    }
    const r = R * 0.76;
    x.fillStyle = 'rgba(150,106,44,.3)';
    x.beginPath();
    x.arc(0, 0, r, 0, 7);
    x.fill();
    const e = size * 0.008;
    for (const [o, c] of [
      [e * 1.6, 'rgba(84,52,16,.75)'],
      [-e * 0.7, '#fffbe2'],
      [0, inked ? '#5a3694' : '#f3e2a6'],
    ] as const) {
      x.save();
      x.translate(o, o);
      seal(x, r, s, c);
      x.restore();
    }
    x.restore();
  });
const holesOf = (w: number, h: number) => [0.42, 0.58].map((k) => [w * 0.055, h * k, w * 0.021] as const);
/** An empty sheet with its fibres, folds and worn edges. */
export function blank(x: X, w: number, h: number, color: Color, holes: boolean, seed = 5) {
  const d = dice(seed),
    [r, g, b] = PAPER[color],
    f = w / 480;
  x.fillStyle = `rgb(${r},${g},${b})`;
  x.fillRect(0, 0, w, h);
  for (let i = 0; i < 1100; i++) {
    const X = d() * w,
      Y = d() * h,
      a = d() * 3.1,
      l = (2 + d() * 9) * f;
    x.strokeStyle = d() < 0.55 ? 'rgba(92,66,34,.10)' : 'rgba(255,255,248,.20)';
    x.lineWidth = 0.7 * f;
    x.beginPath();
    x.moveTo(X, Y);
    x.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l);
    x.stroke();
  }
  for (const [y, k] of [
    [h * 0.335, 1],
    [h * 0.665, -1],
  ]) {
    const q = x.createLinearGradient(0, y - 9 * f, 0, y + 9 * f);
    q.addColorStop(0, 'rgba(70,48,22,0)');
    q.addColorStop(0.5, `rgba(70,48,22,${k > 0 ? 0.2 : 0.13})`);
    q.addColorStop(0.56, 'rgba(255,255,240,.3)');
    q.addColorStop(1, 'rgba(255,255,240,0)');
    x.fillStyle = q;
    x.fillRect(0, y - 9 * f, w, 18 * f);
  }
  for (const [ax, ay, bx, by] of [
    [0, 0, 0.09, 0],
    [1, 0, 0.92, 0],
    [0, 0, 0, 0.06],
    [0, 1, 0, 0.94],
  ]) {
    const q = x.createLinearGradient(ax * w, ay * h, bx * w, by * h);
    q.addColorStop(0, 'rgba(96,66,28,.26)');
    q.addColorStop(1, 'rgba(96,66,28,0)');
    x.fillStyle = q;
    x.fillRect(0, 0, w, h);
  }
  if (holes)
    for (const [X, Y, q] of holesOf(w, h)) {
      x.fillStyle = 'rgba(60,40,16,.4)';
      x.beginPath();
      x.arc(X, Y, q * 1.3, 0, 7);
      x.fill();
      x.save();
      x.globalCompositeOperation = 'destination-out';
      x.beginPath();
      x.arc(X, Y, q, 0, 7);
      x.fill();
      x.restore();
    }
}

export const CSS = /* css */ `
.pp{position:relative;flex:none;width:19em;height:27.4em;font-size:1rem;color:#231a12;display:flex;flex-direction:column;gap:.5em;padding:1.15em 1.2em 1em 2.5em;filter:drop-shadow(.1em .35em .5em rgba(8,5,2,.55))}.pp>*{position:relative}.pp>canvas{position:absolute;inset:0;width:100%;height:100%}
.pp h5{margin:0;font:800 .98em/1.25 'Alegreya Sans';letter-spacing:.05em;border-bottom:.12em solid #3a2c1c;padding-bottom:.35em;display:grid}.pp h5 .fa,#ui .pp h5 .fa{font:700 1.02em/1.5 Vazirmatn;letter-spacing:0;text-align:right}
.pp [data-part]{border-radius:.2em;transition:background .25s}.pp .no{font-weight:800;font-size:1.32em;line-height:1.35;display:flex;justify-content:space-between}.pp .tx{font:700 1.08em/1.32 ui-monospace,Menlo,Consolas,monospace;text-transform:uppercase}.pp .tx .fa{display:block;font:600 1.12em/1.6 Vazirmatn;margin-top:.25em}
.pp .rw{display:grid;grid-template-columns:1fr auto;column-gap:.6em;align-items:baseline;border-bottom:.08em dotted #6a5238;padding:.1em .15em}.pp .rw small{font-size:.86em;color:#5b452c}.pp .rw b{font-size:1.12em;line-height:1.25}.pp .rw .fa{line-height:1.4;text-align:right}
.pp .why{display:grid;grid-template-columns:auto 1fr auto;gap:0 .5em;align-items:end;font-size:1.02em}.pp .why small{font-size:.9em;color:#5b452c}.pp .why i{font-style:normal;font-weight:700;grid-column:1/-1;min-height:1.45em;border-bottom:.1em dotted #4a3826;display:flex;justify-content:space-between;gap:.6em}
.pp .st{position:absolute;right:.8em;bottom:.45em;width:7.9em;height:7.9em;transform:rotate(-7deg)}.pp .st canvas{width:100%;height:100%;display:block}.pp .st.land canvas{animation:pp-land .28s cubic-bezier(.3,1.6,.6,1)}@keyframes pp-land{from{transform:scale(1.25);opacity:0}}
.pp.look,.pp .look{outline:.2em solid #12223f;outline-offset:.12em;background:#12223f14}.pp.good,.pp .good{outline:.2em solid #1f7a5c;outline-offset:.12em}.pp.bad,.pp .bad{outline:.24em solid ${C.madder};outline-offset:.12em;background:#a8342720}.pp.hint,.pp .hint{outline:.2em dashed ${C.madder};outline-offset:.12em}
.xb .fan{flex:1;min-height:0;display:flex;justify-content:center;gap:2.6rem;align-items:center}.xb .fan .pp{transition:transform .2s,opacity .2s;opacity:.72}.xb .fan .pp.sel{opacity:1;transform:translateY(-.3rem);outline:.22rem solid #fff6e2;outline-offset:.3rem}
.pp-one{position:absolute;right:4.5rem;top:4.5rem;animation:b-in .3s cubic-bezier(.2,.8,.2,1)}
.xb .fg{flex:1;min-height:0;display:flex;justify-content:space-between;gap:1.1rem}.xb .fg .col{display:flex;flex-direction:column;align-items:center;gap:.25rem}.xb .fg .col>small{display:flex;gap:.8rem;font-size:1rem;line-height:1.4;color:#e5d6b6}.xb .fg .pp{font-size:.93rem}
.xb .mid{flex:1;min-width:0;display:flex;flex-direction:column;gap:.8rem}.xb .tabs{display:flex;gap:.35rem}.xb .tabs div{flex:1;display:grid;justify-items:center;line-height:1.25;font-size:.98rem;padding:.3rem .1rem;background:#ffffff12;border-bottom:.22rem solid #ffffff2e;position:relative}.xb .tabs .fa{font-size:.92rem;color:#d8cdb5}.xb .tabs .on{background:#ffffff26;border-color:#f2bd6b}.xb .tabs .done{border-color:#57d3ac}.xb .tabs .done::after{content:'✓';position:absolute;right:.2rem;top:-.1rem;color:#8ff0cf;font-weight:800;font-size:.85rem}
.xb .work{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;gap:1rem}.xb .work.list{flex-direction:column;align-items:stretch;gap:.8rem}
.xb .ch{border:.2rem solid transparent;border-radius:.3rem;transition:transform .15s}.xb .ch.sel{border-color:#fff6e2;background:#ffffff1c}.xb .ch.help{outline:.2rem dashed #f2bd6b;outline-offset:.15rem}
.xb .ch.sh{padding:.6rem}.xb .ch.sh canvas{display:block;width:5.9rem;height:8.5rem;filter:drop-shadow(.1rem .3rem .3rem rgba(8,5,2,.6))}
.xb .po{display:grid;grid-template-columns:1fr 1fr;gap:.5rem .5rem}.xb .po .ch{display:flex;align-items:center;gap:.4rem;padding:.35rem}.xb .po canvas{width:5.4rem;height:5.4rem;display:block}.xb .po .ch>canvas{width:6.5rem;height:6.5rem}.xb .po .ch>canvas{filter:drop-shadow(.1rem .3rem .3rem rgba(8,5,2,.6))}.xb .po .scrap{width:5.7rem;height:7.4rem;background:#e9e3d2;display:grid;place-items:center;box-shadow:inset 0 0 1rem rgba(96,66,28,.35)}.xb .ch.kept{background:#57d3ac2e}
.xb .tx-c{background:#efe5cc;color:#231a12;padding:.5rem .8rem;font-weight:700;font-size:1.12rem;line-height:1.28}.xb .tx-c .fa{display:block;font-weight:600;font-size:1.08rem;line-height:1.6;margin-top:.1rem}.xb .tx-c.sel{background:#fff8e6;border-color:#f2bd6b;box-shadow:0 0 0 .2rem #f2bd6b}.xb .tx-c.nm{display:flex;justify-content:space-between;font-size:1.7rem;padding:.7rem 1.4rem}.xb .tx-c.nm .fa{font-size:1.7rem;line-height:1.3;margin:0}.xb .tx-c .note{display:block;font-weight:400;font-size:1rem;color:#6a5238}
.xb .stamp{display:grid;justify-items:center;gap:.8rem}.xb .stamp canvas{width:11rem;height:11rem;filter:drop-shadow(.2rem .6rem .7rem rgba(8,5,2,.65))}.xb .stamp.down canvas{animation:pp-press .5s ease-in forwards}@keyframes pp-press{40%{transform:translateY(-1.2rem) scale(1.06)}100%{transform:translate(9rem,5rem) scale(.6);opacity:0}}
.calm .pp .st.land canvas,.calm .xb .stamp.down canvas{animation-duration:.01s}`;
