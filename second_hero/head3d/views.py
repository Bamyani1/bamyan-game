"""The other views as the front one: camera, outline and hair, for mass.py. views.py -> view_side.npz, view_turn.npz"""
import bpy, sys; sys.path[:0] = ['/tmp/w/janpy', '/tmp/w/h3', '/tmp/w/h3/head']
import linesher, numpy as np, cv2, skin, back_ray as B
def view(name, file, q, at, lo, hi, size):
    im = cv2.imread(file); f = im.astype(np.float32); ref = np.median(np.r_[f[60:300, 4:60].reshape(-1, 3), f[60:300, -60:-4].reshape(-1, 3)], 0); d = np.linalg.norm(cv2.GaussianBlur(f, (0, 0), .8) - ref, axis=2); m = (d > 90).astype(np.uint8); m = cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)), cv2.MORPH_OPEN, np.ones((9, 9), np.uint8)); n, l, st, _ = cv2.connectedComponentsWithStats(m); m = l == 1 + st[1:, 4].argmax()
    hair, _ = skin.kinds('/tmp/w/models/selfie_multiclass_256x256.tflite', im[:, :, ::-1].copy()); lum = cv2.GaussianBlur(f, (0, 0), 2) @ [.11, .59, .30] / 255; hair = ((hair > .4) & (lum < .42)) | ((hair > .15) & (lum < .27)); hair = cv2.morphologyEx(hair.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)) & m
    th = np.arange(np.radians(lo), np.radians(hi), np.radians(2.)); r = []
    for a in th: s = np.arange(60, 520, .5); x, y = at[0] + np.sin(a) * s, at[1] - np.cos(a) * s; k = m[y.astype(int).clip(0, 1023), x.astype(int).clip(0, 1023)]; r.append(s[np.where(k)[0].max()])
    r = np.convolve(np.pad(r, 2, 'edge'), [.1, .2, .4, .2, .1], 'valid'); np.savez(f'/tmp/w/h3/view_{name}.npz', q=q, mid=np.array([512., 512]), c=B.c0, size=size, eye=B.eye(q), at=np.array(at, float), th=th, r=r, hair=hair.astype(bool), pic=file, move=np.zeros((1034, 1034, 2), np.float32), lo=lo, hi=hi)
    o = im.copy(); o[hair > 0] = o[hair > 0] * .5 + np.array([0, 90, 0]); [cv2.circle(o, (int(at[0] + np.sin(a) * s), int(at[1] - np.cos(a) * s)), 3, (0, 0, 255), -1) for a, s in zip(th, r)]; return o
a = view('side', '/tmp/w/views/head_left_braid_t4.png', B.cb, (540, 330), -68, 104, 2580); b = view('turn', '/tmp/w/views/head_left34_braid_t4.png', B.ca, (480, 330), -108, 66, 2900); 
# the back: its camera from the ears and the top of the hair
from scipy.optimize import least_squares; from scipy.spatial.transform import Rotation as Rot; from rounder import rounder
H = skin.Head('fit8/body.npz', 'fit8/face3.npz', 64); r = rounder(H); u = np.unique(H.quads); m = lambda i: int(u[np.argmin(np.linalg.norm(r[u] - r[i] * [-1, 1, 1], axis=1))])
X = np.array([r[12012], r[12072], r[12018], r[m(12012)], r[m(12072)], r[m(12018)], [0, -.014, 1.7647]]); px = np.array([(326, 402), (356, 545), (303, 461), (740, 402), (702, 541), (757, 461), (530, 81)], float)
base = np.array([[1., 0, 0], [0, 0, -1.], [0, 1., 0]]) @ Rot.from_euler('z', 180, degrees=True).as_matrix(); q0 = np.r_[Rot.from_matrix(base).as_rotvec(), 0, 0, 1.24, np.log(2580 * 1.24)]
def off(q): d = B.cam(q, X) - px; d[6, 0] = 0; return np.r_[(d / 2.6).ravel(), (Rot.from_rotvec(q[:3]) * Rot.from_rotvec(q0[:3]).inv()).as_rotvec() * 30, (q[5] - 1.24) * 60]
q = least_squares(off, q0, loss='soft_l1', f_scale=2.).x; print('back: off px', (B.cam(q, X) - px).round(0).tolist(), 'size', (np.exp(q[6]) / q[5]).round(0))
c = view('back', '/tmp/w/views/head_back_braid_t4.png', q, (532, 330), -82, 82, float(np.exp(q[6]) / q[5])); z = dict(np.load('view_back.npz')); h = z['hair'].astype(np.uint8); cv2.fillPoly(h, [np.array([(452, 262), (640, 262), (668, 420), (600, 560), (480, 760), (280, 760), (290, 640), (420, 500), (455, 380)])], 0); z['hair'] = h.astype(bool); np.savez('view_back.npz', **z); c[h > 0] = c[h > 0] * .6 + np.array([90, 0, 0]); cv2.imwrite('/tmp/w/t4/viewsee.jpg', np.hstack([a, b, c]))
