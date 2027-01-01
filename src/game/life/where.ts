/** Which city has which things to do. Something for one city alone is one file, and one line in that city's list; a city that is not named here has no free life yet, only people on its streets. */
import type { CityId } from '../../city';
import type { Act } from './act';
import { bamyan } from './bamyan';
import type { Life } from './index';
import { kabul } from './kabul';
export const LISTS: Partial<Record<CityId, (L: Life) => Act[]>> = { bamyan, kabul };
