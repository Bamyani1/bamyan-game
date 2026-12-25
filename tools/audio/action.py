"""Action score of Sangar in layers that lie on top of each other: same key, same seven beats, same bar lines.
Played by real instruments, note by note. Usage: python action.py <folder with the libraries> [names]
The folder holds vs/ (VSCO 2 CE, unpacked .xrni), vc/ (VCSL) and rb/ (rubab strokes); links in docs/credits/action_music.json."""
import sys, os, re, glob
from functools import lru_cache
from fractions import Fraction
import soundfile as sf
from scipy.signal import resample_poly
from dsp import *

LIB = sys.argv[1]; WANT = sys.argv[2:]
E8 = 60 / 328; PER = 7; BAR = PER * E8; STEP = dict(c=0, d=2, e=4, f=5, g=7, a=9, b=11)
D, Eb, F, G, A, Bb, C = 50, 51, 53, 55, 57, 58, 60
RNG = np.random.default_rng(7)


@lru_cache(maxsize=None)
def raw(f):
    x, sr = sf.read(f, always_2d=True); x = x.mean(1)
    if sr != SR: q = Fraction(SR, sr).limit_denominator(1000); x = resample_poly(x, q.numerator, q.denominator)
    e = np.abs(x); k = int(np.argmax(e > e.max() * .04)); return x[max(0, k - n(.004)):]


@lru_cache(maxsize=None)
def keys(kind):
    """What notes an instrument was recorded on: {midi: [files]}."""
    d, pat = {'bass': ('vs/ContrabassSpic/SampleData', '_v3_'), 'bassl': ('vs/ContrabassSusVB/SampleData', '_v3_'), 'cello': ('vs/CelloEnsSpic/SampleData', '_v2_'), 'cellol': ('vs/CelloEnsSusVib-Quiet/SampleData', ''), 'cellot': ('vs/CelloEnsTrem/SampleData', '_v2_'),
              'viola': ('vs/ViolaEnsSpic/SampleData', '_v2_'), 'violin': ('vs/ViolinEnsSpic/SampleData', '_v2_'), 'violint': ('vs/ViolinEnsTrem/SampleData', '_v2'), 'horn': ('vs/FHornSus/SampleData', '_v2_'), 'trombone': ('vs/TromboneSus/SampleData', '_v2_'), 'solo': ('vs/SViolinVib-Quiet/SampleData', ''),
              'lute': ('vc/*/*/*/Strumstick/Finger', '_vl3_'), 'lutes': ('vc/*/*/*/Strumstick/Finger', '_vl1_')}[kind]
    out = {}
    for f in sorted(glob.glob(f'{LIB}/{d}/*')):
        m = re.search(r'[_ ]([a-gA-G])(#?)(\d)[_.]', os.path.basename(f))
        if m and pat in f: out.setdefault(STEP[m[1].lower()] + (m[2] == '#') + 12 * int(m[3]) + (12 if kind == 'solo' else 24), []).append(f)
    return out


RUBAB = {46.91: 'RBB_01', 68.36: 'RBB_61', 69.39: 'RBB_25', 72.90: 'RBB_59'}


@lru_cache(maxsize=None)
def tone(kind, midi, rr=0):
    if kind == 'rubab': k = min(RUBAB, key=lambda q: abs(q - midi)); f = f'{LIB}/rb/{RUBAB[k]}.flac'
    else: K = keys(kind); k = min(K, key=lambda q: abs(q - midi)); f = K[k][rr % len(K[k])]
    q = Fraction(2 ** ((k - midi) / 12)).limit_denominator(80); y = raw(f)[:n(12)]
    if q != 1: y = resample_poly(y, q.numerator, q.denominator)
    w = n(.05); r = np.sqrt(np.convolve(y[:n(1.5)] ** 2, np.ones(w) / w, 'same').max()) + 1e-9; return y / r * .2


@lru_cache(maxsize=None)
def hit(pat, rr=0):
    f = sorted(q for d in ('vc/*/*/*/*', 'vs/GM-StylePerc/SampleData') for q in glob.glob(f'{LIB}/{d}/*') if re.search(pat, q)); y = raw(f[rr % len(f)])
    w = n(.03); r = np.sqrt(np.convolve(y ** 2, np.ones(w) / w, 'same').max()) + 1e-9; return y / r * .2


DRUM = dict(D='HDrumL_Hit_v3', d='HDrumL_Hit_v2', M='HDrumL_HitMuted_v3', S='HDrumS_Hit_v3', s='HDrumS_HitMuted_v2', T='Darbuka_1_hit_vl2', k='Darbuka_4_hit_vl1', K='Darbuka_3_hit_vl2', t='Darbuka_2_hit_vl2', B='BDrumNew_hit_v5', G='BDrumNew_hit_v7', b='BDrumNew_hit_v3', Y=r'\(tamb1-hit_v2', y=r'\(tamb1-shake', C=r'suscymb1-hitstick_f', X='bassdrum_hit_ff')
CUT = dict(D=1.4, d=1.2, B=1.8, G=2.4, X=2.6, C=3.0, b=1.6)


class Layer:
    def __init__(s, bars, bar=BAR, per=PER, tail=0.0): s.bar, s.e, s.loop = bar, bar / per, tail == 0; s.L = n(bars * bar + tail); s.o = np.zeros((s.L, 2))

    def put(s, y, t, g, pan):
        i = n(max(0, t)); y = y if s.loop else y[:max(0, s.L - i)]; add(s.o, y, i, g, pan)

    def note(s, kind, bar, e8, midi, long, v=1.0, pan=0.0, a=.002, rel=.09, human=.006):
        """long in eighths"""
        y = tone(kind, midi, int(RNG.integers(4))); m = min(len(y), n(long * s.e + rel)); s.put(fade(y[:m], a, min(rel, m / SR * .5)), bar * s.bar + e8 * s.e + RNG.normal(0, human), v * RNG.uniform(.9, 1.07), pan)

    def drums(s, bar, text, v=1.0, pan=0.0, of=None):
        """One letter per eighth; two letters in brackets share it. '.' is a rest."""
        cells = re.findall(r'\[[^]]*\]|.', text)
        for i, c in enumerate(cells):
            L = c.strip('[]')
            for j, q in enumerate(L):
                if q == '.': continue
                y = hit(DRUM[q], int(RNG.integers(4)))[:n(CUT.get(q, .7))]; s.put(fade(y, .0005, .1), bar * s.bar + (i + j / len(L)) * s.e + RNG.normal(0, .0035), v * RNG.uniform(.82, 1.08), pan + RNG.uniform(-.08, .08))

    def done(s, name, lu, wet=.15, room=(1.8, 1.5), hp=35, kbps=None, mono=False, **meta):
        x = s.o; x = x + reverb(x, ir(room[0], room[1], 180, 4600, 5, .016), s.loop) * wet; x = loopfilt(x, 'high', hp) if s.loop else fade(filt(x, 'high', hp), .001, 1.2); x = level(x, lu, -2)
        if mono: x = x.mean(1) * 1.0
        save(name, x, loop=s.loop, kbps=kbps or (64 if mono else 96), bar=round(s.bar, 6), beat=round(s.bar / 7 if s.loop else s.bar, 6), **meta)


CHORD = [D, D, D, Eb, D, D, C - 12, D, Bb - 12, Bb - 12, C - 12, C - 12, D, Eb, A - 12, D]


def act_low():
    """Hiding: the floor under everything. Basses and cellos on long notes, a far drum."""
    p = Layer(32)
    for b in range(0, 32, 2):
        r = CHORD[b % 16]; q = CHORD[b % 16 + 1]
        for i, m in enumerate((r, q)):
            if r == q and i: break
            L = 14 if r == q else 7; p.note('bassl', b + i, 0, m - 12, L, 1, -.15, .35, .8, .02); p.note('cellol', b + i, 0, m, L, .55, .25, .5, .9, .02)
        if b % 8 == 4: p.note('solo', b, 3, 74 if b < 16 else 81, 22, .16, .5, .9, 1.6, .02)
    for b in range(0, 32, 4): p.drums(b, 'b......', .8); p.drums(b + 3, '.....bb' if b % 8 else '.....b.', .35)
    p.done('act_low', -25, .35, (3.0, 2.6), 30, kbps=64)


def act_pulse():
    """Being looked for: the lute on two strings, dry and close, never resting."""
    p = Layer(16)
    for b in range(16):
        r = CHORD[b]; pat = [(0, r, 1), (1, r, .4), (2, r, .55), (3, r + 7 if r != Eb else r + 6, .8), (4, r, .4), (5, r + 1 if b % 4 == 3 and r == D else r, .8), (6, r, .45)]
        for e, m, v in pat: p.note('lute', b, e, m, .55, v * .8, -.25, .001, .06)
        for e in (0, 3, 5): p.note('cello', b, e, r - 12 if r > 47 else r, 1, .5, .3, .002, .1)
        if b % 2: p.note('viola', b, 6, 62 if b % 4 == 1 else 63, .8, .22, .45)
    p.done('act_pulse', -26, .18, (1.4, 1.2), 60, kbps=72)


def act_drum():
    """Hand drums and darbuka: three, two, two."""
    p = Layer(16)
    for b in range(16): p.drums(b, ['D.kT.Tk', 'D.kTkT.', 'D.[kk]T.T.', 'DkTS[kk]Tk'][b % 4] if b % 8 != 7 else 'D[TT]kS[TT]S[tt]', 1, -.12); p.drums(b, 's.ss.s.' if b % 2 else 's..s.ss', .3, .35); p.drums(b, '...Y.Y.', .16, .5)
    p.done('act_drum', -23, .12, (1.0, .8), 45, kbps=72)


def act_big():
    """The fight itself: big drums that leave the high notes to the guns."""
    p = Layer(16)
    for b in range(16): p.drums(b, ['G..B.B.', 'G..B.[BB]B', 'G..B.B.', 'G.BB.BB'][b % 4] if b % 8 != 7 else 'GBBG[BB]GG', 1); p.drums(b, 'X......' if b % 4 == 0 else '.......', .8); p.drums(b, 'M..M.M.', .5, .2)
    p.drums(0, 'C......', .18, .3); p.done('act_big', -20.5, .16, (1.6, 1.3), 32, mono=True, kbps=56)


R = {'a': [(D, 1), (D, 1), (F, 1), (Eb, 2), (D, 2)], 'b': [(D, 1), (D, 1), (G, 1), (F, 2), (Eb, 1), (F, 1)], 'c': [(A, 2), (G, 1), (F, 2), (G, 1), (F, 1)], 'd': [(Eb, 1), (F, 1), (Eb, 1), (D, 2), (D, 1), (C - 12, 1)], 'e': [(Eb, 1), (Eb, 1), (G, 1), (F, 2), (Eb, 2)],
     'f': [(C - 12, 1), (D, 1), (Eb, 1), (F, 2), (Eb, 2)], 'g': [(F, 2), (G, 1), (A, 2), (Bb, 2)], 'h': [(D, 1), (F, 1), (Bb, 1), (A, 2), (G, 1), (F, 1)], 'i': [(G, 2), (A, 1), (G, 2), (F, 1), (Eb, 1)], 'j': [(G, 1), (F, 1), (Eb, 1), (F, 2), (G, 2)], 'k': [(A, 1), (A, 1), (Bb, 1), (A, 2), (G, 1), (A, 1)],
     'l': [(A, 1), (G, 1), (F, 1), (Eb, 2), (C - 12, 2)], 'm': [(D, 3), (D, 2), (D, 2)], 'n': [(D + 12, 2), (C, 1), (D + 12, 2), (C, 1), (Bb, 1)], 'o': [(C, 2), (Bb, 1), (A, 2), (G, 1), (F, 1)]}
FORM = 'abaeabfdghijkelm' + 'nboeabfdghijnelm'


def act_riff():
    """Rubab and long-necked lute together, basses under them."""
    p = Layer(32)
    for b, ch in enumerate(FORM):
        e = 0; r = CHORD[b % 16]
        for m, k in R[ch]:
            p.note('lute', b, e, m, k * .95, .95, -.2, .001, .12); p.note('lute', b, e, r - (0 if r < 50 else 12), .8, .4, -.35, .001, .08); p.note('rubab', b, e, m + 12, k * .95, .75, .3, .001, .14)
            if k > 1: p.note('lute', b, e + 1, m, .6, .5, -.2, .001, .07); p.note('rubab', b, e + 1, m + 12, .8, .34, .3, .001, .09)
            e += k
        for q, v in ((0, 1), (3, .8), (5, .8)): p.note('bass', b, q, r - 12, 1.2, .75 * v, 0, .002, .12); p.note('cello', b, q, r if r > 47 else r + 12, 1, .5 * v, .15, .002, .1)
    p.done('act_riff', -21.5, .16, (1.5, 1.2), 45, kbps=88)


def act_high():
    """He is seen, or he runs: strings driving in eighths, horns over them in long notes."""
    p = Layer(32); top = [D + 12, D + 12, C, D + 12, Bb, C, D + 12, A]; second = [A + 12, G + 12, F + 12, G + 12, F + 12, G + 12, A + 12, A + 12]
    for b in range(32):
        r = CHORD[b % 16]; ch = {D: (62, 69), Eb: (63, 67), C - 12: (60, 67), Bb - 12: (62, 65), A - 12: (61, 64)}[r]
        for e in range(7): v = (1, .4, .55, .9, .45, .85, .5)[e]; p.note('viola', b, e, ch[0], .7, .55 * v, -.4, .001, .07); p.note('violin', b, e, ch[1] + (12 if b >= 16 else 0), .7, .5 * v, .4, .001, .07)
    for i in range(16):
        b = i * 2; m = (top if i < 8 else second)[i % 8]
        for u, v in (('horn', .8), ('trombone', .35)): p.note(u, b, 0, m - 12 if m > 65 else m, 13.6, v, .1, .09, .3, .012)
        if i >= 8: p.note('violint', b, 0, m, 13.6, .5, -.1, .3, .4, .01)
    p.done('act_high', -22.5, .24, (2.2, 1.9), 110, kbps=72)


def act_sad():
    """Somebody is lost: the lute alone, then a violin and the cellos."""
    bar = 3.3; p = Layer(12, bar, 6); mel = [[(A, 3), (G, 1), (F, 2)], [(Eb, 4), (D, 2)], [(D, 2), (F, 1), (G, 3)], [(F, 6)], [(Bb, 3), (A, 1), (G, 2)], [(A, 4), (F, 2)], [(G, 2), (F, 1), (Eb, 3)], [(D, 6)], [(D + 12, 3), (C, 1), (Bb, 2)], [(A, 3), (G, 3)], [(F, 2), (Eb, 1), (C - 12, 3)], [(D, 6)]]; low = [D, C - 12, Bb - 12, F - 12 + 12, G - 12, D, C - 12, D, Bb - 12, F, C - 12, D]
    for b, ph in enumerate(mel):
        e = 0
        for m, k in ph: p.note('lutes', b, e, m, k + 2, .9, -.15, .001, .5, .02); e += k
        p.note('lutes', b, 0, low[b] - (12 if low[b] > 49 else 0), 5.5, .45, -.3, .001, .5, .012)
        if b >= 4: p.note('cellol', b, 0, low[b], 6, .42, .3, .5, .9, .02)
        if b >= 4 and b % 2 == 0: p.note('solo', b, 0, ph[0][0] + 12, 11, .34, .35, .7, 1.2, .02)
    p.done('act_sad', -23, .4, (3.2, 2.8), 40, kbps=88)


def act_won():
    """The place is free: the riff once more, open, and the drums let go."""
    p = Layer(6, tail=3.2); L = [[(D, 1), (F, 1), (G, 1), (A, 2), (G, 1), (A, 1)], [(C, 2), (Bb, 1), (A, 2), (G, 2)], [(D, 1), (F, 1), (G, 1), (A, 2), (C, 2)], [(D + 12, 7)]]
    for b, ph in enumerate(L):
        e = 0
        for m, k in ph: p.note('lute', b, e, m, k if k < 7 else 14, 1, -.2, .001, .3); p.note('rubab', b, e, m + 12, k if k < 7 else 9, .8, .3, .001, .4); e += k
        p.drums(b, ['D.kT.Tk', 'D.kTkT.', 'DkTS[TT]SS', 'G......'][b]); r = [D, F, G, D][b]
        p.note('bassl', b, 0, r - 12, 7 if b < 3 else 16, .7, 0, .05, .7); p.note('horn', b, 0, r + (7 if b != 1 else 0), 6.8 if b < 3 else 16, .55, .15, .08, .9)
    for m in (62, 69, 74): p.note('violint', 3, 0, m, 16, .3, .2, .05, 1.8)
    p.drums(3, 'X......'); p.done('act_won', -18, .3, (2.6, 2.3), 40, kbps=104)


def act_lost():
    """It went wrong: one blow, and the line falls."""
    p = Layer(4, tail=2.6); p.drums(0, 'G......'); p.drums(0, 'X......'); p.drums(2, 'b..b...', .5)
    for b, e, m, k in ((0, 0, A, 4), (0, 4, G, 3), (1, 0, F, 4), (1, 4, Eb, 5), (2, 2, D, 14)): p.note('lutes', b, e, m, k + 1, 1, -.15, .001, .6); p.note('cellol', b, e, m - 12, k, .6, .25, .1, .6)
    p.note('bassl', 0, 0, D - 12, 13, .8, 0, .02, .8); p.note('bassl', 2, 2, D - 12, 13, .8, 0, .05, 1.4); p.done('act_lost', -20, .4, (3, 2.6), 32, kbps=80)


for k, f in [(k, f) for k, f in globals().items() if k.startswith('act_') and callable(f)]:
    if not WANT or k in WANT: f()


def finish():
    """manifest and credits"""
    import json
    mp = ROOT + '/public/assets/audio/manifest.json'; man = json.load(open(mp)); man.update(INDEX); json.dump(dict(sorted(man.items())), open(mp, 'w'), separators=(',', ':'))
    src = [('Acoustic String Instrument Sample Library (rubab)', 'DJ Okay', 'https://archive.org/details/a-gt-85', 'CC BY 4.0'), ('VSCO 2 Community Edition (strings, brass, drums)', 'Versilian Studios', 'https://versilian-studios.com/vsco-community/', 'CC0 1.0'), ('Versilian Community Sample Library (lute, hand drums, darbuka, bass drum)', 'Versilian Studios', 'https://versilian-studios.com/vcsl/', 'CC0 1.0')]
    names = sorted(k for k in man if k.startswith('act_')); rows = [dict(what=f'audio/{k}.m4a', title=t, author=a, link=l, licence=c, changes='single notes and strokes tuned, cut and played as our own piece (tools/audio/action.py)') for k in names for t, a, l, c in src if 'rubab' not in t or k in ('act_riff', 'act_won')]
    json.dump(rows, open(ROOT + '/docs/credits/action_music.json', 'w'), indent=1, ensure_ascii=False)


finish()
