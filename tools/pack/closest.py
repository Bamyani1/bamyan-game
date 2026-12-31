"""The smallest AVIF of a lossless picture that lies no further from it than the file the game has today: find(kind, original, today) gives its bytes and how it was made. Needs Pillow 13 and numpy.
kind: col (colour), nor (relief: measured in degrees), arm (shade, roughness, metal). Measured at full size and at the next three halvings, because most of a picture is seen small; fine detail must not fade either."""
import io
import numpy as np
from PIL import Image

YUV = np.array([[0.299, 0.587, 0.114], [-0.169, -0.331, 0.5], [0.5, -0.419, -0.081]], 'f4').T
# of 255; less than this nobody sees: brightness and colour, or roughness and shade
UNSEEN = {'col': (0.6, 1.6), 'arm': (1, 1)}


def halves(a, n=4):
    out = [a]
    for _ in range(n - 1):
        a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
        out.append(a)
    return out


def unit(a):
    a = a / 127.5 - 1
    return a / (np.linalg.norm(a, axis=2, keepdims=True) + 1e-9)


rms = lambda a: float(np.sqrt((a * a).mean()))


def off(kind, a, b):
    """How far b is from the original a, and how much of its fine detail b has."""
    far = []
    for x, y in zip(halves(a), halves(b)):
        if kind == 'nor':
            far.append(rms(np.degrees(2 * np.arcsin(np.clip(np.linalg.norm(unit(x) - unit(y), axis=2) / 2, 0, 1)))))
        elif kind == 'col':
            d = (x - y) @ YUV
            far += [rms(d[..., 0]), rms(d[..., 1:])]
        else:
            far += [rms((x - y)[..., i]) for i in (1, 0)]
    face = {'nor': lambda p: unit(p)[..., :2], 'col': lambda p: p @ YUV[:, 0], 'arm': lambda p: p[..., 1]}[kind]
    grain = lambda p: np.abs(np.diff(face(p), axis=1)).mean()
    return np.array(far), grain(b) / max(grain(a), 1e-6)


def pack(im, tune, q, threads=2):
    f = io.BytesIO()
    im.save(f, 'AVIF', quality=q, subsampling='4:4:4', speed=6, max_threads=threads, advanced={'tune': tune})
    return f.getvalue()


arr = lambda im: np.asarray(im, 'f4')
opened = lambda b: arr(Image.open(io.BytesIO(b)).convert('RGB'))


def good(kind, a, today, b):
    (far, grain), (most, had) = off(kind, a, b), off(kind, a, today)
    if kind in UNSEEN:
        most = np.maximum(most, np.tile(UNSEEN[kind], len(most) // 2))
    return bool((far <= most + 0.05).all() and grain >= 0.97 * min(had, 1))


def find(kind, original, today):
    a, t = original.convert('RGB'), today.convert('RGB')
    if a.size != t.size:
        a = a.resize(t.size, Image.LANCZOS)
    w, h = a.size
    s, u = min(512, w), min(512, h)
    # tried on three parts, checked on the whole
    parts = [tuple(p.crop((x, y, x + s, y + u)) for p in (a, t)) for x, y in {(0, 0), (w - s, h - u), ((w - s) // 2, (h - u) // 2)}]
    best = None
    for tune in ('iq', 'psnr'):
        lo, hi = 15, 97
        while hi - lo > 1:
            q = (lo + hi) // 2
            lo, hi = (lo, q) if all(good(kind, arr(p), arr(o), opened(pack(p, tune, q, 1))) for p, o in parts) else (q, hi)
        size = sum(len(pack(p, tune, min(hi, 96), 1)) for p, _ in parts)
        if best is None or size < best[0]:
            best = (size, tune, hi)
    _, tune, q = best
    while True:
        b = pack(a, tune, q)
        if q > 95 or good(kind, arr(a), arr(t), opened(b)):
            return b, tune, q
        q += 2
