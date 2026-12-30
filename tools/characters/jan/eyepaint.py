"""The skin round his new eyes, painted point for point from the close picture: lids, their wet edges, the pink corners. Everything outside the ninth ring stays as skin.py made it, and the picture takes its tone from there.

python eyepaint.py <body.npz> <face3.npz> <eyes_close_2.jpg> <folder with face_col.jpg, face_nor.jpg, face_rough.jpg>"""

import sys

import cv2
import numpy as np
from matplotlib.path import Path
from scipy.spatial import cKDTree

import lines
import skin

MM, soft = lines.MM, skin.soft


def anew(body, face):
    """The finer skin of the head with both new eyes in it, what eye.build made of each, and skin.Head."""
    import bpy  # noqa: F401, brings mathutils
    import eyeskin
    import head
    import wear

    H = skin.Head(body, face, 64)
    x = head.Head(wear.Suit(body), body, face).skin(1)[0]
    head.rims(x, H)
    return *eyeskin.put(x, H, eyeskin.rounded(H), lines.Close()), H


def at(im, q):
    return np.concatenate([cv2.remap(im, x[None, :, 0].astype(np.float32), x[None, :, 1].astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)[0] for x in np.array_split(q, len(q) // 30000 + 1)])


def dense(p):
    p = np.asarray(p, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    t = np.arange(0, s[-1], 0.25)
    return np.stack([np.interp(t, s, p[:, k]) for k in (0, 1)], 1)


def bare(im, wide, high):
    """The skin without the thin dark hairs on it."""
    return cv2.GaussianBlur(cv2.morphologyEx(im, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (wide, high))), (0, 0), 1.6)


def tone(photo, colour, head, eyes):
    """What the light of the picture has to be multiplied with, as a soft picture of its own: read just outside the ninth ring, carried on inwards."""
    ring = np.concatenate([r["px"][r["base"] : r["start"]] for r in eyes.values()])
    q = lines.Close()(head.P)
    ok = head.on & (head.P[..., 1] < -0.05) & (head.N[..., 1] < -0.35) & (head.tkind[np.maximum(head.who, 0)] == 0)
    ok[ok] = cKDTree(ring).query(q[ok])[0] < 9 * MM
    for r in eyes.values():
        ok[ok] = ~Path(r["px"][r["base"] : r["start"]]).contains_points(q[ok])
    q, plain = q[ok], cv2.GaussianBlur(photo, (0, 0), 3.0)
    ratio = np.log(cv2.GaussianBlur(colour, (0, 0), 4.0)[ok] + 1e-3) - np.log(at(plain, q) + 1e-3)
    h, w = photo.shape[:2]
    i = np.round(q).astype(int).clip(0, [w - 1, h - 1])
    total, many = np.zeros((h, w, 3), np.float32), np.zeros((h, w), np.float32)
    np.add.at(total, (i[:, 1], i[:, 0]), ratio)
    np.add.at(many, (i[:, 1], i[:, 0]), 1)
    out = 0
    for s in (120, 45, 22):
        k = cv2.GaussianBlur(many, (0, 0), s)[..., None]
        v = cv2.GaussianBlur(total, (0, 0), s) / np.maximum(k, 1e-9)
        trust = soft(k / (0.25 * np.median(many[many > 0])))
        out = v if s == 120 else out * (1 - trust) + v * trust
    return np.exp(out)


def paint(body, face, picture, out):
    names = ("col", "nor", "rough")
    col, nor, rough = (cv2.imread(f"{out}/face_{n}.jpg").astype(np.float32) for n in names)
    S = len(col)
    c = skin.linear(col[:, :, ::-1] / 255).astype(np.float32)
    photo = cv2.resize(cv2.imread(picture), None, fx=lines._SMALL, fy=lines._SMALL, interpolation=cv2.INTER_AREA)
    photo = skin.linear(photo[:, :, ::-1].astype(np.float32) / 255).astype(np.float32)
    _, eyes, _ = anew(body, face)
    light = tone(photo, c, skin.Head(body, face, S), eyes)
    thin, thick, base, wide = bare(photo, 13, 7), bare(photo, 57, 41), cv2.GaussianBlur(photo, (0, 0), 0.7), cv2.GaussianBlur(photo, (0, 0), 9)
    grain = cv2.GaussianBlur(np.random.default_rng(4).normal(size=(S, S)).astype(np.float32), (0, 0), 1.1)
    grain -= cv2.GaussianBlur(grain, (0, 0), 3)
    grain /= grain.std()
    gx, gy = (cv2.Sobel(grain, cv2.CV_32F, *k) for k in ((1, 0), (0, 1)))
    for k, r in eyes.items():
        t, n, s, m = lines.SEE[k], r["n"], 1 if k == "L" else -1, len(r["points"])
        row, corner, high, j = np.full(m, 1.0), np.zeros(m), np.zeros(m), np.arange(n)
        side = np.where(j <= r["UP"], np.minimum(j, r["UP"] - j), -np.minimum(j - r["UP"], n - j))  # columns above or below the nearer corner
        high[: r["base"]], high[r["base"] : r["start"]] = np.tile(soft(0.7 + side / 6), r["rows"]), soft(0.7 + side[::2] / 6)
        row[: r["base"]], row[r["base"] : r["start"]], corner[r["start"] :] = np.repeat(np.arange(r["rows"]), n), r["rows"], 1
        F = np.array([(f[0], f[j], f[j + 1]) for f in r["faces"] for j in range(1, len(f) - 1)])
        who, b = skin.places(r["uv"][F], S)
        on = who >= 0
        w, f = np.c_[1 - b[on].sum(1), b[on]], F[who[on]]
        px, R, B, high = ((a[f] * (w if a.ndim == 1 else w[..., None])).sum(1) for a in (r["px"], row, corner, high))
        up, low, fold = (dense(t[q]) for q in ("up", "low", "fold"))
        (du, iu), (dl, il), (df, _) = (cKDTree(q).query(px) for q in (up, low, fold))
        du, dl, df = du / MM, dl / MM, df / MM
        out_, top = R >= 3, du < dl  # in front of the edge of the lid; upper lid
        d = np.where(top, du, dl)
        away = np.where(top[:, None], px - up[iu], px - low[il])
        away /= np.linalg.norm(away, axis=1, keepdims=True) + 1e-6
        away = np.where(d[:, None] < 0.15, np.where(top[:, None], [0, -1.0], [0, 1.0]), away)
        # beside the lashes the paint comes from a little further off, where the skin is bare
        q = px + away * (np.where(top, np.maximum(1.5 - d, 0) * 0.8, np.maximum(0.8 - d, 0) * 0.7) * MM * out_)[:, None]
        x = (px[:, 0] - t["up"][0][0]) * s / MM  # mm outwards from the outer corner
        fan = soft((x + 3.2) / 2.6) * soft((3.4 - np.abs(px[:, 1] - t["up"][0][1]) / MM) / 3)
        a, h, H, plain = at(base, px), at(thin, q), at(thick, q), at(wide, px)
        clean = (high * np.maximum(soft((3.6 - d) / 1.2), 0.8 * soft((d - 3) / 2)) + (1 - high) * soft((6.5 - d) / 2))[:, None]
        sk = a * (1 - clean) + h * clean
        sk = sk * (1 - 0.95 * fan[:, None]) + H * 0.95 * fan[:, None]
        # the ground under the eye rested: fine wrinkles half gone, less red and less dark
        rest = (soft((dl - 1.2) / 1.5) * (1 - high))[:, None]
        sk = sk * (1 - 0.15 * rest) + plain * 0.15 * rest
        # a blink draws the lid out to three times its height: skin from above the fold without any grain, a little darker and warmer; the fold is one soft line that both corners lose
        lid = (soft((11.2 - R) / 1.4) * high * out_)[:, None]
        over = fold[cKDTree(fold).query(px)[1]] + np.array([0, -1.6 * MM])
        sk = sk * (1 - lid) + at(cv2.GaussianBlur(thick, (0, 0), 9), over) * np.array([0.80, 0.70, 0.66]) * lid
        sk = sk * (1 - (0.42 * np.exp(-((df / 0.36) ** 2)) * soft((R - 8.6) / 0.8) * top * out_ * soft((-0.4 - x) / 3.0))[:, None] * np.array([0.85, 1.0, 1.0]))
        lash = np.where(top, 0.70 * np.exp(-((du / 0.45) ** 2)) + 0.22 * np.exp(-((du / 1.6) ** 2)), 0.10 * np.exp(-(((dl - 0.15) / 0.5) ** 2))) * out_ * np.where(top, soft((0.3 - x) / 1.6), 1)
        lash = np.minimum(lash * (1 - 0.6 * soft((-x - 20.5) / 2.5)), 0.97)
        sk = sk * (1 - lash[:, None] * np.array([0.86, 0.97, 1.0]))
        # his eyes lie deep: a brown shade round them, darkest where the lids meet at the outer corner
        y_ = (px[:, 1] - t["up"][0][1]) / MM
        deep = 0.20 * np.exp(-((np.where(top, du, 1.6 * dl) / 4.5) ** 2)) + 0.58 * np.exp(-((y_ - 0.10 * x - 0.2) / np.interp(x, [-2, 4], [0.9, 0.5])) ** 2) * soft((x + 2.5) / 2) * soft((4.6 - x) / 3.5)
        sk = sk * (1 - (deep * out_)[:, None] * np.array([0.86, 0.97, 1.0]))
        # edge of the lid and what lies behind it: wet and rosy below, in the dark above
        rim = at(cv2.GaussianBlur(photo, (0, 0), 1.3), px)
        shine = np.clip(rim @ np.array([0.3, 0.55, 0.15]) / 0.28, 0.75, 1.15)[:, None]
        edge, hid = rim * 0.45 + np.array([0.50, 0.245, 0.195]) * 0.55 * shine, np.array([0.30, 0.115, 0.09])
        edge = np.where((top & (B < 0.5))[:, None], (edge * 0.35 + hid * 0.4) * 0.30, edge)
        k1 = (soft((1.15 - R) / 0.5) * (B < 0.5))[:, None]
        edge = edge * (1 - 0.5 * k1) + hid * 0.5 * k1
        edge = np.where((B > 0.01)[:, None], 1.05 * (at(cv2.GaussianBlur(photo, (0, 0), 1.0), px) * 0.75 + 0.25 * np.array([0.30, 0.125, 0.10])), edge)
        mix = soft((R - 2.55) / 0.55)[:, None]
        got = (edge * (1 - mix) + sk * mix) * at(light, px)
        i = np.round(np.mean([r["uv"][r["base"] : r["start"]][j] for j in range(r["UP"] // 2 + 8, n // 2 - 8)], 0) * S).astype(int)
        cheek = c[i[1] - 25 : i[1] + 25, i[0] - 25 : i[0] + 25].mean((0, 1))
        got = np.exp(np.log(got.clip(1e-3)) * (1 - 0.20 * rest) + 0.20 * np.log(cheek * 0.90) * rest)
        much, fine = soft((r["rows"] - 0.1 - R) / 1.6)[:, None], out_ * (1 - lid[:, 0])
        c[on] = c[on] * (1 - much) + got.clip(1e-3, 1) * much * np.exp(0.035 * grain[on] * fine)[:, None]
        flat = np.c_[np.ones(on.sum()), 0.5 + 0.005 * gy[on] * fine, 0.5 - 0.005 * gx[on] * fine]  # blue, green, red
        nor[on] = nor[on] * (1 - much) + flat * 255 * much
        ro = np.where(B > 0.01, 0.30, np.where(out_, 0.60, np.interp(x, [-9, -4], [0.36, 0.55])))
        rough[on] = rough[on] * (1 - much) + np.c_[np.full(len(ro), 3.0), ro * 255, ro * 255] * much
    col = skin.srgb(c.clip(0, 1))[:, :, ::-1] * 255 + 0.5
    for n, a in zip(names, (col, nor, rough)):
        cv2.imwrite(f"{out}/face_{n}.jpg", a.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 94])


if __name__ == "__main__":
    paint(*sys.argv[1:])
