/** The spoken lines, through the whole night and one loss in every step: each line on the screen is heard from the mouth of whoever says it, never two at once, and nothing goes on talking after a loss or in the pause menu. */
export const voices = (bots) => ({
  'voices-s01_night': async (t) => {
    await t.open('qa&mission=s01_night&step=0');
    const files = await t.until(
      'the voices are there',
      () => {
        const s = __audio.voices.sets.get('s01_night');
        return s && s.files.size > 0 && __audio.m.ctx.state + ' ' + s.files.size;
      },
      40,
    );
    t.ok('files of the voices', !!files && parseInt(files.split(' ')[1]) > 110, String(files));
    await t.ev(() => {
      const g = __game,
        v = __audio.voices,
        T = g.ui.talk,
        S = (window.__say = { two: 0, late: [], shown: {}, heard: {}, far: [], cut: [], n: 0, mute: {} });
      const say = v.say.bind(v);
      v.say = (who, text, near) => {
        const r = say(who, text, near);
        if (!r && near && v.find(who, text)) S.mute[who + ': ' + text] = 1;
        if (r) S.heard[who + '|' + text] = 1;
        return r;
      };
      /* a line that ends by itself has been heard to its end */ const end = T.end.bind(T),
        upd = T.update.bind(T),
        hush = T.hush.bind(T);
      let why = '';
      T.update = (...a) => {
        why = g.input.pressed('Enter') || g.input.pressed('Space') ? 'skip' : '';
        const r = upd(...a);
        why = 'warning';
        return r;
      };
      T.hush = () => {
        const w = why;
        why = 'hush';
        hush();
        why = w;
      };
      T.end = (l) => {
        if (l.voice?.secs && l.t < l.voice.secs) S.cut.push([why, l.text]);
        end(l);
      };
      setInterval(() => {
        const on = v.now.filter((p) => p.on);
        if (on.length > 1) S.two++;
        S.n++;
        const l = T.q[0];
        if (l && l.t > 0) S.shown[l.who + '|' + l.text] = 1;
        for (const p of on) {
          const q = p.parts[0]?.seen;
          if (q && p.set.from(p.file, p.who) && Math.hypot(q.x - g.player.position.x, q.z - g.player.position.z) > 70) S.far.push(p.file);
        }
      }, 40);
      g.on('mission:fail', () => setTimeout(() => v.now.some((p) => p.on) && S.late.push(__bot.step()), 200));
      const beaten = (S.beaten = []);
      let at = 0;
      setInterval(() => {
        const s = __bot.step(),
          r = __bot.run();
        if (!r || r.over || !/^s01/.test(s) || beaten.includes(s) || (!r.mission.steps[r.step].back && r.step) || __bot.scene() || g.player.state !== 'foot')
          return (at = 0);
        at ||= g.time;
        if (g.time - at > 7) {
          beaten.push(s);
          at = 0;
          g.player.damage(1e4);
        }
      }, 200);
    });
    const p = await t.until(
      'somebody speaks',
      () => {
        const q = __audio.voices.now[0];
        return q?.on && q.parts.length && q.file;
      },
      90,
    );
    const held = await t.ev(async () => {
      const v = __audio.voices,
        q = v.now[0];
      if (!q) return null;
      v.update(true);
      const a = { parts: q.parts.length, from: q.from, busy: q.on };
      v.update(false);
      await new Promise((r) => setTimeout(r, 30));
      return { ...a, again: q.parts.length };
    });
    t.ok('the pause menu holds the voice, and it goes on', !held || (held.parts === 0 && held.busy && held.again > 0), p + ' ' + JSON.stringify(held));
    let n = 0;
    await t.play(
      1100,
      async () => {
        if (!n++) await t.autopilot(bots);
      },
      () => t.passed('s01_night'),
    );
    const S = await t.ev(() => {
      const v = __audio.voices,
        s = v.sets.get('s01_night'),
        all = [...s.by.keys()];
      return {
        ...__say,
        silent: Object.keys(__say.shown).filter((k) => !__say.heard[k]),
        never: all.filter((k) => !__say.heard[k]).length,
        log: v.log.length,
        mutes: Object.keys(__say.mute).filter((k) => !__say.heard[k.replace(': ', '|')]),
        nots: [...new Set([...s.by].filter(([k]) => !__say.heard[k]).map(([, q]) => q[0]))],
        of: all.length,
      };
    });
    t.ok('played to the end, beaten in every step', S.beaten.length > 4, S.beaten.join(' '));
    t.ok('never two at once', !S.two, S.two + ' of ' + S.n);
    t.ok('every line on the screen is heard', !S.silent.length, S.silent.join(' || '));
    t.ok('nobody talks after a loss', !S.late.length, S.late.join(' '));
    t.ok('a line ends with its voice', !S.cut.some((c) => !c[0]), S.cut.map((c) => c.join(': ')).join(' || '));
    t.ok('they stand where they speak', !S.far.length, [...new Set(S.far)].join(' '));
    t.note?.(`${Object.keys(S.heard).length} of ${S.of} lines heard`);
    console.log('shouts that never got a turn:', S.mutes.join(' || '));
    console.log('not heard:', S.nots.join(' '));
    console.log('heard', Object.keys(S.heard).length, 'of', S.of);
  },
});
