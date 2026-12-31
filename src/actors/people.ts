import type { NpcModel } from '../core/types';
import type { Look, Role } from './cast';
import type { Thing } from './things';
/** How somebody stands and walks, where it differs from the people of the street. `hands`: 0 loose, 1 behind the back, 2 folded in front, 3 on the hips, 4 arms folded, 5 thumbs in the waistcoat. */
export interface How {
  walk?: string;
  idle?: string;
  swing?: number;
  stoop?: number;
  hands?: 0 | 1 | 2 | 3 | 4 | 5;
  pace?: number;
}
export interface Being extends Role {
  name: string;
  how?: How;
  /** what he is known by, in the hand or on him */ has?: Thing[];
}
const be = (look: number, model: NpcModel, name: string, is: Look, how?: How, has?: Thing[]): Being => ({ model, look, name, is, how, has });
/** What the Dark Army hands out: a soot-dark coat, and ink-violet cloth. Where a man wears the ink tells his rank. Nobody else wears it. */
export const SOOT = 0x33322e,
  INK = 0x4a3090,
  INK_PALE = 0x30265a;
/** the same ink on the shawl, whose cloth is dark by itself */ const INK_WOOL = 0x7850e6;
const old: How = { walk: 'walk_old', swing: 0.7 },
  calm: How = { idle: 'idle_b', hands: 1, swing: 0.7 },
  lady: How = { idle: 'idle_f', hands: 2 };

/** The people of Bamyan in Sangar, each the same in every mission: `put(m, 'haji', at)`. Who they are: characters.md in the project's plan. */
export const FOLK = {
  /** keeps the tea house: the Kaka of the old missions, as he is */
  kaka: be(0, 'elder_man', 'Kaka Rahim', { m: 'elder_man+friends/c_plain_kaka', age: 0.8 }),
  /** 71, the neighbour under the beam: tall and bony, a faded green chapan */
  haji: be(
    66,
    'elder_man',
    'Haji Murad',
    { m: 'h_old+c_chapan', shirt: 0xf2ece0, legs: 0xf2ece0, over: 0x7a9070, hat: 0xf4efe4, age: 1, dust: 0.3, build: [1.05, 0.93] },
    { ...old, stoop: 0.05, hands: 1 },
  ),
  /** 55, small and wiry, dark from the wind, a heavy brown coat */
  herder: be(
    67,
    'man_c',
    'The shepherd',
    { m: 'h_wool+c_coat', skin: 0xdcc4a8, shirt: 0x6e6a5e, legs: 0x6e6a5e, over: 0x5a4632, stubble: 0.9, age: 0.85, dust: 0.75, build: [0.94, 1] },
    { walk: 'walk_b', idle: 'idle_look', stoop: 0.07, swing: 0.75, hands: 5 },
  ),
  /** 48, headmistress: upright, dark blue-grey dress, a large cream scarf */
  parwin: be(
    68,
    'woman_a',
    'Ustad Parwin',
    { m: 'w_firm+c_dress2', shirt: 0x4c566c, legs: 0x3a3c44, wrap: 0xece2cc, age: 0.6, dust: 0.2, build: [1.03, 0.96] },
    lady,
    ['book'],
  ),
  /** 45, the doctor: bare head going grey, a grey jacket over a white shirt */
  sohrab: be(
    69,
    'man_b',
    'Doctor Tariq',
    { m: 'h_curly+c_coat~', shirt: 0xf4f2ec, legs: 0x33343a, over: 0x74767a, stubble: 0.3, age: 0.6, dust: 0.25, build: [1, 0.98] },
    { walk: 'walk_fast', swing: 0.8 },
    ['case'],
  ),
  /** 72, rang the school bell: small and bent, a grey coat too big for him */
  habib: be(
    70,
    'elder_man',
    'Baba Habib',
    { m: 'h_thin+c_coat', shirt: 0xd6cfc0, legs: 0xd6cfc0, over: 0x62646a, hat: 0x9a9ea4, age: 0.75, build: [0.9, 0.97] },
    { ...old, stoop: 0.22, hands: 1 },
  ),
  /** 36, keeps the flour book: strong, a madder-red dress, the scarf tied back */
  marzia: be(
    71,
    'woman_b',
    'Marzia',
    { m: 'woman_b+c_dress', pattern: 1, shirt: 0xb03a48, legs: 0xf0e8dc, wrap: 0x3f5a48, age: 0.35, dust: 0.4, build: [1, 1.05] },
    { idle: 'idle_f2', hands: 4 },
  ),
  /** 41, forced to drive their trucks: heavy, a dark blue work jacket and jeans */
  sabur: be(
    72,
    'man_b',
    'Sabur',
    { m: 'h_jaw+c_coat~', shirt: 0x5c666e, legs: 0x46587a, over: 0x2c3a52, hat: 0x6d6f74, stubble: 0.7, age: 0.4, dust: 0.3, build: [1, 1.1] },
    { idle: 'idle_wait', stoop: 0.08, swing: 0.8, hands: 3 },
  ),
  /** 58, the neighbour who digs: stout, a brown dress with earth on it */
  hawa: be(
    73,
    'woman_a',
    'Bibi Hawa',
    { m: 'woman_a+c_dress2', shirt: 0x8a5a44, legs: 0x8a8378, wrap: 0xdccca4, age: 0.9, dust: 0.7, build: [0.96, 1.12] },
    { idle: 'idle_f2', hands: 2 },
  ),
  /** 30, lean, walks ahead and says little */
  nabi: be(
    74,
    'man_a',
    'Nabi',
    { m: 'h_wool+c_coat', shirt: 0x7c735c, legs: 0x7c735c, over: 0x4e5a3e, stubble: 0.5, age: 0.2, build: [1.04, 0.94] },
    { walk: 'walk_fast', idle: 'idle_wait' },
  ),
  /** 44, the minibus driver: loud and friendly, a brown waistcoat and a shawl */
  daud: be(
    75,
    'man_c',
    'Daud',
    { m: 'man_c', over: 0xa08468, wrap: 0xb0b4b8, hat: 0xc0b8a8, stubble: 0.8, age: 0.45, build: [1, 1.07] },
    { idle: 'idle_c', hands: 5 },
  ),
  /** 33, the nurse: slim and quick, grey-green with a white scarf */
  sima: be(
    76,
    'woman_c',
    'Sima',
    { m: 'w_young+c_dress2', shirt: 0x6a8478, legs: 0x4a4c50, wrap: 0xf4f2ec, age: 0.3, dust: 0.15, build: [1, 0.95] },
    { walk: 'walk_f', idle: 'idle_f', hands: 2 },
  ),
  /** 50, the tailor: narrow, neat, a pale blue shirt under a dark waistcoat */
  anwar: be(
    77,
    'man_b',
    'Anwar',
    { m: 'h_old+elder_man', shirt: 0xc4d0dc, legs: 0xc4d0dc, over: 0x5a5a62, hat: 0xf0ece0, age: 0.6, dust: 0.1, build: [0.98, 0.93] },
    { idle: 'idle_b', hands: 5 },
  ),
  /** 57, his brother, the tired father: grey, thin and bent, an old dark coat */
  musa: be(
    78,
    'elder_man',
    'Musa',
    { m: 'h_turban+c_coat', skin: 0xeadcc8, shirt: 0x8a8478, legs: 0x8a8478, over: 0x3d3f44, hat: 0x777a80, stubble: 0.9, age: 0.8, build: [0.99, 0.92] },
    { walk: 'walk_old', idle: 'idle_wait', stoop: 0.18, swing: 0.6, hands: 1 },
  ),
  /** 52, the tinsmith: dark hands, a shirt grey with soot */
  sattar: be(
    79,
    'man_c',
    'Sattar',
    { m: 'h_dark+c_plain', shirt: 0x6a6a68, legs: 0x6a6a68, hat: 0xb0a898, stubble: 0.8, age: 0.6, dust: 0.6, build: [0.98, 1.02] },
    { hands: 4 },
  ),
  /** his cellar is wet, and he is cheerful about it */
  yusuf: be(
    80,
    'man_c',
    'Yusuf',
    { m: 'man_a+c_plain', shirt: 0x9fb0bc, legs: 0x9fb0bc, hat: 0xb8a88c, knit: 0x4d6a4a, stubble: 0.4, age: 0.3, dust: 0.5, build: [1.01, 1] },
    { hands: 3 },
  ),
  baker: be(
    81,
    'man_c',
    'The baker',
    { m: 'man_b+c_plain', shirt: 0xe6dfd0, legs: 0xe6dfd0, hat: 0xf2ece0, age: 0.4, dust: 0.1, build: [0.99, 1.08] },
    { hands: 4 },
  ),
  driver: be(
    82,
    'man_c',
    'The driver',
    { m: 'h_curly+c_plain~', shirt: 0x55524c, legs: 0x2c3648, knit: 0x5a5a60, stubble: 0.6, age: 0.3, build: [1.02, 1] },
    { idle: 'idle_wait' },
  ),
  /** 50, weighs every sack for the army: thin, buttoned up, never looks at a face */
  taxman: be(
    83,
    'man_b',
    'The taxman',
    { m: 'h_goatee+c_coat', shirt: 0xe0dcd0, legs: 0x4a4b50, over: SOOT, hat: INK_PALE, age: 0.65, dust: 0.05, build: [1, 0.88] },
    calm,
  ),
  /** the people of the minibus: 68, 27, 40 and 70 */
  farmer: be(
    84,
    'elder_man',
    'The old farmer',
    { m: 'h_turban+c_chapan', shirt: 0xe0d8c8, legs: 0xe0d8c8, over: 0x7a5a48, hat: 0xe8e0d0, stubble: 0.7, age: 1, dust: 0.6, build: [0.97, 0.98] },
    { ...old, hands: 1 },
  ),
  teacher: be(
    85,
    'woman_a',
    'The teacher',
    { m: 'w_wide+c_dress', pattern: 3, shirt: 0x5a7ab8, legs: 0xf0e8dc, wrap: 0xe0a050, age: 0.15, build: [0.99, 0.96] },
    lady,
  ),
  mason: be(
    86,
    'man_c',
    'The mason',
    { m: 'man_c+c_plain', shirt: 0x9a9488, legs: 0x9a9488, hat: 0x9c8f80, stubble: 0.7, age: 0.4, dust: 0.9, build: [1.02, 1.12] },
    { hands: 3 },
  ),
  granny: be(87, 'woman_c', 'The grandmother', { m: 'woman_c', shirt: 0xd8d0c0, age: 1, build: [0.92, 1] }, { walk: 'walk_f2', stoop: 0.12 }),
  trucker: be(
    88,
    'man_b',
    'The truck driver',
    { m: 'h_dark+c_coat~', shirt: 0x6e6a5e, legs: 0x4a4438, over: 0x5a4a38, hat: 0x8f7d5e, stubble: 0.8, age: 0.5, dust: 0.8, build: [1, 1.08] },
    { hands: 5 },
  ),
  /** the three in the grey van */
  nurse: be(89, 'woman_b', 'The nurse', { m: 'w_mother+c_dress2', shirt: 0x5f8f9a, legs: 0x4a4448, wrap: 0xf0ead8, age: 0.3, build: [1, 0.97] }, lady),
  postman: be(
    90,
    'man_b',
    'The postman',
    { m: 'man_a+c_coat~', shirt: 0xb9b2a2, legs: 0x33343a, over: 0x5f6f80, hat: 0x6d6f74, stubble: 0.4, age: 0.35, build: [1.01, 0.96] },
    { idle: 'idle_look' },
  ),
  oldherder: be(
    91,
    'elder_man',
    'The old shepherd',
    { m: 'h_old+c_coat', skin: 0xdcc4a8, shirt: 0x7c735c, legs: 0x7c735c, over: 0x6b5a45, hat: 0x8f8579, stubble: 0.9, age: 1, dust: 0.8, build: [0.95, 0.98] },
    { ...old, hands: 1 },
  ),
  // Mazar-e Sharif, missions 15 to 18 (looks from 1000 on): the long striped coat of the north, the work clothes of Kod-e Barq
  /** bookseller, sixty: keeps two printers behind the school books; half glasses, grey beard, a brown cardigan, stooped from low shelves */
  kabir: be(
    1001,
    'elder_man',
    'Ustad Kabir',
    { m: 'h_old+c_coat+g_old', shirt: 0xd8d0bc, legs: 0x6a6456, over: 0x8a6c48, hat: 0xa89878, stubble: 0.6, age: 0.85, dust: 0.1, build: [0.97, 0.9] },
    { ...old, stoop: 0.16, hands: 2 },
    ['oldbook'],
  ),
  /** follows the team with a small book and writes everything down: no ink on him, he must not be known */
  writer: be(
    1002,
    'man_b',
    'The man with the book',
    { m: 'h_jaw+c_coat', shirt: 0x8a8272, legs: 0x3c3a36, over: 0x4a3424, hat: 0x3a3632, stubble: 0.4, age: 0.35, dust: 0.15, build: [1.01, 0.9] },
    { idle: 'idle_look', hands: 2, swing: 0.7, walk: 'walk_b' },
    ['notebook'],
  ),
  /** Kaka's friend in the grain market: broad, loud, flour on his coat */
  grain: be(
    1003,
    'man_b',
    "Kaka's friend",
    { m: 'h_grey+c_chapan', shirt: 0xe4dcc8, legs: 0xe4dcc8, over: 0x8a6a3a, hat: 0xffffff, age: 0.6, dust: 0.5, build: [1, 1.13] },
    { hands: 3, swing: 1 },
  ),
  /** night shift at Kod-e Barq: shares his bread with the new man */
  worker: be(
    1004,
    'man_c',
    'Worker',
    { m: 'h_wool+c_plain~', knit: 0x2f3e55, shirt: 0x55524c, legs: 0x3a3c40, stubble: 0.8, age: 0.45, dust: 0.7, build: [1, 1.08] },
    { hands: 4 },
  ),
  /** night shift at Kod-e Barq: his wife lies in the clinic that hangs on the great switch */
  worker2: be(
    1005,
    'man_a',
    'Worker',
    { m: 'h_curly+c_coat~', shirt: 0x6e7278, legs: 0x33363c, over: 0x4a5560, skin: 0xe6d0be, stubble: 0.6, age: 0.3, dust: 0.6, build: [1.02, 0.97] },
    { idle: 'idle_wait', swing: 0.9 },
  ),
  /** "the Clerk", commander of Mazar: believes paper more than his eyes; narrow, pale, clean-shaven, bare head, the long coat buttoned, the band on his arm */
  nazem: be(
    1006,
    'man_b',
    'Nazem',
    { m: 'h_hawk+c_chapan+b_chapan', skin: 0xf2e6dc, shirt: 0xe6e2d8, legs: 0x3c3c3e, over: SOOT, hat: INK, age: 0.7, dust: 0, build: [1.01, 0.88] },
    { idle: 'idle', hands: 2, swing: 0.5, walk: 'walk_b', pace: 1.1, stoop: 0.06 },
    ['papers'],
  ),
  /** speaks for the eleven technicians of the carriage: work-blue dress, grey scarf, arms crossed */
  nasrin: be(
    1007,
    'woman_a',
    'Engineer Nasrin',
    { m: 'w_mother+c_dress2', shirt: 0x6e7278, legs: 0x2e3038, wrap: 0x2c3c60, age: 0.4, dust: 0.3, build: [1, 1] },
    { idle: 'idle_f', hands: 4 },
  ),
  /** owns the horses at Balkh, seventy, decides alone: straight back, hands on her hips */
  shirin: be(
    1008,
    'woman_a',
    'Bibi Shirin',
    { m: 'w_gran+c_dress2', shirt: 0x6a2e2a, legs: 0x4a3a30, wrap: 0xf0ece4, age: 1, dust: 0.3, build: [0.92, 1.02] },
    { walk: 'walk_f2', idle: 'idle_f2', hands: 3, stoop: 0 },
  ),
  /** her son, the best of the riders, talks little: lean, the rider's long coat */
  rustam: be(
    1009,
    'man_c',
    'Rustam',
    { m: 'h_wool+c_chapan', skin: 0xe0c8ae, shirt: 0x8a8272, legs: 0x4a4438, over: 0x5e3a30, stubble: 0.7, age: 0.12, dust: 0.5, build: [1.06, 0.95] },
    { hands: 4, swing: 0.9 },
    ['whip'],
  ),
  // Herat, missions 23 to 29 (looks from 1100 on)
  /** "the Teacher": one man above the roofs instead of a hundred guards; slim, straight, silver beard, light grey clothes, no ink on him */
  shahbaz: be(
    1101,
    'man_c',
    'Shahbaz',
    { m: 'h_stout+c_plain', shirt: 0xb6b8ba, legs: 0xb6b8ba, hat: 0xa4a6a8, age: 0.7, dust: 0.15, build: [1.04, 0.92] },
    { idle: 'idle', hands: 1, swing: 0.5, pace: 1.1, stoop: 0 },
  ),
  /** owns the glass workshop, about fifty: mixes the colour and decides */
  golnar: be(
    1102,
    'woman_b',
    'Golnar',
    { m: 'w_soft+c_dress2', shirt: 0x33363c, legs: 0x2e3038, wrap: 0x3e8a94, age: 0.6, dust: 0.25, build: [1, 1.1] },
    { idle: 'idle_f2', hands: 3 },
  ),
  /** twenty-four, leads the city's helpers, angry with good reason */
  farid: be(
    1103,
    'man_a',
    'Farid',
    { m: 'h_broad+c_plain', shirt: 0xdcd6c8, legs: 0x8a8478, hat: 0x8a7a60, stubble: 0.3, age: 0.03, dust: 0.3, build: [1.02, 0.92] },
    { idle: 'idle_look', walk: 'walk_fast', swing: 1.1 },
  ),
  /* the return, 30 to 34: the same valley in snow */
  bibi: be(
    1201,
    'woman_c',
    'Bibi of Du Abi',
    { m: 'w_gran+woman_c', shirt: 0x5a4a3c, wrap: 0x7a2e2a, age: 1, dust: 0.3, build: [0.9, 1] },
    { walk: 'walk_f2', idle: 'idle_f2', stoop: 0.2, swing: 0.5 },
  ),
  cell: be(
    1202,
    'man_c',
    'Jawad',
    {
      m: 'heads/h_qader+man_c',
      shirt: 0x6a6a68,
      legs: 0x6a6a68,
      over: 0x55524c,
      wrap: 0x9a8e7a,
      hat: 0x55524c,
      age: 0.3,
      stubble: 0.6,
      dust: 0.5,
      build: [1.04, 0.98],
    },
    { idle: 'idle', hands: 4, swing: 0.6 },
  ),
  nephew: be(
    1203,
    'man_a',
    "Kaka's nephew",
    { m: 'h_broad+elder_man', shirt: 0xd8d0c0, legs: 0xd8d0c0, over: 0x6a6c70, hat: 0xd8d0c0, age: 0.05, dust: 0.3, build: [1, 0.95] },
    { walk: 'walk_fast', swing: 1.1, idle: 'idle_look' },
  ),
  plough: be(
    1204,
    'man_b',
    'The plough driver',
    { m: 'h_wool+c_coat~', shirt: 0x6a6456, legs: 0x3c3a36, over: 0x7a5a2e, knit: 0x8a3a2a, age: 0.5, stubble: 0.6, dust: 0.4, build: [1, 1.1] },
    { idle: 'idle_wait', swing: 0.8 },
  ),
  rider: be(
    1205,
    'man_a',
    'Rider of Balkh',
    { m: 'man_a+c_chapan', shirt: 0x8a8272, legs: 0x4a4438, over: 0x3e5a4a, hat: 0x6a5a40, stubble: 0.6, age: 0.3, dust: 0.5, build: [1.03, 0.98] },
    { hands: 3, swing: 0.9 },
    ['whip'],
  ),
  rider2: be(
    1206,
    'man_c',
    'Rider of Balkh',
    { m: 'h_dark+c_chapan', shirt: 0x9a9080, legs: 0x55503f, over: 0x6a4a5a, hat: 0x4a4038, stubble: 0.8, age: 0.45, dust: 0.5, build: [1, 1.04] },
    { hands: 1, swing: 0.8 },
  ),
};
/** The Dark Army by rank, looks 40 to 59, 92 to 99, 1401 and 1402. No uniform: each man in the clothes he came in, from any province. */
export const ARMY = {
  /** forced, 19 to 20: bare head, no ink, a coat too big */
  recruit: [
    be(40, 'looter_a', 'Recruit', { m: 'h_short+c_coat~', shirt: 0x8a8678, legs: 0x46587a, over: SOOT, stubble: 0.1, age: 0.02, build: [0.97, 0.9] }),
    be(41, 'looter_a', 'Recruit', { m: 'h_curly+c_coat', shirt: 0x7c735c, legs: 0x7c735c, over: SOOT, stubble: 0.2, age: 0.02, build: [1, 0.89] }),
    be(42, 'looter_a', 'Recruit', { m: 'h_curly+c_coat~', shirt: 0x5f6f80, legs: 0x33343a, over: SOOT, age: 0, skin: 0xf4e6da, build: [0.95, 0.92] }),
    be(43, 'looter_a', 'Recruit', {
      m: 'h_short+c_coat',
      shirt: 0xb9b2a2,
      legs: 0xb9b2a2,
      over: SOOT,
      skin: 0xe6d0be,
      stubble: 0.3,
      age: 0.05,
      build: [1.01, 0.91],
    }),
  ],
  /** the runner: searches houses, hunts, comes round the side; a tight shirt to the hip, thin arms, the face in a thick ink scarf with a loose end on the back */
  raider: [
    be(44, 'looter_a', 'Raider', { m: 'looter_a+enemy/c_plain_run~', shirt: 0x8a8884, legs: 0x55524c, wrap: INK, hat: INK, build: [1.01, 0.95] }),
    be(45, 'looter_a', 'Raider', { m: 'looter_a+enemy/c_plain_run~', shirt: 0x6a6660, legs: 0x3c3a36, wrap: INK, hat: INK, build: [1, 0.93] }),
    be(46, 'looter_a', 'Raider', {
      m: 'looter_a+enemy/c_plain_run~',
      shirt: 0x7a6f58,
      legs: 0x4a4436,
      wrap: INK,
      hat: INK,
      skin: 0xe6d0be,
      build: [0.97, 0.96],
    }),
    be(47, 'looter_a', 'Raider', {
      m: 'looter_a+enemy/c_plain_run~',
      shirt: 0x5c666e,
      legs: 0x33363c,
      wrap: INK,
      hat: INK,
      skin: 0xf4e6da,
      build: [1.03, 0.94],
    }),
  ],
  /** on the gun trucks and the hill guns: broad, the scarf up against the dust */
  gunner: [
    be(48, 'looter_b', 'Gunner', { m: 'looter_b', shirt: 0x55524c, legs: 0x8a8c94, wrap: INK, build: [1.02, 1.14] }, undefined, ['rounds']),
    be(49, 'looter_b', 'Gunner', { m: 'looter_b', shirt: 0x6a6048, legs: 0x70747c, wrap: INK, skin: 0xe6d0be, build: [1, 1.15] }, undefined, ['rounds']),
  ],
  /** the sharpshooter: lean, a long dark coat, ink on the head, over one shoulder and on the chest */
  marksman: [
    be(1401, 'looter_a', 'Marksman', {
      m: 'man_a+enemy/c_chapan_long',
      shirt: 0x55524c,
      legs: 0x33343a,
      over: SOOT,
      wrap: INK_WOOL,
      hat: INK,
      knit: 0x41297e,
      skin: 0xe6d0be,
      stubble: 0.7,
      age: 0.55,
      dust: 0.4,
      build: [1.04, 0.91],
    }),
    be(1402, 'looter_b', 'Marksman', {
      m: 'man_c+enemy/c_chapan_long',
      shirt: 0x4a4438,
      legs: 0x3c3a36,
      over: 0x3a352c,
      wrap: INK_WOOL,
      hat: INK,
      knit: 0x41297e,
      age: 0.25,
      dust: 0.5,
      build: [1.06, 0.92],
    }),
  ],
  /** the guard of every post: an ink pakol, broad in a short soot coat, two clear legs under it */
  soldier: [
    be(50, 'looter_a', 'Guard', {
      m: 'man_a+enemy/c_coat_guard~',
      shirt: 0x4c5048,
      legs: 0x57503f,
      over: SOOT,
      hat: INK,
      wrap: INK,
      stubble: 0.9,
      age: 0.5,
      build: [1, 1.06],
    }),
    be(51, 'looter_b', 'Guard', {
      m: 'man_c+enemy/c_coat_guard~',
      shirt: 0x7a6f58,
      legs: 0x45423a,
      over: SOOT,
      hat: INK,
      wrap: INK,
      age: 0.3,
      build: [1, 1.04],
    }),
    be(52, 'looter_a', 'Guard', {
      m: 'man_c+enemy/c_coat_guard~',
      shirt: 0x6a6048,
      legs: 0x6a6048,
      over: SOOT,
      hat: INK,
      wrap: INK,
      stubble: 0.7,
      age: 0.35,
      build: [1, 1.07],
    }),
    be(53, 'looter_b', 'Guard', {
      m: 'man_a+enemy/c_coat_guard~',
      shirt: 0x5c666e,
      legs: 0x3a4a68,
      over: SOOT,
      hat: INK,
      wrap: INK,
      stubble: 0.5,
      age: 0.15,
      build: [1.02, 1.03],
    }),
    be(54, 'looter_a', 'Guard', {
      m: 'man_a+enemy/c_coat_guard~',
      shirt: 0x6e664f,
      legs: 0x6e664f,
      over: SOOT,
      hat: INK,
      wrap: INK,
      stubble: 0.3,
      age: 0.3,
      build: [0.98, 1.04],
    }),
    be(55, 'looter_b', 'Guard', {
      m: 'man_c+enemy/c_coat_guard~',
      shirt: 0x55524c,
      legs: 0x3c3a36,
      over: SOOT,
      hat: INK,
      wrap: INK,
      stubble: 0.8,
      age: 0.3,
      build: [1.03, 1.05],
    }),
    be(56, 'looter_a', 'Guard', {
      m: 'man_a+enemy/c_coat_guard~',
      shirt: 0x6e6a5e,
      legs: 0x4a4436,
      over: SOOT,
      hat: INK,
      wrap: INK,
      age: 0.45,
      build: [0.99, 1.06],
    }),
    be(57, 'looter_b', 'Guard', {
      m: 'man_c+enemy/c_coat_guard~',
      shirt: 0x4e5a52,
      legs: 0x2c3648,
      over: SOOT,
      hat: INK,
      wrap: INK,
      stubble: 0.9,
      age: 0.35,
      build: [1.01, 1.03],
    }),
  ],
  /** leads about ten: a long grey coat to the calf, a heavy shawl on the left shoulder */
  sergeant: [
    be(
      58,
      'looter_a',
      'Sergeant',
      { m: 'man_c+enemy/c_chapan_long', shirt: 0x4a4438, legs: 0x3c3a36, over: 0x74767a, wrap: 0x5a4a3c, hat: INK, age: 0.6, dust: 0.1, build: [1.03, 1.08] },
      { idle: 'idle_b', hands: 1, swing: 0.7 },
    ),
    be(
      59,
      'looter_a',
      'Sergeant',
      {
        m: 'man_a+enemy/c_chapan_long',
        shirt: 0x55524c,
        legs: 0x33343a,
        over: 0x5e5a54,
        wrap: 0x6a6a64,
        hat: INK,
        stubble: 0.9,
        age: 0.55,
        dust: 0.1,
        build: [1.01, 1.07],
      },
      { idle: 'idle_b', hands: 1, swing: 0.7 },
    ),
  ],
  /** one in every garrison: the ink shawl of command over one shoulder, the telephone never far */
  captain: [
    be(
      92,
      'looter_a',
      'The captain',
      { m: 'man_b+man_c', shirt: 0x5c5e64, legs: 0x4a4b50, over: SOOT, wrap: INK, hat: INK, age: 0.65, dust: 0.05, build: [1.03, 1] },
      calm,
    ),
  ],
  /** Sardar's own: all alike, clean, the same height, hands folded */
  /* 31: three men who read tracks in the snow, in white coats; the big tired one, the young one, the one who breaks his foot */
  hunter: [
    be(
      97,
      'looter_b',
      'Hunter',
      { m: 'man_c+c_coat+b_coat', shirt: 0xb8b4aa, legs: 0xb8b4aa, over: 0xe6e4de, hat: INK, stubble: 0.8, age: 0.5, dust: 0.1, build: [1.06, 1.14] },
      { walk: 'walk_b', swing: 0.7, stoop: 0.08 },
    ),
    be(
      98,
      'looter_a',
      'Hunter',
      { m: 'man_a+c_coat+b_coat', shirt: 0xc4c0b6, legs: 0x9a968c, over: 0xe6e4de, hat: INK, age: 0, dust: 0.1, build: [0.96, 0.92] },
      { walk: 'walk_fast', swing: 1.1 },
    ),
    be(99, 'looter_a', 'Hunter', {
      m: 'looter_a+c_coat+b_coat',
      shirt: 0xaaa69c,
      legs: 0xaaa69c,
      over: 0xdedcd4,
      hat: INK,
      stubble: 0.5,
      age: 0.25,
      dust: 0.1,
      build: [1, 1],
    }),
  ],
  escort: [93, 94, 95, 96].map((k, i) =>
    be(
      k,
      'looter_a',
      "Zamir's man",
      {
        m: `${['h_goatee', 'h_old', 'man_b', 'h_goatee'][i]}+elder_man`,
        shirt: 0xc8c8c4,
        legs: 0xc8c8c4,
        over: SOOT,
        hat: i === 2 ? INK : INK_PALE,
        age: 0.2,
        dust: 0,
        build: [1.04, 1],
      },
      { idle: 'idle', hands: 2, swing: 0.5, walk: 'walk_b' },
    ),
  ),
};
/** The men of the bazaar who speak aloud. Each keeps his voice and his look in every scene (talks/scenes.ts). */
export const BAZAAR = {
  /** 55, big and heavy, white with flour */
  baker: be(
    1301,
    'man_b',
    'The baker',
    { m: 'h_stout+c_plain', shirt: 0xe9e3d4, legs: 0xe9e3d4, hat: 0xf4efe4, age: 0.62, dust: 0.05, build: [1.04, 1.16] },
    { idle: 'idle_b', swing: 0.7 },
  ),
  /** 28, thin and quick, owes everybody something */
  neighbour: be(
    1302,
    'man_a',
    'The neighbour',
    { m: 'h_curly+c_coat', shirt: 0x9fb0bc, legs: 0x9fb0bc, over: 0x6b5a45, stubble: 0.35, age: 0.08, dust: 0.3, build: [0.98, 0.9] },
    { idle: 'idle_look', walk: 'walk_fast' },
  ),
  /** 45, loud, earth on his sleeves */
  seller: be(
    1303,
    'man_c',
    'The potato seller',
    { m: 'h_goatee+man_c', shirt: 0x7c735c, legs: 0x7c735c, over: 0x4a3f34, hat: 0x5a4a3c, wrap: 0x9a7f62, stubble: 0.7, age: 0.5, dust: 0.7, build: [1, 1.05] },
    { idle: 'idle_wait' },
  ),
  /** 35, dry and in no hurry */
  customer: be(
    1304,
    'man_b',
    'The customer',
    { m: 'h_short+c_coat~', shirt: 0xb9b2a2, legs: 0x3a4a68, over: 0x3d4350, stubble: 0.5, age: 0.28, dust: 0.2, build: [1.01, 0.98] },
    { idle: 'idle', hands: 1 },
  ),
  /** 74, dry, never forgets a move */
  first: be(
    1305,
    'elder_man',
    'The old man',
    { m: 'h_white+c_chapan', shirt: 0xe6dfd0, legs: 0xe6dfd0, over: 0x5f7a66, hat: 0x8f8579, age: 1, dust: 0.25, build: [0.98, 1] },
    { ...old, stoop: 0.06 },
  ),
  /** 71, his friend for fifty years */
  second: be(
    1306,
    'elder_man',
    'His old friend',
    { m: 'h_thin+c_coat', shirt: 0xb9b2a2, legs: 0xb9b2a2, over: 0x4a3f34, wrap: 0xe6dfd0, age: 1, dust: 0.3, build: [1, 0.92] },
    { ...old, stoop: 0.08 },
  ),
  /** 40, hopes for his radio */
  owner: be(
    1307,
    'man_c',
    'The man with the radio',
    { m: 'h_wool+c_coat', shirt: 0x9fb0bc, legs: 0x9fb0bc, over: 0x55504a, stubble: 0.6, age: 0.35, dust: 0.3, build: [0.98, 1] },
    { idle: 'idle', hands: 2 },
  ),
  /** 50, calm, never smiles at his own jokes */
  repairman: be(
    1308,
    'man_b',
    'The radio repairman',
    { m: 'h_jaw+c_plain', shirt: 0x46505e, legs: 0x33343a, hat: 0x6d6f74, stubble: 0.3, age: 0.55, dust: 0.1, build: [1, 1.02] },
    { idle: 'idle_b', swing: 0.7 },
  ),
  /** 13, quick with his tray and his tongue */
  teaboy: be(
    1309,
    'boy',
    'The tea boy',
    { m: 'boy~', shirt: 0x7a3430, legs: 0x3a4a68, over: 0x8a93a8, hat: 0xb0a48c },
    { walk: 'walk_fast' },
  ),
  /** 42, carries his eggs through the crowd and hopes for the best */
  eggs: be(
    1310,
    'man_a',
    'The man with the eggs',
    { m: 'h_goatee+c_plain', shirt: 0xc8b698, legs: 0xc8b698, hat: 0x8f8579, stubble: 0.4, age: 0.4, dust: 0.35, build: [0.96, 0.94] },
    { idle: 'idle_look' },
  ),
  /** 70, proud of his donkey */
  drover: be(
    1311,
    'elder_man',
    'The old man with the donkey',
    { m: 'h_old+c_coat', shirt: 0x8a7f68, legs: 0x8a7f68, over: 0x6b5a45, hat: 0x5a4a3c, age: 0.95, dust: 0.7, build: [0.96, 0.95] },
    { ...old, stoop: 0.12, hands: 1 },
  ),
};
export type Folk = keyof typeof FOLK;
export type Rank = keyof typeof ARMY;
const LOOKS = new Map<number, Being>();
for (const b of [...Object.values(FOLK), ...Object.values(BAZAAR), ...Object.values(ARMY).flat()]) if (b.look) LOOKS.set(b.look, b);
/** The person behind a look from 40 to 99, if it is one of these. */
/** How the four of cast.ts carry themselves; their clothes stand there. Qader walks fast and never looks down, Sardar stands still and lets others come. */
const LEAD: Record<number, How> = {
  60: { swing: 1.1, hands: 4 },
  61: { stoop: 0.05, swing: 0.8, hands: 2 },
  1061: { stoop: 0.05, swing: 0.8, hands: 2 },
  62: { walk: 'walk_fast', pace: 1.5, hands: 3, idle: 'idle' },
  63: { ...calm, swing: 0.5, pace: 1.05, idle: 'idle' },
};
export const being = (look: number): { is?: Look; name?: string; how?: How; has?: Thing[] } | undefined =>
  LOOKS.get(look) ?? (LEAD[look] && { how: LEAD[look] });
/** One of a rank: `{ ...rank('soldier', i) }` gives the same man for the same i. */
export const rank = (r: Rank, i = 0) => {
  const L = ARMY[r],
    { model, look } = L[((i % L.length) + L.length) % L.length];
  return { model, look, story: true };
};
type Stage<W, R> = {
  person(id: string, model: NpcModel, name: string, w: W, o?: { anim?: string; health?: number; dx?: number; dz?: number; yaw?: number; look?: number }): R;
};
/** Puts somebody on the stage of a mission by name, the same person everywhere: `put(m, 'haji', at, { anim: 'sit_ground' })`. */
export const put = <W, R>(
  m: Stage<W, R>,
  who: Folk,
  w: W,
  o: { id?: string; name?: string; anim?: string; health?: number; dx?: number; dz?: number; yaw?: number } = {},
) => {
  const { id, name, ...rest } = o,
    b = FOLK[who];
  return m.person(id ?? who, b.model, name ?? b.name, w, { ...rest, look: b.look });
};
/** A man of the Dark Army on the stage: `enemy(m, 'guard3', 'soldier', 3, at)`. */
export const enemy = <W, R>(m: Stage<W, R>, id: string, r: Rank, i: number, w: W, o: { name?: string; anim?: string; health?: number; yaw?: number } = {}) => {
  const { name, ...rest } = o,
    L = ARMY[r],
    b = L[((i % L.length) + L.length) % L.length];
  return m.person(id, b.model, name ?? b.name, w, { ...rest, look: b.look });
};
