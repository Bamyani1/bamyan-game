/* Story C, "Tak Tak (Knock, Knock)": the six storyboard panels, in the order of the storyboard list in data/plan_C.json.
   Each entry is a spec for BBoard.panel(). The extra keys n, title, place, caption are for the page, the kit ignores them.
   One code for sound in all six: a pale ring = a noise, a turquoise ring = Jan covered ("green"), a red ring = Jan heard,
   an ochre ring = our own noise, the red wedge = the ground a horn listens to. */
(function (root) {
  var BOARDS = root.BOARDS = root.BOARDS || {};
  var VEST = '#e8762c', WAND = '#ff9a3c';          // Jan's airport vest and his two lit wands
  function ears(x, y, s) {                         // a Listener who presses both hands on the ear cups
    return { kind: 'person', pose: 'front', armR: [126, 126], armL: [126, 126], tone: 'enemy', look: 'earcups', x: x, y: y, s: s };
  }

  BOARDS.C = [

    /* 1. The opening. Dusk in the bazaar: every noise has a ring, and so has Jan's pickup. */
    {
      n: 1, title: 'The loud bazaar', place: 'Bamyan bazaar', caption: 'By day Bamyan is the loudest town in the country. Nobody tells you why.',
      alt: 'Dusk in the Bamyan bazaar. Jan leans out of an old pickup with six potato sacks, one of them leaking earth. A tinsmith hammers, a seller shouts and a generator runs, and each noise has a pale ring on the ground. Behind the shops stands the cliff with its two empty niches.',
      time: 'dusk', weather: 'clear', light: 'left', ground: { kind: 'street', horizon: 336 },
      back: [
        { kind: 'cliff', y: 215, h: 150, niche: 'both', nicheX: [0.45, 0.8] },
        { kind: 'bazaar', y: 352, h: 150, lit: true, wires: false }
      ],
      items: [
        { kind: 'person', pose: 'hammer', tone: 'friend', x: 112, y: 398, s: 0.82, lamplit: true },
        { kind: 'anvil', x: 156, y: 400, s: 0.9, lamplit: true },
        { kind: 'person', pose: 'stand', tone: 'town', woman: true, x: 238, y: 392, s: 0.76 },
        { kind: 'person', pose: 'walk', tone: 'town', x: 312, y: 396, s: 0.78, flip: true },
        { kind: 'stall', x: 470, y: 392, s: 0.62, lit: true, color: 'turquoise' },
        { kind: 'person', pose: 'back', tone: 'town', woman: true, x: 424, y: 400, s: 0.78 },
        { kind: 'person', pose: 'point', tone: 'town', x: 598, y: 400, s: 0.8, lamplit: true },
        { kind: 'person', pose: 'up', tone: 'friend', x: 686, y: 404, s: 0.82 },
        { kind: 'person', pose: 'carry', tone: 'town', x: 752, y: 394, s: 0.76 },
        { kind: 'crate', x: 812, y: 400, s: 1.1 },
        { kind: 'person', pose: 'kneel', tone: 'town', x: 866, y: 402, s: 0.8, flip: true },
        { kind: 'pickup', tone: 'friend', x: 360, y: 500, s: 1.1, lights: true, leaner: { tone: 'player' } },
        { kind: 'sacks', n: 5, leak: true, flip: true, x: 274, y: 412, s: 1.1, shadow: false },
        { kind: 'person', pose: 'walk', tone: 'town', woman: true, x: 772, y: 508, s: 1, flip: true },
        { kind: 'person', pose: 'carry', tone: 'town', x: 872, y: 524, s: 1.05, flip: true }
      ],
      fx: [
        { kind: 'ring', x: 150, y: 404, r: 118, n: 3, tone: 'town' },
        { kind: 'ring', x: 610, y: 406, r: 92, n: 2, tone: 'town' },
        { kind: 'ring', x: 812, y: 404, r: 96, n: 3, tone: 'town' },
        { kind: 'ring', x: 362, y: 500, r: 215, n: 2, tone: 'player' },
        { kind: 'sparks', x: 158, y: 362, s: 0.8 },
        { kind: 'smoke', x: 812, y: 356, s: 0.4, dir: 'right' }
      ],
      arrows: [{ from: [574, 478], to: [680, 478], label: 'slow', bend: 0 }],
      notes: [
        { x: 14, y: 494, text: 'a sack leaks', to: [194, 402] },
        { x: 700, y: 284, text: 'generator', to: [812, 362] }
      ],
      hud: [{ x: 24, y: 22, text: 'White sound rings', tone: 'town' }, { x: 24, y: 68, text: 'Press H to greet', tone: 'player' }]
    },

    /* 2. The menace. The engine is shot dead, a Listener stands close, the horn turns, the telephone rings. */
    {
      n: 2, title: 'Three minutes', place: "Haji Murad's depot, Bamyan", caption: 'A soft voice says your name, and which ear is the deaf one.',
      alt: 'Dusk in a depot yard. Jan crouches behind potato sacks with a small red ring round him. A Listener with ear cups and a rifle stands close by with his back turned. The pickup steams from its bonnet. Behind it a gun truck with a big tin horn turns its red listening wedge towards the sacks. A black telephone on the wall rings.',
      time: 'dusk', weather: 'clear', light: 'left', ground: { kind: 'yard', horizon: 330 },
      back: [{ kind: 'cliff', x0: 450, x1: 1000, y: 338, h: 150, niche: 'none' }],
      items: [
        { kind: 'wall', x: 215, y: 352, w: 560, h: 232, s: 1, door: true, shadow: false },
        { kind: 'telephone', table: false, ring: true, x: 398, y: 246, s: 2.2, shadow: false },
        { kind: 'gunpickup', look: 'earcups', x: 806, y: 388, s: 0.66, flip: true },
        { kind: 'horn', tone: 'enemy', aim: 25, x: 832, y: 336, s: 0.66, flip: true, shadow: false },
        { kind: 'pickup', tone: 'friend', x: 640, y: 462, s: 0.9, flip: true },
        { kind: 'person', pose: 'stand', hold: 'rifle', tone: 'enemy', look: 'earcups', x: 404, y: 506, s: 1.25 },
        { kind: 'person', pose: 'crouch', tone: 'player', x: 172, y: 508, s: 1.25 },
        { kind: 'sacks', n: 5, x: 236, y: 526, s: 1.5 }
      ],
      fx: [
        { kind: 'glow', x: 398, y: 222, r: 80 },
        { kind: 'steam', x: 512, y: 388, s: 1 },
        { kind: 'wedge', x: 742, y: 396, dir: 150, len: 380, spread: 26 },
        { kind: 'ring', x: 178, y: 507, r: 78, n: 2, tone: 'enemy' },
        { kind: 'clock', x: 806, y: 22, text: '0:00' }
      ],
      arrows: [{ from: [690, 214], to: [612, 262], label: 'turns', bend: 16, tone: 'enemy' }],
      notes: [
        { x: 520, y: 128, text: 'the telephone rings', to: [446, 204] },
        { x: 560, y: 492, text: 'engine shot dead', to: [520, 404] }
      ],
      hud: [{ x: 24, y: 22, text: 'Breath bar', tone: 'player' }, { x: 24, y: 68, text: 'Your ring: small, red', tone: 'enemy' }]
    },

    /* 3. The special idea in play. The hammer's wide ring covers Jan's small ring: fire on the blow. */
    {
      n: 3, title: 'Fire on the blow', place: 'Bus station, Bamyan', caption: 'A shot inside a hammer blow is only a hammer blow.',
      alt: 'Night at the bus station. In front, Jan leans on a low wall and fires his rifle. At the back a tinsmith brings his hammer down at his lit door, with sparks, and wide pale rings spread from the blow over the whole yard. Jan has a small turquoise ring inside them. A horn truck listens only towards the hammer. A guard with ear cups stands beside it. Haji Murad sits at the window of a lit bus.',
      time: 'night', weather: 'clear', light: 'right', ground: { kind: 'yard', paved: true, horizon: 258 },
      back: ['stars', { kind: 'moon', x: 896, y: 56, r: 20 }, { kind: 'cliff', y: 264, h: 118, niche: 'both', nicheX: [0.47, 0.74] }],
      items: [
        { kind: 'wall', x: 852, y: 372, w: 300, h: 180, s: 0.72 },
        { kind: 'door', x: 874, y: 372, s: 0.74, open: 1, lit: true },
        { kind: 'bus', tone: 'town', x: 215, y: 330, s: 0.6, lit: true, rack: false },
        { kind: 'person', pose: 'front', half: true, tone: 'friend', headwear: 'turban', headCol: 'white', beard: 'white', x: 207, y: 250, s: 0.62, lamplit: true },
        { kind: 'horntruck', x: 560, y: 356, s: 0.56, aim: 15 },
        { kind: 'person', pose: 'hammer', tone: 'friend', x: 774, y: 426, s: 0.9, lamplit: true },
        { kind: 'anvil', x: 824, y: 428, s: 0.95, lamplit: true },
        { kind: 'person', pose: 'stand', hold: 'rifle', tone: 'enemy', look: 'earcups', x: 500, y: 472, s: 0.92, flip: true },
        { kind: 'wall', x: 230, y: 548, w: 470, h: 70, s: 1 },
        { kind: 'person', pose: 'lean', hold: 'rifle', tone: 'player', h: 1, x: 120, y: 560, s: 2.6, rot: -12, lamplit: true }
      ],
      fx: [
        { kind: 'wedge', x: 530, y: 360, dir: 35, len: 390, spread: 24 },
        { kind: 'ring', x: 818, y: 432, r: 125, n: 1, flat: 0.3, tone: 'town' },
        { kind: 'ring', x: 795, y: 464, r: 400, n: 1, flat: 0.245, tone: 'town' },
        { kind: 'ring', x: 745, y: 514, r: 810, n: 1, flat: 0.2, tone: 'town' },
        { kind: 'ring', x: 165, y: 517, r: 105, n: 2, flat: 0.28, tone: 'player' },
        { kind: 'sparks', x: 828, y: 386, s: 0.9 },
        { kind: 'flash', x: 313, y: 455, dir: -13, s: 2.2 }
      ],
      arrows: [
        { from: [762, 296], to: [822, 368], label: 'the blow', bend: -20 },
        { from: [404, 438], to: [478, 422], dash: true, tone: 'player', bend: 0 }
      ],
      notes: [
        { x: 60, y: 140, text: 'Haji Murad', to: [207, 214] },
        { x: 470, y: 104, text: 'the horn hears a hammer', to: [540, 214] },
        { x: 440, y: 494, text: 'the hammer ring', to: [398, 470] }
      ],
      hud: [{ x: 24, y: 22, text: 'Your ring turns green', tone: 'player' }]
    },

    /* 4. How Bamyan is freed. The first engine starts at the tea house, a hundred answer, the gun trucks scatter. */
    {
      n: 4, title: 'Every engine', place: "Kaka Qurban's tea house, Bamyan", caption: 'One engine after dark is answered in three minutes. Nobody can answer a hundred.',
      alt: 'Night, seen from above the valley. In front Jan sits in the pickup outside the lit tea house and Kaka holds a lamp. A clock over the pickup shows 3:00. All over the dark valley tractors, motorbikes, trucks and houses switch on lights, each with its own small clock. At the far airport five gun trucks drive out in five directions.',
      time: 'night', weather: 'clear', light: 'left', ground: { kind: 'valley', horizon: 176 },
      back: ['stars', { kind: 'mountains', y: 178, h: 86 }, { kind: 'cliff', y: 182, h: 70, niche: 'both', nicheX: [0.3, 0.52] }],
      items: [
        { kind: 'house', x: 734, y: 208, s: 0.2, w: 380, lit: true },
        { kind: 'row', of: { kind: 'runwaylight' }, n: 7, x: 640, dx: 46, y: 218, s: 0.5 },
        { kind: 'tractor', tone: 'town', x: 90, y: 230, s: 0.3, lights: true },
        { kind: 'gunpickup', look: 'earcups', x: 580, y: 234, s: 0.28, flip: true, lights: true },
        { kind: 'gunpickup', look: 'earcups', x: 930, y: 232, s: 0.28, lights: true },
        { kind: 'motorbike', tone: 'town', x: 240, y: 244, s: 0.36, flip: true, lights: true },
        { kind: 'truck', tone: 'friend', x: 400, y: 258, s: 0.3, lights: true },
        { kind: 'gunpickup', look: 'earcups', view: 'q', x: 660, y: 258, s: 0.34, flip: true, lights: true },
        { kind: 'gunpickup', look: 'earcups', view: 'q', x: 862, y: 258, s: 0.34, lights: true },
        { kind: 'gunpickup', look: 'earcups', view: 'front', x: 760, y: 270, s: 0.38, lights: true },
        { kind: 'tractor', tone: 'friend', x: 280, y: 320, s: 0.5, lights: true },
        { kind: 'minibus', tone: 'town', x: 470, y: 336, s: 0.5, flip: true, lights: true },
        { kind: 'motorbike', tone: 'town', x: 660, y: 352, s: 0.58, flip: true, lights: true },
        { kind: 'pickup', tone: 'town', x: 800, y: 392, s: 0.62, flip: true, lights: true },
        { kind: 'house', x: 115, y: 506, s: 0.8, lit: true },
        { kind: 'person', pose: 'stand', hold: 'lamp', tone: 'friend', headwear: 'turban', x: 292, y: 518, s: 1.08 },
        { kind: 'pickup', tone: 'friend', x: 520, y: 512, s: 1, lights: true, lamplit: true, leaner: { tone: 'player' } }
      ],
      fx: [
        { kind: 'lights', from: [20, 202], to: [540, 212], n: 9, jitter: 12, r: 2.6 },
        { kind: 'lights', from: [130, 280], to: [940, 306], n: 8, jitter: 26, r: 3 },
        { kind: 'lights', from: [300, 372], to: [950, 430], n: 4, jitter: 30, r: 3.4 },
        { kind: 'ring', x: 520, y: 514, r: 230, n: 3, tone: 'player' },
        { kind: 'clock', x: 57, y: 155, text: '3:00', size: 16 },
        { kind: 'clock', x: 207, y: 176, text: '3:00', size: 16 },
        { kind: 'clock', x: 367, y: 148, text: '3:00', size: 16 },
        { kind: 'clock', x: 247, y: 214, text: '3:00', size: 16 },
        { kind: 'clock', x: 437, y: 237, text: '3:00', size: 16 },
        { kind: 'clock', x: 627, y: 262, text: '3:00', size: 16 },
        { kind: 'clock', x: 767, y: 288, text: '3:00', size: 16 },
        { kind: 'clock', x: 462, y: 342, text: '3:00', size: 26 }
      ],
      arrows: [
        { from: [628, 284], to: [556, 320], tone: 'enemy' },
        { from: [894, 282], to: [946, 322], tone: 'enemy' }
      ],
      notes: [
        { x: 560, y: 108, text: 'gun trucks leave', to: [672, 214] },
        { x: 800, y: 132, text: 'airport', to: [752, 196] },
        { x: 14, y: 292, text: 'tea house', to: [70, 356] }
      ],
      hud: [{ x: 24, y: 22, text: 'One clock becomes a hundred', tone: 'friend' }]
    },

    /* 5. A later city. In the roar of the cement works there are no rings: Jan gives the order with his arms. */
    {
      n: 5, title: 'Start the Mill', place: 'Cement factory, Pul-e Khumri', caption: 'In the roar nobody hears an order. He gives it the way he did at the airport.',
      alt: 'Dusk and dust at the cement works. Jan stands in front, seen from behind in an orange vest, with both arms raised and a lit wand in each hand. Five miners with cap lamps run across the pale yard towards the lit kiln hall. The chimney smokes. Listeners press their hands on their ear cups beside a horn truck that hears nothing.',
      time: 'dusk', weather: 'dust', light: 'left', ground: { kind: 'snow', horizon: 262 },
      back: [{ kind: 'cement', x: 600, y: 270, s: 0.92 }],
      items: [
        { kind: 'row', of: { kind: 'runwaylight', lit: false, shadow: false, fade: 0 }, n: 4, x: 314, dx: 26, y: 101, s: 1, each: [null, null, { lit: true }, null] },
        { kind: 'wall', x: 880, y: 330, w: 260, h: 190, s: 0.8 },
        { kind: 'shutter', x: 880, y: 330, w: 130, h: 130, s: 0.8, open: 0.85, lit: true },
        { kind: 'horntruck', x: 150, y: 318, s: 0.46, aim: 20 },
        ears(560, 322, 0.72),
        ears(640, 316, 0.7),
        ears(96, 388, 0.8),
        { kind: 'row', of: { kind: 'person', pose: 'run', hold: 'rifle', tone: 'friend', headwear: 'cap', headCol: '#2b2522', h: 1, lamplit: true }, n: 5, x: 430, dx: 86, y: 452, dy: -9, s: 0.86, ds: -0.02 },
        { kind: 'person', pose: 'up', view: 'back', tone: 'player', vest: VEST, h: 1, x: 300, y: 594, s: 2, lamplit: true },
        { kind: 'runwaylight', color: WAND, x: 263, y: 331, s: 1.5, rot: -10, shadow: false, fade: 0 },
        { kind: 'runwaylight', color: WAND, x: 337, y: 331, s: 1.5, rot: 10, shadow: false, fade: 0 }
      ],
      fx: [
        { kind: 'dust', x: 506, y: 452, dir: 'left', s: 0.3 },
        { kind: 'dust', x: 594, y: 442, dir: 'left', s: 0.3 },
        { kind: 'dust', x: 682, y: 432, dir: 'left', s: 0.28 },
        { kind: 'lights', from: [448, 368], to: [791, 340], n: 5, jitter: 0, r: 4.2 }
      ],
      arrows: [
        { from: [352, 280], to: [452, 318], label: 'Come', bend: -22, tone: 'player' },
        { from: [500, 486], to: [780, 452], label: 'to the kiln hall', bend: 0, labelAt: 'below' }
      ],
      notes: [
        { x: 20, y: 440, text: 'hands on ear cups', to: [96, 334] },
        { x: 790, y: 484, text: 'cement dust', to: [650, 428] }
      ],
      hud: [{ x: 24, y: 22, text: 'No rings at all', tone: 'town' }, { x: 24, y: 68, text: 'Squad lamp 3 lit', tone: 'friend' }, { x: 24, y: 114, text: 'Sign: Come', tone: 'player' }]
    },

    /* 6. The last battle. Every free town rings her hall: inside that noise the squads cross the yard. */
    {
      n: 6, title: 'Every line rings', place: 'Rail yard, end of the Hairatan line, east of Mazar-e Sharif', caption: 'She ignores a hundred engines now. She cannot ignore her own telephones.',
      alt: 'Night in a rail yard on the plain. In front, between two freight wagons, Jan gives an arm sign with two lit wands and five fighters crouch and run. Roya sits on a wagon roof with a telephone. Behind a stopped train stands a long shed with covered windows, ringed by gun trucks and a horn truck. Wide ochre rings spread from the shed: every bell inside rings.',
      time: 'night', weather: 'clear', light: 'right', ground: { kind: 'yard', horizon: 240 },
      back: ['stars', { kind: 'moon', x: 884, y: 58, r: 18 }, { kind: 'plain', y: 244 }, { kind: 'town', y: 246, x0: 0, x1: 250, lit: true, s: 0.6 }],
      items: [
        { kind: 'row', of: { kind: 'runwaylight', shadow: false, fade: 0 }, n: 7, x: 420, dx: 30, y: 64, s: 1, each: [null, null, null, null, { lit: false }, null, null] },
        { kind: 'wall', x: 612, y: 292, w: 700, h: 130, s: 0.8, color: 'felt', door: true, lamplit: true },
        { kind: 'row', of: { kind: 'shutter', w: 74, h: 50, open: 0, color: 'felt', lamplit: true }, n: 6, x: 392, dx: 88, y: 262, s: 0.8, skip: [2, 3] },
        { kind: 'rope', x: -6, y: 92, to: [336, 190], sag: 18, dash: false },
        { kind: 'rope', x: -6, y: 112, to: [336, 198], sag: 18, dash: false },
        { kind: 'rope', x: 966, y: 96, to: [888, 190], sag: 6, dash: false },
        { kind: 'rope', x: 150, y: 168, to: [150, 372], taut: true, dash: false },
        { kind: 'rope', x: 470, y: 168, to: [470, 322], taut: true, dash: false },
        { kind: 'rope', x: 908, y: 168, to: [908, 300], taut: true, dash: false },
        { kind: 'gunpickup', look: 'earcups', x: 436, y: 316, s: 0.42, flip: true },
        { kind: 'gunpickup', look: 'earcups', view: 'front', x: 556, y: 318, s: 0.42, lights: true },
        { kind: 'horntruck', x: 680, y: 326, s: 0.4, aim: 90 },
        { kind: 'gunpickup', look: 'earcups', view: 'front', x: 806, y: 318, s: 0.42, lights: true },
        { kind: 'gunpickup', look: 'earcups', x: 905, y: 330, s: 0.4 },
        { kind: 'train', tone: 'town', x: 110, y: 372, s: 0.4, n: 2, loco: true, lamplit: true },
        { kind: 'train', tone: 'town', x: 40, y: 540, s: 0.8, n: 1, types: ['box'], lamplit: true },
        { kind: 'train', tone: 'town', x: 920, y: 540, s: 0.8, n: 1, types: ['box'], lamplit: true },
        { kind: 'rope', x: 122, y: 314, to: [180, 163], sag: 0, dash: false },
        { kind: 'person', pose: 'sit', hold: 'telephone', woman: true, tone: 'friend', x: 110, y: 377, s: 1, lamplit: true },
        { kind: 'lamp', x: 166, y: 377, s: 1 },
        { kind: 'person', pose: 'crouch', hold: 'lamp', tone: 'friend', x: 270, y: 524, s: 1 },
        { kind: 'person', pose: 'aimcrouch', tone: 'friend', x: 340, y: 532, s: 1.05, lamplit: true },
        { kind: 'person', pose: 'up', view: 'back', tone: 'player', vest: VEST, h: 1, x: 440, y: 528, s: 1.1, lamplit: true },
        { kind: 'runwaylight', color: WAND, x: 420, y: 384, s: 0.9, rot: -10, shadow: false, fade: 0 },
        { kind: 'runwaylight', color: WAND, x: 460, y: 384, s: 0.9, rot: 10, shadow: false, fade: 0 },
        { kind: 'row', of: { kind: 'person', pose: 'run', hold: 'rifle', tone: 'friend', lamplit: true }, n: 3, x: 540, dx: 62, y: 530, dy: -6, s: 1 }
      ],
      fx: [
        { kind: 'lights', from: [150, 166], to: [150, 166], n: 1, r: 6 },
        { kind: 'lights', from: [470, 166], to: [470, 166], n: 1, r: 6 },
        { kind: 'lights', from: [908, 166], to: [908, 166], n: 1, r: 6 },
        { kind: 'glow', x: 150, y: 166, r: 90, color: '#ffd98a' },
        { kind: 'glow', x: 470, y: 166, r: 90, color: '#ffd98a' },
        { kind: 'glow', x: 908, y: 166, r: 90, color: '#ffd98a' },
        { kind: 'ring', x: 612, y: 300, r: 190, n: 1, flat: 0.16, tone: 'friend' },
        { kind: 'ring', x: 600, y: 345, r: 350, n: 1, flat: 0.25, tone: 'friend' },
        { kind: 'ring', x: 590, y: 400, r: 520, n: 1, flat: 0.3, tone: 'friend' },
        { kind: 'ring', x: 440, y: 530, r: 70, n: 2, flat: 0.28, tone: 'player' }
      ],
      arrows: [{ from: [650, 424], to: [790, 350], label: 'to the shed', bend: 26 }],
      notes: [
        { x: 16, y: 236, text: 'Roya', to: [112, 298] },
        { x: 540, y: 122, text: 'horns still', to: [646, 236] },
        { x: 180, y: 386, text: 'every bell rings', to: [256, 360] }
      ],
      hud: [{ x: 24, y: 22, text: 'Town bells: one is dark', tone: 'friend' }]
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
