// The shots of the trailer: for every mission the moments (`when`) and the cameras that look on (film.js). x and z are places on the map, heights are metres above the ground.
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  column = (G) => G.run()?.data.s01?.column ?? [],
  truck = (i) => (G) => G.run()?.cars.get("column" + i),
  /** beside the hero, the wolf, a truck or somebody by name */ hero =
    (a, b, hand) => (G) =>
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
  /** one of theirs, and the next one as soon as he is down */ foe =
    (a, b, hand) => (G) => {
      let q = null,
        at = null,
        gone = 0;
      return (k, s) => {
        if (!q || (!q.alive && s - gone > 0.8)) {
          q = G.men(80)[0] ?? q;
          gone = s;
          at = G.beside(
            () => q.position,
            () => q.yaw,
            a,
            b,
            hand,
          );
        } else if (q.alive) gone = s;
        return at(k, s);
      };
    },
  rail =
    (...l) =>
    (G) =>
      G.dolly(...l),
  mate = (G) => G.g.npcs.list.find((n) => n.id === "film0") ?? G.P,
  own = (w) => (G) => G.own(w),
  hunter = (G) =>
    G.g.vehicles.list
      .filter((v) => /^pick/.test(v.id))
      .sort(
        (a, b) =>
          flat(a.position, G.P.position) - flat(b.position, G.P.position),
      )[0],
  near = (G, x, z, r) => flat(G.P.position, { x, z }) < r,
  /** the game's own scene, whole */ scene = (
    name,
    step,
    when,
    secs,
    w = 1.3,
  ) => ({ name, in: step, when, secs, cams: { own: own(w) } }),
  walk = (G) => G.g.input.sim("KeyW", true),
  /** a place on its own, from one point to another */ view = (
    name,
    at,
    hour,
    a,
    b,
    la,
    lb,
    fov,
  ) => ({
    name,
    at,
    hour,
    secs: 3,
    free: true,
    cams: { fly: rail(a, b, la, lb, fov, 0) },
  }),
  arm = async (G, id, draw, one, n = 150) => {
    const { combat } = await import("/src/combat/index.ts");
    await combat(G.g).guns.give(id, { draw, spare: 500 });
    for (let i = 0; i < n; i++) await one();
  },
  /** Aims at the nearest of them and fires in bursts. */ shoot = (G, s) => {
    const m = G.g.input.mouse,
      c = G.P.camera,
      q = G.men(70)[0];
    G.P.health = G.P.maxHealth;
    G.calm();
    m.right = !!q;
    if (q) {
      const e = G.g.engine.camera,
        v = e.getWorldDirection(e.position.clone()),
        dx = q.position.x - e.position.x,
        dz = q.position.z - e.position.z,
        yaw = Math.atan2(dx, dz) - Math.atan2(v.x, v.z);
      c.yaw += Math.atan2(Math.sin(yaw), Math.cos(yaw)) * 0.2;
      c.pitch +=
        (Math.atan2(q.position.y + 1.15 - e.position.y, Math.hypot(dx, dz)) -
          Math.asin(v.y)) *
        0.2;
    }
    m.left = !!q && s % 0.9 < 0.45;
    if (m.left && !m.was) m.leftHit = true;
    m.was = m.left;
  },
  /** A fight by day: `us` beside him, `them` 14 to 34 metres ahead. */ fight =
    (us, them) => async (G, one) => {
      const [{ soldier }, { minds }] = await Promise.all([
          import("/src/combat/soldier.ts"),
          import("/src/combat/mind/index.ts"),
        ]),
        { g, P } = G,
        yaw = P.camera.yaw,
        men = [];
      g.npcs.setAmbient(0);
      g.vehicles.setTraffic(0);
      await arm(G, "ak", true, one, 60);
      for (let i = 0; i < us + them; i++) {
        const own = i < us,
          side = own
            ? (i % 2 ? 1 : -1) * (3 + i)
            : ((i - us) / Math.max(1, them - 1) - 0.5) * 26,
          far = own ? 2 + i : 14 + ((i * 7) % 20),
          x = P.position.x + Math.sin(yaw) * far + Math.cos(yaw) * side,
          z = P.position.z + Math.cos(yaw) * far - Math.sin(yaw) * side,
          n = g.npcs.spawn({
            id: "film" + i,
            model: own
              ? ["man_a", "man_c"][i % 2]
              : ["looter_a", "looter_b"][i % 2],
            look: own ? i + 3 : 50 + (i % 5),
            x,
            z,
            y: g.world.floorAt(x, z, G.ground(x, z) + 2),
            yaw: own ? yaw : yaw + Math.PI,
            story: true,
            health: 100,
          });
        for (let k = 0; k < 200 && !n.rig; k++) await one();
        men.push(
          soldier(g, n, {
            side: own ? "us" : "them",
            gun: ["ak", "pkm", "ak", "enfield"][i % 4],
            spare: 900,
            health: own ? 1e5 : 100,
          }),
        );
      }
      minds(g).set({ hot: true, sight: 80, back: false });
      minds(g).alarm();
      for (let i = 0; i < 100; i++)
        await one(() => ((P.health = P.maxHealth), i > 70 && shoot(G, 0.6)));
    };
export const REELS = {
  /** The night they came: the trucks, the river, the burning bazaar. */
  night: {
    query: "mission=s01_night&step=1",
    bot: "01_night",
    shots: [
      {
        name: "trucks",
        in: "road",
        when: ({ G }) => column(G)[0]?.position.z > -282,
        set: (G) => {
          const n = G.run().data.s01,
            draw = n.beams.bind(n);
          n.beams = (l, v) => {
            const { cone, field, flash } = l;
            l.cone = (...a) => cone.call(l, ...a.slice(0, 6), a[6] * 0.15);
            l.field = (...a) =>
              field.call(l, ...a.slice(0, 6), a[6] * 0.05, a[7]);
            /* the lamps of the car itself shine */ l.flash = () => {};
            draw(l, v);
            Object.assign(l, { cone, field, flash });
          };
        },
        /* the headlights turn to whoever looks: anew for every camera */ light:
          (G) => {
            G.run().data.s01.update(1e-5);
            /* the one real pair of lamps of the game, for the truck that comes at us */ const see =
                G.g.camera.position,
              v = column(G)
                .filter(
                  (q) =>
                    (see.x - q.position.x) * Math.sin(q.yaw) +
                      (see.z - q.position.z) * Math.cos(q.yaw) >
                    2.4,
                )
                .sort(
                  (a, b) =>
                    a.position.distanceTo(see) - b.position.distanceTo(see),
                )[0];
            if (!v) return;
            for (const q of column(G))
              q.vis.state(q.dust, 0, 1, 0.22, 0, q.mud, q.bare);
            const s = v.x.fx.spot;
            s.position.set(
              v.position.x + Math.sin(v.yaw) * 2.4,
              v.position.y + 0.9,
              v.position.z + Math.cos(v.yaw) * 2.4,
            );
            s.target.position.set(
              s.position.x + Math.sin(v.yaw) * 14,
              v.position.y + 0.4,
              s.position.z + Math.cos(v.yaw) * 14,
            );
            s.target.updateMatrixWorld();
            s.intensity = 1000;
          },
        secs: 5,
        cams: {
          low: rail(
            [-309.3, 0.25, -236],
            [-309.3, 0.25, -236],
            [-310.4, 1, -256],
            [-309.9, 1.1, -250],
            [50, 50],
            1.6,
          ),
          line: rail(
            [-305.9, 1.2, -182],
            [-305.9, 1, -182],
            [-309.4, 1.6, -250],
            [-308.8, 1.6, -240],
            [15, 15],
            0.4,
          ),
        },
      },
      {
        name: "hide",
        in: "road",
        when: ({ G }) =>
          column(G).some((v) => v.id === "column2" && v.position.z > -173.2),
        secs: 8,
        cams: {
          face: hero(
            [0.9, 0.45, 1.55, 0, 0, 1.55, 34],
            [0.75, 0.4, 1.55, 0, 0, 1.55, 34],
          ),
          back: hero(
            [-1.6, -0.5, 1.6, 4, 0, 1.2, 46],
            [-1.4, -0.4, 1.6, 4, 0, 1.2, 46],
          ),
          street: rail(
            [-316.5, 0.6, -156],
            [-316, 0.6, -156.5],
            [-310, 1.1, -172],
            [-310, 1.2, -168],
            [44, 44],
          ),
        },
      },
      {
        name: "river",
        in: "river",
        when: ({ s }) => s > 44,
        secs: 5,
        cams: {
          face: wolf(
            [1.35, 0.35, 0.75, 0.3, 0, 0.72, 34],
            [1.2, 0.3, 0.72, 0.3, 0, 0.72, 34],
          ),
          low: wolf(
            [3.4, 1, 0.3, 0, 0, 0.6, 40],
            [2.6, 0.8, 0.3, 0, 0, 0.6, 40],
          ),
        },
      },
      {
        name: "flee",
        in: "bazaar",
        when: ({ G }) => G.P.position.x > -206,
        secs: 5,
        cams: {
          a: rail(
            [-172, 0.5, -122],
            [-172, 0.6, -122],
            [-150, 1.5, -139],
            [-152, 1.5, -137],
            [44, 44],
            1.6,
          ),
          b: rail(
            [-186, 0.8, -112],
            [-185, 0.8, -113],
            [-160, 1.6, -132],
            [-160, 1.6, -132],
            [32, 32],
            1.4,
          ),
        },
      },
      {
        name: "run",
        in: "bazaar",
        when: ({ G, s }) => s > 3 && G.P.position.x > -196,
        secs: 5,
        cams: {
          front: hero(
            [3.6, 0.7, 1.1, 0, 0, 1.15, 46],
            [3, 0.4, 1, 0, 0, 1.2, 46],
            1.6,
          ),
          back: hero(
            [-3.2, 0.8, 0.8, 6, 0, 1.5, 50],
            [-2.8, 0.5, 0.8, 6, 0, 1.6, 50],
            1.6,
          ),
          wolf: wolf(
            [2.8, 0.7, 0.45, 0, 0, 0.6, 42],
            [2.4, 0.4, 0.4, 0, 0, 0.6, 42],
            1.4,
          ),
        },
      },
      {
        name: "blast",
        in: "bazaar",
        when: ({ G }) => near(G, -125.9, -155.4, 20),
        secs: 6,
        cams: {
          behind: hero(
            [-3.4, -1, 1, 6, 0.6, 1.8, 52],
            [-3, -0.8, 0.9, 6, 0.6, 1.8, 52],
            1.8,
          ),
          front: hero(
            [4.2, 1.2, 0.8, 0, 0, 1.3, 50],
            [3.4, 1, 0.8, 0, 0, 1.3, 50],
            1.8,
          ),
          house: rail(
            [-114, 0.5, -146],
            [-115.5, 0.5, -148],
            [-123.6, 2.6, -160.9],
            [-123.6, 2.2, -160],
            [50, 50],
            1.6,
          ),
          high: rail(
            [-152, 9, -136],
            [-149, 8, -138],
            [-122, 1.5, -160],
            [-122, 1.5, -160],
            [44, 44],
            0.5,
          ),
        },
      },
      scene("beam", "bazaar", ({ G, s }) => s > 20 && G.B.scene(), 8),
      scene(
        "box",
        "bazaar",
        ({ G }) => G.B.scene() && G.g.camera.fov < 36.5,
        4,
      ),
    ],
  },
  /** With three bullets through the burning street. */
  patrol: {
    query: "mission=s01_night&step=4",
    bot: "01_night",
    shots: [
      {
        name: "fight",
        in: "patrol",
        when: ({ G, s }) => s > 6 && G.men(45).length > 0 && G.fired(),
        secs: 7,
        cams: {
          own: own(1.25),
          foe: foe(
            [3.2, 0.9, 1.1, 0, 0, 1.2, 44],
            [2.7, 0.6, 1.1, 0, 0, 1.2, 44],
            1.4,
          ),
          wolf: wolf(
            [2.8, 0.7, 0.45, 0, 0, 0.6, 42],
            [2.4, 0.4, 0.4, 0, 0, 0.6, 42],
            1.4,
          ),
        },
      },
      {
        name: "leap",
        in: "patrol",
        when: ({ G }) =>
          G.wolf()?.speed > 3.5 &&
          G.men(60).some((q) => flat(q.position, G.wolf().root.position) < 7),
        secs: 3,
        cams: {
          side: wolf(
            [1, 3.6, 0.7, 1, 0, 0.9, 48],
            [1, 3.2, 0.7, 1, 0, 0.9, 48],
            1.4,
          ),
          back: wolf(
            [-3, 0.6, 0.8, 4, 0, 1, 50],
            [-2.6, 0.4, 0.8, 4, 0, 1, 50],
            1.4,
          ),
        },
      },
    ],
  },
  /** The lane behind the bazaar: hand to hand, and Farhad is led away. */
  gate: {
    query: "mission=s01_night&step=5",
    bot: "01_night",
    shots: [
      {
        name: "fists",
        in: "gate",
        when: ({ G }) => G.men(2.6).length > 0,
        secs: 8,
        cams: {
          side: hero(
            [0.9, 2.6, 1.3, 0.9, 0, 1.3, 46],
            [0.9, 2.2, 1.3, 0.9, 0, 1.3, 46],
            1.6,
          ),
          face: hero(
            [2.4, 1.3, 1.4, 0.5, 0, 1.4, 44],
            [2.1, 1.1, 1.4, 0.5, 0, 1.4, 44],
            1.6,
          ),
        },
      },
      /* the arrest: seconds since the step began */ ...Object.entries({
        blow: [18.6, 3.4],
        arman: [28, 2.6],
        jawad: [47, 2.6],
        glass: [59.8, 2.8],
        led: [63.4, 2.4],
        ground: [70, 4],
      }).map(([name, [at, secs]]) =>
        scene(name, "taken", ({ s }) => s > at, secs),
      ),
      {
        name: "name",
        in: "fire",
        when: ({ G }) =>
          G.B.scene() && G.g.camera.position.y - G.P.position.y > 9,
        secs: 9,
        cams: {
          wide: own(1.3),
          street: rail(
            [-163, 11, -116],
            [-158, 19, -112],
            [-112, 4, -166],
            [-108, 5, -170],
            [46, 46],
            0.4,
          ),
        },
      },
    ],
  },
  /** Dusk on the road north: he stands on the bed of a truck, two pickups with guns behind him. */
  road: {
    query: "mission=s04_road&step=5",
    bot: "04_road",
    shots: [
      {
        name: "chase",
        in: "home",
        when: ({ s, G }) => s > 3 && G.fired(),
        secs: 5,
        cams: {
          own: own(1.25),
          pick: (G) =>
            G.beside(
              () => hunter(G).position,
              () => hunter(G).yaw,
              [7, 1.6, 0.5, 0, 0, 1, 44],
              [4.6, 1.2, 0.5, 0, 0, 1, 44],
              2.2,
            ),
          tail: (G) =>
            G.beside(
              () => hunter(G).position,
              () => hunter(G).yaw,
              [-6.5, 1.2, 1.9, 14, 0, 1, 46],
              [-5, 0.6, 1.9, 14, 0, 1, 46],
              2,
            ),
          truck: (G) =>
            G.beside(
              () => G.car("car").position,
              () => G.car("car").yaw,
              [6, 5, 0.6, -2, 0, 1.6, 54],
              [-3, 4.4, 0.6, -2, 0, 1.6, 54],
              1.8,
            ),
        },
      },
    ],
  },
  /** Three Hills: the fights by lamp light. */
  hills: {
    query: "mission=s10_hills&step=2",
    bot: "10_hills",
    shots: [
      ...["second", "third", "wave2"].map((name) => ({
        name,
        in: name,
        when: ({ step, s, G }) => s > 4 && G.men(60).length > 0 && G.fired(),
        secs: 6,
        cams: {
          own: own(1.25),
          front: hero(
            [2, 0.8, 1.25, 0, 0, 1.4, 44],
            [1.7, 0.6, 1.25, 0, 0, 1.4, 44],
            1.4,
          ),
          over: hero(
            [-1.7, -0.75, 1.65, 9, 0, 1.2, 48],
            [-1.5, -0.65, 1.65, 9, 0, 1.2, 48],
            1.4,
          ),
          foe: foe(
            [3, 0.9, 1.1, 0, 0, 1.2, 44],
            [2.5, 0.6, 1.1, 0, 0, 1.2, 44],
            1.4,
          ),
        },
      })),
      {
        name: "dawn",
        in: "dawn",
        when: ({ s }) => s > 11,
        secs: 5,
        cams: {
          face: hero(
            [1.5, 0.6, 1.55, 0, 0, 1.55, 34],
            [1.2, 0.5, 1.55, 0, 0, 1.55, 34],
          ),
          close: hero(
            [0.75, 0.42, 1.6, 0, 0, 1.6, 30],
            [0.65, 0.36, 1.6, 0, 0, 1.6, 30],
          ),
        },
      },
      {
        name: "cliff",
        in: "dawn",
        when: ({ s }) => s > 22.7,
        secs: 3.2,
        cams: { own: own(1.2) },
      },
    ],
  },
  /** Twenty-three people on one rope, in the dust. */
  dust: {
    query: "mission=s08_dust&step=1",
    bot: "08_dust",
    shots: [
      {
        name: "rope",
        in: "walk",
        when: ({ s }) => s > 8,
        secs: 6,
        cams: {
          front: hero(
            [3.4, 0.7, 1, 0, 0, 1.2, 40],
            [2.8, 0.5, 1, 0, 0, 1.25, 40],
            0.8,
          ),
          line: hero(
            [4, 7, 1.2, -3, 0, 1, 40],
            [3, 6.4, 1.2, -3, 0, 1, 40],
            0.6,
          ),
          wolf: wolf(
            [2.2, 0.6, 0.45, 0, 0, 0.6, 36],
            [1.9, 0.4, 0.4, 0, 0, 0.62, 36],
            0.8,
          ),
        },
      },
    ],
  },
  /** Lamps and coats on sticks: thirty lamps below the Red City. */
  zuhak: {
    query: "mission=s13_zuhak&step=3",
    bot: "13_zuhak",
    shots: [
      {
        name: "lamps",
        in: "scouts",
        when: ({ s }) => s > 45,
        secs: 6,
        cams: {
          front: hero(
            [3.6, 0.7, 1, 0, 0, 1.2, 44],
            [3, 0.5, 1, 0, 0, 1.25, 44],
            1.4,
          ),
          back: hero(
            [-3.4, 0.9, 1, 8, 0, 1.4, 46],
            [-3, 0.6, 1, 8, 0, 1.4, 46],
            1.4,
          ),
          wolf: wolf(
            [2.8, 0.7, 0.45, 0, 0, 0.6, 42],
            [2.4, 0.4, 0.4, 0, 0, 0.6, 42],
            1.4,
          ),
        },
      },
    ],
  },
  /** A truck with a gun on it at the gate of the Red City. */
  redcity: {
    query: "mission=s13_zuhak&step=7",
    bot: "13_zuhak",
    shots: [
      {
        name: "truck",
        in: "chain",
        when: ({ G }) => G.fired(),
        secs: 7,
        cams: {
          own: own(1.25),
          over: hero(
            [-2, -0.8, 1.7, 9, 0, 1.3, 50],
            [-1.7, -0.7, 1.7, 9, 0, 1.3, 50],
            1.2,
          ),
          foe: foe(
            [3.4, 1.1, 1.1, 0, 0, 1.2, 46],
            [2.8, 0.8, 1.1, 0, 0, 1.2, 46],
            1.2,
          ),
          far: hero([-9, 5, 3, 20, 0, 4, 56], [-8, 4, 3, 20, 0, 5, 56], 0.6),
        },
      },
    ],
  },
  /** The valley and its old places, without a mission. */
  land: {
    query: "t=18",
    shots: [
      view(
        "niche",
        [-1004, -560, Math.PI],
        [17.9, 18.1],
        [-1009, 6, -612],
        [-1005, 22, -662],
        [-1004, 14, -718],
        [-1004, 36, -718],
        [62, 58],
      ),
      view(
        "foot2",
        [-1004, -640, Math.PI],
        [9.6, 9.8],
        [-1016, 1.6, -664],
        [-1007, 4, -676],
        [-1004, 20, -718],
        [-1004, 44, -718],
        [74, 74],
      ),
      view(
        "mama",
        [-217, -890, Math.PI],
        [9.6, 9.8],
        [-224, 5, -894],
        [-219, 10, -908],
        [-217, 14, -955],
        [-217, 28, -955],
        [62, 60],
      ),
      view(
        "zuhak",
        [14060, -400, 0],
        [18.3, 18.5],
        [13960, 34, -520],
        [14000, 50, -500],
        [14060, 6, -380],
        [14060, 6, -380],
        [46, 44],
      ),
      view(
        "wall",
        [14060, -380, 0],
        [18.3, 18.5],
        [14130, 14, -330],
        [14110, 18, -300],
        [14050, 4, -380],
        [14040, 4, -380],
        [54, 54],
      ),
      view(
        "ghol",
        [736, 700, 2.4],
        [18.6, 18.8],
        [690, 10, 700],
        [740, 36, 640],
        [886, 0, 560],
        [886, -4, 560],
        [48, 48],
      ),
      view(
        "tower",
        [886, 590, Math.PI],
        [18.6, 18.8],
        [970, 31, 620],
        [950, 34, 560],
        [860, -10, 540],
        [840, -14, 540],
        [50, 50],
      ),
      view(
        "peaks",
        [-1004, -640, 0],
        [18.3, 18.5],
        [-1004, 44, -722],
        [-1000, 46, -716],
        [-1200, 110, 2600],
        [-960, 110, 2600],
        [20, 20],
      ),
      view(
        "street",
        [262, -238, 1.57],
        [6.4, 6.6],
        [262, 1.3, -236],
        [272, 1.5, -236.6],
        [420, 3, -246],
        [420, 3, -246],
        [30, 30],
      ),
      view(
        "bazaar",
        [250, -236, 1.57],
        [8.6, 8.8],
        [186, 3, -227],
        [208, 7, -229],
        [420, 3, -246],
        [420, 3, -246],
        [44, 44],
      ),
      view(
        "inside",
        [-1004, -640, 0],
        [16.6, 17],
        [-1004, 44, -722],
        [-1000, 38, -700],
        [-985, 26, -300],
        [-950, 24, -300],
        [70, 66],
      ),
      view(
        "along",
        [-1100, -600, 1.6],
        [16.8, 17.1],
        [-1290, 64, -590],
        [-1150, 60, -620],
        [-700, 40, -850],
        [-560, 40, -880],
        [54, 54],
      ),
      view(
        "stars",
        [-960, -560, Math.PI],
        [1.2, 1.5],
        [-968, 1.6, -560],
        [-974, 1.6, -568],
        [-1004, 44, -718],
        [-1004, 48, -718],
        [70, 70],
      ),
      view(
        "last",
        [-1004, -520, Math.PI],
        [5, 5.3],
        [-1004, 14, -560],
        [-1004, 16, -580],
        [-1004, 28, -718],
        [-1004, 28, -718],
        [54, 52],
      ),
      {
        name: "him",
        at: [826, 506, -2.36],
        hour: [18.2, 18.4],
        secs: 3,
        set: (G, one) => arm(G, "ak", false, one, 90),
        cams: {
          back: hero(
            [-2.6, 0.9, 1.7, 40, 0, 0, 46],
            [-3.6, 0.5, 2.1, 40, 0, 1, 46],
            0.4,
          ),
        },
      },
      {
        name: "climb",
        at: [-1000, -634, Math.PI],
        hour: [9, 9.2],
        secs: 3,
        set: (G, one) => arm(G, "ak", false, one, 90),
        each: walk,
        cams: {
          back: hero(
            [-3, 0.8, 0.9, 20, 0, 9, 70],
            [-3.4, 0.6, 0.8, 20, 0, 12, 70],
            0.4,
          ),
          far: hero(
            [-9, 1.5, 2.2, 40, 0, 22, 62],
            [-10, 1, 2, 40, 0, 26, 62],
            0.4,
          ),
        },
      },
    ],
  },
  /** The lakes of Band-e Amir. */
  lakes: {
    query: "t=9",
    open: () => window.__amir.load(),
    shots: [
      view(
        "over",
        [601, 18636, 0.5],
        [9, 9.3],
        [565, 28, 18606],
        [600, 44, 18650],
        [760, 0, 18960],
        [780, 0, 18980],
        [58, 54],
      ),
      view(
        "skim",
        [601, 18636, 0.5],
        [9.4, 9.6],
        [1610, 1.2, 17780],
        [1560, 3, 17950],
        [1400, 14, 18500],
        [1400, 20, 18500],
        [62, 62],
      ),
      view(
        "high",
        [700, 18700, 2],
        [16.6, 16.9],
        [330, 70, 19060],
        [370, 96, 19030],
        [900, 0, 18700],
        [900, 0, 18700],
        [60, 56],
      ),
    ],
  },
  /** A gunfight on the fields, the cliff behind. */
  field: {
    query: "t=17.6",
    shots: [
      [-373, 901, 2.9, 17.7],
      [-620, -330, -1.6, 17.4],
    ].map(([x, z, yaw, h], i) => ({
      name: "day" + i,
      at: [x, z, yaw],
      hour: [h, h + 0.05],
      secs: 7,
      set: fight(3, 9),
      each: shoot,
      cams: {
        own: own(1.25),
        foe: foe(
          [3, 0.9, 1.1, 0, 0, 1.2, 46],
          [2.5, 0.6, 1.1, 0, 0, 1.2, 46],
          1.4,
        ),
        mate: (G) =>
          G.beside(
            () => mate(G).position,
            () => mate(G).yaw,
            [-2, 0.9, 1.2, 9, 0, 1.3, 48],
            [-1.7, 0.8, 1.2, 9, 0, 1.3, 48],
            1.2,
          ),
        wide: hero([-7, 5, 3, 20, 0, 1, 50], [-6, 4, 2.4, 20, 0, 1, 50], 0.6),
      },
    })),
  },
  /** The guns themselves, in the fields below the cliff. */
  arms: {
    query: "t=18",
    shots: ["ak", "pkm", "svd", "enfield", "dshk"].map((id) => ({
      name: id,
      at: [-373, 901, 2.6],
      pitch: 0.03,
      hour: [17.9, 18],
      secs: 5,
      set: (G, one) => arm(G, id, true, one, 200),
      /* up, two bursts, reload */ each: (G, s) => {
        const m = G.g.input.mouse;
        m.right = s > 0.2 && s < 2.8;
        m.left = (s > 0.9 && s < 1.5) || (s > 1.9 && s < 2.5);
        if (m.left && !m.was) m.leftHit = true;
        m.was = m.left;
        G.g.input.sim("KeyR", s > 3 && s < 3.2);
      },
      cams: { own: own(1.2) },
    })),
  },
};
