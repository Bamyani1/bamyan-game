import { hear, judge, sum } from '../../../../../tools/qa/voices.mjs';
/** The whole night by its own player, with a loss in every step: tools/qa/voices.mjs says what is looked at. `least`: so many files there must be, and in so many steps he must have been beaten. */
export const voices = (bots, id = 's01_night', least = [110, 5], limit = 1100) => ({
  ['voices-' + id]: async (t) => {
    await t.open(`qa&mission=${id}&step=0`);
    const files = await t.until(
      'the voices are there',
      () => {
        const s = __audio.voices.sets.get(__bot.run()?.mission.id);
        return s && s.files.size > 0 && __audio.m.ctx.state + ' ' + s.files.size;
      },
      40,
    );
    t.ok('files of the voices', !!files && parseInt(files.split(' ')[1]) > least[0], String(files));
    await t.ev(hear, true);
    /* Arman says nothing before Gorgak has his bread, so he has to play from the first moment */ await t.autopilot(bots);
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
    await t.play(
      limit,
      async () => {},
      () => t.passed(id),
    );
    judge((n, v, d) => t.ok(n, v, d), await t.ev(sum, id), least[1]);
  },
});
