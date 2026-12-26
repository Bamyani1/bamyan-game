import * as THREE from 'three';
import type { Game } from '../core/types';
import { character, dyed, type CharDef, type MeshDef } from './rig';
import { heroFile } from './jan';
/** What the hero wears: one thing for each part of the body, by the ids below. */
export interface Wear {
  suit: string;
  over: string;
  head: string;
  scarf: string;
}
export type Slot = keyof Wear;
/** The clothes of the story. */
export const FIRST: Wear = { suit: 'beige', over: 'brown', head: 'bare', scarf: 'check' };
/** Colours multiply the pale cloth of the files. Without a colour the cloth of the file stays as it is. */
const SUIT: Record<string, number | undefined> = { beige: undefined, white: 0xf6f3ea, blue: 0xa9c0d6, olive: 0x8f9474, grey: 0x7d8188 };
/** Whose body and coat; `own` keeps the hero's own waistcoat. */
const OVER: Record<string, { file: string; own?: boolean; dye?: number }> = {
  none: { file: 'c_plain' },
  brown: { file: 'hero', own: true },
  black: { file: 'man_c' },
  coat: { file: 'c_coat', dye: 0x5d626c },
  chapan: { file: 'c_chapan', dye: 0x6f8f78 },
};
const HEAD: Record<string, { file: string; part: RegExp; dye?: number }> = {
  pakol: { file: 'h_beard', part: /_hat/, dye: 0xb59a78 },
  pakol_grey: { file: 'man_c', part: /_hat/ },
};
const SCARF: Record<string, number | undefined> = { check: undefined, wine: 0x9c4a44, green: 0x6f8a68, dark: 0x5c5e66 };
/** The beige of his own clothes, for a body from another file. */
const BEIGE = 0xcfc6a8;
const nameOf = (m: MeshDef) => ([m.mat].flat()[0] as THREE.Material).name;
/** His scarf is sewn to lie on his own waistcoat. The other coats have a thicker collar: at the nape it moves out over it. */
function wider(m: MeshDef): MeshDef {
  const bd = m.geo.attributes.aBd,
    p = m.geo.attributes.position;
  if (!bd || !/_cowl/.test(nameOf(m))) return m;
  const step = (x: number) => {
      const t = Math.min(1, Math.max(0, x));
      return t * t * (3 - 2 * t);
    },
    to = new Float32Array(p.count * 3);
  let hi = 0,
    lo = 0;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > p.getY(hi)) hi = i;
    if (p.getY(i) < p.getY(lo)) lo = i;
  }
  const u = (p.getY(hi) - p.getY(lo)) / (bd.getY(hi) - bd.getY(lo));
  for (let i = 0; i < p.count; i++) {
    const k = step((bd.getY(i) - 1.3) / 0.08) * step((0.06 - bd.getZ(i)) / 0.1) * u;
    to[i * 3] = p.getX(i) + Math.sign(bd.getX(i)) * step(Math.abs(bd.getX(i)) / 0.06) * 0.012 * k;
    to[i * 3 + 1] = p.getY(i) + 0.014 * k;
    to[i * 3 + 2] = p.getZ(i) - 0.034 * k;
  }
  const geo = m.geo.clone();
  geo.setAttribute('position', new THREE.BufferAttribute(to, 3));
  return { ...m, geo, mid: undefined };
}
const made = new Map<string, Promise<CharDef>>();
/** The hero's head on the clothes of `w`. Same skeleton everywhere, so the parts only need the right bone numbers. */
export function outfit(g: Game, w: Wear): Promise<CharDef> {
  const over = OVER[w.over] ?? OVER.brown,
    hat = HEAD[w.head],
    scarf = w.scarf !== 'none';
  const own = over.own,
    key = [over.file, w.head, scarf].join();
  let p = made.get(key);
  if (p) return p;
  p = (async () => {
    if (heroFile(g.q) === 'jan') return (await character(g, 'hero')).def; /* the new Jan wears his own clothes: nothing of the wardrobe is cut for him yet */
    const [h, b, c] = await Promise.all([character(g, 'hero'), character(g, over.file), hat ? character(g, hat.file) : null]);
    const H = h.def,
      B = b.def,
      num = new Map(H.bones.map((q, i) => [q.name, i]));
    const take = (d: CharDef, k: RegExp) =>
      d.meshes.filter((m) => k.test(nameOf(m))).map((m) => (d === H ? m : { ...m, joints: m.joints.map((j) => num.get(d.bones[j].name) ?? 0) }));
    // hair stands out through a hat; under one the painted hair of the head shows
    return {
      bones: H.bones,
      base: H.base,
      height: H.height,
      face: H.face,
      girth: H.girth,
      whole: own ? H.whole : undefined,
      low: [],
      meshes: [
        ...(own ? take(H, /_(body|vest)/) : take(B, /_(body|vest|coat)/)),
        ...take(H, scarf ? /_(head|cowl)/ : /_head/).map((q) => (own ? q : wider(q))),
        ...(hat ? take(c!.def, hat.part) : take(H, /_opacity/)),
      ],
    };
  })();
  made.set(key, p);
  return p;
}
/** The colours of an outfit on the materials of its parts. */
export function colours(w: Wear) {
  const over = OVER[w.over] ?? OVER.brown,
    suit = SUIT[w.suit] ?? (over.own ? undefined : BEIGE),
    skin = over.own ? undefined : 0xf0e2d4;
  return (m: THREE.Material) => {
    const n = m.name,
      d = { dust: 0.5 };
    if (/_head/.test(n)) return dyed(m, 'hero', { age: 0.15, stubble: 0.35, dust: 0.5 });
    if (/_body/.test(n)) return dyed(m, `hero:${w.suit}`, { ...d, cloth: suit, trouser: suit, skin, glove: over.own });
    if (/_(vest|coat)/.test(n)) return dyed(m, `hero:${w.over}`, { ...d, cloth: over.dye });
    if (/_hat/.test(n)) return dyed(m, `hero:${w.head}`, { dust: 0.3, cloth: HEAD[w.head]?.dye });
    if (/_cowl/.test(n)) return dyed(m, `hero:${w.scarf}`, { ...d, cloth: SCARF[w.scarf] });
    return dyed(m, 'hero', { dust: 0.5 });
  };
}
export const sameWear = (a: Wear, b: Wear) => a.suit === b.suit && a.over === b.over && a.head === b.head && a.scarf === b.scarf;
