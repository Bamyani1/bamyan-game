"""Ears as high and as far out as in the portrait, read from its outline: ears2.py <in folder> <out folder>. Works on the points after the rounding."""
import bpy, sys, os, shutil; sys.path[:0] = ['/tmp/w/janpy', '/tmp/w/h3', '/tmp/w/h3/head']
import linesher, numpy as np, mass, skin, cv2; from rounder import rounder
I, O = sys.argv[1:3]; os.makedirs(O, exist_ok=True); soft = lambda x: (lambda y: y * y * (3 - 2 * y))(np.clip(x, 0, 1)); H = skin.Head(I + '/body.npz', I + '/face3.npz', 64); p0 = H.p.copy(); used = np.unique(H.quads); on = np.zeros(len(p0), bool); on[used] = True
crop = lambda q, x0: (np.array(q, float) + [x0, 1500]) / 3200 * 724 * 1.85 + np.array([150, 50]) * 1.85   # places in ears.jpg -> photo f3.png
see = {-1: crop([(75, 140), (45, 185), (38, 260), (42, 340), (58, 430), (80, 520), (112, 610), (160, 720), (215, 790), (300, 828)], 480), 1: crop([(160, 138), (200, 165), (211, 200), (211, 260), (206, 340), (190, 430), (162, 530), (140, 600), (105, 700), (70, 770), (0, 828)], 2450)}
MM = 5.3; m0 = p0.copy(); p = p0.copy()
def outer(p, sg):
    r = rounder(H, p); s = mass.cam(r); k = on & (r[:, 0] * sg > .064) & (r[:, 1] > -.04) & (r[:, 1] < .012) & (r[:, 2] > 1.565) & (r[:, 2] < 1.678) & ear; return r, s, k
x, y, h = np.abs(p0[:, 0]), p0[:, 1], p0[:, 2]; ear = (y > -.036) & (y < .012) & (h > 1.565) & (h < 1.672) & (x > .066)
base = soft((x - .058) / .014) * soft((y + .046) / .016) * soft((.026 - y) / .018)
for sg in (-1, 1):
    side = p0[:, 0] * sg > 0; T = see[sg]; X = lambda yy: np.interp(yy, T[:, 1], T[:, 0]); top, low = T[0, 1], T[-1, 1]
    for it in range(8):
        r, s, k = outer(p, sg); k &= side; a, b = s[k, 1].min(), s[k, 1].max(); up_top, up_low = (a - top) / MM / 1000, (b - low) / MM / 1000   # how much higher
        lo_h, hi_h = r[k, 2].min(), r[k, 2].max(); u = np.clip((r[:, 2] - lo_h) / (hi_h - lo_h), -.3, 1.25); lift = (up_low * (1 - u) + up_top * u) * soft((u + .3) / .3) * soft((1.25 - u) / .25); w = base * side; p[:, 2] += .7 * lift * w
        r, s, k = outer(p, sg); k &= side; bins = np.linspace(s[k, 1].min(), s[k, 1].max(), 12); c = (bins[1:] + bins[:-1]) / 2; have = np.array([(s[k & (s[:, 1] >= i - 6) & (s[:, 1] <= j + 6), 0] * sg).max() for i, j in zip(bins, bins[1:])]); need = (X(c) * sg - have) / MM / 1000
        need = np.convolve(np.pad(need, 1, 'edge'), [.25, .5, .25], 'valid').clip(-.004, .010); d = np.interp(s[:, 1], c, need); out_ = soft((np.abs(r[:, 0]) - .068) / .012); p[:, 0] += sg * .7 * d * w * out_
        if it in (0, 7): print('side', sg, 'top', (up_top * 1000).round(2), 'low', (up_low * 1000).round(2), 'out mm', (need * 1000).round(1))
print('most moved mm', (np.linalg.norm(p - m0, axis=1).max() * 1000).round(1)); shutil.copytree(I, O, dirs_exist_ok=True)
z = dict(np.load(I + '/body.npz')); q = z['points']; z['points'] = np.c_[p[:, 0], p[:, 2], -p[:, 1]].astype(q.dtype); np.savez(O + '/body.npz', **z)
