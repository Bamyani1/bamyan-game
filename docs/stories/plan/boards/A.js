/* Story A, "The Nineteen": six storyboard panels, in the order of the storyboard list in data/plan_A.json.
   Each entry is a spec for BBoard.panel(). The keys n, mission, title, place, caption are for the page, the kit ignores them.
   Lamp colours of the three squads: amber (Nilofar), white (Sakina), green (Shah Gul). */
(function (root) {
  var BOARDS = root.BOARDS = root.BOARDS || {};
  var AMBER = '#ffb347', WHITE = '#f6f2e4', GREEN = '#86d98a', ROAD = '#cdb594', STREET = '#8f806e';

  BOARDS.A = [

    /* 1. Face the wall. Over Jan's shoulder: the column passes, every back is turned, he looks. */
    {
      n: 1, mission: 1, title: 'Face the wall', place: 'Bamyan bazaar', caption: 'Everybody faces the wall. Jan has been away too long to have learned it.',
      alt: 'Dusk and dust in the Bamyan bazaar, seen over Jan\'s shoulder. A row of people stand with their backs to us, hands on a mud wall, beside a minibus with flour sacks on its roof. Two enemy gun trucks and a man on foot pass slowly. Behind the wall rises the cliff with the great niche.',
      time: 'dusk', weather: 'dust', light: 'left', seed: 'A1',
      ground: { kind: 'street', horizon: 330, near: false },
      back: [
        { kind: 'cliff', y: 250, h: 166, niche: 'big', nicheX: [0.5] }
      ],
      items: [
        { kind: 'wall', x: 480, y: 346, w: 1010, h: 116, color: '#8d725b' },
        { kind: 'minibus', tone: 'friend', load: 'sacks', x: 138, y: 372, s: 0.72 },
        { kind: 'row', of: { kind: 'person', pose: 'wall' }, n: 6, x: 312, dx: 76, y: 360, s: 0.8, each: [null, { woman: true }, null, null, { woman: true }, null] },
        { kind: 'gunpickup', x: 168, y: 466, s: 0.8 },
        { kind: 'gunpickup', x: 512, y: 466, s: 0.8 },
        { kind: 'person', pose: 'walk', tone: 'enemy', look: 'goggles', hold: 'rifle', x: 338, y: 490, s: 0.9 },
        { kind: 'shoulder', tone: 'player', x: 800, y: 584, s: 0.86 }
      ],
      fx: [
        { kind: 'dust', x: 30, y: 462, dir: 'left', s: 0.5 }
      ],
      arrows: [
        { from: [70, 516], to: [250, 516], label: 'slow', bend: 0, tone: 'enemy' },
        { from: [742, 232], to: [846, 214], label: 'his head turns', bend: -22, tone: 'player' }
      ],
      notes: [{ x: 386, y: 496, text: 'patched boot', to: [334, 487] }],
      hud: [{ x: 24, y: 22, text: 'A bar fills while you look', tone: 'player' }]
    },

    /* 2. One looked. On the tea house roof twelve men ring Jan. In the street below: the dead bus, the flour, Rahim. */
    {
      n: 2, mission: 1, title: 'One looked', place: 'Tea house roof, Bamyan bazaar', caption: 'Nobody is taken. The bus is dead, and the bazaar has no bread for a week.',
      alt: 'Dusk on the flat roof of the tea house. Twelve enemy men in long coats stand in a half ring around Jan, one points at him with a boot beside a broken camera. Over the parapet, in the street below, a minibus leans with smoke rising, a gun truck rolls over burst flour sacks and Rahim stands still. The cliff is behind the town.',
      time: 'dusk', weather: 'dust', light: 'left', seed: 'A2',
      ground: { kind: 'roof', horizon: 292 },
      back: [
        { kind: 'cliff', y: 146, h: 132, niche: 'big', nicheX: [0.6] },
        { kind: 'town', y: 142, s: 1.2, lit: true }
      ],
      items: [
        { kind: 'wall', x: 480, y: 264, w: 1010, h: 126, color: STREET, shadow: false },
        { kind: 'sacks', x: 604, y: 256, n: 5, s: 0.75, leak: true, upright: false },
        { kind: 'sack', x: 540, y: 258, s: 0.72, leak: true },
        { kind: 'minibus', tone: 'friend', x: 190, y: 252, s: 0.7, rot: 2.5 },
        { kind: 'gunpickup', x: 704, y: 251, s: 0.7, flip: true },
        { kind: 'person', pose: 'stand', tone: 'friend', headwear: 'flatcap', vest: 'brown', scarf: 'ochre', x: 352, y: 256, s: 0.72, flip: true, lamplit: true },
        { kind: 'wall', x: 480, y: 302, w: 1010, h: 40, color: '#5e4b3d', shadow: false },
        { kind: 'person', pose: 'front', tone: 'player', x: 480, y: 326, s: 0.92, lamplit: true },
        { kind: 'person', pose: 'stand', tone: 'enemy', look: 'goggles', hold: 'rifle', x: 147, y: 342, s: 0.8 },
        { kind: 'person', pose: 'stand', tone: 'enemy', look: 'goggles', hold: 'rifle', x: 813, y: 342, s: 0.8, flip: true },
        { kind: 'crate', x: 440, y: 357, s: 0.42 },
        { kind: 'person', pose: 'point', tone: 'enemy', look: 'goggles', x: 404, y: 350, s: 0.92 },
        { kind: 'person', pose: 'stand', tone: 'enemy', look: 'goggles', x: 171, y: 395, s: 0.86 },
        { kind: 'person', pose: 'stand', tone: 'enemy', look: 'goggles', x: 789, y: 395, s: 0.86, flip: true },
        { kind: 'person', pose: 'stand', tone: 'enemy', look: 'goggles', hold: 'rifle', x: 222, y: 442, s: 0.92 },
        { kind: 'person', pose: 'stand', tone: 'enemy', look: 'goggles', hold: 'rifle', x: 738, y: 442, s: 0.92, flip: true },
        { kind: 'person', pose: 'back', tone: 'enemy', look: 'goggles', x: 295, y: 479, s: 0.96 },
        { kind: 'person', pose: 'back', tone: 'enemy', look: 'goggles', hold: 'rifle', x: 665, y: 479, s: 0.96 },
        { kind: 'person', pose: 'back', tone: 'enemy', look: 'goggles', hold: 'rifle', x: 383, y: 502, s: 0.99 },
        { kind: 'person', pose: 'back', tone: 'enemy', look: 'goggles', x: 577, y: 502, s: 0.99 },
        { kind: 'person', pose: 'back', tone: 'enemy', look: 'goggles', x: 480, y: 512, s: 1 }
      ],
      fx: [
        { kind: 'smoke', x: 296, y: 196, s: 0.42, dir: 'right' },
        { kind: 'dust', x: 640, y: 250, dir: 'left', s: 0.4 },
        { kind: 'dust', x: 770, y: 250, dir: 'right', s: 0.3 },
        { kind: 'glint', x: 440, y: 346, s: 0.5 }
      ],
      arrows: [{ from: [880, 112], to: [768, 112], label: 'over the flour', bend: 0, tone: 'enemy' }],
      notes: [
        { x: 56, y: 84, text: 'the bus is dead', to: [170, 164] },
        { x: 522, y: 332, text: 'his camera', to: [446, 352] }
      ],
      hud: [{ x: 24, y: 22, text: 'Passed: 72', tone: 'enemy' }, { x: 216, y: 22, text: 'Different: 24', tone: 'player' }]
    },

    /* 3. Good evening. A scout pulls a coat: potatoes. The next coat has a face and lifts a tea glass. */
    {
      n: 3, mission: 2, title: 'Good evening', place: 'Slope above Sayedabad', caption: 'He pulls one coat: potatoes. The next one says good evening.',
      alt: 'Night on a slope above a dark bazaar. An enemy scout in goggles pulls a coat off a pole and finds a potato sack. On the next pole, under a lamp, stands Shah Gul inside her coat, lifting a tea glass. More coats with lamps run up the slope, one more with a face.',
      time: 'night', weather: 'clear', light: 'right', seed: 'A3',
      ground: { kind: 'hill', from: 505, to: 240, horizon: 345 },
      back: [
        'stars',
        { kind: 'moon', x: 806, y: 58, r: 20 },
        { kind: 'mountains', h: 92, y: 348 },
        { kind: 'town', y: 420, x0: 0, x1: 330, lit: false, s: 1.2 },
        { kind: 'bazaar', y: 452, h: 58, x0: -20, x1: 300, closed: true, lit: false, wires: false }
      ],
      items: [
        { kind: 'coatpole', lamp: true, glow: 84, x: 894, s: 1.5 },
        { kind: 'coatpole', lamp: true, glow: 84, x: 742, s: 1.3, coatCol: '#4d5a52' },
        { kind: 'person', pose: 'front', tone: 'town', coat: '#4d5a52', headwear: 'turban', beard: true, x: 742, s: 1.55, lamplit: true },
        { kind: 'coatpole', lamp: true, glow: 96, x: 585, s: 1.3, coatCol: '#5b4a3c' },
        { kind: 'person', pose: 'front', tone: 'friend', woman: true, coat: '#5b4a3c', headCol: '#e9dfc8', armR: [124, 36], prop: 'tin', x: 585, s: 1.6, flip: true, lamplit: true },
        { kind: 'coatpole', pulled: true, lamp: true, glow: 90, x: 415, s: 1.5, flip: true },
        { kind: 'person', pose: 'pull', tone: 'enemy', look: 'goggles', x: 250, s: 1.55, lamplit: true },
        { kind: 'person', pose: 'crouch', tone: 'player', x: 820, y: 522, s: 1.25, flip: true }
      ],
      fx: [],
      arrows: [{ from: [206, 300], to: [96, 344], label: 'steps back', bend: 14, tone: 'enemy' }],
      notes: [
        { x: 372, y: 462, text: 'potatoes', to: [422, 374] },
        { x: 430, y: 88, text: '"Good evening"', to: [582, 148] }
      ],
      hud: [{ x: 24, y: 22, text: 'They believe: 340', tone: 'enemy' }, { x: 24, y: 68, text: 'We are: 19, and rising', tone: 'player' }]
    },

    /* 4. The empty tents. Jan and the white squad between two rows of lit empty tents, the radio hut and mast ahead. */
    {
      n: 4, mission: 4, title: 'The empty tents', place: 'Bamyan airport', caption: 'The show has drawn the column out. Three squads cross its camp to reach the radio.',
      alt: 'Night at the Bamyan airport camp. Two rows of glowing empty tents lead to a small radio hut with one lit window, a tall mast with a red light and a gun truck. In the lane between the tents Jan crouches with a rifle and six friends with white lamps, two already running left. Far behind, a ridge is covered in lamps.',
      time: 'night', weather: 'clear', light: 'right', seed: 'A4',
      ground: { kind: 'yard', horizon: 268 },
      back: ['stars', { kind: 'mountains', h: 106, y: 272 }, { kind: 'hills', h: 70, y: 272 }],
      items: [
        { kind: 'row', of: { kind: 'runwaylight' }, n: 5, x: 716, dx: 54, y: 300, s: 0.42 },
        { kind: 'tent', lit: true, x: 420, y: 336, s: 0.28 },
        { kind: 'house', lit: true, w: 220, x: 560, y: 342, s: 0.5 },
        { kind: 'mast', h: 560, x: 655, y: 342, s: 0.5 },
        { kind: 'gunpickup', x: 770, y: 350, s: 0.45, flip: true, lights: true },
        { kind: 'tent', lit: true, x: 345, y: 368, s: 0.42 },
        { kind: 'tent', lit: true, x: 222, y: 418, s: 0.62 },
        { kind: 'tent', lit: true, x: 880, y: 420, s: 0.6 },
        { kind: 'tent', lit: true, x: 62, y: 502, s: 0.95 },
        { kind: 'tent', lit: true, x: 945, y: 505, s: 0.95 },
        { kind: 'person', pose: 'run', tone: 'friend', woman: true, coat: 'police', gloves: true, hold: 'lamp', lampCol: WHITE, x: 330, y: 468, s: 0.84, flip: true },
        { kind: 'person', pose: 'crouch', tone: 'friend', hold: 'lamp', lampCol: WHITE, x: 455, y: 474, s: 0.86, flip: true },
        { kind: 'person', pose: 'crouch', tone: 'friend', woman: true, hold: 'lamp', lampCol: WHITE, x: 560, y: 480, s: 0.88, flip: true },
        { kind: 'person', pose: 'run', tone: 'friend', hold: 'lamp', lampCol: WHITE, x: 392, y: 492, s: 0.9, flip: true },
        { kind: 'person', pose: 'aimcrouch', tone: 'player', x: 690, y: 496, s: 0.95, lamplit: true },
        { kind: 'person', pose: 'crouch', tone: 'friend', hold: 'lamp', lampCol: WHITE, x: 508, y: 504, s: 0.94, flip: true },
        { kind: 'person', pose: 'crouch', tone: 'friend', hold: 'lamp', lampCol: WHITE, x: 612, y: 510, s: 0.96, flip: true }
      ],
      fx: [
        { kind: 'glow', x: 150, y: 240, r: 130, color: '#e0a860' },
        { kind: 'glow', x: 470, y: 222, r: 150, color: '#e0a860' },
        { kind: 'glow', x: 780, y: 236, r: 130, color: '#e0a860' },
        { kind: 'lights', from: [14, 266], to: [270, 268], bend: -70, n: 11, jitter: 9, r: 3 },
        { kind: 'lights', from: [40, 266], to: [250, 268], bend: -44, n: 8, jitter: 10, r: 2.6 },
        { kind: 'lights', from: [70, 266], to: [222, 266], bend: -18, n: 5, jitter: 8, r: 2.2 },
        { kind: 'lights', from: [292, 266], to: [628, 258], bend: -100, n: 14, jitter: 9, r: 3 },
        { kind: 'lights', from: [318, 264], to: [604, 258], bend: -76, n: 10, jitter: 10, r: 2.6 },
        { kind: 'lights', from: [344, 262], to: [470, 246], n: 5, jitter: 8, r: 2.2 },
        { kind: 'lights', from: [652, 258], to: [876, 256], bend: -56, n: 9, jitter: 9, r: 3 },
        { kind: 'lights', from: [676, 262], to: [860, 260], bend: -30, n: 6, jitter: 9, r: 2.4 },
        { kind: 'lights', from: [886, 254], to: [956, 236], n: 4, jitter: 6, r: 2.8 }
      ],
      arrows: [{ from: [292, 524], to: [72, 524], label: 'to the gate', bend: 0, tone: 'player' }],
      notes: [
        { x: 398, y: 168, text: 'radio hut', to: [556, 250] },
        { x: 806, y: 150, text: 'the show', to: [840, 232] }
      ],
      hud: [
        { x: 24, y: 22, text: 'Evening call in 2:40', tone: 'friend' },
        { x: 24, y: 68, text: 'They believe: 900', tone: 'enemy' },
        { x: 24, y: 114, text: 'White squad: Hold', tone: 'player' }
      ]
    },

    /* 5. The Fist. From the top of the Shibar pass: one line of headlights in the bends below, a truck stuck, three lamp squads behind rocks.
       The pass is drawn so large that no sky shows: we look down the slope, the far bends are the small ones. */
    {
      n: 5, mission: 7, title: 'The Fist', place: 'Shibar pass', caption: 'The Fist really comes. All 312 climb in one line, and their chief rides with them.',
      alt: 'Dawn and first snow on the Shibar pass, seen from above. A long line of gun trucks and headlights climbs through the hairpin bends. The first gun truck is stuck sideways in the snow. In the foreground three groups of six people wait behind rocks with amber, white and green lamps, beside a pickup with snow chains and many tyre tracks. Jan raises both arms.',
      time: 'dawn', weather: 'snow', light: 'right', seed: 'A5',
      ground: { kind: 'snow', road: false, horizon: 296 },
      back: [{ kind: 'pass', y: 300, h: 560 }],
      items: [
        { kind: 'gunpickup', x: 470, y: 170, s: 0.26, flip: true, lights: true },
        { kind: 'gunpickup', x: 485, y: 228, s: 0.3, lights: true },
        { kind: 'gunpickup', x: 582, y: 265, s: 0.34, flip: true, lights: true },
        { kind: 'gunpickup', x: 425, y: 287, s: 0.36, flip: true, lights: true },
        { kind: 'gunpickup', x: 246, y: 320, s: 0.5, flip: true, rot: -9, sink: 0.7 },
        { kind: 'pickup', tone: 'friend', chains: true, x: 508, y: 408, s: 0.66 },
        { kind: 'rock', x: 70, y: 412, s: 0.8 },
        { kind: 'rock', x: 770, y: 418, s: 0.8 },
        { kind: 'rock', x: 172, y: 430, s: 0.85 },
        { kind: 'rock', x: 866, y: 432, s: 0.85 },
        /* amber squad, left slope */
        { kind: 'person', pose: 'crouch', tone: 'friend', coat: true, hold: 'lamp', lampCol: AMBER, x: 38, y: 456, s: 0.76 },
        { kind: 'person', pose: 'aimcrouch', tone: 'friend', coat: true, x: 94, y: 466, s: 0.78 },
        { kind: 'person', pose: 'crouch', tone: 'friend', woman: true, overalls: 'navy', hold: 'lamp', lampCol: AMBER, x: 148, y: 474, s: 0.8 },
        /* green squad, right slope */
        { kind: 'person', pose: 'crouch', tone: 'friend', coat: true, hold: 'lamp', lampCol: GREEN, x: 926, y: 456, s: 0.76, flip: true },
        { kind: 'person', pose: 'aimcrouch', tone: 'friend', coat: true, x: 872, y: 466, s: 0.78, flip: true },
        { kind: 'person', pose: 'crouch', tone: 'friend', woman: true, hold: 'lamp', lampCol: GREEN, x: 818, y: 474, s: 0.8, flip: true },
        { kind: 'rock', x: 440, y: 470, s: 0.9 },
        { kind: 'rock', x: 572, y: 476, s: 0.92 },
        { kind: 'person', pose: 'kneel', tone: 'friend', coat: 'brown', x: 58, y: 506, s: 0.88 },
        { kind: 'person', pose: 'crouch', tone: 'friend', woman: true, x: 178, y: 508, s: 0.88 },
        { kind: 'person', pose: 'kneel', tone: 'friend', coat: 'brown', x: 906, y: 506, s: 0.88, flip: true },
        { kind: 'person', pose: 'crouch', tone: 'friend', coat: true, x: 788, y: 508, s: 0.88, flip: true },
        { kind: 'person', pose: 'crouch', tone: 'friend', coat: true, hold: 'lamp', lampCol: AMBER, x: 118, y: 514, s: 0.9 },
        { kind: 'person', pose: 'crouch', tone: 'friend', coat: true, hold: 'lamp', lampCol: GREEN, x: 848, y: 514, s: 0.9, flip: true },
        /* Jan gives the order, the white squad beside him */
        { kind: 'person', pose: 'up', tone: 'player', x: 350, y: 514, s: 1 },
        { kind: 'person', pose: 'crouch', tone: 'friend', coat: true, hold: 'lamp', lampCol: WHITE, x: 410, y: 522, s: 0.97, flip: true },
        { kind: 'person', pose: 'aimcrouch', tone: 'friend', coat: true, x: 506, y: 523, s: 0.98, flip: true },
        { kind: 'person', pose: 'kneel', tone: 'friend', coat: 'brown', x: 602, y: 523, s: 0.98, flip: true },
        { kind: 'person', pose: 'crouch', tone: 'friend', woman: true, coat: 'police', gloves: true, hold: 'lamp', lampCol: WHITE, x: 458, y: 530, s: 1, flip: true },
        { kind: 'person', pose: 'crouch', tone: 'friend', coat: true, x: 554, y: 531, s: 1, flip: true },
        { kind: 'person', pose: 'crouch', tone: 'friend', coat: true, hold: 'lamp', lampCol: WHITE, x: 650, y: 530, s: 1, flip: true }
      ],
      fx: [
        { kind: 'lights', from: [356, 199], to: [430, 213], n: 2, jitter: 1, r: 4 },
        { kind: 'lights', from: [545, 235], to: [622, 249], n: 2, jitter: 1, r: 4 },
        { kind: 'lights', from: [352, 190], to: [420, 177], n: 2, jitter: 1, r: 3.6 },
        { kind: 'lights', from: [525, 157], to: [598, 143], n: 2, jitter: 1, r: 3.6 },
        { kind: 'lights', from: [418, 99], to: [596, 137], n: 5, jitter: 2, r: 3.2 },
        { kind: 'lights', from: [560, 62], to: [414, 92], n: 4, jitter: 2, r: 2.8 },
        { kind: 'lights', from: [470, 35], to: [562, 56], n: 3, jitter: 1, r: 2.4 },
        { kind: 'lights', from: [468, 29], to: [515, 16], n: 2, jitter: 1, r: 2 },
        { kind: 'steam', x: 302, y: 318, s: 0.42, dir: 'right' },
        { kind: 'tracks', from: [226, 338], to: [196, 540], w: 36 },
        { kind: 'tracks', from: [248, 338], to: [246, 540], w: 36 },
        { kind: 'tracks', from: [270, 338], to: [296, 540], w: 36 },
        { kind: 'tracks', from: [286, 338], to: [400, 400], w: 30 }
      ],
      arrows: [{ from: [842, 150], to: [714, 238], tone: 'enemy' }],
      notes: [
        { x: 742, y: 100, text: 'the Fist climbs' },
        { x: 16, y: 196, text: 'wheels spin', to: [192, 312] },
        { x: 14, y: 336, text: 'tracks for forty', to: [252, 400] }
      ],
      hud: [{ x: 24, y: 22, text: 'They believe: 2,100, falling', tone: 'enemy' }, { x: 24, y: 68, text: 'Radio: \'They are nineteen. Go.\'', tone: 'enemy' }]
    },

    /* 6. Good evening again. A gloved hand pulls a coat away: Jan sits under it. Behind him the whole slope stands up. */
    {
      n: 6, mission: 12, title: 'Good evening again', place: 'Mast road, Koh-e Asmai, Kabul', caption: 'He comes to pull down potatoes. Every coat on the hill is a person now.',
      alt: 'Night on the mast road above Kabul. A gloved enemy hand pulls a road-coloured coat away. Under it sits Jan beside a lamp, a ticket punch in his hand. Behind him row after row of people in coats stand up with lamps, up the slope to the mast with its red light. Below lie the lit windows of the city.',
      time: 'night', weather: 'clear', light: 'right', seed: 'A6',
      ground: { kind: 'hill', from: 400, to: 180, bulge: -30, horizon: 246 },
      back: [
        'stars',
        { kind: 'kabul', y: 256, h: 120, x: 440, mast: false, houses: 150 },
        { kind: 'town', y: 276, s: 1, lit: true, x0: 0, x1: 640 },
        { kind: 'town', y: 304, s: 1.35, lit: true, x0: 0, x1: 520, seed: 'b' },
        { kind: 'town', y: 338, s: 1.7, lit: true, x0: 0, x1: 380, seed: 'c' }
      ],
      items: [
        { kind: 'mast', h: 400, x: 872, s: 0.42, lamplit: true },
        { kind: 'row', of: { kind: 'person', hold: 'lamp', coat: ROAD }, n: 6, x: 604, dx: 46, s: 0.42, poses: ['crouch', 'sit', 'crouch', 'stand', 'crouch', 'front'], each: [null, { woman: true }, null, null, { woman: true }, null] },
        { kind: 'person', pose: 'crouch', hold: 'lamp', coat: ROAD, x: 926, s: 0.42, flip: true },
        { kind: 'row', of: { kind: 'person', hold: 'lamp', coat: ROAD }, n: 6, x: 630, dx: 60, y: 288, dy: -11.4, s: 0.56, poses: ['stand', 'crouch', 'front', 'stand', 'crouch', 'front'], each: [{ woman: true }, null, null, { flip: true }, null, { woman: true }] },
        { kind: 'row', of: { kind: 'person', hold: 'lamp', coat: ROAD }, n: 4, x: 690, dx: 80, y: 334, dy: -15, s: 0.74, poses: ['front', 'stand', 'front', 'stand'], each: [null, { woman: true, flip: true }, { tone: 'friend' }, null] },
        { kind: 'person', pose: 'front', tone: 'friend', woman: true, hold: 'lamp', coat: ROAD, x: 770, y: 389, s: 0.98 },
        { kind: 'person', pose: 'stand', hold: 'lamp', coat: ROAD, headwear: 'pakol', x: 880, y: 369, s: 0.98, flip: true },
        { kind: 'crate', x: 668, y: 476, s: 1.3, lamplit: true },
        { kind: 'lamp', x: 668, y: 427, s: 1.5 },
        { kind: 'person', pose: 'sit', tone: 'player', hold: 'wrench', x: 575, y: 474, s: 1.9, flip: true, lamplit: true },
        { kind: 'coatpole', coatCol: ROAD, x: 450, y: 476, s: 1.75, rot: -32, lamplit: true },
        { kind: 'arm', tone: 'enemy', glove: true, x: 302, y: 322, s: 1.55 }
      ],
      fx: [{ kind: 'lights', from: [482, 272], to: [590, 248], n: 4, jitter: 2, r: 2.6 }],
      arrows: [{ from: [600, 176], to: [800, 112], label: 'row after row', bend: -14, tone: 'friend' }],
      notes: [
        { x: 150, y: 462, text: 'the coat falls', to: [404, 398] },
        { x: 500, y: 494, text: 'ticket punch', to: [486, 428] }
      ],
      hud: [{ x: 24, y: 22, text: 'Press E: Good evening', tone: 'player' }, { x: 24, y: 68, text: 'Kabul believes: 90,000', tone: 'enemy' }]
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
