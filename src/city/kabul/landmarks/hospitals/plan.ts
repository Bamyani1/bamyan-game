/**
 * Hospitals of Kabul on the kit of the campus. Table: tools/geo/cities/kabul_blocks/hospitals.json.
 * Measured: outlines (open map), floors (shadows of 16 December 2022, good to about one floor), roofs and their colours, trees and lawns (the same picture).
 * From photos: Jamhuriat's four-floor wing (ariananews.af, October 2023: brick-red bands, grey piers, leaning attic, tower, lawn behind iron);
 * Daud Khan's front (chinadailyhk.com/article/605141, February 2025: stone ground floor, galleries behind upright fins; that the photo shows this house is read from its shape);
 * Emergency's red and white walls with the name (en.emergency.it, page of the Kabul centre).
 * Jamhuriat has ten floors and about 30 m by its shadow: nine above ground is a guess, and its tall wing wears the front of the low one.
 * Guesses: all other fronts and colours, where most gates stand, ambulances, who waits and how many. Antani Hospital is missing: its house is not known.
 * Shut, without guards and without signs of any force.
 */
import { handsOf, yardsOf, type Site } from '../campus/site';
import SITE from './site.json';
export const SITES = SITE as unknown as Record<string, Site>;
export const HANDS = handsOf('hospitals', SITES);
export const GROUNDS = yardsOf(SITES);
