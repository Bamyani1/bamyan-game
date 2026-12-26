// How deep the hero's body sits in walls, against what is DRAWN and against what stops him, every part of him on every frame.
//   node tools/qa/inwall.mjs s01_night      a mission, played by its own robot; any job of missions.mjs
//   node tools/qa/inwall.mjs course [words] a course of walls, corners, pillars, doors: he walks, runs, turns, aims, fights, falls, crouches, climbs and waits beside them
//   node tools/qa/inwall.mjs map            the ground round the places of mission one: where he can stand with his middle nearer to a drawn wall than his own width, and walls that nobody sees
//   pics-s04_road: the mission, with pictures of up to 18 places where something is more than 10 cm in a wall (only .txt comes back from GitHub: take that end off)
//   --ref <commit>: another version; old-course, old-map, old-s01_night: as it was before the walls held him (26 December 2026)
// On GitHub: npm run cloud -- <branch> inwall:s01_night inwall:course
import fs from 'fs';
import path from 'path';
import os from 'os';
import { execFileSync, spawn } from 'child_process';
import { pathToFileURL } from 'url';

const ROOT = path.resolve(import.meta.dirname, '../..'),
  OUT = path.join(ROOT, 'work/replay');

/** Runs in the page from its start, waits for the game. window.__inwall then holds the numbers. */
export function probe() {
  const NOT =
    /^(own_arms|trees|throng|animals|air_|smallbugs|small|npc:|light|ground|nature|fx_|birds|name_boards)|terrain|\/far|firelight|grass|sky|crowd|road|cloth|smoke/;
  /** thickness of each part, metres; `b`: the point lies between two joints */
  const PARTS = [
      ['head', 'Head', 0.1, null, 0.07],
      ['chest', 'Spine2', 0.13],
      ['belly', 'Pelvis', 0.13],
      ['shoulder', 'L_UpperArm', 0.06],
      ['shoulder', 'R_UpperArm', 0.06],
      ['elbow', 'L_Forearm', 0.05],
      ['elbow', 'R_Forearm', 0.05],
      ['hand', 'L_Hand', 0.05, 0],
      ['hand', 'R_Hand', 0.05, 1],
      ['thigh', 'L_Thigh', 0.08, 'L_Calf'],
      ['thigh', 'R_Thigh', 0.08, 'R_Calf'],
      ['knee', 'L_Calf', 0.06],
      ['knee', 'R_Calf', 0.06],
      ['foot', 'L_Foot', 0.05],
      ['foot', 'R_Foot', 0.05],
      ['foot', 'L_Toe0', 0.03],
      ['foot', 'R_Toe0', 0.03],
    ],
    RISE = 0.36;
  const res = (window.__inwall = { frames: 0, near: 0, bad: 0, kinds: {}, cases: {}, core: {}, ms: 0, worst: [], errors: [] });
  let g, P, T, RP, G, W, D, mine, a, b, c, c2, m, im, last, gone, turn, mid;
  const SOFT = new Set([15, 22, 29, 30, 38]);
  const solid = (n) => ((0xffff << 16) | n) >>> 0,
    raw = new WeakMap(),
    placed = new WeakMap();
  const read = (at) => {
    if (at.getX) return at.array;
    if (!raw.has(at)) {
      const gl = g.engine.renderer.getContext(),
        C = { 5126: Float32Array, 5122: Int16Array, 5123: Uint16Array, 5121: Uint8Array }[at.type],
        held = gl.getParameter(gl.ARRAY_BUFFER_BINDING),
        src = new C(at.count * at.itemSize);
      gl.bindBuffer(gl.ARRAY_BUFFER, at.buffer);
      gl.getBufferSubData(gl.ARRAY_BUFFER, 0, src);
      gl.bindBuffer(gl.ARRAY_BUFFER, held);
      raw.set(at, src);
    }
    return raw.get(at);
  };
  /** The corners of a mesh in the world. Houses keep theirs in the graphics chip only. */
  const corners = (o, k) => {
    const pos = o.geometry.attributes.position;
    m.copy(o.matrixWorld);
    if (o.isInstancedMesh) (o.getMatrixAt(k, im), m.multiply(im));
    const key = m.elements.join(),
      was = !k && placed.get(o);
    if (was && was.key === key && was.pos === pos && was.v === pos.version && g.time - was.t < 30) return was.p;
    const src = pos.getX ? null : read(pos),
      /* what a closed shop has taken in, and stalls that are not there now (GOES_IN in town/material.ts) */ goes = o.geometry.attributes.aE,
      e = goes && gone && /^(town|village)0$/.test(o.name) ? read(goes) : null;
    const p = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      if (src) a.fromArray(src, i * pos.itemSize);
      else a.fromBufferAttribute(pos, i);
      if (e && e[i * 4 + 3] > 3) {
        const w = e[i * 4 + 3],
          n = 4 * (e[i * 4 + 2] + (w % 4) * 256);
        a.x += gone[n] * (w >> 2) * 0.04;
        a.z += gone[n + 1] * (w >> 2) * 0.04;
      } else if (e && e[i * 4 + 2] + e[i * 4 + 3] && gone[4 * (1024 + e[i * 4 + 2] + 256 * e[i * 4 + 3])] > 0.5) a.set(0, -99, 0);
      a.applyMatrix4(m).toArray(p, i * 3);
    }
    if (!k) placed.set(o, { key, pos, v: pos.version, p, t: g.time });
    return p;
  };
  /** A second physics world, made of the triangles that are drawn round a place. */
  const drawn = (cx, cz, r, cy) => {
    const w = new RP.World({ x: 0, y: 0, z: 0 }),
      names = new Map(),
      S = new T.Sphere(),
      moves = [];
    g.scene.updateMatrixWorld(true);
    /* the coarse town lies in the scene under the fine one, but is not drawn there */ const fine = [];
    g.scene.traverseVisible((o) => {
      if (o.name !== 'town0' || !o.isMesh) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      fine.push(new T.Box3().copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
    });
    g.scene.traverseVisible((o) => {
      if (!o.isMesh || o.isSkinnedMesh) return;
      const coarse = /^town[12]$/.test(o.name);
      const way = [];
      for (let q = o; q && q !== g.scene; q = q.parent) {
        if (q === P.root || q.userData?.rig || q.userData?.nobody) return;
        way.unshift(q.name || q.type);
      }
      const name = way.join('/'),
        mat = [o.material].flat()[0],
        geo = o.geometry,
        pos = geo.attributes.position;
      if (
        NOT.test(name) ||
        !pos ||
        (pos.getX && !pos.array && !pos.data) ||
        !mat ||
        /Shader|Basic|Sprite/.test(mat.type) ||
        (mat.transparent && !/glass/i.test(mat.name))
      )
        return;
      if (P.reach.load === o || P.vehicle?.root === o) return;
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      const idx = geo.index?.array,
        first = geo.drawRange.start,
        end = Math.min(geo.index?.count ?? pos.count, first + geo.drawRange.count);
      for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
        m.copy(o.matrixWorld);
        if (o.isInstancedMesh) (o.getMatrixAt(k, im), m.multiply(im));
        S.copy(geo.boundingSphere).applyMatrix4(m);
        if (S.radius < 0.12 || !(Math.hypot(S.center.x - cx, S.center.z - cz) < r + S.radius)) continue;
        const p = corners(o, k),
          /* cloth, light, twigs, meat and greens (SOFT in world/town/faces.ts) give way */ soft =
            /^(town|village)\d$/.test(o.name) && geo.attributes.aD ? read(geo.attributes.aD) : null,
          out = [];
        for (let t = first; t + 2 < end; t += 3) {
          const i = 3 * (idx ? idx[t] : t),
            j = 3 * (idx ? idx[t + 1] : t + 1),
            l = 3 * (idx ? idx[t + 2] : t + 2);
          if (Math.max(p[i], p[j], p[l]) < cx - r || Math.min(p[i], p[j], p[l]) > cx + r) continue;
          if (Math.max(p[i + 2], p[j + 2], p[l + 2]) < cz - r || Math.min(p[i + 2], p[j + 2], p[l + 2]) > cz + r) continue;
          if (soft && SOFT.has(soft[4 * (i / 3)])) continue;
          if (coarse && fine.some((q) => p[i] > q.min.x && p[i] < q.max.x && p[i + 2] > q.min.z && p[i + 2] < q.max.z)) continue;
          if (Math.max(p[i + 1], p[j + 1], p[l + 1]) < cy - 4 || Math.min(p[i + 1], p[j + 1], p[l + 1]) > cy + 5) continue;
          if (p[i] === p[j] && p[i] === p[l] && p[i + 2] === p[j + 2] && p[i + 2] === p[l + 2]) continue;
          for (const q of [i, j, l]) out.push(p[q], p[q + 1], p[q + 2]);
        }
        if (!out.length) continue;
        const co = w.createCollider(
          RP.ColliderDesc.trimesh(
            new Float32Array(out),
            Uint32Array.from({ length: out.length / 3 }, (_, i) => i),
          ),
        );
        names.set(co.handle, name + (mat.name && !name.endsWith(mat.name) ? ':' + mat.name : ''));
        if (!o.isInstancedMesh && !/^(town|village|heritage)/.test(name))
          moves.push({ o, co, from: o.matrixWorld.clone().invert(), last: o.matrixWorld.clone(), v: pos.version, on: true });
      }
    });
    w.step();
    return { w, names, moves, x: cx, z: cz, t: g.time };
  };
  /** Cars and doors have gone on since then, things were taken away, and earth was dug (true: all of it anew). */
  const carry = () => {
    if (D.moves.some((q) => q.o.geometry.attributes.position?.version !== q.v)) return true;
    let is = false;
    for (const q of D.moves) {
      let on = true,
        top = q.o;
      for (; top.parent && on; top = top.parent) on = top.visible;
      on &&= top === g.scene;
      if (on !== q.on) (q.co.setEnabled((q.on = on)), (is = true));
      if (!on) continue;
      q.o.updateWorldMatrix(true, false);
      if (q.last.elements.every((v, i) => Math.abs(v - q.o.matrixWorld.elements[i]) < 1e-4)) continue;
      q.last.copy(q.o.matrixWorld);
      m.multiplyMatrices(q.last, q.from).decompose(c, turn, c2);
      q.co.setTranslation(c);
      q.co.setRotation(turn);
      is = true;
    }
    if (is) D.w.step();
    return false;
  };
  window.__drawn = drawn;
  const ray = { origin: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: 0 } };
  const cast = (w, x, y, z, dx, dy, dz, far, mask, own) => {
    Object.assign(ray.origin, { x, y, z });
    Object.assign(ray.dir, { x: dx, y: dy, z: dz });
    return w.castRayAndGetNormal(ray, far, false, undefined, mask, undefined, own);
  };
  /** How deep `p` with its thickness is behind the first wall, seen from his middle at that height. */
  const depth = (w, p, thick, y0, mask, own) => {
    const d = behind(w, P.roped ? mid : P.position, p, thick, y0, mask, own);
    if (!d || !P.lean) return d;
    /* leaning out beside a wall his chest is round the corner: seen from there */ P.rig.bone('Spine2', c2);
    const o = P.position,
      l = Math.hypot(c2.x - o.x, c2.z - o.z);
    if (l > 0.04 && cast(w, o.x, c2.y, o.z, (c2.x - o.x) / l, 0, (c2.z - o.z) / l, l, mask, own)) return d;
    const e = behind(w, c2, p, thick, y0, mask, own);
    return e && e.into < d.into ? e : e ? d : null;
  };
  const behind = (w, o, p, thick, y0, mask, own) => {
    const l = Math.hypot(p.x - o.x, p.z - o.z);
    if (l < 0.04) return null;
    const dx = (p.x - o.x) / l,
      dz = (p.z - o.z) / l,
      h = cast(w, o.x, p.y, o.z, dx, 0, dz, l + thick, mask, own);
    if (!h || h.timeOfImpact < 0.02 || Math.abs(h.normal.y) > 0.6) return null;
    const into = (l + thick - h.timeOfImpact) * Math.abs(h.normal.x * dx + h.normal.z * dz);
    if (into < 0.02) return null;
    /* a kerb or a step under his foot is no wall */ const x = o.x + dx * (h.timeOfImpact + 0.02),
      z = o.z + dz * (h.timeOfImpact + 0.02),
      top = cast(w, x, y0 + RISE, z, 0, -1, 0, RISE, mask, own);
    if (p.y < y0 + RISE && top && top.timeOfImpact > 0.001) return null;
    /* a hand or a knee on top of a wall, only a little too low, is no hand in a wall */ const over = cast(
        w,
        p.x,
        p.y + 0.35,
        p.z,
        0,
        -1,
        0,
        0.35 + thick,
        mask,
        own,
      ),
      sunk = over && over.timeOfImpact > 0.001 ? 0.35 + thick - over.timeOfImpact : 9;
    if (sunk < 0.05) return null;
    return { into: Math.min(into, sunk), hit: h.collider };
  };
  const state = () => {
    const r = P.rig,
      l = [];
    if (P.over.hang) l.push('hang');
    if (P.over.vault) l.push('vault');
    if (P.busy) l.push('busy');
    if (P.board) l.push('car');
    if (P.crouching) l.push('crouch');
    if (r.four > 0.05) l.push('crawl');
    if (!P.grounded) l.push('air');
    if (P.arms?.now) l.push('gun');
    if (P.state !== 'foot') l.push(P.state);
    if (P.posing) l.push('posing');
    if (P.reach.load) l.push('load');
    if (P.camera.mode !== 'follow') l.push('scene');
    const v = P.velocity.length(),
      now = P.deeds?.now;
    if (now) l.push(now);
    return l.join(' ') || (v > 3.4 ? 'run' : v > 0.3 ? 'walk' : 'stand');
  };
  /** Long guns: the ends and the middle, in the space of the gun. */
  const guns = () => {
    const l = [];
    P.root.traverse((o) => {
      if (!/^gun_/.test(o.name) || !o.visible || !seen(o)) return;
      o.updateWorldMatrix(true, !o.userData.ends);
      let e = o.userData.ends;
      if (!e) {
        const inv = new T.Matrix4().copy(o.matrixWorld).invert(),
          all = [],
          box = new T.Box3();
        /* only its largest part: a magazine may be on its way to the ground */ let big = null;
        const count = (q) => (q?.isMesh && q.geometry.attributes.position?.getX ? q.geometry.attributes.position.count : 0);
        o.traverseVisible((q) => {
          if (count(q) > count(big)) big = q;
        });
        m.multiplyMatrices(inv, big.matrixWorld);
        const v = big.geometry.attributes.position;
        for (let i = 0; i < v.count; i++) all.push(new T.Vector3().fromBufferAttribute(v, i).applyMatrix4(m));
        box.setFromPoints(all);
        const s = box.getSize(new T.Vector3()),
          k = s.x > s.y ? (s.x > s.z ? 'x' : 'z') : s.y > s.z ? 'y' : 'z';
        e = o.userData.ends = [0.03, 0.3, 0.7, 0.97].map((f) => {
          const at = box.min[k] + s[k] * f;
          return new T.Box3().setFromPoints(all.filter((v) => Math.abs(v[k] - at) < s[k] * 0.03)).getCenter(new T.Vector3());
        });
      }
      for (const v of e) l.push(v.clone().applyMatrix4(o.matrixWorld));
    });
    return l;
  };
  /** Out of his own eyes only the shadow of him and of his gun is drawn. */
  const seen = (o) => {
    let is = false;
    o.traverseVisible((q) => {
      if (is || !q.isMesh || !(q.layers.mask & 1)) return;
      is = [q.material].flat().some((m) => m.colorWrite && m.visible && m.name !== 'shade');
    });
    return is;
  };
  const look = () => {
    if (!P.rig || P.riding || P.state === 'dead' || !P.root.visible || g.paused) return;
    /* on a rope his place is behind his feet, in the rock */ const o = P.roped ? P.rig.bone('Pelvis', mid).setY(P.position.y) : P.position,
      own = P.body,
      kase = window.__case;
    if (kase === '') return;
    if (kase !== D?.kase || !D || Math.hypot(o.x - D.x, o.z - D.z) > 4 || g.time - D.t > 1.5 || g.time < D.t || carry()) {
      D?.w.free();
      D = null;
      D = Object.assign(drawn(o.x, o.z, 7, o.y), { kase });
      last = null;
    }
    res.frames++;
    const mask = solid(G.STATIC | G.VEHICLE | G.PROP);
    let near = false;
    for (let i = 0; i < 8 && !near; i++) near = !!cast(D.w, o.x, o.y + 0.9, o.z, Math.sin(i * 0.7854), 0, Math.cos(i * 0.7854), 0.75);
    /* did his middle go through something that is drawn? */ if (last && o.distanceTo(last) < 1) {
      const l = Math.hypot(o.x - last.x, o.z - last.z);
      if (l > 0.003)
        for (const h of [0.5, 1.2]) {
          const q = cast(D.w, last.x, o.y + h, last.z, (o.x - last.x) / l, 0, (o.z - last.z) / l, l);
          if (!q || Math.abs(q.normal.y) > 0.6) continue;
          const k = `${D.names.get(q.collider.handle)} | ${Math.round(o.x)},${Math.round(o.z)} | ${state()}`;
          res.core[k] = (res.core[k] ?? 0) + 1;
        }
    }
    last = (last ?? new T.Vector3()).copy(o);
    if (!near) return;
    if (!seen(P.root)) return void (res.eyes = (res.eyes ?? 0) + 1);
    res.near++;
    let worst = 0,
      where = '';
    const how = state(),
      check = (name, p, thick) => {
        const d = depth(D.w, p, thick, o.y);
        if (!d) return;
        const s = depth(g.physics.world, p, thick, o.y, mask, own),
          key = `${name} | ${how} | ${s && s.into > 0.02 ? 'wall' : 'drawn only'}`,
          k = (res.kinds[key] ??= { n: 0, n5: 0, n10: 0, worst: 0, at: [] });
        k.n++;
        if (d.into > 0.05) {
          k.n5++;
          if (kase) {
            const q = ((res.cases[kase] ??= {})[name] ??= [0, 0]);
            q[0]++;
            q[1] = Math.max(q[1], +(d.into * 100).toFixed(0));
          }
        }
        if (d.into > 0.1) k.n10++;
        if (d.into > k.worst + 0.01) {
          k.worst = d.into;
          k.at.unshift(
            `${(d.into * 100).toFixed(0)} cm at ${o.x.toFixed(1)},${o.y.toFixed(1)},${o.z.toFixed(1)} yaw ${P.yaw.toFixed(2)} t ${g.time.toFixed(2)} ${window.__case ?? window.__bot?.step?.() ?? ''} ${D.names.get(d.hit.handle)}`,
          );
          k.at.length = Math.min(4, k.at.length);
        }
        if (d.into > worst) where = `${name} in ${D.names.get(d.hit.handle)}`;
        worst = Math.max(worst, d.into);
      };
    for (const [name, k, thick, k2, up] of PARTS) {
      if (P.rig.key[k] < 0) continue;
      P.rig.bone(k, b);
      if (typeof k2 === 'number') P.root.localToWorld(P.rig.palm(k2, b));
      else if (k2) b.lerp(P.rig.bone(k2, c), 0.5);
      if (up) b.y += up;
      check(name, b, thick);
    }
    for (const p of guns()) check('gun', p, 0.02);
    if (worst > 0.05) res.bad++;
    window.__now = { worst, how, in: where };
  };
  /** A picture of him where something sits deep in a wall, once for each thing and place, from the side with the most room. */
  const taken = new Set();
  const photo = (draw, x) => {
    const { worst, how, in: where } = window.__now ?? {},
      o = P.position,
      k = `${where} ${how} ${Math.round(o.x / 3)},${Math.round(o.z / 3)}`;
    window.__now = null;
    if (!(worst > 0.1) || taken.has(k) || taken.size > 17) return;
    taken.add(k);
    const cam = g.engine.camera ?? g.camera,
      p = cam.position.clone(),
      q = cam.quaternion.clone(),
      l = [...Array(12)].map((_, i) => {
        const a = P.yaw + (i * Math.PI) / 6,
          h = cast(D.w, o.x, o.y + 1.3, o.z, Math.sin(a), 0, Math.cos(a), 3);
        return [a, h ? h.timeOfImpact : 3];
      }),
      [a, far] = l.sort((s, t) => t[1] - s[1])[0],
      d = Math.max(0.9, Math.min(2.7, far - 0.2));
    cam.position.set(o.x + Math.sin(a) * d, o.y + 1.75, o.z + Math.cos(a) * d);
    cam.lookAt(o.x, o.y + 0.95, o.z);
    cam.updateMatrixWorld(true);
    void window.__look?.();
    draw(...x);
    window.__shot(
      `${taken.size} ${window.__bot?.step?.() ?? ''} ${k} ${(worst * 100).toFixed(0)} cm`,
      g.engine.renderer.domElement.toDataURL('image/jpeg', 0.82),
    );
    cam.position.copy(p);
    cam.quaternion.copy(q);
    cam.updateMatrixWorld(true);
  };
  const wait = setInterval(async () => {
    if (!window.__ready || !window.__game?.player?.rig || g) return;
    g = window.__game;
    clearInterval(wait);
    P = g.player;
    T = window.THREE ?? (await import('three'));
    ({ RAPIER: RP, G } = await import('/src/core/physics.ts'));
    gone = (await import('/src/world/town/material.ts')).takenIn?.image.data;
    W = g.world;
    [a, b, c, c2, mid] = [1, 2, 3, 4, 5].map(() => new T.Vector3());
    [m, im] = [1, 2].map(() => new T.Matrix4());
    turn = new T.Quaternion();
    /* after everybody has moved him: just before the picture */ const draw = g.engine.render.bind(g.engine);
    g.engine.render = (...x) => {
      try {
        const t = performance.now();
        look();
        if (window.__shot) photo(draw, x);
        res.ms += performance.now() - t;
      } catch (e) {
        if (res.errors.length < 5) res.errors.push(String(e.stack ?? e).slice(0, 400));
      }
      if (res.frames % 300 === 0) window.__probed?.(JSON.stringify(res));
      return draw(...x);
    };
    window.__inwallOn = true;
  }, 50);
}

/** Walls [x, z, half width, half depth, height, yaw?], z is ahead of him; where he starts [x, z, yaw]; what he does [second, keys, more]. */
export function cases() {
  const L = {},
    wall = [[0, 1.2, 5, 0.2, 3]],
    side = (x) => [[x + Math.sign(x) * 0.2, 0, 0.2, 12, 3]],
    add = (n, walls, at, does, secs, more = {}) => {
      L[n] = { walls, at, does, secs, ...more };
      /* the older guns, seen from behind him: there it is in his hands from the start */ if (more.gun && does.some((d) => d[1] === 'KeyV'))
        L[`${n}, from behind`] = { walls, at, does: does.filter((d) => d[1] !== 'KeyV'), secs, gun: 2 };
    };
  const pace = { walk: 'KeyW AltLeft', jog: 'KeyW', sprint: 'KeyW ShiftLeft' };
  for (const [how, k] of Object.entries(pace)) {
    for (const [n, a] of [
      ['straight', 0],
      ['at 35', 0.6],
      ['at 70', 1.2],
    ])
      add(`${how} into a wall ${n}`, wall, [-Math.tan(a) * 1.5 * 0.7, -1.5, a], [[0.2, k]], 3);
    for (const [n, x] of [
      ['left', 0.34],
      ['right', -0.34],
    ])
      add(`${how} along a wall ${n}`, side(x), [0, -5, 0], [[0.2, k]], 2.4);
    add(`${how} into a corner`, [...wall, ...side(1)], [-0.6, -1.5, 0.35], [[0.2, k]], 3);
    add(
      `${how} round a corner`,
      [[-1.3, 0, 1, 1, 3]],
      [0.02, -2.5, 0],
      [
        [0.2, k],
        [1.1, k, { yaw: -1.57 }],
      ],
      3,
    );
    add(`${how} past a pillar`, [[0.36, 0, 0.12, 0.12, 3]], [0, -2.5, 0], [[0.2, k]], 2.4);
    add(
      `${how} through a door`,
      [
        [-1.45, 0, 1, 0.15, 3],
        [1.45, 0, 1, 0.15, 3],
      ],
      [-0.5, -2, 0.24],
      [[0.2, k]],
      2.6,
    );
    add(
      `${how} through a door, turns behind it`,
      [
        [-1.45, 0, 1, 0.15, 3],
        [1.45, 0, 1, 0.15, 3],
      ],
      [0, -2, 0],
      [
        [0.2, k],
        [1, k, { yaw: 1.5 }],
      ],
      2.6,
    );
  }
  const ways = { 'his face': 0, 'his back': 3.14, 'his left': -1.57, 'his right': 1.57 },
    by = (n) => [0, 0.62, ways[n]];
  for (const n of Object.keys(ways)) {
    add(`waits, a wall at ${n}`, wall, by(n), [], 9);
    add(`waits with the rifle, a wall at ${n}`, wall, by(n), [], 5, { gun: 1 });
    add(
      `turns on the spot, a wall at ${n}`,
      wall,
      by(n),
      [
        [0.2, 'KeyA'],
        [0.45, ''],
        [0.8, 'KeyS'],
        [1, ''],
        [1.4, 'KeyD'],
        [1.6, ''],
        [2, 'KeyW'],
        [2.3, ''],
        [2.6, 'KeyS'],
        [2.8, ''],
      ],
      3.6,
    );
    add(
      `rifle ready, turns, a wall at ${n}`,
      wall,
      by(n),
      [
        [0.1, 'KeyV'],
        [0.2, ''],
        [1.4, '', { yaw: 1.57 }],
        [2, '', { yaw: 3.14 }],
        [2.6, '', { yaw: 4.71 }],
        [3.2, '', { yaw: 0 }],
      ],
      4,
      { gun: 1 },
    );
    add(
      `aims round, a wall at ${n}`,
      wall,
      by(n),
      [
        [0.1, 'KeyV'],
        [0.2, ''],
        [1, '', { aim: 1 }],
        [1.6, '', { aim: 1, yaw: 1.57 }],
        [2.2, '', { aim: 1, yaw: 3.14 }],
        [2.8, '', { aim: 1, yaw: 4.71 }],
        [3.4, '', { aim: 1, yaw: 0 }],
      ],
      4.6,
      { gun: 1 },
    );
    add(`strikes, a wall at ${n}`, wall, by(n), [[0.3, '', { hit: 1 }]], 3);
    add(
      `guards and dodges, a wall at ${n}`,
      wall,
      by(n),
      [
        [0.2, 'KeyQ'],
        [1, ''],
        [1.3, 'KeyQ KeyS'],
        [1.4, ''],
        [2.2, 'KeyQ KeyD'],
        [2.3, ''],
        [3.1, 'KeyQ KeyA'],
        [3.2, ''],
      ],
      4,
    );
    add(
      `is hit, a wall at ${n}`,
      wall,
      by(n),
      [
        [0.3, '', { hurt: 1 }],
        [1.3, '', { hurt: 1 }],
      ],
      2.4,
    );
    add(`is knocked down towards a wall at ${n}`, wall, by(n), [[0.3, '', { knock: 1 }]], 5);
    add(
      `crouches, turns, a wall at ${n}`,
      wall,
      by(n),
      [
        [0.2, 'KeyC'],
        [0.27, ''],
        [1, 'KeyA'],
        [1.4, ''],
        [1.8, 'KeyS'],
        [2.2, ''],
        [2.6, 'KeyC'],
        [2.67, ''],
      ],
      3.6,
    );
    add(
      `lifts and carries, a wall at ${n}`,
      wall,
      by(n),
      [
        [0.2, '', { lift: 1 }],
        [2, 'KeyA'],
        [2.5, 'KeyW'],
        [3.4, 'KeyD'],
        [3.8, ''],
      ],
      4.6,
    );
  }
  for (const [n, x] of [
    ['left', 0.34],
    ['right', -0.34],
  ]) {
    add(
      `sneaks along a wall ${n}`,
      side(x),
      [0, -4, 0],
      [
        [0.1, 'KeyC'],
        [0.17, ''],
        [0.6, 'KeyW'],
      ],
      3,
    );
    add(
      `walks with the rifle along a wall ${n}`,
      side(x),
      [0, -4, 0],
      [
        [0.1, 'KeyV'],
        [0.2, ''],
        [1, 'KeyW'],
      ],
      3,
      { gun: 1 },
    );
    add(
      `aims and walks along a wall ${n}`,
      side(x),
      [0, -4, 0],
      [
        [0.1, 'KeyV'],
        [0.2, ''],
        [0.8, 'KeyW', { aim: 1 }],
      ],
      3.4,
      { gun: 1 },
    );
    add(`strikes along a wall ${n}`, side(x), [0, 0, 0], [[0.3, '', { hit: 1 }]], 3);
    add(
      `slides along a wall ${n}`,
      side(x),
      [0, -5, 0],
      [
        [0.1, 'KeyW ShiftLeft'],
        [1.3, 'KeyW ShiftLeft KeyC'],
        [1.5, 'KeyW'],
      ],
      3,
    );
    add(
      `jumps along a wall ${n}`,
      side(x),
      [0, -5, 0],
      [
        [0.1, 'KeyW ShiftLeft'],
        [1, 'KeyW ShiftLeft Space'],
        [1.1, 'KeyW'],
      ],
      3,
    );
    add(
      `leans out at a corner ${n}`,
      [[(x > 0 ? 1 : -1) * 1.3, 1, 1.2, 0.2, 3]],
      [(x > 0 ? 1 : -1) * 0.35, 0.42, 0],
      [
        [0.1, 'KeyV'],
        [0.2, ''],
        [0.9, '', { aim: 1 }],
      ],
      3,
      { gun: 1 },
    );
  }
  for (const h of [0.45, 0.8, 1.3, 2, 3])
    for (const [n, k, t] of [
      ['from standing', '', 0.4],
      ['out of a run', 'KeyW ShiftLeft', 0.75],
    ]) {
      const z = k ? 2.6 : 0.6;
      add(
        `jumps at ${h} m ${n}`,
        [[0, z + 1, 3, 1, h]],
        [0, 0, 0],
        [
          [0, k],
          [t, `${k} Space`],
          [t + 0.12, 'KeyW'],
          [t + 0.7, ''],
        ],
        4,
      );
    }
  add(
    'jumps down beside a wall',
    [
      [0, 0, 0.8, 0.8, 2],
      [1.2, 0, 0.15, 6, 5],
    ],
    [0.6, 0, 0],
    [
      [0.3, 'KeyW'],
      [1.3, ''],
    ],
    3.4,
    { up: 2 },
  );
  add(
    'stands at a table and turns',
    [[0, 1.1, 1, 0.4, 0.8]],
    [0, 0.35, 0],
    [
      [0.3, 'KeyA'],
      [0.5, ''],
      [1, 'KeyD'],
      [1.2, ''],
      [1.6, 'KeyW'],
      [2, ''],
    ],
    3,
  );
  return L;
}
/** Runs in the page. */
export async function course(list) {
  const g = window.__game,
    P = g.player,
    T = window.THREE,
    I = g.input,
    W = g.world,
    ph = g.physics,
    X = 300.2,
    Z = -236.3,
    { next } = await import('/src/core/next.ts'),
    { combat } = await import('/src/combat/index.ts'),
    guns = combat(g).guns,
    res = (window.__course = { done: 0, over: false, per: {}, errors: [] }),
    step = () => new Promise((f) => requestAnimationFrame(f)),
    held = new Set(),
    press = (l) => {
      for (const k of [...held]) if (!l.includes(k)) (held.delete(k), I.sim(k, false));
      for (const k of l) if (!held.has(k)) (held.add(k), I.sim(k, true));
    };
  g.missions.life.on = false;
  P.pose = P.posed = P.daily = null;
  g.vehicles.setTraffic?.(0);
  const alone = () => {
    for (const p of g.npcs.list) if (Math.hypot(p.position.x - X, p.position.z - Z) < 14) p.position.x += 60;
    for (const v of [...g.vehicles.list]) if (Math.hypot(v.position.x - X, v.position.z - Z) < 14) v.remove?.();
  };
  const y0 = W.floorAt(X, Z);
  for (const [name, q] of Object.entries(list)) {
    window.__case = '';
    press([]);
    I.mouse.left = I.mouse.right = false;
    if (P.reach.load) P.carry(null);
    P.rig.stop();
    P.stun = P.down = 0;
    P.crouching = false;
    P.health = P.stamina = 100;
    if (next.on !== (q.gun !== 2)) (guns.clear(), next.use(g, q.gun !== 2), await step());
    if (q.gun && !guns.own.length) await guns.give('enfield', { spare: 200, draw: false });
    if (!q.gun && guns.own.length) guns.clear();
    if (guns.own.length) guns.draw(q.gun === 2 ? guns.own[0] : null);
    const made = q.walls.map(([x, z, hx, hz, h, yaw = 0]) => {
      const m = new T.Mesh(new T.BoxGeometry(hx * 2, h + 0.3, hz * 2), new T.MeshStandardMaterial({ color: 0xa08560 })),
        c = ph.staticBox(X + x, y0 + h / 2 - 0.15, Z + z, hx, (h + 0.3) / 2, hz, yaw);
      m.position.set(X + x, y0 + h / 2 - 0.15, Z + z);
      m.rotation.y = yaw;
      g.scene.add(m);
      return () => (m.removeFromParent(), m.geometry.dispose(), ph.world.removeCollider(c, false));
    });
    P.teleport(X + q.at[0], Z + q.at[1], q.at[2], y0 + (q.up ?? 0) + 0.01);
    P.camera.yaw = q.at[2];
    let box = null;
    for (let i = 0; i < 40; i++) (alone(), await step());
    window.__case = name;
    const kinds = window.__inwall?.kinds ?? {},
      sum = () => Object.values(kinds).reduce((n, k) => n + k.n5, 0),
      was = sum();
    let i = -1,
      now = {};
    for (let t = 0; t < q.secs; t += 1 / 60) {
      while (i + 1 < q.does.length && t >= q.does[i + 1][0]) {
        const [, k, more = {}] = q.does[++i];
        now = more;
        press(k.split(' ').filter(Boolean));
        if (more.yaw !== undefined) P.camera.yaw = q.at[2] + more.yaw;
        const s = Math.sign(1.2 - q.at[1]) || 1,
          from = new T.Vector3(P.position.x, P.position.y, P.position.z - s);
        if (more.hurt) P.damage(8, from);
        if (more.knock) P.knock(from, 2);
        if (more.lift) {
          box = new T.Mesh(new T.BoxGeometry(0.45, 0.3, 0.35), new T.MeshStandardMaterial({ color: 0x9a7b50 }));
          const a = q.at[2] + (Math.abs(q.at[2]) < 0.1 ? 1.57 : 0);
          box.position.set(P.position.x + Math.sin(a) * 0.6, P.position.y + 0.17, P.position.z + Math.cos(a) * 0.6);
          g.scene.add(box);
          P.carry(box);
        }
      }
      I.mouse.right = !!now.aim;
      if (now.hit) I.mouse.leftHit = I.mouse.left = Math.floor(t * 60) % 16 === 0;
      else I.mouse.left = false;
      alone();
      await step();
      if (window.__stop?.(name, t)) await window.__hold;
    }
    res.per[name] = sum() - was;
    press([]);
    I.mouse.left = I.mouse.right = false;
    if (P.reach.load) P.carry(null);
    box?.removeFromParent();
    if (P.crouching) (press(['KeyC']), await step(), await step(), press([]));
    for (const f of made) f();
    for (let n = 0; n < 200 && (P.down > 0 || P.stun > 0 || !P.grounded); n++) await step();
    res.done++;
  }
  window.__case = '';
  res.over = true;
}

/** Runs in the page: 25 m round a place, every 20 cm. */
export async function ground([cx, cz, wide = 25]) {
  const g = window.__game,
    P = g.player,
    W = g.world,
    { RAPIER: RP, G } = await import('/src/core/physics.ts'),
    { HH, R } = await import('/src/actors/over.ts'),
    here = g.physics.world,
    solid = ((0xffff << 16) | G.STATIC | (G.FACE ?? 0)) >>> 0,
    cap = new RP.Capsule(HH, R),
    NO = { x: 0, y: 0, z: 0, w: 1 },
    ray = new RP.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }),
    res = { at: [cx, cz], free: 0, near: {}, unseen: {} };
  P.teleport(cx, cz, 0, W.floorAt(cx, cz));
  for (let i = 0; i < 90; i++) await new Promise((f) => requestAnimationFrame(f));
  W.faces?.step(cx, cz, wide + 2);
  g.physics.world.step();
  const y0 = W.floorAt(cx, cz),
    D = window.__drawn(cx, cz, wide + 2, y0),
    cast = (w, x, y, z, a, far, mask) => {
      Object.assign(ray.origin, { x, y, z });
      Object.assign(ray.dir, { x: Math.sin(a), y: 0, z: Math.cos(a) });
      return w.castRayAndGetNormal(ray, far, false, undefined, mask);
    };
  for (let x = cx - wide; x <= cx + wide; x += 0.2)
    for (let z = cz - wide; z <= cz + wide; z += 0.2) {
      const y = W.floorAt(x, z);
      if (Math.abs(y - y0) > 3 || here.intersectionWithShape({ x, y: y + HH + R + 0.06, z }, NO, cap, undefined, solid)) continue;
      res.free++;
      let deep = 0,
        of = '';
      const seen = [];
      for (let i = 0; i < 16; i++)
        for (const h of [0.5, 0.95, 1.4]) {
          const a = (i * Math.PI) / 8,
            d = cast(D.w, x, y + h, z, a, 1.2),
            c = cast(here, x, y + h, z, a, 1.2, solid);
          if (d && d.timeOfImpact > 0.01 && Math.abs(d.normal.y) < 0.6 && R - d.timeOfImpact > deep)
            ((deep = R - d.timeOfImpact), (of = D.names.get(d.collider.handle)));
          /* something stops him well before anything is drawn */ if (
            c &&
            h < 1 &&
            c.timeOfImpact < 0.45 &&
            c.timeOfImpact > 0.01 &&
            Math.abs(c.normal.y) < 0.6 &&
            (d ? d.timeOfImpact : 1.2) - c.timeOfImpact > 0.15
          )
            seen.push(+((d ? d.timeOfImpact : 1.2) - c.timeOfImpact).toFixed(2));
        }
      const k = `${Math.round(x)},${Math.round(z)}`;
      if (deep > 0.03) {
        const n = (res.near[k] ??= { n: 0, deep: 0, of });
        n.n++;
        if (deep > n.deep) Object.assign(n, { deep: +deep.toFixed(2), of, x: +x.toFixed(1), z: +z.toFixed(1) });
      }
      if (seen.length > 2) {
        const n = (res.unseen[k] ??= { n: 0, gap: 0, x: +x.toFixed(1), z: +z.toFixed(1) });
        n.n++;
        n.gap = Math.max(n.gap, ...seen);
      }
    }
  D.w.free();
  return res;
}

/** Loaded before another test (node --import): its page gets the probe from the start. */
async function rider(to) {
  const { chromium } = await import('playwright-core'),
    go = chromium.launch.bind(chromium);
  chromium.launch = async (...x) => {
    const b = await go(...x),
      page = b.newPage.bind(b);
    b.newPage = async (o) => {
      const p = await page(o);
      await p.exposeFunction('__probed', (s) => fs.writeFileSync(to, s));
      if (process.env.SHOTS)
        await p.exposeFunction('__shot', (n, s) =>
          fs.writeFileSync(to.replace(/\.json\.txt$/, `-${n.replace(/[^\w.,-]+/g, '_').slice(0, 120)}.jpg.txt`), Buffer.from(s.split(',')[1], 'base64')),
        );
      await p.addInitScript(probe);
      return p;
    };
    return b;
  };
}

function report(name, r) {
  const parts = {},
    cm = (v) => (v * 100).toFixed(0);
  for (const [k, v] of Object.entries(r.kinds)) {
    const p = (parts[k.split(' | ')[0]] ??= { n: 0, worst: 0 });
    p.n += v.n5;
    p.worst = Math.max(p.worst, v.worst);
  }
  console.log(
    `${name}: ${r.frames} pictures, ${r.near} beside a wall, in ${r.bad} of them (${((100 * r.bad) / Math.max(1, r.near)).toFixed(1)} %) some part is more than 5 cm in it`,
  );
  console.log(
    '  ' +
      (Object.entries(parts)
        .sort((a, b) => b[1].n - a[1].n)
        .map(([k, v]) => `${k} ${v.n} x, at most ${cm(v.worst)} cm`)
        .join('; ') || 'nothing'),
  );
  for (const [k, v] of Object.entries(r.kinds)
    .filter((x) => x[1].n5)
    .sort((a, b) => b[1].n5 - a[1].n5)
    .slice(0, 60))
    console.log(`  ${k}: ${v.n5} x over 5 cm, ${v.n10} x over 10 cm | ${v.at.slice(0, 2).join(' | ')}`);
  for (const [k, v] of Object.entries(r.cases))
    console.log(
      `  case ${k}: ${Object.entries(v)
        .map(([p, [n, w]]) => `${p} ${n} x, at most ${w} cm`)
        .join('; ')}`,
    );
  for (const [k, n] of Object.entries(r.core)) console.log(`  his middle goes through ${k} (${n} x)`);
  for (const e of r.errors) console.log('FAIL  the probe: ' + e.replace(/\s+/g, ' '));
}

async function main() {
  const args = process.argv.slice(2),
    at = args.indexOf('--ref'),
    old = args.some((q) => /^(pics-)?old-/.test(q)) ? '82ba0df8d7eb5a24a6e287b1ae0cb2558fd4c26d' : '',
    ref = at < 0 ? old : args.splice(at, 2)[1],
    [job = 'course', ...words] = args,
    name = job.replace(/^(pics-)?(old-)?/, ''),
    to = path.join(OUT, `inwall-${job}.json.txt`),
    git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { stdio: 'inherit' });
  fs.mkdirSync(OUT, { recursive: true });
  let url = ref ? '' : process.env.URL_BASE,
    srv = null,
    root = ROOT,
    ok = false;
  if (ref) {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'inwall-'));
    try {
      execFileSync('git', ['-C', ROOT, 'cat-file', '-e', `${ref}^{commit}`], { stdio: 'ignore' });
    } catch {
      git('fetch', '-q', '--depth', '1', 'origin', ref);
    }
    git('worktree', 'add', '-q', '--detach', '--force', root, ref);
    fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(root, 'node_modules'));
  }
  if (!url) {
    const { createServer } = await import('vite');
    srv = await createServer({
      root,
      logLevel: 'error',
      cacheDir: path.join(os.tmpdir(), `inwall-vite-${process.pid}`),
      server: { port: 5800 + Math.floor(Math.random() * 90), hmr: false, watch: null },
    });
    await srv.listen();
    url = srv.resolvedUrls.local[0].replace(/\/$/, '');
  }
  Object.assign(process.env, { BLIND: '1', DARK: '1', FAST: '1', LONG: process.env.LONG ?? '15' }, /^pics-/.test(job) ? { SHOTS: '1' } : {});
  if (name !== 'course' && name !== 'map') {
    const c = spawn('node', ['tools/qa/missions.mjs', name, '--size', '1200x750', '--out', path.join(OUT, name)], {
      cwd: root,
      env: { ...process.env, URL_BASE: url, INWALL: to, NODE_OPTIONS: `--import ${pathToFileURL(import.meta.filename)}` },
      stdio: 'inherit',
    });
    ok = !(await new Promise((f) => c.on('exit', f)));
    if (fs.existsSync(to)) report(name, JSON.parse(fs.readFileSync(to, 'utf8')));
    else ok = false;
  } else {
    const { launch } = await import('./browser.mjs'),
      b = await launch();
    try {
      const p = await b.newPage({ viewport: { width: 1000, height: 640 } });
      await p.routeWebSocket(/.*/, () => {});
      p.on('pageerror', (e) => console.log('FAIL  ' + (e.stack ?? e.message).slice(0, 300)));
      await p.addInitScript(probe);
      await p.goto(`${url}/?qa&t=12&quality=low${name === 'map' ? '&mission=s01_night&step=3' : ''}`, { waitUntil: 'load', timeout: 240000 });
      await p.waitForFunction('window.__ready && window.__inwallOn', null, { timeout: 500000 });
      const until = async (q) => {
        let r = null,
          bad = null;
        q.then((x) => (r = x ?? {})).catch((e) => (bad = e));
        while (!r && !bad) await p.waitForTimeout(1000);
        if (bad) throw bad;
        return r;
      };
      if (name === 'course') {
        await until(p.evaluate(course, Object.fromEntries(Object.entries(cases()).filter(([n]) => !words.length || words.some((w) => n.includes(w))))));
        const r = await p.evaluate(() => window.__inwall);
        fs.writeFileSync(to, JSON.stringify(r));
        report(name, r);
        ok = !r.errors.length;
      } else {
        const all = [];
        for (const w of PLACES) {
          const r = await until(p.evaluate(ground, w)),
            near = Object.values(r.near).sort((a, b) => b.deep - a.deep),
            un = Object.values(r.unseen).sort((a, b) => b.n - a.n);
          all.push(r);
          console.log(
            `${w.join()}: ${r.free} places to stand, ${near.reduce((n, q) => n + q.n, 0)} with his middle too near to a drawn wall, ${un.length} spots with a wall that nobody sees`,
          );
          for (const q of near.slice(0, 25)) console.log(`  ${q.x},${q.z}: ${(q.deep * 100).toFixed(0)} cm in ${q.of} (${q.n} places)`);
          for (const q of un.slice(0, 25)) console.log(`  unseen at ${q.x},${q.z}: ${(q.gap * 100).toFixed(0)} cm (${q.n} places)`);
        }
        fs.writeFileSync(to, JSON.stringify(all));
        ok = true;
      }
    } catch (e) {
      console.log('STOPPED: broke off: ' + (e.stack ?? e.message).slice(0, 400));
    } finally {
      await b.close().catch(() => {});
    }
  }
  await srv?.close();
  if (ref) (fs.rmSync(path.join(root, 'node_modules'), { force: true }), git('worktree', 'remove', '--force', root));
  console.log(ok ? 'ALL PASS' : 'STOPPED: FAILED');
  process.exit(ok ? 0 : 1);
}
/** Where mission one goes: home, over the fields, the open place, the way round it, the street of the bazaar and its end, the lane, the door. */
const PLACES = [
  [-640, -586],
  [-335, -165],
  [-262, -86],
  [-226, -118],
  [-200, -112],
  [-160, -125],
  [-62, -172],
  [-44, -155],
];
if (process.env.INWALL) await rider(process.env.INWALL);
else if (process.argv[1] === import.meta.filename) await main();
