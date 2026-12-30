"""How far the skin round the eyes in the 3D front (camera of the photo) is from the photo, as a calm factor for eyepaint.py: eyetone.py <fit folder> <3D front> [0 = start again]. In pixels of f3.png."""
import sys, os, numpy as np, cv2; sys.path[:0] = ['/tmp/w/h3']; from trace3 import SEE
W, front = sys.argv[1:3]; dst = f'{W}/eye_fix.npy'; lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(np.float32); S = 1894
ph = cv2.imread('/tmp/w/h3/pics/f3.png').astype(np.float32) / 255; r = cv2.imread(front).astype(np.float32) / 255; k = r.shape[0] / 724; r = cv2.GaussianBlur(r, (0, 0), k / 1.85 * .45)
r = cv2.warpAffine(r, np.float32([[1.85 / k, 0, 150 * 1.85], [0, 1.85 / k, 50 * 1.85]]), (S, S), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
close = lambda im: cv2.GaussianBlur(cv2.morphologyEx(im, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 7))), (0, 0), 1.2)
a, b = lin(close(ph)).clip(.004), lin(close(r)).clip(.004); m = np.ones((S, S), np.float32)
for e in SEE.values():
    up, wet = np.array(e['up']), np.array(e['wet']); poly = np.r_[up, wet[::-1]]; q = np.zeros((S, S), np.uint8); cv2.fillPoly(q, [np.round(poly * 16).astype(np.int32)], 1, cv2.LINE_8, 4)
    s = 1 if up[-1, 0] > up[0, 0] else -1; cut = wet[-1, 0]; xs = np.arange(S); q = cv2.dilate(q, np.ones((5, 5), np.uint8)); q[:, (xs - cut) * s > 0] = 0; m[q > 0] = 0   # the white and the iris do not count
    cv2.polylines(m, [np.round(up[:max(2, len(up) * 2 // 5)] - [0, 9]).astype(np.int32)], False, 0, 26)               # their dense fan at the outer corner
    cv2.polylines(m, [np.round(up - [0, 5]).astype(np.int32)], False, 0, 13)                                          # nor do the roots of the lashes
f = np.log(a / b); g = lambda x, s: cv2.GaussianBlur(x, (0, 0), s); fine, wide = (np.dstack([g(f[..., c] * m, s) for c in range(3)]) / (g(m, s)[..., None] + 1e-3) for s in (6., 18.)); t = np.clip(g(m, 6.) * 1.6, 0, 1)[..., None]; d = np.exp(np.clip(fine * t + wide * (1 - t), -.6, .6))[:, :, ::-1]
old = np.load(dst) if os.path.exists(dst) and len(sys.argv) < 4 else np.ones_like(d); np.save(dst, (old * d).clip(.35, 2.2).astype(np.float32)); at = (slice(740, 960), slice(620, 1260)); print('tone off by', np.abs(np.log(a / b))[at][m[at] > 0].mean(0)[::-1].round(3))
