import type * as THREE from 'three';
import type { Pair } from '../../core/read';
import type { Person } from '../../actors/person';
import { as } from '../../actors/cast';
import type { Spot } from '../kit';
import { Team, type Mate } from '../team/mate';
import { MATE } from '../sangar/words';
import { Act, type Info } from './act';
import type { Life } from './index';
/** Sohrab, his oldest friend, in free play. He is met before the tea house, walks along, rides in the car and talks about what he sees. He carries no gun. */

const NAME: Pair = [MATE.name, MATE.dari];
/** Work where others sit in the car: he waits where he is. */ const FULL = ['line'];
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
type Set = [when: boolean, ...lines: string[]];

export class Pal {
  team: Team | null = null;
  readonly place: Meet;
  private asked = 0;
  private waits = false;
  private still = false;
  private said: string[] = [];
  private nextT = 45;
  constructor(private L: Life) {
    this.place = new Meet(L, this);
  }
  /** He goes along. */ get on() {
    return !!this.L.save.sohrab;
  }
  get mate(): Mate | null {
    return this.team?.mates[0] ?? null;
  }
  get who(): Person | null {
    return this.mate?.n ?? null;
  }
  /** For tests. */ get state() {
    return !this.on ? 'home' : !this.team ? 'none' : this.team.held ? 'held' : (this.mate?.deed ?? 'none');
  }
  enter() {
    this.waits = false;
    if (!this.on) return;
    const g = this.L.g,
      P = g.player,
      p = P.position,
      x = p.x - Math.cos(P.yaw) * 1.7,
      z = p.z + Math.sin(P.yaw) * 1.7;
    this.join(g.npcs.spawn({ ...as('latif'), name: NAME[0], x, z, yaw: P.yaw }) as unknown as Person);
  }
  leave() {
    this.asked++;
    const n = this.who;
    this.part();
    n?.remove();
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
  take(n: Person) {
    this.L.save.sohrab = true;
    this.L.store();
    this.join(n);
    void this.L.g.ui.say(NAME[0], ['Good, I have no work today. Where are we going?'], undefined, 3);
  }
  /** Back to the tea house. The place has him again. */
  bye(): Person | null {
    const n = this.who;
    delete this.L.save.sohrab;
    this.L.store();
    this.part();
    void this.L.g.ui.say(NAME[0], ["That was a good day. You'll find me here."], undefined, 3);
    return n;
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
    const T = this.team,
      m = this.mate;
    if (!T || !m) return;
    if (m.n.gone) {
      this.part();
      this.enter();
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

/** Before the tea house: here he is asked to come along, and here they part. */
class Meet extends Act {
  info: Info = {
    id: 'sohrab',
    title: 'Sohrab',
    icon: 'tea',
    note: ['Sohrab, your oldest friend. Ask him to come along: he walks with you and rides in the car.'],
  };
  locks = false;
  r = 2.4;
  constructor(
    L: Life,
    private P: Pal,
  ) {
    super(L);
  }
  find(): Spot {
    const d = this.g.world.anchors.get('teahouse_door');
    return this.L.stand('sohrab', d?.x ?? 100, d?.z ?? -215);
  }
  label(): Pair {
    return this.P.on ? ['Say goodbye to Sohrab'] : ['Ask Sohrab to come along'];
  }
  can() {
    /* he is here, or he stands beside him */ return super.can() && (this.P.on ? !!this.P.who && flat(this.P.who.position, this.spot) < 9 : !!this.people.length);
  }
  build(_root: THREE.Group) {
    if (this.P.on) return;
    const { model, look } = as('latif');
    this.person(model, NAME[0], 0, 1.35, Math.PI, undefined, look);
  }
  begin() {
    if (this.P.on) {
      const n = this.P.bye();
      if (n) {
        this.people.push(n);
        const q = this.w(0, 0, 1.35);
        void n.walkTo(q.x, q.z, { stop: 0.3 }).then(() => this.people.includes(n) && n.faceTo(this.g.player.position));
      }
    } else {
      const n = this.people.pop();
      if (n) this.P.take(n);
    }
    this.L.finish();
  }
}
