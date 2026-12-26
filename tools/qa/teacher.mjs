// The Teacher alone, without the game: proves that he never breaks one of his four rules, whatever the wind, the sun and the people do.
// node tools/qa/teacher.mjs [--hours 60] [--seeds 40]    Works anywhere, a few seconds. Exit code 1 when a rule was broken.
// It also tests itself: five Teachers with one fault each (deaf to the wind, the same window twice, the sun anywhere, blind to children and animals, no warning) must all be caught.
// The checker below is written a second time on purpose: it takes nothing from teacher_mind.ts but the events, and works out every rule itself from the raw wind, sun and places.
import { Clock, REST } from '../../src/game/sangar/pieces/gust_clock.ts';
import { HABITS, Mind } from '../../src/game/sangar/pieces/teacher_mind.ts';
const opt = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? +process.argv[i + 1] : d;
};
const HOURS = opt('--hours', 60),
  SEEDS = opt('--seeds', 40),
  DT = 1 / 30,
  EPS = DT * 1.5;
const rng = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let a = Math.imul(s ^ (s >>> 15), s | 1);
  a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
  return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
};
const sunAt = (az, el) => ({ x: Math.sin(az) * Math.cos(el), y: Math.sin(el), z: -Math.cos(az) * Math.cos(el) }); // az from north over east; x east, z south
let faults = [],
  tally = { shots: 0, warnings: 0, counted: 0, things: 0, glints: 0, lower: {}, held: { wind: 0, shade: 0, noWindow: 0 }, runs: 0, hours: 0 };
const fault = (run, t, text) => {
  if (faults.length < 40) faults.push(`run ${run} at ${t.toFixed(2)} s: ${text}`);
  else if (faults.length === 40) faults.push('...');
};

/** His line to the target against the way of the light, in degrees, worked out with headings instead of a dot product. */
function backSun(win, to, sun) {
  const look = Math.atan2(to.x - win.x, to.z - win.z),
    light = Math.atan2(-sun.x, -sun.z);
  let d = Math.abs(look - light) % (2 * Math.PI);
  if (d > Math.PI) d = 2 * Math.PI - d;
  return (d * 180) / Math.PI;
}
/** Nearest that a point comes to the bullet's way, by walking along it in small steps. */
function nearest(p, a, b, past) {
  const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z),
    n = Math.ceil((l + past) / 0.2);
  let m = 1e9;
  for (let i = 0; i <= n; i++) {
    const k = (i * 0.2) / l;
    m = Math.min(m, Math.hypot(a.x + (b.x - a.x) * k - p.x, a.y + (b.y - a.y) * k - p.y, a.z + (b.z - a.z) * k - p.z));
  }
  return m;
}

function run(seed, secs, wild, make = (wins, H) => new Mind(wins, H)) {
  const R = rng(seed * 7919 + 13),
    H = {
      ...HABITS,
      ...(wild ? { calm: 0.1 + R() * 0.6, seen: R() * 0.6, lead: 0.9 + R() * 1.6, bird: 0.3 + R() * 0.5, move: 5.7 + R() * 8, grace: R() < 0.2 ? 2 : 1 } : {}),
    };
  const wins = Array.from({ length: 4 + Math.floor(R() * (wild ? 400 : 60)) }, (_, i) => {
    const a = R() * 6.283,
      d = 50 + R() * 420;
    return { id: 'w' + i, at: { x: Math.sin(a) * d, y: 4 + R() * 12, z: Math.cos(a) * d }, used: R() < 0.12 };
  });
  const mind = make(wins, H),
    clock = new Clock(
      wild ? { strong: [2 + R() * 10, 6 + R() * 10], still: [0.8 + R() * 3, 3 + R() * 4], rise: 0.3 + R() * 1.5, fall: 0.3 + R() * 2 } : undefined,
      seed,
    );
  const folk = Array.from({ length: 1 + Math.floor(R() * 6) }, (_, i) => ({
    id: 'p' + i,
    kind: R() < 0.72 ? 'grown' : R() < 0.5 ? 'child' : 'animal',
    at: { x: (R() - 0.5) * 60, y: 1.2, z: (R() - 0.5) * 60 },
    sun: R() < 0.5,
    v: [R() - 0.5, R() - 0.5],
    flip: R() * 6,
    spare: null,
  }));
  const things = Array.from({ length: Math.floor(R() * 3) }, (_, i) => ({
    id: 't' + i,
    kind: 'thing',
    at: { x: (R() - 0.5) * 40, y: 1, z: (R() - 0.5) * 40 },
    sun: true,
    wanted: false,
    flip: R() * 30,
  }));
  const marks = [...folk, ...things];
  let az = R() * 6.283,
    el = 0.2 + R() * 0.9,
    t = 0,
    hide = Math.floor(R() * 1e6),
    dip = 0,
    wind = 1;
  const sees = (a, b) => {
    const k = Math.floor(t / 2.5) + hide + Math.round(a.x * 3 + a.z * 7 + b.x),
      q = Math.sin(k * 12.9898) * 43758.5453;
    return q - Math.floor(q) < 0.72;
  };
  // what the checker remembers by itself
  const used = new Set(wins.filter((w) => w.used).map((w) => w.id)),
    warned = new Map(),
    hist = [];
  let lastShot = -1e9,
    glintAt = -1,
    birdAt = -1,
    glintWin = null,
    cases = 0;
  const steps = Math.round(secs / DT);
  for (let i = 0; i < steps; i++) {
    t += DT;
    clock.step(DT);
    wind = clock.s;
    if (wild) {
      if (dip > 0) {
        dip -= DT;
        wind = Math.min(wind, 0.05);
      } else if (R() < 0.0006) dip = 0.2 + R() * 2.5;
      if (R() < 0.0004) wind = 0.5 + R() * 0.5; /* a puff in a still moment */
    }
    az += (wild && R() < 0.001 ? (R() - 0.5) * 2 : 0.00007) * 1;
    el = Math.max(-0.2, Math.min(1.3, el + (wild && R() < 0.0005 ? (R() - 0.5) * 0.8 : 0)));
    const sun = sunAt(az, el);
    for (const p of folk) {
      p.at.x = Math.max(-40, Math.min(40, p.at.x + p.v[0] * DT * 2.6));
      p.at.z = Math.max(-40, Math.min(40, p.at.z + p.v[1] * DT * 2.6));
      if (R() < 0.01) p.v = [R() - 0.5, R() - 0.5];
      if ((p.flip -= DT) <= 0) {
        p.sun = !p.sun;
        p.flip = 0.15 + R() * R() * 14;
      }
      if (p.kind === 'grown') p.spare = R() < 0.3 ? { x: p.at.x, y: p.at.y + 0.55, z: p.at.z } : null;
    }
    for (const q of things)
      if ((q.flip -= DT) <= 0) {
        q.wanted = !q.wanted;
        q.flip = 2 + R() * 40;
      }
    hist.push(wind);
    if (hist.length > 400) hist.shift();
    if (wind >= REST && folk.some((p) => p.kind === 'grown' && p.sun)) tally.held.wind++;
    if (wind < REST && folk.some((p) => p.kind === 'grown' && !p.sun)) tally.held.shade++;
    if (
      mind.state === 'watch' &&
      wind < REST &&
      folk.some((p) => p.kind === 'grown' && p.sun) &&
      !mind.free.some((w) => backSun(w.at, folk.find((p) => p.kind === 'grown' && p.sun).at, sun) <= 45)
    )
      tally.held.noWindow++;
    const facts = { wind, sun, sees };
    for (const e of mind.step(DT, facts, marks)) {
      if (e.what === 'glint') {
        tally.glints++;
        glintAt = t;
        birdAt = -1;
        glintWin = e.win.id;
        if (wind >= REST) fault(seed, t, 'he lifted the rifle while the wind blew');
      } else if (e.what === 'bird') birdAt = t;
      else if (e.what === 'lower') tally.lower[e.why] = (tally.lower[e.why] ?? 0) + 1;
      else if (e.what === 'fire') {
        const s = e.shot,
          w = s.win,
          m = s.mark;
        tally.shots++;
        // rule 1: the sun is behind me
        const a = backSun(w.at, m.at, sun);
        if (!(sun.y > 0) || a > 45 + 1e-6) fault(seed, t, `rule 1: the sun stood ${a.toFixed(1)} degrees off his back (height ${sun.y.toFixed(2)})`);
        // rule 2: I shoot when the wind rests, and it has rested through all his signs
        const back = Math.ceil((H.calm + H.lead) / DT) - 2;
        for (let k = 0; k < back; k++)
          if (hist[hist.length - 1 - k] >= REST) {
            fault(seed, t, `rule 2: the wind stood at ${hist[hist.length - 1 - k].toFixed(2)} ${(k * DT).toFixed(2)} s before the shot`);
            break;
          }
        // rule 3: never twice from the same window
        if (used.has(w.id)) fault(seed, t, `rule 3: window ${w.id} for the second time`);
        used.add(w.id);
        // rule 4: the shot that counts is mine: after a warning, into him, and with a marked case left behind
        const n = warned.get(m.id) ?? 0,
          d = Math.hypot(s.aim.x - m.at.x, s.aim.y - m.at.y, s.aim.z - m.at.z);
        if (s.counts) {
          tally.counted++;
          cases++;
          if (m.kind !== 'grown') fault(seed, t, 'rule 4: a shot counted that was not at a grown person');
          if (n < H.grace) fault(seed, t, `rule 4: it counted after ${n} warnings`);
          if (!w.cased) fault(seed, t, 'rule 4: no marked case at the window');
          if (d > 0.01) fault(seed, t, 'rule 4: the shot that counts was not sent into him');
        } else {
          if (m.kind === 'grown') {
            tally.warnings++;
            warned.set(m.id, n + 1);
            if (n >= H.grace) fault(seed, t, 'rule 4: a warning where the shot had to count');
            if (d < 0.3) fault(seed, t, `a warning went ${d.toFixed(2)} m from his chest`);
          } else tally.things++;
          if (w.cased) fault(seed, t, 'rule 4: a marked case after a shot that did not count');
        }
        // what he never does besides
        if (m.kind === 'child' || m.kind === 'animal') fault(seed, t, `he shot at a ${m.kind}`);
        if (m.kind === 'grown' && !m.sun) fault(seed, t, 'he shot at somebody in the shade');
        if (m.kind === 'thing' && !m.wanted) fault(seed, t, 'he shot at a thing nobody had put up');
        if (!sees(w.at, m.at)) fault(seed, t, 'he shot through a wall');
        for (const o of folk)
          if (o.kind !== 'grown' && nearest(o.at, w.at, s.aim, 8) < H.safe - 0.25)
            fault(seed, t, `the bullet passed a ${o.kind} at ${nearest(o.at, w.at, s.aim, 8).toFixed(2)} m`);
        if (glintWin !== w.id || t - glintAt < H.lead - EPS) fault(seed, t, `the glint came ${(t - glintAt).toFixed(2)} s before the shot, not ${H.lead}`);
        if (birdAt < 0 || t - birdAt < H.lead - H.bird - EPS || birdAt - glintAt < H.bird - EPS)
          fault(seed, t, 'the bird did not fly up between glint and shot');
        if (t - lastShot < H.move - EPS) fault(seed, t, `two shots ${(t - lastShot).toFixed(1)} s apart`);
        lastShot = t;
        glintAt = birdAt = -1;
      }
    }
  }
  if (mind.wins.filter((w) => w.cased).length !== cases) fault(seed, t, 'rule 4: marked cases and shots that counted are not the same number');
  tally.runs++;
  tally.hours += secs / 3600;
}

/** Single cases with a known answer. */
function cases() {
  const out = [],
    sun = sunAt(Math.PI / 2, 0.7) /* in the east */,
    man = (o = {}) => ({ id: 'man', kind: 'grown', at: { x: 0, y: 1.2, z: 0 }, sun: true, ...o }),
    east = { id: 'east', at: { x: 200, y: 9, z: 0 } },
    west = { id: 'west', at: { x: -200, y: 9, z: 0 } };
  const play = (wins, marks, secs, wind = () => 0, s = sun, habits) => {
    const m = new Mind(wins, habits),
      all = [];
    for (let t = 0; t < secs; t += DT) all.push(...m.step(DT, { wind: wind(t), sun: s, sees: () => true }, marks));
    return { m, all, fired: all.filter((e) => e.what === 'fire').map((e) => e.shot) };
  };
  const test = (name, ok, got) => out.push([ok, name, got]);
  {
    const r = play([west], [man()], 60);
    test('sun in the east, his only window in the west: no shot', r.fired.length === 0, r.fired.length);
  }
  {
    const r = play([east], [man()], 120);
    test('one window: one shot, then never again', r.fired.length === 1 && !r.fired[0].counts, r.fired.length);
  }
  {
    const r = play([east, { id: 'e2', at: { x: 180, y: 9, z: 30 } }], [man()], 60, () => 0.6);
    test('the wind never rests: no shot', r.fired.length === 0, r.fired.length);
  }
  {
    const r = play([east], [man({ sun: false })], 60);
    test('he stands in the shade: no shot', r.fired.length === 0, r.fired.length);
  }
  {
    const r = play([east, { id: 'e2', at: { x: 180, y: 9, z: 30 } }, { id: 'e3', at: { x: 220, y: 9, z: -30 } }], [man()], 60);
    test(
      'a warning first, the second shot counts, and its window keeps the marked case',
      r.fired.length === 3 &&
        !r.fired[0].counts &&
        r.fired[1].counts &&
        r.fired[1].win.cased &&
        !r.fired[0].win.cased &&
        new Set(r.fired.map((s) => s.win.id)).size === 3,
      r.fired.map((s) => s.win.id + (s.counts ? '!' : '')).join(' '),
    );
  }
  {
    const r = play([east], [man(), { id: 'donkey', kind: 'animal', at: { x: 1.2, y: 0.9, z: 0.3 }, sun: true }], 60);
    test('a donkey walks beside him: no shot', r.fired.length === 0, r.fired.length);
  }
  {
    const r = play([east], [man()], 30, (t) => (t > 1.2 && t < 20 ? 0.8 : 0));
    const low = r.all.find((e) => e.what === 'lower');
    test(
      'the wind comes back while he aims: he lowers the rifle, and shoots from the same window later',
      low?.why === 'wind' && r.fired.length === 1 && r.fired[0].t > 20,
      `${low?.why} ${r.fired.length}`,
    );
  }
  {
    const r = play([east], [man({ kind: 'child' })], 60);
    test('a child in the sun: no shot', r.fired.length === 0, r.fired.length);
  }
  {
    const r = play([east], [{ id: 'kettle', kind: 'thing', at: { x: 3, y: 1, z: 0 }, sun: true, wanted: true }], 30);
    test('a kettle that was put up: one shot, it does not count', r.fired.length === 1 && !r.fired[0].counts && r.fired[0].aim.x === 3, r.fired.length);
  }
  {
    const r = play([east], [man()], 40, () => 0, sunAt(Math.PI / 2, -0.1));
    test('night: no sun behind anybody, no shot', r.fired.length === 0, r.fired.length);
  }
  return out;
}

/** Mission 29 as it stands in plan/missions_herat.md: six windows, three roofs, 28 September, 16:00 in Herat. Only one window may be left from the right roof. */
function herat() {
  const rad = Math.PI / 180,
    lat = 34.343,
    lon = 62.2,
    day = 271,
    hour = 16,
    zone = 4.5; // NOAA's short form
  const g = ((2 * Math.PI) / 365) * (day - 1 + (hour - 12) / 24),
    eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g)),
    dec =
      0.006918 -
      0.399912 * Math.cos(g) +
      0.070257 * Math.sin(g) -
      0.006758 * Math.cos(2 * g) +
      0.000907 * Math.sin(2 * g) -
      0.002697 * Math.cos(3 * g) +
      0.00148 * Math.sin(3 * g);
  const solar = hour * 60 + eq + 4 * lon - 60 * zone,
    ha = (solar / 4 - 180) * rad,
    el = Math.asin(Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(ha)),
    az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(lat * rad) - Math.sin(lat * rad) * Math.cos(ha)),
    sun = sunAt(az, el);
  const W = [
      ['1 citadel tower', -700, 1860],
      ['2 house in the east', -250, 2350],
      ['3 roof room over the crossing', -560, 2470],
      ['4 high room, Ibn Sina Street', -1000, 2490],
      ['5 wind tower north-west', -980, 2200],
      ['6 wind tower south-west', -930, 2425],
    ],
    roofs = [
      ['right roof', -600, 2300],
      ['roof B', -709, 2194],
      ['roof C', -640, 2150],
    ];
  console.log(
    `\nMission 29, sun on 28 September 16:00 in Herat: heading ${((az / rad + 360) % 360).toFixed(0)} degrees, ${(el / rad).toFixed(0)} degrees high (the plan says west-south-west, 26)`,
  );
  /* window 5 reads the wind only from the washing line at (-850, 2188): it has to hang within 25 m of his line to the target */ const cloth = {
      x: -850,
      z: 2188,
    },
    reads = (i, x, z) => {
      if (i !== 4) return true;
      const ax = W[4][1],
        az = W[4][2],
        dx = x - ax,
        dz = z - az,
        k = Math.max(0, Math.min(1, ((cloth.x - ax) * dx + (cloth.z - az) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(ax + dx * k - cloth.x, az + dz * k - cloth.z) < 25;
    };
  const out = [],
    near = [];
  for (const [name, x, z] of roofs) {
    const at = { x, y: 9, z },
      wins = W.map(([n, wx, wz], i) => ({ id: n, at: { x: wx, y: 12, z: wz }, used: i === 3 /* his scratch of April */ })),
      offs = wins.map((w) => backSun(w.at, at, sun)),
      open = W.filter((_, i) => i !== 3 && offs[i] <= 45 && reads(i, x, z)).map((w) => w[0][0]);
    const m = new Mind(wins),
      ali = { id: 'ali', kind: 'grown', at, sun: true },
      fired = [];
    for (let t = 0; t < 90; t += DT)
      for (const e of m.step(
        DT,
        {
          wind: 0,
          sun,
          sees: (a) =>
            reads(
              wins.findIndex((w) => w.at === a),
              x,
              z,
            ),
        },
        [ali],
      ))
        if (e.what === 'fire') fired.push(e.shot.win.id[0]);
    {
      const ax = W[4][1],
        az = W[4][2],
        dx = x - ax,
        dz = z - az,
        k = Math.max(0, Math.min(1, ((cloth.x - ax) * dx + (cloth.z - az) * dz) / (dx * dx + dz * dz)));
      near.push(`${name}: ${Math.hypot(ax + dx * k - cloth.x, az + dz * k - cloth.z).toFixed(0)} m`);
    }
    console.log(
      `  ${name.padEnd(10)} degrees off his back: ${offs.map((o, i) => `${i + 1}: ${o.toFixed(0)}`).join(', ')}   windows left: ${open.join(' and ') || 'none'}   he shoots from: ${fired.join(', ') || 'nowhere'}`,
    );
    out.push([name, open, fired]);
  }
  console.log(`  his line from window 5 passes the washing line at: ${near.join(', ')} (he reads the wind within 25 m)`);
  return out;
}

const t0 = Date.now(),
  each = (HOURS * 3600) / SEEDS;
for (let s = 1; s <= SEEDS; s++) run(s, each, s % 2 === 0);
const single = cases();
for (const [ok, name, got] of single) console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  (got ${got})`}`);
const plan = herat(),
  right = plan[0][1].join('') === '6' && plan[0][2].join('') === '6',
  others = plan.slice(1).every((p) => p[1].join('') === '56' && p[2].length > 0 && p[2].every((w) => p[1].includes(w)));
console.log(`${right ? 'ok  ' : 'FAIL'} from the right roof only window 6 is left, and he shoots from it once`);
console.log(`${others ? 'ok  ' : 'FAIL'} from the two other roofs windows 5 and 6 are left`);
/** Teachers with one fault each. A test that lets one of them pass proves nothing. */
const WRONG = {
  'deaf to the wind': (w, H) => {
    const m = new Mind(w, H),
      step = m.step.bind(m);
    m.step = (dt, f, marks) => step(dt, { ...f, wind: 0 }, marks);
    return m;
  },
  'the same window twice': (w, H) => {
    const m = new Mind(w, H),
      step = m.step.bind(m);
    m.step = (dt, f, marks) => {
      const r = step(dt, f, marks);
      for (const q of m.wins) q.used = false;
      return r;
    };
    return m;
  },
  'the sun anywhere': (w, H) => new Mind(w, { ...H, cone: 182 }),
  'blind to children and animals': (w, H) => {
    const m = new Mind(w, H),
      step = m.step.bind(m);
    m.step = (dt, f, marks) =>
      step(
        dt,
        f,
        marks.filter((q) => q.kind === 'grown' || q.kind === 'thing'),
      );
    return m;
  },
  'no warning': (w, H) => new Mind(w, { ...H, grace: 0 }),
};
const real = { faults, tally },
  caught = [];
for (const [name, make] of Object.entries(WRONG)) {
  faults = [];
  tally = { shots: 0, warnings: 0, counted: 0, things: 0, glints: 0, lower: {}, held: { wind: 0, shade: 0, noWindow: 0 }, runs: 0, hours: 0 };
  for (let s = 1; s <= 6; s++) run(s, 1800, s % 2 === 0, make);
  caught.push([name, faults.length, faults[0] ?? '']);
}
({ faults, tally } = real);
for (const [name, n, first] of caught)
  console.log(
    `${n ? 'ok  ' : 'FAIL'} a Teacher who is ${name === 'no warning' ? 'giving no warning' : name.startsWith('the') ? 'using ' + name : name} is caught${n ? `: ${first.replace(/^run \d+ at [\d.]+ s: /, '')}` : ''}`,
  );
const low = Object.entries(tally.lower)
  .map(([k, v]) => `${k} ${v}`)
  .join(', ');
console.log(
  `\n${tally.runs} runs, ${tally.hours.toFixed(0)} hours of street in ${((Date.now() - t0) / 1000).toFixed(1)} s: ${tally.shots} shots (${tally.warnings} warnings, ${tally.counted} that counted, ${tally.things} at things), ${tally.glints} times the rifle went up, lowered again: ${low}`,
);
console.log(
  `he held his fire: ${((tally.held.wind * DT) / 3600).toFixed(1)} h with somebody in the sun while the wind blew, ${((tally.held.shade * DT) / 3600).toFixed(1)} h with somebody in the shade while it rested, ${((tally.held.noWindow * DT) / 60).toFixed(0)} min with nobody's sun behind a free window`,
);
const bad = faults.length + single.filter((c) => !c[0]).length + +!right + +!others + caught.filter((c) => !c[1]).length;
for (const f of faults) console.log('BROKEN ' + f);
console.log(bad ? `\nFAILED: ${bad}` : '\nPASSED: no rule broken');
process.exit(bad ? 1 : 0);
