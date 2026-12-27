/** The soldier who searches the wall at the trucks, seen by Arman: low in the light, low and upright behind the wall, low in the dark, and upright in the light. On a free Mac: npm run cloud -- --mac <branch> "moment.mjs tools/qa/moments_torch.mjs light --fps 3 --skip 12 --size 1280x720 --out out" */
const at = (spot) => ({
  query: 'qa&mission=s01_night&step=1&spot=' + spot,
  secs: 36,
  wait(g) {
    return !!g.missions.run?.data?.s01 && !!g.player.rig;
  },
  set(g) {
    window.__spot = { n: 0, at: g.q.get('spot').split(',').map(Number) };
  },
  play(g, s) {
    const r = g.missions.run,
      P = g.player,
      W = window.__spot,
      [x, z, up] = W.at,
      he = r.people.get('crew21');
    if (s > 2.5 && !W.n) {
      W.n = 1;
      P.teleport(-327, -164.2, 1.6);
    }
    if (r.data.s01.column.length && s > 3 && W.n < 2) {
      W.n = 2;
      P.teleport(x, z, 1.45);
    }
    if (W.n < 2) return;
    P.crouching = !up;
    const q = he && !he.aboard ? he.position : { x: -303, z: -163 },
      d = Math.atan2(q.x - P.position.x, q.z - P.position.z) - 0.15 - P.camera.yaw;
    P.camera.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * 0.05;
    P.camera.pitch = -0.05;
  },
  note(g) {
    const q = g.missions.run.people.get('crew21');
    return { t: g.time, he: q && q.position.toArray(), hp: g.player.health };
  },
});
/** Two of the men with rifles, from eight metres and from two, from the front, the side and behind. */
const men = {
  query: 'qa&god&mission=s01_night&step=4',
  secs: 16,
  wait(g) {
    return !!g.missions.run?.data?.patrol && !!g.player.rig;
  },
  set() {},
  play(g, s) {
    const k = g.missions.run.data.patrol?.men[Math.floor(s / 8)],
      P = g.player;
    if (!k) return;
    P.crouching = true;
    const u = s % 8,
      a = k.n.yaw + [0, 1.4, 2.8, 0.3][Math.floor(u / 2)],
      r = u % 2 < 1 ? 8 : 2.2,
      p = k.n.position;
    if (Math.floor(s * 4) !== window.__n) P.teleport(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, a + Math.PI);
    window.__n = Math.floor(s * 4);
    P.camera.yaw = a + Math.PI;
    P.camera.pitch = -0.05;
  },
};
/** The man who reads the list, close to his face while he is heard. */
const mouth = {
  query: 'qa&god&mission=s01_night&step=4',
  secs: 9,
  wait(g) {
    return !!g.missions.run?.data?.patrol && !!g.player.rig && window.__audio?.voices.sets.get('s01_night')?.files.size > 100;
  },
  set() {},
  play(g) {
    const he = [...g.missions.run.people.values()].find((q) => q.said && q.rig),
      l = g.ui.talk.q[0];
    /* the film is slower than the sound: his mouth goes by the clock of the film */ if (l?.voice?.buf) {
      l.voice.on = false;
      l.voice.hear(l.t);
    }
    if (!he || !l?.t || l.text === window.__said) return;
    window.__said = l.text;
    const p = he.rig.bone('Head', he.position.clone()),
      a = he.yaw + 0.35;
    void g.player.camera.cinematic([{ from: [p.x + Math.sin(a) * 1.1, p.y + 0.05, p.z + Math.cos(a) * 1.1], look: [p.x, p.y, p.z], dur: 30 }]);
  },
  note(g) {
    const l = g.ui.talk.q[0];
    return l ? { t: l.t, text: l.text, secs: l.voice?.secs, level: l.voice?.level } : null;
  },
};
export const moments = {
  men,
  mouth,
  light: at('-318.5,-162.6,0'),
  wall: at('-321.2,-165.3,0'),
  dark: at('-334,-167.5,0'),
  up: at('-318.5,-162.6,1'),
};
