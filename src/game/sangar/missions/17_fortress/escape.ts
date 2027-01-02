import type * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Pair } from '../../../../core/read';
import type { Vehicle } from '../../../../core/types';
import type { Run } from '../../../run';
import { Convoy } from '../../pieces/convoy';
import { HUNT, MANDAWI, STORE } from './place';
import { flat, FRIENDS, hero, keep, part, spot, V, W } from './stage';
import { ARMAN, LABEL, LOST, SOHRAB, TALK, type Said } from './words';
/** Out of the fort: the crates onto the first truck, who sits in the second one, the two trucks as one column behind her, and the gun pickups that come after them. */
type Car = Vehicle & { locked: boolean; dead: boolean; health: number; manned: boolean };
/** Behind the tail of a truck, where one stands to load it. */
export const tail = (t: Vehicle, back = 4.9) => V(t.position.x - Math.sin(t.yaw) * back, t.position.y + 0.9, t.position.z - Math.cos(t.yaw) * back);
/** She carries `n` crates from the store to the first truck, one at a time. */
export async function loading(m: Run, n: number, goal: (left: number) => [Pair, Pair], nudge: Said) {
  const g = m.g,
    P = hero(m),
    w = W(m),
    k = keep(m),
    b = w.base!,
    t = w.trucks[0];
  let held: THREE.Object3D | null = null,
    was = -1;
  const ids = b.crates.map((o, i) => {
    const id = 'crate' + i;
    g.interact.add({
      id,
      pos: () => o.position,
      r: 1.7,
      label: LABEL.crate,
      priority: 5,
      enabled: () => !held && o.parent === g.scene && P.state === 'foot' && k.carried < n,
      run: () => {
        held = o;
        P.carry(o);
        g.audio.play('load_up', { pos: P.position });
      },
    });
    return id;
  });
  g.interact.add({
    id: 'bed',
    pos: () => tail(t),
    r: 2.4,
    label: LABEL.put,
    priority: 6,
    enabled: () => !!held && P.state === 'foot',
    run: () => {
      const o = held!,
        i = k.carried++;
      held = null;
      P.carry(null);
      t.cargo.add(o);
      o.position.set(((i % 2) - 0.5) * 1.36, 0.02 + (i > 1 ? 0.42 : 0), -1.2 - ((i >> 1) % 2) * 0.1);
      o.rotation.set(0, Math.PI / 2, 0);
      g.audio.play('load_down', { pos: P.position });
    },
  });
  /** the crate that lies nearest to her */ const next = () => {
    const l = b.crates.filter((o) => o.parent === g.scene).sort((p, q) => flat(p.position, P.position) - flat(q.position, P.position))[0];
    return l ? V(l.position.x, l.position.y + 0.6, l.position.z) : spot(g, STORE, 0.8);
  };
  const off = () => {
    for (const id of [...ids, 'bed']) g.interact.remove(id);
    g.ui.unmark('goal');
    if (held) P.carry(null);
  };
  m.after(off, true);
  await m.until(() => {
    const left = n - k.carried;
    if (left !== was && left > 0) {
      was = left;
      m.goal(...goal(left), { left: () => n - k.carried, way: false, nudge });
    }
    m.mark('goal', held ? () => tail(t) : next, 'objective', held ? LABEL.truck : LABEL.store);
    return left <= 0;
  });
  off();
  m.did();
}
/** Those who drive the second truck take their seats in it; from then on they are not of her team. `now`: they sit there already. */
export function board2(m: Run, now = false) {
  const w = W(m),
    t = w.trucks[1],
    ids = keep(m).plan === 'wall' ? ['arman'] : ['sohrab', 'omid'];
  if (w.crew2.length || !t) return;
  let l = part(m, ids);
  if (!l.length)
    l = FRIENDS.filter((f) => ids.includes(f.id)).map(
      (f) => m.person(f.id + '2', f.model, f.name, { x: t.position.x + 3, z: t.position.z, y: t.position.y, yaw: 0 }, { look: f.look }) as unknown as Person,
    );
  l.forEach((n, i) => void n.getIn(t, i, { now, run: true }));
  w.crew2 = l;
}
export const second = (m: Run) => (keep(m).plan === 'wall' ? ARMAN : SOHRAB);
/** The two trucks as one column: she drives the first, the second keeps in her track. */
export function column(m: Run) {
  const w = W(m),
    k = keep(m),
    [a, b] = w.trucks as Car[];
  if (w.conv) return w.conv;
  a.locked = false;
  const c = (w.conv = new Convoy(m, { cars: [{ id: 't1', kind: 'truck', car: a, mine: true }, ...(k.two ? [{ id: 't2', kind: 'truck' as const, car: b }] : [])], pace: 21, gap: 7 }));
  c.touchy = false;
  c.go();
  let far = 0,
    told = false,
    hurt = a.health < a.maxHealth * 0.4;
  const lose = (line: Said) => {
    if (!k.two) return;
    k.two = false;
    c.free('t2');
    m.warn(line);
    for (const n of w.crew2) n.remove();
    w.crew2 = [];
    m.g.ui.unmark('second');
  };
  c.onLost = (d) => {
    if (d.id === 't2') lose([second(m), TALK.burnt[1]]);
  };
  if (k.two) m.mark('second', () => b.position, 'vehicle', LABEL.second);
  m.each((dt) => {
    if (a.dead) return void m.fail(...LOST.truck);
    if (!hurt && a.health < a.maxHealth * 0.4) {
      hurt = true;
      m.warn(TALK.hurt);
    }
    /* no plain figure in his lap */ if (b) b.manned = !!w.crew2[0]?.seated;
    if (!k.two) return;
    const d = flat(a.position, b.position);
    if (b.dead) return lose([second(m), TALK.burnt[1]]);
    if (d > 95 && !told) {
      told = true;
      m.warn([second(m), TALK.far[1]]);
    }
    if (d < 60) told = false;
    far = d > 190 ? far + dt : 0;
    if (far > 7) lose([second(m), TALK.cut[1]]);
  }, true);
  return c;
}
/** The pickups that are still after her: not stopped, not driven off. */
export const after = (h: Convoy | null) => (h ? h.cars.filter((d) => d.gun && !d.gun.fate && d.gun.mode !== 'done') : []);
/** A patrol of two gun pickups stands where the track from the fort meets the big road. When she comes past, they pull out behind her. Before the bazaar they turn back; only one that hangs close behind her comes along. */
export function hunters(m: Run) {
  const w = W(m),
    g = m.g,
    t = w.trucks[0];
  if (w.hunt || w.shook) return w.hunt;
  let h: Convoy;
  try {
    h = new Convoy(m, { cars: ['h1', 'h2'].map((id) => ({ id, kind: 'gun' as const, name: LABEL.gun, health: 380 })), way: HUNT, at: 46, pace: 24 });
  } catch (e) {
    console.error('[fortress] no way for the pickups', e);
    w.shook = true;
    return null;
  }
  w.hunt = h;
  let away = 0,
    hid = 0,
    on = false,
    over = false;
  const sees = (c: Vehicle) => {
    const a = hero(m).position.clone(),
      b = c.position;
    a.y += 1.5;
    const d = V(b.x - a.x, b.y + 1 - a.y, b.z - a.z),
      n = d.length();
    return n < 120 && !g.physics.raycast(a, d.divideScalar(n), n - 3, undefined, (t as unknown as { body: never }).body);
  };
  const end = (say: boolean) => {
    if (over) return;
    over = true;
    w.shook = true;
    for (const d of after(h)) d.gun!.leave();
    if (say) m.chat([TALK.shook]);
    g.audio.music('tense');
  };
  m.each((dt) => {
    if (over) return;
    const l = after(h),
      near = Math.min(1e9, ...l.map((d) => flat(d.car.position, t.position)));
    if (!on) {
      /* they wait until she is past them: then they are behind her, not before her nose */ const c = l[0]?.car as (Vehicle & { fwd: { x: number; z: number } }) | undefined;
      if (!c || near > 90 || (t.position.x - c.position.x) * c.fwd.x + (t.position.z - c.position.z) * c.fwd.z < 14) return;
      on = true;
      h.go();
      h.hunt(t);
      m.warn(TALK.behind);
      g.audio.music('chase');
    }
    away = near > 260 ? away + dt : 0;
    /* she is out at Mandawi and they stand behind some house: nobody hunts for them there, they give up */ const P = hero(m);
    hid = P.state === 'foot' && !l.some((d) => sees(d.car)) ? hid + dt : 0;
    if (hid > 20) return end(true);
    if (!l.length || away > 12) end(true);
    else if (flat(t.position, { x: MANDAWI[0], z: MANDAWI[1] }) < 330) {
      if (near > 45) end(true);
      else for (const d of l) if (flat(d.car.position, t.position) > near) d.gun!.leave();
      /* she is out of it: they aim at her, not at the truck */ if (P.state === 'foot') for (const d of l) d.gun!.prey = [];
    }
  }, true);
  return h;
}
