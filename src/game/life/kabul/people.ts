/** People to meet, one or two in a quarter. Each knows the streets round him, answers what he is asked, and puts the place he speaks of on the map. */
import type { NpcModel } from '../../../core/types';
import type { Person } from '../../../actors/person';
import { Act, type Info } from '../act';
import type { Life } from '../index';
interface Ask {
  q: string;
  a: string;
  /** the thing to do that he means: it gets the marker */ to?: string;
}
interface One {
  id: string;
  who: string;
  title: string;
  note: string;
  model: NpcModel;
  look?: number;
  x: number;
  z: number;
  road?: number;
  /** the first time, and afterwards */ hello: [string, string];
  asks: Ask[];
}
const LIST: One[] = [
  {
    id: 'meet_kote',
    who: 'Nabi, a driver',
    title: 'Nabi at Kote Sangi',
    note: 'A driver who waits for passengers. He knows the west of the city.',
    model: 'man_a',
    look: 2,
    x: -1290,
    z: 1195,
    hello: ['Salaam! Fresh from the road? Everybody from the west gets out at Kote Sangi.', 'Ah, you again. Still on foot?'],
    asks: [
      { q: 'Where can I eat?', a: 'The bolani cook, across the square. Follow the smell of hot oil.', to: 'bolani_kote' },
      { q: 'I need money', a: 'The baker always needs hands. He pays for every loaf that comes out golden.', to: 'bakery_kote' },
      { q: 'And at night?', a: 'There are rooms down the road to the south. Cheap ones.', to: 'room_kote' },
    ],
  },
  {
    id: 'meet_surkh',
    who: 'Mariam, a student',
    title: 'Mariam in Pul-e Surkh',
    note: 'She studies near by and spends her money on books.',
    model: 'woman_b',
    look: 1,
    x: 1138,
    z: 2202,
    hello: ['Salaam. You look lost. Pul-e Surkh is a good place for that.', 'Salaam! I finished that book. Now I need another.'],
    asks: [
      { q: 'What is this quarter?', a: 'Students, cafes and bookshops. People sit over one glass of tea for three hours and call it work.' },
      { q: 'Where do you drink tea?', a: 'Up the street, on the wooden seat. He never asks when you will leave.', to: 'tea_surkh' },
    ],
  },
  {
    id: 'meet_mandawi',
    who: 'Ghafar, a porter',
    title: 'Ghafar in Mandawi',
    note: 'He has carried loads through the market for thirty years.',
    model: 'elder_man',
    look: 3,
    x: 4202,
    z: 925,
    road: 3,
    hello: ['Mind your back! In Mandawi whoever stands still gets carried along.', 'My young friend! Still no donkey cart? Good, more work for me.'],
    asks: [
      { q: 'What do they sell here?', a: 'Everything. One lane for tea, one for cloth, one for pots. Whoever wants it cheap comes here.' },
      { q: 'I am hungry', a: 'Fruit, at the end of the lane. Ask for less, he expects it.', to: 'fruit_mandawi' },
      { q: 'Where can I sleep?', a: 'By the river, the rooms are full of traders. Tell the keeper to give you one at the back.', to: 'room_river' },
    ],
  },
  {
    id: 'meet_maiwand',
    who: 'Yusuf, who sells cloth',
    title: 'Yusuf on Jada-e Maiwand',
    note: 'His father had the same shop on the same street.',
    model: 'man_c',
    look: 1,
    x: 4300,
    z: 1130,
    hello: ['Come, look. Looking costs nothing. My father said that here, and his father too.', 'Welcome back! You still owe me a look at the blue one.'],
    asks: [
      { q: 'How is the street?', a: 'Loud. When I was small it was all rubble. Loud is better.' },
      { q: 'Where is there tea?', a: 'The old man with the samovar, on this street. I send all my customers to him.', to: 'tea_maiwand' },
    ],
  },
  {
    id: 'meet_murad',
    who: 'Ustad Karim, a woodcarver',
    title: 'Ustad Karim in Murad Khani',
    note: 'He carves windows for the old houses by the river.',
    model: 'elder_man',
    look: 1,
    x: 4687,
    z: 488,
    hello: ['You see these old houses? We dug them out of the rubbish, carried it away and mended the wood.', 'Good that you are back. My eyes get worse, tell me if that line is straight.'],
    asks: [
      { q: 'How long does a window take?', a: 'Three months, if nobody asks me questions.' },
      { q: 'Where do you buy your fruit?', a: 'Over the river, in Mandawi. My knees complain, but not about the price.', to: 'fruit_mandawi' },
    ],
  },
  {
    id: 'meet_chicken',
    who: 'Haji Latif, who sells old things',
    title: 'Haji Latif on Chicken Street',
    note: 'Carpets, lapis and a story for every pot.',
    model: 'man_b',
    look: 3,
    x: 3469,
    z: -265,
    hello: ['Carpets, lapis, old pots! No chickens, no. Not for fifty years.', 'My friend! For you the pot is still two hundred years old.'],
    asks: [
      { q: 'Is that pot really old?', a: 'It is as old as the customer wants it to be.' },
      { q: 'I need work', a: 'The baker in Shahr-e Naw lost his helper last week. Go and ask him.', to: 'bakery_naw' },
    ],
  },
  {
    id: 'meet_naw',
    who: 'Zarmina, who paints',
    title: 'Zarmina in Shahr-e Naw',
    note: 'She draws the people who go by.',
    model: 'woman_c',
    look: 2,
    x: 3330,
    z: -1035,
    hello: ['Stay like that. A moment more. Thank you, now you are in my book.', 'I have drawn you again from memory. The nose was wrong.'],
    asks: [
      { q: 'Why here?', a: 'Everybody comes to Shahr-e Naw once a day to be seen. I only have to sit.' },
      { q: 'Where can I sit down?', a: 'There is tea by the park. Take the side that looks at the trees.', to: 'tea_naw' },
      { q: 'Is there a room?', a: 'Plenty, and none of them cheap. This is the new town.', to: 'room_naw' },
    ],
  },
];
class Meeting extends Act {
  info: Info;
  r = 2.3;
  room: [number, number] = [1.5, 0.7];
  private one: Person | null = null;
  private sel = 0;
  constructor(
    L: Life,
    private p: One,
  ) {
    super(L);
    this.info = { id: p.id, title: p.title, icon: 'talk', note: [p.note], hours: [8, 19] };
  }
  find() {
    return this.L.stand(this.p.id, this.p.x, this.p.z, true, this.p.road);
  }
  label(): [string] {
    return [`Talk to ${this.p.who.split(',')[0]}`];
  }
  build() {
    const n = (this.one = this.person(this.p.model, this.p.who, 0, 1.35, Math.PI, undefined, this.p.look));
    n.brain = () => {
      n.ts = 0;
    };
  }
  private says(t: string) {
    this.g.ui.hush();
    void this.one?.rig?.play('talk_b', { upper: true, loop: false, to: 1.8, fade: 0.25 });
    void this.g.ui.say(this.p.who, [t]);
  }
  begin() {
    this.sel = 0;
    const had = this.L.log[this.p.id]?.n ?? 0;
    this.look(
      [
        [0.75, 1.72, -1.05],
        [-0.75, 1.72, -1.05],
      ],
      [0, 1.42, 1.35],
      44,
    );
    this.says(this.p.hello[had ? 1 : 0]);
    this.L.done(this.p.id);
    if (!had) this.L.friend(this.p.who.split(',')[0]);
  }
  tick() {
    const i = this.g.input,
      l = this.p.asks;
    if (i.pressed('KeyS') || i.pressed('ArrowDown')) this.sel = (this.sel + 1) % l.length;
    if (i.pressed('KeyW') || i.pressed('ArrowUp')) this.sel = (this.sel + l.length - 1) % l.length;
    if (i.pressed('KeyE')) {
      const q = l[this.sel],
        to = q.to && this.L.acts.find((a) => a.info.id === q.to);
      this.says(q.a);
      if (to) {
        this.L.ui.setWaypoint(to.spot.x, to.spot.z);
        this.g.ui.toast([to.info.title], ['Marked on your map.']);
      }
    }
    this.L.ui.panel({
      title: [this.p.who],
      rows: l.map((q) => ({ t: q.q, r: '' })),
      sel: this.sel,
      main: ['E', ['Ask']],
      keys: [
        ['W S', ['Choose']],
        ['X', ['Leave']],
      ],
    });
  }
  hide() {
    this.one = null;
    super.hide();
  }
}
export const people = (L: Life): Act[] => LIST.map((p) => new Meeting(L, p));
