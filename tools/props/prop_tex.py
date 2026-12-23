"""prop_tex.py WORK : small textures for the props modelled in props_build.py -> build/pt_<name>_col.png / _nor.png"""
import sys, numpy as np
from pathlib import Path
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as gf
W = Path(sys.argv[1]); B = W / "build"; D = W / "dl"; r = np.random.default_rng(9); N = 512
def im(p, n=N): return np.asarray(Image.open(p).convert("RGB").resize((n, n) if isinstance(n, int) else n, 3)).astype("f4") / 255
def sv(n, a, m="col"): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype("u1")).save(B / f"pt_{n}_{m}.png")
def nz(s, n=N):
    a = gf(r.normal(size=(n, n) if isinstance(n, int) else n), s, mode="wrap"); return a / a.std()
def nor(h, k):
    gy, gx = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2, (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2; v = np.dstack([-gx * k, gy * k, np.ones_like(h)]); return v / np.linalg.norm(v, axis=-1, keepdims=True) * .5 + .5
def grade(a, mean, sat=1, con=1): g = a.mean(-1, keepdims=True); a = g + (a - g) * sat; m = a.mean((0, 1)); return np.clip((a - m) * con + np.array(mean) / 255, 0, 1)
P = lambda n, m="Diffuse": D / n / f"{m}.jpg"
T3 = lambda a: a[..., None]
wd = im(P("weathered_planks")) if P("weathered_planks").exists() else None
sv("wood", grade(wd, (146, 120, 92), .8, 1.1)); sv("wood", im(P("weathered_planks", "nor_gl")), "nor")
rs = im(P("rusty_metal_02")); g = rs.mean(-1); sat = rs.max(-1) - rs.min(-1); sv("rust", grade(rs, (120, 104, 92), .45, .6)); sv("rust", im(P("rusty_metal_02", "nor_gl")), "nor")
gr = im(P("green_metal_rust")); dv = gr.mean(-1); dv = (dv - dv.mean()); rm = np.clip((sat - .35) * 3, 0, 1) * np.clip(nz(26) * .7 - .55, 0, 1)
for k, c in (("blue", (52, 104, 150)), ("green", (48, 106, 78)), ("red", (150, 38, 30))):
    a = np.array(c) / 255 * (1 + 1.6 * T3(dv)) * (1 + .05 * T3(nz(30))) + .05 * T3(np.clip(nz(60), 0, 2)); a = a * (1 - T3(rm)) + np.array([.30, .17, .09]) * (.8 + .5 * T3(g)) * T3(rm); a = a * .92 + np.array([.55, .46, .36]) * .08; sv("paintrust_" + k, a); sv("paintrust_" + k, im(P("green_metal_rust", "nor_gl")), "nor")
sv("paint", np.clip(.86 + 1.2 * T3(dv) + .03 * T3(nz(25)), 0, 1) * np.array([1, .99, .97])); sv("plastic", np.clip(.88 + .02 * T3(nz(6)) + .035 * T3(np.clip(nz(50), -1, 1)), 0, 1) * np.array([1, .98, .95]))
z = nz(9) * .5 + nz(3) * .3; sv("zinc", np.clip(.62 + .05 * T3(np.round(z * 2) / 2) + .03 * T3(nz(40)), 0, 1) * np.array([.98, 1, 1.02])); sv("brass", np.clip(np.array([.78, .62, .36]) * (1 + .04 * T3(nz(14)) + .03 * T3(nz(2)) - .15 * T3(np.clip(nz(35) - .8, 0, 1))), 0, 1))
chip = np.clip((nz(5) + .8 * nz(18) - 1.0) * 6, 0, 1); a = np.array([.27, .50, .58]) * (1 + .06 * T3(nz(20)) + .05 * T3(nz((22, 1)))); sv("chipped", a * (1 - T3(chip)) + grade(wd, (150, 126, 100), .8, 1) * T3(chip)); sv("chipped", nor(gf(-chip, .8), 1.5), "nor")
ln = im(P("rough_linen")); sv("linen", grade(ln, (214, 208, 196), .2, 1)); lnn = im(P("rough_linen", "nor_gl")); sv("linen", lnn, "nor")
wv = lambda k: np.tile(ln[::k, ::k].mean(-1), (k, k)) - ln.mean(); y, x = np.mgrid[0:N, 0:N] / N; st = np.clip(nz(45), -1.5, 1.5)
sv("canvas", np.clip(np.array([.80, .755, .66]) * (1 + .5 * T3(wv(4)) + .035 * T3(st)) - np.array([.05, .06, .075]) * T3(np.clip(nz(30) * .6 + .2 * nz(6) - .3, 0, 1)), 0, 1)); sv("canvas", nor(wv(4) * .5 + .12 * nz(14), 2), "nor")
for k, (c1, c2) in dict(awning=((.62, .20, .15), (.82, .76, .64)), awning_b=((.16, .34, .50), (.80, .78, .70))).items():
    s = ((x * 8) % 1 < .5); a = np.where(T3(s), np.array(c1), np.array(c2)); a = a * .80 + .20 * a.mean((0, 1)); a = a * (1 + .4 * T3(wv(4)) + .06 * T3(st)); a -= np.array([.05, .06, .07]) * T3(np.clip(nz(28) * .6 + .2 * nz(6) - .3, 0, 1)); sv(k, a); sv(k, nor(wv(4) * .5 + .15 * nz(12), 2), "nor")
w4 = (np.sin(x * N * np.pi / 3) * .5 + .5) * .5 + (np.sin(y * N * np.pi / 3) * .5 + .5) * .5; cr = np.abs(nz(9)) ** .5; sv("tarp", np.clip(np.array([.13, .32, .56]) * (1 + .12 * T3(w4 - .5) + .05 * T3(st)) + T3(np.clip(.35 - cr, 0, 1)) * .10 + np.array([.16, .13, .09]) * T3(np.clip(nz(40) * .4, 0, .6)), 0, 1)); sv("tarp", nor(cr * 1.6 + .06 * w4, 2.2), "nor")
f = np.abs(np.sin(x * np.pi * 26 + .6 * np.sin(y * 9))) ** .5; sv("fringe", np.clip(np.array([.80, .73, .58]) * (.55 + .5 * T3(f)) * (1 + .06 * T3(nz(4))), 0, 1)); sv("fringe", nor(f * 1.5, 2), "nor")
sv("enamel", np.clip(np.array([.20, .33, .52]) * (1 + .05 * T3(nz(30))) - .35 * T3(np.clip(nz(4) - 2.6, 0, 1)), 0, 1))
a = np.asarray(Image.open(P("weathered_planks")).convert("L").resize((N, N), 3)).astype("f4") / 255; v = nz((90, 2.2)) * .06 + nz((60, 7)) * .06; sv("mulberry", np.clip(np.array([.50, .285, .13]) * (1 + T3(v) + .12 * T3(a - a.mean())), 0, 1))
# solar cells: 6 x 10 mono cells
S = Image.new("RGB", (600, 1000), (150, 155, 158)); d = ImageDraw.Draw(S)
for i in range(6):
    for j in range(10):
        X, Y = i * 100, j * 100; c = 12 + int(r.integers(0, 5)); q = 14; d.polygon([(X + 2 + q, Y + 2), (X + 97 - q, Y + 2), (X + 97, Y + 2 + q), (X + 97, Y + 97 - q), (X + 97 - q, Y + 97), (X + 2 + q, Y + 97), (X + 2, Y + 97 - q), (X + 2, Y + 2 + q)], fill=(c, c + 7, c + 26))
        for k in range(1, 4): d.line([(X + k * 25, Y + 2), (X + k * 25, Y + 97)], fill=(120, 126, 132), width=1)
        for k in range(4, 97, 4): d.line([(X + 2, Y + k), (X + 97, Y + k)], fill=(c + 10, c + 17, c + 36), width=1)
a = np.asarray(S.resize((512, 1024), 1)).astype("f4") / 255; dust = np.clip(.16 + .07 * nz(40, (1024, 512)), .03, .5)[..., None]; sv("solar", a * (1 - dust) + np.array([.55, .47, .37]) * dust)
# tandoor bread: long oval, finger grooves, blisters
h, w = 512, 1024; y, x = np.mgrid[0:h, 0:w]; u, v = x / w - .5, y / h - .5; e = np.sqrt((u / .47) ** 2 + (v / .44) ** 2); t = lambda s: nz(s, (h, w)); gv = np.zeros((h, w))
for k in range(-3, 4): gv = np.maximum(gv, np.exp(-((v - k * .105 - .012 * np.sin(u * 30)) / .016) ** 2) * (e < .82))
b = np.clip(.5 + .16 * t(22) + .10 * t(7) + .45 * np.clip(e - .72, 0, 1) - .22 * gv, 0, 1)[..., None]; c = np.array([.88, .74, .52]) * (1 - b) + np.array([.70, .46, .23]) * b; ch = np.clip((t(6) + .5 * t(14) - 2.0) * 1.4, 0, .85)[..., None]; c = c * (1 - ch) + np.array([.16, .085, .045]) * ch
for i in range(1400): X, Y = r.integers(4, w - 4), r.integers(4, h - 4); c[Y - 1:Y + 2, X - 2:X + 3] = c[Y - 1:Y + 2, X - 2:X + 3] * .3 + np.array([.93, .84, .62]) * .7 if e[Y, X] < .8 else c[Y - 1:Y + 2, X - 2:X + 3]
sv("bread", c * (1 + .04 * t(1.5)[..., None])); sv("bread", nor(-gv * 5 + .9 * t(7) + .5 * t(3), 1), "nor")
rug = B / "rug.png"
if rug.exists(): Image.open(rug).convert("RGB").resize((768, 1152), 1).save(B / "pt_rug_col.png"); q = np.sin(np.arange(1152)[:, None] * np.pi / 2) * .5 + np.sin(np.arange(768)[None] * np.pi / 2) * .5; sv("rug", nor(q * .4 + .5 * nz(1.2, (1152, 768)), .6), "nor")
print("ok", len(list(B.glob("pt_*"))))
