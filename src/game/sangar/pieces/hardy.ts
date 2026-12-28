import { combat } from '../../../combat';
import type { Hero } from '../../../actors/player';
import type { Npc } from '../../../core/types';
import { close } from '../../../fight/close';
import type { Run } from '../../run';
import type { Man } from '../guards';
import { soon } from './soon';
/** Health above which a blow is a bullet: his fists and feet take 13 to 26. */
const FIST = 27,
  /** a heavy blow, it always goes through */ HEAVY = 25,
  /** what the thick coat leaves of a blow */ COAT = 0.6,
  /** how often he wards off a plain blow: the first, the second and the later ones in a row */ WARD = [0.35, 0.6, 0.8],
  /** s into a kick from which on a plain blow doesn't stop it any more: guard, step back, or hit hard */ BEGUN = 0.14,
  /** on top of the 10 in fight/close.ts */ BOOT = 6;
/** `easy`: for somebody who has lost here twice. The two men may not shoot, but they are no sandbags: they ward off plain blows and kick back at once, a heavy blow goes through, and what they land hurts. `coat`: what is left of a blow. `boot`: what a kick of theirs takes on top. `ward`: how often they ward off, against WARD. */
export function hardy(m: Run, men: Man[], easy = false, coat = COAT, boot = BOOT, ward = easy ? 0.5 : 1) {
  const g = m.g,
    P = g.player as unknown as Hero,
    me = combat(g).me;
  for (const k of men) {
    const take = k.s.take.bind(k.s);
    let warded = 0,
      row = 0,
      last = 0,
      met = false;
    k.s.take = (w) => {
      if (w.by !== me || w.damage > FIST) return take(w);
      /* nobody is beaten on the ground */ if (k.n.floored || k.n.limp) return null;
      const now = g.time;
      /* the first blow out of the dark is free; then he knows, also while he is still dazed */ for (const s of [0.6, 1.3])
        soon(m, s, () => !k.down && !k.s.resting && k.head?.wake(0.05));
      if (!met) {
        met = true;
        if (!k.head?.awake) return take(w);
      }
      if (!easy && w.damage < HEAVY && close(g).kicking(k.s) > BEGUN) {
        g.emit('npc:hit', { npc: k.n as unknown as Npc, pos: k.pos.clone(), blocked: true });
        return null;
      }
      row = now - last < 1.2 ? row + 1 : 0;
      last = now;
      if (w.damage < HEAVY && now - warded > 1 && Math.random() < WARD[Math.min(row, 2)] * ward) {
        warded = now;
        row = 0;
        k.n.rig?.play('block', { upper: true, fade: 0.05 });
        soon(m, 0.42, () => k.n.rig?.stop(true, 0.2));
        g.emit('npc:hit', { npc: k.n as unknown as Npc, pos: k.pos.clone(), blocked: true });
        /* and his turn comes at once */ if (!easy) close(g).answer(k.s);
        return null;
      }
      return take({ ...w, damage: w.damage * coat });
    };
  }
  m.after(
    g.on('fight:blow', (e) => {
      if ((e.who as unknown) === P && e.got === 'hit' && !easy) P.damage(boot);
    }),
    true,
  );
}
