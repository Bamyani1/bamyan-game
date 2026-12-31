import * as THREE from 'three';
import type { Game, V3, VoiceWay } from '../core/types';
import type { Person } from '../actors/person';
import { here } from '../city';
import { get } from '../core/get';
/** What people say outside missions: public/assets/audio/voice/free/, listed in lines.json (docs/voices.md). */
export async function streetVoices(g: Game) {
  const base = `${g.assets.base}audio/voice/free/`,
    lines = (await get(base + 'lines.json')
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => [])) as [who: string, text: string, file: string, way: VoiceWay][];
  if (!lines.length) return;
  /** who said the line of a file, for the place it comes from */ const by = new Map<string, Person>(),
    head = new THREE.Vector3();
  /* the nearest of those who speak under this name */
  const find = (who: string) => {
    let best: Person | undefined,
      d = 40;
    for (const p of g.npcs.list as unknown as Person[]) {
      if (p.gone || (p.said !== who && p.name !== who)) continue;
      const q = p.position.distanceTo(g.player.position);
      if (q < d) [best, d] = [p, q];
    }
    return best;
  };
  const kind = (p: Person) =>
    p.girl ? '-g' : p.model.startsWith('woman') ? '-w' : p.model === 'boy' ? '-b' : p.model === 'elder_man' ? '-o' : '';
  await g.audio.voices?.add('free', {
    base,
    lines,
    lazy: true,
    din: here.core ? undefined : 0.27,
    when: () => typeof g.missions?.active !== 'string',
    as(file, who) {
      const p = find(who);
      if (!p) return file;
      /* a recording of his own kind, where there is one */ const own = file + kind(p);
      by.set(file, p);
      by.set(own, p);
      return own;
    },
    from(file): (() => V3 | null) | null {
      const p = by.get(file);
      return p ? () => (p.gone ? null : (p.rig?.bone('Head', head) ?? p.position)) : null;
    },
  });
}
