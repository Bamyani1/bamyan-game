/** First thing the browser runs: small, so that the loading screen is there while the game itself is still on its way. */
import { handheld, loom, old, stuck } from './ui/loom';
/** Fingers alone: neither a mouse nor a touchpad. A laptop with a touch screen has both. Phones also say what they are, some of them report a mouse that is only a pen. */
const has = (q: string) => matchMedia(q).matches,
  fingers = (has('(any-pointer: coarse)') && !has('(any-pointer: fine)') && !has('(any-hover: hover)')) || /Android|iPhone|iPod/.test(navigator.userAgent),
  go = () => {
    loom();
    import('./main').catch((e) => stuck(e));
  };
/* what the build has packed is opened by the browser itself */ if (typeof DecompressionStream === 'undefined') old();
else if (fingers) handheld(go);
else go();
