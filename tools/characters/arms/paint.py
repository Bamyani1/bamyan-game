"""The pictures of Jan's arms: his skin, the cloth of his shirt, worn brown leather. Shape and stitches come from the pictures of the recording, colours are sampled from hero.glb."""
import io
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter as blur

N = 2048
SHIRT = np.array((156, 145, 124), np.float32)  # as sewn for his body
LEATHER, RUBBED = np.array((78, 54, 37), np.float32), np.array((128, 98, 72), np.float32)
# middle and half width in the picture
NAILS = ((256, 210, 36), (573, 178, 43), (1417, 166, 35), (1405, 463, 38), (1842, 464, 38))


def hero(path):
    """middle colour of the hands in the picture of his body"""
    import sys
    from glb import Glb

    g = Glb(path)
    i = next(i for i in g.j['images'] if i.get('name') == 'body_c')
    v = g.j['bufferViews'][i['bufferView']]
    c = np.asarray(Image.open(io.BytesIO(g.data[v.get('byteOffset', 0) : v.get('byteOffset', 0) + v['byteLength']])).convert('RGB')).astype(np.float32)
    pick = lambda x0, y0, x1, y1: np.median(c[y0:y1, x0:x1].reshape(-1, 3), 0)
    return pick(60, 1760, 420, 1980)


def field(body, values, pick):
    """a value of the points spread over the picture"""
    out = np.zeros((N, N), np.float32)
    uv, t = body['TEXCOORD_0'] * N, body['tri'][pick]
    for a, b, c in t:
        p = uv[[a, b, c]]
        x0, y0 = np.maximum(np.floor(p.min(0)).astype(int) - 1, 0)
        x1, y1 = np.minimum(np.ceil(p.max(0)).astype(int) + 2, N)
        d = (p[1, 1] - p[2, 1]) * (p[0, 0] - p[2, 0]) + (p[2, 0] - p[1, 0]) * (p[0, 1] - p[2, 1])
        if abs(d) < 1e-6:
            continue
        y, x = np.mgrid[y0:y1, x0:x1] + 0.5
        u = ((p[1, 1] - p[2, 1]) * (x - p[2, 0]) + (p[2, 0] - p[1, 0]) * (y - p[2, 1])) / d
        v = ((p[2, 1] - p[0, 1]) * (x - p[2, 0]) + (p[0, 0] - p[2, 0]) * (y - p[2, 1])) / d
        i = (u > -0.02) & (v > -0.02) & (u + v < 1.02)
        out[y0:y1, x0:x1][i] = (u * values[a] + v * values[b] + (1 - u - v) * values[c])[i]
    return out


def noise(rng, s):
    a = blur(rng.standard_normal((N, N)).astype(np.float32), s, mode='wrap')
    return a / a.std()


def nails(y, x):
    """where they are, their colour, and the dark line round them; the finger tips point down in the picture"""
    on, colour, rim = np.zeros((N, N), np.float32), np.zeros((N, N, 3), np.float32), np.zeros((N, N), np.float32)
    for u, v, r in NAILS:
        dx, dy = np.abs(x - u) / r, (y - v) / r
        off = ((dx**2.5 + np.abs(dy) ** 2.5) ** 0.4 - 1) * r
        tip = np.clip((dy - 0.62) / 0.07, 0, 1)[..., None]
        moon = 0.5 * np.clip((-0.5 - dy) / 0.15, 0, 1)[..., None]
        c = np.array((208, 156, 137), np.float32) * (1 - moon) + np.array((220, 186, 166), np.float32) * moon
        c = c * (1 - tip) + np.array((222, 204, 180), np.float32) * tip
        here = off < 4
        colour[here] = c[here]
        on = np.maximum(on, np.clip(0.5 - off / 3, 0, 1) * 0.9)
        rim = np.maximum(rim, np.exp(-(((off - 2.5) / 3) ** 2)))
    return on, colour, rim


def paint(src, body, SLEEVE, SKIN, EDGE, path):
    m = src.j['materials'][3]
    big = lambda t: np.asarray(src.picture(t).resize((N, N), Image.BICUBIC)).astype(np.float32)
    c0 = big(m['pbrMetallicRoughness']['baseColorTexture']['index'])
    r0 = big(m['pbrMetallicRoughness']['metallicRoughnessTexture']['index'])
    n0 = big(m['normalTexture']['index']) / 127.5 - 1
    shirt, skin = SHIRT, hero(path)
    isle, tri = body['isle'], body['tri']
    kind = Image.new('L', (N, N), 0)
    d = ImageDraw.Draw(kind)
    for t in tri:
        k = isle[t[0]]
        d.polygon([tuple(p) for p in (body['TEXCOORD_0'][t] * N)], fill=1 if k in SLEEVE else 2 if k in SKIN else 3)
    kind = np.asarray(kind)
    near = distance_transform_edt(kind == 0, return_distances=False, return_indices=True)
    out = kind == 0
    kind = kind[near[0], near[1]]
    along = field(body, body['along'], np.isin(isle[tri[:, 0]], (*SLEEVE, 13)))[near[0], near[1]]
    rng = np.random.default_rng(22)
    # where the shadow of the cuff falls on the arm: the last of the cloth that still stands off
    lip = float(np.percentile(body['along'][np.isin(isle, SLEEVE)], 92))
    L = c0 @ np.array((0.3, 0.59, 0.11), np.float32)
    fine, mid, wide = noise(rng, 0.8), noise(rng, 5), noise(rng, 60)

    def local(mask, s):
        """light and dark of the original against its surroundings, inside one kind"""
        w = blur(mask.astype(np.float32), s) + 1e-3
        return np.log(np.maximum(L, 4) / np.maximum(blur(L * mask, s) / w, 4))

    col, rough = np.zeros((N, N, 3), np.float32), np.zeros((N, N), np.float32)
    y, x = np.mgrid[:N, :N].astype(np.float32)
    # skin: evenly lit, with the pores, knuckles and nails of the original
    q = kind == 2
    tone = skin * np.exp(np.clip(local(q, 45), -0.5, 0.45)[..., None] * 0.62 * np.array((0.8, 1, 1.15), np.float32))
    nail = nails(y, x)
    tone = tone * (1 - nail[0][..., None]) + nail[1] * nail[0][..., None]
    tone *= (1 - 0.42 * nail[2])[..., None]
    tone *= (1 + 0.022 * fine + 0.03 * mid + 0.03 * wide)[..., None]
    under = np.exp(-np.clip(along - lip, 0, 9) / 0.7) * (along > 5) + np.exp(-np.clip(30.6 - along, 0, 9) / 0.5) * (along > 5)
    tone *= (1 - 0.14 * np.clip(under, 0, 1) * (y > 0.45 * N))[..., None]
    col[q], rough[q] = tone[q], (0.56 + 0.03 * mid + 0.02 * fine)[q]
    rough[q & (nail[0] > 0.5)] = 0.3
    # shirt: thin crinkled cotton, threads of about half a millimetre
    q = kind == 1
    weave = 0.5 * np.sin(x * 2 * np.pi / 3.1) + 0.5 * np.sin(y * 2 * np.pi / 3.3)
    slub = blur(rng.standard_normal((N, N)).astype(np.float32), (0.6, 9)) * 7 + blur(rng.standard_normal((N, N)).astype(np.float32), (9, 0.6)) * 7
    hem = np.exp(-(((along - (EDGE - 4.2)) / 0.22) ** 2)) + 0.6 * np.exp(-(((along - (EDGE - 0.9)) / 0.12) ** 2))
    cloth = shirt * 1.04 * np.exp(0.16 * np.clip(local(q, 40), -1.2, 1.2) + 0.035 * weave + 0.028 * slub + 0.045 * wide + 0.03 * mid - 0.3 * hem)[..., None]
    col[q], rough[q] = cloth[q], 0.94
    # leather: pale where it rubs, dark in the seams
    q = kind == 3
    d = np.clip(local(q, 28), -1.4, 1.4)
    pad = np.clip((blur(L * q, 6) / (blur(q.astype(np.float32), 6) + 1e-3) - 26) / 34, 0, 1)
    worn = np.clip(0.75 * pad + 0.18 * wide + 0.12 * mid + 0.35 * np.clip(d, 0, 1), 0, 1)
    hide = LEATHER * np.exp(0.42 * d + 0.07 * wide + 0.05 * mid + 0.05 * fine)[..., None]
    hide = hide * (1 - 0.5 * worn[..., None]) + RUBBED * 0.5 * worn[..., None] * np.exp(0.3 * d)[..., None]
    col[q], rough[q] = hide[q], np.clip(0.66 + 0.1 * worn + 0.04 * mid, 0.5, 0.9)[q]
    # bumps: those of the recording, and what its picture is too small for
    h = np.where(kind == 1, 0.16 * weave + 0.16 * slub, np.where(kind == 2, 0.1 * noise(rng, 1.3), 0.22 * noise(rng, 1.6) + 0.1 * mid))
    gy, gx = np.gradient(blur(h.astype(np.float32), 0.6))
    k = np.where(kind == 1, 0.9, np.where(kind == 2, 0.8, 0.85))
    n = np.stack([n0[..., 0] * k - gx * 0.9, n0[..., 1] * k + gy * 0.9, np.maximum(n0[..., 2], 0.2)], 2)
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    shade = np.clip(r0[..., 0] / 255, 0, 1) * 0.6 + 0.4
    o = np.stack([shade * (1 - 0.2 * np.clip(under, 0, 1) * (kind == 2)), rough, np.zeros((N, N), np.float32)], 2) * 255
    pic = lambda a: Image.fromarray(np.clip(np.round(a), 0, 255).astype(np.uint8))
    return pic(col), pic(o), pic((n + 1) * 127.5)
