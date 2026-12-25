import type { Pair } from '../../../core/read';
/** All that is shown for shade, wind and the Teacher, and in their trial in Bamyan's bazaar. English and Dari say the same. */
export const SIGN = { wind: ['Wind', 'باد'], still: ['Still', 'آرام'], sun: ['Sun', 'آفتاب'], shade: ['Shade', 'سایه'] } satisfies Record<string, Pair>;
/** After every hit, one plain sentence that says why. */
export const WHY: Pair = ['You stood in the sun, and the wind was still.', 'در آفتاب ایستاده بودی، و باد آرام بود.'];
export const WARNED: Pair = ['That was his warning. The next one counts.', 'این اخطار او بود. بعدی حساب است.'];
export const KETTLE: Pair = ['He shot the kettle. He has the sun behind him.', 'چایجوش را زد. او طرف آفتاب خوابیده.'];
export const TRIAL = {
  title: 'Shade and Wind',
  dari: 'سایه و باد',
  sub: ['Nine in the morning, the bazaar. Cross from the tea house to the bakery.', 'نُه بجه صبح، بازار. از چایخانه تا نانوایی برو.'] as Pair,
  why: [
    'A man with a long rifle is on a roof, with the sun behind him. He shoots only when the wind is still, and only at people in the sun.',
    'یک مرد با تفنگ دراز سر یک بام طرف آفتاب خوابیده. او فقط وقتی فیر می‌کند که باد آرام است، و فقط بالای کسی که در آفتاب ایستاده.',
  ] as Pair,
  goal: ['Reach the bakery', 'خود را به نانوایی برسان'] as Pair,
  how: ['Walk while the cloth is flying. Stand in the shade when it hangs still.', 'تا تکه‌ها در باد است برو. وقتی آویزان شد در سایه ایستاد شو.'] as Pair,
  back: ['You are back in the shade.', 'پس در سایه استی.'] as Pair,
  done: ['You crossed the street', 'از کوچه تیر شدی'] as Pair,
  facts: {
    time: ['Time', 'وقت'],
    warned: ['Warnings', 'اخطارها'],
    hit: ['Times hit', 'بار که خوردی'],
    shots: ['Shots he fired', 'فیرهای او'],
  } satisfies Record<string, Pair>,
};
