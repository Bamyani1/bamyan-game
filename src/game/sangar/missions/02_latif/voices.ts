import type { Person } from '../../../../actors/person';
import type { V3, VoiceSet, VoiceWay } from '../../../../core/types';
import { bark } from '../../../../ui/bark';
import type { Run } from '../../../run';
import type { Man } from '../../guards';
import type { Night } from '../../night';
import { flat, V } from '../../noise';
import { CALLS } from '../01_night/voices';
import { STILL } from './fight_words';
import { CART, LAW, OVERHEARD, RADIO } from './way_words';
import { AFTER, FIGHT, PICK, POST, ROAD, STUCK, TEA } from './words';
/** Which file belongs to which line, and whose mouth it comes from. The files carry the numbers of the script: public/assets/audio/voice/s02/<number>.m4a. To change a line put another file in its place (docs/voices.md), or choose another version in PICK, words.ts. */
const v = (k: keyof typeof PICK) => ['', 'b', 'c'][PICK[k]] ?? '';
const LAWS = ['08', '08a', '08b', '08c', '08d'],
  TALKS = [
    ['10', '10a', '10b'],
    ['11', '11a', '11b'],
  ];
const all: [readonly unknown[] | string, string, VoiceWay][] = [
  [TEA.came, '01' + v('came'), 'low'],
  [TEA.took, '02' + v('took'), 'low'],
  [TEA.where, '03', 'low'],
  [ROAD.roof, '04', 'low'],
  [TEA.tonight, '05', 'low'],
  [TEA.teapot, '06', 'low'],
  [ROAD.book, '07', 'whisper'],
  ...LAW.map((t, i): [string, string, VoiceWay] => [t, LAWS[i], 'radio']),
  [CART, '09', 'shout'],
  ...OVERHEARD.flatMap((l, k) => l.map((t, i): [string, string, VoiceWay] => [t, TALKS[k][i], 'talk'])),
  [STUCK.post, '12', 'whisper'],
  [STUCK.rifle, '13', 'whisper'],
  [POST.north, '14' + v('north'), 'low'],
  [POST.mine, '15' + v('mine'), 'phone'],
  [POST.truck, '16' + v('truck'), 'phone'],
  [POST.wrong, '17' + v('wrong'), 'low'],
  [POST.all, '18', 'radio'],
  [POST.coming, '19', 'radio'],
  [FIGHT.stay, '20', 'low'],
  [STILL, '21', 'whisper'],
  [AFTER.bamyan, '22', 'phone'],
  [AFTER.quiet, '23' + v('quiet'), 'talk'],
  [AFTER.like, '24', 'low'],
  [AFTER.voice, '25', 'talk'],
  [AFTER.who, '26', 'low'],
  [AFTER.wolf, '27' + v('wolf'), 'low'],
  [AFTER.late, '28', 'low'],
  [AFTER.alive, '29' + v('alive'), 'low'],
  [AFTER.scratch, '30' + v('scratch'), 'low'],
];
const mouth = (q: Pick<Person, 'position'> & { rig: Person['rig'] | null }) => () =>
  q.rig ? q.rig.bone('Head', V()) : V(q.position.x, q.position.y + 1.6, q.position.z);
/** Who says it, when it is not Arman. */
function whose(m: Run, file: string): Person | V3 | undefined {
  const n = +file.slice(0, 2),
    id = (k: string) => m.people.get(k) as unknown as Person | undefined;
  if (n === 8) return m.data.radio as V3 | undefined;
  if ([1, 6, 22, 23, 25, 26, 30].includes(n)) return id('kaka');
  if ([2, 3, 4, 7, 29].includes(n)) return id('mate');
  /* out of the radio of the guard who stands nearest */ if (n === 18 || n === 19) {
    const p = m.g.player.position;
    return (m.data.tak as Night | undefined)?.squad.alive
      .slice()
      .sort((a, b) => flat(a.pos, p) - flat(b.pos, p))[0]
      ?.pos.clone()
      .setY(p.y + 1.2);
  }
  return undefined;
}
const set = (m: Run): VoiceSet => ({
  base: m.g.assets.base + 'audio/voice/s02/',
  lines: all.map(([l, file, way]) => (typeof l === 'string' ? ['*', l, file, way] : [l[0] as string, l[1] as string, file, way])),
  from: (file, who) => {
    const q = whose(m, file);
    if (!q) return mouth(m.g.player as unknown as Person);
    if (!('position' in q)) return () => q;
    /* the call comes out of the receiver at his ear */ if (file !== '22') {
      for (const o of m.people.values() as unknown as Iterable<Person>) if (o.said === who) o.said = '';
      q.said = who;
    }
    return mouth(q);
  },
});
/** The voices of this night, and what the men of all missions call to each other. Resolves once the files are there. */
export function voices(m: Run) {
  const a = m.g.audio.voices;
  if (!a) return Promise.resolve();
  m.after(() => {
    void a.add('s02_latif', null);
    void a.add('calls', null);
  });
  return Promise.all([
    a.add('s02_latif', set(m)),
    a.add('calls', { base: m.g.assets.base + 'audio/voice/s01/', lines: CALLS.map(([t, file, way]) => ['*', t, file, way]), from: () => null }),
  ]).then(() => {});
}
/** The sentences of the radio take turns. A window asks for the next one when its lamp gets brighter, and is told how long the voice will hide him. */
export class Law {
  private secs = LAW.map(() => 7);
  private i = 0;
  constructor(
    private m: Run,
    ready: Promise<void>,
  ) {
    void ready.then(async () => {
      for (let i = 0; i < LAW.length; i++) this.secs[i] = (await m.g.audio.voices?.long(RADIO[0], LAW[i])) || this.secs[i];
    });
  }
  /** `words`: he is near enough to understand it. */
  next(at: V3, words: boolean) {
    const i = this.i,
      { m } = this;
    if (!words || m.g.ui.talking) return { secs: this.secs[i], said: false };
    this.i = (i + 1) % LAW.length;
    m.data.radio = at;
    m.chat([[RADIO[0], LAW[i]]]);
    return { secs: this.secs[i], said: true };
  }
}
/** Two guards who stand or walk together talk, once each talk. Arman hears it from the dark; as soon as somebody looks for him it is over. */
export function overhear(m: Run, n: Night) {
  const g = m.g,
    P = g.player.position,
    /** m: from here he understands them, and nearer they would sooner see him */ HEARS = 26,
    CLOSE = 5,
    calm = (k: Man) => !k.down && !n.squad.angry && k.mind !== 'look';
  let talk = 0,
    rest = 0,
    said: { k: Man; text: string }[] = [];
  m.each((dt) => {
    if (n.fight || n.busy) return;
    if (said.length) {
      if (said.some((q) => !calm(q.k))) said = [];
      else if ((rest -= dt) < 0 && !g.audio.voices?.busy()) {
        const q = said.shift()!;
        bark(g, q.k.n as Person, q.text);
        /* he thinks about the answer */ rest = said[0]?.text.startsWith('…') ? 3.4 : 1.7;
        if (!said.length) rest = 25;
      }
      return;
    }
    if ((rest -= dt) > 0 || talk >= OVERHEARD.length) return;
    rest = 0.4;
    if (n.squad.angry || g.ui.talking || g.audio.voices?.busy()) return;
    const near = n.squad.alive.filter((k) => calm(k) && flat(k.pos, P) > CLOSE && flat(k.pos, P) < HEARS).sort((a, b) => flat(a.pos, P) - flat(b.pos, P)),
      a = near[0],
      b = near.find((k) => k !== a && flat(k.pos, a.pos) < 9);
    if (!a || !b) return;
    said = OVERHEARD[talk++].map((text, i) => ({ k: i % 2 ? b : a, text }));
  }, true);
}
