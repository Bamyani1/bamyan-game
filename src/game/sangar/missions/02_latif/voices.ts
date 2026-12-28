import type { Person } from '../../../../actors/person';
import type { V3 } from '../../../../core/types';
import type { Run } from '../../../run';
import type { Man } from '../../guards';
import type { Night } from '../../night';
import { flat, V } from '../../noise';
import { told } from '../../pieces/told';
import { CALLS } from '../01_night/voices';
import { NAME, SCRIPT, type No, type Role } from './script';
/** Whose mouth a line comes from. The files carry the numbers of the script: public/assets/audio/voice/s02/<number>.m4a. To change a line put another file in its place (docs/voices.md); a line without one is shown and stays silent. */
type Lines = ReturnType<typeof told<No, Role>>;
/** The line that is said as soon as the picture of a step comes. */
const OPENS: Record<string, No> = { tea: '1.1', roof: '2.1', post: '5.1', fight: '7.1', quiet: '8.1', home: '9.1' },
  /** ms the black screen waits for its sound at most: a slow line never holds the game */ PATIENT = 3000;
/** The lines of this night: `said(m).tell('1.1')`. */
export const said = (m: Run) => m.data.said as Lines;
const tak = (m: Run) => m.data.tak as Night | undefined,
  /** one of two who talk; when he has fallen, whoever stands nearest */ one = (m: Run, l: Man[] | undefined, i: number) => {
    const k = l?.[i];
    if (k && !k.down) return k.n as Person;
    const p = m.g.player.position;
    return (tak(m)?.squad.alive ?? []).slice().sort((a, b) => flat(a.pos, p) - flat(b.pos, p))[0]?.n ?? null;
  },
  FROM: Partial<Record<Role, (m: Run) => Person | V3 | null>> = {
    light: (m) => (m.data.gunner as V3 | undefined) ?? null,
    radio: (m) => (m.data.radio as V3 | undefined) ?? null,
    one: (m) => one(m, tak(m)?.road, 0),
    two: (m) => one(m, tak(m)?.road, 1),
    three: (m) => one(m, tak(m)?.corner, 0),
    four: (m) => one(m, tak(m)?.corner, 1),
    near: (m) => one(m, undefined, 0),
    first: (m) => one(m, m.data.shout, 0),
    second: (m) => one(m, m.data.shout, 1),
    order: (m) => {
      const p = one(m, undefined, 0)?.position;
      return p ? V(p.x, p.y + 1.2, p.z) : null;
    },
    /* the call comes out of the receiver at Kaka's ear */ caller: (m) => {
      const k = m.people.get('kaka') as unknown as Person | undefined;
      return k?.rig?.bone('Head', V()) ?? null;
    },
  },
  ID: Partial<Record<Role, string>> = { kaka: 'kaka', mate: 'mate', carter: 'carter' };
/** The voices of this night, and what the men of all missions call to each other. Resolves once the files are there. */
export function voices(m: Run) {
  const a = m.g.audio.voices,
    who = Object.fromEntries((Object.keys(NAME) as Role[]).map((r) => [r, { name: NAME[r], id: ID[r], from: FROM[r] }])) as Parameters<
      typeof told<No, Role>
    >[1]['who'];
  const l = (m.data.said = told<No, Role>(m, {
    id: 's02_latif',
    set: 's02',
    lines: SCRIPT as Parameters<typeof told<No, Role>>[1]['lines'],
    first: [OPENS[m.mission.steps[m.step].id] ?? '1.1'],
    who,
    keeps: () => [(m.data.keep ??= {}), tak(m)?.keep ?? {}],
  }));
  m.after(() => void a?.add('calls', null));
  void a?.add('calls', { base: m.g.assets.base + 'audio/voice/s01/', lines: CALLS.map(([t, file, way]) => ['*', t, file, way]), from: () => null });
  return l.ready;
}
/** On the black screen before the step `id`: until its first line can be heard. */
export async function heard(m: Run, id: string) {
  if (!OPENS[id]) return;
  const [who, text] = SCRIPT[OPENS[id]],
    t = performance.now();
  await m.until(() => m.g.audio.voices?.ready(NAME[who], text) !== false || performance.now() - t > PATIENT);
}
const LAW: No[] = ['4.1', '4.2', '4.3', '4.4'];
/** The sentences of the radio take turns. A window asks for the next one when its lamp gets brighter, and is told how long the voice will hide him. */
export class Law {
  private secs = LAW.map(() => 6);
  private i = 0;
  constructor(
    private m: Run,
    ready: Promise<void>,
  ) {
    void ready.then(async () => {
      for (let i = 0; i < LAW.length; i++) this.secs[i] = (await m.g.audio.voices?.long(NAME.radio, SCRIPT[LAW[i]][1])) || this.secs[i];
    });
  }
  /** `words`: he is near enough to understand it. When somebody is about to tell him something it stays a murmur. */
  next(at: V3, words: boolean) {
    const i = this.i,
      { m } = this;
    if (!words || m.data.telling || m.g.ui.talking) return { secs: this.secs[i], said: false };
    this.i = (i + 1) % LAW.length;
    m.data.radio = at;
    said(m).say(LAW[i]);
    return { secs: this.secs[i], said: true };
  }
}
const /** m: so far he understands the two at the window; the two at the corner he hears from where he first sees the post */ WINDOW = 27,
  CORNER = 50;
/** Two pairs of guards talk as long as nobody looks for him. Arman hears it from the dark, each talk once, and a loss does not bring it back. Once he is `inside` the post he has other things to listen to. */
export function overhear(m: Run, n: Night) {
  const g = m.g,
    P = g.player.position,
    listen = async (l: Man[], lines: No[], hears: number) => {
      const near = (more = 0) =>
        !n.fight && !n.busy && !n.squad.angry && l.every((k) => !k.down && k.mind === 'round') && l.some((k) => flat(k.pos, P) < hears + more);
      do await m.until(() => m.data.inside || (near() && !g.ui.talking && !g.audio.voices?.busy()));
      while (!m.data.inside && !(await said(m).once(lines, () => !m.data.inside && near(10))));
    };
  if (n.road.length > 1) {
    const [, b] = n.road,
      stop = b.round[0],
      wall = stop.yaw ?? 0;
    if (!said(m).heard('4.8'))
      void listen(n.road, ['4.5', '4.6', '4.7', '4.8'], WINDOW)
        .then(async () => {
          /* now he does look, for a moment, over the road */ stop.yaw = wall + Math.PI;
          await m.wait(6);
          stop.yaw = wall;
        })
        .catch(() => {});
  }
  if (n.corner.length > 1 && !said(m).heard('4.13')) {
    const [a, b] = n.corner,
      /* he stays with the other one until all is said, and goes on his round then */ rest = a.round.splice(1),
      to = Math.atan2(b.round[0].x - a.round[0].x, b.round[0].z - a.round[0].z);
    a.round[0].yaw = to;
    a.round[0].wait = 2;
    void listen(n.corner, ['4.9', '4.10', '4.11', '4.12', '4.13'], CORNER)
      .then(() => a.round.push(...rest))
      .catch(() => {});
  }
  let was = false,
    t = 0,
    call: No | null = null;
  const called = new Set<No>();
  m.each((dt) => {
    const on = n.squad.angry;
    if (on !== was) {
      call = on ? '4.x' : '4.y';
      t = 2;
    }
    was = on;
    if (!call || n.fight || (t -= dt) < 0 || called.has(call)) return void (call = null);
    const k = n.squad.alive.filter((q) => !q.s.resting && (!on || q.sees || flat(q.pos, P) < 20)).sort((x, y) => flat(x.pos, P) - flat(y.pos, P))[0];
    if (!k || !said(m).shout(call, k.n as Person)) return;
    called.add(call);
    call = null;
  }, true);
}
