import * as THREE from 'three';
import { next } from '../core/next';
import type { AudioApi, Game, LoopHandle, Npc, System } from '../core/types';
import { Action } from './action';
import { Ambience } from './ambience';
import { Battle } from './battle';
import { Close } from './close';
import { Fresh } from './fresh';
import { Knob, Mixer } from './mixer';
import { Music } from './music';
import { Radio } from './radio';
import { SOUNDS, STATES } from './sounds';
import { VehicleSounds } from './vehicles';

const DEAD: LoopHandle = { set() {}, stop() {} };
/** Voice pitch by body: the recordings are made for a man. */
const pitch = (n: Npc) => (n.model.startsWith('woman') ? 1.45 : n.model === 'boy' ? 1.55 : n.model === 'elder_man' ? 0.92 : 1);

export function create(g: Game): System {
  let m: Mixer;
  try {
    m = new Mixer(g.assets.base + 'audio/');
  } catch {
    g.audio = { play() {}, loop: () => DEAD, music() {}, duck() {}, radio() {}, setVolume() {} };
    return { name: 'audio' };
  }
  const music = new Music(m),
    veh = new VehicleSounds(g, m),
    amb = new Ambience(g, m),
    radio = new Radio(g, m, music, amb),
    action = new Action(g, m, music, (n) => new Knob(m.ctx, n.gain, 1)),
    battle = new Battle(g, m, action),
    close = next.can ? new Close(m) : null,
    fresh = close && new Fresh(g, m, close);
  battle.fresh = fresh;
  let ready = false,
    on = true,
    /** he has fired since the test fight began */ fired = false;
  /** the piece a failed mission stopped */ let lost: Music['want'] = null,
    lostT = 0;
  const api: AudioApi = {
    play(name, o) {
      if (!on) return;
      if (name === 'quiet') return next.on ? m.still(o?.vol ?? 4) : undefined;
      if (next.on && close?.has(name)) {
        if (name === 'own_ak') fired = true;
        return close.play(name, o);
      }
      if (name === 'horn' && o?.pos) return veh.horn(o.pos, o.vol ?? 1);
      if (name === 'door' && o?.pos && !veh.hasDoor(o.pos)) return;
      m.play(name, o);
    },
    loop: (name, o) => (name === 'horn' && o?.pos ? veh.hold(o.pos, o.vol ?? 1) : m.loop(name, o)),
    music: (s) => {
      lost = null;
      if (next.on && !s && fired) m.still(4);
      music.set(s === 'quiet' ? null : s);
    },
    get mood() {
      return action.now === 'fight' || action.now === 'seen' || action.now === 'chase' ? 'chase' : music.want;
    },
    action: (k, o) => action.mood(k, o),
    duck: (d) => {
      m.duck(d);
      action.speech(d);
      radio.duck(d);
    },
    radio: (k) => (k === 'next' ? radio.press() : k === 'song' ? radio.song() : radio.off()),
    get mine() {
      const q = radio.mine;
      return { state: q.state, name: q.name, count: q.count, choose: (other?: boolean) => radio.choose(other), forget: () => q.forget() };
    },
    setVolume: (k, v) => m.volume(k, v),
    has: (n) => m.has(n) || (next.can && n === 'quiet'),
    prepare: (what) => m.prepare(what),
    add: (id, list, base) => m.add(id, list, base),
    forget: (id) => m.forget(id),
  };
  // The piece that suits where he walks and what time it is; never the same one twice in a row. A mission that asks for music opens with the lively one.
  music.suits = (last, first) => {
    if (first && g.missions?.active) return 'music_explore';
    const H = g.sky?.time ?? 12,
      i = amb.info,
      l: string[] =
        H < 4.3 || H >= 20
          ? ['calm_night', 'calm_evening']
          : H < 9.5
            ? ['calm_morning', 'calm_noon']
            : H < 16.2
              ? ['calm_noon', 'music_explore', 'calm_morning']
              : ['calm_evening', 'calm_noon'];
    if ((g.world as unknown as { atLakes?: boolean }).atLakes) l.unshift('calm_lakes');
    else if ((i.cliff ?? 1e9) < 150 && (i.market ?? 0) < 0.1) l.unshift('calm_cliff');
    return l.find((f) => f !== last) ?? l[0];
  };
  g.audio = api;
  m.volume('master', g.settings.master);
  m.volume('music', g.settings.music);
  m.volume('action', g.settings.action);
  m.volume('sfx', g.settings.sfx);

  // Browsers start audio only after a gesture; a hidden tab goes quiet.
  const wake = () => {
    if (!document.hidden) m.resume();
  };
  for (const e of ['pointerdown', 'keydown', 'touchend'] as const) addEventListener(e, wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) m.ctx.suspend().catch(() => {});
    else m.resume();
  });
  // Menu sounds for anything that looks like a button.
  const btn = (e: Event) => (e.target instanceof Element ? e.target.closest('button,[role="button"],a[href],select,input') : null);
  let over: Element | null = null;
  document.addEventListener(
    'pointerover',
    (e) => {
      const b = btn(e);
      if (b && b !== over) m.shot('ui_hover', 1, 1, false);
      over = b;
    },
    { passive: true },
  );
  document.addEventListener(
    'click',
    (e) => {
      if (btn(e)) m.shot('ui_click', 1, 1, false);
    },
    { passive: true },
  );

  // Events
  const at = (name: string, p: THREE.Vector3, vol = 1, rate = 1, up = 0) => m.shot(name, vol, rate, true, p.x, p.y + up, p.z);
  let under = 'dirt',
    fast = 0;
  let hurtT = 0,
    stepN = 0,
    air = false,
    airY = 0;
  g.on('footstep', ({ pos, surface, run, player, gait }) => {
    const v = (run ? 1 : 0.62) * (player ? 0.8 : 0.65) * (0.85 + Math.random() * 0.3);
    // rooms are carpeted, and earth turns to mud after rain
    const ground =
      player && amb.indoor > 0.55 && (surface === 'wood' || surface === 'dirt') && amb.cave < 0.3
        ? 'carpet'
        : amb.snow > 0.22 && amb.indoor < 0.3 && surface !== 'water' && surface !== 'wood' && (surface !== 'asphalt' || amb.snow > 0.6)
          ? 'snow'
          : amb.wet > 0.45 && amb.indoor < 0.3 && (surface === 'dirt' || surface === 'grass')
            ? 'mud'
            : surface;
    if (next.on && fresh) {
      if (player) under = ground;
      return fresh.step({ pos, surface, run, player, gait }, ground);
    }
    at((run ? 'run_' : 'step_') + ground, pos, v, run ? 1.02 : 0.97);
    if (!player) return;
    under = ground;
    stepN++;
    /* trousers and shirt move with every step, the bag on his shoulder with some */ at('cloth', pos, run ? 0.6 : 0.3, 1, 0.9);
    if (stepN % 3 === 0) at('gear', pos, 0.4 + Math.random() * 0.4, 1, 1.1);
  });
  g.on('player:land', ({ speed }) => {
    const p = g.player.position;
    if (next.on && fresh) return fresh.land(speed, under);
    if (speed < 1.5) return;
    if (speed > 7) {
      at('land_hard', p, Math.min(1, speed / 11));
      at('hurt', p, 0.7, 1, 1.5);
    } else at('land', p, 0.35 + speed / 11);
    at('step_' + under, p, 0.8);
  });
  g.on('player:swing', ({ pos }) => {
    at('swing', pos, 0.9);
    if (Math.random() < 0.45) at('grunt', pos, 0.75, 1, 0.3);
  });
  g.on('player:damage', ({ n }) => {
    if (g.time < hurtT) return;
    hurtT = g.time + 0.45;
    const p = g.player.position;
    at(n > 15 ? 'hit_hard' : 'hit', p, 0.5 + Math.min(0.5, n / 30), 0.95, 1.2);
    at('hurt', p, 1, 1, 1.5);
  });
  g.on('player:dead', () => {
    const p = g.player.position;
    at('hurt', p, 1, 0.82, 1);
    if (g.player.vehicle) at('body_fall', p, 0.8, 0.9);
  });
  g.on('npc:hit', ({ npc, pos, blocked }) => {
    if (blocked) {
      at('block', pos, 0.8, 1.05, 1.3);
      at('cloth', pos, 0.7, 1.1, 1.3);
      return;
    }
    at(npc.down ? 'hit_hard' : 'hit', pos, 1, 1, 1.2);
    if (npc.down || Math.random() < 0.4) at('hurt', pos, 0.9, pitch(npc), 1.5);
  });
  g.on('body:fall', ({ pos }) => {
    at('body_fall', pos);
  });
  g.on('npc:swing', ({ pos }) => {
    at('swing', pos, 0.7, 0.94);
  });
  g.on('player:block', ({ pos, parry }) => {
    at(parry ? 'parry' : 'block', pos, 1, 1, 1.3);
    at('cloth', pos, 0.7, 1.1, 1.3);
  });
  g.on('photo', () => m.shot('shutter', 1, 1, false));
  g.on('mission:start', () => void (next.on || m.shot('ui_start', 1, 1, false)));
  g.on('mission:pass', () => void (next.on || m.shot('ui_pass', 1, 1, false)));
  g.on('mission:fail', () => {
    if (next.on) return;
    m.shot('ui_fail', 1, 1, false);
    const w = music.want;
    queueMicrotask(() => {
      lost = w;
      lostT = g.time + 4.2;
    });
  }); // the retry starts at a checkpoint and may not ask for its piece again
  g.on('game:pause', (e) => m.pause(e.on));
  g.on('next:change', () => {
    fired = false;
    m.still(0);
    m.tune();
    close?.reset();
    fresh?.reset();
    battle.reset();
    action.reset();
  });
  g.on('game:start', () => {
    if (!music.want || music.want === 'title') music.set('explore');
  });

  // Walls and hills between the ear and a sound take its high tones; the great cliff throws loud sounds back.
  const ear = new THREE.Vector3(),
    dir = new THREE.Vector3();
  m.occluded = (x, y, z) => {
    ear.set(m.lx, m.ly, m.lz);
    dir.set(x, y + 0.6, z).sub(ear);
    const d = dir.length();
    if (d < 4 || !g.physics) return false;
    return !!g.physics.raycast(ear, dir.divideScalar(d), d - (amb.indoor > 0.5 ? 1.2 : 2.5));
  };
  m.echo = (x, y, z) => {
    const cl = g.world.j?.cliff;
    if (!cl || amb.indoor > 0.3) return null;
    let best = 1e9,
      bx = 0,
      bz = 0;
    for (let i = 0; i < cl.pts.length; i += 8) {
      const d = Math.hypot(cl.pts[i] - m.lx, cl.pts[i + 1] - m.lz);
      if (d < best) {
        best = d;
        bx = cl.pts[i];
        bz = cl.pts[i + 1];
      }
    }
    if (best > 260) return null;
    const by = g.world.heightAt(bx, bz + 4) + 14,
      back = Math.hypot(bx - m.lx, by - m.ly, bz - m.lz),
      path = Math.hypot(x - bx, y - by, z - bz) + back,
      delay = (path - m.dist(x, y, z)) / 343;
    if (delay < 0.12) return null;
    return { x: bx, y: by, z: bz, delay, path, gain: 0.45 * Math.min(1, 160 / path) };
  };

  const f = new THREE.Vector3(),
    u = new THREE.Vector3(),
    c = new THREE.Vector3();
  let slow = 0,
    half = 0;
  if (g.q.has('qa')) Object.assign(window, { __audio: { m, music, action, battle, veh, amb, radio, api } });
  if (g.q.has('qa') && g.q.has('listen')) void import('./listen').then((l) => l.listen(g));
  return {
    name: 'audio',
    init() {
      // never blocks the start of the game: sounds appear as they arrive
      amb.init();
      radio.init();
      void (async () => {
        await m.start();
        ready = true;
        if (music.want && !next.post) void m.load('music_' + music.want); // what the player makes is fetched now; the places' own sounds (bus 'amb') come when first wanted
        if (next.can) await m.prepare('guns');
        if (next.post) return;
        const all = [
          ...new Set(
            Object.values(SOUNDS)
              .filter((s) => s.bus !== 'amb' && !s.set)
              .map((s) => s.file),
          ),
        ].filter((n) => m.has(n));
        await m.loadAll(all.filter((n) => /^(ui_|step_|run_)/.test(n) && !/_(mud|carpet|snow)$/.test(n)));
        const eng: string[] = [];
        for (const e of ['single', 'diesel', 'petrol', 'twostroke', 'buggy']) for (let i = 0; i < 3; i++) eng.push(`eng_${e}_${i}off`, `eng_${e}_${i}on`);
        await m.loadAll([...eng, 'roll_dirt', 'roll_asphalt', 'skid_dirt', 'skid_asphalt', ...all]);
        for (const s of STATES) await m.stash('music_' + s);
      })().catch(() => {});
    },
    late(dt) {
      // also runs while paused, with dt = 0
      half ^= 1;
      g.camera.getWorldPosition(c);
      g.camera.getWorldDirection(f);
      u.set(0, 1, 0).applyQuaternion(g.camera.quaternion);
      m.listener(c.x, c.y, c.z, f.x, f.y, f.z, u.x, u.y, u.z);
      if (lost && g.time > lostT) {
        if (!music.want) music.set(lost);
        lost = null;
      }
      if ((slow += Math.max(dt, 0.016)) > 0.1) {
        action.update(slow);
        music.update(slow);
        slow = 0;
      }
      if (dt <= 0) return;
      veh.update(dt);
      if (ready) amb.update(dt);
      radio.update(dt);
      battle.update(dt, amb.indoor > 0.5);
      if (g.player.state === 'foot') {
        const vy = g.player.velocity.y;
        if (!air && vy > 2.4 && airY <= 1) {
          air = true;
          const p = g.player.position;
          at('cloth', p, 1, 1, 1);
          at('grunt', p, 0.4, 1.05, 1.5);
        } else if (vy <= 0.1) air = false;
        airY = vy;
        // a run that stops at once slides on loose ground
        const V = g.player.velocity,
          sp = Math.hypot(V.x, V.z),
          p = g.player.position;
        if (sp > 4) fast = Math.min(1, fast + dt * 3);
        else {
          if (fast > 0.8 && sp < 1.5 && vy > -1 && /dirt|gravel|rock/.test(under)) at('scuff', p, 0.9);
          fast = sp < 1.5 ? 0 : Math.max(0, fast - dt * 4);
        }
        /* his breath is heard with each breath one sees: actors/mind.ts */
      }
    },
  };
}
