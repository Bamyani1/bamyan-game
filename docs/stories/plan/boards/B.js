/* Story B, "Door to Door": the six storyboard panels, in the order of the storyboard list in data/plan_B.json.
   Each entry is a spec for BBoard.panel(). The extra keys n, title, place, caption are for the page, the kit ignores them.
   Who is who: Jan Mohsen wears the turquoise jacket. Friends carry ochre. The Column is madder-dark with a pale edge,
   and its trucks are the pale clay ones. Shir Agha's painted truck has the ochre cab. */
(function (root) {
  var BOARDS = root.BOARDS = root.BOARDS || {};

  /* the same faces in every panel */
  var NILOFAR = { tone: 'friend', woman: true, overalls: 'navy', headCol: 'ochre', seed: 'nilofar' };
  var SHIR = { tone: 'friend', headwear: 'pakol', vest: 'brown', scarf: 'ochre', beard: 'white', hair: 'grey', seed: 'shir' };
  function who(base, more) { var o = { kind: 'person' }, k; for (k in base) o[k] = base[k]; for (k in more) o[k] = more[k]; return o; }

  BOARDS.B = [

    /* 1. Dusk, snow, the Shibar road: Jan digs at the wheel of the stuck truck. */
    {
      n: 1, title: 'Home, with a shovel', place: 'Shibar pass road', caption: 'Five years away, and his first job at home is a shovel.',
      alt: 'Dusk and snow on the Shibar pass road. A young man in a turquoise jacket digs at the front wheel of a painted truck that leans in a drift. A woman leans out of the cab and an old man points at the wheel. Seven travellers sit at a small fire behind.',
      time: 'dusk', weather: 'snow', light: 'right', ground: { kind: 'snow', road: true, horizon: 300 },
      back: [{ kind: 'pass', y: 306, h: 250 }],
      items: [
        { kind: 'fire', x: 160, y: 358, s: 0.8 },
        { kind: 'row', of: { kind: 'person', tone: 'town', lamplit: true }, n: 3, x: 50, dx: 36, y: 356, s: 0.46, poses: ['stand', 'sit', 'sit'], each: [{ woman: true }, null, null] },
        { kind: 'row', of: { kind: 'person', tone: 'town', lamplit: true, flip: true }, n: 4, x: 198, dx: 34, y: 356, s: 0.46, poses: ['sit', 'crouch', 'stand', 'stand'], each: [null, { woman: true }, null, { woman: true }] },
        { kind: 'roadpole', x: 908, y: 400, s: 0.42 },
        { kind: 'truck', tone: 'friend', x: 612, y: 448, s: 0.8, flip: true, lights: true, sink: 0.35, rot: 2, leaner: { tone: 'friend', woman: true, seed: 'nilofar' } },
        who(SHIR, { pose: 'point', x: 652, y: 468, s: 0.92, flip: true, lamplit: true, gloves: 'white' }),
        { kind: 'lamp', x: 548, y: 494, s: 1.2 },
        { kind: 'person', pose: 'push', tone: 'player', x: 330, y: 488, s: 1, lamplit: true, shoe: 'white', seed: 'jan' },
        { kind: 'rope', x: 384, y: 404, to: [450, 474], taut: true, dash: false },
        { kind: 'wedge', x: 438, y: 461, s: 1.5, rot: 47 },
        { kind: 'drift', x: 470, y: 486, s: 0.5 },
        { kind: 'wedge', x: 206, y: 506, s: 1.7 }
      ],
      fx: [
        { kind: 'breath', x: 366, y: 390, dir: 'right', s: 1 },
        { kind: 'breath', x: 466, y: 446, dir: 'right', s: 1.7 }
      ],
      arrows: [{ from: [540, 196], to: [446, 196], label: 'rocks forward', bend: 0 }],
      notes: [{ x: 60, y: 436, text: 'wedge', to: [202, 496] }, { x: 376, y: 500, text: 'thin city shoes', to: [357, 485] }],
      hud: [{ x: 24, y: 22, text: 'Dig. Wedge the wheel.', tone: 'player' }, { x: 24, y: 68, text: 'Cold: minus 9', tone: 'friend' }]
    },

    /* 2. Close: gloved hands read Jan's palms by a lantern. Behind, the mechanic and the chains go into the clay truck. */
    {
      n: 2, title: 'Soft. No trade', place: 'Shibar pass road', caption: 'No shot is fired. She takes the mechanic and the chains, and leaves the rest to the cold.',
      alt: 'Dusk and snow. In front, a gloved hand holds an open palm by a lantern, with a paper chit that reads Soft. No trade. Behind, a woman in overalls climbs into a pale workshop truck with lit windows, and a guard carries the snow chains. A gun pickup waits and far lamps go down the valley.',
      time: 'dusk', weather: 'snow', light: 'left', ground: { kind: 'snow', road: true, horizon: 250 },
      back: [{ kind: 'pass', y: 256, h: 220 }],
      items: [
        { kind: 'paletruck', tone: 'enemy', x: 902, y: 338, s: 0.3, lights: true },
        { kind: 'gunpickup', x: 116, y: 350, s: 0.42, lights: true },
        { kind: 'paletruck', tone: 'enemy', windows: true, x: 640, y: 404, s: 0.72, lights: true },
        who(NILOFAR, { pose: 'climb', x: 428, y: 394, s: 0.76, lamplit: true }),
        { kind: 'person', pose: 'walk', tone: 'enemy', look: 'goggles', hold: 'rope', x: 340, y: 414, s: 0.8, lamplit: true },
        { kind: 'lamp', x: 252, y: 500, s: 2.4 },
        { kind: 'sign', text: 'Soft. No trade.', x: 692, y: 557, s: 1.1, rot: -3, lamplit: true },
        { kind: 'arm', tone: 'player', x: 602, y: 500, s: 1.2, flip: true, lamplit: true },
        { kind: 'arm', tone: 'enemy', glove: true, x: 470, y: 480, s: 1.2, lamplit: true }
      ],
      fx: [{ kind: 'lights', from: [850, 312], to: [952, 290], n: 5, s0: 1, s1: 0.4 }],
      arrows: [{ from: [640, 146], to: [800, 138], label: 'pull away', bend: 0, tone: 'enemy' }],
      notes: [{ x: 290, y: 226, text: 'the mechanic', to: [436, 304] }, { x: 30, y: 372, text: 'snow chains', to: [332, 388] }],
      hud: [{ x: 24, y: 22, text: 'New chit: Soft. No trade.', tone: 'player' }, { x: 24, y: 68, text: 'Night: minus 12', tone: 'friend' }]
    },

    /* 3. Over Jan's shoulder in the cab: the rope is tight to the fuel trailer, the brakes smoke. */
    {
      n: 3, title: 'The hook bites', place: 'The loop road by the fuel station, Bamyan', caption: 'You win by stopping. Brake in short pushes, or the drums burn.',
      alt: 'Day, seen over the driver\'s shoulder in a truck cab. A hand in a turquoise sleeve holds a big wheel beside a striped hook lever. Ahead a clay-coloured fuel tanker is held by a tight tow rope. Smoke rises from the front wheels. Behind are bare poplars, snow fields and the Bamyan cliff.',
      time: 'day', weather: 'clear', light: 'left', ground: { kind: 'snow', road: true, horizon: 262 },
      back: [{ kind: 'mountains', y: 268, h: 128 }, { kind: 'cliff', y: 272, h: 104, niche: 'both' }],
      items: [
        { kind: 'row', of: { kind: 'poplar', bare: true }, n: 8, x: 30, dx: 132, y: 376, s: 0.2 },
        { kind: 'tanker', tone: 'enemy', tankCol: 'clay', driver: true, x: 610, y: 414, s: 0.74 },
        { kind: 'rope', x: 484, y: 470, to: [410, 376], taut: true },
        { kind: 'rope', x: 488, y: 472, to: [414, 378], taut: true },
        { kind: 'wall', x: 480, y: 552, w: 1040, h: 96, s: 1, color: '#33261f', shadow: false },
        { kind: 'roadpole', x: 800, y: 610, s: 1.25, tilt: 12, mound: false, shadow: false },
        { kind: 'shoulder', tone: 'player', x: 186, y: 604, s: 0.86, sil: true },
        { kind: 'arm', tone: 'player', x: 520, y: 462, s: 0.9 }
      ],
      fx: [
        { kind: 'ring', x: 600, y: 530, r: 146, n: 1, flat: 0.5, tone: 'friend' },
        { kind: 'ring', x: 600, y: 530, r: 150, n: 1, flat: 0.5, tone: 'friend' },
        { kind: 'ring', x: 600, y: 530, r: 154, n: 1, flat: 0.5, tone: 'friend' },
        { kind: 'ring', x: 600, y: 530, r: 30, n: 1, flat: 0.5, tone: 'friend' },
        { kind: 'smoke', x: 36, y: 456, s: 0.7, dir: 'right' },
        { kind: 'smoke', x: 942, y: 456, s: 0.9, dir: 'left' },
        { kind: 'sparks', x: 410, y: 376, s: 0.7 }
      ],
      arrows: [{ from: [480, 232], to: [620, 232], label: 'slows', bend: 0, tone: 'enemy', dash: true }],
      notes: [{ x: 296, y: 404, text: 'tow rope', to: [450, 430] }, { x: 790, y: 250, text: 'hook lever', to: [845, 402] }],
      hud: [{ x: 24, y: 22, text: 'Hook locked', tone: 'player' }, { x: 24, y: 68, text: 'Brake heat bar near red', tone: 'friend' }]
    },

    /* 4. Dawn on the runway: the last truck is stopped, Bamyan climbs down, the Column leaves west. */
    {
      n: 4, title: 'Bamyan gets down', place: 'The runway, Bamyan airport', caption: 'The town takes the Yard. You stop one truck. Washed, its door says Yakawlang.',
      alt: 'Dawn and snow on the Bamyan runway, the cliff behind. A pale workshop truck stands wedged. A woman in overalls and a baker climb down from it. A man in a turquoise jacket lies under it with a rifle. To the left an enemy pickup steams beside a snapped rope. Townspeople cheer on a fence, and far pale trucks leave to the west.',
      time: 'dawn', weather: 'snow', light: 'right', ground: { kind: 'road', road: true, paved: true, horizon: 270 },
      back: [{ kind: 'mountains', y: 274, h: 120 }, { kind: 'cliff', y: 278, h: 104, niche: 'both' }],
      items: [
        { kind: 'row', of: { kind: 'paletruck', tone: 'enemy', lights: true }, n: 3, x: 232, dx: -88, y: 312, dy: -5, s: 0.2, ds: -0.03, flip: true },
        { kind: 'wall', x: 620, y: 352, w: 640, h: 44, s: 1 },
        { kind: 'row', of: { kind: 'person', tone: 'town' }, n: 9, x: 322, dx: 72, y: 310, s: 0.55, poses: ['up', 'front', 'up', 'out', 'up', 'up', 'front', 'up', 'up'],
          each: [{ tone: 'friend' }, { woman: true }, null, { tone: 'friend', woman: true }, null, { woman: true }, { tone: 'friend' }, null, { tone: 'friend', woman: true }] },
        { kind: 'row', of: { kind: 'runwaylight' }, n: 7, x: 40, dx: 150, y: 386, s: 0.6 },
        { kind: 'pickup', tone: 'enemy', x: 200, y: 422, s: 0.62, flip: true },
        { kind: 'person', pose: 'handsup', tone: 'enemy', look: 'goggles', x: 54, y: 434, s: 0.72 },
        { kind: 'rope', x: 306, y: 394, to: [338, 440], sag: 8 },
        { kind: 'paletruck', tone: 'enemy', windows: true, x: 580, y: 454, s: 0.72, flip: true },
        { kind: 'rope', x: 394, y: 410, to: [368, 448], sag: 5 },
        { kind: 'wedge', x: 722, y: 456, s: 1.5, flip: true },
        { kind: 'person', pose: 'lie', hold: 'rifle', tone: 'player', x: 560, y: 464, s: 0.8, flip: true, seed: 'jan' },
        who(NILOFAR, { pose: 'climb', x: 792, y: 446, s: 0.8, flip: true }),
        { kind: 'person', pose: 'walk', tone: 'town', apron: 'white', headwear: 'cap', headCol: 'white', x: 858, y: 482, s: 0.86, seed: 'baker' }
      ],
      fx: [
        { kind: 'steam', x: 100, y: 376, s: 0.9 },
        { kind: 'lights', from: [300, 304], to: [20, 290], n: 7, s0: 1, s1: 0.4 }
      ],
      arrows: [{ from: [300, 244], to: [110, 244], label: 'Column leaves', bend: 0, tone: 'enemy' }, { from: [926, 340], to: [926, 424], label: 'gets down', bend: 0 }],
      notes: [{ x: 224, y: 490, text: 'snapped rope', to: [353, 447] }, { x: 450, y: 500, text: 'Jan, with a rifle', to: [560, 462] }],
      hud: [{ x: 24, y: 22, text: 'Strip: three trucks', tone: 'player' }, { x: 24, y: 68, text: 'Column: 29', tone: 'enemy' }, { x: 24, y: 114, text: 'Bamyan free', tone: 'friend' }]
    },

    /* 5. Dusk in Yakawlang: the street washes its truck, the name comes back, Marzia walks to her mother. */
    {
      n: 5, title: 'Yakawlang washes its truck', place: 'A street in Yakawlang', caption: 'Only a homecoming. The whole street washes its own truck in hot water.',
      alt: 'Dusk in a snowy street. People seen from behind wash pale clay off a painted truck with steaming hot water. On its door the word Yakawlang shows. A woman with a striped ice pole walks to an old woman who stands at a lit open door. A man in a turquoise jacket stands and watches.',
      time: 'dusk', weather: 'clear', light: 'left', ground: { kind: 'snow', road: true, horizon: 318 },
      back: [{ kind: 'mountains', y: 322, h: 130 }, { kind: 'town', y: 332, lit: true, s: 1.2 }],
      items: [
        { kind: 'house', x: 118, y: 418, s: 0.62, storeys: 2, w: 230, lit: true },
        { kind: 'drift', x: 122, y: 216, s: 0.5 },
        { kind: 'house', x: 640, y: 416, s: 0.62, lit: true },
        { kind: 'drift', x: 644, y: 300, s: 0.62 },
        { kind: 'poplar', bare: true, x: 748, y: 414, s: 0.4 },
        { kind: 'house', x: 876, y: 446, s: 0.95, door: false, lit: true },
        { kind: 'drift', x: 880, y: 268, s: 0.95 },
        { kind: 'door', x: 812, y: 448, s: 0.95, open: 0.8, lit: true },
        { kind: 'person', pose: 'stand', tone: 'town', woman: true, x: 794, y: 458, s: 0.88, flip: true, lamplit: true, build: 0.85, headCol: 'white', top: 'blue', seed: 'mother' },
        { kind: 'truck', pale: true, wash: 0.6, tone: 'friend', x: 290, y: 476, s: 1 },
        { kind: 'sign', text: 'Yakawlang', x: 416, y: 487, s: 1.15, shadow: false, lamplit: true },
        { kind: 'person', pose: 'kneel', tone: 'town', x: 84, y: 506, s: 1, lamplit: true, gloves: 'white', seed: 'w1' },
        { kind: 'ladder', x: 236, y: 492, s: 1, h: 190, tilt: 10, shadow: false },
        { kind: 'person', pose: 'climb', tone: 'friend', x: 250, y: 438, s: 0.95, lamplit: true, gloves: 'white', shadow: false, seed: 'w2' },
        { kind: 'person', pose: 'wall', tone: 'town', woman: true, x: 416, y: 513, s: 0.95, h: 0.92, lamplit: true, gloves: 'white', seed: 'w3' },
        { kind: 'samovar', x: 164, y: 524, s: 1.6 },
        { kind: 'samovar', x: 340, y: 526, s: 1.6 },
        { kind: 'lamp', x: 506, y: 522, s: 1.3 },
        { kind: 'person', pose: 'stand', tone: 'player', x: 606, y: 502, s: 1, lamplit: true, seed: 'jan' },
        { kind: 'person', pose: 'pole', hold: 'roadpole', tone: 'friend', woman: true, x: 706, y: 494, s: 1, lamplit: true, seed: 'marzia' }
      ],
      fx: [
        { kind: 'tracks', from: [384, 416], to: [384, 468], w: 14 },
        { kind: 'tracks', from: [450, 416], to: [450, 468], w: 14 }
      ],
      arrows: [{ from: [690, 318], to: [770, 326], label: 'to her mother', bend: 0 }],
      notes: [{ x: 470, y: 124, text: 'clay washes off', to: [418, 236] }],
      hud: [{ x: 24, y: 22, text: 'Hold E: say goodbye', tone: 'player' }, { x: 24, y: 68, text: 'Key 3: Yakawlang\'s truck', tone: 'friend' }]
    },

    /* 6. Dawn rain, seen from above: every pair has stopped but one. Jan crosses the rope to the truck that rolls on. */
    {
      n: 6, title: 'One will not stop', place: 'Hari river road east of Herat', caption: 'The rain washes every truck. Each is some town\'s. One will not stop.',
      alt: 'Dawn rain on a mud road near Herat, seen from above. A man in a turquoise jacket hangs from a tight tow rope between a painted truck and a pale truck that rolls on. Behind them trucks stand hooked in pairs, with the clay running off. At the back a hospital truck with a blue lamp stands across a gate.',
      time: 'dawn', weather: 'rain', light: 'right', ground: { kind: 'road', horizon: 104 },
      back: [{ kind: 'hills', y: 108, h: 46 }, { kind: 'town', y: 114, lit: true, x0: 440, x1: 960 }],
      items: [
        { kind: 'wall', x: 610, y: 182, w: 190, h: 46, s: 1, color: '#7a6450' },
        { kind: 'wall', x: 905, y: 182, w: 150, h: 46, s: 1, color: '#7a6450' },
        { kind: 'truck', pale: true, wash: 0.55, tone: 'town', color: 'white', x: 760, y: 190, s: 0.28 },
        { kind: 'runwaylight', color: '#4da3ff', x: 792, y: 145, s: 0.8 },
        { kind: 'truck', tone: 'town', color: 'green', x: 130, y: 290, s: 0.27 },
        { kind: 'paletruck', tone: 'enemy', wash: 0.6, windows: true, x: 300, y: 290, s: 0.27 },
        { kind: 'rope', x: 202, y: 278, to: [230, 278], taut: true },
        { kind: 'truck', tone: 'friend', x: 530, y: 290, s: 0.27 },
        { kind: 'paletruck', tone: 'enemy', wash: 0.7, windows: true, x: 700, y: 290, s: 0.27 },
        { kind: 'rope', x: 602, y: 278, to: [630, 278], taut: true },
        { kind: 'truck', tone: 'town', color: 'blue', x: 900, y: 290, s: 0.27 },
        { kind: 'truck', tone: 'friend', x: 182, y: 452, s: 0.62, driver: true },
        { kind: 'paletruck', tone: 'enemy', wash: 0.25, x: 784, y: 452, s: 0.62, driver: true },
        { kind: 'rope', x: 292, y: 292, to: [624, 320], taut: true },
        { kind: 'person', pose: 'climb', tone: 'player', x: 455, y: 401, s: 0.74, h: 1, seed: 'jan' }
      ],
      fx: [
        { kind: 'glow', x: 792, y: 124, r: 34, color: '#4da3ff' },
        { kind: 'smoke', x: 70, y: 440, s: 0.6, dir: 'left' }
      ],
      arrows: [{ from: [410, 446], to: [560, 450], label: 'hand over hand', bend: 0, tone: 'player', labelAt: 'below' }, { from: [700, 494], to: [900, 494], label: 'rolls on', bend: 0, tone: 'enemy', labelAt: 'below' }],
      notes: [{ x: 180, y: 140, text: 'clay runs off', to: [300, 226] }, { x: 560, y: 34, text: 'hospital truck at the gate', to: [762, 120] }],
      hud: [{ x: 24, y: 22, text: 'Strip: twelve trucks hooked', tone: 'player' }, { x: 24, y: 68, text: 'Column still moving: 1', tone: 'enemy' }]
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
