// The shots of the trailer: for every mission the moments (`when`) and the cameras that look on (film.js). x and z are places on the map, heights are metres above the ground.
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  column = (G) => G.run()?.data.s01?.column ?? [],
  truck = (i) => (G) => G.run()?.cars.get('column' + i),
  /** beside the hero, the wolf, a truck or somebody by name */ hero = (a, b, hand) => (G) =>
    G.beside(
      () => G.P.root.position,
      () => G.P.root.rotation.y,
      a,
      b,
      hand,
    ),
  wolf = (a, b, hand) => (G) =>
    G.beside(
      () => G.wolf().root.position,
      () => G.wolf().yaw,
      a,
      b,
      hand,
    ),
  car = (i, a, b, hand) => (G) =>
    G.beside(
      () => truck(i)(G).position,
      () => truck(i)(G).yaw,
      a,
      b,
      hand,
    ),
  foe = (a, b, hand) => (G) => {
    const q = G.men(80)[0];
    return G.beside(
      () => q.position,
      () => q.yaw,
      a,
      b,
      hand,
    );
  },
  rail =
    (...l) =>
    (G) =>
      G.dolly(...l),
  own = (w) => (G) => G.own(w),
  hunter = (G) => G.g.vehicles.list.filter((v) => /^pick/.test(v.id)).sort((a, b) => flat(a.position, G.P.position) - flat(b.position, G.P.position))[0],
  near = (G, x, z, r) => flat(G.P.position, { x, z }) < r,
  /** the game's own scene, whole */ scene = (name, step, when, secs, w = 1.3) => ({ name, in: step, when, secs, cams: { own: own(w) } });
export const REELS = {
  /** The night they came: the trucks, the river, the burning bazaar. */
  night: {
    query: 'mission=s01_night&step=1',
    bot: '01_night',
    shots: [
      {
        name: 'trucks',
        in: 'road',
        when: ({ G }) => column(G)[0]?.position.z > -282,
        /* the headlights are drawn for the game's camera: here for one that stands before them */ set: (G) => {
          const n = G.run().data.s01,
            draw = n.beams.bind(n),
            c = G.g.camera.position;
          n.beams = (l, v) => {
            const was = c.clone(),
              cone = l.cone;
            c.set(-309, G.ground(-309, -200) + 1, -200);
            l.cone = (...a) => cone.call(l, ...a.slice(0, 6), a[6] * 0.35);
            draw(l, v);
            l.cone = cone;
            c.copy(was);
          };
        },
        secs: 5,
        cams: {
          low: rail([-306.6, 0.3, -238], [-306.6, 0.3, -238], [-311.5, 1, -262], [-309, 1.4, -245], [58, 58], 1.6),
          line: rail([-308.6, 1.3, -196], [-308.6, 1.1, -196], [-312.6, 1.4, -270], [-311.4, 1.4, -240], [17, 17], 0.4),
          front: car(0, [9, 1.5, 0.5, 0, 0, 0.9, 40], [6.5, 1, 0.4, 0, 0, 0.9, 40], 1.8),
          back: car(2, [-7, 1.2, 1.5, 12, 0, 1, 44], [-5.5, 0.4, 1.5, 12, 0, 1, 44], 1.4),
        },
      },
      {
        name: 'hide',
        in: 'road',
        when: ({ G }) => column(G).some((v) => v.id === 'column2' && v.position.z > -173.2),
        secs: 8,
        cams: {
          face: hero([0.9, 0.45, 1.55, 0, 0, 1.55, 34], [0.75, 0.4, 1.55, 0, 0, 1.55, 34]),
          back: hero([-1.6, -0.5, 1.6, 4, 0, 1.2, 46], [-1.4, -0.4, 1.6, 4, 0, 1.2, 46]),
          street: rail([-316.5, 0.6, -156], [-316, 0.6, -156.5], [-310, 1.1, -172], [-310, 1.2, -168], [44, 44]),
        },
      },
      {
        name: 'river',
        in: 'river',
        when: ({ s }) => s > 44,
        secs: 5,
        cams: {
          face: wolf([1.35, 0.35, 0.75, 0.3, 0, 0.72, 34], [1.2, 0.3, 0.72, 0.3, 0, 0.72, 34]),
          low: wolf([3.4, 1, 0.3, 0, 0, 0.6, 40], [2.6, 0.8, 0.3, 0, 0, 0.6, 40]),
        },
      },
      {
        name: 'flee',
        in: 'bazaar',
        when: ({ G }) => G.P.position.x > -206,
        secs: 5,
        cams: {
          a: rail([-172, 0.5, -122], [-172, 0.6, -122], [-150, 1.5, -139], [-152, 1.5, -137], [44, 44], 1.6),
          b: rail([-186, 0.8, -112], [-185, 0.8, -113], [-160, 1.6, -132], [-160, 1.6, -132], [32, 32], 1.4),
        },
      },
      {
        name: 'run',
        in: 'bazaar',
        when: ({ G, s }) => s > 3 && G.P.position.x > -196,
        secs: 5,
        cams: {
          front: hero([3.6, 0.7, 1.1, 0, 0, 1.15, 46], [3, 0.4, 1, 0, 0, 1.2, 46], 1.6),
          back: hero([-3.2, 0.8, 0.8, 6, 0, 1.5, 50], [-2.8, 0.5, 0.8, 6, 0, 1.6, 50], 1.6),
          wolf: wolf([2.8, 0.7, 0.45, 0, 0, 0.6, 42], [2.4, 0.4, 0.4, 0, 0, 0.6, 42], 1.4),
        },
      },
      {
        name: 'blast',
        in: 'bazaar',
        when: ({ G }) => near(G, -125.9, -155.4, 20),
        secs: 6,
        cams: {
          behind: hero([-3.4, -1, 1, 6, 0.6, 1.8, 52], [-3, -0.8, 0.9, 6, 0.6, 1.8, 52], 1.8),
          front: hero([4.2, 1.2, 0.8, 0, 0, 1.3, 50], [3.4, 1, 0.8, 0, 0, 1.3, 50], 1.8),
          house: rail([-114, 0.5, -146], [-115.5, 0.5, -148], [-123.6, 2.6, -160.9], [-123.6, 2.2, -160], [50, 50], 1.6),
          high: rail([-152, 9, -136], [-149, 8, -138], [-122, 1.5, -160], [-122, 1.5, -160], [44, 44], 0.5),
        },
      },
      scene('beam', 'bazaar', ({ G, s }) => s > 20 && G.B.scene(), 8),
      scene('box', 'bazaar', ({ G }) => G.B.scene() && G.g.camera.fov < 36.5, 4),
    ],
  },
  /** With three bullets through the burning street. */
  patrol: {
    query: 'mission=s01_night&step=4',
    bot: '01_night',
    shots: [
      {
        name: 'fight',
        in: 'patrol',
        when: ({ G, s }) => s > 6 && G.men(45).length > 0 && G.fired(),
        secs: 7,
        cams: {
          own: own(1.25),
          front: hero([2.2, 0.8, 1.2, 0, 0, 1.4, 44], [1.9, 0.6, 1.2, 0, 0, 1.4, 44], 1.4),
          over: hero([-1.7, -0.75, 1.65, 9, 0, 1.2, 48], [-1.5, -0.65, 1.65, 9, 0, 1.2, 48], 1.4),
          foe: foe([3.2, 0.9, 1.1, 0, 0, 1.2, 44], [2.7, 0.6, 1.1, 0, 0, 1.2, 44], 1.4),
          wolf: wolf([2.8, 0.7, 0.45, 0, 0, 0.6, 42], [2.4, 0.4, 0.4, 0, 0, 0.6, 42], 1.4),
        },
      },
      {
        name: 'leap',
        in: 'patrol',
        when: ({ G }) => G.wolf()?.speed > 3.5 && G.men(60).some((q) => flat(q.position, G.wolf().root.position) < 7),
        secs: 5,
        cams: {
          front: wolf([3.4, 1.2, 0.5, 0, 0, 0.7, 48], [3, 1, 0.5, 0, 0, 0.9, 48], 1.4),
          side: wolf([1, 3.6, 0.7, 1, 0, 0.9, 48], [1, 3.2, 0.7, 1, 0, 0.9, 48], 1.4),
          back: wolf([-3, 0.6, 0.8, 4, 0, 1, 50], [-2.6, 0.4, 0.8, 4, 0, 1, 50], 1.4),
        },
      },
      {
        name: 'fight2',
        in: 'patrol',
        when: ({ G, w }) => w > 25 && G.men(45).length > 0 && G.fired(),
        secs: 7,
        cams: {
          own: own(1.25),
          front: hero([1.7, -0.6, 1.3, 0, 0, 1.45, 40], [1.5, -0.5, 1.3, 0, 0, 1.45, 40], 1.4),
          low: hero([-2.4, 0.9, 0.4, 9, 0, 1.6, 50], [-2.1, 0.8, 0.4, 9, 0, 1.6, 50], 1.4),
          foe: foe([-2, 0.8, 1.6, 8, 0, 1.2, 46], [-1.8, 0.7, 1.6, 8, 0, 1.2, 46], 1.4),
        },
      },
      {
        name: 'home',
        in: 'patrol',
        when: ({ G }) => G.P.position.x > -92,
        secs: 6,
        cams: {
          front: hero([3.8, 0.6, 0.9, 0, 0, 1.25, 46], [3.1, 0.3, 0.9, 0, 0, 1.3, 46], 1.6),
          side: hero([0.8, 3.6, 0.9, 0.8, 0, 1.2, 46], [0.8, 3.2, 0.9, 0.8, 0, 1.2, 46], 1.4),
          back: hero([-3.2, 0.8, 0.8, 6, 0, 1.5, 50], [-2.8, 0.5, 0.8, 6, 0, 1.6, 50], 1.6),
        },
      },
    ],
  },
  /** The lane behind the bazaar: hand to hand, and Farhad is led away. */
  gate: {
    query: 'mission=s01_night&step=5',
    bot: '01_night',
    shots: [
      {
        name: 'fists',
        in: 'gate',
        when: ({ G }) => G.men(2.6).length > 0,
        secs: 8,
        cams: {
          side: hero([0.9, 2.6, 1.3, 0.9, 0, 1.3, 46], [0.9, 2.2, 1.3, 0.9, 0, 1.3, 46], 1.6),
          face: hero([2.4, 1.3, 1.4, 0.5, 0, 1.4, 44], [2.1, 1.1, 1.4, 0.5, 0, 1.4, 44], 1.6),
        },
      },
      /* the arrest: seconds since the step began */ ...Object.entries({
        blow: [18.6, 3.4],
        arman: [28, 2.6],
        jawad: [47, 2.6],
        glass: [59.8, 2.8],
        led: [63.4, 2.4],
        ground: [70, 4],
      }).map(([name, [at, secs]]) => scene(name, 'taken', ({ s }) => s > at, secs)),
      {
        name: 'name',
        in: 'fire',
        when: ({ G }) => G.B.scene() && G.g.camera.position.y - G.P.position.y > 9,
        secs: 9,
        cams: {
          wide: own(1.3),
          street: rail([-163, 11, -116], [-158, 19, -112], [-112, 4, -166], [-108, 5, -170], [46, 46], 0.4),
        },
      },
    ],
  },
  /** Dusk on the road north: he stands on the bed of a truck, two pickups with guns behind him. */
  road: {
    query: 'mission=s04_road&step=5',
    bot: '04_road',
    shots: ['chase', 'chase2'].map((name, i) => ({
      name,
      in: 'home',
      when: ({ step, s, w, G }) => (i ? w > 14 : s > 3) && G.fired(),
      secs: 6,
      cams: {
        own: own(1.25),
        front: hero([2, 0.9, 1.3, 0, 0, 1.4, 44], [1.7, 0.7, 1.3, 0, 0, 1.4, 44], 1.6),
        over: hero([-1.8, -0.8, 1.8, 12, 0, 0.6, 46], [-1.6, -0.7, 1.7, 12, 0, 0.6, 46], 1.6),
        pick: (G) =>
          G.beside(
            () => hunter(G).position,
            () => hunter(G).yaw,
            [7, 1.6, 0.6, 0, 0, 1, 44],
            [5, 1.3, 0.6, 0, 0, 1, 44],
            1.8,
          ),
        tail: (G) =>
          G.beside(
            () => hunter(G).position,
            () => hunter(G).yaw,
            [-7, 1.4, 1.9, 14, 0, 1, 46],
            [-6, 1, 1.9, 14, 0, 1, 46],
            1.6,
          ),
        truck: (G) =>
          G.beside(
            () => G.car('car').position,
            () => G.car('car').yaw,
            [4, 6.5, 1, -2, 0, 1.6, 50],
            [-1, 6, 1, -2, 0, 1.6, 50],
            1.4,
          ),
      },
    })),
  },
  /** Three Hills: the fights by lamp light. */
  hills: {
    query: 'mission=s10_hills&step=2',
    bot: '10_hills',
    shots: [
      ...['second', 'third', 'wave2'].map((name) => ({
        name,
        in: name,
        when: ({ step, s, G }) => s > 4 && G.men(60).length > 0 && G.fired(),
        secs: 6,
        cams: {
          own: own(1.25),
          front: hero([2, 0.8, 1.25, 0, 0, 1.4, 44], [1.7, 0.6, 1.25, 0, 0, 1.4, 44], 1.4),
          over: hero([-1.7, -0.75, 1.65, 9, 0, 1.2, 48], [-1.5, -0.65, 1.65, 9, 0, 1.2, 48], 1.4),
          foe: foe([3, 0.9, 1.1, 0, 0, 1.2, 44], [2.5, 0.6, 1.1, 0, 0, 1.2, 44], 1.4),
        },
      })),
      {
        name: 'dawn',
        in: 'dawn',
        when: ({ s }) => s > 11,
        secs: 5,
        cams: {
          face: hero([1.5, 0.6, 1.55, 0, 0, 1.55, 34], [1.2, 0.5, 1.55, 0, 0, 1.55, 34]),
          close: hero([0.75, 0.42, 1.6, 0, 0, 1.6, 30], [0.65, 0.36, 1.6, 0, 0, 1.6, 30]),
        },
      },
      { name: 'cliff', in: 'dawn', when: ({ s }) => s > 22.7, secs: 3.2, cams: { own: own(1.2) } },
    ],
  },
  /** Twenty-three people on one rope, in the dust. */
  dust: {
    query: 'mission=s08_dust&step=1',
    bot: '08_dust',
    shots: [
      {
        name: 'rope',
        in: 'walk',
        when: ({ s }) => s > 8,
        secs: 6,
        cams: {
          front: hero([3.4, 0.7, 1, 0, 0, 1.2, 40], [2.8, 0.5, 1, 0, 0, 1.25, 40], 0.8),
          line: hero([4, 7, 1.2, -3, 0, 1, 40], [3, 6.4, 1.2, -3, 0, 1, 40], 0.6),
          wolf: wolf([2.2, 0.6, 0.45, 0, 0, 0.6, 36], [1.9, 0.4, 0.4, 0, 0, 0.62, 36], 0.8),
        },
      },
    ],
  },
  /** Lamps and coats on sticks: thirty lamps below the Red City. */
  zuhak: {
    query: 'mission=s13_zuhak&step=3',
    bot: '13_zuhak',
    shots: [
      {
        name: 'lamps',
        in: 'scouts',
        when: ({ s }) => s > 45,
        secs: 6,
        cams: {
          front: hero([3.6, 0.7, 1, 0, 0, 1.2, 44], [3, 0.5, 1, 0, 0, 1.25, 44], 1.4),
          back: hero([-3.4, 0.9, 1, 8, 0, 1.4, 46], [-3, 0.6, 1, 8, 0, 1.4, 46], 1.4),
          wolf: wolf([2.8, 0.7, 0.45, 0, 0, 0.6, 42], [2.4, 0.4, 0.4, 0, 0, 0.6, 42], 1.4),
        },
      },
    ],
  },
};
