// The spoken lines of a mission while it is played: each line on the screen is heard from the mouth of whoever says it, never two at once, and nothing goes on talking after a loss.
/** In the page, before the player starts: writes down everything that is said, and beats him once in every step that has a checkpoint. */
export const hear = (beat = true) => {
  const g = __game,
    v = __audio.voices,
    T = g.ui.talk,
    S = (window.__say = { two: 0, late: [], shown: {}, heard: {}, far: [], cut: [], n: 0, mute: {}, dumb: {} }),
    run = () => g.missions.run,
    step = () => (run() ? `${run().mission.id}/${run().mission.steps[run().step]?.id}` : '');
  const say = v.say.bind(v);
  v.say = (who, text, near) => {
    const r = say(who, text, near);
    if (!r && near && !v.find(who, text)) S.dumb[text] = 1;
    else if (!r && near) S.mute[who + ': ' + text] = 1;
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
  g.on('mission:fail', () => setTimeout(() => v.now.some((p) => p.on) && S.late.push(step()), 200));
  const beaten = (S.beaten = []);
  let at = 0;
  setInterval(() => {
    const s = step(),
      r = run();
    if (!beat || !r || r.over || beaten.includes(s) || (!r.mission.steps[r.step].back && r.step) || __bot.scene?.() || g.player.state !== 'foot')
      return (at = 0);
    at ||= g.time;
    if (g.time - at > 7) {
      beaten.push(s);
      at = 0;
      g.player.damage(1e4);
    }
  }, 200);
};
/** In the page, at the end. */
export const sum = (id) => {
  const v = __audio.voices,
    s = v.sets.get(id),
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
};
/** `least`: in so many steps he must have been beaten. */
export function judge(ok, S, least = 5) {
  ok('played to the end, beaten in every step', S.beaten.length >= least, S.beaten.join(' '));
  ok('never two at once', !S.two, S.two + ' of ' + S.n);
  ok('every line on the screen is heard', !S.silent.length, S.silent.join(' || '));
  ok('nobody talks after a loss', !S.late.length, S.late.join(' '));
  ok('a line ends with its voice', !S.cut.some((c) => !c[0]), S.cut.map((c) => c.join(': ')).join(' || '));
  ok('they stand where they speak', !S.far.length, [...new Set(S.far)].join(' '));
  console.log('shouts that never got a turn:', S.mutes.join(' || '));
  console.log('shouts without a file:', Object.keys(S.dumb).join(' || '));
  console.log('not heard:', S.nots.join(' '));
  console.log('heard', Object.keys(S.heard).length, 'of', S.of);
}
