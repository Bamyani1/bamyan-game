/** First thing the browser runs: small, so that the menu or the loading screen is there while the game itself is still on its way. */
import { ahead, tidy } from './core/get';
import { ONLY } from './core/edition';
import { drained, stands } from './core/later';
import { front, lastRow, lastTown, menuFirst } from './ui/front';
import { handheld, loom, old, stuck } from './ui/loom';
import { soundCard } from './audio/card';
/** Fingers alone: neither a mouse nor a touchpad. A laptop with a touch screen has both. Phones also say what they are, some of them report a mouse that is only a pen. */
const has = (q: string) => matchMedia(q).matches,
  fingers = (has('(any-pointer: coarse)') && !has('(any-pointer: fine)') && !has('(any-hover: hover)')) || /Android|iPhone|iPod/.test(navigator.userAgent),
  go = () => {
    const q = new URLSearchParams(location.search),
      menu = menuFirst(q);
    /* an address without a city, after free play: the city of that free play. The game reads it from the address. After a story it is Bamyan, where the stories are. The version of one city opens that city whatever the address says */ if (menu && (ONLY ? q.get('city') !== ONLY : !q.get('city') && lastRow() === 'play')) {
      const t = ONLY ?? lastTown();
      if (t && t !== 'bamyan') {
        const u = new URL(location.href);
        u.searchParams.set('city', t);
        history.replaceState(null, '', u.href);
      }
    }
    const city = new URLSearchParams(location.search).get('city') ?? 'bamyan';
    loom(menu);
    if (menu) front(city);
    /* a page that shows only a part of the game would fetch the rest for nothing */ if (!q.has('only') && !q.has('off') && q.get('ahead') !== '0') early(city);
    void drained.then(() => {
      (window as unknown as { __drained: boolean }).__drained = true;
      void tidy();
    });
    import('./main').catch((e) => stuck(e));
    try {
      /* after the game is asked for and before the menu is drawn: nothing moves yet that could halt */ soundCard();
    } catch {
      /* the mixer asks again and says what is wrong */
    }
  };
/** The line works from the first moment: what this city is going to ask for, in the order of the game, is written into the page by the build (tools/pack/first.json). After the title, what the first minutes bring. */
function early(city: string) {
  let l: { stand: Record<string, string>; play: Record<string, string> } | undefined;
  try {
    l = JSON.parse(document.getElementById('first')?.textContent ?? '{}')[city];
  } catch {
    /* no list: every part fetches for itself, as with npm run dev */
  }
  if (!l) return;
  /* each name with the mark of its content, for what core/get.ts keeps */ ahead(Object.keys(l.stand));
  void stands.then(() => {
    ahead(Object.keys(l.play), 2, 32);
    void drained.then(() => ahead([]));
  });
}
/* what the build has packed is opened by the browser itself */ if (typeof DecompressionStream === 'undefined') old();
else if (fingers) handheld(go);
else go();
