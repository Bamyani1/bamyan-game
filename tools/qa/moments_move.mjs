/** Arman at the wheel, on a slope, and people talking in the bazaar, seen from outside to judge how they move. On a free Mac: npm run cloud -- --mac <branch> "moment.mjs tools/qa/moments_move.mjs drive --fps 5 --out out" */
const own = (g, place) => {
  const r = g.engine.render;
  g.engine.render = (dt) => {
    const [p, q] = place(g);
    g.camera.position.set(...p);
    g.camera.lookAt(...q);
    g.camera.updateMatrixWorld(true);
    r(dt);
  };
};
export const moments = {
  drive: {
    query: "qa&mission=free&notraffic&t=11&hud=0",
    secs: 9,
    set(g) {
      const P = g.player.position,
        v = g.vehicles.spawn("corolla", {
          x: P.x + 3,
          z: P.z,
          yaw: 0,
          id: "look",
        });
      window.__v = v;
      g.vehicles.enter(v);
    },
    play(g, s, hands) {
      if (!window.__set && s > 0) {
        window.__set = 1;
        __own(g, () => {
          const v = window.__v,
            y = v.yaw,
            p = v.position,
            f = [Math.sin(y), Math.cos(y)];
          return [
            [
              p.x + f[0] * 0.3 + f[1] * 2.6,
              p.y + 1.25,
              p.z + f[1] * 0.3 - f[0] * 2.6,
            ],
            [p.x - f[0] * 0.1, p.y + 0.85, p.z - f[1] * 0.1],
          ];
        });
      }
      hands.keys(
        s < 2.5
          ? ""
          : s < 4
            ? "KeyW"
            : s < 5.5
              ? "KeyW KeyA"
              : s < 7
                ? "KeyW KeyD"
                : "KeyS",
      );
    },
  },
  slope: {
    query: "qa&mission=free&notraffic&t=11&hud=0",
    secs: 12,
    set(g) {
      const w = g.world,
        P = g.player.position;
      let best = null;
      for (let r = 40; r < 900 && !best; r += 12)
        for (let a = 0; a < 6.28 && !best; a += 0.2) {
          const x = P.x + Math.sin(a) * r,
            z = P.z + Math.cos(a) * r;
          let ok = true;
          for (let d = -8; d <= 14; d += 2) {
            const h = w.heightAt(x, z + d + 1) - w.heightAt(x, z + d - 1);
            if (h < 0.7 || h > 1.3) ok = false;
          }
          if (ok) best = [x, z];
        }
      window.__at = best;
      if (best) g.player.teleport(best[0], best[1], 0);
      console.log("slope", best);
      __own(g, () => [
        [
          g.player.position.x + 4.2,
          g.player.position.y + 0.7,
          g.player.position.z,
        ],
        [g.player.position.x, g.player.position.y + 0.1, g.player.position.z],
      ]);
    },
    play(g, s, hands) {
      if (s < 0.1) g.player.camera.yaw = 0;
      hands.keys(
        s < 1.5
          ? ""
          : s < 4.5
            ? "KeyW"
            : s < 6
              ? ""
              : s < 9
                ? "KeyS"
                : s < 11
                  ? "KeyD"
                  : "",
      );
    },
  },
  talk: {
    query: "qa&mission=free&notraffic&t=10&hud=0",
    secs: 16,
    set(g) {
      g.player.teleport(192, -222, 0);
      __own(g, () => {
        const P = g.player.position,
          s = g.npcs.ambient.souls
            .map((q) => q.p.position)
            .sort(
              (a, b) =>
                Math.hypot(a.x - 196, a.z + 218.6) -
                Math.hypot(b.x - 196, b.z + 218.6),
            ),
          a = s[0] ?? P,
          b = s[1] ?? a,
          x = (a.x + b.x) / 2,
          z = (a.z + b.z) / 2,
          d = Math.hypot(P.x - x, P.z - z) || 1;
        return [
          [x + ((P.x - x) / d) * 3.6, a.y + 1.5, z + ((P.z - z) / d) * 3.6],
          [x, a.y + 1.1, z],
        ];
      });
    },
    play() {},
  },
};
for (const m of Object.values(moments)) {
  const text = String(m.set).replace(
    /^set\(g\) \{/,
    `set(g) {\nwindow.__own = ${own};`,
  );
  m.set = { name: "set", toString: () => text };
}
