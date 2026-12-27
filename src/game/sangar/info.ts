import type { Object3D } from 'three';
import type { Mission, Run } from '../run';
import type { Words } from '../../core/read';
import type { Wear } from '../../actors/outfits';
/** The cities of the story, and their names. */
export const CITIES = { bamyan: ['Bamyan', 'بامیان'], mazar: ['Mazar-e Sharif', 'مزار شریف'], herat: ['Herat', 'هرات'], kabul: ['Kabul', 'کابل'] } as const;
export type City = keyof typeof CITIES;
export const HEROES = ['jan', 'latif', 'roya', 'ali'] as const;
export type HeroId = (typeof HEROES)[number];
export type Mate = 'away' | 'with' | 'captive';
export type Town = 'occupied' | 'free' | 'retaken';
/** A row of the key help: the keys, what they do, and the same on a controller. */
export type Row = [keys: string[], what: string, pad?: string[]];
/** What a passed mission changes in the country. What is not named stays as it is. */
export interface Change {
  team?: Partial<Record<HeroId, Mate>>;
  wolf?: 'with' | 'away';
  city?: City;
  towns?: Partial<Record<City, Town>>;
  /** numbers that a later mission asks for, such as { trucks: 2 } that got away. Less is better: played again, a mission can make its number smaller, never bigger */ past?: Record<
    string,
    number
  >;
}
/** What a mission of Sangar says about itself besides its steps. How to write one: missions/README.md. */
export interface TaleInfo {
  tale: 'sangar';
  /** where it plays */ city: City;
  /** its number in the story */ order: number;
  /** ids of missions that must be passed first. One that this build does not have counts as passed. */ needs: string[];
  /** one line under its title in the menu */ hint: Words;
  /** its part of the key help */ keys: Row[];
  /** who may lead it */ heroes: HeroId[];
  /** who leads it the first time through the story; without it Jan Mohsen */ first?: HeroId;
  /** things it shows for the first time in play, drawn once while the game loads */ warm(): Object3D[] | Promise<Object3D[]>;
  /** clothes that Jan Mohsen keeps on from its end */ wears: Partial<Wear>;
  /** what passing it changes; a function when that depends on how it went */ brings: Change | ((m: Run) => Change);
}
export type TaleMission = Mission & Pick<TaleInfo, 'tale' | 'city' | 'order' | 'needs' | 'hint' | 'heroes'>;
