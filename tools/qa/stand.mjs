// How high the hero stands over what is drawn under his feet, and a close picture from the side: node tools/qa/stand.mjs out "x,z[,yaw];..." [city] [seconds]. For each foot: the sole's height over the highest drawn ground or road under it (a ray against the meshes themselves), in cm. On a free Mac: npm run cloud -- --mac <branch> "stand.mjs out '480,260'"
import { launch } from './browser.mjs';
const [, , out, spots, city = 'bamyan', secs = '4'] = process.argv,
  b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1000, height: 700 } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&city=${city}&t=10&off=npcs`);
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  for (const [i, l] of spots.split(';').entries()) {
    const [x, z, yaw = 0] = l.split(',').map(Number);
    const go = () => p.evaluate(([x, z, yaw]) => {
      const g = __game;
      g.player.teleport(x, z, yaw, g.world.heightAt(x, z));
      return g.world.there(x, z);
    }, [x, z, yaw]);
    for (let q = 0; q < 200 && !(await go()); q++) await p.waitForTimeout(300);
    await go();
    await p.waitForTimeout(secs * 1000);
    const r = await p.evaluate(async () => {
      const THREE = await import('/node_modules/.vite/deps/three.js').catch(() => import('/node_modules/three/build/three.module.js')),
        { paving } = await import('/src/world/paving.ts'),
        g = __game, P = g.player, w = g.world, R = P.rig, ray = new THREE.Raycaster(), L = [], gone = new Set(), cm = (v) => (v === null || v === undefined ? null : +(v * 100).toFixed(1));
      g.scene.traverse((o) => {
        /* its points are on the graphics chip only */ if (o.isMesh && !o.geometry.attributes.position?.getX) return void (o.visible && gone.add(o.name || o.material.name || '?'));
        if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || !o.visible) return;
        for (let q = o; q; q = q.parent) if (q === P.root) return;
        o.geometry.boundingSphere ?? o.geometry.computeBoundingSphere();
        const s = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld);
        if (s.center.distanceTo(P.position) < s.radius + 3) L.push(o);
      });
      const under = (x, z, y) => {
          ray.set(new THREE.Vector3(x, y + 0.9, z), new THREE.Vector3(0, -1, 0));
          ray.far = 3;
          return ray.intersectObjects(L, false).slice(0, 4).map((h) => { const e = h.object.geometry.attributes.aEdge, f = h.face; return [h.object.name || h.object.material.name || h.object.type, cm(h.point.y - y), e ? +((e.getX(f.a) + e.getX(f.b) + e.getX(f.c)) / 3).toFixed(2) : '']; });
        },
        v = new THREE.Vector3(), y = P.position.y;
      return {
        unread: [...gone].slice(0, 9).join(),
        body: cm(P.position.y - w.heightAt(P.position.x, P.position.z)), root: cm(P.root.position.y - y), ground: P.ground, ik: +R.ikOn.toFixed(2), footY: R.footY.map(cm),
        road: cm(paving.over(P.position.x, P.position.z, w.heightAt(P.position.x, P.position.z))),
        feet: ['L_Foot', 'R_Foot'].map((k) => { R.bone(k, v); const a = [v.x, v.y, v.z]; return { ankle: cm(a[1] - y), ground: cm(w.heightAt(a[0], a[2]) - y), body: cm(g.physics.groundY(a[0], y + 1, a[2], 3) - y), drawn: under(a[0], a[2], y) }; }),
        around: [-1.5, -0.75, 0, 0.75, 1.5].map((d) => { const X = P.position.x + d, Z = P.position.z; return [d, cm(w.heightAt(X, Z) - y), cm(paving.over(X, Z, w.heightAt(X, Z))), under(X, Z, y).slice(0, 2)]; }),
      };
    });
    console.log(`${l}\n  ${JSON.stringify(r)}`);
    await p.evaluate(() => {
      const g = __game, P = g.player, c = g.camera, was = c.updateMatrixWorld.bind(c);
      c.updateMatrixWorld = (f) => { const a = P.root.position; c.position.set(a.x + 1.5, a.y + 0.22, a.z + 0.5); c.lookAt(a.x, a.y + 0.12, a.z); return was(f); };
    });
    await p.waitForTimeout(1200);
    await p.screenshot({ path: `${out}/stand_${i}.png` });
    await p.evaluate(() => delete __game.camera.updateMatrixWorld);
  }
} finally {
  await b.close();
}
