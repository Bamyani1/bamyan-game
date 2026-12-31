/** First thing the browser runs: small, so that the menu or the loading screen is there while the game itself is still on its way. */
import { front, lastRow, lastTown, menuFirst } from './ui/front';
import { handheld, loom, old, stuck } from './ui/loom';
/** Fingers alone: neither a mouse nor a touchpad. A laptop with a touch screen has both. Phones also say what they are, some of them report a mouse that is only a pen. */
const has = (q: string) => matchMedia(q).matches,
  fingers = (has('(any-pointer: coarse)') && !has('(any-pointer: fine)') && !has('(any-hover: hover)')) || /Android|iPhone|iPod/.test(navigator.userAgent),
  go = () => {
    const q = new URLSearchParams(location.search),
      menu = menuFirst(q);
    /* an address without a city, after free play: the city of that free play. The game reads it from the address. After a story it is Bamyan, where the stories are */ if (menu && !q.get('city') && lastRow() === 'play') {
      const t = lastTown();
      if (t && t !== 'bamyan') {
        const u = new URL(location.href);
        u.searchParams.set('city', t);
        history.replaceState(null, '', u.href);
      }
    }
    loom(menu);
    if (menu) front(new URLSearchParams(location.search).get('city') ?? 'bamyan');
    import('./main').catch((e) => stuck(e));
  };
/* what the build has packed is opened by the browser itself */ if (typeof DecompressionStream === 'undefined') old();
else if (fingers) handheld(go);
else go();
