import type { Pair } from '../../../../core/read';
/** What stands on the screen over the whole morning. The goals of each scene stand in the words file of its maker, everything spoken in lines.ts. */
export const PURPOSE: Pair = ['Find Gorgak'],
  /** once they are together */ HOME: Pair = ['Get Gorgak off the hill'];
export const MISSION: { title: string; dari: string; sub: Pair; why: Pair } = {
  title: 'Bread for a Wolf',
  dari: 'نان برای یک گرگ',
  sub: ['Gorgak the wolf is alive. Find him.', 'گرگک زنده است. پیش از شکارچی‌ها پیدایش کن.'],
  why: [
    'The next morning, at first light. Your wolf Gorgak ran after their truck the night they took Farhad and has not come home. High above the valley a shepherd is missing bread, but no sheep. Find Gorgak.',
  ],
};
export const HINT: Pair = ['A shepherd is missing bread, but no sheep. Look for Gorgak on the hill in the west, while the fog lasts.'];
/** The time was over. */
export const SUN: [why: Pair, tip: Pair] = [['The sun has eaten the fog.'], ['The longer you wait, the further they see. Go on while the fog is thick.']];
/** He has fired while nobody should know of him. */
export const SHOT: [why: Pair, tip: Pair] = [['The shot was heard on the whole hill.'], ["Leave the gun on your back. In the fog they can't see you."]];
export const KEYS = {
  use: 'Talk, take, send Gorgak',
  low: 'Crouch: they see you later',
};
