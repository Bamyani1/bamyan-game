"""How places answer: street, room, cave, the great niche and the open valley, for the mixer's convolvers. Recorded in real places; only the answer, without the sound itself.
Usage: python echo.py <folder for the recordings> [names]. Missing recordings are fetched (field_sources.json)."""
from field import *


def answer(x, sec, t60, skip, lo=60, hi=16000, low=1.0):
    """From `skip` seconds after the first sound on. Each band dies away in the time asked for (low, middle, high), so that a hall can be a cave; 0 leaves it as it is."""
    m = np.abs(x).max(1); x = x[max(0, int(np.argmax(m > m.max() * .5)) - 8):]; L = n(sec); x = np.pad(x, ((0, max(0, L - len(x))), (0, 0)))[:L]; t = np.arange(L) / SR; o = np.zeros((L, 2))
    for (a, b), want, g in zip(((lo, 500), (500, 3000), (3000, hi)), t60, (low, 1, 1)):
        y = x if a > lo else flt(x, 'high', lo); y = flt(y, 'high', a, 2) if a > lo else y; y = flt(y, 'low', b, 2); e = np.cumsum((y ** 2).sum(1)[::-1])[::-1]; d = 10 * np.log10(e / e[0] + 1e-12)
        i, j = np.argmax(d < -8), np.argmax(d < -24); has = (j - i) / SR * 60 / 16 if j > i and want else want or 1; o += g * y * (10 ** (-3 * t * (1 / (want or has) - 1 / has)).clip(None, 40))[:, None]
    k = n(skip); w = np.clip((np.arange(L) - k) / n(.002), 0, 1); o = o * w[:, None]; o = o / np.sqrt((o ** 2).sum()) * 4; return fade(o, .0005, sec * .25)


def apart(x):
    """Both ears hear the same place, not the same wave."""
    x = x if np.corrcoef(x[n(.01):n(.3)].T)[0, 1] > -.5 else x[:, [0, 0]]
    if abs(np.corrcoef(x[n(.01):n(.3)].T)[0, 1]) < .6: return x
    h = np.random.default_rng(4).standard_normal((n(.03), 2)) * np.exp(-np.arange(n(.03)) / n(.008))[:, None]; h /= np.sqrt((h ** 2).sum(0)); return np.stack([fftconvolve(x[:, c], h[:, c])[:len(x)] for c in (0, 1)], 1)


def shot_away(sec):
    """The valley: what came back after shots in the open, with the colour of the shot itself taken out."""
    o = 0
    for i, t in ((25, 9.35), (23, .96)):
        x = load(get(f'mosin_{i}'), 2, t - .1, t + sec + .3); e = edge(x, .1); y = x[e:e + n(sec)]; N = 2 * len(y); D = np.fft.rfft(y[:n(.03)] * np.hanning(2 * n(.03))[n(.03):, None], N, axis=0); P = (np.abs(D) ** 2).mean(1, keepdims=True)
        H = np.fft.rfft(y, N, axis=0) * np.conj(D) / (P + P.max() * 3e-3); h = np.fft.irfft(H, N, axis=0)[:len(y)]; o = o + h / np.sqrt((h ** 2).sum())
    return o


# the length sets the loudness too: a convolver evens its answer out over its whole length
def give(name, x): save(name, x / np.abs(x).max() * .9, kbps=128)
def ir_street(): give('ir_street', answer(load(get('ir_street')), .5, (.42, .5, .36), .006, low=1.9))
def ir_room(): give('ir_room', answer(apart(load(get('ir_flat'))), .6, (.4, .36, .26), .003, low=1.4))
def ir_cave(): give('ir_cave', answer(load(get('ir_hall')), 1.3, (1.1, 1.0, .55), .004))
def ir_niche(): give('ir_niche', answer(apart(load(get('ir_church'))), 2.4, (1.9, 1.9, .9), .025))
def ir_valley(): give('ir_valley', answer(shot_away(2.6), 2.6, (0, 0, 0), .06, 70, low=1.3))


USED = dict(ir_street=('ir_street',), ir_room=('ir_flat',), ir_cave=('ir_hall',), ir_niche=('ir_church',), ir_valley=('mosin_23', 'mosin_25'))
if __name__ == '__main__':
    names = MINE or list(USED)
    for q in names: globals()[q]()
    finish('echo', names, USED, SRC, {q: 'the direct sound taken off, the time in which it dies away set for the place' for q in USED})
