import type { Pair } from '../../core/read';
import type { Person } from '../../actors/person';
import { as } from '../../actors/cast';
import { freeSpot, phone, raise } from '../kit';
import type { Hero } from '../../actors/player';
import type { Nav } from '../../actors/nav';
import { Team, type Mate } from '../team/mate';
import { MATE } from '../sangar/words';
import type { Life } from './index';
/** Sohrab, his oldest friend, in free play. He comes when he is called from the journal, walks along, rides in the car and talks about what he sees. He carries no gun. */

const NAME: Pair = [MATE.name, MATE.dari];
/** Work where others sit in the car: he waits where he is. */ const FULL = ['line'];
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
type Set = [when: boolean, ...lines: string[]];

export class Pal {
  team: Team | null = null;
  /** He goes along. */ on = false;
  /** seconds until he is there after the call; 0: nobody is on the way */ private due = 0;
  /** he said goodbye and walks away */ private gone: { n: Person; t: number } | null = null;
  /** the phone in his hand, and how long it may stay there */ private call: ReturnType<typeof raise> | null = null;
  private hangs = 0;
  private waits = false;
  private still = false;
  private said: string[] = [];
  private nextT = 45;
  constructor(private L: Life) {}
  get mate(): Mate | null {
    return this.team?.mates[0] ?? null;
  }
  get who(): Person | null {
    return this.mate?.n ?? null;
  }
  /** For tests. */ get state() {
    return this.due ? 'called' : !this.on ? 'home' : !this.team ? 'none' : this.team.held ? 'held' : (this.mate?.deed ?? 'none');
  }
  /** On the phone: he comes, or he goes home. */
  ring() {
    const g = this.L.g,
      P = g.player;
    if (!this.can) return;
    /* daily life leaves his arms alone meanwhile */ (P as unknown as Hero).lent = true;
    const secs = this.on ? 2.6 : 7;
    this.call = raise(P, phone());
    this.call.up(secs);
    this.hangs = secs + 1.2;
    if (this.on) return this.bye();
    this.due = 11;
    g.audio.play('line_ring', { vol: 0.45 });
  }
  /** After the phone has rung for two seconds. */
  private answer() {
    const g = this.L.g;
    void g.ui.say(NAME[0] + ' (phone)', [g.world.atLakes ? 'You are at the lakes? So am I! Stay there, I can see you.' : 'Good, I have no work today. Stay there, I am coming.'], undefined, 4);
  }
  /** He has a hand free for the phone, and nobody is on the way already. */
  get can() {
    const P = this.L.g.player;
    return !this.due && !this.call && !(P as unknown as Hero).lent && !this.L.cur && !this.L.blocked() && P.state === 'foot' && !P.vehicle && !(P as unknown as Hero).swim.on;
  }
  leave() {
    const n = this.who;
    this.on = false;
    this.due = 0;
    this.hangUp();
    this.part();
    n?.remove();
    this.gone?.n.remove();
    this.gone = null;
  }
  private hangUp() {
    if (!this.call) return;
    this.call.end();
    this.call = null;
    (this.L.g.player as unknown as Hero).lent = false;
  }
  /** He walks into the picture from somewhere he was not seen. */
  private arrive() {
    const g = this.L.g,
      P = g.player,
      p = (P as unknown as Hero).swim.stays,
      nav = (g.npcs as unknown as { nav: Nav }).nav,
      back = P.camera.yaw + Math.PI;
    let at = { x: p.x + Math.sin(back) * 3, z: p.z + Math.cos(back) * 3 };
    find: for (const r of [26, 20, 14, 9, 5])
      for (const o of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) {
        const x = p.x + Math.sin(back + o) * r,
          z = p.z + Math.cos(back + o) * r,
          y = g.world.floorAt(x, z, p.y + 2);
        if (Math.abs(y - p.y) > 3 || g.world.wetAt(x, z) > 0.3 || !nav.open(p.x, p.z, x, z, p.y)) continue;
        at = { x, z };
        break find;
      }
    this.on = true;
    this.waits = false;
    this.join(g.npcs.spawn({ ...as('latif'), name: NAME[0], ...at, yaw: Math.atan2(p.x - at.x, p.z - at.z) }) as unknown as Person);
  }
  /** This man goes with him from now on. */
  private join(n: Person) {
    const g = this.L.g;
    n.faceTo(null);
    this.team = new Team(g, { ahead: false });
    this.team.add(n, { id: 'sohrab', name: NAME });
    this.nextT = 45;
    g.interact.add({
      id: 'sohrab',
      pos: () => n.position.clone().setY(n.position.y + 0.6),
      r: 1.9,
      label: ['Talk to Sohrab'],
      priority: 0.08,
      enabled: () => this.team?.mates[0]?.n === n && this.mate!.able && !this.mate!.riding && !n.down && g.player.state === 'foot' && !this.L.cur && !g.ui.talking,
      run: () => this.talk(),
    });
  }
  private part() {
    this.L.g.interact.remove('sohrab');
    this.team?.remove();
    this.team = null;
  }
  /** He walks off and is gone once nobody sees it. */
  private bye() {
    const g = this.L.g,
      n = this.who;
    this.on = false;
    this.part();
    void g.ui.say(NAME[0], ['That was a good day. Call me when you need me.'], undefined, 3);
    if (!n) return;
    this.gone?.n.remove();
    this.gone = { n, t: 60 };
    const p = g.player.position,
      a = Math.atan2(n.position.x - p.x, n.position.z - p.z),
      to = freeSpot(g, n.position.x + Math.sin(a) * 45, n.position.z + Math.cos(a) * 45, 0.7);
    void n.walkTo(to.x, to.z);
  }
  /** Stays here, or comes back. */
  wait(on: boolean) {
    this.waits = on;
    this.mate?.order(on ? 'stay' : 'come');
  }
  /** Out of the way of work or of a picture, at this place. */
  aside(at: { x: number; z: number } | null) {
    if (at) this.mate?.order('stay', at);
    else if (!this.waits) this.mate?.order('come');
  }
  /** `still`: nothing moves him, not even a long way between them. */
  update(dt: number, still: boolean) {
    if (this.call && ((this.hangs -= dt) < 0 || this.L.g.player.state !== 'foot')) this.hangUp();
    if (this.due) {
      const was = this.due;
      this.due = Math.max(0, was - dt);
      if (was > 9 && this.due <= 9) this.answer();
      if (!this.due) this.arrive();
    }
    if (this.gone && ((this.gone.t -= dt) < 0 || flat(this.gone.n.position, this.L.g.player.position) > 40)) {
      this.gone.n.remove();
      this.gone = null;
    }
    const T = this.team,
      m = this.mate;
    if (!T || !m) return;
    if (m.n.gone) {
      this.part();
      this.arrive();
      return;
    }
    const c = this.L.cur,
      hold = still || this.L.blocked() || (!!c && FULL.includes(c.info.id));
    if (hold !== this.still) {
      this.still = T.held = hold;
      if (hold) m.order('stay');
      else if (!this.waits) {
        m.order('come');
        if (flat(m.pos, T.hero) > 40) T.gather();
      }
    }
    T.update(dt);
    if (hold || T.speed > 25) return;
    if ((this.nextT -= dt) < 0 && !c && !this.L.g.ui.talking) {
      this.nextT = 90 + Math.random() * 90;
      if (flat(m.pos, T.hero) < 6) this.L.g.ui.remark(NAME[0], [this.line()]);
    }
  }
  private talk() {
    const g = this.L.g,
      n = this.who!;
    this.nextT = 100;
    n.faceTo(g.player.position);
    void n.rig?.play(Math.random() < 0.5 ? 'talk_a' : 'talk_b', { upper: true, loop: false, to: 2.4, fade: 0.25 });
    void g.ui.say(NAME[0], [this.line()], undefined, 3.4);
  }
  /** Something about the place, the hour, the weather or the way they travel; none comes twice before most were heard. */
  private line() {
    const g = this.L.g,
      p = g.player.position,
      sky = g.sky,
      h = sky.time,
      car = !!g.player.vehicle,
      near = (x: number, z: number, r: number) => Math.hypot(p.x - x, p.z - z) < r;
    const sets: Set[] = [
      [
        car,
        'Listen to that engine. The second cylinder is late.',
        'Not so fast over the stones. I am the one who repairs it.',
        'Let me look at the oil when we stop.',
        'Good car. My father had one like it, and it never started in winter.',
      ],
      [
        !car,
        'Do you remember how we raced to the river from here? You always started too early.',
        'My shoes are full of sand again.',
        'We could drink a tea somewhere. You pay, I paid last time.',
        'I like days like this. Nobody calls, nothing is broken.',
      ],
      [!!this.L.pack.wolf && this.L.pack.on && !car, 'Gorgak ate my bread once. He still looks at me as if it was my fault.', 'Look at him. He knows the way better than we do.'],
      [near(-250, -760, 420) || near(-600, -740, 480), 'I counted the caves once, as a boy. I stopped at three hundred.', 'My grandfather said the cliff is never the same colour twice.'],
      [near(220, -230, 420) && !car, 'Hold on to your money here, the sellers are good today.', 'Smell that? Fresh bread. Now I am hungry.'],
      [h > 17 && h < 20, 'Look at the light on the mountains. This is the best hour.'],
      [h >= 20 || h < 5, 'So many stars. In the cities they do not have this.', 'It is late. My mother will ask where I was.'],
      [h >= 5 && h < 8, 'Too early for me. I am only awake because you are.'],
      [sky.rain > 0.3, 'Rain. Good for the potatoes, bad for my shoes.'],
      [sky.snow > 0.3, 'If it goes on like this, the pass is closed tomorrow.'],
      [sky.season === 'winter' && sky.snow < 0.3, 'Cold. An engine like this needs a fire under it in the morning.'],
    ];
    const all = sets.filter((s) => s[0]).flatMap((s) => s.slice(1) as string[]);
    let l = all.filter((t) => !this.said.includes(t));
    if (!l.length) {
      this.said = this.said.slice(-2);
      l = all.filter((t) => !this.said.includes(t));
    }
    const t = l[Math.floor(Math.random() * l.length)] ?? all[0];
    this.said.push(t);
    return t;
  }
}
