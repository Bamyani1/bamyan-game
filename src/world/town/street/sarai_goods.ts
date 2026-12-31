/** What the stalls of a roofed market sell, as seen in videos of Mandawi; the goods themselves are in sarai_ware.ts, under the same names. kind: key of KINDS; shelf: picture that stands for the stall from far away; hang: it hangs goods in the opening; glass: the counter is a glass case; word: the English of dari_words.json that means this trade; while its Dari is not written yet, the board is English only. */
import { G } from '../rooms/atlas';
import { dariOf } from './dari';
export interface Look {
  kind: string;
  say: string[];
  word: string;
  shelf: number;
  hang?: boolean;
  glass?: boolean;
}
export const LOOKS: Record<string, Look> = {
  trims: { kind: 'tailor', say: ['LACE & BRAID', 'GOLD THREAD', 'EMBROIDERY', 'BUTTONS & LACE'], word: 'LACE & BRAID', shelf: G.CLOTH, hang: true },
  jewel: { kind: 'jewel', say: ['JEWELLERY', 'BRIDAL JEWELLERY', 'GOLD & SILVER'], word: 'JEWELLERY', shelf: G.JEWEL, glass: true },
  cloth: { kind: 'cloth', say: ['FABRICS', 'WHOLESALE CLOTH', 'SHAWLS', 'CLOTH HOUSE'], word: 'FABRICS', shelf: G.CLOTH, hang: true },
  hats: { kind: 'cloth', say: ['HATS & CAPS', 'WAISTCOATS & CAPS'], word: 'HATS & CAPS', shelf: G.CLOTH },
  yarn: { kind: 'cloth', say: ['WOOL & YARN', 'KNITTING WOOL'], word: 'WOOL & YARN', shelf: G.CLOTH },
  cosmetics: { kind: 'cosmetics', say: ['COSMETICS', 'PERFUME & COSMETICS', 'HENNA & CREAMS'], word: 'COSMETICS', shelf: G.MEDS, glass: true },
  tools: { kind: 'hardware', say: ['LOCKS & TOOLS', 'HARDWARE'], word: 'HARDWARE', shelf: G.TOOLS, hang: true },
  socks: { kind: 'cloth', say: ['SOCKS & VESTS', 'WHOLESALE SOCKS'], word: 'SOCKS & VESTS', shelf: G.CLOTH, hang: true },
  beads: { kind: 'handicraft', say: ['BEADS & SEQUINS', 'PRAYER BEADS'], word: 'BEADS & SEQUINS', shelf: G.SMALL, hang: true, glass: true },
  house: { kind: 'household', say: ['HOUSEHOLD GOODS', 'DISHES & THERMOS'], word: 'HOUSEHOLD GOODS', shelf: G.CHINA },
};
/** Says something else than the word of its trade. */
const OTHER = new Set(['SHAWLS', 'EMBROIDERY', 'PRAYER BEADS']);
export const dariFor = (k: Look, name: string) => dariOf(name, OTHER.has(name) ? '' : k.word);
