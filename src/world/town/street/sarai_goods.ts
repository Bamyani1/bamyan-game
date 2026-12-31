/** What the stalls of a roofed market sell and how they show it, as seen in videos of Mandawi. kind: key of KINDS; shelf: picture on the shelves; top: what lies on the counter; hang: what hangs in the opening; glass: the counter is a glass case. */
import { G } from '../rooms/atlas';
export interface Look {
  kind: string;
  say: string[];
  shelf: number;
  side: number;
  top: 'rolls' | 'cards' | 'bolts' | 'hats' | 'bags' | 'packs' | 'locks' | 'pots';
  hang?: 'braid' | 'beads' | 'cloth' | 'packs';
  glass?: boolean;
}
export const LOOKS: Record<string, Look> = {
  trims: { kind: 'tailor', say: ['LACE & BRAID', 'GOLD THREAD', 'EMBROIDERY', 'BUTTONS & LACE'], shelf: G.CLOTH, side: G.SMALL, top: 'rolls', hang: 'braid' },
  jewel: { kind: 'jewel', say: ['JEWELLERY', 'BRIDAL JEWELLERY', 'GOLD & SILVER'], shelf: G.JEWEL, side: G.CASES, top: 'cards', glass: true },
  cloth: { kind: 'cloth', say: ['FABRICS', 'WHOLESALE CLOTH', 'SHAWLS', 'CLOTH HOUSE'], shelf: G.CLOTH, side: G.CLOTH, top: 'bolts', hang: 'cloth' },
  hats: { kind: 'cloth', say: ['HATS & CAPS', 'WAISTCOATS & CAPS'], shelf: G.CLOTH, side: G.SHOES, top: 'hats' },
  yarn: { kind: 'cloth', say: ['WOOL & YARN', 'KNITTING WOOL'], shelf: G.CLOTH, side: G.DRY, top: 'bags' },
  cosmetics: { kind: 'cosmetics', say: ['COSMETICS', 'PERFUME & COSMETICS', 'HENNA & CREAMS'], shelf: G.MEDS, side: G.SMALL, top: 'packs', glass: true },
  tools: { kind: 'hardware', say: ['LOCKS & TOOLS', 'HARDWARE'], shelf: G.TOOLS, side: G.PARTS, top: 'locks', hang: 'packs' },
  socks: { kind: 'cloth', say: ['SOCKS & VESTS', 'WHOLESALE SOCKS'], shelf: G.TOYS, side: G.CLOTH, top: 'packs', hang: 'packs' },
  beads: { kind: 'handicraft', say: ['BEADS & SEQUINS', 'PRAYER BEADS'], shelf: G.SMALL, side: G.JEWEL, top: 'cards', hang: 'beads', glass: true },
  house: { kind: 'household', say: ['HOUSEHOLD GOODS', 'DISHES & THERMOS'], shelf: G.CHINA, side: G.CHINA, top: 'pots' },
};
