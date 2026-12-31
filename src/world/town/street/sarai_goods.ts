/** What the stalls of a roofed market sell, as seen in videos of Mandawi; the goods themselves are in sarai_ware.ts, under the same names. kind: key of KINDS; shelf: picture that stands for the stall from far away; hang: it hangs goods in the opening; glass: the counter is a glass case. */
import { G } from '../rooms/atlas';
export interface Look {
  kind: string;
  say: string[];
  shelf: number;
  hang?: boolean;
  glass?: boolean;
}
export const LOOKS: Record<string, Look> = {
  trims: { kind: 'tailor', say: ['LACE & BRAID', 'GOLD THREAD', 'EMBROIDERY', 'BUTTONS & LACE'], shelf: G.CLOTH, hang: true },
  jewel: { kind: 'jewel', say: ['JEWELLERY', 'BRIDAL JEWELLERY', 'GOLD & SILVER'], shelf: G.JEWEL, glass: true },
  cloth: { kind: 'cloth', say: ['FABRICS', 'WHOLESALE CLOTH', 'SHAWLS', 'CLOTH HOUSE'], shelf: G.CLOTH, hang: true },
  hats: { kind: 'cloth', say: ['HATS & CAPS', 'WAISTCOATS & CAPS'], shelf: G.CLOTH },
  yarn: { kind: 'cloth', say: ['WOOL & YARN', 'KNITTING WOOL'], shelf: G.CLOTH },
  cosmetics: { kind: 'cosmetics', say: ['COSMETICS', 'PERFUME & COSMETICS', 'HENNA & CREAMS'], shelf: G.MEDS, glass: true },
  tools: { kind: 'hardware', say: ['LOCKS & TOOLS', 'HARDWARE'], shelf: G.TOOLS, hang: true },
  socks: { kind: 'cloth', say: ['SOCKS & VESTS', 'WHOLESALE SOCKS'], shelf: G.CLOTH, hang: true },
  beads: { kind: 'handicraft', say: ['BEADS & SEQUINS', 'PRAYER BEADS'], shelf: G.SMALL, hang: true, glass: true },
  house: { kind: 'household', say: ['HOUSEHOLD GOODS', 'DISHES & THERMOS'], shelf: G.CHINA },
};
