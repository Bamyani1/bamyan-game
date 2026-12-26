/** The graphics chip can drop the game: a driver starts again, the computer wakes up, another page takes too much. Its pictures are gone then, and the page has let go of its own copies (`spare.ts`), so the game loads once more by itself and Continue puts Jan Mohsen back where he stood. */
import type { Game } from './types';
export interface Back {
  x: number;
  y: number;
  z: number;
  yaw: number;
  hour: number;
}
const KEY = 'bamyan.back',
  AGAIN = 180000 /* ms: dropped a second time within this, the game does not load by itself any more */,
  READ = 7000;
interface Note {
  at: number;
  n: number;
  here: Back | null;
}
const read = (): Note | null => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
};
/** Where he stood when the chip dropped the game; told once. */
export function wayBack(): Back | null {
  const s = read();
  if (!s?.here) return null;
  const h = s.here;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...s, here: null }));
  } catch {
    /* no room */
  }
  return h;
}
/** This page was loaded because the one before was dropped. */
export const dropped = () => {
  const s = read();
  return !!s && Date.now() - s.at < AGAIN;
};
export function watch(g: Game, ready: () => boolean) {
  let here: Back | null = null,
    t = 0,
    gone = false;
  g.engine.canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (gone) return;
    gone = true;
    const old = read(),
      n = old && Date.now() - old.at < AGAIN ? old.n + 1 : 1,
      free = g.started && !g.missions.active;
    if (g.started)
      try {
        g.missions.save();
      } catch {
        /* no room */
      }
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), n, here: ready() ? (free ? here : null) : (old?.here ?? null) } satisfies Note));
    } catch {
      /* no room */
    }
    g.setPaused(true);
    g.input.unlock();
    card(n > 1);
    /* a hidden page may not get the chip back: it waits until somebody looks */
    if (n < 2) {
      const go = () => {
        if (document.hidden) document.addEventListener('visibilitychange', go, { once: true });
        else setTimeout(() => location.reload(), READ);
      };
      go();
    }
  });
  /** Now and then: the last place where he stood or drove by himself. */
  return {
    get gone() {
      return gone;
    },
    step(dt: number) {
      if ((t -= dt) > 0) return;
      t = 0.5;
      const P = g.player,
        p = P.position;
      if (!g.started || g.missions.active || (P.state !== 'foot' && P.state !== 'vehicle') || typeof p?.x !== 'number') return;
      here = { x: p.x, y: p.y, z: p.z, yaw: P.yaw, hour: g.sky.time };
    },
  };
}
function card(twice: boolean) {
  const c = document.createElement('div');
  c.id = 'lost';
  c.setAttribute('role', 'alert');
  c.style.cssText =
    "position:fixed;inset:0;z-index:95;background:#14100c;color:#eadfc9;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.9rem;padding:2rem;text-align:center;font:400 1.15rem/1.5 'Load Kufi',system-ui,sans-serif";
  const line = (t: string, css = '') => {
    const e = document.createElement('div');
    e.textContent = t;
    e.style.cssText = css;
    c.append(e);
  };
  line(twice ? 'The picture was lost again' : 'The picture was lost', 'font-weight:500;font-size:2rem;line-height:1.2');
  line(
    twice
      ? 'Your progress is saved. Close other tabs, or choose a lower picture quality in the settings, then load the game again.'
      : "The graphics chip dropped the game. Your progress is saved, and it's loading again now.",
    'max-width:36rem;color:#d8cdb5',
  );
  if (twice) {
    const b = document.createElement('button');
    b.textContent = 'Load again';
    b.style.cssText = 'margin-top:.6rem;padding:.6rem 1.2rem;border:0;background:#eadfc9;color:#1a1411;font:inherit;cursor:pointer';
    b.onclick = () => location.reload();
    c.append(b);
    document.body.append(c);
    b.focus();
  } else document.body.append(c);
}
