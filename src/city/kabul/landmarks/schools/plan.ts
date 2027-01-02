/**
 * Schools of Kabul on the kit of the campus. Table: tools/geo/cities/kabul_blocks/schools.json. Outlines: OpenStreetMap (ODbL).
 * Habibia: floors from the open map; roofs, yard, pitches, second house and the line of the fence from the satellite picture of 16 December 2022
 * (Satellogic EarthView, 1 m, CC BY 4.0). Guesses: windows, colours of the walls, doors, fence and gate.
 * Ghazi: rebuilt in 2011. Three floors, olive and white walls, glass over all floors, steel grilles and the deep shades at the south end after two
 * photos of April 2011 (Commons, "Ghazi High School.jpg" and "-2.jpg", looked at only); height checked against its shadow (23 m: 12 m high). Roof
 * sheets, the white sheds and small houses, paved squares, bare playing field and the gate's place: the satellite picture. Guesses: the north and east
 * sides, the low house in the east, the yard wall, leaves and board of the gate, goals and hoops. The wall stands behind the lane of the open map.
 */
import { handsOf, yardsOf, type Site } from '../campus/site';
import SITE from './site.json';
export const SITES = SITE as unknown as Record<string, Site>;
export const HANDS = handsOf('schools', SITES);
export const GROUNDS = yardsOf(SITES);
