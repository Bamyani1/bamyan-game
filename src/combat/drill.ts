import type { Hero } from '../actors/player';
import type { Person } from '../actors/person';
import { digits, type Pair } from '../core/read';
import type { Game } from '../core/types';
import { Team } from '../game/team/mate';
import { Signs } from '../game/team/signs';
import { arena, at, FIELD, STAND } from './arena';
import { combat } from './index';
import { LEVELS, type Level } from './levels';
import { minds } from './mind';
import { soldier } from './soldier';
import type { Blow, GunId, Soldier } from './types';
/** The practice fight beside the shooting range: a board calls three or six enemies who shoot back, with two friends if he wants them, as often as he likes. When he is beaten he stands before the boards again. How hard it is: levels.ts. */
const { sin, cos } = Math,
  GUNS: GunId[] = ['ak', 'ak', 'pump', 'pkm', 'ak', 'svd'];
/** s until they come */ const WAIT = 5,
  NAMES: [string, Pair, number][] = [
    ['latif', ['Sohrab', 'لطیف'], 60],
    ['ali', ['Omid', 'علی'], 3],
  ];
const LEVEL: Record<Level, Pair> = { easy: ['easy', 'آسان'], normal: ['normal', 'عادی'], hard: ['hard', 'سخت'] },
  ORDER = Object.keys(LEVELS) as Level[];
const T: Record<string, Pair> = {
  title: ['Practice fight', 'جنگ تمرینی'],
  three: ['3 enemies', '۳ دشمن'],
  six: ['6 enemies', '۶ دشمن'],
  alone: ['Friends: none', 'رفیق: نیست'],
  with: ['Friends: two', 'رفیق: دو نفر'],
  call3: ['Call 3 enemies', '۳ دشمن را صدا کن'],
  call6: ['Call 6 enemies', '۶ دشمن را صدا کن'],
  come: ['Call two friends', 'دو رفیق را صدا کن'],
  go: ['Send the friends away', 'رفیق‌ها را رخصت کن'],
  hide: ['Get behind the sandbags', 'پشت بوجی‌های ریگ برو'],
  lost: ['You were hit too many times', 'زیاد مرمی خوردی'],
  again: ['Try again, or choose another level on the board.', 'باز کوشش کن، یا در تخته درجه دیگر را انتخاب کن.'],
  left: ['The practice fight is over', 'جنگ تمرینی خلاص شد'],
  away: ['You went too far away.', 'بسیار دور رفتی.'],
};
interface Foe {
  n: Person;
  s: Soldier | null;
}
export async function drill(g: Game) {
  const w = combat(g),
    M = minds(g),
    P = g.player as unknown as Hero,
    A = await arena(g, 4),
    mid = at(FIELD.deep * 0.56, 0),
    post = { ...mid, r: 24 };
  let phase: 'idle' | 'call' | 'fight' | 'lost' = 'idle',
    t = 0,
    hits = 0,
    last = -1,
    shown = false,
    open = true,
    foes: Foe[] = [],
    team: Team | null = null,
    signs: Signs | null = null,
    people: Person[] = [];
  const level = () => g.settings.level ?? 'normal';
  const spawn = (id: string, model: 'looter_a' | 'looter_b' | 'man_a' | 'man_b', look: number, x: number, z: number, yaw: number) =>
    g.npcs.spawn({ model, look, x, z, y: g.world.heightAt(x, z), yaw, id, story: true, health: 100 }) as unknown as Person;
  const boards = () => {
    A.title.write(T.title);
    A.plates[0].write(T.three);
    A.plates[1].write(T.six);
    A.plates[2].write(team ? T.with : T.alone);
    const l = LEVEL[level()];
    A.plates[3].write([`Level: ${l[0]}`, `درجه: ${l[1]}`]);
  };
  // ---- friends ----
  const part = () => {
    signs?.remove();
    team?.remove();
    for (const n of people) n.remove();
    people = [];
    team = signs = null;
  };
  const join = () => {
    part();
    team = new Team(g, { arm: (n) => soldier(g, n, { side: 'us', gun: 'ak', grenades: 1, spare: 900 }) });
    for (const [i, [id, name, look]] of NAMES.entries()) {
      const y = P.yaw,
        s = i ? 1 : -1,
        x = P.position.x - sin(y) * 1.8 + cos(y) * s * 1.6,
        z = P.position.z - cos(y) * 1.8 - sin(y) * s * 1.6,
        n = spawn('drill_' + id, i ? 'man_b' : 'man_a', look, x, z, y);
      people.push(n);
      team.add(n, { id, name });
    }
    signs = new Signs(g, team);
  };
  /** Back on their feet, or new ones for those who were carried off. */ const heal = () => {
    if (!team) return;
    if (team.mates.some((m) => m.deed === 'gone')) return join();
    for (const m of team.mates) {
      if (m.deed === 'down') m.rise(1);
      m.health = m.max;
      if (m.able) m.n.health = m.n.max;
    }
  };
  // ---- a round ----
  const sweep = () => {
    for (const f of foes) {
      f.s?.remove();
      f.n.remove();
    }
    foes = [];
    g.ui.unmark('drill_last');
    w.drops.clear();
  };
  const call = (n: number) => {
    sweep();
    heal();
    P.heal(1000);
    phase = 'call';
    t = 0;
    hits = 0;
    last = -1;
    shown = false;
    g.ui.objective(T.hide);
    w.calm(WAIT);
    for (let i = 0; i < n; i++) {
      const p = at(46 + (i % 2) * 1.1, (i - (n - 1) / 2) * 1.7);
      foes.push({ n: spawn('drill_foe' + i, i % 2 ? 'looter_b' : 'looter_a', 50 + (i % 5), p.x, p.z, FIELD.yaw + Math.PI), s: null });
    }
  };
  const stop = () => {
    phase = 'idle';
    g.ui.objective(null);
    M.set({});
    w.me.saved = null;
  };
  const beaten = (b: Blow) => {
    if (phase !== 'fight') return false;
    phase = 'lost';
    w.calm(9);
    P.tumble(0, P.position.clone().addScaledVector(b.dir, -3));
    g.ui.objective(null);
    void (async () => {
      await new Promise((f) => setTimeout(f, 700));
      await g.ui.fade(1, 0.8);
      if (!open) return;
      sweep();
      stop();
      P.respawn(STAND.x, STAND.z, STAND.yaw);
      P.camera.reset(STAND.yaw);
      heal();
      team?.gather();
      await new Promise((f) => setTimeout(f, 250));
      await g.ui.fade(0, 0.7);
      if (open) g.ui.toast(T.lost, T.again);
    })();
    return true;
  };
  const won = () => {
    const n = foes.length,
      s = Math.round(t);
    stop();
    g.ui.did();
    g.ui.unmark('drill_last');
    heal();
    g.ui.banner(
      `${n} enemies beaten`,
      [`${s} seconds, hit ${hits} ${hits === 1 ? 'time' : 'times'}`, `${digits(s)} ثانیه، ${digits(hits)} مرمی خوردی`],
      'pass',
    );
  };
  const step = (dt: number) => {
    team?.update(dt);
    signs?.update(dt);
    if (phase === 'idle' || phase === 'lost') return;
    const was = t;
    t += dt;
    if (Math.hypot(P.position.x - mid.x, P.position.z - mid.z) > 75) {
      sweep();
      stop();
      g.ui.toast(T.left, T.away);
      return;
    }
    if (phase === 'call') {
      for (const [i, f] of foes.entries())
        if (!f.s && f.n.rig) {
          f.s = soldier(g, f.n, { side: 'them', gun: GUNS[i], post, spare: 600, grenades: 1, press: 0.35 + 0.1 * (i % 4) });
          f.s.rest(true);
        }
      const k = Math.ceil(WAIT - t);
      if (k > 0 && k <= 3 && k !== Math.ceil(WAIT - was)) g.ui.count(String(k));
      if (t < WAIT || foes.some((f) => !f.s)) return;
      phase = 'fight';
      t = 0;
      w.me.saved = beaten;
      M.set({ hot: true, sight: 60 });
      for (const f of foes) f.s!.rest(false);
      M.alarm();
      return;
    }
    const up = foes.filter((f) => f.s!.alive);
    if (!up.length) return won();
    if (up.length !== last) {
      last = up.length;
      g.ui.objective([`Enemies left: ${last}`, `دشمن مانده: ${digits(last)}`]);
    }
    /* the last one may lie hidden somewhere */ if (last === 1 && t > 20 && !shown) {
      shown = true;
      const n = up[0].n;
      g.ui.mark({ id: 'drill_last', pos: () => n.position, kind: 'enemy' });
    }
  };
  const heard = g.on('player:damage', () => {
      if (phase === 'fight') hits++;
    }),
    free = () => phase === 'idle' && P.state === 'foot',
    keys: [string, () => Pair, () => void][] = [
      ['three', () => T.call3, () => call(3)],
      ['six', () => T.call6, () => call(6)],
      [
        'friends',
        () => (team ? T.go : T.come),
        () => {
          if (team) part();
          else join();
          boards();
        },
      ],
      [
        'level',
        () => {
          const l = LEVEL[ORDER[(ORDER.indexOf(level()) + 1) % 3]];
          return [`Change the level to ${l[0]}`, `درجه را ${l[1]} کن`];
        },
        () => {
          g.settings.level = ORDER[(ORDER.indexOf(level()) + 1) % 3];
          g.saveSettings();
          boards();
        },
      ],
    ];
  for (const [i, [id, label, run]] of keys.entries())
    g.interact.add({
      id: 'drill_' + id,
      pos: A.spots[i],
      r: 2.3,
      priority: 3,
      get label() {
        return label();
      },
      enabled: free,
      run: () => {
        g.audio.play('bullet_wood', { pos: A.spots[i], vol: 0.35 });
        run();
      },
    });
  boards();
  w.also.add(step);
  g.ui.mark({ id: 'drill', pos: A.spots[1].clone().setY(A.spots[1].y + 1.2), kind: 'place', label: T.title });
  return () => {
    open = false;
    stop();
    heard();
    w.also.delete(step);
    sweep();
    part();
    for (const [id] of keys) g.interact.remove('drill_' + id);
    g.ui.unmark('drill');
    A.end();
  };
}
