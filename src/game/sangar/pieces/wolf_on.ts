import * as THREE from 'three';
import type { Pair } from '../../../core/read';
import { SOLID } from '../../../core/physics';
import type { Run } from '../../run';
import type { Man, Squad } from '../guards';
import { flat, V } from '../noise';
import type { Gorgak } from '../../team/wolf';
/** Metres from which he may be sent, and how near the middle of the picture the man has to stand. */
const FAR = 24,
  MIDDLE = 0.93;
/** Gorgak pulls a man down when he is sent, `most` times in one try and never by himself. `bite`: just before the man falls. */
export function wolfOn(m: Run, D: Gorgak, label: Pair, S: Squad, most: () => number, bite: (k: Man) => void = () => {}) {
  const g = m.g,
    P = g.player,
    { foes, onSeize, marks } = D.o,
    way = V(),
    eye = V();
  const bitten = new Set<Man>();
  let sent = 0,
    busy = false,
    aim: Man | null = null;
  const pick = () => {
    g.camera.getWorldDirection(eye);
    let best = MIDDLE,
      k: Man | null = null;
    for (const q of S.alive) {
      if (q.s.resting || q.n.caught || flat(q.pos, P.position) > FAR) continue;
      way
        .copy(q.pos)
        .setY(q.pos.y + 1.2)
        .sub(g.camera.position);
      const l = way.length(),
        c = way.divideScalar(l).dot(eye);
      if (c > best && !g.physics.raycast(g.camera.position, way, l - 0.6, SOLID)) {
        best = c;
        k = q;
      }
    }
    return k;
  };
  /* the men carry their own signs */ D.o.marks = false;
  D.o.foes = () => S.men.map((k) => k.n);
  D.o.onSeize = (f, from) => {
    const k = S.men.find((q) => q.n === f);
    if (!k || k.down) return;
    bite(k);
    bitten.add(k);
    k.s.take({
      at: k.s.chest(V()),
      dir: new THREE.Vector3().subVectors(k.pos, from).setY(0).normalize(),
      zone: 'chest',
      bone: 'Spine2',
      damage: 999,
      power: 1.2,
      by: null,
    });
  };
  g.interact.add({
    id: 'wolf-at',
    pos: () => P.position,
    r: 4,
    label,
    priority: 1,
    enabled: () => !busy && !D.gone && D.deed === 'heel' && sent < most() && P.state === 'foot' && !!(aim = pick()),
    run: () => {
      if (!aim) return;
      const k = aim;
      sent++;
      busy = true;
      void D.seize(k.n)
        .then((ok) => {
          /* the man was down before he came to him, or he was driven off before that */ if (!ok && !bitten.has(k)) sent--;
          D.heel();
        })
        .catch(() => {})
        .finally(() => (busy = false));
    },
  });
  m.after(() => {
    g.interact.remove('wolf-at');
    Object.assign(D.o, { foes, onSeize, marks });
  }, true);
}
