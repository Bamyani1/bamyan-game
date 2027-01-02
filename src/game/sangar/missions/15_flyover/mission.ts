import { num, took, type Pair } from '../../../../core/read';
import { combat } from '../../../../combat';
import { minds } from '../../../../combat/mind';
import type { Soldier } from '../../../../combat/types';
import type { Mission, Run } from '../../../run';
import { SIGN } from '../../../team/signs';
import type { TaleMission } from '../../info';
import { GUN } from '../../keys';
import { generator, mount, rack, sandbags } from '../../props';
import { COUNT } from '../../words';
import { HELD, PICK, RAMP, START } from './place';
import { sheet } from './plan';
import { alive, crew, deck, hero, keep, on, stage, W, type Way } from './stage';
import { FACTS, GOAL, HINT, LABEL, MISSION, NUDGE, PLAN, TALK, type Said } from './words';
/** The trial of Salsal in Kabul: a post on the strip between the lanes at the foot of the Kote Sangi flyover, then two men and a gun pickup up on its deck. Small on purpose: it proves that rifle, team, soldiers, gun pickup and plan sheet work in Kabul's streets and on a road above a road. */
const music = (m: Run, n: string) => m.g.audio.music(n as 'tense');
/** The sheet lies over the picture; he goes to one of two marks. */
async function choose(m: Run): Promise<Way> {
  const g = m.g;
  let got: Way | null = null;
  g.ui.over(sheet(g));
  m.after(() => g.ui.over(null), true);
  m.goal(...PLAN.goal, { way: false });
  (Object.keys(PICK) as Way[]).forEach((k, i) => {
    const id = 'way' + i,
      at = () => g.player.position.clone().set(PICK[k][0], g.world.floorAt(...PICK[k]) + 0.2, PICK[k][1]);
    m.mark(id, at, 'objective', i ? LABEL.two : LABEL.one);
    g.interact.add({ id, pos: at(), r: 1.2, label: PLAN.key, priority: 5, run: () => void (got = k) });
    m.after(() => g.interact.remove(id), true);
  });
  await m.until(() => !!got);
  for (const i of [0, 1]) {
    g.interact.remove('way' + i);
    g.ui.unmark('way' + i);
  }
  m.did();
  g.ui.over(null);
  g.audio.play('ui_objective');
  return got!;
}
/** From behind, an arm round his neck: only while he has not made her out. */
function quiet(m: Run, s: Soldier) {
  const g = m.g,
    P = hero(m),
    n = s.person,
    id = 'hold-' + n.id,
    behind = () => Math.sin(n.yaw) * (P.position.x - n.position.x) + Math.cos(n.yaw) * (P.position.z - n.position.z) < 0.15,
    sure = () => (minds(g).of(s)?.senses.of(combat(g).me).sure ?? 0) >= 1,
    off = () => g.interact.remove(id);
  g.interact.add({
    id,
    pos: () => n.position,
    r: 1.8,
    label: LABEL.hold,
    priority: 6,
    enabled: () => s.alive && !s.resting && !sure() && behind() && P.state === 'foot',
    run: async () => {
      off();
      s.rest(true);
      g.audio.play('cloth', { vol: 0.9 });
      if (!(await m.guard(P.takeDown(n)))) n.struck(999, P.position, false);
      keep(m).quiet = true;
    },
  });
  m.after(off, true);
  m.each(() => {
    if (!s.alive) off();
  });
}
/** The goal says how many are left, as long as anybody is there. */
async function fight(m: Run, goal: (n: number) => [Pair, Pair], left: () => number, nudge: Said) {
  let was = -1;
  m.near('men', left);
  await m.until(() => {
    const n = left();
    if (n !== was && n) {
      was = n;
      m.goal(...goal(n), { left, way: false, nudge });
    }
    return !n;
  });
  m.did();
}
const M: TaleMission = {
  id: 's15_flyover',
  ...MISSION,
  at: [START.street.x, START.street.z],
  hour: 16.5,
  traffic: 0.5,
  ambient: 0.6,
  heat: false,
  kids: false,
  pay: 0,
  tale: 'sangar',
  city: 'kabul',
  order: 15,
  needs: [],
  hint: HINT,
  heroes: ['roya'],
  first: 'roya',
  wears: {},
  brings: {},
  keys: [[['E'], 'Take a way on the sheet, hold a man from behind', ['Y']], [['T'], 'Radio: one false order in a fight', ['D-pad up']], ...SIGN, ...GUN],
  warm: () => [sandbags(6), rack(), generator(), mount()],
  steps: [
    {
      id: 'plan',
      back: (m) => void (m.data.keep = undefined),
      enter: async (m) => {
        const w = stage(m, START.street);
        combat(m.g).calm(3);
        music(m, 'tense');
        w.team.fire = 'hold';
        crew(m);
        m.chat(TALK.look);
        const k = keep(m);
        k.plan = await choose(m);
        m.chat([TALK[k.plan]]);
      },
    },
    {
      id: 'post',
      back: () => {},
      enter: async (m) => {
        const g = m.g,
          k = keep(m),
          way = (k.plan ??= 'street'),
          first = !m.data.world,
          w = stage(m, START[way]),
          men = w.crew.length ? w.crew : crew(m);
        if (way === 'side') {
          /* her friends keep their place in the street until the first shot */ const s = START.street;
          if (first) w.team.mates.forEach((q, i) => q.place(s.x + (i - 1) * 1.8, s.z - 2.2, s.yaw));
          else {
            await m.guard(g.ui.fade(1, 0.4));
            m.put(on(g, [START.side.x, START.side.z], START.side.yaw));
            void g.ui.fade(0, 0.6);
          }
          w.team.sign('stay');
          quiet(m, men[3]);
          m.chat([TALK.sideGo]);
        }
        w.team.fire = 'hold';
        let loud = false;
        m.each(() => {
          if (loud || !minds(g).squads.some((q) => q.side === 'them' && q.phase === 'fight' && q.up.length)) return;
          loud = true;
          w.team.fire = 'free';
          music(m, 'chase');
          if (way === 'side') w.team.sign('go', { x: -1234, z: 931 });
        });
        await fight(m, GOAL.post, () => alive(men), NUDGE.post);
        w.team.fire = 'free';
        w.team.sign('come');
        music(m, 'tense');
        m.chat(TALK.taken);
        await m.wait(2.5);
      },
    },
    {
      id: 'ramp',
      back: () => {},
      enter: async (m) => {
        const g = m.g,
          w = stage(m, HELD);
        w.team.fire = 'free';
        w.team.sign('come');
        const at = on(g, RAMP);
        await m.reach(...GOAL.ramp, g.player.position.clone().set(at.x, at.y, at.z), { r: 6, nudge: NUDGE.deck });
      },
    },
    {
      id: 'deck',
      back: (m) => {
        const at = on(m.g, RAMP, Math.atan2(RAMP[0] - HELD.x, RAMP[1] - HELD.z));
        stage(m, at);
      },
      enter: async (m) => {
        const g = m.g,
          w = stage(m, HELD),
          t = deck(m);
        music(m, 'chase');
        m.warn(TALK.truck);
        let burnt = false;
        await fight(
          m,
          (n) => (t.fate ? GOAL.deck(n) : GOAL.truck(n - 1)),
          () => {
            if (t.fate && !burnt) {
              burnt = true;
              m.chat([TALK.burnt]);
            }
            return alive(w.watch) + (t.fate ? 0 : 1);
          },
          NUDGE.deck,
        );
        music(m, 'explore');
        m.chat(TALK.over);
        await m.wait(4);
        const k = keep(m);
        m.facts = [
          [COUNT.time, took(k.t)],
          [FACTS.plan, PLAN.ways[k.plan ?? 'street'].name],
          [FACTS.quiet, num(k.quiet ? 1 : 0)],
        ];
      },
    },
  ],
} satisfies Mission as TaleMission;
export default M;
