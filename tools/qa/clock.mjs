/** In the page before the game: after `take()` nothing moves by itself any more, only `step()` moves the clock. */
export function clock() {
  const real = {
    raf: window.requestAnimationFrame.bind(window),
    now: performance.now.bind(performance),
    st: window.setTimeout.bind(window),
    ct: window.clearTimeout.bind(window),
  };
  let on = false,
    t = 0,
    q = [],
    id = 1e6;
  const wait = new Map(),
    ch = new MessageChannel();
  let go = null;
  ch.port1.onmessage = () => {
    const f = go;
    go = null;
    f?.();
  };
  const breathe = () =>
    new Promise((r) => {
      go = r;
      ch.port2.postMessage(0);
    });
  performance.now = () => (on ? t : real.now());
  window.requestAnimationFrame = (f) => (on ? q.push(f) : real.raf((x) => (on ? q.push(f) : f(x))));
  window.setTimeout = (f, ms = 0, ...a) => {
    if (!on || typeof f !== 'function') return real.st(f, ms, ...a);
    wait.set(++id, { at: t + ms, f: () => f(...a) });
    return id;
  };
  window.clearTimeout = (i) => (wait.delete(i) ? undefined : real.ct(i));
  window.__clock = {
    real,
    async take() {
      t = real.now();
      on = true;
      for (let i = 0; i < 200 && !q.length; i++) await new Promise((r) => real.st(r, 10));
    },
    async step(before, after, ms = 1000 / 60) {
      before?.();
      t += ms;
      for (const [k, w] of [...wait])
        if (w.at <= t) {
          wait.delete(k);
          w.f();
        }
      const a = q;
      q = [];
      for (const f of a) f(t);
      after?.();
      await breathe();
    },
  };
}
