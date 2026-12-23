"""Original score for the game, rendered from the instruments. Usage: python music.py [title explore tense chase finale]"""
import sys, json
from instruments import *

D, E, Eb, F, G, A, Bb, B, C, d = 50, 52, 51, 53, 55, 57, 58, 59, 60, 62  # dambura register; lower-case d = octave
ALL = json.load(open(WORK + '/score.json')) if os.path.exists(WORK + '/score.json') else {}

# Phrases: one list per bar of (note, eighths).
A1 = [[(A, 3), (G, 1), (F, 2)], [(G, 3), (F, 1), (E, 2)], [(F, 2), (E, 1), (D, 3)], [(D, 6)]]
A2 = [[(A, 3), (G, 1), (F, 2)], [(G, 2), (A, 1), (Bb, 3)], [(A, 2), (G, 1), (F, 1), (E, 2)], [(D, 6)]]
B1 = [[(d, 3), (C, 1), (A, 2)], [(C, 3), (Bb, 1), (A, 2)], [(G, 2), (A, 1), (Bb, 2), (A, 1)], [(A, 6)]]
B2 = [[(d, 2), (d, 1), (C, 2), (A, 1)], [(Bb, 2), (A, 1), (G, 2), (F, 1)], [(E, 2), (F, 1), (G, 2), (E, 1)], [(D, 6)]]
C1 = [[(D, 2), (F, 1), (G, 3)], [(A, 6)], [(G, 2), (F, 1), (E, 3)], [(D, 6)]]
C2 = [[(D, 2), (F, 1), (G, 2), (A, 1)], [(C, 3), (A, 3)], [(G, 2), (F, 1), (E, 1), (F, 1), (E, 1)], [(D, 6)]]
T1 = [[(D, 2), (E, 1), (F, 3)], [(G, 2), (F, 1), (A, 3)], [(C, 2), (Bb, 1), (A, 3)], [(G, 2), (F, 1), (E, 3)]]
T2 = [[(F, 2), (G, 1), (A, 3)], [(d, 3), (C, 3)], [(Bb, 2), (A, 1), (G, 2), (F, 1)], [(E, 3), (D, 3)]]
DR = [[(D, 6)]] * 4
X1 = [[(A, 2), (A, 1), (G, 2), (F, 2)], [(G, 2), (G, 1), (F, 2), (E, 2)], [(F, 2), (F, 1), (E, 2), (D, 2)], [(E, 1), (F, 1), (G, 1), (F, 2), (E, 2)]]
X2 = [[(A, 2), (A, 1), (G, 2), (F, 2)], [(G, 2), (A, 1), (Bb, 2), (A, 2)], [(G, 1), (F, 1), (E, 1), (F, 2), (E, 2)], [(D, 3), (D, 2), (D, 2)]]
Y1 = [[(d, 3), (C, 2), (d, 2)], [(C, 3), (Bb, 2), (C, 2)], [(Bb, 3), (A, 2), (G, 2)], [(A, 3), (A, 2), (A, 2)]]
Y2 = [[(d, 1), (C, 1), (Bb, 1), (C, 2), (A, 2)], [(Bb, 1), (A, 1), (G, 1), (A, 2), (F, 2)], [(G, 1), (F, 1), (E, 1), (F, 2), (G, 2)], [(A, 3), (D, 2), (D, 2)]]
Z = [[(D, 2), (D, 1), (F, 2), (D, 2)], [(D, 2), (D, 1), (G, 2), (F, 2)], [(D, 2), (D, 1), (A, 2), (G, 2)], [(F, 1), (E, 1), (D, 1), (C - 12, 2), (D, 2)]]


class Piece:
    def __init__(s, name, bars, per, bpm8, seed, tail=0.0, tempo=None):
        """per = eighths in a bar, bpm8 = eighths a minute, tempo = optional factor per bar (not for loops)."""
        s.name, s.bars, s.per, s.e, s.g = name, bars, per, 60 / bpm8, np.random.default_rng(seed); s.loop = tail == 0
        w = np.repeat(1 / np.array(tempo if tempo is not None else np.ones(bars)), per) * s.e; s.grid = np.concatenate([[0], np.cumsum(w)]); s.L = n(s.grid[-1] + tail); s.st = {}; s.notes = []; s.hits = {'0': [], '1': []}

    def at(s, e8):
        i = min(int(e8), len(s.grid) - 2); return s.grid[i] + (e8 - i) * (s.grid[i + 1] - s.grid[i])

    def bus(s, k):
        if k not in s.st: s.st[k] = np.zeros((s.L, 2))
        return s.st[k]

    def stroke(s, e8, midi, v, kind='d', st='0', late=0.0):
        s.hits[st].append((s.at(e8) + late + s.g.normal(0, .0045), midi, v * s.g.uniform(.9, 1.08), kind))

    def flush(s):
        """Each string is monophonic: a new stroke stops the old one."""
        b = s.bus('dambura')
        for st, h in s.hits.items():
            h.sort(key=lambda q: q[0])
            for i, (t, m, v, k) in enumerate(h):
                y = string(int(round(m * 100)), k, int(s.g.integers(4))); nx = h[i + 1][0] if i + 1 < len(h) else (h[0][0] + s.L / SR if s.loop else 1e9); L = min(len(y), max(n(.03), n(nx - t + .006))); add(b, fade(y[:L], .0003, .008) * v ** 1.15, n(max(0, t) if not s.loop else t), .5, -.12 if st == '0' else .10)

    def strum(s, bar, mel, pat, drone=A - 12, ghost=.35, orn=.3, vol=1.0):
        """Percussive strumming: the melody string sounds on every stroke, the drone string follows a few ms later."""
        p = 0; at = {}
        for m, k in mel: at[p] = m; s.notes.append((round(s.at(bar * s.per + p), 4), m, round(s.at(bar * s.per + p + k) - s.at(bar * s.per + p), 4))); p += k
        cur = mel[0][0]
        for i in range(s.per):
            new = i in at; cur = at.get(i, cur); v = pat[i] * vol; e8 = bar * s.per + i
            if new: v = max(v, .62 * vol)
            if v <= 0: continue
            kd = 'd' if pat[i] >= .5 or new else 'u'; sp = s.g.uniform(.007, .016)
            if new and s.g.random() < orn and i: s.stroke(e8, cur + (2 if s.g.random() < .5 else -2), v * .45, 's', '0', -.055)
            if v < ghost: s.stroke(e8, cur, v * 1.3, 'm'); s.stroke(e8, drone, v, 'm', '1', sp); add(s.bus('dambura'), knock(int(s.g.integers(5))), n(s.at(e8)), .10 * v / ghost); continue
            s.stroke(e8, cur, v, kd, '0', 0 if kd == 'd' else sp); s.stroke(e8, drone, v * (.62 if pat[i] >= .8 else .38), kd, '1', sp if kd == 'd' else 0)
            if pat[i] >= .95: add(s.bus('dambura'), knock(int(s.g.integers(5))), n(s.at(e8)), .13 * v)
            if s.per == 7 and pat[i] < .6 and s.g.random() < .4: s.stroke(e8 + .5, cur, v * .5, 'u')

    def drums(s, bar, pat, vol=1.0, bus='drum'):
        """Pattern of (eighth, kind, velocity)."""
        for e8, k, v in pat:
            y = claps(int(s.g.integers(6))) if k == 'C' else drum(k, int(s.g.integers(4))); add(s.bus(bus), y, n(s.at(bar * s.per + e8) + s.g.normal(0, .004) + (.004 if k in 'kC' else 0)), .5 * vol * v * s.g.uniform(.88, 1.1), .22 if k in 'Tk' else -.05)

    def lead(s, bar, phrase, kind, up=12, vel=.8, gap=.97, bus=None, pan=.2):
        ns = []; e = bar * s.per
        for b in phrase:
            for m, k in b:
                if m: a = s.at(e); ns.append((a + s.g.normal(0, .008), (s.at(e + k) - a) * gap, m + up, vel * s.g.uniform(.85, 1.05)))
                e += k
        y, t0 = line(ns, kind, int(s.g.integers(1 << 30))); add(s.bus(bus or kind), y, n(t0), .5, pan)

    def pads(s, seq, bright=.5):
        """(bar, bars, chord)"""
        for b, k, ch in seq:
            y = pad(ch, s.at((b + k) * s.per) - s.at(b * s.per), int(s.g.integers(1 << 30)), bright); at = n(s.at(b * s.per)); i = np.arange(at, at + len(y)); ok = slice(None) if s.loop else i < s.L; np.add.at(s.bus('pad'), i[ok] % s.L, y[ok])

    def finish(s, mix, target, wet=.22, room=(1.9, 1.5), after=None):
        s.flush(); h = ir(room[0], room[1], 180, 4200, 5, .018); out = np.zeros((s.L, 2)); send = np.zeros((s.L, 2))
        for k, (lu, w) in mix.items():
            if k in s.st: x = s.st[k]; x = x * db(lu - lufs(x)); out += x; send += x * w
        out += reverb(send, h, s.loop) * wet
        if after is not None: out = after(out)
        k = min(s.L, n(1)); hp = np.concatenate([out[-k:], out]) if s.loop else np.concatenate([np.zeros((k, 2)), out]); out = filt(hp, 'high', 38, 2)[k:]
        out = level(out, target); save('music_' + s.name, out, loop=s.loop, kbps=128, bar=round(s.per * s.e, 6), bars=s.bars)
        ALL[s.name] = dict(bar=s.per * s.e, per=s.per, eighth=s.e, bars=s.bars, notes=sorted(s.notes), grid=[round(float(x), 4) for x in s.grid[::s.per]]); json.dump(ALL, open(WORK + '/score.json', 'w'))


P68 = [1, .22, .6, .85, .28, .62]
DM, CM, BbM, GmM, AmM = [38, 50, 57, 62, 65], [36, 48, 55, 60, 64], [34, 46, 53, 58, 62], [31, 43, 55, 58, 62], [33, 45, 52, 57, 60]


def title():
    p = Piece('title', 24, 6, 168, 11); pl = [.8, 0, .4, .55, 0, .35]; form = [DR[:1] * 4, T1, T2, C1, T1, T2]
    for i, ph in enumerate(form):
        for j, b in enumerate(ph): p.strum(i * 4 + j, b, pl if i else [.7, 0, .45, 0, .4, 0], ghost=0, orn=.45, vol=.8)
    p.lead(8, T2, 'ney', 12, .7); p.lead(12, C1, 'ney', 24, .6); p.lead(20, T2, 'ney', 12, .8); p.lead(16, [[(0, 6)], [(A, 6)], [(C, 3), (A, 3)], [(G, 6)]], 'ghay', 0, .5, pan=-.3)
    for b in range(0, 24, 2): p.drums(b, [(0, 'B', .7), (5, 'k', .18)] if b % 4 else [(0, 'B', .8), (3, 'D', .3)])
    p.pads([(0, 4, DM), (4, 2, DM), (6, 2, AmM), (8, 2, BbM), (10, 2, CM), (12, 2, DM), (14, 2, GmM), (16, 2, DM), (18, 2, AmM), (20, 2, BbM), (22, 2, CM)], .45)
    p.finish(dict(dambura=(-20, .7), ney=(-24, 1.3), ghay=(-28, 1.2), drum=(-29, .8), pad=(-26, .5)), -18, .30, (2.6, 2.3))


def explore():
    p = Piece('explore', 40, 6, 252, 21); form = [DR, A1, A2, B1, B2, C1, C2, A1, A2, B2]
    for i, ph in enumerate(form):
        for j, b in enumerate(ph):
            pt = list(P68)
            if j == 3: pt = [1, .25, .6, .9, .6, .75]
            p.strum(i * 4 + j, b, pt, vol=[.7, .9, .92, 1, 1, .72, .75, .92, .95, 1][i])
    p.lead(20, C1, 'ney', 12, .72); p.lead(24, C2, 'ney', 12, .8); p.lead(12, [[(A, 6)], [(G, 3), (F, 3)], [(G, 3), (Bb, 3)], [(A, 6)]], 'ghay', 0, .55, pan=-.35); p.lead(36, B2, 'ghay', 0, .7, pan=-.35)
    lite, full, fill = [(0, 'D', .7), (3, 'T', .35), (5, 'k', .3)], [(0, 'D', 1), (2, 'k', .4), (3, 'T', .75), (4, 'k', .25), (5, 'T', .4)], [(0, 'D', 1), (1, 'k', .3), (2, 'T', .5), (3, 'D', .7), (4, 'T', .6), (4.5, 'k', .4), (5, 'T', .7), (5.5, 'k', .4)]
    for b in range(4, 40): p.drums(b, lite if 20 <= b < 27 or b < 8 else fill if b % 8 == 7 else full)
    p.pads([(0, 4, DM), (4, 2, DM), (6, 2, DM), (8, 2, DM), (10, 2, GmM), (12, 2, BbM), (14, 2, AmM), (16, 2, GmM), (18, 2, DM), (20, 2, DM), (22, 2, CM), (24, 2, DM), (26, 2, AmM), (28, 4, DM), (32, 2, BbM), (34, 2, DM), (36, 2, GmM), (38, 2, DM)], .4)
    p.finish(dict(dambura=(-19, .6), ney=(-25, 1.2), ghay=(-27, 1.1), drum=(-24, .6), pad=(-29, .4)), -18, .2)


def tense():
    p = Piece('tense', 16, 8, 184, 31); r1 = [[(D, 3), (D, 3), (Eb, 2)], [(D, 8)], [(D, 3), (F, 3), (Eb, 2)], [(D, 8)]]; r2 = [[(D, 3), (Eb, 3), (F, 2)], [(Eb, 4), (D, 4)], [(G, 3), (F, 3), (Eb, 2)], [(D, 8)]]
    for i, ph in enumerate([r1, r2, r1, r2]):
        for j, b in enumerate(ph): p.strum(b_ := i * 4 + j, b, [.8, .15, 0, .6, .15, 0, .55, .2] if j % 2 == 0 else [.75, 0, .15, 0, .2, 0, .15, .25], drone=D - 12 if i % 2 else A - 12, orn=.15, vol=.7)
        add(p.bus('fx'), scrape(i), n(p.at((i * 4 + 3) * 8 + 4)), .6, .4 if i % 2 else -.4); add(p.bus('fx'), scrape(i + 5), n(p.at((i * 4 + 1) * 8 + 6)), .35, -.5)
    p.lead(4, [[(D, 8)], [(Eb, 8)], [(D, 8)], [(0, 8)]], 'ghay', 0, .5, pan=-.3); p.lead(8, [[(A, 8)], [(Bb, 8)], [(A, 4), (G, 4)], [(F, 4), (Eb, 4)]], 'ghay', -12, .6, pan=.3); p.lead(12, [[(D, 8)], [(Eb, 8)], [(F, 4), (Eb, 4)], [(D, 8)]], 'ghay', 12, .45, pan=-.3)
    for b in range(16): p.drums(b, [(0, 'B', .9), (1, 'B', .5), (4, 'B', .6), (7, 'k', .3)] + ([(5, 'T', .25), (6, 'k', .35), (6.5, 'k', .25)] if b % 4 == 3 else []))
    dk = [26, 38, 45, 50, 51]; p.pads([(0, 4, [26, 38, 45, 50]), (4, 4, dk), (8, 4, [27, 39, 46, 50]), (12, 4, dk)], .25)
    p.finish(dict(dambura=(-23, .9), ghay=(-28, 1.4), drum=(-22, .6), pad=(-25, .5), fx=(-34, 1.5)), -19, .32, (2.8, 2.6))


def chase():
    p = Piece('chase', 40, 7, 330, 41); form = [Z, Z, X1, X2, Y1, Y2, Z, X1, Y1, Y2]; pt = [1, .45, .7, .92, .5, .88, .55]
    for i, ph in enumerate(form):
        for j, b in enumerate(ph): p.strum(i * 4 + j, b, pt, ghost=.2, orn=.2, vol=.95 if i in (0, 6) else 1)
    for b, ph, u in ((16, Y1, 0), (20, Y2, 0), (32, Y1, 12), (36, Y2, 12)): p.lead(b, ph, 'ghay', u, .85, .92, pan=-.3)
    p.lead(28, [[(A, 7)], [(G, 7)], [(F, 7)], [(E, 7)]], 'ney', 12, .7)
    base = [(0, 'D', 1), (1, 'k', .35), (2, 'T', .5), (3, 'T', .85), (4, 'k', .4), (5, 'T', .8), (6, 'k', .45)]; fill = [(0, 'D', 1), (1, 'T', .6), (1.5, 'k', .4), (2, 'T', .7), (3, 'S', .9), (3.5, 'k', .5), (4, 'T', .7), (5, 'S', .9), (5.5, 'T', .6), (6, 'T', .8), (6.5, 'T', .7)]
    for b in range(40):
        p.drums(b, fill if b % 8 == 7 else base); p.drums(b, [(0, 'B', 1), (3, 'B', .45), (5, 'B', .7)], 1, 'low')
        if b >= 16 and not 24 <= b < 28: p.drums(b, [(3, 'C', .8), (5, 'C', .9)], 1, 'clap')
    hum = [38, 45, 50]; p.pads([(0, 8, hum), (8, 2, hum), (10, 2, [36, 43, 48]), (12, 4, hum), (16, 2, BbM), (18, 2, AmM), (20, 2, GmM), (22, 2, DM), (24, 4, hum), (28, 2, DM), (30, 2, CM), (32, 2, BbM), (34, 2, AmM), (36, 2, GmM), (38, 2, DM)], .55)
    p.finish(dict(dambura=(-19, .4), ghay=(-24, .8), ney=(-27, 1), drum=(-21, .4), low=(-23, .2), clap=(-31, .8), pad=(-28, .3)), -17, .16, (1.4, 1.1))


def finale():
    tempo = [.80] * 7 + [.86] + [1.0] * 15 + [.97] + [1.02] * 8 + [.96, .88, .76, .60]
    p = Piece('finale', 36, 6, 211, 51, 8.5, tempo); pl = [.8, 0, .45, .6, 0, .4]
    for i, ph in enumerate([T1, T2]):
        for j, b in enumerate(ph): p.strum(i * 4 + j, b, pl, ghost=0, orn=.5, vol=.75)
    for i, ph in enumerate([T1, T2, B1, B2, T1, T2]):
        for j, b in enumerate(ph): p.strum(8 + i * 4 + j, b, P68, vol=.9 if i < 2 else 1)
    coda = [[(A, 3), (G, 1), (F, 2)], [(G, 3), (F, 1), (E, 2)], [(F, 2), (G, 1), (A, 3)], [(C, 2), (E, 1), (D, 3)]]
    for j, b in enumerate(coda): p.strum(32 + j, b, P68 if j < 2 else pl, ghost=.3 if j < 2 else 0, vol=[.9, .8, .7, .65][j])
    end = 36 * 6 - .001
    for k, (m, st) in enumerate([(A - 12, '1'), (D, '0')]): p.hits[st].append((p.grid[-1] + k * .07, m, .85, 's'))
    p.notes.append((round(float(p.grid[-1]) + .07, 4), D, 3.0)); add(p.bus('dambura'), string(6200, 's', 1), n(p.grid[-1] + .15), .3, 0); add(p.bus('dambura'), string(5700, 's', 2), n(p.grid[-1] + .11), .25, 0)
    p.lead(8, T1, 'ney', 12, .75); p.lead(12, T2, 'ney', 12, .85); p.lead(16, B1, 'ghay', 0, .8, pan=-.3); p.lead(20, B2, 'ghay', 0, .85, pan=-.3)
    p.lead(24, T1, 'ghay', 12, .85, pan=-.3); p.lead(28, T2, 'ghay', 12, .9, pan=-.3); p.lead(24, [[(D, 6)], [(F, 6)], [(A, 6)], [(G, 6)], [(F, 3), (A, 3)], [(d, 6)], [(Bb, 3), (G, 3)], [(E, 3), (D, 3)]], 'ney', 24, .75); p.lead(32, coda, 'ney', 12, .7)
    add(p.bus('ney'), line([(0, 5.5, D + 12, .5)], 'ney', 77)[0] * np.linspace(1, 0, n(6)) ** 1.2, n(p.grid[-1] + .1), .5, .2)
    full = [(0, 'D', 1), (2, 'k', .4), (3, 'T', .75), (4, 'k', .3), (5, 'T', .5)]; fill = [(0, 'D', 1), (1, 'k', .3), (2, 'T', .6), (3, 'D', .8), (4, 'T', .7), (4.5, 'k', .5), (5, 'T', .8), (5.5, 'T', .5)]
    for b in range(8, 34):
        p.drums(b, fill if b % 8 == 7 else full, .7 if b < 16 else 1 if b < 32 else .6)
        if b >= 16: p.drums(b, [(0, 'B', 1), (3, 'B', .5)], 1 if b < 32 else .6, 'low')
        if 16 <= b < 32: p.drums(b, [(3, 'C', .8)] + ([(0, 'C', .7)] if b >= 24 else []), 1, 'clap')
    add(p.bus('low'), drum('B', 1), n(p.grid[24 * 6]), .7); add(p.bus('low'), drum('B', 2), n(p.grid[-1]), .45)
    p.pads([(0, 2, DM), (2, 2, AmM), (4, 2, BbM), (6, 2, CM), (8, 2, DM), (10, 2, AmM), (12, 2, BbM), (14, 2, CM), (16, 2, BbM), (18, 2, AmM), (20, 2, GmM), (22, 2, DM), (24, 2, DM), (26, 2, AmM), (28, 2, BbM), (30, 1, GmM), (31, 1, CM), (32, 2, DM), (34, 1, BbM), (35, 1, CM)], .6)
    y = pad([38, 45, 50, 57, 62, 66], 3.5, 9, .55, .5, 4.6); at = n(p.grid[-1]); k = min(len(y), p.L - at); p.bus('pad')[at:at + k] += y[:k]  # major third: the light comes on

    def end_fade(x):
        k = n(2.5); x[-k:] *= np.cos(np.linspace(0, np.pi / 2, k))[:, None] ** 2; return x
    p.finish(dict(dambura=(-19, .6), ney=(-23, 1.2), ghay=(-24, 1.0), drum=(-23, .5), low=(-25, .4), clap=(-31, 1), pad=(-25, .4)), -17, .26, (2.8, 2.6), end_fade)


if __name__ == '__main__':
    for k in sys.argv[1:] or ['title', 'explore', 'tense', 'chase', 'finale']: globals()[k]()
