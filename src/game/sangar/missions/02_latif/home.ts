import type { Hero } from '../../../../actors/player';
import type { Rig } from '../../../../actors/rig';
import { outOf, took } from '../../../../core/read';
import type { Run, Step } from '../../../run';
import { flat, V } from '../../noise';
import { COUNT, MATE } from '../../words';
import { marbleOf } from '../01_night/door_things';
import { night } from './common';
import { late } from './hut';
import { HOME } from './place';
import { GOAL, LAMPS_OUT } from './words';
/** Where they stop on the way: Arman as soon as he is past `me` (x), Sohrab at `him`. What they say one day belongs to these places. */
const STOPS = {
  /** the marble in his hand; Sohrab turns round, and it closes */ hand: { me: 98.5, him: { x: 93.6, z: -212.9 } },
  /** Sohrab goes on by himself */ alone: { me: HOME.to.x + 5, him: { x: 62, z: -211.6 } },
};
/** on the road beside the raised pavement, whose edge is full of crates */ const START = { x: 109, z: -214.2, yaw: -1.57 };
const STROLL = 1.55;
/** Something small lies in his open hand before him, and the hand can close over it. */
class Palm {
  readonly o = marbleOf();
  /** 0 the hand hangs, 1 it is before him */ want = 0;
  shut = false;
  private k = 0;
  private grip = 0.2;
  private at = V();
  constructor(private P: Hero) {
    this.o.scale.setScalar(1.3);
    this.o.visible = false;
    P.root.add(this.o);
    P.pose = (r, dt) => this.pose(r, dt);
    P.posed = (r) => {
      r.palm(1, this.o.position);
      /* the fingers close round it and it sinks among them */ this.o.position.y += 0.03 - 0.018 * this.grip;
    };
  }
  private pose(r: Rig, dt: number) {
    this.k += Math.sign(this.want - this.k) * Math.min(Math.abs(this.want - this.k), dt / 0.8);
    this.grip += ((this.shut ? 1 : 0.2) - this.grip) * (1 - Math.exp(-7 * dt));
    const p = r.palms[1],
      k = this.k * this.k * (3 - 2 * this.k),
      h = r.local('Head', this.at);
    p.w = k;
    p.dir = 1;
    p.p.set(h.x - 0.13, h.y - 0.62 + 0.24 * k, h.z + 0.12 + 0.2 * k);
    p.f.set(0.4, 0.12, 0.9).normalize();
    /* the fist turns over, thumb up */ const g = Math.max(0, (this.grip - 0.6) / 0.4);
    p.n.set(0.1 + 1.1 * g, 1 - 0.75 * g, -0.1).normalize();
    p.grip = this.grip;
    this.o.visible = this.k > 0.6 && this.grip < 0.9;
  }
  end() {
    this.o.removeFromParent();
    this.P.pose = this.P.posed = null;
    const r = this.P.rig;
    if (r) r.palms[1].w = 0;
  }
}
/** Arman looks at what Jawad dropped on the first night. When Sohrab turns round there is only a fist, and nothing to see. */
async function marble(m: Run) {
  const g = m.g,
    P = g.player as unknown as Hero,
    r = m.people.get('mate')!,
    hand = new Palm(P),
    lit = g.heritage?.lantern?.(true) ?? null,
    at = V(),
    limit = P.limit;
  let k = 0;
  m.after(() => {
    hand.end();
    if (lit) g.heritage?.lantern(false);
  });
  P.limit = 0;
  m.each(() => {
    if (!lit?.pos) return;
    P.rig && P.root.localToWorld(P.rig.palm(1, at));
    lit.pos.copy(at).setY(at.y + 0.6);
    lit.k = k += ((hand.want ? 0.22 : 0) - k) * 0.08;
  }, true);
  /* he comes to a stand first, or the picture is taken where he no longer is */ await m.wait(0.5);
  hand.want = 1;
  const side = (o: Parameters<Run['shot']>[2]) => () => m.shot(P.position, P.yaw, o),
    palm = (push: number, d: number) => side({ az: -0.75, d, h: 1.5, look: 1.04, fov: 34, to: 0.1, push }),
    over = side({ az: -2.45, d: 1.45, h: 1.8, look: 1.42, fov: 50, to: 0.04, push: 0.04 });
  await m.scene([
    { cam: palm(0.05, 1.2), secs: 3.4 },
    /* the hand is shut before he has turned round */ { cam: over, secs: 0.75, do: () => r.faceTo(P.position) },
    { cam: palm(0, 1.05), secs: 1.2, do: () => (hand.shut = true) },
    { cam: over, secs: 2.6, do: () => (hand.want = 0) },
  ]);
  await m.wait(1.2);
  hand.end();
  P.limit = limit;
}
/** The two of them on the way back, past the dead checkpoint. Nobody speaks. */
export const home: Step = {
  id: 'home',
  back: (m) => {
    if (m.data.tak) return;
    late(m);
    m.put({ ...START, y: m.g.world.floorAt(START.x, START.z) });
  },
  enter: async (m) => {
    const g = m.g,
      P = g.player as unknown as Hero,
      n = night(m),
      from = START,
      to = HOME.to,
      k = n.keep;
    await m.guard(g.ui.fade(1, 0.6));
    for (const id of ['mate', 'kaka']) {
      m.people.get(id)?.remove();
      m.people.delete(id);
    }
    for (const h of n.lights.live) h.silence();
    g.ui.unmark('mate');
    /* nobody has to hide any more: no rings, no signs of the night */ n.busy = true;
    n.rifle.drop();
    m.put({ ...from, y: g.world.floorAt(from.x, from.z) });
    P.limit = STROLL;
    P.peaceful = true;
    m.after(() => {
      P.limit = 1e9;
      P.peaceful = false;
    });
    const r = n.friend('mate', { x: from.x - 1.9, y: g.world.floorAt(from.x - 1.9, from.z - 1.1), z: from.z - 1.1, yaw: from.yaw });
    g.audio.music(null);
    await m.until(() => !!r.rig);
    void g.ui.fade(0, 0.8);
    m.goal(...GOAL.home);
    const follow = () => m.mark('goal', () => r.position, 'objective', [MATE.name, MATE.dari]);
    follow();
    const { hand, alone } = STOPS;
    void r.walkTo(hand.him.x, hand.him.z, { stop: 0.3 });
    await m.until(() => P.position.x < hand.me);
    g.ui.unmark('goal');
    await marble(m);
    /* he has seen nothing, and goes on without him */ r.faceTo(null);
    void r.walkTo(alone.him.x, alone.him.z, { stop: 0.6 });
    follow();
    await m.until(() => P.position.x < alone.me || flat(P.position, to) < 5);
    m.facts = [
      [COUNT.time, took(n.time)],
      [LAMPS_OUT, outOf(k.cut?.length ?? 0, 3)],
      [COUNT.hit, outOf(k.hits ?? 0, k.shots ?? 0)],
    ];
  },
};
