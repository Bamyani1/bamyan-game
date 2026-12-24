/** First thing the browser runs: small, so that the loading screen is there while the game itself is still on its way. */
import { loom, stuck } from './ui/loom';
loom();
import('./main').catch((e) => stuck(e));
