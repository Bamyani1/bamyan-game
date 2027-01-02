import * as THREE from 'three';
import { Engine } from './core/engine';
import { Physics } from './core/physics';
import { Input } from './core/input';
import { words } from './game/words';
import { Assets } from './core/assets';
import { next } from './core/next';
import { stood } from './core/later';
import { breath } from './core/steps';
import { warm } from './core/warm';
import { watch } from './core/lost';
import { tidy, wear } from './core/wear';
import { World } from './world/world';
import { Faces } from './world/faces';
import { Shells } from './vehicles/shell';
import { Sky } from './world/sky';
import { loadStars } from './world/stars';
import { Terrain } from './world/terrain';
import { Beside } from './core/beside';
import { DARI, dariOf } from './core/read';
import { here, pick, turnBack } from './city';
import { leadOf } from './game/lead';
import { stuck, weaving, woven } from './ui/loom';
import type { EventKey, Events, Game, Interactable, Settings, System } from './core/types';
/** Each module exports `create(g: Game): System`. A module that fails to load or start is reported and skipped; the rest keeps running. */
const MODULES: Record<string, () => Promise<{ create(g: Game): System }>> = {
  ground: () => import('./world/ground'),
  valley: () => import('./world/valley/index'),
  amir: () => import('./world/amir/index'),
  nature: () => import('./world/nature'),
  air: () => import('./world/air'),
  loose: () => import('./world/loose'),
  tracks: () => import('./world/tracks'),
  trail: () => import('./world/trail'),
  animals: () => import('./world/animals/index'),
  heritage: () => import('./world/heritage/index'),
  town: () => (bareCity ? import('./world/town/bare') : import('./world/town/index')),
  combat: () => import('./combat/index'),
  player: () => import('./actors/player'),
  npcs: () => import('./actors/npcs'),
  vehicles: () => import('./vehicles/index'),
  audio: () => import('./audio/index'),
  ui: () => import('./ui/index'),
  planes: () => import('./planes/index'),
  horses: () => import('./horses/index'),
  fight: () => import('./fight/index'),
  missions: () => import('./game/missions'),
  occupied: () => import('./game/town/index'),
  landmarks: () => import('./city/landmarks'),
} as never;
/** What a part needs from other parts before it can start. All others start side by side: while one waits for a file or a helper, the next one works. */
const NEEDS: Record<string, string[]> = {
  nature: ['terrain'] /* tree widths and sheaves ask for the plots */,
  valley: ['terrain'],
  landmarks: ['terrain'],
  amir: ['valley'],
  player: ['heritage', 'town', 'landmarks'],
  audio: ['heritage', 'town'],
  planes: ['town', 'player'],
  horses: ['town', 'player'],
  fight: ['player', 'npcs'],
  missions: ['ground', 'valley', 'amir', 'nature', 'animals', 'heritage', 'town', 'player', 'npcs', 'vehicles', 'ui'],
};
/** The parts with the longest work beside the game ask for it first. */
const FIRST = ['heritage', 'town'];
const q = new URLSearchParams(location.search);
const step = weaving;
/** a city of tiles alone is loaded (src/city) */ let bareCity = false;
const stub = (): any =>
  new Proxy(function () {}, {
    get: (_t, k) =>
      k === 'then'
        ? undefined
        : k === 'list'
          ? []
          : k === Symbol.toPrimitive
            ? () => 0
            : k === 'blocking'
              ? false
              : k === 'wanted'
                ? 0
                : k === 'loop'
                  ? () => ({ set() {}, stop() {} })
                  : stub(),
    apply: () => Promise.resolve(),
    set: () => true,
  });
async function boot() {
  const city = await pick(q);
  bareCity = !city.core;
  if (bareCity) NEEDS.valley = ['terrain', 'ground']; /* its tiles are asked for at once and want the road surfaces */
  let saved: Partial<Settings> = {};
  try {
    saved = JSON.parse(localStorage.getItem('bamyan.settings') ?? '{}') ?? {};
  } catch {
    /* unreadable: the standard settings */
  }
  const settings: Settings = {
    quality: 'high',
    sens: 1,
    invertY: false,
    master: 0.8,
    music: 0.6,
    action: 0.6,
    sfx: 0.9,
    voice: 0.9,
    ...saved,
    dari: dariOf(saved),
    dariWas: DARI,
  };
  if (q.get('quality')) settings.quality = q.get('quality') as Settings['quality'];
  if (!['low', 'medium', 'high', 'ultra'].includes(settings.quality)) settings.quality = 'high';
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const engine = new Engine(canvas, settings);
  const worn = q.has('wear') ? +q.get('wear')! : (city.wear ?? 0);
  engine.worn = worn > 0;
  delete (settings as { clean?: boolean }).clean; /* the choice of the day when worn was the standard; it no longer counts */
  if (q.has('clean')) settings.worn = q.get('clean') === '0';
  tidy(engine, !settings.worn);
  delete (settings as { moves?: string }).moves; /* the choice of the day when ours were the standard; it no longer counts */
  if (q.has('moves')) settings.ours = q.get('moves') === 'ours';
  const subs = new Map<string, Set<(e: never) => void>>();
  const items = new Map<string, Interactable>();
  let cur: Interactable | null = null;
  const g = {
    engine,
    scene: engine.scene,
    camera: engine.camera,
    physics: new Physics(),
    beside: new Beside(),
    input: new Input(canvas),
    assets: new Assets(),
    world: new World(),
    settings,
    saveSettings: () => {
      try {
        localStorage.setItem('bamyan.settings', JSON.stringify(settings));
      } catch {
        /* no storage: they hold until the page closes */
      }
    },
    time: 0,
    rate: 1,
    paused: false,
    started: false,
    q,
    interact: {
      add: (i: Interactable) => void items.set(i.id, i),
      remove: (id: string) => void items.delete(id),
      get current() {
        return cur;
      },
    },
    town: stub(),
    player: stub(),
    npcs: stub(),
    vehicles: stub(),
    ui: stub(),
    missions: stub(),
    audio: stub(),
    heritage: stub(),
    on(k: EventKey, f: (e: never) => void) {
      let s = subs.get(k);
      if (!s) subs.set(k, (s = new Set()));
      s.add(f);
      return () => void s!.delete(f);
    },
    emit(k: EventKey, e: Events[EventKey]) {
      subs.get(k)?.forEach((f) => {
        try {
          f(e as never);
        } catch (x) {
          console.error('event', k, x);
        }
      });
    },
    setPaused(on: boolean) {
      if (g.paused !== on) {
        g.paused = on;
        g.emit('game:pause', { on });
      }
    },
  } as unknown as Game;
  words(g);
  g.world.faces = new Faces(g.physics, (x, z, y) => g.world.floorAt(x, z, y));
  const shells = new Shells(g.physics);
  const lost = watch(g, () => !!(window as any).__ready);
  (window as any).__game = g;
  (window as any).THREE = THREE;
  step(0.05, 'Reading the valley');
  g.assets.ready = (o) => engine.gate.early(o);
  const only = q.get('only')?.split(','),
    off = q.get('off')?.split(',') ?? [];
  const names = Object.keys(MODULES).filter((n) => (!only || only.includes(n)) && !off.includes(n) && (city.modules?.includes(n) ?? n !== 'landmarks') || (n === 'planes' && q.has('qa') && q.get('try') === 'fly'));
  const mods = names.map((n) =>
    MODULES[n]().then(
      (m) => ({ n, m }),
      (e) => {
        console.error(`[module ${n}] failed to load`, e);
        return null;
      },
    ),
  );
  const pics = new Beside();
  await Promise.all([
    g.physics.init(),
    loadStars().catch((e: unknown) => console.warn('the stars cannot be loaded', e)),
    g.world.load(city).catch((e: unknown) => {
      if (city.id === 'bamyan') throw e;
      console.warn(`city ${city.id} cannot be loaded`, e);
      turnBack();
      return new Promise<void>(() => {});
    }),
  ]);
  step(0.2, 'Raising the mountains');
  /* the menu is up: the page gets a turn between the pieces */ await breath();
  g.sky = new Sky(engine);
  await breath();
  if (bareCity) {
    g.sky.lat = (city.frame.lat * Math.PI) / 180;
    g.sky.noon = 12.08 + (67.829 - city.frame.lon) / 15;
    engine.setGround(g.world.h, 2, 2048); /* level until the tiles bring their heights */
    void wear(engine.uniforms, worn);
  } else engine.setGround(g.world.h, g.world.res, g.world.half);
  engine.view.ground = (x, z) => g.world.heightAt(x, z);
  if (q.get('t')) {
    g.sky.set(+q.get('t')!);
    g.sky.frozen = true;
  }
  await breath();
  const terrain = (g.terrain = new Terrain(g, g.beside, pics));
  await breath();
  let story = '';
  try {
    story = localStorage.getItem('bamyan.last') ?? '';
  } catch {
    /* then the name of the old missions */
  }
  const lab: Record<string, string> = {
    terrain: 'Raising the mountains',
    ground: 'Filling the river',
    valley: 'Opening the valleys',
    amir: 'Marking the road to the lakes',
    nature: 'Planting poplars',
    heritage: 'Carving the cliff',
    town: 'Opening the bazaar',
    player: `Getting ${leadOf(here.id) === 'roya' ? 'Arezu' : story === 'sangar' ? 'Arman Mohsen' : 'Jan Mohsen'} ready`,
    npcs: 'Waking the neighbours',
    vehicles: 'Starting engines',
    audio: 'Tuning the dambura',
    planes: 'Fuelling the plane',
    landmarks: 'Raising domes and gates',
    ui: 'Drawing the map',
    missions: 'Preparing the missions',
    occupied: 'Preparing the missions',
  };
  const made: System[] = [];
  for (const x of await Promise.all(mods))
    if (x) {
      await breath();
      try {
        made.push(x.m.create(g));
      } catch (e) {
        console.error(`[module ${x.n}] failed to create`, e);
      }
    }
  if (!settings.ours) void import('./ajian').then((a) => a.moves(g, true));
  const parts: Pick<System, 'name' | 'init'>[] = [{ name: 'terrain', init: () => terrain.init() }, ...made].sort(
      (a, b) => +FIRST.includes(b.name) - +FIRST.includes(a.name),
    ),
    over = new Map<string, Promise<void>>(),
    ran = new Set<string>(),
    t0 = performance.now();
  let n = 0;
  const wait = new Map<string, () => void>();
  for (const p of parts) over.set(p.name, new Promise((ok) => wait.set(p.name, ok)));
  g.world.stands = Promise.all(['heritage', 'town'].map((k) => over.get(k)));
  const start = async (p: (typeof parts)[number]) => {
    await Promise.all((NEEDS[p.name] ?? []).map((k) => over.get(k)));
    await new Promise((r) => setTimeout(r));
    /* the loading bar and the helpers get a turn */ const t = performance.now();
    try {
      await p.init?.();
      ran.add(p.name);
    } catch (e) {
      if (p.name === 'terrain') throw e;
      console.error(`[module ${p.name}] failed to start`, e);
    }
    engine.gate.early(engine.scene);
    wait.get(p.name)!();
    n++;
    const next = parts.find((x) => !ran.has(x.name) && lab[x.name]);
    if (next) step(0.2 + (0.5 * n) / parts.length, lab[next.name]);
    if (q.has('qa')) console.info(`init ${p.name} ${Math.round(performance.now() - t)} ms, over at ${Math.round(performance.now() - t0)}`);
  };
  /* the helpers still carve the cliff when the bazaar stands, and the page would wait a whole second: what these prepare for later needs nothing of the cliff */ const soon =
    new Map<string, Promise<THREE.Object3D[]>>();
  let shut = !!q.get('cam') || !!only;
  void over
    .get('town')
    ?.then(async () => {
      for (const s of made)
        if (s.warm && ['animals', 'npcs'].includes(s.name)) {
          await over.get(s.name);
          if (shut || !ran.has(s.name)) return;
          const l = Promise.resolve(s.warm());
          soon.set(s.name, l);
          const o = new THREE.Group().add(...(await l));
          engine.gate.early(o);
          o.clear();
        }
    })
    .catch(() => null);
  await Promise.all(parts.map(start));
  shut = true;
  const sys = made.filter((s) => ran.has(s.name));
  g.beside.end();
  pics.end();
  const cam = q.get('cam')?.split(',').map(Number);
  const fly = !!cam || (only && !only.includes('player'));
  if (cam) {
    const [x, y, z, tx, ty, tz] = cam;
    g.camera.position.set(x, g.world.heightAt(x, z) + y, z);
    g.camera.lookAt(tx, g.world.heightAt(tx, tz) + ty, tz);
  } else if (fly) {
    const s = city.start;
    if (bareCity) {
      g.camera.position.set(s.x, g.world.heightAt(s.x, s.z) + 40, s.z);
      g.camera.lookAt(s.x + 300 * Math.sin(s.yaw), g.world.heightAt(s.x, s.z), s.z + 300 * Math.cos(s.yaw));
    } else {
      g.camera.position.set(-380, g.world.heightAt(-380, -300) + 40, -300);
      g.camera.lookAt(-1004, 80, -720);
    }
  }
  if (cam) {
    terrain.update(1);
    (window as any).__cam = cam; /* test scripts move the camera by changing this */
  }
  const bad = new Set<string>();
  const run = (s: System, f: 'fixed' | 'update' | 'late', dt: number) => {
    try {
      s[f]?.(dt);
    } catch (e) {
      const k = s.name + f;
      if (!bad.has(k)) {
        bad.add(k);
        console.error(`[${s.name}.${f}]`, e);
      }
    }
  };
  const focus = new THREE.Vector3();
  let last = performance.now();
  let frames = 0,
    calm = 0,
    land = false;
  const begun = performance.now();
  const v = new THREE.Vector3();
  const pickItem = () => {
    cur = null;
    if (
      !g.started ||
      g.player.state === 'dead' ||
      g.player.state === 'scripted' ||
      g.player.camera?.mode === 'photo' /* there E takes the picture */ ||
      (g.player as { gun?: { aim: boolean } | null }).gun?.aim
    )
      return;
    const p = g.player.position;
    let b = -1e9;
    for (const it of items.values()) {
      if (it.enabled && !it.enabled()) continue;
      v.copy(typeof it.pos === 'function' ? it.pos() : it.pos);
      const d = v.distanceTo(p);
      if (d < it.r) {
        const sc = (it.priority ?? 0) * 10 - d;
        if (sc > b) {
          b = sc;
          cur = it;
        }
      }
    }
  };
  g.on('game:start', () => {
    g.started = true;
  });
  if (q.has('qa')) {
    g.started = true;
    setTimeout(() => g.emit('game:start', {}), 0);
  }
  if (q.has('qa') && q.has('range')) setTimeout(() => (g.missions as unknown as { range(only: string): void }).range(q.get('range')!), 50);
  if (q.has('qa') && q.get('try') === 'wind') setTimeout(() => void import('./game/sangar/pieces/wind_trial').then((t) => t.tryWind(g)), 50);
  if (next.post) setTimeout(() => void import('./game/sangar/pieces/post_trial').then((t) => t.tryPost(g)), 50);
  if (q.has('qa') && q.get('try') === 'van') setTimeout(() => void import('./game/sangar/pieces/van_trial').then((t) => t.tryVan(g)), 50);
  const tick = (now: number) => {
    if (lost.gone) return;
    requestAnimationFrame(tick);
    engine.began = performance.now();
    const real = Math.max(0, Math.min(0.1, (now - last) / 1000));
    /* the first frame can carry a time from before `last` */ last = now;
    g.input.poll();
    /* a slow moment: the game's clock runs slower, the player's hands do not */ const rate = (g.rate > 0 ? g.rate : 1) * (g.still ? 0.1 : 1),
      dt = g.paused ? 0 : Math.min(real, 0.05) * rate;
    if (dt > 0) {
      g.time += g.started ? dt : 0;
      const p = g.player.position;
      if (typeof p?.x === 'number') focus.copy(p);
      else focus.copy(g.camera.position);
      g.world.faces.step(focus.x, focus.z);
      shells.step(focus, g.vehicles.list);
      g.physics.step(dt, focus, (f) => {
        for (const s of sys) run(s, 'fixed', f);
      });
      for (const s of sys) run(s, 'update', dt);
      pickItem();
      lost.step(dt);
      if (cur && g.input.pressed('KeyE') && !g.ui.blocking) (cur as Interactable).run();
      if (g.started) g.sky.update(dt);
    }
    for (const s of sys) run(s, 'late', g.paused ? 0 : real * rate);
    if (cam) {
      const [x, y, z, tx, ty, tz] = cam;
      g.camera.position.set(x, g.world.heightAt(x, z) + y, z);
      g.camera.lookAt(tx, g.world.heightAt(tx, tz) + ty, tz);
    }
    terrain.update(real);
    engine.render(g.paused ? 0 : real * rate);
    g.input.flush();
    /* what stands close by comes in with the first 10 to 20 pictures: under the loading screen, not before the player's eyes */ if (
      !(window as any).__ready &&
      (land ||= g.world.there(focus.x, focus.z) || performance.now() - begun > 25000) &&
      (++frames > 60 || (calm = engine.gate.busy ? 0 : calm + 1) > (engine.gate.on ? 10 : 2))
    ) {
      step(1, 'Ready');
      woven();
      stood();
      (window as any).__ready = true;
    }
  };
  engine.adopt(engine.scene);
  engine.still(terrain.group);
  for (const n of ['ground', 'nature', 'trees']) engine.still(engine.scene.children.find((o) => o.name === n));
  if (!cam && !only) {
    const t = performance.now(),
      sweep = (k: number) => step(0.7 + 0.29 * k, performance.now() - t < 4000 ? 'Sweeping the yard' : 'Sweeping the yard. This takes longer the first time');
    sweep(0);
    await warm(g, sys, sweep, soon);
    last = performance.now();
  }
  requestAnimationFrame(tick);
}
boot().catch(stuck);
