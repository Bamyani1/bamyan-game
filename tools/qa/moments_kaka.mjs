const base = {
  query: 'qa&god&mission=s01_night&step=3',
  set(g) {
    g.player.teleport(-140, -142, 2.2);
    window.K = () => g.missions.run?.people?.get('kaka');
    window.A = {};
    window.SURF = (h) => {
      const r = h.rig,
        O = new Float32Array(16 * 120),
        out = [];
      r.root.updateMatrixWorld(true);
      const W = r.root.matrixWorld.elements;
      const V = h.root.position.constructor;
      r.root.traverse((m) => {
        if (!m.isSkinnedMesh || !m.visible || m.name === 'shade') return;
        const s = m.skeleton;
        s.update();
        for (const d of r.def.meshes)
          if (d.joints.length === s.bones.length) {
            r.matrices(d, O);
            break;
          }
        const P = m.geometry.attributes.position,
          I = m.geometry.attributes.skinIndex,
          w = m.geometry.attributes.skinWeight,
          v = new V();
        for (let i = 0; i < P.count; i++) {
          let x = 0,
            y = 0,
            z = 0;
          const a = P.getX(i),
            b = P.getY(i),
            c = P.getZ(i);
          for (let k = 0; k < 4; k++) {
            const q = w.getComponent(i, k);
            if (!q) continue;
            const j = I.getComponent(i, k) * 16;
            x += q * (O[j] * a + O[j + 4] * b + O[j + 8] * c + O[j + 12]);
            y += q * (O[j + 1] * a + O[j + 5] * b + O[j + 9] * c + O[j + 13]);
            z += q * (O[j + 2] * a + O[j + 6] * b + O[j + 10] * c + O[j + 14]);
          }
          v.set(x, y, z).applyMatrix4(r.root.matrixWorld);
          out.push([v.x, v.y, v.z]);
        }
      });
      return out;
    };
  },
  wait(g) {
    return !!window.K()?.rig && !!g.missions.run.people.get('kaka') && (window.A.n = (window.A.n ?? 0) + 1) > 60;
  },
  note(g) {
    window.NN = (window.NN ?? 0) + 1;
    const h = window.K(),
      P = g.player,
      f = (v) => v.toArray().map((x) => +x.toFixed(3));
    if (!h?.rig) return null;
    const r = h.rig,
      o = {},
      w = h.root.position.clone();
    for (const k of ['Pelvis', 'Spine2', 'Head', 'L_Hand', 'R_Hand', 'L_Calf', 'R_Calf', 'L_Foot', 'R_Foot'])
      o[k] = f(h.root.localToWorld(w.fromArray(r.mp, r.key[k] * 3)));
    const j = P.rig;
    for (const k of ['Pelvis', 'L_Hand', 'R_Hand']) if (j?.key) o['J' + k] = f(P.root.localToWorld(w.fromArray(j.mp, j.key[k] * 3)));
    let deep = 0,
      where = 0;
    if (window.NN % 10 === 0) {
      let bm = null;
      g.scene.traverse((q) => {
        if (q.isMesh && q.geometry?.attributes?.position?.count === 41 * 17 + 2) bm = q;
      });
      if (bm) {
        window.BM = bm;
        bm.updateWorldMatrix(true, false);
        const v = bm.position.clone();
        for (const c of window.SURF(h)) {
          v.set(...c);
          bm.worldToLocal(v);
          if (v.x < 0 || v.x > 4.55) continue;
          const d = 0.088 - Math.max(Math.abs(v.y), Math.abs(v.z));
          if (d > deep) {
            deep = d;
            where = [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)];
          }
        }
      } else deep = -1;
    }
    return { ...o, deep: +deep.toFixed(3), where, key: g.interact.current?.label ?? '', cam: [+P.camera.yaw.toFixed(2), +P.camera.pitch.toFixed(2)] };
  },
};
/** The new way: to the sign, holds the key as long as it is asked, then helps him up. `after` moves the mouse and the feet while he may. */
const play = (after) =>
  new Function(
    'return { play(g, s, hands) { const A = window.A, P = g.player, h = window.K(), p = P.position, lab = g.interact.current?.label ?? ""; const m = g.ui.marks.get("goal"), q = m && (typeof m.pos === "function" ? m.pos() : m.pos), to = q ? Math.atan2(q.x - p.x, q.z - p.z) : 0, d = q ? Math.hypot(q.x - p.x, q.z - p.z) : 0; const go = (r) => { hands.turn(to, -0.2); hands.keys(s > 0.6 && d > r ? "KeyW" : ""); }; if (A.t === undefined && !/^Hold/.test(lab)) return go(1); if (A.t === undefined && s > 1) A.t = s; const u = s - (A.t ?? s); if (/^Help/.test(lab)) { A.h ??= s; hands.keys(""); if (s - A.h > .6 && !A.hh) { A.hh = 1; hands.tap("KeyE"); } return; } if (u < .6) return hands.keys(""); if (u < 9 && !A.h && !(/Help/.test(g.ui.marks.get("goal") ? document.querySelector(".b-obj")?.innerText ?? "" : ""))) return (' +
      after +
      ')(g, u, hands, "KeyE", A); if (u > 6 && !A.h && d > 3.6 && !P.guide) return go(2); (' +
      after +
      ')(g, u, hands, "", A); } }',
  )().play;
const LONG = 44;
export const moments = {
  stand: { ...base, secs: LONG, play: play(`(g, u, hands, k) => hands.keys(k)`) },
  round: { ...base, secs: LONG, play: play(`(g, u, hands, k) => { hands.keys(k); hands.mouse(7 * Math.sin(u * .5), 0); }`) },
  mix: { ...base, secs: LONG, play: play(`(g, u, hands, k) => { hands.keys(u > 2 && u < 3 ? "" : k); hands.mouse(9 * Math.sin(u * .45), 0); }`) },
  late: { ...base, secs: LONG, play: play(`(g, u, hands, k) => hands.keys(u > 1.7 && u < 2.6 ? "" : k)`) },
  /** stands across the beam while Kaka digs, then takes the rifle */
  across: {
    ...base,
    secs: 52,
    play: new Function(
      'return { play(g, s, hands) { const A = window.A, l = g.interact.current?.label ?? "", k = g.missions.run?.data.kaka; if (/^Take/.test(l)) { A.k ??= s; hands.keys(""); if (s - A.k > 0.5) hands.tap("KeyE"); return; } if (A.k) return hands.keys(""); if (k?.stage === "digs") { hands.keys(""); if (!A.p) { A.p = 1; g.player.teleport(-126.93, -157.47, -1.2); } return; } (' +
        String(play(`(g, u, hands, k) => hands.keys(k)`)).replace(/^play\(/, 'function (') +
        ')(g, s, hands); } }',
    )().play,
  },
};
