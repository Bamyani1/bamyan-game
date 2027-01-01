let card: AudioContext | null = null;
/** The sound card, opened once. start.ts opens it before the menu is drawn: the first opening holds the page for 0.1 to 0.2 s, and in the mixer that was a halt in the menu a second later. */
export const soundCard = () =>
  /* On Windows the smallest buffer, 10 ms, runs dry while the game draws: heard as crackling. 60 ms are still too short to hear a shot come late. */ (card ??= new AudioContext({
    latencyHint: /Windows/.test(navigator.userAgent) ? 0.06 : 'interactive',
    sampleRate: 44100,
  }));
