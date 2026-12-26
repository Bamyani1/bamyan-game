// node poses.mjs <out.json> : how the game sets Jan's bones in the moments from which the cloth learns to move
import fs from 'fs';
import { createServer } from 'vite';
import { launch } from '../../qa/browser.mjs';

const CLIPS = { walk1: ['walk', 0.05], walk2: ['walk', 0.55], sprint1: ['sprint', 0.1], sprint2: ['sprint', 0.35], sit: ['sit_chair', 0.5], cheer: ['cheer', 1.6], point: ['wave', 0.9], pickup: ['pickup', 0.6] };
const GUN = {
  stand: [{ up: false }, 1.5],
  aim: [{ up: true }, 1.5],
  crouch: [{ up: true, low: true }, 1.5],
  low: [{ v: 1.6, low: true }, 1.7],
  run1: [{ v: 4.2, run: 1 }, 1.5],
  run2: [{ v: 4.2, run: 1 }, 1.75],
  load: [{ up: true, at: [[0.5, 'load']] }, 1.4],
};
const root = new URL('../../..', import.meta.url).pathname;
const server = await createServer({ root, logLevel: 'error', server: { port: +(process.env.PORT ?? 5294), hmr: false } });
await server.listen();
const browser = await launch();
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto(`${server.resolvedUrls.local[0]}tools/qa/arm.html`);
  await page.waitForFunction('document.title === "ready"', null, { timeout: 120000 });
  const r = await page.evaluate(
    async ([clips, gun]) => {
      await __load('hero', 'ak');
      const { Rig } = await import('/src/actors/rig.ts');
      const first = __rig(),
        body = first.def.meshes[0],
        own = body.joints.filter((j) => !first.def.bones[j].name.startsWith('cloth_')) /* they come first */,
        names = own.map((j) => first.def.bones[j].name),
        out = {};
      const keep = (name, rig) => {
        const m = new Float32Array(body.joints.length * 16);
        rig.matrices(body, m);
        out[name] = { skin: Array.from(m.subarray(0, own.length * 16)), at: own.map((j) => Array.from(rig.mp.slice(j * 3, j * 3 + 3))), turn: own.map((j) => Array.from(rig.mq.slice(j * 4, j * 4 + 4))) };
      };
      const still = new Rig(first.def, first.lib);
      for (const [name, [clip, t]] of Object.entries(clips)) {
        still.poseAt(still.lib.get(clip), t);
        keep(name, still);
      }
      const bare = new Rig(first.def, first.lib);
      for (let n = 0; n < 50; n++) bare.update(1 / 30);
      keep('free', bare);
      for (const [name, [d, secs]] of Object.entries(gun)) {
        __play(d, secs, [], [], 64, 64);
        keep(name, first);
      }
      return { names, inv: body.inv.slice(0, own.length).map((m) => m.elements), poses: out };
    },
    [CLIPS, GUN],
  );
  fs.writeFileSync(process.argv[2], JSON.stringify(r));
  console.log(Object.entries(r.poses).map(([k, p]) => `${k} ${p.at[r.names.indexOf('Bip01_Pelvis')][1].toFixed(2)}`).join(', '));
} finally {
  await browser.close();
  await server.close();
}
