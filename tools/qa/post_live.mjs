// The test fight in real time on a computer with a graphics chip: JOB=tools/qa/post_live.mjs LONG=20 node tools/qa/post.mjs evidence/crossroads 1 own
// First each version once without a recorder, for the frame times; then `new` and `old` once more as films, with stills of the whole screen.
import fs from 'fs';
export default ({ p, ev, log, ok, out }) =>
  async () => {
    const run = (v, place, film) =>
      ev(
        async ([v, place, film]) => {
          const { until, set, g } = __R,
            T = __post;
          __R.on = false;
          __R.log = {};
          await set(v, place);
          await until(1.5);
          let ms = null;
          const part = [];
          if (film) {
            ms = new MediaRecorder(g.engine.canvas.captureStream(60), { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: 7e6 });
            ms.ondataavailable = (e) => part.push(e.data);
            ms.start();
          }
          const f = [];
          let last = performance.now(),
            on = true;
          const go = () => {
            const now = performance.now();
            f.push([+(now - last).toFixed(2), T.state, +T.t.toFixed(2)]);
            last = now;
            if (on) requestAnimationFrame(go);
          };
          requestAnimationFrame(go);
          __R.on = true;
          await until(film ? 60 : 130, () => T.state === 'card' || T.state === 'lost');
          __R.on = false;
          on = false;
          const res = {
            state: T.state,
            won: T.won,
            secs: T.secs,
            hits: T.hits,
            shots: T.shots,
            scale: g.engine.scale,
            calls: g.engine.renderer.info.render.calls,
            programs: g.engine.renderer.info.programs?.length,
          };
          let z = '';
          if (ms) {
            await new Promise((r) => {
              ms.onstop = r;
              ms.stop();
            });
            const u = new Uint8Array(await new Blob(part).arrayBuffer());
            for (let i = 0; i < u.length; i += 32768) z += String.fromCharCode(...u.subarray(i, i + 32768));
            z = btoa(z);
          }
          return { f: f.slice(5), res, z };
        },
        [v, place, film],
      );
    const table = [];
    for (const [v, place] of [
      ['old', 'old'],
      ['new', 'new'],
      ['aim', 'new'],
    ]) {
      const r = await run(v, place, false);
      for (const part of ['walk', 'fight']) {
        const d = r.f
          .filter((q) => q[1] === part)
          .map((q) => q[0])
          .sort((a, b) => a - b);
        if (!d.length) continue;
        const at = (q) => d[Math.floor(q * (d.length - 1))];
        table.push(
          `${v} ${part}: ${d.length} pictures, middle ${at(0.5)}, 95% ${at(0.95)}, 99% ${at(0.99)}, worst ${at(1)} ms, late (over 20 ms) ${((100 * d.filter((x) => x > 20).length) / d.length).toFixed(1)} %`,
        );
      }
      const slow = r.f.filter((q) => q[0] > 45).map((q) => `${q[1]} ${q[2]} s: ${q[0]}`);
      table.push(`${v} longest: ${slow.slice(0, 12).join(' | ') || '-'}  ${JSON.stringify(r.res)}`);
      log(table.slice(-3).join('\n     '));
    }
    fs.writeFileSync(`${out}/frames.txt`, table.join('\n') + '\n');
    for (const [v, place] of [
      ['new', 'new'],
      ['old', 'old'],
    ]) {
      let on = true,
        n = 0;
      const shots = (async () => {
        while (on) {
          await new Promise((r) => setTimeout(r, 6000));
          if (on) await p.screenshot({ path: `${out}/${v}_${String(++n).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 80 }).catch(() => {});
        }
      })();
      const r = await run(v, place, true);
      on = false;
      await shots;
      fs.writeFileSync(`${out}/${v}.webm`, Buffer.from(r.z, 'base64'));
      ok(`film ${v}`, r.z.length > 1e5, r.res);
    }
  };
