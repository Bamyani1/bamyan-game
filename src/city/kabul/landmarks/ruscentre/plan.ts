/**
 * The Russian culture centre on Darulaman Road and the flats round it. Outlines: OpenStreetMap; roofs, hoods, courts and paths off the satellite picture of 16 December 2022.
 * Its roofs are bright green sheet: saddle roofs over two cross wings, in between lower roofs with rows of small steep gables. Heights from shadows: about 13 m to the ridges, 32 m for the flats (10 floors; the map had 10 m).
 * A news photo from the years it was built (rferl.org, looked at only) shows a bare concrete wall along the road with a bent green screen on white ribs.
 * Guesses: windows and doors, everything of the flats below their roofs, the gate, the sign.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { Yard } from '../../../../world/valley/yard';
import type { P } from '../../../brick/mesh';
import { Frame, pairs, way } from '../kit';
export const MID: P = [1800, 1575],
  GROUND = 16.3,
  /** u to the south-east, v to the south-west along the house */ HOUSE = new Frame([1800, 1605], 0.546);
export const FLATS: P[] = pairs([1873.7, 1558.8, 1898.2, 1560.2, 1901.4, 1504.8, 1725.4, 1492.8, 1683.6, 1566.9, 1705, 1578.9, 1739.2, 1518.2, 1875.5, 1527.5]),
  VILLA = new Frame([1731, 1614.3], 0.546),
  GREY: P[] = pairs([1761, 1606, 1775.5, 1613.2, 1764, 1641, 1751, 1634]),
  SHED: P[] = pairs([1762.6, 1517.7, 1794, 1520, 1827.7, 1536.3, 1824, 1545, 1790.5, 1531, 1762.6, 1529.3]),
  PITCH = new Frame([1762.5, 1553], 0.546),
  WALL: P[] = pairs([1869, 1577.5, 1861, 1591.5, 1856.5, 1599.5, 1825, 1667.5, 1797, 1648.5]);
const flat = (l: P[]) => l.flat(),
  H = HOUSE;
export const HANDS: ByHand[] = [
  { id: 'russian centre', p: flat([H.p(-17.4, -44.6), H.p(23.9, -44.6), H.p(23.9, 20), H.p(9.6, 20), H.p(9.6, 51.1), H.p(-13.2, 51.1), H.p(-13.2, 19), H.p(-17.4, 19), H.p(-17.4, -1.1), H.p(-13.2, -1.1), H.p(-13.2, -25.2), H.p(-17.4, -25.2)]) },
  { id: 'russian villa', p: flat(VILLA.box(-12.5, 12.5, -8.5, 8.5)) },
  { id: 'russian grey', p: flat(GREY) },
  { id: 'russian shed', p: flat(SHED), walk: true },
  { id: 'russian pitch', p: flat(PITCH.box(-8.5, 8.5, -15, 15)), walk: true, level: 17.1, soft: 3 },
  { id: 'russian flats', p: flat(FLATS) },
  ...WALL.slice(1).flatMap((b, i) => (i === 1 ? [] : [{ id: `russian wall ${i}`, p: way(...WALL[i], ...b, 1.2) }])),
];
const chance = (i: number, k: number) => Math.abs(Math.sin(i * 12.9 + k * 78.2) * 43758.5) % 1;
const TREES: [number, number, number, number][] = [
  ...Array.from({ length: 11 }, (_, i): [number, number, number, number] => [1859 - i * 3.6 - chance(i, 1) * 4, 1601 + i * 6.3, i % 3 ? 1 : 0, 0.5 + chance(i, 2) * 0.4]),
  [1739, 1533, 1, 0.9], [1727, 1540, 1, 0.8], [1742, 1560, 1, 1], [1711, 1583, 1, 0.9], [1793, 1541, 0, 0.7], [1781, 1572, 0, 0.7], [1786, 1560, 0, 0.6], [1718, 1600, 1, 0.8],
]; // prettier-ignore
export const GROUNDS: Yard[] = [
  {
    p: [1745, 1524, 1794, 1533, 1828, 1548, 1866, 1578, 1824.5, 1665.5, 1797, 1647.5, 1746, 1634, 1712, 1612, 1709, 1582],
    roads: 'gone',
    lawn: 'worn',
    lay: [way(1786, 1537, 1830, 1556, 7), way(1829, 1553, 1853, 1578, 7), way(1852, 1575, 1821, 1628, 7), way(1822, 1625, 1799, 1643, 7), way(1795, 1538, 1766, 1592, 7), way(1770, 1588, 1745, 1592, 6), way(1745, 1592, 1716, 1590, 6), way(1850, 1584, 1868, 1588, 6)].map((p) => ({ s: 'slab' as const, p })),
    trees: TREES.flatMap(([x, z, k, s]) => [x, z < 1600 && x < 1800 ? 17.1 : 15.9, z, k, s]),
  },
];
