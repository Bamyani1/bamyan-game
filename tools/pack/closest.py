"""The smallest AVIF of a lossless picture that lies no further from it than the file the game has today: find(kind, original, today) gives its bytes and how it was made. Needs Pillow 13 and numpy.
kind: col (colour), nor (relief: measured in degrees), arm (shade, roughness, metal). Measured at full size and at the next five halvings, because most of a picture is seen small; fine detail must not fade either.
Where only part of a picture is worn (cars, people), `worn` says which dots: only they are measured, and the rest is drawn softly on from them (`fill`), because hard edges round unused parts cost up to half of a file."""
import io
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

YUV = np.array([[0.299, 0.587, 0.114], [-0.169, -0.331, 0.5], [0.5, -0.419, -0.081]], 'f4').T
# less than this nobody sees: of 255, brightness and colour or roughness and shade; relief in degrees; that is for full size, SMALL is what of it holds at each halving, where only a tint is left
UNSEEN = {'col': (0.6, 1.6), 'arm': (1, 1), 'nor': (0.8,)}
SMALL = (1, 0.72, 0.5, 0.4, 0.3, 0.3)


def halves(a, n=6):
    out = [a]
    for _ in range(n - 1):
        a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
        out.append(a)
    return out


def unit(a):
    a = a / 127.5 - 1
    return a / (np.linalg.norm(a, axis=2, keepdims=True) + 1e-9)


def fill(a, worn):
    """Dots nobody wears take the soft mean of the worn ones round them."""
    high, wide = worn.shape
    room = [(0, -high % 64), (0, -wide % 64)]
    a, worn = np.pad(a, [*room, (0, 0)]), np.pad(worn, room)
    down = [(a * worn[..., None], worn.astype('f4'))]
    while not any(n % 2 for n in down[-1][1].shape):
        x, w = (halves(q, 2)[1] * 4 for q in down[-1])
        k = np.minimum(w, 1) / np.maximum(w, 1e-9)
        down.append((x * k[..., None], w * k))
    x, w = down[-1]
    up = np.where(w[..., None] > 0, x / np.maximum(w, 1e-9)[..., None], x.sum((0, 1)) / max(w.sum(), 1e-9)).astype('f4')
    for x, w in down[-2::-1]:
        size = x.shape[1::-1]
        up = np.stack([np.asarray(Image.fromarray(up[..., i]).resize(size, Image.BILINEAR)) for i in range(3)], -1)
        up = x + up * (1 - np.minimum(w, 1)[..., None])
    return np.where(worn[..., None], a, up)[:high, :wide]


rms = lambda a: float(np.sqrt((a * a).mean()))


def off(kind, a, b, worn=None):
    """How far b is from the original a, and how much of its fine detail b has."""
    far = []
    worn = np.ones(a.shape[:2], 'f4') if worn is None else worn.astype('f4')
    h, w = (n // 32 * 32 for n in worn.shape)
    for x, y, w in zip(*(halves(q[:h, :w]) for q in (a, b, worn))):
        x, y = (q[w > 0.999][:, None] for q in (x, y))
        if not len(x):
            break
        if kind == 'nor':
            far.append(rms(np.degrees(2 * np.arcsin(np.clip(np.linalg.norm(unit(x) - unit(y), axis=2) / 2, 0, 1)))))
        elif kind == 'col':
            d = (x - y) @ YUV
            far += [rms(d[..., 0]), rms(d[..., 1:])]
        else:
            far += [rms((x - y)[..., i]) for i in (1, 0)]
    face = {'nor': lambda p: unit(p)[..., :2], 'col': lambda p: p @ YUV[:, 0], 'arm': lambda p: p[..., 1]}[kind]
    both = (worn[:, 1:] > 0) & (worn[:, :-1] > 0)
    grain = lambda p: np.abs(np.diff(face(p), axis=1))[both].mean()
    return np.array(far), grain(b) / max(grain(a), 1e-6)


def pack(im, tune, q, threads=2):
    f = io.BytesIO()
    im.save(f, 'AVIF', quality=q, subsampling='4:4:4', speed=6, max_threads=threads, advanced={'tune': tune})
    return f.getvalue()


arr = lambda im: np.asarray(im, 'f4')
opened = lambda b: arr(Image.open(io.BytesIO(b)).convert('RGB'))


# where the original is gone and today's file has to stand for it: the most a new one may lie off
NEAR = {'col': (1.5, 1.95), 'nor': (2.5,), 'arm': (2, 2.5)}


def near(kind, a, b, worn):
    far, grain = off(kind, a, b, worn)
    return bool((far <= np.outer(SMALL, NEAR[kind]).ravel()[: len(far)] + 0.05).all() and grain >= 0.97)


def level(im):
    """The coder's way from RGB to brightness and colour rounds half a step towards green, everywhere. On a dyed jacket that was seen. This moves a picture as far the other way, by dots here and there; once is too much or too little, twice is right."""
    a, lean, put = arr(im), 0, im
    dots = np.random.default_rng(1).random(a.shape[:2])[..., None]
    for _ in range(2):
        lost = a - opened(pack(put, 'psnr', 90))
        lean = lean + np.stack([gaussian_filter(lost[..., i], 12) for i in range(3)], -1)
        put = Image.fromarray(np.floor(a + lean + dots).clip(0, 255).astype('u1'))
    return put


def lean_of(lost, worn=None):
    return float(np.abs((lost.reshape(-1, 3) if worn is None else lost[worn]).mean(0) @ YUV).max())


def calm(a, b, worn=None, most=0.25):
    """No tint over all that is worn: a quarter of a step at most, in brightness and in colour."""
    return lean_of(a - b, worn) <= most


def even(im, tune, q, worn=None):
    """im packed with that lean taken out at this very quality, where flat cloth leans its own way: the calmest of four tries, measured on what is worn."""
    a, lean, best = arr(im), 0, None
    dots = np.random.default_rng(1).random(a.shape[:2])[..., None]
    for _ in range(4):
        b = pack(Image.fromarray(np.floor(a + lean + dots).clip(0, 255).astype('u1')), tune, q)
        lost = a - opened(b)
        tint = lean_of(lost, worn)
        best = min(best or (tint, b), (tint, b), key=lambda x: x[0])
        lean = lean + np.stack([gaussian_filter(lost[..., i], 12) for i in range(3)], -1)
    return best[1]


def good(kind, a, today, b, worn=None):
    (far, grain), (most, had) = off(kind, a, b, worn), off(kind, a, today, worn)
    if kind in UNSEEN:
        most = np.maximum(most, np.outer(SMALL, UNSEEN[kind]).ravel()[: len(most)])
    return bool((far <= most + 0.05).all() and grain >= 0.97 * min(had, 1))


def find(kind, original, today, worn=None):
    a, t = original.convert('RGB'), today.convert('RGB')
    if a.size != t.size:
        a = a.resize(t.size, Image.LANCZOS)
    w, h = a.size
    s, u = min(512, w), min(512, h)
    put = level(a) if kind == 'col' else a
    # tried on three parts, checked on the whole; what is worn only here and there is tried whole
    parts = [tuple(p.crop((x, y, x + s, y + u)) for p in (a, t, put)) for x, y in {(0, 0), (w - s, h - u), ((w - s) // 2, (h - u) // 2)}] if worn is None else [(a, t, put)]
    best = None
    for tune in ('iq', 'psnr'):
        lo, hi = 15, 97
        while hi - lo > 1:
            q = (lo + hi) // 2
            lo, hi = (lo, q) if all(good(kind, arr(p), arr(o), opened(pack(n, tune, q, 1)), worn) for p, o, n in parts) else (q, hi)
        size = sum(len(pack(n, tune, min(hi, 96), 1)) for _, _, n in parts)
        if best is None or size < best[0]:
            best = (size, tune, hi)
    _, tune, q = best
    while True:
        b = even(a, tune, q, worn) if kind == 'col' else pack(a, tune, q)
        if q > 95 or good(kind, arr(a), arr(t), opened(b), worn) and (kind != 'col' or calm(arr(a), opened(b), worn, max(0.25, lean_of(arr(a) - arr(t), worn)))):
            return b, tune, q
        q += 2


def again(kind, today, worn, ready):
    """Today's picture once more with soft unused parts (ready), as small as `near` allows."""
    t, best = arr(today), None
    put = level(ready) if kind == 'col' else ready
    for tune in ('iq', 'psnr'):
        lo, hi = 30, 92
        while hi - lo > 2:
            q = (lo + hi) // 2
            b = pack(put, tune, q, 1)
            if near(kind, t, opened(b), worn):
                hi = q
                best = min(best or (b, tune, q), (b, tune, q), key=lambda x: len(x[0]))
            else:
                lo = q
    if kind != 'col' or not best:
        return best
    _, tune, q = best
    while q < 96:
        b = even(ready, tune, q, worn)
        if near(kind, t, opened(b), worn) and calm(t, opened(b), worn):
            return b, tune, q
        q += 3
